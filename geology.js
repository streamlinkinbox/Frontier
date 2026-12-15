import { createNoise3D } from "simplex-noise";
import { smin, smax, createRng } from "./rock2/SpatialNoise3D.js";
import { evaluateSparseSdf } from "./rock2/SparseSdfBrickGrid.js";
import {
  extractDualContourMesh,
  removeFloatingSpeckles,
  taubinSmoothCreasePreserving,
} from "./rock2/QefDualContour.js";
const { sin, cos, sqrt, abs } = Math;
export function geology(seed) {
  const rng = createRng(seed),
    n = createNoise3D(rng.float),
    phase = rng.range(0, 6),
    bend = rng.range(8, 11),
    shaft = rng.range(-82, -61);
  const floor = (x, z) =>
    0.94 * n(0.064 * x, 0.055 * z, 7) +
    0.26 * n(0.23 * x, 0.23 * z, 4) +
    0.09 * n(x * 0.83, z * 0.83, 8) -
    0.3;
  const axis = (z) => [
    bend * sin(z * 0.093) +
      3.3 * sin(z * 0.177 + phase) * Math.min(1, abs(z) * 0.063),
    6.4 + 1.65 * sin(z * 0.104 + phase) + 0.64 * sin(z * 0.29),
  ];
  const wellX = axis(shaft)[0];
  function macro(x, y, z) {
    const [u, v] = axis(z),
      dx = x - u,
      dy = y - v;
    const ridge = x - u * 0.63;
    const end = Math.max(0, z + 10, -137 - z);
    const d =
      sqrt(ridge * ridge * 0.68 + (y - 1) ** 2 + end * end * 0.78) -
      15.7 -
      0.93 * sin(z * 0.13 + phase);
    const main =
      sqrt(dx * dx * 0.49 + dy * dy) - 4.52 - 0.57 * sin(z * 0.27 + phase);
    const side =
      sqrt(
        (z + 28 + sin(0.28 * x) * 3) ** 2 * 0.72 + (y - 6 - sin(x * 0.43)) ** 2,
      ) - 3.32;
    const chamber =
      sqrt((x - wellX) ** 2 * 0.52 + (z - shaft) ** 2 * 0.38 + (y - 7) ** 2) -
      7.26;
    const well =
      sqrt((x - wellX + 0.23 * (y - 5)) ** 2 + (z - shaft) ** 2) - 3.6;
    // A second passage splits off and rejoins around a limestone pillar.
    const fork =
      sqrt(
        (dx + 11.8 * sin((z + 98) * 0.087)) ** 2 * 0.71 +
          (dy - 1.3) ** 2 +
          Math.max(0, z + 98, -134 - z) ** 2,
      ) - 3.3;
    return smax(
      d,
      -smin(smin(main, side, 2), smin(fork, smin(chamber, well, 2), 1.6), 1.7),
      1.3,
    );
  }
  function fine(x, y, z, d) {
    const warp = n(x * 0.13, y * 0.17, z * 0.13);
    return (
      d +
      1.36 * warp +
      0.62 * n(x * 0.34 + warp * 0.36, y * 0.49, z * 0.31) +
      0.22 * n(x * 0.94, y * 1.2, z * 0.88)
    );
  }
  const rock = (x, y, z) => fine(x, y, z, macro(x, y, z));
  function mesh() {
    const sdf = evaluateSparseSdf(
      { minX: -36, maxX: 36, minY: -4, maxY: 20, minZ: -163, maxZ: 16 },
      0.345,
      { evalMacro: macro, evalFine: fine, fineDisplacementBound: 2.4 },
    );
    const raw = extractDualContourMesh(sdf, { qefRegularization: 0.13 });
    const clean = removeFloatingSpeckles(
      raw.positions,
      raw.indices,
      raw.crease,
      45,
    );
    return {
      positions: taubinSmoothCreasePreserving(
        clean.positions,
        clean.indices,
        clean.crease,
        1,
      ),
      indices: clean.indices,
    };
  }
  return { mesh, rock, axis, n, floor, shaft };
}
