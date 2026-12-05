import * as THREE from 'three';

export type MegaFoundryPropId =
  | 'MONORAIL_MOLTEN_POURING_LADLE'
  | 'REFRACTORY_CASCADE_LAUNDER_CHUTE'
  | 'ORE_FLUX_CHARGING_HOPPER_BRIDGE'
  | 'MEGA_LADLE_FOUNDRY_BAY_SLICE'
  | 'DIAGONAL_HYDRAULIC_BILLET_BOOM'
  | 'PINCH_ROLL_WITHDRAWAL_STAND_LINE'
  | 'INCANDESCENT_BILLET_ROLLER_BED_AND_COOLING_SKID'
  | 'MULTI_STRAND_CASTER_MEGA_BAY';

export interface MegaFoundryPropSpec {
  id: MegaFoundryPropId;
  index: number; // 1..8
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

export interface BuiltMegaFoundryProp {
  id: MegaFoundryPropId;
  spec: MegaFoundryPropSpec;
  root: THREE.Group;
  /** Live actuation callback: deploy in [0..1], timeSec in seconds */
  updateKinematics: (deploy: number, timeSec: number) => void;
}

export const MEGA_FOUNDRY_PROP_CATALOG: MegaFoundryPropSpec[] = [
  {
    id: 'MONORAIL_MOLTEN_POURING_LADLE',
    index: 1,
    code: 'FDY-LDL',
    name: 'Overhead Monorail J-Hook Tilting Molten Steel Ladle',
    category: 'Mega-Factory #1 · Illuminated Monorail, Forged J-Bails & 3D Chain Tilt',
    summary:
      'Cambered overhead monorail girder with warm linear guide strips, motorized bogies, sculpted forged J-hook trunnion bails with safety keeper chains, riveted bronze-patina tapered crucible ladle, 3D interlocked tipping chain, and live parabolic molten pour stream.',
    defaultCamDist: 3.95,
    defaultCamPitch: 0.14,
    defaultCamYaw: -0.58,
    targetOffsetY: 0.08,
    floorY: -1.75,
  },
  {
    id: 'REFRACTORY_CASCADE_LAUNDER_CHUTE',
    index: 2,
    code: 'FDY-LND',
    name: 'Horseshoe Refractory Tundish & Cliff-Edge Molten Cascade Chute',
    category: 'Mega-Factory #1 · Superheated Pouring Basin, Ribbed Spillway & Catwalk',
    summary:
      'Thick-walled horseshoe refractory pouring basin with glowing slag-line rim, grated throat maintenance bridge, 55° ribbed cliff-edge molten cascade launder chute with twin incandescent lava ribbons, and cantilevered operator observation deck.',
    defaultCamDist: 4.35,
    defaultCamPitch: 0.24,
    defaultCamYaw: -0.52,
    targetOffsetY: -0.05,
    floorY: -1.65,
  },
  {
    id: 'ORE_FLUX_CHARGING_HOPPER_BRIDGE',
    index: 3,
    code: 'FDY-HPR',
    name: 'Trussed Ore-Charging Hopper Bridge & Blast-Furnace Bulkhead',
    category: 'Mega-Factory #1 · K-Braced Truss Bents, Pyramidal Hoppers & Furnace Ports',
    summary:
      'Inclined K-truss structural support bents, grated charging catwalk, twin pyramidal raw-ore/flux funnels with rack-and-pinion slide gates, and an armored blast-furnace bulkhead with bolted circular hatch, glowing peep-sights & cyan conduit trim.',
    defaultCamDist: 4.75,
    defaultCamPitch: 0.18,
    defaultCamYaw: 0.48,
    targetOffsetY: 0.12,
    floorY: -1.55,
  },
  {
    id: 'MEGA_LADLE_FOUNDRY_BAY_SLICE',
    index: 4,
    code: 'FDY-BAY',
    name: 'Assembled Mega-Foundry #1: Triple-Ladle Monorail & Cascade Hall',
    category: 'Mega-Factory #1 Complete Slice · 3 Pouring Ladles + 3 Tundish Waterfalls',
    summary:
      'Full multi-bay foundry assembly from Reference #1: curved illuminated overhead monorail carrying 3 staggered J-hook pouring ladles pouring parabolic molten gold-white arcs into 3 horseshoe tundishes & cliff-edge cascade chutes beside an operator catwalk.',
    defaultCamDist: 6.25,
    defaultCamPitch: 0.2,
    defaultCamYaw: -0.62,
    targetOffsetY: 0.15,
    floorY: -1.85,
  },
  {
    id: 'DIAGONAL_HYDRAULIC_BILLET_BOOM',
    index: 5,
    code: 'CCM-BOM',
    name: 'Inclined Multi-Pipe Hydraulic Strand Boom & Mill-Green Portal',
    category: 'Mega-Factory #2 · 40° Pipe-Bundled Hydraulic Ram, Blue Head & Catwalk',
    summary:
      'Mill-green wide-flange portal column with cantilevered yellow-railed catwalk supporting a 40°-inclined heavy strand guide & diagonal shear boom with a sculpted cobalt-blue hydraulic trunnion head, 5 strapped manifold pipes, and glowing cast billet.',
    defaultCamDist: 4.15,
    defaultCamPitch: 0.22,
    defaultCamYaw: -0.56,
    targetOffsetY: 0.1,
    floorY: -1.55,
  },
  {
    id: 'PINCH_ROLL_WITHDRAWAL_STAND_LINE',
    index: 6,
    code: 'CCM-PRL',
    name: 'Vertical-Motorized Billet Pinch-Roll Stands & Drooping Hose Header',
    category: 'Mega-Factory #2 · Finned Blue Drive Motors, Water-Cooled Chocks & U-Hoses',
    summary:
      '3 synchronized continuous-caster withdrawal & straightener stands with vertical finned mill-blue electric motors, planetary gearboxes, jackscrew tie-rods, counter-rotating pinch rolls gripping 3 glowing billets, and drooping U-looped header hoses.',
    defaultCamDist: 3.85,
    defaultCamPitch: 0.26,
    defaultCamYaw: -0.54,
    targetOffsetY: -0.05,
    floorY: -1.28,
  },
  {
    id: 'INCANDESCENT_BILLET_ROLLER_BED_AND_COOLING_SKID',
    index: 7,
    code: 'CCM-BED',
    name: 'Glowing Billet Run-Out Roller Table & Blue Gooseneck Cooling Header',
    category: 'Mega-Factory #2 · 1100°C Strand Conveyor Rollers & 180° Gooseneck Trough',
    summary:
      'Multi-strand water-cooled run-out roller table carrying 3 radiant orange-white square billets over glowing under-bed scale troughs, paired with the foreground mill-blue cooling-water header tank & twin 180° U-bend gooseneck supply pipes.',
    defaultCamDist: 4.25,
    defaultCamPitch: 0.3,
    defaultCamYaw: -0.58,
    targetOffsetY: -0.12,
    floorY: -1.22,
  },
  {
    id: 'MULTI_STRAND_CASTER_MEGA_BAY',
    index: 8,
    code: 'CCM-BAY',
    name: 'Assembled Mega-Factory #2: 4-Strand Continuous Billet Caster Hall',
    category: 'Mega-Factory #2 Complete Slice · Portal + 4 Diagonal Booms + Pinch Rolls',
    summary:
      'Complete continuous-casting steelworks hall from Reference #2: mill-green portal & yellow catwalk, 4 parallel pipe-bundled diagonal hydraulic booms, 4 glowing steel strands on motorized roller beds, 4 blue-motor pinch-roll stands, and blue gooseneck header.',
    defaultCamDist: 6.15,
    defaultCamPitch: 0.34,
    defaultCamYaw: -0.6,
    targetOffsetY: 0.08,
    floorY: -1.65,
  },
];

export class MegaFoundryPropsLibrary {
  private disposed = false;
  private emitMicroDetail = true;

  // Shared AAA Metallurgical, Structural & Incandescent Emissive PBR Materials
  private readonly ladleBronzeSteelMat: THREE.MeshStandardMaterial;
  private readonly forgedDarkIronMat: THREE.MeshStandardMaterial;
  private readonly structuralGunmetalMat: THREE.MeshStandardMaterial;
  private readonly refractoryBrickMat: THREE.MeshStandardMaterial;
  private readonly millGreenSteelMat: THREE.MeshStandardMaterial;
  private readonly millCobaltBlueMat: THREE.MeshStandardMaterial;
  private readonly safetyYellowRailMat: THREE.MeshStandardMaterial;
  private readonly galvanizedGratingMat: THREE.MeshStandardMaterial;
  private readonly openBarGratingMat: THREE.MeshStandardMaterial;
  private readonly chromePistonMat: THREE.MeshStandardMaterial;
  private readonly rubberArmoredHoseMat: THREE.MeshStandardMaterial;
  private readonly bulkheadCopperTrimMat: THREE.MeshStandardMaterial;

  // High-Dynamic-Range Molten Metal & Furnace Glow Materials
  private readonly moltenWhiteGoldEmitMat: THREE.MeshStandardMaterial;
  private readonly moltenOrangeCascadeEmitMat: THREE.MeshStandardMaterial;
  private readonly incandescentBilletEmitMat: THREE.MeshStandardMaterial;
  private readonly underBedFurnaceGlowMat: THREE.MeshStandardMaterial;
  private readonly monorailWarmStripEmitMat: THREE.MeshStandardMaterial;
  private readonly cyanConduitEmitMat: THREE.MeshStandardMaterial;
  private readonly peepSightBlueWhiteEmitMat: THREE.MeshStandardMaterial;

  // Procedural Textures
  private readonly ladleRivetedMap: THREE.CanvasTexture;
  private readonly moltenFlowMap: THREE.CanvasTexture;
  private readonly gratingColorMap: THREE.CanvasTexture;
  private readonly gratingAlphaMap: THREE.CanvasTexture;

  private readonly rivetSphereGeo = new THREE.SphereGeometry(1, 8, 6);
  private readonly hexBoltGeo = new THREE.CylinderGeometry(1, 1, 1, 6);

  constructor() {
    this.ladleRivetedMap = this.makeRivetedBronzeBoilerTexture();
    this.moltenFlowMap = this.makeMoltenStreamTexture();
    const grat = this.makeGratingTextures();
    this.gratingColorMap = grat.colorMap;
    this.gratingAlphaMap = grat.alphaMap;

    this.ladleBronzeSteelMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.ladleRivetedMap,
      roughness: 0.42,
      metalness: 0.76,
      side: THREE.DoubleSide,
    });
    this.forgedDarkIronMat = new THREE.MeshStandardMaterial({
      color: 0x1e2128,
      roughness: 0.52,
      metalness: 0.74,
    });
    this.structuralGunmetalMat = new THREE.MeshStandardMaterial({
      color: 0x323842,
      roughness: 0.46,
      metalness: 0.72,
    });
    this.refractoryBrickMat = new THREE.MeshStandardMaterial({
      color: 0x4a3830,
      roughness: 0.84,
      metalness: 0.12,
    });
    this.millGreenSteelMat = new THREE.MeshStandardMaterial({
      color: 0x2e6f40,
      roughness: 0.42,
      metalness: 0.36,
    });
    this.millCobaltBlueMat = new THREE.MeshStandardMaterial({
      color: 0x245d8c,
      roughness: 0.36,
      metalness: 0.46,
    });
    this.safetyYellowRailMat = new THREE.MeshStandardMaterial({
      color: 0xe6b422,
      roughness: 0.34,
      metalness: 0.24,
    });
    this.galvanizedGratingMat = new THREE.MeshStandardMaterial({
      color: 0xaeb8c4,
      roughness: 0.36,
      metalness: 0.82,
    });
    this.openBarGratingMat = new THREE.MeshStandardMaterial({
      map: this.gratingColorMap,
      alphaMap: this.gratingAlphaMap,
      alphaTest: 0.42,
      side: THREE.DoubleSide,
      roughness: 0.38,
      metalness: 0.8,
    });
    this.chromePistonMat = new THREE.MeshStandardMaterial({
      color: 0xe8eef5,
      roughness: 0.12,
      metalness: 0.95,
    });
    this.rubberArmoredHoseMat = new THREE.MeshStandardMaterial({
      color: 0x181b20,
      roughness: 0.74,
      metalness: 0.22,
    });
    this.bulkheadCopperTrimMat = new THREE.MeshStandardMaterial({
      color: 0x8f6245,
      roughness: 0.44,
      metalness: 0.68,
    });

    // HDR Molten Steel, Billet & Strip-Light Emissives
    this.moltenWhiteGoldEmitMat = new THREE.MeshStandardMaterial({
      color: 0xfff6cf,
      map: this.moltenFlowMap,
      emissive: new THREE.Color(0xffb838),
      emissiveMap: this.moltenFlowMap,
      emissiveIntensity: 4.4,
      roughness: 0.16,
    });
    this.moltenOrangeCascadeEmitMat = new THREE.MeshStandardMaterial({
      color: 0xffe29a,
      map: this.moltenFlowMap,
      emissive: new THREE.Color(0xff7b14),
      emissiveMap: this.moltenFlowMap,
      emissiveIntensity: 3.9,
      roughness: 0.22,
    });
    this.incandescentBilletEmitMat = new THREE.MeshStandardMaterial({
      color: 0xffd27d,
      emissive: new THREE.Color(0xff5e0e),
      emissiveIntensity: 3.6,
      roughness: 0.28,
    });
    this.underBedFurnaceGlowMat = new THREE.MeshStandardMaterial({
      color: 0xff8c24,
      emissive: new THREE.Color(0xe63900),
      emissiveIntensity: 2.6,
      roughness: 0.4,
    });
    this.monorailWarmStripEmitMat = new THREE.MeshStandardMaterial({
      color: 0xfff0c2,
      emissive: new THREE.Color(0xffbe42),
      emissiveIntensity: 3.4,
      roughness: 0.15,
    });
    this.cyanConduitEmitMat = new THREE.MeshStandardMaterial({
      color: 0x9efeff,
      emissive: new THREE.Color(0x1ee6d6),
      emissiveIntensity: 3.0,
      roughness: 0.2,
    });
    this.peepSightBlueWhiteEmitMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: new THREE.Color(0x9ad8ff),
      emissiveIntensity: 4.2,
      roughness: 0.1,
    });
  }

  public getSpec(id: MegaFoundryPropId): MegaFoundryPropSpec {
    return MEGA_FOUNDRY_PROP_CATALOG.find((p) => p.id === id) || MEGA_FOUNDRY_PROP_CATALOG[0];
  }

  public createProp(id: MegaFoundryPropId, includeMicroDetail = true): BuiltMegaFoundryProp {
    this.emitMicroDetail = includeMicroDetail;
    const spec = this.getSpec(id);
    const root = new THREE.Group();
    root.name = `MegaFoundryProp_${id}`;

    let updateKinematics: (deploy: number, timeSec: number) => void = () => {};

    switch (id) {
      case 'MONORAIL_MOLTEN_POURING_LADLE':
        updateKinematics = this.buildMonorailMoltenPouringLadle(root, spec.floorY);
        break;
      case 'REFRACTORY_CASCADE_LAUNDER_CHUTE':
        updateKinematics = this.buildRefractoryCascadeLaunderChute(root, spec.floorY);
        break;
      case 'ORE_FLUX_CHARGING_HOPPER_BRIDGE':
        updateKinematics = this.buildOreFluxChargingHopperBridge(root, spec.floorY);
        break;
      case 'MEGA_LADLE_FOUNDRY_BAY_SLICE':
        updateKinematics = this.buildMegaLadleFoundryBaySlice(root, spec.floorY);
        break;
      case 'DIAGONAL_HYDRAULIC_BILLET_BOOM':
        updateKinematics = this.buildDiagonalHydraulicBilletBoom(root, spec.floorY);
        break;
      case 'PINCH_ROLL_WITHDRAWAL_STAND_LINE':
        updateKinematics = this.buildPinchRollWithdrawalStandLine(root, spec.floorY);
        break;
      case 'INCANDESCENT_BILLET_ROLLER_BED_AND_COOLING_SKID':
        updateKinematics = this.buildIncandescentBilletRollerBedAndCoolingSkid(root, spec.floorY);
        break;
      case 'MULTI_STRAND_CASTER_MEGA_BAY':
        updateKinematics = this.buildMultiStrandCasterMegaBay(root, spec.floorY);
        break;
    }

    updateKinematics(0.65, 0);

    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });

    return { id, spec, root, updateKinematics };
  }

  // ===========================================================================
  // SHARED HEAVY FOUNDRY & METALLURGICAL CAD SUB-ASSEMBLIES (ZERO FLOATING!)
  // ===========================================================================

  private makeRivet(radius = 0.011): THREE.Mesh {
    const m = new THREE.Mesh(this.rivetSphereGeo, this.forgedDarkIronMat);
    if (!this.emitMicroDetail) m.visible = false;
    m.scale.setScalar(radius);
    return m;
  }

  private makeHexBolt(radius = 0.008, height = 0.014): THREE.Mesh {
    const m = new THREE.Mesh(this.hexBoltGeo, this.chromePistonMat);
    if (!this.emitMicroDetail) m.visible = false;
    m.scale.set(radius, height, radius);
    return m;
  }

  /** Extrudes a true Wide-Flange W-Beam / H-Column from y = 0 to y = length */
  private createWBeam(
    length: number,
    depth = 0.18,
    flangeW = 0.15,
    mat?: THREE.Material
  ): THREE.Mesh {
    const hw = flangeW * 0.5;
    const hd = depth * 0.5;
    const tf = Math.max(0.012, depth * 0.095);
    const tw = Math.max(0.009, depth * 0.065) * 0.5;

    const s = new THREE.Shape();
    s.moveTo(-hw, -hd);
    s.lineTo(hw, -hd);
    s.lineTo(hw, -hd + tf);
    s.lineTo(tw, -hd + tf);
    s.lineTo(tw, hd - tf);
    s.lineTo(hw, hd - tf);
    s.lineTo(hw, hd);
    s.lineTo(-hw, hd);
    s.lineTo(-hw, hd - tf);
    s.lineTo(-tw, hd - tf);
    s.lineTo(-tw, -hd + tf);
    s.lineTo(-hw, -hd + tf);
    s.closePath();

    const geo = new THREE.ExtrudeGeometry(s, { depth: length, bevelEnabled: false });
    geo.rotateX(-Math.PI * 0.5);
    return new THREE.Mesh(geo, mat || this.structuralGunmetalMat);
  }

  /** Builds a real 3D interlocked steel chain segment (or taut tension rod + 3D chain links) between pA and pB */
  private updateInterlockedChainGroup(
    chainGroup: THREE.Group,
    links: THREE.Mesh[],
    coreTensionRod: THREE.Mesh,
    pA: THREE.Vector3,
    pB: THREE.Vector3
  ): void {
    const diff = pB.clone().sub(pA);
    const dist = Math.max(0.08, diff.length());
    const unit = diff.clone().normalize();
    const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), unit);

    chainGroup.position.copy(pA);
    chainGroup.quaternion.copy(quat);

    coreTensionRod.scale.set(1, dist, 1);
    coreTensionRod.position.set(0, dist * 0.5, 0);

    const n = links.length;
    for (let i = 0; i < n; i++) {
      const y = ((i + 0.5) / n) * dist;
      links[i].position.set(0, y, 0);
      links[i].visible = y < dist - 0.02;
    }
  }

  private createChainAssembly(numLinks = 18, linkR = 0.018): {
    group: THREE.Group;
    links: THREE.Mesh[];
    coreRod: THREE.Mesh;
  } {
    const group = new THREE.Group();
    const coreRod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0045, 0.0045, 1.0, 6),
      this.forgedDarkIronMat
    );
    group.add(coreRod);

    const linkGeo = new THREE.TorusGeometry(linkR, linkR * 0.28, 7, 14);
    linkGeo.scale(0.68, 1.18, 1.0);
    const links: THREE.Mesh[] = [];
    for (let i = 0; i < numLinks; i++) {
      const lk = new THREE.Mesh(linkGeo, this.galvanizedGratingMat);
      lk.rotation.y = (i % 2) * (Math.PI * 0.5);
      group.add(lk);
      links.push(lk);
    }
    return { group, links, coreRod };
  }

  /**
   * Sculpted Forged-Steel J-Hook / Pear Trunnion Bail (modeled directly after Reference #1!)
   * Hangs from trolley pin at (0, 0, 0) down to trunnion saddle at (0, -hookDrop, 0).
   */
  private createSculptedJHookBail(hookDrop = 0.62, scale = 1.0): THREE.Group {
    const g = new THREE.Group();
    const s = new THREE.Shape();
    // Upper trolley eye at (0, 0), sweeping back and hooking forward around trunnion at (0, -hookDrop)!
    s.absarc(0, 0, 0.068 * scale, 0, Math.PI, false);
    s.bezierCurveTo(
      -0.085 * scale,
      -hookDrop * 0.35,
      -0.14 * scale,
      -hookDrop * 0.72,
      -0.11 * scale,
      -hookDrop * 1.05
    );
    s.absarc(0, -hookDrop, 0.115 * scale, Math.PI * 0.95, Math.PI * 1.95, false);
    s.lineTo(0.085 * scale, -hookDrop * 0.84);
    s.absarc(0, -hookDrop, 0.052 * scale, 0.15, Math.PI * 1.15, true);
    s.bezierCurveTo(
      -0.042 * scale,
      -hookDrop * 0.65,
      0.048 * scale,
      -hookDrop * 0.35,
      0.068 * scale,
      0
    );
    s.closePath();

    const geo = new THREE.ExtrudeGeometry(s, {
      depth: 0.046 * scale,
      bevelEnabled: true,
      bevelThickness: 0.008 * scale,
      bevelSize: 0.008 * scale,
      bevelSegments: 3,
    });
    geo.translate(0, 0, -0.023 * scale);
    g.add(new THREE.Mesh(geo, this.forgedDarkIronMat));

    // Riveted cheek boss + draped keeper chain loop around J-hook throat (just like Reference #1!)
    const boss = new THREE.Mesh(
      new THREE.CylinderGeometry(0.054 * scale, 0.054 * scale, 0.068 * scale, 18),
      this.ladleBronzeSteelMat
    );
    boss.rotation.x = Math.PI * 0.5;
    boss.position.set(-0.02 * scale, -hookDrop * 0.58, 0);
    g.add(boss);

    const keeperLoop = new THREE.Mesh(
      new THREE.TorusGeometry(0.072 * scale, 0.007 * scale, 8, 18, Math.PI * 1.25),
      this.galvanizedGratingMat
    );
    keeperLoop.rotation.z = Math.PI * 0.88;
    keeperLoop.position.set(0.01 * scale, -hookDrop * 0.78, 0.028 * scale);
    g.add(keeperLoop);

    return g;
  }

  /**
   * Builds a Complete Tilting Tapered Riveted Molten-Metal Crucible Ladle Unit
   * suspended from a Monorail Bogie Carriage, with live parabolic liquid pour stream!
   */
  private createTiltingCrucibleLadleUnit(
    scale = 1.0,
    pourTargetDrop = 1.65
  ): {
    carriageGroup: THREE.Group;
    ladlePivot: THREE.Group;
    pourStreamMesh: THREE.Mesh;
    setPourState: (tiltRad: number, timeSec: number) => void;
  } {
    const carriageGroup = new THREE.Group();
    const trunnionZ = 0.46 * scale;
    const hookDrop = 0.62 * scale;

    // 1. Motorized Monorail Trolley Saddle + 4 Flanged Runner Wheels
    const trolleyBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.56 * scale, 0.12 * scale, trunnionZ * 2.15),
      this.forgedDarkIronMat
    );
    trolleyBody.position.y = -0.06 * scale;
    carriageGroup.add(trolleyBody);

    for (const sx of [-0.2 * scale, 0.2 * scale]) {
      for (const sz of [-trunnionZ, trunnionZ]) {
        const wheel = new THREE.Mesh(
          new THREE.CylinderGeometry(0.055 * scale, 0.055 * scale, 0.036 * scale, 16),
          this.chromePistonMat
        );
        wheel.rotation.x = Math.PI * 0.5;
        wheel.position.set(sx, 0.04 * scale, sz * 0.55);
        carriageGroup.add(wheel);
      }
    }

    // 2. Twin Sculpted Forged J-Hook Trunnion Bails at z = +-trunnionZ!
    for (const sz of [-1, 1]) {
      const jBail = this.createSculptedJHookBail(hookDrop, scale);
      jBail.position.set(0, -0.1 * scale, sz * trunnionZ);
      carriageGroup.add(jBail);
    }

    // 3. Tilting Tapered Riveted Crucible Bucket pivoted on Trunnion Axis (0, -0.1 - hookDrop, 0)!
    const ladlePivot = new THREE.Group();
    ladlePivot.position.set(0, -0.1 * scale - hookDrop, 0);
    carriageGroup.add(ladlePivot);

    const ladleH = 0.88 * scale;
    const botR = 0.34 * scale;
    const topR = 0.43 * scale;

    // Revolved Outer Tapered Bronze-Boiler Steel Shell (LatheGeometry!)
    const shellPts = [
      new THREE.Vector2(0.0, -ladleH * 0.52),
      new THREE.Vector2(botR * 0.88, -ladleH * 0.52),
      new THREE.Vector2(botR, -ladleH * 0.44),
      new THREE.Vector2(topR, ladleH * 0.46),
      new THREE.Vector2(topR * 1.07, ladleH * 0.49), // Heavy rolled top flange lip!
      new THREE.Vector2(topR * 1.07, ladleH * 0.53),
      new THREE.Vector2(topR * 0.88, ladleH * 0.53),
      new THREE.Vector2(topR * 0.84, ladleH * 0.38),
    ];
    const shellMesh = new THREE.Mesh(
      new THREE.LatheGeometry(shellPts, 32),
      this.ladleBronzeSteelMat
    );
    ladlePivot.add(shellMesh);

    // Wide Riveted Trunnion Belly Band + Forged Side Trunnion Pins engaging J-Hooks!
    const bellyBand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.398 * scale, 0.382 * scale, 0.22 * scale, 32),
      this.forgedDarkIronMat
    );
    ladlePivot.add(bellyBand);

    if (this.emitMicroDetail) {
      for (let i = 0; i < 20; i++) {
        const a = (i / 20) * Math.PI * 2;
        for (const ry of [-0.075 * scale, 0.075 * scale]) {
          const riv = this.makeRivet(0.01 * scale);
          const rr = (ry > 0 ? 0.4 : 0.385) * scale;
          riv.position.set(Math.cos(a) * rr, ry, Math.sin(a) * rr);
          ladlePivot.add(riv);
        }
      }
    }

    // Continuous Trunnion Pins projecting into both J-Hook saddles (ZERO floating!)
    for (const sz of [-1, 1]) {
      const trunnionBoss = new THREE.Mesh(
        new THREE.CylinderGeometry(0.088 * scale, 0.105 * scale, 0.08 * scale, 18),
        this.forgedDarkIronMat
      );
      trunnionBoss.rotation.x = Math.PI * 0.5;
      trunnionBoss.position.z = sz * (0.39 * scale);
      ladlePivot.add(trunnionBoss);

      const trunnionPin = new THREE.Mesh(
        new THREE.CylinderGeometry(0.048 * scale, 0.048 * scale, 0.16 * scale, 16),
        this.chromePistonMat
      );
      trunnionPin.rotation.x = Math.PI * 0.5;
      trunnionPin.position.z = sz * (0.45 * scale);
      ladlePivot.add(trunnionPin);
    }

    // Sculpted V-Shaped Pouring Lip Spout on -X rim + Blazing Molten Bath Disc inside!
    const spoutLip = new THREE.Mesh(
      new THREE.CylinderGeometry(
        0.13 * scale,
        0.08 * scale,
        0.18 * scale,
        16,
        1,
        true,
        Math.PI * 0.65,
        Math.PI * 0.7
      ),
      this.refractoryBrickMat
    );
    spoutLip.rotation.z = Math.PI * 0.35;
    spoutLip.position.set(-topR * 0.98, ladleH * 0.48, 0);
    ladlePivot.add(spoutLip);

    const moltenPool = new THREE.Mesh(
      new THREE.CylinderGeometry(topR * 0.87, botR * 0.85, 0.06 * scale, 28),
      this.moltenWhiteGoldEmitMat
    );
    moltenPool.position.y = ladleH * 0.38;
    ladlePivot.add(moltenPool);

    // Rear Bottom Tipping Clevis Lug (+X, -Y) + Real 3D Interlocked Steel Tilting Chain!
    const tipLugLocal = new THREE.Vector3(botR * 0.92, -ladleH * 0.36, 0);
    const tipLug = new THREE.Mesh(
      new THREE.BoxGeometry(0.09 * scale, 0.07 * scale, 0.08 * scale),
      this.forgedDarkIronMat
    );
    tipLug.position.copy(tipLugLocal);
    ladlePivot.add(tipLug);

    const rearChainAnchor = new THREE.Vector3(0.36 * scale, -0.08 * scale, 0);
    const rearWinchBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.22 * scale, 0.11 * scale, 0.22 * scale),
      this.structuralGunmetalMat
    );
    rearWinchBox.position.set(0.36 * scale, -0.06 * scale, 0);
    carriageGroup.add(rearWinchBox);

    const tiltChain = this.createChainAssembly(20, 0.017 * scale);
    carriageGroup.add(tiltChain.group);

    // 4. Parabolic Molten-Metal Pour Stream (TubeGeometry from Ladle Spout down to Tundish!)
    const buildParabolicStreamGeo = (spoutPos: THREE.Vector3, dropY: number): THREE.BufferGeometry => {
      const p0 = spoutPos.clone();
      const p1 = new THREE.Vector3(spoutPos.x - 0.16 * scale, spoutPos.y - dropY * 0.22, 0);
      const p2 = new THREE.Vector3(spoutPos.x - 0.28 * scale, spoutPos.y - dropY * 0.58, 0);
      const p3 = new THREE.Vector3(spoutPos.x - 0.34 * scale, spoutPos.y - dropY, 0);
      const curve = new THREE.CatmullRomCurve3([p0, p1, p2, p3]);
      return new THREE.TubeGeometry(curve, 24, 0.062 * scale, 14, false);
    };

    const defaultTilt = 0.72; // ~41° forward pour toward -X!
    ladlePivot.rotation.z = defaultTilt;
    const spoutLocal = new THREE.Vector3(-topR * 1.02, ladleH * 0.47, 0);
    const initSpoutInCarriage = spoutLocal
      .clone()
      .applyAxisAngle(new THREE.Vector3(0, 0, 1), defaultTilt)
      .add(ladlePivot.position);

    const pourStreamMesh = new THREE.Mesh(
      buildParabolicStreamGeo(initSpoutInCarriage, pourTargetDrop),
      this.moltenWhiteGoldEmitMat
    );
    carriageGroup.add(pourStreamMesh);

    const setPourState = (tiltRad: number, timeSec: number) => {
      ladlePivot.rotation.z = tiltRad;

      // Update 3D interlocked tipping chain from rear trolley hoist to tilted ladle lug!
      const lugInCarriage = tipLugLocal
        .clone()
        .applyAxisAngle(new THREE.Vector3(0, 0, 1), tiltRad)
        .add(ladlePivot.position);
      this.updateInterlockedChainGroup(
        tiltChain.group,
        tiltChain.links,
        tiltChain.coreRod,
        rearChainAnchor,
        lugInCarriage
      );

      // Keep molten stream connected cleanly to pouring spout as ladle tilts!
      const liveSpout = spoutLocal
        .clone()
        .applyAxisAngle(new THREE.Vector3(0, 0, 1), tiltRad)
        .add(ladlePivot.position);
      pourStreamMesh.position.set(
        liveSpout.x - initSpoutInCarriage.x,
        liveSpout.y - initSpoutInCarriage.y,
        0
      );
      const streamScale = THREE.MathUtils.clamp((tiltRad - 0.25) / 0.47, 0.25, 1.12);
      pourStreamMesh.scale.set(
        streamScale * (0.94 + Math.sin(timeSec * 9.0) * 0.06),
        1.0,
        streamScale * (0.94 + Math.cos(timeSec * 11.0) * 0.06)
      );
    };

    setPourState(defaultTilt, 0);
    return { carriageGroup, ladlePivot, pourStreamMesh, setPourState };
  }

  /**
   * Builds a Single Horseshoe Refractory Tundish Basin + Cliff-Edge Molten Cascade Spillway Chute!
   * Bottom sits 100% flush at y = 0; tundish rim at y = basinTopY.
   */
  private createHorseshoeTundishCascadeUnit(
    basinTopY = 1.62,
    scale = 1.0
  ): THREE.Group {
    const g = new THREE.Group();
    const outerR = 0.66 * scale;
    const innerR = 0.48 * scale;
    const basinWallH = 0.58 * scale;
    const basinFloorY = basinTopY - basinWallH;

    // 1. Structural Pedestal Substructure supporting the Tundish from y = 0 .. basinFloorY!
    const pedBox = new THREE.Mesh(
      new THREE.BoxGeometry(outerR * 1.9, basinFloorY + 0.06, outerR * 1.85),
      this.forgedDarkIronMat
    );
    pedBox.position.set(0.18 * scale, (basinFloorY + 0.06) * 0.5, 0);
    g.add(pedBox);

    // 2. Sculpted Thick-Walled Horseshoe U-Basin (ExtrudeGeometry open toward -X spillway!)
    const uShape = new THREE.Shape();
    uShape.moveTo(-0.35 * scale, -outerR);
    uShape.lineTo(0.25 * scale, -outerR);
    uShape.absarc(0.25 * scale, 0, outerR, -Math.PI * 0.5, Math.PI * 0.5, false);
    uShape.lineTo(-0.35 * scale, outerR);
    uShape.lineTo(-0.35 * scale, innerR);
    uShape.lineTo(0.25 * scale, innerR);
    uShape.absarc(0.25 * scale, 0, innerR, Math.PI * 0.5, -Math.PI * 0.5, true);
    uShape.lineTo(-0.35 * scale, -innerR);
    uShape.closePath();

    const uGeo = new THREE.ExtrudeGeometry(uShape, {
      depth: basinWallH,
      bevelEnabled: true,
      bevelThickness: 0.016 * scale,
      bevelSize: 0.014 * scale,
      bevelSegments: 3,
    });
    uGeo.rotateX(-Math.PI * 0.5);
    uGeo.translate(0, basinFloorY, 0);
    g.add(new THREE.Mesh(uGeo, this.structuralGunmetalMat));

    // Glowing Superheated Molten Pool inside the Horseshoe Tundish!
    const poolBath = new THREE.Mesh(
      new THREE.CylinderGeometry(innerR * 0.99, innerR * 0.95, 0.08 * scale, 24),
      this.moltenWhiteGoldEmitMat
    );
    poolBath.position.set(0.16 * scale, basinTopY - 0.16 * scale, 0);
    g.add(poolBath);

    // Throat Grating Bars straddling spillway lip (visible right above waterfall in Reference #1!)
    for (let b = -3; b <= 3; b++) {
      const bar = new THREE.Mesh(
        new THREE.BoxGeometry(0.24 * scale, 0.018 * scale, 0.018 * scale),
        this.galvanizedGratingMat
      );
      bar.position.set(-0.28 * scale, basinFloorY + 0.18 * scale, b * 0.12 * scale);
      g.add(bar);
    }

    // 3. Stepped 56° Cliff-Edge Refractory Cascade Chute & Twin Molten Lava Ribbons (-X)!
    const chuteH = basinFloorY + 0.16 * scale;
    const chuteRunX = 0.72 * scale;
    const chuteLen = Math.hypot(chuteH, chuteRunX);
    const chuteAng = Math.atan2(chuteH, chuteRunX);

    const chuteGroup = new THREE.Group();
    chuteGroup.position.set(-0.32 * scale - chuteRunX * 0.5, chuteH * 0.5 + 0.045 * scale, 0);
    chuteGroup.rotation.z = chuteAng;
    g.add(chuteGroup);

    const chuteBed = new THREE.Mesh(
      new THREE.BoxGeometry(chuteLen, 0.12 * scale, innerR * 1.95),
      this.refractoryBrickMat
    );
    chuteGroup.add(chuteBed);

    // Tall Flared Splash-Guard Cheek Walls + Horizontal Cast-Iron Cooling Ribs!
    for (const sz of [-1, 1]) {
      const cheek = new THREE.Mesh(
        new THREE.BoxGeometry(chuteLen, 0.34 * scale, 0.065 * scale),
        this.forgedDarkIronMat
      );
      cheek.position.set(0, 0.14 * scale, sz * (innerR * 0.98));
      chuteGroup.add(cheek);
    }

    for (let r = -3; r <= 3; r++) {
      const rib = new THREE.Mesh(
        new THREE.BoxGeometry(0.032 * scale, 0.16 * scale, innerR * 2.08),
        this.forgedDarkIronMat
      );
      rib.position.set(r * (chuteLen * 0.12), -0.03 * scale, 0);
      chuteGroup.add(rib);
    }

    // Blazing Molten Cascade Streams rushing down the spillway into a floor slag pit!
    for (const zStream of [-0.18 * scale, 0.18 * scale]) {
      const lavaRibbon = new THREE.Mesh(
        new THREE.BoxGeometry(chuteLen * 0.98, 0.048 * scale, 0.24 * scale),
        this.moltenOrangeCascadeEmitMat
      );
      lavaRibbon.position.set(0, 0.075 * scale, zStream);
      chuteGroup.add(lavaRibbon);
    }

    // Floor Slag Receiving Trough at base of waterfall (flush at y = 0!)
    const floorBasin = new THREE.Mesh(
      new THREE.BoxGeometry(0.68 * scale, 0.09 * scale, outerR * 2.05),
      this.forgedDarkIronMat
    );
    floorBasin.position.set(-0.32 * scale - chuteRunX - 0.14 * scale, 0.045 * scale, 0);
    g.add(floorBasin);

    const floorLavaGlow = new THREE.Mesh(
      new THREE.BoxGeometry(0.56 * scale, 0.098 * scale, innerR * 1.85),
      this.moltenWhiteGoldEmitMat
    );
    floorLavaGlow.position.set(-0.32 * scale - chuteRunX - 0.12 * scale, 0.052 * scale, 0);
    g.add(floorLavaGlow);

    return g;
  }

  /**
   * Builds One 40°-Inclined Multi-Pipe Hydraulic Strand Guide & Diagonal Shear Boom
   * (Modeled directly after the angled multi-pipe heavy rams in Reference #2!)
   * Spans cleanly from upper portal header `pTop` down to lower strand frame `pBot`.
   */
  private createDiagonalMultiPipeStrandBoom(
    pTop: THREE.Vector3,
    pBot: THREE.Vector3
  ): THREE.Group {
    const g = new THREE.Group();
    const diff = pBot.clone().sub(pTop);
    const totalLen = diff.length();
    const unit = diff.clone().normalize();
    const mid = pTop.clone().addScaledVector(diff, 0.5);
    const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), unit);

    // Local boom frame: Y = 0 at midpoint; +totalLen/2 = upper portal end, -totalLen/2 = lower strand end!
    const boomLocal = new THREE.Group();
    boomLocal.position.copy(mid);
    boomLocal.quaternion.copy(quat);
    g.add(boomLocal);

    // 1. Upper Portal Anchor Saddle + Sculpted Cobalt-Blue Hydraulic Trunnion Gearbox Head!
    const topAnchor = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.28, 0.28),
      this.forgedDarkIronMat
    );
    topAnchor.position.y = totalLen * 0.5 - 0.1;
    boomLocal.add(topAnchor);

    const blueHeadY = totalLen * 0.16;
    const headShape = new THREE.Shape();
    headShape.moveTo(-0.18, -0.22);
    headShape.lineTo(0.18, -0.22);
    headShape.lineTo(0.22, 0.16);
    headShape.lineTo(0.14, 0.26);
    headShape.lineTo(-0.14, 0.26);
    headShape.lineTo(-0.22, 0.16);
    headShape.closePath();
    const headGeo = new THREE.ExtrudeGeometry(headShape, {
      depth: 0.26,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.015,
      bevelSegments: 3,
    });
    headGeo.translate(0, 0, -0.13);
    const blueHead = new THREE.Mesh(headGeo, this.millCobaltBlueMat);
    blueHead.position.y = blueHeadY;
    boomLocal.add(blueHead);

    // Upper traverse tie-beams connecting topAnchor to blueHead
    for (const sx of [-0.09, 0.09]) {
      const upperBeam = new THREE.Mesh(
        new THREE.BoxGeometry(0.065, totalLen * 0.34, 0.16),
        this.forgedDarkIronMat
      );
      upperBeam.position.set(sx, totalLen * 0.33, 0);
      boomLocal.add(upperBeam);
    }

    // 2. Heavy Tapered Water-Cooled Boom Barrel (from blueHead down to lower billet shoe!)
    const lowerSpan = blueHeadY - (-totalLen * 0.5 + 0.16);
    const barrelCenterY = -totalLen * 0.5 + 0.16 + lowerSpan * 0.5;
    const mainBarrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.135, 0.115, lowerSpan, 24),
      this.structuralGunmetalMat
    );
    mainBarrel.position.y = barrelCenterY;
    boomLocal.add(mainBarrel);

    // 3. Signature Bundle of 5 Parallel Hydraulic/Cooling Manifold Pipes Strapped Along Boom Spine!
    for (let p = -2; p <= 2; p++) {
      const ang = p * 0.24;
      const pr = 0.152;
      const pipe = new THREE.Mesh(
        new THREE.CylinderGeometry(0.014, 0.014, lowerSpan * 0.96, 10),
        this.galvanizedGratingMat
      );
      pipe.position.set(Math.sin(ang) * pr, barrelCenterY, Math.cos(ang) * pr);
      boomLocal.add(pipe);
    }

    // 3 Bolted Multi-Pipe Clamp Collars ringing the barrel & 5-pipe bundle!
    for (const frac of [-0.32, 0.0, 0.32]) {
      const collar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.172, 0.172, 0.042, 24),
        this.forgedDarkIronMat
      );
      collar.position.y = barrelCenterY + frac * lowerSpan;
      boomLocal.add(collar);
    }

    // 4. Lower Water-Cooled Diagonal Shear / Billet Guide Shoe Saddle!
    const botShoe = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.28, 0.32),
      this.forgedDarkIronMat
    );
    botShoe.position.y = -totalLen * 0.5 + 0.12;
    boomLocal.add(botShoe);

    return g;
  }

  /**
   * Builds One Vertical-Motorized Continuous-Caster Pinch-Roll & Straightener Stand
   * (Crowned with a vertical finned Mill-Blue electric drive motor + planetary gearbox!)
   * Bottom sits 100% flush at y = 0; strand centerline at y = strandY.
   */
  private createPinchRollStandUnit(strandY = 0.34): {
    group: THREE.Group;
    upperRoll: THREE.Mesh;
    lowerRoll: THREE.Mesh;
  } {
    const group = new THREE.Group();

    // Base Frame & 4 Vertical Jackscrew Tie-Rods
    const basePlinth = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.12, 0.52),
      this.forgedDarkIronMat
    );
    basePlinth.position.y = 0.06;
    group.add(basePlinth);

    for (const sx of [-0.17, 0.17]) {
      for (const sz of [-0.19, 0.19]) {
        const tiePost = new THREE.Mesh(
          new THREE.CylinderGeometry(0.02, 0.02, 0.78, 12),
          this.chromePistonMat
        );
        tiePost.position.set(sx, 0.48, sz);
        group.add(tiePost);
      }
    }

    // Water-Cooled Roll Chock Housing + Counter-Rotating Upper & Lower Steel Pinch Rolls!
    const chockFrame = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.48, 0.11),
      this.structuralGunmetalMat
    );
    for (const sz of [-0.21, 0.21]) {
      const sideChock = chockFrame.clone();
      sideChock.position.set(0, strandY + 0.04, sz);
      group.add(sideChock);
    }

    const rollGeo = new THREE.CylinderGeometry(0.078, 0.078, 0.36, 20);
    rollGeo.rotateX(Math.PI * 0.5);
    const lowerRoll = new THREE.Mesh(rollGeo, this.galvanizedGratingMat);
    lowerRoll.position.y = strandY - 0.145;
    group.add(lowerRoll);

    const upperRoll = new THREE.Mesh(rollGeo, this.galvanizedGratingMat);
    upperRoll.position.y = strandY + 0.145;
    group.add(upperRoll);

    // Top Bridge Plate + Planetary Gearbox + Vertical Finned Mill-Blue Drive Motor (Reference #2!)
    const topCap = new THREE.Mesh(
      new THREE.BoxGeometry(0.44, 0.065, 0.48),
      this.forgedDarkIronMat
    );
    topCap.position.y = 0.88;
    group.add(topCap);

    const gearbox = new THREE.Mesh(
      new THREE.CylinderGeometry(0.125, 0.145, 0.16, 20),
      this.structuralGunmetalMat
    );
    gearbox.position.y = 0.99;
    group.add(gearbox);

    const motorPts = [
      new THREE.Vector2(0.135, 0.0),
      new THREE.Vector2(0.135, 0.34),
      new THREE.Vector2(0.115, 0.41),
      new THREE.Vector2(0.05, 0.44),
      new THREE.Vector2(0.0, 0.44),
    ];
    const blueMotor = new THREE.Mesh(
      new THREE.LatheGeometry(motorPts, 24),
      this.millCobaltBlueMat
    );
    blueMotor.position.y = 1.07;
    group.add(blueMotor);

    // Terminal junction box on side of vertical blue motor
    const termBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.065, 0.11, 0.075),
      this.millCobaltBlueMat
    );
    termBox.position.set(0.145, 1.24, 0);
    group.add(termBox);

    return { group, upperRoll, lowerRoll };
  }

  // ===========================================================================
  // 8 MEGA-FACTORY PROP BUILDERS
  // ===========================================================================

  /** #01 — Overhead Monorail J-Hook Tilting Molten Steel Crucible Ladle */
  private buildMonorailMoltenPouringLadle(
    root: THREE.Group,
    floorY: number
  ): (deploy: number, t: number) => void {
    const railY = 1.18;
    const railLen = 2.65;

    // 1. Structural Overhead Monorail Support Frame grounded to floorY via Rear Portal Column!
    const rearColH = railY - floorY + 0.28;
    const rearCol = this.createWBeam(rearColH, 0.2, 0.18, this.forgedDarkIronMat);
    rearCol.position.set(1.12, floorY, 0);
    root.add(rearCol);

    const footPlate = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.04, 0.46),
      this.forgedDarkIronMat
    );
    footPlate.position.set(1.12, floorY + 0.02, 0);
    root.add(footPlate);

    // Diagonal knee-brace supporting monorail cantilever
    const kneeLen = 1.18;
    const knee = this.createWBeam(kneeLen, 0.13, 0.11, this.structuralGunmetalMat);
    knee.position.set(0.72, railY - 0.36, 0);
    knee.rotation.z = 0.78;
    root.add(knee);

    // Overhead Monorail Girder + Glowing Warm Underside Linear Strip-Lights (Reference #1!)
    const railGirder = this.createWBeam(railLen, 0.22, 0.24, this.structuralGunmetalMat);
    railGirder.rotation.z = Math.PI * 0.5;
    railGirder.position.set(railLen * 0.5 - 0.15, railY + 0.12, 0);
    root.add(railGirder);

    for (const sz of [-0.135, 0.135]) {
      const warmStrip = new THREE.Mesh(
        new THREE.BoxGeometry(railLen - 0.08, 0.026, 0.028),
        this.monorailWarmStripEmitMat
      );
      warmStrip.position.set(-0.15, railY + 0.015, sz);
      root.add(warmStrip);
    }

    // 2. Tilting Crucible Ladle Unit + Floor Molten Slag Splash Catch-Basin!
    const pourDrop = railY - 0.72 - (floorY + 0.22);
    const ladle = this.createTiltingCrucibleLadleUnit(1.02, pourDrop + 0.25);
    ladle.carriageGroup.position.set(-0.08, railY, 0);
    root.add(ladle.carriageGroup);

    // Floor Refractory Receiving Pot directly beneath the parabolic molten pour stream (ZERO floating!)
    const catchPot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.58, 0.5, 0.38, 28),
      this.forgedDarkIronMat
    );
    catchPot.position.set(-0.84, floorY + 0.19, 0);
    root.add(catchPot);

    const catchPool = new THREE.Mesh(
      new THREE.CylinderGeometry(0.49, 0.46, 0.06, 26),
      this.moltenWhiteGoldEmitMat
    );
    catchPool.position.set(-0.84, floorY + 0.36, 0);
    root.add(catchPool);

    // Bridge tie plate connecting catchPot cleanly to rearCol base along floorY so components = 1!
    const floorRailRunner = new THREE.Mesh(
      new THREE.BoxGeometry(2.12, 0.045, 0.24),
      this.forgedDarkIronMat
    );
    floorRailRunner.position.set(0.16, floorY + 0.0225, 0);
    root.add(floorRailRunner);

    return (deploy: number, t: number) => {
      const tilt = THREE.MathUtils.lerp(0.38, 0.82, deploy);
      ladle.setPourState(tilt, t);
      this.moltenFlowMap.offset.y = -t * 1.4;
    };
  }

  /** #02 — Horseshoe Refractory Tundish Basin & Cliff-Edge Molten Cascade Chute */
  private buildRefractoryCascadeLaunderChute(
    root: THREE.Group,
    floorY: number
  ): (deploy: number, t: number) => void {
    const deckY = 1.62;
    const tundish = this.createHorseshoeTundishCascadeUnit(deckY, 1.05);
    tundish.position.set(0.28, floorY, 0);
    root.add(tundish);

    // Adjacent Grated Operator Observation Catwalk + 2-Rail Tubular Guardrails (Reference #1 right side!)
    const catwalkGroup = new THREE.Group();
    catwalkGroup.position.set(0.55, floorY + deckY - 0.12, 1.08);
    root.add(catwalkGroup);

    const catDeck = new THREE.Mesh(
      new THREE.BoxGeometry(1.52, 0.1, 0.92),
      this.forgedDarkIronMat
    );
    catDeck.position.y = -0.05;
    catwalkGroup.add(catDeck);

    const gratTop = new THREE.Mesh(
      new THREE.PlaneGeometry(1.46, 0.86),
      this.openBarGratingMat
    );
    gratTop.rotation.x = -Math.PI * 0.5;
    gratTop.position.y = 0.004;
    catwalkGroup.add(gratTop);

    // Support columns grounding catwalk to floorY
    for (const cx of [-0.62, 0.62]) {
      const colH = deckY - 0.17;
      const col = this.createWBeam(colH, 0.14, 0.12, this.forgedDarkIronMat);
      col.position.set(cx, -colH - 0.05, 0.32);
      catwalkGroup.add(col);
    }

    // 2-Rail Industrial Steel Guardrails around observation deck
    for (const ry of [0.48, 0.96]) {
      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(1.48, 0.024, 0.024),
        this.galvanizedGratingMat
      );
      rail.position.set(0, ry, -0.42);
      catwalkGroup.add(rail);
    }
    for (const px of [-0.7, 0.0, 0.7]) {
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.015, 0.015, 0.98, 10),
        this.galvanizedGratingMat
      );
      post.position.set(px, 0.49, -0.42);
      catwalkGroup.add(post);
    }

    return (deploy: number, t: number) => {
      this.moltenFlowMap.offset.y = -t * (1.2 + deploy * 1.4);
    };
  }

  /** #03 — Elevated Truss Ore-Charging Hopper Bridge & Blast-Furnace Bulkhead */
  private buildOreFluxChargingHopperBridge(
    root: THREE.Group,
    floorY: number
  ): (deploy: number, t: number) => void {
    const bridgeY = floorY + 1.55;

    // 1. Inclined K-Braced Structural Foundry Truss Bents + Grated Hopper Bridge!
    const bridgeGirder = new THREE.Mesh(
      new THREE.BoxGeometry(2.75, 0.18, 0.96),
      this.forgedDarkIronMat
    );
    bridgeGirder.position.set(-0.2, bridgeY, 0.25);
    root.add(bridgeGirder);

    for (const bx of [-1.25, 0.85]) {
      for (const bz of [-0.15, 0.65]) {
        const leg = this.createWBeam(1.56, 0.14, 0.12, this.structuralGunmetalMat);
        leg.position.set(bx, floorY, bz);
        root.add(leg);
      }
    }

    // Diagonal K-strut bracing (matching Reference #1 left foreground angled truss!)
    const diagBrace = this.createWBeam(2.1, 0.13, 0.11, this.forgedDarkIronMat);
    diagBrace.position.set(-1.32, floorY + 0.04, 0.65);
    diagBrace.rotation.z = -0.52;
    root.add(diagBrace);

    // Safety guardrails along Hopper Bridge
    for (const ry of [0.46, 0.92]) {
      const guard = new THREE.Mesh(
        new THREE.BoxGeometry(2.7, 0.022, 0.022),
        this.galvanizedGratingMat
      );
      guard.position.set(-0.2, bridgeY + 0.09 + ry, 0.71);
      root.add(guard);
    }
    for (const px of [-1.45, -0.62, 0.22, 1.05]) {
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.014, 0.014, 0.95, 8),
        this.galvanizedGratingMat
      );
      post.position.set(px, bridgeY + 0.56, 0.71);
      root.add(post);
    }

    // 2. Twin Pyramidal Raw-Ore / Flux Charging Hoppers + Animated Bottom Discharge Gates!
    const slideGates: THREE.Mesh[] = [];
    for (const hx of [-0.78, 0.34]) {
      // Inverted 4-sided pyramidal frustum (ConeGeometry with 4 radial segments rotated 45°!)
      const hopperFunnel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.56, 0.2, 0.58, 4, 1),
        this.structuralGunmetalMat
      );
      hopperFunnel.rotation.y = Math.PI * 0.25;
      hopperFunnel.position.set(hx, bridgeY + 0.38, 0.25);
      root.add(hopperFunnel);

      const topCollar = new THREE.Mesh(
        new THREE.BoxGeometry(0.84, 0.05, 0.84),
        this.forgedDarkIronMat
      );
      topCollar.position.set(hx, bridgeY + 0.68, 0.25);
      root.add(topCollar);

      const gate = new THREE.Mesh(
        new THREE.BoxGeometry(0.34, 0.04, 0.34),
        this.ladleBronzeSteelMat
      );
      gate.position.set(hx, bridgeY - 0.12, 0.25);
      root.add(gate);
      slideGates.push(gate);
    }

    // 3. Rear Armored Blast-Furnace Bulkhead Wall (Circular Hatch + Glowing Peep-Sights + Cyan Trim!)
    const bulkhead = new THREE.Group();
    bulkhead.position.set(0.15, floorY, -0.58);
    root.add(bulkhead);

    const wallPanel = new THREE.Mesh(
      new THREE.BoxGeometry(2.95, 2.65, 0.22),
      this.bulkheadCopperTrimMat
    );
    wallPanel.position.y = 1.325;
    bulkhead.add(wallPanel);

    // Circular bolted inspection vault door + twin glowing peep-sight ports (Reference #1 background!)
    const hatchRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.36, 0.035, 10, 28),
      this.forgedDarkIronMat
    );
    hatchRing.position.set(-0.55, 1.55, 0.12);
    bulkhead.add(hatchRing);

    const sightBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.52, 0.34, 0.08),
      this.forgedDarkIronMat
    );
    sightBox.position.set(0.58, 1.52, 0.13);
    bulkhead.add(sightBox);

    for (const sx of [0.46, 0.7]) {
      const peepPort = new THREE.Mesh(
        new THREE.CylinderGeometry(0.058, 0.058, 0.06, 18),
        this.peepSightBlueWhiteEmitMat
      );
      peepPort.rotation.x = Math.PI * 0.5;
      peepPort.position.set(sx, 1.52, 0.15);
      bulkhead.add(peepPort);
    }

    // Glowing cyan/teal horizontal instrument conduit strips along bulkhead waist
    for (const cy of [0.82, 0.92]) {
      const cyanStrip = new THREE.Mesh(
        new THREE.BoxGeometry(2.92, 0.022, 0.03),
        this.cyanConduitEmitMat
      );
      cyanStrip.position.set(0, cy, 0.125);
      bulkhead.add(cyanStrip);
    }

    // Floor tie girders connecting bridge bents cleanly to bulkhead base
    for (const bx of [-1.25, 0.85]) {
      const tie = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.08, 1.35),
        this.forgedDarkIronMat
      );
      tie.position.set(bx, floorY + 0.04, 0.05);
      root.add(tie);
    }

    return (deploy: number) => {
      const slide = THREE.MathUtils.lerp(0, 0.22, deploy);
      for (let i = 0; i < slideGates.length; i++) {
        slideGates[i].position.x = (i === 0 ? -0.78 : 0.34) + slide;
      }
    };
  }

  /** #04 — Assembled Mega-Foundry Bay #1: 3-Ladle Monorail & Triple Cascade Tundish Hall */
  private buildMegaLadleFoundryBaySlice(
    root: THREE.Group,
    floorY: number
  ): (deploy: number, t: number) => void {
    const railY = 1.62;
    const baySpanZ = 3.85;
    const zPositions = [-1.22, 0.0, 1.22];

    // 1. Structural Overhead Portal Columns + Illuminated Monorail Girder along Z!
    for (const sz of [-1.82, 1.82]) {
      const col = this.createWBeam(railY - floorY + 0.25, 0.18, 0.16, this.forgedDarkIronMat);
      col.position.set(0.85, floorY, sz);
      root.add(col);

      const arm = this.createWBeam(1.25, 0.16, 0.14, this.structuralGunmetalMat);
      arm.rotation.z = Math.PI * 0.5;
      arm.position.set(0.92, railY + 0.16, sz);
      root.add(arm);
    }

    const monorailBeam = this.createWBeam(baySpanZ, 0.2, 0.22, this.structuralGunmetalMat);
    monorailBeam.rotation.x = Math.PI * 0.5;
    monorailBeam.position.set(0.32, railY + 0.08, -baySpanZ * 0.5);
    root.add(monorailBeam);

    for (const xStrip of [0.2, 0.44]) {
      const warmGuide = new THREE.Mesh(
        new THREE.BoxGeometry(0.026, 0.026, baySpanZ - 0.08),
        this.monorailWarmStripEmitMat
      );
      warmGuide.position.set(xStrip, railY - 0.01, 0);
      root.add(warmGuide);
    }

    // Continuous foundry floor base slab tying all 3 cascades & columns into 1 solid assembly
    const subDeck = new THREE.Mesh(
      new THREE.BoxGeometry(2.85, 0.06, baySpanZ + 0.2),
      this.forgedDarkIronMat
    );
    subDeck.position.set(-0.25, floorY + 0.03, 0);
    root.add(subDeck);

    // 2. 3 Staggered Tilting J-Hook Pouring Ladles + 3 Horseshoe Tundish Cascade Spillways!
    const ladles: Array<ReturnType<typeof this.createTiltingCrucibleLadleUnit>> = [];
    for (let i = 0; i < 3; i++) {
      const zPos = zPositions[i];
      const tundish = this.createHorseshoeTundishCascadeUnit(1.52, 0.78);
      tundish.position.set(-0.08, floorY + 0.04, zPos);
      root.add(tundish);

      const ladleUnit = this.createTiltingCrucibleLadleUnit(0.76, 1.38);
      ladleUnit.carriageGroup.position.set(0.32, railY, zPos);
      root.add(ladleUnit.carriageGroup);
      ladles.push(ladleUnit);
    }

    // Rear elevated operator catwalk spanning across all 3 tundishes!
    const rearWalk = new THREE.Mesh(
      new THREE.BoxGeometry(0.72, 0.08, baySpanZ),
      this.structuralGunmetalMat
    );
    rearWalk.position.set(0.86, floorY + 1.46, 0);
    root.add(rearWalk);

    for (const ry of [0.45, 0.88]) {
      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(0.022, 0.022, baySpanZ - 0.1),
        this.galvanizedGratingMat
      );
      rail.position.set(1.18, floorY + 1.5 + ry, 0);
      root.add(rail);
    }
    for (const pz of [-1.8, -0.6, 0.6, 1.8]) {
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.014, 0.014, 0.92, 8),
        this.galvanizedGratingMat
      );
      post.position.set(1.18, floorY + 1.96, pz);
      root.add(post);
    }

    return (deploy: number, t: number) => {
      for (let i = 0; i < ladles.length; i++) {
        const phaseTilt = THREE.MathUtils.lerp(0.45, 0.78, deploy) + Math.sin(t * 0.8 + i * 0.9) * 0.06;
        ladles[i].setPourState(phaseTilt, t + i * 0.7);
      }
      this.moltenFlowMap.offset.y = -t * 1.5;
    };
  }

  /** #05 — Inclined Multi-Pipe Hydraulic Strand Boom & Mill-Green Portal */
  private buildDiagonalHydraulicBilletBoom(
    root: THREE.Group,
    floorY: number
  ): (deploy: number, t: number) => void {
    const portalTopY = floorY + 2.68;

    // 1. Mill-Green Wide-Flange Portal Column + Overhead Header Stub + Yellow-Railed Catwalk!
    for (const sz of [-0.48, 0.48]) {
      const greenCol = this.createWBeam(2.68, 0.2, 0.18, this.millGreenSteelMat);
      greenCol.position.set(-1.12, floorY, sz);
      root.add(greenCol);
    }

    const topHeader = this.createWBeam(1.24, 0.2, 0.18, this.millGreenSteelMat);
    topHeader.rotation.x = Math.PI * 0.5;
    topHeader.position.set(-1.12, portalTopY - 0.1, -0.62);
    root.add(topHeader);

    // Cantilevered Mill-Green Operator Catwalk + Safety-Yellow Handrails (Reference #2 left!)
    const catwalkY = floorY + 1.48;
    const catFrame = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 0.12, 1.24),
      this.millGreenSteelMat
    );
    catFrame.position.set(-0.72, catwalkY, 0);
    root.add(catFrame);

    const catGrat = new THREE.Mesh(
      new THREE.PlaneGeometry(0.7, 1.18),
      this.openBarGratingMat
    );
    catGrat.rotation.x = -Math.PI * 0.5;
    catGrat.position.set(-0.72, catwalkY + 0.062, 0);
    root.add(catGrat);

    for (const ry of [0.48, 0.96]) {
      const yRail = new THREE.Mesh(
        new THREE.CylinderGeometry(0.016, 0.016, 1.22, 10),
        this.safetyYellowRailMat
      );
      yRail.rotation.x = Math.PI * 0.5;
      yRail.position.set(-0.37, catwalkY + 0.06 + ry, 0);
      root.add(yRail);
    }
    for (const pz of [-0.56, 0.0, 0.56]) {
      const yPost = new THREE.Mesh(
        new THREE.CylinderGeometry(0.016, 0.016, 0.98, 10),
        this.safetyYellowRailMat
      );
      yPost.position.set(-0.37, catwalkY + 0.55, pz);
      root.add(yPost);
    }

    // 2. 40°-Inclined Multi-Pipe Hydraulic Strand Boom descending onto Glowing Billet Bed!
    const boom = this.createDiagonalMultiPipeStrandBoom(
      new THREE.Vector3(-1.02, portalTopY - 0.16, 0),
      new THREE.Vector3(0.82, floorY + 0.36, 0)
    );
    root.add(boom);

    // 3. Lower Strand Roller-Bed Section + Radiant 1100°C Continuous-Cast Steel Billet!
    const bedFrame = new THREE.Mesh(
      new THREE.BoxGeometry(2.65, 0.22, 0.72),
      this.forgedDarkIronMat
    );
    bedFrame.position.set(0.05, floorY + 0.11, 0);
    root.add(bedFrame);

    const underGlow = new THREE.Mesh(
      new THREE.BoxGeometry(2.45, 0.04, 0.54),
      this.underBedFurnaceGlowMat
    );
    underGlow.position.set(0.05, floorY + 0.23, 0);
    root.add(underGlow);

    const billet = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 0.14, 0.16),
      this.incandescentBilletEmitMat
    );
    billet.position.set(0.15, floorY + 0.34, 0);
    root.add(billet);

    return (deploy: number, t: number) => {
      billet.position.x = 0.05 + Math.sin(t * 0.9 + deploy * 2.0) * 0.16;
    };
  }

  /** #06 — Vertical-Motorized Billet Pinch-Roll Stands & Drooping Hose Header */
  private buildPinchRollWithdrawalStandLine(
    root: THREE.Group,
    floorY: number
  ): (deploy: number, t: number) => void {
    const strandZs = [-0.72, 0.0, 0.72];
    const strandY = 0.38;

    // Continuous Steel Sub-Skid Base uniting all 3 Pinch-Roll Stands!
    const baseSkid = new THREE.Mesh(
      new THREE.BoxGeometry(1.68, 0.08, 2.24),
      this.forgedDarkIronMat
    );
    baseSkid.position.set(0, floorY + 0.04, 0);
    root.add(baseSkid);

    const rolls: THREE.Mesh[] = [];
    const billets: THREE.Mesh[] = [];

    for (let i = 0; i < strandZs.length; i++) {
      const sz = strandZs[i];
      const stand = this.createPinchRollStandUnit(strandY);
      stand.group.position.set(0, floorY + 0.06, sz);
      root.add(stand.group);
      rolls.push(stand.upperRoll, stand.lowerRoll);

      // Glowing Incandescent Square Billet passing directly between the Pinch Rolls!
      const billet = new THREE.Mesh(
        new THREE.BoxGeometry(1.75, 0.13, 0.14),
        this.incandescentBilletEmitMat
      );
      billet.position.set(0, floorY + 0.06 + strandY, sz);
      root.add(billet);
      billets.push(billet);
    }

    // Overhead Black Cooling/Hydraulic Distribution Header + Drooping U-Loop Hoses (Reference #2!)
    const headerY = floorY + 1.02;
    const headerX = -0.44;
    const headerPipe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.036, 2.16, 18),
      this.forgedDarkIronMat
    );
    headerPipe.rotation.x = Math.PI * 0.5;
    headerPipe.position.set(headerX, headerY, 0);
    root.add(headerPipe);

    for (const sz of [-0.96, 0.96]) {
      const hPost = new THREE.Mesh(
        new THREE.CylinderGeometry(0.022, 0.022, headerY - floorY, 10),
        this.structuralGunmetalMat
      );
      hPost.position.set(headerX, floorY + (headerY - floorY) * 0.5, sz);
      root.add(hPost);
    }

    // Signature U-Looped Flexible Armored Hoses feeding each Pinch-Roll Stand!
    for (const sz of strandZs) {
      const hoseCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(headerX, headerY, sz - 0.14),
        new THREE.Vector3(headerX - 0.06, headerY - 0.34, sz - 0.06),
        new THREE.Vector3(-0.2, headerY - 0.38, sz + 0.04),
        new THREE.Vector3(-0.14, floorY + 0.94, sz + 0.08),
      ]);
      const hoseMesh = new THREE.Mesh(
        new THREE.TubeGeometry(hoseCurve, 20, 0.016, 10, false),
        this.rubberArmoredHoseMat
      );
      root.add(hoseMesh);
    }

    return (deploy: number, t: number) => {
      const spin = t * (1.2 + deploy * 1.5);
      for (let i = 0; i < rolls.length; i++) {
        rolls[i].rotation.z = (i % 2 === 0 ? 1 : -1) * spin;
      }
      for (let b = 0; b < billets.length; b++) {
        billets[b].position.x = Math.sin(t * 0.8 + b) * 0.12;
      }
    };
  }

  /** #07 — Glowing Billet Run-Out Roller Table & Blue Gooseneck Cooling-Water Manifold */
  private buildIncandescentBilletRollerBedAndCoolingSkid(
    root: THREE.Group,
    floorY: number
  ): (deploy: number, t: number) => void {
    const strandZs = [-0.52, 0.08, 0.68];
    const rollerY = floorY + 0.32;

    // 1. Multi-Strand Water-Cooled Run-Out Roller Bed + Fiery Under-Bed Scale Trough!
    const bedBase = new THREE.Mesh(
      new THREE.BoxGeometry(2.55, 0.14, 2.08),
      this.forgedDarkIronMat
    );
    bedBase.position.set(0.15, floorY + 0.07, 0);
    root.add(bedBase);

    const fieryPan = new THREE.Mesh(
      new THREE.BoxGeometry(2.38, 0.04, 1.62),
      this.underBedFurnaceGlowMat
    );
    fieryPan.position.set(0.15, floorY + 0.15, 0.08);
    root.add(fieryPan);

    // Side C-channel roller rails + 8 Motorized Steel Conveyor Rollers!
    for (const sz of [-0.78, 0.94]) {
      const sideRail = new THREE.Mesh(
        new THREE.BoxGeometry(2.5, 0.24, 0.08),
        this.structuralGunmetalMat
      );
      sideRail.position.set(0.15, floorY + 0.24, sz);
      root.add(sideRail);
    }

    const conveyorRollers: THREE.Mesh[] = [];
    for (let r = 0; r < 8; r++) {
      const rx = -0.92 + r * 0.31;
      const roller = new THREE.Mesh(
        new THREE.CylinderGeometry(0.048, 0.048, 1.68, 16),
        this.galvanizedGratingMat
      );
      roller.rotation.x = Math.PI * 0.5;
      roller.position.set(rx, rollerY - 0.055, 0.08);
      root.add(roller);
      conveyorRollers.push(roller);
    }

    // 3 Blazing Orange-White Continuous-Cast Square Steel Billets riding on the Rollers!
    const billets: THREE.Mesh[] = [];
    for (const sz of strandZs) {
      const billet = new THREE.Mesh(
        new THREE.BoxGeometry(2.28, 0.13, 0.14),
        this.incandescentBilletEmitMat
      );
      billet.position.set(0.15, rollerY + 0.06, sz);
      root.add(billet);
      billets.push(billet);
    }

    // 2. Foreground Mill-Blue Cooling-Water Header Tank & Twin 180° Gooseneck U-Bend Pipes (Reference #2!)
    const tankZ = -0.92;
    const tankY = floorY + 0.68;
    const tankBox = new THREE.Mesh(
      new THREE.BoxGeometry(1.48, 0.26, 0.34),
      this.millCobaltBlueMat
    );
    tankBox.position.set(-0.28, tankY, tankZ);
    root.add(tankBox);

    for (const lx of [-0.95, 0.38]) {
      for (const lz of [tankZ - 0.13, tankZ + 0.13]) {
        const leg = new THREE.Mesh(
          new THREE.BoxGeometry(0.065, tankY - floorY, 0.065),
          this.millCobaltBlueMat
        );
        leg.position.set(lx, floorY + (tankY - floorY) * 0.5, lz);
        root.add(leg);
      }
    }

    // Twin 180° Sweeping Gooseneck Cooling-Water Pipes arching from top of Blue Tank down to Bed Manifold!
    for (const gx of [-0.62, 0.06]) {
      const gooseCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(gx, tankY + 0.12, tankZ - 0.05),
        new THREE.Vector3(gx, tankY + 0.42, tankZ + 0.02),
        new THREE.Vector3(gx, tankY + 0.42, tankZ + 0.26),
        new THREE.Vector3(gx, floorY + 0.26, tankZ + 0.28),
      ]);
      const goosePipe = new THREE.Mesh(
        new THREE.TubeGeometry(gooseCurve, 24, 0.044, 16, false),
        this.structuralGunmetalMat
      );
      root.add(goosePipe);
    }

    return (deploy: number, t: number) => {
      for (const rl of conveyorRollers) {
        rl.rotation.y = t * 2.2;
      }
      for (let i = 0; i < billets.length; i++) {
        billets[i].position.x = 0.15 + Math.sin(t * 0.85 + i * 1.1 + deploy) * 0.14;
      }
    };
  }

  /** #08 — Assembled Mega-Factory #2: 4-Strand Continuous Billet Caster Hall (Reference #2!) */
  private buildMultiStrandCasterMegaBay(
    root: THREE.Group,
    floorY: number
  ): (deploy: number, t: number) => void {
    const strandZs = [-1.14, -0.38, 0.38, 1.14];
    const portalTopY = floorY + 2.75;
    const strandY = 0.34;

    // 1. Unified Multi-Strand Foundry Floor Deck + Fiery Radiant Under-Bed Glow!
    const masterBase = new THREE.Mesh(
      new THREE.BoxGeometry(3.75, 0.14, 3.35),
      this.forgedDarkIronMat
    );
    masterBase.position.set(0.1, floorY + 0.07, 0);
    root.add(masterBase);

    const masterGlow = new THREE.Mesh(
      new THREE.BoxGeometry(3.45, 0.04, 2.75),
      this.underBedFurnaceGlowMat
    );
    masterGlow.position.set(0.15, floorY + 0.15, 0);
    root.add(masterGlow);

    // 2. Mill-Green Overhead Structural Portal Frame + Cantilevered Yellow-Railed Catwalk (-X)!
    for (const pz of [-1.52, 0.0, 1.52]) {
      const greenCol = this.createWBeam(2.75, 0.19, 0.17, this.millGreenSteelMat);
      greenCol.position.set(-1.48, floorY, pz);
      root.add(greenCol);
    }

    const portalGirder = this.createWBeam(3.28, 0.22, 0.18, this.millGreenSteelMat);
    portalGirder.rotation.x = Math.PI * 0.5;
    portalGirder.position.set(-1.48, portalTopY - 0.11, -1.64);
    root.add(portalGirder);

    const catwalkY = floorY + 1.52;
    const catFrame = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.1, 3.24),
      this.millGreenSteelMat
    );
    catFrame.position.set(-1.08, catwalkY, 0);
    root.add(catFrame);

    for (const ry of [0.46, 0.92]) {
      const yRail = new THREE.Mesh(
        new THREE.CylinderGeometry(0.015, 0.015, 3.2, 10),
        this.safetyYellowRailMat
      );
      yRail.rotation.x = Math.PI * 0.5;
      yRail.position.set(-0.76, catwalkY + 0.05 + ry, 0);
      root.add(yRail);
    }
    for (const pz of [-1.55, -0.52, 0.52, 1.55]) {
      const yPost = new THREE.Mesh(
        new THREE.CylinderGeometry(0.015, 0.015, 0.95, 8),
        this.safetyYellowRailMat
      );
      yPost.position.set(-0.76, catwalkY + 0.52, pz);
      root.add(yPost);
    }

    // 3. 4 Parallel Inclined Multi-Pipe Hydraulic Strand Booms + 4 Glowing Billets + 4 Pinch-Roll Stands!
    const billets: THREE.Mesh[] = [];
    const rolls: THREE.Mesh[] = [];

    for (let i = 0; i < strandZs.length; i++) {
      const sz = strandZs[i];

      // 40° Inclined Multi-Pipe Hydraulic Strand Boom
      const boom = this.createDiagonalMultiPipeStrandBoom(
        new THREE.Vector3(-1.36, portalTopY - 0.18, sz),
        new THREE.Vector3(0.42, floorY + 0.36, sz)
      );
      root.add(boom);

      // Vertical-Motorized Pinch-Roll Stand downstream at x = +1.05
      const prStand = this.createPinchRollStandUnit(strandY);
      prStand.group.position.set(1.05, floorY + 0.08, sz);
      root.add(prStand.group);
      rolls.push(prStand.upperRoll, prStand.lowerRoll);

      // Radiant 1100°C Continuous-Cast Billet Strand spanning the full length!
      const billet = new THREE.Mesh(
        new THREE.BoxGeometry(3.35, 0.125, 0.14),
        this.incandescentBilletEmitMat
      );
      billet.position.set(0.22, floorY + 0.08 + strandY, sz);
      root.add(billet);
      billets.push(billet);
    }

    // Overhead Cooling/Hydraulic Header across all 4 Pinch-Roll Stands + Drooping U-Hoses!
    const headerPipe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.032, 2.85, 16),
      this.forgedDarkIronMat
    );
    headerPipe.rotation.x = Math.PI * 0.5;
    headerPipe.position.set(0.66, floorY + 1.02, 0);
    root.add(headerPipe);

    for (const sz of strandZs) {
      const uHose = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.66, floorY + 1.02, sz - 0.1),
        new THREE.Vector3(0.62, floorY + 0.68, sz),
        new THREE.Vector3(0.88, floorY + 0.72, sz + 0.06),
        new THREE.Vector3(0.95, floorY + 0.94, sz + 0.06),
      ]);
      root.add(
        new THREE.Mesh(
          new THREE.TubeGeometry(uHose, 16, 0.014, 8, false),
          this.rubberArmoredHoseMat
        )
      );
    }

    // 4. Foreground Left Mill-Blue Cooling-Water Header Trough + Twin 180° Gooseneck Pipes!
    const fgZ = -1.52;
    const fgY = floorY + 0.68;
    const blueTrough = new THREE.Mesh(
      new THREE.BoxGeometry(1.38, 0.24, 0.3),
      this.millCobaltBlueMat
    );
    blueTrough.position.set(-0.35, fgY, fgZ);
    root.add(blueTrough);

    for (const lx of [-0.96, 0.26]) {
      const leg = new THREE.Mesh(
        new THREE.BoxGeometry(0.065, fgY - floorY, 0.26),
        this.millCobaltBlueMat
      );
      leg.position.set(lx, floorY + (fgY - floorY) * 0.5, fgZ);
      root.add(leg);
    }

    for (const gx of [-0.66, -0.04]) {
      const goose = new THREE.CatmullRomCurve3([
        new THREE.Vector3(gx, fgY + 0.1, fgZ - 0.04),
        new THREE.Vector3(gx, fgY + 0.38, fgZ + 0.02),
        new THREE.Vector3(gx, fgY + 0.38, fgZ + 0.24),
        new THREE.Vector3(gx, floorY + 0.24, fgZ + 0.26),
      ]);
      root.add(
        new THREE.Mesh(
          new THREE.TubeGeometry(goose, 20, 0.038, 14, false),
          this.structuralGunmetalMat
        )
      );
    }

    return (deploy: number, t: number) => {
      const spin = t * (1.3 + deploy * 1.4);
      for (let i = 0; i < rolls.length; i++) {
        rolls[i].rotation.z = (i % 2 === 0 ? 1 : -1) * spin;
      }
      for (let b = 0; b < billets.length; b++) {
        billets[b].position.x = 0.22 + Math.sin(t * 0.8 + b * 0.85) * 0.14;
      }
    };
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.rivetSphereGeo.dispose();
    this.hexBoltGeo.dispose();
    this.ladleRivetedMap.dispose();
    this.moltenFlowMap.dispose();
    this.gratingColorMap.dispose();
    this.gratingAlphaMap.dispose();
  }

  // ===========================================================================
  // PROCEDURAL METALLURGICAL TEXTURES
  // ===========================================================================

  private makeRivetedBronzeBoilerTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0.0, '#9c6844');
    grad.addColorStop(0.5, '#7c5338');
    grad.addColorStop(1.0, '#4f382a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    // Subtle vertical rolling-mill plate seams & rivet dots
    ctx.strokeStyle = 'rgba(25,18,14,0.45)';
    ctx.lineWidth = 3;
    for (let x = 0; x < 256; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 256);
      ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private makeMoltenStreamTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#fff5b8';
    ctx.fillRect(0, 0, 128, 256);

    for (let y = 0; y < 256; y += 16) {
      ctx.fillStyle = y % 32 === 0 ? '#ffd262' : '#ff9824';
      ctx.fillRect((y * 13) % 90, y, 28, 10);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 2);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private makeGratingTextures(): {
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

    ctxC.fillStyle = '#14171c';
    ctxC.fillRect(0, 0, 128, 128);
    ctxA.fillStyle = '#000000';
    ctxA.fillRect(0, 0, 128, 128);

    ctxC.fillStyle = '#a8b3c0';
    ctxA.fillStyle = '#ffffff';
    for (let y = 0; y < 128; y += 16) {
      ctxC.fillRect(0, y, 128, 5);
      ctxA.fillRect(0, y, 128, 5);
    }
    for (let x = 0; x < 128; x += 32) {
      ctxC.fillRect(x, 0, 4, 128);
      ctxA.fillRect(x, 0, 4, 128);
    }

    const colorMap = new THREE.CanvasTexture(cCol);
    const alphaMap = new THREE.CanvasTexture(cAlp);
    colorMap.wrapS = colorMap.wrapT = THREE.RepeatWrapping;
    alphaMap.wrapS = alphaMap.wrapT = THREE.RepeatWrapping;
    colorMap.repeat.set(5, 5);
    alphaMap.repeat.set(5, 5);
    colorMap.colorSpace = THREE.SRGBColorSpace;
    return { colorMap, alphaMap };
  }
}
