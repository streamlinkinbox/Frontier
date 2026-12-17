import * as THREE from 'three';
import { Part, V, shellPatch, beamSweep, tubeSweep, box } from '../core/builder.js';
import { C } from '../core/materials.js';
import { mulberry32, noise2, clamp, mix } from '../core/noise.js';

const pickWood = (rng) => C.wood.clone().lerp(C.woodBleached, 0.25 + rng() * 0.5)
  .multiplyScalar(0.9 + rng() * 0.2);

/** Wind-scoured plank lying where it fell. */
export function makePlank(rng, len = 2.6, w = 0.34) {
  const part = new Part();
  const th = 0.06;
  const bend = (rng() - 0.5) * 0.5;
  const fn = (u, ww) => V(
    (u - 0.5) * len,
    Math.sin(u * Math.PI) * bend * 0.1 + (rng() - 0.5) * 0.0,
    (ww - 0.5) * w
  );
  shellPatch(part, fn, 0, 1, 0, 1, 4, 1, th, () => pickWood(rng), { edges: true });
  return part;
}

export function makeBarrel(rng) {
  const part = new Part();
  const r = 0.32 + rng() * 0.12;
  const h = 0.9 + rng() * 0.2;
  const path = [];
  for (let i = 0; i <= 6; i++) path.push(V(0, (i / 6) * h, 0));
  const col = C.woodSun.clone().lerp(C.woodDark, 0.35 + rng() * 0.35);
  tubeSweep(part, path, (t) => r * (0.82 + 0.22 * Math.sin(t * Math.PI)), 10, () => col, { caps: true });
  for (const t of [0.15, 0.5, 0.85]) {
    const ring = [];
    for (let k = 0; k <= 10; k++) {
      const a = (k / 10) * Math.PI * 2;
      const rr = r * (0.82 + 0.22 * Math.sin(t * Math.PI)) * 1.03;
      ring.push(V(Math.cos(a) * rr, t * h, Math.sin(a) * rr));
    }
    tubeSweep(part, ring, 0.026, 4, () => C.iron.clone().lerp(C.rust, 0.55), { caps: false });
  }
  return part;
}

export function makeCrate(rng) {
  const part = new Part();
  const s = 0.5 + rng() * 0.5;
  box(part, V(0, s * 0.5, 0), V(s, s * 0.9, s), () => pickWood(rng));
  // battens
  for (const zz of [-0.5, 0.5]) {
    beamSweep(part, [V(-s / 2, s * 0.15, zz * s), V(s / 2, s * 0.15, zz * s)], 0.04, 0.05,
      () => C.woodDark, { ref: V(0, 1, 0) });
  }
  return part;
}

export function makeRock(rng, radius = 1.6) {
  const part = new Part();
  const segs = 12, rings = 7;
  const cols = [];
  const pts = [];
  for (let i = 0; i <= rings; i++) {
    const phi = (i / rings) * Math.PI;
    const row = [];
    for (let j = 0; j < segs; j++) {
      const theta = (j / segs) * Math.PI * 2;
      const n = noise2(j * 1.7 + i * 3.1, i * 2.3) * 0.35 + 0.8;
      const r = radius * n;
      row.push(V(
        Math.sin(phi) * Math.cos(theta) * r * (1 + 0.2 * noise2(i, j)),
        Math.cos(phi) * r * 0.62,
        Math.sin(phi) * Math.sin(theta) * r
      ));
    }
    pts.push(row);
  }
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < segs; j++) {
      const j2 = (j + 1) % segs;
      const col = C.rock.clone().lerp(C.sandShade, 0.15 + rng() * 0.3)
        .multiplyScalar(0.85 + noise2(i * 3, j * 2) * 0.3);
      part.quad(pts[i][j], pts[i + 1][j], pts[i + 1][j2], pts[i][j2], col);
    }
  }
  return part;
}

export function makeBone(rng) {
  const part = new Part();
  const len = 0.5 + rng() * 0.9;
  const col = C.paintCream.clone().lerp(C.woodSun, 0.35);
  const path = [];
  for (let i = 0; i <= 4; i++) path.push(V((i / 4) * len, Math.sin((i / 4) * Math.PI) * 0.06, 0));
  tubeSweep(part, path, (t) => 0.06 * (1 - 0.3 * Math.abs(t * 2 - 1)), 6, () => col, { caps: true });
  for (const end of [0, 1]) {
    for (const s of [-1, 1]) {
      tubeSweep(part, [V(end * len, 0, 0), V(end * len, s * 0.05, s * 0.07)], 0.035, 4, () => col, { caps: true });
    }
  }
  return part;
}

/** Sparse dry brush: radiating twigs, reads well at silhouette distance. */
export function makeShrub(rng) {
  const part = new Part();
  const col = C.woodDark.clone().lerp(C.rock, 0.35);
  for (let i = 0; i < 9; i++) {
    const a = rng() * Math.PI * 2;
    const len = 0.5 + rng() * 0.9;
    const tilt = 0.35 + rng() * 0.5;
    const path = [];
    for (let k = 0; k <= 3; k++) {
      const t = k / 3;
      path.push(V(
        Math.cos(a) * len * t * Math.sin(tilt),
        len * t * Math.cos(tilt),
        Math.sin(a) * len * t * Math.sin(tilt)
      ));
    }
    tubeSweep(part, path, (t) => 0.03 * (1 - t * 0.8), 4, () => col, { caps: true });
  }
  return part;
}

export function scatterDebris(opts) {
  const {
    materials, count = 40, radius = 34, center = new THREE.Vector3(),
    surfaceY, rngSeed = 7, kinds = ['plank', 'barrel', 'crate', 'rock', 'bone', 'shrub'],
    groupName = 'debris', bury = 0.35,
  } = opts;
  const rng = mulberry32(rngSeed);
  const group = new THREE.Group();
  group.name = groupName;
  const bucket = { wood: new Part(), iron: new Part(), rock: new Part() };

  for (let i = 0; i < count; i++) {
    const kind = kinds[Math.floor(rng() * kinds.length)];
    const a = rng() * Math.PI * 2;
    const r = Math.sqrt(rng()) * radius;
    const x = center.x + Math.cos(a) * r;
    const z = center.z + Math.sin(a) * r;
    const y = surfaceY(x, z);
    let part;
    let mat = 'wood';
    if (kind === 'plank') { part = makePlank(rng, 1.8 + rng() * 3.2, 0.26 + rng() * 0.2); }
    else if (kind === 'barrel') { part = makeBarrel(rng); mat = 'wood'; }
    else if (kind === 'crate') { part = makeCrate(rng); }
    else if (kind === 'rock') { part = makeRock(rng, 0.4 + rng() * 1.6); mat = 'rock'; }
    else if (kind === 'bone') { part = makeBone(rng); }
    else { part = makeShrub(rng); }
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(
      (rng() - 0.5) * 0.5, rng() * Math.PI * 2, (rng() - 0.5) * 0.5
    ));
    m.setPosition(x, y - bury + (kind === 'rock' ? 0.2 : 0), z);
    bucket[mat].add(part, m);
  }

  const map = { wood: materials.wood, iron: materials.iron, rock: materials.rock };
  for (const [key, part] of Object.entries(bucket)) {
    if (part.empty) continue;
    const mesh = new THREE.Mesh(part.toGeometry(), map[key]);
    mesh.name = `${groupName}-${key}`;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}
