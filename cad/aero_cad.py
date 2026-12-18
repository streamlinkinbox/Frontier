"""High-precision aerospace CAD helpers built directly on SolidArc StudioKit.

Coordinate convention during authoring (matches SolidArc StudioKit):
  +X = forward (nose)
  +Y = port (left wing when facing nose)
  +Z = up (dorsal)

Conversion from SolidArc (sx, sy, sz) to Frontier Three.js (fx, fy, fz):
  fx = sy, fy = sz, fz = sx   (proper right-handed rotation, det = +1;
  Frontier +Z = forward, +Y = up, +X = port).
"""

from __future__ import annotations

import collections
import json
import math
import os
import struct
import sys
from pathlib import Path

_KIT_DIR = str((Path(__file__).resolve().parent / 'solidarc_kit'))
if _KIT_DIR not in sys.path:
    sys.path.insert(0, _KIT_DIR)

import Assembly  # noqa: E402
import Geometry as G  # noqa: E402
import Materials as SolidMaterials  # noqa: E402
import MeshKit  # noqa: E402
import Parts.Aircraft as Air  # noqa: E402
import Parts.Common as Common  # noqa: E402
import SolidArcDocument as Arc  # noqa: E402
import ValidateSolidArc  # noqa: E402

# ---------------------------------------------------------------------------
# Semantic Frontier flat-PBR finish table (registered into SolidArc Materials)
# Every Matcap entry is a valid built-in SolidArc Parametric Sketcher matcap.
# At runtime in Three.js, each GLB material name is mapped dynamically onto
# the active 5-biome AircraftPalette (or fixed MaterialKey).
# ---------------------------------------------------------------------------
FRONTIER_FINISHES = {
    'skinA':       {'Matcap': 'SatinPlastic',      'BaseColour': (0.86, 0.85, 0.82), 'Metallic': 0.14, 'Roughness': 0.48},
    'skinB':       {'Matcap': 'SatinPlastic',      'BaseColour': (0.75, 0.72, 0.64), 'Metallic': 0.10, 'Roughness': 0.68},
    'panel':       {'Matcap': 'SatinPlastic',      'BaseColour': (0.80, 0.78, 0.74), 'Metallic': 0.18, 'Roughness': 0.56},
    'belly':       {'Matcap': 'SatinAluminium',    'BaseColour': (0.71, 0.74, 0.76), 'Metallic': 0.76, 'Roughness': 0.36},
    'dull':        {'Matcap': 'BrushedSteel',      'BaseColour': (0.52, 0.55, 0.56), 'Metallic': 0.56, 'Roughness': 0.62},
    'polished':    {'Matcap': 'ClassAChrome',      'BaseColour': (0.82, 0.84, 0.86), 'Metallic': 0.90, 'Roughness': 0.18},
    'seam':        {'Matcap': 'Gunmetal',          'BaseColour': (0.35, 0.36, 0.38), 'Metallic': 0.34, 'Roughness': 0.80},
    'stripe':      {'Matcap': 'BluePaint',         'BaseColour': (0.17, 0.41, 0.43), 'Metallic': 0.16, 'Roughness': 0.54},
    'rib':         {'Matcap': 'CadClay',           'BaseColour': (0.49, 0.54, 0.32), 'Metallic': 0.32, 'Roughness': 0.68},
    'interior':    {'Matcap': 'GunmetalAnodized',  'BaseColour': (0.23, 0.25, 0.27), 'Metallic': 0.42, 'Roughness': 0.78},
    'glass':       {'Matcap': 'GlossBlackPlastic', 'BaseColour': (0.04, 0.08, 0.11), 'Metallic': 0.22, 'Roughness': 0.22},
    'glass_gold':  {'Matcap': 'TurnedBrass',       'BaseColour': (0.43, 0.35, 0.16), 'Metallic': 0.62, 'Roughness': 0.16},
    'cockpitTint': {'Matcap': 'SteelBlue',         'BaseColour': (0.11, 0.24, 0.33), 'Metallic': 0.28, 'Roughness': 0.05},
    'mfdCyan':     {'Matcap': 'BluePaint',         'BaseColour': (0.11, 0.43, 0.52), 'Metallic': 0.10, 'Roughness': 0.18},
    'mfdAmber':    {'Matcap': 'TurnedBrass',       'BaseColour': (0.62, 0.42, 0.12), 'Metallic': 0.10, 'Roughness': 0.22},
    'seatGrey':    {'Matcap': 'VelvetSuede',       'BaseColour': (0.27, 0.29, 0.32), 'Metallic': 0.02, 'Roughness': 0.88},
    'radomeCore':  {'Matcap': 'CadClay',           'BaseColour': (0.56, 0.49, 0.35), 'Metallic': 0.04, 'Roughness': 0.88},
    'dash':        {'Matcap': 'GlossBlackPlastic', 'BaseColour': (0.09, 0.10, 0.11), 'Metallic': 0.14, 'Roughness': 0.90},
    'prop':        {'Matcap': 'GlossBlackPlastic', 'BaseColour': (0.13, 0.14, 0.15), 'Metallic': 0.34, 'Roughness': 0.46},
    'propTip':     {'Matcap': 'SatinPlastic',      'BaseColour': (0.85, 0.69, 0.15), 'Metallic': 0.12, 'Roughness': 0.48},
    'tire':        {'Matcap': 'VulcanRubber',      'BaseColour': (0.08, 0.08, 0.09), 'Metallic': 0.00, 'Roughness': 0.92},
    'wood':        {'Matcap': 'CadClay',           'BaseColour': (0.56, 0.38, 0.21), 'Metallic': 0.00, 'Roughness': 0.78},
    'mahogany':    {'Matcap': 'CadClay',           'BaseColour': (0.43, 0.22, 0.11), 'Metallic': 0.04, 'Roughness': 0.34},
    'linen':       {'Matcap': 'WovenFabric',       'BaseColour': (0.80, 0.73, 0.56), 'Metallic': 0.00, 'Roughness': 0.90},
    'linenDark':   {'Matcap': 'WovenFabric',       'BaseColour': (0.56, 0.48, 0.33), 'Metallic': 0.00, 'Roughness': 0.94},
    'leather':     {'Matcap': 'VelvetSuede',       'BaseColour': (0.29, 0.17, 0.09), 'Metallic': 0.00, 'Roughness': 0.74},
    'copper':      {'Matcap': 'Copper',            'BaseColour': (0.62, 0.42, 0.23), 'Metallic': 0.82, 'Roughness': 0.36},
    'brass':       {'Matcap': 'TurnedBrass',       'BaseColour': (0.78, 0.62, 0.28), 'Metallic': 0.86, 'Roughness': 0.30},
    'gunmetal':    {'Matcap': 'Gunmetal',          'BaseColour': (0.15, 0.16, 0.18), 'Metallic': 0.78, 'Roughness': 0.40},
    'titanium':    {'Matcap': 'Grade5Titanium',    'BaseColour': (0.41, 0.40, 0.39), 'Metallic': 0.82, 'Roughness': 0.34},
    'exhaust':     {'Matcap': 'Gunmetal',          'BaseColour': (0.30, 0.26, 0.24), 'Metallic': 0.72, 'Roughness': 0.42},
    'ram':         {'Matcap': 'SteelBlue',         'BaseColour': (0.49, 0.53, 0.55), 'Metallic': 0.28, 'Roughness': 0.50},
    'stealthDark': {'Matcap': 'GunmetalAnodized',  'BaseColour': (0.22, 0.25, 0.27), 'Metallic': 0.38, 'Roughness': 0.64},
    'deice':       {'Matcap': 'Rubber',            'BaseColour': (0.14, 0.15, 0.16), 'Metallic': 0.06, 'Roughness': 0.74},
    'rubberSeal':  {'Matcap': 'Rubber',            'BaseColour': (0.11, 0.11, 0.13), 'Metallic': 0.04, 'Roughness': 0.88},
    'scorch':      {'Matcap': 'GlossBlackPlastic', 'BaseColour': (0.11, 0.10, 0.10), 'Metallic': 0.04, 'Roughness': 0.96},
    'void':        {'Matcap': 'GlossBlackPlastic', 'BaseColour': (0.02, 0.02, 0.03), 'Metallic': 0.00, 'Roughness': 0.98},
    'white':       {'Matcap': 'Ceramic',           'BaseColour': (0.86, 0.85, 0.82), 'Metallic': 0.10, 'Roughness': 0.48},
    'black':       {'Matcap': 'GlossBlackPlastic', 'BaseColour': (0.13, 0.14, 0.15), 'Metallic': 0.20, 'Roughness': 0.52},
    'olive':       {'Matcap': 'CadClay',           'BaseColour': (0.43, 0.45, 0.26), 'Metallic': 0.14, 'Roughness': 0.76},
    'oliveDark':   {'Matcap': 'CadClay',           'BaseColour': (0.28, 0.30, 0.17), 'Metallic': 0.12, 'Roughness': 0.82},
    'ochre':       {'Matcap': 'CadClay',           'BaseColour': (0.70, 0.48, 0.26), 'Metallic': 0.10, 'Roughness': 0.78},
    'yellow':      {'Matcap': 'SatinPlastic',      'BaseColour': (0.85, 0.69, 0.15), 'Metallic': 0.12, 'Roughness': 0.48},
    'roundelRed':  {'Matcap': 'RedPlastic',        'BaseColour': (0.66, 0.16, 0.15), 'Metallic': 0.06, 'Roughness': 0.68},
    'roundelBlue': {'Matcap': 'BluePaint',         'BaseColour': (0.14, 0.23, 0.42), 'Metallic': 0.06, 'Roughness': 0.68},
    'beaconRed':   {'Matcap': 'RedPlastic',        'BaseColour': (0.80, 0.14, 0.12), 'Metallic': 0.12, 'Roughness': 0.18},
    'lightLens':   {'Matcap': 'Ceramic',           'BaseColour': (0.95, 0.93, 0.89), 'Metallic': 0.45, 'Roughness': 0.14},
    'radomeTan':   {'Matcap': 'CadClay',           'BaseColour': (0.61, 0.55, 0.41), 'Metallic': 0.06, 'Roughness': 0.78},
    'aluBare':     {'Matcap': 'SatinAluminium',    'BaseColour': (0.71, 0.74, 0.76), 'Metallic': 0.76, 'Roughness': 0.36},
}

SolidMaterials.StudioFinishes.update(FRONTIER_FINISHES)


def clamp(v: float, lo: float, hi: float) -> float:
    return lo if v < lo else (hi if v > hi else v)


def lerp(a: float, b: float, t: float) -> float:
    return a + (b - a) * t


def smoothstep(e0: float, e1: float, x: float) -> float:
    t = clamp((x - e0) / max(e1 - e0, 1e-12), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)



def ccw_lathe(pts):
    """Return a guaranteed counter-clockwise (r, h) revolve loop (outward normals in SolidArc)."""
    if pts and isinstance(pts[0], (tuple, list)) and len(pts[0]) != 2:
        return G.EnsureCounterClockwise(pts)
    clean = []
    for r, h in pts:
        rr = 0.0 if r < 1e-6 else float(r)
        hh = float(h)
        if not clean or math.hypot(rr - clean[-1][0], hh - clean[-1][1]) > 1e-6:
            clean.append((rr, hh))
    if len(clean) > 1 and math.hypot(clean[0][0] - clean[-1][0], clean[0][1] - clean[-1][1]) < 1e-6:
        clean.pop()
    return G.EnsureCounterClockwise(Common.Lathe(clean))


def from_frontier(fx: float, fy: float, fz: float) -> tuple[float, float, float]:
    """Frontier (x=port, y=up, z=fwd) -> SolidArc (x=fwd, y=port, z=up)."""
    return (fz, fx, fy)


def to_frontier(sx: float, sy: float, sz: float) -> tuple[float, float, float]:
    """SolidArc (x=fwd, y=port, z=up) -> Frontier (x=port, y=up, z=fwd)."""
    return (sy, sz, sx)


def rotate_vec_axis(v, axis, angle_rad):
    """Rodrigues rotation of vector `v` around unit `axis` by `angle_rad`."""
    k = G.Normalize(axis)
    c = math.cos(angle_rad)
    s = math.sin(angle_rad)
    dot = G.Dot(k, v)
    cr = G.Cross(k, v)
    return (
        v[0] * c + cr[0] * s + k[0] * dot * (1.0 - c),
        v[1] * c + cr[1] * s + k[1] * dot * (1.0 - c),
        v[2] * c + cr[2] * s + k[2] * dot * (1.0 - c),
    )


def rotate_frame_axis(frame: G.Frame, pivot, axis, angle_rad) -> G.Frame:
    rel = G.Subtract(frame.Origin, pivot)
    n_orig = G.Add(pivot, rotate_vec_axis(rel, axis, angle_rad))
    nx = rotate_vec_axis(frame.XAxis, axis, angle_rad)
    nz = rotate_vec_axis(frame.ZAxis, axis, angle_rad)
    return G.FrameAt(n_orig, nz, nx)


def euler_yxz_frame_frontier(origin_sa, rx=0.0, ry=0.0, rz=0.0) -> G.Frame:
    """Build a SolidArc Frame matching Three.js pushTransform(pos, [rx, ry, rz]) (YXZ order).
    Local +Z in the resulting SolidArc frame corresponds to Three.js local +Y (cylinder axis)."""
    cy, sy_ = math.cos(ry), math.sin(ry)
    cx, sx_ = math.cos(rx), math.sin(rx)
    cz, sz_ = math.cos(rz), math.sin(rz)
    # Three.js YXZ matrix columns (fx, fy, fz)
    m00 = cy * cz + sy_ * sx_ * sz_
    m10 = cx * sz_
    m20 = -sy_ * cz + cy * sx_ * sz_
    m01 = -cy * sz_ + sy_ * sx_ * cz
    m11 = cx * cz
    m21 = sy_ * sz_ + cy * sx_ * cz
    m02 = sy_ * cx
    m12 = -sx_
    m22 = cy * cx
    # Convert local axes to SolidArc; map local Three.js +Y -> SolidArc frame Z, +Z -> X
    z_sa = from_frontier(m01, m11, m21)
    x_sa = from_frontier(m02, m12, m22)
    return G.FrameAt(origin_sa, z_sa, x_sa)


# ---------------------------------------------------------------------------
# Tagged SolidArc Part wrapper (carries semantic runtime node group per solid
# and optional per-solid crease angle / joint deflection for GLB baking).
# ---------------------------------------------------------------------------
class TaggedPart(Assembly.Part):
    def __init__(self, name: str, title: str, description: str, summary: str = ''):
        super().__init__(name, title, description, summary)
        self.current_group = 'Body'
        self.current_crease = 42.0

    def group(self, name: str, crease: float | None = None):
        return _GroupScope(self, name, crease)

    def Add(self, Record):
        rec = super().Add(Record)
        rec.runtime_group = self.current_group
        rec.crease_angle = self.current_crease
        return rec


class _GroupScope:
    def __init__(self, part: TaggedPart, name: str, crease: float | None):
        self.part = part
        self.name = name
        self.crease = crease
        self.prev_name = None
        self.prev_crease = None

    def __enter__(self):
        self.prev_name = self.part.current_group
        self.prev_crease = self.part.current_crease
        self.part.current_group = self.name
        if self.crease is not None:
            self.part.current_crease = self.crease
        return self

    def __exit__(self, *args):
        self.part.current_group = self.prev_name
        self.part.current_crease = self.prev_crease


# ---------------------------------------------------------------------------
# Exact Fritsch-Carlson monotone cubic Hermite fuselage evaluator
# Matches src/scene/aircraftCommon.ts makeFuselageEvaluator bit-for-bit!
# ---------------------------------------------------------------------------
def _monotone_tangents(xs: list[float], ys: list[float]) -> list[float]:
    n = len(xs)
    m = [0.0] * n
    if n < 2:
        return m
    d = [(ys[i + 1] - ys[i]) / max(1e-6, xs[i + 1] - xs[i]) for i in range(n - 1)]
    m[0] = d[0]
    m[n - 1] = d[n - 2]
    for i in range(1, n - 1):
        if d[i - 1] * d[i] <= 0.0:
            m[i] = 0.0
        else:
            h0 = xs[i] - xs[i - 1]
            h1 = xs[i + 1] - xs[i]
            m[i] = (3.0 * (h0 + h1)) / ((2.0 * h1 + h0) / d[i - 1] + (h1 + 2.0 * h0) / d[i])
    for i in range(n - 1):
        if abs(d[i]) < 1e-8:
            m[i] = 0.0
            m[i + 1] = 0.0
        else:
            a = m[i] / d[i]
            b = m[i + 1] / d[i]
            s = a * a + b * b
            if s > 9.0:
                tau = 3.0 / math.sqrt(s)
                m[i] = tau * a * d[i]
                m[i + 1] = tau * b * d[i]
    return m


def _eval_hermite(xs: list[float], ys: list[float], ms: list[float], x: float) -> float:
    n = len(xs)
    if x <= xs[0]:
        return ys[0]
    if x >= xs[n - 1]:
        return ys[n - 1]
    i = 0
    while i < n - 2 and x > xs[i + 1]:
        i += 1
    h = max(1e-6, xs[i + 1] - xs[i])
    t = (x - xs[i]) / h
    t2 = t * t
    t3 = t2 * t
    return (
        (2.0 * t3 - 3.0 * t2 + 1.0) * ys[i]
        + (t3 - 2.0 * t2 + t) * h * ms[i]
        + (-2.0 * t3 + 3.0 * t2) * ys[i + 1]
        + (t3 - t2) * h * ms[i + 1]
    )


class FuselageEval:
    """Exact mirror of aircraftCommon.ts makeFuselageEvaluator, returning SolidArc coords."""

    def __init__(self, stations: list[dict]):
        self.stations = stations
        self.us = [float(s['u']) for s in stations]
        self.zs = [float(s['z']) for s in stations]
        self.cys = [float(s['cy']) for s in stations]
        self.rxs = [float(s['rx']) for s in stations]
        self.rts = [float(s['ryTop']) for s in stations]
        self.rbs = [float(s['ryBot']) for s in stations]
        self.chs = [float(s.get('chine', 0.0)) for s in stations]
        self.cvs = [float(s.get('chineV', 0.45)) for s in stations]
        self.fbs = [float(s.get('flatBot', 0.0)) for s in stations]
        self.bxs = [float(s.get('boxy', 0.0)) for s in stations]
        self.shs = [float(s.get('shoulder', 0.0)) for s in stations]

        self.mZ = _monotone_tangents(self.us, self.zs)
        self.mCy = _monotone_tangents(self.us, self.cys)
        self.mRx = _monotone_tangents(self.us, self.rxs)
        self.mRt = _monotone_tangents(self.us, self.rts)
        self.mRb = _monotone_tangents(self.us, self.rbs)
        self.mCh = _monotone_tangents(self.us, self.chs)
        self.mCv = _monotone_tangents(self.us, self.cvs)
        self.mFb = _monotone_tangents(self.us, self.fbs)
        self.mBx = _monotone_tangents(self.us, self.bxs)
        self.mSh = _monotone_tangents(self.us, self.shs)
        self.x_min = self.zs[0]
        self.x_max = self.zs[-1]

    def sample(self, u: float) -> dict:
        uc = clamp(u, self.us[0], self.us[-1])
        return {
            'u': uc,
            'z': _eval_hermite(self.us, self.zs, self.mZ, uc),
            'cy': _eval_hermite(self.us, self.cys, self.mCy, uc),
            'rx': max(0.0, _eval_hermite(self.us, self.rxs, self.mRx, uc)),
            'ryTop': max(0.0, _eval_hermite(self.us, self.rts, self.mRt, uc)),
            'ryBot': max(0.0, _eval_hermite(self.us, self.rbs, self.mRb, uc)),
            'chine': clamp(_eval_hermite(self.us, self.chs, self.mCh, uc), 0.0, 1.0),
            'chineV': clamp(_eval_hermite(self.us, self.cvs, self.mCv, uc), 0.15, 0.85),
            'flatBot': clamp(_eval_hermite(self.us, self.fbs, self.mFb, uc), 0.0, 1.0),
            'boxy': clamp(_eval_hermite(self.us, self.bxs, self.mBx, uc), 0.0, 1.0),
            'shoulder': _eval_hermite(self.us, self.shs, self.mSh, uc),
        }

    def u_at_x(self, sx: float) -> float:
        lo, hi = self.us[0], self.us[-1]
        for _ in range(28):
            mid = 0.5 * (lo + hi)
            if _eval_hermite(self.us, self.zs, self.mZ, mid) < sx:
                lo = mid
            else:
                hi = mid
        return 0.5 * (lo + hi)

    def pt_yz(self, st: dict, v: float, side: int = 1) -> tuple[float, float]:
        vc = clamp(v, 0.0, 1.0)
        ang = -math.pi * 0.5 + vc * math.pi
        sx = max(0.0, math.cos(ang))
        sy = math.sin(ang)

        bx = st['boxy']
        if bx > 0.001:
            p = lerp(1.0, 0.46, bx)
            sx = sx ** p
            sy = math.copysign(abs(sy) ** p, sy)

        sh = st['shoulder']
        if abs(sh) > 0.001:
            sx *= 1.0 + sh * math.sin(vc * math.pi) * math.sin(vc * math.pi * 2.0)

        ch = st['chine']
        if ch > 0.001:
            cv = st['chineV']
            if vc < cv:
                t = vc / cv
                dx = t ** 0.88
                dy = -1.0 + (t ** 0.72) * 1.02
            else:
                t = (vc - cv) / (1.0 - cv)
                dx = (1.0 - t) ** 0.68
                dy = 0.02 + math.sin(t * math.pi * 0.5) * 0.98
            sx = lerp(sx, dx, ch)
            sy = lerp(sy, dy, ch)

        y = st['cy'] + (sy * st['ryTop'] if sy >= 0.0 else sy * st['ryBot'])
        fb = st['flatBot']
        if fb > 0.001 and sy < -0.55:
            floor_y = st['cy'] - st['ryBot'] * (1.0 - fb * 0.28)
            if y < floor_y:
                y = lerp(y, floor_y, 0.85)
        x_abs = 0.0 if (vc <= 1e-4 or vc >= 1.0 - 1e-4) else max(0.001, sx * st['rx'])
        return (side * x_abs, y)

    def pt_sa(self, u: float, v: float, side: int = 1) -> tuple[float, float, float]:
        st = self.sample(u)
        py, pz = self.pt_yz(st, v, side)
        return (st['z'], py, pz)

    def normal_sa(self, u: float, v: float, side: int = 1) -> tuple[float, float, float]:
        du, dv = 0.003, 0.008
        u0, u1 = clamp(u - du, 0.0, 1.0), clamp(u + du, 0.0, 1.0)
        v0, v1 = clamp(v - dv, 0.0, 1.0), clamp(v + dv, 0.0, 1.0)
        tu = G.Subtract(self.pt_sa(u1, v, side), self.pt_sa(u0, v, side))
        tv = G.Subtract(self.pt_sa(u, v1, side), self.pt_sa(u, v0, side))
        n = G.Cross(tu, tv)
        if side < 0:
            n = G.Scale(n, -1.0)
        return G.Normalize(n)

    def ring_2d(self, u: float, half_steps: int = 20, scale: float = 1.0,
                extra_vs: tuple[float, ...] = ()) -> tuple[float, list[tuple[float, float]]]:
        """Closed CCW ring in (port_y, up_z) with exact vertex on keel (v=0) and crown (v=1)."""
        st = self.sample(u)
        if scale != 1.0:
            st = dict(st)
            st['rx'] *= scale
            st['ryTop'] *= scale
            st['ryBot'] *= scale
        # Ensure non-degenerate tip polygon for watertight SolidArc loft caps
        if st['rx'] < 0.006:
            st = dict(st)
            st['rx'] = max(0.006, st['rx'])
            st['ryTop'] = max(0.006, st['ryTop'])
            st['ryBot'] = max(0.006, st['ryBot'])
        vs = {i / half_steps for i in range(half_steps + 1)}
        for ev in extra_vs:
            vs.add(clamp(ev, 0.001, 0.999))
        v_list = sorted(vs)
        pts = []
        # Port side: keel (0) -> crown (1)
        for v in v_list:
            pts.append(self.pt_yz(st, v, +1))
        # Starboard side: just below crown -> just above keel
        for v in reversed(v_list[1:-1]):
            pts.append(self.pt_yz(st, v, -1))
        return st['z'], pts

    def add_loft(self, part: Assembly.Part, caption: str, mat: str,
                 u_values: list[float], half_steps: int = 20,
                 extra_vs: tuple[float, ...] = (), scale: float = 1.0,
                 crease: float | None = None):
        """Build a closed, matched-vertex SolidArc loft along +X."""
        us = sorted(u_values)
        x0, _ = self.ring_2d(us[0], half_steps, scale, extra_vs)
        sections = []
        last_x = None
        for u in us:
            x, pts = self.ring_2d(u, half_steps, scale, extra_vs)
            if last_x is not None and abs(x - last_x) < 1e-4:
                continue
            last_x = x
            sections.append((G.EnsureCounterClockwise(G.PolygonLoop(pts)), x - x0))
        frame = G.FrameAt((x0, 0.0, 0.0), (1.0, 0.0, 0.0), (0.0, 1.0, 0.0))
        if crease is not None and isinstance(part, TaggedPart):
            with part.group(part.current_group, crease):
                return part.Loft(caption, mat, frame, sections, MatchVertices=True)
        return part.Loft(caption, mat, frame, sections, MatchVertices=True)

    def add_segmented_hull(self, part: TaggedPart, prefix: str,
                           bands: list[tuple[float, float, str, int]],
                           half_steps: int = 20, extra_vs: tuple[float, ...] = (),
                           crease: float | None = None):
        """Build a multi-band painted fuselage (e.g. P-51D yellow nose + invasion stripes,
        F-22A RAM radome, Camel mahogany cheeks) with exact shared boundary rings and zero z-fighting."""
        for idx, (u0, u1, mat, n_seg) in enumerate(bands):
            us = [lerp(u0, u1, i / max(1, n_seg)) for i in range(n_seg + 1)]
            self.add_loft(part, f'{prefix}.Band{idx}', mat, us, half_steps, extra_vs, crease=crease)

    def add_surface_patch(self, part: Assembly.Part, caption: str, mat: str,
                          u0: float, u1: float, v0: float, v1: float,
                          nu: int = 16, nv: int = 10, thickness: float = 0.012,
                          sink: float = 0.004, side: int = 0):
        """Conformal closed solid shell patch (e.g. anti-glare panel, mahogany cheek, stripe, door)
        wrapped cleanly onto the exact Hermite hull via Loft along +X (zero flat-box overhang)."""
        nu = max(nu, int(round(abs(u1 - u0) * 44)))
        nv = max(nv, int(round(abs(v1 - v0) * 28)))
        lift = max(thickness, 0.010)
        us = [lerp(u0, u1, i / nu) for i in range(nu + 1)]
        x0 = self.sample(us[0])['z']
        sections = []
        for u in us:
            st = self.sample(u)
            outer, inner = [], []
            if side == 0:
                # Symmetric across crown (v=1) from stbd v0 -> crown -> port v0
                seq = [(-1, lerp(v0, v1, i / nv)) for i in range(nv)] + \
                      [(+1, lerp(v1, v0, i / nv)) for i in range(nv + 1)]
            else:
                seq = [(side, lerp(v0, v1, i / nv)) for i in range(nv + 1)]
            for sd, v in seq:
                if abs(v - 1.0) < 1e-5:
                    sd = 1
                py, pz = self.pt_yz(st, v, sd)
                n = self.normal_sa(u, v, sd)
                ny, nz = n[1], n[2]
                nl = max(1e-6, math.hypot(ny, nz))
                ny /= nl
                nz /= nl
                outer.append((py + ny * lift, pz + nz * lift))
                inner.append((py - ny * sink, pz - nz * sink))
            ring = outer + list(reversed(inner))
            sections.append((G.EnsureCounterClockwise(G.PolygonLoop(ring)), st['z'] - x0))
        frame = G.FrameAt((x0, 0.0, 0.0), (1.0, 0.0, 0.0), (0.0, 1.0, 0.0))
        return part.Loft(caption, mat, frame, sections, MatchVertices=True)


# ---------------------------------------------------------------------------
# Smooth airfoil & cleaved-wing CAD builders (with real 3D recessed spoilers!)
# ---------------------------------------------------------------------------
def _clip_y_upper_pocket(pts: list[tuple[float, float]], x0: float, x1: float,
                         depth: float, ramp: float = 0.008):
    """Carve a crisp trapezoidal 3D pocket into the upper surface of a CCW airfoil polygon
    over [x0, x1], returning (modified_polygon, (x0, y_up0), (x1, y_up1), floor_y0, floor_y1)."""
    lo0, hi0 = Air.Depth(pts, x0)
    lo1, hi1 = Air.Depth(pts, x1)
    xm = 0.5 * (x0 + x1)
    lom, him = Air.Depth(pts, xm)
    if (hi0 - lo0) < 0.02 or (hi1 - lo1) < 0.02:
        return pts, (hi0, hi1), (hi0, hi1)

    d0 = min(depth, 0.62 * (hi0 - lo0))
    d1 = min(depth, 0.62 * (hi1 - lo1))
    dm = min(depth, 0.62 * (him - lom))
    f0, f1, fm = hi0 - d0, hi1 - d1, him - dm
    xa, xb = x0 + ramp, x1 - ramp

    # Split points into upper and lower via mean line interpolation
    le_x = min(p[0] for p in pts)
    te_x = max(p[0] for p in pts)
    upper, lower = [], []
    # In Air.Aerofoil: Lower runs LE->TE, Upper runs TE->LE
    # Separate by comparing against chordwise midpoint at each x
    for p in pts:
        lo_p, hi_p = Air.Depth(pts, clamp(p[0], le_x + 1e-6, te_x - 1e-6))
        mid = 0.5 * (lo_p + hi_p)
        if p[1] >= mid:
            upper.append(p)
        else:
            lower.append(p)
    lower.sort(key=lambda p: p[0])
    upper.sort(key=lambda p: p[0], reverse=True)

    # Rebuild upper curve with exact pocket notch over [x0, x1] (sorted TE -> LE)
    new_upper = []
    inserted = False
    for p in upper:
        if p[0] > x1 + 1e-5:
            new_upper.append(p)
        elif p[0] < x0 - 1e-5:
            if not inserted:
                new_upper.extend([(x1, hi1), (xb, f1), (xm, fm), (xa, f0), (x0, hi0)])
                inserted = True
            new_upper.append(p)
    if not inserted:
        new_upper.extend([(x1, hi1), (xb, f1), (xm, fm), (xa, f0), (x0, hi0)])

    out = lower + new_upper
    tidy = []
    for p in out:
        if not tidy or math.hypot(p[0] - tidy[-1][0], p[1] - tidy[-1][1]) > 1e-6:
            tidy.append(p)
    if len(tidy) > 1 and math.hypot(tidy[0][0] - tidy[-1][0], tidy[0][1] - tidy[-1][1]) < 1e-6:
        tidy.pop()
    return tidy, (hi0, hi1), (f0, f1)


def _spoiler_panel_poly(pts: list[tuple[float, float]], x0: float, x1: float,
                        thick: float, n_top: int = 5) -> tuple[list[tuple[float, float]], float]:
    """Build the exact solid upper-airfoil wedge for one spoiler panel over [x0, x1].
    Returns (polygon, hinge_y_at_x0)."""
    top, bot = [], []
    for i in range(n_top):
        t = i / (n_top - 1)
        x = lerp(x0, x1, t)
        lo, hi = Air.Depth(pts, x)
        loc_t = min(thick * lerp(1.0, 0.72, t), 0.48 * (hi - lo))
        top.append((x, hi))
        bot.append((x, hi - max(0.014, loc_t)))
    poly = top + list(reversed(bot))
    hinge_y = top[0][1] - 0.5 * max(0.014, min(thick, 0.48 * (top[0][1] - Air.Depth(pts, x0)[0])))
    return poly, hinge_y


def frontier_wing_stations(
    root_x: float,
    span: float,
    root_chord: float,
    tip_chord: float,
    sweep_x: float,
    dihedral_z: float,
    thick_ratio: float,
    droop_z: float = 0.0,
    twist_root: float = 1.0,
    twist_tip: float = -1.5,
    n_span: int = 9,
    rounded_tip: bool = False,
    kink_frac: float | None = None,
    kink_chord: float | None = None,
    kink_sweep_x: float | None = None,
    max_frac: float = 1.0,
) -> tuple[float, list[tuple[float, float, float, float, float, float]]]:
    """Build SolidArc `Stations` = [(out, chord, thick, sweep_aft, rise_z, twist), ...]
    matching Frontier's quarter-chord convention. Returns `(le_root_x, stations)`."""
    le_root_x = root_x + 0.25 * root_chord
    fracs = [lerp(0.0, max_frac, i / max(1, n_span - 1)) for i in range(n_span)]
    if kink_frac is not None and 0.0 < kink_frac < max_frac:
        fracs = sorted(set(fracs + [kink_frac]))

    def eval_qc(f: float):
        if kink_frac is not None and kink_chord is not None and kink_sweep_x is not None:
            if f <= kink_frac:
                t = f / kink_frac
                c = lerp(root_chord, kink_chord, t)
                sx = lerp(0.0, kink_sweep_x, t)
            else:
                t = (f - kink_frac) / max(1e-6, 1.0 - kink_frac)
                c = lerp(kink_chord, tip_chord, t)
                sx = lerp(kink_sweep_x, sweep_x, t)
        else:
            c = lerp(root_chord, tip_chord, f)
            sx = sweep_x * f
        rz = dihedral_z * f + droop_z * f * f
        tw = lerp(twist_root, twist_tip, f)
        return c, sx, rz, tw

    tip_len = min(0.045, 0.28 * tip_chord / max(span, 1e-4)) if (rounded_tip and max_frac >= 0.999) else 0.0
    body_end = max_frac - tip_len
    stations = []
    for f in fracs:
        if f > body_end + 1e-6:
            continue
        c, sx, rz, tw = eval_qc(f)
        tr = thick_ratio * lerp(1.0, 0.78, f)
        sweep_aft = -sx + 0.25 * (root_chord - c)
        stations.append((f * span, c, c * tr, sweep_aft, rz, tw))

    if tip_len > 0.0:
        for t in (0.35, 0.68, 0.90, 1.0):
            f = body_end + tip_len * t
            c0, sx, rz, tw = eval_qc(f)
            ell = math.sqrt(max(0.02, 1.0 - t * t))
            c = max(0.05, c0 * max(0.18, ell))
            tr = thick_ratio * 0.78 * max(0.28, ell)
            sweep_aft = -sx + 0.25 * (root_chord - c0) + 0.35 * (c0 - c)
            stations.append((f * span, c, max(0.014, c * tr), sweep_aft, rz, tw))
    return le_root_x, stations


def add_cleaved_wing(
    part: TaggedPart,
    caption: str,
    root_qc_sa: tuple[float, float, float],
    side: int,
    span: float,
    root_chord: float,
    tip_chord: float,
    sweep_x: float,
    dihedral_z: float,
    thick_ratio: float,
    skin_mat: str,
    *,
    camber: float = 0.018,
    droop_z: float = 0.0,
    steps: int = 18,
    rounded_tip: bool = False,
    le_mat: str | None = None,
    le_frac: float = 0.13,
    le_gap: float = 0.004,
    le_span: tuple[float, float] | None = None,
    flaps: list[dict] | None = None,
    aileron: dict | None = None,
    elevator: dict | None = None,
    spoilers: dict | None = None,
    flap_tracks: list[float] | None = None,
    winglet: dict | None = None,
    kink: tuple[float, float, float] | None = None,
    twist_root: float = 0.8,
    twist_tip: float = -1.2,
    snap_frac: float = 1.0,
    rib_mat: str = 'rib',
    track_mat: str | None = None,
    gap: float = 0.004,
    rib_w: float = 0.005,
    root_bury: float = 0.14,
):
    """Build a true CAD-cleaved lifting surface using SolidArc `Aerofoil`, `Clip`, `Cleave`,
    and `HingeRule`. Every leading-edge boot, main torsion box, spoiler pocket, spoiler panel,
    flap, aileron, and elevator is a separate watertight closed solid — ZERO overlay z-fighting!

    Returns `(root_le_sa, stations, frame, eval_fn)` where `eval_fn(out)` returns
    `(chord, thick, sweep_aft, rise_z, twist, le_x_world, y_world, z_world)`.
    """
    le_root_x, raw_stations = frontier_wing_stations(
        root_qc_sa[0], span, root_chord, tip_chord, sweep_x, dihedral_z, thick_ratio,
        droop_z=droop_z, twist_root=twist_root, twist_tip=twist_tip,
        n_span=10, rounded_tip=rounded_tip,
        kink_frac=kink[0] if kink else None,
        kink_chord=kink[1] if kink else None,
        kink_sweep_x=kink[2] if kink else None,
        max_frac=snap_frac,
    )
    # Extend root slightly inboard into fuselage for guaranteed watertight weld (zero gap!)
    if root_bury > 0.0:
        f_bury = -root_bury / max(span, 1e-4)
        c_b = root_chord - (tip_chord - root_chord) * (-f_bury) * 0.15
        tr_b = thick_ratio * c_b
        sw_b = 0.25 * (root_chord - c_b)
        rz_b = dihedral_z * f_bury
        stations = [(-root_bury, c_b, tr_b, sw_b, rz_b, twist_root)] + raw_stations
    else:
        stations = raw_stations

    root_le = (le_root_x, root_qc_sa[1], root_qc_sa[2])
    frame = G.FrameAt(root_le, (0.0, float(side), 0.0), (float(-side), 0.0, 0.0))
    end_out = span * snap_frac

    def make_rule(out0: float, out1: float, frac0: float, frac1: float | None = None):
        f1 = frac0 if frac1 is None else frac1
        s0 = Air.SpanStation(stations, out0)
        s1 = Air.SpanStation(stations, out1)
        x0 = s0[2] + frac0 * s0[0]
        x1 = s1[2] + f1 * s1[0]
        reach = max(out1 - out0, 1e-9)

        def cut(out: float, sweep: float) -> float:
            return x0 + (x1 - x0) * (out - out0) / reach - sweep
        return cut

    # Collect trailing-edge control surface cut rules
    controls = []
    for i, fl in enumerate(flaps or []):
        o0, o1 = fl['in'] * span, min(fl['out'] * span, end_out - 0.02)
        if o1 - o0 < 0.08:
            continue
        hf = fl.get('hinge', 0.72)
        controls.append(('Flap%d' % i, o0, o1, make_rule(o0, o1, hf, fl.get('hinge_out', hf)), fl))
    if aileron:
        o0, o1 = aileron['in'] * span, min(aileron['out'] * span, end_out - 0.02)
        if o1 - o0 >= 0.08:
            hf = aileron.get('hinge', 0.74)
            controls.append(('Aileron', o0, o1, make_rule(o0, o1, hf, aileron.get('hinge_out', hf)), aileron))
    if elevator:
        o0, o1 = elevator['in'] * span, min(elevator['out'] * span, end_out - 0.02)
        if o1 - o0 >= 0.08:
            hf = elevator.get('hinge', 0.68)
            controls.append(('Elevator', o0, o1, make_rule(o0, o1, hf, elevator.get('hinge_out', hf)), elevator))

    # Leading edge split range
    has_le = le_mat is not None
    if has_le:
        le_o0 = (le_span[0] * span) if le_span else stations[0][0]
        le_o1 = min((le_span[1] * span) if le_span else (end_out - (0.04 * span if rounded_tip else 0.0)), end_out)
        if le_o1 - le_o0 < 0.08:
            has_le = False

    # Spoiler pocket range
    sp_rule0 = sp_rule1 = None
    sp_o0 = sp_o1 = 0.0
    if spoilers:
        sp_o0 = spoilers['in'] * span
        sp_o1 = min(spoilers['out'] * span, end_out - 0.04)
        if sp_o1 - sp_o0 >= 0.16:
            sp_rule0 = make_rule(sp_o0, sp_o1, spoilers.get('c0', 0.54))
            sp_rule1 = make_rule(sp_o0, sp_o1, spoilers.get('c1', 0.70))

    # Gather all spanwise breakpoints (with crisp rib_w closing steps at cut boundaries)
    root_out = stations[0][0]
    marks = {s[0] for s in stations}
    for _nm, o0, o1, _cut, _cfg in controls:
        marks.update([o0, o1])
        for edge, way in ((o0, -1.0), (o1, 1.0)):
            b = edge + way * rib_w
            if root_out < b < end_out:
                marks.add(b)
    if has_le:
        marks.update([le_o0, le_o1])
        for edge, way in ((le_o0, -1.0), (le_o1, 1.0)):
            b = edge + way * rib_w
            if root_out < b < end_out:
                marks.add(b)
    if sp_rule0 is not None:
        marks.update([sp_o0, sp_o1])
        for edge, way in ((sp_o0, -1.0), (sp_o1, 1.0)):
            b = edge + way * rib_w
            if root_out < b < end_out:
                marks.add(b)

    def covering_ctrl(out: float):
        for _nm, o0, o1, cut, cfg in controls:
            if o0 - 1e-6 <= out <= o1 + 1e-6:
                return cut, cfg
        return None, None

    # 1. Main fixed wingbox loft (cleaved at LE boot + TE controls + stepped spoiler pocket!)
    box_sections = []
    le_sections = []
    bay_floor_sections = []
    sp_depth = spoilers.get('depth', 0.055) if spoilers else 0.0

    for out in sorted(marks):
        if out < root_out - 1e-6 or out > end_out + 1e-6:
            continue
        chord, thick, sw, rz, tw = Air.SpanStation(stations, out)
        foil = Air.Aerofoil(chord, thick, camber, steps, tw)
        in_le = has_le and (le_o0 - 1e-6 <= out <= le_o1 + 1e-6)
        if in_le:
            x_le_cut = chord * le_frac
            le_poly = Air.Clip(foil, x_le_cut, Keep=1)
            box_poly = Air.Clip(foil, x_le_cut + le_gap, Keep=-1)
            if len(le_poly) >= 3:
                le_sections.append((G.EnsureCounterClockwise(G.PolygonLoop(Air.Station(le_poly, side, sw, rz))), out))
        else:
            box_poly = foil

        cut, cfg = covering_ctrl(out)
        if cut is not None:
            hx = cut(out, sw)
            # Keep fixed wing trimmed cleanly ahead of moving surface's cylindrical nose
            box_poly = Air.Cleave(box_poly, hx, gap, Arc=10)[0]

        in_sp = sp_rule0 is not None and (sp_o0 - 1e-6 <= out <= sp_o1 + 1e-6)
        if in_sp and len(box_poly) >= 4:
            sx0 = sp_rule0(out, sw)
            sx1 = min(sp_rule1(out, sw), max(p[0] for p in box_poly) - 0.02)
            if sx1 - sx0 > 0.05:
                d_loc = max(0.032, min(sp_depth, 0.42 * thick))
                box_poly, _his, (f0, f1) = _clip_y_upper_pocket(box_poly, sx0, sx1, d_loc, ramp=0.008)
                # Dark bay floor liner strip resting strictly on the pocket floor (zero coplanar!)
                ft = max(0.006, min(0.012, 0.16 * d_loc))
                bay_poly = [
                    (sx0 + 0.010, f0 + 0.002),
                    (sx1 - 0.010, f1 + 0.002),
                    (sx1 - 0.010, f1 + 0.002 + ft),
                    (sx0 + 0.010, f0 + 0.002 + ft),
                ]
                bay_floor_sections.append((G.EnsureCounterClockwise(G.PolygonLoop(Air.Station(bay_poly, side, sw, rz))), out))

        if len(box_poly) >= 3:
            box_sections.append((G.EnsureCounterClockwise(G.PolygonLoop(Air.Station(box_poly, side, sw, rz))), out))

    if len(box_sections) >= 2:
        part.Loft(f'{caption}.Box', skin_mat, frame, box_sections, MatchVertices=False)
    if len(le_sections) >= 2:
        part.Loft(f'{caption}.LeadingEdge', le_mat, frame, le_sections, MatchVertices=False)
    if len(bay_floor_sections) >= 2:
        part.Loft(f'{caption}.SpoilerBay', 'interior', frame, bay_floor_sections, MatchVertices=False)

    # 2. Separate solid spoiler panels + divider ribs + chrome actuator rams
    if sp_rule0 is not None and spoilers:
        n_panels = spoilers.get('count', 5)
        angles = spoilers.get('angles', [0.0, 22.0, 0.0, 18.0, 0.0])
        panel_gap = spoilers.get('panel_gap', 0.022)
        p_thick = spoilers.get('panel_thick', 0.036)
        p_span = (sp_o1 - sp_o0) / n_panels
        for pi in range(n_panels):
            po0 = sp_o0 + pi * p_span + (0.012 if pi == 0 else panel_gap * 0.5)
            po1 = sp_o0 + (pi + 1) * p_span - (0.012 if pi == n_panels - 1 else panel_gap * 0.5)
            if po1 - po0 < 0.05:
                continue
            ang_deg = angles[pi % len(angles)]
            p_secs = []
            pivots = []
            for out in (po0, po1):
                chord, thick, sw, rz, tw = Air.SpanStation(stations, out)
                foil = Air.Aerofoil(chord, thick, camber, steps, tw)
                sx0 = sp_rule0(out, sw) + 0.008
                sx1 = sp_rule1(out, sw) - 0.010
                if sx1 - sx0 < 0.04:
                    continue
                ppoly, hy = _spoiler_panel_poly(foil, sx0, sx1, min(p_thick, 0.28 * thick), n_top=5)
                if abs(ang_deg) > 0.1:
                    # Pivot upward (+y) around leading edge (sx0, hy): rotation by +ang in (x_aft, y_up) raises TE!
                    ar = math.radians(ang_deg)
                    ca, sa = math.cos(ar), math.sin(ar)
                    ppoly = [(sx0 + (px - sx0) * ca - (py - hy) * sa,
                              hy + (px - sx0) * sa + (py - hy) * ca) for px, py in ppoly]
                p_secs.append((G.EnsureCounterClockwise(G.PolygonLoop(Air.Station(ppoly, side, sw, rz))), out))
                pivots.append((out, sx0, sx1, hy, sw, rz, chord, thick))
            if len(p_secs) == 2:
                part.Loft(f'{caption}.Spoiler{pi}', skin_mat, frame, p_secs, MatchVertices=True)
                # Chrome hydraulic actuator ram under every popped spoiler panel!
                if ang_deg > 4.0:
                    om = 0.5 * (po0 + po1)
                    cm, thm, swm, rzm, twm = Air.SpanStation(stations, om)
                    fm = Air.Aerofoil(cm, thm, camber, steps, twm)
                    sx0 = sp_rule0(om, swm) + 0.008
                    sx1 = sp_rule1(om, swm) - 0.010
                    _lo, hi0 = Air.Depth(fm, sx0)
                    _lo1, hi1 = Air.Depth(fm, sx1)
                    d_loc = max(0.032, min(sp_depth, 0.42 * thm))
                    ar = math.radians(ang_deg)
                    frac_arm = 0.56
                    arm = frac_arm * (sx1 - sx0)
                    pt_loc = min(p_thick, 0.28 * thm)
                    dy_under = lerp(hi0, hi1, frac_arm) - hi0 - pt_loc * 0.72
                    rx_tip = sx0 + arm * math.cos(ar) - dy_under * math.sin(ar)
                    ry_tip = hi0 + arm * math.sin(ar) + dy_under * math.cos(ar)
                    p_base_l = (side * (sx0 + arm * 0.42 + swm), hi0 - d_loc + 0.006 + rzm, om)
                    p_tip_l = (side * (rx_tip + swm), ry_tip + rzm, om)
                    part.Pipe(f'{caption}.SpoilerRam{pi}', 'polished',
                              [frame.Place(p_base_l), frame.Place(p_tip_l)],
                              max(0.011, min(0.020, 0.0055 * cm)), Segments=10)
            # Divider rib between adjacent spoiler panels
            if pi < n_panels - 1:
                ro = sp_o0 + (pi + 1) * p_span
                cr, thr, swr, rzr, twr = Air.SpanStation(stations, ro)
                fr = Air.Aerofoil(cr, thr, camber, steps, twr)
                sx0 = sp_rule0(ro, swr) + 0.008
                sx1 = sp_rule1(ro, swr) - 0.008
                _l0, h0 = Air.Depth(fr, sx0)
                _l1, h1 = Air.Depth(fr, sx1)
                d_loc = max(0.032, min(sp_depth, 0.42 * thr))
                rpoly = [(sx0, h0 - d_loc + 0.002), (sx1, h1 - d_loc + 0.002),
                         (sx1, h1 - 0.010), (sx0, h0 - 0.010)]
                rsecs = [
                    (G.EnsureCounterClockwise(G.PolygonLoop(Air.Station(rpoly, side, swr, rzr))), ro - 0.004),
                    (G.EnsureCounterClockwise(G.PolygonLoop(Air.Station(rpoly, side, swr, rzr))), ro + 0.004),
                ]
                part.Loft(f'{caption}.SpoilerRib{pi}', rib_mat, frame, rsecs, MatchVertices=True)

    # 3. Separate cleaved trailing-edge control surfaces (with cylindrical sealed-hinge nose!)
    for nm, o0, o1, cut, cfg in controls:
        defl_deg = cfg.get('deflect', 0.0)   # positive = trailing edge DOWN
        drop_z = cfg.get('drop', 0.0)        # Fowler downward translation (m)
        aft_x = cfg.get('aft', 0.0)          # Fowler aft translation (m)
        c_mat = cfg.get('mat', skin_mat)
        # Keep small spanwise gap so control surface clears closing rib cleanly
        in_o = o0 + 0.008
        out_o = o1 - 0.008
        if out_o - in_o < 0.05:
            continue
        m_secs, ax0, ax1 = Air.Moving(stations, side, cut, in_o, out_o, camber, steps, gap)
        p0 = Air.Pivot(root_le, side, ax0)
        p1 = Air.Pivot(root_le, side, ax1)
        # In SolidArc frame (+X fwd, +Y port, +Z up): around +Y, +angle lifts -X (TE) UP (+Z);
        # so positive defl_deg (TE DOWN) rotates by -radians(defl_deg)!
        axis_vec = G.Subtract(p1, p0) if side > 0 else G.Subtract(p0, p1)
        c_frame = frame
        if abs(defl_deg) > 0.05:
            c_frame = rotate_frame_axis(c_frame, p0, axis_vec, -math.radians(defl_deg))
        if abs(drop_z) > 1e-4 or abs(aft_x) > 1e-4:
            c_frame = G.FrameAt(
                (c_frame.Origin[0] - aft_x, c_frame.Origin[1], c_frame.Origin[2] - drop_z),
                c_frame.ZAxis, c_frame.XAxis,
            )
        part.Loft(f'{caption}.{nm}', c_mat, c_frame, m_secs, MatchVertices=False)

    # 4. Streamlined underwing flap-track fairing canoes (teardrop superellipse lofts, zero poke-through!)
    if flap_tracks:
        tmat = track_mat or skin_mat
        for ti, tf in enumerate(flap_tracks):
            if tf >= snap_frac - 0.03:
                continue
            out = tf * span
            chord, thick, sw, rz, _tw = Air.SpanStation(stations, out)
            canoe_len = clamp(chord * 0.42, 0.52, 2.25)
            canoe_r = max(0.054, chord * 0.030)
            cx_w = le_root_x - (sw + chord * 0.62)
            cy_w = root_le[1] + side * out
            cz_w = root_le[2] + rz - thick * 0.56 - canoe_r * 0.94
            add_teardrop_fairing(part, f'{caption}.FlapTrack{ti}', tmat,
                                 (cx_w, cy_w, cz_w), canoe_len, canoe_r * 0.88, canoe_r * 1.12,
                                 segs=24, n_stations=12)
            # Short slim aluminum actuator strut linking canoe cleanly up into the wingbox
            part.Pipe(f'{caption}.FlapLink{ti}', 'dull',
                      [(cx_w + canoe_len * 0.10, cy_w, cz_w + canoe_r * 0.55),
                       (cx_w + canoe_len * 0.10, cy_w, root_le[2] + rz - thick * 0.25)],
                      max(0.018, canoe_r * 0.28), Segments=8)

    # 5. Blended swept sharklet / winglet (e.g. 737-800)
    if winglet and snap_frac >= 0.999:
        wh = winglet.get('height', 2.0)
        wsweep = winglet.get('sweep', 1.2)
        wtip_c = winglet.get('tip_chord', tip_chord * 0.28)
        wcant = math.radians(winglet.get('cant_deg', 16.0))
        wmat = winglet.get('mat', skin_mat)
        last = stations[-1]
        base_out, bc, bt, bsw, brz, _btw = last
        tip_le = (le_root_x - bsw, root_le[1] + side * (base_out - 0.06), root_le[2] + brz)
        # Smooth 9-station loft curving from horizontal wingtip into canted swept winglet
        # Use a loft along winglet axis (up + slight outboard cant)
        n_w = 10
        blend_r = min(0.55, wh * 0.24)
        w_axis = G.Normalize((0.0, side * math.sin(wcant), math.cos(wcant)))
        w_x = (-1.0, 0.0, 0.0)
        w_frame = G.FrameAt(tip_le, w_axis, w_x)
        w_secs = []
        for i in range(n_w):
            t = i / (n_w - 1)
            if t < 0.30:
                u = t / 0.30
                ang = u * (math.pi * 0.5 - wcant)
                # Blend smoothly from outboard wingtip into canted winglet plane
                lat = -blend_r * (1.0 - math.cos(ang)) * side * 0.35
                h = blend_r * math.sin(ang)
            else:
                u = (t - 0.30) / 0.70
                lat = -blend_r * (1.0 - math.cos(math.pi * 0.5 - wcant)) * side * 0.35
                h = lerp(blend_r * math.sin(math.pi * 0.5 - wcant), wh, u)
            cc = lerp(bc, wtip_c, t ** 0.85)
            ct = max(0.018, lerp(bt, wtip_c * 0.07, t))
            sw_a = wsweep * (t ** 1.15)
            foil = Air.Aerofoil(cc, ct, 0.0, 12, 0.0)
            pts = [(px + sw_a, py + lat) for px, py in foil]
            w_secs.append((G.EnsureCounterClockwise(G.PolygonLoop(pts)), h))
        part.Loft(f'{caption}.Winglet', wmat, w_frame, w_secs, MatchVertices=True)

    # 6. Clean crash-snapped outer spar stubs + end rib (only when snap_frac < 0.94!)
    if snap_frac < 0.94:
        last = stations[-1]
        out, c, th, sw, rz, tw = last
        # Exposed internal closing rib + 2 clean aluminum tubular spars
        rfoil = Air.Aerofoil(c * 0.96, th * 0.90, camber, 14, tw)
        rsecs = [
            (G.EnsureCounterClockwise(G.PolygonLoop(Air.Station(rfoil, side, sw + 0.02 * c, rz))), out - 0.015),
            (G.EnsureCounterClockwise(G.PolygonLoop(Air.Station(rfoil, side, sw + 0.02 * c, rz))), out + 0.012),
        ]
        part.Loft(f'{caption}.SnapRib', rib_mat, frame, rsecs, MatchVertices=True)
        spar_mat = 'dull' if rib_mat == 'rib' else rib_mat
        for si, (cf, ext) in enumerate(((0.26, min(0.92, span * 0.058)), (0.60, min(0.64, span * 0.042)))):
            p_a = frame.Place((side * (sw + cf * c), rz, out - 0.15))
            p_b = frame.Place((side * (sw + cf * c - 0.04 * ext), rz - 0.03 * ext, out + ext))
            part.Pipe(f'{caption}.SnapSpar{si}', spar_mat, [p_a, p_b], max(0.016, th * 0.14), Segments=8)

    def eval_fn(out: float):
        c, th, sw, rz, tw = Air.SpanStation(stations, out)
        return (c, th, sw, rz, tw, le_root_x - sw, root_le[1] + side * out, root_le[2] + rz)

    return root_le, stations, frame, eval_fn


def add_banded_wing(
    part: TaggedPart,
    caption: str,
    root_qc_sa: tuple[float, float, float],
    side: int,
    span: float,
    root_chord: float,
    tip_chord: float,
    sweep_x: float,
    dihedral_z: float,
    thick_ratio: float,
    bands: list[tuple[float, float, str]],
    *,
    elliptical: bool = False,
    le_ratio: float = 0.36,
    camber: float = 0.022,
    steps: int = 18,
    n_span: int = 20,
    twist_root: float = 0.5,
    twist_tip: float = -1.5,
    root_bury: float = 0.16,
):
    """Build a watertight multi-band airfoil lifting surface (exact elliptical Spitfire planform
    or tapered P-38J planform) with razor-sharp spanwise material splits (e.g. D-Day invasion stripes).

    `bands` is a list of `(f0, f1, mat)` tuples covering `0.0 .. 1.0` of span.
    Returns `(root_le, stations, frame, eval_fn)` matching `add_cleaved_wing`.
    """
    le_root_x = root_qc_sa[0] + root_chord * (le_ratio if elliptical else 0.25)

    def sample_f(f: float):
        fc = clamp(f, 0.0, 0.996)
        if elliptical:
            # Classic Supermarine Mitchell elliptical planform: leading edge carries `le_ratio` of chord
            env = math.sqrt(max(0.008, 1.0 - fc * fc))
            c = max(root_chord * 0.12, root_chord * env)
            sw = (root_chord - c) * le_ratio - sweep_x * fc
        else:
            # Smoothly rounded tapered wingtip in outer 7%
            if fc > 0.93:
                tt = (fc - 0.93) / 0.07
                t_mul = math.sqrt(max(0.04, 1.0 - tt * tt))
                c_lin = lerp(root_chord, tip_chord, fc)
                c = max(tip_chord * 0.18, c_lin * t_mul)
                sw = -sweep_x * fc + 0.30 * (c_lin - c)
            else:
                c = lerp(root_chord, tip_chord, fc)
                sw = -sweep_x * fc + 0.25 * (root_chord - c)
        th = c * lerp(thick_ratio, thick_ratio * 0.72, fc)
        rz = dihedral_z * fc
        tw = lerp(twist_root, twist_tip, fc)
        return c, th, sw, rz, tw

    # Build dense station list covering root bury + all band boundaries
    marks = {i / n_span for i in range(n_span + 1)}
    for f0, f1, _m in bands:
        marks.add(clamp(f0, 0.0, 1.0))
        marks.add(clamp(f1, 0.0, 1.0))
    stations = []
    if root_bury > 0.0:
        f_b = -root_bury / max(span, 1e-4)
        c0, th0, sw0, _rz0, tw0 = sample_f(0.0)
        stations.append((-root_bury, c0, th0, sw0, dihedral_z * f_b, tw0))
    for f in sorted(marks):
        c, th, sw, rz, tw = sample_f(f)
        stations.append((f * span, c, th, sw, rz, tw))

    root_le = (le_root_x, root_qc_sa[1], root_qc_sa[2])
    frame = G.FrameAt(root_le, (0.0, float(side), 0.0), (float(-side), 0.0, 0.0))

    for bi, (f0, f1, mat) in enumerate(bands):
        o0 = -root_bury if (bi == 0 and root_bury > 0.0) else f0 * span
        o1 = f1 * span
        if o1 - o0 < 1e-4:
            continue
        sub_outs = sorted({o0, o1} | {s[0] for s in stations if o0 < s[0] < o1})
        if len(sub_outs) < 3 and (o1 - o0) > 0.08:
            sub_outs = [o0, 0.5 * (o0 + o1), o1]
        secs = []
        for out in sub_outs:
            c, th, sw, rz, tw = Air.SpanStation(stations, out)
            foil = Air.Aerofoil(c, th, camber, steps, tw)
            secs.append((G.EnsureCounterClockwise(G.PolygonLoop(Air.Station(foil, side, sw, rz))), out))
        part.Loft(f'{caption}.B{bi}', mat, frame, secs, MatchVertices=True)

    def eval_fn(out: float):
        c, th, sw, rz, tw = Air.SpanStation(stations, out)
        return (c, th, sw, rz, tw, le_root_x - sw, root_le[1] + side * out, root_le[2] + rz)

    return root_le, stations, frame, eval_fn


def add_cleaved_tailfin(
    part: TaggedPart,
    caption: str,
    root_qc_sa: tuple[float, float, float],
    height: float,
    root_chord: float,
    tip_chord: float,
    sweep_x: float,
    skin_mat: str,
    *,
    thick_ratio: float = 0.095,
    cant_rad: float = 0.0,
    dorsal_fillet: bool = True,
    rounded_tip: bool = True,
    bullet_fairing: bool = False,
    beacon: bool = True,
    le_mat: str | None = None,
    le_frac: float = 0.12,
    rudder_frac: float = 0.28,
    rudder_angle_deg: float = 6.0,
    rudder_mat: str | None = None,
    rudder_start: float = 0.08,
    rudder_end: float = 0.96,
    actuators: int = 3,
    root_bury: float = 0.42,
    steps: int = 16,
    gap: float = 0.005,
    rib_w: float = 0.006,
):
    """Build a precision vertical stabilizer with smooth dorsal strake fillet, exact cleaved
    leading-edge boot, and separate cylindrical-nose articulated rudder + actuator pods."""
    le_root_x = root_qc_sa[0] + 0.25 * root_chord
    z_axis = G.Normalize((0.0, math.sin(cant_rad), math.cos(cant_rad)))
    x_axis = (-1.0, 0.0, 0.0)  # aft
    frame = G.FrameAt((le_root_x, root_qc_sa[1], root_qc_sa[2]), z_axis, x_axis)

    # Build height stations (with smooth curved dorsal fillet in lower 28%)
    raw = []
    n_h = 12
    tip_len = 0.065 * height if rounded_tip else 0.0
    body_h = height - tip_len
    for i in range(n_h):
        t = i / (n_h - 1)
        h = t * body_h
        f = h / height
        c = lerp(root_chord, tip_chord, f)
        sx = sweep_x * f
        fillet_ext = 0.0
        if dorsal_fillet and f < 0.30:
            u = 1.0 - f / 0.30
            fillet_ext = root_chord * 0.44 * (u ** 2.6)
        sw_aft = -sx + 0.25 * (root_chord - c) - fillet_ext
        th = c * thick_ratio * lerp(1.0, 0.80, f)
        raw.append((h, c + fillet_ext, th, sw_aft, 0.0, 0.0))

    if rounded_tip:
        for t in (0.35, 0.70, 0.92, 1.0):
            h = body_h + tip_len * t
            f = h / height
            c0 = lerp(root_chord, tip_chord, f)
            sx = sweep_x * f
            ell = math.sqrt(max(0.03, 1.0 - t * t))
            c = max(0.06, c0 * max(0.22, ell))
            sw_aft = -sx + 0.25 * (root_chord - c0) + 0.36 * (c0 - c)
            th = max(0.016, c0 * thick_ratio * 0.80 * max(0.30, ell))
            raw.append((h, c, th, sw_aft, 0.0, 0.0))

    if root_bury > 0.0:
        s0 = raw[0]
        # Angle buried aft edge forward so it stays 100% hidden inside the tapering tailcone!
        bury_c = s0[1] * 0.56
        stations = [(-min(root_bury, 0.28), bury_c, s0[2] * 0.90, s0[3] + 0.06 * s0[1], 0.0, 0.0)] + raw
    else:
        stations = raw

    # Straight rudder hinge line measured from root/tip chord (ignoring dorsal fillet extension)
    h_r0 = max(rudder_start, 0.08) * height
    h_r1 = min(rudder_end * height, body_h - 0.01)

    def te_at(h: float):
        f = clamp(h / height, 0.0, 1.0)
        c = lerp(root_chord, tip_chord, f)
        sx = sweep_x * f
        return -sx + 0.25 * root_chord + 0.75 * c, c

    te0, c_r0 = te_at(h_r0)
    te1, c_r1 = te_at(h_r1)
    hx0 = te0 - rudder_frac * c_r0
    hx1 = te1 - rudder_frac * c_r1

    def rud_cut(h: float, sw: float) -> float:
        t = (h - h_r0) / max(h_r1 - h_r0, 1e-6)
        return lerp(hx0, hx1, t) - sw

    marks = {s[0] for s in stations} | {h_r0, h_r1}
    for edge, way in ((h_r0, -1.0), (h_r1, 1.0)):
        b = edge + way * rib_w
        if stations[0][0] < b < height:
            marks.add(b)
    le_h0 = 0.08 * height if dorsal_fillet else 0.0
    le_h1 = body_h if rounded_tip else height
    if le_mat:
        marks.update([le_h0, le_h1])
        for edge, way in ((le_h0, -1.0), (le_h1, 1.0)):
            b = edge + way * rib_w
            if stations[0][0] < b < height:
                marks.add(b)

    fin_secs = []
    le_secs = []
    for h in sorted(marks):
        c, th, sw, lat, tw = Air.SpanStation(stations, h)
        foil = Air.Aerofoil(c, th, 0.0, steps, tw)
        if le_mat and le_h0 - 1e-6 <= h <= le_h1 + 1e-6:
            xc = min(c * le_frac, 0.42)
            lp = Air.Clip(foil, xc, Keep=1)
            bp = Air.Clip(foil, xc + 0.004, Keep=-1)
            if len(lp) >= 3:
                le_secs.append((G.EnsureCounterClockwise(G.PolygonLoop(Air.Station(lp, 1.0, sw, lat))), h))
        else:
            bp = foil
        if h_r0 - 1e-6 <= h <= h_r1 + 1e-6:
            bp = Air.Cleave(bp, rud_cut(h, sw), gap, Arc=10)[0]
        if len(bp) >= 3:
            fin_secs.append((G.EnsureCounterClockwise(G.PolygonLoop(Air.Station(bp, 1.0, sw, lat))), h))

    if len(fin_secs) >= 2:
        part.Loft(f'{caption}.Fin', skin_mat, frame, fin_secs, MatchVertices=False)
    if len(le_secs) >= 2:
        part.Loft(f'{caption}.LeadingEdge', le_mat, frame, le_secs, MatchVertices=False)

    # Separate deflected rudder with cylindrical sealed-hinge nose
    if h_r1 - h_r0 > 0.08:
        r_secs, ax0, ax1 = Air.Moving(stations, 1.0, rud_cut, h_r0 + 0.008, h_r1 - 0.008, 0.0, steps, gap)
        p0 = frame.Place((ax0[1], ax0[2], ax0[0]))
        p1 = frame.Place((ax1[1], ax1[2], ax1[0]))
        r_frame = rotate_frame_axis(frame, p0, G.Subtract(p1, p0), math.radians(rudder_angle_deg)) if abs(rudder_angle_deg) > 0.05 else frame
        part.Loft(f'{caption}.Rudder', rudder_mat or skin_mat, r_frame, r_secs, MatchVertices=False)
        # Small sleek hinge actuator fairing pods along the rudder hinge line
        for ai in range(actuators):
            t = lerp(0.18, 0.82, ai / max(1, actuators - 1)) if actuators > 1 else 0.5
            hp = G.Add(p0, G.Scale(G.Subtract(p1, p0), t))
            c_loc, th_loc, _, _, _ = Air.SpanStation(stations, lerp(h_r0, h_r1, t))
            pr = max(0.016, th_loc * 0.24)
            add_teardrop_fairing(part, f'{caption}.RudderAct{ai}', 'dull', hp, pr * 5.2, pr, pr * 0.8, segs=12, n_stations=6)

    # T-tail bullet fairing (revolved torpedo body)
    if bullet_fairing:
        top_c = tip_chord
        top_p = frame.Place((lerp(0.0, -sweep_x, 1.0) + 0.25 * (root_chord - tip_chord) + 0.36 * top_c, 0.0, height + 0.02))
        add_teardrop_fairing(part, f'{caption}.Bullet', skin_mat, top_p,
                             top_c * 1.48, top_c * 0.21, top_c * 0.17, segs=32, n_stations=14)
        if beacon:
            add_beacon(part, f'{caption}.Beacon',
                       (top_p[0] + top_c * 0.12, top_p[1], top_p[2] + top_c * 0.16),
                       radius=max(0.035, top_c * 0.032))
    elif beacon:
        top_s = stations[-1]
        bp = frame.Place((top_s[3] + 0.38 * top_s[1], 0.0, height + 0.01))
        add_beacon(part, f'{caption}.Beacon', bp, radius=max(0.028, tip_chord * 0.032))


# ---------------------------------------------------------------------------
# Precision revolved/lofted mechanical & aerodynamic assemblies
# ---------------------------------------------------------------------------
def add_teardrop_fairing(
    part: Assembly.Part, caption: str, mat: str,
    centre_sa: tuple[float, float, float],
    length: float, ry: float, rz: float,
    segs: int = 36, n_stations: int = 14, power: float = 2.0,
    crown: float = 1.0, keel: float = 1.0,
):
    """Glass-smooth matched-vertex superellipse teardrop/Karman fairing along +X."""
    segs = max(8, (segs // 4) * 4)
    x0 = centre_sa[0] - 0.5 * length
    sections = []
    for i in range(n_stations):
        t = i / (n_stations - 1)
        # Asymmetric aerodynamic teardrop (fuller forward, sleek tapered aft)
        env = math.sin(math.pi * (t ** 0.78)) ** 0.68
        w = max(0.008, ry * env)
        h = max(0.008, rz * env)
        pts = Air.Oval(w, h, 0.0, Steps=segs, Power=power, Crown=crown, Keel=keel)
        sections.append((G.EnsureCounterClockwise(G.PolygonLoop(pts)), t * length))
    frame = G.FrameAt((x0, centre_sa[1], centre_sa[2]), (1.0, 0.0, 0.0), (0.0, 1.0, 0.0))
    return part.Loft(caption, mat, frame, sections, MatchVertices=True)


def add_scoop_fairing(
    part: Assembly.Part, caption: str, outer_mat: str, lip_mat: str,
    centre_sa: tuple[float, float, float],
    width: float, height: float, length: float, segs: int = 28,
):
    """Smooth lofted aerodynamic chin/carb air intake scoop with rounded lip & recessed dark throat."""
    segs = max(12, (segs // 4) * 4)
    x0 = centre_sa[0] - 0.5 * length
    frame = G.FrameAt((x0, centre_sa[1], centre_sa[2]), (1.0, 0.0, 0.0), (0.0, 1.0, 0.0))
    secs = []
    n_s = 10
    for i in range(n_s):
        t = i / (n_s - 1)
        env = (t ** 0.58) if t < 0.86 else lerp(0.86 ** 0.58, 0.96, (t - 0.86) / 0.14)
        w = max(0.008, 0.5 * width * env)
        h = max(0.008, 0.5 * height * env)
        pts = Air.Oval(w, h, 0.0, Steps=segs, Power=2.6, Crown=0.85, Keel=1.05)
        secs.append((G.EnsureCounterClockwise(G.PolygonLoop(pts)), t * length))
    part.Loft(f'{caption}.Body', outer_mat, frame, secs, MatchVertices=True)
    # Recessed rounded hollow intake lip collar
    lip_f = G.FrameAt((x0 + length - 0.02, centre_sa[1], centre_sa[2]), (1.0, 0.0, 0.0), (0.0, 1.0, 0.0))
    outer_l = G.EnsureCounterClockwise(G.PolygonLoop(Air.Oval(0.5 * width * 0.98, 0.5 * height * 0.98, 0.0, segs, 2.6, 0.85, 1.05)))
    inner_l = G.EnsureCounterClockwise(G.PolygonLoop(Air.Oval(0.5 * width * 0.78, 0.5 * height * 0.74, 0.0, segs, 2.6, 0.85, 1.05)))
    lip_d = clamp(length * 0.09, 0.03, 0.14)
    part.Profile(f'{caption}.Lip', lip_mat, lip_f, outer_l, lip_d, Inner=inner_l)
    part.Profile(f'{caption}.Throat', 'void', lip_f, inner_l, lip_d * 0.25)


def add_beacon(part: Assembly.Part, caption: str, base_sa: tuple[float, float, float],
               radius: float = 0.055, mat: str = 'beaconRed', up_axis=(0.0, 0.0, 1.0)):
    """Turned aluminum collar + smooth revolved red glass dome anti-collision beacon."""
    frame = G.FrameAt(base_sa, up_axis, (1.0, 0.0, 0.0))
    part.Cylinder(f'{caption}.Collar', 'polished', frame, radius * 1.18, radius * 0.52, Segments=16)
    prof = [(0.0, radius * 0.45)]
    for i in range(9):
        a = (i / 8) * math.pi * 0.5
        prof.append((max(0.0, radius * math.cos(a)), radius * 0.45 + radius * 1.15 * math.sin(a)))
    prof.append((0.0, radius * 1.60))
    part.Revolve(f'{caption}.Dome', mat, frame, ccw_lathe(prof), Segments=18)


def add_vhf_antenna(part: Assembly.Part, caption: str, base_sa: tuple[float, float, float],
                    height: float = 0.34, chord: float = 0.30, mat: str = 'white'):
    """Swept airfoil-section VHF shark-fin blade antenna with turned base plate."""
    frame = G.FrameAt(base_sa, (0.0, 0.0, 1.0), (-1.0, 0.0, 0.0))
    secs = []
    for t in (0.0, 0.45, 0.85, 1.0):
        c = lerp(chord, chord * 0.42, t)
        th = max(0.008, c * 0.09)
        sw = chord * 0.58 * t
        foil = Air.Aerofoil(c, th, 0.0, 8, 0.0)
        secs.append((G.EnsureCounterClockwise(G.PolygonLoop([(px + sw - 0.5 * chord, py) for px, py in foil])), t * height - 0.02))
    part.Loft(caption, mat, frame, secs, MatchVertices=True)


def add_pitot(part: Assembly.Part, caption: str, base_sa: tuple[float, float, float],
              side: int, scale: float = 1.0):
    p0 = (base_sa[0], base_sa[1] - side * 0.02, base_sa[2])
    p1 = (base_sa[0] + 0.02 * scale, base_sa[1] + side * 0.09 * scale, base_sa[2])
    p2 = (base_sa[0] + 0.24 * scale, base_sa[1] + side * 0.09 * scale, base_sa[2])
    part.Pipe(caption, 'polished', [p0, p1, p2], 0.012 * scale, Segments=8)


def add_turbofan_nacelle(
    part: TaggedPart,
    caption: str,
    centre_sa: tuple[float, float, float],
    radius: float,
    length: float,
    cowl_mat: str,
    lip_mat: str,
    core_mat: str,
    *,
    blade_count: int = 24,
    hamster_pouch: bool = True,
    pylon: dict | None = None,
    strake_side: int = 0,
    segs: int = 48,
):
    """High-precision CFM56-7B-class turbofan nacelle with optional flat-bottom hamster pouch,
    thick rounded revolved intake lip, deep hollow bypass duct, parabolic spinner, 24 twisted
    swept fan blades, titanium exhaust core + plug, and swept airfoil pylon strut."""
    segs = max(24, (segs // 4) * 4)
    cx, cy, cz = centre_sa
    x_aft = cx - 0.5 * length
    x_fwd = cx + 0.5 * length
    frame = G.FrameAt((x_aft, cy, cz), (1.0, 0.0, 0.0), (0.0, 1.0, 0.0))

    # 1. Outer cowl body (HOLLOW closed Revolve — zero flat end-cap disc blocking the fan blades!)
    r_lip = radius * 0.915
    cowl_outer = [
        (radius * 0.78, length * 0.06),
        (radius * 0.87, length * 0.16),
        (radius * 0.94, length * 0.28),
        (radius * 0.99, length * 0.42),
        (radius * 1.01, length * 0.58),
        (radius * 0.995, length * 0.74),
        (radius * 0.942, length * 0.86),
    ]
    cowl_inner = [
        (r_lip * 0.89, length * 0.86),
        (r_lip * 0.85, length * 0.62),
        (radius * 0.72, length * 0.36),
        (radius * 0.68, length * 0.06),
    ]
    part.Revolve(f'{caption}.Cowl', cowl_mat, frame, ccw_lathe(cowl_outer + cowl_inner), Segments=segs)

    # 2. Hollow revolved rounded polished-aluminum intake lip + deep dark acoustic bypass duct throat!
    lip_prof = [
        (r_lip * 0.76, length * 0.62),
        (r_lip * 0.76, length * 0.92),
        (r_lip * 0.79, length * 0.982),
        (r_lip * 0.86, length * 1.006),
        (r_lip * 0.94, length * 0.996),
        (r_lip * 1.00, length * 0.960),
        (radius * 0.942, length * 0.86),
        (r_lip * 0.89, length * 0.86),
        (r_lip * 0.85, length * 0.62),
    ]
    part.Revolve(f'{caption}.IntakeLip', lip_mat, frame, ccw_lathe(lip_prof), Segments=segs)

    # Inner dark matte acoustic barrel lining + fan-case backing disc behind fan blades
    duct_prof = [
        (r_lip * 0.745, length * 0.58),
        (r_lip * 0.745, length * 0.89),
        (r_lip * 0.765, length * 0.89),
        (r_lip * 0.765, length * 0.58),
    ]
    part.Revolve(f'{caption}.AcousticLiner', 'void', frame, ccw_lathe(duct_prof), Segments=segs)
    back_f = G.FrameAt((x_aft + length * 0.58, cy, cz), (1.0, 0.0, 0.0), (0.0, 1.0, 0.0))
    part.Cylinder(f'{caption}.FanBacking', 'void', back_f, r_lip * 0.76, 0.08, Segments=segs)

    # 3. Two crisp thin cowl-door / thrust-reverser panel split rings flush with cowl contour
    for ri, (t, rm) in enumerate(((0.40, 0.988), (0.74, 0.999))):
        rr = radius * rm
        rf = G.FrameAt((x_aft + t * length, cy, cz), (1.0, 0.0, 0.0), (0.0, 1.0, 0.0))
        part.Cylinder(f'{caption}.SplitRing{ri}', 'seam', rf, rr, 0.020, Inner=rr - 0.025, Segments=segs)

    # 4. Parabolic spinner cone + white spiral tip cap
    sp_base_x = x_aft + length * 0.64
    sp_len = length * 0.24
    sp_r = r_lip * 0.24
    sp_f = G.FrameAt((sp_base_x, cy, cz), (1.0, 0.0, 0.0), (0.0, 1.0, 0.0))
    sp_prof = [(0.0, 0.0)]
    for i in range(11):
        t = i / 10
        sp_prof.append((max(0.0, sp_r * (1.0 - t) ** 0.72), t * sp_len))
    part.Revolve(f'{caption}.Spinner', 'gunmetal', sp_f, ccw_lathe(sp_prof), Segments=32)
    tip_f = G.FrameAt((sp_base_x + sp_len * 0.62, cy, cz), (1.0, 0.0, 0.0), (0.0, 1.0, 0.0))
    tip_prof = [(0.0, 0.0), (sp_r * 0.48, 0.0), (sp_r * 0.26, sp_len * 0.22), (0.0, sp_len * 0.39)]
    part.Revolve(f'{caption}.SpinnerTip', 'white', tip_f, ccw_lathe(tip_prof), Segments=24)

    # 5. Twisted wide-chord fan blades (Radial pattern!)
    fan_x = x_aft + length * 0.68
    b_frame = G.FrameAt((fan_x, cy, cz), (0.0, 0.0, 1.0), (1.0, 0.0, 0.0))
    b_secs = []
    for i in range(5):
        t = i / 4
        r = lerp(sp_r * 0.85, r_lip * 0.73, t)
        ch = lerp(r_lip * 0.17, r_lip * 0.24, t)
        th = max(0.008, ch * 0.08)
        pitch = math.radians(lerp(52.0, 26.0, t))
        foil = Air.Aerofoil(ch, th, 0.04, 6, 0.0)
        cp, sp_ = math.cos(pitch), math.sin(pitch)
        pts = [((px - 0.5 * ch) * cp - py * sp_, (px - 0.5 * ch) * sp_ + py * cp) for px, py in foil]
        b_secs.append((G.EnsureCounterClockwise(G.PolygonLoop(pts)), r))
    blade = part.Loft(f'{caption}.FanBlade', 'gunmetal', b_frame, b_secs, MatchVertices=True)
    part.Radial(blade, blade_count, (fan_x, cy, cz), (1.0, 0.0, 0.0))

    # 6. Exhaust bypass nozzle sleeve + titanium core cone + conical plug
    ex_prof = [
        (radius * 0.60, -length * 0.14),
        (radius * 0.78, length * 0.08),
        (radius * 0.82, length * 0.12),
        (radius * 0.70, length * 0.12),
        (radius * 0.52, -length * 0.14),
    ]
    part.Revolve(f'{caption}.ExhaustNozzle', core_mat, frame, ccw_lathe(ex_prof), Segments=segs)
    plug_prof = [
        (0.0, -length * 0.30),
        (radius * 0.28, -length * 0.12),
        (radius * 0.44, length * 0.08),
        (0.0, length * 0.08),
    ]
    part.Revolve(f'{caption}.ExhaustPlug', 'exhaust', frame, ccw_lathe(plug_prof), Segments=32)

    # 7. Aerodynamic nacelle chine vortex strake
    if strake_side != 0:
        sf = G.FrameAt((cx + length * 0.12, cy + strake_side * radius * 0.96, cz + radius * 0.12),
                       (0.0, float(strake_side), 0.0), (-1.0, 0.0, 0.0))
        s_secs = []
        for t in (0.0, 0.5, 1.0):
            c = lerp(length * 0.24, length * 0.06, t)
            foil = Air.Aerofoil(c, max(0.012, c * 0.07), 0.0, 6, 0.0)
            s_secs.append((G.EnsureCounterClockwise(G.PolygonLoop([(px + 0.18 * t * length, py) for px, py in foil])), t * 0.28 * radius - 0.04))
        part.Loft(f'{caption}.Strake', cowl_mat, sf, s_secs, MatchVertices=True)

    # 8. Swept aerodynamic pylon strut connecting top of nacelle straight into wing underside
    if pylon:
        top_z = pylon['top_z']          # world SolidArc Z of wing underside (+ slight bury)
        aft_x = pylon.get('aft_x', cx - length * 0.62)
        pmat = pylon.get('mat', cowl_mat)
        bot_z = cz + radius * 0.72
        h_py = max(0.25, top_z - bot_z)
        pf = G.FrameAt((cx + length * 0.02, cy, bot_z), (0.0, 0.0, 1.0), (-1.0, 0.0, 0.0))
        p_secs = []
        for t in (0.0, 0.35, 0.72, 1.0):
            c = lerp(length * 0.56, max(length * 0.78, (cx + length * 0.02) - aft_x), t)
            th = lerp(radius * 0.28, radius * 0.22, t)
            sw = lerp(0.0, length * 0.34, t)
            foil = Air.Aerofoil(c, th, 0.0, 12, 0.0)
            p_secs.append((G.EnsureCounterClockwise(G.PolygonLoop([(px + sw, py) for px, py in foil])), t * h_py))
        part.Loft(f'{caption}.Pylon', pmat, pf, p_secs, MatchVertices=True)


def add_turboprop_nacelle(
    part: TaggedPart,
    caption: str,
    centre_sa: tuple[float, float, float],
    radius: float,
    length: float,
    wing_z: float,
    wing_x: float,
    wing_chord: float,
    side: int,
    cowl_mat: str,
    belly_mat: str,
    *,
    segs: int = 44,
):
    """Smooth sculpted turboprop nacelle (ATR-72 / A400M) with under-wing saddle,
    hollow chin turbine air intake scoop, nose gearbox collar, and swept exhaust pipe."""
    segs = max(20, (segs // 4) * 4)
    cx, cy, cz = centre_sa
    x_aft = cx - 0.50 * length
    frame = G.FrameAt((x_aft, cy, cz), (1.0, 0.0, 0.0), (0.0, 1.0, 0.0))
    prof = [
        (0.00, 0.16, 0.16, 0.0),
        (0.16, 0.56, 0.58, 0.04),
        (0.36, 0.88, 0.90, 0.05),
        (0.58, 1.00, 1.00, 0.02),
        (0.78, 0.96, 0.96, 0.00),
        (0.92, 0.84, 0.84, 0.00),
        (1.00, 0.66, 0.66, 0.00),
    ]
    secs = []
    for t, wm, hm, dz in prof:
        pts = Air.Oval(radius * wm, radius * hm, dz * radius, segs, Power=2.15, Crown=1.02, Keel=0.96)
        secs.append((G.EnsureCounterClockwise(G.PolygonLoop(pts)), t * length))
    part.Loft(f'{caption}.Body', cowl_mat, frame, secs, MatchVertices=True)

    # Machined nose gearbox intake collar
    nf = G.FrameAt((x_aft + length - 0.06, cy, cz), (1.0, 0.0, 0.0), (0.0, 1.0, 0.0))
    part.Cylinder(f'{caption}.NoseCollar', 'dull', nf, radius * 0.68, 0.12, Inner=radius * 0.44, Segments=segs)
    part.Cylinder(f'{caption}.NoseBack', 'void', nf, radius * 0.46, 0.04, Segments=32)

    # Smooth contoured upper nacelle-to-wing fairing saddle tucked cleanly beneath wing upper skin
    sad_z = 0.5 * (cz + wing_z) - 0.04
    sad_h = max(radius * 0.48, (wing_z - cz) + radius * 0.18)
    add_teardrop_fairing(part, f'{caption}.Saddle', cowl_mat,
                         (wing_x - wing_chord * 0.22, cy, sad_z),
                         max(wing_chord * 0.96, length * 0.58), radius * 0.72, sad_h * 0.50,
                         segs=32, n_stations=12)

    # Smooth chin turbine air intake scoop (hollow lip + dark throat)
    add_scoop_fairing(part, f'{caption}.ChinScoop', belly_mat, 'dull',
                      (cx + length * 0.34, cy, cz - radius * 0.82),
                      radius * 0.88, radius * 0.56, length * 0.36, segs=24)

    # Swept titanium exhaust pipe
    p0 = (cx + length * 0.02, cy + side * radius * 0.72, cz - radius * 0.18)
    p1 = (cx - length * 0.16, cy + side * radius * 1.08, cz - radius * 0.32)
    part.Pipe(f'{caption}.Exhaust', 'exhaust', [p0, p1], radius * 0.19, Segments=14)
    return x_aft + length + 0.04


def add_radial_engine(
    part: TaggedPart,
    caption: str,
    face_sa: tuple[float, float, float],
    radius: float,
    length: float,
    cyl_count: int,
    cowl_mat: str,
    lip_mat: str,
    *,
    cowl_flaps: bool = True,
    scoops: bool = True,
    belly_mat: str | None = None,
    segs: int = 48,
):
    """High-precision revolved NACA radial cowling (C-47 Twin Wasp / Camel Clerget 9B)
    with thick curved lip, staggered finned cylinders, pushrods, toroidal ignition manifold,
    crankcase nose, and optional scalloped cowl flaps + dorsal/ventral scoops."""
    fx, fy, fz = face_sa
    x_aft = fx - length
    frame = G.FrameAt((x_aft, fy, fz), (1.0, 0.0, 0.0), (0.0, 1.0, 0.0))

    # 1. Rear nacelle barrel behind cowl ring (smooth Hermite profile tapering neatly into wing/firewall)
    cowl_len = min(length * 0.42, radius * 1.35)
    body_len = length - cowl_len
    if body_len > 0.12:
        k_t = [0.0, 0.22, 0.48, 0.74, 1.0]
        k_r = [radius * 0.18, radius * 0.68, radius * 0.93, radius * 1.005, radius * 1.01]
        m_r = _monotone_tangents(k_t, k_r)
        b_prof = [(_eval_hermite(k_t, k_r, m_r, i / 14.0), (body_len + 0.04) * (i / 14.0)) for i in range(15)]
        with part.group(part.current_group, 62.0):
            part.Revolve(f'{caption}.Nacelle', cowl_mat, frame, ccw_lathe([(0.0, 0.0)] + b_prof + [(0.0, body_len + 0.04)]), Segments=max(segs, 52))

    # 2. Thick curved airfoil-section hollow NACA cowl ring (smooth multi-point rounded lip!)
    cf = G.FrameAt((fx - cowl_len, fy, fz), (1.0, 0.0, 0.0), (0.0, 1.0, 0.0))
    r_in = radius * 0.72
    r_mid = 0.5 * (r_in + radius * 1.02)
    lip_rx = 0.5 * (radius * 1.02 - r_in)
    lip_z0 = cowl_len * 0.80
    lip_rz = cowl_len * 0.21
    cowl_prof = [(r_in, 0.06), (r_in, lip_z0)]
    for i in range(1, 13):
        a = math.pi * (1.0 - i / 12.0)  # inner -> nose -> outer
        cowl_prof.append((r_mid + lip_rx * math.cos(a), lip_z0 + lip_rz * math.sin(a)))
    for i in range(1, 7):
        t = i / 6.0
        rr = lerp(radius * 1.025, radius * 1.00, t * t) + 0.012 * radius * math.sin(t * math.pi)
        cowl_prof.append((rr, lerp(lip_z0, 0.0, t)))
    cowl_prof.extend([(radius * 0.88, 0.0), (radius * 0.84, 0.06)])
    with part.group(part.current_group, 62.0):
        part.Revolve(f'{caption}.Cowl', cowl_mat, cf, ccw_lathe(cowl_prof), Segments=max(segs, 52))
    # Contrasting collector/lip ring around front nose of cowl
    if lip_mat != cowl_mat:
        lip_outer = []
        lip_inner = []
        for i in range(11):
            a = math.pi * (0.94 - 0.88 * (i / 10.0))
            lip_outer.append((r_mid + (lip_rx + 0.008 * radius) * math.cos(a), lip_z0 + (lip_rz + 0.008 * radius) * math.sin(a)))
            lip_inner.append((r_mid + (lip_rx - 0.018 * radius) * math.cos(a), lip_z0 + (lip_rz - 0.018 * radius) * math.sin(a)))
        with part.group(part.current_group, 62.0):
            part.Revolve(f'{caption}.Lip', lip_mat, cf, ccw_lathe(lip_outer + list(reversed(lip_inner))), Segments=max(segs, 52))

    # 3. Dark firewall backing + sculpted crankcase nose + toroidal ignition manifold ring
    fw_f = G.FrameAt((fx - cowl_len * 0.76, fy, fz), (1.0, 0.0, 0.0), (0.0, 1.0, 0.0))
    part.Cylinder(f'{caption}.Firewall', 'void', fw_f, r_in * 1.02, 0.06, Segments=32)
    cc_prof = [(0.0, 0.0), (radius * 0.32, 0.0), (radius * 0.30, cowl_len * 0.34),
               (radius * 0.18, cowl_len * 0.56), (radius * 0.10, cowl_len * 0.72), (0.0, cowl_len * 0.72)]
    part.Revolve(f'{caption}.Crankcase', 'dull', fw_f, ccw_lathe(cc_prof), Segments=28)

    # Toroidal ignition harness manifold ring (in YZ plane around crankcase!)
    man_x = fx - cowl_len * 0.32
    man_f = G.FrameAt((man_x, fy, fz), (1.0, 0.0, 0.0), (0.0, 1.0, 0.0))
    part.Revolve(f'{caption}.IgnitionRing', 'brass', man_f,
                 ccw_lathe(Assembly.TorusProfile(radius * 0.34, radius * 0.032, 0.0, 12)), Segments=32)

    # 4. Finned radial cylinders + twin pushrod tubes (1 or 2 staggered rows via Radial pattern!)
    rows = 2 if cyl_count >= 12 else 1
    per_row = cyl_count // rows
    for row in range(rows):
        rx_pos = fx - cowl_len * (0.42 + row * 0.24)
        phase = (math.pi / per_row) * row
        dir_y, dir_z = math.cos(phase), math.sin(phase)
        cy_f = G.FrameAt((rx_pos, fy + dir_y * radius * 0.24, fz + dir_z * radius * 0.24),
                         (0.0, dir_y, dir_z), (1.0, 0.0, 0.0))
        c_rad = radius * (0.145 if per_row <= 7 else 0.12)
        c_len = radius * 0.44
        cyl = part.Cylinder(f'{caption}.CylR{row}', 'gunmetal', cy_f, c_rad, c_len, Segments=12)
        part.Radial(cyl, per_row, (rx_pos, fy, fz), (1.0, 0.0, 0.0))
        # Stacked cooling-fin collar + rocker box cap
        fin_f = G.FrameAt((rx_pos, fy + dir_y * radius * 0.42, fz + dir_z * radius * 0.42),
                          (0.0, dir_y, dir_z), (1.0, 0.0, 0.0))
        fin = part.Cylinder(f'{caption}.CylHeadR{row}', 'dull', fin_f, c_rad * 1.18, c_len * 0.56, Segments=12)
        part.Radial(fin, per_row, (rx_pos, fy, fz), (1.0, 0.0, 0.0))
        if row == 0:
            pr_f = G.FrameAt((rx_pos + c_rad * 0.78, fy + dir_y * radius * 0.26, fz + dir_z * radius * 0.26),
                             (0.0, dir_y, dir_z), (1.0, 0.0, 0.0))
            pr = part.Cylinder(f'{caption}.Pushrod', 'polished', pr_f, radius * 0.018, c_len * 0.86, Segments=6)
            part.Radial(pr, per_row, (rx_pos, fy, fz), (1.0, 0.0, 0.0))

    # 5. Scalloped overlapping cowl flaps
    if cowl_flaps:
        fl_f = G.FrameAt((fx - cowl_len - 0.06, fy + radius * 1.01, fz), (0.0, 1.0, 0.0), (1.0, 0.0, 0.0))
        fl = part.Block(f'{caption}.CowlFlap', cowl_mat, fl_f, cowl_len * 0.22, radius * 0.36, 0.024, Round=0.008)
        part.Radial(fl, 14, (fx - cowl_len, fy, fz), (1.0, 0.0, 0.0))

    # 6. Dorsal carb scoop & ventral oil-cooler scoop
    if scoops:
        add_scoop_fairing(part, f'{caption}.CarbScoop', cowl_mat, 'dull',
                          (fx - cowl_len * 0.52, fy, fz + radius * 1.06),
                          radius * 0.48, radius * 0.34, cowl_len * 0.96, segs=20)
        add_scoop_fairing(part, f'{caption}.OilScoop', belly_mat or cowl_mat, 'dull',
                          (fx - cowl_len * 1.05, fy, fz - radius * 0.98),
                          radius * 0.54, radius * 0.38, cowl_len * 1.12, segs=20)


def add_cad_propeller(
    part: TaggedPart,
    caption: str,
    hub_sa: tuple[float, float, float],
    radius: float,
    blades: int,
    blade_mat: str,
    spinner_mat: str,
    tip_mat: str,
    *,
    style: str = 'paddle',
    spinner_r: float = 0.32,
    spinner_len: float = 0.68,
    chord_mul: float = 0.19,
    yaw_offset: float = 0.35,
    hand: int = 1,
    stripe_mat: str | None = None,
    cuff_mat: str = 'rubberSeal',
):
    """High-precision twisted swept airfoil-section propeller using SolidArc `Radial` pattern.
    Styles: 'ww1', 'hydromatic', 'cuffed', 'paddle', 'scimitar'."""
    hx, hy, hz = hub_sa
    axis = (1.0, 0.0, 0.0)
    hf = G.FrameAt(hub_sa, axis, (0.0, 1.0, 0.0))

    # 1. Spinner or exposed hub
    if style == 'ww1':
        part.Cylinder(f'{caption}.Hub', spinner_mat, hf, spinner_r, 0.11, Segments=24)
        part.Cylinder(f'{caption}.HubCap', 'brass', G.FrameAt((hx + 0.09, hy, hz), axis, (0.0, 1.0, 0.0)),
                      spinner_r * 0.52, 0.06, Segments=20)
    elif style == 'hydromatic':
        # Exposed Hamilton Standard 3-way spider hub + bullet pitch dome + blade clamps
        dome = [(0.0, -0.06), (spinner_r * 0.92, -0.06), (spinner_r * 0.92, spinner_len * 0.42),
                (spinner_r * 0.72, spinner_len * 0.76), (spinner_r * 0.38, spinner_len * 0.94), (0.0, spinner_len)]
        part.Revolve(f'{caption}.Dome', spinner_mat, hf, ccw_lathe(dome), Segments=32)
        part.Cylinder(f'{caption}.Spider', 'dull', G.FrameAt((hx - 0.10, hy, hz), axis, (0.0, 1.0, 0.0)),
                      spinner_r * 1.12, 0.22, Segments=24)
    else:
        sp_prof = [(0.0, -0.06)]
        for i in range(15):
            t = i / 14
            exp = 0.62 if style == 'scimitar' else (0.76 if style == 'cuffed' else 0.58)
            sp_prof.append((max(0.0, spinner_r * (1.0 - t) ** exp), lerp(-0.06, spinner_len, t)))
        part.Revolve(f'{caption}.Spinner', spinner_mat, hf, ccw_lathe(sp_prof), Segments=40)

    # 2. Twisted swept airfoil blade (authored along radial dir at angle yaw_offset, then Radial patterned!)
    dy, dz = math.cos(yaw_offset), math.sin(yaw_offset)
    bf = G.FrameAt(hub_sa, (0.0, dy, dz), (1.0, 0.0, 0.0))

    def blade_station(t: float):
        if style == 'scimitar':
            c = radius * chord_mul * (0.42 + 0.70 * math.sin(math.pi * (t ** 0.72))) * (1.0 - 0.44 * (t ** 3.2))
            sw = hand * radius * 0.062 * (math.sin(t * math.pi * 0.92) - 0.36 * (t ** 2.2))
            th = c * lerp(0.28, 0.055, t ** 0.6)
            pitch = lerp(46.0, 18.0, t ** 0.75) * hand
        elif style == 'paddle':
            c = radius * chord_mul * (0.46 + 0.62 * math.sin(math.pi * (t ** 0.65))) * (1.0 - 0.12 * (t ** 4.0))
            sw = 0.0
            th = c * lerp(0.26, 0.06, t ** 0.6)
            pitch = lerp(44.0, 19.0, t ** 0.75) * hand
        elif style == 'cuffed':
            c = radius * chord_mul * (0.58 + 0.52 * math.sin(math.pi * (t ** 0.70))) * (1.0 - 0.28 * (t ** 3.2))
            sw = hand * radius * 0.02 * math.sin(t * math.pi)
            th = c * lerp(0.30, 0.06, t ** 0.6)
            pitch = lerp(46.0, 20.0, t ** 0.75) * hand
        elif style == 'hydromatic':
            c = radius * chord_mul * (0.36 + 0.74 * math.sin(math.pi * (t ** 0.68))) * (1.0 - 0.34 * (t ** 3.0))
            sw = 0.0
            th = c * lerp(0.32, 0.06, t ** 0.6)
            pitch = lerp(42.0, 18.0, t ** 0.75) * hand
        else:  # ww1
            c = radius * chord_mul * (0.42 + 0.68 * math.sin(math.pi * (t ** 0.76))) * (1.0 - 0.42 * (t ** 2.8))
            sw = hand * radius * 0.03 * math.sin(t * math.pi)
            th = c * lerp(0.36, 0.065, t ** 0.6)
            pitch = lerp(38.0, 16.0, t ** 0.75) * hand
        return max(0.025, c), max(0.008, th), sw, pitch

    r_start = spinner_r * 0.62
    bands = []
    if style == 'cuffed':
        bands.append(('Cuff', 0.0, 0.24, cuff_mat, 4))
        bands.append(('Main', 0.24, 0.89, blade_mat, 8))
        bands.append(('Tip', 0.89, 1.00, tip_mat, 3))
    elif stripe_mat:
        bands.append(('Main', 0.0, 0.85, blade_mat, 8))
        bands.append(('Stripe', 0.85, 0.91, stripe_mat, 2))
        bands.append(('Tip', 0.91, 1.00, tip_mat, 3))
    else:
        bands.append(('Main', 0.0, 0.88, blade_mat, 9))
        bands.append(('Tip', 0.88, 1.00, tip_mat, 3))

    for bname, t0, t1, mat, n_seg in bands:
        secs = []
        for i in range(n_seg + 1):
            t = lerp(t0, t1, i / n_seg)
            r = lerp(r_start, radius, t)
            c, th, sw, pitch = blade_station(t)
            foil = Air.Aerofoil(c, th, 0.02, 10, 0.0)
            pr = math.radians(pitch)
            cp, sp_ = math.cos(pr), math.sin(pr)
            pts = [((px - 0.35 * c) * cp - py * sp_, (px - 0.35 * c) * sp_ + py * cp + sw) for px, py in foil]
            secs.append((G.EnsureCounterClockwise(G.PolygonLoop(pts)), r))
        rec = part.Loft(f'{caption}.Blade{bname}', mat, bf, secs, MatchVertices=True)
        part.Radial(rec, blades, hub_sa, axis)


def add_cad_wheel(
    part: Assembly.Part, caption: str, centre_sa: tuple[float, float, float],
    axle_axis: tuple[float, float, float], radius: float, width: float,
    tyre_mat: str = 'tire', rim_mat: str = 'aluBare', ww1_disc_mat: str | None = None,
    segs: int = 36,
):
    """Profiled revolved pneumatic aircraft tyre (rounded sidewall, flat tread crown)
    plus machined recessed wheel hub disc (or conical doped-linen WW1 disc)."""
    wf = G.FrameAt(centre_sa, axle_axis, (1.0, 0.0, 0.0))
    hw = 0.5 * width
    r_rim = radius * (0.70 if ww1_disc_mat else 0.54)
    # Closed smooth tyre cross-section around r_rim..radius
    t_prof = [
        (r_rim, -hw * 0.72),
        (lerp(r_rim, radius, 0.38), -hw),
        (lerp(r_rim, radius, 0.76), -hw * 0.94),
        (radius, -hw * 0.62),
        (radius * 1.006, 0.0),
        (radius, hw * 0.62),
        (lerp(r_rim, radius, 0.76), hw * 0.94),
        (lerp(r_rim, radius, 0.38), hw),
        (r_rim, hw * 0.72),
    ]
    part.Revolve(f'{caption}.Tyre', tyre_mat, wf, ccw_lathe(t_prof), Segments=segs)
    if ww1_disc_mat:
        d_prof = [(0.0, -hw * 1.18), (r_rim * 1.02, -hw * 0.52),
                  (r_rim * 1.02, hw * 0.52), (0.0, hw * 1.18)]
        part.Revolve(f'{caption}.Disc', ww1_disc_mat, wf, ccw_lathe(d_prof), Segments=28)
        part.Cylinder(f'{caption}.Hub', 'polished', G.FrameAt(G.Add(centre_sa, G.Scale(G.Normalize(axle_axis), -hw * 1.12)), axle_axis, (1.0, 0.0, 0.0)),
                      radius * 0.14, hw * 2.24, Segments=14)
    else:
        h_prof = [
            (0.004, -hw * 0.58),
            (r_rim * 1.02, -hw * 0.76),
            (r_rim * 1.02, -hw * 0.42),
            (r_rim * 0.72, -hw * 0.38),
            (r_rim * 0.34, -hw * 0.62),
            (r_rim * 0.34, hw * 0.62),
            (r_rim * 0.72, hw * 0.38),
            (r_rim * 1.02, hw * 0.42),
            (r_rim * 1.02, hw * 0.76),
            (0.004, hw * 0.58),
        ]
        # Clean solid symmetric stepped hub
        h_prof = [
            (0.0, -hw * 0.64), (r_rim * 0.36, -hw * 0.64), (r_rim * 0.44, -hw * 0.42),
            (r_rim * 0.88, -hw * 0.42), (r_rim * 1.02, -hw * 0.68),
            (r_rim * 1.02, hw * 0.68), (r_rim * 0.88, hw * 0.42),
            (r_rim * 0.44, hw * 0.42), (r_rim * 0.36, hw * 0.64), (0.0, hw * 0.64),
        ]
        part.Revolve(f'{caption}.Hub', rim_mat, wf, ccw_lathe(h_prof), Segments=28)


def add_cad_landing_gear(
    part: Assembly.Part, caption: str, top_sa: tuple[float, float, float],
    strut_len: float, wheel_r: float, wheel_w: float, wheel_count: int,
    strut_mat: str, tyre_mat: str, rim_mat: str,
    rot_frontier: tuple[float, float, float] = (0.0, 0.0, 0.0),
    *,
    taxi_lights: bool = False,
    door_side: int = 0,
    door_mat: str = 'belly',
    twin_fork: bool = False,
):
    """Precision oleo-strut undercarriage with chrome lower piston, seal collar, scissor
    torque links, axle, profiled tyres, optional dual chrome taxi lamps, and chamfered door."""
    gf = euler_yxz_frame_frontier(top_sa, *rot_frontier)
    # In gf: +Z is Three.js local +Y (up along strut), +X is Three.js +Z (fwd), +Y = Z x X = Three.js +X (port)
    def pt(lx, ly, lz):
        # lx=Three.js +Z (fwd), ly=Three.js +X (port), lz=Three.js +Y (up)
        return gf.Place((lx, ly, lz))

    r_up = max(0.028, wheel_r * 0.19)
    r_lo = r_up * 0.72
    if twin_fork:
        sep = wheel_w * 0.72
        for fi, sy in enumerate((-sep, sep)):
            part.Pipe(f'{caption}.Fork{fi}', strut_mat, [pt(0, sy, 0.08), pt(0, sy, -strut_len * 0.64)], r_up * 0.78, Segments=14)
            part.Pipe(f'{caption}.Piston{fi}', 'polished', [pt(0, sy, -strut_len * 0.60), pt(0, sy, -strut_len)], r_lo * 0.76, Segments=14)
        part.Pipe(f'{caption}.Crown', strut_mat, [pt(0, -sep, -strut_len * 0.18), pt(0, sep, -strut_len * 0.18)], r_up * 0.72, Segments=12)
        part.Pipe(f'{caption}.Brace', strut_mat, [pt(-strut_len * 0.48, 0, 0.04), pt(0, 0, -strut_len * 0.48)], r_up * 0.56, Segments=10)
    else:
        part.Pipe(f'{caption}.Upper', strut_mat, [pt(0, 0, 0.12), pt(0, 0, -strut_len * 0.60)], r_up, Segments=16)
        part.Pipe(f'{caption}.Collar', 'polished', [pt(0, 0, -strut_len * 0.56), pt(0, 0, -strut_len * 0.64)], r_up * 1.18, Segments=16)
        part.Pipe(f'{caption}.Piston', 'polished', [pt(0, 0, -strut_len * 0.62), pt(0, 0, -strut_len)], r_lo, Segments=16)
        # Articulated scissor torque links (aft)
        kp = pt(-r_up * 2.45, 0, -strut_len * 0.70)
        part.Pipe(f'{caption}.TorqueUp', strut_mat, [pt(-r_up * 0.7, 0, -strut_len * 0.54), kp], r_up * 0.28, Segments=8)
        part.Pipe(f'{caption}.TorqueLo', strut_mat, [pt(-r_lo * 0.7, 0, -strut_len * 0.86), kp], r_up * 0.28, Segments=8)
        # Drag brace
        part.Pipe(f'{caption}.DragBrace', strut_mat, [pt(strut_len * 0.36, 0, 0.04), pt(0, 0, -strut_len * 0.46)], r_up * 0.48, Segments=10)

    axle_axis = gf.YAxis
    if wheel_count == 2:
        sep = wheel_w * 0.76 + r_up * 1.25
        part.Pipe(f'{caption}.Axle', 'gunmetal', [pt(0, -sep - wheel_w * 0.2, -strut_len), pt(0, sep + wheel_w * 0.2, -strut_len)], r_lo * 0.78, Segments=14)
        for wi, sy in enumerate((-sep, sep)):
            add_cad_wheel(part, f'{caption}.W{wi}', pt(0, sy, -strut_len), axle_axis, wheel_r, wheel_w, tyre_mat, rim_mat)
    else:
        part.Pipe(f'{caption}.Axle', 'gunmetal', [pt(0, -wheel_w * 0.68, -strut_len), pt(0, wheel_w * 0.68, -strut_len)], r_lo * 0.78, Segments=14)
        add_cad_wheel(part, f'{caption}.W0', pt(0, 0, -strut_len), axle_axis, wheel_r, wheel_w, tyre_mat, rim_mat)

    if taxi_lights:
        for li, sy in enumerate((-r_up * 1.15, r_up * 1.15)):
            lf = G.FrameAt(pt(r_up * 1.05, sy, -strut_len * 0.40), gf.XAxis, gf.ZAxis)
            part.Cylinder(f'{caption}.Lamp{li}', 'polished', lf, r_up * 0.52, r_up * 0.42, Segments=14)
            part.Cylinder(f'{caption}.Lens{li}', 'lightLens', G.FrameAt(G.Add(lf.Origin, G.Scale(lf.ZAxis, r_up * 0.40)), lf.ZAxis, lf.XAxis), r_up * 0.42, 0.015, Segments=14)

    if door_side != 0:
        df = G.FrameAt(pt(0.0, door_side * (wheel_w * 0.95 + r_up * 1.6), -strut_len * 0.36), gf.YAxis, gf.XAxis)
        dw, dh = strut_len * 0.58, strut_len * 0.44
        loop = G.EnsureCounterClockwise(Assembly.RoundedRectangle(dw, dh, min(dw, dh) * 0.16))
        part.Profile(f'{caption}.Door', door_mat, df, loop, 0.032, ArcSegments=6)
        part.Profile(f'{caption}.DoorRib', 'rib', G.FrameAt(G.Add(df.Origin, G.Scale(df.ZAxis, -door_side * 0.018)), df.ZAxis, df.XAxis),
                     G.EnsureCounterClockwise(Assembly.RoundedRectangle(dw * 0.84, dh * 0.84, min(dw, dh) * 0.12)), 0.016, ArcSegments=6)


def add_beveled_bay_door(
    part: Assembly.Part, caption: str, centre_sa: tuple[float, float, float],
    length_x: float, height_z: float, thick: float, side: int,
    tilt_rad: float, outer_mat: str, inner_mat: str = 'rib',
):
    """Smooth chamfered-edge ribbed landing-gear bay door (replaces flat grey boxes!)."""
    nz = G.Normalize((0.0, side * math.cos(tilt_rad), -math.sin(tilt_rad)))
    df = G.FrameAt(centre_sa, nz, (1.0, 0.0, 0.0))
    r_c = min(length_x, height_z) * 0.14
    loop = G.EnsureCounterClockwise(Assembly.RoundedRectangle(length_x, height_z, r_c))
    # 3-step chamfered loft for crisp beveled edges
    l_in = G.EnsureCounterClockwise(Assembly.RoundedRectangle(length_x - 0.024, height_z - 0.024, max(0.01, r_c - 0.012)))
    secs = [(l_in, -0.5 * thick), (loop, -0.25 * thick), (loop, 0.25 * thick), (l_in, 0.5 * thick)]
    part.Loft(f'{caption}.Skin', outer_mat, df, secs, ArcSegments=6)
    in_f = G.FrameAt(G.Add(centre_sa, G.Scale(nz, -0.5 * thick - 0.012)), nz, (1.0, 0.0, 0.0))
    part.Profile(f'{caption}.Pan', inner_mat, in_f,
                 G.EnsureCounterClockwise(Assembly.RoundedRectangle(length_x * 0.86, height_z * 0.82, r_c * 0.7)), 0.016, ArcSegments=6)


def add_roundel_at(part: Assembly.Part, caption: str, centre_sa, normal_sa, radius: float):
    """Concentric flat roundel discs oriented strictly to a plane-fitted normal (zero clipping!)."""
    n = G.Normalize(normal_sa)
    for idx, (frac, mat) in enumerate(((1.00, 'roundelBlue'), (0.64, 'white'), (0.30, 'roundelRed'))):
        orig = G.Add(centre_sa, G.Scale(n, idx * 0.0022))
        part.Cylinder(f'{caption}.R{idx}', mat, G.FrameAt(orig, n, (1.0, 0.0, 0.0)),
                      radius * frac, 0.0022, Segments=36)


def add_wing_roundel(part: Assembly.Part, caption: str, frame: G.Frame, stations, side: int,
                     out: float, chord_frac: float, radius: float, camber: float = 0.018, steps: int = 18):
    """Least-squares plane-fitted roundel on a wing upper surface using exact airfoil samples."""
    pts = []
    for ri in (0.0, 0.5, 1.0):
        n_a = 1 if ri == 0.0 else 10
        for ai in range(n_a):
            a = 2.0 * math.pi * ai / n_a
            o_s = out + radius * ri * math.sin(a)
            dx_s = radius * ri * math.cos(a)
            c, th, sw, rz, tw = Air.SpanStation(stations, o_s)
            foil = Air.Aerofoil(c, th, camber, steps, tw)
            xc = clamp(chord_frac * c + dx_s, 0.02 * c, 0.96 * c)
            _lo, hi = Air.Depth(foil, xc)
            pts.append(frame.Place((side * (sw + xc), hi + rz, o_s)))
    # Fit plane z = a*x + b*y + d
    mx = sum(p[0] for p in pts) / len(pts)
    my = sum(p[1] for p in pts) / len(pts)
    mz = sum(p[2] for p in pts) / len(pts)
    xx = sum((p[0] - mx) ** 2 for p in pts)
    yy = sum((p[1] - my) ** 2 for p in pts)
    xy = sum((p[0] - mx) * (p[1] - my) for p in pts)
    xz = sum((p[0] - mx) * (p[2] - mz) for p in pts)
    yz = sum((p[1] - my) * (p[2] - mz) for p in pts)
    det = xx * yy - xy * xy
    if abs(det) > 1e-12:
        sl_x = (xz * yy - yz * xy) / det
        sl_y = (yz * xx - xz * xy) / det
    else:
        sl_x = sl_y = 0.0
    n = G.Normalize((-sl_x, -sl_y, 1.0))
    stand = max(G.Dot(p, n) for p in pts) + 0.0025
    c0 = pts[0]
    seat = G.Add(c0, G.Scale(n, stand - G.Dot(c0, n)))
    add_roundel_at(part, caption, seat, n, radius)


def add_fuselage_roundel(part: Assembly.Part, caption: str, ev: FuselageEval,
                         sx: float, sz: float, side: int, radius: float):
    """Plane-fitted roundel on a fuselage flank (sampled directly off the Hermite hull!)."""
    pts = []
    u_c = ev.u_at_x(sx)
    st_c = ev.sample(u_c)
    for ri in (0.0, 0.5, 1.0):
        n_a = 1 if ri == 0.0 else 12
        for ai in range(n_a):
            a = 2.0 * math.pi * ai / n_a
            xs = sx + radius * ri * math.cos(a)
            zs = sz + radius * ri * math.sin(a)
            u = ev.u_at_x(xs)
            st = ev.sample(u)
            # Binary search v where z(v) == zs
            lo_v, hi_v = 0.02, 0.98
            for _ in range(14):
                mv = 0.5 * (lo_v + hi_v)
                if ev.pt_yz(st, mv, side)[1] < zs:
                    lo_v = mv
                else:
                    hi_v = mv
            py, pz = ev.pt_yz(st, 0.5 * (lo_v + hi_v), side)
            pts.append((xs, py, pz))
    mx = sum(p[0] for p in pts) / len(pts)
    my = sum(p[1] for p in pts) / len(pts)
    mz = sum(p[2] for p in pts) / len(pts)
    xx = sum((p[0] - mx) ** 2 for p in pts)
    zz = sum((p[2] - mz) ** 2 for p in pts)
    xz = sum((p[0] - mx) * (p[2] - mz) for p in pts)
    xy = sum((p[0] - mx) * (p[1] - my) for p in pts)
    zy = sum((p[2] - mz) * (p[1] - my) for p in pts)
    det = xx * zz - xz * xz
    if abs(det) > 1e-12:
        sl_x = (xy * zz - zy * xz) / det
        sl_z = (zy * xx - xy * xz) / det
    else:
        sl_x = sl_z = 0.0
    n = G.Normalize((-sl_x * side, float(side), -sl_z * side))
    stand = max(G.Dot(p, n) for p in pts) + 0.0025
    c0 = pts[0]
    seat = G.Add(c0, G.Scale(n, stand - G.Dot(c0, n)))
    add_roundel_at(part, caption, seat, n, radius)


# ---------------------------------------------------------------------------
# Fast per-solid crease-angle normal solver + watertight check + GLB exporter
# ---------------------------------------------------------------------------
def check_open_solids(part: Assembly.Part) -> list[str]:
    """Verify every single SolidArc solid is closed/watertight (mirrors BuildStudioKit.OpenSolids)."""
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


def _solve_normals_fast(mesh: MeshKit.Mesh, crease_deg: float):
    """Exact same crease-angle welding contract as MeshKit.SolveNormals, returning
    (positions, normals, indices_by_mat) in Frontier basis (sy, sz, sx)."""
    thresh = math.cos(math.radians(crease_deg))
    pts = mesh.Positions
    tris = mesh.Triangles
    mats = mesh.TriangleMaterials
    fn = []
    buckets = {}
    for slot, (ia, ib, ic) in enumerate(tris):
        ax, ay, az = pts[ia]
        bx, by, bz = pts[ib]
        cx, cy, cz = pts[ic]
        ux, uy, uz = bx - ax, by - ay, bz - az
        vx, vy, vz = cx - ax, cy - ay, cz - az
        nx = uy * vz - uz * vy
        ny = uz * vx - ux * vz
        nz = ux * vy - uy * vx
        nl = math.sqrt(nx * nx + ny * ny + nz * nz)
        if nl < 1e-12:
            fn.append(None)
            continue
        inv = 1.0 / nl
        fn.append((nx * inv, ny * inv, nz * inv))
        for corner in (ia, ib, ic):
            px, py, pz = pts[corner]
            k = (round(px, 6), round(py, 6), round(pz, 6))
            lst = buckets.get(k)
            if lst is None:
                buckets[k] = [slot]
            else:
                lst.append(slot)

    out_pos = []
    out_norm = []
    lookup = {}
    for k, faces in buckets.items():
        if len(faces) == 1:
            s0 = faces[0]
            idx = len(out_pos)
            # SolidArc (sx, sy, sz) -> Frontier (sy, sz, sx)
            out_pos.append((k[1], k[2], k[0]))
            n0 = fn[s0]
            out_norm.append((n0[1], n0[2], n0[0]))
            lookup[(s0, k)] = idx
            continue
        clusters = []
        for slot in faces:
            nx, ny, nz = fn[slot]
            placed = False
            for cl in clusters:
                sx, sy, sz = cl[0], cl[1], cl[2]
                sl = math.sqrt(sx * sx + sy * sy + sz * sz)
                if sl > 1e-12 and (nx * sx + ny * sy + nz * sz) / sl >= thresh:
                    cl[0] = sx + nx
                    cl[1] = sy + ny
                    cl[2] = sz + nz
                    cl[3].append(slot)
                    placed = True
                    break
            if not placed:
                clusters.append([nx, ny, nz, [slot]])
        fx, fy, fz = k[1], k[2], k[0]
        for sx, sy, sz, cfaces in clusters:
            sl = math.sqrt(sx * sx + sy * sy + sz * sz)
            inv = (1.0 / sl) if sl > 1e-12 else 0.0
            idx = len(out_pos)
            out_pos.append((fx, fy, fz))
            out_norm.append((sy * inv, sz * inv, sx * inv))
            for slot in cfaces:
                lookup[(slot, k)] = idx

    by_mat = {}
    for slot, (ia, ib, ic) in enumerate(tris):
        if fn[slot] is None:
            continue
        mname = mats[slot]
        bkt = by_mat.get(mname)
        if bkt is None:
            bkt = []
            by_mat[mname] = bkt
        for corner in (ia, ib, ic):
            px, py, pz = pts[corner]
            bkt.append(lookup[(slot, (round(px, 6), round(py, 6), round(pz, 6)))])
    return out_pos, out_norm, by_mat


def write_frontier_glb(part: TaggedPart, out_path: Path) -> tuple[int, int, int]:
    """Export a TaggedPart to a Frontier-aligned (+Z fwd, +Y up, +X port) glTF 2.0 binary
    with one glTF node per `runtime_group` and per-solid crease-angle normal welding
    (so distinct adjacent solids never bleed normals across CAD panel seams!).
    Returns (triangles, vertices, bytes)."""
    groups: dict[str, list] = {}
    for rec in part.Solids:
        gname = getattr(rec, 'runtime_group', 'Body')
        groups.setdefault(gname, []).append(rec)

    mat_order = []
    mat_idx_map = {}

    def mat_id(name: str) -> int:
        i = mat_idx_map.get(name)
        if i is None:
            i = len(mat_order)
            mat_idx_map[name] = i
            mat_order.append(name)
        return i

    buf = bytearray()
    views = []
    accessors = []
    meshes = []
    nodes = [{'name': part.Name, 'children': []}]
    total_tris = 0
    total_verts = 0

    def add_view(data: bytes | bytearray, target: int | None = None) -> int:
        while len(buf) % 4:
            buf.append(0)
        off = len(buf)
        buf.extend(data)
        v = {'buffer': 0, 'byteOffset': off, 'byteLength': len(data)}
        if target is not None:
            v['target'] = target
        views.append(v)
        return len(views) - 1

    for gname in sorted(groups.keys()):
        g_pos = []
        g_norm = []
        g_by_mat: dict[str, list[int]] = {}
        for rec in groups[gname]:
            sm = MeshKit.Mesh()
            rec.Tessellate(sm)
            if not sm.Triangles:
                continue
            crease = getattr(rec, 'crease_angle', 42.0)
            p, n, bm = _solve_normals_fast(sm, crease)
            base = len(g_pos)
            g_pos.extend(p)
            g_norm.extend(n)
            for mn, idxs in bm.items():
                dst = g_by_mat.setdefault(mn, [])
                dst.extend(base + i for i in idxs)
        if not g_pos:
            continue

        total_verts += len(g_pos)
        lo = [float('inf')] * 3
        hi = [float('-inf')] * 3
        p_bytes = bytearray(len(g_pos) * 12)
        n_bytes = bytearray(len(g_norm) * 12)
        for i, ((px, py, pz), (nx, ny, nz)) in enumerate(zip(g_pos, g_norm)):
            struct.pack_into('<3f', p_bytes, i * 12, px, py, pz)
            struct.pack_into('<3f', n_bytes, i * 12, nx, ny, nz)
            if px < lo[0]: lo[0] = px
            if py < lo[1]: lo[1] = py
            if pz < lo[2]: lo[2] = pz
            if px > hi[0]: hi[0] = px
            if py > hi[1]: hi[1] = py
            if pz > hi[2]: hi[2] = pz

        pv = add_view(p_bytes, 34962)
        nv = add_view(n_bytes, 34962)
        pa = len(accessors)
        accessors.append({'bufferView': pv, 'componentType': 5126, 'count': len(g_pos), 'type': 'VEC3', 'min': lo, 'max': hi})
        na = len(accessors)
        accessors.append({'bufferView': nv, 'componentType': 5126, 'count': len(g_norm), 'type': 'VEC3'})

        prims = []
        wide = len(g_pos) > 65535
        fmt = '<I' if wide else '<H'
        stride = 4 if wide else 2
        ctype = 5125 if wide else 5123
        for mn in sorted(g_by_mat.keys()):
            idxs = g_by_mat[mn]
            if not idxs:
                continue
            total_tris += len(idxs) // 3
            ib = bytearray(len(idxs) * stride)
            for j, iv in enumerate(idxs):
                struct.pack_into(fmt, ib, j * stride, iv)
            iv_view = add_view(ib, 34963)
            ia = len(accessors)
            accessors.append({'bufferView': iv_view, 'componentType': ctype, 'count': len(idxs), 'type': 'SCALAR'})
            prims.append({'attributes': {'POSITION': pa, 'NORMAL': na}, 'indices': ia, 'material': mat_id(mn)})

        mi = len(meshes)
        meshes.append({'name': gname, 'primitives': prims})
        ni = len(nodes)
        nodes.append({'name': gname, 'mesh': mi, 'extras': {'group': gname}})
        nodes[0]['children'].append(ni)

    gltf_mats = []
    for mn in mat_order:
        rec = SolidMaterials.StudioFinishes.get(mn, FRONTIER_FINISHES['skinA'])
        col = rec['BaseColour']
        gltf_mats.append({
            'name': mn,
            'pbrMetallicRoughness': {
                'baseColorFactor': [col[0], col[1], col[2], 1.0],
                'metallicFactor': rec['Metallic'],
                'roughnessFactor': rec['Roughness'],
            },
            'doubleSided': False,
        })

    doc = {
        'asset': {'version': '2.0', 'generator': 'SolidArc StudioKit -> Frontier CAD v8'},
        'scene': 0,
        'scenes': [{'name': part.Name, 'nodes': [0]}],
        'nodes': nodes,
        'meshes': meshes,
        'materials': gltf_mats,
        'buffers': [{'byteLength': len(buf)}],
        'bufferViews': views,
        'accessors': accessors,
    }
    j_bytes = json.dumps(doc, separators=(',', ':')).encode('utf-8')
    while len(j_bytes) % 4:
        j_bytes += b' '
    while len(buf) % 4:
        buf.append(0)
    total_len = 12 + 8 + len(j_bytes) + 8 + len(buf)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    with open(out_path, 'wb') as f:
        f.write(struct.pack('<4sII', b'glTF', 2, total_len))
        f.write(struct.pack('<I4s', len(j_bytes), b'JSON'))
        f.write(j_bytes)
        f.write(struct.pack('<I4s', len(buf), b'BIN\x00'))
        f.write(buf)
    return total_tris, total_verts, total_len


def build_and_validate(part: TaggedPart, solidarc_path: Path, glb_path: Path) -> dict:
    """Author & validate the .solidarc Sketcher document, check every solid is closed,
    and write the Frontier-aligned glTF 2.0 .glb."""
    solidarc_path.parent.mkdir(parents=True, exist_ok=True)
    doc = part.Author()
    doc.Write(solidarc_path)
    faults, facts = ValidateSolidArc.ValidateDocument(solidarc_path)
    faults.extend(part.CheckRig())
    leaks = check_open_solids(part)
    if leaks:
        faults.append(f'{len(leaks)} open solid(s): {", ".join(leaks[:5])}')
    tris, verts, nbytes = write_frontier_glb(part, glb_path)
    return {
        'name': part.Name,
        'bodies': facts.get('Bodies', 0),
        'steps': facts.get('Steps', 0),
        'params': facts.get('Parameters', 0),
        'tris': tris,
        'verts': verts,
        'bytes': nbytes,
        'faults': faults,
        'solids': len(part.Solids),
    }
