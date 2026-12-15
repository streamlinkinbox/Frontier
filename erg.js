import { canyon } from "./canyon.js";
import { runoff } from "./rain.js";
import { createNoise2D } from "simplex-noise";
import { createRng, smoothstep } from "./rock2/SpatialNoise3D.js";
import {
  EvalAsymmetricDuneWave as wave,
  StepWind,
  shapeErg,
} from "./landscape.js";
const { sin, cos, abs, max, min } = Math;
export const palettes = [
  ["Ivory", 0xfff4de],
  ["Saffron", 0xffc054],
  ["Beige", 0xe4ba86],
  ["Ochre", 0xd75b36],
  ["Rose", 0xed9c9b],
  ["Amethyst", 0xb08fc9],
];
export function erg(seed, withCanyon = true) {
  const rng = createRng(seed),
    n = createNoise2D(rng.float),
    phase = rng.range(0, 6.28),
    angle = rng.range(0.19, 0.67),
    period = rng.range(136, 205),
    wind = rng.range(7, 10);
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
    const edge = withCanyon
      ? smoothstep(35, 132, max(abs(x) - 12, abs(z + 254) - 370))
      : 1;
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
          (withCanyon
            ? smoothstep(35, 132, max(abs(x) - 12, abs(z + 254) - 370))
            : 1) * max(0, h[id] + 12);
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
  return {
    shore,
    bake,
    n,
    wind,
    phase,
    angle,
    ...canyon(seed, n, phase, angle),
  };
}
