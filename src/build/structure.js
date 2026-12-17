// ============================================================
// Structure — excavation site, footings, core, columns, slabs,
// edge beams, rebar cages & mats, safety rails, tower crane.
// Every element carries aBirth/aWindow for the construction sim.
// ============================================================
import { B, C, bent, dowel } from '../core/geo.js';
import { T, slabT, colT, storySpan } from '../core/palette.js';

export const SLAB = 0.32; // slab thickness

export function buildStructure(spec, L) {
  const { w, d, floors, maxFloor, ySlab, storyH, xs, zs, core, brokenCols, damage } = spec;
  const mf = maxFloor; // stories actually built (0..mf-1), top slab index = mf
  const ss = storySpan(floors);
  const sheared = mf < floors;

  // ---------- excavation site (visible until foundations are poured) ----------
  L.add('rubble', B(w + 3.2, 0.3, d + 3.2, { y: 0.15 }, 0.0, T.pitEnd + 0.3)); // dirt pad
  L.add('charred', B(w + 1.4, 0.12, d + 1.4, { y: 0.06 }, 0.0, T.pitEnd + 0.2)); // dark trench floor

  // ---------- footings + starter rebar ----------
  const colPts = [];
  for (const x of xs) for (const z of zs) {
    if (Math.abs(x - core.x) < core.w / 2 + 0.5 && Math.abs(z - core.z) < core.d / 2 + 0.5) continue; // core zone
    colPts.push([x, z]);
  }
  for (const [x, z] of colPts) {
    L.add('concrete', B(2.1, 0.5, 2.1, { x, y: 0.35 }, 0.5, colT(0, floors) - 0.5));
    // starter bars poking up before columns arrive
    for (const [ox, oz] of [[-0.16, -0.16], [0.16, -0.16], [-0.16, 0.16], [0.16, 0.16]]) {
      L.add('rebar', C(0.025, 0.85, { x: x + ox, y: 0.95, z: z + oz }, 0.6, colT(0, floors) - 0.6 + 0.3));
    }
    L.add('rebar', B(0.42, 0.05, 0.42, { x, y: 0.62 }, 0.6, colT(0, floors) - 0.6 + 0.3)); // footing mat
  }
  // core mat
  L.add('concrete', B(core.w + 1.6, 0.55, core.d + 1.6, { x: core.x, z: core.z, y: 0.32 }, 0.55, colT(0, floors) - 0.5));

  // ---------- base plinth (hides the site-to-street step) ----------
  L.add('concrete', B(w + 0.5, 0.7, d + 0.5, { y: 0.05 }, slabT(0, floors), 0));
  L.add('concrete', B(w, SLAB, d, { y: ySlab[0] - SLAB / 2 }, slabT(0, floors), 0)); // ground slab

  // ---------- core (elevator / stair shaft) ----------
  const coreTop = ySlab[mf] + (sheared ? 0 : spec.coreBulk);
  for (let i = 0; i < mf; i++) {
    const y0 = ySlab[i], y1 = ySlab[i + 1] - SLAB;
    const h = y1 - y0;
    const cy = (y0 + y1) / 2;
    const t = 0.28;
    const b = colT(i, floors);
    const cw = core.w, cd = core.d, cx = core.x, cz = core.z;
    L.add('concrete', B(cw, h, t, { x: cx, y: cy, z: cz - cd / 2 + t / 2 }, b, 0));
    L.add('concrete', B(cw, h, t, { x: cx, y: cy, z: cz + cd / 2 - t / 2 }, b, 0));
    L.add('concrete', B(t, h, cd - t * 2, { x: cx - cw / 2 + t / 2, y: cy, z: cz }, b, 0));
    L.add('concrete', B(t, h, cd - t * 2, { x: cx + cw / 2 - t / 2, y: cy, z: cz }, b, 0));
  }
  if (!sheared) {
    // bulkhead above roof
    const y0 = ySlab[mf], h = spec.coreBulk;
    const t = 0.28, cy = y0 + h / 2, cw = core.w, cd = core.d, cx = core.x, cz = core.z;
    const b = T.roof - 0.15;
    L.add('concrete', B(cw, h, t, { x: cx, y: cy, z: cz - cd / 2 + t / 2 }, b, 0));
    L.add('concrete', B(cw, h, t, { x: cx, y: cy, z: cz + cd / 2 - t / 2 }, b, 0));
    L.add('concrete', B(t, h, cd - t * 2, { x: cx - cw / 2 + t / 2, y: cy, z: cz }, b, 0));
    L.add('concrete', B(t, h, cd - t * 2, { x: cx + cw / 2 - t / 2, y: cy, z: cz }, b, 0));
    L.add('concrete', B(cw + 0.3, 0.24, cd + 0.3, { x: cx, y: y0 + h + 0.12, z: cz }, b + 0.1, 0));
  }

  // ---------- columns, rebar cages, slabs, beams, rails ----------
  for (let i = 0; i < mf; i++) {
    const y0 = ySlab[i];
    const y1 = ySlab[i + 1];
    const cTop = y1 - SLAB;
    const ch = cTop - y0;
    const cy = (y0 + cTop) / 2;
    const bCol = colT(i, floors);
    const bRebar = bCol - ss * 0.35;
    const broken = brokenCols && brokenCols.has(i);

    // columns
    for (const [x, z] of colPts) {
      if (!broken) {
        L.add('concrete', B(0.45, ch, 0.45, { x, y: cy, z }, bCol, 0));
      }
      // rebar cage: 4 verticals + stirrup collars (stays inside concrete; exposed if spalled)
      for (const [ox, oz] of [[-0.15, -0.15], [0.15, -0.15], [-0.15, 0.15], [0.15, 0.15]]) {
        L.add('rebar', C(0.024, ch - 0.08, { x: x + ox, y: cy, z: z + oz }, bRebar, 0));
      }
      L.add('rebar', B(0.56, 0.06, 0.56, { x, y: y0 + ch * 0.33, z }, bRebar, 0));
      L.add('rebar', B(0.56, 0.06, 0.56, { x, y: y0 + ch * 0.66, z }, bRebar, 0));
      L.add('rebar', B(0.56, 0.06, 0.56, { x, y: cTop - 0.1, z }, bRebar, 0));
    }

    // perimeter edge beams under the next slab
    const bSlab = slabT(i + 1, floors);
    const by = y1 - SLAB - 0.16;
    const inset = 0.18;
    L.add('concrete', B(w, 0.32, 0.3, { y: by, z: -d / 2 + inset }, bSlab - 0.08, 0));
    L.add('concrete', B(w, 0.32, 0.3, { y: by, z: d / 2 - inset }, bSlab - 0.08, 0));
    L.add('concrete', B(0.3, 0.32, d - 0.6, { x: -w / 2 + inset, y: by }, bSlab - 0.08, 0));
    L.add('concrete', B(0.3, 0.32, d - 0.6, { x: w / 2 - inset, y: by }, bSlab - 0.08, 0));
  }

  // slabs (0..mf); top slab is fragmented instead when sheared
  for (let i = 1; i <= mf; i++) {
    const y = ySlab[i];
    const b = slabT(i, floors);
    if (i === mf && sheared) continue; // damage.js lays broken fragments
    L.add('concrete', B(w, SLAB, d, { y: y - SLAB / 2 }, b, 0));

    // rebar mat laid just before the pour
    if (i >= 1) {
      const bm = slabT(i, floors) - ss * 0.3;
      const win = ss * 0.3;
      const yR = y + 0.055;
      const step = 0.55;
      for (let x = -w / 2 + 0.35; x <= w / 2 - 0.3; x += step) {
        L.add('rebar', B(0.035, 0.035, d - 0.5, { x, y: yR }, bm, win));
      }
      for (let z = -d / 2 + 0.35; z <= d / 2 - 0.3; z += step) {
        L.add('rebar', B(w - 0.5, 0.035, 0.035, { y: yR, z }, bm, win));
      }
    }

    // safety edge railing while the deck is being worked
    const railB = b;
    const railW = ss * 1.15;
    const ry = y + 0.5;
    const railInset = 0.25;
    L.add('safety', B(w, 0.05, 0.05, { y: ry, z: -d / 2 + railInset }, railB, railW));
    L.add('safety', B(w, 0.05, 0.05, { y: ry, z: d / 2 - railInset }, railB, railW));
    L.add('safety', B(0.05, 0.05, d, { x: -w / 2 + railInset, y: ry }, railB, railW));
    L.add('safety', B(0.05, 0.05, d, { x: w / 2 - railInset, y: ry }, railB, railW));
    for (let t = 0; t <= 1.001; t += 1 / Math.max(4, Math.round(w / 4))) {
      const px = -w / 2 + railInset + t * (w - railInset * 2);
      L.add('safety', B(0.045, 0.55, 0.045, { x: px, y: y + 0.28, z: -d / 2 + railInset }, railB, railW));
      L.add('safety', B(0.045, 0.55, 0.045, { x: px, y: y + 0.28, z: d / 2 - railInset }, railB, railW));
    }
    for (let t = 0; t <= 1.001; t += 1 / Math.max(3, Math.round(d / 4))) {
      const pz = -d / 2 + railInset + t * (d - railInset * 2);
      L.add('safety', B(0.045, 0.55, 0.045, { x: -w / 2 + railInset, y: y + 0.28, z: pz }, railB, railW));
      L.add('safety', B(0.045, 0.55, 0.045, { x: w / 2 - railInset, y: y + 0.28, z: pz }, railB, railW));
    }
  }

  // ---------- construction hoist (exterior elevator) ----------
  if (mf >= 3) {
    const hx = w / 2 + 0.75;
    const hz = d * 0.22;
    const topY = ySlab[mf] + 1;
    const hb = 2.0;
    const hw = T.mepStart + 0.6; // removed once services begin
    const win = hw - hb;
    // lattice mast
    L.add('safety', B(0.09, topY, 0.09, { x: hx, y: topY / 2, z: hz - 0.55 }, hb, win));
    L.add('safety', B(0.09, topY, 0.09, { x: hx, y: topY / 2, z: hz + 0.55 }, hb, win));
    for (let y = 1; y < topY; y += 1.6) {
      L.add('safety', B(0.07, 0.07, 1.1, { x: hx, y, z: hz }, hb, win));
      L.add('safety', B(0.07, 1.9, 0.07, { x: hx, y: y + 0.8, z: hz - 0.55, rz: 0.5 }, hb, win));
    }
    // car
    L.add('safety', B(1.0, 1.9, 1.5, { x: hx + 0.3, y: Math.min(topY - 2, ySlab[Math.min(mf - 1, 3)] + 1.6), z: hz }, hb, win));
    L.add('metal', B(1.05, 0.1, 1.55, { x: hx + 0.3, y: Math.min(topY - 2, ySlab[Math.min(mf - 1, 3)] + 1.6) + 1, z: hz }, hb, win));
  }

  // ---------- tower crane ----------
  if (!sheared && floors >= 5 && spec.hasCrane) {
    const cxp = spec.craneX ?? -w / 2 - 4.5;
    const czp = spec.craneZ ?? d / 2 + 4.5;
    const axis = spec.craneAxis ?? 'x'; // jib axis
    const jdir = spec.craneDir ?? 1;    // jib direction along that axis
    const mastH = ySlab[floors] + spec.craneExtra;
    const cb = 1.25;
    const cw = T.facadeEnd + 0.75; // lowered after envelope
    const cwin = cw - cb;
    const jibLen = Math.max(w, d) * 1.15 + 6;
    const S = 'safety';
    const along = (t) => (axis === 'x' ? { x: cxp + jdir * t, z: czp } : { x: cxp, z: czp + jdir * t });

    // mast lattice
    for (const [ox, oz] of [[-0.55, -0.55], [0.55, -0.55], [-0.55, 0.55], [0.55, 0.55]]) {
      L.add(S, B(0.14, mastH, 0.14, { x: cxp + ox, y: mastH / 2, z: czp + oz }, cb, cwin));
    }
    for (let y = 1.4; y < mastH; y += 1.9) {
      const tieA = axis === 'x'
        ? [B(1.24, 0.1, 0.1, { x: cxp, y, z: czp - 0.55 }, cb, cwin), B(1.24, 0.1, 0.1, { x: cxp, y, z: czp + 0.55 }, cb, cwin)]
        : [B(0.1, 0.1, 1.24, { x: cxp - 0.55, y, z: czp }, cb, cwin), B(0.1, 0.1, 1.24, { x: cxp + 0.55, y, z: czp }, cb, cwin)];
      tieA.forEach((g) => L.add(S, g));
      if (axis === 'x') {
        L.add(S, B(0.1, 0.1, 1.24, { x: cxp - 0.55, y, z: czp }, cb, cwin));
        L.add(S, B(0.1, 0.1, 1.24, { x: cxp + 0.55, y, z: czp }, cb, cwin));
        L.add(S, B(0.09, 2.3, 0.09, { x: cxp - 0.55, y: y + 0.9, z: czp - 0.55, rz: 0.62 }, cb, cwin));
        L.add(S, B(0.09, 2.3, 0.09, { x: cxp + 0.55, y: y + 0.9, z: czp + 0.55, rz: -0.62 }, cb, cwin));
      } else {
        L.add(S, B(1.24, 0.1, 0.1, { x: cxp, y, z: czp - 0.55 }, cb, cwin));
        L.add(S, B(1.24, 0.1, 0.1, { x: cxp, y, z: czp + 0.55 }, cb, cwin));
        L.add(S, B(0.09, 2.3, 0.09, { x: cxp - 0.55, y: y + 0.9, z: czp - 0.55, rx: 0.62 }, cb, cwin));
        L.add(S, B(0.09, 2.3, 0.09, { x: cxp + 0.55, y: y + 0.9, z: czp + 0.55, rx: -0.62 }, cb, cwin));
      }
    }
    const topY = mastH + 2.4;
    // slewing unit
    L.add(S, B(1.4, 1.6, 1.4, { x: cxp, y: mastH + 0.8, z: czp }, cb, cwin));
    // jib
    const jMid = along(jibLen / 2);
    const jibRail = (off, y) => axis === 'x'
      ? B(jibLen, 0.16, 0.16, { x: jMid.x, y, z: czp + off }, cb, cwin)
      : B(0.16, 0.16, jibLen, { x: cxp + off, y, z: jMid.z }, cb, cwin);
    L.add(S, jibRail(-0.5, topY));
    L.add(S, jibRail(0.5, topY));
    L.add(S, axis === 'x'
      ? B(jibLen, 0.14, 1.1, { x: jMid.x, y: topY + 1.05, z: czp }, cb, cwin)
      : B(1.1, 0.14, jibLen, { x: cxp, y: topY + 1.05, z: jMid.z }, cb, cwin));
    for (let t = 0.1; t < 1; t += 0.14) {
      const a = along(t * jibLen);
      if (axis === 'x') {
        L.add(S, B(0.09, 1.15, 0.09, { x: a.x, y: topY + 0.5, z: czp - 0.5 }, cb, cwin));
        L.add(S, B(0.09, 1.15, 0.09, { x: a.x, y: topY + 0.5, z: czp + 0.5 }, cb, cwin));
        L.add(S, B(0.08, 1.2, 0.08, { x: a.x, y: topY + 0.5, z: czp, rz: 0.8 }, cb, cwin));
      } else {
        L.add(S, B(0.09, 1.15, 0.09, { x: cxp - 0.5, y: topY + 0.5, z: a.z }, cb, cwin));
        L.add(S, B(0.09, 1.15, 0.09, { x: cxp + 0.5, y: topY + 0.5, z: a.z }, cb, cwin));
        L.add(S, B(0.08, 1.2, 0.08, { x: cxp, y: topY + 0.5, z: a.z, rx: 0.8 }, cb, cwin));
      }
    }
    // counter jib + weight
    const cMid = along(-3.25);
    L.add(S, axis === 'x'
      ? B(6.5, 0.16, 0.16, { x: cMid.x, y: topY, z: czp - 0.45 }, cb, cwin)
      : B(0.16, 0.16, 6.5, { x: cxp - 0.45, y: topY, z: cMid.z }, cb, cwin));
    L.add(S, axis === 'x'
      ? B(6.5, 0.16, 0.16, { x: cMid.x, y: topY, z: czp + 0.45 }, cb, cwin)
      : B(0.16, 0.16, 6.5, { x: cxp + 0.45, y: topY, z: cMid.z }, cb, cwin));
    const cW = along(-5.6);
    L.add(S, B(axis === 'x' ? 2.0 : 1.6, 1.3, axis === 'x' ? 1.6 : 2.0, { x: cW.x, y: topY - 0.4, z: cW.z }, cb, cwin));
    // A-frame + tie bars
    L.add(S, B(0.16, 4.6, 0.16, { x: cxp, y: topY + 2.2, z: czp }, cb, cwin));
    const aTop = [cxp, topY + 4.4, czp];
    const jEnd = along(jibLen * 0.55);
    const cEnd = along(-5.4);
    L.add(bent([aTop, [jEnd.x, topY + 0.6, jEnd.z]], 0.035, cb, cwin));
    L.add(bent([aTop, [cEnd.x, topY - 0.2, cEnd.z]], 0.035, cb, cwin));
    // hook cable + block
    const hook = along(jibLen * 0.62);
    const hookY = ySlab[Math.max(1, Math.floor(mf * 0.55))];
    L.add('metal', B(0.04, topY - hookY, 0.04, { x: hook.x, y: (topY + hookY) / 2, z: hook.z }, cb, cwin));
    L.add('metal', B(0.35, 0.5, 0.3, { x: hook.x, y: hookY + 0.2, z: hook.z }, cb, cwin));
    // operator cab
    const cab = along(1.4);
    L.add('metal', B(1.6, 1.5, 1.3, { x: cab.x + (axis === 'x' ? 0 : 1.2), y: topY - 0.9, z: cab.z + (axis === 'x' ? 1.2 : 0) }, cb, cwin));
  }
}
