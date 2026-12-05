import * as THREE from 'three';
import { GlitterAttractorSystem } from './glitterAttractorSystem';
import { MovingTargetBody, VineArenaEnvironment } from './vineArenaEnvironment';
import { VineBotanyAssetPack } from './vineBotanyAssets';
import {
  getVineSpeciesSpec,
  VineSpeciesId,
  VineSpeciesSpec,
} from './vineSpeciesSpecs';

export type HunterState = 'NONE' | 'EXPLORING' | 'PURSUING' | 'LATCHED' | 'COOLDOWN';

export interface BotanicalOrgan {
  kind:
    | 'IVY_LEAF'
    | 'LUX_LEAF'
    | 'WISTERIA_LEAF'
    | 'WISTERIA_RACEME'
    | 'PASSION_FLOWER'
    | 'LANTERN_POD'
    | 'ROOTLET_PAD'
    | 'THORN_SPINE';
  nodeIdx: number;
  azimuth: number;
  tilt: number;
  scale: number;
  targetScale: number;
  phase: number;
}

export interface TendrilSpringLink {
  active: boolean;
  fromNodeIdx: number;
  toBodyId: string | null;
  staticAnchorPos: THREE.Vector3;
  localBodyOffset: THREE.Vector3;
}

export interface VineNode {
  id: number;
  plantId: number;
  speciesId: VineSpeciesId;
  parentIdx: number;
  children: number[];
  depth: number;

  pos: THREE.Vector3;
  prevPos: THREE.Vector3;
  /** Hädrich et al. (2017) biological rest position (prevents random floor collapse & tangling!) */
  restPos: THREE.Vector3;
  /** Local rest position when rooted onto a movable rigid body */
  restLocalOnBody: THREE.Vector3;
  forward: THREE.Vector3;
  surfaceNormal: THREE.Vector3;

  /** Current grown rest length (smoothly elongates 0.02 -> spec.segmentLength) */
  restLen: number;
  /** Target full segment length */
  targetSegLen: number;
  /** Secondary cambial thickened radius (Pipe Model) */
  radius: number;

  age: number;
  lignification: number; // 0 = tender green shoot, 1 = woody fissured liana bark
  strain: number; // 0..1+ tensile stress
  sapPulse: number; // 0..1 bioluminescent / auxin surge

  isRoot: boolean;
  /** Moving body ID of root plant (if planted on a crate) */
  rootBodyId: string | null;
  /** Moving body ID that aroot or latched node rides on */
  attachedBodyId: string | null;
  attachedLocalPos: THREE.Vector3;

  /** Static surface holdfast adhesion (walls, columns, arches, AND creeping floor stolons!) */
  hasSurfaceHoldfast: boolean;
  holdfastPos: THREE.Vector3;

  /** Intelligent Prehensile Hunter state (stored on apical tip nodes) */
  hunterState: HunterState;
  targetBodyId: string | null;
  hunterCooldown: number;
  /** 0 = pure rest pose, 1 = active pursuit/latch freedom */
  activeReachBlend: number;
  circumnutationPhase: number;
  chirality: number; // +1 or -1 helical handedness

  /** Severed / snapped detached state */
  severed: boolean;
  severTimer: number;
}

export interface VineSimulationParams {
  growthEnabled: boolean;
  growthSpeed: number;
  intelligence: number; // 0..2 multiplier on reaching range & pursuit agility
  sunAzimuthDeg: number;
  sunElevationDeg: number;
  phototropismScale: number;
  windStrength: number;
  breakThresholdScale: number; // 0.35..2.2
}

const MAX_NODES_CAP = 7000;
const MAX_STEM_VERTS = 52000;
const MAX_STEM_INDICES = 260000;
const RADIAL_SIDES = 7;
const RING_VERTS = RADIAL_SIDES + 1;
const MAX_ORGANS_PER_BATCH = 3500;
const GOLDEN_ANGLE = 2.39996323;

// Zero-Allocation 3D Uniform Spatial Hash Grid for Capsule-vs-Capsule Non-Intersection
const HASH_SIZE = 8192;
const HASH_MASK = HASH_SIZE - 1;
const GRID_CELL_SIZE = 0.36;
const INV_GRID_CELL = 1.0 / GRID_CELL_SIZE;

export class VineSimulationEngine {
  public readonly root = new THREE.Group();
  public readonly nodes: VineNode[] = [];
  public readonly organs: BotanicalOrgan[] = [];
  public readonly tendrilSprings: TendrilSpringLink[] = [];

  public params: VineSimulationParams = {
    growthEnabled: true,
    growthSpeed: 1.0,
    intelligence: 1.15,
    sunAzimuthDeg: 38,
    sunElevationDeg: 54,
    phototropismScale: 1.0,
    windStrength: 0.45,
    breakThresholdScale: 1.0,
  };

  /** User mouse-grabbed vine node */
  public userGrabbedNodeIdx: number = -1;
  public readonly userGrabTarget = new THREE.Vector3();

  /** Event callbacks for UI telemetry / subtle visual feedback */
  public onObjectGrabbedByVine: ((body: MovingTargetBody, species: VineSpeciesSpec) => void) | null =
    null;
  public onVineSnapped: ((pos: THREE.Vector3) => void) | null = null;

  private nextNodeId = 1;
  private nextPlantId = 1;
  private plantNodeCounts = new Map<number, number>();
  private pipeTickAccum = 0;

  // Pre-allocated Spatial Hash Arrays (maps 3D cell -> linked list of child segment node indices!)
  private readonly hashHeads = new Int32Array(HASH_SIZE);
  private readonly hashNext = new Int32Array(MAX_NODES_CAP);
  /** Per-node reach compliance [0 = locked to rest pose, 1 = actively reaching/pulled] */
  private readonly nodeFreeCompliance = new Float32Array(MAX_NODES_CAP);

  // Dynamic Swept Stem Mesh Buffers
  private readonly stemPositions = new Float32Array(MAX_STEM_VERTS * 3);
  private readonly stemNormals = new Float32Array(MAX_STEM_VERTS * 3);
  private readonly stemUvs = new Float32Array(MAX_STEM_VERTS * 2);
  private readonly stemColors = new Float32Array(MAX_STEM_VERTS * 3);
  private readonly stemIndices = new Uint32Array(MAX_STEM_INDICES);
  private readonly stemGeo: THREE.BufferGeometry;
  private readonly stemMesh: THREE.Mesh;

  // High-Performance Instanced Botanical Organ Meshes
  private readonly ivyLeafMesh: THREE.InstancedMesh;
  private readonly luxLeafMesh: THREE.InstancedMesh;
  private readonly wisteriaLeafMesh: THREE.InstancedMesh;
  private readonly racemeMesh: THREE.InstancedMesh;
  private readonly passionFlowerMesh: THREE.InstancedMesh;
  private readonly lanternPodMesh: THREE.InstancedMesh;
  private readonly rootletPadMesh: THREE.InstancedMesh;
  private readonly thornSpineMesh: THREE.InstancedMesh;
  private readonly clawHeadMesh: THREE.InstancedMesh;
  private readonly perversionSpringMesh: THREE.InstancedMesh;

  // Reusable scratch math objects
  private readonly _sunDir = new THREE.Vector3(0.4, 0.8, 0.4);
  private readonly _vA = new THREE.Vector3();
  private readonly _vB = new THREE.Vector3();
  private readonly _vC = new THREE.Vector3();
  private readonly _vD = new THREE.Vector3();
  private readonly _cA = new THREE.Vector3();
  private readonly _cB = new THREE.Vector3();
  private readonly _sep = new THREE.Vector3();
  private readonly _u1 = new THREE.Vector3();
  private readonly _u2 = new THREE.Vector3();
  private readonly _mat4 = new THREE.Matrix4();
  private readonly _quat = new THREE.Quaternion();
  private readonly _quat2 = new THREE.Quaternion();
  private readonly _scale = new THREE.Vector3();
  private readonly _colA = new THREE.Color();
  private readonly _colB = new THREE.Color();
  private readonly _colStress = new THREE.Color(0xff2a3c);
  private readonly _colSap = new THREE.Color(0x56ffe8);
  private readonly _up = new THREE.Vector3(0, 1, 0);
  private readonly _forwardZ = new THREE.Vector3(0, 0, 1);

  constructor(
    private readonly assets: VineBotanyAssetPack,
    private readonly arena: VineArenaEnvironment,
    private readonly glitter: GlitterAttractorSystem
  ) {
    this.stemGeo = new THREE.BufferGeometry();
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
    this.stemMesh.castShadow = true;
    this.stemMesh.receiveShadow = true;
    this.stemMesh.frustumCulled = false;
    this.root.add(this.stemMesh);

    const makeInst = (
      geo: THREE.BufferGeometry,
      mat: THREE.Material,
      maxCount: number,
      castShadow = true
    ) => {
      const im = new THREE.InstancedMesh(geo, mat, maxCount);
      im.count = 0;
      im.castShadow = castShadow;
      im.receiveShadow = true;
      im.frustumCulled = false;
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.root.add(im);
      return im;
    };

    this.ivyLeafMesh = makeInst(assets.ivyLeafGeo, assets.leafMaterial, MAX_ORGANS_PER_BATCH, true);
    this.luxLeafMesh = makeInst(assets.ivyLeafGeo, assets.luxLeafMaterial, 1600, false);
    this.wisteriaLeafMesh = makeInst(
      assets.compoundLeafGeo,
      assets.leafMaterial,
      MAX_ORGANS_PER_BATCH,
      true
    );
    this.racemeMesh = makeInst(assets.racemeClusterGeo, assets.racemeMaterial, 900, true);
    this.passionFlowerMesh = makeInst(
      assets.passionFlowerGeo,
      assets.coronaFlowerMaterial,
      800,
      false
    );
    this.lanternPodMesh = makeInst(assets.lanternPodGeo, assets.lanternPodMaterial, 800, false);
    this.rootletPadMesh = makeInst(
      assets.rootletPadGeo,
      assets.rootletPadMaterial,
      MAX_ORGANS_PER_BATCH,
      false
    );
    this.thornSpineMesh = makeInst(assets.thornSpineGeo, assets.thornClawMaterial, 2200, false);
    this.clawHeadMesh = makeInst(assets.prehensileClawHeadGeo, assets.thornClawMaterial, 256, true);
    this.perversionSpringMesh = makeInst(
      assets.perversionTendrilGeo,
      assets.tendrilSpringMaterial,
      600,
      false
    );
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
    this.thornSpineMesh.count = 0;
    this.clawHeadMesh.count = 0;
    this.perversionSpringMesh.count = 0;
  }

  public getStats(): {
    plants: number;
    nodes: number;
    organs: number;
    activeGrabs: number;
  } {
    let activeGrabs = 0;
    for (let i = 0; i < this.nodes.length; i++) {
      if (this.nodes[i].hunterState === 'LATCHED' && !this.nodes[i].severed) activeGrabs++;
    }
    return {
      plants: this.plantNodeCounts.size,
      nodes: this.nodes.length,
      organs: this.organs.length,
      activeGrabs,
    };
  }

  // ===========================================================================
  // 3D SPATIAL HASH & EXACT SEGMENT-TO-SEGMENT CAPSULE MATH
  // ===========================================================================

  private hashCell(ix: number, iy: number, iz: number): number {
    return (((ix * 73856093) ^ (iy * 19349663) ^ (iz * 83492791)) >>> 0) & HASH_MASK;
  }

  private rebuildSpatialHash(): void {
    this.hashHeads.fill(-1);
    const len = this.nodes.length;
    for (let i = 0; i < len; i++) {
      const n = this.nodes[i];
      if (n.parentIdx < 0) {
        this.hashNext[i] = -1;
        continue;
      }
      const p = this.nodes[n.parentIdx];
      const mx = (n.pos.x + p.pos.x) * 0.5;
      const my = (n.pos.y + p.pos.y) * 0.5;
      const mz = (n.pos.z + p.pos.z) * 0.5;
      const ix = Math.floor(mx * INV_GRID_CELL);
      const iy = Math.floor(my * INV_GRID_CELL);
      const iz = Math.floor(mz * INV_GRID_CELL);
      const h = this.hashCell(ix, iy, iz);
      this.hashNext[i] = this.hashHeads[h];
      this.hashHeads[h] = i;
    }
  }

  /**
   * Exact 3D Closest Points between Segment A [p1..q1] and Segment B [p2..q2]
   * Writes closest points to `outCA`, `outCB` and returns `{ s, t, distSq }`
   */
  private closestPointsSegmentSegment(
    p1: THREE.Vector3,
    q1: THREE.Vector3,
    p2: THREE.Vector3,
    q2: THREE.Vector3,
    outCA: THREE.Vector3,
    outCB: THREE.Vector3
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

    outCA.set(p1.x + d1x * s, p1.y + d1y * s, p1.z + d1z * s);
    outCB.set(p2.x + d2x * t, p2.y + d2y * t, p2.z + d2z * t);
    return { s, t, distSq: outCA.distanceToSquared(outCB) };
  }

  /**
   * Evaluates Steric Repulsion & Local Stem Crowding at a candidate growth position
   * so growing vines route cleanly side-by-side without ever crossing or tangling!
   */
  private queryStemStericField(
    pt: THREE.Vector3,
    excludeNodeIdx: number,
    excludeParentIdx: number,
    repulseOut: THREE.Vector3
  ): { nearbyCount: number } {
    repulseOut.set(0, 0, 0);
    let nearbyCount = 0;
    const cx = Math.floor(pt.x * INV_GRID_CELL);
    const cy = Math.floor(pt.y * INV_GRID_CELL);
    const cz = Math.floor(pt.z * INV_GRID_CELL);

    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        for (let dz = -1; dz <= 1; dz++) {
          let j = this.hashHeads[this.hashCell(cx + dx, cy + dy, cz + dz)];
          while (j >= 0) {
            const other = this.nodes[j];
            const otherParentIdx = other.parentIdx;
            if (
              j !== excludeNodeIdx &&
              j !== excludeParentIdx &&
              otherParentIdx !== excludeNodeIdx &&
              otherParentIdx !== excludeParentIdx &&
              otherParentIdx >= 0 &&
              !other.severed
            ) {
              const op = this.nodes[otherParentIdx];
              // Closest point on segment [op.pos .. other.pos] to `pt`
              this._vC.subVectors(other.pos, op.pos);
              const lenSq = this._vC.lengthSq();
              const t =
                lenSq > 1e-6
                  ? THREE.MathUtils.clamp(
                      ((pt.x - op.pos.x) * this._vC.x +
                        (pt.y - op.pos.y) * this._vC.y +
                        (pt.z - op.pos.z) * this._vC.z) /
                        lenSq,
                      0,
                      1
                    )
                  : 0;
              const qx = op.pos.x + this._vC.x * t;
              const qy = op.pos.y + this._vC.y * t;
              const qz = op.pos.z + this._vC.z * t;
              const vx = pt.x - qx;
              const vy = pt.y - qy;
              const vz = pt.z - qz;
              const dSq = vx * vx + vy * vy + vz * vz;
              const senseR = other.radius + 0.16;

              if (dSq < senseR * senseR) {
                nearbyCount++;
                const d = Math.sqrt(dSq) || 1e-4;
                const w = Math.pow(1.0 - d / senseR, 2.0) * 3.8;
                repulseOut.x += (vx / d) * w;
                repulseOut.y += (vy / d) * w;
                repulseOut.z += (vz / d) * w;
              }
            }
            j = this.hashNext[j];
          }
        }
      }
    }

    return { nearbyCount };
  }

  /**
   * Plants a new Climbing / Prehensile Vine Root Crown on any static or moving 3D surface!
   */
  public plantSeed(
    worldPos: THREE.Vector3,
    surfaceNormal: THREE.Vector3,
    speciesId: VineSpeciesId,
    initialHeading?: THREE.Vector3,
    attachedBody?: MovingTargetBody | null,
    pregrowNodes = 0
  ): number {
    if (this.nodes.length >= MAX_NODES_CAP - 64) return -1;

    const spec = getVineSpeciesSpec(speciesId);
    const plantId = this.nextPlantId++;
    this.plantNodeCounts.set(plantId, 1);

    const rootPos = worldPos.clone().addScaledVector(surfaceNormal, spec.tipRadius * 2.2 + 0.012);
    if (rootPos.y < spec.tipRadius * 2.2 + 0.012) {
      rootPos.y = spec.tipRadius * 2.2 + 0.012;
    }
    // Ensure newly planted root crown has clean trunk clearance from ALL existing roots/stems (summed gradient)!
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
          else dVec.set(Math.cos(this.nextPlantId * 2.399), 0, Math.sin(this.nextPlantId * 2.399));
          accumPush.addScaledVector(dVec, minRootSep - d + 0.01);
          overlaps++;
        }
      }
      if (overlaps === 0) break;
      // Project tangent to surfaceNormal; if balanced in a 1D sandwich, nudge along secondary tangent!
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

    let heading: THREE.Vector3;
    if (initialHeading) {
      heading = initialHeading.clone().normalize();
    } else if (speciesId === 'PREDATORY_SNARE') {
      // Poised upright arch for Predatory Snare!
      heading = new THREE.Vector3(
        surfaceNormal.x * 0.25 + (Math.random() - 0.5) * 0.18,
        0.96,
        surfaceNormal.z * 0.25 + (Math.random() - 0.5) * 0.18
      ).normalize();
    } else if (surfaceNormal.y > 0.7) {
      // Floor-planted climbing vine: head cleanly toward nearest architectural column/wall!
      heading = this.findDirectionToNearestVerticalSupport(rootPos);
    } else {
      heading = new THREE.Vector3(
        surfaceNormal.x * 0.2,
        0.96,
        surfaceNormal.z * 0.2
      ).normalize();
    }

    const localAttach = new THREE.Vector3();
    if (attachedBody) {
      localAttach
        .copy(rootPos)
        .sub(attachedBody.position)
        .applyQuaternion(this._quat.copy(attachedBody.quaternion).invert());
    }

    const chirality = plantId % 2 === 0 ? 1 : -1;
    const rootIdx = this.nodes.length;
    this.nodes.push({
      id: this.nextNodeId++,
      plantId,
      speciesId,
      parentIdx: -1,
      children: [],
      depth: 0,
      pos: rootPos.clone(),
      prevPos: rootPos.clone(),
      restPos: rootPos.clone(),
      restLocalOnBody: localAttach.clone(),
      forward: heading.clone(),
      surfaceNormal: surfaceNormal.clone(),
      restLen: spec.segmentLength,
      targetSegLen: spec.segmentLength,
      radius: spec.tipRadius * 2.0,
      age: 2.0,
      lignification: 0.75,
      strain: 0,
      sapPulse: 0.6,
      isRoot: true,
      rootBodyId: attachedBody ? attachedBody.id : null,
      attachedBodyId: attachedBody ? attachedBody.id : null,
      attachedLocalPos: localAttach.clone(),
      hasSurfaceHoldfast: !attachedBody,
      holdfastPos: rootPos.clone(),
      hunterState: 'NONE',
      targetBodyId: null,
      hunterCooldown: 0,
      activeReachBlend: 0,
      circumnutationPhase: (plantId * 1.7) % (Math.PI * 2),
      chirality,
      severed: false,
      severTimer: 0,
    });

    this.rebuildSpatialHash();
    let tipIdx = this.spawnChildApex(rootIdx, heading, spec, 0.04);

    // Pre-grow clean, collision-free segments (updating spatial hash each step so zero intersections occur!)
    for (let g = 0; g < pregrowNodes && tipIdx >= 0; g++) {
      const tip = this.nodes[tipIdx];
      const parent = this.nodes[tip.parentIdx];
      tip.restLen = tip.targetSegLen;
      const placedPos = parent.pos.clone().addScaledVector(tip.forward, tip.targetSegLen);
      this.enforceCleanPlacement(placedPos, tipIdx, tip.parentIdx, tip.radius);
      tip.pos.copy(placedPos);
      tip.prevPos.copy(placedPos);
      tip.restPos.copy(placedPos);
      tip.holdfastPos.copy(placedPos);
      this.syncNodeLocalRestOnBody(tip);

      tip.age = (pregrowNodes - g) * 0.4;
      tip.lignification = THREE.MathUtils.clamp(tip.age * 0.1, 0, 0.92);

      this.rebuildSpatialHash();
      const nextDir = this.computeBiologicalGrowthDirection(tipIdx, spec, g * 0.16);
      tipIdx = this.spawnChildApex(
        tipIdx,
        nextDir,
        spec,
        g === pregrowNodes - 1 ? 0.05 : spec.segmentLength
      );
    }

    this.recomputePipeModelRadii();
    this.rebuildSpatialHash();
    // Run 3 initial capsule separation passes so thickened trunks also have 100% clearance!
    for (let k = 0; k < 3; k++) {
      this.resolveInterVineCapsuleCollisions(true);
    }
    return plantId;
  }

  private findDirectionToNearestVerticalSupport(fromPos: THREE.Vector3): THREE.Vector3 {
    let bestDist = Infinity;
    const bestDir = new THREE.Vector3(0, 1, 0);
    for (const col of this.arena.staticColliders) {
      if (col.id === 'floor_slab') continue;
      const dx = col.center.x - fromPos.x;
      const dz = col.center.z - fromPos.z;
      const d = Math.hypot(dx, dz);
      if (d < bestDist && d > 0.05) {
        bestDist = d;
        bestDir.set(dx / d, 0.18, dz / d).normalize();
      }
    }
    return bestDir;
  }

  private syncNodeLocalRestOnBody(node: VineNode): void {
    if (!node.rootBodyId) return;
    const body = this.findMovingBody(node.rootBodyId);
    if (!body) return;
    node.restLocalOnBody
      .copy(node.restPos)
      .sub(body.position)
      .applyQuaternion(this._quat.copy(body.quaternion).invert());
  }

  private getWorldRestPos(node: VineNode, out: THREE.Vector3): THREE.Vector3 {
    if (node.rootBodyId) {
      const body = this.findMovingBody(node.rootBodyId);
      if (body) {
        return out
          .copy(node.restLocalOnBody)
          .applyQuaternion(body.quaternion)
          .add(body.position);
      }
    }
    return out.copy(node.restPos);
  }

  public hasLivingVineNear(pos: THREE.Vector3, radius = 2.65): boolean {
    const rSq = radius * radius;
    for (let i = 0; i < this.nodes.length; i++) {
      const n = this.nodes[i];
      if (n.severed) continue;
      if (n.pos.distanceToSquared(pos) <= rSq) return true;
    }
    return false;
  }

  public findClosestNodeToRay(ray: THREE.Ray, maxRayDist = 0.28): number {
    let bestIdx = -1;
    let bestDistSq = maxRayDist * maxRayDist;
    for (let i = 0; i < this.nodes.length; i++) {
      const n = this.nodes[i];
      if (n.severed || n.isRoot) continue;
      const dSq = ray.distanceSqToPoint(n.pos);
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestIdx = i;
      }
    }
    return bestIdx;
  }

  public severSubtreeAt(nodeIdx: number, emitSnapCallback = true): void {
    if (nodeIdx <= 0 || nodeIdx >= this.nodes.length) return;
    const target = this.nodes[nodeIdx];
    if (target.isRoot || target.severed) return;

    if (target.parentIdx >= 0) {
      const p = this.nodes[target.parentIdx];
      const cPos = p.children.indexOf(nodeIdx);
      if (cPos >= 0) p.children.splice(cPos, 1);
      if (p.children.length === 0 && getVineSpeciesSpec(p.speciesId).canReachMovingObjects) {
        p.hunterState = 'COOLDOWN';
        p.hunterCooldown = 1.6;
      }
    }
    target.parentIdx = -1;

    const queue = [nodeIdx];
    while (queue.length > 0) {
      const curIdx = queue.pop()!;
      const n = this.nodes[curIdx];
      n.severed = true;
      n.severTimer = 4.5;
      n.hasSurfaceHoldfast = false;
      n.attachedBodyId = null;
      n.rootBodyId = null;
      n.hunterState = 'NONE';
      n.targetBodyId = null;
      for (const ch of n.children) queue.push(ch);
    }

    if (emitSnapCallback && this.onVineSnapped) {
      this.onVineSnapped(target.pos.clone());
    }
  }

  /**
   * Main 60Hz Step: Growth + Intelligent Hunting/Grasping + Shape-Matched & Non-Intersecting XPBD
   */
  public update(dt: number, elapsed: number): void {
    const clampedDt = Math.min(dt, 0.033);
    this.updateSunVector();
    this.rebuildSpatialHash();

    for (let i = 0; i < this.arena.movingBodies.length; i++) {
      this.arena.movingBodies[i].grabbedByVineCount = 0;
    }

    // 1. Biological Apical Growth, Space Colonization & Steric Neighbor Avoidance
    if (this.params.growthEnabled && this.params.growthSpeed > 0.01) {
      this.stepBiologicalGrowth(clampedDt, elapsed);
    }
    this.stepOrganGrowthAndAging(clampedDt);

    // 2. Intelligent Prehensile Sensing, Predictive Reaching & Object Grasping
    this.stepIntelligentHuntingAndGrasping(clampedDt, elapsed);

    // 3. Periodic Pipe-Model Secondary Cambial Thickening & Severed Cleanup (BEFORE collision pass!)
    this.pipeTickAccum += clampedDt;
    if (this.pipeTickAccum >= 0.24) {
      this.pipeTickAccum = 0;
      this.compactDecomposedSeveredNodes();
      this.recomputePipeModelRadii();
    }

    // 4. Shape-Matched XPBD Rod Physics + Exact Capsule-vs-Capsule Non-Intersection!
    this.stepPhysicsAndConstraints(clampedDt, elapsed);

    // 5. Rebuild Smooth Continuous Tubular Stem Mesh + Instanced Botanical Organs
    this.rebuildStemMesh();
    this.rebuildInstancedOrgans(elapsed);
  }

  private updateSunVector(): void {
    const az = THREE.MathUtils.degToRad(this.params.sunAzimuthDeg);
    const el = THREE.MathUtils.degToRad(this.params.sunElevationDeg);
    this._sunDir
      .set(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az))
      .normalize();
  }

  private findMovingBody(id: string | null): MovingTargetBody | null {
    if (!id) return null;
    for (let i = 0; i < this.arena.movingBodies.length; i++) {
      if (this.arena.movingBodies[i].id === id) return this.arena.movingBodies[i];
    }
    return null;
  }

  // ===========================================================================
  // 1. BIOLOGICAL GROWTH, GLITTER COLONIZATION & STERIC AVOIDANCE
  // ===========================================================================

  private stepBiologicalGrowth(dt: number, elapsed: number): void {
    const currentLen = this.nodes.length;
    if (currentLen >= MAX_NODES_CAP - 32) return;

    for (let i = 0; i < currentLen; i++) {
      const n = this.nodes[i];
      if (n.severed || n.isRoot) continue;
      if (n.children.length > 0 || n.hunterState === 'LATCHED' || n.hunterState === 'PURSUING') {
        continue;
      }

      const spec = getVineSpeciesSpec(n.speciesId);
      const plantCount = this.plantNodeCounts.get(n.plantId) ?? 0;

      const field = this.glitter.queryFieldAt(n.pos, n.forward, 2.75);
      const maxAllowed =
        field.nearbyAttractors > 0 ? spec.maxNodesPerPlant + 140 : spec.maxNodesPerPlant;
      if (plantCount >= maxAllowed) continue;

      const nutrientBoost = field.nearbyAttractors > 0 ? 1.65 : 1.0;
      const prevRestLen = n.restLen;
      n.restLen = Math.min(
        n.targetSegLen,
        n.restLen + spec.growthRate * this.params.growthSpeed * nutrientBoost * dt
      );

      // Advance restPos smoothly as the apical shoot elongates!
      if (n.restLen > prevRestLen && n.parentIdx >= 0) {
        const p = this.nodes[n.parentIdx];
        this.getWorldRestPos(p, this._vA);
        const grownPos = this._vA.addScaledVector(n.forward, n.restLen);
        this.enforceCleanPlacement(grownPos, i, n.parentIdx, n.radius);
        n.restPos.copy(grownPos);
        if (n.hasSurfaceHoldfast) n.holdfastPos.copy(grownPos);
        this.syncNodeLocalRestOnBody(n);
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

      // Spawn next internode once full length reached
      if (n.restLen >= n.targetSegLen - 1e-4 && this.nodes.length < MAX_NODES_CAP - 16) {
        const nextDir = this.computeBiologicalGrowthDirection(i, spec, elapsed);
        this.spawnChildApex(i, nextDir, spec, 0.02);

        // Lateral branching ONLY if local steric density is low (prevents tangled knots!)
        const steric = this.queryStemStericField(n.pos, i, n.parentIdx, this._sep);
        const branchChance =
          spec.branchProbability * (field.nearbyAttractors > 4 ? 1.6 : 1.0);
        if (
          steric.nearbyCount <= 2 &&
          n.depth > 3 &&
          n.depth % 4 === 0 &&
          Math.random() < branchChance &&
          this.nodes.length < MAX_NODES_CAP - 16
        ) {
          this.buildOrthonormalBasis(nextDir, this._u1, this._u2);
          const sideSign = n.id % 2 === 0 ? 1 : -1;
          // Fan lateral branch tangentially along the support surface rather than into open air or into parent!
          const sdf = this.arena.queryClosestSupport(n.pos);
          let latTangent = this._u1.clone().multiplyScalar(sideSign);
          if (sdf.distance < 0.3) {
            latTangent = this._vB.crossVectors(sdf.normal, nextDir).normalize().multiplyScalar(sideSign);
          }
          const latDir = nextDir
            .clone()
            .multiplyScalar(0.76)
            .addScaledVector(latTangent, 0.62)
            .normalize();
          this.spawnChildApex(i, latDir, spec, 0.02);
        }
      }
    }
  }

  private computeBiologicalGrowthDirection(
    nodeIdx: number,
    spec: VineSpeciesSpec,
    elapsed: number
  ): THREE.Vector3 {
    const node = this.nodes[nodeIdx];
    const dir = new THREE.Vector3();

    // 1. Apical forward persistence
    dir.addScaledVector(node.forward, spec.forwardWeight);

    // 2. Bio-Auxin Glitter Space Colonization & Repulsor Shield
    const field = this.glitter.queryFieldAt(node.pos, node.forward, 2.85);
    if (field.attractStrength > 0.001) {
      dir.addScaledVector(field.attractDir, spec.attractorWeight * (0.85 + field.attractStrength));
    }
    if (field.repulseStrength > 0.001) {
      dir.addScaledVector(field.repulseDir, -3.6 * field.repulseStrength);
    }

    // 3. Steric Stem-Avoidance (prevents shoots from growing into existing stems!)
    const probePt = this._vD.copy(node.pos).addScaledVector(node.forward, spec.segmentLength);
    this.queryStemStericField(probePt, nodeIdx, node.parentIdx, this._sep);
    if (this._sep.lengthSq() > 1e-5) {
      dir.addScaledVector(this._sep, 1.45);
    }

    // 4. Surface Adaptation, Vertical Support Seeking & Helical Stem Twining
    const sdf = this.arena.queryClosestSupport(node.pos);
    if (spec.id === 'PREDATORY_SNARE' && field.nearbyAttractors === 0) {
      // Predatory Snare grows in a clean, poised S-arch ABOVE the ground (never hugs the floor!)
      const archLean = Math.sin(node.depth * 0.22) * 0.28;
      dir.y += 0.95;
      dir.x += Math.cos(node.circumnutationPhase) * archLean;
      dir.z += Math.sin(node.circumnutationPhase) * archLean;
      if (sdf.colliderId !== 'floor_slab' && sdf.distance < 0.32) {
        dir.addScaledVector(sdf.normal, 0.85);
      }
    } else if (sdf.colliderId === 'floor_slab' && field.nearbyAttractors === 0) {
      // Climbing vine currently on the floor -> head straight toward nearest vertical column/wall!
      const toWall = this.findDirectionToNearestVerticalSupport(node.pos);
      dir.addScaledVector(toWall, 1.85);
    } else if (sdf.distance < 0.55) {
      if (sdf.distance > 0.048) {
        dir.addScaledVector(sdf.normal, -spec.surfaceAdaptWeight * 0.72);
      } else {
        const intoSurf = dir.dot(sdf.normal);
        if (intoSurf < 0) dir.addScaledVector(sdf.normal, -intoSurf * 1.08);
      }

      if (sdf.isTwinePole && Math.abs(spec.helicalTwineStrength) > 0.05) {
        const tangent = this._vA.crossVectors(sdf.poleAxis, sdf.normal).normalize();
        dir.addScaledVector(tangent, spec.helicalTwineStrength * node.chirality);
        dir.addScaledVector(sdf.poleAxis, 0.52);
      }
    }

    // 5. Phototropism & Gravitropism
    dir.addScaledVector(this._sunDir, spec.phototropismWeight * this.params.phototropismScale);
    dir.y -= spec.gravitropismWeight;

    // 6. Subtle organic wave (never enough to loop or tangle!)
    this.buildOrthonormalBasis(node.forward, this._u1, this._u2);
    const ph = elapsed * spec.circumnutationFreq + node.circumnutationPhase + node.depth * 0.35;
    dir.addScaledVector(this._u1, Math.cos(ph) * spec.circumnutationAmp);
    dir.addScaledVector(this._u2, Math.sin(ph) * spec.circumnutationAmp * 0.5);

    if (dir.lengthSq() < 1e-6) dir.set(0, 1, 0);
    dir.normalize();

    // Limit maximum bend angle per internode (<= 36 deg) so vines can NEVER kink or knot!
    const cosTurn = dir.dot(node.forward);
    if (cosTurn < 0.8) {
      dir.lerp(node.forward, 0.48).normalize();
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

    // Push cleanly outside any neighboring vine segments!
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

    const childPos = parent.pos.clone().addScaledVector(dir, initialLen);
    this.enforceCleanPlacement(childPos, -1, parentIdx, spec.tipRadius);
    const sdf = this.arena.queryClosestSupport(childPos);

    // Anchor climbing & creeping stolon nodes firmly to walls, columns, arches AND floor stones
    // so grown vines NEVER slide or move randomly on the floor!
    const canHoldfast =
      !parent.rootBodyId &&
      spec.id !== 'PREDATORY_SNARE' &&
      sdf.distance < 0.11;

    const newIdx = this.nodes.length;
    parent.children.push(newIdx);
    this.plantNodeCounts.set(parent.plantId, (this.plantNodeCounts.get(parent.plantId) ?? 1) + 1);

    const newNode: VineNode = {
      id: this.nextNodeId++,
      plantId: parent.plantId,
      speciesId: parent.speciesId,
      parentIdx,
      children: [],
      depth: parent.depth + 1,
      pos: childPos.clone(),
      prevPos: childPos.clone(),
      restPos: childPos.clone(),
      restLocalOnBody: new THREE.Vector3(),
      forward: dir.clone(),
      surfaceNormal: sdf.normal.clone(),
      restLen: initialLen,
      targetSegLen: spec.segmentLength * (0.94 + Math.random() * 0.12),
      radius: spec.tipRadius,
      age: 0,
      lignification: 0,
      strain: 0,
      sapPulse: parent.sapPulse * 0.9,
      isRoot: false,
      rootBodyId: parent.rootBodyId,
      attachedBodyId: null,
      attachedLocalPos: new THREE.Vector3(),
      hasSurfaceHoldfast: canHoldfast,
      holdfastPos: childPos.clone(),
      hunterState: spec.canReachMovingObjects ? 'EXPLORING' : 'NONE',
      targetBodyId: null,
      hunterCooldown: 0,
      activeReachBlend: 0,
      circumnutationPhase: parent.circumnutationPhase,
      chirality: parent.chirality,
      severed: false,
      severTimer: 0,
    };
    this.syncNodeLocalRestOnBody(newNode);
    this.nodes.push(newNode);

    this.spawnPhyllotacticOrgansForNode(parentIdx, spec, sdf.distance < 0.14);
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
        scale: 0.05,
        targetScale: 0.82 + Math.random() * 0.48,
        phase: Math.random() * Math.PI * 2,
      });
    }

    if (spec.spawnsRootletPads && nearSupport && node.depth % 2 === 0) {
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
          scale: 0.2,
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
      n.sapPulse = Math.max(0, n.sapPulse - dt * 0.65);
      if (n.severed) n.severTimer -= dt;
    }

    for (let i = 0; i < this.organs.length; i++) {
      const o = this.organs[i];
      if (o.scale < o.targetScale) {
        o.scale = Math.min(o.targetScale, o.scale + dt * 0.72);
      }
    }
  }

  // ===========================================================================
  // 2. INTELLIGENT PREHENSILE REACHING, INTERCEPTION & OBJECT GRASPING
  // ===========================================================================

  private stepIntelligentHuntingAndGrasping(dt: number, elapsed: number): void {
    const intel = this.params.intelligence;
    this.nodeFreeCompliance.fill(0);

    // Give user-grabbed branch smooth compliance along 8 ancestor nodes
    if (this.userGrabbedNodeIdx >= 0 && this.userGrabbedNodeIdx < this.nodes.length) {
      let cur = this.userGrabbedNodeIdx;
      for (let k = 0; k < 10 && cur >= 0; k++) {
        this.nodeFreeCompliance[cur] = Math.max(this.nodeFreeCompliance[cur], Math.pow(0.82, k));
        cur = this.nodes[cur].parentIdx;
      }
    }

    if (intel <= 0.02) return;

    for (let i = 0; i < this.nodes.length; i++) {
      const tip = this.nodes[i];
      if (tip.severed || tip.isRoot || tip.children.length > 0) continue;

      const spec = getVineSpeciesSpec(tip.speciesId);
      if (!spec.canReachMovingObjects || tip.depth < 8) continue;

      // Keep stationary wall-clinging branches calm unless elevated & clear of floor!
      if (tip.pos.y < 0.45 && tip.hasSurfaceHoldfast) continue;

      if (tip.hunterState === 'COOLDOWN') {
        tip.hunterCooldown -= dt;
        tip.activeReachBlend = Math.max(0, tip.activeReachBlend - dt * 1.8);
        this.propagateReachCompliance(i, tip.activeReachBlend);
        if (tip.hunterCooldown <= 0) {
          tip.hunterState = 'EXPLORING';
          tip.targetBodyId = null;
        }
        continue;
      }

      // --- STATE: LATCHED & COILING ON A MOVING OBJECT! ---
      if (tip.hunterState === 'LATCHED' && tip.targetBodyId) {
        const body = this.findMovingBody(tip.targetBodyId);
        if (!body) {
          this.releaseLatchedVine(i, 0.8);
          continue;
        }
        body.grabbedByVineCount++;
        tip.activeReachBlend = 1.0;
        this.propagateReachCompliance(i, 1.0);

        const worldAttach = this._vA
          .copy(tip.attachedLocalPos)
          .applyQuaternion(body.quaternion)
          .add(body.position);

        tip.pos.copy(worldAttach);

        let anchorIdx = i;
        let chainRestLen = 0;
        for (let step = 0; step < 9; step++) {
          const cur = this.nodes[anchorIdx];
          if (step < 6) cur.hasSurfaceHoldfast = false;
          const minContract = cur.targetSegLen * spec.coilContractionRatio;
          cur.restLen = Math.max(minContract, cur.restLen - dt * 0.08 * intel);
          chainRestLen += cur.restLen;
          cur.sapPulse = Math.max(cur.sapPulse, 0.55 + 0.35 * Math.sin(elapsed * 7.0 - step * 0.6));
          if (cur.parentIdx < 0) break;
          anchorIdx = cur.parentIdx;
        }

        const anchorNode = this.nodes[anchorIdx];
        const pullVec = this._vB.subVectors(anchorNode.pos, worldAttach);
        const actualDist = pullVec.length() || 1e-4;
        const stretch = Math.max(0, actualDist - chainRestLen * 0.88);

        if (stretch > 0.001 && !body.isUserDragged) {
          pullVec.divideScalar(actualDist);
          const forceMag = Math.min(spec.pullForceNewtons * intel * (0.45 + stretch * 2.4), 260);
          body.velocity.addScaledVector(pullVec, (forceMag / body.mass) * dt);
          body.velocity.multiplyScalar(Math.max(0.92, 1.0 - 0.55 * dt));
        }

        const strainRatio = (actualDist - chainRestLen) / Math.max(0.25, chainRestLen);
        if (strainRatio > spec.breakStrainThreshold * this.params.breakThresholdScale) {
          const breakIdx = tip.parentIdx > 0 ? tip.parentIdx : i;
          this.releaseLatchedVine(i, 2.0);
          if (strainRatio > spec.breakStrainThreshold * this.params.breakThresholdScale * 1.2) {
            this.severSubtreeAt(breakIdx, true);
          } else if (this.onVineSnapped) {
            this.onVineSnapped(worldAttach.clone());
          }
        }
        continue;
      }

      // --- STATE: POISED EXPLORING OR PURSUING A MOVING OBJECT! ---
      const rootNode = this.getRootNode(i);
      const maxChainReach = Math.min(
        tip.depth * spec.segmentLength * 0.98,
        spec.reachSenseRadius * intel
      );

      let bestBody: MovingTargetBody | null = null;
      let bestScore = Infinity;
      const bestIntercept = this._vC;

      for (let bIdx = 0; bIdx < this.arena.movingBodies.length; bIdx++) {
        const body = this.arena.movingBodies[bIdx];
        // Ignore completely stationary crates resting on the floor unless moving or being dragged!
        const speed = body.velocity.length();
        if (body.behavior === 'FREE_RIGID' && speed < 0.28 && !body.isUserDragged) {
          continue;
        }

        const distFromRoot = rootNode.pos.distanceTo(body.position) - body.radius;
        if (distFromRoot > maxChainReach * 1.05) continue;

        const distFromTip = tip.pos.distanceTo(body.position);
        if (distFromTip > spec.reachSenseRadius * intel) continue;

        const leadTime = THREE.MathUtils.clamp(
          distFromTip / Math.max(2.5, spec.strikeSpeed * intel),
          0.03,
          0.38
        );
        const predX = body.position.x + body.velocity.x * leadTime;
        const predY = Math.max(body.radius + 0.25, body.position.y + body.velocity.y * leadTime);
        const predZ = body.position.z + body.velocity.z * leadTime;

        const speedBonus = 1.0 / (1.0 + speed * 0.7);
        const crowdPenalty = 1.0 + body.grabbedByVineCount * 0.65;
        const score = distFromTip * speedBonus * crowdPenalty;

        if (score < bestScore) {
          bestScore = score;
          bestBody = body;
          bestIntercept.set(predX, predY, predZ);
        }
      }

      if (!bestBody) {
        // Calm, dignified poised stance — smoothly relax back to upright restPos (NO floor wriggling!)
        tip.hunterState = 'EXPLORING';
        tip.targetBodyId = null;
        tip.activeReachBlend = Math.max(0, tip.activeReachBlend - dt * 2.2);
        this.propagateReachCompliance(i, tip.activeReachBlend);
        continue;
      }

      // Active Muscular Strike / Reach Toward Moving Target's Predicted Intercept!
      tip.hunterState = 'PURSUING';
      tip.targetBodyId = bestBody.id;
      tip.activeReachBlend = Math.min(1.0, tip.activeReachBlend + dt * 5.5);
      this.propagateReachCompliance(i, tip.activeReachBlend);

      const toTarget = this._vD.subVectors(bestIntercept, tip.pos);
      const distToIntercept = toTarget.length() || 1e-4;
      toTarget.divideScalar(distToIntercept);

      // Steer around other stems even while lunging!
      this.queryStemStericField(tip.pos, i, tip.parentIdx, this._sep);
      if (this._sep.lengthSq() > 1e-5) {
        toTarget.addScaledVector(this._sep, 0.35).normalize();
      }

      const lungeStep = spec.strikeSpeed * intel * dt;
      let curIdx = i;
      for (let k = 0; k < 7 && curIdx >= 0; k++) {
        const n = this.nodes[curIdx];
        if (n.isRoot) break;
        if (k < 4) n.hasSurfaceHoldfast = false;
        const weight = Math.pow(0.68, k);
        n.pos.addScaledVector(toTarget, lungeStep * weight);
        // Never dive into the floor while lunging!
        n.pos.y = Math.max(n.pos.y, 0.22 * weight + n.radius + 0.02);
        n.sapPulse = Math.max(n.sapPulse, 0.48 * weight);
        curIdx = n.parentIdx;
      }
      tip.forward.lerp(toTarget, THREE.MathUtils.clamp(dt * 14, 0, 1)).normalize();

      // Contact Check -> LATCH ONTO UNIQUE NON-OVERLAPPING POINT ON THE MOVING OBJECT!
      const liveDistToCenter = tip.pos.distanceTo(bestBody.position);
      if (liveDistToCenter <= bestBody.radius + 0.16) {
        const surfDir = this._vA.subVectors(tip.pos, bestBody.position).normalize();
        if (surfDir.lengthSq() < 0.1) surfDir.set(0, 1, 0);
        const worldContact = bestBody.position
          .clone()
          .addScaledVector(surfDir, bestBody.radius + tip.radius * 1.15);

        tip.pos.copy(worldContact);
        tip.hunterState = 'LATCHED';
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

  private propagateReachCompliance(tipIdx: number, blend: number): void {
    if (blend <= 0.001) return;
    let cur = tipIdx;
    for (let k = 0; k < 11 && cur >= 0; k++) {
      // Basal 3 nodes near root stay upright & supportive so the stalk never flops onto the floor!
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

    // Restore rest lengths along distal internodes
    let cur = tipIdx;
    for (let k = 0; k < 10 && cur >= 0; k++) {
      this.nodes[cur].restLen = this.nodes[cur].targetSegLen;
      cur = this.nodes[cur].parentIdx;
    }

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
  // 3. SHAPE-MATCHED XPBD PHYSICS + EXACT CAPSULE-VS-CAPSULE NON-INTERSECTION
  // ===========================================================================

  private stepPhysicsAndConstraints(dt: number, elapsed: number): void {
    const damping = 0.86;
    const gravY = -8.5 * dt * dt;
    const windAmp = this.params.windStrength;

    // A. Verlet Integration + Hädrich et al. (2017) Shape-Matching Rest Pose Restoration!
    for (let i = 0; i < this.nodes.length; i++) {
      const n = this.nodes[i];

      if (n.isRoot) {
        this.getWorldRestPos(n, n.pos);
        n.prevPos.copy(n.pos);
        continue;
      }

      if (n.hunterState === 'LATCHED') {
        n.prevPos.copy(n.pos);
        continue;
      }

      const spec = getVineSpeciesSpec(n.speciesId);
      const compliance = this.nodeFreeCompliance[i]; // 0 = stationary rest pose, 1 = active reach/grab

      if (n.severed) {
        // Detached pruned branch falls naturally under full Verlet gravity
        const vx = (n.pos.x - n.prevPos.x) * 0.95;
        const vy = (n.pos.y - n.prevPos.y) * 0.95;
        const vz = (n.pos.z - n.prevPos.z) * 0.95;
        n.prevPos.copy(n.pos);
        n.pos.x += vx;
        n.pos.y += vy + gravY;
        n.pos.z += vz;
        continue;
      }

      // Stationary surface-anchored stems (walls, columns, arches & creeping floor stolons)
      // stay 100% locked where they grew unless actively reaching or pulled by the user!
      if (n.hasSurfaceHoldfast && compliance < 0.05) {
        this.getWorldRestPos(n, n.pos);
        n.prevPos.copy(n.pos);
        continue;
      }

      const vx = (n.pos.x - n.prevPos.x) * damping;
      const vy = (n.pos.y - n.prevPos.y) * damping;
      const vz = (n.pos.z - n.prevPos.z) * damping;
      n.prevPos.copy(n.pos);

      // Gentle canopy breeze ONLY on elevated unattached tips (ZERO floor slithering!)
      const heightMask = THREE.MathUtils.clamp((n.pos.y - 0.45) / 1.2, 0, 1);
      const gustScale = heightMask * (1.0 - n.lignification * 0.85) * 0.0012 * windAmp;
      const gustX = Math.sin(elapsed * 1.9 + n.id * 0.37) * gustScale;
      const gustZ = Math.cos(elapsed * 1.5 + n.id * 0.53) * gustScale;

      n.pos.x += vx + gustX;
      n.pos.y += vy + gravY * compliance * 0.25;
      n.pos.z += vz + gustZ;

      // Shape-Matching Pull toward Biological Rest Pose (`restPos`)!
      // When compliance == 0 (idle), stems hold their clean poised upright arch with zero flopping!
      this.getWorldRestPos(n, this._vA);
      if (
        spec.canReachMovingObjects &&
        n.children.length === 0 &&
        compliance < 0.1
      ) {
        // Subtle, dignified apical breathing poise (+-1.2cm high in the air, never on the floor!)
        const breath = elapsed * 1.6 + n.circumnutationPhase;
        this._vA.x += Math.cos(breath) * 0.012 * heightMask;
        this._vA.z += Math.sin(breath) * 0.012 * heightMask;
      }
      const shapeStiff = spec.shapeMatchStiffness * (1.0 - compliance * 0.92) * 0.45;
      if (shapeStiff > 0.001) {
        n.pos.lerp(this._vA, shapeStiff);
      }
    }

    // B. Interactive User Grab & Pull Constraint
    if (
      this.userGrabbedNodeIdx >= 0 &&
      this.userGrabbedNodeIdx < this.nodes.length &&
      !this.nodes[this.userGrabbedNodeIdx].severed
    ) {
      const gn = this.nodes[this.userGrabbedNodeIdx];
      gn.hasSurfaceHoldfast = false;
      gn.pos.lerp(this.userGrabTarget, 0.7);
    }

    // C. Iterative XPBD Rod + Bending + SDF + Capsule-vs-Capsule Non-Intersection Solver!
    const iterations = 5;
    for (let iter = 0; iter < iterations; iter++) {
      for (let i = 0; i < this.nodes.length; i++) {
        const n = this.nodes[i];
        if (n.parentIdx < 0) continue;

        const p = this.nodes[n.parentIdx];
        this._vA.subVectors(n.pos, p.pos);
        const d = this._vA.length() || 1e-5;
        const rest = Math.max(0.015, n.restLen);
        const err = (d - rest) / d;

        const pFixed =
          p.isRoot ||
          p.hunterState === 'LATCHED' ||
          n.parentIdx === this.userGrabbedNodeIdx ||
          (p.hasSurfaceHoldfast && this.nodeFreeCompliance[n.parentIdx] < 0.05 && !p.severed);
        const nFixed =
          n.isRoot ||
          n.hunterState === 'LATCHED' ||
          i === this.userGrabbedNodeIdx ||
          (n.hasSurfaceHoldfast && this.nodeFreeCompliance[i] < 0.05 && !n.severed);

        if (!pFixed && !nFixed) {
          p.pos.addScaledVector(this._vA, err * 0.42);
          n.pos.addScaledVector(this._vA, -err * 0.58);
        } else if (pFixed && !nFixed) {
          n.pos.addScaledVector(this._vA, -err * 0.96);
        } else if (!pFixed && nFixed) {
          p.pos.addScaledVector(this._vA, err * 0.96);
        }

        // Smooth Angular Bending Stiffness (prevents sharp folding or self-knotting!)
        if (iter < 3 && p.parentIdx >= 0 && !pFixed && !nFixed) {
          const gp = this.nodes[p.parentIdx];
          const midX = (gp.pos.x + n.pos.x) * 0.5;
          const midY = (gp.pos.y + n.pos.y) * 0.5;
          const midZ = (gp.pos.z + n.pos.z) * 0.5;
          const bend = 0.22;
          p.pos.x += (midX - p.pos.x) * bend;
          p.pos.y += (midY - p.pos.y) * bend;
          p.pos.z += (midZ - p.pos.z) * bend;
        }
      }

      // Static Architecture & Moving Rigid-Body SDF Pushout
      for (let i = 0; i < this.nodes.length; i++) {
        const n = this.nodes[i];
        if (n.isRoot || n.hunterState === 'LATCHED') continue;

        const minY = n.radius + 0.012;
        if (n.pos.y < minY) {
          n.pos.y = minY;
          // High friction on floor for severed cuttings so fallen twigs stop dead instead of sliding!
          if (n.severed) {
            n.prevPos.x = THREE.MathUtils.lerp(n.prevPos.x, n.pos.x, 0.65);
            n.prevPos.z = THREE.MathUtils.lerp(n.prevPos.z, n.pos.z, 0.65);
          }
        }

        const sdf = this.arena.queryClosestSupport(n.pos);
        const clearance = n.radius + 0.012;
        if (sdf.distance < clearance) {
          n.pos.addScaledVector(sdf.normal, clearance - sdf.distance);
          n.surfaceNormal.copy(sdf.normal);
        }

        for (let b = 0; b < this.arena.movingBodies.length; b++) {
          const body = this.arena.movingBodies[b];
          if (n.attachedBodyId === body.id || n.rootBodyId === body.id) continue;
          this._vB.subVectors(n.pos, body.position);
          const dist = this._vB.length();
          const minR = body.radius + n.radius + 0.022;
          if (dist > 1e-4 && dist < minR) {
            this._vB.divideScalar(dist);
            n.pos.addScaledVector(this._vB, minR - dist);
          }
        }
      }

      // Exact Capsule-vs-Capsule Inter-Vine & Self-Vine Non-Intersection Pass!
      if (iter >= 1) {
        this.rebuildSpatialHash();
        this.resolveInterVineCapsuleCollisions(false);
      }
    }
    // Final 4 polish passes of exact capsule separation so zero residual penetration remains even in dense clusters
    for (let p = 0; p < 4; p++) {
      this.rebuildSpatialHash();
      this.resolveInterVineCapsuleCollisions(false);
    }

    // D. Update Forward Tangents, Strain Visualization & Stress-Induced Breaking
    for (let i = 0; i < this.nodes.length; i++) {
      const n = this.nodes[i];
      if (n.parentIdx < 0) continue;
      const p = this.nodes[n.parentIdx];
      this._vA.subVectors(n.pos, p.pos);
      const len = this._vA.length() || 1e-4;
      n.forward.copy(this._vA).divideScalar(len);

      const rest = Math.max(0.03, n.restLen);
      const rawStrain = Math.max(0, (len - rest) / rest);
      n.strain = THREE.MathUtils.lerp(n.strain, rawStrain, 0.35);

      if (!n.severed && n.age > 0.4) {
        const spec = getVineSpeciesSpec(n.speciesId);
        if (rawStrain > spec.breakStrainThreshold * this.params.breakThresholdScale * 1.25) {
          if (this.userGrabbedNodeIdx === i) this.userGrabbedNodeIdx = -1;
          this.severSubtreeAt(i, true);
        }
      }
    }
  }

  /**
   * Resolves ALL 3D Capsule-vs-Capsule Overlaps across Non-Adjacent Vine Segments!
   * Guarantees zero stem-stem and self-stem intersections.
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
                // Skip segments that share a vertex (parent-child or sibling junction!)
                if (
                  b0Idx >= 0 &&
                  a0Idx !== j &&
                  a0Idx !== b0Idx &&
                  i !== b0Idx
                ) {
                  const b0 = this.nodes[b0Idx];
                  const maxRadSum =
                    Math.max(a0.radius, a1.radius) + Math.max(b0.radius, b1.radius) + 0.01;

                  // Fast AABB reject before exact segment-segment closest points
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
                    const minSep = radA + radB + 0.006;

                    if (res.distSq < minSep * minSep) {
                      const d = Math.sqrt(res.distSq);
                      if (d > 1e-5) {
                        this._sep.subVectors(this._cA, this._cB).divideScalar(d);
                      } else {
                        // Deterministic perpendicular fallback when segments are exactly collinear/crossing
                        this._sep.crossVectors(a1.forward, b1.forward);
                        if (this._sep.lengthSq() < 1e-5) this._sep.set(0, 1, 0);
                        else this._sep.normalize();
                      }

                      const overlap = minSep - d;

                      // Exact XPBD Capsule-vs-Capsule Lagrange Multiplier Denominator:
                      // Mature surface-anchored stems have weight 0 so they NEVER drift on walls/floors;
                      // younger/growing/reaching stems route 100% cleanly around them!
                      const nodeWeight = (nd: VineNode, idx: number, otherAge: number): number => {
                        if (nd.isRoot || nd.hunterState === 'LATCHED') return 0;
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

                      // Fallback if two mature wall/column stems thickened into contact via Pipe Model:
                      // Younger (or higher-ID tie-broken) stem yields cleanly while older stem stays 0-drift!
                      if (wA0 + wA1 + wB0 + wB1 < 1e-5) {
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

                      const oma = 1.0 - res.s;
                      const omb = 1.0 - res.t;
                      const denom =
                        oma * oma * wA0 +
                        res.s * res.s * wA1 +
                        omb * omb * wB0 +
                        res.t * res.t * wB1;

                      if (denom > 1e-6) {
                        const lambda = (overlap * 1.03) / denom;
                        if (wA0 > 0) a0.pos.addScaledVector(this._sep, lambda * oma * wA0);
                        if (wA1 > 0) a1.pos.addScaledVector(this._sep, lambda * res.s * wA1);
                        if (wB0 > 0) b0.pos.addScaledVector(this._sep, -lambda * omb * wB0);
                        if (wB1 > 0) b1.pos.addScaledVector(this._sep, -lambda * res.t * wB1);
                      }

                      // Keep floor clearance intact after separation
                      if (a0.pos.y < a0.radius + 0.01) a0.pos.y = a0.radius + 0.01;
                      if (a1.pos.y < a1.radius + 0.01) a1.pos.y = a1.radius + 0.01;
                      if (b0.pos.y < b0.radius + 0.01) b0.pos.y = b0.radius + 0.01;
                      if (b1.pos.y < b1.radius + 0.01) b1.pos.y = b1.radius + 0.01;

                      // Plastic rest-pose adaptation (Hädrich et al. 2017):
                      // Adapt restPos & holdfastPos out of neighbor capsules for all non-lunging stems
                      // so shape-matching NEVER pulls stems back into intersection!
                      const adaptNodeRest = (nd: VineNode, w: number) => {
                        if (w <= 0 || nd.isRoot || nd.severed) return;
                        if (nd.hunterState === 'PURSUING' || nd.hunterState === 'LATCHED') return;
                        nd.restPos.copy(nd.pos);
                        if (nd.hasSurfaceHoldfast) nd.holdfastPos.copy(nd.pos);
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
  // 4. PIPE-MODEL SECONDARY CAMBIAL THICKENING & DECOMPOSED CUTTING CLEANUP
  // ===========================================================================

  private recomputePipeModelRadii(): void {
    for (let i = this.nodes.length - 1; i >= 0; i--) {
      const n = this.nodes[i];
      const spec = getVineSpeciesSpec(n.speciesId);
      if (n.children.length === 0) {
        n.radius = spec.tipRadius * (0.65 + 0.35 * (n.restLen / n.targetSegLen));
      } else {
        let sumPow = 0;
        for (let c = 0; c < n.children.length; c++) {
          const ch = this.nodes[n.children[c]];
          if (ch) sumPow += Math.pow(ch.radius, spec.pipeExponent);
        }
        const piped = Math.pow(sumPow, 1.0 / spec.pipeExponent) * 1.032;
        n.radius = Math.min(spec.maxRadius, Math.max(spec.tipRadius, piped));
      }
    }
  }

  private compactDecomposedSeveredNodes(): void {
    let hasExpired = false;
    for (let i = 0; i < this.nodes.length; i++) {
      if (this.nodes[i].severed && this.nodes[i].severTimer <= 0) {
        hasExpired = true;
        break;
      }
    }
    if (!hasExpired) return;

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
      if (n.parentIdx >= 0) n.parentIdx = remap[n.parentIdx];
      const newChildren: number[] = [];
      for (const c of n.children) {
        if (remap[c] >= 0) newChildren.push(remap[c]);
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

    const wind = this.params.windStrength;

    for (let i = 0; i < this.organs.length; i++) {
      const o = this.organs[i];
      if (o.nodeIdx < 0 || o.nodeIdx >= this.nodes.length) continue;
      const n = this.nodes[o.nodeIdx];
      const spec = getVineSpeciesSpec(n.speciesId);

      const flutter = Math.sin(elapsed * 3.1 + o.phase + n.pos.x * 1.4) * 0.09 * wind;

      if (o.kind === 'WISTERIA_RACEME') {
        if (cRaceme >= 900) continue;
        const swayX = Math.sin(elapsed * 1.8 + o.phase) * 0.11 * wind;
        const swayZ = Math.cos(elapsed * 1.4 + o.phase * 1.3) * 0.09 * wind;
        this._quat.setFromEuler(new THREE.Euler(swayX, o.azimuth, swayZ));
        this._scale.setScalar(o.scale);
        this._mat4.compose(n.pos, this._quat, this._scale);
        this.racemeMesh.setMatrixAt(cRaceme++, this._mat4);
        continue;
      }

      if (o.kind === 'LANTERN_POD') {
        if (cLantern >= 800) continue;
        const sway = Math.sin(elapsed * 2.1 + o.phase) * 0.1 * wind;
        this._quat.setFromEuler(new THREE.Euler(sway, o.azimuth, -sway * 0.7));
        const pulseScale = o.scale * (1.0 + n.sapPulse * 0.22);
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

      if (o.kind === 'IVY_LEAF' || o.kind === 'LUX_LEAF' || o.kind === 'WISTERIA_LEAF') {
        if (n.hasSurfaceHoldfast) {
          radialDir.lerp(n.surfaceNormal, 0.48).normalize();
        }
        const attachPos = this._vC.copy(n.pos).addScaledVector(radialDir, n.radius * 0.92);
        this._quat.setFromUnitVectors(this._forwardZ, radialDir);
        this._quat2.setFromAxisAngle(this._u1, flutter - o.tilt * 0.35);
        this._quat.multiply(this._quat2);
        this._scale.setScalar(o.scale);
        this._mat4.compose(attachPos, this._quat, this._scale);

        this._colA.setHex(o.nodeIdx % 2 === 0 ? spec.leafPrimaryHex : spec.leafSecondaryHex);

        if (o.kind === 'LUX_LEAF') {
          if (cLux < 1600) {
            this.luxLeafMesh.setMatrixAt(cLux, this._mat4);
            this.luxLeafMesh.setColorAt(cLux, this._colA);
            cLux++;
          }
        } else if (o.kind === 'WISTERIA_LEAF') {
          if (cWisLeaf < MAX_ORGANS_PER_BATCH) {
            this.wisteriaLeafMesh.setMatrixAt(cWisLeaf, this._mat4);
            this.wisteriaLeafMesh.setColorAt(cWisLeaf, this._colA);
            cWisLeaf++;
          }
        } else if (cIvy < MAX_ORGANS_PER_BATCH) {
          this.ivyLeafMesh.setMatrixAt(cIvy, this._mat4);
          this.ivyLeafMesh.setColorAt(cIvy, this._colA);
          cIvy++;
        }
      } else if (o.kind === 'PASSION_FLOWER') {
        if (cPassFlower >= 800) continue;
        const faceDir = radialDir.clone().lerp(this._sunDir, 0.45).normalize();
        const attachPos = this._vC.copy(n.pos).addScaledVector(faceDir, n.radius + 0.015);
        this._quat.setFromUnitVectors(this._up, faceDir);
        this._scale.setScalar(o.scale);
        this._mat4.compose(attachPos, this._quat, this._scale);
        this.passionFlowerMesh.setMatrixAt(cPassFlower++, this._mat4);
      } else if (o.kind === 'THORN_SPINE') {
        if (cThorn >= 2200) continue;
        const attachPos = this._vC.copy(n.pos).addScaledVector(radialDir, n.radius * 0.9);
        this._quat.setFromUnitVectors(this._up, radialDir);
        this._scale.setScalar(o.scale);
        this._mat4.compose(attachPos, this._quat, this._scale);
        this.thornSpineMesh.setMatrixAt(cThorn++, this._mat4);
      }
    }

    let cClaw = 0;
    for (let i = 0; i < this.nodes.length && cClaw < 256; i++) {
      const n = this.nodes[i];
      if (n.severed || n.isRoot || n.children.length > 0 || n.speciesId !== 'PREDATORY_SNARE') {
        continue;
      }
      this._quat.setFromUnitVectors(this._forwardZ, n.forward);
      const jawFlare =
        n.hunterState === 'PURSUING'
          ? 1.38
          : n.hunterState === 'LATCHED'
            ? 0.88
            : 1.05;
      this._scale.set(jawFlare, jawFlare, 1.15);
      this._mat4.compose(n.pos, this._quat, this._scale);
      this.clawHeadMesh.setMatrixAt(cClaw++, this._mat4);
    }

    let cSpring = 0;
    for (let s = 0; s < this.tendrilSprings.length && cSpring < 600; s++) {
      const sp = this.tendrilSprings[s];
      if (!sp.active || sp.fromNodeIdx < 0 || sp.fromNodeIdx >= this.nodes.length) continue;
      const fromNode = this.nodes[sp.fromNodeIdx];
      if (fromNode.severed) continue;

      let endPt = sp.staticAnchorPos;
      if (sp.toBodyId) {
        const body = this.findMovingBody(sp.toBodyId);
        if (!body) continue;
        endPt = this._vA
          .copy(sp.localBodyOffset)
          .applyQuaternion(body.quaternion)
          .add(body.position);
      }

      const span = this._vB.subVectors(endPt, fromNode.pos);
      const len = span.length();
      if (len < 0.03 || len > 2.4) continue;

      this._quat.setFromUnitVectors(this._forwardZ, span.divideScalar(len));
      const radialScale = THREE.MathUtils.clamp(1.25 - len * 0.35, 0.55, 1.35);
      this._scale.set(radialScale, radialScale, len);
      this._mat4.compose(fromNode.pos, this._quat, this._scale);
      this.perversionSpringMesh.setMatrixAt(cSpring++, this._mat4);
    }

    const syncInst = (im: THREE.InstancedMesh, count: number, hasColors = false) => {
      im.count = count;
      im.instanceMatrix.needsUpdate = true;
      if (hasColors && im.instanceColor) im.instanceColor.needsUpdate = true;
    };

    syncInst(this.ivyLeafMesh, cIvy, true);
    syncInst(this.luxLeafMesh, cLux, true);
    syncInst(this.wisteriaLeafMesh, cWisLeaf, true);
    syncInst(this.racemeMesh, cRaceme);
    syncInst(this.passionFlowerMesh, cPassFlower);
    syncInst(this.lanternPodMesh, cLantern);
    syncInst(this.rootletPadMesh, cRootlet);
    syncInst(this.thornSpineMesh, cThorn);
    syncInst(this.clawHeadMesh, cClaw);
    syncInst(this.perversionSpringMesh, cSpring);
  }

  private buildOrthonormalBasis(
    n: THREE.Vector3,
    u1: THREE.Vector3,
    u2: THREE.Vector3
  ): void {
    if (Math.abs(n.y) < 0.92) {
      u1.set(-n.z, 0, n.x).normalize();
    } else {
      u1.set(1, 0, 0);
    }
    u2.crossVectors(n, u1).normalize();
  }
}
