"""
Tests for frontier.fish.

Run with pytest (``pytest tests/``) or plain python (``python tests/test_fish.py``).
Only numpy + stdlib required.
"""
from __future__ import annotations

import json
import struct
import sys
import tempfile
import zipfile
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from frontier.fish import (  # noqa: E402
    SPECIES,
    export_all,
    export_gltf,
    export_obj,
    export_ply,
    export_stl,
    generate,
    get_species,
    list_species,
)


def test_species_registry():
    assert len(SPECIES) >= 10
    for key in list_species():
        sp = get_species(key)
        assert "body" in sp and "skin" in sp and "fins" in sp
    try:
        get_species("dragon")
        raise AssertionError("expected KeyError")
    except KeyError:
        pass


def test_generate_all_species():
    for key in list_species():
        fish = generate(key, seed=3, n_u=48, n_theta=32, texture_size=64)
        st = fish.stats()
        assert st["vertices"] > 1000, key
        assert st["fins"] >= 5, key
        assert st["eyes"] == 2, key
        for m in fish.all_meshes():
            assert np.isfinite(m.positions).all(), f"{key}: non-finite pos"
            assert np.isfinite(m.normals).all(), f"{key}: non-finite nrm"
            assert (m.faces >= 0).all() and \
                   (m.faces < len(m.positions)).all(), f"{key}: bad indices"
            ln = np.linalg.norm(m.normals, axis=1)
            assert np.allclose(ln, 1.0, atol=1e-3), f"{key}: normals not unit"
        assert fish.skin_texture.shape == (64, 64, 4)
        assert fish.fin_texture.shape[2] == 4


def test_determinism_and_seed_variance():
    a = generate("koi", seed=11, n_u=40, n_theta=28, texture_size=64)
    b = generate("koi", seed=11, n_u=40, n_theta=28, texture_size=64)
    assert np.array_equal(a.body.positions, b.body.positions)
    assert np.array_equal(a.skin_texture, b.skin_texture)
    c = generate("koi", seed=12, n_u=40, n_theta=28, texture_size=64)
    assert not np.array_equal(a.skin_texture, c.skin_texture)


def test_body_profile_shape():
    fish = generate("shark", seed=1, n_u=64, n_theta=40, texture_size=32,
                    relief=False)
    b = fish.body
    nu, nt = 64, 40
    P = b.positions[:nu * nt].reshape(nu, nt, 3)
    depth = P[..., 2].max(1) - P[..., 2].min(1)
    u = np.linspace(0, 1, nu)
    # deepest around 30-50% from tail, snout thin, peduncle thin
    i_max = int(np.argmax(depth))
    assert 0.2 < u[i_max] < 0.55, f"max depth at u={u[i_max]:.2f}"
    assert depth[-1] < 0.35 * depth.max(), "snout not thin enough"
    assert depth[0] < 0.55 * depth.max(), "peduncle too thick"
    # head-to-tail monotone x
    assert P[-1, :, 0].mean() > P[0, :, 0].mean()


def test_outward_normals_body():
    fish = generate("tuna", seed=2, n_u=48, n_theta=32, texture_size=32,
                    relief=False)
    b = fish.body
    nu, nt = 48, 32
    P = b.positions[:nu * nt].reshape(nu, nt, 3)
    N = b.normals[:nu * nt].reshape(nu, nt, 3)
    axis = np.zeros_like(P)
    axis[..., 0] = P[..., 0]
    rad = P - axis
    rad /= np.linalg.norm(rad, axis=-1, keepdims=True)
    dot = np.einsum("...i,...i->...", N, rad)
    assert dot.mean() > 0.7, f"normals not outward: {dot.mean():.2f}"


def test_eyes_outward_and_paired():
    fish = generate("koi", seed=5, n_u=40, n_theta=28, texture_size=32)
    left, right = fish.eyes
    for e, side in ((left, +1), (right, -1)):
        c = e.positions.mean(0)
        rad = e.positions - c
        rad /= np.linalg.norm(rad, axis=1, keepdims=True)
        dot = np.einsum("ij,ij->i", e.normals, rad)
        assert dot.mean() > 0.9, "eye normals inward"
        assert side * c[1] > 0, "eye on wrong side"


def test_exporters():
    fish = generate("clownfish", seed=9, n_u=48, n_theta=32, texture_size=64)
    with tempfile.TemporaryDirectory() as td:
        files = export_all(fish, td)
        # OBJ
        obj = Path(files["obj"][0])
        txt = obj.read_text()
        n_v = sum(1 for l in txt.splitlines() if l.startswith("v "))
        n_f = sum(1 for l in txt.splitlines() if l.startswith("f "))
        assert n_v == sum(len(m) for m in fish.all_meshes())
        assert n_f == sum(m.n_faces for m in fish.all_meshes())
        assert "mtllib" in txt
        # glTF
        g = json.loads(Path(files["gltf"][0]).read_text())
        import base64
        raw = base64.b64decode(g["buffers"][0]["uri"].split(",", 1)[1])
        assert len(raw) == g["buffers"][0]["byteLength"]
        assert len(g["meshes"]) == len(fish.all_meshes())
        # POSITION accessor bounds inside buffer
        for acc in g["accessors"]:
            bv = g["bufferViews"][acc["bufferView"]]
            assert bv["byteOffset"] + bv["byteLength"] <= len(raw)
        # PLY
        head = Path(files["ply"][0]).read_text().split("end_header")[0]
        assert "format ascii 1.0" in head
        # STL
        d = Path(files["stl"][0]).read_bytes()
        n = struct.unpack("<I", d[80:84])[0]
        assert n == sum(m.n_faces for m in fish.all_meshes())
        assert len(d) == 84 + n * 50


def test_obj_zip_texture_naming():
    fish = generate("shark", seed=1, n_u=40, n_theta=28, texture_size=32)
    with tempfile.TemporaryDirectory() as td:
        files = export_obj(fish, Path(td) / "x.obj")
        names = [Path(p).name for p in files]
        assert "x.obj" in names and "x.mtl" in names
        assert any(n.endswith("_skin.png") for n in names)


def test_render_coverage():
    from frontier.fish.render import render_scene
    fish = generate("shark", seed=4, n_u=64, n_theta=40, texture_size=64)
    img = render_scene(fish.to_scene(), width=400, height=240,
                       azimuth=90, elevation=5, radius=2.2,
                       background=np.array([0.5, 0.5, 0.5]))
    mask = np.abs(img.astype(float) / 255 - 0.5).max(2) > 0.05
    assert 0.05 < mask.mean() < 0.8, f"odd coverage {mask.mean():.2f}"
    ys, xs = np.nonzero(mask)
    aspect = (xs.max() - xs.min()) / max(ys.max() - ys.min(), 1)
    assert aspect > 2.0, f"fish not elongated: {aspect:.1f}"


def test_render_left_right_symmetry():
    from frontier.fish.render import render_scene
    fish = generate("koi", seed=6, n_u=64, n_theta=40, texture_size=64)
    img = render_scene([{"mesh": fish.body, "texture": fish.skin_texture}],
                       width=400, height=240, azimuth=0, elevation=89.5,
                       radius=2.2, background=np.array([0.5, 0.5, 0.5]))
    mask = np.abs(img.astype(float) / 255 - 0.5).max(2) > 0.05
    # top view: fish is Y-symmetric -> mirrored mask should match well
    left = mask[:, :200]
    right = mask[:, 200:][:, ::-1]
    agree = (left == right).mean()
    assert agree > 0.95, f"top view not symmetric: {agree:.3f}"


def _run_all():
    tests = [v for k, v in sorted(globals().items()) if k.startswith("test_")]
    failed = 0
    for t in tests:
        try:
            t()
            print(f"  PASS {t.__name__}")
        except Exception as e:  # noqa: BLE001
            failed += 1
            print(f"  FAIL {t.__name__}: {e}")
    print(f"{len(tests) - failed}/{len(tests)} passed")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(_run_all())
