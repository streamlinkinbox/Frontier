import { runoff } from "./rain.js";
import { createNoise2D } from "simplex-noise";
import { createRng, smoothstep, smax } from "./rock2/SpatialNoise3D.js";
import {
  EvalAsymmetricDuneWave as wave,
  EvalStratifiedTerrace as bench,
  StepWind,
  shapeErg,
} from "./landscape.js";
import { evaluateSparseSdf } from "./rock2/SparseSdfBrickGrid.js";
import {
  extractDualContourMesh,
  removeFloatingSpeckles,
} from "./rock2/QefDualContour.js";
const { sin, cos, abs, max, min } = Math;
export const palettes = [
  ["Ivory", 0xfff4de],
  ["Saffron", 0xffc054],
  ["Beige", 0xe4ba86],
  ["Ochre", 0xd75b36],
  ["Rose", 0xed9c9b],
  ["Amethyst", 0xb08fc9],
];
export function erg(seed) {
  const rng = createRng(seed),
    n = createNoise2D(rng.float),
    phase = rng.range(0, 6.28),
    angle = rng.range(0.19, 0.67),
    period = rng.range(136, 205),
    wind = rng.range(7, 10);
  const axis = (z) => 13 * sin(0.042 * z + phase) + 6 * sin(0.081 * z);
  const shore = (x, z) =>
    Math.hypot((x - 157) * 0.81, (z - 104) * 1.22) +
    3 * n(x * 0.057, z * 0.057) +
    1.6 * n(x * 0.104, z * 0.104) -
    22;
  function dune(x, z) {
    const u = (x * cos(angle) - z * sin(angle)) / period,
      v = (z * cos(angle) + x * sin(angle)) / period;
    const warp = n(u * 0.41, v * 0.69),
      bend = n(u * 0.92 + 7, v * 1.42);
    const crest = wave(u + 0.43 * warp + 0.082 * bend + phase, 0.729, 0.64);
    const secondary = wave(
      u * 2.43 + 0.73 * warp + 0.23 * bend + v * 0.64,
      0.69,
      0.74,
    );
    const edge = smoothstep(35, 132, max(abs(x) - 12, abs(z + 102) - 144));
    const ripple =
      1.9 * n(x * 0.013, z * 0.013) + 0.46 * n(x * 0.043, z * 0.043);
    return (
      (1 - edge) * (0.37 * ripple + 2) +
      edge *
        (3 +
          period *
            (0.076 + 0.29 * smoothstep(-0.72, 0.82, n(u * 0.57, v * 0.47))) *
            crest +
          5.8 * secondary +
          10 * warp +
          5 * n(x * 0.002, z * 0.002) +
          ripple)
    );
  }
  // The rendered grid and walker sample the same transported sand layer.
  function bake(size = 1025, step = 2.5, passes = 36) {
    const count = size * size,
      arr = () => new Float32Array(count),
      h = arr(),
      half = (size - 1) * step * 0.5;
    for (let j = 0; j < size; j++)
      for (let i = 0; i < size; i++)
        h[i + size * j] = dune(i * step - half, j * step - half);
    const state = {
      seed,
      nx: size,
      nz: size,
      stepX: step,
      stepZ: step,
      h,
      sand: arr().fill(0.71),
      hard: arr().fill(0.36),
      sdf2D: arr().fill(-1),
      moist: arr(),
      wearMap: arr(),
      stats: { incisedM: 0 },
      params: {
        windAbrasionK: 0.0014,
        saltationThresholdMs: 5.5,
        sandSupply: 0.032,
        slipfaceDeg: 34,
        venturiGain: 1.35,
        undercutGain: 2.4,
        undercutZoneM: 2.5,
        strataDipDeg: 7,
        strataFreqPerM: 0.42,
        strataStrength: 0.55,
      },
    };
    for (let day = 0; day < 4; day++) {
      state.day = day * 7;
      StepWind(
        state,
        { windSpeedMs: wind, windRad: -angle + 0.12 * sin(day) },
        0.23,
      );
    }
    // Separate the hard pan from the mobile dune volume, protecting the canyon trail.
    for (let j = 0; j < size; j++)
      for (let i = 0; i < size; i++) {
        const id = i + j * size,
          x = i * step - half,
          z = j * step - half;
        const loose =
          smoothstep(35, 132, max(abs(x) - 12, abs(z + 102) - 144)) *
          max(0, h[id] + 12);
        h[id] -= loose;
        state.sand[id] += loose;
      }
    shapeErg(state, angle, wind, passes);
    for (let i = 0; i < count; i++) h[i] += state.sand[i];
    const rain = runoff(h, size, step);
    // A groundwater-fed hollow with shallow shelves and an irregular strandline.
    for (let j = 0; j < size; j++)
      for (let i = 0; i < size; i++) {
        const x = i * step - half,
          z = j * step - half;
        if (abs(x - 157) > 109 || abs(z - 104) > 77) continue;
        const d = shore(x, z),
          id = i + j * size,
          bank =
            3 +
            max(-4, d * (d < 0 ? 0.26 : 0.115)) +
            0.34 * n(0.124 * x, 0.124 * z);
        h[id] = bank + (h[id] - bank) * smoothstep(18, 62, d);
      }
    function height(x, z) {
      const u = (x + half) / step,
        v = (z + half) / step,
        i = Math.floor(u),
        j = Math.floor(v),
        id = i + j * size,
        a = u - i,
        b = v - j;
      if (i < 0 || j < 0 || i >= size - 1 || j >= size - 1) return dune(x, z);
      return a + b < 1
        ? h[id] * (1 - a - b) + a * h[id + 1] + b * h[id + size]
        : h[id + size + 1] * (a + b - 1) +
            (1 - b) * h[id + 1] +
            (1 - a) * h[id + size];
    }
    return { rain, height, h, half, step, size, abraded: state.stats.incisedM };
  }
  function macro(x, y, z) {
    const dx = x - axis(z),
      w = abs(dx),
      s = x < axis(z) ? -1 : 1;
    const cap =
      42 + 10 * sin(0.071 * z + phase * s) + 7 * n(x * 0.023, z * 0.024);
    const setback = bench(y / 58, 7, 0.79) * 12;
    const face =
      12 +
      setback +
      3 * sin(z * 0.13 + phase * s) +
      2.6 * n(z * 0.065, s * 7) -
      w;
    const block = max(
      face,
      abs(x) -
        63 +
        setback +
        12 * n(z * 0.028, s * 3) +
        6 * sin(z * 0.096 + phase) +
        9 * smoothstep(90, 149, abs(z + 110)),
      abs(z + 110) - 154 + setback + 0.23 * abs(x) + 8 * sin(x * 0.13),
      y - cap,
    );
    const cut = abs(z + 106 + 12 * s + 5 * sin(x * 0.14)) - 6 + 0.13 * y;
    return smax(block, -cut, 2);
  }
  function fine(x, y, z, d) {
    const beds = y + 0.091 * x + 0.034 * z + 1.1 * n(x * 0.04, z * 0.04);
    return (
      d +
      2.5 * n(x * 0.095 + z * 0.04, z * 0.119) +
      1.06 * n(beds * 0.27, x * 0.11 + z * 0.085) +
      0.48 * n(beds * 0.82, z * 0.28 + x * 0.27) +
      0.25 * n(x * 0.72 + z * 0.46, beds * 1.43)
    );
  }
  const rock = (x, y, z) => fine(x, y, z, macro(x, y, z));
  function cliffs() {
    const grid = evaluateSparseSdf(
      { minX: -87, maxX: 87, minY: -7, maxY: 66, minZ: -282, maxZ: 62 },
      0.84,
      { evalMacro: macro, evalFine: fine, fineDisplacementBound: 4.6 },
    );
    const raw = extractDualContourMesh(grid, { qefRegularization: 0.1 });
    return removeFloatingSpeckles(raw.positions, raw.indices, raw.crease, 100);
  }
  return { shore, bake, rock, cliffs, n, wind, axis, phase, angle };
}
