// ============================================================
// Rooftop — parapet, deck, plant room bulkhead, AHUs, ducts,
// water tank, antenna, solar array. Skipped when sheared.
// ============================================================
import { B, C } from '../core/geo.js';
import { T, facadeT } from '../core/palette.js';
import { SLAB } from './structure.js';

export function buildRooftop(spec, L) {
  const { w, d, floors, ySlab, core, style } = spec;
  if (spec.sheared) return; // roof destroyed
  const y = ySlab[floors];
  const bP = facadeT(Math.max(0, floors - 1), floors) + 0.35;
  const parH = spec.type === 'tower' ? 1.35 : 1.1;

  // roof deck
  L.add('concrete', B(w - 0.4, 0.1, d - 0.4, { y: y + 0.05 }, T.roof - 0.2, 0));

  // parapet + metal cap
  for (const [bw, bd, x, z] of [
    [w + 0.3, 0.28, 0, -d / 2],
    [w + 0.3, 0.28, 0, d / 2],
    [0.28, d, -w / 2, 0],
    [0.28, d, w / 2, 0],
  ]) {
    L.add('concrete', B(bw, parH, bd, { x, y: y + parH / 2, z }, bP, 0));
    L.add('metal', B(bw + 0.12, 0.09, bd + 0.12, { x, y: y + parH + 0.045, z }, bP + 0.1, 0));
  }

  const bR = T.roof;
  // AHU units
  const units = [
    { x: core.x + core.w / 2 + 2.4, z: core.z - 1.5, w: 3.0, d: 1.9, h: 1.7 },
    { x: core.x - core.w / 2 - 2.2, z: core.z + 1.8, w: 2.4, d: 1.6, h: 1.4 },
  ];
  for (const u of units) {
    L.add('metal', B(u.w, u.h, u.d, { x: u.x, y: y + u.h / 2 + 0.1, z: u.z }, bR, 0));
    L.add('metal', C(0.55, 0.22, { x: u.x, y: y + u.h + 0.2, z: u.z }, bR + 0.1, 0)); // fan cowling
    L.add('concrete', B(u.w + 0.5, 0.18, u.d + 0.5, { x: u.x, y: y + 0.09, z: u.z }, bR - 0.1, 0)); // pad
    // duct to core
    const dx = (u.x + core.x) / 2;
    L.add('metal', B(Math.abs(u.x - core.x) + 1, 0.5, 0.7, { x: dx, y: y + 1.0, z: u.z }, bR + 0.15, 0));
  }
  // exhaust stacks
  for (const ex of [[core.x + core.w / 2 - 0.6, core.z - core.d / 2 - 0.8], [core.x - core.w / 2 + 0.6, core.z + core.d / 2 + 0.8]]) {
    L.add('metal', C(0.24, 2.2, { x: ex[0], y: y + 1.2, z: ex[1] }, bR + 0.2, 0));
    L.add('metal', C(0.34, 0.16, { x: ex[0], y: y + 2.3, z: ex[1] }, bR + 0.25, 0));
  }

  // water tank on legs (residential / mid-rise)
  if (spec.type !== 'tower' || spec.rng?.chance?.(0.4)) {
    const tx = -w / 2 + 2.6, tz = -d / 2 + 2.4;
    for (const [ox, oz] of [[-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]]) {
      L.add('metal', B(0.12, 1.6, 0.12, { x: tx + ox, y: y + 0.9, z: tz + oz }, bR + 0.1, 0));
    }
    L.add('metal', C(1.05, 1.9, { x: tx, y: y + 2.7, z: tz }, bR + 0.2, 0));
    L.add('pipe', C(0.06, 1.6, { x: tx + 0.9, y: y + 0.9, z: tz, rz: 0.25 }, bR + 0.3, 0));
  }

  // solar array
  if (spec.hasSolar) {
    for (let i = 0; i < 4; i++) {
      L.add('glass', B(2.6, 0.07, 1.5, { x: w / 2 - 3.2, y: y + 0.75, z: -d / 2 + 2.4 + i * 1.9, rx: -0.42 }, bR + 0.15, 0));
      L.add('metal', B(2.4, 0.5, 0.08, { x: w / 2 - 3.2, y: y + 0.4, z: -d / 2 + 2.0 + i * 1.9, rx: -0.42 }, bR + 0.1, 0));
    }
  }

  // antenna mast (tall towers)
  if (spec.type === 'tower') {
    const ax = core.x, az = core.z;
    const mastH = 6 + (spec.floors % 5);
    L.add('metal', C(0.09, mastH, { x: ax, y: y + spec.coreBulk + mastH / 2, z: az }, bR + 0.3, 0));
    for (let i = 1; i <= 3; i++) {
      L.add('metal', B(1.4 - i * 0.3, 0.07, 0.07, { x: ax, y: y + spec.coreBulk + 1.4 * i, z: az }, bR + 0.35, 0));
    }
    L.add('emissive', C(0.12, 0.2, { x: ax, y: y + spec.coreBulk + mastH + 0.1, z: az }, bR + 0.4, 0));
  }

  void floors; void style; void SLAB;
}
