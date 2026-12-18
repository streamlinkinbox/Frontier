// Mecha 74 — SolidArc CAD live preview.
// The scene recreates the reference artwork: teal fog, cool key light, warm
// firelight from the lower left, rubble ground, drifting ash, and a second
// walker half-eaten by fog at the right edge. 100% flat-PBR, zero textures.

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// ---------------------------------------------------------------------------
// Renderer / scene
// ---------------------------------------------------------------------------
const container = document.getElementById('app');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
container.appendChild(renderer.domElement);

const scene = new THREE.Scene();

const MOODS = {
  ruins: {
    background: new THREE.Color(0x54666e),
    fog: new THREE.FogExp2(0x54666e, 0.032),
    hemi: 0.55,
    key: 1.9,
    warm: 55,
    env: 0.35,
    exposure: 1.05,
  },
  studio: {
    background: new THREE.Color(0x2c343a),
    fog: new THREE.FogExp2(0x2c343a, 0.010),
    hemi: 0.85,
    key: 2.6,
    warm: 12,
    env: 0.6,
    exposure: 1.0,
  },
};

let moodName = 'ruins';
let mood = MOODS[moodName];
scene.background = mood.background;
scene.fog = mood.fog;

const camera = new THREE.PerspectiveCamera(34, window.innerWidth / window.innerHeight, 0.1, 160);
const HOME_POS = new THREE.Vector3(8.7, 2.14, 13.6);
const HOME_TARGET = new THREE.Vector3(0.4, 3.55, 0);
camera.position.copy(HOME_POS);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.copy(HOME_TARGET);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.maxPolarAngle = Math.PI * 0.56;
controls.minDistance = 4.5;
controls.maxDistance = 30;
controls.autoRotateSpeed = 0.5;

// Image-based light (flat-PBR look, zero textures)
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = mood.env;

// ---------------------------------------------------------------------------
// Lights — cool key from upper screen-left, warm firelight low screen-left
// ---------------------------------------------------------------------------
const hemi = new THREE.HemisphereLight(0x93b2ba, 0x272d2a, mood.hemi);
scene.add(hemi);

const key = new THREE.DirectionalLight(0xcfe4ea, mood.key);
key.position.set(-2.2, 9.5, 6.0);
key.target.position.set(0, 3, 0);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
key.shadow.camera.near = 2;
key.shadow.camera.far = 32;
key.shadow.camera.left = -10;
key.shadow.camera.right = 10;
key.shadow.camera.top = 12;
key.shadow.camera.bottom = -4;
key.shadow.bias = -0.0006;
scene.add(key, key.target);

const warm = new THREE.PointLight(0xff7a33, mood.warm, 26, 2);
warm.position.set(-1.4, 1.0, 5.4);
scene.add(warm);

const fill = new THREE.DirectionalLight(0x44545c, 0.55);
fill.position.set(6, 5, -8);
scene.add(fill);

// ---------------------------------------------------------------------------
// Ground + rubble (deterministic, flat colours only)
// ---------------------------------------------------------------------------
function mulberry32(seed) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(1337);

const groundGeo = new THREE.CircleGeometry(48, 72);
groundGeo.rotateX(-Math.PI / 2);
{
  const pos = groundGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    const h = Math.sin(x * 0.32 + 1.7) * Math.cos(z * 0.29 - 0.4) * 0.22
      + Math.sin(x * 1.31 - z * 0.87) * 0.075;
    pos.setY(i, h * Math.min(1, Math.max(0, (r - 3.5) / 6)));
  }
  groundGeo.computeVertexNormals();
}
const ground = new THREE.Mesh(
  groundGeo,
  new THREE.MeshStandardMaterial({ color: 0x3a4340, roughness: 0.96, metalness: 0.0 }),
);
ground.receiveShadow = true;
scene.add(ground);

const rockPalette = [0x39423e, 0x424b46, 0x2f3734, 0x4a534d, 0x333c38];
const rubble = new THREE.Group();
for (let i = 0; i < 130; i++) {
  const ang = rand() * Math.PI * 2;
  const rad = 2.3 + rand() * 15.5;
  const sx = 0.38 + rand() * 1.8;
  const sy = 0.20 + rand() * 0.72;
  const sz = 0.38 + rand() * 1.5;
  const rock = new THREE.Mesh(
    new THREE.DodecahedronGeometry(1, 0),
    new THREE.MeshStandardMaterial({
      color: rockPalette[Math.floor(rand() * rockPalette.length)],
      roughness: 0.92 + rand() * 0.06,
      metalness: 0.02,
    }),
  );
  rock.scale.set(sx, sy, sz);
  rock.position.set(Math.cos(ang) * rad, sy * 0.22, Math.sin(ang) * rad);
  rock.rotation.set(rand() * Math.PI, rand() * Math.PI, rand() * Math.PI);
  rock.castShadow = true;
  rock.receiveShadow = true;
  rubble.add(rock);
}
scene.add(rubble);

// Rubble slabs exactly under the model's two feet (rest heights 0.01 m and 0.39 m)
function slab(x, y, z, w, h, d, ry) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshStandardMaterial({ color: 0x404944, roughness: 0.94, metalness: 0.02 }),
  );
  mesh.position.set(x, y, z);
  mesh.rotation.y = ry;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);
}
slab(1.6, -0.105, 1.1, 2.1, 0.24, 1.7, 0.10);   // near (starboard) foot, stepping down
slab(0.05, 0.185, -1.15, 2.0, 0.42, 1.5, -0.14); // far (port) foot, up on rubble

// ---------------------------------------------------------------------------
// Falling ash / snow motes
// ---------------------------------------------------------------------------
const MOTES = 1500;
const motePos = new Float32Array(MOTES * 3);
const moteVel = new Float32Array(MOTES);
const motePhase = new Float32Array(MOTES);
for (let i = 0; i < MOTES; i++) {
  motePos[i * 3 + 0] = (rand() - 0.5) * 38;
  motePos[i * 3 + 1] = rand() * 15;
  motePos[i * 3 + 2] = (rand() - 0.5) * 38;
  moteVel[i] = 0.16 + rand() * 0.35;
  motePhase[i] = rand() * Math.PI * 2;
}
const moteGeo = new THREE.BufferGeometry();
moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
const motes = new THREE.Points(
  moteGeo,
  new THREE.PointsMaterial({
    color: 0xd8e6ea,
    size: 0.05,
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
  }),
);
scene.add(motes);

// ---------------------------------------------------------------------------
// Post: soft bloom on the emissive light strips (as in the artwork)
// ---------------------------------------------------------------------------
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.52, 0.62, 0.82,
);
composer.addPass(bloom);
composer.addPass(new OutputPass());

// ---------------------------------------------------------------------------
// Load the SolidArc-built mecha
// ---------------------------------------------------------------------------
const loader = new GLTFLoader();
loader.load(
  './cad/mecha_74.glb',
  (gltf) => {
    const mech = gltf.scene;
    mech.traverse((obj) => {
      if (!obj.isMesh) return;
      obj.castShadow = true;
      obj.receiveShadow = true;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (m.emissive && m.emissive.getHex() !== 0) {
          m.emissiveIntensity = 1.35; // push the glow strips into the bloom
        }
      }
    });
    scene.add(mech);

    // Second walker, same livery, half-eaten by fog at the right edge (as in the artwork)
    const escort = mech.clone(true);
    escort.position.set(0.75, 0, -12.1);
    escort.rotation.y = 0.18;
    scene.add(escort);

    // Stats for the HUD
    let tris = 0;
    const matNames = new Set();
    mech.traverse((obj) => {
      if (!obj.isMesh) return;
      const g = obj.geometry;
      tris += g.index ? g.index.count / 3 : g.attributes.position.count / 3;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) matNames.add(m.name);
    });
    document.getElementById('stats').textContent =
      `${Math.round(tris).toLocaleString()} triangles · ${matNames.size} flat-PBR materials · ` +
      `0 image textures · SolidArc Sketcher v1 · 141 bodies`;

    document.getElementById('loading').classList.add('hidden');
  },
  undefined,
  (err) => {
    console.error(err);
    document.getElementById('loading').innerHTML =
      '<p>failed to load cad/mecha_74.glb — run <b>python3 cad/build_mech.py</b> first</p>';
  },
);

// ---------------------------------------------------------------------------
// HUD wiring
// ---------------------------------------------------------------------------
const btnOrbit = document.getElementById('btn-orbit');
const btnWire = document.getElementById('btn-wire');
const btnMood = document.getElementById('btn-mood');
const btnReset = document.getElementById('btn-reset');
let wireframe = false;

function setOrbit(on) {
  controls.autoRotate = on;
  btnOrbit.classList.toggle('active', on);
}
function setWireframe(on) {
  wireframe = on;
  scene.traverse((obj) => {
    if (!obj.isMesh) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const m of mats) {
      if ('wireframe' in m) m.wireframe = on;
    }
  });
  btnWire.classList.toggle('active', on);
}
function setMood(name) {
  moodName = name;
  mood = MOODS[name];
  scene.background = mood.background;
  scene.fog = mood.fog;
  hemi.intensity = mood.hemi;
  key.intensity = mood.key;
  warm.intensity = mood.warm;
  scene.environmentIntensity = mood.env;
  renderer.toneMappingExposure = mood.exposure;
  btnMood.textContent = name === 'ruins' ? 'Studio Mood' : 'Ruins Mood';
  btnMood.classList.toggle('active', name === 'studio');
}
function resetCamera() {
  camera.position.copy(HOME_POS);
  controls.target.copy(HOME_TARGET);
  controls.update();
}

btnOrbit.addEventListener('click', () => setOrbit(!controls.autoRotate));
btnWire.addEventListener('click', () => setWireframe(!wireframe));
btnMood.addEventListener('click', () => setMood(moodName === 'ruins' ? 'studio' : 'ruins'));
btnReset.addEventListener('click', resetCamera);

window.addEventListener('keydown', (e) => {
  if (e.key === 'r' || e.key === 'R') resetCamera();
  if (e.key === 'w' || e.key === 'W') setWireframe(!wireframe);
  if (e.key === 'o' || e.key === 'O') setOrbit(!controls.autoRotate);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
});

// ---------------------------------------------------------------------------
// Frame loop
// ---------------------------------------------------------------------------
const clock = new THREE.Clock();
function tick() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;

  // ash drift
  const p = moteGeo.attributes.position;
  for (let i = 0; i < MOTES; i++) {
    let y = p.getY(i) - moteVel[i] * dt;
    if (y < -0.2) y = 14.5;
    p.setY(i, y);
    p.setX(i, p.getX(i) + Math.sin(t * 0.5 + motePhase[i]) * dt * 0.12);
  }
  p.needsUpdate = true;

  controls.update();
  composer.render();
  requestAnimationFrame(tick);
}
tick();
