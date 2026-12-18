#==========================================================================================================================================
#                                                            GEOMETRY.PY
#==========================================================================================================================================
# 🧩 Vector algebra, orthonormal frames, tangent-arc corner rounding and ear-clipping triangulation for the studio kit.

import math

Tolerance = 1.0e-9


#------------------------------------------------------------------------------------------------------------------------
#                                                      VECTOR ALGEBRA
#------------------------------------------------------------------------------------------------------------------------

def Add(A, B):
    return (A[0] + B[0], A[1] + B[1], A[2] + B[2])


def Subtract(A, B):
    return (A[0] - B[0], A[1] - B[1], A[2] - B[2])


def Scale(A, Factor):
    return (A[0] * Factor, A[1] * Factor, A[2] * Factor)


def Dot(A, B):
    return A[0] * B[0] + A[1] * B[1] + A[2] * B[2]


def Cross(A, B):
    return (A[1] * B[2] - A[2] * B[1], A[2] * B[0] - A[0] * B[2], A[0] * B[1] - A[1] * B[0])


def Length(A):
    return math.sqrt(Dot(A, A))


def Normalize(A):
    Magnitude = Length(A)
    if Magnitude < Tolerance:
        return (0.0, 0.0, 1.0)
    return (A[0] / Magnitude, A[1] / Magnitude, A[2] / Magnitude)


def Distance(A, B):
    return Length(Subtract(A, B))


#------------------------------------------------------------------------------------------------------------------------
#                                                   ORTHONORMAL FRAMES
#------------------------------------------------------------------------------------------------------------------------

class Frame:
    """📝 Right-handed local basis. A solid is authored in local coordinates (x, y in the sketch plane, +z the sweep
       direction) and placed by this frame, which maps one-to-one onto a SolidArc sketch plane."""

    __slots__ = ('Origin', 'XAxis', 'YAxis', 'ZAxis')

    def __init__(self, Origin=(0.0, 0.0, 0.0), XAxis=(1.0, 0.0, 0.0), YAxis=(0.0, 1.0, 0.0), ZAxis=(0.0, 0.0, 1.0)):
        self.Origin = tuple(float(Value) for Value in Origin)
        self.XAxis = tuple(float(Value) for Value in XAxis)
        self.YAxis = tuple(float(Value) for Value in YAxis)
        self.ZAxis = tuple(float(Value) for Value in ZAxis)
        Handed = Cross(self.XAxis, self.YAxis)
        if max(abs(Handed[Axis] - self.ZAxis[Axis]) for Axis in range(3)) > 1.0e-6:
            raise ValueError('Frame basis is not right-handed: x̂ × ŷ = %s but ẑ = %s — SolidArc refuses mirrored '
                             'sketch planes and the tessellator would invert the winding.' % (Handed, self.ZAxis))

    def Place(self, Local):
        """Local (x, y, z) → world."""
        return (
            self.Origin[0] + self.XAxis[0] * Local[0] + self.YAxis[0] * Local[1] + self.ZAxis[0] * Local[2],
            self.Origin[1] + self.XAxis[1] * Local[0] + self.YAxis[1] * Local[1] + self.ZAxis[1] * Local[2],
            self.Origin[2] + self.XAxis[2] * Local[0] + self.YAxis[2] * Local[1] + self.ZAxis[2] * Local[2],
        )

    def Direct(self, Local):
        """Rotate a direction without translating it."""
        return (
            self.XAxis[0] * Local[0] + self.YAxis[0] * Local[1] + self.ZAxis[0] * Local[2],
            self.XAxis[1] * Local[0] + self.YAxis[1] * Local[1] + self.ZAxis[1] * Local[2],
            self.XAxis[2] * Local[0] + self.YAxis[2] * Local[1] + self.ZAxis[2] * Local[2],
        )

    def Shifted(self, Offset):
        return Frame(Add(self.Origin, Offset), self.XAxis, self.YAxis, self.ZAxis)

    def ShiftedLocal(self, Local):
        return Frame(self.Place(Local), self.XAxis, self.YAxis, self.ZAxis)


def FrameAt(Origin=(0.0, 0.0, 0.0), ZAxis=(0.0, 0.0, 1.0), XHint=None):
    """📝 Frame whose +z is the sweep direction; the in-plane x is XHint made perpendicular (any hint not parallel to z)."""
    Normal = Normalize(ZAxis)
    Hint = XHint if XHint is not None else ((1.0, 0.0, 0.0) if abs(Normal[0]) < 0.9 else (0.0, 1.0, 0.0))
    XAxis = Subtract(Hint, Scale(Normal, Dot(Hint, Normal)))
    if Length(XAxis) < 1.0e-6:
        Fallback = (0.0, 1.0, 0.0) if abs(Normal[1]) < 0.9 else (1.0, 0.0, 0.0)
        XAxis = Subtract(Fallback, Scale(Normal, Dot(Fallback, Normal)))
    XAxis = Normalize(XAxis)
    return Frame(Origin, XAxis, Cross(Normal, XAxis), Normal)


def FloorFrame(Origin=(0.0, 0.0, 0.0)):
    """XY plane, sweeping up +z — the SolidArc floor plane."""
    return Frame(Origin, (1.0, 0.0, 0.0), (0.0, 1.0, 0.0), (0.0, 0.0, 1.0))


def UprightFrame(Origin=(0.0, 0.0, 0.0)):
    """XZ plane, sketch y → world z, normal −y — the SolidArc upright plane used for revolutions."""
    return Frame(Origin, (1.0, 0.0, 0.0), (0.0, 0.0, 1.0), (0.0, -1.0, 0.0))


def RotationZ(Angle):
    Cosine, Sine = math.cos(Angle), math.sin(Angle)
    return Frame((0.0, 0.0, 0.0), (Cosine, Sine, 0.0), (-Sine, Cosine, 0.0), (0.0, 0.0, 1.0))


def Compose(Outer, Inner):
    """Frame of Inner expressed through Outer (Outer ∘ Inner)."""
    return Frame(
        Outer.Place(Inner.Origin),
        Outer.Direct(Inner.XAxis),
        Outer.Direct(Inner.YAxis),
        Outer.Direct(Inner.ZAxis),
    )


#------------------------------------------------------------------------------------------------------------------------
#                                                   PLANAR PROFILES
#------------------------------------------------------------------------------------------------------------------------
# 📝 A profile is a closed loop of segments in 2D sketch coordinates. Each segment is either
#       ('Line', (x, y))                      — straight run to that point, or
#       ('Arc', (cx, cy), (x, y), Clockwise)  — circular run to that point about that centre.
#    The loop is implicitly closed from the last point back to the first. Loops are authored counter-clockwise for
#    outer boundaries; `RoundCorners` inserts tangent arcs that both the tessellator and SolidArc reproduce exactly.

def LineTo(Point):
    return ('Line', None, (float(Point[0]), float(Point[1])), False)


def ArcTo(Centre, Point, Clockwise):
    return ('Arc', (float(Centre[0]), float(Centre[1])), (float(Point[0]), float(Point[1])), bool(Clockwise))


def PolygonLoop(Points):
    return [LineTo(Point) for Point in Points]


def CircleLoop(Radius, Segments=24, Centre=(0.0, 0.0)):
    """A closed circular loop, counter-clockwise — the bore for a block that a shaft runs through."""
    Points = []
    for Index in range(Segments):
        Angle = 2.0 * math.pi * Index / Segments
        Points.append((Centre[0] + Radius * math.cos(Angle), Centre[1] + Radius * math.sin(Angle)))
    return PolygonLoop(Points)


def LoopPoints(Loop):
    return [Segment[2] for Segment in Loop]


def SignedArea(Points):
    Total = 0.0
    Count = len(Points)
    for Index in range(Count):
        Current, Following = Points[Index], Points[(Index + 1) % Count]
        Total += Current[0] * Following[1] - Following[0] * Current[1]
    return 0.5 * Total


def EnsureCounterClockwise(Loop):
    if SignedArea(LoopPoints(Loop)) >= 0.0:
        return Loop
    return ReverseLoop(Loop)


def ReverseLoop(Loop):
    """Reverse a loop, keeping each arc on its own centre and flipping its sense."""
    Points = LoopPoints(Loop)
    Count = len(Loop)
    Reversed = []
    for Index in range(Count - 1, -1, -1):
        Kind, Centre, _Point, Clockwise = Loop[Index]
        Landing = Points[Index - 1]
        if Kind == 'Arc':
            Reversed.append(('Arc', Centre, Landing, not Clockwise))
        else:
            Reversed.append(('Line', None, Landing, False))
    return Reversed


def RoundCorners(Points, Radius, Skip=()):
    """📝 Replace each corner of a closed polyline with a tangent arc of the given radius — the profile equivalent of a
       fillet. Corners listed in Skip, or too tight for the radius, stay sharp."""
    Count = len(Points)
    Loop = []
    Orientation = 1.0 if SignedArea(Points) >= 0.0 else -1.0
    for Index in range(Count):
        Previous = Points[(Index - 1) % Count]
        Corner = Points[Index]
        Following = Points[(Index + 1) % Count]
        CornerRadius = Radius if Index not in Skip else 0.0
        Incoming = (Corner[0] - Previous[0], Corner[1] - Previous[1])
        Outgoing = (Following[0] - Corner[0], Following[1] - Corner[1])
        IncomingLength = math.hypot(*Incoming)
        OutgoingLength = math.hypot(*Outgoing)
        if CornerRadius <= 0.0 or IncomingLength < Tolerance or OutgoingLength < Tolerance:
            Loop.append(LineTo(Corner))
            continue
        IncomingUnit = (Incoming[0] / IncomingLength, Incoming[1] / IncomingLength)
        OutgoingUnit = (Outgoing[0] / OutgoingLength, Outgoing[1] / OutgoingLength)
        CrossTerm = IncomingUnit[0] * OutgoingUnit[1] - IncomingUnit[1] * OutgoingUnit[0]
        DotTerm = IncomingUnit[0] * OutgoingUnit[0] + IncomingUnit[1] * OutgoingUnit[1]
        Turn = math.atan2(CrossTerm, DotTerm)
        if abs(Turn) < 1.0e-6 or abs(abs(Turn) - math.pi) < 1.0e-6:
            Loop.append(LineTo(Corner))
            continue
        Setback = CornerRadius / math.tan((math.pi - abs(Turn)) / 2.0)
        Setback = min(Setback, 0.49 * IncomingLength, 0.49 * OutgoingLength)
        if Setback < 1.0e-7:
            Loop.append(LineTo(Corner))
            continue
        EffectiveRadius = Setback * math.tan((math.pi - abs(Turn)) / 2.0)
        Entry = (Corner[0] - IncomingUnit[0] * Setback, Corner[1] - IncomingUnit[1] * Setback)
        Exit = (Corner[0] + OutgoingUnit[0] * Setback, Corner[1] + OutgoingUnit[1] * Setback)
        Sign = 1.0 if Turn > 0.0 else -1.0
        InwardNormal = (-IncomingUnit[1] * Sign, IncomingUnit[0] * Sign)
        Centre = (Entry[0] + InwardNormal[0] * EffectiveRadius, Entry[1] + InwardNormal[1] * EffectiveRadius)
        Loop.append(LineTo(Entry))
        Loop.append(ArcTo(Centre, Exit, Orientation * Sign < 0.0))
    return Loop


def TessellateLoop(Loop, ArcSegments=12):
    """Flatten a profile loop into a closed polyline of 2D points (no repeated closing point)."""
    Points = []
    Count = len(Loop)
    for Index in range(Count):
        Kind, Centre, Landing, Clockwise = Loop[Index]
        Start = Loop[Index - 1][2]
        if Kind != 'Arc':
            Points.append(Landing)
            continue
        StartAngle = math.atan2(Start[1] - Centre[1], Start[0] - Centre[0])
        EndAngle = math.atan2(Landing[1] - Centre[1], Landing[0] - Centre[0])
        Radius = 0.5 * (math.hypot(Start[0] - Centre[0], Start[1] - Centre[1]) +
                        math.hypot(Landing[0] - Centre[0], Landing[1] - Centre[1]))
        Sweep = EndAngle - StartAngle
        if Clockwise:
            while Sweep > 0.0:
                Sweep -= 2.0 * math.pi
        else:
            while Sweep < 0.0:
                Sweep += 2.0 * math.pi
        Steps = max(2, int(math.ceil(ArcSegments * abs(Sweep) / (0.5 * math.pi))))
        for Step in range(1, Steps + 1):
            Angle = StartAngle + Sweep * (Step / Steps)
            Points.append((Centre[0] + Radius * math.cos(Angle), Centre[1] + Radius * math.sin(Angle)))
    Cleaned = []
    for Point in Points:
        if not Cleaned or math.hypot(Point[0] - Cleaned[-1][0], Point[1] - Cleaned[-1][1]) > 1.0e-9:
            Cleaned.append(Point)
    if len(Cleaned) > 1 and math.hypot(Cleaned[0][0] - Cleaned[-1][0], Cleaned[0][1] - Cleaned[-1][1]) < 1.0e-9:
        Cleaned.pop()
    return Cleaned


#------------------------------------------------------------------------------------------------------------------------
#                                                     TRIANGULATION
#------------------------------------------------------------------------------------------------------------------------

def TriangulatePolygon(Points):
    """📝 Ear clipping for a simple polygon given counter-clockwise. Returns index triples into Points."""
    Count = len(Points)
    if Count < 3:
        return []
    Indices = list(range(Count))
    if SignedArea(Points) < 0.0:
        Indices.reverse()

    def Area(A, B, C):
        return (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0])

    def Inside(A, B, C, Point):
        return (Area(A, B, Point) >= -1.0e-12 and Area(B, C, Point) >= -1.0e-12 and Area(C, A, Point) >= -1.0e-12)

    Triangles = []
    Guard = 0
    while len(Indices) > 3 and Guard < 4 * Count * Count:
        Guard += 1
        Clipped = False
        for Slot in range(len(Indices)):
            Previous = Indices[(Slot - 1) % len(Indices)]
            Current = Indices[Slot]
            Following = Indices[(Slot + 1) % len(Indices)]
            A, B, C = Points[Previous], Points[Current], Points[Following]
            if Area(A, B, C) <= 1.0e-14:
                continue
            Blocked = False
            for Other in Indices:
                if Other in (Previous, Current, Following):
                    continue
                if Inside(A, B, C, Points[Other]):
                    Blocked = True
                    break
            if Blocked:
                continue
            Triangles.append((Previous, Current, Following))
            Indices.pop(Slot)
            Clipped = True
            break
        if not Clipped:
            break
    if len(Indices) == 3:
        Triangles.append((Indices[0], Indices[1], Indices[2]))
    return Triangles


def RotationMinimizingFrames(Points, Closed=False):
    """📝 Double-reflection rotation-minimizing frames along a polyline — a sweep that does not twist."""
    Count = len(Points)
    Tangents = []
    for Index in range(Count):
        if Index == 0:
            Direction = Subtract(Points[1], Points[0]) if not Closed else Subtract(Points[1], Points[-1])
        elif Index == Count - 1:
            Direction = Subtract(Points[-1], Points[-2]) if not Closed else Subtract(Points[0], Points[-2])
        else:
            Direction = Subtract(Points[Index + 1], Points[Index - 1])
        Tangents.append(Normalize(Direction))
    Reference = (0.0, 0.0, 1.0)
    if abs(Dot(Tangents[0], Reference)) > 0.9:
        Reference = (1.0, 0.0, 0.0)
    Normal = Normalize(Subtract(Reference, Scale(Tangents[0], Dot(Reference, Tangents[0]))))
    Frames = [Frame(Points[0], Normal, Cross(Tangents[0], Normal), Tangents[0])]
    for Index in range(1, Count):
        Previous = Frames[-1]
        Step = Subtract(Points[Index], Points[Index - 1])
        StepSquared = Dot(Step, Step)
        if StepSquared < 1.0e-18:
            Frames.append(Frame(Points[Index], Previous.XAxis, Previous.YAxis, Tangents[Index]))
            continue
        NormalLift = Subtract(Previous.XAxis, Scale(Step, 2.0 / StepSquared * Dot(Step, Previous.XAxis)))
        TangentLift = Subtract(Tangents[Index - 1], Scale(Step, 2.0 / StepSquared * Dot(Step, Tangents[Index - 1])))
        Bridge = Subtract(Tangents[Index], TangentLift)
        BridgeSquared = Dot(Bridge, Bridge)
        if BridgeSquared < 1.0e-18:
            NextNormal = NormalLift
        else:
            NextNormal = Subtract(NormalLift, Scale(Bridge, 2.0 / BridgeSquared * Dot(Bridge, NormalLift)))
        NextNormal = Normalize(Subtract(NextNormal, Scale(Tangents[Index], Dot(NextNormal, Tangents[Index]))))
        Frames.append(Frame(Points[Index], NextNormal, Cross(Tangents[Index], NextNormal), Tangents[Index]))
    return Frames
