/**
 * Procedural factory stair & catwalk JUNCTION audit.
 *
 * The stair engine builds every flight and every landing as its own group, so "the stairs don't connect" is
 * never an interpenetration — it is a seam. This measures the seam that actually showed up:
 *
 *   POST FOOT   every handrail stanchion must be carried by the structure it stands over, so its foot has to
 *               be on or above the sloped channel stringer's top edge. The defect this was written for had
 *               every foot 192-252 mm BELOW that edge: each post ran clean through the stringer and hung in
 *               mid-air underneath it, with its side bracket floating below the beam.
 *
 * Each flight configuration used by the presets is rebuilt standalone and measured against the stringer
 * polygon, which is analytic — derived from the same rise/run the flight itself is built from.
 *
 *   npx tsx scripts/audit-factory-stairs.ts        # every flight configuration
 */

import * as THREE from 'three';
import { IndustrialFactorySystemsLibrary } from '../src/world/industrialFactorySystems';

const blankContext: Record<string, unknown> = new Proxy(
  {},
  { get: () => () => ({ addColorStop: () => undefined }) }
);
(globalThis as any).document = {
  createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => blankContext }),
};

/** A shoe plus a flange may swallow the foot this deep; anything more is a post through the stringer. */
const FOOT_TOLERANCE = 0.055;

interface FlightConfig {
  label: string;
  totalRise: number;
  width: number;
  treadRun: number;
}

/** Every distinct flight the presets build. */
const FLIGHTS: FlightConfig[] = [
  { label: '#1 mezzanine flight', totalRise: 1.92, width: 0.98, treadRun: 0.27 },
  { label: '#2 switchback lower', totalRise: 1.48, width: 0.86, treadRun: 0.26 },
  { label: '#3 crossover flight', totalRise: 1.38, width: 0.94, treadRun: 0.265 },
];

function auditFlight(lib: IndustrialFactorySystemsLibrary, cfg: FlightConfig): { posts: number; faults: string[] } {
  const numRisers = Math.max(2, Math.round(cfg.totalRise / 0.195));
  const totalRun = (numRisers - 1) * cfg.treadRun;
  const slope = Math.atan2(cfg.totalRise, totalRun + cfg.treadRun);
  const vDrop = 0.135 / Math.cos(slope);

  // Top edge of the channel stringer, in the flight's local frame (same polygon the builder draws).
  const xStartFoot = -0.14;
  const xTopEnd = totalRun + 0.04;
  const stringerTop = (x: number): number => {
    const x0 = xStartFoot;
    const y0 = vDrop * 0.85;
    const x1 = xTopEnd - 0.14;
    const y1 = cfg.totalRise + 0.015;
    const t = THREE.MathUtils.clamp((x - x0) / (x1 - x0), 0, 1);
    return y0 + (y1 - y0) * t;
  };

  const res = lib.generateProceduralStairFlight({
    start: new THREE.Vector3(0, 0, 0),
    totalRise: cfg.totalRise,
    width: cfg.width,
    treadRun: cfg.treadRun,
    railLeft: true,
    railRight: true,
  } as any);
  res.group.updateWorldMatrix(true, true);

  const faults: string[] = [];
  let posts = 0;
  res.group.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!(mesh as any).isMesh || mesh.geometry.type !== 'CylinderGeometry') return;
    const params = (mesh.geometry as any).parameters;
    // A stanchion: thin, tall, and vertical.
    if (!(params.height > 0.4 && params.radiusTop < 0.04)) return;
    mesh.geometry.computeBoundingBox();
    const bb = mesh.geometry.boundingBox!.clone().applyMatrix4(mesh.matrixWorld);
    const cx = (bb.min.x + bb.max.x) * 0.5;
    const cz = (bb.min.z + bb.max.z) * 0.5;
    posts++;
    const edge = stringerTop(cx);
    if (bb.min.y < edge - FOOT_TOLERANCE) {
      faults.push(
        `${cfg.label}: stanchion at (${cx.toFixed(2)}, ${cz.toFixed(2)}) has its foot ${(
          (edge - bb.min.y) *
          1000
        ).toFixed(0)} mm below the stringer top edge — it passes through the stringer`
      );
    }
  });
  return { posts, faults };
}

function main(): void {
  const lib = new IndustrialFactorySystemsLibrary();
  console.log('Procedural factory stairs — handrail junction audit');
  console.log('-'.repeat(110));
  let total = 0;
  for (const cfg of FLIGHTS) {
    const { posts, faults } = auditFlight(lib, cfg);
    total += faults.length;
    console.log(
      `  ${cfg.label.padEnd(26)} ${String(posts).padStart(3)} stanchion(s) · ` +
        (faults.length ? `${faults.length} fault(s)  <==` : 'clean')
    );
    for (const f of faults) console.log(`        POST FOOT  ${f}`);
  }
  console.log('-'.repeat(110));
  console.log(`${FLIGHTS.length} flight configuration(s), ${total} junction fault(s)`);
  process.exitCode = total ? 1 : 0;
}

main();
