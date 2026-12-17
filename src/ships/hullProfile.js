import { clamp, smoothstep } from '../core/noise.js';

/** Smooth (Catmull-Rom-ish) interpolation through [x, y] samples. */
export function curve(samples) {
  const n = samples.length;
  return function (t) {
    if (t <= samples[0][0]) return samples[0][1];
    if (t >= samples[n - 1][0]) return samples[n - 1][1];
    let i = 0;
    while (i < n - 2 && t > samples[i + 1][0]) i++;
    const p0 = samples[Math.max(0, i - 1)];
    const p1 = samples[i];
    const p2 = samples[i + 1];
    const p3 = samples[Math.min(n - 1, i + 2)];
    const span = p2[0] - p1[0];
    const u = clamp((t - p1[0]) / span, 0, 1);
    const m1 = ((p2[1] - p0[1]) / Math.max(1e-5, p2[0] - p0[0])) * span;
    const m2 = ((p3[1] - p1[1]) / Math.max(1e-5, p3[0] - p1[0])) * span;
    const u2 = u * u;
    const u3 = u2 * u;
    return (
      (2 * u3 - 3 * u2 + 1) * p1[1] +
      (u3 - 2 * u2 + u) * m1 +
      (-2 * u3 + 3 * u2) * p2[1] +
      (u3 - u2) * m2
    );
  };
}

/**
 * 16th–17th century galleon. Round-bilged section, tumblehome, raked stem,
 * overhanging counter stern. Local space: keel plane y≈0, length along X.
 */
export function makeGalleonHull() {
  const L = 46.0;
  const B = 11.8;
  const x0 = -L * 0.5;
  const x1 = L * 0.5;

  const beam = curve([
    [0.0, 0.80], [0.10, 0.905], [0.22, 0.965], [0.38, 0.995], [0.52, 1.0],
    [0.64, 0.975], [0.75, 0.9], [0.84, 0.78], [0.9, 0.62], [0.96, 0.33], [1.0, 0.06],
  ]);
  const keelY = curve([
    [0.0, 1.55], [0.05, 0.9], [0.12, 0.35], [0.22, 0.09], [0.4, 0.0],
    [0.62, 0.0], [0.74, 0.1], [0.84, 0.55], [0.91, 1.35], [0.96, 2.2], [1.0, 2.9],
  ]);
  const railY = curve([
    [0.0, 7.55], [0.08, 7.3], [0.18, 7.05], [0.3, 6.92], [0.45, 6.86],
    [0.6, 6.9], [0.72, 7.0], [0.82, 7.2], [0.9, 7.7], [0.96, 8.3], [1.0, 8.9],
  ]);
  const rake = curve([
    [0.0, -1.15], [0.06, -1.0], [0.16, -0.6], [0.3, -0.2], [0.5, 0.0],
    [0.68, 0.1], [0.8, 0.35], [0.9, 0.95], [0.96, 1.5], [1.0, 1.85],
  ]);
  const zProf = curve([
    [0.0, 0.0], [0.05, 0.28], [0.11, 0.5], [0.18, 0.68], [0.27, 0.83],
    [0.38, 0.925], [0.5, 0.972], [0.62, 0.996], [0.7, 1.0], [0.8, 0.988],
    [0.9, 0.958], [1.0, 0.935],
  ]);

  const halfB = B * 0.5;

  function point(s, v, side = 1, target = null) {
    const sv = clamp(s, 0, 1);
    const vv = clamp(v, 0, 1);
    const ky = keelY(sv);
    const ry = railY(sv);
    const x = x0 + (x1 - x0) * sv + rake(sv) * Math.pow(vv, 1.55);
    const y = ky + (ry - ky) * vv;
    const z = halfB * beam(sv) * zProf(vv);
    if (target) return target.set(x, y, z * side);
    return { x, y, z: z * side };
  }

  function normal(s, v, side = 1, target) {
    const e = 0.0018;
    const p = point(s, v, side);
    const p1 = point(Math.min(1, s + e), v, side);
    const p0 = point(Math.max(0, s - e), v, side);
    const pv1 = point(s, Math.min(1, v + e), side);
    const pv0 = point(s, Math.max(0, v - e), side);
    const ax = p1.x - p0.x, ay = p1.y - p0.y, az = p1.z - p0.z;
    const bx = pv1.x - pv0.x, by = pv1.y - pv0.y, bz = pv1.z - pv0.z;
    let nx = ay * bz - az * by;
    let ny = az * bx - ax * bz;
    let nz = ax * by - ay * bx;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len; ny /= len; nz /= len;
    // Orient outward from the section centre.
    const cy = (keelY(s) + railY(s)) * 0.5;
    const rx = p.x - (x0 + (x1 - x0) * s);
    const ry2 = p.y - cy;
    if (nx * rx + ny * ry2 + nz * p.z < 0) { nx = -nx; ny = -ny; nz = -nz; }
    if (target) return target.set(nx, ny, nz);
    return { x: nx, y: ny, z: nz };
  }

  const deckV = 0.80;
  const deckY = (s) => keelY(s) + (railY(s) - keelY(s)) * deckV;

  return { kind: 'galleon', L, B, halfB, x0, x1, beam, keelY, railY, rake, point, normal, deckV, deckY, draft: 4.3 };
}

/**
 * Modern handysize bulk carrier. Flat bottom with bilge radius, near-vertical
 * sides, small flare, raked bow with bulbous forefoot, transom stern.
 */
export function makeFreighterHull() {
  const L = 128.0;
  const B = 21.5;
  const x0 = -L * 0.5;
  const x1 = L * 0.5;
  const halfB = B * 0.5;

  const beam = curve([
    [0.0, 0.93], [0.03, 0.985], [0.08, 1.0], [0.2, 1.0], [0.45, 1.0],
    [0.66, 1.0], [0.78, 0.995], [0.86, 0.97], [0.91, 0.9], [0.95, 0.7],
    [0.98, 0.4], [1.0, 0.1],
  ]);
  const keelY = curve([
    [0.0, 1.2], [0.04, 0.35], [0.1, 0.05], [0.2, 0.0], [0.6, 0.0],
    [0.78, 0.02], [0.86, 0.3], [0.92, 0.95], [0.96, 1.7], [1.0, 2.6],
  ]);
  const railY = curve([
    [0.0, 12.1], [0.15, 12.35], [0.4, 12.5], [0.65, 12.65], [0.8, 13.0],
    [0.9, 13.55], [0.96, 14.2], [1.0, 14.9],
  ]);
  const rake = curve([
    [0.0, -0.25], [0.1, 0.0], [0.7, 0.0], [0.85, 0.35], [0.93, 1.0], [1.0, 2.2],
  ]);

  const flatFrac = 0.855;
  const flare = 0.055;
  const yMap = curve([
    [0.0, 0.0], [0.06, 0.02], [0.14, 0.055], [0.22, 0.105], [0.3, 0.175],
    [0.45, 0.37], [0.62, 0.6], [0.8, 0.82], [1.0, 1.0],
  ]);

  function point(s, v, side = 1) {
    const sv = clamp(s, 0, 1);
    const vv = clamp(v, 0, 1);
    const ky = keelY(sv);
    const ry = railY(sv);
    const depth = ry - ky;
    const yFrac = yMap(vv);
    const y = ky + depth * yFrac;
    const local = yFrac; // height within section, 0..1
    const b = halfB * beam(sv);
    const hBilge = 0.135;
    let z;
    if (local < hBilge) {
      const u = 1 - local / hBilge;
      z = b * (flatFrac + (1 - flatFrac) * Math.sqrt(Math.max(0, 1 - u * u)));
    } else {
      z = b * (1 + flare * ((local - hBilge) / (1 - hBilge)));
    }
    const x = x0 + (x1 - x0) * sv + rake(sv) * Math.pow(vv, 2.0);
    return { x, y, z: z * side };
  }

  function normal(s, v, side = 1) {
    const e = 0.0018;
    const p = point(s, v, side);
    const p1 = point(Math.min(1, s + e), v, side);
    const p0 = point(Math.max(0, s - e), v, side);
    const pv1 = point(s, Math.min(1, v + e), side);
    const pv0 = point(s, Math.max(0, v - e), side);
    const ax = p1.x - p0.x, ay = p1.y - p0.y, az = p1.z - p0.z;
    const bx = pv1.x - pv0.x, by = pv1.y - pv0.y, bz = pv1.z - pv0.z;
    let nx = ay * bz - az * by;
    let ny = az * bx - ax * bz;
    let nz = ax * by - ay * bx;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len; ny /= len; nz /= len;
    const cy = (keelY(s) + railY(s)) * 0.5;
    const rx = p.x - (x0 + (x1 - x0) * s);
    const ry2 = p.y - cy;
    if (nx * rx + ny * ry2 + nz * p.z < 0) { nx = -nx; ny = -ny; nz = -nz; }
    return { x: nx, y: ny, z: nz };
  }

  const deckV = 0.885;
  const deckY = (s) => keelY(s) + (railY(s) - keelY(s)) * yMap(deckV);

  return {
    kind: 'freighter', L, B, halfB, x0, x1, beam, keelY, railY, rake,
    point, normal, deckY, deckV, draft: 8.6, flatFrac, yMap,
  };
}

/** v parameter whose centre-of-section height equals y (numerical inverse). */
export function vAtY(hull, s, y) {
  let lo = 0, hi = 1;
  for (let i = 0; i < 32; i++) {
    const mid = (lo + hi) * 0.5;
    if (hull.point(s, mid, 1).y < y) lo = mid; else hi = mid;
  }
  return (lo + hi) * 0.5;
}

/** Deck edge point at station s, side ±1. */
export function railPoint(hull, s, side) {
  return hull.point(s, 1, side);
}

/** A point on the deck plane at station s and half-beam fraction u∈[-1,1]. */
export function deckPoint(hull, s, u, out) {
  const v = hull.deckV;
  const p = hull.point(s, v, 1);
  const x = p.x;
  const y = hull.deckY(s) - 0.05;
  const z = p.z * u;
  return out ? out.set(x, y, z) : { x, y, z };
}

export { smoothstep };
