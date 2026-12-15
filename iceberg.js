import * as T from "three";
import { createNoise2D } from "simplex-noise";
import { createRng } from "./rock2/SpatialNoise3D.js";
const { sin, cos, PI, abs, max, exp } = Math;
// Perimeter loft: submerged keel, melt notch, fracture scarp and broken snow cornice.
export function iceberg(seed, n = 32, water = -0.54) {
  const rand = createRng(seed).float,
    N = createNoise2D(rand),
    tilt = (rand() - 0.5) * 0.84,
    az = rand() * PI * 2,
    taper = 0.08 + rand() * 0.38,
    flat = rand() < 0.29;
  const joints = Array.from({ length: 4 + Math.floor(rand() * 6) }, () => [
    rand() * 6.28,
    0.025 + rand() * 0.052,
    0.11 + rand() * 0.25,
  ]);
  const rings = [
    [-1.46, 0.015],
    [-1.18, 0.68],
    [-0.85, 1.04],
    [water - 0.07, 1],
    [water, 0.89],
    [water + 0.052, 0.955],
    [-0.25, 0.99],
    [0.06, 0.96],
    [0.39, 0.94],
    [0.68, 0.92],
    [0.91, 0.9],
    [1, 0.875],
    [1.025, 0.8],
    [1.04, 0.62],
    [1.05, 0.4],
    [1.06, 0.18],
    [1.06, 0.001],
  ];
  const xyz = [],
    rgb = [],
    index = [];
  for (let j = 0; j < rings.length; j++)
    for (let i = 0; i < n; i++) {
      const [t, r] = rings[j],
        a = (2 * PI * i) / n,
        x = cos(a),
        z = sin(a),
        up = max(0, t),
        edge = max(0, 1 - (1 - r) ** 2);
      let split = 0;
      for (const [at, w, d] of joints)
        split = max(
          split,
          d * exp(-abs(2 * sin((a - at + t * 0.066) / 2)) / w),
        );
      const rib = N(3 * x + 0.19 * t, 3 * z - 0.18 * t),
        fine = N(x * 12 + t, z * 12 + 0.3 * t),
        warp = 0.093 * rib + 0.038 * fine + 0.042 * N(x * 6 + t * 2, z * 6);
      const radius =
        r * (1 + warp - split * (0.46 + 0.72 * up) - taper * up ** 2);
      const crown = flat
        ? 0.91 + 0.08 * rib
        : 0.8 +
          tilt * cos(a - az) * r +
          0.18 * N(x * r * 2, z * r * 2) +
          0.14 * abs(N(x * r * 4, z * r * 4));
      const Y =
        t + up * (crown - 1) - split * up ** 2 * edge + 0.024 * edge * fine;
      xyz.push(
        radius * x + up * 0.15 * cos(az),
        Y,
        radius * z + up * 0.15 * sin(az),
      );
      const c = new T.Color(0x15668c).lerp(
        new T.Color(0xa6ddef),
        Math.min(
          1,
          max(0, 0.54 + 0.31 * rib + 0.17 * fine + 0.22 * t - 2 * split),
        ),
      );
      if (j >= 11)
        c.lerp(new T.Color(0xf5fcff), Math.min(0.97, (j - 10) * 0.47));
      c.multiplyScalar(max(0.27, 1 - 1.85 * split) * (j === 4 ? 0.49 : 1));
      rgb.push(c.r, c.g, c.b);
      const k = j * n + i,
        l = j * n + ((i + 1) % n);
      if (j) index.push(k - n, k, l, l, l - n, k - n);
    }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
