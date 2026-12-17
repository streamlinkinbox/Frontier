import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';

import { createMaterials, shared } from './core/materials.js';
import { buildDesertScene } from './env/desert.js';
import { buildUnderwaterScene } from './env/underwater.js';

const ui = {
  loader: document.getElementById('loader'),
  loaderStep: document.getElementById('loader-step'),
  loaderFill: document.getElementById('loader-fill'),
  presets: document.getElementById('presets'),
  statsTris: document.getElementById('stat-tris'),
  statsMeshes: document.getElementById('stat-meshes'),
  caption: document.getElementById('caption'),
  captionIndex: document.getElementById('caption-index'),
  captionTitle: document.getElementById('caption-title'),
  captionBody: document.getElementById('caption-body'),
  toast: document.getElementById('toast'),
};

const COPY = {
  desert: {
    index: '01',
    title: 'Desert Galleon',
    body: 'Forty-six metres of salt-bleached oak, snapped at the main mast and left to the dunes. Frames stand proud of the sand, the stern castle still holds its stern lights, and the bowsprit points at nothing in particular.',
  },
  underwater: {
    index: '02',
    title: 'Abyss Freighter',
    body: 'A 128 m bulk carrier broken in two on the abyssal plain. The bow section stands nose-down in the silt; the stern lies capsized with its propeller and rudder in the mud. Caustics crawl across 40 mm plate and weld seams.',
  },
};

const state = {
  envId: 'desert',
  envs: {},
  active: null,
  tween: null,
  post: true,
  atmosphere: true,
  wireframe: false,
};

let renderer, camera, controls, composer, renderPass, bloomPass, vignettePass, clock;
let materials;

// ------------------------------------------------------------------ helpers
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));
const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

function setStep(text, pct) {
  ui.loaderStep.textContent = text;
  ui.loaderFill.style.width = `${pct}%`;
}

let toastTimer;
function toast(msg) {
  ui.toast.textContent = msg;
  ui.toast.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ui.toast.classList.remove('is-visible'), 2600);
}

// ------------------------------------------------------------------- setup
function initRenderer() {
  const canvas = document.getElementById('viewport');
  renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: true,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  camera = new THREE.PerspectiveCamera(36, window.innerWidth / window.innerHeight, 0.25, 5000);

  controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.055;
  controls.minDistance = 6;
  controls.maxDistance = 320;
  controls.maxPolarAngle = Math.PI * 0.497;
  controls.rotateSpeed = 0.7;
  controls.zoomSpeed = 0.8;
  controls.panSpeed = 0.6;
  controls.screenSpacePanning = false;
  controls.addEventListener('start', () => { state.tween = null; });

  composer = new EffectComposer(renderer);
  renderPass = new RenderPass(new THREE.Scene(), camera);
  composer.addPass(renderPass);

  bloomPass = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight), 0.4, 0.75, 0.82
  );
  composer.addPass(bloomPass);

  vignettePass = new ShaderPass({
    uniforms: {
      tDiffuse: { value: null },
      uAmount: { value: 0.5 },
      uTime: { value: 0 },
      uGrain: { value: 0.05 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D tDiffuse;
      uniform float uAmount, uTime, uGrain;
      varying vec2 vUv;
      void main() {
        vec4 c = texture2D(tDiffuse, vUv);
        vec2 p = vUv - 0.5;
        float v = smoothstep(0.86, 0.18, length(p));
        c.rgb *= mix(1.0, v, uAmount);
        float g = fract(sin(dot(vUv * (1.0 + fract(uTime * 0.01)), vec2(12.9898, 78.233))) * 43758.5453);
        c.rgb += (g - 0.5) * uGrain * 0.02;
        gl_FragColor = c;
      }
    `,
  });
  composer.addPass(vignettePass);
  composer.addPass(new OutputPass());

  clock = new THREE.Clock();
}

// -------------------------------------------------------------------- build
async function boot() {
  initRenderer();
  setStep('compiling flat materials…', 8);
  await nextFrame();

  materials = createMaterials();

  setStep('lofting galleon stations…', 22);
  await nextFrame();
  state.envs.desert = buildDesertScene(materials);

  setStep('plating 128 m bulk carrier…', 62);
  await nextFrame();
  state.envs.underwater = buildUnderwaterScene(materials);

  setStep('scattering dunes and silt…', 86);
  await nextFrame();

  state.active = state.envs.desert;
  renderPass.scene = state.active.scene;

  buildPresetButtons();
  setEnv('desert', true);

  window.addEventListener('resize', onResize);
  wireUi();

  setStep('ready', 100);
  await nextFrame();
  ui.loader.classList.add('is-done');
  setTimeout(() => ui.caption.classList.add('is-visible'), 350);
  animate();
}

// ---------------------------------------------------------------- env logic
function setEnv(id, immediate = false) {
  const env = state.envs[id];
  if (!env) return;
  if (state.active && state.active.deactivate) state.active.deactivate();
  state.active = env;
  state.envId = id;
  if (env.activate) env.activate();

  renderPass.scene = env.scene;
  renderer.toneMappingExposure = env.exposure;
  bloomPass.strength = env.bloom;
  const copy = COPY[id];
  ui.captionIndex.textContent = copy.index;
  ui.captionTitle.textContent = copy.title;
  ui.captionBody.textContent = copy.body;

  document.querySelectorAll('.scene-tab').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.env === id);
  });

  buildPresetButtons();

  const preset = env.presets[0];
  if (immediate) {
    camera.position.fromArray(preset.position);
    controls.target.fromArray(preset.target);
    camera.fov = preset.fov;
    camera.updateProjectionMatrix();
    controls.update();
  } else {
    flyTo(preset);
  }
  applyViewToggles();
  updateStats();
  markPreset(0);
}

function flyTo(preset, dur = 1350) {
  state.tween = {
    t: 0,
    dur,
    fromPos: camera.position.clone(),
    toPos: new THREE.Vector3().fromArray(preset.position),
    fromTarget: controls.target.clone(),
    toTarget: new THREE.Vector3().fromArray(preset.target),
    fromFov: camera.fov,
    toFov: preset.fov,
  };
}

function updateTween(dt) {
  const tw = state.tween;
  if (!tw) return;
  tw.t += dt * 1000;
  const k = Math.min(1, tw.t / tw.dur);
  const e = easeInOut(k);
  camera.position.lerpVectors(tw.fromPos, tw.toPos, e);
  // arc the camera slightly upward mid-flight
  camera.position.y += Math.sin(k * Math.PI) * 2.5;
  controls.target.lerpVectors(tw.fromTarget, tw.toTarget, e);
  camera.fov = tw.fromFov + (tw.toFov - tw.fromFov) * e;
  camera.updateProjectionMatrix();
  if (k >= 1) state.tween = null;
}

// ---------------------------------------------------------------------- UI
function buildPresetButtons() {
  const env = state.active;
  ui.presets.innerHTML = '';
  env.presets.forEach((p, i) => {
    const b = document.createElement('button');
    b.className = 'preset';
    b.textContent = p.label;
    b.addEventListener('click', () => {
      flyTo(p);
      markPreset(i);
    });
    ui.presets.appendChild(b);
  });
}

function markPreset(index) {
  [...ui.presets.children].forEach((b, i) => b.classList.toggle('is-active', i === index));
}

function updateStats() {
  const env = state.active;
  let tris = 0;
  let meshes = 0;
  env.scene.traverse((o) => {
    if (!o.isMesh && !o.isPoints) return;
    meshes++;
    if (o.geometry?.attributes?.position) {
      const g = o.geometry;
      tris += (g.index ? g.index.count : g.attributes.position.count) / 3;
    }
  });
  ui.statsTris.textContent = Math.round(tris).toLocaleString('en-US');
  ui.statsMeshes.textContent = meshes.toString();
}

function applyViewToggles() {
  const env = state.active;
  env.scene.traverse((o) => {
    if (o.name === 'particles' || o.name === 'god-rays') o.visible = state.atmosphere;
    if (!o.material) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      if ('wireframe' in m) m.wireframe = state.wireframe;
    }
  });
  controls.enableRotate = document.getElementById('toggle-orbit').checked;
  controls.autoRotate = !controls.enableRotate;
  controls.autoRotateSpeed = 0.35;
}

function wireUi() {
  document.querySelectorAll('.scene-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.dataset.env !== state.envId) setEnv(btn.dataset.env);
    });
  });

  document.getElementById('toggle-post').addEventListener('change', (e) => {
    state.post = e.target.checked;
  });
  document.getElementById('toggle-dust').addEventListener('change', (e) => {
    state.atmosphere = e.target.checked;
    applyViewToggles();
  });
  document.getElementById('toggle-wire').addEventListener('change', (e) => {
    state.wireframe = e.target.checked;
    applyViewToggles();
  });
  document.getElementById('toggle-orbit').addEventListener('change', applyViewToggles);

  document.getElementById('export-glb').addEventListener('click', exportGlb);
  document.getElementById('capture').addEventListener('click', capture);

  window.addEventListener('keydown', (e) => {
    if (e.key >= '1' && e.key <= '6') {
      const idx = parseInt(e.key, 10) - 1;
      const p = state.active.presets[idx];
      if (p) { flyTo(p); markPreset(idx); }
    }
    if (e.key.toLowerCase() === 'd' && state.envId !== 'desert') setEnv('desert');
    if (e.key.toLowerCase() === 'u' && state.envId !== 'underwater') setEnv('underwater');
  });
}

// ------------------------------------------------------------------- export
function exportGlb() {
  const exporter = new GLTFExporter();
  toast('baking wreck to glTF…');
  // export a clean copy at the origin so it drops into an engine scene cleanly
  const clone = state.active.wreck.clone(true);
  clone.position.set(0, 0, 0);
  clone.rotation.set(0, 0, 0);
  clone.scale.set(1, 1, 1);
  exporter.parse(
    clone,
    (gltf) => {
      const blob = new Blob([gltf], { type: 'model/gltf-binary' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `wreck-${state.envId}.glb`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      toast(`exported wreck-${state.envId}.glb · metres, vertex colours`);
    },
    (err) => {
      console.error(err);
      toast('export failed — see console');
    },
    { binary: true, onlyVisible: true, truncateDrawRange: true }
  );
}

function capture() {
  renderFrame();
  const url = renderer.domElement.toDataURL('image/png');
  const a = document.createElement('a');
  a.href = url;
  a.download = `shipwreck-${state.envId}.png`;
  a.click();
  toast('frame captured');
}

// ------------------------------------------------------------------- loop
function onResize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  composer.setSize(w, h);
  bloomPass.setSize(w, h);
}

function renderFrame() {
  if (state.post) composer.render();
  else renderer.render(state.active.scene, camera);
}

function animate() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;

  shared.uTime.value = t;
  if (vignettePass) vignettePass.uniforms.uTime.value = t;

  state.active.update(t);
  updateTween(dt);
  controls.update();

  if (state.wireframe) {
    // keep wireframe cost sane at high hull density
    bloomPass.strength = 0.15;
  } else {
    bloomPass.strength = state.active.bloom;
  }

  renderFrame();
  requestAnimationFrame(animate);
}

boot().catch((err) => {
  console.error(err);
  ui.loaderStep.textContent = 'failed to start — check the console';
});
