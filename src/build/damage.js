// ============================================================
// Damage — post-nuclear: sheared tops with jagged slabs and
// bent rebar, blown-out facade cells (handled in facade.js),
// spalled columns revealing cages, rubble mounds, leaning
// slabs, hanging rebar, debris.
// ============================================================
import { B, C, bent, dowel } from '../core/geo.js';
import { slabT } from '../core/palette.js';
import { SLAB } from './structure.js';

/** how many stories survive the blast */
export function keepStories(spec, d) {
  if (d < 0.3) return spec.floors;
  const frac = (d - 0.25) / 0.75; // 0..1
  const keep = Math.round(spec.floors * (1 - frac * 0.88));
  return Math.max(1, Math.min(spec.floors, keep));
}

/** columns that lose their concrete (cage exposed) */
export function brokenColumnSet(spec, d, maxFloor) {
  const set = new Set();
  if (d < 0.35) return set;
  const p = (d - 0.35) * 0.75;
  for (let i = 0; i < maxFloor; i++) {
    if (spec.rng.chance(p)) set.add(i);
  }
  // the top surviving story is always badly spalled
  if (d > 0.55 && maxFloor > 1) set.add(maxFloor - 1);
  return set;
}

export function buildDamage(spec, L) {
  const { w, d, floors, maxFloor, ySlab, damage: dmg, rng } = spec;
  if (dmg < 0.15) return;
  const mf = maxFloor;
  const sheared = mf < floors;
  const blastAng = spec.blastAngle ?? 0;
  const bx = Math.sin(blastAng), bz = Math.cos(blastAng);

  // ---------- sheared top: jagged slab fragments + broken columns ----------
  if (sheared) {
    const y = ySlab[mf];
    // broken slab pieces (leave gaps — reads as torn deck)
    const nFrag = 4 + Math.round(dmg * 4);
    for (let i = 0; i < nFrag; i++) {
      const fw = rng.range(0.25, 0.55) * w;
      const fd = rng.range(0.25, 0.55) * d;
      const fx = rng.range(-0.5, 0.5) * (w - fw);
      const fz = rng.range(-0.5, 0.5) * (d - fd);
      L.add('concrete', B(fw, SLAB, fd, {
        x: fx, y: y - SLAB / 2 + rng.range(-0.12, 0.12), z: fz,
        rx: rng.range(-0.05, 0.05), rz: rng.range(-0.05, 0.05),
      }, 0, 0));
    }
    // broken column stumps + bent rebar at the shear line
    for (const x of spec.xs) {
      for (const z of spec.zs) {
        if (Math.abs(x - spec.core.x) < spec.core.w / 2 + 0.5 && Math.abs(z - spec.core.z) < spec.core.d / 2 + 0.5) continue;
        if (!rng.chance(0.75)) continue;
        const stumpH = rng.range(0.2, 1.6);
        const cy = y - SLAB;
        L.add('concrete', B(0.45, stumpH, 0.45, { x, y: cy + stumpH / 2, z, rx: rng.range(-0.06, 0.06), rz: rng.range(-0.06, 0.06) }, 0, 0));
        const nBars = 3 + rng.int(0, 2);
        for (let b = 0; b < nBars; b++) {
          const ox = rng.range(-0.16, 0.16), oz = rng.range(-0.16, 0.16);
          L.add('rebar', dowel(
            x + ox, cy + stumpH - 0.05, z + oz,
            rng.range(0.5, 1.7),
            rng.range(-0.9, 0.9), rng.range(-0.9, 0.9),
            0, 0, 0.026
          ));
        }
      }
    }
    // hanging rebar along the torn perimeter
    const per = [];
    for (let t = -w / 2; t <= w / 2; t += 1.15) { per.push([t, -d / 2]); per.push([t, d / 2]); }
    for (let t = -d / 2; t <= d / 2; t += 1.15) { per.push([-w / 2, t]); per.push([w / 2, t]); }
    for (const [px, pz] of per) {
      if (!rng.chance(0.4 + dmg * 0.45)) continue;
      const len = rng.range(0.7, 2.6);
      L.add('rebar', bent([
        [px * 0.98, y - 0.1, pz * 0.98],
        [px * 1.0 + rng.range(-0.25, 0.25), y - len * 0.6, pz * 1.0 + rng.range(-0.25, 0.25)],
        [px * 1.0 + rng.range(-0.5, 0.5), y - len, pz * 1.0 + rng.range(-0.5, 0.5)],
      ], 0.025, 0, 0));
    }
    // one or two slab fragments hanging off the edge
    const nHang = 1 + (dmg > 0.6 ? 1 : 0);
    for (let i = 0; i < nHang; i++) {
      const side = rng.int(0, 3);
      const along = rng.range(-0.35, 0.35);
      let hx, hz, rot;
      if (side === 0) { hx = along * w; hz = -d / 2 - 1.4; rot = { rx: 0.9, rz: rng.range(-0.2, 0.2) }; }
      else if (side === 1) { hx = along * w; hz = d / 2 + 1.4; rot = { rx: -0.9, rz: rng.range(-0.2, 0.2) }; }
      else if (side === 2) { hx = -w / 2 - 1.4; hz = along * d; rot = { rz: 0.9, rx: rng.range(-0.2, 0.2) }; }
      else { hx = w / 2 + 1.4; hz = along * d; rot = { rz: -0.9, rx: rng.range(-0.2, 0.2) }; }
      const fw = rng.range(2.2, 4.5);
      L.add('concrete', B(fw, SLAB, rng.range(1.6, 3), { x: hx, y: y - 1.6, z: hz, ...rot }, 0, 0));
      L.add('rebar', bent([[hx * 0.9, y - 0.2, hz * 0.9], [hx, y - 0.9, hz], [hx, y - 2.2, hz]], 0.03, 0, 0));
    }
  }

  // ---------- rubble mound around the base ----------
  const nPieces = Math.round(26 + dmg * 85);
  const rMax = Math.max(w, d) * 0.75 + 6 + dmg * 10;
  for (let i = 0; i < nPieces; i++) {
    // bias toward blast direction
    const a = rng.range(0, Math.PI * 2);
    const blend = 0.55;
    const ang = a * (1 - blend) + (blastAng + rng.range(-0.8, 0.8)) * blend;
    const rr = Math.pow(rng.range(0.15, 1), 0.7) * rMax;
    const px = Math.cos(ang) * (rr + w * 0.32);
    const pz = Math.sin(ang) * (rr + d * 0.32);
    const edge = 1 - rr / rMax;
    const py = rng.range(0.05, Math.max(0.15, edge * edge * (0.8 + dmg * 3.2)));
    const kind = rng.next();
    const layer = kind < 0.55 ? 'rubble' : kind < 0.75 ? 'concrete' : kind < 0.9 ? 'charred' : 'panel';
    const s = rng.range(0.3, 1.9) * (0.6 + dmg * 0.7);
    L.add(layer, B(s, s * rng.range(0.4, 1), s * rng.range(0.5, 1.4), {
      x: px, y: py, z: pz,
      rx: rng.range(0, 3.14), ry: rng.range(0, 3.14), rz: rng.range(0, 3.14),
    }, 0, 0));
  }
  // flat broken slab plates in the debris
  for (let i = 0; i < 4 + dmg * 8; i++) {
    const a = rng.range(0, Math.PI * 2);
    const rr = rng.range(w * 0.5, rMax + 4);
    L.add('concrete', B(rng.range(2, 5), SLAB, rng.range(1.5, 4), {
      x: Math.cos(a) * rr, y: rng.range(0.1, 0.6 + dmg), z: Math.sin(a) * rr,
      rx: rng.range(-0.35, 0.35), ry: rng.range(0, 3.14), rz: rng.range(-0.35, 0.35),
    }, 0, 0));
  }
  // rebar tufts sprouting from the rubble
  for (let i = 0; i < 6 + dmg * 14; i++) {
    const a = rng.range(0, Math.PI * 2);
    const rr = rng.range(w * 0.4, rMax);
    const px = Math.cos(a) * rr, pz = Math.sin(a) * rr;
    L.add('rebar', dowel(px, 0.1, pz, rng.range(0.5, 1.9), rng.range(-1, 1), rng.range(-1, 1), 0, 0, 0.028));
  }
  // big slab leaning against the facade
  if (dmg > 0.4) {
    const side = rng.int(0, 3);
    const lean = { rx: 0, rz: 0 };
    let lx = 0, lz = 0;
    if (side === 0) { lz = -d / 2 - 2.6; lean.rx = 1.05; }
    else if (side === 1) { lx = w / 2 + 2.6; lean.rz = -1.05; }
    else if (side === 2) { lz = d / 2 + 2.6; lean.rx = -1.05; }
    else { lx = -w / 2 - 2.6; lean.rz = 1.05; }
    const hh = rng.range(3, 6);
    L.add('concrete', B(rng.range(3, 6), SLAB, hh, { x: lx, y: hh * 0.42, z: lz, ...lean, ry: rng.range(-0.2, 0.2) }, 0, 0));
    L.add('rebar', bent([
      [lx * 0.7, hh * 0.8, lz * 0.7],
      [lx * 0.9, hh * 0.5, lz * 0.9],
      [lx, 0.2, lz],
    ], 0.03, 0, 0));
  }

  // ---------- ground scorch under the building footprint ----------
  if (dmg > 0.35) {
    L.add('charred', B(w + 4, 0.06, d + 4, { y: 0.32 }, 0, 0));
  }

  void slabT;
}
