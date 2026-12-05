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

interface TieRodActuator {
  group: THREE.Group;
  barrelGroup: THREE.Group;
  rodGroup: THREE.Group;
  barrelLen: number;
  rodBaseLen: number;
}

export const CRANE_PROP_CATALOG: CranePropSpec[] = [
  {
    id: 'MAGNETIC_GANTRY_CRANE',
    index: 1,
    code: 'MAG-01',
    name: 'Overhead Dual-Rail Container Spreader Clamp Crane',
    category: 'Twin-Bogie Monorail, Arched Crossheads & Overhead Container Clamps',
    summary:
      'Twin overhead box rails, pillow-block hoist drums, 8 pulley-reeved steel cables, tie-rod slide-beams, and 4 sculpted downward-wrapping overhead container clamp grippers with ribbed friction pads & vertical guide lights.',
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
    name: 'Kodex K4 Internal-Hoist Beacon Tower Crane',
    category: 'Engineered Base Plinth, Internal Masthead & Single-Pulley Snatch Block',
    summary:
      'Custom engineered octagonal buttressed base plinth, X-braced KODEX mast, 24-tooth slewing gear, rounded internal-hoist masthead with K4 fin & jib catch, dual K 500 pods, and 1 single-plane triangle pulley snatch-block spreader.',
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
    name: '02 T9-Heavy Piston & Overhead Container Clamp Gantry',
    category: 'Flanged I-Beam Bogies, Tie-Rod Dampers & Sculpted Container Clamps',
    summary:
      'Ceiling I-beam straddled by 8 flanged bogie wheels on a CAT-yellow 02 bridge, 3 flanged hydraulic rams, 4 tie-rod dampers, and sculpted beveled crosshead arches with 4 inward-clamping downward container jaws.',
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
    name: 'Mars 500TR Continuous-Reeved Pedestal Crane',
    category: 'Engineered Base, Continuous Helical 6-Part Reeving & Aux Whip Hook',
    summary:
      'Engineered octagonal plinth, flush planetary winches, welded boom-heel fairlead gantry, unified 3-sheave + rooster nose head, continuous unbroken helical-reeved 6-part hook block with groove wraps, and auxiliary overhaul ball.',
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
    category: 'Kingpin Clevis Outriggers, FOPS Roll-Cage, Winch Pulleys & Bio-Pod',
    summary:
      'Bogie-detailed crawler tracks, FOPS-caged lime cab, 4 kingpin-clevis wishbone legs with tie-rod rams & ribbed adsorption pads, valve manifold gauges, drag-chain B1 boom, 4-fall rescue pulley block, nose claw, and hazmat pod.',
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
  public readonly brassFittingMat: THREE.MeshStandardMaterial;
  public readonly wiperSealTealMat: THREE.MeshStandardMaterial;
  public readonly rubberHoseMat: THREE.MeshStandardMaterial;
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
  public readonly emeraldLockEmitMat: THREE.MeshStandardMaterial;
  public readonly whiteMagFluxEmitMat: THREE.MeshStandardMaterial;
  public readonly amberWorkLightEmitMat: THREE.MeshStandardMaterial;
  public readonly limeBioCoreEmitMat: THREE.MeshStandardMaterial;
  private emitMicroBolts = true;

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
    this.brassFittingMat = new THREE.MeshStandardMaterial({
      color: 0xd4a442,
      roughness: 0.26,
      metalness: 0.88,
    });
    this.wiperSealTealMat = new THREE.MeshStandardMaterial({
      color: 0x1d849b,
      roughness: 0.35,
      metalness: 0.22,
    });
    this.rubberHoseMat = new THREE.MeshStandardMaterial({
      color: 0x15171b,
      roughness: 0.76,
      metalness: 0.16,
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
    this.emeraldLockEmitMat = new THREE.MeshStandardMaterial({
      color: 0x52ff9a,
      emissive: new THREE.Color(0x1ce876),
      emissiveIntensity: 3.1,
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

  public createCrane(id: CranePropId, includeMicroBolts = true): BuiltCraneProp {
    this.emitMicroBolts = includeMicroBolts;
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
  // PRECISION MECHANICAL ENGINEERING HARDWARE HELPERS
  // (Bolted Clevis Brackets, Gussets, Pillow-Blocks, Grooved Pulleys & Tie-Rod Hydraulics)
  // ===========================================================================

  /** Adds a 6-sided machined hex bolt + washer collar oriented along +Y in local space */
  private makeHexBolt(radius = 0.011, height = 0.012): THREE.Group {
    const g = new THREE.Group();
    if (!this.emitMicroBolts) return g;
    const washer = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 1.38, radius * 1.38, height * 0.28, 8),
      this.brushedArmorSilverMat
    );
    washer.position.y = height * 0.14;
    g.add(washer);

    const head = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius, height * 0.78, 6),
      this.chromePistonMat
    );
    head.position.y = height * 0.62;
    g.add(head);
    return g;
  }

  /**
   * Type 1 Engineering Bracket: Twin-Ear Bolted Clevis Pin Bracket
   * Base plate with 4 corner hex bolts, twin standing ear lugs (+Y), machined bore bosses,
   * hardened cross-pin (along Z), and cotter retaining end-caps.
   */
  private createTwinEarClevisBracket(
    widthX = 0.09,
    earHeightY = 0.075,
    spanZ = 0.08,
    plateMat?: THREE.Material
  ): THREE.Group {
    const mat = plateMat || this.gunmetalFrameMat;
    const g = new THREE.Group();

    const baseThick = 0.014;
    const basePlate = new THREE.Mesh(
      new THREE.BoxGeometry(widthX, baseThick, spanZ + 0.036),
      mat
    );
    basePlate.position.y = baseThick * 0.5;
    g.add(basePlate);

    for (const bx of [-widthX * 0.34, widthX * 0.34]) {
      for (const bz of [-(spanZ * 0.5 + 0.008), spanZ * 0.5 + 0.008]) {
        const bolt = this.makeHexBolt(0.0075, 0.009);
        bolt.position.set(bx, baseThick, bz);
        g.add(bolt);
      }
    }

    const earThick = 0.013;
    const pinY = baseThick + earHeightY * 0.72;
    for (const zSide of [-1, 1]) {
      const zPos = zSide * (spanZ * 0.5 - earThick * 0.5);
      const ear = new THREE.Mesh(
        new THREE.BoxGeometry(widthX * 0.72, earHeightY * 0.76, earThick),
        mat
      );
      ear.position.set(0, baseThick + earHeightY * 0.38, zPos);
      g.add(ear);

      const crown = new THREE.Mesh(
        new THREE.CylinderGeometry(widthX * 0.36, widthX * 0.36, earThick, 14),
        mat
      );
      crown.rotation.x = Math.PI * 0.5;
      crown.position.set(0, pinY, zPos);
      g.add(crown);

      const boss = new THREE.Mesh(
        new THREE.CylinderGeometry(widthX * 0.2, widthX * 0.2, earThick + 0.006, 12),
        this.brushedArmorSilverMat
      );
      boss.rotation.x = Math.PI * 0.5;
      boss.position.set(0, pinY, zPos);
      g.add(boss);
    }

    const pin = new THREE.Mesh(
      new THREE.CylinderGeometry(widthX * 0.12, widthX * 0.12, spanZ + 0.028, 12),
      this.chromePistonMat
    );
    pin.rotation.x = Math.PI * 0.5;
    pin.position.set(0, pinY, 0);
    g.add(pin);

    for (const zCap of [-1, 1]) {
      const keeper = new THREE.Mesh(
        new THREE.CylinderGeometry(widthX * 0.16, widthX * 0.16, 0.006, 8),
        this.brassFittingMat
      );
      keeper.rotation.x = Math.PI * 0.5;
      keeper.position.set(0, pinY, zCap * (spanZ * 0.5 + 0.015));
      g.add(keeper);
    }

    return g;
  }

  /**
   * Type 2 Engineering Bracket: Bolted L-Angle Gusset Bracket
   * Joins perpendicular structural beams with 2 bolted flange legs + triangular stiffener web.
   */
  private createBoltedGussetBracket(
    legLen = 0.095,
    widthZ = 0.075,
    mat?: THREE.Material
  ): THREE.Group {
    const m = mat || this.brushedArmorSilverMat;
    const g = new THREE.Group();
    const thick = 0.012;

    const horizPlate = new THREE.Mesh(new THREE.BoxGeometry(legLen, thick, widthZ), m);
    horizPlate.position.set(legLen * 0.5, thick * 0.5, 0);
    g.add(horizPlate);

    const vertPlate = new THREE.Mesh(new THREE.BoxGeometry(thick, legLen, widthZ), m);
    vertPlate.position.set(thick * 0.5, legLen * 0.5, 0);
    g.add(vertPlate);

    // Diagonal gusset rib web
    for (const zRib of [-widthZ * 0.34, widthZ * 0.34]) {
      const rib = new THREE.Mesh(
        new THREE.BoxGeometry(legLen * 0.92, legLen * 0.24, 0.009),
        this.gunmetalFrameMat
      );
      rib.position.set(legLen * 0.42, legLen * 0.42, zRib);
      rib.rotation.z = -Math.PI * 0.25;
      g.add(rib);
    }

    // Hex bolts on both legs
    for (const zB of [-widthZ * 0.28, widthZ * 0.28]) {
      const b1 = this.makeHexBolt(0.007, 0.009);
      b1.position.set(legLen * 0.72, thick, zB);
      g.add(b1);

      const b2 = this.makeHexBolt(0.007, 0.009);
      b2.rotation.z = -Math.PI * 0.5;
      b2.position.set(thick, legLen * 0.72, zB);
      g.add(b2);
    }

    return g;
  }

  /**
   * Type 3 Engineering Bracket: Split-Cap Pillow-Block Bearing Housing
   * Holds winch drums, pulley shafts, and linear guide rods with 4 cap screws + grease nipple.
   */
  private createPillowBlockBracket(
    boreRadius = 0.032,
    thicknessZ = 0.046,
    mat?: THREE.Material
  ): THREE.Group {
    const m = mat || this.gunmetalFrameMat;
    const g = new THREE.Group();
    const footW = boreRadius * 4.4;
    const footH = boreRadius * 0.65;

    const foot = new THREE.Mesh(new THREE.BoxGeometry(footW, footH, thicknessZ * 1.15), m);
    foot.position.y = footH * 0.5;
    g.add(foot);

    for (const sx of [-footW * 0.38, footW * 0.38]) {
      const bolt = this.makeHexBolt(boreRadius * 0.22, boreRadius * 0.28);
      bolt.position.set(sx, footH, 0);
      g.add(bolt);
    }

    const saddleY = footH + boreRadius * 1.15;
    const housing = new THREE.Mesh(
      new THREE.CylinderGeometry(boreRadius * 1.55, boreRadius * 1.65, thicknessZ, 16),
      m
    );
    housing.rotation.x = Math.PI * 0.5;
    housing.position.y = saddleY;
    g.add(housing);

    const brassRace = new THREE.Mesh(
      new THREE.CylinderGeometry(boreRadius * 1.14, boreRadius * 1.14, thicknessZ + 0.006, 14),
      this.brassFittingMat
    );
    brassRace.rotation.x = Math.PI * 0.5;
    brassRace.position.y = saddleY;
    g.add(brassRace);

    const shaftStub = new THREE.Mesh(
      new THREE.CylinderGeometry(boreRadius * 0.85, boreRadius * 0.85, thicknessZ + 0.016, 12),
      this.chromePistonMat
    );
    shaftStub.rotation.x = Math.PI * 0.5;
    shaftStub.position.y = saddleY;
    g.add(shaftStub);

    return g;
  }

  /**
   * Type 4 Engineering Bracket: Multi-Bolt Splice Plate with Perimeter Hex Fasteners
   */
  private createBoltedSplicePlate(
    wX: number,
    hY: number,
    thickZ = 0.012,
    cols = 3,
    rows = 2,
    mat?: THREE.Material
  ): THREE.Group {
    const g = new THREE.Group();
    const plate = new THREE.Mesh(
      new THREE.BoxGeometry(wX, hY, thickZ),
      mat || this.brushedArmorSilverMat
    );
    g.add(plate);

    for (let r = 0; r < rows; r++) {
      const py = rows === 1 ? 0 : THREE.MathUtils.lerp(-hY * 0.32, hY * 0.32, r / (rows - 1));
      for (let c = 0; c < cols; c++) {
        const px = cols === 1 ? 0 : THREE.MathUtils.lerp(-wX * 0.36, wX * 0.36, c / (cols - 1));
        const bolt = this.makeHexBolt(Math.min(wX, hY) * 0.085, 0.009);
        bolt.rotation.x = Math.PI * 0.5;
        bolt.position.set(px, py, thickZ * 0.5);
        g.add(bolt);
      }
    }
    return g;
  }

  /**
   * Grooved Wire-Rope Pulley Sheave (axis along Z):
   * Outer flanges + deeper recessed brass/steel rope groove + bolted hub + axle pin.
   */
  private createGroovedPulleySheave(
    outerRadius = 0.068,
    widthZ = 0.032,
    rimMat?: THREE.Material
  ): THREE.Group {
    const g = new THREE.Group();
    const m = rimMat || this.brassFittingMat;

    // Left & right cheek rims forming the V/U wire groove
    for (const zSide of [-1, 1]) {
      const flange = new THREE.Mesh(
        new THREE.CylinderGeometry(outerRadius, outerRadius, widthZ * 0.24, 20),
        m
      );
      flange.rotation.x = Math.PI * 0.5;
      flange.position.z = zSide * (widthZ * 0.38);
      g.add(flange);
    }

    // Recessed inner rope-groove root cylinder
    const grooveCore = new THREE.Mesh(
      new THREE.CylinderGeometry(outerRadius * 0.78, outerRadius * 0.78, widthZ * 0.56, 20),
      this.stealthCharcoalMat
    );
    grooveCore.rotation.x = Math.PI * 0.5;
    g.add(grooveCore);

    // Center bearing hub + grease cap
    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(outerRadius * 0.36, outerRadius * 0.36, widthZ * 1.18, 14),
      this.chromePistonMat
    );
    hub.rotation.x = Math.PI * 0.5;
    g.add(hub);

    return g;
  }

  /**
   * Realistic Tie-Rod Hydraulic Cylinder Assembly:
   * - Rear forged clevis eye + square rear cap gland
   * - Honed cylinder barrel + 4 external chrome steel tie-rods with hex locknuts
   * - Front square head gland + stepped teal polyurethane wiper seal + 2 brass 90° JIC fluid ports
   * - Hard-chrome telescoping piston rod + jam nut + forged rod-end eye clevis
   */
  private createTieRodHydraulicActuator(
    barrelRadius: number,
    barrelLen: number,
    rodBaseLen: number,
    barrelPaintMat?: THREE.Material
  ): TieRodActuator {
    const group = new THREE.Group();
    const barrelGroup = new THREE.Group();
    const rodGroup = new THREE.Group();
    group.add(barrelGroup);
    group.add(rodGroup);

    const bMat = barrelPaintMat || this.darkIronMat;
    const glandW = barrelRadius * 2.35;
    const glandH = Math.max(0.018, barrelLen * 0.11);

    // Rear forged eye lug at y = 0
    const rearEye = new THREE.Mesh(
      new THREE.CylinderGeometry(barrelRadius * 0.72, barrelRadius * 0.72, barrelRadius * 1.2, 14),
      this.gunmetalFrameMat
    );
    rearEye.rotation.x = Math.PI * 0.5;
    barrelGroup.add(rearEye);

    // Main barrel centered at y = barrelLen * 0.5 + barrelRadius * 0.6
    const yStart = barrelRadius * 0.65;
    const barrelMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(barrelRadius, barrelRadius, barrelLen, 18),
      bMat
    );
    barrelMesh.position.y = yStart + barrelLen * 0.5;
    barrelGroup.add(barrelMesh);

    // Rear & Front machined square tie-rod glands
    for (const gy of [yStart + glandH * 0.5, yStart + barrelLen - glandH * 0.5]) {
      const gland = new THREE.Mesh(
        new THREE.BoxGeometry(glandW, glandH, glandW),
        this.gunmetalFrameMat
      );
      gland.position.y = gy;
      barrelGroup.add(gland);
    }

    // 4 External steel tie-rods + front hex tie-nuts
    const tieOff = glandW * 0.39;
    const tieR = Math.max(0.0028, barrelRadius * 0.11);
    for (const tx of [-tieOff, tieOff]) {
      for (const tz of [-tieOff, tieOff]) {
        const tieRod = new THREE.Mesh(
          new THREE.CylinderGeometry(tieR, tieR, barrelLen + glandH * 0.35, 6),
          this.chromePistonMat
        );
        tieRod.position.set(tx, yStart + barrelLen * 0.5, tz);
        barrelGroup.add(tieRod);
      }
    }

    // Stepped bronze bushing + teal polyurethane rod wiper seal at front nose
    const wiper = new THREE.Mesh(
      new THREE.CylinderGeometry(barrelRadius * 0.72, barrelRadius * 0.78, glandH * 0.55, 14),
      this.wiperSealTealMat
    );
    wiper.position.y = yStart + barrelLen + glandH * 0.25;
    barrelGroup.add(wiper);

    // Dual brass 90-degree JIC hydraulic fluid port fittings
    for (const py of [yStart + glandH * 1.25, yStart + barrelLen - glandH * 1.25]) {
      const port = new THREE.Mesh(
        new THREE.CylinderGeometry(barrelRadius * 0.24, barrelRadius * 0.24, barrelRadius * 0.85, 8),
        this.brassFittingMat
      );
      port.rotation.z = Math.PI * 0.5;
      port.position.set(barrelRadius * 1.18, py, 0);
      barrelGroup.add(port);
    }

    // Telescoping hard-chrome piston rod (anchored at rod-end eye y = 0, extending -Y into barrel)
    const rodR = barrelRadius * 0.56;
    const rodMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(rodR, rodR, rodBaseLen, 14),
      this.chromePistonMat
    );
    rodMesh.position.y = -rodBaseLen * 0.5 - barrelRadius * 0.55;
    rodGroup.add(rodMesh);

    const jamNut = new THREE.Mesh(
      new THREE.CylinderGeometry(rodR * 1.38, rodR * 1.38, rodR * 0.65, 6),
      this.brassFittingMat
    );
    jamNut.position.y = -barrelRadius * 0.72;
    rodGroup.add(jamNut);

    const frontEye = new THREE.Mesh(
      new THREE.CylinderGeometry(barrelRadius * 0.68, barrelRadius * 0.68, barrelRadius * 1.15, 14),
      this.gunmetalFrameMat
    );
    frontEye.rotation.x = Math.PI * 0.5;
    rodGroup.add(frontEye);

    return { group, barrelGroup, rodGroup, barrelLen, rodBaseLen };
  }

  /** Dynamically aims & telescopes a Tie-Rod Hydraulic Actuator between local points pA and pB */
  private updateTieRodHydraulicActuator(
    act: TieRodActuator,
    pA: THREE.Vector3,
    pB: THREE.Vector3
  ): void {
    const delta = pB.clone().sub(pA);
    const dist = Math.max(0.05, delta.length());
    const dir = delta.multiplyScalar(1 / dist);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);

    act.barrelGroup.position.copy(pA);
    act.barrelGroup.quaternion.copy(q);

    act.rodGroup.position.copy(pB);
    act.rodGroup.quaternion.copy(q);
    const neededRod = Math.max(0.15, dist - act.barrelLen * 0.72);
    act.rodGroup.scale.set(1, neededRod / act.rodBaseLen, 1);
  }

  /** Builds a smooth flexible braided rubber hydraulic hose loop between 3-4 control points */
  private createHydraulicHose(points: THREE.Vector3[], radius = 0.0085): THREE.Mesh {
    const curve = new THREE.CatmullRomCurve3(points);
    const geo = new THREE.TubeGeometry(curve, 18, radius, 8, false);
    return new THREE.Mesh(geo, this.rubberHoseMat);
  }

  /** Positions & stretches a unit-height (1.0m along Y) cylinder cleanly between pA and pB */
  private placeSpanningWire(mesh: THREE.Mesh, pA: THREE.Vector3, pB: THREE.Vector3): void {
    const d = pB.clone().sub(pA);
    const len = Math.max(0.005, d.length());
    mesh.scale.set(1, len, 1);
    mesh.position.copy(pA).addScaledVector(d, 0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  }

  /**
   * Custom Engineered Octagonal Cruciform Crane Base Foundation Plinth
   * (Bottom sits 100% flush at y = 0; top deck at y = height)
   */
  private createEngineeredCraneFoundation(outerRadius = 0.68, height = 0.14): THREE.Group {
    const g = new THREE.Group();
    const hazardMat = new THREE.MeshStandardMaterial({
      map: this.yellowBlackHazardMap,
      roughness: 0.46,
      metalness: 0.28,
    });

    // Chamfered octagonal base slab (ExtrudeGeometry)
    const octShape = new THREE.Shape();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const px = Math.cos(a) * outerRadius;
      const py = Math.sin(a) * outerRadius;
      if (i === 0) octShape.moveTo(px, py);
      else octShape.lineTo(px, py);
    }
    octShape.closePath();

    const slabGeo = new THREE.ExtrudeGeometry(octShape, {
      depth: height * 0.55,
      bevelEnabled: true,
      bevelThickness: 0.014,
      bevelSize: 0.018,
      bevelSegments: 3,
    });
    slabGeo.rotateX(-Math.PI * 0.5);
    slabGeo.translate(0, 0.014, 0);
    const slabMesh = new THREE.Mesh(slabGeo, this.stealthCharcoalMat);
    g.add(slabMesh);

    // Raised machined central steel bearing pedestal ring
    const plinthDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(outerRadius * 0.72, outerRadius * 0.78, height * 0.45, 24),
      this.gunmetalFrameMat
    );
    plinthDisc.position.y = height * 0.775;
    g.add(plinthDisc);

    // 4 Sculpted Tapered Cruciform Outrigger Buttress Webs + Anchor Studs
    const webShape = new THREE.Shape();
    webShape.moveTo(0, 0);
    webShape.lineTo(outerRadius * 0.34, 0);
    webShape.lineTo(outerRadius * 0.12, height * 0.52);
    webShape.lineTo(0, height * 0.52);
    webShape.closePath();
    const webGeo = new THREE.ExtrudeGeometry(webShape, {
      depth: 0.048,
      bevelEnabled: true,
      bevelThickness: 0.006,
      bevelSize: 0.006,
      bevelSegments: 2,
    });
    webGeo.translate(0, 0, -0.024);

    for (let k = 0; k < 4; k++) {
      const ang = (k / 4) * Math.PI * 2;
      const buttress = new THREE.Mesh(webGeo, this.brushedArmorSilverMat);
      buttress.rotation.y = ang;
      buttress.position.set(
        Math.cos(ang) * outerRadius * 0.62,
        height * 0.46,
        -Math.sin(ang) * outerRadius * 0.62
      );
      g.add(buttress);

      // Safety hazard toe-bumper strips on the 4 cardinal octant faces
      const curb = new THREE.Mesh(
        new THREE.BoxGeometry(outerRadius * 0.58, 0.036, 0.022),
        hazardMat
      );
      curb.rotation.y = ang + Math.PI * 0.5;
      curb.position.set(
        Math.cos(ang + Math.PI * 0.25) * outerRadius * 0.93,
        0.026,
        -Math.sin(ang + Math.PI * 0.25) * outerRadius * 0.93
      );
      g.add(curb);
    }

    for (let b = 0; b < 8; b++) {
      const ba = (b / 8) * Math.PI * 2 + Math.PI / 8;
      const bolt = this.makeHexBolt(0.012, 0.018);
      bolt.position.set(
        Math.cos(ba) * outerRadius * 0.84,
        height * 0.56,
        Math.sin(ba) * outerRadius * 0.84
      );
      g.add(bolt);
    }

    return g;
  }

  /**
   * Sculpted Bevel-Extruded Overhead Container Spreader Clamp Arm (modeled after 9c55f99c...jpg):
   * Hangs downward (-Y) from pivot (0,0,0) at outer end (xSign) and hooks INWARD toward X=0
   * to clamp cargo containers cleanly from above & both sides!
   */
  private createSculptedDownwardClampArm(
    xSign: number,
    armHeight = 0.28,
    jawMat?: THREE.Material,
    emitMat?: THREE.Material
  ): THREE.Group {
    const g = new THREE.Group();

    // Smooth chamfered C-hook side profile in XY plane (pivot at 0,0)
    const s = new THREE.Shape();
    const dir = xSign; // +1 on right end (hooks toward -X), -1 on left end (hooks toward +X)
    s.moveTo(-dir * 0.036, 0.028);
    s.lineTo(dir * 0.046, 0.024);
    s.lineTo(dir * 0.056, -armHeight * 0.45);
    s.lineTo(dir * 0.028, -armHeight * 0.96);
    s.lineTo(-dir * 0.058, -armHeight * 1.04); // Inward container bottom hook toe!
    s.lineTo(-dir * 0.064, -armHeight * 0.86);
    s.lineTo(-dir * 0.018, -armHeight * 0.76); // Crisp inner container corner pocket!
    s.lineTo(-dir * 0.018, -armHeight * 0.12);
    s.closePath();

    const jawGeo = new THREE.ExtrudeGeometry(s, {
      depth: 0.064,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.007,
      bevelSegments: 3,
    });
    jawGeo.translate(0, 0, -0.032);
    const jawMesh = new THREE.Mesh(jawGeo, jawMat || this.safetyYellowMat);
    g.add(jawMesh);

    // Hardened through-pivot axle pin at (0, 0, 0)
    const pivotPin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.016, 0.092, 14),
      this.chromePistonMat
    );
    pivotPin.rotation.x = Math.PI * 0.5;
    g.add(pivotPin);

    // Ribbed dark high-friction urethane/magnetic inward clamp pad facing X = 0
    const clampPad = new THREE.Mesh(
      new THREE.BoxGeometry(0.014, armHeight * 0.48, 0.058),
      this.stealthCharcoalMat
    );
    clampPad.position.set(-dir * 0.023, -armHeight * 0.44, 0);
    g.add(clampPad);

    // Recessed glowing vertical guide light strip along beveled inner-side edge!
    const guideLight = new THREE.Mesh(
      new THREE.BoxGeometry(0.012, armHeight * 0.36, 0.026),
      emitMat || this.amberWorkLightEmitMat
    );
    guideLight.position.set(-dir * 0.026, -armHeight * 0.44, 0);
    g.add(guideLight);

    // Dark forged hardened toe cap at bottom hook tip
    const toeCap = new THREE.Mesh(
      new THREE.BoxGeometry(0.052, 0.034, 0.068),
      this.stealthCharcoalMat
    );
    toeCap.position.set(-dir * 0.038, -armHeight * 0.95, 0);
    g.add(toeCap);

    return g;
  }

  // ===========================================================================
  // #01 — OVERHEAD DUAL-RAIL ELECTRO-MECHANICAL GRIPPER CRANE (MAG-01)
  // Upgraded with:
  // - Bolted splice plates & L-gusset brackets across rails, bogies, and spreader
  // - Pillow-block bearing mounts on both grooved Lebus hoist drums
  // - Pulley-reeved clevis towers with bolted foot flanges
  // - Dual tie-rod hydraulic extension cylinders + hydraulic hoses driving slide-beams
  // - 4 Articulated 4-Bar Mechanical Freight Grippers (opposing forged jaws, serrated
  //   carbide teeth, tie-rod clamp rams, bolted clevis knuckles, & recessed flux palms!)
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

    // 1. OVERHEAD INVERTED-U MONORAIL BOX GIRDER + BOLTED SPLICE PLATES & GUSSETS
    const girderGroup = new THREE.Group();
    girderGroup.position.y = girderY;

    const topDeck = new THREE.Mesh(
      new THREE.BoxGeometry(railLen, 0.12, 0.92),
      this.stealthCharcoalMat
    );
    topDeck.position.y = 0.22;
    girderGroup.add(topDeck);

    // Top ceiling hanger clevis brackets with anchor bolts
    for (const xMount of [-1.05, 0, 1.05]) {
      for (const zMount of [-0.32, 0.32]) {
        const topClevis = this.createTwinEarClevisBracket(0.11, 0.085, 0.09, this.gunmetalFrameMat);
        topClevis.position.set(xMount, 0.28, zMount);
        girderGroup.add(topClevis);
      }
    }

    for (const zSign of [-1, 1]) {
      const sideWall = new THREE.Mesh(
        new THREE.BoxGeometry(railLen, 0.44, 0.16),
        this.stealthCharcoalMat
      );
      sideWall.position.set(0, 0.04, zSign * 0.39);
      girderGroup.add(sideWall);

      // Center bolted web splice plate joining left/right rail halves
      const centerSplice = this.createBoltedSplicePlate(0.18, 0.28, 0.016, 3, 3);
      centerSplice.position.set(0, 0.04, zSign * 0.475);
      if (zSign < 0) centerSplice.rotation.y = Math.PI;
      girderGroup.add(centerSplice);

      const bottomLip = new THREE.Mesh(
        new THREE.BoxGeometry(railLen, 0.06, 0.22),
        this.darkIronMat
      );
      bottomLip.position.set(0, -0.18, zSign * 0.35);
      girderGroup.add(bottomLip);

      // Segmented brushed-silver side armor trim bars + bolted end brackets
      for (const xSeg of [-railLen * 0.27, railLen * 0.27]) {
        const silverBar = new THREE.Mesh(
          new THREE.BoxGeometry(railLen * 0.38, 0.068, 0.018),
          this.brushedArmorSilverMat
        );
        silverBar.position.set(xSeg, 0.04, zSign * 0.474);
        girderGroup.add(silverBar);

        for (const eSign of [-1, 1]) {
          const endPlate = this.createBoltedSplicePlate(0.055, 0.075, 0.022, 1, 2, this.gunmetalFrameMat);
          endPlate.position.set(xSeg + eSign * (railLen * 0.19), 0.04, zSign * 0.478);
          if (zSign < 0) endPlate.rotation.y = Math.PI;
          girderGroup.add(endPlate);
        }
      }

      // Paired cooling louver slits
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

      // Heavy bolted end-stop hydraulic rail buffers
      for (const xEnd of [-railLen * 0.5 + 0.04, railLen * 0.5 - 0.04]) {
        const gusset = this.createBoltedGussetBracket(0.11, 0.09, this.brushedArmorSilverMat);
        gusset.position.set(
          xEnd,
          0.16,
          zSign * 0.31
        );
        gusset.rotation.z = xEnd < 0 ? -Math.PI * 0.5 : Math.PI;
        girderGroup.add(gusset);
      }
    }

    root.add(girderGroup);

    // 2. UNDERSLUNG TWIN-BOGIE WINCH TROLLEY WITH PILLOW-BLOCK DRUM BEARINGS
    const trolleyGroup = new THREE.Group();
    trolleyGroup.position.set(0, girderY - 0.32, 0);

    const trolleyCore = new THREE.Mesh(
      new THREE.BoxGeometry(1.16, 0.26, 0.68),
      this.darkIronMat
    );
    trolleyCore.position.y = 0.04;
    trolleyGroup.add(trolleyCore);

    for (const xBogie of [-0.36, 0.36]) {
      // Grooved Lebus hoist drum + bolted split-cap pillow-block bearings at both ends!
      const drum = new THREE.Mesh(
        new THREE.CylinderGeometry(0.078, 0.078, 0.52, 26),
        drumMat
      );
      drum.rotation.x = Math.PI * 0.5;
      drum.position.set(xBogie, -0.11, 0);
      trolleyGroup.add(drum);

      for (const zBrg of [-0.28, 0.28]) {
        const pb = this.createPillowBlockBracket(0.028, 0.042, this.brushedArmorSilverMat);
        pb.rotation.z = Math.PI;
        pb.position.set(xBogie, -0.05, zBrg);
        trolleyGroup.add(pb);
      }

      for (const zSign of [-1, 1]) {
        const cheek = new THREE.Group();
        cheek.position.set(xBogie, -0.02, zSign * 0.41);

        const armorPlate = new THREE.Mesh(
          new THREE.BoxGeometry(0.28, 0.32, 0.085),
          this.brushedArmorSilverMat
        );
        cheek.add(armorPlate);

        // Bolted cheek-to-trolley gusset bracket
        const cheekBracket = this.createBoltedSplicePlate(0.24, 0.065, 0.016, 4, 1, this.gunmetalFrameMat);
        cheekBracket.position.set(0, -0.04, zSign * 0.046);
        if (zSign < 0) cheekBracket.rotation.y = Math.PI;
        cheek.add(cheekBracket);

        // Bogie steel runner wheels riding inside rail lip
        for (const wx of [-0.085, 0.085]) {
          const wheel = this.createGroovedPulleySheave(0.048, 0.032, this.chromePistonMat);
          wheel.position.set(wx, 0.16, -zSign * 0.055);
          cheek.add(wheel);
        }

        for (let r = 0; r < 2; r++) {
          for (let c = -1; c <= 1; c++) {
            const hole = new THREE.Mesh(
              new THREE.CylinderGeometry(0.011, 0.011, 0.09, 10),
              new THREE.MeshBasicMaterial({ color: 0x0d0f13 })
            );
            hole.rotation.x = Math.PI * 0.5;
            hole.position.set(c * 0.036, 0.09 + r * 0.03, 0);
            cheek.add(hole);
          }
        }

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

    // Center hydraulic power-pack manifold + twin tie-rod trolley drive cylinders
    const trolleyManifold = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.12, 0.34),
      this.gunmetalFrameMat
    );
    trolleyManifold.position.set(0, -0.11, 0);
    trolleyGroup.add(trolleyManifold);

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

    root.add(trolleyGroup);

    // 3. SUSPENDED 8-CABLE PULLEY-REEVED SPREADER + TIE-ROD HYDRAULICS + 4 ARTICULATED GRIPPERS
    const spreaderGroup = new THREE.Group();
    trolleyGroup.add(spreaderGroup);

    const bellyPod = new THREE.Mesh(
      new THREE.BoxGeometry(0.94, 0.18, 0.28),
      this.stealthCharcoalMat
    );
    bellyPod.position.y = -0.06;
    spreaderGroup.add(bellyPod);

    for (const zSign of [-1, 1]) {
      const sideHazard = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.058), hazardMat);
      sideHazard.position.set(0, -0.01, zSign * 0.142);
      if (zSign < 0) sideHazard.rotation.y = Math.PI;
      spreaderGroup.add(sideHazard);

      // Bolted structural tie-rod collars holding upper spreader guide bars
      for (const xCollar of [-0.42, 0, 0.42]) {
        const pb = this.createPillowBlockBracket(0.018, 0.03, this.gunmetalFrameMat);
        pb.position.set(xCollar, 0.03, zSign * 0.095);
        spreaderGroup.add(pb);
      }

      const tieBar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.015, 0.015, 0.9, 14),
        this.chromePistonMat
      );
      tieBar.rotation.z = Math.PI * 0.5;
      tieBar.position.set(0, 0.068, zSign * 0.095);
      spreaderGroup.add(tieBar);
    }

    // 4 Bolted Pulley-Sheave Suspension Towers + 8 Taut Vertical Hoist Cables
    const cableDefs: Array<{ mesh: THREE.Mesh; x: number; z: number }> = [];
    for (const xTower of [-0.36, 0.36]) {
      for (const zTower of [-0.115, 0.115]) {
        // Bolted foot flange bracket anchoring tower to bellyPod
        const baseFlange = new THREE.Mesh(
          new THREE.BoxGeometry(0.2, 0.018, 0.068),
          this.gunmetalFrameMat
        );
        baseFlange.position.set(xTower, 0.039, zTower);
        spreaderGroup.add(baseFlange);

        for (const bx of [-0.078, 0.078]) {
          const bolt = this.makeHexBolt(0.007, 0.009);
          bolt.position.set(xTower + bx, 0.048, zTower);
          spreaderGroup.add(bolt);
        }

        // Twin cheek plates housing 2 grooved pulley sheaves
        for (const zCheek of [-0.02, 0.02]) {
          const cheekPlate = new THREE.Mesh(
            new THREE.BoxGeometry(0.165, 0.16, 0.01),
            this.brushedArmorSilverMat
          );
          cheekPlate.position.set(xTower, 0.125, zTower + zCheek);
          spreaderGroup.add(cheekPlate);
        }

        const sheave = this.createGroovedPulleySheave(0.042, 0.028, this.brassFittingMat);
        sheave.position.set(xTower, 0.185, zTower);
        spreaderGroup.add(sheave);

        // Two falls of steel cable wrapping tangentially off left & right sides of the grooved sheave!
        for (const xSub of [-0.038, 0.038]) {
          const cable = new THREE.Mesh(
            new THREE.CylinderGeometry(0.0045, 0.0045, 1.0, 8),
            this.steelWireMat
          );
          spreaderGroup.add(cable);
          cableDefs.push({ mesh: cable, x: xTower + xSub, z: zTower });
        }
      }
    }

    // Dual Tie-Rod Hydraulic Extension Cylinders on front & back of bellyPod driving slide-beams!
    const slideActuators: Array<{ act: TieRodActuator; xSign: number; zSide: number }> = [];
    for (const xSign of [-1, 1]) {
      for (const zSide of [-1, 1]) {
        const rearClevis = this.createTwinEarClevisBracket(0.055, 0.048, 0.048, this.gunmetalFrameMat);
        rearClevis.rotation.x = zSide > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
        rearClevis.position.set(xSign * 0.06, -0.09, zSide * 0.14);
        spreaderGroup.add(rearClevis);

        const act = this.createTieRodHydraulicActuator(0.021, 0.34, 0.34, this.kodexBlueMat);
        spreaderGroup.add(act.group);
        slideActuators.push({ act, xSign, zSide });
      }
    }

    // Telescoping Slide-Beams + Sculpted Arched Crossheads + 4 Downward Container Clamp Grippers!
    interface DownwardClampRef {
      clampArm: THREE.Group;
      clampRam: TieRodActuator;
      xSign: number;
      zPos: number;
    }
    const slideArms: Array<{
      group: THREE.Group;
      sign: number;
      clamps: DownwardClampRef[];
    }> = [];

    for (const xSign of [-1, 1]) {
      const armGroup = new THREE.Group();
      const clamps: DownwardClampRef[] = [];

      const slideBeam = new THREE.Mesh(
        new THREE.BoxGeometry(0.62, 0.082, 0.14),
        this.stealthCharcoalMat
      );
      slideBeam.position.set(xSign * 0.25, -0.04, 0);
      armGroup.add(slideBeam);

      // Sculpted Bevel-Extruded Arched Crosshead Saddle (YZ profile extruded along X, seamless!)
      const archShape = new THREE.Shape();
      archShape.moveTo(-0.35, -0.085);
      archShape.lineTo(-0.35, 0.025);
      archShape.lineTo(-0.24, 0.075);
      archShape.lineTo(0.24, 0.075);
      archShape.lineTo(0.35, 0.025);
      archShape.lineTo(0.35, -0.085);
      archShape.lineTo(0.21, -0.085);
      archShape.lineTo(0.16, -0.035);
      archShape.lineTo(-0.16, -0.035);
      archShape.lineTo(-0.21, -0.085);
      archShape.closePath();

      const archGeo = new THREE.ExtrudeGeometry(archShape, {
        depth: 0.16,
        bevelEnabled: true,
        bevelThickness: 0.01,
        bevelSize: 0.008,
        bevelSegments: 3,
      });
      archGeo.rotateY(Math.PI * 0.5);
      archGeo.translate(xSign * 0.52 - 0.08, -0.02, 0);
      const crossHead = new THREE.Mesh(archGeo, this.brushedArmorSilverMat);
      armGroup.add(crossHead);

      // Rod-end clevis lugs on crossHead for the slide-beam hydraulic rams
      for (const zSide of [-1, 1]) {
        const rodLug = this.createTwinEarClevisBracket(0.05, 0.044, 0.045, this.gunmetalFrameMat);
        rodLug.rotation.z = xSign > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
        rodLug.position.set(xSign * 0.44, -0.07, zSide * 0.165);
        armGroup.add(rodLug);
      }

      const endHazard = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.052), hazardMat);
      endHazard.rotation.y = xSign > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      endHazard.position.set(xSign * 0.612, 0.015, 0);
      armGroup.add(endHazard);

      // 2 Sculpted Downward-Wrapping Overhead Container Clamp Arms per end (4 total, squeezing toward X=0!)
      for (const zSign of [-1, 1]) {
        const zClaw = zSign * 0.275;

        // Integrated twin-ear clevis pocket under crossHead corner
        const clevis = this.createTwinEarClevisBracket(0.09, 0.065, 0.098, this.gunmetalFrameMat);
        clevis.rotation.z = Math.PI;
        clevis.position.set(xSign * 0.535, -0.085, zClaw);
        armGroup.add(clevis);

        const clampArm = this.createSculptedDownwardClampArm(
          xSign,
          0.3,
          this.safetyYellowMat,
          this.whiteMagFluxEmitMat
        );
        clampArm.position.set(xSign * 0.545, -0.132, zClaw);
        armGroup.add(clampArm);

        // Compact Tie-Rod Hydraulic Clamp Cylinder tucked cleanly under slideBeam -> clamp arm!
        const clampRam = this.createTieRodHydraulicActuator(
          0.016,
          0.12,
          0.13,
          this.kodexBlueMat
        );
        armGroup.add(clampRam.group);

        clamps.push({ clampArm, clampRam, xSign, zPos: zClaw });
      }

      spreaderGroup.add(armGroup);
      slideArms.push({ group: armGroup, sign: xSign, clamps });
    }

    return (deploy: number, t: number) => {
      trolleyGroup.position.x = Math.sin(t * 0.65) * 0.34;
      const hoistLen = THREE.MathUtils.lerp(0.84, 1.34, deploy);
      spreaderGroup.position.y = -0.14 - hoistLen;

      // Update all 8 hoist cables cleanly from pulley sheave rims up to grooved winch drums!
      for (const cd of cableDefs) {
        const pSheaveRim = new THREE.Vector3(cd.x, 0.185, cd.z);
        const pDrumRim = new THREE.Vector3(cd.x, hoistLen + 0.03, cd.z);
        this.placeSpanningWire(cd.mesh, pSheaveRim, pDrumRim);
      }

      const ext = THREE.MathUtils.lerp(0.04, 0.36, deploy);
      // Downward container clamp arms swing open outward as spreader approaches, then squeeze INWARD!
      const clampSwing = Math.sin(deploy * Math.PI) * 0.28 - 0.06;

      for (const arm of slideArms) {
        arm.group.position.x = arm.sign * ext;

        for (const c of arm.clamps) {
          c.clampArm.rotation.z = c.xSign * clampSwing;

          const pBeamAnchor = new THREE.Vector3(c.xSign * 0.36, -0.075, c.zPos * 0.68);
          const pJawLug = new THREE.Vector3(
            c.xSign * 0.545 + Math.sin(c.xSign * clampSwing) * 0.11,
            -0.132 - Math.cos(clampSwing) * 0.11,
            c.zPos
          );
          this.updateTieRodHydraulicActuator(c.clampRam, pBeamAnchor, pJawLug);
        }
      }

      for (const sa of slideActuators) {
        const pRear = new THREE.Vector3(sa.xSign * 0.08, -0.07, sa.zSide * 0.165);
        const pFront = new THREE.Vector3(sa.xSign * (0.44 + ext), -0.07, sa.zSide * 0.165);
        this.updateTieRodHydraulicActuator(sa.act, pRear, pFront);
      }
    };
  }

  // ===========================================================================
  // #02 — KODEX K4 PULLEY-REEVED BEACON TOWER CRANE
  // Upgraded with:
  // - Bolted gusset & splice plates on X-brace pedestal, 16-bolt slewing flange, & K-500 hangers
  // - Counter-jib Lebus hoist winch drum in bolted pillow-block bearings + gearbox
  // - Elevated Masthead Twin-Cheek Pulley Crown Tower + Elevated Rear Counter-Jib Pendant Yoke
  //   (100% ZERO-CLIPPING geometry clearance over K-500 pods, mast, and K4 fin!)
  // - Jib-top fairlead guide rollers + extended twin-sheave jib nose + 4-part reeved pulley block!
  // ===========================================================================
  private buildKodexBeaconTowerCrane(root: THREE.Group): (deploy: number, t: number) => void {
    const baseY = -1.85;
    const mastW = 0.54;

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

    // 1. CUSTOM ENGINEERED OCTAGONAL CRANE BASE FOUNDATION + STATIONARY LOWER LATTICE MAST
    const pedestalGroup = new THREE.Group();
    pedestalGroup.position.y = baseY;

    const engineeredBase = this.createEngineeredCraneFoundation(0.58, 0.13);
    pedestalGroup.add(engineeredBase);

    // Clean lower mast plinth (subtle single KODEX K04 stencil on base trunk only, zero decal spam!)
    const footBlock = new THREE.Mesh(new THREE.BoxGeometry(mastW, 0.44, mastW), mastDecalMat);
    footBlock.position.y = 0.13 + 0.22;
    pedestalGroup.add(footBlock);

    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const blueLug = new THREE.Mesh(
          new THREE.BoxGeometry(0.092, 0.075, 0.092),
          this.kodexBlueMat
        );
        blueLug.position.set(sx * (mastW * 0.48), 0.13 + 0.0375, sz * (mastW * 0.48));
        pedestalGroup.add(blueLug);
      }
    }

    const innerCore = new THREE.Mesh(
      new THREE.BoxGeometry(mastW * 0.58, 0.78, mastW * 0.58),
      this.stealthCharcoalMat
    );
    innerCore.position.y = 0.94;
    pedestalGroup.add(innerCore);

    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const post = new THREE.Mesh(
          new THREE.BoxGeometry(0.105, 0.72, 0.105),
          this.kodexOrangeMat
        );
        post.position.set(sx * (mastW * 0.5 - 0.0525), 0.94, sz * (mastW * 0.5 - 0.0525));
        pedestalGroup.add(post);
      }
    }

    // 4 X-Braced faces with clean bolted center hub gussets
    for (let f = 0; f < 4; f++) {
      const faceGroup = new THREE.Group();
      faceGroup.position.y = 0.94;
      faceGroup.rotation.y = (f * Math.PI) / 2;
      for (const diag of [-1, 1]) {
        const brace = new THREE.Mesh(
          new THREE.BoxGeometry(0.54, 0.078, 0.04),
          this.kodexOrangeMat
        );
        brace.position.z = mastW * 0.5 - 0.024;
        brace.rotation.z = diag * 0.78;
        faceGroup.add(brace);
      }
      const centerGusset = this.createBoltedSplicePlate(
        0.13,
        0.13,
        0.015,
        2,
        2,
        this.brushedArmorSilverMat
      );
      centerGusset.position.z = mastW * 0.5;
      faceGroup.add(centerGusset);
      pedestalGroup.add(faceGroup);
    }

    // Clean plain matte orange slewing skirt (no repeated decals!)
    const lowerSlewingSkirt = new THREE.Mesh(
      new THREE.BoxGeometry(mastW, 0.28, mastW),
      this.kodexOrangeMat
    );
    lowerSlewingSkirt.position.y = 1.44;
    pedestalGroup.add(lowerSlewingSkirt);

    const lowerRingFlange = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35, 0.35, 0.085, 36),
      this.kodexOrangeMat
    );
    lowerRingFlange.position.y = 1.62;
    pedestalGroup.add(lowerRingFlange);

    for (let b = 0; b < 16; b++) {
      const ang = (b / 16) * Math.PI * 2;
      const bolt = this.makeHexBolt(0.0085, 0.011);
      bolt.position.set(Math.cos(ang) * 0.315, 1.662, Math.sin(ang) * 0.315);
      pedestalGroup.add(bolt);
    }

    const gearRing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.33, 0.33, 0.085, 32),
      this.stealthCharcoalMat
    );
    gearRing.position.y = 1.715;
    pedestalGroup.add(gearRing);

    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const tooth = new THREE.Mesh(
        new THREE.BoxGeometry(0.04, 0.068, 0.04),
        this.brushedArmorSilverMat
      );
      tooth.position.set(Math.cos(a) * 0.325, 1.715, Math.sin(a) * 0.325);
      tooth.rotation.y = -a;
      pedestalGroup.add(tooth);
    }

    root.add(pedestalGroup);

    // 2. 360° ROTATING UPPER MAST + CLEAN INTERNAL-HOIST ROUNDED MASTHEAD (per 2e3bb...jpg!)
    const upperTurret = new THREE.Group();
    upperTurret.position.y = baseY + 1.76;
    root.add(upperTurret);

    const upperRingFlange = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35, 0.35, 0.095, 36),
      this.kodexOrangeMat
    );
    upperRingFlange.position.y = 0.0475;
    upperTurret.add(upperRingFlange);

    // Plain matte orange turret trunk (no repeated KODEX K04 decal!)
    const midTurretTrunk = new THREE.Mesh(
      new THREE.BoxGeometry(mastW, 0.44, mastW),
      this.kodexOrangeMat
    );
    midTurretTrunk.position.y = 0.315;
    upperTurret.add(midTurretTrunk);

    // Flush-mounted slewing drive housing beside turret trunk
    const slewMotor = new THREE.Mesh(
      new THREE.CylinderGeometry(0.065, 0.065, 0.22, 16),
      this.kodexBlueMat
    );
    slewMotor.position.set(0.22, 0.16, 0.25);
    upperTurret.add(slewMotor);

    // Upper tower mast with 1 clean KODEX vertical mark + rounded silver internal-hoist dome!
    const upperMastH = 1.66;
    const upperMast = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, upperMastH, 0.46),
      mastDecalMat
    );
    upperMast.position.set(0.03, 0.535 + upperMastH * 0.5, 0);
    upperTurret.add(upperMast);

    // Rounded silver internal-hoist masthead cap (matching 2e3bb...jpg 'Internal boom hoisting')
    const mastheadDome = new THREE.Mesh(
      new THREE.CylinderGeometry(0.21, 0.21, 0.462, 24, 1, false, 0, Math.PI),
      this.brushedArmorSilverMat
    );
    mastheadDome.rotation.x = Math.PI * 0.5;
    mastheadDome.rotation.y = Math.PI * 0.5;
    mastheadDome.position.set(0.03, 2.195, 0);
    upperTurret.add(mastheadDome);

    // Recessed internal boom-hoist guide slot & internal pulley wheel inside masthead
    const hoistSlotHousing = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.16, 0.14),
      this.stealthCharcoalMat
    );
    hoistSlotHousing.position.set(0.03, 2.21, 0);
    upperTurret.add(hoistSlotHousing);

    const internalCrownSheave = this.createGroovedPulleySheave(
      0.068,
      0.036,
      this.brushedArmorSilverMat
    );
    internalCrownSheave.position.set(0.03, 2.24, 0);
    upperTurret.add(internalCrownSheave);

    // Vertical internal rack-and-pinion hoist guide track down -X face
    const rackChannel = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 1.18, 0.15),
      this.stealthCharcoalMat
    );
    rackChannel.position.set(-0.16, 1.15, 0);
    upperTurret.add(rackChannel);

    for (let r = 0; r < 18; r++) {
      const rung = new THREE.Mesh(
        new THREE.BoxGeometry(0.088, 0.022, 0.115),
        this.gunmetalFrameMat
      );
      rung.position.set(-0.165, 0.62 + r * 0.058, 0);
      upperTurret.add(rung);
    }

    // Sculpted Silver 'K4' Rear Fin (+X) & Slotted Front 'Jib tip catch' Plate (-X) in z = 0 plane!
    const rearFin = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.44, 0.026), finK4Mat);
    rearFin.position.set(0.42, 2.02, 0);
    upperTurret.add(rearFin);

    const rearStayClevis = this.createTwinEarClevisBracket(
      0.062,
      0.056,
      0.052,
      this.kodexBlueMat
    );
    rearStayClevis.rotation.z = -Math.PI * 0.35;
    rearStayClevis.position.set(0.56, 2.12, 0);
    upperTurret.add(rearStayClevis);

    // Sculpted Bevel-Extruded Front 'Jib tip catch' Plate with twin clevis pin bosses
    const catchShape = new THREE.Shape();
    catchShape.moveTo(0, -0.2);
    catchShape.lineTo(-0.24, -0.14);
    catchShape.lineTo(-0.28, 0.12);
    catchShape.lineTo(-0.18, 0.22);
    catchShape.lineTo(0, 0.22);
    catchShape.closePath();
    const catchGeo = new THREE.ExtrudeGeometry(catchShape, {
      depth: 0.032,
      bevelEnabled: true,
      bevelThickness: 0.005,
      bevelSize: 0.005,
      bevelSegments: 2,
    });
    catchGeo.translate(-0.16, 2.02, -0.016);
    const frontCatchPlate = new THREE.Mesh(catchGeo, this.brushedArmorSilverMat);
    upperTurret.add(frontCatchPlate);

    for (const cy of [2.14, 1.94]) {
      const catchPin = new THREE.Mesh(
        new THREE.CylinderGeometry(0.018, 0.018, 0.058, 14),
        this.kodexBlueMat
      );
      catchPin.rotation.x = Math.PI * 0.5;
      catchPin.position.set(-0.36, cy, 0);
      upperTurret.add(catchPin);
    }

    // Aviation warning beacon atop rounded masthead
    const mastBeacon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.03, 0.052, 12),
      this.redBeaconEmitMat
    );
    mastBeacon.position.set(0.03, 2.42, 0);
    upperTurret.add(mastBeacon);

    // 3. ELEVATING JIB SADDLE + DUAL 'K 500' WEIGHTS + SINGLE-PULLEY SNATCH BLOCK (per 2e3bb...jpg!)
    const jibCarriage = new THREE.Group();
    jibCarriage.position.y = 1.46;
    upperTurret.add(jibCarriage);

    // Clean plain orange jib saddle (zero decal spam!)
    const jibRootSleeve = new THREE.Mesh(
      new THREE.BoxGeometry(0.66, 0.24, 0.56),
      this.kodexOrangeMat
    );
    jibCarriage.add(jibRootSleeve);

    for (const zSide of [-1, 1]) {
      const bearingPlate = this.createBoltedSplicePlate(
        0.26,
        0.15,
        0.022,
        3,
        2,
        this.brushedArmorSilverMat
      );
      bearingPlate.position.set(0.05, 0.0, zSide * 0.29);
      if (zSide < 0) bearingPlate.rotation.y = Math.PI;
      jibCarriage.add(bearingPlate);

      const bluePin = new THREE.Mesh(
        new THREE.CylinderGeometry(0.038, 0.038, 0.04, 16),
        this.kodexBlueMat
      );
      bluePin.rotation.x = Math.PI * 0.5;
      bluePin.position.set(0.16, 0.02, zSide * 0.295);
      jibCarriage.add(bluePin);
    }

    // Counter-jib (+X) with Dual 'K 500' Counterweight Pods + Single Central Rear Pendant Post!
    const counterArm = new THREE.Mesh(
      new THREE.BoxGeometry(0.98, 0.18, 0.48),
      this.kodexOrangeMat
    );
    counterArm.position.set(0.64, 0.0, 0);
    jibCarriage.add(counterArm);

    for (const zG of [-0.21, 0.21]) {
      const gus = this.createBoltedGussetBracket(0.12, 0.06, this.brushedArmorSilverMat);
      gus.position.set(0.33, 0.09, zG);
      jibCarriage.add(gus);
    }

    for (const xWeight of [0.7, 0.94]) {
      const pod = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.52, 0.52), weight500Mat);
      pod.position.set(xWeight, 0.13, 0);
      jibCarriage.add(pod);

      const topCrown = new THREE.Mesh(
        new THREE.CylinderGeometry(0.094, 0.094, 0.52, 16, 1, false, 0, Math.PI),
        this.gunmetalFrameMat
      );
      topCrown.rotation.x = Math.PI * 0.5;
      topCrown.position.set(xWeight, 0.39, 0);
      jibCarriage.add(topCrown);

      const bottomShoe = new THREE.Mesh(
        new THREE.BoxGeometry(0.17, 0.09, 0.48),
        this.stealthCharcoalMat
      );
      bottomShoe.position.set(xWeight, -0.16, 0);
      jibCarriage.add(bottomShoe);
    }

    // Rear Counter-Jib End Bumper + Single Central Stay Clevis Post (z = 0, clears K 500 crowns!)
    const rearBumper = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.38, 0.44),
      this.kodexOrangeMat
    );
    rearBumper.position.set(1.13, 0.08, 0);
    jibCarriage.add(rearBumper);

    const rearCenterPost = new THREE.Mesh(
      new THREE.BoxGeometry(0.068, 0.34, 0.072),
      this.gunmetalFrameMat
    );
    rearCenterPost.position.set(1.12, 0.36, 0);
    jibCarriage.add(rearCenterPost);

    const rearCenterClevis = this.createTwinEarClevisBracket(
      0.068,
      0.06,
      0.064,
      this.kodexBlueMat
    );
    rearCenterClevis.position.set(1.12, 0.53, 0);
    jibCarriage.add(rearCenterClevis);

    // Outer orange jib collar (-X) — clean matte orange!
    const outerJibCollar = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.2, 0.34),
      this.kodexOrangeMat
    );
    outerJibCollar.position.set(-0.56, 0, 0);
    jibCarriage.add(outerJibCollar);

    // Telescoping Lattice Boom + Orange Jib Nose + SINGLE Heart/Triangle Snatch-Block Pulley!
    const teleBoomGroup = new THREE.Group();
    jibCarriage.add(teleBoomGroup);

    for (const yRail of [-0.058, 0.058]) {
      for (const zRail of [-0.105, 0.105]) {
        const chord = new THREE.Mesh(
          new THREE.BoxGeometry(1.48, 0.034, 0.034),
          this.stealthCharcoalMat
        );
        chord.position.set(-1.36, yRail, zRail);
        teleBoomGroup.add(chord);
      }
    }

    for (let k = 0; k < 10; k++) {
      const strut = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.022, 0.2),
        this.gunmetalFrameMat
      );
      strut.position.set(-0.75 - k * 0.13, 0, 0);
      strut.rotation.z = (k % 2 === 0 ? 1 : -1) * 0.55;
      teleBoomGroup.add(strut);
    }

    // Mid-jib stay anchor collar at x = -1.32 (z = 0) for secondary pendant cable!
    const midStayBridge = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.03, 0.24),
      this.gunmetalFrameMat
    );
    midStayBridge.position.set(-1.32, 0.075, 0);
    teleBoomGroup.add(midStayBridge);

    const midStayLug = this.createTwinEarClevisBracket(0.052, 0.046, 0.048, this.kodexBlueMat);
    midStayLug.position.set(-1.32, 0.09, 0);
    teleBoomGroup.add(midStayLug);

    // Orange Jib Nose Housing (1 single recessed front pulley wheel + 1 rear becket in z = 0!)
    const jibTipHead = new THREE.Group();
    jibTipHead.position.set(-2.12, 0, 0);
    teleBoomGroup.add(jibTipHead);

    // Sculpted chamfered jib nose housing
    const noseShape = new THREE.Shape();
    noseShape.moveTo(0.16, -0.095);
    noseShape.lineTo(0.16, 0.095);
    noseShape.lineTo(-0.12, 0.095);
    noseShape.lineTo(-0.18, 0.035);
    noseShape.lineTo(-0.18, -0.065);
    noseShape.lineTo(-0.11, -0.095);
    noseShape.closePath();
    const noseGeo = new THREE.ExtrudeGeometry(noseShape, {
      depth: 0.28,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.008,
      bevelSegments: 2,
    });
    noseGeo.translate(0, 0, -0.14);
    const tipHousing = new THREE.Mesh(noseGeo, this.kodexOrangeMat);
    jibTipHead.add(tipHousing);

    // Subtle 'K4' badge plates on left/right faces of jibTipHead
    for (const sz of [-0.149, 0.149]) {
      const k4Badge = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.12), finK4Mat);
      k4Badge.rotation.y = sz > 0 ? 0 : Math.PI;
      k4Badge.position.set(-0.01, 0.0, sz);
      jibTipHead.add(k4Badge);
    }

    // Single central top pendant stay clevis at z = 0
    const tipTopLug = this.createTwinEarClevisBracket(0.062, 0.054, 0.052, this.kodexBlueMat);
    tipTopLug.position.set(0.05, 0.103, 0);
    jibTipHead.add(tipTopLug);

    // Underside slotted cheek plates housing ONE front grooved pulley wheel & ONE rear dead-end socket!
    for (const zCheek of [-0.034, 0.034]) {
      const underCheek = new THREE.Mesh(
        new THREE.BoxGeometry(0.26, 0.08, 0.012),
        this.stealthCharcoalMat
      );
      underCheek.position.set(-0.01, -0.105, zCheek);
      jibTipHead.add(underCheek);
    }

    const tipFrontSheave = this.createGroovedPulleySheave(
      0.048,
      0.028,
      this.brushedArmorSilverMat
    );
    tipFrontSheave.position.set(-0.095, -0.105, 0);
    jibTipHead.add(tipFrontSheave);

    const tipRearSocket = this.createTwinEarClevisBracket(
      0.048,
      0.044,
      0.046,
      this.gunmetalFrameMat
    );
    tipRearSocket.rotation.z = Math.PI;
    tipRearSocket.position.set(0.095, -0.1, 0);
    jibTipHead.add(tipRearSocket);

    // =========================================================================
    // SINGLE SCULPTED HEART-TRIANGLE SNATCH-BLOCK PULLEY SYSTEM (z = 0, per 2e3bb...jpg!)
    // - 1 grooved pulley wheel inside sculpted beveled silver/charcoal cheeks
    // - 3 crimson circular pin hubs
    // - 1 V-pair of hoist wires from jibTipHead (-0.095 & +0.095) into block + bottom groove wrap!
    // - Central twin vertical drop wires straight down to center clevis on spreader bar!
    // =========================================================================
    const hookBlockGroup = new THREE.Group();
    hookBlockGroup.position.x = 0.0;
    jibTipHead.add(hookBlockGroup);

    // 2 V-converging upper hoist wires in z = 0 plane (1 pulley system, NOT 2!)
    const leftVWire = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0046, 0.0046, 1.0, 8),
      this.steelWireMat
    );
    const rightVWire = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0046, 0.0046, 1.0, 8),
      this.steelWireMat
    );
    jibTipHead.add(leftVWire, rightVWire);

    // Single central grooved pulley wheel inside snatch block (radius 0.056, z = 0)
    const snatchSheave = this.createGroovedPulleySheave(0.056, 0.03, this.brassFittingMat);
    snatchSheave.position.set(0, 0.022, 0);
    hookBlockGroup.add(snatchSheave);

    // Continuous curved bottom wire-wrap arc around snatchSheave groove (joins leftVWire & rightVWire!)
    const snatchWrapArc = new THREE.Mesh(
      new THREE.TorusGeometry(0.051, 0.0046, 8, 20, Math.PI * 1.08),
      this.steelWireMat
    );
    snatchWrapArc.rotation.z = Math.PI * 0.96;
    snatchWrapArc.position.set(0, 0.022, 0);
    hookBlockGroup.add(snatchWrapArc);

    // Sculpted Bevel-Extruded Rounded-Triangle Cheek Plates (matching 2e3bb...jpg!)
    const cheekShape = new THREE.Shape();
    cheekShape.moveTo(-0.072, 0.072);
    cheekShape.quadraticCurveTo(0, 0.096, 0.072, 0.072);
    cheekShape.quadraticCurveTo(0.092, 0.048, 0.042, -0.068);
    cheekShape.quadraticCurveTo(0, -0.105, -0.042, -0.068);
    cheekShape.quadraticCurveTo(-0.092, 0.048, -0.072, 0.072);

    const cheekGeo = new THREE.ExtrudeGeometry(cheekShape, {
      depth: 0.012,
      bevelEnabled: true,
      bevelThickness: 0.0035,
      bevelSize: 0.0035,
      bevelSegments: 2,
    });
    for (const zCheek of [-0.032, 0.02]) {
      const cheekMesh = new THREE.Mesh(cheekGeo, this.brushedArmorSilverMat);
      cheekMesh.position.z = zCheek;
      hookBlockGroup.add(cheekMesh);
    }

    // 3 Crimson Circular Bearing Pin Hubs on both sides of the triangle block (per 2e3bb...jpg!)
    const hubCoords: Array<[number, number]> = [
      [-0.045, 0.048],
      [0.045, 0.048],
      [0.0, -0.058],
    ];
    for (const [hx, hy] of hubCoords) {
      const pinShaft = new THREE.Mesh(
        new THREE.CylinderGeometry(0.019, 0.019, 0.082, 16),
        this.crimsonRedMat
      );
      pinShaft.rotation.x = Math.PI * 0.5;
      pinShaft.position.set(hx, hy, 0);
      hookBlockGroup.add(pinShaft);
    }

    // Bottom swivel collar + closely-spaced central vertical twin wire drop (matching 2e3bb...jpg!)
    const botCollar = new THREE.Mesh(
      new THREE.BoxGeometry(0.056, 0.038, 0.048),
      this.stealthCharcoalMat
    );
    botCollar.position.set(0, -0.096, 0);
    hookBlockGroup.add(botCollar);

    for (const xDrop of [-0.013, 0.013]) {
      const centerDropWire = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0044, 0.0044, 1.0, 8),
        this.steelWireMat
      );
      this.placeSpanningWire(
        centerDropWire,
        new THREE.Vector3(xDrop, -0.112, 0),
        new THREE.Vector3(xDrop, -0.64, 0)
      );
      hookBlockGroup.add(centerDropWire);
    }

    // Central clevis sleeve clamping around the middle of the horizontal spreader bar!
    const centerBarCollar = new THREE.Mesh(
      new THREE.BoxGeometry(0.082, 0.072, 0.116),
      this.stealthCharcoalMat
    );
    centerBarCollar.position.set(0, -0.67, 0);
    hookBlockGroup.add(centerBarCollar);

    const spreaderBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.54, 0.052, 0.096),
      this.gunmetalFrameMat
    );
    spreaderBar.position.y = -0.67;
    hookBlockGroup.add(spreaderBar);

    for (const ex of [-0.23, 0.23]) {
      const endClevis = this.createTwinEarClevisBracket(0.055, 0.05, 0.08, this.crimsonRedMat);
      endClevis.rotation.z = Math.PI;
      endClevis.position.set(ex, -0.696, 0);
      hookBlockGroup.add(endClevis);
    }

    // Single-plane (z = 0) pendant stay cables matching 2e3bb...jpg:
    // - 1 Rear counter-jib stay cable
    // - 2 Front pendant stay cables (upper -> jib tip, lower -> mid-jib collar)
    const rearStayCable = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0055, 0.0055, 1.0, 8),
      this.stealthCharcoalMat
    );
    const foreOuterStayCable = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0052, 0.0052, 1.0, 8),
      this.stealthCharcoalMat
    );
    const foreInnerStayCable = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0052, 0.0052, 1.0, 8),
      this.stealthCharcoalMat
    );
    upperTurret.add(rearStayCable, foreOuterStayCable, foreInnerStayCable);

    return (deploy: number, t: number) => {
      upperTurret.rotation.y = Math.sin(t * 0.38) * 0.35;
      const jy = THREE.MathUtils.lerp(1.22, 1.54, deploy);
      jibCarriage.position.y = jy;
      const jibSlide = THREE.MathUtils.lerp(-0.34, 0.08, deploy);
      teleBoomGroup.position.x = -jibSlide;

      const drop = THREE.MathUtils.lerp(0.36, 0.68, deploy);
      hookBlockGroup.position.y = -0.14 - drop;

      // Update SINGLE V-pair of hoist wires tangent into the 1 central snatch-block pulley!
      const sheaveCenterY = hookBlockGroup.position.y + 0.022;
      this.placeSpanningWire(
        leftVWire,
        new THREE.Vector3(-0.095, -0.11, 0),
        new THREE.Vector3(-0.05, sheaveCenterY + 0.008, 0)
      );
      this.placeSpanningWire(
        rightVWire,
        new THREE.Vector3(0.095, -0.11, 0),
        new THREE.Vector3(0.05, sheaveCenterY + 0.008, 0)
      );

      // Update single-plane (z = 0) pendant stays cleanly!
      this.placeSpanningWire(
        rearStayCable,
        new THREE.Vector3(0.57, 2.13, 0),
        new THREE.Vector3(1.12, jy + 0.56, 0)
      );

      const tipBaseX = -2.12 - jibSlide;
      this.placeSpanningWire(
        foreOuterStayCable,
        new THREE.Vector3(-0.36, 2.14, 0),
        new THREE.Vector3(tipBaseX + 0.05, jy + 0.135, 0)
      );
      this.placeSpanningWire(
        foreInnerStayCable,
        new THREE.Vector3(-0.36, 1.94, 0),
        new THREE.Vector3(-1.32 - jibSlide, jy + 0.12, 0)
      );
    };
  }

  // ===========================================================================
  // #03 — 02 T9-HEAVY HYDRAULIC PISTON & 4-LINK SCISSOR-GRIPPER CARGO GANTRY
  // Upgraded with:
  // - 8 Flanged steel I-beam bogie wheels in bolted pillow-block brackets
  // - Bolted L-gusset & splice brackets on all 4 outriggers & K-trusses
  // - 8-bolt top flange collars + wiper seals + manifold hoses on all 3 vertical rams
  // - 4 True Tie-Rod Hydraulic Damper Cylinders pinned in bolted twin-ear clevises
  // - 4 Articulated 4-Bar Mechanical Container Grippers with tie-rod clamp rams,
  //   forged webbed arms, self-aligning serrated clamp pads, & ISO twist-lock cones!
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

    // 1. OVERHEAD HANGAR CEILING I-BEAM GIRDER WITH BOLTED WEB STIFFENER GUSSETS
    const iBeamGroup = new THREE.Group();
    iBeamGroup.position.y = beamY;

    const web = new THREE.Mesh(
      new THREE.BoxGeometry(3.8, 0.36, 0.24),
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

    // Bolted vertical I-beam web stiffener ribs along girder
    for (const xStiff of [-1.5, -0.75, 0, 0.75, 1.5]) {
      for (const zSide of [-1, 1]) {
        const rib = new THREE.Mesh(
          new THREE.BoxGeometry(0.026, 0.34, 0.26),
          this.darkIronMat
        );
        rib.position.set(xStiff, 0.16, zSide * 0.24);
        iBeamGroup.add(rib);
      }
    }

    const topCeilingSlab = new THREE.Mesh(
      new THREE.BoxGeometry(3.8, 0.08, 1.45),
      this.stealthCharcoalMat
    );
    topCeilingSlab.position.y = 0.36;
    iBeamGroup.add(topCeilingSlab);
    root.add(iBeamGroup);

    // 2. '02' CAT-YELLOW BRIDGE CARRIAGE + 8 FLANGED BOGIE WHEELS + BOLTED OUTRIGGERS
    const carriageGroup = new THREE.Group();
    carriageGroup.position.y = beamY - 0.16;
    root.add(carriageGroup);

    const crownBridge = new THREE.Mesh(
      new THREE.BoxGeometry(1.88, 0.22, 1.16),
      this.catYellowArmorMat
    );
    crownBridge.position.y = 0.06;
    carriageGroup.add(crownBridge);

    // 8 Flanged steel runner wheels in bolted bogie brackets riding atop the I-beam lower flange!
    for (const xWheel of [-0.72, -0.26, 0.26, 0.72]) {
      for (const zSign of [-1, 1]) {
        const bogieBrk = this.createPillowBlockBracket(0.028, 0.044, this.gunmetalFrameMat);
        bogieBrk.position.set(xWheel, 0.14, zSign * 0.36);
        carriageGroup.add(bogieBrk);

        const runnerWheel = this.createGroovedPulleySheave(0.056, 0.036, this.chromePistonMat);
        runnerWheel.position.set(xWheel, 0.2, zSign * 0.36);
        carriageGroup.add(runnerWheel);
      }
    }

    const darkTrussBelly = new THREE.Mesh(
      new THREE.BoxGeometry(1.56, 0.26, 0.82),
      this.stealthCharcoalMat
    );
    darkTrussBelly.position.y = -0.14;
    carriageGroup.add(darkTrussBelly);

    for (const xSign of [-1, 1]) {
      for (const zSign of [-1, 1]) {
        const shield = new THREE.Mesh(
          new THREE.BoxGeometry(0.42, 0.28, 0.065),
          cheek02Mat
        );
        shield.position.set(xSign * 0.68, -0.06, zSign * 0.56);
        carriageGroup.add(shield);

        // Bolted splice bracket mounting shield to bridge
        const shieldBracket = this.createBoltedSplicePlate(
          0.12,
          0.22,
          0.016,
          2,
          3,
          this.gunmetalFrameMat
        );
        shieldBracket.position.set(xSign * 0.44, -0.06, zSign * 0.575);
        if (zSign < 0) shieldBracket.rotation.y = Math.PI;
        carriageGroup.add(shieldBracket);

        const amberLight = new THREE.Mesh(
          new THREE.BoxGeometry(0.065, 0.024, 0.025),
          this.amberWorkLightEmitMat
        );
        amberLight.position.set(xSign * 0.68, 0.12, zSign * 0.59);
        carriageGroup.add(amberLight);

        // Outrigger arm + bolted structural gusset bracket where it joins the belly!
        const outGusset = this.createBoltedGussetBracket(0.11, 0.085, this.brushedArmorSilverMat);
        outGusset.position.set(xSign * 0.78, -0.14, zSign * 0.44);
        if (xSign < 0) outGusset.rotation.y = Math.PI;
        carriageGroup.add(outGusset);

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

        // Upper Twin-Ear Bolted Clevis Bracket for diagonal hydraulic damper!
        const topDamperClevis = this.createTwinEarClevisBracket(
          0.075,
          0.065,
          0.068,
          this.brushedArmorSilverMat
        );
        topDamperClevis.rotation.z = Math.PI;
        topDamperClevis.position.set(xSign * 0.58, -0.25, zSign * 0.34);
        carriageGroup.add(topDamperClevis);
      }
    }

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
      const centerHub = this.createBoltedSplicePlate(0.14, 0.09, 0.018, 2, 2);
      centerHub.position.set(0, -0.24, zFace);
      if (zFace < 0) centerHub.rotation.y = Math.PI;
      carriageGroup.add(centerHub);
    }

    // 3. TRIPLE FLANGED TELESCOPING PISTONS + 4 TIE-ROD HYDRAULIC DAMPERS + UMBILICAL HOSES
    const ramOuterXs = [-0.28, 0.0, 0.28];
    const innerRamMeshes: THREE.Mesh[] = [];
    for (const rx of ramOuterXs) {
      // 8-Bolt rectangular top mounting flange collar
      const topFlange = new THREE.Mesh(
        new THREE.BoxGeometry(0.21, 0.024, 0.22),
        this.brushedArmorSilverMat
      );
      topFlange.position.set(rx, -0.275, 0);
      carriageGroup.add(topFlange);

      for (const bx of [-0.082, 0.082]) {
        for (const bz of [-0.085, 0.085]) {
          const bolt = this.makeHexBolt(0.0075, 0.01);
          bolt.rotation.z = Math.PI;
          bolt.position.set(rx + bx, -0.287, bz);
          carriageGroup.add(bolt);
        }
      }

      const outerCasing = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.36, 0.15),
        this.stealthCharcoalMat
      );
      outerCasing.position.set(rx, -0.46, 0);
      carriageGroup.add(outerCasing);

      // Lower wiper gland + teal rod seal + brass hydraulic JIC port
      const glandCollar = new THREE.Mesh(
        new THREE.BoxGeometry(0.165, 0.038, 0.175),
        this.gunmetalFrameMat
      );
      glandCollar.position.set(rx, -0.64, 0);
      carriageGroup.add(glandCollar);

      const wiperSeal = new THREE.Mesh(
        new THREE.BoxGeometry(0.115, 0.018, 0.125),
        this.wiperSealTealMat
      );
      wiperSeal.position.set(rx, -0.662, 0);
      carriageGroup.add(wiperSeal);

      for (const zEnc of [-0.078, 0.078]) {
        const encoder = new THREE.Mesh(
          new THREE.BoxGeometry(0.022, 0.32, 0.008),
          this.brushedArmorSilverMat
        );
        encoder.position.set(rx, -0.46, zEnc);
        carriageGroup.add(encoder);
      }

      // Polished chrome-steel inner telescoping ram
      const innerRam = new THREE.Mesh(
        new THREE.BoxGeometry(0.094, 1.0, 0.104),
        this.chromePistonMat
      );
      innerRam.position.x = rx;
      carriageGroup.add(innerRam);
      innerRamMeshes.push(innerRam);
    }

    // 4 True Tie-Rod Hydraulic Damper Cylinders
    const diagDampers: Array<{ act: TieRodActuator; xSign: number; zSign: number }> = [];
    for (const xSign of [-1, 1]) {
      for (const zSign of [-1, 1]) {
        const act = this.createTieRodHydraulicActuator(
          0.022,
          0.42,
          0.48,
          this.gunmetalFrameMat
        );
        carriageGroup.add(act.group);
        diagDampers.push({ act, xSign, zSign });
      }
    }

    // 4. 'DANGER' CONTAINER CLAMP + BOLTED SPLICE BRACKETS + 4 ARTICULATED SCISSOR GRIPPERS!
    const clampGroup = new THREE.Group();
    carriageGroup.add(clampGroup);

    const centerSaddle = new THREE.Mesh(
      new THREE.BoxGeometry(0.82, 0.12, 0.58),
      this.catYellowArmorMat
    );
    clampGroup.add(centerSaddle);

    // Bolted piston-rod mounting flanges atop centerSaddle
    for (const rx of ramOuterXs) {
      const botCollar = new THREE.Mesh(
        new THREE.BoxGeometry(0.17, 0.024, 0.18),
        this.brushedArmorSilverMat
      );
      botCollar.position.set(rx, 0.072, 0);
      clampGroup.add(botCollar);
      for (const bx of [-0.065, 0.065]) {
        for (const bz of [-0.065, 0.065]) {
          const bolt = this.makeHexBolt(0.007, 0.009);
          bolt.position.set(rx + bx, 0.084, bz);
          clampGroup.add(bolt);
        }
      }
    }

    // Hydraulic distribution manifold block + braided hoses on centerSaddle
    const saddleManifold = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.075, 0.16),
      this.kodexBlueMat
    );
    saddleManifold.position.set(0, 0.095, 0.21);
    clampGroup.add(saddleManifold);

    for (const px of [-0.19, 0.19]) {
      for (const pz of [-0.14, 0.14]) {
        const bellyPad = new THREE.Mesh(
          new THREE.BoxGeometry(0.32, 0.038, 0.23),
          this.stealthCharcoalMat
        );
        bellyPad.position.set(px, -0.068, pz);
        clampGroup.add(bellyPad);
      }
    }

    for (const zRail of [-0.21, 0.21]) {
      const beam = new THREE.Mesh(
        new THREE.BoxGeometry(2.15, 0.092, 0.098),
        dangerMat
      );
      beam.position.set(0, 0.015, zRail);
      clampGroup.add(beam);

      // Lower damper Twin-Ear Clevis Brackets bolted atop DANGER beams!
      for (const xSign of [-1, 1]) {
        const botDamperClevis = this.createTwinEarClevisBracket(
          0.07,
          0.06,
          0.065,
          this.brushedArmorSilverMat
        );
        botDamperClevis.position.set(xSign * 0.82, 0.062, zRail);
        clampGroup.add(botDamperClevis);
      }
    }

    // 4 Sculpted Overhead Container Clamp Grippers (2 on each telescoping end head, per 9c55f99c...jpg!)
    interface T9CornerGripperRef {
      clampArm: THREE.Group;
      clampAct: TieRodActuator;
      xSign: number;
      zPos: number;
    }
    const clawHeads: Array<{
      group: THREE.Group;
      xSign: number;
      corners: T9CornerGripperRef[];
    }> = [];

    for (const xSign of [-1, 1]) {
      const head = new THREE.Group();
      const corners: T9CornerGripperRef[] = [];

      // Sculpted Bevel-Extruded Cast-Yellow Arched Crosshead Saddle (matching 9c55f99c...jpg!)
      const archShape = new THREE.Shape();
      archShape.moveTo(-0.33, -0.065);
      archShape.lineTo(-0.33, 0.035);
      archShape.lineTo(-0.22, 0.088);
      archShape.lineTo(0.22, 0.088);
      archShape.lineTo(0.33, 0.035);
      archShape.lineTo(0.33, -0.065);
      archShape.lineTo(0.16, -0.065);
      archShape.lineTo(0.11, -0.02);
      archShape.lineTo(-0.11, -0.02);
      archShape.lineTo(-0.16, -0.065);
      archShape.closePath();

      const archGeo = new THREE.ExtrudeGeometry(archShape, {
        depth: 0.24,
        bevelEnabled: true,
        bevelThickness: 0.011,
        bevelSize: 0.009,
        bevelSegments: 3,
      });
      archGeo.rotateY(Math.PI * 0.5);
      archGeo.translate(xSign * 1.12 - 0.12, 0.0, 0);
      const arch = new THREE.Mesh(archGeo, this.catYellowArmorMat);
      head.add(arch);

      for (const zG of [-0.21, 0.21]) {
        const slideClamp = this.createBoltedSplicePlate(
          0.18,
          0.1,
          0.016,
          3,
          2,
          this.brushedArmorSilverMat
        );
        slideClamp.position.set(xSign * 0.96, 0.015, zG + Math.sign(zG) * 0.056);
        if (zG < 0) slideClamp.rotation.y = Math.PI;
        head.add(slideClamp);
      }

      // Hydraulic hose loop along DANGER beam into end gripper manifold
      const endHose = this.createHydraulicHose(
        [
          new THREE.Vector3(xSign * 0.72, 0.075, 0.16),
          new THREE.Vector3(xSign * 0.92, 0.145, 0.18),
          new THREE.Vector3(xSign * 1.06, 0.07, 0.14),
        ],
        0.0075
      );
      head.add(endHose);

      // 2 Sculpted Downward-Wrapping Container Clamp Grippers at z = +-0.23!
      for (const zClaw of [-0.23, 0.23]) {
        const upperClevis = this.createTwinEarClevisBracket(
          0.092,
          0.068,
          0.094,
          this.gunmetalFrameMat
        );
        upperClevis.rotation.z = Math.PI;
        upperClevis.position.set(xSign * 1.15, -0.065, zClaw);
        head.add(upperClevis);

        const clampArm = this.createSculptedDownwardClampArm(
          xSign,
          0.32,
          this.catYellowArmorMat,
          this.amberWorkLightEmitMat
        );
        clampArm.position.set(xSign * 1.16, -0.112, zClaw);
        head.add(clampArm);

        // Dedicated Tie-Rod Hydraulic Clamp Cylinder tucked cleanly under DANGER rail -> clampArm!
        const clampAct = this.createTieRodHydraulicActuator(
          0.016,
          0.12,
          0.13,
          this.crimsonRedMat
        );
        head.add(clampAct.group);

        corners.push({ clampArm, clampAct, xSign, zPos: zClaw });
      }

      clampGroup.add(head);
      clawHeads.push({ group: head, xSign, corners });
    }

    return (deploy: number, t: number) => {
      carriageGroup.position.x = Math.sin(t * 0.52) * 0.28;
      const pistonDrop = THREE.MathUtils.lerp(0.76, 1.24, deploy);
      clampGroup.position.y = -pistonDrop;

      for (const ram of innerRamMeshes) {
        const len = Math.max(0.18, pistonDrop - 0.62);
        ram.scale.y = len;
        ram.position.y = -0.64 - len * 0.5;
      }

      const armSpread = THREE.MathUtils.lerp(-0.12, 0.14, deploy);
      const jawSwing = Math.sin(deploy * Math.PI) * 0.26 - 0.06;

      for (const ch of clawHeads) {
        ch.group.position.x = ch.xSign * armSpread;
        for (const c of ch.corners) {
          c.clampArm.rotation.z = c.xSign * jawSwing;

          const pHeadLug = new THREE.Vector3(c.xSign * 0.96, -0.04, c.zPos * 0.91);
          const pJawLug = new THREE.Vector3(
            c.xSign * 1.16 + Math.sin(c.xSign * jawSwing) * 0.12,
            -0.112 - Math.cos(jawSwing) * 0.12,
            c.zPos
          );
          this.updateTieRodHydraulicActuator(c.clampAct, pHeadLug, pJawLug);
        }
      }

      for (const dd of diagDampers) {
        const pTop = new THREE.Vector3(dd.xSign * 0.58, -0.29, dd.zSign * 0.34);
        const pBot = new THREE.Vector3(
          dd.xSign * 0.82,
          -pistonDrop + 0.1,
          dd.zSign * 0.21
        );
        this.updateTieRodHydraulicActuator(dd.act, pTop, pBot);
      }
    };
  }

  // ===========================================================================
  // #04 — MARS 500TR MULTI-SHEAVE PULLEY PEDESTAL CRANE
  // Upgraded with:
  // - 24-Bolt foundation flange + bolted catwalk stanchion brackets
  // - Pillow-block bearing mounts + planetary gearboxes on both grooved winch drums
  // - Elevated Boom-Heel A-Frame Fairlead Pulley Gantry (2 grooved brass deflector sheaves)
  // - Stage-1 & Stage-2 bolted boom-top fairlead roller cages (zero-clipping rope support!)
  // - Tie-Rod Hydraulic Luffing Cylinder + hydraulic hoses in heavy bolted twin-ear clevises
  // - Slotted 4-Cheek 3-Sheave Boom-Nose Pulley Head + Rooster Sheave + 6-Part Reeved Hook Block!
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

    // 1. CUSTOM ENGINEERED OCTAGONAL CRANE BASE FOUNDATION + SLEWING PEDESTAL RING
    const basePedestal = new THREE.Group();
    basePedestal.position.set(-0.62, baseFloorY, 0);

    const engineeredBase = this.createEngineeredCraneFoundation(0.64, 0.13);
    basePedestal.add(engineeredBase);

    const lowerFoot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.43, 0.47, 0.12, 36),
      this.stealthCharcoalMat
    );
    lowerFoot.position.y = 0.19;
    basePedestal.add(lowerFoot);

    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2;
      const stiffener = new THREE.Mesh(
        new THREE.BoxGeometry(0.085, 0.12, 0.018),
        this.darkIronMat
      );
      stiffener.position.set(Math.cos(ang) * 0.44, 0.185, Math.sin(ang) * 0.44);
      stiffener.rotation.y = -ang;
      basePedestal.add(stiffener);
    }

    const slewingDrum = new THREE.Mesh(
      new THREE.CylinderGeometry(0.5, 0.45, 0.12, 36),
      this.darkIronMat
    );
    slewingDrum.position.y = 0.3;
    basePedestal.add(slewingDrum);
    root.add(basePedestal);

    // 2. ROTATING TURRET + FLUSH-MOUNTED DUAL WINCHES + WELDED BOOM-HEEL FAIRLEAD GANTRY
    const turret = new THREE.Group();
    turret.position.set(-0.62, baseFloorY + 0.36, 0);
    root.add(turret);

    const deckPlate = new THREE.Mesh(
      new THREE.BoxGeometry(1.24, 0.085, 1.06),
      this.gunmetalFrameMat
    );
    turret.add(deckPlate);

    for (const zSign of [-1, 1]) {
      for (const yRail of [0.16, 0.34]) {
        const rail = new THREE.Mesh(
          new THREE.BoxGeometry(0.98, 0.022, 0.022),
          this.brushedArmorSilverMat
        );
        rail.position.set(0.06, yRail, zSign * 0.51);
        turret.add(rail);
      }
      for (const xPost of [-0.41, 0.06, 0.53]) {
        const post = new THREE.Mesh(
          new THREE.CylinderGeometry(0.013, 0.013, 0.34, 10),
          this.brushedArmorSilverMat
        );
        post.position.set(xPost, 0.17, zSign * 0.51);
        turret.add(post);

        const postBase = this.createBoltedSplicePlate(0.055, 0.055, 0.014, 2, 1);
        postBase.rotation.x = Math.PI * 0.5;
        postBase.position.set(xPost, 0.048, zSign * 0.5);
        turret.add(postBase);
      }
    }

    // Crimson 500TR Ballast + Bolted Hanger Gussets
    const ballastBlock = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.44, 0.78),
      redBallastMat
    );
    ballastBlock.position.set(-0.64, 0.24, 0);
    turret.add(ballastBlock);

    for (const zB of [-0.32, 0.32]) {
      const balGusset = this.createBoltedGussetBracket(0.11, 0.075, this.brushedArmorSilverMat);
      balGusset.position.set(-0.48, 0.045, zB);
      turret.add(balGusset);
    }

    const controlBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.44, 0.28, 0.24),
      this.marsCreamWhiteMat
    );
    controlBox.position.set(-0.1, 0.18, 0.35);
    turret.add(controlBox);

    // Aligned Z-planes: Main 6-Part Hoist enters at z = -0.055; Auxiliary Whip enters at z = +0.055!
    const mainZ = -0.055;
    const auxZ = 0.055;
    const fairleadZs = [mainZ, auxZ];

    // Dual Grooved Winches with Solid Through-Shafts, Flush Pillow Blocks & Flush Planetary Motors!
    const winchConfigs = [
      { x: -0.36, y: 0.2, z: 0.0, ropeZ: mainZ }, // Main Hoist Winch
      { x: -0.15, y: 0.33, z: 0.0, ropeZ: auxZ }, // Auxiliary Whip Winch
    ];
    for (const wc of winchConfigs) {
      // Solid pedestal riser block directly under pillow blocks so elevated winch NEVER floats!
      const pedestalH = wc.y - 0.095 - 0.042;
      if (pedestalH > 0.01) {
        const winchRiser = new THREE.Mesh(
          new THREE.BoxGeometry(0.16, pedestalH, 0.38),
          this.darkIronMat
        );
        winchRiser.position.set(wc.x, 0.042 + pedestalH * 0.5, wc.z);
        turret.add(winchRiser);
      }

      const drum = new THREE.Mesh(
        new THREE.CylinderGeometry(0.082, 0.082, 0.26, 24),
        winchMat
      );
      drum.rotation.x = Math.PI * 0.5;
      drum.position.set(wc.x, wc.y, wc.z);
      turret.add(drum);

      // Continuous solid steel drive axle through drum, bearings, and motor!
      const axle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.022, 0.022, 0.42, 14),
        this.chromePistonMat
      );
      axle.rotation.x = Math.PI * 0.5;
      axle.position.set(wc.x, wc.y, wc.z - 0.03);
      turret.add(axle);

      for (const zBrg of [-0.155, 0.155]) {
        const pb = this.createPillowBlockBracket(0.028, 0.04, this.brushedArmorSilverMat);
        pb.position.set(wc.x, wc.y - 0.095, wc.z + zBrg);
        turret.add(pb);
      }

      // Flush-bolted planetary gearbox + hydraulic motor (zero gap to bearing housing!)
      const gearboxCollar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.068, 0.068, 0.045, 16),
        this.gunmetalFrameMat
      );
      gearboxCollar.rotation.x = Math.PI * 0.5;
      gearboxCollar.position.set(wc.x, wc.y, wc.z - 0.19);
      turret.add(gearboxCollar);

      const driveMotor = new THREE.Mesh(
        new THREE.CylinderGeometry(0.056, 0.056, 0.095, 16),
        this.crimsonRedMat
      );
      driveMotor.rotation.x = Math.PI * 0.5;
      driveMotor.position.set(wc.x, wc.y, wc.z - 0.255);
      turret.add(driveMotor);
    }

    // Boom Root Trunnion A-Frame + Sculpted Welded Fairlead Pulley Cheeks (zero floating!)
    const trunnion = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.34, 0.36),
      this.darkIronMat
    );
    trunnion.position.set(0.08, 0.21, 0);
    turret.add(trunnion);

    // Sculpted Bevel-Extruded Fairlead Gantry Cheeks welded directly from trunnion up to y = 0.68!
    const flShape = new THREE.Shape();
    flShape.moveTo(-0.08, 0.34);
    flShape.lineTo(0.14, 0.34);
    flShape.lineTo(0.09, 0.7);
    flShape.lineTo(-0.02, 0.7);
    flShape.closePath();
    const flGeo = new THREE.ExtrudeGeometry(flShape, {
      depth: 0.022,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.004,
      bevelSegments: 2,
    });
    for (const zTower of [-0.125, -0.011, 0.103]) {
      const cheek = new THREE.Mesh(flGeo, this.brushedArmorSilverMat);
      cheek.position.set(0.0, 0, zTower);
      turret.add(cheek);
    }

    const fairleadCrossPin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.018, 0.29, 14),
      this.chromePistonMat
    );
    fairleadCrossPin.rotation.x = Math.PI * 0.5;
    fairleadCrossPin.position.set(0.035, 0.65, 0);
    turret.add(fairleadCrossPin);

    for (const fz of fairleadZs) {
      const fSheave = this.createGroovedPulleySheave(0.056, 0.028, this.brassFittingMat);
      fSheave.position.set(0.035, 0.65, fz);
      turret.add(fSheave);

      // Continuous curved wire-wrap arc over the top-rear groove of each Fairlead Sheave!
      const flWrap = new THREE.Mesh(
        new THREE.TorusGeometry(0.051, 0.0048, 8, 16, Math.PI * 0.62),
        this.steelWireMat
      );
      flWrap.rotation.z = Math.PI * 0.32;
      flWrap.position.set(0.035, 0.65, fz);
      turret.add(flWrap);
    }

    // Continuous taut Winch-Drum -> Fairlead-Sheave tangent wire segments!
    for (let i = 0; i < 2; i++) {
      const wc = winchConfigs[i];
      const fz = fairleadZs[i];
      const wSeg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0048, 0.0048, 1.0, 8),
        this.steelWireMat
      );
      this.placeSpanningWire(
        wSeg,
        new THREE.Vector3(wc.x, wc.y + 0.078, fz),
        new THREE.Vector3(0.035 - 0.038, 0.65 + 0.034, fz)
      );
      turret.add(wSeg);
    }

    const deckRamClevis = this.createTwinEarClevisBracket(
      0.11,
      0.085,
      0.11,
      this.brushedArmorSilverMat
    );
    deckRamClevis.position.set(0.38, 0.042, 0);
    turret.add(deckRamClevis);

    const luffHose = this.createHydraulicHose(
      [
        new THREE.Vector3(0.22, 0.09, 0.12),
        new THREE.Vector3(0.34, 0.22, 0.16),
        new THREE.Vector3(0.45, 0.24, 0.06),
      ],
      0.009
    );
    turret.add(luffHose);

    // 3. 3-STAGE '500TR' BOOM + UNIFIED SCULPTED NOSE HEAD + CONTINUOUS JOINED REEVING!
    const boomPivot = new THREE.Group();
    boomPivot.position.set(0.08, 0.34, 0);
    turret.add(boomPivot);

    const boomThroughPin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.028, 0.4, 16),
      this.chromePistonMat
    );
    boomThroughPin.rotation.x = Math.PI * 0.5;
    boomPivot.add(boomThroughPin);

    const stage1Len = 1.48;
    const stage1 = new THREE.Mesh(
      new THREE.BoxGeometry(stage1Len, 0.22, 0.22),
      boom500Mat
    );
    stage1.position.set(stage1Len * 0.5, 0, 0);
    boomPivot.add(stage1);

    const boomBellyClevis = this.createTwinEarClevisBracket(
      0.11,
      0.085,
      0.1,
      this.brushedArmorSilverMat
    );
    boomBellyClevis.rotation.z = Math.PI;
    boomBellyClevis.position.set(0.88, -0.11, 0);
    boomPivot.add(boomBellyClevis);

    const redCollar1 = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.238, 0.238),
      this.crimsonRedMat
    );
    redCollar1.position.set(stage1Len, 0, 0);
    boomPivot.add(redCollar1);

    // Solid welded Boom-Top Rope Guide Roller Cage (through-axle + side brackets, zero floating!)
    const buildBoomRollerCage = (xPos: number, topY: number): THREE.Group => {
      const cg = new THREE.Group();
      cg.position.set(xPos, topY, 0);
      for (const zSide of [-0.095, 0.095]) {
        const sideWall = new THREE.Mesh(
          new THREE.BoxGeometry(0.075, 0.085, 0.016),
          this.brushedArmorSilverMat
        );
        sideWall.position.set(0, 0.04, zSide);
        cg.add(sideWall);
      }
      const rollerAxle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.01, 0.01, 0.21, 12),
        this.chromePistonMat
      );
      rollerAxle.rotation.x = Math.PI * 0.5;
      rollerAxle.position.set(0, 0.052, 0);
      cg.add(rollerAxle);

      for (const fz of fairleadZs) {
        const roller = this.createGroovedPulleySheave(0.032, 0.022, this.brassFittingMat);
        roller.position.set(0, 0.052, fz);
        cg.add(roller);
      }
      const keeperBar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.005, 0.005, 0.21, 8),
        this.chromePistonMat
      );
      keeperBar.rotation.x = Math.PI * 0.5;
      keeperBar.position.set(0, 0.088, 0);
      cg.add(keeperBar);
      return cg;
    };
    boomPivot.add(buildBoomRollerCage(stage1Len - 0.03, 0.115));

    // Stage 2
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
      new THREE.BoxGeometry(0.07, 0.19, 0.19),
      this.crimsonRedMat
    );
    redCollar2.position.set(stage1Len + stage2Len * 0.85, 0, 0);
    stage2Group.add(redCollar2);
    stage2Group.add(buildBoomRollerCage(stage1Len + stage2Len * 0.85 - 0.025, 0.092));

    // Stage 3 + Unified Sculpted Multi-Sheave Crown & Rooster Nose Head!
    const stage3Group = new THREE.Group();
    stage2Group.add(stage3Group);

    const stage3Len = 0.88;
    const stage3 = new THREE.Mesh(
      new THREE.BoxGeometry(stage3Len, 0.135, 0.135),
      this.gunmetalFrameMat
    );
    stage3.position.set(stage1Len + stage2Len * 0.85 + stage3Len * 0.3, 0, 0);
    stage3Group.add(stage3);

    // Overlap noseGroup cleanly onto Stage 3 tip (stage3 ends at +0.74*stage3Len, nose at +0.72*stage3Len)
    const noseGroup = new THREE.Group();
    noseGroup.position.set(stage1Len + stage2Len * 0.85 + stage3Len * 0.72, 0, 0);
    stage3Group.add(noseGroup);

    const crownSheaveZs = [-0.055, 0.0, 0.055];
    const crownSheaveR = 0.068;
    const crownGrooveR = 0.062;

    // Unified Sculpted Bevel-Extruded Cheek Plates enclosing Stage-3 end, 3 Crown Sheaves & Rooster Sheave!
    const noseCheekShape = new THREE.Shape();
    noseCheekShape.moveTo(-0.12, -0.075);
    noseCheekShape.lineTo(-0.12, 0.085);
    noseCheekShape.lineTo(0.11, 0.105);
    noseCheekShape.lineTo(0.28, 0.095); // Forward rooster nose extension!
    noseCheekShape.lineTo(0.29, 0.015);
    noseCheekShape.lineTo(0.16, -0.105);
    noseCheekShape.lineTo(-0.02, -0.115);
    noseCheekShape.closePath();

    const noseCheekGeo = new THREE.ExtrudeGeometry(noseCheekShape, {
      depth: 0.012,
      bevelEnabled: true,
      bevelThickness: 0.003,
      bevelSize: 0.003,
      bevelSegments: 2,
    });

    for (const zCheek of [-0.092, -0.033, 0.021, 0.082]) {
      const cheek = new THREE.Mesh(noseCheekGeo, this.stealthCharcoalMat);
      cheek.position.z = zCheek;
      noseGroup.add(cheek);
    }

    // Welded top bridge plate joining all 4 nose cheeks to Stage-3 box boom
    const noseCollar = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.155, 0.19),
      this.crimsonRedMat
    );
    noseCollar.position.set(-0.05, 0.005, 0);
    noseGroup.add(noseCollar);

    // Solid steel through-axles for the 3 Crown Sheaves AND the Forward Rooster Sheave!
    const crownAxle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.018, 0.21, 16),
      this.chromePistonMat
    );
    crownAxle.rotation.x = Math.PI * 0.5;
    crownAxle.position.set(0.08, -0.015, 0);
    noseGroup.add(crownAxle);

    for (const sz of crownSheaveZs) {
      const cSheave = this.createGroovedPulleySheave(crownSheaveR, 0.026, this.brassFittingMat);
      cSheave.position.set(0.08, -0.015, sz);
      noseGroup.add(cSheave);

      // Continuous 180° top wire-wrap arc in EVERY crown sheave groove so left & right falls join seamlessly!
      const topWrap = new THREE.Mesh(
        new THREE.TorusGeometry(crownGrooveR, 0.0046, 8, 20, Math.PI),
        this.steelWireMat
      );
      topWrap.position.set(0.08, -0.015, sz);
      noseGroup.add(topWrap);
    }

    // Forward Auxiliary Rooster Sheave at (x = 0.24, y = 0.052, z = auxZ = +0.055) with solid axle!
    const roosterAxle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.014, 0.085, 14),
      this.chromePistonMat
    );
    roosterAxle.rotation.x = Math.PI * 0.5;
    roosterAxle.position.set(0.24, 0.052, 0.052);
    noseGroup.add(roosterAxle);

    const roosterSheave = this.createGroovedPulleySheave(0.044, 0.024, this.crimsonRedMat);
    roosterSheave.position.set(0.24, 0.052, auxZ);
    noseGroup.add(roosterSheave);

    const roosterWrap = new THREE.Mesh(
      new THREE.TorusGeometry(0.039, 0.0045, 8, 16, Math.PI * 0.65),
      this.steelWireMat
    );
    roosterWrap.rotation.z = -0.15;
    roosterWrap.position.set(0.24, 0.052, auxZ);
    noseGroup.add(roosterWrap);

    // Welded Dead-End Wedge-Socket Clevis under noseGroup at z = +0.055 (terminates 6th fall cleanly!)
    const deadEndSocket = this.createTwinEarClevisBracket(
      0.052,
      0.048,
      0.046,
      this.brushedArmorSilverMat
    );
    deadEndSocket.rotation.z = Math.PI;
    deadEndSocket.position.set(0.018, -0.11, auxZ);
    noseGroup.add(deadEndSocket);

    // =========================================================================
    // 100% CONTINUOUS HELICAL-REEVED 6-PART HOOK BLOCK + AUXILIARY WHIP HOOK!
    // =========================================================================
    const hookHangGroup = new THREE.Group();
    hookHangGroup.position.set(0.08, -0.015, 0);
    noseGroup.add(hookHangGroup);

    const lowerSheaveR = 0.062;
    const lowerGrooveR = 0.057;

    // 6 Continuous Helical-Crossover Falls:
    // Fall 0: Crown #1 (+X, z=-0.055) -> Lower #1 (+X, z=-0.055)
    // Fall 1: Lower #1 (-X, z=-0.055) -> Crown #2 (-X, z= 0.000) [Helical Crossover!]
    // Fall 2: Crown #2 (+X, z= 0.000) -> Lower #2 (+X, z= 0.000)
    // Fall 3: Lower #2 (-X, z= 0.000) -> Crown #3 (-X, z=+0.055) [Helical Crossover!]
    // Fall 4: Crown #3 (+X, z=+0.055) -> Lower #3 (+X, z=+0.055)
    // Fall 5: Lower #3 (-X, z=+0.055) -> Dead-End Wedge Socket (-0.062, -0.11, z=+0.055)!
    interface HelicalFallDef {
      mesh: THREE.Mesh;
      topLocal: THREE.Vector3;
      botLocal: THREE.Vector3;
      isDeadEnd?: boolean;
    }
    const helicalFalls: HelicalFallDef[] = [];
    const fallSpecs: Array<{
      tx: number;
      tz: number;
      bx: number;
      bz: number;
      isDeadEnd?: boolean;
    }> = [
      { tx: crownGrooveR, tz: -0.055, bx: lowerGrooveR, bz: -0.055 },
      { tx: -crownGrooveR, tz: 0.0, bx: -lowerGrooveR, bz: -0.055 },
      { tx: crownGrooveR, tz: 0.0, bx: lowerGrooveR, bz: 0.0 },
      { tx: -crownGrooveR, tz: 0.055, bx: -lowerGrooveR, bz: 0.0 },
      { tx: crownGrooveR, tz: 0.055, bx: lowerGrooveR, bz: 0.055 },
      { tx: -0.062, tz: 0.055, bx: -lowerGrooveR, bz: 0.055, isDeadEnd: true },
    ];
    for (const fs of fallSpecs) {
      const fallMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0046, 0.0046, 1.0, 8),
        this.steelWireMat
      );
      hookHangGroup.add(fallMesh);
      helicalFalls.push({
        mesh: fallMesh,
        topLocal: new THREE.Vector3(fs.tx, fs.isDeadEnd ? -0.105 : 0, fs.tz),
        botLocal: new THREE.Vector3(fs.bx, 0, fs.bz),
        isDeadEnd: fs.isDeadEnd,
      });
    }

    const lowerBlockGroup = new THREE.Group();
    hookHangGroup.add(lowerBlockGroup);

    // Solid steel through-axle across lowerBlockGroup so 3 lower sheaves never float!
    const lowerBlockAxle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.018, 0.225, 16),
      this.chromePistonMat
    );
    lowerBlockAxle.rotation.x = Math.PI * 0.5;
    lowerBlockGroup.add(lowerBlockAxle);

    for (const sz of crownSheaveZs) {
      const lSheave = this.createGroovedPulleySheave(lowerSheaveR, 0.025, this.brassFittingMat);
      lSheave.position.set(0, 0, sz);
      lowerBlockGroup.add(lSheave);

      // Continuous 180° BOTTOM wire-wrap arc in EVERY lower sheave groove!
      const botWrap = new THREE.Mesh(
        new THREE.TorusGeometry(lowerGrooveR, 0.0046, 8, 20, Math.PI),
        this.steelWireMat
      );
      botWrap.rotation.z = Math.PI;
      botWrap.position.set(0, 0, sz);
      lowerBlockGroup.add(botWrap);
    }

    // Sculpted chamfered hazard-striped block cheek plates + internal spacer tie-block
    const blockCore = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.075, 0.19),
      this.darkIronMat
    );
    blockCore.position.y = -0.088;
    lowerBlockGroup.add(blockCore);

    for (const zCheek of [-0.098, 0.098]) {
      const blockCheek = new THREE.Mesh(
        new THREE.BoxGeometry(0.155, 0.2, 0.018),
        redBallastMat
      );
      blockCheek.position.set(0, -0.022, zCheek);
      lowerBlockGroup.add(blockCheek);

      for (const by of [-0.075, 0.045]) {
        const bolt = this.makeHexBolt(0.008, 0.01);
        bolt.rotation.x = zCheek > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
        bolt.position.set(0, by, zCheek + Math.sign(zCheek) * 0.009);
        lowerBlockGroup.add(bolt);
      }
    }

    // Seamless Swivel Crosshead + Threaded Forged Hook Shank + Forged Crane Hook (ZERO gap!)
    const swivelCollar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.044, 0.05, 0.056, 16),
      this.gunmetalFrameMat
    );
    swivelCollar.position.y = -0.142;
    lowerBlockGroup.add(swivelCollar);

    const hookShank = new THREE.Mesh(
      new THREE.CylinderGeometry(0.021, 0.024, 0.072, 14),
      this.weatheredHookGoldMat
    );
    hookShank.position.set(0, -0.18, 0);
    lowerBlockGroup.add(hookShank);

    const cargoHook = new THREE.Mesh(
      new THREE.TorusGeometry(0.056, 0.02, 12, 24, Math.PI * 1.55),
      this.weatheredHookGoldMat
    );
    cargoHook.position.set(0.012, -0.245, 0);
    cargoHook.rotation.z = Math.PI * 0.62;
    lowerBlockGroup.add(cargoHook);

    const safetyLatch = new THREE.Mesh(
      new THREE.BoxGeometry(0.01, 0.056, 0.016),
      this.crimsonRedMat
    );
    safetyLatch.position.set(0.042, -0.215, 0);
    safetyLatch.rotation.z = 0.45;
    lowerBlockGroup.add(safetyLatch);

    // AUXILIARY WHIP-LINE GROUP hanging from Rooster Sheave (x = 0.24, y = 0.052, z = +0.055)!
    const auxWhipHangGroup = new THREE.Group();
    auxWhipHangGroup.position.set(0.24, 0.052, auxZ);
    noseGroup.add(auxWhipHangGroup);

    const auxWhipWire = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0044, 0.0044, 1.0, 8),
      this.steelWireMat
    );
    auxWhipHangGroup.add(auxWhipWire);

    const overhaulBallGroup = new THREE.Group();
    auxWhipHangGroup.add(overhaulBallGroup);

    const whipSocket = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.02, 0.045, 12),
      this.gunmetalFrameMat
    );
    whipSocket.position.y = 0.038;
    overhaulBallGroup.add(whipSocket);

    const headacheBall = new THREE.Mesh(
      new THREE.SphereGeometry(0.042, 18, 14),
      this.crimsonRedMat
    );
    overhaulBallGroup.add(headacheBall);

    const whipShank = new THREE.Mesh(
      new THREE.CylinderGeometry(0.013, 0.015, 0.048, 12),
      this.weatheredHookGoldMat
    );
    whipShank.position.y = -0.048;
    overhaulBallGroup.add(whipShank);

    const whipHook = new THREE.Mesh(
      new THREE.TorusGeometry(0.032, 0.012, 10, 18, Math.PI * 1.52),
      this.weatheredHookGoldMat
    );
    whipHook.position.set(0.008, -0.088, 0);
    whipHook.rotation.z = Math.PI * 0.62;
    overhaulBallGroup.add(whipHook);

    // Heavy Tie-Rod Hydraulic Luffing Cylinder!
    const luffActuator = this.createTieRodHydraulicActuator(
      0.046,
      0.66,
      0.68,
      this.darkIronMat
    );
    turret.add(luffActuator.group);

    // 2 Continuous Upper Boom Ropes:
    // [0] Main Hoist Rope: Fairlead #1 (z=-0.055) -> tangent onto Crown Sheave #1 top rim (z=-0.055)!
    // [1] Aux Whip Rope:   Fairlead #2 (z=+0.055) -> tangent onto Rooster Sheave top rim (z=+0.055)!
    const mainUpperBoomRope = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0048, 0.0048, 1.0, 8),
      this.steelWireMat
    );
    const auxUpperBoomRope = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0045, 0.0045, 1.0, 8),
      this.steelWireMat
    );
    turret.add(mainUpperBoomRope, auxUpperBoomRope);

    return (deploy: number, t: number) => {
      turret.rotation.y = Math.sin(t * 0.35) * 0.25;
      const pitch = THREE.MathUtils.lerp(0.42, 0.66, deploy);
      boomPivot.rotation.z = pitch;

      stage2Group.position.x = THREE.MathUtils.lerp(-0.42, 0.12, deploy);
      stage3Group.position.x = THREE.MathUtils.lerp(-0.36, 0.1, deploy);

      // Keep both 6-part main hook block AND auxiliary whip line plumb vertical under gravity!
      hookHangGroup.rotation.z = -pitch;
      auxWhipHangGroup.rotation.z = -pitch;

      const blockDrop = THREE.MathUtils.lerp(0.38, 0.66, deploy);
      lowerBlockGroup.position.y = -blockDrop;

      // Update all 6 continuous helical falls (including rotated dead-end socket anchor!)
      for (const f of helicalFalls) {
        const pTop = f.isDeadEnd
          ? f.topLocal.clone().applyAxisAngle(new THREE.Vector3(0, 0, 1), pitch)
          : f.topLocal;
        const pBot = new THREE.Vector3(f.botLocal.x, -blockDrop, f.botLocal.z);
        this.placeSpanningWire(f.mesh, pTop, pBot);
      }

      // Update auxiliary whip line & crimson overhaul ball
      const whipDrop = THREE.MathUtils.lerp(0.28, 0.52, deploy);
      overhaulBallGroup.position.set(0.039, -whipDrop, 0);
      this.placeSpanningWire(
        auxWhipWire,
        new THREE.Vector3(0.039, 0, 0),
        new THREE.Vector3(0.039, -whipDrop + 0.04, 0)
      );

      // Route Main Upper Rope tangent onto Crown Sheave #1 AND Aux Upper Rope tangent onto Rooster Sheave!
      const noseBaseX =
        stage1Len +
        stage2Len * 0.85 +
        stage3Len * 0.72 +
        stage2Group.position.x +
        stage3Group.position.x;

      const crownTopTurret = new THREE.Vector3(noseBaseX + 0.08, -0.015 + crownGrooveR, mainZ)
        .applyAxisAngle(new THREE.Vector3(0, 0, 1), pitch)
        .add(boomPivot.position);

      const roosterTopTurret = new THREE.Vector3(noseBaseX + 0.24, 0.052 + 0.039, auxZ)
        .applyAxisAngle(new THREE.Vector3(0, 0, 1), pitch)
        .add(boomPivot.position);

      this.placeSpanningWire(
        mainUpperBoomRope,
        new THREE.Vector3(0.035 + 0.02, 0.65 + 0.051, mainZ),
        crownTopTurret
      );
      this.placeSpanningWire(
        auxUpperBoomRope,
        new THREE.Vector3(0.035 + 0.02, 0.65 + 0.051, auxZ),
        roosterTopTurret
      );

      // Update Tie-Rod Hydraulic Luffing Cylinder between deck clevis & boom belly clevis!
      const pDeck = new THREE.Vector3(0.38, 0.11, 0);
      const pBoom = new THREE.Vector3(0.88, -0.175, 0)
        .applyAxisAngle(new THREE.Vector3(0, 0, 1), pitch)
        .add(boomPivot.position);
      this.updateTieRodHydraulicActuator(luffActuator, pDeck, pBoom);
    };
  }

  // ===========================================================================
  // #05 — ALPHA B1 / 700TR TRACKED SPIDER RESCUE CRANE + UNSTABLE COMPOUND POD
  // Upgraded with:
  // - Detailed bogie & carrier rollers, 10-bolt planetary sprocket hubs, & recoil springs
  // - Bolted FOPS/ROPS external roll-cage, pantograph wiper, roof beacon, & side steps
  // - Kingpin swing-post clevis turrets, gusseted knee clevises, tie-rod green rams + hoses,
  //   spherical ankle clevises, & 6-ribbed bolted ground pads on all 4 outrigger legs!
  // - Side hydraulic valve-bank chest with 3 pressure dial gauges + twin-fan oil cooler
  // - Side boom drag-chain (e-chain), tie-rod boom rams, under-boom rescue winch, grooved
  //   pulley crown with 4-part reeved hook block, & under-nose hydraulic stabilizer claw!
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
    const winchDrumMat = new THREE.MeshStandardMaterial({
      color: 0x363b43,
      map: this.cableDrumGrooveMap,
      roughness: 0.36,
      metalness: 0.82,
    });

    // 1. DETAILED CRAWLER UNDERCARRIAGE + VALVE MANIFOLD CHEST + FOPS-CAGED CAB
    const lowerHull = new THREE.Group();
    lowerHull.position.y = groundY;
    root.add(lowerHull);

    for (const zTrack of [-0.36, 0.36]) {
      const zSign = Math.sign(zTrack);
      const trackPod = new THREE.Group();
      trackPod.position.set(0, 0.21, zTrack);

      const beltMid = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.34, 0.22), treadMat);
      trackPod.add(beltMid);

      for (const xWheel of [-0.46, 0.46]) {
        const sprocket = new THREE.Mesh(
          new THREE.CylinderGeometry(0.17, 0.17, 0.225, 24),
          treadMat
        );
        sprocket.rotation.x = Math.PI * 0.5;
        sprocket.position.x = xWheel;
        trackPod.add(sprocket);

        // Planetary final-drive hub + 8 perimeter hex bolts!
        const hub = new THREE.Mesh(
          new THREE.CylinderGeometry(0.095, 0.095, 0.245, 16),
          this.gunmetalFrameMat
        );
        hub.rotation.x = Math.PI * 0.5;
        hub.position.x = xWheel;
        trackPod.add(hub);

        for (let b = 0; b < 8; b++) {
          const a = (b / 8) * Math.PI * 2;
          const bolt = this.makeHexBolt(0.007, 0.01);
          bolt.rotation.x = zSign * Math.PI * 0.5;
          bolt.position.set(
            xWheel + Math.cos(a) * 0.065,
            Math.sin(a) * 0.065,
            zSign * 0.123
          );
          trackPod.add(bolt);
        }
      }

      // 5 Lower track bogie rollers + recoil idler tension spring along outer frame!
      for (let r = -2; r <= 2; r++) {
        const bogie = new THREE.Mesh(
          new THREE.CylinderGeometry(0.038, 0.038, 0.24, 12),
          this.stealthCharcoalMat
        );
        bogie.rotation.x = Math.PI * 0.5;
        bogie.position.set(r * 0.16, -0.11, 0);
        trackPod.add(bogie);
      }

      const sideArmor = new THREE.Mesh(
        new THREE.BoxGeometry(0.84, 0.14, 0.248),
        this.marsCreamWhiteMat
      );
      sideArmor.position.y = 0.02;
      trackPod.add(sideArmor);

      // Bolted H-beam cross-brackets tying track frames into central hull!
      for (const xBrk of [-0.28, 0.28]) {
        const gus = this.createBoltedGussetBracket(0.095, 0.075, this.brushedArmorSilverMat);
        gus.rotation.y = zSign > 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
        gus.position.set(xBrk, 0.02, -zSign * 0.11);
        trackPod.add(gus);
      }

      lowerHull.add(trackPod);
    }

    const centerBelly = new THREE.Mesh(
      new THREE.BoxGeometry(0.88, 0.36, 0.54),
      this.gunmetalFrameMat
    );
    centerBelly.position.y = 0.36;
    lowerHull.add(centerBelly);

    // Side Hydraulic Outrigger Valve-Bank Manifold Chest + 3 Pressure Gauges + Quick Couplers!
    const valveChest = new THREE.Group();
    valveChest.position.set(0.18, 0.42, 0.31);
    const chestBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.16, 0.09),
      this.stealthCharcoalMat
    );
    valveChest.add(chestBox);
    for (let gIdx = -1; gIdx <= 1; gIdx++) {
      const dial = new THREE.Mesh(
        new THREE.CylinderGeometry(0.022, 0.022, 0.016, 12),
        this.marsCreamWhiteMat
      );
      dial.rotation.x = Math.PI * 0.5;
      dial.position.set(gIdx * 0.075, 0.03, 0.048);
      valveChest.add(dial);

      const coupler = new THREE.Mesh(
        new THREE.CylinderGeometry(0.01, 0.01, 0.032, 8),
        gIdx === 0 ? this.crimsonRedMat : this.brassFittingMat
      );
      coupler.rotation.x = Math.PI * 0.5;
      coupler.position.set(gIdx * 0.075, -0.04, 0.055);
      valveChest.add(coupler);
    }
    lowerHull.add(valveChest);

    // Panoramic Forward Operator Cab + Bolted FOPS/ROPS External Roll-Cage + Wiper + Steps!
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

    // Pantograph front windshield wiper
    const wiperArm = new THREE.Mesh(
      new THREE.BoxGeometry(0.012, 0.22, 0.012),
      this.stealthCharcoalMat
    );
    wiperArm.position.set(-0.255, 0.08, 0.04);
    wiperArm.rotation.x = -0.22;
    cabGroup.add(wiperArm);

    const limeRoofCrown = new THREE.Mesh(
      new THREE.BoxGeometry(0.48, 0.085, 0.44),
      this.limeRescueGreenMat
    );
    limeRoofCrown.position.y = 0.27;
    cabGroup.add(limeRoofCrown);

    // External tubular FOPS/ROPS protective roll-cage bars + roof amber strobe!
    for (const zCage of [-0.225, 0.225]) {
      const frontPillar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.014, 0.014, 0.58, 10),
        this.stealthCharcoalMat
      );
      frontPillar.position.set(-0.245, 0.02, zCage);
      cabGroup.add(frontPillar);

      const topBar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.014, 0.014, 0.5, 10),
        this.stealthCharcoalMat
      );
      topBar.rotation.z = Math.PI * 0.5;
      topBar.position.set(0, 0.325, zCage);
      cabGroup.add(topBar);
    }
    for (let gBar = -2; gBar <= 2; gBar++) {
      const fopsCross = new THREE.Mesh(
        new THREE.CylinderGeometry(0.008, 0.008, 0.45, 8),
        this.gunmetalFrameMat
      );
      fopsCross.rotation.x = Math.PI * 0.5;
      fopsCross.position.set(gBar * 0.095, 0.335, 0);
      cabGroup.add(fopsCross);
    }

    const cabBeacon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.034, 0.06, 12),
      this.amberWorkLightEmitMat
    );
    cabBeacon.position.set(0.14, 0.36, 0.14);
    cabGroup.add(cabBeacon);

    // Side operator boarding step-stirrup + grab handrail
    const stepBracket = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.12, 0.08),
      this.brushedArmorSilverMat
    );
    stepBracket.position.set(-0.04, -0.32, 0.24);
    cabGroup.add(stepBracket);

    for (const zLamp of [-0.09, 0.09]) {
      const lamp = new THREE.Mesh(
        new THREE.CylinderGeometry(0.024, 0.024, 0.024, 12),
        this.amberWorkLightEmitMat
      );
      lamp.rotation.z = Math.PI * 0.5;
      lamp.position.set(-0.242, -0.22, zLamp);
      cabGroup.add(lamp);
    }
    lowerHull.add(cabGroup);

    // 2. 4 CRUCIFORM SPIDER LEGS WITH KINGPIN CLEVIS TURRETS, TIE-ROD RAMS & RIBBED FOOT JACKS!
    const legAngles = [Math.PI * 0.26, Math.PI * 0.74, -Math.PI * 0.74, -Math.PI * 0.26];
    for (const ang of legAngles) {
      const legGroup = new THREE.Group();
      legGroup.position.y = 0.0;
      legGroup.rotation.y = ang;

      const reach = 1.48;

      // Heavy Kingpin Swing-Post Clevis Turret bolted to chassis corner (x = 0.32)!
      const swingTurret = new THREE.Group();
      swingTurret.position.set(0.3, 0.62, 0);
      for (const yEar of [-0.26, 0.26]) {
        const earPlate = this.createBoltedSplicePlate(
          0.18,
          0.16,
          0.024,
          2,
          2,
          this.brushedArmorSilverMat
        );
        earPlate.rotation.x = Math.PI * 0.5;
        earPlate.position.y = yEar;
        swingTurret.add(earPlate);
      }
      const kingpin = new THREE.Mesh(
        new THREE.CylinderGeometry(0.058, 0.058, 0.56, 16),
        this.gunmetalFrameMat
      );
      swingTurret.add(kingpin);
      legGroup.add(swingTurret);

      // Upper & Lower Wishbone Arms with Bolted Twin-Ear Clevis Brackets at BOTH ends!
      const upperArm = new THREE.Mesh(
        new THREE.BoxGeometry(1.12, 0.125, 0.135),
        this.marsCreamWhiteMat
      );
      upperArm.position.set(0.88, 0.88, 0);
      upperArm.rotation.z = 0.07;
      legGroup.add(upperArm);

      const lowerArm = new THREE.Mesh(
        new THREE.BoxGeometry(1.12, 0.135, 0.145),
        this.gunmetalFrameMat
      );
      lowerArm.position.set(0.88, 0.43, 0);
      lowerArm.rotation.z = -0.12;
      legGroup.add(lowerArm);

      // Bolted Knee Clevis Brackets where wishbones pin into kingpin & outer jack!
      for (const [kx, ky] of [
        [0.36, 0.84],
        [0.36, 0.49],
        [1.4, 0.92],
        [1.4, 0.36],
      ]) {
        const kneeClevis = this.createTwinEarClevisBracket(
          0.085,
          0.075,
          0.165,
          this.brushedArmorSilverMat
        );
        kneeClevis.rotation.z = kx < 0.8 ? -Math.PI * 0.5 : Math.PI * 0.5;
        kneeClevis.position.set(kx, ky, 0);
        legGroup.add(kneeClevis);
      }

      // Tie-Rod Chartreuse-Lime Outrigger Hydraulic Cylinder + Looped Hydraulic Hose!
      const legAct = this.createTieRodHydraulicActuator(
        0.028,
        0.42,
        0.44,
        this.limeRescueGreenMat
      );
      this.updateTieRodHydraulicActuator(
        legAct,
        new THREE.Vector3(0.48, 0.52, 0.095),
        new THREE.Vector3(1.16, 0.86, 0.095)
      );
      legGroup.add(legAct.group);

      const legHose = this.createHydraulicHose(
        [
          new THREE.Vector3(0.32, 0.56, 0.09),
          new THREE.Vector3(0.44, 0.68, 0.15),
          new THREE.Vector3(0.58, 0.58, 0.11),
        ],
        0.0075
      );
      legGroup.add(legHose);

      // Vertical Stepped Adsorption Jack Column + Coil-Sprung Rod + 6-Ribbed Bolted Ground Pad!
      const topJackCap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.095, 0.095, 0.08, 18),
        this.stealthCharcoalMat
      );
      topJackCap.position.set(reach, 1.09, 0);
      legGroup.add(topJackCap);

      const upperJackBox = new THREE.Mesh(
        new THREE.BoxGeometry(0.21, 0.24, 0.21),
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

      for (let s = 0; s < 5; s++) {
        const coil = new THREE.Mesh(
          new THREE.TorusGeometry(0.066, 0.013, 8, 18),
          this.limeRescueGreenMat
        );
        coil.rotation.x = Math.PI * 0.5;
        coil.position.set(reach, 0.58 + s * 0.04, 0);
        legGroup.add(coil);
      }

      const lowerAnkle = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.24, 0.22),
        this.gunmetalFrameMat
      );
      lowerAnkle.position.set(reach, 0.29, 0);
      legGroup.add(lowerAnkle);

      // Spherical ball-joint ankle clevis + 6 radial stiffener gusset ribs on ground disc!
      const ankleClevis = this.createTwinEarClevisBracket(
        0.11,
        0.085,
        0.13,
        this.safetyYellowMat
      );
      ankleClevis.position.set(reach, 0.055, 0);
      legGroup.add(ankleClevis);

      const footDisc = new THREE.Mesh(
        new THREE.CylinderGeometry(0.2, 0.24, 0.055, 24),
        this.stealthCharcoalMat
      );
      footDisc.position.set(reach, 0.0275, 0);
      legGroup.add(footDisc);

      for (let r = 0; r < 6; r++) {
        const ra = (r / 6) * Math.PI * 2;
        const padRib = new THREE.Mesh(
          new THREE.BoxGeometry(0.09, 0.045, 0.016),
          this.brushedArmorSilverMat
        );
        padRib.position.set(
          reach + Math.cos(ra) * 0.145,
          0.065,
          Math.sin(ra) * 0.145
        );
        padRib.rotation.y = -ra;
        legGroup.add(padRib);
      }

      lowerHull.add(legGroup);
    }

    // 3. SLEWING UPPER SUPERSTRUCTURE + OIL COOLER + DRAG-CHAIN 'B1' BOOM + PULLEY WINCH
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

    // Twin-fan hydraulic oil-cooler radiator shroud on -Z flank!
    const oilCooler = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.24, 0.065),
      this.stealthCharcoalMat
    );
    oilCooler.position.set(0.08, 0.23, -0.34);
    upperDeck.add(oilCooler);
    for (const fx of [-0.02, 0.18]) {
      const fanRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.075, 0.01, 8, 16),
        this.brushedArmorSilverMat
      );
      fanRing.position.set(fx, 0.23, -0.375);
      upperDeck.add(fanRing);
    }

    // 3 Vertical chrome accumulator cylinders with bolted manifold clamp bracket on +Z flank
    const accumBracket = this.createBoltedSplicePlate(0.28, 0.055, 0.024, 4, 1, this.gunmetalFrameMat);
    accumBracket.position.set(-0.08, 0.24, 0.33);
    upperDeck.add(accumBracket);

    for (let c = -1; c <= 1; c++) {
      const accum = new THREE.Mesh(
        new THREE.CylinderGeometry(0.026, 0.026, 0.24, 14),
        this.chromePistonMat
      );
      accum.position.set(-0.08 + c * 0.075, 0.24, 0.345);
      upperDeck.add(accum);
    }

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

    // Heavy Bolted Boom-Heel Twin-Ear Clevis Trunnions on upperDeck!
    for (const zEar of [-0.15, 0.15]) {
      const heelBrk = this.createBoltedSplicePlate(
        0.22,
        0.26,
        0.022,
        2,
        2,
        this.brushedArmorSilverMat
      );
      heelBrk.position.set(-0.16, 0.24, zEar);
      if (zEar < 0) heelBrk.rotation.y = Math.PI;
      upperDeck.add(heelBrk);
    }

    // 'B1' Rescue Boom + Side Drag-Chain + Tie-Rod Hydraulics + Pulley Winch + Nose Claw!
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

    // Side-mounted articulated Energy Drag-Chain (e-chain) carrier along +Z side of boom!
    const eChainTop = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.038, 0.052),
      this.stealthCharcoalMat
    );
    eChainTop.position.set(-0.75, 0.065, 0.148);
    boomPivot.add(eChainTop);
    const eChainLoop = new THREE.Mesh(
      new THREE.TorusGeometry(0.055, 0.022, 8, 14, Math.PI),
      this.stealthCharcoalMat
    );
    eChainLoop.rotation.z = Math.PI * 0.5;
    eChainLoop.position.set(-1.32, 0.01, 0.148);
    boomPivot.add(eChainLoop);

    // Upper gunmetal cheek armor + Tie-Rod Upper Knuckle Cylinder in bolted clevis brackets!
    const upperCheek = new THREE.Mesh(
      new THREE.BoxGeometry(0.58, 0.16, 0.27),
      this.gunmetalFrameMat
    );
    upperCheek.position.set(-0.56, 0.14, 0);
    boomPivot.add(upperCheek);

    const topAct = this.createTieRodHydraulicActuator(0.032, 0.36, 0.36, this.gunmetalFrameMat);
    this.updateTieRodHydraulicActuator(
      topAct,
      new THREE.Vector3(-0.06, 0.22, 0),
      new THREE.Vector3(-0.58, 0.22, 0)
    );
    boomPivot.add(topAct.group);

    // Twin Chartreuse-Lime Tie-Rod Hydraulic Cylinders flanking the rescue boom!
    const sideBoomRams: Array<{ act: TieRodActuator; zCyl: number }> = [];
    for (const zCyl of [-0.175, 0.175]) {
      const boomLug = this.createTwinEarClevisBracket(0.07, 0.06, 0.06, this.brushedArmorSilverMat);
      boomLug.rotation.z = Math.PI;
      boomLug.position.set(-0.98, -0.09, zCyl);
      boomPivot.add(boomLug);

      const act = this.createTieRodHydraulicActuator(
        0.028,
        0.52,
        0.58,
        this.limeRescueGreenMat
      );
      upperDeck.add(act.group);
      sideBoomRams.push({ act, zCyl });
    }

    // Under-Boom Grooved Hydraulic Rescue Winch Drum + Pillow-Block Brackets!
    const boomWinch = new THREE.Mesh(
      new THREE.CylinderGeometry(0.065, 0.065, 0.22, 20),
      winchDrumMat
    );
    boomWinch.rotation.x = Math.PI * 0.5;
    boomWinch.position.set(-0.42, 0.22, 0);
    boomPivot.add(boomWinch);

    // 'B1' Nose Head + Grooved Twin Crown Pulley Sheaves + Keeper Bails + Stabilizer Claw!
    const b1Nose = new THREE.Group();
    b1Nose.position.set(-mainBoomLen * 0.96, 0.02, 0);
    boomPivot.add(b1Nose);

    const noseShroud = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.32, 0.26),
      b1HeadMat
    );
    noseShroud.rotation.z = 0.45;
    b1Nose.add(noseShroud);

    for (const zRoller of [-0.095, 0.095]) {
      const sheave = this.createGroovedPulleySheave(0.105, 0.046, this.brassFittingMat);
      sheave.position.set(-0.02, 0.18, zRoller);
      b1Nose.add(sheave);

      // Taut hoist wire from boom winch to top rim of each crown sheave!
      const topWire = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0048, 0.0048, 1.0, 8),
        this.steelWireMat
      );
      this.placeSpanningWire(
        topWire,
        new THREE.Vector3(-0.42, 0.282, zRoller),
        new THREE.Vector3(-mainBoomLen * 0.96 - 0.02, 0.3, zRoller)
      );
      boomPivot.add(topWire);
    }

    // Auxiliary articulated 2-jaw hydraulic stabilizer claw bolted to nose tip!
    const noseClaw = new THREE.Group();
    noseClaw.position.set(-0.22, 0.06, 0);
    const clawMount = this.createTwinEarClevisBracket(0.065, 0.055, 0.08, this.limeRescueGreenMat);
    clawMount.rotation.z = Math.PI * 0.5;
    noseClaw.add(clawMount);
    for (const yJaw of [-1, 1]) {
      const jawFinger = new THREE.Mesh(
        new THREE.BoxGeometry(0.11, 0.024, 0.068),
        this.gunmetalFrameMat
      );
      jawFinger.position.set(-0.075, yJaw * 0.048, 0);
      jawFinger.rotation.z = -yJaw * 0.25;
      noseClaw.add(jawFinger);
    }
    b1Nose.add(noseClaw);

    const limePin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.032, 0.31, 16),
      this.limeRescueGreenMat
    );
    limePin.rotation.x = Math.PI * 0.5;
    limePin.position.set(-0.11, -0.1, 0);
    b1Nose.add(limePin);

    // 4-Part Reeved Twin-Sheave Rescue Pulley Hook Block!
    const rescueHookGroup = new THREE.Group();
    rescueHookGroup.position.set(-0.08, 0.14, 0);
    b1Nose.add(rescueHookGroup);

    const rescueFalls: Array<{ mesh: THREE.Mesh; xOff: number; z: number }> = [];
    for (const zW of [-0.095, 0.095]) {
      for (const sgn of [-1, 1]) {
        const wire = new THREE.Mesh(
          new THREE.CylinderGeometry(0.0045, 0.0045, 1.0, 8),
          this.steelWireMat
        );
        rescueHookGroup.add(wire);
        rescueFalls.push({ mesh: wire, xOff: sgn * 0.075, z: zW });
      }
    }

    const rescueLowerBlock = new THREE.Group();
    rescueHookGroup.add(rescueLowerBlock);

    for (const zS of [-0.055, 0.055]) {
      const lowSheave = this.createGroovedPulleySheave(0.062, 0.028, this.brassFittingMat);
      lowSheave.position.set(0, 0, zS);
      rescueLowerBlock.add(lowSheave);
    }
    const hookBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.15, 0.22, 0.16),
      this.gunmetalFrameMat
    );
    hookBody.position.y = -0.04;
    rescueLowerBlock.add(hookBody);

    const hookProng = new THREE.Mesh(
      new THREE.TorusGeometry(0.068, 0.024, 10, 20, Math.PI * 1.5),
      this.weatheredHookGoldMat
    );
    hookProng.position.y = -0.22;
    hookProng.rotation.z = Math.PI * 0.72;
    rescueLowerBlock.add(hookProng);

    // 4. 'UNSTABLE COMPOUND' BIO-CONTAINMENT POD WITH BOLTED SHOCK BRACKETS & GAUGE!
    const podGroup = new THREE.Group();
    podGroup.position.set(-1.38, groundY + 0.22, 0.88);
    podGroup.rotation.y = 0.42;

    const bioCore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.15, 0.62, 20),
      this.limeBioCoreEmitMat
    );
    bioCore.rotation.z = Math.PI * 0.5;
    podGroup.add(bioCore);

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
      const xCenterPlate = this.createBoltedSplicePlate(0.11, 0.11, 0.016, 2, 2);
      xCenterPlate.position.z = zFace + Math.sign(zFace) * 0.012;
      if (zFace < 0) xCenterPlate.rotation.y = Math.PI;
      podGroup.add(xCenterPlate);
    }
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

      // 6 Cryo-seal perimeter bolts around end lock dial
      for (let b = 0; b < 6; b++) {
        const ba = (b / 6) * Math.PI * 2;
        const bolt = this.makeHexBolt(0.007, 0.01);
        bolt.rotation.z = xCap > 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
        bolt.position.set(
          xCap + Math.sign(xCap) * 0.055,
          Math.cos(ba) * 0.075,
          Math.sin(ba) * 0.075
        );
        podGroup.add(bolt);
      }
    }
    // Top Bourdon pressure gauge + brass relief valve
    const podValve = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.016, 0.055, 10),
      this.brassFittingMat
    );
    podValve.position.set(0.18, 0.23, 0);
    podGroup.add(podValve);
    root.add(podGroup);

    return (deploy: number, t: number) => {
      upperDeck.rotation.y = Math.sin(t * 0.36) * 0.24;
      const boomPitch = THREE.MathUtils.lerp(-0.44, -0.7, deploy);
      boomPivot.rotation.z = boomPitch;
      rescueHookGroup.rotation.z = -boomPitch;

      const drop = THREE.MathUtils.lerp(0.46, 0.72, deploy);
      rescueLowerBlock.position.y = -drop;
      for (const rf of rescueFalls) {
        this.placeSpanningWire(
          rf.mesh,
          new THREE.Vector3(rf.xOff, 0, rf.z),
          new THREE.Vector3(rf.xOff * 0.7, -drop, rf.z * 0.58)
        );
      }

      // Live Tie-Rod Side Boom Hydraulic Rams
      for (const sbr of sideBoomRams) {
        const pTurret = new THREE.Vector3(-0.04, 0.11, sbr.zCyl);
        const pBoomLug = new THREE.Vector3(-0.98, -0.14, sbr.zCyl)
          .applyAxisAngle(new THREE.Vector3(0, 0, 1), boomPitch)
          .add(boomPivot.position);
        this.updateTieRodHydraulicActuator(sbr.act, pTurret, pBoomLug);
      }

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

    ctx.strokeStyle = 'rgba(42,24,12,0.35)';
    ctx.lineWidth = 3;
    ctx.strokeRect(8, 8, 240, 496);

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
      ctx.fillStyle = '#78623c';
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
