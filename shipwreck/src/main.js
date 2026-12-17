import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { buildDesertScene } from './scenes/desert.js';
import { buildOceanScene } from './scenes/ocean.js';
import { setFlatShading, setWireframe } from './materials.js';

// ---------- renderer ----------
const container = document.getElementById('app');
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
container.appendChild(renderer.domElement);

const camera = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.1, 900);

// ---------- scenes ----------
console.time('build scenes');
const scenes = {
  desert: buildDesertScene(),
  ocean: buildOceanScene(),
};
console.timeEnd('build scenes');

// ---------- controls ----------
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.autoRotate = true;
controls.autoRotateSpeed = 0.45;
controls.minDistance = 10;
controls.maxDistance = 260;
controls.maxPolarAngle = Math.PI * 0.53;

// ---------- state ----------
const state = {
  scene: 'desert',
  autoRotate: true,
  flat: true,
  wire: false,
};

function applySettings() {
  const active = scenes[state.scene];
  setFlatShading(active.root, state.flat);
  setWireframe(active.root, state.wire);
  controls.autoRotate = state.autoRotate;
}

function activate(key) {
  state.scene = key;
  const s = scenes[key];
  camera.position.copy(s.camera.pos);
  controls.target.copy(s.camera.target);
  controls.update();
  applySettings();
  document.querySelectorAll('[data-scene]').forEach((b) => {
    b.classList.toggle('active', b.dataset.scene === key);
  });
}

// ---------- UI ----------
document.querySelectorAll('[data-scene]').forEach((b) => {
  b.addEventListener('click', () => activate(b.dataset.scene));
});

function bindToggle(id, key) {
  const el = document.getElementById(id);
  el.addEventListener('click', () => {
    state[key] = !state[key];
    el.classList.toggle('on', state[key]);
    applySettings();
  });
}
bindToggle('tgl-rotate', 'autoRotate');
bindToggle('tgl-flat', 'flat');
bindToggle('tgl-wire', 'wire');

// ---------- stats ----------
const statTris = document.getElementById('stat-tris');
const statDraws = document.getElementById('stat-draws');
const statFps = document.getElementById('stat-fps');
let fpsFrames = 0;
let fpsLast = performance.now();

function updateStats() {
  const info = renderer.info.render;
  statTris.textContent = info.triangles.toLocaleString();
  statDraws.textContent = info.calls.toLocaleString();
}

// ---------- export ----------
document.getElementById('btn-export').addEventListener('click', () => {
  const active = scenes[state.scene];
  const exporter = new GLTFExporter();
  exporter.parse(
    active.root,
    (result) => {
      const blob = new Blob([result], { type: 'application/octet-stream' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${state.scene}_shipwreck.glb`;
      a.click();
      URL.revokeObjectURL(url);
    },
    (err) => console.error('GLB export failed', err),
    { binary: true }
  );
});

// ---------- loop ----------
const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const t = clock.getElapsedTime();
  const active = scenes[state.scene];
  active.update?.(t);
  controls.update();
  renderer.render(active.scene, camera);

  fpsFrames++;
  const now = performance.now();
  if (now - fpsLast > 500) {
    statFps.textContent = Math.round((fpsFrames * 1000) / (now - fpsLast));
    fpsFrames = 0;
    fpsLast = now;
    updateStats();
  }
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

activate('desert');
animate();
