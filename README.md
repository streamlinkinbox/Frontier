# Frontier Fish — procedural 3D sea-fish generator

A Python library that **procedurally generates realistic, detailed 3D fish
meshes** — bodies, fins, scales, eyes and painted skin patterns —
parameterized by *species* and *seed*. Ships with 12 species (shark, koi,
tigerfish, exotic reef fish …), four export formats, a software preview
renderer and an interactive WebGL viewer.

![species gallery](docs/species.png)

## Features

- **Anatomically-shaped bodies** — lofted superellipse cross-sections along a
  smooth, overshoot-free profile envelope (fusiform tuna, deep-bodied koi,
  slender eel …), with a flattened belly, gentle spine arch and optional
  **geometric scale relief** that matches the painted scale texture.
- **Species-driven fin layout** — caudal (forked / lunate / rounded /
  heterocercal), dorsal, anal, paired pectorals and pelvics, all placed on the
  actual body surface from the same envelope that shapes the body.
- **Procedural skin textures** (analytic, seamless) — countershading, vertical
  bars, longitudinal stripes, spots, scale tessellation, gill slits,
  mottling, iridescence; plus ray-striated translucent fin membranes and
  iris/pupil eye textures.
- **Seeded & deterministic** — the same species + seed always yields the
  same fish; different seeds vary spot placement, mottling and relief.
- **Export** — Wavefront **OBJ** (+MTL + PNG textures), embedded **glTF 2.0**
  (PBR base-color textures), **PLY** (positions/normals/UVs/material ids)
  and binary **STL**.
- **Preview renderer** — a dependency-free software rasteriser (numpy only)
  writes PNG previews; no GPU required.
- **Interactive web viewer** — `python -m frontier.fish viewer` serves a
  bundled WebGL viewer: orbit controls, species/seed picker, live
  regeneration and one-click download of every format. No CDN / npm needed.

![shark](docs/shark.png)

## Install

```bash
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install numpy                # the only runtime dependency
```

Run from the repository root (the package is `frontier.fish`).

## Quick start (Python)

```python
from frontier.fish import generate, export_all

fish = generate("shark", seed=42)          # species + seed -> full fish
print(fish.stats())                        # vertex / face counts

export_all(fish, "out/")                   # writes .obj .gltf .ply .stl
                                           # (+ .mtl and PNG textures for OBJ)

scene = fish.to_scene()                    # parts for a renderer
# each part: body, fins, eyes — Mesh objects with positions/normals/uvs/faces
```

## Quick start (CLI)

```bash
python -m frontier.fish list                       # available species
python -m frontier.fish preview shark --seed 42 -o shark.png
python -m frontier.fish gen koi --seed 7 -o out/   # OBJ+glTF+PLY+STL
python -m frontier.fish gallery -o gallery.png     # contact sheet, all species
python -m frontier.fish viewer --port 8765         # interactive WebGL viewer
```

## Species

| key | species | notes |
|---|---|---|
| `shark` | Great White Shark | countershading, gill slits, forked heterocercal tail |
| `koi` | Koi | deep body, red patchwork, big scales |
| `tigerfish` | Tigerfish | vertical bars, red fins, gill slits |
| `clownfish` | Clownfish | orange with white bands |
| `angelfish` | Angelfish | very deep body, sickle dorsal/anal |
| `blue_tang` | Blue Tang | blue with dark longitudinal stripe |
| `lionfish` | Lionfish | bold bars, long sickle fins |
| `mandarinfish` | Mandarinfish | orange/blue with blue spots, iridescence |
| `tuna` | Bluefin Tuna | fusiform, lunate tail, dark back |
| `goldfish` | Goldfish | deep body, orange, big scales |
| `pufferfish` | Pufferfish | round body, spotted |
| `eel` | Moray Eel | elongated, arched body, long-based fins |

Any species can be regenerated with a different `seed` for individual
variation (spot layout, mottling, scale jitter).

## Design decisions & conventions

- **Language/stack:** Python 3 + **numpy only** — no scipy/PIL/OpenGL
  required anywhere (renderer, exporters and viewer server are all
  stdlib+numpy). The web viewer renders with raw WebGL in the browser.
- **Coordinate system:** `+X` = forward (head), `+Y` = fish's left (lateral),
  `+Z` = up (dorsal). Standard length ≈ 1.0 units by default.
- **Cross-sections:** superellipse; exponent `n≈2` round, `>3` boxy.
- **Body parameterization:** `BodySpec` controls depth profile
  (peduncle → max → snout), width fractions, belly flattening, spine arch,
  profile shaping exponents and scale relief.
- **Material groups:** every mesh is tagged `skin` / `fin` / `eye`; exporters
  and renderers group by that tag (OBJ `usemtl`, glTF materials, …).
- **glTF** output is Y-up (rotated −90° about X) per the spec; OBJ/PLY/STL
  keep the native Z-up coordinates.
- **Texture space:** `u` wraps around the body (θ = 2π·u, seamless), `v`
  runs tail→head. Patterns are analytic functions of `(u, v, θ)` so they
  tile without seams (noise is embedded on a circle in `u`).

## Architecture

```
frontier/fish/
  geometry.py    math helpers: superellipse, smoothstep, grid/wrap/fan faces, matrices
  noise.py       seeded value-noise / fbm / domain warp (deterministic)
  mesh.py        Mesh: positions, faces, normals, uvs, merge/transform
  body.py        BodySpec + lofted body generator (+ scale relief)
  fins.py        fin outlines (triangular/sickle/rounded/forked/lunate) + layouts
  eyes.py        eyeballs with iris/pupil textures
  materials.py   SkinPattern (countershade/bars/spots/scales/gills/…) + fin textures
  species.py     declarative species table (the one place to add species)
  procedural.py  generate(species, seed) -> FishResult
  render.py      software rasteriser -> PNG previews
  export.py      OBJ / glTF / PLY / STL
  viewer.py      WebGL web viewer (stdlib http server)
  __main__.py    CLI
tests/test_fish.py   10 tests: integrity, determinism, profile, exporters, render
```

### Adding a species

Add one entry to `SPECIES` in `frontier/fish/species.py`:

```python
def _myfish():
    return {
        "name": "My Fish",
        "body": BodySpec(length=1.0, max_depth=0.3, ...),
        "skin": SkinPattern(dorsal=(...), bars=5, ...),
        "fins": {"caudal": {...}, "dorsal": {...}, ...},
        "fin_material": FinMaterial(...),
        "eye": EyeSpec(...),
    }
SPECIES["myfish"] = _myfish()
```

That's it — generation, textures, rendering, the viewer and all four
exporters pick it up automatically.

## Tests

```bash
python tests/test_fish.py        # plain python, no test runner needed
# or: pytest tests/
```

Covers: registry, generation of every species (finite geometry, valid
indices, unit normals), seed determinism, body profile shape, outward
normals, eye pairing/orientation, all four exporters (counts, byte
layout, glTF buffer bounds), render coverage and symmetry.

![koi](docs/koi.png)
![tigerfish](docs/tigerfish.png)
