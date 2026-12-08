/**
 * Dev-only software renderer for the Drowned Sky level.
 *
 * There is no GPU in this sandbox, so the browser build cannot be screenshotted. This does a coarse
 * lambert + caustic + fog shading pass over every mesh in the level, from a few fixed cameras, and
 * writes PNGs. It is a composition check — silhouette, layout, colour, whether something is buried or
 * floating — not a pixel-accurate preview of the real shaders.
 *
 * Usage: npx tsx scripts/abyss-cpu-fallback.ts [outDir]
 */
import * as THREE from 'three';
import { writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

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

const { AbyssTerrain } = await import('../src/abyss/abyssTerrain');
const { AbyssAtmosphere, CEILING_Y, SUN_DIR } = await import('../src/abyss/abyssAtmosphere');
const { AbyssReef } = await import('../src/abyss/abyssCoral');
const { AbyssFauna } = await import('../src/abyss/abyssFauna');
const { AbyssWaterColumn } = await import('../src/abyss/abyssWaterColumn');
const { AbyssLandmarks } = await import('../src/abyss/abyssLandmarks');
const { abyssUniforms } = await import('../src/abyss/abyssShading');

const outDir = process.argv[2] ?? '/tmp/abyss';
mkdirSync(outDir, { recursive: true });

const W = 720;
const H = 460;

const terrain = new AbyssTerrain();
const atmosphere = new AbyssAtmosphere();
const reef = new AbyssReef(terrain);
const fauna = new AbyssFauna({ radius: 240, floorMin: 0, ceilingMax: 26 });
const water = new AbyssWaterColumn(24, 12, 420);
const landmarks = new AbyssLandmarks(terrain, CEILING_Y);

// Settle the simulation so the animals are spread out rather than all at their spawn points.
for (let i = 0; i < 240; i++) fauna.update(1 / 30, i / 30, new THREE.Vector3(0, 8, 0));
atmosphere.update(2.0, new THREE.Vector3(0, 8, 0));
abyssUniforms.uTime.value = 2.0;

const scene = new THREE.Scene();
scene.add(terrain.group, atmosphere.group, reef.group, fauna.group, water.group, landmarks.group);
scene.updateMatrixWorld(true);

interface Tri {
  ax: number; ay: number; az: number;
  bx: number; by: number; bz: number;
  cx: number; cy: number; cz: number;
  r: number; g: number; b: number;
  alpha: number;
  emissive: number;
  blend: 'opaque' | 'add' | 'alpha';
  order: number;
  membrane: boolean;
}

function colorOf(material: any, instanceColor?: THREE.Color | null): [number, number, number] {
  const c: THREE.Color = material?.color ? material.color.clone() : new THREE.Color(0xaaaaaa);
  if (instanceColor) c.multiply(instanceColor);
  if (material?.uniforms?.uWaterColor) c.copy(material.uniforms.uWaterColor.value);
  if (material?.uniforms?.uMoteColor) c.copy(material.uniforms.uMoteColor.value);
  if (material?.uniforms?.uShaftColor) c.copy(material.uniforms.uShaftColor.value);
  if (material?.uniforms?.uRayColor) c.copy(material.uniforms.uRayColor.value);
  if (material?.uniforms?.uDeepColor) c.copy(material.uniforms.uDeepColor.value);
  return [c.r, c.g, c.b];
}

const tris: Tri[] = [];
const tmp = new THREE.Matrix4();
const v0 = new THREE.Vector3();
const v1 = new THREE.Vector3();
const v2 = new THREE.Vector3();

scene.traverse((o: any) => {
  if (!o.isMesh && !o.isPoints) return;
  if (o.name === 'marine-snow') return;
  const materials = Array.isArray(o.material) ? o.material : [o.material];
  const material = materials[0] as any;
  const blend: Tri['blend'] =
    material?.blending === THREE.AdditiveBlending ? 'add' : material?.transparent ? 'alpha' : 'opaque';
  const baseAlpha = blend === 'opaque' ? 1 : material?.opacity ?? 1;
  const emissive = material?.emissive ? material.emissive.getHex() !== 0 ? 0.6 : 0 : 0;
  const order = o.name === 'abyss-water-ceiling' ? 5 : blend === 'add' ? 4 : blend === 'alpha' ? 3 : 0;
  const geo = o.geometry as THREE.BufferGeometry;
  const pos = geo.getAttribute('position');
  if (!pos) return;
  const index = geo.getIndex();
  const count = index ? index.count : pos.count;
  const vertexColors = geo.getAttribute('color') as THREE.BufferAttribute | null;
  const instanced = o.isInstancedMesh ? (o as THREE.InstancedMesh) : null;
  const instances = instanced ? instanced.count : 1;
  // The ceiling's displacement lives in its vertex shader, which this rasteriser does not run, so
  // hoist it to its real height here or it paints the floor.
  const shaderOffset = new THREE.Matrix4();
  if (o.name === 'abyss-water-ceiling') shaderOffset.makeTranslation(0, CEILING_Y, 0);
  const instanceColour = new THREE.Color();
  for (let inst = 0; inst < instances; inst++) {
    if (instanced) {
      instanced.getMatrixAt(inst, tmp);
      tmp.premultiply(o.matrixWorld);
      if (instanced.instanceColor) {
        instanceColour.fromBufferAttribute(instanced.instanceColor, inst);
      } else instanceColour.setRGB(1, 1, 1);
    } else {
      tmp.copy(o.matrixWorld);
      instanceColour.setRGB(1, 1, 1);
    }
    tmp.premultiply(shaderOffset);
    const [cr, cg, cb] = colorOf(material, instanceColour);
    for (let i = 0; i < count; i += 3) {
      const ia = index ? index.getX(i) : i;
      const ib = index ? index.getX(i + 1) : i + 1;
      const ic = index ? index.getX(i + 2) : i + 2;
      v0.fromBufferAttribute(pos, ia).applyMatrix4(tmp);
      v1.fromBufferAttribute(pos, ib).applyMatrix4(tmp);
      v2.fromBufferAttribute(pos, ic).applyMatrix4(tmp);
      let r = cr;
      let g = cg;
      let b = cb;
      if (vertexColors) {
        r = vertexColors.getX(ia);
        g = vertexColors.getY(ia);
        b = vertexColors.getZ(ia);
        r *= cr + 0.15;
        g *= cg + 0.15;
        b *= cb + 0.15;
      }
      tris.push({
        ax: v0.x, ay: v0.y, az: v0.z,
        bx: v1.x, by: v1.y, bz: v1.z,
        cx: v2.x, cy: v2.y, cz: v2.z,
        r, g, b, alpha: baseAlpha, emissive, blend, order,
        membrane: o.name === 'abyss-water-ceiling',
      });
    }
  }
});

console.log('triangles:', tris.length);

// Opaque first, then additive, so transparent passes land on top.
tris.sort((a, b) => a.order - b.order);

interface Cam {
  name: string;
  eye: THREE.Vector3;
  target: THREE.Vector3;
  fov?: number;
}

const cams: Cam[] = [
  { name: 'valley', eye: new THREE.Vector3(22, 3.0, 30), target: new THREE.Vector3(-2, 13, -6), fov: 66 },
  { name: 'ground', eye: new THREE.Vector3(-4, 2.1, 9), target: new THREE.Vector3(8, 15, -12), fov: 74 },
  { name: 'up', eye: new THREE.Vector3(0, 2.4, 0), target: new THREE.Vector3(8, 24, 12), fov: 84 },
  { name: 'far', eye: new THREE.Vector3(-52, 4.5, 56), target: new THREE.Vector3(0, 15, 0), fov: 68 },
];

function render(cam: Cam): void {
  const fov = ((cam.fov ?? 58) * Math.PI) / 180;
  // Matrix4.lookAt builds a camera-to-world matrix; the view matrix is its inverse.
  const camToWorld = new THREE.Matrix4().lookAt(cam.eye, cam.target, new THREE.Vector3(0, 1, 0));
  camToWorld.setPosition(cam.eye);
  const view = camToWorld.clone().invert();
  const f = 1 / Math.tan(fov / 2);
  const near = 0.1;
  const aspect = W / H;
  const depth = new Float32Array(W * H).fill(Infinity);
  const px = new Float32Array(W * H * 3);
  // Sky gradient: teal vault, brighter towards the ceiling.
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const o = (y * W + x) * 3;
      const t = 1 - y / H;
      px[o] = 0.05 + t * 0.14;
      px[o + 1] = 0.16 + t * 0.34;
      px[o + 2] = 0.2 + t * 0.4;
    }
  }

  const sun = SUN_DIR.clone();
  const fogCol = new THREE.Color(0x1d6c7d);

  for (const tri of tris) {
    // Project the three vertices.
    const proj: Array<[number, number, number, number]> = [];
    let behind = 0;
    for (const [vx, vy, vz] of [
      [tri.ax, tri.ay, tri.az],
      [tri.bx, tri.by, tri.bz],
      [tri.cx, tri.cy, tri.cz],
    ]) {
      // world -> camera space, then perspective divide.
      const cz = new THREE.Vector3(vx, vy, vz).applyMatrix4(view);
      if (cz.z > -near) {
        behind++;
        break;
      }
      const ndcX = (f / aspect) * (cz.x / -cz.z);
      const ndcY = f * (cz.y / -cz.z);
      proj.push([(ndcX * 0.5 + 0.5) * W, (1 - (ndcY * 0.5 + 0.5)) * H, -cz.z, 1 / -cz.z]);
    }
    if (behind) continue;
    const [p0, p1, p2] = proj;
    // Face normal for shading.
    const e1 = new THREE.Vector3(tri.bx - tri.ax, tri.by - tri.ay, tri.bz - tri.az);
    const e2 = new THREE.Vector3(tri.cx - tri.ax, tri.cy - tri.ay, tri.cz - tri.az);
    const n = e1.clone().cross(e2).normalize();
    const shade = 0.35 + 0.65 * Math.max(0, n.dot(sun)) + 0.12 * Math.max(0, n.y);
    // Cheap caustic web on upward faces.
    const cxw = (tri.ax + tri.bx + tri.cx) / 3;
    const cyw = (tri.ay + tri.by + tri.cy) / 3;
    const czw = (tri.az + tri.bz + tri.cz) / 3;
    const caustic =
      Math.pow(
        Math.abs(
          Math.sin(cxw * 0.5 + Math.sin(czw * 0.43) * 2.0 + 2.0) * Math.sin(czw * 0.44 - cyw * 0.2)
        ),
        6
      ) * 1.5;
    const up = Math.max(0, n.y);
    let r = tri.r * shade + caustic * up * 0.5;
    let g = tri.g * shade + caustic * up * 0.55;
    let b = tri.b * shade + caustic * up * 0.5;
    // Fog with distance.
    const dist = Math.hypot(cxw - cam.eye.x, cyw - cam.eye.y, czw - cam.eye.z);
    const fog = 1 - Math.exp(-dist * 0.0042);
    r = r * (1 - fog) + fogCol.r * fog;
    g = g * (1 - fog) + fogCol.g * fog;
    b = b * (1 - fog) + fogCol.b * fog;
    // The membrane's look depends on the view angle, which this rasteriser does not evaluate in the
    // shader — so approximate it here: bright inside Snell's window, deep sea outside.
    if (tri.membrane) {
      const toEye = new THREE.Vector3(cam.eye.x - cxw, cam.eye.y - cyw, cam.eye.z - czw).normalize();
      const cosA = Math.max(0, -toEye.y);
      const window = Math.min(1, Math.max(0, (cosA - 0.6) / 0.1));
      const sunAlign = Math.max(0, toEye.dot(sun));
      const glow = Math.pow(sunAlign, 7) * 0.45 + Math.pow(sunAlign, 160) * 3.2;
      const shallow = new THREE.Color(0x51c2d6);
      const deep = new THREE.Color(0x07303c);
      const sky = shallow.clone().lerp(new THREE.Color(0xfff0cf), Math.min(1, sunAlign * 1.4));
      const c2 = deep.clone().lerp(sky, window);
      r = c2.r + glow * 0.9;
      g = c2.g + glow * 0.85;
      b = c2.b + glow * 0.7;
    }
    if (tri.emissive) {
      r += tri.r * tri.emissive;
      g += tri.g * tri.emissive;
      b += tri.b * tri.emissive;
    }

    const minX = Math.max(0, Math.floor(Math.min(p0[0], p1[0], p2[0])));
    const maxX = Math.min(W - 1, Math.ceil(Math.max(p0[0], p1[0], p2[0])));
    const minY = Math.max(0, Math.floor(Math.min(p0[1], p1[1], p2[1])));
    const maxY = Math.min(H - 1, Math.ceil(Math.max(p0[1], p1[1], p2[1])));
    if (maxX < minX || maxY < minY) continue;
    const area = (p1[0] - p0[0]) * (p2[1] - p0[1]) - (p2[0] - p0[0]) * (p1[1] - p0[1]);
    if (Math.abs(area) < 1e-7) continue;
    const inv = 1 / area;
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const px0 = x + 0.5;
        const py0 = y + 0.5;
        const w0 = ((p1[0] - px0) * (p2[1] - py0) - (p2[0] - px0) * (p1[1] - py0)) * inv;
        const w1 = ((p2[0] - px0) * (p0[1] - py0) - (p0[0] - px0) * (p2[1] - py0)) * inv;
        const w2 = 1 - w0 - w1;
        if (w0 < 0 || w1 < 0 || w2 < 0) continue;
        const z = w0 * p0[2] + w1 * p1[2] + w2 * p2[2];
        const idx = y * W + x;
        if (tri.blend === 'opaque') {
          if (z >= depth[idx]) continue;
          depth[idx] = z;
          const o = idx * 3;
          px[o] = r;
          px[o + 1] = g;
          px[o + 2] = b;
        } else if (z >= depth[idx]) {
          continue;
        } else if (tri.blend === 'add') {
          const o = idx * 3;
          px[o] += r * tri.alpha * 0.6;
          px[o + 1] += g * tri.alpha * 0.6;
          px[o + 2] += b * tri.alpha * 0.6;
        } else {
          const o = idx * 3;
          px[o] = px[o] * (1 - tri.alpha) + r * tri.alpha;
          px[o + 1] = px[o + 1] * (1 - tri.alpha) + g * tri.alpha;
          px[o + 2] = px[o + 2] * (1 - tri.alpha) + b * tri.alpha;
        }
      }
    }
  }

  // Tone map and encode.
  const out = Buffer.alloc(H * (W * 3 + 1));
  for (let y = 0; y < H; y++) {
    out[y * (W * 3 + 1)] = 0;
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 3;
      const o = y * (W * 3 + 1) + 1 + x * 3;
      for (let c = 0; c < 3; c++) {
        const v = px[i + c];
        const tm = (v * (2.51 * v + 0.03)) / (v * (2.43 * v + 0.59) + 0.14);
        out[o + c] = Math.max(0, Math.min(255, Math.round(Math.pow(Math.max(tm, 0), 1 / 2.2) * 255)));
      }
    }
  }
  writePng(`${outDir}/abyss-${cam.name}.png`, W, H, out);
  console.log('wrote', `${outDir}/abyss-${cam.name}.png`);
}

function writePng(path: string, w: number, h: number, rawRows: Buffer): void {
  const crcTable = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crcTable[n] = c >>> 0;
  }
  const crc = (buf: Buffer): number => {
    let c = 0xffffffff;
    for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type: string, data: Buffer): Buffer => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const typeBuf = Buffer.from(type, 'ascii');
    const crcBuf = Buffer.alloc(4);
    crcBuf.writeUInt32BE(crc(Buffer.concat([typeBuf, data])));
    return Buffer.concat([len, typeBuf, data, crcBuf]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const png = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(rawRows)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
  writeFileSync(path, png);
}

for (const cam of cams) render(cam);
