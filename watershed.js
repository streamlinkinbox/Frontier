// Two graded reaches join three level basins. Z increases downstream.
import { smoothstep } from "./rock2/SpatialNoise3D.js";
export function watershed(n, phase) {
  const stage = (z) =>
    3 + 8 * (1 - smoothstep(-71, 78, z)) - 6 * smoothstep(131, 273, z);
  const center = (z) =>
    157 +
    smoothstep(3, 46, Math.abs(z - 104)) *
      (27 * Math.sin(z * 0.044 + phase) +
        15 * n(z * 0.023, 9) +
        0.11 * Math.abs(z - 104));
  const lake = (x, z, c, w, l) =>
    Math.hypot(((x - center(c)) * l) / w, z - c) - l;
  function shore(x, z) {
    if (x < 36 || x > 350 || z < -207 || z > 414) return 120;
    const offset = x - center(z),
      width = 6.5 + 2.1 * n(0.043 * z, 1);
    const stream = Math.hypot(offset, Math.max(0, -109 - z, z - 308)) - width;
    const pools = Math.min(
      lake(x, z, -108, 35, 30),
      lake(x, z, 104, 29, 19),
      lake(x, z, 311, 43, 33),
    );
    const k = Math.max(0, 6 - Math.abs(stream - pools));
    return (
      Math.min(stream, pools) -
      (k * k) / 24 +
      1.55 * n(x * 0.063, z * 0.063) +
      0.54 * n(x * 0.155, z * 0.155)
    );
  }
  function carve(h, size, step) {
    const half = (size - 1) * step * 0.5;
    for (let j = 0; j < size; j++) {
      const z = j * step - half;
      if (z < -207 || z > 414) continue;
      for (let i = 0; i < size; i++) {
        const x = i * step - half;
        if (x < 36 || x > 350) continue;
        const d = shore(x, z);
        if (d > 57) continue;
        const id = i + j * size,
          bed =
            stage(z) +
            Math.max(-4.3, d * (d < 0 ? 0.29 : 0.165)) +
            0.19 * n(x * 0.19, z * 0.21);
        h[id] = bed + (h[id] - bed) * smoothstep(17, 57, d);
      }
    }
  }
  return { center, stage, shore, carve };
}
