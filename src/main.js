// ---------------------------------------------------------------------------
// main.js — app glue: world building, UI, render loop.
// ---------------------------------------------------------------------------

import { Renderer } from './renderer.js';
import { generateBridge, bucketMaterials } from './bridge.js';
import {
  buildTerrainMesh, buildTreeMesh, scatterTrees, treeInstancesBuffer,
  buildWaterQuad, treeMaterial, skyPalette,
} from './environment.js';
import { Traffic, trafficMaterial } from './traffic.js';
import { Sway } from './sway.js';
import { Camera } from './camera.js';
import { hashSeed } from './rng.js';

const $ = (id) => document.getElementById(id);

const state = {
  seed: 0,
  world: null,
  sway: null,
  camera: null,
  palette: null,
  sunElev: 26,
  running: false,
  frames: 0,
  fpsTime: 0,
  fps: 0,
  tris: 0,
};

function fatal(msg, detail) {
  const boot = $('boot');
  boot.style.display = 'flex';
  boot.innerHTML = `<div class="boot-card err">
    <h2>⚠ ${msg}</h2>
    <p>${detail || ''}</p>
  </div>`;
}

function readSeedFromHash() {
  const m = location.hash.match(/s=(\d+)/);
  if (m) return parseInt(m[1], 10) >>> 0;
  return (Math.random() * 0xffffffff) >>> 0;
}

function setHash(seed) {
  history.replaceState(null, '', `#s=${seed}`);
}

async function boot() {
  const canvas = $('view');
  const renderer = new Renderer();
  state.renderer = renderer;

  try {
    await renderer.init(canvas);
  } catch (e) {
    fatal('WebGPU unavailable', e.message + ' — the bridge needs WebGPU (Chrome/Edge 113+, Safari 26+).');
    return;
  }

  state.seed = readSeedFromHash();
  buildWorld(state.seed);
  wireUI();

  window.addEventListener('resize', () => {
    renderer.resize();
  });

  state.running = true;
  let last = performance.now();
  const loop = (now) => {
    requestAnimationFrame(loop);
    if (!state.running) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;

    const { sway, camera, palette, world } = state;
    sway.update(dt);
    world.traffic.update(dt, sway.time, sway.env, sway.shock);
    camera.update(dt);
    camera.setAspect(canvas.width / Math.max(1, canvas.height));

    renderer.frame(camera, sway, palette, state.world, state.world.bridge.cfg);

    // fps + error scope
    state.frames++;
    state.fpsTime += dt;
    state.errTime = (state.errTime || 0) + dt;
    if (state.fpsTime > 0.5) {
      state.fps = Math.round(state.frames / state.fpsTime);
      state.frames = 0; state.fpsTime = 0;
      updateStats();
    }
    if (state.errTime > 2.0) {
      state.errTime = 0;
      renderer.popErrors().then((err) => {
        if (err) {
          console.error('WebGPU validation:', err.message);
          fatal('WebGPU validation error', (err.message || '').slice(0, 400));
        }
      });
    }
  };
  requestAnimationFrame(loop);

  const bootEl = $('boot');
  bootEl.style.display = 'none';
}

function buildWorld(seed) {
  const renderer = state.renderer;

  // dispose previous world
  if (state.world) {
    for (const m of state.world.allMeshes) renderer.destroyMesh(m);
  }

  const bridge = generateBridge(seed);
  const cfg = bridge.cfg;
  const mats = bucketMaterials();

  const terrainMB = buildTerrainMesh(seed);
  const treeMB = buildTreeMesh();
  const trees = scatterTrees(seed, 520);
  const waterMB = buildWaterQuad(20000);

  const terrainMesh = renderer.uploadMesh('terrain', terrainMB, { albedo: [1, 1, 1], emissive: [0, 0, 0], roughness: 1, metallic: 0 });
  const waterMesh = renderer.uploadMesh('water', waterMB, { albedo: [1, 1, 1], emissive: [0, 0, 0], roughness: 0.1, metallic: 0 });
  const treeMesh = renderer.uploadMesh('trees', treeMB, treeMaterial, Math.max(1, trees.length));
  renderer.device.queue.writeBuffer(treeMesh.instanceBuf, 0, treeInstancesBuffer(trees));

  const bucketOrder = ['road', 'concrete', 'steel', 'cable', 'hanger', 'markings', 'dark', 'lightsWarm', 'lightsRed'];
  const bridgeBuckets = [];
  const allMeshes = [terrainMesh, waterMesh, treeMesh];
  for (const key of bucketOrder) {
    const mb = bridge.buckets[key];
    if (!mb || mb.indexCount === 0) continue;
    const mo = renderer.uploadMesh(key, mb, mats[key]);
    bridgeBuckets.push(mo);
    allMeshes.push(mo);
  }

  const traffic = new Traffic(seed, cfg, 240);
  for (const grp of traffic.byType) {
    grp.meshObj = renderer.uploadMesh('car_' + grp.key, grp.mesh, trafficMaterial, 240);
    allMeshes.push(grp.meshObj);
  }
  traffic.setDensity(state.density ?? 90);

  state.palette = skyPalette(state.sunElev);
  state.sway = new Sway(cfg);
  if (!state.camera) state.camera = new Camera(state.sway, cfg);
  else { state.camera.sway = state.sway; state.camera.cfg = cfg; }

  state.world = {
    bridge, cfg, terrainMesh, waterMesh, bridgeBuckets,
    trees: { ...treeMesh, count: trees.length, matBG: treeMesh.matBG },
    traffic, allMeshes,
  };

  state.tris = bridge.triangles + terrainMB.triangleCount + treeMB.triangleCount * trees.length;

  setHash(seed);
  updateStats();
}

function updateStats() {
  const el = $('stats');
  if (!el) return;
  const w = state.world;
  const cars = w ? w.traffic.cars.length : 0;
  el.innerHTML =
    `<span class="k">${state.fps || '--'} fps</span>` +
    `<span class="k">${(state.tris / 1000).toFixed(0)}k tris</span>` +
    `<span class="k">${cars} cars</span>` +
    `<span class="k">seed <b>${state.seed}</b></span>`;
}

function reseed(newSeed) {
  state.seed = newSeed >>> 0;
  buildWorld(state.seed);
}

function wireUI() {
  const { sway, camera } = state;

  $('btnShock').addEventListener('click', () => triggerShock());
  $('btnOrbit').addEventListener('click', (e) => {
    camera.autoOrbit = !camera.autoOrbit;
    e.target.classList.toggle('on', camera.autoOrbit);
  });
  $('btnSeed').addEventListener('click', () => reseed((Math.random() * 0xffffffff) >>> 0));
  $('btnUI').addEventListener('click', toggleUI);

  for (const b of document.querySelectorAll('[data-view]')) {
    b.addEventListener('click', () => camera.preset(b.dataset.view));
  }

  const density = $('sldDensity');
  state.density = +density.value;
  density.addEventListener('input', () => {
    state.density = +density.value;
    state.world.traffic.setDensity(state.density);
    $('valDensity').textContent = density.value;
  });

  const sun = $('sldSun');
  $('valSun').textContent = sun.value + '°';
  sun.addEventListener('input', () => {
    state.sunElev = +sun.value;
    state.palette = skyPalette(state.sunElev);
    $('valSun').textContent = sun.value + '°';
  });

  window.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT') return;
    const k = e.key.toLowerCase();
    if (k === ' ') { e.preventDefault(); triggerShock(); }
    else if (k === '1') camera.preset('overview');
    else if (k === '2') camera.preset('tower');
    else if (k === '3') camera.preset('water');
    else if (k === '4') camera.preset('side');
    else if (k === '5' || k === 'd') camera.preset('deck');
    else if (k === 'c') {
      camera.autoOrbit = !camera.autoOrbit;
      $('btnOrbit').classList.toggle('on', camera.autoOrbit);
    } else if (k === 'r') reseed((Math.random() * 0xffffffff) >>> 0);
    else if (k === 'h') toggleUI();
  });
}

function triggerShock() {
  state.sway.triggerShock(1);
  const b = $('btnShock');
  b.classList.add('firing');
  setTimeout(() => b.classList.remove('firing'), 900);
}

function toggleUI() {
  document.body.classList.toggle('ui-hidden');
}

window.addEventListener('error', (e) => {
  if (!state.running) fatal('Startup error', String(e.message));
});
window.addEventListener('unhandledrejection', (e) => {
  if (!state.running) fatal('Startup error', String(e.reason?.message || e.reason));
});

boot();