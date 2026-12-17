import * as THREE from 'three';
import { fbm2D, warp2D } from '../noise.js';
import { flatMat, PAL } from '../materials.js';

/**
 * Noise-displaced ground surfaces: rolling desert dunes or rippled seabed.
 * High segment counts + flat shading give a faceted, organic look — no
 * blocky heightmap steps.
 */
export function buildTerrain(opts = {}) {
  const {
    size = 260,
    segments = 190,
    amplitude = 6.5,
    seed = 3,
    ripple = 0.22,
    rippleFreq = 0.32,
    ridged = false,
    color = PAL.sand,
    roughness = 0.96,
    metalness = 0.0,
    warp = 2.2,
    baseFreq = 0.011,
    moundAt = [],   // [{x, z, radius, height}] extra local mounds
  } = opts;

  const geo = new THREE.PlaneGeometry(size, size, segments, segments);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const [wx, wz] = warp2D(x * baseFreq, z * baseFreq, warp, seed);
    let h = fbm2D(wx, wz, 5, seed);
    if (ridged) h = 1 - Math.abs(h * 2 - 1);
    h = Math.pow(h, ridged ? 1.25 : 1.55) * amplitude;
    // wind / current ripples
    h += ripple * Math.sin(x * rippleFreq + fbm2D(x * 0.05, z * 0.05, 2, seed + 5) * 6.0)
       * Math.cos(z * rippleFreq * 0.35 + 1.3);
    for (const m of moundAt) {
      const d = Math.hypot(x - m.x, z - m.z) / m.radius;
      if (d < 1) h += m.height * Math.pow(Math.cos(d * Math.PI * 0.5), 2);
    }
    pos.setY(i, h);
  }

  geo.computeVertexNormals();
  return new THREE.Mesh(geo, flatMat(color, { roughness, metalness }));
}

/** Flattened noise blob — sand piles against hulls, mud banks, rock bases. */
export function buildMound({ radius = 4, height = 1.2, seed = 1, color = PAL.sandDark, detail = 3 }) {
  const geo = new THREE.IcosahedronGeometry(radius, detail);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n = 0.72 + fbm2D(v.x * 0.55 + seed, v.z * 0.55 + seed * 1.7, 3, seed) * 0.55;
    v.multiplyScalar(n);
    pos.setXYZ(i, v.x, v.y * (height / radius), v.z);
  }
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, flatMat(color, { roughness: 0.98 }));
}
