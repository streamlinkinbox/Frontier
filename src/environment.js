// ---------------------------------------------------------------------------
// environment.js — terrain mesh, instanced trees, water quad, sky palette.
// ---------------------------------------------------------------------------

import { MeshBuilder, MODE_PLAIN, MODE_TINT } from './geo.js';
import { terrainHeightJS, terrainSlopeJS } from './terrainField.js';
import { mulberry32 } from './rng.js';
import { col, clamp, lerp, smoothstep } from './math.js';

export const WATER_Y = 0.0;

// ---------------------------------------------------------------------------
// Terrain mesh (heights come from the exact same field the water shader uses)
// ---------------------------------------------------------------------------

export function buildTerrainMesh(seed) {
  const X0 = -3600, X1 = 3600, Z0 = -2800, Z1 = 2800, STEP = 24;
  const nx = Math.round((X1 - X0) / STEP) + 1;
  const nz = Math.round((Z1 - Z0) / STEP) + 1;
  const mb = new MeshBuilder();
  const H = new Float32Array(nx * nz);
  const white = [1, 1, 1, MODE_PLAIN];

  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const x = X0 + i * STEP, z = Z0 + j * STEP;
      H[j * nx + i] = terrainHeightJS(x, z);
    }
  }
  // vertices with normals from central differences of the same field
  const e = 7;
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const x = X0 + i * STEP, z = Z0 + j * STEP;
      const h = H[j * nx + i];
      const hx = terrainHeightJS(x + e, z) - terrainHeightJS(x - e, z);
      const hz = terrainHeightJS(x, z + e) - terrainHeightJS(x, z - e);
      const n = [
        -hx / (2 * e), 1, -hz / (2 * e),
      ];
      const l = Math.hypot(n[0], n[1], n[2]);
      mb.pos.push(x, h, z);
      mb.nrm.push(n[0] / l, n[1] / l, n[2] / l);
      mb.col.push(1, 1, 1, 0);
      if (x < mb.min[0]) mb.min[0] = x;
      if (x > mb.max[0]) mb.max[0] = x;
      if (z < mb.min[2]) mb.min[2] = z;
      if (z > mb.max[2]) mb.max[2] = z;
      mb.min[1] = Math.min(mb.min[1], h);
      mb.max[1] = Math.max(mb.max[1], h);
    }
  }
  for (let j = 0; j < nz - 1; j++) {
    for (let i = 0; i < nx - 1; i++) {
      const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
      mb.idx.push(a, c, b, b, c, d);
    }
  }
  return mb;
}

// ---------------------------------------------------------------------------
// Trees (instanced; trunk untinted, foliage tinted per instance)
// ---------------------------------------------------------------------------

export function buildTreeMesh() {
  const mb = new MeshBuilder();
  const brown = [0.16, 0.10, 0.06, MODE_PLAIN];
  const leaf = [1, 1, 1, MODE_TINT];
  mb.addCylinder([0, 0, 0], [0, 3.0, 0], 0.34, 0.20, 6, brown, false);
  mb.addCylinder([0, 2.2, 0], [0, 6.4, 0], 2.5, 0.05, 7, leaf, true);
  mb.addCylinder([0, 4.6, 0], [0, 8.6, 0], 1.8, 0.05, 7, leaf, true);
  return mb;
}

export function scatterTrees(seed, count = 520) {
  const rnd = mulberry32(seed ^ 0x51ee5eed);
  const out = []; // {x,y,z,scale,r,g,b}
  let attempts = 0;
  while (out.length < count && attempts < count * 40) {
    attempts++;
    const x = rnd.range(-3450, 3450);
    const z = rnd.range(-2650, 2650);
    const h = terrainHeightJS(x, z);
    if (h < 9 || h > 238) continue;
    if (terrainSlopeJS(x, z) > 0.62) continue;
    if (Math.abs(z) < 46 && Math.abs(x) > 760) continue; // keep the road corridor clear
    if (Math.abs(x - 0) < 1 && Math.abs(z) < 60) continue;
    const g = rnd.range(0.75, 1.9);
    out.push({
      x, y: h - 0.4, z, scale: g,
      r: rnd.range(0.05, 0.11), g2: rnd.range(0.10, 0.20), b: rnd.range(0.03, 0.07),
      rot: rnd.range(0, Math.PI * 2),
    });
  }
  return out;
}

export function treeInstancesBuffer(trees) {
  const buf = new Float32Array(trees.length * 20);
  trees.forEach((t, i) => {
    const o = i * 20;
    const c = Math.cos(t.rot) * t.scale, s = Math.sin(t.rot) * t.scale;
    buf[o + 0] = c; buf[o + 1] = 0; buf[o + 2] = -s; buf[o + 3] = 0;
    buf[o + 4] = 0; buf[o + 5] = t.scale; buf[o + 6] = 0; buf[o + 7] = 0;
    buf[o + 8] = s; buf[o + 9] = 0; buf[o + 10] = c; buf[o + 11] = 0;
    buf[o + 12] = t.x; buf[o + 13] = t.y; buf[o + 14] = t.z; buf[o + 15] = 1;
    buf[o + 16] = t.r; buf[o + 17] = t.g2; buf[o + 18] = t.b; buf[o + 19] = 0;
  });
  return buf;
}

export const treeMaterial = {
  albedo: [1, 1, 1], emissive: [0, 0, 0], roughness: 0.9, metallic: 0.0,
  useVertexColor: true, useInstanceColor: true,
};

// ---------------------------------------------------------------------------
// Water quad
// ---------------------------------------------------------------------------

export function buildWaterQuad(size = 20000) {
  const mb = new MeshBuilder();
  const h = size / 2;
  mb.addQuadFlat([-h, WATER_Y, -h], [h, WATER_Y, -h], [h, WATER_Y, h], [-h, WATER_Y, h], [0, 1, 0], [1, 1, 1, MODE_PLAIN]);
  return mb;
}

export const waterMaterial = { roughness: 0.08, metallic: 0.0 };

// ---------------------------------------------------------------------------
// Sky / sun / fog palette as a function of sun elevation
// ---------------------------------------------------------------------------

const mixc = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

export const SUN_AZIMUTH = (315 * Math.PI) / 180;

export function skyPalette(elevDeg) {
  const t = smoothstep(6, 46, elevDeg);          // 0 = low sun, 1 = high sun
  const el = (elevDeg * Math.PI) / 180;
  const sunDir = [
    Math.cos(el) * Math.sin(SUN_AZIMUTH),
    Math.sin(el),
    Math.cos(el) * Math.cos(SUN_AZIMUTH),
  ];
  const sunColor = mixc(col('#ff9a55'), col('#fff3e2'), t);
  const zenith = mixc(col('#31406e'), col('#2e63cc'), t);
  const horizon = mixc(col('#ff9e63'), col('#b9d3ee'), t);
  const sunIntensity = 2.0 + 2.2 * t;
  const fog = mixc(mixc(horizon, zenith, 0.22), [0.5, 0.5, 0.5], 0.06);
  const ambientTop = mixc(col('#20283f'), col('#5f79a8'), t);
  const ambientBottom = mixc(col('#241d16'), col('#3a382f'), t);
  return { sunDir, sunColor, sunIntensity, zenith, horizon, fog, ambientTop, ambientBottom, t };
}