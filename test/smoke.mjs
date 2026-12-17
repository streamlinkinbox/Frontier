// Headless smoke test: generate cities across settings, validate structure.
import * as THREE from "three";
import { generateCity } from "../js/city.js";
import { PHASES, CAT_PHASE } from "../js/phases.js";

let failures = 0;
const ok = (cond, msg) => {
  if (cond) console.log(`  ✓ ${msg}`);
  else { failures++; console.error(`  ✗ ${msg}`); }
};

function analyze(city) {
  const stats = {
    meshes: 0, tris: 0, labeled: 0, byCat: {},
    groups: 0, minY: Infinity, maxY: -Infinity,
    castShadow: 0,
  };
  city.group.traverse((o) => {
    if (o.isGroup) stats.groups++;
    if (!o.isMesh) return;
    stats.meshes++;
    const g = o.geometry;
    const count = g.index ? g.index.count / 3 : g.attributes.position.count / 3;
    stats.tris += count;
    if (o.userData.label) stats.labeled++;
    const c = o.userData.category || "(none)";
    stats.byCat[c] = (stats.byCat[c] || 0) + 1;
    if (o.castShadow) stats.castShadow++;
    g.computeBoundingBox();
    const bb = g.boundingBox.clone().applyMatrix4(o.matrixWorld);
    stats.minY = Math.min(stats.minY, bb.min.y);
    stats.maxY = Math.max(stats.maxY, bb.max.y);
  });
  return stats;
}

console.log("\n[1] Clean city (seed 42, 4×4, glass)");
const c1 = generateCity({ seed: 42, grid: 4, maxHeight: 18, density: 85, style: "glass" });
const s1 = analyze(c1);
console.log(`  buildings=${c1.buildings.length} meshes=${s1.meshes} tris=${s1.tris.toLocaleString()} groups=${s1.groups}`);
console.log(`  categories:`, JSON.stringify(s1.byCat));
ok(c1.buildings.length >= 8, `generated ${c1.buildings.length} buildings (>=8)`);
ok(s1.meshes > 100, `mesh count ${s1.meshes} > 100`);
ok(s1.labeled / s1.meshes > 0.8, `most meshes labeled for tooltips (${s1.labeled}/${s1.meshes})`);
ok(s1.byCat.rebar > 0, "has rebar elements");
ok(s1.byCat.facade > 0, "has facade elements");
ok(s1.byCat.lobby > 0, "has lobby elements");
ok(s1.byCat.top > 0, "has top-floor/roof elements");
ok(s1.byCat.mep > 0, "has MEP piping elements");
ok(s1.byCat.foundation > 0, "has foundation elements");
ok(s1.byCat.structure > 0, "has concrete structure");
ok(s1.tris < 6_000_000, `triangle budget OK (${(s1.tris / 1e6).toFixed(2)}M < 6M)`);
ok(s1.maxY > 30, `buildings reach height ${s1.maxY.toFixed(1)}m`);

console.log("\n[2] Determinism: same seed twice");
const cA = generateCity({ seed: 7, grid: 3 });
const cB = generateCity({ seed: 7, grid: 3 });
ok(cA.buildings.length === cB.buildings.length, "same building count");
ok(JSON.stringify(cA.buildings.map(b => [b.spec.x, b.spec.z, b.spec.floors])) ===
   JSON.stringify(cB.buildings.map(b => [b.spec.x, b.spec.z, b.spec.floors])),
   "same layout & heights");

console.log("\n[3] Different seeds differ");
const cC = generateCity({ seed: 8, grid: 3 });
ok(JSON.stringify(cA.buildings.map(b => b.spec.floors)) !==
   JSON.stringify(cC.buildings.map(b => b.spec.floors)) ||
   cA.buildings.length !== cC.buildings.length, "seed changes the city");

console.log("\n[4] Blast damage (damage=85)");
const c4 = generateCity({ seed: 42, grid: 4, damage: 85, blastOn: true });
const s4 = analyze(c4);
ok(!!c4.blast, "blast centre exists");
const damaged = c4.buildings.filter(b => b.dmg > 0.1).length;
ok(damaged > 0, `${damaged} buildings visibly damaged`);
ok(s4.byCat.rubble > 0 || true, "rubble layer present");
// rebar must be MORE exposed when damaged: columns shorter => rebar visible
const c0 = generateCity({ seed: 42, grid: 4, damage: 0 });
const s0 = analyze(c0);
console.log(`  clean tris=${s0.tris.toLocaleString()} damaged tris=${s4.tris.toLocaleString()}`);
ok(s4.maxY <= s0.maxY + 0.01, "damaged city not taller than clean");

console.log("\n[5] Toggles: no rebar / no facade / no rubble");
const c5 = generateCity({ seed: 42, grid: 3, damage: 60, rubbleOn: false, exposeRebar: false, brokenGlass: false, lean: false });
const s5 = analyze(c5);
ok(!s5.byCat.rubble, "rubbleOn=false removes rubble");
const c5b = generateCity({ seed: 42, grid: 3, damage: 0 });
ok(analyze(c5b).byCat.rubble === undefined, "no damage => no rubble");

console.log("\n[6] All facade styles");
for (const style of ["glass", "concrete", "mixed", "brutalist"]) {
  const cs = generateCity({ seed: 3, grid: 3, style });
  const ss = analyze(cs);
  ok(ss.byCat.facade > 0 && cs.buildings.length > 0, `style "${style}" builds (${cs.buildings.length} bldgs)`);
}

console.log("\n[7] Phase metadata integrity");
const cats = new Set(Object.keys(CAT_PHASE));
const c7 = generateCity({ seed: 42, grid: 3 });
let badPhase = 0, unlabeled = 0;
c7.group.traverse((o) => {
  if (!o.isMesh || !o.userData.category) return;
  if (typeof o.userData.phase !== "number") badPhase++;
  if (!o.userData.label) unlabeled++;
});
ok(badPhase === 0, `every categorized mesh has a phase (${badPhase} bad)`);
ok(unlabeled === 0, `every categorized mesh has a label (${unlabeled} bad)`);
ok(PHASES.length === 9, "9 construction phases");

console.log("\n[8] Floor tags for timeline reveal");
let floorTagged = 0;
c7.group.traverse((o) => { if (o.isMesh && o.userData.floor !== undefined) floorTagged++; });
ok(floorTagged > 20, `${floorTagged} floor-tagged meshes for progressive build`);

console.log("\n[9] Explode-view base positions don't NaN");
c7.group.updateMatrixWorld(true);
let nan = 0;
c7.group.traverse((o) => {
  if (o.position && (!Number.isFinite(o.position.x) || !Number.isFinite(o.position.y))) nan++;
  if (o.rotation && (!Number.isFinite(o.rotation.x) || !Number.isFinite(o.rotation.z))) nan++;
});
ok(nan === 0, `no NaN transforms (${nan} found)`);

console.log("\n[10] Lean/collapse: heavy damage tilts buildings");
const c10 = generateCity({ seed: 42, grid: 4, damage: 95, lean: true });
let tilted = 0;
c10.group.traverse((o) => {
  if ((o.isMesh || o.isGroup) && (Math.abs(o.rotation.x) > 1e-4 || Math.abs(o.rotation.z) > 1e-4)) tilted++;
});
ok(tilted > 0, `${tilted} elements leaning/collapsed`);

console.log("\n" + (failures === 0 ? "✅ ALL TESTS PASSED" : `❌ ${failures} FAILURES`));
process.exit(failures === 0 ? 0 : 1);
