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

interface TieRodCylinderRef {
  group: THREE.Group;
  barrelGroup: THREE.Group;
  rodGroup: THREE.Group;
  barrelLen: number;
  rodBaseLen: number;
}

export const ROBOT_PROP_CATALOG: RobotPropSpec[] = [
  {
    id: 'SPOT_WELDING_6AXIS_ROBOT',
    index: 1,
    code: 'WLD-6X',
    name: '6-Axis Articulated Servo Spot-Welding C-Gun Robot',
    category: 'Harmonic-Drive 6-DOF Arm, Tie-Rod Counterbalance & CuCrZr Spot Gun',
    summary:
      '12-bolt floor pedestal, J1–J6 bolted servo joints, tie-rod hydropneumatic counterbalance cylinder, corrugated umbilical dress-pack, and servo C-frame spot-weld gun with laminated copper shunts, coolant tubes & live weld arc.',
    defaultCamDist: 3.15,
    defaultCamPitch: 0.18,
    defaultCamYaw: -0.58,
    targetOffsetY: 0.08,
    floorY: -1.25,
  },
  {
    id: 'MIG_ARC_WELDING_CELL_ROBOT',
    index: 2,
    code: 'MIG-CELL',
    name: 'Robotic MIG/TIG Arc-Welding Cell & 2-Axis Positioner',
    category: 'Hollow-Wrist Arc Robot, Copper Wire Feeder & Tilt-Rotate Jig Table',
    summary:
      'Bolted steel cell skid with a 6-axis hollow-wrist arc robot, copper MIG wire spool & 4-roll feeder, swan-neck brass torch, nozzle reamer station, and a 2-axis rotary-tilt fixture clamping a glowing seam-welded turbine housing.',
    defaultCamDist: 3.45,
    defaultCamPitch: 0.24,
    defaultCamYaw: 0.56,
    targetOffsetY: -0.08,
    floorY: -1.15,
  },
  {
    id: 'OVERHEAD_RAIL_ROBOT_ARM',
    index: 3,
    code: 'OVR-7X',
    name: 'Overhead 7-Axis Linear-Rail Inverted Welding Robot',
    category: 'Ceiling Box-Track, Rolling E-Chain Saddle & Laser-Hybrid Weld Head',
    summary:
      'Ceiling-hung 7th-axis box girder with bolted hanger gussets, twin Hiwin-style linear rails, helical rack drive, rolling drag-chain loop, and an inverted 6-axis robot carrying a dual-laser optical seam-tracking weld head.',
    defaultCamDist: 3.65,
    defaultCamPitch: -0.16,
    defaultCamYaw: -0.54,
    targetOffsetY: 0.15,
    floorY: -1.65,
  },
  {
    id: 'OVERHEAD_CARTESIAN_GANTRY_ROBOT',
    index: 4,
    code: 'CNC-XYZ',
    name: 'Overhead Dual-Bridge XYZ Cartesian Gantry Robot',
    category: 'Multi-Axis Linear Portal, Ball-Screw Z-Mast & 4-Jaw Vacuum Gripper',
    summary:
      'Twin parallel X-axis overhead rails with bolted gusset headers, Y-axis cross-bridge carriage, ball-screw telescoping Z-mast with 3-axis drag chains, 2-DOF gimbal wrist, and 4-bar hydraulic jaws + bellows suction cups.',
    defaultCamDist: 3.85,
    defaultCamPitch: -0.18,
    defaultCamYaw: 0.62,
    targetOffsetY: 0.16,
    floorY: -1.65,
  },
  {
    id: 'FOUNDRY_FORGING_MANIPULATOR_ROBOT',
    index: 5,
    code: 'FND-900',
    name: 'Heavy Foundry Parallel-Link Forging Manipulator Robot',
    category: '4-Bar Parallelogram Kinematics, Twin Tie-Rod Rams & Red-Hot Billet Tongs',
    summary:
      '16-bolt heavy foundry turret with twin tie-rod hydraulic lift rams, bolted 4-bar parallelogram leveling links, aluminized radiant-heat shields, rotary forging lance, and 3-jaw hydraulic tongs gripping a 1,150°C glowing steel billet.',
    defaultCamDist: 3.65,
    defaultCamPitch: 0.18,
    defaultCamYaw: -0.64,
    targetOffsetY: 0.04,
    floorY: -1.28,
  },
];

export class IndustrialRobotsLibrary {
  private readonly robotOrangeStencilMap: THREE.CanvasTexture;
  private readonly arcCyanStencilMap: THREE.CanvasTexture;
  private readonly overheadRailStencilMap: THREE.CanvasTexture;
  private readonly cncBridgeStencilMap: THREE.CanvasTexture;
  private readonly foundryHeatStencilMap: THREE.CanvasTexture;
  private readonly corrugatedConduitMap: THREE.CanvasTexture;
  private readonly copperWireSpoolMap: THREE.CanvasTexture;

  public readonly stealthCharcoalMat: THREE.MeshStandardMaterial;
  public readonly gunmetalCastMat: THREE.MeshStandardMaterial;
  public readonly brushedAluminumMat: THREE.MeshStandardMaterial;
  public readonly hardChromeMat: THREE.MeshStandardMaterial;
  public readonly kukaOrangeMat: THREE.MeshStandardMaterial;
  public readonly fanucYellowMat: THREE.MeshStandardMaterial;
  public readonly yaskawaCyanBlueMat: THREE.MeshStandardMaterial;
  public readonly crimsonClampMat: THREE.MeshStandardMaterial;
  public readonly electrodeCopperMat: THREE.MeshStandardMaterial;
  public readonly brassManifoldMat: THREE.MeshStandardMaterial;
  public readonly wiperTealMat: THREE.MeshStandardMaterial;
  public readonly corrugatedHoseMat: THREE.MeshStandardMaterial;
  public readonly coolantBlueTubeMat: THREE.MeshStandardMaterial;

  public readonly weldArcPlasmaEmitMat: THREE.MeshStandardMaterial;
  public readonly weldSparkAmberEmitMat: THREE.MeshStandardMaterial;
  public readonly laserScanRedEmitMat: THREE.MeshStandardMaterial;
  public readonly moltenBilletEmitMat: THREE.MeshStandardMaterial;
  public readonly statusGreenEmitMat: THREE.MeshStandardMaterial;
  private emitMicroBolts = true;

  constructor() {
    this.robotOrangeStencilMap = this.makeIndustrialLabelTexture(
      '#e86a17',
      '#1a1c20',
      'WLD-6X',
      'SERVO SPOT · 210KG'
    );
    this.arcCyanStencilMap = this.makeIndustrialLabelTexture(
      '#1d6fb8',
      '#e8edf5',
      'ARC-60i',
      'MIG/TIG CELL'
    );
    this.overheadRailStencilMap = this.makeIndustrialLabelTexture(
      '#282c34',
      '#ebb424',
      'OVR-7X · RAIL',
      'KEEP CLEAR · 7-AXIS'
    );
    this.cncBridgeStencilMap = this.makeIndustrialLabelTexture(
      '#cfd5df',
      '#1d2128',
      'CNC-XYZ',
      'CARTESIAN GANTRY'
    );
    this.foundryHeatStencilMap = this.makeIndustrialLabelTexture(
      '#d89b22',
      '#1c1e22',
      'FND-900',
      'HOT FORGE · 900KG'
    );
    this.corrugatedConduitMap = this.makeCorrugatedHoseTexture();
    this.copperWireSpoolMap = this.makeCopperSpoolTexture();

    this.stealthCharcoalMat = new THREE.MeshStandardMaterial({
      color: 0x1d2026,
      roughness: 0.46,
      metalness: 0.62,
    });
    this.gunmetalCastMat = new THREE.MeshStandardMaterial({
      color: 0x383d47,
      roughness: 0.38,
      metalness: 0.74,
    });
    this.brushedAluminumMat = new THREE.MeshStandardMaterial({
      color: 0xc8cfd9,
      roughness: 0.27,
      metalness: 0.86,
    });
    this.hardChromeMat = new THREE.MeshStandardMaterial({
      color: 0xf2f6fc,
      roughness: 0.1,
      metalness: 0.97,
    });
    this.kukaOrangeMat = new THREE.MeshStandardMaterial({
      color: 0xe86a17,
      roughness: 0.34,
      metalness: 0.26,
    });
    this.fanucYellowMat = new THREE.MeshStandardMaterial({
      color: 0xe8b220,
      roughness: 0.34,
      metalness: 0.28,
    });
    this.yaskawaCyanBlueMat = new THREE.MeshStandardMaterial({
      color: 0x1d6fb8,
      roughness: 0.35,
      metalness: 0.32,
    });
    this.crimsonClampMat = new THREE.MeshStandardMaterial({
      color: 0xc92e27,
      roughness: 0.38,
      metalness: 0.32,
    });
    this.electrodeCopperMat = new THREE.MeshStandardMaterial({
      color: 0xd97543,
      roughness: 0.22,
      metalness: 0.92,
    });
    this.brassManifoldMat = new THREE.MeshStandardMaterial({
      color: 0xd6a642,
      roughness: 0.26,
      metalness: 0.88,
    });
    this.wiperTealMat = new THREE.MeshStandardMaterial({
      color: 0x1b889e,
      roughness: 0.34,
      metalness: 0.24,
    });
    this.corrugatedHoseMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.corrugatedConduitMap,
      roughness: 0.68,
      metalness: 0.22,
    });
    this.coolantBlueTubeMat = new THREE.MeshStandardMaterial({
      color: 0x228be6,
      roughness: 0.3,
      metalness: 0.15,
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
      color: 0xffb347,
      emissive: new THREE.Color(0xff4e08),
      emissiveIntensity: 3.4,
      roughness: 0.32,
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
  // PRECISION ROBOTICS HARDWARE HELPERS
  // ===========================================================================

  private makeHexBolt(radius = 0.009, height = 0.011): THREE.Group {
    const g = new THREE.Group();
    if (!this.emitMicroBolts) return g;
    const washer = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 1.38, radius * 1.38, height * 0.28, 8),
      this.brushedAluminumMat
    );
    washer.position.y = height * 0.14;
    g.add(washer);
    const head = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius, height * 0.75, 6),
      this.hardChromeMat
    );
    head.position.y = height * 0.6;
    g.add(head);
    return g;
  }

  /** Harmonic-Drive Rotary Joint Collar with perimeter hex socket bolts (axis along Z) */
  private createHarmonicServoJoint(
    radius = 0.12,
    widthZ = 0.11,
    boltCount = 10,
    housingMat?: THREE.Material
  ): THREE.Group {
    const g = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius, widthZ, 24),
      housingMat || this.stealthCharcoalMat
    );
    body.rotation.x = Math.PI * 0.5;
    g.add(body);

    const ringFlange = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 1.08, radius * 1.08, widthZ * 0.22, 24),
      this.brushedAluminumMat
    );
    ringFlange.rotation.x = Math.PI * 0.5;
    ringFlange.position.z = widthZ * 0.42;
    g.add(ringFlange);

    for (let i = 0; i < boltCount; i++) {
      const a = (i / boltCount) * Math.PI * 2;
      const b = this.makeHexBolt(radius * 0.065, 0.009);
      b.rotation.x = Math.PI * 0.5;
      b.position.set(
        Math.cos(a) * radius * 0.88,
        Math.sin(a) * radius * 0.88,
        widthZ * 0.53
      );
      g.add(b);
    }

    // Finned AC servo motor + encoder cap projecting off -Z side
    const servoCan = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.58, radius * 0.58, widthZ * 0.95, 16),
      this.stealthCharcoalMat
    );
    servoCan.rotation.x = Math.PI * 0.5;
    servoCan.position.z = -widthZ * 0.88;
    g.add(servoCan);

    const encoderCap = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.46, radius * 0.52, widthZ * 0.28, 16),
      this.brassManifoldMat
    );
    encoderCap.rotation.x = Math.PI * 0.5;
    encoderCap.position.z = -widthZ * 1.42;
    g.add(encoderCap);

    return g;
  }

  /** Twin-Ear Bolted Clevis Pin Bracket */
  private createTwinEarClevisBracket(
    widthX = 0.085,
    earHeightY = 0.072,
    spanZ = 0.078,
    mat?: THREE.Material
  ): THREE.Group {
    const m = mat || this.gunmetalCastMat;
    const g = new THREE.Group();
    const baseThick = 0.013;

    const base = new THREE.Mesh(
      new THREE.BoxGeometry(widthX, baseThick, spanZ + 0.032),
      m
    );
    base.position.y = baseThick * 0.5;
    g.add(base);

    for (const bx of [-widthX * 0.34, widthX * 0.34]) {
      for (const bz of [-(spanZ * 0.5 + 0.007), spanZ * 0.5 + 0.007]) {
        const bolt = this.makeHexBolt(0.007, 0.009);
        bolt.position.set(bx, baseThick, bz);
        g.add(bolt);
      }
    }

    const pinY = baseThick + earHeightY * 0.72;
    for (const zSide of [-1, 1]) {
      const zPos = zSide * (spanZ * 0.5 - 0.0065);
      const ear = new THREE.Mesh(
        new THREE.BoxGeometry(widthX * 0.68, earHeightY * 0.76, 0.013),
        m
      );
      ear.position.set(0, baseThick + earHeightY * 0.38, zPos);
      g.add(ear);

      const crown = new THREE.Mesh(
        new THREE.CylinderGeometry(widthX * 0.34, widthX * 0.34, 0.013, 14),
        m
      );
      crown.rotation.x = Math.PI * 0.5;
      crown.position.set(0, pinY, zPos);
      g.add(crown);
    }

    const pin = new THREE.Mesh(
      new THREE.CylinderGeometry(widthX * 0.13, widthX * 0.13, spanZ + 0.026, 12),
      this.hardChromeMat
    );
    pin.rotation.x = Math.PI * 0.5;
    pin.position.set(0, pinY, 0);
    g.add(pin);

    return g;
  }

  /** Bolted L-Angle Structural Gusset Bracket */
  private createBoltedGussetBracket(
    legLen = 0.1,
    widthZ = 0.08,
    mat?: THREE.Material
  ): THREE.Group {
    const m = mat || this.brushedAluminumMat;
    const g = new THREE.Group();
    const t = 0.012;

    const pH = new THREE.Mesh(new THREE.BoxGeometry(legLen, t, widthZ), m);
    pH.position.set(legLen * 0.5, t * 0.5, 0);
    g.add(pH);

    const pV = new THREE.Mesh(new THREE.BoxGeometry(t, legLen, widthZ), m);
    pV.position.set(t * 0.5, legLen * 0.5, 0);
    g.add(pV);

    for (const zRib of [-widthZ * 0.34, widthZ * 0.34]) {
      const rib = new THREE.Mesh(
        new THREE.BoxGeometry(legLen * 0.9, legLen * 0.24, 0.009),
        this.gunmetalCastMat
      );
      rib.position.set(legLen * 0.42, legLen * 0.42, zRib);
      rib.rotation.z = -Math.PI * 0.25;
      g.add(rib);

      const b1 = this.makeHexBolt(0.007, 0.009);
      b1.position.set(legLen * 0.72, t, zRib);
      g.add(b1);

      const b2 = this.makeHexBolt(0.007, 0.009);
      b2.rotation.z = -Math.PI * 0.5;
      b2.position.set(t, legLen * 0.72, zRib);
      g.add(b2);
    }

    return g;
  }

  /** Tie-Rod Hydraulic / Hydropneumatic Cylinder with 4 Tie-Rods, Wiper Seal & JIC Ports */
  private createTieRodCylinder(
    barrelR: number,
    barrelLen: number,
    rodBaseLen: number,
    paintMat?: THREE.Material
  ): TieRodCylinderRef {
    const group = new THREE.Group();
    const barrelGroup = new THREE.Group();
    const rodGroup = new THREE.Group();
    group.add(barrelGroup, rodGroup);

    const glandW = barrelR * 2.35;
    const glandH = Math.max(0.018, barrelLen * 0.11);
    const yStart = barrelR * 0.65;

    const rearEye = new THREE.Mesh(
      new THREE.CylinderGeometry(barrelR * 0.7, barrelR * 0.7, barrelR * 1.2, 12),
      this.gunmetalCastMat
    );
    rearEye.rotation.x = Math.PI * 0.5;
    barrelGroup.add(rearEye);

    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(barrelR, barrelR, barrelLen, 18),
      paintMat || this.stealthCharcoalMat
    );
    barrel.position.y = yStart + barrelLen * 0.5;
    barrelGroup.add(barrel);

    for (const gy of [yStart + glandH * 0.5, yStart + barrelLen - glandH * 0.5]) {
      const gland = new THREE.Mesh(
        new THREE.BoxGeometry(glandW, glandH, glandW),
        this.gunmetalCastMat
      );
      gland.position.y = gy;
      barrelGroup.add(gland);
    }

    const tieOff = glandW * 0.39;
    const tieR = Math.max(0.0028, barrelR * 0.11);
    for (const tx of [-tieOff, tieOff]) {
      for (const tz of [-tieOff, tieOff]) {
        const tr = new THREE.Mesh(
          new THREE.CylinderGeometry(tieR, tieR, barrelLen + glandH * 0.3, 6),
          this.hardChromeMat
        );
        tr.position.set(tx, yStart + barrelLen * 0.5, tz);
        barrelGroup.add(tr);
      }
    }

    const wiper = new THREE.Mesh(
      new THREE.CylinderGeometry(barrelR * 0.7, barrelR * 0.76, glandH * 0.55, 14),
      this.wiperTealMat
    );
    wiper.position.y = yStart + barrelLen + glandH * 0.25;
    barrelGroup.add(wiper);

    const rodR = barrelR * 0.56;
    const rod = new THREE.Mesh(
      new THREE.CylinderGeometry(rodR, rodR, rodBaseLen, 14),
      this.hardChromeMat
    );
    rod.position.y = -rodBaseLen * 0.5 - barrelR * 0.55;
    rodGroup.add(rod);

    const frontEye = new THREE.Mesh(
      new THREE.CylinderGeometry(barrelR * 0.68, barrelR * 0.68, barrelR * 1.15, 12),
      this.gunmetalCastMat
    );
    frontEye.rotation.x = Math.PI * 0.5;
    rodGroup.add(frontEye);

    return { group, barrelGroup, rodGroup, barrelLen, rodBaseLen };
  }

  private updateTieRodCylinder(
    cyl: TieRodCylinderRef,
    pA: THREE.Vector3,
    pB: THREE.Vector3
  ): void {
    const delta = pB.clone().sub(pA);
    const dist = Math.max(0.05, delta.length());
    const dir = delta.multiplyScalar(1 / dist);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);

    cyl.barrelGroup.position.copy(pA);
    cyl.barrelGroup.quaternion.copy(q);

    cyl.rodGroup.position.copy(pB);
    cyl.rodGroup.quaternion.copy(q);
    const needed = Math.max(0.12, dist - cyl.barrelLen * 0.72);
    cyl.rodGroup.scale.set(1, needed / cyl.rodBaseLen, 1);
  }

  private createTubeConduit(
    pts: THREE.Vector3[],
    radius = 0.018,
    mat?: THREE.Material
  ): THREE.Mesh {
    const curve = new THREE.CatmullRomCurve3(pts);
    const geo = new THREE.TubeGeometry(curve, 22, radius, 10, false);
    return new THREE.Mesh(geo, mat || this.corrugatedHoseMat);
  }

  // ===========================================================================
  // #01 — 6-AXIS ARTICULATED SERVO SPOT-WELDING C-GUN ROBOT (WLD-6X)
  // ===========================================================================
  private buildSpotWelding6AxisRobot(root: THREE.Group): (deploy: number, t: number) => void {
    const floorY = -1.25;
    const armDecalMat = new THREE.MeshStandardMaterial({
      map: this.robotOrangeStencilMap,
      roughness: 0.35,
      metalness: 0.25,
    });

    // 1. 12-Bolt Octagonal Floor Pedestal + J1 Harmonic Waist Base
    const baseGroup = new THREE.Group();
    baseGroup.position.y = floorY;
    root.add(baseGroup);

    const basePlate = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.45, 0.06, 8),
      this.stealthCharcoalMat
    );
    basePlate.position.y = 0.03;
    baseGroup.add(basePlate);

    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const bolt = this.makeHexBolt(0.011, 0.015);
      bolt.position.set(Math.cos(a) * 0.36, 0.06, Math.sin(a) * 0.36);
      baseGroup.add(bolt);
    }

    const baseRiser = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.34, 0.22, 24),
      this.gunmetalCastMat
    );
    baseRiser.position.y = 0.17;
    baseGroup.add(baseRiser);

    // Side coolant & pneumatic FRL manifold block
    const frlBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.14, 0.12),
      this.brushedAluminumMat
    );
    frlBox.position.set(0, 0.18, 0.34);
    baseGroup.add(frlBox);

    // 2. J1 Slewing Waist Turret + Counterbalance Cylinder Clevis
    const j1Turret = new THREE.Group();
    j1Turret.position.y = floorY + 0.28;
    root.add(j1Turret);

    const turretCast = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.32, 0.38),
      this.kukaOrangeMat
    );
    turretCast.position.set(-0.04, 0.16, 0);
    j1Turret.add(turretCast);

    // Rear J1 vertical servo motor + brass encoder cap
    const j1Motor = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085, 0.085, 0.26, 16),
      this.stealthCharcoalMat
    );
    j1Motor.position.set(-0.32, 0.24, 0);
    j1Turret.add(j1Motor);

    // Rear Twin-Ear Clevis for Hydropneumatic Counterbalance Cylinder!
    const cbRearClevis = this.createTwinEarClevisBracket(0.095, 0.08, 0.095, this.gunmetalCastMat);
    cbRearClevis.rotation.z = Math.PI * 0.32;
    cbRearClevis.position.set(-0.26, 0.16, 0);
    j1Turret.add(cbRearClevis);

    // J2 Shoulder Pivot Joint
    const j2ShoulderJoint = this.createHarmonicServoJoint(0.15, 0.36, 12, this.stealthCharcoalMat);
    j2ShoulderJoint.position.set(0.12, 0.28, 0);
    j1Turret.add(j2ShoulderJoint);

    // 3. J2 Lower Arm + Tie-Rod Counterbalance Cylinder
    const j2Arm = new THREE.Group();
    j2Arm.position.set(0.12, 0.28, 0);
    j1Turret.add(j2Arm);

    for (const zSide of [-0.14, 0.14]) {
      const spar = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.96, 0.065),
        armDecalMat
      );
      spar.position.set(0, 0.46, zSide);
      j2Arm.add(spar);
    }
    const armBridge = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.56, 0.22),
      this.kukaOrangeMat
    );
    armBridge.position.set(0, 0.46, 0);
    j2Arm.add(armBridge);

    // Counterbalance front clevis lug on J2 arm
    const cbFrontClevis = this.createTwinEarClevisBracket(0.09, 0.075, 0.09, this.gunmetalCastMat);
    cbFrontClevis.rotation.z = Math.PI * 0.5;
    cbFrontClevis.position.set(-0.11, 0.36, 0);
    j2Arm.add(cbFrontClevis);

    const cbCylinder = this.createTieRodCylinder(0.052, 0.42, 0.44, this.stealthCharcoalMat);
    j1Turret.add(cbCylinder.group);

    // 4. J3 Elbow + Forearm + Triple Wrist Servo Motors + Dress-Pack Umbilical
    const j3Elbow = new THREE.Group();
    j3Elbow.position.set(0, 0.92, 0);
    j2Arm.add(j3Elbow);

    const j3Joint = this.createHarmonicServoJoint(0.125, 0.32, 10, this.stealthCharcoalMat);
    j3Elbow.add(j3Joint);

    const forearmHousing = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.22, 0.22),
      this.kukaOrangeMat
    );
    forearmHousing.position.set(-0.08, 0.14, 0);
    j3Elbow.add(forearmHousing);

    // Rear wrist drive servo triad
    for (const [my, mz] of [
      [0.2, -0.06],
      [0.2, 0.06],
      [0.1, 0.0],
    ]) {
      const wMotor = new THREE.Mesh(
        new THREE.CylinderGeometry(0.042, 0.042, 0.18, 12),
        this.stealthCharcoalMat
      );
      wMotor.rotation.z = Math.PI * 0.5;
      wMotor.position.set(-0.34, my, mz);
      j3Elbow.add(wMotor);
    }

    const forearmTube = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068, 0.082, 0.72, 18),
      armDecalMat
    );
    forearmTube.rotation.z = Math.PI * 0.5;
    forearmTube.position.set(0.42, 0.14, 0);
    j3Elbow.add(forearmTube);

    // Corrugated black dress-pack umbilical conduit looped cleanly over forearm + bolted saddle clamps!
    const dressPack = this.createTubeConduit(
      [
        new THREE.Vector3(-0.18, 0.24, 0.08),
        new THREE.Vector3(0.16, 0.38, 0.11),
        new THREE.Vector3(0.52, 0.32, 0.08),
        new THREE.Vector3(0.76, 0.2, 0.04),
      ],
      0.024
    );
    j3Elbow.add(dressPack);

    for (const cx of [0.16, 0.52]) {
      const clampRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.03, 0.008, 8, 14),
        this.brushedAluminumMat
      );
      clampRing.rotation.y = Math.PI * 0.5;
      clampRing.position.set(cx, cx < 0.3 ? 0.38 : 0.32, cx < 0.3 ? 0.11 : 0.08);
      j3Elbow.add(clampRing);
    }

    // 5. J5 Wrist Pitch + Servo C-Frame Spot-Welding Gun + CuCrZr Copper Electrodes + Plasma Arc!
    const wristGroup = new THREE.Group();
    wristGroup.position.set(0.8, 0.14, 0);
    j3Elbow.add(wristGroup);

    const wristJoint = this.createHarmonicServoJoint(0.078, 0.15, 8, this.gunmetalCastMat);
    wristGroup.add(wristJoint);

    // ISO Bolted Tool-Changer Adapter Flange
    const toolChanger = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085, 0.085, 0.06, 16),
      this.brushedAluminumMat
    );
    toolChanger.rotation.z = Math.PI * 0.5;
    toolChanger.position.x = 0.09;
    wristGroup.add(toolChanger);

    // Heavy Forged Aluminum Spot-Welding C-Frame Yoke + MFDC Weld Transformer!
    const spotGun = new THREE.Group();
    spotGun.position.x = 0.14;
    wristGroup.add(spotGun);

    const transformerBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.22, 0.18),
      this.yaskawaCyanBlueMat
    );
    transformerBox.position.set(0.11, 0.04, 0);
    spotGun.add(transformerBox);

    // Brass water-cooling manifold + blue coolant loop
    const coolManifold = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.08, 0.12),
      this.brassManifoldMat
    );
    coolManifold.position.set(0.08, 0.17, 0);
    spotGun.add(coolManifold);

    const coolantLoop = this.createTubeConduit(
      [
        new THREE.Vector3(0.08, 0.19, 0.04),
        new THREE.Vector3(0.26, 0.24, 0.07),
        new THREE.Vector3(0.46, 0.18, 0.03),
      ],
      0.008,
      this.coolantBlueTubeMat
    );
    spotGun.add(coolantLoop);

    // Lower Fixed C-Frame Jaw Arm + Bolted Gusset + Tapered Copper Electrode Shank
    const cSpine = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.46, 0.09),
      this.brushedAluminumMat
    );
    cSpine.position.set(0.24, -0.06, 0);
    spotGun.add(cSpine);

    const lowerJawBeam = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.075, 0.085),
      this.brushedAluminumMat
    );
    lowerJawBeam.position.set(0.4, -0.26, 0);
    spotGun.add(lowerJawBeam);

    const cGusset = this.createBoltedGussetBracket(0.11, 0.092, this.gunmetalCastMat);
    cGusset.position.set(0.28, -0.22, 0);
    spotGun.add(cGusset);

    const lowerCopperShank = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.024, 0.14, 14),
      this.electrodeCopperMat
    );
    lowerCopperShank.position.set(0.55, -0.16, 0);
    spotGun.add(lowerCopperShank);

    const lowerTipCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.008, 0.018, 0.032, 14),
      this.electrodeCopperMat
    );
    lowerTipCap.position.set(0.55, -0.075, 0);
    spotGun.add(lowerTipCap);

    // Upper Servo-Linear Electrode Actuator + Moving Copper Electrode + Flexible Copper Shunt!
    const upperServoHousing = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.095, 0.095),
      this.gunmetalCastMat
    );
    upperServoHousing.position.set(0.4, 0.2, 0);
    spotGun.add(upperServoHousing);

    const upperServoMotor = new THREE.Mesh(
      new THREE.CylinderGeometry(0.042, 0.042, 0.22, 14),
      this.stealthCharcoalMat
    );
    upperServoMotor.position.set(0.55, 0.32, 0);
    spotGun.add(upperServoMotor);

    // Laminated Copper Power Shunt Ribbon
    const copperShunt = this.createTubeConduit(
      [
        new THREE.Vector3(0.22, 0.09, -0.06),
        new THREE.Vector3(0.38, 0.14, -0.09),
        new THREE.Vector3(0.52, 0.1, -0.05),
      ],
      0.014,
      this.electrodeCopperMat
    );
    spotGun.add(copperShunt);

    const movingUpperElectrode = new THREE.Group();
    movingUpperElectrode.position.set(0.55, 0.12, 0);
    spotGun.add(movingUpperElectrode);

    const chromePlunger = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.022, 0.14, 14),
      this.hardChromeMat
    );
    chromePlunger.position.y = 0.04;
    movingUpperElectrode.add(chromePlunger);

    const upperCopperShank = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.018, 0.11, 14),
      this.electrodeCopperMat
    );
    upperCopperShank.position.y = -0.06;
    movingUpperElectrode.add(upperCopperShank);

    const upperTipCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.008, 0.032, 14),
      this.electrodeCopperMat
    );
    upperTipCap.position.y = -0.13;
    movingUpperElectrode.add(upperTipCap);

    // Live Electric Spot-Weld Plasma Core + Spark Corona at Weld Pinch Point!
    const weldArcGroup = new THREE.Group();
    weldArcGroup.position.set(0.55, -0.055, 0);
    spotGun.add(weldArcGroup);

    const plasmaCore = new THREE.Mesh(
      new THREE.SphereGeometry(0.032, 14, 14),
      this.weldArcPlasmaEmitMat
    );
    weldArcGroup.add(plasmaCore);

    const sparkHalo = new THREE.Mesh(
      new THREE.TorusGeometry(0.052, 0.007, 8, 18),
      this.weldSparkAmberEmitMat
    );
    sparkHalo.rotation.x = Math.PI * 0.5;
    weldArcGroup.add(sparkHalo);

    return (deploy: number, t: number) => {
      j1Turret.rotation.y = Math.sin(t * 0.65) * 0.42;
      const sAngle = THREE.MathUtils.lerp(0.18, -0.34, deploy);
      j2Arm.rotation.z = sAngle;
      j3Elbow.rotation.z = THREE.MathUtils.lerp(-0.36, 0.24, deploy);
      wristGroup.rotation.z = THREE.MathUtils.lerp(0.18, 0.1, deploy);
      spotGun.rotation.x = Math.sin(t * 1.1) * 0.18;

      // Electrode pinch stroke: closes onto weld point when deploy > 0.55!
      const pinch = THREE.MathUtils.clamp((deploy - 0.35) / 0.55, 0, 1);
      movingUpperElectrode.position.y = THREE.MathUtils.lerp(0.14, 0.072, pinch);

      const firing = pinch > 0.82;
      weldArcGroup.visible = firing;
      if (firing) {
        const flicker = 0.85 + Math.sin(t * 38.0) * 0.28;
        weldArcGroup.scale.setScalar(flicker);
      }

      // Live Tie-Rod Counterbalance Cylinder between turret rear clevis & J2 front lug
      const pRear = new THREE.Vector3(-0.28, 0.2, 0);
      const pFront = new THREE.Vector3(-0.14, 0.36, 0)
        .applyAxisAngle(new THREE.Vector3(0, 0, 1), sAngle)
        .add(j2Arm.position);
      this.updateTieRodCylinder(cbCylinder, pRear, pFront);
    };
  }

  // ===========================================================================
  // #02 — ROBOTIC MIG/TIG ARC-WELDING CELL & 2-AXIS ROTARY POSITIONER (MIG-CELL)
  // ===========================================================================
  private buildMigArcWeldingCellRobot(root: THREE.Group): (deploy: number, t: number) => void {
    const floorY = -1.15;
    const blueArmMat = new THREE.MeshStandardMaterial({
      map: this.arcCyanStencilMap,
      roughness: 0.35,
      metalness: 0.3,
    });
    const spoolMat = new THREE.MeshStandardMaterial({
      map: this.copperWireSpoolMap,
      roughness: 0.25,
      metalness: 0.9,
    });

    // 1. Heavy Bolted Steel Welding Cell Floor Skid Base
    const skidGroup = new THREE.Group();
    skidGroup.position.y = floorY;
    root.add(skidGroup);

    const skidDeck = new THREE.Mesh(
      new THREE.BoxGeometry(2.55, 0.08, 1.24),
      this.stealthCharcoalMat
    );
    skidDeck.position.y = 0.04;
    skidGroup.add(skidDeck);

    // Side H-beam edge rails + corner anchor bolts
    for (const zEdge of [-0.58, 0.58]) {
      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(2.58, 0.11, 0.08),
        this.gunmetalCastMat
      );
      rail.position.set(0, 0.055, zEdge);
      skidGroup.add(rail);
    }

    // Automatic Torch Nozzle Reamer & Wire-Cutter Cleaning Station at front corner!
    const reamerStation = new THREE.Group();
    reamerStation.position.set(-0.22, 0.08, 0.44);
    const reamerPost = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.045, 0.52, 14),
      this.gunmetalCastMat
    );
    reamerPost.position.y = 0.26;
    reamerStation.add(reamerPost);
    const reamerHead = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.12, 0.14),
      this.yaskawaCyanBlueMat
    );
    reamerHead.position.y = 0.54;
    reamerStation.add(reamerHead);
    const antiSpatterCup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.038, 0.032, 0.08, 14),
      this.brassManifoldMat
    );
    antiSpatterCup.position.set(0.04, 0.62, 0);
    reamerStation.add(antiSpatterCup);
    skidGroup.add(reamerStation);

    // 2. 6-Axis Hollow-Wrist MIG/TIG Arc-Welding Robot on Bolted Riser Pedestal (-X side)
    const riserPedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.28, 0.36, 20),
      this.gunmetalCastMat
    );
    riserPedestal.position.set(-0.78, 0.26, 0);
    skidGroup.add(riserPedestal);

    for (let g = 0; g < 4; g++) {
      const ga = (g / 4) * Math.PI * 2 + Math.PI * 0.25;
      const gus = this.createBoltedGussetBracket(0.12, 0.075, this.brushedAluminumMat);
      gus.position.set(-0.78 + Math.cos(ga) * 0.24, 0.08, Math.sin(ga) * 0.24);
      gus.rotation.y = -ga;
      skidGroup.add(gus);
    }

    const robotWaist = new THREE.Group();
    robotWaist.position.set(-0.78, floorY + 0.44, 0);
    root.add(robotWaist);

    const waistHousing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.21, 0.23, 0.22, 20),
      this.yaskawaCyanBlueMat
    );
    waistHousing.position.y = 0.11;
    robotWaist.add(waistHousing);

    const shoulderJoint = this.createHarmonicServoJoint(0.13, 0.28, 10, this.stealthCharcoalMat);
    shoulderJoint.position.set(0.06, 0.24, 0);
    robotWaist.add(shoulderJoint);

    const lowerArm = new THREE.Group();
    lowerArm.position.set(0.06, 0.24, 0);
    robotWaist.add(lowerArm);

    const lowerArmBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.78, 0.19),
      blueArmMat
    );
    lowerArmBody.position.set(0, 0.38, 0);
    lowerArm.add(lowerArmBody);

    const elbowGroup = new THREE.Group();
    elbowGroup.position.set(0, 0.76, 0);
    lowerArm.add(elbowGroup);

    elbowGroup.add(this.createHarmonicServoJoint(0.105, 0.24, 8, this.stealthCharcoalMat));

    // Rear-Mounted 4-Roll MIG Wire Feeder + Gleaming Copper Welding Wire Spool!
    const wireFeederBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.16, 0.16),
      this.stealthCharcoalMat
    );
    wireFeederBox.position.set(-0.18, 0.14, 0);
    elbowGroup.add(wireFeederBox);

    const spoolBracket = this.createBoltedGussetBracket(0.12, 0.06, this.brushedAluminumMat);
    spoolBracket.position.set(-0.3, 0.18, 0);
    spoolBracket.rotation.z = Math.PI * 0.5;
    elbowGroup.add(spoolBracket);

    const wireSpool = new THREE.Mesh(
      new THREE.CylinderGeometry(0.115, 0.115, 0.085, 24),
      spoolMat
    );
    wireSpool.rotation.x = Math.PI * 0.5;
    wireSpool.position.set(-0.38, 0.24, 0);
    elbowGroup.add(wireSpool);

    for (const zRim of [-0.046, 0.046]) {
      const clearRim = new THREE.Mesh(
        new THREE.CylinderGeometry(0.13, 0.13, 0.006, 24),
        this.brushedAluminumMat
      );
      clearRim.rotation.x = Math.PI * 0.5;
      clearRim.position.set(-0.38, 0.24, zRim);
      elbowGroup.add(clearRim);
    }

    // Hollow-Wrist Forearm + Curved Brass Swan-Neck MIG Welding Torch!
    const hollowForearm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.062, 0.078, 0.68, 18),
      this.yaskawaCyanBlueMat
    );
    hollowForearm.rotation.z = Math.PI * 0.5;
    hollowForearm.position.set(0.34, 0.11, 0);
    elbowGroup.add(hollowForearm);

    const torchWrist = new THREE.Group();
    torchWrist.position.set(0.7, 0.11, 0);
    elbowGroup.add(torchWrist);

    torchWrist.add(this.createHarmonicServoJoint(0.062, 0.11, 8, this.gunmetalCastMat));

    // Shock-sensor collision clutch + curved brass swan-neck torch + copper gas nozzle!
    const clutchMount = new THREE.Mesh(
      new THREE.CylinderGeometry(0.048, 0.052, 0.08, 14),
      this.stealthCharcoalMat
    );
    clutchMount.rotation.z = Math.PI * 0.5;
    clutchMount.position.x = 0.06;
    torchWrist.add(clutchMount);

    const swanNeck = this.createTubeConduit(
      [
        new THREE.Vector3(0.09, 0, 0),
        new THREE.Vector3(0.2, -0.03, 0),
        new THREE.Vector3(0.28, -0.14, 0),
      ],
      0.015,
      this.brassManifoldMat
    );
    torchWrist.add(swanNeck);

    const gasNozzle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.022, 0.075, 14),
      this.electrodeCopperMat
    );
    gasNozzle.position.set(0.3, -0.18, 0);
    gasNozzle.rotation.z = 0.48;
    torchWrist.add(gasNozzle);

    // Blazing Cyan-White MIG Arc Plasma Cone at Torch Tip!
    const migArcPlasma = new THREE.Mesh(
      new THREE.ConeGeometry(0.038, 0.095, 14),
      this.weldArcPlasmaEmitMat
    );
    migArcPlasma.position.set(0.33, -0.23, 0);
    migArcPlasma.rotation.z = 0.48;
    torchWrist.add(migArcPlasma);

    // 3. 2-Axis Headstock/Tailstock Tilt-Rotate Welding Positioner + Clamped Turbine Weldment (+X)
    const posStand = new THREE.Group();
    posStand.position.set(0.56, floorY + 0.08, 0);
    root.add(posStand);

    for (const zPost of [-0.42, 0.42]) {
      const trunnionCol = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.54, 0.14),
        this.yaskawaCyanBlueMat
      );
      trunnionCol.position.set(0, 0.27, zPost);
      posStand.add(trunnionCol);

      const postGusset = this.createBoltedGussetBracket(0.12, 0.11, this.brushedAluminumMat);
      postGusset.position.set(-0.11, 0, zPost);
      postGusset.rotation.y = Math.PI;
      posStand.add(postGusset);
    }

    const tiltCradle = new THREE.Group();
    tiltCradle.position.set(0, 0.46, 0);
    posStand.add(tiltCradle);

    tiltCradle.add(this.createHarmonicServoJoint(0.11, 0.88, 10, this.gunmetalCastMat));

    const cradleBeam = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.08, 0.72),
      this.stealthCharcoalMat
    );
    cradleBeam.position.y = -0.12;
    tiltCradle.add(cradleBeam);

    // Rotary faceplate jig table + 4 crimson pneumatic toggle clamps + turbine weldment!
    const rotaryPlatter = new THREE.Group();
    rotaryPlatter.position.y = -0.04;
    tiltCradle.add(rotaryPlatter);

    const jigDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.34, 0.34, 0.04, 28),
      this.brushedAluminumMat
    );
    rotaryPlatter.add(jigDisc);

    // 4 Red Bolted Pneumatic Toggle-Clamp Fixtures gripping the workpiece!
    for (let c = 0; c < 4; c++) {
      const ca = (c / 4) * Math.PI * 2 + Math.PI * 0.25;
      const clampBrk = this.createTwinEarClevisBracket(0.065, 0.065, 0.055, this.crimsonClampMat);
      clampBrk.position.set(Math.cos(ca) * 0.27, 0.02, Math.sin(ca) * 0.27);
      clampBrk.rotation.y = -ca;
      rotaryPlatter.add(clampBrk);
    }

    // Steel Turbine/Gearbox Weldment with Glowing Molten Orange Weld Seam!
    const weldmentHub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.19, 0.22, 0.22, 24),
      this.gunmetalCastMat
    );
    weldmentHub.position.y = 0.13;
    rotaryPlatter.add(weldmentHub);

    const glowingWeldBead = new THREE.Mesh(
      new THREE.TorusGeometry(0.194, 0.011, 8, 28, Math.PI * 1.35),
      this.weldSparkAmberEmitMat
    );
    glowingWeldBead.rotation.x = Math.PI * 0.5;
    glowingWeldBead.position.y = 0.22;
    rotaryPlatter.add(glowingWeldBead);

    return (deploy: number, t: number) => {
      // Positioner tilts toward robot and continuously rotates workpiece under the torch!
      tiltCradle.rotation.z = THREE.MathUtils.lerp(0.28, 0.52, deploy);
      rotaryPlatter.rotation.y = t * 0.85 + deploy * 2.2;
      wireSpool.rotation.z = t * 1.8;

      // Robot tracks smoothly along circular seam
      const weave = Math.sin(t * 4.5) * 0.05;
      robotWaist.rotation.y = weave * 1.4;
      lowerArm.rotation.z = THREE.MathUtils.lerp(-0.26, -0.44, deploy) + weave * 0.4;
      elbowGroup.rotation.z = THREE.MathUtils.lerp(0.18, 0.34, deploy);
      torchWrist.rotation.z = -0.25;

      const arcPulse = 0.82 + Math.sin(t * 42.0) * 0.26;
      migArcPlasma.scale.setScalar(arcPulse);
    };
  }

  // ===========================================================================
  // #03 — OVERHEAD 7-AXIS LINEAR-RAIL INVERTED WELDING & RIVETING ROBOT (OVR-7X)
  // ===========================================================================
  private buildOverheadRailRobotArm(root: THREE.Group): (deploy: number, t: number) => void {
    const railY = 1.08;
    const trackLen = 3.35;
    const railStencilMat = new THREE.MeshStandardMaterial({
      map: this.overheadRailStencilMap,
      roughness: 0.42,
      metalness: 0.55,
    });

    // 1. 7th-Axis Overhead Linear Box-Beam Track + Bolted Ceiling Hanger Gussets + Hiwin Rails
    const beamGroup = new THREE.Group();
    beamGroup.position.y = railY;
    root.add(beamGroup);

    const boxBeam = new THREE.Mesh(
      new THREE.BoxGeometry(trackLen, 0.28, 0.54),
      railStencilMat
    );
    beamGroup.add(boxBeam);

    // 3 Pairs of Heavy Bolted Ceiling Hanger Stanchions with Gusset Brackets!
    for (const xHang of [-1.35, 0, 1.35]) {
      const topPlate = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.032, 0.72),
        this.brushedAluminumMat
      );
      topPlate.position.set(xHang, 0.28, 0);
      beamGroup.add(topPlate);

      const post = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.26, 0.44),
        this.gunmetalCastMat
      );
      post.position.set(xHang, 0.16, 0);
      beamGroup.add(post);

      for (const zG of [-0.24, 0.24]) {
        const gus = this.createBoltedGussetBracket(0.12, 0.08, this.brushedAluminumMat);
        gus.position.set(xHang + 0.07, 0.14, zG);
        beamGroup.add(gus);
      }
    }

    // Twin Precision Ground Chrome Linear Profile Rails + Helical Rack Strip on Underside!
    for (const zRail of [-0.19, 0.19]) {
      const profileRail = new THREE.Mesh(
        new THREE.BoxGeometry(trackLen - 0.12, 0.036, 0.042),
        this.hardChromeMat
      );
      profileRail.position.set(0, -0.158, zRail);
      beamGroup.add(profileRail);
    }
    const helicalRack = new THREE.Mesh(
      new THREE.BoxGeometry(trackLen - 0.16, 0.028, 0.045),
      this.brassManifoldMat
    );
    helicalRack.position.set(0, -0.152, 0);
    beamGroup.add(helicalRack);

    // End hydraulic rail bump-stops
    for (const xStop of [-trackLen * 0.5 + 0.05, trackLen * 0.5 - 0.05]) {
      const buffer = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.16, 0.58),
        this.crimsonClampMat
      );
      buffer.position.set(xStop, -0.1, 0);
      beamGroup.add(buffer);
    }

    // 2. Translating 4-Block Linear Saddle + Rolling Caterpillar E-Chain Loop!
    const carriageGroup = new THREE.Group();
    carriageGroup.position.y = railY - 0.22;
    root.add(carriageGroup);

    const saddlePlate = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.065, 0.58),
      this.gunmetalCastMat
    );
    carriageGroup.add(saddlePlate);

    // 4 Red/Anodized Hiwin Linear Bearing Runner Blocks bolted to saddlePlate!
    for (const bx of [-0.24, 0.24]) {
      for (const bz of [-0.19, 0.19]) {
        const block = new THREE.Mesh(
          new THREE.BoxGeometry(0.13, 0.055, 0.085),
          this.crimsonClampMat
        );
        block.position.set(bx, 0.055, bz);
        carriageGroup.add(block);
      }
    }

    // 7th-axis Rack-and-Pinion Servo Drive Motor on side of saddle
    const axis7Servo = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068, 0.068, 0.24, 16),
      this.stealthCharcoalMat
    );
    axis7Servo.position.set(-0.22, 0.12, 0.34);
    carriageGroup.add(axis7Servo);

    // Rolling Caterpillar Energy Drag-Chain (e-chain) looping between beam & saddle!
    const eChainLoopGroup = new THREE.Group();
    eChainLoopGroup.position.set(0.36, 0.18, -0.32);
    const upperTrack = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.042, 0.075),
      this.stealthCharcoalMat
    );
    upperTrack.position.set(0.45, 0.08, 0);
    eChainLoopGroup.add(upperTrack);
    const uBend = new THREE.Mesh(
      new THREE.TorusGeometry(0.08, 0.024, 8, 16, Math.PI),
      this.stealthCharcoalMat
    );
    uBend.rotation.z = -Math.PI * 0.5;
    uBend.position.set(0.92, 0, 0);
    eChainLoopGroup.add(uBend);
    const lowerTrack = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.042, 0.075),
      this.stealthCharcoalMat
    );
    lowerTrack.position.set(0.45, -0.08, 0);
    eChainLoopGroup.add(lowerTrack);
    carriageGroup.add(eChainLoopGroup);

    // 3. Inverted 6-Axis Industrial Robot Hanging Upside-Down + Tie-Rod Counterbalance!
    const invTurret = new THREE.Group();
    invTurret.position.y = -0.04;
    carriageGroup.add(invTurret);

    const turretBell = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.2, 0.24, 24),
      this.fanucYellowMat
    );
    turretBell.position.y = -0.12;
    invTurret.add(turretBell);

    const j2InvJoint = this.createHarmonicServoJoint(0.135, 0.3, 10, this.stealthCharcoalMat);
    j2InvJoint.position.set(0.08, -0.26, 0);
    invTurret.add(j2InvJoint);

    const invUpperArm = new THREE.Group();
    invUpperArm.position.set(0.08, -0.26, 0);
    invTurret.add(invUpperArm);

    for (const zS of [-0.12, 0.12]) {
      const cheekArm = new THREE.Mesh(
        new THREE.BoxGeometry(0.19, 0.82, 0.055),
        this.fanucYellowMat
      );
      cheekArm.position.set(0, -0.39, zS);
      invUpperArm.add(cheekArm);
    }

    const invCounterCyl = this.createTieRodCylinder(0.042, 0.34, 0.36, this.stealthCharcoalMat);
    invTurret.add(invCounterCyl.group);

    const invElbow = new THREE.Group();
    invElbow.position.set(0, -0.78, 0);
    invUpperArm.add(invElbow);

    invElbow.add(this.createHarmonicServoJoint(0.105, 0.24, 8, this.stealthCharcoalMat));

    const invForearm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.062, 0.076, 0.68, 18),
      this.fanucYellowMat
    );
    invForearm.rotation.z = Math.PI * 0.5;
    invForearm.position.set(0.34, -0.09, 0);
    invElbow.add(invForearm);

    const invDressHose = this.createTubeConduit(
      [
        new THREE.Vector3(-0.12, -0.18, 0.09),
        new THREE.Vector3(0.22, -0.28, 0.11),
        new THREE.Vector3(0.58, -0.18, 0.06),
      ],
      0.02
    );
    invElbow.add(invDressHose);

    // 4. Dual-Laser Optical Seam-Tracking Hybrid Weld & Self-Piercing Rivet Head!
    const laserHead = new THREE.Group();
    laserHead.position.set(0.7, -0.09, 0);
    invElbow.add(laserHead);

    laserHead.add(this.createHarmonicServoJoint(0.068, 0.13, 8, this.gunmetalCastMat));

    const opticBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.2, 0.24, 0.16),
      this.stealthCharcoalMat
    );
    opticBody.position.set(0.14, -0.06, 0);
    laserHead.add(opticBody);

    // Bolted Twin-Ear Clevis mounting optical triangulation scanner pod
    const scannerClevis = this.createTwinEarClevisBracket(0.06, 0.055, 0.06, this.brushedAluminumMat);
    scannerClevis.rotation.z = -Math.PI * 0.5;
    scannerClevis.position.set(0.24, -0.02, 0);
    laserHead.add(scannerClevis);

    const copperFocusCone = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.012, 0.14, 16),
      this.electrodeCopperMat
    );
    copperFocusCone.position.set(0.14, -0.24, 0);
    laserHead.add(copperFocusCone);

    // Twin Ruby-Red Optical Seam-Tracking Laser Fan Planes + Plasma Spot!
    for (const xScan of [0.09, 0.19]) {
      const scanFan = new THREE.Mesh(
        new THREE.ConeGeometry(0.09, 0.24, 3),
        this.laserScanRedEmitMat
      );
      scanFan.position.set(xScan, -0.4, 0);
      laserHead.add(scanFan);
    }

    const laserPlasma = new THREE.Mesh(
      new THREE.SphereGeometry(0.028, 12, 12),
      this.weldArcPlasmaEmitMat
    );
    laserPlasma.position.set(0.14, -0.34, 0);
    laserHead.add(laserPlasma);

    return (deploy: number, t: number) => {
      // 7th-axis linear travel along overhead box beam!
      const slideX = THREE.MathUtils.lerp(-0.68, 0.62, deploy) + Math.sin(t * 0.7) * 0.18;
      carriageGroup.position.x = slideX;

      invTurret.rotation.y = Math.sin(t * 0.55) * 0.45;
      const uAng = THREE.MathUtils.lerp(-0.32, 0.22, deploy);
      invUpperArm.rotation.z = uAng;
      invElbow.rotation.z = THREE.MathUtils.lerp(0.38, -0.16, deploy);
      laserHead.rotation.z = THREE.MathUtils.lerp(-0.12, -0.28, deploy);

      const pTop = new THREE.Vector3(-0.18, -0.16, 0);
      const pArm = new THREE.Vector3(-0.12, -0.32, 0)
        .applyAxisAngle(new THREE.Vector3(0, 0, 1), uAng)
        .add(invUpperArm.position);
      this.updateTieRodCylinder(invCounterCyl, pTop, pArm);

      laserPlasma.scale.setScalar(0.85 + Math.sin(t * 36.0) * 0.24);
    };
  }

  // ===========================================================================
  // #04 — OVERHEAD DUAL-BRIDGE XYZ CARTESIAN CNC GANTRY ROBOT (CNC-XYZ)
  // ===========================================================================
  private buildOverheadCartesianGantryRobot(root: THREE.Group): (deploy: number, t: number) => void {
    const portalY = 1.06;
    const xSpan = 3.15;
    const zSpan = 1.68;

    const bridgeMat = new THREE.MeshStandardMaterial({
      map: this.cncBridgeStencilMap,
      roughness: 0.3,
      metalness: 0.78,
    });

    // 1. Twin Parallel X-Axis Overhead Box Rails + Bolted Cross-Header Gusset Frames!
    const portalFrame = new THREE.Group();
    portalFrame.position.y = portalY;
    root.add(portalFrame);

    for (const zSide of [-1, 1]) {
      const zPos = zSide * (zSpan * 0.5);
      const xBeam = new THREE.Mesh(
        new THREE.BoxGeometry(xSpan, 0.2, 0.18),
        this.gunmetalCastMat
      );
      xBeam.position.z = zPos;
      portalFrame.add(xBeam);

      // Top precision linear rail + stainless ball-screw shaft
      const linRail = new THREE.Mesh(
        new THREE.BoxGeometry(xSpan - 0.1, 0.028, 0.036),
        this.hardChromeMat
      );
      linRail.position.set(0, 0.114, zPos);
      portalFrame.add(linRail);

      // End synchronous AC servo motors
      const xServo = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.055, 0.22, 14),
        this.stealthCharcoalMat
      );
      xServo.rotation.z = Math.PI * 0.5;
      xServo.position.set(-xSpan * 0.5 - 0.11, 0.04, zPos);
      portalFrame.add(xServo);
    }

    // End Tie-Headers with Bolted L-Gusset Brackets!
    for (const xEnd of [-xSpan * 0.5 + 0.09, xSpan * 0.5 - 0.09]) {
      const tieBeam = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.16, zSpan - 0.18),
        this.stealthCharcoalMat
      );
      tieBeam.position.x = xEnd;
      portalFrame.add(tieBeam);

      for (const zSide of [-1, 1]) {
        const gus = this.createBoltedGussetBracket(0.14, 0.09, this.brushedAluminumMat);
        gus.rotation.x = Math.PI * 0.5;
        gus.position.set(
          xEnd < 0 ? xEnd + 0.08 : xEnd - 0.08,
          0.08,
          zSide * (zSpan * 0.5 - 0.09)
        );
        if (xEnd > 0) gus.rotation.z = Math.PI;
        portalFrame.add(gus);
      }
    }

    // 2. Translating Y-Axis Cross-Bridge Carriage (moves along X)
    const yBridgeGroup = new THREE.Group();
    yBridgeGroup.position.y = portalY + 0.18;
    root.add(yBridgeGroup);

    for (const zSide of [-1, 1]) {
      const endTruck = new THREE.Mesh(
        new THREE.BoxGeometry(0.38, 0.12, 0.24),
        this.yaskawaCyanBlueMat
      );
      endTruck.position.set(0, -0.02, zSide * (zSpan * 0.5));
      yBridgeGroup.add(endTruck);
    }

    const crossGirder = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.22, zSpan + 0.16),
      bridgeMat
    );
    crossGirder.position.y = 0.08;
    yBridgeGroup.add(crossGirder);

    for (const xRail of [-0.128, 0.128]) {
      const yLinRail = new THREE.Mesh(
        new THREE.BoxGeometry(0.022, 0.032, zSpan - 0.1),
        this.hardChromeMat
      );
      yLinRail.position.set(xRail, 0.08, 0);
      yBridgeGroup.add(yLinRail);
    }

    // 3. Translating Z-Axis Saddle (moves along Z) + Ball-Screw Telescoping Vertical Mast!
    const zSaddleGroup = new THREE.Group();
    yBridgeGroup.add(zSaddleGroup);

    const zCarriageBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.34, 0.32, 0.34),
      this.stealthCharcoalMat
    );
    zCarriageBox.position.y = 0.08;
    zSaddleGroup.add(zCarriageBox);

    const zTopServo = new THREE.Mesh(
      new THREE.CylinderGeometry(0.062, 0.062, 0.24, 16),
      this.yaskawaCyanBlueMat
    );
    zTopServo.position.y = 0.36;
    zSaddleGroup.add(zTopServo);

    // Telescoping Z-Mast Group (moves vertically along Y!)
    const zMastGroup = new THREE.Group();
    zSaddleGroup.add(zMastGroup);

    const mastColumn = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 1.48, 0.14),
      this.brushedAluminumMat
    );
    mastColumn.position.y = 0.22;
    zMastGroup.add(mastColumn);

    const ballScrewRod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.022, 1.46, 12),
      this.hardChromeMat
    );
    ballScrewRod.position.set(0.09, 0.22, 0);
    zMastGroup.add(ballScrewRod);

    // Vertical Z-axis drag-chain along mast
    const zDragChain = new THREE.Mesh(
      new THREE.BoxGeometry(0.042, 1.38, 0.065),
      this.stealthCharcoalMat
    );
    zDragChain.position.set(-0.098, 0.22, 0);
    zMastGroup.add(zDragChain);

    // 4. Bottom 2-Axis Rotary Gimbal Wrist + 4-Jaw Tie-Rod Gripper + Vacuum Suction Cups!
    const gimbalWrist = new THREE.Group();
    gimbalWrist.position.y = -0.54;
    zMastGroup.add(gimbalWrist);

    const cAxisCollar = this.createHarmonicServoJoint(0.095, 0.1, 8, this.gunmetalCastMat);
    cAxisCollar.rotation.x = Math.PI * 0.5;
    gimbalWrist.add(cAxisCollar);

    const spreaderCross = new THREE.Group();
    spreaderCross.position.y = -0.11;
    gimbalWrist.add(spreaderCross);

    const manifoldHub = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.09, 0.28),
      this.yaskawaCyanBlueMat
    );
    spreaderCross.add(manifoldHub);

    for (let armIdx = 0; armIdx < 4; armIdx++) {
      const ang = (armIdx / 4) * Math.PI * 2 + Math.PI * 0.25;
      const armBranch = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.055, 0.065),
        this.brushedAluminumMat
      );
      armBranch.position.set(Math.cos(ang) * 0.22, 0, Math.sin(ang) * 0.22);
      armBranch.rotation.y = -ang;
      spreaderCross.add(armBranch);

      // Ribbed bellows vacuum suction cup + brass pneumatic stem under each arm!
      const vacStem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.014, 0.014, 0.09, 10),
        this.brassManifoldMat
      );
      vacStem.position.set(Math.cos(ang) * 0.28, -0.065, Math.sin(ang) * 0.28);
      spreaderCross.add(vacStem);

      const suctionCup = new THREE.Mesh(
        new THREE.CylinderGeometry(0.032, 0.058, 0.042, 16),
        this.wiperTealMat
      );
      suctionCup.position.set(Math.cos(ang) * 0.28, -0.125, Math.sin(ang) * 0.28);
      spreaderCross.add(suctionCup);
    }

    // 4 Articulated Mechanical Retention Jaws with Tie-Rod Pneumatic Clamp Cylinders!
    const cncJaws: Array<{ jaw: THREE.Group; cyl: TieRodCylinderRef; sign: number; axis: 'x' | 'z' }> = [];
    for (const axis of ['x', 'z'] as const) {
      for (const sign of [-1, 1]) {
        const clevis = this.createTwinEarClevisBracket(0.065, 0.055, 0.065, this.gunmetalCastMat);
        clevis.rotation.z = Math.PI;
        if (axis === 'x') {
          clevis.position.set(sign * 0.34, -0.025, 0);
        } else {
          clevis.rotation.y = Math.PI * 0.5;
          clevis.position.set(0, -0.025, sign * 0.34);
        }
        spreaderCross.add(clevis);

        const jaw = new THREE.Group();
        jaw.position.set(
          axis === 'x' ? sign * 0.36 : 0,
          -0.075,
          axis === 'z' ? sign * 0.36 : 0
        );
        if (axis === 'z') jaw.rotation.y = Math.PI * 0.5;

        const jawArm = new THREE.Mesh(
          new THREE.BoxGeometry(0.042, 0.18, 0.058),
          this.fanucYellowMat
        );
        jawArm.position.set(sign * 0.015, -0.08, 0);
        jaw.add(jawArm);

        const inwardTooth = new THREE.Mesh(
          new THREE.BoxGeometry(0.065, 0.032, 0.062),
          this.stealthCharcoalMat
        );
        inwardTooth.position.set(-sign * 0.022, -0.165, 0);
        jaw.add(inwardTooth);

        spreaderCross.add(jaw);

        const cyl = this.createTieRodCylinder(0.014, 0.09, 0.1, this.crimsonClampMat);
        spreaderCross.add(cyl.group);
        cncJaws.push({ jaw, cyl, sign, axis });
      }
    }

    return (deploy: number, t: number) => {
      yBridgeGroup.position.x = THREE.MathUtils.lerp(-0.72, 0.72, deploy);
      zSaddleGroup.position.z = Math.sin(t * 0.75) * 0.42;
      zMastGroup.position.y = THREE.MathUtils.lerp(-0.08, -0.62, deploy);
      gimbalWrist.rotation.y = Math.sin(t * 0.5) * 0.45;

      const jawTilt = Math.sin(deploy * Math.PI) * 0.28;
      for (const cj of cncJaws) {
        cj.jaw.rotation.z = cj.sign * jawTilt;
        const pHub =
          cj.axis === 'x'
            ? new THREE.Vector3(cj.sign * 0.16, 0.04, 0)
            : new THREE.Vector3(0, 0.04, cj.sign * 0.16);
        const pJaw =
          cj.axis === 'x'
            ? new THREE.Vector3(cj.sign * (0.36 + Math.sin(jawTilt) * 0.08), -0.14, 0)
            : new THREE.Vector3(0, -0.14, cj.sign * (0.36 + Math.sin(jawTilt) * 0.08));
        this.updateTieRodCylinder(cj.cyl, pHub, pJaw);
      }
    };
  }

  // ===========================================================================
  // #05 — HEAVY FOUNDRY PARALLEL-LINK FORGING MANIPULATOR ROBOT (FND-900)
  // ===========================================================================
  private buildFoundryForgingManipulatorRobot(root: THREE.Group): (deploy: number, t: number) => void {
    const floorY = -1.28;
    const forgeArmorMat = new THREE.MeshStandardMaterial({
      map: this.foundryHeatStencilMap,
      roughness: 0.38,
      metalness: 0.34,
    });

    // 1. 16-Bolt Heavy Cast-Iron Foundry Pedestal + Slewing Turret
    const baseGroup = new THREE.Group();
    baseGroup.position.set(-0.46, floorY, 0);
    root.add(baseGroup);

    const floorRing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.48, 0.52, 0.08, 28),
      this.stealthCharcoalMat
    );
    floorRing.position.y = 0.04;
    baseGroup.add(floorRing);

    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const b = this.makeHexBolt(0.011, 0.015);
      b.position.set(Math.cos(a) * 0.44, 0.08, Math.sin(a) * 0.44);
      baseGroup.add(b);
    }

    const pedestalDrum = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.42, 0.24, 28),
      this.gunmetalCastMat
    );
    pedestalDrum.position.y = 0.2;
    baseGroup.add(pedestalDrum);

    const turret = new THREE.Group();
    turret.position.set(-0.46, floorY + 0.32, 0);
    root.add(turret);

    const turretCast = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.28, 0.56),
      forgeArmorMat
    );
    turretCast.position.set(-0.08, 0.14, 0);
    turret.add(turretCast);

    // Rear heavy cast-iron counterweight slab
    const rearBallast = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.42, 0.62),
      this.stealthCharcoalMat
    );
    rearBallast.position.set(-0.52, 0.24, 0);
    turret.add(rearBallast);

    // 2. True 4-Bar Parallelogram Linkage + Twin Tie-Rod Hydraulic Lift Cylinders!
    const mainPivotPos = new THREE.Vector3(0.08, 0.28, 0);
    turret.add(
      (() => {
        const j = this.createHarmonicServoJoint(0.14, 0.44, 12, this.stealthCharcoalMat);
        j.position.copy(mainPivotPos);
        return j;
      })()
    );

    const lowerLinkArm = new THREE.Group();
    lowerLinkArm.position.copy(mainPivotPos);
    turret.add(lowerLinkArm);

    const linkLen = 0.92;
    for (const zS of [-0.15, 0.15]) {
      const beam = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, linkLen, 0.068),
        forgeArmorMat
      );
      beam.position.set(0, linkLen * 0.5, zS);
      lowerLinkArm.add(beam);
    }

    // Parallel rear tie-rod bar with bolted twin-ear clevis bearings (keeps elbow level!)
    const rearParallelBar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.026, 0.026, 1.0, 12),
      this.brushedAluminumMat
    );
    turret.add(rearParallelBar);

    // Twin Tie-Rod Hydraulic Lift Rams flanking turret!
    const liftRams: Array<{ cyl: TieRodCylinderRef; zPos: number }> = [];
    for (const zRam of [-0.26, 0.26]) {
      const baseClevis = this.createTwinEarClevisBracket(0.085, 0.075, 0.08, this.brushedAluminumMat);
      baseClevis.position.set(0.24, 0.14, zRam);
      turret.add(baseClevis);

      const cyl = this.createTieRodCylinder(0.038, 0.44, 0.48, this.crimsonClampMat);
      turret.add(cyl.group);
      liftRams.push({ cyl, zPos: zRam });
    }

    // 3. Level-Maintained Forearm Triangle + Aluminized Radiant-Heat Shield + Forging Lance!
    const elbowTriangle = new THREE.Group();
    elbowTriangle.position.set(0, linkLen, 0);
    lowerLinkArm.add(elbowTriangle);

    elbowTriangle.add(this.createHarmonicServoJoint(0.115, 0.38, 10, this.stealthCharcoalMat));

    // Extended heat-shielded forging lance (+X)
    const lanceHousing = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.22, 0.24),
      forgeArmorMat
    );
    lanceHousing.position.set(0.26, 0.06, 0);
    elbowTriangle.add(lanceHousing);

    // Brushed-silver aluminized radiant heat shield baffle near hot zone!
    const heatBaffle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.24, 0.035, 20),
      this.brushedAluminumMat
    );
    heatBaffle.rotation.z = Math.PI * 0.5;
    heatBaffle.position.set(0.72, 0.06, 0);
    elbowTriangle.add(heatBaffle);

    const rotaryLance = new THREE.Group();
    rotaryLance.position.set(0.74, 0.06, 0);
    elbowTriangle.add(rotaryLance);

    const lanceShaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068, 0.078, 0.56, 18),
      this.gunmetalCastMat
    );
    lanceShaft.rotation.z = Math.PI * 0.5;
    lanceShaft.position.x = 0.28;
    rotaryLance.add(lanceShaft);

    // Tie-rod hydraulic tong-actuation cylinder mounted atop rotaryLance
    const tongCyl = this.createTieRodCylinder(0.028, 0.26, 0.28, this.stealthCharcoalMat);
    this.updateTieRodCylinder(
      tongCyl,
      new THREE.Vector3(0.08, 0.12, 0),
      new THREE.Vector3(0.46, 0.12, 0)
    );
    rotaryLance.add(tongCyl.group);

    // 4. 3-Jaw Articulated Forged-Steel Ingot Tongs + Glowing 1,150°C Molten Forged Billet!
    const tongHead = new THREE.Group();
    tongHead.position.x = 0.58;
    rotaryLance.add(tongHead);

    const tongCollar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.1, 0.09, 18),
      this.brushedAluminumMat
    );
    tongCollar.rotation.z = Math.PI * 0.5;
    tongHead.add(tongCollar);

    const tongJaws: THREE.Group[] = [];
    for (let j = 0; j < 3; j++) {
      const ang = (j / 3) * Math.PI * 2;
      const jawAnchor = new THREE.Group();
      jawAnchor.rotation.x = ang;
      tongHead.add(jawAnchor);

      const clevis = this.createTwinEarClevisBracket(0.065, 0.055, 0.06, this.gunmetalCastMat);
      clevis.position.set(0.02, 0.1, 0);
      jawAnchor.add(clevis);

      const jawPivot = new THREE.Group();
      jawPivot.position.set(0.04, 0.14, 0);
      jawAnchor.add(jawPivot);

      const fingerProx = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.038, 0.046),
        this.gunmetalCastMat
      );
      fingerProx.position.set(0.12, 0.02, 0);
      fingerProx.rotation.z = 0.18;
      jawPivot.add(fingerProx);

      const fingerClaw = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 0.042, 0.052),
        this.stealthCharcoalMat
      );
      fingerClaw.position.set(0.25, -0.025, 0);
      fingerClaw.rotation.z = -0.68;
      jawPivot.add(fingerClaw);

      tongJaws.push(jawPivot);
    }

    // Glowing Red-Hot 1,150°C Forged Steel Gear Blank Clamped in the 3 Tongs!
    const hotBilletGroup = new THREE.Group();
    hotBilletGroup.position.x = 0.24;
    tongHead.add(hotBilletGroup);

    const billetCore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.14, 0.16, 20),
      this.moltenBilletEmitMat
    );
    billetCore.rotation.z = Math.PI * 0.5;
    hotBilletGroup.add(billetCore);

    const billetRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.14, 0.022, 10, 20),
      this.weldSparkAmberEmitMat
    );
    billetRim.rotation.y = Math.PI * 0.5;
    hotBilletGroup.add(billetRim);

    return (deploy: number, t: number) => {
      turret.rotation.y = Math.sin(t * 0.42) * 0.34;
      const lean = THREE.MathUtils.lerp(0.12, -0.38, deploy);
      lowerLinkArm.rotation.z = lean;
      // 4-bar parallelogram keeps elbowTriangle horizontal!
      elbowTriangle.rotation.z = -lean + THREE.MathUtils.lerp(-0.08, 0.08, deploy);
      rotaryLance.rotation.x = t * 0.9;

      // Update rear parallelogram tie-rod bar
      const pBotRear = new THREE.Vector3(-0.14, 0.28, 0);
      const pTopRear = new THREE.Vector3(0, linkLen, 0)
        .applyAxisAngle(new THREE.Vector3(0, 0, 1), lean)
        .add(mainPivotPos)
        .add(new THREE.Vector3(-0.22, 0, 0));
      const dBar = pTopRear.clone().sub(pBotRear);
      rearParallelBar.scale.set(1, dBar.length(), 1);
      rearParallelBar.position.copy(pBotRear).addScaledVector(dBar, 0.5);
      rearParallelBar.quaternion.setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        dBar.normalize()
      );

      // Update twin tie-rod hydraulic lift rams
      for (const lr of liftRams) {
        const pBase = new THREE.Vector3(0.24, 0.2, lr.zPos);
        const pArm = new THREE.Vector3(0.09, 0.56, lr.zPos)
          .applyAxisAngle(new THREE.Vector3(0, 0, 1), lean)
          .add(mainPivotPos);
        this.updateTieRodCylinder(lr.cyl, pBase, pArm);
      }

      // Tong grip modulation + molten heat shimmer
      const grip = Math.sin(deploy * Math.PI) * 0.08;
      for (const tj of tongJaws) {
        tj.rotation.z = -0.05 + grip;
      }
      this.moltenBilletEmitMat.emissiveIntensity = 3.0 + Math.sin(t * 5.0) * 0.55;
    };
  }

  // ===========================================================================
  // PROCEDURAL ROBOTICS STENCIL & UMBILICAL TEXTURES
  // ===========================================================================
  private makeIndustrialLabelTexture(
    bgHex: string,
    fgHex: string,
    codeText: string,
    subText: string
  ): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 192;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, 512, 192);

    ctx.strokeStyle = fgHex;
    ctx.lineWidth = 5;
    ctx.strokeRect(8, 8, 496, 176);

    ctx.fillStyle = fgHex;
    ctx.font = '900 54px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(codeText, 256, 98);
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText(subText, 256, 142);

    const tex = new THREE.CanvasTexture(c);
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
