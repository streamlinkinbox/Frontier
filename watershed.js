// Two graded reaches join three level basins. Z increases downstream.
import { smoothstep } from "./rock2/SpatialNoise3D.js";
export function watershed(n, phase) {
  const stage = (z) =>
    3 + 8 * (1 - smoothstep(-71, 78, z)) - 6 * smoothstep(131, 273, z);
  const basins = [0, -640 + 52 * Math.sin(phase), 518 + 51 * Math.cos(phase)];
  const basin = (x) => (x < -135 ? basins[1] : x > 440 ? basins[2] : 0);
  const center = (z, offset = 0) =>
    offset +
    157 +
    smoothstep(3, 46, Math.abs(z - 104)) *
      (27 * Math.sin(z * 0.039 + phase + offset * 0.08) +
        15 * n(z * 0.015, 9 + offset) +
        0.11 * Math.abs(z - 104));
  const lake = (x, z, c, w, l) =>
    Math.hypot(((x - center(c, basin(x))) * l) / w, z - c) - l;
  function shore(x, z) {
    const b = basin(x);
    if (x - b < 36 || x - b > 350 || z < -207 || z > 414) return 120;
    const offset = x - center(z, b),
      width = 7.8 + 2.3 * n(0.043 * z, b + 1);
    // Secondary channels diverge around sandbars and return to the same grade.
    const fork = (lo, hi, side) => {
      const t = Math.max(0, Math.min(1, (z - lo) / (hi - lo)));
      return (
        Math.hypot(
          offset -
            side * (28 + 4 * Math.sin(phase + b)) * Math.sin(t * Math.PI),
          Math.max(0, lo - z, z - hi),
        ) -
        4.9 -
        1.4 * n(z * 0.035, 6 + b)
      );
    };
    const stream = Math.min(
      Math.hypot(offset, Math.max(0, -109 - z, z - 308)) - width,
      fork(-58, 64, 1),
      fork(142, 265, -1),
    );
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

        const d = shore(x, z);
        if (d > 57) continue;
        const id = i + j * size,
          bed =
            stage(z) +
            Math.max(-4.3, d * (d < 0 ? 0.29 : 0.165)) +
            0.19 * n(x * 0.19, z * 0.21);
        h[id] = bed + (h[id] - bed) * smoothstep(11, 48, d);
      }
    }
  }
  return { basins, basin, center, stage, shore, carve };
}
