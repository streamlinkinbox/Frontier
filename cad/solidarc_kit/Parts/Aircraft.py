#==========================================================================================================================================
#                                                           AIRCRAFT.PY
#==========================================================================================================================================
# 🧩 Wartime single-seat fighters: a radial-engined naval gull-wing, an inline-engined interceptor and a
#    twin-boom heavy fighter. Three different answers to the same 1940s problem, which is why they are
#    worth having as three parts rather than one with switches.
#
#    An aeroplane is not a robot with wings. The robots in this kit are made of castings — boxes tapered
#    between joint centres — and you can draw one convincingly with blocks. A fighter is made of SURFACES:
#    a wing is an aerofoil swept, tapered, twisted and dihedralled along a span, and a fuselage is a stack
#    of ovals that change their fullness as they run aft. Get the sections right and the shape follows;
#    approximate them with boxes and you get a toy. So almost everything here is a loft through real
#    sections, and the vocabulary at the top of this file is sections, not solids.
#
#    Two details are worth stating because they are easy to get wrong and impossible to miss once wrong.
#
#    The first is ATTITUDE. A taildragger does not sit level. It sits nose-up on its main wheels at eleven
#    or twelve degrees, and that stance — prop clawing at the sky, tail on the deck — is most of what reads
#    as "wartime fighter" before you see a single rivet. Drawing the aeroplane already tipped would mean
#    doing trigonometry in every coordinate, so instead each one is drawn in RIGGING attitude, datum line
#    level, and every point and direction is passed through a pitch map on the way out. `Attitude` returns
#    that pair of mappers. The tricycle-geared twin sits level and uses an identity map, which is the same
#    code path with a zero angle.
#
#    The second is that control surfaces have to touch what they hinge from without being welded to it.
#    The assembly auditor calls a body that touches nothing "floating" and a body that shares material with
#    a neighbour it is not welded to "interpenetrating", so an aileron needs a gap wide enough to be a
#    hinge line and narrow enough to still count as contact. `HingeGap` is that gap: one millimetre, inside
#    the auditor's 1.5 mm contact tolerance.

import math

import MeshKit
from Assembly import Part, SpinAbout
from Geometry import (Add, Cross, Dot, EnsureCounterClockwise, FloorFrame, FrameAt, Length, Normalize,
                      PolygonLoop, Scale, Subtract)
from Parts.Common import Lathe

HingeGap = 0.0010        # control surface to fixed surface: a hinge line the auditor still reads as contact
Skin = 0.0040            # how far a panel, strap or fairing stands proud of the skin it is laid on
Spin = 7200.0            # travel allowed on a shaft that only ever turns: a propeller, a wheel
TrailThickness = 0.1015  # NACA closing coefficient that leaves a real trailing edge instead of a knife


#------------------------------------------------------------------------------------------------------------------------
#                                                   SECTIONS AND SURFACES
#------------------------------------------------------------------------------------------------------------------------


def Aerofoil(Chord, Thickness, Camber=0.018, Steps=13, Twist=0.0):
    """📝 One wing section: NACA-style thickness on a circular-arc camber line, leading edge at the origin,
       +x aft, +y up, wound counter-clockwise and closed with a trailing edge of real thickness.

       Cosine spacing puts most of the points round the nose, which is the only place a wing has curvature
       worth resolving. Spread them evenly instead and the leading edge turns into a flat chamfer — the
       single most obvious tell of a wing that was drawn rather than sectioned."""
    Ratio = Thickness / max(Chord, 1.0e-6)
    Peak = 0.40                                                   # where the camber line crowns

    def HalfThickness(Unit):
        return 5.0 * Ratio * (0.2969 * math.sqrt(Unit) - 0.1260 * Unit - 0.3516 * Unit ** 2
                              + 0.2843 * Unit ** 3 - TrailThickness * Unit ** 4)

    def MeanLine(Unit):
        if Camber == 0.0:
            return 0.0
        if Unit < Peak:
            return Camber / Peak ** 2 * (2.0 * Peak * Unit - Unit ** 2)
        return Camber / (1.0 - Peak) ** 2 * ((1.0 - 2.0 * Peak) + 2.0 * Peak * Unit - Unit ** 2)

    Units = [0.5 * (1.0 - math.cos(math.pi * Index / (Steps - 1))) for Index in range(Steps)]
    Lower = [(Unit, MeanLine(Unit) - HalfThickness(Unit)) for Unit in Units]
    Upper = [(Unit, MeanLine(Unit) + HalfThickness(Unit)) for Unit in reversed(Units)]
    Points = [(X * Chord, Y * Chord) for X, Y in Lower + Upper[:-1]]

    if Twist:
        #-- Nose-up is a negative rotation in (aft, up), and it happens about the quarter chord because
        #   that is the point a real wing is built and rigged about.
        Angle = -math.radians(Twist)
        Pivot = (0.25 * Chord, MeanLine(0.25) * Chord)
        Cosine, Sine = math.cos(Angle), math.sin(Angle)
        Points = [(Pivot[0] + (X - Pivot[0]) * Cosine - (Y - Pivot[1]) * Sine,
                   Pivot[1] + (X - Pivot[0]) * Sine + (Y - Pivot[1]) * Cosine) for X, Y in Points]
    return Points


def Station(Points, Sign=1.0, Sweep=0.0, Rise=0.0):
    """Lay a section into a panel frame: sweep it aft, raise it, and mirror for the other hand."""
    return [(Sign * (X + Sweep), Y + Rise) for X, Y in Points]


def Across(Points, Sign=1.0, Sweep=0.0, Rise=0.0):
    """The same section turned a quarter turn: chord across the frame, thickness along it — a blade."""
    return [(Y + Rise, Sign * (X + Sweep)) for X, Y in Points]


def Fair(Value, Power):
    return math.copysign(abs(Value) ** (2.0 / Power), Value)


def Oval(Across_, Deep, Rise=0.0, Steps=18, Power=2.25, Crown=1.0, Keel=1.0, Shift=0.0):
    """📝 One fuselage station as a superellipse. `Power` 2.0 is an ellipse and 3.0 is nearly a rounded
       box; `Crown` and `Keel` scale the top and bottom halves separately, which is how a fuselage gets a
       deep belly and a shallow turtle deck out of one number pair.

       Use a multiple of four for `Steps`. The crown and the keel are where things get attached — a
       canopy, an arrester hook, a tailwheel leg — and a count divisible by four puts a vertex exactly on
       both centrelines, so the height this function reports is the height the mesh actually has. Miss
       that and the facet between two vertices sits two or three millimetres inside the shape you
       measured, which is the difference between a stowed hook and a floating one."""
    Points = []
    for Index in range(Steps):
        Angle = 2.0 * math.pi * Index / Steps
        Cosine, Sine = math.cos(Angle), math.sin(Angle)
        Points.append((Across_ * Fair(Cosine, Power) + Shift,
                       Deep * (Crown if Sine >= 0.0 else Keel) * Fair(Sine, Power) + Rise))
    return Points


def Panel(Target, Pose, Caption, Material, Root, Side, Stations, Camber=0.018, Steps=13):
    """📝 A lifting surface, lofted outboard from the root.

       The panel frame runs +z outboard along the span with local x aft along the chord and local y up,
       and it mirrors with `Side`: +1 is port, -1 starboard. Flipping the span axis flips the handedness
       of the section plane with it, which is why `Station` multiplies the chord by the same sign — get
       that wrong and the starboard wing is built trailing edge first."""
    Sections = []
    for Out, Chord, Thick, Sweep, Rise, Twist in Stations:
        Shape = Station(Aerofoil(Chord, Thick, Camber, Steps, Twist), Side, Sweep, Rise)
        Sections.append((EnsureCounterClockwise(PolygonLoop(Shape)), Out))
    return Target.Loft(Caption, Material, Pose.Frame(Root, (0.0, Side, 0.0), (-Side, 0.0, 0.0)), Sections)


#------------------------------------------------------------------------------------------------------------------------
#                                                     CONTROL SURFACES
#------------------------------------------------------------------------------------------------------------------------


def Clip(Points, Limit, Keep=1):
    """Sutherland–Hodgman against one vertical line: `Keep` +1 holds x <= Limit, -1 holds x >= Limit."""

    def Inside(Point):
        return (Point[0] - Limit) * Keep <= 1.0e-12

    Out = []
    Count = len(Points)
    for Index in range(Count):
        Here, Next = Points[Index], Points[(Index + 1) % Count]
        if Inside(Here):
            Out.append(Here)
        if Inside(Here) != Inside(Next):
            Span = Next[0] - Here[0]
            Part_ = 0.0 if abs(Span) < 1.0e-15 else (Limit - Here[0]) / Span
            Out.append((Limit, Here[1] + Part_ * (Next[1] - Here[1])))
    Tidy = []
    for Point in Out:
        if not Tidy or abs(Point[0] - Tidy[-1][0]) > 1.0e-9 or abs(Point[1] - Tidy[-1][1]) > 1.0e-9:
            Tidy.append(Point)
    if len(Tidy) > 1 and abs(Tidy[0][0] - Tidy[-1][0]) < 1.0e-9 and abs(Tidy[0][1] - Tidy[-1][1]) < 1.0e-9:
        Tidy.pop()
    return Tidy


def Depth(Points, Limit):
    """Where a section's upper and lower skins sit at one chordwise station."""
    Heights = []
    Count = len(Points)
    for Index in range(Count):
        Here, Next = Points[Index], Points[(Index + 1) % Count]
        if (Here[0] - Limit) * (Next[0] - Limit) <= 0.0 and abs(Next[0] - Here[0]) > 1.0e-15:
            Part_ = (Limit - Here[0]) / (Next[0] - Here[0])
            Heights.append(Here[1] + Part_ * (Next[1] - Here[1]))
    if len(Heights) < 2:
        return 0.0, 0.0
    return min(Heights), max(Heights)


def Cleave(Points, Hinge, Gap=HingeGap, Arc=8):
    """📝 Split one section at a hinge station into the fixed surface and the surface that moves.

       The moving half gets a ROUND nose, swept on the hinge centre, and the fixed half is cut square a
       hair ahead of where that nose reaches. This is how a sealed hinge is actually built, and it is the
       only arrangement that survives being animated: a square-nosed flap pivoting on its own leading
       edge drives one corner straight into the wing it hangs from about four degrees in, whereas a
       cylinder turning inside its own radius cannot touch anything, at any deflection, ever.

       The remaining gap is one millimetre — a hinge line you can see, inside the tolerance the assembly
       auditor reads as contact, so the aileron is attached rather than floating. That last part only
       works if the arc carries an EVEN number of facets: the gap is measured from the forward-most point
       of the nose, and with an odd count there is no vertex at the front, so the true gap is the one to
       the flat the facets leave there — four millimetres instead of one, and a surface the auditor calls
       floating because it no longer touches the wing it is hinged to."""
    Arc = 2 * max(2, Arc // 2)
    Low, High = Depth(Points, Hinge)
    Radius = 0.5 * (High - Low)
    Centre = 0.5 * (High + Low)
    Fore = Clip(Points, Hinge - Radius - Gap, 1)
    Aft = Clip(Points, Hinge, -1)
    if Radius <= 1.0e-9 or len(Aft) < 3:
        return Fore, Aft, Centre

    #-- Find the square cut the clip just made and bow it forward into a half-round nose.
    Count = len(Aft)
    Seam = None
    for Index in range(Count):
        Here, Next = Aft[Index], Aft[(Index + 1) % Count]
        if abs(Here[0] - Hinge) < 1.0e-9 and abs(Next[0] - Hinge) < 1.0e-9:
            Seam = Index
            break
    if Seam is None:
        return Fore, Aft, Centre
    Start = Aft[Seam]
    Way = 1.0 if Start[1] > Centre else -1.0                      # sweep through the forward quarter
    Nose = []
    for Step in range(1, Arc):
        Angle = Way * (0.5 * math.pi + math.pi * Step / Arc)
        Nose.append((Hinge + Radius * math.cos(Angle), Centre + Radius * math.sin(Angle)))
    return Fore, Aft[:Seam + 1] + Nose + Aft[Seam + 1:], Centre


def Pierce(Points, Height):
    """📝 Where a horizontal line at `Height` cuts the nose of a section — the exact station at which a
       gun barrel laid along that line leaves the wing.

       Starting the barrel somewhere inside the wing and trusting it to poke out is how you get a gun
       that the assembly auditor calls floating: half of it is outside, none of its vertices are anywhere
       near the skin, and the one surface sample that could prove contact is forty millimetres from the
       hole it came out of. Put a ring of vertices exactly on the skin and there is nothing to argue."""
    Crossings = []
    Count = len(Points)
    for Index in range(Count):
        Here, Next = Points[Index], Points[(Index + 1) % Count]
        if (Here[1] - Height) * (Next[1] - Height) <= 0.0 and abs(Next[1] - Here[1]) > 1.0e-15:
            Part_ = (Height - Here[1]) / (Next[1] - Here[1])
            Crossings.append(Here[0] + Part_ * (Next[0] - Here[0]))
    return min(Crossings) if Crossings else 0.0


def Nestle(Spot, Along, Radius, Clear=0.0012):
    """📝 Slide the end of a cylinder down its own axis until the rim of that end clears the skin above it.

       The end cap of a tilted cylinder is an ellipse, and the high side of that ellipse stands
       `Radius * sin(tilt)` above the centre of it — thirty-odd millimetres on an undercarriage leg raked
       the way a fighter's is. Put the centre a millimetre under the wing and the rim is still three
       centimetres inside it."""
    Way = Normalize(Along)
    Drop = (-Clear - Radius * math.sqrt(max(0.0, 1.0 - Way[2] ** 2))) / min(Way[2], -1.0e-6)
    return Add(Spot, Scale(Way, Drop))


def Swing(Pivot, Points, Floor=0.0, Bulk=0.0, Axis=1.0):
    """📝 How far a hinged arm can swing down before it reaches the floor.

       An arrester hook that drops to 58 degrees because 58 degrees looks like an arrester hook puts its
       point 292 mm into the deck, and no still frame of the rest pose will ever show it. `Points` are
       the places on the arm that might get there first and `Bulk` is the radius of material around them;
       the answer is the first rotation at which any of them reaches `Floor`. One point is not enough:
       the tip of a hook is not the lowest part of it once the claw has swung under.

       `Axis` is the y component of the hinge axis, because the sign of a rotation is a property of the
       hinge and not of the arm: about +y the arm sweeps forward, about -y it sweeps aft."""
    Best = 180.0
    for Spot in Points:
        Arm = math.hypot(Spot[0] - Pivot[0], Spot[2] - Pivot[2]) + Bulk
        if Arm < 1.0e-9:
            continue
        Level_ = (Floor - Pivot[2]) / Arm
        if Level_ < -1.0:
            continue
        Start = math.atan2(Spot[2] - Pivot[2], Spot[0] - Pivot[0])
        Lowest = math.asin(max(-1.0, min(1.0, Level_)))
        for Finish in (Lowest, math.pi - Lowest):
            Turn = math.degrees(Start - Finish) * (1.0 if Axis >= 0.0 else -1.0) % 360.0
            Best = min(Best, Turn)
    return Best


def Tuck(Hinge, Foot, Height, Lane=0, Sense=-1.0, Away=-1.0):
    """📝 How far a leg has to swing to bring its axle up to `Height`, solved rather than guessed.

       Pick ninety degrees because it sounds like a retraction and the wheel stops half out: the angle
       depends on the rake of the leg, its length, and how deep the well is, and it is different on every
       aeroplane. `Lane` 0 is a leg on a spanwise hinge swinging fore and aft, `Lane` 1 one on a fore-aft
       hinge swinging sideways. `Away` says which end of that lane it folds towards, and `Sense` whether
       a positive joint angle turns the leg that way or the other — a property of the hinge, not the leg.

       The real work is the choice between the two ways round the same circle. Only one of them keeps the
       tyre out of the tarmac: the bottom of the arc is the one place a wheel on the ground must never
       visit, so if sweeping this way passes through it, go the other way. The long way round is still a
       retraction; it is just one that digs a trench on its way up."""
    Near, Far = (0, 2) if Lane == 0 else (1, 2)
    Arm = max(math.hypot(Foot[Near] - Hinge[Near], Foot[Far] - Hinge[Far]), 1.0e-9)
    Start = math.atan2(Foot[Far] - Hinge[Far], Foot[Near] - Hinge[Near])
    Lift = math.asin(max(-1.0, min(1.0, (Height - Hinge[Far]) / Arm)))
    Finish = Lift if Away >= 0.0 else math.pi - Lift
    Turn = math.degrees(Sense * (Finish - Start)) % 360.0
    Bottom = math.degrees(Sense * (-0.5 * math.pi - Start)) % 360.0
    return Turn - 360.0 if 1.0e-6 < Bottom < Turn else Turn


def Elliptical(Span, Root, Thick, Tip, Steps=7, Quarter=0.25, Washout=2.5, Blunt=0.055):
    """📝 An elliptical planform as a station table, because you cannot type one in by hand.

       The chord follows a half ellipse and the leading edge is wherever it has to be to keep the quarter
       chord straight — that second half is what makes the shape read as an ellipse rather than as a wing
       with a curved tip. The last station is pulled in short of the true tip: an ellipse taken all the
       way to zero chord has a cusp that no loft can skin and no factory ever built."""
    Stations = []
    for Index in range(Steps):
        Out = Span * (Index / (Steps - 1.0)) ** 1.08
        Unit = min(Out / Span, 1.0)
        Chord = max(Root * math.sqrt(max(0.0, 1.0 - Unit ** 2)), Tip)
        if Index == Steps - 1:
            Out, Chord = Span * (1.0 - Blunt), max(Tip, Root * 0.30)
        Stations.append((Out, Chord, Chord * Thick / Root, Quarter * (Root - Chord),
                         0.0, -Washout * Unit ** 2))
    return Stations


def Bed(Spot, Along, Radius, Under, Clear=0.0010, Segments=16):
    """📝 Seat the end cap of a round leg against a curved skin, by the rim rather than by the centre.

       `Nestle` is the flat-plane answer; this is the one for a keel that is falling away aft and rolling
       away sideways at the same time. The cap has to be under the skin at *every* point on it, so the
       binding sample is the one where the skin is lowest, not the one where it is highest — get that
       backwards and a leg meant to touch a keel is pushed two millimetres clear of it, which looks
       identical in a render and reads as a detached island in the audit."""
    Way = Normalize(Along)
    Side = Normalize(Cross(Way, (0.0, 1.0, 0.0)) if abs(Way[1]) < 0.9 else Cross(Way, (1.0, 0.0, 0.0)))
    Other = Cross(Way, Side)
    Worst = Spot[2] - Under(Spot[0], Spot[1]) + Clear
    for Index in range(Segments):
        Turn = 2.0 * math.pi * Index / Segments
        Rim = Add(Spot, Add(Scale(Side, Radius * math.cos(Turn)), Scale(Other, Radius * math.sin(Turn))))
        Worst = max(Worst, Rim[2] - Under(Rim[0], Rim[1]) + Clear)
    return Add(Spot, Scale(Way, Worst / max(-Way[2], 1.0e-6)))


def SpanStation(Stations, Out):
    """One wing station read off between the authored ones: (chord, thickness, sweep, rise, twist)."""
    if Out <= Stations[0][0]:
        return tuple(Stations[0][1:])
    if Out >= Stations[-1][0]:
        return tuple(Stations[-1][1:])
    for Index in range(len(Stations) - 1):
        Low, High = Stations[Index], Stations[Index + 1]
        if Low[0] <= Out <= High[0]:
            Part_ = (Out - Low[0]) / (High[0] - Low[0])
            return tuple(Low[Field] + (High[Field] - Low[Field]) * Part_ for Field in range(1, 6))
    return tuple(Stations[-1][1:])


def HingeRule(Stations, Fraction):
    """📝 A chord fraction turned into a straight hinge line.

       Hinging every station at, say, 76% of its own chord sounds right and is wrong: on a tapered wing
       those points do not lie on a line, so the one axis the rig turns the aileron about cannot pass
       through all of them and the gap opens at one end as it closes at the other. So the fraction is
       read at the two ends, and every station in between is told where the LINE crosses it."""
    First, Last = Stations[0], Stations[-1]
    Near = First[3] + Fraction * First[1]
    Far = Last[3] + Fraction * Last[1]
    Reach = max(Last[0] - First[0], 1.0e-9)

    def Cut(Out, Sweep):
        return Near + (Far - Near) * (Out - First[0]) / Reach - Sweep

    return Cut


def Trimmed(Stations, Side, Rules, Camber=0.018, Steps=13, Gap=HingeGap, Rib=0.0040):
    """📝 A panel cut back wherever a control surface covers it — the fixed half of every flying surface.

       Each rule brings its own span, every station is cut by whichever rule covers it, and the
       full-chord panel between two of them is simply the stations no rule claims. That much is
       bookkeeping. The `Rib` is the part that matters.

       A loft interpolates between the sections it is given, so a cut station next to a full-chord
       station does not end the cut-out — it RAMPS out of it, over however much span happens to lie
       between the two. On an elliptical wing whose stations fall every 850 mm, a flap ending at 2040
       and an untouched station at 2550 give a half-metre triangular spike of wing sticking out into
       the slot, and the same thing at every end of every flap, aileron, elevator and rudder in the
       kit. It reads as damage, which is exactly what it looks like.

       So each span end gets a second station four millimetres outside it, still at full chord. The
       loft then climbs from cut to full across those four millimetres instead of across half a metre,
       and the cut-out ends in a square rib — which is also how the real thing is built, because
       something has to close the end of the slot and carry the hinge."""
    def Covering(Out):
        for Cut, (Low, High) in Rules:
            if Low - 1.0e-9 <= Out <= High + 1.0e-9:
                return Cut
        return None

    Root, Tip = Stations[0][0], Stations[-1][0]
    Marks = {Out for _Cut, Span in Rules for Out in Span}
    for _Cut, (Low, High) in Rules:
        for Edge, Way in ((Low, -1.0), (High, 1.0)):
            Beyond = Edge + Way * Rib
            if Root < Beyond < Tip and Covering(Beyond) is None:
                Marks.add(Beyond)                             # the rib that squares off the slot

    Sections = []
    for Out in sorted({Entry[0] for Entry in Stations} | Marks):
        Chord, Thick, Sweep, Rise, Twist = SpanStation(Stations, Out)
        Shape = Aerofoil(Chord, Thick, Camber, Steps, Twist)
        Cut = Covering(Out)
        if Cut is not None:
            Shape = Cleave(Shape, Cut(Out, Sweep), Gap)[0]
        Sections.append((EnsureCounterClockwise(PolygonLoop(Station(Shape, Side, Sweep, Rise))), Out))
    return Sections


def Hinged(Stations, Side, Cut, Spans=(), Camber=0.018, Steps=13, Gap=HingeGap):
    """A panel whose control surfaces all hinge on the same rule — `Trimmed` with the rule spelled once."""
    return Trimmed(Stations, Side, tuple((Cut, Span) for Span in Spans), Camber, Steps, Gap)


def Moving(Stations, Side, Cut, Inner, Outer, Camber=0.018, Steps=13, Gap=HingeGap):
    """The control surface itself, plus the two ends of the axis it turns about, in panel-frame space."""
    Reach = sorted({Inner, Outer} | {Entry[0] for Entry in Stations if Inner < Entry[0] < Outer})
    Sections, Axis = [], []
    for Out in Reach:
        Chord, Thick, Sweep, Rise, Twist = SpanStation(Stations, Out)
        Shape = Aerofoil(Chord, Thick, Camber, Steps, Twist)
        Hinge = Cut(Out, Sweep)
        Aft = Cleave(Shape, Hinge, Gap)
        Sections.append((EnsureCounterClockwise(PolygonLoop(Station(Aft[1], Side, Sweep, Rise))), Out))
        Axis.append((Out, Hinge + Sweep, Aft[2] + Rise))
    return Sections, Axis[0], Axis[-1]


def Pivot(Root, Side, Mark):
    """A hinge point carried out of panel space into the aeroplane: (out, aft of root, up)."""
    return (Root[0] - Mark[1], Root[1] + Side * Mark[0], Root[2] + Mark[2])


def Fin(Target, Pose, Caption, Material, Root, Stations, Camber=0.0, Steps=11):
    """A vertical surface: same sections, swept up instead of out. Local x aft, local y to starboard."""
    Sections = []
    for Up, Chord, Thick, Sweep, Lateral, Twist in Stations:
        Shape = Station(Aerofoil(Chord, Thick, Camber, Steps, Twist), 1.0, Sweep, Lateral)
        Sections.append((EnsureCounterClockwise(PolygonLoop(Shape)), Up))
    return Target.Loft(Caption, Material, Pose.Frame(Root, (0.0, 0.0, 1.0), (-1.0, 0.0, 0.0)), Sections)


def HullSections(Stations, Lane=0.0, Steps=18, Power=2.25):
    """The frame origin and the stack of (loop, height) sections a hull is lofted through."""
    Stations = sorted(Stations, key=lambda Entry: Entry[0])
    Sections = []
    for Reach, Wide, Deep, Height, Crown, Keel in Stations:
        Shape = Oval(Wide, Deep, Height, Steps, Power, Crown, Keel)
        Sections.append((EnsureCounterClockwise(PolygonLoop(Shape)), Reach - Stations[0][0]))
    return (Stations[0][0], Lane, 0.0), Sections


def Hull(Target, Pose, Caption, Material, Stations, Lane=0.0, Steps=18, Power=2.25):
    """📝 A fuselage, nacelle or tail boom: a stack of ovals. Stations are
       (x, half-width, half-depth, centre z, crown, keel) in aircraft coordinates.

       Write them nose first, the way you would read a cutaway; they are sorted aft-to-forward here
       because the loft has to sweep one way along +x and sorting is cheaper than making every caller
       reverse a list it wants to read in the other order."""
    Origin, Sections = HullSections(Stations, Lane, Steps, Power)
    return Target.Loft(Caption, Material, Pose.Frame(Origin, (1.0, 0.0, 0.0), (0.0, 1.0, 0.0)), Sections)


#------------------------------------------------------------------------------------------------------------------------
#                                                         ATTITUDE
#------------------------------------------------------------------------------------------------------------------------


class Stance:
    """📝 The pitch map, bound into something every helper can take as an argument.

       Each builder makes its own frames deep inside a loft or a revolve, so the tip cannot be applied
       afterwards — it has to be available at the moment a frame is made. A Stance carries it: `Spot` for
       points, `Way` for directions, and `Frame` for the pair of them at once.

       `Lift` comes with it, because an aeroplane wants a waterline datum — z = 0 on the thrust line,
       wheels a couple of metres below it — while the kit wants every part to stand on z = 0. Drawing
       about the waterline and lifting on the way out keeps both happy."""

    def __init__(self, Angle=0.0, Pivot=(0.0, 0.0, 0.0), Lift=0.0):
        self.Angle = Angle
        self.Pivot = Pivot
        self.Lift = Lift
        Turn, self.Way = Attitude(Angle, Pivot)
        self.Spot = (lambda Point: Add(Turn(Point), (0.0, 0.0, Lift))) if Lift else Turn

    def Frame(self, Origin, Axis=(0.0, 0.0, 1.0), Hint=None):
        return FrameAt(self.Spot(Origin), self.Way(Axis),
                       None if Hint is None else self.Way(Hint))

    def Floor(self, Origin):
        return self.Frame(Origin, (0.0, 0.0, 1.0), (1.0, 0.0, 0.0))

    def Seat(self, Reach, Height):
        """📝 The datum height to draw something at so that it lands `Height` above the floor.

           Tipping the aeroplane moves everything that is not the pivot, and it moves it by an amount
           that depends on how far aft it sits: the tailwheel is five metres behind the mains, so twelve
           degrees of nose-up drops it more than a metre. Guessing that number and then nudging it is how
           you end up with a tailwheel hovering a centimetre over the deck, so it is solved instead."""
        Radians = math.radians(self.Angle)
        Along = (Reach - self.Pivot[0]) * math.sin(Radians)
        return self.Pivot[2] + (Height - self.Pivot[2] - self.Lift - Along) / math.cos(Radians)

    def Rolling(self, Centre, Axle=(0.0, 1.0, 0.0)):
        """📝 A wheel frame phased to the world rather than to the aeroplane.

           A revolve is a faceted thing. Spin the facets with the airframe and the flat that happens to
           land at the bottom of the tyre is wherever the pitch angle left it — up to two millimetres of
           daylight under a part whose contract is to stand on the floor. Holding the phase to world
           axes puts a vertex ring at the bottom of every wheel instead, so the tyre touches the ground
           exactly, at any stance."""
        return FrameAt(self.Spot(Centre), self.Way(Axle), (1.0, 0.0, 0.0))


def Attitude(Angle, Pivot):
    """📝 The pitch map that puts a taildragger on its nose-up stance.

       Everything is drawn level, about a datum line, because that is the only way the numbers stay
       readable — a wing root at z = 1.98 means something, and `1.98 * cos(12°) - 0.55 * sin(12°)` does
       not. The whole aeroplane is then tipped about the main wheel contact patch on the way out, so the
       wheels stay exactly on the floor and everything else swings with them.

       Returns (Spot, Way): one maps a point, the other maps a direction, and a direction must not be
       given the pivot or it would be translated as well as turned."""
    Axis = (0.0, -1.0, 0.0)                                       # positive angle lifts the nose
    Radians = math.radians(Angle)
    if abs(Angle) < 1.0e-9:
        return (lambda Point: tuple(Point)), (lambda Vector: tuple(Vector))
    return ((lambda Point: SpinAbout(Point, Pivot, Axis, Radians)),
            (lambda Vector: SpinAbout(Vector, (0.0, 0.0, 0.0), Axis, Radians)))


Level = Stance()                                                  # for anything that sits level: a twin on a nosewheel


def GroundLift(Reach, Angle):
    """How far above the datum a contact point must sit so it lands on the floor once the nose comes up."""
    return abs(Reach) * math.tan(math.radians(Angle))


#------------------------------------------------------------------------------------------------------------------------
#                                                   ENGINE AND PROPELLER
#------------------------------------------------------------------------------------------------------------------------


def Blade(Target, Pose, Caption, Material, Hub, Axis, Root, Tip, RootChord, TipChord, RootPitch=38.0,
          TipPitch=12.0, Steps=9, Span=(0.0, 1.0)):
    """📝 One propeller blade, lofted from a thick high-pitch root to a thin fine-pitch tip.

       The twist is the whole point. A blade at constant pitch is a fan; a blade that unwinds from nearly
       forty degrees at the root to about twelve at the tip is a propeller, because every station has to
       meet the air at the same angle while the tip travels four times as far per turn.

       `Span` takes a slice of the blade instead of all of it, which is how the tip gets painted: the two
       pieces are cut from one taper at one parameter, so the yellow tip is the same blade as the black
       root and the joint between them cannot step."""
    Out = Normalize(Axis)
    Frame_ = Pose.Frame(Add(Hub, Scale(Out, Root)), Out, (1.0, 0.0, 0.0))
    Sections = []
    for Index in range(Steps):
        Part_ = Span[0] + (Span[1] - Span[0]) * Index / (Steps - 1.0)
        Chord = RootChord + (TipChord - RootChord) * Part_ ** 0.75
        Thick = Chord * (0.30 - 0.21 * Part_ ** 0.6)
        Pitch = RootPitch + (TipPitch - RootPitch) * Part_ ** 0.78
        Shape = Across(Aerofoil(Chord, Thick, 0.030, 9, Pitch), 1.0, -0.42 * Chord, 0.0)
        Sections.append((EnsureCounterClockwise(PolygonLoop(Shape)), Part_ * (Tip - Root)))
    return Target.Loft(Caption, Material, Frame_, Sections)


def Spinner(Target, Pose, Caption, Material, Tip, Axis, Radius, Length_, Segments=26):
    """📝 The nose cone over the hub: a parabolic ogive, not a cone — the tip is round.

       The profile runs from full radius at the BACK to nothing at the tip, which is worth saying out
       loud because writing it the other way round produces a shape that is pointed where it bolts to
       the engine and a flat disc where it meets the air. That is wrong by a hundred and eighty degrees
       and it survived two aeroplanes, because at a hundred millimetres long in a render of a whole
       aircraft it just reads as a slightly odd nose."""
    Back = Add(Tip, Scale(Normalize(Axis), -Length_))
    Profile = [(0.0, 0.0)]
    Steps = 9
    for Index in range(Steps + 1):
        Part_ = Index / Steps
        Profile.append((Radius * math.sqrt(max(0.0, 1.0 - Part_)), Part_ * Length_))
    return Target.Revolve(Caption, Material, Pose.Frame(Back, Axis, (0.0, 0.0, 1.0)), Lathe(Profile),
                          Segments)


def RadialBank(Target, Pose, Caption, Material, Centre, Axis, Count, Reach, Barrel, Stroke, Rows=1,
               Pitch=0.0):
    """📝 The cylinder heads of an air-cooled radial, finned barrels on a bolt circle.

       A radial reads as a radial because of the gaps between the pots, so these are modelled as separate
       barrels on a circle rather than as one ring: it is the shadow between cylinders that says air-cooled."""
    Out = Normalize(Axis)
    Side = Normalize(Cross(Out, (0.0, 0.0, 1.0) if abs(Out[2]) < 0.9 else (1.0, 0.0, 0.0)))
    Up = Cross(Out, Side)
    Made = []
    for Row in range(Rows):
        Lane = Add(Centre, Scale(Out, Row * Pitch))
        Phase = math.pi / Count if Row % 2 else 0.0
        Seat = Add(Lane, Scale(Add(Scale(Side, math.cos(Phase)), Scale(Up, math.sin(Phase))), Reach))
        Radial = Normalize(Subtract(Seat, Lane))
        One = Target.Cylinder('%s%d' % (Caption, Row + 1), Material,
                              Pose.Frame(Seat, Radial, Out), Barrel, Stroke, Segments=14)
        Made.append(Target.Radial(One, Count, Pose.Spot(Lane), Pose.Way(Out)))
    return Made


def ExhaustStack(Target, Pose, Caption, Material, Root, Way, Count, Spacing, Radius, Reach,
                 Jet=(0.30, 0.0, -0.35), Skin=None, Flare=1.25):
    """📝 A row of ejector stubs down a cowl flank — the stain-makers.

       `Skin` reads the hull they come out of, so each stub starts on the surface at its own station
       rather than on a straight line drawn past it: a row set on a chord of a curving flank has its
       first and last stubs standing proud and the middle ones swallowed whole."""
    Line = Normalize(Way)
    Made = []
    for Index in range(Count):
        Seat = Add(Root, Scale(Line, Index * Spacing))
        if Skin is not None:
            Seat = (Seat[0], math.copysign(Skin(Seat[0], Seat[2]), Root[1]), Seat[2])
        Made.append(Target.Cylinder('%s%d' % (Caption, Index + 1), Material,
                                    Pose.Frame(Seat, (Jet[0], math.copysign(Jet[1], Root[1]), Jet[2]),
                                               (1.0, 0.0, 0.0)),
                                    Radius * Flare, Reach, Radius * 0.55, Segments=10))
    return Made


#------------------------------------------------------------------------------------------------------------------------
#                                                      UNDERCARRIAGE
#------------------------------------------------------------------------------------------------------------------------


def Wheel(Target, Pose, Caption, Centre, Radius, Width, Hub=None, Tyre='TyreRubber', Rim='NaturalMetal',
          Segments=32, Bore=None):
    """📝 A mainwheel: a fat tyre revolved round its own axle with a dished rim inside it.

       The tyre is a revolve rather than a cylinder because the shoulders matter — a wartime mainwheel is
       almost round in section, and squaring it off is what makes model aircraft wheels look like cotton
       reels."""
    Hub = Hub if Hub is not None else Radius * 0.42
    Shoulder = min(0.30 * Width, 0.34 * (Radius - Hub))
    Axle = (0.0, 1.0, 0.0)
    Seat = Add(Centre, Scale(Axle, -0.5 * Width))
    Profile = [(Hub, 0.0), (Radius - Shoulder, 0.0), (Radius, Shoulder),
               (Radius, Width - Shoulder), (Radius - Shoulder, Width), (Hub, Width)]
    Made = [Target.Revolve('%s.Tyre' % Caption, Tyre, Pose.Rolling(Seat, Axle), Lathe(Profile), Segments)]
    Made.append(Target.Cylinder('%s.Rim' % Caption, Rim,
                                Pose.Rolling(Add(Centre, Scale(Axle, -0.5 * Width * 0.92)), Axle),
                                Hub * 1.06, Width * 0.92, Bore, Segments=20))
    return Made


def OleoLeg(Target, Pose, Caption, Top, Foot, Upper=0.062, Lower=0.046, Material='NaturalMetal',
            Polished='PolishedChrome'):
    """A telescopic leg: painted outer cylinder over a bright sliding ram, the way an oleo actually is."""
    Run = Subtract(Foot, Top)
    Span = Length(Run)
    Way = Normalize(Run)
    Made = [Target.Cylinder('%s.Outer' % Caption, Material, Pose.Frame(Top, Way, (1.0, 0.0, 0.0)),
                            Upper, Span * 0.62, Segments=16)]
    Made.append(Target.Cylinder('%s.Ram' % Caption, Polished,
                                Pose.Frame(Add(Top, Scale(Way, Span * 0.58)), Way, (1.0, 0.0, 0.0)),
                                Lower, Span * 0.44, Segments=14))
    return Made


def GearDoor(Target, Pose, Caption, Material, Hinge, Along, Lateral, Length_, Width, Thickness=0.012):
    """A fairing door lying alongside the leg: `Length_` down the leg, `Width` fore and aft, and its
       thickness across the lane the leg runs in."""
    Along = Normalize(Along)
    Out = Normalize(Cross(Along, (0.0, Lateral, 0.0)))
    Frame_ = Pose.Frame(Hinge, Along, Out)
    Loop = PolygonLoop([(0.0, -0.5 * Thickness), (Width, -0.5 * Thickness),
                        (Width, 0.5 * Thickness), (0.0, 0.5 * Thickness)])
    return Target.Profile(Caption, Material, Frame_, EnsureCounterClockwise(Loop), Length_)


#------------------------------------------------------------------------------------------------------------------------
#                                                   COCKPIT AND MARKINGS
#------------------------------------------------------------------------------------------------------------------------


def HullAt(Stations, Reach):
    """One hull station read off between the authored ones."""
    Ordered = sorted(Stations, key=lambda Entry: Entry[0])
    Low, High = Ordered[0], Ordered[-1]
    for Index in range(len(Ordered) - 1):
        if Ordered[Index][0] <= Reach <= Ordered[Index + 1][0]:
            Low, High = Ordered[Index], Ordered[Index + 1]
            break
    Span = max(High[0] - Low[0], 1.0e-9)
    Part_ = min(max((Reach - Low[0]) / Span, 0.0), 1.0)
    return tuple(Low[Field] + (High[Field] - Low[Field]) * Part_ for Field in range(1, 6))


def Skinline(Stations, Power=2.25, Under=False):
    """📝 A reader for the skin of a hull: how high it is at any station and any distance off centre.

       A canopy that sits on a fuselage has to know the shape of the thing it is sitting on. Give it a
       flat bottom instead and it beds down on the crown with daylight under both sides — a slot running
       the length of the cockpit, in the one place on the aeroplane the eye always goes."""

    def Height(Reach, Lateral):
        Wide, Deep, Rise, Crown, Keel = HullAt(Stations, Reach)
        Across_ = min(abs(Lateral) / max(Wide, 1.0e-9), 1.0)
        Upright = math.sqrt(max(0.0, 1.0 - Across_ ** Power))
        Reach_ = Deep * (Keel if Under else Crown) * Upright ** (2.0 / Power)
        return Rise - Reach_ if Under else Rise + Reach_

    return Height


def Dropline(Scratch, Over=False, Axis=2):
    """A straight line cast through a scratch mesh along `Axis`: the nearest surface it meets, or the
       furthest when `Over`. The barycentric test runs in the other two axes, so the line is a world
       axis whatever frame the loft was built in — down through a wing at Axis 2, out through the side
       of a fuselage at Axis 1."""
    Plan = [Index for Index in range(3) if Index != Axis]
    Faces = [(Scratch.Positions[A], Scratch.Positions[B], Scratch.Positions[C])
             for A, B, C in Scratch.Triangles]

    def Height(Along, Across):
        Hits = []
        for A, B, C in Faces:
            Ax, Ay = A[Plan[0]] - Along, A[Plan[1]] - Across
            Bx, By = B[Plan[0]] - Along, B[Plan[1]] - Across
            Cx, Cy = C[Plan[0]] - Along, C[Plan[1]] - Across
            Area = Bx * Cy - By * Cx + Cx * Ay - Cy * Ax + Ax * By - Ay * Bx
            if abs(Area) < 1.0e-14:
                continue
            One = (Bx * Cy - By * Cx) / Area
            Two = (Cx * Ay - Cy * Ax) / Area
            Three = 1.0 - One - Two
            if One < -1.0e-9 or Two < -1.0e-9 or Three < -1.0e-9:
                continue
            Hits.append(One * A[Axis] + Two * B[Axis] + Three * C[Axis])
        if not Hits:
            return 0.0
        return max(Hits) if Over else min(Hits)

    return Height


def Lowerside(Root, Side, Sections, Over=False):
    """The skin of a lifting surface as the mesh actually has it — same argument as `Underside`, and the
       same answer: a wing panel is lofted ring to ring by arc length, not by formula."""
    Scratch = MeshKit.Mesh()
    MeshKit.BuildLoft(Scratch, FrameAt(Root, (0.0, Side, 0.0), (-Side, 0.0, 0.0)), Sections, 'Skin', 10)
    return Dropline(Scratch, Over)


def Flankline(Stations, Lane=0.0, Steps=18, Power=2.25, Side=1.0):
    """The side of a hull as the mesh actually has it: how far off centre the skin lies at any (x, z).
       `Beamline` answers the same question from the formula, and is wrong by the same few millimetres
       as every other analytic reader — which does not matter for an exhaust stub and matters a great
       deal for a 540 mm roundel."""
    Origin, Sections = HullSections(Stations, Lane, Steps, Power)
    Scratch = MeshKit.Mesh()
    MeshKit.BuildLoft(Scratch, FrameAt(Origin, (1.0, 0.0, 0.0), (0.0, 1.0, 0.0)), Sections, 'Skin', 10)
    return Dropline(Scratch, Side > 0.0, 1)


def Perch(Skin, Spot, Radius, Clear=0.0012, Samples=16):
    """📝 Seat the flat end of a round fitting under a measured surface, by its rim and not its middle.

       Every seat in this file is the same mistake waiting to happen: evaluate the surface at one point,
       put the part a millimetre under it, and discover that the part is sixty millimetres across and
       the surface is not flat. Sample the rim, take the lowest reading, and the whole footprint is
       under the skin with the worst of it exactly `Clear` away."""
    Deepest = Skin(Spot[0], Spot[1])
    for Index in range(Samples):
        Turn = 2.0 * math.pi * Index / Samples
        Deepest = min(Deepest, Skin(Spot[0] + Radius * math.cos(Turn),
                                    Spot[1] + Radius * math.sin(Turn)))
    return (Spot[0], Spot[1], Deepest - Clear)


def Decal(Skin, Spot, Radius, Face=1.0, Clear=0.0008, Rings=2, Samples=12, Axis=2):
    """📝 Lay a flat marking on a doubly curved surface: the plane it wants, and how far out to stand.

       A roundel is a flat disc and a wing is curved in two directions, so there is no seat that works
       — only a least-bad one, and the two obvious choices are both wrong. Lay the disc flat on the
       aircraft's own horizontal and the wing's dihedral walks out from under it: six degrees across a
       720 mm marking is 75 mm of error, which is the whole marking buried at one edge and floating at
       the other. Sink it into the skin and make it thick enough to show, and what you see is not a
       roundel — it is the intersection of a cylinder with a curved surface, which comes out as a
       crescent, and the star version of that trick reads as a comma.

       So: sample the skin across the footprint, fit the plane those samples want by least squares —
       that gets the dihedral and the taper for free — and then slide the marking out along that
       plane's normal until it clears the highest sample by `Clear`. The marking stays flat, sits
       square to the surface it is painted on, and touches it at one point by less than the tolerance
       the auditor reads as contact, so it is painted on rather than floating near."""
    Plan = [Index for Index in range(3) if Index != Axis]

    def Sample(Along, Across):
        Point = [0.0, 0.0, 0.0]
        Point[Plan[0]], Point[Plan[1]] = Along, Across
        Point[Axis] = Skin(Along, Across)
        return tuple(Point)

    Middle = (Spot[Plan[0]], Spot[Plan[1]])
    Points = [Sample(*Middle)]
    for Ring in range(1, Rings + 1):
        Reach = Radius * Ring / Rings
        for Index in range(Samples):
            Turn = 2.0 * math.pi * (Index + 0.5 * Ring) / Samples
            Points.append(Sample(Middle[0] + Reach * math.cos(Turn),
                                 Middle[1] + Reach * math.sin(Turn)))

    Mean = [sum(Point[Index] for Point in Points) / len(Points) for Index in range(3)]
    Xx = sum((P[Plan[0]] - Mean[Plan[0]]) ** 2 for P in Points)
    Yy = sum((P[Plan[1]] - Mean[Plan[1]]) ** 2 for P in Points)
    Xy = sum((P[Plan[0]] - Mean[Plan[0]]) * (P[Plan[1]] - Mean[Plan[1]]) for P in Points)
    Xh = sum((P[Plan[0]] - Mean[Plan[0]]) * (P[Axis] - Mean[Axis]) for P in Points)
    Yh = sum((P[Plan[1]] - Mean[Plan[1]]) * (P[Axis] - Mean[Axis]) for P in Points)
    Spread = Xx * Yy - Xy * Xy
    Slope = ((Xh * Yy - Yh * Xy) / Spread, (Yh * Xx - Xh * Xy) / Spread) if abs(Spread) > 1.0e-12 \
        else (0.0, 0.0)

    Lean = [0.0, 0.0, 0.0]
    Lean[Axis] = 1.0
    Lean[Plan[0]], Lean[Plan[1]] = -Slope[0], -Slope[1]
    Normal = Scale(Normalize(tuple(Lean)), Face)
    Stand = max(Dot(Point, Normal) for Point in Points) + Clear
    Seat = Sample(*Middle)
    return Add(Seat, Scale(Normal, Stand - Dot(Seat, Normal))), Normal


def Underside(Stations, Lane=0.0, Steps=18, Power=2.25, Over=False):
    """📝 The keel of a hull as the mesh actually has it, read by dropping a line through the triangles.

       Every other reader in this file evaluates the formula the sections came from, and every one of
       them is wrong by a few millimetres, because the loft does not join its rings the way you would
       assume. `BuildLoft` merge-walks adjacent rings BY ARC LENGTH so that a nine-point chamfer can skin
       onto a forty-point body without tearing — which means vertex twelve of one station is joined to
       wherever twelve-twenty-fourths of the way round the next station happens to fall, not to its
       vertex twelve. Between two ovals of different fullness those are not the same place, and the skin
       that results is a surface no closed form describes.

       Five millimetres of that put a tailwheel leg in mid-air under a fuselage it was supposed to be
       bolted to. So this builds the loft's own mesh, once, and casts a vertical line at it. Anything
       that has to SIT on the hull — a leg, a hook, a radiator fairing — seats on this; the smooth
       readers are still right for anything that merely has to look like it follows the skin."""
    Origin, Sections = HullSections(Stations, Lane, Steps, Power)
    Scratch = MeshKit.Mesh()
    MeshKit.BuildLoft(Scratch, FrameAt(Origin, (1.0, 0.0, 0.0), (0.0, 1.0, 0.0)), Sections, 'Skin', 10)
    return Dropline(Scratch, Over)


def Chordline(Stations, Steps=18, Power=2.25, Under=True):
    """📝 `Skinline` reads the skin we meant to draw. This one reads the skin we actually built.

       A lofted hull is flat twice over. Across a station, a superellipse drawn with twenty-four facets
       is a polygon whose chords stand inside the curve; along the hull, the loft runs straight lines
       between stations rather than the smooth sweep the station list implies. Both errors point the
       same way — the mesh sits above the curve near the tail — and together they left a tailwheel leg
       four millimetres clear of the fuselage it is bolted to. So this reader does what the loft does:
       lerp the two bracketing station loops, then cut the result. Hard parts seat on this; soft ones
       like a canopy can keep using the smooth curve."""

    Ordered = sorted(Stations, key=lambda Entry: Entry[0])
    Loops = [Oval(Wide, Deep, Rise, Steps, Power, Crown, Keel)
             for _Reach, Wide, Deep, Rise, Crown, Keel in Ordered]

    def Height(Reach, Lateral):
        Slot = 0
        while Slot < len(Ordered) - 2 and Reach > Ordered[Slot + 1][0]:
            Slot += 1
        Back, Front = Ordered[Slot][0], Ordered[Slot + 1][0]
        Part_ = min(max((Reach - Back) / max(Front - Back, 1.0e-9), 0.0), 1.0)
        Loop = [(One[0] + Part_ * (Two[0] - One[0]), One[1] + Part_ * (Two[1] - One[1]))
                for One, Two in zip(Loops[Slot], Loops[Slot + 1])]
        Rise = Ordered[Slot][3] + Part_ * (Ordered[Slot + 1][3] - Ordered[Slot][3])
        Hits = []
        for Index in range(len(Loop)):
            Here, Next = Loop[Index], Loop[(Index + 1) % len(Loop)]
            if (Here[0] - Lateral) * (Next[0] - Lateral) <= 0.0 and abs(Next[0] - Here[0]) > 1.0e-15:
                Part_ = (Lateral - Here[0]) / (Next[0] - Here[0])
                Hits.append(Here[1] + Part_ * (Next[1] - Here[1]))
        if not Hits:
            return Rise
        return min(Hits) if Under else max(Hits)

    return Height


def Beamline(Stations, Power=2.25):
    """The other way round: how far off centre the skin lies at a station and a height. Markings sit on
       the side of a fuselage, and the side of a fuselage is a different curve at every waterline."""

    def Width(Reach, Height):
        Wide, Deep, Rise, Crown, Keel = HullAt(Stations, Reach)
        Deep = max(Deep * (Crown if Height >= Rise else Keel), 1.0e-9)
        Upright = min(abs(Height - Rise) / Deep, 1.0)
        Across_ = math.sqrt(max(0.0, 1.0 - Upright ** Power))
        return Wide * Across_ ** (2.0 / Power)

    return Width


def Upon(Root, Side, Stations, Out, Fraction, Face=0.0, Lift=0.0, Camber=0.018, Steps=13):
    """📝 A point on a lifting surface: so far outboard, so far aft along the chord, and on the upper
       skin (+1), the lower skin (-1) or the chord line (0), standing `Lift` clear of it.

       Guessing that height instead — half the thickness, say — buries a gun barrel inside the wing or
       leaves a roundel hovering over it, and neither shows up in a render until you look along the wing.
       The section is right there, so it is asked."""
    Chord, Thick, Sweep, Rise, Twist = SpanStation(Stations, Out)
    Height = 0.0
    if Face:
        Low, High = Depth(Aerofoil(Chord, Thick, Camber, Steps, Twist), Fraction * Chord)
        Height = High if Face > 0.0 else Low
    return (Root[0] - Sweep - Fraction * Chord, Root[1] + Side * Out, Root[2] + Rise + Height + Lift)


def Hood(Target, Pose, Caption, Deck, Stations, Material='CanopyGlass', Steps=9, Lift=0.0015):
    """📝 A canopy bedded onto the fuselage it slides along.

       Each station is (x, half-width, height, fullness). The lower edge of every section is read off the
       hull itself and lifted a millimetre and a half clear, so the hood touches the deck everywhere along
       its length — attached as far as the assembly auditor is concerned, free to slide as far as the rig
       is concerned, and sealed as far as the eye is concerned."""
    Ordered = sorted(Stations, key=lambda Entry: Entry[0])
    Sections = []
    for Reach, Wide, Tall, Full in Ordered:
        Base, Top = [], []
        for Index in range(Steps + 1):
            Lateral = Wide * (2.0 * Index / Steps - 1.0)
            Seat = Deck(Reach, Lateral) + Lift
            Base.append((Lateral, Seat))
            Shoulder = 1.0 - min(abs(Lateral) / max(Wide, 1.0e-9), 1.0) ** 2.2
            Top.append((Lateral, Seat + Tall * Shoulder ** (1.0 / Full)))
        Shape = Base + list(reversed(Top[1:-1]))
        Sections.append((EnsureCounterClockwise(PolygonLoop(Shape)), Reach - Ordered[0][0]))
    Origin = (Ordered[0][0], 0.0, 0.0)
    return Target.Loft(Caption, Material, Pose.Frame(Origin, (1.0, 0.0, 0.0), (0.0, 1.0, 0.0)), Sections)


def Glasshouse(Target, Pose, Caption, Stations, Material='CanopyGlass', Steps=14, Power=2.6):
    """A canopy: the same oval stack as a fuselage, in perspex, with a squarer section."""
    return Hull(Target, Pose, Caption, Material, Stations, 0.0, Steps, Power)


def Roundel(Target, Pose, Caption, Centre, Normal, Radius, Rings, Lift=0.0012):
    """📝 A national marking as concentric discs standing a millimetre off the skin.

       Decals are a texture problem everywhere except here: this kit ships geometry, so a marking has to be
       thin solid rings. They are stacked outward by a fraction of a millimetre each so the auditor sees a
       lamination rather than four coplanar faces fighting for the same pixels."""
    Out = Normalize(Normal)
    Made = []
    for Index, (Material, Part_) in enumerate(Rings):
        Seat = Add(Centre, Scale(Out, Lift + Index * 0.0004))
        Made.append(Target.Cylinder('%s.%d' % (Caption, Index + 1), Material,
                                    Pose.Frame(Seat, Out, (1.0, 0.0, 0.0)),
                                    Radius * Part_, 0.0005 + Index * 0.0002, Segments=30))
    return Made


def Star(Target, Pose, Caption, Centre, Normal, Hint, Radius, Material='InsigniaWhite', Inner=0.40,
         Lift=0.0018, Thick=0.0007):
    """A five-pointed insignia star, one point along `Hint`."""
    Points = []
    for Index in range(10):
        Angle = math.pi / 2.0 + Index * math.pi / 5.0
        Reach = Radius if Index % 2 == 0 else Radius * Inner
        Points.append((Reach * math.cos(Angle), Reach * math.sin(Angle)))
    Seat = Add(Centre, Scale(Normalize(Normal), Lift))
    return Target.Profile(Caption, Material, Pose.Frame(Seat, Normal, Hint),
                          EnsureCounterClockwise(PolygonLoop(Points)), Thick)


def GunPort(Target, Pose, Caption, Mouth, Way, Radius, Reach, Material='GunBlue'):
    """A barrel stub standing out of a leading edge."""
    Line = Normalize(Way)
    return Target.Cylinder(Caption, Material,
                           Pose.Frame(Add(Mouth, Scale(Line, -Reach)), Line, (0.0, 0.0, 1.0)),
                           Radius, Reach, Radius * 0.42, Segments=12)


def Mast(Target, Pose, Caption, Root, Tip, Base=0.020, Material='NaturalMetal'):
    """An aerial mast or pitot: a slim taper, because nothing on an aeroplane is a plain rod."""
    Run = Subtract(Tip, Root)
    Span = Length(Run)
    Frame_ = Pose.Frame(Root, Run, (1.0, 0.0, 0.0))
    Sections = [(EnsureCounterClockwise(PolygonLoop(Oval(Base, Base * 0.45, 0.0, 10, 2.1))), 0.0),
                (EnsureCounterClockwise(PolygonLoop(Oval(Base * 0.30, Base * 0.18, 0.0, 10, 2.1))), Span)]
    return Target.Loft(Caption, Material, Frame_, Sections)


#==========================================================================================================================================
#                                                 CARRIER FIGHTER — RADIAL GULL-WING
#==========================================================================================================================================


def BuildCarrierFighter():
    """📝 A shipboard fighter of the 1944 pattern: a two-thousand horsepower twin-row radial with a four
       metre propeller, and an aeroplane built around the problem of swinging it.

       The inverted gull wing is not styling. A propeller that big needs the thrust line high off the
       deck, which normally means a long undercarriage leg, and a long leg is a heavy leg that folds up
       when a deck landing goes badly. Cranking the wing down to meet the undercarriage and back up again
       to the tip puts the leg at the lowest point of the aeroplane, so it only has to be a third of a
       metre long — and as a bonus the wing meets the fuselage at a right angle, where a fillet would
       otherwise be doing the work. Everything else here follows from the deck: the wings fold for the
       hangar, the hook comes down for the wire, the flaps go to forty-eight degrees for an approach slow
       enough to see over the nose on."""

    Kit = Part(
        'CarrierFighter',
        'Carrier Fighter — Radial Gull-Wing',
        'Shipboard single-seat fighter · twin-row radial behind a three-blade cuffed propeller · inverted '
        'gull wing with hydraulic fold · retracting undercarriage, flaps, ailerons, elevators, rudder, '
        'sliding hood and arrester hook · 12.5 m span, 9.8 m long, three-point attitude',
        'Radial-engined carrier fighter with a folding gull wing, sitting on its wheels nose-high.')

    Rake = Kit.Parameter('Stance.Rake', 12.5, 6.0, 16.0, 'nose-up ground angle, three-point')
    Fold = Kit.Parameter('Wing.Fold', 86.0, 0.0, 92.0, 'outer panel travel at the fold hinge')
    Droop = Kit.Parameter('Flap.Travel', 48.0, 0.0, 60.0, 'flap travel, deck landing')
    Slide = Kit.Parameter('Hood.Slide', 1.020, 0.400, 1.200, 'how far the hood runs aft when it opens')

    #-- The aeroplane is drawn about the wing root leading edge with the thrust line level; the stance
    #   tips it onto its tail and lifts the wheels onto the floor on the way out.
    Ground = -1.7800
    Tyre = 0.4400
    LegLane = 1.2600
    LegOut = 0.2400

    Fullness = 2.15
    Body = [(2.3000, 0.600, 0.620, 0.000, 1.00, 1.00),            # firewall, round to meet the cowl
            (1.7000, 0.605, 0.640, -0.020, 1.00, 1.02),
            (0.9000, 0.600, 0.650, -0.050, 1.00, 1.04),
            (0.0000, 0.590, 0.640, -0.080, 1.00, 1.05),           # wing root leading edge
            (-0.9000, 0.560, 0.620, -0.080, 1.02, 1.00),          # cockpit
            (-1.7000, 0.510, 0.560, -0.080, 1.04, 0.96),
            (-2.6000, 0.440, 0.480, -0.090, 1.04, 0.94),
            (-3.5000, 0.360, 0.405, -0.060, 1.03, 0.95),
            (-4.2500, 0.295, 0.345, 0.000, 1.02, 0.98),           # from here the keel sweeps up, or the
            (-5.1000, 0.215, 0.265, 0.075, 1.00, 1.00),           # sternpost meets the deck before the
            (-5.9000, 0.130, 0.175, 0.140, 1.00, 1.00),           # tailwheel does
            (-6.3500, 0.055, 0.080, 0.175, 1.00, 1.00)]
    Facets = 24
    Deck = Skinline(Body, Fullness)
    Keel = Skinline(Body, Fullness, True)
    Beam = Beamline(Body, Fullness)
    Shell = Underside(Body, 0.0, Facets, Fullness)

    #-- Wing: fourteen degrees of anhedral out to the crank, eight and a half back up to the tip.
    WingRoot = (0.0000, 0.0000, -0.4210)
    Crank = 1.5200
    Inboard = [(0.0000, 3.050, 0.488, 0.000, 0.000, 1.6),
               (0.6200, 2.940, 0.455, 0.030, -0.155, 1.4),
               (1.5200, 2.620, 0.393, 0.100, -0.379, 1.1)]
    Outboard = [(0.0000, 2.620, 0.393, 0.000, 0.000, 1.1),
                (1.1800, 2.280, 0.319, 0.090, 0.177, 0.6),
                (2.4800, 1.950, 0.254, 0.210, 0.371, 0.0),
                (3.8800, 1.620, 0.195, 0.360, 0.580, -0.7),
                (4.5800, 1.420, 0.163, 0.460, 0.685, -1.1),
                (4.7300, 1.050, 0.100, 0.700, 0.707, -1.1)]
    PanelRoot = (WingRoot[0] - 0.1000, Crank, WingRoot[2] - 0.3790)
    FlapSpan = (0.6200, 1.5000)
    AileronSpan = (1.1800, 4.4500)
    FlapCut = HingeRule(Inboard, 0.740)
    AileronCut = HingeRule(Outboard, 0.760)

    #-- 📝 The wheel goes under the hinge it swings on, and that is a decision about the wing, so it has
    #   to be made after the wing and not before it. Put the wheel forward of its own pivot — which is
    #   what you get by picking a stance first and hanging a leg off it afterwards — and there is no
    #   rotation that retracts it: the short way up goes through the deck and the long way goes over the
    #   top of the wing. Sixty millimetres of aft trail is enough to settle which way the leg folds.
    LegSpar = 0.1700
    LegTrail = 0.0800
    LegRadius = 0.0700
    LegHead = Upon(WingRoot, 1.0, Inboard, LegLane, LegSpar, -1.0)
    #-- 📝 And the trail has to be measured in the attitude the aeroplane stands in, not in the drawing.
    #   Tipping the nose up swings the hinge aft by its own height above the axle — about fifty-four
    #   millimetres here — which all but cancels the trail and leaves the wheel a degree or two short of
    #   the bottom of its arc. The axle is the pose's own pivot, so this is a fixed point: pick a
    #   station, see where the hinge lands, move the station under it.
    Station = LegHead[0] - LegTrail
    for _Settle in range(8):
        Station = Stance(Rake.Current, (Station, 0.0, Ground + Tyre), -Ground).Spot(LegHead)[0] - LegTrail
    Axle = (Station, LegLane + LegOut, Ground + Tyre)
    Pose = Stance(Rake.Current, (Axle[0], 0.0, Axle[2]), -Ground)

    #-- Tail.
    FinRoot = (-3.8500, 0.0000, 0.0500)
    FinStations = [(0.0000, 2.350, 0.260, 0.000, 0.0, 0.0),
                   (0.4500, 2.200, 0.250, 0.100, 0.0, 0.0),
                   (1.0000, 1.800, 0.220, 0.380, 0.0, 0.0),
                   (1.4500, 1.350, 0.170, 0.720, 0.0, 0.0),
                   (1.6200, 0.950, 0.120, 0.950, 0.0, 0.0)]
    RudderSpan = (0.3000, 1.6200)
    RudderCut = HingeRule(FinStations, 0.580)
    StabRoot = (-4.7000, 0.0000, 0.0600)
    StabStations = [(0.0000, 1.450, 0.175, 0.000, 0.000, 0.0),
                    (0.3500, 1.380, 0.160, 0.050, 0.010, 0.0),
                    (1.2000, 1.150, 0.125, 0.220, 0.030, 0.0),
                    (1.9500, 0.900, 0.098, 0.420, 0.050, 0.0),
                    (2.1000, 0.700, 0.075, 0.580, 0.060, 0.0)]
    ElevatorSpan = (0.3500, 2.0000)
    ElevatorCut = HingeRule(StabStations, 0.560)

    Hub = (3.1000, 0.0000, 0.0000)
    Thrust = (1.0000, 0.0000, 0.0000)
    Hands = (('Port', 1.0), ('Starboard', -1.0))

    def Spanwise(Near, Far):
        """Every spanwise hinge is wound the same way, so positive always drops the trailing edge."""
        Way = Normalize(Subtract(Far, Near))
        return Way if Way[1] < 0.0 else Scale(Way, -1.0)

    #-- The leg hangs from the front spar just inboard of the wheel, with its top a millimetre under the
    #   skin: close enough to be attached, clear enough not to be inside the wing it hangs from.
    Legs, Feet, Swings = {}, {}, {}
    for Name, Side in Hands:
        Spar = Upon(WingRoot, Side, Inboard, LegLane, LegSpar, -1.0)
        Feet[Name] = (Axle[0], Side * LegLane, Axle[2])
        Legs[Name] = Nestle(Spar, Subtract(Feet[Name], Spar), LegRadius)
        Swings[Name] = Tuck(Legs[Name], Feet[Name],
                            Upon(WingRoot, Side, Inboard, LegLane, 0.5600, 0.0)[2] - 0.0400)

    #-- Every moving surface is cut from the same sections as the surface it hangs off, so the two can
    #   never drift apart: one table of stations, split in two.
    Cuts, Hinges = {}, {}
    for Name, Side in Hands:
        Cuts['Flap.' + Name] = Moving(Inboard, Side, FlapCut, *FlapSpan)
        Cuts['Aileron.' + Name] = Moving(Outboard, Side, AileronCut, *AileronSpan)
        Cuts['Elevator.' + Name] = Moving(StabStations, Side, ElevatorCut, *ElevatorSpan)
        Hinges['Flap.' + Name] = [Pivot(WingRoot, Side, Mark) for Mark in Cuts['Flap.' + Name][1:]]
        Hinges['Aileron.' + Name] = [Pivot((PanelRoot[0], Side * PanelRoot[1], PanelRoot[2]), Side, Mark)
                                     for Mark in Cuts['Aileron.' + Name][1:]]
        Hinges['Elevator.' + Name] = [Pivot(StabRoot, Side, Mark) for Mark in Cuts['Elevator.' + Name][1:]]
    Cuts['Rudder'] = Moving(FinStations, 1.0, RudderCut, *RudderSpan)
    Hinges['Rudder'] = [(FinRoot[0] - Mark[1], FinRoot[1] - Mark[2], FinRoot[2] + Mark[0])
                        for Mark in Cuts['Rudder'][1:]]

    #------------------------------------------------------------------------------------------------
    #                                           THE RIG
    #------------------------------------------------------------------------------------------------

    Kit.Joint('Propeller', Pose.Spot(Hub), Pose.Way(Thrust), None, 'Revolute', (-Spin, Spin),
              'propeller and spinner, right hand tractor')
    Kit.Joint('Hood', Pose.Spot((-0.7200, 0.0000, 0.5000)),
              Pose.Way(Normalize((-1.0000, 0.0000, -0.0424))), None, 'Prismatic', (0.0, Slide.Current),
              'the hood runs aft down the turtle deck on its rails')

    for Name, Side in Hands:
        Near, Far = Hinges['Flap.' + Name]
        Kit.Joint('Flap.' + Name, Pose.Spot(Near), Pose.Way(Spanwise(Near, Far)), None, 'Revolute',
                  (-2.0, 60.0), 'split flap, positive drops the trailing edge')
        Kit.Joint('Fold.' + Name, Pose.Spot((PanelRoot[0] - 1.2100, Side * Crank, PanelRoot[2] + 0.0300)),
                  Pose.Way((Side, 0.0, 0.0)), None, 'Revolute', (0.0, 92.0),
                  'outer panel hinge, up and inboard for the hangar deck')
        Near, Far = Hinges['Aileron.' + Name]
        Kit.Joint('Aileron.' + Name, Pose.Spot(Near), Pose.Way(Spanwise(Near, Far)), 'Fold.' + Name,
                  'Revolute', (-26.0, 20.0), 'aileron, carried by the folding panel')
        Near, Far = Hinges['Elevator.' + Name]
        Kit.Joint('Elevator.' + Name, Pose.Spot(Near), Pose.Way(Spanwise(Near, Far)), None, 'Revolute',
                  (-28.0, 24.0), 'elevator, positive drops the trailing edge')

    Near, Far = Hinges['Rudder']
    Kit.Joint('Rudder', Pose.Spot(Near), Pose.Way(Normalize(Subtract(Far, Near))), None, 'Revolute',
              (-30.0, 30.0), 'rudder')

    for Name, Side in Hands:
        Leg, Foot = Legs[Name], Feet[Name]
        Kit.Joint('Gear.' + Name, Pose.Spot(Leg), Pose.Way((0.0, 1.0, 0.0)), None, 'Revolute',
                  (min(0.0, math.floor(Swings[Name])), max(0.0, math.ceil(Swings[Name]))),
                  'main leg, swings aft and up about the front spar')
        Kit.Joint('Wheel.' + Name, Pose.Spot(Add(Foot, (0.0, Side * LegOut, 0.0))),
                  Pose.Way(Normalize(Subtract(Foot, Leg))), 'Gear.' + Name, 'Revolute', (0.0, 90.0),
                  'the wheel lies flat as the leg comes up — a 0.9 m tyre into a 0.4 m wing')
    TailTyre = 0.1650
    TailLeg = Bed((-4.2500, 0.0000, Shell(-4.2500, 0.0000)), (0.0000, 0.0, -1.0), 0.0440, Shell)
    #-- 📝 The tailwheel leg stands plumb in the three-point attitude, which means it is *not* plumb in
    #   the drawing: draw it vertical and the rake lays it over twelve degrees, so the castor's first
    #   degree of travel swings the tyre down through the deck before it starts lifting it. Solve for the
    #   unposed station whose posed foot lands under the posed hinge, which is two lines of fixed point.
    TailLane = TailLeg[0]
    TailFoot = (TailLane, 0.0000, Pose.Seat(TailLane, TailTyre))
    for _Settle in range(6):
        TailLane += Pose.Spot(TailLeg)[0] - Pose.Spot(TailFoot)[0]
        TailFoot = (TailLane, 0.0000, Pose.Seat(TailLane, TailTyre))
        TailLeg = Bed((TailLeg[0], 0.0000, Shell(TailLeg[0], 0.0000)),
                      Subtract(TailFoot, TailLeg), 0.0440, Shell)
    Kit.Joint('Tailwheel', Pose.Spot(TailLeg), Pose.Way((0.0, 1.0, 0.0)), None,
              'Revolute', (-80.0, 0.0), 'tail leg, retracts forward')
    HookBar = 0.0300
    HookRun = (-4.9500, -5.1000, -5.7500)
    HookFall = math.atan2(Shell(HookRun[-1], 0.0) - Shell(HookRun[0], 0.0), HookRun[0] - HookRun[-1])
    HookLine = [(Reach, 0.0, Shell(Reach, 0.0) - HookBar * math.cos(HookFall) - 0.0006)
                for Reach in HookRun]
    HookRoot = HookLine[0]
    Claw = [Add(HookLine[-1], (Reach, 0.0, Rise))
            for Reach, Rise in ((0.0, 0.0), (-0.1140, 0.0100), (-0.1140, -0.1220), (0.0740, 0.0100))]
    Dangle = math.floor(Swing(Pose.Spot(HookRoot), [Pose.Spot(Spot) for Spot in HookLine + Claw],
                              0.0, 0.0300, -1.0))
    Kit.Joint('Hook', Pose.Spot(HookRoot), Pose.Way((0.0, -1.0, 0.0)), None,
              'Revolute', (0.0, Dangle), 'arrester hook, stowed along the keel, down onto the deck')

    #------------------------------------------------------------------------------------------------
    #                                     AIRFRAME — THE FIXED PART
    #------------------------------------------------------------------------------------------------

    Hull(Kit, Pose, 'Hull', 'SeaBlueGloss', Body, 0.0, Facets, Fullness)

    #-- Cowl: a ring, not a tube. The lip rolls over at the front and the cooling gills close it behind.
    Cowling = [(0.520, 0.000), (0.615, 0.000), (0.660, 0.160), (0.668, 0.440), (0.650, 0.600),
               (0.612, 0.625), (0.566, 0.612), (0.548, 0.560), (0.534, 0.300)]
    Kit.Revolve('Hull.Cowl', 'SeaBlueGloss', Pose.Frame((2.3000, 0.0, 0.0), Thrust, (0.0, 0.0, 1.0)),
                Lathe(Cowling), 30)
    Kit.Cylinder('Hull.Cowl.Gill', 'SeaBlueGloss', Pose.Frame((2.2200, 0.0, 0.0), Thrust, (0.0, 0.0, 1.0)),
                 0.6220, 0.0900, 0.5600, Segments=30)
    Kit.Cylinder('Hull.Engine.Case', 'EngineAlloy', Pose.Frame((2.4200, 0.0, 0.0), Thrust, (0.0, 0.0, 1.0)),
                 0.3450, 0.3600, Segments=26)
    Kit.Cylinder('Hull.Engine.Nose', 'EngineAlloy', Pose.Frame((2.7800, 0.0, 0.0), Thrust, (0.0, 0.0, 1.0)),
                 0.1750, 0.1890, Segments=22)
    RadialBank(Kit, Pose, 'Hull.Engine.Pot', 'ExhaustMetal', (2.5800, 0.0, 0.0), Thrust, 9, 0.3300,
               0.1050, 0.2080)
    for Name, Side in Hands:
        ExhaustStack(Kit, Pose, 'Hull.Stack.' + Name, 'ExhaustMetal',
                     (2.1800, Side, -0.2700), (-1.0, 0.0, 0.0), 5, 0.0960, 0.0330, 0.1150,
                     (0.34, 0.26, -0.30), Beam)

    #-- Wing centre section, cut away where the flaps hang.
    for Name, Side in Hands:
        Kit.Loft('Hull.Wing.' + Name, 'SeaBlueGloss',
                 Pose.Frame(WingRoot, (0.0, Side, 0.0), (-Side, 0.0, 0.0)),
                 Hinged(Inboard, Side, FlapCut, (FlapSpan,)))
        Duct = Upon(WingRoot, Side, Inboard, 0.9000, 0.0150, -0.0600)
        Kit.Block('Hull.Duct.' + Name, 'GunBlue', Pose.Floor(Duct), 0.1400, 0.3400, 0.2000, 0.0300)

    #-- Fin and tailplane.
    Kit.Loft('Hull.Fin', 'SeaBlueGloss', Pose.Frame(FinRoot, (0.0, 0.0, 1.0), (-1.0, 0.0, 0.0)),
             Hinged(FinStations, 1.0, RudderCut, (RudderSpan,), 0.0, 11))
    for Name, Side in Hands:
        Kit.Loft('Hull.Tailplane.' + Name, 'SeaBlueGloss',
                 Pose.Frame(StabRoot, (0.0, Side, 0.0), (-Side, 0.0, 0.0)),
                 Hinged(StabStations, Side, ElevatorCut, (ElevatorSpan,), 0.006, 11))

    #-- Cockpit: a fixed screen, the rails the hood runs on, and the mast aft of where it parks.
    Kit.Loft('Hull.Screen', 'CanopyGlass', Pose.Frame((-0.7060, 0.0, 0.0), Thrust, (0.0, 1.0, 0.0)),
             [(EnsureCounterClockwise(PolygonLoop(
                 [(Side * 0.400, Deck(-0.7060, Side * 0.400) + 0.0015) for Side in (-1.0, 1.0)]
                 + [(0.300, Deck(-0.7060, 0.300) + 0.3400), (-0.300, Deck(-0.7060, -0.300) + 0.3400)])), 0.0),
              (EnsureCounterClockwise(PolygonLoop(
                  [(Side * 0.330, Deck(-0.2600, Side * 0.330) + 0.0015) for Side in (-1.0, 1.0)]
                  + [(0.210, Deck(-0.2600, 0.210) + 0.2050), (-0.210, Deck(-0.2600, -0.210) + 0.2050)])),
               0.4460)])
    for Name, Side in Hands:
        Kit.Pipe('Hull.Rail.' + Name, 'ExhaustMetal',
                 [Pose.Spot((Reach, Side * 0.3400, Deck(Reach, 0.3400) - 0.0190))
                  for Reach in (-0.2800, -0.9000, -1.7000, -2.6000, -3.1500)], 0.0140, 10)
    for Name, Side in Hands:
        Kit.Cylinder('Hull.Hook.' + Name, 'GunBlue',
                     Pose.Frame((HookRoot[0], Side * 0.0500, HookRoot[2]), (0.0, Side, 0.0),
                                (1.0, 0.0, 0.0)), 0.0560, 0.0300, 0.0326, Segments=18)
    Mast(Kit, Pose, 'Hull.Mast', (-3.3000, 0.0, Deck(-3.3000, 0.0) - 0.0100),
         (-3.5200, 0.0, Deck(-3.3000, 0.0) + 0.5200), 0.0280)

    #-- Markings. Each one is sunk into the skin so its rim stays flush on a curved panel and welded
    #   into the body it sits on, which is what paint is.
    for Name, Side in Hands:
        Flank = Flankline(Body, 0.0, Facets, Fullness, Side)
        Seat, Out = Decal(Flank, (-1.9000, 0.0, 0.0300), 0.2500, Side, Axis=1)
        Star(Kit, Pose, 'Hull.Mark.' + Name, Seat, Out, (-1.0, 0.0, 0.0), 0.2500, 'InsigniaWhite',
             0.40, 0.0004, 0.0016)
        for Index, Reach in enumerate((-1.5200, -2.2800)):
            Kit.Block('Hull.Bar.%s%d' % (Name, Index + 1), 'InsigniaWhite',
                      Pose.Frame((Reach, Side * (Beam(Reach, 0.0300) - 0.0300), 0.0300),
                                 (0.0, Side, 0.0), (-1.0, 0.0, 0.0)), 0.2600, 0.2400, 0.0640, 0.0220)

    #------------------------------------------------------------------------------------------------
    #                                     THE PARTS THAT MOVE
    #------------------------------------------------------------------------------------------------

    with Kit.On('Propeller'):
        Spinner(Kit, Pose, 'Prop.Spinner', 'SeaBlueGloss', (3.4600, 0.0, 0.0), Thrust, 0.2350, 0.4400, 28)
        Kit.Cylinder('Prop.Hub', 'EngineAlloy', Pose.Frame((2.9700, 0.0, 0.0), Thrust, (0.0, 0.0, 1.0)),
                     0.2200, 0.1600, Segments=20)
        for Span, Finish, Tag in (((0.00, 0.88), 'PropBlade', 'Blade'), ((0.88, 1.00), 'PropTip', 'Tip')):
            One = Blade(Kit, Pose, 'Prop.' + Tag, Finish, Hub, (0.0, 0.0, 1.0), 0.2000, 2.1000, 0.4300,
                        0.2600, 42.0, 11.0, 9, Span)
            Kit.Radial(One, 3, Pose.Spot(Hub), Pose.Way(Thrust))

    with Kit.On('Hood'):
        Hood(Kit, Pose, 'Hood.Glass', Deck,
             [(-0.7080, 0.398, 0.430, 1.70), (-0.9000, 0.396, 0.434, 1.74),
              (-1.3000, 0.384, 0.420, 1.78), (-1.7000, 0.352, 0.376, 1.82),
              (-1.9800, 0.322, 0.322, 1.85), (-2.1600, 0.284, 0.246, 1.90)], 'CanopyGlass', 15)

    for Name, Side in Hands:
        with Kit.On('Flap.' + Name):
            Kit.Loft('Flap.' + Name, 'SeaBlueGloss',
                     Pose.Frame(WingRoot, (0.0, Side, 0.0), (-Side, 0.0, 0.0)), Cuts['Flap.' + Name][0])
        with Kit.On('Fold.' + Name):
            Hinge = (PanelRoot[0], Side * PanelRoot[1], PanelRoot[2])
            Kit.Loft('Panel.' + Name, 'SeaBlueGloss',
                     Pose.Frame(Hinge, (0.0, Side, 0.0), (-Side, 0.0, 0.0)),
                     Hinged(Outboard, Side, AileronCut, (AileronSpan,)))
            #-- Guns, markings and the pitot are painted and bolted onto the panel, so they fold with it.
            for Index, Out in enumerate((1.7000, 2.0200, 2.3400)):
                Chord, Thick, Sweep, Rise, Twist = SpanStation(Outboard, Out)
                Nose = Pierce(Aerofoil(Chord, Thick, 0.018, 13, Twist), 0.0120)
                Root = (Hinge[0] - Sweep - Nose, Hinge[1] + Side * Out, Hinge[2] + Rise + 0.0120)
                GunPort(Kit, Pose, 'Panel.%s.Gun%d' % (Name, Index + 1),
                        Add(Root, (0.1700, 0.0, 0.0)), (1.0, 0.0, 0.0), 0.0180, 0.1700)
            for Face, Tag in ((1.0, 'Upper'), (-1.0, 'Lower')):
                Skin = Lowerside(Hinge, Side, Hinged(Outboard, Side, AileronCut, (AileronSpan,)),
                                 Face > 0.0)
                Seat, Up = Decal(Skin, Upon(Hinge, Side, Outboard, 2.0500, 0.4200, Face), 0.3000, Face)
                Star(Kit, Pose, 'Panel.%s.Mark%s' % (Name, Tag), Seat, Up, (-1.0, 0.0, 0.0), 0.3000,
                     'InsigniaWhite', 0.40, 0.0004, 0.0016)
            if Side > 0.0:
                Probe = Upon(Hinge, Side, Outboard, 3.4000, 0.0700, -1.0, -0.0100)
                Mast(Kit, Pose, 'Panel.%s.Pitot' % Name, Probe, Add(Probe, (0.5400, 0.0, -0.0500)),
                     0.0190)
        with Kit.On('Aileron.' + Name):
            Kit.Loft('Aileron.' + Name, 'SeaBlueGloss',
                     Pose.Frame((PanelRoot[0], Side * PanelRoot[1], PanelRoot[2]), (0.0, Side, 0.0),
                                (-Side, 0.0, 0.0)),
                     Cuts['Aileron.' + Name][0])
        with Kit.On('Elevator.' + Name):
            Kit.Loft('Elevator.' + Name, 'SeaBlueGloss',
                     Pose.Frame(StabRoot, (0.0, Side, 0.0), (-Side, 0.0, 0.0)),
                     Cuts['Elevator.' + Name][0], 11)

    with Kit.On('Rudder'):
        Kit.Loft('Rudder', 'SeaBlueGloss', Pose.Frame(FinRoot, (0.0, 0.0, 1.0), (-1.0, 0.0, 0.0)),
                 Cuts['Rudder'][0], 11)

    #-- Undercarriage. The leg is short because the wing is cranked; that was the whole idea.
    for Name, Side in Hands:
        Leg, Foot = Legs[Name], Feet[Name]
        Along = Normalize(Subtract(Foot, Leg))
        Centre = Add(Foot, (0.0, Side * LegOut, 0.0))
        with Kit.On('Gear.' + Name):
            OleoLeg(Kit, Pose, 'Gear.' + Name, Leg, Foot, LegRadius, 0.0520, 'SeaBlueGloss',
                    'PolishedChrome')
            Kit.Cylinder('Gear.%s.Axle' % Name, 'NaturalMetal',
                         Pose.Frame(Foot, (0.0, Side, 0.0), (1.0, 0.0, 0.0)), 0.0440, LegOut + 0.0900,
                         Segments=14)
            GearDoor(Kit, Pose, 'Gear.%s.Door' % Name, 'SeaBlueGloss',
                     Add(Leg, (0.0000, -Side * 0.0660, 0.0000)), Along, -Side, 0.6400, 0.3000)
        with Kit.On('Wheel.' + Name):
            Wheel(Kit, Pose, 'Wheel.' + Name, Centre, Tyre, 0.3000, 0.1900, 'TyreRubber',
                  'NaturalMetal', 32, 0.0450)

    with Kit.On('Tailwheel'):
        Kit.Cylinder('Tail.Leg', 'SeaBlueGloss',
                     Pose.Frame(TailLeg, Normalize(Subtract(TailFoot, TailLeg)), (1.0, 0.0, 0.0)),
                     0.0440, Length(Subtract(TailFoot, TailLeg)), Segments=14)
        Wheel(Kit, Pose, 'Tail.Wheel', TailFoot, TailTyre, 0.1200, 0.0700, 'TyreRubber', 'NaturalMetal')

    with Kit.On('Hook'):
        Kit.Cylinder('Hook.Barrel', 'GunBlue',
                     Pose.Frame((HookRoot[0], -0.0800, HookRoot[2]), (0.0, 1.0, 0.0), (1.0, 0.0, 0.0)),
                     0.0320, 0.1600, Segments=16)
        Kit.Pipe('Hook.Arm', 'GunBlue', [Pose.Spot(Spot) for Spot in HookLine], HookBar, 18)
        Claw = HookLine[-1]
        Kit.Revolve('Hook.Point', 'GunBlue',
                    Pose.Frame((Claw[0] - 0.0200, 0.0, Claw[2] + 0.0100), (0.0, 0.0, -1.0),
                               (1.0, 0.0, 0.0)),
                    Lathe([(0.0000, 0.0000), (0.0780, 0.0000), (0.0940, 0.0560), (0.0600, 0.1320),
                           (0.0000, 0.1320)]), 18)

    #------------------------------------------------------------------------------------------------
    #                                   WELDS, MOTION AND NOTES
    #------------------------------------------------------------------------------------------------

    Kit.Weld('Hull', 'Hull.*')
    for Name, _Side in Hands:
        Kit.Weld('Panel.' + Name, 'Panel.%s.*' % Name)
    Kit.Weld('Prop.Hub', 'Prop.*')
    for Name, _Side in Hands:
        Kit.Weld('Gear.%s.Outer' % Name, 'Gear.%s.*' % Name)
        Kit.Weld('Wheel.%s.Tyre' % Name, 'Wheel.%s.*' % Name)
    Kit.Weld('Tail.Leg', 'Tail.*')
    Kit.Weld('Hook.Arm', 'Hook.*')

    Running = Kit.Motion('Run Up', 6.0, True, 'chocks in, engine running, a sweep of the controls')
    Running.Track('Propeller', [(0.0, 0.0), (6.0, Spin)])
    Running.Track('Hood', [(0.0, Slide.Current), (1.6, Slide.Current), (3.4, 0.0), (6.0, 0.0)])
    Running.Track('Aileron.Port', [(0.0, 0.0), (1.5, -22.0), (3.0, 0.0), (4.5, 18.0), (6.0, 0.0)])
    Running.Track('Aileron.Starboard', [(0.0, 0.0), (1.5, 18.0), (3.0, 0.0), (4.5, -22.0), (6.0, 0.0)])
    for Name, _Side in Hands:
        Running.Track('Elevator.' + Name, [(0.0, 0.0), (2.0, -24.0), (4.0, 20.0), (6.0, 0.0)])
    Running.Track('Rudder', [(0.0, 0.0), (1.8, 26.0), (3.6, -26.0), (6.0, 0.0)])

    Deckwork = Kit.Motion('Deck Cycle', 12.0, True, 'off the wire, wheels up, then folded for the hangar')
    Deckwork.Track('Propeller', [(0.0, 0.0), (12.0, Spin)])
    Deckwork.Track('Hook', [(0.0, Dangle), (2.0, Dangle), (3.6, 0.0), (12.0, 0.0)])
    for Name, _Side in Hands:
        Deckwork.Track('Flap.' + Name, [(0.0, Droop.Current), (2.4, Droop.Current), (4.2, 0.0),
                                        (9.0, 0.0), (12.0, Droop.Current)])
        Deckwork.Track('Gear.' + Name, [(0.0, 0.0), (3.0, 0.0), (5.4, Swings[Name]), (8.0, Swings[Name]),
                                        (10.4, 0.0), (12.0, 0.0)])
        Deckwork.Track('Wheel.' + Name, [(0.0, 0.0), (3.6, 0.0), (5.4, 90.0), (8.0, 90.0),
                                         (9.8, 0.0), (12.0, 0.0)])
        Deckwork.Track('Fold.' + Name, [(0.0, 0.0), (6.0, 0.0), (8.2, Fold.Current),
                                        (10.0, Fold.Current), (11.6, 0.0), (12.0, 0.0)])
    Deckwork.Track('Tailwheel', [(0.0, 0.0), (3.2, 0.0), (5.4, -80.0), (8.0, -80.0), (10.2, 0.0),
                                 (12.0, 0.0)])

    Kit.Note('Drawn about the wing root leading edge with the thrust line level, then tipped %.1f degrees '
             'onto the tailwheel about the mainwheel contact patch.' % Rake.Current)
    Kit.Note('Control surfaces are cut from the same sections as the surfaces they hang off, with a '
             'round nose on the hinge centre and a 1 mm gap — they can deflect to the stops without '
             'ever touching the wing.')
    Kit.Note('The wheel lies flat as the leg retracts: a 0.9 m tyre has to get into a 0.39 m wing, and '
             'turning it through ninety degrees is the only way it fits.')
    return Kit


#==========================================================================================================================================
#                                                 INLINE FIGHTER — ELLIPTICAL WING
#==========================================================================================================================================


def BuildInlineFighter():
    """📝 The other answer to the same question: a liquid-cooled V-12 in the smallest airframe that will
       hold it, which is why this aeroplane is a third of a metre narrower across the nose than the
       radial and looks twice as fast standing still.

       An inline engine buys a slender nose and charges for it in plumbing. The radiator cannot live in
       the airstream at the front — that is the one place the engine already is — so it goes under the
       starboard wing in a duct with a controllable exit flap, the oil cooler balances it under the port
       wing, and the exhaust comes out of twelve separate stubs along the cowl because there is no room
       for a collector ring. The elliptical wing is likewise not decoration: it is the thinnest planform
       that will take an undercarriage leg, four guns and the fuel, and the thinnest wing was the whole
       argument for the engine in the first place."""

    Kit = Part(
        'InlineFighter',
        'Inline Fighter — Elliptical Wing',
        'Single-seat interceptor · liquid-cooled V-12 behind a four-blade constant-speed propeller · '
        'elliptical wing with outward-retracting undercarriage · flaps, ailerons, elevators, rudder, '
        'sliding hood, castoring tailwheel and a radiator exit flap · 11.2 m span, 9.1 m long',
        'Inline-engined European day fighter with an elliptical wing, in temperate camouflage.')

    Rake = Kit.Parameter('Stance.Rake', 13.0, 7.0, 17.0, 'nose-up ground angle, three-point')
    Droop = Kit.Parameter('Flap.Travel', 85.0, 0.0, 90.0, 'split flap travel, fully down')
    Slide = Kit.Parameter('Hood.Slide', 0.720, 0.300, 0.820, 'how far the hood runs aft when it opens')
    Gill = Kit.Parameter('Radiator.Flap', 22.0, 0.0, 30.0, 'radiator exit flap, fully open')

    #-- Drawn about the wing root leading edge with the thrust line level; the stance tips it onto its
    #   tail and lifts the wheels onto the floor on the way out.
    Ground = -1.6000
    Tyre = 0.3400
    LegLane = 0.8600
    LegOut = 0.1900

    Fullness = 2.05
    Body = [(2.7900, 0.203, 0.207, 0.050, 1.00, 1.00),            # nose ring, under the spinner
            (2.4500, 0.285, 0.330, 0.045, 1.00, 1.02),
            (2.2000, 0.350, 0.410, 0.030, 1.00, 1.04),            # cowl over the cylinder banks
            (1.5000, 0.415, 0.485, 0.000, 1.02, 1.08),
            (0.7000, 0.450, 0.520, -0.030, 1.04, 1.07),           # firewall
            (0.0000, 0.465, 0.530, -0.050, 1.06, 1.02),           # wing root leading edge
            (-0.8000, 0.450, 0.515, -0.055, 1.09, 0.97),          # cockpit
            (-1.6000, 0.415, 0.475, -0.050, 1.09, 0.95),
            (-2.5000, 0.350, 0.405, -0.025, 1.07, 0.95),
            (-3.4000, 0.275, 0.325, 0.020, 1.05, 0.96),
            (-4.3000, 0.195, 0.240, 0.085, 1.02, 0.98),           # the keel sweeps up to clear the deck
            (-5.1000, 0.120, 0.160, 0.145, 1.00, 1.00),
            (-5.7000, 0.050, 0.075, 0.185, 1.00, 1.00)]
    Facets = 24
    Deck = Skinline(Body, Fullness)
    Beam = Beamline(Body, Fullness)
    Shell = Underside(Body, 0.0, Facets, Fullness)

    #-- Wing: a true ellipse, six degrees of dihedral, two and a half of washout so the root stalls first.
    WingRoot = (0.0000, 0.0000, -0.3850)
    Dihedral = math.tan(math.radians(6.0))
    Wing = [(Out, Chord, Thick, Sweep, Out * Dihedral, Twist)
            for Out, Chord, Thick, Sweep, _Rise, Twist in Elliptical(5.9400, 2.4500, 0.3180, 0.4200, 8)]
    FlapSpan = (0.5600, 2.0400)
    AileronSpan = (2.9000, 5.0600)
    FlapCut = HingeRule(Wing, 0.760)
    AileronCut = HingeRule(Wing, 0.740)
    WingRules = ((FlapCut, FlapSpan), (AileronCut, AileronSpan))

    #-- The leg hangs straight down from the front spar and folds outward about a fore-and-aft hinge, so
    #   the wheel starts at the bottom of its own arc and every degree of retraction lifts it.
    LegSpar = 0.2100
    LegRadius = 0.0620
    LegHead = Upon(WingRoot, 1.0, Wing, LegLane, LegSpar, -1.0)
    Axle = (LegHead[0], LegLane, Ground + Tyre)
    Pose = Stance(Rake.Current, (Axle[0], 0.0, Axle[2]), -Ground)

    #-- Tail.
    FinRoot = (-3.6000, 0.0000, 0.0800)
    FinStations = [(0.0000, 2.050, 0.215, 0.000, 0.0, 0.0),
                   (0.3800, 1.820, 0.205, 0.140, 0.0, 0.0),
                   (0.9000, 1.450, 0.180, 0.420, 0.0, 0.0),
                   (1.3000, 1.080, 0.140, 0.690, 0.0, 0.0),
                   (1.4600, 0.720, 0.095, 0.880, 0.0, 0.0)]
    RudderSpan = (0.2200, 1.4600)
    RudderCut = HingeRule(FinStations, 0.560)
    StabRoot = (-4.3500, 0.0000, 0.0450)
    StabStations = [(0.0000, 1.280, 0.150, 0.000, 0.000, 0.0),
                    (0.3000, 1.200, 0.138, 0.060, 0.008, 0.0),
                    (1.0000, 0.960, 0.108, 0.250, 0.026, 0.0),
                    (1.6000, 0.700, 0.080, 0.470, 0.044, 0.0),
                    (1.7300, 0.520, 0.060, 0.600, 0.050, 0.0)]
    ElevatorSpan = (0.3000, 1.6600)
    ElevatorCut = HingeRule(StabStations, 0.540)

    Hub = (3.0000, 0.0000, 0.0000)
    Thrust = (1.0000, 0.0000, 0.0000)
    Hands = (('Port', 1.0), ('Starboard', -1.0))

    def Spanwise(Near, Far):
        """Every spanwise hinge is wound the same way, so positive always drops the trailing edge."""
        Way = Normalize(Subtract(Far, Near))
        return Way if Way[1] < 0.0 else Scale(Way, -1.0)

    #-- Control surface geometry, solved once and then used by both the fixed surface and the moving one.
    Cuts, Hinges = {}, {}
    for Name, Side in Hands:
        Cuts['Flap.' + Name] = Moving(Wing, Side, FlapCut, FlapSpan[0], FlapSpan[1])
        Cuts['Aileron.' + Name] = Moving(Wing, Side, AileronCut, AileronSpan[0], AileronSpan[1])
        Cuts['Elevator.' + Name] = Moving(StabStations, Side, ElevatorCut, ElevatorSpan[0],
                                          ElevatorSpan[1], 0.006, 11)
        for Tag, Root in (('Flap.', WingRoot), ('Aileron.', WingRoot), ('Elevator.', StabRoot)):
            Hinges[Tag + Name] = [Pivot(Root, Side, Mark) for Mark in Cuts[Tag + Name][1:]]
    Cuts['Rudder'] = Moving(FinStations, 1.0, RudderCut, RudderSpan[0], RudderSpan[1], 0.0, 11)
    RudderAxis = [(FinRoot[0] - Mark[1], FinRoot[1], FinRoot[2] + Mark[0]) for Mark in Cuts['Rudder'][1:]]

    #------------------------------------------------------------------------------------------------
    #                                           THE RIG
    #------------------------------------------------------------------------------------------------

    Spin = 3600.0
    Kit.Joint('Propeller', Pose.Spot(Hub), Pose.Way(Thrust), None, 'Revolute', (-7200.0, 7200.0),
              'propeller, constant speed')
    Kit.Joint('Hood', Pose.Spot((-0.6200, 0.0, 0.3000)), Pose.Way((-1.0, 0.0, 0.0)), None, 'Prismatic',
              (0.0, Slide.Current), 'sliding hood, runs aft on its rails')
    for Name, Side in Hands:
        Kit.Joint('Flap.' + Name, Pose.Spot(Hinges['Flap.' + Name][0]),
                  Pose.Way(Spanwise(*Hinges['Flap.' + Name])), None, 'Revolute', (-2.0, 90.0),
                  'split flap, down for the approach')
        Kit.Joint('Aileron.' + Name, Pose.Spot(Hinges['Aileron.' + Name][0]),
                  Pose.Way(Spanwise(*Hinges['Aileron.' + Name])), None, 'Revolute', (-26.0, 20.0),
                  'aileron')
        Kit.Joint('Elevator.' + Name, Pose.Spot(Hinges['Elevator.' + Name][0]),
                  Pose.Way(Spanwise(*Hinges['Elevator.' + Name])), None, 'Revolute', (-28.0, 22.0),
                  'elevator')
    Kit.Joint('Rudder', Pose.Spot(RudderAxis[0]), Pose.Way(Normalize(Subtract(RudderAxis[1],
                                                                              RudderAxis[0]))),
              None, 'Revolute', (-28.0, 28.0), 'rudder')

    #-- Undercarriage. The hinge is directly above the wheel, so the arc only ever goes up.
    Legs, Feet, Swings = {}, {}, {}
    for Name, Side in Hands:
        Skin = Lowerside(WingRoot, Side, Trimmed(Wing, Side, WingRules))
        Feet[Name] = (Axle[0], Side * LegLane, Axle[2])
        Legs[Name] = Perch(Skin, Upon(WingRoot, Side, Wing, LegLane, LegSpar, -1.0), LegRadius)
        Swings[Name] = Tuck(Legs[Name], Feet[Name],
                            Upon(WingRoot, Side, Wing, 1.7000, 0.3400, 0.0)[2] - 0.0300, 1, 1.0, 1.0)
    for Name, Side in Hands:
        Leg, Foot = Legs[Name], Feet[Name]
        Kit.Joint('Gear.' + Name, Pose.Spot(Leg), Pose.Way((Side, 0.0, 0.0)), None, 'Revolute',
                  (min(0.0, math.floor(Swings[Name])), max(0.0, math.ceil(Swings[Name]))),
                  'main leg, folds outward about the front spar')
        Kit.Joint('Wheel.' + Name, Pose.Spot(Add(Foot, (0.0, Side * LegOut, 0.0))),
                  Pose.Way(Normalize(Subtract(Foot, Leg))), 'Gear.' + Name, 'Revolute', (0.0, 90.0),
                  'wheel lies flat in the wing as the leg folds')

    TailTyre = 0.1250
    Castor = Bed((-4.4500, 0.0000, Shell(-4.4500, 0.0000)), (0.0000, 0.0, -1.0), 0.0360, Shell)
    TailLane = Castor[0]
    TailFoot = (TailLane, 0.0000, Pose.Seat(TailLane, TailTyre))
    for _Settle in range(6):
        TailLane += Pose.Spot(Castor)[0] - Pose.Spot(TailFoot)[0]
        TailFoot = (TailLane, 0.0000, Pose.Seat(TailLane, TailTyre))
        Castor = Bed((Castor[0], 0.0000, Shell(Castor[0], 0.0000)), Subtract(TailFoot, Castor), 0.0360,
                     Shell)
    #-- 📝 A castor turns about the vertical, and the vertical is a fact about the deck rather than about
    #   the aeroplane standing on it. This axis is handed to the rig in world coordinates on purpose: put
    #   it through the pose and it comes out leaning thirteen degrees, and the tyre carves a saucer.
    Kit.Joint('Tailwheel', Pose.Spot(Castor), (0.0, 0.0, 1.0), None, 'Revolute', (-40.0, 40.0),
              'castoring tailwheel, free to swivel')

    RadRoot = Upon(WingRoot, -1.0, Wing, 1.3000, 0.3600, -1.0)
    RadLength = 0.9400
    RadWidth = 0.4200
    RadDeep = 0.2600
    RadBack = RadRoot[0] - 0.5 * RadLength + 0.1400 - 0.5 * RadLength
    RadHinge = (RadBack - 0.0010, RadRoot[1], RadRoot[2] - 0.0400)
    Kit.Joint('Radiator', Pose.Spot(RadHinge), Pose.Way((0.0, 1.0, 0.0)), None, 'Revolute', (0.0, 30.0),
              'radiator exit flap, open on the ground')

    #------------------------------------------------------------------------------------------------
    #                                     AIRFRAME — THE FIXED PART
    #------------------------------------------------------------------------------------------------

    Hull(Kit, Pose, 'Hull', 'RafDarkGreen', Body, 0.0, Facets, Fullness)

    #-- Nose: the cowl bulges over the cylinder banks, and twelve exhaust stubs out of the flanks.
    for Name, Side in Hands:
        Kit.Block('Hull.Bank.' + Name, 'RafDarkGreen',
                  Pose.Frame((1.3600, Side * 0.1350, Deck(1.8800, Side * 0.1350) - 0.0700), Thrust,
                             (0.0, Side, 0.0)), 0.2000, 0.1700, 1.0400, 0.0700)
        ExhaustStack(Kit, Pose, 'Hull.Stack.' + Name, 'ExhaustMetal',
                     (2.1800, Side, 0.1100), (-1.0, 0.0, 0.0), 6, 0.1320, 0.0280, 0.0980,
                     (0.30, 0.22, -0.26), Beam)

    #-- Chin: the carburettor intake under the nose, the radiator under the starboard wing and the oil
    #   cooler balancing it under the port one. All three hang off the skin they are faired into, which
    #   is why they are named into the hull weld group rather than left to argue with the auditor.
    Kit.Block('Hull.Intake', 'RafOceanGrey',
              Pose.Floor((1.7400, 0.0, Shell(1.7400, 0.0) - 0.1700)), 0.8600, 0.3000, 0.1800, 0.0800)
    Kit.Block('Hull.Rad', 'RafDarkGreen',
              Pose.Floor((RadRoot[0] - 0.5 * RadLength + 0.1400, RadRoot[1],
                          RadRoot[2] - RadDeep + 0.0120)), RadLength, RadWidth, RadDeep, 0.0700)
    Kit.Block('Hull.Cooler', 'RafDarkGreen',
              Pose.Floor((RadRoot[0] - 0.2000, -RadRoot[1], RadRoot[2] - 0.1900 + 0.0120)),
              0.5400, 0.2700, 0.1900, 0.0800)

    #-- Wing, cut away where the flaps and ailerons hang.
    for Name, Side in Hands:
        Kit.Loft('Hull.Wing.' + Name, 'RafDarkGreen',
                 Pose.Frame(WingRoot, (0.0, Side, 0.0), (-Side, 0.0, 0.0)),
                 Trimmed(Wing, Side, WingRules))

    #-- Fin and tailplane.
    Kit.Loft('Hull.Fin', 'RafDarkGreen', Pose.Frame(FinRoot, (0.0, 0.0, 1.0), (-1.0, 0.0, 0.0)),
             Hinged(FinStations, 1.0, RudderCut, (RudderSpan,), 0.0, 11))
    for Name, Side in Hands:
        Kit.Loft('Hull.Tailplane.' + Name, 'RafDarkGreen',
                 Pose.Frame(StabRoot, (0.0, Side, 0.0), (-Side, 0.0, 0.0)),
                 Hinged(StabStations, Side, ElevatorCut, (ElevatorSpan,), 0.006, 11))

    #-- Cockpit: windscreen, rails, and the fairing the hood slides back over.
    Kit.Loft('Hull.Screen', 'CanopyGlass', Pose.Frame((-0.6300, 0.0, 0.0), Thrust, (0.0, 1.0, 0.0)),
             [(EnsureCounterClockwise(PolygonLoop(
                 [(Side * 0.320, Deck(-0.6300, Side * 0.320) + 0.0015) for Side in (-1.0, 1.0)]
                 + [(0.235, Deck(-0.6300, 0.235) + 0.2900), (-0.235, Deck(-0.6300, -0.235) + 0.2900)])),
               0.0),
              (EnsureCounterClockwise(PolygonLoop(
                  [(Side * 0.265, Deck(-0.2400, Side * 0.265) + 0.0015) for Side in (-1.0, 1.0)]
                  + [(0.175, Deck(-0.2400, 0.175) + 0.1700), (-0.175, Deck(-0.2400, -0.175) + 0.1700)])),
               0.3900)])
    for Name, Side in Hands:
        Kit.Pipe('Hull.Rail.' + Name, 'ExhaustMetal',
                 [Pose.Spot((Reach, Side * 0.2700, Deck(Reach, 0.2700) - 0.0150))
                  for Reach in (-0.2400, -0.7000, -1.2000, -1.7000)], 0.0120, 10)
    Mast(Kit, Pose, 'Hull.Mast', (-1.9800, 0.0, Deck(-1.9800, 0.0) - 0.0100),
         (-2.2400, 0.0, Deck(-1.9800, 0.0) + 0.4200), 0.0240)

    #-- Markings: roundels on the fuselage and both wing faces, and a flash on the fin.
    for Name, Side in Hands:
        Flank = Flankline(Body, 0.0, Facets, Fullness, Side)
        Seat, Out = Decal(Flank, (-1.9000, 0.0, 0.0200), 0.2700, Side, Axis=1)
        Roundel(Kit, Pose, 'Hull.Roundel.' + Name, Seat, Out, 0.2700,
                [('RoundelBlue', 1.00), ('InsigniaWhite', 0.64), ('RoundelRed', 0.30)], 0.0003)
        for Face, Tag in ((1.0, 'Upper'), (-1.0, 'Lower')):
            Skin = Lowerside(WingRoot, Side, Trimmed(Wing, Side, WingRules), Face > 0.0)
            Seat, Up = Decal(Skin, Upon(WingRoot, Side, Wing, 3.0000, 0.4000, Face), 0.3400, Face)
            Roundel(Kit, Pose, 'Hull.Wing%s.%s' % (Tag, Name), Seat, Up, 0.3400,
                    [('RoundelBlue', 1.00), ('InsigniaWhite', 0.64), ('RoundelRed', 0.30)], 0.0003)
    FlashUp = 0.7600
    FlashChord, FlashThick, FlashSweep = SpanStation(FinStations, FlashUp)[:3]
    for Index, Finish in enumerate(('RoundelBlue', 'InsigniaWhite', 'RoundelRed')):
        Kit.Block('Hull.Flash.%d' % (Index + 1), Finish,
                  Pose.Frame((FinRoot[0] - FlashSweep - FlashChord * (0.11 + 0.15 * Index), 0.0,
                              FinRoot[2] + FlashUp), (0.0, 0.0, 1.0), (-1.0, 0.0, 0.0)),
                  FlashChord * 0.14, FlashThick * 1.22, 0.4200)

    #------------------------------------------------------------------------------------------------
    #                                       THE PARTS THAT MOVE
    #------------------------------------------------------------------------------------------------

    with Kit.On('Propeller'):
        Spinner(Kit, Pose, 'Prop.Spinner', 'RafOceanGrey', (3.3200, 0.0, 0.0500), Thrust, 0.2060, 0.5290,
                26)
        for Span, Finish, Tag in (((0.00, 0.90), 'PropBlade', 'Blade'), ((0.90, 1.00), 'PropTip', 'Tip')):
            One = Blade(Kit, Pose, 'Prop.' + Tag, Finish, (Hub[0], 0.0, 0.0500), (0.0, 0.0, 1.0), 0.1100,
                        1.6500, 0.3200, 0.1900, 44.0, 13.0, 9, Span)
            Kit.Radial(One, 4, Pose.Spot((Hub[0], 0.0, 0.0500)), Pose.Way(Thrust))

    with Kit.On('Hood'):
        Hood(Kit, Pose, 'Hood.Glass', Deck,
             [(-0.6320, 0.330, 0.330, 1.72), (-0.8000, 0.332, 0.336, 1.76),
              (-1.0500, 0.326, 0.330, 1.80), (-1.2800, 0.306, 0.298, 1.84),
              (-1.4400, 0.280, 0.248, 1.88)], 'CanopyGlass', 15)

    for Name, Side in Hands:
        with Kit.On('Flap.' + Name):
            Kit.Loft('Flap.' + Name, 'RafDarkGreen',
                     Pose.Frame(WingRoot, (0.0, Side, 0.0), (-Side, 0.0, 0.0)), Cuts['Flap.' + Name][0])
        with Kit.On('Aileron.' + Name):
            Kit.Loft('Aileron.' + Name, 'RafDarkGreen',
                     Pose.Frame(WingRoot, (0.0, Side, 0.0), (-Side, 0.0, 0.0)),
                     Cuts['Aileron.' + Name][0])
        with Kit.On('Elevator.' + Name):
            Kit.Loft('Elevator.' + Name, 'RafDarkGreen',
                     Pose.Frame(StabRoot, (0.0, Side, 0.0), (-Side, 0.0, 0.0)),
                     Cuts['Elevator.' + Name][0], 11)

    with Kit.On('Rudder'):
        Kit.Loft('Rudder', 'RafDarkGreen', Pose.Frame(FinRoot, (0.0, 0.0, 1.0), (-1.0, 0.0, 0.0)),
                 Cuts['Rudder'][0], 11)

    for Name, Side in Hands:
        Leg, Foot = Legs[Name], Feet[Name]
        Along = Normalize(Subtract(Foot, Leg))
        Centre = Add(Foot, (0.0, Side * LegOut, 0.0))
        with Kit.On('Gear.' + Name):
            OleoLeg(Kit, Pose, 'Gear.' + Name, Leg, Foot, LegRadius, 0.0460, 'RafOceanGrey',
                    'PolishedChrome')
            Kit.Cylinder('Gear.%s.Axle' % Name, 'NaturalMetal',
                         Pose.Frame(Foot, (0.0, Side, 0.0), (1.0, 0.0, 0.0)), 0.0340, LegOut + 0.0700,
                         Segments=14)
            GearDoor(Kit, Pose, 'Gear.%s.Door' % Name, 'RafDarkGreen',
                     Add(Leg, (0.0000, -Side * 0.0580, 0.0000)), Along, -Side, 0.5600, 0.2600)
        with Kit.On('Wheel.' + Name):
            Wheel(Kit, Pose, 'Wheel.' + Name, Centre, Tyre, 0.2000, 0.1450, 'TyreRubber', 'NaturalMetal',
                  32, 0.0350)

    with Kit.On('Tailwheel'):
        Kit.Cylinder('Tail.Leg', 'RafDarkGreen',
                     Pose.Frame(Castor, Normalize(Subtract(TailFoot, Castor)), (1.0, 0.0, 0.0)),
                     0.0360, Length(Subtract(TailFoot, Castor)), Segments=14)
        Wheel(Kit, Pose, 'Tail.Wheel', TailFoot, TailTyre, 0.0900, 0.0540, 'TyreRubber', 'NaturalMetal')

    with Kit.On('Radiator'):
        Kit.Block('Rad.Flap', 'RafOceanGrey', Pose.Frame(RadHinge, (-1.0, 0.0, 0.0), (0.0, 1.0, 0.0)),
                  RadWidth * 0.94, 0.0170, 0.1900, 0.0050)

    #------------------------------------------------------------------------------------------------
    #                                   WELDS, MOTION AND NOTES
    #------------------------------------------------------------------------------------------------

    Kit.Weld('Hull', 'Hull.*')
    Kit.Weld('Prop.Spinner', 'Prop.*')
    for Name, _Side in Hands:
        Kit.Weld('Gear.%s.Outer' % Name, 'Gear.%s.*' % Name)
        Kit.Weld('Wheel.%s.Tyre' % Name, 'Wheel.%s.*' % Name)
    Kit.Weld('Tail.Leg', 'Tail.*')

    Running = Kit.Motion('Run Up', 6.0, True, 'chocks in, engine running, a sweep of the controls')
    Running.Track('Propeller', [(0.0, 0.0), (6.0, Spin)])
    Running.Track('Hood', [(0.0, Slide.Current), (1.8, Slide.Current), (3.6, 0.0), (6.0, 0.0)])
    Running.Track('Radiator', [(0.0, Gill.Current), (3.0, Gill.Current), (5.0, 4.0), (6.0, 4.0)])
    Running.Track('Aileron.Port', [(0.0, 0.0), (1.5, -24.0), (3.0, 0.0), (4.5, 18.0), (6.0, 0.0)])
    Running.Track('Aileron.Starboard', [(0.0, 0.0), (1.5, 18.0), (3.0, 0.0), (4.5, -24.0), (6.0, 0.0)])
    for Name, _Side in Hands:
        Running.Track('Elevator.' + Name, [(0.0, 0.0), (2.0, -26.0), (4.0, 20.0), (6.0, 0.0)])
    Running.Track('Rudder', [(0.0, 0.0), (1.8, 26.0), (3.6, -26.0), (6.0, 0.0)])
    Running.Track('Tailwheel', [(0.0, 0.0), (1.8, 34.0), (3.6, -34.0), (6.0, 0.0)])

    Circuit = Kit.Motion('Circuit', 12.0, True, 'off the ground, wheels up, round and back down again')
    Circuit.Track('Propeller', [(0.0, 0.0), (12.0, Spin)])
    Circuit.Track('Radiator', [(0.0, Gill.Current), (2.4, 4.0), (9.0, 4.0), (12.0, Gill.Current)])
    for Name, _Side in Hands:
        Circuit.Track('Flap.' + Name, [(0.0, Droop.Current), (1.8, 0.0), (8.4, 0.0),
                                       (11.0, Droop.Current), (12.0, Droop.Current)])
        Circuit.Track('Gear.' + Name, [(0.0, 0.0), (2.4, 0.0), (4.6, Swings[Name]), (8.0, Swings[Name]),
                                       (10.4, 0.0), (12.0, 0.0)])
        Circuit.Track('Wheel.' + Name, [(0.0, 0.0), (3.0, 0.0), (4.6, 90.0), (8.0, 90.0), (9.8, 0.0),
                                        (12.0, 0.0)])
    Circuit.Track('Tailwheel', [(0.0, 0.0), (2.0, 12.0), (10.0, -10.0), (12.0, 0.0)])

    Kit.Note('Drawn about the wing root leading edge with the thrust line level, then tipped %.1f degrees '
             'nose-up onto its wheels and lifted so the tyres stand on z = 0.' % Rake.Current)
    Kit.Note('The wing is a true half ellipse: chord from the ellipse, leading edge placed to keep the '
             'quarter chord straight, and the last station pulled in short of the cusp a real one has.')
    Kit.Note('Gear folds outward about a fore-and-aft hinge directly above each wheel, %.0f degrees, with '
             'the wheel turning flat into the wing as it goes.' % abs(Swings['Port']))

    return Kit


#==========================================================================================================================================
#                                                 TWIN-BOOM FIGHTER — TURBO-SUPERCHARGED
#==========================================================================================================================================


def BuildTwinBoomFighter():
    """📝 What happens when you stop trying to fit the war into one fuselage.

       Two of the same V-12s as the inline fighter, each with a turbo-supercharger that is the size of a
       dustbin and has to live somewhere, plus four cannon and a nosewheel. Nothing about that fits in a
       single body, so the engines go in two booms, the booms carry the turbos behind the wing and run
       aft to a tailplane spanning both of them, and what is left in the middle is a nacelle just big
       enough for a pilot and the guns. The guns are the real prize: mounted in the nose instead of the
       wings, they fire straight down the line of sight and converge nowhere, which means they hit what
       the pilot is pointing at from any range at all.

       It sits level on a nosewheel rather than nose-up on a tail skid, so its stance is the identity
       map — the same code path as the other two with a zero angle, which is the point of having the
       pose be a map in the first place."""

    Kit = Part(
        'TwinBoomFighter',
        'Twin-Boom Fighter — Turbo-Supercharged',
        'Twin-engined single-seat heavy fighter · two liquid-cooled V-12s with turbo-superchargers in '
        'the booms, turning opposite ways · central nacelle with four nose cannon · tricycle '
        'undercarriage, flaps, ailerons, elevator, twin rudders and a sliding hood · 15.8 m span',
        'Twin-boom, twin-engine heavy fighter sitting level on a nosewheel, in natural metal.')

    Fold = Kit.Parameter('Flap.Travel', 42.0, 0.0, 50.0, 'Fowler flap travel, fully down')
    Slide = Kit.Parameter('Hood.Slide', 0.640, 0.300, 0.720, 'how far the hood runs aft when it opens')
    Shutter = Kit.Parameter('Radiator.Flap', 24.0, 0.0, 32.0, 'boom radiator exit flaps, fully open')

    #-- Level on a nosewheel: the stance is the identity map, and the lift puts the tyres on the floor.
    Ground = -1.7000
    Tyre = 0.4400
    NoseTyre = 0.3400
    BoomLane = 2.3400
    Pose = Stance(0.0, (0.0, 0.0, Ground + Tyre), -Ground)

    #-- The booms. Engine, radiator and turbo in one body, carried straight through to the tail.
    Fullness = 2.10
    Boom = [(3.0500, 0.195, 0.200, 0.040, 1.00, 1.00),            # nose ring, under the spinner
            (2.7000, 0.280, 0.320, 0.030, 1.00, 1.02),
            (2.2000, 0.345, 0.400, 0.010, 1.00, 1.04),            # cowl over the cylinder banks
            (1.4000, 0.375, 0.440, 0.000, 1.02, 1.06),
            (0.5000, 0.395, 0.470, 0.000, 1.04, 1.06),            # front spar
            (-0.4000, 0.400, 0.480, 0.000, 1.06, 1.06),           # rear spar, turbo deck above
            (-1.3000, 0.370, 0.445, 0.000, 1.06, 1.04),
            (-2.4000, 0.305, 0.370, 0.010, 1.04, 1.02),
            (-3.6000, 0.250, 0.305, 0.030, 1.02, 1.00),
            (-4.6000, 0.215, 0.265, 0.050, 1.00, 1.00),           # fin root
            (-5.4000, 0.165, 0.205, 0.070, 1.00, 1.00),
            (-5.9000, 0.070, 0.095, 0.085, 1.00, 1.00)]
    Facets = 24
    BoomDeck = Skinline(Boom, Fullness)
    BoomBeam = Beamline(Boom, Fullness)
    BoomShell = Underside(Boom, 0.0, Facets, Fullness)

    #-- The nacelle: a pilot, four guns and nothing else.
    Nacelle = [(2.9000, 0.150, 0.165, 0.080, 1.00, 1.00),
               (2.5000, 0.270, 0.300, 0.060, 1.00, 1.02),
               (1.9000, 0.360, 0.410, 0.030, 1.02, 1.04),
               (1.1000, 0.420, 0.490, 0.000, 1.04, 1.04),         # cockpit floor
               (0.3000, 0.430, 0.500, -0.010, 1.08, 1.02),
               (-0.5000, 0.405, 0.470, -0.010, 1.08, 1.00),
               (-1.3000, 0.340, 0.395, 0.000, 1.05, 0.98),
               (-2.0000, 0.245, 0.290, 0.020, 1.02, 0.98),
               (-2.4500, 0.115, 0.150, 0.040, 1.00, 1.00)]
    NoseDeck = Skinline(Nacelle, Fullness)
    NoseBeam = Beamline(Nacelle, Fullness)
    NoseShell = Underside(Nacelle, 0.0, Facets, Fullness)

    #-- Wing: straight centre section between the booms, tapered outer panels beyond them.
    WingRoot = (0.0000, 0.0000, -0.2600)
    Wing = [(0.0000, 2.520, 0.390, 0.000, 0.000, 1.0),
            (BoomLane, 2.520, 0.390, 0.000, 0.000, 1.0),          # the boom sits on a constant chord
            (3.2000, 2.230, 0.330, 0.170, 0.090, 0.4),
            (4.8000, 1.840, 0.262, 0.420, 0.220, -0.4),
            (6.4000, 1.420, 0.196, 0.690, 0.350, -1.2),
            (7.6000, 1.060, 0.142, 0.920, 0.450, -1.9),
            (7.9000, 0.700, 0.090, 1.080, 0.470, -2.1)]
    FlapSpans = (('Inner', (0.5000, 1.9000)), ('Outer', (2.7800, 4.4000)))
    AileronSpan = (4.9000, 7.4000)
    FlapCut = HingeRule(Wing, 0.700)
    AileronCut = HingeRule(Wing, 0.760)
    WingRules = tuple((FlapCut, Span) for _Tag, Span in FlapSpans) + ((AileronCut, AileronSpan),)

    #-- Tailplane: one surface spanning boom to boom, with the elevator in the middle of it.
    StabRoot = (-4.6000, 0.0000, 0.8000)
    Stab = [(0.0000, 1.300, 0.165, 0.000, 0.000, 0.0),
            (BoomLane, 1.300, 0.165, 0.000, 0.000, 0.0),
            (2.8000, 1.080, 0.136, 0.170, 0.000, 0.0),
            (3.0000, 0.780, 0.098, 0.290, 0.000, 0.0)]
    ElevatorSpan = (0.0000, 2.2000)
    ElevatorCut = HingeRule(Stab, 0.620)

    #-- 📝 The rudder starts above the tailplane, because the tailplane is in the way.
    #   On a twin boom the horizontal tail is a bridge between the two fins, and it crosses the fin at
    #   exactly the height a full-length rudder would want to hinge. Either the bridge goes on top of
    #   the fins, which looks like a different aeroplane, or the rudder gives up its bottom half. Real
    #   ones gave up the bottom half: fixed fin below the tailplane, rudder above it.
    FinStations = [(0.0000, 1.700, 0.215, 0.000, 0.0, 0.0),
                   (0.4500, 1.620, 0.205, 0.070, 0.0, 0.0),
                   (0.9500, 1.480, 0.185, 0.180, 0.0, 0.0),
                   (1.4000, 1.280, 0.155, 0.330, 0.0, 0.0),
                   (1.7500, 1.020, 0.120, 0.490, 0.0, 0.0),
                   (1.9000, 0.700, 0.085, 0.620, 0.0, 0.0)]
    RudderSpan = (0.8600, 1.9000)
    RudderCut = HingeRule(FinStations, 0.620)
    FinRoot = (-4.2000, 0.0000, 0.1400)

    Thrust = (1.0000, 0.0000, 0.0000)
    Hands = (('Port', 1.0), ('Starboard', -1.0))
    Hub = 3.3600

    def Spanwise(Near, Far):
        """Every spanwise hinge is wound the same way, so positive always drops the trailing edge."""
        Way = Normalize(Subtract(Far, Near))
        return Way if Way[1] < 0.0 else Scale(Way, -1.0)

    def Lane(Spot, Side):
        """A point drawn in boom-local coordinates, placed on the boom of that side."""
        return (Spot[0], Side * BoomLane + Spot[1], Spot[2])

    #-- 📝 Mirror the sections, not just the frame. A panel is lofted in a frame whose span axis points
    #   along the side it is on, so the starboard frame is the port frame reflected — and `Station` is
    #   handed too, to keep the chord running aft in either. Compute a cut once with `Side` fixed at +1
    #   and loft it both ways and the starboard surface comes out reflected TWICE: span mirrored by the
    #   frame, chord mirrored by `Station`, leaving a tailplane whose elevator is bolted to its leading
    #   edge. Every cut therefore has to be solved per side, even where the surface is symmetrical and
    #   solving it twice looks like wasted work.
    Cuts, Hinges = {}, {}
    for Name, Side in Hands:
        for Tag, Span in FlapSpans:
            Cuts['Flap.%s.%s' % (Tag, Name)] = Moving(Wing, Side, FlapCut, Span[0], Span[1])
        Cuts['Aileron.' + Name] = Moving(Wing, Side, AileronCut, AileronSpan[0], AileronSpan[1])
        for Tag in ['Flap.%s.' % Mark for Mark, _Span in FlapSpans] + ['Aileron.']:
            Hinges[Tag + Name] = [Pivot(WingRoot, Side, Mark) for Mark in Cuts[Tag + Name][1:]]
        Cuts['Rudder.' + Name] = Moving(FinStations, 1.0, RudderCut, RudderSpan[0], RudderSpan[1], 0.0,
                                        11)
        Cuts['Elevator.' + Name] = Moving(Stab, Side, ElevatorCut, ElevatorSpan[0], ElevatorSpan[1],
                                          0.010, 11)
    ElevatorAxis = [Pivot(StabRoot, 1.0, Mark) for Mark in Cuts['Elevator.Port'][1:]]

    #------------------------------------------------------------------------------------------------
    #                                           THE RIG
    #------------------------------------------------------------------------------------------------

    for Name, Side in Hands:
        #-- 📝 Handed propellers: the port one turns one way and the starboard the other, so the two
        #   descending blades are both outboard and the aeroplane has no critical engine. It is the
        #   single most consequential thing about a twin, and in a model it costs one minus sign.
        Kit.Joint('Propeller.' + Name, Pose.Spot((Hub, Side * BoomLane, 0.0400)), Pose.Way(Thrust), None,
                  'Revolute', (-7200.0, 7200.0), 'propeller, turning %s' % ('left' if Side > 0 else
                                                                            'right'))
        for Tag, _Span in FlapSpans:
            Mark = 'Flap.%s.%s' % (Tag, Name)
            Kit.Joint(Mark, Pose.Spot(Hinges[Mark][0]), Pose.Way(Spanwise(*Hinges[Mark])), None,
                      'Revolute', (-2.0, 52.0),
                      '%s Fowler flap, down for the approach' % Tag.lower())
        Kit.Joint('Aileron.' + Name, Pose.Spot(Hinges['Aileron.' + Name][0]),
                  Pose.Way(Spanwise(*Hinges['Aileron.' + Name])), None, 'Revolute', (-24.0, 20.0),
                  'aileron')
        Kit.Joint('Rudder.' + Name, Pose.Spot(Lane((FinRoot[0] - RudderCut(RudderSpan[0], 0.0), 0.0,
                                                    FinRoot[2] + RudderSpan[0]), Side)),
                  Pose.Way((0.0, 0.0, 1.0)), None, 'Revolute', (-26.0, 26.0), 'rudder')
    Kit.Joint('Elevator', Pose.Spot(ElevatorAxis[0]),
              Pose.Way(Spanwise(ElevatorAxis[0], ElevatorAxis[1])), None, 'Revolute', (-26.0, 20.0),
              'one elevator across both booms')
    Kit.Joint('Hood', Pose.Spot((0.4000, 0.0, 0.5000)), Pose.Way((-1.0, 0.0, 0.0)), None, 'Prismatic',
              (0.0, Slide.Current), 'sliding hood, runs aft on its rails')
    ScoopBack = -3.6000
    ScoopFloor = BoomShell(ScoopBack + 0.4000, 0.0) - 0.2300
    for Name, Side in Hands:
        Kit.Joint('Radiator.' + Name, Pose.Spot(Lane((ScoopBack - 0.0015, 0.0, ScoopFloor), Side)),
                  Pose.Way((0.0, -1.0, 0.0)), None, 'Revolute', (0.0, 34.0),
                  'radiator exit flap under the boom, hinged at its forward edge')

    #-- Undercarriage: main legs up into the booms behind the wing, nosewheel up into the nacelle.
    LegSpar = 0.5200
    LegRadius = 0.0760
    LegOut = 0.2300
    Legs, Feet, Swings = {}, {}, {}
    #-- 📝 Every leg here stands straight up, and both reasons are worth writing down.
    #
    #   The first is that a raked leg does not SEAT. `Perch` beds the flat end of a leg under a skin by
    #   sampling its rim, which is exact while the leg is upright and useless the moment it leans: the
    #   cap becomes a tilted ellipse that meets the curve along one lip, with a sixteen-millimetre wedge
    #   of daylight behind it. The auditor calls that grazing, and it is right to — it is a leg balanced
    #   on an edge rather than bolted to a surface.
    #
    #   The second is that a raked leg steers in a cone. The nosewheel turns about the leg's own axis,
    #   so if that axis is tilted the wheel does not spin on the spot, it swings down one side of a
    #   cone and digs ten millimetres into the runway at forty degrees of rudder. Nothing in the static
    #   assembly can see that; it only shows up in a ground sweep of the clip.
    for Name, Side in Hands:
        Skin = Underside(Boom, Side * BoomLane, Facets, Fullness)
        Legs[Name] = Perch(Skin, (-0.3400, Side * BoomLane, 0.0), LegRadius)
        Feet[Name] = (Legs[Name][0], Side * BoomLane, Ground + Tyre)
        Swings[Name] = Tuck(Legs[Name], Feet[Name], Legs[Name][2] + 0.2600, 0, -1.0, -1.0)
    NoseLeg = Perch(NoseShell, (1.7000, 0.0, 0.0), 0.0580)
    NoseFoot = (NoseLeg[0], 0.0000, Ground + NoseTyre)
    NoseSwing = Tuck(NoseLeg, NoseFoot, NoseLeg[2] + 0.2000, 0, -1.0, 1.0)
    NoseOut = 0.1700

    for Name, Side in Hands:
        Kit.Joint('Gear.' + Name, Pose.Spot(Legs[Name]), Pose.Way((0.0, 1.0, 0.0)), None, 'Revolute',
                  (min(0.0, math.floor(Swings[Name])), max(0.0, math.ceil(Swings[Name]))),
                  'main leg, swings aft into the boom')
        Kit.Joint('Wheel.' + Name, Pose.Spot(Add(Feet[Name], (0.0, Side * LegOut, 0.0))),
                  Pose.Way(Normalize(Subtract(Feet[Name], Legs[Name]))), 'Gear.' + Name, 'Revolute',
                  (0.0, 90.0), 'wheel lies flat in the boom as the leg folds')
    Kit.Joint('Nose', Pose.Spot(NoseLeg), Pose.Way((0.0, 1.0, 0.0)), None, 'Revolute',
              (min(0.0, math.floor(NoseSwing)), max(0.0, math.ceil(NoseSwing))),
              'nose leg, swings forward into the nacelle')
    Kit.Joint('Nosewheel', Pose.Spot(NoseFoot), Pose.Way(Normalize(Subtract(NoseFoot, NoseLeg))),
              'Nose', 'Revolute', (-44.0, 44.0), 'nosewheel steering')
    NoseHub = Add(NoseFoot, (0.0, -NoseOut, 0.0))

    #------------------------------------------------------------------------------------------------
    #                                     AIRFRAME — THE FIXED PART
    #------------------------------------------------------------------------------------------------

    for Name, Side in Hands:
        Hull(Kit, Pose, 'Hull.Boom.' + Name, 'NaturalMetal', Boom, Side * BoomLane, Facets, Fullness)
        #-- Turbo deck: the supercharger sits in the top of the boom behind the wing, with its intake
        #   duct running forward along the flank from the engine.
        Kit.Cylinder('Hull.Turbo.' + Name, 'ExhaustMetal',
                     Pose.Frame(Lane((-1.1000, -0.1500, BoomDeck(-1.1000, 0.0) - 0.0800), Side),
                                (0.0, 1.0, 0.0), (1.0, 0.0, 0.0)), 0.1550, 0.3000, Segments=20)
        Kit.Block('Hull.Duct.' + Name, 'NaturalMetal',
                  Pose.Frame(Lane((0.5000, Side * (BoomBeam(0.5000, 0.1200) - 0.0400), 0.1200), Side),
                             Thrust, (0.0, Side, 0.0)), 0.1100, 0.1700, 1.6000, 0.0400)
        ExhaustStack(Kit, Pose, 'Hull.Stack.' + Name, 'ExhaustMetal', (2.1000, Side, 0.0800),
                     (-1.0, 0.0, 0.0), 6, 0.1200, 0.0260, 0.0860, (0.30, 0.24, -0.24),
                     lambda Reach, Height: BoomBeam(Reach, Height) + BoomLane)
        #-- Radiator in a belly scoop under the boom, well aft of the wing and clear of its flaps.
        Kit.Block('Hull.Rad.' + Name, 'NaturalMetal',
                  Pose.Frame(Lane((ScoopBack, 0.0, ScoopFloor + 0.1300), Side), Thrust,
                             (0.0, Side, 0.0)), 0.4200, 0.2600, 0.8000, 0.0600)
        Kit.Loft('Hull.Fin.' + Name, 'NaturalMetal',
                 Pose.Frame(Lane(FinRoot, Side), (0.0, 0.0, 1.0), (-1.0, 0.0, 0.0)),
                 Hinged(FinStations, 1.0, RudderCut, (RudderSpan,), 0.0, 11))

    Hull(Kit, Pose, 'Hull', 'NaturalMetal', Nacelle, 0.0, Facets, Fullness)

    #-- Wing: one loft per side, running from the centreline out past the boom to the tip.
    for Name, Side in Hands:
        Kit.Loft('Hull.Wing.' + Name, 'NaturalMetal',
                 Pose.Frame(WingRoot, (0.0, Side, 0.0), (-Side, 0.0, 0.0)),
                 Trimmed(Wing, Side, WingRules))

    #-- Tailplane, spanning both booms, cut away where the elevator hangs.
    for Name, Side in Hands:
        Kit.Loft('Hull.Stab.' + Name, 'NaturalMetal',
                 Pose.Frame(StabRoot, (0.0, Side, 0.0), (-Side, 0.0, 0.0)),
                 Hinged(Stab, Side, ElevatorCut, (ElevatorSpan,), 0.010, 11))

    #-- Nose armament: four cannon in a block the pilot sights straight down.
    for Index, (Lateral, Rise) in enumerate(((0.0700, 0.0550), (-0.0700, 0.0550),
                                             (0.1150, -0.0600), (-0.1150, -0.0600))):
        GunPort(Kit, Pose, 'Hull.Gun%d' % (Index + 1), (3.0600, Lateral, Rise + 0.0700), Thrust, 0.0280,
                0.3400)

    #-- 📝 The anti-glare panel: a flat plank cannot lie on a curved deck, so it is fourteen short ones
    #   that each lie tangent to it. Set them level instead and the strip climbs the nose in visible
    #   steps — forty-five millimetres per plank over the cowling, which is a staircase, not paint.
    for Index in range(14):
        Reach = 2.6200 - 0.1600 * Index
        Slope = (NoseDeck(Reach + 0.0400, 0.0) - NoseDeck(Reach - 0.0400, 0.0)) / 0.0800
        Up = Normalize((-Slope, 0.0, 1.0))
        Kit.Block('Hull.Glare%d' % (Index + 1), 'OliveDrab',
                  Pose.Frame(Add((Reach, 0.0, NoseDeck(Reach, 0.0)), Scale(Up, -0.0045)), Up,
                             (1.0, 0.0, 0.0)), 0.1900, 0.2800, 0.0120, 0.0030)

    #-- Cockpit.
    Kit.Loft('Hull.Screen', 'CanopyGlass', Pose.Frame((0.3900, 0.0, 0.0), Thrust, (0.0, 1.0, 0.0)),
             [(EnsureCounterClockwise(PolygonLoop(
                 [(Side * 0.300, NoseDeck(0.3900, Side * 0.300) + 0.0015) for Side in (-1.0, 1.0)]
                 + [(0.215, NoseDeck(0.3900, 0.215) + 0.2700),
                    (-0.215, NoseDeck(0.3900, -0.215) + 0.2700)])), 0.0),
              (EnsureCounterClockwise(PolygonLoop(
                  [(Side * 0.250, NoseDeck(0.7900, Side * 0.250) + 0.0015) for Side in (-1.0, 1.0)]
                  + [(0.165, NoseDeck(0.7900, 0.165) + 0.1600),
                     (-0.165, NoseDeck(0.7900, -0.165) + 0.1600)])), 0.4000)])
    for Name, Side in Hands:
        Kit.Pipe('Hull.Rail.' + Name, 'ExhaustMetal',
                 [Pose.Spot((Reach, Side * 0.3200, NoseDeck(Reach, 0.3200) + 0.0040))
                  for Reach in (0.3600, -0.1000, -0.6000, -1.1000)], 0.0120, 10)

    #-- 📝 Markings, and the one rule that decides whether they read at all: a national insignia is a
    #   white star on a BLUE disc, and on a camouflaged aeroplane you can cheat the disc away because
    #   the white does the work against dark paint. Leave it off a natural-metal one and the star
    #   vanishes — white on bare aluminium at render gamma is the same colour. So the disc goes down
    #   first and the star stands a third of a millimetre proud of it, which is also why `Roundel`
    #   laminates rather than laying coplanar faces.
    for Name, Side in Hands:
        Flank = Flankline(Nacelle, 0.0, Facets, Fullness, Side)
        Seat, Out = Decal(Flank, (-0.9000, 0.0, 0.0400), 0.2050, Side, Axis=1)
        Roundel(Kit, Pose, 'Hull.Disc.' + Name, Seat, Out, 0.2050, (('RoundelBlue', 1.00),), 0.0003)
        Star(Kit, Pose, 'Hull.Mark.' + Name, Seat, Out, (-1.0, 0.0, 0.0), 0.1900, 'InsigniaWhite',
             0.40, 0.0013, 0.0008)
        for Face, Tag in ((1.0, 'Upper'), (-1.0, 'Lower')):
            Skin = Lowerside(WingRoot, Side, Trimmed(Wing, Side, WingRules), Face > 0.0)
            Seat, Up = Decal(Skin, Upon(WingRoot, Side, Wing, 5.6000, 0.4200, Face), 0.3300, Face)
            Roundel(Kit, Pose, 'Hull.Wing%sDisc.%s' % (Tag, Name), Seat, Up, 0.3300,
                    (('RoundelBlue', 1.00),), 0.0003)
            Star(Kit, Pose, 'Hull.Wing%s.%s' % (Tag, Name), Seat, Up, (-1.0, 0.0, 0.0), 0.3050,
                 'InsigniaWhite', 0.40, 0.0013, 0.0008)

    #------------------------------------------------------------------------------------------------
    #                                       THE PARTS THAT MOVE
    #------------------------------------------------------------------------------------------------

    for Name, Side in Hands:
        with Kit.On('Propeller.' + Name):
            Centre = (Hub, Side * BoomLane, 0.0400)
            Spinner(Kit, Pose, 'Prop.%s.Spinner' % Name, 'NaturalMetal',
                    (Hub + 0.3900, Side * BoomLane, 0.0400), Thrust, 0.1980, 0.7000, 26)
            for Span, Finish, Tag in (((0.00, 0.90), 'PropBlade', 'Blade'),
                                      ((0.90, 1.00), 'PropTip', 'Tip')):
                One = Blade(Kit, Pose, 'Prop.%s.%s' % (Name, Tag), Finish, Centre, (0.0, 0.0, 1.0),
                            0.1100, 1.5200, 0.3400, 0.2000, 44.0, 13.0, 9, Span)
                Kit.Radial(One, 3, Pose.Spot(Centre), Pose.Way(Thrust))

    with Kit.On('Hood'):
        Hood(Kit, Pose, 'Hood.Glass', NoseDeck,
             [(0.3880, 0.300, 0.300, 1.70), (0.2000, 0.302, 0.306, 1.74),
              (-0.0500, 0.296, 0.298, 1.78), (-0.3000, 0.274, 0.264, 1.82),
              (-0.4600, 0.246, 0.214, 1.86)], 'CanopyGlass', 15)

    for Name, Side in Hands:
        for Tag, _Span in FlapSpans:
            Mark = 'Flap.%s.%s' % (Tag, Name)
            with Kit.On(Mark):
                Kit.Loft(Mark, 'NaturalMetal',
                         Pose.Frame(WingRoot, (0.0, Side, 0.0), (-Side, 0.0, 0.0)), Cuts[Mark][0])
        with Kit.On('Aileron.' + Name):
            Kit.Loft('Aileron.' + Name, 'NaturalMetal',
                     Pose.Frame(WingRoot, (0.0, Side, 0.0), (-Side, 0.0, 0.0)),
                     Cuts['Aileron.' + Name][0])
        with Kit.On('Rudder.' + Name):
            Kit.Loft('Rudder.' + Name, 'NaturalMetal',
                     Pose.Frame(Lane(FinRoot, Side), (0.0, 0.0, 1.0), (-1.0, 0.0, 0.0)),
                     Cuts['Rudder.' + Name][0], 11)
        with Kit.On('Radiator.' + Name):
            Kit.Block('Rad.%s.Flap' % Name, 'NaturalMetal',
                      Pose.Frame(Lane((ScoopBack - 0.0015, 0.0, ScoopFloor), Side), (-1.0, 0.0, 0.0),
                                 (0.0, Side, 0.0)), 0.3800, 0.0150, 0.2400, 0.0050)

    with Kit.On('Elevator'):
        for Name, Side in Hands:
            Kit.Loft('Elevator.' + Name, 'NaturalMetal',
                     Pose.Frame(StabRoot, (0.0, Side, 0.0), (-Side, 0.0, 0.0)),
                     Cuts['Elevator.' + Name][0], 11)

    for Name, Side in Hands:
        Leg, Foot = Legs[Name], Feet[Name]
        Along = Normalize(Subtract(Foot, Leg))
        with Kit.On('Gear.' + Name):
            OleoLeg(Kit, Pose, 'Gear.' + Name, Leg, Foot, LegRadius, 0.0560, 'NaturalMetal',
                    'PolishedChrome')
            Kit.Cylinder('Gear.%s.Axle' % Name, 'NaturalMetal',
                         Pose.Frame(Foot, (0.0, Side, 0.0), (1.0, 0.0, 0.0)), 0.0400, LegOut + 0.0800,
                         Segments=14)
            GearDoor(Kit, Pose, 'Gear.%s.Door' % Name, 'NaturalMetal',
                     Add(Leg, (0.0000, -Side * 0.0700, -0.0450)), Along, -Side, 0.6200, 0.2800)
        with Kit.On('Wheel.' + Name):
            Wheel(Kit, Pose, 'Wheel.' + Name, Add(Foot, (0.0, Side * LegOut, 0.0)), Tyre, 0.2600,
                  0.1700, 'TyreRubber', 'NaturalMetal', 32, 0.0410)

    with Kit.On('Nose'):
        OleoLeg(Kit, Pose, 'Nose.Leg', NoseLeg, NoseFoot, 0.0580, 0.0440, 'NaturalMetal',
                'PolishedChrome')
    with Kit.On('Nosewheel'):
        Kit.Cylinder('Nose.Axle', 'NaturalMetal',
                     Pose.Frame(Add(NoseFoot, (0.0, 0.0400, 0.0)), (0.0, -1.0, 0.0), (1.0, 0.0, 0.0)),
                     0.0300, NoseOut + 0.1100, Segments=14)
        Wheel(Kit, Pose, 'Nose.Wheel', NoseHub, NoseTyre, 0.2000, 0.1300, 'TyreRubber', 'NaturalMetal',
              32, 0.0310)

    #------------------------------------------------------------------------------------------------
    #                                   WELDS, MOTION AND NOTES
    #------------------------------------------------------------------------------------------------

    Kit.Weld('Hull', 'Hull.*')
    for Name, _Side in Hands:
        Kit.Weld('Prop.%s.Spinner' % Name, 'Prop.%s.*' % Name)
        Kit.Weld('Gear.%s.Outer' % Name, 'Gear.%s.*' % Name)
        Kit.Weld('Wheel.%s.Tyre' % Name, 'Wheel.%s.*' % Name)
    Kit.Weld('Nose.Leg.Outer', 'Nose.Leg.*', 'Nose.Axle')
    Kit.Weld('Nose.Wheel.Tyre', 'Nose.Wheel.*')

    Running = Kit.Motion('Run Up', 6.0, True, 'both running, a sweep of the controls, hood closing')
    for Name, Side in Hands:
        Running.Track('Propeller.' + Name, [(0.0, 0.0), (6.0, Side * Spin)])
        Running.Track('Radiator.' + Name, [(0.0, Shutter.Current), (3.0, Shutter.Current), (5.0, 5.0),
                                           (6.0, 5.0)])
        Running.Track('Rudder.' + Name, [(0.0, 0.0), (1.8, 24.0), (3.6, -24.0), (6.0, 0.0)])
    Running.Track('Hood', [(0.0, Slide.Current), (1.8, Slide.Current), (3.6, 0.0), (6.0, 0.0)])
    Running.Track('Aileron.Port', [(0.0, 0.0), (1.5, -22.0), (3.0, 0.0), (4.5, 18.0), (6.0, 0.0)])
    Running.Track('Aileron.Starboard', [(0.0, 0.0), (1.5, 18.0), (3.0, 0.0), (4.5, -22.0), (6.0, 0.0)])
    Running.Track('Elevator', [(0.0, 0.0), (2.0, -24.0), (4.0, 18.0), (6.0, 0.0)])
    Running.Track('Nosewheel', [(0.0, 0.0), (1.8, 40.0), (3.6, -40.0), (6.0, 0.0)])

    Circuit = Kit.Motion('Circuit', 12.0, True, 'off the runway, everything up, round and back down')
    for Name, Side in Hands:
        Circuit.Track('Propeller.' + Name, [(0.0, 0.0), (12.0, Side * Spin)])
        Circuit.Track('Radiator.' + Name, [(0.0, Shutter.Current), (2.4, 5.0), (9.0, 5.0),
                                           (12.0, Shutter.Current)])
        for Tag, _Span in FlapSpans:
            Circuit.Track('Flap.%s.%s' % (Tag, Name),
                          [(0.0, Fold.Current), (2.0, 0.0), (8.4, 0.0), (11.0, Fold.Current),
                           (12.0, Fold.Current)])
        Circuit.Track('Gear.' + Name, [(0.0, 0.0), (2.4, 0.0), (4.8, Swings[Name]), (8.0, Swings[Name]),
                                       (10.4, 0.0), (12.0, 0.0)])
        Circuit.Track('Wheel.' + Name, [(0.0, 0.0), (3.0, 0.0), (4.8, 90.0), (8.0, 90.0), (9.8, 0.0),
                                        (12.0, 0.0)])
    Circuit.Track('Nose', [(0.0, 0.0), (2.4, 0.0), (4.4, NoseSwing), (8.2, NoseSwing), (10.4, 0.0),
                           (12.0, 0.0)])
    Circuit.Track('Nosewheel', [(0.0, 0.0), (1.4, 18.0), (2.4, 0.0), (10.8, 0.0), (12.0, 0.0)])

    Kit.Note('Drawn and built level: a nosewheel aeroplane has no ground angle, so the pose is the '
             'identity map and the whole aircraft is simply lifted until the tyres stand on z = 0.')
    Kit.Note('The propellers are handed — port turns left, starboard right — so both descending blades '
             'are outboard and neither engine is the critical one.')
    Kit.Note('Boom-local points go through Lane(), which is the only reason a boom, its fin, its '
             'radiator and its undercarriage can all be drawn once and placed twice.')

    return Kit
