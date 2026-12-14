"""
Low-level geometry helpers used across the procedural fish library.

Coordinate convention (right-handed, metres-ish, fish faces +X):
    +X  -> forward (head at +X, tail at -X)
    +Y  -> fish's left side (lateral)
    +Z  -> up (dorsal / back).  -Z is the ventral / belly side.

A body cross-section is sampled with a superellipse so we can make round
bodies (exponent ~2), boxy bodies (exponent > 3) or anything between.
"""
from __future__ import annotations

import math
from typing import Sequence

import numpy as np


# --------------------------------------------------------------------------- #
# scalar helpers
# --------------------------------------------------------------------------- #
def clamp(x, lo=0.0, hi=1.0):
    if isinstance(x, np.ndarray):
        return np.clip(x, lo, hi)
    return max(lo, min(hi, x))


def lerp(a, b, t):
    return a + (b - a) * t


def smoothstep(edge0: float, edge1: float, x: float) -> float:
    t = clamp((x - edge0) / (edge1 - edge0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def catmull_rom(p0, p1, p2, p3, t):
    """Catmull-Rom interpolation between p1 and p2 (t in [0,1])."""
    t2 = t * t
    t3 = t2 * t
    return 0.5 * (
        (2 * p1)
        + (-p0 + p2) * t
        + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2
        + (-p0 + 3 * p1 - 3 * p2 + p3) * t3
    )


# --------------------------------------------------------------------------- #
# superellipse cross section
# --------------------------------------------------------------------------- #
def superellipse_point(n: float, theta: float):
    """Return (cx, cy) on a superellipse of half-extent 1 with exponent *n*.

    theta is measured so that:
        0      -> +Y  (right side)
        pi/2   -> +Z  (back / dorsal)
        pi     -> -Y  (left side)
        3pi/2  -> -Z  (belly / ventral)
    """
    ct = math.cos(theta)
    st = math.sin(theta)
    sx = math.copysign(abs(ct) ** (2.0 / n), ct)
    sy = math.copysign(abs(st) ** (2.0 / n), st)
    return sx, sy


def superellipse_derivative(n: float, theta: float):
    """Outward-ish tangent direction (not unit); used to orient fins."""
    ct = math.cos(theta)
    st = math.sin(theta)
    dx = -(2.0 / n) * abs(ct) ** (2.0 / n - 1.0) * math.sin(theta)
    dy = (2.0 / n) * abs(st) ** (2.0 / n - 1.0) * math.cos(theta)
    return dx, dy


# --------------------------------------------------------------------------- #
# grid / topology helpers
# --------------------------------------------------------------------------- #
def grid_faces(n_row: int, n_col: int, reverse: bool = False):
    """Triangle indices for an (n_row x n_col) vertex grid.

    Vertices are assumed laid out row-major: index = i * n_col + j.
    Returns an (M, 3) int array of triangle vertex indices.
    """
    a = np.arange(n_row - 1, dtype=np.int32)[:, None]
    b = np.arange(n_col - 1, dtype=np.int32)[None, :]
    i0 = a * n_col + b
    i1 = i0 + 1
    i2 = i0 + n_col
    i3 = i2 + 1
    if reverse:
        f = np.stack([i0, i2, i1, i1, i2, i3], axis=-1).reshape(-1, 3)
    else:
        f = np.stack([i0, i1, i2, i1, i3, i2], axis=-1).reshape(-1, 3)
    return f.reshape(-1, 3).astype(np.int32)


def wrapped_grid_faces(n_row: int, n_col: int, reverse: bool = False):
    """Like grid_faces, but wraps the last column back to the first.

    Use for closed tubes (fish bodies, eyeballs) built as (n_row x n_col)
    grids where column n_col-1 is adjacent to column 0.
    """
    base = grid_faces(n_row, n_col, reverse=reverse)
    i = np.arange(n_row - 1, dtype=np.int32)
    i0 = i * n_col + (n_col - 1)
    i1 = i * n_col
    i2 = i0 + n_col
    i3 = i1 + n_col
    if reverse:
        seam = np.stack([i0, i2, i1, i1, i2, i3], axis=-1)
    else:
        seam = np.stack([i0, i1, i2, i1, i3, i2], axis=-1)
    return np.vstack([base, seam.reshape(-1, 3)]).astype(np.int32)


def fan_faces(center: int, ring: Sequence[int], reverse: bool = False):
    """Triangles connecting a central vertex to a ring of vertices."""
    ring = list(ring)
    faces = []
    m = len(ring)
    for k in range(m):
        a = ring[k]
        b = ring[(k + 1) % m]
        faces.append((center, b, a) if reverse else (center, a, b))
    return np.array(faces, dtype=np.int32)


# --------------------------------------------------------------------------- #
# transforms
# --------------------------------------------------------------------------- #
def translation(x, y, z):
    m = np.eye(4)
    m[:3, 3] = (x, y, z)
    return m


def rotation_x(a):
    c, s = math.cos(a), math.sin(a)
    return np.array([[1, 0, 0, 0], [0, c, -s, 0], [0, s, c, 0], [0, 0, 0, 1]], float)


def rotation_y(a):
    c, s = math.cos(a), math.sin(a)
    return np.array([[c, 0, s, 0], [0, 1, 0, 0], [-s, 0, c, 0], [0, 0, 0, 1]], float)


def rotation_z(a):
    c, s = math.cos(a), math.sin(a)
    return np.array([[c, -s, 0, 0], [s, c, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]], float)


def scale_matrix(sx, sy, sz):
    return np.array([[sx, 0, 0, 0], [0, sy, 0, 0], [0, 0, sz, 0], [0, 0, 0, 1]], float)


def apply_transform(points: np.ndarray, matrix: np.ndarray) -> np.ndarray:
    """Transform Nx3 (or Nx4) points by a 4x4 matrix."""
    p = np.asarray(points, dtype=float)
    if p.shape[1] == 3:
        p = np.hstack([p, np.ones((p.shape[0], 1))])
    out = p @ matrix.T
    return out[:, :3]
