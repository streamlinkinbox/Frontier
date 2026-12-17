import * as THREE from 'three';
import { Part, V, shellPatch, beamSweep, tubeSweep, box } from '../core/builder.js';
import { C } from '../core/materials.js';
import { makeFreighterHull } from './hullProfile.js';
import { mulberry32, noise2, fbm2, clamp, mix, smoothstep } from '../core/noise.js';

const SB = 0.502;

function rustMask(s, v, side) {
  // vertical run-off streaks: stretched along v, tight along s
  const streak = noise2(s * 120 + side * 8, v * 5.5);
  let m = fbm2(s * 12 + side * 3.1, v * 6.5, 3) * 0.55 + streak * 0.6;
  m = smoothstep(0.42, 0.85, m);
  if (v < 0.34) m = Math.max(m, 0.62 + 0.25 * noise2(s * 20, v * 30));
  if (v < 0.18) m = Math.max(m, 0.85);
  if (v > 0.78) m *= 0.6;
  return clamp(m, 0, 1);
}

function plateColor(s, v, side, rng, opts = {}) {
  const rust = rustMask(s, v, side);
  const base = C.steel.clone().lerp(C.steelDark, 0.45 + 0.12 * noise2(s * 4, v * 5));
  let col;
  if (v < 0.255) {
    col = C.paintRed.clone().lerp(C.rustDeep, 0.3 + rust * 0.45);
  } else if (v < 0.30) {
    col = C.iron.clone().lerp(C.rustDeep, 0.4);
  } else {
    col = base;
  }
  col.lerp(C.rustDeep, rust * 0.6);
  col.lerp(C.rustBright, Math.max(0, rust - 0.55) * 0.9);
  if (opts.algae) col.lerp(C.algae, opts.algae);
  return col.multiplyScalar(0.95 + rng() * 0.09);
}

function metalTone(rng, rustAmt = 0.4) {
  return C.steel.clone().lerp(C.rust, rustAmt * (0.5 + rng() * 0.6)).multiplyScalar(0.82 + rng() * 0.3);
}

export function buildFreighter(materials) {
  const hull = makeFreighterHull();
  const rng = mulberry32(77123);
  const L = hull.L;
  const halfB = hull.halfB;

  function newParts() {
    return {
      plate: new Part('plating'),
      inner: new Part('inner'),
      frame: new Part('frames'),
      deck: new Part('deck'),
      paint: new Part('paint'),
      iron: new Part('iron'),
      glass: new Part('glass'),
      detail: new Part('detail'),
      silt: new Part('silt'),
    };
  }
  const segs = { bow: newParts(), stern: newParts() };
  const pick = (s) => (s > SB ? segs.bow : segs.stern);

  function breakAt(v) {
    return SB + (noise2(v * 5.4 + 2.2, 4.4) - 0.5) * 0.028;
  }

  // ------------------------------------------------------------ 1. inner shell
  for (const side of [1, -1]) {
    const nS = 90, nV = 40;
    const part = new Part();
    for (let i = 0; i < nS; i++) {
      for (let j = 0; j < nV; j++) {
        const v0 = j / nV, v1 = (j + 1) / nV;
        const s0 = i / nS, s1 = (i + 1) / nS;
        const sm = (s0 + s1) / 2;
        const b = breakAt((v0 + v1) / 2);
        if (sm < b - 0.003) addQuad(part, side, s0, Math.min(s1, b), v0, v1, -0.16);
        else if (sm > b + 0.003) addQuad(part, side, Math.max(s0, b), s1, v0, v1, -0.16);
      }
    }
    for (let i = 0; i < part.positions.length; i += 9) {
      const xm = (part.positions[i] + part.positions[i + 3] + part.positions[i + 6]) / 3;
      const dst = pick((xm - hull.x0) / L);
      for (let k = 0; k < 9; k++) dst.inner.positions.push(part.positions[i + k]);
      for (let k = 0; k < 9; k++) dst.inner.colors.push(part.colors[i + k]);
      dst.inner.triCount++;
    }
  }

  const _v = new THREE.Vector3();
  function addQuad(part, side, s0, s1, v0, v1, offset) {
    const pts = [
      hull.point(s0, v0, side), hull.point(s1, v0, side),
      hull.point(s1, v1, side), hull.point(s0, v1, side),
    ];
    const nms = [
      hull.normal(s0, v0, side), hull.normal(s1, v0, side),
      hull.normal(s1, v1, side), hull.normal(s0, v1, side),
    ];
    const P = pts.map((p, k) => V(p.x + nms[k].x * offset, p.y + nms[k].y * offset, p.z + nms[k].z * offset));
    const shade = 0.55 + noise2(s0 * 30, v0 * 30) * 0.4;
    const col = C.rustDeep.clone().lerp(C.steelDark, 0.5).multiplyScalar(shade);
    part.quad(P[0], P[1], P[2], P[3], col);
    part.quad(P[3], P[2], P[1], P[0], col.clone().multiplyScalar(0.75));
  }

  // --------------------------------------------------------- 2. plate strakes
  // Real shell plating: ~2.4 m strakes, 14-18 m plates, welded seams.
  const STRAKE_Y = [0.0, 2.3, 4.7, 7.1, 9.4, 11.6, 99];
  const vAt = (s, y) => {
    let lo = 0, hi = 1;
    for (let i = 0; i < 16; i++) {
      const mid = (lo + hi) * 0.5;
      if (hull.point(s, mid, 1).y < y) lo = mid; else hi = mid;
    }
    return (lo + hi) * 0.5;
  };
  const breach = { s: 0.30, v: 0.44, rs: 0.075, rv: 0.18, side: -1 };
  const breach2 = { s: 0.66, v: 0.58, rs: 0.045, rv: 0.13, side: 1 };
  const inBreach = (s, v, side) => {
    for (const b of [breach, breach2]) {
      if (b.side !== side) continue;
      const dx = (s - b.s) / b.rs, dy = (v - b.v) / b.rv;
      if (dx * dx + dy * dy < 1) return true;
    }
    return false;
  };

  for (const side of [1, -1]) {
    for (let k = 0; k < STRAKE_Y.length - 1; k++) {
      const y0 = STRAKE_Y[k];
      const y1 = STRAKE_Y[k + 1];
      let s = 0;
      while (s < 1) {
        const plateLen = (13 + rng() * 5) / L;
        let s0 = s, s1 = Math.min(1, s + plateLen);
        s = s1 + 0.0007;
        if (s1 - s0 < 0.02) continue;
        const smMid = (s0 + s1) / 2;
        const vc = vAt(smMid, (y0 + Math.min(y1, 14)) * 0.5);
        const b = breakAt(vc);
        let atBreak = false;
        if (s0 < b && s1 > b) {
          if (b - s0 > s1 - b) { s1 = b - 0.003; atBreak = true; }
          else { s0 = b + 0.003; atBreak = true; }
        }
        const sm = (s0 + s1) / 2;
        if (s1 - s0 < 0.015) continue;
        if (inBreach(sm, vc, side)) continue;
        const nearBreak = Math.abs(sm - b) < 0.05;
        if (nearBreak && rng() < 0.3) continue;
        if (fbm2(sm * 18 + side * 2, vc * 9, 2) > 0.8 && rng() < 0.4) continue;

        const part = new Part();
        const vA = vAt(s0, y0) + 0.0012;
        const vB = vAt(s0, y1) - 0.0012;
        const fn = (u, w) => {
          const sv = mix(s0, s1, u) + (atBreak ? (noise2(w * 5 + sm * 20, sm * 9) - 0.5) * 0.009 : 0);
          const svc = clamp(sv, 0, 1);
          const pw = hull.point(svc, 1, side);
          const pvA = hull.point(svc, vAt(svc, y0), side);
          const pvB = hull.point(svc, vAt(svc, y1), side);
          const vv = mix(vAt(svc, y0), vAt(svc, y1), w);
          const p = hull.point(svc, vv, side);
          const n = hull.normal(svc, vv, side);
          const dent = Math.sin(u * Math.PI) * Math.sin(w * Math.PI) * 0.012 - 0.004;
          void pw; void pvA; void pvB;
          return V(p.x + n.x * (0.02 + dent), p.y + n.y * (0.02 + dent), p.z + n.z * (0.02 + dent));
        };
        const col = plateColor(sm, (vc), side, rng, { algae: y0 < 3.5 ? 0.3 : y0 < 6 ? 0.12 : 0 })
    .lerp(plateColor(sm, vc, side, rng, { algae: y0 < 3.5 ? 0.2 : 0 }), 0.0)
    .multiplyScalar(0.97 + rng() * 0.05);
        shellPatch(part, fn, 0, 1, 0, 1, 3, 1, 0.05, () => col, { edges: false });
        pick(sm).plate.add(part);

        // longitudinal weld bead along the top edge of the plate
        if (k < STRAKE_Y.length - 2) {
          const weld = new Part();
          const wp = [];
          for (let i = 0; i <= 5; i++) {
            const s2 = mix(s0, s1, i / 5);
            const vv = vAt(s2, y1);
            const p = hull.point(s2, vv, side);
            const n = hull.normal(s2, vv, side);
            wp.push(V(p.x + n.x * 0.065, p.y + n.y * 0.065, p.z + n.z * 0.065));
          }
          tubeSweep(weld, wp, 0.032, 4, () => C.rust.clone().multiplyScalar(0.8), {
            ref: (cur, idx) => hull.normal(mix(s0, s1, idx / 5), vAt(mix(s0, s1, idx / 5), y1), side), caps: false,
          });
          pick(sm).frame.add(weld);
        }
        // vertical butt weld
        const butt = new Part();
        const bp = [];
        for (let i = 0; i <= 4; i++) {
          const vv = mix(vA, vB, i / 4);
          const p = hull.point(s1, vv, side);
          const n = hull.normal(s1, vv, side);
          bp.push(V(p.x + n.x * 0.07, p.y + n.y * 0.07, p.z + n.z * 0.07));
        }
        if (s1 < 0.995) {
          tubeSweep(butt, bp, 0.03, 4, () => C.rust.clone().multiplyScalar(0.75), {
            ref: (cur, idx) => hull.normal(s1, mix(vA, vB, idx / 4), side), caps: false,
          });
          pick(sm).frame.add(butt);
        }
      }
    }
  }

  // --------------------------------------------------- 3. torn plate flaps
  function tornFlap(side, sAnchor, vAnchor, ds, dv, outAngle, seed) {
    const part = new Part();
    const anchorS = sAnchor;
    const fn = (u, w) => {
      const spread = u;
      const s = clamp(anchorS + ds * spread * (0.7 + 0.3 * noise2(w * 4 + seed, seed)), 0, 1);
      const v = clamp(vAnchor + dv * (w - 0.5), 0, 1);
      const p = hull.point(s, v, side);
      const n = hull.normal(s, v, side);
      const bend = outAngle * spread * spread;
      return V(
        p.x + n.x * (0.09 + bend) + ds * 4 * spread * 0.06 * side,
        p.y + n.y * bend * 0.9 - spread * Math.abs(outAngle) * 0.55,
        p.z + n.z * (0.09 + bend)
      );
    };
    shellPatch(part, fn, 0, 1, 0, 1, 4, 3, 0.05, () =>
      plateColor(sAnchor, vAnchor, side, rng, { algae: 0.1 }).multiplyScalar(0.9), { edges: true });
    return part;
  }

  for (let i = 0; i < 14; i++) {
    const side = i % 3 === 0 ? 1 : -1;
    const b = breach;
    const ang = (i / 14) * Math.PI * 2;
    const s = b.s + Math.cos(ang) * b.rs * 1.15;
    const v = b.v + Math.sin(ang) * b.rv * 1.15;
    const flap = tornFlap(side, clamp(s, 0.05, 0.95), clamp(v, 0.05, 0.95),
      (rng() - 0.5) * 0.06, 0.1 + rng() * 0.1, 0.4 + rng() * 1.2, i);
    pick(clamp(s, 0, 1)).plate.add(flap);
  }
  // torn flaps at the fracture
  for (let i = 0; i < 10; i++) {
    const side = i % 2 ? 1 : -1;
    const v = 0.12 + (i / 10) * 0.8;
    const s = breakAt(v);
    const flap = tornFlap(side, s + 0.002 * (i % 3), clamp(v, 0.05, 0.95), 0.045, 0.2,
      1.6 + rng() * 2.2, i + 40);
    pick(s).plate.add(flap);
  }

  // ------------------------------------------------------------- 4. web frames
  for (let i = 0; i < 26; i++) {
    const s = 0.02 + (i / 25) * 0.96;
    if (Math.abs(s - breakAt(0.5)) < 0.02) continue;
    for (const side of [1, -1]) {
      const part = new Part();
      const steps = 26;
      const holes = [0.34, 0.52, 0.7];
      for (let j = 0; j < steps; j++) {
        const vA = 0.04 + (j / steps) * 0.9;
        const vB = 0.04 + ((j + 1) / steps) * 0.9;
        const vc = (vA + vB) / 2;
        if (holes.some((h) => Math.abs(vc - h) < 0.035)) continue;
        const path = [];
        const norms = [];
        for (const v of [vA, vB]) {
          const p = hull.point(s, v, side);
          const n = hull.normal(s, v, side);
          path.push(V(p.x - n.x * 0.4, p.y - n.y * 0.4, p.z - n.z * 0.4));
          norms.push(V(n.x, n.y, n.z));
        }
        beamSweep(part, path, 0.16, 0.55, () => C.rustDeep.clone().lerp(C.steelDark, 0.5)
          .multiplyScalar(0.75 + rng() * 0.3), { ref: (cur, idx) => norms[idx], caps: true });
      }
      // longitudinal deck stringer
      pick(s).frame.add(part);
    }
  }

  // longitudinal stiffeners inside (visible through the breach)
  for (const side of [1, -1]) {
    for (const vv of [0.28, 0.46, 0.64, 0.82]) {
      for (const [a0, a1] of [[0.03, breakAt(vv) - 0.005], [breakAt(vv) + 0.005, 0.97]]) {
        const p = [];
        const norms = [];
        const N = 40;
        for (let i = 0; i <= N; i++) {
          const s = mix(a0, a1, i / N);
          const q = hull.point(s, vv, side);
          const n = hull.normal(s, vv, side);
          p.push(V(q.x - n.x * 0.35, q.y - n.y * 0.35, q.z - n.z * 0.35));
          norms.push(V(n.x, n.y, n.z));
        }
        const part = new Part();
        beamSweep(part, p, 0.12, 0.34, () => C.steelDark.clone().lerp(C.rust, 0.55)
          .multiplyScalar(0.8), { ref: (cur, idx) => norms[idx] });
        pick((a0 + a1) / 2).frame.add(part);
      }
    }
  }

  // ------------------------------------------------------------ 5. main deck
  function deckPointAt(s, u, yOff = 0) {
    const p = hull.point(s, hull.deckV, 1);
    const camber = 0.28 * (1 - u * u);
    return V(p.x, hull.deckY(s) + camber + yOff, p.z * u);
  }

  for (const [a0, a1] of [[0.01, breakAt(0.5) - 0.003], [breakAt(0.5) + 0.003, 0.995]]) {
    const part = new Part();
    const nS = 60, nU = 22;
    for (let i = 0; i < nS; i++) {
      for (let j = 0; j < nU; j++) {
        const s0 = mix(a0, a1, i / nS), s1 = mix(a0, a1, (i + 1) / nS);
        const u0 = -0.97 + (1.94 * j) / nU, u1 = -0.97 + (1.94 * (j + 1)) / nU;
        const sm = (s0 + s1) / 2;
        // holes where holds are open
        const holdGap = isHoldGap(sm, (u0 + u1) / 2);
        if (holdGap) continue;
        if (fbm2(sm * 20, j * 0.6, 2) > 0.78 && rng() < 0.25) continue;
        const a = deckPointAt(s0, u0), b = deckPointAt(s0, u1);
        const c = deckPointAt(s1, u1), d = deckPointAt(s1, u0);
        const col = C.paintGreen.clone().lerp(C.steelDark, 0.45)
          .lerp(C.rust, rustMask(sm, 0.9, 1) * 0.45 + 0.08 * (j % 3 === 0 ? 1 : 0))
          .multiplyScalar(0.88 + rng() * 0.12);
        part.quad(a, b, c, d, col);
      }
    }
    pick((a0 + a1) / 2).deck.add(part);
  }

  function isHoldGap(s, u) {
    const holds = [
      { s0: 0.10, s1: 0.235 },
      { s0: 0.265, s1: 0.40 },
      { s0: 0.60, s1: 0.735 },
      { s0: 0.765, s1: 0.90 },
    ];
    return holds.some((h) => s > h.s0 && s < h.s1 && Math.abs(u) < 0.62);
  }

  // ------------------------------------------------- 6. hatch coamings/covers
  function buildHatches() {
    const holds = [
      { s0: 0.10, s1: 0.235 },
      { s0: 0.265, s1: 0.40 },
      { s0: 0.60, s1: 0.735 },
      { s0: 0.765, s1: 0.90 },
    ];
    for (const h of holds) {
      const target = pick((h.s0 + h.s1) / 2);
      // coaming: four walls
      const coamH = 1.15;
      for (const side of [1, -1]) {
        const part = new Part();
        const fn = (u, w) => {
          const s = mix(h.s0 - 0.004, h.s1 + 0.004, u);
          const base = deckPointAt(s, 0.64 * side);
          return V(base.x, base.y + coamH * w, base.z);
        };
        shellPatch(part, fn, 0, 1, 0, 1, 14, 2, 0.16, () =>
          plateColor((h.s0 + h.s1) / 2, 0.95, side, rng).lerp(C.rust, 0.4), { edges: true });
        target.deck.add(part);
      }
      for (const sEnd of [h.s0 - 0.004, h.s1 + 0.004]) {
        const part = new Part();
        const fn = (u, w) => {
          const base = deckPointAt(sEnd, mix(-0.64, 0.64, u));
          return V(base.x, base.y + coamH * w, base.z);
        };
        shellPatch(part, fn, 0, 1, 0, 1, 8, 2, 0.16, () =>
          plateColor(sEnd, 0.95, 1, rng).lerp(C.rust, 0.4), { edges: true });
        target.deck.add(part);
      }
      // corrugated hatch covers — some missing, one skewed
      const coverLife = rng();
      if (coverLife < 0.25) continue;
      const skew = coverLife > 0.8 ? (rng() - 0.5) * 0.5 : 0;
      const covers = 4;
      for (let c = 0; c < covers; c++) {
        if (rng() < 0.18) continue;
        const cs0 = mix(h.s0 + 0.006, h.s1 - 0.006, c / covers);
        const cs1 = mix(h.s0 + 0.006, h.s1 - 0.006, (c + 1) / covers) - 0.002;
        const part = new Part();
        const nRib = 9;
        for (let r = 0; r < nRib; r++) {
          const u0 = -0.62 + (1.24 * r) / nRib;
          const u1 = -0.62 + (1.24 * (r + 1)) / nRib;
          const rise = r % 2 === 0 ? 0.16 : 0.02;
          const quad = [
            deckPointAt(cs0, u0, coamH + rise), deckPointAt(cs0, u1, coamH + rise),
            deckPointAt(cs1, u1, coamH + rise), deckPointAt(cs1, u0, coamH + rise),
          ];
          if (skew) {
            const rot = new THREE.Matrix4().makeRotationY(skew);
            const piv = V(hull.point(cs0, hull.deckV, 1).x, 0, 0);
            const m = new THREE.Matrix4().makeTranslation(piv.x, 12, 0).multiply(rot)
              .multiply(new THREE.Matrix4().makeTranslation(-piv.x, -12, 0));
            quad.forEach((q) => q.applyMatrix4(m));
          }
          const col = C.rust.clone().lerp(C.steelDark, 0.35 + rng() * 0.3)
            .multiplyScalar(0.85 + (r % 2 ? 0.15 : 0));
          part.quad(quad[0], quad[1], quad[2], quad[3], col);
        }
        target.deck.add(part);
      }
    }
  }
  buildHatches();

  // ------------------------------------------------ 7. deckhouse & funnel
  function buildSuperstructure() {
    const target = segs.stern;
    const s0 = 0.045, s1 = 0.155;
    const decks = 3;
    const deckH = 2.55;
    const baseY = hull.deckY(0.1);
    const widthAt = (t) => 0.62 - 0.16 * t; // fraction of half beam
    for (let d = 0; d < decks; d++) {
      const y = baseY + d * deckH;
      const wFrac = widthAt(d / decks);
      for (const side of [1, -1]) {
        // front (forward) face and side faces as plates with window bands
        const part = new Part();
        const fn = (u, w) => {
          const s = mix(s0, s1, u);
          return V(hull.point(s, 1, 1).x - 0.4, y + deckH * w, side * widthAt(d / decks) * halfB * (1 - 0.02 * w));
        };
        shellPatch(part, fn, 0, 1, 0, 1, 12, 2, 0.14, () =>
          C.paintCream.clone().lerp(C.rust, 0.1 + rng() * 0.2), { edges: true });
        target.paint.add(part);

        // window band
        const win = new Part();
        for (let i = 0; i < 9; i++) {
          const u0 = 0.06 + i * 0.1, u1 = u0 + 0.07;
          const p0 = fn(u0, 0.58), p1 = fn(u1, 0.58), p2 = fn(u1, 0.78), p3 = fn(u0, 0.78);
          win.quad(
            V(p0.x + 0.08 * side * 0, p0.y, p0.z), V(p1.x, p1.y, p1.z),
            V(p2.x, p2.y, p2.z), V(p3.x, p3.y, p3.z),
            C.glass.clone().multiplyScalar(0.8 + rng() * 0.5)
          );
        }
        target.glass.add(win);
      }
      // front face
      const front = new Part();
      const fnF = (u, w) => {
        const x = hull.point(s0, 1, 1).x - 0.4;
        return V(x, y + deckH * w, mix(-widthAt(d / decks) * halfB, widthAt(d / decks) * halfB, u));
      };
      shellPatch(front, fnF, 0, 1, 0, 1, 10, 2, 0.14, () =>
        C.paintCream.clone().lerp(C.rust, 0.15), { edges: true });
      target.paint.add(front);
      // bridge front windows
      const fw = new Part();
      for (let i = 0; i < 8; i++) {
        const u0 = 0.08 + i * 0.11, u1 = u0 + 0.08;
        const a = fnF(u0, 0.62), b = fnF(u1, 0.62), c = fnF(u1, 0.86), d = fnF(u0, 0.86);
        fw.quad(V(a.x - 0.09, a.y, a.z), V(b.x - 0.09, b.y, b.z), V(c.x - 0.09, c.y, c.z), V(d.x - 0.09, d.y, d.z),
          C.glass.clone().multiplyScalar(0.9));
      }
      target.glass.add(fw);

      // open deck rails on each level
      for (const side of [1, -1]) {
        const railY = y + deckH;
        const zEdge = side * widthAt(d / decks) * halfB;
        const xa = hull.point(s0, 1, 1).x - 0.4;
        const xb = hull.point(s1, 1, 1).x - 0.4;
        const part = new Part();
        for (let i = 0; i <= 8; i++) {
          const x = mix(xa, xb, i / 8);
          beamSweep(part, [V(x, railY, zEdge), V(x, railY + 1.0, zEdge)], 0.06, 0.06,
            () => C.paintCream.clone().multiplyScalar(0.9), { ref: V(0, 0, 1) });
        }
        for (const hh of [0.45, 1.0]) {
          beamSweep(part, [V(xa, railY + hh, zEdge), V(xb, railY + hh, zEdge)], 0.05, 0.05,
            () => C.paintCream, { ref: V(0, 1, 0) });
        }
        target.detail.add(part);
      }
    }

    // bridge wings
    for (const side of [1, -1]) {
      const part = new Part();
      const y = baseY + (decks - 1) * deckH;
      box(part, V(hull.point(s0, 1, 1).x + 0.6, y + 0.1, side * (halfB * 0.78)), V(3.2, 0.3, 1.6),
        () => C.paintCream.clone().multiplyScalar(0.95));
      for (let i = 0; i <= 5; i++) {
        const x = hull.point(s0, 1, 1).x - 0.7 + i * 0.55;
        beamSweep(part, [V(x, y + 0.25, side * halfB * 0.86), V(x, y + 1.2, side * halfB * 0.86)], 0.05, 0.05,
          () => C.paintCream, { ref: V(0, 0, 1) });
      }
      beamSweep(part, [V(hull.point(s0, 1, 1).x - 0.7, y + 1.2, side * halfB * 0.86),
        V(hull.point(s0, 1, 1).x + 2.2, y + 1.2, side * halfB * 0.86)], 0.06, 0.06,
        () => C.paintCream, { ref: V(0, 1, 0) });
      target.paint.add(part);
    }

    // funnel
    const funnel = new Part();
    const fx = hull.point(s0 + 0.012, 1, 1).x + 6.0;
    const fy = baseY + decks * deckH;
    const fpath = [];
    for (let i = 0; i <= 6; i++) fpath.push(V(fx, fy + i * 0.55, 0));
    tubeSweep(funnel, fpath, (t) => 1.55 - 0.28 * t, 14, () =>
      C.paintRed.clone().lerp(C.rust, 0.25 + rng() * 0.2), { ref: V(1, 0, 0) });
    // white band + black top
    const band = new Part();
    const ringPts = [];
    for (let k = 0; k <= 18; k++) {
      const a = (k / 18) * Math.PI * 2;
      ringPts.push(V(fx + Math.cos(a) * 1.36, fy + 2.4, Math.sin(a) * 1.36));
    }
    tubeSweep(band, ringPts, 0.42, 6, () => C.paintCream, { caps: false });
    funnel.add(band);
    tubeSweep(funnel, [V(fx, fy + 3.2, 0), V(fx, fy + 3.5, 0)], 1.28, 14, () => C.iron, { ref: V(1, 0, 0) });
    target.paint.add(funnel);

    // radar mast + antennas
    const mast = new Part();
    const mBase = V(hull.point(s0, 1, 1).x + 0.2, baseY + decks * deckH, 0);
    tubeSweep(mast, [mBase, V(mBase.x, mBase.y + 8.5, 0)], 0.16, 6, () => C.paintCream, { ref: V(1, 0, 0) });
    for (const yy of [4.0, 6.2]) {
      const bar = [V(mBase.x, mBase.y + yy, -2.4), V(mBase.x, mBase.y + yy, 2.4)];
      tubeSweep(mast, bar, 0.07, 4, () => C.paintCream, { ref: V(1, 0, 0) });
    }
    // radar scanner
    box(mast, V(mBase.x, mBase.y + 7.2, 0), V(0.4, 0.28, 2.6), () => C.paintCream);
    target.detail.add(mast);
  }
  buildSuperstructure();

  // ------------------------------------------------------- 8. bow & stern ends
  function buildBowDetails() {
    const target = segs.bow;
    // forecastle breakwater (V-shaped plate)
    const bw = new Part();
    const sB = 0.905;
    const pts = [];
    for (let i = 0; i <= 10; i++) {
      const u = -0.7 + (1.4 * i) / 10;
      const p = deckPointAt(sB, u);
      pts.push(V(p.x, p.y, p.z));
    }
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const height = 1.6 * (1 - Math.abs(i / (pts.length - 1) - 0.5) * 0.5);
      shellPatch(bw, (u, w) => {
        const p = a.clone().lerp(b, u);
        return V(p.x - 0.4 * w, p.y + height * w, p.z);
      }, 0, 1, 0, 1, 2, 2, 0.1, () => plateColor(sB, 0.95, 1, rng).lerp(C.rust, 0.3), { edges: true });
    }
    target.paint.add(bw);

    // jackstaff + flag halyard
    const jack = new Part();
    const jp = deckPointAt(0.985, 0);
    tubeSweep(jack, [V(jp.x, jp.y, 0), V(jp.x + 0.3, jp.y + 7.5, 0)], 0.08, 5, () => C.paintCream, { ref: V(0, 0, 1) });
    target.detail.add(jack);

    // windlass drums and chain
    const wl = new Part();
    const base = hull.point(0.93, hull.deckV, 1);
    for (const zz of [-1.6, 1.6]) {
      tubeSweep(wl, [V(base.x, base.y + 0.6, zz), V(base.x + 0.1, base.y + 0.6, zz)], 0.55, 10,
        () => C.iron.clone().lerp(C.rust, 0.4), { ref: V(0, 1, 0) });
    }
    box(wl, V(base.x, base.y + 0.25, 0), V(2.4, 0.5, 2.2), () => C.steelDark);
    target.detail.add(wl);

    // hawse pipes / anchor pockets
    for (const side of [1, -1]) {
      const p = hull.point(0.965, 0.72, side);
      const n = hull.normal(0.965, 0.72, side);
      const ringPart = new Part();
      const ring = [];
      for (let k = 0; k <= 12; k++) {
        const a = (k / 12) * Math.PI * 2;
        ring.push(V(p.x + Math.cos(a) * 0.55, p.y + Math.sin(a) * 0.55, p.z + 0.2 * side));
      }
      tubeSweep(ringPart, ring, 0.09, 5, () => C.iron, { caps: false });
      target.detail.add(ringPart);
      // anchor chain hanging down the side
      const chain = new Part();
      for (let k = 0; k < 16; k++) {
        const q = hull.point(0.965 - k * 0.002, 0.72 - k * 0.035, side);
        const link = [];
        for (let j = 0; j <= 8; j++) {
          const a = (j / 8) * Math.PI * 2;
          link.push(V(q.x + Math.cos(a) * 0.13, q.y + Math.sin(a) * 0.13, q.z + n.z * 0.2));
        }
        tubeSweep(chain, link, 0.035, 4, () => C.iron.clone().lerp(C.rust, 0.6), { caps: false });
      }
      target.iron.add(chain);
    }
    // bulbous bow fairing
    const bulb = new Part();
    const b0 = hull.point(0.997, 0.12, 1);
    const bpath = [];
    for (let i = 0; i <= 8; i++) bpath.push(V(b0.x - 1.2 + i * 0.32, b0.y - 0.2 + Math.sin((i / 8) * 3) * 0.1, 0));
    tubeSweep(bulb, bpath, (t) => 1.1 * Math.sin(Math.PI * (0.25 + 0.7 * t)), 10,
      () => plateColor(0.99, 0.1, 1, rng, { algae: 0.25 }), { ref: V(0, 1, 0) });
    target.plate.add(bulb);
  }
  buildBowDetails();

  function buildSternDetails() {
    const target = segs.stern;
    // propeller: hub + five twisted blades
    const hubX = hull.point(0.02, 0.1, 1).x - 1.2;
    const hubY = 2.2;
    const prop = new Part();
    tubeSweep(prop, [V(hubX, hubY, 0), V(hubX - 1.1, hubY, 0)], (t) => 0.62 - 0.12 * t, 10,
      () => C.iron.clone().lerp(C.rust, 0.35), { ref: V(0, 1, 0) });
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const blade = new Part();
      const fn = (u, w) => {
        const r = 0.5 + u * 2.7;
        const chord = 1.5 * (1 - 0.25 * u);
        const pitch = 0.55 + u * 0.9;
        const tw = w * chord * 2 - chord;
        const ang = a + pitch * 0.5;
        const y = hubY + Math.sin(ang) * r + Math.cos(ang) * tw * 0.4;
        const z = Math.cos(ang) * r - Math.sin(ang) * tw;
        const x = hubX - Math.sin(pitch) * r * 0.55 + w * 0.06;
        return V(x, y, z);
      };
      shellPatch(blade, fn, 0, 1, 0, 0.5, 4, 3, 0.08, () =>
        C.iron.clone().lerp(C.rust, 0.3 + rng() * 0.2).multiplyScalar(0.9), { edges: true });
      prop.add(blade);
    }
    target.iron.add(prop);

    // rudder
    const rud = new Part();
    const rx = hull.point(0.008, 0.1, 1).x + 0.9;
    const fnR = (u, w) => V(rx - 0.2 * w, mix(0.4, 7.6, w), mix(-1.9, 1.9, u) * (1 + 0.05 * w));
    shellPatch(rud, fnR, 0, 1, 0, 1, 6, 8, 0.3, () =>
      plateColor(0.02, 0.2, 1, rng, { algae: 0.2 }), { edges: true });
    target.plate.add(rud);
    // rudder stock
    tubeSweep(target.iron, [V(rx, 3.2, 0), V(rx, 8.4, 0)], 0.4, 8, () => C.iron, { ref: V(1, 0, 0) });

    // lifeboat + davits
    const lb = new Part();
    const lbx = hull.point(0.07, hull.deckV, 1).x - 1.5;
    const lby = hull.deckY(0.07) + 3.0;
    const boat = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      boat.push(V(lbx - 3 + t * 6, lby + Math.sin(t * Math.PI) * 0.4, halfB * 0.6));
    }
    tubeSweep(lb, boat, (t) => 0.9 * Math.sin(Math.PI * clamp(t, 0.08, 0.95)), 8,
      () => C.containerOrange.clone().lerp(C.paintCream, 0.3), { ref: V(0, 1, 0) });
    target.paint.add(lb);
    for (const xx of [lbx - 2.4, lbx + 2.4]) {
      const dav = new Part();
      beamSweep(dav, [V(xx, lby - 1.2, halfB * 0.66), V(xx, lby + 2.2, halfB * 0.52),
        V(xx + 1.4, lby + 2.9, halfB * 0.4)], 0.16, 0.16, () => C.paintCream, { ref: V(0, 0, 1) });
      target.paint.add(dav);
    }
  }
  buildSternDetails();

  // ------------------------------------------------------------- 9. railings
  function buildRailings() {
    for (const [a0, a1] of [[0.02, breakAt(0.9) - 0.02], [breakAt(0.9) + 0.02, 0.985]]) {
      const target = pick((a0 + a1) / 2);
      for (const side of [1, -1]) {
        const part = new Part();
        const N = Math.round((a1 - a0) * 46);
        const tops = [];
        for (let i = 0; i <= N; i++) {
          const s = mix(a0, a1, i / N);
          const p = deckPointAt(s, 0.985 * side, 0.02);
          const h = 1.05;
          beamSweep(part, [V(p.x, p.y, p.z), V(p.x, p.y + h, p.z)], 0.045, 0.045,
            () => C.paintCream.clone().multiplyScalar(0.85), { ref: V(0, 0, 1) });
          tops.push(V(p.x, p.y + h, p.z));
        }
        for (const hh of [0.5, 1.0]) {
          const path = tops.map((p) => V(p.x, p.y - 1.05 + hh, p.z));
          tubeSweep(part, path, 0.038, 4, () => C.paintCream.clone().multiplyScalar(0.9), { caps: false });
        }
        target.detail.add(part);
      }
    }
  }
  buildRailings();

  // ------------------------------------------------------ 10. deck machinery
  function deckCrane(s, colorHex) {
    const target = pick(s);
    const base = deckPointAt(s, 0);
    const part = new Part();
    // pedestal
    tubeSweep(part, [V(base.x, base.y, 0), V(base.x, base.y + 2.4, 0)], (t) => 1.0 - 0.2 * t, 10,
      () => C.paintCream.clone().lerp(C.rust, 0.2), { ref: V(1, 0, 0) });
    const cabY = base.y + 2.6;
    box(part, V(base.x, cabY, 0), V(1.6, 1.4, 1.6), () => C.paintCream.clone().lerp(C.rust, 0.15));
    // jib
    const jib = [];
    const dir = new THREE.Vector3(1, 0.55, 0.15).normalize();
    for (let i = 0; i <= 6; i++) jib.push(V(base.x + dir.x * i * 2.2, cabY + dir.y * i * 2.2, dir.z * i * 2.2));
    beamSweep(part, jib, 0.55, 0.5, () => C.paintCream.clone().lerp(C.rust, 0.25), { ref: V(0, 1, 0) });
    // hoist cable + hook
    const tip = jib[jib.length - 1];
    tubeSweep(part, [tip, V(tip.x, base.y + 1.2, tip.z)], 0.03, 4, () => C.iron, { caps: false });
    box(part, V(tip.x, base.y + 1.0, tip.z), V(0.4, 0.5, 0.4), () => C.iron);
    target.detail.add(part);
  }
  deckCrane(0.33);
  deckCrane(0.7);

  // deck pipes
  for (const side of [1, -1]) {
    const part = new Part();
    for (const uu of [0.8, 0.86]) {
      for (const [a0, a1] of [[0.03, breakAt(0.8) - 0.01]]) {
        const path = [];
        for (let i = 0; i <= 20; i++) {
          const s = mix(a0, a1, i / 20);
          const p = deckPointAt(s, uu * side, 0.3);
          path.push(V(p.x, p.y, p.z));
        }
        tubeSweep(part, path, 0.13, 6, () => C.steel.clone().lerp(C.rust, 0.5), { caps: true });
      }
    }
    segs.stern.detail.add(part);
    const bowPipes = new Part();
    for (const uu of [0.8, 0.86]) {
      const path = [];
      for (let i = 0; i <= 20; i++) {
        const s2 = mix(breakAt(0.8) + 0.01, 0.97, i / 20);
        const p = deckPointAt(s2, uu * side, 0.3);
        path.push(V(p.x, p.y, p.z));
      }
      tubeSweep(bowPipes, path, 0.13, 6, () => C.steel.clone().lerp(C.rust, 0.5), { caps: true });
    }
    segs.bow.detail.add(bowPipes);
  }

  // bollards
  for (const s of [0.94, 0.86, 0.15, 0.25]) {
    const target = pick(s);
    for (const side of [1, -1]) {
      const part = new Part();
      const p = deckPointAt(s, 0.82 * side, 0.05);
      for (const dz of [-0.35, 0.35]) {
        tubeSweep(part, [V(p.x, p.y, p.z + dz), V(p.x, p.y + 0.5, p.z + dz)], 0.16, 8,
          () => C.iron.clone().lerp(C.rust, 0.45), { ref: V(1, 0, 0) });
      }
      target.detail.add(part);
    }
  }

  // containers, fallen and half-buried (visible cargo debris on deck)
  const containerCols = [C.containerOrange, C.containerBlue, C.containerGreen, C.containerOrange];
  for (let i = 0; i < 9; i++) {
    const s = 0.2 + rng() * 0.6;
    const part = new Part();
    const p = deckPointAt(s, (rng() - 0.5) * 1.2, 0.3);
    const col = containerCols[Math.floor(rng() * containerCols.length)].clone()
      .lerp(C.rust, 0.3 + rng() * 0.35);
    const rot = new THREE.Euler((rng() - 0.5) * 1.4, rng() * 3, (rng() - 0.5) * 1.4);
    // corrugated box
    const w = 2.4, h = 2.5, d = 6.0;
    const c = new Part();
    for (let sideZ of [-1, 1]) {
      for (let r = 0; r < 14; r++) {
        const z0 = -w / 2 + (w * r) / 14;
        const z1 = -w / 2 + (w * (r + 1)) / 14;
        const off = r % 2 ? 0.04 : 0.12;
        const a = V(-d / 2, -h / 2, z0 * sideZ * 1.0);
        const b = V(-d / 2, -h / 2, z1 * sideZ);
        const cc = V(-d / 2 - off, h / 2, z1 * sideZ);
        const dd = V(-d / 2 - off, h / 2, z0 * sideZ);
        c.quad(a, b, cc, dd, col.clone().multiplyScalar(0.92));
        // mirrored long side
        const a2 = V(d / 2, -h / 2, z0 * sideZ);
        const b2 = V(d / 2, -h / 2, z1 * sideZ);
        const c2 = V(d / 2 + off, h / 2, z1 * sideZ);
        const d2 = V(d / 2 + off, h / 2, z0 * sideZ);
        c.quad(a2, b2, c2, d2, col.clone().multiplyScalar(0.86));
      }
    }
    // ends
    c.quad(V(-d / 2, -h / 2, -w / 2), V(d / 2, -h / 2, -w / 2), V(d / 2, h / 2, -w / 2), V(-d / 2, h / 2, -w / 2), col);
    c.quad(V(d / 2, -h / 2, w / 2), V(-d / 2, -h / 2, w / 2), V(-d / 2, h / 2, w / 2), V(d / 2, h / 2, w / 2), col.clone().multiplyScalar(0.9));
    // roof
    c.quad(V(-d / 2, h / 2, -w / 2), V(-d / 2, h / 2, w / 2), V(d / 2, h / 2, w / 2), V(d / 2, h / 2, -w / 2), col.clone().multiplyScalar(1.05));
    const m = new THREE.Matrix4().makeRotationFromEuler(rot);
    const mm = new THREE.Matrix4().makeTranslation(p.x, p.y + 1.1, p.z).multiply(m);
    part.add(c, mm);
    pick(s).paint.add(part);
  }


  // -------------------------------------------------------- 11. silt & cargo
  // Decades of sediment: hold floors, deck drifts, and a pile inside the breach.
  const holdSpecs = [
    { s0: 0.10, s1: 0.235 }, { s0: 0.265, s1: 0.40 },
    { s0: 0.60, s1: 0.735 }, { s0: 0.765, s1: 0.90 },
  ];
  for (const h of holdSpecs) {
    const target = pick((h.s0 + h.s1) / 2);
    const part = new Part();
    const sMid = (h.s0 + h.s1) / 2;
    const floorY = hull.deckY(sMid) - 8.5;
    for (let i = 0; i < 10; i++) {
      for (let j = 0; j < 8; j++) {
        const s0 = mix(h.s0 + 0.004, h.s1 - 0.004, i / 10);
        const s1 = mix(h.s0 + 0.004, h.s1 - 0.004, (i + 1) / 10);
        const u0 = -0.6 + (1.2 * j) / 8;
        const u1 = -0.6 + (1.2 * (j + 1)) / 8;
        const p0 = deckPointAt(s0, u0), p1 = deckPointAt(s0, u1);
        const p2 = deckPointAt(s1, u1), p3 = deckPointAt(s1, u0);
        const n = (noise2(s0 * 30, u0 * 6) - 0.5) * 0.5;
        const y = floorY + n;
        const col = C.seabedDark.clone().lerp(C.rustDeep, 0.2 + rng() * 0.2)
          .multiplyScalar(0.7 + noise2(s0 * 20, u0 * 9) * 0.3);
        part.quad(
          V(p0.x, y, p0.z), V(p1.x, y, p1.z),
          V(p2.x, y + 0.1, p2.z), V(p3.x, y + 0.1, p3.z), col
        );
      }
    }
    target.silt.add(part);
    // ore / coal heap left in the hold
    if (rng() < 0.6) {
      const heap = new Part();
      const cx = deckPointAt(sMid, 0).x;
      const cz = 0;
      const rad = 4.5 + rng() * 2;
      for (let ring = 0; ring < 7; ring++) {
        const rr = rad * (1 - ring / 7);
        const yy = floorY + (ring / 7) * 1.6;
        for (let k = 0; k < 16; k++) {
          const a0 = (k / 16) * Math.PI * 2, a1 = ((k + 1) / 16) * Math.PI * 2;
          const hh = yy + (noise2(k * 2, ring * 3) - 0.5) * 0.4;
          const col = C.rustDeep.clone().lerp(C.steelDark, 0.35).multiplyScalar(0.7 + rng() * 0.3);
          heap.quad(
            V(cx + Math.cos(a0) * rr, hh, cz + Math.sin(a0) * rr),
            V(cx + Math.cos(a1) * rr, hh, cz + Math.sin(a1) * rr),
            V(cx + Math.cos(a1) * rr * 0.8, hh + 0.4, cz + Math.sin(a1) * rr * 0.8),
            V(cx + Math.cos(a0) * rr * 0.8, hh + 0.4, cz + Math.sin(a0) * rr * 0.8),
            col
          );
        }
      }
      target.silt.add(heap);
    }
  }

  // deck sediment drifts
  for (let i = 0; i < 44; i++) {
    const sv = 0.03 + rng() * 0.93;
    const uu = (rng() - 0.5) * 1.8;
    if (isHoldGap(sv, uu)) continue;
    const p = deckPointAt(sv, uu, 0.03);
    const size = 0.8 + rng() * 2.6;
    const part = new Part();
    const col = C.seabed.clone().lerp(C.seabedDark, rng() * 0.6).multiplyScalar(0.8 + rng() * 0.3);
    part.quad(
      V(p.x - size * 0.5, p.y, p.z - size * 0.35),
      V(p.x + size * 0.5, p.y + 0.03, p.z - size * 0.3),
      V(p.x + size * 0.45, p.y + 0.05, p.z + size * 0.4),
      V(p.x - size * 0.5, p.y + 0.02, p.z + size * 0.4), col
    );
    pick(sv).silt.add(part);
  }

  // sediment piled inside the breach
  {
    const target = pick(breach.s);
    const part = new Part();
    const sC = breach.s, vC = breach.v;
    for (let i = 0; i < 8; i++) {
      for (let j = 0; j < 8; j++) {
        const a0 = (i / 8) * Math.PI * 2, a1 = ((i + 1) / 8) * Math.PI * 2;
        const r0 = (j / 8) * 0.09, r1 = ((j + 1) / 8) * 0.09;
        const q = (a, r) => {
          const ss = sC + Math.cos(a) * r;
          const vv = vC + Math.sin(a) * r * 2.2;
          const p = hull.point(clamp(ss, 0, 1), clamp(vv, 0, 1), breach.side);
          const nn = hull.normal(clamp(ss, 0, 1), clamp(vv, 0, 1), breach.side);
          const height = 0.5 + (1 - j / 8) * 0.9;
          return V(p.x - nn.x * height, p.y - nn.y * height, p.z - nn.z * height);
        };
        part.quad(q(a0, r0), q(a1, r0), q(a1, r1), q(a0, r1),
          C.seabedDark.clone().lerp(C.seabed, 0.5).multiplyScalar(0.8 + rng() * 0.2));
      }
    }
    target.silt.add(part);
  }

  // ---------------------------------------------------------------- assemble
  const bowGroup = new THREE.Group();
  bowGroup.name = 'freighter-bow';
  const sternGroup = new THREE.Group();
  sternGroup.name = 'freighter-stern';
  const matMap = {
    plate: materials.paint,
    inner: materials.steel,
    frame: materials.steel,
    deck: materials.paint,
    paint: materials.paint,
    iron: materials.iron,
    glass: materials.glass,
    detail: materials.detail,
    silt: materials.sand,
  };
  const stats = { triangles: 0, meshes: 0, plates: 0 };
  function attach(group, ps) {
    for (const [key, part] of Object.entries(ps)) {
      if (part.empty) continue;
      const mesh = new THREE.Mesh(part.toGeometry(), matMap[key]);
      mesh.name = `freighter-${key}`;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
      stats.triangles += part.triCount;
      stats.meshes++;
      if (key === 'plate') stats.plates = Math.round(part.triCount / 20);
    }
  }
  attach(bowGroup, segs.bow);
  attach(sternGroup, segs.stern);

  return {
    hull,
    bowGroup,
    sternGroup,
    group: new THREE.Group().add(bowGroup, sternGroup),
    breakS: SB,
    stats,
  };
}
