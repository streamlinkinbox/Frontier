#==========================================================================================================================================
#                                                            COMMON.PY
#==========================================================================================================================================
# 🧩 Sub-assemblies shared across the kit: light stands, grip heads, knobs, castors, hinges and rigging hardware.

import math

from Assembly import CircleLoop, RoundedRectangle, TaperProfile
from Geometry import (Add, ArcTo, CircleLoop, Cross, FloorFrame, Frame, FrameAt, LineTo, Normalize,
                      PolygonLoop, RoundCorners, Scale, SignedArea)


def Lathe(Points):
    """A revolve profile from (radius, height) pairs, closed back to the first pair."""
    return PolygonLoop([(float(Radius), float(Height)) for Radius, Height in Points])


def Outline(Points, Round=0.0, Skip=()):
    """📝 Close a point list into a loop, wound counter-clockwise first.

       RoundCorners tags every fillet with the sense its arc must be swept in, and it reads that sense off
       the winding of the list it is handed. Give it a clockwise list and each fillet comes back swept the
       long way round its circle: the tessellated outline crosses itself, the ear clipper gives up part way
       through the cap, and the extrusion ships with a hole in it that nothing but a closed-surface check
       will ever find. Wind the list the right way round before rounding anything."""
    Points = list(Points)
    if SignedArea(Points) < 0.0:
        Points.reverse()
        Skip = tuple(len(Points) - 1 - Index for Index in Skip)
    return RoundCorners(Points, Round, Skip) if Round > 0.0 else PolygonLoop(Points)


def RoundedLathe(Points, Radius, Skip=()):
    return RoundCorners([(float(R), float(H)) for R, H in Points], Radius, Skip)


def Section(Spot, Heading):
    """📝 A frame for extruding a member ALONG `Heading`. For a horizontal member the section is drawn in
       (local x = world up, local y = 90° right of the heading); for an upright one the hint has to change or
       it is parallel to the member and the section comes back in whatever orientation the fallback picks —
       which is how four corner posts ended up 20 mm wider than the container they hold up."""
    Upward = abs(Heading[2]) > 0.9
    return FrameAt(Spot, Heading, (1.0, 0.0, 0.0) if Upward else (0.0, 0.0, 1.0))


def Beam(Target, Caption, Material, Spot, Heading, Length, Deep, Tall, Round=0.0040, Bore=None):
    """A rolled or folded structural member run along `Heading` from `Spot`, which is the centre of its
       section. `Bore` makes it a tube — a bottom rail with forklift pockets through it, a header you can see
       daylight in."""
    Inner = RoundedRectangle(Tall - 2.0 * Bore, Deep - 2.0 * Bore, max(Round - Bore, 0.0)) if Bore else None
    return Target.Profile(Caption, Material, Section(Spot, Heading),
                          RoundedRectangle(Tall, Deep, Round), Length, Inner=Inner, ArcSegments=4)


#------------------------------------------------------------------------------------------------------------------------
#                                                      JOINT VOCABULARY
#------------------------------------------------------------------------------------------------------------------------
# 📝 Parts of a real machine are not butted together — a shaft entering a face carries a cast fillet, a tube end is
#    chamfered, a collar is bored to wrap its shaft rather than pass through it, and anything that pivots does so on
#    a clevis and a pin. These five helpers are the whole joint grammar the kit uses.

def FilletRing(Target, Caption, Origin, Axis, ShaftRadius, Radius, Material='AnodizedBlack', Segments=24):
    """📝 Concave blend where a shaft meets a flat face. Sweeps a quarter arc from the shaft wall down to the face,
       so the junction reads as cast or welded instead of glued on."""
    Carrier = FrameAt(Origin, Axis)
    Loop = [
        LineTo((ShaftRadius + Radius, 0.0)),
        ArcTo((ShaftRadius + Radius, Radius), (ShaftRadius, Radius), True),
        LineTo((ShaftRadius, 0.0)),
    ]
    Target.Revolve(Caption, Material, Carrier, Loop, Segments, ArcSegments=7)


def ChamferRing(Target, Caption, Origin, Axis, Radius, Size, Material='AnodizedBlack', Segments=24, Inner=None):
    """A 45° lead-in at the mouth of a tube — the ring you see on every truss chord and stand riser."""
    Bore = Radius - Size * 1.6 if Inner is None else Inner
    Carrier = FrameAt(Origin, Axis)
    Target.Revolve(Caption, Material, Carrier, Lathe([
        (Bore, 0.0), (Radius - Size, 0.0), (Radius, Size), (Radius, Size + 0.0012),
        (Bore, Size + 0.0012)]), Segments)


def BallProfile(Radius, Steps=12):
    """Lathe points for a sphere: a half circle from the axis at the bottom round to the axis at the top."""
    return [(Radius * math.sin(math.pi * Step / Steps), Radius * (1.0 - math.cos(math.pi * Step / Steps)))
            for Step in range(Steps + 1)]


def TaperCollar(Target, Caption, Origin, Axis, Near, Far, Length, Material='AnodizedBlack',
                Round=0.0015, Segments=20, Bore=0.0):
    """📝 The connecting piece: a short cone that carries one member's diameter into another's, corners broken.

       Two primitives that merely overlap read as two primitives, however deep the overlap. Real parts change
       section through a collar — the swaged ferrule on a stand leg, the boss where a hinge blade becomes a
       tube. Put one at every junction where the diameter changes and the joint reads as one machined piece."""
    Inner = max(Bore, 0.0)
    Profile = [(Inner, 0.0), (max(Near, Inner + 1.0e-4), 0.0), (max(Far, Inner + 1.0e-4), Length), (Inner, Length)]
    Target.Revolve(Caption, Material, FrameAt(Origin, Axis),
                   RoundedLathe(Profile, Round, Skip=(0, 3)) if Round > 0.0 else Lathe(Profile), Segments)


def Sleeve(Target, Caption, Origin, Axis, Bore, Radius, Length, Material='SatinAluminium',
           Chamfer=0.0015, Segments=22):
    """📝 A collar bored to its shaft. Use this wherever a ring sits on a tube — a solid cylinder in the same place
       interpenetrates the tube and shows as a seam through the wall."""
    Target.Revolve(Caption, Material, FrameAt(Origin, Axis), Lathe([
        (Bore, 0.0),
        (Radius - Chamfer, 0.0), (Radius, Chamfer),
        (Radius, Length - Chamfer), (Radius - Chamfer, Length),
        (Bore, Length)]), Segments)


def Clevis(Target, Caption, Origin, Axis, Pivot, Reach, HalfGap, Thickness, Radius,
           Material='AnodizedBlack', PinMaterial='BrushedSteel'):
    """📝 A real pivot: two parallel ears straddling a gap, each with a rounded nose, and the pin through both.
       `Axis` is the ear plane's normal — the direction the pin runs."""
    # Carrier +z runs along the pin, +x along the reach: the ears straddle the gap across the pin, never across
    # the reach. (Getting these two the wrong way round stacks the ears on top of each other.)
    Carrier = FrameAt(Origin, Axis, Pivot)
    for Side, Sign in (('Near', -1.0), ('Far', 1.0)):
        Base = Carrier.Place((0.0, 0.0, Sign * HalfGap - (Thickness if Sign < 0 else 0.0)))
        Target.Profile('%s.%sEar' % (Caption, Side), Material,
                       FrameAt(Base, Carrier.Direct((0.0, 0.0, 1.0)), Carrier.Direct((1.0, 0.0, 0.0))),
                       RoundCorners([(-Radius, -Radius), (Reach, -Radius), (Reach, Radius), (-Radius, Radius)],
                                    Radius * 0.92, Skip=(1, 2)),
                       Thickness)
    Target.Cylinder('%s.Pin' % Caption, PinMaterial,
                    FrameAt(Carrier.Place((0.0, 0.0, -HalfGap - Thickness - 0.0015)), Carrier.Direct((0.0, 0.0, 1.0))),
                    Radius * 0.40, 2.0 * (HalfGap + Thickness) + 0.003, Segments=14)
    for Sign in (-1.0, 1.0):
        Target.Revolve('%s.PinHead%s' % (Caption, 'A' if Sign < 0 else 'B'), PinMaterial,
                       FrameAt(Carrier.Place((0.0, 0.0, Sign * (HalfGap + Thickness + 0.0015))),
                               Carrier.Direct((0.0, 0.0, Sign))),
                       Lathe([(0.0, 0.0), (Radius * 0.58, 0.0), (Radius * 0.58, 0.0035), (0.0, 0.0035)]), 14)


def Gusset(Target, Caption, Origin, Along, Up, Run, Rise, Thickness, Material='AnodizedBlack'):
    """A triangular stiffening web in the corner between two members."""
    Target.Profile(Caption, Material, FrameAt(Origin, Cross(Along, Up), Along),
                   RoundCorners([(0.0, 0.0), (Run, 0.0), (0.0, Rise)], min(Run, Rise) * 0.22, Skip=(0,)),
                   Thickness, Start=-0.5 * Thickness)


def Knee(Target, Caption, Corner, Along, Up, Run, Rise, Thickness=0.020, Lanes=(0.0,),
         Material='AnodizedBlack'):
    """📝 A ROW of gussets in one corner — the bracket, not the web.

       A single triangle on the centre line of a joint is a drawing convention; what a fabricator
       actually puts there is two or more, one on each side of the load path, so the plate they
       stiffen is held square and not just thickened. `Lanes` are those offsets, measured along
       `Along` crossed with `Up` — which is also the direction each web is extruded in, so a lane
       of 0.0 straddles the corner's centre plane.

       Seat the corner on real faces. The right angle goes exactly where the two members already
       touch: `Run` out along the member being braced, `Rise` up the one bracing it. A knee seated
       on the paint rather than the steel is a floating triangle, and the auditor reads it as the
       island it is."""
    Across = Normalize(Cross(Along, Up))
    for Index, Lane in enumerate(Lanes):
        Gusset(Target, '%s%d' % (Caption, Index + 1), Add(Corner, Scale(Across, Lane)), Along, Up,
               Run, Rise, Thickness, Material)


#------------------------------------------------------------------------------------------------------------------------
#                                                        HARDWARE
#------------------------------------------------------------------------------------------------------------------------

def Knob(Target, Caption, Origin, Radius=0.016, Height=0.014, Axis=(0.0, 0.0, 1.0),
         Material='AnodizedBlack', Flutes=8, Stem=0.0):
    """📝 A knurled adjustment knob: a chamfered disc plus radial grip flutes, the single most repeated detail on
       camera support hardware."""
    Carrier = FrameAt(Origin, Axis)
    Target.Revolve(Caption, Material, Carrier, RoundedLathe(
        [(0.0, 0.0), (Radius, 0.0), (Radius, Height), (0.0, Height)], 0.0035, Skip=(0, 3)), 24)
    for Step in range(Flutes):
        Angle = 2.0 * math.pi * Step / Flutes
        Spot = Carrier.Place((Radius * 0.96 * math.cos(Angle), Radius * 0.96 * math.sin(Angle), 0.0015))
        Target.Cylinder('%s.Flute%d' % (Caption, Step + 1), Material,
                        FrameAt(Spot, Axis), Radius * 0.14, Height - 0.003, Segments=8)
    if Stem > 0.0:
        Target.Cylinder('%s.Stem' % Caption, 'BrushedSteel',
                        FrameAt(Carrier.Place((0.0, 0.0, -Stem)), Axis), Radius * 0.30, Stem, Segments=12)


def Knurl(Target, Caption, Origin, Axis, Radius, Length, Count=28, Depth=0.0012,
          Material='AnodizedBlack', Start=0.0, Bore=0.0, Segments=0):
    """📝 A knurled grip band: the barrel plus a radial array of fine ridges. One array modifier in the document,
       so the ridge count stays a live slider rather than 28 copied bodies.

       Pass `Bore` whenever the band turns on something — a focus ring, a diopter, a lock collar. A solid disc
       dropped over a barrel is the defect this kit keeps finding; the ring has to be a ring."""
    Carrier = FrameAt(Origin, Axis)
    Target.Revolve('%s.Band' % Caption, Material, Carrier, Lathe([
        (Bore, Start), (Radius, Start), (Radius, Start + Length), (Bore, Start + Length)]),
        Segments or max(24, Count))
    Ridge = Target.Cylinder('%s.Ridge' % Caption, Material,
                            FrameAt(Carrier.Place((Radius, 0.0, Start + 0.0015)), Axis),
                            Depth * 1.5, Length - 0.003, Segments=6)
    Target.Radial(Ridge, Count, Origin, Axis)
    Target.Weld('%s.Band' % Caption, '%s.Ridge' % Caption)


def RodClamp(Target, Caption, Spot, Length, Height, Spread, Bore, Rise=0.009, Drop=0.0085,
             Width=0.030, Material='AnodizedBlack', Sides=(-1.0, 1.0), Bridge=True, Round=0.005,
             Extra=()):
    """🧩 A rod clamp with a real bore, not a block parked on top of a rod.

       Every clamp in this kit used to be a solid loft with the rod running straight through it. From outside
       that looks right, which is exactly why it survived so long: nothing shows until you cut a section. Here
       the jaw is an extruded profile with a circular inner loop, so the rod passes through a hole.

       The jaws and their strap are one machined bracket, so they are welded here rather than left to overlap
       each other at the call site. `Extra` takes the captions of whatever this bracket IS part of — the plate
       it is bolted to, or the matte box hanging off it — because a caption may belong to one weld group only
       and a bracket that carries something is the same piece of metal as the thing it carries."""
    Members = []
    for Sign in Sides:
        Side = 'Left' if Sign < 0.0 else 'Right'
        Outline = RoundCorners([(-0.5 * Width, -Drop), (0.5 * Width, -Drop),
                                (0.5 * Width, Rise), (-0.5 * Width, Rise)], Round)
        Target.Profile('%s.Jaw%s' % (Caption, Side), Material,
                       FrameAt((Spot - 0.5 * Length, Sign * Spread, Height), (1.0, 0.0, 0.0), (0.0, 1.0, 0.0)),
                       Outline, Length, Inner=CircleLoop(Bore, 20))
        Members.append('%s.Jaw%s' % (Caption, Side))
    if Bridge and len(Sides) > 1:
        #-- a strap between the two bores, stopping short of both and sitting below the rod centreline, so it
        #   joins the jaws without eating either rod or the glass above them --------------------------------
        Target.Block('%s.Bridge' % Caption, Material, FloorFrame((Spot, 0.0, Height - Drop + 0.002)),
                     Length, 2.0 * (Spread - Bore - 0.0015), max(0.004, Drop - 0.003), Round)
        Members.append('%s.Bridge' % Caption)
    Members.extend(Extra)
    if len(Members) > 1:
        Target.Weld(*Members)
    return Members


def ThumbScrew(Target, Caption, Origin, Axis=(0.0, 0.0, 1.0), Radius=0.010, Material='BrushedSteel'):
    Carrier = FrameAt(Origin, Axis)
    Target.Revolve(Caption, Material, Carrier, Lathe(
        [(0.0, 0.0), (Radius, 0.002), (Radius, 0.008), (Radius * 0.45, 0.010), (Radius * 0.45, 0.022), (0.0, 0.022)]), 18)


def GripHead(Target, Caption, Origin, Axis=(0.0, 0.0, 1.0), Radius=0.034, Material='AnodizedBlack',
             Stem=0.0, StemAxis=(0.0, 0.0, -1.0), StemRadius=0.0, Jaw=0.0, JawAxis=(1.0, 0.0, 0.0),
             JawOffset=(0.0, 0.0, 0.0), JawStart=0.010, JawLength=0.050):
    """The cast grip head of a C-stand: a knuckle disc, the hub boss and its tightening handle. `Stem` drops a
       spigot out of the knuckle along `StemAxis` — without it the head has nothing to hold on to.

       📝 `Jaw` is the radius of the rod this head grips, and it matters: a grip head with no jaw leaves the
       arm's cut end hanging in the air beside the knuckle, touching it along one tangent line. The jaw is a
       boss bored to that rod, rooted inside the knuckle and standing out past its rim, so the rod runs into
       a hole in the casting the way it does on the real thing."""
    Carrier = FrameAt(Origin, Axis)
    if Stem > 0.0:
        Target.Cylinder('%s.Stem' % Caption, 'PolishedChrome',
                        FrameAt(Origin, StemAxis), StemRadius or Radius * 0.42, Stem, Segments=18)
    Target.Revolve('%s.Knuckle' % Caption, Material, Carrier, RoundedLathe(
        [(0.0, -0.014), (Radius, -0.014), (Radius, 0.014), (0.0, 0.014)], 0.005, Skip=(0, 3)), 28)
    Target.Cylinder('%s.Boss' % Caption, Material,
                    FrameAt(Carrier.Place((0.0, 0.0, 0.014)), Axis), Radius * 0.42, 0.012, Segments=20)
    Knob(Target, '%s.Handle' % Caption, Carrier.Place((0.0, 0.0, 0.026)), 0.017, 0.013, Axis, 'AnodizedBlack', 10)
    if Jaw > 0.0:
        Lead = Normalize(JawAxis)
        Seat = tuple(Origin[Index] + JawOffset[Index] + Lead[Index] * JawStart for Index in range(3))
        Sleeve(Target, '%s.Jaw' % Caption, Seat, Lead, Jaw + 0.0005, Jaw + 0.0090, JawLength, Material, 0.0014)
    Target.Weld('%s.Knuckle' % Caption, '%s.Boss' % Caption, '%s.Stem' % Caption, '%s.Jaw' % Caption)


def Castor(Target, Caption, Origin, Radius=0.051, Width=0.030):
    """Braked cart castor: a swivel yoke, the fork and a rubber tyre on an alloy hub."""
    Target.Cylinder('%s.Swivel' % Caption, 'BrushedSteel',
                    FloorFrame((Origin[0], Origin[1], Origin[2] + 2.0 * Radius)), 0.026, 0.020, Segments=18)
    #-- a real fork: a crown and two cheeks, with the wheel turning in the gap between them --------------------
    #-- the crown clears the top of the tyre; at 1.46 R it was cutting through the wheel ------------------
    Target.Block('%s.ForkCrown' % Caption, 'AnodizedBlack',
                 FloorFrame((Origin[0], Origin[1], Origin[2] + 2.0 * Radius)), 0.052, Width + 0.030,
                 0.016, 0.008)
    for Side, Sign in (('Near', -1.0), ('Far', 1.0)):
        Target.Block('%s.Fork%s' % (Caption, Side), 'AnodizedBlack',
                     FloorFrame((Origin[0], Origin[1] + Sign * (Width * 0.5 + 0.008),
                                 Origin[2] + Radius * 0.42)), 0.044, 0.010, Radius * 1.58 + 0.004, 0.006)
    Axle = FrameAt((Origin[0], Origin[1] - Width * 0.5, Origin[2] + Radius), (0.0, 1.0, 0.0))
    #-- a tyre is a tread band round a hub, not a solid disc with the hub buried in it -------------------
    Target.Revolve('%s.Tyre' % Caption, 'GripRubber', Axle, RoundedLathe(
        [(Radius * 0.52, 0.0), (Radius, 0.0), (Radius, Width), (Radius * 0.52, Width)], 0.006,
        Skip=(0, 3)), 26)
    Target.Cylinder('%s.Hub' % Caption, 'SatinAluminium', Axle, Radius * 0.52, Width,
                    Inner=0.0058, Segments=20)
    Target.Cylinder('%s.Axle' % Caption, 'BrushedSteel',
                    FrameAt((Origin[0], Origin[1] - Width * 0.5 - 0.012, Origin[2] + Radius), (0.0, 1.0, 0.0)),
                    0.0052, Width + 0.024, Segments=12)
    Target.Weld('%s.Swivel' % Caption, '%s.ForkCrown' % Caption,
                '%s.ForkNear' % Caption, '%s.ForkFar' % Caption, '%s.Axle' % Caption)
    Target.Weld('%s.Tyre' % Caption, '%s.Hub' % Caption)                    # tread bonded to the hub


def LevellingFoot(Target, Caption, Origin, Radius=0.028):
    Target.Revolve(Caption, 'GripRubber', FloorFrame(Origin), RoundedLathe(
        [(0.0, 0.0), (Radius, 0.004), (Radius * 0.72, 0.022), (0.0, 0.022)], 0.004, Skip=(0, 3)), 20)


def RubberFoot(Target, Caption, Origin, Radius=0.021, Height=0.034, Bore=0.0):
    """Tripod leg foot: a rubber cup with a retractable spike boss. `Bore` opens the socket the leg sits in."""
    Target.Revolve(Caption, 'GripRubber', FloorFrame(Origin), RoundedLathe(
        [(Bore, 0.0), (Radius, 0.006), (Radius * 0.80, Height), (Bore, Height)], 0.005, Skip=(0, 3)), 20)


def BowlAdapter(Target, Caption, Origin, Radius=0.050, Material='AnodizedBlack', Bore=0.016):
    """📝 A 100 mm levelling bowl — the standard interface between every tripod, slider and dolly in the kit.
       Bored through, so the clamp stem passes down the hole instead of through solid metal."""
    Carrier = FloorFrame(Origin)
    Target.Revolve(Caption, Material, Carrier, Lathe([
        (Bore, 0.0), (Radius + 0.014, 0.0), (Radius + 0.014, 0.012), (Radius, 0.012),
        (Radius * 0.62, -0.020), (Bore, -0.020)]), 36)


#------------------------------------------------------------------------------------------------------------------------
#                                                      LIGHT STAND
#------------------------------------------------------------------------------------------------------------------------

def PinnedJoint(Target, Caption, Centre, Pin, Reach, Blade=0.030, Ear=0.013, Thickness=0.0045,
                HalfGap=0.0055, PinRadius=0.0038, Material='AnodizedBlack',
                PinMaterial='BrushedSteel', Ears=2, Root=0.014, Shank=0.0):
    """📝 A joint that is actually a joint: bored ears on the fixed side, a bored blade on the moving side
       sitting in the gap between them, and a pin through all three.

       This replaces the temptation to weld a leg straight into a collar. A weld says "one piece of metal",
       so the auditor stops looking — and the render shows a tube vanishing into a drum with nothing holding
       it. Nothing in this kit that folds, tilts or swings may be welded to what it moves against.

       `Pin` is the pivot direction, `Reach` the direction the moving part runs from the pivot. Returns the
       world point at the blade tip: where the leg or brace it carries should start.

       `Shank` is the radius of that member. Give it, and the blade ends in a tapered collar that carries the
       blade's section out to the tube's — without it the tube is simply butted onto the end of a flat plate
       and the step shows from every angle."""
    Carrier = FrameAt(Centre, Pin, Reach)
    Bore = CircleLoop(PinRadius + 0.0004, 14)
    Sides = (('Near', -1.0), ('Far', 1.0))[:max(0, min(2, Ears))]
    for Side, Sign in Sides:
        Start = HalfGap if Sign > 0.0 else -(HalfGap + Thickness)
        Target.Profile('%s.Ear%s' % (Caption, Side), Material, Carrier, RoundCorners(
            [(-Root, -Ear), (Ear, -Ear), (Ear, Ear), (-Root, Ear)], Ear * 0.95, Skip=(0, 3)),
            Start + Thickness, Start=Start, Inner=Bore)
    Target.Profile('%s.Blade' % Caption, Material, Carrier, RoundCorners(
        [(-Ear, -Ear), (Blade, -Ear * 0.72), (Blade, Ear * 0.72), (-Ear, Ear)], Ear * 0.95, Skip=(1, 2)),
        HalfGap - 0.0004, Start=-(HalfGap - 0.0004), Inner=Bore)
    Span = HalfGap + Thickness + 0.0022
    Target.Cylinder('%s.Pin' % Caption, PinMaterial,
                    FrameAt(Carrier.Place((0.0, 0.0, -Span)), Carrier.Direct((0.0, 0.0, 1.0))),
                    PinRadius, 2.0 * Span, Segments=14)
    for Tag, Sign in (('A', -1.0), ('B', 1.0))[:1 if Ears == 1 else 2]:
        Target.Revolve('%s.PinHead%s' % (Caption, Tag), PinMaterial,
                       FrameAt(Carrier.Place((0.0, 0.0, Sign * Span)), Carrier.Direct((0.0, 0.0, Sign))),
                       Lathe([(0.0, 0.0), (PinRadius * 1.9, 0.0), (PinRadius * 1.9, 0.0022),
                              (0.0, 0.0022)]), 14)
    Target.Weld('%s.Pin' % Caption, '%s.PinHead*' % Caption)
    Tip = Carrier.Place((Blade, 0.0, 0.0))
    if Shank > 0.0:
        Lead = Carrier.Direct((1.0, 0.0, 0.0))
        TaperCollar(Target, '%s.Shank' % Caption,
                    tuple(Tip[Axis] - Lead[Axis] * 0.006 for Axis in range(3)), Lead,
                    max(Ear * 0.78, Shank + 0.0010), Shank + 0.0008, 0.023, Material, 0.0012)
    return Tip


def ForkEars(Target, Caption, Pivot, Pin, Up, Stem, Ear=0.010, Thickness=0.0038, HalfGap=0.0042,
             Material='AnodizedBlack', Ears=2, PinRadius=0.0030, Flare=1.28):
    """📝 The fixed half of a pivot drawn as what it really is: a lollipop. A round head bored for the pin, a
       waisted stem running back `Stem` along `Up` into the member below, which the weld then fuses.

       The rectangular ear this replaces started AT the pivot, so on a round tube it stood on one chord of
       the wall at whatever angle the brace happened to leave at — the plate-stuck-on-a-pipe look. A stem
       sunk past the tube wall cannot show a seam, because by the time the plate reaches daylight it is
       already inside the casting.

       `Flare` widens the root: a cast lug is thickest where the load goes into the member and narrowest at
       the eye. Waisted the other way round it looks like a paddle pushed into a pipe."""
    Carrier = FrameAt(Pivot, Pin, Up)
    Bore = CircleLoop(PinRadius + 0.0004, 14)
    Root = Ear * Flare
    Loop = RoundCorners([(-Stem, -Root), (Ear, -Ear), (Ear, Ear), (-Stem, Root)], Ear * 0.92, Skip=(0, 3))
    for Side, Sign in (('Near', -1.0), ('Far', 1.0))[:max(1, min(2, Ears))]:
        Start = HalfGap if Sign > 0.0 else -(HalfGap + Thickness)
        Target.Profile('%s.Ear%s' % (Caption, Side), Material, Carrier, Loop, Start + Thickness,
                       Start=Start, Inner=Bore)


def BandLug(Target, Caption, Seat, Axis, Bore, Up, Lift, Pin, Material='AnodizedBlack',
            Wall=0.0036, Length=0.030, Ear=0.010, Thickness=0.0038, HalfGap=0.0042, Ears=2,
            PinRadius=0.0030, Band='SatinAluminium'):
    """📝 A pivot carried on a band clamped round a tube: the brace foot of every real stand.

       `Seat` is on the tube's centre line, `Axis` the tube's direction, `Bore` its radius, `Up` the way out
       to the pivot and `Lift` how far. Because the band is bored to the tube and square to it by
       construction, the lug cannot end up skewed however the brace runs. Returns the pivot point."""
    Along = Normalize(Axis)
    Heel = tuple(Seat[Index] - Along[Index] * Length * 0.5 for Index in range(3))
    #-- bored a shade UNDER the tube: the band is welded to it, and a clearance fit against a faceted
    #   tube leaves a half-millimetre of daylight showing between the facets at close range.
    Sleeve(Target, '%s.Band' % Caption, Heel, Along, Bore - 0.0008, Bore + Wall, Length, Band, 0.0014)
    Pivot = tuple(Seat[Index] + Up[Index] * Lift for Index in range(3))
    ForkEars(Target, Caption, Pivot, Pin, Up, Lift + Bore * 0.55, Ear, Thickness, HalfGap, Material, Ears,
             PinRadius)
    return Pivot


def SocketFoot(Target, Caption, Toe, Radius=0.017, Height=0.018, Stub=0.0045,
               Material='GripRubber', Axis=(0.0, 0.0, -1.0), Shank=0.0):
    """📝 A swivel foot at the LEG'S OWN ANGLE: ferrule, ball, and a socket in the rubber.

       The version before this dropped a VERTICAL spigot out of the end of a leg that runs at 35 degrees —
       a bare cylinder poking out of the side of the tube with a hard step where the two met. A stand foot
       swivels, which is exactly why it can be square to the floor while the leg is not: the tube ends in a
       swaged ferrule and a ball, and the ball sits in a cone in the rubber.

       `Axis` is the leg's direction, pointing toward the toe. `Shank` is the leg's radius, so the ferrule
       can be swaged over the tube rather than butted onto the end of it. Returns the hem: the point where
       that tube must stop. Run it on to the toe and it pokes out through the taper in a ring of spikes."""
    Down = Normalize(Axis)
    Ball = max(Stub * 1.55, 0.0072)
    Mouth = Ball * 1.05
    Depth = Mouth * 1.20
    Slope = math.atan2(Mouth, Depth)
    Centre = Height - Depth + (Ball + 0.0004) / math.sin(Slope)      # 0.4 mm of clearance on the seat
    Travel = (Centre - Toe[2]) / Down[2] if abs(Down[2]) > 1.0e-6 else 0.0
    Seat = (Toe[0] + Down[0] * Travel, Toe[1] + Down[1] * Travel, Centre)
    Collar = 0.022
    Start = (Toe[0] - Down[0] * Collar, Toe[1] - Down[1] * Collar, Toe[2] - Down[2] * Collar)
    Run = max(math.dist(Start, Seat) - Ball * 0.52, 0.004)
    TaperCollar(Target, '%s.Ferrule' % Caption, Start, Down,
                (Shank + 0.0014) if Shank > 0.0 else Ball * 1.10, Ball * 0.64, Run, 'SatinAluminium', 0.002)
    Hem = tuple(Start[Index] + Down[Index] * Collar * 0.42 for Index in range(3))
    Target.Revolve('%s.Ball' % Caption, 'SatinAluminium',
                   FloorFrame((Seat[0], Seat[1], Seat[2] - Ball)), Lathe(BallProfile(Ball)), 20)
    Target.Revolve('%s.Cup' % Caption, Material, FloorFrame((Seat[0], Seat[1], 0.0)), RoundedLathe(
        [(0.0, 0.0), (Radius, 0.0), (Radius * 0.88, Height), (Mouth, Height), (0.0, Height - Depth)],
        0.0028, Skip=(0, 4)), 22)
    return Hem


def LightStand(Target, Caption, Origin, Height=1.95, Legs=3, LegReach=0.46, Risers=2,
               BaseRadius=0.021, Material='AnodizedBlack', Turtle=False):
    """📝 Three-riser aluminium stand: a folding leg set, telescoping chrome risers with collar clamps and the
       16 mm spigot every head in the kit drops onto. Returns the spigot top in world coordinates."""
    Hub = (Origin[0], Origin[1], Origin[2] + 0.085)
    Collar = BaseRadius + 0.010
    Target.Cylinder('%s.Collar' % Caption, Material, FloorFrame(Hub), Collar, 0.052, Segments=22)
    #-- the sliding collar the folding braces pivot on ---------------------------------------------------
    Riser = (Origin[0], Origin[1], Hub[2] + 0.070)
    Sleeve(Target, '%s.BraceCollar' % Caption, Riser, (0.0, 0.0, 1.0),
           BaseRadius + 0.0004, Collar - 0.004, 0.030, Material)
    for Step in range(Legs):
        Angle = 2.0 * math.pi * Step / Legs + (math.pi / Legs if Turtle else 0.0)
        Outward = (math.cos(Angle), math.sin(Angle), 0.0)
        Sideways = (-math.sin(Angle), math.cos(Angle), 0.0)
        Toe = (Origin[0] + LegReach * Outward[0], Origin[1] + LegReach * Outward[1], Origin[2] + 0.030)

        #-- Leg: hinged off the base collar, not welded into it ------------------------------------------
        Pivot = (Hub[0] + (Collar + 0.018) * Outward[0], Hub[1] + (Collar + 0.018) * Outward[1],
                 Hub[2] + 0.030)
        Reach = Normalize((Toe[0] - Pivot[0], Toe[1] - Pivot[1], Toe[2] - Pivot[2]))
        Root = PinnedJoint(Target, '%s.LegHinge%d' % (Caption, Step + 1), Pivot, Sideways, Reach,
                           Blade=0.030, Ear=0.013, Material=Material, Root=0.026, Shank=0.0085)
        Hem = SocketFoot(Target, '%s.Foot%d' % (Caption, Step + 1), Toe, Axis=Reach, Shank=0.0085)
        Target.Pipe('%s.Leg%d' % (Caption, Step + 1), Material, [Root, Hem], 0.0085, 14)

        #-- Brace: bolted to the sliding collar at the top and to a lug on the leg at the bottom ---------
        #-- The seat is measured ALONG the leg from its own root. Interpolating a radius and a height
        #   separately put it 7 mm off the centre line, and the band hung under the tube with daylight
        #   showing through its bore — the offset in the review.
        Length_ = math.sqrt(sum((Hem[Index] - Root[Index]) ** 2 for Index in range(3)))
        Seat = tuple(Root[Index] + Reach[Index] * Length_ * 0.46 for Index in range(3))
        Above = Normalize(Cross(Sideways, Reach))
        if Above[2] < 0.0:
            Above = (-Above[0], -Above[1], -Above[2])
        #-- The brace foot rides a band clamped round the leg, square to it by construction. The plate that
        #   used to sit here began at the pivot and leaned at whatever angle the brace left on, which is
        #   the skewed lug in the review: a flat ear touching a round tube along one chord.
        Knee = BandLug(Target, '%s.BraceFoot%d' % (Caption, Step + 1), Seat, Reach, 0.0085, Above, 0.0255,
                       Sideways, Material, Wall=0.0036, Length=0.034, Ear=0.010)
        Upper = (Riser[0] + (Collar + 0.010) * Outward[0], Riser[1] + (Collar + 0.010) * Outward[1],
                 Riser[2] + 0.015)
        Down = Normalize((Knee[0] - Upper[0], Knee[1] - Upper[1], Knee[2] - Upper[2]))
        #-- the top fork grows out of the sliding collar the same way: stem buried in the sleeve wall ----
        ForkEars(Target, '%s.BraceTop%d' % (Caption, Step + 1), Upper, Sideways, Outward, 0.018,
                 Ear=0.010, Thickness=0.0038, HalfGap=0.0042, Material=Material)
        Head = PinnedJoint(Target, '%s.BraceTop%d' % (Caption, Step + 1), Upper, Sideways, Down,
                           Blade=0.022, Ear=0.010, Thickness=0.0038, HalfGap=0.0042, PinRadius=0.0030,
                           Material=Material, Ears=0, Shank=0.0048)
        Ankle = PinnedJoint(Target, '%s.BraceFoot%d' % (Caption, Step + 1), Knee, Sideways,
                            (-Down[0], -Down[1], -Down[2]), Blade=0.020, Ear=0.010, Thickness=0.0038,
                            HalfGap=0.0042, PinRadius=0.0030, Material=Material, Ears=0, Shank=0.0048)
        Target.Pipe('%s.Brace%d' % (Caption, Step + 1), 'BrushedSteel', [Head, Ankle], 0.0048, 8)

    Travel = Height - 0.137
    Stage = Travel / max(1, Risers)
    Base = Origin[2] + 0.137
    Top = Origin[2] + Height
    for Step in range(Risers):
        Radius = BaseRadius - 0.0035 * Step
        Lift = Base + Stage * Step
        #-- the last section ends 58 mm down, leaving the spigot standing proud of it -----------------------------
        Reach = (Top - 0.064 - Lift) if Step == Risers - 1 else (Stage + 0.060)
        #-- bored, so the next section slides inside instead of through ----------------------------------------
        Target.Cylinder('%s.Riser%d' % (Caption, Step + 1), 'BrushedSteel' if Step else Material,
                        FloorFrame((Origin[0], Origin[1], Lift)), Radius, Reach,
                        Inner=(Radius - 0.0035) if Step + 1 < Risers else 0.0081, Segments=20)
        Clamp = (Lift + Reach - 0.044) if Step == Risers - 1 else (Lift + Stage + 0.010)
        #-- bored to the riser it is clamped ONTO. Boring it to the next section up instead makes the collar
        #   smaller than the tube it sits on, and it swallows the tube. -----------------------------------------
        Sleeve(Target, '%s.Clamp%d' % (Caption, Step + 1), (Origin[0], Origin[1], Clamp), (0.0, 0.0, 1.0),
               Radius + 0.0004, Radius + 0.009, 0.030, Material)
        Knob(Target, '%s.ClampKnob%d' % (Caption, Step + 1),
             (Origin[0] + Radius + 0.009, Origin[1], Clamp + 0.015), 0.013, 0.011, (1.0, 0.0, 0.0), Material, 8)

    #-- rooted inside the top riser, ending short of the yoke saddle it drops into -------------------------
    Target.Cylinder('%s.Spigot' % Caption, 'BrushedSteel',
                    FloorFrame((Origin[0], Origin[1], Top - 0.076)), 0.008, 0.062, Segments=16)
    #-- One body per thing that moves as one. The legs and braces are NOT part of the base casting: each
    #   hangs on its own pin, which is the whole point of a folding stand.
    Target.Weld('%s.Collar' % Caption, '%s.Riser1' % Caption, '%s.LegHinge*.Ear*' % Caption)
    Target.Weld('%s.BraceCollar' % Caption, '%s.BraceTop*.Ear*' % Caption)
    for Step in range(Legs):
        Target.Weld('%s.Leg%d' % (Caption, Step + 1), '%s.LegHinge%d.Blade' % (Caption, Step + 1),
                    '%s.LegHinge%d.Shank' % (Caption, Step + 1), '%s.BraceFoot%d.Band' % (Caption, Step + 1),
                    '%s.BraceFoot%d.Ear*' % (Caption, Step + 1), '%s.Foot%d.*' % (Caption, Step + 1))
        Target.Weld('%s.Brace%d' % (Caption, Step + 1), '%s.BraceTop%d.Blade' % (Caption, Step + 1),
                    '%s.BraceTop%d.Shank' % (Caption, Step + 1), '%s.BraceFoot%d.Blade' % (Caption, Step + 1),
                    '%s.BraceFoot%d.Shank' % (Caption, Step + 1))
    return (Origin[0], Origin[1], Top)


#------------------------------------------------------------------------------------------------------------------------
#                                                     LIGHT FITTINGS
#------------------------------------------------------------------------------------------------------------------------

def Yoke(Target, Caption, Centre, Span, Drop, Material='AnodizedBlack', Thickness=0.009, Width=0.032,
         Trunnion=0.0):
    """📝 The U-bracket a lighting head tilts in: two side arms, a saddle bar, the two tilt handles and the stand
       socket underneath. `Centre` is the tilt axis; the saddle sits `Drop` below it. `Trunnion` is the radius
       of the shaft the head hangs on, so the bearing boss can be bored for it rather than swallowing it."""
    Face = Span * 0.5 + Thickness
    for Side, Sign in (('Left', -1.0), ('Right', 1.0)):
        Arm = FrameAt((Centre[0], Centre[1] + Sign * Span * 0.5, Centre[2] - Drop), (0.0, Sign, 0.0), (0.0, 0.0, 1.0))
        Target.Profile('%s.%sArm' % (Caption, Side), Material, Arm, RoundCorners(
            [(-0.012, -Width * 0.5), (Drop, -Width * 0.5), (Drop, Width * 0.5), (-0.012, Width * 0.5)], 0.010),
            Thickness)
        #-- the bearing boss the tilt handle screws into. A knob parked on a flat plate is a knob resting
        #   on a flat plate; cast metal always swells where a shaft goes through it.
        TaperCollar(Target, '%s.%sBoss' % (Caption, Side),
                    (Centre[0], Centre[1] + Sign * (Span * 0.5 - 0.004), Centre[2]), (0.0, Sign, 0.0),
                    Width * 0.52, 0.0235, Thickness + 0.013, Material, 0.0018, 24, Bore=Trunnion)
        Knob(Target, '%s.%sTilt' % (Caption, Side),
             (Centre[0], Centre[1] + Sign * (Face + 0.0098), Centre[2]), 0.022, 0.016,
             (0.0, Sign, 0.0), Material, 10)
        #-- a web down into the saddle, so the arm is cast into it rather than stood on it ---------------
        Gusset(Target, '%s.%sWeb' % (Caption, Side),
               (Centre[0] - Width * 0.5 + 0.004, Centre[1] + Sign * (Span * 0.5 + Thickness * 0.5),
                Centre[2] - Drop - Thickness * 0.5),
               (1.0, 0.0, 0.0), (0.0, 0.0, 1.0), Width - 0.008, 0.030, Thickness * 0.92, Material)
    Target.Block('%s.Saddle' % Caption, Material,
                 FloorFrame((Centre[0], Centre[1], Centre[2] - Drop - Thickness)),
                 Width, Span + 2.0 * Thickness, Thickness, 0.006)
    #-- bored 16 mm for the stand spigot: a solid boss here simply eats the spigot ------------------------
    Target.Revolve('%s.Socket' % Caption, Material,
                   FloorFrame((Centre[0], Centre[1], Centre[2] - Drop - Thickness - 0.052)),
                   Lathe([(0.0086, 0.0), (0.019, 0.0), (0.019, 0.052), (0.0086, 0.052)]), 22)
    #-- cast blend from the socket wall out onto the underside of the saddle -----------------------------
    FilletRing(Target, '%s.SocketFillet' % Caption,
               (Centre[0], Centre[1], Centre[2] - Drop - Thickness), (0.0, 0.0, -1.0), 0.019, 0.0075,
               Material, 22)
    Target.Weld('%s.LeftArm' % Caption, '%s.RightArm' % Caption, '%s.Saddle' % Caption, '%s.Socket' % Caption,
                '%s.SocketFillet' % Caption, '%s.*Boss' % Caption, '%s.*Web' % Caption)
    Knob(Target, '%s.SocketLock' % Caption, (Centre[0] + 0.019, Centre[1], Centre[2] - Drop - 0.038),
         0.012, 0.011, (1.0, 0.0, 0.0), Material, 8)


def BarnDoors(Target, Caption, Centre, Radius, Axis=(1.0, 0.0, 0.0), Material='MattPlastic',
              Leaf=0.20, Flare=0.42, Bore=None):
    """📝 Four hinged cutters on the front ring of a lighting head: two tall, two narrow, each flared out of the beam.

       `Bore` is the head's front ring, which this one slides over and pinches. Left to float in front of the
       lens the whole set has nothing holding it on."""
    Forward = FrameAt(Centre, Axis)
    RingOuter = Radius + 0.018
    Target.Cylinder('%s.Ring' % Caption, 'AnodizedBlack', Forward, RingOuter, 0.024,
                    Inner=(Radius + 0.002) if Bore is None else Bore, Segments=44)
    if Bore is not None:
        #-- the pinch screw that actually holds the set on the head, set between two leaves -------------
        Lean = (math.cos(-math.pi / 4.0), math.sin(-math.pi / 4.0))
        Seat = Forward.Place((Lean[0] * (RingOuter - 0.006), Lean[1] * (RingOuter - 0.006), 0.012))
        Out = Forward.Direct((Lean[0], Lean[1], 0.0))
        #-- the boss is cast out of the ring wall: a cone from the wall to the screw's seat, bored through
        TaperCollar(Target, '%s.ClampBoss' % Caption, Seat, Out, 0.0135, 0.0092, 0.016, 'AnodizedBlack',
                    0.0014, 16, Bore=0.0042)
        Target.Cylinder('%s.ClampEye' % Caption, 'AnodizedBlack',
                        FrameAt(Seat, Out), 0.0092, 0.019, Inner=0.0042, Segments=16)
        #-- and the screw reaches INTO that bore. Standing it off the boss leaves daylight under the head,
        #   which is the floating thumb screw in the review.
        ThumbScrew(Target, '%s.ClampScrew' % Caption,
                   Forward.Place((Lean[0] * (RingOuter + 0.0245), Lean[1] * (RingOuter + 0.0245), 0.012)),
                   Forward.Direct((-Lean[0], -Lean[1], 0.0)), 0.008)
    #  The hinge rod used to sit at 1.02 x Radius, which is INSIDE the ring it is supposed to hang off: four
    #  steel bars ran the full width of the ring face, and each leaf root was buried in the same metal. The
    #  rod now lies against the ring's outer wall with 0.6 mm of clearance, which is what a hinge does.
    RodRadius = 0.0046
    #  Far enough out that a barrel can close right round the rod without biting into the ring it swings on.
    Pivot = RingOuter + 0.0112
    Knuckle = 0.0078
    Barrel = 0.0082
    for Index in range(4):
        Angle = math.pi * 0.5 * Index
        Width = 1.00 if Index % 2 == 0 else 0.72
        Outward = (math.cos(Angle), math.sin(Angle))
        #-- leaves stay narrower than the neighbouring hinge line, so no two of them share space -------------
        HalfWidth = Pivot * 0.90 * Width
        Hinge = Forward.Place((Pivot * Outward[0], Pivot * Outward[1], 0.012))
        LeafDirection = Forward.Direct((math.sin(Flare) * Outward[0], math.sin(Flare) * Outward[1], math.cos(Flare)))
        LeafSide = Forward.Direct((-Outward[1], Outward[0], 0.0))
        Panel = Frame(Hinge, LeafDirection, LeafSide, Cross(LeafDirection, LeafSide))
        #-- the blade starts clear of the knuckles it rolls around ----------------------------------------
        Target.Profile('%s.Leaf%d' % (Caption, Index + 1), Material, Panel, RoundCorners(
            [(0.0090, -HalfWidth), (Leaf, -HalfWidth * 0.88), (Leaf, HalfWidth * 0.88), (0.0090, HalfWidth)],
            0.014), 0.0013, Start=-0.0013)
        def OnRod(Distance):
            return (Hinge[0] + LeafSide[0] * Distance, Hinge[1] + LeafSide[1] * Distance,
                    Hinge[2] + LeafSide[2] * Distance)
        Target.Cylinder('%s.Hinge%d' % (Caption, Index + 1), 'BrushedSteel',
                        FrameAt(OnRod(-HalfWidth), LeafSide), RodRadius, 2.0 * HalfWidth, Segments=12)
        Welded = ['%s.Hinge%d' % (Caption, Index + 1)]
        #-- the leaf's own barrels, rolled round the rod at the outer quarters -----------------------------
        for Sign in (-1.0, 1.0):
            Tag = 'A' if Sign < 0.0 else 'B'
            Target.Cylinder('%s.Barrel%d%s' % (Caption, Index + 1, Tag), Material,
                            FrameAt(OnRod(Sign * HalfWidth * 0.80 - 0.011), LeafSide), Barrel, 0.022,
                            Segments=14)
            Welded.append('%s.Barrel%d%s' % (Caption, Index + 1, Tag))
        Target.Weld('%s.Leaf%d' % (Caption, Index + 1), *Welded)
        #-- and the ring's knuckles between them, each on a cast neck out of the ring wall. The neck runs
        #   square to the rod from a base ON that wall: aim it anywhere else and it either lifts off the
        #   ring at the root or runs its rim into the rod it is holding.
        Radial = Forward.Direct((Outward[0], Outward[1], 0.0))
        for Sign in (-1.0, 1.0):
            Tag = 'A' if Sign < 0.0 else 'B'
            Along = Sign * HalfWidth * 0.40
            Target.Cylinder('%s.Lug%d%s' % (Caption, Index + 1, Tag), 'AnodizedBlack',
                            FrameAt(OnRod(Along - 0.010), LeafSide), Knuckle, 0.020,
                            Inner=RodRadius + 0.0004, Segments=16)
            Wall = math.sqrt(max(RingOuter * RingOuter - Along * Along, 1.0e-6)) - 0.003
            Base = Forward.Place((Outward[0] * Wall - Along * Outward[1],
                                  Outward[1] * Wall + Along * Outward[0], 0.012))
            TaperCollar(Target, '%s.Neck%d%s' % (Caption, Index + 1, Tag), Base, Radial,
                        0.0098, 0.0072, Pivot - Knuckle + 0.0024 - Wall, 'AnodizedBlack', 0.0014, 14)
    Target.Weld('%s.Ring' % Caption, '%s.Lug*' % Caption, '%s.Neck*' % Caption, '%s.ClampBoss' % Caption,
                '%s.ClampEye' % Caption)


def PowerCable(Target, Caption, Start, End, Sag=0.26, Radius=0.0062, Material='CableJacket', Steps=18):
    """A hanging mains tail — a catenary-ish droop between two points."""
    Points = []
    for Step in range(Steps + 1):
        Fraction = Step / Steps
        Droop = Sag * math.sin(math.pi * Fraction) * (0.6 + 0.4 * Fraction)
        Height = Start[2] + (End[2] - Start[2]) * Fraction - Droop
        Points.append((Start[0] + (End[0] - Start[0]) * Fraction,
                       Start[1] + (End[1] - Start[1]) * Fraction,
                       max(Height, Radius)))                                                 # rests on the floor
    Target.Pipe(Caption, Material, Points, Radius, 10)
