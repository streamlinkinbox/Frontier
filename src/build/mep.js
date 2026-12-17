// ============================================================
// MEP — the "piping" essentials: plumbing stacks, standpipes,
// sprinkler branches with drops, electrical conduit, HVAC ducts.
// Rises climb story-by-story so they read in the build sequence.
// ============================================================
import { B, C } from '../core/geo.js';
import { mepT } from '../core/palette.js';
import { SLAB } from './structure.js';

export function buildMEP(spec, L) {
  const { w, d, floors, maxFloor, ySlab, storyH, core, rng } = spec;
  const mf = maxFloor;

  // riser positions beside the core
  const rx = core.x + core.w / 2 + 0.55;
  const rzs = [core.z - 0.9, core.z, core.z + 0.9];

  for (let i = 0; i < mf; i++) {
    const y0 = ySlab[i];
    const y1 = ySlab[i + 1] - SLAB;
    const b = mepT(i, floors);
    const bh = y1 - y0;

    // --- vertical stacks (one segment per story) ---
    L.add('pipe', C(0.075, bh, { x: rx, y: (y0 + y1) / 2, z: rzs[0] }, b, 0));        // domestic water
    L.add('pipeRed', C(0.06, bh, { x: rx, y: (y0 + y1) / 2, z: rzs[2] }, b, 0));      // standpipe / fire
    L.add('metal', C(0.035, bh, { x: rx, y: (y0 + y1) / 2, z: rzs[1] }, b + 0.05, 0));// conduit riser

    // --- horizontal branches across the floor ---
    const branchY = y0 + bh - 0.45;
    const runLen = d * 0.62;
    const runZ = core.z - d * 0.12;
    L.add('pipe', C(0.05, runLen, { x: rx - 0.6, y: branchY, z: runZ, rx: Math.PI / 2 }, b + 0.1, 0));
    L.add('pipeRed', C(0.04, runLen * 0.9, { x: rx - 1.1, y: branchY + 0.28, z: runZ + 0.4, rx: Math.PI / 2 }, b + 0.15, 0));
    // sprinkler drops
    const drops = Math.max(2, Math.round(runLen / 3));
    for (let k = 0; k <= drops; k++) {
      const z = runZ - runLen / 2 + (k / drops) * runLen;
      L.add('pipeRed', C(0.022, 0.5, { x: rx - 1.1, y: branchY + 0.03, z: z + 0.4 }, b + 0.2, 0));
    }
    // branch duct
    L.add('metal', B(0.5, 0.32, d * 0.5, { x: rx - 1.7, y: branchY + 0.62, z: core.z }, b + 0.15, 0));
    L.add('metal', B(w * 0.4, 0.3, 0.45, { x: core.x - w * 0.18, y: branchY + 0.62, z: core.z - d * 0.2 }, b + 0.2, 0));

    // electrical cable tray along the corridor side
    if (i % 2 === 0) {
      L.add('metal', B(0.34, 0.08, d * 0.4, { x: core.x + core.w / 2 + 1.4, y: branchY + 0.9, z: core.z }, b + 0.25, 0));
    }

    // ground floor: exposed lobby services
    if (i === 0) {
      L.add('pipe', C(0.06, w - 3, { x: 0, y: y0 + groundHSafe(spec) - 1.1, z: -d * 0.3, rz: Math.PI / 2 }, b + 0.05, 0));
    }
  }

  // drain line into the foundation
  if (mf >= 1) {
    L.add('pipe', C(0.09, 2.4, { x: rx, y: ySlab[0] - 0.9, z: rzs[0] }, mepT(0, floors) + 0.3, 0));
  }

  void w; void rng; void storyH;
}

function groundHSafe(spec) {
  return spec.groundH;
}
