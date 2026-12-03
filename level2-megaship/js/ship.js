// ============ ship.js — procedural geometry for the megaship level ============
import { makeMesh } from './gpu.js';

export const SHIP = {
  S: 14,          // section length (m)
  N: 30,          // sections
  L: 30 * 14,     // total spine length (m) = 420
  W: 9,           // interior width  (walls at z = ±4.5)
  H: 7,           // interior height (floor y=0, ceiling y=7)
  DOOR_W: 5.2,    // airlock opening width
  DOOR_H: 5.6,    // airlock opening height
  WIN: { x0: 3.4, x1: 10.6, y0: 2.3, y1: 5.1 }, // window hole in side walls
};
const W2 = SHIP.W / 2;
export const isWide = (i) => i % 3 === 1; // wide modules carry windows on both sides

// ---------------------------------------------------------------------------
// MeshBuilder — interleaved verts: pos3 nrm3 col4 uv2 emis4 aux1  (17 floats)
// aux semantics (shared by the "lit" shader):
//   aux < 0.5      plain surface
//   aux ≈ ±1       airlock door panel (slides ±z by open amount)
//   aux ≈ 2        airlock status light-bar (emissive from instance color)
//   aux ≈ 4        pod engine glow (emissive * instance glow)
//   aux ≈ 5        pod racing stripe (albedo from instance color)
// ---------------------------------------------------------------------------
class MB {
  constructor() { this.v = []; this.i = []; this.n = 0; }
  vert(p, nrm, col, uv, emis, aux) {
    this.v.push(p[0], p[1], p[2], nrm[0], nrm[1], nrm[2],
      col[0], col[1], col[2], col[3] === undefined ? 1 : col[3],
      uv[0], uv[1],
      emis[0], emis[1], emis[2], emis[3] === undefined ? 0 : emis[3],
      aux || 0);
    return this.n++;
  }
  _uv(p, nrm, uvScale) {
    const ax = Math.abs(nrm[0]), ay = Math.abs(nrm[1]);
    if (ax > 0.5) return [p[2] * uvScale, p[1] * uvScale];
    if (ay > 0.5) return [p[0] * uvScale, p[2] * uvScale];
    return [p[0] * uvScale, p[1] * uvScale];
  }
  tri(p0, p1, p2, nrm, col, emis = [0, 0, 0, 0], aux = 0, uvScale = 0.5) {
    const a = this.vert(p0, nrm, col, this._uv(p0, nrm, uvScale), emis, aux);
    const b = this.vert(p1, nrm, col, this._uv(p1, nrm, uvScale), emis, aux);
    const c = this.vert(p2, nrm, col, this._uv(p2, nrm, uvScale), emis, aux);
    this.i.push(a, b, c);
  }
  quad(p0, p1, p2, p3, nrm, col, emis = [0, 0, 0, 0], aux = 0, uvScale = 0.5) {
    const a = this.vert(p0, nrm, col, this._uv(p0, nrm, uvScale), emis, aux);
    const b = this.vert(p1, nrm, col, this._uv(p1, nrm, uvScale), emis, aux);
    const c = this.vert(p2, nrm, col, this._uv(p2, nrm, uvScale), emis, aux);
    const d = this.vert(p3, nrm, col, this._uv(p3, nrm, uvScale), emis, aux);
    this.i.push(a, b, c, a, c, d);
  }
  // oriented box: center c, half-axis vectors ax,ay,az
  boxAx(c, ax, ay, az, col, opts = {}) {
    const emis = opts.emis || [0, 0, 0, 0];
    const aux = opts.aux || 0;
    const shade = opts.shade || [1, 0.9, 1.08, 0.68, 1, 0.84]; // +x -x +y -y +z -z
    const P = (sx, sy, sz) => [
      c[0] + ax[0] * sx + ay[0] * sy + az[0] * sz,
      c[1] + ax[1] * sx + ay[1] * sy + az[1] * sz,
      c[2] + ax[2] * sx + ay[2] * sy + az[2] * sz,
    ];
    const neg = (v) => [-v[0], -v[1], -v[2]];
    const faces = [
      { n: ax, p: [P(1, -1, -1), P(1, 1, -1), P(1, 1, 1), P(1, -1, 1)], s: 0 },
      { n: neg(ax), p: [P(-1, -1, 1), P(-1, 1, 1), P(-1, 1, -1), P(-1, -1, -1)], s: 1 },
      { n: ay, p: [P(-1, 1, -1), P(1, 1, -1), P(1, 1, 1), P(-1, 1, 1)], s: 2 },
      { n: neg(ay), p: [P(-1, -1, 1), P(1, -1, 1), P(1, -1, -1), P(-1, -1, -1)], s: 3 },
      { n: az, p: [P(-1, -1, 1), P(-1, 1, 1), P(1, 1, 1), P(1, -1, 1)], s: 4 },
      { n: neg(az), p: [P(-1, -1, -1), P(1, -1, -1), P(1, -1, 1), P(-1, -1, 1)], s: 5 },
    ];
    const uvScale = opts.uvScale || 0.5;
    for (const f of faces) {
      const sh = shade[f.s];
      const fc = [col[0] * sh, col[1] * sh, col[2] * sh, col[3]];
      const fe = (opts.emisFaces ? opts.emisFaces[f.s] : null) || emis;
      const faux = (opts.auxFaces ? opts.auxFaces[f.s] : null) ?? aux;
      this.quad(f.p[0], f.p[1], f.p[2], f.p[3], f.n, fc, fe, faux, uvScale);
    }
  }
  box(cx, cy, cz, sx, sy, sz, col, opts) {
    this.boxAx([cx, cy, cz], [sx / 2, 0, 0], [0, sy / 2, 0], [0, 0, sz / 2], col, opts);
  }
  // cylinder along x / y / z
  cyl(c, axis, len, r, segs, col, opts = {}) {
    const A = axis[0] !== 0 ? [1, 0, 0] : (axis[1] !== 0 ? [0, 1, 0] : [0, 0, 1]);
    const u = A[0] ? [0, 1, 0] : [1, 0, 0];
    const v = A[1] ? [0, 0, 1] : (A[0] ? [0, 0, 1] : [0, 1, 0]);
    const h = len / 2;
    const emis = opts.emis || [0, 0, 0, 0], aux = opts.aux || 0;
    const ring = (t, k) => {
      const a = (k / segs) * Math.PI * 2;
      const ca = Math.cos(a) * r, sa = Math.sin(a) * r;
      return [
        c[0] + A[0] * t * h + u[0] * ca + v[0] * sa,
        c[1] + A[1] * t * h + u[1] * ca + v[1] * sa,
        c[2] + A[2] * t * h + u[2] * ca + v[2] * sa,
      ];
    };
    const c0 = [c[0] - A[0] * h, c[1] - A[1] * h, c[2] - A[2] * h];
    const c1 = [c[0] + A[0] * h, c[1] + A[1] * h, c[2] + A[2] * h];
    for (let k = 0; k < segs; k++) {
      const p0 = ring(-1, k), p1 = ring(-1, k + 1), p2 = ring(1, k + 1), p3 = ring(1, k);
      const mx = (p0[0] + p1[0]) / 2 - c[0], my = (p0[1] + p1[1]) / 2 - c[1], mz = (p0[2] + p1[2]) / 2 - c[2];
      const nl = Math.hypot(mx, my, mz) || 1;
      this.quad(p0, p1, p2, p3, [mx / nl, my / nl, mz / nl], col, emis, aux, opts.uvScale || 0.5);
      if (opts.caps) {
        this.tri(c0, p1, p0, neg3(A), col, emis, aux);
        this.tri(c1, p3, p2, A, col, emis, aux);
      }
    }
  }
  done() { return { verts: new Float32Array(this.v), indices: this.i }; }
}
const neg3 = (a) => [-a[0], -a[1], -a[2]];
const jit = (rng, col, amt) => {
  const j = 1 + (rng.next() - 0.5) * amt;
  return [col[0] * j, col[1] * j, col[2] * j, col[3]];
};

// ---------------------------------------------------------------------------
// corridor module
// ---------------------------------------------------------------------------
function buildModule(rng, windows) {
  const mb = new MB();
  const S = SHIP.S, H = SHIP.H;
  const steel = [0.155, 0.165, 0.19];
  const steelDark = [0.10, 0.108, 0.125];
  const steelLight = [0.22, 0.235, 0.27];
  const WIN = SHIP.WIN;

  // ---- floor: base slab + emissive guide line + door hazard band + conduits
  mb.box(S / 2, -0.06, 0, S, 0.12, SHIP.W, [0.13, 0.138, 0.155], { shade: [1, 1, 1, 1, 1, 1] });
  mb.box(S / 2, 0.012, 0, S - 1.2, 0.03, 0.24, [0.2, 0.9, 1.05], { emis: [0.5, 1.5, 1.8, 1], shade: [1, 1, 1, 1, 1, 1] });
  mb.box(0.42, 0.015, 0, 0.5, 0.03, SHIP.DOOR_W + 0.4, [0.75, 0.55, 0.1], { shade: [1, 1, 1, 1, 1, 1] });
  for (const zs of [-1, 1]) mb.box(S / 2, 0.05, zs * 3.7, S - 0.4, 0.1, 0.28, steelDark);

  // ---- ceiling + light strips + cable tray + gantry rails
  mb.box(S / 2, H + 0.06, 0, S, 0.12, SHIP.W, [0.115, 0.12, 0.14], { shade: [1, 1, 1, 1, 1, 1] });
  for (const zs of [-1, 1]) {
    mb.box(S / 2, H - 0.035, zs * 1.8, S - 1.0, 0.09, 0.62, [1, 0.97, 0.9], { emis: [1.9, 1.75, 1.45, 1], shade: [1, 1, 1, 1, 1, 1] });
    mb.box(S / 2, H - 0.12, zs * 2.2, S - 1.0, 0.2, 0.12, steelDark);
    mb.box(S / 2, H - 0.12, zs * 1.4, S - 1.0, 0.2, 0.12, steelDark);
  }
  mb.box(S / 2, H - 0.28, 0, S, 0.22, 0.75, steelDark);
  mb.box(S / 2, H - 0.46, 0, S - 2, 0.12, 0.5, [0.07, 0.07, 0.08]);
  for (const zs of [-1, 1]) mb.box(S / 2, H - 0.62, zs * 3.0, S, 0.16, 0.16, steelLight);

  // ---- pipes along walls
  for (const zs of [-1, 1]) {
    mb.cyl([S / 2, H - 1.0, zs * (W2 - 0.42)], [1, 0, 0], S - 0.2, 0.11, 7, [0.3, 0.31, 0.34]);
    mb.cyl([S / 2, H - 1.28, zs * (W2 - 0.36)], [1, 0, 0], S - 0.2, 0.07, 6, [0.16, 0.24, 0.3]);
    for (let x = 1; x < S; x += 2.8) mb.box(x, H - 1.12, zs * (W2 - 0.4), 0.12, 0.5, 0.14, steelDark);
  }

  // ---- walls
  for (const side of [-1, 1]) {
    const z = side * W2;
    const nrm = [0, 0, -side];
    const hasWin = windows[side > 0 ? 1 : 0];
    const yBands = [0, 1.7, 3.4, 5.35, H];
    const xBands = [0, 1.7, 3.4, 5.1, 6.8, 8.5, 10.2, 10.6, 12.3, S];
    for (let xi = 0; xi < xBands.length - 1; xi++) {
      for (let yi = 0; yi < yBands.length - 1; yi++) {
        const x0 = xBands[xi], x1 = xBands[xi + 1], y0 = yBands[yi], y1 = yBands[yi + 1];
        if (hasWin && x1 > WIN.x0 && x0 < WIN.x1 && y1 > WIN.y0 && y0 < WIN.y1) continue;
        let col = jit(rng, steel, 0.22);
        const r = rng.next();
        if (r < 0.08) col = [0.24, 0.16, 0.12];       // rust panel
        else if (r < 0.14) col = [0.11, 0.15, 0.2];   // blue-grey
        mb.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], nrm, col);
      }
    }
    if (hasWin) {
      const d = 0.42, zo = z + side * d;
      mb.quad([WIN.x0, WIN.y0, z], [WIN.x1, WIN.y0, z], [WIN.x1, WIN.y0, zo], [WIN.x0, WIN.y0, zo], [0, 1, 0], steelDark);
      mb.quad([WIN.x0, WIN.y1, z], [WIN.x1, WIN.y1, z], [WIN.x1, WIN.y1, zo], [WIN.x0, WIN.y1, zo], [0, -1, 0], steelDark);
      mb.quad([WIN.x0, WIN.y0, z], [WIN.x0, WIN.y1, z], [WIN.x0, WIN.y1, zo], [WIN.x0, WIN.y0, zo], [1, 0, 0], steelDark);
      mb.quad([WIN.x1, WIN.y0, z], [WIN.x1, WIN.y1, z], [WIN.x1, WIN.y1, zo], [WIN.x1, WIN.y0, zo], [-1, 0, 0], steelDark);
      const ft = 0.22;
      mb.box((WIN.x0 + WIN.x1) / 2, WIN.y0 - ft / 2 + 0.02, z - side * 0.06, WIN.x1 - WIN.x0 + ft * 2, ft, 0.3, steelLight);
      mb.box((WIN.x0 + WIN.x1) / 2, WIN.y1 + ft / 2 - 0.02, z - side * 0.06, WIN.x1 - WIN.x0 + ft * 2, ft, 0.3, steelLight);
      mb.box(WIN.x0 - ft / 2 + 0.02, (WIN.y0 + WIN.y1) / 2, z - side * 0.06, ft, WIN.y1 - WIN.y0, 0.3, steelLight);
      mb.box(WIN.x1 + ft / 2 + ft / 2 - 0.02, (WIN.y0 + WIN.y1) / 2, z - side * 0.06, ft, WIN.y1 - WIN.y0, 0.3, steelLight);
      mb.box((WIN.x0 + WIN.x1) / 2, WIN.y0 + 0.06, z - side * 0.1, WIN.x1 - WIN.x0 - 0.3, 0.05, 0.08, [0.3, 0.85, 1.1], { emis: [0.5, 1.4, 1.9, 1] });
      mb.box((WIN.x0 + WIN.x1) / 2, (WIN.y0 + WIN.y1) / 2, z + side * 0.16, 0.1, WIN.y1 - WIN.y0, 0.16, steelLight); // mullion
      mb.box((WIN.x0 + WIN.x1) / 2, WIN.y0 - 0.55, z - side * 0.14, WIN.x1 - WIN.x0 + 1.2, 0.24, 0.3, steel);
      mb.box((WIN.x0 + WIN.x1) / 2, WIN.y1 + 0.5, z - side * 0.14, WIN.x1 - WIN.x0 + 1.2, 0.24, 0.3, steel);
    }
    const ribX = hasWin ? [0.85, 2.35, 11.65, 13.15] : [0.85, 2.35, 3.85, 5.35, 6.85, 8.35, 9.85, 11.35, 13.15];
    for (const rx of ribX) {
      mb.box(rx, H / 2 - 0.3, z - side * 0.16, 0.34, H - 1.5, 0.34, steelLight);
      mb.box(rx, 0.55, z - side * 0.2, 0.5, 0.5, 0.42, steel);
      mb.box(rx, H - 0.9, z - side * 0.2, 0.5, 0.4, 0.42, steel);
    }
    for (let g = 0; g < 3; g++) {
      const gx = 1.4 + rng.next() * (S - 3);
      if (hasWin && gx > WIN.x0 - 0.8 && gx < WIN.x1 + 0.8) continue;
      const gw = 0.5 + rng.next() * 0.9, gh = 0.4 + rng.next() * 0.8;
      mb.box(gx, 0.5 + gh / 2, z - side * (0.12 + gw * 0.1), gw, gh, 0.22 + gw * 0.12, jit(rng, steelDark, 0.4));
      if (rng.chance(0.5)) mb.box(gx + gw / 2 - 0.1, 0.5 + gh * 0.7, z - side * 0.3, 0.12, 0.07, 0.05, [1, 0.65, 0.15], { emis: [1.4, 0.8, 0.2, 1] });
    }
    mb.box(1.05, 1.9, z - side * 0.05, 0.5, 0.32, 0.06, [1, 0.75, 0.2], { emis: [0.9, 0.55, 0.1, 0.7] });
  }

  // ---- end bulkhead at x=0 with door opening
  {
    const dw2 = SHIP.DOOR_W / 2, dh = SHIP.DOOR_H;
    const nrm = [1, 0, 0];
    const col = jit(rng, steel, 0.15);
    mb.quad([0, 0, -W2], [0, H, -W2], [0, H, -dw2], [0, 0, -dw2], nrm, col);
    mb.quad([0, 0, dw2], [0, H, dw2], [0, H, W2], [0, 0, W2], nrm, col);
    mb.quad([0, dh, -dw2], [0, H, -dw2], [0, H, dw2], [0, dh, dw2], nrm, col);
    mb.quad([0, 0, -dw2], [0, dh, -dw2], [0.5, dh, -dw2], [0.5, 0, -dw2], [0, 0, 1], steelDark);
    mb.quad([0, 0, dw2], [0, dh, dw2], [0.5, dh, dw2], [0.5, 0, dw2], [0, 0, -1], steelDark);
    mb.quad([0, dh, -dw2], [0.5, dh, -dw2], [0.5, dh, dw2], [0, dh, dw2], [0, -1, 0], steelDark);
    for (let b = 0; b < 6; b++) {
      const c = b % 2 === 0 ? [0.72, 0.52, 0.08] : [0.1, 0.1, 0.11];
      const y0 = 0.3 + b * 0.85, y1 = Math.min(y0 + 0.85, dh - 0.15);
      mb.quad([0.5, y0, -dw2 - 0.34], [0.5, y1, -dw2 - 0.34], [0.5, y1, -dw2 - 0.02], [0.5, y0, -dw2 - 0.02], [1, 0, 0], c);
      mb.quad([0.5, y0, dw2 + 0.02], [0.5, y1, dw2 + 0.02], [0.5, y1, dw2 + 0.34], [0.5, y0, dw2 + 0.34], [1, 0, 0], c);
    }
    mb.box(0.25, dh + 0.3, 0, 0.55, 0.6, SHIP.DOOR_W + 1.1, steelLight);
    for (const zs of [-1, 1]) mb.box(0.25, dh / 2, zs * (dw2 + 0.3), 0.55, dh + 0.6, 0.6, steelLight);
    for (const zs of [-1, 1]) mb.box(0.55, dh + 0.3, zs * (dw2 + 0.2), 0.06, 0.16, 0.3, [1, 0.2, 0.2], { emis: [1.6, 0.25, 0.3, 1] });
    for (const zs of [-1, 1]) mb.box(0.25, dh / 2, zs * (dw2 - 0.03), 0.5, dh - 0.6, 0.05, [0.25, 0.75, 1], { emis: [0.35, 1.0, 1.5, 0.8] });
  }

  // ---- hanging cables
  for (let k = 0; k < 2; k++) {
    const cx = 2 + rng.next() * (S - 4), cz = (rng.next() - 0.5) * 5;
    mb.box(cx, H - 0.75 - rng.next() * 0.3, cz, 0.05, 0.9, 0.05, [0.06, 0.06, 0.07]);
  }
  // ---- wide-module extras: ceiling trusses + floor accent strips
  if (windows[0] && windows[1]) {
    for (const tx of [2.4, 7, 11.6]) {
      mb.box(tx, H - 0.55, 0, 0.2, 0.7, 0.2, steelLight);
      mb.boxAx([tx + 1.1, H - 0.95, 1.5], [1.1, 0, 0], [0, 0.35, 0], [0, -0.35, 0.9], steel);
      mb.boxAx([tx + 1.1, H - 0.95, -1.5], [1.1, 0, 0], [0, 0.35, 0], [0, -0.35, -0.9], steel);
    }
    for (const zs of [-1, 1]) mb.box(S / 2, 0.02, zs * 3.4, S - 2, 0.04, 0.14, [1, 0.6, 0.2], { emis: [1.3, 0.7, 0.25, 1] });
  }
  return mb.done();
}

// ---------------------------------------------------------------------------
// airlock door
// ---------------------------------------------------------------------------
function buildDoor(rng) {
  const mb = new MB();
  const dw2 = SHIP.DOOR_W / 2, dh = SHIP.DOOR_H;
  const steel = [0.26, 0.28, 0.32], dark = [0.12, 0.13, 0.15];
  mb.box(0, dh + 0.35, 0, 0.7, 0.7, SHIP.DOOR_W + 1.3, steel);
  for (const zs of [-1, 1]) {
    mb.box(0, dh / 2, zs * (dw2 + 0.35), 0.7, dh + 0.7, 0.7, steel);
    for (let b = 0; b < 7; b++) {
      const c = b % 2 === 0 ? [0.75, 0.55, 0.08] : [0.1, 0.1, 0.11];
      mb.box(0.36, 0.4 + b * 0.78, zs * (dw2 + 0.35), 0.02, 0.78, 0.7, c);
      mb.box(-0.36, 0.4 + b * 0.78, zs * (dw2 + 0.35), 0.02, 0.78, 0.7, c);
    }
  }
  for (const side of [-1, 1]) {
    const cz = side * (dw2 / 2 + 0.02);
    const pw = dw2 - 0.06;
    mb.box(0, dh / 2, cz, 0.26, dh - 0.12, pw, [0.3, 0.32, 0.37], { aux: side });
    mb.box(0.14, dh / 2, cz, 0.03, dh - 1.0, pw - 0.5, [0.24, 0.26, 0.3], { aux: side });
    mb.box(-0.14, dh / 2, cz, 0.03, dh - 1.0, pw - 0.5, [0.24, 0.26, 0.3], { aux: side });
    mb.box(0.135, dh / 2, side * 0.22, 0.02, dh - 0.4, 0.3, [0.75, 0.55, 0.08], { aux: side });
    mb.box(0.145, dh * 0.68, cz, 0.02, 0.5, pw * 0.55, [0.4, 0.9, 1.1], { emis: [0.5, 1.1, 1.4, 0.8], aux: side });
    mb.box(-0.145, dh * 0.68, cz, 0.02, 0.5, pw * 0.55, [0.4, 0.9, 1.1], { emis: [0.5, 1.1, 1.4, 0.8], aux: side });
    for (let r = 0; r < 3; r++) mb.box(0.15, 1.0 + r * 1.7, cz, 0.04, 0.16, pw - 0.2, dark, { aux: side });
  }
  mb.box(-0.37, dh + 0.35, 0, 0.04, 0.22, 2.2, [1, 1, 1], { emis: [1, 1, 1, 1], aux: 2 });
  mb.box(0.37, dh + 0.35, 0, 0.04, 0.22, 2.2, [1, 1, 1], { emis: [1, 1, 1, 1], aux: 2 });
  return mb.done();
}

// ---------------------------------------------------------------------------
function buildPane() {
  const mb = new MB();
  mb.quad([-0.5, -0.5, 0], [0.5, -0.5, 0], [0.5, 0.5, 0], [-0.5, 0.5, 0], [0, 0, 1], [1, 1, 1, 1], [0, 0, 0, 1], 0, 1);
  return mb.done();
}

function buildCrate(rng) {
  const mb = new MB();
  const base = [0.52, 0.47, 0.4], edge = [0.2, 0.2, 0.22];
  mb.box(0, 0, 0, 0.92, 0.92, 0.92, base);
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    mb.box(0, a * 0.46, b * 0.46, 1.0, 0.09, 0.09, edge);
    mb.box(a * 0.46, 0, b * 0.46, 0.09, 1.0, 0.09, edge);
    mb.box(a * 0.46, b * 0.46, 0, 0.09, 0.09, 1.0, edge);
  }
  mb.box(0, 0.48, 0, 0.9, 0.04, 0.16, edge);
  mb.box(0, 0.48, 0, 0.16, 0.04, 0.9, edge);
  mb.box(0.47, -0.3, 0.47, 0.04, 0.3, 0.3, [0.75, 0.55, 0.08]);
  return mb.done();
}

function buildBarrel() {
  const mb = new MB();
  const body = [0.45, 0.42, 0.2];
  mb.cyl([0, 0, 0], [0, 1, 0], 1.0, 0.42, 14, body, { caps: true });
  mb.cyl([0, 0.3, 0], [0, 1, 0], 0.1, 0.45, 14, [0.2, 0.2, 0.22]);
  mb.cyl([0, -0.3, 0], [0, 1, 0], 0.1, 0.45, 14, [0.2, 0.2, 0.22]);
  mb.cyl([0, 0.51, 0], [0, 1, 0], 0.03, 0.3, 10, [0.3, 0.3, 0.32]);
  return mb.done();
}

function buildContainer(rng) {
  const mb = new MB();
  const body = [0.5, 0.5, 0.52];
  mb.box(0, 0, 0, 3.6, 2.0, 2.2, body);
  for (let i = 0; i < 8; i++) {
    const x = -1.55 + i * 0.44;
    mb.box(x, 0, 1.13, 0.16, 1.86, 0.07, [0.42, 0.42, 0.45]);
    mb.box(x, 0, -1.13, 0.16, 1.86, 0.07, [0.42, 0.42, 0.45]);
  }
  for (const a of [-1, 1]) for (const b of [-1, 1]) for (const c of [-1, 1])
    mb.box(a * 1.76, b * 0.96, c * 1.06, 0.16, 0.16, 0.16, [0.16, 0.16, 0.18]);
  mb.box(-1.82, 0, 0.5, 0.05, 1.8, 0.07, [0.2, 0.2, 0.22]);
  mb.box(-1.82, 0, -0.5, 0.05, 1.8, 0.07, [0.2, 0.2, 0.22]);
  mb.box(0, 1.02, 0, 3.5, 0.06, 0.3, [0.35, 0.35, 0.38]);
  return mb.done();
}

function buildRock(rng, seed) {
  const mb = new MB();
  const t = (1 + Math.sqrt(5)) / 2;
  const verts = [
    [-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0],
    [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t],
    [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1],
  ].map(v => { const l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; });
  let faces = [
    [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
    [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
    [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
    [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1],
  ];
  const midCache = new Map();
  const mid = (a, b) => {
    const key = a < b ? `${a}_${b}` : `${b}_${a}`;
    if (midCache.has(key)) return midCache.get(key);
    const m = [(verts[a][0] + verts[b][0]) / 2, (verts[a][1] + verts[b][1]) / 2, (verts[a][2] + verts[b][2]) / 2];
    const l = Math.hypot(m[0], m[1], m[2]);
    verts.push([m[0] / l, m[1] / l, m[2] / l]);
    midCache.set(key, verts.length - 1);
    return verts.length - 1;
  };
  const nf = [];
  for (const [a, b, c] of faces) {
    const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a);
    nf.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]);
  }
  faces = nf;
  const disp = verts.map(v => {
    const h = Math.sin(v[0] * 127.1 + v[1] * 311.7 + v[2] * 74.7 + seed * 91.3) * 43758.5453;
    const n = h - Math.floor(h);
    const h2 = Math.sin(v[0] * 269.5 + v[2] * 183.3 + v[1] * 97.1 + seed * 13.7) * 24634.6345;
    const n2 = h2 - Math.floor(h2);
    return 0.72 + n * 0.34 + n2 * 0.16;
  });
  const P = verts.map((v, i) => [v[0] * disp[i], v[1] * disp[i] * 0.86, v[2] * disp[i]]);
  // flat-shaded, non-indexed: 3 verts per face + explicit index ramp
  for (const f of faces) {
    const [a, b, c] = f;
    const pa = P[a], pb = P[b], pc = P[c];
    const u = [pb[0] - pa[0], pb[1] - pa[1], pb[2] - pa[2]];
    const w = [pc[0] - pa[0], pc[1] - pa[1], pc[2] - pa[2]];
    let n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    const l = Math.hypot(n[0], n[1], n[2]) || 1;
    n = [n[0] / l, n[1] / l, n[2] / l];
    const shade = 0.75 + ((a * 37 + seed * 11) % 10) / 40;
    const col = [0.3 * shade, 0.28 * shade, 0.27 * shade, 1];
    mb.vert(pa, n, col, [pa[0], pa[1]], [0, 0, 0, 0], 0);
    mb.vert(pb, n, col, [pb[0], pb[1]], [0, 0, 0, 0], 0);
    mb.vert(pc, n, col, [pc[0], pc[1]], [0, 0, 0, 0], 0);
    mb.i.push(mb.n - 3, mb.n - 2, mb.n - 1);
  }
  return mb.done();
}

function buildGirder(rng) {
  const mb = new MB();
  const L = 16, rust = [0.3, 0.22, 0.17], steel = [0.21, 0.22, 0.25];
  mb.box(0, 0, 0, L, 0.16, 0.75, rust);
  mb.box(0, -1.0, 0, L, 0.16, 0.75, rust);
  mb.box(0, -0.5, 0, L, 0.9, 0.14, steel);
  for (let x = -6; x <= 6; x += 4) {
    mb.box(x, -0.5, 0, 0.16, 0.95, 0.6, steel);
    mb.boxAx([x + 2, -0.5, 0], [2, 0, 0], [0, 0.45, 0], [0, 0, 0.08], steel);
    mb.boxAx([x + 2, -0.5, 0], [2, 0, 0], [0, -0.45, 0], [0, 0, 0.08], steel);
  }
  mb.box(L / 2 - 0.3, 0.15, 0, 0.2, 0.14, 0.2, [1, 0.25, 0.2], { emis: [1.8, 0.4, 0.3, 1] });
  return mb.done();
}

function buildPlate(rng) {
  const mb = new MB();
  const steel = [0.19, 0.2, 0.23];
  mb.box(0, 0, 0, 9, 5.5, 0.35, steel);
  for (let x = -3.6; x <= 3.6; x += 1.8) mb.box(x, 0, 0.22, 0.2, 5.2, 0.16, [0.24, 0.25, 0.29]);
  mb.box(0, 2.4, 0.2, 8.4, 0.16, 0.2, [0.24, 0.25, 0.29]);
  mb.box(0, -2.4, 0.2, 8.4, 0.16, 0.2, [0.24, 0.25, 0.29]);
  mb.box(2.8, 1.2, 0.25, 1.4, 0.9, 0.18, [0.14, 0.15, 0.17]);
  mb.box(-2.2, -0.8, 0.25, 1.0, 1.6, 0.18, [0.14, 0.15, 0.17]);
  mb.box(-3.9, 2.1, 0.25, 0.3, 0.3, 0.12, [1, 0.6, 0.15], { emis: [1.5, 0.8, 0.2, 1] });
  mb.cyl([0, -3.1, 0], [1, 0, 0], 8, 0.14, 7, [0.26, 0.27, 0.3]);
  return mb.done();
}

function buildPod(rng) {
  const mb = new MB();
  const hull = [0.72, 0.74, 0.78];
  const dark = [0.14, 0.15, 0.18];
  // nose fan: hex ring at x=0.7 → nose point at x=2.1
  {
    const nose = [2.1, 0.02, 0];
    const ring = [];
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + Math.PI / 6;
      ring.push([0.7, 0.02 + Math.sin(a) * 0.3, Math.cos(a) * 0.3]);
    }
    for (let k = 0; k < 6; k++) {
      const pa = ring[k], pb = ring[(k + 1) % 6];
      const u = [pb[0] - nose[0], pb[1] - nose[1], pb[2] - nose[2]];
      const w = [pa[0] - nose[0], pa[1] - nose[1], pa[2] - nose[2]];
      let n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      const l = Math.hypot(n[0], n[1], n[2]) || 1;
      mb.tri(nose, pa, pb, [n[0] / l, n[1] / l, n[2] / l], hull);
    }
  }
  // mid body
  mb.box(-0.15, 0.02, 0, 1.75, 0.62, 0.72, hull);
  mb.box(-0.15, 0.3, 0, 1.6, 0.14, 0.5, dark);
  // canopy
  mb.box(0.45, 0.36, 0, 0.85, 0.16, 0.42, [0.3, 0.7, 0.95], { emis: [0.4, 0.9, 1.3, 0.9] });
  // racing stripes (aux 5 → instance color)
  mb.box(-0.15, 0.345, 0.3, 1.5, 0.03, 0.1, [1, 1, 1], { aux: 5 });
  mb.box(-0.15, 0.345, -0.3, 1.5, 0.03, 0.1, [1, 1, 1], { aux: 5 });
  // nacelles + engines + fins
  for (const zs of [-1, 1]) {
    mb.box(-0.95, -0.05, zs * 0.52, 1.5, 0.34, 0.3, hull);
    mb.box(-0.95, 0.14, zs * 0.52, 1.3, 0.06, 0.22, dark);
    mb.box(-1.72, -0.05, zs * 0.52, 0.06, 0.26, 0.24, [1, 0.5, 0.15], { emis: [1, 1, 1, 1], aux: 4 });
    mb.boxAx([-1.25, 0.28, zs * 0.62], [0.42, 0, 0], [0, 0.3, 0], [0, 0, 0.05], dark);
    mb.boxAx([-1.25, 0.42, zs * 0.78], [0.3, 0.22, 0], [0, 0, 0.16], [0.1 * zs, 0.18, 0], dark);
  }
  // tail boom + rear stripe
  mb.box(-1.35, 0.1, 0, 0.9, 0.16, 0.16, dark);
  mb.box(-1.35, 0.19, 0, 0.8, 0.02, 0.08, [1, 1, 1], { aux: 5 });
  // main engine
  mb.box(-1.85, 0.02, 0, 0.1, 0.4, 0.4, [1, 0.45, 0.12], { emis: [1, 1, 1, 1], aux: 4 });
  // headlight
  mb.box(1.5, 0.0, 0, 0.14, 0.14, 0.2, [1, 0.95, 0.85], { emis: [1.6, 1.5, 1.2, 1] });
  return mb.done();
}

function buildQuad() {
  const mb = new MB();
  mb.quad([-0.5, -0.5, 0], [0.5, -0.5, 0], [0.5, 0.5, 0], [-0.5, 0.5, 0], [0, 0, 1], [1, 1, 1, 1], [0, 0, 0, 1], 0, 1);
  return mb.done();
}

// ---------------------------------------------------------------------------
export function buildAllMeshes(device, rng) {
  const mk = (d) => makeMesh(device, d.verts, d.indices);
  return {
    secStd: mk(buildModule(rng, [false, true])),
    secWide: mk(buildModule(rng, [true, true])),
    door: mk(buildDoor(rng)),
    pane: mk(buildPane()),
    crate: mk(buildCrate(rng)),
    barrel: mk(buildBarrel()),
    container: mk(buildContainer(rng)),
    rockA: mk(buildRock(rng, 1.7)),
    rockB: mk(buildRock(rng, 5.3)),
    girder: mk(buildGirder(rng)),
    plate: mk(buildPlate(rng)),
    pod: mk(buildPod(rng)),
    quad: mk(buildQuad()),
  };
}

// glass pane instance list (matches module window layout)
export function paneTransforms() {
  const list = [];
  for (let i = 0; i < SHIP.N; i++) {
    const sides = isWide(i) ? [-1, 1] : [1];
    for (const s of sides) {
      list.push({
        sec: i,
        pos: [i * SHIP.S + (SHIP.WIN.x0 + SHIP.WIN.x1) / 2, (SHIP.WIN.y0 + SHIP.WIN.y1) / 2, s * (W2 + 0.2)],
        rotY: s > 0 ? Math.PI : 0,
        scale: [SHIP.WIN.x1 - SHIP.WIN.x0 + 0.3, SHIP.WIN.y1 - SHIP.WIN.y0 + 0.2, 1],
      });
    }
  }
  return list;
}