"""
Command-line interface.

Examples
--------
    python -m frontier.fish list
    python -m frontier.fish preview shark --seed 42 -o shark.png
    python -m frontier.fish gen koi --seed 7 --out out/ --formats obj,gltf,ply,stl
    python -m frontier.fish gallery -o gallery.png
    python -m frontier.fish viewer --port 8765
"""
from __future__ import annotations

import argparse
import sys
from pathlib import Path

from .procedural import generate
from .species import list_species


def _cmd_list(_args):
    for s in list_species():
        print(s)
    return 0


def _cmd_preview(args):
    import numpy as np
    from .render import render_scene, write_png
    fish = generate(args.species, seed=args.seed, n_u=args.nu,
                    n_theta=args.nt, texture_size=args.texture)
    img = render_scene(fish.to_scene(), width=args.width, height=args.height,
                       azimuth=args.azimuth, elevation=args.elevation,
                       radius=args.radius)
    out = Path(args.out or f"{args.species}_s{args.seed}.png")
    write_png(out, np.dstack([img, np.full(img.shape[:2], 255, np.uint8)]))
    print(f"wrote {out}")
    return 0


def _cmd_gen(args):
    from .export import export_all
    fish = generate(args.species, seed=args.seed, n_u=args.nu,
                    n_theta=args.nt, texture_size=args.texture)
    formats = [f.strip() for f in args.formats.split(",") if f.strip()]
    out = Path(args.out or "out")
    written = export_all(fish, out)
    total = 0
    for fmt in formats:
        for p in written.get(fmt, []):
            size = Path(p).stat().st_size
            total += size
            print(f"  {fmt:5s} {p}  ({size:,} bytes)")
    if args.formats != "obj,gltf,ply,stl":
        pass  # export_all always writes all; report the requested subset above
    print(f"stats: {fish.stats()}")
    return 0


def _cmd_gallery(args):
    import numpy as np
    from .render import render_scene, write_png
    species = list_species()
    cols = 3
    rows = (len(species) + cols - 1) // cols
    w, h = args.cell_width, args.cell_height
    sheet = np.zeros((rows * h, cols * w, 3), np.uint8)
    for i, sp in enumerate(species):
        fish = generate(sp, seed=args.seed, n_u=90, n_theta=48,
                        texture_size=256)
        img = render_scene(fish.to_scene(), width=w, height=h,
                           azimuth=90, elevation=3, radius=2.15,
                           target=(0, -0.08, 0))
        r, c = divmod(i, cols)
        sheet[r * h:(r + 1) * h, c * w:(c + 1) * w] = img
        print(f"  rendered {sp}", flush=True)
    out = Path(args.out or "gallery.png")
    write_png(out, np.dstack([sheet, np.full(sheet.shape[:2], 255, np.uint8)]))
    print(f"wrote {out}")
    return 0


def _cmd_viewer(args):
    from .viewer import serve
    serve(port=args.port)
    return 0


def build_parser():
    p = argparse.ArgumentParser(
        prog="frontier.fish",
        description="procedural realistic 3D sea-fish generator")
    sub = p.add_subparsers(dest="cmd", required=True)

    sub.add_parser("list", help="list available species").set_defaults(
        fn=_cmd_list)

    q = sub.add_parser("preview", help="render a preview PNG")
    q.add_argument("species", nargs="?", default="shark")
    q.add_argument("--seed", type=int, default=0)
    q.add_argument("-o", "--out", default=None)
    q.add_argument("--width", type=int, default=900)
    q.add_argument("--height", type=int, default=500)
    q.add_argument("--azimuth", type=float, default=60)
    q.add_argument("--elevation", type=float, default=18)
    q.add_argument("--radius", type=float, default=2.1)
    q.add_argument("--nu", type=int, default=110)
    q.add_argument("--nt", type=int, default=56)
    q.add_argument("--texture", type=int, default=512)
    q.set_defaults(fn=_cmd_preview)

    g = sub.add_parser("gen", help="generate + export a fish")
    g.add_argument("species", nargs="?", default="shark")
    g.add_argument("--seed", type=int, default=0)
    g.add_argument("-o", "--out", default=None)
    g.add_argument("--formats", default="obj,gltf,ply,stl")
    g.add_argument("--nu", type=int, default=110)
    g.add_argument("--nt", type=int, default=56)
    g.add_argument("--texture", type=int, default=512)
    g.set_defaults(fn=_cmd_gen)

    gl = sub.add_parser("gallery", help="contact sheet of all species")
    gl.add_argument("-o", "--out", default=None)
    gl.add_argument("--seed", type=int, default=7)
    gl.add_argument("--cell-width", type=int, default=720)
    gl.add_argument("--cell-height", type=int, default=360)
    gl.set_defaults(fn=_cmd_gallery)

    v = sub.add_parser("viewer", help="start the interactive web viewer")
    v.add_argument("--port", type=int, default=8765)
    v.set_defaults(fn=_cmd_viewer)
    return p


def main(argv=None):
    args = build_parser().parse_args(argv)
    return args.fn(args)


if __name__ == "__main__":
    sys.exit(main())
