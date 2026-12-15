import { relief } from "./abyss.js";
import { createNoise3D } from "simplex-noise";
import { smin, smax, createRng } from "./rock2/SpatialNoise3D.js";
import { evaluateSparseSdf } from "./rock2/SparseSdfBrickGrid.js";
import {
  extractDualContourMesh,
  removeFloatingSpeckles,
  taubinSmoothCreasePreserving,
} from "./rock2/QefDualContour.js";
const { sin, cos, sqrt, abs } = Math;
export function geology(seed, reef = false) {
  const rng = createRng(seed),
    n = createNoise3D(rng.float),
    phase = rng.range(0, 6),
    bend = rng.range(8, 11),
    shaft = rng.range(-82, -61);
  const floor = (x, z) =>
    (reef ? relief(n, x, z) : 0) +
    0.94 * n(0.064 * x, 0.055 * z, 7) +
    0.26 * n(0.23 * x, 0.23 * z, 4) +
    0.09 * n(x * 0.83, z * 0.83, 8) -
    0.3;
  const axis = (z) => [
    bend * sin(z * 0.093) +
      3.3 * sin(z * 0.177 + phase) * Math.min(1, abs(z) * 0.063),
    6.4 + 1.65 * sin(z * 0.104 + phase) + 0.64 * sin(z * 0.29),
  ];
  const branches = Array.from({ length: 6 }, (_, i) => ({
    side: rng.float() < 0.5 ? -1 : 1,
    width: rng.range(11, 13),
    lift: rng.range(-1, 1),
    start: 14 + i * 62,
  }));
  function fork(z) {
    const f = branches[Math.max(0, Math.min(5, Math.floor((-z + 2) / 62)))];
    const t = Math.max(0, Math.min(1, (-z - f.start) / 45));
    return [f.side * f.width * sin(Math.PI * t), f.lift * sin(2 * Math.PI * t)];
  }
  function macro(x, y, z) {
    if (reef) {
      // Two coral banks flank a sand channel. Windows cut across the banks.
      const bank = abs(x - 1.35 * sin(z * 0.23 + phase)) - 10;
      const h =
        6 + 2.6 * sin(z * 0.27 + x * 0.22 + phase) + 1.4 * cos(z * 0.63);
      const body =
        sqrt(
          (bank / 7) ** 2 +
            ((y + 0.6) / h) ** 2 +
            (Math.max(0, abs(z + 4) - 23) / 8) ** 2,
        ) - 1;
      const window =
        sqrt(
          (z + 5 + 10 * Math.round((-z - 5) / 10) + 0.55 * sin(0.53 * x)) ** 2 +
            (y - 2.15) ** 2,
        ) - 2.12;
      return smax(body * 5, -window, 0.65);
    }
    const [u, v] = axis(z),
      dx = x - u,
      dy = y - v,
      [fx, fy] = fork(z);
    const end = Math.max(0, z + 11, -366 - z);
    const shell =
      sqrt((x - u * 0.58) ** 2 * 0.33 + (y - 1.8) ** 2 + end ** 2 * 0.69) -
      16.7;
    const section = Math.floor(-z / 124);
    const main =
      sqrt(dx * dx * (section === 1 ? 0.7 : 0.5) + dy * dy) -
      4.1 -
      0.56 * sin(z * 0.27 + phase);
    const alternate = sqrt((dx - fx) ** 2 * 0.77 + (dy - fy) ** 2) - 3.23;
    const room =
      sqrt(
        dx * dx * 0.4 +
          (y - 6.8) ** 2 +
          (z + 31 + 62 * Math.round((-z - 31) / 62)) ** 2 * 0.28,
      ) - 6.7;
    return smax(shell, -smin(room, smin(main, alternate, 1.6), 1.65), 1.2);
  }
  function fine(x, y, z, d) {
    const warp = n(x * 0.13, y * 0.17, z * 0.13);
    return (
      d +
      (reef ? 0.45 : 1) *
        (1.36 * warp +
          0.62 * n(x * 0.34 + warp * 0.36, y * 0.49, z * 0.31) +
          0.22 * n(x * 0.94, y * 1.2, z * 0.88))
    );
  }
  const rock = (x, y, z) => fine(x, y, z, macro(x, y, z));
  function mesh() {
    const sdf = evaluateSparseSdf(
      reef
        ? { minX: -24, maxX: 24, minY: -3, maxY: 14, minZ: -39, maxZ: 32 }
        : { minX: -43, maxX: 43, minY: -4, maxY: 22, minZ: -395, maxZ: 16 },
      reef ? 0.18 : 0.44,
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
  return { mesh, rock, axis, n, floor, shaft, fork };
}
