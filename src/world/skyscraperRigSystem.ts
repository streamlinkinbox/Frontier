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
  halfWidth: number; // 3.1m (`6.2m` wide cantilevered outrigger plank bay!)
  halfLength: number; // 5.4m (`10.8m` bay length)
  state: 'INTACT' | 'SAGGING' | 'SNAPPED';
  timer: number;
  sagDropY: number;
  fallVelY: number;
  group: THREE.Group;
}

export interface ConstructionHoistInstance {
  worldX: number;
  worldZ: number;
  yaw: number;
  halfWidth: number; // 4.1m (`8.2m` wide twin-mast freight cage!)
  halfLength: number; // 6.4m (`12.8m` long!)
  minY: number; // +2.0m (68th Floor)
  maxY: number; // +9.2m (70th Penthouse Floor)
  period: number;
  phase: number;
  liveY: number;
  liveVelY: number;
  cageGroup: THREE.Group;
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
  halfWidth: number; // 15.5m (`31m` wide red-iron tower floorplate!)
  halfLength: number;
  floor68Y: number; // +2.0m
  floor69Y: number; // +5.6m
  floor70Y: number; // +9.2m
  hasFloor69: boolean;
  hasFloor70: boolean;
  ramps: FormworkRampSpec[];
  columns: SteelHColumn[];
}

export interface SlewingTowerCraneInstance {
  mastX: number;
  mastZ: number;
  jibDeckY: number; // +5.6m (aligns with 69th Floor!)
  baseYaw: number;
  slewAmpYaw: number;
  slewFreq: number;
  slewPhase: number;
  liveYaw: number;
  liveAngularVelYaw: number;
  /** Forward drivable yellow lattice jib length (`44m` forward + `18m` counter-jib = `62m` hammerhead crane!) */
  jibLength: number;
  jibHalfWidth: number; // 3.35m (`6.7m` wide grated crane boom catwalk!)
  slewGroup: THREE.Group;
}

export interface SwingingGirderBundleInstance {
  anchorX: number;
  anchorY: number; // Overhead crane cable suspension height (`+26m`)
  centerZ: number;
  baseDeckY: number; // +2.2m (bridges 68th-floor street chasms!)
  yaw: number;
  swingAmpX: number; // ±6.4m mid-air pendulum arc!
  swingFreq: number;
  swingPhase: number;
  halfWidth: number; // 3.65m (`7.3m` wide flatbed of red-iron I-beams!)
  halfLength: number; // 8.8m (`17.6m` long girder bundle!)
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
  scaffolds: BreakawayScaffoldBay[];
  barriers: SmashablePerimeterBarrier[];
  sampleCourseX: (z: number) => number;
  zStart: number;
  zLength: number;
}

const FLOOR_68_Y = 2.0;
const FLOOR_69_Y = 5.6;
const FLOOR_70_Y = 9.2;
const CLOUD_DECK_Y = -32.0;

/**
 * LEVEL [15]: SKYSCRAPER STEEL-FRAME RIG & SLEWING TOWER CRANES (70 FLOORS UP) ('SKYSCRAPER_RIG')
 *
 * 350 meters above a billowing metropolitan cloud-fog deck:
 *  1. Unfinished Red-Oxide Structural Steel Skyscraper Skeletons (68th, 69th & 70th Floors):
 *     - Thread between riveted steel H-columns on galvanized Q-decks.
 *     - Smash through perimeter wood/mesh safety barriers into open air.
 *     - Launch off tilted plywood concrete-pour formwork ramps across 36m-40m street chasms.
 *  2. Rotating 62m Yellow Hammerhead Lattice Tower Cranes:
 *     - Drive straight out along slewing yellow crane jibs (`ω × r` tangential tire physics)
 *       connecting adjacent skyscraper skeletons 70 stories up.
 *  3. Swinging Cable-Slung I-Beam Girder Bundles:
 *     - Bounce across flatbeds of red-iron girders swaying mid-air on steel hoist cables.
 *  4. Cycling Twin-Mast Exterior Construction Hoists & Breakaway Cantilevered Scaffolding:
 *     - Ride vertical freight elevators cycling between 68th (+2.0m) and 70th (+9.2m) floors.
 *     - Race across exterior cantilevered scaffolding planks that groan, sag, and snap away
 *       behind your rear tires!
 */
export class SkyscraperRigBuilder {
  // Shared structural-steel & construction materials
  private readonly redIronMat: THREE.MeshStandardMaterial;
  private readonly craneYellowMat: THREE.MeshStandardMaterial;
  private readonly qDeckSteelMat: THREE.MeshStandardMaterial;
  private readonly plywoodFormworkMat: THREE.MeshStandardMaterial;
  private readonly scaffoldPlankMat: THREE.MeshStandardMaterial;
  private readonly safetyBarrierMat: THREE.MeshStandardMaterial;
  private readonly darkCableMat: THREE.MeshStandardMaterial;
  private readonly concreteBallastMat: THREE.MeshStandardMaterial;
  private readonly distantSkylineMat: THREE.MeshStandardMaterial;
  private readonly faaRedBeaconMat: THREE.MeshBasicMaterial;
  private readonly cabGlassMat: THREE.MeshStandardMaterial;

  // Shared geometries
  private readonly unitBoxGeo: THREE.BoxGeometry;
  private readonly cylGeo: THREE.CylinderGeometry;
  private readonly beaconSphereGeo: THREE.SphereGeometry;

  // Global 350m-Below City Cloud-Fog Deck + Windborne Welding Sparks / High-Altitude Mist
  public readonly atmosphereFxGroup = new THREE.Group();
  private readonly cloudDeckMesh: THREE.Mesh;
  private readonly cloudDeckMat: THREE.ShaderMaterial;
  private readonly sparkParticles: THREE.Points;
  private readonly sparkPositions: Float32Array;
  private readonly sparkCount = 300;

  // Live audio/particle callbacks wired in `main.ts`
  public onBarrierSmash: ((worldPos: THREE.Vector3) => void) | null = null;
  public onScaffoldSnap: ((worldPos: THREE.Vector3) => void) | null = null;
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

    // High-visibility Liebherr/Potain tower-crane yellow!
    this.craneYellowMat = new THREE.MeshStandardMaterial({
      color: 0xf2b01e,
      roughness: 0.42,
      metalness: 0.56,
      normalMap: textures.rock.normalMap,
      normalScale: new THREE.Vector2(0.18, 0.18),
    });

    // Corrugated galvanized metal Q-decking floor plates!
    this.qDeckSteelMat = this.createGalvanizedQDeckMaterial(textures);

    // Oiled plywood concrete-pour formwork ramps with yellow/black edge stripes!
    this.plywoodFormworkMat = this.createFormworkRampMaterial();

    // Weathered timber scaffold planks on steel pipe outriggers!
    this.scaffoldPlankMat = new THREE.MeshStandardMaterial({
      color: 0x8d6b43,
      map: textures.bark.map,
      normalMap: textures.bark.normalMap,
      roughness: 0.86,
      metalness: 0.08,
    });

    // Bright safety-orange & white striped perimeter sawhorse barriers!
    this.safetyBarrierMat = this.createSafetyBarrierMaterial();

    this.darkCableMat = new THREE.MeshStandardMaterial({
      color: 0x1d2228,
      roughness: 0.48,
      metalness: 0.82,
    });

    this.concreteBallastMat = new THREE.MeshStandardMaterial({
      color: 0x7a7d82,
      map: textures.rock.map,
      roughness: 0.88,
      metalness: 0.08,
    });

    this.distantSkylineMat = this.createLitSkyscraperWindowMaterial();

    this.faaRedBeaconMat = new THREE.MeshBasicMaterial({
      color: 0xff261b,
    });

    this.cabGlassMat = new THREE.MeshStandardMaterial({
      color: 0x8fd8ff,
      emissive: 0x1e4e6e,
      emissiveIntensity: 0.6,
      roughness: 0.14,
      metalness: 0.88,
    });

    this.unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);
    this.cylGeo = new THREE.CylinderGeometry(0.5, 0.5, 1.0, 12);
    this.beaconSphereGeo = new THREE.SphereGeometry(0.45, 10, 8);

    // Billowing City Cloud-Fog Sea 350m Below (`CLOUD_DECK_Y = -32m`) with Glowing Metropolis Street Grid!
    const cloudGeo = new THREE.PlaneGeometry(340, 680, 48, 84);
    cloudGeo.rotateX(-Math.PI * 0.5);
    this.cloudDeckMat = new THREE.ShaderMaterial({
      transparent: false,
      uniforms: {
        uTime: { value: 0 },
      },
      vertexShader: /* glsl */ `
        uniform float uTime;
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          float billow =
            sin(wp.x * 0.055 + uTime * 0.45) * 2.2 +
            cos(wp.z * 0.048 - uTime * 0.38) * 2.4 +
            sin((wp.x + wp.z) * 0.09 + uTime * 0.6) * 1.1;
          wp.y += billow;
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        varying vec3 vWorldPos;
        void main() {
          // Billowing cloud density
          float c1 = sin(vWorldPos.x * 0.045 + uTime * 0.32) * cos(vWorldPos.z * 0.04 - uTime * 0.28);
          float c2 = sin(vWorldPos.x * 0.11 - vWorldPos.z * 0.09 + uTime * 0.5) * 0.5;
          float cloudThickness = clamp(0.55 + c1 * 0.35 + c2 * 0.25, 0.0, 1.0);

          // Glowing 350m-below city avenues & intersections bleeding up through thinner cloud rifts!
          float gridX = pow(abs(sin(vWorldPos.x * 0.14)), 18.0);
          float gridZ = pow(abs(sin(vWorldPos.z * 0.14)), 18.0);
          float cityGlow = clamp(gridX + gridZ, 0.0, 1.0) * (1.0 - cloudThickness * 0.68);

          vec3 twilightCloudShadow = vec3(0.18, 0.22, 0.31);
          vec3 sunlitCloudCrest = vec3(0.76, 0.68, 0.64);
          vec3 sodiumStreetGlow = vec3(1.0, 0.68, 0.28);

          vec3 col = mix(twilightCloudShadow, sunlitCloudCrest, smoothstep(0.25, 0.88, cloudThickness));
          col += sodiumStreetGlow * cityGlow * 0.58;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.cloudDeckMesh = new THREE.Mesh(cloudGeo, this.cloudDeckMat);
    this.cloudDeckMesh.position.y = CLOUD_DECK_Y;
    this.atmosphereFxGroup.add(this.cloudDeckMesh);

    // High-Altitude Windborne Welding Sparks & Cloud Wisps
    const sparkGeo = new THREE.BufferGeometry();
    this.sparkPositions = new Float32Array(this.sparkCount * 3);
    for (let i = 0; i < this.sparkCount; i++) {
      this.sparkPositions[i * 3 + 0] = (Math.random() - 0.5) * 110.0;
      this.sparkPositions[i * 3 + 1] = -6.0 + Math.random() * 34.0;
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
        ctx.fillStyle = x % 16 === 0 ? '#747e8a' : '#464d56';
        ctx.fillRect(x, 0, 4, 128);
      }
      ctx.fillStyle = '#8b3124';
      ctx.fillRect(0, 0, 128, 5);
      ctx.fillRect(0, 62, 128, 5);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(8, 8);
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
      ctx.fillStyle = '#b9884a';
      ctx.fillRect(0, 0, 128, 128);
      ctx.fillStyle = '#9c6e36';
      for (let y = 0; y < 128; y += 32) {
        ctx.fillRect(0, y, 128, 3);
      }
      // High-visibility yellow/black launch edge stripes!
      ctx.fillStyle = '#f5b81d';
      ctx.fillRect(0, 0, 14, 128);
      ctx.fillRect(114, 0, 14, 128);
      ctx.fillStyle = '#181a1d';
      for (let y = 0; y < 128; y += 24) {
        ctx.fillRect(0, y, 14, 12);
        ctx.fillRect(114, y, 14, 12);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 3);
    return new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.72,
      metalness: 0.14,
    });
  }

  private createSafetyBarrierMaterial(): THREE.MeshStandardMaterial {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 64;
    const ctx = c.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#ff5c16';
      ctx.fillRect(0, 0, 128, 64);
      ctx.fillStyle = '#f4f6f8';
      for (let x = -64; x < 192; x += 32) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + 14, 0);
        ctx.lineTo(x + 46, 64);
        ctx.lineTo(x + 32, 64);
        ctx.closePath();
        ctx.fill();
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.58,
      metalness: 0.18,
    });
  }

  private createLitSkyscraperWindowMaterial(): THREE.MeshStandardMaterial {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 256;
    const ctx = c.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#18202c';
      ctx.fillRect(0, 0, 128, 256);
      const rng = mulberry32(99173);
      for (let y = 6; y < 250; y += 10) {
        for (let x = 6; x < 122; x += 12) {
          const r = rng();
          if (r > 0.42) {
            ctx.fillStyle = r > 0.78 ? '#ffe29a' : r > 0.58 ? '#ffd074' : '#7ec4e8';
            ctx.fillRect(x, y, 7, 5);
          }
        }
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 4);
    return new THREE.MeshStandardMaterial({
      color: 0x263244,
      emissive: 0xffd584,
      emissiveMap: tex,
      emissiveIntensity: 0.75,
      roughness: 0.35,
      metalness: 0.65,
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
      return {
        x: cx,
        y: FLOOR_68_Y + 0.85,
        z: clampedZ,
        yaw: Math.atan2(-(cxAhead - cx), 4.0),
      };
    }

    const cIdx = Math.max(0, Math.floor(-clampedZ / 112.0));
    const zStart = -cIdx * 112.0;
    const uInChunk = (-clampedZ - cIdx * 112.0) / 112.0;
    // Snap to Tower A (`u = 0.24`) or Tower B (`u = 0.82`) inside the current chunk!
    const onTowerB = uInChunk > 0.56;
    const spawnZ = onTowerB ? zStart - 88.0 : zStart - 26.0;
    const towerOffsetX = onTowerB ? (cIdx % 2 === 0 ? 11.5 : -11.5) : 0;
    const cx = sampleCourseX(spawnZ);
    const cxAhead = sampleCourseX(spawnZ - 4.0);

    return {
      x: cx + towerOffsetX,
      y: FLOOR_68_Y + 0.85,
      z: spawnZ,
      yaw: Math.atan2(-(cxAhead - cx), 4.0),
    };
  }

  // ===========================================================================
  // CHUNK POPULATION — RED-IRON SKYSCRAPERS, CRANES, SWINGING GIRDERS & HOISTS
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
    const scaffolds: BreakawayScaffoldBay[] = [];
    const barriers: SmashablePerimeterBarrier[] = [];

    // Starter Staging Skyscraper Roof (`chunkIndex === -1`, `z = +112..0`)
    if (chunkIndex < 0) {
      const zMid = -4.0;
      const cx = sampleCourseX(zMid);
      towers.push(
        this.buildRedIronSkyscraperSkeleton(
          group,
          cx,
          14.0,
          15.5,
          22.0,
          0,
          false,
          false,
          scaffolds,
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
        scaffolds,
        barriers,
        sampleCourseX,
        zStart,
        zLength,
      };
    }

    const sideSign = chunkIndex % 2 === 0 ? 1 : -1;

    // 1. TOWER A (`z = zStart .. zStart - 46m`, centered on `cx`, 3 Full Floors 68th/69th/70th + Hoist + Scaffolds + Formwork Ramps!)
    const zTowerA = zStart - 23.0;
    const cxA = sampleCourseX(zTowerA);
    const yawA = Math.atan2(-(sampleCourseX(zTowerA - 4.0) - cxA), 4.0);
    towers.push(
      this.buildRedIronSkyscraperSkeleton(
        group,
        cxA,
        zTowerA,
        15.5, // 31m wide!
        23.5, // 47m long (`zStart + 0.5 .. zStart - 46.5`)!
        yawA,
        true,
        true,
        scaffolds,
        barriers,
        hoists,
        chunkIndex * 2
      )
    );

    // 2. STREET CHASM #1 (`zStart - 46.5m .. zStart - 72.5m` = `26m` main chasm / `38m` corner-to-corner jump!):
    //    Bridged by:
    //      - 70th-Floor Tilted Plywood Concrete-Pour Launch Ramp (high aerial jump!)
    //      - Rotating 62m Yellow Hammerhead Lattice Tower Crane at 69th-Floor height (`+5.6m`)!
    //      - Swinging Cable-Slung Red-Iron I-Beam Bundle at 68th-Floor height (`+2.2m`)!
    const zChasm1 = zStart - 59.5;
    const cxChasm1 = sampleCourseX(zChasm1);

    towerCranes.push(
      this.buildSlewingHammerheadCrane(
        group,
        cxChasm1 - sideSign * 6.5,
        zStart - 49.0,
        yawA - sideSign * 0.24,
        chunkIndex
      )
    );

    swingingGirders.push(
      this.buildSwingingGirderBundle(
        group,
        cxChasm1 + sideSign * 5.2,
        zChasm1,
        yawA - sideSign * 0.22,
        chunkIndex * 1.7
      )
    );

    // 3. TOWER B (`z = zStart - 72.5m .. zStart - 112.0m`, staggered laterally by `sideSign * 11.5m`, 68th & 69th Floors + Hoist + Launch Ramp into next chunk!)
    const zTowerB = zStart - 92.2;
    const cxB = sampleCourseX(zTowerB) + sideSign * 11.5;
    const yawB = Math.atan2(
      -(sampleCourseX(zTowerB - 4.0) - sampleCourseX(zTowerB)),
      4.0
    );
    towers.push(
      this.buildRedIronSkyscraperSkeleton(
        group,
        cxB,
        zTowerB,
        15.5,
        20.2, // 40.4m long (`zStart - 72.0 .. zStart - 112.4`, couples into next chunk's Tower A via jump/girder!)
        yawB,
        true,
        false,
        scaffolds,
        barriers,
        hoists,
        chunkIndex * 2 + 1
      )
    );

    // 4. Distant Illuminated Metropolitan Skyline Towers piercing the 350m Cloud Deck on both flanks!
    this.buildDistantSkylineBackdrop(group, chunkIndex, zStart, zLength, sampleCourseX);

    // Warm Construction Floodlight illuminating the red-iron steelwork!
    const rigLight = new THREE.PointLight(0xffdca0, 24.0, 80.0, 1.3);
    rigLight.position.set(cxA, FLOOR_70_Y + 12.0, zTowerA - 12.0);
    group.add(rigLight);

    return {
      group,
      chunkIndex,
      towers,
      towerCranes,
      swingingGirders,
      hoists,
      scaffolds,
      barriers,
      sampleCourseX,
      zStart,
      zLength,
    };
  }

  // ===========================================================================
  // 1. MULTI-FLOOR RED-IRON SKYSCRAPER SKELETON (`68TH, 69TH & 70TH FLOORS`)
  // ===========================================================================

  private buildRedIronSkyscraperSkeleton(
    chunkGroup: THREE.Group,
    centerX: number,
    centerZ: number,
    halfWidth: number,
    halfLength: number,
    yaw: number,
    hasFloor69: boolean,
    hasFloor70: boolean,
    scaffoldsOut: BreakawayScaffoldBay[],
    barriersOut: SmashablePerimeterBarrier[],
    hoistsOut: ConstructionHoistInstance[],
    seedIdx: number
  ): SkyscraperSkeletonInstance {
    const towerGroup = new THREE.Group();
    towerGroup.position.set(centerX, 0, centerZ);
    towerGroup.rotation.y = yaw;
    chunkGroup.add(towerGroup);

    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    const toWorldXZ = (lx: number, lz: number) => ({
      wx: centerX + lx * cosY + lz * sinY,
      wz: centerZ - lx * sinY + lz * cosY,
    });

    const beamMats: THREE.Matrix4[] = [];
    const columns: SteelHColumn[] = [];
    const ramps: FormworkRampSpec[] = [];

    const topStructuralY = hasFloor70 ? FLOOR_70_Y + 4.2 : hasFloor69 ? FLOOR_69_Y + 4.2 : FLOOR_68_Y + 4.2;

    // 1. Vertical Riveted Red-Iron H-Columns plunging 48m down into the Cloud-Fog Sea!
    const colXs = [-halfWidth + 0.8, -5.4, 5.4, halfWidth - 0.8];
    const colZRows = 4;
    for (let rz = 0; rz < colZRows; rz++) {
      const lz = lerp(halfLength - 1.2, -halfLength + 1.2, rz / (colZRows - 1));
      for (let cxIdx = 0; cxIdx < colXs.length; cxIdx++) {
        const lx = colXs[cxIdx];
        const colH = topStructuralY - -46.0;
        this._dummy.position.set(lx, -46.0 + colH * 0.5, lz);
        this._dummy.rotation.set(0, 0, 0);
        this._dummy.scale.set(0.68, colH, 0.68);
        this._dummy.updateMatrix();
        beamMats.push(this._dummy.matrix.clone());

        // Register interior H-columns (`-5.4m` and `+5.4m` — `10.8m` wide central lane + `9.3m` side lanes!) for 240Hz collision!
        if (Math.abs(lx) < halfWidth - 2.0 && seedIdx >= 0) {
          const wPos = toWorldXZ(lx, lz);
          columns.push({
            worldX: wPos.wx,
            worldZ: wPos.wz,
            minY: FLOOR_68_Y,
            maxY: topStructuralY,
            halfSize: 0.42,
          });
        }
      }
    }

    // 2. Floor Girder Grids & Galvanized Q-Decking Plates (`68th = +2.0m`, `69th = +5.6m`, `70th = +9.2m`)!
    const addFloorDeck = (floorY: number, widthScale: number, zOffset: number, lenScale: number) => {
      const deckW = halfWidth * 2.0 * widthScale;
      const deckL = halfLength * 2.0 * lenScale;
      const deck = new THREE.Mesh(this.unitBoxGeo, this.qDeckSteelMat);
      deck.position.set(0, floorY - 0.14, zOffset);
      deck.scale.set(deckW, 0.28, deckL);
      deck.receiveShadow = true;
      deck.castShadow = true;
      towerGroup.add(deck);

      // Perimeter Red-Iron Spandrel I-Beams!
      for (const side of [-1, 1]) {
        this._dummy.position.set(side * (deckW * 0.5), floorY - 0.42, zOffset);
        this._dummy.rotation.set(0, 0, 0);
        this._dummy.scale.set(0.45, 0.72, deckL);
        this._dummy.updateMatrix();
        beamMats.push(this._dummy.matrix.clone());
      }
      for (const endSign of [-1, 1]) {
        this._dummy.position.set(0, floorY - 0.42, zOffset + endSign * (deckL * 0.5));
        this._dummy.rotation.set(0, 0, 0);
        this._dummy.scale.set(deckW, 0.72, 0.45);
        this._dummy.updateMatrix();
        beamMats.push(this._dummy.matrix.clone());
      }
    };

    // 68th Floor (`full tower footprint`)
    addFloorDeck(FLOOR_68_Y, 1.0, 0, 1.0);
    // Sub-floor 66th & 67th open red-iron girder frames below (`visual structural depth plunging into clouds!`)
    for (const subY of [FLOOR_68_Y - 4.2, FLOOR_68_Y - 8.4, FLOOR_68_Y - 12.6]) {
      for (const side of [-1, 1]) {
        this._dummy.position.set(side * (halfWidth - 0.8), subY, 0);
        this._dummy.rotation.set(0, 0, 0);
        this._dummy.scale.set(0.42, 0.62, halfLength * 2.0);
        this._dummy.updateMatrix();
        beamMats.push(this._dummy.matrix.clone());
      }
    }

    const addFormworkRamp = (
      lx: number,
      zAft: number,
      zFore: number,
      rampHalfW: number,
      yAft: number,
      yFore: number
    ) => {
      const run = zAft - zFore;
      const rise = yFore - yAft;
      const pitch = Math.atan2(rise, run);
      const slopeLen = Math.hypot(run, rise);
      const rMesh = new THREE.Mesh(this.unitBoxGeo, this.plywoodFormworkMat);
      rMesh.position.set(lx, (yAft + yFore) * 0.5 - 0.1, (zAft + zFore) * 0.5);
      rMesh.rotation.x = pitch;
      rMesh.scale.set(rampHalfW * 2.0, 0.24, slopeLen);
      rMesh.castShadow = true;
      rMesh.receiveShadow = true;
      towerGroup.add(rMesh);

      ramps.push({
        localX: lx,
        zAft,
        zFore,
        halfWidth: rampHalfW,
        yAft,
        yFore,
      });
    };

    if (hasFloor69) {
      // 69th Floor (`+5.6m`, forward 72% of tower) + Plywood Formwork Ramp climbing up from 68th Floor!
      const f69LenFrac = 0.72;
      const f69ZOff = -halfLength * (1.0 - f69LenFrac);
      addFloorDeck(FLOOR_69_Y, 0.94, f69ZOff, f69LenFrac);

      // Wide central Plywood Formwork Ramp (`68th -> 69th Floor`, between the `-5.4m` and `+5.4m` H-columns!)
      const z69AftEdge = f69ZOff + halfLength * f69LenFrac;
      addFormworkRamp(0.0, Math.min(halfLength - 0.5, z69AftEdge + 12.2), z69AftEdge - 0.6, 4.3, FLOOR_68_Y, FLOOR_69_Y);

      // Tilted Concrete-Pour Street-Chasm Launch Ramp at the front edge of 69th Floor (`if !hasFloor70`, i.e., Tower B!)
      if (!hasFloor70) {
        addFormworkRamp(
          0.0,
          -halfLength + 10.5,
          -halfLength - 1.2,
          4.8,
          FLOOR_69_Y,
          FLOOR_69_Y + 2.35
        );
      }
    }

    if (hasFloor70) {
      // 70th Penthouse Girder Deck (`+9.2m`, forward 38% of tower) + Formwork Ramp (`69th -> 70th`) + Street-Chasm Launch Ramp!
      const f70LenFrac = 0.38;
      const f70ZOff = -halfLength * (1.0 - f70LenFrac);
      addFloorDeck(FLOOR_70_Y, 0.86, f70ZOff, f70LenFrac);

      // Side Formwork Ramp (`lx = -9.2m`, clear of H-columns!) climbing cleanly from `69th -> 70th Floor`!
      const z70AftEdge = f70ZOff + halfLength * f70LenFrac;
      addFormworkRamp(-9.2, z70AftEdge + 12.2, z70AftEdge - 0.6, 3.6, FLOOR_69_Y, FLOOR_70_Y);

      // Dramatic Tilted Plywood Concrete-Pour Street-Chasm Launch Ramp on 70th Floor (`+9.2m -> +11.6m`)!
      addFormworkRamp(
        0.0,
        -halfLength + 10.0,
        -halfLength - 1.4,
        5.2,
        FLOOR_70_Y,
        FLOOR_70_Y + 2.4
      );
    }

    // Also add a 68th-Floor Front-Brink Concrete-Pour Launch Ramp (`lx = +9.8m`) so ground-floor runners can jump the chasm too!
    if (seedIdx >= 0) {
      addFormworkRamp(
        9.8,
        -halfLength + 9.5,
        -halfLength - 1.0,
        3.8,
        FLOOR_68_Y,
        FLOOR_68_Y + 1.95
      );
    }

    if (beamMats.length > 0) {
      const bIm = new THREE.InstancedMesh(this.unitBoxGeo, this.redIronMat, beamMats.length);
      for (let i = 0; i < beamMats.length; i++) bIm.setMatrixAt(i, beamMats[i]);
      bIm.instanceMatrix.needsUpdate = true;
      bIm.castShadow = true;
      chunkGroup.add(bIm);
      // Match towerGroup transform!
      bIm.position.set(centerX, 0, centerZ);
      bIm.rotation.y = yaw;
    }

    if (seedIdx >= 0) {
      // 3. Smashable Perimeter Safety Barriers along the Front Jump Brink (`68th`, `69th`, `70th` floors)!
      const barrierSpecs: Array<{ lx: number; y: number; lz: number }> = [
        { lx: -9.5, y: FLOOR_68_Y, lz: -halfLength + 0.5 },
        { lx: 0.0, y: FLOOR_68_Y, lz: -halfLength + 0.5 },
        { lx: 9.8, y: FLOOR_68_Y + 1.85, lz: -halfLength - 0.6 },
      ];
      if (hasFloor69) {
        barrierSpecs.push({ lx: -7.5, y: FLOOR_69_Y, lz: -halfLength + 0.5 });
      }
      if (hasFloor70) {
        barrierSpecs.push({ lx: 0.0, y: FLOOR_70_Y + 2.25, lz: -halfLength - 0.9 });
      }

      for (const bs of barrierSpecs) {
        const w = toWorldXZ(bs.lx, bs.lz);
        const bMesh = new THREE.Mesh(this.unitBoxGeo, this.safetyBarrierMat);
        bMesh.position.set(w.wx, bs.y + 0.62, w.wz);
        bMesh.rotation.y = yaw;
        bMesh.scale.set(4.8, 1.15, 0.28);
        bMesh.castShadow = true;
        chunkGroup.add(bMesh);

        barriersOut.push({
          worldX: w.wx,
          worldY: bs.y + 0.62,
          worldZ: w.wz,
          yaw,
          halfWidth: 2.4,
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

      // 4. Cycling Exterior Twin-Mast Construction Freight Hoist (`68th <-> 70th Floor` elevator bridge on side facade!)
      const hoistSide = seedIdx % 2 === 0 ? 1 : -1;
      const hoistLx = hoistSide * (halfWidth + 4.15);
      const hoistLz = -2.0;
      const hWorld = toWorldXZ(hoistLx, hoistLz);
      const hoistMaxY = hasFloor70 ? FLOOR_70_Y : FLOOR_69_Y;

      // Twin Lattice Guide Masts bolted to the skyscraper exterior!
      for (const zMastOff of [-3.6, 3.6]) {
        const mWorld = toWorldXZ(hoistSide * (halfWidth + 0.45), hoistLz + zMastOff);
        const mast = new THREE.Mesh(this.unitBoxGeo, this.redIronMat);
        mast.position.set(mWorld.wx, -16.0, mWorld.wz);
        mast.rotation.y = yaw;
        mast.scale.set(0.75, 58.0, 0.75);
        chunkGroup.add(mast);
      }

      const cageGroup = new THREE.Group();
      cageGroup.position.set(hWorld.wx, FLOOR_68_Y, hWorld.wz);
      cageGroup.rotation.y = yaw;
      chunkGroup.add(cageGroup);

      const cageFloor = new THREE.Mesh(this.unitBoxGeo, this.plywoodFormworkMat);
      cageFloor.position.set(0, -0.14, 0);
      cageFloor.scale.set(8.2, 0.28, 12.8);
      cageFloor.castShadow = true;
      cageFloor.receiveShadow = true;
      cageGroup.add(cageFloor);

      const outerRail = new THREE.Mesh(this.unitBoxGeo, this.craneYellowMat);
      outerRail.position.set(hoistSide * 3.85, 0.65, 0);
      outerRail.scale.set(0.24, 1.3, 12.6);
      cageGroup.add(outerRail);

      hoistsOut.push({
        worldX: hWorld.wx,
        worldZ: hWorld.wz,
        yaw,
        halfWidth: 4.1,
        halfLength: 6.4,
        minY: FLOOR_68_Y,
        maxY: hoistMaxY,
        period: 6.8,
        phase: seedIdx * 1.9,
        liveY: FLOOR_68_Y,
        liveVelY: 0,
        cageGroup,
      });

      // 5. Breakaway Cantilevered Scaffolding Planks (`3 sequential bays` jutting out along the opposite exterior edge!)
      const scafSide = -hoistSide;
      for (let b = 0; b < 3; b++) {
        const bayLz = halfLength * 0.48 - b * 11.2;
        const sWorld = toWorldXZ(scafSide * (halfWidth + 3.05), bayLz);
        const scafGroup = new THREE.Group();
        scafGroup.position.set(sWorld.wx, FLOOR_68_Y, sWorld.wz);
        scafGroup.rotation.y = yaw;
        chunkGroup.add(scafGroup);

        const planks = new THREE.Mesh(this.unitBoxGeo, this.scaffoldPlankMat);
        planks.position.set(0, -0.1, 0);
        planks.scale.set(6.2, 0.2, 10.8);
        planks.castShadow = true;
        planks.receiveShadow = true;
        scafGroup.add(planks);

        // Steel Outrigger Brackets & Outer Scaffold Pipe Handrail
        for (const zBr of [-4.2, 4.2]) {
          const strut = new THREE.Mesh(this.unitBoxGeo, this.craneYellowMat);
          strut.position.set(-scafSide * 0.4, -1.15, zBr);
          strut.rotation.z = scafSide * 0.55;
          strut.scale.set(5.8, 0.22, 0.22);
          scafGroup.add(strut);
        }
        const pipeRail = new THREE.Mesh(this.unitBoxGeo, this.craneYellowMat);
        pipeRail.position.set(scafSide * 2.95, 0.55, 0);
        pipeRail.scale.set(0.14, 1.05, 10.6);
        scafGroup.add(pipeRail);

        scaffoldsOut.push({
          worldX: sWorld.wx,
          baseWorldY: FLOOR_68_Y,
          worldZ: sWorld.wz,
          yaw,
          halfWidth: 3.1,
          halfLength: 5.4,
          state: 'INTACT',
          timer: 0,
          sagDropY: 0,
          fallVelY: 0,
          group: scafGroup,
        });
      }
    }

    return {
      centerX,
      centerZ,
      yaw,
      halfWidth,
      halfLength,
      floor68Y: FLOOR_68_Y,
      floor69Y: FLOOR_69_Y,
      floor70Y: FLOOR_70_Y,
      hasFloor69,
      hasFloor70,
      ramps,
      columns,
    };
  }

  // ===========================================================================
  // 2. ROTATING 62M YELLOW HAMMERHEAD LATTICE TOWER CRANE (`SLEWING JIB BRIDGE`)
  // ===========================================================================

  private buildSlewingHammerheadCrane(
    chunkGroup: THREE.Group,
    mastX: number,
    mastZ: number,
    baseYaw: number,
    chunkIndex: number
  ): SlewingTowerCraneInstance {
    const jibDeckY = FLOOR_69_Y; // +5.6m — aligns seamlessly with 69th Floor decks!
    const jibLength = 42.0; // 42m forward jib + 18m counter-jib = 60m total hammerhead span!
    const jibHalfWidth = 3.35; // 6.7m wide grated crane boom catwalk!

    // Vertical Yellow Lattice Tower Mast plunging 48m down into the 350m cloud sea!
    const mastH = jibDeckY - -46.0;
    const mast = new THREE.Mesh(this.unitBoxGeo, this.craneYellowMat);
    mast.position.set(mastX, -46.0 + mastH * 0.5, mastZ);
    mast.scale.set(2.8, mastH, 2.8);
    mast.castShadow = true;
    chunkGroup.add(mast);

    // Slewing Upper Assembly (`Turntable + Operator Cab + Apex Cathead + Counter-Jib + 42m Forward Jib`)
    const slewGroup = new THREE.Group();
    slewGroup.position.set(mastX, jibDeckY, mastZ);
    slewGroup.rotation.y = baseYaw;
    chunkGroup.add(slewGroup);

    // Drivable 42m Forward Yellow Crane Jib Catwalk (`z = +4.0 .. -jibLength`)!
    const totalWalkLen = jibLength + 4.5;
    const walkZMid = (-jibLength + 4.5) * 0.5;
    const jibDeck = new THREE.Mesh(this.unitBoxGeo, this.qDeckSteelMat);
    jibDeck.position.set(0, -0.14, walkZMid);
    jibDeck.scale.set(jibHalfWidth * 2.0, 0.28, totalWalkLen);
    jibDeck.castShadow = true;
    jibDeck.receiveShadow = true;
    slewGroup.add(jibDeck);

    // Yellow Lattice Side Trusses + Overhead Cathead Tower (`+11.5m`) & Pendant Stay Cables!
    for (const side of [-1, 1]) {
      const bottomChord = new THREE.Mesh(this.unitBoxGeo, this.craneYellowMat);
      bottomChord.position.set(side * (jibHalfWidth + 0.22), 0.35, walkZMid);
      bottomChord.scale.set(0.38, 0.72, totalWalkLen);
      slewGroup.add(bottomChord);

      const catLeg = new THREE.Mesh(this.unitBoxGeo, this.craneYellowMat);
      catLeg.position.set(side * 2.6, 5.8, 0);
      catLeg.scale.set(0.55, 11.6, 0.55);
      slewGroup.add(catLeg);

      // Forestay cable from Cathead (`y = +11.4m, z = 0`) out to Jib Tip (`y = +0.5m, z = -jibLength * 0.85`)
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

    // 18m Overhead Counter-Jib (`elevated at y = +5.2m` so cars board the rear jib deck cleanly underneath!)
    for (const side of [-2.4, 2.4]) {
      const cArm = new THREE.Mesh(this.unitBoxGeo, this.craneYellowMat);
      cArm.position.set(side, 5.4, 9.5);
      cArm.scale.set(0.48, 0.85, 18.0);
      slewGroup.add(cArm);
    }
    const counterBlocks = new THREE.Mesh(this.unitBoxGeo, this.concreteBallastMat);
    counterBlocks.position.set(0, 5.2, 16.5);
    counterBlocks.scale.set(5.6, 3.6, 4.2);
    counterBlocks.castShadow = true;
    slewGroup.add(counterBlocks);

    // Jib-Tip Launch Ramp Lip (`-jibLength`)!
    const tipRamp = new THREE.Mesh(this.unitBoxGeo, this.plywoodFormworkMat);
    tipRamp.position.set(0, 0.32, -jibLength + 2.2);
    tipRamp.rotation.x = 0.16;
    tipRamp.scale.set(jibHalfWidth * 1.9, 0.22, 4.4);
    slewGroup.add(tipRamp);

    return {
      mastX,
      mastZ,
      jibDeckY,
      baseYaw,
      slewAmpYaw: 0.34, // Slews ±14.2m at the 42m jib tip between staggered skyscrapers!
      slewFreq: 0.64,
      slewPhase: chunkIndex * 1.65,
      liveYaw: baseYaw,
      liveAngularVelYaw: 0,
      jibLength,
      jibHalfWidth,
      slewGroup,
    };
  }

  // ===========================================================================
  // 3. SWINGING CABLE-SLUNG RED-IRON I-BEAM BUNDLE (`MID-AIR PENDULUM BRIDGE`)
  // ===========================================================================

  private buildSwingingGirderBundle(
    chunkGroup: THREE.Group,
    anchorX: number,
    centerZ: number,
    yaw: number,
    phase: number
  ): SwingingGirderBundleInstance {
    const anchorY = 28.0;
    const baseDeckY = FLOOR_68_Y + 0.18; // +2.18m — bridges 68th-Floor street chasm!
    const halfWidth = 3.65; // 7.3m wide I-beam bundle!
    const halfLength = 8.9; // 17.8m long!

    // Overhead Sky-Crane Spreader Beam at `y = +28m`
    const overheadSpreader = new THREE.Mesh(this.unitBoxGeo, this.craneYellowMat);
    overheadSpreader.position.set(anchorX, anchorY, centerZ);
    overheadSpreader.rotation.y = yaw;
    overheadSpreader.scale.set(16.0, 0.85, 1.2);
    chunkGroup.add(overheadSpreader);

    const cableGroup = new THREE.Group();
    cableGroup.position.set(anchorX, anchorY, centerZ);
    cableGroup.rotation.y = yaw;
    chunkGroup.add(cableGroup);

    const cableLen = anchorY - baseDeckY;
    for (const xCab of [-2.8, 2.8]) {
      for (const zCab of [-5.2, 5.2]) {
        const cab = new THREE.Mesh(this.cylGeo, this.darkCableMat);
        cab.position.set(xCab, -cableLen * 0.5, zCab);
        cab.scale.set(0.16, cableLen, 0.16);
        cableGroup.add(cab);
      }
    }

    const bundleGroup = new THREE.Group();
    bundleGroup.position.set(anchorX, baseDeckY, centerZ);
    bundleGroup.rotation.y = yaw;
    chunkGroup.add(bundleGroup);

    // 5 Bundled Red-Oxide Structural Steel I-Beams strapped with yellow spreader clamps + top grated plate!
    for (let g = -2; g <= 2; g++) {
      const girder = new THREE.Mesh(this.unitBoxGeo, this.redIronMat);
      girder.position.set(g * 1.48, -0.42, 0);
      girder.scale.set(0.92, 0.78, halfLength * 2.0);
      girder.castShadow = true;
      bundleGroup.add(girder);
    }

    const topPlate = new THREE.Mesh(this.unitBoxGeo, this.qDeckSteelMat);
    topPlate.position.set(0, -0.05, 0);
    topPlate.scale.set(halfWidth * 2.0, 0.14, halfLength * 1.96);
    topPlate.receiveShadow = true;
    bundleGroup.add(topPlate);

    for (const zClamp of [-5.2, 5.2]) {
      const clampBar = new THREE.Mesh(this.unitBoxGeo, this.craneYellowMat);
      clampBar.position.set(0, -0.35, zClamp);
      clampBar.scale.set(halfWidth * 2.08, 0.95, 0.55);
      bundleGroup.add(clampBar);
    }

    return {
      anchorX,
      anchorY,
      centerZ,
      baseDeckY,
      yaw,
      swingAmpX: 5.8, // Swings ±5.8m across the street chasm!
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
  // 4. DISTANT LIT METROPOLITAN SKYLINE TOWERS PIERCING THE 350M CLOUD DECK
  // ===========================================================================

  private buildDistantSkylineBackdrop(
    chunkGroup: THREE.Group,
    chunkIndex: number,
    zStart: number,
    zLength: number,
    sampleCourseX: (z: number) => number
  ): void {
    const rng = mulberry32(chunkIndex * 4177 + 309);
    const towerMats: THREE.Matrix4[] = [];
    const beaconMats: THREE.Matrix4[] = [];

    for (let i = 0; i < 8; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const z = zStart - (i + 0.5) * (zLength / 8);
      const x = sampleCourseX(z) + side * lerp(58.0, 128.0, rng());
      const w = lerp(14.0, 26.0, rng());
      const d = lerp(14.0, 26.0, rng());
      const topY = lerp(-8.0, 34.0, rng());
      const h = topY - -55.0;

      this._dummy.position.set(x, -55.0 + h * 0.5, z);
      this._dummy.rotation.set(0, rng() * 0.4, 0);
      this._dummy.scale.set(w, h, d);
      this._dummy.updateMatrix();
      towerMats.push(this._dummy.matrix.clone());

      // Red FAA rooftop warning beacon!
      this._dummy.position.set(x, topY + 0.8, z);
      this._dummy.rotation.set(0, 0, 0);
      this._dummy.scale.setScalar(1.9);
      this._dummy.updateMatrix();
      beaconMats.push(this._dummy.matrix.clone());
    }

    const tIm = new THREE.InstancedMesh(
      this.unitBoxGeo,
      this.distantSkylineMat,
      towerMats.length
    );
    for (let i = 0; i < towerMats.length; i++) tIm.setMatrixAt(i, towerMats[i]);
    tIm.instanceMatrix.needsUpdate = true;
    chunkGroup.add(tIm);

    const bIm = new THREE.InstancedMesh(
      this.beaconSphereGeo,
      this.faaRedBeaconMat,
      beaconMats.length
    );
    for (let i = 0; i < beaconMats.length; i++) bIm.setMatrixAt(i, beaconMats[i]);
    bIm.instanceMatrix.needsUpdate = true;
    chunkGroup.add(bIm);
  }

  // ===========================================================================
  // LIVE MULTI-FLOOR HEIGHT, SLEWING/SWINGING VELOCITY & 240HZ COLLISIONS
  // ===========================================================================

  private worldToLocalXZ(
    originX: number,
    originZ: number,
    yaw: number,
    wx: number,
    wz: number
  ): { lx: number; lz: number } {
    const dx = wx - originX;
    const dz = wz - originZ;
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    return {
      lx: dx * cosY - dz * sinY,
      lz: dx * sinY + dz * cosY,
    };
  }

  public sampleLiveSkyscraperSurface(
    data: SkyscraperRigChunkData,
    x: number,
    z: number,
    referenceY?: number
  ): { active: boolean; height: number; waterDepth: number } {
    let bestH = -Infinity;
    let found = false;

    const acceptTier = (candidateY: number): boolean => {
      if (referenceY !== undefined && candidateY > FLOOR_68_Y + 1.55) {
        if (referenceY < candidateY - 1.75) {
          return false;
        }
      }
      return true;
    };

    // 1. Multi-Floor Red-Iron Skyscraper Skeletons (`68th = +2.0m`, `69th = +5.6m`, `70th = +9.2m` + Formwork Ramps)!
    for (let i = 0; i < data.towers.length; i++) {
      const tw = data.towers[i];
      if (Math.abs(z - tw.centerZ) > tw.halfLength + 6.0) continue;
      const loc = this.worldToLocalXZ(tw.centerX, tw.centerZ, tw.yaw, x, z);

      // 68th Floor (`full footprint`)
      if (Math.abs(loc.lx) <= tw.halfWidth && Math.abs(loc.lz) <= tw.halfLength + 0.5) {
        if (tw.floor68Y > bestH) {
          bestH = tw.floor68Y;
          found = true;
        }
      }

      // 69th Floor (`forward 72%`)
      if (tw.hasFloor69) {
        const f69LenFrac = 0.72;
        const f69ZOff = -tw.halfLength * (1.0 - f69LenFrac);
        const f69HalfL = tw.halfLength * f69LenFrac;
        if (
          Math.abs(loc.lx) <= tw.halfWidth * 0.94 &&
          Math.abs(loc.lz - f69ZOff) <= f69HalfL + 0.45 &&
          acceptTier(tw.floor69Y)
        ) {
          if (tw.floor69Y > bestH) {
            bestH = tw.floor69Y;
            found = true;
          }
        }
      }

      // 70th Penthouse Floor (`forward 38%`)
      if (tw.hasFloor70) {
        const f70LenFrac = 0.38;
        const f70ZOff = -tw.halfLength * (1.0 - f70LenFrac);
        const f70HalfL = tw.halfLength * f70LenFrac;
        if (
          Math.abs(loc.lx) <= tw.halfWidth * 0.86 &&
          Math.abs(loc.lz - f70ZOff) <= f70HalfL + 0.45 &&
          acceptTier(tw.floor70Y)
        ) {
          if (tw.floor70Y > bestH) {
            bestH = tw.floor70Y;
            found = true;
          }
        }
      }

      // Plywood Concrete-Pour Formwork Ramps!
      for (let r = 0; r < tw.ramps.length; r++) {
        const rmp = tw.ramps[r];
        if (
          Math.abs(loc.lx - rmp.localX) <= rmp.halfWidth &&
          loc.lz <= rmp.zAft + 0.45 &&
          loc.lz >= rmp.zFore - 0.35
        ) {
          const t = clamp((rmp.zAft - loc.lz) / Math.max(0.5, rmp.zAft - rmp.zFore), 0, 1);
          const ry = lerp(rmp.yAft, rmp.yFore, t);
          if (acceptTier(ry) && ry > bestH) {
            bestH = ry;
            found = true;
          }
        }
      }
    }

    // 2. Rotating 62m Yellow Hammerhead Tower Crane Jib Catwalk (`+5.6m` + tip launch ramp)!
    for (let i = 0; i < data.towerCranes.length; i++) {
      const cr = data.towerCranes[i];
      if (Math.abs(z - cr.mastZ) > cr.jibLength + 8.0) continue;
      const loc = this.worldToLocalXZ(cr.mastX, cr.mastZ, cr.liveYaw, x, z);
      if (
        Math.abs(loc.lx) <= cr.jibHalfWidth &&
        loc.lz <= 4.5 &&
        loc.lz >= -cr.jibLength - 0.5
      ) {
        let jy = cr.jibDeckY;
        if (loc.lz < -cr.jibLength + 4.4) {
          const kt = clamp((-cr.jibLength + 4.4 - loc.lz) / 4.4, 0, 1);
          jy += kt * 0.68;
        }
        if (acceptTier(jy) && jy > bestH) {
          bestH = jy;
          found = true;
        }
      }
    }

    // 3. Swinging Cable-Slung Steel I-Beam Bundles!
    for (let i = 0; i < data.swingingGirders.length; i++) {
      const gb = data.swingingGirders[i];
      if (Math.abs(z - gb.centerZ) > gb.halfLength + 6.0) continue;
      const loc = this.worldToLocalXZ(gb.liveX, gb.centerZ, gb.yaw, x, z);
      if (Math.abs(loc.lx) <= gb.halfWidth && Math.abs(loc.lz) <= gb.halfLength + 0.6) {
        const gy = gb.liveY + Math.sin(gb.liveRoll) * loc.lx;
        if (acceptTier(gy) && gy > bestH) {
          bestH = gy;
          found = true;
        }
      }
    }

    // 4. Cycling Twin-Mast Exterior Construction Freight Hoists!
    for (let i = 0; i < data.hoists.length; i++) {
      const hs = data.hoists[i];
      if (Math.abs(z - hs.worldZ) > hs.halfLength + 3.0) continue;
      const loc = this.worldToLocalXZ(hs.worldX, hs.worldZ, hs.yaw, x, z);
      if (Math.abs(loc.lx) <= hs.halfWidth && Math.abs(loc.lz) <= hs.halfLength + 0.5) {
        if (acceptTier(hs.liveY) && hs.liveY > bestH) {
          bestH = hs.liveY;
          found = true;
        }
      }
    }

    // 5. Breakaway Cantilevered Scaffolding Planks (`active until SNAPPED!`)!
    for (let i = 0; i < data.scaffolds.length; i++) {
      const sc = data.scaffolds[i];
      if (sc.state === 'SNAPPED') continue;
      if (Math.abs(z - sc.worldZ) > sc.halfLength + 2.5) continue;
      const loc = this.worldToLocalXZ(sc.worldX, sc.worldZ, sc.yaw, x, z);
      if (Math.abs(loc.lx) <= sc.halfWidth && Math.abs(loc.lz) <= sc.halfLength + 0.4) {
        const sy = sc.baseWorldY + sc.sagDropY;
        if (sy > bestH) {
          bestH = sy;
          found = true;
        }
      }
    }

    if (found) {
      return { active: true, height: bestH, waterDepth: 0 };
    }

    return { active: false, height: -58.0, waterDepth: 0 };
  }

  /**
   * Feeds live `ω × r` Slewing Yellow Tower-Crane Jib velocity AND Swinging Cable-Slung
   * I-Beam Bundle pendulum velocity into the 240Hz tire contact patch!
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

    // 3. Cycling Exterior Twin-Mast Construction Freight Hoist (`vertical elevator velocity vy`)!
    for (let i = 0; i < data.hoists.length; i++) {
      const hs = data.hoists[i];
      if (Math.abs(z - hs.worldZ) > hs.halfLength + 3.0) continue;
      const loc = this.worldToLocalXZ(hs.worldX, hs.worldZ, hs.yaw, x, z);
      if (Math.abs(loc.lx) <= hs.halfWidth && Math.abs(loc.lz) <= hs.halfLength + 0.5) {
        outVel.set(0, hs.liveVelY, 0);
        return true;
      }
    }

    return false;
  }

  /**
   * 240Hz Collisions & Dynamic Destruction:
   *  - Interior Riveted Steel H-Columns (solid metallic rebound!)
   *  - Smashable Perimeter Safety Barriers (shatter & fly off into the 350m abyss with zero speed loss!)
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

    // 2. Interior Riveted Steel H-Columns!
    const hullOffsets = [-1.95, 0.0, 1.95];
    const sphereRad = 0.98;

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
  }

  // ===========================================================================
  // CHUNK & GLOBAL 350M SKYLINE ANIMATION STEP
  // ===========================================================================

  public stepChunkHazards(
    data: SkyscraperRigChunkData,
    dt: number,
    elapsed: number,
    vehiclePos: THREE.Vector3,
    passiveObserver: boolean
  ): void {
    const clampedDt = Math.min(dt, 0.033);

    // 1. Step Slewing 60m Yellow Hammerhead Tower Cranes!
    for (let i = 0; i < data.towerCranes.length; i++) {
      const cr = data.towerCranes[i];
      const arg = elapsed * cr.slewFreq + cr.slewPhase;
      cr.liveYaw = cr.baseYaw + Math.sin(arg) * cr.slewAmpYaw;
      cr.liveAngularVelYaw = Math.cos(arg) * cr.slewAmpYaw * cr.slewFreq;
      cr.slewGroup.rotation.y = cr.liveYaw;
    }

    // 2. Step Swinging Cable-Slung Red-Iron I-Beam Bundles (`Mid-Air Pendulum Physics`)!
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

    // 3. Step Cycling Exterior Twin-Mast Construction Freight Hoists (`with top & bottom floor dwells!`)
    for (let i = 0; i < data.hoists.length; i++) {
      const hs = data.hoists[i];
      const u = ((((elapsed + hs.phase) % hs.period) + hs.period) % hs.period) / hs.period;
      // Smooth trapezoid cycle with generous dwells at 68th Floor (`0..0.18`) and Top Floor (`0.46..0.68`)!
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
      const prevY = hs.liveY;
      hs.liveY = lerp(hs.minY, hs.maxY, elevFrac);
      hs.liveVelY = (hs.liveY - prevY) / Math.max(clampedDt, 1e-4);
      hs.cageGroup.position.y = hs.liveY;
    }

    // 4. Step Breakaway Cantilevered Scaffolding Planks (`groan & sag -> snap away behind rear tires!`)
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
        sc.sagDropY = -0.82 * sagFrac;
        sc.group.position.y = sc.baseWorldY + sc.sagDropY;
        sc.group.rotation.z = Math.sin(sc.timer * 34.0) * 0.04 + sagFrac * 0.12;

        if (sc.timer >= 0.58) {
          sc.state = 'SNAPPED';
          sc.timer = 0;
          sc.fallVelY = -4.5;
          if (this.onScaffoldSnap) {
            this.onScaffoldSnap(new THREE.Vector3(sc.worldX, sc.baseWorldY, sc.worldZ));
          }
        }
      } else if (sc.state === 'SNAPPED') {
        sc.timer += clampedDt;
        sc.fallVelY -= 24.0 * clampedDt;
        sc.group.position.y += sc.fallVelY * clampedDt;
        sc.group.rotation.z += 1.6 * clampedDt;
        sc.group.rotation.x += 0.9 * clampedDt;
        if (sc.group.position.y < CLOUD_DECK_Y - 6.0) {
          sc.group.visible = false;
        }
        // Rebuild after 7.2s for continuous replayability!
        if (sc.timer >= 7.2) {
          sc.state = 'INTACT';
          sc.timer = 0;
          sc.sagDropY = 0;
          sc.fallVelY = 0;
          sc.group.visible = true;
          sc.group.position.set(sc.worldX, sc.baseWorldY, sc.worldZ);
          sc.group.rotation.set(0, sc.yaw, 0);
        }
      }
    }

    // 5. Step Smashed Perimeter Safety Barriers tumbling into the 350m abyss!
    for (let b = 0; b < data.barriers.length; b++) {
      const br = data.barriers[b];
      if (!br.smashed) continue;
      br.respawnTimer -= clampedDt;
      br.velY -= 22.0 * clampedDt;
      br.mesh.position.x += br.velX * clampedDt;
      br.mesh.position.y += br.velY * clampedDt;
      br.mesh.position.z += br.velZ * clampedDt;
      br.mesh.rotation.x += br.rotVelX * clampedDt;
      br.mesh.rotation.z += br.rotVelZ * clampedDt;

      if (br.mesh.position.y < CLOUD_DECK_Y - 5.0) {
        br.mesh.visible = false;
      }
      if (br.respawnTimer <= 0) {
        br.smashed = false;
        br.mesh.visible = true;
        br.mesh.position.set(br.worldX, br.worldY, br.worldZ);
        br.mesh.rotation.set(0, br.yaw, 0);
      }
    }
  }

  public stepGlobalSkyscraperAtmosphere(
    active: boolean,
    focusPos: THREE.Vector3,
    elapsed: number,
    dt: number
  ): void {
    this.atmosphereFxGroup.visible = active;
    if (!active) return;

    const clampedDt = Math.min(dt, 0.05);
    this.cloudDeckMesh.position.x = Math.floor(focusPos.x / 32.0) * 32.0;
    this.cloudDeckMesh.position.z = Math.floor(focusPos.z / 32.0) * 32.0 - 90.0;
    this.cloudDeckMat.uniforms.uTime.value = elapsed;

    const posAttr = this.sparkParticles.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < this.sparkCount; i++) {
      let px = this.sparkPositions[i * 3 + 0];
      let py = this.sparkPositions[i * 3 + 1];
      let pz = this.sparkPositions[i * 3 + 2];

      px += (8.5 + Math.sin(elapsed * 1.8 + i) * 3.0) * clampedDt;
      py -= 2.2 * clampedDt;
      pz += 5.5 * clampedDt;

      if (pz > focusPos.z + 55.0) pz -= 230.0;
      else if (pz < focusPos.z - 175.0) pz += 230.0;

      if (px > focusPos.x + 55.0) px -= 110.0;
      else if (px < focusPos.x - 55.0) px += 110.0;

      if (py < -8.0) py = 26.0;

      this.sparkPositions[i * 3 + 0] = px;
      this.sparkPositions[i * 3 + 1] = py;
      this.sparkPositions[i * 3 + 2] = pz;
    }
    posAttr.needsUpdate = true;
  }
}
