// ---------------------------------------------------------------------------
// terrainField.js — the height field, defined as DATA so the JavaScript mesh
// generator and the WGSL water-shader mirror can never drift apart:
//   terrainHeightWGSL() emits WGSL source generated from the same term list.
// Everything is a sum of sines / smoothsteps / gaussian bumps -> exact mirror.
// Water level is y = 0. The strait runs along Z; land is |x| > ~880.
// ---------------------------------------------------------------------------

import { clamp } from './math.js';

// Coastline meander: offsets the shoreline along z. (x-terms are 0.)
export const COAST_TERMS = [
  { a: 90, fx: 0, fz: 0.0016, p: 2.1 },
  { a: 55, fx: 0, fz: 0.00071, p: -0.7 },
  { a: 26, fx: 0, fz: 0.0033, p: 0.9 },
];

// Rolling hill terms: h += a * sin(fx*x + fz*z + p)
export const HILL_TERMS = [
  { a: 40, fx: 0.0021, fz: 0.0018, p: -0.9 },
  { a: 26, fx: 0.0043, fz: 0.0037, p: 1.7 },
  { a: 17, fx: 0.0091, fz: 0.0077, p: -2.2 },
  { a: 11, fx: 0.017, fz: 0.013, p: 0.5 },
  { a: 7, fx: 0.031, fz: 0.026, p: 3.1 },
  { a: 3.2, fx: 0.052, fz: 0.047, p: -1.1 },
  { a: 13, fx: 0.0032, fz: 0.0051, p: 2.6 },
];

// gaussian bumps that guarantee ground behind the tunnel portals / anchorages
export const BUMP_TERMS = [
  { a: 62, cx: 1135, s: 95 },
  { a: 30, cx: 990, s: 70 },
];

const SHORE_X = 880;      // nominal shoreline |x|
const CHANNEL_FLOOR = -12;

export function coastOffset(z) {
  let v = 0;
  for (const t of COAST_TERMS) v += t.a * Math.sin(t.fz * z + t.p);
  return v;
}

export function terrainHeightJS(x, z) {
  const ax = Math.abs(x);
  const d = ax - SHORE_X - coastOffset(z);          // >0 inland

  // base land ramp: headland -> hills
  let h = 150 * sstep(0, 320, d) + 120 * sstep(260, 950, d);

  // rolling hills, amplitude grows inland
  const inland = sstep(-20, 240, d) * sstep(-30, 60, d);
  let hills = 0;
  for (const t of HILL_TERMS) hills += t.a * Math.sin(t.fx * x + t.fz * z + t.p);
  h += hills * (0.3 + 0.7 * inland);

  // bumps (portal hills)
  for (const b of BUMP_TERMS) {
    const t = (ax - b.cx - coastOffset(z) * 0.2) / b.s;
    h += b.a * Math.exp(-t * t);
  }

  // channel floor with gentle ripples
  const ch = CHANNEL_FLOOR + 3 * Math.sin(x * 0.004) * Math.cos(z * 0.003);

  const land = sstep(-40, 30, d);
  return ch * (1 - land) + Math.max(h, 0.4) * land;
}

export function terrainSlopeJS(x, z) {
  const e = 6;
  const hx = terrainHeightJS(x + e, z) - terrainHeightJS(x - e, z);
  const hz = terrainHeightJS(x, z + e) - terrainHeightJS(x, z - e);
  return Math.hypot(hx, hz) / (2 * e);
}

function sstep(e0, e1, x) {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

const f = (n) => {
  // emit a float literal WGSL likes
  const s = Number(n).toFixed(7).replace(/0+$/, '').replace(/\.$/, '.0');
  return s.includes('.') ? s : s + '.0';
};

// Emit WGSL implementing the exact same height field (used by water shader).
export function terrainHeightWGSL(fnName = 'terrainHeight') {
  const coast = COAST_TERMS.map((t) => `  v += ${f(t.a)} * sin(${f(t.fz)} * z + ${f(t.p)});`).join('\n');
  const hills = HILL_TERMS.map((t) => `  v += ${f(t.a)} * sin(${f(t.fx)} * x + ${f(t.fz)} * z + ${f(t.p)});`).join('\n');
  const bumps = BUMP_TERMS.map((b) =>
    `  { let t = (abs(x) - ${f(b.cx)} - coast * 0.2) / ${f(b.s)}; v += ${f(b.a)} * exp(-t * t); }`
  ).join('\n');
  return `
fn terrainCoast(z: f32) -> f32 {
  var v = 0.0;
${coast}
  return v;
}

fn terrainHeight(x: f32, z: f32) -> f32 {
  let coast = terrainCoast(z);
  let d = abs(x) - ${f(SHORE_X)} - coast;
  var h = 150.0 * smoothstep(0.0, 320.0, d) + 120.0 * smoothstep(260.0, 950.0, d);
  let inland = smoothstep(-20.0, 240.0, d) * smoothstep(-30.0, 60.0, d);
  var v = 0.0;
${hills}
  h += v * (0.3 + 0.7 * inland);
${bumps}
  let ch = ${f(CHANNEL_FLOOR)} + 3.0 * sin(x * 0.004) * cos(z * 0.003);
  let land = smoothstep(-40.0, 30.0, d);
  return ch * (1.0 - land) + max(h, 0.4) * land;
}
`;
}