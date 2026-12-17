// Software rasteriser: renders the generated city to a PNG without WebGL,
// so geometry/facade work can be eyeballed in a headless environment.
import { register } from "node:module";
import { pathToFileURL } from "node:url";
register(pathToFileURL(`${import.meta.dirname}/three-loader.mjs`).href);
import zlib from "node:zlib";
import fs from "node:fs";
import * as THREE from "three";

const { generateCity } = await import("../js/city.js");
const { MAT } = await import("../js/materials.js");

const args = Object.fromEntries(process.argv.slice(2).map((a) => {
  const [k, v] = a.replace(/^--/, "").split("=");
  if (v === undefined) return [k, true];
  const n = Number(v);
  return [k, v !== "" && Number.isFinite(n) ? n : v];   // keep strings (paths, styles) intact
}));

const W = args.w || 1200, H = args.h || 760;
const state = {
  seed: args.seed ?? 42, grid: args.grid ?? 4,
  height: args.height ?? 18, density: args.density ?? 85,
  style: args.style || "glass", damage: args.damage ?? 0,
  blastOn: args.blast ?? true, phase: args.phase ?? 9,
};
const city = generateCity({
  seed: state.seed, grid: state.grid, maxHeight: state.height,
  density: state.density, style: state.style, damage: state.damage,
  blastOn: state.blastOn, exposeRebar: true, brokenGlass: true,
  rubbleOn: true, lean: true,
});

/* ---------- camera ---------- */
const cam = new THREE.PerspectiveCamera(52, W / H, 0.5, 3000);
const r = city.span * 0.72;
if (args.view === "street") {
  // keep the ground plane fully in front of the near plane (no clip-triangle support)
  cam.position.set(r * 0.62, 11, r * 0.66);
  cam.lookAt(r * 0.05, 7, r * 0.02);
} else if (args.view === "top") {
  cam.position.set(r * 0.05, r * 1.5, r * 0.05);
  cam.lookAt(0, 0, 0);
} else {
  cam.position.set(r * 0.82, r * 0.62, r * 0.86);
  cam.lookAt(0, state.damage > 0 ? 6 : 14, 0);
}
cam.updateMatrixWorld(true);
cam.updateProjectionMatrix();
const viewProj = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);

/* ---------- buffers ---------- */
const color = new Float32Array(W * H * 3);
const depth = new Float32Array(W * H).fill(Infinity);

// sky gradient
for (let y = 0; y < H; y++) {
  const t = y / H;
  const sky = new THREE.Color().setHSL(0.58, 0.42, 0.10 + (1 - t) * 0.30);
  for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 3;
    color[i] = sky.r; color[i + 1] = sky.g; color[i + 2] = sky.b;
  }
}

const L = new THREE.Vector3(0.55, 0.78, 0.32).normalize();
const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), tmpC = new THREE.Vector3();
const e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), nrm = new THREE.Vector3();

const v = [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()];
let drawn = 0, culled = 0;
let bboxMinX = 1e9, bboxMaxX = -1e9, bboxMinY = 1e9, bboxMaxY = -1e9;

function project(worldVec, out) {
  out.copy(worldVec).applyMatrix4(viewProj);
  return out;
}

city.group.updateMatrixWorld(true);
const worldMat = new THREE.Matrix4();
const p = new THREE.Vector3();

city.group.traverse((obj) => {
  if (!obj.isMesh || !obj.visible) return;
  // respect category toggles the way the app's phase view would at full phase
  const geo = obj.geometry;
  const pos = geo.attributes.position;
  if (!pos) return;
  const idx = geo.index;
  const mat = obj.material;
  const baseCol = mat.color ? mat.color : new THREE.Color(0x888888);
  const opacity = mat.transparent ? Math.max(0.08, mat.opacity) : 1;

  worldMat.copy(obj.matrixWorld);
  const n = idx ? idx.count / 3 : pos.count / 3;
  for (let t = 0; t < n; t++) {
    const ia = idx ? idx.getX(t * 3) : t * 3;
    const ib = idx ? idx.getX(t * 3 + 1) : t * 3 + 1;
    const ic = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;

    tmpA.fromBufferAttribute(pos, ia).applyMatrix4(worldMat);
    tmpB.fromBufferAttribute(pos, ib).applyMatrix4(worldMat);
    tmpC.fromBufferAttribute(pos, ic).applyMatrix4(worldMat);

    // face normal in world space
    e1.subVectors(tmpB, tmpA); e2.subVectors(tmpC, tmpA);
    nrm.crossVectors(e1, e2).normalize();

    // clip-space (Vector3.applyMatrix4 would already divide by w)
    v[0].set(tmpA.x, tmpA.y, tmpA.z, 1).applyMatrix4(viewProj);
    v[1].set(tmpB.x, tmpB.y, tmpB.z, 1).applyMatrix4(viewProj);
    v[2].set(tmpC.x, tmpC.y, tmpC.z, 1).applyMatrix4(viewProj);
    const w0 = v[0].w, w1 = v[1].w, w2 = v[2].w;
    if (w0 <= 0.01 || w1 <= 0.01 || w2 <= 0.01) { culled++; continue; }

    const sx0 = (v[0].x / w0 * 0.5 + 0.5) * W, sy0 = (-v[0].y / w0 * 0.5 + 0.5) * H, sz0 = w0;
    const sx1 = (v[1].x / w1 * 0.5 + 0.5) * W, sy1 = (-v[1].y / w1 * 0.5 + 0.5) * H, sz1 = w1;
    const sx2 = (v[2].x / w2 * 0.5 + 0.5) * W, sy2 = (-v[2].y / w2 * 0.5 + 0.5) * H, sz2 = w2;

    const minX = Math.max(0, Math.floor(Math.min(sx0, sx1, sx2)));
    const maxX = Math.min(W - 1, Math.ceil(Math.max(sx0, sx1, sx2)));
    const minY = Math.max(0, Math.floor(Math.min(sy0, sy1, sy2)));
    const maxY = Math.min(H - 1, Math.ceil(Math.max(sy0, sy1, sy2)));
    if (minX > maxX || minY > maxY) { culled++; continue; }

    // lighting
    const diff = Math.max(0, nrm.dot(L));
    const amb = 0.34 + 0.18 * Math.max(0, nrm.y);
    const shade = amb + diff * 0.72;
    // cheap sky bounce
    const skyTint = 0.06 * Math.max(0, nrm.y);
    const cr = Math.min(1, baseCol.r * shade + skyTint * 0.5);
    const cg = Math.min(1, baseCol.g * shade + skyTint * 0.55);
    const cb = Math.min(1, baseCol.b * shade + skyTint * 0.7);

    const area = (sx1 - sx0) * (sy2 - sy0) - (sx2 - sx0) * (sy1 - sy0);
    if (Math.abs(area) < 1e-9) continue;
    // normalise winding: a negative signed area means the barycentric
    // edge functions come out negated, which would reject every fragment
    const inv = (area < 0 ? -1 : 1) / Math.abs(area);

    for (let y = minY; y <= maxY; y++) {
      const py = y + 0.5;
      for (let x = minX; x <= maxX; x++) {
        const px = x + 0.5;
        const w0b = ((sx1 - px) * (sy2 - py) - (sx2 - px) * (sy1 - py)) * inv;
        const w1b = ((sx2 - px) * (sy0 - py) - (sx0 - px) * (sy2 - py)) * inv;
        const w2b = 1 - w0b - w1b;
        if (w0b < 0 || w1b < 0 || w2b < 0) continue;
        const z = w0b * sz0 + w1b * sz1 + w2b * sz2;
        const di = y * W + x;
        if (z >= depth[di]) continue;
        depth[di] = z;
        const ci = di * 3;
        if (opacity < 1) {
          color[ci] = color[ci] * (1 - opacity) + cr * opacity;
          color[ci + 1] = color[ci + 1] * (1 - opacity) + cg * opacity;
          color[ci + 2] = color[ci + 2] * (1 - opacity) + cb * opacity;
        } else {
          color[ci] = cr; color[ci + 1] = cg; color[ci + 2] = cb;
        }
      }
    }
    drawn++;
    if (sx0 < bboxMinX) bboxMinX = sx0; if (sx0 > bboxMaxX) bboxMaxX = sx0;
    if (sx1 < bboxMinX) bboxMinX = sx1; if (sx1 > bboxMaxX) bboxMaxX = sx1;
    if (sy0 < bboxMinY) bboxMinY = sy0; if (sy0 > bboxMaxY) bboxMaxY = sy0;
    if (sy1 < bboxMinY) bboxMinY = sy1; if (sy1 > bboxMaxY) bboxMaxY = sy1;
  }
});


/* ---------- PNG out ---------- */
const raw = Buffer.alloc((W * 3 + 1) * H);
for (let y = 0; y < H; y++) {
  raw[y * (W * 3 + 1)] = 0;
  for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 3, o = y * (W * 3 + 1) + 1 + x * 3;
    // gamma-ish
    raw[o] = Math.round(Math.pow(Math.min(1, color[i]), 0.87) * 255);
    raw[o + 1] = Math.round(Math.pow(Math.min(1, color[i + 1]), 0.87) * 255);
    raw[o + 2] = Math.round(Math.pow(Math.min(1, color[i + 2]), 0.87) * 255);
  }
}

function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const t = Buffer.from(type, "ascii");
  const crcBuf = Buffer.concat([t, data]);
  let c = ~0;
  for (const b of crcBuf) {
    c ^= b;
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  const crc = Buffer.alloc(4); crc.writeUInt32BE((~c) >>> 0);
  return Buffer.concat([len, t, data, crc]);
}

const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4);
ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;

const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk("IHDR", ihdr),
  chunk("IDAT", zlib.deflateSync(raw, { level: 6 })),
  chunk("IEND", Buffer.alloc(0)),
]);

const out = args.out || "preview.png";
fs.writeFileSync(out, png);
console.log(`screen bbox x[${bboxMinX.toFixed(0)}, ${bboxMaxX.toFixed(0)}] y[${bboxMinY.toFixed(0)}, ${bboxMaxY.toFixed(0)}]`);
console.log(`rendered ${drawn.toLocaleString()} triangles (${culled.toLocaleString()} culled) -> ${out}`);
