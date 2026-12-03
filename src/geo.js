// ---------------------------------------------------------------------------
// geo.js — tiny procedural mesh builder.
// Vertex format (matches WGSL): position vec3f | normal vec3f | color vec4f
// color.a encodes shading mode: 0 = plain (albedo*vc), 1 = instance tint
// (albedo*vc*instanceColor), 2 = emissive light (vc emitted).
// ---------------------------------------------------------------------------

import { v3norm, v3cross, v3sub, v3add, v3scale, v3dot } from './math.js';

const MODE_PLAIN = 0, MODE_TINT = 1, MODE_EMIT = 2;
export { MODE_PLAIN, MODE_TINT, MODE_EMIT };

export class MeshBuilder {
  constructor() {
    this.pos = [];
    this.nrm = [];
    this.col = [];
    this.idx = [];
    this.min = [Infinity, Infinity, Infinity];
    this.max = [-Infinity, -Infinity, -Infinity];
  }

  get vertexCount() { return this.pos.length / 3; }
  get indexCount() { return this.idx.length; }
  get triangleCount() { return this.idx.length / 3; }

  _v(p, n, c) {
    this.pos.push(p[0], p[1], p[2]);
    this.nrm.push(n[0], n[1], n[2]);
    this.col.push(c[0], c[1], c[2], c[3]);
    for (let i = 0; i < 3; i++) {
      if (p[i] < this.min[i]) this.min[i] = p[i];
      if (p[i] > this.max[i]) this.max[i] = p[i];
    }
    return this.vertexCount - 1;
  }

  _quad(p0, p1, p2, p3, c, normal) {
    // p0..p3 CCW seen from front; normal optional (computed from winding)
    let n = normal;
    if (!n) {
      const e1 = v3sub(p1, p0), e2 = v3sub(p2, p1);
      n = v3norm(v3cross(e1, e2));
    }
    const i0 = this._v(p0, n, c);
    const i1 = this._v(p1, n, c);
    const i2 = this._v(p2, n, c);
    const i3 = this._v(p3, n, c);
    this.idx.push(i0, i1, i2, i0, i2, i3);
  }

  // ---- oriented rectangular beam from p0 to p1, cross-section w (a) x h (b)
  addBeam(p0, p1, w, h, c = [1, 1, 1, MODE_PLAIN], caps = true) {
    const dir = v3norm(v3sub(p1, p0));
    const ref = Math.abs(dir[1]) > 0.92 ? [1, 0, 0] : [0, 1, 0];
    const a = v3norm(v3cross(dir, ref));
    const b = v3norm(v3cross(a, dir));
    const hw = w / 2, hh = h / 2;
    const corner = (p, sa, sb) => v3add(p, v3add(v3scale(a, sa * hw), v3scale(b, sb * hh)));
    const c00 = corner(p0, -1, -1), c10 = corner(p0, 1, -1), c11 = corner(p0, 1, 1), c01 = corner(p0, -1, 1);
    const d00 = corner(p1, -1, -1), d10 = corner(p1, 1, -1), d11 = corner(p1, 1, 1), d01 = corner(p1, -1, 1);
    // side faces (outward normals computed by winding)
    this._quad(c10, d10, d11, c11, c);          // +a side
    this._quad(c01, d01, d00, c00, c);          // -a side
    this._quad(c11, d11, d01, c01, c);          // hmm winding below; see +b/-b
    this._quad(c00, d00, d10, c10, c);
    if (caps) {
      this._quad(c00, c10, c11, c01, c, v3norm(v3sub(p0, p1)));
      this._quad(d00, d01, d11, d10, c, dir);
    }
  }

  // ---- axis-aligned box
  addBox(cx, cy, cz, sx, sy, sz, c = [1, 1, 1, MODE_PLAIN]) {
    const x0 = cx - sx / 2, x1 = cx + sx / 2;
    const y0 = cy - sy / 2, y1 = cy + sy / 2;
    const z0 = cz - sz / 2, z1 = cz + sz / 2;
    const P = (x, y, z) => [x, y, z];
    // +x
    this._quad(P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1), P(x1, y0, z1), c);
    // -x
    this._quad(P(x0, y0, z1), P(x0, y1, z1), P(x0, y1, z0), P(x0, y0, z0), c);
    // +y
    this._quad(P(x0, y1, z0), P(x0, y1, z1), P(x1, y1, z1), P(x1, y1, z0), c);
    // -y
    this._quad(P(x0, y0, z1), P(x0, y0, z0), P(x1, y0, z0), P(x1, y0, z1), c);
    // +z
    this._quad(P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1), c);
    // -z
    this._quad(P(x1, y0, z0), P(x0, y0, z0), P(x0, y1, z0), P(x1, y1, z0), c);
  }

  // ---- tapered box: bottom rect (cx0,cz0,y0,sx0,sz0) -> top rect (cx1,cz1,y1,sx1,sz1)
  addTaperedBox(cx0, cz0, y0, sx0, sz0, cx1, cz1, y1, sx1, sz1, c = [1, 1, 1, MODE_PLAIN]) {
    const b = [
      [cx0 - sx0 / 2, y0, cz0 - sz0 / 2], [cx0 + sx0 / 2, y0, cz0 - sz0 / 2],
      [cx0 + sx0 / 2, y0, cz0 + sz0 / 2], [cx0 - sx0 / 2, y0, cz0 + sz0 / 2],
    ];
    const t = [
      [cx1 - sx1 / 2, y1, cz1 - sz1 / 2], [cx1 + sx1 / 2, y1, cz1 - sz1 / 2],
      [cx1 + sx1 / 2, y1, cz1 + sz1 / 2], [cx1 - sx1 / 2, y1, cz1 + sz1 / 2],
    ];
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      this._quad(b[j], b[i], t[i], t[j], c);
    }
    this._quad(t[0], t[3], t[2], t[1], c, [0, 1, 0]);
    this._quad(b[0], b[1], b[2], b[3], c, [0, -1, 0]);
  }

  // ---- (tapered) cylinder from p0 (radius r0) to p1 (radius r1)
  addCylinder(p0, p1, r0, r1, seg = 8, c = [1, 1, 1, MODE_PLAIN], caps = true) {
    const axis = v3sub(p1, p0);
    const len = Math.hypot(axis[0], axis[1], axis[2]) || 1e-6;
    const t = v3scale(axis, 1 / len);
    const ref = Math.abs(t[1]) > 0.92 ? [1, 0, 0] : [0, 1, 0];
    const u = v3norm(v3cross(t, ref));
    const v = v3norm(v3cross(u, t));
    const ring = (p, r) => {
      const pts = [];
      for (let i = 0; i < seg; i++) {
        const a = (i / seg) * Math.PI * 2;
        const ca = Math.cos(a), sa = Math.sin(a);
        const n = v3add(v3scale(u, ca), v3scale(v, sa));
        pts.push({ p: v3add(p, v3scale(n, r)), n });
      }
      return pts;
    };
    const A = ring(p0, r0);
    const B = ring(p1, r1);
    for (let i = 0; i < seg; i++) {
      const j = (i + 1) % seg;
      // side quad wound so the averaged radial normal points outward
      const nAvg = v3norm(v3add(v3add(A[i].n, A[j].n), v3add(B[i].n, B[j].n)));
      this._quad(A[i].p, B[i].p, B[j].p, A[j].p, c, nAvg);
    }
    if (caps) {
      if (r0 > 1e-5) this._fan(p0, A, v3norm(v3sub(p0, p1)), c);
      if (r1 > 1e-5) this._fan(p1, B, t, c);
    }
  }

  _fan(center, ring, n, c) {
    const ci = this._v(center, n, c);
    for (let i = 0; i < ring.length; i++) {
      const j = (i + 1) % ring.length;
      // wind to face along n
      const a = ring[i], b = ring[j];
      const cross = v3cross(v3sub(a.p, center), v3sub(b.p, center));
      if (v3dot(cross, n) >= 0) this.idx.push(ci, this._v(a.p, n, c), this._v(b.p, n, c));
      else this.idx.push(ci, this._v(b.p, n, c), this._v(a.p, n, c));
    }
  }

  // ---- tube swept along a polyline path (parallel-ish frames, works for
  //      vertical-plane curves like suspension cables)
  addTube(path, radius, seg = 8, c = [1, 1, 1, MODE_PLAIN], caps = true) {
    const n = path.length;
    if (n < 2) return;
    const tangents = [];
    for (let i = 0; i < n; i++) {
      const p = path[Math.max(0, i - 1)], q = path[Math.min(n - 1, i + 1)];
      tangents.push(v3norm(v3sub(q, p)));
    }
    const rings = [];
    for (let i = 0; i < n; i++) {
      const t = tangents[i];
      // out-of-plane reference (cables live in vertical planes z=const)
      let ref = [0, 0, 1];
      if (Math.abs(v3dot(t, ref)) > 0.9) ref = [1, 0, 0];
      const s1 = v3norm(v3cross(t, ref));        // in-plane side vector
      const s2 = v3norm(v3cross(s1, t));         // out-of-plane-ish
      const ring = [];
      for (let k = 0; k < seg; k++) {
        const a = (k / seg) * Math.PI * 2;
        const nr = v3add(v3scale(s1, Math.cos(a)), v3scale(s2, Math.sin(a)));
        ring.push({ p: v3add(path[i], v3scale(nr, radius)), n: nr });
      }
      rings.push(ring);
    }
    for (let i = 0; i < n - 1; i++) {
      const A = rings[i], B = rings[i + 1];
      for (let k = 0; k < seg; k++) {
        const k2 = (k + 1) % seg;
        this._quad(A[k].p, B[k].p, B[k2].p, A[k2].p, c, v3norm(v3add(A[k].n, A[k2].n)));
      }
    }
    if (caps) {
      this._fan(path[0], rings[0], v3scale(tangents[0], -1), c);
      this._fan(path[n - 1], rings[n - 1], tangents[n - 1], c);
    }
  }

  // ---- UV sphere
  addSphere(center, r, seg = 10, rings = 7, c = [1, 1, 1, MODE_PLAIN]) {
    const grid = [];
    for (let j = 0; j <= rings; j++) {
      const phi = (j / rings) * Math.PI;
      const row = [];
      for (let i = 0; i <= seg; i++) {
        const th = (i / seg) * Math.PI * 2;
        const nx = Math.sin(phi) * Math.cos(th);
        const ny = Math.cos(phi);
        const nz = Math.sin(phi) * Math.sin(th);
        row.push({ p: [center[0] + nx * r, center[1] + ny * r, center[2] + nz * r], n: [nx, ny, nz] });
      }
      grid.push(row);
    }
    for (let j = 0; j < rings; j++) {
      for (let i = 0; i < seg; i++) {
        const a = grid[j][i], b = grid[j][i + 1], cc = grid[j + 1][i + 1], d = grid[j + 1][i];
        if (j !== 0) this.idx.push(this._v(a.p, a.n, c), this._v(b.p, b.n, c), this._v(cc.p, cc.n, c));
        if (j !== rings - 1) this.idx.push(this._v(a.p, a.n, c), this._v(cc.p, cc.n, c), this._v(d.p, d.n, c));
      }
    }
  }

  // ---- flat quad (road markings, windows, portal openings)
  addQuadFlat(p0, p1, p2, p3, normal, c) {
    this._quad(p0, p1, p2, p3, c, normal);
  }

  toArray() {
    return {
      positions: new Float32Array(this.pos),
      normals: new Float32Array(this.nrm),
      colors: new Float32Array(this.col),
      indices: new Uint32Array(this.idx),
    };
  }
}

// rotate a point around the X axis through origin (for wheel-ish transforms)
export function rotX(p, ang) {
  const c = Math.cos(ang), s = Math.sin(ang);
  return [p[0], p[1] * c - p[2] * s, p[1] * s + p[2] * c];
}