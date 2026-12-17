import * as THREE from "three";
import { RNG } from "./rng.js";
import { MAT } from "./materials.js";
import { buildBuilding, box, merge, bar } from "./building.js";

/* ============================================================
   city.js — ground plane, roads, blocks, buildings,
   blast crater + rubble
   ============================================================ */

export const STYLES = ["glass", "concrete", "mixed", "brutalist"];

export function generateCity(params) {
  const {
    seed = 42, grid = 4, maxHeight = 18, density = 85,
    style = "glass", damage = 0, blastOn = true,
    exposeRebar = true, brokenGlass = true, rubbleOn = true, lean = true,
  } = params;

  const rng = new RNG(seed);
  const city = new THREE.Group();
  city.name = "city";

  const block = 46;          // block pitch (building plot + street)
  const roadW = 12;          // road width
  const span = grid * block;
  const origin = -span / 2;

  // Blast centre: near middle, jittered by seed.
  // Uses a SEPARATE rng so the city layout is identical whether or not
  // damage is enabled (same seed => same buildings, blast or not).
  const blastRng = new RNG((seed ^ 0x9e3779b9) >>> 0);
  const blast = blastOn && damage > 0 ? {
    x: blastRng.range(-span * 0.18, span * 0.18),
    z: blastRng.range(-span * 0.18, span * 0.18),
    radius: span * 0.30,
  } : null;

  /* ---------- GROUND ---------- */
  {
    const g = new THREE.Group();
    g.userData.category = "ground";
    g.userData.phase = 8;
    g.userData.label = "Ground: site, roads & plaza";
    g.add(new THREE.Mesh(box(span + roadW * 2, 0.5, span + roadW * 2, 0, -0.26, 0), MAT.grass));
    // city plate
    const plate = new THREE.Mesh(box(span + roadW, 0.3, span + roadW, 0, -0.1, 0), MAT.road);
    plate.receiveShadow = true;
    g.add(plate);
    // scorch / crater if blast
    if (blast) {
      const craterR = blast.radius * 0.55;
      const crater = new THREE.Mesh(new THREE.CylinderGeometry(craterR, craterR * 0.7, 2.2, 40), MAT.scorch);
      crater.position.set(blast.x, -1.0, blast.z);
      crater.receiveShadow = true;
      g.add(crater);
      const ring = new THREE.Mesh(new THREE.RingGeometry(craterR, blast.radius, 48), new THREE.MeshStandardMaterial({ color: 0x1a1408, roughness: 1, transparent: true, opacity: 0.75, side: THREE.DoubleSide }));
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(blast.x, 0.07, blast.z);
      g.add(ring);
    }
    city.add(g);
  }

  /* ---------- ROADS & SIDEWALKS ---------- */
  {
    const roads = [], walks = [], lines = [];
    for (let i = 0; i <= grid; i++) {
      const pos = origin + i * block;
      // horizontal road (along X) at z = pos
      roads.push(box(span + roadW, 0.12, roadW, 0, 0.02, pos));
      // vertical road (along Z) at x = pos
      roads.push(box(roadW, 0.12, span + roadW, pos, 0.02, 0));
      if (i > 0 && i < grid) {
        lines.push(box(span, 0.02, 0.2, 0, 0.09, pos));
        lines.push(box(0.2, 0.02, span, pos, 0.09, 0));
      }
      // sidewalks along road edges
      walks.push(box(span, 0.18, 3, 0, 0.06, pos - roadW / 2 - 1.5));
      walks.push(box(span, 0.18, 3, 0, 0.06, pos + roadW / 2 + 1.5));
      walks.push(box(3, 0.18, span, pos - roadW / 2 - 1.5, 0.06, 0));
      walks.push(box(3, 0.18, span, pos + roadW / 2 + 1.5, 0.06, 0));
    }
    const tag = (m, label) => {
      m.receiveShadow = true;
      m.userData.category = "ground";
      m.userData.phase = 8;
      m.userData.label = label;
      return m;
    };
    const rg = merge(roads), wg = merge(walks), lg = merge(lines);
    if (rg) city.add(tag(new THREE.Mesh(rg, MAT.road), "Roads & intersections"));
    if (wg) city.add(tag(new THREE.Mesh(wg, MAT.sidewalk), "Sidewalks"));
    if (lg) city.add(tag(new THREE.Mesh(lg, new THREE.MeshStandardMaterial({ color: 0xd6d632, roughness: 0.8 })), "Road markings"));
  }

  /* ---------- BUILDINGS ---------- */
  const buildings = [];
  const plot = block - roadW; // buildable area inside block
  for (let bx = 0; bx < grid; bx++) {
    for (let bz = 0; bz < grid; bz++) {
      const cx = origin + bx * block + block / 2;
      const cz = origin + bz * block + block / 2;
      if (!rng.chance(density / 100)) continue; // empty lot (park / plaza)

      // 1-3 buildings per block
      const count = rng.int(1, 3);
      for (let n = 0; n < count; n++) {
        const sub = count === 1 ? { x: 0, z: 0, w: plot * 0.72, d: plot * 0.72 }
          : count === 2
            ? [{ x: -plot * 0.22, z: 0, w: plot * 0.42, d: plot * 0.7 },
               { x: plot * 0.24, z: 0, w: plot * 0.4, d: plot * 0.7 }][n]
            : [{ x: -plot * 0.25, z: -plot * 0.25, w: plot * 0.4, d: plot * 0.4 },
               { x: plot * 0.25, z: -plot * 0.25, w: plot * 0.4, d: plot * 0.4 },
               { x: 0, z: plot * 0.26, w: plot * 0.5, d: plot * 0.4 }][n];

        const w = sub.w * rng.range(0.85, 1.0);
        const d = sub.d * rng.range(0.85, 1.0);
        // taller in centre of city
        const distC = Math.hypot(cx, cz) / (span * 0.7);
        const hMul = (1.25 - distC) * rng.range(0.55, 1.15);
        const floors = Math.max(2, Math.round(maxHeight * THREE.MathUtils.clamp(hMul, 0.25, 1.4) * rng.range(0.6, 1.05)));
        const st = style === "mixed" ? rng.pick(STYLES) : style;

        const spec = {
          x: cx + sub.x, z: cz + sub.z, w, d,
          floors, floorH: rng.range(3.2, 3.7), lobbyH: rng.range(4.8, 6.4),
          style: st, seed: seed + buildings.length * 7919,
          blast, damage, exposeRebar, brokenGlass, lean,
        };
        const b = buildBuilding(spec);
        b.root.rotation.y = rng.chance(0.5) ? 0 : Math.PI / 2;
        b.root.userData.label = `Building ${buildings.length + 1} · ${floors} floors · ${st}`;
        city.add(b.root);
        buildings.push(b);
      }
    }
  }

  /* ---------- DIRECT HIT ----------
     The warhead lands on a street, so no building is guaranteed to be at ground
     zero. Promote whichever one is closest to the epicentre so the blast always
     has a visibly levelled structure at its centre. */
  if (blast && damage > 0 && buildings.length) {
    let best = -1, bestD = Infinity;
    for (let i = 0; i < buildings.length; i++) {
      const b = buildings[i];
      const dd = Math.hypot(b.spec.x - blast.x, b.spec.z - blast.z);
      if (dd < bestD) { bestD = dd; best = i; }
    }
    if (best >= 0 && bestD < blast.radius) {
      const old = buildings[best];
      old.spec.directHit = true;
      const nb = buildBuilding(old.spec);
      nb.root.rotation.y = old.root.rotation.y;
      nb.root.userData.label = old.root.userData.label;
      city.remove(old.root);
      old.root.traverse((o) => { if (o.isMesh) o.geometry?.dispose?.(); });
      old.root.userData.blastMats?.forEach?.((m) => m.dispose?.());
      city.add(nb.root);
      buildings[best] = nb;
    }
  }

  /* ---------- RUBBLE & DEBRIS (damage) ---------- */
  if (damage > 0 && blast && rubbleOn) {
    const rubble = new THREE.Group();
    rubble.userData.category = "rubble";
    rubble.userData.phase = 8;
    rubble.userData.label = "Debris field & exposed rebar";
    const gs = [], gsDark = [];
    const n = Math.floor(400 * (damage / 100));
    for (let i = 0; i < n; i++) {
      const ang = rng.range(0, Math.PI * 2);
      const rr = Math.sqrt(rng.next()) * blast.radius * 1.25;
      const px = blast.x + Math.cos(ang) * rr;
      const pz = blast.z + Math.sin(ang) * rr;
      const near = 1 - THREE.MathUtils.clamp(rr / blast.radius, 0, 1);
      const s = rng.range(0.4, 2.6) * (0.5 + near);
      const rot = rng.range(0, Math.PI);
      const g = box(s * rng.range(0.6, 1.6), s * rng.range(0.3, 0.9), s * rng.range(0.6, 1.6), px, s * 0.25, pz, rot);
      (rng.chance(0.6) ? gs : gsDark).push(g);
      // occasional exposed rebar sticking out of debris
      if (rng.chance(0.25)) {
        const h = rng.range(1, 4.5) * (0.4 + near);
        const bend = rng.range(-0.9, 0.9);
        gs.push(bar(
          new THREE.Vector3(px, 0.1, pz),
          new THREE.Vector3(px + bend, h, pz + rng.range(-0.9, 0.9)),
          0.02, 5
        ));
      }
    }
    const a = merge(gs), b2 = merge(gsDark);
    if (a) { const m = new THREE.Mesh(a, MAT.rubble); m.castShadow = true; m.receiveShadow = true; rubble.add(m); }
    if (b2) { const m = new THREE.Mesh(b2, MAT.rubbleDark); m.castShadow = true; m.receiveShadow = true; rubble.add(m); }
    city.add(rubble);
  }

  /* ---------- STREET FURNITURE ---------- */
  {
    const gs = [], lampGs = [];
    for (let i = 0; i <= grid; i++) {
      const pos = origin + i * block;
      for (let t = 0; t < 4; t++) {
        const along = origin + span * ((t + 0.5) / 4);
        // [x, z, armDirX, armDirZ] — arm always reaches out over the road
        for (const [lx, lz, dirX, dirZ] of [
          [along, pos - roadW / 2 - 2, 0, 1], [along, pos + roadW / 2 + 2, 0, -1],
          [pos - roadW / 2 - 2, along, 1, 0], [pos + roadW / 2 + 2, along, -1, 0],
        ]) {
          if (Math.abs(lx) > span / 2 + 4 || Math.abs(lz) > span / 2 + 4) continue;
          gs.push(bar(new THREE.Vector3(lx, 0.1, lz), new THREE.Vector3(lx, 6.5, lz), 0.07, 6));
          gs.push(bar(new THREE.Vector3(lx, 6.5, lz), new THREE.Vector3(lx + dirX * 1.4, 6.5, lz + dirZ * 1.4), 0.06, 5));
          lampGs.push(box(0.7, 0.22, 0.35, lx + dirX * 1.6, 6.4, lz + dirZ * 1.6));
        }
      }
    }
    const g1 = merge(gs), g2 = merge(lampGs);
    if (g1) { const m = new THREE.Mesh(g1, MAT.mullion); m.castShadow = true; city.add(m); }
    if (g2) city.add(new THREE.Mesh(g2, MAT.lamp));
  }

  return { group: city, buildings, blast, span, grid };
}
