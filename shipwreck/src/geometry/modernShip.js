import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mulberry32 } from '../noise.js';
import { flatMat, PAL } from '../materials.js';
import {
  createHullProfile, buildHullGeometry, buildDeckGeometry,
  buildTransomGeometry, railPoints, ropeTube, sidePoint,
} from './hull.js';

const M = {
  hull: flatMat(PAL.metal, { roughness: 0.72, metalness: 0.22 }),
  hullLight: flatMat(PAL.metalLight, { roughness: 0.68, metalness: 0.2 }),
  boot: flatMat(PAL.rustDark, {
    roughness: 0.85,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  }),
  deck: flatMat(PAL.metalDark, { roughness: 0.8, metalness: 0.18 }),
  rust: flatMat(PAL.rust, { roughness: 0.88 }),
  white: flatMat(PAL.white, { roughness: 0.62, metalness: 0.08 }),
  window: flatMat(PAL.window, { roughness: 0.35, metalness: 0.3 }),
  dark: flatMat(PAL.metalDark, { roughness: 0.75, metalness: 0.25 }),
  black: flatMat(PAL.black, { roughness: 0.8 }),
  orange: flatMat(PAL.orange, { roughness: 0.7 }),
  rope: flatMat(PAL.rope, { roughness: 0.95 }),
  cont: [
    flatMat(PAL.contRed, { roughness: 0.8 }),
    flatMat(PAL.contBlue, { roughness: 0.8 }),
    flatMat(PAL.contGreen, { roughness: 0.8 }),
    flatMat(PAL.contOrange, { roughness: 0.8 }),
    flatMat(PAL.contGrey, { roughness: 0.8 }),
  ],
};

/**
 * Modern cargo freighter, built as a wreck:
 * - lofted full-bodied hull with bulbous bow (curved, not boxy)
 * - superstructure, funnel, radar mast, lifeboats
 * - deck cranes, hatches, container stacks (some toppled)
 * - torn midship breaks with exposed frames + hanging plates
 *
 * piece: 'full' | 'bow' | 'stern'
 */
export function buildModernShip(opts = {}) {
  const {
    piece = 'full',
    seed = 2,
    containers = true,
  } = opts;

  const rnd = mulberry32(seed * 6151 + 29);
  const group = new THREE.Group();
  group.name = piece === 'full' ? 'ModernFreighterWreck' : `ModernFreighter_${piece}`;

  const profile = createHullProfile({
    length: 64, halfBeam: 8.6, draft: 5.3, freeboard: 4.5,
    sheerRise: 1.35, sternFullness: 0.72, bowSharp: 2.2, sectionCurve: 0.62,
  });

  const rangeMap = {
    full: [0, 1, false, false],
    bow: [0.48, 1, true, false],
    stern: [0, 0.52, false, true],
  };
  const [tStart, tEnd, tearStart, tearEnd] = rangeMap[piece] || rangeMap.full;
  const hullSegs = { lengthSegments: 150, girthSegments: 60, tearStart, tearEnd, tearSeed: seed + 6 };

  // ---- hull shell + boot-topping band ----
  group.add(new THREE.Mesh(buildHullGeometry(profile, { tStart, tEnd, ...hullSegs }), M.hull));
  group.add(new THREE.Mesh(
    buildHullGeometry(profile, { tStart, tEnd, ...hullSegs, vStart: 0.13, vEnd: 0.87 }),
    M.boot
  ));

  // ---- deck ----
  group.add(new THREE.Mesh(buildDeckGeometry(profile, {
    tStart, tEnd, lengthSegments: 120, acrossSegments: 30,
    tearStart, tearEnd, tearSeed: seed + 8,
  }), M.deck));

  // ---- stern transom / break bulkhead ----
  if (piece !== 'bow') {
    group.add(new THREE.Mesh(buildTransomGeometry(profile, tStart, { girthSegments: 60, bulge: 0.3 }), M.hull));
  }

  // ---- bulbous bow ----
  if (tEnd > 0.97) {
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(1.95, 20, 14), M.hull);
    bulb.scale.set(1.45, 0.95, 1.05);
    bulb.position.set(profile.xAt(1) + 1.15, -profile.draftAt(1) * 0.72, 0);
    group.add(bulb);
    // stem bar
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 4.6, 10), M.hullLight);
    stem.position.set(profile.xAt(0.985) + 0.4, profile.sheerAt(0.985) - 1.4, 0);
    stem.rotation.z = -0.12;
    group.add(stem);
  }

  // ---- side portholes / vents ----
  for (const side of [-1, 1]) {
    for (let i = 0; i < 14; i++) {
      const t = tStart + (tEnd - tStart) * (0.06 + 0.88 * (i / 13));
      const p = sidePoint(profile, t, side, 0.72);
      const vent = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.24, 10), M.dark);
      vent.rotation.x = Math.PI / 2;
      vent.position.copy(p);
      vent.position.z += side * 0.13;
      group.add(vent);
    }
  }

  // ---- superstructure (stern block) ----
  if (piece !== 'bow') {
    group.add(buildSuperstructure(profile, rnd));
  }

  // ---- deck cranes ----
  const craneTs = [0.44, 0.58, 0.72];
  for (const ct of craneTs) {
    if (ct < tStart + 0.04 || ct > tEnd - 0.04) continue;
    const crane = buildCrane(rnd);
    crane.position.set(profile.xAt(ct), profile.sheerAt(ct) - 0.3, 0);
    crane.rotation.y = (rnd() - 0.5) * 0.5;
    group.add(crane);
  }

  // ---- hatches + containers ----
  const bayTs = [0.47, 0.55, 0.63, 0.71, 0.79, 0.86];
  for (const bt of bayTs) {
    if (bt < tStart + 0.03 || bt > tEnd - 0.03) continue;
    const hatch = new THREE.Mesh(new RoundedBoxGeometry(6.6, 0.55, profile.beamAt(bt) * 2.1, 3, 0.18), M.dark);
    hatch.position.set(profile.xAt(bt), profile.sheerAt(bt) - 0.02, 0);
    group.add(hatch);

    if (!containers) continue;
    for (const zc of [-2.7, 2.7]) {
      const stack = 1 + Math.floor(rnd() * 2.6);
      for (let s = 0; s < stack; s++) {
        const cont = new THREE.Mesh(
          new RoundedBoxGeometry(5.9, 2.55, 2.45, 2, 0.12),
          M.cont[Math.floor(rnd() * M.cont.length)]
        );
        const topple = rnd() < 0.12;
        cont.position.set(
          profile.xAt(bt) + (topple ? (rnd() - 0.5) * 4 : (rnd() - 0.5) * 0.5),
          profile.sheerAt(bt) + 1.55 + s * 2.62 + (topple ? -1.2 : 0),
          zc + (topple ? (rnd() - 0.5) * 3 : 0)
        );
        cont.rotation.set(
          topple ? (rnd() - 0.5) * 1.4 : 0,
          topple ? rnd() * 0.9 : (rnd() - 0.5) * 0.06,
          topple ? (rnd() - 0.5) * 1.2 : 0
        );
        group.add(cont);
      }
    }
  }

  // ---- deck railings ----
  const tRA = tStart + (tEnd - tStart) * 0.02;
  const tRB = tEnd - (tEnd - tStart) * 0.02;
  for (const side of [-1, 1]) {
    const pts = railPoints(profile, side, tRA, tRB, 90).map((p) => {
      const q = p.clone();
      q.y -= 0.35;
      return q;
    });
    group.add(new THREE.Mesh(ropeTube(pts, 0.065, 120, 6), M.hullLight));
    group.add(new THREE.Mesh(
      ropeTube(pts.map((p) => p.clone().add(new THREE.Vector3(0, -0.62, 0))), 0.05, 120, 5),
      M.hullLight
    ));
    const postGeo = new THREE.CylinderGeometry(0.05, 0.06, 1.15, 6);
    postGeo.translate(0, -0.55, 0);
    for (let i = 0; i <= 34; i++) {
      const t = tRA + (tRB - tRA) * (i / 34);
      const post = new THREE.Mesh(postGeo, M.hullLight);
      post.position.copy(sidePoint(profile, t, side, 1));
      post.position.y -= 0.32;
      group.add(post);
    }
  }

  // ---- bow anchors ----
  if (tEnd > 0.95) {
    for (const side of [-1, 1]) {
      const p = sidePoint(profile, 0.86, side, 0.62);
      const hawse = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.3, 12), M.dark);
      hawse.rotation.x = Math.PI / 2;
      hawse.position.copy(p);
      hawse.position.z += side * 0.14;
      group.add(hawse);
    }
  }

  // ---- torn-edge structure ----
  if (tearEnd) addSteelBreak(group, profile, tEnd - 0.01, 1, rnd);
  if (tearStart) addSteelBreak(group, profile, tStart + 0.01, -1, rnd);

  return group;
}

function buildSuperstructure(profile, rnd) {
  const g = new THREE.Group();
  g.name = 'Superstructure';
  const t0 = 0.16;
  const baseX = profile.xAt(t0);
  const deckY = profile.sheerAt(t0) - 0.3;

  const tiers = [
    { l: 15.5, w: 13.6, h: 3.2, mat: M.white },
    { l: 13.6, w: 12.2, h: 3.0, mat: M.hullLight },
    { l: 11.8, w: 10.6, h: 2.9, mat: M.white },
    { l: 9.8, w: 8.9, h: 2.75, mat: M.hullLight },
    { l: 7.6, w: 7.0, h: 2.5, mat: M.white },
  ];

  let y = deckY;
  tiers.forEach((tier, idx) => {
    const box = new THREE.Mesh(new RoundedBoxGeometry(tier.l, tier.h, tier.w, 3, 0.28), tier.mat);
    box.position.set(baseX - idx * 0.42, y + tier.h / 2, 0);
    g.add(box);

    // window strips: both wings + front
    if (idx >= 1) {
      const stripH = idx === tiers.length - 1 ? 1.15 : 0.85;
      for (const s of [-1, 1]) {
        const strip = new THREE.Mesh(new RoundedBoxGeometry(tier.l * 0.8, stripH, 0.14, 2, 0.05), M.window);
        strip.position.set(baseX - idx * 0.42, y + tier.h * 0.6, s * (tier.w / 2 + 0.03));
        g.add(strip);
      }
      const front = new THREE.Mesh(new RoundedBoxGeometry(0.14, stripH, tier.w * 0.62, 2, 0.05), M.window);
      front.position.set(baseX - idx * 0.42 + tier.l / 2 + 0.03, y + tier.h * 0.6, 0);
      g.add(front);
    }

    // bridge wings on tier 2
    if (idx === 1) {
      for (const s of [-1, 1]) {
        const wing = new THREE.Mesh(new RoundedBoxGeometry(3.2, 0.55, 2.6, 2, 0.16), M.white);
        wing.position.set(baseX - idx * 0.42 + tier.l / 2 - 1.2, y + tier.h + 0.28, s * (tier.w / 2 + 1.1));
        g.add(wing);
        const rail = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.05, 5, 14, Math.PI), M.hullLight);
        rail.position.set(baseX - idx * 0.42 + tier.l / 2 - 1.2, y + tier.h + 1.15, s * (tier.w / 2 + 2.3));
        rail.rotation.set(0, Math.PI / 2, 0);
        g.add(rail);
      }
    }
    y += tier.h;
  });

  // funnel aft of the block
  const funnel = new THREE.Group();
  const stack = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 2.15, 7.2, 16), M.orange);
  stack.position.y = 3.6;
  funnel.add(stack);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(1.85, 1.85, 1.1, 16), M.black);
  cap.position.y = 7.55;
  funnel.add(cap);
  for (const s of [-1, 1]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 6.4, 8), M.dark);
    pipe.position.set(s * 1.9, 3.4, 0);
    funnel.add(pipe);
  }
  funnel.position.set(baseX - tiers[0].l / 2 - 3.6, deckY + 4.2, 0);
  g.add(funnel);

  // radar mast
  const mast = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.26, 8.2, 10), M.hullLight);
  pole.position.y = 4.1;
  mast.add(pole);
  for (const yy of [2.6, 5.2, 7.2]) {
    const yard = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.2, 6), M.hullLight);
    yard.rotation.z = Math.PI / 2;
    yard.position.y = yy;
    mast.add(yard);
  }
  const dish = new THREE.Mesh(new THREE.SphereGeometry(0.95, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), M.white);
  dish.rotation.x = Math.PI / 2.4;
  dish.position.set(0, 6.1, 0.7);
  mast.add(dish);
  const scanner = new THREE.Mesh(new RoundedBoxGeometry(2.3, 0.35, 0.5, 2, 0.12), M.white);
  scanner.position.y = 8.05;
  mast.add(scanner);
  mast.position.set(baseX + 1.2, y - 1.2, 0);
  g.add(mast);

  // lifeboats on davits
  for (const s of [-1, 1]) {
    for (const off of [-4.2, 1.6]) {
      const boat = new THREE.Mesh(new THREE.CapsuleGeometry(0.95, 3.1, 6, 12), M.orange);
      boat.rotation.z = Math.PI / 2;
      boat.position.set(baseX + off, deckY + 7.4, s * (tiers[1].w / 2 + 1.35));
      g.add(boat);
      for (const d of [-1, 1]) {
        const davit = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 3.4, 8), M.white);
        davit.position.set(baseX + off + d * 1.9, deckY + 8.6, s * (tiers[1].w / 2 + 0.75));
        davit.rotation.x = s * -0.62;
        g.add(davit);
      }
    }
  }

  return g;
}

function buildCrane(rnd) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.5, 1.7, 14), M.dark);
  base.position.y = 0.85;
  g.add(base);
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.95, 3.3, 12), M.hullLight);
  tower.position.y = 3.3;
  g.add(tower);
  const cab = new THREE.Mesh(new RoundedBoxGeometry(1.8, 1.55, 1.8, 3, 0.22), M.white);
  cab.position.y = 5.55;
  g.add(cab);
  const glass = new THREE.Mesh(new RoundedBoxGeometry(1.84, 0.8, 1.2, 2, 0.1), M.window);
  glass.position.set(0.35, 5.85, 0);
  g.add(glass);
  const boom = new THREE.Mesh(new RoundedBoxGeometry(11.5, 0.55, 0.78, 3, 0.16), M.hullLight);
  boom.position.set(5.4, 7.05, 0);
  boom.rotation.z = -0.42;
  g.add(boom);
  const back = new THREE.Mesh(new RoundedBoxGeometry(3.4, 1.3, 1.5, 3, 0.22), M.dark);
  back.position.set(-2.1, 6.55, 0);
  g.add(back);
  // hoist cable + hook block
  const cableTop = new THREE.Vector3(10.35, 9.25, 0);
  const hookPos = new THREE.Vector3(10.9, 1.85, 0);
  g.add(new THREE.Mesh(ropeTube([cableTop, hookPos], 0.045, 10, 5), M.rope));
  const hook = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.11, 6, 12), M.dark);
  hook.position.copy(hookPos);
  g.add(hook);
  return g;
}

function addSteelBreak(group, profile, t, dir, rnd) {
  // exposed internal frames
  for (let i = 0; i < 10; i++) {
    const v = 0.05 + 0.9 * (i / 9);
    const p = profile.sectionPoint(t, v);
    const len = 1.6 + rnd() * 2.2;
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.16, len, 0.34), M.dark);
    rib.position.copy(p);
    rib.rotation.set((rnd() - 0.5) * 0.5, rnd() * 0.6, dir * (0.5 + rnd() * 0.7));
    group.add(rib);
  }
  // torn plating hanging off the edge
  for (let i = 0; i < 5; i++) {
    const v = 0.12 + rnd() * 0.76;
    const p = profile.sectionPoint(t + dir * 0.015, v);
    const plate = new THREE.Mesh(new THREE.BoxGeometry(1.2 + rnd() * 1.6, 1.8 + rnd() * 1.8, 0.09), M.rust);
    plate.position.copy(p).add(new THREE.Vector3(dir * 0.5, -0.7 - rnd() * 0.8, (rnd() - 0.5) * 2.2));
    plate.rotation.set((rnd() - 0.5) * 1.4, rnd() * Math.PI, (rnd() - 0.5) * 1.4);
    group.add(plate);
  }
  // interior bulkhead visible at the break
  const bulk = new THREE.Mesh(buildTransomGeometry(profile, t + dir * 0.015, { girthSegments: 56, bulge: 0.1 }), M.dark);
  group.add(bulk);
}
