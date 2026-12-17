import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { generateCity } from "./city.js";
import { PHASES, CAT_PHASE, sliderToPhase } from "./phases.js";
import { MAT } from "./materials.js";
import { exportGLB, exportJSON } from "./exporters.js";

/* ============ scene ============ */
const canvas = document.getElementById("scene");
const viewport = document.getElementById("viewport");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b0e13);
scene.fog = new THREE.Fog(0x0b0e13, 240, 700);

const camera = new THREE.PerspectiveCamera(52, 1, 0.5, 3000);
camera.position.set(150, 110, 170);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.maxPolarAngle = Math.PI / 2 - 0.02;
controls.minDistance = 8;
controls.maxDistance = 1100;
controls.target.set(0, 14, 0);

/* ============ lights ============ */
const hemi = new THREE.HemisphereLight(0xbcd4ff, 0x30301f, 0.75);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff2dd, 2.4);
sun.position.set(90, 150, 60);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.near = 10;
sun.shadow.camera.far = 600;
const S = 300;
sun.shadow.camera.left = -S; sun.shadow.camera.right = S;
sun.shadow.camera.top = S; sun.shadow.camera.bottom = -S;
sun.shadow.bias = -0.0004;
scene.add(sun);
const fill = new THREE.DirectionalLight(0x86a8ff, 0.3);
fill.position.set(-100, 60, -80);
scene.add(fill);

/* ============ environment ============ */
// Curtain-wall glass and pipes are PBR materials: without an environment to
// reflect they render flat and dead. Build a tiny gradient sky, pre-filter it
// into a PMREM cubemap and use it as the scene environment.
(function setupEnvironment() {
  try {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = new THREE.Scene();
    const geo = new THREE.SphereGeometry(60, 20, 14);
    const pos = geo.attributes.position;
    const cols = [];
    const cLow = new THREE.Color(0x1b2530);
    const cMid = new THREE.Color(0x8fb6d8);
    const cHigh = new THREE.Color(0xeef4fa);
    for (let i = 0; i < pos.count; i++) {
      const t = THREE.MathUtils.clamp(pos.getY(i) / 60 * 0.5 + 0.5, 0, 1);
      const c = t > 0.5
        ? cMid.clone().lerp(cHigh, (t - 0.5) * 2)
        : cLow.clone().lerp(cMid, t * 2);
      cols.push(c.r, c.g, c.b);
    }
    geo.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3));
    envScene.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
    scene.environment = pmrem.fromScene(envScene, 0.02).texture;
    pmrem.dispose();
    geo.dispose();
  } catch (e) {
    console.warn("environment map unavailable:", e && e.message);
  }
})();

/* ============ state ============ */
const state = {
  seed: 42, grid: 4, height: 18, density: 85, style: "glass",
  damage: 0, blastOn: true,
  exposeRebar: true, rubbleOn: true, brokenGlass: true, lean: true,
  phase: PHASES.length,          // 0..9, 9 = complete
  playing: false, speed: 3, ghost: true,
  xray: false, explode: false, wire: false, tod: 14,
  toggles: { foundation: true, rebar: true, structure: true, facade: true,
             mep: true, lobby: true, top: true, interior: true },
};

// phase index per element category (ground always visible from the start)
const PHASE_OF_CAT = { ...CAT_PHASE, ground: -1 };
const XRAY_CATS = new Set(["structure", "core", "foundation", "facade", "lobby", "interior", "top"]);
const EXPLODE_ORDER = { foundation: -14, rebar: -6, structure: 0, core: 0, mep: 3,
                        interior: 5, lobby: 8, facade: 16, top: 26, rubble: 0, ground: -24 };

let city = null;   // { group, buildings, blast, span, grid }
let allMats = new Set();

/* ============ build / rebuild ============ */
function rebuild(reframe = false) {
  if (city) { scene.remove(city.group); disposeGroup(city.group); }
  allMats = new Set();
  city = generateCity({
    seed: state.seed, grid: state.grid, maxHeight: state.height,
    density: state.density, style: state.style,
    damage: state.damage, blastOn: state.blastOn,
    exposeRebar: state.exposeRebar, brokenGlass: state.brokenGlass,
    rubbleOn: state.rubbleOn, lean: state.lean,
  });
  scene.add(city.group);
  applyAll();
  if (reframe) {
    const r = city.span * 0.75;
    camera.position.set(r, r * 0.8, r * 1.05);
    controls.target.set(0, state.height * 1.2, 0);
  }
  updateHUD();
}

function disposeGroup(g) {
  g.traverse((o) => { if (o.isMesh) o.geometry?.dispose?.(); });
}

/* ============ visibility / materials per element ============ */
function computeMode(obj, cat, ph) {
  if (state.toggles[cat] === false) return "hidden";
  const idx = PHASE_OF_CAT[cat] ?? 0;
  if (idx < 0 || ph >= idx + 1) return "built";
  if (ph <= idx) return state.ghost ? "ghost" : "hidden";
  // phase in progress: floor-by-floor reveal for tagged elements
  const f = obj.userData.floor, total = obj.userData.maxFloor;
  if (f !== undefined && total !== undefined) {
    const done = Math.ceil((ph - idx) * total + 0.0001);
    return f < done ? "built" : (state.ghost ? "ghost" : "hidden");
  }
  return "built"; // untimed parts appear when their phase starts
}

function setMat(obj, mode, cat) {
  const base = obj.userData._origMat || (obj.userData._origMat = obj.material);
  let want = base;
  if (mode === "ghost") want = MAT.ghost;
  else if (mode === "built" && state.xray && XRAY_CATS.has(cat)) {
    if (!obj.userData._xrayMat) {
      const m = base.clone();
      m.transparent = true;
      m.opacity = cat === "facade" ? 0.10 : 0.18;
      m.depthWrite = false;
      m.side = THREE.DoubleSide;
      obj.userData._xrayMat = m;
    }
    want = obj.userData._xrayMat;
  }
  if (obj.material !== want) obj.material = want;
  allMats.add(want);
  allMats.add(base);
}

function applyExplode(obj, cat) {
  if (!obj.userData._basePos) obj.userData._basePos = obj.position.clone();
  const base = obj.userData._basePos;
  if (state.explode) {
    obj.position.set(base.x, base.y + (EXPLODE_ORDER[cat] ?? 0), base.z);
  } else if (!obj.position.equals(base)) {
    obj.position.copy(base);
  }
}

function applyNode(obj, parentMode, parentCat) {
  const cat = obj.userData.category;
  let mode = parentMode;

  if (cat) {
    // children of a same-category group with no floor tag inherit the group's
    // build state (e.g. glass inside a not-yet-built facade floor)
    const inherit = cat === parentCat && obj.userData.floor === undefined && parentMode;
    mode = inherit ? parentMode : computeMode(obj, cat, state.phase);
  }

  if (mode) {
    obj.visible = mode !== "hidden";
    if (obj.isMesh) setMat(obj, mode, cat || parentCat);
    // only the top-most node of a category moves; children inherit the transform
    if (cat && cat !== parentCat) applyExplode(obj, cat);
  }

  for (const child of obj.children) applyNode(child, mode, cat || parentCat);
}

function applyAll() {
  if (!city) return;
  allMats = new Set();
  applyNode(city.group, null, null);
  for (const m of allMats) if ("wireframe" in m) m.wireframe = state.wire;
}

/* ============ phase timeline ============ */
function setPhase(p) {
  state.phase = p;
  document.getElementById("phase-slider").value = Math.round((p / PHASES.length) * 100);
  renderPhases();
  applyAll();
  updateHUD();
}

let lastRenderedPhase = -1;
function renderPhases(force = false) {
  const key = Math.floor(state.phase * 100);
  if (!force && key === lastRenderedPhase) return;
  lastRenderedPhase = key;
  const el = document.getElementById("phases");
  const ph = state.phase;
  el.innerHTML = PHASES.map((p, i) => {
    const cls = ph >= i + 1 ? "done" : ph > i ? "active" : "";
    return `<div class="phase ${cls}" data-i="${i}"><b>${i + 1}. ${p.short}</b><span>${p.name}</span></div>`;
  }).join("");
  const idx = Math.min(PHASES.length - 1, Math.floor(ph));
  document.getElementById("phase-desc").textContent =
    ph >= PHASES.length ? PHASES[PHASES.length - 1].desc : PHASES[idx].desc;
}

document.getElementById("phases").addEventListener("click", (e) => {
  const t = e.target.closest(".phase");
  if (t) setPhase(parseInt(t.dataset.i) + 1);
});
document.getElementById("phase-slider").addEventListener("input", (e) => {
  state.phase = sliderToPhase(parseFloat(e.target.value));
  renderPhases(); applyAll(); updateHUD();
});
document.getElementById("btn-phase-reset").addEventListener("click", () => {
  state.playing = false;
  document.getElementById("btn-play").textContent = "▶ Play sequence";
  setPhase(PHASES.length);
});
document.getElementById("btn-play").addEventListener("click", () => {
  state.playing = !state.playing;
  if (state.playing && state.phase >= PHASES.length) setPhase(0);
  document.getElementById("btn-play").textContent = state.playing ? "⏸ Pause" : "▶ Play sequence";
});

/* ============ HUD ============ */
function updateHUD() {
  const n = city ? city.buildings.length : 0;
  const floors = city ? city.buildings.reduce((s, b) => s + b.spec.floors, 0) : 0;
  document.getElementById("hud-stats").textContent =
    `${n} buildings · ${floors} floors · seed ${state.seed}`;
  document.getElementById("hud-phase").textContent =
    `Phase: ${state.phase >= PHASES.length ? "Complete" : PHASES[Math.floor(state.phase)].name}`;
  document.getElementById("hud-damage").textContent = `Damage: ${state.damage}%`;
}

/* ============ UI wiring ============ */
const $ = (id) => document.getElementById(id);
function bindRange(id, key, fmt, onchange) {
  $(id).addEventListener("input", (e) => {
    state[key] = parseFloat(e.target.value);
    $(id + "-val").textContent = fmt(state[key]);
    if (onchange) onchange();
  });
}
bindRange("height", "height", (v) => v);
$("height").addEventListener("change", () => rebuild(true));
bindRange("density", "density", (v) => v + "%");
$("density").addEventListener("change", () => rebuild(true));
bindRange("damage", "damage", (v) => v + "%", updateHUD);
$("damage").addEventListener("change", () => rebuild(false));
bindRange("speed", "speed", (v) => v + "×");
bindRange("tod", "tod", (v) => `${String(Math.floor(v)).padStart(2, "0")}:${v % 1 ? "30" : "00"}`, setSun);

$("seed").addEventListener("change", (e) => { state.seed = parseInt(e.target.value) || 0; rebuild(true); });
$("grid").addEventListener("change", (e) => { state.grid = parseInt(e.target.value); rebuild(true); });
$("style").addEventListener("change", (e) => { state.style = e.target.value; rebuild(true); });

for (const cat of ["foundation", "rebar", "structure", "facade", "mep", "lobby", "top", "interior"]) {
  $("tgl-" + cat).addEventListener("change", (e) => { state.toggles[cat] = e.target.checked; applyAll(); });
}
$("tgl-xray").addEventListener("change", (e) => { state.xray = e.target.checked; applyAll(); });
$("tgl-explode").addEventListener("change", (e) => { state.explode = e.target.checked; applyAll(); });
$("tgl-wire").addEventListener("change", (e) => { state.wire = e.target.checked; applyAll(); });
$("tgl-ghost").addEventListener("change", (e) => { state.ghost = e.target.checked; applyAll(); });
$("tgl-blast").addEventListener("change", (e) => { state.blastOn = e.target.checked; rebuild(false); });

for (const [id, key] of [["tgl-exposed", "exposeRebar"], ["tgl-rubble", "rubbleOn"],
                         ["tgl-broken", "brokenGlass"], ["tgl-lean", "lean"]]) {
  $(id).addEventListener("change", (e) => { state[key] = e.target.checked; rebuild(false); });
}

$("btn-regen").addEventListener("click", () => rebuild(true));
$("btn-random").addEventListener("click", () => {
  state.seed = Math.floor(Math.random() * 100000);
  $("seed").value = state.seed;
  rebuild(true);
});
$("btn-export-json").addEventListener("click", () => exportJSON(city, state));
$("btn-export-glb").addEventListener("click", async () => {
  const btn = $("btn-export-glb");
  btn.textContent = "… exporting";
  try {
    await exportGLB(city, state);
    btn.textContent = "↓ Export .GLB";
  } catch (err) {
    console.error(err);
    btn.textContent = "Export failed";
    setTimeout(() => (btn.textContent = "↓ Export .GLB"), 2000);
  }
});

/* camera views */
document.querySelectorAll("[data-view]").forEach((b) => {
  b.addEventListener("click", () => {
    const v = b.dataset.view;
    const r = city ? city.span * 0.7 : 130;
    if (v === "orbit") { camera.position.set(r, r * 0.8, r * 1.05); controls.target.set(0, state.height * 0.7, 0); }
    if (v === "top") { camera.position.set(0.01, r * 1.9, 0.01); controls.target.set(0, 0, 0); }
    if (v === "street") { camera.position.set(r * 0.45, 6, r * 0.55); controls.target.set(0, 8, 0); }
    if (v === "blast") {
      if (city?.blast) {
        camera.position.set(city.blast.x + 50, 32, city.blast.z + 60);
        controls.target.set(city.blast.x, 4, city.blast.z);
      } else {
        camera.position.set(r * 0.4, 26, r * 0.5); controls.target.set(0, 6, 0);
      }
    }
  });
});

/* time of day */
function setSun() {
  const t = state.tod;
  const ang = ((t - 6) / 12) * Math.PI;      // 6:00 -> 18:00 arc
  const elev = Math.sin(ang);
  sun.position.set(Math.cos(ang) * 170, Math.max(10, elev * 180), 70);
  const day = THREE.MathUtils.clamp(elev * 1.6 + 0.25, 0.07, 1);
  sun.intensity = 0.4 + day * 2.3;
  hemi.intensity = 0.25 + day * 0.6;
  const sky = new THREE.Color().setHSL(0.6, 0.5, 0.045 + day * 0.35);
  if (elev < 0.35) sky.lerp(new THREE.Color(0xff9a4d), (0.35 - elev) * 0.8);
  scene.background.copy(sky);
  scene.fog.color.copy(sky);
}

/* ============ hover tooltip ============ */
const ray = new THREE.Raycaster();
const mouse = new THREE.Vector2(2, 2);   // offscreen until first move
const tooltip = $("tooltip");
let pointerDirty = false;
canvas.addEventListener("pointermove", (e) => {
  const rect = canvas.getBoundingClientRect();
  mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  tooltip.style.left = e.clientX - rect.left + 16 + "px";
  tooltip.style.top = e.clientY - rect.top + 16 + "px";
  pointerDirty = true;
});
canvas.addEventListener("pointerleave", () => { pointerDirty = false; tooltip.hidden = true; });

function doHover() {
  if (!pointerDirty || !city) return;
  pointerDirty = false;
  ray.setFromCamera(mouse, camera);
  const hits = ray.intersectObjects(city.group.children, true);
  const hit = hits.find((h) => h.object.visible && h.object.userData?.label);
  if (hit) {
    const u = hit.object.userData;
    tooltip.hidden = false;
    tooltip.innerHTML = `<b>${u.label}</b><br>${categoryName(u.category)} · Phase ${(u.phase ?? 0) + 1}`;
  } else {
    tooltip.hidden = true;
  }
}
function categoryName(c) {
  return { foundation: "Foundation", rebar: "Rebar", structure: "Concrete structure",
    core: "Core", facade: "Facade", mep: "MEP piping", lobby: "Lobby",
    interior: "Interior", top: "Roof / top floor", rubble: "Debris",
    ground: "Ground" }[c] || c || "";
}

/* ============ animation loop ============ */
const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.1);
  if (state.playing) {
    state.phase = Math.min(PHASES.length, state.phase + state.speed * 0.55 * dt);
    renderPhases();
    applyAll();
    if (state.phase >= PHASES.length) {
      state.playing = false;
      $("btn-play").textContent = "▶ Play sequence";
      updateHUD();
    }
  }
  controls.update();
  doHover();
  renderer.render(scene, camera);
}

/* ============ resize ============ */
function resize() {
  const w = viewport.clientWidth, h = viewport.clientHeight;
  if (!w || !h) return;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(viewport);

/* ============ boot ============ */
setSun();
rebuild(true);
renderPhases(true);
resize();
animate();

window.__city = { state, rebuild, applyAll, get city() { return city; } };
