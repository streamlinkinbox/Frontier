// Software rasteriser used for QA previews of the procedural geometry.
// Flat-shaded, vertex-coloured, z-buffered. No textures, no AI imagery.
import * as THREE from 'three';
import { PNG } from 'pngjs';
import fs from 'node:fs';
import path from 'node:path';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export function renderObject(root, opts = {}) {
  const W = opts.width || 960;
  const H = opts.height || 640;
  const SS = opts.ss || 2;
  const w = W * SS;
  const h = H * SS;

  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  const radius = Math.max(size.length() * 0.5, 1);

  const az = (opts.azimuth ?? 35) * Math.PI / 180;
  const el = (opts.elevation ?? 22) * Math.PI / 180;
  const dist = opts.distance ?? radius / Math.tan(((opts.fov ?? 38) * Math.PI / 180) / 2) * (opts.zoom ?? 1.0);
  let eye = new THREE.Vector3(
    center.x + Math.cos(el) * Math.sin(az) * dist,
    center.y + Math.sin(el) * dist,
    center.z + Math.cos(el) * Math.cos(az) * dist
  );
  const target = opts.target ? new THREE.Vector3(...opts.target) : center;
  if (opts.eye) eye = new THREE.Vector3(...opts.eye);
  const aim = opts.aim ? new THREE.Vector3(...opts.aim) : target;
  const fwd = aim.clone().sub(eye).normalize();
  const right = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0)).normalize();
  const up = new THREE.Vector3().crossVectors(right, fwd).normalize();

  const focal = (h * 0.5) / Math.tan(((opts.fov ?? 38) * Math.PI / 180) / 2);
  const zbuf = new Float32Array(w * h).fill(Infinity);
  const rgb = new Float32Array(w * h * 3);
  const bg = opts.background || [0.52, 0.6, 0.66];
  for (let i = 0; i < w * h; i++) {
    rgb[i * 3] = bg[0];
    rgb[i * 3 + 1] = bg[1];
    rgb[i * 3 + 2] = bg[2];
  }

  const L1 = new THREE.Vector3(0.55, 0.78, 0.35).normalize();
  const L2 = new THREE.Vector3(-0.7, 0.15, -0.45).normalize();
  const ambient = opts.ambient ?? 0.34;

  const tri = new THREE.Vector3();
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const vp = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const cols = [new THREE.Color(), new THREE.Color(), new THREE.Color()];

  let drawn = 0;
  root.traverse((obj) => {
    if (!obj.isMesh) return;
    if (opts.filter && !opts.filter(obj)) return;
    const geo = obj.geometry;
    const pos = geo.attributes.position;
    const col = geo.attributes.color;
    if (!pos) return;
    const m = obj.matrixWorld;
    const count = pos.count;
    for (let i = 0; i < count; i += 3) {
      for (let k = 0; k < 3; k++) {
        vp[k].fromBufferAttribute(pos, i + k).applyMatrix4(m);
      }
      e1.subVectors(vp[1], vp[0]);
      e2.subVectors(vp[2], vp[0]);
      tri.crossVectors(e1, e2);
      if (tri.lengthSq() < 1e-12) continue;
      tri.normalize();
      // backface cull in screen space handled by winding test below
      const toEye = eye.clone().sub(vp[0]).normalize();
      const facing = tri.dot(toEye);
      // simple backface cull for closed-ish surfaces
      if (facing < 0 && !opts.noCull) {
        tri.negate();
      }
      // project
      let zsum = 0;
      const sx = [0, 0, 0], sy = [0, 0, 0], sz = [0, 0, 0];
      let visible = true;
      for (let k = 0; k < 3; k++) {
        const rel = vp[k].clone().sub(eye);
        const zc = rel.dot(fwd);
        if (zc < 0.05) { visible = false; break; }
        const xc = rel.dot(right);
        const yc = rel.dot(up);
        sx[k] = w * 0.5 + (xc / zc) * focal;
        sy[k] = h * 0.5 - (yc / zc) * focal;
        sz[k] = zc;
        zsum += zc;
        if (col) cols[k].fromBufferAttribute(col, i + k);
        else cols[k].setRGB(0.7, 0.7, 0.7);
      }
      if (!visible) continue;

      // shade
      const ndl1 = Math.max(0, tri.dot(L1));
      const ndl2 = Math.max(0, tri.dot(L2));
      const shade = opts.flatLight ? 1.0 : ambient + ndl1 * 0.78 + ndl2 * 0.22;
      const r = clamp((cols[0].r + cols[1].r + cols[2].r) / 3 * shade, 0, 1.6);
      const g = clamp((cols[0].g + cols[1].g + cols[2].g) / 3 * shade, 0, 1.6);
      const b = clamp((cols[0].b + cols[1].b + cols[2].b) / 3 * shade, 0, 1.6);

      const minX = Math.max(0, Math.floor(Math.min(sx[0], sx[1], sx[2])));
      const maxX = Math.min(w - 1, Math.ceil(Math.max(sx[0], sx[1], sx[2])));
      const minY = Math.max(0, Math.floor(Math.min(sy[0], sy[1], sy[2])));
      const maxY = Math.min(h - 1, Math.ceil(Math.max(sy[0], sy[1], sy[2])));
      if (maxX < 0 || minX >= w || maxY < 0 || minY >= h) continue;

      const d0x = sx[1] - sx[0], d0y = sy[1] - sy[0];
      const d1x = sx[2] - sx[0], d1y = sy[2] - sy[0];
      const denom = d0x * d1y - d1x * d0y;
      if (Math.abs(denom) < 1e-9) continue;
      const invDen = 1 / denom;
      const iz0 = 1 / sz[0], iz1 = 1 / sz[1], iz2 = 1 / sz[2];
      for (let y = minY; y <= maxY; y++) {
        for (let x = minX; x <= maxX; x++) {
          const px = x + 0.5 - sx[0];
          const py = y + 0.5 - sy[0];
          const a = (px * d1y - d1x * py) * invDen;
          const b2 = (d0x * py - px * d0y) * invDen;
          const c = 1 - a - b2;
          if (a < -0.0001 || b2 < -0.0001 || c < -0.0001) continue;
          const idx = y * w + x;
          const iz = a * iz1 + b2 * iz2 + c * iz0;
          const zz = 1 / iz;
          if (zz < zbuf[idx]) {
            zbuf[idx] = zz;
            rgb[idx * 3] = r;
            rgb[idx * 3 + 1] = g;
            rgb[idx * 3 + 2] = b;
          }
        }
      }
      drawn++;
    }
  });

  // downsample with simple gamma-ish tonemap
  const png = new PNG({ width: W, height: H });
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      let r = 0, g = 0, b = 0;
      for (let dy = 0; dy < SS; dy++) {
        for (let dx = 0; dx < SS; dx++) {
          const idx = ((y * SS + dy) * w + (x * SS + dx)) * 3;
          r += rgb[idx]; g += rgb[idx + 1]; b += rgb[idx + 2];
        }
      }
      const n = SS * SS;
      const tone = (v) => Math.round(255 * Math.pow(clamp(v / n, 0, 1), 1 / 2.2));
      const o = (y * W + x) * 4;
      png.data[o] = tone(r);
      png.data[o + 1] = tone(g);
      png.data[o + 2] = tone(b);
      png.data[o + 3] = 255;
    }
  }

  if (opts.out) {
    const dir = path.dirname(opts.out);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(opts.out, PNG.sync.write(png));
  }
  return { png, drawn, radius };
}
