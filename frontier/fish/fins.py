"""
Procedural fin generation.

A fin is a thin, fan-shaped membrane.  It is generated as a grid in a local
2D frame (``u`` across the span, ``v`` base->tip) whose leading and trailing
edges follow species-specific curves, then placed in 3D.  The membrane is
given a slight camber (cupping) and the rays are implied by the texture.

Fin shapes: forked / lunate / rounded / truncate / emarginate (caudal),
triangular / sickle / long-based (dorsal), and simple fans (paired fins).
"""
from __future__ import annotations

from dataclasses import dataclass
from typing import List, Optional, Tuple

import numpy as np

from .geometry import smoothstep
from .mesh import Mesh


@dataclass
class FinSpec:
    kind: str = "dorsal"          # dorsal, caudal, anal, pectoral, pelvic
    length: float = 0.25          # fin height (base->tip)
    base_len: float = 0.25        # fin base length along the body
    sweep: float = 0.5            # how far the tip leans back (0..1)
    shape: str = "triangular"     # triangular, sickle, rounded, forked, lunate
    fork: float = 0.4             # fork depth for caudal (0..1)
    camber: float = 0.15          # cupping across the span
    thickness: float = 0.004


def _bump(u, pk):
    """Smooth sin bump on [0,1] peaking (=1) at u=pk."""
    import math
    pk = min(max(pk, 1e-3), 1 - 1e-3)
    k = math.log(0.5) / math.log(pk)
    return np.sin(np.pi * np.clip(u, 0.0, 1.0) ** k)


def _fin_outline(spec: FinSpec, n_u: int):
    """Return the fin height profile h(u) in [0,1]; u spans the fin base.

    u=0 and u=1 are the two ends of the base (both height 0); h peaks
    between them.  For caudal fins u=0 is the lower lobe, u=1 the upper.
    """
    u = np.linspace(0, 1, n_u)
    if spec.shape == "triangular":
        h = _bump(u, 0.60)
    elif spec.shape == "sickle":
        h = _bump(u, 0.72)
    elif spec.shape == "rounded":
        h = np.sin(np.pi * u)
    elif spec.shape in ("forked", "lunate"):
        h = _bump(u, 0.50) ** 1.3        # slimmer lobes
        # mid notch (fork)
        w = 0.10 + 0.06 * spec.fork
        notch = np.exp(-((u - 0.5) ** 2) / (2 * w * w))
        h = h * (1.0 - 0.9 * spec.fork * notch)
        # upper lobe longer (heterocercal-ish)
        h = h * (1.0 + 0.5 * spec.fork * np.clip(u - 0.5, 0, 1) * 2)
    else:
        h = np.sin(np.pi * u)
    return u, np.clip(h, 0.0, 1.0)


def build_fin(spec: FinSpec, n_u: int = 24, n_v: int = 12) -> Mesh:
    """Build a fin mesh in local space: base along +X, tip toward +Z."""
    u, h_out = _fin_outline(spec, n_u)
    verts = np.zeros((n_u, n_v, 3))
    uvs = np.zeros((n_u, n_v, 2))
    for i in range(n_u):
        x = (u[i] - 0.5) * spec.base_len
        # sweep the tip backward (-X) as v increases
        for j in range(n_v):
            v = j / (n_v - 1)
            # height at this span position
            h = h_out[i] * spec.length
            z = v * h
            xs = x - spec.sweep * v * spec.length * 0.6
            # camber: cup across the span
            y = spec.camber * spec.length * np.sin(np.pi * u[i]) * v
            verts[i, j] = (xs, y, z)
            uvs[i, j] = (u[i], v)
    fin = Mesh.from_grid(verts, uvs=uvs, material="fin")
    fin.compute_vertex_normals()
    return fin


def place_fin(fin: Mesh, pos, rot_deg=(0, 0, 0), scale=1.0) -> Mesh:
    """Transform a local fin into world space."""
    from .geometry import rotation_x, rotation_y, rotation_z
    m = fin.clone()
    if scale != 1.0:
        m.scale(scale, scale, scale)
    rx, ry, rz = rot_deg
    m.transform(rotation_z(rz) @ rotation_y(ry) @ rotation_x(rx))
    m.translate(*pos)
    return m


# --------------------------------------------------------------------------- #
# Species-level fin layouts
# --------------------------------------------------------------------------- #
def build_fins(species, body_len: float, seed: int = 0,
               body_spec=None) -> List[Mesh]:
    """Build and place all fins for a species dict.

    If ``body_spec`` (BodySpec) is given, paired fins are seated on the
    actual body surface instead of at fixed offsets.
    """
    fins = []
    tail_x = -0.5 * body_len

    # half-width envelope for surface-attached placement
    half_w = None
    if body_spec is not None:
        from .body import sample_body
        _, _, B, _, _, uu = sample_body(body_spec, 128)
        half_w = lambda u: float(np.interp(np.clip(u, 0, 1), uu, B)) * body_len

    # --- caudal (tail) fin ------------------------------------------------- #
    cf = species.get("caudal", {})
    if cf:
        spec = FinSpec(kind="caudal",
                       length=cf.get("length", 0.30) * body_len,
                       base_len=cf.get("base_len", 0.28) * body_len,
                       sweep=0.0,          # lobes extend backward via h(u)
                       shape=cf.get("shape", "forked"),
                       fork=cf.get("fork", 0.4))
        fin = build_fin(spec)
        # vertical plane (XZ): base spans Z, tip extends toward -X (backward)
        fin = place_fin(fin, pos=(tail_x, 0, 0), rot_deg=(0, -90, 0))
        fins.append(fin)

    # --- dorsal fin -------------------------------------------------------- #
    df = species.get("dorsal", {})
    if df:
        spec = FinSpec(kind="dorsal",
                       length=df.get("length", 0.22) * body_len,
                       base_len=df.get("base_len", 0.30) * body_len,
                       sweep=df.get("sweep", 0.5),
                       shape=df.get("shape", "triangular"))
        fin = build_fin(spec)
        pos = (df.get("pos", -0.05) * body_len, 0, df.get("z", 0.10) * body_len)
        fin = place_fin(fin, pos=pos, rot_deg=(0, 0, 0))
        fins.append(fin)

    # --- anal fin ---------------------------------------------------------- #
    af = species.get("anal", {})
    if af:
        spec = FinSpec(kind="anal",
                       length=af.get("length", 0.15) * body_len,
                       base_len=af.get("base_len", 0.18) * body_len,
                       sweep=af.get("sweep", 0.4),
                       shape=af.get("shape", "triangular"))
        fin = build_fin(spec)
        pos = (af.get("pos", -0.30) * body_len, 0, af.get("z", -0.08) * body_len)
        # flip downward
        fin = place_fin(fin, pos=pos, rot_deg=(180, 0, 0))
        fins.append(fin)

    # --- pectoral fins (pair) ---------------------------------------------- #
    pf = species.get("pectoral", {})
    if pf:
        for side in (+1, -1):
            spec = FinSpec(kind="pectoral",
                           length=pf.get("length", 0.18) * body_len,
                           base_len=pf.get("base_len", 0.12) * body_len,
                           sweep=pf.get("sweep", 0.3),
                           shape=pf.get("shape", "rounded"))
            fin = build_fin(spec)
            pu = pf.get("pos", 0.28) + 0.5
            if half_w is not None:
                py = 0.85 * half_w(pu)
            else:
                py = pf.get("y", 0.06) * body_len
            pos = (pf.get("pos", 0.28) * body_len, side * py,
                   pf.get("z", -0.02) * body_len)
            # splay outward (+/-Y), sweep back (-X), tip slightly up
            splay = pf.get("splay", 55)
            fin = place_fin(fin, pos=pos,
                            rot_deg=(-side * splay, -60, side * 10))
            fins.append(fin)

    # --- pelvic fins (pair) ------------------------------------------------ #
    vf = species.get("pelvic", {})
    if vf:
        for side in (+1, -1):
            spec = FinSpec(kind="pelvic",
                           length=vf.get("length", 0.14) * body_len,
                           base_len=vf.get("base_len", 0.08) * body_len,
                           sweep=vf.get("sweep", 0.3),
                           shape=vf.get("shape", "triangular"))
            fin = build_fin(spec)
            pos = (vf.get("pos", 0.15) * body_len, side * vf.get("y", 0.05) * body_len,
                   vf.get("z", -0.10) * body_len)
            # hang down (-Z), splay outward, sweep back
            fin = place_fin(fin, pos=pos, rot_deg=(180 + side * 30, 40, 0))
            fins.append(fin)

    return fins
