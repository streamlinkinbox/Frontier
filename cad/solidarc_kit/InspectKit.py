#==========================================================================================================================================
#                                                          INSPECTKIT.PY
#==========================================================================================================================================
# 🧩 Assembly audit. Tessellates each solid on its own and reports the three faults you cannot see in a
#    silhouette render:
#      · FLOATING      — a solid that touches neither the floor nor any other solid
#      · BURIED        — a solid almost entirely swallowed by another (wasted geometry, z-fighting shells)
#      · INTERPENETRATING — two solids of different materials that pass through each other's skin
#
#    A rest pose that passes proves nothing about a machine that moves, so `--poses N` replays every clip
#    and runs the same audit on the posed solids. That is how you catch a rope authored on the hook it is
#    supposed to hold up, or a ram whose rod leaves its barrel 40 degrees into the lift.
#
#    python3 Automation/StudioKit/InspectKit.py [--only Name] [--contact 0.0015] [--poses 5]

import argparse
import math
import sys
from pathlib import Path

ToolRoot = Path(__file__).resolve().parent
sys.path.insert(0, str(ToolRoot))

from MeshKit import Mesh                                                                     # noqa: E402

FirmSpread = 0.008          # a joint narrower than 8 mm across is not carrying anything
ContactTolerance = 0.0015                                                                    # 1.5 mm counts as touching


class SolidProbe:
    """One tessellated solid plus the accelerators the pair tests need."""

    def __init__(self, Record, Index):
        self.Index = Index
        self.Caption = getattr(Record, 'Caption', '?')
        self.Material = getattr(Record, 'Material', '?')
        self.Kind = type(Record).__name__
        Scratch = Mesh()
        Record.Tessellate(Scratch)
        self.Positions = Scratch.Positions
        self.Triangles = Scratch.Triangles
        if self.Positions:
            self.Low = tuple(min(Point[Axis] for Point in self.Positions) for Axis in range(3))
            self.High = tuple(max(Point[Axis] for Point in self.Positions) for Axis in range(3))
        else:
            self.Low = self.High = (0.0, 0.0, 0.0)
        self.Span = max(self.High[Axis] - self.Low[Axis] for Axis in range(3))

    def Volume(self):
        """Signed volume via the divergence theorem — our solids are closed, so this is exact."""
        Total = 0.0
        for (A, B, C) in self.Triangles:
            PointA, PointB, PointC = self.Positions[A], self.Positions[B], self.Positions[C]
            Total += (PointA[0] * (PointB[1] * PointC[2] - PointC[1] * PointB[2])
                      - PointA[1] * (PointB[0] * PointC[2] - PointC[0] * PointB[2])
                      + PointA[2] * (PointB[0] * PointC[1] - PointC[0] * PointB[1]))
        return abs(Total) / 6.0


def BoxesOverlap(First, Second, Margin=0.0):
    for Axis in range(3):
        if First.High[Axis] + Margin < Second.Low[Axis] or Second.High[Axis] + Margin < First.Low[Axis]:
            return False
    return True


def PointInside(Probe, Point):
    """Ray cast along +x; our solids are watertight so an odd crossing count means inside."""
    if not (Probe.Low[0] - 1e-9 <= Point[0] <= Probe.High[0] + 1e-9
            and Probe.Low[1] <= Point[1] <= Probe.High[1]
            and Probe.Low[2] <= Point[2] <= Probe.High[2]):
        return False
    Crossings = 0
    Y, Z = Point[1], Point[2]
    for (A, B, C) in Probe.Triangles:
        PointA, PointB, PointC = Probe.Positions[A], Probe.Positions[B], Probe.Positions[C]
        #-- 2D inclusion test in the (y, z) plane --------------------------------------------------------------------
        Ay, Az = PointA[1] - Y, PointA[2] - Z
        By, Bz = PointB[1] - Y, PointB[2] - Z
        Cy, Cz = PointC[1] - Y, PointC[2] - Z
        First = Ay * Bz - Az * By
        Second = By * Cz - Bz * Cy
        Third = Cy * Az - Cz * Ay
        if not ((First >= 0 and Second >= 0 and Third >= 0) or (First <= 0 and Second <= 0 and Third <= 0)):
            continue
        Area = First + Second + Third
        if abs(Area) < 1e-18:
            continue
        Hit = (Second * PointA[0] + Third * PointB[0] + First * PointC[0]) / Area
        if Hit > Point[0]:
            Crossings += 1
    return Crossings % 2 == 1


def SampleOf(Probe, Limit=80):
    """Surface points for proximity work — vertices spread evenly across the whole list."""
    Positions = Probe.Positions
    Count = len(Positions)
    if Count == 0:
        return []
    Taken = min(Limit, Count)
    if Taken == 1:
        return [Positions[0]]
    return [Positions[(Index * (Count - 1)) // (Taken - 1)] for Index in range(Taken)]


def InteriorOf(Probe, Limit=46, Depth=0.0004):
    """📝 Points that are unambiguously *in* the solid: each triangle's centroid, stepped `Depth` along its inward
       normal. Two reasons it is not just a vertex list. A part mounted flush has its whole mating face exactly on
       the neighbour's surface, where a ray cast is a coin toss — stepping inward settles it. And a fixed stride
       over vertices aliases badly: a lathed ring emits four vertices per segment, so a stride that is a multiple
       of four lands every single sample on the same face of the ring and reports it 100% buried."""
    Triangles = Probe.Triangles
    Count = len(Triangles)
    if Count == 0:
        return []
    Taken = min(Limit, Count)
    Points = []
    for Index in range(Taken):
        Slot = (Index * (Count - 1)) // (Taken - 1) if Taken > 1 else 0
        A, B, C = Triangles[Slot]
        PointA, PointB, PointC = Probe.Positions[A], Probe.Positions[B], Probe.Positions[C]
        Centre = [(PointA[Axis] + PointB[Axis] + PointC[Axis]) / 3.0 for Axis in range(3)]
        Edge1 = [PointB[Axis] - PointA[Axis] for Axis in range(3)]
        Edge2 = [PointC[Axis] - PointA[Axis] for Axis in range(3)]
        Normal = (Edge1[1] * Edge2[2] - Edge1[2] * Edge2[1],
                  Edge1[2] * Edge2[0] - Edge1[0] * Edge2[2],
                  Edge1[0] * Edge2[1] - Edge1[1] * Edge2[0])
        Span = math.sqrt(Normal[0] ** 2 + Normal[1] ** 2 + Normal[2] ** 2)
        if Span < 1e-15:
            continue
        Points.append(tuple(Centre[Axis] - Normal[Axis] / Span * Depth for Axis in range(3)))
    return Points


def PointTriangleSquared(Point, A, B, C):
    """Squared distance from a point to a triangle — closest feature, not just the corners."""
    AB = (B[0] - A[0], B[1] - A[1], B[2] - A[2])
    AC = (C[0] - A[0], C[1] - A[1], C[2] - A[2])
    AP = (Point[0] - A[0], Point[1] - A[1], Point[2] - A[2])
    D1 = AB[0] * AP[0] + AB[1] * AP[1] + AB[2] * AP[2]
    D2 = AC[0] * AP[0] + AC[1] * AP[1] + AC[2] * AP[2]
    if D1 <= 0.0 and D2 <= 0.0:
        Closest = A
    else:
        BP = (Point[0] - B[0], Point[1] - B[1], Point[2] - B[2])
        D3 = AB[0] * BP[0] + AB[1] * BP[1] + AB[2] * BP[2]
        D4 = AC[0] * BP[0] + AC[1] * BP[1] + AC[2] * BP[2]
        if D3 >= 0.0 and D4 <= D3:
            Closest = B
        else:
            Corner = D1 * D4 - D3 * D2
            CP = (Point[0] - C[0], Point[1] - C[1], Point[2] - C[2])
            D5 = AB[0] * CP[0] + AB[1] * CP[1] + AB[2] * CP[2]
            D6 = AC[0] * CP[0] + AC[1] * CP[1] + AC[2] * CP[2]
            if Corner <= 0.0 and D1 >= 0.0 and D3 <= 0.0:
                Share = D1 / (D1 - D3) if D1 != D3 else 0.0
                Closest = tuple(A[Axis] + Share * AB[Axis] for Axis in range(3))
            elif D6 >= 0.0 and D5 <= D6:
                Closest = C
            else:
                Edge = D5 * D2 - D1 * D6
                if Edge <= 0.0 and D2 >= 0.0 and D6 <= 0.0:
                    Share = D2 / (D2 - D6) if D2 != D6 else 0.0
                    Closest = tuple(A[Axis] + Share * AC[Axis] for Axis in range(3))
                else:
                    Far = D3 * D6 - D5 * D4
                    if Far <= 0.0 and (D4 - D3) >= 0.0 and (D5 - D6) >= 0.0:
                        Divisor = (D4 - D3) + (D5 - D6)
                        Share = (D4 - D3) / Divisor if Divisor else 0.0
                        Closest = tuple(B[Axis] + Share * (C[Axis] - B[Axis]) for Axis in range(3))
                    else:
                        Total = Far + Edge + Corner
                        if Total <= 0.0:
                            Closest = A
                        else:
                            V, W = Edge / Total, Corner / Total
                            Closest = tuple(A[Axis] + AB[Axis] * V + AC[Axis] * W for Axis in range(3))
    return sum((Point[Axis] - Closest[Axis]) ** 2 for Axis in range(3))


def FacesWithin(Probe, Low, High, Limit=900):
    """The probe's triangles that fall inside the given box, as explicit corner triples."""
    Faces = []
    for (A, B, C) in Probe.Triangles:
        PointA, PointB, PointC = Probe.Positions[A], Probe.Positions[B], Probe.Positions[C]
        if any(min(PointA[Axis], PointB[Axis], PointC[Axis]) > High[Axis] or
               max(PointA[Axis], PointB[Axis], PointC[Axis]) < Low[Axis] for Axis in range(3)):
            continue
        Faces.append((PointA, PointB, PointC))
        if len(Faces) > Limit:
            break
    return Faces


def SurfaceSamples(Probe, Low, High, Limit=400, Spacing=0.005):
    """📝 Points on the probe's skin inside the given box: its vertices, plus points spread ACROSS any
       triangle big enough to cross the box without putting a vertex in it.

       Vertices alone have a blind spot. A 700 mm rail authored as two stations carries no vertex anywhere
       along its length, so a shelf resting on the middle of that rail measured as untouched — the shelf
       came out as a separate sub-assembly and the auditor blamed a post it merely brushed."""
    Points = [Point for Point in Probe.Positions
              if all(Low[Axis] <= Point[Axis] <= High[Axis] for Axis in range(3))]
    for (IndexA, IndexB, IndexC) in Probe.Triangles:
        A, B, C = Probe.Positions[IndexA], Probe.Positions[IndexB], Probe.Positions[IndexC]
        if any(min(A[Axis], B[Axis], C[Axis]) > High[Axis] or
               max(A[Axis], B[Axis], C[Axis]) < Low[Axis] for Axis in range(3)):
            continue
        Longest = max(math.dist(A, B), math.dist(B, C), math.dist(C, A))
        if Longest <= Spacing:
            continue
        Steps = min(6, int(Longest / Spacing) + 1)
        for Down in range(Steps + 1):
            for Over in range(Steps + 1 - Down):
                U, V = Down / Steps, Over / Steps
                W = 1.0 - U - V
                Spot = tuple(A[Axis] * W + B[Axis] * U + C[Axis] * V for Axis in range(3))
                if all(Low[Axis] <= Spot[Axis] <= High[Axis] for Axis in range(3)):
                    Points.append(Spot)
        if len(Points) > 3000:
            break
    if len(Points) > Limit:
        Points = [Points[(Index * (len(Points) - 1)) // (Limit - 1)] for Index in range(Limit)]
    return Points


def ReachesSurface(Points, Probe, Low, High, Square):
    """Does any of these points come within reach of the probe's skin inside the given box?"""
    Faces = FacesWithin(Probe, Low, High)
    for Point in Points:
        for (A, B, C) in Faces:
            if PointTriangleSquared(Point, A, B, C) <= Square:
                return True
    return False


def NearContact(First, Second, Tolerance):
    """📝 True when the two skins come within Tolerance of each other.

       This used to compare vertex lists, which quietly failed the most common case in the kit: a flat pad
       resting on a flat face. Neither solid has a vertex where they meet, so two parts in perfect contact
       were reported as a detached island — and the cure was to nudge dimensions until vertices happened to
       land on top of each other. Points are now measured against the other solid's triangles."""
    Low = [max(First.Low[Axis], Second.Low[Axis]) - Tolerance for Axis in range(3)]
    High = [min(First.High[Axis], Second.High[Axis]) + Tolerance for Axis in range(3)]
    if any(High[Axis] < Low[Axis] for Axis in range(3)):
        return False
    Square = Tolerance * Tolerance
    for Probe, Other in ((First, Second), (Second, First)):
        Points = SurfaceSamples(Probe, Low, High)
        if Points and ReachesSurface(Points, Other, Low, High, Square):
            return True
    return False


def ContactSpread(First, Second, Tolerance):
    """📝 How WIDE the contact between two skins is, in metres across the patch.

       Touching is not the same as being joined. A tube resting tangentially on a dome touches, but the patch
       is a point — in the real world that part would fall off. A tube socketed into that dome shares a
       cylinder of surface, so the patch is as wide as the socket. Measuring the patch is what separates a
       joint with hardware in it from two solids left leaning against each other."""
    Low = [max(First.Low[Axis], Second.Low[Axis]) - Tolerance for Axis in range(3)]
    High = [min(First.High[Axis], Second.High[Axis]) + Tolerance for Axis in range(3)]
    if any(High[Axis] < Low[Axis] for Axis in range(3)):
        return 0.0
    Square = Tolerance * Tolerance
    Patch = []
    for Probe, Other in ((First, Second), (Second, First)):
        Points = SurfaceSamples(Probe, Low, High)
        if not Points:
            continue
        Faces = FacesWithin(Other, Low, High)
        for Point in Points:
            for (A, B, C) in Faces:
                if PointTriangleSquared(Point, A, B, C) <= Square:
                    Patch.append(Point)
                    break
    if len(Patch) < 2:
        return 0.0
    Least = [min(Point[Axis] for Point in Patch) for Axis in range(3)]
    Most = [max(Point[Axis] for Point in Patch) for Axis in range(3)]
    return math.sqrt(sum((Most[Axis] - Least[Axis]) ** 2 for Axis in range(3)))


def DetailOf(First, Second):
    """📝 True when one solid is declared detail of the other — `Knob` and `Knob.Flute3`, `Wheel` and
       `Wheel.Ridge`. Those are meant to merge into one body, so their overlap is a union, not a defect.

       This is a caption rule on purpose. The obvious shortcut is to excuse any two solids that share a
       material, but that is exactly what hides the real faults: four barn doors cutting through each other are
       all the same black plastic."""
    Parent, Child = First.Caption, Second.Caption
    return Child.startswith(Parent + '.') or Parent.startswith(Child + '.')


def InteriorWithin(Probe, Low, High, Depth=0.0004, Spacing=0.004):
    """Inward-offset surface samples lying in the given box, spread ACROSS each triangle rather than taken only at
       its centroid.

       A 440 mm chrome rod is two triangles per side segment, and their centroids sit at the middle of the rod.
       Test only centroids and the rod can run clean through a 52 mm clamp block without a single sample landing
       inside it. Large triangles are therefore subdivided until the samples are finer than the overlap itself."""
    Points = []
    Step = max(0.0015, min(Spacing, 0.5 * min(High[Axis] - Low[Axis] for Axis in range(3)) or Spacing))
    for (A, B, C) in Probe.Triangles:
        PointA, PointB, PointC = Probe.Positions[A], Probe.Positions[B], Probe.Positions[C]
        #-- skip triangles whose own box misses the overlap entirely ------------------------------------------
        if any(min(PointA[Axis], PointB[Axis], PointC[Axis]) > High[Axis] or
               max(PointA[Axis], PointB[Axis], PointC[Axis]) < Low[Axis] for Axis in range(3)):
            continue
        Edge1 = [PointB[Axis] - PointA[Axis] for Axis in range(3)]
        Edge2 = [PointC[Axis] - PointA[Axis] for Axis in range(3)]
        Normal = (Edge1[1] * Edge2[2] - Edge1[2] * Edge2[1],
                  Edge1[2] * Edge2[0] - Edge1[0] * Edge2[2],
                  Edge1[0] * Edge2[1] - Edge1[1] * Edge2[0])
        Span = math.sqrt(Normal[0] ** 2 + Normal[1] ** 2 + Normal[2] ** 2)
        if Span < 1e-15:
            continue
        Offset = tuple(-Normal[Axis] / Span * Depth for Axis in range(3))
        Longest = math.sqrt(max(sum((PointB[Axis] - PointA[Axis]) ** 2 for Axis in range(3)),
                                sum((PointC[Axis] - PointB[Axis]) ** 2 for Axis in range(3)),
                                sum((PointA[Axis] - PointC[Axis]) ** 2 for Axis in range(3))))
        Level = max(1, min(10, int(Longest / Step) + 1))
        for Row in range(Level):
            for Column in range(Level - Row):
                U = (Row + 0.34) / Level
                V = (Column + 0.33) / Level
                W = 1.0 - U - V
                Sample = tuple(PointA[Axis] * W + PointB[Axis] * U + PointC[Axis] * V + Offset[Axis]
                               for Axis in range(3))
                if all(Low[Axis] <= Sample[Axis] <= High[Axis] for Axis in range(3)):
                    Points.append(Sample)
    return Points


def Crossing(First, Second, Limit=320):
    """📝 Do the two surfaces pass through each other? Each solid's skin is sampled inside the shared box and
       tested against the other's volume. Both directions must register.

       One direction alone is a part seated in a socket — a leg in its foot, a spigot in its collar — which is
       how the kit is meant to go together. Both directions means the solids genuinely occupy the same space:
       either they should be welded into one body, or one of them is in the wrong place.

       A volume-fraction test cannot see this. Two panels crossing near a corner share a sliver of volume that
       is a rounding error next to either panel, and the fraction stays near zero while the render shows one
       plate sticking out through the other."""
    Low = [max(First.Low[Axis], Second.Low[Axis]) for Axis in range(3)]
    High = [min(First.High[Axis], Second.High[Axis]) for Axis in range(3)]
    if any(High[Axis] < Low[Axis] for Axis in range(3)):
        return 0, 0
    PointsFirst = InteriorWithin(First, Low, High)[:Limit]
    PointsSecond = InteriorWithin(Second, Low, High)[:Limit]
    if not PointsFirst or not PointsSecond:
        return 0, 0
    InFirst = sum(1 for Point in PointsSecond if PointInside(First, Point))
    if InFirst < 2:
        return InFirst, 0
    return InFirst, sum(1 for Point in PointsFirst if PointInside(Second, Point))


def InspectPart(Kit, Tolerance=ContactTolerance):
    #-- A hanging part declares the clearance under it, and THAT plane is its floor. A pendant whose lens
    #   is 2.1 m up is not unsupported: it is screwed to a ceiling the model does not include.
    Ground = getattr(Kit, 'Hover', 0.0)
    Probes = [SolidProbe(Record, Index) for Index, Record in enumerate(Kit.Solids)]
    Probes = [Probe for Probe in Probes if Probe.Triangles]
    Count = len(Probes)

    Touching = [[] for _ in range(Count)]
    Firmly = [[] for _ in range(Count)]
    Grazing = []
    Buried = []
    Interpenetrating = []
    Welded = getattr(Kit, 'WeldOf', lambda Caption: None)

    for First in range(Count):
        for Second in range(First + 1, Count):
            A, B = Probes[First], Probes[Second]
            if not BoxesOverlap(A, B, Tolerance):
                continue
            #-- Overlapping BOXES are not contact. A 440 mm support rod runs straight through the hollow middle
            #   of the matte box without grazing a single wall, and a box test called that a joint — then
            #   blamed the matte box for resting on the rod. Either the skins come within tolerance, or some
            #   material of one genuinely lies inside the other.
            Shared = None
            if not NearContact(A, B, Tolerance):
                Shared = Crossing(A, B)
                if Shared[0] < 1 and Shared[1] < 1:
                    continue
            Touching[First].append(Second)
            Touching[Second].append(First)

            #-- How deeply do they share space? --------------------------------------------------------------------
            SampleA, SampleB = InteriorOf(A), InteriorOf(B)
            InsideA = sum(1 for Point in SampleB if PointInside(A, Point)) / max(1, len(SampleB))
            InsideB = sum(1 for Point in SampleA if PointInside(B, Point)) / max(1, len(SampleA))

            #-- Is this a joint, or are they just leaning on each other? -------------------------------------------
            OneBody = (DetailOf(A, B) or
                       (Welded(A.Caption) is not None and Welded(A.Caption) is Welded(B.Caption)))
            Fitted = InsideA > 0.004 or InsideB > 0.004          # material actually shares space: a fit
            if OneBody or Fitted or ContactSpread(A, B, Tolerance) >= FirmSpread:
                Firmly[First].append(Second)
                Firmly[Second].append(First)
            else:
                Grazing.append((A, B))

            if InsideA > 0.93 and B.Volume() < A.Volume():
                Buried.append((B, A, InsideA))
            elif InsideB > 0.93 and A.Volume() < B.Volume():
                Buried.append((A, B, InsideB))
            elif DetailOf(A, B):
                pass
            elif Welded(A.Caption) is not None and Welded(A.Caption) is Welded(B.Caption):
                pass                                            # declared one piece: the overlap is the weld
            else:
                InA, InB = Shared if Shared is not None else Crossing(A, B)
                if InA >= 2 and InB >= 2:
                    Interpenetrating.append((A, B, max(InsideA, InsideB)))

    #-- Floating: no neighbour and not standing on the floor --------------------------------------------------------
    Floating = []
    for Index, Probe in enumerate(Probes):
        if Touching[Index]:
            continue
        if Probe.Low[2] <= Ground + Tolerance:
            continue
        Floating.append(Probe)

    #-- Islands: connected components, so a detached cluster shows up too -------------------------------------------
    def Components(Edges):
        Seen, Groups = set(), []
        for Start in range(Count):
            if Start in Seen:
                continue
            Stack, Group = [Start], []
            Seen.add(Start)
            while Stack:
                Node = Stack.pop()
                Group.append(Node)
                for Next in Edges[Node]:
                    if Next not in Seen:
                        Seen.add(Next)
                        Stack.append(Next)
            Groups.append(Group)
        Groups.sort(key=len, reverse=True)
        return Groups

    Islands = Components(Touching)

    #-- Which grazes are actually holding something on? A tangent contact is only a fault when it is the
    #   only thing joining two sub-assemblies: that is the part the render shows hovering in mid-air.
    Firm = Components(Firmly)
    Home = {}
    for Number, Group in enumerate(Firm):
        for Index in Group:
            Home[Index] = Number
    #-- A group that reaches the floor is held up by the floor: a sandbag, an apple box and a mains lead
    #   coiled on the ground are not "unsupported" just because nothing is bolted to them.
    Grounded = set()
    for Number, Group in enumerate(Firm):
        if any(Probes[Index].Low[2] <= Ground + Tolerance for Index in Group):
            Grounded.add(Number)
    Order = {id(Probe): Index for Index, Probe in enumerate(Probes)}
    Loose = []
    Reported = set()
    for A, B in Grazing:
        Pair = (Home[Order[id(A)]], Home[Order[id(B)]])
        Key = (min(Pair), max(Pair))
        if Pair[0] == Pair[1] or Key in Reported:
            continue
        if Pair[0] in Grounded and Pair[1] in Grounded:
            continue
        Reported.add(Key)
        Loose.append((A, B))

    return {'Probes': Probes, 'Floating': Floating, 'Buried': Buried, 'Grazing': Loose,
            'Interpenetrating': Interpenetrating, 'Islands': Islands}


class PosedRecord:
    """One authored solid, carried to where its link puts it at this instant of a clip."""

    def __init__(self, Record, Transform):
        self.Record, self.Transform = Record, Transform
        self.Caption = getattr(Record, 'Caption', '?')
        self.Material = getattr(Record, 'Material', '?')

    def Tessellate(self, Target):
        from Assembly import RigApply
        Scratch = Mesh()
        self.Record.Tessellate(Scratch)
        Scratch.Positions = [RigApply(self.Transform, Point) for Point in Scratch.Positions]
        Target.Merge(Scratch)


class PosedKit:
    """📝 A part frozen at one instant of one clip, shaped like a `Part` so `InspectPart` cannot tell.

       The rest pose is the only pose the kit used to audit, and it is the one pose where everything is
       guaranteed to be right, because it is the pose the geometry was written in. Everything that comes
       apart — a fall drawn from the drum to a block that then hoists away from it, a telescope whose pads
       slide out of the stage they bridge — comes apart somewhere in between."""

    def __init__(self, Kit, Motion, Time):
        World = Kit.Pose(Motion, Time)
        self.Name = Kit.Name
        self.Solids = [PosedRecord(Record, World[Name])
                       for Name, Records in Kit.Groups() for Record in Records]
        self.Hover = getattr(Kit, 'Hover', 0.0)
        self.WeldOf = Kit.WeldOf


def InspectPose(Kit, Motion, Time, Tolerance=ContactTolerance):
    """The same audit, run on the machine as it is at `Time` seconds into `Motion`."""
    return InspectPart(PosedKit(Kit, Motion, Time), Tolerance)


def FaultCount(Report):
    return (len(Report['Floating']) + len(Report['Buried']) + len(Report['Interpenetrating'])
            + len(Report['Grazing']) + max(0, len(Report['Islands']) - 1))


def Main():
    #-- 📝 One catalogue, imported, not three lists kept in step by hand. A part that is in the build
    #   but not in this list is worse than a part that is in neither: it ships, and nothing ever looks
    #   at it. That is exactly how the first aeroplane here passed its build and rendered nothing.
    from BuildStudioKit import KitCatalogue

    Catalogue = [Builder for _Department, Builder in KitCatalogue]

    Parser = argparse.ArgumentParser(description='Audit the studio kit assemblies.')
    Parser.add_argument('--only', default='')
    Parser.add_argument('--contact', type=float, default=ContactTolerance)
    Parser.add_argument('--poses', type=int, default=0,
                        help='also audit each clip at N sampled instants')
    Options = Parser.parse_args()

    Total = 0
    for Builder in Catalogue:
        Kit = Builder()
        if Options.only and Options.only.lower() not in Kit.Name.lower():
            continue
        Report = InspectPart(Kit, Options.contact)
        Faults = (len(Report['Floating']) + len(Report['Buried']) + len(Report['Interpenetrating'])
                  + len(Report['Grazing']) + max(0, len(Report['Islands']) - 1))
        Islands = [Group for Group in Report['Islands'] if len(Group) > 0]
        Total += Faults
        print('%-20s %3d solids · %d island(s)%s'
              % (Kit.Name, len(Report['Probes']), len(Islands), '' if not Faults else '  ← %d fault(s)' % Faults))
        for Probe in Report['Floating']:
            print('    FLOATING        %-26s %-14s  base z = %+.1f mm'
                  % (Probe.Caption, Probe.Kind, Probe.Low[2] * 1000))
        for Small, Large, Fraction in Report['Buried']:
            print('    BURIED          %-26s is %.0f%% inside %s'
                  % (Small.Caption, Fraction * 100, Large.Caption))
        for A, B, Fraction in Report['Interpenetrating']:
            print('    INTERPENETRATES %-26s ↔ %-24s %.0f%%  (%s / %s)'
                  % (A.Caption, B.Caption, Fraction * 100, A.Material, B.Material))
        for A, B in Report['Grazing']:
            print('    GRAZING JOINT   %-26s ↔ %-24s rests on it; nothing holds it'
                  % (A.Caption, B.Caption))
        if len(Islands) > 1:
            for Group in Islands[1:]:
                Names = ', '.join(Report['Probes'][Index].Caption for Index in Group[:4])
                print('    DETACHED GROUP  %d solid(s): %s' % (len(Group), Names))

        #-- The same questions, asked of the machine while it is moving ------------------------------------
        for Clip in (getattr(Kit, 'Clips', []) if Options.poses else []):
            for Step in range(Options.poses):
                Time = Clip.Duration * Step / max(1, Options.poses - 1)
                if Step == 0 and Clip is Kit.Clips[0]:
                    continue                                    # that is the rest pose, already audited
                Posed = InspectPose(Kit, Clip, Time, Options.contact)
                Count = FaultCount(Posed)
                if not Count:
                    continue
                Total += Count
                print('    %-12s t = %5.2f s  ← %d fault(s)' % (Clip.Name, Time, Count))
                for Probe in Posed['Floating']:
                    print('        FLOATING        %s' % Probe.Caption)
                for A, B, Fraction in Posed['Interpenetrating']:
                    print('        INTERPENETRATES %-26s ↔ %-24s %.0f%%' % (A.Caption, B.Caption,
                                                                            Fraction * 100))
                for A, B, Fraction in Posed['Buried']:
                    print('        BURIED          %-26s in %s' % (A.Caption, B.Caption))
                for A, B in Posed['Grazing']:
                    print('        GRAZING JOINT   %-26s ↔ %s' % (A.Caption, B.Caption))
                for Group in Posed['Islands'][1:]:
                    Names = ', '.join(Posed['Probes'][Index].Caption for Index in Group[:4])
                    print('        DETACHED GROUP  %d solid(s): %s' % (len(Group), Names))
    print('\n%d assembly fault(s)' % Total)
    return 1 if Total else 0


if __name__ == '__main__':
    raise SystemExit(Main())
