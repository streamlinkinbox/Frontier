"""
Procedural fish *body* generation.

The body is built by lofting superellipse cross-sections of varying
half-height (Z) and half-width (Y) along the swim axis (X).  The radius
profile is a smooth, overshoot-free envelope controlled by a handful of
intuitive parameters, so the same code can produce a fusiform tuna, a
deep-bodied koi, or a slender eel simply by changing the numbers.

Optional procedural *scale relief* displaces the surface along its normal
so that geometric scales match the painted scale pattern on the texture.
"""
from __future__ import annotations

from dataclasses import dataclass, field
from typing import Optional

import numpy as np

from .geometry import smoothstep, superellipse_point, fan_faces
from .mesh import Mesh
from .noise import fbm2


@dataclass
class BodySpec:
    length: float = 1.0              # standard length (head->tail-base), metres-ish
    max_depth: float = 0.28          # deepest body depth (Z) - absolute
    max_depth_pos: float = 0.36      # u (0 tail .. 1 head) of deepest point
    ped_depth: float = 0.09          # body depth at the tail-base peduncle
    snout_depth: float = 0.05        # body depth at the very snout tip
    max_width_frac: float = 0.62     # body width (Y) as fraction of depth
    ped_width_frac: float = 0.65     # peduncle width as fraction of ped. depth
    snout_width_frac: float = 0.55   # snout width as fraction of snout depth
    cross_n: float = 2.05            # superellipse exponent (roundness)
    belly_flatten: float = 0.85      # ventral vertical squeeze (1 = round)
    curve: float = 0.0               # gentle vertical spine arch
    p_tail: float = 0.85             # tail-side profile shaping
    p_head: float = 1.7              # head-side profile shaping (higher=rounder)
    scale_relief: float = 0.006      # 3D scale bump amplitude (fraction of L)
    scale_rows: int = 26             # scale rows along the body


def _envelope(u, tail_val, max_val, head_val, max_pos, p_tail, p_head):
    """Overshoot-free profile from tail->max->head."""
    if max_pos <= 0:
        max_pos = 1e-3
    if u <= max_pos:
        t = u / max_pos
        s = smoothstep(0.0, 1.0, t)
        return tail_val + (max_val - tail_val) * (s ** p_tail)
    else:
        t = (u - max_pos) / (1.0 - max_pos)
        s = smoothstep(0.0, 1.0, t)
        return max_val + (head_val - max_val) * (s ** p_head)


def sample_body(spec: BodySpec, n_u: int):
    """Return sampled (X, A, B, N, FLAT) arrays of length n_u.

    A = half-height (Z), B = half-width (Y).
    """
    L = spec.length
    u = np.linspace(0.0, 1.0, n_u)
    a_max = spec.max_depth * 0.5
    b_max = a_max * spec.max_width_frac
    a_tail = spec.ped_depth * 0.5
    b_tail = a_tail * spec.ped_width_frac
    a_head = spec.snout_depth * 0.5
    b_head = a_head * spec.snout_width_frac

    A = np.array([_envelope(ui, a_tail, a_max, a_head, spec.max_depth_pos,
                            spec.p_tail, spec.p_head) for ui in u])
    B = np.array([_envelope(ui, b_tail, b_max, b_head, spec.max_depth_pos,
                            spec.p_tail, spec.p_head) for ui in u])
    X = -0.5 * L + u * L
    N = np.full(n_u, spec.cross_n)
    FLAT = np.full(n_u, spec.belly_flatten)
    return X, A, B, N, FLAT, u


def _scale_field(u, theta, rows, cols, seed):
    row = u * rows
    col = theta / (2 * np.pi) * cols + 0.5 * (np.floor(row) % 2)
    fr = row - np.floor(row)
    fc = col - np.floor(col)
    bump = np.sin(np.pi * fr) * np.sin(np.pi * fc)
    # organic jitter
    j = 0.7 + 0.3 * fbm2(u * 6.0 + 3.1, theta / (2 * np.pi) * 6.0, seed + 7, 3)
    return np.clip(bump * j, 0.0, 1.0)


def build_body(spec: BodySpec, n_u: int = 110, n_theta: int = 56,
               seed: int = 0, relief: bool = True) -> Mesh:
    X, A, B, N, FLAT, u = sample_body(spec, n_u)
    thetas = np.linspace(0.0, 2 * np.pi, n_theta, endpoint=False)

    verts = np.zeros((n_u, n_theta, 3))
    uvs = np.zeros((n_u, n_theta, 2))
    for i in range(n_u):
        # gentle vertical spine arch
        zc = spec.curve * np.sin(np.pi * u[i]) * spec.length * 0.04
        for k, th in enumerate(thetas):
            cx, cy = superellipse_point(N[i], th)
            y = B[i] * cx
            # flatten the belly smoothly (no crease at the flank line)
            f = 1.0 - (1.0 - FLAT[i]) * smoothstep(0.0, -0.4, cy)
            z = A[i] * cy * f
            verts[i, k] = (X[i], y, z + zc)
            uvs[i, k] = (th / (2 * np.pi), u[i])

    # --- optional 3D scale relief (displace outward in the YZ plane) ------- #
    if relief and spec.scale_relief > 0:
        amp = spec.scale_relief * spec.length
        for i in range(n_u):
            for k, th in enumerate(thetas):
                y, z = verts[i, k, 1], verts[i, k, 2]
                r = np.hypot(y, z)
                if r > 1e-5:
                    cols = max(8, int(round(spec.scale_rows * 0.45)))
                    d = amp * _scale_field(u[i], th, spec.scale_rows,
                                           cols, seed)
                    verts[i, k, 1] += (y / r) * d
                    verts[i, k, 2] += (z / r) * d

    body = Mesh.from_grid(verts, uvs=uvs, material="skin", wrap_cols=True)
    body.compute_vertex_normals()

    # --- cap the head (snout tip) and tail base with fans ------------------ #
    head_pos = verts[-1].mean(0)
    head_center = np.array([verts[-1, 0, 0], 0.0, head_pos[2]], float)
    if np.linalg.norm(head_pos - head_center) < 1e-4:
        head_center = np.array([verts[-1, 0, 0] + 0.002 * spec.length, 0.0, head_pos[2]])
    tail_center = np.array([verts[0, 0, 0] - 0.002 * spec.length, 0.0, 0.0])

    n0 = len(body.positions)
    body.positions = np.vstack([body.positions, head_center[None], tail_center[None]])
    hc = n0
    tc = n0 + 1
    head_ring = list(range((n_u - 1) * n_theta, n_u * n_theta))
    tail_ring = list(range(0, n_theta))
    body.faces = np.vstack([
        body.faces,
        fan_faces(hc, head_ring, reverse=True),
        fan_faces(tc, tail_ring, reverse=False),
    ])
    # uv for caps
    huv = np.full((1, 2), [0.5, 1.0])
    tuv = np.full((1, 2), [0.5, 0.0])
    body.uvs = np.vstack([body.uvs, huv, tuv])
    body.compute_vertex_normals()
    return body
