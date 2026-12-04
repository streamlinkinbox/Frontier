import * as THREE from 'three';

export type CranePropId =
  | 'MAGNETIC_GANTRY_CRANE'
  | 'KODEX_BEACON_TOWER_CRANE'
  | 'T9_HYDRAULIC_PISTON_GANTRY'
  | 'MARS_500TR_PEDESTAL_CRANE'
  | 'ALPHA_B1_SPIDER_RESCUE_CRANE';

export interface CranePropSpec {
  id: CranePropId;
  index: number; // 1..5
  code: string;
  name: string;
  category: string;
  summary: string;
  defaultCamDist: number;
  defaultCamPitch: number;
  defaultCamYaw: number;
  targetOffsetY: number;
  floorY: number;
  showCeilingBeam: boolean;
}

export interface BuiltCraneProp {
  id: CranePropId;
  spec: CranePropSpec;
  root: THREE.Group;
  /** Live kinematic callback: deploy in [0..1], time in seconds */
  updateKinematics: (deploy: number, timeSec: number) => void;
}

export const CRANE_PROP_CATALOG: CranePropSpec[] = [
  {
    id: 'MAGNETIC_GANTRY_CRANE',
    index: 1,
    code: 'MAG-01',
    name: 'Overhead Dual-Rail Magnetic Freight Crane',
    category: 'Twin-Bogie Monorail & Telescoping Mag-Spreader',
    summary:
      'Louvered matte-charcoal twin overhead box rails with silver trim, 4 perforated bogie cheeks, dual grooved hoist drums, 8 steel cables, hazard belly pod, and telescoping arms with 4 yellow-rimmed flux-lit magnetic discs.',
    defaultCamDist: 3.35,
    defaultCamPitch: -0.14,
    defaultCamYaw: -0.62,
    targetOffsetY: 0.12,
    floorY: -1.65,
    showCeilingBeam: false,
  },
  {
    id: 'KODEX_BEACON_TOWER_CRANE',
    index: 2,
    code: 'KODEX K4',
    name: 'Kodex K4 Telescoping Beacon Tower Crane',
    category: '360° Slewing Lattice-Jib & Modular Counterweight Mast',
    summary:
      'X-braced orange pedestal mast with KODEX / K04 stencils, 360° geared slewing ring, vertical rack-guided saddle, twin-rail telescoping lattice jib, K4 masthead stabilizer fins, dual K-500 counterweights, and snatch-block spreader.',
    defaultCamDist: 4.35,
    defaultCamPitch: 0.08,
    defaultCamYaw: 0.52,
    targetOffsetY: 0.35,
    floorY: -1.85,
    showCeilingBeam: false,
  },
  {
    id: 'T9_HYDRAULIC_PISTON_GANTRY',
    index: 3,
    code: '02 T9-HVY',
    name: '02 T9-Heavy Hydraulic Piston Cargo Gantry',
    category: 'Overhead Hangar Girder & Triple-Ram Container Clamp',
    summary:
      'Ceiling I-beam straddled by a CAT-yellow 02 armored bridge carriage with amber clearance lights, 4 hazard outriggers, 3 square telescoping hydraulic rams, 4 angled damper struts, and a DANGER container grapple with lit claws.',
    defaultCamDist: 3.55,
    defaultCamPitch: -0.24,
    defaultCamYaw: 0.58,
    targetOffsetY: 0.18,
    floorY: -1.75,
    showCeilingBeam: false,
  },
  {
    id: 'MARS_500TR_PEDESTAL_CRANE',
    index: 4,
    code: '500TR',
    name: 'Mars 500TR Slewing Pedestal Telescoping Crane',
    category: 'Rotary Catwalk Turntable & 3-Stage Hydraulic Boom',
    summary:
      'Rotary dark-iron pedestal with wrap-around tubular catwalk guardrails, crimson-and-white 500TR hazard ballast block, dual grooved wire winches, instrument cabinet, heavy luffing ram, 3-stage boom, and caged twin-sheave hook.',
    defaultCamDist: 3.75,
    defaultCamPitch: 0.16,
    defaultCamYaw: 0.64,
    targetOffsetY: 0.15,
    floorY: -1.35,
    showCeilingBeam: false,
  },
  {
    id: 'ALPHA_B1_SPIDER_RESCUE_CRANE',
    index: 5,
    code: 'ALPHA B1',
    name: 'Alpha B1 / 700TR Tracked Spider Rescue Crane',
    category: 'Crawler Undercarriage, 4-Leg Adsorption Outriggers & Bio-Pod',
    summary:
      'Twin crawler tracks, lime-framed operator cab, 4 double-wishbone outrigger legs with green coil-sprung adsorption foot jacks, DB-560 auto-balance counterweight, B1 twin-roller rescue boom, and glowing UNSTABLE COMPOUND pod.',
    defaultCamDist: 4.15,
    defaultCamPitch: 0.26,
    defaultCamYaw: -0.58,
    targetOffsetY: -0.15,
    floorY: -1.32,
    showCeilingBeam: false,
  },
];

export class IndustrialCranesLibrary {
  // Procedural Industrial Stencil & Hazard Maps
  private readonly yellowBlackHazardMap: THREE.CanvasTexture;
  private readonly orangeYellowHazardMap: THREE.CanvasTexture;
  private readonly redWhiteBallastMap: THREE.CanvasTexture;
  private readonly kodexMastMap: THREE.CanvasTexture;
  private readonly kodexFinK4Map: THREE.CanvasTexture;
  private readonly k500WeightMap: THREE.CanvasTexture;
  private readonly t9Cheek02Map: THREE.CanvasTexture;
  private readonly dangerBeamMap: THREE.CanvasTexture;
  private readonly marsBoom500Map: THREE.CanvasTexture;
  private readonly alphaB1HeadMap: THREE.CanvasTexture;
  private readonly treadGrouserMap: THREE.CanvasTexture;
  private readonly cableDrumGrooveMap: THREE.CanvasTexture;

  // Shared PBR Materials
  public readonly stealthCharcoalMat: THREE.MeshStandardMaterial;
  public readonly gunmetalFrameMat: THREE.MeshStandardMaterial;
  public readonly darkIronMat: THREE.MeshStandardMaterial;
  public readonly brushedArmorSilverMat: THREE.MeshStandardMaterial;
  public readonly chromePistonMat: THREE.MeshStandardMaterial;
  public readonly safetyYellowMat: THREE.MeshStandardMaterial;
  public readonly catYellowArmorMat: THREE.MeshStandardMaterial;
  public readonly kodexOrangeMat: THREE.MeshStandardMaterial;
  public readonly kodexBlueMat: THREE.MeshStandardMaterial;
  public readonly crimsonRedMat: THREE.MeshStandardMaterial;
  public readonly marsCreamWhiteMat: THREE.MeshStandardMaterial;
  public readonly limeRescueGreenMat: THREE.MeshStandardMaterial;
  public readonly weatheredHookGoldMat: THREE.MeshStandardMaterial;
  public readonly steelWireMat: THREE.MeshStandardMaterial;
  public readonly cabGlassMat: THREE.MeshPhysicalMaterial;

  // Emissive Materials
  public readonly redBeaconEmitMat: THREE.MeshStandardMaterial;
  public readonly whiteMagFluxEmitMat: THREE.MeshStandardMaterial;
  public readonly amberWorkLightEmitMat: THREE.MeshStandardMaterial;
  public readonly limeBioCoreEmitMat: THREE.MeshStandardMaterial;

  constructor() {
    this.yellowBlackHazardMap = this.makeHazardStripeTexture('#eab328', '#17191d');
    this.orangeYellowHazardMap = this.makeHazardStripeTexture('#e3641b', '#eab832');
    this.redWhiteBallastMap = this.makeRedBallast500Texture();
    this.kodexMastMap = this.makeKodexMastTexture();
    this.kodexFinK4Map = this.makeKodexFinK4Texture();
    this.k500WeightMap = this.makeK500WeightTexture();
    this.t9Cheek02Map = this.makeT9Cheek02Texture();
    this.dangerBeamMap = this.makeDangerBeamTexture();
    this.marsBoom500Map = this.makeMarsBoom500Texture();
    this.alphaB1HeadMap = this.makeAlphaB1HeadTexture();
    this.treadGrouserMap = this.makeCrawlerTreadTexture();
    this.cableDrumGrooveMap = this.makeWinchDrumTexture();

    this.stealthCharcoalMat = new THREE.MeshStandardMaterial({
      color: 0x1f2228,
      roughness: 0.44,
      metalness: 0.62,
    });
    this.gunmetalFrameMat = new THREE.MeshStandardMaterial({
      color: 0x3b4049,
      roughness: 0.39,
      metalness: 0.72,
    });
    this.darkIronMat = new THREE.MeshStandardMaterial({
      color: 0x262930,
      roughness: 0.52,
      metalness: 0.68,
    });
    this.brushedArmorSilverMat = new THREE.MeshStandardMaterial({
      color: 0xc2c8d2,
      roughness: 0.29,
      metalness: 0.84,
    });
    this.chromePistonMat = new THREE.MeshStandardMaterial({
      color: 0xf0f4fa,
      roughness: 0.11,
      metalness: 0.97,
    });
    this.safetyYellowMat = new THREE.MeshStandardMaterial({
      color: 0xebb424,
      roughness: 0.36,
      metalness: 0.28,
    });
    this.catYellowArmorMat = new THREE.MeshStandardMaterial({
      color: 0xdfa92c,
      roughness: 0.38,
      metalness: 0.32,
    });
    this.kodexOrangeMat = new THREE.MeshStandardMaterial({
      color: 0xd47127,
      roughness: 0.42,
      metalness: 0.26,
    });
    this.kodexBlueMat = new THREE.MeshStandardMaterial({
      color: 0x2968c8,
      roughness: 0.36,
      metalness: 0.42,
    });
    this.crimsonRedMat = new THREE.MeshStandardMaterial({
      color: 0xc93028,
      roughness: 0.38,
      metalness: 0.32,
    });
    this.marsCreamWhiteMat = new THREE.MeshStandardMaterial({
      color: 0xe2dfd7,
      roughness: 0.43,
      metalness: 0.2,
    });
    this.limeRescueGreenMat = new THREE.MeshStandardMaterial({
      color: 0x92cf29,
      roughness: 0.34,
      metalness: 0.24,
    });
    this.weatheredHookGoldMat = new THREE.MeshStandardMaterial({
      color: 0xc49735,
      roughness: 0.52,
      metalness: 0.46,
    });
    this.steelWireMat = new THREE.MeshStandardMaterial({
      color: 0x9aa2ae,
      roughness: 0.32,
      metalness: 0.88,
    });
    this.cabGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0x202a34,
      roughness: 0.1,
      metalness: 0.1,
      transmission: 0.58,
      transparent: true,
      opacity: 0.78,
      ior: 1.5,
    });

    this.redBeaconEmitMat = new THREE.MeshStandardMaterial({
      color: 0xff3b30,
      emissive: new THREE.Color(0xff2a1f),
      emissiveIntensity: 3.4,
      roughness: 0.2,
    });
    this.whiteMagFluxEmitMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: new THREE.Color(0xeef6ff),
      emissiveIntensity: 3.6,
      roughness: 0.15,
    });
    this.amberWorkLightEmitMat = new THREE.MeshStandardMaterial({
      color: 0xffe49e,
      emissive: new THREE.Color(0xffb428),
      emissiveIntensity: 3.5,
      roughness: 0.18,
    });
    this.limeBioCoreEmitMat = new THREE.MeshStandardMaterial({
      color: 0xd9ff82,
      emissive: new THREE.Color(0x98f52c),
      emissiveIntensity: 2.9,
      roughness: 0.2,
    });
  }

  public getSpec(id: CranePropId): CranePropSpec {
    return CRANE_PROP_CATALOG.find((c) => c.id === id) || CRANE_PROP_CATALOG[0];
  }

  public createCrane(id: CranePropId): BuiltCraneProp {
    const spec = this.getSpec(id);
    const root = new THREE.Group();
    root.name = `CraneProp_${id}`;

    let updateKinematics: (deploy: number, timeSec: number) => void = () => {};

    switch (id) {
      case 'MAGNETIC_GANTRY_CRANE':
        updateKinematics = this.buildMagneticGantryCrane(root);
        break;
      case 'KODEX_BEACON_TOWER_CRANE':
        updateKinematics = this.buildKodexBeaconTowerCrane(root);
        break;
      case 'T9_HYDRAULIC_PISTON_GANTRY':
        updateKinematics = this.buildT9HydraulicPistonGantry(root);
        break;
      case 'MARS_500TR_PEDESTAL_CRANE':
        updateKinematics = this.buildMars500TrPedestalCrane(root);
        break;
      case 'ALPHA_B1_SPIDER_RESCUE_CRANE':
        updateKinematics = this.buildAlphaB1SpiderRescueCrane(root);
        break;
    }

    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });

    updateKinematics(0.65, 0);
    return { id, spec, root, updateKinematics };
  }

  // ===========================================================================
  // #01 — MAGNETIC CRANE (LawBreakers-style Dual-Rail Overhead Mag-Grapple)
  // ===========================================================================
  private buildMagneticGantryCrane(root: THREE.Group): (deploy: number, t: number) => void {
    const railLen = 2.68;
    const girderY = 0.88;

    const hazardMat = new THREE.MeshStandardMaterial({
      map: this.yellowBlackHazardMap,
      roughness: 0.44,
      metalness: 0.3,
    });
    const drumMat = new THREE.MeshStandardMaterial({
      color: 0x454b55,
      map: this.cableDrumGrooveMap,
      roughness: 0.36,
      metalness: 0.82,
    });

    // 1. OVERHEAD INVERTED-U MONORAIL BOX GIRDER (RAIL 1 + RAIL 2)
    const girderGroup = new THREE.Group();
    girderGroup.position.y = girderY;

    // Top horizontal bridge deck
    const topDeck = new THREE.Mesh(
      new THREE.BoxGeometry(railLen, 0.12, 0.92),
      this.stealthCharcoalMat
    );
    topDeck.position.y = 0.22;
    girderGroup.add(topDeck);

    // Left & Right chamfered side rail girders + louver vents + brushed silver armor stripe
    for (const zSign of [-1, 1]) {
      const sideWall = new THREE.Mesh(
        new THREE.BoxGeometry(railLen, 0.44, 0.16),
        this.stealthCharcoalMat
      );
      sideWall.position.set(0, 0.04, zSign * 0.39);
      girderGroup.add(sideWall);

      // Lower inward trolley lip rail
      const bottomLip = new THREE.Mesh(
        new THREE.BoxGeometry(railLen, 0.06, 0.22),
        this.darkIronMat
      );
      bottomLip.position.set(0, -0.18, zSign * 0.35);
      girderGroup.add(bottomLip);

      // Two segmented brushed-silver horizontal side trim bars (signature detail!)
      for (const xSeg of [-railLen * 0.25, railLen * 0.25]) {
        const silverBar = new THREE.Mesh(
          new THREE.BoxGeometry(railLen * 0.44, 0.068, 0.018),
          this.brushedArmorSilverMat
        );
        silverBar.position.set(xSeg, 0.04, zSign * 0.474);
        girderGroup.add(silverBar);

        // End latch medallions on silver bars
        for (const eSign of [-1, 1]) {
          const latch = new THREE.Mesh(
            new THREE.BoxGeometry(0.036, 0.052, 0.026),
            this.gunmetalFrameMat
          );
          latch.position.set(xSeg + eSign * (railLen * 0.21), 0.04, zSign * 0.476);
          girderGroup.add(latch);
        }
      }

      // Paired vertical cooling louver slits along upper chamfer
      for (const xLouver of [-1.02, -0.44, 0.44, 1.02]) {
        for (const sub of [-0.024, 0.024]) {
          const slit = new THREE.Mesh(
            new THREE.BoxGeometry(0.016, 0.075, 0.022),
            new THREE.MeshBasicMaterial({ color: 0x090a0d })
          );
          slit.position.set(xLouver + sub, 0.175, zSign * 0.468);
          girderGroup.add(slit);
        }
      }

      // End bulkhead silver I-clamp latches
      for (const xEnd of [-railLen * 0.5, railLen * 0.5]) {
        const endClamp = new THREE.Mesh(
          new THREE.BoxGeometry(0.025, 0.11, 0.08),
          this.brushedArmorSilverMat
        );
        endClamp.position.set(xEnd, -0.11, zSign * 0.41);
        girderGroup.add(endClamp);
      }
    }

    // Recessed end bulkhead box modules inside the inverted-U tunnel
    for (const xEnd of [-railLen * 0.5 + 0.06, railLen * 0.5 - 0.06]) {
      const bulk = new THREE.Mesh(
        new THREE.BoxGeometry(0.11, 0.26, 0.56),
        this.gunmetalFrameMat
      );
      bulk.position.set(xEnd, 0.08, 0);
      girderGroup.add(bulk);
    }

    root.add(girderGroup);

    // 2. UNDERSLUNG TWIN-BOGIE WINCH TROLLEY
    const trolleyGroup = new THREE.Group();
    trolleyGroup.position.set(0, girderY - 0.32, 0);

    const trolleyCore = new THREE.Mesh(
      new THREE.BoxGeometry(1.16, 0.26, 0.68),
      this.darkIronMat
    );
    trolleyCore.position.y = 0.04;
    trolleyGroup.add(trolleyCore);

    // 4 Silver-Grey Armored Cheek Bogies with 6-dot vent clusters + yellow hazard bumper pads
    for (const xBogie of [-0.34, 0.34]) {
      // Grooved cylindrical cable-hoist drum slung across Z between bogie pairs
      const drum = new THREE.Mesh(
        new THREE.CylinderGeometry(0.082, 0.082, 0.58, 28),
        drumMat
      );
      drum.rotation.x = Math.PI * 0.5;
      drum.position.set(xBogie, -0.11, 0);
      trolleyGroup.add(drum);

      for (const zSign of [-1, 1]) {
        const cheek = new THREE.Group();
        cheek.position.set(xBogie, -0.02, zSign * 0.41);

        const armorPlate = new THREE.Mesh(
          new THREE.BoxGeometry(0.28, 0.32, 0.085),
          this.brushedArmorSilverMat
        );
        cheek.add(armorPlate);

        // 6 circular vent holes in 2 rows (3 + 3) on upper silver shoulder
        for (let r = 0; r < 2; r++) {
          for (let c = -1; c <= 1; c++) {
            const hole = new THREE.Mesh(
              new THREE.CylinderGeometry(0.011, 0.011, 0.09, 10),
              new THREE.MeshBasicMaterial({ color: 0x0d0f13 })
            );
            hole.rotation.x = Math.PI * 0.5;
            hole.position.set(c * 0.036, 0.1 + r * 0.03, 0);
            cheek.add(hole);
          }
        }

        // Angled lower cheek skirt with yellow/black hazard bumper strip
        const lowerPad = new THREE.Mesh(
          new THREE.BoxGeometry(0.24, 0.085, 0.095),
          this.gunmetalFrameMat
        );
        lowerPad.position.set(0, -0.16, -zSign * 0.04);
        lowerPad.rotation.x = zSign * 0.42;
        cheek.add(lowerPad);

        const hazStrip = new THREE.Mesh(
          new THREE.BoxGeometry(0.19, 0.042, 0.102),
          hazardMat
        );
        hazStrip.position.copy(lowerPad.position);
        hazStrip.rotation.copy(lowerPad.rotation);
        cheek.add(hazStrip);

        trolleyGroup.add(cheek);
      }
    }

    // Glowing red status LED beacons recessed in trolley ends & sides
    for (const [rx, ry, rz] of [
      [-0.59, 0.03, -0.18],
      [-0.59, 0.03, 0.18],
      [0.59, 0.03, -0.18],
      [0.59, 0.03, 0.18],
      [0.0, 0.07, 0.345],
      [0.0, 0.07, -0.345],
    ]) {
      const led = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.022, 0.03), this.redBeaconEmitMat);
      led.position.set(rx, ry, rz);
      trolleyGroup.add(led);
    }

    // Longitudinal ribbed hydraulic drive bellows underneath trolley between winch bogies
    for (const zBel of [-0.19, 0.19]) {
      const bellows = new THREE.Mesh(
        new THREE.CylinderGeometry(0.052, 0.052, 0.54, 18),
        drumMat
      );
      bellows.rotation.z = Math.PI * 0.5;
      bellows.position.set(0, -0.11, zBel);
      trolleyGroup.add(bellows);
    }

    root.add(trolleyGroup);

    // 3. SUSPENDED 8-CABLE TELESCOPING MAGNETIC SPREADER
    const spreaderGroup = new THREE.Group();
    trolleyGroup.add(spreaderGroup);

    // Central armored belly pod + hazard side skirts + twin upper tubular tie-bars
    const bellyPod = new THREE.Mesh(
      new THREE.BoxGeometry(0.92, 0.17, 0.26),
      this.stealthCharcoalMat
    );
    bellyPod.position.y = -0.06;
    spreaderGroup.add(bellyPod);

    for (const zSign of [-1, 1]) {
      const sideHazard = new THREE.Mesh(
        new THREE.PlaneGeometry(0.68, 0.058),
        hazardMat
      );
      sideHazard.position.set(0, -0.01, zSign * 0.132);
      if (zSign < 0) sideHazard.rotation.y = Math.PI;
      spreaderGroup.add(sideHazard);

      const tieBar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.016, 0.016, 0.86, 16),
        this.gunmetalFrameMat
      );
      tieBar.rotation.z = Math.PI * 0.5;
      tieBar.position.set(0, 0.085, zSign * 0.088);
      spreaderGroup.add(tieBar);
    }

    // Left & Right Silver Clevis Suspension Towers (each taking 4 vertical cables + top sheave ears)
    const cableMeshes: THREE.Mesh[] = [];
    for (const xTower of [-0.36, 0.36]) {
      for (const zTower of [-0.095, 0.095]) {
        const clevis = new THREE.Mesh(
          new THREE.BoxGeometry(0.16, 0.16, 0.022),
          this.brushedArmorSilverMat
        );
        clevis.position.set(xTower, 0.11, zTower);
        spreaderGroup.add(clevis);

        // Twin circular dogbone weight-relief bores + top cable sheaves
        for (const xSub of [-0.048, 0.048]) {
          const sheave = new THREE.Mesh(
            new THREE.CylinderGeometry(0.024, 0.024, 0.026, 14),
            this.stealthCharcoalMat
          );
          sheave.rotation.x = Math.PI * 0.5;
          sheave.position.set(xTower + xSub, 0.19, zTower);
          spreaderGroup.add(sheave);

          const bore = new THREE.Mesh(
            new THREE.CylinderGeometry(0.014, 0.014, 0.026, 12),
            this.stealthCharcoalMat
          );
          bore.rotation.x = Math.PI * 0.5;
          bore.position.set(xTower + xSub * 0.45, 0.11, zTower);
          spreaderGroup.add(bore);

          const cable = new THREE.Mesh(
            new THREE.CylinderGeometry(0.0045, 0.0045, 1.0, 8),
            this.steelWireMat
          );
          cable.position.set(xTower + xSub, 0.65, zTower);
          spreaderGroup.add(cable);
          cableMeshes.push(cable);
        }
      }
    }

    // Telescoping Left & Right Slide-Beams + Cross-Heads + 4 Circular Yellow-Rimmed Magnetic Discs!
    const slideArms: Array<{ group: THREE.Group; sign: number }> = [];
    for (const xSign of [-1, 1]) {
      const armGroup = new THREE.Group();

      // Rectangular telescoping inner slide beam
      const slideBeam = new THREE.Mesh(
        new THREE.BoxGeometry(0.58, 0.072, 0.115),
        this.stealthCharcoalMat
      );
      slideBeam.position.set(xSign * 0.24, -0.02, 0);
      armGroup.add(slideBeam);

      // Transverse crosshead T-bar with hazard plate & triple vent ports
      const crossHead = new THREE.Mesh(
        new THREE.BoxGeometry(0.13, 0.088, 0.66),
        this.brushedArmorSilverMat
      );
      crossHead.position.set(xSign * 0.52, -0.02, 0);
      armGroup.add(crossHead);

      const endHazard = new THREE.Mesh(
        new THREE.PlaneGeometry(0.095, 0.048),
        hazardMat
      );
      endHazard.rotation.y = xSign > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      endHazard.position.set(xSign * 0.586, 0.01, 0);
      armGroup.add(endHazard);

      // 2 Articulated Circular Electromagnetic Clamp Discs (Front & Back of crosshead)
      for (const zSign of [-1, 1]) {
        const magUnit = new THREE.Group();
        magUnit.position.set(xSign * 0.52, -0.04, zSign * 0.37);
        // Canted outward/downward like freight container side-locks
        magUnit.rotation.x = zSign * 0.36;
        magUnit.rotation.z = -xSign * 0.22;

        // Yellow Y-knuckle bracket
        const knuckle = new THREE.Mesh(
          new THREE.BoxGeometry(0.045, 0.09, 0.06),
          this.safetyYellowMat
        );
        knuckle.position.z = -zSign * 0.025;
        magUnit.add(knuckle);

        // Dark circular magnetic chuck disc
        const disc = new THREE.Mesh(
          new THREE.CylinderGeometry(0.105, 0.105, 0.026, 32),
          this.stealthCharcoalMat
        );
        disc.rotation.x = Math.PI * 0.5;
        magUnit.add(disc);

        // Bright safety-yellow outer rim ring
        const yellowRim = new THREE.Mesh(
          new THREE.TorusGeometry(0.105, 0.012, 12, 32),
          this.safetyYellowMat
        );
        magUnit.add(yellowRim);

        // Glowing white horizontal electromagnetic flux bar across disc center
        const fluxBar = new THREE.Mesh(
          new THREE.BoxGeometry(0.11, 0.016, 0.032),
          this.whiteMagFluxEmitMat
        );
        magUnit.add(fluxBar);

        armGroup.add(magUnit);
      }

      spreaderGroup.add(armGroup);
      slideArms.push({ group: armGroup, sign: xSign });
    }

    return (deploy: number, t: number) => {
      // Trolley gentle travel along rail + hoist drop + grapple open/close!
      trolleyGroup.position.x = Math.sin(t * 0.65) * 0.34;
      const hoistLen = THREE.MathUtils.lerp(0.88, 1.38, deploy);
      spreaderGroup.position.y = -0.12 - hoistLen;

      for (const c of cableMeshes) {
        c.scale.y = hoistLen;
        c.position.y = 0.16 + hoistLen * 0.5;
      }

      const ext = THREE.MathUtils.lerp(0.02, 0.38, deploy);
      for (const arm of slideArms) {
        arm.group.position.x = arm.sign * ext;
      }
    };
  }

  // ===========================================================================
  // #02 — KODEX K4 BEACON CRANE (360° Slewing Lattice-Jib & Dual K-500 Weights)
  // ===========================================================================
  private buildKodexBeaconTowerCrane(root: THREE.Group): (deploy: number, t: number) => void {
    const baseY = -1.85;
    const mastW = 0.56;

    const mastDecalMat = new THREE.MeshStandardMaterial({
      map: this.kodexMastMap,
      roughness: 0.42,
      metalness: 0.25,
    });
    const finK4Mat = new THREE.MeshStandardMaterial({
      map: this.kodexFinK4Map,
      roughness: 0.3,
      metalness: 0.78,
      side: THREE.DoubleSide,
    });
    const weight500Mat = new THREE.MeshStandardMaterial({
      map: this.k500WeightMap,
      roughness: 0.48,
      metalness: 0.58,
    });

    // 1. LOWER STATIONARY SQUARE PEDESTAL MAST WITH OPEN X-BRACED STRUCTURAL WINDOWS
    const pedestalGroup = new THREE.Group();
    pedestalGroup.position.y = baseY;

    // Solid bottom footing skirt + 4 blue anchor corner lugs
    const footBlock = new THREE.Mesh(
      new THREE.BoxGeometry(mastW, 0.52, mastW),
      mastDecalMat
    );
    footBlock.position.y = 0.26;
    pedestalGroup.add(footBlock);

    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const blueLug = new THREE.Mesh(
          new THREE.BoxGeometry(0.075, 0.085, 0.075),
          this.kodexBlueMat
        );
        blueLug.position.set(sx * (mastW * 0.46), 0.045, sz * (mastW * 0.46));
        pedestalGroup.add(blueLug);
      }
    }

    // Middle open X-brace section (y = 0.52 .. 1.24) + dark inner machinery column
    const innerCore = new THREE.Mesh(
      new THREE.BoxGeometry(mastW * 0.58, 0.82, mastW * 0.58),
      this.stealthCharcoalMat
    );
    innerCore.position.y = 0.88;
    pedestalGroup.add(innerCore);

    // 4 Corner vertical posts + 4 X-brace crosses on all 4 faces
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const post = new THREE.Mesh(
          new THREE.BoxGeometry(0.11, 0.74, 0.11),
          this.kodexOrangeMat
        );
        post.position.set(sx * (mastW * 0.5 - 0.055), 0.89, sz * (mastW * 0.5 - 0.055));
        pedestalGroup.add(post);
      }
    }
    for (let f = 0; f < 4; f++) {
      const faceGroup = new THREE.Group();
      faceGroup.position.y = 0.89;
      faceGroup.rotation.y = (f * Math.PI) / 2;
      for (const diag of [-1, 1]) {
        const brace = new THREE.Mesh(
          new THREE.BoxGeometry(0.56, 0.085, 0.045),
          this.kodexOrangeMat
        );
        brace.position.z = mastW * 0.5 - 0.025;
        brace.rotation.z = diag * 0.78;
        faceGroup.add(brace);
      }
      pedestalGroup.add(faceGroup);
    }

    // Upper stationary collar below 360° slewing ring + recessed Control Panel
    const lowerSlewingSkirt = new THREE.Mesh(
      new THREE.BoxGeometry(mastW, 0.32, mastW),
      mastDecalMat
    );
    lowerSlewingSkirt.position.y = 1.42;
    pedestalGroup.add(lowerSlewingSkirt);

    const lowerRingFlange = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35, 0.35, 0.11, 36),
      this.kodexOrangeMat
    );
    lowerRingFlange.position.y = 1.63;
    pedestalGroup.add(lowerRingFlange);

    // Geared 360-degree slewing bearing ring with alternating silver & charcoal gear teeth!
    const gearRing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.34, 0.34, 0.085, 32),
      this.stealthCharcoalMat
    );
    gearRing.position.y = 1.725;
    pedestalGroup.add(gearRing);

    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const tooth = new THREE.Mesh(
        new THREE.BoxGeometry(0.042, 0.068, 0.042),
        this.brushedArmorSilverMat
      );
      tooth.position.set(Math.cos(a) * 0.335, 1.725, Math.sin(a) * 0.335);
      tooth.rotation.y = -a;
      pedestalGroup.add(tooth);
    }

    root.add(pedestalGroup);

    // 2. 360° ROTATING UPPER MAST + K4 STABILIZER FINS + VERTICAL RACK TRACK
    const upperTurret = new THREE.Group();
    upperTurret.position.y = baseY + 1.77;
    root.add(upperTurret);

    const upperRingFlange = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35, 0.35, 0.11, 36),
      this.kodexOrangeMat
    );
    upperRingFlange.position.y = 0.055;
    upperTurret.add(upperRingFlange);

    const midTurretTrunk = new THREE.Mesh(
      new THREE.BoxGeometry(mastW, 0.48, mastW),
      mastDecalMat
    );
    midTurretTrunk.position.y = 0.34;
    upperTurret.add(midTurretTrunk);

    // Tall upper mast column (y = 0.58 .. 2.22) with front toothed rack channel
    const upperMastH = 1.66;
    const upperMast = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, upperMastH, 0.46),
      mastDecalMat
    );
    upperMast.position.set(0.03, 0.58 + upperMastH * 0.5, 0);
    upperTurret.add(upperMast);

    // Dark vertical rack-and-pinion hoist guide slot down left/jib face (-X)
    const rackChannel = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 1.15, 0.16),
      this.stealthCharcoalMat
    );
    rackChannel.position.set(-0.16, 1.16, 0);
    upperTurret.add(rackChannel);

    for (let r = 0; r < 18; r++) {
      const rung = new THREE.Mesh(
        new THREE.BoxGeometry(0.09, 0.022, 0.12),
        this.gunmetalFrameMat
      );
      rung.position.set(-0.165, 0.64 + r * 0.058, 0);
      upperTurret.add(rung);
    }

    // Masthead silver aerodynamic 'K4' stabilizer tail-fin & front slotted 'Jib tip catch' plate!
    const rearFin = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.52, 0.026), finK4Mat);
    rearFin.position.set(0.46, 2.04, 0);
    upperTurret.add(rearFin);

    const frontCatchPlate = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.38, 0.028),
      this.brushedArmorSilverMat
    );
    frontCatchPlate.position.set(-0.28, 2.02, 0);
    upperTurret.add(frontCatchPlate);

    // 3. ELEVATING JIB SADDLE + TELESCOPING LATTICE JIB + COUNTER-JIB WITH DUAL 'K 500' WEIGHTS
    const jibCarriage = new THREE.Group();
    jibCarriage.position.y = 1.48;
    upperTurret.add(jibCarriage);

    // Main orange jib root sleeve (-X) + silver/blue trunnion bearing medallions
    const jibRootSleeve = new THREE.Mesh(
      new THREE.BoxGeometry(0.66, 0.24, 0.52),
      mastDecalMat
    );
    jibCarriage.add(jibRootSleeve);

    for (const zSign of [-1, 1]) {
      const bearingPlate = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.12, 0.025),
        this.brushedArmorSilverMat
      );
      bearingPlate.position.set(0.16, 0.02, zSign * 0.27);
      jibCarriage.add(bearingPlate);

      const bluePin = new THREE.Mesh(
        new THREE.CylinderGeometry(0.038, 0.038, 0.035, 18),
        this.kodexBlueMat
      );
      bluePin.rotation.x = Math.PI * 0.5;
      bluePin.position.set(0.16, 0.02, zSign * 0.275);
      jibCarriage.add(bluePin);
    }

    // Counter-jib (+X) with dual modular 'K 500' dark-charcoal counterweight pods!
    const counterArm = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.18, 0.48),
      this.kodexOrangeMat
    );
    counterArm.position.set(0.62, 0.0, 0);
    jibCarriage.add(counterArm);

    for (const xWeight of [0.68, 0.92]) {
      const pod = new THREE.Mesh(
        new THREE.BoxGeometry(0.2, 0.56, 0.54),
        weight500Mat
      );
      pod.position.set(xWeight, 0.16, 0);
      jibCarriage.add(pod);

      // Rounded top crown + lower dark ribbed ballast shoe (matching Sheet #02!)
      const topCrown = new THREE.Mesh(
        new THREE.CylinderGeometry(0.098, 0.098, 0.54, 16, 1, false, 0, Math.PI),
        this.gunmetalFrameMat
      );
      topCrown.rotation.x = Math.PI * 0.5;
      topCrown.position.set(xWeight, 0.44, 0);
      jibCarriage.add(topCrown);

      const bottomShoe = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.09, 0.48),
        this.stealthCharcoalMat
      );
      bottomShoe.position.set(xWeight, -0.15, 0);
      jibCarriage.add(bottomShoe);
    }

    const rearBumper = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.38, 0.44),
      this.kodexOrangeMat
    );
    rearBumper.position.set(1.12, 0.08, 0);
    jibCarriage.add(rearBumper);

    // Outer orange jib collar (-X)
    const outerJibCollar = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.2, 0.34),
      mastDecalMat
    );
    outerJibCollar.position.set(-0.56, 0, 0);
    jibCarriage.add(outerJibCollar);

    // Telescoping dark-steel twin-tier lattice boom + orange K4 jib tip head!
    const teleBoomGroup = new THREE.Group();
    jibCarriage.add(teleBoomGroup);

    for (const yRail of [-0.055, 0.055]) {
      for (const zRail of [-0.1, 0.1]) {
        const chord = new THREE.Mesh(
          new THREE.BoxGeometry(1.45, 0.034, 0.034),
          this.stealthCharcoalMat
        );
        chord.position.set(-1.35, yRail, zRail);
        teleBoomGroup.add(chord);
      }
    }
    // Diagonal lattice web struts along telescoping boom
    for (let k = 0; k < 10; k++) {
      const strut = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.022, 0.2),
        this.gunmetalFrameMat
      );
      strut.position.set(-0.75 - k * 0.13, 0, 0);
      strut.rotation.z = (k % 2 === 0 ? 1 : -1) * 0.55;
      teleBoomGroup.add(strut);
    }

    // Orange Jib Tip Head ('K4')
    const jibTipHead = new THREE.Mesh(
      new THREE.BoxGeometry(0.34, 0.2, 0.32),
      this.kodexOrangeMat
    );
    jibTipHead.position.set(-2.12, 0, 0);
    teleBoomGroup.add(jibTipHead);

    // Dynamic pendant stay cables from masthead down to jib tip & counter-jib
    const foreStayMeshes: THREE.Mesh[] = [];
    for (const zStay of [-0.08, 0.08]) {
      const stay = new THREE.Mesh(
        new THREE.CylinderGeometry(0.006, 0.006, 1.0, 8),
        this.stealthCharcoalMat
      );
      upperTurret.add(stay);
      foreStayMeshes.push(stay);
    }

    // Suspended Sculpted Twin-Sheave Pulley Block + Lower Spreader Bar!
    const hookBlockGroup = new THREE.Group();
    jibTipHead.add(hookBlockGroup);

    const upperHoistWires: THREE.Mesh[] = [];
    for (const xWire of [-0.09, 0.09]) {
      const w = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0045, 0.0045, 1.0, 8),
        this.steelWireMat
      );
      w.position.set(xWire, -0.25, 0);
      jibTipHead.add(w);
      upperHoistWires.push(w);
    }

    // Heart/Triangular silver-charcoal snatch block with red-anodized hub accents
    const snatchCheek = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.075, 0.065, 3),
      this.brushedArmorSilverMat
    );
    snatchCheek.rotation.x = Math.PI * 0.5;
    snatchCheek.rotation.z = Math.PI;
    hookBlockGroup.add(snatchCheek);

    for (const sx of [-0.045, 0.045]) {
      const redHub = new THREE.Mesh(
        new THREE.CylinderGeometry(0.028, 0.028, 0.074, 16),
        this.crimsonRedMat
      );
      redHub.rotation.x = Math.PI * 0.5;
      redHub.position.set(sx, 0.02, 0);
      hookBlockGroup.add(redHub);
    }

    // Lower twin cables + horizontal mini-spreader bar with red twist-locks
    for (const zLow of [-0.015, 0.015]) {
      const lowWire = new THREE.Mesh(
        new THREE.CylinderGeometry(0.004, 0.004, 0.72, 8),
        this.steelWireMat
      );
      lowWire.position.set(0, -0.42, zLow);
      hookBlockGroup.add(lowWire);
    }

    const spreaderBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.048, 0.095),
      this.gunmetalFrameMat
    );
    spreaderBar.position.y = -0.8;
    hookBlockGroup.add(spreaderBar);

    for (const ex of [-0.21, 0.21]) {
      const twistLock = new THREE.Mesh(
        new THREE.BoxGeometry(0.042, 0.072, 0.11),
        this.crimsonRedMat
      );
      twistLock.position.set(ex, -0.8, 0);
      hookBlockGroup.add(twistLock);
    }

    const rearStayMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.006, 0.006, 1.0, 8),
      this.stealthCharcoalMat
    );
    upperTurret.add(rearStayMesh);

    return (deploy: number, t: number) => {
      upperTurret.rotation.y = Math.sin(t * 0.38) * 0.35;
      jibCarriage.position.y = THREE.MathUtils.lerp(1.22, 1.54, deploy);
      const jibSlide = THREE.MathUtils.lerp(-0.38, 0.08, deploy);
      teleBoomGroup.position.x = -jibSlide;

      const drop = THREE.MathUtils.lerp(0.36, 0.68, deploy);
      hookBlockGroup.position.y = -0.12 - drop;
      for (const w of upperHoistWires) {
        w.scale.y = drop;
        w.position.y = -0.1 - drop * 0.5;
      }

      // Rear counter-stay cable from masthead (+0.18, 2.18, 0) to counter-jib tip
      const rA = new THREE.Vector3(0.18, 2.18, 0);
      const rB = new THREE.Vector3(1.06, jibCarriage.position.y + 0.25, 0);
      rearStayMesh.scale.set(1, rA.distanceTo(rB), 1);
      rearStayMesh.position.copy(rA).add(rB).multiplyScalar(0.5);
      rearStayMesh.quaternion.setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        rB.clone().sub(rA).normalize()
      );

      // Update pendant stay cables between masthead (-0.08, 2.16, z) and jib tip
      const pTopBase = new THREE.Vector3(-0.08, 2.16, 0);
      const tipX = -2.05 - jibSlide;
      const tipY = jibCarriage.position.y + 0.1;
      for (let i = 0; i < 2; i++) {
        const z = i === 0 ? -0.08 : 0.08;
        const pA = new THREE.Vector3(pTopBase.x, pTopBase.y, z);
        const pB = new THREE.Vector3(tipX, tipY, z);
        const len = pA.distanceTo(pB);
        const mid = pA.clone().add(pB).multiplyScalar(0.5);
        const stay = foreStayMeshes[i];
        stay.scale.set(1, len, 1);
        stay.position.copy(mid);
        stay.quaternion.setFromUnitVectors(
          new THREE.Vector3(0, 1, 0),
          pB.clone().sub(pA).normalize()
        );
      }
    };
  }

  // ===========================================================================
  // #03 — 02 T9-HEAVY HYDRAULIC PISTON CARGO DECK GANTRY (Star Citizen-style)
  // ===========================================================================
  private buildT9HydraulicPistonGantry(root: THREE.Group): (deploy: number, t: number) => void {
    const beamY = 1.12;

    const cheek02Mat = new THREE.MeshStandardMaterial({
      map: this.t9Cheek02Map,
      roughness: 0.38,
      metalness: 0.3,
    });
    const orangeHazardMat = new THREE.MeshStandardMaterial({
      map: this.orangeYellowHazardMap,
      roughness: 0.42,
      metalness: 0.26,
    });
    const dangerMat = new THREE.MeshStandardMaterial({
      map: this.dangerBeamMap,
      roughness: 0.4,
      metalness: 0.28,
    });

    // 1. OVERHEAD HANGAR CEILING I-BEAM GIRDER
    const iBeamGroup = new THREE.Group();
    iBeamGroup.position.y = beamY;

    const web = new THREE.Mesh(
      new THREE.BoxGeometry(3.8, 0.36, 0.28),
      this.gunmetalFrameMat
    );
    web.position.y = 0.16;
    iBeamGroup.add(web);

    const botFlange = new THREE.Mesh(
      new THREE.BoxGeometry(3.8, 0.065, 0.88),
      this.gunmetalFrameMat
    );
    botFlange.position.y = -0.02;
    iBeamGroup.add(botFlange);

    const topCeilingSlab = new THREE.Mesh(
      new THREE.BoxGeometry(3.8, 0.08, 1.45),
      this.stealthCharcoalMat
    );
    topCeilingSlab.position.y = 0.36;
    iBeamGroup.add(topCeilingSlab);
    root.add(iBeamGroup);

    // 2. '02' CAT-YELLOW BRIDGE TROLLEY CARRIAGE + AMBER CLEARANCE LIGHTS + 4 OUTRIGGER ARMS
    const carriageGroup = new THREE.Group();
    carriageGroup.position.y = beamY - 0.16;
    root.add(carriageGroup);

    // Main yellow bridge crown straddling the beam flange
    const crownBridge = new THREE.Mesh(
      new THREE.BoxGeometry(1.88, 0.22, 1.16),
      this.catYellowArmorMat
    );
    crownBridge.position.y = 0.06;
    carriageGroup.add(crownBridge);

    // Dark recessed triangulated truss belly frame
    const darkTrussBelly = new THREE.Mesh(
      new THREE.BoxGeometry(1.56, 0.26, 0.82),
      this.stealthCharcoalMat
    );
    darkTrussBelly.position.y = -0.14;
    carriageGroup.add(darkTrussBelly);

    // Sloped '02' cheek armor shields at all 4 corners + glowing amber clearance lights!
    for (const xSign of [-1, 1]) {
      for (const zSign of [-1, 1]) {
        const shield = new THREE.Mesh(
          new THREE.BoxGeometry(0.42, 0.28, 0.065),
          cheek02Mat
        );
        shield.position.set(xSign * 0.68, -0.06, zSign * 0.56);
        carriageGroup.add(shield);

        const amberLight = new THREE.Mesh(
          new THREE.BoxGeometry(0.065, 0.024, 0.025),
          this.amberWorkLightEmitMat
        );
        amberLight.position.set(xSign * 0.68, 0.12, zSign * 0.59);
        carriageGroup.add(amberLight);

        // Outrigger stabilizer bumper arm extending fore/aft with orange hazard band
        const outArm = new THREE.Mesh(
          new THREE.BoxGeometry(0.62, 0.075, 0.095),
          this.stealthCharcoalMat
        );
        outArm.position.set(xSign * 1.06, -0.18, zSign * 0.44);
        carriageGroup.add(outArm);

        const hazCollar = new THREE.Mesh(
          new THREE.BoxGeometry(0.18, 0.082, 0.105),
          orangeHazardMat
        );
        hazCollar.position.set(xSign * 0.88, -0.18, zSign * 0.44);
        carriageGroup.add(hazCollar);
      }
    }

    // Diagonal K-truss structural struts across dark belly faces (matching Sheet #03!)
    for (const zFace of [-0.42, 0.42]) {
      for (const xDiag of [-0.26, 0.26]) {
        const kStrut = new THREE.Mesh(
          new THREE.BoxGeometry(0.42, 0.042, 0.032),
          this.gunmetalFrameMat
        );
        kStrut.position.set(xDiag, -0.14, zFace);
        kStrut.rotation.z = (xDiag > 0 ? 1 : -1) * 0.48;
        carriageGroup.add(kStrut);
      }
    }

    // 3. TRIPLE SQUARE TELESCOPING HYDRAULIC PISTONS + 4 ANGLED DAMPER STRUTS
    const ramOuterXs = [-0.26, 0.0, 0.26];
    const innerRamMeshes: THREE.Mesh[] = [];
    for (const rx of ramOuterXs) {
      const outerCasing = new THREE.Mesh(
        new THREE.BoxGeometry(0.135, 0.36, 0.145),
        this.stealthCharcoalMat
      );
      outerCasing.position.set(rx, -0.36, 0);
      carriageGroup.add(outerCasing);

      // Graduated silver linear encoder rack strip down front & back of piston casing
      for (const zEnc of [-0.075, 0.075]) {
        const encoder = new THREE.Mesh(
          new THREE.BoxGeometry(0.022, 0.32, 0.008),
          this.brushedArmorSilverMat
        );
        encoder.position.set(rx, -0.36, zEnc);
        carriageGroup.add(encoder);
      }

      const innerRam = new THREE.Mesh(
        new THREE.BoxGeometry(0.095, 1.0, 0.105),
        this.darkIronMat
      );
      carriageGroup.add(innerRam);
      innerRamMeshes.push(innerRam);
    }

    // 4 Angled hydraulic damper tie-struts (2 left, 2 right)
    const diagStrutMeshes: Array<{ mesh: THREE.Mesh; xSign: number; zSign: number }> = [];
    for (const xSign of [-1, 1]) {
      for (const zSign of [-1, 1]) {
        const strut = new THREE.Mesh(
          new THREE.CylinderGeometry(0.018, 0.022, 1.0, 12),
          this.gunmetalFrameMat
        );
        carriageGroup.add(strut);
        diagStrutMeshes.push({ mesh: strut, xSign, zSign });
      }
    }

    // 4. 'DANGER' EXPANDABLE CONTAINER CLAMP FRAME + 4 BELLY PADS + GLOWING CLAW JAWS
    const clampGroup = new THREE.Group();
    carriageGroup.add(clampGroup);

    // Central cross-saddle + 4 dark magnetic/friction cargo belly pads
    const centerSaddle = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 0.11, 0.56),
      this.catYellowArmorMat
    );
    clampGroup.add(centerSaddle);

    for (const px of [-0.17, 0.17]) {
      for (const pz of [-0.13, 0.13]) {
        const bellyPad = new THREE.Mesh(
          new THREE.BoxGeometry(0.31, 0.036, 0.23),
          this.stealthCharcoalMat
        );
        bellyPad.position.set(px, -0.062, pz);
        clampGroup.add(bellyPad);
      }
    }

    // Twin parallel 'DANGER' hazard main beams + telescoping end claw heads
    const clawHeads: Array<{ group: THREE.Group; xSign: number }> = [];
    for (const zRail of [-0.21, 0.21]) {
      const beam = new THREE.Mesh(
        new THREE.BoxGeometry(2.15, 0.088, 0.095),
        dangerMat
      );
      beam.position.set(0, 0.015, zRail);
      clampGroup.add(beam);
    }

    for (const xSign of [-1, 1]) {
      const head = new THREE.Group();
      const arch = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.11, 0.58),
        this.catYellowArmorMat
      );
      arch.position.set(xSign * 1.12, -0.02, 0);
      head.add(arch);

      // Twin downward container twist-lock claws with inward glowing amber guide lights!
      for (const zClaw of [-0.18, 0.18]) {
        const finger = new THREE.Mesh(
          new THREE.BoxGeometry(0.075, 0.22, 0.082),
          this.catYellowArmorMat
        );
        finger.position.set(xSign * 1.16, -0.15, zClaw);
        finger.rotation.z = xSign * 0.14;
        head.add(finger);

        const clawTip = new THREE.Mesh(
          new THREE.BoxGeometry(0.055, 0.08, 0.068),
          this.stealthCharcoalMat
        );
        clawTip.position.set(xSign * 1.17, -0.25, zClaw);
        head.add(clawTip);

        const jawSpot = new THREE.Mesh(
          new THREE.BoxGeometry(0.018, 0.095, 0.042),
          this.amberWorkLightEmitMat
        );
        jawSpot.position.set(xSign * 1.115, -0.15, zClaw);
        head.add(jawSpot);
      }

      clampGroup.add(head);
      clawHeads.push({ group: head, xSign });
    }

    return (deploy: number, t: number) => {
      carriageGroup.position.x = Math.sin(t * 0.52) * 0.28;
      const pistonDrop = THREE.MathUtils.lerp(0.62, 1.12, deploy);
      clampGroup.position.y = -pistonDrop;

      for (const ram of innerRamMeshes) {
        const len = pistonDrop - 0.22;
        ram.scale.y = Math.max(0.2, len);
        ram.position.y = -0.22 - len * 0.5;
      }

      const armSpread = THREE.MathUtils.lerp(-0.14, 0.14, deploy);
      for (const ch of clawHeads) {
        ch.group.position.x = ch.xSign * armSpread;
      }

      for (const ds of diagStrutMeshes) {
        const pTop = new THREE.Vector3(ds.xSign * 0.56, -0.2, ds.zSign * 0.34);
        const pBot = new THREE.Vector3(
          ds.xSign * (0.86 + armSpread * 0.6),
          -pistonDrop + 0.04,
          ds.zSign * 0.21
        );
        const len = pTop.distanceTo(pBot);
        ds.mesh.scale.set(1, len, 1);
        ds.mesh.position.copy(pTop).add(pBot).multiplyScalar(0.5);
        ds.mesh.quaternion.setFromUnitVectors(
          new THREE.Vector3(0, 1, 0),
          pBot.clone().sub(pTop).normalize()
        );
      }
    };
  }

  // ===========================================================================
  // #04 — MARS 500TR SLEWING PEDESTAL TELESCOPING CRANE (Framestore / Mars)
  // ===========================================================================
  private buildMars500TrPedestalCrane(root: THREE.Group): (deploy: number, t: number) => void {
    const baseFloorY = -1.35;

    const redBallastMat = new THREE.MeshStandardMaterial({
      map: this.redWhiteBallastMap,
      roughness: 0.4,
      metalness: 0.3,
    });
    const boom500Mat = new THREE.MeshStandardMaterial({
      map: this.marsBoom500Map,
      roughness: 0.42,
      metalness: 0.22,
    });
    const winchMat = new THREE.MeshStandardMaterial({
      color: 0x353942,
      map: this.cableDrumGrooveMap,
      roughness: 0.38,
      metalness: 0.8,
    });

    // 1. STATIONARY DARK-IRON CIRCULAR SLEWING PEDESTAL RING
    const basePedestal = new THREE.Group();
    basePedestal.position.set(-0.62, baseFloorY, 0);

    const lowerFoot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.48, 0.14, 36),
      this.stealthCharcoalMat
    );
    lowerFoot.position.y = 0.07;
    basePedestal.add(lowerFoot);

    const slewingDrum = new THREE.Mesh(
      new THREE.CylinderGeometry(0.52, 0.44, 0.16, 36),
      this.darkIronMat
    );
    slewingDrum.position.y = 0.21;
    basePedestal.add(slewingDrum);
    root.add(basePedestal);

    // 2. ROTATING PLATFORM + TUBULAR SAFETY GUARDRAILS + RED 500TR BALLAST + DUAL WINCHES
    const turret = new THREE.Group();
    turret.position.set(-0.62, baseFloorY + 0.3, 0);
    root.add(turret);

    const deckPlate = new THREE.Mesh(
      new THREE.BoxGeometry(1.18, 0.08, 1.04),
      this.gunmetalFrameMat
    );
    turret.add(deckPlate);

    // Wrap-around brushed steel tubular safety handrails on left & right catwalks!
    for (const zSign of [-1, 1]) {
      for (const yRail of [0.16, 0.34]) {
        const rail = new THREE.Mesh(
          new THREE.BoxGeometry(0.96, 0.022, 0.022),
          this.brushedArmorSilverMat
        );
        rail.position.set(0.06, yRail, zSign * 0.51);
        turret.add(rail);
      }
      for (const xPost of [-0.41, 0.06, 0.53]) {
        const post = new THREE.Mesh(
          new THREE.CylinderGeometry(0.012, 0.012, 0.34, 10),
          this.brushedArmorSilverMat
        );
        post.position.set(xPost, 0.17, zSign * 0.51);
        turret.add(post);
      }
    }

    // Crimson-red notched rear counterweight block ('500TR' + white diagonal hazard stripes!)
    const ballastBlock = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.44, 0.78),
      redBallastMat
    );
    ballastBlock.position.set(-0.62, 0.24, 0);
    turret.add(ballastBlock);

    // White Control Cabinet on right side of deck + status beacons
    const controlBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.28, 0.28),
      this.marsCreamWhiteMat
    );
    controlBox.position.set(-0.1, 0.18, 0.31);
    turret.add(controlBox);

    // Dual grooved steel wire-rope winch drums behind boom trunnion
    for (const [wx, wy] of [
      [-0.32, 0.24],
      [-0.08, 0.38],
    ]) {
      const drum = new THREE.Mesh(
        new THREE.CylinderGeometry(0.105, 0.105, 0.32, 24),
        winchMat
      );
      drum.rotation.x = Math.PI * 0.5;
      drum.position.set(wx, wy, -0.06);
      turret.add(drum);
    }

    // Boom root A-frame trunnion pedestal
    const trunnion = new THREE.Mesh(
      new THREE.BoxGeometry(0.34, 0.36, 0.34),
      this.darkIronMat
    );
    trunnion.position.set(0.05, 0.22, 0);
    turret.add(trunnion);

    // 3. LUFFING HYDRAULIC CYLINDER + 3-STAGE TELESCOPING '500TR' BOX BOOM + CAGED HOOK HEAD
    const boomPivot = new THREE.Group();
    boomPivot.position.set(0.06, 0.34, 0);
    turret.add(boomPivot);

    // Stage 1: Outer chamfered Mars-white box boom stenciled '500TR'
    const stage1Len = 1.48;
    const stage1 = new THREE.Mesh(
      new THREE.BoxGeometry(stage1Len, 0.22, 0.22),
      boom500Mat
    );
    stage1.position.set(stage1Len * 0.5, 0, 0);
    boomPivot.add(stage1);

    // Crimson collar band at end of Stage 1
    const redCollar1 = new THREE.Mesh(
      new THREE.BoxGeometry(0.075, 0.232, 0.232),
      this.crimsonRedMat
    );
    redCollar1.position.set(stage1Len, 0, 0);
    boomPivot.add(redCollar1);

    // Stage 2: Telescoping mid boom
    const stage2Group = new THREE.Group();
    boomPivot.add(stage2Group);

    const stage2Len = 1.05;
    const stage2 = new THREE.Mesh(
      new THREE.BoxGeometry(stage2Len, 0.175, 0.175),
      this.marsCreamWhiteMat
    );
    stage2.position.set(stage1Len + stage2Len * 0.35, 0, 0);
    stage2Group.add(stage2);

    const redCollar2 = new THREE.Mesh(
      new THREE.BoxGeometry(0.065, 0.186, 0.186),
      this.crimsonRedMat
    );
    redCollar2.position.set(stage1Len + stage2Len * 0.85, 0, 0);
    stage2Group.add(redCollar2);

    // Stage 3: Innermost telescoping boom + Caged Twin-Sheave Boom Nose + Swivel Hook!
    const stage3Group = new THREE.Group();
    stage2Group.add(stage3Group);

    const stage3Len = 0.88;
    const stage3 = new THREE.Mesh(
      new THREE.BoxGeometry(stage3Len, 0.135, 0.135),
      this.gunmetalFrameMat
    );
    stage3.position.set(stage1Len + stage2Len * 0.85 + stage3Len * 0.3, 0, 0);
    stage3Group.add(stage3);

    // Boom-tip sheave head + protective tubular roll-cage guard!
    const noseGroup = new THREE.Group();
    noseGroup.position.set(stage1Len + stage2Len * 0.85 + stage3Len * 0.76, 0, 0);
    stage3Group.add(noseGroup);

    const noseHousing = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.2, 0.2),
      this.stealthCharcoalMat
    );
    noseGroup.add(noseHousing);

    for (const zGuard of [-0.13, 0.13]) {
      const guardBar = new THREE.Mesh(
        new THREE.TorusGeometry(0.14, 0.011, 8, 20, Math.PI * 1.35),
        this.brushedArmorSilverMat
      );
      guardBar.position.set(0.04, 0, zGuard);
      guardBar.rotation.z = -0.45;
      noseGroup.add(guardBar);
    }

    // Hanging hook assembly (stays vertical in world space as boom luffs!)
    const hookHangGroup = new THREE.Group();
    noseGroup.add(hookHangGroup);

    const hookCable = new THREE.Mesh(
      new THREE.CylinderGeometry(0.006, 0.006, 0.52, 8),
      this.steelWireMat
    );
    hookCable.position.y = -0.28;
    hookHangGroup.add(hookCable);

    const sheaveBlock = new THREE.Mesh(
      new THREE.BoxGeometry(0.09, 0.14, 0.08),
      this.stealthCharcoalMat
    );
    sheaveBlock.position.y = -0.56;
    hookHangGroup.add(sheaveBlock);

    const cargoHook = new THREE.Mesh(
      new THREE.TorusGeometry(0.048, 0.015, 10, 20, Math.PI * 1.45),
      this.gunmetalFrameMat
    );
    cargoHook.position.y = -0.68;
    cargoHook.rotation.z = Math.PI * 0.72;
    hookHangGroup.add(cargoHook);

    // Heavy Hydraulic Luffing Cylinder (Barrel + Chrome Piston Rod) under boom
    const cylBarrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.046, 0.048, 0.68, 18),
      this.darkIronMat
    );
    turret.add(cylBarrel);

    const cylRod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.028, 0.68, 16),
      this.chromePistonMat
    );
    turret.add(cylRod);

    // Twin taut steel hoist wire ropes running from rear winch drums over boom to nose!
    const topHoistRopes: THREE.Mesh[] = [];
    for (const zRope of [-0.055, 0.055]) {
      const rope = new THREE.Mesh(
        new THREE.CylinderGeometry(0.005, 0.005, 1.0, 8),
        this.steelWireMat
      );
      turret.add(rope);
      topHoistRopes.push(rope);
    }

    return (deploy: number, t: number) => {
      turret.rotation.y = Math.sin(t * 0.35) * 0.25;
      const pitch = THREE.MathUtils.lerp(0.46, 0.68, deploy);
      boomPivot.rotation.z = pitch;

      // 3-stage telescoping extension (matching the 3 boom diagrams on Sheet #04!)
      stage2Group.position.x = THREE.MathUtils.lerp(-0.42, 0.12, deploy);
      stage3Group.position.x = THREE.MathUtils.lerp(-0.36, 0.1, deploy);

      // Keep suspended hook plumb under gravity
      hookHangGroup.rotation.z = -pitch;

      // Update taut winch-to-nose wire ropes
      const totalReach =
        stage1Len +
        stage2Len * 0.85 +
        stage3Len * 0.76 +
        stage2Group.position.x +
        stage3Group.position.x;
      const noseLocal = new THREE.Vector3(totalReach, 0.11, 0)
        .applyAxisAngle(new THREE.Vector3(0, 0, 1), pitch)
        .add(boomPivot.position);

      for (let i = 0; i < 2; i++) {
        const zR = i === 0 ? -0.09 : 0.02;
        const pWinch = new THREE.Vector3(-0.32, 0.34, zR);
        const pTip = new THREE.Vector3(noseLocal.x, noseLocal.y, zR);
        const rLen = pWinch.distanceTo(pTip);
        topHoistRopes[i].scale.set(1, rLen, 1);
        topHoistRopes[i].position.copy(pWinch).add(pTip).multiplyScalar(0.5);
        topHoistRopes[i].quaternion.setFromUnitVectors(
          new THREE.Vector3(0, 1, 0),
          pTip.clone().sub(pWinch).normalize()
        );
      }

      // Aim hydraulic luffing barrel & chrome rod cleanly between deck lug & boom lug
      const pDeck = new THREE.Vector3(0.36, 0.08, 0);
      const lugLocal = new THREE.Vector3(0.86, -0.12, 0).applyAxisAngle(
        new THREE.Vector3(0, 0, 1),
        pitch
      );
      const pBoom = lugLocal.add(boomPivot.position);
      const dir = pBoom.clone().sub(pDeck).normalize();
      const dist = pDeck.distanceTo(pBoom);

      cylBarrel.position.copy(pDeck).addScaledVector(dir, 0.34);
      cylBarrel.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);

      cylRod.scale.y = Math.max(0.4, (dist - 0.25) / 0.68);
      cylRod.position.copy(pBoom).addScaledVector(dir, -0.32 * cylRod.scale.y);
      cylRod.quaternion.copy(cylBarrel.quaternion);
    };
  }

  // ===========================================================================
  // #05 — ALPHA B1 / 700TR TRACKED SPIDER RESCUE CRANE + UNSTABLE COMPOUND POD
  // ===========================================================================
  private buildAlphaB1SpiderRescueCrane(root: THREE.Group): (deploy: number, t: number) => void {
    const groundY = -1.32;

    const treadMat = new THREE.MeshStandardMaterial({
      color: 0x30333a,
      map: this.treadGrouserMap,
      roughness: 0.65,
      metalness: 0.55,
    });
    const b1HeadMat = new THREE.MeshStandardMaterial({
      map: this.alphaB1HeadMap,
      roughness: 0.4,
      metalness: 0.25,
    });

    // 1. TWIN CATERPILLAR CRAWLER TRACKS + LOWER CHASSIS + LIME-FRAMED OPERATOR CAB
    const lowerHull = new THREE.Group();
    lowerHull.position.y = groundY;
    root.add(lowerHull);

    for (const zTrack of [-0.36, 0.36]) {
      const trackPod = new THREE.Group();
      trackPod.position.set(0, 0.21, zTrack);

      const beltMid = new THREE.Mesh(
        new THREE.BoxGeometry(0.92, 0.34, 0.22),
        treadMat
      );
      trackPod.add(beltMid);

      for (const xWheel of [-0.46, 0.46]) {
        const sprocket = new THREE.Mesh(
          new THREE.CylinderGeometry(0.17, 0.17, 0.225, 24),
          treadMat
        );
        sprocket.rotation.x = Math.PI * 0.5;
        sprocket.position.x = xWheel;
        trackPod.add(sprocket);

        const hub = new THREE.Mesh(
          new THREE.CylinderGeometry(0.085, 0.085, 0.24, 16),
          this.gunmetalFrameMat
        );
        hub.rotation.x = Math.PI * 0.5;
        hub.position.x = xWheel;
        trackPod.add(hub);
      }

      const sideArmor = new THREE.Mesh(
        new THREE.BoxGeometry(0.84, 0.15, 0.245),
        this.marsCreamWhiteMat
      );
      trackPod.add(sideArmor);

      lowerHull.add(trackPod);
    }

    const centerBelly = new THREE.Mesh(
      new THREE.BoxGeometry(0.88, 0.36, 0.54),
      this.gunmetalFrameMat
    );
    centerBelly.position.y = 0.36;
    lowerHull.add(centerBelly);

    // Panoramic Forward Operator Cab (-X front) with Safety Chartreuse-Lime Roll Frame!
    const cabGroup = new THREE.Group();
    cabGroup.position.set(-0.48, 0.62, 0.08);

    const cabShell = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.54, 0.42),
      this.marsCreamWhiteMat
    );
    cabGroup.add(cabShell);

    const cabWindshield = new THREE.Mesh(
      new THREE.BoxGeometry(0.47, 0.38, 0.36),
      this.cabGlassMat
    );
    cabWindshield.position.set(-0.015, 0.03, 0);
    cabGroup.add(cabWindshield);

    const limeRoofCrown = new THREE.Mesh(
      new THREE.BoxGeometry(0.48, 0.085, 0.44),
      this.limeRescueGreenMat
    );
    limeRoofCrown.position.y = 0.27;
    cabGroup.add(limeRoofCrown);

    // Twin yellow LED fog lamps under cab chin
    for (const zLamp of [-0.08, 0.08]) {
      const lamp = new THREE.Mesh(
        new THREE.CylinderGeometry(0.022, 0.022, 0.02, 12),
        this.amberWorkLightEmitMat
      );
      lamp.rotation.z = Math.PI * 0.5;
      lamp.position.set(-0.235, -0.22, zLamp);
      cabGroup.add(lamp);
    }
    lowerHull.add(cabGroup);

    // 2. 4 CRUCIFORM DOUBLE-WISHBONE SPIDER OUTRIGGER LEGS + GREEN COIL-SPRUNG ADSORPTION JACKS!
    const legAngles = [Math.PI * 0.26, Math.PI * 0.74, -Math.PI * 0.74, -Math.PI * 0.26];
    for (const ang of legAngles) {
      const legGroup = new THREE.Group();
      legGroup.position.y = 0.0;
      legGroup.rotation.y = ang;

      const reach = 1.48;

      // Upper white box-beam wishbone link
      const upperArm = new THREE.Mesh(
        new THREE.BoxGeometry(1.18, 0.13, 0.14),
        this.marsCreamWhiteMat
      );
      upperArm.position.set(0.84, 0.88, 0);
      upperArm.rotation.z = 0.08;
      legGroup.add(upperArm);

      // Lower grey box-beam wishbone link
      const lowerArm = new THREE.Mesh(
        new THREE.BoxGeometry(1.18, 0.14, 0.15),
        this.gunmetalFrameMat
      );
      lowerArm.position.set(0.84, 0.42, 0);
      lowerArm.rotation.z = -0.14;
      legGroup.add(lowerArm);

      // Chartreuse-lime hydraulic stabilizer cylinder along wishbone
      const greenRam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.024, 0.024, 0.68, 12),
        this.limeRescueGreenMat
      );
      greenRam.rotation.z = Math.PI * 0.5 - 0.22;
      greenRam.position.set(0.76, 0.72, 0.09);
      legGroup.add(greenRam);

      // Vertical stepped adsorption jack column at outer tip (x = reach)
      const topJackCap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.09, 0.09, 0.08, 18),
        this.stealthCharcoalMat
      );
      topJackCap.position.set(reach, 1.08, 0);
      legGroup.add(topJackCap);

      const upperJackBox = new THREE.Mesh(
        new THREE.BoxGeometry(0.2, 0.24, 0.2),
        this.gunmetalFrameMat
      );
      upperJackBox.position.set(reach, 0.92, 0);
      legGroup.add(upperJackBox);

      const chromeJackRod = new THREE.Mesh(
        new THREE.CylinderGeometry(0.048, 0.048, 0.76, 16),
        this.chromePistonMat
      );
      chromeJackRod.position.set(reach, 0.52, 0);
      legGroup.add(chromeJackRod);

      // Signature chartreuse-lime shock coil rings around jack rod!
      for (let s = 0; s < 4; s++) {
        const coil = new THREE.Mesh(
          new THREE.TorusGeometry(0.064, 0.014, 8, 18),
          this.limeRescueGreenMat
        );
        coil.rotation.x = Math.PI * 0.5;
        coil.position.set(reach, 0.62 + s * 0.042, 0);
        legGroup.add(coil);
      }

      const lowerAnkle = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.26, 0.22),
        this.gunmetalFrameMat
      );
      lowerAnkle.position.set(reach, 0.28, 0);
      legGroup.add(lowerAnkle);

      // Wide circular weathered adsorption ground pad
      const footDisc = new THREE.Mesh(
        new THREE.CylinderGeometry(0.19, 0.23, 0.055, 24),
        this.stealthCharcoalMat
      );
      footDisc.position.set(reach, 0.028, 0);
      legGroup.add(footDisc);

      lowerHull.add(legGroup);
    }

    // 3. SLEWING UPPER SUPERSTRUCTURE + 'AUTOMATIC BALANCE' COUNTERWEIGHT + 'B1' RESCUE BOOM
    const upperDeck = new THREE.Group();
    upperDeck.position.y = groundY + 1.06;
    root.add(upperDeck);

    const turretPlinth = new THREE.Mesh(
      new THREE.BoxGeometry(1.12, 0.14, 0.86),
      this.marsCreamWhiteMat
    );
    upperDeck.add(turretPlinth);

    const machHouse = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 0.34, 0.62),
      this.marsCreamWhiteMat
    );
    machHouse.position.set(0.06, 0.22, 0);
    upperDeck.add(machHouse);

    // 3 Vertical chrome accumulator cylinders on side of turret (exact detail from Sheet #05!)
    for (let c = -1; c <= 1; c++) {
      const accum = new THREE.Mesh(
        new THREE.CylinderGeometry(0.026, 0.026, 0.22, 14),
        this.chromePistonMat
      );
      accum.position.set(-0.08 + c * 0.072, 0.24, 0.33);
      upperDeck.add(accum);
    }

    // Cantilevered rear 'AUTOMATIC BALANCE' dark-gunmetal counterweight ('DB-560')
    const autoBalanceBlock = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.36, 0.68),
      this.gunmetalFrameMat
    );
    autoBalanceBlock.position.set(0.78, 0.22, 0);
    upperDeck.add(autoBalanceBlock);

    for (const zRib of [-0.22, 0, 0.22]) {
      const strap = new THREE.Mesh(
        new THREE.BoxGeometry(0.58, 0.38, 0.035),
        this.stealthCharcoalMat
      );
      strap.position.set(0.78, 0.22, zRib);
      upperDeck.add(strap);
    }

    // 'B1' Articulated Heavy Rescue Boom (extending forward-upward toward -X, +Y)
    const boomPivot = new THREE.Group();
    boomPivot.position.set(-0.16, 0.24, 0);
    upperDeck.add(boomPivot);

    const mainBoomLen = 1.62;
    const lowerBoomArm = new THREE.Mesh(
      new THREE.BoxGeometry(mainBoomLen, 0.24, 0.24),
      b1HeadMat
    );
    lowerBoomArm.position.set(-mainBoomLen * 0.48, 0, 0);
    boomPivot.add(lowerBoomArm);

    // Upper articulated hydraulic knuckle cylinder & grey cheek armor on top of boom (Sheet #05!)
    const upperCheek = new THREE.Mesh(
      new THREE.BoxGeometry(0.58, 0.16, 0.27),
      this.gunmetalFrameMat
    );
    upperCheek.position.set(-0.56, 0.14, 0);
    boomPivot.add(upperCheek);

    const topRamBarrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.038, 0.42, 16),
      this.gunmetalFrameMat
    );
    topRamBarrel.rotation.z = Math.PI * 0.5 + 0.14;
    topRamBarrel.position.set(-0.22, 0.24, 0);
    boomPivot.add(topRamBarrel);

    const topRamRod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.022, 0.34, 14),
      this.chromePistonMat
    );
    topRamRod.rotation.z = Math.PI * 0.5 + 0.14;
    topRamRod.position.set(-0.44, 0.21, 0);
    boomPivot.add(topRamRod);

    // Twin chartreuse-lime hydraulic cylinders flanking the rescue boom!
    for (const zCyl of [-0.14, 0.14]) {
      const limeRod = new THREE.Mesh(
        new THREE.CylinderGeometry(0.024, 0.024, 0.66, 12),
        this.limeRescueGreenMat
      );
      limeRod.rotation.z = Math.PI * 0.5;
      limeRod.position.set(-0.56, -0.14, zCyl);
      boomPivot.add(limeRod);
    }

    // 'B1' Stenciled Nose Head + Twin Large Crown Sheave Rollers ('MORE STABLE HOOK')!
    const b1Nose = new THREE.Group();
    b1Nose.position.set(-mainBoomLen * 0.96, 0.02, 0);
    boomPivot.add(b1Nose);

    const noseShroud = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.32, 0.26),
      b1HeadMat
    );
    noseShroud.rotation.z = 0.45;
    b1Nose.add(noseShroud);

    // Twin large dark-steel crown rollers at top of B1 head
    for (const zRoller of [-0.1, 0.1]) {
      const roller = new THREE.Mesh(
        new THREE.CylinderGeometry(0.115, 0.115, 0.055, 24),
        this.gunmetalFrameMat
      );
      roller.rotation.x = Math.PI * 0.5;
      roller.position.set(-0.02, 0.18, zRoller);
      b1Nose.add(roller);
    }

    // Chartreuse-lime lower sheave pin
    const limePin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.032, 0.31, 16),
      this.limeRescueGreenMat
    );
    limePin.rotation.x = Math.PI * 0.5;
    limePin.position.set(-0.11, -0.1, 0);
    b1Nose.add(limePin);

    // Heavy Weathered Rescue Double-Sheave Hook Block (kept vertical under gravity)
    const rescueHookGroup = new THREE.Group();
    rescueHookGroup.position.set(-0.11, -0.12, 0);
    b1Nose.add(rescueHookGroup);

    for (const zW of [-0.035, 0.035]) {
      const wire = new THREE.Mesh(
        new THREE.CylinderGeometry(0.005, 0.005, 0.34, 8),
        this.steelWireMat
      );
      wire.position.set(0, -0.17, zW);
      rescueHookGroup.add(wire);
    }

    const hookBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.13, 0.24, 0.12),
      this.gunmetalFrameMat
    );
    hookBody.position.y = -0.38;
    rescueHookGroup.add(hookBody);

    const hookProng = new THREE.Mesh(
      new THREE.TorusGeometry(0.068, 0.024, 10, 20, Math.PI * 1.5),
      this.weatheredHookGoldMat
    );
    hookProng.position.y = -0.55;
    hookProng.rotation.z = Math.PI * 0.72;
    rescueHookGroup.add(hookProng);

    // 4. BONUS FOREGROUND HERO PROP: 'UNSTABLE COMPOUND' GLOWING BIO-CONTAINMENT POD!
    const podGroup = new THREE.Group();
    podGroup.position.set(-1.38, groundY + 0.22, 0.88);
    podGroup.rotation.y = 0.42;

    // Glowing chartreuse-green inner bio-core cylinder
    const bioCore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.15, 0.62, 20),
      this.limeBioCoreEmitMat
    );
    bioCore.rotation.z = Math.PI * 0.5;
    podGroup.add(bioCore);

    // Brushed-silver armored cage shell & X-straps
    for (const yBar of [-0.18, 0.18]) {
      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(0.68, 0.045, 0.34),
        this.brushedArmorSilverMat
      );
      rail.position.y = yBar;
      podGroup.add(rail);
    }
    for (const zFace of [-0.17, 0.17]) {
      for (const diag of [-1, 1]) {
        const xStrap = new THREE.Mesh(
          new THREE.BoxGeometry(0.58, 0.042, 0.025),
          this.brushedArmorSilverMat
        );
        xStrap.position.z = zFace;
        xStrap.rotation.z = diag * 0.48;
        podGroup.add(xStrap);
      }
    }
    // Dark corner shock bumpers + lime-green rotary end locks
    for (const xCap of [-0.35, 0.35]) {
      const bumper = new THREE.Mesh(
        new THREE.BoxGeometry(0.085, 0.42, 0.38),
        this.stealthCharcoalMat
      );
      bumper.position.x = xCap;
      podGroup.add(bumper);

      const lockDial = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.11, 0.04, 18),
        this.limeRescueGreenMat
      );
      lockDial.rotation.z = Math.PI * 0.5;
      lockDial.position.x = xCap + Math.sign(xCap) * 0.035;
      podGroup.add(lockDial);
    }
    root.add(podGroup);

    return (deploy: number, t: number) => {
      upperDeck.rotation.y = Math.sin(t * 0.36) * 0.24;
      const boomPitch = THREE.MathUtils.lerp(-0.46, -0.72, deploy);
      boomPivot.rotation.z = boomPitch;
      // Keep rescue hook vertical under gravity
      rescueHookGroup.rotation.z = -boomPitch;
      this.limeBioCoreEmitMat.emissiveIntensity = 2.4 + Math.sin(t * 3.2) * 0.65;
    };
  }

  // ===========================================================================
  // PROCEDURAL INDUSTRIAL STENCIL, HAZARD & TREAD TEXTURES
  // ===========================================================================
  private makeHazardStripeTexture(hexA: string, hexB: string): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = hexB;
    ctx.fillRect(0, 0, 256, 128);
    ctx.fillStyle = hexA;
    for (let x = -128; x < 384; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 128);
      ctx.lineTo(x + 24, 128);
      ctx.lineTo(x + 96, 0);
      ctx.lineTo(x + 72, 0);
      ctx.closePath();
      ctx.fill();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private makeRedBallast500Texture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#c82d26';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#f0ede6';
    for (let y = -128; y < 320; y += 36) {
      ctx.beginPath();
      ctx.moveTo(150, y);
      ctx.lineTo(256, y - 64);
      ctx.lineTo(256, y - 46);
      ctx.lineTo(150, y + 18);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#1f2126';
    ctx.fillRect(0, 0, 142, 256);
    ctx.fillStyle = '#df4538';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText('500TR', 18, 72);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private makeKodexMastTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 512;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#d47127';
    ctx.fillRect(0, 0, 256, 512);

    // Subtle industrial panel seams & grime
    ctx.strokeStyle = 'rgba(42,24,12,0.35)';
    ctx.lineWidth = 3;
    ctx.strokeRect(8, 8, 240, 496);

    // Left edge white hazard diagonal ticks
    ctx.fillStyle = '#eceef2';
    for (let y = 20; y < 490; y += 34) {
      ctx.beginPath();
      ctx.moveTo(8, y);
      ctx.lineTo(42, y - 16);
      ctx.lineTo(42, y - 4);
      ctx.lineTo(8, y + 12);
      ctx.closePath();
      ctx.fill();
    }

    // Bold vertical 'KODEX K04' stencil down right edge!
    ctx.save();
    ctx.translate(208, 256);
    ctx.rotate(Math.PI * 0.5);
    ctx.fillStyle = '#f1f3f7';
    ctx.font = '900 58px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('KODEX  K04', 0, 18);
    ctx.restore();

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private makeKodexFinK4Texture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#d4dae3';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#7b8391';
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, 240, 240);

    ctx.fillStyle = '#d47127';
    ctx.font = '900 108px sans-serif';
    ctx.fillText('K', 38, 128);

    ctx.strokeStyle = '#2566c8';
    ctx.lineWidth = 7;
    ctx.font = '900 104px sans-serif';
    ctx.strokeText('4', 126, 128);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private makeK500WeightTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#383c44';
    ctx.fillRect(0, 0, 128, 256);
    ctx.fillStyle = '#24272d';
    ctx.fillRect(0, 168, 128, 88);

    ctx.fillStyle = '#7c8492';
    ctx.font = '900 56px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('K', 64, 68);
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText('500', 64, 104);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private makeT9Cheek02Texture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 192;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#dfa92c';
    ctx.fillRect(0, 0, 256, 192);
    ctx.strokeStyle = '#8f6912';
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, 240, 176);

    ctx.fillStyle = '#1e2025';
    ctx.font = '900 92px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('02', 128, 118);
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('T9 HEAVY · KEEP CLEAR', 128, 158);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private makeDangerBeamTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#dfa92c';
    ctx.fillRect(0, 0, 512, 128);

    // Upper black/yellow hazard band
    ctx.fillStyle = '#1a1c20';
    for (let x = -32; x < 540; x += 36) {
      ctx.beginPath();
      ctx.moveTo(x, 42);
      ctx.lineTo(x + 18, 42);
      ctx.lineTo(x + 36, 0);
      ctx.lineTo(x + 18, 0);
      ctx.closePath();
      ctx.fill();
    }

    ctx.fillStyle = '#1b1d22';
    ctx.font = '900 34px sans-serif';
    ctx.fillText('DANGER', 84, 96);
    ctx.fillText('DANGER', 332, 96);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private makeMarsBoom500Texture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#e3e0d8';
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = '#9d9b95';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 504, 120);

    ctx.fillStyle = '#383b42';
    ctx.font = 'bold 34px monospace';
    ctx.fillText('500TR', 180, 76);
    ctx.fillStyle = '#c82d26';
    ctx.fillRect(156, 48, 12, 32);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private makeAlphaB1HeadTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#dedcd6';
    ctx.fillRect(0, 0, 256, 128);
    ctx.fillStyle = '#eab328';
    ctx.fillRect(24, 88, 148, 16);
    ctx.fillStyle = '#3b4048';
    ctx.font = '900 40px monospace';
    ctx.fillText('B1 · 700TR', 24, 62);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private makeCrawlerTreadTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#25282f';
    ctx.fillRect(0, 0, 128, 256);
    for (let y = 0; y < 256; y += 16) {
      ctx.fillStyle = '#3e434d';
      ctx.fillRect(4, y, 120, 9);
      ctx.fillStyle = '#78623c'; // subtle dried earth/rust wear on grouser bar edges
      ctx.fillRect(8, y + 6, 112, 2);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 4);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private makeWinchDrumTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 64;
    const ctx = c.getContext('2d')!;
    for (let x = 0; x < 256; x += 6) {
      ctx.fillStyle = x % 12 === 0 ? '#22252b' : '#6f7785';
      ctx.fillRect(x, 0, 4, 64);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }
}
