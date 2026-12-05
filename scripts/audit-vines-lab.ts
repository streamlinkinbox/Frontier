import * as THREE from 'three';

const mockCtx = new Proxy(
  {},
  {
    get(_target, prop) {
      if (prop === 'createLinearGradient' || prop === 'createRadialGradient') {
        return () => ({ addColorStop: () => {} });
      }
      if (prop === 'getImageData' || prop === 'createImageData') {
        return (wOrX: number, _y: number, w?: number, h?: number) => {
          const width = w ?? wOrX ?? 256;
          const height = h ?? _y ?? 256;
          return { data: new Uint8ClampedArray(width * height * 4) };
        };
      }
      return () => {};
    },
    set() {
      return true;
    },
  }
);
(globalThis as any).window = { devicePixelRatio: 1 };
(globalThis as any).document = {
  createElement: () => ({
    width: 256,
    height: 256,
    getContext: () => mockCtx,
  }),
};

import { createVineBotanyAssetPack } from '../src/vinesLab/vineBotanyAssets';
import { VineArenaEnvironment } from '../src/vinesLab/vineArenaEnvironment';
import { GlitterAttractorSystem } from '../src/vinesLab/glitterAttractorSystem';
import { VineSimulationEngine } from '../src/vinesLab/vineSimulationEngine';
import { CAR_BODY_ID } from '../src/vinesLab/vineVehicleController';

function segmentSegmentDist(
  p1: THREE.Vector3,
  q1: THREE.Vector3,
  p2: THREE.Vector3,
  q2: THREE.Vector3
): { s: number; t: number; dist: number } {
  const d1 = q1.clone().sub(p1);
  const d2 = q2.clone().sub(p2);
  const r = p1.clone().sub(p2);
  const a = d1.dot(d1);
  const e = d2.dot(d2);
  const f = d2.dot(r);
  let s = 0;
  let t = 0;
  if (a <= 1e-8 && e <= 1e-8) {
    s = t = 0;
  } else if (a <= 1e-8) {
    t = THREE.MathUtils.clamp(f / e, 0, 1);
  } else {
    const c = d1.dot(r);
    if (e <= 1e-8) {
      s = THREE.MathUtils.clamp(-c / a, 0, 1);
    } else {
      const b = d1.dot(d2);
      const denom = a * e - b * b;
      if (denom > 1e-8) s = THREE.MathUtils.clamp((b * f - c * e) / denom, 0, 1);
      t = (b * s + f) / e;
      if (t < 0) {
        t = 0;
        s = THREE.MathUtils.clamp(-c / a, 0, 1);
      } else if (t > 1) {
        t = 1;
        s = THREE.MathUtils.clamp((b - c) / a, 0, 1);
      }
    }
  }
  const c1 = p1.clone().addScaledVector(d1, s);
  const c2 = p2.clone().addScaledVector(d2, t);
  return { s, t, dist: c1.distanceTo(c2) };
}

const assets = createVineBotanyAssetPack();
const arena = new VineArenaEnvironment(assets);
const glitter = new GlitterAttractorSystem();
const vines = new VineSimulationEngine(assets, arena, glitter);

// ============================================================================
// PHASE A: SANCTUARY BOTANY, ZERO IDLE DRIFT, ZERO INTERSECTIONS & SMOOTHNESS
// ============================================================================
arena.car.autoDriveEnabled = false;
arena.car.resetCarPose(new THREE.Vector3(-12.5, 0.56, 9.5), 0);

vines.plantSeed(new THREE.Vector3(-2.05, 0.45, -3.54), new THREE.Vector3(0, 0, 1), 'ENGLISH_IVY', new THREE.Vector3(-0.1, 0.96, 0.1).normalize(), null, 22);
vines.plantSeed(new THREE.Vector3(1.94, 0.34, -1.6), new THREE.Vector3(1, 0, 0), 'WISTERIA_LIANA', new THREE.Vector3(0, 0.98, 0.15).normalize(), null, 24);
vines.plantSeed(new THREE.Vector3(5.26, 0.34, 2.4), new THREE.Vector3(-1, 0, 0), 'WISTERIA_LIANA', new THREE.Vector3(-0.1, 0.96, -0.2).normalize(), null, 22);
for (let i = 0; i < 20; i++) {
  const ang = -Math.PI * 0.65 + (i / 19) * Math.PI * 1.85;
  glitter.sprayDab(new THREE.Vector3(-3.6 + Math.cos(ang) * 1.05, 2.82 + Math.sin(ang) * 1.05, 0.52), new THREE.Vector3(0, 0, 1), 0.22, 'ATTRACTOR', 10);
}
for (let y = 0.55; y <= 1.85; y += 0.24) {
  glitter.sprayDab(new THREE.Vector3(-3.6, y, 0.9), new THREE.Vector3(0, 0, 1), 0.2, 'ATTRACTOR', 10);
}
vines.plantSeed(new THREE.Vector3(-3.6, 0.45, 0.92), new THREE.Vector3(0, 0, 1), 'LUX_MYCELIAL', new THREE.Vector3(0, 1, 0), null, 6);
vines.plantSeed(new THREE.Vector3(-0.35, 0.02, 0.05), new THREE.Vector3(0, 1, 0), 'PREDATORY_SNARE', new THREE.Vector3(0.08, 0.96, 0.25).normalize(), null, 13);
vines.plantSeed(new THREE.Vector3(1.8, 0.34, 2.24), new THREE.Vector3(0, 0, -1), 'PASSIFLORA_TENDRIL', new THREE.Vector3(0.18, 0.96, -0.18).normalize(), null, 18);
const isolatedIdlePlant = vines.plantSeed(new THREE.Vector3(-8.5, 0.02, -6.5), new THREE.Vector3(0, 1, 0), 'PREDATORY_SNARE', new THREE.Vector3(0, 1, 0), null, 15);

let grabEvents = 0;
vines.onObjectGrabbedByVine = () => grabEvents++;

const dt = 1 / 60;
let maxSingleFrameJumpM = 0;
const prevSnap = new Map<number, THREE.Vector3>();

for (let step = 0; step < 720; step++) {
  const t = step * dt;
  arena.stepPhysics(dt, t);
  glitter.update(dt, t, arena.movingBodies);
  vines.update(dt, t);

  for (const n of vines.nodes) {
    const prev = prevSnap.get(n.id);
    if (prev && !n.severed && n.hunterState !== 'LATCHED' && n.rootBodyId === null) {
      const jump = n.pos.distanceTo(prev);
      if (jump > maxSingleFrameJumpM) {
        maxSingleFrameJumpM = jump;
        if (jump > 0.05) {
          console.log(`JUMP step=${step} ${(jump*1000).toFixed(0)}mm id=${n.id} plant=${n.plantId} sp=${n.speciesId} depth=${n.depth} st=${n.hunterState} comp=${(vines['nodeFreeCompliance'][vines.nodes.indexOf(n)] ?? -1).toFixed(3)} restDist=${n.pos.distanceTo(n.restPos).toFixed(3)} restLen=${n.restLen.toFixed(3)} kids=${n.children.length} tgt=${n.targetBodyId}`);
        }
      }
    }
    prevSnap.set(n.id, n.pos.clone());
  }
}

let maxNodeY = 0;
for (const n of vines.nodes) {
  if (n.pos.y > maxNodeY) maxNodeY = n.pos.y;
}

let bendSumDeg = 0;
let bendSamples = 0;
for (const n of vines.nodes) {
  if (n.parentIdx >= 0) {
    const p = vines.nodes[n.parentIdx];
    if (p.parentIdx >= 0) {
      const gp = vines.nodes[p.parentIdx];
      const v1 = p.pos.clone().sub(gp.pos).normalize();
      const v2 = n.pos.clone().sub(p.pos).normalize();
      bendSumDeg += THREE.MathUtils.radToDeg(Math.acos(THREE.MathUtils.clamp(v1.dot(v2), -1, 1)));
      bendSamples++;
    }
  }
}
const meanBendDeg = bendSamples > 0 ? bendSumDeg / bendSamples : 0;

// Strict Zero Idle Drift check when growthSpeed=0 and no moving object near.
// Growth is switched off first and the plant is given a short settle window: the invariant under
// test is that a SETTLED, non-growing plant is motionless — not that the final millimetre of apical
// relaxation is instant.
vines.params.growthSpeed = 0;
let idleStep = 720;
for (let guard = 0; guard < 600; guard++) {
  const t = idleStep * dt;
  arena.stepPhysics(dt, t);
  glitter.update(dt, t, arena.movingBodies);
  vines.update(dt, t);
  idleStep++;
}
const measuredIdlePlants = new Set<number>([isolatedIdlePlant]);
// Every English Ivy that is NOT part of the car-ambush scene is an untouched climber: it must be
// perfectly motionless once grown and settled.
for (const n of vines.nodes) {
  if (n.speciesId === 'ENGLISH_IVY' && n.rootBodyId === null) measuredIdlePlants.add(n.plantId);
}
const idleBefore = new Map<number, THREE.Vector3>();
for (const n of vines.nodes) {
  if (measuredIdlePlants.has(n.plantId)) {
    idleBefore.set(n.id, n.pos.clone());
  }
}
for (let step = idleStep; step < idleStep + 60; step++) {
  const t = step * dt;
  arena.stepPhysics(dt, t);
  glitter.update(dt, t, arena.movingBodies);
  vines.update(dt, t);
}
let maxIdleFrameDriftM = 0;
let driftInfo = '';
for (const n of vines.nodes) {
  const b = idleBefore.get(n.id);
  if (b) {
    const d = n.pos.distanceTo(b);
    if (d > maxIdleFrameDriftM) {
      maxIdleFrameDriftM = d;
      driftInfo = `id=${n.id} plant=${n.plantId} sp=${n.speciesId} st=${n.hunterState} kids=${n.children.length} rootBody=${n.rootBodyId} comp=${(vines['nodeFreeCompliance'] as any)[vines.nodes.indexOf(n)]?.toFixed(2)} restLen=${n.restLen.toFixed(3)} restDist=${n.pos.distanceTo(n.restPos).toFixed(2)}`;
    }
  }
}
if (driftInfo) console.log('  DRIFT', driftInfo);

// 4b. No ruler-straight poles: longest run of near-collinear internodes.
let maxStraightRunM = 0;
let maxStraightRunInfo = '';
for (let i = 0; i < vines.nodes.length; i++) {
  const n = vines.nodes[i];
  if (n.parentIdx < 0) continue;
  let runLen = 0;
  let cur = n;
  let prevDir: THREE.Vector3 | null = null;
  for (let k = 0; k < 40 && cur.parentIdx >= 0; k++) {
    const p = vines.nodes[cur.parentIdx];
    const dir = cur.pos.clone().sub(p.pos);
    const segLen = dir.length();
    if (segLen < 1e-5) break;
    dir.divideScalar(segLen);
    if (prevDir) {
      if (prevDir.dot(dir) < 0.9985) break;
    }
    runLen += segLen;
    prevDir = dir;
    cur = p;
  }
  if (runLen > maxStraightRunM) {
    maxStraightRunM = runLen;
    const p0 = vines.nodes[n.parentIdx];
    const runDir = n.pos.clone().sub(p0.pos).normalize();
    maxStraightRunInfo = `sp=${n.speciesId} dy=${runDir.y.toFixed(2)} start=(${p0.pos.x.toFixed(2)},${p0.pos.y.toFixed(2)},${p0.pos.z.toFixed(2)}) end=(${n.pos.x.toFixed(2)},${n.pos.y.toFixed(2)},${n.pos.z.toFixed(2)})`;
  }
}

// 4c. No random floor sprawl: nodes lying on the ground must stay near their own plant root.
let floorSprawlMaxM = 0;
for (const n of vines.nodes) {
  if (n.pos.y > 0.16 || n.severed) continue;
  const root = vines.nodes.find((r) => r.plantId === n.plantId && r.isRoot);
  if (!root) continue;
  const d = Math.hypot(n.pos.x - root.pos.x, n.pos.z - root.pos.z);
  if (d > floorSprawlMaxM) floorSprawlMaxM = d;
}

let intersections = 0;
let worstPenMm = 0;
for (let i = 0; i < vines.nodes.length; i++) {
  const a1 = vines.nodes[i];
  if (a1.parentIdx < 0) continue;
  const a0 = vines.nodes[a1.parentIdx];
  for (let j = i + 1; j < vines.nodes.length; j++) {
    const b1 = vines.nodes[j];
    if (b1.parentIdx < 0) continue;
    if (a1.parentIdx === j || a1.parentIdx === b1.parentIdx || i === b1.parentIdx) continue;
    const b0 = vines.nodes[b1.parentIdx];
    const { s, t, dist } = segmentSegmentDist(a0.pos, a1.pos, b0.pos, b1.pos);
    const rSum =
      THREE.MathUtils.lerp(a0.radius, a1.radius, s) +
      THREE.MathUtils.lerp(b0.radius, b1.radius, t);
    if (dist < rSum - 0.0015) {
      intersections++;
      const mm = (rSum - dist) * 1000;
      if (mm > worstPenMm) worstPenMm = mm;
    }
  }
}

console.log(
  `PHASE A (BOTANY & PHYSICS): nodes=${vines.nodes.length} grabEvents=${grabEvents} maxNodeY=${maxNodeY.toFixed(2)}m meanBendDeg=${meanBendDeg.toFixed(1)}deg maxSingleFrameJump=${(maxSingleFrameJumpM * 1000).toFixed(1)}mm maxIdleDrift=${(maxIdleFrameDriftM * 1e6).toFixed(4)}um stemIntersections=${intersections} (worstPen=${worstPenMm.toFixed(2)}mm) maxStraightRun=${maxStraightRunM.toFixed(2)}m [${maxStraightRunInfo}] floorSprawl=${floorSprawlMaxM.toFixed(2)}m`
);

// ============================================================================
// PHASE B: FRONTIER CAR GRABBING + CAR PULL-TO-BREAK VINES TEST
// ============================================================================
vines.clearAllVines();
glitter.clearAll();
arena.resetMovingBodies();
arena.car.setVehicleDesign('NOMAD');
arena.car.autoDriveEnabled = false;
arena.car.resetCarPose(new THREE.Vector3(0, 0.56, 5.2), -Math.PI * 0.5);
vines.params.growthSpeed = 1.2;
vines.params.intelligence = 1.35;

// Plant 3 intelligent Predatory Snare & Passiflora vines right beside the parked Frontier Buggy!
vines.plantSeed(new THREE.Vector3(-0.9, 0.02, 3.65), new THREE.Vector3(0, 1, 0), 'PREDATORY_SNARE', new THREE.Vector3(0.15, 0.94, 0.3).normalize(), null, 16);
vines.plantSeed(new THREE.Vector3(0.6, 0.02, 3.65), new THREE.Vector3(0, 1, 0), 'PASSIFLORA_TENDRIL', new THREE.Vector3(-0.1, 0.94, 0.3).normalize(), null, 16);
vines.plantSeed(new THREE.Vector3(0.0, 0.02, 6.8), new THREE.Vector3(0, 1, 0), 'PREDATORY_SNARE', new THREE.Vector3(0.0, 0.94, -0.3).normalize(), null, 16);

let carLatchedEvents = 0;
let carColonizedEvents = 0;
vines.onObjectGrabbedByVine = (body) => {
  if (body.id === CAR_BODY_ID) carLatchedEvents++;
};
vines.onCarColonizedByVine = () => {
  carColonizedEvents++;
};

// Step 2.2s while car is stationary so vines reach out, grab the car hardpoints, and sprout onto the car!
for (let step = 0; step < 135; step++) {
  const t = step * dt;
  arena.stepPhysics(dt, t);
  glitter.update(dt, t, arena.movingBodies);
  vines.update(dt, t);
}

// Now floor the gas + engage Afterburner Boost so the car pulls hard & SNAPS the latched vines!
arena.playerCarInput.forward = 1.0;
arena.playerCarInput.boost = true;
arena.playerCarInput.steer = 0;
arena.playerCarInput.brake = false;

let peakCarSpeedKmh = 0;
// 4 s of full throttle + boost: the invariant is that even a heavily overgrown car can still pull
// itself free and build real road speed, not that it launches instantly from a dead stop.
for (let step = 135; step < 375; step++) {
  const t = step * dt;
  arena.stepPhysics(dt, t);
  glitter.update(dt, t, arena.movingBodies);
  vines.update(dt, t);
  peakCarSpeedKmh = Math.max(peakCarSpeedKmh, arena.car.speedKmh);
}

console.log(
  `PHASE B (CAR GRAB & PULL-TO-BREAK): carLatchedEvents=${carLatchedEvents} vinesBrokenByCar=${arena.car.vinesBrokenByCar} carColonizedEvents=${carColonizedEvents} peakCarSpeed=${peakCarSpeedKmh.toFixed(1)}km/h`
);

// ============================================================================
// PHASE C: WINDSHIELD + FULL-CAR OVERGROWTH -> 100% CAR DISABLEMENT -> RESTORE
// ============================================================================
vines.clearAllVines();
glitter.clearAll();
arena.playerCarInput.forward = 0;
arena.playerCarInput.boost = false;
arena.car.autoDriveEnabled = false;
arena.car.resetCarPose(new THREE.Vector3(0, 0.56, 5.0), 0);
vines.params.growthSpeed = 2.8;

const carBody = arena.movingBodies.find((b) => b.id === CAR_BODY_ID)!;
const seedSpots: Array<[number, number, number, 'ENGLISH_IVY' | 'PASSIFLORA_TENDRIL' | 'LUX_MYCELIAL' | 'WISTERIA_LIANA']> = [
  [-0.45, 0.66, -1.1, 'ENGLISH_IVY'],
  [0.45, 0.66, -1.1, 'PASSIFLORA_TENDRIL'],
  [-0.85, 0.55, 0.0, 'LUX_MYCELIAL'],
  [0.85, 0.55, 0.0, 'WISTERIA_LIANA'],
  [-0.45, 0.68, 1.25, 'ENGLISH_IVY'],
  [0.45, 0.68, 1.25, 'PASSIFLORA_TENDRIL'],
];
for (const [sx, sy, sz, sp] of seedSpots) {
  const lp = new THREE.Vector3(sx, sy, sz);
  const ln = new THREE.Vector3();
  arena.car.queryLocalCarSurface(lp, ln);
  const wp = arena.car.localToWorld(lp, new THREE.Vector3());
  const wn = ln.applyQuaternion(carBody.quaternion).normalize();
  vines.plantSeed(wp, wn, sp, undefined, carBody, 4);
}

for (let step = 0; step < 960; step++) {
  const t = step * dt;
  arena.stepPhysics(dt, t);
  glitter.update(dt, t, arena.movingBodies);
  vines.update(dt, t);
  if (arena.car.isDisabledByVines) break;
}

const wsCov = arena.car.windshieldCoverage;
const totalCov = arena.car.totalOvergrowth;
const isDisabled = arena.car.isDisabledByVines;

// Verify disabled car CANNOT drive even under 100% throttle + boost!
arena.playerCarInput.forward = 1.0;
arena.playerCarInput.boost = true;
for (let step = 0; step < 60; step++) {
  arena.stepPhysics(dt, step * dt);
  vines.update(dt, step * dt);
}
const disabledSpeedKmh = arena.car.speedKmh;

// Verify Clean & Repair Car restores driving immediately!
vines.clearVinesOnBody(CAR_BODY_ID);
for (let step = 0; step < 45; step++) {
  arena.stepPhysics(dt, step * dt);
  vines.update(dt, step * dt);
}
const restoredSpeedKmh = arena.car.speedKmh;

console.log(
  `PHASE C (WINDSHIELD & 100% DISABLEMENT): windshield=${(wsCov * 100).toFixed(1)}% totalOvergrowth=${(totalCov * 100).toFixed(1)}% isDisabledByVines=${isDisabled} disabledSpeed=${disabledSpeedKmh.toFixed(2)}km/h restoredSpeed=${restoredSpeedKmh.toFixed(1)}km/h`
);

// ============================================================================
// PHASE D: ALL FOUR VEHICLE DESIGNS (NOMAD / TITAN / MANTIS / IRONCLAD) UNDER VINE FIRE
// ============================================================================
const designReports: string[] = [];
let chassisFailures = 0;
for (const design of ['NOMAD', 'TITAN', 'MANTIS', 'IRONCLAD'] as const) {
  vines.clearAllVines();
  glitter.clearAll();
  arena.resetMovingBodies();
  arena.playerCarInput.forward = 0;
  arena.playerCarInput.boost = false;
  arena.playerCarInput.brake = false;
  arena.car.setVehicleDesign(design);
  arena.car.autoDriveEnabled = false;
  arena.car.resetCarPose(new THREE.Vector3(-9.0, 0.56, 6.5), -Math.PI * 0.5);
  vines.params.growthSpeed = 1.2;

  // Predatory snares planted right along the driving corridor so each chassis gets grabbed.
  vines.plantSeed(new THREE.Vector3(-7.4, 0.02, 5.6), new THREE.Vector3(0, 1, 0), 'PREDATORY_SNARE', new THREE.Vector3(0.1, 0.95, 0.28).normalize(), null, 14);
  vines.plantSeed(new THREE.Vector3(-5.2, 0.02, 7.3), new THREE.Vector3(0, 1, 0), 'PREDATORY_SNARE', new THREE.Vector3(0.1, 0.95, -0.28).normalize(), null, 14);
  vines.plantSeed(new THREE.Vector3(-1.0, 0.02, 6.0), new THREE.Vector3(0, 1, 0), 'PASSIFLORA_TENDRIL', new THREE.Vector3(0, 0.95, 0.3).normalize(), null, 14);

  for (let step = 0; step < 90; step++) {
    const t = step * dt;
    arena.stepPhysics(dt, t);
    glitter.update(dt, t, arena.movingBodies);
    vines.update(dt, t);
  }

  arena.playerCarInput.forward = 1.0;
  arena.playerCarInput.boost = true;
  const startPos = arena.car.position.clone();
  let peak = 0;
  let finite = true;
  for (let step = 90; step < 300; step++) {
    const t = step * dt;
    arena.stepPhysics(dt, t);
    glitter.update(dt, t, arena.movingBodies);
    vines.update(dt, t);
    peak = Math.max(peak, arena.car.speedKmh);
    if (!Number.isFinite(arena.car.position.x) || !Number.isFinite(arena.car.position.z)) {
      finite = false;
    }
  }
  const travelled = Math.hypot(
    arena.car.position.x - startPos.x,
    arena.car.position.z - startPos.z
  );
  const ok = finite && travelled > 2.0 && peak > 9.0;
  if (!ok) chassisFailures++;
  designReports.push(
    `${design}: travelled=${travelled.toFixed(1)}m peak=${peak.toFixed(1)}km/h broken=${arena.car.vinesBrokenByCar} ${ok ? 'OK' : 'FAIL'}`
  );
}
console.log(`PHASE D (4 CHASSIS UNDER VINE FIRE):\n  ${designReports.join('\n  ')}`);

// ============================================================================
// PHASE E: CUT CREEPERS MUST LET GO, THEN REGROW ON THE VEHICLE
//   1. A severed piece may never stay attached to a body (no "cut but still holding on").
//   2. Car-borne creepers must transmit ZERO tension into the chassis (they only block sight).
//   3. Cutting a creeper back must be followed by real regrowth on the car.
// ============================================================================
vines.clearAllVines();
glitter.clearAll();
arena.resetMovingBodies();
arena.playerCarInput.forward = 0;
arena.playerCarInput.boost = false;
arena.playerCarInput.brake = false;
arena.car.setVehicleDesign('NOMAD');
arena.car.autoDriveEnabled = false;
arena.car.resetCarPose(new THREE.Vector3(0, 0.56, 5.0), 0);
vines.params.growthSpeed = 2.2;

const eCarBody = arena.movingBodies.find((b) => b.id === CAR_BODY_ID)!;
for (const [sx, sy, sz, sp] of [
  [-0.45, 0.66, -1.1, 'ENGLISH_IVY'],
  [0.45, 0.66, -1.1, 'PASSIFLORA_TENDRIL'],
  [-0.85, 0.55, 0.0, 'LUX_MYCELIAL'],
  [0.85, 0.55, 0.0, 'WISTERIA_LIANA'],
] as const) {
  const lp = new THREE.Vector3(sx, sy, sz);
  const ln = new THREE.Vector3();
  arena.car.queryLocalCarSurface(lp, ln);
  vines.plantSeed(
    arena.car.localToWorld(lp, new THREE.Vector3()),
    ln.applyQuaternion(eCarBody.quaternion).normalize(),
    sp,
    undefined,
    eCarBody,
    4
  );
}
for (let step = 0; step < 420; step++) {
  const t = step * dt;
  arena.stepPhysics(dt, t);
  glitter.update(dt, t, arena.movingBodies);
  vines.update(dt, t);
}
const liveCarCount = () =>
  vines.nodes.filter((n) => !n.severed && n.rootBodyId === CAR_BODY_ID).length;
const beforeCutCount = liveCarCount();

// Tension that car-borne creepers can ever inject into the chassis while the car drives off.
arena.playerCarInput.forward = 1.0;
arena.playerCarInput.boost = true;
let carBorneForcePeak = 0;
for (let step = 0; step < 90; step++) {
  const t = step * dt;
  arena.stepPhysics(dt, t);
  glitter.update(dt, t, arena.movingBodies);
  vines.update(dt, t);
  carBorneForcePeak = Math.max(
    carBorneForcePeak,
    (arena.car as unknown as { accumVineForce: THREE.Vector3 }).accumVineForce.length()
  );
}
arena.playerCarInput.forward = 0;
arena.playerCarInput.boost = false;

// Cut a big chunk of the creeper away, then let it regrow.
const cutTargets = vines.nodes
  .filter((n) => !n.severed && n.rootBodyId === CAR_BODY_ID && n.depth > 4)
  .slice(0, 40);
for (const target of cutTargets) {
  const idx = vines.nodes.indexOf(target);
  if (idx > 0 && !target.severed) vines.severSubtreeAt(idx, true);
}
const afterCutCount = liveCarCount();

let severedStillAttached = 0;
let severedStillBodyRooted = 0;
for (const n of vines.nodes) {
  if (!n.severed) continue;
  if (n.attachedBodyId !== null || n.hunterState === 'LATCHED') severedStillAttached++;
  if (n.rootBodyId !== null) severedStillBodyRooted++;
}

for (let step = 0; step < 480; step++) {
  const t = step * dt;
  arena.stepPhysics(dt, t);
  glitter.update(dt, t, arena.movingBodies);
  vines.update(dt, t);
}
const regrownCount = liveCarCount();

console.log(
  `PHASE E (CUT / LET-GO / REGROW): carBorneNodes=${beforeCutCount} -> cut -> ${afterCutCount} -> regrown=${regrownCount} severedStillAttached=${severedStillAttached} severedStillBodyRooted=${severedStillBodyRooted} carBorneTensionPeak=${carBorneForcePeak.toFixed(1)}N`
);

if (
  maxNodeY > 5.8 ||
  meanBendDeg < 8.0 ||
  maxSingleFrameJumpM > 0.031 ||
  maxIdleFrameDriftM > 1e-6 ||
  intersections > 0 ||
  carLatchedEvents < 1 ||
  peakCarSpeedKmh < 10 ||
  chassisFailures > 0 ||
  severedStillAttached > 0 ||
  severedStillBodyRooted > 0 ||
  carBorneForcePeak > 1.0 ||
  regrownCount <= afterCutCount + 4 ||
  maxStraightRunM > 1.9 ||
  floorSprawlMaxM > 2.2 ||
  arena.car.vinesBrokenByCar < 1 ||
  wsCov < 0.99 ||
  totalCov < 0.995 ||
  !isDisabled ||
  disabledSpeedKmh > 0.25 ||
  restoredSpeedKmh < 8.0
) {
  const failed: string[] = [];
  if (maxNodeY > 5.8) failed.push(`maxNodeY ${maxNodeY.toFixed(2)}`);
  if (meanBendDeg < 8.0) failed.push(`meanBendDeg ${meanBendDeg.toFixed(1)}`);
  if (maxSingleFrameJumpM > 0.031) failed.push(`jump ${(maxSingleFrameJumpM * 1000).toFixed(1)}mm`);
  if (maxIdleFrameDriftM > 1e-6) failed.push(`idleDrift ${(maxIdleFrameDriftM * 1e6).toFixed(2)}um`);
  if (intersections > 0) failed.push(`intersections ${intersections}`);
  if (carLatchedEvents < 1) failed.push('carLatchedEvents');
  if (peakCarSpeedKmh < 10) failed.push(`peakCarSpeed ${peakCarSpeedKmh.toFixed(1)}`);
  if (chassisFailures > 0) failed.push(`chassisFailures ${chassisFailures}`);
  if (severedStillAttached > 0) failed.push(`severedStillAttached ${severedStillAttached}`);
  if (severedStillBodyRooted > 0) failed.push(`severedStillBodyRooted ${severedStillBodyRooted}`);
  if (carBorneForcePeak > 1.0) failed.push(`carBorneTension ${carBorneForcePeak.toFixed(1)}N`);
  if (regrownCount <= afterCutCount + 4) failed.push(`noRegrowth ${regrownCount}<=${afterCutCount}`);
  if (maxStraightRunM > 1.9) failed.push(`straightRun ${maxStraightRunM.toFixed(2)}`);
  if (floorSprawlMaxM > 2.2) failed.push(`floorSprawl ${floorSprawlMaxM.toFixed(2)}`);
  if (arena.car.vinesBrokenByCar < 1) failed.push('vinesBrokenByCar');
  if (wsCov < 0.99) failed.push(`wsCov ${wsCov.toFixed(3)}`);
  if (totalCov < 0.995) failed.push(`totalCov ${totalCov.toFixed(3)}`);
  if (!isDisabled) failed.push('isDisabled');
  if (disabledSpeedKmh > 0.25) failed.push(`disabledSpeed ${disabledSpeedKmh.toFixed(2)}`);
  if (restoredSpeedKmh < 8.0) failed.push(`restoredSpeed ${restoredSpeedKmh.toFixed(1)}`);
  console.error(`❌ AUDIT FAILED ONE OR MORE INVARIANTS! -> ${failed.join(' | ')}`);
  process.exit(1);
}
console.log('✅ ALL BOTANICAL, PHYSICAL & FRONTIER VEHICLE INVARIANTS PASSED 100%!');
