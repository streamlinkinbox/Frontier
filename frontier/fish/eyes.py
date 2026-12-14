"""
Procedural fish eyes.

Each eye is a sphere (slightly flattened) seated in the head, with a
procedural texture: dark pupil, coloured iris ring, and a specular
highlight.  Eyes are placed symmetrically on both sides of the head.
"""
from __future__ import annotations

from dataclasses import dataclass
from typing import List, Tuple

import numpy as np

from .mesh import Mesh


@dataclass
class EyeSpec:
    radius: float = 0.02          # fraction of body length
    pos_x: float = 0.32           # along body (fraction of L, head=+)
    pos_z: float = 0.03           # height above midline
    pos_y: float = 0.07           # lateral offset (fraction of L)
    iris_color: Tuple[float, float, float] = (0.85, 0.65, 0.2)
    pupil_frac: float = 0.45      # pupil radius / eye radius
    flatten: float = 0.85         # z-flattening of the eyeball


def make_eye_texture(spec: EyeSpec, size=128) -> np.ndarray:
    """Iris/pupil texture.  UV: u around, v pole->pole; pupil at v=0.5 front."""
    us = np.linspace(0, 1, size, endpoint=False)
    vs = np.linspace(0, 1, size)
    uu, vv = np.meshgrid(us, vs)
    # distance from the "front" point (u=0.25, v=0.5) on the sphere
    du = np.minimum(np.abs(uu - 0.25), 1 - np.abs(uu - 0.25)) * 2
    dv = (vv - 0.5) * 2
    d = np.sqrt(du ** 2 + dv ** 2)
    iris = np.asarray(spec.iris_color, float)
    pupil = np.array([0.02, 0.02, 0.02])
    ring = np.array([0.1, 0.08, 0.05])
    # pupil
    pm = np.clip(1 - (d / spec.pupil_frac), 0, 1)
    # iris ring (gold rim)
    rim = np.exp(-((d - spec.pupil_frac) ** 2) / 0.01) * 0.7
    # sclera (silvery) beyond iris
    sclera = np.array([0.75, 0.78, 0.80])
    col = sclera[None, None, :] * np.ones_like(uu[..., None])
    col = col * (1 - np.clip(1 - d, 0, 1)[..., None]) + \
          iris[None, None, :] * np.clip(1 - d, 0, 1)[..., None]
    col = col * (1 - rim[..., None]) + ring[None, None, :] * rim[..., None]
    col = col * (1 - pm[..., None]) + pupil[None, None, :] * pm[..., None]
    # highlight
    hl = np.exp(-(((uu - 0.22) ** 2) + ((vv - 0.42) ** 2)) / 0.002)
    col = col * (1 - hl[..., None] * 0.8) + 1.0 * (hl[..., None] * 0.8)
    alpha = np.full((size, size), 255, np.uint8)
    return np.dstack([(np.clip(col, 0, 1) * 255).astype(np.uint8), alpha])


def build_eye(spec: EyeSpec, body_len: float, side: int = +1,
              n_lat=20, n_lon=28) -> Mesh:
    """Build one eyeball (sphere) placed on the given side."""
    r = spec.radius * body_len
    lat = np.linspace(0, np.pi, n_lat)
    lon = np.linspace(0, 2 * np.pi, n_lon, endpoint=False)
    verts = np.zeros((n_lat, n_lon, 3))
    uvs = np.zeros((n_lat, n_lon, 2))
    for i, la in enumerate(lat):
        for j, lo in enumerate(lon):
            x = r * np.sin(la) * np.cos(lo)
            y = r * np.sin(la) * np.sin(lo)
            z = r * np.cos(la) * spec.flatten
            verts[i, j] = (x, y, z)
            uvs[i, j] = (lo / (2 * np.pi), la / np.pi)
    eye = Mesh.from_grid(verts, uvs=uvs, material="eye", wrap_cols=True)
    eye.faces = eye.faces[:, ::-1]      # sphere grid winds inside-out
    eye.compute_vertex_normals()
    # pupil is at +Y (local); mirror the right eye so it faces outward
    from .geometry import rotation_z
    if side < 0:
        eye.transform(rotation_z(np.pi))
    eye.translate(spec.pos_x * body_len, side * spec.pos_y * body_len,
                  spec.pos_z * body_len)
    return eye


def build_eyes(spec: EyeSpec, body_len: float, body_spec=None) -> List[Mesh]:
    """Build both eyes; if body_spec is given, seat them on the head
    surface (half-width envelope) rather than a fixed lateral offset."""
    if body_spec is not None:
        from .body import sample_body
        _, _, B, _, _, uu = sample_body(body_spec, 128)
        u = np.clip(spec.pos_x + 0.5, 0, 1)
        half = float(np.interp(u, uu, B)) * body_len
        # seat the eyeball so it protrudes ~40% out of the head
        y = max(0.9 * half, spec.radius * body_len * 0.6)
        spec = EyeSpec(**{**spec.__dict__, "pos_y": y / body_len})
    return [build_eye(spec, body_len, +1), build_eye(spec, body_len, -1)]
