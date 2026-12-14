"""
Core triangle-mesh data structure used by every generator.

A Mesh stores:
    positions : (N,3) float
    faces     : (M,3) int  (already triangulated)
    normals   : (N,3) float | None
    uvs       : (N,2) float | None   (u around body / v along length)
    colors    : (N,3) float | None   (optional per-vertex base colour)
    material  : str  ('skin' | 'fin' | 'eye' ...) used by exporters/viewers
"""
from __future__ import annotations

from typing import Iterable, Optional, Sequence

import numpy as np

from .geometry import grid_faces, wrapped_grid_faces


class Mesh:
    def __init__(
        self,
        positions,
        faces,
        normals=None,
        uvs=None,
        colors=None,
        material: str = "skin",
    ):
        self.positions = np.asarray(positions, dtype=float)
        self.faces = np.asarray(faces, dtype=np.int32).reshape(-1, 3)
        self.normals = None if normals is None else np.asarray(normals, dtype=float)
        self.uvs = None if uvs is None else np.asarray(uvs, dtype=float)
        self.colors = None if colors is None else np.asarray(colors, dtype=float)
        self.material = material

    # ------------------------------------------------------------------ #
    def __len__(self):
        return len(self.positions)

    @property
    def n_faces(self):
        return len(self.faces)

    @property
    def bounds(self):
        return (self.positions.min(0), self.positions.max(0))

    # ------------------------------------------------------------------ #
    def compute_vertex_normals(self, smooth: bool = True):
        """(Re)compute vertex normals by averaging incident face normals."""
        n = len(self.positions)
        nrm = np.zeros((n, 3), dtype=float)
        f = self.faces
        p = self.positions
        v0, v1, v2 = p[f[:, 0]], p[f[:, 1]], p[f[:, 2]]
        fn = np.cross(v1 - v0, v2 - v0)
        # accumulate
        np.add.at(nrm, f[:, 0], fn)
        np.add.at(nrm, f[:, 1], fn)
        np.add.at(nrm, f[:, 2], fn)
        if smooth:
            norms = np.linalg.norm(nrm, axis=1, keepdims=True)
            norms[norms == 0] = 1.0
            nrm /= norms
        else:
            nrm = fn  # placeholder; caller should use face normals instead
        # guard against zero-length
        lng = np.linalg.norm(nrm, axis=1)
        nrm[lng == 0] = (0, 1, 0)
        self.normals = nrm
        return self

    def transform(self, matrix: np.ndarray):
        """Apply a 4x4 transform to positions (and normals, if present)."""
        m = np.asarray(matrix, dtype=float)
        self.positions = _xform_points(self.positions, m)
        if self.normals is not None:
            # normal matrix = inverse-transpose of upper-left 3x3
            rot = m[:3, :3]
            try:
                nrm = np.linalg.inv(rot).T @ self.normals.T
            except np.linalg.LinAlgError:
                nrm = rot @ self.normals.T
            lng = np.linalg.norm(nrm, axis=0, keepdims=True)
            lng[lng == 0] = 1.0
            self.normals = (nrm / lng).T
        return self

    def translate(self, x=0.0, y=0.0, z=0.0):
        return self.transform(translation4(x, y, z))

    def rotate(self, axis, angle):
        from .geometry import rotation_x, rotation_y, rotation_z

        if axis == "x":
            m = rotation_x(angle)
        elif axis == "y":
            m = rotation_y(angle)
        else:
            m = rotation_z(angle)
        return self.transform(m)

    def scale(self, sx=1.0, sy=1.0, sz=1.0):
        return self.transform(scale4(sx, sy, sz))

    # ------------------------------------------------------------------ #
    @staticmethod
    def from_grid(pts: np.ndarray, uvs: Optional[np.ndarray] = None,
                  material="skin", wrap_cols: bool = False):
        """pts: (n_row, n_col, 3). Builds positions + grid faces + uvs.

        wrap_cols=True stitches the last column back to the first (closed
        tube), e.g. for fish bodies and eyeballs.
        """
        n_row, n_col = pts.shape[:2]
        positions = pts.reshape(-1, 3)
        faces = (wrapped_grid_faces(n_row, n_col) if wrap_cols
                 else grid_faces(n_row, n_col))
        uv = None
        if uvs is not None:
            uv = uvs.reshape(-1, 2)
        return Mesh(positions, faces, uvs=uv, material=material)

    def clone(self):
        return Mesh(
            self.positions.copy(),
            self.faces.copy(),
            None if self.normals is None else self.normals.copy(),
            None if self.uvs is None else self.uvs.copy(),
            None if self.colors is None else self.colors.copy(),
            self.material,
        )

    # ------------------------------------------------------------------ #
    @staticmethod
    def merge(meshes: Iterable["Mesh"]):
        """Concatenate meshes; optional per-vertex colours are kept if all present."""
        meshes = [m for m in meshes if m is not None and len(m)]
        if not meshes:
            return Mesh(np.zeros((0, 3)), np.zeros((0, 3), dtype=int))
        out_pos, out_faces, out_uv, out_col = [], [], [], []
        offset = 0
        has_uv = all(m.uvs is not None for m in meshes)
        has_col = all(m.colors is not None for m in meshes)
        for m in meshes:
            out_pos.append(m.positions)
            out_faces.append(m.faces + offset)
            offset += len(m)
            if has_uv:
                out_uv.append(m.uvs if m.uvs is None else m.uvs)
            if has_col:
                out_col.append(m.colors if m.colors is None else m.colors)
        mesh = Mesh(
            np.vstack(out_pos),
            np.vstack(out_faces),
            uvs=np.vstack(out_uv) if has_uv else None,
            colors=np.vstack(out_col) if has_col else None,
            material=meshes[0].material,
        )
        return mesh


# --------------------------------------------------------------------------- #
# small matrix helpers (kept local to avoid import cycles)
# --------------------------------------------------------------------------- #
def translation4(x, y, z):
    m = np.eye(4)
    m[:3, 3] = (x, y, z)
    return m


def scale4(sx, sy, sz):
    return np.array([[sx, 0, 0, 0], [0, sy, 0, 0], [0, 0, sz, 0], [0, 0, 0, 1]], float)


def _xform_points(pts, matrix):
    p = np.asarray(pts, dtype=float)
    if p.shape[1] == 3:
        p = np.hstack([p, np.ones((p.shape[0], 1))])
    out = p @ matrix.T
    return out[:, :3]
