// ============================================================
// Facades — modern curtain wall / fin / ribbon systems with a
// tall glazed lobby ground floor and a distinct top floor.
// Damage blows panels out (holes) or chars them.
// ============================================================
import { B, C } from '../core/geo.js';
import { facadeT, T } from '../core/palette.js';
import { SLAB } from './structure.js';

const FACADE_OUT = 0.16; // facade plane offset beyond slab edge

export function buildFacade(spec, L) {
  const { w, d, floors, maxFloor, ySlab, storyH, style, dir, damage, rng } = spec;
  const mf = maxFloor;
  const mechTop = style.mechTop;
  const missP = damage * 0.5;
  const charP = damage * 0.32;

  // sides: [axis, sign] — 0:x, 1:z
  const sides = [
    { len: w, horiz: 'x', sign: -1, at: -d / 2 }, // north (z-)
    { len: d, horiz: 'z', sign: 1, at: w / 2 },   // east  (x+)
    { len: w, horiz: 'x', sign: 1, at: d / 2 },   // south (z+)
    { len: d, horiz: 'z', sign: -1, at: -w / 2 }, // west  (x-)
  ];

  // entrance side index
  let entSide = 2;
  if (dir.x === -1) entSide = 3;
  else if (dir.x === 1) entSide = 1;
  else if (dir.z === -1) entSide = 0;

  const panelW = style.facade === 'ribbon' ? 2.4 : 1.9;

  for (let f = 0; f < mf; f++) {
    const y0 = ySlab[f];
    const y1 = ySlab[f + 1];
    const h = y1 - y0;           // floor-to-floor
    const clearTop = y1 - SLAB;  // underside of slab above
    const bF = facadeT(f, floors);
    const isGround = f === 0;
    const isTop = f === floors - 1;

    sides.forEach((s, si) => {
      const n = Math.max(2, Math.round(s.len / panelW));
      const cell = s.len / n;
      const isEnt = si === entSide;
      const entCells = isGround && isEnt ? new Set() : null;
      if (entCells) {
        const mid = (n - 1) / 2;
        const half = Math.max(1, Math.floor(n * 0.22));
        for (let k = Math.round(mid - half); k <= Math.round(mid + half); k++) entCells.add(k);
      }

      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n - 0.5;          // -0.5..0.5 along side
        const u = t * s.len;                    // local coord along side
        const out = s.at + s.sign * FACADE_OUT; // perpendicular position
        const xf = s.horiz === 'x'
          ? { x: out, z: u, ry: 0 }
          : { x: u, z: out, ry: 0 };
        const wf = s.horiz === 'x' ? 0.1 : cell; // panel width axis
        const df = s.horiz === 'x' ? cell : 0.1;
        // panel box helper: thin on perpendicular axis
        const cellBox = (thick, hy, hh, birth, win, layer) => {
          const g = s.horiz === 'x'
            ? B(thick, hh, cell - 0.06, { x: out, y: hy, z: u }, birth, win)
            : B(cell - 0.06, hh, thick, { x: u, y: hy, z: out }, birth, win);
          L.add(layer, g);
        };
        void wf; void df; void xf;

        // damage roll for this cell (below shear line only)
        let miss = false, char = false;
        if (damage > 0.15 && rng) {
          const r = rng.next();
          if (r < missP) miss = true;
          else if (r < missP + charP) char = true;
        }

        // ---------------- ground floor: storefront lobby glazing ----------------
        if (isGround) {
          const sillH = 0.5;
          const glassY0 = y0 + sillH;
          const glassY1 = clearTop - 0.55;
          const gh = glassY1 - glassY0;
          const gy = (glassY0 + glassY1) / 2;
          if (entCells && entCells.has(k)) {
            // entrance bay: doors
            const doorH = 2.6;
            const dy = y0 + doorH / 2 + 0.02;
            L.add('metal', B(s.horiz === 'x' ? 0.12 : cell - 0.1, 0.1, s.horiz === 'x' ? cell - 0.1 : 0.12,
              s.horiz === 'x' ? { x: out, y: y0 + doorH + 0.08, z: u } : { x: u, y: y0 + doorH + 0.08, z: out }, bF, 0));
            if (!miss) {
              const lay = char ? 'charred' : 'glass';
              cellBox(0.07, dy, doorH - 0.1, bF, 0, lay);
              // door split mullion
              cellBox(0.1, dy, 0.07, bF, 0, 'metal');
            }
            L.add('metal', B(s.horiz === 'x' ? 0.1 : 0.07, doorH, s.horiz === 'x' ? 0.07 : 0.1,
              s.horiz === 'x' ? { x: out, y: dy, z: u - cell / 2 + 0.05 } : { x: u - cell / 2 + 0.05, y: dy, z: out }, bF, 0));
          } else {
            // sill + transom bands
            cellBox(0.12, y0 + sillH / 2, sillH, bF, 0, 'panel');
            cellBox(0.12, clearTop - 0.28, 0.55, bF, 0, 'panel');
            if (!miss) {
              const lay = char ? 'charred' : 'glass';
              cellBox(0.06, gy, gh, bF, 0, lay);
            }
          }
          continue;
        }

        // ---------------- top floor: full-height dark glass / louvred mech ----------------
        if (isTop) {
          const gy0 = y0 + 0.35;
          const gy1 = clearTop - 0.3;
          if (mechTop && !isGround) {
            // louvered mechanical screen
            const nSl = 7;
            for (let sl = 0; sl < nSl; sl++) {
              const sy = gy0 + ((sl + 0.5) / nSl) * (gy1 - gy0);
              cellBox(0.09, sy, (gy1 - gy0) / nSl - 0.12, bF, 0, 'metal');
            }
          } else {
            if (!miss) {
              const lay = char ? 'charred' : 'glass';
              cellBox(0.06, (gy0 + gy1) / 2, gy1 - gy0, bF, 0, lay);
            }
            cellBox(0.1, y0 + 0.17, 0.34, bF, 0, 'panel'); // base band
          }
          continue;
        }

        // ---------------- typical floors ----------------
        if (style.facade === 'ribbon') {
          const bandBot = y0 + 0.5;
          const winBot = bandBot + 0.85;
          const winTop = clearTop - 0.75;
          // wall bands
          cellBox(0.14, y0 + (SLAB + 0.5) / 2 + 0.1, 0.85, bF, 0, 'panel');
          cellBox(0.14, clearTop - 0.38, 0.75, bF, 0, 'panel');
          if (!miss) cellBox(0.06, (winBot + winTop) / 2, winTop - winBot, bF, 0, char ? 'charred' : 'glass');
          void bandBot;
        } else {
          // curtain / fins: vision glass + spandrel
          const spH = 0.95;
          const spY = y0 + 0.35;
          const gY0 = spY + spH / 2;
          const gY1 = clearTop - 0.18;
          if (!miss) cellBox(0.06, (gY0 + gY1) / 2, gY1 - gY0, bF, 0, char ? 'charred' : 'glass');
          cellBox(0.13, spY, spH, bF, 0, 'panel');
        }
      }

      // mullions at panel joints (full floor height)
      const out = s.at + s.sign * FACADE_OUT; // facade plane for this side
      for (let k = 0; k <= n; k++) {
        const u = (k / n - 0.5) * s.len;
        const mY = (y0 + clearTop) / 2 - 0.1;
        const mH = clearTop - y0 + 0.2;
        const g = s.horiz === 'x'
          ? B(0.11, mH, 0.17, { x: out, y: mY, z: u }, bF, 0)
          : B(0.17, mH, 0.11, { x: u, y: mY, z: out }, bF, 0);
        L.add('metal', g);
      }
      // horizontal transom at spandrel top
      if (!isTop && style.facade !== 'ribbon') {
        const g = s.horiz === 'x'
          ? B(0.12, 0.1, s.len, { x: out, y: y0 + 1.32, z: 0 }, bF, 0)
          : B(s.len, 0.1, 0.12, { x: 0, y: y0 + 1.32, z: out }, bF, 0);
        L.add('metal', g);
      }

      // vertical fins (style accent)
      if (style.fins) {
        const nF = Math.max(2, Math.round(s.len / (panelW * 2)));
        for (let k = 0; k <= nF; k++) {
          const u = (k / nF - 0.5) * s.len;
          const g = s.horiz === 'x'
            ? B(0.14, clearTop - y0, 0.6, { x: out + s.sign * 0.26, y: (y0 + clearTop) / 2, z: u }, bF, 0)
            : B(0.6, clearTop - y0, 0.14, { x: u, y: (y0 + clearTop) / 2, z: out + s.sign * 0.26 }, bF, 0);
          L.add('metal', g);
        }
      }

      // corner post every floor (wraps the corner visually)
      if (s.horiz === 'x') {
        const cx = s.sign * (w / 2 + FACADE_OUT);
        // posts handled on z-sides; add horizontal return at ends
        for (const end of [-1, 1]) {
          const u = end * s.len / 2;
          L.add('metal', B(0.17, clearTop - y0, 0.3, { x: out, y: (y0 + clearTop) / 2, z: u + end * 0.08 }, bF, 0));
        }
      }
    });

    // ---- entrance extras (ground floor, on dir side) ----
    if (isGround) {
      const s = sides[entSide];
      const n = Math.max(2, Math.round(s.len / panelW));
      const doorW = Math.min(s.len * 0.5, 7);
      const out = s.at + s.sign * (FACADE_OUT + 0.05);
      const bC = bF + 0.12;
      const doorY = clearTop - 0.75;
      const canopyW = doorW + 1.4;
      const box = (bw, bh, bd, x, y, z, b, layer) => L.add(layer, B(bw, bh, bd, { x, y, z }, b, 0));
      if (s.horiz === 'x') {
        box(canopyW, 0.3, 2.1, out + s.sign * 1.0, doorY + 0.45, 0, bC, 'metal');
        box(canopyW - 0.5, 0.07, 1.7, out + s.sign * 1.0, doorY + 0.27, 0, bC + 0.15, 'emissive');
        box(canopyW - 0.8, 0.5, 0.14, out + s.sign * 0.1, doorY + 1.0, 0, bC + 0.1, 'emissive'); // signage band
      } else {
        box(2.1, 0.3, canopyW, out + s.sign * 1.0, doorY + 0.45, 0, bC, 'metal');
        box(1.7, 0.07, canopyW - 0.5, out + s.sign * 1.0, doorY + 0.27, 0, bC + 0.15, 'emissive');
        box(0.14, 0.5, canopyW - 0.8, out + s.sign * 0.1, doorY + 1.0, 0, bC + 0.1, 'emissive');
      }
      // bollards + planters flanking the doors
      for (let i = -1; i <= 1; i += 2) {
        for (let j = 0; j < 2; j++) {
          const u = i * (doorW / 2 + 0.9 + j * 1.0);
          const px = s.horiz === 'x' ? out + s.sign * 2.6 : u;
          const pz = s.horiz === 'x' ? u : out + s.sign * 2.6;
          L.add('metal', C(0.07, 0.55, { x: px, y: y0 + 0.28, z: pz }, bC, 0));
        }
        const u2 = i * (doorW / 2 + 1.6);
        const px = s.horiz === 'x' ? out + s.sign * 1.4 : u2;
        const pz = s.horiz === 'x' ? u2 : out + s.sign * 1.4;
        L.add('panel', B(0.9, 0.7, 0.9, { x: px, y: y0 + 0.35, z: pz }, bC, 0));
      }
      void doorW;
    }
  }

  // continuous corner posts (full height of built portion) — cosmetic wrap
  const topY = ySlab[mf] - SLAB;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      L.add('metal', B(0.2, topY, 0.2, {
        x: sx * (w / 2 + FACADE_OUT),
        y: topY / 2,
        z: sz * (d / 2 + FACADE_OUT),
      }, facadeT(0, floors), 0));
    }
  }

  // ground-floor canopy threshold plate
  L.add('metal', B(w + 0.4, 0.06, 0.5, { y: 0.31, z: 0 }, T.lobby, 0));
}
