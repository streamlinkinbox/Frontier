import * as THREE from 'three';
import { fbm2D, mulberry32 } from '../noise.js';
import { flatMat, PAL } from '../materials.js';

/**
 * Detail props — everything is built from curved/lofted geometry or
 * noise-displaced meshes, never naked boxes.
 */

export function buildRock({ radius = 2, seed = 1, color = PAL.rock, detail = 3, squash = 1 }) {
  const geo = new THREE.IcosahedronGeometry(radius, detail);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n = 0.68 + fbm2D(v.x * 0.8 + seed, v.y * 0.8 + v.z + seed * 2.3, 4, seed) * 0.75;
    v.multiplyScalar(n);
    pos.setXYZ(i, v.x, v.y * squash, v.z);
  }
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, flatMat(color, { roughness: 0.95 }));
}

export function buildBarrel({ radius = 0.55, height = 1.35, color = PAL.woodDark, rnd = Math.random } = {}) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.92, radius * 0.92, height, 14, 4),
    flatMat(color, { roughness: 0.9 })
  );
  // barrel bulge
  const pos = body.geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const bulge = 1 + 0.1 * Math.cos((y / height) * Math.PI);
    pos.setX(i, pos.getX(i) * bulge);
    pos.setZ(i, pos.getZ(i) * bulge);
  }
  body.geometry.computeVertexNormals();
  g.add(body);
  const hoopMat = flatMat(PAL.metalDark, { roughness: 0.7, metalness: 0.35 });
  for (const hy of [-height * 0.32, 0, height * 0.32]) {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.99, 0.055, 6, 20), hoopMat);
    hoop.rotation.x = Math.PI / 2;
    hoop.position.y = hy;
    g.add(hoop);
  }
  return g;
}

export function buildCrate({ size = 1.2, color = PAL.woodLight, rnd = Math.random } = {}) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(size * 0.72, size * 0.72, size, 4, 1),
    flatMat(color, { roughness: 0.92 })
  );
  body.rotation.y = Math.PI / 4;
  body.scale.set(1, 1, 1);
  g.add(body);
  const trimMat = flatMat(PAL.woodDark, { roughness: 0.9 });
  for (const s of [-1, 1]) {
    const trim = new THREE.Mesh(new THREE.BoxGeometry(size * 1.02, size * 0.09, size * 1.02), trimMat);
    trim.position.y = s * size * 0.46;
    g.add(trim);
  }
  return g;
}

export function buildPlank({ length = 3, width = 0.42, thick = 0.14, color = PAL.wood, rnd = Math.random } = {}) {
  const geo = new THREE.BoxGeometry(length, thick, width, 6, 1, 1);
  // gentle bow so nothing reads as a perfect box
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    pos.setY(i, pos.getY(i) + Math.sin((x / length + 0.5) * Math.PI) * 0.12);
  }
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, flatMat(color, { roughness: 0.92 }));
}

export function buildAnchor(scale = 1) {
  const g = new THREE.Group();
  const mat = flatMat(PAL.metalDark, { roughness: 0.68, metalness: 0.4 });
  const shank = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 2.4, 10), mat);
  shank.position.y = 0.6;
  g.add(shank);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.09, 8, 18), mat);
  ring.position.y = 1.95;
  g.add(ring);
  const crown = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.13, 8, 22, Math.PI), mat);
  crown.rotation.z = Math.PI;
  crown.position.y = -0.55;
  g.add(crown);
  const stock = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.7, 8), mat);
  stock.rotation.z = Math.PI / 2;
  stock.position.y = 1.35;
  g.add(stock);
  for (const s of [-1, 1]) {
    const fluke = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.05, 0.85, 3), mat);
    fluke.position.set(s * 0.78, -0.42, 0);
    fluke.rotation.z = s * -0.9;
    g.add(fluke);
  }
  g.scale.setScalar(scale);
  return g;
}

/** Recursive branching dead tree — tapered cylinders only. */
export function buildDeadTree({ seed = 3, height = 7 } = {}) {
  const rnd = mulberry32(seed);
  const g = new THREE.Group();
  const mat = flatMat(PAL.woodDark, { roughness: 0.95 });

  function branch(parent, pos, dir, len, rad, depth) {
    const geo = new THREE.CylinderGeometry(rad * 0.55, rad, len, 7);
    geo.translate(0, len / 2, 0);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(pos);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    parent.add(mesh);
    if (depth <= 0) return;
    const tip = pos.clone().add(dir.clone().normalize().multiplyScalar(len));
    const n = 2 + Math.floor(rnd() * 2);
    for (let i = 0; i < n; i++) {
      const nd = dir.clone()
        .add(new THREE.Vector3((rnd() - 0.5) * 1.3, rnd() * 0.55, (rnd() - 0.5) * 1.3))
        .normalize();
      branch(parent, tip, nd, len * (0.58 + rnd() * 0.18), rad * 0.58, depth - 1);
    }
  }
  branch(g, new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.08, 1, 0.05), height * 0.42, 0.42, 3);
  return g;
}

export function buildCactus({ seed = 5, height = 3.4 } = {}) {
  const rnd = mulberry32(seed);
  const g = new THREE.Group();
  const mat = flatMat(0x5d7a4b, { roughness: 0.88 });

  const trunk = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, height, 6, 12), mat);
  trunk.position.y = height / 2 + 0.3;
  g.add(trunk);

  const armCount = 2 + Math.floor(rnd() * 2);
  for (let i = 0; i < armCount; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    const y = height * (0.42 + rnd() * 0.3);
    const arm = new THREE.Group();
    const seg1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 1.1, 5, 10), mat);
    seg1.rotation.z = side * 1.25;
    seg1.position.set(side * 0.75, y + 0.25, (rnd() - 0.5) * 0.4);
    arm.add(seg1);
    const seg2 = new THREE.Mesh(new THREE.CapsuleGeometry(0.21, 1.05, 5, 10), mat);
    seg2.position.set(side * 1.28, y + 0.95, (rnd() - 0.5) * 0.4);
    arm.add(seg2);
    g.add(arm);
  }
  return g;
}

/** Branching coral fan — recursive tapered cylinders with rounded tips. */
export function buildCoral({ seed = 1, color = PAL.coralRed, height = 1.9, spread = 1.2 } = {}) {
  const rnd = mulberry32(seed);
  const g = new THREE.Group();
  const mat = flatMat(color, { roughness: 0.82 });
  const tipMat = flatMat(color, { roughness: 0.75 });

  function branch(parent, pos, dir, len, rad, depth) {
    const geo = new THREE.CylinderGeometry(rad * 0.6, rad, len, 6);
    geo.translate(0, len / 2, 0);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(pos);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    parent.add(mesh);
    const tip = pos.clone().add(dir.clone().normalize().multiplyScalar(len));
    if (depth <= 0) {
      const bud = new THREE.Mesh(new THREE.SphereGeometry(rad * 1.15, 8, 6), tipMat);
      bud.position.copy(tip);
      parent.add(bud);
      return;
    }
    const n = 2 + Math.floor(rnd() * 2);
    for (let i = 0; i < n; i++) {
      const nd = dir.clone()
        .add(new THREE.Vector3((rnd() - 0.5) * spread, rnd() * 0.5 + 0.2, (rnd() - 0.5) * spread))
        .normalize();
      branch(parent, tip, nd, len * (0.62 + rnd() * 0.2), rad * 0.62, depth - 1);
    }
  }
  branch(g, new THREE.Vector3(0, 0, 0), new THREE.Vector3((rnd() - 0.5) * 0.4, 1, (rnd() - 0.5) * 0.4), height * 0.45, 0.16, 3);
  return g;
}

/** Brain / boulder coral — noise-displaced squashed sphere. */
export function buildBrainCoral({ radius = 1, seed = 2, color = PAL.coralCream } = {}) {
  const geo = new THREE.SphereGeometry(radius, 20, 14);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n = 1 + 0.14 * Math.sin(v.x * 6 + seed) * Math.sin(v.z * 6 + seed * 1.7)
              + 0.1 * fbm2D(v.x * 2 + seed, v.z * 2, 3, seed);
    v.multiplyScalar(n);
    pos.setXYZ(i, v.x, v.y * 0.62, v.z);
  }
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, flatMat(color, { roughness: 0.85 }));
}

/** Kelp / seaweed blades — curved ribbons, no textures. */
export function buildSeaweed({ seed = 1, height = 3.2, blades = 7, color = PAL.seaweed } = {}) {
  const rnd = mulberry32(seed);
  const g = new THREE.Group();
  const mat = flatMat(color, { roughness: 0.85, side: THREE.DoubleSide });
  for (let b = 0; b < blades; b++) {
    const h = height * (0.6 + rnd() * 0.7);
    const geo = new THREE.PlaneGeometry(0.2 + rnd() * 0.16, h, 1, 10);
    const pos = geo.attributes.position;
    const phase = rnd() * Math.PI * 2;
    const bend = 0.35 + rnd() * 0.55;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const f = (y / h + 0.5);
      pos.setZ(i, Math.sin(f * 2.6 + phase) * bend * f * 1.4);
      pos.setX(i, pos.getX(i) * (1 - f * 0.55));
    }
    geo.computeVertexNormals();
    geo.translate(0, h / 2, 0);
    const blade = new THREE.Mesh(geo, mat);
    blade.position.set((rnd() - 0.5) * 1.1, 0, (rnd() - 0.5) * 1.1);
    blade.rotation.y = rnd() * Math.PI * 2;
    g.add(blade);
  }
  return g;
}

export function buildStarfish({ radius = 0.65, color = PAL.coralOrange } = {}) {
  const g = new THREE.Group();
  const mat = flatMat(color, { roughness: 0.8 });
  for (let i = 0; i < 5; i++) {
    const arm = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.42, 8, 6), mat);
    arm.scale.set(1, 0.28, 0.55);
    const a = (i / 5) * Math.PI * 2;
    arm.position.set(Math.cos(a) * radius * 0.55, 0, Math.sin(a) * radius * 0.55);
    arm.rotation.y = -a;
    g.add(arm);
  }
  const center = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.32, 10, 8), mat);
  center.scale.y = 0.35;
  g.add(center);
  return g;
}

/**
 * Bubble field + fish school as animated InstancedMeshes.
 * Call .update(time) each frame from the scene.
 */
export function buildBubbleField({ count = 90, area = 60, height = 26, seed = 9 } = {}) {
  const rnd = mulberry32(seed);
  const geo = new THREE.SphereGeometry(1, 10, 8);
  const mat = new THREE.MeshStandardMaterial({
    color: 0xcfeaff, roughness: 0.15, metalness: 0.0,
    transparent: true, opacity: 0.38, flatShading: true, depthWrite: false,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const data = [];
  for (let i = 0; i < count; i++) {
    data.push({
      x: (rnd() - 0.5) * area,
      z: (rnd() - 0.5) * area,
      speed: 0.55 + rnd() * 1.15,
      size: 0.1 + rnd() * 0.3,
      phase: rnd() * 100,
    });
  }
  const dummy = new THREE.Object3D();
  const update = (t) => {
    for (let i = 0; i < count; i++) {
      const d = data[i];
      const y = ((d.phase + t * d.speed) % height);
      dummy.position.set(
        d.x + Math.sin(t * 0.7 + d.phase) * 0.6,
        y,
        d.z + Math.cos(t * 0.5 + d.phase * 1.3) * 0.6
      );
      const s = d.size * (0.75 + 0.25 * Math.sin(t * 2 + d.phase));
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };
  update(0);
  return { mesh, update };
}

export function buildFishSchool({ count = 46, radius = 16, y = 10, seed = 13 } = {}) {
  const rnd = mulberry32(seed);
  // fish body: stretched sphere + tail wedge
  const body = new THREE.SphereGeometry(1, 10, 7);
  body.scale(1.15, 0.42, 0.3);
  const tail = new THREE.ConeGeometry(0.3, 0.55, 4);
  tail.rotateZ(Math.PI / 2);
  tail.translate(-1.05, 0, 0);
  tail.scale(1, 1, 0.22);
  const merged = mergeSimple([body, tail]);
  const mat = flatMat(PAL.fish, { roughness: 0.6, metalness: 0.15 });
  const mesh = new THREE.InstancedMesh(merged, mat, count);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const data = [];
  for (let i = 0; i < count; i++) {
    data.push({
      r: radius * (0.55 + rnd() * 0.6),
      speed: 0.14 + rnd() * 0.12,
      phase: rnd() * Math.PI * 2,
      y: y + (rnd() - 0.5) * 6,
      size: 0.5 + rnd() * 0.55,
      bob: rnd() * Math.PI * 2,
    });
  }
  const dummy = new THREE.Object3D();
  const update = (t) => {
    for (let i = 0; i < count; i++) {
      const d = data[i];
      const a = d.phase + t * d.speed;
      const x = Math.cos(a) * d.r;
      const z = Math.sin(a) * d.r;
      dummy.position.set(x, d.y + Math.sin(t * 0.8 + d.bob) * 1.1, z);
      dummy.rotation.y = -a - Math.PI / 2;
      dummy.scale.setScalar(d.size);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };
  update(0);
  return { mesh, update };
}

// Minimal geometry merge (positions + normals), avoids extra addon imports.
function mergeSimple(geos) {
  let vCount = 0;
  let iCount = 0;
  for (const g of geos) {
    vCount += g.attributes.position.count;
    iCount += g.index ? g.index.count : g.attributes.position.count;
  }
  const positions = new Float32Array(vCount * 3);
  const normals = new Float32Array(vCount * 3);
  const indices = new Uint32Array(iCount);
  let vOff = 0;
  let iOff = 0;
  for (const g of geos) {
    const p = g.attributes.position.array;
    const n = g.attributes.normal.array;
    positions.set(p, vOff * 3);
    normals.set(n, vOff * 3);
    const idx = g.index ? g.index.array : null;
    if (idx) {
      for (let i = 0; i < idx.length; i++) indices[iOff + i] = idx[i] + vOff;
      iOff += idx.length;
    } else {
      for (let i = 0; i < g.attributes.position.count; i++) indices[iOff + i] = i + vOff;
      iOff += g.attributes.position.count;
    }
    vOff += g.attributes.position.count;
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setIndex(new THREE.BufferAttribute(indices, 1));
  return merged;
}

/** Scattered debris helper — planks, barrels, crates along a drift line. */
export function scatterDebris({ count = 26, origin = [0, 0], spread = 34, angle = 0.4, seed = 77, scale = 1 }) {
  const rnd = mulberry32(seed);
  const g = new THREE.Group();
  for (let i = 0; i < count; i++) {
    const t = i / count;
    const along = (t - 0.5) * spread;
    const jitter = (rnd() - 0.5) * spread * 0.28;
    const x = origin[0] + Math.cos(angle) * along - Math.sin(angle) * jitter;
    const z = origin[1] + Math.sin(angle) * along + Math.cos(angle) * jitter;
    const roll = rnd();
    let item;
    if (roll < 0.36) {
      item = buildPlank({ length: 2 + rnd() * 3.4, rnd });
    } else if (roll < 0.62) {
      item = buildBarrel({ rnd });
    } else if (roll < 0.84) {
      item = buildCrate({ size: 0.9 + rnd() * 0.8, rnd });
    } else {
      item = buildPlank({ length: 1.2 + rnd() * 1.2, width: 0.7 + rnd() * 0.5, rnd });
    }
    item.position.set(x, 0.12 + rnd() * 0.25, z);
    item.rotation.set((rnd() - 0.5) * 0.5, rnd() * Math.PI * 2, (rnd() - 0.5) * 0.5);
    if (roll < 0.62 && roll >= 0.36) item.rotation.z = Math.PI / 2 + (rnd() - 0.5) * 0.6;
    item.scale.setScalar(scale * (0.85 + rnd() * 0.4));
    g.add(item);
  }
  return g;
}
