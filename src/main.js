// ============================================================
// FRONTIER — main app: state, generation, modes, interaction
// ============================================================
import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { World } from './app/world.js';
import { setupUI, updateTimeline, updateInfoCard } from './app/ui.js';
import { generateCity } from './city/layout.js';
import { buildDecor, DECOR_MATS } from './city/decor.js';
import { buildBuilding, setBuildingProgress } from './build/building.js';
import { FADE_LAYERS, LAYERS } from './core/palette.js';

const canvas = document.getElementById('c');
const world = new World(canvas);

const state = {
  mode: 'finished',
  seed: 'NEO-2077',
  size: 'medium',
  progress: 0,
  playing: false,
  damage: 0.7,
  xray: false,
};

let city = null;
let buildings = [];
let selected = null;

const cityRoot = new THREE.Group();
cityRoot.name = 'city';
world.scene.add(cityRoot);

// selection highlight
const helper = new THREE.Box3Helper(new THREE.Box3(), 0x57c7ff);
helper.visible = false;
world.scene.add(helper);

// ------------------------------------------------------------
// generation
// ------------------------------------------------------------
function disposeCity() {
  for (const child of [...cityRoot.children]) {
    child.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      const mats = new Set();
      if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => mats.add(m));
      if (o.customDepthMaterial) mats.add(o.customDepthMaterial);
      for (const m of mats) m.dispose();
    });
    cityRoot.remove(child);
  }
  buildings = [];
  selected = null;
  helper.visible = false;
  document.getElementById('infoCard').classList.add('hidden');
}

function showLoading(on) {
  document.getElementById('loading').classList.toggle('hidden', !on);
}

function regenerate() {
  showLoading(true);
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      const t0 = performance.now();
      disposeCity();

      city = generateCity(state.seed, state.size, state.mode, state.damage);

      // static decor
      const decos = buildDecor(city);
      const noShadow = new Set(['asphalt', 'paint', 'pad', 'park', 'parking', 'plaza', 'sidewalk', 'stall', 'scorch', 'craterDark']);
      for (const { key, geometry } of decos) {
        const def = DECOR_MATS[key];
        if (!def) continue;
        const mat = new THREE.MeshStandardMaterial({
          color: def.color,
          roughness: def.roughness ?? 0.9,
          metalness: def.metalness ?? 0,
        });
        const mesh = new THREE.Mesh(geometry, mat);
        mesh.receiveShadow = true;
        mesh.castShadow = !noShadow.has(key);
        cityRoot.add(mesh);
      }

      // buildings
      for (const spec of city.specs) {
        const g = buildBuilding(spec);
        cityRoot.add(g);
        buildings.push(g);
      }

      world.frameCity(city.totalW, city.totalD);
      applyProgress();
      applyXray();
      world.setMode(state.mode);
      updateTimeline(state.mode === 'construction' ? state.progress : 8.5, state.mode);
      showLoading(false);
      console.log(
        `[frontier] ${buildings.length} buildings · ${city.blocks.length} blocks · ` +
        `${Math.round(performance.now() - t0)} ms`
      );
    })
  );
}

// ------------------------------------------------------------
// construction progress
// ------------------------------------------------------------
function baseProgress() {
  if (state.mode === 'construction') return state.progress;
  return 8.5; // finished & apocalypse are complete builds
}

function buildingProgress(spec) {
  return Math.max(0, Math.min(6, baseProgress() - (spec.delay || 0)));
}

function applyProgress() {
  const base = baseProgress();
  for (const g of buildings) {
    setBuildingProgress(g, base - (g.userData.spec.delay || 0));
  }
  updateTimeline(base, state.mode);
  if (selected) updateInfoCard(selected.userData.spec, buildingProgress(selected.userData.spec), state.mode);
}

function setProgress(p) {
  state.progress = Math.max(0, Math.min(8.5, p));
  document.getElementById('progress').value = state.progress;
  applyProgress();
}

// ------------------------------------------------------------
// x-ray (fade structure + force rebar / MEP visible)
// ------------------------------------------------------------
function applyXray() {
  const on = state.xray;
  for (const g of buildings) {
    const mats = g.userData.mats;
    g.userData.uniforms.force.value = on ? 1 : 0;
    for (const key of FADE_LAYERS) {
      const mat = mats[key];
      if (!mat) continue;
      const baseOpacity = LAYERS[key].opacity ?? 1;
      mat.transparent = on ? true : key === 'glass';
      mat.opacity = on ? (key === 'glass' ? 0.13 : 0.15) : baseOpacity;
      mat.depthWrite = on ? false : key === 'glass' ? false : true;
      mat.needsUpdate = true;
    }
  }
}

// ------------------------------------------------------------
// modes
// ------------------------------------------------------------
function setMode(m) {
  const prev = state.mode;
  if (prev === m) return;
  state.mode = m;
  world.setMode(m);

  document.getElementById('grpConstruction').style.display = m === 'construction' ? '' : 'none';
  document.getElementById('grpDamage').style.display = m === 'apocalypse' ? '' : 'none';

  if (m === 'construction') {
    if (prev === 'finished') setProgress(4.2); // jump into mid-construction
    applyProgress();
  }
  if ((m === 'apocalypse') !== (prev === 'apocalypse')) {
    regenerate(); // damage bake + fallout decor
  } else {
    applyProgress();
  }
  if (selected) updateInfoCard(selected.userData.spec, buildingProgress(selected.userData.spec), m);
}

// ------------------------------------------------------------
// selection / picking
// ------------------------------------------------------------
const ray = new THREE.Raycaster();
let downPos = null;

canvas.addEventListener('pointerdown', (e) => {
  downPos = [e.clientX, e.clientY];
});
canvas.addEventListener('pointerup', (e) => {
  if (!downPos) return;
  const moved = Math.hypot(e.clientX - downPos[0], e.clientY - downPos[1]);
  downPos = null;
  if (moved > 6) return;
  pick(e);
});

function pick(e) {
  const ndc = new THREE.Vector2(
    (e.clientX / window.innerWidth) * 2 - 1,
    -(e.clientY / window.innerHeight) * 2 + 1
  );
  ray.setFromCamera(ndc, world.camera);
  const hits = ray.intersectObjects(buildings, true);
  if (hits.length) {
    const spec = hits[0].object.userData.spec;
    if (spec) {
      selected = hits[0].object.parent;
      helper.box.copy(spec.bbox);
      helper.visible = true;
      updateInfoCard(spec, buildingProgress(spec), state.mode);
      return;
    }
  }
  clearSelection();
}

function clearSelection() {
  selected = null;
  helper.visible = false;
  document.getElementById('infoCard').classList.add('hidden');
}

// ------------------------------------------------------------
// actions from UI
// ------------------------------------------------------------
function togglePlay() {
  if (state.mode !== 'construction') {
    // jumping straight into the sequence
    document.querySelector('.modes button[data-mode="construction"]').click();
  }
  if (state.playing) { stopPlay(); return; }
  if (state.progress >= 8.45) setProgress(0);
  state.playing = true;
  document.getElementById('play').textContent = '⏸ Pause sequence';
}

function stopPlay() {
  state.playing = false;
  document.getElementById('play').textContent = '▶ Run sequence';
}

function exportGLB() {
  const btn = document.getElementById('export');
  btn.disabled = true;
  btn.textContent = '… exporting';
  const exporter = new GLTFExporter();
  exporter.parse(
    cityRoot,
    (buf) => {
      const blob = new Blob([buf], { type: 'model/gltf-binary' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `frontier-${state.seed}-${state.mode}.glb`;
      a.click();
      URL.revokeObjectURL(a.href);
      btn.disabled = false;
      btn.textContent = '⬇ Export city (.glb)';
    },
    (err) => {
      console.error(err);
      btn.disabled = false;
      btn.textContent = '⬇ Export city (.glb)';
    },
    { binary: true, onlyVisible: false }
  );
}

const app = {
  state,
  regenerate,
  setProgress,
  togglePlay,
  stopPlay,
  setMode,
  clearSelection,
  exportGLB,
  setSize(s) { state.size = s; regenerate(); },
  setDamage(d) { state.damage = d; if (state.mode === 'apocalypse') regenerate(); },
  setXray(on) { state.xray = on; applyXray(); },
  setAutoRotate(on) { world.controls.autoRotate = on; },
  setShadows(on) { world.setShadows(on); },
};
setupUI(app);

// ------------------------------------------------------------
// main loop
// ------------------------------------------------------------
let last = performance.now();
let fpsTime = 0;
let fpsFrames = 0;
const perfEl = document.getElementById('perf');

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  if (state.playing) {
    state.progress = Math.min(8.5, state.progress + dt * 0.62);
    document.getElementById('progress').value = state.progress;
    applyProgress();
    if (state.progress >= 8.5) stopPlay();
  }

  world.update(dt);
  world.renderer.render(world.scene, world.camera);

  fpsFrames++;
  fpsTime += dt;
  if (fpsTime >= 0.5) {
    perfEl.textContent = `${Math.round(fpsFrames / fpsTime)} fps · ${buildings.length} bldgs`;
    fpsFrames = 0;
    fpsTime = 0;
  }
}

// boot
regenerate();
requestAnimationFrame(animate);
