#==========================================================================================================================================
#                                                       VALIDATESOLIDARC.PY
#==========================================================================================================================================
# 🧩 Decoder-parity check for generated .solidarc documents. Mirrors every refusal in
#    Engine/Workspaces/ParametricSketcher/Document/SketcherDocumentCodec.cpp::DecodeSketcherDocument and the
#    reference resolution rules the kernel applies during replay, so a document that passes here opens in SolidArc.

import math
import tomllib

FormatVersion = 1
LastStepKind = 20                                                                            # FeatureStepCategory::Imprint
LastCombination = 4                                                                          # FeatureCombination::Separate
LastModifierKind = 6                                                                         # ModifierCategory::CurveBend
LastConstraintKind = 24                                                                      # SketchConstraintCategory::SplineDirection
LastCurveKind = 3                                                                            # SketchCurveCategory::Spline

SweepKinds = {1, 2, 16}                                                                      # Extrude, Revolve, Evolution
LoftKinds = {6, 7}                                                                           # Loft, Network
BuiltInMatcaps = {
    'Studio', 'CncAluminium', 'Grade5Titanium', 'CadClay', 'ClassAChrome', 'GunmetalAnodized', 'SteelBlue',
    'TurnedBrass', 'ZebraCad', 'VulcanRubber', 'NormalMap', 'CarFlakeBlue', 'CarFlakeRuby', 'CarbonFibre',
    'WovenFabric', 'VelvetSuede', 'RipstopNylon', 'Chrome', 'BrushedSteel', 'SatinAluminium', 'Gunmetal',
    'Brass', 'Copper', 'SatinPlastic', 'GlossBlackPlastic', 'RedPlastic', 'Rubber', 'Clay', 'Ceramic', 'BluePaint',
}


def Refuse(Faults, Message):
    Faults.append(Message)


def CheckScalar(Faults, Where, Value, Parameters):
    if Value is None:
        return
    if not isinstance(Value, dict):
        Refuse(Faults, '%s: expected a scalar table' % Where)
        return
    if 'Literal' not in Value:
        Refuse(Faults, '%s: scalar has no Literal' % Where)
    Name = Value.get('Parameter', '')
    if Name and Name not in Parameters:
        Refuse(Faults, '%s: unknown parameter %s' % (Where, Name))
    for Key in ('Literal', 'Factor', 'Offset'):
        if Key in Value and not isinstance(Value[Key], float):
            Refuse(Faults, '%s: %s must decode as a double, got %r' % (Where, Key, Value[Key]))


def CheckVector(Faults, Where, Value):
    if Value is None:
        return
    if not isinstance(Value, list) or len(Value) != 3 or not all(isinstance(Item, float) for Item in Value):
        Refuse(Faults, '%s: expected three doubles, got %r' % (Where, Value))


def CheckOrthonormal(Faults, Where, Step):
    Axes = [Step.get(Key) for Key in ('PlaneXAxis', 'PlaneYAxis', 'PlaneZAxis')]
    if any(Axis is None for Axis in Axes):
        Refuse(Faults, '%s: sketch plane is missing an axis' % Where)
        return
    for Name, Axis in zip('XYZ', Axes):
        Magnitude = math.sqrt(sum(Value * Value for Value in Axis))
        if abs(Magnitude - 1.0) > 1.0e-6:
            Refuse(Faults, '%s: plane %s axis is not unit length (%.6f)' % (Where, Name, Magnitude))
    Cross = (Axes[0][1] * Axes[1][2] - Axes[0][2] * Axes[1][1],
             Axes[0][2] * Axes[1][0] - Axes[0][0] * Axes[1][2],
             Axes[0][0] * Axes[1][1] - Axes[0][1] * Axes[1][0])
    Drift = max(abs(Cross[Index] - Axes[2][Index]) for Index in range(3))
    if Drift > 1.0e-6:
        Refuse(Faults, '%s: plane is left-handed (x̂ × ŷ ≠ ẑ, drift %.2e)' % (Where, Drift))


def CheckSketch(Faults, Where, Sketch, Parameters):
    Points = Sketch.get('Points', [])
    Curves = Sketch.get('Curves', [])
    Constraints = Sketch.get('Constraints', [])
    PointCount = len(Points)
    for Index, Point in enumerate(Points):
        if not isinstance(Point, list) or len(Point) != 2 or not all(isinstance(Value, float) for Value in Point):
            Refuse(Faults, '%s: point %d is not a pair of doubles' % (Where, Index))
    Identifiers = set()
    DrawnCount = 0
    for Index, Curve in enumerate(Curves):
        Kind = Curve.get('Kind', 0)
        if not 0 <= Kind <= LastCurveKind:
            Refuse(Faults, '%s: curve %d has kind %d' % (Where, Index, Kind))
        Identifier = Curve.get('Identifier', 0)
        if Identifier in Identifiers:
            Refuse(Faults, '%s: curve identifier %d is reused' % (Where, Identifier))
        Identifiers.add(Identifier)
        if not Curve.get('Construction', False):
            DrawnCount += 1
        for Key in ('Start', 'End', 'Centre'):
            Slot = Curve.get(Key, -1)
            if Slot >= PointCount:
                Refuse(Faults, '%s: curve %d %s points at %d of %d' % (Where, Index, Key, Slot, PointCount))
        if Kind in (0, 2) and (Curve.get('Start', -1) < 0 or Curve.get('End', -1) < 0):
            Refuse(Faults, '%s: curve %d needs both ends' % (Where, Index))
        if Kind in (1, 2) and Curve.get('Centre', -1) < 0:
            Refuse(Faults, '%s: curve %d needs a centre' % (Where, Index))
        if Kind == 2:
            Centre = Points[Curve['Centre']]
            Start, End = Points[Curve['Start']], Points[Curve['End']]
            StartRadius = math.dist(Centre, Start)
            EndRadius = math.dist(Centre, End)
            if abs(StartRadius - EndRadius) > 1.0e-6 * max(1.0, StartRadius):
                Refuse(Faults, '%s: arc %d breaks |CS| = |CE| (%.6f vs %.6f)' % (Where, Index, StartRadius, EndRadius))
    if DrawnCount == 0:
        Refuse(Faults, '%s: sketch has no drawn curve to sweep' % Where)
    for Index, Constraint in enumerate(Constraints):
        Kind = Constraint.get('Kind', 0)
        if not 0 <= Kind <= LastConstraintKind:
            Refuse(Faults, '%s: constraint %d has kind %d' % (Where, Index, Kind))
        Name = Constraint.get('Parameter', '')
        if Name and Name not in Parameters:
            Refuse(Faults, '%s: constraint %d binds unknown parameter %s' % (Where, Index, Name))
        if Kind in (0, 1, 4, 5, 6, 14, 15, 17, 18, 23):
            for Key in ('First', 'Second'):
                Slot = Constraint.get(Key, -1)
                if Slot >= PointCount:
                    Refuse(Faults, '%s: constraint %d %s points at %d of %d'
                           % (Where, Index, Key, Slot, PointCount))
        if Kind in (2, 3, 7, 8, 9, 10, 11, 12, 13, 16, 19) and Constraint.get('First', -1) >= len(Curves):
            Refuse(Faults, '%s: constraint %d references curve %d of %d'
                   % (Where, Index, Constraint.get('First', -1), len(Curves)))


def ValidateDocument(Path):
    """Returns (Faults, Facts) — an empty fault list means the kernel will accept the document."""
    Faults = []
    Facts = {}
    Payload = Path.read_bytes()
    try:
        Root = tomllib.loads(Payload.decode('utf-8'))
    except Exception as Failure:                                                             # noqa: BLE001
        return (['TOML: %s' % Failure], Facts)

    if Root.get('Format') not in ('Sketcher', 'DraftingWorkspace'):
        Refuse(Faults, 'not a Sketcher document')
    if Root.get('FormatVersion', 0) > FormatVersion:
        Refuse(Faults, 'document written by a newer Sketcher')
    if not Root.get('Title'):
        Refuse(Faults, 'document has no Title')

    Parameters = {}
    for Entry in Root.get('Parameters', []):
        Name = Entry.get('Name', '')
        if not Name:
            Refuse(Faults, 'a parameter has no Name')
        if Name in Parameters:
            Refuse(Faults, 'parameter %s is declared twice' % Name)
        Low, High, Value = Entry.get('Low', 0.0), Entry.get('High', 1.0), Entry.get('Value', 0.0)
        if not Low <= Value <= High:
            Refuse(Faults, 'parameter %s value %.4f is outside [%.4f, %.4f]' % (Name, Value, Low, High))
        Parameters[Name] = Entry
    Facts['Parameters'] = len(Parameters)

    Labels = set()
    SketchLabels = set()
    CurveLabels = set()
    BodyKeys = []
    Steps = Root.get('Steps', [])
    if not isinstance(Steps, list):
        Refuse(Faults, 'Steps is not an array')
        Steps = []
    for Step in Steps:
        Kind = Step.get('Kind', 0)
        Label = Step.get('Label', '')
        Where = Label or '(unlabelled step)'
        if not 0 <= Kind <= LastStepKind:
            Refuse(Faults, '%s has an unknown kind %d' % (Where, Kind))
        if not Label:
            Refuse(Faults, 'a step has no label')
        if Label in Labels:
            Refuse(Faults, 'step label %s is reused' % Label)
        Labels.add(Label)
        Combination = Step.get('Combination', 0)
        if not 0 <= Combination <= LastCombination:
            Refuse(Faults, '%s has an unknown combination %d' % (Where, Combination))
        for Key in ('Extent', 'Start', 'Angle', 'Size', 'Elevation', 'Amount', 'Tolerance', 'Offset'):
            CheckScalar(Faults, '%s.%s' % (Where, Key), Step.get(Key), Parameters)
        for Key in ('PlaneOrigin', 'PlaneXAxis', 'PlaneYAxis', 'PlaneZAxis', 'OffsetAxis'):
            CheckVector(Faults, '%s.%s' % (Where, Key), Step.get(Key))

        if Kind == 0:
            CheckOrthonormal(Faults, Where, Step)
            Sketch = Step.get('Sketch')
            if not isinstance(Sketch, dict):
                Refuse(Faults, '%s has no Sketch table' % Where)
            else:
                CheckSketch(Faults, Where, Sketch, Parameters)
                SketchLabels.add(Label)
                if Kind == 0 and Step.get('AxisCheck'):
                    pass
        elif Kind == 5:
            Points = Step.get('Points', [])
            if len(Points) < 2:
                Refuse(Faults, '%s: a space curve needs at least two points' % Where)
            for Index, Point in enumerate(Points):
                CheckVector(Faults, '%s.Points[%d]' % (Where, Index), Point)
            CurveLabels.add(Label)
        elif Kind in SweepKinds:
            Profile = Step.get('Profile', '')
            if Profile not in SketchLabels:
                Refuse(Faults, '%s: profile sketch %s is unavailable' % (Where, Profile or '(none)'))
            if Kind == 2:
                Axis = Step.get('AxisIdentifier', -1)
                Source = next((Entry for Entry in Steps if Entry.get('Label') == Profile), None)
                if Source is not None:
                    Found = any(Curve.get('Identifier') == Axis and Curve.get('Kind') == 0
                                for Curve in Source.get('Sketch', {}).get('Curves', []))
                    if not Found:
                        Refuse(Faults, '%s: axis line %d not in sketch %s' % (Where, Axis, Profile))
            BodyKeys.append(Label)
        elif Kind in LoftKinds:
            Sections = Step.get('Sections', [])
            if len(Sections) < 2:
                Refuse(Faults, '%s: a loft needs at least two sections' % Where)
            for Section in Sections:
                if Section not in SketchLabels:
                    Refuse(Faults, '%s: loft section %s is unavailable' % (Where, Section))
                else:
                    Source = next((Entry for Entry in Steps if Entry.get('Label') == Section), None)
                    Drawn = [Curve for Curve in Source.get('Sketch', {}).get('Curves', [])
                             if not Curve.get('Construction', False)]
                    if not Drawn:
                        Refuse(Faults, '%s: loft section %s has no closed chain' % (Where, Section))
            if not Step.get('Closed'):
                Refuse(Faults, '%s: a solid loft must set Closed = true' % Where)
            if Step.get('Continuity', 0) != 0:
                Refuse(Faults, '%s: a solid loft must be G0' % Where)
            BodyKeys.append(Label)
        elif Kind == 15:
            Sections = Step.get('Sections', [])
            if not Sections and not Step.get('Profile'):
                Refuse(Faults, '%s: a pipe needs a path' % Where)
            for Section in Sections:
                if Section not in CurveLabels:
                    Refuse(Faults, '%s: path %s is unavailable' % (Where, Section))
            BodyKeys.append(Label)

        Target = Step.get('Target', '')
        if Target and Target not in BodyKeys:
            Refuse(Faults, '%s: no body named %s' % (Where, Target))

    Facts['Steps'] = len(Steps)
    Facts['Bodies'] = len(BodyKeys)
    Facts['Sketches'] = len(SketchLabels)

    for Modifier in Root.get('Modifiers', []):
        Label = Modifier.get('Label', '')
        if not Label:
            Refuse(Faults, 'a modifier has no Label')
        Kind = Modifier.get('Kind', 0)
        if not 0 <= Kind <= LastModifierKind:
            Refuse(Faults, 'modifier %s has an unknown kind %d' % (Label, Kind))
        Target = Modifier.get('Target', '')
        if Target and Target not in BodyKeys:
            Refuse(Faults, 'modifier %s targets missing body %s' % (Label, Target))
        for Key in ('Count', 'Angle', 'Distance', 'Size', 'Offset', 'SecondaryCount'):
            CheckScalar(Faults, 'modifier %s.%s' % (Label, Key), Modifier.get(Key), Parameters)
        if Kind == 3:
            CheckVector(Faults, 'modifier %s.AxisDirection' % Label, Modifier.get('AxisDirection'))
            Axis = Modifier.get('AxisDirection', [0.0, 0.0, 1.0])
            if math.sqrt(sum(Value * Value for Value in Axis)) < 1.0e-9:
                Refuse(Faults, 'modifier %s has a zero axis' % Label)
    Facts['Modifiers'] = len(Root.get('Modifiers', []))

    Appearance = Root.get('Appearance', {})
    Named = {Entry.get('Matcap') for Entry in Appearance.get('Bodies', [])}
    Named.add(Appearance.get('BodyMatcap', 'Studio'))
    Custom = {Entry.get('Name') for Entry in Appearance.get('Matcaps', [])}
    for Name in Named:
        if Name and Name not in BuiltInMatcaps and Name not in Custom:
            Refuse(Faults, 'appearance names unknown matcap %s' % Name)
    for Entry in Appearance.get('Bodies', []):
        if Entry.get('Body') not in BodyKeys:
            Refuse(Faults, 'appearance paints missing body %s' % Entry.get('Body'))

    return (Faults, Facts)
