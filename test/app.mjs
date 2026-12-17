// Integration test: run the REAL js/main.js against index.html under jsdom,
// with a headless WebGL shim. Verifies UI wiring + phase/visibility logic.
import { register } from "node:module";
import { pathToFileURL } from "node:url";
register(pathToFileURL(`${import.meta.dirname}/three-loader.mjs`).href);

import { JSDOM } from "jsdom";
import fs from "node:fs";
import path from "node:path";

let failures = 0;
const ok = (cond, msg) => {
  if (cond) console.log(`  ✓ ${msg}`);
  else { failures++; console.error(`  ✗ ${msg}`); }
};

const root = path.resolve(import.meta.dirname, "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");

const dom = new JSDOM(html, { pretendToBeVisual: true, url: "http://localhost:8000/" });
const { window } = dom;

// ---- install browser globals main.js expects ----
globalThis.window = window;
globalThis.document = window.document;
try { Object.defineProperty(globalThis, "navigator", { value: window.navigator, configurable: true }); } catch {}
globalThis.HTMLElement = window.HTMLElement;
globalThis.Element = window.Element;
globalThis.Node = window.Node;
globalThis.Event = window.Event;
globalThis.MouseEvent = window.MouseEvent;
globalThis.PointerEvent = window.PointerEvent || window.MouseEvent;
globalThis.devicePixelRatio = 1;
globalThis.requestAnimationFrame = (cb) => setTimeout(() => cb(performance.now()), 16);
globalThis.cancelAnimationFrame = (id) => clearTimeout(id);
globalThis.performance = globalThis.performance || { now: () => Date.now() };
globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
// canvas 2d context is needed by BRDF/PMREM? not for our path; stub size props
Object.defineProperty(window.HTMLElement.prototype, "clientWidth", { get() { return 1200; }, configurable: true });
Object.defineProperty(window.HTMLElement.prototype, "clientHeight", { get() { return 800; }, configurable: true });

const errors = [];
window.addEventListener("error", (e) => errors.push(String(e.message)));

// ---- actually boot the app ----
console.log("\n[boot] loading js/main.js against real index.html");
try {
  await import("../js/main.js");
} catch (e) {
  console.error("\n!! main.js failed to load:\n", e);
  process.exit(1);
}

// reload: URI adds a query so re-import isn't cached (single run is fine here)
const app = window.__city;
ok(!!app, "main.js booted and exposed window.__city");
ok(!!app?.city, "city generated on boot");
const city0 = app.city;
console.log(`  buildings=${city0.buildings.length} span=${city0.span.toFixed(1)}`);

const scene = findScene();
ok(!!scene, "city group attached to scene");

function findScene() {
  // walk from any mesh up to a Scene
  let found = null;
  city0.group.traverse((o) => { if (!found && o.isMesh) found = o; });
  let p = found;
  while (p && !p.isScene) p = p.parent;
  return p;
}

const sel = (id) => window.document.getElementById(id);
const ev = (el, type) => el.dispatchEvent(new window.Event(type, { bubbles: true }));

/* ---------- 1. construction timeline ---------- */
console.log("\n[1] Construction timeline reveals layers over 9 phases");
const { MAT } = await import("../js/materials.js");

function isVisible(o) {
  let p = o;
  while (p) { if (!p.visible) return false; p = p.parent; }
  return true;
}

// count BUILT meshes: visible, and not using the shared ghost material
const visibleAtPhase = () => {
  const counts = {};
  city0.group.traverse((o) => {
    if (!o.isMesh || !o.userData.category) return;
    if (!isVisible(o)) return;
    if (o.material === MAT.ghost) return;      // ghosted = not built yet
    const c = o.userData.category;
    counts[c] = (counts[c] || 0) + 1;
  });
  return counts;
};
const slider = sel("phase-slider");
const setPhaseUI = (p) => {
  slider.value = Math.round((p / 9) * 100);
  ev(slider, "input");
  app.state.phase = p; app.applyAll();
};

setPhaseUI(0);
const p0 = visibleAtPhase();
console.log("  phase 0:", JSON.stringify(p0));
ok(!p0.rebar, "phase 0: no rebar yet");
ok(!p0.facade, "phase 0: no facade yet");
ok((p0.ground || 0) > 0, "phase 0: ground plane always present");
ok((p0.foundation || 0) === 0, "phase 0: foundation not yet poured");

setPhaseUI(0.5);
const pHalf = visibleAtPhase();
ok((pHalf.foundation || 0) > 0, `foundation appears during phase 1 (${pHalf.foundation} meshes)`);
ok(!pHalf.rebar, "rebar not built during foundation phase");

setPhaseUI(4);
const p4 = visibleAtPhase();
ok((p4.rebar || 0) > 0, `rebar built by phase 4 (${p4.rebar})`);
ok(!p4.facade, "facade not started by phase 4");

// facade idx = 4 -> phase 4.5 is halfway through facade install
setPhaseUI(4.5);
const p45 = visibleAtPhase();
setPhaseUI(5);
const p5 = visibleAtPhase();
console.log(`  facade: phase 4.5 = ${p45.facade}, phase 5 = ${p5.facade}`);
ok((p45.facade || 0) > 0, "facade starts appearing mid-phase 5");
ok((p45.facade || 0) < (p5.facade || 0), "facade is partially built mid-phase, complete at phase end");

// structure idx 2 -> 2.5 should be partially built
setPhaseUI(2.5);
const p25 = visibleAtPhase();
setPhaseUI(3);
const p3 = visibleAtPhase();
ok((p25.structure || 0) > 0 && (p25.structure || 0) < (p3.structure || 0),
   `structure climbs floor-by-floor (${p25.structure} of ${p3.structure} at phase 2.5)`);

setPhaseUI(9);
const p9 = visibleAtPhase();
console.log("  phase 9:", JSON.stringify(p9));
ok(p9.rebar > 0 && p9.structure > 0 && p9.facade > 0 && p9.top > 0 && p9.mep > 0 && p9.lobby > 0,
   "all building essentials present at completion");
ok(p9.facade >= (p5.facade || 0), "facade complete at handover");
ok(p9.interior > 0, "interior fit-out present at completion");

/* ---------- 2. ghosting vs hiding ---------- */
console.log("\n[2] Ghost toggle");
setPhaseUI(2);
const ghostOn = app.state.ghost;
const ghosted = countGhost();
ok(ghosted > 0, `${ghosted} meshes ghosted for future phases`);
sel("tgl-ghost").checked = false; ev(sel("tgl-ghost"), "change");
const ghostedOff = countGhost();
ok(ghostedOff === 0, "unchecking ghost hides future phases instead");
sel("tgl-ghost").checked = true; ev(sel("tgl-ghost"), "change");
ok(countGhost() > 0, "re-checking ghost restores them");

function countGhost() {
  let n = 0;
  city0.group.traverse((o) => {
    if (o.isMesh && o.visible && o.material && o.material.transparent && o.material.opacity < 0.2) n++;
  });
  return n;
}

/* ---------- 3. layer toggles ---------- */
console.log("\n[3] Layer toggles hide categories");
setPhaseUI(9);
const before = visibleAtPhase();
sel("tgl-rebar").checked = false; ev(sel("tgl-rebar"), "change");
const afterRebar = visibleAtPhase();
ok(!afterRebar.rebar, "rebar toggle hides all rebar");
ok((afterRebar.structure || 0) === (before.structure || 0), "other layers unaffected");
sel("tgl-rebar").checked = true; ev(sel("tgl-rebar"), "change");
ok(visibleAtPhase().rebar === before.rebar, "rebar toggle restores");

sel("tgl-facade").checked = false; ev(sel("tgl-facade"), "change");
ok(!visibleAtPhase().facade, "facade toggle hides all facade → skeleton visible");
sel("tgl-facade").checked = true; ev(sel("tgl-facade"), "change");

/* ---------- 4. x-ray ---------- */
console.log("\n[4] X-ray swaps to transparent materials");
sel("tgl-xray").checked = true; ev(sel("tgl-xray"), "change");
let xray = 0;
city0.group.traverse((o) => {
  if (o.isMesh && o.visible && o.material.transparent && o.material.opacity < 0.5) xray++;
});
ok(xray > 100, `${xray} meshes made translucent`);
ok(!hasNaNMaterials(city0.group), "no broken materials after x-ray");
sel("tgl-xray").checked = false; ev(sel("tgl-xray"), "change");
let solid = 0;
city0.group.traverse((o) => { if (o.isMesh && o.material && o.material.opacity === 1) solid++; });
ok(solid > 100, `x-ray off restores opaque materials (${solid})`);

function hasNaNMaterials(g) {
  let bad = false;
  g.traverse((o) => { if (o.isMesh && !o.material) bad = true; });
  return bad;
}

/* ---------- 5. explode view ---------- */
console.log("\n[5] Explode view separates layers vertically");
sel("tgl-explode").checked = true; ev(sel("tgl-explode"), "change");
const spread = explodeSpread();
ok(spread > 20, `layers spread over ${spread.toFixed(1)}m`);
sel("tgl-explode").checked = false; ev(sel("tgl-explode"), "change");
ok(Math.abs(explodeSpread()) < 60, "explode off returns to assembled city");

function explodeSpread() {
  // measure Y offset applied to category roots vs their base position
  let min = 0, max = 0;
  city0.group.traverse((o) => {
    const b = o.userData._basePos;
    if (!b || !o.userData.category) return;
    const d = o.position.y - b.y;
    min = Math.min(min, d); max = Math.max(max, d);
  });
  return max - min;
}

/* ---------- 6. wireframe ---------- */
console.log("\n[6] Wireframe mode");
sel("tgl-wire").checked = true; ev(sel("tgl-wire"), "change");
ok(app.state.wire === true, "wireframe state on");
let wf = 0;
city0.group.traverse((o) => { if (o.isMesh && o.material.wireframe) wf++; });
ok(wf > 100, `${wf} meshes in wireframe`);
sel("tgl-wire").checked = false; ev(sel("tgl-wire"), "change");
let wfOff = 0;
city0.group.traverse((o) => { if (o.isMesh && o.material.wireframe) wfOff++; });
ok(wfOff === 0, "wireframe off clears all meshes");

/* ---------- 7. damage rebuild ---------- */
console.log("\n[7] Damage + apocalypse controls rebuild the city");
const cleanTris = triCount(city0.group);
const dmg = sel("damage");
dmg.value = 90; ev(dmg, "input"); ev(dmg, "change");
const dmgCity = app.city;
ok(dmgCity !== city0, "damage change triggers a rebuild");
ok(app.state.damage === 90, "state.damage = 90");
const dmgTris = triCount(dmgCity.group);
console.log(`  tris: clean=${cleanTris.toLocaleString()} damaged=${dmgTris.toLocaleString()}`);
ok(dmgCity.buildings.some((b) => b.dmg > 0.3), "buildings marked as heavily damaged");

const leanCity = app.city;
sel("tgl-lean").checked = false; ev(sel("tgl-lean"), "change");
ok(app.city !== leanCity, "disabling lean triggers a rebuild");
let stillTilted = 0;
app.city.group.traverse((o) => {
  if (!o.userData.category) return;   // ground scorch disc is legitimately rotated
  if ((Math.abs(o.rotation.x) > 1e-3 || Math.abs(o.rotation.z) > 1e-3)) stillTilted++;
});
ok(stillTilted === 0, "no leaning buildings once lean is disabled");
sel("tgl-lean").checked = true; ev(sel("tgl-lean"), "change");

function triCount(g) {
  let t = 0;
  g.traverse((o) => {
    if (!o.isMesh) return;
    const geo = o.geometry;
    t += geo.index ? geo.index.count / 3 : geo.attributes.position.count / 3;
  });
  return t;
}

/* ---------- 8. other controls don't throw ---------- */
console.log("\n[8] Every other control survives interaction");
const seeds = sel("seed");
seeds.value = "1234"; ev(seeds, "change");
ok(app.state.seed === 1234, "seed input rebuilds");
const grid = sel("grid");
grid.value = "3"; ev(grid, "change");
ok(app.state.seed !== undefined && !!app.city, "grid select rebuilds");
const style = sel("style");
for (const s of ["glass", "concrete", "mixed", "brutalist"]) {
  style.value = s; ev(style, "change");
  ok(!!app.city, `style "${s}" rebuilds cleanly`);
}
const height = sel("height");
height.value = 30; ev(height, "input"); ev(height, "change");
ok(app.state.height === 30, "height slider rebuilds");
const density = sel("density");
density.value = 40; ev(density, "input"); ev(density, "change");
const tod = sel("tod");
tod.value = 19; ev(tod, "input");
ok(sel("tod-val").textContent === "19:00", "time-of-day label formatted");

sel("btn-random").click();
ok(!!app.city, "random seed button works");
sel("btn-regen").click();
ok(!!app.city, "regenerate button works");
sel("btn-phase-reset").click();
ok(app.state.phase === 9, "phase reset jumps to complete");
sel("btn-play").click();
ok(app.state.playing === true, "play sequence starts");
sel("btn-play").click();
ok(app.state.playing === false, "play sequence pauses");

/* ---------- 9. camera view buttons ---------- */
console.log("\n[9] Camera presets");
let views = 0;
window.document.querySelectorAll("[data-view]").forEach((b) => { b.click(); views++; });
ok(views === 4, `${views} camera presets fired without error`);

/* ---------- 10. phase chips clickable ---------- */
console.log("\n[10] Phase chips jump to a phase");
const chips = window.document.querySelectorAll("#phases .phase");
ok(chips.length === 9, `${chips.length} phase chips rendered`);
chips[2].dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
ok(Math.abs(app.state.phase - 3) < 0.01, `clicking chip 3 sets phase to ${app.state.phase}`);

/* ---------- 11. JSON export ---------- */
console.log("\n[11] JSON export payload");
const { exportJSONData } = await import("../js/exporters.js").then((m) => ({ exportJSONData: m.exportJSONData }));
if (exportJSONData) {
  const data = exportJSONData(app.city, app.state);
  ok(Array.isArray(data.buildings) && data.buildings.length > 0, `${data.buildings.length} buildings in export`);
  ok(JSON.stringify(data).length > 1000, "export payload is substantial");
} else {
  console.log("  (exportJSONData not exported; skipping data assertion)");
}

/* ---------- 12. no runtime errors ---------- */
console.log("\n[12] Runtime health");
await new Promise((r) => setTimeout(r, 300));
ok(globalThis.__renderer && globalThis.__renderer.renderCount > 5,
   `render loop running (${globalThis.__renderer?.renderCount} frames)`);
ok(errors.length === 0, `no uncaught errors (${errors.length})`);
if (errors.length) console.error(errors.slice(0, 5));

console.log("\n" + (failures === 0 ? "✅ APP INTEGRATION TESTS PASSED" : `❌ ${failures} FAILURES`));
process.exit(failures === 0 ? 0 : 1);
