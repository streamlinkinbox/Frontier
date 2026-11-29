import * as THREE from 'three';
import { clamp, lerp, mulberry32, smoothstep } from '../math/noise';
import { ProceduralTextureLibrary } from '../graphics/proceduralTextures';
import { WorldObstacle } from './trailCorridor';

export type CrumbleState = 'INTACT_LEANING' | 'GROANING_CRACK' | 'CRUMBLING_FALL' | 'RUBBLE_FALLEN';

export interface CrumblingBuildingInstance {
  id: number;
  pivotX: number;
  pivotZ: number;
  roadYaw: number;
  fallSideSign: number; // +1 falls from -X curb toward +X road; -1 falls from +X curb toward -X road
  wallHeight: number; // 15.5m tall fragile multi-story concrete facade!
  halfLengthZ: number; // 7.5m (`15m` wide building face)
  state: CrumbleState;
  stateTimer: number;
  tiltAngle: number; // 0 = vertical wall at curb, PI/2 = flat rubble across road!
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
  halfWidth: number; // 6.8m (`13.6m` interior clear width!)
  halfLength: number; // 17.5m (`35.0m` long hollow ruined building!)
  wallThickness: number;
  hasMezzanineRamp: boolean;
  mezzanineHeight: number; // +4.2m collapsed 2nd-floor launch deck!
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
  streetBarricades: StreetBarricadeBlock[];
  wreckVehicles: ScatteredWreckVehicle[];
}

export class OvergrownRuinsCityBuilder {
  private crackedTarMat: THREE.MeshStandardMaterial;
  private fadedLanePaintMat: THREE.MeshStandardMaterial;
  private blastConcreteMat: THREE.MeshStandardMaterial;
  private darkInteriorWallMat: THREE.MeshStandardMaterial;
  private rustedRebarMat: THREE.MeshStandardMaterial;
  private rustedCarHulkMat: THREE.MeshStandardMaterial;
  private burntBusMat: THREE.MeshStandardMaterial;
  private tireRubberMat: THREE.MeshStandardMaterial;
  private overgrownGrassMat: THREE.MeshStandardMaterial;
  private ivyFoliageMat: THREE.MeshStandardMaterial;
  private barkMat: THREE.MeshStandardMaterial;

  private boxGeo: THREE.BoxGeometry;
  private cylGeo: THREE.CylinderGeometry;
  private dodecaGeo: THREE.DodecahedronGeometry;
  private coneGeo: THREE.ConeGeometry;

  private _dummy = new THREE.Object3D();
  private _tmpVec = new THREE.Vector3();

  // Callbacks wired in `src/main.ts`
  public onBuildingStartCrumble: ((pos: THREE.Vector3) => void) | null = null;
  public onBuildingSlamRoad: ((pos: THREE.Vector3) => void) | null = null;
  public onVehicleCrushedByRubble: ((pos: THREE.Vector3) => void) | null = null;
  public onWreckedVehicleHit: ((pos: THREE.Vector3) => void) | null = null;

  private crushCooldown = 0;
  private wreckHitCooldown = 0;

  constructor(texLib: ProceduralTextureLibrary) {
    this.crackedTarMat = new THREE.MeshStandardMaterial({
      color: 0x2a2d30,
      map: texLib.rock.map,
      normalMap: texLib.rock.normalMap,
      normalScale: new THREE.Vector2(1.1, 1.1),
      roughness: 0.9,
      metalness: 0.04,
    });

    this.fadedLanePaintMat = new THREE.MeshStandardMaterial({
      color: 0xb89c46,
      roughness: 0.85,
      metalness: 0.02,
    });

    this.blastConcreteMat = new THREE.MeshStandardMaterial({
      color: 0x76746c,
      map: texLib.rock.map,
      normalMap: texLib.rock.normalMap,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughness: 0.88,
      metalness: 0.06,
    });

    this.darkInteriorWallMat = new THREE.MeshStandardMaterial({
      color: 0x45443f,
      map: texLib.rock.map,
      roughness: 0.92,
      metalness: 0.05,
    });

    this.rustedRebarMat = new THREE.MeshStandardMaterial({
      color: 0x6e3b23,
      roughness: 0.72,
      metalness: 0.58,
    });

    this.rustedCarHulkMat = new THREE.MeshStandardMaterial({
      color: 0x7a442c,
      map: texLib.rock.map,
      roughness: 0.78,
      metalness: 0.42,
    });

    this.burntBusMat = new THREE.MeshStandardMaterial({
      color: 0x5c5338,
      map: texLib.rock.map,
      roughness: 0.84,
      metalness: 0.35,
    });

    this.tireRubberMat = new THREE.MeshStandardMaterial({
      color: 0x1a1b1d,
      roughness: 0.92,
      metalness: 0.05,
    });

    this.overgrownGrassMat = new THREE.MeshStandardMaterial({
      color: 0x4b7431,
      roughness: 0.84,
      metalness: 0.02,
    });

    this.ivyFoliageMat = new THREE.MeshStandardMaterial({
      color: 0x355e24,
      roughness: 0.8,
      metalness: 0.02,
    });

    this.barkMat = new THREE.MeshStandardMaterial({
      color: 0x4f3d2d,
      map: texLib.bark.map,
      normalMap: texLib.bark.normalMap,
      roughness: 0.88,
    });

    this.boxGeo = new THREE.BoxGeometry(1, 1, 1);
    this.cylGeo = new THREE.CylinderGeometry(1, 1, 1, 10);
    this.dodecaGeo = new THREE.DodecahedronGeometry(1, 0);
    this.coneGeo = new THREE.ConeGeometry(1, 1, 7);
  }

  public findNearestRuinedCitySpawn(
    _x: number,
    z: number,
    sampleCourseX: (z: number) => number
  ): { x: number; y: number; z: number; yaw: number } {
    const clampedZ = Math.min(-8.0, z);
    if (clampedZ > -26.0) {
      const cx = sampleCourseX(clampedZ);
      const cxAhead = sampleCourseX(clampedZ - 4.0);
      return {
        x: cx,
        y: 0.82,
        z: clampedZ,
        yaw: Math.atan2(-(cxAhead - cx), 4.0),
      };
    }

    // Spawn on clear cracked-tar intersection (`zStart - 16m`) or right at the open entrance of the Drive-Through Ruined Building!
    const cIdx = Math.max(0, Math.floor(-clampedZ / 112.0));
    const zStart = -cIdx * 112.0;
    const u = (-clampedZ - cIdx * 112.0) / 112.0;
    const safeZ = u < 0.5 ? zStart - 16.0 : zStart - 82.0;
    const cx = sampleCourseX(safeZ);
    const cxAhead = sampleCourseX(safeZ - 4.0);
    return {
      x: cx,
      y: 0.82,
      z: safeZ,
      yaw: Math.atan2(-(cxAhead - cx), 4.0),
    };
  }

  public populateOvergrownCityChunk(
    chunkGroup: THREE.Group,
    chunkIndex: number,
    zStart: number,
    chunkLength: number,
    sampleCourseX: (z: number) => number,
    obstacles: WorldObstacle[],
    nextObstacleId: () => number
  ): OvergrownRuinsCityChunkData {
    const rng = mulberry32(61453 + chunkIndex * 9371);

    // 1. Twisting Cracked-Tar City Roadway, Buckled Asphalt Slabs & Overgrown Grass Fissures!
    this.buildCrackedTarRoadAndFoliage(chunkGroup, chunkIndex, zStart, chunkLength, sampleCourseX, rng);

    // 2. Broken Post-Nuclear Skyline Skeletons & Bomb-Sheared High-Rises framing both sides!
    this.buildBrokenSkylineShells(chunkGroup, zStart, chunkLength, sampleCourseX, rng);

    if (chunkIndex < 0) {
      return {
        chunkIndex,
        zStart,
        chunkLength,
        crumblingBuildings: [],
        driveThroughBuildings: [],
        streetBarricades: [],
        wreckVehicles: [],
      };
    }

    const crumblingBuildings: CrumblingBuildingInstance[] = [];
    const driveThroughBuildings: DriveThroughRuinBuilding[] = [];
    const streetBarricades: StreetBarricadeBlock[] = [];
    const wreckVehicles: ScatteredWreckVehicle[] = [];

    // 3. TREES GROWING RIGHT IN THE MIDDLE OF THE CRACKED TAR ROAD!
    const roadTreeZs = chunkIndex === 0 ? [-28.0, -92.0] : [-18.0, -34.0, -94.0];
    for (let t = 0; t < roadTreeZs.length; t++) {
      const zT = zStart + roadTreeZs[t];
      const cxT = sampleCourseX(zT);
      const latOff = (t % 2 === 0 ? -1 : 1) * lerp(1.2, 4.2, rng());
      this.buildRoadMiddleTree(
        chunkGroup,
        chunkIndex,
        cxT + latOff,
        zT,
        rng,
        obstacles,
        nextObstacleId
      );
    }

    // 4. BLOCKED MAIN CITY PATH + HOLLOW DRIVE-THROUGH RUINED BUILDING DETOUR / SHORTCUT (`zStart - 56.0m`)!
    //    One side + center of the twisting street is CHOKED BY BLAST RUBBLE & A BURNT BUS,
    //    while the opposite flank opens directly into a blown-open Ruined Building Interior
    //    (with both a 0.0m shattered lobby floor AND a +4.2m collapsed-2nd-floor window-jump ramp)!
    const zBlock = zStart - 56.0;
    const cxBlock = sampleCourseX(zBlock);
    const yawBlock = Math.atan2(-(sampleCourseX(zBlock - 5.0) - sampleCourseX(zBlock + 5.0)), 10.0);
    const cosB = Math.cos(yawBlock);
    const sinB = Math.sin(yawBlock);

    // Alternate which side of the city block has the Hollow Drive-Through Building (`buildingSide = +1` or `-1`)!
    const buildingSide = chunkIndex % 2 === 0 ? 1 : -1;

    // 4a. Hollow Drive-Through Ruined Building (`lx = buildingSide * 10.8m`) — players drive RIGHT INSIDE IT!
    const bldgWorldX = cxBlock + cosB * (buildingSide * 10.8);
    const bldgWorldZ = zBlock - sinB * (buildingSide * 10.8);
    driveThroughBuildings.push(
      this.buildDriveThroughRuinedBuilding(
        chunkGroup,
        bldgWorldX,
        bldgWorldZ,
        yawBlock,
        buildingSide,
        true
      )
    );

    // 4b. Second Optional Corner Shortcut Ruined Building (`zStart - 96.0m` on deeper chunks!)
    if (chunkIndex >= 1) {
      const zCorner = zStart - 96.0;
      const cxCorner = sampleCourseX(zCorner);
      const yawCorner = Math.atan2(
        -(sampleCourseX(zCorner - 5.0) - sampleCourseX(zCorner + 5.0)),
        10.0
      );
      const side2 = -buildingSide;
      driveThroughBuildings.push(
        this.buildDriveThroughRuinedBuilding(
          chunkGroup,
          cxCorner + Math.cos(yawCorner) * (side2 * 12.2),
          zCorner - Math.sin(yawCorner) * (side2 * 12.2),
          yawCorner,
          side2,
          false
        )
      );
    }

    // 4c. Blocked Street Rubble & Jackknifed Bus Barricade (`choking the opposite side + center of the road!`)
    const barLocalX = -buildingSide * 7.2;
    const barWorldX = cxBlock + cosB * barLocalX;
    const barWorldZ = zBlock - sinB * barLocalX;
    streetBarricades.push(
      this.buildBlockedStreetBarricade(chunkGroup, barWorldX, barWorldZ, yawBlock, rng)
    );

    // 5. FRAGILE MULTI-STORY RUINED BUILDINGS THAT CRUMBLE ONTO THE ROAD AT ANY MOMENT!
    //    Placed at `zStart - 31.0m` and `zStart - 83.0m`!
    const crumbleSpecs = [
      { zRel: -31.0, curbSide: -buildingSide, idOff: 0 },
      { zRel: -83.0, curbSide: buildingSide, idOff: 1 },
    ];
    for (const cs of crumbleSpecs) {
      const zC = zStart + cs.zRel;
      const cxC = sampleCourseX(zC);
      const yawC = Math.atan2(-(sampleCourseX(zC - 4.0) - cxC), 4.0);
      const cosC = Math.cos(yawC);
      const sinC = Math.sin(yawC);
      const curbDist = 15.8;
      const pivX = cxC + cosC * (cs.curbSide * curbDist);
      const pivZ = zC - sinC * (cs.curbSide * curbDist);
      crumblingBuildings.push(
        this.createFragileCrumblingBuilding(
          chunkGroup,
          chunkIndex * 2 + cs.idOff,
          pivX,
          pivZ,
          yawC,
          -cs.curbSide // Falls inward across the cracked asphalt street!
        )
      );
    }

    // 6. UPSIDE-DOWN & SCATTERED ABANDONED VEHICLES IN DIFFERENT DIRECTIONS!
    const wreckZOffsets = [-23.0, -39.0, -68.0, -76.0, -89.0, -103.0];
    for (let w = 0; w < wreckZOffsets.length; w++) {
      const zW = zStart + wreckZOffsets[w];
      const cxW = sampleCourseX(zW);
      // Keep a navigable weave gap while scattering upside-down cars at chaotic angles!
      const laneOff = (w % 2 === 0 ? -1 : 1) * lerp(3.4, 11.8, rng());
      const randomYaw = rng() * Math.PI * 2.0; // Scattered in completely different directions!
      const isUpsideDown = w % 3 !== 1; // Majority flipped upside-down on their crushed roofs!
      wreckVehicles.push(
        this.buildUpsideDownAbandonedVehicle(
          chunkGroup,
          cxW + laneOff,
          zW,
          randomYaw,
          isUpsideDown,
          w === 3, // Burnt van/truck variant!
          rng
        )
      );
    }

    return {
      chunkIndex,
      zStart,
      chunkLength,
      crumblingBuildings,
      driveThroughBuildings,
      streetBarricades,
      wreckVehicles,
    };
  }

  // ===========================================================================
  // CRACKED TAR PAVING, OVERGROWN GRASS/FERNS & MIDDLE-OF-ROAD TREES
  // ===========================================================================

  private buildCrackedTarRoadAndFoliage(
    chunkGroup: THREE.Group,
    chunkIndex: number,
    zStart: number,
    chunkLength: number,
    sampleCourseX: (z: number) => number,
    rng: () => number
  ): void {
    const segCount = 14;
    const segLen = chunkLength / segCount;

    const tarSlabInst = new THREE.InstancedMesh(this.boxGeo, this.crackedTarMat, segCount * 2);
    const paintInst = new THREE.InstancedMesh(this.boxGeo, this.fadedLanePaintMat, segCount);
    const grassTuftInst = new THREE.InstancedMesh(this.coneGeo, this.overgrownGrassMat, 64);

    let slabIdx = 0;
    for (let i = 0; i < segCount; i++) {
      const zMid = zStart - (i + 0.5) * segLen;
      const cx = sampleCourseX(zMid);
      const cxNext = sampleCourseX(zMid - segLen * 0.5);
      const cxPrev = sampleCourseX(zMid + segLen * 0.5);
      const yaw = Math.atan2(-(cxNext - cxPrev), segLen);

      // Left & Right cracked/buckled tar roadway halves with slight post-blast heave & fissure gap!
      for (const halfSide of [-1, 1]) {
        const heaveTilt = chunkIndex >= 0 ? (rng() - 0.5) * 0.045 : 0;
        const crackGap = 0.25 + rng() * 0.35;
        const offX = Math.cos(yaw) * (halfSide * (6.8 + crackGap));
        const offZ = -Math.sin(yaw) * (halfSide * (6.8 + crackGap));
        this._dummy.position.set(cx + offX, -0.14 + rng() * 0.05, zMid + offZ);
        this._dummy.rotation.set((rng() - 0.5) * 0.02, yaw + (rng() - 0.5) * 0.03, heaveTilt);
        this._dummy.scale.set(13.2, 0.36, segLen + 0.45);
        this._dummy.updateMatrix();
        tarSlabInst.setMatrixAt(slabIdx++, this._dummy.matrix);
      }

      // Broken faded yellow highway dashes along the cracked centerline
      this._dummy.position.set(cx, 0.05, zMid);
      this._dummy.rotation.set(0, yaw, 0);
      this._dummy.scale.set(0.32, 0.04, segLen * 0.48);
      this._dummy.updateMatrix();
      paintInst.setMatrixAt(i, this._dummy.matrix);
    }

    // Lush overgrown grass blades & weed clumps bursting right through the asphalt cracks!
    for (let g = 0; g < 64; g++) {
      const zG = zStart - rng() * chunkLength;
      const cxG = sampleCourseX(zG);
      // Cluster along centerline tar cracks & broken curbs!
      const onCenterCrack = g % 3 === 0;
      const xOff = onCenterCrack
        ? (rng() - 0.5) * 3.2
        : (g % 2 === 0 ? -1 : 1) * lerp(6.0, 18.5, rng());
      const hGrass = lerp(0.55, 1.45, rng());
      const wGrass = lerp(0.45, 1.15, rng());
      this._dummy.position.set(cxG + xOff, hGrass * 0.42, zG);
      this._dummy.rotation.set((rng() - 0.5) * 0.25, rng() * Math.PI * 2, (rng() - 0.5) * 0.25);
      this._dummy.scale.set(wGrass, hGrass, wGrass);
      this._dummy.updateMatrix();
      grassTuftInst.setMatrixAt(g, this._dummy.matrix);
    }

    tarSlabInst.instanceMatrix.needsUpdate = true;
    paintInst.instanceMatrix.needsUpdate = true;
    grassTuftInst.instanceMatrix.needsUpdate = true;
    tarSlabInst.receiveShadow = true;
    chunkGroup.add(tarSlabInst);
    chunkGroup.add(paintInst);
    chunkGroup.add(grassTuftInst);
  }

  private buildRoadMiddleTree(
    chunkGroup: THREE.Group,
    chunkIndex: number,
    x: number,
    z: number,
    rng: () => number,
    obstacles: WorldObstacle[],
    nextObstacleId: () => number
  ): void {
    const treeGroup = new THREE.Group();
    treeGroup.position.set(x, 0, z);

    // Upheaved cracked-asphalt slabs pushed upward by bursting tree roots!
    for (let k = 0; k < 5; k++) {
      const ang = (k / 5) * Math.PI * 2 + rng() * 0.3;
      const petal = new THREE.Mesh(this.boxGeo, this.crackedTarMat);
      petal.scale.set(1.6, 0.28, 1.4);
      petal.position.set(Math.sin(ang) * 1.35, 0.24, Math.cos(ang) * 1.35);
      petal.rotation.y = ang;
      petal.rotation.x = -0.38;
      treeGroup.add(petal);
    }

    // Grassy moss root mound in middle of tar
    const mossMound = new THREE.Mesh(this.dodecaGeo, this.overgrownGrassMat);
    mossMound.scale.set(1.55, 0.65, 1.55);
    mossMound.position.set(0, 0.25, 0);
    treeGroup.add(mossMound);

    // Gnarled tree trunk + forked branches + lush overgrown canopy
    const trunkH = lerp(6.8, 10.5, rng());
    const trunk = new THREE.Mesh(this.cylGeo, this.barkMat);
    trunk.scale.set(0.68, trunkH, 0.68);
    trunk.position.set(0, trunkH * 0.5, 0);
    trunk.rotation.z = (rng() - 0.5) * 0.14;
    trunk.castShadow = true;
    treeGroup.add(trunk);

    for (let c = 0; c < 3; c++) {
      const crown = new THREE.Mesh(this.dodecaGeo, c === 0 ? this.ivyFoliageMat : this.overgrownGrassMat);
      const rCrown = lerp(2.6, 3.8, rng());
      crown.scale.set(rCrown, rCrown * 0.78, rCrown);
      crown.position.set(
        (c - 1) * 1.35,
        trunkH + (c === 1 ? 1.1 : 0.2),
        (rng() - 0.5) * 1.2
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
      radius: 1.05,
      height: trunkH + 2.5,
      canShearVine: true,
    });
  }

  // ===========================================================================
  // UPSIDE-DOWN & SCATTERED ABANDONED POST-BLAST VEHICLES
  // ===========================================================================

  private buildUpsideDownAbandonedVehicle(
    chunkGroup: THREE.Group,
    x: number,
    z: number,
    yaw: number,
    isUpsideDown: boolean,
    isHeavyVan: boolean,
    rng: () => number
  ): ScatteredWreckVehicle {
    const carGroup = new THREE.Group();
    const len = isHeavyVan ? 5.4 : 4.4;
    const wid = isHeavyVan ? 2.25 : 1.95;
    const bodyH = isHeavyVan ? 1.45 : 0.92;

    // Rusted chassis hull
    const chassis = new THREE.Mesh(
      this.boxGeo,
      isHeavyVan ? this.burntBusMat : this.rustedCarHulkMat
    );
    chassis.scale.set(wid, bodyH, len);
    chassis.position.set(0, bodyH * 0.5 + 0.32, 0);
    chassis.castShadow = true;
    carGroup.add(chassis);

    // Crushed cabin / burnt-out window pillars
    const cabin = new THREE.Mesh(this.boxGeo, this.darkInteriorWallMat);
    cabin.scale.set(wid * 0.86, isHeavyVan ? 0.75 : 0.68, len * 0.54);
    cabin.position.set(0, bodyH + 0.58, -0.15);
    carGroup.add(cabin);

    // 4 Rubber Tires (sticking straight up into the sky when `isUpsideDown === true`!)
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const wheel = new THREE.Mesh(this.cylGeo, this.tireRubberMat);
        wheel.scale.set(0.42, 0.28, 0.42);
        wheel.rotation.z = Math.PI * 0.5;
        wheel.position.set(sx * (wid * 0.52), 0.36, sz * (len * 0.33));
        carGroup.add(wheel);
      }
    }

    // Overgrown weeds/moss sprouting out of the wrecked hood!
    const hoodMoss = new THREE.Mesh(this.dodecaGeo, this.overgrownGrassMat);
    hoodMoss.scale.set(0.75, 0.48, 0.75);
    hoodMoss.position.set(0.2, bodyH + 0.35, len * 0.32);
    carGroup.add(hoodMoss);

    if (isUpsideDown) {
      // Flipped 180° upside-down on its crushed roof with wheels in the air!
      carGroup.position.set(x, bodyH + 1.02, z);
      carGroup.rotation.set(
        (rng() - 0.5) * 0.16,
        yaw,
        Math.PI + (rng() - 0.5) * 0.22
      );
    } else {
      // Side-tilted / blast-tossed rusted hulk!
      carGroup.position.set(x, 0.12, z);
      carGroup.rotation.set((rng() - 0.5) * 0.18, yaw, (rng() - 0.5) * 0.45);
    }

    chunkGroup.add(carGroup);

    return {
      x,
      y: 0,
      z,
      yaw,
      cosYaw: Math.cos(yaw),
      sinYaw: Math.sin(yaw),
      halfW: wid * 0.52,
      halfL: len * 0.5,
      height: bodyH + 1.15,
      isUpsideDown,
    };
  }

  // ===========================================================================
  // HOLLOW DRIVE-THROUGH RUINED BUILDINGS (SHORTCUTS & DETOURS AROUND ROADBLOCKS!)
  // ===========================================================================

  private buildDriveThroughRuinedBuilding(
    chunkGroup: THREE.Group,
    centerX: number,
    centerZ: number,
    yaw: number,
    buildingSide: number,
    hasMezzanineRamp: boolean
  ): DriveThroughRuinBuilding {
    const bGroup = new THREE.Group();
    bGroup.position.set(centerX, 0, centerZ);
    bGroup.rotation.y = yaw;

    const halfW = 6.8; // 13.6m wide hollow ground-floor arcade!
    const halfL = 17.5; // 35.0m long building!
    const ceilingH = 12.8; // High 12.8m gutted atrium so camera is NEVER blocked overhead!
    const totalShellH = 23.0;

    // Cracked Interior Concrete Lobby Floor (`y = +0.06m`)
    const floorSlab = new THREE.Mesh(this.boxGeo, this.darkInteriorWallMat);
    floorSlab.scale.set(halfW * 2.0 + 1.6, 0.3, halfL * 2.0);
    floorSlab.position.set(0, -0.09, 0);
    floorSlab.receiveShadow = true;
    bGroup.add(floorSlab);

    // Outer & Street-Side Ruined Building Walls (`with wide blown-open entrance & exit portals at ±Z`
    // AND a blown-open side breach facing the street so players can swerve IN from the road!)
    const outerSide = buildingSide; // Far wall away from street: solid 23m ruined facade
    const outerWall = new THREE.Mesh(this.boxGeo, this.blastConcreteMat);
    outerWall.scale.set(1.1, totalShellH, halfL * 2.0);
    outerWall.position.set(outerSide * (halfW + 0.55), totalShellH * 0.5, 0);
    outerWall.castShadow = true;
    outerWall.receiveShadow = true;
    bGroup.add(outerWall);

    // Street-facing wall: split with wide blown-open side entry/exit arches + upper shattered stories!
    for (const zSeg of [-halfL * 0.62, 0, halfL * 0.62]) {
      const pier = new THREE.Mesh(this.boxGeo, this.blastConcreteMat);
      pier.scale.set(1.1, ceilingH, 4.6);
      pier.position.set(-outerSide * (halfW + 0.55), ceilingH * 0.5, zSeg);
      pier.castShadow = true;
      bGroup.add(pier);
    }

    // Upper Broken Stories (`y = 12.8m .. 23.0m`) with jagged blast cutouts & hanging ivy!
    const upperFront = new THREE.Mesh(this.boxGeo, this.blastConcreteMat);
    upperFront.scale.set(1.15, totalShellH - ceilingH, halfL * 1.88);
    upperFront.position.set(-outerSide * (halfW + 0.55), ceilingH + (totalShellH - ceilingH) * 0.5, 0);
    bGroup.add(upperFront);

    // High Shattered Skylight Roof Beams (`y = +13.2m`, letting golden sunlight & hanging vines inside!)
    for (let b = -3; b <= 3; b++) {
      const beam = new THREE.Mesh(this.boxGeo, this.darkInteriorWallMat);
      beam.scale.set(halfW * 2.1, 0.85, 1.4);
      beam.position.set(0, ceilingH + 0.4, b * 4.8);
      bGroup.add(beam);

      // Hanging overgrown ivy curtains inside the gutted building!
      const vine = new THREE.Mesh(this.coneGeo, this.ivyFoliageMat);
      vine.scale.set(0.85, 3.6, 0.85);
      vine.rotation.x = Math.PI;
      vine.position.set((b % 2 === 0 ? -1 : 1) * 3.4, ceilingH - 1.5, b * 4.8);
      bGroup.add(vine);
    }

    // Exposed twisted steel rebar spears jutting from blasted top walls
    for (let r = 0; r < 8; r++) {
      const rebar = new THREE.Mesh(this.cylGeo, this.rustedRebarMat);
      rebar.scale.set(0.08, 3.4, 0.08);
      rebar.position.set(
        -outerSide * (halfW + 0.55),
        totalShellH + 1.1,
        -halfL * 0.8 + r * 4.2
      );
      rebar.rotation.z = (r % 2 === 0 ? 1 : -1) * 0.25;
      bGroup.add(rebar);
    }

    // Optional Collapsed 2nd-Story Concrete Slab Ramp inside the outer half of the building (`0.0m -> +4.2m`)
    // so players can EITHER stay on the 0.0m ground lobby OR drive up the fallen slab & launch out the 2nd floor!
    if (hasMezzanineRamp) {
      const rampX = outerSide * (halfW * 0.46);
      const rampLen = 15.0;
      const mezzH = 4.2;
      const pitch = Math.atan2(mezzH, rampLen);
      const rampSlab = new THREE.Mesh(this.boxGeo, this.blastConcreteMat);
      rampSlab.scale.set(5.4, 0.55, Math.hypot(rampLen, mezzH));
      rampSlab.position.set(rampX, mezzH * 0.5 - 0.1, 6.5);
      rampSlab.rotation.x = pitch; // Rises as car drives `-Z` (`+14m -> -1m`)!
      rampSlab.castShadow = true;
      rampSlab.receiveShadow = true;
      bGroup.add(rampSlab);

      // 2nd-Floor Mezzanine Launch Ledge (`localZ = -1.0m -> -15.5m` at `y = +4.2m`)!
      const mezzDeck = new THREE.Mesh(this.boxGeo, this.blastConcreteMat);
      mezzDeck.scale.set(5.4, 0.55, 14.8);
      mezzDeck.position.set(rampX, mezzH - 0.22, -8.2);
      mezzDeck.receiveShadow = true;
      bGroup.add(mezzDeck);
    }

    chunkGroup.add(bGroup);

    return {
      centerX,
      centerZ,
      yaw,
      cosYaw: Math.cos(yaw),
      sinYaw: Math.sin(yaw),
      buildingSide,
      halfWidth: halfW,
      halfLength: halfL,
      wallThickness: 1.1,
      hasMezzanineRamp,
      mezzanineHeight: 4.2,
    };
  }

  private buildBlockedStreetBarricade(
    chunkGroup: THREE.Group,
    centerX: number,
    centerZ: number,
    yaw: number,
    rng: () => number
  ): StreetBarricadeBlock {
    const group = new THREE.Group();
    group.position.set(centerX, 0, centerZ);
    group.rotation.y = yaw;

    // Piled concrete blast-wall slabs, rubble boulders & a jackknifed burnt-out city bus blocking this path!
    for (let i = 0; i < 9; i++) {
      const chunk = new THREE.Mesh(
        i % 2 === 0 ? this.dodecaGeo : this.boxGeo,
        i % 3 === 0 ? this.crackedTarMat : this.blastConcreteMat
      );
      const sx = lerp(2.2, 4.2, rng());
      const sy = lerp(1.6, 3.6, rng());
      const sz = lerp(2.0, 3.8, rng());
      chunk.scale.set(sx, sy, sz);
      chunk.position.set((i - 4) * 1.85, sy * 0.42, (rng() - 0.5) * 3.2);
      chunk.rotation.set(rng() * 0.5, rng() * Math.PI, rng() * 0.5);
      chunk.castShadow = true;
      group.add(chunk);
    }

    // Jackknifed Burnt Transit Bus atop the rubble barricade!
    const bus = new THREE.Mesh(this.boxGeo, this.burntBusMat);
    bus.scale.set(11.8, 3.1, 2.85);
    bus.position.set(0, 2.15, -1.2);
    bus.rotation.z = 0.14;
    bus.rotation.y = 0.18;
    bus.castShadow = true;
    group.add(bus);

    // Overgrown bushes & vines reclaiming the roadblock!
    for (let v = -2; v <= 2; v++) {
      const bush = new THREE.Mesh(this.dodecaGeo, this.overgrownGrassMat);
      bush.scale.set(1.6, 1.1, 1.5);
      bush.position.set(v * 2.8, 0.9, 1.8);
      group.add(bush);
    }

    chunkGroup.add(group);

    return {
      centerX,
      centerZ,
      yaw,
      cosYaw: Math.cos(yaw),
      sinYaw: Math.sin(yaw),
      halfWidth: 8.6, // Blocks 17.2m of road width, forcing detour into the Drive-Through Building!
      halfLength: 3.8,
      height: 3.9,
    };
  }

  // ===========================================================================
  // FRAGILE CRUMBLING MULTI-STORY BUILDINGS (COLLAPSE ONTO ROAD AT ANY MOMENT!)
  // ===========================================================================

  private createFragileCrumblingBuilding(
    chunkGroup: THREE.Group,
    id: number,
    pivotX: number,
    pivotZ: number,
    roadYaw: number,
    fallSideSign: number
  ): CrumblingBuildingInstance {
    const wallHeight = 15.8;
    const halfLengthZ = 7.2;

    const pivotGroup = new THREE.Group();
    pivotGroup.position.set(pivotX, 0, pivotZ);
    pivotGroup.rotation.y = roadYaw;

    // Standing jagged lower ruin base that remains at the curb after the upper stories shear off
    const standingStump = new THREE.Mesh(this.boxGeo, this.darkInteriorWallMat);
    standingStump.scale.set(4.5, 4.2, halfLengthZ * 2.0);
    standingStump.position.set(-fallSideSign * 2.4, 2.1, 0);
    chunkGroup.add(standingStump);
    standingStump.position.set(
      pivotX - Math.cos(roadYaw) * fallSideSign * 2.4,
      2.1,
      pivotZ + Math.sin(roadYaw) * fallSideSign * 2.4
    );
    standingStump.rotation.y = roadYaw;

    // Fragile 4-Story Broken Concrete Facade (`pivots around y = 0` to crash `90°` onto the road!)
    const facadeSlab = new THREE.Mesh(this.boxGeo, this.blastConcreteMat);
    facadeSlab.scale.set(1.85, wallHeight, halfLengthZ * 2.0);
    facadeSlab.position.set(0, wallHeight * 0.5, 0);
    facadeSlab.castShadow = true;
    facadeSlab.receiveShadow = true;
    pivotGroup.add(facadeSlab);

    // Punched-out dark window bays & overgrown window-ledge greenery on the fragile wall!
    for (let floor = 1; floor <= 3; floor++) {
      for (let w = -2; w <= 2; w++) {
        const win = new THREE.Mesh(this.boxGeo, this.darkInteriorWallMat);
        win.scale.set(2.05, 2.1, 1.85);
        win.position.set(0, floor * 3.8, w * 2.7);
        pivotGroup.add(win);

        if ((floor + w) % 2 === 0) {
          const sillFern = new THREE.Mesh(this.dodecaGeo, this.ivyFoliageMat);
          sillFern.scale.set(0.85, 0.65, 0.95);
          sillFern.position.set(fallSideSign * 1.05, floor * 3.8 - 0.9, w * 2.7);
          pivotGroup.add(sillFern);
        }
      }
    }

    // Protruding twisted rebar rods along the jagged fractured roof edge!
    for (let r = -3; r <= 3; r++) {
      const bar = new THREE.Mesh(this.cylGeo, this.rustedRebarMat);
      bar.scale.set(0.08, 2.8, 0.08);
      bar.position.set(0, wallHeight + 1.1, r * 2.1);
      pivotGroup.add(bar);
    }

    chunkGroup.add(pivotGroup);

    // Scattered Rubble Mound that bursts across the street when the facade hits the tar!
    const impactLandX = pivotX + Math.cos(roadYaw) * fallSideSign * (wallHeight * 0.58);
    const impactLandZ = pivotZ - Math.sin(roadYaw) * fallSideSign * (wallHeight * 0.58);
    const rubbleChunksGroup = new THREE.Group();
    rubbleChunksGroup.position.set(impactLandX, 0, impactLandZ);
    rubbleChunksGroup.rotation.y = roadYaw;
    for (let c = 0; c < 7; c++) {
      const rBlk = new THREE.Mesh(this.dodecaGeo, this.blastConcreteMat);
      rBlk.scale.set(2.1, 1.35, 1.9);
      rBlk.position.set((c - 3) * 1.65, 0.65, ((c * 3) % 5 - 2) * 2.4);
      rBlk.castShadow = true;
      rubbleChunksGroup.add(rBlk);
    }
    rubbleChunksGroup.visible = false;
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
      stateTimer: (id * 3.7) % 8.5,
      tiltAngle: 0.06, // Slight ominous lean over the street!
      shockwaveAge: 99,
      impactLandX,
      impactLandZ,
      pivotGroup,
      rubbleChunksGroup,
    };
  }

  private buildBrokenSkylineShells(
    chunkGroup: THREE.Group,
    zStart: number,
    chunkLength: number,
    sampleCourseX: (z: number) => number,
    rng: () => number
  ): void {
    const shellInst = new THREE.InstancedMesh(this.boxGeo, this.blastConcreteMat, 14);
    const vinePatchInst = new THREE.InstancedMesh(this.dodecaGeo, this.ivyFoliageMat, 14);

    for (let i = 0; i < 14; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const z = zStart - (i + 0.5) * (chunkLength / 14);
      const cx = sampleCourseX(z);
      const xOff = side * lerp(26.5, 48.0, rng());
      const w = lerp(9.0, 16.0, rng());
      const h = lerp(18.0, 44.0, rng());
      const d = lerp(9.0, 15.0, rng());
      const tiltZ = (rng() - 0.5) * 0.14; // Blast-tilted ruined skyscrapers!

      this._dummy.position.set(cx + xOff, h * 0.46 - 1.0, z);
      this._dummy.rotation.set((rng() - 0.5) * 0.06, (rng() - 0.5) * 0.35, tiltZ);
      this._dummy.scale.set(w, h, d);
      this._dummy.updateMatrix();
      shellInst.setMatrixAt(i, this._dummy.matrix);

      // Overgrown climbing ivy clinging to broken skyscraper flanks
      this._dummy.position.set(cx + xOff - side * (w * 0.48), h * 0.32, z);
      this._dummy.scale.set(2.4, h * 0.45, d * 0.72);
      this._dummy.updateMatrix();
      vinePatchInst.setMatrixAt(i, this._dummy.matrix);
    }

    shellInst.instanceMatrix.needsUpdate = true;
    vinePatchInst.instanceMatrix.needsUpdate = true;
    shellInst.castShadow = true;
    chunkGroup.add(shellInst);
    chunkGroup.add(vinePatchInst);
  }

  // ===========================================================================
  // LIVE 240Hz / FRAME UPDATE: FRAGILE BUILDING COLLAPSES ONTO THE ROAD!
  // ===========================================================================

  public updateOvergrownCityChunk(
    data: OvergrownRuinsCityChunkData,
    elapsed: number,
    dt: number,
    vehiclePos?: THREE.Vector3
  ): void {
    this.crushCooldown = Math.max(0, this.crushCooldown - dt);
    this.wreckHitCooldown = Math.max(0, this.wreckHitCooldown - dt);

    for (let i = 0; i < data.crumblingBuildings.length; i++) {
      const cb = data.crumblingBuildings[i];
      cb.stateTimer += dt;
      if (cb.shockwaveAge < 2.0) cb.shockwaveAge += dt;

      const playerNear =
        vehiclePos !== undefined &&
        vehiclePos.z - cb.pivotZ < 58.0 &&
        vehiclePos.z - cb.pivotZ > -14.0;

      if (cb.state === 'INTACT_LEANING') {
        cb.tiltAngle = 0.06 + Math.sin(elapsed * 2.2 + cb.id) * 0.015;
        cb.rubbleChunksGroup.visible = false;
        // Trigger crumble immediately when player approaches OR unpredictably on seismic timer!
        if (playerNear || cb.stateTimer > 7.5) {
          cb.state = 'GROANING_CRACK';
          cb.stateTimer = 0;
          this.onBuildingStartCrumble?.(new THREE.Vector3(cb.pivotX, 9.0, cb.pivotZ));
        }
      } else if (cb.state === 'GROANING_CRACK') {
        // Violent masonry shudder before shearing off onto the road (`1.15s` warning)!
        cb.tiltAngle = 0.11 + Math.sin(elapsed * 44.0) * 0.04;
        if (cb.stateTimer >= 1.15) {
          cb.state = 'CRUMBLING_FALL';
          cb.stateTimer = 0;
        }
      } else if (cb.state === 'CRUMBLING_FALL') {
        // Accelerating gravity topple (`0.11 -> 1.48 rad` in `0.72s`) crashing across the tar!
        const u = clamp(cb.stateTimer / 0.72, 0, 1);
        cb.tiltAngle = lerp(0.11, 1.48, u * u);
        if (u >= 1.0) {
          cb.state = 'RUBBLE_FALLEN';
          cb.stateTimer = 0;
          cb.shockwaveAge = 0.0;
          cb.rubbleChunksGroup.visible = true;
          this.onBuildingSlamRoad?.(new THREE.Vector3(cb.impactLandX, 0.5, cb.impactLandZ));
        }
      } else if (cb.state === 'RUBBLE_FALLEN') {
        cb.tiltAngle = 1.48;
        cb.rubbleChunksGroup.visible = true;
        // Reset cleanly once player is well past or after `6.0s` for continuous replayability!
        if (cb.stateTimer > 6.0 && (!vehiclePos || Math.abs(vehiclePos.z - cb.pivotZ) > 36.0)) {
          cb.state = 'INTACT_LEANING';
          cb.stateTimer = 0;
          cb.tiltAngle = 0.06;
          cb.rubbleChunksGroup.visible = false;
        }
      }

      // Apply live collapse rotation toward the street (`-fallSideSign * tiltAngle` around local Z)!
      cb.pivotGroup.rotation.z = -cb.fallSideSign * cb.tiltAngle;
    }
  }

  // ===========================================================================
  // 240Hz HEIGHT SAMPLER: DRIVE-THROUGH BUILDING FLOORS, MEZZANINES & RUBBLE
  // ===========================================================================

  public sampleHeightInChunk(
    data: OvergrownRuinsCityChunkData,
    x: number,
    z: number,
    referenceY?: number
  ): number | null {
    if (z > data.zStart + 4.0 || z < data.zStart - data.chunkLength - 4.0) {
      return null;
    }
    const refY = referenceY ?? 2.0;

    // 1. Inside Hollow Drive-Through Ruined Buildings (`0.06m` ground lobby OR `+4.2m` collapsed 2nd-story ramp!)
    for (let i = 0; i < data.driveThroughBuildings.length; i++) {
      const b = data.driveThroughBuildings[i];
      const dx = x - b.centerX;
      const dz = z - b.centerZ;
      const lx = dx * b.cosYaw - dz * b.sinYaw;
      const lz = dx * b.sinYaw + dz * b.cosYaw;

      if (Math.abs(lx) <= b.halfWidth && Math.abs(lz) <= b.halfLength) {
        if (b.hasMezzanineRamp) {
          const outerSide = b.buildingSide;
          const rampCenterX = outerSide * (b.halfWidth * 0.46);
          if (Math.abs(lx - rampCenterX) <= 2.75) {
            if (lz <= 14.0 && lz >= -1.0) {
              // Sloped collapsed 2nd-floor concrete slab (`lz = +14m -> -1m` rises `0.06m -> +4.2m`)!
              const u = clamp((14.0 - lz) / 15.0, 0, 1);
              const rampY = lerp(0.06, b.mezzanineHeight, u);
              if (rampY < 1.35 || refY >= rampY - 1.15) {
                return rampY;
              }
            } else if (lz < -1.0 && lz >= -15.6) {
              // 2nd-Floor Mezzanine Window-Launch Ledge (`+4.2m`)!
              if (refY >= b.mezzanineHeight - 1.15) {
                return b.mezzanineHeight;
              }
            }
          }
        }
        return 0.06; // Smooth drivable ruined interior lobby floor!
      }
    }

    // 2. Fallen Crumbling Building Rubble Slab (`+1.55m` jagged drivable/vaultable concrete slab when collapsed!)
    for (let i = 0; i < data.crumblingBuildings.length; i++) {
      const cb = data.crumblingBuildings[i];
      if (cb.state === 'RUBBLE_FALLEN') {
        const dx = x - cb.pivotX;
        const dz = z - cb.pivotZ;
        const cosY = Math.cos(cb.roadYaw);
        const sinY = Math.sin(cb.roadYaw);
        const lx = (dx * cosY - dz * sinY) * cb.fallSideSign;
        const lz = dx * sinY + dz * cosY;
        if (lx >= 0.0 && lx <= cb.wallHeight && Math.abs(lz) <= cb.halfLengthZ) {
          // Tapered concrete rubble rampart (`+1.75m` near curb tapering to `+0.55m` at outer tip!)
          return lerp(1.75, 0.55, clamp(lx / cb.wallHeight, 0, 1));
        }
      }
    }

    return null;
  }

  public sampleCrumbleShockwaveInChunk(
    data: OvergrownRuinsCityChunkData,
    carPos: THREE.Vector3,
    outForce: THREE.Vector3
  ): boolean {
    for (let i = 0; i < data.crumblingBuildings.length; i++) {
      const cb = data.crumblingBuildings[i];
      if (cb.shockwaveAge >= 0 && cb.shockwaveAge < 0.6) {
        const dx = carPos.x - cb.impactLandX;
        const dz = carPos.z - cb.impactLandZ;
        const dist = Math.hypot(dx, dz);
        if (dist < 15.0) {
          const atten = (1.0 - dist / 15.0) * (1.0 - cb.shockwaveAge / 0.6);
          const invD = dist > 0.25 ? 1.0 / dist : 0;
          outForce.addScaledVector(
            this._tmpVec.set(dx * invD, 0.35, dz * invD),
            24500.0 * atten
          );
          return true;
        }
      }
    }
    return false;
  }

  // ===========================================================================
  // 240Hz COLLISIONS: BLOCKED ROADS, BUILDING WALLS, CRUMBLING SLABS & WRECKS
  // ===========================================================================

  public resolveCollisionsInChunk(
    data: OvergrownRuinsCityChunkData,
    pos: THREE.Vector3,
    vel: THREE.Vector3,
    carRadius: number
  ): void {
    if (pos.z > data.zStart + 10.0 || pos.z < data.zStart - data.chunkLength - 10.0) {
      return;
    }

    // 1. Blocked Street Rubble & Burnt-Bus Barricades (unless jumping high over `> +4.0m` from the 2nd-floor building ramp!)
    for (let i = 0; i < data.streetBarricades.length; i++) {
      const bar = data.streetBarricades[i];
      if (pos.y < bar.height + 0.2) {
        const dx = pos.x - bar.centerX;
        const dz = pos.z - bar.centerZ;
        const lx = dx * bar.cosYaw - dz * bar.sinYaw;
        const lz = dx * bar.sinYaw + dz * bar.cosYaw;
        const minW = bar.halfWidth + carRadius * 0.8;
        const minL = bar.halfLength + carRadius * 0.8;
        if (Math.abs(lx) < minW && Math.abs(lz) < minL) {
          const penX = minW - Math.abs(lx);
          const penZ = minL - Math.abs(lz);
          if (penZ < penX) {
            const sz = lz >= 0 ? 1 : -1;
            const nLz = sz * minL;
            pos.x = bar.centerX + lx * bar.cosYaw + nLz * bar.sinYaw;
            pos.z = bar.centerZ - lx * bar.sinYaw + nLz * bar.cosYaw;
            vel.multiplyScalar(0.45);
          } else {
            const sx = lx >= 0 ? 1 : -1;
            const nLx = sx * minW;
            pos.x = bar.centerX + nLx * bar.cosYaw + lz * bar.sinYaw;
            pos.z = bar.centerZ - nLx * bar.sinYaw + lz * bar.cosYaw;
            vel.x += sx * bar.cosYaw * 6.0;
          }
        }
      }
    }

    // 2. Drive-Through Ruined Building Outer Wall Collider (keeps car inside the hollow lobby hall!)
    for (let i = 0; i < data.driveThroughBuildings.length; i++) {
      const b = data.driveThroughBuildings[i];
      const dx = pos.x - b.centerX;
      const dz = pos.z - b.centerZ;
      const lx = dx * b.cosYaw - dz * b.sinYaw;
      const lz = dx * b.sinYaw + dz * b.cosYaw;
      if (Math.abs(lz) < b.halfLength) {
        const outerSide = b.buildingSide;
        const wallLimit = b.halfWidth - carRadius * 0.65;
        if (outerSide > 0 && lx > wallLimit && lx < b.halfWidth + 2.5) {
          const clampedLx = wallLimit;
          pos.x = b.centerX + clampedLx * b.cosYaw + lz * b.sinYaw;
          pos.z = b.centerZ - clampedLx * b.sinYaw + lz * b.cosYaw;
        } else if (outerSide < 0 && lx < -wallLimit && lx > -b.halfWidth - 2.5) {
          const clampedLx = -wallLimit;
          pos.x = b.centerX + clampedLx * b.cosYaw + lz * b.sinYaw;
          pos.z = b.centerZ - clampedLx * b.sinYaw + lz * b.cosYaw;
        }
      }
    }

    // 3. Actively Falling Fragile Building Wall (`CRUMBLING_FALL` -> violent sideways/upward crush knockback!)
    for (let i = 0; i < data.crumblingBuildings.length; i++) {
      const cb = data.crumblingBuildings[i];
      if (cb.state === 'CRUMBLING_FALL' && cb.tiltAngle > 0.45) {
        const dx = pos.x - cb.pivotX;
        const dz = pos.z - cb.pivotZ;
        const cosY = Math.cos(cb.roadYaw);
        const sinY = Math.sin(cb.roadYaw);
        const lx = (dx * cosY - dz * sinY) * cb.fallSideSign;
        const lz = dx * sinY + dz * cosY;
        const reachX = Math.sin(cb.tiltAngle) * cb.wallHeight;
        if (lx > 0 && lx < reachX + carRadius && Math.abs(lz) < cb.halfLengthZ + carRadius * 0.7) {
          const pushDirX = cosY * cb.fallSideSign;
          const pushDirZ = -sinY * cb.fallSideSign;
          pos.x += pushDirX * 1.4;
          pos.z += pushDirZ * 1.4;
          vel.x = pushDirX * 16.5;
          vel.z += pushDirZ * 8.0;
          vel.y = Math.max(vel.y, 7.8);
          if (this.crushCooldown <= 0) {
            this.crushCooldown = 0.75;
            this.onVehicleCrushedByRubble?.(pos.clone());
          }
        }
      }
    }

    // 4. Scattered Upside-Down & Tilted Abandoned Vehicles!
    for (let i = 0; i < data.wreckVehicles.length; i++) {
      const w = data.wreckVehicles[i];
      if (pos.y < w.height + 0.35) {
        const dx = pos.x - w.x;
        const dz = pos.z - w.z;
        const lx = dx * w.cosYaw - dz * w.sinYaw;
        const lz = dx * w.sinYaw + dz * w.cosYaw;
        const minW = w.halfW + carRadius * 0.72;
        const minL = w.halfL + carRadius * 0.72;
        if (Math.abs(lx) < minW && Math.abs(lz) < minL) {
          const dist = Math.max(0.2, Math.hypot(dx, dz));
          const nx = dx / dist;
          const nz = dz / dist;
          const pushR = Math.max(w.halfW, w.halfL) + carRadius * 0.65;
          pos.x = w.x + nx * pushR;
          pos.z = w.z + nz * pushR;
          vel.x = nx * 8.5;
          vel.z += nz * 5.5;
          vel.y = Math.max(vel.y, 2.4);
          if (this.wreckHitCooldown <= 0) {
            this.wreckHitCooldown = 0.6;
            this.onWreckedVehicleHit?.(pos.clone());
          }
        }
      }
    }
  }

  public getHudStatus(
    chunks: Iterable<OvergrownRuinsCityChunkData>,
    carPos: THREE.Vector3
  ): string {
    for (const chunk of chunks) {
      for (const b of chunk.driveThroughBuildings) {
        const dx = carPos.x - b.centerX;
        const dz = carPos.z - b.centerZ;
        const lx = dx * b.cosYaw - dz * b.sinYaw;
        const lz = dx * b.sinYaw + dz * b.cosYaw;
        if (Math.abs(lx) <= b.halfWidth + 0.5 && Math.abs(lz) <= b.halfLength + 0.5) {
          return carPos.y > 2.4
            ? 'INSIDE RUINED BUILDING · 2ND-FLOOR COLLAPSED SLAB LAUNCH!'
            : 'INSIDE GUTTED BUILDING SHORTCUT · BYPASSING BLOCKED STREET!';
        }
      }
      for (const cb of chunk.crumblingBuildings) {
        if (
          Math.abs(cb.pivotZ - carPos.z) < 28.0 &&
          (cb.state === 'GROANING_CRACK' || cb.state === 'CRUMBLING_FALL')
        ) {
          return 'WARNING: FRAGILE SKYSCRAPER FACADE CRUMBLING ONTO STREET!';
        }
      }
    }
    return 'TWISTING POST-NUCLEAR AVENUE · CRACKED TAR, ROAD TREES & FLIPPED CARS';
  }
}
