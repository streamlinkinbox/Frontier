"""SolidArc parametric CAD design: the "74" assault mecha from the reference image.

Everything here is transcribed from the reference artwork (reference_mech.jpg) — no
invented details.  What the image shows, in words, is what this file builds:

  * Bipedal walker, ~7.0 m to the head top (antenna tip ~8.6 m), mid-stride on rubble:
    the near (starboard) leg steps forward-down, the far (port) leg stands back-up.
  * Heavy angular torso: dark blue-gray hull, sloped nose block, chin block with two
    glowing white horizontal slots, ribbed waist swivel + a ribbed accumulator drum on
    the starboard flank.
  * Sensor head: wide faceted wedge on the front-top deck, vertical strip of three
    glowing white indicator dots on its starboard face, a stubby nose barrel on its
    starboard-front corner, a small dark dome sensor on its port top, and a thin whip
    antenna arcing up from the head top.
  * Starboard shoulder (near side in the artwork): dark boxy launcher pod with a
    lighter top rail, a small access box, a dark drum canister at its rear, and a
    rust-red hanging side plate stencilled "74".
  * Port shoulder (far side in the artwork): pale gray angular weapon box with a dark
    top rail and a large glowing pale-cyan panel on its outboard-front face; below it
    a dark ribbed rotary cannon with a concentric muzzle face.
  * Centreline-port: the heavy cannon — a thick dark barrel with two collars and a
    muzzle brake, emerging from a dark mount and pointing forward, slightly outboard
    and ~12 deg down.  A pale deflector plate hangs below the mount.
  * Big pale blue-gray flank armour plates on both sides running from the hip down
    over the thigh (the near one carries a tiny yellow sticker and a small dark panel).
  * Red-orange accents: the keel-shaped belly pan hanging between the legs, the inner
    knee plates, the inner/rear shin faces and the foot toe/heel accents.
  * Dark knee drums with concentric caps, pale hydraulic actuators behind the knees,
    pale ankle guard boxes, angular feet on rubble.

Authoring basis is SolidArc's right-handed (x = forward, y = port, z = up); the
exporter (MeshKit.WriteBinaryGltf) converts to glTF Y-up.
"""

from __future__ import annotations

import math
import sys
from pathlib import Path

_KIT = str((Path(__file__).resolve().parent.parent / 'solidarc_kit'))
if _KIT not in sys.path:
    sys.path.insert(0, _KIT)

import Assembly  # noqa: E402
import Geometry as G  # noqa: E402
import Materials as SolidMaterials  # noqa: E402
from Assembly import DomeProfile, PolygonLoop  # noqa: E402

# ---------------------------------------------------------------------------
# Mech finish palette — sampled from the reference image.  Each key drives the
# SolidArc matcap, the glTF metallic-roughness factors and the emissive terms.
# ---------------------------------------------------------------------------
MECH_FINISHES = {
    'mechHull':      {'Matcap': 'SatinPlastic',      'BaseColour': (0.245, 0.272, 0.302), 'Metallic': 0.34, 'Roughness': 0.52},
    'mechDark':      {'Matcap': 'GunmetalAnodized',  'BaseColour': (0.102, 0.114, 0.126), 'Metallic': 0.62, 'Roughness': 0.44},
    'mechPale':      {'Matcap': 'SatinPlastic',      'BaseColour': (0.610, 0.660, 0.690), 'Metallic': 0.26, 'Roughness': 0.50},
    'mechPaleLight': {'Matcap': 'Ceramic',           'BaseColour': (0.760, 0.795, 0.815), 'Metallic': 0.16, 'Roughness': 0.46},
    'mechOrange':    {'Matcap': 'RedPlastic',        'BaseColour': (0.720, 0.250, 0.115), 'Metallic': 0.16, 'Roughness': 0.54},
    'mechRust':      {'Matcap': 'CadClay',           'BaseColour': (0.470, 0.272, 0.232), 'Metallic': 0.22, 'Roughness': 0.62},
    'mechSteel':     {'Matcap': 'BrushedSteel',      'BaseColour': (0.355, 0.372, 0.396), 'Metallic': 0.90, 'Roughness': 0.38},
    'mechPiston':    {'Matcap': 'ClassAChrome',      'BaseColour': (0.720, 0.748, 0.775), 'Metallic': 1.00, 'Roughness': 0.18},
    'mechStencil':   {'Matcap': 'GlossBlackPlastic', 'BaseColour': (0.128, 0.130, 0.135), 'Metallic': 0.00, 'Roughness': 0.70},
    'mechYellow':    {'Matcap': 'SatinPlastic',      'BaseColour': (0.850, 0.780, 0.200), 'Metallic': 0.06, 'Roughness': 0.46},
    'mechBore':      {'Matcap': 'GlossBlackPlastic', 'BaseColour': (0.028, 0.030, 0.034), 'Metallic': 0.10, 'Roughness': 0.92},
    'glowWhite':     {'Matcap': 'Ceramic',           'BaseColour': (0.920, 0.930, 0.925), 'Metallic': 0.00, 'Roughness': 0.28,
                      'Emissive': (1.000, 0.975, 0.900)},
    'glowCyan':      {'Matcap': 'Ceramic',           'BaseColour': (0.720, 0.820, 0.845), 'Metallic': 0.00, 'Roughness': 0.24,
                      'Emissive': (0.720, 0.930, 1.000)},
}
SolidMaterials.StudioFinishes.update(MECH_FINISHES)


# ---------------------------------------------------------------------------
# Small authoring helpers
# ---------------------------------------------------------------------------
def _fr(origin, z_axis, x_hint):
    return G.FrameAt(tuple(float(v) for v in origin), z_axis, x_hint)


def _loop(points, radius=0.0):
    pts = [(float(u), float(v)) for u, v in points]
    # RoundCorners' arc winding is only correct for counter-clockwise input, so
    # normalise the orientation first — a clockwise input gets a long-way-around
    # arc that self-intersects the profile and tears the cap triangulation.
    if G.SignedArea(pts) < 0.0:
        pts = pts[::-1]
    if radius > 0.0:
        return G.EnsureCounterClockwise(G.RoundCorners(pts, radius))
    return G.EnsureCounterClockwise(PolygonLoop(pts))


def _rect(w, h, cx=0.0, cy=0.0, r=0.0):
    hw, hh = 0.5 * w, 0.5 * h
    corners = [(cx - hw, cy - hh), (cx + hw, cy - hh), (cx + hw, cy + hh), (cx - hw, cy + hh)]
    return _loop(corners, r)


def plate_y(part, caption, mat, y0, points, thickness, radius=0.0, toward=+1):
    """A plate whose face normal is +-Y.  `points` are world (x, z).
    `toward` = +1 extrudes from y0 toward +Y (port), -1 toward -Y (starboard)."""
    frame = G.Frame((0.0, float(y0), 0.0), (1.0, 0.0, 0.0), (0.0, 0.0, 1.0), (0.0, -1.0, 0.0))
    height = -float(thickness) if toward > 0 else float(thickness)
    return part.Profile(caption, mat, frame, _loop(points, radius), height)


def block(part, caption, mat, origin, size, round_=0.0, z_axis=(0.0, 0.0, 1.0), x_hint=(1.0, 0.0, 0.0)):
    """Axis-aligned (by frame) block CENTRED on `origin`; size = (width, depth, height)."""
    axis = G.Normalize(z_axis)
    base = G.Subtract(tuple(float(v) for v in origin), G.Scale(axis, 0.5 * float(size[2])))
    frame = _fr(base, axis, x_hint)
    return part.Block(caption, mat, frame, size[0], size[1], size[2], Round=round_)


def cyl(part, caption, mat, origin, axis, radius, length, inner=None, segments=28):
    """Cylinder from `origin` extending `length` along `axis`."""
    frame = _fr(origin, axis, (0.0, 0.0, 1.0) if abs(axis[2]) < 0.9 else (1.0, 0.0, 0.0))
    return part.Cylinder(caption, mat, frame, radius, length, Inner=inner, Segments=segments)


def cyl_between(part, caption, mat, a, b, radius, inner=None, segments=28):
    a = tuple(float(v) for v in a)
    b = tuple(float(v) for v in b)
    axis = G.Normalize(G.Subtract(b, a))
    length = G.Distance(a, b)
    return cyl(part, caption, mat, a, axis, radius, length, inner=inner, segments=segments)


# ---------------------------------------------------------------------------
# The mecha
# ---------------------------------------------------------------------------
NAME = 'Mecha_74'
TITLE = 'Assault Mecha "74" — Bipedal Walker'
DESCRIPTION = (
    'Seven-metre bipedal assault mecha transcribed from the reference artwork: faceted sensor head '
    'with three-dot light strip, whip antenna and nose barrel; dark starboard launcher pod with rust "74" '
    'side plate; pale port weapon box with glowing panel over a rotary cannon; heavy collared '
    'cannon with muzzle brake; pale flank-thigh armour; red-orange belly keel, inner knee and shin '
    'accents; drum knees, hydraulic actuators and angular feet mid-stride on rubble.'
)


def build() -> Assembly.Part:
    part = Assembly.Part(NAME, TITLE, DESCRIPTION)
    P = part.Parameter
    P('Cannon.Depress', 12.0, 0.0, 30.0, 'Heavy cannon depression in degrees')
    P('Knee.Width', 0.47, 0.30, 0.70, 'Knee drum radius in metres')
    P('Antenna.Rise', 1.75, 0.80, 2.60, 'Antenna rise above the head in metres')

    # =====================================================================
    # RIGHT LEG (starboard, near side in the artwork) — stepping forward-down
    # onto the lower rubble slab
    # =====================================================================
    R_HIP = (0.22, -0.98, 4.30)
    R_KNEE = (0.92, -1.04, 2.72)
    R_ANKLE = (1.34, -1.06, 0.62)

    # -- hip drum (axle along -Y) with concentric outboard cap ----------------
    cyl(part, 'LegR.HipDrum', 'mechDark', (0.22, -0.68, 4.30), (0, -1, 0), 0.42, 0.60)
    cyl(part, 'LegR.HipRing', 'mechDark', (0.22, -1.22, 4.30), (0, -1, 0), 0.36, 0.06)
    cyl(part, 'LegR.HipCap', 'mechSteel', (0.22, -1.27, 4.30), (0, -1, 0), 0.29, 0.07)

    # -- thigh core -----------------------------------------------------------
    thigh_axis = G.Normalize(G.Subtract(R_KNEE, R_HIP))
    cyl_between(part, 'LegR.ThighCore', 'mechDark', R_HIP, R_KNEE, 0.30)
    block(part, 'LegR.ThighBeam', 'mechDark', (0.52, -1.02, 3.62), (0.58, 0.56, 1.32), 0.06,
          z_axis=thigh_axis, x_hint=(0, -1, 0))

    # -- the big pale flank-thigh armour plate (image: pale curved panel with
    #    chamfered top, yellow sticker low, small dark panel mid) -------------
    plate_y(part, 'LegR.ThighPlate', 'mechPale', -1.24, [
        (-0.24, 4.46), (0.26, 4.62), (0.52, 4.24), (0.68, 3.62),
        (1.12, 3.02), (1.22, 2.82), (0.60, 2.72), (0.24, 3.18), (-0.10, 3.86),
    ], 0.32, radius=0.10, toward=-1)
    # yellow sticker + dark service panel on the plate face
    block(part, 'LegR.ThighSticker', 'mechYellow', (0.35, -1.575, 3.42), (0.15, 0.022, 0.19), 0.012)
    block(part, 'LegR.ThighPanel', 'mechDark', (0.78, -1.575, 4.22), (0.30, 0.022, 0.24), 0.02)

    # -- knee drum + concentric caps -----------------------------------------
    cyl(part, 'LegR.KneeDrum', 'mechDark', (0.92, -0.86, 2.72), (0, -1, 0), 0.47, 0.62)
    cyl(part, 'LegR.KneeRing', 'mechDark', (0.92, -1.22, 2.72), (0, -1, 0), 0.40, 0.06)
    cyl(part, 'LegR.KneeCap', 'mechSteel', (0.92, -1.28, 2.72), (0, -1, 0), 0.335, 0.07)
    cyl(part, 'LegR.KneeBolt', 'mechDark', (0.92, -1.345, 2.72), (0, -1, 0), 0.12, 0.035)

    # -- warm inner knee plate (red-orange, below/behind the drum) ------------
    block(part, 'LegR.KneeWarm', 'mechOrange', (0.62, -1.10, 2.42), (0.52, 0.66, 0.30), 0.05,
          z_axis=(0.55, 0.0, -0.835), x_hint=(0, -1, 0))

    # -- hydraulic actuator behind the knee (pale body + chrome rod) ----------
    cyl_between(part, 'LegR.ActBody', 'mechPale', (0.42, -1.26, 3.30), (0.36, -1.26, 2.86), 0.10)
    cyl_between(part, 'LegR.ActRod', 'mechPiston', (0.365, -1.26, 2.92), (0.28, -1.26, 2.38), 0.055)
    cyl_between(part, 'LegR.ActPin', 'mechDark', (0.27, -1.10, 2.34), (0.27, -1.42, 2.34), 0.09)

    # -- shin -----------------------------------------------------------------
    shin_axis = G.Normalize(G.Subtract(R_ANKLE, R_KNEE))
    cyl_between(part, 'LegR.ShinCore', 'mechHull', R_KNEE, R_ANKLE, 0.27)
    block(part, 'LegR.ShinBeam', 'mechHull', (1.10, -1.05, 1.72), (0.52, 0.52, 1.70), 0.06,
          z_axis=shin_axis, x_hint=(0, -1, 0))
    # outboard shin plate
    plate_y(part, 'LegR.ShinPlate', 'mechHull', -1.16, [
        (1.02, 2.62), (1.46, 2.52), (1.80, 0.92), (1.36, 0.72), (1.10, 1.30),
    ], 0.22, radius=0.07, toward=-1)
    # warm red-orange inner/rear shin face (image: orange glow along the shin's rear edge)
    block(part, 'LegR.ShinWarm', 'mechOrange', (0.86, -1.14, 1.72), (0.42, 0.42, 1.42), 0.05,
          z_axis=shin_axis, x_hint=(-0.85, -0.5, -0.15))
    # pale side piston on the shin
    cyl_between(part, 'LegR.ShinPiston', 'mechPale', (1.30, -1.28, 2.10), (1.52, -1.28, 1.02), 0.075)
    cyl_between(part, 'LegR.ShinPistonRod', 'mechPiston', (1.50, -1.28, 1.18), (1.58, -1.28, 0.72), 0.045)

    # -- ankle + foot on the low slab ----------------------------------------
    cyl(part, 'LegR.AnkleDrum', 'mechDark', (1.34, -0.82, 0.62), (0, -1, 0), 0.27, 0.52)
    cyl(part, 'LegR.AnkleCap', 'mechSteel', (1.34, -1.10, 0.62), (0, -1, 0), 0.185, 0.05)
    block(part, 'LegR.AnkleGuard', 'mechPale', (1.28, -1.30, 0.74), (0.50, 0.10, 0.56), 0.05,
          z_axis=(0.25, 0.0, -0.97), x_hint=(0, -1, 0))
    block(part, 'LegR.Foot', 'mechDark', (1.56, -1.06, 0.22), (1.06, 0.74, 0.42), 0.05,
          z_axis=(0, 0, 1), x_hint=(1, -0.12, 0))
    block(part, 'LegR.FootToe', 'mechPale', (1.98, -1.10, 0.42), (0.52, 0.64, 0.11), 0.03,
          z_axis=(0, 0, 1), x_hint=(1, -0.12, 0))
    block(part, 'LegR.FootToeWarm', 'mechOrange', (2.06, -1.10, 0.12), (0.20, 0.68, 0.16), 0.03,
          z_axis=(0, 0, 1), x_hint=(1, -0.12, 0))
    block(part, 'LegR.FootHeelWarm', 'mechOrange', (1.10, -1.04, 0.12), (0.22, 0.62, 0.16), 0.03,
          z_axis=(0, 0, 1), x_hint=(1, -0.12, 0))

    # =====================================================================
    # LEFT LEG (port, far side in the artwork) — standing back-up on the
    # higher rubble slab
    # =====================================================================
    L_HIP = (-0.12, 1.00, 4.12)
    L_KNEE = (-0.40, 1.08, 2.74)
    L_ANKLE = (-0.12, 1.10, 1.02)

    cyl(part, 'LegL.HipDrum', 'mechDark', (-0.12, 0.70, 4.12), (0, 1, 0), 0.42, 0.60)
    cyl(part, 'LegL.HipRing', 'mechDark', (-0.12, 1.24, 4.12), (0, 1, 0), 0.36, 0.06)
    cyl(part, 'LegL.HipCap', 'mechSteel', (-0.12, 1.29, 4.12), (0, 1, 0), 0.29, 0.07)

    thigh_axis_l = G.Normalize(G.Subtract(L_KNEE, L_HIP))
    cyl_between(part, 'LegL.ThighCore', 'mechDark', L_HIP, L_KNEE, 0.30)
    block(part, 'LegL.ThighBeam', 'mechDark', (-0.26, 1.04, 3.46), (0.56, 0.56, 1.22), 0.06,
          z_axis=thigh_axis_l, x_hint=(0, 1, 0))

    # big pale flank-thigh plate (port, follows the rearward thigh)
    plate_y(part, 'LegL.ThighPlate', 'mechPale', 1.24, [
        (-0.52, 4.38), (0.10, 4.52), (0.32, 4.14), (0.28, 3.52),
        (0.10, 2.98), (0.02, 2.78), (-0.62, 2.72), (-0.78, 3.28), (-0.62, 3.94),
    ], 0.32, radius=0.10, toward=+1)

    # knee drum + caps + warm plate
    cyl(part, 'LegL.KneeDrum', 'mechDark', (-0.40, 0.90, 2.74), (0, 1, 0), 0.47, 0.62)
    cyl(part, 'LegL.KneeRing', 'mechDark', (-0.40, 1.26, 2.74), (0, 1, 0), 0.40, 0.06)
    cyl(part, 'LegL.KneeCap', 'mechSteel', (-0.40, 1.32, 2.74), (0, 1, 0), 0.335, 0.07)
    cyl(part, 'LegL.KneeBolt', 'mechDark', (-0.40, 1.385, 2.74), (0, 1, 0), 0.12, 0.035)
    block(part, 'LegL.KneeWarm', 'mechOrange', (-0.62, 1.12, 2.44), (0.52, 0.66, 0.30), 0.05,
          z_axis=(0.55, 0.0, -0.835), x_hint=(0, 1, 0))
    # knee guard trapezoid (image: pale angled plate above the far knee)
    plate_y(part, 'LegL.KneeGuard', 'mechPale', 1.34, [
        (-0.72, 3.30), (-0.10, 3.24), (0.02, 2.94), (-0.62, 2.86),
    ], 0.10, radius=0.04, toward=+1)

    # actuator behind the knee
    cyl_between(part, 'LegL.ActBody', 'mechPale', (-0.52, 1.28, 3.28), (-0.56, 1.28, 2.88), 0.10)
    cyl_between(part, 'LegL.ActRod', 'mechPiston', (-0.555, 1.28, 2.94), (-0.60, 1.28, 2.42), 0.055)

    # shin
    shin_axis_l = G.Normalize(G.Subtract(L_ANKLE, L_KNEE))
    cyl_between(part, 'LegL.ShinCore', 'mechHull', L_KNEE, L_ANKLE, 0.27)
    block(part, 'LegL.ShinBeam', 'mechHull', (-0.26, 1.09, 1.88), (0.50, 0.50, 1.52), 0.06,
          z_axis=shin_axis_l, x_hint=(0, 1, 0))
    plate_y(part, 'LegL.ShinPlate', 'mechHull', 1.18, [
        (-0.20, 2.64), (0.22, 2.52), (0.36, 1.16), (-0.02, 0.96), (-0.30, 1.52),
    ], 0.22, radius=0.07, toward=+1)
    block(part, 'LegL.ShinWarm', 'mechOrange', (-0.52, 1.14, 1.86), (0.42, 0.42, 1.28), 0.05,
          z_axis=shin_axis_l, x_hint=(0.85, 0.5, -0.15))
    cyl_between(part, 'LegL.ShinPiston', 'mechPale', (-0.18, 1.30, 2.16), (0.02, 1.30, 1.32), 0.075)

    # ankle + pale ankle box (image: pale guard box with dark slot) + foot on the high slab
    cyl(part, 'LegL.AnkleDrum', 'mechDark', (-0.12, 0.86, 1.02), (0, 1, 0), 0.27, 0.52)
    block(part, 'LegL.AnkleBox', 'mechPale', (-0.10, 1.26, 0.88), (0.54, 0.44, 0.68), 0.05)
    block(part, 'LegL.AnkleBoxSlot', 'mechDark', (-0.10, 1.495, 0.88), (0.26, 0.035, 0.15), 0.015)
    block(part, 'LegL.Foot', 'mechDark', (0.02, 1.12, 0.60), (1.00, 0.72, 0.42), 0.05,
          z_axis=(0, 0, 1), x_hint=(1, 0.10, 0))
    block(part, 'LegL.FootToe', 'mechPale', (0.40, 1.16, 0.80), (0.48, 0.62, 0.11), 0.03,
          z_axis=(0, 0, 1), x_hint=(1, 0.10, 0))
    block(part, 'LegL.FootToeWarm', 'mechOrange', (0.48, 1.16, 0.50), (0.20, 0.66, 0.16), 0.03,
          z_axis=(0, 0, 1), x_hint=(1, 0.10, 0))
    block(part, 'LegL.FootHeelWarm', 'mechOrange', (-0.42, 1.10, 0.50), (0.22, 0.60, 0.16), 0.03,
          z_axis=(0, 0, 1), x_hint=(1, 0.10, 0))

    # =====================================================================
    # PELVIS + RED-ORANGE BELLY KEEL
    # =====================================================================
    block(part, 'Pelvis', 'mechHull', (0.0, 0.0, 3.95), (1.28, 2.02, 0.92), 0.09)
    # keel pan (image: wide red-orange boat keel hanging between the legs) — spans port to starboard
    keel_frame = G.Frame((0.0, 0.0, 0.0), (1.0, 0.0, 0.0), (0.0, 0.0, 1.0), (0.0, -1.0, 0.0))
    part.Profile('Belly.Keel', 'mechOrange', keel_frame, _loop([
        (0.80, 4.08), (0.55, 3.34), (0.12, 2.86), (-0.32, 3.00), (-0.56, 3.52), (-0.44, 4.02),
    ], 0.06), 0.80, Start=-0.80)
    # hard chine strips along the keel's lower edges
    block(part, 'Belly.ChineStbd', 'mechOrange', (0.28, -0.62, 3.22), (1.10, 0.10, 0.16), 0.03,
          z_axis=(0.85, 0.0, -0.53), x_hint=(0, -1, 0))
    block(part, 'Belly.ChinePort', 'mechOrange', (0.28, 0.62, 3.22), (1.10, 0.10, 0.16), 0.03,
          z_axis=(0.85, 0.0, -0.53), x_hint=(0, 1, 0))

    # starboard flank side box (image: pale boxy module with vent drum, slots, bolts, stencil marks)
    block(part, 'SideBox.Body', 'mechPale', (0.04, -1.16, 4.28), (1.20, 0.54, 1.42), 0.06)
    cyl(part, 'SideBox.Vent', 'mechDark', (0.30, -1.42, 4.80), (0, -1, 0), 0.165, 0.12)
    cyl(part, 'SideBox.VentRing', 'mechSteel', (0.30, -1.51, 4.80), (0, -1, 0), 0.115, 0.04)
    block(part, 'SideBox.SlotA', 'mechDark', (0.10, -1.445, 4.22), (0.34, 0.035, 0.17), 0.015)
    block(part, 'SideBox.SlotB', 'mechDark', (0.10, -1.445, 4.02), (0.34, 0.035, 0.17), 0.015)
    for i, bz in enumerate((3.86, 4.06, 4.26, 4.46)):
        cyl(part, f'SideBox.Bolt{i}', 'mechSteel', (0.52, -1.44, bz), (0, -1, 0), 0.038, 0.04)
    for i in range(3):
        block(part, f'SideBox.Mark{i}', 'mechStencil', (0.47, -1.448, 3.80 - i * 0.048), (0.15, 0.02, 0.026))

    # port hip skirt (image: pale angular plate with bolt dots at the far hip)
    plate_y(part, 'HipSkirtL', 'mechPale', 1.30, [
        (0.42, 4.02), (0.48, 3.16), (-0.28, 3.08), (-0.52, 3.92), (-0.44, 4.06),
    ], 0.09, radius=0.05, toward=+1)
    for i, bz in enumerate((3.86, 3.62, 3.38)):
        cyl(part, f'HipSkirtL.Bolt{i}', 'mechSteel', (0.20, 1.40, bz), (0, 1, 0), 0.042, 0.04)

    # =====================================================================
    # WAIST SWIVEL (ribbed) + STARBOARD ACCUMULATOR DRUM
    # =====================================================================
    cyl(part, 'Waist.Core', 'mechDark', (0.0, 0.0, 4.42), (0, 0, 1), 0.42, 0.88)
    for i, wz in enumerate((4.52, 4.78, 5.04)):
        cyl(part, f'Waist.Rib{i}', 'mechDark', (0.0, 0.0, wz), (0, 0, 1), 0.50, 0.13)
    cyl(part, 'Waist.StbdDrum', 'mechDark', (-0.10, -1.06, 4.72), (0, 0, 1), 0.22, 0.58)
    for i, wz in enumerate((4.78, 4.98, 5.18)):
        cyl(part, f'Waist.StbdRib{i}', 'mechDark', (-0.10, -1.06, wz), (0, 0, 1), 0.255, 0.10)

    # =====================================================================
    # TORSO HULL + NOSE BLOCK + CHIN BLOCK
    # =====================================================================
    block(part, 'Torso.Hull', 'mechHull', (0.08, 0.0, 5.60), (1.80, 2.30, 1.28), 0.10)
    block(part, 'Torso.Deck', 'mechHull', (0.02, 0.0, 6.30), (1.66, 2.16, 0.18), 0.06)
    # sloped narrowing nose block under the head
    nose_frame = _fr((0.98, 0.0, 0.0), (1, 0, 0), (0, 1, 0))
    part.Loft('Torso.Nose', 'mechHull', nose_frame, [
        (_rect(2.10, 1.20, 0.0, 5.55, 0.08), 0.0),
        (_rect(1.72, 0.92, 0.0, 5.42, 0.08), 0.44),
    ])
    # chin block carrying the two glowing white slots
    block(part, 'Torso.Chin', 'mechHull', (1.30, 0.06, 5.02), (0.55, 1.55, 0.85), 0.05)
    block(part, 'Torso.ChinSlotA', 'glowWhite', (1.585, 0.16, 5.04), (0.05, 0.36, 0.11), 0.015)
    block(part, 'Torso.ChinSlotB', 'glowWhite', (1.585, -0.20, 4.87), (0.05, 0.36, 0.11), 0.015)

    # =====================================================================
    # SENSOR HEAD — faceted wedge, light strip, nose barrel, dome, antenna
    # =====================================================================
    head_frame = _fr((0.34, 0.0, 0.0), (1, 0, 0), (0, 1, 0))
    part.Loft('Head.Main', 'mechHull', head_frame, [
        (_rect(1.50, 1.00, -0.08, 6.30, 0.08), 0.0),
        (_rect(1.58, 0.92, -0.10, 6.28, 0.08), 0.68),
        (_rect(1.22, 0.62, -0.12, 6.18, 0.08), 1.36),
    ])
    block(part, 'Head.Ridge', 'mechHull', (0.92, -0.10, 6.84), (1.06, 1.20, 0.14), 0.04)
    # three glowing indicator dots on the starboard face
    for i, hz in enumerate((6.66, 6.47, 6.28)):
        d_frame = _fr((0.62, -0.845, hz), (0, -0.88, 0.42), (1, 0, 0))
        part.Block(f'Head.Dot{i}', 'glowWhite', d_frame, 0.13, 0.13, 0.055, Round=0.015)
    # stubby nose barrel on the starboard-front corner
    cyl_between(part, 'Head.NoseGun', 'mechDark', (1.05, -0.55, 6.12), (1.62, -0.92, 5.98), 0.085)
    cyl_between(part, 'Head.NoseMuzzle', 'mechDark', (1.58, -0.89, 5.99), (1.72, -0.98, 5.955), 0.112)
    cyl_between(part, 'Head.NoseBore', 'mechBore', (1.70, -0.968, 5.96), (1.755, -1.002, 5.946), 0.052)
    # small dark dome sensor on the port top
    dome_frame = G.FloorFrame((0.86, 0.42, 6.85))
    part.Revolve('Head.Dome', 'mechDark', dome_frame, DomeProfile(0.17), Segments=20)
    # whip antenna arcing up from the head top
    part.Pipe('Head.Antenna', 'mechDark', [
        (0.66, -0.42, 6.86), (0.72, -0.46, 7.45), (0.80, -0.52, 8.10), (0.86, -0.58, 8.62),
    ], 0.021, Segments=10)
    cyl(part, 'Head.AntennaBase', 'mechDark', (0.66, -0.42, 6.80), (0, 0, 1), 0.055, 0.13, segments=14)

    # =====================================================================
    # STARBOARD SHOULDER — launcher pod + rust "74" plate
    # =====================================================================
    block(part, 'ShoulderR.Yoke', 'mechDark', (-0.05, -1.02, 6.42), (0.80, 0.52, 0.72), 0.05)
    pod_frame = _fr((-1.02, 0.0, 0.0), (1, 0, 0), (0, 1, 0))
    part.Loft('PodR.Body', 'mechDark', pod_frame, [
        (_rect(0.92, 0.60, -1.46, 6.78, 0.09), 0.0),
        (_rect(0.98, 0.52, -1.46, 6.82, 0.09), 1.54),
    ])
    block(part, 'PodR.TopRail', 'mechSteel', (-0.24, -1.46, 7.10), (1.42, 0.80, 0.09), 0.03)
    block(part, 'PodR.AccessBox', 'mechDark', (-0.62, -1.62, 7.22), (0.46, 0.32, 0.18), 0.03)
    cyl(part, 'PodR.Drum', 'mechDark', (0.28, -1.70, 6.62), (1, 0, 0), 0.185, 0.48)
    cyl(part, 'PodR.DrumRing', 'mechSteel', (0.72, -1.70, 6.62), (1, 0, 0), 0.15, 0.06)
    # the rust-red hanging side plate with the "74" stencil
    plate_y(part, 'PodR.Plate74', 'mechRust', -1.82, [
        (0.34, 6.36), (0.48, 5.44), (-0.30, 5.32), (-0.50, 6.20), (-0.42, 6.42),
    ], 0.08, radius=0.05, toward=-1)
    # --- stencil digits "74", dark, proud of the plate face -----------------
    y_st = -1.905
    # "7"
    plate_y(part, 'Stencil7.Bar', 'mechStencil', y_st, [
        (-0.32, 5.985), (-0.02, 5.985), (-0.02, 5.920), (-0.32, 5.920),
    ], 0.022, toward=-1)
    plate_y(part, 'Stencil7.Diag', 'mechStencil', y_st, [
        (-0.085, 5.920), (-0.020, 5.920), (-0.205, 5.615), (-0.270, 5.615),
    ], 0.022, toward=-1)
    # "4"
    plate_y(part, 'Stencil4.Stem', 'mechStencil', y_st, [
        (0.185, 5.985), (0.255, 5.985), (0.255, 5.615), (0.185, 5.615),
    ], 0.022, toward=-1)
    plate_y(part, 'Stencil4.Bar', 'mechStencil', y_st, [
        (0.020, 5.780), (0.320, 5.780), (0.320, 5.712), (0.020, 5.712),
    ], 0.022, toward=-1)
    plate_y(part, 'Stencil4.Diag', 'mechStencil', y_st, [
        (0.020, 5.712), (0.088, 5.712), (0.255, 5.880), (0.255, 5.948), (0.187, 5.948), (0.020, 5.780),
    ], 0.022, toward=-1)

    # =====================================================================
    # PORT SHOULDER — pale weapon box with glowing panel + rotary cannon
    # =====================================================================
    block(part, 'ShoulderL.Yoke', 'mechDark', (0.18, 1.05, 6.32), (0.92, 0.58, 0.85), 0.05)
    wpn_frame = _fr((-0.12, 0.0, 0.0), (1, 0, 0), (0, 1, 0))
    part.Loft('WpnBox.Body', 'mechPaleLight', wpn_frame, [
        (_rect(0.92, 1.04, 1.40, 6.30, 0.07), 0.0),
        (_rect(0.90, 0.98, 1.40, 6.26, 0.07), 0.74),
        (_rect(0.84, 0.80, 1.40, 6.18, 0.07), 1.40),
    ])
    block(part, 'WpnBox.TopRail', 'mechDark', (0.55, 1.40, 6.88), (0.78, 0.32, 0.13), 0.03)
    # glowing pale-cyan panel on the outboard-front face, dark bezel behind
    panel_normal = G.Normalize((0.42, 0.88, -0.10))
    panel_origin = (1.02, 1.78, 6.14)
    bezel_frame = _fr(G.Add(panel_origin, G.Scale(panel_normal, -0.045)), panel_normal, (0, 0, 1))
    part.Profile('WpnBox.PanelBezel', 'mechDark', bezel_frame, _rect(0.72, 0.78, r=0.05), 0.05)
    part.Profile('WpnBox.GlowPanel', 'glowCyan', _fr(panel_origin, panel_normal, (0, 0, 1)),
                 _rect(0.58, 0.62, r=0.04), 0.055)

    # rotary cannon under the box
    block(part, 'Gatling.Mount', 'mechDark', (0.55, 1.42, 5.78), (0.55, 0.55, 0.38), 0.05)
    g_a = (0.72, 1.50, 5.62)
    g_b = (1.62, 1.68, 5.46)
    g_axis = G.Normalize(G.Subtract(g_b, g_a))
    cyl_between(part, 'Gatling.Body', 'mechDark', g_a, g_b, 0.255)
    for i, t in enumerate((0.18, 0.42, 0.66)):
        c = G.Add(g_a, G.Scale(G.Subtract(g_b, g_a), t))
        cyl(part, f'Gatling.Rib{i}', 'mechDark', c, g_axis, 0.285, 0.075)
    cyl(part, 'Gatling.Muzzle', 'mechDark', G.Add(g_a, G.Scale(G.Subtract(g_b, g_a), 0.92)), g_axis, 0.275, 0.11)
    cyl(part, 'Gatling.MuzzleFace', 'mechSteel', G.Add(g_a, G.Scale(G.Subtract(g_b, g_a), 1.02)), g_axis, 0.215, 0.05)
    cyl(part, 'Gatling.Bore', 'mechBore', G.Add(g_a, G.Scale(G.Subtract(g_b, g_a), 1.055)), g_axis, 0.185, 0.03)
    # barrel stubs around the muzzle face (concentric pattern in the reference)
    stub_base = G.Add(g_a, G.Scale(G.Subtract(g_b, g_a), 1.02))
    perp1 = G.Normalize(G.Cross(g_axis, (0, 0, 1)))
    perp2 = G.Normalize(G.Cross(g_axis, perp1))
    for i in range(6):
        ang = 2.0 * math.pi * i / 6.0
        off = G.Add(G.Scale(perp1, 0.125 * math.cos(ang)), G.Scale(perp2, 0.125 * math.sin(ang)))
        cyl(part, f'Gatling.Stub{i}', 'mechBore', G.Add(stub_base, off), g_axis, 0.042, 0.16, segments=12)

    # =====================================================================
    # HEAVY CANNON — mount, collared barrel, muzzle brake, deflector plate
    # =====================================================================
    block(part, 'Cannon.Mount', 'mechDark', (0.70, 1.02, 5.10), (0.85, 0.70, 0.68), 0.06)
    c_a = (0.88, 1.06, 5.00)
    c_b = (2.82, 1.34, 4.62)
    c_axis = G.Normalize(G.Subtract(c_b, c_a))
    c_len = G.Distance(c_a, c_b)
    cyl(part, 'Cannon.Barrel', 'mechDark', c_a, c_axis, 0.265, 0.975 * c_len)
    cyl(part, 'Cannon.Collar1', 'mechSteel', G.Add(c_a, G.Scale(G.Subtract(c_b, c_a), 0.30)), c_axis, 0.315, 0.12)
    cyl(part, 'Cannon.Collar2', 'mechSteel', G.Add(c_a, G.Scale(G.Subtract(c_b, c_a), 0.70)), c_axis, 0.305, 0.10)
    brake_a = G.Add(c_a, G.Scale(G.Subtract(c_b, c_a), 0.90))
    cyl(part, 'Cannon.Brake', 'mechDark', brake_a, c_axis, 0.345, 0.42)
    cyl(part, 'Cannon.BrakeRing1', 'mechSteel', G.Add(brake_a, G.Scale(c_axis, 0.10)), c_axis, 0.375, 0.05)
    cyl(part, 'Cannon.BrakeRing2', 'mechSteel', G.Add(brake_a, G.Scale(c_axis, 0.33)), c_axis, 0.375, 0.05)
    cyl(part, 'Cannon.MuzzleRing', 'mechSteel', G.Add(brake_a, G.Scale(c_axis, 0.42)), c_axis, 0.30, 0.05)
    cyl(part, 'Cannon.Bore', 'mechBore', G.Add(brake_a, G.Scale(c_axis, 0.465)), c_axis, 0.155, 0.035)
    # pale deflector plate below the mount (image: pale trapezoid under the barrel root)
    defl_normal = G.Normalize((0.30, -0.72, -0.40))
    part.Profile('Cannon.Deflector', 'mechPale', _fr((1.02, 0.82, 4.48), defl_normal, (0, 0, 1)),
                 _rect(0.62, 0.50, r=0.05), 0.07)

    return part


def check_open_solids(part: Assembly.Part) -> list:
    """Every solid must be a closed, watertight surface (mirrors aero_cad.check_open_solids)."""
    import collections
    import MeshKit

    faults = []
    for rec in part.Solids:
        m = MeshKit.Mesh()
        rec.Tessellate(m)
        merge, lookup = {}, {}
        for idx, pt in enumerate(m.Positions):
            key = (round(pt[0], 6), round(pt[1], 6), round(pt[2], 6))
            merge[idx] = lookup.setdefault(key, idx)
        edges = collections.Counter()
        for a, b, c in m.Triangles:
            wa, wb, wc = merge[a], merge[b], merge[c]
            if wa == wb or wb == wc or wc == wa:
                continue
            edges[(wa, wb)] += 1
            edges[(wb, wc)] += 1
            edges[(wc, wa)] += 1
        if any(edges[(b, a)] != cnt for (a, b), cnt in edges.items()):
            faults.append(getattr(rec, 'Caption', '?'))
    return faults
