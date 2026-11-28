import * as THREE from 'three';
import { clamp, lerp, mulberry32 } from '../math/noise';
import { ProceduralTextureLibrary } from '../graphics/proceduralTextures';

export interface SubwayRamp {
  localX: number;
  halfWidth: number;
  zAft: number;
  zFore: number;
  yAft: number;
  yFore: number;
}

export interface TbmCutterheadInstance {
  worldX: number;
  worldZ: number;
  axisY: number;
  radius: number;
  rotSpeed: number; // rad/s
  liveAngle: number;
  wheelGroup: THREE.Group;
  sparkRing: THREE.Mesh;
}

export interface RingErectorArmInstance {
  pivotX: number;
  pivotY: number;
  pivotZ: number;
  orbitRadius: number;
  rotSpeed: number; // Continuous 360° rotation!
  phase: number;
  segHalfW: number;
  segHalfH: number;
  segHalfL: number;
  liveAngle: number;
  liveSegX: number;
  liveSegY: number;
  liveSegZ: number;
  liveVelX: number;
  liveVelY: number;
  armGroup: THREE.Group;
}

export interface SubwayMuckTrainInstance {
  trackX: number;
  centerZ: number;
  travelAmpZ: number;
  speedFreq: number;
  phase: number;
  halfWidth: number;
  halfLength: number; // Total train half-length (`~9.2m`)
  roofY: number;
  rampLength: number; // Aft sloped ramp car (`3.8m`)
  liveZ: number;
  liveVelZ: number;
  trainGroup: THREE.Group;
  beaconMesh: THREE.Mesh;
}

export interface WaterMainBurstInstance {
  worldX: number;
  worldZ: number;
  baseY: number;
  radius: number;
  maxJetHeight: number;
  lateralPushX: number; // 0 for pure vertical station atrium launch, ±N for side-wall rupture!
  period: number;
  phase: number;
  liveIntensity: number; // 0..1
  jetColumnMesh: THREE.Mesh;
  crownSprayMesh: THREE.Mesh;
}

export interface CrossPassageWallSegment {
  centerX: number;
  zMin: number;
  zMax: number;
  halfWidth: number;
  minY: number;
  maxY: number;
}

export interface SubwayTbmChunkData {
  chunkIndex: number;
  zStart: number;
  chunkLength: number;
  courseCenterX: number;
  ramps: SubwayRamp[];
  pillarWalls: CrossPassageWallSegment[];
  tbms: TbmCutterheadInstance[];
  erectorArms: RingErectorArmInstance[];
  muckTrains: SubwayMuckTrainInstance[];
  waterBursts: WaterMainBurstInstance[];
}

export const METRO_LOWER_Y = 0.0;
export const METRO_UPPER_Y = 6.8;
export const TUBE_OFFSET_X = 9.5;
export const TUBE_INNER_HALF_W = 6.2;

/**
 * LEVEL [17]: SUBWAY TUNNEL-BORING MACHINE & TWIN METRO TUBES ('SUBWAY_TBM_BORE')
 *
 * 1. Stacked & Twin Circular Concrete Subway Tubes + Grand Station Caverns & Cross-Passages:
 *    - Lower Level (`0.0m`): Port (`lx = -9.5m`) & Starboard (`lx = +9.5m`) `14m`-diameter circular
 *      precast concrete tubes with banked circular invert walls & Cross-Passage Portals!
 *    - Upper Stacked Level (`+6.8m`): Vaulted Station Mezzanine Decks & Stacked Center Express Tube
 *      connected via Escalator/Service Ramps, TBM Backup Gantries, and Water-Main Geyser Launches!
 * 2. Rotating `14m` Tunnel Boring Machine (TBM) Cutterheads (`TbmCutterheadInstance`):
 *    - Live-spinning tungsten disc-cutter wheels chewing excavated rock faces (`240Hz rotational deflection`).
 * 3. `360°` Ring-Erector Arms (`RingErectorArmInstance`):
 *    - Hydraulic vacuum arms rotating full `360°` arcs, sweeping curved precast concrete tunnel segments
 *      across both lower and upper driving lanes!
 * 4. Narrow Yellow Muck-Trains (`SubwayMuckTrainInstance`):
 *    - Moving narrow-gauge construction trains with drivable rear ramp cars + 240Hz locomotive OBBs!
 * 5. High-Pressure Water-Main Bursts (`WaterMainBurstInstance`):
 *    - Ruptured municipal cast-iron pipes firing roaring hydro-jets that launch cars up to `+6.8m`!
 */
export class SubwayTbmBuilder {
  public readonly atmosphereFxGroup = new THREE.Group();

  public onTbmCutterImpact: ((worldPos: THREE.Vector3, speed: number) => void) | null = null;
  public onSegmentErectorImpact: ((worldPos: THREE.Vector3, speed: number) => void) | null = null;
  public onWaterMainBurstHit: ((worldPos: THREE.Vector3) => void) | null = null;

  private impactCooldown = 0;
  private waterCalloutCooldown = 0;

  // Shared Materials
  private readonly precastConcreteMat: THREE.MeshStandardMaterial;
  private readonly darkInvertMat: THREE.MeshStandardMaterial;
  private readonly stationTileMat: THREE.MeshStandardMaterial;
  private readonly castIronMat: THREE.MeshStandardMaterial;
  private readonly tbmYellowMat: THREE.MeshStandardMaterial;
  private readonly cutterCrimsonMat: THREE.MeshStandardMaterial;
  private readonly tungstenSteelMat: THREE.MeshStandardMaterial;
  private readonly waterPipeBlueMat: THREE.MeshStandardMaterial;
  private readonly ventDuctYellowMat: THREE.MeshStandardMaterial;
  private readonly waterJetMat: THREE.MeshStandardMaterial;
  private readonly puddleMat: THREE.MeshStandardMaterial;
  private readonly laserRedMat: THREE.MeshBasicMaterial;
  private readonly metroTealLampMat: THREE.MeshBasicMaterial;
  private readonly sodiumWorkLampMat: THREE.MeshBasicMaterial;
  private readonly sparkOrangeMat: THREE.MeshBasicMaterial;

  // Shared Geometries
  private readonly unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);
  private readonly unitCylGeo = new THREE.CylinderGeometry(1, 1, 1, 16);
  private readonly tunnelRingArchGeo = new THREE.TorusGeometry(7.0, 0.42, 8, 24, Math.PI * 1.18);
  private readonly stationVaultArchGeo = new THREE.TorusGeometry(19.0, 0.65, 8, 28, Math.PI);
  private readonly cutterWheelGeo = new THREE.CylinderGeometry(6.65, 6.65, 1.15, 24);
  private readonly discCutterGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.24, 12);
  private readonly precastSegmentGeo = new THREE.BoxGeometry(4.6, 1.15, 2.4);
  private readonly sprayDomeGeo = new THREE.SphereGeometry(1, 12, 10);

  // Underground Mist / Rock-Dust Motes
  private readonly dustPoints: THREE.Points;
  private readonly dustPositions: Float32Array;
  private readonly dustCount = 260;

  private readonly _tmpVec = new THREE.Vector3();

  constructor(textures: ProceduralTextureLibrary) {
    this.atmosphereFxGroup.name = 'SubwayTbmAtmosphereFX';
    this.atmosphereFxGroup.visible = false;

    this.precastConcreteMat = new THREE.MeshStandardMaterial({
      color: 0x7d858e,
      roughness: 0.82,
      metalness: 0.12,
      map: textures.rock.map,
      normalMap: textures.rock.normalMap,
      normalScale: new THREE.Vector2(0.45, 0.45),
    });

    this.darkInvertMat = new THREE.MeshStandardMaterial({
      color: 0x2c3138,
      roughness: 0.72,
      metalness: 0.18,
      normalMap: textures.rock.normalMap,
    });

    this.stationTileMat = new THREE.MeshStandardMaterial({
      color: 0x9eb0b8,
      roughness: 0.46,
      metalness: 0.16,
    });

    this.castIronMat = new THREE.MeshStandardMaterial({
      color: 0x232930,
      roughness: 0.55,
      metalness: 0.78,
    });

    this.tbmYellowMat = new THREE.MeshStandardMaterial({
      color: 0xf0ae14,
      roughness: 0.38,
      metalness: 0.48,
    });

    this.cutterCrimsonMat = new THREE.MeshStandardMaterial({
      color: 0xc92a22,
      roughness: 0.42,
      metalness: 0.52,
    });

    this.tungstenSteelMat = new THREE.MeshStandardMaterial({
      color: 0x9aa4b0,
      roughness: 0.28,
      metalness: 0.88,
    });

    this.waterPipeBlueMat = new THREE.MeshStandardMaterial({
      color: 0x1d63a8,
      roughness: 0.42,
      metalness: 0.55,
    });

    this.ventDuctYellowMat = new THREE.MeshStandardMaterial({
      color: 0xd99b16,
      roughness: 0.68,
      metalness: 0.1,
    });

    this.waterJetMat = new THREE.MeshStandardMaterial({
      color: 0xb8f4ff,
      roughness: 0.18,
      metalness: 0.05,
      transparent: true,
      opacity: 0.84,
      emissive: new THREE.Color(0x28a8d8),
      emissiveIntensity: 0.55,
    });

    this.puddleMat = new THREE.MeshStandardMaterial({
      color: 0x1a5678,
      roughness: 0.12,
      metalness: 0.35,
      transparent: true,
      opacity: 0.72,
    });

    this.laserRedMat = new THREE.MeshBasicMaterial({ color: 0xff1e26 });
    this.metroTealLampMat = new THREE.MeshBasicMaterial({ color: 0x62f5ff });
    this.sodiumWorkLampMat = new THREE.MeshBasicMaterial({ color: 0xffb347 });
    this.sparkOrangeMat = new THREE.MeshBasicMaterial({ color: 0xff7718 });

    const pGeo = new THREE.BufferGeometry();
    this.dustPositions = new Float32Array(this.dustCount * 3);
    for (let i = 0; i < this.dustCount; i++) {
      this.dustPositions[i * 3 + 0] = (Math.random() - 0.5) * 44;
      this.dustPositions[i * 3 + 1] = Math.random() * 15;
      this.dustPositions[i * 3 + 2] = (Math.random() - 0.5) * 120;
    }
    pGeo.setAttribute('position', new THREE.BufferAttribute(this.dustPositions, 3));
    const pMat = new THREE.PointsMaterial({
      color: 0xc8e8f8,
      size: 0.42,
      map: textures.particleSoft,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    });
    this.dustPoints = new THREE.Points(pGeo, pMat);
    this.dustPoints.frustumCulled = false;
    this.atmosphereFxGroup.add(this.dustPoints);
  }

  public findNearestSubwaySpawn(
    x: number,
    z: number,
    sampleCourseX: (z: number) => number
  ): { x: number; y: number; z: number; yaw: number } {
    const cx = sampleCourseX(z);
    if (z > -4.0) {
      const sz = clamp(z, -2.0, 24.0);
      return { x: sampleCourseX(sz) - TUBE_OFFSET_X, y: METRO_LOWER_Y + 0.85, z: sz, yaw: 0 };
    }
    const chunkLen = 112.0;
    const cIdx = Math.max(0, Math.floor(-z / chunkLen));
    const tbmInPort = cIdx % 2 === 0;
    // Spawn in whichever twin tube does NOT have the TBM cutterhead face blocking!
    const openSide = tbmInPort ? 1 : -1;
    const preferSide = Math.abs(x - cx) > 3.0 ? Math.sign(x - cx) : openSide;
    const safeSide =
      (-z - cIdx * chunkLen) > 58.0 && (-z - cIdx * chunkLen) < 92.0 ? openSide : preferSide;
    return {
      x: cx + safeSide * TUBE_OFFSET_X,
      y: METRO_LOWER_Y + 0.85,
      z,
      yaw: 0,
    };
  }

  // ============================================================================
  // POPULATE STREAMED 112M SUBWAY TBM & TWIN METRO TUBES CHUNK
  // ============================================================================
  public populateSubwayChunk(
    chunkGroup: THREE.Group,
    chunkIndex: number,
    chunkLength: number,
    sampleCourseX: (z: number) => number
  ): SubwayTbmChunkData {
    const rng = mulberry32(0x50b4a917 ^ (chunkIndex * 65537));
    const zStart = -chunkIndex * chunkLength;
    const zMid = zStart - chunkLength * 0.5;
    const cx = sampleCourseX(zMid);

    const data: SubwayTbmChunkData = {
      chunkIndex,
      zStart,
      chunkLength,
      courseCenterX: cx,
      ramps: [],
      pillarWalls: [],
      tbms: [],
      erectorArms: [],
      muckTrains: [],
      waterBursts: [],
    };

    // Starter Chunk (`chunkIndex < 0`, `z > 0`) — Grand Cut-and-Cover Metro Station Launch Hall!
    if (chunkIndex < 0) {
      if (chunkIndex === -1) {
        this.buildStationCavernSection(chunkGroup, data, cx, 46.0, 46.0, false);
      }
      return data;
    }

    // 1. SECTION A (`zStart -> zStart - 44.0m`, `44m` long):
    //    Grand Cut-and-Cover Metro Station Cavern + `+6.8m` Stacked Mezzanine + Escalator Ramp + Atrium Geyser!
    this.buildStationCavernSection(chunkGroup, data, cx, zStart, 44.0, true);

    // 2. SECTION B (`zStart - 44.0m -> zStart - 112.0m`, `68m` long):
    //    Twin Inbound/Outbound `14m` Circular Concrete Subway Tubes + Stacked `+6.8m` Upper Tube + Cross-Passages!
    const tbmInPort = chunkIndex % 2 === 0;
    this.buildTwinMetroTubesSection(
      chunkGroup,
      data,
      cx,
      zStart - 44.0,
      68.0,
      tbmInPort,
      chunkIndex,
      rng
    );

    return data;
  }

  private buildStationCavernSection(
    chunkGroup: THREE.Group,
    data: SubwayTbmChunkData,
    cx: number,
    zAft: number,
    length: number,
    includeHazardsAndRamps: boolean
  ): void {
    const zCenter = zAft - length * 0.5;
    const group = new THREE.Group();
    group.position.set(cx, METRO_LOWER_Y, zCenter);

    // Full Lower Invert Concrete Slab (`width = 36m`, `y = 0.0m`)
    const invertFloor = new THREE.Mesh(this.unitBoxGeo, this.darkInvertMat);
    invertFloor.scale.set(36.0, 1.4, length);
    invertFloor.position.set(0, -0.7, 0);
    invertFloor.receiveShadow = true;
    group.add(invertFloor);

    // Twin Metro Steel Rail Pairs along `lx = ±9.5m`
    for (const tubeSign of [-1, 1]) {
      for (const railOff of [-0.75, 0.75]) {
        const rail = new THREE.Mesh(this.unitBoxGeo, this.tungstenSteelMat);
        rail.scale.set(0.12, 0.14, length);
        rail.position.set(tubeSign * TUBE_OFFSET_X + railOff, 0.07, 0);
        group.add(rail);
      }
    }

    // Outer Station Tile Walls (`lx = ±17.8m`) + Vaulted Cut-and-Cover Roof Ceiling (`y = +17.5m`)
    for (const sideS of [-1, 1]) {
      const wall = new THREE.Mesh(this.unitBoxGeo, this.stationTileMat);
      wall.scale.set(1.2, 17.5, length);
      wall.position.set(sideS * 17.8, 8.75, 0);
      group.add(wall);

      // Blue Cast-Iron Municipal Water Main Pipe running along station wall!
      const mainPipe = new THREE.Mesh(this.unitCylGeo, this.waterPipeBlueMat);
      mainPipe.scale.set(0.55, length, 0.55);
      mainPipe.rotation.x = Math.PI * 0.5;
      mainPipe.position.set(sideS * 16.7, 2.4, 0);
      group.add(mainPipe);
    }

    // Overhead Enclosed Station Roof Slab + Vaulted Steel Ribs (`zero open sky bleed!`)
    const roofSlab = new THREE.Mesh(this.unitBoxGeo, this.castIronMat);
    roofSlab.scale.set(37.2, 1.2, length + 1.0);
    roofSlab.position.set(0, 17.6, 0);
    group.add(roofSlab);

    const numVaultArches = Math.max(4, Math.floor(length / 8.5));
    for (let a = 0; a < numVaultArches; a++) {
      const lz = lerp(-length * 0.45, length * 0.45, a / (numVaultArches - 1));
      const arch = new THREE.Mesh(this.stationVaultArchGeo, this.castIronMat);
      arch.position.set(0, 0.0, lz);
      group.add(arch);

      // Glowing Teal Metro Strip Light Overhead
      const tealLight = new THREE.Mesh(this.unitBoxGeo, this.metroTealLampMat);
      tealLight.scale.set(12.0, 0.16, 0.45);
      tealLight.position.set(0, 16.6, lz);
      group.add(tealLight);
    }

    if (includeHazardsAndRamps) {
      // Stacked Upper Mezzanine Concourse Decks (`y = +6.8m`, `lx ∈ [-15.5 .. -4.2]` & `[+4.2 .. +15.5]`
      // with a `8.4m`-wide Central Atrium Well `lx ∈ [-4.2 .. +4.2]` + Fore Crossover Bridge!)
      for (const sideS of [-1, 1]) {
        const mezDeck = new THREE.Mesh(this.unitBoxGeo, this.precastConcreteMat);
        mezDeck.scale.set(11.2, 0.65, length - 2.0);
        mezDeck.position.set(sideS * 9.8, METRO_UPPER_Y - 0.32, 0);
        mezDeck.receiveShadow = true;
        group.add(mezDeck);

        // Cast-Iron Support Columns (`lx = ±15.2m` — well clear of the ±9.5m driving lanes!)
        for (const czOff of [-14.0, 0.0, 14.0]) {
          const col = new THREE.Mesh(this.unitCylGeo, this.castIronMat);
          col.scale.set(0.45, METRO_UPPER_Y, 0.45);
          col.position.set(sideS * 15.2, METRO_UPPER_Y * 0.5, czOff);
          group.add(col);
        }
      }

      // Fore Mezzanine Bridge (`connects Port & Starboard Mezzanines into the Stacked Center Tube at y = +6.8m!`)
      const foreBridge = new THREE.Mesh(this.unitBoxGeo, this.precastConcreteMat);
      foreBridge.scale.set(14.0, 0.65, 13.0);
      foreBridge.position.set(0, METRO_UPPER_Y - 0.32, -length * 0.5 + 6.5);
      group.add(foreBridge);

      // Station Escalator / Service Ramp (`Port Mezzanine Alignment lx = -9.5m`, `0.0m -> +6.8m`)
      const rampAftWorld = zAft - 4.0;
      const rampForeWorld = zAft - 19.5;
      data.ramps.push({
        localX: -TUBE_OFFSET_X,
        halfWidth: 3.1,
        zAft: rampAftWorld,
        zFore: rampForeWorld,
        yAft: METRO_LOWER_Y,
        yFore: METRO_UPPER_Y,
      });

      const rSpan = rampAftWorld - rampForeWorld;
      const rHyp = Math.hypot(rSpan, METRO_UPPER_Y);
      const rPitch = Math.atan2(METRO_UPPER_Y, rSpan);
      const rampMesh = new THREE.Mesh(this.unitBoxGeo, this.tbmYellowMat);
      rampMesh.scale.set(6.0, 0.5, rHyp);
      rampMesh.position.set(
        -TUBE_OFFSET_X,
        METRO_UPPER_Y * 0.5 - 0.15,
        (rampAftWorld + rampForeWorld) * 0.5 - zCenter
      );
      rampMesh.rotation.x = rPitch;
      group.add(rampMesh);

      // HIGH-PRESSURE WATER-MAIN BURST #1 (`Station Atrium Geyser` at `lx = 0.0m, z = zAft - 23.0m`!)
      // Launches cars straight UP through the central atrium onto the `+6.8m` Upper Mezzanine Bridge!
      this.createWaterMainBurst(
        chunkGroup,
        data,
        cx,
        zAft - 23.0,
        METRO_LOWER_Y,
        4.4,
        11.2,
        0.0,
        7.8,
        0.0
      );

      // `360°` RING-ERECTOR ARM #1 (`Station Vault / Upper Mezzanine Bridge`, sweeps `+6.8m` lane!)
      this.createRingErectorArm(
        chunkGroup,
        data,
        cx,
        METRO_UPPER_Y + 4.8,
        zAft - 36.5,
        3.6,
        1.45,
        0.8
      );
    }

    chunkGroup.add(group);
  }

  private buildTwinMetroTubesSection(
    chunkGroup: THREE.Group,
    data: SubwayTbmChunkData,
    cx: number,
    zAft: number,
    length: number,
    tbmInPort: boolean,
    chunkIndex: number,
    rng: () => number
  ): void {
    const zCenter = zAft - length * 0.5;
    const group = new THREE.Group();
    group.position.set(cx, METRO_LOWER_Y, zCenter);

    // Lower Twin-Tube Invert Floor (`width = 34m`, `y = 0.0m`)
    const invert = new THREE.Mesh(this.unitBoxGeo, this.darkInvertMat);
    invert.scale.set(34.0, 1.4, length + 1.0);
    invert.position.set(0, -0.7, 0);
    invert.receiveShadow = true;
    group.add(invert);

    // Circular Precast Concrete Subway Tube Rings (`Port lx = -9.5m`, `Starboard lx = +9.5m`)
    const ringCount = Math.floor(length / 4.2);
    for (const tubeSign of [-1, 1]) {
      const tx = tubeSign * TUBE_OFFSET_X;

      // Banked Circular Concrete Invert Shoulders along both sides of each tube!
      for (const wallS of [-1, 1]) {
        const bank = new THREE.Mesh(this.unitBoxGeo, this.precastConcreteMat);
        bank.scale.set(2.1, 1.6, length);
        bank.position.set(tx + wallS * 5.4, 0.55, 0);
        bank.rotation.z = -wallS * 0.42;
        group.add(bank);
      }

      // Yellow Flexible Overhead TBM Ventilation Duct + Red Laser Guidance Line!
      const duct = new THREE.Mesh(this.unitCylGeo, this.ventDuctYellowMat);
      duct.scale.set(0.68, length, 0.68);
      duct.rotation.x = Math.PI * 0.5;
      duct.position.set(tx + tubeSign * 3.8, 9.6, 0);
      group.add(duct);

      const laser = new THREE.Mesh(this.unitBoxGeo, this.laserRedMat);
      laser.scale.set(0.06, 0.06, length);
      laser.position.set(tx - tubeSign * 2.8, 8.8, 0);
      group.add(laser);

      for (let r = 0; r < ringCount; r++) {
        const lz = -length * 0.5 + 2.1 + r * 4.2;
        const arch = new THREE.Mesh(this.tunnelRingArchGeo, this.precastConcreteMat);
        arch.position.set(tx, 5.2, lz);
        arch.rotation.z = -0.28;
        group.add(arch);

        if (r % 2 === 0) {
          const lamp = new THREE.Mesh(this.unitBoxGeo, this.sodiumWorkLampMat);
          lamp.scale.set(1.1, 0.14, 0.35);
          lamp.position.set(tx, 11.4, lz);
          group.add(lamp);
        }
      }
    }

    // Outer Tunnel Enclosure Rock/Concrete Shell + Roof (`prevents any sky bleed between rings!`)
    const outerShellRoof = new THREE.Mesh(this.unitBoxGeo, this.castIronMat);
    outerShellRoof.scale.set(36.0, 1.2, length + 1.0);
    outerShellRoof.position.set(0, 17.6, 0);
    group.add(outerShellRoof);

    for (const sideS of [-1, 1]) {
      const outerWall = new THREE.Mesh(this.unitBoxGeo, this.precastConcreteMat);
      outerWall.scale.set(1.2, 17.6, length + 1.0);
      outerWall.position.set(sideS * 17.2, 8.8, 0);
      group.add(outerWall);
    }

    // Central Dividing Concrete/Rock Pillar Wall WITH 2 Wide Cross-Passage Portals!
    // length = 68m (`zAft` down to `zAft - 68`):
    // - Cross-Passage Portal #1 (`zAft - 4.0 -> zAft - 18.0`, `14m` wide right before the TBM!)
    // - Central Pillar Segment (`zAft - 18.0 -> zAft - 48.0`, `30m` long beside the TBM!)
    // - Cross-Passage Portal #2 (`zAft - 48.0 -> zAft - 62.0`, `14m` wide right past the TBM!)
    const wallSegs = [
      { zMax: zAft, zMin: zAft - 4.0 },
      { zMax: zAft - 18.0, zMin: zAft - 48.0 },
      { zMax: zAft - 62.0, zMin: zAft - 68.0 },
    ];
    for (const ws of wallSegs) {
      const segLen = ws.zMax - ws.zMin;
      const segMidWorld = (ws.zMax + ws.zMin) * 0.5;
      const pillar = new THREE.Mesh(this.unitBoxGeo, this.precastConcreteMat);
      pillar.scale.set(4.4, METRO_UPPER_Y - 0.2, segLen);
      pillar.position.set(0, (METRO_UPPER_Y - 0.2) * 0.5, segMidWorld - zCenter);
      group.add(pillar);

      data.pillarWalls.push({
        centerX: cx,
        zMin: ws.zMin,
        zMax: ws.zMax,
        halfWidth: 2.2,
        minY: -0.5,
        maxY: METRO_UPPER_Y - 0.3,
      });
    }

    // Illuminated Cross-Passage Portal Header Signs (`"CROSS-PASSAGE ->"`)
    for (const portalZ of [zAft - 11.0, zAft - 55.0]) {
      const sign = new THREE.Mesh(this.unitBoxGeo, this.metroTealLampMat);
      sign.scale.set(3.8, 0.35, 2.2);
      sign.position.set(0, 5.4, portalZ - zCenter);
      group.add(sign);
    }

    // Stacked Upper Outbound Express Subway Tube (`y = +6.8m`, `lx ∈ [-6.2 .. +6.2]`, `zAft -> zAft - 54.0` + Down-Ramp!)
    const upperDeckLen = 52.0;
    const upperDeck = new THREE.Mesh(this.unitBoxGeo, this.precastConcreteMat);
    upperDeck.scale.set(12.4, 0.6, upperDeckLen);
    upperDeck.position.set(0, METRO_UPPER_Y - 0.3, length * 0.5 - upperDeckLen * 0.5);
    group.add(upperDeck);

    // Upper Stacked Circular Tube Arch Rings (`y = +6.8m` up to `+17.0m`!)
    for (let ur = 0; ur < 10; ur++) {
      const lz = length * 0.5 - 3.0 - ur * 5.2;
      const uArch = new THREE.Mesh(this.tunnelRingArchGeo, this.tbmYellowMat);
      uArch.position.set(0, METRO_UPPER_Y + 3.8, lz);
      uArch.rotation.z = -0.28;
      group.add(uArch);
    }

    // Upper Express Down-Ramp (`zAft - 52.0 -> zAft - 67.0`, drops smoothly from `+6.8m` to `0.0m` into next Station!)
    const dAft = zAft - 51.5;
    const dFore = zAft - 67.0;
    data.ramps.push({
      localX: 0.0,
      halfWidth: 5.6,
      zAft: dAft,
      zFore: dFore,
      yAft: METRO_UPPER_Y,
      yFore: METRO_LOWER_Y,
    });
    const dSpan = dAft - dFore;
    const dHyp = Math.hypot(dSpan, METRO_UPPER_Y);
    const dPitch = -Math.atan2(METRO_UPPER_Y, dSpan);
    const downRampMesh = new THREE.Mesh(this.unitBoxGeo, this.precastConcreteMat);
    downRampMesh.scale.set(11.2, 0.55, dHyp);
    downRampMesh.position.set(0, METRO_UPPER_Y * 0.5 - 0.15, (dAft + dFore) * 0.5 - zCenter);
    downRampMesh.rotation.x = dPitch;
    group.add(downRampMesh);

    chunkGroup.add(group);

    // ==========================================================================
    // HAZARD 1: ROTATING `14M` TUNNEL BORING MACHINE (TBM) CUTTERHEAD RIG!
    // ==========================================================================
    const tbmSide = tbmInPort ? -1 : 1;
    const openSide = -tbmSide;
    const tbmWorldX = cx + tbmSide * TUBE_OFFSET_X;
    const tbmFaceZ = zAft - 34.0;
    this.createTbmCutterheadRig(chunkGroup, data, tbmWorldX, tbmFaceZ, tbmSide, cx, zAft);

    // ==========================================================================
    // HAZARD 2: `360°` RING-ERECTOR ARM SWINGING CONCRETE SEGMENTS IN OPEN TUBE!
    // ==========================================================================
    this.createRingErectorArm(
      chunkGroup,
      data,
      cx + openSide * TUBE_OFFSET_X,
      5.2,
      zAft - 28.0,
      3.85,
      1.65 * openSide,
      chunkIndex * 1.9
    );

    // ==========================================================================
    // HAZARD 3: NARROW YELLOW MUCK-TRAIN IN THE OPEN METRO TUBE!
    // ==========================================================================
    this.createSubwayMuckTrain(
      chunkGroup,
      data,
      cx + openSide * (TUBE_OFFSET_X + 2.1), // Offset slightly so skillful drivers can pass OR board its rear ramp!
      zAft - 36.0,
      20.0,
      chunkIndex
    );

    // ==========================================================================
    // HAZARD 4: SIDE-WALL HIGH-PRESSURE WATER-MAIN BURST IN OPEN METRO TUBE!
    // ==========================================================================
    this.createWaterMainBurst(
      chunkGroup,
      data,
      cx + openSide * (TUBE_OFFSET_X + 3.4),
      zAft - 50.0,
      METRO_LOWER_Y,
      3.2,
      7.2,
      -openSide * 13500, // Blasts sideways across the open subway tube + lifts!
      6.4,
      chunkIndex * 2.3 + rng()
    );
  }

  private createTbmCutterheadRig(
    chunkGroup: THREE.Group,
    data: SubwayTbmChunkData,
    worldX: number,
    faceZ: number,
    tbmSide: number,
    courseCenterX: number,
    zAft: number
  ): void {
    const rigGroup = new THREE.Group();
    rigGroup.position.set(worldX, 0, faceZ);

    // Cylindrical Yellow Double-Shield TBM Body (`13.4m` diameter, `13m` long behind cutterhead)
    const shieldBody = new THREE.Mesh(this.unitCylGeo, this.tbmYellowMat);
    shieldBody.scale.set(6.5, 13.0, 6.5);
    shieldBody.rotation.x = Math.PI * 0.5;
    shieldBody.position.set(0, 5.2, -7.0);
    rigGroup.add(shieldBody);

    // Rotating `14m` (`radius = 6.65m`) Cutterhead Wheel with 28 Tungsten Disc-Cutters!
    const wheelGroup = new THREE.Group();
    wheelGroup.position.set(0, 5.2, 0);

    const facePlate = new THREE.Mesh(this.cutterWheelGeo, this.cutterCrimsonMat);
    facePlate.rotation.x = Math.PI * 0.5;
    wheelGroup.add(facePlate);

    // 6 Heavy Radial Steel Cutter Spokes + Center Nose Cone
    for (let s = 0; s < 6; s++) {
      const ang = (s / 6) * Math.PI * 2;
      const spoke = new THREE.Mesh(this.unitBoxGeo, this.tbmYellowMat);
      spoke.scale.set(1.15, 13.1, 1.45);
      spoke.rotation.z = ang;
      wheelGroup.add(spoke);
    }

    // 24 Tungsten-Carbide Disc Cutters studded across the `14m` face!
    for (let c = 0; c < 24; c++) {
      const r = 1.6 + (c % 4) * 1.45;
      const ang = c * 0.78;
      const cutter = new THREE.Mesh(this.discCutterGeo, this.tungstenSteelMat);
      cutter.position.set(Math.cos(ang) * r, Math.sin(ang) * r, 0.68);
      cutter.rotation.z = ang + Math.PI * 0.5;
      wheelGroup.add(cutter);
    }

    rigGroup.add(wheelGroup);

    // Glowing Orange Rock-Spall Grinding Spark Ring around Cutterhead Perimeter!
    const sparkRing = new THREE.Mesh(this.tunnelRingArchGeo, this.sparkOrangeMat);
    sparkRing.position.set(0, 5.2, -0.35);
    sparkRing.scale.setScalar(0.96);
    rigGroup.add(sparkRing);

    // TBM Backup Gantry Service Ramp (`lets cars in the TBM tube ramp UP from 0.0m -> +6.8m right behind the TBM!`)
    const gRampAft = zAft - 14.0;
    const gRampFore = zAft - 26.5;
    const gLocalX = tbmSide * (TUBE_OFFSET_X - 2.6);
    data.ramps.push({
      localX: gLocalX,
      halfWidth: 2.8,
      zAft: gRampAft,
      zFore: gRampFore,
      yAft: METRO_LOWER_Y,
      yFore: METRO_UPPER_Y,
    });

    const rSpan = gRampAft - gRampFore;
    const rHyp = Math.hypot(rSpan, METRO_UPPER_Y);
    const rPitch = Math.atan2(METRO_UPPER_Y, rSpan);
    const gantryRamp = new THREE.Mesh(this.unitBoxGeo, this.tbmYellowMat);
    gantryRamp.scale.set(5.4, 0.48, rHyp);
    gantryRamp.position.set(
      courseCenterX + gLocalX,
      METRO_UPPER_Y * 0.5 - 0.12,
      (gRampAft + gRampFore) * 0.5
    );
    gantryRamp.rotation.x = rPitch;
    chunkGroup.add(gantryRamp);

    chunkGroup.add(rigGroup);

    data.tbms.push({
      worldX,
      worldZ: faceZ,
      axisY: 5.2,
      radius: 6.65,
      rotSpeed: 1.75 * tbmSide,
      liveAngle: 0,
      wheelGroup,
      sparkRing,
    });
  }

  private createRingErectorArm(
    chunkGroup: THREE.Group,
    data: SubwayTbmChunkData,
    pivotX: number,
    pivotY: number,
    pivotZ: number,
    orbitRadius: number,
    rotSpeed: number,
    phase: number
  ): void {
    const hubMesh = new THREE.Mesh(this.unitCylGeo, this.tbmYellowMat);
    hubMesh.scale.set(1.1, 1.8, 1.1);
    hubMesh.rotation.x = Math.PI * 0.5;
    hubMesh.position.set(pivotX, pivotY, pivotZ);
    chunkGroup.add(hubMesh);

    const armGroup = new THREE.Group();
    armGroup.position.set(pivotX, pivotY, pivotZ);

    // Telescoping Hydraulic Erector Boom
    const boom = new THREE.Mesh(this.unitBoxGeo, this.cutterCrimsonMat);
    boom.scale.set(0.75, orbitRadius, 0.85);
    boom.position.set(0, -orbitRadius * 0.5, 0);
    armGroup.add(boom);

    // Vacuum Gripper Head + Curved Precast Concrete Tunnel-Lining Segment (`4.6m × 1.15m × 2.4m`)!
    const gripper = new THREE.Mesh(this.unitBoxGeo, this.tbmYellowMat);
    gripper.scale.set(2.2, 0.55, 1.6);
    gripper.position.set(0, -orbitRadius + 0.55, 0);
    armGroup.add(gripper);

    const segMesh = new THREE.Mesh(this.precastSegmentGeo, this.precastConcreteMat);
    segMesh.position.set(0, -orbitRadius, 0);
    segMesh.castShadow = true;
    armGroup.add(segMesh);

    // Hazard Chevron Stripes on Concrete Segment Ends
    const stripe = new THREE.Mesh(this.unitBoxGeo, this.tbmYellowMat);
    stripe.scale.set(4.68, 0.28, 2.46);
    stripe.position.set(0, -orbitRadius, 0);
    armGroup.add(stripe);

    chunkGroup.add(armGroup);

    data.erectorArms.push({
      pivotX,
      pivotY,
      pivotZ,
      orbitRadius,
      rotSpeed,
      phase,
      segHalfW: 2.3,
      segHalfH: 0.72,
      segHalfL: 1.25,
      liveAngle: phase,
      liveSegX: pivotX,
      liveSegY: pivotY - orbitRadius,
      liveSegZ: pivotZ,
      liveVelX: 0,
      liveVelY: 0,
      armGroup,
    });
  }

  private createSubwayMuckTrain(
    chunkGroup: THREE.Group,
    data: SubwayTbmChunkData,
    trackX: number,
    centerZ: number,
    travelAmpZ: number,
    chunkIndex: number
  ): void {
    const trainGroup = new THREE.Group();
    trainGroup.position.set(trackX, METRO_LOWER_Y, centerZ);

    const halfWidth = 1.55; // `3.1m` narrow-gauge tunnel train!
    const roofY = 2.25;

    // Lead Yellow Narrow-Gauge Tunnel Locomotive (`z: -9.0 -> -4.2`)
    const loco = new THREE.Mesh(this.unitBoxGeo, this.tbmYellowMat);
    loco.scale.set(halfWidth * 2.0, roofY, 4.8);
    loco.position.set(0, roofY * 0.5, -6.6);
    loco.castShadow = true;
    trainGroup.add(loco);

    // Twin Bright Locomotive Headlights + Flashing Amber Beacon
    for (const hx of [-0.85, 0.85]) {
      const hl = new THREE.Mesh(this.unitBoxGeo, this.sodiumWorkLampMat);
      hl.scale.set(0.38, 0.28, 0.14);
      hl.position.set(hx, 1.45, -9.04);
      trainGroup.add(hl);
    }

    const beaconMesh = new THREE.Mesh(this.sprayDomeGeo, this.sparkOrangeMat);
    beaconMesh.scale.setScalar(0.32);
    beaconMesh.position.set(0, roofY + 0.28, -6.6);
    trainGroup.add(beaconMesh);

    // 2 Steel Muck-Skip Cars filled with excavated rock (`z: -4.0 -> +5.2`)
    for (const cz of [-1.6, 3.0]) {
      const skipCar = new THREE.Mesh(this.unitBoxGeo, this.castIronMat);
      skipCar.scale.set(halfWidth * 1.96, roofY - 0.1, 4.2);
      skipCar.position.set(0, (roofY - 0.1) * 0.5, cz);
      trainGroup.add(skipCar);

      const deckTop = new THREE.Mesh(this.unitBoxGeo, this.precastConcreteMat);
      deckTop.scale.set(halfWidth * 2.0, 0.2, 4.3);
      deckTop.position.set(0, roofY - 0.08, cz);
      trainGroup.add(deckTop);
    }

    // Aft Sloped Flatbed Boarding Ramp Car (`z: +5.2 -> +9.2`, rises smoothly `0.0m -> +2.25m`!)
    const rampLen = 4.0;
    const rHyp = Math.hypot(rampLen, roofY);
    const rPitch = Math.atan2(roofY, rampLen);
    const tailRamp = new THREE.Mesh(this.unitBoxGeo, this.tbmYellowMat);
    tailRamp.scale.set(halfWidth * 2.0, 0.35, rHyp);
    tailRamp.position.set(0, roofY * 0.5 - 0.08, 7.2);
    tailRamp.rotation.x = rPitch;
    trainGroup.add(tailRamp);

    chunkGroup.add(trainGroup);

    data.muckTrains.push({
      trackX,
      centerZ,
      travelAmpZ,
      speedFreq: 0.38,
      phase: chunkIndex * 1.5,
      halfWidth,
      halfLength: 9.2,
      roofY,
      rampLength: rampLen,
      liveZ: centerZ,
      liveVelZ: 0,
      trainGroup,
      beaconMesh,
    });
  }

  private createWaterMainBurst(
    chunkGroup: THREE.Group,
    data: SubwayTbmChunkData,
    worldX: number,
    worldZ: number,
    baseY: number,
    radius: number,
    maxJetHeight: number,
    lateralPushX: number,
    period: number,
    phase: number
  ): void {
    // Ruptured Blue Cast-Iron Flange Collar + Flooded Puddle Ring on Invert Floor
    const collar = new THREE.Mesh(this.unitCylGeo, this.waterPipeBlueMat);
    collar.scale.set(1.15, 0.55, 1.15);
    collar.position.set(worldX, baseY + 0.25, worldZ);
    chunkGroup.add(collar);

    const puddle = new THREE.Mesh(this.unitCylGeo, this.puddleMat);
    puddle.scale.set(radius * 1.45, 0.06, radius * 1.45);
    puddle.position.set(worldX, baseY + 0.03, worldZ);
    chunkGroup.add(puddle);

    // Foaming High-Pressure Vertical/Angled Water Jet Column + Crown Spray Dome!
    const jetColumnMesh = new THREE.Mesh(this.unitCylGeo, this.waterJetMat);
    jetColumnMesh.scale.set(1.15, maxJetHeight, 1.15);
    jetColumnMesh.position.set(worldX, baseY + maxJetHeight * 0.5, worldZ);
    chunkGroup.add(jetColumnMesh);

    const crownSprayMesh = new THREE.Mesh(this.sprayDomeGeo, this.waterJetMat);
    crownSprayMesh.scale.set(2.3, 1.2, 2.3);
    crownSprayMesh.position.set(worldX, baseY + maxJetHeight, worldZ);
    chunkGroup.add(crownSprayMesh);

    data.waterBursts.push({
      worldX,
      worldZ,
      baseY,
      radius,
      maxJetHeight,
      lateralPushX,
      period,
      phase,
      liveIntensity: 1.0,
      jetColumnMesh,
      crownSprayMesh,
    });
  }

  // ============================================================================
  // LIVE 240HZ KINEMATICS, SURFACE SAMPLER, WATER-BURST JETS & TBM COLLISIONS
  // ============================================================================

  public updateSubwayChunk(data: SubwayTbmChunkData, elapsed: number, dt: number): void {
    const safeDt = Math.max(1e-4, dt);
    if (this.impactCooldown > 0) this.impactCooldown = Math.max(0, this.impactCooldown - dt);
    if (this.waterCalloutCooldown > 0) {
      this.waterCalloutCooldown = Math.max(0, this.waterCalloutCooldown - dt);
    }

    // 1. Rotate `14m` TBM Cutterheads + Pulse Rock-Spall Grinding Sparks!
    for (let i = 0; i < data.tbms.length; i++) {
      const tbm = data.tbms[i];
      tbm.liveAngle += tbm.rotSpeed * dt;
      tbm.wheelGroup.rotation.z = tbm.liveAngle;
      const pulse = 0.94 + 0.08 * Math.sin(elapsed * 28.0 + i);
      tbm.sparkRing.scale.setScalar(pulse);
    }

    // 2. Rotate `360°` Ring-Erector Arms Swinging Precast Concrete Tunnel Segments!
    for (let i = 0; i < data.erectorArms.length; i++) {
      const arm = data.erectorArms[i];
      const prevX = arm.liveSegX;
      const prevY = arm.liveSegY;

      arm.liveAngle = elapsed * arm.rotSpeed + arm.phase;
      arm.armGroup.rotation.z = arm.liveAngle;

      // Local `(0, -orbitRadius, 0)` rotated by `arm.liveAngle` around Z:
      // `worldX = pivotX + sin(angle) * orbitRadius`, `worldY = pivotY - cos(angle) * orbitRadius`
      arm.liveSegX = arm.pivotX + Math.sin(arm.liveAngle) * arm.orbitRadius;
      arm.liveSegY = arm.pivotY - Math.cos(arm.liveAngle) * arm.orbitRadius;
      arm.liveSegZ = arm.pivotZ;

      arm.liveVelX = clamp((arm.liveSegX - prevX) / safeDt, -18.0, 18.0);
      arm.liveVelY = clamp((arm.liveSegY - prevY) / safeDt, -18.0, 18.0);
    }

    // 3. Advance Narrow-Gauge Yellow Muck-Trains along Invert Rails!
    for (let i = 0; i < data.muckTrains.length; i++) {
      const mt = data.muckTrains[i];
      const prevZ = mt.liveZ;
      mt.liveZ = mt.centerZ + Math.sin(elapsed * mt.speedFreq + mt.phase) * mt.travelAmpZ;
      mt.liveVelZ = clamp((mt.liveZ - prevZ) / safeDt, -16.0, 16.0);
      mt.trainGroup.position.z = mt.liveZ;
      mt.beaconMesh.scale.setScalar(0.28 + 0.1 * Math.abs(Math.sin(elapsed * 14.0)));
    }

    // 4. Pulse High-Pressure Water-Main Burst Geysers (`active ~76% of cycle with surging whiteout crest!`)
    for (let i = 0; i < data.waterBursts.length; i++) {
      const wb = data.waterBursts[i];
      const u = ((((elapsed + wb.phase) % wb.period) + wb.period) % wb.period) / wb.period;
      // Active for `u ∈ [0.0 .. 0.78]`, brief valve dip `[0.78 .. 1.0]`
      const raw =
        u < 0.08
          ? u / 0.08
          : u < 0.72
          ? 0.88 + 0.12 * Math.sin(elapsed * 16.0 + i)
          : u < 0.82
          ? 1.0 - (u - 0.72) / 0.1
          : 0.12;

      wb.liveIntensity = clamp(raw, 0, 1);
      const h = Math.max(0.4, wb.maxJetHeight * wb.liveIntensity);
      wb.jetColumnMesh.scale.set(
        0.95 + 0.25 * wb.liveIntensity,
        h,
        0.95 + 0.25 * wb.liveIntensity
      );
      wb.jetColumnMesh.position.y = wb.baseY + h * 0.5;
      wb.crownSprayMesh.position.y = wb.baseY + h;
      wb.crownSprayMesh.scale.set(
        2.1 * wb.liveIntensity + 0.3,
        1.1 * wb.liveIntensity + 0.2,
        2.1 * wb.liveIntensity + 0.3
      );
    }
  }

  public updateAtmosphereFx(focusPos: THREE.Vector3, elapsed: number, dt: number): void {
    const posArr = this.dustPositions;
    for (let i = 0; i < this.dustCount; i++) {
      const i3 = i * 3;
      posArr[i3 + 1] += (0.55 + (i % 3) * 0.25) * dt;
      posArr[i3 + 0] += Math.sin(elapsed * 1.4 + i) * 0.8 * dt;
      if (posArr[i3 + 1] > focusPos.y + 12) posArr[i3 + 1] = focusPos.y - 3;
      if (posArr[i3 + 0] < focusPos.x - 22) posArr[i3 + 0] = focusPos.x + 22;
      if (posArr[i3 + 0] > focusPos.x + 22) posArr[i3 + 0] = focusPos.x - 22;
      if (posArr[i3 + 2] < focusPos.z - 60) posArr[i3 + 2] += 120;
      if (posArr[i3 + 2] > focusPos.z + 60) posArr[i3 + 2] -= 120;
    }
    this.dustPoints.geometry.attributes.position.needsUpdate = true;
  }

  /**
   * 240Hz Multi-Level Subway Surface Sampler:
   * - Lower Inbound/Outbound Circular Concrete Tubes (`0.0m` + smooth banked circular invert walls!)
   * - Escalator / TBM Gantry / Express Down-Ramps (`0.0m <-> +6.8m`)
   * - Stacked Upper Mezzanine & Center Outbound Tube (`+6.8m`, with open Station Atrium launch well!)
   * - Moving Narrow-Gauge Yellow Muck-Train Roof & Sloped Rear Ramp (`0.0m -> +2.25m`)
   * - Flooded Water-Main Burst Puddles (`waterDepth`)
   */
  public sampleLiveSubwaySurface(
    data: SubwayTbmChunkData,
    x: number,
    z: number,
    referenceY?: number
  ): { active: boolean; height: number; waterDepth: number } {
    if (data.chunkIndex < 0) {
      if (z >= -1.0 && z <= 48.0 && Math.abs(x - data.courseCenterX) <= 17.5) {
        return { active: true, height: METRO_LOWER_Y, waterDepth: 0 };
      }
      return { active: false, height: METRO_LOWER_Y, waterDepth: 0 };
    }

    if (z > data.zStart + 1.0 || z < data.zStart - data.chunkLength - 1.0) {
      return { active: false, height: METRO_LOWER_Y, waterDepth: 0 };
    }

    const lx = x - data.courseCenterX;
    if (Math.abs(lx) > 17.6) {
      return { active: false, height: METRO_LOWER_Y, waterDepth: 0 };
    }

    const acceptUpperTier = (candidateY: number): boolean => {
      if (candidateY <= 0.75 || referenceY === undefined) return true;
      return referenceY >= candidateY - 1.05;
    };

    let bestH = METRO_LOWER_Y;
    let waterDepth = 0;

    const relZ = data.zStart - z; // `0..44` = Station Cavern, `44..112` = Twin Circular Tubes!

    // 1. Circular Concrete Tube Banked Invert Profile (`in Twin-Tube section 44..112m`)
    if (relZ >= 44.0) {
      const tubeCenterLx = lx < 0 ? -TUBE_OFFSET_X : TUBE_OFFSET_X;
      const dTube = Math.abs(lx - tubeCenterLx);
      // Flat `7.2m` trackbed (`dTube <= 3.6m`), then smooth circular concrete wall banking up to `+2.1m`!
      if (dTube > 3.6 && dTube <= 6.8) {
        const u = (dTube - 3.6) / 3.2;
        bestH = u * u * 2.1;
      }
    }

    // 2. Service / Escalator / TBM Gantry / Express Down-Ramps (`0.0m <-> +6.8m`)
    let inRampWell = false;
    for (let r = 0; r < data.ramps.length; r++) {
      const rm = data.ramps[r];
      if (
        Math.abs(lx - rm.localX) <= rm.halfWidth &&
        z <= rm.zAft + 0.5 &&
        z >= rm.zFore - 0.5
      ) {
        const t = clamp((rm.zAft - z) / Math.max(0.1, rm.zAft - rm.zFore), 0, 1);
        const ry = lerp(rm.yAft, rm.yFore, t);
        if (t > 0.02 && t < 0.98 && Math.max(rm.yAft, rm.yFore) >= METRO_UPPER_Y - 0.2) {
          inRampWell = true;
        }
        if (acceptUpperTier(ry) && ry > bestH) {
          bestH = ry;
        }
      }
    }

    // 3. Stacked Upper Level (`+6.8m` Station Mezzanine Concourse + Center Stacked Outbound Tube!)
    if (!inRampWell && relZ >= 1.0 && relZ <= 44.0) {
      // Station Mezzanine Side Decks (`|lx| ∈ [4.2 .. 15.4]`) OR Fore Crossover Bridge (`relZ ∈ [31.0 .. 44.0] && |lx| <= 7.0`)
      const onSideMez = Math.abs(lx) >= 4.2 && Math.abs(lx) <= 15.4;
      const onForeBridge = relZ >= 31.0 && Math.abs(lx) <= 7.0;
      if ((onSideMez || onForeBridge) && acceptUpperTier(METRO_UPPER_Y)) {
        bestH = Math.max(bestH, METRO_UPPER_Y);
      }
    } else if (!inRampWell && relZ > 44.0 && relZ <= 96.0) {
      // Stacked Center Outbound Subway Tube (`|lx| <= 6.2m`, plus TBM Gantry Crossover Deck `|lx| <= 8.8m` at `relZ 68..78`)
      const onCenterTube =
        Math.abs(lx) <= 6.2 || (relZ >= 68.0 && relZ <= 78.0 && Math.abs(lx) <= 8.8);
      if (onCenterTube && acceptUpperTier(METRO_UPPER_Y)) {
        bestH = Math.max(bestH, METRO_UPPER_Y);
      }
    }

    // 4. Moving Narrow-Gauge Yellow Muck-Train Roof & Aft Sloped Boarding Ramp (`0.0m -> +2.25m`)!
    for (let i = 0; i < data.muckTrains.length; i++) {
      const mt = data.muckTrains[i];
      if (Math.abs(x - mt.trackX) <= mt.halfWidth && Math.abs(z - mt.liveZ) <= mt.halfLength) {
        const dzFromCenter = z - mt.liveZ; // `-9.2` = loco front, `+5.2 .. +9.2` = aft boarding ramp!
        let trainY = mt.roofY;
        if (dzFromCenter > mt.halfLength - mt.rampLength) {
          const rampT = clamp((mt.halfLength - dzFromCenter) / mt.rampLength, 0, 1);
          trainY = rampT * mt.roofY;
        }
        if ((referenceY === undefined || referenceY >= trainY - 1.1) && trainY > bestH) {
          bestH = trainY;
        }
      }
    }

    // 5. Flooded Invert Puddles around Ruptured Water Mains (`on 0.0m lower level`)
    if (bestH < 1.2) {
      for (let i = 0; i < data.waterBursts.length; i++) {
        const wb = data.waterBursts[i];
        const distSq = (x - wb.worldX) * (x - wb.worldX) + (z - wb.worldZ) * (z - wb.worldZ);
        const rPud = wb.radius * 1.45;
        if (distSq < rPud * rPud) {
          waterDepth = Math.max(waterDepth, 0.16 * (1.0 - distSq / (rPud * rPud)));
        }
      }
    }

    return { active: true, height: bestH, waterDepth };
  }

  public sampleSurfaceVelocityInChunk(
    data: SubwayTbmChunkData,
    x: number,
    z: number,
    outVel: THREE.Vector3
  ): boolean {
    for (let i = 0; i < data.muckTrains.length; i++) {
      const mt = data.muckTrains[i];
      if (
        Math.abs(x - mt.trackX) <= mt.halfWidth + 0.25 &&
        Math.abs(z - mt.liveZ) <= mt.halfLength + 0.25
      ) {
        outVel.set(0, 0, mt.liveVelZ);
        return true;
      }
    }
    return false;
  }

  /**
   * 240Hz High-Pressure Water-Main Burst Force:
   * Rockets vehicles upward (`+31,500 N` vertical lift -> launches cars up through the Station Atrium
   * onto the `+6.8m` Upper Mezzanine!) or blasts laterally across Twin Metro Tubes!
   */
  public sampleWaterMainForceInChunk(
    data: SubwayTbmChunkData,
    pos: THREE.Vector3,
    outForce: THREE.Vector3
  ): boolean {
    for (let i = 0; i < data.waterBursts.length; i++) {
      const wb = data.waterBursts[i];
      if (wb.liveIntensity <= 0.22) continue;
      if (pos.y < wb.baseY - 0.5 || pos.y > wb.baseY + wb.maxJetHeight * wb.liveIntensity + 1.0) {
        continue;
      }

      const dx = pos.x - wb.worldX;
      const dz = pos.z - wb.worldZ;
      const dist = Math.hypot(dx, dz);
      if (dist < wb.radius) {
        const radialFalloff = 1.0 - (dist / wb.radius) * 0.38;
        const baseLift = wb.maxJetHeight > 9.0 ? 54000 : 32000;
        const upForce = baseLift * wb.liveIntensity * radialFalloff;
        // Slight forward `-Z` carry (`-6400 N`) pitches lifted cars cleanly onto the Fore Mezzanine Bridge (`+6.8m`)!
        outForce.set(wb.lateralPushX * wb.liveIntensity, upForce, -6400 * wb.liveIntensity);

        if (this.waterCalloutCooldown <= 0 && this.onWaterMainBurstHit) {
          this.waterCalloutCooldown = 1.25;
          this.onWaterMainBurstHit(pos);
        }
        return true;
      }
    }
    return false;
  }

  /**
   * 240Hz Collisions:
   * 1. Outer Station/Tunnel Walls & Central Dividing Pillar Walls (with open Cross-Passages!)
   * 2. Spinning `14m` TBM Cutterhead Face & Shield Body (`tangential ω × r disc-cutter deflection!`)
   * 3. `360°` Rotating Ring-Erector Arms & Swinging Precast Concrete Tunnel Segments
   * 4. Moving Narrow-Gauge Yellow Muck-Train Locomotive & Side Frames (`when below roof height`)
   */
  public resolveCollisionsInChunk(
    data: SubwayTbmChunkData,
    pos: THREE.Vector3,
    vel: THREE.Vector3,
    angVel: THREE.Vector3,
    passiveProtection: boolean,
    onChassisImpact: ((impactSpeed: number) => void) | null
  ): void {
    if (data.chunkIndex < 0) return;
    if (pos.z > data.zStart + 2.0 || pos.z < data.zStart - data.chunkLength - 2.0) return;

    const carR = 1.12;
    const lx = pos.x - data.courseCenterX;

    // 1A. Outer Subway Cavern / Twin-Tube Walls (`|lx| <= 16.0m` on lower, `|lx| <= 6.1m` inside upper center tube!)
    const relZ = data.zStart - pos.z;
    const inUpperTube = pos.y > METRO_UPPER_Y - 0.5 && relZ > 44.0 && relZ < 96.0;
    const maxAbsLx = inUpperTube ? 6.0 - carR * 0.6 : 16.2 - carR;
    if (Math.abs(lx) > maxAbsLx) {
      const s = Math.sign(lx) || 1;
      pos.x = data.courseCenterX + s * maxAbsLx;
      if (vel.x * s > 0) {
        if (Math.abs(vel.x) > 4.5 && onChassisImpact) onChassisImpact(Math.abs(vel.x));
        vel.x *= -0.35;
      }
    }

    // 1B. Central Dividing Pillar Wall Segments (`leaves Cross-Passage Portals 100% open!`)
    for (let i = 0; i < data.pillarWalls.length; i++) {
      const pw = data.pillarWalls[i];
      if (pos.y < pw.minY || pos.y > pw.maxY) continue;
      if (pos.z > pw.zMax + carR || pos.z < pw.zMin - carR) continue;

      const dx = pos.x - pw.centerX;
      const rx = pw.halfWidth + carR;
      if (Math.abs(dx) < rx) {
        // Resolve along minimum penetration axis (X side vs Z portal nose!)
        const penX = rx - Math.abs(dx);
        const penZAft = pw.zMax + carR - pos.z;
        const penZFore = pos.z - (pw.zMin - carR);
        const penZ = Math.min(penZAft, penZFore);

        if (penX <= penZ) {
          const sx = Math.sign(dx) || 1;
          pos.x = pw.centerX + sx * rx;
          if (vel.x * sx < 0) vel.x *= -0.35;
        } else {
          if (penZAft < penZFore) {
            pos.z = pw.zMax + carR;
            if (vel.z < 0) vel.z *= -0.35;
          } else {
            pos.z = pw.zMin - carR;
            if (vel.z > 0) vel.z *= -0.35;
          }
        }
        if (onChassisImpact) onChassisImpact(5.0);
      }
    }

    if (passiveProtection) return;

    // 2. Rotating `14m` Tunnel Boring Machine (TBM) Cutterhead Face & Shield!
    for (let i = 0; i < data.tbms.length; i++) {
      const tbm = data.tbms[i];
      // Check radial distance in `(X, Y)` around `(tbm.worldX, tbm.axisY)`
      const dx = pos.x - tbm.worldX;
      const dy = pos.y - tbm.axisY;
      const radialDist = Math.hypot(dx, dy);
      if (radialDist > tbm.radius + carR) continue;

      // Cutterhead Front Face (`z ∈ [tbm.worldZ - 1.5 .. tbm.worldZ + 1.6 + carR]`)
      // + Cylindrical Shield (`z ∈ [tbm.worldZ - 1.5 .. tbm.worldZ + 13.5]`)
      const zFront = tbm.worldZ + 0.95 + carR;
      const zBack = tbm.worldZ - 13.2 - carR;
      if (pos.z <= zFront && pos.z >= zBack) {
        // Hit spinning cutterhead face from front (`+Z` approaching `-Z`? Wait: player drives `-Z`,
        // TBM is at `tbm.worldZ` facing `+Z` toward approaching player, shield extends `+Z` or `-Z`?
        // Note: `shieldBody.position.z = +7.2`, wait — player drives from `zStart` toward `zStart - 112` (`-Z`)!
        // So player approaches from `+Z` (`pos.z > tbm.worldZ`)!)
        if (pos.z >= tbm.worldZ - 1.0) {
          pos.z = Math.max(pos.z, zFront);
          const hitSpeed = Math.max(6.0, -vel.z);
          vel.z = Math.max(vel.z, 7.5 + hitSpeed * 0.45);
          // Tangential cutterhead rotation throw (`ω × r`)!
          const tangSign = Math.sign(tbm.rotSpeed) || 1;
          vel.x += tangSign * 6.8;
          vel.y = Math.max(vel.y, 2.6);
          angVel.y += tangSign * 2.2;

          if (this.impactCooldown <= 0) {
            this.impactCooldown = 0.45;
            if (onChassisImpact) onChassisImpact(hitSpeed + 5.0);
            if (this.onTbmCutterImpact) this.onTbmCutterImpact(pos, hitSpeed);
          }
        } else {
          // Side radial push off cylindrical shield
          const invR = radialDist > 1e-3 ? 1.0 / radialDist : 1.0;
          const push = tbm.radius + carR - radialDist;
          pos.x += dx * invR * push;
          vel.x += dx * invR * 4.5;
        }
      }
    }

    // 3. `360°` Rotating Ring-Erector Arms Swinging Precast Concrete Segments!
    for (let i = 0; i < data.erectorArms.length; i++) {
      const arm = data.erectorArms[i];
      if (Math.abs(pos.z - arm.liveSegZ) > arm.segHalfL + carR) continue;
      if (Math.abs(pos.y - arm.liveSegY) > arm.segHalfH + 0.95) continue;
      if (Math.abs(pos.x - arm.liveSegX) > arm.segHalfW + carR) continue;

      const dx = pos.x - arm.liveSegX;
      const dz = pos.z - arm.liveSegZ;
      const penX = arm.segHalfW + carR - Math.abs(dx);
      const penZ = arm.segHalfL + carR - Math.abs(dz);

      if (penX < penZ) {
        const sx = Math.sign(dx) || Math.sign(arm.liveVelX) || 1;
        pos.x += sx * penX;
      } else {
        const sz = Math.sign(dz) || 1;
        pos.z += sz * penZ;
      }

      vel.x = arm.liveVelX * 1.15 + Math.sign(dx || 1) * 4.8;
      vel.z += Math.sign(dz || 1) * 5.2;
      angVel.y += clamp(arm.liveVelX * 0.16, -2.0, 2.0);

      if (this.impactCooldown <= 0) {
        this.impactCooldown = 0.45;
        const relSpd = Math.hypot(vel.x - arm.liveVelX, vel.z) + 4.0;
        if (onChassisImpact) onChassisImpact(relSpd);
        if (this.onSegmentErectorImpact) this.onSegmentErectorImpact(pos, relSpd);
      }
    }

    // 4. Moving Narrow-Gauge Yellow Muck-Train OBB (`when car is below roof height & not on aft boarding ramp!`)
    for (let i = 0; i < data.muckTrains.length; i++) {
      const mt = data.muckTrains[i];
      if (pos.y > mt.roofY + 0.25 || pos.y < -0.5) continue;
      // Exclude the sloped aft boarding ramp (`z > mt.liveZ + mt.halfLength - mt.rampLength - 0.5`) so cars can drive up onto the train!
      const solidMaxZ = mt.liveZ + mt.halfLength - mt.rampLength - 0.3;
      const solidMinZ = mt.liveZ - mt.halfLength - carR;
      if (pos.z > solidMaxZ || pos.z < solidMinZ) continue;

      const dx = pos.x - mt.trackX;
      const rx = mt.halfWidth + carR * 0.9;
      if (Math.abs(dx) < rx) {
        const sx = Math.sign(dx) || -1;
        pos.x = mt.trackX + sx * rx;
        if (vel.x * sx < 0) vel.x = -vel.x * 0.4 + sx * 4.0;
        vel.z = lerp(vel.z, mt.liveVelZ, 0.35);
        if (this.impactCooldown <= 0) {
          this.impactCooldown = 0.4;
          if (onChassisImpact) onChassisImpact(6.5);
        }
      }
    }
  }
}
