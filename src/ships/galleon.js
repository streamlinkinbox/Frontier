import * as THREE from 'three';
import { Part, V, shellPatch, beamSweep, tubeSweep, box } from '../core/builder.js';
import { C } from '../core/materials.js';
import { makeGalleonHull, vAtY } from './hullProfile.js';
import { mulberry32, noise2, fbm2, clamp, mix, smoothstep } from '../core/noise.js';

const SB = 0.487; // break station

function woodTone(rng, opts = {}) {
  const { v = 0.5, burn = 0, sun = 0 } = opts;
  const base = C.wood.clone();
  const weathered = C.woodBleached.clone();
  const dark = C.woodDark.clone();
  const sun2 = C.woodSun.clone();
  let col = base.clone().lerp(sun2, 0.3 + 0.25 * rng());
  col.lerp(weathered, clamp(0.16 + sun * 0.46 + (rng() - 0.5) * 0.16, 0, 0.78));
  col.lerp(dark, clamp((1 - v) * 0.45 + burn * 0.75, 0, 0.9));
  const f = 0.93 + rng() * 0.14;
  col.multiplyScalar(f);
  return col;
}

function ironTone(rng, rust = 0.5) {
  const base = C.iron.clone().lerp(C.rust, rust);
  return base.multiplyScalar(0.82 + rng() * 0.4);
}

export function buildGalleon(materials) {
  const hull = makeGalleonHull();
  const rng = mulberry32(20260417);
  const L = hull.L;

  const segs = {
    bow: makePartSet(),
    stern: makePartSet(),
  };
  function makePartSet() {
    return {
      plank: new Part('planking'),
      plankIn: new Part('planking-inner'),
      inner: new Part('inner-shell'),
      frame: new Part('frames'),
      wood: new Part('structure'),
      iron: new Part('ironwork'),
      rope: new Part('rigging'),
      canvas: new Part('canvas'),
      glass: new Part('windows'),
      gun: new Part('ordnance'),
      sand: new Part('sand-fill'),
    };
  }
  const pick = (s) => (s > SB ? segs.bow : segs.stern);
  const pickBySide = (s, side) => pick(s);

  // ---------------------------------------------------------------- break line
  function breakAt(v) {
    return SB + (noise2(v * 6.2 + 3.1, 9.7) - 0.5) * 0.035;
  }

  // ------------------------------------------------------------ gunport layout
  const ports = [];
  for (const side of [1, -1]) {
    for (let i = 0; i < 9; i++) {
      const s = 0.3 + i * 0.055 + (rng() - 0.5) * 0.006;
      ports.push({ side, s, v: 0.615, ds: 0.0095, dv: 0.042, open: rng() > 0.25, lid: rng() > 0.4 });
    }
  }
  const inPort = (s, v, side) =>
    ports.some(
      (p) =>
        p.side === side &&
        Math.abs(s - p.s) < p.ds * 1.5 &&
        Math.abs(v - p.v) < p.dv * 1.7
    );

  // Big structural holes where plating has completely gone.
  const holes = [
    { s: 0.16, v: 0.42, rs: 0.045, rv: 0.13, side: 1 },
    { s: 0.2, v: 0.5, rs: 0.03, rv: 0.1, side: -1 },
    { s: 0.79, v: 0.55, rs: 0.032, rv: 0.09, side: 1 },
    { s: 0.62, v: 0.3, rs: 0.05, rv: 0.08, side: -1 },
  ];
  const inHole = (s, v, side) => {
    for (const h of holes) {
      if (h.side !== side) continue;
      const dx = (s - h.s) / h.rs;
      const dy = (v - h.v) / h.rv;
      if (dx * dx + dy * dy < 1) return true;
    }
    return false;
  };

  // ------------------------------------------------------------------ 1. shell
  // Dark inner shell so missing planks read as a real, hollow wreck interior.
  function buildInnerShell(side) {
    const s0 = 0, s1 = 1;
    const nS = 84, nV = 46;
    const part = new Part();
    for (let i = 0; i < nS; i++) {
      for (let j = 0; j < nV; j++) {
        const vA = j / nV, vB = (j + 1) / nV;
        const sA = mix(s0, s1, i / nS);
        const sB = mix(s0, s1, (i + 1) / nS);
        const sMid = (sA + sB) * 0.5;
        const vMid = (vA + vB) * 0.5;
        const bA = breakAt(vA) + (side > 0 ? 0 : 0.004);
        const bB = breakAt(vB);
        // Each half gets its own jagged boundary.
        if (sMid < Math.min(bA, bB) - 0.004) {
          // stern side: s from 0..break
          if (sA >= Math.min(bA, bB)) continue;
          addShellQuad(part, side, sA, Math.min(sB, bA), vA, vB, -0.115, true);
        } else if (sMid > Math.max(bA, bB) + 0.004) {
          if (sB <= Math.max(bA, bB)) continue;
          addShellQuad(part, side, Math.max(sA, bB), sB, vA, vB, -0.115, true);
        }
      }
    }
    return part;
  }

  const _tmpN = new THREE.Vector3();
  function addShellQuad(part, side, s0, s1, v0, v1, offset, doubleSided) {
    const pa = hull.point(s0, v0, side);
    const pb = hull.point(s1, v0, side);
    const pc = hull.point(s1, v1, side);
    const pd = hull.point(s0, v1, side);
    const na = hull.normal(s0, v0, side);
    const nb = hull.normal(s1, v0, side);
    const nc = hull.normal(s1, v1, side);
    const nd = hull.normal(s0, v1, side);
    const A = V(pa.x + na.x * offset, pa.y + na.y * offset, pa.z + na.z * offset);
    const Bv = V(pb.x + nb.x * offset, pb.y + nb.y * offset, pb.z + nb.z * offset);
    const Cv = V(pc.x + nc.x * offset, pc.y + nc.y * offset, pc.z + nc.z * offset);
    const D = V(pd.x + nd.x * offset, pd.y + nd.y * offset, pd.z + nd.z * offset);
    const shade = 0.72 + noise2(s0 * 40, v0 * 40) * 0.35;
    const col = C.woodTar.clone().multiplyScalar(shade);
    part.quad(A, Bv, Cv, D, col);
    if (doubleSided) part.quad(D, Cv, Bv, A, col.clone().multiplyScalar(0.7));
  }

  for (const side of [1, -1]) {
    const part = buildInnerShell(side);
    // route quads by geometry position: cheap split by s of each triangle
    for (let i = 0; i < part.positions.length; i += 9) {
      const xMid = (part.positions[i] + part.positions[i + 3] + part.positions[i + 6]) / 3;
      const sMid = (xMid - hull.x0) / L;
      splitTri(part, i, pick(sMid).inner);
    }
  }

  function splitTri(src, i, dst) {
    for (let k = 0; k < 9; k++) dst.positions.push(src.positions[i + k]);
    for (let k = 0; k < 9; k++) dst.colors.push(src.colors[i + k]);
    dst.triCount++;
  }

  // --------------------------------------------------------------- 2. planking
  const STRAKES = 44;
  for (const side of [1, -1]) {
    for (let k = 0; k < STRAKES; k++) {
      const va = k / STRAKES + 0.0045;
      const vb = (k + 1) / STRAKES - 0.0045;
      const vc = (va + vb) * 0.5;
      const sunRow = clamp((vc - 0.3) * 1.5, 0, 1);
      const strakeBase = woodTone(rng, { v: vc, sun: sunRow });
      let s = 0;
      while (s < 1) {
        const meters = 3.8 + rng() * 3.4;
        const s0raw = s;
        const s1raw = Math.min(1, s + meters / L);
        s = s1raw + 0.0018;
        if (s1raw - s0raw < 0.01) continue;

        const bMid = breakAt(vc);
        let s0 = s0raw, s1 = s1raw;
        let atBreak = false;
        if (s0raw < bMid && s1raw > bMid) {
          // plank spans the fracture: keep the longer side, trim with a ragged end
          if (bMid - s0raw > s1raw - bMid) { s1 = bMid - 0.004; atBreak = true; }
          else { s0 = bMid + 0.004; atBreak = true; }
        }
        const sMid = (s0 + s1) * 0.5;
        if (s1 - s0 < 0.012) continue;

        // damage masks
        const nearBreak = Math.abs(sMid - bMid) < 0.075;
        let missing = false;
        const patch = fbm2(sMid * 11 + side * 4.2, vc * 13.7, 3);
        if (inPort(sMid, vc, side)) continue;
        if (inHole(sMid, vc, side)) continue;
        if (nearBreak && rng() < 0.4) missing = true;
        if (vc > 0.72 && patch > 0.66 && rng() < 0.75) missing = true;
        if (sMid > bMid && vc > 0.6 && patch > 0.6 && rng() < 0.55) missing = true;
        if (sMid < bMid && vc > 0.78 && rng() < 0.35) missing = true;
        if (vc > 0.5 && vc < 0.72 && patch > 0.71 && rng() < 0.55) missing = true;
        if (vc < 0.24 && rng() < 0.35) missing = true;
        if (sMid > 0.9 && rng() < 0.18) missing = true;
        // long ragged gashes
        if (Math.abs(vc - 0.55) < 0.03 && sMid > 0.6 && sMid < 0.7 && rng() < 0.5) missing = true;
        if (missing) continue;

        const burn = nearBreak ? 0.5 : 0;
        const base = strakeBase.clone()
          .multiplyScalar(0.94 + rng() * 0.12)
          .lerp(C.woodDark, burn * 0.25);
        const endJag = atBreak ? 0.006 : 0.0008;
        const fn = (u, w) => {
          const sv = s1 > s0 ? mix(s0, s1, u) : s0;
          const ww = mix(va, vb, w);
          const edge = atBreak ? (1 - Math.abs(2 * u - 1)) * 0 : 0;
          const jag = (noise2(ww * 4.3 + sMid * 31, sMid * 17) - 0.5) * endJag * (u > 0.5 ? 1 : 0.15);
          const sv2 = clamp(sv + (s1 > s0 ? jag : 0) + edge, 0, 1);
          const p = hull.point(sv2, ww, side);
          const n = hull.normal(sv2, ww, side);
          const bulge = (noise2(ww * 9, sv2 * 30) - 0.5) * 0.012;
          return V(p.x + n.x * bulge, p.y + n.y * bulge, p.z + n.z * bulge);
        };
        const nu = clamp(Math.ceil((s1 - s0) * 22), 2, 5);
        const thickness = 0.055 + rng() * 0.03;
        const part = new Part();
        shellPatch(part, fn, 0, 1, 0, 1, nu, 1, thickness, () => base, { edges: true });
        const target = pick(sMid);
        target.plank.add(part);
      }
    }
  }

  // -------------------------------------------------------- 3. hanging planks
  for (let i = 0; i < 22; i++) {
    const side = rng() > 0.5 ? 1 : -1;
    const v = 0.3 + rng() * 0.55;
    const b = breakAt(v);
    const sA = b + 0.004;
    const sB = Math.min(0.995, b + 0.03 + rng() * 0.03);
    const vA = clamp(v - 0.02, 0, 1);
    const vB = clamp(v + 0.02, 0, 1);
    const temp = new Part();
    const fn = (u, w) => {
      const p = hull.point(mix(sA, sB, u), mix(vA, vB, w), side);
      return V(p.x, p.y, p.z);
    };
    shellPatch(temp, fn, 0, 1, 0, 1, 3, 1, 0.06, () => woodTone(rng, { v, sun: 0.6 }), { edges: true });
    // pivot at break edge, swing outwards like a torn, hanging strake
    const pivot = hull.point(b + 0.004, v, side);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion().setFromEuler(
      new THREE.Euler((rng() - 0.5) * 0.7, side * (0.5 + rng() * 0.9), (rng() - 0.5) * 0.6)
    );
    m.makeRotationFromQuaternion(q);
    m.setPosition(pivot.x, pivot.y, pivot.z);
    m.multiply(new THREE.Matrix4().makeTranslation(-pivot.x, -pivot.y, -pivot.z));
    const target = pick(sB);
    target.plank.add(temp, m);
  }

  // ----------------------------------------------------------------- 4. frames
  const nFrames = 38;
  for (let i = 0; i < nFrames; i++) {
    const s = 0.012 + (i / (nFrames - 1)) * 0.976;
    if (Math.abs(s - breakAt(0.5)) < 0.014) continue;
    for (const side of [1, -1]) {
      const broken = rng() < 0.35;
      const vEnd = broken ? 0.4 + rng() * 0.5 : 1.0;
      const steps = 22;
      const path = [];
      const normals = [];
      for (let j = 0; j <= steps; j++) {
        const v = 0.03 + (vEnd - 0.03) * (j / steps);
        const p = hull.point(s, v, side);
        const n = hull.normal(s, v, side);
        const inset = 0.17 + (j % 3) * 0.005;
        path.push(V(p.x + n.x * -inset, p.y + n.y * -inset, p.z + n.z * -inset));
        normals.push(V(n.x, n.y, n.z));
      }
      const col = C.woodDark.clone().lerp(C.wood, 0.25 + rng() * 0.3);
      const part = new Part();
      beamSweep(part, path, 0.26 + rng() * 0.05, 0.34, (t, idx) =>
        col.clone().multiplyScalar(0.8 + 0.35 * noise2(idx * 1.7, s * 50)), {
        ref: (cur, idx) => normals[Math.min(idx, normals.length - 1)],
        caps: true,
      });
      pick(s).frame.add(part);
    }
  }

  // ------------------------------------------------------- 5. keel & structure
  function buildKeel() {
    // stern half of the keel + sternpost + deadwood
    const sternPath = [];
    for (let j = 0; j <= 16; j++) {
      const s = mix(0.002, breakAt(0.04), j / 16);
      const p = hull.point(s, 0.0, 1);
      sternPath.push(V(p.x, p.y - 0.22, 0));
      if (j === 16) {
        // ragged broken end
        sternPath.push(V(p.x + 0.25, p.y - 0.42, 0));
      }
    }
    const bowPath = [];
    for (let j = 0; j <= 20; j++) {
      const s = mix(breakAt(0.04) + 0.005, 0.995, j / 20);
      const p = hull.point(s, 0.0, 1);
      bowPath.push(V(p.x, p.y - 0.22, 0));
    }
    beamSweep(segs.stern.wood, sternPath, 0.52, 0.62, () => C.woodTar.clone().multiplyScalar(0.9), { ref: V(0, 1, 0) });
    beamSweep(segs.bow.wood, bowPath, 0.52, 0.62, () => C.woodTar.clone().multiplyScalar(0.95), { ref: V(0, 1, 0) });

    // stem + stemson up the bow
    const stem = [];
    for (let j = 0; j <= 18; j++) {
      const v = (j / 18) * 0.99;
      const p = hull.point(0.999, v, 1);
      stem.push(V(p.x - 0.06, p.y, 0));
    }
    beamSweep(segs.bow.wood, stem, 0.4, 0.55, () => C.woodTar.clone().multiplyScalar(0.95), { ref: V(0, 0, 1) });

    // sternpost
    const sternpost = [];
    for (let j = 0; j <= 14; j++) {
      const v = (j / 14) * 0.86;
      const p = hull.point(0.004, v, 1);
      sternpost.push(V(p.x + 0.12, p.y, 0));
    }
    beamSweep(segs.stern.wood, sternpost, 0.42, 0.5, () => C.woodTar.clone().multiplyScalar(0.9), { ref: V(0, 0, 1) });
  }
  buildKeel();

  // Wales (heavy protective strakes) and rail cap
  function buildWales() {
    const bands = [
      { v0: 0.535, v1: 0.60, t: 0.14, col: 0.85 },
      { v0: 0.715, v1: 0.775, t: 0.11, col: 0.72 },
    ];
    for (const side of [1, -1]) {
      for (const band of bands) {
        for (const [sA, sB] of [[0, breakAt(0.55) - 0.006], [breakAt(0.55) + 0.006, 1]]) {
          const part = new Part();
          const fn = (u, w) => {
            const s = mix(sA, sB, u);
            const v = mix(band.v0, band.v1, w);
            const p = hull.point(s, v, side);
            const n = hull.normal(s, v, side);
            return V(p.x + n.x * 0.03, p.y + n.y * 0.03, p.z + n.z * 0.03);
          };
          shellPatch(part, fn, 0, 1, 0, 1, 40, 2, band.t, () => {
            const cc = C.woodTar.clone().lerp(C.woodDark, 0.4);
            return cc.multiplyScalar(band.col * (0.85 + Math.random() * 0.3));
          }, { edges: true });
          pick((sA + sB) * 0.5).wood.add(part);
        }
      }
      // gunwale / bulwark cap
      for (const [sA, sB] of [[0, breakAt(0.9) - 0.004], [breakAt(0.9) + 0.004, 1]]) {
        const path = [];
        const normals = [];
        for (let j = 0; j <= 30; j++) {
          const s = mix(sA, sB, j / 30);
          const p = hull.point(s, 1.0, side);
          const n = hull.normal(s, 1.0, side);
          path.push(V(p.x + n.x * 0.03, p.y + 0.02, p.z + n.z * 0.03));
          normals.push(V(0, 1, 0));
        }
        const part = new Part();
        beamSweep(part, path, 0.42, 0.16, () => C.woodDark.clone().lerp(C.wood, 0.3), {
          ref: (cur, idx) => normals[idx],
        });
        pick((sA + sB) * 0.5).wood.add(part);
      }
    }
  }
  buildWales();

  // ---------------------------------------------------------- 6. decks & beams
  function deckQuad(side, s, u0, u1, yOffset = 0) {
    const v = hull.deckV;
    const p0 = hull.point(s, v, side);
    const p1 = hull.point(s, v, side);
    const x = p0.x;
    const y = hull.deckY(s) + yOffset;
    const z0 = p0.z * u0;
    const z1 = p1.z * u1;
    return [V(x, y, z0), V(x, y, z1)];
  }

  function buildDeckBeams() {
    for (let i = 0; i < 26; i++) {
      const s = 0.02 + (i / 25) * 0.96;
      const b = breakAt(0.5);
      if (Math.abs(s - b) < 0.02) continue;
      const part = new Part();
      const y = hull.deckY(s);
      // cambered beam across the deck
      const p = hull.point(s, hull.deckV, 1);
      const half = p.z;
      const path = [];
      const N = 8;
      for (let j = 0; j <= N; j++) {
        const u = -1 + (2 * j) / N;
        path.push(V(p.x, y + 0.26 * (1 - u * u) - 0.06, half * u));
      }
      const col = () => C.woodDark.clone().lerp(C.wood, 0.2 + rng() * 0.25).multiplyScalar(0.95);
      beamSweep(part, path, 0.22, 0.3, col, { ref: V(0, 1, 0) });
      const collapsed = rng() < 0.3;
      const target = pick(s);
      if (collapsed) {
        const ang = (rng() - 0.5) * 0.55;
        const c = V(p.x, y - 0.3, 0);
        const m = new THREE.Matrix4()
          .makeTranslation(c.x, c.y, c.z)
          .multiply(new THREE.Matrix4().makeRotationX(ang))
          .multiply(new THREE.Matrix4().makeTranslation(-c.x, -c.y, -c.z));
        target.frame.add(part, m);
      } else {
        target.frame.add(part);
      }
    }
  }
  buildDeckBeams();

  function buildDeckPlanks() {
    // Areas of deck that survived — quarterdeck, forecastle, ragged edges amidships.
    const regions = [
      { s0: 0.015, s1: 0.155, keep: 0.94 },
      { s0: 0.155, s1: 0.30, keep: 0.55 },
      { s0: 0.30, s1: 0.44, keep: 0.26 },
      { s0: 0.545, s1: 0.64, keep: 0.3 },
      { s0: 0.64, s1: 0.78, keep: 0.55 },
      { s0: 0.78, s1: 0.95, keep: 0.82 },
    ];
    for (const reg of regions) {
      const nStrips = 30;
      for (let i = 0; i < nStrips; i++) {
        if (rng() > reg.keep) continue;
        const u0 = -1 + (2 * i) / nStrips + 0.004;
        const u1 = -1 + (2 * (i + 1)) / nStrips - 0.004;
        // break each strip into planks along x
        let s = reg.s0;
        while (s < reg.s1) {
          const len = (3.0 + rng() * 3.5) / L;
          const s0 = s;
          const s1 = Math.min(reg.s1, s + len);
          s = s1 + 0.0012;
          if (pseudoRandom(s0 * 97 + i * 13) < 0.12) continue;
          const part = new Part();
          const fn = (u, w) => {
            const sv = mix(s0, s1, u);
            const uu = mix(u0, u1, w);
            const p = hull.point(sv, hull.deckV, 1);
            const camber = 0.24 * (1 - uu * uu);
            return V(p.x, hull.deckY(sv) + camber - 0.02, p.z * uu);
          };
          const col = woodTone(rng, { v: 0.75, sun: 0.7 });
          shellPatch(part, fn, 0, 1, 0, 1, 2, 1, 0.07, () => col, { edges: true });
          pick((s0 + s1) * 0.5).wood.add(part);
        }
      }
    }
  }
  const pseudoRandom = (x) => noise2(x, 3.3);
  buildDeckPlanks();

  // ------------------------------------------------- 7. stern castle & forecastle
  function buildCastle() {
    // stern castle: upper works built off the rail line, tumbling home
    const s0 = 0.0, s1 = 0.175;
    const part = new Part();
    const winPart = new Part();
    const fn = (u, w) => {
      const s = mix(s0, s1, u);
      const t = w; // 0 at rail, 1 at top
      const railP = hull.point(s, 1, 1);
      const height = 2.9 * smoothstep(0.175, 0.02, s);
      const width = 1 - 0.16 * t;
      return V(railP.x - 0.55 * t * t - 0.2 * t, railP.y + height * t, railP.z * width);
    };
    for (const side of [1, -1]) {
      const fnSide = (u, w) => {
        const p = fn(u, w);
        return V(p.x, p.y, p.z * side);
      };
      shellPatch(part, fnSide, 0, 1, 0, 1, 34, 12, 0.16, (u, w) => {
        return woodTone(rng, { v: 0.8, sun: 0.3 }).multiplyScalar(0.92);
      }, { edges: true });
      // windows: two rows of stern lights
      for (let i = 0; i < 5; i++) {
        for (let row = 0; row < 2; row++) {
          const u = 0.12 + i * 0.17;
          const w = 0.34 + row * 0.3;
          if (rng() < 0.3) continue;
          const p = fnSide(u, w);
          const n = hull.normal(0.05, 1, side);
          const q = new Part();
          const wq = 0.055 + rng() * 0.02;
          const hq = 0.075;
          const c1 = V(p.x + 0.02, p.y - hq, p.z - wq);
          const c2 = V(p.x + 0.02, p.y - hq, p.z + wq);
          const c3 = V(p.x + 0.02, p.y + hq, p.z + wq);
          const c4 = V(p.x + 0.02, p.y + hq, p.z - wq);
          q.quad(c1, c2, c3, c4, C.glass.clone().multiplyScalar(0.9));
          // frame
          const fcol = C.woodDark;
          box(q, V(p.x + 0.04, p.y, p.z), V(0.07, hq * 2.3, wq * 2.25), () => fcol);
          winPart.add(q);
        }
      }
    }
    // poop deck cap with railing
    const cap = new Part();
    const nU = 26, nZ = 14;
    for (let i = 0; i < nU; i++) {
      for (let j = 0; j < nZ; j++) {
        if (pseudoRandom(i * 31 + j * 7) < 0.06) continue;
        const u0 = i / nU, u1 = (i + 1) / nU;
        const z0 = j / nZ, z1 = (j + 1) / nZ;
        for (const side of [1, -1]) {
          const p0 = fn(u0, 1), p1 = fn(u1, 1);
          const a = V(p0.x, p0.y + 0.05, p0.z * z0 * side);
          const b = V(p1.x, p1.y + 0.05, p1.z * z0 * side);
          const c = V(p1.x, p1.y + 0.05, p1.z * z1 * side);
          const d = V(p0.x, p0.y + 0.05, p0.z * z1 * side);
          const col = woodTone(rng, { v: 0.85, sun: 0.85 });
          cap.quad(a, b, c, d, col);
        }
      }
    }
    // rail posts along the top
    for (const side of [1, -1]) {
      for (let i = 0; i <= 8; i++) {
        const u = i / 8;
        const p = fn(u, 1);
        const post = new Part();
        beamSweep(post, [V(p.x, p.y, p.z * side), V(p.x, p.y + 0.85, p.z * side * 0.985)], 0.09, 0.09,
          () => C.woodDark, { ref: V(1, 0, 0) });
        cap.add(post);
      }
      const railPath = [];
      for (let i = 0; i <= 10; i++) {
        const p = fn(i / 10, 1);
        railPath.push(V(p.x, p.y + 0.85, p.z * side * 0.985));
      }
      beamSweep(cap, railPath, 0.07, 0.1, () => C.woodDark, { ref: V(0, 1, 0) });
    }
    segs.stern.wood.add(part);
    segs.stern.wood.add(cap);
    segs.stern.glass.add(winPart);

    // forecastle at the bow
    const fPart = new Part();
    const ffn = (u, w) => {
      const s = mix(0.855, 0.995, u);
      const railP = hull.point(s, 1, 1);
      const height = 1.5 * smoothstep(0.855, 0.93, s);
      const width = 1 - 0.1 * w;
      return V(railP.x, railP.y + height * w, railP.z * width);
    };
    for (const side of [1, -1]) {
      const fnSide = (u, w) => { const p = ffn(u, w); return V(p.x, p.y, p.z * side); };
      shellPatch(fPart, fnSide, 0, 1, 0, 1, 18, 6, 0.14, () => woodTone(rng, { v: 0.85, sun: 0.6 }), { edges: true });
      const deckPath = [];
      for (let i = 0; i <= 8; i++) {
        const p = ffn(i / 8, 1);
        deckPath.push(V(p.x, p.y + 0.02, p.z * side));
      }
      beamSweep(fPart, deckPath, 0.18, 0.12, () => C.woodDark, { ref: V(0, 1, 0) });
    }
    segs.bow.wood.add(fPart);
  }
  buildCastle();


  // ------------------------------------------------- 7b. transom, bowsprit, rudder
  function buildEnds() {
    // Transom face (flat stern) with its gallery of stern lights.
    const transom = new Part();
    const glass = new Part();
    const fnT = (u, w) => {
      const v = mix(0.02, 0.995, w);
      const p = hull.point(0.006, v, 1);
      // slight transom rake: lower face sits forward of the upper
      const x = p.x + 0.35 * (1 - w) + 0.25 * Math.abs(u);
      return V(x, p.y, p.z * u);
    };
    shellPatch(transom, fnT, -1, 1, 0, 1, 18, 22, 0.18, (u, w) =>
      woodTone(rng, { v: 0.8, sun: 0.55 }).multiplyScalar(0.9), { edges: true });

    // carvings: horizontal mouldings across the transom
    for (let r = 0; r < 5; r++) {
      const w = 0.6 + r * 0.075;
      const path = [];
      for (let i = 0; i <= 12; i++) {
        const u = -0.85 + (1.7 * i) / 12;
        const p = fnT(u, w);
        path.push(p.clone().add(V(0.06, 0, 0)));
      }
      beamSweep(transom, path, 0.09, 0.07, () => C.woodDark.clone().lerp(C.wood, 0.35), { ref: V(0, 1, 0) });
    }
    // stern lights
    for (let row = 0; row < 3; row++) {
      for (let i = 0; i < 5; i++) {
        if (rng() < 0.22) continue;
        const u = -0.68 + i * 0.34;
        const w = 0.66 + row * 0.095;
        const p = fnT(u, w);
        const wq = 0.09, hq = 0.075;
        const g = new Part();
        g.quad(
          V(p.x + 0.08, p.y - hq, p.z - wq), V(p.x + 0.08, p.y - hq, p.z + wq),
          V(p.x + 0.08, p.y + hq, p.z + wq), V(p.x + 0.08, p.y + hq, p.z - wq),
          C.glass.clone().multiplyScalar(0.85)
        );
        glass.add(g);
        const frame = new Part();
        box(frame, V(p.x + 0.1, p.y, p.z), V(0.09, hq * 2.35, wq * 2.3), () => C.woodDark);
        transom.add(frame);
      }
    }
    // transom cap rail
    const capPath = [];
    for (let i = 0; i <= 12; i++) {
      const u = -1 + (2 * i) / 12;
      const p = fnT(u, 0.995);
      capPath.push(p.clone().add(V(0.02, 0.06, 0)));
    }
    beamSweep(transom, capPath, 0.24, 0.16, () => C.woodDark, { ref: V(0, 1, 0) });
    segs.stern.wood.add(transom);
    segs.stern.glass.add(glass);

    // Bowsprit + beakhead
    const bowParts = new Part();
    const stemTop = hull.point(0.997, 0.86, 1);
    const dir = V(0.9, 0.42, 0).normalize();
    const bpath = [];
    for (let i = 0; i <= 10; i++) {
      bpath.push(V(stemTop.x + dir.x * 11 * (i / 10), stemTop.y + dir.y * 11 * (i / 10), 0));
    }
    tubeSweep(bowParts, bpath, (t) => 0.3 * (1 - 0.45 * t), 9,
      () => woodTone(rng, { v: 0.75, sun: 0.7 }), { ref: V(0, 1, 0) });
    // gammoning lashings
    for (let i = 0; i < 4; i++) {
      const t = 0.06 + i * 0.05;
      const ring = [];
      for (let k = 0; k <= 10; k++) {
        const a = (k / 10) * Math.PI * 2;
        ring.push(V(stemTop.x + dir.x * 11 * t + Math.cos(a) * 0.36, stemTop.y + dir.y * 11 * t + Math.sin(a) * 0.36, 0));
      }
      tubeSweep(bowParts, ring, 0.035, 4, () => C.rope.clone().multiplyScalar(0.8), { caps: false });
    }
    // beakhead platform and head rails
    const beak = new Part();
    const bp = [];
    for (let i = 0; i <= 6; i++) bp.push(V(hull.x1 - 0.2 + i * 0.28, hull.point(0.99, 0.9, 1).y - 0.4 - i * 0.09, 0));
    for (const side of [1, -1]) {
      for (let k = 0; k < 5; k++) {
        const t = k / 4;
        beamSweep(beak, [V(hull.x1 - 0.4 + t * 1.3, hull.point(0.985, 0.88, 1).y - 0.5, side * (1.5 - t * 0.9)),
          V(hull.x1 + 0.7 + t * 1.6, hull.point(0.99, 0.8, 1).y - 1.1, side * (1.1 - t * 0.5))],
          0.11, 0.13, () => woodTone(rng, { v: 0.7, sun: 0.8 }), { ref: V(0, 1, 0) });
      }
    }
    segs.bow.wood.add(bowParts);
    segs.bow.wood.add(beak);

    // Rudder hung on the sternpost, half buried in sand
    const rudder = new Part();
    const fnR = (u, w) => {
      const p = hull.point(0.004, 0.1, 1);
      return V(p.x + 0.55 - 0.15 * (1 - w), mix(-0.6, 3.0, w), mix(-0.55, 0.55, u) * (1 - 0.25 * w));
    };
    shellPatch(rudder, fnR, 0, 1, 0, 1, 2, 8, 0.22, () =>
      C.woodTar.clone().lerp(C.woodDark, 0.5).multiplyScalar(0.95), { edges: true });
    // pintles
    for (let i = 0; i < 3; i++) {
      const p = fnR(0.5, 0.35 + i * 0.2);
      const ring = [];
      for (let k = 0; k <= 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        ring.push(V(p.x + 0.1 + Math.cos(a) * 0.14, p.y + Math.sin(a) * 0.14, p.z * 0.4));
      }
      tubeSweep(rudder, ring, 0.03, 4, () => C.iron.clone().lerp(C.rust, 0.55), { caps: false });
    }
    segs.stern.wood.add(rudder);
  }
  buildEnds();


  // ------------------------------------------------------- 7c. sand ingress
  // Wind-blown sand that has poured through the fracture and settled in the hold.
  function buildSandFill() {
    const rows = [
      { a0: 0.006, a1: breakAt(0.5) - 0.006, side: 'stern', base: 4.35, lip: 0.8 },
      { a0: breakAt(0.5) + 0.006, a1: 0.72, side: 'bow', base: 3.15, lip: 0.4 },
    ];
    for (const row of rows) {
      const part = new Part();
      const nS = 46, nU = 14;
      const target = row.side === 'stern' ? segs.stern : segs.bow;
      for (let i = 0; i < nS; i++) {
        for (let j = 0; j < nU; j++) {
          const s0 = mix(row.a0, row.a1, i / nS);
          const s1 = mix(row.a0, row.a1, (i + 1) / nS);
          const u0 = -1 + (2 * j) / nU;
          const u1 = -1 + (2 * (j + 1)) / nU;
          const pt = (sv, uu) => {
            const p = hull.point(sv, vAtY(hull, sv, row.base - 0.35), 1);
            const nearBreak = 1 - Math.abs((sv - row.a1) / (row.a1 - row.a0 + 1e-6));
            const pile = Math.max(0, nearBreak - 0.82) / 0.18;
            const ripple = (noise2(sv * 34 + uu * 4, uu * 9) - 0.5) * 0.16;
            const bowl = 0.3 * Math.cos(uu * Math.PI * 0.5);
            const y = row.base + ripple + bowl + pile * row.lip * 1.8
              + Math.max(0, 1 - Math.abs(sv - row.a0) / 0.08) * 0.6;
            return V(p.x, y, p.z * uu * 0.995);
          };
          const col = C.sand.clone()
            .lerp(C.sandShade, 0.2 + noise2(s0 * 12, u0 * 4) * 0.4)
            .multiplyScalar(0.88 + 0.16 * noise2(s0 * 40, u1 * 20));
          part.quad(pt(s0, u0), pt(s0, u1), pt(s1, u1), pt(s1, u0), col);
        }
      }
      target.sand.add(part);
    }

    // sand lying in drifts on the surviving deck planking
    const dr = mulberry32(3141);
    for (let i = 0; i < 34; i++) {
      const sv = 0.03 + dr() * 0.92;
      const uu = (dr() - 0.5) * 1.7;
      const p = hull.point(sv, hull.deckV, 1);
      const y = hull.deckY(sv) + 0.24 * (1 - uu * uu) + 0.08;
      const size = 0.6 + dr() * 1.5;
      const c = C.sand.clone().multiplyScalar(0.9 + dr() * 0.15);
      const part = new Part();
      part.quad(
        V(p.x - size * 0.5, y, p.z * uu - size * 0.4),
        V(p.x + size * 0.5, y, p.z * uu - size * 0.35),
        V(p.x + size * 0.45, y + 0.04, p.z * uu + size * 0.4),
        V(p.x - size * 0.45, y + 0.04, p.z * uu + size * 0.4),
        c
      );
      pick(sv).sand.add(part);
    }
  }
  buildSandFill();


  // ------------------------------------------------ 7d. fracture timbers
  // Timbers still attached to each half, reaching into the gap: this is what
  // stops the two sections reading as separate boats.
  function buildFractureTimbers() {
    // bow half: broken deck beams and ceiling planking trailing aft
    for (let i = 0; i < 6; i++) {
      const v = 0.2 + i * 0.13;
      const side = i % 2 ? 1 : -1;
      const p0 = hull.point(breakAt(v) + 0.006, v, side);
      const len = 1.3 + rng() * 1.8;
      const droop = (rng() - 0.5) * 0.5;
      const sweep = (rng() - 0.5) * 0.9;
      const path = [];
      for (let k = 0; k <= 4; k++) {
        const t = k / 4;
        path.push(V(
          p0.x - len * t,
          p0.y + droop * t * t - 0.15 * t,
          p0.z * 0.94 + sweep * t * t
        ));
      }
      const part = new Part();
      beamSweep(part, path, 0.24 + rng() * 0.1, 0.3,
        (t) => woodTone(rng, { v, sun: 0.4 }).multiplyScalar(0.85), { ref: V(0, 1, 0) });
      segs.bow.wood.add(part);
    }
    // stern half: splintered stubs pointing forward
    for (let i = 0; i < 5; i++) {
      const v = 0.25 + i * 0.15;
      const side = i % 2 ? -1 : 1;
      const p0 = hull.point(breakAt(v) - 0.006, v, side);
      const len = 0.8 + rng() * 1.1;
      const path = [];
      for (let k = 0; k <= 3; k++) {
        const t = k / 3;
        path.push(V(p0.x + len * t, p0.y - 0.12 * t, p0.z * 0.95 + (rng() - 0.5) * 0.1));
      }
      const part = new Part();
      beamSweep(part, path, 0.2, 0.26, (t) => woodTone(rng, { v, sun: 0.35 }), { ref: V(0, 1, 0) });
      segs.stern.wood.add(part);
    }
    // snapped keel stub on the bow half
    const kp = hull.point(breakAt(0.04) + 0.004, 0.02, 1);
    const keelStub = new Part();
    beamSweep(keelStub,
      [V(kp.x, kp.y - 0.2, 0), V(kp.x - 2.1, kp.y - 0.55, 0.1), V(kp.x - 3.0, kp.y - 1.0, 0.22)],
      0.5, 0.6, () => C.woodTar.clone().multiplyScalar(0.9), { ref: V(0, 1, 0) });
    segs.bow.wood.add(keelStub);
  }
  buildFractureTimbers();

  // --------------------------------------------------------------- 8. ordnance
  function cannon(x, y, z, dir, scale = 1) {
    const part = new Part();
    const len = 1.55 * scale;
    const path = [];
    for (let i = 0; i <= 6; i++) {
      path.push(V(x + dir.x * len * (i / 6), y + dir.y * len * (i / 6) + 0.06 * (i / 6), z + dir.z * len * (i / 6)));
    }
    const col = () => C.iron.clone().lerp(C.rustDeep, 0.35 + rng() * 0.3);
    tubeSweep(part, path, (t) => (0.18 - 0.05 * t) * scale, 8, col, { ref: V(0, 1, 0) });
    // muzzle ring
    const end = path[path.length - 1];
    tubeSweep(part, [end.clone(), end.clone().addScaledVector(dir, 0.08 * scale)], 0.21 * scale, 8, () => C.iron, { ref: V(0, 1, 0) });
    // cascabel
    const back = V(x, y + 0.03, z);
    tubeSweep(part, [back, back.clone().addScaledVector(dir, -0.16 * scale)], 0.09 * scale, 6, () => C.iron, { ref: V(0, 1, 0) });
    return part;
  }

  for (const port of ports) {
    const p = hull.point(port.s, port.v, port.side);
    const n = hull.normal(port.s, port.v, port.side);
    const y = p.y;
    const target = pick(port.s);
    // recessed port interior
    const recess = new Part();
    const inset = 0.5;
    const s0 = port.s - port.ds, s1 = port.s + port.ds;
    const v0 = port.v - port.dv, v1 = port.v + port.dv;
    const corners = [
      hull.point(s0, v0, port.side), hull.point(s1, v0, port.side),
      hull.point(s1, v1, port.side), hull.point(s0, v1, port.side),
    ].map((q, i) => {
      const nn = hull.normal([s0, s1, s1, s0][i], [v0, v0, v1, v1][i], port.side);
      return V(q.x - nn.x * inset, q.y - nn.y * inset, q.z - nn.z * inset);
    });
    recess.quad(corners[0], corners[1], corners[2], corners[3], C.woodTar.clone().multiplyScalar(0.5));
    target.wood.add(recess);

    if (rng() < 0.7) {
      const dir = V(n.x, 0, n.z).normalize();
      const base = V(p.x - dir.x * 0.9, y, p.z - dir.z * 0.9);
      target.gun.add(cannon(base.x, base.y, base.z, dir, 0.95 + rng() * 0.15));
    }
    // port lid, hinged up
    if (port.lid) {
      const lid = new Part();
      const h = (v1 - v0) * 1.1;
      const w = (s1 - s0) * 1.0;
      const fn = (u, ww) => {
        const s = mix(s0 - w * 0.5, s1 + w * 0.5, u);
        const v = v0 + h * 0.4 + (v1 - v0) * ww;
        const q = hull.point(s, v, port.side);
        const nn = hull.normal(s, v, port.side);
        return V(q.x + nn.x * 0.18, q.y + nn.y * 0.18 + 0.12 * u, q.z + nn.z * 0.18);
      };
      shellPatch(lid, fn, 0, 1, 0, 1, 3, 1, 0.05, () => woodTone(rng, { v: 0.65, sun: 0.5 }), { edges: true });
      target.wood.add(lid);
    }
  }

  // --------------------------------------------------------------- 9. masts
  function mastPart(x, z, height, radius, leanX, leanZ, breakAtH, seed = 1) {
    const path = [];
    const N = 14;
    const dir = V(Math.sin(leanZ), Math.cos(leanZ), Math.sin(leanX)).normalize();
    const h = breakAtH ?? height;
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      path.push(V(x + dir.x * h * t, dir.y * h * t + 0.4, z + dir.z * h * t));
    }
    const part = new Part();
    const col = () => C.woodDark.clone().lerp(C.wood, 0.35 + rng() * 0.2);
    tubeSweep(part, path, (t) => radius * (1 - 0.45 * t), 10, col, { ref: V(1, 0, 0) });
    return { part, path, dir, h };
  }

  function addIronBands(part, path, count, r) {
    for (let i = 1; i <= count; i++) {
      const p = path[Math.floor((i / (count + 1)) * (path.length - 1))];
      const ring = [];
      for (let k = 0; k <= 10; k++) {
        const a = (k / 10) * Math.PI * 2;
        ring.push(V(p.x + Math.cos(a) * r * 1.08, p.y, p.z + Math.sin(a) * r * 1.08));
      }
      tubeSweep(part, ring, 0.035, 4, () => C.iron.clone().lerp(C.rust, 0.4), { caps: false });
    }
  }

  const mastPositions = [
    { x: hull.x0 + L * 0.55, z: 0, h: 15.5, r: 0.52, broken: 4.9, name: 'main' },
    { x: hull.x0 + L * 0.76, z: 0, h: 13.5, r: 0.46, broken: null, name: 'fore' },
    { x: hull.x0 + L * 0.24, z: 0, h: 11.0, r: 0.4, broken: 6.4, name: 'mizzen' },
  ];

  for (const mp of mastPositions) {
    const leanX = mp.name === 'fore' ? 0.16 : 0.02;
    const leanZ = mp.name === 'fore' ? -0.1 : 0.0;
    const m = mastPart(mp.x, mp.z, mp.h, mp.r, leanX, leanZ, mp.broken ?? mp.h);
    const target = pick(mp.x / L + 0.5);
    target.wood.add(m.part);
    addIronBands(target.iron, m.path, 3, mp.r);
    const baseY = m.path[0].y;
    const topY = m.path[m.path.length - 1].y;

    if (mp.broken) {
      // splintered stump
      const splinters = new Part();
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2 + rng();
        const len = 0.5 + rng() * 1.6;
        const p0 = V(mp.x + Math.cos(a) * mp.r * 0.5, topY, mp.z + Math.sin(a) * mp.r * 0.5);
        const p1 = V(p0.x + Math.cos(a) * 0.16, topY + len, p0.z + Math.sin(a) * 0.16);
        beamSweep(splinters, [p0, p1], 0.1, 0.12, () => woodTone(rng, { v: 0.6 }), { ref: V(1, 0, 0) });
      }
      target.wood.add(splinters);

      // fallen topmast lying across the deck / sand
      const fallDir = new THREE.Vector3(mp.name === 'main' ? 0.92 : -0.55, -0.42, mp.name === 'main' ? 0.28 : 0.62).normalize();
      const fallLen = 7 + rng() * 3;
      const deckStart = hull.deckY(clamp(mp.x / L + 0.5, 0.02, 0.98));
      const fpath = [];
      for (let i = 0; i <= 10; i++) {
        const t = i / 10;
        const p = V(mp.x + fallDir.x * fallLen * t, Math.max(1.1, deckStart + 0.4 + fallDir.y * fallLen * t * 0.8), mp.z + fallDir.z * fallLen * t);
        fpath.push(p);
      }
      const fp = new Part();
      tubeSweep(fp, fpath, (t) => 0.32 * (1 - 0.35 * t), 9, () => woodTone(rng, { v: 0.7, sun: 0.75 }), { ref: V(0, 1, 0) });
      target.wood.add(fp);
      // splintered fork at its broken end
      const fork = new Part();
      const end = fpath[fpath.length - 1];
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2;
        beamSweep(fork, [end, V(end.x + Math.cos(a) * 0.5, end.y + 0.35 + rng() * 0.4, end.z + Math.sin(a) * 0.5)],
          0.09, 0.11, () => woodTone(rng, { v: 0.6 }), { ref: V(0, 1, 0) });
      }
      target.wood.add(fork);
    } else {
      // yards + furled sails
      for (const frac of [0.62, 0.85]) {
        const y = mix(baseY, topY, frac);
        const yardLen = (hull.B * 0.55) * (1.18 - frac * 0.55);
        const yard = [];
        const tilt = (rng() - 0.5) * 0.25;
        for (let i = 0; i <= 10; i++) {
          const u = -1 + (2 * i) / 10;
          yard.push(V(mp.x + u * yardLen + Math.sin(tilt) * 0.0, y + u * tilt, mp.z + Math.cos(tilt * 3) * 0.0 + u * yardLen * 0.02));
        }
        // yard runs athwartships
        const yp = [];
        for (let i = 0; i <= 10; i++) {
          const u = -1 + (2 * i) / 10;
          yp.push(V(mp.x + u * yardLen * 0.06, y + u * tilt, mp.z + u * yardLen * 0.5));
        }
        const spar = new Part();
        tubeSweep(spar, yp, (t) => 0.16 * (1 - 0.3 * Math.abs(t * 2 - 1)), 7, () => woodTone(rng, { v: 0.7 }), { ref: V(1, 0, 0) });
        target.wood.add(spar);
        // furled sail bundle
        const sail = new Part();
        const sp = yp.map((p) => p.clone().add(V(0, -0.22, 0)));
        tubeSweep(sail, sp, (t) => 0.24 + 0.1 * Math.sin(t * 14), 8, () => C.canvas.clone().multiplyScalar(0.8), { ref: V(1, 0, 0) });
        target.canvas.add(sail);
      }
      // torn square sail still hanging from the fore yard
      if (mp.name === 'fore' && rng() < 0.95) {
        const canvas = new Part();
        const yardY = topY - 2.5;
        const halfW = hull.B * 0.34;
        const nz = 10, ny = 5;
        const drop = 3.8;
        for (let i = 0; i < nz; i++) {
          for (let j = 0; j < ny; j++) {
            if (noise2(i * 2.3 + 1.7, j * 3.1) > 0.76) continue;
            const z0 = -halfW + (2 * halfW) * (i / nz);
            const z1 = -halfW + (2 * halfW) * ((i + 1) / nz);
            const rag0 = j === ny - 1 ? (noise2(i * 3.7, 4.2) - 0.5) * 0.9 : 0;
            const y0 = yardY - drop * (j / ny);
            const y1 = yardY - drop * ((j + 1) / ny) + rag0;
            const bulge = 0.5 * Math.sin(Math.PI * ((i + 0.5) / nz)) * Math.sin(Math.PI * ((j + 0.5) / ny));
            const x = mp.x + 0.34 - bulge;
            const col = C.canvas.clone().multiplyScalar(0.62 + noise2(i * 1.3, j * 2.1) * 0.3);
            canvas.quad(
              V(x, y0, z0), V(x, y0, z1),
              V(x - 0.05, y1, z1), V(x - 0.05, y1, z0), col
            );
          }
        }
        // reef points / bolt rope along the head
        const head = [];
        for (let i = 0; i <= 10; i++) head.push(V(mp.x + 0.36, yardY - 0.05, -halfW + (2 * halfW) * (i / 10)));
        tubeSweep(canvas, head, 0.035, 4, () => C.rope.clone().multiplyScalar(0.8), { caps: false });
        target.canvas.add(canvas);
      }
    }
  }

  // ------------------------------------------------------------------ 10. ropes
  function rope(part, a, b, sag, radius = 0.035, color = C.rope) {
    const pts = [];
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      const p = a.clone().lerp(b, t);
      p.y -= Math.sin(t * Math.PI) * sag;
      pts.push(p);
    }
    tubeSweep(part, pts, radius, 4, () => color.clone().multiplyScalar(0.85 + rng() * 0.3), { caps: true });
  }

  for (const mp of mastPositions) {
    const target = pick(mp.x / L + 0.5);
    const topY = mp.broken ? V(mp.x, 3.5, 0).y : V(mp.x, mp.h * 0.92, 0).y;
    for (const side of [1, -1]) {
      const s = mp.x / L + 0.5;
      const rail = hull.point(s, 1, side);
      for (let i = 0; i < 3; i++) {
        const sOff = (i - 1) * 0.02;
        const rp = hull.point(clamp(s + sOff, 0.01, 0.99), 1, side);
        const top = V(mp.x + (rng() - 0.5) * 0.2, topY, 0);
        if (rng() < 0.25) continue;
        rope(target.rope, top, V(rp.x, rp.y - 0.1, rp.z), 0.35 + rng() * 0.3, 0.028);
      }
      // a snapped, hanging line
      if (rng() < 0.6) {
        const start = V(mp.x + 0.3, topY - 1.2, 0.4 * side);
        const end = V(mp.x + 2.0, topY - 6.5, 2.2 * side);
        rope(target.rope, start, end, 0.1, 0.026);
      }
    }
  }
  // stays between masts
  const mainTop = V(hull.x0 + L * 0.55, 3.6, 0);
  const foreTop = V(hull.x0 + L * 0.76, 11.8, 0);
  rope(segs.bow.rope, mainTop, foreTop, 1.4, 0.035);
  rope(segs.bow.rope, V(hull.x0 + L * 0.76, 11.2, 0), V(hull.x0 + L * 0.99, 8.2, 0), 0.9, 0.03);

  // ------------------------------------------------------------- 11. deck items
  function barrel(part, p, r, h, rot = null) {
    const path = [];
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      path.push(V(p.x, p.y + h * t, p.z));
    }
    const m = new THREE.Matrix4();
    if (rot) m.makeRotationFromEuler(rot);
    const tmp = new Part();
    const c = C.woodSun.clone().lerp(C.woodDark, 0.4 + rng() * 0.3);
    tubeSweep(tmp, path, (t) => r * (0.82 + 0.24 * Math.sin(t * Math.PI)), 10, () => c, { caps: true });
    for (const t of [0.12, 0.5, 0.88]) {
      const ring = [];
      for (let k = 0; k <= 10; k++) {
        const a = (k / 10) * Math.PI * 2;
        const rr = r * (0.82 + 0.24 * Math.sin(t * Math.PI)) * 1.04;
        ring.push(V(p.x + Math.cos(a) * rr, p.y + h * t, p.z + Math.sin(a) * rr));
      }
      tubeSweep(tmp, ring, 0.028, 4, () => C.iron.clone().lerp(C.rust, 0.5), { caps: false });
    }
    if (rot) {
      m.setPosition(0, 0, 0);
      tmp.add; // no-op to keep linter quiet
      const pivot = p.clone();
      const mm = new THREE.Matrix4().makeTranslation(pivot.x, pivot.y, pivot.z).multiply(m)
        .multiply(new THREE.Matrix4().makeTranslation(-pivot.x, -pivot.y, -pivot.z));
      part.add(tmp, mm);
    } else {
      part.add(tmp);
    }
  }

  const deckY = hull.deckY(0.1);
  barrel(segs.stern.wood, V(hull.x0 + L * 0.09, deckY - 0.2, 1.6), 0.42, 0.95);
  barrel(segs.stern.wood, V(hull.x0 + L * 0.075, deckY - 0.2, -2.3), 0.4, 0.9, new THREE.Euler(0.2, 0.4, 1.35));
  barrel(segs.bow.wood, V(hull.x0 + L * 0.82, 2.2, 4.0), 0.45, 1.0, new THREE.Euler(1.2, 0.3, 0.4));

  // capstan on the quarterdeck
  {
    const part = new Part();
    const px = hull.x0 + L * 0.18;
    const py = hull.deckY(0.18);
    const body = [];
    for (let i = 0; i <= 5; i++) body.push(V(px, py + i * 0.16, 0));
    tubeSweep(part, body, (t) => 0.42 - 0.16 * t, 12, () => C.woodDark.clone().lerp(C.wood, 0.3), { caps: true });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const bar = [];
      for (let k = 0; k <= 3; k++) {
        const t = k / 3;
        bar.push(V(px + Math.cos(a) * 1.25 * t, py + 0.62, Math.sin(a) * 1.25 * t));
      }
      tubeSweep(part, bar, 0.05, 5, () => C.wood, { caps: true });
    }
    segs.stern.wood.add(part);
  }

  // hatch grating
  {
    const part = new Part();
    const cx = hull.x0 + L * 0.2;
    const cy = hull.deckY(0.2);
    for (let i = -3; i <= 3; i++) {
      const b = [];
      for (let k = 0; k <= 2; k++) b.push(V(cx - 0.9 + k * 0.9, cy + 0.06, i * 0.42));
      beamSweep(part, b, 0.08, 0.09, () => C.woodDark, { ref: V(0, 1, 0) });
    }
    for (let i = -2; i <= 2; i++) {
      const b = [];
      for (let k = 0; k <= 2; k++) b.push(V(cx + i * 0.5, cy + 0.15, -1.35 + k * 1.35));
      beamSweep(part, b, 0.07, 0.08, () => C.woodDark, { ref: V(0, 1, 0) });
    }
    segs.stern.wood.add(part);
  }

  // ship's wheel on the quarterdeck
  {
    const part = new Part();
    const px = hull.x0 + L * 0.055;
    const py = hull.deckY(0.055) + 1.0;
    const rim = [];
    for (let i = 0; i <= 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      rim.push(V(px + Math.cos(a) * 0.62, py + Math.sin(a) * 0.62, 0.0));
    }
    tubeSweep(part, rim, 0.05, 5, () => C.woodDark, { caps: false });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const sp = [V(px, py, 0), V(px + Math.cos(a) * 0.62, py + Math.sin(a) * 0.62, 0)];
      tubeSweep(part, sp, 0.04, 4, () => C.woodDark, { caps: false });
    }
    // pedestal
    beamSweep(part, [V(px, hull.deckY(0.055), 0), V(px, py - 0.55, 0)], 0.18, 0.18, () => C.woodDark, { ref: V(0, 0, 1) });
    segs.stern.wood.add(part);
  }

  // anchor leaning against the hull + chain
  {
    const part = new Part();
    const ax = hull.x0 + L * 0.93;
    const az = 5.2;
    const ay = 1.2;
    const stock = [V(ax, ay, az), V(ax - 2.0, ay + 1.4, az)];
    tubeSweep(part, stock, 0.11, 6, () => C.iron.clone().lerp(C.rust, 0.55), { ref: V(0, 0, 1) });
    // arms
    for (const sgn of [-1, 1]) {
      const arm = [];
      for (let i = 0; i <= 5; i++) {
        const t = i / 5;
        arm.push(V(ax - 2.0 + Math.cos(t * 1.5) * 0.9 * sgn, ay + 1.4 + Math.sin(t * 1.5) * 0.5, az));
      }
      tubeSweep(part, arm, 0.09, 5, () => C.iron.clone().lerp(C.rust, 0.5), { ref: V(0, 0, 1) });
    }
    // stock
    const st = [V(ax + 0.25, ay + 0.65, az - 0.9), V(ax + 0.25, ay + 0.65, az + 0.9)];
    tubeSweep(part, st, 0.075, 5, () => C.woodDark, { ref: V(1, 0, 0) });
    segs.bow.iron.add(part);

    // chain links
    const chain = new Part();
    for (let i = 0; i < 22; i++) {
      const t = i / 22;
      const p = V(ax - 2.2 - t * 0.5, ay + 1.8 + t * 1.6 + Math.sin(t * 6) * 0.1, az + t * 2.2);
      const ring = [];
      for (let k = 0; k <= 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        ring.push(V(p.x + Math.cos(a) * 0.1, p.y + Math.sin(a) * 0.1, p.z));
      }
      tubeSweep(chain, ring, 0.028, 4, () => C.iron.clone().lerp(C.rust, 0.6), { caps: false });
    }
    segs.bow.iron.add(chain);
  }

  // collapsed crates and a fallen cannon in the break
  for (let i = 0; i < 7; i++) {
    const part = new Part();
    const s = 0.3 + rng() * 0.5;
    const p = hull.point(s, 0.15, rng() > 0.5 ? 1 : -1);
    const size = 0.5 + rng() * 0.5;
    box(part, V(p.x, p.y + size * 0.4, p.z * 0.9), V(size, size * 0.8, size * 0.9),
      () => woodTone(rng, { v: 0.5, sun: 0.4 }),
      new THREE.Euler((rng() - 0.5) * 0.6, rng() * 3, (rng() - 0.5) * 0.5));
    pick(s).wood.add(part);
  }
  {
    const dir = V(0.5, 0, 1).normalize();
    segs.bow.gun.add(cannon(hull.x0 + L * 0.54, 1.2, 2.2, dir, 1.1));
  }

  // ----------------------------------------------------------------- assemble
  const bowGroup = new THREE.Group();
  bowGroup.name = 'galleon-bow';
  const sternGroup = new THREE.Group();
  sternGroup.name = 'galleon-stern';

  const matMap = {
    plank: materials.wood,
    plankIn: materials.woodIn,
    inner: materials.woodIn,
    frame: materials.wood,
    wood: materials.wood,
    iron: materials.iron,
    rope: materials.rope,
    canvas: materials.canvas,
    glass: materials.glass,
    gun: materials.detail,
    sand: materials.sand,
  };

  const stats = { triangles: 0, meshes: 0, planks: 0 };
  function attach(group, partSet) {
    for (const [key, part] of Object.entries(partSet)) {
      if (part.empty) continue;
      const mesh = new THREE.Mesh(part.toGeometry(), matMap[key]);
      mesh.name = `galleon-${key}`;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
      stats.triangles += part.triCount;
      stats.meshes++;
      if (key === 'plank') stats.planks += part.triCount / 20;
    }
  }
  attach(bowGroup, segs.bow);
  attach(sternGroup, segs.stern);

  const box3 = new THREE.Box3().setFromObject(bowGroup);
  const box2 = new THREE.Box3().setFromObject(sternGroup);
  box3.union(box2);

  return {
    hull,
    bowGroup,
    sternGroup,
    group: new THREE.Group().add(bowGroup, sternGroup),
    breakS: SB,
    bounds: box3,
    stats,
  };
}
