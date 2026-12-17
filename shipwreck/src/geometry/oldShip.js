import * as THREE from 'three';
import { mulberry32, fbm2D } from '../noise.js';
import { flatMat, PAL } from '../materials.js';
import {
  createHullProfile, buildHullGeometry, buildDeckGeometry,
  buildTransomGeometry, railPoints, ropeTube, sidePoint,
} from './hull.js';
import { buildBarrel, buildCrate, buildAnchor } from './props.js';

// Shared flat materials — texture-free solid colors.
const M = {
  hull: flatMat(PAL.wood, { roughness: 0.9 }),
  hullBand: flatMat(PAL.hullRedDark, {
    roughness: 0.88,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  }),
  deck: flatMat(PAL.woodDark, { roughness: 0.92 }),
  spar: flatMat(PAL.woodDark, { roughness: 0.88 }),
  sparLight: flatMat(PAL.woodLight, { roughness: 0.88 }),
  sail: flatMat(PAL.sail, { roughness: 0.95, side: THREE.DoubleSide }),
  rope: flatMat(PAL.rope, { roughness: 0.95 }),
  metal: flatMat(PAL.metalDark, { roughness: 0.7, metalness: 0.35 }),
  port: flatMat(PAL.black, { roughness: 0.8 }),
  wet: flatMat(PAL.woodWet, { roughness: 0.85 }),
};

/**
 * Old sailing galleon, built as a wreck:
 * - lofted curved hull with rounded bilge (never boxy)
 * - torn break edges with exposed ribs + splinters
 * - broken masts, tattered sails, sagging rigging
 * - gunports, cannons, rails, wheel, anchor, deck debris
 *
 * piece: 'full' | 'bow' | 'stern'  (bow/stern get ragged torn edges)
 */
export function buildOldShip(opts = {}) {
  const {
    piece = 'full',
    seed = 1,
    sails = true,
    mastStates = ['broken', 'broken', 'standing'], // mizzen, main, fore
    deckDebris = true,
  } = opts;

  const rnd = mulberry32(seed * 7919 + 13);
  const group = new THREE.Group();
  group.name = piece === 'full' ? 'OldGalleonWreck' : `OldGalleon_${piece}`;

  const profile = createHullProfile({
    length: 46, halfBeam: 6.1, draft: 4.7, freeboard: 3.7,
    sheerRise: 2.3, sternFullness: 0.62, bowSharp: 1.9, sectionCurve: 0.72,
  });

  const rangeMap = {
    full: [0, 1, false, false],
    bow: [0.5, 1, true, false],
    stern: [0, 0.52, false, true],
  };
  const [tStart, tEnd, tearStart, tearEnd] = rangeMap[piece] || rangeMap.full;
  const hullSegs = { lengthSegments: 140, girthSegments: 60, tearStart, tearEnd, tearSeed: seed + 2 };

  // ---- hull shell + anti-fouling band ----
  const hull = new THREE.Mesh(
    buildHullGeometry(profile, { tStart, tEnd, ...hullSegs }),
    M.hull
  );
  group.add(hull);

  const band = new THREE.Mesh(
    buildHullGeometry(profile, { tStart, tEnd, ...hullSegs, vStart: 0.1, vEnd: 0.9 }),
    M.hullBand
  );
  group.add(band);

  // ---- deck + transom ----
  const deck = new THREE.Mesh(
    buildDeckGeometry(profile, {
      tStart, tEnd, lengthSegments: 110, acrossSegments: 30,
      tearStart, tearEnd, tearSeed: seed + 4,
    }),
    M.deck
  );
  group.add(deck);

  if (piece !== 'bow') {
    const transom = new THREE.Mesh(
      buildTransomGeometry(profile, tStart, { girthSegments: 60, bulge: 0.55 }),
      M.hull
    );
    group.add(transom);
    // stern gallery windows
    for (let i = -2; i <= 2; i++) {
      const win = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.2, 12), M.port);
      win.rotation.z = Math.PI / 2;
      win.position.set(profile.xAt(tStart) - 0.62, profile.sheerAt(tStart) - 1.5, i * 1.12);
      group.add(win);
    }
  }

  // ---- rails + stanchions ----
  const tRA = tStart + (tEnd - tStart) * 0.015;
  const tRB = tEnd - (tEnd - tStart) * 0.015;
  for (const side of [-1, 1]) {
    const pts = railPoints(profile, side, tRA, tRB, 80);
    group.add(new THREE.Mesh(ropeTube(pts, 0.115, 110, 8), M.sparLight));
    group.add(new THREE.Mesh(
      ropeTube(pts.map((p) => p.clone().add(new THREE.Vector3(0, -0.52, 0))), 0.07, 110, 6),
      M.sparLight
    ));
    const postGeo = new THREE.CylinderGeometry(0.058, 0.072, 0.92, 6);
    postGeo.translate(0, -0.46, 0);
    for (let i = 0; i <= 30; i++) {
      const t = tRA + (tRB - tRA) * (i / 30);
      const post = new THREE.Mesh(postGeo, M.spar);
      post.position.copy(sidePoint(profile, t, side, 1));
      group.add(post);
    }
  }

  // ---- gunports + cannons ----
  const portCount = 8;
  for (const side of [-1, 1]) {
    for (let i = 0; i < portCount; i++) {
      const t = tStart + (tEnd - tStart) * (0.14 + 0.72 * (i / (portCount - 1)));
      const p = sidePoint(profile, t, side, 0.6);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.22, 1.02, 0.18), M.sparLight);
      frame.position.copy(p);
      frame.position.z -= side * 0.1;
      group.add(frame);
      const port = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.8, 0.32), M.port);
      port.position.copy(p);
      port.position.z += side * 0.04;
      group.add(port);
      if (i % 3 === 1) {
        const cannon = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.23, 1.6, 10), M.metal);
        cannon.rotation.x = Math.PI / 2;
        cannon.position.copy(p);
        cannon.position.z += side * 0.95;
        group.add(cannon);
      }
    }
  }

  // ---- masts, yards, sails ----
  const mastSpecs = [
    { t: 0.24, h: 21, state: mastStates[0] },
    { t: 0.47, h: 26, state: mastStates[1] },
    { t: 0.72, h: 22, state: mastStates[2] },
  ];
  const mastTops = [];
  for (const spec of mastSpecs) {
    if (spec.t < tStart - 0.03 || spec.t > tEnd + 0.03) continue;
    const deckY = profile.sheerAt(spec.t) - 0.3;
    const { group: mast, topY } = buildMast({
      height: spec.h, broken: spec.state !== 'standing', sail: sails && spec.state === 'standing',
      rnd, sailRnd: mulberry32(seed * 31 + spec.t * 100),
    });
    mast.position.set(profile.xAt(spec.t), deckY, 0);
    group.add(mast);
    mastTops.push({ t: spec.t, top: new THREE.Vector3(profile.xAt(spec.t), deckY + topY, 0), deckY });
  }

  // bowsprit
  if (tEnd > 0.92) {
    const sprit = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.36, 10.5, 10), M.spar);
    sprit.position.set(profile.xAt(0.93) + 4.2, profile.sheerAt(0.93) + 1.6, 0);
    sprit.rotation.z = -Math.PI / 2 + 0.32;
    group.add(sprit);
  }

  // ---- rigging: stays + shrouds ----
  const line = (a, b, sag = 1.1, r = 0.042) => {
    const mid = a.clone().lerp(b, 0.5);
    mid.y -= sag;
    group.add(new THREE.Mesh(ropeTube([a, mid, b], r, 22, 5), M.rope));
  };
  const bowTip = new THREE.Vector3(profile.xAt(tEnd) + 3.5, profile.sheerAt(tEnd) + 1.2, 0);
  const sternTip = new THREE.Vector3(profile.xAt(tStart) - 1.2, profile.sheerAt(tStart) + 1.4, 0);
  let prev = tEnd > 0.92 ? bowTip : mastTops.length ? mastTops[mastTops.length - 1].top : bowTip;
  for (let i = mastTops.length - 1; i >= 0; i--) {
    line(prev, mastTops[i].top, 1.4);
    prev = mastTops[i].top;
  }
  if (piece !== 'bow') line(prev, sternTip, 1.2);

  for (const mt of mastTops) {
    if (mt.top.y < mt.deckY + 6) continue; // fully broken stub: skip shrouds
    for (const side of [-1, 1]) {
      for (const off of [-0.045, 0, 0.045]) {
        const base = sidePoint(profile, Math.min(0.98, Math.max(0.02, mt.t + off)), side, 1);
        line(base, mt.top.clone().add(new THREE.Vector3(0, -1.5, 0)), 0.25, 0.036);
      }
    }
  }

  // ---- anchor on bow flank ----
  if (tEnd > 0.9) {
    const anchor = buildAnchor(1.15);
    const ap = sidePoint(profile, 0.87, -1, 0.75);
    anchor.position.copy(ap);
    anchor.position.z -= 0.55;
    anchor.rotation.set(0.15, Math.PI / 2, 0.22);
    group.add(anchor);
  }

  // ---- deck furniture ----
  if (piece !== 'bow') {
    // ship's wheel
    const wheel = new THREE.Group();
    wheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.095, 8, 24), M.sparLight));
    for (let i = 0; i < 8; i++) {
      const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 1.95, 6), M.sparLight);
      spoke.rotation.z = (i / 8) * Math.PI;
      wheel.add(spoke);
    }
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.52, 10), M.spar);
    hub.rotation.x = Math.PI / 2;
    wheel.add(hub);
    wheel.position.set(profile.xAt(0.13), profile.sheerAt(0.13) + 1.25, 0);
    wheel.rotation.y = Math.PI / 2;
    group.add(wheel);
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 1.5, 8), M.spar);
    stand.position.set(profile.xAt(0.13), profile.sheerAt(0.13) + 0.45, 0);
    group.add(stand);

    // capstan
    const capstan = new THREE.Group();
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.78, 1.05, 12), M.sparLight);
    drum.position.y = 0.55;
    capstan.add(drum);
    for (let i = 0; i < 6; i++) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 2.5, 6), M.spar);
      bar.rotation.z = Math.PI / 2;
      bar.rotation.y = (i / 6) * Math.PI;
      bar.position.y = 1.15;
      capstan.add(bar);
    }
    capstan.position.set(profile.xAt(0.33), profile.sheerAt(0.33) - 0.3, 0);
    group.add(capstan);
  }

  // hatches
  for (const ht of [0.36, 0.55, 0.68]) {
    if (ht < tStart + 0.03 || ht > tEnd - 0.03) continue;
    const hatch = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.42, 3.1), M.sparLight);
    hatch.position.set(profile.xAt(ht), profile.sheerAt(ht) - 0.05, 0);
    group.add(hatch);
    const coaming = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.3, 3.5), M.spar);
    coaming.position.set(profile.xAt(ht), profile.sheerAt(ht) - 0.32, 0);
    group.add(coaming);
  }

  // ---- torn-edge ribs + splinters ----
  if (tearEnd) addBreakRibs(group, profile, tEnd - 0.012, 1, rnd);
  if (tearStart) addBreakRibs(group, profile, tStart + 0.012, -1, rnd);
  if (piece === 'full') {
    // full wreck: fake a fractured stern edge with a few bent frames
    addBreakRibs(group, profile, tStart + 0.02, -1, rnd, 4, 0.5);
  }

  // ---- deck debris ----
  if (deckDebris) {
    for (let i = 0; i < 7; i++) {
      const t = tStart + (tEnd - tStart) * (0.2 + rnd() * 0.6);
      const item = rnd() < 0.5
        ? buildBarrel({ rnd })
        : buildCrate({ size: 0.85 + rnd() * 0.6, rnd });
      item.position.set(
        profile.xAt(t) + (rnd() - 0.5) * 3,
        profile.sheerAt(t) - 0.05,
        (rnd() - 0.5) * profile.beamAt(t) * 1.1
      );
      item.rotation.set((rnd() - 0.5) * 0.4, rnd() * Math.PI * 2, (rnd() - 0.5) * 0.4);
      group.add(item);
    }
  }

  return group;
}

function buildMast({ height, radius = 0.55, broken = false, sail = false, rnd, sailRnd }) {
  const g = new THREE.Group();
  const h = broken ? height * (0.36 + rnd() * 0.22) : height;
  const mastGeo = new THREE.CylinderGeometry(radius * 0.5, radius, h, 12);
  mastGeo.translate(0, h / 2, 0);
  g.add(new THREE.Mesh(mastGeo, M.spar));

  let topY = h;

  if (broken) {
    for (let i = 0; i < 6; i++) {
      const sh = 1.1 + rnd() * 2.0;
      const splinter = new THREE.Mesh(new THREE.ConeGeometry(radius * (0.13 + rnd() * 0.2), sh, 5), M.spar);
      splinter.position.set((rnd() - 0.5) * radius * 1.4, h + sh * 0.3, (rnd() - 0.5) * radius * 1.4);
      splinter.rotation.set((rnd() - 0.5) * 1.05, rnd() * Math.PI, (rnd() - 0.5) * 1.05);
      g.add(splinter);
    }
    topY = h + 1.2;
  } else {
    const top = new THREE.Mesh(new THREE.CylinderGeometry(radius * 2.15, radius * 2.15, 0.34, 14), M.sparLight);
    top.position.y = h * 0.62;
    g.add(top);
    const nest = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.6, radius * 1.48, 1.3, 14, 1, true), M.sparLight);
    nest.position.y = h * 0.62 + 0.8;
    g.add(nest);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.62, radius * 0.62, 0.42, 10), M.spar);
    cap.position.y = h + 0.16;
    g.add(cap);
    topY = h + 0.4;
  }

  // yards
  const levels = broken ? [h * 0.74] : [h * 0.8, h * 0.55, h * 0.33];
  levels.forEach((y, idx) => {
    const len = 13 - idx * 2.6 + rnd() * 1.4;
    const yard = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.18, len, 8), M.spar);
    yard.position.y = y;
    if (broken && idx === 0) {
      yard.rotation.set(Math.PI / 2 + (rnd() - 0.5) * 0.6, 0, (rnd() - 0.5) * 1.1);
    } else {
      yard.rotation.set(Math.PI / 2, 0, (rnd() - 0.5) * 0.12);
    }
    g.add(yard);

    if (sail && idx === 0) {
      const sailMesh = buildTatteredSail(len * 0.92, 7.2 + rnd() * 2.2, sailRnd || rnd);
      sailMesh.position.set(0, y - 4.2, 0);
      g.add(sailMesh);
    }
  });

  return { group: g, topY };
}

function buildTatteredSail(width, height, rnd) {
  const geo = new THREE.PlaneGeometry(width, height, 16, 12);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const fx = x / width + 0.5;
    const fy = y / height + 0.5;
    // billow + cloth noise
    pos.setZ(i, Math.sin(fx * Math.PI) * (1 - fy * 0.5) * 1.25 + fbm2D(x * 0.8, y * 0.8, 3, 4) * 0.4);
    // ragged torn edges
    if (fy < 0.2) {
      pos.setY(i, y + fbm2D(x * 1.1 + 7, 3.3, 2, 12) * height * 0.24);
    }
    if (fx < 0.07 || fx > 0.93) {
      pos.setX(i, x + (fbm2D(y * 1.2, 8.1, 2, 15) - 0.5) * width * 0.08);
    }
  }
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, M.sail);
  mesh.rotation.y = Math.PI / 2;
  return mesh;
}

function addBreakRibs(group, profile, t, dir, rnd, count = 8, scale = 1) {
  for (let i = 0; i < count; i++) {
    const v = 0.06 + 0.88 * (i / (count - 1));
    const p = profile.sectionPoint(t, v);
    const len = (1.5 + rnd() * 1.8) * scale;
    const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.1 * scale, 0.17 * scale, len, 6), M.spar);
    rib.position.copy(p);
    const dirV = new THREE.Vector3(
      dir * (0.55 + rnd() * 0.55),
      (rnd() - 0.5) * 0.7 - 0.12,
      (rnd() - 0.5) * 0.5
    ).normalize();
    rib.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dirV);
    group.add(rib);
  }
  // hanging torn plates
  for (let i = 0; i < 3; i++) {
    const v = 0.15 + rnd() * 0.7;
    const p = profile.sectionPoint(t + dir * 0.012, v);
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.9 + rnd(), 1.3 + rnd() * 1.2, 0.07), M.wet);
    plate.position.copy(p).add(new THREE.Vector3(dir * 0.4, -0.5 - rnd(), (rnd() - 0.5) * 1.4));
    plate.rotation.set((rnd() - 0.5) * 1.2, rnd() * Math.PI, (rnd() - 0.5) * 1.2);
    group.add(plate);
  }
}

/** A fallen, snapped mast for the debris field. */
export function buildFallenMast({ seed = 4, length = 15 } = {}) {
  const rnd = mulberry32(seed * 131 + 7);
  const g = new THREE.Group();
  const geo = new THREE.CylinderGeometry(0.3, 0.52, length, 10);
  const mast = new THREE.Mesh(geo, M.spar);
  mast.rotation.z = Math.PI / 2;
  g.add(mast);
  for (let i = 0; i < 5; i++) {
    const sh = 1 + rnd() * 1.8;
    const splinter = new THREE.Mesh(new THREE.ConeGeometry(0.1 + rnd() * 0.16, sh, 5), M.spar);
    splinter.position.set(-length / 2 - sh * 0.25, (rnd() - 0.5) * 0.5, (rnd() - 0.5) * 0.5);
    splinter.rotation.set((rnd() - 0.5) * 0.8, rnd() * Math.PI, -Math.PI / 2 + (rnd() - 0.5) * 0.8);
    g.add(splinter);
  }
  const yard = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 8, 8), M.spar);
  yard.rotation.set(0, 0, Math.PI / 2 - 0.35);
  yard.position.set(2, 0.5, 1.2);
  g.add(yard);
  return g;
}
