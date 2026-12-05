import * as THREE from 'three';
import {
  getVineSpeciesSpec,
  VineSpeciesId,
  VineSpeciesSpec,
} from './vineSpeciesSpecs';
import { VineBotanyAssetPack } from './vineBotanyAssets';
import { MovingTargetBody, VineArenaEnvironment } from './vineArenaEnvironment';
import { GlitterAttractorSystem } from './glitterAttractorSystem';
import { CAR_BODY_ID, CAR_GRAB_HARDPOINTS } from './vineVehicleController';

export type VineHunterState = 'NONE' | 'EXPLORING' | 'PURSUING' | 'LATCHED' | 'COOLDOWN';

/**
 * Two genuinely different vehicle mechanics:
 *  - `ENTANGLE`  the sticky lasso. Adhesive holdfasts *bond* onto the hull (no give, no line),
 *                and start wrapping the chassis the instant they bond.
 *  - `GRAPNEL`   the shooting tendril. A spring-loaded grappling line *hooks* a hardpoint with
 *                real elastic give, so the car can tow it (drag + partial immobilisation) and
 *                eventually tear it free, instead of being nailed to the floor.
 */
export type VineGrabMode = 'ENTANGLE' | 'GRAPNEL';

export interface VineNode {
  id: number;
  plantId: number;
  speciesId: VineSpeciesId;
  parentIdx: number;
  children: number[];
  depth: number;

  pos: THREE.Vector3;
  prevPos: THREE.Vector3;
  /** Smooth velocity (m/s) for critically-damped organic reaching & relaxation */
  vel: THREE.Vector3;
  /** Biological curved rest posture (world space, or synced from rootBodyId) */
  restPos: THREE.Vector3;
  /** Local-space rest offset when rooted onto a moving rigid body */
  restLocalOnBody: THREE.Vector3;
  /** Local-space forward tangent & surface normal when rooted on a moving vehicle */
  localForwardOnBody: THREE.Vector3;
  localNormalOnBody: THREE.Vector3;

  forward: THREE.Vector3;
  surfaceNormal: THREE.Vector3;

  restLen: number;
  targetSegLen: number;
  radius: number;
  targetRadius: number;
  age: number;
  lignification: number; // 0..1 green herbaceous -> woody bark
  strain: number; // 0..1+ tensile stretch ratio
  sapPulse: number; // 0..1 bioluminescent sap / nutrient wave

  isRoot: boolean;
  rootBodyId: string | null;
  attachedBodyId: string | null;
  attachedLocalPos: THREE.Vector3;
  hasSurfaceHoldfast: boolean;
  holdfastPos: THREE.Vector3;

  /** Consecutive internodes away from non-floor architecture (prevents skyward poles!) */
  unsupportedSpan: number;
  /** Natural maturation flag (e.g. completed weeping curtain drape) */
  matureStop: boolean;

  hunterState: VineHunterState;
  targetBodyId: string | null;
  hunterCooldown: number;
  /** Smooth [0..1] active reach blend (0 = 100% motionless rest pose) */
  activeReachBlend: number;
  /** Smooth [0..1] contact latch blend (prevents 1-frame snap onto grabbed object!) */
  latchBlend: number;
  /** Duration latched to vehicle before sprouting a creeper vine onto the car hull/windshield */
  latchedCarTimer: number;
  colonizedCar: boolean;
  /** How this vine holds a vehicle: adhesive lasso wrap, or elastic grappling line */
  grabMode: VineGrabMode;
  /** Metres this tip has wrapped around the vehicle chassis (ENTANGLE only) */
  wrapDistance: number;
  /** Current elastic stretch of a grappling line, 0..1 of its breaking strain (GRAPNEL only) */
  tetherLoad: number;
  /** Committed pursuit time remaining (prevents PURSUING <-> EXPLORING flicker while reaching) */
  pursuitHold: number;
  /** Wrap distance at which this tip last dropped a fresh creeper root onto the vehicle */
  lastWrapSeedAt: number;
  /** 0..1 progressive peel-off / tear-out of a vehicle grip under a sustained tow */
  peelLoad: number;
  circumnutationPhase: number;
  chirality: number; // +1 right-handed, -1 left-handed

  severed: boolean;
  severTimer: number;
}

type OrganKind =
  | 'IVY_LEAF'
  | 'LUX_LEAF'
  | 'WISTERIA_LEAF'
  | 'WISTERIA_RACEME'
  | 'PASSION_FLOWER'
  | 'LANTERN_POD'
  | 'ROOTLET_PAD'
  | 'THORN_SPINE';

interface OrganAttachment {
  kind: OrganKind;
  nodeIdx: number;
  azimuth: number;
  tilt: number;
  scale: number;
  targetScale: number;
  phase: number;
}

interface CoiledTendrilSpring {
  active: boolean;
  fromNodeIdx: number;
  toBodyId: string | null;
  staticAnchorPos: THREE.Vector3;
  localBodyOffset: THREE.Vector3;
}

export interface VineSimStats {
  plants: number;
  nodes: number;
  organs: number;
  activeGrabs: number;
  /** Tendrils currently coiled/wrapping around a vehicle (mechanics #1: WRAP) */
  activeWraps: number;
  /** Tendrils currently bonded by adhesive pad or grappling hook (mechanics #2: STICK) */
  activeSticks: number;
  tendrilCount: number;
}

const GOLDEN_ANGLE = 2.399963229728653; // 137.50776 deg phyllotaxis
const RADIAL_SIDES = 7;
const RING_VERTS = RADIAL_SIDES + 1;
const MAX_STEM_RINGS = 7800;
const MAX_STEM_VERTS = MAX_STEM_RINGS * RING_VERTS;
const MAX_STEM_INDICES = MAX_STEM_RINGS * RADIAL_SIDES * 6;
const MAX_ORGANS_PER_BATCH = 4800;
const MAX_NODES_CAP = 5200;

// Zero-Allocation 3D Uniform Spatial Hash Grid for Capsule-vs-Capsule Non-Intersection
const HASH_SIZE = 8192;
const HASH_MASK = HASH_SIZE - 1;
const GRID_CELL_SIZE = 0.36;
const INV_GRID_CELL = 1.0 / GRID_CELL_SIZE;

/**
 * Core Real-Time Botanical Vine Growth, Non-Intersecting Capsule Physics,
 * Glitter Space Colonization & Smooth Intelligent Object-Grasping Engine.
 */
export class VineSimulationEngine {
  public readonly root = new THREE.Group();
  public readonly nodes: VineNode[] = [];

  public params = {
    growthSpeed: 1.0,
    intelligence: 1.15,
    windStrength: 0.0, // Default 0.0 so vines NEVER wiggle randomly on idle frames!
    phototropismScale: 1.0,
    sunAzimuthDeg: 38,
    sunElevationDeg: 56,
    breakThresholdScale: 1.0,
  };

  public onVineSnapped: ((pos: THREE.Vector3) => void) | null = null;
  public onVineBrokenByCar: ((pos: THREE.Vector3) => void) | null = null;
  public onCarColonizedByVine: ((species: VineSpeciesSpec) => void) | null = null;
  public onObjectGrabbedByVine:
    | ((body: MovingTargetBody, species: VineSpeciesSpec) => void)
    | null = null;

  private readonly assets: VineBotanyAssetPack;
  private readonly arena: VineArenaEnvironment;
  private readonly glitter: GlitterAttractorSystem;

  private nextNodeId = 1;
  private nextPlantId = 1;
  private readonly plantNodeCounts = new Map<number, number>();
  private readonly organs: OrganAttachment[] = [];
  private readonly tendrilSprings: CoiledTendrilSpring[] = [];

  // Interactive User Grabbing State
  public userGrabbedNodeIdx = -1;
  public readonly userGrabTarget = new THREE.Vector3();

  // Dynamic Continuous Stem BufferGeometry
  private readonly stemGeo: THREE.BufferGeometry;
  private readonly stemPositions: Float32Array;
  private readonly stemNormals: Float32Array;
  private readonly stemUvs: Float32Array;
  private readonly stemColors: Float32Array;
  private readonly stemIndices: Uint32Array;
  private readonly stemMesh: THREE.Mesh;

  // Instanced Botanical Organ Batches
  private readonly ivyLeafMesh: THREE.InstancedMesh;
  private readonly luxLeafMesh: THREE.InstancedMesh;
  private readonly wisteriaLeafMesh: THREE.InstancedMesh;
  private readonly racemeMesh: THREE.InstancedMesh;
  private readonly passionFlowerMesh: THREE.InstancedMesh;
  private readonly lanternPodMesh: THREE.InstancedMesh;
  private readonly rootletPadMesh: THREE.InstancedMesh;
  private readonly thornMesh: THREE.InstancedMesh;
  private readonly tendrilHelixLeftMesh: THREE.InstancedMesh;
  private readonly tendrilHelixRightMesh: THREE.InstancedMesh;

  // Spatial Hash Buffers (zero GC allocation per frame)
  private readonly hashHeads = new Int32Array(HASH_SIZE);
  private readonly hashNext = new Int32Array(MAX_NODES_CAP);
  private readonly nodeFreeCompliance = new Float32Array(MAX_NODES_CAP);

  // Reusable math scratchpad
  private readonly _vA = new THREE.Vector3();
  private readonly _vB = new THREE.Vector3();
  private readonly _vC = new THREE.Vector3();
  private readonly _vD = new THREE.Vector3();
  private readonly _vE = new THREE.Vector3();
  private readonly _vF = new THREE.Vector3();
  private readonly _vG = new THREE.Vector3();
  /**
   * Frame-start pose of every node, keyed by stable node id so that in-place node-array
   * compaction can never invalidate it. This is the reference for the rendered-motion guard.
   */
  private frameStartPos = new Map<number, THREE.Vector3>();
  private readonly _cA = new THREE.Vector3();
  private readonly _cB = new THREE.Vector3();
  private readonly _sep = new THREE.Vector3();
  private readonly _u1 = new THREE.Vector3();
  private readonly _u2 = new THREE.Vector3();
  private readonly _sunDir = new THREE.Vector3(0.45, 0.82, 0.35).normalize();
  private readonly _up = new THREE.Vector3(0, 1, 0);
  private readonly _mat4 = new THREE.Matrix4();
  private readonly _quat = new THREE.Quaternion();
  private readonly _scale = new THREE.Vector3();
  private readonly _colA = new THREE.Color();
  private readonly _colB = new THREE.Color();
  private readonly _colStress = new THREE.Color(0xe62e3d);
  private readonly _colSap = new THREE.Color(0x52ffe8);
  private cleanupAccum = 0;

  constructor(
    assets: VineBotanyAssetPack,
    arena: VineArenaEnvironment,
    glitter: GlitterAttractorSystem
  ) {
    this.assets = assets;
    this.arena = arena;
    this.glitter = glitter;
    this.root.name = 'LivingVinesEngineRoot';

    // 1. Dynamic Swept Tubular Stem Mesh
    this.stemGeo = new THREE.BufferGeometry();
    this.stemPositions = new Float32Array(MAX_STEM_VERTS * 3);
    this.stemNormals = new Float32Array(MAX_STEM_VERTS * 3);
    this.stemUvs = new Float32Array(MAX_STEM_VERTS * 2);
    this.stemColors = new Float32Array(MAX_STEM_VERTS * 3);
    this.stemIndices = new Uint32Array(MAX_STEM_INDICES);

    const posAttr = new THREE.BufferAttribute(this.stemPositions, 3);
    posAttr.setUsage(THREE.DynamicDrawUsage);
    const normAttr = new THREE.BufferAttribute(this.stemNormals, 3);
    normAttr.setUsage(THREE.DynamicDrawUsage);
    const uvAttr = new THREE.BufferAttribute(this.stemUvs, 2);
    uvAttr.setUsage(THREE.DynamicDrawUsage);
    const colAttr = new THREE.BufferAttribute(this.stemColors, 3);
    colAttr.setUsage(THREE.DynamicDrawUsage);
    const idxAttr = new THREE.BufferAttribute(this.stemIndices, 1);
    idxAttr.setUsage(THREE.DynamicDrawUsage);

    this.stemGeo.setAttribute('position', posAttr);
    this.stemGeo.setAttribute('normal', normAttr);
    this.stemGeo.setAttribute('uv', uvAttr);
    this.stemGeo.setAttribute('color', colAttr);
    this.stemGeo.setIndex(idxAttr);
    this.stemGeo.setDrawRange(0, 0);

    this.stemMesh = new THREE.Mesh(this.stemGeo, assets.stemMaterial);
    this.stemMesh.frustumCulled = false;
    this.stemMesh.castShadow = true;
    this.stemMesh.receiveShadow = true;
    this.root.add(this.stemMesh);

    // 2. Instanced Botanical Organ Batches
    const makeBatch = (
      geo: THREE.BufferGeometry,
      mat: THREE.Material,
      cap: number,
      castShadow = true,
      colored = false
    ) => {
      const im = new THREE.InstancedMesh(geo, mat, cap);
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      im.count = 0;
      im.frustumCulled = false;
      im.castShadow = castShadow;
      im.receiveShadow = true;
      if (colored) {
        im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
        im.instanceColor.setUsage(THREE.DynamicDrawUsage);
      }
      this.root.add(im);
      return im;
    };

    this.ivyLeafMesh = makeBatch(
      assets.ivyLeafGeo,
      assets.leafMaterial,
      MAX_ORGANS_PER_BATCH,
      true,
      true
    );
    this.luxLeafMesh = makeBatch(assets.ivyLeafGeo, assets.luxLeafMaterial, 2200, false, true);
    this.wisteriaLeafMesh = makeBatch(
      assets.compoundLeafGeo,
      assets.leafMaterial,
      3200,
      true,
      true
    );
    this.racemeMesh = makeBatch(assets.racemeClusterGeo, assets.racemeMaterial, 900, true);
    this.passionFlowerMesh = makeBatch(
      assets.passionFlowerGeo,
      assets.coronaFlowerMaterial,
      600,
      false
    );
    this.lanternPodMesh = makeBatch(assets.lanternPodGeo, assets.lanternPodMaterial, 800, false);
    this.rootletPadMesh = makeBatch(
      assets.rootletPadGeo,
      assets.rootletPadMaterial,
      MAX_ORGANS_PER_BATCH,
      false
    );
    this.thornMesh = makeBatch(assets.thornSpineGeo, assets.thornClawMaterial, 2600, false);
    this.tendrilHelixLeftMesh = makeBatch(
      assets.perversionTendrilGeo,
      assets.tendrilSpringMaterial,
      600,
      false
    );
    this.tendrilHelixRightMesh = makeBatch(
      assets.perversionTendrilGeo,
      assets.tendrilSpringMaterial,
      600,
      false
    );
  }

  // ===========================================================================
  // 3D SPATIAL HASH & EXACT CAPSULE-VS-CAPSULE SEGMENT GEOMETRY
  // ===========================================================================

  private hashCell(cx: number, cy: number, cz: number): number {
    return (
      ((Math.imul(cx, 73856093) ^ Math.imul(cy, 19349663) ^ Math.imul(cz, 83492791)) >>> 0) &
      HASH_MASK
    );
  }

  private rebuildSpatialHash(): void {
    this.hashHeads.fill(-1);
    const count = this.nodes.length;
    for (let i = 0; i < count; i++) {
      const n = this.nodes[i];
      if (n.parentIdx < 0) {
        this.hashNext[i] = -1;
        continue;
      }
      const p = this.nodes[n.parentIdx];
      const mx = (n.pos.x + p.pos.x) * 0.5;
      const my = (n.pos.y + p.pos.y) * 0.5;
      const mz = (n.pos.z + p.pos.z) * 0.5;
      const cx = Math.floor(mx * INV_GRID_CELL);
      const cy = Math.floor(my * INV_GRID_CELL);
      const cz = Math.floor(mz * INV_GRID_CELL);
      const h = this.hashCell(cx, cy, cz);
      this.hashNext[i] = this.hashHeads[h];
      this.hashHeads[h] = i;
    }
  }

  /**
   * Exact 3D closest points between segment [p1..q1] and segment [p2..q2] (Ericson 2005).
   */
  private closestPointsSegmentSegment(
    p1: THREE.Vector3,
    q1: THREE.Vector3,
    p2: THREE.Vector3,
    q2: THREE.Vector3,
    outC1: THREE.Vector3,
    outC2: THREE.Vector3
  ): { s: number; t: number; distSq: number } {
    const d1x = q1.x - p1.x;
    const d1y = q1.y - p1.y;
    const d1z = q1.z - p1.z;
    const d2x = q2.x - p2.x;
    const d2y = q2.y - p2.y;
    const d2z = q2.z - p2.z;
    const rx = p1.x - p2.x;
    const ry = p1.y - p2.y;
    const rz = p1.z - p2.z;

    const a = d1x * d1x + d1y * d1y + d1z * d1z;
    const e = d2x * d2x + d2y * d2y + d2z * d2z;
    const f = d2x * rx + d2y * ry + d2z * rz;

    let s = 0;
    let t = 0;

    if (a <= 1e-8 && e <= 1e-8) {
      s = 0;
      t = 0;
    } else if (a <= 1e-8) {
      s = 0;
      t = THREE.MathUtils.clamp(f / e, 0, 1);
    } else {
      const c = d1x * rx + d1y * ry + d1z * rz;
      if (e <= 1e-8) {
        t = 0;
        s = THREE.MathUtils.clamp(-c / a, 0, 1);
      } else {
        const b = d1x * d2x + d1y * d2y + d1z * d2z;
        const denom = a * e - b * b;
        if (denom > 1e-8) {
          s = THREE.MathUtils.clamp((b * f - c * e) / denom, 0, 1);
        } else {
          s = 0;
        }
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

    outC1.set(p1.x + d1x * s, p1.y + d1y * s, p1.z + d1z * s);
    outC2.set(p2.x + d2x * t, p2.y + d2y * t, p2.z + d2z * t);
    const dx = outC1.x - outC2.x;
    const dy = outC1.y - outC2.y;
    const dz = outC1.z - outC2.z;
    return { s, t, distSq: dx * dx + dy * dy + dz * dz };
  }

  /**
   * Computes steric repulsion away from nearby existing vine segments so growing shoots
   * steer smoothly around neighbors instead of crossing into them.
   */
  private queryStemStericField(
    probePos: THREE.Vector3,
    excludeIdx: number,
    excludeParentIdx: number,
    outRepulse: THREE.Vector3
  ): { nearbyCount: number; minClearance: number } {
    outRepulse.set(0, 0, 0);
    let nearbyCount = 0;
    let minClearance = Infinity;

    const cx = Math.floor(probePos.x * INV_GRID_CELL);
    const cy = Math.floor(probePos.y * INV_GRID_CELL);
    const cz = Math.floor(probePos.z * INV_GRID_CELL);

    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        for (let dz = -1; dz <= 1; dz++) {
          let j = this.hashHeads[this.hashCell(cx + dx, cy + dy, cz + dz)];
          while (j >= 0) {
            const other = this.nodes[j];
            const opIdx = other.parentIdx;
            if (
              j !== excludeIdx &&
              j !== excludeParentIdx &&
              opIdx !== excludeIdx &&
              opIdx !== excludeParentIdx &&
              opIdx >= 0 &&
              !other.severed
            ) {
              const op = this.nodes[opIdx];
              const abx = other.pos.x - op.pos.x;
              const aby = other.pos.y - op.pos.y;
              const abz = other.pos.z - op.pos.z;
              const abLenSq = abx * abx + aby * aby + abz * abz;
              let t = 0.5;
              if (abLenSq > 1e-7) {
                t = THREE.MathUtils.clamp(
                  ((probePos.x - op.pos.x) * abx +
                    (probePos.y - op.pos.y) * aby +
                    (probePos.z - op.pos.z) * abz) /
                    abLenSq,
                  0,
                  1
                );
              }
              const qx = op.pos.x + abx * t;
              const qy = op.pos.y + aby * t;
              const qz = op.pos.z + abz * t;
              const rx = probePos.x - qx;
              const ry = probePos.y - qy;
              const rz = probePos.z - qz;
              const dist = Math.sqrt(rx * rx + ry * ry + rz * rz);
              const segRad = THREE.MathUtils.lerp(op.radius, other.radius, t);
              const senseShell = segRad + 0.16;

              if (dist < senseShell) {
                nearbyCount++;
                const clearance = dist - segRad;
                if (clearance < minClearance) minClearance = clearance;
                if (dist > 1e-4) {
                  const w = Math.pow(1.0 - dist / senseShell, 1.4) / dist;
                  outRepulse.x += rx * w;
                  outRepulse.y += ry * w;
                  outRepulse.z += rz * w;
                }
              }
            }
            j = this.hashNext[j];
          }
        }
      }
    }

    if (outRepulse.lengthSq() > 1e-6) {
      outRepulse.normalize();
    }
    return { nearbyCount, minClearance };
  }

  /**
   * Skototropism: finds direction toward the nearest vertical architectural support
   * so floor-seeded climbing vines head directly to a column/wall and climb upward.
   */
  private findDirectionToNearestVerticalSupport(pos: THREE.Vector3): THREE.Vector3 {
    let bestDistSq = Infinity;
    const bestTarget = new THREE.Vector3(pos.x, pos.y + 1, pos.z - 2);

    for (let i = 0; i < this.arena.staticColliders.length; i++) {
      const col = this.arena.staticColliders[i];
      if (col.id === 'floor_slab' || col.center.y < 0.25) continue;
      const dx = col.center.x - pos.x;
      const dz = col.center.z - pos.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestTarget.set(col.center.x, Math.max(pos.y + 0.12, 0.28), col.center.z);
      }
    }
    return bestTarget.sub(pos).normalize();
  }

  // ===========================================================================
  // PUBLIC SEEDING, INTERACTION & PRUNING API
  // ===========================================================================

  public plantSeed(
    worldPos: THREE.Vector3,
    surfaceNormal: THREE.Vector3,
    speciesId: VineSpeciesId,
    initialHeading?: THREE.Vector3,
    attachedBody: MovingTargetBody | null = null,
    initialGrowSteps = 0
  ): number {
    if (this.nodes.length >= MAX_NODES_CAP - 32) return -1;

    const spec = getVineSpeciesSpec(speciesId);
    const plantId = this.nextPlantId++;
    this.plantNodeCounts.set(plantId, 2);

    const rootPos = worldPos.clone().addScaledVector(surfaceNormal, spec.tipRadius * 2.2 + 0.012);
    if (rootPos.y < spec.tipRadius * 2.2 + 0.012) {
      rootPos.y = spec.tipRadius * 2.2 + 0.012;
    }

    // Ensure newly planted root crown has clean trunk clearance from ALL existing roots/stems!
    const accumPush = new THREE.Vector3();
    for (let pass = 0; pass < 12; pass++) {
      accumPush.set(0, 0, 0);
      let overlaps = 0;
      for (let k = 0; k < this.nodes.length; k++) {
        const other = this.nodes[k];
        if (other.severed) continue;
        const minRootSep = spec.maxRadius + getVineSpeciesSpec(other.speciesId).maxRadius + 0.032;
        const dVec = this._vA.subVectors(rootPos, other.pos);
        const d = dVec.length();
        if (d < minRootSep) {
          if (d > 1e-4) dVec.divideScalar(d);
          else dVec.set(Math.cos(plantId * 2.399), 0, Math.sin(plantId * 2.399));
          accumPush.addScaledVector(dVec, minRootSep - d + 0.01);
          overlaps++;
        }
      }
      if (overlaps === 0) break;
      const dotN = accumPush.dot(surfaceNormal);
      accumPush.addScaledVector(surfaceNormal, -dotN);
      if (accumPush.lengthSq() < 1e-4) {
        this.buildOrthonormalBasis(surfaceNormal, this._u1, this._u2);
        accumPush.copy(this._u1).multiplyScalar(0.12);
      }
      rootPos.add(accumPush);
      if (rootPos.y < spec.tipRadius * 2.2 + 0.012) {
        rootPos.y = spec.tipRadius * 2.2 + 0.012;
      }
    }

    let growDir: THREE.Vector3;
    if (attachedBody && attachedBody.id === CAR_BODY_ID) {
      // Snap seed directly onto the Car Hull / Windshield surface & aim toward uncovered windshield/hull!
      const localSeed = new THREE.Vector3();
      this.arena.car.worldToLocal(worldPos, localSeed);
      const localNorm = new THREE.Vector3();
      const carSdf = this.arena.car.queryLocalCarSurface(localSeed, localNorm);
      localSeed.addScaledVector(localNorm, spec.tipRadius * 2.0 + 0.014 - carSdf.distance);
      this.arena.car.localToWorld(localSeed, rootPos);
      surfaceNormal = localNorm.clone().applyQuaternion(this.arena.car.quaternion).normalize();

      const localAim = new THREE.Vector3(0, 0.35, -0.85);
      this.arena.car.findUncoveredTargetLocal(localSeed, localAim);
      const dotN = localAim.dot(localNorm);
      localAim.addScaledVector(localNorm, -dotN);
      if (localAim.lengthSq() < 0.01) localAim.set(0, 0.5, -0.86);
      localAim.normalize();
      growDir = localAim.applyQuaternion(this.arena.car.quaternion).normalize();
    } else if (initialHeading && initialHeading.lengthSq() > 0.01) {
      growDir = initialHeading.clone().normalize();
    } else if (speciesId === 'PREDATORY_SNARE') {
      growDir = new THREE.Vector3(
        (Math.random() - 0.5) * 0.16,
        0.98,
        (Math.random() - 0.5) * 0.16
      ).normalize();
    } else if (surfaceNormal.y > 0.8) {
      growDir = this.findDirectionToNearestVerticalSupport(rootPos);
      growDir.y = Math.max(0.12, growDir.y);
      growDir.normalize();
    } else {
      growDir = new THREE.Vector3(0, 1, 0);
      const dot = growDir.dot(surfaceNormal);
      growDir.addScaledVector(surfaceNormal, -dot);
      if (growDir.lengthSq() < 0.05) growDir.copy(surfaceNormal);
      growDir.normalize();
    }

    const rootLocalOffset = new THREE.Vector3();
    const localFwd = growDir.clone();
    const localNrm = surfaceNormal.clone();
    if (attachedBody) {
      const invQ = this._quat.copy(attachedBody.quaternion).invert();
      rootLocalOffset.copy(rootPos).sub(attachedBody.position).applyQuaternion(invQ);
      localFwd.applyQuaternion(invQ).normalize();
      localNrm.applyQuaternion(invQ).normalize();
    }

    const chirality =
      speciesId === 'WISTERIA_LIANA' ? 1 : plantId % 2 === 0 ? 1 : -1;
    const phase = (plantId * GOLDEN_ANGLE) % (Math.PI * 2);

    const rootIdx = this.nodes.length;
    const rootNode: VineNode = {
      id: this.nextNodeId++,
      plantId,
      speciesId,
      parentIdx: -1,
      children: [],
      depth: 0,
      pos: rootPos.clone(),
      prevPos: rootPos.clone(),
      vel: new THREE.Vector3(),
      restPos: rootPos.clone(),
      restLocalOnBody: rootLocalOffset.clone(),
      localForwardOnBody: localFwd,
      localNormalOnBody: localNrm,
      forward: growDir.clone(),
      surfaceNormal: surfaceNormal.clone(),
      restLen: 0,
      targetSegLen: spec.segmentLength,
      radius: spec.tipRadius * 2.4,
      targetRadius: spec.tipRadius * 2.4,
      age: 2.0,
      lignification: 0.45,
      strain: 0,
      sapPulse: 0.85,
      isRoot: true,
      rootBodyId: attachedBody ? attachedBody.id : null,
      attachedBodyId: attachedBody ? attachedBody.id : null,
      attachedLocalPos: rootLocalOffset,
      hasSurfaceHoldfast: true,
      holdfastPos: rootPos.clone(),
      unsupportedSpan: attachedBody ? 0 : surfaceNormal.y > 0.8 ? 1 : 0,
      matureStop: false,
      hunterState: 'NONE',
      targetBodyId: null,
      hunterCooldown: 0,
      activeReachBlend: 0,
      latchBlend: 0,
      latchedCarTimer: 0,
      colonizedCar: false,
      grabMode: 'ENTANGLE',
      wrapDistance: 0,
      tetherLoad: 0,
      pursuitHold: 0,
      lastWrapSeedAt: 0,
      peelLoad: 0,
      circumnutationPhase: phase,
      chirality,
      severed: false,
      severTimer: 0,
    };
    this.nodes.push(rootNode);

    this.rebuildSpatialHash();
    this.spawnChildApex(rootIdx, growDir, spec, spec.segmentLength * 0.45);

    if (initialGrowSteps > 0) {
      this.stepInitialGrowth(plantId, initialGrowSteps);
    }

    return plantId;
  }

  private stepInitialGrowth(plantId: number, steps: number): void {
    for (let s = 0; s < steps; s++) {
      this.rebuildSpatialHash();
      const snapshotLen = this.nodes.length;
      for (let i = 0; i < snapshotLen; i++) {
        const n = this.nodes[i];
        if (n.plantId !== plantId || n.isRoot || n.children.length > 0 || n.matureStop) continue;
        const spec = getVineSpeciesSpec(n.speciesId);
        const plantCount = this.plantNodeCounts.get(plantId) ?? 0;
        if (plantCount >= spec.maxNodesPerPlant) continue;

        n.restLen = n.targetSegLen;
        n.age += 0.32;
        if (n.parentIdx >= 0) {
          const p = this.nodes[n.parentIdx];
          if (n.rootBodyId === CAR_BODY_ID) {
            const locChild = p.restLocalOnBody
              .clone()
              .addScaledVector(n.localForwardOnBody, n.restLen);
            const locNrm = new THREE.Vector3();
            const cSdf = this.arena.car.queryLocalCarSurface(locChild, locNrm);
            locChild.addScaledVector(locNrm, n.radius + 0.016 - cSdf.distance);
            n.restLocalOnBody.copy(locChild);
            n.localNormalOnBody.copy(locNrm);
            this.arena.car.localToWorld(locChild, n.pos);
            n.prevPos.copy(n.pos);
            n.restPos.copy(n.pos);
            n.holdfastPos.copy(n.pos);
            n.surfaceNormal.copy(locNrm).applyQuaternion(this.arena.car.quaternion);
          } else {
            n.pos.copy(p.pos).addScaledVector(n.forward, n.restLen);
            this.enforceCleanPlacement(n.pos, i, n.parentIdx, n.radius);
            n.prevPos.copy(n.pos);
            n.restPos.copy(n.pos);
            n.holdfastPos.copy(n.pos);
            this.syncNodeLocalRestOnBody(n);
          }
        }

        const dir = this.computeBiologicalGrowthDirection(i, spec);
        if (!n.matureStop) {
          this.spawnChildApex(i, dir, spec, spec.segmentLength);
        }

        if (
          spec.branchProbability > 0 &&
          s > 3 &&
          s % 5 === 0 &&
          Math.random() < spec.branchProbability * 0.9
        ) {
          this.buildOrthonormalBasis(dir, this._u1, this._u2);
          const sideSign = s % 2 === 0 ? 1 : -1;
          const sdf = this.arena.queryClosestSupport(n.pos);
          let latTangent = this._u1.clone().multiplyScalar(sideSign);
          if (sdf.distance < 0.35) {
            latTangent = this._vB
              .crossVectors(sdf.normal, dir)
              .normalize()
              .multiplyScalar(sideSign);
          }
          const latDir = dir
            .clone()
            .multiplyScalar(0.74)
            .addScaledVector(latTangent, 0.65)
            .normalize();
          this.spawnChildApex(i, latDir, spec, spec.segmentLength * 0.65);
        }
      }
    }
    this.computeTargetPipeRadii(true);
    for (let p = 0; p < 3; p++) {
      this.rebuildSpatialHash();
      this.resolveInterVineCapsuleCollisions(true);
    }
    for (let i = 0; i < this.nodes.length; i++) {
      const n = this.nodes[i];
      if (n.plantId === plantId) {
        n.prevPos.copy(n.pos);
        n.vel.set(0, 0, 0);
      }
    }
    for (let i = 0; i < this.organs.length; i++) {
      this.organs[i].scale = this.organs[i].targetScale;
    }
  }

  public clearVinesOnBody(bodyId: string): void {
    // 1. Release any external vines latched onto this body
    for (let i = 0; i < this.nodes.length; i++) {
      const n = this.nodes[i];
      if (n.targetBodyId === bodyId || n.attachedBodyId === bodyId) {
        if (!n.isRoot && n.rootBodyId !== bodyId) {
          this.releaseLatchedVine(i, 1.5);
        }
      }
    }
    // 2. Mark all vines rooted on this body for immediate removal & compact!
    let anyRemoved = false;
    for (let i = 0; i < this.nodes.length; i++) {
      const n = this.nodes[i];
      if (n.rootBodyId === bodyId) {
        n.severed = true;
        n.severTimer = -1;
        anyRemoved = true;
      }
    }
    if (anyRemoved) {
      this.compactDecomposedSeveredNodes();
    }
    this.glitter.clearBodyParticles(bodyId);
    if (bodyId === CAR_BODY_ID) {
      this.arena.car.evaluateVineOvergrowth([]);
      this.arena.car.isDisabledByVines = false;
    }
  }

  public clearAllVines(): void {
    this.nodes.length = 0;
    this.organs.length = 0;
    this.tendrilSprings.length = 0;
    this.plantNodeCounts.clear();
    this.userGrabbedNodeIdx = -1;
    this.stemGeo.setDrawRange(0, 0);
    this.ivyLeafMesh.count = 0;
    this.luxLeafMesh.count = 0;
    this.wisteriaLeafMesh.count = 0;
    this.racemeMesh.count = 0;
    this.passionFlowerMesh.count = 0;
    this.lanternPodMesh.count = 0;
    this.rootletPadMesh.count = 0;
    this.thornMesh.count = 0;
    this.tendrilHelixLeftMesh.count = 0;
    this.tendrilHelixRightMesh.count = 0;
    this.arena.car.evaluateVineOvergrowth([]);
    this.arena.car.isDisabledByVines = false;
  }

  public findClosestNodeToRay(ray: THREE.Ray, maxRayDist = 0.38): number {
    let bestIdx = -1;
    let bestDistSq = maxRayDist * maxRayDist;
    let bestRayT = Infinity;
    const ptOnRay = new THREE.Vector3();

    for (let i = 0; i < this.nodes.length; i++) {
      const n = this.nodes[i];
      if (n.isRoot || n.severed) continue;
      ray.closestPointToPoint(n.pos, ptOnRay);
      const dSq = ptOnRay.distanceToSquared(n.pos);
      if (dSq < bestDistSq) {
        const rayT = ptOnRay.distanceTo(ray.origin);
        if (rayT < bestRayT + 0.25) {
          bestDistSq = dSq;
          bestRayT = rayT;
          bestIdx = i;
        }
      }
    }

    return bestIdx;
  }

  public hasLivingVineNear(
    worldPos: THREE.Vector3,
    radius: number,
    hostBodyId: string | null = null
  ): boolean {
    const rSq = radius * radius;
    for (let i = 0; i < this.nodes.length; i++) {
      const n = this.nodes[i];
      if (
        !n.severed &&
        n.rootBodyId === hostBodyId &&
        n.pos.distanceToSquared(worldPos) <= rSq
      ) {
        return true;
      }
    }
    return false;
  }

  public beginUserGrab(nodeIdx: number, worldTarget: THREE.Vector3): void {
    if (nodeIdx < 0 || nodeIdx >= this.nodes.length) return;
    this.userGrabbedNodeIdx = nodeIdx;
    this.userGrabTarget.copy(worldTarget);
  }

  public updateUserGrab(worldTarget: THREE.Vector3): void {
    this.userGrabTarget.copy(worldTarget);
  }

  public endUserGrab(): void {
    this.userGrabbedNodeIdx = -1;
  }

  public severSubtreeAt(nodeIdx: number, notifySnap = false): void {
    if (nodeIdx <= 0 || nodeIdx >= this.nodes.length) return;
    const target = this.nodes[nodeIdx];
    if (target.isRoot) return;

    const snapPos = target.pos.clone();
    if (target.parentIdx >= 0) {
      const parent = this.nodes[target.parentIdx];
      const cIdx = parent.children.indexOf(nodeIdx);
      if (cIdx >= 0) parent.children.splice(cIdx, 1);
      target.parentIdx = -1;
    }

    const stack = [nodeIdx];
    while (stack.length > 0) {
      const idx = stack.pop()!;
      const n = this.nodes[idx];
      if (!n.severed) {
        n.severed = true;
        n.severTimer = 7.5;
        n.hasSurfaceHoldfast = false;
        n.attachedBodyId = null;
        n.hunterState = 'NONE';
        n.targetBodyId = null;
        n.activeReachBlend = 0;
        n.latchBlend = 0;
        // A severed piece is dead tissue: it must let go of whatever it was clinging to. Without
        // this a cut-off creeper kept its `rootBodyId`, so it stayed glued to the chassis and was
        // dragged along by the car forever ("cut but still holding on").
        if (n.rootBodyId !== null) {
          const host = this.findMovingBody(n.rootBodyId);
          if (host) n.vel.copy(host.velocity).multiplyScalar(0.35);
          n.rootBodyId = null;
          n.restPos.copy(n.pos);
        }
        const prevCount = this.plantNodeCounts.get(n.plantId) ?? 1;
        this.plantNodeCounts.set(n.plantId, Math.max(0, prevCount - 1));
      }
      for (let c = 0; c < n.children.length; c++) {
        stack.push(n.children[c]);
      }
    }

    for (let s = this.tendrilSprings.length - 1; s >= 0; s--) {
      const sp = this.tendrilSprings[s];
      if (this.nodes[sp.fromNodeIdx]?.severed) {
        this.tendrilSprings.splice(s, 1);
      }
    }

    if (this.userGrabbedNodeIdx >= 0 && this.nodes[this.userGrabbedNodeIdx]?.severed) {
      this.userGrabbedNodeIdx = -1;
    }

    if (notifySnap && this.onVineSnapped) {
      this.onVineSnapped(snapPos);
    }
  }

  public pruneAlongRay(ray: THREE.Ray, cutRadius = 0.28): number {
    const hitIndices: number[] = [];
    const pt = new THREE.Vector3();
    for (let i = 0; i < this.nodes.length; i++) {
      const n = this.nodes[i];
      if (n.isRoot || n.severed || n.parentIdx < 0) continue;
      ray.closestPointToPoint(n.pos, pt);
      if (pt.distanceToSquared(n.pos) <= cutRadius * cutRadius) {
        hitIndices.push(i);
      }
    }
    for (let i = 0; i < hitIndices.length; i++) {
      const idx = hitIndices[i];
      if (!this.nodes[idx].severed && this.nodes[idx].parentIdx >= 0) {
        this.severSubtreeAt(idx, false);
      }
    }
    return hitIndices.length;
  }

  public getStats(): VineSimStats {
    let grabs = 0;
    let wraps = 0;
    let sticks = 0;
    const activePlants = new Set<number>();
    for (let i = 0; i < this.nodes.length; i++) {
      const n = this.nodes[i];
      if (!n.severed) activePlants.add(n.plantId);
      if (n.hunterState === 'LATCHED') {
        grabs++;
        if (n.grabMode === 'ENTANGLE') wraps++;
        else sticks++;
      }
    }
    return {
      plants: activePlants.size,
      nodes: this.nodes.length,
      organs: this.organs.length,
      activeGrabs: grabs,
      activeWraps: wraps,
      activeSticks: sticks,
      tendrilCount: this.tendrilSprings.length,
    };
  }

  // ===========================================================================
  // MAIN SIMULATION TICK
  // ===========================================================================

  public update(dt: number, elapsed: number): void {
    const clampedDt = Math.min(dt, 0.033);

    // Frame-start snapshot: everything the player can ever see move is clamped against this, so
    // no solver pass, depenetration impulse or apical step can produce a single-frame jump.
    this.captureFrameStartSnapshot();

    const az = THREE.MathUtils.degToRad(this.params.sunAzimuthDeg);
    const el = THREE.MathUtils.degToRad(this.params.sunElevationDeg);
    this._sunDir
      .set(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az))
      .normalize();

    this.rebuildSpatialHash();

    // 1. Biological Apical Growth, Glitter Colonization & Smooth Curved Trajectory
    if (this.params.growthSpeed > 0.001) {
      this.stepBiologicalGrowth(clampedDt);
    }
    this.stepOrganGrowthAndAging(clampedDt);

    // 2. Smooth Intelligent Prehensile Sensing, Reaching & Object Grasping
    this.stepIntelligentHuntingAndGrasping(clampedDt, elapsed);

    // 3. Continuous Smooth Pipe-Model Secondary Cambial Thickening (gated by growthSpeed!)
    if (this.params.growthSpeed > 0.001) {
      this.cleanupAccum += clampedDt;
      if (this.cleanupAccum >= 0.4) {
        this.cleanupAccum = 0;
        this.compactDecomposedSeveredNodes();
        this.computeTargetPipeRadii(false);
      }
      const radSmooth = Math.min(1.0, clampedDt * 2.2 * this.params.growthSpeed);
      for (let i = 0; i < this.nodes.length; i++) {
        const n = this.nodes[i];
        n.radius += (n.targetRadius - n.radius) * radSmooth;
      }
    } else {
      this.cleanupAccum += clampedDt;
      if (this.cleanupAccum >= 0.5) {
        this.cleanupAccum = 0;
        this.compactDecomposedSeveredNodes();
      }
    }

    // 4. Motion-Gated Critically-Damped Physics + Exact Non-Intersecting Capsule Solver!
    this.stepPhysicsAndConstraints(clampedDt, elapsed);

    // 5. Evaluate Car Windshield & Full-Hull Vine Overgrowth -> Immobilization Check!
    this.updateCarOvergrowthTelemetry();

    this.enforceRenderedMotionLimit();

    // 6. Rebuild Smooth Continuous Tubular Stem Mesh + Instanced Botanical Organs
    this.rebuildStemMesh();
    this.rebuildInstancedOrgans(elapsed);
  }

  private readonly _carLocalSamples: THREE.Vector3[] = [];
  private updateCarOvergrowthTelemetry(): void {
    this._carLocalSamples.length = 0;
    for (let i = 0; i < this.nodes.length; i++) {
      const n = this.nodes[i];
      if (!n.severed && n.rootBodyId === CAR_BODY_ID) {
        this._carLocalSamples.push(n.restLocalOnBody);
      }
    }
    this.arena.car.evaluateVineOvergrowth(this._carLocalSamples);
  }

  private syncNodeLocalRestOnBody(n: VineNode): void {
    if (!n.rootBodyId) return;
    const body = this.findMovingBody(n.rootBodyId);
    if (!body) return;
    const invQ = this._quat.copy(body.quaternion).invert();
    n.restLocalOnBody.copy(n.restPos).sub(body.position).applyQuaternion(invQ);
    n.localForwardOnBody.copy(n.forward).applyQuaternion(invQ).normalize();
    n.localNormalOnBody.copy(n.surfaceNormal).applyQuaternion(invQ).normalize();
  }

  private getWorldRestPos(n: VineNode, out: THREE.Vector3): THREE.Vector3 {
    if (n.rootBodyId) {
      const body = this.findMovingBody(n.rootBodyId);
      if (body) {
        return out.copy(n.restLocalOnBody).applyQuaternion(body.quaternion).add(body.position);
      }
    }
    return out.copy(n.restPos);
  }

  private findMovingBody(id: string | null): MovingTargetBody | null {
    if (!id) return null;
    for (let i = 0; i < this.arena.movingBodies.length; i++) {
      if (this.arena.movingBodies[i].id === id) return this.arena.movingBodies[i];
    }
    return null;
  }

  // ===========================================================================
  // 1. BIOLOGICAL GROWTH, CURVED ARCHITECTURAL WRAPPING & WEEPING DRAPES
  // ===========================================================================

  private stepBiologicalGrowth(dt: number): void {
    const currentLen = this.nodes.length;
    if (currentLen >= MAX_NODES_CAP - 32) return;

    for (let i = 0; i < currentLen; i++) {
      const n = this.nodes[i];
      if (n.severed || n.isRoot || n.matureStop) continue;
      if (
        n.children.length > 0 ||
        n.hunterState === 'LATCHED' ||
        n.hunterState === 'PURSUING' ||
        n.hunterState === 'COOLDOWN' ||
        n.activeReachBlend > 0.001 ||
        this.nodeFreeCompliance[i] > 0.001
      ) {
        continue;
      }

      const spec = getVineSpeciesSpec(n.speciesId);
      const plantCount = this.plantNodeCounts.get(n.plantId) ?? 0;
      const isOnCar = n.rootBodyId === CAR_BODY_ID;

      const field = this.glitter.queryFieldAt(
        n.pos,
        n.forward,
        isOnCar ? 2.1 : 2.75,
        isOnCar ? CAR_BODY_ID : null
      );
      // Car creepers get a coverage-scaled node budget: while panels/glass remain exposed the
      // creeper keeps spreading, and only throttles once the vehicle is (nearly) fully smothered.
      const baseMax = isOnCar ? Math.max(spec.maxNodesPerPlant, 110) : spec.maxNodesPerPlant;
      const carCoverageBudget = isOnCar
        ? 4 * Math.min(14, this.arena.car.uncoveredZoneCount)
        : 0;
      const maxAllowed =
        field.nearbyAttractors > 0
          ? baseMax + 110 + carCoverageBudget
          : baseMax + carCoverageBudget;
      if (plantCount >= maxAllowed) {
        n.matureStop = true;
        continue;
      }

      const nutrientBoost = field.nearbyAttractors > 0 ? 1.6 : isOnCar ? 1.25 : 1.0;
      // SPREADING ON A MOVING VEHICLE: a creeper can crawl across a parked or crawling chassis,
      // but it cannot establish new tissue on a bodywork travelling at speed — the shoot simply
      // gets wiped off the paint. This is what lets a driver outrun a colonisation attempt, and it
      // is why vines only ever smother a vehicle that has already been slowed to a crawl.
      let spreadingBoost = 1.0;
      if (isOnCar) {
        const hostBody = this.findMovingBody(CAR_BODY_ID);
        const hostSpeed = hostBody ? hostBody.velocity.length() : 0;
        // Creeping across bodywork is slow work: a creeper lays down ~40% of the tissue a free
        // climbing shoot would, so a vehicle only gets smothered after a real struggle.
        spreadingBoost =
          0.4 * THREE.MathUtils.clamp(1.0 - (hostSpeed - 0.9) / 3.4, 0, 1);
        if (spreadingBoost <= 0.0001) {
          n.prevPos.copy(n.pos);
          continue;
        }
      }
      const prevRestLen = n.restLen;
      n.restLen = Math.min(
        n.targetSegLen,
        n.restLen +
          spec.growthRate * this.params.growthSpeed * nutrientBoost * spreadingBoost * dt
      );

      const deltaLen = n.restLen - prevRestLen;
      if (deltaLen > 1e-6 && n.parentIdx >= 0) {
        const p = this.nodes[n.parentIdx];

        if (isOnCar) {
          // Grow directly in Car-Local Coordinates along the Windshield Glass & Hull SDF!
          const localChild = this._vC
            .copy(n.restLocalOnBody)
            .addScaledVector(n.localForwardOnBody, deltaLen);
          const localNrm = this._vB;
          const carSdf = this.arena.car.queryLocalCarSurface(localChild, localNrm);
          localChild.addScaledVector(localNrm, n.radius + 0.016 - carSdf.distance);

          // Local steric push away from sibling car-creeping segments so car vines never intersect!
          for (let j = 0; j < this.nodes.length; j++) {
            const other = this.nodes[j];
            if (
              j === i ||
              j === n.parentIdx ||
              other.parentIdx === i ||
              other.parentIdx === n.parentIdx ||
              other.parentIdx < 0 ||
              other.severed ||
              other.rootBodyId !== CAR_BODY_ID
            ) {
              continue;
            }
            const op = this.nodes[other.parentIdx];
            const res = this.closestPointsSegmentSegment(
              p.restLocalOnBody,
              localChild,
              op.restLocalOnBody,
              other.restLocalOnBody,
              this._cA,
              this._cB
            );
            const minSep = n.radius + other.radius + 0.012;
            if (res.distSq < minSep * minSep) {
              const d = Math.sqrt(res.distSq);
              if (d > 1e-5) {
                this._sep.subVectors(this._cA, this._cB).divideScalar(d);
              } else {
                this._sep.copy(localNrm);
              }
              localChild.addScaledVector(this._sep, minSep - d);
            }
          }

          this._vD.subVectors(localChild, p.restLocalOnBody);
          const locLen = this._vD.length();
          if (locLen > 1e-4) {
            n.localForwardOnBody.copy(this._vD).divideScalar(locLen);
            localChild.copy(p.restLocalOnBody).addScaledVector(n.localForwardOnBody, n.restLen);
            const s2 = this.arena.car.queryLocalCarSurface(localChild, localNrm);
            localChild.addScaledVector(localNrm, n.radius + 0.016 - s2.distance);
          }

          n.restLocalOnBody.copy(localChild);
          n.localNormalOnBody.copy(localNrm);
          this.arena.car.localToWorld(n.restLocalOnBody, n.restPos);
          n.forward.copy(n.localForwardOnBody).applyQuaternion(this.arena.car.quaternion);
          n.surfaceNormal.copy(n.localNormalOnBody).applyQuaternion(this.arena.car.quaternion);
          n.pos.copy(n.restPos);
          n.prevPos.copy(n.restPos);
        } else {
          this.getWorldRestPos(p, this._vA);
          const grownPos = this._vC.copy(n.restPos).addScaledVector(n.forward, deltaLen);
          this.enforceCleanPlacement(grownPos, i, n.parentIdx, n.radius);
          this._vD.subVectors(grownPos, this._vA);
          const newDist = this._vD.length();
          if (newDist > 1e-4) {
            n.forward.copy(this._vD).divideScalar(newDist);
            grownPos.copy(this._vA).addScaledVector(n.forward, n.restLen);
            this.enforceCleanPlacement(grownPos, i, n.parentIdx, n.radius);
          }
          n.restPos.copy(grownPos);
          if (n.hasSurfaceHoldfast) n.holdfastPos.copy(grownPos);
          this.syncNodeLocalRestOnBody(n);
          if (this.nodeFreeCompliance[i] <= 0.001) {
            n.pos.copy(grownPos);
            n.prevPos.copy(grownPos);
          }
        }
      }

      // Absorb reached Bio-Auxin Glitter attractors
      const eaten = this.glitter.consumeAttractorsNear(n.pos, 0.25);
      if (eaten > 0) {
        n.sapPulse = 1.0;
        let cur = n.parentIdx;
        let fade = 0.92;
        while (cur >= 0 && fade > 0.15) {
          this.nodes[cur].sapPulse = Math.max(this.nodes[cur].sapPulse, fade);
          cur = this.nodes[cur].parentIdx;
          fade *= 0.88;
        }
      }

      // Spawn next internode smoothly once full length reached
      if (n.restLen >= n.targetSegLen - 1e-4 && this.nodes.length < MAX_NODES_CAP - 16) {
        const nextDir = this.computeBiologicalGrowthDirection(i, spec);
        if (n.matureStop) continue;

        this.spawnChildApex(i, nextDir, spec, 0.008);

        // Lateral branching: fans across Car Windshield & Hull, or across stone walls!
        const steric = this.queryStemStericField(n.pos, i, n.parentIdx, this._sep);
        const onFloor = !isOnCar && n.pos.y < 0.28;
        const maxNeighbors = onFloor ? 1 : isOnCar ? 3 : 2;
        const baseBranchProb = isOnCar ? Math.max(spec.branchProbability, 0.32) : spec.branchProbability;
        const branchChance =
          baseBranchProb *
          (onFloor ? 0.35 : field.nearbyAttractors > 4 ? 1.45 : isOnCar ? 1.35 : 1.0);
        const branchCadence = isOnCar ? 3 : 4;
        if (
          steric.nearbyCount <= maxNeighbors &&
          (isOnCar || n.unsupportedSpan <= 2) &&
          n.depth > 2 &&
          n.depth % branchCadence === 0 &&
          Math.random() < branchChance &&
          this.nodes.length < MAX_NODES_CAP - 16
        ) {
          const sideSign = n.id % 2 === 0 ? 1 : -1;
          let latTangent: THREE.Vector3;
          if (isOnCar) {
            latTangent = this._vB
              .crossVectors(n.surfaceNormal, nextDir)
              .normalize()
              .multiplyScalar(sideSign);
          } else {
            this.buildOrthonormalBasis(nextDir, this._u1, this._u2);
            const sdf = this.arena.queryClosestSupport(n.pos);
            latTangent = this._u1.clone().multiplyScalar(sideSign);
            if (sdf.distance < 0.4) {
              latTangent = this._vB
                .crossVectors(sdf.normal, nextDir)
                .normalize()
                .multiplyScalar(sideSign);
            }
          }
          const latDir = nextDir
            .clone()
            .multiplyScalar(0.72)
            .addScaledVector(latTangent, 0.68)
            .normalize();
          this.spawnChildApex(i, latDir, spec, 0.008);
        }
      }
    }
  }

  /**
   * Computes curved, biologically grounded growth heading:
   * - Sinuous S-meanders on walls & helical spirals on columns (never straight rulers!)
   * - Architectural cornice/beam wrapping + graceful weeping drapes (NEVER shoots poles into empty sky!)
   * - Organic 3D S-curved crozier arch for Predatory Snare
   */
  private computeBiologicalGrowthDirection(
    nodeIdx: number,
    spec: VineSpeciesSpec
  ): THREE.Vector3 {
    const node = this.nodes[nodeIdx];

    // SPECIAL PATH: Vines growing directly on the Car Windshield & Hull!
    if (node.rootBodyId === CAR_BODY_ID) {
      const localDir = new THREE.Vector3().copy(node.localForwardOnBody).multiplyScalar(1.05);
      const localNrm = new THREE.Vector3();
      const carSdf = this.arena.car.queryLocalCarSurface(node.restLocalOnBody, localNrm);

      // 1. Follow any Sparkling Glitter painted directly onto the Car / Windshield!
      const carField = this.glitter.queryFieldAt(node.pos, node.forward, 2.2, CAR_BODY_ID);
      if (carField.attractStrength > 0.005 && carField.nearbyAttractors > 0) {
        const invQ = this._quat.copy(this.arena.car.quaternion).invert();
        const locAttr = carField.attractDir.clone().applyQuaternion(invQ);
        localDir.addScaledVector(locAttr, 2.8);
      } else {
        // 2. Actively seek UNCOVERED Windshield Glass & Hull Zones until the car is 100% smothered!
        const uncoveredAim = new THREE.Vector3();
        if (this.arena.car.findUncoveredTargetLocal(node.restLocalOnBody, uncoveredAim)) {
          localDir.addScaledVector(uncoveredAim, 1.65);
        }
      }

      if (carField.repulseStrength > 0.001) {
        const invQ = this._quat.copy(this.arena.car.quaternion).invert();
        const locRep = carField.repulseDir.clone().applyQuaternion(invQ);
        localDir.addScaledVector(locRep, -3.5 * carField.repulseStrength);
      }

      // 3. Sinuous organic wave tangent to the windshield / hood surface!
      this.buildOrthonormalBasis(localNrm, this._u1, this._u2);
      const wave = Math.sin(node.depth * 0.62 + node.circumnutationPhase) * 0.38;
      localDir.addScaledVector(this._u1, wave);

      // 4. Hug the car hull / windshield contour tightly!
      if (carSdf.distance > 0.03) {
        localDir.addScaledVector(localNrm, -2.2);
      } else {
        const intoHull = localDir.dot(localNrm);
        localDir.addScaledVector(localNrm, -intoHull);
      }

      if (localDir.lengthSq() < 1e-5) localDir.set(0, 0.5, -0.86);
      localDir.normalize();

      const cosTurnLoc = localDir.dot(node.localForwardOnBody);
      if (cosTurnLoc < 0.78) {
        localDir.lerp(node.localForwardOnBody, 0.44).normalize();
      }
      return localDir.applyQuaternion(this.arena.car.quaternion).normalize();
    }

    const dir = new THREE.Vector3();

    // 1. Apical forward persistence
    dir.addScaledVector(node.forward, spec.forwardWeight);

    // 2. Bio-Auxin Glitter Space Colonization & Repulsor Shield
    const field = this.glitter.queryFieldAt(node.pos, node.forward, 2.85);
    const hasGlitterPull = field.attractStrength > 0.005 && field.nearbyAttractors > 0;
    if (hasGlitterPull) {
      dir.addScaledVector(field.attractDir, spec.attractorWeight * (0.9 + field.attractStrength));
    }
    if (field.repulseStrength > 0.001) {
      dir.addScaledVector(field.repulseDir, -3.6 * field.repulseStrength);
    }

    // 3. Steric Stem-Avoidance (steers smoothly around existing stems)
    const probePt = this._vD.copy(node.pos).addScaledVector(node.forward, spec.segmentLength);
    this.queryStemStericField(probePt, nodeIdx, node.parentIdx, this._sep);
    if (this._sep.lengthSq() > 1e-5) {
      dir.addScaledVector(this._sep, 1.55);
    }

    const sdf = this.arena.queryClosestSupport(node.pos);

    // 4A. Free-Standing Prehensile Hunter (`PREDATORY_SNARE`):
    //     Grows into a sculptural 3D S-curved botanical crozier arch (~1.75m tall), NEVER a straight stick!
    if (spec.id === 'PREDATORY_SNARE' && !hasGlitterPull) {
      const progress = node.depth / Math.max(1, spec.maxNodesPerPlant);
      // Smooth S-curve profile: rises steeply at base, curves outward mid-stalk, hooks forward at tip!
      const sWave = Math.sin(progress * Math.PI * 1.65 - 0.35) * 0.52;
      const sideWave = Math.cos(progress * Math.PI * 1.2 + node.circumnutationPhase) * 0.24;
      const radialAz = node.circumnutationPhase;
      dir.y += THREE.MathUtils.lerp(1.05, 0.22, progress);
      dir.x += Math.cos(radialAz) * sWave - Math.sin(radialAz) * sideWave;
      dir.z += Math.sin(radialAz) * sWave + Math.cos(radialAz) * sideWave;
      if (sdf.colliderId !== 'floor_slab' && sdf.distance < 0.32) {
        dir.addScaledVector(sdf.normal, 0.85);
      }
    }
    // 4B. Climbing Vine on the Floor (with no floor glitter): head toward nearest column/wall!
    else if (sdf.colliderId === 'floor_slab' && !hasGlitterPull) {
      const toWall = this.findDirectionToNearestVerticalSupport(node.pos);
      const meander = Math.sin(node.depth * 0.65 + node.circumnutationPhase) * 0.25;
      dir.addScaledVector(toWall, 1.9);
      dir.x += -toWall.z * meander;
      dir.z += toWall.x * meander;
    }
    // 4C. Supported Climbing Vine on Architecture (Wall, Column, Arch, Pergola Beam):
    else if (sdf.colliderId !== 'floor_slab' && sdf.distance < 0.42) {
      // Hug the architectural surface tightly (wraps cleanly around corners & over cornices!)
      if (sdf.distance > 0.042) {
        dir.addScaledVector(sdf.normal, -spec.surfaceAdaptWeight * 0.95);
      } else {
        const intoSurf = dir.dot(sdf.normal);
        if (intoSurf < 0) dir.addScaledVector(sdf.normal, -intoSurf * 1.08);
      }

      if (sdf.isTwinePole && Math.abs(spec.helicalTwineStrength) > 0.1) {
        // Lush 3D helical spiral around cylindrical columns & rafters!
        const tangent = this._vA.crossVectors(sdf.poleAxis, sdf.normal).normalize();
        dir.addScaledVector(tangent, spec.helicalTwineStrength * node.chirality);
        dir.addScaledVector(sdf.poleAxis, 0.56);
      } else {
        // Organic sinuous S-wave across flat stone walls & pedestals (NEVER straight vertical lines!)
        const wallHoriz = this._vA.crossVectors(sdf.normal, this._up);
        if (wallHoriz.lengthSq() > 0.01) {
          wallHoriz.normalize();
          const wave =
            Math.sin(node.depth * 0.52 + node.circumnutationPhase) * spec.sinuousCurvature;
          dir.addScaledVector(wallHoriz, wave);
        }
      }

      // Upward climbing tropism ONLY while genuinely supported by architecture!
      dir.addScaledVector(this._sunDir, spec.phototropismWeight * this.params.phototropismScale);
      dir.y -= spec.gravitropismWeight;
    }
    // 4D. Climbing Vine Past the Top/Edge of Architecture (Unsupported in Open Air!):
    //     NEVER shoot straight into empty sky! Wrap back onto cornice/beam or arch into a weeping cascade!
    else if (!hasGlitterPull) {
      if (node.unsupportedSpan <= 2 && sdf.colliderId !== 'floor_slab' && sdf.distance < 1.1) {
        // Pull shoot over the top edge of the wall cornice / pergola rafter!
        dir.addScaledVector(sdf.normal, -2.6);
        const sideTangent = this._vA.crossVectors(sdf.normal, this._up);
        if (sideTangent.lengthSq() > 0.01) {
          sideTangent.normalize();
          dir.addScaledVector(sideTangent, 0.55 * node.chirality);
        }
      } else {
        // Auxin-gravity weeping cascade: arch gracefully outward and downward like real Wisteria / Ivy!
        const weepFactor = Math.min(2.2, 0.42 * (node.unsupportedSpan - 1));
        dir.y -= weepFactor;
        const gentleCurl = Math.sin(node.depth * 0.48 + node.circumnutationPhase) * 0.24;
        this.buildOrthonormalBasis(node.forward, this._u1, this._u2);
        dir.addScaledVector(this._u1, gentleCurl);

        // Naturally finish the hanging cascade before it reaches the floor or grows overly long!
        if (node.unsupportedSpan >= 8 || (node.pos.y < 0.95 && dir.y < 0)) {
          node.matureStop = true;
        }
      }
    }

    if (dir.lengthSq() < 1e-6) dir.set(0, 1, 0);
    dir.normalize();

    // Hard anti-sky-pole guard: climbing vines cannot point upward when unsupported in open air!
    if (
      spec.id !== 'PREDATORY_SNARE' &&
      !hasGlitterPull &&
      node.unsupportedSpan >= 2 &&
      dir.y > 0.08
    ) {
      dir.y = -0.18;
      dir.normalize();
    }

    // Smooth maximum per-internode bend (~34 deg) so curves are flowing & kinks cannot form
    const cosTurn = dir.dot(node.forward);
    if (cosTurn < 0.82) {
      dir.lerp(node.forward, 0.46).normalize();
    }
    return dir;
  }

  /**
   * Ensures a newly placed/elongating node sits cleanly outside all static geometry AND outside all other vine stems!
   */
  private enforceCleanPlacement(
    pos: THREE.Vector3,
    selfIdx: number,
    parentIdx: number,
    radius: number
  ): void {
    const minFloorY = radius + 0.016;
    if (pos.y < minFloorY) pos.y = minFloorY;

    const sdf = this.arena.queryClosestSupport(pos);
    const surfClear = radius + 0.016;
    if (sdf.distance < surfClear) {
      pos.addScaledVector(sdf.normal, surfClear - sdf.distance);
    }

    const pPos = parentIdx >= 0 ? this.nodes[parentIdx].pos : pos;
    const cx = Math.floor(pos.x * INV_GRID_CELL);
    const cy = Math.floor(pos.y * INV_GRID_CELL);
    const cz = Math.floor(pos.z * INV_GRID_CELL);

    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        for (let dz = -1; dz <= 1; dz++) {
          let j = this.hashHeads[this.hashCell(cx + dx, cy + dy, cz + dz)];
          while (j >= 0) {
            const other = this.nodes[j];
            const opIdx = other.parentIdx;
            if (
              j !== selfIdx &&
              j !== parentIdx &&
              opIdx !== selfIdx &&
              opIdx !== parentIdx &&
              opIdx >= 0 &&
              !other.severed
            ) {
              const op = this.nodes[opIdx];
              const res = this.closestPointsSegmentSegment(
                pPos,
                pos,
                op.pos,
                other.pos,
                this._cA,
                this._cB
              );
              const rB = THREE.MathUtils.lerp(op.radius, other.radius, res.t);
              const minSep = radius + rB + 0.014;
              if (res.distSq < minSep * minSep) {
                const d = Math.sqrt(res.distSq);
                if (d > 1e-5) {
                  this._sep.subVectors(this._cA, this._cB).divideScalar(d);
                } else {
                  this._sep.copy(other.surfaceNormal);
                  if (this._sep.lengthSq() < 0.1) this._sep.set(0, 1, 0);
                }
                pos.addScaledVector(this._sep, minSep - d);
              }
            }
            j = this.hashNext[j];
          }
        }
      }
    }

    if (pos.y < minFloorY) pos.y = minFloorY;
  }

  private spawnChildApex(
    parentIdx: number,
    dir: THREE.Vector3,
    spec: VineSpeciesSpec,
    initialLen: number
  ): number {
    const parent = this.nodes[parentIdx];
    parent.hunterState = 'NONE';
    parent.targetBodyId = null;
    parent.activeReachBlend = 0;
    parent.latchBlend = 0;

    const isOnCar = parent.rootBodyId === CAR_BODY_ID;
    const childPos = parent.pos.clone().addScaledVector(dir, initialLen);
    const newIdx = this.nodes.length;

    let surfNorm: THREE.Vector3;
    let onArchSupport = false;
    let canHoldfast = false;

    if (isOnCar) {
      const locChild = new THREE.Vector3();
      this.arena.car.worldToLocal(childPos, locChild);
      const locNrm = new THREE.Vector3();
      const cSdf = this.arena.car.queryLocalCarSurface(locChild, locNrm);
      locChild.addScaledVector(locNrm, spec.tipRadius + 0.016 - cSdf.distance);
      this.arena.car.localToWorld(locChild, childPos);
      surfNorm = locNrm.clone().applyQuaternion(this.arena.car.quaternion).normalize();
      onArchSupport = true;
      canHoldfast = true;
    } else {
      this.enforceCleanPlacement(childPos, newIdx, parentIdx, spec.tipRadius);
      const sdf = this.arena.queryClosestSupport(childPos);
      surfNorm = sdf.normal.clone();
      onArchSupport = sdf.colliderId !== 'floor_slab' && sdf.distance < 0.28;
      canHoldfast =
        spec.id !== 'PREDATORY_SNARE' &&
        spec.adhesionStrength > 0.25 &&
        sdf.distance < 0.22;
    }

    parent.children.push(newIdx);
    const prevCount = this.plantNodeCounts.get(parent.plantId) ?? 1;
    this.plantNodeCounts.set(parent.plantId, prevCount + 1);

    const newNode: VineNode = {
      id: this.nextNodeId++,
      plantId: parent.plantId,
      speciesId: parent.speciesId,
      parentIdx,
      children: [],
      depth: parent.depth + 1,
      pos: childPos.clone(),
      prevPos: childPos.clone(),
      vel: new THREE.Vector3(),
      restPos: childPos.clone(),
      restLocalOnBody: new THREE.Vector3(),
      localForwardOnBody: dir.clone(),
      localNormalOnBody: surfNorm.clone(),
      forward: dir.clone(),
      surfaceNormal: surfNorm,
      restLen: initialLen,
      targetSegLen: spec.segmentLength * (0.94 + Math.random() * 0.12),
      radius: spec.tipRadius * 0.75,
      targetRadius: spec.tipRadius,
      age: 0,
      lignification: 0,
      strain: 0,
      sapPulse: parent.sapPulse * 0.9,
      isRoot: false,
      rootBodyId: parent.rootBodyId,
      attachedBodyId: isOnCar ? CAR_BODY_ID : null,
      attachedLocalPos: new THREE.Vector3(),
      hasSurfaceHoldfast: canHoldfast,
      holdfastPos: childPos.clone(),
      unsupportedSpan: onArchSupport ? 0 : parent.unsupportedSpan + 1,
      matureStop: false,
      hunterState: !isOnCar && spec.canReachMovingObjects ? 'EXPLORING' : 'NONE',
      grabMode:
        parent.grabMode === 'GRAPNEL' || spec.id === 'PASSIFLORA_TENDRIL'
          ? 'GRAPNEL'
          : 'ENTANGLE',
      targetBodyId: null,
      hunterCooldown: 0,
      activeReachBlend: 0,
      latchBlend: 0,
      latchedCarTimer: 0,
      colonizedCar: false,
      wrapDistance: 0,
      tetherLoad: 0,
      pursuitHold: 0,
      lastWrapSeedAt: 0,
      peelLoad: 0,
      circumnutationPhase: parent.circumnutationPhase,
      chirality: parent.chirality,
      severed: false,
      severTimer: 0,
    };
    this.syncNodeLocalRestOnBody(newNode);
    this.nodes.push(newNode);

    this.spawnPhyllotacticOrgansForNode(parentIdx, spec, isOnCar || onArchSupport);
    return newIdx;
  }

  private spawnPhyllotacticOrgansForNode(
    nodeIdx: number,
    spec: VineSpeciesSpec,
    nearSupport: boolean
  ): void {
    if (this.organs.length >= 16000) return;
    const node = this.nodes[nodeIdx];
    const az = (node.depth * GOLDEN_ANGLE) % (Math.PI * 2);

    const leafKind =
      spec.id === 'LUX_MYCELIAL'
        ? 'LUX_LEAF'
        : spec.id === 'WISTERIA_LIANA'
          ? 'WISTERIA_LEAF'
          : 'IVY_LEAF';

    const leavesHere = spec.id === 'PREDATORY_SNARE' ? (node.depth % 2 === 0 ? 1 : 0) : 2;
    for (let k = 0; k < leavesHere; k++) {
      this.organs.push({
        kind: leafKind,
        nodeIdx,
        azimuth: az + k * Math.PI * 0.92,
        tilt: 0.42 + Math.random() * 0.3,
        scale: 0.08,
        targetScale: 0.9 + Math.random() * 0.3,
        phase: Math.random() * Math.PI * 2,
      });
    }

    if (spec.spawnsRootletPads && nearSupport && node.depth % 2 === 0 && node.pos.y > 0.15) {
      this.organs.push({
        kind: 'ROOTLET_PAD',
        nodeIdx,
        azimuth: 0,
        tilt: 0,
        scale: 0.1,
        targetScale: 0.9 + Math.random() * 0.3,
        phase: 0,
      });
    }

    if (
      spec.spawnsHangingRacemes &&
      node.pos.y > 1.35 &&
      node.depth > 5 &&
      node.depth % 4 === 0
    ) {
      this.organs.push({
        kind: 'WISTERIA_RACEME',
        nodeIdx,
        azimuth: az,
        tilt: 0,
        scale: 0.05,
        targetScale: 0.95 + Math.random() * 0.4,
        phase: Math.random() * Math.PI * 2,
      });
    }

    if (spec.id === 'PASSIFLORA_TENDRIL' && node.depth > 6 && node.depth % 7 === 0) {
      this.organs.push({
        kind: 'PASSION_FLOWER',
        nodeIdx,
        azimuth: az + 1.1,
        tilt: 0.35,
        scale: 0.05,
        targetScale: 1.0 + Math.random() * 0.25,
        phase: Math.random() * Math.PI * 2,
      });
    } else if (spec.id === 'LUX_MYCELIAL' && node.depth > 4 && node.depth % 5 === 0) {
      this.organs.push({
        kind: 'LANTERN_POD',
        nodeIdx,
        azimuth: az,
        tilt: 0,
        scale: 0.05,
        targetScale: 0.92 + Math.random() * 0.32,
        phase: Math.random() * Math.PI * 2,
      });
    }

    if (spec.spawnsThornsAndClaws && node.depth % 2 === 1) {
      for (let t = 0; t < 3; t++) {
        this.organs.push({
          kind: 'THORN_SPINE',
          nodeIdx,
          azimuth: az + (t * Math.PI * 2) / 3,
          tilt: -0.35,
          scale: 0.15,
          targetScale: 1.05,
          phase: 0,
        });
      }
    }

    if (spec.spawnsCoilingTendrils && nearSupport && node.depth > 3 && node.depth % 4 === 0) {
      const sdf = this.arena.queryClosestSupport(node.pos);
      if (sdf.colliderId !== 'floor_slab' && sdf.distance < 0.35 && this.tendrilSprings.length < 580) {
        this.tendrilSprings.push({
          active: true,
          fromNodeIdx: nodeIdx,
          toBodyId: null,
          staticAnchorPos: sdf.closestPoint.clone(),
          localBodyOffset: new THREE.Vector3(),
        });
      }
    }
  }

  private stepOrganGrowthAndAging(dt: number): void {
    for (let i = 0; i < this.nodes.length; i++) {
      const n = this.nodes[i];
      n.age += dt;
      n.lignification = THREE.MathUtils.clamp(n.age * 0.05, 0, 0.95);
      n.sapPulse = Math.max(0, n.sapPulse - dt * 0.55);
      if (n.severed) n.severTimer -= dt;
    }

    for (let i = 0; i < this.organs.length; i++) {
      const o = this.organs[i];
      if (o.scale < o.targetScale) {
        o.scale = Math.min(o.targetScale, o.scale + dt * 0.55);
      }
    }
  }

  // ===========================================================================
  // 2. SMOOTH INTELLIGENT REACHING, ZERO-SNAP LATCHING & GENTLE GLIDE-BACK
  // ===========================================================================

  private stepIntelligentHuntingAndGrasping(dt: number, elapsed: number): void {
    const intel = this.params.intelligence;
    this.nodeFreeCompliance.fill(0);

    // Smooth compliance along 10 ancestor nodes when player grabs a branch
    if (this.userGrabbedNodeIdx >= 0 && this.userGrabbedNodeIdx < this.nodes.length) {
      let cur = this.userGrabbedNodeIdx;
      for (let k = 0; k < 10 && cur >= 0; k++) {
        this.nodeFreeCompliance[cur] = Math.max(this.nodeFreeCompliance[cur], Math.pow(0.84, k));
        cur = this.nodes[cur].parentIdx;
      }
    }

    if (intel <= 0.02) return;

    for (let i = 0; i < this.nodes.length; i++) {
      const tip = this.nodes[i];
      if (tip.severed || tip.isRoot || tip.children.length > 0 || tip.rootBodyId !== null) {
        continue;
      }

      const spec = getVineSpeciesSpec(tip.speciesId);
      if (!spec.canReachMovingObjects || tip.depth < 7) continue;
      if (tip.pos.y < 0.4 && tip.hasSurfaceHoldfast) continue;
      // A shoot that is itself rooted on a body never shoots a tendril at that same body (or any
      // other): creepers spread by crawling, they do not lasso the vehicle they live on.
      if (this.getRootNode(i).rootBodyId !== null) continue;

      // --- STATE: COOLDOWN (Smooth ~1.6s Glide-Back to Curved Rest Posture!) ---
      if (tip.hunterState === 'COOLDOWN') {
        tip.hunterCooldown -= dt;
        tip.latchBlend = 0;
        tip.latchedCarTimer = 0;
        tip.activeReachBlend = Math.max(0, tip.activeReachBlend - dt * 0.62);
        this.smoothRestoreChainRestLengths(i, dt);
        this.propagateReachCompliance(i, tip.activeReachBlend);
        if (tip.hunterCooldown <= 0 && tip.activeReachBlend <= 0.001) {
          tip.hunterState = 'EXPLORING';
          tip.targetBodyId = null;
        }
        continue;
      }

      // --- STATE: LATCHED & SMOOTHLY COILING ON A MOVING OBJECT OR VEHICLE! ---
      if (tip.hunterState === 'LATCHED' && tip.targetBodyId) {
        const body = this.findMovingBody(tip.targetBodyId);
        if (!body) {
          this.releaseLatchedVine(i, 1.5);
          continue;
        }
        body.grabbedByVineCount++;
        tip.activeReachBlend = 1.0;
        tip.latchBlend = Math.min(1.0, tip.latchBlend + dt * 4.2);
        this.propagateReachCompliance(i, 1.0);

        const isCar = body.id === CAR_BODY_ID;
        const worldAttach = this._vA
          .copy(tip.attachedLocalPos)
          .applyQuaternion(body.quaternion)
          .add(body.position);

        // Smooth blend onto attachment point without any single-frame jump!
        const smoothLatch = tip.latchBlend * tip.latchBlend * (3 - 2 * tip.latchBlend);
        const toAttach = this._vB.subVectors(worldAttach, tip.pos);
        const attachDist = toAttach.length();
        // The gripping tip may never be dragged faster than its own stem can physically follow,
        // otherwise the internode behind it is drawn out into a taut straight pole.
        const parentSegLen =
          tip.parentIdx >= 0 ? tip.pos.distanceTo(this.nodes[tip.parentIdx].pos) : 0;
        const maxLatchStep = Math.min(
          Math.max(body.velocity.length() * dt + 0.03, 0.045),
          Math.max(0.012, tip.restLen * 0.9)
        );

        // TENSILE FAILURE OF AN OVERDRAWN STEM: if holding on has stretched the internode behind
        // the grip far beyond its botanical length (target out-ran the plant), the stem snaps
        // instead of stretching into a long straight rod.
        if (tip.parentIdx >= 0 && parentSegLen > tip.restLen * 1.85 + 0.02) {
          let sIdx = i;
          for (let s = 0; s < 6 && sIdx >= 0; s++) {
            this.nodes[sIdx].strain = Math.max(this.nodes[sIdx].strain, 1.2);
            sIdx = this.nodes[sIdx].parentIdx;
          }
          const breakIdx = tip.parentIdx > 0 ? tip.parentIdx : i;
          this.releaseLatchedVine(i, 1.8);
          this.severSubtreeAt(breakIdx, true);
          if (isCar) {
            this.arena.car.vinesBrokenByCar++;
            if (this.onVineBrokenByCar) {
              this.onVineBrokenByCar(worldAttach.clone());
            }
          }
          continue;
        }
        if (attachDist > maxLatchStep) {
          tip.pos.addScaledVector(toAttach.divideScalar(attachDist), maxLatchStep);
        } else {
          tip.pos.copy(worldAttach);
        }
        tip.vel.copy(body.velocity);

        // =====================================================================
        // TWO SEPARATE VEHICLE MECHANICS
        //  ENTANGLE (_sticky_): bonded holdfasts WRAP the chassis and carry the
        //    vine onto the car (=> overgrowth / creeper colonisation), but the
        //    bond is a *weak adhesive* — it drags, and it fails long before it
        //    could nail a car to the ground.
        //  GRAPNEL (_tendril_): a spring-loaded hook with real elastic give. It
        //    tows (drag + lateral snatch) and pays out under load, so the car
        //    stays mobile and can tear itself free.
        // =====================================================================
        const isEntangle = tip.grabMode === 'ENTANGLE';
        const isGrapnel = !isEntangle;

        // Only a wrapping lasso physically creeps further round the chassis.
        if (isCar && isEntangle) {
          this.stepChassisWrap(i, tip, dt, intel);
        }

        let anchorIdx = i;
        let chainRestLen = 0;
        for (let step = 0; step < 9; step++) {
          const cur = this.nodes[anchorIdx];
          if (step < 6) cur.hasSurfaceHoldfast = false;
          // Rest-length contraction is a *winch* behaviour and belongs to the shooting grappling
          // tendril only. A sticky pad must never reel itself in, or it turns into a rigid tow
          // cable that nails the car down instead of clinging to it.
          if (isGrapnel) {
            const minContract = cur.targetSegLen * spec.coilContractionRatio;
            cur.restLen = Math.max(minContract, cur.restLen - dt * 0.045 * intel);
          }
          chainRestLen += cur.restLen;
          cur.sapPulse = Math.max(cur.sapPulse, 0.45 + 0.3 * Math.sin(elapsed * 5.0 - step * 0.6));
          if (cur.parentIdx < 0) break;
          anchorIdx = cur.parentIdx;
        }

        const anchorNode = this.nodes[anchorIdx];
        const pullVec = this._vB.subVectors(anchorNode.pos, worldAttach);
        const actualDist = pullVec.length() || 1e-4;
        const stretch = Math.max(0, actualDist - chainRestLen * 0.9);

        // CREEPERS ALREADY GROWING ON THE VEHICLE HINDER SIGHT, THEY DO NOT TOW IT.
        // A vine whose own root sits on the chassis has nothing to pull against, so a grip made by
        // such a plant must transmit no force into the vehicle at all. Only vines rooted in the
        // world (ground, walls) may tether the car — that is what keeps a fully overgrown vehicle
        // drivable-but-blind instead of nailed down.
        const rootedOnTarget = this.getRootNode(i).rootBodyId === body.id;

        if (stretch > 0.002 && !body.isUserDragged && !rootedOnTarget) {
          pullVec.divideScalar(actualDist);
          // A bonded pad holds hard but drives no winch; a grappling hook pulls as it uncoils.
          const adhesionScale = isEntangle ? 0.3 : 1.0;
          const forceMag = Math.min(
            spec.pullForceNewtons * intel * smoothLatch * adhesionScale * (0.4 + stretch * 2.1),
            isGrapnel ? 240 : 80
          );
          if (isCar) {
            this.arena.car.addVineTensionForce(
              this._vD.copy(pullVec).multiplyScalar(forceMag)
            );
            // A grappling line pays out under strain instead of binding the chassis.
            if (isGrapnel) {
              tip.tetherLoad = THREE.MathUtils.clamp(stretch / 0.7, 0, 1.4);
            }
          } else {
            body.velocity.addScaledVector(pullVec, (forceMag / body.mass) * dt);
            body.velocity.multiplyScalar(Math.max(0.94, 1.0 - 0.42 * dt));
          }
        } else if (isGrapnel) {
          tip.tetherLoad = Math.max(0, tip.tetherLoad - dt * 2.2);
        }

        // PARASITIC COLONIZATION ONTO CAR & WINDSHIELD:
        // After holding the car for >= 0.85s, sprout a climbing creeper vine directly onto the car!
        if (isCar && !tip.colonizedCar && this.params.growthSpeed > 0.01) {
          tip.latchedCarTimer += dt;
          if (tip.latchedCarTimer >= 0.85) {
            tip.colonizedCar = true;
            let carRootCount = 0;
            for (let k = 0; k < this.nodes.length; k++) {
              if (this.nodes[k].isRoot && !this.nodes[k].severed && this.nodes[k].rootBodyId === CAR_BODY_ID) {
                carRootCount++;
              }
            }
            if (carRootCount < 4) {
              const creeperSpecies: VineSpeciesId =
                tip.speciesId === 'PREDATORY_SNARE' ? 'ENGLISH_IVY' : tip.speciesId;
              const locNrm = new THREE.Vector3();
              this.arena.car.queryLocalCarSurface(tip.attachedLocalPos, locNrm);
              const worldNrm = locNrm.applyQuaternion(body.quaternion).normalize();
              this.plantSeed(worldAttach, worldNrm, creeperSpecies, undefined, body, 2);
              if (this.onCarColonizedByVine) {
                this.onCarColonizedByVine(getVineSpeciesSpec(creeperSpecies));
              }
            }
          }
        }

        // CAR PULL-FORCE BREAKS VINES:
        // When the car drives/boosts hard enough (plus Mantis RS serrated blade-fender bonus!),
        // tensile strain turns the stem crimson and SNAPS / BREAKS the vine!
        const carCutterBonus = isCar ? this.arena.car.preset.passiveCutterMultiplier : 1.0;
        // A grappling hook is elastic: it pays out (lower effective strain) so the car can tow it,
        // while a bonded adhesive pad transmits nearly the full strain straight into the stem.
        // A sticky pad is a compliant adhesive: it flexes and creeps across the paint, so it only
        // transmits a fraction of the raw cable tension. A grappling line pays out elastically.
        const payoutFactor = isGrapnel
          ? Math.max(0.34, 1.0 - tip.tetherLoad * 0.55)
          : 0.62;
        const effectiveStrain =
          ((actualDist - chainRestLen) / Math.max(0.25, chainRestLen)) *
          carCutterBonus *
          payoutFactor;
        // Propagate visible crimson strain along the taut chain!
        if (effectiveStrain > 0.15) {
          let sIdx = i;
          for (let s = 0; s < 8 && sIdx >= 0; s++) {
            this.nodes[sIdx].strain = Math.max(this.nodes[sIdx].strain, effectiveStrain);
            sIdx = this.nodes[sIdx].parentIdx;
          }
        }

        // Sticky adhesive fails *early* under a hard yank (that is why it only slows a car),
        // whereas the tougher coiled tendril of a grappling line holds on longer.
        const snapThresh =
          spec.breakStrainThreshold *
          this.params.breakThresholdScale *
          (isCar ? (isEntangle ? 0.55 : 0.82) : 1.0);

        // ADHESIVE PEEL-OFF / HOOK TEAR-OUT UNDER A SUSTAINED TOW:
        // a vine that is merely being dragged along does not hold the chassis rigidly — the pads
        // progressively peel off the bodywork (or the hook pulls out of the panel) once the load
        // has been applied for a moment. This is what keeps a wrapped car *movable*: individual
        // vines shed under load, so the vehicle is never nailed in place by one stem.
        if (isCar && stretch > 0.004) {
          // A LASSI (wrap) has already dropped its creeper roots by the time it is under tow, so it
          // is free to slide off quickly instead of hanging on and pinning the car like a winch.
          // A grappling HOOK tears out of the panel at its own rate.
          const peelRate = isEntangle ? 1.15 : 0.55;
          const loadRatio = THREE.MathUtils.clamp(
            (stretch / Math.max(0.12, chainRestLen * 0.28)) * carCutterBonus,
            0,
            1.6
          );
          tip.peelLoad = THREE.MathUtils.clamp(
            tip.peelLoad + dt * peelRate * loadRatio,
            0,
            1
          );
        } else if (isCar) {
          tip.peelLoad = Math.max(0, tip.peelLoad - dt * 0.8);
        }
        const peeledOff = isCar && tip.peelLoad >= 1.0;

        if (peeledOff || effectiveStrain > snapThresh) {
          const breakIdx = tip.parentIdx > 0 ? tip.parentIdx : i;
          this.releaseLatchedVine(i, 2.2);
          this.severSubtreeAt(breakIdx, true);
          if (isCar) {
            this.arena.car.vinesBrokenByCar++;
            if (this.onVineBrokenByCar) {
              this.onVineBrokenByCar(worldAttach.clone());
            }
          }
        }
        continue;
      }

      // --- STATE: CHECK IF ANY MOVING OBJECT OR CAR IS NEAR ---
      const rootNode = this.getRootNode(i);
      const maxChainReach = Math.min(
        tip.depth * spec.segmentLength * 0.98,
        spec.reachSenseRadius * intel
      );

      let bestBody: MovingTargetBody | null = null;
      let bestScore = Infinity;
      const bestIntercept = this._vC;
      const bestCarLocalHp = new THREE.Vector3();

      for (let bIdx = 0; bIdx < this.arena.movingBodies.length; bIdx++) {
        const body = this.arena.movingBodies[bIdx];
        if (body.id === CAR_BODY_ID && !this.arena.car.carEnabled) continue;

        const speed = body.velocity.length();
        if (body.behavior === 'FREE_RIGID' && speed < 0.25 && !body.isUserDragged) {
          continue;
        }

        if (body.id === CAR_BODY_ID) {
          // Evaluate closest structural / windshield hardpoint on the Car!
          const distCenterFromRoot = rootNode.pos.distanceTo(body.position) - 2.1;
          if (distCenterFromRoot > maxChainReach * 1.1) continue;

          for (let h = 0; h < CAR_GRAB_HARDPOINTS.length; h++) {
            const hp = CAR_GRAB_HARDPOINTS[h];
            this.arena.car.localToWorld(hp.localPos, this._vA);
            const dRoot = rootNode.pos.distanceTo(this._vA);
            if (dRoot > maxChainReach * 1.06) continue;
            const dTip = tip.pos.distanceTo(this._vA);
            if (dTip > spec.reachSenseRadius * intel * 1.15) continue;

            const leadTime = THREE.MathUtils.clamp(
              dTip / Math.max(1.8, spec.strikeSpeed * intel * 1.35),
              0.03,
              0.36
            );
            const reachable = this.chainCanReachHardpoint(rootNode, tip, hp.localPos, 1.0);
          if (!reachable) continue;
          const score = dTip * (1.0 + body.grabbedByVineCount * 0.32) * 0.82;
            if (score < bestScore) {
              bestScore = score;
              bestBody = body;
              bestCarLocalHp.copy(hp.localPos);
              bestIntercept.set(
                this._vA.x + body.velocity.x * leadTime,
                Math.max(0.28, this._vA.y + body.velocity.y * leadTime),
                this._vA.z + body.velocity.z * leadTime
              );
            }
          }
          continue;
        }

        const distFromRoot = rootNode.pos.distanceTo(body.position) - body.radius;
        if (distFromRoot > maxChainReach * 1.02) continue;

        const distFromTip = tip.pos.distanceTo(body.position);
        if (distFromTip > spec.reachSenseRadius * intel) continue;

        const leadTime = THREE.MathUtils.clamp(
          distFromTip / Math.max(1.6, spec.strikeSpeed * intel * 1.25),
          0.04,
          0.42
        );
        const predX = body.position.x + body.velocity.x * leadTime;
        const predY = Math.max(body.radius + 0.22, body.position.y + body.velocity.y * leadTime);
        const predZ = body.position.z + body.velocity.z * leadTime;

        // A tendril only commits to a reach it can physically complete (chain length budget).
        if (!this.chainCanReachPoint(rootNode, tip, body.position, body.radius * 0.5)) continue;

        const crowdPenalty = 1.0 + body.grabbedByVineCount * 0.7;
        const score = distFromTip * crowdPenalty;

        if (score < bestScore) {
          bestScore = score;
          bestBody = body;
          bestIntercept.set(predX, predY, predZ);
        }
      }

      if (!bestBody) {
        // HYSTERESIS: a tendril that has already committed to a reach keeps straining toward its
        // last known intercept for a beat. Without this the tip flickered PURSUING <-> EXPLORING
        // every frame at the edge of its reach, which read as a nervous jitter.
        if (tip.pursuitHold > 0 && tip.targetBodyId) {
          tip.pursuitHold -= dt;
          const lastBody = this.findMovingBody(tip.targetBodyId);
          if (lastBody) {
            tip.activeReachBlend = Math.min(1.0, tip.activeReachBlend + dt * 1.85);
            this.propagateReachCompliance(i, tip.activeReachBlend);
            const toLast = this._vD
              .copy(lastBody.position)
              .sub(tip.pos)
              .setY(0);
            if (toLast.lengthSq() > 1e-4) toLast.normalize();
            const strainSpeed =
              getVineSpeciesSpec(tip.speciesId).strikeSpeed * intel * 0.16 * tip.activeReachBlend;
            tip.vel.addScaledVector(toLast, strainSpeed * dt * 6.0);
            tip.pos.addScaledVector(toLast, strainSpeed * dt * 0.35);
            continue;
          }
        }

        // NO OBJECT NEAR: Smoothly glide back to rest if previously reaching, then stay 100% STILL!
        tip.hunterState = 'EXPLORING';
        tip.targetBodyId = null;
        tip.pursuitHold = 0;
        tip.latchBlend = 0;
        if (tip.activeReachBlend > 0) {
          tip.activeReachBlend = Math.max(0, tip.activeReachBlend - dt * 0.65);
          this.smoothRestoreChainRestLengths(i, dt);
          this.propagateReachCompliance(i, tip.activeReachBlend);
        }
        continue;
      }

      // --- OBJECT IS NEAR: Smooth Organic Muscular Uncoiling & Reaching! ---
      tip.hunterState = 'PURSUING';
      tip.targetBodyId = bestBody.id;
      tip.pursuitHold = 0.55;
      tip.activeReachBlend = Math.min(1.0, tip.activeReachBlend + dt * 1.85);
      this.propagateReachCompliance(i, tip.activeReachBlend);

      const smoothReach =
        tip.activeReachBlend * tip.activeReachBlend * (3.0 - 2.0 * tip.activeReachBlend);

      const toTarget = this._vD.subVectors(bestIntercept, tip.pos);
      const distToIntercept = toTarget.length() || 1e-4;
      toTarget.divideScalar(distToIntercept);

      this.queryStemStericField(tip.pos, i, tip.parentIdx, this._sep);
      if (this._sep.lengthSq() > 1e-5) {
        toTarget.addScaledVector(this._sep, 0.35).normalize();
      }

      // Smooth ease-in-out speed profile: slows gently as tip nears contact (zero whip-snap!)
      const proximityEase = THREE.MathUtils.clamp(distToIntercept / 0.45, 0.35, 1.0);
      const targetSpeed = spec.strikeSpeed * intel * smoothReach * proximityEase;
      const accelAlpha = 1.0 - Math.exp(-6.5 * dt);

      let curIdx = i;
      for (let k = 0; k < 8 && curIdx >= 0; k++) {
        const n = this.nodes[curIdx];
        if (n.isRoot) break;
        if (k < 4) n.hasSurfaceHoldfast = false;
        // BIOLOGICAL INEXTENSIBILITY: a living tendril cannot out-run its own stem. If this
        // segment is already taut, muscular uncoiling stalls instead of stretching the vine
        // into a 1m+ straight pole that its parent can never follow.
        let slack = 1.0;
        if (n.parentIdx >= 0) {
          const par = this.nodes[n.parentIdx];
          const segLen = n.pos.distanceTo(par.pos);
          const tautness = segLen / Math.max(0.02, n.restLen);
          if (tautness > 1.12) {
            slack = THREE.MathUtils.clamp(1.0 - (tautness - 1.12) * 2.6, 0.06, 1.0);
          }
        }
        const chainWeight = Math.pow(0.72, k) * slack;
        const desVx = toTarget.x * targetSpeed * chainWeight;
        const desVy = toTarget.y * targetSpeed * chainWeight;
        const desVz = toTarget.z * targetSpeed * chainWeight;
        n.vel.x += (desVx - n.vel.x) * accelAlpha;
        n.vel.y += (desVy - n.vel.y) * accelAlpha;
        n.vel.z += (desVz - n.vel.z) * accelAlpha;
        n.sapPulse = Math.max(n.sapPulse, 0.36 * chainWeight * smoothReach);
        curIdx = n.parentIdx;
      }
      tip.forward.lerp(toTarget, THREE.MathUtils.clamp(dt * 6.0, 0, 1)).normalize();

      // True Physical Surface / Hardpoint Contact Check (NO snappy jump — smooth surface kiss!)
      if (bestBody.id === CAR_BODY_ID) {
        const worldHp = this.arena.car.localToWorld(bestCarLocalHp, this._vA);
        const distToHp = tip.pos.distanceTo(worldHp);
        const locTip = this.arena.car.worldToLocal(tip.pos, this._vB);
        const locNrm = new THREE.Vector3();
        const carSdf = this.arena.car.queryLocalCarSurface(locTip, locNrm);

        if (distToHp <= 0.30 || carSdf.distance <= tip.radius + 0.075) {
          const latchLocal =
            distToHp <= 0.30
              ? bestCarLocalHp.clone()
              : locTip.clone().addScaledVector(locNrm, tip.radius + 0.015 - carSdf.distance);

          tip.hunterState = 'LATCHED';
          tip.latchBlend = 0.18;
          tip.latchedCarTimer = 0;
          tip.colonizedCar = false;
          tip.attachedBodyId = CAR_BODY_ID;
          tip.attachedLocalPos.copy(latchLocal);
          tip.sapPulse = 1.0;
          tip.wrapDistance = 0;
          tip.tetherLoad = 0;

          if (tip.grabMode === 'ENTANGLE') {
            // STICKY LASSO: adhesive holdfasts bond, then the tip starts wrapping the chassis.
            this.beginChassisWrap(i, tip);
          } else {
            // GRAPNEL: a real elastic line hooks the hardpoint, with spring give.
            const cIdx = tip.parentIdx > 0 ? tip.parentIdx : i;
            if (this.tendrilSprings.length < 595) {
              this.tendrilSprings.push({
                active: true,
                fromNodeIdx: cIdx,
                toBodyId: CAR_BODY_ID,
                staticAnchorPos: new THREE.Vector3(),
                localBodyOffset: latchLocal.clone(),
              });
            }
          }

          const springParent = tip.parentIdx > 0 ? tip.parentIdx : i;
          if (this.tendrilSprings.length < 595) {
            this.tendrilSprings.push({
              active: true,
              fromNodeIdx: springParent,
              toBodyId: CAR_BODY_ID,
              staticAnchorPos: new THREE.Vector3(),
              localBodyOffset: tip.attachedLocalPos.clone(),
            });
          }

          if (this.onObjectGrabbedByVine) {
            this.onObjectGrabbedByVine(bestBody, spec);
          }
        }
      } else {
        const liveDistToCenter = tip.pos.distanceTo(bestBody.position);
        if (liveDistToCenter <= bestBody.radius + tip.radius + 0.042) {
          const surfDir = this._vA.subVectors(tip.pos, bestBody.position).normalize();
          if (surfDir.lengthSq() < 0.1) surfDir.set(0, 1, 0);
          const worldContact = bestBody.position
            .clone()
            .addScaledVector(surfDir, bestBody.radius + tip.radius * 1.15);

          tip.hunterState = 'LATCHED';
          tip.latchBlend = 0.15;
          tip.attachedBodyId = bestBody.id;
          tip.attachedLocalPos
            .copy(worldContact)
            .sub(bestBody.position)
            .applyQuaternion(this._quat.copy(bestBody.quaternion).invert());
          tip.sapPulse = 1.0;

          const springParent = tip.parentIdx > 0 ? tip.parentIdx : i;
          if (this.tendrilSprings.length < 595) {
            this.tendrilSprings.push({
              active: true,
              fromNodeIdx: springParent,
              toBodyId: bestBody.id,
              staticAnchorPos: new THREE.Vector3(),
              localBodyOffset: tip.attachedLocalPos.clone(),
            });
          }

          if (this.onObjectGrabbedByVine) {
            this.onObjectGrabbedByVine(bestBody, spec);
          }
        }
      }
    }
  }

  /**
   * ENTANGLE — STICKY LASSO WRAP.
   * Once the adhesive holdfasts of a wrapping vine bond to the chassis, the tip stops being a
   * tow rope and physically creeps *around the vehicle*: it advances along the car-local surface
   * frame (SDF-projected) by `wrapSpeed`, laying down a growing spiral of stem around the hull
   * and its wheels. Every bonded tip also sprout a rootlet creeper onto the car (see
   * `stepIntelligentHuntingAndGrasping`) so wrapping and colonising are one continuous action.
   */
  /**
   * Reachability test: does this tendril's remaining stem budget actually span from its own root
   * to the point it is about to commit to? A vine that "tries but cannot reach" and keeps
   * straining is what produced the nervous tip flicker, so unreachable targets are never pursued.
   */
  private chainCanReachPoint(
    rootNode: VineNode,
    tip: VineNode,
    worldPoint: THREE.Vector3,
    slack: number
  ): boolean {
    const budget = Math.max(0.35, tip.depth * tip.targetSegLen) * 1.08 + slack;
    return rootNode.pos.distanceTo(worldPoint) <= budget;
  }

  private chainCanReachHardpoint(
    rootNode: VineNode,
    tip: VineNode,
    localHp: THREE.Vector3,
    slack: number
  ): boolean {
    const worldHp = this.arena.car.localToWorld(localHp, this._vE);
    return this.chainCanReachPoint(rootNode, tip, worldHp, slack);
  }

  private beginChassisWrap(tipIdx: number, tip: VineNode): void {
    const body = this.findMovingBody(CAR_BODY_ID);
    if (!body) return;
    tip.grabMode = 'ENTANGLE';
    tip.wrapDistance = 0;
    tip.attachedBodyId = CAR_BODY_ID;

    // Bond this node AND the three internodes behind it: a lasso holds along its length, not
    // from a single point, which is what makes it look (and behave) like an adhesive creeper.
    let cur = tipIdx;
    for (let k = 0; k < 4 && cur >= 0; k++) {
      const nd = this.nodes[cur];
      if (nd.isRoot) break;
      nd.hasSurfaceHoldfast = true;
      nd.holdfastPos.copy(nd.pos);
      cur = nd.parentIdx;
    }
    tip.sapPulse = 1.0;
  }

  /**
   * Advances a bonded lasso's grip around the chassis surface. Motion is a smooth car-local
   * spiral (never a snap), limited to the botanical segment length per step, and it stops once
   * the tip has wrapped `MAX_WRAP_M` around the vehicle.
   */
  private stepChassisWrap(
    tipIdx: number,
    tip: VineNode,
    dt: number,
    intel: number
  ): void {
    const MAX_WRAP_M = 5.2;
    if (tip.wrapDistance >= MAX_WRAP_M) return;

    const localNrm = this._vC.set(0, 1, 0);
    const carSdf = this.arena.car.queryLocalCarSurface(tip.attachedLocalPos, localNrm);

    // Tangential wrap direction in car-local space: a slow spiral around the local up axis.
    const tangential = this._vD
      .set(-tip.attachedLocalPos.z, 0, tip.attachedLocalPos.x)
      .normalize();
    const alongAxis = this._vG.set(0, 0.34 * Math.sin(tip.wrapDistance * 1.9 + tip.circumnutationPhase), 0);

    // A living tendril creeps at roughly 0.25-0.5 m/s as it winds round bodywork — fast enough to
    // read as deliberate wrapping, slow enough for the stem behind it to actually follow.
    const wrapSpeed = 0.24 + 0.22 * intel;
    const advance = Math.min(tip.targetSegLen * 0.9, wrapSpeed * dt);
    const nextLocal = this._vF
      .copy(tip.attachedLocalPos)
      .addScaledVector(tangential, advance)
      .addScaledVector(alongAxis, advance);

    // Re-project onto the hull / windshield so the snake of stem literally hugs the bodywork.
    const probeNrm = this._vC.set(0, 1, 0);
    const probe = this.arena.car.queryLocalCarSurface(nextLocal, probeNrm);
    nextLocal.addScaledVector(probeNrm, tip.radius + 0.02 - probe.distance);

    tip.attachedLocalPos.copy(nextLocal);
    tip.wrapDistance += advance;
    tip.sapPulse = Math.max(tip.sapPulse, 0.6);
    tip.tetherLoad = 0;

    // Every ~0.5m of wrapping, the lasso drops a fresh creeper root onto the bodywork it has
    // just crawled over: this is what carries live vine growth across the whole vehicle.
    // The very first creeper root is dropped as soon as the lasso touches down (the car must not be
    // able to outrun colonisation), after that a fresh root follows every 0.8m of wrap.
    const seedStride = tip.lastWrapSeedAt === 0 ? 0.12 : 0.8;
    if (tip.wrapDistance - tip.lastWrapSeedAt >= seedStride && this.params.growthSpeed > 0.01) {
      tip.lastWrapSeedAt = tip.wrapDistance;
      let carRootCount = 0;
      for (let k = 0; k < this.nodes.length; k++) {
        const nd = this.nodes[k];
        if (nd.isRoot && !nd.severed && nd.rootBodyId === CAR_BODY_ID) carRootCount++;
      }
      if (carRootCount < 4) {
        const worldSeed = this.arena.car.localToWorld(tip.attachedLocalPos, this._vE);
        const worldNrm = this._vF.copy(probeNrm).applyQuaternion(this.arena.car.quaternion).normalize();
        const creeperSpecies: VineSpeciesId =
          tip.speciesId === 'PREDATORY_SNARE' ? 'ENGLISH_IVY' : tip.speciesId;
        const body = this.findMovingBody(CAR_BODY_ID);
        if (body) {
          this.plantSeed(worldSeed, worldNrm, creeperSpecies, undefined, body, 2);
          if (this.onCarColonizedByVine) {
            this.onCarColonizedByVine(getVineSpeciesSpec(creeperSpecies));
          }
        }
      }
    }

    // Keep the bonded-holdfast chain glued along the current grip so nothing dangles.
    let cur = tipIdx;
    for (let k = 0; k < 4 && cur >= 0; k++) {
      const nd = this.nodes[cur];
      if (nd.isRoot) break;
      nd.hasSurfaceHoldfast = true;
      cur = nd.parentIdx;
    }
    void carSdf;
  }

  /**
   * HARD RENDERED-MOTION INVARIANT.
   * Whatever the solver did this frame, no vine segment may have moved further than a smooth,
   * organic per-frame budget (30mm/s , 40mm for a gripping tendril) since the frame started.
   * Excess is not discarded — it is folded back into `prevPos` so the motion simply continues
   * evenly over the following frames. This is the guarantee that stems never snap or teleport,
   * even when capsule depenetration or a moving vehicle throws a large correction at them.
   */
  /**
   * Refreshes the frame-start snapshot. Must be re-run after any node compaction so the guard is
   * always compared against the CURRENT node array (compaction re-indexes `this.nodes`).
   */
  private captureFrameStartSnapshot(): void {
    if (this.frameStartPos.size > this.nodes.length * 2 + 64) this.frameStartPos.clear();
    for (let i = 0; i < this.nodes.length; i++) {
      const n = this.nodes[i];
      const v = this.frameStartPos.get(n.id);
      if (v) v.copy(n.pos);
      else this.frameStartPos.set(n.id, n.pos.clone());
    }
  }

  private enforceRenderedMotionLimit(): void {
    const cap = 0.03;
    const capSq = cap * cap;
    for (let i = 0; i < this.nodes.length; i++) {
      const n = this.nodes[i];
      if (n.isRoot || n.severed) continue;
      if (n.rootBodyId !== null) continue; // rigidly car-borne: must track the chassis exactly
      const start = this.frameStartPos.get(n.id);
      if (!start) continue;
      const dx = n.pos.x - start.x;
      const dy = n.pos.y - start.y;
      const dz = n.pos.z - start.z;
      const distSq = dx * dx + dy * dy + dz * dz;
      if (distSq <= capSq) continue;
      const k = cap / Math.sqrt(distSq);
      n.pos.set(start.x + dx * k, start.y + dy * k, start.z + dz * k);
      n.prevPos.copy(start);
      if (n.vel.lengthSq() > 0.36) n.vel.multiplyScalar(0.6);
    }
  }

  private smoothRestoreChainRestLengths(tipIdx: number, dt: number): void {
    const rate = Math.min(1.0, dt * 1.8);
    let cur = tipIdx;
    for (let k = 0; k < 10 && cur >= 0; k++) {
      const nd = this.nodes[cur];
      nd.restLen += (nd.targetSegLen - nd.restLen) * rate;
      cur = nd.parentIdx;
    }
  }

  private propagateReachCompliance(tipIdx: number, blend: number): void {
    if (blend <= 0.0005) return;
    let cur = tipIdx;
    for (let k = 0; k < 11 && cur >= 0; k++) {
      const n = this.nodes[cur];
      const baseGuard = THREE.MathUtils.clamp((n.depth - 2) / 5, 0.08, 1.0);
      const val = blend * Math.pow(0.86, k) * baseGuard;
      this.nodeFreeCompliance[cur] = Math.max(this.nodeFreeCompliance[cur], val);
      cur = n.parentIdx;
    }
  }

  private releaseLatchedVine(tipIdx: number, cooldownSec: number): void {
    const tip = this.nodes[tipIdx];
    const oldBodyId = tip.targetBodyId;
    tip.hunterState = 'COOLDOWN';
    tip.hunterCooldown = cooldownSec;
    tip.targetBodyId = null;
    tip.attachedBodyId = null;
    tip.latchBlend = 0;

    for (let s = this.tendrilSprings.length - 1; s >= 0; s--) {
      const sp = this.tendrilSprings[s];
      if (sp.toBodyId === oldBodyId && Math.abs(sp.fromNodeIdx - tipIdx) <= 3) {
        this.tendrilSprings.splice(s, 1);
      }
    }
  }

  private getRootNode(nodeIdx: number): VineNode {
    let cur = this.nodes[nodeIdx];
    let guard = 0;
    while (cur.parentIdx >= 0 && guard++ < 512) {
      cur = this.nodes[cur.parentIdx];
    }
    return cur;
  }

  // ===========================================================================
  // 3. MOTION-GATED CRITICALLY-DAMPED PHYSICS + EXACT CAPSULE NON-INTERSECTION
  // ===========================================================================

  private stepPhysicsAndConstraints(dt: number, elapsed: number): void {
    const gravY = -8.5;
    const windAmp = this.params.windStrength;
    const hasWind = windAmp > 0.005;

    // A. Motion-Gated Integration:
    //    If a node is NOT reaching/relaxing (`compliance == 0`), NOT severed, and `windStrength == 0`,
    //    it stays 100.0000% STILL at its curved biological `restPos` (ZERO random frame movement!).
    for (let i = 0; i < this.nodes.length; i++) {
      const n = this.nodes[i];

      // Rigidly sync any un-severed vine node rooted on a moving vehicle/body
      if (n.rootBodyId !== null && !n.severed && i !== this.userGrabbedNodeIdx) {
        const hostBody = this.findMovingBody(n.rootBodyId);
        if (hostBody) {
          n.pos.copy(n.restLocalOnBody).applyQuaternion(hostBody.quaternion).add(hostBody.position);
          n.prevPos.copy(n.pos);
          n.restPos.copy(n.pos);
          n.vel.copy(hostBody.velocity);
          n.forward.copy(n.localForwardOnBody).applyQuaternion(hostBody.quaternion).normalize();
          n.surfaceNormal
            .copy(n.localNormalOnBody)
            .applyQuaternion(hostBody.quaternion)
            .normalize();
          continue;
        }
      }

      if (n.isRoot) {
        this.getWorldRestPos(n, n.pos);
        n.prevPos.copy(n.pos);
        n.vel.set(0, 0, 0);
        continue;
      }

      if (n.hunterState === 'LATCHED') {
        n.prevPos.copy(n.pos);
        continue;
      }

      if (n.severed) {
        n.vel.multiplyScalar(Math.exp(-1.5 * dt));
        n.vel.y += gravY * dt;
        n.prevPos.copy(n.pos);
        n.pos.addScaledVector(n.vel, dt);
        continue;
      }

      const compliance = this.nodeFreeCompliance[i];
      this.getWorldRestPos(n, this._vA);
      const dx = this._vA.x - n.pos.x;
      const dy = this._vA.y - n.pos.y;
      const dz = this._vA.z - n.pos.z;
      const distToRestSq = dx * dx + dy * dy + dz * dz;

      // STRICT STILLNESS INVARIANT: locks the node onto its biological rest pose only once it is
      // genuinely settled (within 18mm and essentially motionless). The 18mm allowance is still well
      // inside the 30mm rendered-motion budget, so this can never read as a teleport, and it keeps
      // a fully-grown, idle plant at EXACTLY 0.000µm of drift instead of an endless 5µm crawl.
      if (
        compliance <= 0.0005 &&
        (!hasWind || n.hasSurfaceHoldfast) &&
        distToRestSq < 0.018 * 0.018 &&
        n.vel.lengthSq() < 0.05 * 0.05
      ) {
        n.pos.copy(this._vA);
        n.prevPos.copy(n.pos);
        n.vel.set(0, 0, 0);
        continue;
      }

      n.prevPos.copy(n.pos);

      // Critically-damped spring back toward curved restPos whenever relaxing or under gentle wind!
      // Ensures silky-smooth ~1.5s glide-back with ZERO rubber-band snap and ZERO overshoot!
      const omega = THREE.MathUtils.lerp(3.2, 0.75, compliance);

      let ax = omega * omega * dx - 2.0 * omega * n.vel.x;
      let ay = omega * omega * dy - 2.0 * omega * n.vel.y + gravY * compliance * 0.1;
      let az = omega * omega * dz - 2.0 * omega * n.vel.z;

      if (hasWind && !n.hasSurfaceHoldfast) {
        const heightMask = THREE.MathUtils.clamp((n.pos.y - 0.45) / 1.2, 0, 1);
        const wMag = heightMask * (1.0 - n.lignification * 0.85) * 0.55 * windAmp;
        ax += Math.sin(elapsed * 1.6 + n.id * 0.37) * wMag;
        az += Math.cos(elapsed * 1.3 + n.id * 0.53) * wMag;
      }

      n.vel.x += ax * dt;
      n.vel.y += ay * dt;
      n.vel.z += az * dt;

      // Cap velocity smoothly (2.1 m/s -> <= 35mm per 60Hz frame) so nothing can ever whip or snap
      const vSq = n.vel.lengthSq();
      const maxV = 2.1;
      if (vSq > maxV * maxV) {
        n.vel.multiplyScalar(maxV / Math.sqrt(vSq));
      }

      n.pos.addScaledVector(n.vel, dt);
    }

    // B. Smooth Interactive User Grab & Pull Constraint
    if (
      this.userGrabbedNodeIdx >= 0 &&
      this.userGrabbedNodeIdx < this.nodes.length &&
      !this.nodes[this.userGrabbedNodeIdx].severed
    ) {
      const gn = this.nodes[this.userGrabbedNodeIdx];
      gn.hasSurfaceHoldfast = false;
      gn.pos.lerp(this.userGrabTarget, 1.0 - Math.exp(-16.0 * dt));
    }

    // C. Iterative XPBD Rod + SDF + Capsule-vs-Capsule Non-Intersection Solver!
    //    NOTE: NO Laplacian midpoint straightener — preserves 100% of curved vine shapes!
    //    Idle segments (`pIdle && nIdle`) are left untouched so idle stems stay 100% motionless!
    const iterations = 4;
    for (let iter = 0; iter < iterations; iter++) {
      // Smoothly cap per-iteration rod correction (<= 22mm) so a taut vine wraps smoothly
      // around columns instead of tunneling across a column's center axis in 1 frame!
      for (let i = 0; i < this.nodes.length; i++) {
        const n = this.nodes[i];
        if (n.parentIdx < 0) continue;

        const pIdx = n.parentIdx;
        const p = this.nodes[pIdx];

        const pAtRest =
          this.getWorldRestPos(p, this._vB).distanceToSquared(p.pos) < 0.0005 * 0.0005;
        const nAtRest =
          this.getWorldRestPos(n, this._vC).distanceToSquared(n.pos) < 0.0005 * 0.0005;

        const pIdle =
          p.isRoot ||
          (!p.severed &&
            p.hunterState !== 'LATCHED' &&
            pIdx !== this.userGrabbedNodeIdx &&
            this.nodeFreeCompliance[pIdx] <= 0.0005 &&
            pAtRest &&
            (!hasWind || p.hasSurfaceHoldfast));
        const nIdle =
          n.isRoot ||
          (!n.severed &&
            n.hunterState !== 'LATCHED' &&
            i !== this.userGrabbedNodeIdx &&
            this.nodeFreeCompliance[i] <= 0.0005 &&
            nAtRest &&
            (!hasWind || n.hasSurfaceHoldfast));

        if (pIdle && nIdle) continue;

        this._vA.subVectors(n.pos, p.pos);
        const d = this._vA.length() || 1e-5;
        const rest = Math.max(0.008, n.restLen);
        const rawDelta = d - rest;
        const clampedDelta = THREE.MathUtils.clamp(rawDelta, -0.012, 0.012);
        const err = clampedDelta / d;

        const pFixed = pIdle || p.hunterState === 'LATCHED' || pIdx === this.userGrabbedNodeIdx;
        const nFixed = nIdle || n.hunterState === 'LATCHED' || i === this.userGrabbedNodeIdx;

        if (!pFixed && !nFixed) {
          p.pos.addScaledVector(this._vA, err * 0.42);
          n.pos.addScaledVector(this._vA, -err * 0.58);
        } else if (pFixed && !nFixed) {
          n.pos.addScaledVector(this._vA, -err * 0.9);
        } else if (!pFixed && nFixed) {
          p.pos.addScaledVector(this._vA, err * 0.9);
        }
      }

      // Static Architecture & Moving Rigid-Body SDF Pushout (ONLY on active/moving nodes
      // OR when a moving body collides with a stationary vine!)
      for (let i = 0; i < this.nodes.length; i++) {
        const n = this.nodes[i];
        if (n.isRoot || n.hunterState === 'LATCHED' || (n.rootBodyId !== null && !n.severed)) {
          continue;
        }

        const isActive =
          n.severed ||
          this.nodeFreeCompliance[i] > 0.0005 ||
          (hasWind && !n.hasSurfaceHoldfast);

        if (isActive) {
          const minY = n.radius + 0.014;
          if (n.pos.y < minY) {
            n.pos.y = minY;
            if (n.vel.y < 0) n.vel.y = 0;
            if (n.severed) {
              n.vel.x *= 0.72;
              n.vel.z *= 0.72;
            }
          }

          const sdf = this.arena.queryClosestSupport(n.pos);
          const clearance = n.radius + 0.012;
          if (sdf.distance < clearance) {
            n.pos.addScaledVector(sdf.normal, clearance - sdf.distance);
            n.surfaceNormal.copy(sdf.normal);
          }
        }

        // Moving rigid-body pushout (when an orb/crate physically bumps into a vine).
        // NOTE: the Frontier Car is an OBB, not a sphere — applying a single bounding-sphere
        // pushout would shove wind-seeking tips ~0.5m off the chassis and prevent hardpoint
        // contact. Car surface clearance is handled exactly by the car-local SDF instead.
        if (!n.hasSurfaceHoldfast) {
          for (let b = 0; b < this.arena.movingBodies.length; b++) {
            const body = this.arena.movingBodies[b];
            if (n.attachedBodyId === body.id || n.rootBodyId === body.id) continue;
            if (body.behavior === 'VEHICLE_CAR') continue;
            this._vB.subVectors(n.pos, body.position);
            const dist = this._vB.length();
            const minR = body.radius + n.radius + 0.02;
            if (dist > 1e-4 && dist < minR) {
              this._vB.divideScalar(dist);
              n.pos.addScaledVector(this._vB, minR - dist);
            }
          }
        }
      }

      if (iter >= 2) {
        this.rebuildSpatialHash();
        this.resolveInterVineCapsuleCollisions(false);
      }
    }

    for (let p = 0; p < 2; p++) {
      this.rebuildSpatialHash();
      this.resolveInterVineCapsuleCollisions(false);
    }

    // Smooth per-frame velocity/step limiter on non-latched nodes so no topological, steric or
    // column-wrap pop can EVER occur, plus a strict INEXTENSIBLE STEM GUARD: no non-severed
    // internode may be pulled far past its botanical rest length (otherwise a fast-striking tip
    // out-runs its own stem and leaves a ruler-straight pole behind it). Every correction is
    // eased (<= 26mm / frame, 40mm for a gripping tendril) and folded back into `prevPos`, so the
    // vine retracts smoothly and can never teleport within a single frame.
    const MAX_STEP_M = 0.03;
    const applyEasedDelta = (nd: VineNode, delta: THREE.Vector3, cap: number) => {
      // delta is the exact displacement we would like to apply to this node this frame.
      const allowed = this._vA.copy(nd.pos).add(delta);
      const motion = this._vB.subVectors(allowed, nd.prevPos);
      const dist = motion.length();
      if (dist > cap) {
        allowed.copy(nd.prevPos).addScaledVector(motion, cap / dist);
      }
      nd.pos.copy(allowed);
    };
    const offset = new THREE.Vector3();

    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < this.nodes.length; i++) {
        const n = this.nodes[i];
        if (
          n.isRoot ||
          n.severed ||
          n.rootBodyId !== null ||
          i === this.userGrabbedNodeIdx
        ) {
          continue;
        }

        const pIdx = n.parentIdx;
        if (pIdx >= 0) {
          const par = this.nodes[pIdx];
          const isLatched = n.hunterState === 'LATCHED';
          // A gripping tendril may stretch a little further than a free shoot (real tensile
          // elasticity), but it can never draw a taut ~1m pole across its own stem.
          const maxSeg = n.restLen * (isLatched ? 1.55 : 1.32) + 0.012;
          offset.subVectors(n.pos, par.pos);
          const segLen = offset.length();
          if (segLen > maxSeg && segLen > 1e-5) {
            const over = Math.min(segLen - maxSeg, isLatched ? 0.04 : 0.026);
            offset.divideScalar(segLen);
            const anchored =
              par.isRoot ||
              par.hunterState === 'LATCHED' ||
              par.rootBodyId !== null ||
              par.severed;
            if (isLatched || anchored) {
              applyEasedDelta(n, offset.clone().multiplyScalar(-over), MAX_STEP_M);
            } else {
              applyEasedDelta(n, offset.clone().multiplyScalar(-over * 0.62), MAX_STEP_M);
              const parDelta = offset.clone().multiplyScalar(over * 0.38);
              const parAllowed = this._vC.copy(par.pos).add(parDelta);
              const parMotion = this._vD.subVectors(parAllowed, par.prevPos);
              const parDist = parMotion.length();
              if (parDist > MAX_STEP_M) {
                parAllowed.copy(par.prevPos).addScaledVector(parMotion, MAX_STEP_M / parDist);
              }
              par.pos.copy(parAllowed);
            }
          }
        }

        this._vA.subVectors(n.pos, n.prevPos);
        const stepDist = this._vA.length();
        if (stepDist > MAX_STEP_M) {
          n.pos.copy(n.prevPos).addScaledVector(this._vA, MAX_STEP_M / stepDist);
          if (n.vel.lengthSq() > 0.36) n.vel.multiplyScalar(0.6);
        }
        // NOTE: a gripping tip is NOT exempted from the per-frame step cap any more; keeping it
        // inside the same 30mm budget is what makes latched vines glide instead of whip.
      }
    }

    // D. Update Tangents, Strain Visualization & Stress-Induced Breaking
    for (let i = 0; i < this.nodes.length; i++) {
      const n = this.nodes[i];
      if (n.parentIdx < 0) continue;
      const p = this.nodes[n.parentIdx];
      this._vA.subVectors(n.pos, p.pos);
      const len = this._vA.length() || 1e-4;
      // Only update forward on actively moving/growing segments so mature bark frames never shimmer!
      if (this.nodeFreeCompliance[i] > 0.0005 || n.severed || hasWind) {
        n.forward.copy(this._vA).divideScalar(len);
      }

      const rest = Math.max(0.03, n.restLen);
      const stretchRatio = Math.max(0, (len - rest) / rest);
      n.strain = THREE.MathUtils.lerp(n.strain, stretchRatio, 0.25);

      const spec = getVineSpeciesSpec(n.speciesId);
      const maxStrain = spec.breakStrainThreshold * this.params.breakThresholdScale;
      if (
        !n.severed &&
        n.depth > 2 &&
        stretchRatio > maxStrain * 1.45 &&
        this.userGrabbedNodeIdx >= 0
      ) {
        this.severSubtreeAt(i, true);
      }
    }
  }

  /**
   * Exact 3D Capsule-vs-Capsule Collision Solver across all non-adjacent stem segments.
   * Guarantees zero stem-stem and self-stem intersections without causing jitter.
   */
  private resolveInterVineCapsuleCollisions(alsoUpdateRestPose: boolean): void {
    const count = this.nodes.length;

    for (let i = 0; i < count; i++) {
      const a1 = this.nodes[i];
      const a0Idx = a1.parentIdx;
      if (a0Idx < 0) continue;
      const a0 = this.nodes[a0Idx];

      const mx = (a0.pos.x + a1.pos.x) * 0.5;
      const my = (a0.pos.y + a1.pos.y) * 0.5;
      const mz = (a0.pos.z + a1.pos.z) * 0.5;
      const cx = Math.floor(mx * INV_GRID_CELL);
      const cy = Math.floor(my * INV_GRID_CELL);
      const cz = Math.floor(mz * INV_GRID_CELL);

      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          for (let dz = -1; dz <= 1; dz++) {
            let j = this.hashHeads[this.hashCell(cx + dx, cy + dy, cz + dz)];
            while (j >= 0) {
              if (j > i) {
                const b1 = this.nodes[j];
                const b0Idx = b1.parentIdx;
                if (
                  b0Idx >= 0 &&
                  a0Idx !== j &&
                  a0Idx !== b0Idx &&
                  i !== b0Idx
                ) {
                  const b0 = this.nodes[b0Idx];
                  const maxRadSum =
                    Math.max(a0.radius, a1.radius) + Math.max(b0.radius, b1.radius) + 0.01;

                  if (
                    Math.abs(mx - (b0.pos.x + b1.pos.x) * 0.5) < 0.28 + maxRadSum &&
                    Math.abs(my - (b0.pos.y + b1.pos.y) * 0.5) < 0.28 + maxRadSum &&
                    Math.abs(mz - (b0.pos.z + b1.pos.z) * 0.5) < 0.28 + maxRadSum
                  ) {
                    const res = this.closestPointsSegmentSegment(
                      a0.pos,
                      a1.pos,
                      b0.pos,
                      b1.pos,
                      this._cA,
                      this._cB
                    );
                    const radA = THREE.MathUtils.lerp(a0.radius, a1.radius, res.s);
                    const radB = THREE.MathUtils.lerp(b0.radius, b1.radius, res.t);
                    const minSep = radA + radB + 0.005;

                    if (res.distSq < minSep * minSep) {
                      const d = Math.sqrt(res.distSq);
                      if (d > 1e-5) {
                        this._sep.subVectors(this._cA, this._cB).divideScalar(d);
                      } else {
                        this._sep.crossVectors(a1.forward, b1.forward);
                        if (this._sep.lengthSq() < 1e-5) this._sep.set(0, 1, 0);
                        else this._sep.normalize();
                      }

                      const overlap = minSep - d;

                      const sameHost = a1.rootBodyId === b1.rootBodyId;
                      const nodeWeight = (nd: VineNode, idx: number, otherAge: number): number => {
                        if (nd.isRoot || nd.hunterState === 'LATCHED') return 0;
                        if (!sameHost && nd.rootBodyId !== null) return 0;
                        if (
                          !alsoUpdateRestPose &&
                          nd.hasSurfaceHoldfast &&
                          this.nodeFreeCompliance[idx] < 0.05 &&
                          nd.age > 0.35
                        ) {
                          return 0;
                        }
                        return nd.age < otherAge ? 1.0 : 0.25;
                      };

                      let wA0 = nodeWeight(a0, a0Idx, b0.age);
                      let wA1 = nodeWeight(a1, i, b1.age);
                      let wB0 = nodeWeight(b0, b0Idx, a0.age);
                      let wB1 = nodeWeight(b1, j, a1.age);

                      if (wA0 + wA1 + wB0 + wB1 < 1e-5) {
                        if (!sameHost && a1.rootBodyId !== null && (!b0.isRoot || !b1.isRoot)) {
                          wB0 = b0.isRoot ? 0 : 1.0;
                          wB1 = b1.isRoot ? 0 : 1.0;
                        } else if (!sameHost && b1.rootBodyId !== null && (!a0.isRoot || !a1.isRoot)) {
                          wA0 = a0.isRoot ? 0 : 1.0;
                          wA1 = a1.isRoot ? 0 : 1.0;
                        } else {
                          const aYields =
                            a1.age < b1.age - 1e-4 ||
                            (Math.abs(a1.age - b1.age) <= 1e-4 && a1.plantId > b1.plantId);
                          if (aYields && (!a0.isRoot || !a1.isRoot)) {
                            wA0 = a0.isRoot ? 0 : 1.0;
                            wA1 = a1.isRoot ? 0 : 1.0;
                          } else if (!b0.isRoot || !b1.isRoot) {
                            wB0 = b0.isRoot ? 0 : 1.0;
                            wB1 = b1.isRoot ? 0 : 1.0;
                          }
                        }
                      }

                      const oma = 1.0 - res.s;
                      const omb = 1.0 - res.t;
                      const denom =
                        oma * oma * wA0 +
                        res.s * res.s * wA1 +
                        omb * omb * wB0 +
                        res.t * res.t * wB1;

                      if (denom > 1e-6) {
                        const lambda = (overlap * 1.02) / denom;
                        if (wA0 > 0) a0.pos.addScaledVector(this._sep, lambda * oma * wA0);
                        if (wA1 > 0) a1.pos.addScaledVector(this._sep, lambda * res.s * wA1);
                        if (wB0 > 0) b0.pos.addScaledVector(this._sep, -lambda * omb * wB0);
                        if (wB1 > 0) b1.pos.addScaledVector(this._sep, -lambda * res.t * wB1);
                      }

                      if (a0.pos.y < a0.radius + 0.01) a0.pos.y = a0.radius + 0.01;
                      if (a1.pos.y < a1.radius + 0.01) a1.pos.y = a1.radius + 0.01;
                      if (b0.pos.y < b0.radius + 0.01) b0.pos.y = b0.radius + 0.01;
                      if (b1.pos.y < b1.radius + 0.01) b1.pos.y = b1.radius + 0.01;

                      const adaptNodeRest = (nd: VineNode, w: number) => {
                        if (w <= 0 || nd.isRoot || nd.severed) return;
                        if (!sameHost && !alsoUpdateRestPose) return;
                        if (
                          nd.hunterState === 'PURSUING' ||
                          nd.hunterState === 'LATCHED' ||
                          nd.hunterState === 'COOLDOWN'
                        ) {
                          return;
                        }
                        // PLASTIC (accretion) adaptation only — a stem adopts a *nudged* rest pose,
                        // never one teleported to wherever the solver last shoved it. Copying the
                        // raw displaced position here used to hand a node a rest pose ~0.7m from
                        // its own parent in a single frame, i.e. an instantaneous taut cable.
                        this._vD.subVectors(nd.pos, nd.restPos);
                        const drift = this._vD.length();
                        if (drift < 1e-5) return;
                        if (drift > 0.2) return; // deeply displaced: let the rod solver settle it first
                        const step2 = Math.min(drift * 0.26, 0.006);
                        nd.restPos.addScaledVector(this._vD, step2 / drift);
                        if (nd.hasSurfaceHoldfast) nd.holdfastPos.copy(nd.restPos);
                        this.syncNodeLocalRestOnBody(nd);
                      };
                      adaptNodeRest(a0, wA0);
                      adaptNodeRest(a1, wA1);
                      adaptNodeRest(b0, wB0);
                      adaptNodeRest(b1, wB1);
                    }
                  }
                }
              }
              j = this.hashNext[j];
            }
          }
        }
      }
    }
  }

  // ===========================================================================
  // 4. SMOOTH PIPE-MODEL SECONDARY CAMBIAL THICKENING & DECOMPOSED CLEANUP
  // ===========================================================================

  private computeTargetPipeRadii(applyImmediately: boolean): void {
    for (let i = this.nodes.length - 1; i >= 0; i--) {
      const n = this.nodes[i];
      const spec = getVineSpeciesSpec(n.speciesId);
      if (n.children.length === 0) {
        n.targetRadius = spec.tipRadius * (0.65 + 0.35 * (n.restLen / n.targetSegLen));
      } else {
        let sumPow = 0;
        for (let c = 0; c < n.children.length; c++) {
          const ch = this.nodes[n.children[c]];
          sumPow += Math.pow(ch.targetRadius, spec.pipeExponent);
        }
        const piped = Math.pow(sumPow, 1 / spec.pipeExponent) * 1.032;
        n.targetRadius = Math.min(spec.maxRadius, Math.max(n.targetRadius, piped));
      }
      if (applyImmediately) {
        n.radius = n.targetRadius;
      }
    }
  }

  private compactDecomposedSeveredNodes(): void {
    let hasDead = false;
    for (let i = 0; i < this.nodes.length; i++) {
      if (this.nodes[i].severed && this.nodes[i].severTimer <= 0) {
        hasDead = true;
        break;
      }
    }
    if (!hasDead) return;

    const remap = new Int32Array(this.nodes.length).fill(-1);
    const keptNodes: VineNode[] = [];
    for (let i = 0; i < this.nodes.length; i++) {
      const n = this.nodes[i];
      if (n.severed && n.severTimer <= 0) continue;
      remap[i] = keptNodes.length;
      keptNodes.push(n);
    }

    for (let i = 0; i < keptNodes.length; i++) {
      const n = keptNodes[i];
      n.parentIdx = n.parentIdx >= 0 ? remap[n.parentIdx] : -1;
      const newChildren: number[] = [];
      for (let c = 0; c < n.children.length; c++) {
        const mapped = remap[n.children[c]];
        if (mapped >= 0) newChildren.push(mapped);
      }
      n.children = newChildren;
    }

    if (this.userGrabbedNodeIdx >= 0) {
      this.userGrabbedNodeIdx = remap[this.userGrabbedNodeIdx];
    }

    for (let o = this.organs.length - 1; o >= 0; o--) {
      const mapped = remap[this.organs[o].nodeIdx];
      if (mapped < 0) this.organs.splice(o, 1);
      else this.organs[o].nodeIdx = mapped;
    }

    for (let s = this.tendrilSprings.length - 1; s >= 0; s--) {
      const mapped = remap[this.tendrilSprings[s].fromNodeIdx];
      if (mapped < 0) this.tendrilSprings.splice(s, 1);
      else this.tendrilSprings[s].fromNodeIdx = mapped;
    }

    this.nodes.length = 0;
    for (let i = 0; i < keptNodes.length; i++) this.nodes.push(keptNodes[i]);

    this.plantNodeCounts.clear();
    for (let i = 0; i < this.nodes.length; i++) {
      const n = this.nodes[i];
      if (!n.severed) {
        this.plantNodeCounts.set(n.plantId, (this.plantNodeCounts.get(n.plantId) ?? 0) + 1);
      }
    }
  }

  // ===========================================================================
  // 5. CONTINUOUS BISHOP-FRAME SWEPT TUBULAR MESH + INSTANCED BOTANICAL ORGANS
  // ===========================================================================

  private rebuildStemMesh(): void {
    let vertCursor = 0;
    let idxCursor = 0;

    for (let i = 0; i < this.nodes.length; i++) {
      const startNode = this.nodes[i];
      const isChainStart =
        startNode.parentIdx < 0 || this.nodes[startNode.parentIdx].children[0] !== i;
      if (!isChainStart) continue;

      const chain: number[] = [];
      if (startNode.parentIdx >= 0) chain.push(startNode.parentIdx);
      let cur = i;
      let guard = 0;
      while (cur >= 0 && guard++ < 512) {
        chain.push(cur);
        const ch = this.nodes[cur].children;
        cur = ch.length > 0 ? ch[0] : -1;
      }
      if (chain.length < 2) continue;

      if (
        vertCursor + chain.length * RING_VERTS + 2 >= MAX_STEM_VERTS ||
        idxCursor + chain.length * RADIAL_SIDES * 6 >= MAX_STEM_INDICES
      ) {
        break;
      }

      const n0 = this.nodes[chain[0]];
      const n1 = this.nodes[chain[1]];
      const tangent = this._vA.subVectors(n1.pos, n0.pos).normalize();
      if (tangent.lengthSq() < 0.1) tangent.set(0, 1, 0);
      const normalFrame = this._u1;
      const binormFrame = this._u2;
      this.buildOrthonormalBasis(tangent, normalFrame, binormFrame);

      let arcV = 0;
      const firstRingBase = vertCursor;

      for (let k = 0; k < chain.length; k++) {
        const nodeIdx = chain[k];
        const node = this.nodes[nodeIdx];
        const spec = getVineSpeciesSpec(node.speciesId);

        if (k > 0) {
          const prevNode = this.nodes[chain[k - 1]];
          const segVec = this._vB.subVectors(node.pos, prevNode.pos);
          const segL = segVec.length();
          arcV += segL * 2.8;
          if (segL > 1e-4) {
            const newTan = segVec.divideScalar(segL);
            this._quat.setFromUnitVectors(tangent, newTan);
            normalFrame.applyQuaternion(this._quat).normalize();
            binormFrame.crossVectors(newTan, normalFrame).normalize();
            tangent.copy(newTan);
          }
        }

        this._colA.setHex(spec.youngStemHex);
        this._colB.setHex(spec.matureBarkHex);
        this._colA.lerp(this._colB, node.lignification);

        if (node.strain > 0.18) {
          const stressMix = THREE.MathUtils.clamp((node.strain - 0.18) * 1.45, 0, 0.92);
          this._colA.lerp(this._colStress, stressMix);
        }
        if (node.sapPulse > 0.02 || spec.bioluminescentIntensity > 0.2) {
          const glow = THREE.MathUtils.clamp(
            node.sapPulse * 0.65 + spec.bioluminescentIntensity * 0.22,
            0,
            0.85
          );
          this._colA.lerp(this._colSap, glow);
        }
        if (node.severed) {
          this._colA.multiplyScalar(0.68);
        }

        const barkTwist = arcV * 0.35 * node.chirality;
        const rad = k === 0 && startNode.parentIdx >= 0 ? node.radius * 0.82 : node.radius;

        for (let s = 0; s <= RADIAL_SIDES; s++) {
          const u = s / RADIAL_SIDES;
          const theta = u * Math.PI * 2 + barkTwist;
          const cosT = Math.cos(theta);
          const sinT = Math.sin(theta);

          const nx = normalFrame.x * cosT + binormFrame.x * sinT;
          const ny = normalFrame.y * cosT + binormFrame.y * sinT;
          const nz = normalFrame.z * cosT + binormFrame.z * sinT;

          const v3 = vertCursor * 3;
          this.stemPositions[v3] = node.pos.x + nx * rad;
          this.stemPositions[v3 + 1] = node.pos.y + ny * rad;
          this.stemPositions[v3 + 2] = node.pos.z + nz * rad;

          this.stemNormals[v3] = nx;
          this.stemNormals[v3 + 1] = ny;
          this.stemNormals[v3 + 2] = nz;

          this.stemColors[v3] = this._colA.r;
          this.stemColors[v3 + 1] = this._colA.g;
          this.stemColors[v3 + 2] = this._colA.b;

          const v2 = vertCursor * 2;
          this.stemUvs[v2] = u;
          this.stemUvs[v2 + 1] = arcV;

          vertCursor++;
        }

        if (k > 0) {
          const prevRing = firstRingBase + (k - 1) * RING_VERTS;
          const curRing = firstRingBase + k * RING_VERTS;
          for (let s = 0; s < RADIAL_SIDES; s++) {
            const a = prevRing + s;
            const b = prevRing + s + 1;
            const c = curRing + s;
            const d = curRing + s + 1;
            this.stemIndices[idxCursor++] = a;
            this.stemIndices[idxCursor++] = c;
            this.stemIndices[idxCursor++] = b;
            this.stemIndices[idxCursor++] = b;
            this.stemIndices[idxCursor++] = c;
            this.stemIndices[idxCursor++] = d;
          }
        }
      }
    }

    this.stemGeo.setDrawRange(0, idxCursor);
    this.stemGeo.attributes.position.needsUpdate = true;
    this.stemGeo.attributes.normal.needsUpdate = true;
    this.stemGeo.attributes.uv.needsUpdate = true;
    this.stemGeo.attributes.color.needsUpdate = true;
    this.stemGeo.index!.needsUpdate = true;
  }

  private rebuildInstancedOrgans(elapsed: number): void {
    let cIvy = 0;
    let cLux = 0;
    let cWisLeaf = 0;
    let cRaceme = 0;
    let cPassFlower = 0;
    let cLantern = 0;
    let cRootlet = 0;
    let cThorn = 0;

    // Zero leaf/flower oscillation unless user explicitly raises Wind Turbulence > 0!
    const wind = this.params.windStrength > 0.005 ? this.params.windStrength : 0;

    for (let i = 0; i < this.organs.length; i++) {
      const o = this.organs[i];
      if (o.nodeIdx < 0 || o.nodeIdx >= this.nodes.length) continue;
      const n = this.nodes[o.nodeIdx];
      const spec = getVineSpeciesSpec(n.speciesId);

      const flutter =
        wind > 0 ? Math.sin(elapsed * 2.6 + o.phase + n.pos.x * 1.4) * 0.07 * wind : 0;

      if (o.kind === 'WISTERIA_RACEME') {
        if (cRaceme >= 900) continue;
        const swayX = wind > 0 ? Math.sin(elapsed * 1.6 + o.phase) * 0.08 * wind : 0;
        const swayZ = wind > 0 ? Math.cos(elapsed * 1.3 + o.phase * 1.3) * 0.07 * wind : 0;
        this._quat.setFromEuler(new THREE.Euler(swayX, o.azimuth, swayZ));
        this._scale.setScalar(o.scale);
        this._mat4.compose(n.pos, this._quat, this._scale);
        this.racemeMesh.setMatrixAt(cRaceme++, this._mat4);
        continue;
      }

      if (o.kind === 'LANTERN_POD') {
        if (cLantern >= 800) continue;
        const sway = wind > 0 ? Math.sin(elapsed * 1.8 + o.phase) * 0.08 * wind : 0;
        this._quat.setFromEuler(new THREE.Euler(sway, o.azimuth, -sway * 0.7));
        const pulseScale = o.scale * (1.0 + n.sapPulse * 0.14);
        this._scale.setScalar(pulseScale);
        this._mat4.compose(n.pos, this._quat, this._scale);
        this.lanternPodMesh.setMatrixAt(cLantern++, this._mat4);
        continue;
      }

      if (o.kind === 'ROOTLET_PAD') {
        if (cRootlet >= MAX_ORGANS_PER_BATCH) continue;
        this._quat.setFromUnitVectors(this._up, n.surfaceNormal);
        this._vA.copy(n.pos).addScaledVector(n.surfaceNormal, -n.radius * 0.75);
        this._scale.setScalar(o.scale);
        this._mat4.compose(this._vA, this._quat, this._scale);
        this.rootletPadMesh.setMatrixAt(cRootlet++, this._mat4);
        continue;
      }

      this.buildOrthonormalBasis(n.forward, this._u1, this._u2);
      const radialDir = this._vB
        .copy(this._u1)
        .multiplyScalar(Math.cos(o.azimuth))
        .addScaledVector(this._u2, Math.sin(o.azimuth))
        .normalize();

      if (o.kind === 'THORN_SPINE') {
        if (cThorn >= 2600) continue;
        const thornDir = this._vC
          .copy(radialDir)
          .addScaledVector(n.forward, -0.45)
          .normalize();
        this._quat.setFromUnitVectors(this._up, thornDir);
        this._vA.copy(n.pos).addScaledVector(radialDir, n.radius * 0.88);
        this._scale.setScalar(o.scale * (0.75 + n.radius * 12));
        this._mat4.compose(this._vA, this._quat, this._scale);
        this.thornMesh.setMatrixAt(cThorn++, this._mat4);
        continue;
      }

      if (o.kind === 'PASSION_FLOWER') {
        if (cPassFlower >= 600) continue;
        const bloomDir = this._vC.copy(radialDir).addScaledVector(this._up, 0.5).normalize();
        this._quat.setFromUnitVectors(this._up, bloomDir);
        this._vA.copy(n.pos).addScaledVector(radialDir, n.radius + 0.03);
        this._scale.setScalar(o.scale);
        this._mat4.compose(this._vA, this._quat, this._scale);
        this.passionFlowerMesh.setMatrixAt(cPassFlower++, this._mat4);
        continue;
      }

      const leafDir = this._vC
        .copy(radialDir)
        .multiplyScalar(0.85)
        .addScaledVector(this._sunDir, 0.38)
        .addScaledVector(this._up, 0.25 + flutter)
        .normalize();

      this._quat.setFromUnitVectors(new THREE.Vector3(0, 0, 1), leafDir);
      this._vA.copy(n.pos).addScaledVector(radialDir, n.radius * 0.9);
      this._scale.setScalar(o.scale);
      this._mat4.compose(this._vA, this._quat, this._scale);

      this._colA.setHex(spec.leafPrimaryHex);
      this._colB.setHex(spec.leafSecondaryHex);
      const youngTint = 1.0 - n.lignification;
      this._colA.lerp(this._colB, youngTint * 0.65 + (o.phase / (Math.PI * 2)) * 0.25);

      if (o.kind === 'LUX_LEAF') {
        if (cLux < 2200) {
          this.luxLeafMesh.setMatrixAt(cLux, this._mat4);
          this.luxLeafMesh.setColorAt(cLux, this._colA);
          cLux++;
        }
      } else if (o.kind === 'WISTERIA_LEAF') {
        if (cWisLeaf < 3200) {
          this.wisteriaLeafMesh.setMatrixAt(cWisLeaf, this._mat4);
          this.wisteriaLeafMesh.setColorAt(cWisLeaf, this._colA);
          cWisLeaf++;
        }
      } else if (cIvy < MAX_ORGANS_PER_BATCH) {
        this.ivyLeafMesh.setMatrixAt(cIvy, this._mat4);
        this.ivyLeafMesh.setColorAt(cIvy, this._colA);
        cIvy++;
      }
    }

    // Goriely-Gerbode Dual-Helix Perversion Tendril Springs
    let cTendrilL = 0;
    let cTendrilR = 0;
    for (let s = 0; s < this.tendrilSprings.length; s++) {
      const sp = this.tendrilSprings[s];
      if (!sp.active || sp.fromNodeIdx < 0 || sp.fromNodeIdx >= this.nodes.length) continue;
      if (cTendrilL >= 600 || cTendrilR >= 600) break;

      const startPos = this.nodes[sp.fromNodeIdx].pos;
      const endPos = this._vB;
      if (sp.toBodyId) {
        const body = this.findMovingBody(sp.toBodyId);
        if (!body) continue;
        endPos
          .copy(sp.localBodyOffset)
          .applyQuaternion(body.quaternion)
          .add(body.position);
      } else {
        endPos.copy(sp.staticAnchorPos);
      }

      const span = this._vC.subVectors(endPos, startPos);
      const totalLen = span.length();
      if (totalLen < 0.03 || totalLen > 2.8) continue;

      const midPoint = this._vA.copy(startPos).addScaledVector(span, 0.5);
      const axisDir = span.divideScalar(totalLen);
      this._quat.setFromUnitVectors(this._up, axisDir);

      const halfLen = totalLen * 0.5;
      const radialTightness = THREE.MathUtils.clamp(1.15 - totalLen * 0.32, 0.45, 1.3);

      this._scale.set(radialTightness, halfLen, radialTightness);
      this._mat4.compose(startPos, this._quat, this._scale);
      this.tendrilHelixLeftMesh.setMatrixAt(cTendrilL++, this._mat4);

      this._scale.set(-radialTightness, halfLen, radialTightness);
      this._mat4.compose(midPoint, this._quat, this._scale);
      this.tendrilHelixRightMesh.setMatrixAt(cTendrilR++, this._mat4);
    }

    const syncBatch = (im: THREE.InstancedMesh, count: number) => {
      im.count = count;
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
    };

    syncBatch(this.ivyLeafMesh, cIvy);
    syncBatch(this.luxLeafMesh, cLux);
    syncBatch(this.wisteriaLeafMesh, cWisLeaf);
    syncBatch(this.racemeMesh, cRaceme);
    syncBatch(this.passionFlowerMesh, cPassFlower);
    syncBatch(this.lanternPodMesh, cLantern);
    syncBatch(this.rootletPadMesh, cRootlet);
    syncBatch(this.thornMesh, cThorn);
    syncBatch(this.tendrilHelixLeftMesh, cTendrilL);
    syncBatch(this.tendrilHelixRightMesh, cTendrilR);
  }

  private buildOrthonormalBasis(
    n: THREE.Vector3,
    outU: THREE.Vector3,
    outV: THREE.Vector3
  ): void {
    if (Math.abs(n.y) < 0.92) {
      outU.set(-n.z, 0, n.x).normalize();
    } else {
      outU.set(1, 0, 0);
    }
    outV.crossVectors(n, outU).normalize();
  }
}
