import * as THREE from 'three';
import { ProceduralTextureLibrary } from '../graphics/proceduralTextures';
import { clamp, lerp, mulberry32, smoothstep } from '../math/noise';

export type DetonationCyclePhase =
  | 'INTACT_SAFE'
  | 'SIREN_COUNTDOWN'
  | 'SEQUENTIAL_DETONATION'
  | 'SHELF_BLOWN_BAILEY_OPEN';

export interface DynamiteChargeNode {
  worldX: number;
  worldY: number;
  worldZ: number;
  detonateOffsetSec: number;
  firedThisCycle: boolean;
  flashScale: number;
  canisterGroup: THREE.Group;
  fireballMesh: THREE.Mesh;
}

export interface DetonationShelfZone {
  centerX: number;
  zAft: number;
  zFore: number;
  shelfMinLx: number; // `-1.8m` (canyon edge of outer road shelf)
  shelfMaxLx: number; // `+5.0m` (fracture seam next to inner dozer cut-bench)
  deckY: number; // `+6.4m`
  cyclePeriod: number; // `14.5s`
  phaseOffset: number;
  phase: DetonationCyclePhase;
  sirenTriggeredThisCycle: boolean;
  /** `0.0` = intact flush at `+6.4m`, `1.0` = blown away & plunged `-28m` into canyon! */
  collapseFrac: number;
  /** `0.0` = retracted on aft abutment, `1.0` = Steel Bailey Bridge fully launched across blown gap! */
  baileyDeployFrac: number;
  baileyLiveEndZ: number;
  baileyLiveVelZ: number;
  baileyHalfWidth: number;
  baileyCenterLx: number;
  outerShelfMeshGroup: THREE.Group;
  baileyBridgeGroup: THREE.Group;
  sirenRotors: THREE.Object3D[];
  sirenBeacons: THREE.Mesh[];
  fuseSparkMesh: THREE.Mesh;
  charges: DynamiteChargeNode[];
}

export interface DozerClearanceUnit {
  laneX: number;
  deckY: number;
  zHome: number;
  travelAmpZ: number;
  freq: number;
  phase: number;
  halfWidth: number;
  halfLength: number;
  roofY: number; // `+2.65m` above `deckY` (sloped rear engine deck / cab!)
  liveZ: number;
  liveVelZ: number;
  group: THREE.Group;
}

export interface TumblingBoulderInstance {
  worldZ: number;
  radius: number; // `1.65m .. 2.30m` (~6-ton canyon boulder!)
  period: number;
  phase: number;
  startLx: number; // `+14.0m` high on blasted cliff face
  endLx: number; // `-19.5m` plunging off lower switchback into `-46m` gorge
  liveX: number;
  liveY: number;
  liveVelX: number;
  liveVelY: number;
  activeHazard: boolean;
  mesh: THREE.Mesh;
  shadowDisc: THREE.Mesh;
}

export interface SwitchbackRampSpan {
  localX: number;
  halfWidth: number;
  zAft: number;
  zFore: number;
  yAft: number;
  yFore: number;
}

export interface TalusDebrisPatch {
  worldX: number;
  worldZ: number;
  radius: number;
}

export interface DynamiteCliffsideChunkData {
  chunkIndex: number;
  zStart: number;
  chunkLength: number;
  courseCenterX: number;
  detonationZone: DetonationShelfZone | null;
  dozers: DozerClearanceUnit[];
  boulders: TumblingBoulderInstance[];
  ramps: SwitchbackRampSpan[];
  talusPatches: TalusDebrisPatch[];
  lowerBaileyZMin: number;
  lowerBaileyZMax: number;
}

export const LOWER_SWITCHBACK_Y = 0.0;
export const UPPER_CLIFF_ROAD_Y = 6.4;
export const CANYON_GORGE_ABYSS_Y = -46.0;

/**
 * LEVEL [18]: CLIFFSIDE DETONATION ROAD & BOULDER-SLIDE BENCHES ('DYNAMITE_CLIFFSIDE')
 *
 * - Sheer red-basalt canyon-wall haul road (`+6.4m`) terraced alongside a lower boulder-slide
 *   switchback bench (`0.0m`) above a `-46m` canyon river gorge (`100% open sky above both benches!`).
 * - Sequential ANFO dynamite blasting charges & spinning crimson warning sirens: timed cliff-blasts
 *   detonate in sequence (`0..3`), unleashing `28,500 N` shockwaves and blowing the outer road shelf
 *   into the canyon abyss!
 * - Heavy yellow D9 crawler bulldozers clear the inner rock-cut bypass lane while a modular steel
 *   lattice Bailey bridge slides hydraulically across the blown cliff gap (plus a second Bailey truss
 *   spanning a washed-out lower switchback chasm).
 * - 6-ton granite/sandstone boulder avalanches tumble down the blasted cliff face, bouncing across
 *   the lower switchback road with full 240Hz momentum-transfer collisions!
 */
export class DynamiteCliffsideBuilder {
  public readonly atmosphereFxGroup = new THREE.Group();

  public onWarningSirenStart: ((worldPos: THREE.Vector3) => void) | null = null;
  public onCliffChargeDetonate: ((blastPos: THREE.Vector3, chargeIndex: number) => void) | null =
    null;
  public onBlastShockwaveHit: ((carPos: THREE.Vector3, intensity: number) => void) | null = null;
  public onBoulderAvalancheImpact: ((hitPos: THREE.Vector3) => void) | null = null;
  public onDozerBladeImpact: ((hitPos: THREE.Vector3) => void) | null = null;

  private shockwaveCalloutCooldown = 0;
  private impactCooldown = 0;

  // Shared Materials
  private readonly canyonRockMat: THREE.MeshStandardMaterial;
  private readonly cutBenchRoadMat: THREE.MeshStandardMaterial;
  private readonly outerShelfAsphaltMat: THREE.MeshStandardMaterial;
  private readonly talusGravelMat: THREE.MeshStandardMaterial;
  private readonly baileyOliveSteelMat: THREE.MeshStandardMaterial;
  private readonly baileyDeckGrateMat: THREE.MeshStandardMaterial;
  private readonly dozerYellowMat: THREE.MeshStandardMaterial;
  private readonly darkTrackIronMat: THREE.MeshStandardMaterial;
  private readonly dynamiteRedMat: THREE.MeshStandardMaterial;
  private readonly sirenBeaconMat: THREE.MeshStandardMaterial;
  private readonly detCordYellowMat: THREE.MeshStandardMaterial;
  private readonly fireballBlastMat: THREE.MeshStandardMaterial;
  private readonly boulderGraniteMat: THREE.MeshStandardMaterial;
  private readonly gorgeRiverMat: THREE.MeshStandardMaterial;

  // Shared Geometries
  private readonly unitBoxGeo: THREE.BoxGeometry;
  private readonly unitCylGeo: THREE.CylinderGeometry;
  private readonly boulderGeo: THREE.DodecahedronGeometry;
  private readonly fireballGeo: THREE.IcosahedronGeometry;
  private readonly shadowDiscGeo: THREE.CircleGeometry;

  // Ambient Drifting Canyon Blast-Dust Motes
  private readonly dustPoints: THREE.Points;
  private readonly dustPositions: Float32Array;
  private readonly dustCount = 260;
  private readonly _dummy = new THREE.Object3D();

  constructor(textures: ProceduralTextureLibrary) {
    this.canyonRockMat = new THREE.MeshStandardMaterial({
      color: 0x9a5236,
      map: textures.rock.map,
      normalMap: textures.rock.normalMap,
      roughness: 0.9,
      metalness: 0.05,
    });
    this.cutBenchRoadMat = new THREE.MeshStandardMaterial({
      color: 0x6f5848,
      map: textures.terrainDetail.map,
      normalMap: textures.terrainDetail.normalMap,
      roughness: 0.88,
      metalness: 0.05,
    });
    this.outerShelfAsphaltMat = new THREE.MeshStandardMaterial({
      color: 0x4b4846,
      map: textures.rock.map,
      roughness: 0.82,
      metalness: 0.08,
    });
    this.talusGravelMat = new THREE.MeshStandardMaterial({
      color: 0x845d44,
      map: textures.rock.map,
      roughness: 0.95,
      metalness: 0.02,
    });
    this.baileyOliveSteelMat = new THREE.MeshStandardMaterial({
      color: 0x6f7c46,
      roughness: 0.45,
      metalness: 0.72,
    });
    this.baileyDeckGrateMat = new THREE.MeshStandardMaterial({
      color: 0x52574c,
      roughness: 0.58,
      metalness: 0.65,
    });
    this.dozerYellowMat = new THREE.MeshStandardMaterial({
      color: 0xf0a61a,
      roughness: 0.38,
      metalness: 0.52,
    });
    this.darkTrackIronMat = new THREE.MeshStandardMaterial({
      color: 0x282a2e,
      roughness: 0.62,
      metalness: 0.76,
    });
    this.dynamiteRedMat = new THREE.MeshStandardMaterial({
      color: 0xd9261c,
      emissive: 0x4a0804,
      emissiveIntensity: 0.55,
      roughness: 0.42,
      metalness: 0.15,
    });
    this.sirenBeaconMat = new THREE.MeshStandardMaterial({
      color: 0xff2b1a,
      emissive: 0xff1e0a,
      emissiveIntensity: 2.2,
      roughness: 0.2,
    });
    this.detCordYellowMat = new THREE.MeshStandardMaterial({
      color: 0xffe44d,
      emissive: 0xffaa12,
      emissiveIntensity: 1.35,
      roughness: 0.3,
    });
    this.fireballBlastMat = new THREE.MeshStandardMaterial({
      color: 0xffb238,
      emissive: 0xff5a08,
      emissiveIntensity: 2.8,
      transparent: true,
      opacity: 0.88,
      roughness: 0.25,
    });
    this.boulderGraniteMat = new THREE.MeshStandardMaterial({
      color: 0x7c4b36,
      map: textures.rock.map,
      normalMap: textures.rock.normalMap,
      roughness: 0.88,
      metalness: 0.08,
    });
    this.gorgeRiverMat = new THREE.MeshStandardMaterial({
      color: 0x246d7a,
      emissive: 0x0b2a32,
      emissiveIntensity: 0.35,
      roughness: 0.24,
      metalness: 0.35,
    });

    this.unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);
    this.unitCylGeo = new THREE.CylinderGeometry(1, 1, 1, 14);
    this.boulderGeo = new THREE.DodecahedronGeometry(1, 1);
    this.fireballGeo = new THREE.IcosahedronGeometry(1, 2);
    this.shadowDiscGeo = new THREE.CircleGeometry(1, 14);
    this.shadowDiscGeo.rotateX(-Math.PI * 0.5);

    this.dustPositions = new Float32Array(this.dustCount * 3);
    for (let i = 0; i < this.dustCount; i++) {
      this.dustPositions[i * 3 + 0] = (Math.random() - 0.5) * 95;
      this.dustPositions[i * 3 + 1] = Math.random() * 28 - 4;
      this.dustPositions[i * 3 + 2] = (Math.random() - 0.5) * 140;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(this.dustPositions, 3));
    const dustMat = new THREE.PointsMaterial({
      color: 0xe6b892,
      size: 0.65,
      map: textures.particleSoft,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    });
    this.dustPoints = new THREE.Points(dustGeo, dustMat);
    this.dustPoints.frustumCulled = false;
    this.atmosphereFxGroup.add(this.dustPoints);
  }

  public resetState(): void {
    this.shockwaveCalloutCooldown = 0;
    this.impactCooldown = 0;
  }

  /**
   * Safe spawn recovery onto the solid Upper Cliffside Haul Apron (`+6.4m`)!
   */
  public findNearestCliffsideSpawn(
    _x: number,
    z: number,
    sampleCourseX: (z: number) => number
  ): { x: number; y: number; z: number; yaw: number } {
    if (z > -20.0) {
      return {
        x: sampleCourseX(z) + 4.5,
        y: UPPER_CLIFF_ROAD_Y + 0.85,
        z,
        yaw: 0,
      };
    }
    const chunkLen = 112.0;
    const cIdx = Math.max(0, Math.floor(-z / chunkLen));
    const zStart = -cIdx * chunkLen;
    const relZ = zStart - z; // 0..112
    // If inside the blown outer shelf zone (`20..74`), spawn on the solid Inner Cut-Rock Dozer Lane (`lx = +7.8m`)!
    const safeLx = relZ >= 18.0 && relZ <= 76.0 ? 7.8 : 4.5;
    return {
      x: sampleCourseX(z) + safeLx,
      y: UPPER_CLIFF_ROAD_Y + 0.85,
      z,
      yaw: 0,
    };
  }

  /**
   * Live HUD Zone & Blasting Status Readout!
   */
  public sampleHudZoneStatus(
    data: DynamiteCliffsideChunkData | null | undefined,
    x: number,
    y: number,
    z: number
  ): string {
    if (!data || data.chunkIndex < 0) {
      return 'CLIFFSIDE STAGING BENCH · UPPER HAUL ROAD (+6.4M)';
    }
    const lx = x - data.courseCenterX;
    if (y < 3.2 || lx < -2.2) {
      if (z <= data.lowerBaileyZMax && z >= data.lowerBaileyZMin) {
        return 'LOWER BAILEY TRUSS BRIDGE · CANYON GORGE CROSSING';
      }
      return 'LOWER BOULDER-SLIDE SWITCHBACK · WATCH 6-TON ROCKFALL!';
    }
    const dz = data.detonationZone;
    if (dz && z <= dz.zAft && z >= dz.zFore) {
      if (lx >= dz.shelfMaxLx) {
        return 'INNER DOZER CUT-LANE · BULLDOZER CLEARED BYPASS';
      }
      if (dz.phase === 'SIREN_COUNTDOWN') {
        return 'WARNING SIRENS ACTIVE · BLASTING CHARGES ARMED!';
      }
      if (dz.phase === 'SEQUENTIAL_DETONATION') {
        return 'CLIFF CHARGES DETONATING · OUTER SHELF BLOWING AWAY!';
      }
      if (dz.phase === 'SHELF_BLOWN_BAILEY_OPEN') {
        return 'STEEL BAILEY BRIDGE DEPLOYED · CROSSING BLOWN CLIFF GAP';
      }
      return 'OUTER BLASTING SHELF · CHARGES WIRED ALONG CLIFF';
    }
    return 'UPPER CANYON HAUL BENCH · +6.4M CLIFFSIDE ROAD';
  }

  // ============================================================================
  // POPULATE STREAMED 112M CLIFFSIDE DETONATION & BOULDER-SLIDE CHUNK
  // ============================================================================
  public populateCliffsideChunk(
    chunkGroup: THREE.Group,
    chunkIndex: number,
    chunkLength: number,
    sampleCourseX: (z: number) => number
  ): DynamiteCliffsideChunkData {
    const rng = mulberry32(0x91d4b00e ^ (chunkIndex * 57331));
    const zStart = -chunkIndex * chunkLength;
    const zMid = zStart - chunkLength * 0.5;
    const cx = sampleCourseX(zMid);

    const data: DynamiteCliffsideChunkData = {
      chunkIndex,
      zStart,
      chunkLength,
      courseCenterX: cx,
      detonationZone: null,
      dozers: [],
      boulders: [],
      ramps: [],
      talusPatches: [],
      lowerBaileyZMin: zStart - 102.0,
      lowerBaileyZMax: zStart - 76.0,
    };

    // Starter Chunk (`chunkIndex === -1`, `z > 0`) — Open-Sky Cliffside Staging Haul Road!
    if (chunkIndex < 0) {
      if (chunkIndex === -1) {
        const sGroup = new THREE.Group();
        sGroup.position.set(cx, 0, 23.0);

        const upperStarter = new THREE.Mesh(this.unitBoxGeo, this.cutBenchRoadMat);
        upperStarter.scale.set(14.5, 8.0, 46.0);
        upperStarter.position.set(4.5, UPPER_CLIFF_ROAD_Y - 4.0, 0);
        upperStarter.receiveShadow = true;
        sGroup.add(upperStarter);

        const lowerStarter = new THREE.Mesh(this.unitBoxGeo, this.cutBenchRoadMat);
        lowerStarter.scale.set(14.0, 8.0, 46.0);
        lowerStarter.position.set(-8.8, LOWER_SWITCHBACK_Y - 4.0, 0);
        lowerStarter.receiveShadow = true;
        sGroup.add(lowerStarter);

        chunkGroup.add(sGroup);
        this.buildSheerCanyonBackdrop(chunkGroup, cx, zStart, chunkLength, rng);
      }
      return data;
    }

    // 1. SHEER `+X` CANYON CLIFF FACE & `-X` `-46M` RIVER GORGE BACKDROP!
    this.buildSheerCanyonBackdrop(chunkGroup, cx, zStart, chunkLength, rng);

    // 2. UPPER CLIFFSIDE HAUL BENCH (`y = +6.4m`):
    //    - Solid Aft Apron (`relZ = 0..20m`, full width `lx = -1.8..+11.4m`)
    //    - Solid Fore Apron (`relZ = 74..112m`, full width `lx = -1.8..+11.4m`)
    //    - Permanent Inner Cut-Rock Dozer Lane (`relZ = 20..74m`, `lx = +5.0..+11.4m`)
    this.buildUpperPermanentBenches(chunkGroup, cx, zStart);

    // 3. SEQUENTIAL BLASTING OUTER SHELF + WARNING SIRENS + AUTOMATIC STEEL BAILEY BRIDGE (`relZ = 20..74m`)!
    data.detonationZone = this.buildDetonationShelfAndBaileyBridge(
      chunkGroup,
      cx,
      zStart - 20.0,
      zStart - 74.0,
      chunkIndex
    );

    // 4. LOWER CANYON BOULDER-SLIDE SWITCHBACK (`y = 0.0m`, `lx = -15.2..-2.2m`)
    //    + LOWER STEEL BAILEY TRUSS BRIDGE OVER CANYON WASHOUT (`relZ = 76..102m`)
    //    + FORE & AFT GRADED SWITCHBACK RAMPS (`0.0m <-> +6.4m`)!
    this.buildLowerSwitchbackAndRamps(chunkGroup, data, cx, zStart, chunkLength);

    // 5. ARMORED YELLOW D9 CRAWLER BULLDOZERS (`1 clearing Upper Inner Cut-Lane + 1 on Lower Switchback`)!
    this.createCrawlerBulldozer(
      chunkGroup,
      data,
      cx + 8.3,
      UPPER_CLIFF_ROAD_Y,
      zStart - 47.0,
      14.5,
      0.52,
      chunkIndex * 1.3
    );
    this.createCrawlerBulldozer(
      chunkGroup,
      data,
      cx - 12.2,
      LOWER_SWITCHBACK_Y,
      zStart - 44.0,
      16.0,
      0.46,
      chunkIndex * 2.1 + 1.5
    );

    // 6. 6-TON TUMBLING BOULDER AVALANCHES (`5 staggered giant boulders bounding across benches!`)
    const boulderOffsetsZ = [26.0, 37.5, 49.0, 60.5, 70.0];
    for (let b = 0; b < boulderOffsetsZ.length; b++) {
      const bz = zStart - boulderOffsetsZ[b];
      this.createTumblingBoulder(
        chunkGroup,
        data,
        cx,
        bz,
        1.7 + (b % 3) * 0.28,
        5.2 + (b % 2) * 0.7,
        b * 1.05 + chunkIndex * 0.9
      );
      // High-drag rocky talus debris fan on the Lower Switchback where boulders impact!
      data.talusPatches.push({
        worldX: cx - 7.8 - (b % 2) * 2.4,
        worldZ: bz,
        radius: 4.8,
      });
    }

    return data;
  }

  private buildSheerCanyonBackdrop(
    chunkGroup: THREE.Group,
    cx: number,
    zStart: number,
    chunkLength: number,
    rng: () => number
  ): void {
    const zCenter = zStart - chunkLength * 0.5;

    // Deep `-46m` Rushing Turquoise Canyon River at Bottom of Gorge!
    const river = new THREE.Mesh(this.unitBoxGeo, this.gorgeRiverMat);
    river.scale.set(42.0, 0.8, chunkLength + 2.0);
    river.position.set(cx - 38.0, CANYON_GORGE_ABYSS_Y - 0.4, zCenter);
    chunkGroup.add(river);

    // Sheer `+X` Canyon Wall (`8 massive stepped red-basalt buttresses`) + `-X` Distant Canyon Mesas (`5 buttes`)!
    const cliffInst = new THREE.InstancedMesh(this.unitBoxGeo, this.canyonRockMat, 8);
    const mesaInst = new THREE.InstancedMesh(this.unitBoxGeo, this.canyonRockMat, 5);

    for (let i = 0; i < 8; i++) {
      const z = zStart - (i + 0.5) * (chunkLength / 8);
      const h = lerp(58.0, 84.0, rng());
      this._dummy.position.set(cx + 24.5 + rng() * 2.2, h * 0.36 - 14.0, z);
      this._dummy.rotation.set(0, (rng() - 0.5) * 0.12, 0.04);
      this._dummy.scale.set(26.0, h, chunkLength / 8 + 2.4);
      this._dummy.updateMatrix();
      cliffInst.setMatrixAt(i, this._dummy.matrix);
    }

    for (let m = 0; m < 5; m++) {
      const z = zStart - (m + 0.5) * (chunkLength / 5);
      const h = lerp(62.0, 108.0, rng());
      this._dummy.position.set(cx - lerp(74.0, 118.0, rng()), h * 0.22 - 38.0, z);
      this._dummy.rotation.set(0, rng() * 0.4, 0);
      this._dummy.scale.set(lerp(24.0, 38.0, rng()), h, lerp(22.0, 34.0, rng()));
      this._dummy.updateMatrix();
      mesaInst.setMatrixAt(m, this._dummy.matrix);
    }

    cliffInst.instanceMatrix.needsUpdate = true;
    mesaInst.instanceMatrix.needsUpdate = true;
    chunkGroup.add(cliffInst);
    chunkGroup.add(mesaInst);
  }

  private buildUpperPermanentBenches(chunkGroup: THREE.Group, cx: number, zStart: number): void {
    // Solid Aft Apron (`zStart -> zStart - 20.0m`, `lx = -1.8..+11.4m`)
    const aftApron = new THREE.Mesh(this.unitBoxGeo, this.cutBenchRoadMat);
    aftApron.scale.set(13.2, 14.0, 20.4);
    aftApron.position.set(cx + 4.8, UPPER_CLIFF_ROAD_Y - 7.0, zStart - 10.0);
    aftApron.receiveShadow = true;
    chunkGroup.add(aftApron);

    // Solid Fore Apron (`zStart - 74.0m -> zStart - 112.0m`, `lx = -1.8..+11.4m`)
    const foreApron = new THREE.Mesh(this.unitBoxGeo, this.cutBenchRoadMat);
    foreApron.scale.set(13.2, 14.0, 38.4);
    foreApron.position.set(cx + 4.8, UPPER_CLIFF_ROAD_Y - 7.0, zStart - 93.0);
    foreApron.receiveShadow = true;
    chunkGroup.add(foreApron);

    // Permanent Inner Cut-Rock Dozer Bypass Bench (`zStart - 20.0m -> zStart - 74.0m`, `lx = +5.0..+11.4m`)
    const innerCutBench = new THREE.Mesh(this.unitBoxGeo, this.cutBenchRoadMat);
    innerCutBench.scale.set(6.6, 16.0, 54.4);
    innerCutBench.position.set(cx + 8.2, UPPER_CLIFF_ROAD_Y - 8.0, zStart - 47.0);
    innerCutBench.receiveShadow = true;
    chunkGroup.add(innerCutBench);

    // Yellow-and-Black Hazard Chevron Striping dividing Blown Outer Shelf from Safe Inner Cut-Lane (`lx = +5.05m`)
    for (let s = 0; s < 9; s++) {
      const sz = zStart - 22.5 - s * 6.0;
      const mark = new THREE.Mesh(this.unitBoxGeo, this.dozerYellowMat);
      mark.scale.set(0.32, 0.06, 3.2);
      mark.position.set(cx + 5.15, UPPER_CLIFF_ROAD_Y + 0.03, sz);
      chunkGroup.add(mark);
    }
  }

  private buildDetonationShelfAndBaileyBridge(
    chunkGroup: THREE.Group,
    cx: number,
    zAft: number,
    zFore: number,
    chunkIndex: number
  ): DetonationShelfZone {
    const spanLen = zAft - zFore; // 54.0m!
    const zCenter = (zAft + zFore) * 0.5;
    const shelfMinLx = -1.8;
    const shelfMaxLx = 5.0;
    const shelfWidth = shelfMaxLx - shelfMinLx; // 6.8m wide outer shelf!
    const shelfMidX = cx + (shelfMinLx + shelfMaxLx) * 0.5;

    // 1. Collapsible / Blown-Away Outer Cantilevered Road Shelf (`pivots & plunges when charges detonate!`)
    const outerShelfMeshGroup = new THREE.Group();
    outerShelfMeshGroup.position.set(shelfMidX, UPPER_CLIFF_ROAD_Y, zCenter);

    const roadSlab = new THREE.Mesh(this.unitBoxGeo, this.outerShelfAsphaltMat);
    roadSlab.scale.set(shelfWidth, 2.2, spanLen - 0.4);
    roadSlab.position.set(0, -1.1, 0);
    roadSlab.castShadow = true;
    roadSlab.receiveShadow = true;
    outerShelfMeshGroup.add(roadSlab);

    const rockUnderbelly = new THREE.Mesh(this.unitBoxGeo, this.canyonRockMat);
    rockUnderbelly.scale.set(shelfWidth * 0.86, 5.2, spanLen - 1.2);
    rockUnderbelly.position.set(0.35, -4.6, 0);
    outerShelfMeshGroup.add(rockUnderbelly);

    // Timber/Steel Cliff-Edge Guardposts along Outer Shelf (`lx = shelfMinLx + 0.25`)
    for (let p = 0; p < 8; p++) {
      const pz = -spanLen * 0.5 + 3.5 + p * 6.8;
      const post = new THREE.Mesh(this.unitBoxGeo, this.dozerYellowMat);
      post.scale.set(0.24, 0.95, 0.24);
      post.position.set(-shelfWidth * 0.5 + 0.25, 0.48, pz);
      outerShelfMeshGroup.add(post);
    }
    chunkGroup.add(outerShelfMeshGroup);

    // 2. Twin Rotating Warning Siren Towers (`at Aft & Fore ends of the Blasting Zone!`)
    const sirenRotors: THREE.Object3D[] = [];
    const sirenBeacons: THREE.Mesh[] = [];
    for (const sZ of [zAft + 1.4, zFore - 1.4]) {
      const tower = new THREE.Group();
      tower.position.set(cx + 5.2, UPPER_CLIFF_ROAD_Y, sZ);

      const mast = new THREE.Mesh(this.unitCylGeo, this.darkTrackIronMat);
      mast.scale.set(0.18, 5.2, 0.18);
      mast.position.set(0, 2.6, 0);
      tower.add(mast);

      const signBoard = new THREE.Mesh(this.unitBoxGeo, this.dozerYellowMat);
      signBoard.scale.set(1.8, 0.95, 0.14);
      signBoard.position.set(0, 3.6, 0);
      tower.add(signBoard);

      const rotor = new THREE.Group();
      rotor.position.set(0, 5.35, 0);
      const hornA = new THREE.Mesh(this.unitCylGeo, this.dynamiteRedMat);
      hornA.scale.set(0.32, 0.75, 0.32);
      hornA.rotation.z = Math.PI * 0.5;
      rotor.add(hornA);

      const beacon = new THREE.Mesh(this.unitCylGeo, this.sirenBeaconMat.clone());
      beacon.scale.set(0.38, 0.52, 0.38);
      beacon.position.set(0, 0.42, 0);
      rotor.add(beacon);

      tower.add(rotor);
      sirenRotors.push(rotor);
      sirenBeacons.push(beacon);
      chunkGroup.add(tower);
    }

    // 3. Yellow Detonator Cord Trunkline + Racing Fuse Spark + 4 Sequential Red ANFO Blasting Charges!
    const detCord = new THREE.Mesh(this.unitBoxGeo, this.detCordYellowMat);
    detCord.scale.set(0.12, 0.12, spanLen);
    detCord.position.set(cx + 4.85, UPPER_CLIFF_ROAD_Y + 0.12, zCenter);
    chunkGroup.add(detCord);

    const fuseSparkMesh = new THREE.Mesh(this.fireballGeo, this.detCordYellowMat);
    fuseSparkMesh.scale.setScalar(0.55);
    fuseSparkMesh.visible = false;
    chunkGroup.add(fuseSparkMesh);

    const charges: DynamiteChargeNode[] = [];
    for (let c = 0; c < 4; c++) {
      const cz = lerp(zAft - 6.5, zFore + 6.5, c / 3);
      const cWorldX = cx + 4.75;
      const canisterGroup = new THREE.Group();
      canisterGroup.position.set(cWorldX, UPPER_CLIFF_ROAD_Y + 0.45, cz);

      // Bundle of 3 Crimson Dynamite Borehole Sticks + Plunger Box
      for (let k = -1; k <= 1; k++) {
        const stick = new THREE.Mesh(this.unitCylGeo, this.dynamiteRedMat);
        stick.scale.set(0.22, 1.05, 0.22);
        stick.position.set(k * 0.24, 0, 0);
        canisterGroup.add(stick);
      }
      chunkGroup.add(canisterGroup);

      const fireballMesh = new THREE.Mesh(this.fireballGeo, this.fireballBlastMat);
      fireballMesh.position.set(cx + 2.2, UPPER_CLIFF_ROAD_Y + 1.4, cz);
      fireballMesh.visible = false;
      chunkGroup.add(fireballMesh);

      charges.push({
        worldX: cx + 2.0,
        worldY: UPPER_CLIFF_ROAD_Y,
        worldZ: cz,
        detonateOffsetSec: c * 0.4,
        firedThisCycle: false,
        flashScale: 0,
        canisterGroup,
        fireballMesh,
      });
    }

    // 4. Temporary Modular Steel Bailey Bridge (`slides hydraulically across the 54m blown gap!`)
    const baileyCenterLx = 1.6;
    const baileyHalfWidth = 2.75; // `5.5m` wide grated steel deck!
    const baileyBridgeGroup = new THREE.Group();
    baileyBridgeGroup.position.set(cx + baileyCenterLx, UPPER_CLIFF_ROAD_Y + 0.05, zAft);

    // Bridge geometry extends from `local z = 0` to `local z = -spanLen` (`-54m`) so scaling/translating slides it cleanly!
    const deckGrate = new THREE.Mesh(this.unitBoxGeo, this.baileyDeckGrateMat);
    deckGrate.scale.set(baileyHalfWidth * 2.0, 0.36, spanLen + 3.0);
    deckGrate.position.set(0, -0.16, -(spanLen + 3.0) * 0.5 + 1.5);
    deckGrate.castShadow = true;
    deckGrate.receiveShadow = true;
    baileyBridgeGroup.add(deckGrate);

    // Olive-Green Diamond-Cross Steel Bailey Side Trusses (`open top — ZERO overhead camera obstruction!`)
    for (const sideS of [-1, 1]) {
      const topChord = new THREE.Mesh(this.unitBoxGeo, this.baileyOliveSteelMat);
      topChord.scale.set(0.28, 0.24, spanLen + 3.0);
      topChord.position.set(sideS * (baileyHalfWidth - 0.14), 1.45, -(spanLen + 3.0) * 0.5 + 1.5);
      baileyBridgeGroup.add(topChord);

      const botChord = new THREE.Mesh(this.unitBoxGeo, this.baileyOliveSteelMat);
      botChord.scale.set(0.32, 0.28, spanLen + 3.0);
      botChord.position.set(sideS * (baileyHalfWidth - 0.14), 0.15, -(spanLen + 3.0) * 0.5 + 1.5);
      baileyBridgeGroup.add(botChord);

      for (let b = 0; b < 12; b++) {
        const bz = -2.0 - b * 4.5;
        const diagA = new THREE.Mesh(this.unitBoxGeo, this.baileyOliveSteelMat);
        diagA.scale.set(0.18, 1.85, 0.18);
        diagA.position.set(sideS * (baileyHalfWidth - 0.14), 0.8, bz);
        diagA.rotation.x = 0.65;
        baileyBridgeGroup.add(diagA);

        const diagB = new THREE.Mesh(this.unitBoxGeo, this.baileyOliveSteelMat);
        diagB.scale.set(0.18, 1.85, 0.18);
        diagB.position.set(sideS * (baileyHalfWidth - 0.14), 0.8, bz - 2.1);
        diagB.rotation.x = -0.65;
        baileyBridgeGroup.add(diagB);
      }
    }

    // Yellow Beveled Entry & Exit Boarding Ramps on Bailey Bridge
    for (const rZ of [1.2, -(spanLen + 1.2)]) {
      const lip = new THREE.Mesh(this.unitBoxGeo, this.dozerYellowMat);
      lip.scale.set(baileyHalfWidth * 1.95, 0.12, 1.2);
      lip.position.set(0, -0.02, rZ);
      baileyBridgeGroup.add(lip);
    }

    chunkGroup.add(baileyBridgeGroup);

    return {
      centerX: cx,
      zAft,
      zFore,
      shelfMinLx,
      shelfMaxLx,
      deckY: UPPER_CLIFF_ROAD_Y,
      cyclePeriod: 14.5,
      phaseOffset: chunkIndex * 3.4,
      phase: 'INTACT_SAFE',
      sirenTriggeredThisCycle: false,
      collapseFrac: 0,
      baileyDeployFrac: 0,
      baileyLiveEndZ: zAft,
      baileyLiveVelZ: 0,
      baileyHalfWidth,
      baileyCenterLx,
      outerShelfMeshGroup,
      baileyBridgeGroup,
      sirenRotors,
      sirenBeacons,
      fuseSparkMesh,
      charges,
    };
  }

  private buildLowerSwitchbackAndRamps(
    chunkGroup: THREE.Group,
    data: DynamiteCliffsideChunkData,
    cx: number,
    zStart: number,
    chunkLength: number
  ): void {
    // Lower Switchback Bench (`lx = -15.2..-2.2m`, `y = 0.0m`), split by a `26m` Canyon Gorge Washout (`relZ = 76..102m`)
    // spanned by a Temporary Steel Bailey Truss Bridge #2!
    const segA = new THREE.Mesh(this.unitBoxGeo, this.cutBenchRoadMat);
    segA.scale.set(13.2, 12.0, 76.4);
    segA.position.set(cx - 8.7, LOWER_SWITCHBACK_Y - 6.0, zStart - 38.0);
    segA.receiveShadow = true;
    chunkGroup.add(segA);

    const segB = new THREE.Mesh(this.unitBoxGeo, this.cutBenchRoadMat);
    segB.scale.set(13.2, 12.0, 10.6);
    segB.position.set(cx - 8.7, LOWER_SWITCHBACK_Y - 6.0, zStart - 107.0);
    segB.receiveShadow = true;
    chunkGroup.add(segB);

    // Lower Steel Bailey Truss Bridge spanning the `26m` Switchback Washout (`zStart - 76 -> zStart - 102`, `lx = -8.7m`, `7.4m` wide!)
    const lowBridgeZ = (data.lowerBaileyZMax + data.lowerBaileyZMin) * 0.5;
    const lowSpan = data.lowerBaileyZMax - data.lowerBaileyZMin; // 26m
    const lowDeck = new THREE.Mesh(this.unitBoxGeo, this.baileyDeckGrateMat);
    lowDeck.scale.set(7.6, 0.45, lowSpan + 1.6);
    lowDeck.position.set(cx - 8.7, LOWER_SWITCHBACK_Y - 0.2, lowBridgeZ);
    lowDeck.castShadow = true;
    lowDeck.receiveShadow = true;
    chunkGroup.add(lowDeck);

    for (const sideS of [-1, 1]) {
      const rail = new THREE.Mesh(this.unitBoxGeo, this.baileyOliveSteelMat);
      rail.scale.set(0.32, 1.45, lowSpan + 1.6);
      rail.position.set(cx - 8.7 + sideS * 3.65, LOWER_SWITCHBACK_Y + 0.72, lowBridgeZ);
      chunkGroup.add(rail);
    }

    // Talus Rock-Slide Gravel Aprons on Lower Switchback (`visual gravel mounds`)
    for (let t = 0; t < 4; t++) {
      const tz = zStart - 27.0 - t * 13.5;
      const fan = new THREE.Mesh(this.unitCylGeo, this.talusGravelMat);
      fan.scale.set(4.6, 0.28, 4.2);
      fan.position.set(cx - 6.8, LOWER_SWITCHBACK_Y + 0.08, tz);
      chunkGroup.add(fan);
    }

    // GRADED SWITCHBACK RAMP #1 (Aft Descent/Ascent `zStart - 2.5 -> zStart - 20.5`, `lx = -2.2m`, `+6.4m -> 0.0m`)
    // GRADED SWITCHBACK RAMP #2 (Fore Ascent `zStart - 91.0 -> zStart - 109.5`, `lx = -2.2m`, `0.0m -> +6.4m`)
    const rampSpecs: SwitchbackRampSpan[] = [
      {
        localX: -2.2,
        halfWidth: 3.2,
        zAft: zStart - 2.5,
        zFore: zStart - 20.5,
        yAft: UPPER_CLIFF_ROAD_Y,
        yFore: LOWER_SWITCHBACK_Y,
      },
      {
        localX: -2.2,
        halfWidth: 3.2,
        zAft: zStart - 91.0,
        zFore: zStart - 109.5,
        yAft: LOWER_SWITCHBACK_Y,
        yFore: UPPER_CLIFF_ROAD_Y,
      },
    ];

    for (const rm of rampSpecs) {
      data.ramps.push(rm);
      const spanZ = rm.zAft - rm.zFore;
      const dy = rm.yFore - rm.yAft;
      const hyp = Math.hypot(spanZ, dy);
      const pitch = Math.atan2(dy, spanZ);

      const rampMesh = new THREE.Mesh(this.unitBoxGeo, this.talusGravelMat);
      rampMesh.scale.set(rm.halfWidth * 2.0, 0.75, hyp);
      rampMesh.position.set(
        cx + rm.localX,
        (rm.yAft + rm.yFore) * 0.5 - 0.34,
        (rm.zAft + rm.zFore) * 0.5
      );
      rampMesh.rotation.x = pitch;
      rampMesh.castShadow = true;
      rampMesh.receiveShadow = true;
      chunkGroup.add(rampMesh);
    }

    void chunkLength;
  }

  private createCrawlerBulldozer(
    chunkGroup: THREE.Group,
    data: DynamiteCliffsideChunkData,
    laneX: number,
    deckY: number,
    zHome: number,
    travelAmpZ: number,
    freq: number,
    phase: number
  ): void {
    const group = new THREE.Group();
    group.position.set(laneX, deckY, zHome);

    // Twin Heavy Steel Crawler Track Frames
    for (const sx of [-1.45, 1.45]) {
      const track = new THREE.Mesh(this.unitBoxGeo, this.darkTrackIronMat);
      track.scale.set(0.75, 1.15, 5.2);
      track.position.set(sx, 0.58, 0);
      group.add(track);
    }

    // Yellow Armored D9 Chassis & ROPS Roll-Cage Cab (`roofY = +2.65m`)
    const body = new THREE.Mesh(this.unitBoxGeo, this.dozerYellowMat);
    body.scale.set(2.45, 1.35, 4.4);
    body.position.set(0, 1.45, 0.2);
    body.castShadow = true;
    group.add(body);

    const cab = new THREE.Mesh(this.unitBoxGeo, this.darkTrackIronMat);
    cab.scale.set(1.9, 0.95, 1.85);
    cab.position.set(0, 2.35, 0.65);
    group.add(cab);

    // Massive Curved `4.3m`-Wide Front Steel Bulldozer Blade (`z = -2.85m`) + Blasted Rock Pile Ahead!
    const blade = new THREE.Mesh(this.unitBoxGeo, this.dozerYellowMat);
    blade.scale.set(4.3, 1.65, 0.48);
    blade.position.set(0, 0.92, -2.85);
    blade.castShadow = true;
    group.add(blade);

    // Sloped Aft Ripper Ramp (`lets cars approaching from +Z ramp cleanly over the dozer if desired!`)
    const aftRamp = new THREE.Mesh(this.unitBoxGeo, this.dozerYellowMat);
    aftRamp.scale.set(3.2, 0.35, 2.9);
    aftRamp.position.set(0, 1.15, 3.15);
    aftRamp.rotation.x = 0.52;
    group.add(aftRamp);

    chunkGroup.add(group);

    data.dozers.push({
      laneX,
      deckY,
      zHome,
      travelAmpZ,
      freq,
      phase,
      halfWidth: 2.15,
      halfLength: 3.9,
      roofY: 2.65,
      liveZ: zHome,
      liveVelZ: 0,
      group,
    });
  }

  private createTumblingBoulder(
    chunkGroup: THREE.Group,
    data: DynamiteCliffsideChunkData,
    cx: number,
    worldZ: number,
    radius: number,
    period: number,
    phase: number
  ): void {
    const mesh = new THREE.Mesh(this.boulderGeo, this.boulderGraniteMat);
    mesh.scale.set(radius * 1.08, radius * 0.94, radius * 1.02);
    mesh.position.set(cx + 14.0, UPPER_CLIFF_ROAD_Y + 18.0, worldZ);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    chunkGroup.add(mesh);

    const shadowDisc = new THREE.Mesh(
      this.shadowDiscGeo,
      new THREE.MeshBasicMaterial({
        color: 0x1a0e08,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
      })
    );
    shadowDisc.scale.setScalar(radius * 1.35);
    shadowDisc.position.set(cx - 8.0, LOWER_SWITCHBACK_Y + 0.05, worldZ);
    chunkGroup.add(shadowDisc);

    data.boulders.push({
      worldZ,
      radius,
      period,
      phase,
      startLx: 14.2,
      endLx: -19.5,
      liveX: cx + 14.2,
      liveY: UPPER_CLIFF_ROAD_Y + 18.0,
      liveVelX: 0,
      liveVelY: 0,
      activeHazard: false,
      mesh,
      shadowDisc,
    });
  }

  // ============================================================================
  // LIVE 240HZ KINEMATICS, SURFACE SAMPLER, BLAST SHOCKWAVES & ROCKFALL PHYSICS
  // ============================================================================

  public updateCliffsideChunk(
    data: DynamiteCliffsideChunkData,
    elapsed: number,
    dt: number
  ): void {
    const safeDt = Math.max(1e-4, dt);
    if (this.shockwaveCalloutCooldown > 0) {
      this.shockwaveCalloutCooldown = Math.max(0, this.shockwaveCalloutCooldown - dt);
    }
    if (this.impactCooldown > 0) {
      this.impactCooldown = Math.max(0, this.impactCooldown - dt);
    }

    // 1. Update Sequential Blasting Charges, Warning Sirens, Collapsing Outer Shelf & Steel Bailey Bridge!
    const dz = data.detonationZone;
    if (dz) {
      const cycleT =
        (((elapsed + dz.phaseOffset) % dz.cyclePeriod) + dz.cyclePeriod) % dz.cyclePeriod;
      const prevEndZ = dz.baileyLiveEndZ;

      if (cycleT < 3.2) {
        // PHASE 1: INTACT_SAFE (`0.0 .. 3.2s`)
        dz.phase = 'INTACT_SAFE';
        dz.sirenTriggeredThisCycle = false;
        dz.collapseFrac = 0;
        dz.baileyDeployFrac = 0;
        dz.fuseSparkMesh.visible = false;
        for (const ch of dz.charges) {
          ch.firedThisCycle = false;
          ch.flashScale = 0;
          ch.fireballMesh.visible = false;
          ch.canisterGroup.visible = true;
        }
      } else if (cycleT < 6.0) {
        // PHASE 2: SIREN_COUNTDOWN (`3.2 .. 6.0s`)
        dz.phase = 'SIREN_COUNTDOWN';
        if (!dz.sirenTriggeredThisCycle) {
          dz.sirenTriggeredThisCycle = true;
          if (this.onWarningSirenStart) {
            this.onWarningSirenStart(
              new THREE.Vector3(dz.centerX + 2.5, dz.deckY + 2.0, (dz.zAft + dz.zFore) * 0.5)
            );
          }
        }
        dz.collapseFrac = 0;
        dz.baileyDeployFrac = 0;
        // Racing Detonator Cord Spark!
        const fuseFrac = clamp((cycleT - 3.2) / 2.8, 0, 1);
        dz.fuseSparkMesh.visible = true;
        dz.fuseSparkMesh.position.set(
          dz.centerX + 4.85,
          dz.deckY + 0.32,
          lerp(dz.zAft, dz.zFore, fuseFrac)
        );
        dz.fuseSparkMesh.scale.setScalar(0.45 + 0.25 * Math.sin(elapsed * 34.0));
      } else if (cycleT < 8.0) {
        // PHASE 3: SEQUENTIAL_DETONATION (`6.0 .. 8.0s` — 4 charges detonate `0.4s` apart & blow shelf away!)
        dz.phase = 'SEQUENTIAL_DETONATION';
        dz.fuseSparkMesh.visible = false;
        const blastElapsed = cycleT - 6.0;
        for (let c = 0; c < dz.charges.length; c++) {
          const ch = dz.charges[c];
          const sinceDet = blastElapsed - ch.detonateOffsetSec;
          if (sinceDet >= 0) {
            if (!ch.firedThisCycle) {
              ch.firedThisCycle = true;
              ch.canisterGroup.visible = false;
              if (this.onCliffChargeDetonate) {
                this.onCliffChargeDetonate(
                  new THREE.Vector3(ch.worldX, ch.worldY + 1.0, ch.worldZ),
                  c
                );
              }
            }
            if (sinceDet < 0.85) {
              ch.fireballMesh.visible = true;
              const fNorm = sinceDet / 0.85;
              ch.flashScale = (1.0 - fNorm * 0.35) * (2.6 + fNorm * 5.8);
              ch.fireballMesh.scale.setScalar(ch.flashScale);
            } else {
              ch.fireballMesh.visible = false;
            }
          }
        }
        dz.collapseFrac = smoothstep(0.15, 1.75, blastElapsed);
        // Steel Bailey Bridge already begins launching across the gap as smoke clears!
        dz.baileyDeployFrac = smoothstep(0.75, 2.0, blastElapsed);
      } else {
        // PHASE 4: SHELF_BLOWN_BAILEY_OPEN (`8.0 .. 14.5s` — Bailey Bridge open across blown gap, then shelf resets at 13.6..14.5s!)
        dz.phase = 'SHELF_BLOWN_BAILEY_OPEN';
        dz.fuseSparkMesh.visible = false;
        for (const ch of dz.charges) {
          ch.fireballMesh.visible = false;
        }
        if (cycleT < 13.5) {
          dz.collapseFrac = 1.0;
          dz.baileyDeployFrac = 1.0;
        } else {
          const resetU = smoothstep(13.5, 14.5, cycleT);
          dz.collapseFrac = 1.0 - resetU;
          dz.baileyDeployFrac = 1.0 - resetU;
        }
      }

      // Animate Blown Outer Shelf Plunge (`drops -28m & tilts -0.58 rad toward -X gorge`)
      const shelfMidX = dz.centerX + (dz.shelfMinLx + dz.shelfMaxLx) * 0.5;
      const tremor =
        dz.phase === 'SIREN_COUNTDOWN' ? Math.sin(elapsed * 42.0) * 0.05 : 0;
      dz.outerShelfMeshGroup.position.set(
        shelfMidX - dz.collapseFrac * 4.5 + tremor,
        dz.deckY - dz.collapseFrac * 28.0,
        (dz.zAft + dz.zFore) * 0.5
      );
      dz.outerShelfMeshGroup.rotation.z = dz.collapseFrac * 0.58;
      dz.outerShelfMeshGroup.visible = dz.collapseFrac < 0.96;

      // Animate Modular Steel Bailey Bridge Hydraulic Launch (`slides from zAft across to zFore!`)
      const spanLen = dz.zAft - dz.zFore;
      dz.baileyLiveEndZ = lerp(dz.zAft, dz.zFore, dz.baileyDeployFrac);
      dz.baileyLiveVelZ = clamp((dz.baileyLiveEndZ - prevEndZ) / safeDt, -34.0, 34.0);
      // Slide bridge forward from retracted parking position (`+spanLen` aft) to `zAft` (`deployFrac = 1`)!
      dz.baileyBridgeGroup.position.set(
        dz.centerX + dz.baileyCenterLx,
        dz.deckY + 0.05,
        dz.zAft + (1.0 - dz.baileyDeployFrac) * spanLen
      );
      dz.baileyBridgeGroup.visible = dz.baileyDeployFrac > 0.02;

      // Spin Warning Siren Rotors & Pulse Strobe Beacons!
      const sirenActive =
        dz.phase === 'SIREN_COUNTDOWN' || dz.phase === 'SEQUENTIAL_DETONATION';
      for (let s = 0; s < dz.sirenRotors.length; s++) {
        dz.sirenRotors[s].rotation.y = elapsed * (sirenActive ? 9.5 : 1.6);
        const mat = dz.sirenBeacons[s].material as THREE.MeshStandardMaterial;
        mat.emissiveIntensity = sirenActive
          ? 2.4 + 2.0 * Math.abs(Math.sin(elapsed * 16.0 + s))
          : 0.45;
      }
    }

    // 2. Update Armored Yellow D9 Crawler Bulldozers (`clearing inner cut-lane & lower switchback!`)
    for (let i = 0; i < data.dozers.length; i++) {
      const dzr = data.dozers[i];
      dzr.liveZ = dzr.zHome + Math.sin(elapsed * dzr.freq + dzr.phase) * dzr.travelAmpZ;
      dzr.liveVelZ = Math.cos(elapsed * dzr.freq + dzr.phase) * dzr.travelAmpZ * dzr.freq;
      dzr.group.position.set(dzr.laneX, dzr.deckY, dzr.liveZ);
    }

    // 3. Update 6-Ton Tumbling Boulder Avalanches (`cliff face -> upper shelf -> lower switchback -> gorge!`)
    for (let i = 0; i < data.boulders.length; i++) {
      const bd = data.boulders[i];
      const prevX = bd.liveX;
      const prevY = bd.liveY;

      const u = ((((elapsed + bd.phase) % bd.period) + bd.period) % bd.period) / bd.period;
      const lx = lerp(bd.startLx, bd.endLx, u);
      let baseTerrainY = LOWER_SWITCHBACK_Y;
      if (lx > 11.4) {
        // Steep `+X` upper cliff chute (`+24m` down to `+6.4m`)
        baseTerrainY = UPPER_CLIFF_ROAD_Y + (lx - 11.4) * 5.8;
      } else if (lx >= -1.8) {
        // Upper Cliffside Haul Road (`+6.4m`)
        baseTerrainY = UPPER_CLIFF_ROAD_Y;
      } else if (lx >= -3.2) {
        // Steep step drop from Upper Haul Road (`+6.4m`) down to Lower Switchback (`0.0m`)
        baseTerrainY = lerp(LOWER_SWITCHBACK_Y, UPPER_CLIFF_ROAD_Y, (lx - -3.2) / 1.4);
      } else if (lx >= -15.2) {
        // Lower Boulder-Slide Switchback Road (`0.0m`)!
        baseTerrainY = LOWER_SWITCHBACK_Y;
      } else {
        // Plunging off the `-15.2m` canyon edge into the `-46m` river gorge!
        const over = -15.2 - lx;
        baseTerrainY = LOWER_SWITCHBACK_Y - over * over * 2.4;
      }

      // Energetic 6-ton rockfall bounce arcs (`3.2m` high bounces across both benches!)
      const bounce = Math.abs(Math.sin(u * Math.PI * 6.0)) * (lx > -15.5 ? 2.65 : 0.5);
      bd.liveX = data.courseCenterX + lx;
      bd.liveY = baseTerrainY + bd.radius * 0.88 + bounce;
      bd.liveVelX = clamp((bd.liveX - prevX) / safeDt, -24.0, 24.0);
      bd.liveVelY = clamp((bd.liveY - prevY) / safeDt, -28.0, 28.0);
      bd.activeHazard = u > 0.06 && u < 0.92;

      bd.mesh.position.set(bd.liveX, bd.liveY, bd.worldZ);
      bd.mesh.rotation.z += 5.4 * dt;
      bd.mesh.rotation.x += 2.1 * dt;

      if (lx <= -2.0 && lx >= -15.0) {
        bd.shadowDisc.visible = true;
        bd.shadowDisc.position.set(bd.liveX, LOWER_SWITCHBACK_Y + 0.05, bd.worldZ);
      } else if (lx > -1.8 && lx <= 11.2) {
        bd.shadowDisc.visible = true;
        bd.shadowDisc.position.set(bd.liveX, UPPER_CLIFF_ROAD_Y + 0.06, bd.worldZ);
      } else {
        bd.shadowDisc.visible = false;
      }
    }
  }

  public updateAtmosphereFx(focusPos: THREE.Vector3, elapsed: number, dt: number): void {
    const posArr = this.dustPositions;
    for (let i = 0; i < this.dustCount; i++) {
      const i3 = i * 3;
      posArr[i3 + 0] -= (4.2 + (i % 4) * 1.3) * dt;
      posArr[i3 + 1] += Math.sin(elapsed * 1.5 + i) * 1.1 * dt;
      if (posArr[i3 + 0] < focusPos.x - 52) posArr[i3 + 0] = focusPos.x + 44;
      if (posArr[i3 + 1] < focusPos.y - 12) posArr[i3 + 1] = focusPos.y + 22;
      if (posArr[i3 + 1] > focusPos.y + 24) posArr[i3 + 1] = focusPos.y - 8;
      if (posArr[i3 + 2] < focusPos.z - 70) posArr[i3 + 2] += 140;
      if (posArr[i3 + 2] > focusPos.z + 70) posArr[i3 + 2] -= 140;
    }
    this.dustPoints.geometry.attributes.position.needsUpdate = true;
  }

  /**
   * 240Hz Surface Height & Rock-Slide Talus Drag Sampler:
   * - Upper Cliffside Haul Road (`+6.4m`): Solid Aprons, Inner Cut-Rock Dozer Lane,
   *   Collapsible Outer Blasting Shelf, & Sliding Steel Bailey Bridge!
   * - Graded Switchback Ramps (`0.0m <-> +6.4m`)
   * - Lower Boulder-Slide Switchback (`0.0m`) + Lower Steel Bailey Truss Bridge over Washout
   * - Armored D9 Bulldozer Sloped Rear Deck (`+2.65m` moving ramp!)
   * - `-46m` Canyon Gorge Abyss outside benches or inside unbridged washouts/blown gaps!
   */
  public sampleLiveCliffsideSurface(
    data: DynamiteCliffsideChunkData,
    x: number,
    z: number,
    referenceY?: number
  ): { active: boolean; height: number; mudiness: number } {
    const lx = x - data.courseCenterX;

    // Starter Chunk (`chunkIndex < 0`)
    if (data.chunkIndex < 0) {
      if (z >= -1.0 && z <= 47.0) {
        if (lx >= -2.2 && lx <= 12.0) {
          return { active: true, height: UPPER_CLIFF_ROAD_Y, mudiness: 0.08 };
        }
        if (lx >= -15.8 && lx < -2.2) {
          return { active: true, height: LOWER_SWITCHBACK_Y, mudiness: 0.12 };
        }
      }
      return { active: false, height: UPPER_CLIFF_ROAD_Y, mudiness: 0.1 };
    }

    if (z > data.zStart + 1.0 || z < data.zStart - data.chunkLength - 1.0) {
      return { active: false, height: LOWER_SWITCHBACK_Y, mudiness: 0.1 };
    }

    // Sheer `+X` Canyon Wall (`lx > 11.4m`) or `-X` Canyon Gorge Abyss (`lx < -15.4m`)
    if (lx < -15.4) {
      return { active: true, height: CANYON_GORGE_ABYSS_Y, mudiness: 0.5 };
    }

    let bestH = CANYON_GORGE_ABYSS_Y;
    let bestMud = 0.12;
    let found = false;

    const relZ = data.zStart - z; // 0..112

    // 1. Graded Switchback Ramps (`lx ∈ [-5.4 .. +1.0]`, `0.0m <-> +6.4m`)
    let onSwitchbackRamp = false;
    for (let r = 0; r < data.ramps.length; r++) {
      const rm = data.ramps[r];
      if (
        Math.abs(lx - rm.localX) <= rm.halfWidth &&
        z <= rm.zAft + 0.5 &&
        z >= rm.zFore - 0.5
      ) {
        const t = clamp((rm.zAft - z) / Math.max(0.1, rm.zAft - rm.zFore), 0, 1);
        const ry = lerp(rm.yAft, rm.yFore, t);
        onSwitchbackRamp = true;
        if (ry > bestH) {
          bestH = ry;
          bestMud = 0.2;
          found = true;
        }
      }
    }

    // 2. Upper Cliffside Haul Road (`lx >= -1.8m && lx <= 11.6m`)
    if (!onSwitchbackRamp && lx >= -1.8 && lx <= 11.6) {
      const inBlastSpan = relZ > 20.0 && relZ < 74.0;
      if (!inBlastSpan) {
        // Solid Aft/Fore Cliff Apron (`+6.4m`)
        bestH = Math.max(bestH, UPPER_CLIFF_ROAD_Y);
        bestMud = 0.1;
        found = true;
      } else if (lx >= 5.0) {
        // Permanent Inner Cut-Rock Dozer Bypass Lane (`+6.4m`)
        bestH = Math.max(bestH, UPPER_CLIFF_ROAD_Y);
        bestMud = 0.16;
        found = true;
      } else {
        // Outer Blasting Shelf (`lx ∈ [-1.8 .. +5.0]`) OR Deployed Steel Bailey Bridge!
        const dz = data.detonationZone;
        if (dz) {
          // Check Modular Steel Bailey Bridge first (`slides from zAft to baileyLiveEndZ`)
          if (
            dz.baileyDeployFrac > 0.04 &&
            Math.abs(lx - dz.baileyCenterLx) <= dz.baileyHalfWidth &&
            z <= dz.zAft + 1.2 &&
            z >= dz.baileyLiveEndZ - 1.2
          ) {
            bestH = Math.max(bestH, UPPER_CLIFF_ROAD_Y + 0.05);
            bestMud = 0.04; // High-grip steel Bailey grating!
            found = true;
          }
          // Check Outer Blasting Road Shelf (`intact while collapseFrac < 0.22`)
          if (dz.collapseFrac < 0.22) {
            const shelfY = UPPER_CLIFF_ROAD_Y - dz.collapseFrac * 4.0;
            if (shelfY > bestH) {
              bestH = shelfY;
              bestMud = 0.09;
              found = true;
            }
          }
        }
      }
    }

    // 3. Lower Canyon Boulder-Slide Switchback (`lx >= -15.4 && lx < -1.8`, `y = 0.0m`)
    if (!onSwitchbackRamp && lx >= -15.4 && lx < -1.8) {
      const inWashout = z < data.lowerBaileyZMax && z > data.lowerBaileyZMin;
      if (!inWashout) {
        bestH = Math.max(bestH, LOWER_SWITCHBACK_Y);
        bestMud = 0.15;
        found = true;

        // High-drag rocky talus debris fans deposited by 6-ton boulder avalanches!
        for (let t = 0; t < data.talusPatches.length; t++) {
          const tp = data.talusPatches[t];
          const dSq = (x - tp.worldX) * (x - tp.worldX) + (z - tp.worldZ) * (z - tp.worldZ);
          if (dSq < tp.radius * tp.radius) {
            const f = 1.0 - dSq / (tp.radius * tp.radius);
            bestH += f * 0.24;
            bestMud = Math.max(bestMud, 0.28 + 0.34 * f);
          }
        }
      } else if (Math.abs(lx - -8.7) <= 3.75) {
        // Lower Steel Bailey Truss Bridge spanning the `26m` Switchback Washout!
        bestH = Math.max(bestH, LOWER_SWITCHBACK_Y + 0.04);
        bestMud = 0.04;
        found = true;
      }
    }

    // 4. Moving Armored D9 Crawler Bulldozer Sloped Rear Ramp & Roof (`+2.65m` above bench!)
    for (let i = 0; i < data.dozers.length; i++) {
      const dzr = data.dozers[i];
      if (Math.abs(x - dzr.laneX) <= dzr.halfWidth && Math.abs(z - dzr.liveZ) <= dzr.halfLength) {
        const dzRel = z - dzr.liveZ; // `+3.9` = aft ripper ramp, `-2.85` = front steel blade!
        let dozerTop = dzr.deckY + dzr.roofY;
        if (dzRel > 1.2) {
          const rampT = clamp((dzr.halfLength - dzRel) / (dzr.halfLength - 1.2), 0, 1);
          dozerTop = dzr.deckY + rampT * dzr.roofY;
        }
        if ((referenceY === undefined || referenceY >= dozerTop - 1.15) && dozerTop > bestH) {
          bestH = dozerTop;
          bestMud = 0.06;
          found = true;
        }
      }
    }

    if (!found) {
      return { active: true, height: CANYON_GORGE_ABYSS_Y, mudiness: 0.5 };
    }

    return { active: true, height: bestH, mudiness: bestMud };
  }

  public sampleSurfaceVelocityInChunk(
    data: DynamiteCliffsideChunkData,
    x: number,
    z: number,
    outVel: THREE.Vector3
  ): boolean {
    // 1. Sliding Modular Steel Bailey Bridge (`carries cars forward while launching!`)
    const dz = data.detonationZone;
    if (
      dz &&
      dz.baileyDeployFrac > 0.04 &&
      Math.abs(dz.baileyLiveVelZ) > 0.05 &&
      Math.abs(x - (dz.centerX + dz.baileyCenterLx)) <= dz.baileyHalfWidth + 0.25 &&
      z <= dz.zAft + 1.2 &&
      z >= dz.baileyLiveEndZ - 1.2
    ) {
      outVel.set(0, 0, dz.baileyLiveVelZ);
      return true;
    }

    // 2. Crawling Armored D9 Bulldozer Deck Velocity!
    for (let i = 0; i < data.dozers.length; i++) {
      const dzr = data.dozers[i];
      if (
        Math.abs(x - dzr.laneX) <= dzr.halfWidth + 0.25 &&
        Math.abs(z - dzr.liveZ) <= dzr.halfLength + 0.25
      ) {
        outVel.set(0, 0, dzr.liveVelZ);
        return true;
      }
    }

    return false;
  }

  /**
   * 240Hz Sequential Dynamite Blast Radial Shockwave Force (`up to 28,500 N`!):
   * Violently buffets/launches vehicles caught near an exploding cliff charge during `SEQUENTIAL_DETONATION`!
   */
  public sampleBlastShockwaveForceInChunk(
    data: DynamiteCliffsideChunkData,
    pos: THREE.Vector3,
    outForce: THREE.Vector3
  ): boolean {
    const dz = data.detonationZone;
    if (!dz || dz.phase !== 'SEQUENTIAL_DETONATION') return false;

    let hitAny = false;
    outForce.set(0, 0, 0);

    for (let c = 0; c < dz.charges.length; c++) {
      const ch = dz.charges[c];
      if (!ch.fireballMesh.visible || ch.flashScale <= 0.1) continue;

      const dx = pos.x - ch.worldX;
      const dy = pos.y - ch.worldY;
      const dzRel = pos.z - ch.worldZ;
      const dist = Math.hypot(dx, dy, dzRel);
      const blastRadius = 15.5;
      if (dist < blastRadius) {
        const falloff = 1.0 - dist / blastRadius;
        const mag = 28500 * falloff;
        const invD = 1.0 / Math.max(0.8, dist);
        // Push outward `-X` away from the cliff face + strong upward blast lift!
        outForce.x += (dx * invD - 0.55) * mag * 0.72;
        outForce.y += mag * 0.88;
        outForce.z += dzRel * invD * mag * 0.45;
        hitAny = true;
      }
    }

    if (hitAny && this.shockwaveCalloutCooldown <= 0 && this.onBlastShockwaveHit) {
      this.shockwaveCalloutCooldown = 1.1;
      this.onBlastShockwaveHit(pos, clamp(outForce.length() / 28500, 0.2, 1.0));
    }

    return hitAny;
  }

  /**
   * 240Hz Collisions:
   * 1. Sheer `+X` Canyon Cliff Wall (`lx = +11.2m`)
   * 2. Bailey Bridge Side Lattice Trusses (`retains cars cleanly on the 5.5m steel bridge!`)
   * 3. Armored D9 Bulldozer Curved Front Steel Blade & Side Tracks (`when below roof height`)
   * 4. 6-Ton Tumbling Boulder Avalanches (`full 240Hz sphere momentum-transfer slam!`)
   */
  public resolveCollisionsInChunk(
    data: DynamiteCliffsideChunkData,
    pos: THREE.Vector3,
    vel: THREE.Vector3,
    passiveProtection: boolean,
    onChassisImpact: ((impactSpeed: number) => void) | null
  ): void {
    if (data.chunkIndex < 0) return;
    const carR = 1.12;
    const lx = pos.x - data.courseCenterX;

    // 1. Sheer `+X` Canyon Rock Wall (`lx = +11.2m`)
    const maxCliffLx = 11.2 - carR;
    if (lx > maxCliffLx && pos.y > -2.0) {
      pos.x = data.courseCenterX + maxCliffLx;
      if (vel.x > 0) {
        const hitSpd = vel.x;
        vel.x = -vel.x * 0.25;
        if (hitSpd > 4.5 && onChassisImpact) onChassisImpact(hitSpd);
      }
    }

    // 2. Upper Steel Bailey Bridge Side Lattice Trusses (`keeps fast cars centered on bridge!`)
    const dz = data.detonationZone;
    if (
      dz &&
      dz.baileyDeployFrac > 0.25 &&
      pos.z <= dz.zAft &&
      pos.z >= dz.baileyLiveEndZ &&
      pos.y >= dz.deckY - 0.4 &&
      pos.y <= dz.deckY + 2.2
    ) {
      const bCenter = data.courseCenterX + dz.baileyCenterLx;
      const dxB = pos.x - bCenter;
      const maxInB = dz.baileyHalfWidth - 0.28 - carR * 0.7;
      if (Math.abs(dxB) > maxInB && Math.abs(dxB) < dz.baileyHalfWidth + 0.55) {
        const s = Math.sign(dxB) || 1;
        pos.x = bCenter + s * maxInB;
        if (vel.x * s > 0) vel.x = -vel.x * 0.2;
      }
    }

    if (passiveProtection) return;

    // 3. Armored D9 Crawler Bulldozer Front Steel Blade & Side Tracks (`when below roof deck`)
    for (let i = 0; i < data.dozers.length; i++) {
      const dzr = data.dozers[i];
      if (pos.y < dzr.deckY - 0.5 || pos.y > dzr.deckY + dzr.roofY - 0.45) continue;

      const dx = pos.x - dzr.laneX;
      const dzRel = pos.z - dzr.liveZ;
      // Front `-Z` Curved Steel Blade (`dzRel ∈ [-3.9 .. 1.2]`) blocks head-on collisions; `+Z` aft is drivable ramp!
      if (
        Math.abs(dx) < dzr.halfWidth + carR * 0.75 &&
        dzRel < 1.2 &&
        dzRel > -(dzr.halfLength + carR * 0.75)
      ) {
        const overlapX = dzr.halfWidth + carR * 0.75 - Math.abs(dx);
        const overlapFront = dzRel - -(dzr.halfLength + carR * 0.75);
        if (overlapFront < overlapX) {
          pos.z = dzr.liveZ - (dzr.halfLength + carR * 0.75);
          if (vel.z > dzr.liveVelZ - 2.0) {
            vel.z = Math.min(vel.z, dzr.liveVelZ - 5.5);
          }
        } else {
          const sx = Math.sign(dx) || 1;
          pos.x = dzr.laneX + sx * (dzr.halfWidth + carR * 0.75);
          vel.x = sx * Math.max(Math.abs(vel.x) * 0.45, 5.5);
        }

        if (this.impactCooldown <= 0) {
          this.impactCooldown = 0.42;
          if (this.onDozerBladeImpact) this.onDozerBladeImpact(pos);
          if (onChassisImpact) onChassisImpact(9.5);
        }
      }
    }

    // 4. 6-Ton Tumbling Boulder Avalanches (`240Hz Sphere Momentum-Transfer Slam!`)
    for (let i = 0; i < data.boulders.length; i++) {
      const bd = data.boulders[i];
      if (!bd.activeHazard) continue;

      const dx = pos.x - bd.liveX;
      const dy = pos.y + 0.45 - bd.liveY;
      const dzB = pos.z - bd.worldZ;
      const minDist = bd.radius + carR * 0.88;
      const distSq = dx * dx + dy * dy + dzB * dzB;

      if (distSq < minDist * minDist) {
        const dist = Math.max(0.25, Math.sqrt(distSq));
        const nx = dx / dist;
        const ny = Math.max(0.18, dy / dist);
        const nz = dzB / dist;
        const pen = minDist - dist;

        pos.x += nx * pen;
        pos.y += ny * pen * 0.5;
        pos.z += nz * pen;

        // Heavy 6-ton boulder transfers lateral `-X` canyonward momentum + bounce!
        vel.x = bd.liveVelX * 0.82 + nx * 9.5;
        vel.y = Math.max(vel.y, 4.8);
        vel.z += nz * 7.5;

        if (this.impactCooldown <= 0) {
          this.impactCooldown = 0.45;
          if (this.onBoulderAvalancheImpact) this.onBoulderAvalancheImpact(pos);
          if (onChassisImpact) onChassisImpact(13.5);
        }
      }
    }
  }
}
