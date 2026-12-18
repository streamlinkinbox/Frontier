#==========================================================================================================================================
#                                                       SOLIDARCDOCUMENT.PY
#==========================================================================================================================================
# 🧩 Writer for .solidarc Sketcher documents: parameters, sketch planes, sweeps, body captions and matcap appearance.
#    The emitted TOML matches Engine/Workspaces/ParametricSketcher/Document/SketcherDocumentCodec.cpp exactly, so the
#    feature tree is replayed by the kernel on load rather than imported as frozen geometry.

import math

# FeatureStepCategory (Engine/GeometrySpace/Parametric/Feature/FeatureNetwork.h)
StepSketch = 0
StepExtrude = 1
StepRevolve = 2
StepLoft = 6
StepSpaceCurve = 5
StepPipe = 15

# ModifierCategory
ModifierLinearArray = 2
ModifierCircularArray = 3
ModifierLabels = {ModifierLinearArray: 'LinearArray', ModifierCircularArray: 'CircularArray'}

StepLabels = {
    StepSketch: 'Sketch',
    StepExtrude: 'Extrude',
    StepRevolve: 'Revolve',
    StepLoft: 'Loft',
    StepSpaceCurve: 'SpaceCurve',
    StepPipe: 'Pipe',
}

# FeatureCombination
CombinationNew = 0
CombinationUnion = 1
CombinationDifference = 2
CombinationSeparate = 4

# SketchCurveCategory
CurveLine = 0
CurveCircle = 1
CurveArc = 2

# SketchConstraintCategory
ConstraintFixed = 1
ConstraintHorizontal = 2
ConstraintVertical = 3
ConstraintHorizontalDistance = 5
ConstraintVerticalDistance = 6
ConstraintRadius = 12

# SketcherDimensionCategory / SketcherSelectionCategory
DimensionLinear = 0
DimensionDiameter = 2
SelectionVertex = 3


#------------------------------------------------------------------------------------------------------------------------
#                                                      TOML FORMATTING
#------------------------------------------------------------------------------------------------------------------------

def Real(Value):
    """A TOML float — always carries a decimal point so toml++ decodes it as a double."""
    Text = '%.9g' % float(Value)
    if Text in ('inf', '-inf', 'nan'):
        Text = '0.0'
    if 'e' in Text or 'E' in Text:
        Mantissa, _, Exponent = Text.partition('e')
        if '.' not in Mantissa:
            Mantissa += '.0'
        return Mantissa + 'e' + Exponent
    if '.' not in Text:
        Text += '.0'
    return Text


def RealList(Values):
    return '[ ' + ', '.join(Real(Value) for Value in Values) + ' ]'


def Text(Value):
    return "'" + str(Value).replace("'", '') + "'"


def Flag(Value):
    return 'true' if Value else 'false'


#------------------------------------------------------------------------------------------------------------------------
#                                                       DIMENSIONS
#------------------------------------------------------------------------------------------------------------------------

class Dimension:
    """📝 A number in the tree: a literal, or Factor · Parameter + Offset when a parameter drives it."""

    __slots__ = ('Literal', 'Parameter', 'Factor', 'Offset')

    def __init__(self, Literal=0.0, Parameter='', Factor=1.0, Offset=0.0):
        self.Literal = float(Literal)
        self.Parameter = Parameter
        self.Factor = float(Factor)
        self.Offset = float(Offset)

    @property
    def Value(self):
        return self.Literal

    def Scaled(self, Factor):
        return Dimension(self.Literal * Factor, self.Parameter, self.Factor * Factor, self.Offset * Factor)

    def Emit(self):
        if not self.Parameter:
            return '{ Literal = %s }' % Real(self.Literal)
        return '{ Literal = %s, Parameter = %s, Factor = %s, Offset = %s }' % (
            Real(self.Literal), Text(self.Parameter), Real(self.Factor), Real(self.Offset))


def Fixed(Value):
    return Dimension(float(Value))


def Resolve(Value):
    """Coerce a literal, a Dimension or a live Parameter into a Dimension."""
    if isinstance(Value, Dimension):
        return Value
    Bind = getattr(Value, 'Bound', None)
    return Bind() if callable(Bind) else Dimension(float(Value))


class Parameter:
    """A named slider in the document. Multiply it to derive a bound dimension: `Legs * 0.5`."""

    def __init__(self, Name, Value, Low, High, Description):
        self.Name = Name
        self.Value = float(Value)
        self.Low = min(float(Low), float(Value))
        self.High = max(float(High), float(Value))
        self.Description = Description

    def Bound(self, Factor=1.0, Offset=0.0):
        return Dimension(self.Value * Factor + Offset, self.Name, Factor, Offset)

    def __mul__(self, Factor):
        return self.Bound(Factor)

    def __rmul__(self, Factor):
        return self.Bound(Factor)

    def __add__(self, Offset):
        return self.Bound(1.0, Offset)

    def __neg__(self):
        return self.Bound(-1.0)

    @property
    def Current(self):
        return self.Value


#------------------------------------------------------------------------------------------------------------------------
#                                                      SKETCH MODEL
#------------------------------------------------------------------------------------------------------------------------

class Sketch:
    """📝 Points, curves and constraints on a construction plane. Point 0 is the pinned sketch origin, matching the
       construct-tile pattern in SketcherDocument.cpp (a Fixed origin plus dimensioned placements)."""

    def __init__(self):
        self.Points = [(0.0, 0.0)]
        self.Curves = []
        self.Constraints = [(ConstraintFixed, 0, -1, -1, 0.0, 0.0, '', 'Origin')]
        self.NextIdentifier = 1

    # 📝 Constraints reference a curve by its *index*; a Revolve axis references its stable *identifier*. The append
    #    helpers return the index and `IdentifierOf` converts, exactly as SketchRepository.cpp does.
    def IdentifierOf(self, Index):
        return self.Curves[Index][1]

    def AddPoint(self, Position):
        self.Points.append((float(Position[0]), float(Position[1])))
        return len(self.Points) - 1

    def PinPoint(self, Position):
        """A point held exactly where it is authored — two equations, so traced outlines always converge."""
        Index = self.AddPoint(Position)
        self.Constraints.append((ConstraintFixed, Index, -1, -1, float(Position[0]), float(Position[1]), '', 'P%d' % Index))
        return Index

    def AddLine(self, Start, End, Construction=False):
        Identifier = self.NextIdentifier
        self.NextIdentifier += 1
        self.Curves.append((CurveLine, Identifier, Start, End, -1, 1.0, Construction))
        return len(self.Curves) - 1

    def AddCircle(self, Centre, Radius, Construction=False):
        Identifier = self.NextIdentifier
        self.NextIdentifier += 1
        self.Curves.append((CurveCircle, Identifier, -1, -1, Centre, float(Radius), Construction))
        return len(self.Curves) - 1

    def AddArc(self, Centre, Start, End, Construction=False):
        Identifier = self.NextIdentifier
        self.NextIdentifier += 1
        self.Curves.append((CurveArc, Identifier, Start, End, Centre, 1.0, Construction))
        return len(self.Curves) - 1

    def Constrain(self, Kind, First, Second=-1, Third=-1, Value=0.0, SecondValue=0.0, ParameterName='', Label=''):
        self.Constraints.append((Kind, First, Second, Third, float(Value), float(SecondValue), ParameterName, Label))

    def ConstrainDimension(self, Kind, First, Second, Measure, Label):
        Scalar = Resolve(Measure)
        self.Constraints.append((Kind, First, Second, -1, Scalar.Literal, 0.0, Scalar.Parameter, Label))

    def Emit(self, Indent='    '):
        Lines = []
        Lines.append('%sPoints = [ %s ]' % (
            Indent, ', '.join('[ %s, %s ]' % (Real(Point[0]), Real(Point[1])) for Point in self.Points)))
        Lines.append('%sCurves = [' % Indent)
        for Kind, Identifier, Start, End, Centre, Radius, Construction in self.Curves:
            Lines.append('%s  { Kind = %d, Identifier = %d, Start = %d, End = %d, Centre = %d, Radius = %s, Construction = %s },'
                         % (Indent, Kind, Identifier, Start, End, Centre, Real(Radius), Flag(Construction)))
        Lines.append('%s]' % Indent)
        Lines.append('%sConstraints = [' % Indent)
        for Kind, First, Second, Third, Value, SecondValue, ParameterName, Label in self.Constraints:
            Entry = ('{ Kind = %d, First = %d, Second = %d, Third = %d, Value = %s, SecondValue = %s, Label = %s'
                     % (Kind, First, Second, Third, Real(Value), Real(SecondValue), Text(Label)))
            if ParameterName:
                Entry += ', Parameter = %s' % Text(ParameterName)
            Lines.append('%s  %s },' % (Indent, Entry))
        Lines.append('%s]' % Indent)
        return Lines


#------------------------------------------------------------------------------------------------------------------------
#                                                     FEATURE STEPS
#------------------------------------------------------------------------------------------------------------------------

class Step:
    def __init__(self, Kind, Label, Caption=''):
        self.Kind = Kind
        self.Label = Label
        self.Caption = Caption
        self.Fields = []
        self.Sketch = None

    def Set(self, Key, Value):
        """Write a step field, replacing any field of the same name.  Appending blindly emits the key twice
           and the decoder refuses the file with 'Cannot overwrite a value' — which is how the weld retarget
           broke every part that unions a body into another."""
        for Index, (Name, _) in enumerate(self.Fields):
            if Name == Key:
                self.Fields[Index] = (Key, Value)
                return
        self.Fields.append((Key, Value))

    def Emit(self):
        Lines = ['[[Steps]]',
                 'Kind = %d' % self.Kind,
                 'KindLabel = %s' % Text(StepLabels[self.Kind]),
                 'Label = %s' % Text(self.Label)]
        if self.Caption:
            Lines.append('Caption = %s' % Text(self.Caption))
        for Key, Value in self.Fields:
            Lines.append('%s = %s' % (Key, Value))
        if self.Sketch is not None:
            Lines.append('')
            Lines.append('  [Steps.Sketch]')
            Lines.extend(self.Sketch.Emit('  '))
        Lines.append('')
        return Lines


#------------------------------------------------------------------------------------------------------------------------
#                                                       DOCUMENT
#------------------------------------------------------------------------------------------------------------------------

class Document:
    """📝 One .solidarc part file. Bodies are keyed by the label of the sweep step that creates them, which is what
       the Appearance table and the outliner both reference."""

    def __init__(self, Title, Description=''):
        self.Title = Title
        self.Description = Description
        self.Parameters = []
        self.Steps = []
        self.BodyMatcaps = []
        self.Dimensions = []
        self.Modifiers = []
        self.Ordinal = 0
        self.ModifierOrdinal = 0

    def AddParameter(self, Name, Value, Low, High, Description):
        Entry = Parameter(Name, Value, Low, High, Description)
        self.Parameters.append(Entry)
        return Entry

    def NextLabel(self, Kind):
        self.Ordinal += 1
        return '%s#%d' % (StepLabels[Kind], self.Ordinal)

    def AddStep(self, Kind, Caption=''):
        Entry = Step(Kind, self.NextLabel(Kind), Caption)
        self.Steps.append(Entry)
        return Entry

    def StepByLabel(self, Label):
        for Entry in self.Steps:
            if Entry.Label == Label:
                return Entry
        return None

    def AddSketch(self, Frame_, Caption='', Elevation=0.0):
        Entry = self.AddStep(StepSketch, Caption)
        Entry.Set('PlaneOrigin', RealList(Frame_.Origin))
        Entry.Set('PlaneXAxis', RealList(Frame_.XAxis))
        Entry.Set('PlaneYAxis', RealList(Frame_.YAxis))
        Entry.Set('PlaneZAxis', RealList(Frame_.ZAxis))
        Entry.Set('Elevation', Resolve(Elevation).Emit())
        Entry.Sketch = Sketch()
        return Entry

    def AddExtrude(self, ProfileLabel, Extent, Caption='', Combination=CombinationSeparate, Start=0.0, Target=''):
        Entry = self.AddStep(StepExtrude, Caption)
        Entry.Set('Profile', Text(ProfileLabel))
        Entry.Set('Extent', Resolve(Extent).Emit())
        Scalar = Resolve(Start)
        if Scalar.Literal != 0.0 or Scalar.Parameter:
            Entry.Set('Start', Scalar.Emit())
        Entry.Set('Combination', '%d' % Combination)
        Entry.Set('AxisIdentifier', '-1')
        Entry.Set('Angle', Fixed(0.0).Emit())
        if Target:
            Entry.Set('Target', Text(Target))
        return Entry

    def AddLoft(self, SectionLabels, Caption='', Combination=CombinationSeparate, Target=''):
        """A solid loft: FeatureNetwork skins the named closed sections and caps the ends (Closed = true)."""
        Entry = self.AddStep(StepLoft, Caption)
        Entry.Set('Sections', '[ %s ]' % ', '.join(Text(Label) for Label in SectionLabels))
        Entry.Set('Closed', 'true')
        Entry.Set('Combination', '%d' % Combination)
        if Target:
            Entry.Set('Target', Text(Target))
        return Entry

    def AddRevolve(self, ProfileLabel, AxisIdentifier, Caption='', Angle=2.0 * math.pi,
                   Combination=CombinationSeparate, Target=''):
        Entry = self.AddStep(StepRevolve, Caption)
        Entry.Set('Profile', Text(ProfileLabel))
        Entry.Set('Extent', Fixed(0.0).Emit())
        Entry.Set('Combination', '%d' % Combination)
        Entry.Set('AxisIdentifier', '%d' % AxisIdentifier)
        Entry.Set('Angle', Resolve(Angle).Emit())
        if Target:
            Entry.Set('Target', Text(Target))
        return Entry

    def AddSpaceCurve(self, Points, Caption='', Closed=False):
        Entry = self.AddStep(StepSpaceCurve, Caption)
        Entry.Set('Points', '[\n' + ''.join('  %s,\n' % RealList(Point) for Point in Points) + ']')
        Entry.Set('Closed', Flag(Closed))
        Entry.Set('Tolerance', Fixed(2.0e-4).Emit())
        return Entry

    def AddPipe(self, CurveLabel, Radius, Caption='', Combination=CombinationSeparate):
        Entry = self.AddStep(StepPipe, Caption)
        Entry.Set('Sections', '[ %s ]' % Text(CurveLabel))
        Entry.Set('Size', Resolve(Radius).Emit())
        Entry.Set('Combination', '%d' % Combination)
        return Entry

    def AddCircularArray(self, Target, Count, AxisOrigin, AxisDirection, Caption='', Angle=2.0 * math.pi, Merge=False):
        """📝 A radial pattern as a live modifier rather than N authored copies — one editable body, Count instances."""
        self.ModifierOrdinal += 1
        Label = 'CircularArray#%d' % self.ModifierOrdinal
        self.Modifiers.append({
            'Label': Label, 'Kind': ModifierCircularArray, 'Caption': Caption, 'Target': Target,
            'Count': Resolve(Count), 'Angle': Resolve(Angle), 'AxisOrigin': AxisOrigin,
            'AxisDirection': AxisDirection, 'Merge': Merge,
        })
        return Label

    def AddLinearArray(self, Target, Count, Direction, Distance, Caption='', Merge=False):
        self.ModifierOrdinal += 1
        Label = 'LinearArray#%d' % self.ModifierOrdinal
        self.Modifiers.append({
            'Label': Label, 'Kind': ModifierLinearArray, 'Caption': Caption, 'Target': Target,
            'Count': Resolve(Count), 'Direction': Direction, 'Distance': Resolve(Distance), 'Merge': Merge,
        })
        return Label

    def PaintBody(self, BodyKey, Matcap):
        self.BodyMatcaps.append((BodyKey, Matcap))

    def AddLinearDimension(self, Identifier, FirstPoint, SecondPoint, Value, Note='',
                           PlaneNormal=(0.0, 1.0, 0.0), Direction=(1.0, 0.0, 0.0), Offset=0.06, AxisFilter=-1):
        self.Dimensions.append({
            'Id': Identifier, 'Kind': DimensionLinear, 'FirstPoint': FirstPoint, 'SecondPoint': SecondPoint,
            'PlaneNormal': PlaneNormal, 'Direction': Direction, 'Offset': Offset, 'Value': Value,
            'AxisFilter': AxisFilter, 'Note': Note,
        })

    #--------------------------------------------------------------------------------------------------------------------
    #                                                    SERIALIZATION
    #--------------------------------------------------------------------------------------------------------------------

    def Render(self):
        Lines = ['# Sketcher document — feature tree of GeometryProcessing (regenerated on load)']
        Lines.append('Format = %s' % Text('Sketcher'))
        Lines.append('FormatVersion = 1')
        Lines.append('Title = %s' % Text(self.Title))
        Lines.append('Description = %s' % Text(self.Description))
        Lines.append('')
        Lines.append('Parameters = [')
        for Entry in self.Parameters:
            Lines.append('  { Name = %s, Value = %s, Low = %s, High = %s, Description = %s },' % (
                Text(Entry.Name), Real(Entry.Value), Real(Entry.Low), Real(Entry.High), Text(Entry.Description)))
        Lines.append(']')
        if not self.Steps:
            Lines.append('Steps = []')
        Lines.append('')
        if self.Dimensions:
            Lines.append('Dimensions = [')
            for Entry in self.Dimensions:
                Lines.append('  { Id = %s, Kind = %d, FirstKind = %d, FirstName = %s, SecondKind = %d, SecondName = %s, '
                             'FirstPoint = %s, SecondPoint = %s, PlaneNormal = %s, Direction = %s, Offset = %s, '
                             'Value = %s, AxisFilter = %d, SlideAxis = -1, Visible = true, Note = %s },' % (
                                 Text(Entry['Id']), Entry['Kind'], SelectionVertex, Text(''), SelectionVertex, Text(''),
                                 RealList(Entry['FirstPoint']), RealList(Entry['SecondPoint']),
                                 RealList(Entry['PlaneNormal']), RealList(Entry['Direction']), Real(Entry['Offset']),
                                 Real(Entry['Value']), Entry['AxisFilter'], Text(Entry['Note'])))
            Lines.append(']')
            Lines.append('')
        if self.Modifiers:
            Lines.append('Modifiers = [')
            for Entry in self.Modifiers:
                Fields = [
                    'Label = %s' % Text(Entry['Label']),
                    'Kind = %d' % Entry['Kind'],
                    'KindLabel = %s' % Text(ModifierLabels[Entry['Kind']]),
                    'Enabled = true',
                    'Target = %s' % Text(Entry['Target']),
                    'Count = %s' % Entry['Count'].Emit(),
                    'Merge = %s' % Flag(Entry['Merge']),
                    'Align = true',
                ]
                if Entry['Caption']:
                    Fields.insert(3, 'Caption = %s' % Text(Entry['Caption']))
                if Entry['Kind'] == ModifierCircularArray:
                    Fields.append('Angle = %s' % Entry['Angle'].Emit())
                    Fields.append('AxisOrigin = %s' % RealList(Entry['AxisOrigin']))
                    Fields.append('AxisDirection = %s' % RealList(Entry['AxisDirection']))
                    Fields.append('Offset = %s' % Fixed(0.0).Emit())
                else:
                    Fields.append('Direction = %s' % RealList(Entry['Direction']))
                    Fields.append('Distance = %s' % Entry['Distance'].Emit())
                    Fields.append('SecondaryCount = %s' % Fixed(1.0).Emit())
                Lines.append('  { %s },' % ', '.join(Fields))
            Lines.append(']')
            Lines.append('')
        if self.BodyMatcaps:
            Lines.append('[Appearance]')
            Lines.append('BodyMatcap = %s' % Text('Studio'))
            Lines.append('Bodies = [')
            for BodyKey, Matcap in self.BodyMatcaps:
                Lines.append('  { Body = %s, Matcap = %s },' % (Text(BodyKey), Text(Matcap)))
            Lines.append(']')
            Lines.append('')
        for Entry in self.Steps:
            Lines.extend(Entry.Emit())
        return '\n'.join(Lines) + '\n'

    def Write(self, Path):
        Path.parent.mkdir(parents=True, exist_ok=True)
        Path.write_text(self.Render(), encoding='utf-8')
