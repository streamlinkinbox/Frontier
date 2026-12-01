import * as THREE from 'three';
import { clamp, fbm2D, lerp, mulberry32, ridge2D, smoothstep } from '../math/noise';
import { ProceduralTextureLibrary } from '../graphics/proceduralTextures';
import { WorldObstacle } from './trailCorridor';

export type GolemSmashPhase =
  | 'TRACKING_WINDUP'
  | 'OVERHEAD_SLAM'
  | 'CRATER_EMBEDDED'
  | 'CLUB_SWEEP_LIFT';

export interface IceGolemInstance {
  golemIndex: number;
  baseX: number;
  baseZ: number;
  baseYaw: number;
  liveYaw: number;
  cyclePeriod: number;
  phaseOffset: number;
  phase: GolemSmashPhase;

  // Live world-space club-head impact state (updated every frame!)
  clubHeadWorldPos: THREE.Vector3;
  clubHeadPrevPos: THREE.Vector3;
  clubVelWorld: THREE.Vector3;
  clubStrikeRadius: number;

  // Dynamic Ice-Sheet Crater smashed open by the club!
  craterX: number;
  craterZ: number;
  craterRadius: number;
  craterBreakAmount: number; // 0 = intact seamless glacial ice, 1 = shattered crater + heaved floe lips!
  shockwaveAge: number; // 0..0.75s active radial slam shockwave!
  slammedThisCycle: boolean;
  roaredThisCycle: boolean;

  // Articulated 3D Hierarchical Snowman-Golem Rig
  rootGroup: THREE.Group;
  lowerSnowSphere: THREE.Group;
  torsoGroup: THREE.Group;
  headGroup: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  clubHeadLocalMarker: THREE.Object3D;
  eyeLeftMat: THREE.MeshStandardMaterial;
  eyeRightMat: THREE.MeshStandardMaterial;

  // Dynamic Ice-Shatter Crater Visuals on the Glacier Floor
  craterGroup: THREE.Group;
  warningRingMesh: THREE.Mesh;
  warningRingMat: THREE.MeshBasicMaterial;
  shatterWaterDisc: THREE.Mesh;
  heavedFloePivots: THREE.Group[];
  eruptedSpikes: THREE.Mesh[];
  radialCrackLines: THREE.Mesh[];
}

export interface FrostBypassBridge {
  xCenter: number;
  halfWidth: number;
  zAft: number; // closer to 0
  zFore: number; // more negative Z
  peakY: number;
}

export interface RollingSnowBoulder {
  zHome: number;
  laneSweepAmpX: number;
  centerX: number;
  freq: number;
  phase: number;
  radius: number;
  liveX: number;
  liveY: number;
  liveZ: number;
  liveVelX: number;
  mesh: THREE.Group;
}

export interface IceGolemGlacierChunkData {
  chunkIndex: number;
  zStart: number;
  chunkLength: number;
  golems: IceGolemInstance[];
  bypassBridges: FrostBypassBridge[];
  snowBoulders: RollingSnowBoulder[];
}

export const GLACIER_LAKE_Y = 0.0;
export const CRATER_WATER_Y = -1.45;
export const GOLEM_BASE_RADIUS = 4.65;

export class IceGolemGlacierBuilder {
  private packedSnowMat: THREE.MeshStandardMaterial;
  private blueGlacierIceMat: THREE.MeshPhysicalMaterial;
  private lakeSheetIceMat: THREE.MeshPhysicalMaterial;
  private crystalSpikeMat: THREE.MeshPhysicalMaterial;
  private subGlacialWaterMat: THREE.MeshStandardMaterial;
  private coalObsidianMat: THREE.MeshStandardMaterial;
  private carrotAmberIceMat: THREE.MeshStandardMaterial;
  private frozenTimberMat: THREE.MeshStandardMaterial;
  private frostBridgeMat: THREE.MeshStandardMaterial;
  private frostCoreGlowMat: THREE.MeshStandardMaterial;

  private sphereGeo: THREE.SphereGeometry;
  private cragTorsoGeo: THREE.BufferGeometry;
  private cragSkullGeo: THREE.BufferGeometry;
  private cragBoulderGeo: THREE.BufferGeometry;
  private dodecaGeo: THREE.DodecahedronGeometry;
  private icicleConeGeo: THREE.ConeGeometry;
  private cylGeo: THREE.CylinderGeometry;
  private boxGeo: THREE.BoxGeometry;
  private ringGeo: THREE.RingGeometry;
  private discGeo: THREE.CircleGeometry;

  private _dummy = new THREE.Object3D();
  private _tmpVec = new THREE.Vector3();

  // Audio / Particle / HUD Callbacks wired in `src/main.ts`
  public onGolemWindupRoar: ((golemPos: THREE.Vector3) => void) | null = null;
  public onIceSheetShatterSlam: ((craterPos: THREE.Vector3) => void) | null = null;
  public onVehicleClubSmashed: ((hitPos: THREE.Vector3) => void) | null = null;
  public onGolemBodyBump: ((hitPos: THREE.Vector3) => void) | null = null;
  public onSnowBoulderHit: ((hitPos: THREE.Vector3) => void) | null = null;

  private clubHitCooldown = 0;
  private bodyHitCooldown = 0;
  private shockwaveHitCooldown = 0;
  private boulderHitCooldown = 0;

  constructor(texLib: ProceduralTextureLibrary) {
    // Crisp glittery packed snowman-golem snow with subtle ice normal detail
    this.packedSnowMat = new THREE.MeshStandardMaterial({
      color: 0xeef7ff,
      map: texLib.rock.map,
      normalMap: texLib.rock.normalMap,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 0.62,
      metalness: 0.06,
      emissive: new THREE.Color(0x16324a),
      emissiveIntensity: 0.22,
    });

    // Translucent cyan-blue glacial armor & giant war-club ice!
    this.blueGlacierIceMat = new THREE.MeshPhysicalMaterial({
      color: 0x7fd8ff,
      emissive: new THREE.Color(0x0d4f78),
      emissiveIntensity: 0.36,
      roughness: 0.14,
      metalness: 0.08,
      transmission: 0.32,
      thickness: 1.8,
      ior: 1.31,
      clearcoat: 0.9,
      clearcoatRoughness: 0.12,
    });

    // Specular mirror-like frozen glacial highway sheet (`similar to GLACIAL_ICE`)!
    this.lakeSheetIceMat = new THREE.MeshPhysicalMaterial({
      color: 0x8ad4f5,
      normalMap: texLib.rock.normalMap,
      normalScale: new THREE.Vector2(0.28, 0.28),
      emissive: new THREE.Color(0x0a2e4a),
      emissiveIntensity: 0.26,
      roughness: 0.12,
      metalness: 0.12,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      reflectivity: 0.92,
    });

    // Razor-sharp glowing icicle spikes on the Golem's club & shattered craters
    this.crystalSpikeMat = new THREE.MeshPhysicalMaterial({
      color: 0xd6f6ff,
      emissive: new THREE.Color(0x2ca8e6),
      emissiveIntensity: 0.45,
      roughness: 0.1,
      metalness: 0.1,
      clearcoat: 1.0,
    });

    // Deep dark-arctic water exposed when the Golem smashes the ice sheet open!
    this.subGlacialWaterMat = new THREE.MeshStandardMaterial({
      color: 0x061e30,
      emissive: new THREE.Color(0x062942),
      emissiveIntensity: 0.35,
      roughness: 0.16,
      metalness: 0.35,
    });

    // Giant coal buttons, jagged snowman fang grin & cracked obsidian stovepipe crown!
    this.coalObsidianMat = new THREE.MeshStandardMaterial({
      color: 0x171b22,
      roughness: 0.48,
      metalness: 0.32,
    });

    // Glowing frozen amber-orange icicle "carrot" spear nose!
    this.carrotAmberIceMat = new THREE.MeshStandardMaterial({
      color: 0xff7b1c,
      emissive: new THREE.Color(0xd94e00),
      emissiveIntensity: 0.48,
      roughness: 0.24,
      metalness: 0.08,
    });

    // Ancient frost-rimed timber log arms & club handle
    this.frozenTimberMat = new THREE.MeshStandardMaterial({
      color: 0x4b3b30,
      map: texLib.bark.map,
      normalMap: texLib.bark.normalMap,
      roughness: 0.82,
      metalness: 0.05,
    });

    // Packed snow & blue-ice elevated flank arch bridge
    this.frostBridgeMat = new THREE.MeshStandardMaterial({
      color: 0xc8e8ff,
      map: texLib.rock.map,
      normalMap: texLib.rock.normalMap,
      roughness: 0.38,
      metalness: 0.08,
      emissive: new THREE.Color(0x103452),
      emissiveIntensity: 0.2,
    });

    this.frostCoreGlowMat = new THREE.MeshStandardMaterial({
      color: 0x7ef8ff,
      emissive: new THREE.Color(0x00d9ff),
      emissiveIntensity: 1.85,
      roughness: 0.16,
      metalness: 0.1,
    });

    this.packedSnowMat.flatShading = true;
    this.sphereGeo = new THREE.SphereGeometry(1, 20, 16);
    this.cragTorsoGeo = this.buildCraggyFrostMassGeo(13.7, 1.18, 0.96, 0.88, 0.28);
    this.cragSkullGeo = this.buildCraggyFrostMassGeo(47.3, 1.02, 1.08, 1.12, 0.24);
    this.cragBoulderGeo = this.buildCraggyFrostMassGeo(89.1, 1.0, 0.92, 1.0, 0.32);
    this.dodecaGeo = new THREE.DodecahedronGeometry(1, 1);
    this.icicleConeGeo = new THREE.ConeGeometry(1, 1, 7);
    this.cylGeo = new THREE.CylinderGeometry(1, 1, 1, 12);
    this.boxGeo = new THREE.BoxGeometry(1, 1, 1);
    this.ringGeo = new THREE.RingGeometry(0.78, 1.0, 28);
    this.ringGeo.rotateX(-Math.PI * 0.5);
    this.discGeo = new THREE.CircleGeometry(1.0, 24);
    this.discGeo.rotateX(-Math.PI * 0.5);
  }

  private buildCraggyFrostMassGeo(
    seed: number,
    sx: number,
    sy: number,
    sz: number,
    cragAmp: number
  ): THREE.BufferGeometry {
    const base = new THREE.IcosahedronGeometry(1.0, 3);
    const geo = base.index ? base.toNonIndexed() : base;
    if (geo !== base) base.dispose();
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const ridge = ridge2D(vx * 2.4 + seed, vz * 2.4 + vy * 1.7, 3);
      const strata = fbm2D(vy * 3.8 + seed * 0.5, vx * 1.9 - vz * 1.9, 2);
      // Broaden upper hunched shoulders when sy < 1
      const shoulderFlare = vy > 0.15 ? 1.0 + vy * 0.18 : 1.0 - Math.max(0, -vy - 0.35) * 0.14;
      const r = 1.0 + (ridge - 0.45) * cragAmp + strata * cragAmp * 0.45;
      pos.setXYZ(i, vx * sx * shoulderFlare * r, vy * sy * r, vz * sz * r);
    }
    geo.computeVertexNormals();
    return geo;
  }

  public findNearestIceGolemSpawn(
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
        y: GLACIER_LAKE_Y + 0.82,
        z: clampedZ,
        yaw: Math.atan2(-(cxAhead - cx), 4.0),
      };
    }

    // Place safely on intact glacial ice well clear of the Golem's base & crater (`zStart - 16m` or `zStart - 72m`)!
    const cIdx = Math.max(0, Math.floor(-clampedZ / 112.0));
    const zStart = -cIdx * 112.0;
    const u = (-clampedZ - cIdx * 112.0) / 112.0;
    const safeZ = u < 0.55 ? zStart - 16.0 : zStart - 72.0;
    const cx = sampleCourseX(safeZ);
    const cxAhead = sampleCourseX(safeZ - 4.0);
    return {
      x: cx + (cIdx % 2 === 0 ? -6.5 : 6.5),
      y: GLACIER_LAKE_Y + 0.82,
      z: safeZ,
      yaw: Math.atan2(-(cxAhead - cx), 4.0),
    };
  }

  public populateIceGolemChunk(
    chunkGroup: THREE.Group,
    chunkIndex: number,
    zStart: number,
    chunkLength: number,
    sampleCourseX: (z: number) => number,
    obstacles: WorldObstacle[],
    nextObstacleId: () => number,
    runSeed = 0
  ): IceGolemGlacierChunkData {
    const rng = mulberry32((91823 + chunkIndex * 8191 + runSeed * 131071) >>> 0);
    const zMid = zStart - chunkLength * 0.5;
    const cx = sampleCourseX(zMid);

    // 1. Specular Translucent Blue-Ice Glacier Highway Sheet (`y = 0.0m`, `68m` wide) + Sub-Glacial Dark Sea!
    this.buildGlacierSheetAndIcebergs(
      chunkGroup,
      chunkIndex,
      cx,
      zStart,
      chunkLength,
      rng,
      obstacles,
      nextObstacleId
    );

    if (chunkIndex < 0) {
      return {
        chunkIndex,
        zStart,
        chunkLength,
        golems: [],
        bypassBridges: [],
        snowBoulders: [],
      };
    }

    const golems: IceGolemInstance[] = [];
    const bypassBridges: FrostBypassBridge[] = [];
    const snowBoulders: RollingSnowBoulder[] = [];

    // 2. PROCEDURALLY POSITIONED CRAGGY GLACIER FROST-COLOSSUS #1 (`zStart - [38..54m]`):
    const primarySide = rng() < 0.5 ? 1 : -1;
    const zGolem1 = zStart - lerp(38.0, 52.0, rng());
    const cx1 = sampleCourseX(zGolem1);
    const period1 = lerp(7.2, 8.8, rng());
    golems.push(
      this.createSnowmanIceGolem(
        chunkGroup,
        chunkIndex * 2,
        cx1 + primarySide * lerp(8.8, 12.2, rng()),
        zGolem1,
        primarySide > 0 ? lerp(1.75, 2.15, rng()) : -lerp(1.75, 2.15, rng()),
        period1,
        rng() * period1
      )
    );

    // 3. Elevated Glacial Frost-Arch Bypass Bridge on randomized flank:
    bypassBridges.push(
      this.buildFrostBypassBridge(
        chunkGroup,
        cx1 - primarySide * lerp(17.5, 21.5, rng()),
        zGolem1 + 24.0,
        zGolem1 - 24.0,
        lerp(3.4, 4.3, rng())
      )
    );

    // 4. SECONDARY FROST-COLOSSUS (`zStart - [86..101m]`) + Procedural Rolling Glacier Boulder!
    const zGolem2 = zStart - lerp(86.0, 100.0, rng());
    const cx2 = sampleCourseX(zGolem2);
    const secondSide = rng() < 0.7 ? -primarySide : primarySide;
    const period2 = lerp(7.6, 9.2, rng());
    golems.push(
      this.createSnowmanIceGolem(
        chunkGroup,
        chunkIndex * 2 + 1,
        cx2 + secondSide * lerp(9.2, 12.8, rng()),
        zGolem2,
        secondSide > 0 ? lerp(1.7, 2.1, rng()) : -lerp(1.7, 2.1, rng()),
        period2,
        rng() * period2
      )
    );

    const zBoulder = zStart - lerp(64.0, 76.0, rng());
    snowBoulders.push(
      this.createRollingSnowBoulder(
        chunkGroup,
        sampleCourseX(zBoulder),
        zBoulder,
        lerp(19.0, 25.0, rng()),
        lerp(0.68, 1.05, rng()),
        rng() * Math.PI * 2,
        lerp(1.9, 2.45, rng())
      )
    );

    return {
      chunkIndex,
      zStart,
      chunkLength,
      golems,
      bypassBridges,
      snowBoulders,
    };
  }

  // ===========================================================================
  // GLACIAL ICE LAKE SHEET, SUB-GLACIAL ARCTIC WATER & PERIMETER ICEBERGS
  // ===========================================================================

  private buildGlacierSheetAndIcebergs(
    chunkGroup: THREE.Group,
    chunkIndex: number,
    cx: number,
    zStart: number,
    chunkLength: number,
    rng: () => number,
    obstacles: WorldObstacle[],
    nextObstacleId: () => number
  ): void {
    // Sub-glacial dark arctic water plane (`y = -1.45m`) visible through translucent ice & smashed craters!
    const waterPlane = new THREE.Mesh(this.boxGeo, this.subGlacialWaterMat);
    waterPlane.scale.set(76.0, 0.3, chunkLength + 1.0);
    waterPlane.position.set(cx, CRATER_WATER_Y - 0.15, zStart - chunkLength * 0.5);
    chunkGroup.add(waterPlane);

    // Glossy Specular Blue-Ice Highway Sheet (`y = -0.02m` top surface so wheel contact at `0.0m` matches cleanly!)
    const iceSheet = new THREE.Mesh(this.boxGeo, this.lakeSheetIceMat);
    iceSheet.scale.set(68.0, 0.44, chunkLength + 0.6);
    iceSheet.position.set(cx, GLACIER_LAKE_Y - 0.22, zStart - chunkLength * 0.5);
    iceSheet.receiveShadow = true;
    chunkGroup.add(iceSheet);

    // Towering Perimeter Crystalline Blue Icebergs & Jagged Serac Spires (`|lx| = 30..58m`)
    const bergInst = new THREE.InstancedMesh(this.dodecaGeo, this.blueGlacierIceMat, 14);
    const spireInst = new THREE.InstancedMesh(this.icicleConeGeo, this.crystalSpikeMat, 16);

    for (let i = 0; i < 14; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const z = zStart - (i + 0.5) * (chunkLength / 14);
      const xOff = side * lerp(31.5, 48.0, rng());
      const sx = lerp(6.5, 13.5, rng());
      const sy = lerp(11.0, 28.0, rng());
      const sz = lerp(7.0, 14.0, rng());
      this._dummy.position.set(cx + xOff, sy * 0.36 - 1.5, z);
      this._dummy.rotation.set((rng() - 0.5) * 0.25, rng() * Math.PI * 2, (rng() - 0.5) * 0.25);
      this._dummy.scale.set(sx, sy, sz);
      this._dummy.updateMatrix();
      bergInst.setMatrixAt(i, this._dummy.matrix);

      if (chunkIndex >= 0 && Math.abs(xOff) < 35.5) {
        obstacles.push({
          id: nextObstacleId(),
          chunkIndex,
          kind: 'boulder',
          position: new THREE.Vector3(cx + xOff, 0, z),
          radius: sx * 0.55,
          height: sy * 0.7,
          canShearVine: true,
        });
      }
    }

    for (let s = 0; s < 16; s++) {
      const side = s % 2 === 0 ? -1 : 1;
      const z = zStart - rng() * chunkLength;
      const xOff = side * lerp(28.5, 42.0, rng());
      const r = lerp(1.4, 3.1, rng());
      const h = lerp(8.0, 21.0, rng());
      this._dummy.position.set(cx + xOff, h * 0.45 - 0.6, z);
      this._dummy.rotation.set((rng() - 0.5) * 0.22, rng() * Math.PI, (rng() - 0.5) * 0.22);
      this._dummy.scale.set(r, h, r);
      this._dummy.updateMatrix();
      spireInst.setMatrixAt(s, this._dummy.matrix);
    }

    bergInst.instanceMatrix.needsUpdate = true;
    spireInst.instanceMatrix.needsUpdate = true;
    bergInst.castShadow = true;
    spireInst.castShadow = true;
    chunkGroup.add(bergInst);
    chunkGroup.add(spireInst);
  }

  private buildFrostBypassBridge(
    chunkGroup: THREE.Group,
    xCenter: number,
    zAft: number,
    zFore: number,
    peakY: number
  ): FrostBypassBridge {
    const spanLen = zAft - zFore;
    const segments = 10;
    const segLen = spanLen / segments;
    const bridgeGroup = new THREE.Group();

    for (let i = 0; i < segments; i++) {
      const u0 = i / segments;
      const u1 = (i + 1) / segments;
      const uMid = (u0 + u1) * 0.5;
      const y0 = peakY * 0.5 * (1.0 - Math.cos(Math.PI * 2.0 * u0));
      const y1 = peakY * 0.5 * (1.0 - Math.cos(Math.PI * 2.0 * u1));
      const yMid = (y0 + y1) * 0.5;
      const zMid = lerp(zAft, zFore, uMid);
      const pitch = Math.atan2(y1 - y0, segLen);

      const deckSeg = new THREE.Mesh(this.boxGeo, this.frostBridgeMat);
      deckSeg.scale.set(7.2, 0.75, Math.hypot(segLen, y1 - y0) + 0.22);
      deckSeg.position.set(xCenter, yMid - 0.36, zMid);
      deckSeg.rotation.x = pitch;
      deckSeg.castShadow = true;
      deckSeg.receiveShadow = true;
      bridgeGroup.add(deckSeg);

      // Crystalline blue-ice curb guardrails along the frost arch!
      for (const side of [-1, 1]) {
        const rail = new THREE.Mesh(this.boxGeo, this.blueGlacierIceMat);
        rail.scale.set(0.38, 0.62, segLen + 0.15);
        rail.position.set(xCenter + side * 3.45, yMid + 0.28, zMid);
        rail.rotation.x = pitch;
        bridgeGroup.add(rail);
      }
    }

    // Two translucent glacial ice pillars supporting the arch peak
    for (const uPillar of [0.32, 0.68]) {
      const zP = lerp(zAft, zFore, uPillar);
      const hP = peakY * 0.5 * (1.0 - Math.cos(Math.PI * 2.0 * uPillar));
      for (const side of [-1, 1]) {
        const pillar = new THREE.Mesh(this.cylGeo, this.blueGlacierIceMat);
        pillar.scale.set(0.85, hP + 0.6, 0.85);
        pillar.position.set(xCenter + side * 2.8, hP * 0.5 - 0.2, zP);
        bridgeGroup.add(pillar);
      }
    }

    chunkGroup.add(bridgeGroup);
    return {
      xCenter,
      halfWidth: 3.6,
      zAft,
      zFore,
      peakY,
    };
  }

  // ===========================================================================
  // GIANT 18.5-METER SNOWMAN ICE-GOLEM MONSTER + 14.5m SPIKED ICE WAR-CLUB
  // ===========================================================================

  private createSnowmanIceGolem(
    chunkGroup: THREE.Group,
    golemIndex: number,
    baseX: number,
    baseZ: number,
    baseYaw: number,
    cyclePeriod: number,
    phaseOffset: number
  ): IceGolemInstance {
    const rootGroup = new THREE.Group();
    rootGroup.position.set(baseX, GLACIER_LAKE_Y, baseZ);
    rootGroup.rotation.y = baseYaw;

    // -------------------------------------------------------------------------
    // 1. CRAGGY GLACIER-PILLAR LEGS, PELVIC MASSIF & CLAWED FROST FEET
    // -------------------------------------------------------------------------
    const lowerSnowSphere = new THREE.Group();

    const pelvisMass = new THREE.Mesh(this.cragBoulderGeo, this.packedSnowMat);
    pelvisMass.scale.set(3.85, 2.55, 3.15);
    pelvisMass.position.set(0, 5.15, -0.15);
    pelvisMass.castShadow = true;
    pelvisMass.receiveShadow = true;
    lowerSnowSphere.add(pelvisMass);

    // Jagged glacial girdle shards encasing the waist!
    for (let k = 0; k < 8; k++) {
      const ang = (k / 8) * Math.PI * 2;
      const plate = new THREE.Mesh(this.cragBoulderGeo, this.blueGlacierIceMat);
      plate.scale.set(1.25, 1.75, 0.88);
      plate.position.set(Math.sin(ang) * 3.55, 4.85 + (k % 2) * 0.45, Math.cos(ang) * 2.95);
      plate.rotation.set((k % 3 - 1) * 0.18, ang, 0.12);
      lowerSnowSphere.add(plate);
    }

    // Twin Muscular Stomping Glacier-Boulder Legs + 4-Clawed Ice Feet!
    for (const side of [-1, 1]) {
      const strideZ = side > 0 ? 0.85 : -0.65;
      const thigh = new THREE.Mesh(this.cragBoulderGeo, this.packedSnowMat);
      thigh.scale.set(1.75, 2.35, 1.85);
      thigh.position.set(side * 2.45, 3.55, strideZ * 0.55);
      thigh.rotation.z = -side * 0.12;
      thigh.castShadow = true;
      lowerSnowSphere.add(thigh);

      const shinGreave = new THREE.Mesh(this.cragBoulderGeo, this.blueGlacierIceMat);
      shinGreave.scale.set(1.62, 2.1, 1.78);
      shinGreave.position.set(side * 2.75, 1.85, strideZ * 0.95);
      shinGreave.castShadow = true;
      lowerSnowSphere.add(shinGreave);

      const kneeSpike = new THREE.Mesh(this.icicleConeGeo, this.crystalSpikeMat);
      kneeSpike.scale.set(0.46, 1.65, 0.46);
      kneeSpike.rotation.x = Math.PI * 0.34;
      kneeSpike.position.set(side * 2.75, 2.95, strideZ * 0.95 + 1.55);
      lowerSnowSphere.add(kneeSpike);

      const foot = new THREE.Mesh(this.cragBoulderGeo, this.packedSnowMat);
      foot.scale.set(1.95, 1.05, 2.75);
      foot.position.set(side * 2.85, 0.72, strideZ + 1.15);
      foot.castShadow = true;
      lowerSnowSphere.add(foot);

      for (let claw = -1.5; claw <= 1.5; claw += 1.0) {
        const toeSpike = new THREE.Mesh(this.icicleConeGeo, this.crystalSpikeMat);
        toeSpike.scale.set(0.34, 1.45, 0.34);
        toeSpike.rotation.x = Math.PI * 0.44;
        toeSpike.rotation.y = claw * 0.14;
        toeSpike.position.set(side * 2.85 + claw * 0.52, 0.46, strideZ + 3.25);
        lowerSnowSphere.add(toeSpike);
      }
    }
    rootGroup.add(lowerSnowSphere);

    // -------------------------------------------------------------------------
    // 2. HUNCHED SCULPTED FROST-TITAN CHEST, GLOWING RIBCAGE FISSURES & ICE PAULDRONS
    // -------------------------------------------------------------------------
    const torsoGroup = new THREE.Group();
    torsoGroup.position.set(0, 6.85, 0);

    const chestMass = new THREE.Mesh(this.cragTorsoGeo, this.packedSnowMat);
    chestMass.scale.set(4.15, 3.85, 3.45);
    chestMass.position.set(0, 2.85, 0.15);
    chestMass.castShadow = true;
    chestMass.receiveShadow = true;
    torsoGroup.add(chestMass);

    // Hunched Snow-Drift Trapezius Ridge behind neck!
    const hunchDrift = new THREE.Mesh(this.cragBoulderGeo, this.packedSnowMat);
    hunchDrift.scale.set(3.45, 2.15, 2.65);
    hunchDrift.position.set(0, 5.15, -0.85);
    hunchDrift.castShadow = true;
    torsoGroup.add(hunchDrift);

    // Glowing Cyan Sub-Glacial Core & Obsidian Rib-Plates across Sternum!
    const coreGem = new THREE.Mesh(this.dodecaGeo, this.frostCoreGlowMat);
    coreGem.scale.set(1.35, 1.85, 0.85);
    coreGem.position.set(0, 2.95, 2.95);
    torsoGroup.add(coreGem);

    for (let r = 0; r < 4; r++) {
      const ribY = 1.55 + r * 0.92;
      for (const side of [-1, 1]) {
        const ribShard = new THREE.Mesh(this.boxGeo, this.coalObsidianMat);
        ribShard.scale.set(1.45 - r * 0.1, 0.34, 0.55);
        ribShard.position.set(side * (1.15 - r * 0.06), ribY, 3.05 - Math.abs(r - 1.5) * 0.22);
        ribShard.rotation.set(0.12, -side * 0.32, side * 0.22);
        torsoGroup.add(ribShard);
      }
    }

    // Layered Jagged Blue-Glacier Shoulder Pauldrons & Dorsal Crystal Spires!
    for (const side of [-1, 1]) {
      const pauldron = new THREE.Mesh(this.cragBoulderGeo, this.blueGlacierIceMat);
      pauldron.scale.set(2.25, 1.75, 2.25);
      pauldron.position.set(side * 4.05, 4.55, 0.25);
      pauldron.rotation.z = -side * 0.28;
      pauldron.castShadow = true;
      torsoGroup.add(pauldron);

      for (let s = 0; s < 4; s++) {
        const shoulderSpike = new THREE.Mesh(this.icicleConeGeo, this.crystalSpikeMat);
        shoulderSpike.scale.set(0.52, 2.95 - s * 0.42, 0.52);
        shoulderSpike.position.set(side * (4.15 + s * 0.44), 5.85 - s * 0.22, -0.45 + s * 0.42);
        shoulderSpike.rotation.z = -side * (0.35 + s * 0.14);
        shoulderSpike.rotation.x = (s - 1.5) * 0.15;
        torsoGroup.add(shoulderSpike);
      }
    }

    for (let sp = 0; sp < 5; sp++) {
      const backSpine = new THREE.Mesh(this.icicleConeGeo, this.crystalSpikeMat);
      backSpine.scale.set(0.72, 3.4 - sp * 0.38, 0.72);
      backSpine.position.set((sp % 2 === 0 ? -1 : 1) * 0.28, 5.45 - sp * 1.02, -3.15 - (sp === 1 ? 0.35 : 0));
      backSpine.rotation.x = -Math.PI * 0.36;
      torsoGroup.add(backSpine);
    }
    rootGroup.add(torsoGroup);

    // -------------------------------------------------------------------------
    // 3. SCULPTED ROARING FROST-BEHEMOTH SKULL, ICICLE FANG MAW, BEARD & HORN CROWN
    // -------------------------------------------------------------------------
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 5.55, 0.65);

    const cranium = new THREE.Mesh(this.cragSkullGeo, this.packedSnowMat);
    cranium.scale.set(2.45, 2.25, 2.65);
    cranium.position.set(0, 2.15, 0.15);
    cranium.castShadow = true;
    headGroup.add(cranium);

    // Sculpted Lower Snarling Jaw + Hanging Razor Icicle Beard!
    const lowerJaw = new THREE.Mesh(this.cragBoulderGeo, this.packedSnowMat);
    lowerJaw.scale.set(1.92, 0.95, 2.05);
    lowerJaw.position.set(0, 0.72, 0.88);
    lowerJaw.rotation.x = 0.22;
    headGroup.add(lowerJaw);

    const darkMawCavity = new THREE.Mesh(this.cragBoulderGeo, this.coalObsidianMat);
    darkMawCavity.scale.set(1.48, 0.72, 1.25);
    darkMawCavity.position.set(0, 1.38, 1.65);
    headGroup.add(darkMawCavity);

    // Upper & Lower Interlocking Jagged Icicle Fangs!
    for (let f = -3; f <= 3; f++) {
      const fx = f * 0.38;
      const fz = 2.42 - (f * f) * 0.055;
      const upperFang = new THREE.Mesh(this.icicleConeGeo, this.crystalSpikeMat);
      upperFang.scale.set(0.16, 0.68 - Math.abs(f) * 0.06, 0.16);
      upperFang.rotation.x = Math.PI * 0.92;
      upperFang.position.set(fx, 1.68, fz);
      headGroup.add(upperFang);

      if (Math.abs(f) <= 2) {
        const lowerFang = new THREE.Mesh(this.icicleConeGeo, this.crystalSpikeMat);
        lowerFang.scale.set(0.15, 0.58, 0.15);
        lowerFang.rotation.x = Math.PI * 0.08;
        lowerFang.position.set(fx + 0.16, 1.08, fz - 0.06);
        headGroup.add(lowerFang);
      }
    }

    // Hanging Cluster of 9 Stalactite Beard Icicles under the Chin!
    for (let b = -4; b <= 4; b++) {
      const beardIcicle = new THREE.Mesh(
        this.icicleConeGeo,
        b % 2 === 0 ? this.blueGlacierIceMat : this.crystalSpikeMat
      );
      const bLen = 1.85 - Math.abs(b) * 0.24;
      beardIcicle.scale.set(0.24, bLen, 0.24);
      beardIcicle.rotation.x = Math.PI;
      beardIcicle.position.set(b * 0.36, 0.25 - bLen * 0.35, 2.15 - (b * b) * 0.045);
      headGroup.add(beardIcicle);
    }

    // Deep Cavernous Eye Sockets + Blazing Cyan Frost Cores + Craggy Overhanging Ice Brow!
    const eyeLeftMat = new THREE.MeshStandardMaterial({
      color: 0x8efbff,
      emissive: new THREE.Color(0x00e1ff),
      emissiveIntensity: 2.4,
      roughness: 0.12,
    });
    const eyeRightMat = eyeLeftMat.clone();

    const heavyBrowShelf = new THREE.Mesh(this.cragBoulderGeo, this.blueGlacierIceMat);
    heavyBrowShelf.scale.set(2.35, 0.62, 1.35);
    heavyBrowShelf.position.set(0, 2.98, 1.95);
    heavyBrowShelf.rotation.x = 0.24;
    headGroup.add(heavyBrowShelf);

    // Jagged glacial nasal horn bridge (replaces cartoon carrot cone!)
    const nasalCrag = new THREE.Mesh(this.icicleConeGeo, this.blueGlacierIceMat);
    nasalCrag.scale.set(0.46, 1.45, 0.58);
    nasalCrag.rotation.x = Math.PI * 0.42;
    nasalCrag.position.set(0, 2.18, 2.85);
    headGroup.add(nasalCrag);

    for (const side of [-1, 1]) {
      const eyeSocket = new THREE.Mesh(this.dodecaGeo, this.coalObsidianMat);
      eyeSocket.scale.set(0.58, 0.44, 0.45);
      eyeSocket.position.set(side * 0.96, 2.48, 2.12);
      headGroup.add(eyeSocket);

      const eyeGem = new THREE.Mesh(
        this.dodecaGeo,
        side < 0 ? eyeLeftMat : eyeRightMat
      );
      eyeGem.scale.set(0.36, 0.26, 0.34);
      eyeGem.position.set(side * 0.96, 2.46, 2.34);
      headGroup.add(eyeGem);

      // Swept-back Jagged Frost-Giant Horn Crest & Cheek Plates!
      const cheekPlate = new THREE.Mesh(this.cragBoulderGeo, this.blueGlacierIceMat);
      cheekPlate.scale.set(0.68, 0.88, 1.15);
      cheekPlate.position.set(side * 2.05, 1.85, 1.25);
      headGroup.add(cheekPlate);

      const frostHorn = new THREE.Mesh(this.icicleConeGeo, this.crystalSpikeMat);
      frostHorn.scale.set(0.56, 3.15, 0.56);
      frostHorn.position.set(side * 1.65, 4.15, -0.15);
      frostHorn.rotation.z = -side * 0.42;
      frostHorn.rotation.x = -0.28;
      headGroup.add(frostHorn);
    }

    // Jagged Glacial Crown Spires atop Skull (`reaches y = 18.8m`!)
    for (let c = -2; c <= 2; c++) {
      const crownSpire = new THREE.Mesh(this.icicleConeGeo, this.blueGlacierIceMat);
      const spireH = 2.65 - Math.abs(c) * 0.38;
      crownSpire.scale.set(0.44, spireH, 0.44);
      crownSpire.position.set(c * 0.62, 4.35 + spireH * 0.25, -0.35 - Math.abs(c) * 0.15);
      crownSpire.rotation.z = -c * 0.14;
      crownSpire.rotation.x = -0.18;
      headGroup.add(crownSpire);
    }
    torsoGroup.add(headGroup);

    // -------------------------------------------------------------------------
    // 4. MUSCULAR FROST-BOULDER & GNARLED TIMBER LEFT CLAW ARM
    // -------------------------------------------------------------------------
    const leftArmPivot = new THREE.Group();
    leftArmPivot.position.set(-4.05, 4.35, 0.25);

    const leftBicep = new THREE.Mesh(this.cragBoulderGeo, this.packedSnowMat);
    leftBicep.scale.set(1.38, 2.15, 1.38);
    leftBicep.position.set(-1.15, -0.95, 0.65);
    leftBicep.rotation.z = 0.55;
    leftArmPivot.add(leftBicep);

    const leftForearmTimber = new THREE.Mesh(this.cylGeo, this.frozenTimberMat);
    leftForearmTimber.scale.set(0.72, 3.6, 0.72);
    leftForearmTimber.rotation.z = 0.52;
    leftForearmTimber.rotation.x = 0.48;
    leftForearmTimber.position.set(-2.35, -2.05, 1.65);
    leftArmPivot.add(leftForearmTimber);

    const leftIceGauntlet = new THREE.Mesh(this.cragBoulderGeo, this.blueGlacierIceMat);
    leftIceGauntlet.scale.set(1.65, 1.55, 1.85);
    leftIceGauntlet.position.set(-3.35, -2.85, 2.65);
    leftArmPivot.add(leftIceGauntlet);

    for (let cl = -1.5; cl <= 1.5; cl += 1.0) {
      const claw = new THREE.Mesh(this.icicleConeGeo, this.crystalSpikeMat);
      claw.scale.set(0.28, 1.75, 0.28);
      claw.rotation.x = Math.PI * 0.64;
      claw.rotation.y = cl * 0.15;
      claw.position.set(-3.35 + cl * 0.45, -3.55, 3.85);
      leftArmPivot.add(claw);
    }
    torsoGroup.add(leftArmPivot);

    // -------------------------------------------------------------------------
    // 5. MUSCULAR RIGHT SMASH ARM + SCULPTED 14.5-METER CRYSTALLINE GLACIER WAR-CLUB!
    // -------------------------------------------------------------------------
    const rightArmPivot = new THREE.Group();
    rightArmPivot.position.set(3.85, 4.45, 0.35);

    const rightBicep = new THREE.Mesh(this.cragBoulderGeo, this.packedSnowMat);
    rightBicep.scale.set(1.48, 1.48, 2.35);
    rightBicep.position.set(-0.35, 0.1, 1.55);
    rightBicep.castShadow = true;
    rightArmPivot.add(rightBicep);

    const rightForearmIce = new THREE.Mesh(this.cragBoulderGeo, this.blueGlacierIceMat);
    rightForearmIce.scale.set(1.35, 1.35, 2.25);
    rightForearmIce.position.set(-0.65, 0, 3.55);
    rightForearmIce.castShadow = true;
    rightArmPivot.add(rightForearmIce);

    // Massive Clawed Snow & Ice Fist gripping the club handle at `z = +5.1m`
    const rightFist = new THREE.Mesh(this.cragBoulderGeo, this.packedSnowMat);
    rightFist.scale.set(1.68, 1.62, 1.75);
    rightFist.position.set(-0.9, 0, 5.1);
    rightArmPivot.add(rightFist);

    // 14.5m Spiked Glacial Ice-Club Shaft (`z = +4.2m -> +15.8m`)
    const clubGroup = new THREE.Group();
    clubGroup.position.set(-0.9, 0, 5.1);
    clubGroup.rotation.y = -0.18;

    const clubHandle = new THREE.Mesh(this.cylGeo, this.frozenTimberMat);
    clubHandle.scale.set(0.62, 5.6, 0.62);
    clubHandle.rotation.x = Math.PI * 0.5;
    clubHandle.position.set(0, 0, 2.2);
    clubGroup.add(clubHandle);

    // Craggy Faceted Blue-Iceberg War-Club Core (`z = +4.6m -> +11.6m`, `4.5m` wide smash head!)
    const clubCoreMid = new THREE.Mesh(this.cragBoulderGeo, this.blueGlacierIceMat);
    clubCoreMid.scale.set(1.75, 1.75, 3.25);
    clubCoreMid.position.set(0, 0, 6.4);
    clubCoreMid.castShadow = true;
    clubGroup.add(clubCoreMid);

    const clubSmashHead = new THREE.Mesh(this.cragBoulderGeo, this.blueGlacierIceMat);
    clubSmashHead.scale.set(2.45, 2.45, 3.45);
    clubSmashHead.position.set(0, 0, 9.8);
    clubSmashHead.castShadow = true;
    clubGroup.add(clubSmashHead);

    // Craggy snow frost crest & 10 Razor-Sharp Giant Icicle Club Spikes!
    const clubFrostCrown = new THREE.Mesh(this.cragBoulderGeo, this.packedSnowMat);
    clubFrostCrown.scale.set(2.05, 1.72, 2.25);
    clubFrostCrown.position.set(0, 0.45, 9.8);
    clubGroup.add(clubFrostCrown);

    for (let sp = 0; sp < 10; sp++) {
      const ang = (sp / 10) * Math.PI * 2;
      const zRing = sp % 2 === 0 ? 8.6 : 10.6;
      const spike = new THREE.Mesh(this.icicleConeGeo, this.crystalSpikeMat);
      spike.scale.set(0.52, 2.45, 0.52);
      const dirX = Math.cos(ang);
      const dirY = Math.sin(ang);
      spike.position.set(dirX * 2.45, dirY * 2.45, zRing);
      spike.quaternion.setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        new THREE.Vector3(dirX, dirY, 0.12).normalize()
      );
      spike.castShadow = true;
      clubGroup.add(spike);
    }

    // Exact Club-Head Impact Center Marker (`z = +9.9m` inside `clubGroup`)!
    const clubHeadLocalMarker = new THREE.Object3D();
    clubHeadLocalMarker.position.set(0, -0.35, 9.9);
    clubGroup.add(clubHeadLocalMarker);

    rightArmPivot.add(clubGroup);
    torsoGroup.add(rightArmPivot);

    chunkGroup.add(rootGroup);

    // -------------------------------------------------------------------------
    // 6. DYNAMIC SHATTERED ICE CRATER, TARGET WARNING RING & HEAVING ICE FLOES
    // -------------------------------------------------------------------------
    const craterGroup = new THREE.Group();
    const initialStrikeX = baseX + Math.sin(baseYaw) * 13.6;
    const initialStrikeZ = baseZ + Math.cos(baseYaw) * 13.6;
    craterGroup.position.set(initialStrikeX, GLACIER_LAKE_Y, initialStrikeZ);

    const warningRingMat = new THREE.MeshBasicMaterial({
      color: 0x38e8ff,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const warningRingMesh = new THREE.Mesh(this.ringGeo, warningRingMat);
    warningRingMesh.scale.set(5.8, 1, 5.8);
    warningRingMesh.position.y = 0.07;
    craterGroup.add(warningRingMesh);

    // Dark freezing arctic water exposed when the club smashes the ice sheet (`y = +0.03m` mask + `-1.4m` pit)!
    const shatterWaterDisc = new THREE.Mesh(this.discGeo, this.subGlacialWaterMat);
    shatterWaterDisc.scale.set(5.6, 1, 5.6);
    shatterWaterDisc.position.y = 0.03;
    shatterWaterDisc.visible = false;
    craterGroup.add(shatterWaterDisc);

    // 8 Polygonal Tilted Ice-Floe Ramparts heaving upward around the smashed crater rim!
    const heavedFloePivots: THREE.Group[] = [];
    for (let f = 0; f < 8; f++) {
      const ang = (f / 8) * Math.PI * 2;
      const floePivot = new THREE.Group();
      floePivot.position.set(Math.sin(ang) * 5.2, 0.0, Math.cos(ang) * 5.2);
      floePivot.rotation.y = ang;

      const slab = new THREE.Mesh(this.boxGeo, this.blueGlacierIceMat);
      slab.scale.set(3.4, 0.52, 2.8);
      slab.position.set(0, 0.12, 0.9);
      slab.castShadow = true;
      slab.receiveShadow = true;
      floePivot.add(slab);

      floePivot.visible = false;
      craterGroup.add(floePivot);
      heavedFloePivots.push(floePivot);
    }

    // 8 Erupting Rim Icicle Spikes + 4 Radiating Glowing Cyan Fracture Cracks!
    const eruptedSpikes: THREE.Mesh[] = [];
    for (let s = 0; s < 8; s++) {
      const ang = ((s + 0.5) / 8) * Math.PI * 2;
      const spMesh = new THREE.Mesh(this.icicleConeGeo, this.crystalSpikeMat);
      spMesh.position.set(Math.sin(ang) * 6.3, 0.0, Math.cos(ang) * 6.3);
      spMesh.rotation.x = Math.cos(ang) * 0.36;
      spMesh.rotation.z = -Math.sin(ang) * 0.36;
      spMesh.visible = false;
      craterGroup.add(spMesh);
      eruptedSpikes.push(spMesh);
    }

    const radialCrackLines: THREE.Mesh[] = [];
    for (let c = 0; c < 5; c++) {
      const ang = (c / 5) * Math.PI * 2 + 0.25;
      const crack = new THREE.Mesh(this.boxGeo, this.crystalSpikeMat);
      crack.scale.set(0.28, 0.06, 9.5);
      crack.position.set(Math.sin(ang) * 8.4, 0.04, Math.cos(ang) * 8.4);
      crack.rotation.y = ang;
      crack.visible = false;
      craterGroup.add(crack);
      radialCrackLines.push(crack);
    }

    chunkGroup.add(craterGroup);

    return {
      golemIndex,
      baseX,
      baseZ,
      baseYaw,
      liveYaw: baseYaw,
      cyclePeriod,
      phaseOffset,
      phase: 'TRACKING_WINDUP',
      clubHeadWorldPos: new THREE.Vector3(initialStrikeX, 8.0, initialStrikeZ),
      clubHeadPrevPos: new THREE.Vector3(initialStrikeX, 8.0, initialStrikeZ),
      clubVelWorld: new THREE.Vector3(),
      clubStrikeRadius: 5.4,
      craterX: initialStrikeX,
      craterZ: initialStrikeZ,
      craterRadius: 5.7,
      craterBreakAmount: 0,
      shockwaveAge: 99,
      slammedThisCycle: false,
      roaredThisCycle: false,
      rootGroup,
      lowerSnowSphere,
      torsoGroup,
      headGroup,
      leftArmPivot,
      rightArmPivot,
      clubHeadLocalMarker,
      eyeLeftMat,
      eyeRightMat,
      craterGroup,
      warningRingMesh,
      warningRingMat,
      shatterWaterDisc,
      heavedFloePivots,
      eruptedSpikes,
      radialCrackLines,
    };
  }

  private createRollingSnowBoulder(
    chunkGroup: THREE.Group,
    centerX: number,
    zHome: number,
    laneSweepAmpX: number,
    freq: number,
    phase: number,
    radius: number
  ): RollingSnowBoulder {
    const group = new THREE.Group();
    const snowCore = new THREE.Mesh(this.cragBoulderGeo, this.packedSnowMat);
    snowCore.scale.setScalar(radius);
    snowCore.castShadow = true;
    snowCore.receiveShadow = true;
    group.add(snowCore);

    // Embedded jagged blue-ice chunks sticking out of the rolling giant snowball!
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const iceBit = new THREE.Mesh(this.dodecaGeo, this.blueGlacierIceMat);
      iceBit.scale.setScalar(radius * 0.36);
      iceBit.position.set(
        Math.cos(a) * radius * 0.78,
        Math.sin(a * 2.0) * radius * 0.45,
        Math.sin(a) * radius * 0.78
      );
      group.add(iceBit);
    }

    group.position.set(centerX, GLACIER_LAKE_Y + radius, zHome);
    chunkGroup.add(group);

    return {
      zHome,
      laneSweepAmpX,
      centerX,
      freq,
      phase,
      radius,
      liveX: centerX,
      liveY: GLACIER_LAKE_Y + radius,
      liveZ: zHome,
      liveVelX: 0,
      mesh: group,
    };
  }

  // ===========================================================================
  // LIVE 240Hz / FRAME ANIMATION: CLUB WIND-UP, SLAM, CRATER SHATTER & SWEEP
  // ===========================================================================

  public updateIceGolemChunk(
    data: IceGolemGlacierChunkData,
    elapsed: number,
    dt: number,
    vehiclePos?: THREE.Vector3
  ): void {
    const safeDt = Math.max(1e-4, dt);
    this.clubHitCooldown = Math.max(0, this.clubHitCooldown - dt);
    this.bodyHitCooldown = Math.max(0, this.bodyHitCooldown - dt);
    this.shockwaveHitCooldown = Math.max(0, this.shockwaveHitCooldown - dt);
    this.boulderHitCooldown = Math.max(0, this.boulderHitCooldown - dt);

    for (let i = 0; i < data.golems.length; i++) {
      const g = data.golems[i];
      const localT = (elapsed + g.phaseOffset) % g.cyclePeriod;
      const u = localT / g.cyclePeriod; // 0..1 normalized cycle!

      if (u < 0.08) {
        g.slammedThisCycle = false;
        g.roaredThisCycle = false;
      }

      // 1. Track player / highway target during Wind-Up (`u ∈ [0.0 .. 0.32]`), then lock aim for Slam!
      if (u < 0.32) {
        g.phase = 'TRACKING_WINDUP';
        let desiredYaw = g.baseYaw;
        if (vehiclePos && Math.abs(vehiclePos.z - g.baseZ) < 62.0) {
          const rawYaw = Math.atan2(vehiclePos.x - g.baseX, vehiclePos.z - g.baseZ);
          // Clamp within ±0.62 rad around `baseYaw` so the club always strikes across the glacial highway!
          let diff = rawYaw - g.baseYaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          desiredYaw = g.baseYaw + clamp(diff, -0.62, 0.62);
        } else {
          desiredYaw = g.baseYaw + Math.sin(elapsed * 0.65 + g.golemIndex) * 0.34;
        }
        g.liveYaw = lerp(g.liveYaw, desiredYaw, clamp(dt * 4.5, 0, 1));

        // Project exact upcoming strike spot (`13.6m` ahead of `liveYaw`) onto the glacier floor!
        g.craterX = g.baseX + Math.sin(g.liveYaw) * 13.6;
        g.craterZ = g.baseZ + Math.cos(g.liveYaw) * 13.6;

        if (!g.roaredThisCycle && u > 0.14) {
          g.roaredThisCycle = true;
          this.onGolemWindupRoar?.(new THREE.Vector3(g.baseX, 14.0, g.baseZ));
        }
      } else if (u < 0.39) {
        g.phase = 'OVERHEAD_SLAM';
      } else if (u < 0.76) {
        g.phase = 'CRATER_EMBEDDED';
      } else {
        g.phase = 'CLUB_SWEEP_LIFT';
      }

      // 2. Compute Articulated Snowman-Golem Pose (`torsoLeanX`, `rightArmPitch`, `rightArmSweepY`, `eyeGlow`)!
      let torsoLeanX = 0;
      let rightArmPitch = 0;
      let rightArmSweepY = 0;
      let leftArmPitch = -0.35;
      let eyeGlow = 2.0;

      if (u < 0.32) {
        // Raising 14.5m Spiked Ice-Club high overhead (`rightArmPitch -> -1.42 rad`, club at `y ≈ +22m`!)
        const wu = smoothstep(0.0, 0.30, u);
        const tremble = u > 0.22 ? Math.sin(elapsed * 42.0) * 0.035 : 0;
        torsoLeanX = lerp(0.05, -0.24, wu);
        rightArmPitch = lerp(0.15, -1.42, wu) + tremble;
        leftArmPitch = lerp(-0.2, -0.95, wu);
        eyeGlow = lerp(1.8, 4.2, wu);

        // Pulsing warning bullseye ring on the glacier ice where the club will smash!
        g.warningRingMat.color.setHex(u > 0.22 ? 0xff4455 : 0x38e8ff);
        g.warningRingMat.opacity = (0.32 + 0.28 * Math.sin(elapsed * 16.0)) * wu;
        const pulseScale = lerp(6.6, 5.5, wu);
        g.warningRingMesh.scale.set(pulseScale, 1, pulseScale);
      } else if (u < 0.39) {
        // THUNDEROUS OVERHEAD CLUB SLAM (`0.55s` power downstroke onto `y = +0.45m` glacier sheet!)
        const su = clamp((u - 0.32) / 0.07, 0, 1);
        const slamCurve = su * su * (3.0 - 2.0 * su);
        const fastSlam = Math.pow(su, 1.85);
        torsoLeanX = lerp(-0.24, 0.24, slamCurve);
        rightArmPitch = lerp(-1.42, 0.63, fastSlam);
        leftArmPitch = lerp(-0.95, 0.25, fastSlam);
        eyeGlow = 5.0;
        g.warningRingMat.opacity = (1.0 - su) * 0.75;
      } else if (u < 0.76) {
        // Club embedded in shattered ice crater (`u ∈ [0.39..0.56]`), then lateral sweep across the ice (`[0.56..0.76]`)!
        const holdU = clamp((u - 0.39) / 0.37, 0, 1);
        const sweepU = smoothstep(0.42, 0.96, holdU);
        torsoLeanX = lerp(0.24, 0.15, sweepU);
        rightArmPitch = lerp(0.63, 0.56, sweepU);
        rightArmSweepY = Math.sin(sweepU * Math.PI) * 0.46; // Sweeps club laterally across lanes!
        leftArmPitch = 0.2;
        eyeGlow = 2.8;
        g.warningRingMat.opacity = 0.0;
        g.craterBreakAmount = 1.0;
      } else {
        // Heave club back up & arctic frost refreezes the shattered glacier crater (`u ∈ [0.76..1.0]`)!
        const ru = smoothstep(0.76, 0.98, u);
        torsoLeanX = lerp(0.15, 0.05, ru);
        rightArmPitch = lerp(0.56, 0.15, ru);
        leftArmPitch = lerp(0.2, -0.2, ru);
        eyeGlow = 1.8;
        g.warningRingMat.opacity = 0.0;
        g.craterBreakAmount = 1.0 - ru;
      }

      // Frame-rate-independent Ice-Sheet Shatter & Shockwave Trigger (`u >= 0.38`)!
      if (u >= 0.38 && u < 0.75 && !g.slammedThisCycle) {
        g.slammedThisCycle = true;
        g.craterBreakAmount = 1.0;
        g.shockwaveAge = 0.0;
        this.onIceSheetShatterSlam?.(new THREE.Vector3(g.craterX, GLACIER_LAKE_Y, g.craterZ));
      }

      if (g.shockwaveAge < 2.0) {
        g.shockwaveAge += dt;
      }

      // Apply transforms to hierarchical Snowman-Golem rig
      g.rootGroup.rotation.y = g.liveYaw;
      g.lowerSnowSphere.position.y = Math.sin(elapsed * 2.4 + g.golemIndex) * 0.08;
      g.torsoGroup.rotation.x = torsoLeanX;
      g.headGroup.rotation.x = -torsoLeanX * 0.55;
      g.headGroup.rotation.y = Math.sin(elapsed * 1.9 + g.golemIndex) * 0.12;
      g.rightArmPivot.rotation.x = rightArmPitch;
      g.rightArmPivot.rotation.y = rightArmSweepY;
      g.leftArmPivot.rotation.x = leftArmPitch;
      g.eyeLeftMat.emissiveIntensity = eyeGlow;
      g.eyeRightMat.emissiveIntensity = eyeGlow;

      // Update world matrix & compute exact world-space `clubHeadWorldPos` and `clubVelWorld`!
      g.rootGroup.updateMatrixWorld(true);
      g.clubHeadPrevPos.copy(g.clubHeadWorldPos);
      g.clubHeadLocalMarker.getWorldPosition(g.clubHeadWorldPos);
      g.clubVelWorld
        .copy(g.clubHeadWorldPos)
        .sub(g.clubHeadPrevPos)
        .divideScalar(safeDt);

      // 3. Animate Shattered Ice Crater, Heaved Tilted Ice Floes & Pop-Up Rim Icicles!
      g.craterGroup.position.set(g.craterX, GLACIER_LAKE_Y, g.craterZ);
      const brk = g.craterBreakAmount;
      const isBroken = brk > 0.04;
      g.shatterWaterDisc.visible = isBroken;
      if (isBroken) {
        const sScale = g.craterRadius * (0.45 + 0.55 * brk);
        g.shatterWaterDisc.scale.set(sScale, 1, sScale);

        for (let f = 0; f < g.heavedFloePivots.length; f++) {
          const fp = g.heavedFloePivots[f];
          fp.visible = true;
          const bob = Math.sin(elapsed * 3.4 + f * 0.9) * 0.06 * brk;
          fp.position.y = brk * 0.18 + bob;
          fp.rotation.x = -brk * (0.34 + (f % 2) * 0.12); // Tilted outward rampart lip (`0.0m -> +0.85m`)!
        }

        for (let s = 0; s < g.eruptedSpikes.length; s++) {
          const sp = g.eruptedSpikes[s];
          sp.visible = true;
          const hSpike = (1.65 + (s % 3) * 0.55) * brk;
          sp.scale.set(0.55 * brk, Math.max(0.05, hSpike), 0.55 * brk);
          sp.position.y = hSpike * 0.42;
        }

        for (let c = 0; c < g.radialCrackLines.length; c++) {
          const cr = g.radialCrackLines[c];
          cr.visible = true;
          cr.scale.z = 9.5 * brk;
        }
      } else {
        for (let f = 0; f < g.heavedFloePivots.length; f++) g.heavedFloePivots[f].visible = false;
        for (let s = 0; s < g.eruptedSpikes.length; s++) g.eruptedSpikes[s].visible = false;
        for (let c = 0; c < g.radialCrackLines.length; c++) g.radialCrackLines[c].visible = false;
      }
    }

    // 4. Update Rolling Giant Frosted Snowball-Ice Boulders!
    for (let b = 0; b < data.snowBoulders.length; b++) {
      const sb = data.snowBoulders[b];
      const ang = elapsed * sb.freq + sb.phase;
      sb.liveX = sb.centerX + Math.sin(ang) * sb.laneSweepAmpX;
      sb.liveVelX = Math.cos(ang) * sb.laneSweepAmpX * sb.freq;
      const bounceY = Math.abs(Math.sin(elapsed * 3.8 + sb.phase)) * 0.55;
      sb.liveY = GLACIER_LAKE_Y + sb.radius + bounceY;
      sb.mesh.position.set(sb.liveX, sb.liveY, sb.liveZ);
      sb.mesh.rotation.z -= (sb.liveVelX * dt) / sb.radius;
    }
  }

  // ===========================================================================
  // 240Hz HEIGHT SAMPLER: SPECULAR GLACIER ICE, SMASHED CRATERS & FROST BRIDGES
  // ===========================================================================

  public sampleHeightInChunk(
    data: IceGolemGlacierChunkData,
    x: number,
    z: number,
    referenceY?: number
  ): number | null {
    if (z > data.zStart + 2.0 || z < data.zStart - data.chunkLength - 2.0) {
      return null;
    }

    const refY = referenceY ?? 2.0;

    // 1. Elevated Glacial Frost-Arch Bypass Bridges (`0.0m -> +3.6m -> 0.0m`)
    for (let i = 0; i < data.bypassBridges.length; i++) {
      const br = data.bypassBridges[i];
      if (
        z <= br.zAft &&
        z >= br.zFore &&
        Math.abs(x - br.xCenter) <= br.halfWidth
      ) {
        const u = clamp((br.zAft - z) / (br.zAft - br.zFore), 0, 1);
        const archY = br.peakY * 0.5 * (1.0 - Math.cos(Math.PI * 2.0 * u));
        if (archY < 1.35 || refY >= archY - 1.15) {
          return archY;
        }
      }
    }

    // 2. Dynamic Club-Smashed Ice Craters + Tilted Heaved Ice-Floe Jump Lips!
    for (let i = 0; i < data.golems.length; i++) {
      const g = data.golems[i];
      if (g.craterBreakAmount > 0.15) {
        const dist = Math.hypot(x - g.craterX, z - g.craterZ);
        const openR = g.craterRadius * g.craterBreakAmount;
        if (dist < openR - 0.55) {
          // Inside the shattered dark-water glacier crater (`y = -1.45m` sub-glacial arctic water)!
          return lerp(GLACIER_LAKE_Y, CRATER_WATER_Y, smoothstep(openR - 0.55, openR - 1.6, dist));
        } else if (dist < openR + 2.4) {
          // Heaved tilted ice-floe rampart ring (`0.0m -> +0.78m` natural ice-jump lip around the crater!)
          const rimT = 1.0 - Math.abs(dist - (openR + 0.75)) / 1.65;
          if (rimT > 0) {
            return GLACIER_LAKE_Y + rimT * 0.78 * g.craterBreakAmount;
          }
        }
      }
    }

    // 3. Wide Specular Blue-Ice Glacier Sheet (`y = 0.0m`) rising into snow-banked fjord walls beyond `±33m`
    return GLACIER_LAKE_Y;
  }

  // ===========================================================================
  // 240Hz RADIAL CLUB-SLAM SHOCKWAVE FORCE (`32,000 N` FROST BLAST!)
  // ===========================================================================

  public sampleClubShockwaveForceInChunk(
    data: IceGolemGlacierChunkData,
    carPos: THREE.Vector3,
    outForce: THREE.Vector3
  ): boolean {
    for (let i = 0; i < data.golems.length; i++) {
      const g = data.golems[i];
      if (g.shockwaveAge >= 0 && g.shockwaveAge < 0.65) {
        const dx = carPos.x - g.craterX;
        const dz = carPos.z - g.craterZ;
        const dist = Math.hypot(dx, dz);
        if (dist < 16.5 && Math.abs(carPos.y - GLACIER_LAKE_Y) < 6.0) {
          const atten = (1.0 - dist / 16.5) * (1.0 - g.shockwaveAge / 0.65);
          const mag = 32000.0 * atten;
          const invD = dist > 0.25 ? 1.0 / dist : 0.0;
          const dirX = dist > 0.25 ? dx * invD : 0.0;
          const dirZ = dist > 0.25 ? dz * invD : -1.0;
          outForce.addScaledVector(
            this._tmpVec.set(dirX * 0.92, 0.44, dirZ * 0.92),
            mag
          );
          if (this.shockwaveHitCooldown <= 0 && atten > 0.28) {
            this.shockwaveHitCooldown = 0.95;
            this.onVehicleClubSmashed?.(carPos.clone());
          }
          return true;
        }
      }
    }
    return false;
  }

  // ===========================================================================
  // 240Hz COLLISIONS: GIANT SPIKED ICE-CLUB SMASH, GOLEM BODY & SNOW BOULDERS
  // ===========================================================================

  public resolveCollisionsInChunk(
    data: IceGolemGlacierChunkData,
    pos: THREE.Vector3,
    vel: THREE.Vector3,
    carRadius: number
  ): void {
    if (pos.z > data.zStart + 6.0 || pos.z < data.zStart - data.chunkLength - 6.0) {
      return;
    }

    for (let i = 0; i < data.golems.length; i++) {
      const g = data.golems[i];

      // 1. Colossal Snowman Lower Snow-Boulder Body (`radius = 4.65m`)
      if (pos.y < GLACIER_LAKE_Y + 15.5) {
        const dxB = pos.x - g.baseX;
        const dzB = pos.z - g.baseZ;
        const distB = Math.hypot(dxB, dzB);
        const minBodyR = GOLEM_BASE_RADIUS + carRadius * 0.85;
        if (distB < minBodyR && distB > 1e-4) {
          const nx = dxB / distB;
          const nz = dzB / distB;
          pos.x = g.baseX + nx * minBodyR;
          pos.z = g.baseZ + nz * minBodyR;
          const vn = vel.x * nx + vel.z * nz;
          if (vn < 4.5) {
            vel.x += (6.5 - vn) * nx;
            vel.z += (6.5 - vn) * nz;
          }
          if (this.bodyHitCooldown <= 0) {
            this.bodyHitCooldown = 0.65;
            this.onGolemBodyBump?.(pos.clone());
          }
        }
      }

      // 2. 14.5-Meter Spiked Glacial Ice-Club Head Smash (`clubHeadWorldPos`, `radius = 5.4m`)!
      const dxC = pos.x - g.clubHeadWorldPos.x;
      const dyC = pos.y - g.clubHeadWorldPos.y;
      const dzC = pos.z - g.clubHeadWorldPos.z;
      const horizDistC = Math.hypot(dxC, dzC);
      const minClubR = g.clubStrikeRadius * 0.68 + carRadius;

      if (horizDistC < minClubR && Math.abs(dyC) < 3.6) {
        const nx = horizDistC > 0.1 ? dxC / horizDistC : Math.sin(g.liveYaw + Math.PI * 0.5);
        const nz = horizDistC > 0.1 ? dzC / horizDistC : Math.cos(g.liveYaw + Math.PI * 0.5);
        pos.x = g.clubHeadWorldPos.x + nx * minClubR;
        pos.z = g.clubHeadWorldPos.z + nz * minClubR;

        if (g.phase === 'OVERHEAD_SLAM' || g.clubVelWorld.lengthSq() > 25.0) {
          // MASSIVE CLUB SMASH: Launches & hurls the vehicle across the slick glacial ice!
          vel.x = nx * 18.5 + g.clubVelWorld.x * 0.38;
          vel.z = nz * 16.5 + g.clubVelWorld.z * 0.38;
          vel.y = Math.max(vel.y, 11.8);
          pos.y = Math.max(pos.y, GLACIER_LAKE_Y + 1.35);
          if (this.clubHitCooldown <= 0) {
            this.clubHitCooldown = 0.65;
            this.onVehicleClubSmashed?.(pos.clone());
          }
        } else {
          // Resting / sweeping spiked club head deflects vehicle outward cleanly
          const sweepSpd = Math.max(7.5, Math.hypot(g.clubVelWorld.x, g.clubVelWorld.z) * 0.75);
          vel.x = nx * sweepSpd;
          vel.z = nz * sweepSpd;
          vel.y = Math.max(vel.y, 3.2);
          if (this.clubHitCooldown <= 0) {
            this.clubHitCooldown = 0.65;
            this.onVehicleClubSmashed?.(pos.clone());
          }
        }
      }
    }

    // 3. Rolling Giant Frosted Snowball-Ice Boulders!
    for (let b = 0; b < data.snowBoulders.length; b++) {
      const sb = data.snowBoulders[b];
      const dx = pos.x - sb.liveX;
      const dy = pos.y - sb.liveY;
      const dz = pos.z - sb.liveZ;
      const distXZ = Math.hypot(dx, dz);
      const minR = sb.radius + carRadius * 0.85;
      if (distXZ < minR && Math.abs(dy) < sb.radius + 1.4 && distXZ > 1e-4) {
        const nx = dx / distXZ;
        const nz = dz / distXZ;
        pos.x = sb.liveX + nx * minR;
        pos.z = sb.liveZ + nz * minR;
        vel.x = nx * 11.5 + sb.liveVelX * 0.55;
        vel.z += nz * 8.5;
        vel.y = Math.max(vel.y, 4.2);
        if (this.boulderHitCooldown <= 0) {
          this.boulderHitCooldown = 0.7;
          this.onSnowBoulderHit?.(pos.clone());
        }
      }
    }
  }

  public getHudStatus(
    chunks: Iterable<IceGolemGlacierChunkData>,
    carPos: THREE.Vector3
  ): string {
    let nearestGolem: IceGolemInstance | null = null;
    let bestDist = Infinity;
    for (const chunk of chunks) {
      for (const g of chunk.golems) {
        const d = Math.abs(g.baseZ - carPos.z);
        if (d < bestDist) {
          bestDist = d;
          nearestGolem = g;
        }
      }
    }

    const tierLabel =
      carPos.y > 1.8
        ? 'FROST-ARCH BYPASS BRIDGE (+3.6m)'
        : carPos.y < -0.45
        ? 'SMASHED SUB-GLACIAL CRATER (-1.5m)'
        : 'SPECULAR GLACIER SHEET (0.0m)';

    if (!nearestGolem) {
      return `${tierLabel} · SNOWMAN GOLEM PATROL`;
    }

    const phaseLabel =
      nearestGolem.phase === 'TRACKING_WINDUP'
        ? 'CLUB RAISED · LOCKING TARGET!'
        : nearestGolem.phase === 'OVERHEAD_SLAM'
        ? 'ICE-CLUB SLAMMING!'
        : nearestGolem.phase === 'CRATER_EMBEDDED'
        ? 'ICE SHATTERED · SWEEPING CLUB!'
        : 'CRATER REFREEZING';

    return `${tierLabel} · GOLEM (${bestDist.toFixed(0)}m): ${phaseLabel}`;
  }
}
