// ---------------------------------------------------------------------------
// tools/check.mjs — headless validation (no browser needed):
//   1. geometry invariants across several seeds (NaN, index ranges, bounds)
//   2. terrain field consistency (anchorages on land, channel underwater,
//      portals buried)
//   3. traffic simulation stability (900 steps incl. a shock event)
//   4. sway deformation sanity (pin points, magnitudes)
//   5. WGSL: every shader module + render pipeline compiled through Dawn
// Run: node tools/check.mjs
// ---------------------------------------------------------------------------

import { generateBridge, bucketMaterials } from '../src/bridge.js';
import {
  buildTerrainMesh, buildTreeMesh, scatterTrees, treeInstancesBuffer,
  buildWaterQuad, skyPalette,
} from '../src/environment.js';
import { terrainHeightJS } from '../src/terrainField.js';
import { Traffic } from '../src/traffic.js';
import { Sway } from '../src/sway.js';

let failures = 0;
const ok = (cond, msg) => {
  if (!cond) { failures++; console.error('  ✗ FAIL:', msg); }
};

function checkMesh(name, mb, minTris = 0, opts = {}) {
  const n = mb.vertexCount;
  const flat = opts.flat || [];   // axes allowed to be degenerate (flat geometry)
  ok(n > 0, `${name}: has vertices`);
  ok(mb.indexCount >= minTris * 3, `${name}: triangle count >= ${minTris} (got ${mb.triangleCount})`);
  ok(mb.indexCount % 3 === 0, `${name}: index count multiple of 3`);
  let finite = true, inRange = true;
  for (let i = 0; i < mb.pos.length; i++) if (!Number.isFinite(mb.pos[i])) { finite = false; break; }
  for (let i = 0; i < mb.nrm.length; i++) if (!Number.isFinite(mb.nrm[i])) { finite = false; break; }
  for (let i = 0; i < mb.idx.length; i++) if (mb.idx[i] >= n) { inRange = false; break; }
  ok(finite, `${name}: all positions/normals finite`);
  ok(inRange, `${name}: all indices in range`);
  for (let a = 0; a < 3; a++) {
    const extent = mb.max[a] - mb.min[a];
    if (flat.includes(a)) ok(extent >= 0, `${name}: bbox axis ${a} valid`);
    else ok(extent > 0.01, `${name}: bbox axis ${a} has extent (got ${extent})`);
  }
  return mb;
}

// ---------------------------------------------------------------- 1. bridge
console.log('\n[1] Bridge generation');
const seeds = [1, 12345, 424242, 987654321, 20261203];
for (const seed of seeds) {
  const { cfg, buckets, triangles, cableYAt } = generateBridge(seed);
  ok(cfg.cableTopY - cfg.cableSag > cfg.deckY + 3, `seed ${seed}: midspan cable clears deck (${(cfg.cableTopY - cfg.cableSag - cfg.deckY).toFixed(1)} m)`);
  ok(Math.abs(cableYAt(0) - (cfg.cableTopY - cfg.cableSag)) < 1.5, `seed ${seed}: cableYAt(0) at sag point`);
  ok(Math.abs(cableYAt(cfg.towerX) - cfg.cableTopY) < 1.0, `seed ${seed}: cable passes through tower top`);
  ok(cfg.anchorY < cfg.deckY - 5, `seed ${seed}: anchorage top below roadway`);
  const total = Object.entries(buckets).reduce((s, [k, mb]) => s + mb.triangleCount, 0);
  ok(total > 60000, `seed ${seed}: bridge detail level (${total} tris)`);
  ok(total === triangles, `seed ${seed}: triangle count matches`);
  checkMesh(`seed ${seed}/steel`, buckets.steel, 20000);
  checkMesh(`seed ${seed}/concrete`, buckets.concrete, 400);
  checkMesh(`seed ${seed}/cable`, buckets.cable, 5000);
  checkMesh(`seed ${seed}/hanger`, buckets.hanger, 500);
  checkMesh(`seed ${seed}/road`, buckets.road, 2);
  checkMesh(`seed ${seed}/markings`, buckets.markings, 500, { flat: [1] });
  checkMesh(`seed ${seed}/dark`, buckets.dark, 50);
  checkMesh(`seed ${seed}/lightsRed`, buckets.lightsRed, 20);
  checkMesh(`seed ${seed}/lightsWarm`, buckets.lightsWarm, 50);
  // steel bbox should reach the towers
  ok(buckets.steel.max[0] > cfg.towerX && buckets.steel.min[0] < -cfg.towerX, `seed ${seed}: towers at ±towerX`);
  ok(buckets.steel.max[1] > cfg.towerTopY, `seed ${seed}: tower tops reach height`);
}

// ------------------------------------------------------------- 2. terrain
console.log('\n[2] Terrain field');
{
  ok(terrainHeightJS(0, 0) < -5, 'channel is underwater at origin');
  for (const s of [-1, 1]) {
    const hA = terrainHeightJS(s * 983, 0);
    ok(hA > 8, `ground under anchorage ${s}: ${hA.toFixed(1)} m`);
    const hP = terrainHeightJS(s * (983 + 97 + 60), 0);
    ok(hP > 67 + 24, `hill behind portal ${s}: ${hP.toFixed(1)} m (portal top ~91)`);
  }
  const mb = buildTerrainMesh(7);
  checkMesh('terrain', mb, 100000);
  ok(mb.min[1] < -8, 'terrain dips below water');
  ok(mb.max[1] > 120, 'hills rise');
  const trees = scatterTrees(7, 520);
  ok(trees.length > 200, `tree scatter count: ${trees.length}`);
  for (const t of trees) ok(terrainHeightJS(t.x, t.z) > 5, 'trees on land');
  const tm = buildTreeMesh();
  checkMesh('tree', tm, 20);
  const inst = treeInstancesBuffer(trees.slice(0, 5));
  ok(inst.every(Number.isFinite), 'tree instances finite');
  const w = buildWaterQuad(20000);
  checkMesh('water', w, 2, { flat: [1] });
}

// ------------------------------------------------------------- 3. traffic
console.log('\n[3] Traffic simulation');
{
  const { cfg } = generateBridge(42);
  const t = new Traffic(42, cfg, 240);
  t.setDensity(160);
  ok(t.cars.length === 160, `density assignment: ${t.cars.length}`);
  const sway = new Sway(cfg);
  const avg = () => t.cars.reduce((s2, c) => s2 + c.v, 0) / t.cars.length;
  let preShock = 0, duringShock = 0, samples = 0;
  for (let step = 0; step < 900; step++) {
    sway.update(1 / 30);
    if (step === 300) sway.triggerShock(1);
    t.update(1 / 30, sway.time, sway.env, sway.shock);
    if (step === 299) preShock = avg();
    if (step > 305 && step < 360) { duringShock += avg(); samples++; }
  }
  duringShock = samples ? duringShock / samples : 0;
  for (const c of t.cars) {
    ok(Number.isFinite(c.x) && Number.isFinite(c.v), 'car state finite');
    ok(Math.abs(c.x) <= cfg.deckEnd + 2, `car within deck: ${c.x.toFixed(1)}`);
    ok(c.v >= -0.01 && c.v <= c.cruise + 0.2, `car speed sane: ${c.v.toFixed(2)}`);
  }
  for (const g of t.byType) {
    for (let i = 0; i < g.count * 20; i++) ok(Number.isFinite(g.instances[i]), 'instance data finite');
  }
  // during the shock traffic should have slowed vs pre-shock cruise
  ok(duringShock < preShock * 0.85, `traffic slowed in shock: ${duringShock.toFixed(1)} vs pre ${preShock.toFixed(1)} m/s`);
  console.log(`  avg speed pre-shock ${preShock.toFixed(1)} m/s -> during shock ${duringShock.toFixed(1)} m/s`);
}

// ---------------------------------------------------------------- 4. sway
console.log('\n[4] Sway deformation');
{
  const { cfg } = generateBridge(42);
  const sway = new Sway(cfg);
  const out = [0, 0, 0];
  sway.update(0.016);
  for (let i = 0; i < 2000; i++) {
    sway.update(1 / 60);
    if (i === 500) sway.triggerShock(1);
    for (const x of [-1060, -640, 0, 500, 1060]) {
      sway.deform(x, cfg.deckY, 0, out);
      ok(out.every(Number.isFinite), 'deform finite');
      ok(Math.abs(out[2]) < 4.5, `lateral within bounds at x=${x}: ${out[2].toFixed(2)}`);
      ok(Math.abs(out[1] - cfg.deckY) < 3, `vertical within bounds: ${(out[1] - cfg.deckY).toFixed(2)}`);
    }
    // pins: modal shape ~0 at deck ends (only the small buffeting term remains)
    sway.deform(1060, cfg.deckY, 0, out);
    ok(Math.abs(out[2]) < 0.35, `pin point nearly fixed: ${out[2].toFixed(3)}`);
  }
  const sh = sway.shake(1.2);
  ok(sh.every(Number.isFinite) && Math.abs(sh[0]) < 1, 'shake sane');
}

// ------------------------------------------------------------- 5. WGSL
console.log('\n[5] WGSL compilation (Dawn)');
const { create, globals } = await import('webgpu');
Object.assign(globalThis, globals);
const navigatorShim = { gpu: create(['backend=null']) };
const adapter = await navigatorShim.gpu.requestAdapter();
if (!adapter) { console.error('  ✗ no dawn adapter'); process.exit(1); }
const device = await adapter.requestDevice();

const { buildShaderSources, GLOBALS_BYTES, MATERIAL_BYTES, INSTANCE_STRIDE, MESH_STRIDE } = await import('../src/shaders.js');
ok(GLOBALS_BYTES === 352, 'GLOBALS_BYTES = 352');
ok(MATERIAL_BYTES === 64, 'MATERIAL_BYTES = 64');
ok(INSTANCE_STRIDE === 80 && MESH_STRIDE === 40, 'strides');

const sources = buildShaderSources(2.2);
const dev = device;
const globalLayout = dev.createBindGroupLayout({
  entries: [
    { binding: 0, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, buffer: { type: 'uniform' } },
    { binding: 1, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'depth' } },
    { binding: 2, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'comparison' } },
  ],
});
const materialLayout = dev.createBindGroupLayout({
  entries: [
    { binding: 0, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, buffer: { type: 'uniform' } },
  ],
});
const layoutOne = [globalLayout];
const layoutTwo = [globalLayout, materialLayout];
const shadowGlobalLayout = dev.createBindGroupLayout({
  entries: [
    { binding: 0, visibility: GPUShaderStage.VERTEX, buffer: { type: 'uniform' } },
  ],
});
const layoutTwoShadow = [shadowGlobalLayout, materialLayout];
const meshLayout = [{
  arrayStride: MESH_STRIDE,
  attributes: [
    { shaderLocation: 0, offset: 0, format: 'float32x3' },
    { shaderLocation: 1, offset: 12, format: 'float32x3' },
    { shaderLocation: 2, offset: 24, format: 'float32x4' },
  ],
}];
const instLayout = [{
  arrayStride: INSTANCE_STRIDE,
  stepMode: 'instance',
  attributes: [
    { shaderLocation: 3, offset: 0, format: 'float32x4' },
    { shaderLocation: 4, offset: 16, format: 'float32x4' },
    { shaderLocation: 5, offset: 32, format: 'float32x4' },
    { shaderLocation: 6, offset: 48, format: 'float32x4' },
    { shaderLocation: 7, offset: 64, format: 'float32x4' },
  ],
}];
const depthState = { format: 'depth24plus', depthWriteEnabled: true, depthCompare: 'less' };
const prim = { topology: 'triangle-list', cullMode: 'none', frontFace: 'ccw' };

const mkPipe = (name, modSrc, vertexEntry, fragment, layout, buffers, _fs, depth = depthState) => {
  dev.pushErrorScope('validation');
  const mod = dev.createShaderModule({ code: modSrc });
  try {
    dev.createRenderPipeline({
      layout: dev.createPipelineLayout({ bindGroupLayouts: layout }),
      vertex: { module: mod, entryPoint: vertexEntry, buffers: buffers && buffers.length ? buffers : undefined },
      fragment: fragment ? { module: mod, entryPoint: fragment, targets: [{ format: 'bgra8unorm' }] } : undefined,
      primitive: prim,
      depthStencil: depth,
    });
  } catch (e) {
    failures++; console.error(`  ✗ FAIL ${name}: threw`, e.message);
  }
  return dev.popErrorScope().then((err) => {
    if (err) { failures++; console.error(`  ✗ FAIL ${name}:\n${err.message.split('\n').slice(0, 14).join('\n')}`); }
    else console.log(`  ✓ ${name}`);
  });
};

const checks = [
  mkPipe('scene/vsMain+fsMain', sources.scene, 'vsMain', 'fsMain', layoutTwo, [...meshLayout], undefined, depthState),
  mkPipe('scene/vsInst+fsMain', sources.scene, 'vsInst', 'fsMain', layoutTwo, [...meshLayout, ...instLayout], undefined, depthState),
  mkPipe('shadow/vsShadow', sources.shadow, 'vsShadow', null, layoutTwoShadow, [...meshLayout], undefined, { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'less' }),
  mkPipe('shadow/vsShadowInst', sources.shadow, 'vsShadowInst', null, layoutTwoShadow, [...meshLayout, ...instLayout], undefined, { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'less' }),
  mkPipe('sky/vsSky+fsSky', sources.sky, 'vsSky', 'fsSky', layoutOne, [], undefined, { ...depthState, depthWriteEnabled: false, depthCompare: 'always' }),
  mkPipe('terrain/vsTerrain+fsTerrain', sources.terrain, 'vsTerrain', 'fsTerrain', layoutOne, [...meshLayout], undefined, depthState),
  mkPipe('water/vsWater+fsWater', sources.water, 'vsWater', 'fsWater', layoutOne, [...meshLayout], undefined, depthState),
];
await Promise.all(checks);

// material uniform packing sanity
{
  const mats = bucketMaterials();
  ok(Array.isArray(mats.cable.albedo) && mats.cable.albedo.length === 3, 'materials shaped');
  ok(mats.cable.isCable === true, 'cable bucket flagged isCable');
  ok(mats.lightsRed.pulse === 1, 'beacon pulse flag');
}

// matrix math sanity (projection/inverse round trips)
{
  const { m4perspective, m4lookAt, m4mul, m4invert, m4ortho, m4xformPoint } = await import('../src/math.js');
  const P = m4perspective(55 * Math.PI / 180, 16 / 9, 3, 15000);
  const V = m4lookAt([1110, 484, 1773], [0, 105, 0], [0, 1, 0]);
  const VP = m4mul(P, V);
  const inv = m4invert(VP);
  const id = m4mul(VP, inv);
  let maxErr = 0;
  for (let i = 0; i < 16; i++) {
    const expect = (i % 5 === 0) ? 1 : 0;
    maxErr = Math.max(maxErr, Math.abs(id[i] - expect));
  }
  ok(maxErr < 1e-4, `inverse roundtrip (err ${maxErr.toExponential(2)})`);
  // a point in front of the camera must land inside the clip volume
  const c = m4xformPoint(VP, 0, 67, 0);
  ok(c[3] > 0 && Math.abs(c[0] / c[3]) < 1 && Math.abs(c[1] / c[3]) < 1 && c[2] / c[3] > -1 && c[2] / c[3] < 1,
    `deck center projects inside NDC (got ${c.map((q) => q.toFixed(3)).join(',')})`);
  // ortho depth mapping: near -> -1, far -> +1
  const O = m4ortho(-10, 10, -10, 10, 100, 500);
  const zn = m4xformPoint(O, 0, 0, -100);
  const zf = m4xformPoint(O, 0, 0, -500);
  ok(Math.abs(zn[2] / zn[3] + 1) < 1e-5 && Math.abs(zf[2] / zf[3] - 1) < 1e-5, 'ortho near/far mapping');
}

console.log(`\n${failures === 0 ? '✓ ALL CHECKS PASSED' : `✗ ${failures} FAILURES`}`);
process.exit(failures === 0 ? 0 : 1);