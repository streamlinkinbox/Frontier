import * as THREE from 'three';
import { hash2, noise2, clamp } from './noise.js';

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _c = new THREE.Vector3();
const _n = new THREE.Vector3();
const _t = new THREE.Vector3();
const _ref = new THREE.Vector3();
const _bn = new THREE.Vector3();

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/** Per-vertex colour helper: base colour, deterministic facet jitter. */
export function tint(base, amount = 0.06, seed = 0) {
  const c = base.clone();
  const f = 1 + (hash2(seed, seed * 7 + 13) - 0.5) * 2 * amount;
  c.multiplyScalar(f);
  return c;
}

export function color(hex) {
  return new THREE.Color(hex);
}

/** Accumulates non-indexed triangles with vertex colours. */
export class Part {
  constructor(name = 'part') {
    this.name = name;
    this.positions = [];
    this.colors = [];
    this.triCount = 0;
  }

  get empty() {
    return this.triCount === 0;
  }

  tri(a, b, c, ca, cb = ca, cc = ca) {
    this.positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    this.colors.push(ca.r, ca.g, ca.b, cb.r, cb.g, cb.b, cc.r, cc.g, cc.b);
    this.triCount++;
  }

  quad(a, b, c, d, ca, cb = ca, cc = ca, cd = ca) {
    this.tri(a, b, c, ca, cb, cc);
    this.tri(a, c, d, ca, cc, cd);
  }

  /** Adds another Part, optionally transformed. */
  add(other, matrix = null) {
    if (matrix) {
      for (let i = 0; i < other.positions.length; i += 3) {
        _a.fromArray(other.positions, i).applyMatrix4(matrix);
        this.positions.push(_a.x, _a.y, _a.z);
      }
    } else {
      for (let i = 0; i < other.positions.length; i++) this.positions.push(other.positions[i]);
    }
    for (let i = 0; i < other.colors.length; i++) this.colors.push(other.colors[i]);
    this.triCount += other.triCount;
    return this;
  }

  toGeometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  }
}

/**
 * Curved shell with real thickness — planks, plating, torn panels.
 * fn(u,v) -> Vector3, u/v in [0,1] across the whole surface.
 */
export function shellPatch(part, fn, u0, u1, v0, v1, nu, nv, thickness, colorFn, opts = {}) {
  const edges = opts.edges !== false;
  const eps = opts.eps || 0.004;
  const colorAt = (u, v) => (typeof colorFn === 'function' ? colorFn(u, v) : colorFn);

  const surf = (u, v) => fn(u, v);
  const normalAt = (u, v) => {
    const du = surf(clamp(u + eps, 0, 1), v).sub(surf(clamp(u - eps, 0, 1), v));
    const dv = surf(u, clamp(v + eps, 0, 1)).sub(surf(u, clamp(v - eps, 0, 1)));
    const n = du.cross(dv);
    if (n.lengthSq() < 1e-12) return new THREE.Vector3(0, 1, 0);
    return n.normalize();
  };

  const h = thickness * 0.5;
  const grid = [];
  for (let i = 0; i <= nu; i++) {
    const row = [];
    for (let j = 0; j <= nv; j++) {
      const u = u0 + (u1 - u0) * (i / nu);
      const v = v0 + (v1 - v0) * (j / nv);
      const p = surf(u, v);
      const n = normalAt(u, v);
      row.push({ p, n, c: colorAt(u, v) });
    }
    grid.push(row);
  }

  for (let i = 0; i < nu; i++) {
    for (let j = 0; j < nv; j++) {
      const A = grid[i][j], B = grid[i + 1][j], C = grid[i + 1][j + 1], D = grid[i][j + 1];
      const ao = A.p.clone().addScaledVector(A.n, h);
      const bo = B.p.clone().addScaledVector(B.n, h);
      const co = C.p.clone().addScaledVector(C.n, h);
      const do_ = D.p.clone().addScaledVector(D.n, h);
      part.quad(ao, bo, co, do_, A.c, B.c, C.c, D.c);
      if (opts.doubleSided) {
        const ai = A.p.clone().addScaledVector(A.n, -h);
        const bi = B.p.clone().addScaledVector(B.n, -h);
        const ci = C.p.clone().addScaledVector(C.n, -h);
        const di = D.p.clone().addScaledVector(D.n, -h);
        part.quad(ai, di, ci, bi, A.c, D.c, C.c, B.c);
      }
    }
  }

  if (!edges) return;

  const edgeStrip = (list) => {
    for (let i = 0; i < list.length - 1; i++) {
      const A = list[i], B = list[i + 1];
      const a1 = A.p.clone().addScaledVector(A.n, h);
      const a2 = A.p.clone().addScaledVector(A.n, -h);
      const b1 = B.p.clone().addScaledVector(B.n, h);
      const b2 = B.p.clone().addScaledVector(B.n, -h);
      const shade = A.c.clone().multiplyScalar(0.82);
      const shade2 = B.c.clone().multiplyScalar(0.82);
      part.quad(a1, b1, b2, a2, shade, shade2, shade2, shade);
    }
  };
  edgeStrip(grid.map((row) => row[0]));
  edgeStrip(grid.map((row) => row[nv]));
  edgeStrip(grid[0]);
  edgeStrip(grid[nu]);
}

/** Rectangular-section sweep along a path (ribs, beams, frames, rails). */
export function beamSweep(part, path, width, height, colorFn, opts = {}) {
  if (path.length < 2) return;
  const caps = opts.caps !== false;
  const ref = opts.ref || null;
  const cols = [];
  const rings = [];
  for (let i = 0; i < path.length; i++) {
    const cur = path[i];
    const prev = path[Math.max(0, i - 1)];
    const next = path[Math.min(path.length - 1, i + 1)];
    const tan = _t.copy(next).sub(prev).normalize();
    let refv;
    if (typeof ref === 'function') refv = _ref.copy(ref(cur, i));
    else refv = _ref.copy(ref || _a.set(0, 1, 0));
    const nrm = _n.copy(refv).addScaledVector(tan, -refv.dot(tan));
    if (nrm.lengthSq() < 1e-9) nrm.set(1, 0, 0);
    nrm.normalize();
    const bin = _bn.copy(tan).cross(nrm).normalize();
    const w = (typeof width === 'function' ? width(i / (path.length - 1)) : width) * 0.5;
    const h = (typeof height === 'function' ? height(i / (path.length - 1)) : height) * 0.5;
    const c = typeof colorFn === 'function' ? colorFn(i / (path.length - 1), i) : colorFn;
    cols.push(c);
    rings.push([
      cur.clone().addScaledVector(bin, -w).addScaledVector(nrm, -h),
      cur.clone().addScaledVector(bin, w).addScaledVector(nrm, -h),
      cur.clone().addScaledVector(bin, w).addScaledVector(nrm, h),
      cur.clone().addScaledVector(bin, -w).addScaledVector(nrm, h),
    ]);
  }
  for (let i = 0; i < rings.length - 1; i++) {
    const A = rings[i], B = rings[i + 1];
    const ca = cols[i], cb = cols[i + 1];
    for (let k = 0; k < 4; k++) {
      const k2 = (k + 1) % 4;
      const shadeA = k === 2 ? ca : ca.clone().multiplyScalar(0.88);
      const shadeB = k === 2 ? cb : cb.clone().multiplyScalar(0.88);
      part.quad(A[k], B[k], B[k2], A[k2], shadeA, shadeB, shadeB, shadeA);
    }
  }
  if (caps) {
    const A = rings[0], B = rings[rings.length - 1];
    part.quad(A[0], A[1], A[2], A[3], cols[0]);
    part.quad(B[3], B[2], B[1], B[0], cols[cols.length - 1]);
  }
}

/** Round-section sweep (ropes, pipes, masts, chains, cannon barrels). */
export function tubeSweep(part, path, radius, radial, colorFn, opts = {}) {
  if (path.length < 2) return;
  const caps = opts.caps !== false;
  const ref = opts.ref || null;
  const cols = [];
  const rings = [];
  for (let i = 0; i < path.length; i++) {
    const cur = path[i];
    const prev = path[Math.max(0, i - 1)];
    const next = path[Math.min(path.length - 1, i + 1)];
    const tan = _t.copy(next).sub(prev).normalize();
    let refv;
    if (typeof ref === 'function') refv = _ref.copy(ref(cur, i));
    else refv = _ref.copy(ref || _a.set(0, 1, 0));
    const nrm = _n.copy(refv).addScaledVector(tan, -refv.dot(tan));
    if (nrm.lengthSq() < 1e-9) nrm.set(1, 0, 0);
    nrm.normalize();
    const bin = _bn.copy(tan).cross(nrm).normalize();
    const r = (typeof radius === 'function' ? radius(i / (path.length - 1)) : radius);
    const c = typeof colorFn === 'function' ? colorFn(i / (path.length - 1), i) : colorFn;
    cols.push(c);
    const ring = [];
    for (let k = 0; k < radial; k++) {
      const ang = (k / radial) * Math.PI * 2;
      ring.push(
        cur
          .clone()
          .addScaledVector(nrm, Math.cos(ang) * r)
          .addScaledVector(bin, Math.sin(ang) * r)
      );
    }
    rings.push(ring);
  }
  for (let i = 0; i < rings.length - 1; i++) {
    const A = rings[i], B = rings[i + 1];
    const ca = cols[i], cb = cols[i + 1];
    for (let k = 0; k < radial; k++) {
      const k2 = (k + 1) % radial;
      const faceShade = 0.84 + 0.16 * Math.cos((k / radial) * Math.PI * 2);
      part.quad(
        A[k], B[k], B[k2], A[k2],
        ca.clone().multiplyScalar(faceShade),
        cb.clone().multiplyScalar(faceShade),
        cb.clone().multiplyScalar(faceShade),
        ca.clone().multiplyScalar(faceShade)
      );
    }
  }
  if (caps) {
    const A = rings[0], B = rings[rings.length - 1];
    const ca = cols[0], cb = cols[cols.length - 1];
    for (let k = 1; k < radial - 1; k++) {
      part.tri(A[0], A[k], A[k + 1], ca);
      part.tri(B[0], B[k + 1], B[k], cb);
    }
  }
}

/** Box with optional rotation (Euler) — used sparingly: crates, hatch covers, containers. */
export function box(part, center, size, colorFn, euler = null) {
  const m = new THREE.Matrix4();
  if (euler) m.makeRotationFromEuler(euler);
  const hx = size.x / 2, hy = size.y / 2, hz = size.z / 2;
  const pts = [
    [-hx, -hy, -hz], [hx, -hy, -hz], [hx, hy, -hz], [-hx, hy, -hz],
    [-hx, -hy, hz], [hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz],
  ].map((p) => new THREE.Vector3(p[0], p[1], p[2]).applyMatrix4(m).add(center));
  const c = typeof colorFn === 'function' ? colorFn() : colorFn;
  const top = c.clone().multiplyScalar(1.04);
  const side = c.clone().multiplyScalar(0.9);
  const side2 = c.clone().multiplyScalar(0.8);
  part.quad(pts[0], pts[1], pts[2], pts[3], side); // -z
  part.quad(pts[5], pts[4], pts[7], pts[6], side2); // +z
  part.quad(pts[4], pts[0], pts[3], pts[7], side); // -x
  part.quad(pts[1], pts[5], pts[6], pts[2], side2); // +x
  part.quad(pts[4], pts[5], pts[1], pts[0], side2); // -y
  part.quad(pts[3], pts[2], pts[6], pts[7], top); // +y
}

/** Jagged ribbon edge positions — torn damage lines. */
export function tornEdge(u, amp, seed = 1, freq = 9) {
  return u + (noise2(u * freq + seed * 13.1, seed * 7.7) - 0.5) * amp;
}
