import * as THREE from 'three';
import { C, shared } from '../core/materials.js';
import { buildFreighter } from '../ships/freighter.js';
import {
  buildTerrain, seabedHeightFactory, seabedColor, buildMound,
} from './terrain.js';
import { makeParticles, makeGodRays } from './atmosphere.js';
import { scatterDebris, makeRock } from './debris.js';
import { Part, V, box, tubeSweep } from '../core/builder.js';
import { mulberry32 } from '../core/noise.js';

export function buildUnderwaterScene(materials) {
  const scene = new THREE.Scene();
  scene.name = 'underwater';
  scene.background = new THREE.Color(0x061a20);
  scene.fog = new THREE.FogExp2(0x0b3540, 0.0072);

  // ------------------------------------------------------------- lighting
  const sun = new THREE.DirectionalLight(0xa8e4f2, 2.35);
  sun.position.set(40, 120, 60);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const S = 110;
  sun.shadow.camera.left = -S;
  sun.shadow.camera.right = S;
  sun.shadow.camera.top = S;
  sun.shadow.camera.bottom = -S;
  sun.shadow.camera.near = 20;
  sun.shadow.camera.far = 360;
  sun.shadow.bias = -0.0008;
  sun.shadow.normalBias = 0.05;
  scene.add(sun);
  scene.add(sun.target);

  const hemi = new THREE.HemisphereLight(0x2f88a0, 0x05141a, 1.0);
  scene.add(hemi);

  const fillA = new THREE.PointLight(0x63c9d8, 520, 150, 2);
  fillA.position.set(26, 30, 24);
  scene.add(fillA);
  const fillB = new THREE.PointLight(0x2f8fa0, 340, 130, 2);
  fillB.position.set(-48, 24, 30);
  scene.add(fillB);
  // soft backlight so silhouettes separate from the fog
  const back = new THREE.DirectionalLight(0x4fb2c4, 0.55);
  back.position.set(-60, 30, -80);
  scene.add(back);

  // --------------------------------------------------------------- wreck
  const freighter = buildFreighter(materials);
  const wreck = new THREE.Group();
  wreck.name = 'freighter-wreck';
  wreck.add(freighter.bowGroup, freighter.sternGroup);
  scene.add(wreck);

  // bow section: driven nose-down into the sediment, slightly heeled
  freighter.bowGroup.rotation.order = 'YXZ';
  freighter.bowGroup.rotation.set(0.055, 0.30, 0.085);
  freighter.bowGroup.position.set(8, 0, -2);
  // stern section: capsized on its side, propeller and rudder in the silt
  freighter.sternGroup.rotation.order = 'YXZ';
  freighter.sternGroup.rotation.set(1.66, 0.34, 0.06);
  freighter.sternGroup.position.set(-6, 0, 10);

  // ------------------------------------------------------------- seabed
  const center = new THREE.Vector2(-26, 10);
  const rng = mulberry32(1461);

  // settle both halves onto the uneven floor
  const baseHeight = seabedHeightFactory({ x: center.x, z: center.y }, []);
  const settle = (group, sink) => {
    group.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(group);
    const groundY = baseHeight(group.position.x, group.position.z);
    group.position.y += groundY - b.min.y - sink;
    group.updateMatrixWorld(true);
  };
  settle(freighter.bowGroup, 1.6);
  settle(freighter.sternGroup, 2.2);
  wreck.updateMatrixWorld(true);

  const mounds = [];
  const bowSamples = [];
  for (let i = 0; i < 10; i++) bowSamples.push([2 + i * 6, (i % 2 ? 9 : -9), 1.6 + rng() * 0.8]);
  const sternSamples = [];
  for (let i = 0; i < 6; i++) sternSamples.push([-46 - i * 8, 12 + (i % 2 ? 12 : -6), 1.8 + rng() * 0.7]);
  for (const [lx, lz, h] of bowSamples) {
    const p = new THREE.Vector3(lx, 0, lz).applyMatrix4(freighter.bowGroup.matrixWorld);
    mounds.push({ x: p.x, z: p.z, r: 7 + rng() * 5, h });
  }
  for (const [lx, lz, h] of sternSamples) {
    const p = new THREE.Vector3(lx, 0, lz).applyMatrix4(freighter.sternGroup.matrixWorld);
    mounds.push({ x: p.x, z: p.z, r: 8 + rng() * 5, h });
  }
  for (let i = 0; i < 16; i++) {
    const a = rng() * Math.PI * 2;
    const r = 25 + rng() * 60;
    mounds.push({
      x: center.x + Math.cos(a) * r,
      z: center.y + Math.sin(a) * r,
      r: 6 + rng() * 10,
      h: 0.4 + rng() * 1.4,
    });
  }

  const heightFn = seabedHeightFactory({ x: center.x, z: center.y }, mounds);
  const seabed = buildTerrain({
    size: 700,
    segments: 300,
    height: heightFn,
    color: seabedColor,
    material: materials.sand,
    name: 'seabed',
  });
  scene.add(seabed);

  // ------------------------------------------------------------- debris
  const debris = scatterDebris({
    materials,
    count: 42,
    radius: 62,
    center: new THREE.Vector3(center.x, 0, center.y),
    surfaceY: heightFn,
    rngSeed: 9281,
    groupName: 'seabed-debris',
    kinds: ['plank', 'barrel', 'crate', 'rock', 'rock', 'plank'],
    bury: 0.4,
  });
  scene.add(debris);

  // scattered cargo containers + drums (modern wreck debris)
  const cargo = new Part();
  const cargoRng = mulberry32(4242);
  const contCols = [C.containerBlue, C.containerOrange, C.containerGreen];
  for (let i = 0; i < 11; i++) {
    const a = cargoRng() * Math.PI * 2;
    const r = 14 + cargoRng() * 48;
    const x = center.x + Math.cos(a) * r;
    const z = center.y + Math.sin(a) * r;
    const y = heightFn(x, z);
    const col = contCols[Math.floor(cargoRng() * 3)].clone().lerp(C.rustDeep, 0.35 + cargoRng() * 0.3);
    if (cargoRng() < 0.25) {
      // drum
      const path = [];
      for (let k = 0; k <= 5; k++) path.push(V(0, k * 0.22, 0));
      const drum = new Part();
      tubeSweep(drum, path, 0.42, 10, () => col, { caps: true });
      for (const yy of [0.3, 0.8]) {
        const ring = [];
        for (let k = 0; k <= 10; k++) {
          const t = (k / 10) * Math.PI * 2;
          ring.push(V(Math.cos(t) * 0.44, yy, Math.sin(t) * 0.44));
        }
        tubeSweep(drum, ring, 0.05, 4, () => C.rustDeep, { caps: false });
      }
      const m = new THREE.Matrix4().makeRotationFromEuler(
        new THREE.Euler(Math.PI / 2 + (cargoRng() - 0.5), cargoRng() * 6, 0)
      );
      m.setPosition(x, y + 0.4, z);
      cargo.add(drum, m);
    } else {
      const w = 2.4, h = 2.5, d = 6.0;
      const c = new Part();
      box(c, V(0, 0, 0), V(d, h, w), () => col);
      // corrugation ridges
      for (let k = 0; k < 8; k++) {
        const zz = -w / 2 + (w * (k + 0.5)) / 8;
        c.quad(
          V(-d / 2 - 0.03, -h / 2, zz), V(d / 2 + 0.03, -h / 2, zz),
          V(d / 2 + 0.03, h / 2, zz), V(-d / 2 - 0.03, h / 2, zz),
          col.clone().multiplyScalar(k % 2 ? 1.06 : 0.88)
        );
      }
      const m = new THREE.Matrix4().makeRotationFromEuler(
        new THREE.Euler((cargoRng() - 0.5) * 1.2, cargoRng() * 6.28, (cargoRng() - 0.5) * 1.2)
      );
      m.setPosition(x, y + 1.1, z);
      cargo.add(c, m);
    }
  }
  const cargoMesh = new THREE.Mesh(cargo.toGeometry(), materials.paint);
  cargoMesh.name = 'cargo-debris';
  cargoMesh.castShadow = true;
  cargoMesh.receiveShadow = true;
  scene.add(cargoMesh);

  // boulders
  const rockPart = new Part();
  const rockRng = mulberry32(808);
  for (let i = 0; i < 34; i++) {
    const a = rockRng() * Math.PI * 2;
    const r = 40 + rockRng() * 150;
    const x = center.x + Math.cos(a) * r;
    const z = center.y + Math.sin(a) * r;
    const rock = makeRock(rockRng, 1.2 + rockRng() * 3.6);
    const m = new THREE.Matrix4().makeRotationY(rockRng() * 6.28);
    m.setPosition(x, heightFn(x, z) - 0.5, z);
    rockPart.add(rock, m);
  }
  const rocks = new THREE.Mesh(rockPart.toGeometry(), materials.rock);
  rocks.name = 'seabed-rocks';
  rocks.castShadow = true;
  rocks.receiveShadow = true;
  scene.add(rocks);

  // --------------------------------------------------------- atmosphere
  const rays = makeGodRays({
    count: 14, spread: 95, baseY: 34, height: 110, minWidth: 8, width: 22, opacity: 0.16,
  });
  scene.add(rays);

  const snow = makeParticles({
    count: 2800,
    size: 1.05,
    color: 0xd8f4ff,
    opacity: 0.5,
    range: new THREE.Vector3(300, 70, 300),
    min: new THREE.Vector3(center.x - 150, -6, center.y - 150),
    drift: new THREE.Vector3(-0.22, -0.55, 0.12),
    blending: 'normal',
  });
  scene.add(snow);

  sun.target.position.set(0, 8, 4);

  const presets = [
    {
      id: 'hero', label: 'Hero',
      position: [88, 48, 116], target: [0, 8, 8], fov: 40,
    },
    {
      id: 'wide', label: 'The Abyss',
      position: [152, 96, 178], target: [-8, 6, 4], fov: 42,
    },
    {
      id: 'breach', label: 'Breach',
      position: [10, 18, -46], target: [24, 10, -6], fov: 44,
    },
    {
      id: 'prop', label: 'Propeller',
      position: [-26, 24, 74], target: [-64, 9, 30], fov: 40,
    },
    {
      id: 'bow', label: 'Bow',
      position: [64, 24, 46], target: [26, 12, -6], fov: 42,
    },
    {
      id: 'keel', label: 'Seabed',
      position: [6, 3.2, 42], target: [16, 9, 0], fov: 50,
    },
  ];


  const uniforms = [snow.userData.uniforms, rays.userData.baseMaterial.uniforms];

  return {
    id: 'underwater',
    scene,
    presets,
    wreck,
    stats: freighter.stats,
    exposure: 1.12,
    bloom: 0.55,
    fogColor: 0x0b3540,
    update(t) {
      for (const u of uniforms) u.uTime.value = t;
      shared.uCaustics.value = 0.85;
    },
    activate() {
      shared.uCaustics.value = 0.85;
    },
    deactivate() {
      shared.uCaustics.value = 0.0;
    },
  };
}
