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
  /** Optional moving body that a root or latched node rides on */
  attachedBodyId: string | null;
  attachedLocalPos: THREE.Vector3;

  /** Static surface holdfast adhesion */
  hasSurfaceHoldfast: boolean;
  holdfastPos: THREE.Vector3;

  /** Intelligent Prehensile Hunter state (stored on apical tip nodes) */
  hunterState: HunterState;
  targetBodyId: string | null;
  hunterCooldown: number;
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
  breakThresholdScale: number; // 0.35..2.0
}

const MAX_STEM_VERTS = 48000;
const MAX_STEM_INDICES = 240000;
const RADIAL_SIDES = 7; // 8 ring vertices per cross-section for seamless bark UV wrap
const RING_VERTS = RADIAL_SIDES + 1;
const MAX_ORGANS_PER_BATCH = 3500;
const GOLDEN_ANGLE = 2.39996323;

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

  // Reusable scratch math objects (zero GC churn inside 60Hz loop!)
  private readonly _sunDir = new THREE.Vector3(0.4, 0.8, 0.4);
  private readonly _vA = new THREE.Vector3();
  private readonly _vB = new THREE.Vector3();
  private readonly _vC = new THREE.Vector3();
  private readonly _vD = new THREE.Vector3();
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
    // 1. Dynamic Continuous Swept Tubular Stem Geometry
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

    // 2. Instanced Botanical Organ Batches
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
    if (this.nodes.length >= 6500) return -1;

    const spec = getVineSpeciesSpec(speciesId);
    const plantId = this.nextPlantId++;
    this.plantNodeCounts.set(plantId, 1);

    const rootPos = worldPos.clone().addScaledVector(surfaceNormal, 0.015);
    const heading = initialHeading
      ? initialHeading.clone().normalize()
      : surfaceNormal.y > 0.7
        ? new THREE.Vector3((Math.random() - 0.5) * 0.35, 0.94, (Math.random() - 0.5) * 0.35).normalize()
        : new THREE.Vector3(surfaceNormal.x * 0.35, 0.88, surfaceNormal.z * 0.35).normalize();

    const localAttach = new THREE.Vector3();
    if (attachedBody) {
      localAttach
        .copy(rootPos)
        .sub(attachedBody.position)
        .applyQuaternion(this._quat.copy(attachedBody.quaternion).invert());
    }

    const chirality = Math.random() < 0.5 ? 1 : -1;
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
      forward: heading.clone(),
      surfaceNormal: surfaceNormal.clone(),
      restLen: spec.segmentLength,
      targetSegLen: spec.segmentLength,
      radius: spec.tipRadius * 2.1,
      age: 1.5,
      lignification: 0.65,
      strain: 0,
      sapPulse: 0.6,
      isRoot: true,
      attachedBodyId: attachedBody ? attachedBody.id : null,
      attachedLocalPos: localAttach,
      hasSurfaceHoldfast: !attachedBody,
      holdfastPos: rootPos.clone(),
      hunterState: 'NONE',
      targetBodyId: null,
      hunterCooldown: 0,
      circumnutationPhase: Math.random() * Math.PI * 2,
      chirality,
      severed: false,
      severTimer: 0,
    });

    // Spawn initial apical meristem shoot from the root crown!
    let tipIdx = this.spawnChildApex(rootIdx, heading, spec, 0.04);

    // Optional instant pre-growth (used for rich startup showcase & hunter vines!)
    for (let g = 0; g < pregrowNodes && tipIdx >= 0; g++) {
      const tip = this.nodes[tipIdx];
      tip.restLen = tip.targetSegLen;
      tip.pos.copy(this.nodes[tip.parentIdx].pos).addScaledVector(tip.forward, tip.targetSegLen);
      tip.prevPos.copy(tip.pos);
      tip.age = (pregrowNodes - g) * 0.35;
      tip.lignification = THREE.MathUtils.clamp(tip.age * 0.09, 0, 0.92);
      const nextDir = this.computeBiologicalGrowthDirection(tip, spec, g * 0.18);
      tipIdx = this.spawnChildApex(tipIdx, nextDir, spec, g === pregrowNodes - 1 ? 0.05 : spec.segmentLength);
    }

    this.recomputePipeModelRadii();
    return plantId;
  }

  /**
   * Checks whether any living node of any vine is within `radius` of a surface point
   * (used by Auto-Seed when painting Bio-Auxin Glitter on an uncolonized object!)
   */
  public hasLivingVineNear(pos: THREE.Vector3, radius = 2.65): boolean {
    const rSq = radius * radius;
    for (let i = 0; i < this.nodes.length; i++) {
      const n = this.nodes[i];
      if (n.severed) continue;
      if (n.pos.distanceToSquared(pos) <= rSq) return true;
    }
    return false;
  }

  /**
   * Finds closest vine node to a 3D ray (for interactive Mouse Grab & Pull or Prune Blade!)
   */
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

  /**
   * Severs a branch at `nodeIdx` (via Prune/Slash tool or Tensile Stress Overload!)
   */
  public severSubtreeAt(nodeIdx: number, emitSnapCallback = true): void {
    if (nodeIdx <= 0 || nodeIdx >= this.nodes.length) return;
    const target = this.nodes[nodeIdx];
    if (target.isRoot || target.severed) return;

    // Detach from parent's children list
    if (target.parentIdx >= 0) {
      const p = this.nodes[target.parentIdx];
      const cPos = p.children.indexOf(nodeIdx);
      if (cPos >= 0) p.children.splice(cPos, 1);
      // Parent can re-sprout a new meristem later if healthy!
      if (p.children.length === 0 && getVineSpeciesSpec(p.speciesId).canReachMovingObjects) {
        p.hunterState = 'COOLDOWN';
        p.hunterCooldown = 1.6;
      }
    }
    target.parentIdx = -1;

    // BFS mark entire distal branch severed so it releases holdfasts/prey & falls under gravity!
    const queue = [nodeIdx];
    while (queue.length > 0) {
      const curIdx = queue.pop()!;
      const n = this.nodes[curIdx];
      n.severed = true;
      n.severTimer = 5.5;
      n.hasSurfaceHoldfast = false;
      n.attachedBodyId = null;
      n.hunterState = 'NONE';
      n.targetBodyId = null;
      for (const ch of n.children) queue.push(ch);
    }

    if (emitSnapCallback && this.onVineSnapped) {
      this.onVineSnapped(target.pos.clone());
    }
  }

  /**
   * Prunes any vine segment intersected by a 3D slash segment `[p0, p1]`
   */
  public slashVinesNearPoint(worldPt: THREE.Vector3, cutRadius = 0.24): number {
    const rSq = cutRadius * cutRadius;
    let cutCount = 0;
    for (let i = 0; i < this.nodes.length; i++) {
      const n = this.nodes[i];
      if (n.isRoot || n.severed) continue;
      if (n.pos.distanceToSquared(worldPt) <= rSq) {
        this.severSubtreeAt(i, true);
        cutCount++;
      }
    }
    return cutCount;
  }

  /**
   * Main 60Hz Step: Biological Growth + Intelligent Hunting/Grasping + XPBD Physics + Mesh Synthesis
   */
  public update(dt: number, elapsed: number): void {
    const clampedDt = Math.min(dt, 0.033);
    this.updateSunVector();

    // Reset per-frame vine grab counters on moving bodies
    for (let i = 0; i < this.arena.movingBodies.length; i++) {
      this.arena.movingBodies[i].grabbedByVineCount = 0;
    }

    // 1. Biological Apical Growth, Space Colonization & Organ Maturation
    if (this.params.growthEnabled && this.params.growthSpeed > 0.01) {
      this.stepBiologicalGrowth(clampedDt, elapsed);
    }
    this.stepOrganGrowthAndAging(clampedDt);

    // 2. Intelligent Prehensile Sensing, Predictive Reaching, Contact Coiling & Force Coupling!
    this.stepIntelligentHuntingAndGrasping(clampedDt, elapsed);

    // 3. Real-Time Verlet + XPBD Rod Constraints, Surface Adaptation, Wind & Stress Breaking
    this.stepPhysicsAndConstraints(clampedDt, elapsed);

    // 4. Periodic Pipe-Model Secondary Cambial Thickening & Garbage Collection of Composted Cuttings
    this.pipeTickAccum += clampedDt;
    if (this.pipeTickAccum >= 0.22) {
      this.pipeTickAccum = 0;
      this.compactDecomposedSeveredNodes();
      this.recomputePipeModelRadii();
    }

    // 5. Rebuild Smooth Continuous Tubular Stem Mesh + Instanced Botanical Organs
    this.rebuildStemMesh();
    this.rebuildInstancedOrgans(elapsed);
  }

  private updateSunVector(): void {
    const az = THREE.MathUtils.degToRad(this.params.sunAzimuthDeg);
    const el = THREE.MathUtils.degToRad(this.params.sunElevationDeg);
    this._sunDir.set(
      Math.cos(el) * Math.sin(az),
      Math.sin(el),
      Math.cos(el) * Math.cos(az)
    ).normalize();
  }

  private findMovingBody(id: string | null): MovingTargetBody | null {
    if (!id) return null;
    for (let i = 0; i < this.arena.movingBodies.length; i++) {
      if (this.arena.movingBodies[i].id === id) return this.arena.movingBodies[i];
    }
    return null;
  }

  // ===========================================================================
  // 1. DEVELOPMENTAL GROWTH & GLITTER SPACE COLONIZATION (Hädrich et al. 2017)
  // ===========================================================================

  private stepBiologicalGrowth(dt: number, elapsed: number): void {
    const currentLen = this.nodes.length;
    if (currentLen >= 6800) return;

    for (let i = 0; i < currentLen; i++) {
      const n = this.nodes[i];
      if (n.severed || n.isRoot) continue;
      // Only active childless apices elongate (unless currently latched onto a moving object!)
      if (n.children.length > 0 || n.hunterState === 'LATCHED') continue;

      const spec = getVineSpeciesSpec(n.speciesId);
      const plantCount = this.plantNodeCounts.get(n.plantId) ?? 0;

      // Query Bio-Auxin Glitter Field — rich painted glitter wakes up even mature plants!
      const field = this.glitter.queryFieldAt(n.pos, n.forward, 2.75);
      const maxAllowed =
        field.nearbyAttractors > 0 ? spec.maxNodesPerPlant + 160 : spec.maxNodesPerPlant;
      if (plantCount >= maxAllowed) continue;

      // Predatory Snare stops passive lengthening around ~22 internodes unless chasing painted glitter
      if (
        n.speciesId === 'PREDATORY_SNARE' &&
        n.depth >= 22 &&
        field.nearbyAttractors === 0
      ) {
        continue;
      }

      const nutrientBoost = field.nearbyAttractors > 0 ? 1.75 : 1.0;
      const dLen = spec.growthRate * this.params.growthSpeed * nutrientBoost * dt;
      n.restLen = Math.min(n.targetSegLen, n.restLen + dLen);

      // Consume any Bio-Auxin Glitter attractors reached by the growing apex!
      const eaten = this.glitter.consumeAttractorsNear(n.pos, 0.25);
      if (eaten > 0) {
        n.sapPulse = 1.0;
        // Propagate luminous auxin sap pulse basipetally toward root!
        let cur = n.parentIdx;
        let fade = 0.92;
        while (cur >= 0 && fade > 0.15) {
          this.nodes[cur].sapPulse = Math.max(this.nodes[cur].sapPulse, fade);
          cur = this.nodes[cur].parentIdx;
          fade *= 0.88;
        }
      }

      // Once this internode reaches full length, spawn next apical shoot (+ optional axillary branch!)
      if (n.restLen >= n.targetSegLen - 1e-4 && this.nodes.length < 6800) {
        const nextDir = this.computeBiologicalGrowthDirection(n, spec, elapsed);
        this.spawnChildApex(i, nextDir, spec, 0.02);

        // Lateral axillary branching (enhanced when painted glitter attractors surround the stem!)
        const branchChance =
          spec.branchProbability * (field.nearbyAttractors > 4 ? 1.85 : 1.0);
        if (
          n.depth > 3 &&
          n.depth % 3 === 0 &&
          Math.random() < branchChance &&
          this.nodes.length < 6790
        ) {
          this.buildOrthonormalBasis(nextDir, this._u1, this._u2);
          const latAngle = (n.id * GOLDEN_ANGLE) % (Math.PI * 2);
          const latDir = nextDir
            .clone()
            .multiplyScalar(0.68)
            .addScaledVector(this._u1, Math.cos(latAngle) * 0.65)
            .addScaledVector(this._u2, Math.sin(latAngle) * 0.65)
            .normalize();
          const sdf = this.arena.queryClosestSupport(n.pos);
          if (sdf.distance < 0.28) {
            // Project lateral branch along support surface so ivy fans across walls!
            const dotN = latDir.dot(sdf.normal);
            if (dotN < 0) latDir.addScaledVector(sdf.normal, -dotN * 1.15).normalize();
          }
          this.spawnChildApex(i, latDir, spec, 0.02);
        }
      }
    }
  }

  private computeBiologicalGrowthDirection(
    node: VineNode,
    spec: VineSpeciesSpec,
    elapsed: number
  ): THREE.Vector3 {
    const dir = new THREE.Vector3();

    // 1. Apical forward persistence
    dir.addScaledVector(node.forward, spec.forwardWeight);

    // 2. Bio-Auxin Glitter Space Colonization & Repulsor Shield Avoidance!
    const field = this.glitter.queryFieldAt(node.pos, node.forward, 2.85);
    if (field.attractStrength > 0.001) {
      dir.addScaledVector(field.attractDir, spec.attractorWeight * (0.8 + field.attractStrength));
    }
    if (field.repulseStrength > 0.001) {
      dir.addScaledVector(field.repulseDir, -3.4 * field.repulseStrength);
    }

    // 3. Surface Adaptation & Helical Stem Twining (Darwin 1875 / Hädrich et al. 2017)
    const sdf = this.arena.queryClosestSupport(node.pos);
    if (sdf.distance < 0.55) {
      // Pull gently toward support until touching, then glide tangentially along surface!
      if (sdf.distance > 0.05) {
        dir.addScaledVector(sdf.normal, -spec.surfaceAdaptWeight * 0.75);
      } else {
        const intoSurf = dir.dot(sdf.normal);
        if (intoSurf < 0) dir.addScaledVector(sdf.normal, -intoSurf * 1.1);
      }

      // Helical twining around columns, arches & pergola bars!
      if (sdf.isTwinePole && Math.abs(spec.helicalTwineStrength) > 0.05) {
        const tangent = this._vA.crossVectors(sdf.poleAxis, sdf.normal).normalize();
        dir.addScaledVector(tangent, spec.helicalTwineStrength * node.chirality);
        dir.addScaledVector(sdf.poleAxis, 0.45);
      }
    }

    // 4. Phototropism & Gravitropism
    dir.addScaledVector(
      this._sunDir,
      spec.phototropismWeight * this.params.phototropismScale
    );
    dir.y -= spec.gravitropismWeight; // negative gravitropismWeight => grows upward (+Y)!

    // 5. Darwinian Circumnutation (elliptical exploratory sweep when unattached)
    this.buildOrthonormalBasis(node.forward, this._u1, this._u2);
    const nutAmp =
      sdf.distance < 0.14 ? spec.circumnutationAmp * 0.25 : spec.circumnutationAmp;
    const ph = elapsed * spec.circumnutationFreq + node.circumnutationPhase + node.depth * 0.42;
    dir.addScaledVector(this._u1, Math.cos(ph) * nutAmp);
    dir.addScaledVector(this._u2, Math.sin(ph) * nutAmp * 0.68);

    if (dir.lengthSq() < 1e-6) dir.set(0, 1, 0);
    return dir.normalize();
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

    const childPos = parent.pos.clone().addScaledVector(dir, initialLen);
    const sdf = this.arena.queryClosestSupport(childPos);
    if (sdf.distance < 0.025) {
      childPos.copy(sdf.closestPoint).addScaledVector(sdf.normal, 0.028);
    }

    const canHoldfast =
      sdf.distance < 0.12 &&
      sdf.colliderId !== 'floor_slab' &&
      Math.random() < spec.adhesionStrength;

    const newIdx = this.nodes.length;
    parent.children.push(newIdx);
    this.plantNodeCounts.set(parent.plantId, (this.plantNodeCounts.get(parent.plantId) ?? 1) + 1);

    this.nodes.push({
      id: this.nextNodeId++,
      plantId: parent.plantId,
      speciesId: parent.speciesId,
      parentIdx,
      children: [],
      depth: parent.depth + 1,
      pos: childPos.clone(),
      prevPos: childPos.clone(),
      forward: dir.clone(),
      surfaceNormal: sdf.normal.clone(),
      restLen: initialLen,
      targetSegLen: spec.segmentLength * (0.9 + Math.random() * 0.2),
      radius: spec.tipRadius,
      age: 0,
      lignification: 0,
      strain: 0,
      sapPulse: parent.sapPulse * 0.9,
      isRoot: false,
      attachedBodyId: null,
      attachedLocalPos: new THREE.Vector3(),
      hasSurfaceHoldfast: canHoldfast,
      holdfastPos: childPos.clone(),
      hunterState: spec.canReachMovingObjects ? 'EXPLORING' : 'NONE',
      targetBodyId: null,
      hunterCooldown: 0,
      circumnutationPhase: parent.circumnutationPhase,
      chirality: parent.chirality,
      severed: false,
      severTimer: 0,
    });

    // SpawnPhyllotactic Botanical Organs on `parent` internode now that it matured!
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

    // 1. Foliage Leaves (Golden-angle phyllotaxis)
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
        tilt: 0.45 + Math.random() * 0.35,
        scale: 0.05,
        targetScale: 0.82 + Math.random() * 0.52,
        phase: Math.random() * Math.PI * 2,
      });
    }

    // 2. Adventitious Aerial Rootlet Holdfast Pads on Stone/Wood Supports!
    if (spec.spawnsRootletPads && nearSupport && node.depth % 2 === 0) {
      this.organs.push({
        kind: 'ROOTLET_PAD',
        nodeIdx,
        azimuth: 0,
        tilt: 0,
        scale: 0.1,
        targetScale: 0.9 + Math.random() * 0.35,
        phase: 0,
      });
    }

    // 3. Pendulous Wisteria Blossom Racemes (drape dramatically from elevated/horizontal spans!)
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
        targetScale: 0.95 + Math.random() * 0.45,
        phase: Math.random() * Math.PI * 2,
      });
    }

    // 4. Passiflora Corona Flowers & Bioluminescent Spore-Lantern Pods
    if (spec.id === 'PASSIFLORA_TENDRIL' && node.depth > 6 && node.depth % 7 === 0) {
      this.organs.push({
        kind: 'PASSION_FLOWER',
        nodeIdx,
        azimuth: az + 1.1,
        tilt: 0.35,
        scale: 0.05,
        targetScale: 1.0 + Math.random() * 0.28,
        phase: Math.random() * Math.PI * 2,
      });
    } else if (spec.id === 'LUX_MYCELIAL' && node.depth > 4 && node.depth % 5 === 0) {
      this.organs.push({
        kind: 'LANTERN_POD',
        nodeIdx,
        azimuth: az,
        tilt: 0,
        scale: 0.05,
        targetScale: 0.92 + Math.random() * 0.35,
        phase: Math.random() * Math.PI * 2,
      });
    }

    // 5. Curved Rattan Cat's-Claw Thorns along Predatory Snare Stems!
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

    // 6. Static Support Perversion Tendril Springs (Passiflora / Snare / Lux latching onto bars!)
    if (spec.spawnsCoilingTendrils && nearSupport && node.depth > 3 && node.depth % 4 === 0) {
      const sdf = this.arena.queryClosestSupport(node.pos);
      if (sdf.distance < 0.35 && this.tendrilSprings.length < 580) {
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
      n.lignification = THREE.MathUtils.clamp(n.age * 0.045, 0, 0.95);
      n.sapPulse = Math.max(0, n.sapPulse - dt * 0.65);
      if (n.severed) {
        n.severTimer -= dt;
      }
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
    if (intel <= 0.02) return;

    for (let i = 0; i < this.nodes.length; i++) {
      const tip = this.nodes[i];
      if (tip.severed || tip.isRoot || tip.children.length > 0) continue;

      const spec = getVineSpeciesSpec(tip.speciesId);
      if (!spec.canReachMovingObjects || tip.depth < 6) continue;

      if (tip.hunterState === 'COOLDOWN') {
        tip.hunterCooldown -= dt;
        if (tip.hunterCooldown <= 0) {
          tip.hunterState = 'EXPLORING';
          tip.targetBodyId = null;
        }
        continue;
      }

      // --- STATE: ALREADY LATCHED & COILING ON A MOVING OBJECT! ---
      if (tip.hunterState === 'LATCHED' && tip.targetBodyId) {
        const body = this.findMovingBody(tip.targetBodyId);
        if (!body) {
          this.releaseLatchedVine(i, 0.6);
          continue;
        }
        body.grabbedByVineCount++;

        // Compute world attachment point on the spinning/moving rigid body!
        const worldAttach = this._vA
          .copy(tip.attachedLocalPos)
          .applyQuaternion(body.quaternion)
          .add(body.position);

        // Pin tip to the moving object's surface!
        tip.pos.copy(worldAttach);

        // Walk 7 nodes back up the vine to apply Goriely-Gerbode Perversion Contraction & Newtonian Pull!
        let anchorIdx = i;
        let chainRestLen = 0;
        for (let step = 0; step < 9; step++) {
          const cur = this.nodes[anchorIdx];
          // Release intermediate static wall holdfasts on the distal whip so it acts as a free elastic tether!
          if (step < 6) cur.hasSurfaceHoldfast = false;
          // Contract rest length toward spec.coilContractionRatio (helical perversion spring winch!)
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
          const forceMag = Math.min(
            spec.pullForceNewtons * intel * (0.45 + stretch * 2.4),
            260
          );
          // Apply real Newtonian tension impulse to slow down, deflect, or hoist the moving object!
          body.velocity.addScaledVector(pullVec, (forceMag / body.mass) * dt);
          // Damping torque from helical vine wrap
          body.velocity.multiplyScalar(Math.max(0.92, 1.0 - 0.55 * dt));
        }

        // Check if extreme pull (e.g. heavy fast pendulum or user yanking object!) snaps the vine!
        const strainRatio = (actualDist - chainRestLen) / Math.max(0.25, chainRestLen);
        if (strainRatio > spec.breakStrainThreshold * this.params.breakThresholdScale) {
          // Snap 2 nodes above tip or peel loose with recoil!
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

      // --- STATE: EXPLORING OR PURSUING MOVING OBJECTS! ---
      const rootNode = this.getRootNode(i);
      const maxReachFromRoot = Math.min(
        tip.depth * spec.segmentLength * 1.06,
        spec.reachSenseRadius * intel
      );

      let bestBody: MovingTargetBody | null = null;
      let bestScore = Infinity;
      const bestIntercept = this._vC;

      for (let bIdx = 0; bIdx < this.arena.movingBodies.length; bIdx++) {
        const body = this.arena.movingBodies[bIdx];
        const distFromRoot = rootNode.pos.distanceTo(body.position) - body.radius;
        if (distFromRoot > maxReachFromRoot * 1.18) continue;

        const distFromTip = tip.pos.distanceTo(body.position);
        if (distFromTip > spec.reachSenseRadius * intel) continue;

        // Predictive Lead-Pursuit Time-to-Intercept!
        const leadTime = THREE.MathUtils.clamp(
          distFromTip / Math.max(2.5, spec.strikeSpeed * intel),
          0.03,
          0.42
        );
        const predX = body.position.x + body.velocity.x * leadTime;
        const predY = Math.max(body.radius, body.position.y + body.velocity.y * leadTime);
        const predZ = body.position.z + body.velocity.z * leadTime;

        // Intelligent vines preferentially target MOVING objects (mechanosensory excitation)!
        const speedBonus = 1.0 / (1.0 + body.velocity.length() * 0.65);
        const crowdPenalty = 1.0 + body.grabbedByVineCount * 0.45;
        const score = distFromTip * speedBonus * crowdPenalty;

        if (score < bestScore) {
          bestScore = score;
          bestBody = body;
          bestIntercept.set(predX, predY, predZ);
        }
      }

      if (!bestBody) {
        tip.hunterState = 'EXPLORING';
        tip.targetBodyId = null;
        // Exploratory circumnutation sway at searching apex!
        this.buildOrthonormalBasis(tip.forward, this._u1, this._u2);
        const sw = elapsed * spec.circumnutationFreq + tip.circumnutationPhase;
        tip.pos.addScaledVector(this._u1, Math.cos(sw) * 0.009 * intel);
        tip.pos.addScaledVector(this._u2, Math.sin(sw) * 0.009 * intel);
        continue;
      }

      // Active Muscular Strike / Reach Toward Moving Target's Predicted Intercept!
      tip.hunterState = 'PURSUING';
      tip.targetBodyId = bestBody.id;

      const toTarget = this._vD.subVectors(bestIntercept, tip.pos);
      const distToIntercept = toTarget.length() || 1e-4;
      toTarget.divideScalar(distToIntercept);

      // Drive muscular velocity along distal 6 internodes for sinuous lifelike whip-reach!
      const lungeStep = spec.strikeSpeed * intel * dt;
      let curIdx = i;
      for (let k = 0; k < 6 && curIdx >= 0; k++) {
        const n = this.nodes[curIdx];
        if (n.isRoot) break;
        if (k < 4) n.hasSurfaceHoldfast = false; // Unpeel distal tip so it can reach into mid-air!
        const weight = Math.pow(0.66, k);
        n.pos.addScaledVector(toTarget, lungeStep * weight);
        n.sapPulse = Math.max(n.sapPulse, 0.45 * weight);
        curIdx = n.parentIdx;
      }
      tip.forward.lerp(toTarget, THREE.MathUtils.clamp(dt * 12, 0, 1)).normalize();

      // Contact Check: Did our reaching apex touch the moving target? -> LATCH & COIL!!
      const liveDistToCenter = tip.pos.distanceTo(bestBody.position);
      if (liveDistToCenter <= bestBody.radius + 0.16) {
        const surfDir = this._vA
          .subVectors(tip.pos, bestBody.position)
          .normalize();
        if (surfDir.lengthSq() < 0.1) surfDir.set(0, 1, 0);
        const worldContact = bestBody.position
          .clone()
          .addScaledVector(surfDir, bestBody.radius * 0.96);

        tip.pos.copy(worldContact);
        tip.hunterState = 'LATCHED';
        tip.attachedBodyId = bestBody.id;
        tip.attachedLocalPos
          .copy(worldContact)
          .sub(bestBody.position)
          .applyQuaternion(this._quat.copy(bestBody.quaternion).invert());
        tip.sapPulse = 1.0;

        // Add visible helical perversion spring coil linking stem to captured body!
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

  private releaseLatchedVine(tipIdx: number, cooldownSec: number): void {
    const tip = this.nodes[tipIdx];
    const oldBodyId = tip.targetBodyId;
    tip.hunterState = 'COOLDOWN';
    tip.hunterCooldown = cooldownSec;
    tip.targetBodyId = null;
    tip.attachedBodyId = null;

    // Remove dynamic tendril spring attached to this tip's capture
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
  // 3. REAL-TIME VERLET + XPBD ROD PHYSICS, WIND, COLLISIONS & BREAKING
  // ===========================================================================

  private stepPhysicsAndConstraints(dt: number, elapsed: number): void {
    const damping = 0.94;
    const gravY = -6.8 * dt * dt;
    const windAmp = this.params.windStrength;

    // A. Verlet Integration + Wind + Gravity
    for (let i = 0; i < this.nodes.length; i++) {
      const n = this.nodes[i];

      // Root pinned to static world or moving crate!
      if (n.isRoot) {
        if (n.attachedBodyId) {
          const b = this.findMovingBody(n.attachedBodyId);
          if (b) {
            n.pos
              .copy(n.attachedLocalPos)
              .applyQuaternion(b.quaternion)
              .add(b.position);
          }
        } else {
          n.pos.copy(n.holdfastPos);
        }
        n.prevPos.copy(n.pos);
        continue;
      }

      if (n.hunterState === 'LATCHED') {
        n.prevPos.copy(n.pos);
        continue;
      }

      const vx = (n.pos.x - n.prevPos.x) * damping;
      const vy = (n.pos.y - n.prevPos.y) * damping;
      const vz = (n.pos.z - n.prevPos.z) * damping;

      n.prevPos.copy(n.pos);

      // Turbulent gust field (stronger on unattached hanging curtains & searching tips!)
      const freeFactor = n.hasSurfaceHoldfast ? 0.08 : 1.0;
      const gustX =
        Math.sin(elapsed * 2.1 + n.pos.y * 1.4 + n.pos.z * 0.7) *
        0.0032 *
        windAmp *
        freeFactor;
      const gustZ =
        Math.cos(elapsed * 1.7 + n.pos.x * 1.2) * 0.0024 * windAmp * freeFactor;

      // Attached/stiff woody stems resist sag; severed cuttings & hanging vines experience full gravity
      const sagScale = n.severed
        ? 1.85
        : n.hasSurfaceHoldfast
          ? 0.02
          : (1.0 - n.lignification * 0.65) * 0.36;

      n.pos.x += vx + gustX;
      n.pos.y += vy + gravY * sagScale;
      n.pos.z += vz + gustZ;
    }

    // B. Interactive User Grab & Pull Constraint
    if (
      this.userGrabbedNodeIdx >= 0 &&
      this.userGrabbedNodeIdx < this.nodes.length &&
      !this.nodes[this.userGrabbedNodeIdx].severed
    ) {
      const gn = this.nodes[this.userGrabbedNodeIdx];
      gn.hasSurfaceHoldfast = false;
      gn.pos.lerp(this.userGrabTarget, 0.65);
    }

    // C. Iterative XPBD Distance + Angular Bending + Holdfast + SDF Collision Solver (5 iterations)
    const iterations = 5;
    for (let iter = 0; iter < iterations; iter++) {
      for (let i = 0; i < this.nodes.length; i++) {
        const n = this.nodes[i];

        // 1. Surface Holdfast Adhesion Spring (peels off if pulled past species adhesion threshold!)
        if (n.hasSurfaceHoldfast && !n.isRoot && !n.severed) {
          const pullDist = n.pos.distanceTo(n.holdfastPos);
          const spec = getVineSpeciesSpec(n.speciesId);
          if (pullDist > 0.24 * (0.4 + spec.adhesionStrength)) {
            n.hasSurfaceHoldfast = false; // Holdfast rootlets ripped loose from stone!
          } else {
            n.pos.lerp(n.holdfastPos, 0.55);
          }
        }

        // 2. Parent-Child Internode Rod Distance Constraint
        if (n.parentIdx >= 0) {
          const p = this.nodes[n.parentIdx];
          this._vA.subVectors(n.pos, p.pos);
          const d = this._vA.length() || 1e-5;
          const rest = Math.max(0.015, n.restLen);
          const err = (d - rest) / d;

          const pPinned = p.isRoot || p.hunterState === 'LATCHED' || n.parentIdx === this.userGrabbedNodeIdx;
          const nPinned = n.isRoot || n.hunterState === 'LATCHED' || i === this.userGrabbedNodeIdx;

          if (!pPinned && !nPinned) {
            const wP = p.hasSurfaceHoldfast ? 0.15 : 0.48;
            const wN = 1.0 - wP;
            p.pos.addScaledVector(this._vA, err * wP);
            n.pos.addScaledVector(this._vA, -err * wN);
          } else if (pPinned && !nPinned) {
            n.pos.addScaledVector(this._vA, -err * 0.95);
          } else if (!pPinned && nPinned) {
            p.pos.addScaledVector(this._vA, err * 0.95);
          }

          // Angular Bending Stiffness (prevents sharp kinks; woody stems stiffer than young tips!)
          if (iter < 2 && p.parentIdx >= 0 && !pPinned && !nPinned && !n.severed) {
            const gp = this.nodes[p.parentIdx];
            const midGoalX = (gp.pos.x + n.pos.x) * 0.5;
            const midGoalY = (gp.pos.y + n.pos.y) * 0.5;
            const midGoalZ = (gp.pos.z + n.pos.z) * 0.5;
            const bendStiff = 0.08 + p.lignification * 0.16;
            p.pos.x += (midGoalX - p.pos.x) * bendStiff;
            p.pos.y += (midGoalY - p.pos.y) * bendStiff;
            p.pos.z += (midGoalZ - p.pos.z) * bendStiff;
          }
        }
      }

      // 3. Static Architecture & Moving Rigid Body SDF Collision Resolution (on final 2 passes)
      if (iter >= 3) {
        for (let i = 0; i < this.nodes.length; i++) {
          const n = this.nodes[i];
          if (n.isRoot || n.hunterState === 'LATCHED') continue;

          // Floor clamp
          const minY = n.radius + 0.008;
          if (n.pos.y < minY) {
            n.pos.y = minY;
          }

          // Static courtyard SDF pushout
          const sdf = this.arena.queryClosestSupport(n.pos);
          const clearance = n.radius + 0.012;
          if (sdf.distance < clearance) {
            n.pos.addScaledVector(sdf.normal, clearance - sdf.distance);
            n.surfaceNormal.copy(sdf.normal);
          }

          // Dynamic Moving Rigid-Body pushout (so moving spheres/crates push & rustle through foliage!)
          for (let b = 0; b < this.arena.movingBodies.length; b++) {
            const body = this.arena.movingBodies[b];
            if (n.attachedBodyId === body.id) continue;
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
    }

    // D. Update Forward Tangents, Strain Visualization & Stress-Induced Breaking!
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

      // Snap over-stressed branches (e.g. when yanked hard with Grab tool!)
      if (!n.severed && n.age > 0.4) {
        const spec = getVineSpeciesSpec(n.speciesId);
        if (rawStrain > spec.breakStrainThreshold * this.params.breakThresholdScale * 1.25) {
          if (this.userGrabbedNodeIdx === i) this.userGrabbedNodeIdx = -1;
          this.severSubtreeAt(i, true);
        }
      }
    }
  }

  // ===========================================================================
  // 4. PIPE-MODEL SECONDARY CAMBIAL THICKENING & DECOMPOSED CUTTING CLEANUP
  // ===========================================================================

  private recomputePipeModelRadii(): void {
    // Bottom-up da Vinci Pipe Model: traverse in reverse index order (children have higher index than parents!)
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
        const piped = Math.pow(sumPow, 1.0 / spec.pipeExponent) * 1.035;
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

    // Re-tally plant counts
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

    // Extract continuous branch chains (from every root or secondary lateral branch start)
    for (let i = 0; i < this.nodes.length; i++) {
      const startNode = this.nodes[i];
      const isChainStart =
        startNode.parentIdx < 0 ||
        this.nodes[startNode.parentIdx].children[0] !== i;
      if (!isChainStart) continue;

      // Assemble contiguous primary chain `[anchorParent?, startNode, child0, child0.child0, ...]`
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

      // Parallel-Transport (Bishop) Frame along chain for zero-twist smooth tubular lianas!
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
            // Rotate normalFrame smoothly from old tangent to newTan!
            this._quat.setFromUnitVectors(tangent, newTan);
            normalFrame.applyQuaternion(this._quat).normalize();
            binormFrame.crossVectors(newTan, normalFrame).normalize();
            tangent.copy(newTan);
          }
        }

        // Compute stem vertex color: Woody Mature Bark <-> Fresh Green Shoot + Stress Crimson + Sap Pulse!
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

        // Slight natural helical bark torsion along stem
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

      const flutter =
        Math.sin(elapsed * 3.4 + o.phase + n.pos.x * 1.5) * 0.11 * wind;

      if (o.kind === 'WISTERIA_RACEME') {
        if (cRaceme >= 900) continue;
        // Pendulous Wisteria Blossom Raceme hangs downward under gravity & sways in breeze!
        const swayX = Math.sin(elapsed * 2.0 + o.phase) * 0.14 * wind;
        const swayZ = Math.cos(elapsed * 1.6 + o.phase * 1.3) * 0.11 * wind;
        this._quat.setFromEuler(new THREE.Euler(swayX, o.azimuth, swayZ));
        this._scale.setScalar(o.scale);
        this._mat4.compose(n.pos, this._quat, this._scale);
        this.racemeMesh.setMatrixAt(cRaceme++, this._mat4);
        continue;
      }

      if (o.kind === 'LANTERN_POD') {
        if (cLantern >= 800) continue;
        const sway = Math.sin(elapsed * 2.4 + o.phase) * 0.12 * wind;
        this._quat.setFromEuler(new THREE.Euler(sway, o.azimuth, -sway * 0.7));
        const pulseScale = o.scale * (1.0 + n.sapPulse * 0.22);
        this._scale.setScalar(pulseScale);
        this._mat4.compose(n.pos, this._quat, this._scale);
        this.lanternPodMesh.setMatrixAt(cLantern++, this._mat4);
        continue;
      }

      if (o.kind === 'ROOTLET_PAD') {
        if (cRootlet >= MAX_ORGANS_PER_BATCH) continue;
        // Orient flush against support surface normal!
        this._quat.setFromUnitVectors(this._up, n.surfaceNormal);
        this._vA.copy(n.pos).addScaledVector(n.surfaceNormal, -n.radius * 0.75);
        this._scale.setScalar(o.scale);
        this._mat4.compose(this._vA, this._quat, this._scale);
        this.rootletPadMesh.setMatrixAt(cRootlet++, this._mat4);
        continue;
      }

      // Build stem local frame for leaves, flowers & thorns
      this.buildOrthonormalBasis(n.forward, this._u1, this._u2);
      const radialDir = this._vB
        .copy(this._u1)
        .multiplyScalar(Math.cos(o.azimuth))
        .addScaledVector(this._u2, Math.sin(o.azimuth))
        .normalize();

      // Bias leaves to face outward from walls & upward toward sunlight (diaheliotropism!)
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

        this._colA.setHex(
          o.nodeIdx % 2 === 0 ? spec.leafPrimaryHex : spec.leafSecondaryHex
        );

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

    // Articulated 3-Jaw Prehensile Hunting Claw Heads on Predatory Snare Apices!
    let cClaw = 0;
    for (let i = 0; i < this.nodes.length && cClaw < 256; i++) {
      const n = this.nodes[i];
      if (n.severed || n.isRoot || n.children.length > 0 || n.speciesId !== 'PREDATORY_SNARE') {
        continue;
      }
      this._quat.setFromUnitVectors(this._forwardZ, n.forward);
      // Flare jaws wider when actively pursuing a moving target; clamp tight when latched!
      const jawFlare =
        n.hunterState === 'PURSUING'
          ? 1.38
          : n.hunterState === 'LATCHED'
            ? 0.88
            : 1.05 + Math.sin(elapsed * 4.0 + n.id) * 0.1;
      this._scale.set(jawFlare, jawFlare, 1.15);
      this._mat4.compose(n.pos, this._quat, this._scale);
      this.clawHeadMesh.setMatrixAt(cClaw++, this._mat4);
    }

    // Goriely-Gerbode Dual-Handed Helical Perversion Tendril Springs!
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
      // Tighter coil thickness when relaxed, thinner when stretched taut!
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
