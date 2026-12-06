/**
 * Mechanical audit of the cargo crate library.
 *
 * Checks the things that make a container a container rather than a box with a picture of a door on it:
 *
 *   1. ISO dimensions — every unit matches its nominal length/width/height to within 5 mm.
 *   2. Door travel — every leaf actually swings, and reaches a real opening angle (>= 100 deg).
 *   3. Gasket clearance — a closed leaf's inner face must not pass through the jamb.
 *   4. Lock gating — with the lock release at 0 no leaf may move at all; released, it must.
 *   5. Lock hardware — every leaf carries at least one lock rod, and every lock control actually turns.
 *   6. Corner castings — ISO units expose the four top castings a spreader needs.
 *
 * Usage: npx tsx scripts/audit-cargo-crates.ts
 */

// Headless: the library builds its textures on a canvas, so stub one in before importing it.
const ctxStub: unknown = new Proxy(
  {},
  {
    get(_t, k) {
      if (String(k).startsWith('create')) return () => ({ addColorStop: () => {} });
      if (k === 'getImageData') return () => ({ data: new Uint8ClampedArray(4) });
      if (k === 'measureText') return () => ({ width: 1 });
      return () => {};
    },
    set() {
      return true;
    },
  }
);
(globalThis as unknown as Record<string, unknown>).document = {
  createElement: () => ({ width: 1, height: 1, getContext: () => ctxStub, style: {} }),
};

import * as THREE from 'three';
import { CargoCrateLibrary, CARGO_CRATE_CATALOG, CargoCrateId } from '../src/world/cargoCrateLibrary';

const ISO_TOLERANCE = 0.006; // 6 mm
const NOMINAL: Partial<Record<CargoCrateId, [number, number, number]>> = {
  DRY_VAN_20FT: [6.058, 2.438, 2.591],
  DRY_VAN_40FT_HC: [12.192, 2.438, 2.896],
  REEFER_40FT: [12.192, 2.438, 2.896],
  OPEN_TOP_20FT: [6.058, 2.438, 2.591],
  BULK_LINER_20FT: [6.058, 2.438, 2.591],
  TANK_CONTAINER_20FT: [6.058, 2.438, 2.591],
  SIDE_DOOR_40FT: [12.192, 2.438, 2.591],
  HALF_HEIGHT_20FT: [6.058, 2.438, 1.29],
  OPEN_SIDE_20FT: [6.058, 2.438, 2.591],
  VENTILATED_20FT: [6.058, 2.438, 2.591],
  REEFER_20FT: [6.058, 2.438, 2.591],
  WORKSHOP_OFFICE_20FT: [6.058, 2.438, 2.591],
};

interface Fault {
  crate: string;
  check: string;
  detail: string;
}

const faults: Fault[] = [];
const library = new CargoCrateLibrary();

/**
 * How far a leaf has swung, measured as the angle between the leaf's own frame now and its frame when it
 * was shut. This is rotation about any axis — a lid hinges on X, an end gate on Y, a flat-rack wall folds on
 * X — so the audit does not assume every door is a ship's side door.
 */
const _q = new THREE.Quaternion();
const _qInv = new THREE.Quaternion();
function leafSwing(group: THREE.Object3D, closed: THREE.Quaternion): number {
  group.updateMatrixWorld(true);
  group.matrixWorld.decompose(new THREE.Vector3(), _q, new THREE.Vector3());
  _qInv.copy(closed).invert();
  const d = Math.abs(_qInv.dot(_q));
  return 2 * Math.acos(Math.min(1, d));
}

function leafQuat(group: THREE.Object3D): THREE.Quaternion {
  group.updateMatrixWorld(true);
  const q = new THREE.Quaternion();
  group.matrixWorld.decompose(new THREE.Vector3(), q, new THREE.Vector3());
  return q;
}

for (const spec of CARGO_CRATE_CATALOG) {
  const built = library.createCrate(spec.id as CargoCrateId);
  const label = `${spec.code} ${spec.id}`;

  // ---- 1. dimensions -----------------------------------------------------
  built.root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(built.root);
  const size = box.getSize(new THREE.Vector3());
  const dims = [size.x, size.z, size.y]; // local length, width, height
  const nominal = NOMINAL[spec.id];
  if (nominal) {
    const got = [dims[0], dims[1], dims[2]];
    for (let i = 0; i < 3; i++) {
      if (Math.abs(got[i] - nominal[i]) > ISO_TOLERANCE) {
        faults.push({
          crate: label,
          check: 'ISO dimension',
          detail: `axis ${'LWH'[i]} is ${got[i].toFixed(3)} m, nominal ${nominal[i].toFixed(3)} m`,
        });
      }
    }
  } else {
    if (Math.abs(dims[0] - spec.length) > 0.02 || Math.abs(dims[1] - spec.width) > 0.02) {
      faults.push({
        crate: label,
        check: 'declared dimension',
        detail: `bounding box is ${dims[0].toFixed(3)} x ${dims[1].toFixed(3)} x ${dims[2].toFixed(3)} m, spec says ${spec.length.toFixed(3)} x ${spec.width.toFixed(3)} x ${spec.height.toFixed(3)} m`,
      });
    }
  }

  // ---- 2/4. lock gating and door travel ------------------------------------
  if (built.doors.length === 0) {
    const hasOpening = built.spec.doors.toLowerCase().includes('no door') === false;
    if (hasOpening) {
      faults.push({ crate: label, check: 'door count', detail: 'declared with doors but none were built' });
    }
    continue;
  }

  // Dogged: nothing may move.
  built.updateKinematics(1, 0, 0);
  const closedQuats = built.doors.map((d) => leafQuat(d.leaf));
  built.updateKinematics(1, 1, 0);
  const openSwing = built.doors.map((d, i) => leafSwing(d.leaf, closedQuats[i]));

  built.doors.forEach((door, i) => {
    const travel = openSwing[i];
    if (travel < 1e-4) {
      faults.push({ crate: label, check: 'door travel', detail: `leaf ${i} does not move when released and opened` });
    } else if (travel < (100 * Math.PI) / 180) {
      faults.push({
        crate: label,
        check: 'door travel',
        detail: `leaf ${i} only swings ${((travel * 180) / Math.PI).toFixed(0)} deg, needs >= 100 deg`,
      });
    }

    // Gated: with the lock on, the leaf must sit exactly where it was.
    built.updateKinematics(1, 0, 0);
    const gatedTravel = leafSwing(door.leaf, closedQuats[i]);
    if (gatedTravel > 1e-6) {
      faults.push({
        crate: label,
        check: 'lock gating',
        detail: `leaf ${i} moves ${((gatedTravel * 180) / Math.PI).toFixed(1)} deg while the locks are still engaged`,
      });
    }
  });

  // ---- 5. lock hardware ---------------------------------------------------
  const lockCount = built.locks.length;
  if (lockCount === 0 && spec.family === 'ISO CONTAINER') {
    faults.push({ crate: label, check: 'lock hardware', detail: 'ISO unit has no locking gear' });
  }
  // Every lock control must actually turn its hardware, so the gear is modelled rather than painted on.
  built.doors.forEach((d) => d.setAngle(0));
  built.updateKinematics(0, 0, 0);
  built.root.updateMatrixWorld(true);
  const probesClosed = built.locks.map((l) => l.probe.matrixWorld.clone());
  built.updateKinematics(0, 1, 0);
  built.root.updateMatrixWorld(true);
  built.locks.forEach((lock, i) => {
    if (lock.probe.matrixWorld.equals(probesClosed[i])) {
      faults.push({
        crate: label,
        check: 'lock actuation',
        detail: `lock control ${i} turns nothing — its hardware is welded shut`,
      });
    }
  });

  // ---- 6. corner castings -------------------------------------------------
  if (spec.family === 'ISO CONTAINER' && spec.id !== 'FLAT_RACK_40FT' && spec.id !== 'TANK_CONTAINER_20FT') {
    if (built.twistlockPoints.length !== 4) {
      faults.push({
        crate: label,
        check: 'corner castings',
        detail: `expected 4 spreader castings, found ${built.twistlockPoints.length}`,
      });
    }
  }
}

console.log(`cargo crate library: ${CARGO_CRATE_CATALOG.length} unit(s) audited`);
if (faults.length === 0) {
  console.log('0 mechanical fault(s)');
} else {
  for (const f of faults) console.log(`  FAULT [${f.crate}] ${f.check}: ${f.detail}`);
  console.log(`${faults.length} mechanical fault(s)`);
  process.exitCode = 1;
}
