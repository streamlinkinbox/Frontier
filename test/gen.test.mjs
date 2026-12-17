// Headless generation test — runs the full city build without WebGL.
import { generateCity } from '../src/city/layout.js';
import { buildDecor, DECOR_MATS } from '../src/city/decor.js';
import { buildBuilding, setBuildingProgress } from '../src/build/building.js';
import { LAYERS } from '../src/core/palette.js';

let failures = 0;
const fail = (msg) => { failures++; console.error('  ✗ ' + msg); };

function checkGeo(name, g) {
  if (!g) return fail(`${name}: null geometry`);
  const pos = g.attributes.position;
  if (!pos || pos.count === 0) return fail(`${name}: empty position`);
  if (!g.attributes.aBirth || !g.attributes.aWindow) return fail(`${name}: missing birth attrs`);
  if (!g.index) fail(`${name}: not indexed (merge would break)`);
  const arr = pos.array;
  for (let i = 0; i < arr.length; i++) {
    if (!Number.isFinite(arr[i])) return fail(`${name}: NaN/Inf at ${i}`);
  }
}

for (const mode of ['finished', 'construction', 'apocalypse']) {
  for (const size of ['small', 'medium']) {
    console.log(`\n=== ${mode} / ${size} ===`);
    const t0 = Date.now();
    let city;
    try {
      city = generateCity('NEO-2077', size, mode, 0.7);
    } catch (e) { fail(`generateCity: ${e.stack}`); continue; }

    console.log(`  specs=${city.specs.length} blocks=${city.blocks.length} parks=${city.grounds.filter(g=>g.type==='park').length} cars=${city.cars.length} craters=${city.craters.length} rubbleLots=${city.rubbleLots.length}`);

    if (city.specs.length < 5) fail('too few buildings');

    // decor
    try {
      const decos = buildDecor(city);
      let total = 0;
      for (const d of decos) {
        checkGeo(`decor:${d.key}`, d.geometry);
        if (!DECOR_MATS[d.key]) fail(`decor material missing for ${d.key}`);
        total += d.geometry.attributes.position.count;
      }
      console.log(`  decor meshes=${decos.length} verts=${total}`);
      if (decos.length < 8) fail('too few decor meshes');
    } catch (e) { fail(`buildDecor: ${e.stack}`); }

    // buildings
    let meshCount = 0, vertCount = 0, tris = 0;
    const damageSeen = [];
    const t1 = Date.now();
    for (const spec of city.specs) {
      let g;
      try {
        g = buildBuilding(spec);
      } catch (e) { fail(`buildBuilding ${spec.name}: ${e.stack}`); continue; }
      if (!g.children.length) fail(`${spec.name}: no meshes`);
      if (!(spec.heightM > 3)) fail(`${spec.name}: bad height ${spec.heightM}`);
      if (spec.damage > 0) damageSeen.push(spec.damage);
      if (spec.maxFloor < 1 || spec.maxFloor > spec.floors) fail(`${spec.name}: maxFloor ${spec.maxFloor}/${spec.floors}`);

      const layers = new Set();
      for (const m of g.children) {
        meshCount++;
        checkGeo(`${spec.name}:${m.material.name}`, m.geometry);
        layers.add(m.material.name);
        vertCount += m.geometry.attributes.position.count;
        tris += (m.geometry.index ? m.geometry.index.count : 0) / 3;
        // ensure LAYERS def exists
        if (!LAYERS[m.material.name]) fail(`unknown layer ${m.material.name}`);
        // every mesh material must have birth injection
        if (!m.material.onBeforeCompile) fail(`${spec.name}:${m.material.name} missing birth shader`);
      }
      // core layers must exist on intact buildings
      if (spec.maxFloor === spec.floors) {
        for (const need of ['concrete', 'glass', 'metal', 'panel', 'rebar']) {
          if (!layers.has(need)) fail(`${spec.name}: missing layer ${need}`);
        }
        if (spec.floors >= 3 && !layers.has('pipe')) fail(`${spec.name}: missing pipe layer`);
      }
      // progress switching should not throw
      try { setBuildingProgress(g, 0); setBuildingProgress(g, 8.5); }
      catch (e) { fail(`setBuildingProgress ${spec.name}: ${e}`); }

      // dispose
      g.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); o.customDepthMaterial?.dispose(); });
    }
    const t2 = Date.now();
    console.log(`  buildings=${city.specs.length} meshes=${meshCount} verts=${vertCount} tris=${Math.round(tris)} build=${t2 - t1}ms total=${t2 - t0}ms`);
    if (mode === 'apocalypse' && size === 'medium') {
      if (damageSeen.length === 0) fail('apocalypse: no damaged buildings');
      else console.log(`  damaged=${damageSeen.length}/${city.specs.length} avgDmg=${(damageSeen.reduce((a, b) => a + b, 0) / damageSeen.length).toFixed(2)}`);
      const sheared = city.specs.filter((s) => s.sheared).length;
      console.log(`  sheared=${sheared}`);
      if (sheared === 0) fail('apocalypse: no sheared buildings');
    }
    if (mode !== 'apocalypse' && damageSeen.length) fail(`${mode}: should have no damage`);
    if (tris > 12_000_000) fail(`too heavy: ${Math.round(tris)} tris`);
  }
}

console.log(failures ? `\n${failures} FAILURES` : '\nALL CHECKS PASSED');
process.exit(failures ? 1 : 0);
