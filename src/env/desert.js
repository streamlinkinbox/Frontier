import * as THREE from 'three';
import { C, shared } from '../core/materials.js';
import { buildGalleon } from '../ships/galleon.js';
import { buildTerrain, desertHeightFactory, desertColor } from './terrain.js';
import { makeSky, makeParticles } from './atmosphere.js';
import { scatterDebris, makeRock, makeShrub } from './debris.js';
import { Part, V } from '../core/builder.js';
import { mulberry32 } from '../core/noise.js';

export function buildDesertScene(materials) {
  const scene = new THREE.Scene();
  scene.name = 'desert';

  const sunDir = new THREE.Vector3(0.52, 0.62, 0.42).normalize();
  const sunPos = sunDir.clone().multiplyScalar(180);

  // ---------------------------------------------------------------- sky
  const sky = makeSky({
    top: 0x46799f,
    horizon: 0xe8cda3,
    sunColor: 0xffe9c4,
    sunDir,
    haze: 0.7,
  });
  scene.add(sky);

  scene.fog = new THREE.FogExp2(0xe0c7a1, 0.0055);

  // ------------------------------------------------------------- lighting
  const sun = new THREE.DirectionalLight(0xffe2b4, 3.05);
  sun.position.copy(sunPos);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 20;
  sun.shadow.camera.far = 420;
  const S = 78;
  sun.shadow.camera.left = -S;
  sun.shadow.camera.right = S;
  sun.shadow.camera.top = S;
  sun.shadow.camera.bottom = -S;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.03;
  scene.add(sun);
  scene.add(sun.target);

  const hemi = new THREE.HemisphereLight(0xa9c7e2, 0xcaa16b, 0.72);
  scene.add(hemi);
  const bounce = new THREE.DirectionalLight(0xffcf9c, 0.45);
  bounce.position.set(-60, 12, -40);
  scene.add(bounce);

  // -------------------------------------------------------------- wreck
  const galleon = buildGalleon(materials);
  const wreck = new THREE.Group();
  wreck.name = 'galleon-wreck';
  wreck.add(galleon.sternGroup, galleon.bowGroup);
  wreck.position.set(-4, -2.95, 2);
  wreck.rotation.y = 0.62;
  wreck.rotation.z = 0.02;
  scene.add(wreck);

  galleon.bowGroup.position.set(1.15, 0.45, 0.12);
  galleon.bowGroup.rotation.set(0.06, 0.035, 0.115);
  galleon.sternGroup.position.set(-0.35, -0.35, 0);
  galleon.sternGroup.rotation.set(0.055, -0.02, -0.035);

  wreck.updateMatrixWorld(true);

  // ------------------------------------------------------------ terrain
  const center = new THREE.Vector2(wreck.position.x, wreck.position.z);
  const mounds = [];
  const rng = mulberry32(9091);
  // drifts shaped around the hull line
  const hullSamples = [
    [-22, -5, 1.15], [-18, 5, 1.25], [-12, -6, 1.0], [-6, 6, 1.3],
    [0, -5.5, 1.15], [6, 5.5, 1.0], [12, -5, 0.95], [18, 5, 0.9], [23, -3, 0.7],
    [-26, 0, 0.9], [26, 0, 0.5],
  ];
  for (const [lx, lz, h] of hullSamples) {
    const p = new THREE.Vector3(lx, 0, lz).applyMatrix4(wreck.matrixWorld);
    mounds.push({ x: p.x, z: p.z, r: 5.0 + rng() * 3.0, h: h * (1.35 + rng() * 0.5) });
  }
  // a dune climbing over the stern quarter
  {
    const p = new THREE.Vector3(-21, 0, 0).applyMatrix4(wreck.matrixWorld);
    mounds.push({ x: p.x, z: p.z, r: 9.5, h: 2.9 });
    const q = new THREE.Vector3(-24, 0, -5).applyMatrix4(wreck.matrixWorld);
    mounds.push({ x: q.x, z: q.z, r: 7.5, h: 2.2 });
  }
  for (let i = 0; i < 9; i++) {
    const a = rng() * Math.PI * 2;
    const r = 20 + rng() * 30;
    mounds.push({
      x: center.x + Math.cos(a) * r,
      z: center.y + Math.sin(a) * r,
      r: 6 + rng() * 8,
      h: 0.3 + rng() * 0.9,
    });
  }

  const heightFn = desertHeightFactory({ x: center.x, z: center.y }, mounds);
  const terrain = buildTerrain({
    size: 760,
    segments: 340,
    height: heightFn,
    color: desertColor,
    material: materials.sand,
    name: 'desert-floor',
  });
  scene.add(terrain);

  // -------------------------------------------------------------- debris
  const debris = scatterDebris({
    materials,
    count: 54,
    radius: 46,
    center: new THREE.Vector3(center.x, 0, center.y),
    surfaceY: heightFn,
    rngSeed: 331,
    groupName: 'desert-debris',
  });
  scene.add(debris);

  // large weathered boulders further out
  const rockPart = new Part();
  const rockRng = mulberry32(55);
  for (let i = 0; i < 26; i++) {
    const a = rockRng() * Math.PI * 2;
    const r = 46 + rockRng() * 140;
    const x = center.x + Math.cos(a) * r;
    const z = center.y + Math.sin(a) * r;
    const y = heightFn(x, z);
    const rock = makeRock(rockRng, 1.4 + rockRng() * 4.2);
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, rockRng() * 6.28, 0));
    m.setPosition(x, y - 0.6, z);
    rockPart.add(rock, m);
  }
  const rocks = new THREE.Mesh(rockPart.toGeometry(), materials.rock);
  rocks.name = 'desert-boulders';
  rocks.castShadow = true;
  rocks.receiveShadow = true;
  scene.add(rocks);

  const shrubPart = new Part();
  const shrubRng = mulberry32(77);
  for (let i = 0; i < 60; i++) {
    const a = shrubRng() * Math.PI * 2;
    const r = 30 + shrubRng() * 120;
    const x = center.x + Math.cos(a) * r;
    const z = center.y + Math.sin(a) * r;
    const y = heightFn(x, z);
    const shrub = makeShrub(shrubRng);
    const m = new THREE.Matrix4().makeRotationY(shrubRng() * 6.28);
    m.setPosition(x, y - 0.12, z);
    shrubPart.add(shrub, m);
  }
  const shrubs = new THREE.Mesh(shrubPart.toGeometry(), materials.wood);
  shrubs.name = 'desert-scrub';
  shrubs.castShadow = true;
  scene.add(shrubs);

  // ------------------------------------------------------------- dust
  const dust = makeParticles({
    count: 1800,
    size: 1.25,
    color: 0xffe6c2,
    opacity: 0.5,
    range: new THREE.Vector3(260, 60, 260),
    min: new THREE.Vector3(center.x - 130, -4, center.y - 130),
    drift: new THREE.Vector3(0.55, 0.05, 0.22),
    blending: 'additive',
  });
  scene.add(dust);

  // mark shadow focus on the wreck
  sun.target.position.set(wreck.position.x, 4, wreck.position.z);

  const presets = [
    {
      id: 'hero', label: 'Hero',
      position: [39, 17, 34], target: [-3, 4.8, 2], fov: 38,
    },
    {
      id: 'wide', label: 'Dune Sea',
      position: [104, 52, 112], target: [-6, 6, 2], fov: 38,
    },
    {
      id: 'break', label: 'The Break',
      position: [20, 11, 27], target: [0, 6.2, 0], fov: 40,
    },
    {
      id: 'bow', label: 'Bowsprit',
      position: [33, 10, 15], target: [21, 6.5, -1], fov: 42,
    },
    {
      id: 'stern', label: 'Stern Castle',
      position: [-38, 15, 26], target: [-18, 7.5, 2], fov: 40,
    },
    {
      id: 'ribs', label: 'Ribcage',
      position: [9, 9.5, 12], target: [12, 6.5, -2], fov: 46,
    },
  ];

  const uniforms = [dust.userData.uniforms];

  return {
    id: 'desert',
    scene,
    presets,
    wreck,
    stats: galleon.stats,
    exposure: 1.0,
    bloom: 0.28,
    fogColor: 0xe0c7a1,
    update(t) {
      for (const u of uniforms) u.uTime.value = t;
    },
    activate() {
      shared.uCaustics.value = 0.0;
    },
    deactivate() {},
    dispose() {},
  };
}
