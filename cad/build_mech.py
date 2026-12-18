#!/usr/bin/env python3
"""Build, validate, and export the "74" assault mecha using SolidArc StudioKit.

Outputs:
  cad/solidarc/Mecha_74.solidarc  — intact parametric SolidArc Sketcher v1 CAD document
                                    (validated against SketcherDocumentCodec rules)
  public/cad/mecha_74.glb         — Y-up binary glTF 2.0 with flat-PBR materials,
                                    emissive light strips, zero image textures.

Usage:
  python3 cad/build_mech.py
"""

from __future__ import annotations

import sys
import time
from pathlib import Path

CAD_DIR = Path(__file__).resolve().parent
REPO_DIR = CAD_DIR.parent
for p in (str(CAD_DIR), str(CAD_DIR / 'solidarc_kit')):
    if p not in sys.path:
        sys.path.insert(0, p)

import MeshKit  # noqa: E402
import Materials as SolidMaterials  # noqa: E402
import ValidateSolidArc  # noqa: E402

from mechs import mecha_74  # noqa: E402


def main() -> int:
    t0 = time.time()
    part = mecha_74.build()

    # 1. Intact parametric CAD document -> .solidarc (validated!)
    solid_dir = CAD_DIR / 'solidarc'
    solid_dir.mkdir(parents=True, exist_ok=True)
    arc_path = solid_dir / f'{part.Name}.solidarc'
    doc = part.Author()
    doc.Write(arc_path)
    faults, facts = ValidateSolidArc.ValidateDocument(arc_path)
    faults.extend(part.CheckRig())

    # 2. Every solid must be closed / watertight
    leaks = mecha_74.check_open_solids(part)
    if leaks:
        faults.append(f'{len(leaks)} open solid(s): {", ".join(leaks[:8])}')

    # 3. Runtime mesh -> public/cad/mecha_74.glb (Y-up, flat PBR, rigged=static pose)
    glb_dir = REPO_DIR / 'public' / 'cad'
    glb_dir.mkdir(parents=True, exist_ok=True)
    glb_path = glb_dir / 'mecha_74.glb'
    mesh = part.Tessellate()
    verts, tris = MeshKit.WriteBinaryGltf(mesh, SolidMaterials.StudioFinishes,
                                          glb_path, part.Name, CreaseAngle=42.0)
    low, high = mesh.Bounds()

    arc_kb = arc_path.stat().st_size / 1024.0
    glb_kb = glb_path.stat().st_size / 1024.0

    print('SolidArc CAD -> Mecha 74 build')
    print('-' * 78)
    print(f'  bodies      : {facts.get("Bodies", len(part.Solids))}')
    print(f'  steps       : {facts.get("Steps", 0)}')
    print(f'  parameters  : {facts.get("Parameters", 0)}')
    print(f'  triangles   : {tris:,}')
    print(f'  vertices    : {verts:,}')
    print(f'  bounds (m)  : x [{low[0]:+.2f}, {high[0]:+.2f}]  '
          f'y [{low[1]:+.2f}, {high[1]:+.2f}]  z [{low[2]:+.2f}, {high[2]:+.2f}]')
    print(f'  .solidarc   : {arc_path.relative_to(REPO_DIR)} ({arc_kb:.1f} KB)')
    print(f'  .glb        : {glb_path.relative_to(REPO_DIR)} ({glb_kb:.1f} KB)')
    print(f'  elapsed     : {time.time() - t0:.1f} s')
    print('-' * 78)
    if faults:
        for f in faults:
            print(f'  ! {f}')
        print(f'FAILED with {len(faults)} fault(s).')
        return 1
    print('OK — .solidarc passed decoder validation and all solids are closed/watertight.')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
