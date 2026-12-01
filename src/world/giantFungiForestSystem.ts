import * as THREE from 'three';
import { clamp, fbm2D, lerp, mulberry32, ridge2D, smoothstep } from '../math/noise';
import { ProceduralTextureLibrary } from '../graphics/proceduralTextures';
import type { CanopyAnchor, RootAnchor, WorldObstacle } from './trailCorridor';

export type PuffballState = 'DORMANT_GROWING' | 'SWELLING_THROB' | 'SPORE_BURST' | 'DEFLATED_REST';
export type FallingFungiState = 'STANDING' | 'CREAKING' | 'TOPPLING' | 'FALLEN_STALK';

export interface DriveThroughFungiTunnel {
  centerX: number;
  baseY: number;
  centerZ: number;
  yaw: number;
  cosYaw: number;
  sinYaw: number;
  halfWidth: number;
  halfLength: number;
  hasShelfRamp: boolean;
  rampSide: number;
  deckHeight: number;
}

export interface MyceliumArchBridge {
  centerX: number;
  baseY: number;
  centerZ: number;
  yaw: number;
  cosYaw: number;
  sinYaw: number;
  halfWidth: number;
  halfSpanZ: number;
  peakHeight: number;
}

export interface BouncyToadstoolPad {
  x: number;
  baseY: number;
  z: number;
  radius: number;
  capHeight: number;
  squishTimer: number;
  capGroup: THREE.Group;
}

export interface PuffballSporePod {
  id: number;
  x: number;
  baseY: number;
  z: number;
  radius: number;
  state: PuffballState;
  timer: number;
  cycleDelay: number;
  shockwaveAge: number;
  podMesh: THREE.Mesh;
  cloudGroup: THREE.Group;
}

export interface FallingMushroomInstance {
  id: number;
  pivotX: number;
  baseY: number;
  pivotZ: number;
  fallYaw: number;
  cosFall: number;
  sinFall: number;
  stalkLength: number;
  stalkRadius: number;
  state: FallingFungiState;
  timer: number;
  triggerDelay: number;
  tiltAngle: number;
  shockwaveAge: number;
  impactX: number;
  impactZ: number;
  pivotGroup: THREE.Group;
}

export interface SporePoolZone {
  x: number;
  z: number;
  radiusX: number;
  radiusZ: number;
}

export interface FloatingSporeCluster {
  group: THREE.Group;
  baseX: number;
  baseY: number;
  baseZ: number;
  phase: number;
  speed: number;
}

export interface GiantFungiChunkData {
  chunkIndex: number;
  zStart: number;
  chunkLength: number;
  fungiTunnels: DriveThroughFungiTunnel[];
  myceliumBridges: MyceliumArchBridge[];
  bouncyPads: BouncyToadstoolPad[];
  puffballPods: PuffballSporePod[];
  fallingMushrooms: FallingMushroomInstance[];
  sporePools: SporePoolZone[];
  floatingSpores: FloatingSporeCluster[];
}

export class GiantFungiForestBuilder {
  private stalkCreamMat: THREE.MeshStandardMaterial;
  private stalkVioletFibrousMat: THREE.MeshStandardMaterial;
  private amanitaCrimsonCapMat: THREE.MeshStandardMaterial;
  private mycenaCyanCapMat: THREE.MeshStandardMaterial;
  private amethystVioletCapMat: THREE.MeshStandardMaterial;
  private chanterelleGoldCapMat: THREE.MeshStandardMaterial;
  private capWartWhiteMat: THREE.MeshStandardMaterial;
  private gillCyanGlowMat: THREE.MeshStandardMaterial;
  private gillVioletGlowMat: THREE.MeshStandardMaterial;
  private gillAmberGlowMat: THREE.MeshStandardMaterial;
  private polyporeShelfMat: THREE.MeshStandardMaterial;
  private myceliumCordMat: THREE.MeshStandardMaterial;
  private puffballSacMat: THREE.MeshStandardMaterial;
  private sporeCloudMat: THREE.MeshStandardMaterial;
  private sporePoolMat: THREE.MeshPhysicalMaterial;
  private bouncyCapMagentaMat: THREE.MeshStandardMaterial;

  private sculptedCapGeo: THREE.BufferGeometry;
  private wideCanopyCapGeo: THREE.BufferGeometry;
  private gillUndersideGeo: THREE.BufferGeometry;
  private twistedStalkGeo: THREE.BufferGeometry;
  private polyporeBracketGeo: THREE.BufferGeometry;
  private morelHoneycombGeo: THREE.BufferGeometry;
  private wartBlobGeo: THREE.BufferGeometry;
  private boxGeo: THREE.BoxGeometry;
  private cylGeo: THREE.CylinderGeometry;
  private torusArchGeo: THREE.TorusGeometry;
  private discGeo: THREE.CircleGeometry;

  private _tmpVec = new THREE.Vector3();

  // Callbacks wired in `src/main.ts`
  public onToadstoolCapBounce: ((pos: THREE.Vector3) => void) | null = null;
  public onPuffballSporeBurst: ((pos: THREE.Vector3, hitCar: boolean) => void) | null = null;
  public onGiantMushroomStartCreak: ((pos: THREE.Vector3) => void) | null = null;
  public onGiantMushroomSlam: ((pos: THREE.Vector3) => void) | null = null;
  public onTunnelWallBump: ((pos: THREE.Vector3) => void) | null = null;

  private bounceCooldown = 0;
  private bumpCooldown = 0;

  constructor(texLib: ProceduralTextureLibrary) {
    this.stalkCreamMat = new THREE.MeshStandardMaterial({
      color: 0xe6dcc8,
      map: texLib.bark.map,
      normalMap: texLib.bark.normalMap,
      normalScale: new THREE.Vector2(0.55, 0.85),
      roughness: 0.78,
      metalness: 0.02,
    });

    this.stalkVioletFibrousMat = new THREE.MeshStandardMaterial({
      color: 0xb7a6cc,
      map: texLib.bark.map,
      normalMap: texLib.bark.normalMap,
      roughness: 0.74,
      metalness: 0.04,
    });

    this.amanitaCrimsonCapMat = new THREE.MeshStandardMaterial({
      color: 0xc92a35,
      emissive: new THREE.Color(0x3b0710),
      emissiveIntensity: 0.35,
      map: texLib.rock.map,
      roughness: 0.46,
      metalness: 0.04,
    });

    this.mycenaCyanCapMat = new THREE.MeshStandardMaterial({
      color: 0x1ec8d6,
      emissive: new THREE.Color(0x097a96),
      emissiveIntensity: 0.78,
      roughness: 0.34,
      metalness: 0.06,
    });

    this.amethystVioletCapMat = new THREE.MeshStandardMaterial({
      color: 0x8438d9,
      emissive: new THREE.Color(0x42117a),
      emissiveIntensity: 0.72,
      roughness: 0.38,
      metalness: 0.06,
    });

    this.chanterelleGoldCapMat = new THREE.MeshStandardMaterial({
      color: 0xf29f24,
      emissive: new THREE.Color(0x6e3904),
      emissiveIntensity: 0.48,
      roughness: 0.48,
      metalness: 0.04,
    });

    this.capWartWhiteMat = new THREE.MeshStandardMaterial({
      color: 0xf7f2e6,
      emissive: new THREE.Color(0x302b22),
      emissiveIntensity: 0.2,
      roughness: 0.82,
    });

    this.gillCyanGlowMat = new THREE.MeshStandardMaterial({
      color: 0x6ef7ff,
      emissive: new THREE.Color(0x1bd6e8),
      emissiveIntensity: 1.35,
      roughness: 0.35,
      side: THREE.DoubleSide,
    });

    this.gillVioletGlowMat = new THREE.MeshStandardMaterial({
      color: 0xd98cff,
      emissive: new THREE.Color(0x9d2eff),
      emissiveIntensity: 1.35,
      roughness: 0.35,
      side: THREE.DoubleSide,
    });

    this.gillAmberGlowMat = new THREE.MeshStandardMaterial({
      color: 0xffd275,
      emissive: new THREE.Color(0xff8c1a),
      emissiveIntensity: 1.15,
      roughness: 0.4,
      side: THREE.DoubleSide,
    });

    this.polyporeShelfMat = new THREE.MeshStandardMaterial({
      color: 0x9c5b34,
      emissive: new THREE.Color(0x2e1608),
      emissiveIntensity: 0.28,
      map: texLib.bark.map,
      roughness: 0.68,
      metalness: 0.04,
    });

    this.myceliumCordMat = new THREE.MeshStandardMaterial({
      color: 0xdfd4f7,
      emissive: new THREE.Color(0x4e2b8c),
      emissiveIntensity: 0.52,
      map: texLib.bark.map,
      roughness: 0.62,
    });

    this.puffballSacMat = new THREE.MeshStandardMaterial({
      color: 0xb8e62e,
      emissive: new THREE.Color(0x5ea80a),
      emissiveIntensity: 0.88,
      roughness: 0.44,
      flatShading: true,
    });

    this.sporeCloudMat = new THREE.MeshStandardMaterial({
      color: 0xd8ff66,
      emissive: new THREE.Color(0x7aff1c),
      emissiveIntensity: 1.45,
      transparent: true,
      opacity: 0.72,
      roughness: 0.35,
    });

    this.sporePoolMat = new THREE.MeshPhysicalMaterial({
      color: 0x26e0c4,
      emissive: new THREE.Color(0x0d7d8c),
      emissiveIntensity: 0.92,
      roughness: 0.14,
      clearcoat: 0.92,
      transparent: true,
      opacity: 0.86,
    });

    this.bouncyCapMagentaMat = new THREE.MeshStandardMaterial({
      color: 0xf03aa8,
      emissive: new THREE.Color(0x8a0f58),
      emissiveIntensity: 0.78,
      roughness: 0.28,
      metalness: 0.06,
    });

    this.sculptedCapGeo = this.buildOrganicMushroomCapGeo(11.4, 0.62, 0.12);
    this.wideCanopyCapGeo = this.buildOrganicMushroomCapGeo(29.8, 0.42, 0.16);
    this.gillUndersideGeo = this.buildFlutedGillUndersideGeo();
    this.twistedStalkGeo = this.buildTwistedFungalStalkGeo(7.3);
    this.polyporeBracketGeo = this.buildPolyporeBracketGeo();
    this.morelHoneycombGeo = this.buildHoneycombMorelGeo();
    this.wartBlobGeo = this.buildOrganicBlobGeo(43.1, 0.28);
    this.boxGeo = new THREE.BoxGeometry(1, 1, 1);
    this.cylGeo = new THREE.CylinderGeometry(1, 1, 1, 12);
    this.torusArchGeo = new THREE.TorusGeometry(1, 0.12, 8, 18, Math.PI);
    this.discGeo = new THREE.CircleGeometry(1, 20);
    this.discGeo.rotateX(-Math.PI * 0.5);
  }

  // ===========================================================================
  // SCULPTED BOTANICAL FUNGI GEOMETRIES (WAVY CAPS, FLUTED GILLS, TWISTED STALKS)
  // ===========================================================================

  private buildOrganicMushroomCapGeo(
    seed: number,
    domeHeight: number,
    wavyAmp: number
  ): THREE.BufferGeometry {
    const base = new THREE.SphereGeometry(1, 28, 12, 0, Math.PI * 2, 0, Math.PI * 0.56);
    const pos = base.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const radHoriz = Math.hypot(vx, vz);
      const ang = Math.atan2(vz, vx);

      // Organic 5-lobed + 9-lobed wavy mushroom margin + subtle central umbo!
      const marginFactor = smoothstep(0.35, 1.0, radHoriz);
      const wave =
        (Math.sin(ang * 5.0 + seed) * 0.6 + Math.cos(ang * 9.0 - seed * 1.4) * 0.4) *
        wavyAmp *
        marginFactor;
      const noiseBump = fbm2D(vx * 2.1 + seed, vz * 2.1, 2) * 0.08;
      const umbo = (1.0 - smoothstep(0.0, 0.42, radHoriz)) * 0.14;
      const flare = 1.0 + marginFactor * 0.12 + wave * 0.65;

      pos.setXYZ(
        i,
        vx * flare,
        vy * domeHeight + umbo + wave * 0.45 + noiseBump,
        vz * flare
      );
    }
    base.computeVertexNormals();
    return base;
  }

  private buildFlutedGillUndersideGeo(): THREE.BufferGeometry {
    const base = new THREE.ConeGeometry(0.98, 0.34, 36, 3, true);
    const pos = base.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const ang = Math.atan2(vz, vx);
      // Deep radial gill pleats!
      const pleat = Math.sin(ang * 18.0) * 0.055;
      pos.setXYZ(i, vx, -vy * 0.65 + pleat, vz);
    }
    base.computeVertexNormals();
    return base;
  }

  private buildTwistedFungalStalkGeo(seed: number): THREE.BufferGeometry {
    const base = new THREE.CylinderGeometry(0.58, 1.05, 1.0, 14, 10);
    const pos = base.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i); // -0.5 .. +0.5
      const vz = pos.getZ(i);
      const u = vy + 0.5; // 0 (root) .. 1 (cap)
      const ang = Math.atan2(vz, vx);

      // Swollen bulbous volva at root + slender waist + flared apex under gills!
      const volvaBulge = Math.exp(-u * 6.5) * 0.38;
      const apexFlare = smoothstep(0.75, 1.0, u) * 0.24;
      const rib = Math.sin(ang * 7.0 + u * 2.5) * 0.05;
      const scaleR = 1.0 + volvaBulge + apexFlare + rib;

      // Gentle organic S-bend!
      const bendX = Math.sin(u * Math.PI * 1.15 + seed) * 0.14 * Math.sin(u * Math.PI);
      const bendZ = Math.cos(u * Math.PI * 0.9 - seed) * 0.1 * Math.sin(u * Math.PI);

      pos.setXYZ(i, vx * scaleR + bendX, u, vz * scaleR + bendZ);
    }
    base.computeVertexNormals();
    return base;
  }

  private buildPolyporeBracketGeo(): THREE.BufferGeometry {
    const base = new THREE.CylinderGeometry(1.0, 0.72, 0.26, 18, 2, false, 0, Math.PI);
    const pos = base.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const r = Math.hypot(vx, vz);
      const ang = Math.atan2(vz, vx);
      const lipWave = Math.sin(ang * 7.0) * 0.06 * r;
      pos.setXYZ(i, vx * 1.15, vy + lipWave, vz);
    }
    base.computeVertexNormals();
    return base;
  }

  private buildHoneycombMorelGeo(): THREE.BufferGeometry {
    const base = new THREE.ConeGeometry(1.0, 2.2, 16, 10);
    const pos = base.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const pit = (ridge2D(vx * 3.8 + 4.1, vy * 3.2 + vz * 3.8, 2) - 0.45) * 0.28;
      const bulge = Math.sin(((vy + 1.1) / 2.2) * Math.PI) * 0.35;
      const s = 1.0 + bulge + pit;
      pos.setXYZ(i, vx * s, vy + 1.1, vz * s);
    }
    base.computeVertexNormals();
    return base;
  }

  private buildOrganicBlobGeo(seed: number, amp: number): THREE.BufferGeometry {
    const base = new THREE.IcosahedronGeometry(1, 2);
    const geo = base.index ? base.toNonIndexed() : base;
    if (geo !== base) base.dispose();
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const r = 1.0 + fbm2D(vx * 2.4 + seed, vz * 2.4 + vy * 2.0, 2) * amp;
      pos.setXYZ(i, vx * r, vy * r, vz * r);
    }
    geo.computeVertexNormals();
    return geo;
  }

  public findNearestFungiSpawn(
    x: number,
    z: number,
    sampleCourseX: (z: number) => number,
    sampleGroundY?: (x: number, z: number) => number
  ): { x: number; y: number; z: number; yaw: number } {
    const clampedZ = Math.min(-8.0, z);
    const cx = sampleCourseX(clampedZ);
    const cxAhead = sampleCourseX(clampedZ - 5.0);
    const yaw = Math.atan2(-(cxAhead - cx), 5.0);
    const sx = cx + clamp(x - cx, -7.0, 7.0);
    const gy = sampleGroundY ? sampleGroundY(sx, clampedZ) : 0;
    return {
      x: sx,
      y: gy + 0.95,
      z: clampedZ,
      yaw,
    };
  }

  public getHudStatus(carPos: THREE.Vector3, dataList: GiantFungiChunkData[]): string {
    for (const d of dataList) {
      for (const ft of d.fungiTunnels) {
        const dx = carPos.x - ft.centerX;
        const dz = carPos.z - ft.centerZ;
        const lx = dx * ft.cosYaw - dz * ft.sinYaw;
        const lz = dx * ft.sinYaw + dz * ft.cosYaw;
        if (Math.abs(lx) < ft.halfWidth && Math.abs(lz) < ft.halfLength) {
          return carPos.y > ft.baseY + 2.2
            ? 'HOLLOW SPORE-TRUNK POLYPORE RAMP · CANOPY LAUNCH!'
            : 'INSIDE GIANT HOLLOWED FUNGI STALK SHORTCUT!';
        }
      }
      for (const br of d.myceliumBridges) {
        const dx = carPos.x - br.centerX;
        const dz = carPos.z - br.centerZ;
        const lx = dx * br.cosYaw - dz * br.sinYaw;
        const lz = dx * br.sinYaw + dz * br.cosYaw;
        if (Math.abs(lx) < br.halfWidth && Math.abs(lz) < br.halfSpanZ && carPos.y > br.baseY + 1.8) {
          return 'GLOWING MYCELIUM & SHELF-FUNGUS ARCH BRIDGE!';
        }
      }
      for (const fm of d.fallingMushrooms) {
        if (
          (fm.state === 'CREAKING' || fm.state === 'TOPPLING') &&
          Math.hypot(carPos.x - fm.pivotX, carPos.z - fm.pivotZ) < 48.0
        ) {
          return 'WARNING: COLOSSAL ROTTED TOADSTOOL TOPPLING AHEAD!';
        }
      }
    }
    return 'BIOLUMINESCENT GIANT FUNGI FOREST · ANY PATH OPEN · BOUNCE CAPS & SPORE TUNNELS';
  }

  // ===========================================================================
  // PURELY PROCEDURAL MESSY GIANT FUNGI FOREST CHUNK BUILDER
  // ===========================================================================

  public populateGiantFungiChunk(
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
  ): GiantFungiChunkData {
    const rng = mulberry32(((chunkIndex + 5120) * 2654435761 + runSeed * 2246822519) >>> 0);

    if (chunkIndex < 0) {
      this.scatterOuterFungalCanopy(chunkGroup, zStart, chunkLength, sampleCourseX, sampleGroundY, rng, []);
      return {
        chunkIndex,
        zStart,
        chunkLength,
        fungiTunnels: [],
        myceliumBridges: [],
        bouncyPads: [],
        puffballPods: [],
        fallingMushrooms: [],
        sporePools: [],
        floatingSpores: [],
      };
    }

    const fungiTunnels: DriveThroughFungiTunnel[] = [];
    const myceliumBridges: MyceliumArchBridge[] = [];
    const bouncyPads: BouncyToadstoolPad[] = [];
    const puffballPods: PuffballSporePod[] = [];
    const fallingMushrooms: FallingMushroomInstance[] = [];
    const sporePools: SporePoolZone[] = [];
    const floatingSpores: FloatingSporeCluster[] = [];
    const usedZones: Array<{ x: number; z: number; r: number }> = [];

    // 1. DRIVE-THROUGH HOLLOWED GIANT FUNGI STALK & FALLEN SPORE-LOG TUNNELS (`1 to 2` per chunk!)
    const numTunnels = 1 + (rng() < 0.65 ? 1 : 0);
    for (let t = 0; t < numTunnels; t++) {
      for (let attempt = 0; attempt < 6; attempt++) {
        const zt = zStart - lerp(22.0, chunkLength - 22.0, (t + 0.18 + rng() * 0.58) / numTunnels);
        if (zt > -30.0) continue;
        const cx = sampleCourseX(zt);
        const roadYaw = Math.atan2(-(sampleCourseX(zt - 5.0) - sampleCourseX(zt + 5.0)), 10.0);
        const tx = cx + (rng() - 0.5) * 48.0;
        const yaw = roadYaw + (rng() - 0.5) * 0.34;

        if (!usedZones.some((uz) => Math.hypot(uz.x - tx, uz.z - zt) < uz.r + 13.0)) {
          usedZones.push({ x: tx, z: zt, r: 10.5 });
          fungiTunnels.push(
            this.buildDriveThroughFungiTunnel(
              chunkGroup,
              chunkIndex,
              tx,
              sampleGroundY(tx, zt),
              zt,
              yaw,
              rng,
              anchors,
              nextAnchorId
            )
          );
          break;
        }
      }
    }

    // 2. BRAIDED GLOWING MYCELIUM & TIERED SHELF-FUNGUS ARCH BRIDGES (`1 to 2` per chunk!)
    const numBridges = 1 + (rng() < 0.58 ? 1 : 0);
    for (let b = 0; b < numBridges; b++) {
      for (let attempt = 0; attempt < 10; attempt++) {
        const zb = zStart - lerp(20.0, chunkLength - 20.0, rng());
        if (zb > -32.0) continue;
        const cx = sampleCourseX(zb);
        const roadYaw = Math.atan2(-(sampleCourseX(zb - 5.0) - sampleCourseX(zb + 5.0)), 10.0);
        const bx = cx + (rng() - 0.5) * 62.0;

        if (!usedZones.some((uz) => Math.hypot(uz.x - bx, uz.z - zb) < uz.r + 11.0)) {
          usedZones.push({ x: bx, z: zb, r: 9.5 });
          myceliumBridges.push(
            this.buildMyceliumShelfArchBridge(
              chunkGroup,
              chunkIndex,
              bx,
              sampleGroundY(bx, zb),
              zb,
              roadYaw + (rng() - 0.5) * 0.26,
              rng,
              anchors,
              nextAnchorId
            )
          );
          break;
        }
      }
    }

    // 3. COLOSSAL TITAN CANOPY TOADSTOOLS (`7 to 10` per chunk scattered across the 96m open forest!)
    //    Towering 18m-34m Amanita, Mycena, Amethyst & Chanterelle giants with fluted glowing gills,
    //    veiled ring skirts, raised warts, buttress hyphae, and hanging mycelium tendril vines!
    const numTitans = 7 + Math.floor(rng() * 4);
    for (let m = 0; m < numTitans; m++) {
      for (let attempt = 0; attempt < 10; attempt++) {
        const zm = zStart - lerp(8.0, chunkLength - 8.0, rng());
        if (zm > -26.0) continue;
        const cx = sampleCourseX(zm);
        const mx = cx + (rng() - 0.5) * 80.0;

        if (!usedZones.some((uz) => Math.hypot(uz.x - mx, uz.z - zm) < uz.r + 5.2)) {
          usedZones.push({ x: mx, z: zm, r: 3.6 });
          this.buildColossalTitanToadstool(
            chunkGroup,
            chunkIndex,
            mx,
            sampleGroundY(mx, zm),
            zm,
            rng,
            obstacles,
            nextObstacleId,
            anchors,
            rootAnchors,
            nextAnchorId,
            nextRootId
          );
          break;
        }
      }
    }

    // 4. ELASTIC BOUNCE-CAP TOADSTOOL PADS (`2 to 4` per chunk!)
    const numBounce = 2 + Math.floor(rng() * 3);
    for (let p = 0; p < numBounce; p++) {
      for (let attempt = 0; attempt < 14; attempt++) {
        const zp = zStart - lerp(10.0, chunkLength - 10.0, rng());
        if (zp > -26.0) continue;
        const cx = sampleCourseX(zp);
        const px = cx + (rng() - 0.5) * 74.0;
        if (!usedZones.some((uz) => Math.hypot(uz.x - px, uz.z - zp) < uz.r + 4.4)) {
          usedZones.push({ x: px, z: zp, r: 4.0 });
          bouncyPads.push(
            this.createBouncyToadstoolPad(chunkGroup, px, sampleGroundY(px, zp), zp, rng)
          );
          break;
        }
      }
    }

    // 5. VOLATILE SWELLING PUFFBALL SPORE-PODS (`2 to 3` per chunk!)
    const numPuffballs = 2 + Math.floor(rng() * 2);
    for (let s = 0; s < numPuffballs; s++) {
      for (let attempt = 0; attempt < 14; attempt++) {
        const zs = zStart - lerp(10.0, chunkLength - 10.0, rng());
        if (zs > -26.0) continue;
        const cx = sampleCourseX(zs);
        const sx = cx + (rng() - 0.5) * 76.0;
        if (!usedZones.some((uz) => Math.hypot(uz.x - sx, uz.z - zs) < uz.r + 3.8)) {
          usedZones.push({ x: sx, z: zs, r: 3.4 });
          puffballPods.push(
            this.createPuffballSporePod(
              chunkGroup,
              chunkIndex * 4 + s,
              sx,
              sampleGroundY(sx, zs),
              zs,
              rng
            )
          );
          break;
        }
      }
    }

    // 6. TOPPLING ROTTED GIANT TOADSTOOLS (`1 to 2` per chunk!)
    const numFalling = 1 + (rng() < 0.65 ? 1 : 0);
    for (let f = 0; f < numFalling; f++) {
      for (let attempt = 0; attempt < 16; attempt++) {
        const zf = zStart - lerp(16.0, chunkLength - 16.0, rng());
        if (zf > -30.0) continue;
        const cx = sampleCourseX(zf);
        const side = rng() < 0.5 ? -1 : 1;
        const fx = cx + side * lerp(8.0, 38.0, rng());
        if (!usedZones.some((uz) => Math.hypot(uz.x - fx, uz.z - zf) < uz.r + 4.8)) {
          usedZones.push({ x: fx, z: zf, r: 4.5 });
          const fallYaw = (side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5) + (rng() - 0.5) * 0.45;
          fallingMushrooms.push(
            this.createFallingGiantMushroom(
              chunkGroup,
              chunkIndex * 3 + f,
              fx,
              sampleGroundY(fx, zf),
              zf,
              fallYaw,
              rng
            )
          );
          break;
        }
      }
    }

    // 7. LUMINESCENT SPORE-BOG POOLS & HONEYCOMB MOREL CLUSTERS (`2 to 3` pools + `6` morel clusters!)
    const numPools = 2 + (rng() < 0.55 ? 1 : 0);
    for (let w = 0; w < numPools; w++) {
      for (let attempt = 0; attempt < 12; attempt++) {
        const zw = zStart - lerp(12.0, chunkLength - 12.0, rng());
        if (zw > -26.0) continue;
        const cx = sampleCourseX(zw);
        const wx = cx + (rng() - 0.5) * 74.0;
        if (usedZones.some((uz) => Math.hypot(uz.x - wx, uz.z - zw) < uz.r + 3.5)) continue;

        const rx = lerp(6.2, 10.5, rng());
        const rz = lerp(7.5, 13.0, rng());
        const py = sampleGroundY(wx, zw);
        const poolMesh = new THREE.Mesh(this.discGeo, this.sporePoolMat);
        poolMesh.scale.set(rx, 1, rz);
        poolMesh.position.set(wx, py + 0.05, zw);
        chunkGroup.add(poolMesh);

        // Fairy-ring of tiny glowing mushrooms around the spore pool rim!
        for (let fr = 0; fr < 7; fr++) {
          const a = (fr / 7) * Math.PI * 2 + rng() * 0.3;
          const fx = wx + Math.cos(a) * (rx + 0.6);
          const fz = zw + Math.sin(a) * (rz + 0.6);
          const miniCap = new THREE.Mesh(
            this.sculptedCapGeo,
            fr % 2 === 0 ? this.mycenaCyanCapMat : this.amethystVioletCapMat
          );
          const s = lerp(0.55, 1.05, rng());
          miniCap.scale.set(s, s * 1.1, s);
          miniCap.position.set(fx, sampleGroundY(fx, fz) + s * 0.85, fz);
          chunkGroup.add(miniCap);
        }

        sporePools.push({ x: wx, z: zw, radiusX: rx, radiusZ: rz });
        break;
      }
    }

    // Sculpted Honeycomb Morel Spires (`6` obstacles per chunk)
    for (let k = 0; k < 6; k++) {
      const zk = zStart - lerp(8.0, chunkLength - 8.0, rng());
      if (zk > -26.0) continue;
      const cx = sampleCourseX(zk);
      const kx = cx + (rng() - 0.5) * 72.0;
      if (usedZones.some((uz) => Math.hypot(uz.x - kx, uz.z - zk) < uz.r + 5.5)) continue;
      const ky = sampleGroundY(kx, zk);
      const rad = lerp(1.3, 2.2, rng());
      const hScale = lerp(2.2, 3.8, rng());

      const morelGrp = new THREE.Group();
      morelGrp.position.set(kx, ky, zk);

      const stipe = new THREE.Mesh(this.cylGeo, this.stalkCreamMat);
      stipe.scale.set(rad * 0.55, hScale * 0.9, rad * 0.55);
      stipe.position.set(0, hScale * 0.42, 0);
      morelGrp.add(stipe);

      const cap = new THREE.Mesh(this.morelHoneycombGeo, this.chanterelleGoldCapMat);
      cap.scale.set(rad, hScale * 0.95, rad);
      cap.position.set(0, hScale * 0.72, 0);
      cap.castShadow = true;
      morelGrp.add(cap);

      chunkGroup.add(morelGrp);
      obstacles.push({
        id: nextObstacleId(),
        chunkIndex,
        kind: 'boulder',
        position: new THREE.Vector3(kx, ky, zk),
        radius: rad * 0.82,
        height: hScale * 2.8,
        canShearVine: true,
      });
    }

    // 8. DRIFTING BIOLUMINESCENT SPORE ORB CLUSTERS (`5` per chunk rising gently through the forest air!)
    for (let sp = 0; sp < 5; sp++) {
      const zsp = zStart - lerp(10.0, chunkLength - 10.0, (sp + rng() * 0.7) / 5);
      const cx = sampleCourseX(zsp);
      const xsp = cx + (rng() - 0.5) * 78.0;
      const ysp = sampleGroundY(xsp, zsp) + lerp(3.5, 14.0, rng());
      floatingSpores.push(this.createFloatingSporeCluster(chunkGroup, xsp, ysp, zsp, rng));
    }

    this.scatterOuterFungalCanopy(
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
      fungiTunnels,
      myceliumBridges,
      bouncyPads,
      puffballPods,
      fallingMushrooms,
      sporePools,
      floatingSpores,
    };
  }

  // ===========================================================================
  // COLOSSAL TITAN CANOPY TOADSTOOLS (`18m - 34m` TALL WITH GILLS, SKIRT & WARTS)
  // ===========================================================================

  private pickCapAndGillMaterials(rng: () => number): {
    capMat: THREE.MeshStandardMaterial;
    gillMat: THREE.MeshStandardMaterial;
    hasSpottedWarts: boolean;
  } {
    const roll = rng();
    if (roll < 0.32) {
      return {
        capMat: this.amanitaCrimsonCapMat,
        gillMat: this.gillAmberGlowMat,
        hasSpottedWarts: true,
      };
    }
    if (roll < 0.62) {
      return {
        capMat: this.mycenaCyanCapMat,
        gillMat: this.gillCyanGlowMat,
        hasSpottedWarts: false,
      };
    }
    if (roll < 0.84) {
      return {
        capMat: this.amethystVioletCapMat,
        gillMat: this.gillVioletGlowMat,
        hasSpottedWarts: true,
      };
    }
    return {
      capMat: this.chanterelleGoldCapMat,
      gillMat: this.gillAmberGlowMat,
      hasSpottedWarts: false,
    };
  }

  private buildColossalTitanToadstool(
    chunkGroup: THREE.Group,
    chunkIndex: number,
    x: number,
    groundY: number,
    z: number,
    rng: () => number,
    obstacles: WorldObstacle[],
    nextObstacleId: () => number,
    anchors?: CanopyAnchor[],
    rootAnchors?: RootAnchor[],
    nextAnchorId?: () => number,
    nextRootId?: () => number
  ): void {
    const grp = new THREE.Group();
    grp.position.set(x, groundY - 0.35, z);
    grp.rotation.y = rng() * Math.PI * 2;

    const stalkH = lerp(16.5, 31.0, rng());
    const stalkR = lerp(1.35, 2.35, rng());
    const capR = lerp(7.8, 14.2, rng());
    const stalkMat = rng() < 0.58 ? this.stalkCreamMat : this.stalkVioletFibrousMat;
    const { capMat, gillMat, hasSpottedWarts } = this.pickCapAndGillMaterials(rng);

    // 1. Twisted Fibrous Stalk with Bulbous Volva Base!
    const stalk = new THREE.Mesh(this.twistedStalkGeo, stalkMat);
    stalk.scale.set(stalkR, stalkH, stalkR);
    stalk.castShadow = true;
    stalk.receiveShadow = true;
    grp.add(stalk);

    // 2. Buttress Mycelium Root Tendrils radiating across the mossy ground!
    for (let r = 0; r < 4; r++) {
      const ang = (r / 4) * Math.PI * 2 + rng() * 0.5;
      const rootCord = new THREE.Mesh(this.torusArchGeo, this.myceliumCordMat);
      rootCord.scale.set(stalkR * 1.45, 1.35, 1.8);
      rootCord.rotation.y = ang;
      rootCord.position.set(Math.cos(ang) * stalkR * 0.9, 0.25, Math.sin(ang) * stalkR * 0.9);
      grp.add(rootCord);
    }

    // 3. Stacked Polypore Bracket Shelves climbing the giant stem!
    for (let sh = 0; sh < 3; sh++) {
      const shAng = sh * 2.1 + rng();
      const shY = stalkH * (0.22 + sh * 0.2);
      const bracket = new THREE.Mesh(this.polyporeBracketGeo, this.polyporeShelfMat);
      const bs = lerp(1.5, 2.6, rng());
      bracket.scale.set(bs, bs, bs);
      bracket.rotation.y = shAng;
      bracket.position.set(Math.cos(shAng) * stalkR * 0.72, shY, Math.sin(shAng) * stalkR * 0.72);
      bracket.castShadow = true;
      grp.add(bracket);
    }

    // 4. Membranous Ring Skirt (`Annulus`) below the gills!
    const annulus = new THREE.Mesh(this.gillUndersideGeo, stalkMat);
    annulus.scale.set(stalkR * 1.95, 2.4, stalkR * 1.95);
    annulus.position.set(0, stalkH * 0.78, 0);
    grp.add(annulus);

    // 5. Sculpted Wavy Canopy Cap + Glowing Fluted Radial Gill Underside!
    const capMesh = new THREE.Mesh(
      rng() < 0.5 ? this.wideCanopyCapGeo : this.sculptedCapGeo,
      capMat
    );
    capMesh.scale.set(capR, capR * 0.65, capR);
    capMesh.position.set(0, stalkH - 0.35, 0);
    capMesh.castShadow = true;
    grp.add(capMesh);

    const gills = new THREE.Mesh(this.gillUndersideGeo, gillMat);
    gills.scale.set(capR * 0.96, capR * 0.42, capR * 0.96);
    gills.position.set(0, stalkH - 0.28, 0);
    grp.add(gills);

    // 6. Raised Velum Spots / Warts dotting Amanita & Amethyst caps!
    if (hasSpottedWarts) {
      for (let w = 0; w < 9; w++) {
        const wa = (w / 9) * Math.PI * 2 + rng() * 0.4;
        const wr = lerp(0.28, 0.78, (w % 3) / 2.2);
        const wart = new THREE.Mesh(this.wartBlobGeo, this.capWartWhiteMat);
        const ws = capR * lerp(0.06, 0.11, rng());
        wart.scale.set(ws * 1.3, ws * 0.65, ws * 1.3);
        wart.position.set(
          Math.cos(wa) * capR * wr,
          stalkH + capR * (0.28 * (1.0 - wr * wr * 0.68)),
          Math.sin(wa) * capR * wr
        );
        grp.add(wart);
      }
    }

    chunkGroup.add(grp);

    obstacles.push({
      id: nextObstacleId(),
      chunkIndex,
      kind: 'titan_tree',
      position: new THREE.Vector3(x, groundY, z),
      radius: stalkR * 0.88,
      height: stalkH,
      canShearVine: true,
    });

    // Hanging glowing mycelium tendrils from the colossal mushroom rim!
    if (anchors && nextAnchorId && rng() < 0.72) {
      const va = rng() * Math.PI * 2;
      const vx = x + Math.cos(va) * (capR * 0.72);
      const vz = z + Math.sin(va) * (capR * 0.72);
      const anchorY = groundY + Math.min(stalkH - 0.8, 16.5);
      anchors.push({
        id: nextAnchorId(),
        chunkIndex,
        position: new THREE.Vector3(vx, anchorY, vz),
        branchTangent: new THREE.Vector3(-Math.sin(va), 0, Math.cos(va)),
        trailCenterBelow: new THREE.Vector3(vx, groundY, vz),
        trailHalfWidth: 18.0,
        preferredArchetype: rng() < 0.6 ? 'CURTAIN' : 'STRIKER',
      });
    }

    if (rootAnchors && nextRootId && rng() < 0.45) {
      rootAnchors.push({
        id: nextRootId(),
        chunkIndex,
        position: new THREE.Vector3(x + stalkR, groundY + 0.2, z),
        reachTargetPos: new THREE.Vector3(x + (rng() < 0.5 ? -7.0 : 7.0), groundY + 0.6, z - 4.5),
      });
    }
  }

  // ===========================================================================
  // DRIVE-THROUGH HOLLOWED GIANT FUNGI STALK & SPORE-LOG TUNNELS
  // ===========================================================================

  private buildDriveThroughFungiTunnel(
    chunkGroup: THREE.Group,
    chunkIndex: number,
    centerX: number,
    baseY: number,
    centerZ: number,
    yaw: number,
    rng: () => number,
    anchors?: CanopyAnchor[],
    nextAnchorId?: () => number
  ): DriveThroughFungiTunnel {
    const halfWidth = lerp(6.4, 7.8, rng());
    const halfLength = lerp(15.5, 19.5, rng());
    const hasShelfRamp = rng() < 0.76;
    const rampSide = rng() < 0.5 ? -1 : 1;
    const deckHeight = 4.65;

    const grp = new THREE.Group();
    grp.position.set(centerX, baseY, centerZ);
    grp.rotation.y = yaw;

    // Spongy Mycelium Floor Mat (`y = +0.12m`)
    const floorMatMesh = new THREE.Mesh(this.boxGeo, this.stalkCreamMat);
    floorMatMesh.scale.set(halfWidth * 1.9, 0.34, halfLength * 2.0);
    floorMatMesh.position.set(0, -0.02, 0);
    floorMatMesh.receiveShadow = true;
    grp.add(floorMatMesh);

    // Arched Fibrous Hollowed Fungal Trunk Ribs + Outer Polypore Brackets + Inner Glowing Gills!
    const archCount = 9;
    for (let i = 0; i < archCount; i++) {
      const rz = lerp(-halfLength + 1.6, halfLength - 1.6, i / (archCount - 1));
      const arch = new THREE.Mesh(this.torusArchGeo, this.stalkVioletFibrousMat);
      arch.scale.set(halfWidth, 7.6, 3.2);
      arch.position.set(0, 0.3, rz);
      arch.castShadow = true;
      grp.add(arch);

      // Glowing bioluminescent shelf fungi lining the inner tunnel walls!
      const side = i % 2 === 0 ? -1 : 1;
      const innerGlow = new THREE.Mesh(
        this.polyporeBracketGeo,
        i % 3 === 0 ? this.gillCyanGlowMat : this.gillVioletGlowMat
      );
      innerGlow.scale.set(1.35, 1.15, 1.35);
      innerGlow.rotation.y = side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
      innerGlow.position.set(side * (halfWidth - 0.55), 2.8 + (i % 2) * 1.2, rz);
      grp.add(innerGlow);

      // Giant external toadstool sprouts growing right out of the fallen fungal log!
      if (i === 2 || i === 6) {
        const sproutSide = i === 2 ? -1 : 1;
        const sproutStalk = new THREE.Mesh(this.twistedStalkGeo, this.stalkCreamMat);
        sproutStalk.scale.set(0.85, 7.5, 0.85);
        sproutStalk.position.set(sproutSide * (halfWidth + 0.6), 4.8, rz);
        sproutStalk.rotation.z = -sproutSide * 0.28;
        grp.add(sproutStalk);

        const sproutCap = new THREE.Mesh(
          this.sculptedCapGeo,
          i === 2 ? this.amanitaCrimsonCapMat : this.mycenaCyanCapMat
        );
        sproutCap.scale.set(4.6, 3.1, 4.6);
        sproutCap.position.set(sproutSide * (halfWidth + 2.5), 11.8, rz);
        sproutCap.castShadow = true;
        grp.add(sproutCap);
      }
    }

    // Optional Interior Polypore Shelf-Fungus Ramp (`0m -> +4.65m`) along one inner wall!
    if (hasShelfRamp) {
      const rampW = halfWidth * 0.84;
      const rampX = rampSide * (halfWidth * 0.44);
      const rampLen = halfLength * 0.9;
      const pitch = Math.atan2(deckHeight, rampLen);

      const rampSlab = new THREE.Mesh(this.boxGeo, this.polyporeShelfMat);
      rampSlab.scale.set(rampW, 0.52, Math.hypot(rampLen, deckHeight));
      rampSlab.position.set(rampX, deckHeight * 0.5, halfLength * 0.44);
      rampSlab.rotation.x = pitch;
      rampSlab.castShadow = true;
      rampSlab.receiveShadow = true;
      grp.add(rampSlab);

      const upperShelf = new THREE.Mesh(this.boxGeo, this.polyporeShelfMat);
      upperShelf.scale.set(rampW, 0.56, halfLength * 0.95);
      upperShelf.position.set(rampX, deckHeight - 0.24, -halfLength * 0.48);
      upperShelf.castShadow = true;
      upperShelf.receiveShadow = true;
      grp.add(upperShelf);
    }

    if (anchors && nextAnchorId) {
      anchors.push({
        id: nextAnchorId(),
        chunkIndex,
        position: new THREE.Vector3(centerX, baseY + 7.4, centerZ),
        branchTangent: new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)),
        trailCenterBelow: new THREE.Vector3(centerX, baseY + 0.15, centerZ),
        trailHalfWidth: halfWidth,
        preferredArchetype: 'CURTAIN',
      });
    }

    chunkGroup.add(grp);

    return {
      centerX,
      baseY,
      centerZ,
      yaw,
      cosYaw: Math.cos(yaw),
      sinYaw: Math.sin(yaw),
      halfWidth,
      halfLength,
      hasShelfRamp,
      rampSide,
      deckHeight,
    };
  }

  // ===========================================================================
  // BRAIDED GLOWING MYCELIUM & TIERED SHELF-FUNGUS ARCH BRIDGES
  // ===========================================================================

  private buildMyceliumShelfArchBridge(
    chunkGroup: THREE.Group,
    chunkIndex: number,
    centerX: number,
    baseY: number,
    centerZ: number,
    yaw: number,
    rng: () => number,
    anchors?: CanopyAnchor[],
    nextAnchorId?: () => number
  ): MyceliumArchBridge {
    const halfWidth = lerp(4.8, 6.4, rng());
    const halfSpanZ = lerp(18.5, 23.5, rng());
    const peakHeight = lerp(4.6, 5.6, rng());

    const grp = new THREE.Group();
    grp.position.set(centerX, baseY, centerZ);
    grp.rotation.y = yaw;

    const segs = 11;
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

      // Braided Mycelium Cord Deck + Overlapping Polypore Shelf Rim!
      const cordDeck = new THREE.Mesh(this.boxGeo, this.myceliumCordMat);
      cordDeck.scale.set(halfWidth * 1.92, 0.68, Math.hypot(segLen, y1 - y0) + 0.35);
      cordDeck.position.set(0, yMid - 0.3, zMid);
      cordDeck.rotation.x = pitch;
      cordDeck.castShadow = true;
      cordDeck.receiveShadow = true;
      grp.add(cordDeck);

      for (const side of [-1, 1]) {
        const shelfRim = new THREE.Mesh(this.polyporeBracketGeo, this.polyporeShelfMat);
        shelfRim.scale.set(2.2, 1.4, 2.2);
        shelfRim.rotation.y = side > 0 ? 0 : Math.PI;
        shelfRim.position.set(side * (halfWidth - 0.35), yMid - 0.1, zMid);
        grp.add(shelfRim);
      }

      if (i % 3 === 1) {
        const side = i % 2 === 0 ? -1 : 1;
        const lanternCap = new THREE.Mesh(
          this.sculptedCapGeo,
          side > 0 ? this.mycenaCyanCapMat : this.amethystVioletCapMat
        );
        lanternCap.scale.set(1.25, 1.05, 1.25);
        lanternCap.position.set(side * (halfWidth + 0.2), yMid + 1.15, zMid);
        grp.add(lanternCap);
      }
    }

    if (anchors && nextAnchorId && rng() < 0.7) {
      anchors.push({
        id: nextAnchorId(),
        chunkIndex,
        position: new THREE.Vector3(centerX, baseY + peakHeight + 4.5, centerZ),
        branchTangent: new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)),
        trailCenterBelow: new THREE.Vector3(centerX, baseY + peakHeight, centerZ),
        trailHalfWidth: halfWidth,
        preferredArchetype: 'STRIKER',
      });
    }

    chunkGroup.add(grp);

    return {
      centerX,
      baseY,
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
  // ELASTIC BOUNCE-CAP PADS, VOLATILE PUFFBALLS & TOPPLING TOADSTOOLS
  // ===========================================================================

  private createBouncyToadstoolPad(
    chunkGroup: THREE.Group,
    x: number,
    baseY: number,
    z: number,
    rng: () => number
  ): BouncyToadstoolPad {
    const radius = lerp(3.4, 4.5, rng());
    const capHeight = lerp(1.35, 1.85, rng());
    const root = new THREE.Group();
    root.position.set(x, baseY, z);

    const shortStipe = new THREE.Mesh(this.cylGeo, this.stalkCreamMat);
    shortStipe.scale.set(radius * 0.42, capHeight * 0.85, radius * 0.42);
    shortStipe.position.set(0, capHeight * 0.35, 0);
    root.add(shortStipe);

    const capGroup = new THREE.Group();
    capGroup.position.set(0, capHeight * 0.68, 0);

    const cushionCap = new THREE.Mesh(this.wideCanopyCapGeo, this.bouncyCapMagentaMat);
    cushionCap.scale.set(radius, capHeight * 0.95, radius);
    cushionCap.castShadow = true;
    cushionCap.receiveShadow = true;
    capGroup.add(cushionCap);

    const glowRing = new THREE.Mesh(this.gillUndersideGeo, this.gillVioletGlowMat);
    glowRing.scale.set(radius * 0.94, capHeight * 0.5, radius * 0.94);
    capGroup.add(glowRing);

    root.add(capGroup);
    chunkGroup.add(root);

    return {
      x,
      baseY,
      z,
      radius,
      capHeight,
      squishTimer: 0,
      capGroup,
    };
  }

  private createPuffballSporePod(
    chunkGroup: THREE.Group,
    id: number,
    x: number,
    baseY: number,
    z: number,
    rng: () => number
  ): PuffballSporePod {
    const radius = lerp(2.1, 2.95, rng());
    const root = new THREE.Group();
    root.position.set(x, baseY, z);

    const podMesh = new THREE.Mesh(this.wartBlobGeo, this.puffballSacMat);
    podMesh.scale.set(radius, radius * 0.88, radius);
    podMesh.position.set(0, radius * 0.65, 0);
    podMesh.castShadow = true;
    root.add(podMesh);

    const cloudGroup = new THREE.Group();
    cloudGroup.visible = false;
    for (let c = 0; c < 5; c++) {
      const puff = new THREE.Mesh(this.wartBlobGeo, this.sporeCloudMat);
      const a = (c / 5) * Math.PI * 2;
      puff.scale.set(1.6, 1.35, 1.6);
      puff.position.set(Math.cos(a) * 1.4, 1.8 + (c % 2) * 1.1, Math.sin(a) * 1.4);
      cloudGroup.add(puff);
    }
    root.add(cloudGroup);
    chunkGroup.add(root);

    return {
      id,
      x,
      baseY,
      z,
      radius,
      state: 'DORMANT_GROWING',
      timer: rng() * 3.2,
      cycleDelay: lerp(4.0, 6.8, rng()),
      shockwaveAge: 99,
      podMesh,
      cloudGroup,
    };
  }

  private createFallingGiantMushroom(
    chunkGroup: THREE.Group,
    id: number,
    pivotX: number,
    baseY: number,
    pivotZ: number,
    fallYaw: number,
    rng: () => number
  ): FallingMushroomInstance {
    const stalkLength = lerp(14.5, 19.5, rng());
    const stalkRadius = lerp(1.05, 1.45, rng());
    const capR = lerp(5.4, 7.2, rng());
    const { capMat, gillMat } = this.pickCapAndGillMaterials(rng);

    const host = new THREE.Group();
    host.position.set(pivotX, baseY, pivotZ);
    host.rotation.y = fallYaw;

    const pivotGroup = new THREE.Group();
    const stalk = new THREE.Mesh(this.twistedStalkGeo, this.stalkCreamMat);
    stalk.scale.set(stalkRadius, stalkLength, stalkRadius);
    stalk.castShadow = true;
    pivotGroup.add(stalk);

    const cap = new THREE.Mesh(this.sculptedCapGeo, capMat);
    cap.scale.set(capR, capR * 0.62, capR);
    cap.position.set(0, stalkLength - 0.3, 0);
    cap.castShadow = true;
    pivotGroup.add(cap);

    const gills = new THREE.Mesh(this.gillUndersideGeo, gillMat);
    gills.scale.set(capR * 0.94, capR * 0.4, capR * 0.94);
    gills.position.set(0, stalkLength - 0.25, 0);
    pivotGroup.add(gills);

    host.add(pivotGroup);
    chunkGroup.add(host);

    const cosFall = Math.cos(fallYaw);
    const sinFall = Math.sin(fallYaw);
    // Rotating around local X (`pivotGroup.rotation.x = +tiltAngle`) tips local +Y toward local +Z!
    // In world space (`rotation.y = fallYaw`), local `+Z` maps to `(sinFall, 0, cosFall)`.
    const impactX = pivotX + sinFall * stalkLength * 0.75;
    const impactZ = pivotZ + cosFall * stalkLength * 0.75;

    return {
      id,
      pivotX,
      baseY,
      pivotZ,
      fallYaw,
      cosFall,
      sinFall,
      stalkLength,
      stalkRadius,
      state: 'STANDING',
      timer: rng() * 2.5,
      triggerDelay: lerp(4.8, 8.2, rng()),
      tiltAngle: 0.08,
      shockwaveAge: 99,
      impactX,
      impactZ,
      pivotGroup,
    };
  }

  private createFloatingSporeCluster(
    chunkGroup: THREE.Group,
    x: number,
    y: number,
    z: number,
    rng: () => number
  ): FloatingSporeCluster {
    const group = new THREE.Group();
    group.position.set(x, y, z);

    for (let i = 0; i < 4; i++) {
      const orb = new THREE.Mesh(
        this.wartBlobGeo,
        i % 2 === 0 ? this.gillCyanGlowMat : this.gillVioletGlowMat
      );
      const r = lerp(0.24, 0.48, rng());
      orb.scale.setScalar(r);
      orb.position.set((rng() - 0.5) * 3.8, (rng() - 0.5) * 2.4, (rng() - 0.5) * 3.8);
      group.add(orb);
    }

    chunkGroup.add(group);
    return {
      group,
      baseX: x,
      baseY: y,
      baseZ: z,
      phase: rng() * Math.PI * 2,
      speed: lerp(0.9, 1.6, rng()),
    };
  }

  private scatterOuterFungalCanopy(
    chunkGroup: THREE.Group,
    zStart: number,
    chunkLength: number,
    sampleCourseX: (z: number) => number,
    sampleGroundY: (x: number, z: number) => number,
    rng: () => number,
    usedZones: Array<{ x: number; z: number; r: number }>
  ): void {
    for (let i = 0; i < 14; i++) {
      const z = zStart - rng() * chunkLength;
      const cx = sampleCourseX(z);
      const side = i % 2 === 0 ? -1 : 1;
      const x = cx + side * lerp(40.0, 74.0, rng());
      if (usedZones.some((uz) => Math.hypot(uz.x - x, uz.z - z) < uz.r + 6.0)) continue;

      const y = sampleGroundY(x, z);
      const h = lerp(20.0, 38.0, rng());
      const rCap = lerp(9.0, 16.5, rng());
      const { capMat, gillMat } = this.pickCapAndGillMaterials(rng);

      const mGrp = new THREE.Group();
      mGrp.position.set(x, y - 0.5, z);
      mGrp.rotation.y = rng() * Math.PI * 2;

      const st = new THREE.Mesh(this.twistedStalkGeo, this.stalkCreamMat);
      st.scale.set(lerp(1.5, 2.5, rng()), h, lerp(1.5, 2.5, rng()));
      mGrp.add(st);

      const cp = new THREE.Mesh(this.wideCanopyCapGeo, capMat);
      cp.scale.set(rCap, rCap * 0.6, rCap);
      cp.position.set(0, h - 0.3, 0);
      mGrp.add(cp);

      const gl = new THREE.Mesh(this.gillUndersideGeo, gillMat);
      gl.scale.set(rCap * 0.94, rCap * 0.38, rCap * 0.94);
      gl.position.set(0, h - 0.25, 0);
      mGrp.add(gl);

      chunkGroup.add(mGrp);
    }
  }

  // ===========================================================================
  // LIVE ANIMATION, MULTI-FLOOR HEIGHTS, SPORE FORCES & 240Hz COLLISIONS
  // ===========================================================================

  public updateGiantFungiChunk(
    data: GiantFungiChunkData,
    elapsed: number,
    dt: number,
    vehiclePos?: THREE.Vector3
  ): void {
    this.bounceCooldown = Math.max(0, this.bounceCooldown - dt);
    this.bumpCooldown = Math.max(0, this.bumpCooldown - dt);

    // 1. Elastic Bounce-Cap Toadstool Squish Animation
    for (let i = 0; i < data.bouncyPads.length; i++) {
      const bp = data.bouncyPads[i];
      if (bp.squishTimer > 0) {
        bp.squishTimer = Math.max(0, bp.squishTimer - dt);
        const s = Math.sin((bp.squishTimer / 0.45) * Math.PI);
        bp.capGroup.scale.set(1.0 + s * 0.22, 1.0 - s * 0.34, 1.0 + s * 0.22);
      } else {
        bp.capGroup.scale.set(1, 1, 1);
      }
    }

    // 2. Volatile Swelling Puffball Spore-Pods!
    for (let i = 0; i < data.puffballPods.length; i++) {
      const pod = data.puffballPods[i];
      pod.timer += dt;
      if (pod.shockwaveAge < 2.0) pod.shockwaveAge += dt;

      const carNear =
        vehiclePos !== undefined && Math.hypot(vehiclePos.x - pod.x, vehiclePos.z - pod.z) < 17.5;

      if (pod.state === 'DORMANT_GROWING') {
        const breathe = 1.0 + Math.sin(elapsed * 2.4 + pod.id) * 0.05;
        pod.podMesh.scale.set(pod.radius * breathe, pod.radius * 0.88 * breathe, pod.radius * breathe);
        pod.cloudGroup.visible = false;
        if (carNear || pod.timer >= pod.cycleDelay) {
          pod.state = 'SWELLING_THROB';
          pod.timer = 0;
        }
      } else if (pod.state === 'SWELLING_THROB') {
        const throb = 1.18 + Math.sin(elapsed * 38.0) * 0.1;
        pod.podMesh.scale.set(pod.radius * throb, pod.radius * 0.96 * throb, pod.radius * throb);
        if (pod.timer >= 0.85) {
          pod.state = 'SPORE_BURST';
          pod.timer = 0;
          pod.shockwaveAge = 0.0;
          pod.cloudGroup.visible = true;
          const hitCar =
            vehiclePos !== undefined &&
            Math.hypot(vehiclePos.x - pod.x, vehiclePos.z - pod.z) < pod.radius + 9.0;
          this.onPuffballSporeBurst?.(new THREE.Vector3(pod.x, pod.baseY + 1.5, pod.z), hitCar);
        }
      } else if (pod.state === 'SPORE_BURST') {
        const u = clamp(pod.timer / 0.9, 0, 1);
        pod.podMesh.scale.set(pod.radius * 0.65, pod.radius * 0.35, pod.radius * 0.65);
        const cloudExpand = lerp(0.8, 3.4, u);
        pod.cloudGroup.scale.set(cloudExpand, cloudExpand * 0.85, cloudExpand);
        if (u >= 1.0) {
          pod.state = 'DEFLATED_REST';
          pod.timer = 0;
          pod.cloudGroup.visible = false;
        }
      } else if (pod.state === 'DEFLATED_REST') {
        const regrow = clamp(pod.timer / 2.6, 0, 1);
        const s = lerp(0.45, 1.0, regrow);
        pod.podMesh.scale.set(pod.radius * s, pod.radius * 0.88 * s, pod.radius * s);
        if (regrow >= 1.0) {
          pod.state = 'DORMANT_GROWING';
          pod.timer = 0;
        }
      }
    }

    // 3. Toppling Rotted Giant Toadstool Trees!
    for (let i = 0; i < data.fallingMushrooms.length; i++) {
      const fm = data.fallingMushrooms[i];
      fm.timer += dt;
      if (fm.shockwaveAge < 2.0) fm.shockwaveAge += dt;

      const distCar = vehiclePos
        ? Math.hypot(vehiclePos.x - fm.pivotX, vehiclePos.z - fm.pivotZ)
        : 999;
      const carApproaching =
        vehiclePos !== undefined &&
        vehiclePos.z - fm.pivotZ < 56.0 &&
        vehiclePos.z - fm.pivotZ > -14.0 &&
        distCar < 64.0;

      if (fm.state === 'STANDING') {
        fm.tiltAngle = 0.08 + Math.sin(elapsed * 1.9 + fm.id) * 0.015;
        if (carApproaching || fm.timer > fm.triggerDelay) {
          fm.state = 'CREAKING';
          fm.timer = 0;
          this.onGiantMushroomStartCreak?.(new THREE.Vector3(fm.pivotX, fm.baseY + 8.0, fm.pivotZ));
        }
      } else if (fm.state === 'CREAKING') {
        fm.tiltAngle = 0.14 + Math.sin(elapsed * 40.0) * 0.035;
        if (fm.timer >= 1.05) {
          fm.state = 'TOPPLING';
          fm.timer = 0;
        }
      } else if (fm.state === 'TOPPLING') {
        const u = clamp(fm.timer / 0.74, 0, 1);
        fm.tiltAngle = lerp(0.14, 1.47, u * u);
        if (u >= 1.0) {
          fm.state = 'FALLEN_STALK';
          fm.timer = 0;
          fm.shockwaveAge = 0.0;
          this.onGiantMushroomSlam?.(new THREE.Vector3(fm.impactX, fm.baseY + 1.2, fm.impactZ));
        }
      } else if (fm.state === 'FALLEN_STALK') {
        fm.tiltAngle = 1.47;
        if (fm.timer > 6.5 && distCar > 36.0) {
          fm.state = 'STANDING';
          fm.timer = 0;
          fm.tiltAngle = 0.08;
        }
      }

      fm.pivotGroup.rotation.x = fm.tiltAngle;
    }

    // 4. Drifting Bioluminescent Spore Motes!
    for (let i = 0; i < data.floatingSpores.length; i++) {
      const fs = data.floatingSpores[i];
      const p = elapsed * fs.speed + fs.phase;
      fs.group.position.set(
        fs.baseX + Math.sin(p * 0.7) * 2.4,
        fs.baseY + Math.sin(p) * 1.4,
        fs.baseZ + Math.cos(p * 0.6) * 2.0
      );
      fs.group.rotation.y = p * 0.45;
    }
  }

  public sampleHeightInChunk(
    data: GiantFungiChunkData,
    x: number,
    z: number,
    baseGroundY: number,
    referenceY?: number
  ): { height: number; waterDepth: number } {
    const refY = referenceY ?? 100.0;
    let bestH = baseGroundY;
    let waterDepth = 0;

    // 1. Luminescent Spore-Bog Pools
    for (let i = 0; i < data.sporePools.length; i++) {
      const sp = data.sporePools[i];
      const nx = (x - sp.x) / sp.radiusX;
      const nz = (z - sp.z) / sp.radiusZ;
      const rSq = nx * nx + nz * nz;
      if (rSq < 1.0) {
        const dip = (1.0 - rSq) * 0.24;
        bestH -= dip;
        waterDepth = Math.max(waterDepth, dip + 0.04);
      }
    }

    // 2. Braided Glowing Mycelium & Shelf-Fungus Arch Bridges (`br.baseY -> +peakHeight -> br.baseY`)
    for (let i = 0; i < data.myceliumBridges.length; i++) {
      const br = data.myceliumBridges[i];
      const dx = x - br.centerX;
      const dz = z - br.centerZ;
      const lx = dx * br.cosYaw - dz * br.sinYaw;
      const lz = dx * br.sinYaw + dz * br.cosYaw;

      if (Math.abs(lx) <= br.halfWidth - 0.25 && Math.abs(lz) <= br.halfSpanZ) {
        const u = clamp((br.halfSpanZ - lz) / (br.halfSpanZ * 2.0), 0, 1);
        const rise = br.peakHeight * Math.sin(Math.PI * u);
        const archH = br.baseY + rise;
        if (rise < 1.75 || refY >= archH - 1.55) {
          bestH = Math.max(bestH, archH);
          waterDepth = 0;
        }
      }
    }

    // 3. Drive-Through Hollowed Giant Fungi Stalks + Interior Polypore Shelf Ramp (`+4.65m`)
    for (let i = 0; i < data.fungiTunnels.length; i++) {
      const ft = data.fungiTunnels[i];
      const dx = x - ft.centerX;
      const dz = z - ft.centerZ;
      const lx = dx * ft.cosYaw - dz * ft.sinYaw;
      const lz = dx * ft.sinYaw + dz * ft.cosYaw;

      if (Math.abs(lx) <= ft.halfWidth - 0.4 && Math.abs(lz) <= ft.halfLength + 0.5) {
        let h = Math.max(bestH, ft.baseY + 0.14);
        if (ft.hasShelfRamp && lx * ft.rampSide >= 0.0) {
          if (lz > 0) {
            const u = clamp((ft.halfLength * 0.9 - lz) / (ft.halfLength * 0.9), 0, 1);
            const rise = u * ft.deckHeight;
            const rH = ft.baseY + 0.14 + rise;
            if (rise < 1.65 || refY >= rH - 1.5) h = Math.max(h, rH);
          } else if (refY >= ft.baseY + ft.deckHeight - 1.5) {
            h = ft.baseY + 0.14 + ft.deckHeight;
          }
        }
        bestH = Math.max(bestH, h);
        waterDepth = 0;
      }
    }

    // 4. Elastic Bounce-Cap Toadstool Pads (`smooth fleshy dome`)
    for (let i = 0; i < data.bouncyPads.length; i++) {
      const bp = data.bouncyPads[i];
      const d = Math.hypot(x - bp.x, z - bp.z);
      if (d < bp.radius) {
        const dome = Math.cos((d / bp.radius) * Math.PI * 0.5) * bp.capHeight;
        bestH = Math.max(bestH, bp.baseY + dome);
        waterDepth = 0;
      }
    }

    // 5. Fallen Giant Toadstool Stalk Ramp (`when FALLEN_STALK`)
    for (let i = 0; i < data.fallingMushrooms.length; i++) {
      const fm = data.fallingMushrooms[i];
      if (fm.state === 'FALLEN_STALK') {
        const dx = x - fm.pivotX;
        const dz = z - fm.pivotZ;
        const along = dx * fm.sinFall + dz * fm.cosFall;
        const perp = Math.abs(dx * fm.cosFall - dz * fm.sinFall);
        if (along >= 0 && along <= fm.stalkLength * 0.92 && perp <= fm.stalkRadius * 1.65) {
          const profile = Math.cos((perp / (fm.stalkRadius * 1.65)) * Math.PI * 0.5);
          bestH = Math.max(bestH, fm.baseY + profile * (fm.stalkRadius * 1.45));
        }
      }
    }

    return { height: bestH, waterDepth };
  }

  public sampleFungiForcesInChunk(
    data: GiantFungiChunkData,
    carPos: THREE.Vector3,
    outForce: THREE.Vector3
  ): boolean {
    let applied = false;

    // 1. Elastic Bounce-Cap Toadstool Spring Launch!
    for (let i = 0; i < data.bouncyPads.length; i++) {
      const bp = data.bouncyPads[i];
      const d = Math.hypot(carPos.x - bp.x, carPos.z - bp.z);
      if (d < bp.radius * 0.85 && Math.abs(carPos.y - (bp.baseY + bp.capHeight)) < 2.1) {
        outForce.y += 28500.0;
        applied = true;
        bp.squishTimer = 0.45;
        if (this.bounceCooldown <= 0) {
          this.bounceCooldown = 0.65;
          this.onToadstoolCapBounce?.(carPos.clone());
        }
      }
    }

    // 2. Volatile Puffball Spore-Burst Radial Shockwave!
    for (let i = 0; i < data.puffballPods.length; i++) {
      const pod = data.puffballPods[i];
      if (pod.shockwaveAge >= 0 && pod.shockwaveAge < 0.55) {
        const dx = carPos.x - pod.x;
        const dz = carPos.z - pod.z;
        const d = Math.hypot(dx, dz);
        if (d < 13.5) {
          const atten = (1.0 - d / 13.5) * (1.0 - pod.shockwaveAge / 0.55);
          const invD = d > 0.25 ? 1.0 / d : 0;
          outForce.addScaledVector(
            this._tmpVec.set(dx * invD, 0.48, dz * invD),
            21500.0 * atten
          );
          applied = true;
        }
      }
    }

    // 3. Toppling Giant Toadstool Impact Shockwave!
    for (let i = 0; i < data.fallingMushrooms.length; i++) {
      const fm = data.fallingMushrooms[i];
      if (fm.shockwaveAge >= 0 && fm.shockwaveAge < 0.55) {
        const dx = carPos.x - fm.impactX;
        const dz = carPos.z - fm.impactZ;
        const d = Math.hypot(dx, dz);
        if (d < 14.0) {
          const atten = (1.0 - d / 14.0) * (1.0 - fm.shockwaveAge / 0.55);
          const invD = d > 0.25 ? 1.0 / d : 0;
          outForce.addScaledVector(
            this._tmpVec.set(dx * invD, 0.42, dz * invD),
            23000.0 * atten
          );
          applied = true;
        }
      }
    }

    return applied;
  }

  public resolveCollisionsInChunk(
    data: GiantFungiChunkData,
    pos: THREE.Vector3,
    vel: THREE.Vector3,
    carRadius = 1.95
  ): void {
    // 1. Hollowed Giant Fungi Stalk Side-Wall Ribs (interior open fore & aft!)
    for (let i = 0; i < data.fungiTunnels.length; i++) {
      const ft = data.fungiTunnels[i];
      const dx = pos.x - ft.centerX;
      const dz = pos.z - ft.centerZ;
      const lx = dx * ft.cosYaw - dz * ft.sinYaw;
      const lz = dx * ft.sinYaw + dz * ft.cosYaw;

      if (Math.abs(lz) > ft.halfLength || pos.y > ft.baseY + 7.4) continue;

      for (const side of [-1, 1]) {
        const wallX = side * (ft.halfWidth - 0.35);
        const dist = Math.abs(lx - wallX);
        const minClear = 0.55 + carRadius * 0.72;
        if (dist < minClear) {
          const pushSign = lx < wallX ? -1 : 1;
          const pen = minClear - dist;
          const wx = pushSign * ft.cosYaw;
          const wz = -pushSign * ft.sinYaw;
          pos.x += wx * pen;
          pos.z += wz * pen;

          const vn = vel.x * wx + vel.z * wz;
          if (vn < 0) {
            vel.x -= 1.25 * vn * wx;
            vel.z -= 1.25 * vn * wz;
          }
          if (this.bumpCooldown <= 0) {
            this.bumpCooldown = 0.45;
            this.onTunnelWallBump?.(pos.clone());
          }
        }
      }
    }

    // 2. Standing / Creaking Giant Mushroom Pivot Base Deflection
    for (let i = 0; i < data.fallingMushrooms.length; i++) {
      const fm = data.fallingMushrooms[i];
      if (fm.state === 'STANDING' || fm.state === 'CREAKING') {
        const dx = pos.x - fm.pivotX;
        const dz = pos.z - fm.pivotZ;
        const d = Math.hypot(dx, dz);
        const minD = fm.stalkRadius + carRadius * 0.75;
        if (d < minD && d > 0.01 && pos.y < fm.baseY + fm.stalkLength) {
          const nx = dx / d;
          const nz = dz / d;
          pos.x += nx * (minD - d);
          pos.z += nz * (minD - d);
          const vn = vel.x * nx + vel.z * nz;
          if (vn < 0) {
            vel.x -= 1.25 * vn * nx;
            vel.z -= 1.25 * vn * nz;
          }
        }
      }
    }
  }
}
