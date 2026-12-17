import * as THREE from 'three';
import { C } from '../core/materials.js';
import { Part, V } from '../core/builder.js';
import { fbm2, ridged2, noise2, clamp, smoothstep, mix } from '../core/noise.js';

/** Height-field terrain built as a flat-shaded, vertex-coloured mesh. */
export function buildTerrain(opts) {
  const {
    size = 620,
    segments = 300,
    height,
    color,
    material,
    name = 'terrain',
  } = opts;

  const geo = new THREE.PlaneGeometry(size, size, segments, segments);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = height(x, z);
    pos.setY(i, y);
    const out = color(x, z, y, c) || c;
    colors[i * 3] = out.r;
    colors[i * 3 + 1] = out.g;
    colors[i * 3 + 2] = out.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const mesh = new THREE.Mesh(geo, material);
  mesh.name = name;
  mesh.receiveShadow = true;
  return mesh;
}

/** Wind ripples + dune fields for the desert floor. */
export function desertHeightFactory(center = { x: 0, z: 0 }, mounds = []) {
  return (x, z) => {
    const dx = x - center.x;
    const dz = z - center.z;
    const dist = Math.hypot(dx, dz);

    // broad dune sea, flattened near the wreck so the hull stays legible
    const amp = 3.5 + 15 * smoothstep(45, 165, dist);
    const dune = ridged2(x * 0.0042 + 8.5, z * 0.0038 - 2.2, 4) * amp;
    const swell = fbm2(x * 0.012, z * 0.012, 3) * 2.4;
    const base = 0.15;

    // hollow the wreck sits in
    const crater = -2.9 * smoothstep(34, 4, dist) + -0.6 * smoothstep(70, 30, dist);

    // wind ripples following the prevailing wind
    const warp = fbm2(x * 0.03, z * 0.03, 2) * 4.0;
    const ripple =
      Math.sin(x * 0.62 + warp) * 0.14 +
      Math.sin(x * 1.55 + z * 0.22 + warp * 1.7) * 0.06;

    let h = base + dune + swell + ripple + crater;

    // sand drifts piled against the wreck
    for (const m of mounds) {
      const d = Math.hypot(x - m.x, z - m.z);
      h += m.h * Math.exp(-(d * d) / (2 * m.r * m.r));
    }
    return h;
  };
}

export function desertColor(x, z, y) {
  const c = new THREE.Color();
  const ripple = fbm2(x * 0.7, z * 0.7, 2);
  const patch = fbm2(x * 0.05, z * 0.05, 3);
  c.copy(C.sand).lerp(C.sandShade, clamp(0.25 + ripple * 0.5 + patch * 0.35, 0, 1));
  const slope = Math.abs(noise2(x * 0.9, z * 0.9) - 0.5) * 0.2;
  c.multiplyScalar(0.86 + slope + patch * 0.16);
  return c;
}

/** Soft abyssal sediment with current ripples and silt patches. */
export function seabedHeightFactory(center = { x: 0, z: 0 }, mounds = []) {
  return (x, z) => {
    const dx = x - center.x, dz = z - center.z;
    const dist = Math.hypot(dx, dz);
    const ripple = Math.sin(x * 0.35 + Math.sin(z * 0.06) * 3.0) * 0.22 +
      Math.sin(x * 1.1 + z * 0.5) * 0.08;
    const moundsNoise = fbm2(x * 0.02 + 4, z * 0.02 - 7, 3) * 4.5;
    const basin = -3.0 * smoothstep(60, 8, dist);
    const far = smoothstep(120, 220, dist) * 9;
    let h = ripple + moundsNoise + basin + far - 1.2;
    for (const m of mounds) {
      const d = Math.hypot(x - m.x, z - m.z);
      h += m.h * Math.exp(-(d * d) / (2 * m.r * m.r));
    }
    return h;
  };
}

export function seabedColor(x, z, y) {
  const c = new THREE.Color();
  const patch = fbm2(x * 0.06, z * 0.06, 3);
  const fine = fbm2(x * 0.5, z * 0.5, 2);
  c.copy(C.seabed).lerp(C.seabedDark, clamp(0.2 + patch * 0.6, 0, 1));
  c.lerp(C.algae, clamp(patch * 0.35 - 0.05, 0, 0.3));
  c.multiplyScalar(0.9 + fine * 0.18);
  return c;
}

/** Rounded sand/silt drifts as separate meshes (burial around hull bottoms). */
export function buildMound(opts) {
  const { x, z, radius = 6, height = 1.2, colorHex = C.sand, squash = 0.55, seed = 1 } = opts;
  const part = new Part();
  const rings = 10, segs = 24;
  const col = colorHex.clone();
  for (let i = 0; i < rings; i++) {
    const r0 = radius * (i / rings);
    const r1 = radius * ((i + 1) / rings);
    const h0 = height * Math.cos((i / rings) * Math.PI * 0.5) ** 1.5;
    const h1 = height * Math.cos(((i + 1) / rings) * Math.PI * 0.5) ** 1.5;
    for (let j = 0; j < segs; j++) {
      const a0 = (j / segs) * Math.PI * 2;
      const a1 = ((j + 1) / segs) * Math.PI * 2;
      const p = (r, a, h) => V(
        x + Math.cos(a) * r,
        h * squash + Math.sin(a * 2 + seed) * 0.06,
        z + Math.sin(a) * r
      );
      const c0 = col.clone().multiplyScalar(0.9 + noise2(i * 2, j * 1.3) * 0.2);
      part.quad(p(r0, a0, h0), p(r1, a0, h1), p(r1, a1, h1), p(r0, a1, h0), c0);
    }
  }
  const mesh = new THREE.Mesh(part.toGeometry(), opts.material);
  mesh.name = 'sand-drift';
  mesh.receiveShadow = true;
  mesh.castShadow = true;
  return mesh;
}
