"""
A tiny, dependency-free software 3D rasteriser (numpy + zlib only).

It is not a production renderer, but it lets the library produce *realistic
preview images* of generated fish without any GPU / external packages, and is
handy for tests and documentation.  The interactive web viewer (viewer.py)
uses the GPU instead; this is the offline fallback.

Scene items: a list of dicts, each:
    {
      "mesh":       Mesh,
      "texture":    (H, W, 4) uint8 RGBA or None,
      "color":      (3,) float base colour (used when texture is None),
      "transparent":bool  (fins render with alpha blending),
      "specular":   float  (wet-sheen strength),
    }
"""
from __future__ import annotations

import math
import struct
import zlib
from typing import List, Optional, Sequence

import numpy as np

from .mesh import Mesh


# --------------------------------------------------------------------------- #
# camera & projection
# --------------------------------------------------------------------------- #
def orbit_camera(azimuth_deg=35.0, elevation_deg=12.0, radius=2.0,
                 target=(0.0, 0.0, 0.0), fov_deg=35.0, aspect=1.0):
    az = math.radians(azimuth_deg)
    el = math.radians(elevation_deg)
    t = np.array(target, float)
    # standard orbit: azimuth around +Z (up), elevation from horizon.
    # az=0 head-on, az=90 side view, el=90 top view.
    eye = t + radius * np.array([
        math.cos(el) * math.cos(az),
        math.cos(el) * math.sin(az),
        math.sin(el),
    ])
    forward = t - eye
    forward /= np.linalg.norm(forward)
    world_up = np.array([0.0, 0.0, 1.0])   # fish space: +Z is up
    right = np.cross(forward, world_up)
    right /= np.linalg.norm(right)
    up = np.cross(right, forward)
    # view matrix (world -> camera): rows are (right, up, -forward)
    view = np.eye(4)
    view[0, :3] = right
    view[1, :3] = up
    view[2, :3] = -forward
    view[:3, 3] = -view[:3, :3] @ eye
    # perspective (aspect = width / height; equal world units per pixel)
    f = 1.0 / math.tan(math.radians(fov_deg) / 2.0)
    proj = np.array([
        [f / aspect, 0, 0, 0],
        [0, f, 0, 0],
        [0, 0, -1.001, -0.1001],
        [0, 0, -1, 0],
    ], float)
    return proj @ view


def _project(verts, mvp):
    p = np.hstack([verts, np.ones((len(verts), 1))]) @ mvp.T
    w = p[:, 3]
    ndc = p[:, :3] / w[:, None]
    return ndc, w


# --------------------------------------------------------------------------- #
# PNG writer (zlib only)
# --------------------------------------------------------------------------- #
def write_png(path, rgba: np.ndarray):
    h, w = rgba.shape[:2]
    raw = bytearray()
    prev = bytearray(w * 3)
    for y in range(h):
        raw.append(0)  # filter type 0
        row = rgba[y]
        raw.extend(row.tobytes())
    compressor = zlib.compressobj(9)
    data = compressor.compress(bytes(raw)) + compressor.flush()
    def chunk(typ, body):
        c = struct.pack(">I", len(body)) + typ + body
        c += struct.pack(">I", zlib.crc32(typ + body) & 0xFFFFFFFF)
        return c
    sig = b"\x89PNG\r\n\x1a\n"
    ihdr = struct.pack(">IIBBBBB", w, h, 8, 6, 0, 0, 0)
    with open(path, "wb") as f:
        f.write(sig)
        f.write(chunk(b"IHDR", ihdr))
        f.write(chunk(b"IDAT", data))
        f.write(chunk(b"IEND", b""))


# --------------------------------------------------------------------------- #
# rasteriser
# --------------------------------------------------------------------------- #
def _sample_texture(tex, u, v):
    H, W = tex.shape[:2]
    x = np.clip(u, 0, 1) * (W - 1)
    y = np.clip(v, 0, 1) * (H - 1)
    x0 = np.floor(x).astype(int); y0 = np.floor(y).astype(int)
    x1 = np.minimum(x0 + 1, W - 1); y1 = np.minimum(y0 + 1, H - 1)
    fx = x - x0; fy = y - y0
    c00 = tex[y0, x0]; c10 = tex[y0, x1]; c01 = tex[y1, x0]; c11 = tex[y1, x1]
    top = c00 * (1 - fx)[:, None] + c10 * fx[:, None]
    bot = c01 * (1 - fx)[:, None] + c11 * fx[:, None]
    return top * (1 - fy)[:, None] + bot * fy[:, None]


def render_scene(scene: List[dict], width=640, height=640, mvp=None,
                 light=(-0.4, 0.8, 0.6), background=None, azimuth=35.0,
                 elevation=12.0, radius=2.0, target=(0.0, 0.0, 0.0)):
    if mvp is None:
        mvp = orbit_camera(azimuth, elevation, radius, target,
                           aspect=width / height)

    # background gradient (underwater)
    if background is None:
        yy = np.linspace(0, 1, height).reshape(height, 1, 1)
        top = np.array([0.04, 0.20, 0.34]).reshape(1, 1, 3)
        bot = np.array([0.01, 0.05, 0.10]).reshape(1, 1, 3)
        bg = top * (1 - yy) + bot * yy
        bg = np.broadcast_to(bg, (height, width, 3)).copy()
    else:
        bg = np.asarray(background, float)
        if bg.ndim == 2:
            bg = bg[..., None]
        bg = np.broadcast_to(bg, (height, width, 3)).copy()

    img = bg.copy()
    alpha = np.zeros((height, width), float)        # accumulated coverage
    zbuf = np.full((height, width), np.inf, float)
    L = np.array(light, float); L /= np.linalg.norm(L)

    # two passes: opaque then transparent
    for transparent_pass in (False, True):
        for item in scene:
            mesh = item["mesh"]
            if not len(mesh):
                continue
            is_trans = item.get("transparent", False)
            if is_trans != transparent_pass:
                continue
            if mesh.normals is None:
                mesh.compute_vertex_normals()
            ndc, w = _project(mesh.positions, mvp)
            sx = (ndc[:, 0] * 0.5 + 0.5) * (width - 1)
            sy = (1 - (ndc[:, 1] * 0.5 + 0.5)) * (height - 1)
            depth = ndc[:, 2]
            invw = 1.0 / np.where(w == 0, 1e-9, w)
            nrm = mesh.normals
            uv = mesh.uvs
            tex = item.get("texture")
            base_col = np.asarray(item.get("color", (0.8, 0.8, 0.8)), float)
            spec = item.get("specular", 0.4)

            faces = mesh.faces
            p0, p1, p2 = sx[faces[:, 0]], sx[faces[:, 1]], sx[faces[:, 2]]
            q0, q1, q2 = sy[faces[:, 0]], sy[faces[:, 1]], sy[faces[:, 2]]
            d0, d1, d2 = depth[faces[:, 0]], depth[faces[:, 1]], depth[faces[:, 2]]
            iw0, iw1, iw2 = invw[faces[:, 0]], invw[faces[:, 1]], invw[faces[:, 2]]
            n0, n1, n2 = nrm[faces[:, 0]], nrm[faces[:, 1]], nrm[faces[:, 2]]

            for tri in range(len(faces)):
                x0, y0 = p0[tri], q0[tri]
                x1p, y1p = p1[tri], q1[tri]
                x2, y2 = p2[tri], q2[tri]
                minx = int(max(0, math.floor(min(x0, x1p, x2))))
                maxx = int(min(width - 1, math.ceil(max(x0, x1p, x2))))
                miny = int(max(0, math.floor(min(y0, y1p, y2))))
                maxy = int(min(height - 1, math.ceil(max(y0, y1p, y2))))
                if maxx < minx or maxy < miny:
                    continue
                px = np.arange(minx, maxx + 1)
                py = np.arange(miny, maxy + 1)
                pxx, pyy = np.meshgrid(px, py)
                # barycentric
                denom = (y1p - y2) * (x0 - x2) + (x2 - x1p) * (y0 - y2)
                if abs(denom) < 1e-12:
                    continue
                w0_ = ((y1p - y2) * (pxx - x2) + (x2 - x1p) * (pyy - y2)) / denom
                w1_ = ((y2 - y0) * (pxx - x2) + (x0 - x2) * (pyy - y2)) / denom
                w2_ = 1.0 - w0_ - w1_
                mask = (w0_ >= -1e-4) & (w1_ >= -1e-4) & (w2_ >= -1e-4)
                if not mask.any():
                    continue
                # perspective-correct interpolation: divide by sum(w_i * iw_i)
                flat = w0_ * iw0[tri] + w1_ * iw1[tri] + w2_ * iw2[tri]
                # depth (ndc.z) perspective-correct
                zc = (w0_ * d0[tri] * iw0[tri] + w1_ * d1[tri] * iw1[tri] +
                      w2_ * d2[tri] * iw2[tri]) / flat
                ys, xs = np.nonzero(mask)
                zc_p = zc[ys, xs]
                if not is_trans:
                    cur = zbuf[miny + ys, minx + xs]
                    keep = zc_p < cur - 1e-5
                    if not keep.any():
                        continue
                    sel_y = miny + ys[keep]
                    sel_x = minx + xs[keep]
                    zc_sel = zc_p[keep]
                else:
                    keep = np.ones(len(ys), bool)
                    sel_y = miny + ys
                    sel_x = minx + xs
                    zc_sel = zc_p

                # interpolate normal (perspective correct)
                nX = (w0_ * n0[tri, 0] * iw0[tri] + w1_ * n1[tri, 0] * iw1[tri] +
                      w2_ * n2[tri, 0] * iw2[tri]) / flat
                nY = (w0_ * n0[tri, 1] * iw0[tri] + w1_ * n1[tri, 1] * iw1[tri] +
                      w2_ * n2[tri, 1] * iw2[tri]) / flat
                nZ = (w0_ * n0[tri, 2] * iw0[tri] + w1_ * n1[tri, 2] * iw1[tri] +
                      w2_ * n2[tri, 2] * iw2[tri]) / flat
                nl = np.sqrt(nX * nX + nY * nY + nZ * nZ) + 1e-9
                nX /= nl; nY /= nl; nZ /= nl
                # double-sided: flip normals facing away from the camera
                # (open fin membranes are single-surface)
                flip = nZ < 0
                nX = np.where(flip, -nX, nX)
                nY = np.where(flip, -nY, nY)
                nZ = np.where(flip, -nZ, nZ)

                # shading: mostly ambient (diffuse underwater light) with a
                # gentle directional term + rim (wet sheen).  Kept fairly
                # flat so albedo countershading reads correctly.
                ndotl = nX * L[0] + nY * L[1] + nZ * L[2]
                diff = np.clip(ndotl, 0, 1)
                rim = np.power(1.0 - np.clip(nZ, 0, 1), 2.0) * 0.10
                shade2 = np.clip(0.72 + 0.30 * diff + rim, 0, 1.3)
                shade = shade2.ravel()[mask.ravel()][keep]   # selected pixels only

                # texture / base colour
                if tex is not None and uv is not None:
                    uu2 = (w0_ * uv[faces[tri, 0], 0] * iw0[tri] +
                           w1_ * uv[faces[tri, 1], 0] * iw1[tri] +
                           w2_ * uv[faces[tri, 2], 0] * iw2[tri]) / flat
                    vv2 = (w0_ * uv[faces[tri, 0], 1] * iw0[tri] +
                           w1_ * uv[faces[tri, 1], 1] * iw1[tri] +
                           w2_ * uv[faces[tri, 2], 1] * iw2[tri]) / flat
                    uu = uu2.ravel()[mask.ravel()][keep]
                    vv = vv2.ravel()[mask.ravel()][keep]
                    col = _sample_texture(tex, uu, vv)
                    base = col[:, :3] / 255.0
                    ta = col[:, 3] / 255.0
                else:
                    base = np.broadcast_to(base_col, (len(sel_y), 3)).copy()
                    ta = np.ones(len(sel_y))

                lit = base * shade[:, None]

                if not is_trans:
                    zbuf[sel_y, sel_x] = zc_sel
                    img[sel_y, sel_x] = lit
                else:
                    # alpha blend over existing image
                    a = ta * np.clip(zc_sel, 0, 1)  # use fin alpha
                    a = np.clip(a, 0, 1)
                    img[sel_y, sel_x] = (img[sel_y, sel_x] * (1 - a)[:, None] +
                                         lit * a[:, None])
    out = np.clip(img, 0, 1)
    return (out * 255).astype(np.uint8)


def render_fish(fish, width=720, height=720, **cam):
    """Render a FishResult-like object (has .parts dict). Convenience wrapper."""
    scene = fish.to_scene()
    return render_scene(scene, width=width, height=height, **cam)
