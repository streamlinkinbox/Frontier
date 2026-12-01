import * as THREE from 'three';
import { clamp, fbm2D, lerp, mulberry32, ridge2D } from '../math/noise';
import { ProceduralTextureLibrary } from '../graphics/proceduralTextures';
import type { CanopyAnchor, RootAnchor, WorldObstacle } from './trailCorridor';

export type ClamState = 'OPEN_BASKING' | 'TREMBLING_HINGE' | 'SNAPPING_SHUT' | 'CLAMPED_CLOSED';

export interface DriveThroughShipwreck {
  centerX: number;
  centerZ: number;
  yaw: number;
  cosYaw: number;
  sinYaw: number;
  halfWidth: number;
  halfLength: number;
  hasQuarterdeckRamp: boolean;
  deckHeight: number;
  rampSide: number;
}

export interface CoralArchBridge {
  centerX: number;
  centerZ: number;
  yaw: number;
  cosYaw: number;
  sinYaw: number;
  halfWidth: number;
  halfSpanZ: number;
  peakHeight: number;
}

export interface GiantSnappingClam {
  id: number;
  x: number;
  z: number;
  yaw: number;
  radius: number;
  state: ClamState;
  timer: number;
  cycleDelay: number;
  openAngle: number; // 0 = shut, 0.85 = wide open!
  shockwaveAge: number;
  upperValvePivot: THREE.Group;
  pearlMat: THREE.MeshStandardMaterial;
}

export interface HydrothermalGeyserVent {
  x: number;
  z: number;
  radius: number;
  period: number;
  phase: number;
  erupting: boolean;
  warning: boolean;
  plumeGroup: THREE.Group;
}

export interface TsunamiSurgeWave {
  zCenter: number;
  halfLengthZ: number;
  sweepRangeX: number;
  baseCenterX: number;
  speed: number;
  phase: number;
  currentX: number;
  dirSign: number;
  waveGroup: THREE.Group;
}

export interface ShipwreckReefChunkData {
  chunkIndex: number;
  zStart: number;
  chunkLength: number;
  shipwrecks: DriveThroughShipwreck[];
  coralArches: CoralArchBridge[];
  snappingClams: GiantSnappingClam[];
  geysers: HydrothermalGeyserVent[];
  tsunamiWaves: TsunamiSurgeWave[];
}

export class ShipwreckReefBuilder {
  private rottingOakTimberMat: THREE.MeshStandardMaterial;
  private barnacleIronHullMat: THREE.MeshStandardMaterial;
  private seaStoneArchMat: THREE.MeshStandardMaterial;
  private coralMagentaMat: THREE.MeshStandardMaterial;
  private coralCyanBioMat: THREE.MeshStandardMaterial;
  private coralAmberMat: THREE.MeshStandardMaterial;
  private whaleBoneMat: THREE.MeshStandardMaterial;
  private clamShellMat: THREE.MeshStandardMaterial;
  private kelpFoliageMat: THREE.MeshStandardMaterial;
  private tatteredSailMat: THREE.MeshStandardMaterial;
  private tsunamiFoamMat: THREE.MeshPhysicalMaterial;
  private geyserSteamMat: THREE.MeshStandardMaterial;

  private boxGeo: THREE.BoxGeometry;
  private cylGeo: THREE.CylinderGeometry;
  private coneGeo: THREE.ConeGeometry;
  private cragCoralGeo: THREE.BufferGeometry;
  private clamShellGeo: THREE.BufferGeometry;
  private torusRibGeo: THREE.TorusGeometry;

  private _tmpVec = new THREE.Vector3();

  // Callbacks wired in `src/main.ts`
  public onClamSnapShut: ((pos: THREE.Vector3, hitCar: boolean) => void) | null = null;
  public onGeyserHydroLaunch: ((pos: THREE.Vector3) => void) | null = null;
  public onTsunamiWaveSurgeHit: ((pos: THREE.Vector3) => void) | null = null;
  public onShipwreckHullBump: ((pos: THREE.Vector3) => void) | null = null;

  private tsunamiHitCooldown = 0;
  private geyserLaunchCooldown = 0;
  private hullBumpCooldown = 0;

  constructor(texLib: ProceduralTextureLibrary) {
    this.rottingOakTimberMat = new THREE.MeshStandardMaterial({
      color: 0x4b3828,
      map: texLib.bark.map,
      normalMap: texLib.bark.normalMap,
      roughness: 0.88,
      metalness: 0.05,
    });

    this.barnacleIronHullMat = new THREE.MeshStandardMaterial({
      color: 0x4e372c,
      map: texLib.rock.map,
      normalMap: texLib.rock.normalMap,
      roughness: 0.82,
      metalness: 0.48,
    });

    this.seaStoneArchMat = new THREE.MeshStandardMaterial({
      color: 0x475c63,
      map: texLib.rock.map,
      normalMap: texLib.rock.normalMap,
      normalScale: new THREE.Vector2(0.9, 0.9),
      roughness: 0.84,
      metalness: 0.08,
      flatShading: true,
    });

    this.coralMagentaMat = new THREE.MeshStandardMaterial({
      color: 0xd94b78,
      emissive: new THREE.Color(0x52122a),
      emissiveIntensity: 0.45,
      roughness: 0.62,
      flatShading: true,
    });

    this.coralCyanBioMat = new THREE.MeshStandardMaterial({
      color: 0x2de2e6,
      emissive: new THREE.Color(0x0a7c8c),
      emissiveIntensity: 0.72,
      roughness: 0.48,
      flatShading: true,
    });

    this.coralAmberMat = new THREE.MeshStandardMaterial({
      color: 0xf29f38,
      emissive: new THREE.Color(0x593008),
      emissiveIntensity: 0.38,
      roughness: 0.65,
      flatShading: true,
    });

    this.whaleBoneMat = new THREE.MeshStandardMaterial({
      color: 0xdad5c8,
      map: texLib.rock.map,
      roughness: 0.72,
      metalness: 0.04,
    });

    this.clamShellMat = new THREE.MeshStandardMaterial({
      color: 0x8ea6ad,
      map: texLib.rock.map,
      roughness: 0.64,
      metalness: 0.12,
      flatShading: true,
    });

    this.kelpFoliageMat = new THREE.MeshStandardMaterial({
      color: 0x245e46,
      map: texLib.broadleafAtlas,
      roughness: 0.78,
      side: THREE.DoubleSide,
    });

    this.tatteredSailMat = new THREE.MeshStandardMaterial({
      color: 0x9c927e,
      roughness: 0.92,
      side: THREE.DoubleSide,
    });

    this.tsunamiFoamMat = new THREE.MeshPhysicalMaterial({
      color: 0x62e8ff,
      emissive: new THREE.Color(0x147a9e),
      emissiveIntensity: 0.48,
      roughness: 0.18,
      metalness: 0.08,
      clearcoat: 0.9,
      transparent: true,
      opacity: 0.84,
    });

    this.geyserSteamMat = new THREE.MeshStandardMaterial({
      color: 0xd4fbff,
      emissive: new THREE.Color(0x4ad8ff),
      emissiveIntensity: 0.85,
      roughness: 0.35,
      transparent: true,
      opacity: 0.78,
    });

    this.boxGeo = new THREE.BoxGeometry(1, 1, 1);
    this.cylGeo = new THREE.CylinderGeometry(1, 1, 1, 10);
    this.coneGeo = new THREE.ConeGeometry(1, 1, 8);
    this.torusRibGeo = new THREE.TorusGeometry(1, 0.09, 7, 16, Math.PI);
    this.cragCoralGeo = this.buildSculptedCoralGeo(31.7);
    this.clamShellGeo = this.buildFlutedClamValveGeo();
  }

  private buildSculptedCoralGeo(seed: number): THREE.BufferGeometry {
    const base = new THREE.IcosahedronGeometry(1, 2);
    const geo = base.index ? base.toNonIndexed() : base;
    if (geo !== base) base.dispose();
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const r = 1.0 + (ridge2D(vx * 2.8 + seed, vz * 2.8 + vy * 2.1, 2) - 0.4) * 0.36;
      pos.setXYZ(i, vx * r, vy * r, vz * r);
    }
    geo.computeVertexNormals();
    return geo;
  }

  private buildFlutedClamValveGeo(): THREE.BufferGeometry {
    const base = new THREE.SphereGeometry(1, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.5);
    const geo = base.toNonIndexed();
    base.dispose();
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const ang = Math.atan2(vz, vx);
      const flute = 1.0 + Math.sin(ang * 9.0) * 0.1;
      // Offset hinge toward -Z (`vz + 0.85`) so rotating X opens like a real clam jaw!
      pos.setXYZ(i, vx * flute, vy * 0.42, (vz + 0.85) * flute);
    }
    geo.computeVertexNormals();
    return geo;
  }

  public findNearestShipwreckSpawn(
    x: number,
    z: number,
    sampleCourseX: (z: number) => number,
    sampleGroundY?: (x: number, z: number) => number
  ): { x: number; y: number; z: number; yaw: number } {
    const clampedZ = Math.min(-8.0, z);
    const cx = sampleCourseX(clampedZ);
    const cxAhead = sampleCourseX(clampedZ - 5.0);
    const yaw = Math.atan2(-(cxAhead - cx), 5.0);
    const keepOffset = clamp(x - cx, -6.0, 6.0);
    const sx = cx + keepOffset;
    const baseGround = sampleGroundY ? sampleGroundY(sx, clampedZ) : 0;
    return {
      x: sx,
      y: baseGround + 0.95,
      z: clampedZ,
      yaw,
    };
  }

  public getHudStatus(carPos: THREE.Vector3, dataList: ShipwreckReefChunkData[]): string {
    for (const d of dataList) {
      for (const sw of d.shipwrecks) {
        const dx = carPos.x - sw.centerX;
        const dz = carPos.z - sw.centerZ;
        const lx = dx * sw.cosYaw - dz * sw.sinYaw;
        const lz = dx * sw.sinYaw + dz * sw.cosYaw;
        if (Math.abs(lx) < sw.halfWidth && Math.abs(lz) < sw.halfLength) {
          return carPos.y > 2.2
            ? 'SUNKEN GALLEON QUARTERDECK · BOWSPRIT LAUNCH!'
            : 'INSIDE SUNKEN GALLEON RIBS · WATCH CANNON DECK!';
        }
      }
      for (const ar of d.coralArches) {
        const dx = carPos.x - ar.centerX;
        const dz = carPos.z - ar.centerZ;
        const lx = dx * ar.cosYaw - dz * ar.sinYaw;
        const lz = dx * ar.sinYaw + dz * ar.cosYaw;
        if (Math.abs(lx) < ar.halfWidth && Math.abs(lz) < ar.halfSpanZ && carPos.y > 1.8) {
          return 'HIGH CORAL REEF ARCH · SAFE ABOVE TSUNAMI SURGE!';
        }
      }
    }
    return 'ABYSSAL SHIPWRECK GRAVEYARD · ANY REEF PATH OPEN · WATCH TSUNAMI SURGES';
  }

  // ===========================================================================
  // PURELY PROCEDURAL MESSY SHIPWRECK REEF CHUNK BUILDER
  // ===========================================================================

  public populateShipwreckReefChunk(
    chunkGroup: THREE.Group,
    chunkIndex: number,
    zStart: number,
    chunkLength: number,
    sampleCourseX: (z: number) => number,
    sampleGroundY: (x: number, z: number) => number,
    obstacles: WorldObstacle[],
    nextObstacleId: () => number,
    runSeed = 0,
    anchors?: CanopyAnchor[],
    rootAnchors?: RootAnchor[],
    nextAnchorId?: () => number,
    nextRootId?: () => number
  ): ShipwreckReefChunkData {
    const rng = mulberry32(((chunkIndex + 3072) * 2246822519 + runSeed * 3266489917) >>> 0);

    if (chunkIndex < 0) {
      this.scatterPerimeterCoralAndBones(chunkGroup, zStart, chunkLength, sampleCourseX, sampleGroundY, rng, []);
      return {
        chunkIndex,
        zStart,
        chunkLength,
        shipwrecks: [],
        coralArches: [],
        snappingClams: [],
        geysers: [],
        tsunamiWaves: [],
      };
    }

    const shipwrecks: DriveThroughShipwreck[] = [];
    const coralArches: CoralArchBridge[] = [];
    const snappingClams: GiantSnappingClam[] = [];
    const geysers: HydrothermalGeyserVent[] = [];
    const tsunamiWaves: TsunamiSurgeWave[] = [];
    const usedZones: Array<{ x: number; z: number; r: number }> = [];

    // 1. COLOSSAL SUNKEN WOODEN GALLEONS & IRONCLAD HULLS (`1 to 2` per chunk at procedural offsets & angles!)
    const numWrecks = 1 + (rng() < 0.65 ? 1 : 0);
    for (let w = 0; w < numWrecks; w++) {
      const zw = zStart - lerp(22.0, chunkLength - 22.0, (w + 0.2 + rng() * 0.55) / numWrecks);
      if (zw > -30.0) continue;
      const cx = sampleCourseX(zw);
      const roadYaw = Math.atan2(-(sampleCourseX(zw - 5.0) - sampleCourseX(zw + 5.0)), 10.0);
      const wx = cx + (rng() - 0.5) * 44.0;
      const yaw = roadYaw + (rng() - 0.5) * 0.36;

      if (usedZones.some((uz) => Math.hypot(uz.x - wx, uz.z - zw) < uz.r + 17.0)) continue;
      usedZones.push({ x: wx, z: zw, r: 17.5 });

      shipwrecks.push(
        this.buildDriveThroughGalleonWreck(
          chunkGroup,
          chunkIndex,
          wx,
          zw,
          yaw,
          rng,
          anchors,
          nextAnchorId
        )
      );
    }

    // 2. NATURAL CORAL-ENCRUSTED SEA-STONE ARCH BRIDGES (`1 to 2` per chunk, multi-try across the wide 96m reef!)
    const numArches = 1 + (rng() < 0.55 ? 1 : 0);
    for (let a = 0; a < numArches; a++) {
      for (let attempt = 0; attempt < 8; attempt++) {
        const za = zStart - lerp(20.0, chunkLength - 20.0, rng());
        if (za > -30.0) continue;
        const cx = sampleCourseX(za);
        const roadYaw = Math.atan2(-(sampleCourseX(za - 5.0) - sampleCourseX(za + 5.0)), 10.0);
        const ax = cx + (rng() - 0.5) * 58.0;

        if (!usedZones.some((uz) => Math.hypot(uz.x - ax, uz.z - za) < uz.r + 13.0)) {
          usedZones.push({ x: ax, z: za, r: 14.0 });
          coralArches.push(
            this.buildCoralSeaStoneArch(
              chunkGroup,
              chunkIndex,
              ax,
              za,
              roadYaw + (rng() - 0.5) * 0.25,
              rng,
              anchors,
              nextAnchorId
            )
          );
          break;
        }
      }
    }

    // 3. GIANT SNAPPING TRIDACNA REEF CLAMS (`2 to 3` per chunk, multi-try across the wide reef!)
    const numClams = 2 + Math.floor(rng() * 2);
    for (let c = 0; c < numClams; c++) {
      for (let attempt = 0; attempt < 6; attempt++) {
        const zc = zStart - lerp(12.0, chunkLength - 12.0, rng());
        if (zc > -28.0) continue;
        const cx = sampleCourseX(zc);
        const clamX = cx + (rng() - 0.5) * 66.0;
        if (!usedZones.some((uz) => Math.hypot(uz.x - clamX, uz.z - zc) < uz.r + 6.5)) {
          usedZones.push({ x: clamX, z: zc, r: 5.0 });
          snappingClams.push(
            this.createGiantSnappingClam(
              chunkGroup,
              chunkIndex * 4 + c,
              clamX,
              sampleGroundY(clamX, zc),
              zc,
              rng() * Math.PI * 2,
              rng
            )
          );
          break;
        }
      }
    }

    // 4. ERUPTING ABYSSAL HYDROTHERMAL STEAM GEYSERS (`2 to 4` per chunk, multi-try across the wide reef!)
    const numGeysers = 2 + Math.floor(rng() * 3);
    for (let g = 0; g < numGeysers; g++) {
      for (let attempt = 0; attempt < 6; attempt++) {
        const zg = zStart - lerp(10.0, chunkLength - 10.0, rng());
        if (zg > -26.0) continue;
        const cx = sampleCourseX(zg);
        const gx = cx + (rng() - 0.5) * 68.0;
        if (!usedZones.some((uz) => Math.hypot(uz.x - gx, uz.z - zg) < uz.r + 5.8)) {
          usedZones.push({ x: gx, z: zg, r: 4.2 });
          geysers.push(
            this.createHydrothermalGeyser(chunkGroup, gx, sampleGroundY(gx, zg), zg, rng)
          );
          break;
        }
      }
    }

    // 5. SWEEPING ROGUE TSUNAMI WHITEWATER SURGE-BORE (`1` per chunk sweeping low channels!)
    const zWave = zStart - lerp(32.0, chunkLength - 32.0, rng());
    if (zWave < -36.0) {
      tsunamiWaves.push(
        this.createTsunamiSurgeWave(chunkGroup, sampleCourseX(zWave), zWave, rng)
      );
    }

    // 6. MESSY CORAL TOWERS, SUNKEN ANCHORS, CHAINED SEA-MINES & LEVIATHAN WHALE RIBCAGES!
    const numCoralObs = 7 + Math.floor(rng() * 6);
    for (let k = 0; k < numCoralObs; k++) {
      const zk = zStart - lerp(8.0, chunkLength - 8.0, rng());
      if (zk > -26.0) continue;
      const cx = sampleCourseX(zk);
      const kx = cx + (rng() - 0.5) * 68.0;
      if (usedZones.some((uz) => Math.hypot(uz.x - kx, uz.z - zk) < uz.r + 6.5)) continue;
      usedZones.push({ x: kx, z: zk, r: 3.6 });

      this.buildCoralTowerOrAnchorObstacle(
        chunkGroup,
        chunkIndex,
        kx,
        sampleGroundY(kx, zk),
        zk,
        rng,
        obstacles,
        nextObstacleId,
        rootAnchors,
        nextRootId
      );
    }

    this.scatterPerimeterCoralAndBones(
      chunkGroup,
      zStart,
      chunkLength,
      sampleCourseX,
      sampleGroundY,
      rng,
      usedZones
    );

    return {
      chunkIndex,
      zStart,
      chunkLength,
      shipwrecks,
      coralArches,
      snappingClams,
      geysers,
      tsunamiWaves,
    };
  }

  // ===========================================================================
  // COLOSSAL DRIVE-THROUGH SUNKEN WOODEN GALLEONS & BOWSPRIT RAMPS
  // ===========================================================================

  private buildDriveThroughGalleonWreck(
    chunkGroup: THREE.Group,
    chunkIndex: number,
    centerX: number,
    centerZ: number,
    yaw: number,
    rng: () => number,
    anchors?: CanopyAnchor[],
    nextAnchorId?: () => number
  ): DriveThroughShipwreck {
    const halfWidth = lerp(6.6, 8.2, rng());
    const halfLength = lerp(16.0, 20.5, rng());
    const hasQuarterdeckRamp = rng() < 0.78;
    const deckHeight = 4.55;
    const rampSide = rng() < 0.5 ? -1 : 1;
    const hullMat = rng() < 0.68 ? this.rottingOakTimberMat : this.barnacleIronHullMat;

    const shipGrp = new THREE.Group();
    shipGrp.position.set(centerX, 0, centerZ);
    shipGrp.rotation.y = yaw;
    shipGrp.rotation.z = (rng() - 0.5) * 0.08; // Slight dramatic shipwreck list!

    // Keel timber floor plank deck (`y = 0.12m`)
    const keelDeck = new THREE.Mesh(this.boxGeo, hullMat);
    keelDeck.scale.set(halfWidth * 1.85, 0.32, halfLength * 2.0);
    keelDeck.position.set(0, -0.02, 0);
    keelDeck.receiveShadow = true;
    shipGrp.add(keelDeck);

    // Curved Oak Ship Ribs & Gunport Hull Strakes along both sides!
    const ribCount = 9;
    for (let r = 0; r < ribCount; r++) {
      const rz = lerp(-halfLength + 1.8, halfLength - 1.8, r / (ribCount - 1));
      for (const side of [-1, 1]) {
        const rib = new THREE.Mesh(this.boxGeo, hullMat);
        rib.scale.set(0.58, 7.6, 0.75);
        rib.position.set(side * (halfWidth - 0.4), 3.6, rz);
        rib.rotation.z = -side * 0.18;
        rib.castShadow = true;
        shipGrp.add(rib);

        // Protruding Rusted Broadside Cannon Barrels!
        if (r % 2 === 1) {
          const cannon = new THREE.Mesh(this.cylGeo, this.barnacleIronHullMat);
          cannon.scale.set(0.24, 1.85, 0.24);
          cannon.rotation.z = Math.PI * 0.5;
          cannon.position.set(side * (halfWidth + 0.55), 2.55, rz);
          shipGrp.add(cannon);
        }
      }
    }

    for (const side of [-1, 1]) {
      for (const plankY of [1.25, 3.35, 5.45]) {
        const strake = new THREE.Mesh(this.boxGeo, hullMat);
        strake.scale.set(0.42, 1.35, halfLength * 1.95);
        strake.position.set(side * (halfWidth - 0.2 + plankY * 0.08), plankY, 0);
        strake.rotation.z = -side * 0.15;
        strake.castShadow = true;
        shipGrp.add(strake);
      }

      // Glowing bioluminescent coral & barnacles crusting the outer hull!
      const hullCoral = new THREE.Mesh(
        this.cragCoralGeo,
        side > 0 ? this.coralMagentaMat : this.coralCyanBioMat
      );
      hullCoral.scale.set(1.45, 1.8, 3.6);
      hullCoral.position.set(side * (halfWidth + 0.5), 1.4, (rng() - 0.5) * 6.0);
      shipGrp.add(hullCoral);
    }

    // Towering Snapped Mainmast, Yardarm & Tattered Ghost-Sails!
    const mastH = lerp(17.5, 24.0, rng());
    const mast = new THREE.Mesh(this.cylGeo, this.rottingOakTimberMat);
    mast.scale.set(0.58, mastH, 0.58);
    mast.position.set(rampSide * (halfWidth * 0.55), mastH * 0.48, -1.5);
    mast.rotation.z = (rng() - 0.5) * 0.16;
    mast.castShadow = true;
    shipGrp.add(mast);

    const yardarm = new THREE.Mesh(this.cylGeo, this.rottingOakTimberMat);
    yardarm.scale.set(0.26, 13.5, 0.26);
    yardarm.rotation.z = Math.PI * 0.5 + (rng() - 0.5) * 0.24;
    yardarm.position.set(0, mastH * 0.68, -1.5);
    shipGrp.add(yardarm);

    const tornSail = new THREE.Mesh(this.boxGeo, this.tatteredSailMat);
    tornSail.scale.set(9.5, 5.2, 0.08);
    tornSail.position.set(0, mastH * 0.54, -1.3);
    tornSail.rotation.x = 0.22;
    shipGrp.add(tornSail);

    // Snapped Bowsprit Spar jutting forward from the prow (`-Z`)!
    const bowsprit = new THREE.Mesh(this.coneGeo, this.rottingOakTimberMat);
    bowsprit.scale.set(0.62, 10.5, 0.62);
    bowsprit.rotation.x = -Math.PI * 0.36;
    bowsprit.position.set(0, deckHeight + 1.8, -halfLength - 3.2);
    shipGrp.add(bowsprit);

    // Optional Collapsed Quarterdeck Plank Ramp (`0m -> +4.55m`) inside one half of the galleon!
    if (hasQuarterdeckRamp) {
      const rampW = halfWidth * 0.85;
      const rampX = rampSide * (halfWidth * 0.44);
      const rampLen = halfLength * 0.92;
      const pitch = Math.atan2(deckHeight, rampLen);

      const plankRamp = new THREE.Mesh(this.boxGeo, hullMat);
      plankRamp.scale.set(rampW, 0.48, Math.hypot(rampLen, deckHeight));
      plankRamp.position.set(rampX, deckHeight * 0.5, halfLength * 0.44);
      plankRamp.rotation.x = pitch;
      plankRamp.castShadow = true;
      plankRamp.receiveShadow = true;
      shipGrp.add(plankRamp);

      const foreDeck = new THREE.Mesh(this.boxGeo, hullMat);
      foreDeck.scale.set(rampW, 0.55, halfLength * 0.95);
      foreDeck.position.set(rampX, deckHeight - 0.24, -halfLength * 0.48);
      foreDeck.castShadow = true;
      foreDeck.receiveShadow = true;
      shipGrp.add(foreDeck);
    }

    if (anchors && nextAnchorId) {
      anchors.push({
        id: nextAnchorId(),
        chunkIndex,
        position: new THREE.Vector3(centerX, mastH * 0.64, centerZ),
        branchTangent: new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)),
        trailCenterBelow: new THREE.Vector3(centerX, 0.15, centerZ),
        trailHalfWidth: halfWidth,
        preferredArchetype: 'CURTAIN',
      });
    }

    chunkGroup.add(shipGrp);

    return {
      centerX,
      centerZ,
      yaw,
      cosYaw: Math.cos(yaw),
      sinYaw: Math.sin(yaw),
      halfWidth,
      halfLength,
      hasQuarterdeckRamp,
      deckHeight,
      rampSide,
    };
  }

  // ===========================================================================
  // NATURAL CORAL-ENCRUSTED SEA-STONE ARCH BRIDGES & WHALE RIBCAGES
  // ===========================================================================

  private buildCoralSeaStoneArch(
    chunkGroup: THREE.Group,
    chunkIndex: number,
    centerX: number,
    centerZ: number,
    yaw: number,
    rng: () => number,
    anchors?: CanopyAnchor[],
    nextAnchorId?: () => number
  ): CoralArchBridge {
    const halfWidth = lerp(4.6, 6.2, rng());
    const halfSpanZ = lerp(18.5, 23.0, rng());
    const peakHeight = lerp(4.4, 5.4, rng());

    const grp = new THREE.Group();
    grp.position.set(centerX, 0, centerZ);
    grp.rotation.y = yaw;

    const segs = 10;
    const spanLen = halfSpanZ * 2.0;
    const segLen = spanLen / segs;

    for (let i = 0; i < segs; i++) {
      const u0 = i / segs;
      const u1 = (i + 1) / segs;
      const uMid = (u0 + u1) * 0.5;
      const y0 = peakHeight * Math.sin(Math.PI * u0);
      const y1 = peakHeight * Math.sin(Math.PI * u1);
      const yMid = (y0 + y1) * 0.5;
      const zMid = lerp(halfSpanZ, -halfSpanZ, uMid);
      const pitch = Math.atan2(y1 - y0, segLen);

      const archSeg = new THREE.Mesh(this.boxGeo, this.seaStoneArchMat);
      archSeg.scale.set(halfWidth * 2.0, 0.85, Math.hypot(segLen, y1 - y0) + 0.35);
      archSeg.position.set(0, yMid - 0.38, zMid);
      archSeg.rotation.x = pitch;
      archSeg.castShadow = true;
      archSeg.receiveShadow = true;
      grp.add(archSeg);

      if (i % 2 === 0) {
        const side = i % 4 === 0 ? -1 : 1;
        const coral = new THREE.Mesh(
          this.cragCoralGeo,
          i % 4 === 0 ? this.coralCyanBioMat : this.coralAmberMat
        );
        coral.scale.set(1.15, 1.25, 1.35);
        coral.position.set(side * (halfWidth - 0.25), yMid + 0.55, zMid);
        grp.add(coral);
      }
    }

    // Leviathan Whale-Ribcage Arches crowning the stone bridge!
    for (let r = -2; r <= 2; r++) {
      const rib = new THREE.Mesh(this.torusRibGeo, this.whaleBoneMat);
      rib.scale.set(halfWidth + 0.4, 4.6, 3.2);
      rib.position.set(0, peakHeight - 0.4, r * 3.8);
      rib.castShadow = true;
      grp.add(rib);
    }

    if (anchors && nextAnchorId && rng() < 0.7) {
      anchors.push({
        id: nextAnchorId(),
        chunkIndex,
        position: new THREE.Vector3(centerX, peakHeight + 3.6, centerZ),
        branchTangent: new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)),
        trailCenterBelow: new THREE.Vector3(centerX, peakHeight, centerZ),
        trailHalfWidth: halfWidth,
        preferredArchetype: 'STRIKER',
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
      halfSpanZ,
      peakHeight,
    };
  }

  // ===========================================================================
  // DYNAMIC 240Hz HAZARDS: SNAPPING GIANT CLAMS, GEYSERS & TSUNAMI SURGES
  // ===========================================================================

  private createGiantSnappingClam(
    chunkGroup: THREE.Group,
    id: number,
    x: number,
    groundY: number,
    z: number,
    yaw: number,
    rng: () => number
  ): GiantSnappingClam {
    const radius = lerp(2.8, 3.5, rng());
    const root = new THREE.Group();
    root.position.set(x, groundY + 0.1, z);
    root.rotation.y = yaw;

    // Lower fluted shell embedded in coral sandbar
    const lowerValve = new THREE.Mesh(this.clamShellGeo, this.clamShellMat);
    lowerValve.scale.set(radius, -radius * 0.72, radius);
    lowerValve.position.set(0, 0.35, -radius * 0.82);
    lowerValve.receiveShadow = true;
    root.add(lowerValve);

    // Glowing Iridescent Pearl inside the clam!
    const pearlMat = new THREE.MeshStandardMaterial({
      color: 0xfff4fc,
      emissive: new THREE.Color(0x5ae8ff),
      emissiveIntensity: 1.4,
      roughness: 0.1,
      metalness: 0.2,
    });
    const pearl = new THREE.Mesh(this.cragCoralGeo, pearlMat);
    pearl.scale.set(0.85, 0.85, 0.85);
    pearl.position.set(0, 0.78, 0);
    root.add(pearl);

    // Hinged Upper Fluted Clam Jaw!
    const upperValvePivot = new THREE.Group();
    upperValvePivot.position.set(0, 0.42, -radius * 0.82);

    const upperValve = new THREE.Mesh(this.clamShellGeo, this.clamShellMat);
    upperValve.scale.set(radius, radius * 0.85, radius);
    upperValve.castShadow = true;
    upperValvePivot.add(upperValve);
    root.add(upperValvePivot);

    chunkGroup.add(root);

    return {
      id,
      x,
      z,
      yaw,
      radius,
      state: 'OPEN_BASKING',
      timer: rng() * 3.5,
      cycleDelay: lerp(3.8, 6.4, rng()),
      openAngle: 0.86,
      shockwaveAge: 99,
      upperValvePivot,
      pearlMat,
    };
  }

  private createHydrothermalGeyser(
    chunkGroup: THREE.Group,
    x: number,
    groundY: number,
    z: number,
    rng: () => number
  ): HydrothermalGeyserVent {
    const radius = lerp(2.1, 2.9, rng());
    const root = new THREE.Group();
    root.position.set(x, groundY, z);

    const chimney = new THREE.Mesh(this.coneGeo, this.seaStoneArchMat);
    chimney.scale.set(radius, 1.55, radius);
    chimney.position.set(0, 0.55, 0);
    root.add(chimney);

    const glowRim = new THREE.Mesh(this.cylGeo, this.coralCyanBioMat);
    glowRim.scale.set(radius * 0.52, 0.45, radius * 0.52);
    glowRim.position.set(0, 1.15, 0);
    root.add(glowRim);

    const plumeGroup = new THREE.Group();
    for (let p = 0; p < 4; p++) {
      const puff = new THREE.Mesh(this.coneGeo, this.geyserSteamMat);
      puff.scale.set(radius * (0.65 + p * 0.25), 4.5, radius * (0.65 + p * 0.25));
      puff.position.set(0, 2.5 + p * 2.8, 0);
      puff.rotation.x = Math.PI;
      plumeGroup.add(puff);
    }
    root.add(plumeGroup);
    chunkGroup.add(root);

    return {
      x,
      z,
      radius,
      period: lerp(5.2, 7.6, rng()),
      phase: rng() * 6.28,
      erupting: false,
      warning: false,
      plumeGroup,
    };
  }

  private createTsunamiSurgeWave(
    chunkGroup: THREE.Group,
    baseCenterX: number,
    zCenter: number,
    rng: () => number
  ): TsunamiSurgeWave {
    const halfLengthZ = lerp(9.5, 13.5, rng());
    const waveGroup = new THREE.Group();
    waveGroup.position.set(baseCenterX, 0.1, zCenter);

    // Towering curling rogue whitewater wall!
    const crest = new THREE.Mesh(this.boxGeo, this.tsunamiFoamMat);
    crest.scale.set(5.4, 2.85, halfLengthZ * 2.0);
    crest.position.set(0, 1.35, 0);
    waveGroup.add(crest);

    for (let f = -3; f <= 3; f++) {
      const foam = new THREE.Mesh(this.cragCoralGeo, this.geyserSteamMat);
      foam.scale.set(1.85, 1.15, 2.4);
      foam.position.set(0, 2.75, f * (halfLengthZ * 0.28));
      waveGroup.add(foam);
    }

    chunkGroup.add(waveGroup);

    return {
      zCenter,
      halfLengthZ,
      sweepRangeX: 38.0,
      baseCenterX,
      speed: lerp(0.55, 0.85, rng()),
      phase: rng() * Math.PI * 2,
      currentX: baseCenterX,
      dirSign: 1,
      waveGroup,
    };
  }

  private buildCoralTowerOrAnchorObstacle(
    chunkGroup: THREE.Group,
    chunkIndex: number,
    x: number,
    groundY: number,
    z: number,
    rng: () => number,
    obstacles: WorldObstacle[],
    nextObstacleId: () => number,
    rootAnchors?: RootAnchor[],
    nextRootId?: () => number
  ): void {
    const grp = new THREE.Group();
    grp.position.set(x, groundY, z);

    const isAnchor = rng() < 0.34;
    const rad = isAnchor ? 1.35 : lerp(1.55, 2.85, rng());
    const h = isAnchor ? 6.8 : lerp(4.2, 9.5, rng());

    if (isAnchor) {
      // Giant Rusted Naval Ship Anchor wedged into the reef!
      grp.rotation.set(0.28, rng() * Math.PI * 2, (rng() - 0.5) * 0.35);
      const shank = new THREE.Mesh(this.cylGeo, this.barnacleIronHullMat);
      shank.scale.set(0.38, h, 0.38);
      shank.position.set(0, h * 0.45, 0);
      shank.castShadow = true;
      grp.add(shank);

      const flukeArm = new THREE.Mesh(this.torusRibGeo, this.barnacleIronHullMat);
      flukeArm.scale.set(2.4, 1.8, 2.2);
      flukeArm.rotation.z = Math.PI;
      flukeArm.position.set(0, 2.1, 0);
      grp.add(flukeArm);
    } else {
      const mat =
        rng() < 0.36
          ? this.coralMagentaMat
          : rng() < 0.72
          ? this.coralCyanBioMat
          : this.coralAmberMat;
      for (let b = 0; b < 3; b++) {
        const lobe = new THREE.Mesh(this.cragCoralGeo, b === 0 ? this.seaStoneArchMat : mat);
        const lr = rad * (b === 0 ? 1.0 : 0.78);
        lobe.scale.set(lr, b === 0 ? h * 0.45 : lr * 1.15, lr);
        lobe.position.set((b - 1) * 0.65, b === 0 ? h * 0.22 : h * 0.48 + b * 0.75, 0);
        lobe.castShadow = true;
        grp.add(lobe);
      }

      // Swaying Giant Kelp fronds rising from coral pillar
      const kelp = new THREE.Mesh(this.coneGeo, this.kelpFoliageMat);
      kelp.scale.set(0.95, 5.2, 0.95);
      kelp.position.set(0, h * 0.65 + 2.2, 0);
      grp.add(kelp);
    }

    chunkGroup.add(grp);

    obstacles.push({
      id: nextObstacleId(),
      chunkIndex,
      kind: 'boulder',
      position: new THREE.Vector3(x, groundY, z),
      radius: rad * 0.85,
      height: h,
      canShearVine: true,
    });

    if (rootAnchors && nextRootId && rng() < 0.35) {
      rootAnchors.push({
        id: nextRootId(),
        chunkIndex,
        position: new THREE.Vector3(x, groundY + 0.2, z),
        reachTargetPos: new THREE.Vector3(x + (rng() - 0.5) * 9.0, groundY + 0.6, z - 4.5),
      });
    }
  }

  private scatterPerimeterCoralAndBones(
    chunkGroup: THREE.Group,
    zStart: number,
    chunkLength: number,
    sampleCourseX: (z: number) => number,
    sampleGroundY: (x: number, z: number) => number,
    rng: () => number,
    usedZones: Array<{ x: number; z: number; r: number }>
  ): void {
    for (let i = 0; i < 12; i++) {
      const z = zStart - rng() * chunkLength;
      const cx = sampleCourseX(z);
      const side = i % 2 === 0 ? -1 : 1;
      const x = cx + side * lerp(38.0, 62.0, rng());
      if (usedZones.some((uz) => Math.hypot(uz.x - x, uz.z - z) < uz.r + 6.0)) continue;

      const y = sampleGroundY(x, z);
      const spire = new THREE.Mesh(
        this.cragCoralGeo,
        i % 3 === 0 ? this.seaStoneArchMat : i % 3 === 1 ? this.coralMagentaMat : this.coralCyanBioMat
      );
      const r = lerp(2.8, 6.2, rng());
      const h = lerp(6.0, 16.5, rng());
      spire.scale.set(r, h * 0.5, r);
      spire.position.set(x, y + h * 0.35, z);
      spire.rotation.y = rng() * Math.PI * 2;
      spire.castShadow = true;
      chunkGroup.add(spire);
    }
  }

  // ===========================================================================
  // LIVE ANIMATION, HEIGHT OVERRIDES, FORCES & 240Hz COLLISIONS
  // ===========================================================================

  public updateShipwreckReefChunk(
    data: ShipwreckReefChunkData,
    elapsed: number,
    dt: number,
    vehiclePos?: THREE.Vector3
  ): void {
    this.tsunamiHitCooldown = Math.max(0, this.tsunamiHitCooldown - dt);
    this.geyserLaunchCooldown = Math.max(0, this.geyserLaunchCooldown - dt);
    this.hullBumpCooldown = Math.max(0, this.hullBumpCooldown - dt);

    // 1. Update Giant Snapping Tridacna Clams!
    for (let i = 0; i < data.snappingClams.length; i++) {
      const cl = data.snappingClams[i];
      cl.timer += dt;
      if (cl.shockwaveAge < 2.0) cl.shockwaveAge += dt;

      const carNear =
        vehiclePos !== undefined && Math.hypot(vehiclePos.x - cl.x, vehiclePos.z - cl.z) < 18.0;

      if (cl.state === 'OPEN_BASKING') {
        cl.openAngle = 0.86 + Math.sin(elapsed * 2.0 + cl.id) * 0.04;
        cl.pearlMat.emissiveIntensity = 1.4;
        if (carNear || cl.timer > cl.cycleDelay) {
          cl.state = 'TREMBLING_HINGE';
          cl.timer = 0;
        }
      } else if (cl.state === 'TREMBLING_HINGE') {
        cl.openAngle = 0.82 + Math.sin(elapsed * 44.0) * 0.06;
        cl.pearlMat.emissiveIntensity = 2.6;
        if (cl.timer >= 0.88) {
          cl.state = 'SNAPPING_SHUT';
          cl.timer = 0;
        }
      } else if (cl.state === 'SNAPPING_SHUT') {
        const u = clamp(cl.timer / 0.24, 0, 1);
        cl.openAngle = lerp(0.82, 0.02, u * u);
        if (u >= 1.0) {
          cl.state = 'CLAMPED_CLOSED';
          cl.timer = 0;
          cl.shockwaveAge = 0.0;
          const hitCar =
            vehiclePos !== undefined &&
            Math.hypot(vehiclePos.x - cl.x, vehiclePos.z - cl.z) < cl.radius + 1.5;
          this.onClamSnapShut?.(new THREE.Vector3(cl.x, 1.0, cl.z), hitCar);
        }
      } else if (cl.state === 'CLAMPED_CLOSED') {
        cl.openAngle = 0.02;
        cl.pearlMat.emissiveIntensity = 0.4;
        if (cl.timer >= 2.6) {
          cl.state = 'OPEN_BASKING';
          cl.timer = 0;
        }
      }

      cl.upperValvePivot.rotation.x = -cl.openAngle;
    }

    // 2. Update Abyssal Hydrothermal Steam Geysers!
    for (let i = 0; i < data.geysers.length; i++) {
      const gy = data.geysers[i];
      const u = ((elapsed + gy.phase) % gy.period) / gy.period;
      gy.warning = u >= 0.48 && u < 0.62;
      gy.erupting = u >= 0.62 && u < 0.92;

      if (gy.erupting) {
        gy.plumeGroup.visible = true;
        const pulse = 0.88 + Math.sin(elapsed * 26.0 + i) * 0.16;
        gy.plumeGroup.scale.set(pulse, 1.15 + Math.sin(elapsed * 18.0) * 0.2, pulse);
      } else if (gy.warning) {
        gy.plumeGroup.visible = true;
        gy.plumeGroup.scale.set(0.45, 0.22, 0.45);
      } else {
        gy.plumeGroup.visible = false;
      }
    }

    // 3. Update Sweeping Rogue Tsunami Whitewater Surge-Bores!
    for (let i = 0; i < data.tsunamiWaves.length; i++) {
      const tw = data.tsunamiWaves[i];
      const ph = elapsed * tw.speed + tw.phase;
      tw.currentX = tw.baseCenterX + Math.sin(ph) * tw.sweepRangeX;
      tw.dirSign = Math.cos(ph) >= 0 ? 1 : -1;
      tw.waveGroup.position.x = tw.currentX;
    }
  }

  public sampleHeightInChunk(
    data: ShipwreckReefChunkData,
    x: number,
    z: number,
    baseGroundY: number,
    referenceY?: number
  ): { height: number; waterDepth: number } {
    const refY = referenceY ?? 100.0;
    let bestH = baseGroundY;
    let waterDepth = 0;

    // 1. Coral-Encrusted Natural Sea-Stone Arch Bridges (`0m -> +peakHeight -> 0m`)
    for (let i = 0; i < data.coralArches.length; i++) {
      const ar = data.coralArches[i];
      const dx = x - ar.centerX;
      const dz = z - ar.centerZ;
      const lx = dx * ar.cosYaw - dz * ar.sinYaw;
      const lz = dx * ar.sinYaw + dz * ar.cosYaw;

      if (Math.abs(lx) <= ar.halfWidth - 0.3 && Math.abs(lz) <= ar.halfSpanZ) {
        const u = clamp((ar.halfSpanZ - lz) / (ar.halfSpanZ * 2.0), 0, 1);
        const archH = baseGroundY + ar.peakHeight * Math.sin(Math.PI * u);
        if (archH - baseGroundY < 1.75 || refY >= archH - 1.55) {
          bestH = Math.max(bestH, archH);
        }
      }
    }

    // 2. Drive-Through Sunken Galleon Hulls (`keel floor + +4.55m quarterdeck/bowsprit ramp!`)
    for (let i = 0; i < data.shipwrecks.length; i++) {
      const sw = data.shipwrecks[i];
      const dx = x - sw.centerX;
      const dz = z - sw.centerZ;
      const lx = dx * sw.cosYaw - dz * sw.sinYaw;
      const lz = dx * sw.sinYaw + dz * sw.cosYaw;

      if (Math.abs(lx) <= sw.halfWidth - 0.45 && Math.abs(lz) <= sw.halfLength + 0.5) {
        let h = Math.max(baseGroundY, 0.14);
        if (sw.hasQuarterdeckRamp && lx * sw.rampSide >= 0.0) {
          if (lz > 0) {
            const u = clamp((sw.halfLength * 0.9 - lz) / (sw.halfLength * 0.9), 0, 1);
            const rH = 0.14 + u * sw.deckHeight;
            if (rH < 1.65 || refY >= rH - 1.5) h = Math.max(h, rH);
          } else if (refY >= sw.deckHeight - 1.5) {
            h = 0.14 + sw.deckHeight;
          }
        }
        bestH = Math.max(bestH, h);
      }
    }

    // 3. Giant Open Clam Pearl Ramp (when open!)
    for (let i = 0; i < data.snappingClams.length; i++) {
      const cl = data.snappingClams[i];
      const dist = Math.hypot(x - cl.x, z - cl.z);
      if (dist < cl.radius * 0.95) {
        const dome = (1.0 - dist / (cl.radius * 0.95)) * (cl.openAngle > 0.35 ? 0.95 : 1.85);
        bestH = Math.max(bestH, baseGroundY + dome);
      }
    }

    // 4. Sweeping Tsunami Surge Wave Water Depth (`low channels only!`)
    for (let i = 0; i < data.tsunamiWaves.length; i++) {
      const tw = data.tsunamiWaves[i];
      if (
        bestH < 2.2 &&
        Math.abs(x - tw.currentX) < 3.4 &&
        Math.abs(z - tw.zCenter) < tw.halfLengthZ
      ) {
        waterDepth = Math.max(waterDepth, 0.42);
      }
    }

    return { height: bestH, waterDepth };
  }

  public sampleReefForcesInChunk(
    data: ShipwreckReefChunkData,
    carPos: THREE.Vector3,
    outForce: THREE.Vector3
  ): boolean {
    let applied = false;

    // 1. Erupting Abyssal Hydrothermal Steam Geysers -> Upward Hydro-Launch!
    for (let i = 0; i < data.geysers.length; i++) {
      const gy = data.geysers[i];
      if (gy.erupting && carPos.y < 9.5) {
        const d = Math.hypot(carPos.x - gy.x, carPos.z - gy.z);
        if (d < gy.radius * 1.25) {
          const strength = 1.0 - d / (gy.radius * 1.25);
          outForce.y += 32000.0 * strength;
          applied = true;
          if (this.geyserLaunchCooldown <= 0) {
            this.geyserLaunchCooldown = 0.9;
            this.onGeyserHydroLaunch?.(carPos.clone());
          }
        }
      }
    }

    // 2. Sweeping Rogue Tsunami Whitewater Surge-Bore -> Lateral Hydro-Push!
    for (let i = 0; i < data.tsunamiWaves.length; i++) {
      const tw = data.tsunamiWaves[i];
      if (
        carPos.y < 2.6 &&
        Math.abs(carPos.x - tw.currentX) < 3.8 &&
        Math.abs(carPos.z - tw.zCenter) < tw.halfLengthZ
      ) {
        outForce.x += tw.dirSign * 21500.0;
        outForce.y += 4200.0;
        applied = true;
        if (this.tsunamiHitCooldown <= 0) {
          this.tsunamiHitCooldown = 0.85;
          this.onTsunamiWaveSurgeHit?.(carPos.clone());
        }
      }
    }

    // 3. Snapping Giant Tridacna Clam Hydro-Shockwave!
    for (let i = 0; i < data.snappingClams.length; i++) {
      const cl = data.snappingClams[i];
      if (cl.shockwaveAge >= 0 && cl.shockwaveAge < 0.5) {
        const dx = carPos.x - cl.x;
        const dz = carPos.z - cl.z;
        const d = Math.hypot(dx, dz);
        if (d < 13.0) {
          const atten = (1.0 - d / 13.0) * (1.0 - cl.shockwaveAge / 0.5);
          const invD = d > 0.25 ? 1.0 / d : 0;
          outForce.addScaledVector(
            this._tmpVec.set(dx * invD, 0.45, dz * invD),
            22000.0 * atten
          );
          applied = true;
        }
      }
    }

    return applied;
  }

  public resolveCollisionsInChunk(
    data: ShipwreckReefChunkData,
    pos: THREE.Vector3,
    vel: THREE.Vector3,
    carRadius = 1.95
  ): void {
    // 1. Sunken Galleon Hull Rib Side-Walls (hollow interior wide open fore & aft!)
    for (let i = 0; i < data.shipwrecks.length; i++) {
      const sw = data.shipwrecks[i];
      const dx = pos.x - sw.centerX;
      const dz = pos.z - sw.centerZ;
      const lx = dx * sw.cosYaw - dz * sw.sinYaw;
      const lz = dx * sw.sinYaw + dz * sw.cosYaw;

      if (Math.abs(lz) > sw.halfLength || pos.y > 7.2) continue;

      for (const side of [-1, 1]) {
        const wallX = side * (sw.halfWidth - 0.35);
        const distToWall = Math.abs(lx - wallX);
        const minClear = 0.55 + carRadius * 0.72;
        if (distToWall < minClear) {
          const pushSign = lx < wallX ? -1 : 1;
          const pen = minClear - distToWall;
          const wx = pushSign * sw.cosYaw;
          const wz = -pushSign * sw.sinYaw;
          pos.x += wx * pen;
          pos.z += wz * pen;

          const vn = vel.x * wx + vel.z * wz;
          if (vn < 0) {
            vel.x -= 1.25 * vn * wx;
            vel.z -= 1.25 * vn * wz;
          }
          if (this.hullBumpCooldown <= 0) {
            this.hullBumpCooldown = 0.45;
            this.onShipwreckHullBump?.(pos.clone());
          }
        }
      }
    }

    // 2. Clamped-Shut Giant Clam Shell Deflection
    for (let i = 0; i < data.snappingClams.length; i++) {
      const cl = data.snappingClams[i];
      if (cl.state === 'CLAMPED_CLOSED' && pos.y < 2.8) {
        const dx = pos.x - cl.x;
        const dz = pos.z - cl.z;
        const d = Math.hypot(dx, dz);
        const minD = cl.radius + carRadius * 0.55;
        if (d < minD && d > 0.01) {
          const nx = dx / d;
          const nz = dz / d;
          pos.x += nx * (minD - d);
          pos.z += nz * (minD - d);
          const vn = vel.x * nx + vel.z * nz;
          if (vn < 0) {
            vel.x -= 1.35 * vn * nx;
            vel.z -= 1.35 * vn * nz;
          }
        }
      }
    }
  }
}
