import {
  clamp as Clamp,
  mix as Mix,
  smoothstep as Smoothstep,
} from "./rock2/SpatialNoise3D.js";
const DEG = Math.PI / 180;
// CPU adaptation of TerrainWorldEditor/Engine/Simulation/ErosionShaders5079.js
// (wind shelter, excess shear, saturation lag and Exner balance). The editor's
// StepWind caps loose cover at 2.2 m. Keep the full erg mobile in this pass.
// Sweep +X, interpolating the upwind row along each seeded wind direction.
export function shapeErg(state, angle, speed, passes, report = () => {}) {
  const { nx: w, nz: rows, h: bed, sand, stepX: dx } = state;
  const surface = new Float32Array(sand.length),
    flux = new Float32Array(rows),
    wake = new Float32Array(rows);
  const slip = Math.tan(state.params.slipfaceDeg * DEG) * dx;
  for (let pass = 0; pass < passes; pass++) {
    if (pass % 6 === 0)
      report(17 + pass, `Wind erosion · pass ${pass + 1} of ${passes}`);
    const theta = Math.min(Math.PI / 4, angle + 0.14 * Math.sin(pass * 0.47)),
      az = Math.tan(theta),
      distance = dx / Math.cos(theta);
    const power = (speed / 8) * (1 + 0.16 * Math.cos(pass * 1.17));
    const response =
      1 - Math.exp((-1.35 * distance) / Mix(8, 30, Math.min(1, power / 1.4)));
    for (let i = 0; i < sand.length; i++) surface[i] = bed[i] + sand[i];
    flux.fill(0);
    wake.fill(-1e4);
    for (let x = 1; x < w - 1; x++) {
      // Increasing row order leaves row z+1 available from the previous column.
      for (let z = 1, i = w + x; z < rows - 1; z++, i += w) {
        const here = surface[i];
        const up = Mix(surface[i - 1], surface[i - 1 + w], az),
          down = Mix(surface[i + 1], surface[i + 1 - w], az);
        const slope = (down - up) / (2 * distance);
        const horizon = Mix(wake[z], wake[z + 1], az) - distance * 0.21;
        wake[z] = Math.max(here, horizon);
        const exposed = 1 - Smoothstep(0, 1.7, horizon - here);
        const shear = power * exposed * Clamp(1 + 1.45 * slope, 0.22, 1.36);
        const threshold = 0.24 * Clamp(1 + 0.45 * slope, 0.55, 1.75);
        const excess = Clamp(
          (shear * shear - threshold * threshold) / (1 - threshold * threshold),
          0,
          1.75,
        );
        const gate = Math.min(1.35, excess * 2.4);
        const capacity =
          Smoothstep(-0.14, 0.32, slope) *
          Math.min(sand[i], 0.4) *
          gate *
          power *
          power *
          2.6;
        const incoming = Mix(flux[z], flux[z + 1], az);
        const outgoing = Math.min(
          incoming + sand[i] * 0.16,
          Mix(incoming, capacity, response),
        );
        sand[i] += incoming - outgoing;
        flux[z] = outgoing;
      }
    }
    // Relax oversteep lee slopes along both grid axes, alternating sweep direction.
    for (let sweep = 0; sweep < 2; sweep++) {
      const sign = sweep ? -1 : 1;
      for (let j = w + 1; j < sand.length - w - 1; j++) {
        const i = sweep ? sand.length - 1 - j : j;
        if (i % w === 0 || i % w === w - 1) continue;
        for (let stride = 1; stride <= w; stride += w - 1) {
          const k = i + sign * stride,
            d = bed[i] + sand[i] - bed[k] - sand[k];
          if (d > slip) {
            const move = Math.min(sand[i], 0.46 * (d - slip));
            sand[i] -= move;
            sand[k] += move;
          }
        }
      }
    }
  }
}
