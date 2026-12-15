import { CatmullRomCurve3, Vector3 } from "three";
import { buildRock2SplinePresetKnots } from "./rock2/presets.js";
import { smin, smax, smoothstep, mix } from "./rock2/SpatialNoise3D.js";
import { EvalStratifiedTerrace as terrace } from "./landscape.js";
import { evaluateSparseSdf } from "./rock2/SparseSdfBrickGrid.js";
import {
  extractDualContourMesh,
  removeFloatingSpeckles,
} from "./rock2/QefDualContour.js";
import {
  createPersistentSdfProcessTool,
  createLiveWindParticleSwarm,
  stepLiveWindParticleSwarm,
} from "./rock2/RockSdfWindErosion.js";
import {
  createLiveRainDropletSwarm,
  stepLiveRainDropletSwarm,
} from "./rock2/RockSdfRainErosion.js";
const { sin, abs, max, min, sqrt } = Math;
function span(preset, z, width, radius) {
  const knots = buildRock2SplinePresetKnots(preset, width, 9);
  const curve = new CatmullRomCurve3(
    knots.map((k) => new Vector3(k.x, k.y, k.z)),
  );
  const pieces = curve.getPoints(24).map((p, i) => {
    const f = i / 6,
      j = min(3, Math.floor(f));
    return { p, r: radius * mix(knots[j].scale, knots[j + 1].scale, f - j) };
  });
  return {
    z,
    preset,
    peak: knots[2].y,
    field(x, y, d) {
      let nearest = 100;
      for (let i = 1; i < pieces.length; i++) {
        const { p: a, r } = pieces[i - 1],
          { p: b, r: end } = pieces[i];
        if (abs(a.x - x) > 15) continue;
        const u = b.x - a.x,
          v = b.y - a.y,
          w = b.z - a.z,
          px = x - a.x,
          py = y - a.y,
          pz = d - a.z;
        const t = max(
          0,
          min(1, (px * u + py * v + pz * w) / (u * u + v * v + w * w)),
        );
        nearest = min(
          nearest,
          sqrt(
            (px - u * t) ** 2 + (py - v * t) ** 2 + (pz - w * t) ** 2 * 0.74,
          ) - mix(r, end, t),
        );
      }
      return nearest;
    },
  };
}
// Keep only the final scalar grid for player queries, not erosion work buffers.
export function sampler({
  originX,
  originY,
  originZ,
  voxelSize,
  nx,
  ny,
  nz,
  strideY,
  strideZ,
  values,
}) {
  return (x, y, z) => {
    const u = (x - originX) / voxelSize,
      v = (y - originY) / voxelSize,
      w = (z - originZ) / voxelSize;
    if (u < 0 || u >= nx - 1 || v < 0 || v >= ny - 1 || w < 0 || w >= nz - 1)
      return 100;
    const i = Math.floor(u),
      j = Math.floor(v),
      k = Math.floor(w),
      id = i + j * strideY + k * strideZ;
    const line = (a) => mix(values[a], values[a + 1], u - i),
      plane = (a) => mix(line(a), line(a + strideY), v - j);
    return mix(plane(id), plane(id + strideZ), w - k);
  };
}
export function canyon(seed, n, phase, angle) {
  // Meandering Navajo slot and stratified mesa/bench profiles adapted from
  // TerrainLandformPrimitives.js, with the longitudinal axis down -Z.
  const axis = (z) =>
    smoothstep(4, 54, -z) *
    (12 * sin(0.043 * z + phase) +
      5 * sin(0.091 * z + 0.8) +
      3 * n(0.034 * z, 4));
  const arches = [
    span("desert_arch", 23, 42, 5.6),
    span("natural_bridge", -106, 30, 5.5),
    span("cathedral_arch", -214, 32, 6.4),
  ];
  function macro(x, y, z) {
    const dx = x - axis(z),
      side = dx < 0 ? -1 : 1,
      w = abs(dx),
      depth = max(0, min(1, 1 - y / 52));
    const slot = smoothstep(0, 27, 26 - abs(z + 53));
    const wave = 3.8 * sin(depth * 6.91 + z * 0.052) * slot;
    const ledge = terrace(y / 61, 6, 0.88);
    const gate = smoothstep(0, 23, z + 6);
    const half = 11 + 2.8 * sin(z * 0.096 + phase) + 9 * gate + ledge * 13;
    const slotWall = 6.4 + 4.4 * sin(depth * Math.PI) + 0.06 * y;
    const mouth = mix(half, slotWall, slot);
    const gallery = mouth - abs(dx - wave);
    const outer =
      w -
      54 +
      14 * ledge +
      9 * sin(0.055 * z + side * phase) +
      5 * sin(0.114 * z + side);
    const cap =
      40 +
      10 * sin(z * 0.057 + phase * side) +
      4 * sin(x * 0.14 + z * 0.082) -
      gate * 13;
    const end = abs(z + 118) - 139 + 0.24 * w + ledge * 12 + 7 * sin(x * 0.19);
    let rock = max(gallery, outer, end, y - cap);
    // Dry tributaries cut all the way through the plateau; isolated remnant buttes at the mouths.
    const wash = abs(z + 153 + side * 21 + 8 * sin(0.106 * x)) - 4.5 - 0.16 * y;
    rock = smax(rock, -wash, 1.9);
    const dz = z + 148 + side * 37;
    const butte = max(
      sqrt((w - 60) ** 2 + (dz * 0.69) ** 2) - 13 + ledge * 8,
      y - 51 + side * 6,
    );
    rock = smin(rock, butte, 2.4);
    for (const arch of arches)
      if (abs(z - arch.z) < 16 && w < 37)
        rock = smin(rock, arch.field(dx, y, z - arch.z), 3.1);
    return rock;
  }
  function fine(x, y, z, d) {
    const bed = y + 0.095 * x + 0.039 * z + 1.38 * n(x * 0.035, z * 0.05);
    const joint = abs(n(x * 0.065 + z * 0.014, z * 0.078 + y * 0.006));
    const scour = 1.46 * Math.exp(-((y - 6) ** 2) / 9);
    return (
      d +
      scour +
      1.85 * n(x * 0.09 + z * 0.03, z * 0.106) +
      1.36 * n(bed * 0.21, x * 0.072 + z * 0.072) +
      0.54 * n(bed * 0.84, z * 0.23 + x * 0.16) +
      1.38 * max(0, 1 - joint * 12)
    );
  }
  let sample;
  const rock = (x, y, z) =>
    sample ? sample(x, y, z) : fine(x, y, z, macro(x, y, z));
  function cliffs(report = () => {}) {
    report(62, "Constructing rock volume and arches");
    const grid = evaluateSparseSdf(
      { minX: -91, maxX: 91, minY: -6, maxY: 65, minZ: -278, maxZ: 48 },
      1.04,
      { evalMacro: macro, evalFine: fine, fineDisplacementBound: 6.6 },
    );
    report(68, "Calculating strata hardness");
    const tool = createPersistentSdfProcessTool(grid, {
      seed,
      rockHardnessType: "sedimentary_hetero",
      rockHardness: 0.41,
      hardnessVariation: 0.76,
      strataStrength: 0.84,
      caprockHardness: 0.9,
      maxCarveDepth: 2.4,
      maxDepositDepth: 0.65,
    });
    tool.bakeStructuralHardnessBand();
    report(73, "Hydraulic erosion on rock");
    const drops = createLiveRainDropletSwarm(2400),
      grains = createLiveWindParticleSwarm(2200);
    const stats = { rainHits: 0, windHits: 0 };
    for (let i = 0; i < 32; i++)
      stats.rainHits += stepLiveRainDropletSwarm(drops, tool, {
        seed,
        stepIndex: i,
        subSteps: 6,
        stepGain: 2,
        rainIntensity: 1.28,
        erosionStrength: 1.32,
        sedimentCapacity: 1.24,
        headwaterFlow: 0.86,
        depositionRate: 0.31,
        groundY: 2,
      }).impactCount;
    report(78, "Wind abrasion on rock");
    stats.rain = tool.computeChangeMetrics();
    for (let i = 0; i < 36; i++)
      stats.windHits += stepLiveWindParticleSwarm(grains, tool, {
        seed,
        stepIndex: i,
        subSteps: 6,
        stepGain: 2,
        windAzimuthDeg: 360 - angle * 57.296 + 17 * sin(i * 0.27),
        windSpeed: 1.34,
        windErosionRate: 1.4,
        windFluting: 0.94,
        windAbrasion: 1.4,
      }).impactCount;
    stats.combined = tool.computeChangeMetrics();
    tool.redistance(4.5, 1);
    sample = sampler(grid);
    report(82, "Extracting rock surfaces");
    const raw = extractDualContourMesh(grid, { qefRegularization: 0.1 });
    return {
      ...removeFloatingSpeckles(raw.positions, raw.indices, raw.crease, 100),
      grid: Object.fromEntries(
        Object.entries(grid).filter(
          ([key, v]) => typeof v === "number" || key === "values",
        ),
      ),
      stats,
    };
  }
  return { axis, rock, cliffs, arches };
}
