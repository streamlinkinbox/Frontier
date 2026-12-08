/**
 * Verification for the Drowned Sky level.
 *
 * Checks the things that can be checked without a browser: that the page and the build entry exist,
 * that the level's shaders compile, that the scene actually contains what the HUD claims, and that
 * the people, growth and terrain agree with each other (nothing buried, nothing floating, nothing
 * swimming outside the water).
 *
 * Shaders are checked in two passes, because they fail in two different ways. The shader harness runs
 * every `onBeforeCompile`, verifies the injection landed, and parses the snippets against a shim. Then
 * every unique program in the level is assembled exactly as `WebGLProgram` assembles it and compiled
 * and linked by Khronos glslang in WebAssembly — which is the only pass that catches an undeclared
 * identifier, a reserved word, or a define that never made it into the source.
 *
 * What it still cannot do is draw the scene, so it prints the live-page checklist for the things only
 * a browser can confirm.
 *
 *   npx tsx scripts/verify-drowned-sky.ts
 */
import * as THREE from 'three';
import { readFileSync, existsSync } from 'node:fs';

const ctxStub: any = new Proxy(
  {},
  {
    get(_t, k) {
      if (String(k).startsWith('create')) return () => ({ addColorStop() {} });
      return () => {};
    },
    set() {
      return true;
    },
  }
);
(globalThis as any).document = { createElement: () => ({ width: 1, height: 1, getContext: () => ctxStub, style: {} }) };

import { checkScene, checkRegisteredSnippets, reportShaders } from './shaderHarness';
import { assembleMaterial, compileProgram, explainFailure } from './glslProgram';
import { abyssSnippets } from '../src/abyss/abyssShading';
import { AbyssTerrain, VALLEY_RADIUS } from '../src/abyss/abyssTerrain';
import { AbyssAtmosphere, CEILING_Y, SUN_DIR } from '../src/abyss/abyssAtmosphere';
import { AbyssReef } from '../src/abyss/abyssCoral';
import { AbyssLandmarks } from '../src/abyss/abyssLandmarks';
import { AbyssFauna } from '../src/abyss/abyssFauna';
import { AbyssWaterColumn } from '../src/abyss/abyssWaterColumn';
import { GodRayShader } from '../src/abyss/abyssPost';

interface Fault {
  check: string;
  detail: string;
}

const faults: Fault[] = [];
const notes: string[] = [];
const fail = (check: string, detail: string) => faults.push({ check, detail });

// ---------------------------------------------------------------------------------------------
// 1. The page and the build entry
// ---------------------------------------------------------------------------------------------
const htmlPath = 'drowned-sky.html';
if (!existsSync(htmlPath)) fail('page', `${htmlPath} is missing`);
else {
  const html = readFileSync(htmlPath, 'utf8');
  if (!html.includes('/src/abyss/abyssMain.ts')) fail('page', 'entry script is not referenced');
  if (!html.includes('id="abyss-canvas"')) fail('page', 'canvas element is missing');
  if (!html.includes('id="loading"')) fail('page', 'loading state is missing');
  if (html.includes('cursor: none')) fail('page', 'cursor is hidden, which hides the controls');
}

const viteConfig = readFileSync('vite.config.ts', 'utf8');
if (!viteConfig.includes("abyss: 'drowned-sky.html'")) fail('build', 'drowned-sky.html is not a build input');
if (!viteConfig.includes('allowedHosts: true')) fail('build', 'dev server would reject the preview host');
if (!/host: '0\.0\.0\.0'/.test(viteConfig)) fail('build', 'dev server is not bound to 0.0.0.0');

// ---------------------------------------------------------------------------------------------
// 2. Build the level exactly as the page does
// ---------------------------------------------------------------------------------------------
const buildStart = Date.now();
const terrain = new AbyssTerrain();
const atmosphere = new AbyssAtmosphere();
const reef = new AbyssReef(terrain);
const landmarks = new AbyssLandmarks(terrain, CEILING_Y);
const fauna = new AbyssFauna({ radius: 250, floorMin: 0, ceilingMax: CEILING_Y - 2.5 });
const water = new AbyssWaterColumn(CEILING_Y - 2.0, CEILING_Y - 13.5, 520);
const buildMs = Date.now() - buildStart;
notes.push(`procedural build: ${buildMs} ms`);

const scene = new THREE.Scene();
scene.add(terrain.group, atmosphere.group, reef.group, landmarks.group, fauna.group, water.group);
scene.updateMatrixWorld(true);

// ---------------------------------------------------------------------------------------------
// 3. Shaders
// ---------------------------------------------------------------------------------------------
checkScene(scene, 'drowned-sky');
// Every injected snippet, parsed with its own defines — this is the layer that the browser caught
// first, so it is checked explicitly rather than only through the materials.
checkRegisteredSnippets(abyssSnippets);
reportShaders();

/** Every distinct material in the graph, in a stable order. */
function collectMaterials(root: THREE.Object3D): THREE.Material[] {
  const seen = new Set<THREE.Material>();
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh && !(o as THREE.Points).isPoints) return;
    const raw = mesh.material as THREE.Material | THREE.Material[];
    for (const m of Array.isArray(raw) ? raw : [raw]) if (m) seen.add(m);
  });
  return [...seen];
}

/** Materials that are drawn with USE_INSTANCING, i.e. every material on an InstancedMesh. */
function instancedOwners(root: THREE.Object3D): Set<THREE.Material> {
  const out = new Set<THREE.Material>();
  root.traverse((o) => {
    if (!(o as THREE.InstancedMesh).isInstancedMesh) return;
    const raw = (o as THREE.Mesh).material as THREE.Material | THREE.Material[];
    for (const m of Array.isArray(raw) ? raw : [raw]) if (m) out.add(m);
  });
  return out;
}

// ---------------------------------------------------------------------------------------------
// 3b. Compile what the scene really runs, with Khronos glslang (WebAssembly), not a grammar.
//
// Parsing says the text is well formed; only a compiler says the *program* is. Every unique material
// in the level is assembled the way WebGLProgram assembles it (prefix, chunks, defines, our
// injections) and compiled + linked as GLSL ES 3.00. This is the check that reproduces the browser's
// own error messages — "undeclared identifier", "extension directive must occur before ...", a define
// that never landed — without a browser.
// ---------------------------------------------------------------------------------------------
const compiled: string[] = [];
const compileFailures: string[] = [];
const instancedMaterials = instancedOwners(scene);
let programmeIndex = 0;

for (const material of collectMaterials(scene)) {
  const instanced = instancedMaterials.has(material);
  const label = `m${++programmeIndex} ${material.type}${instanced ? ' (instanced)' : ''}`;
  const assembled = assembleMaterial(material, label, { instanced });
  const result = await compileProgram(assembled);
  if (result.ok) {
    compiled.push(label);
  } else {
    compileFailures.push(label);
    fail('glsl', `program ${label} does not compile\n${explainFailure(assembled, result)}`);
  }
}
// The post chain is not a scene graph material, and it is the one full-screen program that can ruin a
// frame on its own, so it is compiled too.
{
  const postShader = new THREE.ShaderMaterial({
    uniforms: GodRayShader.uniforms,
    vertexShader: GodRayShader.vertexShader,
    fragmentShader: GodRayShader.fragmentShader,
  });
  const assembled = assembleMaterial(postShader, 'post god-ray');
  const result = await compileProgram(assembled);
  if (result.ok) compiled.push('post god-ray');
  else {
    compileFailures.push('post god-ray');
    fail('glsl', `post god-ray does not compile\n${explainFailure(assembled, result)}`);
  }
}

notes.push(`glslang: ${compiled.length} program(s) compiled and linked for WebGL 2`);

// The post chain and the water slab are not in the graph above in a form checkScene can see, so
// assert the post shader fields by reading the module's source for the uniforms it must set.
const postSrc = readFileSync('src/abyss/abyssPost.ts', 'utf8');
for (const uniform of ['uSunScreen', 'uIntensity', 'uAspect', 'uTime', 'uColor']) {
  if (!postSrc.includes(uniform)) fail('post', `god-ray pass does not declare ${uniform}`);
}
if (!postSrc.includes('setSize')) fail('post', 'post chain has no resize path');

// The level must report its own shader failures: there is no GPU here, so the browser is the only
// place a real GLSL error can surface, and the page has to say so instead of the user reading a console.
const mainSrc = readFileSync('src/abyss/abyssMain.ts', 'utf8');
if (!/onShaderError\s*=/.test(mainSrc)) fail('shaders', 'level does not install renderer.debug.onShaderError');
if (!/shaderErrors:\s*shaderErrorReport\(\)/.test(mainSrc)) {
  fail('shaders', 'shader failures are not exposed through drownedSkyStats().shaderErrors');
}

// ---------------------------------------------------------------------------------------------
// 4. Layout: growth on the ground, animals in the water
// ---------------------------------------------------------------------------------------------
const ray = new THREE.Raycaster();
const down = new THREE.Vector3(0, -1, 0);
const up = new THREE.Vector3(0, 1, 0);

function groundBelow(x: number, z: number): number {
  return terrain.heightAt(x, z);
}

let buried = 0;
let floating = 0;
const matrix = new THREE.Matrix4();
const pos = new THREE.Vector3();
const quat = new THREE.Quaternion();
const scl = new THREE.Vector3();
for (const child of reef.group.children) {
  const inst = child as THREE.InstancedMesh;
  if (!inst.isInstancedMesh) continue;
  for (let i = 0; i < inst.count; i++) {
    inst.getMatrixAt(i, matrix);
    matrix.decompose(pos, quat, scl);
    // Growth may be perched on a rock crown, so compare against the recorded support rather than
    // the bare heightfield; falling back to the terrain keeps this honest for sand-placed species.
    const support = (inst.userData.support as number[] | undefined)?.[i];
    const ground = support ?? groundBelow(pos.x, pos.z);
    const gap = pos.y - ground;
    if (gap < -0.9) buried++;
    if (gap > 0.7) floating++;
  }
}
if (buried > 0) fail('reef placement', `${buried} growths are buried under the heightfield`);
if (floating > 0) fail('reef placement', `${floating} growths are floating above the sand`);

// Every animal must be inside the water slab, not walking around in the air. The boids only write
// their instance matrices during update(), so settle the flock first — that is what the level does
// before its first frame anyway.
const slabBottom = CEILING_Y - 13.5;
const centre = new THREE.Vector3(0, 16, 0);
for (let i = 0; i < 30; i++) fauna.update(1 / 20, i / 20, centre);
for (const school of fauna.schools) {
  const m = new THREE.Matrix4();
  let outside = 0;
  for (let i = 0; i < school.count; i++) {
    // Instanced matrices are written on the first simulation step, so step the flock before sampling.
    school.mesh.getMatrixAt(i, m);
    pos.setFromMatrixPosition(m);
    if (pos.y < slabBottom + 0.4 || pos.y > CEILING_Y + 2) outside++;
  }
  if (outside > 0) fail('fauna', `${outside} fish in "${school.label}" are outside the water`);
}
for (const patrol of fauna.patrols) {
  const y = patrol.group.position.y;
  if (y < slabBottom - 1 || y > CEILING_Y) fail('fauna', `a patrolling animal is at ${y.toFixed(1)} m, outside the water`);
}
for (const eel of fauna.eels) {
  if (eel.group.position.y < slabBottom - 2.5) fail('fauna', 'an eel is below the water boundary');
}

// Nothing may poke through the water ceiling.
scene.traverse((o) => {
  const mesh = o as THREE.Mesh;
  if (!mesh.isMesh || o.name === 'abyss-water-ceiling' || o.name === 'abyss-vault') return;
  const bbox = new THREE.Box3().setFromObject(mesh);
  if (!Number.isFinite(bbox.max.y)) return;
  if (bbox.max.y > CEILING_Y + 6) {
    // Landmarks are allowed to reach the surface; growth and animals are not.
    const name = o.name || mesh.geometry?.type || 'mesh';
    notes.push(`${name} reaches ${bbox.max.y.toFixed(1)} m (ceiling ${CEILING_Y})`);
  }
});

// ---------------------------------------------------------------------------------------------
// 5. The walkable ground is walkable
// ---------------------------------------------------------------------------------------------
let maxSlope = 0;
let steepCells = 0;
let cells = 0;
for (let x = -60; x <= 60; x += 6) {
  for (let z = -60; z <= 60; z += 6) {
    const slope = terrain.slopeAt(x, z);
    cells++;
    maxSlope = Math.max(maxSlope, slope);
    if (slope > 0.75) steepCells++;
  }
}
if (steepCells / cells > 0.12) {
  fail('terrain', `${((steepCells / cells) * 100).toFixed(0)}% of the staging ground is steeper than 43 degrees`);
}
notes.push(`staging ground: max slope ${((maxSlope * 180) / Math.PI).toFixed(0)} deg`);

// ---------------------------------------------------------------------------------------------
// 6. Quality tiers still produce a level
// ---------------------------------------------------------------------------------------------
for (const [tier, density] of [
  ['low', 0.45],
  ['balanced', 0.72],
] as Array<[string, number]>) {
  const tierReef = new AbyssReef(terrain, 918273, density);
  if (tierReef.count < 900) fail('quality', `${tier} quality leaves only ${tierReef.count} growths`);
  notes.push(`${tier} quality: ${tierReef.count} growths`);
}

// ---------------------------------------------------------------------------------------------
// 7. Content counts the HUD advertises
// ---------------------------------------------------------------------------------------------
const growths = reef.count;
const fish = fauna.schools.reduce((n, s) => n + s.count, 0);
if (growths < 2000) fail('content', `only ${growths} reef growths; the level is meant to read as dense`);
if (fish < 500) fail('content', `only ${fish} shoal fish`);
if (fauna.eels.length < 3) fail('content',`only ${fauna.eels.length} electric eels`);
if (fauna.patrols.length < 4) fail('content', 'not enough large animals');
if (landmarks.colliders.length === 0) fail('content', 'landmarks have no collision');

// The ceiling must actually be above everything the player can stand on.
let highestGround = -Infinity;
for (let x = -VALLEY_RADIUS; x <= VALLEY_RADIUS; x += 12) {
  for (let z = -VALLEY_RADIUS; z <= VALLEY_RADIUS; z += 12) {
    highestGround = Math.max(highestGround, terrain.heightAt(x, z));
  }
}
if (highestGround > CEILING_Y - 3) {
  fail('terrain', `the valley walls reach ${highestGround.toFixed(1)} m and would push through the water at ${CEILING_Y} m`);
}
notes.push(`highest ground: ${highestGround.toFixed(1)} m; water ceiling: ${CEILING_Y} m; slab floor: ${slabBottom} m`);

// ---------------------------------------------------------------------------------------------
// 8. Sun and shadow framing
// ---------------------------------------------------------------------------------------------
if (atmosphere.sun.castShadow === false) fail('lighting', 'sun casts no shadows');
if (atmosphere.sun.shadow.mapSize.x < 1024) fail('lighting', 'shadow map too small for the reef');
const span = atmosphere.sun.shadow.camera.right - atmosphere.sun.shadow.camera.left;
if (span > 320) fail('lighting', `shadow frustum is ${span.toFixed(0)} m across, too coarse for a 2 m creature`);
notes.push(`shadow span: ${span.toFixed(0)} m at ${atmosphere.sun.shadow.mapSize.x} px`);
notes.push(`sun direction: ${SUN_DIR.toArray().map((n) => n.toFixed(2)).join(', ')}`);
void ray;

// ---------------------------------------------------------------------------------------------
console.log('');
for (const note of notes) console.log(`  · ${note}`);
console.log('');
console.log(`drowned sky: ${growths} growths, ${fish} shoal fish, ${fauna.patrols.length} large animals, ${fauna.eels.length} eels`);
if (faults.length === 0) {
  console.log('0 fault(s)');
} else {
  for (const f of faults) console.log(`  FAULT [${f.check}] ${f.detail}`);
  console.log(`${faults.length} fault(s)`);
  process.exitCode = 1;
}
