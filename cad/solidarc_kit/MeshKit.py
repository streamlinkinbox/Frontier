#==========================================================================================================================================
#                                                            MESHKIT.PY
#==========================================================================================================================================
# 🧩 Dependency-free triangle mesh builder, crease-aware normal solver and Wavefront OBJ / glTF 2.0 GLB writers.

import base64
import json
import math
import struct

from Geometry import (
    Add, Cross, Distance, Dot, Frame, Length, Normalize, RotationMinimizingFrames, Scale, Subtract,
    TessellateLoop, TriangulatePolygon,
)


#------------------------------------------------------------------------------------------------------------------------
#                                                        MESH BUFFER
#------------------------------------------------------------------------------------------------------------------------

class Mesh:
    """📝 Triangle soup grouped by material. Positions are world-space metres; normals are solved on export."""

    def __init__(self):
        self.Positions = []
        self.Triangles = []
        self.TriangleMaterials = []

    def AddVertex(self, Position):
        self.Positions.append(Position)
        return len(self.Positions) - 1

    def AddTriangle(self, A, B, C, Material):
        if A == B or B == C or C == A:
            return
        self.Triangles.append((A, B, C))
        self.TriangleMaterials.append(Material)

    def AddQuad(self, A, B, C, D, Material):
        self.AddTriangle(A, B, C, Material)
        self.AddTriangle(A, C, D, Material)

    def Merge(self, Other):
        Offset = len(self.Positions)
        self.Positions.extend(Other.Positions)
        for (A, B, C), Material in zip(Other.Triangles, Other.TriangleMaterials):
            self.Triangles.append((A + Offset, B + Offset, C + Offset))
            self.TriangleMaterials.append(Material)

    def Bounds(self):
        if not self.Positions:
            return ((0.0, 0.0, 0.0), (0.0, 0.0, 0.0))
        Low = [min(Position[Axis] for Position in self.Positions) for Axis in range(3)]
        High = [max(Position[Axis] for Position in self.Positions) for Axis in range(3)]
        return (tuple(Low), tuple(High))

    def TriangleCount(self):
        return len(self.Triangles)


#------------------------------------------------------------------------------------------------------------------------
#                                                   PRIMITIVE BUILDERS
#------------------------------------------------------------------------------------------------------------------------
# 📝 Every builder authors in local coordinates (sketch x / y, sweep along +z) and places the result through `Frame`,
#    mirroring exactly how the matching SolidArc sketch plus sweep step is authored.

def BuildExtrusion(Target, Frame_, Loop, Height, Material, ArcSegments=12, Start=0.0):
    """Closed planar loop swept from z = Start to z = Height."""
    Outline = TessellateLoop(Loop, ArcSegments)
    if len(Outline) < 3:
        return
    Triangles = TriangulatePolygon(Outline)
    Count = len(Outline)
    Base = [Target.AddVertex(Frame_.Place((Point[0], Point[1], Start))) for Point in Outline]
    Cap = [Target.AddVertex(Frame_.Place((Point[0], Point[1], Height))) for Point in Outline]
    Upwards = Height >= Start
    for (A, B, C) in Triangles:
        if Upwards:
            Target.AddTriangle(Base[A], Base[C], Base[B], Material)
            Target.AddTriangle(Cap[A], Cap[B], Cap[C], Material)
        else:
            Target.AddTriangle(Base[A], Base[B], Base[C], Material)
            Target.AddTriangle(Cap[A], Cap[C], Cap[B], Material)
    for Index in range(Count):
        Following = (Index + 1) % Count
        if Upwards:
            Target.AddQuad(Base[Index], Base[Following], Cap[Following], Cap[Index], Material)
        else:
            Target.AddQuad(Base[Index], Cap[Index], Cap[Following], Base[Following], Material)


def LoopParameter(Points):
    """Normalised cumulative arc length around a closed loop — len(Points) + 1 values running 0 … 1."""
    Running, Parameter = 0.0, [0.0]
    for Index in range(len(Points)):
        Following = Points[(Index + 1) % len(Points)]
        Current = Points[Index]
        Running += math.hypot(Following[0] - Current[0], Following[1] - Current[1])
        Parameter.append(Running)
    Total = Running if Running > 1.0e-12 else 1.0
    return [Value / Total for Value in Parameter]


def AlignLoop(Reference, Points):
    """Rotate a loop so its first vertex sits closest to the reference loop's first vertex — stops the cap strip
       between two rings from winding up twisted."""
    Anchor = Reference[0]
    Nearest = min(range(len(Points)),
                  key=lambda Index: (Points[Index][0] - Anchor[0]) ** 2 + (Points[Index][1] - Anchor[1]) ** 2)
    return Points[Nearest:] + Points[:Nearest]


def BridgeRings(Target, Rim, Hole, RimParameter, HoleParameter, Material, Reverse):
    """📝 Fill the annulus between two concentric rings of vertex slots, both wound counter-clockwise. The rings are
       merge-walked by arc length so every rim edge and every hole edge is consumed exactly once, and consecutive
       triangles traverse their shared diagonal in opposite directions — the cap then seals against the side walls
       edge for edge instead of tearing along the seam."""
    RimCount, HoleCount = len(Rim), len(Hole)
    Step = Bore = 0
    while Step < RimCount or Bore < HoleCount:
        Advance = Bore >= HoleCount or (Step < RimCount and RimParameter[Step + 1] <= HoleParameter[Bore + 1])
        if Advance:
            First = Rim[Step % RimCount]
            Second = Rim[(Step + 1) % RimCount]
            Third = Hole[Bore % HoleCount]
            Step += 1
        else:
            First = Rim[Step % RimCount]
            Second = Hole[(Bore + 1) % HoleCount]
            Third = Hole[Bore % HoleCount]
            Bore += 1
        if Reverse:
            Target.AddTriangle(First, Third, Second, Material)
        else:
            Target.AddTriangle(First, Second, Third, Material)


def BuildHollowExtrusion(Target, Frame_, OuterLoop, InnerLoop, Height, Material, ArcSegments=12, Start=0.0):
    """Annular sweep — the SolidArc Tube tile: an outer loop with one inner loop cut out of both caps."""
    Outer = TessellateLoop(OuterLoop, ArcSegments)
    Inner = TessellateLoop(InnerLoop, ArcSegments)
    if len(Outer) < 3 or len(Inner) < 3:
        return
    Inner = AlignLoop(Outer, Inner)
    OuterBase = [Target.AddVertex(Frame_.Place((Point[0], Point[1], Start))) for Point in Outer]
    OuterCap = [Target.AddVertex(Frame_.Place((Point[0], Point[1], Height))) for Point in Outer]
    InnerBase = [Target.AddVertex(Frame_.Place((Point[0], Point[1], Start))) for Point in Inner]
    InnerCap = [Target.AddVertex(Frame_.Place((Point[0], Point[1], Height))) for Point in Inner]
    OuterParameter, InnerParameter = LoopParameter(Outer), LoopParameter(Inner)
    BridgeRings(Target, OuterCap, InnerCap, OuterParameter, InnerParameter, Material, False)
    BridgeRings(Target, OuterBase, InnerBase, OuterParameter, InnerParameter, Material, True)
    for Index in range(len(Outer)):
        Following = (Index + 1) % len(Outer)
        Target.AddQuad(OuterBase[Index], OuterBase[Following], OuterCap[Following], OuterCap[Index], Material)
    for Index in range(len(Inner)):                                                          # bore faces inwards
        Following = (Index + 1) % len(Inner)
        Target.AddQuad(InnerBase[Index], InnerCap[Index], InnerCap[Following], InnerBase[Following], Material)


def BuildLoft(Target, Frame_, Sections, Material, ArcSegments=12, MatchVertices=False):
    """📝 Skin a solid through a stack of closed sections given as (Loop, Height) in frame-local space. Adjacent
       rings are merge-walked by arc length, so sections may differ in vertex count. MatchVertices instead
       preserves explicit point correspondence between equally sized polygonal rings, e.g. a swept fan blade."""
    Rings, Parameters = [], []
    Reference = None
    for Loop, Height in Sections:
        Outline = TessellateLoop(Loop, ArcSegments)
        if len(Outline) < 3:
            return
        Outline = Outline if Reference is None or MatchVertices else AlignLoop(Reference, Outline)
        Reference = Reference or Outline
        Rings.append([Target.AddVertex(Frame_.Place((Point[0], Point[1], Height))) for Point in Outline])
        Parameters.append((Outline, LoopParameter(Outline)))

    #-- Caps -----------------------------------------------------------------------------------------------------------
    for Slot, Reverse in ((0, True), (len(Rings) - 1, False)):
        Outline = Parameters[Slot][0]
        for (A, B, C) in TriangulatePolygon(Outline):
            Ring = Rings[Slot]
            if Reverse:
                Target.AddTriangle(Ring[A], Ring[C], Ring[B], Material)
            else:
                Target.AddTriangle(Ring[A], Ring[B], Ring[C], Material)

    #-- Skin between consecutive sections --------------------------------------------------------------------------
    for Slot in range(len(Rings) - 1):
        Lower, Upper = Rings[Slot], Rings[Slot + 1]
        LowerParameter, UpperParameter = Parameters[Slot][1], Parameters[Slot + 1][1]
        LowerCount, UpperCount = len(Lower), len(Upper)
        if MatchVertices:
            if LowerCount != UpperCount:
                raise ValueError('Matched loft sections must have equal vertex counts')
            for Index in range(LowerCount):
                Next = (Index + 1) % LowerCount
                Target.AddQuad(Lower[Index], Lower[Next], Upper[Next], Upper[Index], Material)
            continue
        Step = Rise = 0
        while Step < LowerCount or Rise < UpperCount:
            Advance = (Rise >= UpperCount
                       or (Step < LowerCount and LowerParameter[Step + 1] <= UpperParameter[Rise + 1]))
            if Advance:
                Target.AddTriangle(Lower[Step], Lower[(Step + 1) % LowerCount], Upper[Rise % UpperCount], Material)
                Step += 1
            else:
                Target.AddTriangle(Lower[Step % LowerCount], Upper[(Rise + 1) % UpperCount],
                                   Upper[Rise % UpperCount], Material)
                Rise += 1


def BuildRevolution(Target, Frame_, Profile, Material, Segments=32, ArcSegments=10, Sweep=2.0 * math.pi):
    """📝 Profile loop in (radius, height) revolved about the frame's local z axis. Points on the axis become poles."""
    Outline = TessellateLoop(Profile, ArcSegments)
    if len(Outline) < 2:
        return
    Closed = abs(Sweep - 2.0 * math.pi) < 1.0e-9
    Rings = Segments if Closed else Segments + 1
    Grid = []
    for Step in range(Rings):
        Angle = Sweep * (Step / Segments)
        Cosine, Sine = math.cos(Angle), math.sin(Angle)
        Row = []
        for Radius, Height in Outline:
            Row.append(Target.AddVertex(Frame_.Place((Radius * Cosine, Radius * Sine, Height))))
        Grid.append(Row)
    Count = len(Outline)
    for Step in range(Segments if Closed else Segments):
        Current = Grid[Step]
        Following = Grid[(Step + 1) % Rings] if Closed else Grid[Step + 1]
        for Index in range(Count):
            Next = (Index + 1) % Count
            LowRadius, HighRadius = Outline[Index][0], Outline[Next][0]
            if LowRadius < 1.0e-9 and HighRadius < 1.0e-9:
                continue
            if LowRadius < 1.0e-9:
                Target.AddTriangle(Current[Index], Following[Next], Current[Next], Material)
            elif HighRadius < 1.0e-9:
                Target.AddTriangle(Current[Index], Following[Index], Current[Next], Material)
            else:
                Target.AddQuad(Current[Index], Following[Index], Following[Next], Current[Next], Material)


def BuildPipe(Target, Points, Radius, Material, Segments=12, Closed=False, Caps=True):
    """Circular section swept along a polyline with rotation-minimizing frames."""
    Trail = [Points[0]]
    for Point in Points[1:]:
        if Distance(Point, Trail[-1]) > 1.0e-7:
            Trail.append(Point)
    if len(Trail) < 2:
        return
    Frames = RotationMinimizingFrames(Trail, Closed)
    Rings = []
    for Carrier in Frames:
        Ring = []
        for Step in range(Segments):
            Angle = 2.0 * math.pi * Step / Segments
            Offset = Add(Scale(Carrier.XAxis, Radius * math.cos(Angle)), Scale(Carrier.YAxis, Radius * math.sin(Angle)))
            Ring.append(Target.AddVertex(Add(Carrier.Origin, Offset)))
        Rings.append(Ring)
    Spans = len(Rings) if Closed else len(Rings) - 1
    for Span in range(Spans):
        Current, Following = Rings[Span], Rings[(Span + 1) % len(Rings)]
        for Step in range(Segments):
            Next = (Step + 1) % Segments
            Target.AddQuad(Current[Step], Current[Next], Following[Next], Following[Step], Material)
    if Caps and not Closed:
        StartCentre = Target.AddVertex(Frames[0].Origin)
        EndCentre = Target.AddVertex(Frames[-1].Origin)
        for Step in range(Segments):
            Next = (Step + 1) % Segments
            Target.AddTriangle(StartCentre, Rings[0][Next], Rings[0][Step], Material)
            Target.AddTriangle(EndCentre, Rings[-1][Step], Rings[-1][Next], Material)


_ICOSPHERE_CACHE = {}


def _UnitIcosphere(Subdiv=3):
    Cached = _ICOSPHERE_CACHE.get(Subdiv)
    if Cached is not None:
        return Cached
    Phi = 0.5 * (1.0 + math.sqrt(5.0))
    Raw = [
        (-1.0, Phi, 0.0), (1.0, Phi, 0.0), (-1.0, -Phi, 0.0), (1.0, -Phi, 0.0),
        (0.0, -1.0, Phi), (0.0, 1.0, Phi), (0.0, -1.0, -Phi), (0.0, 1.0, -Phi),
        (Phi, 0.0, -1.0), (Phi, 0.0, 1.0), (-Phi, 0.0, -1.0), (-Phi, 0.0, 1.0),
    ]
    Verts = [Normalize(P) for P in Raw]
    Faces = [
        (0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11),
        (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8),
        (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9),
        (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1),
    ]
    for _ in range(Subdiv):
        MidCache = {}
        NewFaces = []

        def MidPoint(A, B):
            Key = (A, B) if A < B else (B, A)
            Found = MidCache.get(Key)
            if Found is not None:
                return Found
            V = Normalize(Add(Verts[A], Verts[B]))
            Verts.append(V)
            Idx = len(Verts) - 1
            MidCache[Key] = Idx
            return Idx

        for A, B, C in Faces:
            AB = MidPoint(A, B)
            BC = MidPoint(B, C)
            CA = MidPoint(C, A)
            NewFaces.extend([(A, AB, CA), (B, BC, AB), (C, CA, BC), (AB, BC, CA)])
        Faces = NewFaces

    Fixed = []
    for A, B, C in Faces:
        VA, VB, VC = Verts[A], Verts[B], Verts[C]
        Out = Cross(Subtract(VB, VA), Subtract(VC, VA))
        Fixed.append((A, B, C) if Dot(Out, VA) >= 0.0 else (A, C, B))
    Result = (tuple(Verts), tuple(Fixed))
    _ICOSPHERE_CACHE[Subdiv] = Result
    return Result


def _SmoothMin(A, B, K):
    if K <= 1.0e-9:
        return A if A < B else B
    H = max(K - abs(A - B), 0.0) / K
    return (A if A < B else B) - H * H * K * 0.25


def _SdCapsule(Px, Py, Pz, Ax, Ay, Az, Bax, Bay, Baz, InvBaba, R):
    Dx, Dy, Dz = Px - Ax, Py - Ay, Pz - Az
    T = (Dx * Bax + Dy * Bay + Dz * Baz) * InvBaba
    if T < 0.0:
        T = 0.0
    elif T > 1.0:
        T = 1.0
    Rx, Ry, Rz = Dx - Bax * T, Dy - Bay * T, Dz - Baz * T
    return math.sqrt(Rx * Rx + Ry * Ry + Rz * Rz) - R


def BuildPipeJunctionHub(Target, Centre, Branches, Material, Subdiv=3, SmoothK=None):
    """Watertight, smooth-filleted N-junction tubular fitting (L, T, Y, K, X, 3D corners).

    Collinear opposite branches of equal radius are merged into a single straight capsule so continuous
    pipes passing through a tee or cross do not bulge; non-collinear branches blend smoothly via
    polynomial smin. Each branch's capsule terminates in a C1-tangent dome inside the continuing tube.
    """
    if not Branches:
        return
    Normed = [(Normalize(U), float(R), float(Stub)) for U, R, Stub in Branches]
    Used = [False] * len(Normed)
    Capsules = []
    RMax = max(R for _U, R, _S in Normed)
    MaxStub = max(S + R for _U, R, S in Normed)

    for I in range(len(Normed)):
        if Used[I]:
            continue
        Ui, Ri, Si = Normed[I]
        BestJ = -1
        BestDot = -0.994
        for J in range(I + 1, len(Normed)):
            if Used[J]:
                continue
            Uj, Rj, _Sj = Normed[J]
            if abs(Ri - Rj) < 2.0e-4:
                D = Dot(Ui, Uj)
                if D < BestDot:
                    BestDot = D
                    BestJ = J
        Used[I] = True
        if BestJ >= 0:
            Used[BestJ] = True
            Uj, _Rj, Sj = Normed[BestJ]
            A = (-Ui[0] * Sj, -Ui[1] * Sj, -Ui[2] * Sj)
            B = (Ui[0] * Si, Ui[1] * Si, Ui[2] * Si)
        else:
            A = (0.0, 0.0, 0.0)
            B = (Ui[0] * Si, Ui[1] * Si, Ui[2] * Si)
        Bax, Bay, Baz = B[0] - A[0], B[1] - A[1], B[2] - A[2]
        InvBaba = 1.0 / max(1.0e-12, Bax * Bax + Bay * Bay + Baz * Baz)
        Capsules.append((A[0], A[1], A[2], Bax, Bay, Baz, InvBaba, Ri))

    K = (RMax * 0.46) if SmoothK is None else float(SmoothK)
    Verts, Faces = _UnitIcosphere(Subdiv)
    Cx, Cy, Cz = Centre
    HiBound = MaxStub + K * 0.35 + 0.002
    SlotBase = []
    for Wx, Wy, Wz in Verts:
        Lo, Hi = 0.0, HiBound
        for _ in range(14):
            Mid = 0.5 * (Lo + Hi)
            Px, Py, Pz = Wx * Mid, Wy * Mid, Wz * Mid
            D = _SdCapsule(Px, Py, Pz, *Capsules[0])
            for Cap in Capsules[1:]:
                D = _SmoothMin(D, _SdCapsule(Px, Py, Pz, *Cap), K)
            if D < 0.0:
                Lo = Mid
            else:
                Hi = Mid
        R = 0.5 * (Lo + Hi)
        SlotBase.append(Target.AddVertex((Cx + Wx * R, Cy + Wy * R, Cz + Wz * R)))
    for A, B, C in Faces:
        Target.AddTriangle(SlotBase[A], SlotBase[B], SlotBase[C], Material)


def BuildSurface(Target, Grid, Material, WrapU=False, WrapV=False):
    """Quad grid of world points — used for fabric panels and reflector skins."""
    Rows = len(Grid)
    Columns = len(Grid[0])
    Indices = [[Target.AddVertex(Point) for Point in Row] for Row in Grid]
    for Row in range(Rows if WrapV else Rows - 1):
        for Column in range(Columns if WrapU else Columns - 1):
            A = Indices[Row][Column]
            B = Indices[Row][(Column + 1) % Columns]
            C = Indices[(Row + 1) % Rows][(Column + 1) % Columns]
            D = Indices[(Row + 1) % Rows][Column]
            Target.AddQuad(A, B, C, D, Material)


#------------------------------------------------------------------------------------------------------------------------
#                                                      NORMAL SOLVER
#------------------------------------------------------------------------------------------------------------------------

def SolveNormals(Mesh_, CreaseAngle=42.0):
    """📝 Weld corners that share a position and whose faces stay inside the crease angle, so revolved surfaces read
       smooth while box edges stay crisp. Returns (Positions, Normals, IndicesByMaterial)."""
    Threshold = math.cos(math.radians(CreaseAngle))
    FaceNormals = []
    for (A, B, C) in Mesh_.Triangles:
        PositionA, PositionB, PositionC = Mesh_.Positions[A], Mesh_.Positions[B], Mesh_.Positions[C]
        FaceNormals.append(Normalize(Cross(Subtract(PositionB, PositionA), Subtract(PositionC, PositionA))))

    Buckets = {}
    for Slot, Triangle in enumerate(Mesh_.Triangles):
        for Corner in Triangle:
            Key = tuple(round(Value, 6) for Value in Mesh_.Positions[Corner])
            Buckets.setdefault(Key, []).append(Slot)

    Positions = []
    Normals = []
    Lookup = {}
    for Key, Faces in Buckets.items():
        Clusters = []
        for Slot in Faces:
            FaceNormal = FaceNormals[Slot]
            Placed = False
            for Cluster in Clusters:
                if Dot(FaceNormal, Normalize(Cluster[0])) >= Threshold:
                    Cluster[0] = Add(Cluster[0], FaceNormal)
                    Cluster[1].append(Slot)
                    Placed = True
                    break
            if not Placed:
                Clusters.append([FaceNormal, [Slot]])
        for Cluster in Clusters:
            Index = len(Positions)
            Positions.append(Key)
            Normals.append(Normalize(Cluster[0]))
            for Slot in Cluster[1]:
                Lookup[(Slot, Key)] = Index

    IndicesByMaterial = {}
    for Slot, Triangle in enumerate(Mesh_.Triangles):
        Material = Mesh_.TriangleMaterials[Slot]
        Bucket = IndicesByMaterial.setdefault(Material, [])
        for Corner in Triangle:
            Key = tuple(round(Value, 6) for Value in Mesh_.Positions[Corner])
            Bucket.append(Lookup[(Slot, Key)])
    return Positions, Normals, IndicesByMaterial


#------------------------------------------------------------------------------------------------------------------------
#                                                     WAVEFRONT OBJ
#------------------------------------------------------------------------------------------------------------------------

def WriteWavefront(Mesh_, Materials, ObjectPath, MaterialPath, Name, CreaseAngle=42.0):
    Positions, Normals, IndicesByMaterial = SolveNormals(Mesh_, CreaseAngle)
    Lines = [
        '# Frontier Studio Kit — %s' % Name,
        '# Units: metres · Z up · generated by Automation/StudioKit/BuildStudioKit.py',
        'mtllib %s' % MaterialPath.name,
        'o %s' % Name,
    ]
    for Position in Positions:
        Lines.append('v %.6f %.6f %.6f' % Position)
    for Normal in Normals:
        Lines.append('vn %.6f %.6f %.6f' % Normal)
    for Material in sorted(IndicesByMaterial):
        Indices = IndicesByMaterial[Material]
        Lines.append('g %s_%s' % (Name, Material))
        Lines.append('usemtl %s' % Material)
        for Slot in range(0, len(Indices), 3):
            A, B, C = Indices[Slot] + 1, Indices[Slot + 1] + 1, Indices[Slot + 2] + 1
            Lines.append('f %d//%d %d//%d %d//%d' % (A, A, B, B, C, C))
    ObjectPath.write_text('\n'.join(Lines) + '\n', encoding='utf-8')

    Library = ['# Frontier Studio Kit material library — %s' % Name]
    for Material in sorted(IndicesByMaterial):
        Recipe = Materials[Material]
        Colour = Recipe['BaseColour']
        Specular = 0.5 + 0.5 * Recipe['Metallic']
        Library.append('')
        Library.append('newmtl %s' % Material)
        Library.append('Kd %.4f %.4f %.4f' % Colour)
        Library.append('Ka %.4f %.4f %.4f' % tuple(Channel * 0.05 for Channel in Colour))
        Library.append('Ks %.4f %.4f %.4f' % (Specular, Specular, Specular))
        Library.append('Ns %.2f' % max(2.0, 900.0 * (1.0 - Recipe['Roughness']) ** 2))
        Library.append('Ni 1.45')
        Library.append('d %.3f' % Recipe.get('Opacity', 1.0))
        Library.append('illum 2')
    MaterialPath.write_text('\n'.join(Library) + '\n', encoding='utf-8')
    return len(Positions), Mesh_.TriangleCount()


#------------------------------------------------------------------------------------------------------------------------
#                                                      GLTF 2.0 GLB
#------------------------------------------------------------------------------------------------------------------------

def WriteBinaryGltf(Mesh_, Materials, Path, Name, CreaseAngle=42.0, Rig=None, Clips=None):
    """📝 GLB with one primitive per material, Y-up (the glTF convention) converted from the Z-up model.

       `Rig` turns the part from one mesh into a node tree: pass `(Links, [(LinkName, Mesh), ...])` and each
       link becomes its own node, parented to its own parent, holding the bodies that belong to it. The
       nodes carry only a translation, because every joint is authored at zero — so a consumer turns a node
       about the link's axis and the chain below it follows, with no inverse bind matrices and no skin."""
    Links, Groups = Rig if Rig else ([], [(None, Mesh_)])
    Order = sorted({Material for _Name, Group in Groups for Material in set(Group.TriangleMaterials)})

    Buffer = bytearray()
    Views = []
    Accessors = []

    def Align():
        while len(Buffer) % 4:
            Buffer.append(0)

    def AddView(Payload, Purpose):
        Align()
        Offset = len(Buffer)
        Buffer.extend(Payload)
        View = {'buffer': 0, 'byteOffset': Offset, 'byteLength': len(Payload)}
        if Purpose is not None:
            View['target'] = Purpose
        Views.append(View)
        return len(Views) - 1

    Origins = {Entry.Name: Entry.Origin for Entry in Links}
    Parents = {Entry.Name: Entry.Parent for Entry in Links}
    Meshes = []
    MeshByLink = {}
    Vertices = 0
    for LinkName, Group in Groups:
        if not Group.Triangles:
            continue
        Positions, Normals, IndicesByMaterial = SolveNormals(Group, CreaseAngle)
        Vertices += len(Positions)
        Pivot = Origins.get(LinkName, (0.0, 0.0, 0.0))
        PositionBytes = bytearray()
        NormalBytes = bytearray()
        Low = [float('inf')] * 3
        High = [float('-inf')] * 3
        for Position, Normal in zip(Positions, Normals):
            Local = (Position[0] - Pivot[0], Position[1] - Pivot[1], Position[2] - Pivot[2])
            Converted = (Local[0], Local[2], -Local[1])
            PositionBytes.extend(struct.pack('<3f', *Converted))
            NormalBytes.extend(struct.pack('<3f', Normal[0], Normal[2], -Normal[1]))
            for Axis in range(3):
                Low[Axis] = min(Low[Axis], Converted[Axis])
                High[Axis] = max(High[Axis], Converted[Axis])
        PositionView = AddView(PositionBytes, 34962)
        NormalView = AddView(NormalBytes, 34962)
        Accessors.append({'bufferView': PositionView, 'componentType': 5126, 'count': len(Positions),
                          'type': 'VEC3', 'min': Low, 'max': High})
        Accessors.append({'bufferView': NormalView, 'componentType': 5126, 'count': len(Normals),
                          'type': 'VEC3'})
        PositionIndex, NormalIndex = len(Accessors) - 2, len(Accessors) - 1

        Primitives = []
        for Material in Order:
            Indices = IndicesByMaterial.get(Material)
            if not Indices:
                continue
            Wide = len(Positions) > 65535
            Payload = bytearray()
            for Index in Indices:
                Payload.extend(struct.pack('<I' if Wide else '<H', Index))
            View = AddView(Payload, 34963)
            Accessors.append({'bufferView': View, 'componentType': 5125 if Wide else 5123,
                              'count': len(Indices), 'type': 'SCALAR'})
            Primitives.append({'attributes': {'POSITION': PositionIndex, 'NORMAL': NormalIndex},
                               'indices': len(Accessors) - 1, 'material': Order.index(Material)})
        MeshByLink[LinkName] = len(Meshes)
        Meshes.append({'name': LinkName or Name, 'primitives': Primitives})

    GltfMaterials = []
    for Material in Order:
        Recipe = Materials[Material]
        Colour = Recipe['BaseColour']
        Entry = {
            'name': Material,
            'pbrMetallicRoughness': {
                'baseColorFactor': [Colour[0], Colour[1], Colour[2], Recipe.get('Opacity', 1.0)],
                'metallicFactor': Recipe['Metallic'],
                'roughnessFactor': Recipe['Roughness'],
            },
            'doubleSided': Recipe.get('DoubleSided', False),
        }
        if Recipe.get('Emissive'):
            Entry['emissiveFactor'] = list(Recipe['Emissive'])
        if Recipe.get('Opacity', 1.0) < 1.0:
            Entry['alphaMode'] = 'BLEND'
        GltfMaterials.append(Entry)

    #-- the node tree: the root carries the static bodies, every link hangs off its parent ----------------
    Nodes = [{'name': Name}]
    if None in MeshByLink:
        Nodes[0]['mesh'] = MeshByLink[None]
    Slots = {None: 0}
    for Entry in Links:
        Pivot = Entry.Origin
        Anchor = Origins.get(Entry.Parent, (0.0, 0.0, 0.0))
        Offset = (Pivot[0] - Anchor[0], Pivot[1] - Anchor[1], Pivot[2] - Anchor[2])
        #-- `extras` rides through glTF into three.js `userData`, where node NAMES do not: the loader
        #   strips ':' and '.' out of every name it reads, so a viewer that matched on 'Link:Waist'
        #   would find nothing. The joint it needs to turn is written here instead, axis already
        #   rotated into the Y-up frame the file is in.
        Node = {'name': 'Link:' + Entry.Name,
                'translation': [Offset[0], Offset[2], -Offset[1]],                     # Z-up to Y-up
                'extras': {'Link': Entry.Name, 'Kind': Entry.Kind,
                           'Axis': [Entry.Axis[0], Entry.Axis[2], -Entry.Axis[1]],
                           'Limits': list(Entry.Limits)}}
        if Entry.Name in MeshByLink:
            Node['mesh'] = MeshByLink[Entry.Name]
        Slots[Entry.Name] = len(Nodes)
        Nodes.append(Node)
    for Entry in Links:
        Nodes[Slots[Parents.get(Entry.Name)]].setdefault('children', []).append(Slots[Entry.Name])

    # Bake optional standard glTF clips, sampling the eased manifest tracks. Fast clips
    # need denser sampling so their glTF motion stays close to the viewer at loop boundaries.
    Animations = []
    for Motion in Clips or []:
        Rate = 50 if Motion.Duration <= 2.0 else 10
        Count = max(2, int(math.ceil(Motion.Duration * Rate)) + 1)
        Times = [Motion.Duration * Index / (Count - 1) for Index in range(Count)]
        TimeView = AddView(b''.join(struct.pack('<f', T) for T in Times), None)
        Accessors.append({'bufferView': TimeView, 'componentType': 5126, 'count': Count,
                          'type': 'SCALAR', 'min': [0.0], 'max': [Motion.Duration]})
        TimeIndex = len(Accessors) - 1
        Channels, Samplers = [], []
        for Joint in Links:
            if Joint.Name not in Motion.Tracks:
                continue
            Axis = (Joint.Axis[0], Joint.Axis[2], -Joint.Axis[1])
            Anchor = Nodes[Slots[Joint.Name]]['translation']
            Values = bytearray()
            for T in Times:
                Value = Motion.Value(Joint.Name, T)
                if Joint.Kind == 'Revolute':
                    Half = math.radians(Value) * .5
                    Values.extend(struct.pack('<4f', Axis[0]*math.sin(Half), Axis[1]*math.sin(Half),
                                              Axis[2]*math.sin(Half), math.cos(Half)))
                else:
                    Values.extend(struct.pack('<3f', *(Anchor[I]+Axis[I]*Value for I in range(3))))
            View = AddView(Values, None)
            Accessors.append({'bufferView': View, 'componentType': 5126, 'count': Count,
                              'type': 'VEC4' if Joint.Kind == 'Revolute' else 'VEC3'})
            Samplers.append({'input': TimeIndex, 'output': len(Accessors)-1, 'interpolation': 'LINEAR'})
            Channels.append({'sampler': len(Samplers)-1,
                             'target': {'node': Slots[Joint.Name],
                                        'path': 'rotation' if Joint.Kind == 'Revolute' else 'translation'}})
        if Channels:
            Animations.append({'name': Motion.Name, 'samplers': Samplers, 'channels': Channels})

    Align()
    Document = {
        'asset': {'version': '2.0', 'generator': 'Frontier StudioKit'},
        'scene': 0,
        'scenes': [{'nodes': [0], 'name': Name}],
        'nodes': Nodes,
        'meshes': Meshes,
        'materials': GltfMaterials,
        'accessors': Accessors,
        'bufferViews': Views,
        'buffers': [{'byteLength': len(Buffer)}],
    }
    if Animations:
        Document['animations'] = Animations
    JsonBytes = json.dumps(Document, separators=(',', ':')).encode('utf-8')
    while len(JsonBytes) % 4:
        JsonBytes += b' '
    BinaryBytes = bytes(Buffer)
    while len(BinaryBytes) % 4:
        BinaryBytes += b'\x00'
    Total = 12 + 8 + len(JsonBytes) + 8 + len(BinaryBytes)
    Blob = bytearray()
    Blob.extend(struct.pack('<III', 0x46546C67, 2, Total))
    Blob.extend(struct.pack('<II', len(JsonBytes), 0x4E4F534A))
    Blob.extend(JsonBytes)
    Blob.extend(struct.pack('<II', len(BinaryBytes), 0x004E4942))
    Blob.extend(BinaryBytes)
    Path.write_bytes(bytes(Blob))
    return Vertices, sum(Group.TriangleCount() for _Name, Group in Groups)
