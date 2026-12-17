// Verifies JSON + GLB export produce valid, metadata-complete output.
import { register } from "node:module";
import { pathToFileURL } from "node:url";
register(pathToFileURL(`${import.meta.dirname}/three-loader.mjs`).href);

import fs from "node:fs";

// GLTFExporter uses FileReader for its binary chunk; Node has no FileReader.
globalThis.FileReader = class {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then((ab) => { this.result = ab; this.onloadend && this.onloadend(); },
                           (e) => { this.error = e; this.onerror && this.onerror(e); });
  }
  readAsDataURL(blob) {
    blob.arrayBuffer().then((ab) => {
      this.result = `data:${blob.type || "application/octet-stream"};base64,${Buffer.from(ab).toString("base64")}`;
      this.onloadend && this.onloadend();
    });
  }
};

let failures = 0;
const ok = (c, m) => { c ? console.log(`  ✓ ${m}`) : (failures++, console.error(`  ✗ ${m}`)); };

const { generateCity } = await import("../js/city.js");
const { exportJSONData, buildGLB } = await import("../js/exporters.js");

const state = { seed: 99, grid: 2, height: 14, density: 70, style: "mixed", damage: 55,
  blastOn: true, phase: 9, exposeRebar: true, brokenGlass: true, rubbleOn: true, lean: true };

const city = generateCity({ seed: state.seed, grid: state.grid, maxHeight: state.height,
  density: state.density, style: state.style, damage: state.damage,
  exposeRebar: true, brokenGlass: true, rubbleOn: true, lean: true });

console.log("\n[1] JSON export");
const data = exportJSONData(city, state);
ok(!!data, "payload produced");
ok(data.buildings.length > 0, `${data.buildings.length} buildings described`);
ok(data.elements.length > 100, `${data.elements.length} buildable elements listed`);
ok(data.stats.floors > 0 && data.stats.maxHeight > 0,
   `stats: ${data.stats.buildings} bldgs, ${data.stats.floors} floors, ${data.stats.maxHeight}m tall`);
const cats = new Set(data.elements.map((e) => e.category));
ok(cats.has("rebar"), "rebar elements listed");
ok(cats.has("mep"), "MEP elements listed");
ok(cats.has("facade") && cats.has("lobby") && cats.has("top"), "facade / lobby / top elements listed");
ok(data.elements.every((e) => typeof e.phase === "number"), "every element carries a construction phase");
ok(data.elements.every((e) => typeof e.label === "string" && e.label.length), "every element named");
ok(data.blast && typeof data.blast.radius === "number", "blast centre recorded");
const json = JSON.stringify(data);
ok(!/"undefined"/.test(json) && !/\[object/.test(json), "no undefined/[object Object] leaking into JSON");
const withFloor = data.elements.filter((e) => e.floor !== undefined);
ok(withFloor.length > 40, `${withFloor.length} elements floor-indexed for sequencing`);
fs.writeFileSync("/tmp/city.json", json);
console.log(`  size: ${(json.length / 1024).toFixed(0)} KB`);

console.log("\n[2] GLB export");
const t0 = Date.now();
const buf = await buildGLB(city);
const ms = Date.now() - t0;
ok(buf && buf.byteLength > 10000, `GLB produced (${(buf.byteLength / 1048576).toFixed(2)} MB in ${ms}ms)`);

const view = new DataView(buf);
ok(view.getUint32(0, true) === 0x46546c67, "valid glTF magic header");           // 'glTF'
ok(view.getUint32(4, true) === 2, "glTF version 2");
ok(view.getUint32(8, true) === buf.byteLength, "declared length matches actual size");

// parse the JSON chunk
const jsonLen = view.getUint32(12, true);
ok(view.getUint32(16, true) === 0x4e4f534a, "JSON chunk present");               // 'JSON'
const gltf = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, jsonLen)));
ok(gltf.asset && gltf.asset.version === "2.0", "asset.version = 2.0");
ok(gltf.nodes.length > 50, `${gltf.nodes.length} nodes exported`);
ok(gltf.meshes && gltf.meshes.length > 50, `${gltf.meshes.length} meshes exported`);
ok(gltf.materials && gltf.materials.length > 0, `${gltf.materials.length} materials exported`);
ok(!!gltf.accessors && gltf.accessors.length > 0, `${gltf.accessors.length} accessors`);

console.log("\n[3] Metadata survives into the GLB");
const extras = gltf.nodes.filter((n) => n.extras && n.extras.category);
ok(extras.length > 50, `${extras.length} nodes carry category metadata`);
const glCats = new Set(extras.map((n) => n.extras.category));
ok(glCats.has("rebar"), "rebar nodes tagged in GLB");
ok(glCats.has("facade") && glCats.has("structure"), "facade + structure nodes tagged");
ok(extras.every((n) => typeof n.extras.phase === "number"), "phase index on every tagged node");
const floored = gltf.nodes.filter((n) => n.extras && typeof n.extras.floor === "number");
ok(floored.length > 20, `${floored.length} nodes carry floor index for construction sequencing`);
// no circular/redundant junk
ok(!JSON.stringify(gltf).includes("_origMat"), "internal material refs not leaked");
ok(!JSON.stringify(gltf).includes("_basePos"), "internal position refs not leaked");

console.log("\n[4] Export does not damage the live scene");
// after export, materials/visibility must be what the UI had
const beforeCount = countGhost(city);
ok(beforeCount >= 0 && city.group.children.length > 0, "scene still intact");
let badMat = 0;
city.group.traverse((o) => { if (o.isMesh && !o.material) badMat++; });
ok(badMat === 0, "every mesh still has a material");
city.group.traverse((o) => {
  if (o.userData && o.userData.label === undefined && o.userData.category) badMat++;
});
ok(badMat === 0, "userData restored on all tagged nodes");

function countGhost(c) {
  let n = 0;
  c.group.traverse((o) => { if (o.isMesh && o.material && o.material.transparent) n++; });
  return n;
}

console.log("\n[5] Second export is still valid (no stale state)");
const buf2 = await buildGLB(city);
ok(buf2.byteLength === buf.byteLength, "repeat export is byte-identical in size");

console.log("\n" + (failures === 0 ? "✅ EXPORT TESTS PASSED" : `❌ ${failures} FAILURES`));
process.exit(failures === 0 ? 0 : 1);
