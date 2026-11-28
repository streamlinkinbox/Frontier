import * as THREE from 'three';
import { ProceduralTextureLibrary } from '../graphics/proceduralTextures';
import { clamp, lerp, mulberry32, smoothstep } from '../math/noise';
import { WorldObstacle } from './trailCorridor';

export interface FormworkRampSpec {
  localX: number;
  /** Aft (`+localZ`) start and Fore (`-localZ`) end on the skyscraper floor */
  zAft: number;
  zFore: number;
  halfWidth: number;
  yAft: number;
  yFore: number;
}

export interface SmashablePerimeterBarrier {
  worldX: number;
  worldY: number;
  worldZ: number;
  yaw: number;
  halfWidth: number;
  smashed: boolean;
  respawnTimer: number;
  velX: number;
  velY: number;
  velZ: number;
  rotVelX: number;
  rotVelZ: number;
  mesh: THREE.Mesh;
}

export interface BreakawayScaffoldBay {
  worldX: number;
  baseWorldY: number;
  worldZ: number;
  yaw: number;
  halfWidth: number; // 3.2m (`6.4m` wide cantilevered outrigger plank bay!)
  halfLength: number; // 5.6m (`11.2m` bay length)
  state: 'INTACT' | 'SAGGING' | 'SNAPPED';
  timer: number;
  sagDropY: number;
  fallVelY: number;
  group: THREE.Group;
}

/**
 * Towering Multi-Story Facade Scaffold that buckles and topples sideways onto players,
 * slamming any car underneath during its fall and physically blocking the lane once downed!
 */
export interface CollapsingPathScaffold {
  hingeX: number;
  hingeY: number;
  hingeZ: number;
  yaw: number;
  /** `+1` topples toward `+localX` (right across roadway), `-1` topples toward `-localX` */
  fallDirLocalX: 1 | -1;
  towerHeight: number; // 9.8m tall scaffold frame -> blocks 9.8m lateral span when toppled!
  halfLengthZ: number; // 4.6m (`9.2m` along Z)
  triggerDist: number; // ~34m proximity trigger
  state: 'STANDING' | 'TOPPLING' | 'BLOCKING_PATH';
  tiltAngle: number; // 0 (upright) -> ~1.49 rad (flat across roadway!)
  angularVel: number;
  blockTimer: number;
  slammedPlayerThisCycle: boolean;
  pivotGroup: THREE.Group;
}

/**
 * Twin-Mast Exterior Construction Freight Hoist (`0.0m Street Ground <-> +22.0m Level 5 Roof`)
 */
export interface ConstructionHoistInstance {
  worldX: number;
  worldZ: number;
  yaw: number;
  halfWidth: number; // 4.2m (`8.4m` wide twin-mast freight cage!)
  halfLength: number; // 6.6m (`13.2m` long!)
  minY: number; // 0.0m (Level 1 Street Ground!)
  maxY: number; // +22.0m (Level 5 Penthouse Roof!)
  period: number;
  phase: number;
  liveY: number;
  liveVelY: number;
  cageGroup: THREE.Group;
}

/**
 * Drive-Through Hydraulic Scissor Platform Lift (`animated X-frame hydraulic arms`)
 * connecting Street Ground (`0.0m`) & intermediate skyscraper decks (`+5.5m, +11.0m, +16.5m, +22.0m`)!
 */
export interface ScissorLiftInstance {
  worldX: number;
  worldZ: number;
  yaw: number;
  halfWidth: number; // 3.85m (`7.7m` wide drive-on lift platform!)
  halfLength: number; // 5.8m (`11.6m` long!)
  minY: number;
  maxY: number;
  period: number;
  phase: number;
  liveY: number;
  liveVelY: number;
  deckGroup: THREE.Group;
  scissorArmA: THREE.Mesh;
  scissorArmB: THREE.Mesh;
}

/**
 * Overhead Crane Swinging Heavy Cables, Industrial Equipment & Suspended Loads
 * (`CONCRETE_KIBBLE_BUCKET` | `GENERATOR_HVAC_SKID` | `STEEL_PIPE_BUNDLE`)
 * acting as live momentum-transferring 240Hz pendulum obstacles across ground & upper decks!
 */
export type CraneLoadArchetype =
  | 'CONCRETE_KIBBLE_BUCKET'
  | 'GENERATOR_HVAC_SKID'
  | 'STEEL_PIPE_BUNDLE';

export interface CraneSwingingObstacle {
  archetype: CraneLoadArchetype;
  anchorX: number;
  anchorY: number; // Overhead crane trolley/boom cable suspension point
  anchorZ: number;
  baseLoadY: number; // Lowest point of load center (`~1.5m` above target floor!)
  yaw: number;
  swingAmpX: number; // ±10.5m .. ±12.8m lateral pendulum sweep!
  swingFreq: number;
  swingPhase: number;
  hitRadius: number; // 2D horizontal collision radius of equipment + hook block
  halfHeight: number; // Vertical collision half-height
  liveX: number;
  liveY: number;
  liveZ: number;
  liveVelX: number;
  pendulumGroup: THREE.Group;
  loadGroup: THREE.Group;
  hitCooldown: number;
}

export interface SteelHColumn {
  worldX: number;
  worldZ: number;
  minY: number;
  maxY: number;
  halfSize: number;
}

export interface SkyscraperSkeletonInstance {
  centerX: number;
  centerZ: number;
  yaw: number;
  halfWidth: number; // 17.0m (`34m` wide 3-aisle red-iron tower floorplate!)
  halfLength: number; // 25.0m (`50m` long!)
  level1GroundY: number; // 0.0m (Street & Foundation Slab)
  level2PodiumY: number; // +5.5m
  level3MidY: number; // +11.0m
  level4CraneY: number; // +16.5m
  level5RoofY: number; // +22.0m
  maxLevel: 4 | 5;
  ramps: FormworkRampSpec[];
  columns: SteelHColumn[];
}

export interface SlewingTowerCraneInstance {
  mastX: number;
  mastZ: number;
  jibDeckY: number; // +16.5m (aligns with Level 4 Crane-Collar Deck!)
  baseYaw: number;
  slewAmpYaw: number;
  slewFreq: number;
  slewPhase: number;
  liveYaw: number;
  liveAngularVelYaw: number;
  /** Forward drivable yellow lattice jib length (`44m` forward + `18m` counter-jib = `62m` hammerhead crane!) */
  jibLength: number;
  jibHalfWidth: number; // 3.45m (`6.9m` wide grated crane boom catwalk!)
  slewGroup: THREE.Group;
}

export interface SwingingGirderBundleInstance {
  anchorX: number;
  anchorY: number; // Overhead crane cable suspension height (`+34m`)
  centerZ: number;
  baseDeckY: number; // +11.0m (bridges Level 3 Mid-Decks across the street chasm!)
  yaw: number;
  swingAmpX: number; // ±6.4m mid-air pendulum arc!
  swingFreq: number;
  swingPhase: number;
  halfWidth: number; // 3.75m (`7.5m` wide flatbed of red-iron I-beams!)
  halfLength: number; // 9.2m (`18.4m` long girder bundle!)
  liveX: number;
  liveY: number;
  liveRoll: number;
  liveVelX: number;
  bundleGroup: THREE.Group;
  cableGroup: THREE.Group;
}

export interface SkyscraperRigChunkData {
  group: THREE.Group;
  chunkIndex: number;
  towers: SkyscraperSkeletonInstance[];
  towerCranes: SlewingTowerCraneInstance[];
  swingingGirders: SwingingGirderBundleInstance[];
  hoists: ConstructionHoistInstance[];
  scissorLifts: ScissorLiftInstance[];
  scaffolds: BreakawayScaffoldBay[];
  collapsingScaffolds: CollapsingPathScaffold[];
  craneObstacles: CraneSwingingObstacle[];
  barriers: SmashablePerimeterBarrier[];
  sampleCourseX: (z: number) => number;
  zStart: number;
  zLength: number;
}

export const LEVEL_1_GROUND_Y = 0.0;
export const LEVEL_2_PODIUM_Y = 5.5;
export const LEVEL_3_MID_Y = 11.0;
export const LEVEL_4_CRANE_Y = 16.5;
export const LEVEL_5_ROOF_Y = 22.0;

/**
 * LEVEL [15]: 5-LEVEL SKYSCRAPER STEEL-FRAME RIG, STREET GROUND, LIFTS & TOWER CRANES ('SKYSCRAPER_RIG')
 *
 * Full 5-Level Vertical Construction Site (`y = 0.0m` Drivable Street Ground -> `+22.0m` Level 5 High-Iron Roof):
 *  1. 5 Full Drivable Tiers All the Way to the Ground (`0.0m, +5.5m, +11.0m, +16.5m, +22.0m`):
 *     - Drive freely on the Level 1 urban asphalt avenue & concrete construction site pads (`0.0m`),
 *       or climb interior/street plywood formwork ramps & lifts through 5 stacked red-iron floors!
 *     - Smash perimeter safety barriers and launch off Level 5 (`+22.0m`) roof ramps across street chasms.
 *  2. Collapsing Path-Blocking Scaffolds (`CollapsingPathScaffold`) + Cantilevered Breakaway Bays:
 *     - 10m multi-story facade scaffolds buckle and topple onto the roadway as players approach,
 *       slamming cars caught underneath and forming solid physical path-blocking wreckage!
 *     - Cantilevered high-iron scaffolds groan, sag, and snap away behind rear tires, dropping cars
 *       onto lower floors or street ground below!
 *  3. Twin-Mast Exterior Freight Hoists (`0.0m <-> +22.0m`) & Hydraulic Scissor Platform Lifts:
 *     - Multi-stop construction elevators and animated X-arm scissor lifts carry players smoothly
 *       between Street Ground (`0.0m`) and all upper skyscraper floors.
 *  4. Rotating 60m Lattice Tower Cranes, Swinging Girder Bridges & Crane-Slung Equipment Obstacles:
 *     - Drive along slewing yellow crane jibs at Level 4 (`+16.5m`) and swaying I-beam flatbeds at Level 3 (`+11.0m`),
 *       while overhead cranes swing heavy cables, 4-ton concrete buckets, diesel generators, and pipe bundles
 *       across the lanes as momentum-transferring 240Hz physical obstacles!
 */
export class SkyscraperRigBuilder {
  // Shared structural-steel, street & construction materials
  private readonly redIronMat: THREE.MeshStandardMaterial;
  private readonly craneYellowMat: THREE.MeshStandardMaterial;
  private readonly safetyOrangeMat: THREE.MeshStandardMaterial;
  private readonly qDeckSteelMat: THREE.MeshStandardMaterial;
  private readonly plywoodFormworkMat: THREE.MeshStandardMaterial;
  private readonly scaffoldPlankMat: THREE.MeshStandardMaterial;
  private readonly scaffoldTubeMat: THREE.MeshStandardMaterial;
  private readonly safetyBarrierMat: THREE.MeshStandardMaterial;
  private readonly darkCableMat: THREE.MeshStandardMaterial;
  private readonly concreteBallastMat: THREE.MeshStandardMaterial;
  private readonly streetAsphaltMat: THREE.MeshStandardMaterial;
  private readonly roadStripeMat: THREE.MeshBasicMaterial;
  private readonly distantSkylineMat: THREE.MeshStandardMaterial;
  private readonly faaRedBeaconMat: THREE.MeshBasicMaterial;
  private readonly liftGreenBeaconMat: THREE.MeshBasicMaterial;
  private readonly cabGlassMat: THREE.MeshStandardMaterial;

  // Shared geometries
  private readonly unitBoxGeo: THREE.BoxGeometry;
  private readonly cylGeo: THREE.CylinderGeometry;
  private readonly coneGeo: THREE.ConeGeometry;
  private readonly beaconSphereGeo: THREE.SphereGeometry;

  // Global Welding Sparks & High-Iron Dust Wisps
  public readonly atmosphereFxGroup = new THREE.Group();
  private readonly sparkParticles: THREE.Points;
  private readonly sparkPositions: Float32Array;
  private readonly sparkCount = 340;

  // Live audio/particle callbacks wired in `main.ts`
  public onBarrierSmash: ((worldPos: THREE.Vector3) => void) | null = null;
  public onScaffoldSnap: ((worldPos: THREE.Vector3) => void) | null = null;
  public onScaffoldCollapseStart: ((worldPos: THREE.Vector3) => void) | null = null;
  public onScaffoldSlamPlayer: ((worldPos: THREE.Vector3) => void) | null = null;
  public onCraneLoadImpact: ((worldPos: THREE.Vector3, archetype: CraneLoadArchetype) => void) | null =
    null;
  public onColumnImpact: ((worldPos: THREE.Vector3) => void) | null = null;

  private readonly _dummy = new THREE.Object3D();
  private readonly _hitContact = new THREE.Vector3();

  constructor(textures: ProceduralTextureLibrary) {
    this.atmosphereFxGroup.name = 'SkyscraperRigAtmosphereFX';
    this.atmosphereFxGroup.visible = false;

    // Classic structural red-oxide primer iron I-beams & riveted H-columns!
    this.redIronMat = new THREE.MeshStandardMaterial({
      color: 0x9e3224,
      roughness: 0.54,
      metalness: 0.68,
      normalMap: textures.rock.normalMap,
      normalScale: new THREE.Vector2(0.24, 0.24),
    });

    // High-visibility Liebherr/Potain tower-crane & hydraulic scissor-lift yellow!
    this.craneYellowMat = new THREE.MeshStandardMaterial({
      color: 0xf2b01e,
      roughness: 0.42,
      metalness: 0.56,
      normalMap: textures.rock.normalMap,
      normalScale: new THREE.Vector2(0.18, 0.18),
    });

    // High-visibility safety-orange for concrete buckets, K-rails & hazard equipment!
    this.safetyOrangeMat = new THREE.MeshStandardMaterial({
      color: 0xe8561a,
      roughness: 0.48,
      metalness: 0.35,
      normalMap: textures.rock.normalMap,
      normalScale: new THREE.Vector2(0.16, 0.16),
    });

    // Corrugated galvanized metal Q-decking floor plates!
    this.qDeckSteelMat = this.createGalvanizedQDeckMaterial(textures);

    // Oiled plywood concrete-pour formwork ramps with yellow/black edge stripes!
    this.plywoodFormworkMat = this.createFormworkRampMaterial();

    // Weathered timber scaffold planks!
    this.scaffoldPlankMat = new THREE.MeshStandardMaterial({
      color: 0x8d6b43,
      map: textures.bark.map,
      normalMap: textures.bark.normalMap,
      roughness: 0.86,
      metalness: 0.08,
    });

    // Galvanized tubular steel scaffolding frames & pipe bundles!
    this.scaffoldTubeMat = new THREE.MeshStandardMaterial({
      color: 0xaab4be,
      roughness: 0.38,
      metalness: 0.78,
    });

    // Bright safety-orange & white striped perimeter sawhorse barriers!
    this.safetyBarrierMat = this.createSafetyBarrierMaterial();

    this.darkCableMat = new THREE.MeshStandardMaterial({
      color: 0x1d2228,
      roughness: 0.48,
      metalness: 0.82,
    });

    this.concreteBallastMat = new THREE.MeshStandardMaterial({
      color: 0x76797e,
      map: textures.rock.map,
      roughness: 0.88,
      metalness: 0.08,
    });

    this.streetAsphaltMat = new THREE.MeshStandardMaterial({
      color: 0x242830,
      roughness: 0.78,
      metalness: 0.12,
      normalMap: textures.rock.normalMap,
      normalScale: new THREE.Vector2(0.22, 0.22),
    });

    this.roadStripeMat = new THREE.MeshBasicMaterial({
      color: 0xf4be2a,
    });

    this.distantSkylineMat = this.createLitSkyscraperWindowMaterial();

    this.faaRedBeaconMat = new THREE.MeshBasicMaterial({
      color: 0xff261b,
    });

    this.liftGreenBeaconMat = new THREE.MeshBasicMaterial({
      color: 0x35ff7a,
    });

    this.cabGlassMat = new THREE.MeshStandardMaterial({
      color: 0x8fd8ff,
      emissive: 0x1e4e6e,
      emissiveIntensity: 0.6,
      roughness: 0.14,
      metalness: 0.88,
    });

    this.unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);
    this.cylGeo = new THREE.CylinderGeometry(0.5, 0.5, 1.0, 14);
    this.coneGeo = new THREE.ConeGeometry(0.5, 1.0, 14);
    this.beaconSphereGeo = new THREE.SphereGeometry(0.45, 10, 8);

    // Windborne Welding Sparks drifting across all 5 construction levels (`y = +0.5m .. +28m`)!
    const sparkGeo = new THREE.BufferGeometry();
    this.sparkPositions = new Float32Array(this.sparkCount * 3);
    for (let i = 0; i < this.sparkCount; i++) {
      this.sparkPositions[i * 3 + 0] = (Math.random() - 0.5) * 110.0;
      this.sparkPositions[i * 3 + 1] = 0.8 + Math.random() * 27.0;
      this.sparkPositions[i * 3 + 2] = (Math.random() - 0.5) * 230.0;
    }
    sparkGeo.setAttribute('position', new THREE.BufferAttribute(this.sparkPositions, 3));
    const sparkMat = new THREE.PointsMaterial({
      color: 0xffcf75,
      size: 0.42,
      map: textures.particleSoft,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.sparkParticles = new THREE.Points(sparkGeo, sparkMat);
    this.sparkParticles.frustumCulled = false;
    this.atmosphereFxGroup.add(this.sparkParticles);
  }

  private createGalvanizedQDeckMaterial(
    textures: ProceduralTextureLibrary
  ): THREE.MeshStandardMaterial {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#5c646e';
      ctx.fillRect(0, 0, 128, 128);
      for (let x = 0; x < 128; x += 8) {
        ctx.fillStyle = x % 16 === 0 ? '#747e8a' : '#434a52';
        ctx.fillRect(x, 0, 4, 128);
      }
      ctx.fillStyle = '#2d333a';
      for (let y = 0; y < 128; y += 32) {
        ctx.fillRect(0, y, 128, 2);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(6, 6);
    tex.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshStandardMaterial({
      map: tex,
      normalMap: textures.rock.normalMap,
      normalScale: new THREE.Vector2(0.18, 0.18),
      roughness: 0.46,
      metalness: 0.72,
    });
  }

  private createFormworkRampMaterial(): THREE.MeshStandardMaterial {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#b4874e';
      ctx.fillRect(0, 0, 128, 128);
      ctx.strokeStyle = '#7e5a2f';
      ctx.lineWidth = 2;
      for (let y = 0; y < 128; y += 24) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(128, y);
        ctx.stroke();
      }
      for (let y = 0; y < 128; y += 16) {
        ctx.fillStyle = y % 32 === 0 ? '#f4b41a' : '#1b1d20';
        ctx.fillRect(0, y, 12, 16);
        ctx.fillRect(116, y, 12, 16);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.74,
      metalness: 0.12,
    });
  }

  private createSafetyBarrierMaterial(): THREE.MeshStandardMaterial {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 64;
    const ctx = c.getContext('2d');
    if (ctx) {
      for (let x = -64; x < 192; x += 24) {
        ctx.fillStyle = ((x + 64) / 24) % 2 === 0 ? '#ff6a1a' : '#f2f4f7';
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + 14, 0);
        ctx.lineTo(x + 38, 64);
        ctx.lineTo(x + 24, 64);
        ctx.closePath();
        ctx.fill();
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.55,
      metalness: 0.2,
    });
  }

  private createLitSkyscraperWindowMaterial(): THREE.MeshStandardMaterial {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 256;
    const ctx = c.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#151c28';
      ctx.fillRect(0, 0, 128, 256);
      const rng = mulberry32(90210);
      for (let y = 6; y < 250; y += 10) {
        for (let x = 6; x < 122; x += 12) {
          const r = rng();
          if (r > 0.42) {
            ctx.fillStyle =
              r > 0.84 ? '#ffe29a' : r > 0.62 ? '#ffd07b' : '#8ec8f6';
            ctx.fillRect(x, y, 7, 5);
          } else {
            ctx.fillStyle = '#1e2838';
            ctx.fillRect(x, y, 7, 5);
          }
        }
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshStandardMaterial({
      color: 0x263246,
      map: tex,
      emissive: 0xffd592,
      emissiveMap: tex,
      emissiveIntensity: 0.62,
      roughness: 0.35,
      metalness: 0.55,
    });
  }

  // ===========================================================================
  // SPAWN / RECOVERY HELPER FOR VEHICLE & CAMERA
  // ===========================================================================

  public findNearestSkyscraperSpawn(
    _x: number,
    z: number,
    sampleCourseX: (z: number) => number
  ): { x: number; y: number; z: number; yaw: number } {
    const clampedZ = Math.min(-8.0, z);
    if (clampedZ > -38.0) {
      const cx = sampleCourseX(clampedZ);
      const cxAhead = sampleCourseX(clampedZ - 4.0);
      // Spawn on Level 2 Podium (`+5.5m`) looking directly at the 5-level ramp chain, cranes, lifts & street ground (`0.0m`)!
      return {
        x: cx,
        y: LEVEL_2_PODIUM_Y + 0.85,
        z: clampedZ,
        yaw: Math.atan2(-(cxAhead - cx), 4.0),
      };
    }

    const cIdx = Math.max(0, Math.floor(-clampedZ / 112.0));
    const zStart = -cIdx * 112.0;
    const uInChunk = (-clampedZ - cIdx * 112.0) / 112.0;
    const onTowerB = uInChunk > 0.56;
    const spawnZ = onTowerB ? zStart - 88.0 : zStart - 25.0;
    const towerOffsetX = onTowerB ? (cIdx % 2 === 0 ? 10.5 : -10.5) : 0;
    const cx = sampleCourseX(spawnZ);
    const cxAhead = sampleCourseX(spawnZ - 4.0);

    return {
      x: cx + towerOffsetX,
      y: LEVEL_2_PODIUM_Y + 0.85,
      z: spawnZ,
      yaw: Math.atan2(-(cxAhead - cx), 4.0),
    };
  }

  // ===========================================================================
  // CHUNK POPULATION — 5-LEVEL SKYSCRAPERS, STREET GROUND, LIFTS, SCAFFOLDS & CRANES
  // ===========================================================================

  public populateSkyscraperChunk(
    chunkGroup: THREE.Group,
    chunkIndex: number,
    zStart: number,
    zLength: number,
    sampleCourseX: (z: number) => number,
    _obstacles: WorldObstacle[]
  ): SkyscraperRigChunkData {
    const group = new THREE.Group();
    group.name = `SkyscraperRigChunk_${chunkIndex}`;
    chunkGroup.add(group);

    const towers: SkyscraperSkeletonInstance[] = [];
    const towerCranes: SlewingTowerCraneInstance[] = [];
    const swingingGirders: SwingingGirderBundleInstance[] = [];
    const hoists: ConstructionHoistInstance[] = [];
    const scissorLifts: ScissorLiftInstance[] = [];
    const scaffolds: BreakawayScaffoldBay[] = [];
    const collapsingScaffolds: CollapsingPathScaffold[] = [];
    const craneObstacles: CraneSwingingObstacle[] = [];
    const barriers: SmashablePerimeterBarrier[] = [];

    // Starter 5-Level Staging Skyscraper (`chunkIndex === -1`, `z = +112..0`)
    // Sits cleanly at `z = +46.0 .. +2.0` (`and z = 0..-24` is starter approach) without overlapping Chunk 0's Tower A!
    if (chunkIndex < 0) {
      const zMid = 24.0;
      const cx = sampleCourseX(-4.0);
      this.buildStreetGroundAvenue(group, zStart, zLength, sampleCourseX);
      towers.push(
        this.buildFiveLevelSkyscraperSkeleton(
          group,
          cx,
          zMid,
          17.0,
          22.0,
          0,
          4,
          scaffolds,
          collapsingScaffolds,
          scissorLifts,
          barriers,
          hoists,
          -1
        )
      );
      return {
        group,
        chunkIndex,
        towers,
        towerCranes,
        swingingGirders,
        hoists,
        scissorLifts,
        scaffolds,
        collapsingScaffolds,
        craneObstacles,
        barriers,
        sampleCourseX,
        zStart,
        zLength,
      };
    }

    const sideSign: 1 | -1 = chunkIndex % 2 === 0 ? 1 : -1;

    // 0. LEVEL 1 (`0.0m`): Continuous Drivable Urban Street & Construction Site Ground!
    this.buildStreetGroundAvenue(group, zStart, zLength, sampleCourseX);

    // 1. TOWER A (`z = zStart .. zStart - 48m`, centered on `cx`, ALL 5 DRIVABLE LEVELS `0m -> +22m` + Twin-Mast Hoist + Scissor Lift + Collapsing Scaffold!)
    const zTowerA = zStart - 24.0;
    const cxA = sampleCourseX(zTowerA);
    const yawA = Math.atan2(-(sampleCourseX(zTowerA - 4.0) - cxA), 4.0);
    towers.push(
      this.buildFiveLevelSkyscraperSkeleton(
        group,
        cxA,
        zTowerA,
        17.0, // 34m wide 3-aisle tower!
        25.0, // 50m long (`zStart + 1.0 .. zStart - 49.0`)!
        yawA,
        5,
        scaffolds,
        collapsingScaffolds,
        scissorLifts,
        barriers,
        hoists,
        chunkIndex * 2
      )
    );

    // 2. CROSS-STREET CONSTRUCTION CHASM (`zStart - 49.0m .. zStart - 71.0m`):
    //    - Level 1 (`0.0m`): Open 4-lane street intersection with Swinging Generator Crane Load + Collapsing Street Scaffold!
    //    - Level 3 (`+11.0m`): Swinging Cable-Slung Red-Iron I-Beam Flatbed Bridge!
    //    - Level 4 (`+16.5m`): Rotating 60m Yellow Hammerhead Lattice Tower Crane Jib!
    //    - Level 5 (`+22.0m`): Tilted Concrete-Pour Roof Launch Ramp!
    const zChasm = zStart - 60.0;
    const cxChasm = sampleCourseX(zChasm);

    towerCranes.push(
      this.buildSlewingHammerheadCrane(
        group,
        cxChasm - sideSign * 6.8,
        zStart - 50.5,
        yawA - sideSign * 0.22,
        chunkIndex
      )
    );

    swingingGirders.push(
      this.buildSwingingGirderBundle(
        group,
        cxChasm + sideSign * 5.4,
        zChasm,
        yawA - sideSign * 0.2,
        chunkIndex * 1.7
      )
    );

    // Street-Level Collapsing Facade Scaffold at the cross-street edge (`y = 0.0m`, topples across Level 1 street lane!)
    collapsingScaffolds.push(
      this.buildCollapsingPathScaffold(
        group,
        cxChasm + sideSign * 13.5,
        LEVEL_1_GROUND_Y,
        zStart - 56.5,
        yawA,
        (-sideSign) as 1 | -1,
        35.0
      )
    );

    // Crane Swinging Heavy Equipment Obstacles across Ground (`0.0m`), Mid-Deck (`+11.0m`), and Crane Tier (`+16.5m`)!
    // (a) Street-Level Swinging Industrial Diesel Generator / HVAC Skid (`y ≈ +1.6m` over `0.0m` Street Ground!)
    craneObstacles.push(
      this.buildCraneSwingingObstacle(
        group,
        'GENERATOR_HVAC_SKID',
        cxChasm,
        24.0,
        zStart - 63.5,
        LEVEL_1_GROUND_Y + 1.55,
        yawA,
        12.4,
        1.18,
        chunkIndex * 1.3
      )
    );

    // (b) Level 3 (`+11.0m`) Swinging 4-Ton Orange Concrete Pour Bucket & Hook Block on Tower A!
    craneObstacles.push(
      this.buildCraneSwingingObstacle(
        group,
        'CONCRETE_KIBBLE_BUCKET',
        cxA,
        LEVEL_5_ROOF_Y + 12.0,
        zTowerA - 6.0,
        LEVEL_3_MID_Y + 1.45,
        yawA,
        11.2,
        1.32,
        chunkIndex * 2.1 + 1.1
      )
    );

    // 3. TOWER B (`z = zStart - 71.0m .. zStart - 112.0m`, staggered laterally by `sideSign * 10.5m`, 5 Full Drivable Levels + Lifts + Collapsing Scaffold + Swinging Pipe Bundle!)
    const zTowerB = zStart - 91.5;
    const cxB = sampleCourseX(zTowerB) + sideSign * 10.5;
    const yawB = Math.atan2(
      -(sampleCourseX(zTowerB - 4.0) - sampleCourseX(zTowerB)),
      4.0
    );
    towers.push(
      this.buildFiveLevelSkyscraperSkeleton(
        group,
        cxB,
        zTowerB,
        17.0,
        21.5, // 43m long (`zStart - 70.0 .. zStart - 113.0`)!
        yawB,
        5,
        scaffolds,
        collapsingScaffolds,
        scissorLifts,
        barriers,
        hoists,
        chunkIndex * 2 + 1
      )
    );

    // (c) Level 4 (`+16.5m`) Swinging Bundled Steel Pipes & Heavy Crane Hook across Tower B!
    craneObstacles.push(
      this.buildCraneSwingingObstacle(
        group,
        'STEEL_PIPE_BUNDLE',
        cxB,
        LEVEL_5_ROOF_Y + 15.0,
        zTowerB - 3.5,
        LEVEL_4_CRANE_Y + 1.45,
        yawB,
        11.5,
        1.12,
        chunkIndex * 2.9 + 2.4
      )
    );

    // 4. Ground-Anchored Illuminated Metropolitan Skyline Buildings flanking the construction avenue!
    this.buildStreetSkylineBackdrop(group, chunkIndex, zStart, zLength, sampleCourseX);

    // Warm Construction Site Floodlight illuminating the 5-story red-iron steelwork & street below!
    const rigLight = new THREE.PointLight(0xffdca0, 28.0, 92.0, 1.25);
    rigLight.position.set(cxA, LEVEL_5_ROOF_Y + 10.0, zTowerA - 10.0);
    group.add(rigLight);

    return {
      group,
      chunkIndex,
      towers,
      towerCranes,
      swingingGirders,
      hoists,
      scissorLifts,
      scaffolds,
      collapsingScaffolds,
      craneObstacles,
      barriers,
      sampleCourseX,
      zStart,
      zLength,
    };
  }

  // ===========================================================================
  // 0. LEVEL 1 (`y = 0.0m`): DRIVABLE METROPOLIS STREET & CONSTRUCTION YARD
  // ===========================================================================

  private buildStreetGroundAvenue(
    chunkGroup: THREE.Group,
    zStart: number,
    zLength: number,
    sampleCourseX: (z: number) => number
  ): void {
    const segs = 4;
    const segLen = zLength / segs;

    for (let s = 0; s < segs; s++) {
      const zMid = zStart - (s + 0.5) * segLen;
      const cx = sampleCourseX(zMid);
      const cxAhead = sampleCourseX(zMid - 4.0);
      const yaw = Math.atan2(-(cxAhead - cx), 4.0);

      const segGroup = new THREE.Group();
      segGroup.position.set(cx, LEVEL_1_GROUND_Y, zMid);
      segGroup.rotation.y = yaw;
      chunkGroup.add(segGroup);

      // Wide 56m Asphalt Street & Construction Yard Apron (`flush at y = -0.06..+0.02m`)
      const roadSlab = new THREE.Mesh(this.unitBoxGeo, this.streetAsphaltMat);
      roadSlab.position.set(0, -0.08, 0);
      roadSlab.scale.set(58.0, 0.16, segLen + 1.2);
      roadSlab.receiveShadow = true;
      segGroup.add(roadSlab);

      // Double-yellow metropolitan centerline stripes & dashed lane lines
      for (const xLine of [-0.35, 0.35]) {
        const cStripe = new THREE.Mesh(this.unitBoxGeo, this.roadStripeMat);
        cStripe.position.set(xLine, 0.015, 0);
        cStripe.scale.set(0.18, 0.02, segLen * 0.92);
        segGroup.add(cStripe);
      }

      // Perimeter orange/concrete K-rail jersey barriers at `±28.5m` framing the construction zone!
      for (const side of [-1, 1]) {
        const kRail = new THREE.Mesh(
          this.unitBoxGeo,
          (s + (side > 0 ? 1 : 0)) % 2 === 0 ? this.safetyOrangeMat : this.concreteBallastMat
        );
        kRail.position.set(side * 28.5, 0.48, 0);
        kRail.scale.set(0.95, 0.96, segLen * 0.72);
        kRail.castShadow = true;
        segGroup.add(kRail);
      }
    }
  }

  // ===========================================================================
  // 1. 5-LEVEL RED-IRON SKYSCRAPER SKELETON (`0.0m, +5.5m, +11.0m, +16.5m, +22.0m`)
  // ===========================================================================

  private buildFiveLevelSkyscraperSkeleton(
    chunkGroup: THREE.Group,
    centerX: number,
    centerZ: number,
    halfWidth: number,
    halfLength: number,
    yaw: number,
    maxLevel: 4 | 5,
    scaffoldsOut: BreakawayScaffoldBay[],
    collapsingScaffoldsOut: CollapsingPathScaffold[],
    scissorLiftsOut: ScissorLiftInstance[],
    barriersOut: SmashablePerimeterBarrier[],
    hoistsOut: ConstructionHoistInstance[],
    seedSalt: number
  ): SkyscraperSkeletonInstance {
    const towerGroup = new THREE.Group();
    towerGroup.position.set(centerX, 0, centerZ);
    towerGroup.rotation.y = yaw;
    chunkGroup.add(towerGroup);

    const ramps: FormworkRampSpec[] = [];
    const columns: SteelHColumn[] = [];
    const topFloorY = maxLevel === 5 ? LEVEL_5_ROOF_Y : LEVEL_4_CRANE_Y;

    // Level 1 (`y = 0.0m`): Poured Concrete Tower Foundation Pad on the Street Ground!
    const foundPad = new THREE.Mesh(this.unitBoxGeo, this.concreteBallastMat);
    foundPad.position.set(0, -0.05, 0);
    foundPad.scale.set(halfWidth * 2.08, 0.14, halfLength * 2.06);
    foundPad.receiveShadow = true;
    towerGroup.add(foundPad);

    // Helper: Build a Galvanized Q-Deck Floor Plate + Red-Iron Perimeter Spandrel I-Beams!
    const addFloorDeck = (
      floorY: number,
      wFrac: number,
      zOffset: number,
      lenFrac: number
    ) => {
      const deckW = halfWidth * 2.0 * wFrac;
      const deckL = halfLength * 2.0 * lenFrac;

      const deckMesh = new THREE.Mesh(this.unitBoxGeo, this.qDeckSteelMat);
      deckMesh.position.set(0, floorY - 0.18, zOffset);
      deckMesh.scale.set(deckW, 0.36, deckL);
      deckMesh.castShadow = true;
      deckMesh.receiveShadow = true;
      towerGroup.add(deckMesh);

      const beamH = 0.68;
      for (const side of [-1, 1]) {
        const sideBeam = new THREE.Mesh(this.unitBoxGeo, this.redIronMat);
        sideBeam.position.set(side * (deckW * 0.5 + 0.18), floorY - 0.34, zOffset);
        sideBeam.scale.set(0.42, beamH, deckL + 0.5);
        sideBeam.castShadow = true;
        towerGroup.add(sideBeam);
      }
      for (const end of [-1, 1]) {
        const endBeam = new THREE.Mesh(this.unitBoxGeo, this.redIronMat);
        endBeam.position.set(0, floorY - 0.34, zOffset + end * (deckL * 0.5 + 0.18));
        endBeam.scale.set(deckW + 0.5, beamH, 0.42);
        endBeam.castShadow = true;
        towerGroup.add(endBeam);
      }
    };

    // Helper: Build a Tilted Plywood Concrete-Pour Formwork Ramp (`yAft -> yFore`)!
    const addFormworkRamp = (
      localX: number,
      zAft: number,
      zFore: number,
      rampHalfW: number,
      yAft: number,
      yFore: number
    ) => {
      const dz = zAft - zFore;
      const dy = yFore - yAft;
      const slopeLen = Math.hypot(dz, dy);
      const pitch = Math.atan2(dy, dz);

      const rampMesh = new THREE.Mesh(this.unitBoxGeo, this.plywoodFormworkMat);
      rampMesh.position.set(localX, (yAft + yFore) * 0.5 - 0.12, (zAft + zFore) * 0.5);
      rampMesh.rotation.x = pitch;
      rampMesh.scale.set(rampHalfW * 2.0, 0.28, slopeLen);
      rampMesh.castShadow = true;
      rampMesh.receiveShadow = true;
      towerGroup.add(rampMesh);

      for (const s of [-1, 1]) {
        const rail = new THREE.Mesh(this.unitBoxGeo, this.redIronMat);
        rail.position.set(
          localX + s * (rampHalfW - 0.18),
          (yAft + yFore) * 0.5 - 0.34,
          (zAft + zFore) * 0.5
        );
        rail.rotation.x = pitch;
        rail.scale.set(0.28, 0.42, slopeLen);
        towerGroup.add(rail);
      }

      ramps.push({
        localX,
        zAft,
        zFore,
        halfWidth: rampHalfW,
        yAft,
        yFore,
      });
    };

    // -------------------------------------------------------------------------
    // BUILD ALL 5 STACKED DRIVABLE FLOORS (`0.0m -> +5.5m -> +11.0m -> +16.5m -> +22.0m`)
    // -------------------------------------------------------------------------

    // LEVEL 2 (`+5.5m` Podium Deck, forward 78% of tower) + Street-to-Level-2 Ramp (`0.0m -> +5.5m` in Starboard Aisle `lx = +11.2m`)!
    const f2Frac = 0.78;
    const f2ZOff = -halfLength * (1.0 - f2Frac);
    const z2AftEdge = f2ZOff + halfLength * f2Frac;
    addFloorDeck(LEVEL_2_PODIUM_Y, 1.0, f2ZOff, f2Frac);

    if (seedSalt >= 0) {
      addFormworkRamp(
        11.2,
        z2AftEdge + 11.8, // Starts cleanly on `0.0m` Street Ground inside the tower approach!
        z2AftEdge - 0.6,
        4.1,
        LEVEL_1_GROUND_Y,
        LEVEL_2_PODIUM_Y
      );
    }

    // LEVEL 3 (`+11.0m` Mid-Frame Girder Deck, forward 58% of tower) + Ramp `Level 2 -> Level 3` (`Center Aisle lx = 0.0m`)!
    const f3Frac = 0.58;
    const f3ZOff = -halfLength * (1.0 - f3Frac);
    const z3AftEdge = f3ZOff + halfLength * f3Frac;
    addFloorDeck(
      LEVEL_3_MID_Y,
      0.97,
      seedSalt < 0 ? 0 : f3ZOff,
      seedSalt < 0 ? 1.0 : f3Frac
    );

    if (seedSalt >= 0) {
      addFormworkRamp(
        0.0,
        z2AftEdge - 0.3,
        z3AftEdge - 0.6,
        4.3,
        LEVEL_2_PODIUM_Y,
        LEVEL_3_MID_Y
      );
    }

    // LEVEL 4 (`+16.5m` Crane-Collar Girder Deck, forward 40% of tower) + Ramp `Level 3 -> Level 4` (`Port Aisle lx = -11.2m`)!
    const f4Frac = 0.4;
    const f4ZOff = -halfLength * (1.0 - f4Frac);
    const z4AftEdge = f4ZOff + halfLength * f4Frac;
    addFloorDeck(LEVEL_4_CRANE_Y, 0.94, f4ZOff, f4Frac);
    addFormworkRamp(
      -11.2,
      seedSalt < 0 ? halfLength - 2.0 : z3AftEdge - 0.3,
      z4AftEdge - 0.6,
      3.9,
      LEVEL_3_MID_Y,
      LEVEL_4_CRANE_Y
    );

    // LEVEL 5 (`+22.0m` Top Penthouse High-Iron Deck, forward 24% of tower) + Ramp `Level 4 -> Level 5` (`lx = +11.2m`) + Roof Chasm Launch Ramp (`lx = 0.0m`)!
    if (maxLevel === 5) {
      const f5Frac = 0.24;
      const f5ZOff = -halfLength * (1.0 - f5Frac);
      const z5AftEdge = f5ZOff + halfLength * f5Frac;
      addFloorDeck(LEVEL_5_ROOF_Y, 0.88, f5ZOff, f5Frac);

      addFormworkRamp(
        11.2,
        z4AftEdge - 0.3,
        z5AftEdge - 0.6,
        3.8,
        LEVEL_4_CRANE_Y,
        LEVEL_5_ROOF_Y
      );

      // Dramatic Tilted Plywood Concrete-Pour Street-Chasm Launch Ramp on Level 5 Roof (`+22.0m -> +24.8m`)!
      addFormworkRamp(
        0.0,
        -halfLength + 10.2,
        -halfLength - 1.5,
        5.2,
        LEVEL_5_ROOF_Y,
        LEVEL_5_ROOF_Y + 2.8
      );
    }

    // -------------------------------------------------------------------------
    // FULL-HEIGHT RIVETED RED-IRON H-COLUMNS (`4 Column Lines -> 3 Wide Driving Aisles: -11.2m, 0.0m, +11.2m!`)
    // -------------------------------------------------------------------------
    const colXs = [-halfWidth + 0.8, -6.2, 6.2, halfWidth - 0.8];
    const colZs = [-halfLength + 2.0, -halfLength * 0.33, halfLength * 0.33, halfLength - 2.0];
    const colTotalH = topFloorY + 5.2 - LEVEL_1_GROUND_Y;
    const colMidY = LEVEL_1_GROUND_Y + colTotalH * 0.5;

    for (let ix = 0; ix < colXs.length; ix++) {
      for (let iz = 0; iz < colZs.length; iz++) {
        const lx = colXs[ix];
        const lz = colZs[iz];

        const colMesh = new THREE.Mesh(this.unitBoxGeo, this.redIronMat);
        colMesh.position.set(lx, colMidY, lz);
        colMesh.scale.set(0.68, colTotalH, 0.68);
        colMesh.castShadow = true;
        towerGroup.add(colMesh);

        // Overhead red-iron tie girder above Level 5 so every level has spacious headroom!
        if (ix < colXs.length - 1) {
          const tieSpan = colXs[ix + 1] - lx;
          const tie = new THREE.Mesh(this.unitBoxGeo, this.redIronMat);
          tie.position.set(lx + tieSpan * 0.5, topFloorY + 4.9, lz);
          tie.scale.set(tieSpan, 0.45, 0.42);
          towerGroup.add(tie);
        }

        // Register interior H-columns (`-6.2m` and `+6.2m`) for 240Hz metallic bumper collisions across all 5 levels!
        if (Math.abs(lx) < halfWidth - 2.0) {
          const wp = this.localToWorldXZ(centerX, centerZ, yaw, lx, lz);
          columns.push({
            worldX: wp.x,
            worldZ: wp.z,
            minY: LEVEL_1_GROUND_Y,
            maxY: topFloorY + 4.5,
            halfSize: 0.44,
          });
        }
      }
    }

    // -------------------------------------------------------------------------
    // SMASHABLE PERIMETER SAFETY BARRIERS AT CHASM LAUNCH EDGES!
    // -------------------------------------------------------------------------
    if (seedSalt >= 0) {
      const barrierFloors = [LEVEL_2_PODIUM_Y, LEVEL_3_MID_Y, LEVEL_4_CRANE_Y];
      if (maxLevel === 5) barrierFloors.push(LEVEL_5_ROOF_Y);

      for (const bFloorY of barrierFloors) {
        for (const bx of [-10.0, 0.0, 10.0]) {
          const bMesh = new THREE.Mesh(this.unitBoxGeo, this.safetyBarrierMat);
          const wp = this.localToWorldXZ(centerX, centerZ, yaw, bx, -halfLength + 0.5);
          bMesh.position.set(wp.x, bFloorY + 0.62, wp.z);
          bMesh.rotation.y = yaw;
          bMesh.scale.set(4.4, 1.15, 0.34);
          bMesh.castShadow = true;
          chunkGroup.add(bMesh);

          barriersOut.push({
            worldX: wp.x,
            worldY: bFloorY + 0.62,
            worldZ: wp.z,
            yaw,
            halfWidth: 2.2,
            smashed: false,
            respawnTimer: 0,
            velX: 0,
            velY: 0,
            velZ: 0,
            rotVelX: 0,
            rotVelZ: 0,
            mesh: bMesh,
          });
        }
      }
    }

    // -------------------------------------------------------------------------
    // LIFTS (`Twin-Mast Exterior Freight Hoist 0m<->22m` + `Hydraulic Scissor Platform Lift`)
    // & COLLAPSING PATH-BLOCKING SCAFFOLDS + BREAKAWAY CANTILEVERED SCAFFOLDS!
    // -------------------------------------------------------------------------
    if (seedSalt >= 0) {
      const hoistSide = seedSalt % 2 === 0 ? -1 : 1;

      // A. Full-Height Exterior Twin-Mast Construction Freight Hoist (`0.0m Street Ground <-> +22.0m Roof`)!
      const hoistWp = this.localToWorldXZ(
        centerX,
        centerZ,
        yaw,
        hoistSide * (halfWidth + 4.35),
        -2.0
      );
      hoistsOut.push(
        this.buildConstructionHoist(
          chunkGroup,
          hoistWp.x,
          hoistWp.z,
          yaw,
          LEVEL_1_GROUND_Y,
          topFloorY,
          seedSalt * 1.9
        )
      );

      // B. Drive-Through Hydraulic Scissor Platform Lift (`Port Street Approach 0.0m <-> +11.0m`)!
      const scissorWp = this.localToWorldXZ(
        centerX,
        centerZ,
        yaw,
        -11.2,
        halfLength + 5.2
      );
      scissorLiftsOut.push(
        this.buildHydraulicScissorLift(
          chunkGroup,
          scissorWp.x,
          scissorWp.z,
          yaw,
          LEVEL_1_GROUND_Y,
          LEVEL_3_MID_Y,
          seedSalt * 2.3 + 0.8
        )
      );

      // C. Collapsing Multi-Story Facade Scaffold on Level 2 (`+5.5m` on Tower A) or Level 3 (`+11.0m` on Tower B)
      //    that buckles and falls across the driving lane onto approaching players!
      const collapseOnLevel3 = seedSalt % 2 === 1;
      const cFloorY = collapseOnLevel3 ? LEVEL_3_MID_Y : LEVEL_2_PODIUM_Y;
      const cSide: 1 | -1 = seedSalt % 2 === 0 ? -1 : 1;
      const cLz = collapseOnLevel3 ? -6.0 : 12.0;
      const cWp = this.localToWorldXZ(
        centerX,
        centerZ,
        yaw,
        cSide * (halfWidth - 1.2),
        cLz
      );
      collapsingScaffoldsOut.push(
        this.buildCollapsingPathScaffold(
          chunkGroup,
          cWp.x,
          cFloorY,
          cWp.z,
          yaw,
          (-cSide) as 1 | -1,
          34.0
        )
      );

      // D. Breakaway Cantilevered High-Iron Scaffolding Bays on the opposite exterior flank (`+16.5m` Crane Tier & `+5.5m` Podium)!
      const scaffSide = -hoistSide;
      for (const bIdx of [0, 1]) {
        const sLz = -halfLength + 6.0 + bIdx * 11.4;
        const sFloorY = bIdx === 0 ? LEVEL_4_CRANE_Y : LEVEL_2_PODIUM_Y;
        const swp = this.localToWorldXZ(
          centerX,
          centerZ,
          yaw,
          scaffSide * (halfWidth + 3.25),
          sLz
        );
        scaffoldsOut.push(
          this.buildBreakawayScaffoldBay(
            chunkGroup,
            swp.x,
            sFloorY + 0.02,
            swp.z,
            yaw,
            scaffSide
          )
        );
      }
    }

    return {
      centerX,
      centerZ,
      yaw,
      halfWidth,
      halfLength,
      level1GroundY: LEVEL_1_GROUND_Y,
      level2PodiumY: LEVEL_2_PODIUM_Y,
      level3MidY: LEVEL_3_MID_Y,
      level4CraneY: LEVEL_4_CRANE_Y,
      level5RoofY: LEVEL_5_ROOF_Y,
      maxLevel,
      ramps,
      columns,
    };
  }

  // ===========================================================================
  // 2. SLEWING 60M YELLOW HAMMERHEAD LATTICE TOWER CRANES (`+16.5m` LEVEL 4)
  // ===========================================================================

  private buildSlewingHammerheadCrane(
    chunkGroup: THREE.Group,
    mastX: number,
    mastZ: number,
    baseYaw: number,
    seed: number
  ): SlewingTowerCraneInstance {
    const jibDeckY = LEVEL_4_CRANE_Y; // +16.5m — aligns seamlessly with Level 4 Crane-Collar Decks!
    const jibLength = 42.0; // 42m forward jib + 18m counter-jib = 60m total hammerhead span!
    const jibHalfWidth = 3.45; // 6.9m wide grated crane boom catwalk!

    // Concrete Street-Level Crane Base Plinth (`at y = 0.0m` Street Ground!) + Vertical Yellow Lattice Mast!
    const basePlinth = new THREE.Mesh(this.unitBoxGeo, this.concreteBallastMat);
    basePlinth.position.set(mastX, 0.55, mastZ);
    basePlinth.scale.set(5.2, 1.1, 5.2);
    basePlinth.castShadow = true;
    basePlinth.receiveShadow = true;
    chunkGroup.add(basePlinth);

    const mastH = jibDeckY;
    const mast = new THREE.Mesh(this.unitBoxGeo, this.craneYellowMat);
    mast.position.set(mastX, mastH * 0.5, mastZ);
    mast.scale.set(2.6, mastH, 2.6);
    mast.castShadow = true;
    chunkGroup.add(mast);

    // Slewing Upper Assembly (`Turntable + Operator Cab + Apex Cathead + Counter-Jib + 42m Forward Jib`)
    const slewGroup = new THREE.Group();
    slewGroup.position.set(mastX, jibDeckY, mastZ);
    slewGroup.rotation.y = baseYaw;
    chunkGroup.add(slewGroup);

    const totalWalkLen = jibLength + 4.5;
    const walkZMid = (-jibLength + 4.5) * 0.5;
    const jibDeck = new THREE.Mesh(this.unitBoxGeo, this.qDeckSteelMat);
    jibDeck.position.set(0, -0.14, walkZMid);
    jibDeck.scale.set(jibHalfWidth * 2.0, 0.28, totalWalkLen);
    jibDeck.castShadow = true;
    jibDeck.receiveShadow = true;
    slewGroup.add(jibDeck);

    for (const side of [-1, 1]) {
      const bottomChord = new THREE.Mesh(this.unitBoxGeo, this.craneYellowMat);
      bottomChord.position.set(side * (jibHalfWidth + 0.22), 0.35, walkZMid);
      bottomChord.scale.set(0.38, 0.72, totalWalkLen);
      slewGroup.add(bottomChord);

      const catLeg = new THREE.Mesh(this.unitBoxGeo, this.craneYellowMat);
      catLeg.position.set(side * 2.6, 5.8, 0);
      catLeg.scale.set(0.55, 11.6, 0.55);
      slewGroup.add(catLeg);

      const dy = 10.9;
      const dz = jibLength * 0.85;
      const stayLen = Math.hypot(dy, dz);
      const stay = new THREE.Mesh(this.unitBoxGeo, this.darkCableMat);
      stay.position.set(side * 2.6, 5.95, -dz * 0.5);
      stay.rotation.x = Math.atan2(dy, dz);
      stay.scale.set(0.14, 0.14, stayLen);
      slewGroup.add(stay);
    }

    const catCross = new THREE.Mesh(this.unitBoxGeo, this.craneYellowMat);
    catCross.position.set(0, 11.4, 0);
    catCross.scale.set(5.8, 0.65, 0.85);
    slewGroup.add(catCross);

    const redBeacon = new THREE.Mesh(this.beaconSphereGeo, this.faaRedBeaconMat);
    redBeacon.position.set(0, 12.15, 0);
    slewGroup.add(redBeacon);

    // Side-Mounted Glass Crane Operator Cab (`offset at x = +4.9m` so roadway stays 100% clear!)
    const cab = new THREE.Mesh(this.unitBoxGeo, this.craneYellowMat);
    cab.position.set(4.9, 1.8, -1.5);
    cab.scale.set(2.4, 2.8, 3.4);
    slewGroup.add(cab);

    const cabWin = new THREE.Mesh(this.unitBoxGeo, this.cabGlassMat);
    cabWin.position.set(4.9, 1.9, -3.25);
    cabWin.scale.set(2.0, 1.6, 0.16);
    slewGroup.add(cabWin);

    // 18m Overhead Counter-Jib (`elevated at y = +5.4m` so cars board the rear jib deck cleanly underneath!)
    for (const side of [-2.4, 2.4]) {
      const cArm = new THREE.Mesh(this.unitBoxGeo, this.craneYellowMat);
      cArm.position.set(side, 5.4, 9.5);
      cArm.scale.set(0.45, 0.65, 19.0);
      slewGroup.add(cArm);
    }
    for (let b = 0; b < 4; b++) {
      const slab = new THREE.Mesh(this.unitBoxGeo, this.concreteBallastMat);
      slab.position.set(0, 6.2, 12.5 + b * 1.45);
      slab.scale.set(4.6, 2.4, 1.25);
      slab.castShadow = true;
      slewGroup.add(slab);
    }

    return {
      mastX,
      mastZ,
      jibDeckY,
      baseYaw,
      slewAmpYaw: 0.34,
      slewFreq: 0.52,
      slewPhase: seed * 1.37,
      liveYaw: baseYaw,
      liveAngularVelYaw: 0,
      jibLength,
      jibHalfWidth,
      slewGroup,
    };
  }

  // ===========================================================================
  // 3. SWINGING CABLE-SLUNG RED-IRON I-BEAM BUNDLES (`+11.0m` LEVEL 3 BRIDGE)
  // ===========================================================================

  private buildSwingingGirderBundle(
    chunkGroup: THREE.Group,
    anchorX: number,
    centerZ: number,
    yaw: number,
    phase: number
  ): SwingingGirderBundleInstance {
    const anchorY = LEVEL_5_ROOF_Y + 14.0;
    const baseDeckY = LEVEL_3_MID_Y + 0.15;
    const halfWidth = 3.75;
    const halfLength = 9.2;

    const cableLen = anchorY - baseDeckY;

    const cableGroup = new THREE.Group();
    cableGroup.position.set(anchorX, anchorY, centerZ);
    cableGroup.rotation.y = yaw;
    chunkGroup.add(cableGroup);

    const spreader = new THREE.Mesh(this.unitBoxGeo, this.craneYellowMat);
    spreader.position.set(0, -cableLen * 0.45, 0);
    spreader.scale.set(halfWidth * 1.7, 0.55, 0.85);
    cableGroup.add(spreader);

    for (const sx of [-halfWidth * 0.78, halfWidth * 0.78]) {
      for (const sz of [-halfLength * 0.58, halfLength * 0.58]) {
        const rope = new THREE.Mesh(this.cylGeo, this.darkCableMat);
        rope.position.set(sx * 0.65, -cableLen * 0.5, sz * 0.55);
        rope.scale.set(0.11, cableLen, 0.11);
        cableGroup.add(rope);
      }
    }

    const bundleGroup = new THREE.Group();
    bundleGroup.position.set(anchorX, baseDeckY, centerZ);
    bundleGroup.rotation.y = yaw;
    chunkGroup.add(bundleGroup);

    const topPlate = new THREE.Mesh(this.unitBoxGeo, this.qDeckSteelMat);
    topPlate.position.set(0, -0.1, 0);
    topPlate.scale.set(halfWidth * 2.0, 0.2, halfLength * 2.0);
    topPlate.castShadow = true;
    topPlate.receiveShadow = true;
    bundleGroup.add(topPlate);

    for (let g = -2; g <= 2; g++) {
      const gx = g * 1.62;
      const web = new THREE.Mesh(this.unitBoxGeo, this.redIronMat);
      web.position.set(gx, -0.58, 0);
      web.scale.set(0.24, 0.78, halfLength * 2.04);
      web.castShadow = true;
      bundleGroup.add(web);

      const botFlange = new THREE.Mesh(this.unitBoxGeo, this.redIronMat);
      botFlange.position.set(gx, -0.96, 0);
      botFlange.scale.set(0.66, 0.14, halfLength * 2.04);
      bundleGroup.add(botFlange);
    }

    return {
      anchorX,
      anchorY,
      centerZ,
      baseDeckY,
      yaw,
      swingAmpX: 6.0,
      swingFreq: 0.92,
      swingPhase: phase,
      halfWidth,
      halfLength,
      liveX: anchorX,
      liveY: baseDeckY,
      liveRoll: 0,
      liveVelX: 0,
      bundleGroup,
      cableGroup,
    };
  }

  // ===========================================================================
  // 4. CRANES SWINGING HEAVY CABLES, EQUIPMENT & SLUNG LOADS AS OBSTACLES!
  // ===========================================================================

  private buildCraneSwingingObstacle(
    chunkGroup: THREE.Group,
    archetype: CraneLoadArchetype,
    anchorX: number,
    anchorY: number,
    anchorZ: number,
    baseLoadY: number,
    yaw: number,
    swingAmpX: number,
    swingFreq: number,
    swingPhase: number
  ): CraneSwingingObstacle {
    const cableLen = Math.max(8.0, anchorY - baseLoadY);

    // Overhead yellow crane trolley/gantry beam anchor so players clearly read the cable pendulum arc!
    const trolleyBeam = new THREE.Mesh(this.unitBoxGeo, this.craneYellowMat);
    trolleyBeam.position.set(anchorX, anchorY + 0.45, anchorZ);
    trolleyBeam.rotation.y = yaw;
    trolleyBeam.scale.set(3.2, 0.9, 2.2);
    chunkGroup.add(trolleyBeam);

    const pendulumGroup = new THREE.Group();
    pendulumGroup.position.set(anchorX, anchorY, anchorZ);
    pendulumGroup.rotation.y = yaw;
    chunkGroup.add(pendulumGroup);

    // Twin taut steel crane hoist cables plunging down to the yellow/black pulley hook block!
    for (const cxOff of [-0.28, 0.28]) {
      const cable = new THREE.Mesh(this.cylGeo, this.darkCableMat);
      cable.position.set(cxOff, -(cableLen - 1.4) * 0.5, 0);
      cable.scale.set(0.11, cableLen - 1.4, 0.11);
      pendulumGroup.add(cable);
    }

    const loadGroup = new THREE.Group();
    loadGroup.position.set(anchorX, baseLoadY, anchorZ);
    loadGroup.rotation.y = yaw;
    chunkGroup.add(loadGroup);

    // Heavy Yellow/Black Crane Pulley Hook Block right above the slung equipment!
    const hookBlock = new THREE.Mesh(this.unitBoxGeo, this.craneYellowMat);
    hookBlock.position.set(0, 1.85, 0);
    hookBlock.scale.set(0.95, 1.05, 0.72);
    hookBlock.castShadow = true;
    loadGroup.add(hookBlock);

    let hitRadius = 2.1;
    let halfHeight = 1.65;

    if (archetype === 'CONCRETE_KIBBLE_BUCKET') {
      // 4-Ton Conical Orange Concrete-Pour Kibble Bucket + Discharge Chute & Bail Ring!
      const upperDrum = new THREE.Mesh(this.cylGeo, this.safetyOrangeMat);
      upperDrum.position.set(0, 0.45, 0);
      upperDrum.scale.set(2.5, 1.5, 2.5);
      upperDrum.castShadow = true;
      loadGroup.add(upperDrum);

      const coneHopper = new THREE.Mesh(this.coneGeo, this.safetyOrangeMat);
      coneHopper.position.set(0, -0.75, 0);
      coneHopper.rotation.x = Math.PI;
      coneHopper.scale.set(2.5, 1.35, 2.5);
      coneHopper.castShadow = true;
      loadGroup.add(coneHopper);

      const rimBand = new THREE.Mesh(this.cylGeo, this.craneYellowMat);
      rimBand.position.set(0, 1.15, 0);
      rimBand.scale.set(2.65, 0.24, 2.65);
      loadGroup.add(rimBand);

      hitRadius = 1.85;
      halfHeight = 1.75;
    } else if (archetype === 'GENERATOR_HVAC_SKID') {
      // Heavy Caged Diesel Site Generator / Chiller Equipment Skid on 4-Point Spreader Chains!
      const skidBase = new THREE.Mesh(this.unitBoxGeo, this.darkCableMat);
      skidBase.position.set(0, -0.95, 0);
      skidBase.scale.set(3.8, 0.32, 2.3);
      loadGroup.add(skidBase);

      const genBody = new THREE.Mesh(this.unitBoxGeo, this.craneYellowMat);
      genBody.position.set(0, 0.05, 0);
      genBody.scale.set(3.4, 1.75, 2.0);
      genBody.castShadow = true;
      loadGroup.add(genBody);

      const radiator = new THREE.Mesh(this.unitBoxGeo, this.safetyBarrierMat);
      radiator.position.set(0, 0.1, -1.04);
      radiator.scale.set(2.6, 1.25, 0.12);
      loadGroup.add(radiator);

      const exhaustStack = new THREE.Mesh(this.cylGeo, this.darkCableMat);
      exhaustStack.position.set(1.1, 1.25, 0.45);
      exhaustStack.scale.set(0.28, 0.9, 0.28);
      loadGroup.add(exhaustStack);

      hitRadius = 2.25;
      halfHeight = 1.7;
    } else {
      // 'STEEL_PIPE_BUNDLE': Slung Bundle of 7m Galvanized Conduit Pipes & Red-Iron Spreader Bar!
      const spreader = new THREE.Mesh(this.unitBoxGeo, this.redIronMat);
      spreader.position.set(0, 1.1, 0);
      spreader.scale.set(0.65, 0.42, 4.6);
      loadGroup.add(spreader);

      const pipeOffsets = [
        [-0.55, -0.35],
        [0.55, -0.35],
        [0.0, -0.35],
        [-0.32, 0.22],
        [0.32, 0.22],
      ];
      for (const [px, py] of pipeOffsets) {
        const pipe = new THREE.Mesh(this.cylGeo, this.scaffoldTubeMat);
        pipe.position.set(px, py, 0);
        pipe.rotation.x = Math.PI * 0.5;
        pipe.scale.set(0.54, 6.4, 0.54);
        pipe.castShadow = true;
        loadGroup.add(pipe);
      }

      for (const sz of [-2.1, 2.1]) {
        const strap = new THREE.Mesh(this.unitBoxGeo, this.safetyOrangeMat);
        strap.position.set(0, -0.05, sz);
        strap.scale.set(1.75, 1.25, 0.26);
        loadGroup.add(strap);
      }

      hitRadius = 2.4;
      halfHeight = 1.65;
    }

    return {
      archetype,
      anchorX,
      anchorY,
      anchorZ,
      baseLoadY,
      yaw,
      swingAmpX,
      swingFreq,
      swingPhase,
      hitRadius,
      halfHeight,
      liveX: anchorX,
      liveY: baseLoadY,
      liveZ: anchorZ,
      liveVelX: 0,
      pendulumGroup,
      loadGroup,
      hitCooldown: 0,
    };
  }

  // ===========================================================================
  // 5. COLLAPSING PATH-BLOCKING SCAFFOLDS & BREAKAWAY CANTILEVERED BAYS
  // ===========================================================================

  private buildCollapsingPathScaffold(
    chunkGroup: THREE.Group,
    hingeX: number,
    hingeY: number,
    hingeZ: number,
    yaw: number,
    fallDirLocalX: 1 | -1,
    triggerDist: number
  ): CollapsingPathScaffold {
    const towerHeight = 9.8; // Topples 9.8m sideways right across the driving lane!
    const halfLengthZ = 4.6; // 9.2m along Z!
    const frameDepthX = 2.2;

    const pivotGroup = new THREE.Group();
    pivotGroup.position.set(hingeX, hingeY, hingeZ);
    pivotGroup.rotation.y = yaw;
    chunkGroup.add(pivotGroup);

    // 4 Vertical Galvanized Scaffold Standards (`0 -> +9.8m`)
    const xCols = [0, fallDirLocalX * frameDepthX];
    const zCols = [-halfLengthZ + 0.3, 0, halfLengthZ - 0.3];
    for (const lx of xCols) {
      for (const lz of zCols) {
        const pole = new THREE.Mesh(this.cylGeo, this.scaffoldTubeMat);
        pole.position.set(lx, towerHeight * 0.5, lz);
        pole.scale.set(0.18, towerHeight, 0.18);
        pole.castShadow = true;
        pivotGroup.add(pole);
      }
    }

    // 3 Tiers of Wooden Walk-Planks (`+3.1m`, `+6.2m`, `+9.3m`) + Safety-Orange Diagonal Braces!
    for (const tierY of [3.1, 6.2, 9.3]) {
      const plankDeck = new THREE.Mesh(this.unitBoxGeo, this.scaffoldPlankMat);
      plankDeck.position.set(fallDirLocalX * frameDepthX * 0.5, tierY, 0);
      plankDeck.scale.set(frameDepthX + 0.35, 0.22, halfLengthZ * 2.0);
      plankDeck.castShadow = true;
      plankDeck.receiveShadow = true;
      pivotGroup.add(plankDeck);

      const safetyToeboard = new THREE.Mesh(this.unitBoxGeo, this.safetyBarrierMat);
      safetyToeboard.position.set(fallDirLocalX * (frameDepthX + 0.12), tierY + 0.52, 0);
      safetyToeboard.scale.set(0.14, 0.85, halfLengthZ * 2.0);
      pivotGroup.add(safetyToeboard);
    }

    // Bright Safety-Orange Cross-Brace Bars so players spot the unstable scaffold from 80m away!
    for (const braceY of [1.6, 4.7, 7.8]) {
      const diag = new THREE.Mesh(this.unitBoxGeo, this.safetyOrangeMat);
      diag.position.set(fallDirLocalX * (frameDepthX + 0.08), braceY, 0);
      diag.rotation.x = 0.34;
      diag.scale.set(0.12, 0.16, halfLengthZ * 1.9);
      pivotGroup.add(diag);
    }

    // Top Warning Beacon on the Scaffold Crown
    const warnOrb = new THREE.Mesh(this.beaconSphereGeo, this.faaRedBeaconMat);
    warnOrb.position.set(fallDirLocalX * frameDepthX, towerHeight + 0.35, 0);
    pivotGroup.add(warnOrb);

    return {
      hingeX,
      hingeY,
      hingeZ,
      yaw,
      fallDirLocalX,
      towerHeight,
      halfLengthZ,
      triggerDist,
      state: 'STANDING',
      tiltAngle: 0,
      angularVel: 0,
      blockTimer: 0,
      slammedPlayerThisCycle: false,
      pivotGroup,
    };
  }

  private buildBreakawayScaffoldBay(
    chunkGroup: THREE.Group,
    worldX: number,
    baseWorldY: number,
    worldZ: number,
    yaw: number,
    sideSign: number
  ): BreakawayScaffoldBay {
    const halfWidth = 3.2;
    const halfLength = 5.6;

    const group = new THREE.Group();
    group.position.set(worldX, baseWorldY, worldZ);
    group.rotation.y = yaw;
    chunkGroup.add(group);

    for (let p = -2; p <= 2; p++) {
      const plank = new THREE.Mesh(this.unitBoxGeo, this.scaffoldPlankMat);
      plank.position.set(p * 1.24, -0.1, 0);
      plank.scale.set(1.12, 0.2, halfLength * 1.96);
      plank.castShadow = true;
      plank.receiveShadow = true;
      group.add(plank);
    }

    for (const sz of [-halfLength * 0.68, halfLength * 0.68]) {
      const brace = new THREE.Mesh(this.unitBoxGeo, this.craneYellowMat);
      brace.position.set(-sideSign * 0.4, -1.35, sz);
      brace.rotation.z = sideSign * 0.58;
      brace.scale.set(halfWidth * 1.85, 0.22, 0.24);
      group.add(brace);
    }

    const rail = new THREE.Mesh(this.unitBoxGeo, this.craneYellowMat);
    rail.position.set(sideSign * (halfWidth - 0.12), 0.55, 0);
    rail.scale.set(0.14, 1.1, halfLength * 1.95);
    group.add(rail);

    return {
      worldX,
      baseWorldY,
      worldZ,
      yaw,
      halfWidth,
      halfLength,
      state: 'INTACT',
      timer: 0,
      sagDropY: 0,
      fallVelY: 0,
      group,
    };
  }

  // ===========================================================================
  // 6. LIFTS: TWIN-MAST EXTERIOR FREIGHT HOIST & HYDRAULIC SCISSOR LIFT
  // ===========================================================================

  private buildConstructionHoist(
    chunkGroup: THREE.Group,
    worldX: number,
    worldZ: number,
    yaw: number,
    minY: number,
    maxY: number,
    phase: number
  ): ConstructionHoistInstance {
    const halfWidth = 4.2;
    const halfLength = 6.6;

    // Grounded Twin Lattice Guide Masts (`from y = 0.0m Street Ground up to maxY + 6.0m`)!
    const mastGroup = new THREE.Group();
    mastGroup.position.set(worldX, 0, worldZ);
    mastGroup.rotation.y = yaw;
    chunkGroup.add(mastGroup);

    const mastTopY = maxY + 6.0;
    const mastH = mastTopY - LEVEL_1_GROUND_Y;
    for (const sz of [-halfLength - 0.55, halfLength + 0.55]) {
      const mMesh = new THREE.Mesh(this.unitBoxGeo, this.redIronMat);
      mMesh.position.set(0, LEVEL_1_GROUND_Y + mastH * 0.5, sz);
      mMesh.scale.set(1.15, mastH, 0.95);
      mMesh.castShadow = true;
      mastGroup.add(mMesh);
    }

    // Ground-Level Drive-On Loading Apron (`y = 0.0m`)!
    const loadPad = new THREE.Mesh(this.unitBoxGeo, this.concreteBallastMat);
    loadPad.position.set(0, 0.03, 0);
    loadPad.scale.set(halfWidth * 2.15, 0.08, halfLength * 2.35);
    mastGroup.add(loadPad);

    const cageGroup = new THREE.Group();
    cageGroup.position.set(worldX, minY, worldZ);
    cageGroup.rotation.y = yaw;
    chunkGroup.add(cageGroup);

    const floor = new THREE.Mesh(this.unitBoxGeo, this.qDeckSteelMat);
    floor.position.set(0, -0.18, 0);
    floor.scale.set(halfWidth * 2.0, 0.36, halfLength * 2.0);
    floor.castShadow = true;
    floor.receiveShadow = true;
    cageGroup.add(floor);

    // Fore & Aft Hinged Yellow Loading Ramps on the Freight Hoist Cage!
    for (const end of [-1, 1]) {
      const lip = new THREE.Mesh(this.unitBoxGeo, this.craneYellowMat);
      lip.position.set(0, -0.12, end * (halfLength + 0.85));
      lip.rotation.x = end * 0.14;
      lip.scale.set(halfWidth * 1.9, 0.18, 1.75);
      cageGroup.add(lip);
    }

    for (const sx of [-halfWidth + 0.18, halfWidth - 0.18]) {
      const wall = new THREE.Mesh(this.unitBoxGeo, this.craneYellowMat);
      wall.position.set(sx, 0.85, 0);
      wall.scale.set(0.24, 1.7, halfLength * 1.95);
      cageGroup.add(wall);
    }

    const indicator = new THREE.Mesh(this.beaconSphereGeo, this.liftGreenBeaconMat);
    indicator.position.set(0, 2.1, -halfLength + 0.25);
    cageGroup.add(indicator);

    return {
      worldX,
      worldZ,
      yaw,
      halfWidth,
      halfLength: halfLength + 0.85,
      minY,
      maxY,
      period: 18.5,
      phase,
      liveY: minY,
      liveVelY: 0,
      cageGroup,
    };
  }

  private buildHydraulicScissorLift(
    chunkGroup: THREE.Group,
    worldX: number,
    worldZ: number,
    yaw: number,
    minY: number,
    maxY: number,
    phase: number
  ): ScissorLiftInstance {
    const halfWidth = 3.85;
    const halfLength = 5.8;

    // Grounded Base Frame (`at minY`) + Animated X-Scissor Arms!
    const baseGroup = new THREE.Group();
    baseGroup.position.set(worldX, minY, worldZ);
    baseGroup.rotation.y = yaw;
    chunkGroup.add(baseGroup);

    const baseFrame = new THREE.Mesh(this.unitBoxGeo, this.darkCableMat);
    baseFrame.position.set(0, 0.08, 0);
    baseFrame.scale.set(halfWidth * 1.95, 0.18, halfLength * 1.95);
    baseGroup.add(baseFrame);

    const armLen = Math.hypot(maxY - minY + 0.5, halfLength * 1.55);
    const scissorArmA = new THREE.Mesh(this.unitBoxGeo, this.craneYellowMat);
    scissorArmA.scale.set(halfWidth * 1.65, 0.34, armLen);
    baseGroup.add(scissorArmA);

    const scissorArmB = new THREE.Mesh(this.unitBoxGeo, this.safetyOrangeMat);
    scissorArmB.scale.set(halfWidth * 1.45, 0.34, armLen);
    baseGroup.add(scissorArmB);

    // Moving Scissor Lift Platform Deck!
    const deckGroup = new THREE.Group();
    deckGroup.position.set(worldX, minY + 0.25, worldZ);
    deckGroup.rotation.y = yaw;
    chunkGroup.add(deckGroup);

    const deckMesh = new THREE.Mesh(this.unitBoxGeo, this.qDeckSteelMat);
    deckMesh.position.set(0, -0.16, 0);
    deckMesh.scale.set(halfWidth * 2.0, 0.32, halfLength * 2.0);
    deckMesh.castShadow = true;
    deckMesh.receiveShadow = true;
    deckGroup.add(deckMesh);

    for (const end of [-1, 1]) {
      const rampLip = new THREE.Mesh(this.unitBoxGeo, this.plywoodFormworkMat);
      rampLip.position.set(0, -0.12, end * (halfLength + 0.95));
      rampLip.rotation.x = end * 0.15;
      rampLip.scale.set(halfWidth * 1.92, 0.18, 1.95);
      deckGroup.add(rampLip);
    }

    for (const sx of [-halfWidth + 0.16, halfWidth - 0.16]) {
      const rail = new THREE.Mesh(this.unitBoxGeo, this.craneYellowMat);
      rail.position.set(sx, 0.58, 0);
      rail.scale.set(0.2, 1.15, halfLength * 1.92);
      deckGroup.add(rail);
    }

    const greenOrb = new THREE.Mesh(this.beaconSphereGeo, this.liftGreenBeaconMat);
    greenOrb.position.set(halfWidth - 0.16, 1.45, -halfLength + 0.35);
    deckGroup.add(greenOrb);

    return {
      worldX,
      worldZ,
      yaw,
      halfWidth,
      halfLength: halfLength + 0.95,
      minY,
      maxY,
      period: 14.0,
      phase,
      liveY: minY,
      liveVelY: 0,
      deckGroup,
      scissorArmA,
      scissorArmB,
    };
  }

  // ===========================================================================
  // 7. GROUND-ANCHORED METROPOLIS SKYLINE BUILDINGS FLANKING THE STREET
  // ===========================================================================

  private buildStreetSkylineBackdrop(
    chunkGroup: THREE.Group,
    chunkIndex: number,
    zStart: number,
    zLength: number,
    sampleCourseX: (z: number) => number
  ): void {
    const rng = mulberry32(((chunkIndex + 511) * 2654435761) >>> 0);
    const towerCount = 10;
    const towerInst = new THREE.InstancedMesh(
      this.unitBoxGeo,
      this.distantSkylineMat,
      towerCount
    );
    const beaconInst = new THREE.InstancedMesh(
      this.beaconSphereGeo,
      this.faaRedBeaconMat,
      towerCount
    );

    for (let i = 0; i < towerCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const z = zStart - ((i + 0.5) / towerCount) * zLength + (rng() - 0.5) * 8.0;
      const cx = sampleCourseX(z);
      const x = cx + side * lerp(58.0, 128.0, rng());
      const w = lerp(16.0, 30.0, rng());
      const d = lerp(16.0, 30.0, rng());
      const h = lerp(38.0, 96.0, rng()); // Anchored cleanly at `y = 0.0m` Street Ground!

      this._dummy.position.set(x, h * 0.5, z);
      this._dummy.rotation.set(0, (rng() - 0.5) * 0.18, 0);
      this._dummy.scale.set(w, h, d);
      this._dummy.updateMatrix();
      towerInst.setMatrixAt(i, this._dummy.matrix);

      this._dummy.position.set(x, h + 0.75, z);
      this._dummy.rotation.set(0, 0, 0);
      this._dummy.scale.setScalar(1.3);
      this._dummy.updateMatrix();
      beaconInst.setMatrixAt(i, this._dummy.matrix);
    }

    towerInst.instanceMatrix.needsUpdate = true;
    beaconInst.instanceMatrix.needsUpdate = true;
    chunkGroup.add(towerInst);
    chunkGroup.add(beaconInst);
  }

  // ===========================================================================
  // COORDINATE TRANSFORM HELPERS
  // ===========================================================================

  private localToWorldXZ(
    cx: number,
    cz: number,
    yaw: number,
    lx: number,
    lz: number
  ): { x: number; z: number } {
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    return {
      x: cx + lx * cosY + lz * sinY,
      z: cz - lx * sinY + lz * cosY,
    };
  }

  private worldToLocalXZ(
    cx: number,
    cz: number,
    yaw: number,
    wx: number,
    wz: number
  ): { lx: number; lz: number } {
    const dx = wx - cx;
    const dz = wz - cz;
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    return {
      lx: dx * cosY - dz * sinY,
      lz: dx * sinY + dz * cosY,
    };
  }

  // ===========================================================================
  // LIVE 240HZ MULTI-LEVEL SURFACE SAMPLER + VELOCITY + COLLISIONS & OBSTACLES
  // ===========================================================================

  public sampleLiveSkyscraperSurface(
    data: SkyscraperRigChunkData,
    x: number,
    z: number,
    referenceY?: number
  ): { active: boolean; height: number; waterDepth: number } {
    let bestH = -999.0;
    let found = false;

    // 5-Level `referenceY` Tier Filter (`5.5m` story spacing: `0.0m, +5.5m, +11.0m, +16.5m, +22.0m`):
    // Prevents tires on lower levels (including `0.0m` Street Ground!) from snapping up to overhead floors,
    // while seamlessly tracking continuous climbs up every Formwork Ramp, Freight Hoist, and Scissor Lift!
    const acceptTier = (candidateY: number): boolean => {
      if (candidateY <= 0.65 || referenceY === undefined) return true;
      return referenceY >= candidateY - 0.95;
    };

    // 1. 5-Level Red-Iron Skyscraper Decks & Plywood Formwork Ramps!
    for (let i = 0; i < data.towers.length; i++) {
      const tw = data.towers[i];
      if (Math.abs(z - tw.centerZ) > tw.halfLength + 18.0) continue;

      const loc = this.worldToLocalXZ(tw.centerX, tw.centerZ, tw.yaw, x, z);
      if (Math.abs(loc.lx) > tw.halfWidth + 1.0) continue;

      // Formwork & Street-to-Podium Ramps (`checked across extended lz for street ramp!`)
      for (let r = 0; r < tw.ramps.length; r++) {
        const rm = tw.ramps[r];
        if (
          Math.abs(loc.lx - rm.localX) <= rm.halfWidth &&
          loc.lz <= rm.zAft + 0.5 &&
          loc.lz >= rm.zFore - 0.5
        ) {
          const t = clamp((rm.zAft - loc.lz) / Math.max(0.1, rm.zAft - rm.zFore), 0, 1);
          const ry = lerp(rm.yAft, rm.yFore, t);
          if (acceptTier(ry) && ry > bestH) {
            bestH = ry;
            found = true;
          }
        }
      }

      if (Math.abs(loc.lz) > tw.halfLength + 0.6) continue;

      // Level 2 Podium (`+5.5m`, forward 78%)
      const f2Frac = 0.78;
      const f2ZOff = -tw.halfLength * (1.0 - f2Frac);
      const f2HalfL = tw.halfLength * f2Frac;
      if (
        Math.abs(loc.lx) <= tw.halfWidth &&
        Math.abs(loc.lz - f2ZOff) <= f2HalfL + 0.45 &&
        acceptTier(tw.level2PodiumY) &&
        tw.level2PodiumY > bestH
      ) {
        bestH = tw.level2PodiumY;
        found = true;
      }

      // Level 3 Mid-Deck (`+11.0m`, forward 58% or full on starter tower)
      const isStarter = data.chunkIndex < 0;
      const f3Frac = isStarter ? 1.0 : 0.58;
      const f3ZOff = isStarter ? 0 : -tw.halfLength * (1.0 - f3Frac);
      const f3HalfL = tw.halfLength * f3Frac;
      if (
        Math.abs(loc.lx) <= tw.halfWidth * 0.97 &&
        Math.abs(loc.lz - f3ZOff) <= f3HalfL + 0.45 &&
        acceptTier(tw.level3MidY) &&
        tw.level3MidY > bestH
      ) {
        bestH = tw.level3MidY;
        found = true;
      }

      // Level 4 Crane-Collar Deck (`+16.5m`, forward 40%)
      const f4Frac = 0.4;
      const f4ZOff = -tw.halfLength * (1.0 - f4Frac);
      const f4HalfL = tw.halfLength * f4Frac;
      if (
        Math.abs(loc.lx) <= tw.halfWidth * 0.94 &&
        Math.abs(loc.lz - f4ZOff) <= f4HalfL + 0.45 &&
        acceptTier(tw.level4CraneY) &&
        tw.level4CraneY > bestH
      ) {
        bestH = tw.level4CraneY;
        found = true;
      }

      // Level 5 Penthouse Roof Deck (`+22.0m`, forward 24%)
      if (tw.maxLevel === 5) {
        const f5Frac = 0.24;
        const f5ZOff = -tw.halfLength * (1.0 - f5Frac);
        const f5HalfL = tw.halfLength * f5Frac;
        if (
          Math.abs(loc.lx) <= tw.halfWidth * 0.88 &&
          Math.abs(loc.lz - f5ZOff) <= f5HalfL + 0.45 &&
          acceptTier(tw.level5RoofY) &&
          tw.level5RoofY > bestH
        ) {
          bestH = tw.level5RoofY;
          found = true;
        }
      }
    }

    // 2. Rotating 60m Yellow Hammerhead Lattice Tower Crane Jibs (`+16.5m` Level 4 Tier)!
    for (let i = 0; i < data.towerCranes.length; i++) {
      const cr = data.towerCranes[i];
      if (Math.abs(z - cr.mastZ) > cr.jibLength + 8.0) continue;
      const loc = this.worldToLocalXZ(cr.mastX, cr.mastZ, cr.liveYaw, x, z);
      if (
        Math.abs(loc.lx) <= cr.jibHalfWidth &&
        loc.lz <= 4.5 &&
        loc.lz >= -cr.jibLength - 0.5
      ) {
        if (acceptTier(cr.jibDeckY) && cr.jibDeckY > bestH) {
          bestH = cr.jibDeckY;
          found = true;
        }
      }
    }

    // 3. Swinging Cable-Slung Red-Iron I-Beam Bundles (`+11.0m` Level 3 Tier)!
    for (let i = 0; i < data.swingingGirders.length; i++) {
      const gb = data.swingingGirders[i];
      if (Math.abs(z - gb.centerZ) > gb.halfLength + 6.0) continue;
      const loc = this.worldToLocalXZ(gb.liveX, gb.centerZ, gb.yaw, x, z);
      if (Math.abs(loc.lx) <= gb.halfWidth && Math.abs(loc.lz) <= gb.halfLength + 0.5) {
        const bankedY = gb.liveY - Math.sin(gb.liveRoll) * loc.lx;
        if (acceptTier(bankedY) && bankedY > bestH) {
          bestH = bankedY;
          found = true;
        }
      }
    }

    // 4. Cycling Twin-Mast Exterior Construction Freight Hoists (`0.0m <-> +22.0m`)!
    const acceptLiftTier = (candidateY: number): boolean => {
      if (candidateY <= 0.8 || referenceY === undefined) return true;
      return referenceY >= candidateY - 2.2;
    };

    for (let i = 0; i < data.hoists.length; i++) {
      const hs = data.hoists[i];
      if (Math.abs(z - hs.worldZ) > hs.halfLength + 3.0) continue;
      const loc = this.worldToLocalXZ(hs.worldX, hs.worldZ, hs.yaw, x, z);
      if (Math.abs(loc.lx) <= hs.halfWidth && Math.abs(loc.lz) <= hs.halfLength + 0.5) {
        if (acceptLiftTier(hs.liveY) && hs.liveY > bestH) {
          bestH = hs.liveY;
          found = true;
        }
      }
    }

    // 5. Cycling Hydraulic Scissor Platform Lifts (`0.0m <-> +11.0m`)!
    for (let i = 0; i < data.scissorLifts.length; i++) {
      const sl = data.scissorLifts[i];
      if (Math.abs(z - sl.worldZ) > sl.halfLength + 3.0) continue;
      const loc = this.worldToLocalXZ(sl.worldX, sl.worldZ, sl.yaw, x, z);
      if (Math.abs(loc.lx) <= sl.halfWidth && Math.abs(loc.lz) <= sl.halfLength + 0.5) {
        if (acceptLiftTier(sl.liveY) && sl.liveY > bestH) {
          bestH = sl.liveY;
          found = true;
        }
      }
    }

    // 6. Breakaway Cantilevered Scaffolding Planks (`active until SNAPPED!`)!
    for (let i = 0; i < data.scaffolds.length; i++) {
      const sc = data.scaffolds[i];
      if (sc.state === 'SNAPPED') continue;
      if (Math.abs(z - sc.worldZ) > sc.halfLength + 2.5) continue;
      const loc = this.worldToLocalXZ(sc.worldX, sc.worldZ, sc.yaw, x, z);
      if (Math.abs(loc.lx) <= sc.halfWidth && Math.abs(loc.lz) <= sc.halfLength + 0.4) {
        const sy = sc.baseWorldY + sc.sagDropY;
        if (acceptTier(sy) && sy > bestH) {
          bestH = sy;
          found = true;
        }
      }
    }

    if (found) {
      return { active: true, height: bestH, waterDepth: 0 };
    }

    // Otherwise fall cleanly onto Level 1 (`y = 0.0m`) Drivable Street & Construction Ground!
    return { active: false, height: LEVEL_1_GROUND_Y, waterDepth: 0 };
  }

  /**
   * Feeds live `ω × r` Slewing Tower-Crane Jib velocity, Swinging I-Beam Bundle pendulum velocity,
   * AND Twin-Mast Hoist / Hydraulic Scissor Lift vertical velocity into the 240Hz physics & HUD!
   */
  public sampleSurfaceVelocityInChunk(
    data: SkyscraperRigChunkData,
    x: number,
    z: number,
    outVel: THREE.Vector3
  ): boolean {
    // 1. Slewing 60m Yellow Hammerhead Tower Crane Jib (`ω × r`)!
    for (let i = 0; i < data.towerCranes.length; i++) {
      const cr = data.towerCranes[i];
      if (Math.abs(z - cr.mastZ) > cr.jibLength + 8.0) continue;
      const loc = this.worldToLocalXZ(cr.mastX, cr.mastZ, cr.liveYaw, x, z);
      if (
        Math.abs(loc.lx) <= cr.jibHalfWidth &&
        loc.lz <= 4.5 &&
        loc.lz >= -cr.jibLength - 0.5
      ) {
        const cosY = Math.cos(cr.liveYaw);
        const sinY = Math.sin(cr.liveYaw);
        const w = cr.liveAngularVelYaw;
        outVel.set(
          (-loc.lx * sinY + loc.lz * cosY) * w,
          0,
          (-loc.lx * cosY - loc.lz * sinY) * w
        );
        return true;
      }
    }

    // 2. Swinging Mid-Air Steel I-Beam Bundle!
    for (let i = 0; i < data.swingingGirders.length; i++) {
      const gb = data.swingingGirders[i];
      if (Math.abs(z - gb.centerZ) > gb.halfLength + 6.0) continue;
      const loc = this.worldToLocalXZ(gb.liveX, gb.centerZ, gb.yaw, x, z);
      if (Math.abs(loc.lx) <= gb.halfWidth && Math.abs(loc.lz) <= gb.halfLength + 0.6) {
        outVel.set(gb.liveVelX, 0, 0);
        return true;
      }
    }

    // 3. Cycling Exterior Twin-Mast Construction Freight Hoist!
    for (let i = 0; i < data.hoists.length; i++) {
      const hs = data.hoists[i];
      if (Math.abs(z - hs.worldZ) > hs.halfLength + 3.0) continue;
      const loc = this.worldToLocalXZ(hs.worldX, hs.worldZ, hs.yaw, x, z);
      if (Math.abs(loc.lx) <= hs.halfWidth && Math.abs(loc.lz) <= hs.halfLength + 0.5) {
        outVel.set(0, hs.liveVelY, 0);
        return true;
      }
    }

    // 4. Cycling Hydraulic Scissor Platform Lift!
    for (let i = 0; i < data.scissorLifts.length; i++) {
      const sl = data.scissorLifts[i];
      if (Math.abs(z - sl.worldZ) > sl.halfLength + 3.0) continue;
      const loc = this.worldToLocalXZ(sl.worldX, sl.worldZ, sl.yaw, x, z);
      if (Math.abs(loc.lx) <= sl.halfWidth && Math.abs(loc.lz) <= sl.halfLength + 0.5) {
        outVel.set(0, sl.liveVelY, 0);
        return true;
      }
    }

    return false;
  }

  /**
   * 240Hz Collisions, Dynamic Obstacles & Path-Blocking Destruction:
   *  1. Smashable Perimeter Safety Barriers (shatter into open air!)
   *  2. Interior Riveted Steel H-Columns (metallic rebound across all 5 levels!)
   *  3. Collapsing Path-Blocking Scaffolds (`TOPPLING` slams cars underneath; `BLOCKING_PATH` forms a solid OBB roadblock!)
   *  4. Crane-Slung Swinging Heavy Equipment & Cables (`CONCRETE_KIBBLE_BUCKET`, `GENERATOR_HVAC_SKID`, `STEEL_PIPE_BUNDLE`!)
   */
  public resolveSkyscraperCollisionsInChunk(
    data: SkyscraperRigChunkData,
    carPos: THREE.Vector3,
    forwardWorld: THREE.Vector3,
    rightWorld: THREE.Vector3,
    linearVel: THREE.Vector3,
    angularVel: THREE.Vector3,
    passiveObserver: boolean,
    onImpact?: (intensity: number, worldPoint: THREE.Vector3) => void
  ): void {
    if (passiveObserver) return;

    const hullOffsets = [-1.95, 0.0, 1.95];
    const sphereRad = 0.98;

    // 1. Smashable Perimeter Safety Barriers!
    for (let b = 0; b < data.barriers.length; b++) {
      const br = data.barriers[b];
      if (br.smashed) continue;
      if (Math.abs(carPos.y - br.worldY) > 1.65) continue;
      if (Math.abs(carPos.z - br.worldZ) > 3.5) continue;

      const loc = this.worldToLocalXZ(br.worldX, br.worldZ, br.yaw, carPos.x, carPos.z);
      if (Math.abs(loc.lx) <= br.halfWidth + 0.95 && Math.abs(loc.lz) <= 1.85) {
        br.smashed = true;
        br.respawnTimer = 8.0;
        br.velX = linearVel.x * 1.18 + (loc.lx >= 0 ? 3.5 : -3.5);
        br.velY = Math.max(4.5, linearVel.y + 4.2);
        br.velZ = Math.min(-8.0, linearVel.z * 1.22);
        br.rotVelX = -8.5;
        br.rotVelZ = (loc.lx >= 0 ? 1 : -1) * 6.2;
        if (this.onBarrierSmash) {
          this.onBarrierSmash(new THREE.Vector3(br.worldX, br.worldY, br.worldZ));
        }
      }
    }

    // 2. Interior Riveted Steel H-Columns across all 5 levels!
    for (let t = 0; t < data.towers.length; t++) {
      const tw = data.towers[t];
      if (Math.abs(carPos.z - tw.centerZ) > tw.halfLength + 4.0) continue;

      for (let c = 0; c < tw.columns.length; c++) {
        const col = tw.columns[c];
        if (carPos.y < col.minY - 0.5 || carPos.y > col.maxY + 0.5) continue;
        if (
          Math.abs(carPos.x - col.worldX) > 3.5 ||
          Math.abs(carPos.z - col.worldZ) > 3.5
        ) {
          continue;
        }

        for (let h = 0; h < hullOffsets.length; h++) {
          const zOff = hullOffsets[h];
          const sx = carPos.x + forwardWorld.x * -zOff;
          const sz = carPos.z + forwardWorld.z * -zOff;
          const dx = sx - col.worldX;
          const dz = sz - col.worldZ;
          const minDist = col.halfSize + sphereRad;
          const dSq = dx * dx + dz * dz;

          if (dSq < minDist * minDist && dSq > 1e-6) {
            const d = Math.sqrt(dSq);
            const nx = dx / d;
            const nz = dz / d;
            const overlap = minDist - d;
            carPos.x += nx * overlap * 0.92;
            carPos.z += nz * overlap * 0.92;

            const vn = linearVel.x * nx + linearVel.z * nz;
            if (vn < 0) {
              const jMag = -1.28 * vn;
              linearVel.x += nx * jMag;
              linearVel.z += nz * jMag;
              const localHitX = nx * rightWorld.x + nz * rightWorld.z;
              angularVel.y += clamp(-zOff * localHitX * jMag * 0.08, -1.6, 1.6);

              if (Math.abs(vn) > 2.5) {
                if (onImpact) {
                  this._hitContact.set(sx, carPos.y, sz);
                  onImpact(clamp(Math.abs(vn) / 15.0, 0.28, 1.0), this._hitContact);
                }
                if (this.onColumnImpact) {
                  this.onColumnImpact(new THREE.Vector3(col.worldX, carPos.y, col.worldZ));
                }
              }
            }
          }
        }
      }
    }

    // 3. Collapsing Path-Blocking Scaffolds (`TOPPLING` overhead slam + `BLOCKING_PATH` roadway OBB barrier!)
    for (let s = 0; s < data.collapsingScaffolds.length; s++) {
      const cs = data.collapsingScaffolds[s];
      if (cs.state === 'STANDING') continue;
      if (Math.abs(carPos.z - cs.hingeZ) > cs.halfLengthZ + 4.5) continue;
      if (carPos.y < cs.hingeY - 1.2 || carPos.y > cs.hingeY + 3.4) continue;

      // Active lateral span covered by the falling/fallen 9.8m scaffold frame (`[0 .. fallDir * sin(tilt) * towerHeight]`)!
      const reachX = Math.max(2.2, Math.sin(cs.tiltAngle) * cs.towerHeight);
      const centerLocalX = cs.fallDirLocalX * reachX * 0.5;
      const halfSpanX = reachX * 0.5;

      // During `TOPPLING` (`tiltAngle > 0.68 rad`), slam any player caught directly underneath the falling scaffold!
      if (cs.state === 'TOPPLING' && cs.tiltAngle > 0.68 && !cs.slammedPlayerThisCycle) {
        const cLoc = this.worldToLocalXZ(cs.hingeX, cs.hingeZ, cs.yaw, carPos.x, carPos.z);
        if (
          Math.abs(cLoc.lx - centerLocalX) <= halfSpanX + 0.85 &&
          Math.abs(cLoc.lz) <= cs.halfLengthZ + 0.85
        ) {
          cs.slammedPlayerThisCycle = true;
          const pushDirX = Math.cos(cs.yaw) * cs.fallDirLocalX;
          const pushDirZ = -Math.sin(cs.yaw) * cs.fallDirLocalX;
          linearVel.x += pushDirX * 8.5;
          linearVel.z += pushDirZ * 8.5;
          linearVel.y = Math.min(linearVel.y, -2.5);
          angularVel.y += cs.fallDirLocalX * 1.4;
          if (onImpact) {
            this._hitContact.set(carPos.x, carPos.y + 0.6, carPos.z);
            onImpact(0.85, this._hitContact);
          }
          if (this.onScaffoldSlamPlayer) {
            this.onScaffoldSlamPlayer(carPos.clone());
          }
        }
      }

      // Once `BLOCKING_PATH` (or nearly flat `tiltAngle > 1.18`), enforce solid 240Hz OBB collision blocking the path!
      if (cs.state === 'BLOCKING_PATH' || cs.tiltAngle > 1.18) {
        const cosY = Math.cos(cs.yaw);
        const sinY = Math.sin(cs.yaw);

        for (let h = 0; h < hullOffsets.length; h++) {
          const zOff = hullOffsets[h];
          const sx = carPos.x + forwardWorld.x * -zOff;
          const sz = carPos.z + forwardWorld.z * -zOff;
          const loc = this.worldToLocalXZ(cs.hingeX, cs.hingeZ, cs.yaw, sx, sz);

          const dxBox = loc.lx - centerLocalX;
          const dzBox = loc.lz;
          const ex = halfSpanX + sphereRad;
          const ez = cs.halfLengthZ + sphereRad;

          if (Math.abs(dxBox) < ex && Math.abs(dzBox) < ez) {
            const penX = ex - Math.abs(dxBox);
            const penZ = ez - Math.abs(dzBox);
            let nLocalX = 0;
            let nLocalZ = 0;
            let overlap = 0;
            if (penX < penZ) {
              nLocalX = dxBox >= 0 ? 1 : -1;
              overlap = penX;
            } else {
              nLocalZ = dzBox >= 0 ? 1 : -1;
              overlap = penZ;
            }

            const nx = nLocalX * cosY + nLocalZ * sinY;
            const nz = -nLocalX * sinY + nLocalZ * cosY;
            carPos.x += nx * overlap * 0.94;
            carPos.z += nz * overlap * 0.94;

            const vn = linearVel.x * nx + linearVel.z * nz;
            if (vn < 0) {
              const jMag = -1.22 * vn;
              linearVel.x += nx * jMag;
              linearVel.z += nz * jMag;
              const localHitX = nx * rightWorld.x + nz * rightWorld.z;
              angularVel.y += clamp(-zOff * localHitX * jMag * 0.07, -1.5, 1.5);
              if (Math.abs(vn) > 2.4 && onImpact) {
                this._hitContact.set(sx, carPos.y, sz);
                onImpact(clamp(Math.abs(vn) / 14.0, 0.3, 1.0), this._hitContact);
              }
            }
          }
        }
      }
    }

    // 4. Crane-Slung Swinging Heavy Equipment, Cables & Loads (`240Hz Pendulum Momentum Transfer`)!
    for (let k = 0; k < data.craneObstacles.length; k++) {
      const obs = data.craneObstacles[k];
      if (Math.abs(carPos.z - obs.liveZ) > obs.hitRadius + 5.0) continue;
      if (Math.abs(carPos.y - obs.liveY) > obs.halfHeight + 1.05) continue;

      for (let h = 0; h < hullOffsets.length; h++) {
        const zOff = hullOffsets[h];
        const sx = carPos.x + forwardWorld.x * -zOff;
        const sz = carPos.z + forwardWorld.z * -zOff;
        const dx = sx - obs.liveX;
        const dz = sz - obs.liveZ;
        const minDist = obs.hitRadius + sphereRad;
        const dSq = dx * dx + dz * dz;

        if (dSq < minDist * minDist && dSq > 1e-6) {
          const d = Math.sqrt(dSq);
          const nx = dx / d;
          const nz = dz / d;
          const overlap = minDist - d;
          carPos.x += nx * overlap * 0.95;
          carPos.z += nz * overlap * 0.95;

          // Relative velocity against the swinging crane equipment (`v_car - v_pendulum`)!
          const relVx = linearVel.x - obs.liveVelX;
          const relVz = linearVel.z;
          const vnRel = relVx * nx + relVz * nz;

          if (vnRel < 0.8) {
            const jMag = Math.max(4.8, -1.42 * vnRel);
            linearVel.x += nx * jMag + obs.liveVelX * 0.35;
            linearVel.z += nz * jMag;
            const localHitX = nx * rightWorld.x + nz * rightWorld.z;
            angularVel.y += clamp((-zOff * localHitX * 0.1 + nx * 0.25) * jMag, -2.0, 2.0);

            if (obs.hitCooldown <= 0) {
              obs.hitCooldown = 0.28;
              if (onImpact) {
                this._hitContact.set(sx, carPos.y, sz);
                onImpact(clamp(jMag / 14.0, 0.45, 1.0), this._hitContact);
              }
              if (this.onCraneLoadImpact) {
                this.onCraneLoadImpact(
                  new THREE.Vector3(obs.liveX, obs.liveY, obs.liveZ),
                  obs.archetype
                );
              }
            }
          }
        }
      }
    }
  }

  // ===========================================================================
  // CHUNK & GLOBAL ANIMATION STEP
  // ===========================================================================

  public stepChunkHazards(
    data: SkyscraperRigChunkData,
    dt: number,
    elapsed: number,
    vehiclePos: THREE.Vector3,
    passiveObserver: boolean
  ): void {
    const clampedDt = Math.min(dt, 0.033);

    // 1. Step Slewing 60m Yellow Hammerhead Tower Cranes (`+16.5m` Level 4)!
    for (let i = 0; i < data.towerCranes.length; i++) {
      const cr = data.towerCranes[i];
      const arg = elapsed * cr.slewFreq + cr.slewPhase;
      cr.liveYaw = cr.baseYaw + Math.sin(arg) * cr.slewAmpYaw;
      cr.liveAngularVelYaw = Math.cos(arg) * cr.slewAmpYaw * cr.slewFreq;
      cr.slewGroup.rotation.y = cr.liveYaw;
    }

    // 2. Step Swinging Cable-Slung Red-Iron I-Beam Bundles (`+11.0m` Level 3)!
    for (let i = 0; i < data.swingingGirders.length; i++) {
      const gb = data.swingingGirders[i];
      const arg = elapsed * gb.swingFreq + gb.swingPhase;
      const dx = Math.sin(arg) * gb.swingAmpX;
      gb.liveVelX = Math.cos(arg) * gb.swingAmpX * gb.swingFreq;
      gb.liveX = gb.anchorX + dx;

      const cableLen = gb.anchorY - gb.baseDeckY;
      const pendulumAngle = Math.asin(clamp(dx / cableLen, -0.45, 0.45));
      gb.liveY = gb.anchorY - Math.cos(pendulumAngle) * cableLen;
      gb.liveRoll = pendulumAngle * 0.42;

      gb.bundleGroup.position.set(gb.liveX, gb.liveY, gb.centerZ);
      gb.bundleGroup.rotation.set(0, gb.yaw, gb.liveRoll);
      gb.cableGroup.rotation.set(0, gb.yaw, pendulumAngle);
    }

    // 3. Step Crane-Slung Swinging Heavy Equipment & Cables (`Ground, Level 3 & Level 4 Obstacles`)!
    for (let i = 0; i < data.craneObstacles.length; i++) {
      const obs = data.craneObstacles[i];
      if (obs.hitCooldown > 0) obs.hitCooldown = Math.max(0, obs.hitCooldown - clampedDt);

      const arg = elapsed * obs.swingFreq + obs.swingPhase;
      const localSwingX = Math.sin(arg) * obs.swingAmpX;
      const localVelX = Math.cos(arg) * obs.swingAmpX * obs.swingFreq;

      const cosY = Math.cos(obs.yaw);
      const sinY = Math.sin(obs.yaw);
      obs.liveX = obs.anchorX + localSwingX * cosY;
      obs.liveZ = obs.anchorZ - localSwingX * sinY;
      obs.liveVelX = localVelX * cosY;

      const cableLen = Math.max(8.0, obs.anchorY - obs.baseLoadY);
      const pendAngle = Math.asin(clamp(localSwingX / cableLen, -0.58, 0.58));
      obs.liveY = obs.anchorY - Math.cos(pendAngle) * cableLen;

      obs.pendulumGroup.rotation.set(0, obs.yaw, pendAngle);
      obs.loadGroup.position.set(obs.liveX, obs.liveY, obs.liveZ);
      obs.loadGroup.rotation.set(0, obs.yaw + Math.sin(arg * 0.5) * 0.22, pendAngle * 0.55);
    }

    // 4. Step Cycling Exterior Twin-Mast Construction Freight Hoists (`0.0m <-> +22.0m`)!
    for (let i = 0; i < data.hoists.length; i++) {
      const hs = data.hoists[i];
      const u = ((((elapsed + hs.phase) % hs.period) + hs.period) % hs.period) / hs.period;
      let elevFrac = 0;
      if (u < 0.16) {
        elevFrac = 0;
      } else if (u < 0.48) {
        elevFrac = smoothstep(0.16, 0.48, u);
      } else if (u < 0.66) {
        elevFrac = 1.0;
      } else {
        elevFrac = 1.0 - smoothstep(0.66, 0.97, u);
      }
      const prevY = hs.liveY;
      hs.liveY = lerp(hs.minY, hs.maxY, elevFrac);
      hs.liveVelY = (hs.liveY - prevY) / Math.max(clampedDt, 1e-4);
      hs.cageGroup.position.y = hs.liveY;
    }

    // 5. Step Cycling Drive-Through Hydraulic Scissor Lifts (`with animated X-arms!`)
    for (let i = 0; i < data.scissorLifts.length; i++) {
      const sl = data.scissorLifts[i];
      const u = ((((elapsed + sl.phase) % sl.period) + sl.period) % sl.period) / sl.period;
      let elevFrac = 0;
      if (u < 0.18) {
        elevFrac = 0;
      } else if (u < 0.46) {
        elevFrac = smoothstep(0.18, 0.46, u);
      } else if (u < 0.68) {
        elevFrac = 1.0;
      } else {
        elevFrac = 1.0 - smoothstep(0.68, 0.96, u);
      }
      const prevY = sl.liveY;
      sl.liveY = lerp(sl.minY + 0.12, sl.maxY, elevFrac);
      sl.liveVelY = (sl.liveY - prevY) / Math.max(clampedDt, 1e-4);
      sl.deckGroup.position.y = sl.liveY;

      // Animate hydraulic X-scissor arms pitching open & closed between `minY` and `liveY`!
      const riseH = Math.max(0.45, sl.liveY - sl.minY);
      const armPitch = Math.atan2(riseH, 7.6);
      const armMidY = riseH * 0.5;
      sl.scissorArmA.position.set(0, armMidY, 0);
      sl.scissorArmA.rotation.x = armPitch;
      sl.scissorArmB.position.set(0, armMidY, 0);
      sl.scissorArmB.rotation.x = -armPitch;
    }

    // 6. Step Collapsing Path-Blocking Scaffolds (`STANDING -> TOPPLING -> BLOCKING_PATH`)!
    for (let i = 0; i < data.collapsingScaffolds.length; i++) {
      const cs = data.collapsingScaffolds[i];
      if (cs.state === 'STANDING') {
        if (!passiveObserver && Math.abs(vehiclePos.y - cs.hingeY) < 4.8) {
          const dx = vehiclePos.x - cs.hingeX;
          const dz = vehiclePos.z - cs.hingeZ;
          // Trigger as the car approaches from aft (`dz > -6m`) within `triggerDist`!
          if (dz > -6.0 && Math.hypot(dx, dz) < cs.triggerDist) {
            cs.state = 'TOPPLING';
            cs.angularVel = 0.55;
            cs.slammedPlayerThisCycle = false;
            if (this.onScaffoldCollapseStart) {
              this.onScaffoldCollapseStart(
                new THREE.Vector3(cs.hingeX, cs.hingeY + 4.5, cs.hingeZ)
              );
            }
          }
        }
      } else if (cs.state === 'TOPPLING') {
        const gravAccel = 4.8 * Math.max(0.22, Math.sin(Math.max(0.18, cs.tiltAngle)));
        cs.angularVel += gravAccel * clampedDt;
        cs.tiltAngle += cs.angularVel * clampedDt;
        if (cs.tiltAngle >= 1.49) {
          cs.tiltAngle = 1.49;
          cs.angularVel = 0;
          cs.state = 'BLOCKING_PATH';
          cs.blockTimer = 11.0;
        }
        cs.pivotGroup.rotation.set(0, cs.yaw, -cs.fallDirLocalX * cs.tiltAngle);
      } else if (cs.state === 'BLOCKING_PATH') {
        cs.blockTimer -= clampedDt;
        if (cs.blockTimer <= 0) {
          cs.state = 'STANDING';
          cs.tiltAngle = 0;
          cs.angularVel = 0;
          cs.slammedPlayerThisCycle = false;
          cs.pivotGroup.rotation.set(0, cs.yaw, 0);
        }
      }
    }

    // 7. Step Breakaway Cantilevered Scaffolding Planks (`groan & sag -> snap away onto lower levels / street!`)
    for (let i = 0; i < data.scaffolds.length; i++) {
      const sc = data.scaffolds[i];
      if (sc.state === 'INTACT') {
        if (!passiveObserver && Math.abs(vehiclePos.y - sc.baseWorldY) < 2.4) {
          const loc = this.worldToLocalXZ(
            sc.worldX,
            sc.worldZ,
            sc.yaw,
            vehiclePos.x,
            vehiclePos.z
          );
          if (Math.abs(loc.lx) <= sc.halfWidth + 0.4 && Math.abs(loc.lz) <= sc.halfLength + 0.5) {
            sc.state = 'SAGGING';
            sc.timer = 0;
          }
        }
      } else if (sc.state === 'SAGGING') {
        sc.timer += clampedDt;
        const sagFrac = clamp(sc.timer / 0.58, 0, 1);
        sc.sagDropY = -0.82 * sagFrac * sagFrac;
        sc.group.position.y = sc.baseWorldY + sc.sagDropY;
        sc.group.rotation.z = Math.sin(sc.timer * 34.0) * 0.035 + sagFrac * 0.14;

        if (sc.timer >= 0.58) {
          sc.state = 'SNAPPED';
          sc.timer = 0;
          sc.fallVelY = -3.2;
          if (this.onScaffoldSnap) {
            this.onScaffoldSnap(new THREE.Vector3(sc.worldX, sc.baseWorldY, sc.worldZ));
          }
        }
      } else if (sc.state === 'SNAPPED') {
        sc.timer += clampedDt;
        sc.fallVelY -= 19.5 * clampedDt;
        sc.group.position.y = Math.max(0.15, sc.group.position.y + sc.fallVelY * clampedDt);
        if (sc.group.position.y > 0.25) {
          sc.group.rotation.z += 1.6 * clampedDt;
          sc.group.rotation.x += 0.95 * clampedDt;
        }

        if (sc.timer >= 7.2) {
          sc.state = 'INTACT';
          sc.timer = 0;
          sc.sagDropY = 0;
          sc.fallVelY = 0;
          sc.group.position.set(sc.worldX, sc.baseWorldY, sc.worldZ);
          sc.group.rotation.set(0, sc.yaw, 0);
        }
      }
    }

    // 8. Step Flying Smashed Safety Barrier Debris!
    for (let b = 0; b < data.barriers.length; b++) {
      const br = data.barriers[b];
      if (!br.smashed) continue;
      br.respawnTimer -= clampedDt;
      br.velY -= 18.0 * clampedDt;
      br.mesh.position.x += br.velX * clampedDt;
      br.mesh.position.y = Math.max(0.2, br.mesh.position.y + br.velY * clampedDt);
      br.mesh.position.z += br.velZ * clampedDt;
      if (br.mesh.position.y > 0.25) {
        br.mesh.rotation.x += br.rotVelX * clampedDt;
        br.mesh.rotation.z += br.rotVelZ * clampedDt;
      }

      if (br.respawnTimer <= 0) {
        br.smashed = false;
        br.mesh.position.set(br.worldX, br.worldY, br.worldZ);
        br.mesh.rotation.set(0, br.yaw, 0);
      }
    }
  }

  public stepGlobalSkyscraperAtmosphere(
    active: boolean,
    focusPos: THREE.Vector3,
    _elapsed: number,
    dt: number
  ): void {
    this.atmosphereFxGroup.visible = active;
    if (!active) return;

    this.sparkParticles.position.set(focusPos.x, 0, focusPos.z);
    const posAttr = this.sparkParticles.geometry.getAttribute(
      'position'
    ) as THREE.BufferAttribute;
    const stepDt = Math.min(dt, 0.05);
    for (let i = 0; i < this.sparkCount; i++) {
      let sx = posAttr.getX(i) + 6.5 * stepDt;
      let sy = posAttr.getY(i) - 1.4 * stepDt;
      if (sx > 55.0) sx -= 110.0;
      if (sy < 0.4) sy += 27.0;
      posAttr.setXYZ(i, sx, sy, posAttr.getZ(i));
    }
    posAttr.needsUpdate = true;
  }
}
