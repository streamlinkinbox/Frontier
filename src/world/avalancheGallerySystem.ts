import * as THREE from 'three';
import { clamp, lerp, mulberry32, smoothstep } from '../math/noise';
import { ProceduralTextureLibrary } from '../graphics/proceduralTextures';

export interface SnowShedRamp {
  localX: number;
  halfWidth: number;
  zAft: number;
  zFore: number;
  yAft: number;
  yFore: number;
}

export interface SnowShedGallerySpan {
  centerX: number;
  centerZ: number;
  yaw: number;
  halfWidth: number;
  halfLength: number;
  lowerDeckY: number;
  roofBaseY: number;
  roofLateralSlope: number; // Tilts roof down toward `-X` gorge side so avalanches shed into abyss!
  accessRamp: SnowShedRamp | null;
}

export interface ExposedMountainLedge {
  centerX: number;
  centerZ: number;
  yaw: number;
  halfWidth: number;
  halfLength: number;
  deckY: number;
  chasmLaunchRamp: SnowShedRamp;
}

export interface SnowdriftBank {
  worldX: number;
  worldZ: number;
  yaw: number;
  halfWidth: number;
  halfLength: number;
  maxHeight: number;
  liveScale: number; // Swells during avalanche, partially cleared by rotary plow in calm phase
  mesh: THREE.Mesh;
}

export type AvalanchePhaseState = 'CALM' | 'RUMBLE_WARNING' | 'ROARING_BLAST' | 'DRIFT_AFTERMATH';

export interface AvalancheSurgeInstance {
  centerZ: number;
  halfLengthZ: number;
  period: number;
  phaseOffset: number;
  state: AvalanchePhaseState;
  surgeProgress: number; // 0..1 across mountain -> road -> gorge!
  blastIntensity: number; // 0..1 live lateral force multiplier
  warningStrobeA: THREE.Mesh;
  warningStrobeB: THREE.Mesh;
  waveGroup: THREE.Group; // Churning snow-slab front rushing across roof & exposed ledge!
  roofWaterfallGroup: THREE.Group; // Snow cascading off snow-shed colonnade lip!
  rotaryPlowGroup: THREE.Group;
  plowBaseX: number;
  plowCenterZ: number;
  plowYaw: number;
}

export interface AerialGondolaFerry {
  anchorX: number;
  zAft: number; // Near exposed ledge rim (`zStart - 84.2`)
  zFore: number; // Near next chunk snow-shed rim (`zStart - 105.8`)
  yaw: number;
  halfWidth: number;
  halfLength: number;
  baseDeckY: number;
  cableTopY: number;
  period: number;
  phaseOffset: number;
  swayFreq: number;
  liveX: number;
  liveY: number;
  liveZ: number;
  liveRoll: number;
  liveVelX: number;
  liveVelY: number;
  liveVelZ: number;
  aftGateClosed: boolean;
  foreGateClosed: boolean;
  aftGateMesh: THREE.Mesh;
  foreGateMesh: THREE.Mesh;
  trolleyGroup: THREE.Group;
  cabinPivotGroup: THREE.Group;
  bullwheelA: THREE.Mesh;
  bullwheelB: THREE.Mesh;
}

export interface AvalancheGalleryChunkData {
  chunkIndex: number;
  snowSheds: SnowShedGallerySpan[];
  exposedLedges: ExposedMountainLedge[];
  snowdrifts: SnowdriftBank[];
  avalanches: AvalancheSurgeInstance[];
  gondolas: AerialGondolaFerry[];
}

export const GALLERY_ROAD_Y = 0.0;
export const GALLERY_ROOF_Y = 7.4;
export const GORGE_ABYSS_Y = -44.0;

/**
 * LEVEL [16]: ALPINE AVALANCHE GALLERY & GONDOLA GORGE ('AVALANCHE_GALLERY')
 *
 * 1. Cliffside Concrete Snow-Shed Tunnels (`SnowShedGallerySpan`):
 *    - Protected `0.0m` colonnade gallery road with massive concrete retaining wall (`+X`),
 *      open valley-view concrete pillars (`-X`), and a sloped `+7.4m` drivable concrete avalanche roof
 *      accessible via a compacted snow-wedge ramp!
 *    - Vehicles inside the concrete snow-shed (`y < 5.6m`) are 100% SHIELDED as avalanches roar overhead!
 * 2. Live Powder-Slab Avalanches & Deep High-Drag Snowdrifts (`AvalancheSurgeInstance` & `SnowdriftBank`):
 *    - Periodic roaring snow-slab surges sweep down steep `+X` couloir chutes, thundering *over* the
 *      snow-shed roof and blasting directly across Exposed Mountain Ledges (`pushing unshielded cars
 *      toward the gorge + depositing deep high-drag snowdrifts`).
 * 3. Swinging Aerial Cable-Car Gondola Ferries (`AerialGondolaFerry`):
 *    - Twin staggered crimson/yellow Alpine Vehicle Gondolas suspended from towering lattice pylons,
 *      ferrying cars across `34m` `-44m`-deep alpine gorges with live pendulum sway and 240Hz
 *      `liveVelX/Y/Z` surface velocity transfer (alongside high-speed snow-kicker jump ramps!).
 */
export class AvalancheGalleryBuilder {
  public readonly atmosphereFxGroup = new THREE.Group();

  public onAvalancheBlastHit: ((worldPos: THREE.Vector3, intensity: number) => void) | null = null;
  public onAvalancheSurgeStart: ((worldPos: THREE.Vector3) => void) | null = null;

  private blastCooldown = 0;

  // Shared Materials
  private readonly concreteMat: THREE.MeshStandardMaterial;
  private readonly darkConcreteMat: THREE.MeshStandardMaterial;
  private readonly asphaltWetMat: THREE.MeshStandardMaterial;
  private readonly packedSnowMat: THREE.MeshStandardMaterial;
  private readonly powderDriftMat: THREE.MeshStandardMaterial;
  private readonly graniteCliffMat: THREE.MeshStandardMaterial;
  private readonly gondolaCrimsonMat: THREE.MeshStandardMaterial;
  private readonly safetyYellowMat: THREE.MeshStandardMaterial;
  private readonly pylonRedMat: THREE.MeshStandardMaterial;
  private readonly pylonWhiteMat: THREE.MeshStandardMaterial;
  private readonly cableSteelMat: THREE.MeshStandardMaterial;
  private readonly sodiumLampMat: THREE.MeshBasicMaterial;
  private readonly strobeAmberMat: THREE.MeshBasicMaterial;
  private readonly snowFoamMat: THREE.MeshStandardMaterial;

  // Shared Geometries
  private readonly unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);
  private readonly unitCylGeo = new THREE.CylinderGeometry(1, 1, 1, 12);
  private readonly driftMoundGeo = new THREE.SphereGeometry(1, 14, 10);
  private readonly bullwheelGeo = new THREE.TorusGeometry(2.6, 0.22, 8, 20);
  private readonly snowBoulderGeo = new THREE.DodecahedronGeometry(1, 1);
  private readonly mountainPeakGeo = new THREE.ConeGeometry(1, 1, 5);

  // Flurry Particles
  private readonly snowFlurryPoints: THREE.Points;
  private readonly flurryPositions: Float32Array;
  private readonly flurryCount = 340;

  private readonly _dummy = new THREE.Object3D();
  private readonly _tmpVec = new THREE.Vector3();

  constructor(textures: ProceduralTextureLibrary) {
    this.atmosphereFxGroup.name = 'AvalancheGalleryAtmosphereFX';
    this.atmosphereFxGroup.visible = false;

    this.concreteMat = new THREE.MeshStandardMaterial({
      color: 0x9aa3ad,
      roughness: 0.84,
      metalness: 0.08,
      map: textures.rock.map,
      normalMap: textures.rock.normalMap,
      normalScale: new THREE.Vector2(0.45, 0.45),
    });

    this.darkConcreteMat = new THREE.MeshStandardMaterial({
      color: 0x565e68,
      roughness: 0.88,
      metalness: 0.12,
      normalMap: textures.rock.normalMap,
    });

    this.asphaltWetMat = new THREE.MeshStandardMaterial({
      color: 0x2c323b,
      roughness: 0.56,
      metalness: 0.14,
      normalMap: textures.rock.normalMap,
      normalScale: new THREE.Vector2(0.35, 0.35),
    });

    this.packedSnowMat = new THREE.MeshStandardMaterial({
      color: 0xeef5fc,
      roughness: 0.62,
      metalness: 0.04,
      normalMap: textures.terrainDetail.normalMap,
      normalScale: new THREE.Vector2(0.35, 0.35),
    });

    this.powderDriftMat = new THREE.MeshStandardMaterial({
      color: 0xf7fbff,
      roughness: 0.78,
      metalness: 0.02,
      emissive: new THREE.Color(0x1b2c40),
      emissiveIntensity: 0.18,
    });

    this.graniteCliffMat = new THREE.MeshStandardMaterial({
      color: 0x5c6673,
      roughness: 0.9,
      metalness: 0.06,
      map: textures.rock.map,
      normalMap: textures.rock.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
    });

    this.gondolaCrimsonMat = new THREE.MeshStandardMaterial({
      color: 0xc82828,
      roughness: 0.36,
      metalness: 0.52,
    });

    this.safetyYellowMat = new THREE.MeshStandardMaterial({
      color: 0xf2b418,
      roughness: 0.42,
      metalness: 0.38,
    });

    this.pylonRedMat = new THREE.MeshStandardMaterial({
      color: 0xd63628,
      roughness: 0.48,
      metalness: 0.55,
    });

    this.pylonWhiteMat = new THREE.MeshStandardMaterial({
      color: 0xf0f4f8,
      roughness: 0.48,
      metalness: 0.45,
    });

    this.cableSteelMat = new THREE.MeshStandardMaterial({
      color: 0x272d35,
      roughness: 0.35,
      metalness: 0.85,
    });

    this.sodiumLampMat = new THREE.MeshBasicMaterial({ color: 0xffb84d });
    this.strobeAmberMat = new THREE.MeshBasicMaterial({ color: 0xff5500 });

    this.snowFoamMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.7,
      metalness: 0.0,
      transparent: true,
      opacity: 0.88,
      emissive: new THREE.Color(0x2a4058),
      emissiveIntensity: 0.24,
    });

    // Blowing Alpine Snow-Flurry Particles
    const pGeo = new THREE.BufferGeometry();
    this.flurryPositions = new Float32Array(this.flurryCount * 3);
    for (let i = 0; i < this.flurryCount; i++) {
      this.flurryPositions[i * 3 + 0] = (Math.random() - 0.5) * 140;
      this.flurryPositions[i * 3 + 1] = Math.random() * 44 - 6;
      this.flurryPositions[i * 3 + 2] = (Math.random() - 0.5) * 160;
    }
    pGeo.setAttribute('position', new THREE.BufferAttribute(this.flurryPositions, 3));
    const pMat = new THREE.PointsMaterial({
      color: 0xf4f9ff,
      size: 0.65,
      map: textures.particleSoft,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    this.snowFlurryPoints = new THREE.Points(pGeo, pMat);
    this.snowFlurryPoints.frustumCulled = false;
    this.atmosphereFxGroup.add(this.snowFlurryPoints);
  }

  private localToWorldXZ(
    cx: number,
    cz: number,
    yaw: number,
    lx: number,
    lz: number
  ): { x: number; z: number } {
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    return {
      x: cx + lx * c + lz * s,
      z: cz - lx * s + lz * c,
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
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    return {
      lx: dx * c - dz * s,
      lz: dx * s + dz * c,
    };
  }

  public findNearestGallerySpawn(
    _x: number,
    z: number,
    sampleCourseX: (z: number) => number
  ): { x: number; y: number; z: number; yaw: number } {
    if (z > -4.0) {
      const sz = clamp(z, -2.0, 26.0);
      return { x: sampleCourseX(sz), y: GALLERY_ROAD_Y + 0.85, z: sz, yaw: 0 };
    }
    const chunkLen = 112.0;
    const cIdx = Math.max(0, Math.floor(-z / chunkLen));
    const zStart = -cIdx * chunkLen;
    const relZ = zStart - z; // 0..112
    // If over the chasm (`78..112`), snap onto the Exposed Ledge or Next Snow-Shed Gallery!
    const safeZ = relZ > 75.0 ? zStart - 64.0 : z;
    return {
      x: sampleCourseX(safeZ) - 2.0,
      y: GALLERY_ROAD_Y + 0.85,
      z: safeZ,
      yaw: 0,
    };
  }

  // ============================================================================
  // POPULATE STREAMED 112M ALPINE AVALANCHE GALLERY & GONDOLA GORGE CHUNK
  // ============================================================================
  public populateAvalancheChunk(
    chunkGroup: THREE.Group,
    chunkIndex: number,
    chunkLength: number,
    sampleCourseX: (z: number) => number
  ): AvalancheGalleryChunkData {
    const rng = mulberry32(0x77a1c0de ^ (chunkIndex * 49157));
    const zStart = -chunkIndex * chunkLength;

    const data: AvalancheGalleryChunkData = {
      chunkIndex,
      snowSheds: [],
      exposedLedges: [],
      snowdrifts: [],
      avalanches: [],
      gondolas: [],
    };

    // Starter Chunk (`chunkIndex < 0`, `z > 0`) — Protected Concrete Snow-Shed Gallery Launch Pad!
    if (chunkIndex < 0) {
      if (chunkIndex === -1) {
        const zMid = 22.0;
        const cx = sampleCourseX(zMid);
        const shed = this.buildSnowShedGallery(chunkGroup, cx, zMid, 0, 10.6, 22.5, false);
        data.snowSheds.push(shed);
        this.buildAlpineCliffBackdrop(chunkGroup, zStart, chunkLength, sampleCourseX, rng, false);
      }
      return data;
    }

    // 1. SECTION A (`zStart -> zStart - 44.0m`): Concrete Snow-Shed Avalanche Gallery + Roof Ramp!
    const zGallery = zStart - 22.0;
    const cxGallery = sampleCourseX(zGallery);
    const dxG = sampleCourseX(zGallery - 6.0) - sampleCourseX(zGallery + 6.0);
    const yawGallery = clamp(Math.atan2(-dxG, 12.0), -0.14, 0.14);
    const shed = this.buildSnowShedGallery(
      chunkGroup,
      cxGallery,
      zGallery,
      yawGallery,
      10.6,
      22.4,
      true
    );
    data.snowSheds.push(shed);

    // 2. SECTION B (`zStart - 44.0m -> zStart - 78.0m`): Exposed Mountain Ledge + Snowdrifts + Chasm Launch Ramp!
    const zLedge = zStart - 61.0;
    const cxLedge = sampleCourseX(zLedge);
    const dxL = sampleCourseX(zLedge - 6.0) - sampleCourseX(zLedge + 6.0);
    const yawLedge = clamp(Math.atan2(-dxL, 12.0), -0.14, 0.14);
    const ledge = this.buildExposedMountainLedge(
      chunkGroup,
      data,
      cxLedge,
      zLedge,
      yawLedge,
      10.4,
      17.4,
      rng
    );
    data.exposedLedges.push(ledge);

    // 3. LIVE POWDER-SLAB AVALANCHE SURGE (`sweeps OVER Snow-Shed Roof + BLASTS Exposed Ledge!`)
    const av = this.buildAvalancheSurgeZone(
      chunkGroup,
      cxLedge,
      zStart - 44.0,
      33.5,
      yawLedge,
      chunkIndex,
      rng
    );
    data.avalanches.push(av);

    // 4. SECTION C (`zStart - 78.0m -> zStart - 112.0m`): Deep `-44m` Gorge Chasm + Twin Swinging Aerial Gondola Ferries!
    const zChasmMid = zStart - 95.0;
    const cxChasm = sampleCourseX(zChasmMid);
    const zRimAft = zStart - 78.0;
    const zRimFore = zStart - 112.0;
    this.buildGondolaChasmCrossing(
      chunkGroup,
      data,
      cxChasm,
      zRimAft,
      zRimFore,
      chunkIndex
    );

    // 5. Towering +X Mountain Cliff Couloirs & Distant Sunlit Alpine Peaks across -X Gorge!
    this.buildAlpineCliffBackdrop(chunkGroup, zStart, chunkLength, sampleCourseX, rng, true);

    return data;
  }

  private buildSnowShedGallery(
    chunkGroup: THREE.Group,
    cx: number,
    cz: number,
    yaw: number,
    halfWidth: number,
    halfLength: number,
    includeRoofAccessRamp: boolean
  ): SnowShedGallerySpan {
    const group = new THREE.Group();
    group.position.set(cx, GALLERY_ROAD_Y, cz);
    group.rotation.y = yaw;

    const len = halfLength * 2.0;
    const width = halfWidth * 2.0;
    const roofBaseY = GALLERY_ROOF_Y;
    const roofLateralSlope = 0.048; // Slopes down toward `-X` gorge lip so snow cascades off!

    // Lower Gallery Road Slab (`y = 0.0m`, `1.4m` thick concrete cantilever slab)
    const roadSlab = new THREE.Mesh(this.unitBoxGeo, this.asphaltWetMat);
    roadSlab.scale.set(width, 1.4, len);
    roadSlab.position.set(0, -0.7, 0);
    roadSlab.receiveShadow = true;
    group.add(roadSlab);

    // Dashed Yellow Centerline Stripes inside Gallery
    const stripeCount = Math.floor(len / 7.0);
    for (let i = 0; i < stripeCount; i++) {
      const lz = -halfLength + 3.5 + i * 7.0;
      const st = new THREE.Mesh(this.unitBoxGeo, this.safetyYellowMat);
      st.scale.set(0.26, 0.04, 3.2);
      st.position.set(0, 0.02, lz);
      group.add(st);
    }

    // Mountain-Side (`+X`) Massive Concrete Retaining Backwall (`lx = +halfWidth - 0.55`)
    const backWallH = roofBaseY + halfWidth * roofLateralSlope + 0.6;
    const backWall = new THREE.Mesh(this.unitBoxGeo, this.darkConcreteMat);
    backWall.scale.set(1.2, backWallH, len);
    backWall.position.set(halfWidth - 0.55, backWallH * 0.5, 0);
    backWall.castShadow = true;
    backWall.receiveShadow = true;
    group.add(backWall);

    // Gorge-Side (`-X`) Concrete Parapet Jersey Curb + Open Panoramic Colonnade Pillars!
    const curb = new THREE.Mesh(this.unitBoxGeo, this.concreteMat);
    curb.scale.set(0.65, 1.05, len);
    curb.position.set(-halfWidth + 0.35, 0.52, 0);
    group.add(curb);

    const pillarH = roofBaseY - halfWidth * roofLateralSlope;
    const numPillars = Math.max(4, Math.floor(len / 7.2) + 1);
    for (let p = 0; p < numPillars; p++) {
      const lz = lerp(-halfLength + 1.2, halfLength - 1.2, p / (numPillars - 1));
      const pillar = new THREE.Mesh(this.unitBoxGeo, this.concreteMat);
      pillar.scale.set(0.95, pillarH, 1.35);
      pillar.position.set(-halfWidth + 0.55, pillarH * 0.5, lz);
      pillar.castShadow = true;
      pillar.receiveShadow = true;
      group.add(pillar);

      // Transverse Concrete Roof Portal Beam + Warm Sodium Tunnel Lamp
      const beam = new THREE.Mesh(this.unitBoxGeo, this.darkConcreteMat);
      beam.scale.set(width + 1.2, 0.65, 0.9);
      beam.position.set(0, roofBaseY - 0.35, lz);
      beam.rotation.z = roofLateralSlope;
      group.add(beam);

      const lamp = new THREE.Mesh(this.unitBoxGeo, this.sodiumLampMat);
      lamp.scale.set(1.4, 0.14, 0.45);
      lamp.position.set(0, roofBaseY - 0.72, lz);
      group.add(lamp);
    }

    // Thick Sloped Reinforced-Concrete Avalanche Deflection Roof (`DRIVABLE UPPER ROUTE!`)
    // When `includeRoofAccessRamp` is active, leave an open-sky portal cutout over the aft Snow-Wedge Ramp (`lx > +3.0m`)!
    if (includeRoofAccessRamp) {
      const cutZ = halfLength - 14.4;
      const foreLen = cutZ - -halfLength;
      const foreMidZ = (-halfLength + cutZ) * 0.5;
      const roofFore = new THREE.Mesh(this.unitBoxGeo, this.concreteMat);
      roofFore.scale.set(width + 1.6, 0.75, foreLen);
      roofFore.position.set(0, roofBaseY - 0.32, foreMidZ);
      roofFore.rotation.z = roofLateralSlope;
      roofFore.castShadow = true;
      roofFore.receiveShadow = true;
      group.add(roofFore);

      const snowFore = new THREE.Mesh(this.unitBoxGeo, this.packedSnowMat);
      snowFore.scale.set(width + 1.4, 0.18, foreLen - 0.2);
      snowFore.position.set(0, roofBaseY + 0.04, foreMidZ);
      snowFore.rotation.z = roofLateralSlope;
      snowFore.receiveShadow = true;
      group.add(snowFore);

      const aftLen = halfLength - cutZ;
      const aftMidZ = (cutZ + halfLength) * 0.5;
      const leftSpanW = 3.05 - (-halfWidth - 0.8);
      const leftMidX = (-halfWidth - 0.8 + 3.05) * 0.5;
      const leftYOff = leftMidX * roofLateralSlope;
      const roofAftLeft = new THREE.Mesh(this.unitBoxGeo, this.concreteMat);
      roofAftLeft.scale.set(leftSpanW, 0.75, aftLen);
      roofAftLeft.position.set(leftMidX, roofBaseY - 0.32 + leftYOff, aftMidZ);
      roofAftLeft.rotation.z = roofLateralSlope;
      roofAftLeft.castShadow = true;
      roofAftLeft.receiveShadow = true;
      group.add(roofAftLeft);

      const snowAftLeft = new THREE.Mesh(this.unitBoxGeo, this.packedSnowMat);
      snowAftLeft.scale.set(leftSpanW - 0.2, 0.18, aftLen - 0.2);
      snowAftLeft.position.set(leftMidX, roofBaseY + 0.04 + leftYOff, aftMidZ);
      snowAftLeft.rotation.z = roofLateralSlope;
      snowAftLeft.receiveShadow = true;
      group.add(snowAftLeft);
    } else {
      const roofDeck = new THREE.Mesh(this.unitBoxGeo, this.concreteMat);
      roofDeck.scale.set(width + 1.6, 0.75, len);
      roofDeck.position.set(0, roofBaseY - 0.32, 0);
      roofDeck.rotation.z = roofLateralSlope;
      roofDeck.castShadow = true;
      roofDeck.receiveShadow = true;
      group.add(roofDeck);

      // Snow Layer Blanket on Top of Concrete Snow-Shed Roof!
      const roofSnow = new THREE.Mesh(this.unitBoxGeo, this.packedSnowMat);
      roofSnow.scale.set(width + 1.4, 0.18, len - 0.3);
      roofSnow.position.set(0, roofBaseY + 0.04, 0);
      roofSnow.rotation.z = roofLateralSlope;
      roofSnow.receiveShadow = true;
      group.add(roofSnow);
    }

    // Optional Compacted Snow-Wedge Access Ramp onto the `+7.4m` Snow-Shed Roof (`Mountain Side lx = +6.2m`)!
    let accessRamp: SnowShedRamp | null = null;
    if (includeRoofAccessRamp) {
      const rLx = 6.2;
      const rHalfW = 3.1;
      const zAft = halfLength - 0.4;
      const zFore = halfLength - 14.4;
      const yFore = roofBaseY + rLx * roofLateralSlope;
      accessRamp = {
        localX: rLx,
        halfWidth: rHalfW,
        zAft,
        zFore,
        yAft: 0.0,
        yFore,
      };

      const rSpanZ = zAft - zFore;
      const rHyp = Math.hypot(rSpanZ, yFore);
      const rPitch = Math.atan2(yFore, rSpanZ);
      const rampMesh = new THREE.Mesh(this.unitBoxGeo, this.packedSnowMat);
      rampMesh.scale.set(rHalfW * 2.0, 0.55, rHyp);
      rampMesh.position.set(rLx, yFore * 0.5 - 0.15, (zAft + zFore) * 0.5);
      rampMesh.rotation.x = rPitch;
      rampMesh.castShadow = true;
      rampMesh.receiveShadow = true;
      group.add(rampMesh);

      // Safety Marker Poles along Roof Access Ramp
      for (const s of [-1, 1]) {
        const rail = new THREE.Mesh(this.unitBoxGeo, this.pylonRedMat);
        rail.scale.set(0.16, 0.55, rHyp);
        rail.position.set(rLx + s * (rHalfW - 0.12), yFore * 0.5 + 0.32, (zAft + zFore) * 0.5);
        rail.rotation.x = rPitch;
        group.add(rail);
      }
    }

    chunkGroup.add(group);

    return {
      centerX: cx,
      centerZ: cz,
      yaw,
      halfWidth,
      halfLength,
      lowerDeckY: GALLERY_ROAD_Y,
      roofBaseY,
      roofLateralSlope,
      accessRamp,
    };
  }

  private buildExposedMountainLedge(
    chunkGroup: THREE.Group,
    data: AvalancheGalleryChunkData,
    cx: number,
    cz: number,
    yaw: number,
    halfWidth: number,
    halfLength: number,
    rng: () => number
  ): ExposedMountainLedge {
    const group = new THREE.Group();
    group.position.set(cx, GALLERY_ROAD_Y, cz);
    group.rotation.y = yaw;

    const len = halfLength * 2.0;
    const width = halfWidth * 2.0;

    // Cliffside Cantilevered Rock/Asphalt Shelf (`y = 0.0m`, deep rock buttress underneath)
    const shelf = new THREE.Mesh(this.unitBoxGeo, this.asphaltWetMat);
    shelf.scale.set(width, 2.2, len);
    shelf.position.set(0, -1.1, 0);
    shelf.receiveShadow = true;
    group.add(shelf);

    const rockUnder = new THREE.Mesh(this.unitBoxGeo, this.graniteCliffMat);
    rockUnder.scale.set(width * 0.92, 18.0, len);
    rockUnder.position.set(1.2, -11.0, 0);
    group.add(rockUnder);

    // Partial/Broken Alpine Guardrail on `-X` Gorge Lip (middle section torn away by avalanches!)
    for (const segZ of [-halfLength * 0.72, halfLength * 0.72]) {
      const rail = new THREE.Mesh(this.unitBoxGeo, this.pylonRedMat);
      rail.scale.set(0.32, 0.85, len * 0.24);
      rail.position.set(-halfWidth + 0.28, 0.44, segZ);
      group.add(rail);
    }

    // High-Speed Compacted Snow-Kicker Launch Ramp at Fore Edge (`lx = +7.4m` to leap the `34m` Gorge Chasm!)
    const launchRamp: SnowShedRamp = {
      localX: 7.4,
      halfWidth: 2.7,
      zAft: -halfLength + 10.5,
      zFore: -halfLength + 0.3,
      yAft: 0.0,
      yFore: 3.15,
    };
    const kSpan = launchRamp.zAft - launchRamp.zFore;
    const kHyp = Math.hypot(kSpan, launchRamp.yFore);
    const kPitch = Math.atan2(launchRamp.yFore, kSpan);
    const kicker = new THREE.Mesh(this.unitBoxGeo, this.packedSnowMat);
    kicker.scale.set(launchRamp.halfWidth * 2.0, 0.65, kHyp);
    kicker.position.set(
      launchRamp.localX,
      launchRamp.yFore * 0.5 - 0.12,
      (launchRamp.zAft + launchRamp.zFore) * 0.5
    );
    kicker.rotation.x = kPitch;
    kicker.castShadow = true;
    group.add(kicker);

    const chevron = new THREE.Mesh(this.unitBoxGeo, this.safetyYellowMat);
    chevron.scale.set(launchRamp.halfWidth * 1.9, 0.16, 0.65);
    chevron.position.set(launchRamp.localX, launchRamp.yFore + 0.05, launchRamp.zFore + 0.4);
    group.add(chevron);

    // 2 Deep High-Drag Snowdrift Banks piled across the Exposed Mountain Ledge!
    const driftOffsets = [
      { lx: 3.2, lz: 5.2, hw: 5.4, hl: 5.8, maxH: 0.92 + rng() * 0.22 },
      { lx: -0.8, lz: -5.4, hw: 5.0, hl: 5.4, maxH: 0.86 + rng() * 0.22 },
    ];
    for (const d of driftOffsets) {
      const wp = this.localToWorldXZ(cx, cz, yaw, d.lx, d.lz);
      const driftMesh = new THREE.Mesh(this.driftMoundGeo, this.powderDriftMat);
      driftMesh.scale.set(d.hw, d.maxH, d.hl);
      driftMesh.position.set(wp.x, GALLERY_ROAD_Y + 0.05, wp.z);
      driftMesh.rotation.y = yaw;
      driftMesh.receiveShadow = true;
      chunkGroup.add(driftMesh);

      data.snowdrifts.push({
        worldX: wp.x,
        worldZ: wp.z,
        yaw,
        halfWidth: d.hw,
        halfLength: d.hl,
        maxHeight: d.maxH,
        liveScale: 0.85,
        mesh: driftMesh,
      });
    }

    chunkGroup.add(group);

    return {
      centerX: cx,
      centerZ: cz,
      yaw,
      halfWidth,
      halfLength,
      deckY: GALLERY_ROAD_Y,
      chasmLaunchRamp: launchRamp,
    };
  }

  private buildAvalancheSurgeZone(
    chunkGroup: THREE.Group,
    cx: number,
    centerZ: number,
    halfLengthZ: number,
    yaw: number,
    chunkIndex: number,
    rng: () => number
  ): AvalancheSurgeInstance {
    // Warning Sign Gantries & Flashing Amber Avalanche Strobes
    const warnGroup = new THREE.Group();
    warnGroup.position.set(cx, GALLERY_ROAD_Y, centerZ + halfLengthZ - 2.0);
    warnGroup.rotation.y = yaw;

    const postA = new THREE.Mesh(this.unitCylGeo, this.pylonRedMat);
    postA.scale.set(0.18, 4.6, 0.18);
    postA.position.set(-9.6, 2.3, 0);
    warnGroup.add(postA);

    const signBoard = new THREE.Mesh(this.unitBoxGeo, this.safetyYellowMat);
    signBoard.scale.set(2.4, 1.3, 0.16);
    signBoard.position.set(-9.6, 4.2, 0);
    warnGroup.add(signBoard);

    const strobeA = new THREE.Mesh(this.snowBoulderGeo, this.strobeAmberMat.clone());
    strobeA.scale.setScalar(0.38);
    strobeA.position.set(-9.6, 5.1, 0);
    warnGroup.add(strobeA);

    const strobeB = new THREE.Mesh(this.snowBoulderGeo, this.strobeAmberMat.clone());
    strobeB.scale.setScalar(0.38);
    strobeB.position.set(9.4, 8.6, -24.0);
    warnGroup.add(strobeB);

    chunkGroup.add(warnGroup);

    // Churning 3D Powder-Slab Wave Group (`rushes down +X couloir across road/roof into -X gorge!`)
    const waveGroup = new THREE.Group();
    waveGroup.position.set(cx + 28.0, 12.0, centerZ - 14.0);
    waveGroup.rotation.y = yaw;

    for (let i = 0; i < 18; i++) {
      const puff = new THREE.Mesh(this.snowBoulderGeo, this.snowFoamMat);
      const r = 2.2 + rng() * 3.4;
      puff.scale.set(r * 1.15, r * 0.85, r * 1.35);
      puff.position.set(
        (rng() - 0.5) * 8.0,
        rng() * 3.8,
        (rng() - 0.5) * 32.0
      );
      waveGroup.add(puff);
    }
    chunkGroup.add(waveGroup);

    // Snow Waterfall Curtain pouring off the `-X` Concrete Snow-Shed Roof Lip (`shielded drivers see it right outside the pillars!`)
    const roofWaterfallGroup = new THREE.Group();
    roofWaterfallGroup.position.set(cx - 11.4, GALLERY_ROOF_Y - 0.5, centerZ + 22.0);
    roofWaterfallGroup.rotation.y = yaw;
    for (let k = 0; k < 10; k++) {
      const sheet = new THREE.Mesh(this.unitBoxGeo, this.snowFoamMat);
      sheet.scale.set(1.4, 9.5, 3.4);
      sheet.position.set(-0.6 - (k % 2) * 0.5, -4.2, (k - 4.5) * 4.1);
      sheet.rotation.z = 0.22;
      roofWaterfallGroup.add(sheet);
    }
    chunkGroup.add(roofWaterfallGroup);

    // Patrolling Orange Alpine Rotary Snowblower Rig on the Mountain Shoulder
    const rotaryPlowGroup = new THREE.Group();
    const plowChassis = new THREE.Mesh(this.unitBoxGeo, this.safetyYellowMat);
    plowChassis.scale.set(2.4, 2.1, 4.8);
    plowChassis.position.set(0, 1.35, 0);
    rotaryPlowGroup.add(plowChassis);

    const augerDrum = new THREE.Mesh(this.unitCylGeo, this.pylonRedMat);
    augerDrum.scale.set(0.65, 2.7, 0.65);
    augerDrum.rotation.z = Math.PI * 0.5;
    augerDrum.position.set(0, 0.72, -2.65);
    rotaryPlowGroup.add(augerDrum);

    const chutePipe = new THREE.Mesh(this.unitCylGeo, this.pylonRedMat);
    chutePipe.scale.set(0.28, 2.2, 0.28);
    chutePipe.position.set(-0.4, 2.9, -1.8);
    chutePipe.rotation.z = 0.35;
    rotaryPlowGroup.add(chutePipe);

    rotaryPlowGroup.position.set(cx + 8.2, GALLERY_ROAD_Y, centerZ - 16.0);
    rotaryPlowGroup.rotation.y = yaw;
    chunkGroup.add(rotaryPlowGroup);

    return {
      centerZ,
      halfLengthZ,
      period: 13.5,
      phaseOffset: chunkIndex * 4.1,
      state: 'CALM',
      surgeProgress: 0,
      blastIntensity: 0,
      warningStrobeA: strobeA,
      warningStrobeB: strobeB,
      waveGroup,
      roofWaterfallGroup,
      rotaryPlowGroup,
      plowBaseX: cx,
      plowCenterZ: centerZ - 17.0,
      plowYaw: yaw,
    };
  }

  private buildGondolaChasmCrossing(
    chunkGroup: THREE.Group,
    data: AvalancheGalleryChunkData,
    cx: number,
    zRimAft: number,
    zRimFore: number,
    chunkIndex: number
  ): void {
    const cableTopY = 25.5;
    const spanZ = zRimAft - zRimFore; // 34m chasm!
    const zMid = (zRimAft + zRimFore) * 0.5;

    // Towering Red/White Lattice Alpine Cableway Pylons on Both Chasm Rims!
    const bullwheels: THREE.Mesh[] = [];
    for (const rimZ of [zRimAft + 1.2, zRimFore - 1.2]) {
      const pylonGroup = new THREE.Group();
      pylonGroup.position.set(cx, GALLERY_ROAD_Y, rimZ);

      for (const sx of [-11.6, 11.6]) {
        const legLower = new THREE.Mesh(this.unitBoxGeo, this.pylonRedMat);
        legLower.scale.set(1.15, 14.0, 1.15);
        legLower.position.set(sx, 7.0, 0);
        pylonGroup.add(legLower);

        const legUpper = new THREE.Mesh(this.unitBoxGeo, this.pylonWhiteMat);
        legUpper.scale.set(0.95, 13.0, 0.95);
        legUpper.position.set(sx * 0.94, 20.5, 0);
        pylonGroup.add(legUpper);
      }

      // Cross-Header Gantry Truss at `y = +26.2m`
      const crossBeam = new THREE.Mesh(this.unitBoxGeo, this.pylonRedMat);
      crossBeam.scale.set(25.6, 1.35, 1.45);
      crossBeam.position.set(0, cableTopY + 0.85, 0);
      pylonGroup.add(crossBeam);

      // Horizontal Spinning Cableway Bullwheel!
      const bw = new THREE.Mesh(this.bullwheelGeo, this.safetyYellowMat);
      bw.rotation.x = Math.PI * 0.5;
      bw.position.set(0, cableTopY + 0.15, 0);
      pylonGroup.add(bw);
      bullwheels.push(bw);

      chunkGroup.add(pylonGroup);
    }

    // Twin Staggered Aerial Cable-Car Gondola Ferries (`Port lx = -5.0m` & `Starboard lx = +5.0m`, `180°` out of phase!)
    const laneOffsets = [-5.0, 5.0];
    const halfLength = 7.2; // `14.4m` long vehicle ferry cabin!
    const halfWidth = 4.25; // `8.5m` wide drivable deck!
    const zStopAft = zRimAft - halfLength + 0.8; // Overlaps aft ledge rim by `0.8m`!
    const zStopFore = zRimFore + halfLength - 0.8; // Overlaps next snow-shed rim by `0.8m`!

    for (let g = 0; g < 2; g++) {
      const laneX = cx + laneOffsets[g];

      // Overhead Track & Haul Steel Cables spanning the chasm (`+25.5m`)
      for (const cOff of [-1.2, 1.2]) {
        const rope = new THREE.Mesh(this.unitCylGeo, this.cableSteelMat);
        rope.scale.set(0.08, spanZ + 4.0, 0.08);
        rope.rotation.x = Math.PI * 0.5;
        rope.position.set(laneX + cOff, cableTopY, zMid);
        chunkGroup.add(rope);
      }

      // Rolling Overhead 8-Wheel Cableway Trolley Carriage (`translates along Z at y = cableTopY`)
      const trolleyGroup = new THREE.Group();
      trolleyGroup.position.set(laneX, cableTopY, zMid);

      const trolleyBeam = new THREE.Mesh(this.unitBoxGeo, this.safetyYellowMat);
      trolleyBeam.scale.set(3.1, 0.65, 6.2);
      trolleyGroup.add(trolleyBeam);

      // Pendulum Cabin Pivot Group (`pivots around y = cableTopY` for realistic aerial cable-car sway!)
      const cabinPivotGroup = new THREE.Group();
      trolleyGroup.add(cabinPivotGroup);

      const hangerDrop = cableTopY - GALLERY_ROAD_Y;
      // Twin Lattice Steel Hanger Arms dropping from `0` down to `-hangerDrop` (`outside the 8.5m driving deck!`)
      for (const sideS of [-1, 1]) {
        const arm = new THREE.Mesh(this.unitBoxGeo, this.cableSteelMat);
        arm.scale.set(0.28, hangerDrop - 3.6, 0.42);
        arm.position.set(sideS * (halfWidth + 0.18), -(hangerDrop * 0.5) + 1.2, 0);
        cabinPivotGroup.add(arm);

        // Gondola Side Safety Wall & Crimson/Glass Cabin Frame (`leaves fore/aft ends 100% open for drive-through!`)
        const sideWall = new THREE.Mesh(this.unitBoxGeo, this.gondolaCrimsonMat);
        sideWall.scale.set(0.38, 1.65, halfLength * 1.88);
        sideWall.position.set(sideS * (halfWidth - 0.18), -hangerDrop + 0.85, 0);
        cabinPivotGroup.add(sideWall);

        const stripe = new THREE.Mesh(this.unitBoxGeo, this.safetyYellowMat);
        stripe.scale.set(0.42, 0.28, halfLength * 1.9);
        stripe.position.set(sideS * (halfWidth - 0.18), -hangerDrop + 1.35, 0);
        cabinPivotGroup.add(stripe);
      }

      // Overhead Gondola Canopy Arch (`4.6m` headroom above gondola deck!)
      const canopy = new THREE.Mesh(this.unitBoxGeo, this.gondolaCrimsonMat);
      canopy.scale.set(halfWidth * 2.08, 0.36, halfLength * 1.5);
      canopy.position.set(0, -hangerDrop + 4.6, 0);
      cabinPivotGroup.add(canopy);

      // Heavy Diamond-Plate Gondola Vehicle Deck (`top surface at local y = -hangerDrop`, i.e. `world y = 0.0m`!)
      const deckMesh = new THREE.Mesh(this.unitBoxGeo, this.darkConcreteMat);
      deckMesh.scale.set(halfWidth * 2.0, 0.56, halfLength * 2.0);
      deckMesh.position.set(0, -hangerDrop - 0.28, 0);
      deckMesh.castShadow = true;
      deckMesh.receiveShadow = true;
      cabinPivotGroup.add(deckMesh);

      // Yellow Fore & Aft Beveled Boarding Hinged Lips
      for (const endS of [-1, 1]) {
        const lip = new THREE.Mesh(this.unitBoxGeo, this.safetyYellowMat);
        lip.scale.set(halfWidth * 1.92, 0.14, 0.9);
        lip.position.set(0, -hangerDrop - 0.02, endS * (halfLength - 0.35));
        cabinPivotGroup.add(lip);
      }

      // Automatic Fore & Aft Cable-Car Safety Boarding Gates (`lower flush when docked, raise over chasm!`)
      const aftGateMesh = new THREE.Mesh(this.unitBoxGeo, this.safetyYellowMat);
      aftGateMesh.scale.set(halfWidth * 1.84, 0.72, 0.24);
      aftGateMesh.position.set(0, -hangerDrop - 0.35, halfLength - 0.18);
      cabinPivotGroup.add(aftGateMesh);

      const foreGateMesh = new THREE.Mesh(this.unitBoxGeo, this.safetyYellowMat);
      foreGateMesh.scale.set(halfWidth * 1.84, 0.72, 0.24);
      foreGateMesh.position.set(0, -hangerDrop + 0.42, -(halfLength - 0.18));
      cabinPivotGroup.add(foreGateMesh);

      chunkGroup.add(trolleyGroup);

      const period = 15.0;
      data.gondolas.push({
        anchorX: laneX,
        zAft: zStopAft,
        zFore: zStopFore,
        yaw: 0,
        halfWidth,
        halfLength: halfLength + 0.65,
        baseDeckY: GALLERY_ROAD_Y,
        cableTopY,
        period,
        phaseOffset: g * (period * 0.5) + chunkIndex * 1.7,
        swayFreq: 1.45 + g * 0.2,
        liveX: laneX,
        liveY: GALLERY_ROAD_Y,
        liveZ: zMid,
        liveRoll: 0,
        liveVelX: 0,
        liveVelY: 0,
        liveVelZ: 0,
        aftGateClosed: false,
        foreGateClosed: true,
        aftGateMesh,
        foreGateMesh,
        trolleyGroup,
        cabinPivotGroup,
        bullwheelA: bullwheels[0],
        bullwheelB: bullwheels[1],
      });
    }
  }

  private buildAlpineCliffBackdrop(
    chunkGroup: THREE.Group,
    zStart: number,
    chunkLength: number,
    sampleCourseX: (z: number) => number,
    rng: () => number,
    includeChasmCouloir: boolean
  ): void {
    // `+X` Towering Mountain Cliffwall (`8 instanced crags`) + `-X` Distant Sunlit Alpine Peaks across the Gorge (`6 peaks`)
    const cliffCount = 8;
    const cliffInst = new THREE.InstancedMesh(this.unitBoxGeo, this.graniteCliffMat, cliffCount);
    const snowCapInst = new THREE.InstancedMesh(this.mountainPeakGeo, this.packedSnowMat, 6);

    for (let i = 0; i < cliffCount; i++) {
      const z = zStart - (i + 0.5) * (chunkLength / cliffCount);
      const cx = sampleCourseX(z);
      // Slight V-indent at the Exposed Ledge Couloir (`i === 4 || i === 5`)
      const couloirRecess = includeChasmCouloir && (i === 4 || i === 5) ? 5.5 : 0.0;
      const h = lerp(52.0, 78.0, rng());
      this._dummy.position.set(cx + 25.5 + couloirRecess, h * 0.35 - 12.0, z);
      this._dummy.rotation.set(0, (rng() - 0.5) * 0.18, 0.14);
      this._dummy.scale.set(28.0, h, chunkLength / cliffCount + 3.5);
      this._dummy.updateMatrix();
      cliffInst.setMatrixAt(i, this._dummy.matrix);
    }

    for (let p = 0; p < 6; p++) {
      const z = zStart - rng() * chunkLength;
      const cx = sampleCourseX(z);
      const distOut = -lerp(68.0, 145.0, rng());
      const peakH = lerp(65.0, 125.0, rng());
      const peakR = lerp(24.0, 44.0, rng());
      this._dummy.position.set(cx + distOut, peakH * 0.25 - 36.0, z);
      this._dummy.rotation.set(0, rng() * Math.PI, 0);
      this._dummy.scale.set(peakR, peakH, peakR);
      this._dummy.updateMatrix();
      snowCapInst.setMatrixAt(p, this._dummy.matrix);
    }

    cliffInst.instanceMatrix.needsUpdate = true;
    snowCapInst.instanceMatrix.needsUpdate = true;
    chunkGroup.add(cliffInst);
    chunkGroup.add(snowCapInst);
  }

  // ============================================================================
  // LIVE 240HZ SHIELDING CHECK, KINEMATICS, SURFACE SAMPLER & BLAST FORCES
  // ============================================================================

  /**
   * Returns `true` if `worldPos` is sheltered UNDERNEATH a Concrete Snow-Shed Gallery Roof (`y < 5.6m`)!
   * Vehicles on top of the `+7.4m` Snow-Shed Roof or out on the Exposed Mountain Ledge return `false`!
   */
  public isShieldedInsideSnowShed(
    data: AvalancheGalleryChunkData,
    x: number,
    y: number,
    z: number
  ): boolean {
    if (y > GALLERY_ROOF_Y - 1.55) return false;
    for (let i = 0; i < data.snowSheds.length; i++) {
      const sh = data.snowSheds[i];
      if (Math.abs(z - sh.centerZ) > sh.halfLength + 1.5) continue;
      const loc = this.worldToLocalXZ(sh.centerX, sh.centerZ, sh.yaw, x, z);
      if (Math.abs(loc.lx) <= sh.halfWidth + 0.3 && Math.abs(loc.lz) <= sh.halfLength + 0.4) {
        return true;
      }
    }
    return false;
  }

  public updateAvalancheChunk(
    data: AvalancheGalleryChunkData,
    elapsed: number,
    dt: number
  ): void {
    const safeDt = Math.max(1e-4, dt);
    if (this.blastCooldown > 0) {
      this.blastCooldown = Math.max(0, this.blastCooldown - dt);
    }

    // 1. Update Live Powder-Slab Avalanche Surges & Snowdrift Depth!
    for (let i = 0; i < data.avalanches.length; i++) {
      const av = data.avalanches[i];
      const u = ((((elapsed + av.phaseOffset) % av.period) + av.period) % av.period) / av.period;
      const prevState = av.state;

      if (u < 0.22) {
        av.state = 'CALM';
        av.surgeProgress = 0;
        av.blastIntensity = 0;
      } else if (u < 0.36) {
        av.state = 'RUMBLE_WARNING';
        av.surgeProgress = 0;
        av.blastIntensity = 0;
      } else if (u < 0.74) {
        av.state = 'ROARING_BLAST';
        av.surgeProgress = (u - 0.36) / 0.38; // 0..1 rushing from `+X` mountain across road into `-X` gorge!
        av.blastIntensity = Math.sin(av.surgeProgress * Math.PI);
        if (prevState !== 'ROARING_BLAST' && this.onAvalancheSurgeStart) {
          this._tmpVec.set(av.plowBaseX, 4.0, av.centerZ);
          this.onAvalancheSurgeStart(this._tmpVec);
        }
      } else {
        av.state = 'DRIFT_AFTERMATH';
        av.surgeProgress = 1.0;
        av.blastIntensity = 0;
      }

      // Flashing Warning Strobes
      const flash =
        av.state === 'RUMBLE_WARNING' || av.state === 'ROARING_BLAST'
          ? Math.sin(elapsed * 22.0) > 0
            ? 1.0
            : 0.2
          : 0.15;
      (av.warningStrobeA.material as THREE.MeshBasicMaterial).color.setRGB(
        1.0 * flash,
        0.32 * flash,
        0.0
      );
      (av.warningStrobeB.material as THREE.MeshBasicMaterial).color.setRGB(
        1.0 * flash,
        0.32 * flash,
        0.0
      );

      // Animate Churning 3D Snow-Slab Wave across Exposed Ledge & Snow-Shed Roof Waterfall!
      if (av.state === 'ROARING_BLAST') {
        av.waveGroup.visible = true;
        const slideX = lerp(24.0, -24.0, av.surgeProgress);
        const slideY = lerp(14.5, -2.5, av.surgeProgress);
        av.waveGroup.position.x = av.plowBaseX + slideX;
        av.waveGroup.position.y = Math.max(1.2, slideY);

        av.roofWaterfallGroup.visible = true;
        av.roofWaterfallGroup.scale.y = 0.6 + 0.65 * av.blastIntensity;
      } else {
        av.waveGroup.visible = false;
        av.roofWaterfallGroup.visible = false;
      }

      // Patrolling Orange Rotary Snowblower Plow on Mountain Shoulder (`lx = +8.4m`)
      const plowZ = av.plowCenterZ + Math.sin(elapsed * 0.55 + av.phaseOffset) * 10.5;
      const wpPlow = this.localToWorldXZ(av.plowBaseX, plowZ, av.plowYaw, 8.6, 0);
      av.rotaryPlowGroup.position.set(wpPlow.x, GALLERY_ROAD_Y, wpPlow.z);

      // Swell Snowdrifts during `ROARING_BLAST` (`1.05x`) and shave slightly during `CALM` (`0.65x`)
      const targetScale =
        av.state === 'ROARING_BLAST'
          ? lerp(0.7, 1.12, av.surgeProgress)
          : av.state === 'DRIFT_AFTERMATH'
          ? lerp(1.12, 0.85, (u - 0.74) / 0.26)
          : 0.68;
      for (let d = 0; d < data.snowdrifts.length; d++) {
        const dr = data.snowdrifts[d];
        dr.liveScale = lerp(dr.liveScale, targetScale, clamp(4.0 * dt, 0, 1));
        dr.mesh.scale.y = dr.maxHeight * dr.liveScale;
      }
    }

    // 2. Update Swinging Aerial Cable-Car Gondola Ferries (`240Hz exact velocity + pendulum sway!`)
    for (let i = 0; i < data.gondolas.length; i++) {
      const gd = data.gondolas[i];
      const prevX = gd.liveX;
      const prevY = gd.liveY;
      const prevZ = gd.liveZ;

      const u = ((((elapsed + gd.phaseOffset) % gd.period) + gd.period) % gd.period) / gd.period;
      // Generous `2.7s` boarding/disembarking dwell at both chasm rims (`0..0.18` Aft Rim, `0.50..0.68` Fore Rim)!
      let frac = 0;
      if (u < 0.18) {
        frac = 0.0;
      } else if (u < 0.5) {
        frac = smoothstep(0.18, 0.5, u);
      } else if (u < 0.68) {
        frac = 1.0;
      } else {
        frac = 1.0 - smoothstep(0.68, 1.0, u);
      }

      const targetZ = lerp(gd.zAft, gd.zFore, frac);
      // Gentle aerial cable-car lateral pendulum sway (`±0.42m` -> `±0.016 rad` on `25.5m` hanger!)
      const inTransit = frac > 0.02 && frac < 0.98 ? Math.sin(frac * Math.PI) : 0.15;
      const rollAngle = Math.sin(elapsed * gd.swayFreq + gd.phaseOffset) * 0.024 * (0.35 + 0.65 * inTransit);
      const hangerLen = gd.cableTopY - gd.baseDeckY;

      gd.liveRoll = rollAngle;
      gd.liveX = gd.anchorX + Math.sin(rollAngle) * hangerLen;
      gd.liveY = gd.baseDeckY + hangerLen * (1.0 - Math.cos(rollAngle));
      gd.liveZ = targetZ;

      gd.liveVelX = clamp((gd.liveX - prevX) / safeDt, -8.0, 8.0);
      gd.liveVelY = clamp((gd.liveY - prevY) / safeDt, -5.0, 5.0);
      gd.liveVelZ = clamp((gd.liveZ - prevZ) / safeDt, -18.0, 18.0);

      gd.trolleyGroup.position.set(gd.anchorX, gd.cableTopY, gd.liveZ);
      gd.cabinPivotGroup.rotation.z = gd.liveRoll;

      // Automatic Safety Boarding Gates: Aft opens near North Rim (`frac < 0.08`),
      // Fore opens near South Rim (`frac > 0.90`), BOTH close over the `-44m` Gorge!
      gd.aftGateClosed = frac >= 0.08;
      gd.foreGateClosed = frac <= 0.90;
      gd.aftGateMesh.position.y = -hangerLen + (gd.aftGateClosed ? 0.42 : -0.35);
      gd.foreGateMesh.position.y = -hangerLen + (gd.foreGateClosed ? 0.42 : -0.35);

      gd.bullwheelA.rotation.z = elapsed * 1.4;
      gd.bullwheelB.rotation.z = elapsed * 1.4;
    }
  }

  public updateAtmosphereFx(focusPos: THREE.Vector3, elapsed: number, dt: number): void {
    const posArr = this.flurryPositions;
    for (let i = 0; i < this.flurryCount; i++) {
      const i3 = i * 3;
      // Mountain-to-gorge (`-X`) blowing alpine snow spindrift!
      posArr[i3 + 0] -= (14.5 + (i % 5) * 2.2) * dt;
      posArr[i3 + 1] -= (3.2 + (i % 3) * 1.1) * dt;
      posArr[i3 + 2] += Math.sin(elapsed * 2.0 + i) * 2.5 * dt;

      if (posArr[i3 + 0] < focusPos.x - 70) posArr[i3 + 0] = focusPos.x + 70;
      if (posArr[i3 + 1] < focusPos.y - 16) posArr[i3 + 1] = focusPos.y + 34;
      if (posArr[i3 + 2] < focusPos.z - 80) posArr[i3 + 2] += 160;
      if (posArr[i3 + 2] > focusPos.z + 80) posArr[i3 + 2] -= 160;
    }
    this.snowFlurryPoints.geometry.attributes.position.needsUpdate = true;
  }

  /**
   * 240Hz Multi-Tier Surface & Snowdrift Drag Sampler (`Snow-Shed Road 0.0m`, `Snow-Shed Roof +7.4m`,
   * `Exposed Mountain Ledge + Snowdrifts`, and `Swinging Aerial Gondola Ferries` over `-44m` Chasms!).
   */
  public sampleLiveAvalancheSurface(
    data: AvalancheGalleryChunkData,
    x: number,
    z: number,
    referenceY?: number
  ): { active: boolean; height: number; mudiness: number } {
    let bestH = GORGE_ABYSS_Y;
    let bestMud = 0;
    let found = false;

    const acceptRoofTier = (candidateY: number): boolean => {
      if (candidateY <= 1.2 || referenceY === undefined) return true;
      return referenceY >= candidateY - 1.15;
    };

    // 1. Concrete Snow-Shed Galleries (`0.0m` Protected Interior Road + `+7.4m` Sloped Concrete Roof + Access Ramp!)
    for (let i = 0; i < data.snowSheds.length; i++) {
      const sh = data.snowSheds[i];
      if (Math.abs(z - sh.centerZ) > sh.halfLength + 3.0) continue;
      const loc = this.worldToLocalXZ(sh.centerX, sh.centerZ, sh.yaw, x, z);

      if (Math.abs(loc.lx) <= sh.halfWidth + 0.5 && Math.abs(loc.lz) <= sh.halfLength + 0.6) {
        // Lower Protected Road (`0.0m`)
        if (sh.lowerDeckY > bestH) {
          bestH = sh.lowerDeckY;
          bestMud = 0.04;
          found = true;
        }

        // Access Ramp (`0.0m -> +7.7m`)
        if (sh.accessRamp) {
          const rm = sh.accessRamp;
          if (
            Math.abs(loc.lx - rm.localX) <= rm.halfWidth &&
            loc.lz <= rm.zAft + 0.5 &&
            loc.lz >= rm.zFore - 0.5
          ) {
            const t = clamp((rm.zAft - loc.lz) / Math.max(0.1, rm.zAft - rm.zFore), 0, 1);
            const ry = lerp(rm.yAft, rm.yFore, t);
            if (acceptRoofTier(ry) && ry > bestH) {
              bestH = ry;
              bestMud = 0.22;
              found = true;
            }
          }
        }

        // Upper Sloped Concrete Avalanche Roof (`+7.4m + lx * slope`) — exclude open-sky ramp portal cutout!
        const inRampCutout =
          sh.accessRamp !== null &&
          Math.abs(loc.lx - sh.accessRamp.localX) <= sh.accessRamp.halfWidth &&
          loc.lz > sh.accessRamp.zFore;
        if (!inRampCutout) {
          const roofY = sh.roofBaseY + loc.lx * sh.roofLateralSlope;
          if (acceptRoofTier(roofY) && roofY > bestH) {
            bestH = roofY;
            bestMud = 0.28; // Snow-dusted concrete roof!
            found = true;
          }
        }
      }
    }

    // 2. Exposed Mountain Ledges (`0.0m`) + High-Drag Snowdrift Banks + Chasm Launch Ramp!
    for (let i = 0; i < data.exposedLedges.length; i++) {
      const lg = data.exposedLedges[i];
      if (Math.abs(z - lg.centerZ) > lg.halfLength + 3.0) continue;
      const loc = this.worldToLocalXZ(lg.centerX, lg.centerZ, lg.yaw, x, z);

      if (Math.abs(loc.lx) <= lg.halfWidth + 0.4 && Math.abs(loc.lz) <= lg.halfLength + 0.6) {
        let h = lg.deckY;
        let mud = 0.16;

        // Chasm Snow-Kicker Launch Ramp (`lx = +7.4m`)
        const rm = lg.chasmLaunchRamp;
        if (
          Math.abs(loc.lx - rm.localX) <= rm.halfWidth &&
          loc.lz <= rm.zAft + 0.4 &&
          loc.lz >= rm.zFore - 0.4
        ) {
          const t = clamp((rm.zAft - loc.lz) / Math.max(0.1, rm.zAft - rm.zFore), 0, 1);
          h = Math.max(h, lerp(rm.yAft, rm.yFore, t));
        }

        // Deep High-Drag Powder Snowdrifts piled by Avalanches!
        for (let d = 0; d < data.snowdrifts.length; d++) {
          const dr = data.snowdrifts[d];
          const dLoc = this.worldToLocalXZ(dr.worldX, dr.worldZ, dr.yaw, x, z);
          const nx = dLoc.lx / dr.halfWidth;
          const nz = dLoc.lz / dr.halfLength;
          const rSq = nx * nx + nz * nz;
          if (rSq < 1.0) {
            const dome = (1.0 - rSq) * dr.maxHeight * dr.liveScale;
            h += dome * 0.62;
            mud = Math.max(mud, clamp(0.45 + 0.46 * (1.0 - rSq) * dr.liveScale, 0.2, 0.88));
          }
        }

        if (h > bestH) {
          bestH = h;
          bestMud = mud;
          found = true;
        }
      }
    }

    // 3. Swinging Aerial Cable-Car Gondola Ferries (`ferrying across the -44m Gorge Chasms!`)
    for (let i = 0; i < data.gondolas.length; i++) {
      const gd = data.gondolas[i];
      if (Math.abs(z - gd.liveZ) > gd.halfLength + 1.5) continue;
      const dx = x - gd.liveX;
      const dz = z - gd.liveZ;
      if (Math.abs(dx) <= gd.halfWidth && Math.abs(dz) <= gd.halfLength) {
        const bankedY = gd.liveY + Math.sin(gd.liveRoll) * dx;
        if ((referenceY === undefined || referenceY >= bankedY - 2.2) && bankedY > bestH) {
          bestH = bankedY;
          bestMud = 0.05;
          found = true;
        }
      }
    }

    // If over the `34m` Gorge Chasm between Ledge and Next Snow-Shed and NOT on a Gondola Ferry -> `-44m` Gorge Abyss!
    if (!found && data.chunkIndex >= 0) {
      return { active: true, height: GORGE_ABYSS_Y, mudiness: 0.5 };
    }

    return { active: found, height: bestH, mudiness: bestMud };
  }

  public sampleSurfaceVelocityInChunk(
    data: AvalancheGalleryChunkData,
    x: number,
    z: number,
    outVel: THREE.Vector3
  ): boolean {
    for (let i = 0; i < data.gondolas.length; i++) {
      const gd = data.gondolas[i];
      if (
        Math.abs(x - gd.liveX) <= gd.halfWidth + 0.3 &&
        Math.abs(z - gd.liveZ) <= gd.halfLength + 0.3
      ) {
        outVel.set(gd.liveVelX, gd.liveVelY, gd.liveVelZ);
        return true;
      }
    }
    return false;
  }

  /**
   * 240Hz Live Powder-Slab Avalanche Blast Force:
   * Pushes UNSHIELDED vehicles (`outside concrete snow-shed or on top of its roof!`) sideways `-X`
   * toward the gorge during `ROARING_BLAST`, while cars inside the concrete snow-shed feel ZERO blast!
   */
  public sampleAvalancheBlastForceInChunk(
    data: AvalancheGalleryChunkData,
    pos: THREE.Vector3,
    outForce: THREE.Vector3
  ): boolean {
    if (this.isShieldedInsideSnowShed(data, pos.x, pos.y, pos.z)) {
      return false;
    }

    for (let i = 0; i < data.avalanches.length; i++) {
      const av = data.avalanches[i];
      if (av.state !== 'ROARING_BLAST' || av.blastIntensity <= 0.02) continue;
      if (Math.abs(pos.z - av.centerZ) > av.halfLengthZ) continue;

      const strength = 15800 * av.blastIntensity;
      outForce.set(-strength, -strength * 0.14, -strength * 0.08);
      if (this.blastCooldown <= 0 && this.onAvalancheBlastHit) {
        this.blastCooldown = 1.1;
        this.onAvalancheBlastHit(pos, av.blastIntensity);
      }
      return true;
    }
    return false;
  }

  /**
   * 240Hz Collisions against Snow-Shed Retaining Wall / Colonnade Curbs, Gondola Side Rails, & Rotary Plow!
   */
  public resolveCollisionsInChunk(
    data: AvalancheGalleryChunkData,
    pos: THREE.Vector3,
    vel: THREE.Vector3,
    passiveProtection: boolean,
    onChassisImpact: ((impactSpeed: number) => void) | null
  ): void {
    const carR = 1.12;

    // 1. Snow-Shed Mountain Retaining Backwall (`+X`) & Gorge Colonnade Curb (`-X`, when inside gallery!)
    for (let i = 0; i < data.snowSheds.length; i++) {
      const sh = data.snowSheds[i];
      if (Math.abs(pos.z - sh.centerZ) > sh.halfLength + 1.0) continue;
      if (pos.y < -0.5 || pos.y > sh.roofBaseY - 1.2) continue;

      const loc = this.worldToLocalXZ(sh.centerX, sh.centerZ, sh.yaw, pos.x, pos.z);
      if (Math.abs(loc.lz) > sh.halfLength) continue;

      const cosY = Math.cos(sh.yaw);
      const sinY = Math.sin(sh.yaw);

      // `+X` Concrete Retaining Wall (`lx = +sh.halfWidth - 1.15`)
      const maxLx = sh.halfWidth - 1.15 - carR;
      if (loc.lx > maxLx) {
        const push = loc.lx - maxLx;
        pos.x -= cosY * push;
        pos.z += sinY * push;
        const vn = vel.x * cosY - vel.z * sinY;
        if (vn > 0) {
          vel.x -= cosY * vn * 1.2;
          vel.z += sinY * vn * 1.2;
          if (vn > 4.5 && onChassisImpact) onChassisImpact(vn);
        }
      }

      // `-X` Gorge Colonnade Parapet Curb (`lx = -sh.halfWidth + 0.85`)
      const minLx = -sh.halfWidth + 0.85 + carR;
      if (loc.lx < minLx) {
        const push = minLx - loc.lx;
        pos.x += cosY * push;
        pos.z -= sinY * push;
        const vn = vel.x * cosY - vel.z * sinY;
        if (vn < 0) {
          vel.x -= cosY * vn * 1.2;
          vel.z += sinY * vn * 1.2;
          if (-vn > 4.5 && onChassisImpact) onChassisImpact(-vn);
        }
      }
    }

    // 2. Gondola Ferry Side Safety Walls & Automatic Fore/Aft Chasm Safety Gates!
    for (let i = 0; i < data.gondolas.length; i++) {
      const gd = data.gondolas[i];
      if (Math.abs(pos.z - gd.liveZ) > gd.halfLength + 0.4) continue;
      if (pos.y < gd.liveY - 0.5 || pos.y > gd.liveY + 3.8) continue;

      const dx = pos.x - gd.liveX;
      const dz = pos.z - gd.liveZ;
      const maxIn = gd.halfWidth - 0.35 - carR * 0.75;
      if (Math.abs(dz) <= gd.halfLength - 0.4 && Math.abs(dx) > maxIn && Math.abs(dx) < gd.halfWidth + 0.9) {
        const s = Math.sign(dx) || 1;
        pos.x = gd.liveX + s * maxIn;
        if ((vel.x - gd.liveVelX) * s > 0) {
          vel.x = gd.liveVelX - (vel.x - gd.liveVelX) * 0.25;
        }
      }

      if (Math.abs(dx) <= gd.halfWidth - 0.2) {
        const maxInZ = gd.halfLength - 0.95 - carR * 0.55;
        if (gd.aftGateClosed && dz > maxInZ && dz < gd.halfLength + 0.5) {
          pos.z = gd.liveZ + maxInZ;
          if (vel.z > gd.liveVelZ) vel.z = gd.liveVelZ;
        }
        if (gd.foreGateClosed && dz < -maxInZ && dz > -(gd.halfLength + 0.5)) {
          pos.z = gd.liveZ - maxInZ;
          if (vel.z < gd.liveVelZ) vel.z = gd.liveVelZ;
        }
      }
    }

    if (passiveProtection) return;

    // 3. Patrolling Rotary Snowblower Plow OBB on Mountain Shoulder
    for (let i = 0; i < data.avalanches.length; i++) {
      const av = data.avalanches[i];
      const px = av.rotaryPlowGroup.position.x;
      const pz = av.rotaryPlowGroup.position.z;
      if (pos.y > 3.6 || pos.y < -0.5) continue;
      const dx = pos.x - px;
      const dz = pos.z - pz;
      const rx = 1.45 + carR;
      const rz = 2.65 + carR;
      if (Math.abs(dx) < rx && Math.abs(dz) < rz) {
        const ox = rx - Math.abs(dx);
        const oz = rz - Math.abs(dz);
        if (ox < oz) {
          const sx = Math.sign(dx) || -1;
          pos.x += sx * ox;
          if (vel.x * sx < 0) vel.x *= -0.35;
        } else {
          const sz = Math.sign(dz) || 1;
          pos.z += sz * oz;
          if (vel.z * sz < 0) vel.z *= -0.35;
        }
        if (onChassisImpact) onChassisImpact(5.5);
      }
    }
  }
}
