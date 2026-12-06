import * as THREE from 'three';

export type FactorySystemId =
  | 'OSHA_MEZZANINE_STAIR_FLIGHT'
  | 'SWITCHBACK_STAIR_TOWER'
  | 'PIPE_CROSSOVER_STAIR_BRIDGE'
  | 'MULTI_TIER_ASME_PIPE_RACK'
  | 'HIGH_PRESSURE_MANIFOLD_SKID'
  | 'PROCEDURAL_FACTORY_BAY_MODULE';

export type PipeFluidType =
  | 'HIGH_PRESSURE_STEAM'
  | 'PROCESS_WATER'
  | 'COMPRESSED_AIR'
  | 'HYDRAULIC_OIL'
  | 'FIRE_SUPPRESSION'
  | 'CRYO_COOLANT';

export interface FactorySystemSpec {
  id: FactorySystemId;
  index: number; // 1..6
  code: string;
  name: string;
  category: string;
  summary: string;
  defaultCamDist: number;
  defaultCamPitch: number;
  defaultCamYaw: number;
  targetOffsetY: number;
  floorY: number;
}

export interface BuiltFactorySystem {
  id: FactorySystemId;
  spec: FactorySystemSpec;
  root: THREE.Group;
  /** Live actuation callback: deploy in [0..1] actuates OS&Y handwheels, stems, & gauges! */
  updateKinematics: (deploy: number, timeSec: number) => void;
}

export interface ProceduralStairFlightOptions {
  /** World/local start point at bottom floor center of first riser base */
  start: THREE.Vector3;
  /** Total vertical elevation gain (m) */
  totalRise: number;
  /** Clear tread width between stringer webs (m, OSHA min ~0.91m) */
  width?: number;
  /** Horizontal tread run per step (m, default 0.28m / 11") */
  treadRun?: number;
  /** Yaw direction of ascent in XZ plane (0 = ascends along +X) */
  yaw?: number;
  /** Include left / right handrails */
  railLeft?: boolean;
  railRight?: boolean;
  /** Optional top grated platform length extending forward from top nose (m) */
  topPlatformLength?: number;
  /** Optional support columns under top platform down to floorY */
  supportFloorY?: number;
}

export interface ProceduralPipeRunOptions {
  waypoints: THREE.Vector3[];
  radius: number;
  fluid: PipeFluidType;
  flangeAtStart?: boolean;
  flangeAtEnd?: boolean;
  flangeInterval?: number; // Add intermediate bolted flange joints on long straight spools
  flowLabel?: boolean;
  insulated?: boolean;
}

interface AnimatedValveRef {
  handwheel?: THREE.Object3D;
  risingStem?: THREE.Object3D;
  stemBaseY: number;
  stemStroke: number;
  gaugeNeedle?: THREE.Object3D;
}

export const FACTORY_SYSTEM_CATALOG: FactorySystemSpec[] = [
  {
    id: 'OSHA_MEZZANINE_STAIR_FLIGHT',
    index: 1,
    code: 'STR-MEZ',
    name: 'Procedural OSHA Mezzanine Steel Staircase & Grated Catwalk',
    category: 'Mitered C10 Stringers, Serrated Bar-Grating Treads & Return-Loop Rails',
    summary:
      'Parametric 10-riser C10x15.3 channel-stringer stair flight with grouted anchor shoes, serrated open steel bar-grating treads, yellow abrasive bullnoses, continuous 1.5" smooth-bent handrails with 180° safety returns, 4" kickplates, and W8 H-beam platform.',
    defaultCamDist: 4.45,
    defaultCamPitch: 0.22,
    defaultCamYaw: -0.64,
    targetOffsetY: 0.12,
    floorY: -1.35,
  },
  {
    id: 'SWITCHBACK_STAIR_TOWER',
    index: 2,
    code: 'STR-TWR',
    name: 'Multi-Tier 180° Switchback Industrial Access Stair Tower',
    category: 'Braced 4-Column W8 Frame, Mid Turn-Landing & Twin OSHA Flights',
    summary:
      'Self-supporting 4-column W-beam industrial stair tower with turnbuckle X-bracing, bolted shear gussets, lower stair flight, intermediate grated 180° switchback landing with perimeter toe-boards, upper flight, and top catwalk deck.',
    defaultCamDist: 4.95,
    defaultCamPitch: 0.18,
    defaultCamYaw: 0.68,
    targetOffsetY: 0.25,
    floorY: -1.65,
  },
  {
    id: 'PIPE_CROSSOVER_STAIR_BRIDGE',
    index: 3,
    code: 'STR-XVR',
    name: 'Equipment & Pipe-Rack Crossover Stair Bridge',
    category: 'Symmetric Twin-Flight OSHA Bridge Spanning Live 3-Line ASME Pipe Header',
    summary:
      'Dual-flight industrial crossover bridge with grated central walkway, kickplates, and closed-loop tubular guardrails spanning cleanly over a live 3-line ASME flanged pipe sleeper rack with U-bolt clamps and rising-stem OS&Y gate valves.',
    defaultCamDist: 4.55,
    defaultCamPitch: 0.24,
    defaultCamYaw: -0.56,
    targetOffsetY: -0.08,
    floorY: -1.25,
  },
  {
    id: 'MULTI_TIER_ASME_PIPE_RACK',
    index: 4,
    code: 'PIP-RCK',
    name: '2-Tier Structural W-Beam ASME Pipe Rack & Thermal Expansion Loop',
    category: '1.5D Long-Radius Elbows, Weld-Neck Flanges, Pipe Shoes & Control Bypass',
    summary:
      'Twin W-beam portal bents carrying 5 color-coded ANSI A13.1 pipelines: stainless-banded insulated steam line on sliding T-shoes, U-bolt clamped water/air/fire lines, U-bend thermal expansion loop, and drop-down OS&Y + pneumatic control valve bypass.',
    defaultCamDist: 4.65,
    defaultCamPitch: 0.18,
    defaultCamYaw: 0.58,
    targetOffsetY: 0.08,
    floorY: -1.45,
  },
  {
    id: 'HIGH_PRESSURE_MANIFOLD_SKID',
    index: 5,
    code: 'PIP-MFD',
    name: 'ASME Pressure Vessel, 4-Branch Header & Valve Skid',
    category: 'Ellipsoidal-Head Receiver, OS&Y Gate Valves, Diaphragm Actuators & Syphon Gauges',
    summary:
      'Grouted steel process skid with a vertical ASME pressure vessel & sight-glass level gauge, 4-branch raised-face flanged distribution header, spoked-handwheel OS&Y gate valves, pneumatic diaphragm control valves, Y-strainer, and coiled-syphon pressure gauges.',
    defaultCamDist: 3.85,
    defaultCamPitch: 0.22,
    defaultCamYaw: -0.52,
    targetOffsetY: -0.05,
    floorY: -1.28,
  },
  {
    id: 'PROCEDURAL_FACTORY_BAY_MODULE',
    index: 6,
    code: 'FAC-BAY',
    name: 'Integrated Procedural Factory Bay (Mezzanine Stairs + Overhead Piping)',
    category: 'Turnkey Procedural Factory Generator Slice: Walkways + Multi-Level Piping',
    summary:
      'Demonstrates the combined procedural Factory Generator: structural W-beam columns, mezzanine grated catwalk & OSHA access staircase integrated seamlessly with an overhead 2-tier pipe rack, spring-hung branch drops, and floor manifold skid.',
    defaultCamDist: 5.35,
    defaultCamPitch: 0.2,
    defaultCamYaw: -0.62,
    targetOffsetY: 0.18,
    floorY: -1.55,
  },
];

export class IndustrialFactorySystemsLibrary {
  private disposed = false;
  private emitMicroBolts = true;

  // Shared Industrial Steel, Grating, Safety & ASME Piping PBR Materials
  private readonly galvanizedSteelMat: THREE.MeshStandardMaterial;
  private readonly structuralGunmetalMat: THREE.MeshStandardMaterial;
  private readonly darkIronMat: THREE.MeshStandardMaterial;
  private readonly safetyYellowRailMat: THREE.MeshStandardMaterial;
  private readonly abrasiveNosingMat: THREE.MeshStandardMaterial;
  private readonly barGratingMat: THREE.MeshStandardMaterial;
  private readonly concretePlinthMat: THREE.MeshStandardMaterial;
  private readonly chromeStemMat: THREE.MeshStandardMaterial;
  private readonly brassInstrumentMat: THREE.MeshStandardMaterial;
  private readonly crimsonHandwheelMat: THREE.MeshStandardMaterial;
  private readonly actuatorGreenMat: THREE.MeshStandardMaterial;
  private readonly gasketGraphiteMat: THREE.MeshStandardMaterial;
  private readonly sightGlassMat: THREE.MeshStandardMaterial;
  private readonly gaugeDialMat: THREE.MeshStandardMaterial;

  // ANSI/ASME A13.1 Fluid Pipe Materials
  private readonly fluidMats: Record<PipeFluidType, THREE.MeshStandardMaterial>;
  private readonly fluidLabelMats: Record<PipeFluidType, THREE.MeshStandardMaterial>;

  // Procedural Canvas Textures
  private readonly gratingMap: THREE.CanvasTexture;
  private readonly gratingAlphaMap: THREE.CanvasTexture;
  private readonly nosingDiamondMap: THREE.CanvasTexture;
  private readonly steamLaggingMap: THREE.CanvasTexture;
  private readonly gaugeDialMap: THREE.CanvasTexture;
  private readonly flowTextures: THREE.CanvasTexture[] = [];

  // Shared Fastener Geometry
  private readonly hexBoltGeo = new THREE.CylinderGeometry(1, 1, 1, 6);

  constructor() {
    const grat = this.makeOpenBarGratingTextures();
    this.gratingMap = grat.colorMap;
    this.gratingAlphaMap = grat.alphaMap;
    this.nosingDiamondMap = this.makeSafetyNosingTexture();
    this.steamLaggingMap = this.makeInsulatedLaggingTexture();
    this.gaugeDialMap = this.makePressureGaugeDialTexture();

    this.galvanizedSteelMat = new THREE.MeshStandardMaterial({
      color: 0xbac4cf,
      roughness: 0.34,
      metalness: 0.82,
    });
    this.structuralGunmetalMat = new THREE.MeshStandardMaterial({
      color: 0x343c47,
      roughness: 0.46,
      metalness: 0.72,
    });
    this.darkIronMat = new THREE.MeshStandardMaterial({
      color: 0x1d2128,
      roughness: 0.52,
      metalness: 0.68,
    });
    this.safetyYellowRailMat = new THREE.MeshStandardMaterial({
      color: 0xf0b418,
      roughness: 0.32,
      metalness: 0.24,
    });
    this.abrasiveNosingMat = new THREE.MeshStandardMaterial({
      map: this.nosingDiamondMap,
      roughness: 0.58,
      metalness: 0.22,
    });
    this.barGratingMat = new THREE.MeshStandardMaterial({
      map: this.gratingMap,
      alphaMap: this.gratingAlphaMap,
      alphaTest: 0.42,
      side: THREE.DoubleSide,
      roughness: 0.38,
      metalness: 0.82,
    });
    this.concretePlinthMat = new THREE.MeshStandardMaterial({
      color: 0x6b7078,
      roughness: 0.86,
      metalness: 0.05,
    });
    this.chromeStemMat = new THREE.MeshStandardMaterial({
      color: 0xeef3f8,
      roughness: 0.1,
      metalness: 0.96,
    });
    this.brassInstrumentMat = new THREE.MeshStandardMaterial({
      color: 0xd6a648,
      roughness: 0.26,
      metalness: 0.88,
    });
    this.crimsonHandwheelMat = new THREE.MeshStandardMaterial({
      color: 0xc42622,
      roughness: 0.34,
      metalness: 0.35,
    });
    this.actuatorGreenMat = new THREE.MeshStandardMaterial({
      color: 0x1f7a54,
      roughness: 0.32,
      metalness: 0.42,
    });
    this.gasketGraphiteMat = new THREE.MeshStandardMaterial({
      color: 0x111317,
      roughness: 0.75,
      metalness: 0.2,
    });
    this.sightGlassMat = new THREE.MeshStandardMaterial({
      color: 0x8de8ff,
      roughness: 0.08,
      metalness: 0.1,
      transparent: true,
      opacity: 0.65,
    });
    this.gaugeDialMat = new THREE.MeshStandardMaterial({
      map: this.gaugeDialMap,
      roughness: 0.25,
      metalness: 0.1,
    });

    this.fluidMats = {
      HIGH_PRESSURE_STEAM: new THREE.MeshStandardMaterial({
        color: 0xd8dfe8,
        map: this.steamLaggingMap,
        roughness: 0.28,
        metalness: 0.86,
      }),
      PROCESS_WATER: new THREE.MeshStandardMaterial({
        color: 0x1d7846,
        roughness: 0.34,
        metalness: 0.38,
      }),
      COMPRESSED_AIR: new THREE.MeshStandardMaterial({
        color: 0x1d62b8,
        roughness: 0.34,
        metalness: 0.38,
      }),
      HYDRAULIC_OIL: new THREE.MeshStandardMaterial({
        color: 0xd98a16,
        roughness: 0.34,
        metalness: 0.36,
      }),
      FIRE_SUPPRESSION: new THREE.MeshStandardMaterial({
        color: 0xb8221e,
        roughness: 0.34,
        metalness: 0.36,
      }),
      CRYO_COOLANT: new THREE.MeshStandardMaterial({
        color: 0x1a8f9e,
        roughness: 0.3,
        metalness: 0.45,
      }),
    };

    this.fluidLabelMats = {
      HIGH_PRESSURE_STEAM: this.makePipeMarkerMat('HP STEAM 450 PSI >>>', '#d97706', '#ffffff'),
      PROCESS_WATER: this.makePipeMarkerMat('COOLING WATER >>>', '#15803d', '#ffffff'),
      COMPRESSED_AIR: this.makePipeMarkerMat('PLANT AIR 125 PSI >>>', '#1d4ed8', '#ffffff'),
      HYDRAULIC_OIL: this.makePipeMarkerMat('HYDRAULIC SUPPLY >>>', '#eab308', '#111317'),
      FIRE_SUPPRESSION: this.makePipeMarkerMat('FIRE MAIN >>>', '#b91c1c', '#ffffff'),
      CRYO_COOLANT: this.makePipeMarkerMat('GLYCOL CHILLED >>>', '#0f766e', '#ffffff'),
    };
  }

  public getSpec(id: FactorySystemId): FactorySystemSpec {
    return FACTORY_SYSTEM_CATALOG.find((s) => s.id === id) || FACTORY_SYSTEM_CATALOG[0];
  }

  public createSystem(id: FactorySystemId, includeMicroBolts = true): BuiltFactorySystem {
    this.emitMicroBolts = includeMicroBolts;
    const spec = this.getSpec(id);
    const root = new THREE.Group();
    root.name = `FactorySystem_${id}`;
    const animatedValves: AnimatedValveRef[] = [];

    switch (id) {
      case 'OSHA_MEZZANINE_STAIR_FLIGHT':
        this.buildOshaMezzanineStairPreset(root, spec.floorY);
        break;
      case 'SWITCHBACK_STAIR_TOWER':
        this.buildSwitchbackStairTowerPreset(root, spec.floorY);
        break;
      case 'PIPE_CROSSOVER_STAIR_BRIDGE':
        this.buildPipeCrossoverStairBridgePreset(root, spec.floorY, animatedValves);
        break;
      case 'MULTI_TIER_ASME_PIPE_RACK':
        this.buildMultiTierAsmePipeRackPreset(root, spec.floorY, animatedValves);
        break;
      case 'HIGH_PRESSURE_MANIFOLD_SKID':
        this.buildHighPressureManifoldSkidPreset(root, spec.floorY, animatedValves);
        break;
      case 'PROCEDURAL_FACTORY_BAY_MODULE':
        this.buildProceduralFactoryBayModulePreset(root, spec.floorY, animatedValves);
        break;
    }

    const updateKinematics = (deploy: number, timeSec: number) => {
      const valveOpen = THREE.MathUtils.clamp(deploy, 0, 1);
      for (let i = 0; i < animatedValves.length; i++) {
        const v = animatedValves[i];
        if (v.handwheel) {
          v.handwheel.rotation.y = valveOpen * Math.PI * 4.0 + Math.sin(timeSec * 0.4 + i) * 0.08;
        }
        if (v.risingStem) {
          v.risingStem.position.y = v.stemBaseY + valveOpen * v.stemStroke;
        }
        if (v.gaugeNeedle) {
          v.gaugeNeedle.rotation.z =
            THREE.MathUtils.lerp(0.85, -1.35, valveOpen) +
            Math.sin(timeSec * 3.2 + i * 1.7) * 0.06;
        }
      }
    };

    updateKinematics(0.5, 0);

    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });

    return { id, spec, root, updateKinematics };
  }

  // ===========================================================================
  // LOW-LEVEL STRUCTURAL STEEL & FASTENER HELPERS
  // ===========================================================================

  private makeHexBolt(radius = 0.008, height = 0.012): THREE.Mesh {
    const b = new THREE.Mesh(this.hexBoltGeo, this.chromeStemMat);
    if (!this.emitMicroBolts) {
      b.visible = false;
    }
    b.scale.set(radius, height, radius);
    return b;
  }

  /**
   * True Extruded Wide-Flange W-Beam (H-Column / Portal Beam) with exact flanges & web!
   * Extruded along Y from y = 0 to y = length by default.
   */
  public createWideFlangeBeam(
    length: number,
    depth = 0.16,
    flangeWidth = 0.14,
    webThick = 0.012,
    flangeThick = 0.016,
    mat?: THREE.Material
  ): THREE.Mesh {
    const hw = flangeWidth * 0.5;
    const hd = depth * 0.5;
    const hwt = webThick * 0.5;

    const s = new THREE.Shape();
    s.moveTo(-hw, -hd);
    s.lineTo(hw, -hd);
    s.lineTo(hw, -hd + flangeThick);
    s.lineTo(hwt, -hd + flangeThick);
    s.lineTo(hwt, hd - flangeThick);
    s.lineTo(hw, hd - flangeThick);
    s.lineTo(hw, hd);
    s.lineTo(-hw, hd);
    s.lineTo(-hw, hd - flangeThick);
    s.lineTo(-hwt, hd - flangeThick);
    s.lineTo(-hwt, -hd + flangeThick);
    s.lineTo(-hw, -hd + flangeThick);
    s.closePath();

    const geo = new THREE.ExtrudeGeometry(s, { depth: length, bevelEnabled: false });
    geo.rotateX(-Math.PI * 0.5); // Extrude cleanly from y = 0 to y = +length!
    return new THREE.Mesh(geo, mat || this.structuralGunmetalMat);
  }

  /**
   * Structural W-Column with Grouted Concrete Plinth, 4-Bolt Baseplate & Corner Stiffener Gussets!
   * Bottom sits 100% flush at y = 0; top at y = height.
   */
  public createAnchoredColumn(
    height: number,
    beamSize = 0.15,
    withConcretePlinth = true
  ): THREE.Group {
    const g = new THREE.Group();
    const plinthH = withConcretePlinth ? 0.09 : 0.0;

    if (withConcretePlinth) {
      const plinth = new THREE.Mesh(
        new THREE.BoxGeometry(beamSize * 2.1, plinthH, beamSize * 2.1),
        this.concretePlinthMat
      );
      plinth.position.y = plinthH * 0.5;
      g.add(plinth);
    }

    const basePlate = new THREE.Mesh(
      new THREE.BoxGeometry(beamSize * 1.75, 0.018, beamSize * 1.75),
      this.darkIronMat
    );
    basePlate.position.y = plinthH + 0.009;
    g.add(basePlate);

    const colLen = Math.max(0.1, height - plinthH - 0.018);
    const colMesh = this.createWideFlangeBeam(
      colLen,
      beamSize,
      beamSize * 0.92,
      beamSize * 0.09,
      beamSize * 0.12,
      this.structuralGunmetalMat
    );
    colMesh.position.y = plinthH + 0.018;
    g.add(colMesh);

    // 4 Anchor Bolts + Welded Triangular Base Stiffener Gussets
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const bolt = this.makeHexBolt(0.01, 0.022);
        bolt.position.set(
          sx * beamSize * 0.68,
          plinthH + 0.028,
          sz * beamSize * 0.68
        );
        g.add(bolt);
      }
    }

    for (const dir of [-1, 1]) {
      const gus = new THREE.Mesh(
        new THREE.BoxGeometry(0.01, 0.09, beamSize * 0.35),
        this.structuralGunmetalMat
      );
      gus.position.set(0, plinthH + 0.06, dir * beamSize * 0.56);
      g.add(gus);
    }

    return g;
  }

  /** Spans a steel diagonal cross-bracing rod + central forged turnbuckle between pA and pB */
  private createTurnbuckleBrace(pA: THREE.Vector3, pB: THREE.Vector3): THREE.Group {
    const g = new THREE.Group();
    const diff = pB.clone().sub(pA);
    const len = Math.max(0.05, diff.length());
    const mid = pA.clone().addScaledVector(diff, 0.5);
    const quat = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      diff.clone().normalize()
    );

    const rod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0085, 0.0085, len, 10),
      this.galvanizedSteelMat
    );
    rod.position.copy(mid);
    rod.quaternion.copy(quat);
    g.add(rod);

    const turnbuckle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.018, Math.min(0.16, len * 0.2), 8),
      this.darkIronMat
    );
    turnbuckle.position.copy(mid);
    turnbuckle.quaternion.copy(quat);
    g.add(turnbuckle);

    return g;
  }

  // ===========================================================================
  // 1. PARAMETRIC PROCEDURAL INDUSTRIAL STAIRS & GRATED CATWALK ENGINE
  // ===========================================================================

  /**
   * Builds a single OSHA Open Serrated Steel Bar-Grating Tread with Bolted Carrier End-Plates
   * and a High-Visibility Safety-Yellow Diamond-Plate Abrasive Bullnose!
   */
  public createGratingTread(width: number, depth: number): THREE.Group {
    const g = new THREE.Group();
    const thick = 0.032;

    // Perimeter welded load-bearing steel band around grating panel
    for (const zEdge of [-depth * 0.5 + 0.005, depth * 0.5 - 0.005]) {
      const bar = new THREE.Mesh(
        new THREE.BoxGeometry(width, thick, 0.01),
        this.galvanizedSteelMat
      );
      bar.position.set(0, -thick * 0.5, zEdge);
      g.add(bar);
    }

    // Bolted side carrier plates with 2 mounting bolts into each C-channel stringer web!
    for (const zSide of [-1, 1]) {
      const carrier = new THREE.Mesh(
        new THREE.BoxGeometry(depth * 0.96, 0.056, 0.008),
        this.structuralGunmetalMat
      );
      carrier.position.set(0, -0.024, zSide * (width * 0.5 - 0.004));
      // Wait: tread runs along X (depth) and spans across Z (width)! Let's orient cleanly:
      g.remove(carrier);
    }

    // Orient tread so X = run direction (-depth/2 = front nosing, +depth/2 = rear), Z = stair width!
    // Clear previous bars and build in exact (X = run, Z = width) coordinates:
    g.clear();

    // Open-mesh serrated steel bar grating deck (top flush at y = 0!)
    const gratingTop = new THREE.Mesh(
      new THREE.PlaneGeometry(depth - 0.038, width - 0.016),
      this.barGratingMat
    );
    gratingTop.rotation.x = -Math.PI * 0.5;
    gratingTop.position.set(0.016, -0.002, 0);
    g.add(gratingTop);

    // Internal longitudinal bearing bars giving genuine 3D parallax depth from underneath!
    const numRibs = Math.max(3, Math.floor(depth / 0.055));
    for (let r = 1; r < numRibs; r++) {
      const rx = -depth * 0.5 + 0.038 + (r / numRibs) * (depth - 0.048);
      const bearingBar = new THREE.Mesh(
        new THREE.BoxGeometry(0.005, 0.028, width - 0.016),
        this.galvanizedSteelMat
      );
      bearingBar.position.set(rx, -0.015, 0);
      g.add(bearingBar);
    }

    // Rear toe-bar
    const rearBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.008, 0.032, width),
      this.galvanizedSteelMat
    );
    rearBar.position.set(depth * 0.5 - 0.004, -0.016, 0);
    g.add(rearBar);

    // Front High-Visibility Safety-Yellow Abrasive Bullnose Strip (OSHA 1910.25 nonslip nosing!)
    const nosingTop = new THREE.Mesh(
      new THREE.BoxGeometry(0.042, 0.008, width - 0.008),
      this.abrasiveNosingMat
    );
    nosingTop.position.set(-depth * 0.5 + 0.021, -0.003, 0);
    g.add(nosingTop);

    const nosingLip = new THREE.Mesh(
      new THREE.BoxGeometry(0.008, 0.034, width - 0.008),
      this.abrasiveNosingMat
    );
    nosingLip.position.set(-depth * 0.5 + 0.004, -0.017, 0);
    g.add(nosingLip);

    // Bolted Carrier End-Plates on Z = +-width/2 with hex bolts piercing stringer webs!
    for (const zSign of [-1, 1]) {
      const endPlate = new THREE.Mesh(
        new THREE.BoxGeometry(depth * 0.86, 0.052, 0.008),
        this.structuralGunmetalMat
      );
      endPlate.position.set(0.01, -0.026, zSign * (width * 0.5 - 0.004));
      g.add(endPlate);

      for (const bx of [-depth * 0.25, depth * 0.26]) {
        const bolt = this.makeHexBolt(0.0065, 0.022);
        bolt.rotation.x = Math.PI * 0.5;
        bolt.position.set(bx, -0.028, zSign * (width * 0.5 + 0.008));
        g.add(bolt);
      }
    }

    return g;
  }

  /**
   * Builds a Grated Industrial Catwalk / Mezzanine Platform Deck with Perimeter C-Channels,
   * Open Serrated Bar Grating, 4" Safety-Yellow Toe-Kick Plates, & Smooth-Bent Guardrails!
   * Top walking surface sits cleanly at `deckCenter.y`.
   */
  public createGratedPlatformDeck(
    lengthX: number,
    widthZ: number,
    guards: { northZ?: boolean; southZ?: boolean; eastX?: boolean; westX?: boolean },
    /**
     * Openings in a guarded edge, so a stair flight can actually enter the deck instead of walking into a
     * rail. Ranges are in that edge's own running coordinate: X for the north/south (Z) edges, Z for the
     * east/west (X) edges, measured from the deck centre.
     */
    openings?: {
      northZ?: Array<[number, number]>;
      southZ?: Array<[number, number]>;
      eastX?: Array<[number, number]>;
      westX?: Array<[number, number]>;
    }
  ): THREE.Group {
    const g = new THREE.Group();
    const frameH = 0.14;

    // Perimeter structural steel C-channel rim girders (flush at y = 0 .. -frameH)
    for (const zSign of [-1, 1]) {
      const zRim = new THREE.Mesh(
        new THREE.BoxGeometry(lengthX, frameH, 0.036),
        this.structuralGunmetalMat
      );
      zRim.position.set(0, -frameH * 0.5, zSign * (widthZ * 0.5 - 0.018));
      g.add(zRim);
    }
    for (const xSign of [-1, 1]) {
      const xRim = new THREE.Mesh(
        new THREE.BoxGeometry(0.036, frameH, widthZ - 0.072),
        this.structuralGunmetalMat
      );
      xRim.position.set(xSign * (lengthX * 0.5 - 0.018), -frameH * 0.5, 0);
      g.add(xRim);
    }

    // Open serrated steel bar grating surface + sub-floor floor joists
    const gratSurface = new THREE.Mesh(
      new THREE.PlaneGeometry(lengthX - 0.05, widthZ - 0.05),
      this.barGratingMat
    );
    gratSurface.rotation.x = -Math.PI * 0.5;
    gratSurface.position.y = -0.002;
    g.add(gratSurface);

    const joistCount = Math.max(2, Math.floor(lengthX / 0.42));
    for (let j = 1; j < joistCount; j++) {
      const jx = -lengthX * 0.5 + (j / joistCount) * lengthX;
      const joist = new THREE.Mesh(
        new THREE.BoxGeometry(0.022, 0.095, widthZ - 0.072),
        this.galvanizedSteelMat
      );
      joist.position.set(jx, -0.052, 0);
      g.add(joist);
    }

    // Helper to build a single OSHA Guardrail + 4" Toe-Kickboard run between two deck edge points!
    //  Guardrail geometry.
    //
    //  Rails are continuous runs with a swept elbow wherever the line turns, and nothing else. The old
    //  builder gave every run its own closed 180° return loop, so wherever two guarded edges met at a
    //  corner the two loops sat side by side in the same plane half a post apart and read as a pair of
    //  flattened ellipses hanging off the stanchion — a curve in a place that should just be a bend.
    const RAIL_H = 1.06; // OSHA 42" guardrail
    const MID_H = 0.53; // OSHA 21" mid-rail
    const PIPE_R = 0.019;
    const BEND_R = 0.08; // swept elbow radius at a corner

    /**
     * Sweeps a polyline of waypoints into one tube, with a quadratic elbow at each interior corner. The
     * elbow is tangent to both legs, so the run reads as a formed pipe rather than two pipes mitred.
     */
    const sweptRail = (pts: THREE.Vector3[], height: number, radius: number): THREE.Mesh | null => {
      const way = pts.map((p) => new THREE.Vector3(p.x, height, p.z));
      // Drop consecutive duplicates.
      const clean = way.filter((p, i) => i === 0 || p.distanceTo(way[i - 1]) > 1e-4);
      if (clean.length < 2) return null;

      const path = new THREE.CurvePath<THREE.Vector3>();
      let cursor = clean[0].clone();

      for (let i = 1; i < clean.length; i++) {
        const legEnd = clean[i];
        const dir = legEnd.clone().sub(cursor).normalize();
        const legLen = cursor.distanceTo(legEnd);
        const nextPt = i + 1 < clean.length ? clean[i + 1] : null;

        if (!nextPt) {
          path.add(new THREE.LineCurve3(cursor, legEnd));
          break;
        }

        const nextDir = nextPt.clone().sub(legEnd).normalize();
        const trim = Math.min(BEND_R, legLen * 0.45, legEnd.distanceTo(nextPt) * 0.45);
        const elbowStart = legEnd.clone().addScaledVector(dir, -trim);
        const elbowEnd = legEnd.clone().addScaledVector(nextDir, trim);

        if (elbowStart.distanceTo(cursor) > 1e-5) {
          path.add(new THREE.LineCurve3(cursor, elbowStart));
        }
        // Tangent to both legs: control point is the corner itself.
        path.add(new THREE.QuadraticBezierCurve3(elbowStart, legEnd.clone(), elbowEnd));
        cursor = elbowEnd;
      }

      return new THREE.Mesh(
        new THREE.TubeGeometry(path, Math.max(24, clean.length * 24), radius, 12, false),
        this.safetyYellowRailMat
      );
    };

    //  Guarded edges, walking the perimeter anticlockwise from the north-west corner. Each edge is clipped to
    //  the spans left over between its openings, and adjacent spans that touch at a corner are joined into
    //  one continuous run so the corners get swept elbows instead of two capped ends meeting.
    const hx = lengthX * 0.5 - 0.02;
    const hz = widthZ * 0.5 - 0.02;
    const corner = {
      nw: new THREE.Vector3(-hx, 0, -hz),
      ne: new THREE.Vector3(hx, 0, -hz),
      se: new THREE.Vector3(hx, 0, hz),
      sw: new THREE.Vector3(-hx, 0, hz),
    };
    const edgeSpecs: Array<{
      from: THREE.Vector3;
      to: THREE.Vector3;
      guarded: boolean | undefined;
      cuts: Array<[number, number]> | undefined;
    }> = [
      { from: corner.nw, to: corner.ne, guarded: guards.northZ, cuts: openings?.northZ },
      { from: corner.ne, to: corner.se, guarded: guards.eastX, cuts: openings?.eastX },
      { from: corner.se, to: corner.sw, guarded: guards.southZ, cuts: openings?.southZ },
      { from: corner.sw, to: corner.nw, guarded: guards.westX, cuts: openings?.westX },
    ];

    /** The guarded spans along one edge, each as a pair of waypoints in world space. */
    const edgeSpans: Array<{ from: THREE.Vector3; to: THREE.Vector3 }> = [];
    for (const edge of edgeSpecs) {
      if (!edge.guarded) {
        // An open (unguarded) edge still breaks continuity: no run may jump across it.
        edgeSpans.push({ from: edge.from, to: edge.from });
        continue;
      }
      const along = edge.to.clone().sub(edge.from);
      const len = along.length();
      const dir = along.clone().normalize();
      const lo = -len * 0.5;
      const hi = len * 0.5;
      const sorted = (edge.cuts ?? [])
        .map(([a, b]) => [Math.min(a, b), Math.max(a, b)] as [number, number])
        .sort((p, q) => p[0] - q[0]);
      let cursor = lo;
      const at = (u: number) => edge.from.clone().addScaledVector(dir, u + len * 0.5);
      for (const [a, b] of sorted) {
        const cutFrom = Math.max(lo, a);
        const cutTo = Math.min(hi, b);
        if (cutTo <= cursor) continue;
        if (cutFrom > cursor) edgeSpans.push({ from: at(cursor), to: at(Math.min(cutFrom, hi)) });
        cursor = Math.max(cursor, cutTo);
      }
      if (cursor < hi) edgeSpans.push({ from: at(cursor), to: edge.to.clone() });
    }

    //  Chain the spans: two spans join when one ends exactly where the other begins (a corner).
    const chains: THREE.Vector3[][] = [];
    let current: THREE.Vector3[] = [];
    for (const span of edgeSpans) {
      if (span.from.distanceTo(span.to) < 1e-6) {
        // Open edge: flush whatever run we were building.
        if (current.length > 1) chains.push(current);
        current = [];
        continue;
      }
      if (current.length === 0) current = [span.from.clone(), span.to.clone()];
      else if (current[current.length - 1].distanceTo(span.from) < 1e-4) current.push(span.to.clone());
      else {
        chains.push(current);
        current = [span.from.clone(), span.to.clone()];
      }
    }
    if (current.length > 1) chains.push(current);

    //  Toe-kick plates along every guarded span (they follow the deck edge, not the rail runs).
    for (const span of edgeSpans) {
      const d = span.to.clone().sub(span.from);
      const runLen = d.length();
      if (runLen < 0.08) continue;
      const yaw = Math.atan2(-d.z, d.x);
      const kickPlate = new THREE.Mesh(new THREE.BoxGeometry(runLen, 0.102, 0.01), this.safetyYellowRailMat);
      kickPlate.position.set((span.from.x + span.to.x) * 0.5, 0.055, (span.from.z + span.to.z) * 0.5);
      kickPlate.rotation.y = yaw;
      g.add(kickPlate);
    }

    //  Stanchions: one at every rail-run end and one every ~0.95 m along each run, de-duplicated, so a post
    //  always lands in the corner elbow rather than beside it.
    const postSpots: THREE.Vector3[] = [];
    const addSpot = (p: THREE.Vector3) => {
      if (!postSpots.some((q) => q.distanceTo(p) < 0.05)) postSpots.push(p.clone());
    };
    for (const chain of chains) {
      for (let i = 0; i < chain.length; i++) {
        addSpot(chain[i]);
        if (i + 1 >= chain.length) continue;
        const a = chain[i];
        const b = chain[i + 1];
        const legLen = a.distanceTo(b);
        const n = Math.max(1, Math.round(legLen / 0.95));
        for (let k = 1; k < n; k++) addSpot(a.clone().lerp(b, k / n));
      }
    }
    for (const p of postSpots) {
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(PIPE_R, PIPE_R, RAIL_H + 0.09, 12),
        this.safetyYellowRailMat
      );
      post.position.set(p.x, (RAIL_H - 0.09) * 0.5, p.z);
      g.add(post);

      for (const fy of [MID_H, RAIL_H]) {
        const ball = new THREE.Mesh(new THREE.SphereGeometry(PIPE_R * 1.42, 12, 10), this.safetyYellowRailMat);
        ball.position.set(p.x, fy, p.z);
        g.add(ball);
      }

      const socket = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.085, 0.068), this.structuralGunmetalMat);
      socket.position.set(p.x, -0.05, p.z);
      g.add(socket);
    }

    //  The rail runs themselves — one tube per chain, each with swept corners and nothing else.
    for (const chain of chains) {
      const top = sweptRail(chain, RAIL_H, PIPE_R);
      if (top) g.add(top);
      const mid = sweptRail(chain, MID_H, PIPE_R * 0.88);
      if (mid) g.add(mid);
    }

    return g;
  }

  /**
   * PARAMETRIC PROCEDURAL OSHA INDUSTRIAL STEEL STAIR FLIGHT GENERATOR!
   * Computes exact uniform riser heights, mitered C10x15.3 C-channel stringers (ExtrudeGeometry),
   * bolted floor anchor shoes, serrated bar-grating treads + yellow abrasive bullnoses, and
   * continuous smooth-bent 1.5" tubular handrails with 180° OSHA closed return loops!
   */
  public generateProceduralStairFlight(opts: ProceduralStairFlightOptions): {
    group: THREE.Group;
    topNoseLocal: THREE.Vector3;
    totalRun: number;
    numRisers: number;
    /** Where the flight's rails land on its own top edge, so a landing can be guarded around them. */
    railTop: { x: number; z: number; handrailY: number; midrailY: number; radius: number };
  } {
    const group = new THREE.Group();
    group.position.copy(opts.start);
    if (opts.yaw) {
      group.rotation.y = opts.yaw;
    }

    const width = opts.width ?? 0.96; // 38" clear width
    const treadRun = opts.treadRun ?? 0.275; // 10.8" run
    const numRisers = Math.max(2, Math.round(opts.totalRise / 0.195)); // ~7.7" OSHA uniform rise!
    const riserH = opts.totalRise / numRisers;
    const totalRun = (numRisers - 1) * treadRun; // Top riser lands directly on upper platform nose!
    const treadDepth = treadRun + 0.032; // 1.25" nosing overlap!

    // 1. Mitered C10x15.3 C-Channel Stringers on Z = +-width/2 (ExtrudeGeometry exact polygon!)
    // Stringer sloped depth = 0.254m (10"). Mitered flat on floor y=0 and plumb vertical at x=totalRun!
    const slopeAngle = Math.atan2(opts.totalRise, totalRun + treadRun);
    const vDrop = 0.135 / Math.cos(slopeAngle);

    // Stringer extents, hoisted so the handrail builder can find the stringer's top edge for its brackets.
    const xStartFoot = -0.14;
    const xTopEnd = totalRun + 0.04;

    const buildMiteredStringerSide = (zSide: number): THREE.Group => {
      const sg = new THREE.Group();

      // Exact 2D XY mitered web polygon: flat on floor y=0, sloped parallel edges, plumb top cut!
      const webShape = new THREE.Shape();
      webShape.moveTo(xStartFoot, 0);
      webShape.lineTo(xStartFoot + 0.24, 0);
      webShape.lineTo(xTopEnd, opts.totalRise - vDrop * 1.15);
      webShape.lineTo(xTopEnd, opts.totalRise + 0.015);
      webShape.lineTo(xTopEnd - 0.14, opts.totalRise + 0.015);
      webShape.lineTo(xStartFoot, vDrop * 0.85);
      webShape.closePath();

      // Web plate
      const webGeo = new THREE.ExtrudeGeometry(webShape, { depth: 0.01, bevelEnabled: false });
      webGeo.translate(0, 0, zSide > 0 ? 0 : -0.01);
      sg.add(new THREE.Mesh(webGeo, this.structuralGunmetalMat));

      // Top & Bottom C-Channel Flanges mitered directly between exact web corners (0.0mm below y=0!)
      const flangePairs: Array<[THREE.Vector3, THREE.Vector3]> = [
        [
          new THREE.Vector3(xStartFoot, vDrop * 0.85, 0),
          new THREE.Vector3(xTopEnd - 0.14, opts.totalRise + 0.015, 0),
        ],
        [
          new THREE.Vector3(xStartFoot + 0.24, 0.008, 0),
          new THREE.Vector3(xTopEnd, opts.totalRise - vDrop * 1.15, 0),
        ],
      ];
      for (const [fA, fB] of flangePairs) {
        const fDiff = fB.clone().sub(fA);
        const fLen = fDiff.length();
        const fAng = Math.atan2(fDiff.y, fDiff.x);
        const flange = new THREE.Mesh(
          new THREE.BoxGeometry(fLen, 0.012, 0.068),
          this.structuralGunmetalMat
        );
        flange.position.set(
          (fA.x + fB.x) * 0.5,
          (fA.y + fB.y) * 0.5,
          zSide * 0.034
        );
        flange.rotation.z = fAng;
        sg.add(flange);
      }

      // Bolted Floor Base-Shoe Anchor Gusset + 2 Expansion Anchor Studs at y = 0!
      const shoePlate = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.016, 0.12),
        this.darkIronMat
      );
      shoePlate.position.set(xStartFoot + 0.11, 0.008, zSide * 0.045);
      sg.add(shoePlate);

      for (const bx of [xStartFoot + 0.04, xStartFoot + 0.19]) {
        const anchor = this.makeHexBolt(0.009, 0.022);
        anchor.position.set(bx, 0.024, zSide * 0.058);
        sg.add(anchor);
      }

      // Top Landing Bolted Shear Clip-Angle Bracket at x = xTopEnd!
      const topClip = new THREE.Mesh(
        new THREE.BoxGeometry(0.065, 0.16, 0.075),
        this.galvanizedSteelMat
      );
      topClip.position.set(xTopEnd - 0.025, opts.totalRise - 0.08, zSide * 0.038);
      sg.add(topClip);

      return sg;
    };

    const halfW = width * 0.5;
    const leftStringer = buildMiteredStringerSide(-1);
    leftStringer.position.z = -halfW;
    group.add(leftStringer);

    const rightStringer = buildMiteredStringerSide(1);
    rightStringer.position.z = halfW;
    group.add(rightStringer);

    // 2. Uniform OSHA Serrated Open Bar-Grating Treads + Yellow Abrasive Bullnoses!
    // Risers i = 1 .. numRisers - 1 are stair treads; riser numRisers is the upper platform deck!
    for (let i = 1; i < numRisers; i++) {
      const tx = (i - 1) * treadRun + treadDepth * 0.5 - 0.032;
      const ty = i * riserH;
      const tread = this.createGratingTread(width - 0.004, treadDepth);
      tread.position.set(tx, ty, 0);
      group.add(tread);
    }

    // 3. Continuous Smooth-Bent 1.5" Tubular Handrails + Mid-Rails + Closed 180° Return Loops!
    //
    //    Everything here is placed from ONE walk-line, so the posts land on the treads, the ball fittings
    //    land on the rails, and the rails land on the platform rails. The previous version had three seams:
    //
    //      · The stanchions stood on a straight chord drawn across the flight, so the bottom of each post
    //        hung 17-18 cm in the air below the stringer (the side bracket floated below it too). They now
    //        run from the tread surface up.
    //      · The top handrail stopped in mid-air at x = totalRun, 9.5 cm outboard of and 8 cm below the
    //        platform's own guardrail, and the mid-rail stopped 16 cm short of the platform rim — so the
    //        flight's rails and the deck's rails were two unrelated runs that merely passed each other.
    //        The flight's crown is now the deck's rail line exactly, and the handrail is bent down into
    //        the platform mid-rail the way a real formed rail run terminates.
    //      · A second mid-rail was sunk inside the top handrail over the last ~70 cm (both ended at the
    //        top), which reads as a doubled tube. The mid-rail now stays at its own height the whole way.
    //  OSHA puts a stair handrail at 30-38" above the nosing line but a platform guardrail at 42", so the
    //  two heights legitimately differ and the flight's handrail has to step down into the deck's mid-rail
    //  at the top. The MID-rail height is shared, though — that is the one the flight's mid-rail continues
    //  into, so it must match createGratedPlatformDeck's 0.53 exactly or the two runs miss by 45 mm.
    const RAIL_STAND = 0.90; // stanchion height above the tread surface it stands on
    const midH = 0.53; // = PLATFORM_RAIL_H * 0.5 in createGratedPlatformDeck
    const PLATFORM_RAIL_H = 1.06; // must match addGuardRun() in createGratedPlatformDeck

    //  The nosing line: the straight line through the front edge of every tread top. Every rail height in
    //  this flight is measured off it (that is what "38 inches above the nosings" means), and a stanchion
    //  is only standing on something if its foot is on or above this line. Interpolating a *chord* between
    //  tread centres instead is what left the bottom of each post hanging below the stringer.
    //  Tread i has its top at i*riserH and its front (nosing) edge at x = (i-1)*treadRun - 0.032, so the
    //  surface under a post at x is the tread whose footprint contains x — stepped, not a straight ramp.
    //  Past the top nose the walking surface is the platform itself.
    const walkLine = (x: number): number => {
      if (x >= totalRun - 1e-6) return opts.totalRise;
      const i = Math.floor((x + 0.032) / treadRun) + 1;
      //  Never below the stringer it stands on: on the upper part of the flight the mitered channel's top
      //  edge overtakes the tread line, and a shoe that low would be buried in the beam.
      return Math.max(
        THREE.MathUtils.clamp(i, 1, numRisers - 1) * riserH,
        stringerTopEdge(x) - 0.004
      );
    };

    // Top edge of the sloped channel stringer, in the same local frame.
    const stringerTopEdge = (x: number): number => {
      const x0 = xStartFoot;
      const y0 = vDrop * 0.85;
      const x1 = xTopEnd - 0.14;
      const y1 = opts.totalRise + 0.015;
      const t = THREE.MathUtils.clamp((x - x0) / (x1 - x0), 0, 1);
      return y0 + (y1 - y0) * t;
    };

    //  Whether this flight lands on a platform of its own (as opposed to a turn-landing), which decides how
    //  its handrail finishes at the head.
    const hasPlatform = !!opts.topPlatformLength && opts.topPlatformLength > 0.2;

    const buildStairHandrailSide = (zSide: number) => {
      const rz = zSide * (halfW + 0.04);
      const pipeR = 0.019;
      const xRailStart = -0.04;
      const xRailEnd = totalRun;

      // Stanchion x positions, equally spaced along the flight between the end posts.
      const numPosts = Math.max(2, Math.round((totalRun + 0.2) / 0.85) + 1);
      const footX: number[] = [];
      const footY: number[] = [];
      for (let p = 0; p < numPosts; p++) {
        const px =
          numPosts === 1 ? totalRun : THREE.MathUtils.lerp(xRailStart, totalRun, p / (numPosts - 1));
        footX.push(px);
        footY.push(walkLine(px));
      }

      for (let p = 0; p < numPosts; p++) {
        const px = footX[p];
        const walk = footY[p];

        //  Post shoe, welded flat ON the tread surface (its underside is the tread it stands on, so nothing
        //  is buried in the grating). The bracket below picks up from the stringer.
        const SHOE_T = 0.016;
        const shoeBottom = walk;
        const shoeTop = walk + SHOE_T;
        const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.085, SHOE_T, 0.078), this.structuralGunmetalMat);
        shoe.position.set(px, walk + SHOE_T * 0.5, zSide * (halfW - 0.004));
        group.add(shoe);

        //  Bracket from the stringer's top edge up to the shoe — the part that makes the connection read as
        //  steel-on-steel instead of a post hanging in the air. Clamped so it never inverts at the foot of
        //  the flight, where the stringer lies flat on the floor.
        const steelTop = Math.min(stringerTopEdge(px), shoeBottom);
        if (shoeBottom - steelTop > 0.004) {
          const h = shoeBottom - steelTop + 0.012;
          const bracket = new THREE.Mesh(
            new THREE.BoxGeometry(0.056, h, 0.05),
            this.structuralGunmetalMat
          );
          bracket.position.set(px, steelTop - 0.006 + h * 0.5, zSide * (halfW + 0.014));
          group.add(bracket);
        } else {
          const bracket = new THREE.Mesh(
            new THREE.BoxGeometry(0.056, 0.076, 0.05),
            this.structuralGunmetalMat
          );
          bracket.position.set(px, shoeBottom - 0.03, zSide * (halfW + 0.014));
          group.add(bracket);
        }

        //  Post: 8 mm into the shoe (never through it), up to the rail line. The head post runs all the way
        //  to the platform guardrail height so the swept handrail lands on it rather than in mid-air.
        const isHead = p === numPosts - 1;
        const postBottom = shoeTop - 0.008;
        const postTop = isHead ? (hasPlatform ? opts.totalRise + PLATFORM_RAIL_H : walk + RAIL_STAND) : walk + RAIL_STAND;
        const post = new THREE.Mesh(
          new THREE.CylinderGeometry(pipeR, pipeR, postTop - postBottom, 12),
          this.safetyYellowRailMat
        );
        post.position.set(px, (postBottom + postTop) * 0.5, rz);
        group.add(post);

        //  Ball-pattern fittings ON the post axis, at mid-rail and at this post's own head height.
        const headRel = hasPlatform && p === numPosts - 1 ? opts.totalRise + PLATFORM_RAIL_H - walk : RAIL_STAND;
        for (const fy of [midH, headRel]) {
          const ball = new THREE.Mesh(
            new THREE.SphereGeometry(pipeR * 1.34, 12, 10),
            this.safetyYellowRailMat
          );
          ball.position.set(px, walk + fy, rz);
          group.add(ball);
        }

        //  Post-to-mid-rail collar, so the stanchion visibly carries the mid-rail.
        const collar = new THREE.Mesh(
          new THREE.CylinderGeometry(pipeR * 1.18, pipeR * 1.18, 0.03, 12),
          this.structuralGunmetalMat
        );
        collar.position.set(px, walk + midH, rz);
        group.add(collar);
      }

      //  Rail runs. A stair guardrail is two straight runs that go round the bends of the stair — that is
      //  all. It is NOT a return loop: the old builder bent the handrail through 180° down to the mid-rail
      //  at the foot of the flight, which is a flattened ellipse hanging in mid-air beside the bottom post
      //  and reads as a curl of pipe rather than a handrail. Both ends now finish how a formed rail actually
      //  finishes: the foot flat down onto the newel post, the head swept round and into the platform's own
      //  guardrail run.
      const platRailY = opts.totalRise + PLATFORM_RAIL_H;
      const platMidY = opts.totalRise + PLATFORM_RAIL_H * 0.5; // = the flight's own mid-rail height, by design
      const bend = 0.16; // elbow run-out at the head

      //  Foot: one elbow down onto the bottom newel. The post has to reach the top of that elbow.
      const pBotTop = new THREE.Vector3(xRailStart, walkLine(xRailStart) + RAIL_STAND, rz);
      const pBotDrop = new THREE.Vector3(xRailStart + 0.045, footY[0] + 0.055, rz);
      const pBotMid = new THREE.Vector3(xRailStart + 0.045, walkLine(xRailStart) + midH, rz);

      //  Head: run out along the flight. When this flight lands on a platform, sweep through ~90° into that
      //  platform's rail line — the handrail is 90 cm above the stair's tread line and the platform
      //  guardrail is 106 cm above the deck, so the two lines are 16 cm apart at the top and one swept
      //  elbow takes the handrail across that rather than it stopping in space beside the deck rail.
      //
      //  A flight with no platform (both switchback flights, which land on a turn-landing) must NOT be swept
      //  upward: there is nothing up there, and the rail would climb 16 cm into open air. It ends flat on
      //  its own head post, which is where a stair rail actually finishes.
      const headY = hasPlatform ? platRailY : walkLine(xRailEnd) + RAIL_STAND;
      const pKnee = new THREE.Vector3(xRailEnd - bend, headY, rz);
      const pTopEnd = new THREE.Vector3(xRailEnd, headY, rz);

      const handPath = new THREE.CurvePath<THREE.Vector3>();
      // down-elbow at the foot
      handPath.add(new THREE.QuadraticBezierCurve3(pBotDrop, pBotTop, pBotTop.clone().add(new THREE.Vector3(0, 0.16, 0))));
      handPath.add(new THREE.LineCurve3(pBotTop.clone().add(new THREE.Vector3(0, 0.16, 0)), pKnee));
      if (hasPlatform) {
        // swept head, arriving tangent to the platform rail
        handPath.add(new THREE.QuadraticBezierCurve3(pKnee, new THREE.Vector3(xRailEnd + 0.02, pKnee.y, rz), pTopEnd));
      } else {
        handPath.add(new THREE.LineCurve3(pKnee, pTopEnd));
      }
      group.add(new THREE.Mesh(new THREE.TubeGeometry(handPath, 64, pipeR, 12, false), this.safetyYellowRailMat));

      //  Mid-rail: straight, from the platform mid-rail down to its own foot elbow.
      const midPath = new THREE.CurvePath<THREE.Vector3>();
      midPath.add(new THREE.QuadraticBezierCurve3(pBotMid, new THREE.Vector3(xRailStart, walkLine(xRailStart) + midH, rz), new THREE.Vector3(xRailStart + 0.16, walkLine(xRailStart) + midH, rz)));
      midPath.add(new THREE.LineCurve3(new THREE.Vector3(xRailStart + 0.16, walkLine(xRailStart) + midH, rz), new THREE.Vector3(xRailEnd, platMidY, rz)));
      group.add(new THREE.Mesh(new THREE.TubeGeometry(midPath, 32, pipeR * 0.88, 12, false), this.safetyYellowRailMat));

    };

    if (opts.railLeft !== false) buildStairHandrailSide(-1);
    if (opts.railRight !== false) buildStairHandrailSide(1);

    //  Rail reporting point, expressed relative to the TOP NOSE (the landing's near edge) so a preset can
    //  cut a matching opening in the landing's guardrail without repeating any of the rail arithmetic.
    const railZ = halfW + 0.041;
    const railTop = {
      x: 0.06, // 6 cm past the nose, i.e. into the landing
      z: railZ,
      handrailY: opts.totalRise + 0.90,
      midrailY: opts.totalRise + 0.485,
      radius: 0.019,
    };

    // 4. Optional Integrated Top Grated Platform + Anchored W8 H-Beam Support Columns!
    if (opts.topPlatformLength && opts.topPlatformLength > 0.2) {
      const platLen = opts.topPlatformLength;
      const platW = width + 0.12;
      const platform = this.createGratedPlatformDeck(platLen, platW, {
        northZ: opts.railLeft !== false,
        southZ: opts.railRight !== false,
        eastX: true,
      });
      platform.position.set(totalRun + platLen * 0.5, opts.totalRise, 0);
      group.add(platform);

      if (opts.supportFloorY !== undefined) {
        const colH = opts.totalRise + opts.start.y - opts.supportFloorY - 0.14;
        if (colH > 0.25) {
          const xCols = [totalRun + 0.12, totalRun + platLen - 0.12];
          const zCols = [-platW * 0.5 + 0.1, platW * 0.5 - 0.1];
          for (const cx of xCols) {
            for (const cz of zCols) {
              const col = this.createAnchoredColumn(colH, 0.13, true);
              col.position.set(cx, -opts.totalRise + (opts.supportFloorY - opts.start.y) + opts.totalRise - colH - 0.14, cz);
              // Simplify exact Y: local y = 0 is at opts.start.y; floor is at supportFloorY - opts.start.y!
              col.position.y = opts.supportFloorY - opts.start.y;
              group.add(col);
            }
          }
          // Add Turnbuckle X-Bracing between the 2 rear columns for rock-solid lateral bracing!
          const fy = opts.supportFloorY - opts.start.y + 0.14;
          const ty = opts.totalRise - 0.16;
          group.add(
            this.createTurnbuckleBrace(
              new THREE.Vector3(xCols[1], fy, zCols[0]),
              new THREE.Vector3(xCols[1], ty, zCols[1])
            ),
            this.createTurnbuckleBrace(
              new THREE.Vector3(xCols[1], fy, zCols[1]),
              new THREE.Vector3(xCols[1], ty, zCols[0])
            )
          );
        }
      }
    }

    return {
      group,
      topNoseLocal: new THREE.Vector3(totalRun, opts.totalRise, 0),
      totalRun,
      numRisers,
      railTop,
    };
  }

  // ===========================================================================
  // 2. PARAMETRIC PROCEDURAL ASME FACTORY PIPING, FLANGE & VALVE ENGINE
  // ===========================================================================

  /**
   * Builds a Bolted ASME B16.5 Raised-Face Weld-Neck Flange Pair + Graphite Gasket + Hex Studs!
   * Axis oriented along +Y at origin (rotate via quaternion to match pipe tangent).
   */
  public createBoltedPipeFlangeJoint(pipeRadius: number, pipeMat: THREE.Material): THREE.Group {
    const g = new THREE.Group();
    const flangeR = pipeRadius * 1.72 + 0.018;
    const flangeThick = Math.max(0.016, pipeRadius * 0.34);
    const neckLen = flangeThick * 1.35;

    for (const side of [-1, 1]) {
      // Tapered weld-neck hub
      const hub = new THREE.Mesh(
        new THREE.CylinderGeometry(
          side > 0 ? pipeRadius * 1.04 : pipeRadius * 1.28,
          side > 0 ? pipeRadius * 1.28 : pipeRadius * 1.04,
          neckLen,
          20
        ),
        pipeMat
      );
      hub.position.y = side * (0.003 + flangeThick + neckLen * 0.5);
      g.add(hub);

      // Machined forged steel flange disc
      const disc = new THREE.Mesh(
        new THREE.CylinderGeometry(flangeR, flangeR, flangeThick, 24),
        this.galvanizedSteelMat
      );
      disc.position.y = side * (0.003 + flangeThick * 0.5);
      g.add(disc);
    }

    // Spiral-wound dark graphite gasket compressed between raised flange faces
    const gasket = new THREE.Mesh(
      new THREE.CylinderGeometry(pipeRadius * 1.38, pipeRadius * 1.38, 0.006, 20),
      this.gasketGraphiteMat
    );
    g.add(gasket);

    // Perimeter ring of heavy hex stud-bolts & nuts!
    const numBolts = pipeRadius >= 0.065 ? 12 : 8;
    const boltCircleR = (pipeRadius * 1.28 + flangeR) * 0.52;
    if (this.emitMicroBolts) {
      for (let i = 0; i < numBolts; i++) {
        const a = (i / numBolts) * Math.PI * 2;
        const stud = this.makeHexBolt(
          Math.max(0.0055, pipeRadius * 0.11),
          flangeThick * 2.55 + 0.012
        );
        stud.position.set(Math.cos(a) * boltCircleR, 0, Math.sin(a) * boltCircleR);
        g.add(stud);
      }
    }

    return g;
  }

  /**
   * PARAMETRIC 3D TANGENT-ROUTED ASME PIPELINE GENERATOR!
   * Takes arbitrary 3D waypoints `[P0, P1, P2, ...]`, automatically computes exact tangent
   * trim distances for 1.5D long-radius elbows (`TorusGeometry` exact arcs — 0.0mm kink!),
   * inserts raised-face bolted weld-neck flanges, stainless insulation bands, & ANSI flow labels!
   */
  public generateProceduralPipeRun(opts: ProceduralPipeRunOptions): THREE.Group {
    const group = new THREE.Group();
    const pts = opts.waypoints;
    if (pts.length < 2) return group;

    const r = opts.radius;
    const mat = this.fluidMats[opts.fluid];
    const n = pts.length;

    // Compute exact corner bend data at interior vertices i = 1 .. n-2
    interface CornerTrim {
      trimDist: number;
      bendR: number;
      angle: number;
      pTangentIn: THREE.Vector3;
      pTangentOut: THREE.Vector3;
      center: THREE.Vector3;
      uAxis: THREE.Vector3; // center -> pTangentIn unit
      vAxis: THREE.Vector3; // tangent at pTangentIn along bend!
    }
    const corners: Array<CornerTrim | null> = new Array(n).fill(null);

    for (let i = 1; i < n - 1; i++) {
      const vIn = pts[i].clone().sub(pts[i - 1]);
      const vOut = pts[i + 1].clone().sub(pts[i]);
      const lenIn = vIn.length();
      const lenOut = vOut.length();
      if (lenIn < 1e-4 || lenOut < 1e-4) continue;

      const dIn = vIn.clone().normalize();
      const dOut = vOut.clone().normalize();
      const dot = THREE.MathUtils.clamp(dIn.dot(dOut), -0.999, 0.999);
      const turnAngle = Math.acos(dot); // 0 = straight, PI/2 = 90° elbow
      if (turnAngle < 0.02) continue;

      const desiredBendR = r * 3.0; // ASME B16.9 1.5D Long-Radius Butt-Weld Elbow!
      const maxTrim = Math.min(lenIn, lenOut) * 0.44;
      const rawTrim = desiredBendR * Math.tan(turnAngle * 0.5);
      const trimDist = Math.min(rawTrim, maxTrim);
      const bendR = trimDist / Math.tan(turnAngle * 0.5);

      const pTangentIn = pts[i].clone().addScaledVector(dIn, -trimDist);
      const pTangentOut = pts[i].clone().addScaledVector(dOut, trimDist);

      // Normal to bend plane: nVec = dIn x dOut; center lies inward along (dOut - dot*dIn)
      const inward = dOut.clone().addScaledVector(dIn, -dot).normalize();
      const center = pTangentIn.clone().addScaledVector(inward, bendR);
      const uAxis = pTangentIn.clone().sub(center).normalize(); // -inward
      const vAxis = dIn.clone(); // Exact unit tangent at start of arc!

      corners[i] = {
        trimDist,
        bendR,
        angle: turnAngle,
        pTangentIn,
        pTangentOut,
        center,
        uAxis,
        vAxis,
      };
    }

    const upY = new THREE.Vector3(0, 1, 0);

    // 1. Straight Pipe Spools + Bolted Flanges + ANSI Flow Labels + Insulation Straps!
    for (let seg = 0; seg < n - 1; seg++) {
      const pA = corners[seg] ? corners[seg]!.pTangentOut : pts[seg];
      const pB = corners[seg + 1] ? corners[seg + 1]!.pTangentIn : pts[seg + 1];
      const diff = pB.clone().sub(pA);
      const segLen = diff.length();
      if (segLen < 0.005) continue;

      const unit = diff.clone().normalize();
      const mid = pA.clone().addScaledVector(diff, 0.5);
      const quat = new THREE.Quaternion().setFromUnitVectors(upY, unit);

      const spool = new THREE.Mesh(
        new THREE.CylinderGeometry(r, r, segLen, 22),
        mat
      );
      spool.position.copy(mid);
      spool.quaternion.copy(quat);
      group.add(spool);

      // Start / End / Intermediate Bolted Weld-Neck Flanges
      if (seg === 0 && opts.flangeAtStart) {
        const fl = this.createBoltedPipeFlangeJoint(r, mat);
        fl.position.copy(pA).addScaledVector(unit, 0.03);
        fl.quaternion.copy(quat);
        group.add(fl);
      }
      if (seg === n - 2 && opts.flangeAtEnd) {
        const fl = this.createBoltedPipeFlangeJoint(r, mat);
        fl.position.copy(pB).addScaledVector(unit, -0.03);
        fl.quaternion.copy(quat);
        group.add(fl);
      }
      if (opts.flangeInterval && segLen > opts.flangeInterval * 1.35) {
        const count = Math.floor(segLen / opts.flangeInterval);
        for (let k = 1; k <= count; k++) {
          const frac = k / (count + 1);
          const fl = this.createBoltedPipeFlangeJoint(r, mat);
          fl.position.copy(pA).addScaledVector(diff, frac);
          fl.quaternion.copy(quat);
          group.add(fl);
        }
      }

      // Stainless-steel lagging bands on insulated steam spools
      if (opts.fluid === 'HIGH_PRESSURE_STEAM' || opts.insulated) {
        const strapCount = Math.max(1, Math.floor(segLen / 0.45));
        for (let sIdx = 1; sIdx <= strapCount; sIdx++) {
          const st = new THREE.Mesh(
            new THREE.CylinderGeometry(r * 1.035, r * 1.035, 0.016, 22),
            this.chromeStemMat
          );
          st.position.copy(pA).addScaledVector(diff, sIdx / (strapCount + 1));
          st.quaternion.copy(quat);
          group.add(st);
        }
      }

      // ANSI/ASME A13.1 Color-Coded Flow Direction Marker Band on longest horizontal spool!
      if (opts.flowLabel !== false && segLen > 0.55) {
        const bandLen = Math.min(0.32, segLen * 0.45);
        const markerSleeve = new THREE.Mesh(
          new THREE.CylinderGeometry(r * 1.028, r * 1.028, bandLen, 22, 1, true),
          this.fluidLabelMats[opts.fluid]
        );
        markerSleeve.position.copy(pA).addScaledVector(diff, 0.38);
        markerSleeve.quaternion.copy(quat);
        group.add(markerSleeve);
      }
    }

    // 2. Exact 1.5D Long-Radius Torus Elbows + Circumferential Butt-Weld Bead Collars!
    for (let i = 1; i < n - 1; i++) {
      const c = corners[i];
      if (!c) continue;

      // TorusGeometry in XY plane starts at (bendR, 0, 0) with tangent (0, +1, 0):
      // Map local X -> uAxis, local Y -> vAxis, local Z -> uAxis x vAxis!
      const wAxis = new THREE.Vector3().crossVectors(c.uAxis, c.vAxis).normalize();
      const rotMat = new THREE.Matrix4().makeBasis(c.uAxis, c.vAxis, wAxis);

      const elbowMesh = new THREE.Mesh(
        new THREE.TorusGeometry(c.bendR, r, 18, 22, c.angle),
        mat
      );
      elbowMesh.position.copy(c.center);
      elbowMesh.quaternion.setFromRotationMatrix(rotMat);
      group.add(elbowMesh);

      // Raised butt-weld bead rings at both tangent seams of the elbow!
      for (const seam of [
        { p: c.pTangentIn, dir: c.vAxis },
        {
          p: c.pTangentOut,
          dir: pts[i + 1].clone().sub(pts[i]).normalize(),
        },
      ]) {
        const weldBead = new THREE.Mesh(
          new THREE.TorusGeometry(r * 1.015, Math.max(0.0035, r * 0.065), 8, 22),
          this.galvanizedSteelMat
        );
        weldBead.position.copy(seam.p);
        weldBead.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), seam.dir);
        group.add(weldBead);
      }
    }

    return group;
  }

  /**
   * Galvanized Steel U-Bolt Pipe Clamp anchoring a horizontal pipe onto a support beam top flange!
   * Pipe centerline at (0, pipeRadius + shoeClearance, 0); beam top flange at y = 0.
   */
  public createUBoltPipeClamp(pipeRadius: number, isSlidingShoe = false): THREE.Group {
    const g = new THREE.Group();
    if (isSlidingShoe) {
      // Welded T-section thermal sliding pipe shoe (keeps hot steam insulation clear of steel beam!)
      const shoeH = 0.045;
      const basePlate = new THREE.Mesh(
        new THREE.BoxGeometry(pipeRadius * 1.8, 0.01, 0.14),
        this.structuralGunmetalMat
      );
      basePlate.position.y = 0.005;
      g.add(basePlate);

      const web = new THREE.Mesh(
        new THREE.BoxGeometry(0.012, shoeH, 0.14),
        this.structuralGunmetalMat
      );
      web.position.y = shoeH * 0.5;
      g.add(web);

      const cradle = new THREE.Mesh(
        new THREE.CylinderGeometry(
          pipeRadius * 1.04,
          pipeRadius * 1.04,
          0.14,
          18,
          1,
          true,
          Math.PI * 0.68,
          Math.PI * 0.64
        ),
        this.structuralGunmetalMat
      );
      cradle.rotation.x = Math.PI * 0.5;
      cradle.position.y = shoeH + pipeRadius;
      g.add(cradle);
      return g;
    }

    // Standard Galvanized U-Bolt Strap + Cradle Pad + 4 Hex Lock-Nuts!
    const pad = new THREE.Mesh(
      new THREE.BoxGeometry(pipeRadius * 2.35, 0.012, 0.048),
      this.gasketGraphiteMat
    );
    pad.position.y = 0.006;
    g.add(pad);

    const uRadius = pipeRadius + 0.008;
    const uArch = new THREE.Mesh(
      new THREE.TorusGeometry(uRadius, 0.0055, 8, 18, Math.PI),
      this.chromeStemMat
    );
    uArch.position.y = 0.012 + pipeRadius;
    g.add(uArch);

    for (const sx of [-1, 1]) {
      const leg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0055, 0.0055, pipeRadius + 0.042, 8),
        this.chromeStemMat
      );
      leg.position.set(sx * uRadius, (pipeRadius + 0.012) * 0.5 - 0.008, 0);
      g.add(leg);

      const nut = this.makeHexBolt(0.0095, 0.012);
      nut.position.set(sx * uRadius, 0.016, 0);
      g.add(nut);
    }

    return g;
  }

  /**
   * Calibrated Variable-Spring Overhead Pipe Hanger (hangs from ceiling steel at topY down to pipeY!)
   */
  public createVariableSpringPipeHanger(
    pipeCenter: THREE.Vector3,
    pipeRadius: number,
    ceilingY: number
  ): THREE.Group {
    const g = new THREE.Group();
    g.position.copy(pipeCenter);
    const totalDrop = Math.max(0.22, ceilingY - pipeCenter.y);

    // Split two-bolt pipe clevis band around pipe OD
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(pipeRadius + 0.008, 0.009, 8, 22),
      this.galvanizedSteelMat
    );
    g.add(band);

    // Spring canister housing + visible internal coil spring + upper threaded hanger rod!
    const canY = Math.min(totalDrop * 0.52, pipeRadius + 0.22);
    const canister = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.036, 0.14, 16),
      this.safetyYellowRailMat
    );
    canister.position.y = canY;
    g.add(canister);

    const lowerRod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.007, 0.007, Math.max(0.04, canY - pipeRadius), 10),
      this.chromeStemMat
    );
    lowerRod.position.y = (pipeRadius + canY) * 0.5;
    g.add(lowerRod);

    const upperRodLen = Math.max(0.05, totalDrop - canY - 0.07);
    const upperRod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.007, 0.007, upperRodLen, 10),
      this.chromeStemMat
    );
    upperRod.position.y = canY + 0.07 + upperRodLen * 0.5;
    g.add(upperRod);

    const topBeamClamp = new THREE.Mesh(
      new THREE.BoxGeometry(0.085, 0.028, 0.085),
      this.structuralGunmetalMat
    );
    topBeamClamp.position.y = totalDrop - 0.014;
    g.add(topBeamClamp);

    return g;
  }

  /**
   * HIGH-DETAIL OS&Y (Outside Screw & Yoke) RISING-STEM FLANGED GATE VALVE!
   * Pipe axis along X at origin; rising stem & 5-spoke crimson handwheel along +Y!
   */
  public createOSYGateValve(
    pipeRadius: number,
    animList?: AnimatedValveRef[]
  ): THREE.Group {
    const g = new THREE.Group();
    const bodyLen = pipeRadius * 4.4 + 0.08;

    // Flanged ends at x = +-bodyLen/2
    for (const sx of [-1, 1]) {
      const fl = this.createBoltedPipeFlangeJoint(pipeRadius, this.darkIronMat);
      fl.rotation.z = Math.PI * 0.5;
      fl.position.x = sx * (bodyLen * 0.5);
      g.add(fl);
    }

    // Cast-iron globular gate-valve chest + oval bonnet neck
    const chest = new THREE.Mesh(
      new THREE.CylinderGeometry(pipeRadius * 1.18, pipeRadius * 1.18, bodyLen, 20),
      this.darkIronMat
    );
    chest.rotation.z = Math.PI * 0.5;
    g.add(chest);

    const bonnetNeck = new THREE.Mesh(
      new THREE.CylinderGeometry(pipeRadius * 1.25, pipeRadius * 1.42, pipeRadius * 2.2, 18),
      this.darkIronMat
    );
    bonnetNeck.position.y = pipeRadius * 1.1;
    g.add(bonnetNeck);

    // 6-Bolt Bonnet Flange + Stuffing-Box Packing Gland
    const bonnetFlange = new THREE.Mesh(
      new THREE.CylinderGeometry(pipeRadius * 1.65, pipeRadius * 1.65, 0.024, 18),
      this.structuralGunmetalMat
    );
    bonnetFlange.position.y = pipeRadius * 2.2;
    g.add(bonnetFlange);

    // Twin Sculpted OS&Y Yoke Arms rising to Yoke Nut Hub!
    const yokeH = pipeRadius * 2.8 + 0.09;
    for (const sz of [-1, 1]) {
      const arm = new THREE.Mesh(
        new THREE.CylinderGeometry(0.011, 0.015, yokeH, 10),
        this.structuralGunmetalMat
      );
      arm.position.set(0, pipeRadius * 2.2 + yokeH * 0.5, sz * pipeRadius * 0.95);
      arm.rotation.x = -sz * 0.14;
      g.add(arm);
    }

    const handwheelY = pipeRadius * 2.2 + yokeH;
    const yokeBoss = new THREE.Mesh(
      new THREE.CylinderGeometry(pipeRadius * 0.65, pipeRadius * 0.75, 0.048, 16),
      this.brassInstrumentMat
    );
    yokeBoss.position.y = handwheelY;
    g.add(yokeBoss);

    // Spoked Crimson Cast-Iron Handwheel (Torus rim + 5 radial spokes + center nut!)
    const wheelGroup = new THREE.Group();
    wheelGroup.position.y = handwheelY + 0.028;
    const wheelR = Math.max(0.095, pipeRadius * 2.35);

    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(wheelR, 0.011, 10, 26),
      this.crimsonHandwheelMat
    );
    rim.rotation.x = Math.PI * 0.5;
    wheelGroup.add(rim);

    for (let s = 0; s < 5; s++) {
      const sa = (s / 5) * Math.PI * 2;
      const spoke = new THREE.Mesh(
        new THREE.CylinderGeometry(0.007, 0.008, wheelR, 8),
        this.crimsonHandwheelMat
      );
      spoke.rotation.z = Math.PI * 0.5;
      spoke.rotation.y = sa;
      spoke.position.set(Math.cos(sa) * wheelR * 0.5, 0, -Math.sin(sa) * wheelR * 0.5);
      wheelGroup.add(spoke);
    }
    g.add(wheelGroup);

    // Threaded Brass Rising Stem projecting above handwheel hub!
    const stemBaseY = handwheelY - 0.02;
    const risingStem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.011, 0.011, yokeH + 0.09, 12),
      this.brassInstrumentMat
    );
    risingStem.position.y = stemBaseY;
    g.add(risingStem);

    if (animList) {
      animList.push({
        handwheel: wheelGroup,
        risingStem,
        stemBaseY,
        stemStroke: 0.055,
      });
    }

    return g;
  }

  /**
   * PNEUMATIC DIAPHRAGM GLOBE CONTROL VALVE + DIGITAL POSITIONER + INSTRUMENT TUBING!
   * Pipe axis along X at origin.
   */
  public createPneumaticControlValve(pipeRadius: number): THREE.Group {
    const g = new THREE.Group();
    const bodyLen = pipeRadius * 4.8 + 0.09;

    for (const sx of [-1, 1]) {
      const fl = this.createBoltedPipeFlangeJoint(pipeRadius, this.structuralGunmetalMat);
      fl.rotation.z = Math.PI * 0.5;
      fl.position.x = sx * (bodyLen * 0.5);
      g.add(fl);
    }

    // Spheroidal cast globe-valve body
    const globe = new THREE.Mesh(
      new THREE.SphereGeometry(pipeRadius * 1.55, 20, 16),
      this.structuralGunmetalMat
    );
    g.add(globe);

    const pipeNeck = new THREE.Mesh(
      new THREE.CylinderGeometry(pipeRadius * 1.12, pipeRadius * 1.12, bodyLen, 18),
      this.structuralGunmetalMat
    );
    pipeNeck.rotation.z = Math.PI * 0.5;
    g.add(pipeNeck);

    // Actuator Yoke + Pressed-Steel Domed Pneumatic Diaphragm Casing (LatheGeometry!)
    const yokeH = pipeRadius * 2.6 + 0.11;
    for (const sz of [-1, 1]) {
      const leg = new THREE.Mesh(
        new THREE.BoxGeometry(0.024, yokeH, 0.016),
        this.galvanizedSteelMat
      );
      leg.position.set(0, pipeRadius * 1.3 + yokeH * 0.5, sz * 0.048);
      g.add(leg);
    }

    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.009, 0.009, yokeH, 12),
      this.chromeStemMat
    );
    stem.position.y = pipeRadius * 1.3 + yokeH * 0.5;
    g.add(stem);

    const domeR = Math.max(0.115, pipeRadius * 2.5);
    const domeY = pipeRadius * 1.3 + yokeH;
    const diaPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(domeR * 0.45, 0.005),
      new THREE.Vector2(domeR * 0.92, 0.032),
      new THREE.Vector2(domeR * 1.08, 0.048), // Bolted diaphragm flange rim!
      new THREE.Vector2(domeR * 1.08, 0.064),
      new THREE.Vector2(domeR * 0.92, 0.08),
      new THREE.Vector2(domeR * 0.52, 0.115),
      new THREE.Vector2(0.0, 0.12),
    ];
    const diaphragmMesh = new THREE.Mesh(
      new THREE.LatheGeometry(diaPts, 24),
      this.actuatorGreenMat
    );
    diaphragmMesh.position.y = domeY;
    g.add(diaphragmMesh);

    // Side-mounted Digital Electro-Pneumatic Positioner + Stainless 1/4" Tubing Loop!
    const posBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.072, 0.088, 0.056),
      this.safetyYellowRailMat
    );
    posBox.position.set(0.04, pipeRadius * 1.3 + yokeH * 0.52, 0.078);
    g.add(posBox);

    const tubeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.04, pipeRadius * 1.3 + yokeH * 0.65, 0.082),
      new THREE.Vector3(0.06, domeY + 0.04, 0.11),
      new THREE.Vector3(0.0, domeY + 0.122, 0.0),
    ]);
    const ssTube = new THREE.Mesh(
      new THREE.TubeGeometry(tubeCurve, 14, 0.004, 8, false),
      this.chromeStemMat
    );
    g.add(ssTube);

    return g;
  }

  /**
   * Bourdon-Tube Industrial Dial Pressure Gauge + 360° Coiled Brass Syphon Pigtail!
   */
  public createPressureGaugeAssembly(animList?: AnimatedValveRef[]): THREE.Group {
    const g = new THREE.Group();

    // Brass hex thread boss + isolation needle cock
    const boss = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.014, 0.036, 6),
      this.brassInstrumentMat
    );
    boss.position.y = 0.018;
    g.add(boss);

    // 360° Coiled Brass Steam-Trap Syphon Loop
    const syphonLoop = new THREE.Mesh(
      new THREE.TorusGeometry(0.028, 0.0055, 8, 20),
      this.brassInstrumentMat
    );
    syphonLoop.position.set(0.028, 0.075, 0);
    g.add(syphonLoop);

    const riser = new THREE.Mesh(
      new THREE.CylinderGeometry(0.006, 0.006, 0.14, 8),
      this.brassInstrumentMat
    );
    riser.position.y = 0.075;
    g.add(riser);

    // Stainless Bezel Case + Calibrated 0-300 PSI Dial + Live Rotating Needle!
    const dialY = 0.185;
    const gaugeCase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.056, 0.056, 0.028, 24),
      this.chromeStemMat
    );
    gaugeCase.rotation.x = Math.PI * 0.5;
    gaugeCase.position.y = dialY;
    g.add(gaugeCase);

    const dialFace = new THREE.Mesh(
      new THREE.CircleGeometry(0.05, 24),
      this.gaugeDialMat
    );
    dialFace.position.set(0, dialY, 0.015);
    g.add(dialFace);

    const needleGroup = new THREE.Group();
    needleGroup.position.set(0, dialY, 0.017);
    const needle = new THREE.Mesh(
      new THREE.BoxGeometry(0.004, 0.038, 0.002),
      this.crimsonHandwheelMat
    );
    needle.position.y = 0.014;
    needleGroup.add(needle);
    g.add(needleGroup);

    if (animList) {
      animList.push({
        stemBaseY: 0,
        stemStroke: 0,
        gaugeNeedle: needleGroup,
      });
    }

    return g;
  }

  // ===========================================================================
  // CURATED 6-SYSTEM SHOWCASE PRESET BUILDERS (USING THE PROCEDURAL ENGINES!)
  // ===========================================================================

  /** #01 — OSHA Mezzanine Steel Staircase & Grated Catwalk Platform */
  private buildOshaMezzanineStairPreset(root: THREE.Group, floorY: number): void {
    const stairRes = this.generateProceduralStairFlight({
      start: new THREE.Vector3(-1.42, floorY, 0),
      totalRise: 1.92,
      width: 0.98,
      treadRun: 0.27,
      railLeft: true,
      railRight: true,
      topPlatformLength: 1.24,
      supportFloorY: floorY,
    });
    root.add(stairRes.group);
  }

  /** #02 — Multi-Tier 180° Switchback Industrial Access Stair Tower */
  private buildSwitchbackStairTowerPreset(root: THREE.Group, floorY: number): void {
    const midY = floorY + 1.48;
    const topY = floorY + 2.96;
    const flightW = 0.86;
    const zGap = 0.16;
    const zFlight1 = -(flightW * 0.5 + zGap * 0.5);
    const zFlight2 = flightW * 0.5 + zGap * 0.5;

    // Flight 1: Floor -> Mid Turn-Landing (ascending +X on -Z half)
    const f1 = this.generateProceduralStairFlight({
      start: new THREE.Vector3(-0.95, floorY, zFlight1),
      totalRise: 1.48,
      width: flightW,
      treadRun: 0.26,
      yaw: 0,
      railLeft: true,
      railRight: true,
    });
    root.add(f1.group);

    //  Mid-Elevation 180° Switchback Grated Turn-Landing (+X end).
    //
    //  A switchback landing has to OVERLAP both flights: the two runs start and end at the same X, and it is
    //  the landing that joins them. Its near edge therefore sits on the flights' near edge, not 0.53 m
    //  beyond it — parked a half-metre downstream it floated clear of both flights with a gap of open air
    //  where the doorways should be, and both flights' handrails ran past its ends into nothing.
    const landLen = 1.06;
    const landW = flightW * 2 + zGap + 0.12;
    const midNearX = -0.95 + f1.totalRun; // = f2StartX: both flights meet here
    const midLanding = this.createGratedPlatformDeck(
      landLen,
      landW,
      { northZ: true, southZ: true, eastX: true, westX: true },
      {
        //  Both flights open through the landing's west edge (one arrives, one leaves), so that edge is
        //  guarded everywhere EXCEPT two doorways the width of a flight. Without this the landing's
        //  guardrail ran straight across both stair mouths and you could not step off the stairs at all.
        westX: [
          [zFlight1 - flightW * 0.5 - 0.02, zFlight1 + flightW * 0.5 + 0.02],
          [zFlight2 - flightW * 0.5 - 0.02, zFlight2 + flightW * 0.5 + 0.02],
        ],
      }
    );
    midLanding.position.set(midNearX + landLen * 0.5, midY, 0);
    root.add(midLanding);

    // Flight 2: Mid Turn-Landing -> Top Catwalk Deck (ascending -X on +Z half!)
    const f2StartX = midNearX;
    const f2 = this.generateProceduralStairFlight({
      start: new THREE.Vector3(f2StartX, midY, zFlight2),
      totalRise: 1.48,
      width: flightW,
      treadRun: 0.26,
      yaw: Math.PI, // 180° switchback!
      railLeft: true,
      railRight: true,
    });
    root.add(f2.group);

    // Top Mezzanine Catwalk Deck (-X end)
    const topDeck = this.createGratedPlatformDeck(1.12, landW, {
      northZ: true,
      southZ: true,
      westX: true,
    });
    topDeck.position.set(f2StartX - f2.totalRun - 0.56, topY, 0);
    root.add(topDeck);

    //  4 Structural W-Beam Tower Columns + Turnbuckle Cross-Bracing.
    //  The +X pair stands just inside the mid-landing's far corners: 0.94 m out from the flights (i.e. at
    //  f1.totalRun + 0.94) put them 0.41 m past a 1.06 m landing, so they hung in space beside the deck.
    const colXs = [f2StartX - f2.totalRun - 0.98, midNearX + landLen - 0.10];
    const colZs = [-landW * 0.5 + 0.1, landW * 0.5 - 0.1];
    for (const cx of colXs) {
      for (const cz of colZs) {
        const colH = (cx > 0 ? midY : topY) - floorY - 0.14;
        const col = this.createAnchoredColumn(colH, 0.14, true);
        col.position.set(cx, floorY, cz);
        root.add(col);
      }
    }

    // Lateral X-braces on end frames
    root.add(
      this.createTurnbuckleBrace(
        new THREE.Vector3(colXs[0], floorY + 0.16, colZs[0]),
        new THREE.Vector3(colXs[0], topY - 0.18, colZs[1])
      ),
      this.createTurnbuckleBrace(
        new THREE.Vector3(colXs[0], floorY + 0.16, colZs[1]),
        new THREE.Vector3(colXs[0], topY - 0.18, colZs[0])
      )
    );
  }

  /** #03 — Symmetric Dual-Flight Equipment & Pipe-Rack Crossover Stair Bridge */
  private buildPipeCrossoverStairBridgePreset(
    root: THREE.Group,
    floorY: number,
    animList: AnimatedValveRef[]
  ): void {
    const bridgeY = floorY + 1.38;
    const bridgeLen = 1.18;
    const bridgeW = 0.94;

    //  Central Elevated Grated Crossover Bridge + 4 Support Columns.
    //  The deck is a flight-platform width (stair width + 0.12), not + 0.08: at + 0.08 its guardrails sat
    //  20 mm inboard of the two flights' rails, so both landings read as a 2 cm jog in the rail line.
    const centerDeck = this.createGratedPlatformDeck(bridgeLen, bridgeW + 0.12, {
      northZ: true,
      southZ: true,
    });
    centerDeck.position.set(0, bridgeY, 0);
    root.add(centerDeck);

    for (const cx of [-bridgeLen * 0.5 + 0.1, bridgeLen * 0.5 - 0.1]) {
      for (const cz of [-bridgeW * 0.48, bridgeW * 0.48]) {
        const col = this.createAnchoredColumn(bridgeY - floorY - 0.14, 0.12, true);
        col.position.set(cx, floorY, cz);
        root.add(col);
      }
    }

    // Left Ascending Stair Flight (+X) & Right Ascending Stair Flight (-X)
    const runApprox = 6 * 0.265;
    const leftStair = this.generateProceduralStairFlight({
      start: new THREE.Vector3(-bridgeLen * 0.5 - runApprox, floorY, 0),
      totalRise: 1.38,
      width: bridgeW,
      treadRun: 0.265,
      yaw: 0,
      railLeft: true,
      railRight: true,
    });
    root.add(leftStair.group);

    const rightStair = this.generateProceduralStairFlight({
      start: new THREE.Vector3(bridgeLen * 0.5 + runApprox, floorY, 0),
      totalRise: 1.38,
      width: bridgeW,
      treadRun: 0.265,
      yaw: Math.PI,
      railLeft: true,
      railRight: true,
    });
    root.add(rightStair.group);

    // Live 3-Line ASME Sleeper Pipe Rack running cleanly underneath the Crossover Bridge (along Z)!
    const sleeperY = floorY + 0.26;
    for (const zSlp of [-0.92, 0.92]) {
      const concreteSleeper = new THREE.Mesh(
        new THREE.BoxGeometry(0.92, 0.24, 0.18),
        this.concretePlinthMat
      );
      concreteSleeper.position.set(0, floorY + 0.12, zSlp);
      root.add(concreteSleeper);

      const steelCap = new THREE.Mesh(
        new THREE.BoxGeometry(0.92, 0.02, 0.16),
        this.structuralGunmetalMat
      );
      steelCap.position.set(0, sleeperY - 0.01, zSlp);
      root.add(steelCap);
    }

    const crossLines: Array<{ x: number; r: number; fluid: PipeFluidType; hasValve?: boolean }> = [
      { x: -0.28, r: 0.068, fluid: 'HIGH_PRESSURE_STEAM' },
      { x: 0.02, r: 0.056, fluid: 'PROCESS_WATER', hasValve: true },
      { x: 0.28, r: 0.046, fluid: 'COMPRESSED_AIR' },
    ];

    for (const cl of crossLines) {
      const isSteam = cl.fluid === 'HIGH_PRESSURE_STEAM';
      const py = sleeperY + cl.r + (isSteam ? 0.045 : 0.012);

      const pipe = this.generateProceduralPipeRun({
        waypoints: [
          new THREE.Vector3(cl.x, py, -1.55),
          new THREE.Vector3(cl.x, py, 1.55),
        ],
        radius: cl.r,
        fluid: cl.fluid,
        flangeAtStart: true,
        flangeAtEnd: true,
        flangeInterval: 1.4,
      });
      root.add(pipe);

      for (const zSlp of [-0.92, 0.92]) {
        const clamp = this.createUBoltPipeClamp(cl.r, isSteam);
        clamp.rotation.y = Math.PI * 0.5;
        clamp.position.set(cl.x, sleeperY, zSlp);
        root.add(clamp);
      }

      if (cl.hasValve) {
        const gateValve = this.createOSYGateValve(cl.r, animList);
        gateValve.rotation.y = Math.PI * 0.5;
        gateValve.position.set(cl.x, py, 1.18);
        root.add(gateValve);
      }
    }
  }

  /** #04 — 2-Tier Structural W-Beam ASME Pipe Rack, Thermal Expansion Loop & Control Bypass */
  private buildMultiTierAsmePipeRackPreset(
    root: THREE.Group,
    floorY: number,
    animList: AnimatedValveRef[]
  ): void {
    const tier1Y = floorY + 1.45;
    const tier2Y = floorY + 2.25;
    const rackZHalf = 0.68;
    const bentXs = [-1.25, 1.25];

    // 1. Twin Structural W-Beam Portal Bents (Columns + Tier-1 & Tier-2 Crossbeams + Knee Gussets!)
    for (const bx of bentXs) {
      for (const sz of [-1, 1]) {
        const col = this.createAnchoredColumn(tier2Y - floorY + 0.16, 0.15, true);
        col.position.set(bx, floorY, sz * rackZHalf);
        root.add(col);
      }

      for (const ty of [tier1Y, tier2Y]) {
        const crossBeam = this.createWideFlangeBeam(
          rackZHalf * 2 + 0.16,
          0.14,
          0.12,
          0.011,
          0.015,
          this.structuralGunmetalMat
        );
        crossBeam.rotation.x = Math.PI * 0.5;
        crossBeam.position.set(bx, ty - 0.07, -rackZHalf - 0.08);
        root.add(crossBeam);
      }
    }

    // Longitudinal tie struts along Z = +-rackZHalf
    for (const sz of [-1, 1]) {
      const tie = new THREE.Mesh(
        new THREE.BoxGeometry(2.65, 0.08, 0.08),
        this.structuralGunmetalMat
      );
      tie.position.set(0, tier1Y - 0.08, sz * rackZHalf);
      root.add(tie);
    }

    // 2. Tier-1 Main Process Headers (Water, Air, Fire Main) with U-Bolt Clamps!
    const tier1Lines: Array<{ z: number; r: number; fluid: PipeFluidType }> = [
      { z: -0.38, r: 0.068, fluid: 'PROCESS_WATER' },
      { z: 0.0, r: 0.052, fluid: 'COMPRESSED_AIR' },
      { z: 0.36, r: 0.058, fluid: 'FIRE_SUPPRESSION' },
    ];
    for (const ln of tier1Lines) {
      const py = tier1Y + ln.r + 0.012;
      root.add(
        this.generateProceduralPipeRun({
          waypoints: [
            new THREE.Vector3(-1.95, py, ln.z),
            new THREE.Vector3(1.95, py, ln.z),
          ],
          radius: ln.r,
          fluid: ln.fluid,
          flangeAtStart: true,
          flangeAtEnd: true,
          flangeInterval: 1.5,
        })
      );

      for (const bx of bentXs) {
        const uClamp = this.createUBoltPipeClamp(ln.r, false);
        uClamp.position.set(bx, tier1Y, ln.z);
        root.add(uClamp);
      }
    }

    // 3. Tier-2 Insulated High-Pressure Steam Header WITH Horizontal Thermal Expansion U-Loop!
    const steamR = 0.072;
    const steamY = tier2Y + steamR + 0.045;
    root.add(
      this.generateProceduralPipeRun({
        waypoints: [
          new THREE.Vector3(-1.95, steamY, -0.22),
          new THREE.Vector3(-0.48, steamY, -0.22),
          new THREE.Vector3(-0.48, steamY, 0.44),
          new THREE.Vector3(0.48, steamY, 0.44),
          new THREE.Vector3(0.48, steamY, -0.22),
          new THREE.Vector3(1.95, steamY, -0.22),
        ],
        radius: steamR,
        fluid: 'HIGH_PRESSURE_STEAM',
        flangeAtStart: true,
        flangeAtEnd: true,
        insulated: true,
      })
    );

    for (const bx of bentXs) {
      const shoe = this.createUBoltPipeClamp(steamR, true);
      shoe.position.set(bx, tier2Y, -0.22);
      root.add(shoe);
    }

    // Second Tier-2 Cryo-Coolant Line
    const cryoR = 0.048;
    const cryoY = tier2Y + cryoR + 0.012;
    root.add(
      this.generateProceduralPipeRun({
        waypoints: [
          new THREE.Vector3(-1.95, cryoY, -0.48),
          new THREE.Vector3(1.95, cryoY, -0.48),
        ],
        radius: cryoR,
        fluid: 'CRYO_COOLANT',
        flangeAtStart: true,
        flangeAtEnd: true,
      })
    );
    for (const bx of bentXs) {
      const uClamp = this.createUBoltPipeClamp(cryoR, false);
      uClamp.position.set(bx, tier2Y, -0.48);
      root.add(uClamp);
    }

    // 4. Drop-Down Operator Control-Valve & OS&Y Bypass Station at Front (+Z) Face!
    const dropZ = 0.78;
    const stationY = floorY + 0.56;
    const dropR = 0.046;

    root.add(
      this.generateProceduralPipeRun({
        waypoints: [
          new THREE.Vector3(-0.62, tier1Y + 0.07, 0.36),
          new THREE.Vector3(-0.62, tier1Y + 0.07, dropZ),
          new THREE.Vector3(-0.62, stationY, dropZ),
          new THREE.Vector3(0.62, stationY, dropZ),
          new THREE.Vector3(0.62, tier1Y + 0.07, dropZ),
          new THREE.Vector3(0.62, tier1Y + 0.07, 0.36),
        ],
        radius: dropR,
        fluid: 'HYDRAULIC_OIL',
        flangeAtStart: true,
        flangeAtEnd: true,
      })
    );

    // Floor support stanchions cradling the drop-down valve station (ZERO floating!)
    for (const sx of [-0.46, 0.46]) {
      const standPost = new THREE.Mesh(
        new THREE.CylinderGeometry(0.022, 0.026, stationY - floorY - dropR, 12),
        this.structuralGunmetalMat
      );
      standPost.position.set(sx, floorY + (stationY - floorY - dropR) * 0.5, dropZ);
      root.add(standPost);

      const foot = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.016, 0.14),
        this.darkIronMat
      );
      foot.position.set(sx, floorY + 0.008, dropZ);
      root.add(foot);

      const saddle = this.createUBoltPipeClamp(dropR, false);
      saddle.position.set(sx, stationY - dropR - 0.012, dropZ);
      root.add(saddle);
    }

    // Pneumatic Control Valve + Isolation OS&Y Gate Valve + Bourdon Pressure Gauge on Station!
    const ctrlValve = this.createPneumaticControlValve(dropR);
    ctrlValve.position.set(-0.14, stationY, dropZ);
    root.add(ctrlValve);

    const isoGate = this.createOSYGateValve(dropR, animList);
    isoGate.position.set(0.26, stationY, dropZ);
    root.add(isoGate);

    const pGauge = this.createPressureGaugeAssembly(animList);
    pGauge.position.set(0.06, stationY + dropR, dropZ);
    root.add(pGauge);
  }

  /** #05 — Vertical ASME Pressure Vessel, 4-Branch Header & Control Valve Skid */
  private buildHighPressureManifoldSkidPreset(
    root: THREE.Group,
    floorY: number,
    animList: AnimatedValveRef[]
  ): void {
    const skidH = 0.14;
    const deckY = floorY + skidH;

    // 1. Structural Steel Process Skid Base Frame with Perimeter C-Channels & Grated Floor!
    const skidDeck = this.createGratedPlatformDeck(2.55, 1.38, {});
    skidDeck.position.set(0, deckY, 0);
    root.add(skidDeck);

    // 2. Vertical ASME Pressure Vessel / Steam Accumulator (-X end) with 2:1 Ellipsoidal Heads!
    const vesselX = -0.78;
    const vesselR = 0.34;
    const cylH = 1.28;
    const skirtH = 0.34;

    const vesselSkirt = new THREE.Mesh(
      new THREE.CylinderGeometry(vesselR * 0.92, vesselR * 1.04, skirtH, 28),
      this.structuralGunmetalMat
    );
    vesselSkirt.position.set(vesselX, deckY + skirtH * 0.5, 0);
    root.add(vesselSkirt);

    const shellY = deckY + skirtH + cylH * 0.5;
    const vesselShell = new THREE.Mesh(
      new THREE.CylinderGeometry(vesselR, vesselR, cylH, 32),
      this.galvanizedSteelMat
    );
    vesselShell.position.set(vesselX, shellY, 0);
    root.add(vesselShell);

    // Top & Bottom 2:1 Ellipsoidal Dished Heads!
    for (const sgn of [-1, 1]) {
      const head = new THREE.Mesh(
        new THREE.SphereGeometry(vesselR, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.5),
        this.galvanizedSteelMat
      );
      head.scale.set(1, 0.5, 1);
      if (sgn < 0) head.rotation.x = Math.PI;
      head.position.set(vesselX, shellY + sgn * (cylH * 0.5), 0);
      root.add(head);
    }

    // Bolted 18" Inspection Manway Flange + Davit Arm on Front (+Z) of Vessel!
    const manway = this.createBoltedPipeFlangeJoint(0.12, this.structuralGunmetalMat);
    manway.rotation.x = Math.PI * 0.5;
    manway.position.set(vesselX, deckY + skirtH + 0.38, vesselR + 0.04);
    root.add(manway);

    const blindCover = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.22, 0.025, 24),
      this.safetyYellowRailMat
    );
    blindCover.rotation.x = Math.PI * 0.5;
    blindCover.position.set(vesselX, deckY + skirtH + 0.38, vesselR + 0.09);
    root.add(blindCover);

    // Bridle-Mounted Tubular Liquid-Level Sight Glass on Vessel Side!
    for (const ny of [shellY - 0.32, shellY + 0.32]) {
      const nozzle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.016, 0.016, 0.12, 12),
        this.structuralGunmetalMat
      );
      nozzle.rotation.x = Math.PI * 0.5;
      nozzle.position.set(vesselX - 0.22, ny, vesselR + 0.03);
      root.add(nozzle);
    }
    const sightTube = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.018, 0.68, 16),
      this.sightGlassMat
    );
    sightTube.position.set(vesselX - 0.22, shellY, vesselR + 0.09);
    root.add(sightTube);

    // Top relief nozzle + Pressure Gauge atop Vessel Crown!
    const topGauge = this.createPressureGaugeAssembly(animList);
    topGauge.position.set(vesselX, shellY + cylH * 0.5 + vesselR * 0.5, 0);
    root.add(topGauge);

    // 3. Overhead Discharge Pipe feeding Horizontal 8" Distribution Header Manifold!
    const headerY = deckY + 0.62;
    const headerR = 0.088;

    root.add(
      this.generateProceduralPipeRun({
        waypoints: [
          new THREE.Vector3(vesselX + vesselR * 0.6, shellY + cylH * 0.5, 0),
          new THREE.Vector3(vesselX + vesselR * 0.6, shellY + cylH * 0.5 + 0.28, 0),
          new THREE.Vector3(-0.18, shellY + cylH * 0.5 + 0.28, 0),
          new THREE.Vector3(-0.18, headerY, 0),
        ],
        radius: 0.064,
        fluid: 'HIGH_PRESSURE_STEAM',
        flangeAtStart: true,
        flangeAtEnd: true,
      })
    );

    // Main Horizontal 8" Header Log along X = -0.28 .. +1.08 on Steel Saddle Pedestals!
    const headerPipe = this.generateProceduralPipeRun({
      waypoints: [
        new THREE.Vector3(-0.32, headerY, 0),
        new THREE.Vector3(1.08, headerY, 0),
      ],
      radius: headerR,
      fluid: 'PROCESS_WATER',
      flangeAtStart: true,
      flangeAtEnd: true,
    });
    root.add(headerPipe);

    for (const sx of [-0.15, 0.92]) {
      const stand = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, headerY - deckY - headerR, 0.16),
        this.structuralGunmetalMat
      );
      stand.position.set(sx, deckY + (headerY - deckY - headerR) * 0.5, 0);
      root.add(stand);

      const clamp = this.createUBoltPipeClamp(headerR, false);
      clamp.position.set(sx, headerY - headerR - 0.012, 0);
      root.add(clamp);
    }

    // 3 Metered Branch Take-Off Runs (+Z) with OS&Y Gate Valves, Control Valve & Gauges!
    const branchSpecs: Array<{ x: number; fluid: PipeFluidType; useControl: boolean }> = [
      { x: 0.14, fluid: 'PROCESS_WATER', useControl: false },
      { x: 0.5, fluid: 'COMPRESSED_AIR', useControl: true },
      { x: 0.86, fluid: 'HYDRAULIC_OIL', useControl: false },
    ];
    for (const br of branchSpecs) {
      const brR = 0.044;
      root.add(
        this.generateProceduralPipeRun({
          waypoints: [
            new THREE.Vector3(br.x, headerY, 0),
            new THREE.Vector3(br.x, headerY, 0.56),
          ],
          radius: brR,
          fluid: br.fluid,
          flangeAtEnd: true,
          flowLabel: false,
        })
      );

      if (br.useControl) {
        const cv = this.createPneumaticControlValve(brR);
        cv.rotation.y = Math.PI * 0.5;
        cv.position.set(br.x, headerY, 0.3);
        root.add(cv);
      } else {
        const gv = this.createOSYGateValve(brR, animList);
        gv.rotation.y = Math.PI * 0.5;
        gv.position.set(br.x, headerY, 0.3);
        root.add(gv);
      }

      const bg = this.createPressureGaugeAssembly(animList);
      bg.position.set(br.x, headerY + brR, 0.14);
      root.add(bg);
    }
  }

  /** #06 — Integrated Procedural Factory Bay Module (Mezzanine Stairs + Overhead Piping!) */
  private buildProceduralFactoryBayModulePreset(
    root: THREE.Group,
    floorY: number,
    animList: AnimatedValveRef[]
  ): void {
    const mezY = floorY + 1.62;
    const rackY = floorY + 2.58;

    // 1. Mezzanine Catwalk Platform along Rear (-Z) + OSHA Access Staircase on Left (-X)!
    const mezDeck = this.createGratedPlatformDeck(2.2, 1.05, {
      northZ: true,
      southZ: true,
      eastX: true,
    });
    mezDeck.position.set(0.45, mezY, -0.45);
    root.add(mezDeck);

    const stairFlight = this.generateProceduralStairFlight({
      start: new THREE.Vector3(-2.12, floorY, -0.45),
      totalRise: 1.62,
      width: 0.92,
      treadRun: 0.255,
      yaw: 0,
      railLeft: true,
      railRight: true,
    });
    root.add(stairFlight.group);

    // 4 Full-Height Factory Portal Columns supporting BOTH Mezzanine & Overhead Pipe Rack!
    const portalXs = [-0.55, 1.45];
    const portalZs = [-0.92, 0.55];
    for (const px of portalXs) {
      for (const pz of portalZs) {
        const col = this.createAnchoredColumn(rackY - floorY + 0.18, 0.15, true);
        col.position.set(px, floorY, pz);
        root.add(col);
      }

      const rackBeam = this.createWideFlangeBeam(
        1.64,
        0.14,
        0.12,
        0.011,
        0.015,
        this.structuralGunmetalMat
      );
      rackBeam.rotation.x = Math.PI * 0.5;
      rackBeam.position.set(px, rackY - 0.07, -0.98);
      root.add(rackBeam);
    }

    // 2. Overhead Factory Utility Pipe Headers + Spring-Hung Riser Drop to Mezzanine Valve!
    const headers: Array<{ z: number; r: number; fluid: PipeFluidType }> = [
      { z: -0.58, r: 0.068, fluid: 'HIGH_PRESSURE_STEAM' },
      { z: -0.15, r: 0.056, fluid: 'PROCESS_WATER' },
      { z: 0.24, r: 0.048, fluid: 'COMPRESSED_AIR' },
    ];
    for (const hd of headers) {
      const isSteam = hd.fluid === 'HIGH_PRESSURE_STEAM';
      const py = rackY + hd.r + (isSteam ? 0.045 : 0.012);
      root.add(
        this.generateProceduralPipeRun({
          waypoints: [
            new THREE.Vector3(-2.1, py, hd.z),
            new THREE.Vector3(2.05, py, hd.z),
          ],
          radius: hd.r,
          fluid: hd.fluid,
          flangeAtStart: true,
          flangeAtEnd: true,
        })
      );

      for (const px of portalXs) {
        const clamp = this.createUBoltPipeClamp(hd.r, isSteam);
        clamp.position.set(px, rackY, hd.z);
        root.add(clamp);
      }
    }

    // Mezzanine-Accessible Valve Drop: Operator can stand on the mezzanine catwalk and turn the OS&Y valve!
    const opValveY = mezY + 0.82;
    const branchR = 0.045;
    root.add(
      this.generateProceduralPipeRun({
        waypoints: [
          new THREE.Vector3(0.45, rackY + 0.068, -0.15),
          new THREE.Vector3(0.45, opValveY, -0.15),
          new THREE.Vector3(0.45, opValveY, 0.42),
          new THREE.Vector3(0.45, floorY + 0.48, 0.42),
          new THREE.Vector3(1.45, floorY + 0.48, 0.42),
        ],
        radius: branchR,
        fluid: 'PROCESS_WATER',
        flangeAtEnd: true,
      })
    );

    // Variable-spring hanger supporting horizontal mezzanine branch + OS&Y operator gate valve!
    root.add(
      this.createVariableSpringPipeHanger(
        new THREE.Vector3(0.45, opValveY, 0.16),
        branchR,
        rackY
      )
    );

    const mezValve = this.createOSYGateValve(branchR, animList);
    mezValve.rotation.y = Math.PI * 0.5;
    mezValve.position.set(0.45, opValveY, -0.02);
    root.add(mezValve);

    // Lower floor valve + column U-bolt clamp at (1.45, floorY + 0.48, 0.42)
    const lowValve = this.createOSYGateValve(branchR, animList);
    lowValve.position.set(0.95, floorY + 0.48, 0.42);
    root.add(lowValve);

    const colClamp = this.createUBoltPipeClamp(branchR, false);
    colClamp.position.set(1.38, floorY + 0.48 - branchR - 0.012, 0.42);
    root.add(colClamp);

    const lowStand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.024, 0.48 - branchR, 12),
      this.structuralGunmetalMat
    );
    lowStand.position.set(1.38, floorY + (0.48 - branchR) * 0.5, 0.42);
    root.add(lowStand);
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.hexBoltGeo.dispose();
    this.gratingMap.dispose();
    this.gratingAlphaMap.dispose();
    this.nosingDiamondMap.dispose();
    this.steamLaggingMap.dispose();
    this.gaugeDialMap.dispose();
    for (const t of this.flowTextures) {
      t.dispose();
    }
  }

  // ===========================================================================
  // PROCEDURAL ENGINEERING TEXTURES
  // ===========================================================================

  private makeOpenBarGratingTextures(): {
    colorMap: THREE.CanvasTexture;
    alphaMap: THREE.CanvasTexture;
  } {
    const cCol = document.createElement('canvas');
    cCol.width = 128;
    cCol.height = 128;
    const ctxC = cCol.getContext('2d')!;

    const cAlp = document.createElement('canvas');
    cAlp.width = 128;
    cAlp.height = 128;
    const ctxA = cAlp.getContext('2d')!;

    ctxC.fillStyle = '#101318';
    ctxC.fillRect(0, 0, 128, 128);
    ctxA.fillStyle = '#000000';
    ctxA.fillRect(0, 0, 128, 128);

    // Bearing bars (every 16px) + twisted cross-rods (every 32px)
    ctxC.fillStyle = '#bcc6d2';
    ctxA.fillStyle = '#ffffff';
    for (let y = 0; y < 128; y += 16) {
      ctxC.fillRect(0, y, 128, 5);
      ctxA.fillRect(0, y, 128, 5);
    }
    ctxC.fillStyle = '#8d98a6';
    for (let x = 0; x < 128; x += 32) {
      ctxC.fillRect(x, 0, 4, 128);
      ctxA.fillRect(x, 0, 4, 128);
    }

    const colorMap = new THREE.CanvasTexture(cCol);
    const alphaMap = new THREE.CanvasTexture(cAlp);
    colorMap.wrapS = colorMap.wrapT = THREE.RepeatWrapping;
    alphaMap.wrapS = alphaMap.wrapT = THREE.RepeatWrapping;
    colorMap.repeat.set(6, 6);
    alphaMap.repeat.set(6, 6);
    colorMap.colorSpace = THREE.SRGBColorSpace;
    return { colorMap, alphaMap };
  }

  private makeSafetyNosingTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 64;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#f2b718';
    ctx.fillRect(0, 0, 128, 64);
    ctx.fillStyle = '#22262e';
    for (let x = 8; x < 128; x += 16) {
      for (let y = 8; y < 64; y += 16) {
        ctx.fillRect(x, y, 6, 4);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(6, 1);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private makeInsulatedLaggingTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#cfd7e2';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#9aa4b2';
    for (let y = 0; y < 128; y += 32) {
      ctx.fillRect(0, y, 128, 3);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 4);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private makePressureGaugeDialTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 128, 128);

    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(64, 64, 48, -0.4, 0.8);
    ctx.stroke();

    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(64, 64, 52, 2.3, 7.1);
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 16px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('PSI', 64, 94);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private makePipeMarkerMat(
    label: string,
    bgHex: string,
    fgHex: string
  ): THREE.MeshStandardMaterial {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, 256, 128);

    ctx.save();
    ctx.translate(128, 64);
    ctx.rotate(Math.PI * 0.5);
    ctx.fillStyle = fgHex;
    ctx.font = 'bold 20px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 0, -45);
    ctx.fillText(label, 0, 45);
    ctx.restore();

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.flowTextures.push(tex);
    return new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.36,
      metalness: 0.25,
      side: THREE.DoubleSide,
    });
  }
}
