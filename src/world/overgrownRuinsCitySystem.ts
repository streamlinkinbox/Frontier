import * as THREE from 'three';
import { clamp, fbm2D, lerp, mulberry32, ridge2D, smoothstep } from '../math/noise';
import { ProceduralTextureLibrary } from '../graphics/proceduralTextures';
import type { CanopyAnchor, RootAnchor, WorldObstacle } from './trailCorridor';

export type CrumbleState = 'INTACT_LEANING' | 'GROANING_CRACK' | 'CRUMBLING_FALL' | 'RUBBLE_FALLEN';

export interface CrumblingBuildingInstance {
  id: number;
  pivotX: number;
  pivotZ: number;
  roadYaw: number;
  fallSideSign: number;
  wallHeight: number;
  halfLengthZ: number;
  state: CrumbleState;
  stateTimer: number;
  triggerDelay: number;
  tiltAngle: number;
  shockwaveAge: number;
  impactLandX: number;
  impactLandZ: number;
  pivotGroup: THREE.Group;
  rubbleChunksGroup: THREE.Group;
}

export interface DriveThroughRuinBuilding {
  centerX: number;
  centerZ: number;
  yaw: number;
  cosYaw: number;
  sinYaw: number;
  buildingSide: number;
  halfWidth: number;
  halfLength: number;
  wallThickness: number;
  hasSideBreach: boolean;
  hasMezzanineRamp: boolean;
  mezzanineHeight: number;
}

export interface BrokenOverpassBridge {
  centerX: number;
  centerZ: number;
  yaw: number;
  cosYaw: number;
  sinYaw: number;
  halfWidth: number;
  rampLength: number; // Tilted collapsed deck slab from ground (`0m`) up to `+5.4m`
  intactDeckLength: number; // Elevated `+5.4m` viaduct span ending at a sheared rebar lip!
  deckHeight: number;
}

export interface RadioactiveWastePool {
  x: number;
  z: number;
  radiusX: number;
  radiusZ: number;
}

export interface StreetBarricadeBlock {
  centerX: number;
  centerZ: number;
  yaw: number;
  cosYaw: number;
  sinYaw: number;
  halfWidth: number;
  halfLength: number;
  height: number;
}

export interface ScatteredWreckVehicle {
  x: number;
  y: number;
  z: number;
  yaw: number;
  cosYaw: number;
  sinYaw: number;
  halfW: number;
  halfL: number;
  height: number;
  isUpsideDown: boolean;
}

export interface OvergrownRuinsCityChunkData {
  chunkIndex: number;
  zStart: number;
  chunkLength: number;
  crumblingBuildings: CrumblingBuildingInstance[];
  driveThroughBuildings: DriveThroughRuinBuilding[];
  brokenBridges: BrokenOverpassBridge[];
  wastePools: RadioactiveWastePool[];
  streetBarricades: StreetBarricadeBlock[];
  wreckVehicles: ScatteredWreckVehicle[];
}

export class OvergrownRuinsCityBuilder {
  private crackedTarMat: THREE.MeshStandardMaterial;
  private buckledSlabMat: THREE.MeshStandardMaterial;
  private fadedYellowPaintMat: THREE.MeshStandardMaterial;
  private fadedWhitePaintMat: THREE.MeshStandardMaterial;
  private blastConcreteMat: THREE.MeshStandardMaterial;
  private weatheredBrickMat: THREE.MeshStandardMaterial;
  private darkWindowCavityMat: THREE.MeshStandardMaterial;
  private rustedRebarMat: THREE.MeshStandardMaterial;
  private rustedCarHulkMat: THREE.MeshStandardMaterial;
  private oxidizedTealCarMat: THREE.MeshStandardMaterial;
  private burntBusMat: THREE.MeshStandardMaterial;
  private hazmatYellowDrumMat: THREE.MeshStandardMaterial;
  private radioactiveSludgeMat: THREE.MeshStandardMaterial;
  private tireRubberMat: THREE.MeshStandardMaterial;
  private overgrownGrassMat: THREE.MeshStandardMaterial;
  private ivyFoliageMat: THREE.MeshStandardMaterial;
  private barkMat: THREE.MeshStandardMaterial;

  private boxGeo: THREE.BoxGeometry;
  private cylGeo: THREE.CylinderGeometry;
  private cragFoliageGeo: THREE.BufferGeometry;
  private rubbleChunkGeo: THREE.BufferGeometry;
  private coneGeo: THREE.ConeGeometry;
  private discGeo: THREE.CircleGeometry;

  private _dummy = new THREE.Object3D();
  private _tmpVec = new THREE.Vector3();

  // Callbacks wired in `src/main.ts`
  public onBuildingStartCrumble: ((pos: THREE.Vector3) => void) | null = null;
  public onBuildingSlamRoad: ((pos: THREE.Vector3) => void) | null = null;
  public onVehicleCrushedByRubble: ((pos: THREE.Vector3) => void) | null = null;
  public onWreckedVehicleHit: ((pos: THREE.Vector3) => void) | null = null;
  public onOverpassBridgeLaunch: ((pos: THREE.Vector3) => void) | null = null;
  public onRadioactiveSludgeSplash: ((pos: THREE.Vector3) => void) | null = null;

  private crushCooldown = 0;
  private wreckHitCooldown = 0;
  private bridgeLaunchCooldown = 0;
  private sludgeSplashCooldown = 0;

  constructor(texLib: ProceduralTextureLibrary) {
    this.crackedTarMat = new THREE.MeshStandardMaterial({
      color: 0x26292c,
      map: texLib.rock.map,
      normalMap: texLib.rock.normalMap,
      normalScale: new THREE.Vector2(1.15, 1.15),
      roughness: 0.92,
      metalness: 0.04,
    });

    this.buckledSlabMat = new THREE.MeshStandardMaterial({
      color: 0x35383c,
      map: texLib.rock.map,
      normalMap: texLib.rock.normalMap,
      roughness: 0.88,
      metalness: 0.06,
    });

    this.fadedYellowPaintMat = new THREE.MeshStandardMaterial({
      color: 0xb8963c,
      roughness: 0.86,
      metalness: 0.02,
    });

    this.fadedWhitePaintMat = new THREE.MeshStandardMaterial({
      color: 0xb0b4b2,
      roughness: 0.88,
      metalness: 0.02,
    });

    this.blastConcreteMat = new THREE.MeshStandardMaterial({
      color: 0x76746b,
      map: texLib.rock.map,
      normalMap: texLib.rock.normalMap,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughness: 0.88,
      metalness: 0.06,
    });

    this.weatheredBrickMat = new THREE.MeshStandardMaterial({
      color: 0x6c4538,
      map: texLib.rock.map,
      normalMap: texLib.rock.normalMap,
      roughness: 0.9,
      metalness: 0.04,
    });

    this.darkWindowCavityMat = new THREE.MeshStandardMaterial({
      color: 0x16181a,
      roughness: 0.95,
      metalness: 0.08,
    });

    this.rustedRebarMat = new THREE.MeshStandardMaterial({
      color: 0x5c3422,
      roughness: 0.76,
      metalness: 0.62,
    });

    this.rustedCarHulkMat = new THREE.MeshStandardMaterial({
      color: 0x6f3924,
      map: texLib.rock.map,
      roughness: 0.8,
      metalness: 0.45,
    });

    this.oxidizedTealCarMat = new THREE.MeshStandardMaterial({
      color: 0x3b5856,
      map: texLib.rock.map,
      roughness: 0.78,
      metalness: 0.38,
    });

    this.burntBusMat = new THREE.MeshStandardMaterial({
      color: 0x7a5c28,
      map: texLib.rock.map,
      roughness: 0.84,
      metalness: 0.34,
    });

    this.hazmatYellowDrumMat = new THREE.MeshStandardMaterial({
      color: 0xc9a21b,
      emissive: new THREE.Color(0x2d3800),
      emissiveIntensity: 0.25,
      roughness: 0.58,
      metalness: 0.42,
    });

    this.radioactiveSludgeMat = new THREE.MeshStandardMaterial({
      color: 0x56ff2e,
      emissive: new THREE.Color(0x34e810),
      emissiveIntensity: 1.55,
      roughness: 0.18,
      metalness: 0.12,
    });

    this.tireRubberMat = new THREE.MeshStandardMaterial({
      color: 0x1b1c1e,
      roughness: 0.92,
      metalness: 0.05,
    });

    this.overgrownGrassMat = new THREE.MeshStandardMaterial({
      color: 0x456e2b,
      map: texLib.fernAtlas,
      roughness: 0.86,
      metalness: 0.02,
      flatShading: true,
    });

    this.ivyFoliageMat = new THREE.MeshStandardMaterial({
      color: 0x2f5a22,
      map: texLib.broadleafAtlas,
      roughness: 0.82,
      metalness: 0.02,
      flatShading: true,
    });

    this.barkMat = new THREE.MeshStandardMaterial({
      color: 0x483829,
      map: texLib.bark.map,
      normalMap: texLib.bark.normalMap,
      roughness: 0.9,
      metalness: 0.02,
    });

    this.boxGeo = new THREE.BoxGeometry(1, 1, 1);
    this.cylGeo = new THREE.CylinderGeometry(1, 1, 1, 10);
    this.coneGeo = new THREE.ConeGeometry(1, 1, 7);
    this.discGeo = new THREE.CircleGeometry(1, 18);
    this.discGeo.rotateX(-Math.PI * 0.5);

    this.cragFoliageGeo = this.buildOrganicClusterGeo(21.4, 0.26);
    this.rubbleChunkGeo = this.buildOrganicClusterGeo(77.9, 0.34);
  }

  private buildOrganicClusterGeo(seed: number, amp: number): THREE.BufferGeometry {
    const base = new THREE.IcosahedronGeometry(1, 2);
    const geo = base.index ? base.toNonIndexed() : base;
    if (geo !== base) base.dispose();
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const n = fbm2D(vx * 2.2 + seed, vz * 2.2 + vy * 1.9, 2);
      const r = 1.0 + n * amp;
      pos.setXYZ(i, vx * r, vy * r, vz * r);
    }
    geo.computeVertexNormals();
    return geo;
  }

  public findNearestRuinedCitySpawn(
    x: number,
    z: number,
    sampleCourseX: (z: number) => number
  ): { x: number; y: number; z: number; yaw: number } {
    const clampedZ = Math.min(-8.0, z);
    const cx = sampleCourseX(clampedZ);
    const cxAhead = sampleCourseX(clampedZ - 5.0);
    const yaw = Math.atan2(-(cxAhead - cx), 5.0);
    const keepOffset = clamp(x - cx, -18.0, 18.0);
    return {
      x: cx + (Math.abs(keepOffset) > 3.5 ? keepOffset : 0),
      y: 0.95,
      z: clampedZ,
      yaw,
    };
  }

  public getHudStatus(carPos: THREE.Vector3, dataList: OvergrownRuinsCityChunkData[]): string {
    for (const d of dataList) {
      for (const br of d.brokenBridges) {
        const dx = carPos.x - br.centerX;
        const dz = carPos.z - br.centerZ;
        const lx = dx * br.cosYaw - dz * br.sinYaw;
        const lz = dx * br.sinYaw + dz * br.cosYaw;
        if (
          Math.abs(lx) < br.halfWidth &&
          Math.abs(lz) < (br.rampLength + br.intactDeckLength) * 0.55 &&
          carPos.y > 1.8
        ) {
          return 'BROKEN HIGHWAY OVERPASS · BOOST TO CLEAR COLLAPSED SPAN!';
        }
      }
      for (const b of d.driveThroughBuildings) {
        const dx = carPos.x - b.centerX;
        const dz = carPos.z - b.centerZ;
        const lx = dx * b.cosYaw - dz * b.sinYaw;
        const lz = dx * b.sinYaw + dz * b.cosYaw;
        if (Math.abs(lx) < b.halfWidth && Math.abs(lz) < b.halfLength) {
          return carPos.y > 2.2
            ? 'RUINED BUILDING 2ND-FLOOR MEZZANINE · BLAST-WINDOW JUMP!'
            : 'INSIDE HOLLOW RUINED BUILDING SHORTCUT · WATCH PILLARS!';
        }
      }
      for (const cb of d.crumblingBuildings) {
        if (
          (cb.state === 'GROANING_CRACK' || cb.state === 'CRUMBLING_FALL') &&
          Math.hypot(carPos.x - cb.pivotX, carPos.z - cb.pivotZ) < 46.0
        ) {
          return 'WARNING: SKYSCRAPER FACADE CRUMBLING ONTO STREET!';
        }
      }
    }
    return 'NUCLEAR WASTE METROPOLIS · ANY PATH OPEN · BUILDINGS, BRIDGES & VINES';
  }

  // ===========================================================================
  // PURELY PROCEDURAL MESSY NUCLEAR WASTE METROPOLIS CHUNK BUILDER
  // ===========================================================================

  public populateOvergrownCityChunk(
    chunkGroup: THREE.Group,
    chunkIndex: number,
    zStart: number,
    chunkLength: number,
    sampleCourseX: (z: number) => number,
    obstacles: WorldObstacle[],
    nextObstacleId: () => number,
    runSeed = 0,
    anchors?: CanopyAnchor[],
    rootAnchors?: RootAnchor[],
    nextAnchorId?: () => number,
    nextRootId?: () => number
  ): OvergrownRuinsCityChunkData {
    const rng = mulberry32(((chunkIndex + 1024) * 196613 + runSeed * 2654435761) >>> 0);

    // 1. Buckled Cracked Asphalt Roads, Split Side-Streets, Crosswalks, Bent Streetlights & Overgrowth!
    this.buildCrackedNuclearRoadNetwork(chunkGroup, chunkIndex, zStart, chunkLength, sampleCourseX, rng);

    if (chunkIndex < 0) {
      // Starting zone skyline ruins & distant cooling tower silhouette without blocking spawn!
      this.buildDetailedPerimeterRuins(
        chunkGroup,
        chunkIndex,
        zStart,
        chunkLength,
        sampleCourseX,
        rng,
        []
      );
      return {
        chunkIndex,
        zStart,
        chunkLength,
        crumblingBuildings: [],
        driveThroughBuildings: [],
        brokenBridges: [],
        wastePools: [],
        streetBarricades: [],
        wreckVehicles: [],
      };
    }

    const crumblingBuildings: CrumblingBuildingInstance[] = [];
    const driveThroughBuildings: DriveThroughRuinBuilding[] = [];
    const brokenBridges: BrokenOverpassBridge[] = [];
    const wastePools: RadioactiveWastePool[] = [];
    const streetBarricades: StreetBarricadeBlock[] = [];
    const wreckVehicles: ScatteredWreckVehicle[] = [];

    // 2. PURELY PROCEDURAL HOLLOW DRIVE-THROUGH RUINED BUILDINGS (`1 to 3` per chunk at messy offsets & angles!)
    //    Players can weave through ANY of these buildings as shortcuts, climb 2nd-floor stair ramps,
    //    or burst out side blast-breaches into parallel side-alleys!
    const numHollow = 1 + Math.floor(rng() * 2.4); // 1..3 hollow buildings!
    const usedZones: Array<{ x: number; z: number; r: number }> = [];

    for (let h = 0; h < numHollow; h++) {
      const zRel = -lerp(18.0, chunkLength - 20.0, (h + 0.18 + rng() * 0.58) / numHollow);
      if (zStart + zRel > -28.0) continue;
      const zB = zStart + zRel;
      const cxB = sampleCourseX(zB);
      const roadYaw = Math.atan2(-(sampleCourseX(zB - 5.0) - sampleCourseX(zB + 5.0)), 10.0);

      const buildingSide = rng() < 0.5 ? -1 : 1;
      // Place anywhere across the wide 90m urban wasteland (`±5m` right across a crooked street corner up to `±26m` flank!)
      const latOffset = buildingSide * lerp(7.5, 25.5, rng());
      const yawJitter = roadYaw + (rng() - 0.5) * 0.28;
      const bx = cxB + Math.cos(roadYaw) * latOffset;
      const bz = zB - Math.sin(roadYaw) * latOffset;

      if (usedZones.some((uz) => Math.hypot(uz.x - bx, uz.z - bz) < uz.r + 18.0)) continue;
      usedZones.push({ x: bx, z: bz, r: 17.5 });

      const built = this.buildDriveThroughRuinedBuilding(
        chunkGroup,
        chunkIndex,
        bx,
        bz,
        yawJitter,
        buildingSide,
        rng() < 0.72,
        rng,
        anchors,
        nextAnchorId
      );
      driveThroughBuildings.push(built);

      // Pair ~65% of hollow buildings with a procedural Blocked-Road Rubble/Quarantine Barricade
      // choking part of the adjacent road so cutting through the building OR taking the far side-alley feels organic!
      if (rng() < 0.68) {
        const barLat = -buildingSide * lerp(3.5, 13.5, rng());
        const barX = cxB + Math.cos(roadYaw) * barLat;
        const barZ = zB - Math.sin(roadYaw) * barLat + (rng() - 0.5) * 8.0;
        if (!usedZones.some((uz) => Math.hypot(uz.x - barX, uz.z - barZ) < 14.0)) {
          streetBarricades.push(
            this.buildBlockedStreetBarricade(
              chunkGroup,
              barX,
              barZ,
              roadYaw + (rng() - 0.5) * 0.45,
              rng
            )
          );
          usedZones.push({ x: barX, z: barZ, r: 9.5 });
        }
      }
    }

    // 3. BROKEN ELEVATED HIGHWAY OVERPASS BRIDGES (`1 to 2` per chunk, multi-try across the wide 90m wasteland!)
    //    Collapsed concrete highway ramp (`0m -> +5.4m`) leading onto a snapped rebar-fringed viaduct deck!
    const targetBridgeCount = rng() < 0.45 ? 2 : 1;
    for (let bIdx = 0; bIdx < targetBridgeCount; bIdx++) {
      for (let attempt = 0; attempt < 8; attempt++) {
        const zBr = zStart - lerp(24.0, chunkLength - 26.0, rng());
        if (zBr > -34.0) continue;
        const cxBr = sampleCourseX(zBr);
        const roadYaw = Math.atan2(-(sampleCourseX(zBr - 6.0) - sampleCourseX(zBr + 6.0)), 12.0);
        const brLat = (rng() - 0.5) * 48.0;
        const bx = cxBr + Math.cos(roadYaw) * brLat;
        const bz = zBr - Math.sin(roadYaw) * brLat;

        if (!usedZones.some((uz) => Math.hypot(uz.x - bx, uz.z - bz) < uz.r + 12.5)) {
          usedZones.push({ x: bx, z: bz, r: 14.5 });
          brokenBridges.push(
            this.buildBrokenOverpassBridge(
              chunkGroup,
              chunkIndex,
              bx,
              bz,
              roadYaw + (rng() - 0.5) * 0.24,
              rng,
              anchors,
              nextAnchorId
            )
          );
          break;
        }
      }
    }

    // 4. FRAGILE MULTI-STORY BUILDINGS THAT CRUMBLE ONTO THE ROAD AT ANY MOMENT (`1 to 3` per chunk!)
    const numCrumble = 1 + Math.floor(rng() * 2.2);
    for (let c = 0; c < numCrumble; c++) {
      const zC = zStart - lerp(16.0, chunkLength - 16.0, rng());
      if (zC > -30.0) continue;
      const cxC = sampleCourseX(zC);
      const yawC = Math.atan2(-(sampleCourseX(zC - 4.0) - cxC), 4.0);
      const curbSide = rng() < 0.5 ? -1 : 1;
      const curbDist = lerp(13.5, 24.5, rng());
      const pivX = cxC + Math.cos(yawC) * (curbSide * curbDist);
      const pivZ = zC - Math.sin(yawC) * (curbSide * curbDist);

      if (usedZones.some((uz) => Math.hypot(uz.x - pivX, uz.z - pivZ) < 15.0)) continue;
      usedZones.push({ x: pivX, z: pivZ, r: 10.0 });

      crumblingBuildings.push(
        this.createFragileCrumblingBuilding(
          chunkGroup,
          chunkIndex * 4 + c,
          pivX,
          pivZ,
          yawC + (rng() - 0.5) * 0.2,
          -curbSide,
          rng
        )
      );
    }

    // 5. GLOWING NUCLEAR WASTE DRUM SPILLS & CHERENKOV SLUDGE POOLS (`2 to 4` per chunk!)
    const numWaste = 2 + Math.floor(rng() * 3);
    for (let w = 0; w < numWaste; w++) {
      const zW = zStart - lerp(12.0, chunkLength - 12.0, rng());
      if (zW > -26.0) continue;
      const cxW = sampleCourseX(zW);
      const wx = cxW + (rng() - 0.5) * 52.0;
      if (usedZones.some((uz) => Math.hypot(uz.x - wx, uz.z - zW) < 11.0)) continue;
      wastePools.push(this.buildNuclearWasteSpill(chunkGroup, wx, zW, rng));
    }

    // 6. MESSY OVERGROWN TREES BURSTING THROUGH CRACKED ROADS & SIDE-STREETS + VINE ANCHORS (`5 to 9` per chunk!)
    const numRoadTrees = 5 + Math.floor(rng() * 5);
    for (let t = 0; t < numRoadTrees; t++) {
      const zT = zStart - lerp(8.0, chunkLength - 8.0, rng());
      if (zT > -26.0) continue;
      const cxT = sampleCourseX(zT);
      const tx = cxT + (rng() - 0.5) * 64.0;
      if (usedZones.some((uz) => Math.hypot(uz.x - tx, uz.z - zT) < 9.5)) continue;
      usedZones.push({ x: tx, z: zT, r: 3.5 });

      this.buildOvergrownWastelandTree(
        chunkGroup,
        chunkIndex,
        tx,
        zT,
        rng,
        obstacles,
        nextObstacleId,
        anchors,
        rootAnchors,
        nextAnchorId,
        nextRootId
      );
    }

    // 7. RUSTED, OVERTURNED & SCATTERED VEHICLES (`9 to 14` per chunk at chaotic procedural positions & angles!)
    const wreckCount = 9 + Math.floor(rng() * 6);
    for (let w = 0; w < wreckCount; w++) {
      const zW = zStart - lerp(8.0, chunkLength - 8.0, rng());
      if (zW > -25.0) continue;
      const cxW = sampleCourseX(zW);
      const wx = cxW + (rng() - 0.5) * 62.0;

      if (usedZones.some((uz) => Math.hypot(uz.x - wx, uz.z - zW) < 6.2)) continue;
      usedZones.push({ x: wx, z: zW, r: 3.8 });

      const yawW = rng() * Math.PI * 2.0;
      const isUpsideDown = rng() < 0.44;
      const kindRoll = rng();
      const vehicleArchetype: 'SEDAN' | 'PICKUP' | 'TRANSIT_BUS' | 'HAZMAT_TRUCK' =
        kindRoll < 0.42
          ? 'SEDAN'
          : kindRoll < 0.72
          ? 'PICKUP'
          : kindRoll < 0.88
          ? 'HAZMAT_TRUCK'
          : 'TRANSIT_BUS';

      wreckVehicles.push(
        this.buildDetailedScatteredWreckVehicle(
          chunkGroup,
          wx,
          zW,
          yawW,
          isUpsideDown,
          vehicleArchetype,
          rng
        )
      );
    }

    // 8. DETAILED PERIMETER RUINED CITY SKYLINE (Fire escapes, storefronts, water towers, trees growing out of windows & vines!)
    this.buildDetailedPerimeterRuins(
      chunkGroup,
      chunkIndex,
      zStart,
      chunkLength,
      sampleCourseX,
      rng,
      usedZones,
      anchors,
      nextAnchorId
    );

    return {
      chunkIndex,
      zStart,
      chunkLength,
      crumblingBuildings,
      driveThroughBuildings,
      brokenBridges,
      wastePools,
      streetBarricades,
      wreckVehicles,
    };
  }

  // ===========================================================================
  // DETAILED CRACKED ASPHALT STREETS, BUCKLED SLABS, STREETLIGHTS & OVERGROWTH
  // ===========================================================================

  private buildCrackedNuclearRoadNetwork(
    chunkGroup: THREE.Group,
    _chunkIndex: number,
    zStart: number,
    chunkLength: number,
    sampleCourseX: (z: number) => number,
    rng: () => number
  ): void {
    const segs = 14;
    const segLen = chunkLength / segs;

    for (let i = 0; i < segs; i++) {
      const z0 = zStart - i * segLen;
      const z1 = z0 - segLen;
      const zMid = (z0 + z1) * 0.5;
      const cx0 = sampleCourseX(z0);
      const cx1 = sampleCourseX(z1);
      const cxMid = (cx0 + cx1) * 0.5;
      const dx = cx1 - cx0;
      const yaw = Math.atan2(-dx, segLen);
      const segSpan = Math.hypot(dx, segLen) + 0.65;

      // Primary cracked asphalt boulevard + irregular crooked secondary side-street slabs!
      const slabCount = 2 + (i % 2);
      for (let s = 0; s < slabCount; s++) {
        const laneOff =
          s === 0
            ? (rng() - 0.5) * 4.0
            : (s === 1 ? -1 : 1) * lerp(15.5, 28.5, rng());
        const slabW = s === 0 ? lerp(20.0, 26.0, rng()) : lerp(10.5, 15.0, rng());
        const roadSlab = new THREE.Mesh(
          this.boxGeo,
          s === 0 ? this.crackedTarMat : this.buckledSlabMat
        );
        roadSlab.scale.set(slabW, 0.24, segSpan * lerp(0.78, 1.04, rng()));
        roadSlab.position.set(
          cxMid + Math.cos(yaw) * laneOff,
          -0.06 + (rng() - 0.5) * 0.04,
          zMid - Math.sin(yaw) * laneOff
        );
        roadSlab.rotation.set(
          (rng() - 0.5) * 0.025,
          yaw + (rng() - 0.5) * 0.08,
          (rng() - 0.5) * 0.03
        );
        roadSlab.receiveShadow = true;
        chunkGroup.add(roadSlab);
      }

      // Faded double-yellow centerline dashes & periodic cracked white crosswalk zebra stripes!
      if (rng() < 0.68) {
        const dash = new THREE.Mesh(this.boxGeo, this.fadedYellowPaintMat);
        dash.scale.set(0.32, 0.06, segLen * 0.44);
        dash.position.set(cxMid, 0.06, zMid);
        dash.rotation.y = yaw + (rng() - 0.5) * 0.1;
        chunkGroup.add(dash);
      }
      if (i % 5 === 2) {
        for (let zc = -4; zc <= 4; zc++) {
          if (rng() < 0.25) continue; // Missing blast-eroded zebra bars!
          const zebra = new THREE.Mesh(this.boxGeo, this.fadedWhitePaintMat);
          zebra.scale.set(0.95, 0.06, 2.8);
          zebra.position.set(
            cxMid + Math.cos(yaw) * (zc * 2.1),
            0.065,
            zMid - Math.sin(yaw) * (zc * 2.1)
          );
          zebra.rotation.y = yaw;
          chunkGroup.add(zebra);
        }
      }

      // Heaved tectonic asphalt plates & grass/weed tufts erupting right out of road fissures!
      for (let g = 0; g < 5; g++) {
        const offX = (rng() - 0.5) * 58.0;
        const gx = cxMid + offX;
        const gz = zMid + (rng() - 0.5) * segLen;

        if (g === 0 && rng() < 0.65) {
          const buckled = new THREE.Mesh(this.boxGeo, this.buckledSlabMat);
          buckled.scale.set(lerp(2.4, 4.8, rng()), 0.22, lerp(2.6, 5.2, rng()));
          buckled.position.set(gx, 0.08, gz);
          buckled.rotation.set((rng() - 0.5) * 0.14, rng() * Math.PI, (rng() - 0.5) * 0.14);
          chunkGroup.add(buckled);
        }

        const weed = new THREE.Mesh(
          this.cragFoliageGeo,
          g % 2 === 0 ? this.overgrownGrassMat : this.ivyFoliageMat
        );
        const wr = lerp(0.85, 2.55, rng());
        weed.scale.set(wr * 1.35, lerp(0.28, 0.82, rng()), wr);
        weed.position.set(gx, 0.14, gz);
        weed.rotation.y = rng() * Math.PI * 2;
        chunkGroup.add(weed);
      }

      // Bent Cobra-Head Streetlights, Crooked Traffic-Signal Gantries & Toppled Jersey Barriers!
      if (i % 2 === 0) {
        const lampSide = rng() < 0.5 ? -1 : 1;
        const lampDist = lerp(11.5, 29.0, rng());
        const lx = cxMid + Math.cos(yaw) * (lampSide * lampDist);
        const lz = zMid - Math.sin(yaw) * (lampSide * lampDist);
        this.buildBentStreetlightOrSignal(chunkGroup, lx, lz, yaw, lampSide, i % 4 === 0, rng);
      }
    }
  }

  private buildBentStreetlightOrSignal(
    chunkGroup: THREE.Group,
    x: number,
    z: number,
    yaw: number,
    side: number,
    isTrafficGantry: boolean,
    rng: () => number
  ): void {
    const poleGroup = new THREE.Group();
    poleGroup.position.set(x, 0, z);
    poleGroup.rotation.set(
      (rng() - 0.5) * 0.24,
      yaw,
      -side * lerp(0.08, 0.34, rng())
    );

    const poleH = isTrafficGantry ? 6.8 : 8.2;
    const post = new THREE.Mesh(this.cylGeo, this.rustedRebarMat);
    post.scale.set(0.16, poleH, 0.16);
    post.position.set(0, poleH * 0.5, 0);
    poleGroup.add(post);

    const armLen = isTrafficGantry ? 6.2 : 3.4;
    const arm = new THREE.Mesh(this.boxGeo, this.rustedRebarMat);
    arm.scale.set(armLen, 0.16, 0.16);
    arm.position.set(-side * armLen * 0.48, poleH - 0.35, 0);
    arm.rotation.z = side * 0.12;
    poleGroup.add(arm);

    if (isTrafficGantry) {
      for (const sOff of [-0.35, -0.82]) {
        const sigBox = new THREE.Mesh(this.boxGeo, this.hazmatYellowDrumMat);
        sigBox.scale.set(0.38, 0.95, 0.32);
        sigBox.position.set(-side * armLen * -sOff, poleH - 0.85, 0);
        sigBox.rotation.z = (rng() - 0.5) * 0.45;
        poleGroup.add(sigBox);
      }
    } else {
      const cobraHead = new THREE.Mesh(this.boxGeo, this.blastConcreteMat);
      cobraHead.scale.set(0.75, 0.22, 0.38);
      cobraHead.position.set(-side * (armLen - 0.25), poleH - 0.42, 0);
      poleGroup.add(cobraHead);
    }

    // Vine wrapping up the rusted street pole!
    const poleVine = new THREE.Mesh(this.cragFoliageGeo, this.ivyFoliageMat);
    poleVine.scale.set(0.55, 2.4, 0.55);
    poleVine.position.set(0, poleH * 0.45, 0);
    poleGroup.add(poleVine);

    chunkGroup.add(poleGroup);
  }

  // ===========================================================================
  // BROKEN ELEVATED HIGHWAY OVERPASS BRIDGES (DRIVABLE COLLAPSED SPAN RAMPS!)
  // ===========================================================================

  private buildBrokenOverpassBridge(
    chunkGroup: THREE.Group,
    chunkIndex: number,
    centerX: number,
    centerZ: number,
    yaw: number,
    rng: () => number,
    anchors?: CanopyAnchor[],
    nextAnchorId?: () => number
  ): BrokenOverpassBridge {
    const halfWidth = lerp(5.4, 7.0, rng());
    const rampLength = 18.0;
    const intactDeckLength = 20.0;
    const deckHeight = 5.4;

    const grp = new THREE.Group();
    grp.position.set(centerX, 0, centerZ);
    grp.rotation.y = yaw;

    // 1. Collapsed Tilted Highway Deck Ramp (`localZ = +19m -> +1m`, climbing `0.0m -> +5.4m`!)
    const rampHypot = Math.hypot(rampLength, deckHeight);
    const rampPitch = Math.atan2(deckHeight, rampLength);
    const rampMesh = new THREE.Mesh(this.boxGeo, this.blastConcreteMat);
    rampMesh.scale.set(halfWidth * 2.0, 0.72, rampHypot + 0.4);
    rampMesh.position.set(0, deckHeight * 0.5 - 0.28, intactDeckLength * 0.5);
    rampMesh.rotation.x = rampPitch;
    rampMesh.castShadow = true;
    rampMesh.receiveShadow = true;
    grp.add(rampMesh);

    const rampAsphalt = new THREE.Mesh(this.boxGeo, this.crackedTarMat);
    rampAsphalt.scale.set(halfWidth * 1.82, 0.14, rampHypot);
    rampAsphalt.position.set(0, deckHeight * 0.5 + 0.08, intactDeckLength * 0.5);
    rampAsphalt.rotation.x = rampPitch;
    grp.add(rampAsphalt);

    // 2. Elevated Intact Concrete Viaduct Span (`localZ = +1m -> -19m` at `y = +5.4m`)!
    const deckMesh = new THREE.Mesh(this.boxGeo, this.blastConcreteMat);
    deckMesh.scale.set(halfWidth * 2.0, 0.85, intactDeckLength);
    deckMesh.position.set(0, deckHeight - 0.42, -rampLength * 0.5 + 1.0);
    deckMesh.castShadow = true;
    deckMesh.receiveShadow = true;
    grp.add(deckMesh);

    const deckAsphalt = new THREE.Mesh(this.boxGeo, this.crackedTarMat);
    deckAsphalt.scale.set(halfWidth * 1.82, 0.14, intactDeckLength - 0.4);
    deckAsphalt.position.set(0, deckHeight + 0.02, -rampLength * 0.5 + 1.0);
    grp.add(deckAsphalt);

    // Cracked Side Jersey Barriers + Jagged Twisted Rebar Spears jutting out the sheared jump lip!
    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(this.boxGeo, this.blastConcreteMat);
      rail.scale.set(0.55, 0.95, intactDeckLength * 0.88);
      rail.position.set(side * (halfWidth - 0.3), deckHeight + 0.45, -rampLength * 0.5 + 1.4);
      grp.add(rail);
    }

    const shearedEdgeZ = -rampLength * 0.5 + 1.0 - intactDeckLength * 0.5;
    for (let r = -4; r <= 4; r++) {
      const rebar = new THREE.Mesh(this.cylGeo, this.rustedRebarMat);
      rebar.scale.set(0.07, lerp(1.6, 3.2, rng()), 0.07);
      rebar.rotation.x = Math.PI * 0.5 + (rng() - 0.5) * 0.35;
      rebar.rotation.z = (rng() - 0.5) * 0.3;
      rebar.position.set(r * (halfWidth * 0.2), deckHeight - 0.35, shearedEdgeZ - 0.9);
      grp.add(rebar);
    }

    // Massive Weathered Concrete T-Piers underneath (drivable gap between piers!) + Hanging Vines!
    for (const pierZ of [-3.5, -14.5]) {
      const crossBeam = new THREE.Mesh(this.boxGeo, this.blastConcreteMat);
      crossBeam.scale.set(halfWidth * 1.9, 0.95, 1.8);
      crossBeam.position.set(0, deckHeight - 1.15, pierZ);
      grp.add(crossBeam);

      for (const side of [-1, 1]) {
        const col = new THREE.Mesh(this.cylGeo, this.blastConcreteMat);
        col.scale.set(0.82, deckHeight - 1.0, 0.82);
        col.position.set(side * (halfWidth - 1.1), (deckHeight - 1.0) * 0.5, pierZ);
        col.castShadow = true;
        grp.add(col);

        const pierIvy = new THREE.Mesh(this.cragFoliageGeo, this.ivyFoliageMat);
        pierIvy.scale.set(1.15, 2.4, 1.15);
        pierIvy.position.set(side * (halfWidth - 0.9), deckHeight * 0.55, pierZ);
        grp.add(pierIvy);
      }
    }

    // Tree growing right off the cracked overpass bridge edge!
    this.attachBuildingOutgrowthTree(
      grp,
      halfWidth - 0.6,
      deckHeight + 0.1,
      -8.0,
      1,
      rng
    );

    // Real interactive VineEcosystem curtain hanging from the broken overpass!
    if (anchors && nextAnchorId) {
      const anchorWorldX = centerX - Math.sin(yaw) * 8.0;
      const anchorWorldZ = centerZ - Math.cos(yaw) * 8.0;
      anchors.push({
        id: nextAnchorId(),
        chunkIndex,
        position: new THREE.Vector3(anchorWorldX, deckHeight - 0.4, anchorWorldZ),
        branchTangent: new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)),
        trailCenterBelow: new THREE.Vector3(anchorWorldX, 0, anchorWorldZ),
        trailHalfWidth: halfWidth,
        preferredArchetype: 'CURTAIN',
      });
    }

    chunkGroup.add(grp);

    return {
      centerX,
      centerZ,
      yaw,
      cosYaw: Math.cos(yaw),
      sinYaw: Math.sin(yaw),
      halfWidth,
      rampLength,
      intactDeckLength,
      deckHeight,
    };
  }

  // ===========================================================================
  // NUCLEAR WASTE HAZMAT DRUM SPILLS & GLOWING CHERENKOV POOLS
  // ===========================================================================

  private buildNuclearWasteSpill(
    chunkGroup: THREE.Group,
    x: number,
    z: number,
    rng: () => number
  ): RadioactiveWastePool {
    const grp = new THREE.Group();
    grp.position.set(x, 0, z);

    const radiusX = lerp(3.2, 6.2, rng());
    const radiusZ = lerp(3.4, 6.8, rng());

    // Glowing toxic-green Cherenkov waste pool!
    const pool = new THREE.Mesh(this.discGeo, this.radioactiveSludgeMat);
    pool.scale.set(radiusX, 1, radiusZ);
    pool.position.set(0, 0.055, 0);
    grp.add(pool);

    // Glowing radioactive bubbles & spilled yellow/black 55-gallon hazmat drums!
    const drumCount = 2 + Math.floor(rng() * 4);
    for (let d = 0; d < drumCount; d++) {
      const ang = rng() * Math.PI * 2;
      const dist = lerp(0.2, 0.85, rng());
      const dx = Math.cos(ang) * radiusX * dist;
      const dz = Math.sin(ang) * radiusZ * dist;
      const tipped = rng() < 0.72;

      const drum = new THREE.Group();
      drum.position.set(dx, tipped ? 0.36 : 0.58, dz);
      drum.rotation.set(
        tipped ? Math.PI * 0.46 : (rng() - 0.5) * 0.18,
        rng() * Math.PI * 2,
        (rng() - 0.5) * 0.25
      );

      const body = new THREE.Mesh(this.cylGeo, this.hazmatYellowDrumMat);
      body.scale.set(0.38, 1.12, 0.38);
      body.castShadow = true;
      drum.add(body);

      const blackBand = new THREE.Mesh(this.cylGeo, this.tireRubberMat);
      blackBand.scale.set(0.395, 0.32, 0.395);
      drum.add(blackBand);

      grp.add(drum);
    }

    chunkGroup.add(grp);
    return { x, z, radiusX, radiusZ };
  }

  // ===========================================================================
  // DETAILED HOLLOW DRIVE-THROUGH RUINED BUILDINGS (WITH TREES OUT OF WINDOWS!)
  // ===========================================================================

  private buildDriveThroughRuinedBuilding(
    chunkGroup: THREE.Group,
    chunkIndex: number,
    centerX: number,
    centerZ: number,
    yaw: number,
    buildingSide: number,
    hasMezzanineRamp: boolean,
    rng: () => number,
    anchors?: CanopyAnchor[],
    nextAnchorId?: () => number
  ): DriveThroughRuinBuilding {
    const halfWidth = lerp(6.8, 8.4, rng());
    const halfLength = lerp(15.5, 19.5, rng());
    const wallThickness = 0.95;
    const totalH = lerp(16.5, 24.5, rng());
    const mezzanineHeight = 4.35;
    const hasSideBreach = rng() < 0.75; // Side-wall blast opening for diagonal alley cuts!
    const facadeMat = rng() < 0.5 ? this.blastConcreteMat : this.weatheredBrickMat;

    const bldgGroup = new THREE.Group();
    bldgGroup.position.set(centerX, 0, centerZ);
    bldgGroup.rotation.y = yaw;

    // Ground-floor cracked concrete lobby slab (`y = 0.08m`)
    const lobbySlab = new THREE.Mesh(this.boxGeo, this.buckledSlabMat);
    lobbySlab.scale.set(halfWidth * 2.0, 0.24, halfLength * 2.0);
    lobbySlab.position.set(0, -0.04, 0);
    lobbySlab.receiveShadow = true;
    bldgGroup.add(lobbySlab);

    // Side Walls (`±halfWidth`) with architectural window bays, fire-escapes & optional side blast breach!
    for (const side of [-1, 1]) {
      const wx = side * (halfWidth - wallThickness * 0.5);

      if (hasSideBreach && side === -buildingSide) {
        // Split lower wall into fore & aft piers leaving an `11m`-wide side-alley shortcut breach!
        for (const zPart of [-1, 1]) {
          const pierLen = halfLength * 0.52;
          const pier = new THREE.Mesh(this.boxGeo, facadeMat);
          pier.scale.set(wallThickness, 6.2, pierLen);
          pier.position.set(wx, 3.1, zPart * (halfLength - pierLen * 0.5));
          pier.castShadow = true;
          bldgGroup.add(pier);
        }
      } else {
        const lowerWall = new THREE.Mesh(this.boxGeo, facadeMat);
        lowerWall.scale.set(wallThickness, 6.2, halfLength * 2.0);
        lowerWall.position.set(wx, 3.1, 0);
        lowerWall.castShadow = true;
        lowerWall.receiveShadow = true;
        bldgGroup.add(lowerWall);
      }

      // Upper Multi-Story Windowed Facade (`y = 6.2m..totalH`) with recessed dark windows!
      const upperH = totalH - 6.2;
      const upperWall = new THREE.Mesh(this.boxGeo, facadeMat);
      upperWall.scale.set(wallThickness, upperH, halfLength * 2.0);
      upperWall.position.set(wx, 6.2 + upperH * 0.5, 0);
      upperWall.castShadow = true;
      bldgGroup.add(upperWall);

      const floors = Math.max(2, Math.floor(upperH / 3.6));
      for (let fl = 0; fl < floors; fl++) {
        const wy = 7.8 + fl * 3.5;
        for (let wzIdx = -2; wzIdx <= 2; wzIdx++) {
          const win = new THREE.Mesh(this.boxGeo, this.darkWindowCavityMat);
          win.scale.set(wallThickness + 0.16, 1.85, 2.8);
          win.position.set(wx, wy, wzIdx * (halfLength * 0.34));
          bldgGroup.add(win);
        }
      }

      // Rusted Exterior Iron Fire-Escape Balconies & Diagonal Ladders!
      if (side === -buildingSide) {
        this.attachFireEscapeRig(bldgGroup, wx - buildingSide * 0.85, totalH, -buildingSide);
      }

      // Thick cascading ivy curtains & TREES LITERALLY GROWING OUT OF UPPER WINDOWS!
      for (let iv = -1; iv <= 1; iv++) {
        const ivy = new THREE.Mesh(this.cragFoliageGeo, this.ivyFoliageMat);
        ivy.scale.set(0.95, lerp(3.2, 5.8, rng()), 2.6);
        ivy.position.set(wx + side * 0.45, lerp(5.5, totalH - 3.5, rng()), iv * halfLength * 0.55);
        bldgGroup.add(ivy);
      }

      this.attachBuildingOutgrowthTree(
        bldgGroup,
        wx + side * 0.3,
        lerp(7.5, totalH - 3.0, rng()),
        (rng() - 0.5) * halfLength,
        side,
        rng
      );
    }

    // Blown-Open Entry & Exit Storefront Portals + Torn Shopfront Awning + Exposed Rebar!
    for (const zSign of [-1, 1]) {
      const portalZ = zSign * (halfLength - 0.5);
      const lintelH = totalH - 8.2;
      const lintel = new THREE.Mesh(this.boxGeo, facadeMat);
      lintel.scale.set(halfWidth * 2.0, lintelH, 1.3);
      lintel.position.set(0, 8.2 + lintelH * 0.5, portalZ);
      lintel.castShadow = true;
      bldgGroup.add(lintel);

      // Torn rusted storefront awning frame above portal
      const awning = new THREE.Mesh(this.boxGeo, this.burntBusMat);
      awning.scale.set(halfWidth * 1.45, 0.25, 1.85);
      awning.position.set(0, 5.8, portalZ + zSign * 1.1);
      awning.rotation.x = zSign * 0.32;
      awning.rotation.z = (rng() - 0.5) * 0.14;
      bldgGroup.add(awning);

      for (let rb = -3; rb <= 3; rb++) {
        const rebar = new THREE.Mesh(this.cylGeo, this.rustedRebarMat);
        rebar.scale.set(0.06, 1.5, 0.06);
        rebar.position.set(rb * 1.7, 7.65, portalZ);
        rebar.rotation.z = (rb % 2 === 0 ? 1 : -1) * 0.24;
        bldgGroup.add(rebar);
      }
    }

    // Rooftop Trestle Water-Tower or Tilted HVAC Chiller + Rooftop Trees!
    if (rng() < 0.65) {
      this.attachRooftopWaterTower(
        bldgGroup,
        (rng() - 0.5) * halfWidth * 0.7,
        totalH,
        (rng() - 0.5) * halfLength * 0.6,
        rng
      );
    }
    this.attachBuildingOutgrowthTree(
      bldgGroup,
      (rng() - 0.5) * halfWidth * 0.8,
      totalH - 0.4,
      (rng() - 0.5) * halfLength * 0.6,
      0,
      rng
    );

    // Optional Collapsed 2nd-Floor Stairwell Ramp (`0 -> +4.35m`) & Upper Window Jump Deck!
    if (hasMezzanineRamp) {
      const rampW = halfWidth * 0.88;
      const rampX = buildingSide * (halfWidth * 0.44);
      const rampLen = halfLength * 0.92;
      const rampPitch = Math.atan2(mezzanineHeight, rampLen);
      const rampSlab = new THREE.Mesh(this.boxGeo, this.blastConcreteMat);
      rampSlab.scale.set(rampW, 0.55, Math.hypot(rampLen, mezzanineHeight));
      rampSlab.position.set(rampX, mezzanineHeight * 0.5, halfLength * 0.42);
      rampSlab.rotation.x = rampPitch;
      rampSlab.castShadow = true;
      rampSlab.receiveShadow = true;
      bldgGroup.add(rampSlab);

      const upperDeckLen = halfLength * 0.95;
      const upperDeck = new THREE.Mesh(this.boxGeo, this.blastConcreteMat);
      upperDeck.scale.set(rampW, 0.6, upperDeckLen);
      upperDeck.position.set(rampX, mezzanineHeight - 0.25, -halfLength * 0.48);
      upperDeck.castShadow = true;
      upperDeck.receiveShadow = true;
      bldgGroup.add(upperDeck);
    }

    // Real Hanging Vine Curtain inside the ruined building entrance!
    if (anchors && nextAnchorId && rng() < 0.75) {
      anchors.push({
        id: nextAnchorId(),
        chunkIndex,
        position: new THREE.Vector3(centerX, 8.1, centerZ),
        branchTangent: new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)),
        trailCenterBelow: new THREE.Vector3(centerX, 0.1, centerZ),
        trailHalfWidth: halfWidth,
        preferredArchetype: 'CURTAIN',
      });
    }

    chunkGroup.add(bldgGroup);

    return {
      centerX,
      centerZ,
      yaw,
      cosYaw: Math.cos(yaw),
      sinYaw: Math.sin(yaw),
      buildingSide,
      halfWidth,
      halfLength,
      wallThickness,
      hasSideBreach,
      hasMezzanineRamp,
      mezzanineHeight,
    };
  }

  /**
   * Builds a gnarled, lush tree literally bursting diagonally out of an upper building window or rooftop!
   */
  private attachBuildingOutgrowthTree(
    parentGroup: THREE.Group,
    localX: number,
    localY: number,
    localZ: number,
    outwardSide: number,
    rng: () => number
  ): void {
    const treeGrp = new THREE.Group();
    treeGrp.position.set(localX, localY, localZ);
    if (outwardSide !== 0) {
      // Lean dramatically outward from the shattered building window before curving skyward!
      treeGrp.rotation.z = -outwardSide * lerp(0.58, 0.95, rng());
      treeGrp.rotation.y = (rng() - 0.5) * 0.55;
    }

    const trunkLen = lerp(4.8, 8.2, rng());
    const trunk = new THREE.Mesh(this.cylGeo, this.barkMat);
    trunk.scale.set(0.42, trunkLen, 0.42);
    trunk.position.set(0, trunkLen * 0.46, 0);
    trunk.castShadow = true;
    treeGrp.add(trunk);

    // Gripping root tendrils anchored onto the broken window sill / masonry!
    for (let r = -1; r <= 1; r++) {
      const root = new THREE.Mesh(this.cylGeo, this.barkMat);
      root.scale.set(0.16, 2.2, 0.16);
      root.position.set(0, 0.3, r * 0.45);
      root.rotation.x = r * 0.5;
      root.rotation.z = outwardSide * 0.45;
      treeGrp.add(root);
    }

    // Multi-lobe leafy canopy crowning the window-erupting tree!
    for (let c = 0; c < 3; c++) {
      const crown = new THREE.Mesh(
        this.cragFoliageGeo,
        c === 0 ? this.overgrownGrassMat : this.ivyFoliageMat
      );
      const rad = lerp(2.1, 3.4, rng());
      crown.scale.set(rad, rad * 0.76, rad);
      crown.position.set((c - 1) * 1.15, trunkLen + (c === 1 ? 0.9 : 0.15), (rng() - 0.5) * 1.1);
      crown.castShadow = true;
      treeGrp.add(crown);
    }

    parentGroup.add(treeGrp);
  }

  private attachFireEscapeRig(
    parentGroup: THREE.Group,
    x: number,
    totalH: number,
    outDir: number
  ): void {
    const levels = Math.min(4, Math.max(2, Math.floor((totalH - 5.0) / 3.8)));
    for (let l = 0; l < levels; l++) {
      const ly = 5.2 + l * 3.6;
      const landing = new THREE.Mesh(this.boxGeo, this.rustedRebarMat);
      landing.scale.set(1.55, 0.14, 4.6);
      landing.position.set(x, ly, (l % 2 === 0 ? -1 : 1) * 2.2);
      parentGroup.add(landing);

      const rail = new THREE.Mesh(this.boxGeo, this.rustedRebarMat);
      rail.scale.set(0.1, 0.9, 4.6);
      rail.position.set(x + outDir * 0.72, ly + 0.45, landing.position.z);
      parentGroup.add(rail);

      if (l < levels - 1) {
        const stair = new THREE.Mesh(this.boxGeo, this.rustedRebarMat);
        stair.scale.set(0.65, 0.12, 4.8);
        stair.position.set(x + outDir * 0.2, ly + 1.8, 0);
        stair.rotation.x = (l % 2 === 0 ? -1 : 1) * 0.68;
        parentGroup.add(stair);
      }
    }
  }

  private attachRooftopWaterTower(
    parentGroup: THREE.Group,
    x: number,
    roofY: number,
    z: number,
    rng: () => number
  ): void {
    const wt = new THREE.Group();
    wt.position.set(x, roofY, z);
    wt.rotation.z = (rng() - 0.5) * 0.22; // Post-blast tilt!

    for (const lx of [-1.1, 1.1]) {
      for (const lz of [-1.1, 1.1]) {
        const leg = new THREE.Mesh(this.cylGeo, this.rustedRebarMat);
        leg.scale.set(0.12, 3.4, 0.12);
        leg.position.set(lx, 1.65, lz);
        wt.add(leg);
      }
    }

    const barrel = new THREE.Mesh(this.cylGeo, this.barkMat);
    barrel.scale.set(1.85, 3.1, 1.85);
    barrel.position.set(0, 4.65, 0);
    barrel.castShadow = true;
    wt.add(barrel);

    const roofCone = new THREE.Mesh(this.coneGeo, this.rustedCarHulkMat);
    roofCone.scale.set(2.05, 1.25, 2.05);
    roofCone.position.set(0, 6.8, 0);
    wt.add(roofCone);

    parentGroup.add(wt);
  }

  // ===========================================================================
  // PERIMETER SKYLINE BUILDINGS, COOLING TOWER SILHOUETTES & HANGING VINES
  // ===========================================================================

  private buildDetailedPerimeterRuins(
    chunkGroup: THREE.Group,
    chunkIndex: number,
    zStart: number,
    chunkLength: number,
    sampleCourseX: (z: number) => number,
    rng: () => number,
    usedZones: Array<{ x: number; z: number; r: number }>,
    anchors?: CanopyAnchor[],
    nextAnchorId?: () => number
  ): void {
    const slots = 5;
    const slotLen = chunkLength / slots;

    for (let s = 0; s < slots; s++) {
      const zSlot = zStart - (s + 0.5) * slotLen + (rng() - 0.5) * 6.0;
      const cx = sampleCourseX(zSlot);
      const roadYaw = Math.atan2(-(sampleCourseX(zSlot - 4.0) - cx), 4.0);

      for (const side of [-1, 1]) {
        const dist = lerp(35.0, 52.0, rng());
        const bx = cx + Math.cos(roadYaw) * (side * dist);
        const bz = zSlot - Math.sin(roadYaw) * (side * dist);
        if (usedZones.some((uz) => Math.hypot(uz.x - bx, uz.z - bz) < uz.r + 9.0)) continue;

        const w = lerp(9.5, 15.5, rng());
        const l = lerp(12.0, 19.0, rng());
        const h = lerp(14.0, 34.0, rng());
        const mat = rng() < 0.55 ? this.blastConcreteMat : this.weatheredBrickMat;

        const tower = new THREE.Group();
        tower.position.set(bx, 0, bz);
        tower.rotation.y = roadYaw + (rng() - 0.5) * 0.25;

        const shell = new THREE.Mesh(this.boxGeo, mat);
        shell.scale.set(w, h, l);
        shell.position.set(0, h * 0.5 - 0.5, 0);
        shell.castShadow = true;
        shell.receiveShadow = true;
        tower.add(shell);

        // Recessed window rows facing the wasteland!
        const faceX = -side * (w * 0.5 + 0.05);
        const winRows = Math.min(6, Math.floor(h / 4.2));
        for (let r = 1; r < winRows; r++) {
          const winBand = new THREE.Mesh(this.boxGeo, this.darkWindowCavityMat);
          winBand.scale.set(0.18, 1.75, l * 0.78);
          winBand.position.set(faceX, r * 4.0, 0);
          tower.add(winBand);
        }

        // Exterior fire-escape + tree bursting out of an upper story window!
        if (rng() < 0.7) {
          this.attachFireEscapeRig(tower, faceX - side * 0.75, Math.min(h, 20.0), -side);
        }
        this.attachBuildingOutgrowthTree(
          tower,
          faceX,
          lerp(6.5, h - 3.5, rng()),
          (rng() - 0.5) * l * 0.55,
          -side,
          rng
        );

        // Cascading ivy & optional water tower
        const ivyPatch = new THREE.Mesh(this.cragFoliageGeo, this.ivyFoliageMat);
        ivyPatch.scale.set(1.4, h * 0.34, l * 0.42);
        ivyPatch.position.set(faceX - side * 0.35, h * 0.48, (rng() - 0.5) * 3.0);
        tower.add(ivyPatch);

        if (rng() < 0.4) {
          this.attachRooftopWaterTower(tower, 0, h - 0.5, 0, rng);
        }

        chunkGroup.add(tower);

        if (anchors && nextAnchorId && chunkIndex >= 0 && rng() < 0.28) {
          const vineX = bx - Math.cos(roadYaw) * (side * (w * 0.5 + 2.0));
          anchors.push({
            id: nextAnchorId(),
            chunkIndex,
            position: new THREE.Vector3(vineX, Math.min(h - 2.0, 15.0), bz),
            branchTangent: new THREE.Vector3(Math.sin(roadYaw), 0, Math.cos(roadYaw)),
            trailCenterBelow: new THREE.Vector3(vineX, 0, bz),
            trailHalfWidth: 16.0,
            preferredArchetype: 'STRIKER',
          });
        }
      }
    }

    // Distant Cracked Nuclear Cooling-Tower Hyperboloid Silhouette on skyline (`every 2nd chunk`)!
    if (chunkIndex >= 0 && chunkIndex % 2 === 1) {
      const side = rng() < 0.5 ? -1 : 1;
      const zTower = zStart - chunkLength * 0.5;
      const cx = sampleCourseX(zTower);
      const coolGrp = new THREE.Group();
      coolGrp.position.set(cx + side * 78.0, 0, zTower);

      const lowerShell = new THREE.Mesh(this.cylGeo, this.blastConcreteMat);
      lowerShell.scale.set(14.5, 24.0, 14.5);
      lowerShell.position.set(0, 12.0, 0);
      coolGrp.add(lowerShell);

      const upperRim = new THREE.Mesh(this.cylGeo, this.blastConcreteMat);
      upperRim.scale.set(11.8, 16.0, 11.8);
      upperRim.position.set(0.8, 30.0, 0);
      upperRim.rotation.z = 0.06 * side;
      coolGrp.add(upperRim);

      chunkGroup.add(coolGrp);
    }
  }

  // ===========================================================================
  // OVERGROWN ROAD/ALLEY TREES, VINES & BLOCKED STREET BARRICADES
  // ===========================================================================

  private buildOvergrownWastelandTree(
    chunkGroup: THREE.Group,
    chunkIndex: number,
    x: number,
    z: number,
    rng: () => number,
    obstacles: WorldObstacle[],
    nextObstacleId: () => number,
    anchors?: CanopyAnchor[],
    rootAnchors?: RootAnchor[],
    nextAnchorId?: () => number,
    nextRootId?: () => number
  ): void {
    const treeGroup = new THREE.Group();
    treeGroup.position.set(x, 0, z);

    // Buckled asphalt mound heaved up by tree roots!
    for (let s = 0; s < 3; s++) {
      const a = (s / 3) * Math.PI * 2 + rng() * 0.5;
      const slab = new THREE.Mesh(this.boxGeo, this.crackedTarMat);
      slab.scale.set(2.1, 0.22, 1.65);
      slab.position.set(Math.cos(a) * 1.25, 0.22, Math.sin(a) * 1.25);
      slab.rotation.set(Math.sin(a) * 0.34, a, -Math.cos(a) * 0.34);
      treeGroup.add(slab);
    }

    const trunkH = lerp(8.0, 13.5, rng());
    const trunkR = lerp(0.58, 0.92, rng());
    const trunk = new THREE.Mesh(this.cylGeo, this.barkMat);
    trunk.scale.set(trunkR, trunkH, trunkR);
    trunk.position.set(0, trunkH * 0.48, 0);
    trunk.rotation.set((rng() - 0.5) * 0.15, 0, (rng() - 0.5) * 0.18);
    trunk.castShadow = true;
    treeGroup.add(trunk);

    // Spreading limbs & multi-cluster overgrown canopy
    for (let c = 0; c < 4; c++) {
      const crown = new THREE.Mesh(
        this.cragFoliageGeo,
        c % 2 === 0 ? this.ivyFoliageMat : this.overgrownGrassMat
      );
      const rCrown = lerp(2.8, 4.4, rng());
      crown.scale.set(rCrown, rCrown * 0.76, rCrown);
      crown.position.set(
        (c - 1.5) * 1.35,
        trunkH + (c === 1 || c === 2 ? 1.2 : 0.15),
        (rng() - 0.5) * 1.6
      );
      crown.castShadow = true;
      treeGroup.add(crown);
    }

    chunkGroup.add(treeGroup);

    obstacles.push({
      id: nextObstacleId(),
      chunkIndex,
      kind: 'buttress_tree',
      position: new THREE.Vector3(x, 0, z),
      radius: trunkR + 0.32,
      height: trunkH + 2.5,
      canShearVine: true,
    });

    if (anchors && nextAnchorId && rng() < 0.45) {
      anchors.push({
        id: nextAnchorId(),
        chunkIndex,
        position: new THREE.Vector3(x, trunkH + 0.6, z),
        branchTangent: new THREE.Vector3(1, 0, 0),
        trailCenterBelow: new THREE.Vector3(x, 0, z),
        trailHalfWidth: 18.0,
        preferredArchetype: 'CURTAIN',
      });
    }
    if (rootAnchors && nextRootId && rng() < 0.4) {
      rootAnchors.push({
        id: nextRootId(),
        chunkIndex,
        position: new THREE.Vector3(x + 1.1, 0.18, z),
        reachTargetPos: new THREE.Vector3(x + (rng() < 0.5 ? -5.5 : 5.5), 0.5, z - 4.0),
      });
    }
  }

  private buildBlockedStreetBarricade(
    chunkGroup: THREE.Group,
    centerX: number,
    centerZ: number,
    yaw: number,
    rng: () => number
  ): StreetBarricadeBlock {
    const halfWidth = lerp(5.4, 7.2, rng());
    const halfLength = lerp(3.4, 4.8, rng());
    const height = 3.6;

    const grp = new THREE.Group();
    grp.position.set(centerX, 0, centerZ);
    grp.rotation.y = yaw;

    // Stacked concrete quarantine Jersey walls, blast slabs & tangled rebar!
    for (let i = 0; i < 6; i++) {
      const slab = new THREE.Mesh(this.rubbleChunkGeo, this.blastConcreteMat);
      slab.scale.set(lerp(2.2, 3.8, rng()), lerp(1.1, 2.2, rng()), lerp(1.8, 3.1, rng()));
      slab.position.set(
        (i - 2.5) * (halfWidth * 0.34),
        0.95 + (i % 2) * 0.65,
        (rng() - 0.5) * 2.2
      );
      slab.rotation.set(rng() * 0.5, rng() * Math.PI, rng() * 0.4);
      slab.castShadow = true;
      grp.add(slab);
    }

    // Jackknifed burnt transit bus wedged across the barricade!
    const busBody = new THREE.Mesh(this.boxGeo, this.burntBusMat);
    busBody.scale.set(halfWidth * 1.55, 2.75, 2.75);
    busBusWindows(this.boxGeo, this.darkWindowCavityMat, grp, halfWidth * 1.55);
    busBody.position.set(0, 1.55, -0.4);
    busBody.rotation.set(0.09, 0.16, -0.14);
    busBody.castShadow = true;
    grp.add(busBody);

    const moss = new THREE.Mesh(this.cragFoliageGeo, this.overgrownGrassMat);
    moss.scale.set(halfWidth * 0.72, 1.25, 2.3);
    moss.position.set(0, 2.75, 0);
    grp.add(moss);

    chunkGroup.add(grp);

    return {
      centerX,
      centerZ,
      yaw,
      cosYaw: Math.cos(yaw),
      sinYaw: Math.sin(yaw),
      halfWidth,
      halfLength,
      height,
    };
  }

  // ===========================================================================
  // DETAILED RUSTED, OVERTURNED & SCATTERED VEHICLES
  // ===========================================================================

  private buildDetailedScatteredWreckVehicle(
    chunkGroup: THREE.Group,
    x: number,
    z: number,
    yaw: number,
    isUpsideDown: boolean,
    archetype: 'SEDAN' | 'PICKUP' | 'TRANSIT_BUS' | 'HAZMAT_TRUCK',
    rng: () => number
  ): ScatteredWreckVehicle {
    const isBus = archetype === 'TRANSIT_BUS';
    const isHazmat = archetype === 'HAZMAT_TRUCK';
    const isPickup = archetype === 'PICKUP';

    const halfW = isBus || isHazmat ? 1.38 : 1.08;
    const halfL = isBus ? 5.2 : isHazmat ? 3.9 : isPickup ? 2.65 : 2.35;
    const bodyMat = isBus
      ? this.burntBusMat
      : isHazmat
      ? this.hazmatYellowDrumMat
      : rng() < 0.55
      ? this.rustedCarHulkMat
      : this.oxidizedTealCarMat;

    const carGrp = new THREE.Group();
    carGrp.position.set(x, isUpsideDown ? 1.32 : 0.46, z);
    carGrp.rotation.y = yaw;
    if (isUpsideDown) {
      carGrp.rotation.z = Math.PI + (rng() - 0.5) * 0.28;
      carGrp.rotation.x = (rng() - 0.5) * 0.22;
    } else {
      carGrp.rotation.z = (rng() - 0.5) * 0.24;
      carGrp.rotation.x = (rng() - 0.5) * 0.22;
    }

    // Lower rusted chassis body + front/rear bumpers!
    const chassis = new THREE.Mesh(this.boxGeo, bodyMat);
    chassis.scale.set(halfW * 2.0, isBus ? 1.65 : 0.78, halfL * 2.0);
    chassis.position.set(0, isBus ? 0.65 : 0.24, 0);
    chassis.castShadow = true;
    chassis.receiveShadow = true;
    carGrp.add(chassis);

    for (const bSign of [-1, 1]) {
      const bumper = new THREE.Mesh(this.boxGeo, this.rustedRebarMat);
      bumper.scale.set(halfW * 2.06, 0.24, 0.26);
      bumper.position.set(0, 0.02, bSign * (halfL + 0.08));
      carGrp.add(bumper);
    }

    if (isBus) {
      // Hollowed window strip along the rusted transit bus
      const winCut = new THREE.Mesh(this.boxGeo, this.darkWindowCavityMat);
      winCut.scale.set(halfW * 2.05, 0.78, halfL * 1.78);
      winCut.position.set(0, 1.15, 0);
      carGrp.add(winCut);
    } else if (isHazmat) {
      // Forward truck cab + rear cylindrical nuclear-waste tank / drum bed!
      const cab = new THREE.Mesh(this.boxGeo, this.rustedCarHulkMat);
      cab.scale.set(halfW * 1.9, 1.15, 2.1);
      cab.position.set(0, 1.05, -halfL + 1.25);
      carGrp.add(cab);

      const cabWin = new THREE.Mesh(this.boxGeo, this.darkWindowCavityMat);
      cabWin.scale.set(halfW * 1.96, 0.52, 1.35);
      cabWin.position.set(0, 1.18, -halfL + 1.15);
      carGrp.add(cabWin);

      const tank = new THREE.Mesh(this.cylGeo, this.hazmatYellowDrumMat);
      tank.scale.set(1.08, 4.4, 1.08);
      tank.rotation.x = Math.PI * 0.5;
      tank.position.set(0, 1.25, 0.95);
      tank.castShadow = true;
      carGrp.add(tank);
    } else {
      // Sedan or Pickup greenhouse cabin + dark shattered windshield cavity + popped hood!
      const cabLen = isPickup ? halfL * 0.78 : halfL * 1.08;
      const cabZ = isPickup ? -0.45 : -0.15;
      const cabin = new THREE.Mesh(this.boxGeo, bodyMat);
      cabin.scale.set(halfW * 1.72, 0.68, cabLen);
      cabin.position.set(0, 0.88, cabZ);
      cabin.castShadow = true;
      carGrp.add(cabin);

      const glassBand = new THREE.Mesh(this.boxGeo, this.darkWindowCavityMat);
      glassBand.scale.set(halfW * 1.78, 0.44, cabLen * 0.84);
      glassBand.position.set(0, 0.88, cabZ);
      carGrp.add(glassBand);

      if (rng() < 0.55) {
        const poppedHood = new THREE.Mesh(this.boxGeo, bodyMat);
        poppedHood.scale.set(halfW * 1.82, 0.1, 1.35);
        poppedHood.position.set(0, 0.82, -halfL + 0.8);
        poppedHood.rotation.x = 0.38;
        carGrp.add(poppedHood);
      }
    }

    // Axles & 4 Rubber Tires (prominently jutting skyward when overturned upside-down!)
    for (const sz of [-halfL * 0.65, halfL * 0.65]) {
      const axle = new THREE.Mesh(this.cylGeo, this.rustedRebarMat);
      axle.scale.set(0.09, halfW * 2.05, 0.09);
      axle.rotation.z = Math.PI * 0.5;
      axle.position.set(0, -0.14, sz);
      carGrp.add(axle);

      for (const sx of [-1, 1]) {
        const wheel = new THREE.Mesh(this.cylGeo, this.tireRubberMat);
        wheel.scale.set(0.42, 0.3, 0.42);
        wheel.rotation.z = Math.PI * 0.5 + (rng() - 0.5) * 0.18;
        wheel.position.set(sx * (halfW + 0.06), -0.14, sz);
        carGrp.add(wheel);
      }
    }

    // Creeping moss & vines reclaiming the rusted vehicle hulk!
    if (rng() < 0.72) {
      const carMoss = new THREE.Mesh(this.cragFoliageGeo, this.ivyFoliageMat);
      carMoss.scale.set(halfW * 0.9, 0.48, halfL * 0.65);
      carMoss.position.set(0, isUpsideDown ? -0.35 : 0.95, 0.2);
      carGrp.add(carMoss);
    }

    chunkGroup.add(carGrp);

    return {
      x,
      y: 0,
      z,
      yaw,
      cosYaw: Math.cos(yaw),
      sinYaw: Math.sin(yaw),
      halfW: halfW + 0.18,
      halfL: halfL + 0.18,
      height: isBus ? 2.6 : 1.75,
      isUpsideDown,
    };
  }

  // ===========================================================================
  // FRAGILE MULTI-STORY CRUMBLING BUILDINGS (LIVE COLLAPSE ONTO STREET!)
  // ===========================================================================

  private createFragileCrumblingBuilding(
    chunkGroup: THREE.Group,
    id: number,
    pivotX: number,
    pivotZ: number,
    roadYaw: number,
    fallSideSign: number,
    rng: () => number
  ): CrumblingBuildingInstance {
    const wallHeight = lerp(14.5, 18.5, rng());
    const halfLengthZ = lerp(6.5, 8.8, rng());
    const mat = rng() < 0.5 ? this.blastConcreteMat : this.weatheredBrickMat;

    const pivotGroup = new THREE.Group();
    pivotGroup.position.set(pivotX, 0.2, pivotZ);
    pivotGroup.rotation.y = roadYaw;

    const facadeSlab = new THREE.Mesh(this.boxGeo, mat);
    facadeSlab.scale.set(2.3, wallHeight, halfLengthZ * 2.0);
    facadeSlab.position.set(0, wallHeight * 0.5, 0);
    facadeSlab.castShadow = true;
    facadeSlab.receiveShadow = true;
    pivotGroup.add(facadeSlab);

    for (let fl = 0; fl < 4; fl++) {
      const wy = 2.6 + fl * 3.3;
      for (let wi = -2; wi <= 2; wi++) {
        const wHole = new THREE.Mesh(this.boxGeo, this.darkWindowCavityMat);
        wHole.scale.set(2.48, 1.65, 1.9);
        wHole.position.set(0, wy, wi * 2.5);
        pivotGroup.add(wHole);
      }
    }

    for (let r = -3; r <= 3; r++) {
      const rebar = new THREE.Mesh(this.cylGeo, this.rustedRebarMat);
      rebar.scale.set(0.08, 2.2, 0.08);
      rebar.position.set(0, wallHeight + 0.85, r * 1.9);
      rebar.rotation.z = (r % 2 === 0 ? 1 : -1) * 0.22;
      pivotGroup.add(rebar);
    }

    // Tree growing out of the fragile crumbling facade too!
    this.attachBuildingOutgrowthTree(pivotGroup, fallSideSign * 1.1, wallHeight * 0.55, 0, fallSideSign, rng);

    chunkGroup.add(pivotGroup);

    const cosY = Math.cos(roadYaw);
    const sinY = Math.sin(roadYaw);
    const impactDist = wallHeight * 0.55;
    const impactLandX = pivotX + cosY * (fallSideSign * impactDist);
    const impactLandZ = pivotZ - sinY * (fallSideSign * impactDist);

    const rubbleChunksGroup = new THREE.Group();
    rubbleChunksGroup.position.set(impactLandX, 0, impactLandZ);
    rubbleChunksGroup.rotation.y = roadYaw;
    rubbleChunksGroup.visible = false;

    for (let k = 0; k < 7; k++) {
      const chunk = new THREE.Mesh(this.rubbleChunkGeo, mat);
      chunk.scale.set(2.4, 1.2 + (k % 3) * 0.45, 2.4);
      chunk.position.set((k - 3) * 1.45, 0.7, ((k * 3) % 5 - 2) * 2.2);
      chunk.rotation.set(k * 0.6, k * 1.1, 0.3);
      chunk.castShadow = true;
      rubbleChunksGroup.add(chunk);
    }
    chunkGroup.add(rubbleChunksGroup);

    return {
      id,
      pivotX,
      pivotZ,
      roadYaw,
      fallSideSign,
      wallHeight,
      halfLengthZ,
      state: 'INTACT_LEANING',
      stateTimer: rng() * 5.0,
      triggerDelay: lerp(5.8, 10.5, rng()),
      tiltAngle: 0.06,
      shockwaveAge: 99,
      impactLandX,
      impactLandZ,
      pivotGroup,
      rubbleChunksGroup,
    };
  }

  // ===========================================================================
  // LIVE ANIMATION, HEIGHT OVERRIDES & 240Hz COLLISIONS
  // ===========================================================================

  public updateOvergrownCityChunk(
    data: OvergrownRuinsCityChunkData,
    elapsed: number,
    dt: number,
    vehiclePos?: THREE.Vector3
  ): void {
    this.crushCooldown = Math.max(0, this.crushCooldown - dt);
    this.wreckHitCooldown = Math.max(0, this.wreckHitCooldown - dt);
    this.bridgeLaunchCooldown = Math.max(0, this.bridgeLaunchCooldown - dt);
    this.sludgeSplashCooldown = Math.max(0, this.sludgeSplashCooldown - dt);

    if (vehiclePos) {
      if (this.bridgeLaunchCooldown <= 0 && vehiclePos.y > 4.6) {
        for (let i = 0; i < data.brokenBridges.length; i++) {
          const br = data.brokenBridges[i];
          const dx = vehiclePos.x - br.centerX;
          const dz = vehiclePos.z - br.centerZ;
          const lx = dx * br.cosYaw - dz * br.sinYaw;
          const lz = dx * br.sinYaw + dz * br.cosYaw;
          if (
            Math.abs(lx) < br.halfWidth &&
            lz < -br.intactDeckLength + 1.5 &&
            lz > -br.intactDeckLength - 3.5
          ) {
            this.bridgeLaunchCooldown = 2.4;
            this.onOverpassBridgeLaunch?.(vehiclePos.clone());
            break;
          }
        }
      }
      if (this.sludgeSplashCooldown <= 0 && vehiclePos.y < 1.8) {
        for (let i = 0; i < data.wastePools.length; i++) {
          const wp = data.wastePools[i];
          const nx = (vehiclePos.x - wp.x) / wp.radiusX;
          const nz = (vehiclePos.z - wp.z) / wp.radiusZ;
          if (nx * nx + nz * nz < 0.72) {
            this.sludgeSplashCooldown = 3.2;
            this.onRadioactiveSludgeSplash?.(vehiclePos.clone());
            break;
          }
        }
      }
    }

    for (let i = 0; i < data.crumblingBuildings.length; i++) {
      const cb = data.crumblingBuildings[i];
      cb.stateTimer += dt;
      if (cb.shockwaveAge < 2.0) cb.shockwaveAge += dt;

      const distToCar = vehiclePos
        ? Math.hypot(vehiclePos.x - cb.pivotX, vehiclePos.z - cb.pivotZ)
        : 999;
      const carApproaching =
        vehiclePos !== undefined &&
        vehiclePos.z - cb.pivotZ < 58.0 &&
        vehiclePos.z - cb.pivotZ > -14.0 &&
        distToCar < 68.0;

      if (cb.state === 'INTACT_LEANING') {
        cb.tiltAngle = 0.06 + Math.sin(elapsed * 2.2 + cb.id) * 0.012;
        if (carApproaching || cb.stateTimer > cb.triggerDelay) {
          cb.state = 'GROANING_CRACK';
          cb.stateTimer = 0;
          this.onBuildingStartCrumble?.(new THREE.Vector3(cb.pivotX, 8.0, cb.pivotZ));
        }
      } else if (cb.state === 'GROANING_CRACK') {
        cb.tiltAngle = 0.12 + Math.sin(elapsed * 42.0) * 0.035;
        if (cb.stateTimer >= 1.15) {
          cb.state = 'CRUMBLING_FALL';
          cb.stateTimer = 0;
        }
      } else if (cb.state === 'CRUMBLING_FALL') {
        const u = clamp(cb.stateTimer / 0.72, 0, 1);
        cb.tiltAngle = lerp(0.12, 1.48, u * u);
        if (u >= 1.0) {
          cb.state = 'RUBBLE_FALLEN';
          cb.stateTimer = 0;
          cb.shockwaveAge = 0.0;
          cb.rubbleChunksGroup.visible = true;
          this.onBuildingSlamRoad?.(new THREE.Vector3(cb.impactLandX, 1.2, cb.impactLandZ));
        }
      } else if (cb.state === 'RUBBLE_FALLEN') {
        cb.tiltAngle = 1.48;
        if (cb.stateTimer > 6.5 && distToCar > 36.0) {
          cb.state = 'INTACT_LEANING';
          cb.stateTimer = 0;
          cb.tiltAngle = 0.06;
          cb.rubbleChunksGroup.visible = false;
        }
      }

      cb.pivotGroup.rotation.z = -cb.fallSideSign * cb.tiltAngle;
    }
  }

  public sampleHeightInChunk(
    data: OvergrownRuinsCityChunkData,
    x: number,
    z: number,
    referenceY?: number
  ): { height: number | null; radioactiveDepth: number } {
    const refY = referenceY ?? 100.0;
    let bestH: number | null = null;
    let radioactiveDepth = 0;

    // 1. Radioactive Nuclear Waste Pools (`shallow toxic sludge depression`)
    for (let i = 0; i < data.wastePools.length; i++) {
      const wp = data.wastePools[i];
      const nx = (x - wp.x) / wp.radiusX;
      const nz = (z - wp.z) / wp.radiusZ;
      const rSq = nx * nx + nz * nz;
      if (rSq < 1.0) {
        radioactiveDepth = Math.max(radioactiveDepth, (1.0 - rSq) * 0.22);
      }
    }

    // 2. Broken Elevated Highway Overpass Bridges (`collapsed ramp 0 -> +5.4m` + `+5.4m` intact span!)
    for (let i = 0; i < data.brokenBridges.length; i++) {
      const br = data.brokenBridges[i];
      const dx = x - br.centerX;
      const dz = z - br.centerZ;
      const lx = dx * br.cosYaw - dz * br.sinYaw;
      const lz = dx * br.sinYaw + dz * br.cosYaw;

      if (Math.abs(lx) <= br.halfWidth - 0.35) {
        const rampStartZ = br.intactDeckLength * 0.5 + br.rampLength * 0.5;
        const jointZ = br.intactDeckLength * 0.5 - br.rampLength * 0.5; // +1.0m
        const shearedEndZ = -br.rampLength * 0.5 + 1.0 - br.intactDeckLength * 0.5;

        if (lz <= rampStartZ && lz >= jointZ) {
          const u = clamp((rampStartZ - lz) / br.rampLength, 0, 1);
          const rampH = u * br.deckHeight;
          if (rampH < 1.65 || refY >= rampH - 1.5) {
            bestH = bestH === null ? rampH : Math.max(bestH, rampH);
          }
        } else if (lz < jointZ && lz >= shearedEndZ) {
          // Elevated `+5.4m` overpass deck — cars underneath (`refY < 3.6m`) stay on the street below!
          if (refY >= br.deckHeight - 1.6) {
            bestH = bestH === null ? br.deckHeight : Math.max(bestH, br.deckHeight);
          }
        }
      }
    }

    // 3. Hollow Drive-Through Ruined Buildings (`0.08m` lobby floor + `+4.35m` 2nd-floor ramp & mezzanine!)
    for (let i = 0; i < data.driveThroughBuildings.length; i++) {
      const b = data.driveThroughBuildings[i];
      const dx = x - b.centerX;
      const dz = z - b.centerZ;
      const lx = dx * b.cosYaw - dz * b.sinYaw;
      const lz = dx * b.sinYaw + dz * b.cosYaw;

      if (Math.abs(lx) <= b.halfWidth - 0.5 && Math.abs(lz) <= b.halfLength + 0.5) {
        let h = 0.08;
        const onOuterHalf = lx * b.buildingSide >= 0.0;
        if (b.hasMezzanineRamp && onOuterHalf) {
          if (lz > 0) {
            const rampU = clamp((b.halfLength * 0.9 - lz) / (b.halfLength * 0.9), 0, 1);
            const rampH = rampU * b.mezzanineHeight;
            if (refY >= rampH - 1.4 || rampH < 1.5) {
              h = Math.max(h, rampH);
            }
          } else if (refY >= b.mezzanineHeight - 1.5) {
            h = b.mezzanineHeight;
          }
        }
        bestH = bestH === null ? h : Math.max(bestH, h);
      }
    }

    // 4. Fallen Crumbling Building Rubble Ramp across the road!
    for (let i = 0; i < data.crumblingBuildings.length; i++) {
      const cb = data.crumblingBuildings[i];
      if (cb.state === 'RUBBLE_FALLEN') {
        const cosY = Math.cos(cb.roadYaw);
        const sinY = Math.sin(cb.roadYaw);
        const dx = x - cb.pivotX;
        const dz = z - cb.pivotZ;
        const lx = (dx * cosY - dz * sinY) * cb.fallSideSign;
        const lz = dx * sinY + dz * cosY;

        if (lx >= 0 && lx <= cb.wallHeight && Math.abs(lz) <= cb.halfLengthZ) {
          const edgeFade = smoothstep(cb.halfLengthZ, cb.halfLengthZ - 2.2, Math.abs(lz));
          const profile = Math.sin(clamp(lx / cb.wallHeight, 0, 1) * Math.PI);
          const rubbleY = (0.55 + profile * 1.55) * edgeFade;
          bestH = bestH === null ? rubbleY : Math.max(bestH, rubbleY);
        }
      }
    }

    return { height: bestH, radioactiveDepth };
  }

  public sampleCrumbleShockwaveInChunk(
    data: OvergrownRuinsCityChunkData,
    carPos: THREE.Vector3,
    outForce: THREE.Vector3
  ): boolean {
    for (let i = 0; i < data.crumblingBuildings.length; i++) {
      const cb = data.crumblingBuildings[i];
      if (cb.shockwaveAge >= 0 && cb.shockwaveAge < 0.65) {
        const dx = carPos.x - cb.impactLandX;
        const dz = carPos.z - cb.impactLandZ;
        const dist = Math.hypot(dx, dz);
        if (dist < 16.0) {
          const atten = (1.0 - dist / 16.0) * (1.0 - cb.shockwaveAge / 0.65);
          const invD = dist > 0.25 ? 1.0 / dist : 0;
          outForce.addScaledVector(
            this._tmpVec.set(dx * invD, 0.4, dz * invD),
            26000.0 * atten
          );
          return true;
        }
      }
    }
    return false;
  }

  public resolveCollisionsInChunk(
    data: OvergrownRuinsCityChunkData,
    pos: THREE.Vector3,
    vel: THREE.Vector3,
    carRadius = 1.95
  ): void {
    // 1. Blocked Street Concrete & Burnt-Bus Barricades
    for (let i = 0; i < data.streetBarricades.length; i++) {
      const bar = data.streetBarricades[i];
      if (pos.y > bar.height + 0.6) continue;
      this.pushOutOrientedBox(
        pos,
        vel,
        bar.centerX,
        bar.centerZ,
        bar.cosYaw,
        bar.sinYaw,
        bar.halfWidth + carRadius * 0.75,
        bar.halfLength + carRadius * 0.75,
        0.35
      );
    }

    // 2. Hollow Drive-Through Ruined Building Side Walls (respecting side blast breaches!)
    for (let i = 0; i < data.driveThroughBuildings.length; i++) {
      const b = data.driveThroughBuildings[i];
      const dx = pos.x - b.centerX;
      const dz = pos.z - b.centerZ;
      const lz = dx * b.sinYaw + dz * b.cosYaw;
      if (Math.abs(lz) > b.halfLength + 1.5) continue;

      for (const side of [-1, 1]) {
        // Allow driving straight through the side-alley breach opening (`|lz| < halfLength * 0.44`)!
        if (b.hasSideBreach && side === -b.buildingSide && Math.abs(lz) < b.halfLength * 0.44) {
          continue;
        }
        const wallLocalX = side * (b.halfWidth - b.wallThickness * 0.5);
        const wx = b.centerX + b.cosYaw * wallLocalX;
        const wz = b.centerZ - b.sinYaw * wallLocalX;
        this.pushOutOrientedBox(
          pos,
          vel,
          wx,
          wz,
          b.cosYaw,
          b.sinYaw,
          b.wallThickness * 0.5 + carRadius * 0.72,
          b.halfLength,
          0.25
        );
      }
    }

    // 3. Broken Overpass Bridge Concrete T-Piers (underneath) & Side Guardrails (on deck)
    for (let i = 0; i < data.brokenBridges.length; i++) {
      const br = data.brokenBridges[i];
      const dx = pos.x - br.centerX;
      const dz = pos.z - br.centerZ;
      const lx = dx * br.cosYaw - dz * br.sinYaw;
      const lz = dx * br.sinYaw + dz * br.cosYaw;

      if (pos.y < br.deckHeight - 1.1) {
        for (const pierZ of [-3.5, -14.5]) {
          for (const side of [-1, 1]) {
            const dlx = lx - side * (br.halfWidth - 1.1);
            const dlz = lz - pierZ;
            const d = Math.hypot(dlx, dlz);
            const minD = 0.85 + carRadius * 0.8;
            if (d < minD && d > 0.01) {
              const nxL = dlx / d;
              const nzL = dlz / d;
              const wx = nxL * br.cosYaw + nzL * br.sinYaw;
              const wz = -nxL * br.sinYaw + nzL * br.cosYaw;
              pos.x += wx * (minD - d);
              pos.z += wz * (minD - d);
            }
          }
        }
      }
    }

    // 4. Rusted, Overturned & Scattered Vehicles
    for (let i = 0; i < data.wreckVehicles.length; i++) {
      const w = data.wreckVehicles[i];
      if (pos.y > w.height + 0.75) continue;
      const hit = this.pushOutOrientedBox(
        pos,
        vel,
        w.x,
        w.z,
        w.cosYaw,
        w.sinYaw,
        w.halfW + carRadius * 0.65,
        w.halfL + carRadius * 0.65,
        0.42
      );
      if (hit && this.wreckHitCooldown <= 0) {
        this.wreckHitCooldown = 0.38;
        this.onWreckedVehicleHit?.(pos.clone());
      }
    }

    // 5. Actively Falling Crumbling Building Slam Hazard
    for (let i = 0; i < data.crumblingBuildings.length; i++) {
      const cb = data.crumblingBuildings[i];
      if (cb.state === 'CRUMBLING_FALL' && cb.tiltAngle > 0.45) {
        const cosY = Math.cos(cb.roadYaw);
        const sinY = Math.sin(cb.roadYaw);
        const dx = pos.x - cb.pivotX;
        const dz = pos.z - cb.pivotZ;
        const lx = (dx * cosY - dz * sinY) * cb.fallSideSign;
        const lz = dx * sinY + dz * cosY;

        const reachX = Math.sin(cb.tiltAngle) * cb.wallHeight;
        if (lx > 0 && lx < reachX + 1.5 && Math.abs(lz) < cb.halfLengthZ + 1.2 && pos.y < 5.5) {
          const pushSign = lx > reachX * 0.5 ? cb.fallSideSign : -cb.fallSideSign;
          const worldPushX = cosY * pushSign;
          const worldPushZ = -sinY * pushSign;
          pos.x += worldPushX * 1.4;
          pos.z += worldPushZ * 1.4;
          vel.x += worldPushX * 12.0;
          vel.y = Math.max(vel.y, 6.2);

          if (this.crushCooldown <= 0) {
            this.crushCooldown = 0.75;
            this.onVehicleCrushedByRubble?.(pos.clone());
          }
        }
      }
    }
  }

  private pushOutOrientedBox(
    pos: THREE.Vector3,
    vel: THREE.Vector3,
    cx: number,
    cz: number,
    cosYaw: number,
    sinYaw: number,
    extX: number,
    extZ: number,
    restitution: number
  ): boolean {
    const dx = pos.x - cx;
    const dz = pos.z - cz;
    const lx = dx * cosYaw - dz * sinYaw;
    const lz = dx * sinYaw + dz * cosYaw;

    const penX = extX - Math.abs(lx);
    const penZ = extZ - Math.abs(lz);
    if (penX <= 0 || penZ <= 0) return false;

    let nxLocal = 0;
    let nzLocal = 0;
    let pen = 0;
    if (penX < penZ) {
      nxLocal = lx >= 0 ? 1 : -1;
      pen = penX;
    } else {
      nzLocal = lz >= 0 ? 1 : -1;
      pen = penZ;
    }

    const wx = nxLocal * cosYaw + nzLocal * sinYaw;
    const wz = -nxLocal * sinYaw + nzLocal * cosYaw;

    pos.x += wx * pen;
    pos.z += wz * pen;

    const vn = vel.x * wx + vel.z * wz;
    if (vn < 0) {
      vel.x -= (1.0 + restitution) * vn * wx;
      vel.z -= (1.0 + restitution) * vn * wz;
    }
    return true;
  }
}

function busBusWindows(
  boxGeo: THREE.BoxGeometry,
  winMat: THREE.Material,
  grp: THREE.Group,
  busLen: number
): void {
  const winMesh = new THREE.Mesh(boxGeo, winMat);
  winMesh.scale.set(busLen * 0.92, 0.92, 2.86);
  winMesh.position.set(0, 1.85, -0.4);
  winMesh.rotation.set(0.09, 0.16, -0.14);
  grp.add(winMesh);
}
