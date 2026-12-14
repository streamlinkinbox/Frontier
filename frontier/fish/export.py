"""
Mesh exporters: OBJ (+MTL+textures), glTF 2.0 (embedded), PLY, STL.

All exporters take a :class:`~frontier.fish.procedural.FishResult` (or any
object exposing ``all_meshes()`` and the texture attributes) and write at
least one file, returning the list of paths written.
"""
from __future__ import annotations

import base64
import struct
import zlib
from pathlib import Path
from typing import Dict, List

import numpy as np

from .mesh import Mesh

# linear-ish base colours used when a part has no texture
_FALLBACK_COLOR = {
    "skin": (0.62, 0.65, 0.68),
    "fin": (0.75, 0.74, 0.70),
    "eye": (0.9, 0.9, 0.9),
}


def _parts(fish):
    """Yield (name, mesh, texture_rgba_or_None) for each part."""
    tex_by_mat = {
        "skin": getattr(fish, "skin_texture", None),
        "fin": getattr(fish, "fin_texture", None),
        "eye": getattr(fish, "eye_texture", None),
    }
    names = ["body"] + [f"fin{i}" for i in range(len(getattr(fish, "fins", [])))] \
        + [f"eye{i}" for i in range(len(getattr(fish, "eyes", [])))]
    meshes = fish.all_meshes()
    for name, m in zip(names, meshes):
        yield name, m, tex_by_mat.get(m.material)


# --------------------------------------------------------------------------- #
# PNG bytes (reuses render.write_png logic)
# --------------------------------------------------------------------------- #
def _png_bytes(rgba: np.ndarray) -> bytes:
    h, w = rgba.shape[:2]
    raw = bytearray()
    for y in range(h):
        raw.append(0)
        raw.extend(rgba[y].tobytes())
    compressor = zlib.compressobj(6)
    data = compressor.compress(bytes(raw)) + compressor.flush()

    def chunk(typ, body):
        c = struct.pack(">I", len(body)) + typ + body
        return c + struct.pack(">I", zlib.crc32(typ + body) & 0xFFFFFFFF)

    return (b"\x89PNG\r\n\x1a\n"
            + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 6, 0, 0, 0))
            + chunk(b"IDAT", data)
            + chunk(b"IEND", b""))


# --------------------------------------------------------------------------- #
# OBJ + MTL
# --------------------------------------------------------------------------- #
def export_obj(fish, path) -> List[str]:
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    stem = path.stem
    mtl_path = path.with_suffix(".mtl")
    written = [str(path), str(mtl_path)]

    # textures on disk
    tex_files = {}
    for mat, tex in (("skin", getattr(fish, "skin_texture", None)),
                     ("fin", getattr(fish, "fin_texture", None)),
                     ("eye", getattr(fish, "eye_texture", None))):
        if tex is not None:
            tp = path.parent / f"{stem}_{mat}.png"
            with open(tp, "wb") as f:
                f.write(_png_bytes(tex))
            tex_files[mat] = tp.name
            written.append(str(tp))

    with open(mtl_path, "w") as f:
        for mat in ("skin", "fin", "eye"):
            c = _FALLBACK_COLOR[mat]
            f.write(f"newmtl {mat}\nKd {c[0]:.4f} {c[1]:.4f} {c[2]:.4f}\n")
            f.write("Ka 0.0000 0.0000 0.0000\nKs 0.2000 0.2000 0.2000\n")
            f.write("Ns 64.0\n" + ("d 0.85\n" if mat == "fin" else "d 1.0\n"))
            f.write("illum 2\n")
            if mat in tex_files:
                f.write(f"map_Kd {tex_files[mat]}\n")
            f.write("\n")

    with open(path, "w") as f:
        f.write(f"# procedural fish: {getattr(fish, 'species', '?')} "
                f"seed={getattr(fish, 'seed', '?')}\n")
        f.write(f"mtllib {mtl_path.name}\n")
        v_off = vt_off = vn_off = 1
        for name, m, _tex in _parts(fish):
            f.write(f"g {name}\nusemtl {m.material}\n")
            for p in m.positions:
                f.write(f"v {p[0]:.6f} {p[1]:.6f} {p[2]:.6f}\n")
            if m.uvs is not None:
                for t in m.uvs:
                    f.write(f"vt {t[0]:.6f} {t[1]:.6f}\n")
            if m.normals is not None:
                for n in m.normals:
                    f.write(f"vn {n[0]:.6f} {n[1]:.6f} {n[2]:.6f}\n")
            has_uv = m.uvs is not None
            has_n = m.normals is not None
            for tri in m.faces:
                face = []
                for vi in tri:
                    if has_uv and has_n:
                        face.append(f"{vi+v_off}/{vi+vt_off}/{vi+vn_off}")
                    elif has_uv:
                        face.append(f"{vi+v_off}/{vi+vt_off}")
                    elif has_n:
                        face.append(f"{vi+v_off}//{vi+vn_off}")
                    else:
                        face.append(f"{vi+v_off}")
                f.write("f " + " ".join(face) + "\n")
            v_off += len(m.positions)
            if has_uv:
                vt_off += len(m.uvs)
            if has_n:
                vn_off += len(m.normals)
    return written


# --------------------------------------------------------------------------- #
# glTF 2.0 (embedded buffer: geometry + PNG textures)
# --------------------------------------------------------------------------- #
def _gltf_texcoord(v):
    """glTF is Y-up: rotate Z-up fish (x,y,z) -> (x, z, -y)."""
    return np.stack([v[..., 0], v[..., 2], -v[..., 1]], axis=-1)


def export_gltf(fish, path) -> List[str]:
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)

    blob = bytearray()          # single embedded buffer
    buffer_views = []
    accessors = []
    images = []
    textures = []
    materials = []
    meshes = []
    nodes = []

    def add_view(data: bytes, target=None):
        while len(blob) % 4:
            blob.append(0)
        off = len(blob)
        blob.extend(data)
        bv = {"buffer": 0, "byteOffset": off, "byteLength": len(data)}
        if target:
            bv["target"] = target
        buffer_views.append(bv)
        return len(buffer_views) - 1

    def add_accessor(arr: np.ndarray, atype, comp, target=None, minmax=False):
        arr = np.ascontiguousarray(arr)
        view = add_view(arr.tobytes(), target=target)
        acc = {"bufferView": view, "componentType": comp,
               "count": len(arr), "type": atype}
        if minmax:
            acc["min"] = [float(x) for x in arr.min(0)]
            acc["max"] = [float(x) for x in arr.max(0)]
        accessors.append(acc)
        return len(accessors) - 1

    mat_index = {}
    for mat in ("skin", "fin", "eye"):
        tex = getattr(fish, f"{mat}_texture", None)
        pbr = {"metallicFactor": 0.0,
               "roughnessFactor": 0.45 if mat != "fin" else 0.7}
        if mat == "fin":
            pbr["baseColorFactor"] = [1.0, 1.0, 1.0, 0.85]
        if tex is not None:
            img_bytes = _png_bytes(tex)
            bv = add_view(img_bytes)
            images.append({"bufferView": bv, "mimeType": "image/png"})
            textures.append({"source": len(images) - 1, "sampler": 0})
            pbr["baseColorTexture"] = {"index": len(textures) - 1}
        else:
            c = _FALLBACK_COLOR[mat]
            pbr["baseColorFactor"] = [c[0], c[1], c[2], 1.0]
        materials.append({"name": mat, "pbrMetallicRoughness": pbr,
                          "alphaMode": "BLEND" if mat == "fin" else "OPAQUE"})
        mat_index[mat] = len(materials) - 1

    for name, m, _tex in _parts(fish):
        pos = _gltf_texcoord(m.positions.astype(np.float32))
        nrm = (_gltf_texcoord(m.normals.astype(np.float32))
               if m.normals is not None else None)
        prim = {
            "attributes": {
                "POSITION": add_accessor(pos, "VEC3", 5126,
                                         target=34962, minmax=True),
            },
            "material": mat_index.get(m.material, 0),
        }
        if nrm is not None:
            prim["attributes"]["NORMAL"] = add_accessor(
                nrm, "VEC3", 5126, target=34962)
        if m.uvs is not None:
            uv = np.ascontiguousarray(m.uvs.astype(np.float32))
            prim["attributes"]["TEXCOORD_0"] = add_accessor(
                uv, "VEC2", 5126, target=34962)
        idx = np.ascontiguousarray(m.faces.reshape(-1).astype(np.uint32))
        prim["indices"] = add_accessor(idx, "SCALAR", 5125, target=34963)
        meshes.append({"name": name, "primitives": [prim]})
        nodes.append({"name": name, "mesh": len(meshes) - 1})

    while len(blob) % 4:
        blob.append(0)
    gltf = {
        "asset": {"version": "2.0",
                  "generator": "frontier.fish procedural exporter"},
        "scene": 0,
        "scenes": [{"nodes": list(range(len(nodes)))}],
        "nodes": nodes,
        "meshes": meshes,
        "materials": materials,
        "textures": textures,
        "images": images,
        "samplers": [{"magFilter": 9729, "minFilter": 9987,
                      "wrapS": 10497, "wrapT": 10497}],
        "buffers": [{"byteLength": len(blob),
                     "uri": "data:application/octet-stream;base64,"
                            + base64.b64encode(bytes(blob)).decode()}],
        "bufferViews": buffer_views,
        "accessors": accessors,
    }
    import json
    with open(path, "w") as f:
        json.dump(gltf, f, separators=(",", ":"))
    return [str(path)]


# --------------------------------------------------------------------------- #
# PLY (ascii, merged)
# --------------------------------------------------------------------------- #
def export_ply(fish, path) -> List[str]:
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    parts = list(_parts(fish))
    n_v = sum(len(m) for _, m, _ in parts)
    n_f = sum(m.n_faces for _, m, _ in parts)
    with open(path, "w") as f:
        f.write("ply\nformat ascii 1.0\n")
        f.write(f"comment procedural fish {getattr(fish, 'species', '')} "
                f"seed={getattr(fish, 'seed', '')}\n")
        f.write(f"element vertex {n_v}\n")
        f.write("property float x\nproperty float y\nproperty float z\n")
        f.write("property float nx\nproperty float ny\nproperty float nz\n")
        f.write("property float s\nproperty float t\n")
        f.write(f"element face {n_f}\n")
        f.write("property list uchar int vertex_indices\n")
        f.write("property uchar material\nend_header\n")
        mat_ids = {"skin": 0, "fin": 1, "eye": 2}
        off = 0
        for _name, m, _tex in parts:
            pos, nrm, uv = m.positions, m.normals, m.uvs
            for i in range(len(m)):
                p = pos[i]
                n = nrm[i] if nrm is not None else (0, 0, 1)
                t = uv[i] if uv is not None else (0, 0)
                f.write(f"{p[0]:.6f} {p[1]:.6f} {p[2]:.6f} "
                        f"{n[0]:.5f} {n[1]:.5f} {n[2]:.5f} "
                        f"{t[0]:.5f} {t[1]:.5f}\n")
            off += len(m)
        off = 0
        for _name, m, _tex in parts:
            mid = mat_ids.get(m.material, 0)
            for tri in m.faces:
                f.write(f"3 {tri[0]+off} {tri[1]+off} {tri[2]+off} {mid}\n")
            off += len(m)
    return [str(path)]


# --------------------------------------------------------------------------- #
# STL (binary, merged)
# --------------------------------------------------------------------------- #
def export_stl(fish, path) -> List[str]:
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    tris = []
    for _name, m, _tex in _parts(fish):
        p = m.positions
        for tri in m.faces:
            a, b, c = p[tri[0]], p[tri[1]], p[tri[2]]
            n = np.cross(b - a, c - a)
            ln = np.linalg.norm(n)
            n = n / ln if ln > 1e-12 else np.zeros(3)
            tris.append((n, a, b, c))
    name = f"fish_{getattr(fish, 'species', 'x')}".encode()[:80]
    with open(path, "wb") as f:
        f.write(name.ljust(80, b"\0"))
        f.write(struct.pack("<I", len(tris)))
        for n, a, b, c in tris:
            f.write(struct.pack("<3f", *n))
            f.write(struct.pack("<3f", *a))
            f.write(struct.pack("<3f", *b))
            f.write(struct.pack("<3f", *c))
            f.write(struct.pack("<H", 0))
    return [str(path)]


def export_all(fish, out_dir, name=None) -> Dict[str, List[str]]:
    """Export OBJ, glTF, PLY and STL for a fish into ``out_dir``."""
    out = Path(out_dir)
    out.mkdir(parents=True, exist_ok=True)
    name = name or f"{str(getattr(fish, 'species', 'fish')).lower().replace(' ', '_')}_s{getattr(fish, 'seed', 0)}"
    return {
        "obj": export_obj(fish, out / f"{name}.obj"),
        "gltf": export_gltf(fish, out / f"{name}.gltf"),
        "ply": export_ply(fish, out / f"{name}.ply"),
        "stl": export_stl(fish, out / f"{name}.stl"),
    }
