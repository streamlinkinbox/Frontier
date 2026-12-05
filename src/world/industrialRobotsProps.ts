import * as THREE from 'three';

export type RobotPropId =
  | 'SPOT_WELDING_6AXIS_ROBOT'
  | 'MIG_ARC_WELDING_CELL_ROBOT'
  | 'OVERHEAD_RAIL_ROBOT_ARM'
  | 'OVERHEAD_CARTESIAN_GANTRY_ROBOT'
  | 'FOUNDRY_FORGING_MANIPULATOR_ROBOT';

export interface RobotPropSpec {
  id: RobotPropId;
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
}

export interface BuiltRobotProp {
  id: RobotPropId;
  spec: RobotPropSpec;
  root: THREE.Group;
  /** Live kinematic callback: deploy in [0..1], time in seconds */
  updateKinematics: (deploy: number, timeSec: number) => void;
}

interface ContouredCylinderRef {
  group: THREE.Group;
  barrelGroup: THREE.Group;
  rodGroup: THREE.Group;
  barrelLen: number;
  rodBaseLen: number;
}

interface Ergonomic6AxisRig {
  j1Turret: THREE.Group;
  j2LowerArm: THREE.Group;
  j3ElbowGroup: THREE.Group;
  j4ForearmRoll: THREE.Group;
  j5WristPitch: THREE.Group;
  j6ToolFlange: THREE.Group;
  counterbalance?: ContouredCylinderRef;
  cbRearAnchor: THREE.Vector3;
  cbArmLocalLug: THREE.Vector3;
  lowerArmLen: number;
}

export const ROBOT_PROP_CATALOG: RobotPropSpec[] = [
  {
    id: 'SPOT_WELDING_6AXIS_ROBOT',
    index: 1,
    code: 'KR-240',
    name: 'Sculpted 6-Axis Cast-Aluminum Servo Spot-Welding Robot',
    category: 'Die-Cast Ergonomic Links, Inline Counterbalance & Monocoque C-Gun',
    summary:
      'Revolved cast-aluminum waist bell, filleted asymmetric shoulder turret, inline hydropneumatic counterbalance, S-curved cast lower arm with recessed pockets, tapered monocoque forearm + LeanID dress-pack, and sculpted servo C-frame spot-weld gun.',
    defaultCamDist: 3.05,
    defaultCamPitch: 0.18,
    defaultCamYaw: -0.58,
    targetOffsetY: 0.08,
    floorY: -1.25,
  },
  {
    id: 'MIG_ARC_WELDING_CELL_ROBOT',
    index: 2,
    code: 'IRB-2600ID',
    name: 'Ergonomic Hollow-Wrist MIG Arc-Welding Cell & Skyhook Positioner',
    category: 'Integrated-Dress Hollow Wrist, Swan-Neck Torch & Cast 2-Axis Positioner',
    summary:
      'Chamfered steel cell platform with a sculpted hollow-wrist arc robot, enclosed copper MIG wire spool dome, curved chrome swan-neck torch, nozzle reamer station, and a cast-trunnion 2-axis skyhook positioner rotating a seam-welded aerospace impeller.',
    defaultCamDist: 3.35,
    defaultCamPitch: 0.24,
    defaultCamYaw: 0.56,
    targetOffsetY: -0.06,
    floorY: -1.15,
  },
  {
    id: 'OVERHEAD_RAIL_ROBOT_ARM',
    index: 3,
    code: 'M-900iB/7X',
    name: 'Overhead 7-Axis Linear-Track Inverted Ergonomic Robot',
    category: 'Sculpted Monorail Girder, Aerodynamic Saddle & Laser-Hybrid Head',
    summary:
      'Extruded overhead track girder with sculpted hanger arches, aerodynamic cast linear-servo carriage, rolling e-chain loop, and an inverted ergonomic 6-axis cast-aluminum arm carrying a contoured dual-laser seam-tracking head.',
    defaultCamDist: 3.55,
    defaultCamPitch: -0.16,
    defaultCamYaw: -0.54,
    targetOffsetY: 0.15,
    floorY: -1.65,
  },
  {
    id: 'OVERHEAD_CARTESIAN_GANTRY_ROBOT',
    index: 4,
    code: 'ZP-4 XYZ',
    name: 'Precision Extruded XYZ Portal Gantry & Bellows-Z Robot',
    category: 'Chamfered Profile Runways, Accordion Z-Bellows & 4-Finger CNC Gripper',
    summary:
      'Extruded aluminum portal girders with filleted cast corner gussets, contoured Y-bridge carriage, accordion bellows-shrouded Z-mast, curved e-chain loops, and a sculpted biaxial wrist with 4 curved self-centering CNC jaws.',
    defaultCamDist: 3.75,
    defaultCamPitch: -0.18,
    defaultCamYaw: 0.62,
    targetOffsetY: 0.12,
    floorY: -1.65,
  },
  {
    id: 'FOUNDRY_FORGING_MANIPULATOR_ROBOT',
    index: 5,
    code: 'FORGE-800',
    name: 'Heavy Sculpted Parallel-Linkage Foundry Forging Manipulator',
    category: 'Revolved Turret Bell, Curved Cast Booms, Tapered Peel & Forged Tongs',
    summary:
      'Engineered octagonal plinth, revolved cast-steel turret bell, curved parallel-bar forged links with contoured hydraulic cylinders, seamless tapered rotary peel shaft, and sculpted curved forging tongs gripping a radiant white-hot billet.',
    defaultCamDist: 3.85,
    defaultCamPitch: 0.22,
    defaultCamYaw: -0.62,
    targetOffsetY: -0.05,
    floorY: -1.28,
  },
];

export class IndustrialRobotsLibrary {
  private disposed = false;
  private emitMicroBolts = true;

  // Shared AAA PBR Cast-Metal, Anodized & Emissive Materials
  private readonly kukaOrangeCastMat: THREE.MeshStandardMaterial;
  private readonly abbGraphiteWhiteMat: THREE.MeshStandardMaterial;
  private readonly fanucYellowCastMat: THREE.MeshStandardMaterial;
  private readonly gudelCobaltAnodizedMat: THREE.MeshStandardMaterial;
  private readonly foundryCrimsonCastMat: THREE.MeshStandardMaterial;

  private readonly stealthGraphiteMat: THREE.MeshStandardMaterial;
  private readonly castCharcoalPocketMat: THREE.MeshStandardMaterial;
  private readonly machinedAluminumMat: THREE.MeshStandardMaterial;
  private readonly chromeShaftMat: THREE.MeshStandardMaterial;
  private readonly copperElectrodeMat: THREE.MeshStandardMaterial;
  private readonly brassNozzleMat: THREE.MeshStandardMaterial;
  private readonly corrugatedDressMat: THREE.MeshStandardMaterial;
  private readonly copperSpoolMat: THREE.MeshStandardMaterial;
  private readonly tintedPolyCoverMat: THREE.MeshStandardMaterial;
  private readonly hazardStripeMat: THREE.MeshStandardMaterial;

  private readonly weldArcPlasmaEmitMat: THREE.MeshStandardMaterial;
  private readonly weldSparkAmberEmitMat: THREE.MeshStandardMaterial;
  private readonly laserScanRedEmitMat: THREE.MeshStandardMaterial;
  private readonly moltenBilletEmitMat: THREE.MeshStandardMaterial;
  private readonly statusGreenEmitMat: THREE.MeshStandardMaterial;

  // Procedural Maps
  private readonly hazardMap: THREE.CanvasTexture;
  private readonly corrugatedMap: THREE.CanvasTexture;
  private readonly copperWireMap: THREE.CanvasTexture;

  // Shared Fastener Geometries
  private readonly hexSocketBoltGeo = new THREE.CylinderGeometry(1, 1, 1, 8);

  constructor() {
    this.hazardMap = this.makeHazardStripeTexture();
    this.corrugatedMap = this.makeCorrugatedHoseTexture();
    this.copperWireMap = this.makeCopperSpoolTexture();

    // Powder-coated & satin die-cast aluminum robot finishes
    this.kukaOrangeCastMat = new THREE.MeshStandardMaterial({
      color: 0xf06418,
      roughness: 0.3,
      metalness: 0.24,
    });
    this.abbGraphiteWhiteMat = new THREE.MeshStandardMaterial({
      color: 0xe6ebf0,
      roughness: 0.28,
      metalness: 0.22,
    });
    this.fanucYellowCastMat = new THREE.MeshStandardMaterial({
      color: 0xf0b818,
      roughness: 0.3,
      metalness: 0.22,
    });
    this.gudelCobaltAnodizedMat = new THREE.MeshStandardMaterial({
      color: 0x1b5eb8,
      roughness: 0.28,
      metalness: 0.55,
    });
    this.foundryCrimsonCastMat = new THREE.MeshStandardMaterial({
      color: 0xb02320,
      roughness: 0.36,
      metalness: 0.38,
    });

    this.stealthGraphiteMat = new THREE.MeshStandardMaterial({
      color: 0x20242b,
      roughness: 0.42,
      metalness: 0.68,
    });
    this.castCharcoalPocketMat = new THREE.MeshStandardMaterial({
      color: 0x15181e,
      roughness: 0.52,
      metalness: 0.62,
    });
    this.machinedAluminumMat = new THREE.MeshStandardMaterial({
      color: 0xc8d0da,
      roughness: 0.22,
      metalness: 0.88,
    });
    this.chromeShaftMat = new THREE.MeshStandardMaterial({
      color: 0xedf2f7,
      roughness: 0.08,
      metalness: 0.96,
    });
    this.copperElectrodeMat = new THREE.MeshStandardMaterial({
      color: 0xd97543,
      roughness: 0.22,
      metalness: 0.92,
    });
    this.brassNozzleMat = new THREE.MeshStandardMaterial({
      color: 0xd4a448,
      roughness: 0.26,
      metalness: 0.88,
    });
    this.corrugatedDressMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.corrugatedMap,
      roughness: 0.68,
      metalness: 0.16,
    });
    this.copperSpoolMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.copperWireMap,
      roughness: 0.28,
      metalness: 0.88,
    });
    this.tintedPolyCoverMat = new THREE.MeshStandardMaterial({
      color: 0x263240,
      roughness: 0.12,
      metalness: 0.1,
      transparent: true,
      opacity: 0.62,
    });
    this.hazardStripeMat = new THREE.MeshStandardMaterial({
      map: this.hazardMap,
      roughness: 0.44,
      metalness: 0.28,
    });

    this.weldArcPlasmaEmitMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: new THREE.Color(0x8be4ff),
      emissiveIntensity: 4.8,
      roughness: 0.1,
    });
    this.weldSparkAmberEmitMat = new THREE.MeshStandardMaterial({
      color: 0xffe49c,
      emissive: new THREE.Color(0xff8c1a),
      emissiveIntensity: 3.8,
      roughness: 0.18,
    });
    this.laserScanRedEmitMat = new THREE.MeshStandardMaterial({
      color: 0xff4d4d,
      emissive: new THREE.Color(0xff1a2b),
      emissiveIntensity: 4.0,
      roughness: 0.15,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
    });
    this.moltenBilletEmitMat = new THREE.MeshStandardMaterial({
      color: 0xffbc54,
      emissive: new THREE.Color(0xff520a),
      emissiveIntensity: 3.5,
      roughness: 0.3,
    });
    this.statusGreenEmitMat = new THREE.MeshStandardMaterial({
      color: 0x62ff9c,
      emissive: new THREE.Color(0x1ce876),
      emissiveIntensity: 3.2,
      roughness: 0.2,
    });
  }

  public getSpec(id: RobotPropId): RobotPropSpec {
    return ROBOT_PROP_CATALOG.find((r) => r.id === id) || ROBOT_PROP_CATALOG[0];
  }

  public createRobot(id: RobotPropId, includeMicroBolts = true): BuiltRobotProp {
    this.emitMicroBolts = includeMicroBolts;
    const spec = this.getSpec(id);
    const root = new THREE.Group();
    root.name = `RobotProp_${id}`;

    let updateKinematics: (deploy: number, timeSec: number) => void = () => {};

    switch (id) {
      case 'SPOT_WELDING_6AXIS_ROBOT':
        updateKinematics = this.buildSpotWelding6AxisRobot(root);
        break;
      case 'MIG_ARC_WELDING_CELL_ROBOT':
        updateKinematics = this.buildMigArcWeldingCellRobot(root);
        break;
      case 'OVERHEAD_RAIL_ROBOT_ARM':
        updateKinematics = this.buildOverheadRailRobotArm(root);
        break;
      case 'OVERHEAD_CARTESIAN_GANTRY_ROBOT':
        updateKinematics = this.buildOverheadCartesianGantryRobot(root);
        break;
      case 'FOUNDRY_FORGING_MANIPULATOR_ROBOT':
        updateKinematics = this.buildFoundryForgingManipulatorRobot(root);
        break;
    }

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
  // SCULPTED ERGONOMIC DIE-CAST ALUMINUM CAD PRIMITIVES (ZERO BLOCKY BOXES!)
  // ===========================================================================

  private makeSocketCapBolt(radius = 0.006, height = 0.008): THREE.Mesh {
    const m = new THREE.Mesh(this.hexSocketBoltGeo, this.machinedAluminumMat);
    if (!this.emitMicroBolts) {
      m.visible = false;
    }
    m.scale.set(radius, height, radius);
    return m;
  }

  /**
   * Revolved Harmonic RV-Reducer Joint End-Cap Dome (LatheGeometry with smooth bevel & seal lip)
   * Axis along Y by default; rotate X=PI/2 to mount on Z-facing bearing bosses.
   */
  private createHarmonicReducerDome(radius = 0.11, depth = 0.048, mat?: THREE.Material): THREE.Group {
    const g = new THREE.Group();
    const pts = [
      new THREE.Vector2(0.0, depth),
      new THREE.Vector2(radius * 0.48, depth),
      new THREE.Vector2(radius * 0.72, depth * 0.88),
      new THREE.Vector2(radius * 0.94, depth * 0.48),
      new THREE.Vector2(radius, depth * 0.18),
      new THREE.Vector2(radius, 0.0),
    ];
    const domeGeo = new THREE.LatheGeometry(pts, 26);
    const dome = new THREE.Mesh(domeGeo, mat || this.stealthGraphiteMat);
    g.add(dome);

    // Machined aluminum seal ring at base + subtle brass oil-level sight plug
    const sealRing = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 0.97, radius * 0.032, 8, 26),
      this.machinedAluminumMat
    );
    sealRing.rotation.x = Math.PI * 0.5;
    sealRing.position.y = depth * 0.08;
    g.add(sealRing);

    if (this.emitMicroBolts) {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const b = this.makeSocketCapBolt(radius * 0.045, 0.006);
        b.position.set(
          Math.cos(a) * radius * 0.8,
          depth * 0.74,
          Math.sin(a) * radius * 0.8
        );
        g.add(b);
      }
    }
    return g;
  }

  /**
   * Revolved Ergonomic Servo Motor Cowl (smooth filleted housing + encoder dome, zero blocky boxes!)
   */
  private createSculptedServoMotor(radius = 0.068, length = 0.18): THREE.Group {
    const g = new THREE.Group();
    const pts = [
      new THREE.Vector2(radius * 1.08, 0.0),
      new THREE.Vector2(radius * 1.08, length * 0.12),
      new THREE.Vector2(radius, length * 0.18),
      new THREE.Vector2(radius, length * 0.82),
      new THREE.Vector2(radius * 0.84, length * 0.95),
      new THREE.Vector2(radius * 0.45, length),
      new THREE.Vector2(0.0, length),
    ];
    const geo = new THREE.LatheGeometry(pts, 22);
    const body = new THREE.Mesh(geo, this.stealthGraphiteMat);
    g.add(body);

    const flangeRing = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 1.09, radius * 1.09, length * 0.08, 22),
      this.machinedAluminumMat
    );
    flangeRing.position.y = length * 0.04;
    g.add(flangeRing);
    return g;
  }

  /**
   * Revolved Die-Cast Aluminum J1 Base & Concave-Flared Waist Bell (LatheGeometry)
   * Bottom sits 100% flush at y = 0; slewing bearing top at y = height.
   */
  private createRevolvedWaistPedestal(
    baseRadius = 0.34,
    waistRadius = 0.21,
    height = 0.34,
    bodyMat: THREE.Material
  ): THREE.Group {
    const g = new THREE.Group();

    // Machined floor-mounting steel baseplate ring
    const baseRingPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(baseRadius, 0.0),
      new THREE.Vector2(baseRadius, height * 0.11),
      new THREE.Vector2(baseRadius * 0.93, height * 0.16),
      new THREE.Vector2(0.0, height * 0.16),
    ];
    const baseRing = new THREE.Mesh(
      new THREE.LatheGeometry(baseRingPts, 32),
      this.stealthGraphiteMat
    );
    g.add(baseRing);

    // Smooth concave-flared cast-aluminum waist bell
    const bellPts = [
      new THREE.Vector2(baseRadius * 0.92, height * 0.14),
      new THREE.Vector2(baseRadius * 0.82, height * 0.28),
      new THREE.Vector2(waistRadius * 1.06, height * 0.56),
      new THREE.Vector2(waistRadius, height * 0.82),
      new THREE.Vector2(waistRadius * 1.08, height * 0.96),
      new THREE.Vector2(0.0, height * 0.96),
    ];
    const bellMesh = new THREE.Mesh(new THREE.LatheGeometry(bellPts, 32), bodyMat);
    g.add(bellMesh);

    // Slewing rotary seal collar at top of waist bell
    const slewSeal = new THREE.Mesh(
      new THREE.CylinderGeometry(waistRadius * 1.09, waistRadius * 1.09, height * 0.08, 32),
      this.stealthGraphiteMat
    );
    slewSeal.position.y = height * 0.96;
    g.add(slewSeal);

    // Recessed curved rear Harting multi-pin junction manifold + angled cable gland
    const connHousing = new THREE.Mesh(
      new THREE.CylinderGeometry(waistRadius * 0.42, waistRadius * 0.48, height * 0.42, 16),
      this.stealthGraphiteMat
    );
    connHousing.position.set(-waistRadius * 0.82, height * 0.42, 0);
    connHousing.rotation.z = 0.22;
    g.add(connHousing);

    const statusLed = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.012, 0.016, 12),
      this.statusGreenEmitMat
    );
    statusLed.rotation.z = Math.PI * 0.5;
    statusLed.position.set(waistRadius * 0.96, height * 0.72, 0);
    g.add(statusLed);

    if (this.emitMicroBolts) {
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const bolt = this.makeSocketCapBolt(0.009, 0.014);
        bolt.position.set(
          Math.cos(a) * baseRadius * 0.89,
          height * 0.12,
          Math.sin(a) * baseRadius * 0.89
        );
        g.add(bolt);
      }
    }

    return g;
  }

  /**
   * Sculpted Ergonomic Cast-Aluminum Arm Link (ExtrudeGeometry with circular bearing hubs +
   * Bezier S-taper + multi-segment rounded bevels + recessed side weight-relief pockets!)
   * Pivot 1 at (0, 0, 0); Pivot 2 at (0, length, 0).
   */
  private createErgonomicCastArmLink(
    length: number,
    rProx: number,
    rDist: number,
    depthZ: number,
    curveBowX: number,
    bodyMat: THREE.Material
  ): THREE.Group {
    const g = new THREE.Group();

    const buildLinkShape = (r1: number, r2: number, bow: number): THREE.Shape => {
      const s = new THREE.Shape();
      // Start at right side of proximal circular hub
      s.absarc(0, 0, r1, -Math.PI * 0.85, 0.08, false);
      s.bezierCurveTo(
        r1 * 0.95 + bow,
        length * 0.34,
        r2 * 1.05 + bow * 0.8,
        length * 0.68,
        r2,
        length
      );
      s.absarc(0, length, r2, 0, Math.PI, false);
      s.bezierCurveTo(
        -r2 * 1.05 + bow * 0.6,
        length * 0.68,
        -r1 * 0.95 + bow * 0.4,
        length * 0.34,
        -r1 * Math.cos(0.15 * Math.PI),
        -r1 * Math.sin(0.15 * Math.PI)
      );
      s.closePath();
      return s;
    };

    const bev = Math.min(0.018, depthZ * 0.22);
    const mainShape = buildLinkShape(rProx, rDist, curveBowX);
    const mainGeo = new THREE.ExtrudeGeometry(mainShape, {
      depth: Math.max(0.012, depthZ - bev * 2),
      bevelEnabled: true,
      bevelThickness: bev,
      bevelSize: bev * 0.85,
      bevelSegments: 4,
    });
    mainGeo.translate(0, 0, -(depthZ - bev * 2) * 0.5);
    const mainMesh = new THREE.Mesh(mainGeo, bodyMat);
    g.add(mainMesh);

    // Sculpted recessed graphite weight-relief pocket along the web on both Z faces!
    if (length > 0.38) {
      const pShape = new THREE.Shape();
      const y0 = rProx * 1.18;
      const y1 = length - rDist * 1.18;
      const pw0 = rProx * 0.42;
      const pw1 = rDist * 0.38;
      pShape.moveTo(pw0 + curveBowX * 0.25, y0);
      pShape.bezierCurveTo(
        pw0 + curveBowX * 0.85,
        length * 0.42,
        pw1 + curveBowX * 0.75,
        length * 0.66,
        pw1 + curveBowX * 0.2,
        y1
      );
      pShape.absarc(curveBowX * 0.2, y1, pw1, 0, Math.PI, false);
      pShape.bezierCurveTo(
        -pw1 + curveBowX * 0.55,
        length * 0.66,
        -pw0 + curveBowX * 0.55,
        length * 0.42,
        -pw0 + curveBowX * 0.25,
        y0
      );
      pShape.absarc(curveBowX * 0.25, y0, pw0, Math.PI, Math.PI * 2, false);

      const pGeo = new THREE.ExtrudeGeometry(pShape, {
        depth: depthZ + 0.006,
        bevelEnabled: false,
      });
      pGeo.translate(0, 0, -(depthZ + 0.006) * 0.5);
      const pocketInsert = new THREE.Mesh(pGeo, this.castCharcoalPocketMat);
      g.add(pocketInsert);
    }

    return g;
  }

  /**
   * Contoured Hydropneumatic / Hydraulic Cylinder (LatheGeometry barrel with rounded trunnion cap)
   */
  private createContouredCylinder(
    radius: number,
    barrelLen: number,
    rodBaseLen: number,
    barrelMat: THREE.Material
  ): ContouredCylinderRef {
    const group = new THREE.Group();
    const barrelGroup = new THREE.Group();
    const rodGroup = new THREE.Group();
    group.add(barrelGroup, rodGroup);

    // Smooth revolved contoured barrel (rounded rear cap -> sleek body -> tapered wiper nose)
    const pts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(radius * 0.72, barrelLen * 0.02),
      new THREE.Vector2(radius * 1.06, barrelLen * 0.09),
      new THREE.Vector2(radius, barrelLen * 0.16),
      new THREE.Vector2(radius, barrelLen * 0.86),
      new THREE.Vector2(radius * 1.08, barrelLen * 0.92),
      new THREE.Vector2(radius * 0.76, barrelLen),
      new THREE.Vector2(0.0, barrelLen),
    ];
    const barrelMesh = new THREE.Mesh(new THREE.LatheGeometry(pts, 22), barrelMat);
    barrelGroup.add(barrelMesh);

    const wiperRing = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.8, radius * 0.86, barrelLen * 0.06, 20),
      this.machinedAluminumMat
    );
    wiperRing.position.y = barrelLen * 0.98;
    barrelGroup.add(wiperRing);

    const rearEye = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.45, radius * 0.45, radius * 1.6, 14),
      this.machinedAluminumMat
    );
    rearEye.rotation.x = Math.PI * 0.5;
    barrelGroup.add(rearEye);

    // Chrome piston rod + spherical rod-end eye
    const rodShaft = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.48, radius * 0.48, rodBaseLen, 16),
      this.chromeShaftMat
    );
    rodShaft.position.y = -rodBaseLen * 0.5;
    rodGroup.add(rodShaft);

    const frontEye = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.46, radius * 0.46, radius * 1.5, 14),
      this.machinedAluminumMat
    );
    frontEye.rotation.x = Math.PI * 0.5;
    rodGroup.add(frontEye);

    return { group, barrelGroup, rodGroup, barrelLen, rodBaseLen };
  }

  private updateContouredCylinder(
    cyl: ContouredCylinderRef,
    pRear: THREE.Vector3,
    pFront: THREE.Vector3
  ): void {
    const dir = pFront.clone().sub(pRear);
    const dist = Math.max(0.06, dir.length());
    const unit = dir.clone().normalize();
    const up = new THREE.Vector3(0, 1, 0);

    cyl.barrelGroup.position.copy(pRear);
    cyl.barrelGroup.quaternion.setFromUnitVectors(up, unit);

    cyl.rodGroup.position.copy(pFront);
    cyl.rodGroup.quaternion.setFromUnitVectors(up, unit);

    const neededRod = Math.max(0.08, dist - cyl.barrelLen * 0.72);
    cyl.rodGroup.scale.set(1, neededRod / cyl.rodBaseLen, 1);
  }

  /** Creates a smooth corrugated umbilical / hydraulic dress-pack tube */
  private createDressPackTube(points: THREE.Vector3[], radius = 0.022): THREE.Mesh {
    const curve = new THREE.CatmullRomCurve3(points);
    const geo = new THREE.TubeGeometry(curve, 24, radius, 12, false);
    return new THREE.Mesh(geo, this.corrugatedDressMat);
  }

  /**
   * Builds a complete, cohesive, sculpted 6-Axis Articulated Cast-Aluminum Robot Arm Core
   * (Used by #01 Spot-Welding, #02 Hollow-Wrist MIG, and #03 Inverted Overhead Rail Robot!)
   * Base sits at y = 0 of `mountParent` (invert = false; orient mountParent for ceiling mount).
   */
  private buildSculpted6AxisRobotCore(
    mountParent: THREE.Group,
    bodyMat: THREE.Material,
    opts: {
      scale?: number;
      withCounterbalance?: boolean;
      hollowWrist?: boolean;
    } = {}
  ): Ergonomic6AxisRig {
    const sc = opts.scale ?? 1.0;
    const withCB = opts.withCounterbalance ?? true;

    // 1. Revolved Waist Pedestal (y = 0 .. 0.34*sc)
    const pedestalH = 0.34 * sc;
    const waistBell = this.createRevolvedWaistPedestal(
      0.33 * sc,
      0.205 * sc,
      pedestalH,
      bodyMat
    );
    mountParent.add(waistBell);

    // 2. J1 Slewing Shoulder Turret (organic ExtrudeGeometry twin-cheek casting!)
    const j1Turret = new THREE.Group();
    j1Turret.position.y = pedestalH;
    mountParent.add(j1Turret);

    // Revolved turret base pan transitioning smoothly from waist seal
    const panPts = [
      new THREE.Vector2(0.215 * sc, 0.0),
      new THREE.Vector2(0.235 * sc, 0.06 * sc),
      new THREE.Vector2(0.21 * sc, 0.13 * sc),
      new THREE.Vector2(0.0, 0.13 * sc),
    ];
    const turretPan = new THREE.Mesh(new THREE.LatheGeometry(panPts, 30), bodyMat);
    j1Turret.add(turretPan);

    // Sculpted Cast Shoulder Cheeks (smooth sweeping forward J2 bearing boss + rear CB ear!)
    const cheekShape = new THREE.Shape();
    cheekShape.moveTo(-0.22 * sc, 0.08 * sc);
    cheekShape.bezierCurveTo(
      -0.25 * sc,
      0.18 * sc,
      -0.2 * sc,
      0.28 * sc,
      -0.1 * sc,
      0.3 * sc
    );
    cheekShape.bezierCurveTo(
      0.02 * sc,
      0.34 * sc,
      0.1 * sc,
      0.38 * sc,
      0.14 * sc,
      0.32 * sc
    );
    cheekShape.absarc(0.11 * sc, 0.25 * sc, 0.115 * sc, 0.45, -1.25, true);
    cheekShape.bezierCurveTo(
      0.16 * sc,
      0.11 * sc,
      0.14 * sc,
      0.06 * sc,
      0.08 * sc,
      0.06 * sc
    );
    cheekShape.closePath();

    const cheekGeo = new THREE.ExtrudeGeometry(cheekShape, {
      depth: 0.056 * sc,
      bevelEnabled: true,
      bevelThickness: 0.016 * sc,
      bevelSize: 0.015 * sc,
      bevelSegments: 4,
    });

    for (const zCheek of [-0.145 * sc, 0.089 * sc]) {
      const cheekMesh = new THREE.Mesh(cheekGeo, bodyMat);
      cheekMesh.position.z = zCheek;
      j1Turret.add(cheekMesh);
    }

    // Vertical J1 servo drive motor sculpted smoothly behind shoulder arch
    const j1Servo = this.createSculptedServoMotor(0.062 * sc, 0.2 * sc);
    j1Servo.position.set(-0.08 * sc, 0.12 * sc, 0);
    j1Turret.add(j1Servo);

    // 3. J2 Shoulder Pivot & Ergonomic Curved Cast Lower Arm!
    const j2Pos = new THREE.Vector3(0.11 * sc, 0.25 * sc, 0);
    const j2LowerArm = new THREE.Group();
    j2LowerArm.position.copy(j2Pos);
    j1Turret.add(j2LowerArm);

    // Harmonic RV-reducer domes + J2 side servo motor on shoulder axis
    const leftShDome = this.createHarmonicReducerDome(0.112 * sc, 0.042 * sc);
    leftShDome.rotation.x = -Math.PI * 0.5;
    leftShDome.position.set(0.11 * sc, 0.25 * sc, -0.162 * sc);
    j1Turret.add(leftShDome);

    const j2Servo = this.createSculptedServoMotor(0.072 * sc, 0.19 * sc);
    j2Servo.rotation.x = Math.PI * 0.5;
    j2Servo.position.set(0.11 * sc, 0.25 * sc, 0.162 * sc);
    j1Turret.add(j2Servo);

    // Ergonomic S-Curved Cast Lower Arm Link spanning between twin shoulder cheeks!
    const lowerArmLen = 0.88 * sc;
    const castLowerArm = this.createErgonomicCastArmLink(
      lowerArmLen,
      0.112 * sc,
      0.092 * sc,
      0.135 * sc,
      -0.065 * sc, // Signature forward-swept ergonomic S-curve!
      bodyMat
    );
    j2LowerArm.add(castLowerArm);

    // Optional Inline Hydropneumatic Counterbalance Cylinder (heavy payload models)
    const cbRearAnchor = new THREE.Vector3(-0.17 * sc, 0.19 * sc, 0);
    const cbArmLocalLug = new THREE.Vector3(-0.085 * sc, 0.22 * sc, 0);
    let counterbalance: ContouredCylinderRef | undefined;
    if (withCB) {
      counterbalance = this.createContouredCylinder(
        0.056 * sc,
        0.26 * sc,
        0.24 * sc,
        this.stealthGraphiteMat
      );
      j1Turret.add(counterbalance.group);
    }

    // 4. J3 Sculpted Cast Elbow Housing + Rear Servo Cluster + Tapered Monocoque Forearm!
    const j3ElbowGroup = new THREE.Group();
    j3ElbowGroup.position.set(0, lowerArmLen, 0);
    j2LowerArm.add(j3ElbowGroup);

    for (const sgn of [-1, 1]) {
      const elbDome = this.createHarmonicReducerDome(0.092 * sc, 0.036 * sc);
      elbDome.rotation.x = sgn > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      elbDome.position.z = sgn * 0.082 * sc;
      j3ElbowGroup.add(elbDome);
    }

    // Sculpted Cast Elbow Upper Saddle (ExtrudeGeometry smooth hump transitioning into forearm!)
    const elbShape = new THREE.Shape();
    elbShape.moveTo(-0.22 * sc, -0.02 * sc);
    elbShape.bezierCurveTo(
      -0.25 * sc,
      0.14 * sc,
      -0.14 * sc,
      0.22 * sc,
      0.16 * sc,
      0.2 * sc
    );
    elbShape.absarc(0.16 * sc, 0.115 * sc, 0.085 * sc, Math.PI * 0.5, -Math.PI * 0.5, true);
    elbShape.bezierCurveTo(
      0.06 * sc,
      0.02 * sc,
      0.06 * sc,
      -0.08 * sc,
      0.0 * sc,
      -0.085 * sc
    );
    elbShape.absarc(0, 0, 0.088 * sc, -Math.PI * 0.5, Math.PI * 0.85, true);
    elbShape.closePath();

    const elbGeo = new THREE.ExtrudeGeometry(elbShape, {
      depth: 0.125 * sc,
      bevelEnabled: true,
      bevelThickness: 0.018 * sc,
      bevelSize: 0.016 * sc,
      bevelSegments: 4,
    });
    elbGeo.translate(0, 0, -0.0625 * sc);
    const elbCasting = new THREE.Mesh(elbGeo, bodyMat);
    j3ElbowGroup.add(elbCasting);

    // Compact Twin Rear Wrist-Drive Servo Motors nestled cleanly behind elbow casting
    for (const zMot of [-0.042 * sc, 0.042 * sc]) {
      const rearMot = this.createSculptedServoMotor(0.044 * sc, 0.15 * sc);
      rearMot.rotation.z = Math.PI * 0.5;
      rearMot.position.set(-0.18 * sc, 0.115 * sc, zMot);
      j3ElbowGroup.add(rearMot);
    }

    // 5. J4 Tapered Monocoque Cast-Aluminum Forearm Roll Tube (LatheGeometry along +X!)
    const j4ForearmRoll = new THREE.Group();
    j4ForearmRoll.position.set(0.16 * sc, 0.115 * sc, 0);
    j3ElbowGroup.add(j4ForearmRoll);

    const forearmLen = 0.64 * sc;
    const wristR = (opts.hollowWrist ? 0.062 : 0.054) * sc;
    const faPts = [
      new THREE.Vector2(0.084 * sc, 0.0),
      new THREE.Vector2(0.086 * sc, forearmLen * 0.08),
      new THREE.Vector2(0.076 * sc, forearmLen * 0.35),
      new THREE.Vector2(wristR * 1.08, forearmLen * 0.84),
      new THREE.Vector2(wristR, forearmLen),
      new THREE.Vector2(0.0, forearmLen),
    ];
    const forearmGeo = new THREE.LatheGeometry(faPts, 26);
    forearmGeo.rotateZ(-Math.PI * 0.5); // Orient along +X!
    const forearmMesh = new THREE.Mesh(forearmGeo, bodyMat);
    j4ForearmRoll.add(forearmMesh);

    // Sleek graphite rotary seal ring at J4 roll joint
    const j4Seal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.087 * sc, 0.087 * sc, 0.022 * sc, 26),
      this.stealthGraphiteMat
    );
    j4Seal.rotation.z = Math.PI * 0.5;
    j4Seal.position.x = 0.012 * sc;
    j4ForearmRoll.add(j4Seal);

    // LeanID Integrated Corrugated Dress-Pack smoothly clamped over elbow into hollow forearm!
    const leanDress = this.createDressPackTube(
      [
        new THREE.Vector3(-0.08 * sc, 0.06 * sc, 0.085 * sc),
        new THREE.Vector3(0.06 * sc, 0.24 * sc, 0.055 * sc),
        new THREE.Vector3(0.28 * sc, 0.21 * sc, 0.0),
        new THREE.Vector3(0.48 * sc, 0.145 * sc, 0.0),
      ],
      0.021 * sc
    );
    j3ElbowGroup.add(leanDress);

    // Moulded rubber strain-relief clamp collar holding LeanID dress-pack
    const dressClamp = new THREE.Mesh(
      new THREE.TorusGeometry(0.072 * sc, 0.011 * sc, 8, 20),
      this.stealthGraphiteMat
    );
    dressClamp.rotation.y = Math.PI * 0.5;
    dressClamp.position.set(0.32 * sc, 0.125 * sc, 0);
    j3ElbowGroup.add(dressClamp);

    // Sculpted Wrist Fork Cheeks (ExtrudeGeometry smooth rounded arms cradling J5!)
    const wfShape = new THREE.Shape();
    wfShape.moveTo(-0.02 * sc, -wristR * 0.92);
    wfShape.lineTo(0.11 * sc, -wristR * 0.78);
    wfShape.absarc(0.11 * sc, 0, wristR * 0.78, -Math.PI * 0.5, Math.PI * 0.5, false);
    wfShape.lineTo(-0.02 * sc, wristR * 0.92);
    wfShape.closePath();

    const wfGeo = new THREE.ExtrudeGeometry(wfShape, {
      depth: 0.022 * sc,
      bevelEnabled: true,
      bevelThickness: 0.006 * sc,
      bevelSize: 0.006 * sc,
      bevelSegments: 3,
    });

    for (const zFork of [-wristR * 0.95, wristR * 0.55]) {
      const forkEar = new THREE.Mesh(wfGeo, bodyMat);
      forkEar.position.set(forearmLen - 0.01 * sc, 0, zFork);
      j4ForearmRoll.add(forkEar);
    }

    // 6. J5 Biaxial Wrist Pitch Sphere/Barrel + J6 ISO-9409 Tool Flange!
    const j5WristPitch = new THREE.Group();
    j5WristPitch.position.set(forearmLen + 0.11 * sc, 0, 0);
    j4ForearmRoll.add(j5WristPitch);

    const wristCore = new THREE.Mesh(
      new THREE.SphereGeometry(wristR * 0.82, 22, 18),
      this.stealthGraphiteMat
    );
    j5WristPitch.add(wristCore);

    for (const sgn of [-1, 1]) {
      const cap = new THREE.Mesh(
        new THREE.CylinderGeometry(wristR * 0.52, wristR * 0.52, 0.018 * sc, 18),
        this.machinedAluminumMat
      );
      cap.rotation.x = Math.PI * 0.5;
      cap.position.z = sgn * wristR * 0.96;
      j5WristPitch.add(cap);
    }

    // Tapered J5->J6 wrist nose cone
    const nosePts = [
      new THREE.Vector2(wristR * 0.76, 0.0),
      new THREE.Vector2(wristR * 0.68, 0.065 * sc),
      new THREE.Vector2(wristR * 0.78, 0.085 * sc),
      new THREE.Vector2(0.0, 0.085 * sc),
    ];
    const wristNoseGeo = new THREE.LatheGeometry(nosePts, 22);
    wristNoseGeo.rotateZ(-Math.PI * 0.5);
    const wristNose = new THREE.Mesh(wristNoseGeo, this.stealthGraphiteMat);
    j5WristPitch.add(wristNose);

    const j6ToolFlange = new THREE.Group();
    j6ToolFlange.position.set(0.092 * sc, 0, 0);
    j5WristPitch.add(j6ToolFlange);

    const isoDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(wristR * 0.78, wristR * 0.78, 0.018 * sc, 24),
      this.machinedAluminumMat
    );
    isoDisc.rotation.z = Math.PI * 0.5;
    j6ToolFlange.add(isoDisc);

    return {
      j1Turret,
      j2LowerArm,
      j3ElbowGroup,
      j4ForearmRoll,
      j5WristPitch,
      j6ToolFlange,
      counterbalance,
      cbRearAnchor,
      cbArmLocalLug,
      lowerArmLen,
    };
  }

  private syncCounterbalance(rig: Ergonomic6AxisRig): void {
    if (!rig.counterbalance) return;
    const armWorldInTurret = rig.cbArmLocalLug
      .clone()
      .applyAxisAngle(new THREE.Vector3(0, 0, 1), rig.j2LowerArm.rotation.z)
      .add(rig.j2LowerArm.position);
    this.updateContouredCylinder(rig.counterbalance, rig.cbRearAnchor, armWorldInTurret);
  }

  // ===========================================================================
  // #01 — SCULPTED 6-AXIS CAST-ALUMINUM SERVO SPOT-WELDING ROBOT (KR-240)
  // ===========================================================================
  private buildSpotWelding6AxisRobot(root: THREE.Group): (deploy: number, t: number) => void {
    const floorY = -1.25;
    const baseMount = new THREE.Group();
    baseMount.position.set(-0.22, floorY, 0);
    root.add(baseMount);

    // Chamfered octagonal machined steel floor anchor plinth
    const plinthShape = new THREE.Shape();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const px = Math.cos(a) * 0.42;
      const py = Math.sin(a) * 0.42;
      if (i === 0) plinthShape.moveTo(px, py);
      else plinthShape.lineTo(px, py);
    }
    plinthShape.closePath();
    const plinthGeo = new THREE.ExtrudeGeometry(plinthShape, {
      depth: 0.055,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.014,
      bevelSegments: 3,
    });
    plinthGeo.rotateX(-Math.PI * 0.5);
    plinthGeo.translate(0, 0.012, 0);
    baseMount.add(new THREE.Mesh(plinthGeo, this.stealthGraphiteMat));

    const robotMount = new THREE.Group();
    robotMount.position.y = 0.067;
    baseMount.add(robotMount);

    const rig = this.buildSculpted6AxisRobotCore(robotMount, this.kukaOrangeCastMat, {
      scale: 1.04,
      withCounterbalance: true,
      hollowWrist: false,
    });

    // Lower waist-to-elbow flexible corrugated umbilical loop
    const waistDress = this.createDressPackTube(
      [
        new THREE.Vector3(-0.22, 0.14, 0.14),
        new THREE.Vector3(-0.28, 0.52, 0.19),
        new THREE.Vector3(-0.1, 0.88, 0.15),
      ],
      0.023
    );
    rig.j1Turret.add(waistDress);

    // =========================================================================
    // SCULPTED MONOCOQUE CAST-ALUMINUM SERVO C-FRAME SPOT-WELDING GUN!
    // =========================================================================
    const gunRoot = new THREE.Group();
    rig.j6ToolFlange.add(gunRoot);

    // Compact rounded medium-frequency inverter weld transformer smoothly mounted behind yoke
    const mfTransformer = this.createSculptedServoMotor(0.068, 0.16);
    mfTransformer.rotation.z = -Math.PI * 0.5;
    mfTransformer.position.set(0.02, 0.065, 0);
    gunRoot.add(mfTransformer);

    // Sweeping Monocoque Cast-Aluminum C-Frame Yoke (ExtrudeGeometry with deep fillets!)
    const cShape = new THREE.Shape();
    cShape.moveTo(0.02, -0.04);
    cShape.lineTo(0.14, 0.15);
    cShape.bezierCurveTo(0.2, 0.21, 0.34, 0.21, 0.39, 0.14);
    cShape.lineTo(0.39, 0.07);
    cShape.lineTo(0.31, 0.07);
    cShape.bezierCurveTo(0.28, 0.12, 0.2, 0.12, 0.16, 0.06);
    cShape.bezierCurveTo(0.12, -0.02, 0.12, -0.14, 0.22, -0.18);
    cShape.bezierCurveTo(0.28, -0.2, 0.35, -0.18, 0.38, -0.11);
    cShape.lineTo(0.43, -0.11);
    cShape.bezierCurveTo(0.42, -0.25, 0.28, -0.29, 0.14, -0.24);
    cShape.bezierCurveTo(0.03, -0.2, 0.0, -0.11, 0.02, -0.04);
    cShape.closePath();

    const cFrameGeo = new THREE.ExtrudeGeometry(cShape, {
      depth: 0.048,
      bevelEnabled: true,
      bevelThickness: 0.01,
      bevelSize: 0.009,
      bevelSegments: 4,
    });
    cFrameGeo.translate(0, 0, -0.024);
    const cFrameMesh = new THREE.Mesh(cFrameGeo, this.machinedAluminumMat);
    gunRoot.add(cFrameMesh);

    // Revolved Roller-Screw Linear Servo Actuator mounted vertically atop upper C-arm!
    const gunServoAct = this.createSculptedServoMotor(0.042, 0.17);
    gunServoAct.position.set(0.35, 0.11, 0);
    gunRoot.add(gunServoAct);

    // Moving Upper CuCrZr Copper Electrode Ram + Conical Weld Cap!
    const upperElectrodeGroup = new THREE.Group();
    upperElectrodeGroup.position.set(0.35, 0.07, 0);
    gunRoot.add(upperElectrodeGroup);

    const servoPlunger = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.016, 0.085, 16),
      this.chromeShaftMat
    );
    servoPlunger.position.y = -0.035;
    upperElectrodeGroup.add(servoPlunger);

    const upperCopperHolder = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.011, 0.065, 16),
      this.copperElectrodeMat
    );
    upperCopperHolder.position.y = -0.095;
    upperElectrodeGroup.add(upperCopperHolder);

    // Stationary Curved Lower Copper Electrode Shank + Conical Weld Cap!
    const lowerShankCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.4, -0.13, 0),
      new THREE.Vector3(0.37, -0.095, 0),
      new THREE.Vector3(0.35, -0.055, 0),
    ]);
    const lowerCopperShank = new THREE.Mesh(
      new THREE.TubeGeometry(lowerShankCurve, 14, 0.013, 14, false),
      this.copperElectrodeMat
    );
    gunRoot.add(lowerCopperShank);

    const lowerWeldCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.008, 0.013, 0.024, 14),
      this.copperElectrodeMat
    );
    lowerWeldCap.position.set(0.35, -0.044, 0);
    gunRoot.add(lowerWeldCap);

    // Pulsing Spot-Weld Plasma Halo between copper electrode tips!
    const weldSpotCore = new THREE.Mesh(
      new THREE.SphereGeometry(0.02, 16, 12),
      this.weldArcPlasmaEmitMat
    );
    weldSpotCore.position.set(0.35, -0.028, 0);
    gunRoot.add(weldSpotCore);

    const weldSparkHalo = new THREE.Mesh(
      new THREE.TorusGeometry(0.032, 0.005, 8, 20),
      this.weldSparkAmberEmitMat
    );
    weldSparkHalo.rotation.x = Math.PI * 0.5;
    weldSparkHalo.position.set(0.35, -0.028, 0);
    gunRoot.add(weldSparkHalo);

    return (deploy: number, t: number) => {
      rig.j1Turret.rotation.y = Math.sin(t * 0.52) * 0.34;
      const j2Ang = THREE.MathUtils.lerp(0.14, -0.32, deploy);
      const j3Ang = THREE.MathUtils.lerp(-0.18, 0.28, deploy);
      rig.j2LowerArm.rotation.z = j2Ang;
      rig.j3ElbowGroup.rotation.z = j3Ang;
      rig.j4ForearmRoll.rotation.x = Math.sin(t * 0.9) * 0.25;
      rig.j5WristPitch.rotation.z = -(j2Ang + j3Ang) - 0.12;
      rig.j6ToolFlange.rotation.x = Math.sin(t * 0.7) * 0.18;

      this.syncCounterbalance(rig);

      // Servo spot-gun pinch stroke + pulsing weld plasma when electrodes meet!
      const pinch = Math.pow(Math.sin(t * 2.4) * 0.5 + 0.5, 1.6);
      upperElectrodeGroup.position.y = THREE.MathUtils.lerp(0.11, 0.092, pinch);
      const arcGlow = pinch > 0.72 ? (pinch - 0.72) / 0.28 : 0.08;
      weldSpotCore.scale.setScalar(0.35 + arcGlow * 0.95);
      weldSparkHalo.scale.setScalar(0.4 + arcGlow * 1.15);
    };
  }

  // ===========================================================================
  // #02 — ERGONOMIC HOLLOW-WRIST MIG ARC-WELDING CELL & SKYHOOK POSITIONER
  // ===========================================================================
  private buildMigArcWeldingCellRobot(root: THREE.Group): (deploy: number, t: number) => void {
    const floorY = -1.15;

    // 1. Chamfered Rounded-Corner Steel Cell Base Platform (ExtrudeGeometry — NO sharp box slab!)
    const skidW = 2.08;
    const skidD = 1.16;
    const rCorner = 0.14;
    const skidShape = new THREE.Shape();
    skidShape.moveTo(-skidW * 0.5 + rCorner, -skidD * 0.5);
    skidShape.lineTo(skidW * 0.5 - rCorner, -skidD * 0.5);
    skidShape.absarc(skidW * 0.5 - rCorner, -skidD * 0.5 + rCorner, rCorner, -Math.PI * 0.5, 0, false);
    skidShape.lineTo(skidW * 0.5, skidD * 0.5 - rCorner);
    skidShape.absarc(skidW * 0.5 - rCorner, skidD * 0.5 - rCorner, rCorner, 0, Math.PI * 0.5, false);
    skidShape.lineTo(-skidW * 0.5 + rCorner, skidD * 0.5);
    skidShape.absarc(-skidW * 0.5 + rCorner, skidD * 0.5 - rCorner, rCorner, Math.PI * 0.5, Math.PI, false);
    skidShape.lineTo(-skidW * 0.5, -skidD * 0.5 + rCorner);
    skidShape.absarc(-skidW * 0.5 + rCorner, -skidD * 0.5 + rCorner, rCorner, Math.PI, Math.PI * 1.5, false);

    const skidGeo = new THREE.ExtrudeGeometry(skidShape, {
      depth: 0.068,
      bevelEnabled: true,
      bevelThickness: 0.014,
      bevelSize: 0.014,
      bevelSegments: 3,
    });
    skidGeo.rotateX(-Math.PI * 0.5);
    skidGeo.translate(0, floorY + 0.014, 0);
    root.add(new THREE.Mesh(skidGeo, this.stealthGraphiteMat));

    // Safety hazard trim along front & back edges of rounded cell platform
    for (const sz of [-1, 1]) {
      const strip = new THREE.Mesh(
        new THREE.BoxGeometry(1.68, 0.036, 0.012),
        this.hazardStripeMat
      );
      strip.position.set(0, floorY + 0.048, sz * (skidD * 0.5 + 0.008));
      root.add(strip);
    }

    // 2. Sculpted Hollow-Wrist 6-Axis Arc Welding Robot (-X station, ABB Graphite-White!)
    const robotBase = new THREE.Group();
    robotBase.position.set(-0.56, floorY + 0.096, 0);
    root.add(robotBase);

    const rig = this.buildSculpted6AxisRobotCore(robotBase, this.abbGraphiteWhiteMat, {
      scale: 0.88,
      withCounterbalance: false,
      hollowWrist: true,
    });

    // Enclosed Rear 4-Roll MIG Wire Feeder + Tinted Spool Dome on Elbow!
    const spoolUnit = new THREE.Group();
    spoolUnit.position.set(-0.19, 0.22, 0);
    rig.j3ElbowGroup.add(spoolUnit);

    const feederCradle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.068, 0.11, 20),
      this.kukaOrangeCastMat
    );
    spoolUnit.add(feederCradle);

    const copperReel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.095, 0.095, 0.068, 24),
      this.copperSpoolMat
    );
    copperReel.rotation.x = Math.PI * 0.5;
    copperReel.position.y = 0.11;
    spoolUnit.add(copperReel);

    // Sleek protective smoked polycarbonate clam-shell cover over wire spool
    const polyDome = new THREE.Mesh(
      new THREE.CylinderGeometry(0.108, 0.108, 0.082, 24, 1, false, 0, Math.PI * 1.35),
      this.tintedPolyCoverMat
    );
    polyDome.rotation.x = Math.PI * 0.5;
    polyDome.rotation.z = -0.35;
    polyDome.position.y = 0.11;
    spoolUnit.add(polyDome);

    // Hollow-Wrist Curved Chrome Swan-Neck MIG Torch + Tapered Copper Gas Nozzle!
    const torchRoot = new THREE.Group();
    rig.j6ToolFlange.add(torchRoot);

    const collisionMount = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.036, 0.065, 18),
      this.stealthGraphiteMat
    );
    collisionMount.rotation.z = -Math.PI * 0.5;
    collisionMount.position.x = 0.032;
    torchRoot.add(collisionMount);

    const neckCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.062, 0, 0),
      new THREE.Vector3(0.145, 0.012, 0),
      new THREE.Vector3(0.205, -0.038, 0),
      new THREE.Vector3(0.235, -0.095, 0),
    ]);
    const swanNeck = new THREE.Mesh(
      new THREE.TubeGeometry(neckCurve, 18, 0.011, 14, false),
      this.chromeShaftMat
    );
    torchRoot.add(swanNeck);

    const gasNozzle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.01, 0.016, 0.058, 16),
      this.copperElectrodeMat
    );
    gasNozzle.position.set(0.248, -0.122, 0);
    gasNozzle.rotation.z = 0.46;
    torchRoot.add(gasNozzle);

    const arcTipPlasma = new THREE.Mesh(
      new THREE.SphereGeometry(0.018, 16, 12),
      this.weldArcPlasmaEmitMat
    );
    arcTipPlasma.position.set(0.262, -0.152, 0);
    torchRoot.add(arcTipPlasma);

    // Cylindrical Nozzle Reamer / Anti-Spatter Cleaning Station beside robot
    const reamerPedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.042, 0.056, 0.48, 18),
      this.stealthGraphiteMat
    );
    reamerPedestal.position.set(-0.12, floorY + 0.33, 0.36);
    root.add(reamerPedestal);

    const reamerCup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.058, 0.044, 0.11, 18),
      this.kukaOrangeCastMat
    );
    reamerCup.position.set(-0.12, floorY + 0.61, 0.36);
    root.add(reamerCup);

    // 3. SCULPTED CAST-TRUNNION 2-AXIS SKYHOOK ROTARY POSITIONER (+X station!)
    const posBase = new THREE.Group();
    posBase.position.set(0.54, floorY + 0.096, 0);
    root.add(posBase);

    const posColumn = this.createRevolvedWaistPedestal(
      0.24,
      0.15,
      0.46,
      this.abbGraphiteWhiteMat
    );
    posBase.add(posColumn);

    const trunnionHead = this.createHarmonicReducerDome(0.145, 0.055, this.stealthGraphiteMat);
    trunnionHead.rotation.z = Math.PI * 0.5;
    trunnionHead.position.set(-0.12, 0.44, 0);
    posBase.add(trunnionHead);

    // Sculpted Curved Cast L-Arm ('Skyhook') tilting around X axis!
    const tiltAxisGroup = new THREE.Group();
    tiltAxisGroup.position.set(-0.12, 0.44, 0);
    posBase.add(tiltAxisGroup);

    const lShape = new THREE.Shape();
    lShape.absarc(0, 0, 0.11, Math.PI * 0.35, Math.PI * 1.4, false);
    lShape.bezierCurveTo(-0.08, -0.24, -0.22, -0.34, -0.38, -0.32);
    lShape.absarc(-0.38, -0.22, 0.1, -Math.PI * 0.5, Math.PI * 0.5, false);
    lShape.bezierCurveTo(-0.24, -0.12, -0.12, -0.06, -0.06, 0.08);
    lShape.closePath();

    const lArmGeo = new THREE.ExtrudeGeometry(lShape, {
      depth: 0.09,
      bevelEnabled: true,
      bevelThickness: 0.014,
      bevelSize: 0.014,
      bevelSegments: 4,
    });
    lArmGeo.rotateY(Math.PI * 0.5);
    const skyhookArm = new THREE.Mesh(lArmGeo, this.kukaOrangeCastMat);
    skyhookArm.position.set(-0.045, 0, 0);
    tiltAxisGroup.add(skyhookArm);

    // Rotary Chuck Platter + Aerospace Impeller Casing with Glowing Circumferential Weld Seam!
    const platterSpinGroup = new THREE.Group();
    platterSpinGroup.position.set(-0.05, -0.14, -0.38);
    platterSpinGroup.rotation.x = Math.PI * 0.5;
    tiltAxisGroup.add(platterSpinGroup);

    // Note: positioner L-arm sweeps in YZ when rotated Y=PI/2: (-0.38 in shape X -> +0.38 in Z or -0.38 in Z)
    // Let's place rotary chuck cleanly centered at skyhook distal hub (x = -0.0, y = -0.22, z = 0.38)!
    platterSpinGroup.position.set(0.0, -0.13, 0.38);
    platterSpinGroup.rotation.set(0, 0, 0);

    const chuckTable = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.21, 0.048, 28),
      this.machinedAluminumMat
    );
    platterSpinGroup.add(chuckTable);

    // Sculpted Revolved Aerospace Impeller Volute Casing + Glowing Circumferential Weld Bead!
    const impellerPts = [
      new THREE.Vector2(0.18, 0.024),
      new THREE.Vector2(0.175, 0.095),
      new THREE.Vector2(0.13, 0.135),
      new THREE.Vector2(0.115, 0.21),
      new THREE.Vector2(0.065, 0.21),
      new THREE.Vector2(0.065, 0.024),
    ];
    const impellerMesh = new THREE.Mesh(
      new THREE.LatheGeometry(impellerPts, 28),
      this.stealthGraphiteMat
    );
    platterSpinGroup.add(impellerMesh);

    const glowingWeldSeam = new THREE.Mesh(
      new THREE.TorusGeometry(0.132, 0.008, 10, 32),
      this.weldSparkAmberEmitMat
    );
    glowingWeldSeam.rotation.x = Math.PI * 0.5;
    glowingWeldSeam.position.y = 0.135;
    platterSpinGroup.add(glowingWeldSeam);

    return (deploy: number, t: number) => {
      const tilt = THREE.MathUtils.lerp(-0.28, 0.24, deploy);
      tiltAxisGroup.rotation.x = tilt;
      platterSpinGroup.rotation.y = t * 0.85;
      copperReel.rotation.z = t * 1.4;

      rig.j1Turret.rotation.y = -0.34 + Math.sin(t * 0.6) * 0.12;
      const j2 = THREE.MathUtils.lerp(-0.18, -0.44, deploy);
      const j3 = THREE.MathUtils.lerp(0.16, 0.42, deploy);
      rig.j2LowerArm.rotation.z = j2;
      rig.j3ElbowGroup.rotation.z = j3;
      rig.j5WristPitch.rotation.z = -(j2 + j3) - 0.36;
      rig.j6ToolFlange.rotation.x = Math.sin(t * 1.6) * 0.2;

      arcTipPlasma.scale.setScalar(0.82 + Math.sin(t * 18.0) * 0.22);
    };
  }

  // ===========================================================================
  // #03 — OVERHEAD 7-AXIS LINEAR-TRACK INVERTED ERGONOMIC ROBOT (M-900iB/7X)
  // ===========================================================================
  private buildOverheadRailRobotArm(root: THREE.Group): (deploy: number, t: number) => void {
    const railY = 1.04;
    const railLen = 2.74;

    // 1. Sculpted Extruded 7th-Axis Overhead Monorail Track Girder (ExtrudeGeometry cross-section!)
    const girderProfile = new THREE.Shape();
    girderProfile.moveTo(-0.22, -0.11);
    girderProfile.lineTo(0.22, -0.11);
    girderProfile.lineTo(0.24, -0.06);
    girderProfile.lineTo(0.18, 0.08);
    girderProfile.lineTo(0.23, 0.12);
    girderProfile.lineTo(-0.23, 0.12);
    girderProfile.lineTo(-0.18, 0.08);
    girderProfile.lineTo(-0.24, -0.06);
    girderProfile.closePath();

    const girderGeo = new THREE.ExtrudeGeometry(girderProfile, {
      depth: railLen,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.01,
      bevelSegments: 2,
    });
    girderGeo.rotateY(Math.PI * 0.5);
    girderGeo.translate(-railLen * 0.5, railY, 0);
    root.add(new THREE.Mesh(girderGeo, this.stealthGraphiteMat));

    // Twin precision ground chrome linear guideways + central helical rack strip
    for (const zGuide of [-0.185, 0.185]) {
      const guideRail = new THREE.Mesh(
        new THREE.BoxGeometry(railLen - 0.06, 0.022, 0.026),
        this.chromeShaftMat
      );
      guideRail.position.set(0, railY - 0.118, zGuide);
      root.add(guideRail);
    }

    // 3 Sculpted Cast Ceiling Hanger Arches along the overhead track
    const archProfile = new THREE.Shape();
    archProfile.moveTo(-0.32, 0.1);
    archProfile.lineTo(0.32, 0.1);
    archProfile.lineTo(0.36, 0.28);
    archProfile.lineTo(-0.36, 0.28);
    archProfile.closePath();
    const archGeo = new THREE.ExtrudeGeometry(archProfile, {
      depth: 0.09,
      bevelEnabled: true,
      bevelThickness: 0.01,
      bevelSize: 0.01,
      bevelSegments: 3,
    });
    archGeo.rotateY(Math.PI * 0.5);

    for (const xHanger of [-1.05, 0.0, 1.05]) {
      const hanger = new THREE.Mesh(archGeo, this.machinedAluminumMat);
      hanger.position.set(xHanger - 0.045, railY, 0);
      root.add(hanger);
    }

    // 2. Aerodynamic Cast Linear-Servo Carriage Saddle + Inverted Ergonomic 6-Axis Robot!
    const carriageGroup = new THREE.Group();
    carriageGroup.position.set(0, railY - 0.12, 0);
    root.add(carriageGroup);

    const saddleShape = new THREE.Shape();
    saddleShape.moveTo(-0.34, 0.02);
    saddleShape.lineTo(0.34, 0.02);
    saddleShape.bezierCurveTo(0.38, -0.08, 0.28, -0.16, 0.18, -0.16);
    saddleShape.lineTo(-0.18, -0.16);
    saddleShape.bezierCurveTo(-0.28, -0.16, -0.38, -0.08, -0.34, 0.02);
    saddleShape.closePath();

    const saddleGeo = new THREE.ExtrudeGeometry(saddleShape, {
      depth: 0.44,
      bevelEnabled: true,
      bevelThickness: 0.016,
      bevelSize: 0.015,
      bevelSegments: 4,
    });
    saddleGeo.translate(0, 0, -0.22);
    carriageGroup.add(new THREE.Mesh(saddleGeo, this.fanucYellowCastMat));

    // Rack-and-pinion servo drive motor smoothly tucked on side of carriage
    const carriageServo = this.createSculptedServoMotor(0.058, 0.17);
    carriageServo.rotation.x = Math.PI * 0.5;
    carriageServo.position.set(0.22, -0.05, 0.24);
    carriageGroup.add(carriageServo);

    // Inverted Mount Group (flipped upside-down cleanly under aerodynamic saddle!)
    const invertedMount = new THREE.Group();
    invertedMount.position.set(0, -0.15, 0);
    invertedMount.rotation.x = Math.PI;
    carriageGroup.add(invertedMount);

    const rig = this.buildSculpted6AxisRobotCore(invertedMount, this.fanucYellowCastMat, {
      scale: 0.9,
      withCounterbalance: true,
      hollowWrist: false,
    });

    // Sculpted Contoured Dual-Laser Seam-Tracking & Hybrid Weld End-Effector!
    const laserHead = new THREE.Group();
    rig.j6ToolFlange.add(laserHead);

    const headShape = new THREE.Shape();
    headShape.moveTo(0.0, -0.055);
    headShape.lineTo(0.18, -0.075);
    headShape.bezierCurveTo(0.25, -0.075, 0.27, 0.075, 0.18, 0.075);
    headShape.lineTo(0.0, 0.055);
    headShape.closePath();
    const headGeo = new THREE.ExtrudeGeometry(headShape, {
      depth: 0.072,
      bevelEnabled: true,
      bevelThickness: 0.01,
      bevelSize: 0.01,
      bevelSegments: 3,
    });
    headGeo.translate(0.01, 0, -0.036);
    laserHead.add(new THREE.Mesh(headGeo, this.stealthGraphiteMat));

    const focusCone = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.034, 0.095, 20),
      this.brassNozzleMat
    );
    focusCone.rotation.z = -Math.PI * 0.5;
    focusCone.position.set(0.285, 0, 0);
    laserHead.add(focusCone);

    // Dual triangulation laser scan fans + hybrid focal plasma spot!
    const scanFanGeo = new THREE.ConeGeometry(0.095, 0.22, 3, 1, true);
    const scanFan = new THREE.Mesh(scanFanGeo, this.laserScanRedEmitMat);
    scanFan.rotation.z = Math.PI * 0.5;
    scanFan.position.set(0.42, 0, 0);
    laserHead.add(scanFan);

    const focalPlasma = new THREE.Mesh(
      new THREE.SphereGeometry(0.02, 16, 12),
      this.weldArcPlasmaEmitMat
    );
    focalPlasma.position.set(0.35, 0, 0);
    laserHead.add(focalPlasma);

    return (deploy: number, t: number) => {
      const slideX = THREE.MathUtils.lerp(-0.72, 0.72, deploy) + Math.sin(t * 0.45) * 0.18;
      carriageGroup.position.x = slideX;

      rig.j1Turret.rotation.y = Math.sin(t * 0.55) * 0.35;
      const j2 = THREE.MathUtils.lerp(-0.12, -0.46, deploy);
      const j3 = THREE.MathUtils.lerp(0.22, 0.58, deploy);
      rig.j2LowerArm.rotation.z = j2;
      rig.j3ElbowGroup.rotation.z = j3;
      rig.j4ForearmRoll.rotation.x = Math.sin(t * 0.8) * 0.22;
      rig.j5WristPitch.rotation.z = -(j2 + j3) + 0.45;

      this.syncCounterbalance(rig);
      focalPlasma.scale.setScalar(0.8 + Math.sin(t * 16.0) * 0.24);
    };
  }

  // ===========================================================================
  // #04 — PRECISION EXTRUDED XYZ PORTAL GANTRY & BELLOWS-Z ROBOT (ZP-4 XYZ)
  // ===========================================================================
  private buildOverheadCartesianGantryRobot(root: THREE.Group): (deploy: number, t: number) => void {
    const portalY = 0.98;
    const xSpan = 2.48;
    const zSpan = 1.48;

    // Chamfered Extruded Aluminum Portal Beam Helper (along Z, then rotated as needed)
    const buildChamferedPortalBeam = (
      w: number,
      h: number,
      len: number,
      mat: THREE.Material
    ): THREE.Mesh => {
      const ch = Math.min(w, h) * 0.22;
      const s = new THREE.Shape();
      s.moveTo(-w * 0.5 + ch, -h * 0.5);
      s.lineTo(w * 0.5 - ch, -h * 0.5);
      s.lineTo(w * 0.5, -h * 0.5 + ch);
      s.lineTo(w * 0.5, h * 0.5 - ch);
      s.lineTo(w * 0.5 - ch, h * 0.5);
      s.lineTo(-w * 0.5 + ch, h * 0.5);
      s.lineTo(-w * 0.5, h * 0.5 - ch);
      s.lineTo(-w * 0.5, -h * 0.5 + ch);
      s.closePath();
      const geo = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false });
      geo.translate(0, 0, -len * 0.5);
      return new THREE.Mesh(geo, mat);
    };

    // 1. Twin Parallel X-Axis Runway Girders + End Tie-Headers + Sculpted Cast Corner Saddles
    for (const zSide of [-1, 1]) {
      const xBeam = buildChamferedPortalBeam(0.13, 0.16, xSpan, this.machinedAluminumMat);
      xBeam.rotation.y = Math.PI * 0.5;
      xBeam.position.set(0, portalY, zSide * (zSpan * 0.5));
      root.add(xBeam);

      const linRail = new THREE.Mesh(
        new THREE.BoxGeometry(xSpan - 0.08, 0.018, 0.024),
        this.chromeShaftMat
      );
      linRail.position.set(0, portalY + 0.088, zSide * (zSpan * 0.5));
      root.add(linRail);
    }

    for (const xEnd of [-1, 1]) {
      const endTie = buildChamferedPortalBeam(
        0.11,
        0.12,
        zSpan + 0.18,
        this.stealthGraphiteMat
      );
      endTie.position.set(xEnd * (xSpan * 0.5 - 0.06), portalY + 0.13, 0);
      root.add(endTie);
    }

    // 2. Moving X-Bridge Girder + Aerodynamic End Trucks!
    const xBridgeGroup = new THREE.Group();
    xBridgeGroup.position.set(0, portalY + 0.15, 0);
    root.add(xBridgeGroup);

    const yGirder = buildChamferedPortalBeam(
      0.16,
      0.16,
      zSpan + 0.12,
      this.gudelCobaltAnodizedMat
    );
    xBridgeGroup.add(yGirder);

    for (const zSide of [-1, 1]) {
      const endTruck = this.createHarmonicReducerDome(0.11, 0.08, this.stealthGraphiteMat);
      endTruck.position.set(0, -0.08, zSide * (zSpan * 0.5));
      endTruck.rotation.z = Math.PI;
      xBridgeGroup.add(endTruck);

      const driveServo = this.createSculptedServoMotor(0.048, 0.15);
      driveServo.position.set(0, 0.08, zSide * (zSpan * 0.5));
      xBridgeGroup.add(driveServo);
    }

    // 3. Y-Axis Cross-Saddle + Accordion-Bellows Telescoping Z-Mast (LatheGeometry pleats!)
    const yCarriageGroup = new THREE.Group();
    xBridgeGroup.add(yCarriageGroup);

    // Sculpted rounded cast aluminum Z-carriage housing
    const zHousingShape = new THREE.Shape();
    zHousingShape.absarc(0, 0, 0.145, 0, Math.PI * 2, false);
    const zHousingGeo = new THREE.ExtrudeGeometry(zHousingShape, {
      depth: 0.24,
      bevelEnabled: true,
      bevelThickness: 0.018,
      bevelSize: 0.018,
      bevelSegments: 4,
    });
    zHousingGeo.rotateX(Math.PI * 0.5);
    zHousingGeo.translate(0, 0.12, 0);
    yCarriageGroup.add(new THREE.Mesh(zHousingGeo, this.machinedAluminumMat));

    const zTopServo = this.createSculptedServoMotor(0.062, 0.19);
    zTopServo.position.set(0, 0.15, 0);
    yCarriageGroup.add(zTopServo);

    // Accordion Protective Cylindrical Bellows Boot (LatheGeometry 14-pleat accordion!)
    const pleatPts: THREE.Vector2[] = [new THREE.Vector2(0.0, 0.0)];
    const numPleats = 14;
    for (let i = 0; i <= numPleats; i++) {
      const r = i % 2 === 0 ? 0.092 : 0.066;
      pleatPts.push(new THREE.Vector2(r, (i / numPleats) * 1.0));
    }
    pleatPts.push(new THREE.Vector2(0.0, 1.0));
    const bellowsBoot = new THREE.Mesh(
      new THREE.LatheGeometry(pleatPts, 24),
      this.stealthGraphiteMat
    );
    yCarriageGroup.add(bellowsBoot);

    // Rigid chrome Z-guide shaft core + Sculpted Biaxial Rotary Wrist + 4 Curved CNC Jaws!
    const zWristGroup = new THREE.Group();
    yCarriageGroup.add(zWristGroup);

    const wristSphere = new THREE.Mesh(
      new THREE.SphereGeometry(0.088, 22, 18),
      this.gudelCobaltAnodizedMat
    );
    zWristGroup.add(wristSphere);

    // Revolved circular self-centering CNC gripper platter
    const chuckHub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.19, 0.056, 28),
      this.machinedAluminumMat
    );
    chuckHub.position.y = -0.11;
    zWristGroup.add(chuckHub);

    // 4 Sculpted Curved Self-Centering CNC Pallet/Billet Fingers (ExtrudeGeometry!)
    const fingerShape = new THREE.Shape();
    fingerShape.moveTo(0, 0.02);
    fingerShape.lineTo(0.065, 0.015);
    fingerShape.bezierCurveTo(0.08, -0.06, 0.065, -0.14, 0.02, -0.19);
    fingerShape.lineTo(-0.045, -0.19);
    fingerShape.lineTo(-0.045, -0.15);
    fingerShape.lineTo(-0.008, -0.14);
    fingerShape.lineTo(-0.008, -0.02);
    fingerShape.closePath();
    const fingerGeo = new THREE.ExtrudeGeometry(fingerShape, {
      depth: 0.036,
      bevelEnabled: true,
      bevelThickness: 0.006,
      bevelSize: 0.006,
      bevelSegments: 3,
    });
    fingerGeo.translate(0, 0, -0.018);

    const cncJaws: Array<{ group: THREE.Group; angle: number }> = [];
    for (let k = 0; k < 4; k++) {
      const ang = (k / 4) * Math.PI * 2 + Math.PI * 0.25;
      const jg = new THREE.Group();
      jg.rotation.y = ang;
      const finger = new THREE.Mesh(fingerGeo, this.gudelCobaltAnodizedMat);
      jg.add(finger);
      zWristGroup.add(jg);
      cncJaws.push({ group: jg, angle: ang });
    }

    return (deploy: number, t: number) => {
      xBridgeGroup.position.x = Math.sin(t * 0.48) * 0.62;
      yCarriageGroup.position.z = Math.cos(t * 0.62) * 0.36;

      const zStroke = THREE.MathUtils.lerp(0.56, 1.24, deploy);
      bellowsBoot.scale.set(1, zStroke, 1);
      bellowsBoot.position.y = -0.12 - zStroke;

      zWristGroup.position.y = -0.18 - zStroke;
      zWristGroup.rotation.y = t * 0.55;

      const jawRadius = THREE.MathUtils.lerp(0.165, 0.105, Math.sin(deploy * Math.PI));
      for (const j of cncJaws) {
        j.group.position.set(
          Math.cos(j.angle) * jawRadius,
          -0.135,
          -Math.sin(j.angle) * jawRadius
        );
      }
    };
  }

  // ===========================================================================
  // #05 — HEAVY SCULPTED PARALLEL-LINKAGE FOUNDRY FORGING MANIPULATOR
  // ===========================================================================
  private buildFoundryForgingManipulatorRobot(
    root: THREE.Group
  ): (deploy: number, t: number) => void {
    const floorY = -1.28;
    const baseGroup = new THREE.Group();
    baseGroup.position.set(-0.46, floorY, 0);
    root.add(baseGroup);

    // 1. Custom Chamfered Octagonal Foundry Plinth + Revolved Cast-Steel Turret Bell!
    const octShape = new THREE.Shape();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const px = Math.cos(a) * 0.54;
      const py = Math.sin(a) * 0.54;
      if (i === 0) octShape.moveTo(px, py);
      else octShape.lineTo(px, py);
    }
    octShape.closePath();
    const octGeo = new THREE.ExtrudeGeometry(octShape, {
      depth: 0.085,
      bevelEnabled: true,
      bevelThickness: 0.016,
      bevelSize: 0.018,
      bevelSegments: 3,
    });
    octGeo.rotateX(-Math.PI * 0.5);
    octGeo.translate(0, 0.016, 0);
    baseGroup.add(new THREE.Mesh(octGeo, this.stealthGraphiteMat));

    const waistBell = this.createRevolvedWaistPedestal(
      0.44,
      0.29,
      0.38,
      this.foundryCrimsonCastMat
    );
    waistBell.position.y = 0.085;
    baseGroup.add(waistBell);

    // 2. Slewing Turret Frame with Sculpted Cast Twin Cheeks!
    const turret = new THREE.Group();
    turret.position.set(-0.46, floorY + 0.465, 0);
    root.add(turret);

    const turretCheekShape = new THREE.Shape();
    turretCheekShape.moveTo(-0.34, 0.0);
    turretCheekShape.bezierCurveTo(-0.38, 0.24, -0.24, 0.54, -0.02, 0.58);
    turretCheekShape.absarc(0.04, 0.48, 0.1, Math.PI * 0.65, -Math.PI * 0.35, true);
    turretCheekShape.bezierCurveTo(0.22, 0.32, 0.26, 0.14, 0.18, 0.0);
    turretCheekShape.closePath();

    const turretCheekGeo = new THREE.ExtrudeGeometry(turretCheekShape, {
      depth: 0.068,
      bevelEnabled: true,
      bevelThickness: 0.016,
      bevelSize: 0.016,
      bevelSegments: 4,
    });

    for (const zCheek of [-0.21, 0.142]) {
      const tc = new THREE.Mesh(turretCheekGeo, this.foundryCrimsonCastMat);
      tc.position.z = zCheek;
      turret.add(tc);
    }

    // Smooth curved rear counterweight casting nestled between turret cheeks
    const rearCounterPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.18, 0.02),
      new THREE.Vector2(0.21, 0.18),
      new THREE.Vector2(0.17, 0.34),
      new THREE.Vector2(0.0, 0.36),
    ];
    const rearWeight = new THREE.Mesh(
      new THREE.LatheGeometry(rearCounterPts, 24),
      this.stealthGraphiteMat
    );
    rearWeight.position.set(-0.26, 0.06, 0);
    turret.add(rearWeight);

    // 3. Parallel-Linkage Curved Cast Booms (keeps forging peel horizontal throughout lift!)
    const boomLen = 0.72;
    const pLowerBase = new THREE.Vector3(0.08, 0.18, 0);
    const pUpperBase = new THREE.Vector3(0.02, 0.48, 0);

    const lowerBoomGroup = new THREE.Group();
    lowerBoomGroup.position.copy(pLowerBase);
    turret.add(lowerBoomGroup);

    const upperBoomGroup = new THREE.Group();
    upperBoomGroup.position.copy(pUpperBase);
    turret.add(upperBoomGroup);

    const lowerLinkMesh = this.createErgonomicCastArmLink(
      boomLen,
      0.095,
      0.082,
      0.16,
      -0.045,
      this.foundryCrimsonCastMat
    );
    lowerLinkMesh.rotation.z = -Math.PI * 0.5; // Extend along +X at rotation 0!
    lowerBoomGroup.add(lowerLinkMesh);

    const upperLinkMesh = this.createErgonomicCastArmLink(
      boomLen,
      0.076,
      0.068,
      0.12,
      0.035,
      this.machinedAluminumMat
    );
    upperLinkMesh.rotation.z = -Math.PI * 0.5;
    upperBoomGroup.add(upperLinkMesh);

    // Twin Contoured Hydraulic Lift Cylinders driving the parallel-bar boom!
    const liftCyls: Array<{ cyl: ContouredCylinderRef; zOff: number }> = [];
    for (const zCyl of [-0.23, 0.23]) {
      const cyl = this.createContouredCylinder(
        0.048,
        0.34,
        0.32,
        this.stealthGraphiteMat
      );
      turret.add(cyl.group);
      liftCyls.push({ cyl, zOff: zCyl });
    }

    // 4. Sculpted Vertical Front Peel Saddle + Seamless Revolved Tapered Rotary Peel Shaft!
    const peelCarriage = new THREE.Group();
    turret.add(peelCarriage);

    const saddleLink = this.createErgonomicCastArmLink(
      0.3,
      0.088,
      0.082,
      0.18,
      0.02,
      this.stealthGraphiteMat
    );
    peelCarriage.add(saddleLink);

    // Rotary Peel Barrel (LatheGeometry seamless tapered forged-steel barrel along +X!)
    const rotaryPeel = new THREE.Group();
    rotaryPeel.position.set(0.08, 0.15, 0);
    peelCarriage.add(rotaryPeel);

    const peelPts = [
      new THREE.Vector2(0.125, 0.0),
      new THREE.Vector2(0.132, 0.14),
      new THREE.Vector2(0.105, 0.28),
      new THREE.Vector2(0.088, 0.62),
      new THREE.Vector2(0.108, 0.72), // Flared forging-tong clevis head!
      new THREE.Vector2(0.0, 0.74),
    ];
    const peelGeo = new THREE.LatheGeometry(peelPts, 28);
    peelGeo.rotateZ(-Math.PI * 0.5);
    rotaryPeel.add(new THREE.Mesh(peelGeo, this.machinedAluminumMat));

    // Copper hydraulic rotary slip-ring manifold band around peel barrel
    const slipBand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.116, 0.116, 0.085, 28),
      this.copperElectrodeMat
    );
    slipBand.rotation.z = Math.PI * 0.5;
    slipBand.position.x = 0.24;
    rotaryPeel.add(slipBand);

    // 5. Sculpted Curved Forged-Steel Billet Tongs + Incandescent White-Hot Forged Billet!
    const buildForgedTongJaw = (zSign: number): THREE.Group => {
      const jg = new THREE.Group();
      const s = new THREE.Shape();
      s.moveTo(0, -zSign * 0.025);
      s.bezierCurveTo(0.12, zSign * 0.09, 0.26, zSign * 0.09, 0.36, zSign * 0.015);
      s.lineTo(0.35, -zSign * 0.032);
      s.bezierCurveTo(0.24, zSign * 0.035, 0.12, zSign * 0.035, 0.02, -zSign * 0.045);
      s.closePath();

      const jGeo = new THREE.ExtrudeGeometry(s, {
        depth: 0.068,
        bevelEnabled: true,
        bevelThickness: 0.009,
        bevelSize: 0.008,
        bevelSegments: 3,
      });
      jGeo.rotateX(Math.PI * 0.5);
      jGeo.translate(0, 0.034, 0);
      jg.add(new THREE.Mesh(jGeo, this.stealthGraphiteMat));
      return jg;
    };

    const leftTong = buildForgedTongJaw(1);
    leftTong.position.set(0.7, 0, 0.068);
    rotaryPeel.add(leftTong);

    const rightTong = buildForgedTongJaw(-1);
    rightTong.position.set(0.7, 0, -0.068);
    rotaryPeel.add(rightTong);

    // Radiant Incandescent Orange-White Octagonal Forged Steel Billet!
    const billetGeo = new THREE.CylinderGeometry(0.082, 0.082, 0.44, 8);
    billetGeo.rotateZ(Math.PI * 0.5);
    const glowingBillet = new THREE.Mesh(billetGeo, this.moltenBilletEmitMat);
    glowingBillet.position.set(0.98, 0, 0);
    rotaryPeel.add(glowingBillet);

    return (deploy: number, t: number) => {
      turret.rotation.y = Math.sin(t * 0.38) * 0.24;
      const liftAngle = THREE.MathUtils.lerp(-0.18, 0.26, deploy);

      lowerBoomGroup.rotation.z = liftAngle;
      upperBoomGroup.rotation.z = liftAngle;

      // Parallel-bar distal pivot keeps peelCarriage strictly level!
      const dx = Math.cos(liftAngle) * boomLen;
      const dy = Math.sin(liftAngle) * boomLen;
      peelCarriage.position.set(pLowerBase.x + dx, pLowerBase.y + dy, 0);

      for (const lc of liftCyls) {
        const pRear = new THREE.Vector3(-0.14, 0.09, lc.zOff);
        const pFront = new THREE.Vector3(
          pLowerBase.x + Math.cos(liftAngle) * 0.42,
          pLowerBase.y + Math.sin(liftAngle) * 0.42,
          lc.zOff * 0.52
        );
        this.updateContouredCylinder(lc.cyl, pRear, pFront);
      }

      // Continuous axial billet-forging peel roll + subtle clamp pulse
      rotaryPeel.rotation.x = t * 0.65;
      const squeeze = 0.04 + Math.sin(t * 1.8) * 0.015;
      leftTong.rotation.y = squeeze;
      rightTong.rotation.y = -squeeze;
    };
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.hexSocketBoltGeo.dispose();
    this.hazardMap.dispose();
    this.corrugatedMap.dispose();
    this.copperWireMap.dispose();
  }

  // ===========================================================================
  // PROCEDURAL TEXTURES
  // ===========================================================================
  private makeHazardStripeTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 64;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#eab308';
    ctx.fillRect(0, 0, 256, 64);
    ctx.fillStyle = '#14171c';
    for (let x = -64; x < 320; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 24, 0);
      ctx.lineTo(x + 56, 64);
      ctx.lineTo(x + 32, 64);
      ctx.closePath();
      ctx.fill();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 1);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private makeCorrugatedHoseTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 64;
    const ctx = c.getContext('2d')!;
    for (let x = 0; x < 128; x += 8) {
      ctx.fillStyle = x % 16 === 0 ? '#111317' : '#2f343e';
      ctx.fillRect(x, 0, 8, 64);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(8, 1);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private makeCopperSpoolTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 64;
    const ctx = c.getContext('2d')!;
    for (let x = 0; x < 128; x += 4) {
      ctx.fillStyle = x % 8 === 0 ? '#b85b2c' : '#e68c58';
      ctx.fillRect(x, 0, 4, 64);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(4, 1);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }
}
