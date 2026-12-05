// .cache/run-cad-audit.ts
import * as THREE5 from "three";

// src/world/industrialCranesProps.ts
import * as THREE from "three";
var CRANE_PROP_CATALOG = [
  {
    id: "MAGNETIC_GANTRY_CRANE",
    index: 1,
    code: "MAG-01",
    name: "Overhead Dual-Rail Container Spreader Clamp Crane",
    category: "Twin-Bogie Monorail, Arched Crossheads & Overhead Container Clamps",
    summary: "Twin overhead box rails, pillow-block hoist drums, 8 pulley-reeved steel cables, tie-rod slide-beams, and 4 sculpted downward-wrapping overhead container clamp grippers with ribbed friction pads & vertical guide lights.",
    defaultCamDist: 3.35,
    defaultCamPitch: -0.14,
    defaultCamYaw: -0.62,
    targetOffsetY: 0.12,
    floorY: -1.65,
    showCeilingBeam: false
  },
  {
    id: "KODEX_BEACON_TOWER_CRANE",
    index: 2,
    code: "KODEX K4",
    name: "Kodex K4 Internal-Hoist Beacon Tower Crane",
    category: "Engineered Base Plinth, Internal Masthead & Single-Pulley Snatch Block",
    summary: "Custom engineered octagonal buttressed base plinth, X-braced KODEX mast, 24-tooth slewing gear, rounded internal-hoist masthead with K4 fin & jib catch, dual K 500 pods, and 1 single-plane triangle pulley snatch-block spreader.",
    defaultCamDist: 4.35,
    defaultCamPitch: 0.08,
    defaultCamYaw: 0.52,
    targetOffsetY: 0.35,
    floorY: -1.85,
    showCeilingBeam: false
  },
  {
    id: "T9_HYDRAULIC_PISTON_GANTRY",
    index: 3,
    code: "02 T9-HVY",
    name: "02 T9-Heavy Piston & Overhead Container Clamp Gantry",
    category: "Flanged I-Beam Bogies, Tie-Rod Dampers & Sculpted Container Clamps",
    summary: "Ceiling I-beam straddled by 8 flanged bogie wheels on a CAT-yellow 02 bridge, 3 flanged hydraulic rams, 4 tie-rod dampers, and sculpted beveled crosshead arches with 4 inward-clamping downward container jaws.",
    defaultCamDist: 3.55,
    defaultCamPitch: -0.24,
    defaultCamYaw: 0.58,
    targetOffsetY: 0.18,
    floorY: -1.75,
    showCeilingBeam: false
  },
  {
    id: "MARS_500TR_PEDESTAL_CRANE",
    index: 4,
    code: "500TR",
    name: "Mars 500TR Continuous-Reeved Pedestal Crane",
    category: "Engineered Base, Continuous Helical 6-Part Reeving & Aux Whip Hook",
    summary: "Engineered octagonal plinth, flush planetary winches, welded boom-heel fairlead gantry, unified 3-sheave + rooster nose head, continuous unbroken helical-reeved 6-part hook block with groove wraps, and auxiliary overhaul ball.",
    defaultCamDist: 3.75,
    defaultCamPitch: 0.16,
    defaultCamYaw: 0.64,
    targetOffsetY: 0.15,
    floorY: -1.35,
    showCeilingBeam: false
  },
  {
    id: "ALPHA_B1_SPIDER_RESCUE_CRANE",
    index: 5,
    code: "ALPHA B1",
    name: "Alpha B1 / 700TR Tracked Spider Rescue Crane",
    category: "Kingpin Clevis Outriggers, FOPS Roll-Cage, Winch Pulleys & Bio-Pod",
    summary: "Bogie-detailed crawler tracks, FOPS-caged lime cab, 4 kingpin-clevis wishbone legs with tie-rod rams & ribbed adsorption pads, valve manifold gauges, drag-chain B1 boom, 4-fall rescue pulley block, nose claw, and hazmat pod.",
    defaultCamDist: 4.15,
    defaultCamPitch: 0.26,
    defaultCamYaw: -0.58,
    targetOffsetY: -0.15,
    floorY: -1.32,
    showCeilingBeam: false
  }
];
var IndustrialCranesLibrary = class {
  // Procedural Industrial Stencil & Hazard Maps
  yellowBlackHazardMap;
  orangeYellowHazardMap;
  redWhiteBallastMap;
  kodexMastMap;
  kodexFinK4Map;
  k500WeightMap;
  t9Cheek02Map;
  dangerBeamMap;
  marsBoom500Map;
  alphaB1HeadMap;
  treadGrouserMap;
  cableDrumGrooveMap;
  // Shared PBR Materials
  stealthCharcoalMat;
  gunmetalFrameMat;
  darkIronMat;
  brushedArmorSilverMat;
  chromePistonMat;
  brassFittingMat;
  wiperSealTealMat;
  rubberHoseMat;
  safetyYellowMat;
  catYellowArmorMat;
  kodexOrangeMat;
  kodexBlueMat;
  crimsonRedMat;
  marsCreamWhiteMat;
  limeRescueGreenMat;
  weatheredHookGoldMat;
  steelWireMat;
  cabGlassMat;
  // Emissive Materials
  redBeaconEmitMat;
  emeraldLockEmitMat;
  whiteMagFluxEmitMat;
  amberWorkLightEmitMat;
  limeBioCoreEmitMat;
  emitMicroBolts = true;
  constructor() {
    this.yellowBlackHazardMap = this.makeHazardStripeTexture("#eab328", "#17191d");
    this.orangeYellowHazardMap = this.makeHazardStripeTexture("#e3641b", "#eab832");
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
      color: 2040360,
      roughness: 0.44,
      metalness: 0.62
    });
    this.gunmetalFrameMat = new THREE.MeshStandardMaterial({
      color: 3883081,
      roughness: 0.39,
      metalness: 0.72
    });
    this.darkIronMat = new THREE.MeshStandardMaterial({
      color: 2500912,
      roughness: 0.52,
      metalness: 0.68
    });
    this.brushedArmorSilverMat = new THREE.MeshStandardMaterial({
      color: 12765394,
      roughness: 0.29,
      metalness: 0.84
    });
    this.chromePistonMat = new THREE.MeshStandardMaterial({
      color: 15791354,
      roughness: 0.11,
      metalness: 0.97
    });
    this.brassFittingMat = new THREE.MeshStandardMaterial({
      color: 13935682,
      roughness: 0.26,
      metalness: 0.88
    });
    this.wiperSealTealMat = new THREE.MeshStandardMaterial({
      color: 1934491,
      roughness: 0.35,
      metalness: 0.22
    });
    this.rubberHoseMat = new THREE.MeshStandardMaterial({
      color: 1382171,
      roughness: 0.76,
      metalness: 0.16
    });
    this.safetyYellowMat = new THREE.MeshStandardMaterial({
      color: 15447076,
      roughness: 0.36,
      metalness: 0.28
    });
    this.catYellowArmorMat = new THREE.MeshStandardMaterial({
      color: 14657836,
      roughness: 0.38,
      metalness: 0.32
    });
    this.kodexOrangeMat = new THREE.MeshStandardMaterial({
      color: 13922599,
      roughness: 0.42,
      metalness: 0.26
    });
    this.kodexBlueMat = new THREE.MeshStandardMaterial({
      color: 2713800,
      roughness: 0.36,
      metalness: 0.42
    });
    this.crimsonRedMat = new THREE.MeshStandardMaterial({
      color: 13185064,
      roughness: 0.38,
      metalness: 0.32
    });
    this.marsCreamWhiteMat = new THREE.MeshStandardMaterial({
      color: 14868439,
      roughness: 0.43,
      metalness: 0.2
    });
    this.limeRescueGreenMat = new THREE.MeshStandardMaterial({
      color: 9621289,
      roughness: 0.34,
      metalness: 0.24
    });
    this.weatheredHookGoldMat = new THREE.MeshStandardMaterial({
      color: 12883765,
      roughness: 0.52,
      metalness: 0.46
    });
    this.steelWireMat = new THREE.MeshStandardMaterial({
      color: 10134190,
      roughness: 0.32,
      metalness: 0.88
    });
    this.cabGlassMat = new THREE.MeshPhysicalMaterial({
      color: 2107956,
      roughness: 0.1,
      metalness: 0.1,
      transmission: 0.58,
      transparent: true,
      opacity: 0.78,
      ior: 1.5
    });
    this.redBeaconEmitMat = new THREE.MeshStandardMaterial({
      color: 16726832,
      emissive: new THREE.Color(16722463),
      emissiveIntensity: 3.4,
      roughness: 0.2
    });
    this.emeraldLockEmitMat = new THREE.MeshStandardMaterial({
      color: 5439386,
      emissive: new THREE.Color(1894518),
      emissiveIntensity: 3.1,
      roughness: 0.2
    });
    this.whiteMagFluxEmitMat = new THREE.MeshStandardMaterial({
      color: 16777215,
      emissive: new THREE.Color(15660799),
      emissiveIntensity: 3.6,
      roughness: 0.15
    });
    this.amberWorkLightEmitMat = new THREE.MeshStandardMaterial({
      color: 16770206,
      emissive: new THREE.Color(16757800),
      emissiveIntensity: 3.5,
      roughness: 0.18
    });
    this.limeBioCoreEmitMat = new THREE.MeshStandardMaterial({
      color: 14286722,
      emissive: new THREE.Color(10024236),
      emissiveIntensity: 2.9,
      roughness: 0.2
    });
  }
  getSpec(id) {
    return CRANE_PROP_CATALOG.find((c) => c.id === id) || CRANE_PROP_CATALOG[0];
  }
  createCrane(id, includeMicroBolts = true) {
    this.emitMicroBolts = includeMicroBolts;
    const spec = this.getSpec(id);
    const root = new THREE.Group();
    root.name = `CraneProp_${id}`;
    let updateKinematics = () => {
    };
    switch (id) {
      case "MAGNETIC_GANTRY_CRANE":
        updateKinematics = this.buildMagneticGantryCrane(root);
        break;
      case "KODEX_BEACON_TOWER_CRANE":
        updateKinematics = this.buildKodexBeaconTowerCrane(root);
        break;
      case "T9_HYDRAULIC_PISTON_GANTRY":
        updateKinematics = this.buildT9HydraulicPistonGantry(root);
        break;
      case "MARS_500TR_PEDESTAL_CRANE":
        updateKinematics = this.buildMars500TrPedestalCrane(root);
        break;
      case "ALPHA_B1_SPIDER_RESCUE_CRANE":
        updateKinematics = this.buildAlphaB1SpiderRescueCrane(root);
        break;
    }
    root.traverse((obj) => {
      if (obj.isMesh) {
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
  makeHexBolt(radius = 0.011, height = 0.012) {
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
  createTwinEarClevisBracket(widthX = 0.09, earHeightY = 0.075, spanZ = 0.08, plateMat) {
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
      for (const bz of [-(spanZ * 0.5 + 8e-3), spanZ * 0.5 + 8e-3]) {
        const bolt = this.makeHexBolt(75e-4, 9e-3);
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
        new THREE.CylinderGeometry(widthX * 0.2, widthX * 0.2, earThick + 6e-3, 12),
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
        new THREE.CylinderGeometry(widthX * 0.16, widthX * 0.16, 6e-3, 8),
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
  createBoltedGussetBracket(legLen = 0.095, widthZ = 0.075, mat) {
    const m = mat || this.brushedArmorSilverMat;
    const g = new THREE.Group();
    const thick = 0.012;
    const horizPlate = new THREE.Mesh(new THREE.BoxGeometry(legLen, thick, widthZ), m);
    horizPlate.position.set(legLen * 0.5, thick * 0.5, 0);
    g.add(horizPlate);
    const vertPlate = new THREE.Mesh(new THREE.BoxGeometry(thick, legLen, widthZ), m);
    vertPlate.position.set(thick * 0.5, legLen * 0.5, 0);
    g.add(vertPlate);
    for (const zRib of [-widthZ * 0.34, widthZ * 0.34]) {
      const rib = new THREE.Mesh(
        new THREE.BoxGeometry(legLen * 0.92, legLen * 0.24, 9e-3),
        this.gunmetalFrameMat
      );
      rib.position.set(legLen * 0.42, legLen * 0.42, zRib);
      rib.rotation.z = -Math.PI * 0.25;
      g.add(rib);
    }
    for (const zB of [-widthZ * 0.28, widthZ * 0.28]) {
      const b1 = this.makeHexBolt(7e-3, 9e-3);
      b1.position.set(legLen * 0.72, thick, zB);
      g.add(b1);
      const b2 = this.makeHexBolt(7e-3, 9e-3);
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
  createPillowBlockBracket(boreRadius = 0.032, thicknessZ = 0.046, mat) {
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
      new THREE.CylinderGeometry(boreRadius * 1.14, boreRadius * 1.14, thicknessZ + 6e-3, 14),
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
  createBoltedSplicePlate(wX, hY, thickZ = 0.012, cols = 3, rows = 2, mat) {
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
        const bolt = this.makeHexBolt(Math.min(wX, hY) * 0.085, 9e-3);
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
  createGroovedPulleySheave(outerRadius = 0.068, widthZ = 0.032, rimMat) {
    const g = new THREE.Group();
    const m = rimMat || this.brassFittingMat;
    for (const zSide of [-1, 1]) {
      const flange = new THREE.Mesh(
        new THREE.CylinderGeometry(outerRadius, outerRadius, widthZ * 0.24, 20),
        m
      );
      flange.rotation.x = Math.PI * 0.5;
      flange.position.z = zSide * (widthZ * 0.38);
      g.add(flange);
    }
    const grooveCore = new THREE.Mesh(
      new THREE.CylinderGeometry(outerRadius * 0.78, outerRadius * 0.78, widthZ * 0.56, 20),
      this.stealthCharcoalMat
    );
    grooveCore.rotation.x = Math.PI * 0.5;
    g.add(grooveCore);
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
  createTieRodHydraulicActuator(barrelRadius, barrelLen, rodBaseLen, barrelPaintMat) {
    const group = new THREE.Group();
    const barrelGroup = new THREE.Group();
    const rodGroup = new THREE.Group();
    group.add(barrelGroup);
    group.add(rodGroup);
    const bMat = barrelPaintMat || this.darkIronMat;
    const glandW = barrelRadius * 2.35;
    const glandH = Math.max(0.018, barrelLen * 0.11);
    const rearEye = new THREE.Mesh(
      new THREE.CylinderGeometry(barrelRadius * 0.72, barrelRadius * 0.72, barrelRadius * 1.2, 14),
      this.gunmetalFrameMat
    );
    rearEye.rotation.x = Math.PI * 0.5;
    barrelGroup.add(rearEye);
    const yStart = barrelRadius * 0.65;
    const barrelMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(barrelRadius, barrelRadius, barrelLen, 18),
      bMat
    );
    barrelMesh.position.y = yStart + barrelLen * 0.5;
    barrelGroup.add(barrelMesh);
    for (const gy of [yStart + glandH * 0.5, yStart + barrelLen - glandH * 0.5]) {
      const gland = new THREE.Mesh(
        new THREE.BoxGeometry(glandW, glandH, glandW),
        this.gunmetalFrameMat
      );
      gland.position.y = gy;
      barrelGroup.add(gland);
    }
    const tieOff = glandW * 0.39;
    const tieR = Math.max(28e-4, barrelRadius * 0.11);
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
    const wiper = new THREE.Mesh(
      new THREE.CylinderGeometry(barrelRadius * 0.72, barrelRadius * 0.78, glandH * 0.55, 14),
      this.wiperSealTealMat
    );
    wiper.position.y = yStart + barrelLen + glandH * 0.25;
    barrelGroup.add(wiper);
    for (const py of [yStart + glandH * 1.25, yStart + barrelLen - glandH * 1.25]) {
      const port = new THREE.Mesh(
        new THREE.CylinderGeometry(barrelRadius * 0.24, barrelRadius * 0.24, barrelRadius * 0.85, 8),
        this.brassFittingMat
      );
      port.rotation.z = Math.PI * 0.5;
      port.position.set(barrelRadius * 1.18, py, 0);
      barrelGroup.add(port);
    }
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
  updateTieRodHydraulicActuator(act, pA, pB) {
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
  createHydraulicHose(points, radius = 85e-4) {
    const curve = new THREE.CatmullRomCurve3(points);
    const geo = new THREE.TubeGeometry(curve, 18, radius, 8, false);
    return new THREE.Mesh(geo, this.rubberHoseMat);
  }
  /** Positions & stretches a unit-height (1.0m along Y) cylinder cleanly between pA and pB */
  placeSpanningWire(mesh, pA, pB) {
    const d = pB.clone().sub(pA);
    const len = Math.max(5e-3, d.length());
    mesh.scale.set(1, len, 1);
    mesh.position.copy(pA).addScaledVector(d, 0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  }
  /**
   * Custom Engineered Octagonal Cruciform Crane Base Foundation Plinth
   * (Bottom sits 100% flush at y = 0; top deck at y = height)
   */
  createEngineeredCraneFoundation(outerRadius = 0.68, height = 0.14) {
    const g = new THREE.Group();
    const hazardMat = new THREE.MeshStandardMaterial({
      map: this.yellowBlackHazardMap,
      roughness: 0.46,
      metalness: 0.28
    });
    const octShape = new THREE.Shape();
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2 + Math.PI / 8;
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
      bevelSegments: 3
    });
    slabGeo.rotateX(-Math.PI * 0.5);
    slabGeo.translate(0, 0.014, 0);
    const slabMesh = new THREE.Mesh(slabGeo, this.stealthCharcoalMat);
    g.add(slabMesh);
    const plinthDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(outerRadius * 0.72, outerRadius * 0.78, height * 0.45, 24),
      this.gunmetalFrameMat
    );
    plinthDisc.position.y = height * 0.775;
    g.add(plinthDisc);
    const webShape = new THREE.Shape();
    webShape.moveTo(0, 0);
    webShape.lineTo(outerRadius * 0.34, 0);
    webShape.lineTo(outerRadius * 0.12, height * 0.52);
    webShape.lineTo(0, height * 0.52);
    webShape.closePath();
    const webGeo = new THREE.ExtrudeGeometry(webShape, {
      depth: 0.048,
      bevelEnabled: true,
      bevelThickness: 6e-3,
      bevelSize: 6e-3,
      bevelSegments: 2
    });
    webGeo.translate(0, 0, -0.024);
    for (let k = 0; k < 4; k++) {
      const ang = k / 4 * Math.PI * 2;
      const buttress = new THREE.Mesh(webGeo, this.brushedArmorSilverMat);
      buttress.rotation.y = ang;
      buttress.position.set(
        Math.cos(ang) * outerRadius * 0.62,
        height * 0.46,
        -Math.sin(ang) * outerRadius * 0.62
      );
      g.add(buttress);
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
      const ba = b / 8 * Math.PI * 2 + Math.PI / 8;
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
  createSculptedDownwardClampArm(xSign, armHeight = 0.28, jawMat, emitMat) {
    const g = new THREE.Group();
    const s = new THREE.Shape();
    const dir = xSign;
    s.moveTo(-dir * 0.036, 0.028);
    s.lineTo(dir * 0.046, 0.024);
    s.lineTo(dir * 0.056, -armHeight * 0.45);
    s.lineTo(dir * 0.028, -armHeight * 0.96);
    s.lineTo(-dir * 0.058, -armHeight * 1.04);
    s.lineTo(-dir * 0.064, -armHeight * 0.86);
    s.lineTo(-dir * 0.018, -armHeight * 0.76);
    s.lineTo(-dir * 0.018, -armHeight * 0.12);
    s.closePath();
    const jawGeo = new THREE.ExtrudeGeometry(s, {
      depth: 0.064,
      bevelEnabled: true,
      bevelThickness: 8e-3,
      bevelSize: 7e-3,
      bevelSegments: 3
    });
    jawGeo.translate(0, 0, -0.032);
    const jawMesh = new THREE.Mesh(jawGeo, jawMat || this.safetyYellowMat);
    g.add(jawMesh);
    const pivotPin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.016, 0.092, 14),
      this.chromePistonMat
    );
    pivotPin.rotation.x = Math.PI * 0.5;
    g.add(pivotPin);
    const clampPad = new THREE.Mesh(
      new THREE.BoxGeometry(0.014, armHeight * 0.48, 0.058),
      this.stealthCharcoalMat
    );
    clampPad.position.set(-dir * 0.023, -armHeight * 0.44, 0);
    g.add(clampPad);
    const guideLight = new THREE.Mesh(
      new THREE.BoxGeometry(0.012, armHeight * 0.36, 0.026),
      emitMat || this.amberWorkLightEmitMat
    );
    guideLight.position.set(-dir * 0.026, -armHeight * 0.44, 0);
    g.add(guideLight);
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
  buildMagneticGantryCrane(root) {
    const railLen = 2.68;
    const girderY = 0.88;
    const hazardMat = new THREE.MeshStandardMaterial({
      map: this.yellowBlackHazardMap,
      roughness: 0.44,
      metalness: 0.3
    });
    const drumMat = new THREE.MeshStandardMaterial({
      color: 4541269,
      map: this.cableDrumGrooveMap,
      roughness: 0.36,
      metalness: 0.82
    });
    const girderGroup = new THREE.Group();
    girderGroup.position.y = girderY;
    const topDeck = new THREE.Mesh(
      new THREE.BoxGeometry(railLen, 0.12, 0.92),
      this.stealthCharcoalMat
    );
    topDeck.position.y = 0.22;
    girderGroup.add(topDeck);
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
      for (const xLouver of [-1.02, -0.44, 0.44, 1.02]) {
        for (const sub of [-0.024, 0.024]) {
          const slit = new THREE.Mesh(
            new THREE.BoxGeometry(0.016, 0.075, 0.022),
            new THREE.MeshBasicMaterial({ color: 592397 })
          );
          slit.position.set(xLouver + sub, 0.175, zSign * 0.468);
          girderGroup.add(slit);
        }
      }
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
    const trolleyGroup = new THREE.Group();
    trolleyGroup.position.set(0, girderY - 0.32, 0);
    const trolleyCore = new THREE.Mesh(
      new THREE.BoxGeometry(1.16, 0.26, 0.68),
      this.darkIronMat
    );
    trolleyCore.position.y = 0.04;
    trolleyGroup.add(trolleyCore);
    for (const xBogie of [-0.36, 0.36]) {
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
        const cheekBracket = this.createBoltedSplicePlate(0.24, 0.065, 0.016, 4, 1, this.gunmetalFrameMat);
        cheekBracket.position.set(0, -0.04, zSign * 0.046);
        if (zSign < 0) cheekBracket.rotation.y = Math.PI;
        cheek.add(cheekBracket);
        for (const wx of [-0.085, 0.085]) {
          const wheel = this.createGroovedPulleySheave(0.048, 0.032, this.chromePistonMat);
          wheel.position.set(wx, 0.16, -zSign * 0.055);
          cheek.add(wheel);
        }
        for (let r = 0; r < 2; r++) {
          for (let c = -1; c <= 1; c++) {
            const hole = new THREE.Mesh(
              new THREE.CylinderGeometry(0.011, 0.011, 0.09, 10),
              new THREE.MeshBasicMaterial({ color: 855827 })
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
      [0, 0.07, 0.345],
      [0, 0.07, -0.345]
    ]) {
      const led = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.022, 0.03), this.redBeaconEmitMat);
      led.position.set(rx, ry, rz);
      trolleyGroup.add(led);
    }
    root.add(trolleyGroup);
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
    const cableDefs = [];
    for (const xTower of [-0.36, 0.36]) {
      for (const zTower of [-0.115, 0.115]) {
        const baseFlange = new THREE.Mesh(
          new THREE.BoxGeometry(0.2, 0.018, 0.068),
          this.gunmetalFrameMat
        );
        baseFlange.position.set(xTower, 0.039, zTower);
        spreaderGroup.add(baseFlange);
        for (const bx of [-0.078, 0.078]) {
          const bolt = this.makeHexBolt(7e-3, 9e-3);
          bolt.position.set(xTower + bx, 0.048, zTower);
          spreaderGroup.add(bolt);
        }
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
        for (const xSub of [-0.038, 0.038]) {
          const cable = new THREE.Mesh(
            new THREE.CylinderGeometry(45e-4, 45e-4, 1, 8),
            this.steelWireMat
          );
          spreaderGroup.add(cable);
          cableDefs.push({ mesh: cable, x: xTower + xSub, z: zTower });
        }
      }
    }
    const slideActuators = [];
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
    const slideArms = [];
    for (const xSign of [-1, 1]) {
      const armGroup = new THREE.Group();
      const clamps = [];
      const slideBeam = new THREE.Mesh(
        new THREE.BoxGeometry(0.62, 0.082, 0.14),
        this.stealthCharcoalMat
      );
      slideBeam.position.set(xSign * 0.25, -0.04, 0);
      armGroup.add(slideBeam);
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
        bevelSize: 8e-3,
        bevelSegments: 3
      });
      archGeo.rotateY(Math.PI * 0.5);
      archGeo.translate(xSign * 0.52 - 0.08, -0.02, 0);
      const crossHead = new THREE.Mesh(archGeo, this.brushedArmorSilverMat);
      armGroup.add(crossHead);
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
      for (const zSign of [-1, 1]) {
        const zClaw = zSign * 0.275;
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
    return (deploy, t) => {
      trolleyGroup.position.x = Math.sin(t * 0.65) * 0.34;
      const hoistLen = THREE.MathUtils.lerp(0.84, 1.34, deploy);
      spreaderGroup.position.y = -0.14 - hoistLen;
      for (const cd of cableDefs) {
        const pSheaveRim = new THREE.Vector3(cd.x, 0.185, cd.z);
        const pDrumRim = new THREE.Vector3(cd.x, hoistLen + 0.03, cd.z);
        this.placeSpanningWire(cd.mesh, pSheaveRim, pDrumRim);
      }
      const ext = THREE.MathUtils.lerp(0.04, 0.36, deploy);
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
  buildKodexBeaconTowerCrane(root) {
    const baseY = -1.85;
    const mastW = 0.54;
    const mastDecalMat = new THREE.MeshStandardMaterial({
      map: this.kodexMastMap,
      roughness: 0.42,
      metalness: 0.25
    });
    const finK4Mat = new THREE.MeshStandardMaterial({
      map: this.kodexFinK4Map,
      roughness: 0.3,
      metalness: 0.78,
      side: THREE.DoubleSide
    });
    const weight500Mat = new THREE.MeshStandardMaterial({
      map: this.k500WeightMap,
      roughness: 0.48,
      metalness: 0.58
    });
    const pedestalGroup = new THREE.Group();
    pedestalGroup.position.y = baseY;
    const engineeredBase = this.createEngineeredCraneFoundation(0.58, 0.13);
    pedestalGroup.add(engineeredBase);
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
    for (let f = 0; f < 4; f++) {
      const faceGroup = new THREE.Group();
      faceGroup.position.y = 0.94;
      faceGroup.rotation.y = f * Math.PI / 2;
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
      const ang = b / 16 * Math.PI * 2;
      const bolt = this.makeHexBolt(85e-4, 0.011);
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
      const a = i / 24 * Math.PI * 2;
      const tooth = new THREE.Mesh(
        new THREE.BoxGeometry(0.04, 0.068, 0.04),
        this.brushedArmorSilverMat
      );
      tooth.position.set(Math.cos(a) * 0.325, 1.715, Math.sin(a) * 0.325);
      tooth.rotation.y = -a;
      pedestalGroup.add(tooth);
    }
    root.add(pedestalGroup);
    const upperTurret = new THREE.Group();
    upperTurret.position.y = baseY + 1.76;
    root.add(upperTurret);
    const upperRingFlange = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35, 0.35, 0.095, 36),
      this.kodexOrangeMat
    );
    upperRingFlange.position.y = 0.0475;
    upperTurret.add(upperRingFlange);
    const midTurretTrunk = new THREE.Mesh(
      new THREE.BoxGeometry(mastW, 0.44, mastW),
      this.kodexOrangeMat
    );
    midTurretTrunk.position.y = 0.315;
    upperTurret.add(midTurretTrunk);
    const slewMotor = new THREE.Mesh(
      new THREE.CylinderGeometry(0.065, 0.065, 0.22, 16),
      this.kodexBlueMat
    );
    slewMotor.position.set(0.22, 0.16, 0.25);
    upperTurret.add(slewMotor);
    const upperMastH = 1.66;
    const upperMast = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, upperMastH, 0.46),
      mastDecalMat
    );
    upperMast.position.set(0.03, 0.535 + upperMastH * 0.5, 0);
    upperTurret.add(upperMast);
    const mastheadDome = new THREE.Mesh(
      new THREE.CylinderGeometry(0.21, 0.21, 0.462, 24, 1, false, 0, Math.PI),
      this.brushedArmorSilverMat
    );
    mastheadDome.rotation.x = Math.PI * 0.5;
    mastheadDome.rotation.y = Math.PI * 0.5;
    mastheadDome.position.set(0.03, 2.195, 0);
    upperTurret.add(mastheadDome);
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
      bevelThickness: 5e-3,
      bevelSize: 5e-3,
      bevelSegments: 2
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
    const mastBeacon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.03, 0.052, 12),
      this.redBeaconEmitMat
    );
    mastBeacon.position.set(0.03, 2.42, 0);
    upperTurret.add(mastBeacon);
    const jibCarriage = new THREE.Group();
    jibCarriage.position.y = 1.46;
    upperTurret.add(jibCarriage);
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
      bearingPlate.position.set(0.05, 0, zSide * 0.29);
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
    const counterArm = new THREE.Mesh(
      new THREE.BoxGeometry(0.98, 0.18, 0.48),
      this.kodexOrangeMat
    );
    counterArm.position.set(0.64, 0, 0);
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
    const outerJibCollar = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.2, 0.34),
      this.kodexOrangeMat
    );
    outerJibCollar.position.set(-0.56, 0, 0);
    jibCarriage.add(outerJibCollar);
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
    const midStayBridge = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.03, 0.24),
      this.gunmetalFrameMat
    );
    midStayBridge.position.set(-1.32, 0.075, 0);
    teleBoomGroup.add(midStayBridge);
    const midStayLug = this.createTwinEarClevisBracket(0.052, 0.046, 0.048, this.kodexBlueMat);
    midStayLug.position.set(-1.32, 0.09, 0);
    teleBoomGroup.add(midStayLug);
    const jibTipHead = new THREE.Group();
    jibTipHead.position.set(-2.12, 0, 0);
    teleBoomGroup.add(jibTipHead);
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
      bevelThickness: 8e-3,
      bevelSize: 8e-3,
      bevelSegments: 2
    });
    noseGeo.translate(0, 0, -0.14);
    const tipHousing = new THREE.Mesh(noseGeo, this.kodexOrangeMat);
    jibTipHead.add(tipHousing);
    for (const sz of [-0.149, 0.149]) {
      const k4Badge = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.12), finK4Mat);
      k4Badge.rotation.y = sz > 0 ? 0 : Math.PI;
      k4Badge.position.set(-0.01, 0, sz);
      jibTipHead.add(k4Badge);
    }
    const tipTopLug = this.createTwinEarClevisBracket(0.062, 0.054, 0.052, this.kodexBlueMat);
    tipTopLug.position.set(0.05, 0.103, 0);
    jibTipHead.add(tipTopLug);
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
    const hookBlockGroup = new THREE.Group();
    hookBlockGroup.position.x = 0;
    jibTipHead.add(hookBlockGroup);
    const leftVWire = new THREE.Mesh(
      new THREE.CylinderGeometry(46e-4, 46e-4, 1, 8),
      this.steelWireMat
    );
    const rightVWire = new THREE.Mesh(
      new THREE.CylinderGeometry(46e-4, 46e-4, 1, 8),
      this.steelWireMat
    );
    jibTipHead.add(leftVWire, rightVWire);
    const snatchSheave = this.createGroovedPulleySheave(0.056, 0.03, this.brassFittingMat);
    snatchSheave.position.set(0, 0.022, 0);
    hookBlockGroup.add(snatchSheave);
    const snatchWrapArc = new THREE.Mesh(
      new THREE.TorusGeometry(0.051, 46e-4, 8, 20, Math.PI * 1.08),
      this.steelWireMat
    );
    snatchWrapArc.rotation.z = Math.PI * 0.96;
    snatchWrapArc.position.set(0, 0.022, 0);
    hookBlockGroup.add(snatchWrapArc);
    const cheekShape = new THREE.Shape();
    cheekShape.moveTo(-0.072, 0.072);
    cheekShape.quadraticCurveTo(0, 0.096, 0.072, 0.072);
    cheekShape.quadraticCurveTo(0.092, 0.048, 0.042, -0.068);
    cheekShape.quadraticCurveTo(0, -0.105, -0.042, -0.068);
    cheekShape.quadraticCurveTo(-0.092, 0.048, -0.072, 0.072);
    const cheekGeo = new THREE.ExtrudeGeometry(cheekShape, {
      depth: 0.012,
      bevelEnabled: true,
      bevelThickness: 35e-4,
      bevelSize: 35e-4,
      bevelSegments: 2
    });
    for (const zCheek of [-0.032, 0.02]) {
      const cheekMesh = new THREE.Mesh(cheekGeo, this.brushedArmorSilverMat);
      cheekMesh.position.z = zCheek;
      hookBlockGroup.add(cheekMesh);
    }
    const hubCoords = [
      [-0.045, 0.048],
      [0.045, 0.048],
      [0, -0.058]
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
    const botCollar = new THREE.Mesh(
      new THREE.BoxGeometry(0.056, 0.038, 0.048),
      this.stealthCharcoalMat
    );
    botCollar.position.set(0, -0.096, 0);
    hookBlockGroup.add(botCollar);
    for (const xDrop of [-0.013, 0.013]) {
      const centerDropWire = new THREE.Mesh(
        new THREE.CylinderGeometry(44e-4, 44e-4, 1, 8),
        this.steelWireMat
      );
      this.placeSpanningWire(
        centerDropWire,
        new THREE.Vector3(xDrop, -0.112, 0),
        new THREE.Vector3(xDrop, -0.64, 0)
      );
      hookBlockGroup.add(centerDropWire);
    }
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
    const rearStayCable = new THREE.Mesh(
      new THREE.CylinderGeometry(55e-4, 55e-4, 1, 8),
      this.stealthCharcoalMat
    );
    const foreOuterStayCable = new THREE.Mesh(
      new THREE.CylinderGeometry(52e-4, 52e-4, 1, 8),
      this.stealthCharcoalMat
    );
    const foreInnerStayCable = new THREE.Mesh(
      new THREE.CylinderGeometry(52e-4, 52e-4, 1, 8),
      this.stealthCharcoalMat
    );
    upperTurret.add(rearStayCable, foreOuterStayCable, foreInnerStayCable);
    return (deploy, t) => {
      upperTurret.rotation.y = Math.sin(t * 0.38) * 0.35;
      const jy = THREE.MathUtils.lerp(1.22, 1.54, deploy);
      jibCarriage.position.y = jy;
      const jibSlide = THREE.MathUtils.lerp(-0.34, 0.08, deploy);
      teleBoomGroup.position.x = -jibSlide;
      const drop = THREE.MathUtils.lerp(0.36, 0.68, deploy);
      hookBlockGroup.position.y = -0.14 - drop;
      const sheaveCenterY = hookBlockGroup.position.y + 0.022;
      this.placeSpanningWire(
        leftVWire,
        new THREE.Vector3(-0.095, -0.11, 0),
        new THREE.Vector3(-0.05, sheaveCenterY + 8e-3, 0)
      );
      this.placeSpanningWire(
        rightVWire,
        new THREE.Vector3(0.095, -0.11, 0),
        new THREE.Vector3(0.05, sheaveCenterY + 8e-3, 0)
      );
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
  buildT9HydraulicPistonGantry(root) {
    const beamY = 1.12;
    const cheek02Mat = new THREE.MeshStandardMaterial({
      map: this.t9Cheek02Map,
      roughness: 0.38,
      metalness: 0.3
    });
    const orangeHazardMat = new THREE.MeshStandardMaterial({
      map: this.orangeYellowHazardMap,
      roughness: 0.42,
      metalness: 0.26
    });
    const dangerMat = new THREE.MeshStandardMaterial({
      map: this.dangerBeamMap,
      roughness: 0.4,
      metalness: 0.28
    });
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
    const carriageGroup = new THREE.Group();
    carriageGroup.position.y = beamY - 0.16;
    root.add(carriageGroup);
    const crownBridge = new THREE.Mesh(
      new THREE.BoxGeometry(1.88, 0.22, 1.16),
      this.catYellowArmorMat
    );
    crownBridge.position.y = 0.06;
    carriageGroup.add(crownBridge);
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
    const ramOuterXs = [-0.28, 0, 0.28];
    const innerRamMeshes = [];
    for (const rx of ramOuterXs) {
      const topFlange = new THREE.Mesh(
        new THREE.BoxGeometry(0.21, 0.024, 0.22),
        this.brushedArmorSilverMat
      );
      topFlange.position.set(rx, -0.275, 0);
      carriageGroup.add(topFlange);
      for (const bx of [-0.082, 0.082]) {
        for (const bz of [-0.085, 0.085]) {
          const bolt = this.makeHexBolt(75e-4, 0.01);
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
          new THREE.BoxGeometry(0.022, 0.32, 8e-3),
          this.brushedArmorSilverMat
        );
        encoder.position.set(rx, -0.46, zEnc);
        carriageGroup.add(encoder);
      }
      const innerRam = new THREE.Mesh(
        new THREE.BoxGeometry(0.094, 1, 0.104),
        this.chromePistonMat
      );
      innerRam.position.x = rx;
      carriageGroup.add(innerRam);
      innerRamMeshes.push(innerRam);
    }
    const diagDampers = [];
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
    const clampGroup = new THREE.Group();
    carriageGroup.add(clampGroup);
    const centerSaddle = new THREE.Mesh(
      new THREE.BoxGeometry(0.82, 0.12, 0.58),
      this.catYellowArmorMat
    );
    clampGroup.add(centerSaddle);
    for (const rx of ramOuterXs) {
      const botCollar = new THREE.Mesh(
        new THREE.BoxGeometry(0.17, 0.024, 0.18),
        this.brushedArmorSilverMat
      );
      botCollar.position.set(rx, 0.072, 0);
      clampGroup.add(botCollar);
      for (const bx of [-0.065, 0.065]) {
        for (const bz of [-0.065, 0.065]) {
          const bolt = this.makeHexBolt(7e-3, 9e-3);
          bolt.position.set(rx + bx, 0.084, bz);
          clampGroup.add(bolt);
        }
      }
    }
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
    const clawHeads = [];
    for (const xSign of [-1, 1]) {
      const head = new THREE.Group();
      const corners = [];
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
        bevelSize: 9e-3,
        bevelSegments: 3
      });
      archGeo.rotateY(Math.PI * 0.5);
      archGeo.translate(xSign * 1.12 - 0.12, 0, 0);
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
      const endHose = this.createHydraulicHose(
        [
          new THREE.Vector3(xSign * 0.72, 0.075, 0.16),
          new THREE.Vector3(xSign * 0.92, 0.145, 0.18),
          new THREE.Vector3(xSign * 1.06, 0.07, 0.14)
        ],
        75e-4
      );
      head.add(endHose);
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
    return (deploy, t) => {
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
  buildMars500TrPedestalCrane(root) {
    const baseFloorY = -1.35;
    const redBallastMat = new THREE.MeshStandardMaterial({
      map: this.redWhiteBallastMap,
      roughness: 0.4,
      metalness: 0.3
    });
    const boom500Mat = new THREE.MeshStandardMaterial({
      map: this.marsBoom500Map,
      roughness: 0.42,
      metalness: 0.22
    });
    const winchMat = new THREE.MeshStandardMaterial({
      color: 3488066,
      map: this.cableDrumGrooveMap,
      roughness: 0.38,
      metalness: 0.8
    });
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
      const ang = i / 12 * Math.PI * 2;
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
    const mainZ = -0.055;
    const auxZ = 0.055;
    const fairleadZs = [mainZ, auxZ];
    const winchConfigs = [
      { x: -0.36, y: 0.2, z: 0, ropeZ: mainZ },
      // Main Hoist Winch
      { x: -0.15, y: 0.33, z: 0, ropeZ: auxZ }
      // Auxiliary Whip Winch
    ];
    for (const wc of winchConfigs) {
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
    const trunnion = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.34, 0.36),
      this.darkIronMat
    );
    trunnion.position.set(0.08, 0.21, 0);
    turret.add(trunnion);
    const flShape = new THREE.Shape();
    flShape.moveTo(-0.08, 0.34);
    flShape.lineTo(0.14, 0.34);
    flShape.lineTo(0.09, 0.7);
    flShape.lineTo(-0.02, 0.7);
    flShape.closePath();
    const flGeo = new THREE.ExtrudeGeometry(flShape, {
      depth: 0.022,
      bevelEnabled: true,
      bevelThickness: 4e-3,
      bevelSize: 4e-3,
      bevelSegments: 2
    });
    for (const zTower of [-0.125, -0.011, 0.103]) {
      const cheek = new THREE.Mesh(flGeo, this.brushedArmorSilverMat);
      cheek.position.set(0, 0, zTower);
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
      const flWrap = new THREE.Mesh(
        new THREE.TorusGeometry(0.051, 48e-4, 8, 16, Math.PI * 0.62),
        this.steelWireMat
      );
      flWrap.rotation.z = Math.PI * 0.32;
      flWrap.position.set(0.035, 0.65, fz);
      turret.add(flWrap);
    }
    for (let i = 0; i < 2; i++) {
      const wc = winchConfigs[i];
      const fz = fairleadZs[i];
      const wSeg = new THREE.Mesh(
        new THREE.CylinderGeometry(48e-4, 48e-4, 1, 8),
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
        new THREE.Vector3(0.45, 0.24, 0.06)
      ],
      9e-3
    );
    turret.add(luffHose);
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
    const buildBoomRollerCage = (xPos, topY) => {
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
        new THREE.CylinderGeometry(5e-3, 5e-3, 0.21, 8),
        this.chromePistonMat
      );
      keeperBar.rotation.x = Math.PI * 0.5;
      keeperBar.position.set(0, 0.088, 0);
      cg.add(keeperBar);
      return cg;
    };
    boomPivot.add(buildBoomRollerCage(stage1Len - 0.03, 0.115));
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
    const stage3Group = new THREE.Group();
    stage2Group.add(stage3Group);
    const stage3Len = 0.88;
    const stage3 = new THREE.Mesh(
      new THREE.BoxGeometry(stage3Len, 0.135, 0.135),
      this.gunmetalFrameMat
    );
    stage3.position.set(stage1Len + stage2Len * 0.85 + stage3Len * 0.3, 0, 0);
    stage3Group.add(stage3);
    const noseGroup = new THREE.Group();
    noseGroup.position.set(stage1Len + stage2Len * 0.85 + stage3Len * 0.72, 0, 0);
    stage3Group.add(noseGroup);
    const crownSheaveZs = [-0.055, 0, 0.055];
    const crownSheaveR = 0.068;
    const crownGrooveR = 0.062;
    const noseCheekShape = new THREE.Shape();
    noseCheekShape.moveTo(-0.12, -0.075);
    noseCheekShape.lineTo(-0.12, 0.085);
    noseCheekShape.lineTo(0.11, 0.105);
    noseCheekShape.lineTo(0.28, 0.095);
    noseCheekShape.lineTo(0.29, 0.015);
    noseCheekShape.lineTo(0.16, -0.105);
    noseCheekShape.lineTo(-0.02, -0.115);
    noseCheekShape.closePath();
    const noseCheekGeo = new THREE.ExtrudeGeometry(noseCheekShape, {
      depth: 0.012,
      bevelEnabled: true,
      bevelThickness: 3e-3,
      bevelSize: 3e-3,
      bevelSegments: 2
    });
    for (const zCheek of [-0.092, -0.033, 0.021, 0.082]) {
      const cheek = new THREE.Mesh(noseCheekGeo, this.stealthCharcoalMat);
      cheek.position.z = zCheek;
      noseGroup.add(cheek);
    }
    const noseCollar = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.155, 0.19),
      this.crimsonRedMat
    );
    noseCollar.position.set(-0.05, 5e-3, 0);
    noseGroup.add(noseCollar);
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
      const topWrap = new THREE.Mesh(
        new THREE.TorusGeometry(crownGrooveR, 46e-4, 8, 20, Math.PI),
        this.steelWireMat
      );
      topWrap.position.set(0.08, -0.015, sz);
      noseGroup.add(topWrap);
    }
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
      new THREE.TorusGeometry(0.039, 45e-4, 8, 16, Math.PI * 0.65),
      this.steelWireMat
    );
    roosterWrap.rotation.z = -0.15;
    roosterWrap.position.set(0.24, 0.052, auxZ);
    noseGroup.add(roosterWrap);
    const deadEndSocket = this.createTwinEarClevisBracket(
      0.052,
      0.048,
      0.046,
      this.brushedArmorSilverMat
    );
    deadEndSocket.rotation.z = Math.PI;
    deadEndSocket.position.set(0.018, -0.11, auxZ);
    noseGroup.add(deadEndSocket);
    const hookHangGroup = new THREE.Group();
    hookHangGroup.position.set(0.08, -0.015, 0);
    noseGroup.add(hookHangGroup);
    const lowerSheaveR = 0.062;
    const lowerGrooveR = 0.057;
    const helicalFalls = [];
    const fallSpecs = [
      { tx: crownGrooveR, tz: -0.055, bx: lowerGrooveR, bz: -0.055 },
      { tx: -crownGrooveR, tz: 0, bx: -lowerGrooveR, bz: -0.055 },
      { tx: crownGrooveR, tz: 0, bx: lowerGrooveR, bz: 0 },
      { tx: -crownGrooveR, tz: 0.055, bx: -lowerGrooveR, bz: 0 },
      { tx: crownGrooveR, tz: 0.055, bx: lowerGrooveR, bz: 0.055 },
      { tx: -0.062, tz: 0.055, bx: -lowerGrooveR, bz: 0.055, isDeadEnd: true }
    ];
    for (const fs of fallSpecs) {
      const fallMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(46e-4, 46e-4, 1, 8),
        this.steelWireMat
      );
      hookHangGroup.add(fallMesh);
      helicalFalls.push({
        mesh: fallMesh,
        topLocal: new THREE.Vector3(fs.tx, fs.isDeadEnd ? -0.105 : 0, fs.tz),
        botLocal: new THREE.Vector3(fs.bx, 0, fs.bz),
        isDeadEnd: fs.isDeadEnd
      });
    }
    const lowerBlockGroup = new THREE.Group();
    hookHangGroup.add(lowerBlockGroup);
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
      const botWrap = new THREE.Mesh(
        new THREE.TorusGeometry(lowerGrooveR, 46e-4, 8, 20, Math.PI),
        this.steelWireMat
      );
      botWrap.rotation.z = Math.PI;
      botWrap.position.set(0, 0, sz);
      lowerBlockGroup.add(botWrap);
    }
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
        const bolt = this.makeHexBolt(8e-3, 0.01);
        bolt.rotation.x = zCheek > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
        bolt.position.set(0, by, zCheek + Math.sign(zCheek) * 9e-3);
        lowerBlockGroup.add(bolt);
      }
    }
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
    const auxWhipHangGroup = new THREE.Group();
    auxWhipHangGroup.position.set(0.24, 0.052, auxZ);
    noseGroup.add(auxWhipHangGroup);
    const auxWhipWire = new THREE.Mesh(
      new THREE.CylinderGeometry(44e-4, 44e-4, 1, 8),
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
    whipHook.position.set(8e-3, -0.088, 0);
    whipHook.rotation.z = Math.PI * 0.62;
    overhaulBallGroup.add(whipHook);
    const luffActuator = this.createTieRodHydraulicActuator(
      0.046,
      0.66,
      0.68,
      this.darkIronMat
    );
    turret.add(luffActuator.group);
    const mainUpperBoomRope = new THREE.Mesh(
      new THREE.CylinderGeometry(48e-4, 48e-4, 1, 8),
      this.steelWireMat
    );
    const auxUpperBoomRope = new THREE.Mesh(
      new THREE.CylinderGeometry(45e-4, 45e-4, 1, 8),
      this.steelWireMat
    );
    turret.add(mainUpperBoomRope, auxUpperBoomRope);
    return (deploy, t) => {
      turret.rotation.y = Math.sin(t * 0.35) * 0.25;
      const pitch = THREE.MathUtils.lerp(0.42, 0.66, deploy);
      boomPivot.rotation.z = pitch;
      stage2Group.position.x = THREE.MathUtils.lerp(-0.42, 0.12, deploy);
      stage3Group.position.x = THREE.MathUtils.lerp(-0.36, 0.1, deploy);
      hookHangGroup.rotation.z = -pitch;
      auxWhipHangGroup.rotation.z = -pitch;
      const blockDrop = THREE.MathUtils.lerp(0.38, 0.66, deploy);
      lowerBlockGroup.position.y = -blockDrop;
      for (const f of helicalFalls) {
        const pTop = f.isDeadEnd ? f.topLocal.clone().applyAxisAngle(new THREE.Vector3(0, 0, 1), pitch) : f.topLocal;
        const pBot = new THREE.Vector3(f.botLocal.x, -blockDrop, f.botLocal.z);
        this.placeSpanningWire(f.mesh, pTop, pBot);
      }
      const whipDrop = THREE.MathUtils.lerp(0.28, 0.52, deploy);
      overhaulBallGroup.position.set(0.039, -whipDrop, 0);
      this.placeSpanningWire(
        auxWhipWire,
        new THREE.Vector3(0.039, 0, 0),
        new THREE.Vector3(0.039, -whipDrop + 0.04, 0)
      );
      const noseBaseX = stage1Len + stage2Len * 0.85 + stage3Len * 0.72 + stage2Group.position.x + stage3Group.position.x;
      const crownTopTurret = new THREE.Vector3(noseBaseX + 0.08, -0.015 + crownGrooveR, mainZ).applyAxisAngle(new THREE.Vector3(0, 0, 1), pitch).add(boomPivot.position);
      const roosterTopTurret = new THREE.Vector3(noseBaseX + 0.24, 0.052 + 0.039, auxZ).applyAxisAngle(new THREE.Vector3(0, 0, 1), pitch).add(boomPivot.position);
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
      const pDeck = new THREE.Vector3(0.38, 0.11, 0);
      const pBoom = new THREE.Vector3(0.88, -0.175, 0).applyAxisAngle(new THREE.Vector3(0, 0, 1), pitch).add(boomPivot.position);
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
  buildAlphaB1SpiderRescueCrane(root) {
    const groundY = -1.32;
    const treadMat = new THREE.MeshStandardMaterial({
      color: 3158842,
      map: this.treadGrouserMap,
      roughness: 0.65,
      metalness: 0.55
    });
    const b1HeadMat = new THREE.MeshStandardMaterial({
      map: this.alphaB1HeadMap,
      roughness: 0.4,
      metalness: 0.25
    });
    const winchDrumMat = new THREE.MeshStandardMaterial({
      color: 3554115,
      map: this.cableDrumGrooveMap,
      roughness: 0.36,
      metalness: 0.82
    });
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
        const hub = new THREE.Mesh(
          new THREE.CylinderGeometry(0.095, 0.095, 0.245, 16),
          this.gunmetalFrameMat
        );
        hub.rotation.x = Math.PI * 0.5;
        hub.position.x = xWheel;
        trackPod.add(hub);
        for (let b = 0; b < 8; b++) {
          const a = b / 8 * Math.PI * 2;
          const bolt = this.makeHexBolt(7e-3, 0.01);
          bolt.rotation.x = zSign * Math.PI * 0.5;
          bolt.position.set(
            xWheel + Math.cos(a) * 0.065,
            Math.sin(a) * 0.065,
            zSign * 0.123
          );
          trackPod.add(bolt);
        }
      }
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
        new THREE.CylinderGeometry(8e-3, 8e-3, 0.45, 8),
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
    const legAngles = [Math.PI * 0.26, Math.PI * 0.74, -Math.PI * 0.74, -Math.PI * 0.26];
    for (const ang of legAngles) {
      const legGroup = new THREE.Group();
      legGroup.position.y = 0;
      legGroup.rotation.y = ang;
      const reach = 1.48;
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
      for (const [kx, ky] of [
        [0.36, 0.84],
        [0.36, 0.49],
        [1.4, 0.92],
        [1.4, 0.36]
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
          new THREE.Vector3(0.58, 0.58, 0.11)
        ],
        75e-4
      );
      legGroup.add(legHose);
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
        const ra = r / 6 * Math.PI * 2;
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
    const sideBoomRams = [];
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
    const boomWinch = new THREE.Mesh(
      new THREE.CylinderGeometry(0.065, 0.065, 0.22, 20),
      winchDrumMat
    );
    boomWinch.rotation.x = Math.PI * 0.5;
    boomWinch.position.set(-0.42, 0.22, 0);
    boomPivot.add(boomWinch);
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
      const topWire = new THREE.Mesh(
        new THREE.CylinderGeometry(48e-4, 48e-4, 1, 8),
        this.steelWireMat
      );
      this.placeSpanningWire(
        topWire,
        new THREE.Vector3(-0.42, 0.282, zRoller),
        new THREE.Vector3(-mainBoomLen * 0.96 - 0.02, 0.3, zRoller)
      );
      boomPivot.add(topWire);
    }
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
    const rescueHookGroup = new THREE.Group();
    rescueHookGroup.position.set(-0.08, 0.14, 0);
    b1Nose.add(rescueHookGroup);
    const rescueFalls = [];
    for (const zW of [-0.095, 0.095]) {
      for (const sgn of [-1, 1]) {
        const wire = new THREE.Mesh(
          new THREE.CylinderGeometry(45e-4, 45e-4, 1, 8),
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
      for (let b = 0; b < 6; b++) {
        const ba = b / 6 * Math.PI * 2;
        const bolt = this.makeHexBolt(7e-3, 0.01);
        bolt.rotation.z = xCap > 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
        bolt.position.set(
          xCap + Math.sign(xCap) * 0.055,
          Math.cos(ba) * 0.075,
          Math.sin(ba) * 0.075
        );
        podGroup.add(bolt);
      }
    }
    const podValve = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.016, 0.055, 10),
      this.brassFittingMat
    );
    podValve.position.set(0.18, 0.23, 0);
    podGroup.add(podValve);
    root.add(podGroup);
    return (deploy, t) => {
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
      for (const sbr of sideBoomRams) {
        const pTurret = new THREE.Vector3(-0.04, 0.11, sbr.zCyl);
        const pBoomLug = new THREE.Vector3(-0.98, -0.14, sbr.zCyl).applyAxisAngle(new THREE.Vector3(0, 0, 1), boomPitch).add(boomPivot.position);
        this.updateTieRodHydraulicActuator(sbr.act, pTurret, pBoomLug);
      }
      this.limeBioCoreEmitMat.emissiveIntensity = 2.4 + Math.sin(t * 3.2) * 0.65;
    };
  }
  // ===========================================================================
  // PROCEDURAL INDUSTRIAL STENCIL, HAZARD & TREAD TEXTURES
  // ===========================================================================
  makeHazardStripeTexture(hexA, hexB) {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 128;
    const ctx = c.getContext("2d");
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
  makeRedBallast500Texture() {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#c82d26";
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = "#f0ede6";
    for (let y = -128; y < 320; y += 36) {
      ctx.beginPath();
      ctx.moveTo(150, y);
      ctx.lineTo(256, y - 64);
      ctx.lineTo(256, y - 46);
      ctx.lineTo(150, y + 18);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = "#1f2126";
    ctx.fillRect(0, 0, 142, 256);
    ctx.fillStyle = "#df4538";
    ctx.font = "bold 34px sans-serif";
    ctx.fillText("500TR", 18, 72);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }
  makeKodexMastTexture() {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 512;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#d47127";
    ctx.fillRect(0, 0, 256, 512);
    ctx.strokeStyle = "rgba(42,24,12,0.35)";
    ctx.lineWidth = 3;
    ctx.strokeRect(8, 8, 240, 496);
    ctx.fillStyle = "#eceef2";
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
    ctx.fillStyle = "#f1f3f7";
    ctx.font = "900 58px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("KODEX  K04", 0, 18);
    ctx.restore();
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }
  makeKodexFinK4Texture() {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#d4dae3";
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = "#7b8391";
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, 240, 240);
    ctx.fillStyle = "#d47127";
    ctx.font = "900 108px sans-serif";
    ctx.fillText("K", 38, 128);
    ctx.strokeStyle = "#2566c8";
    ctx.lineWidth = 7;
    ctx.font = "900 104px sans-serif";
    ctx.strokeText("4", 126, 128);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }
  makeK500WeightTexture() {
    const c = document.createElement("canvas");
    c.width = 128;
    c.height = 256;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#383c44";
    ctx.fillRect(0, 0, 128, 256);
    ctx.fillStyle = "#24272d";
    ctx.fillRect(0, 168, 128, 88);
    ctx.fillStyle = "#7c8492";
    ctx.font = "900 56px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("K", 64, 68);
    ctx.font = "bold 30px sans-serif";
    ctx.fillText("500", 64, 104);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }
  makeT9Cheek02Texture() {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 192;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#dfa92c";
    ctx.fillRect(0, 0, 256, 192);
    ctx.strokeStyle = "#8f6912";
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, 240, 176);
    ctx.fillStyle = "#1e2025";
    ctx.font = "900 92px monospace";
    ctx.textAlign = "center";
    ctx.fillText("02", 128, 118);
    ctx.font = "bold 18px sans-serif";
    ctx.fillText("T9 HEAVY \xB7 KEEP CLEAR", 128, 158);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }
  makeDangerBeamTexture() {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 128;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#dfa92c";
    ctx.fillRect(0, 0, 512, 128);
    ctx.fillStyle = "#1a1c20";
    for (let x = -32; x < 540; x += 36) {
      ctx.beginPath();
      ctx.moveTo(x, 42);
      ctx.lineTo(x + 18, 42);
      ctx.lineTo(x + 36, 0);
      ctx.lineTo(x + 18, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = "#1b1d22";
    ctx.font = "900 34px sans-serif";
    ctx.fillText("DANGER", 84, 96);
    ctx.fillText("DANGER", 332, 96);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }
  makeMarsBoom500Texture() {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 128;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#e3e0d8";
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = "#9d9b95";
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 504, 120);
    ctx.fillStyle = "#383b42";
    ctx.font = "bold 34px monospace";
    ctx.fillText("500TR", 180, 76);
    ctx.fillStyle = "#c82d26";
    ctx.fillRect(156, 48, 12, 32);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }
  makeAlphaB1HeadTexture() {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 128;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#dedcd6";
    ctx.fillRect(0, 0, 256, 128);
    ctx.fillStyle = "#eab328";
    ctx.fillRect(24, 88, 148, 16);
    ctx.fillStyle = "#3b4048";
    ctx.font = "900 40px monospace";
    ctx.fillText("B1 \xB7 700TR", 24, 62);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }
  makeCrawlerTreadTexture() {
    const c = document.createElement("canvas");
    c.width = 128;
    c.height = 256;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#25282f";
    ctx.fillRect(0, 0, 128, 256);
    for (let y = 0; y < 256; y += 16) {
      ctx.fillStyle = "#3e434d";
      ctx.fillRect(4, y, 120, 9);
      ctx.fillStyle = "#78623c";
      ctx.fillRect(8, y + 6, 112, 2);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 4);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }
  makeWinchDrumTexture() {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 64;
    const ctx = c.getContext("2d");
    for (let x = 0; x < 256; x += 6) {
      ctx.fillStyle = x % 12 === 0 ? "#22252b" : "#6f7785";
      ctx.fillRect(x, 0, 4, 64);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }
};

// src/world/industrialRobotsProps.ts
import * as THREE2 from "three";
var ROBOT_PROP_CATALOG = [
  {
    id: "SPOT_WELDING_6AXIS_ROBOT",
    index: 1,
    code: "KR-240",
    name: "Sculpted 6-Axis Cast-Aluminum Servo Spot-Welding Robot",
    category: "Die-Cast Ergonomic Links, Inline Counterbalance & Monocoque C-Gun",
    summary: "Revolved cast-aluminum waist bell, filleted asymmetric shoulder turret, inline hydropneumatic counterbalance, S-curved cast lower arm with recessed pockets, tapered monocoque forearm + LeanID dress-pack, and sculpted servo C-frame spot-weld gun.",
    defaultCamDist: 3.05,
    defaultCamPitch: 0.18,
    defaultCamYaw: -0.58,
    targetOffsetY: 0.08,
    floorY: -1.25
  },
  {
    id: "MIG_ARC_WELDING_CELL_ROBOT",
    index: 2,
    code: "IRB-2600ID",
    name: "Ergonomic Hollow-Wrist MIG Arc-Welding Cell & Skyhook Positioner",
    category: "Integrated-Dress Hollow Wrist, Swan-Neck Torch & Cast 2-Axis Positioner",
    summary: "Chamfered steel cell platform with a sculpted hollow-wrist arc robot, enclosed copper MIG wire spool dome, curved chrome swan-neck torch, nozzle reamer station, and a cast-trunnion 2-axis skyhook positioner rotating a seam-welded aerospace impeller.",
    defaultCamDist: 3.35,
    defaultCamPitch: 0.24,
    defaultCamYaw: 0.56,
    targetOffsetY: -0.06,
    floorY: -1.15
  },
  {
    id: "OVERHEAD_RAIL_ROBOT_ARM",
    index: 3,
    code: "M-900iB/7X",
    name: "Overhead 7-Axis Linear-Track Inverted Ergonomic Robot",
    category: "Sculpted Monorail Girder, Aerodynamic Saddle & Laser-Hybrid Head",
    summary: "Extruded overhead track girder with sculpted hanger arches, aerodynamic cast linear-servo carriage, rolling e-chain loop, and an inverted ergonomic 6-axis cast-aluminum arm carrying a contoured dual-laser seam-tracking head.",
    defaultCamDist: 3.55,
    defaultCamPitch: -0.16,
    defaultCamYaw: -0.54,
    targetOffsetY: 0.15,
    floorY: -1.65
  },
  {
    id: "OVERHEAD_CARTESIAN_GANTRY_ROBOT",
    index: 4,
    code: "ZP-4 XYZ",
    name: "Precision Extruded XYZ Portal Gantry & Bellows-Z Robot",
    category: "Chamfered Profile Runways, Accordion Z-Bellows & 4-Finger CNC Gripper",
    summary: "Extruded aluminum portal girders with filleted cast corner gussets, contoured Y-bridge carriage, accordion bellows-shrouded Z-mast, curved e-chain loops, and a sculpted biaxial wrist with 4 curved self-centering CNC jaws.",
    defaultCamDist: 3.75,
    defaultCamPitch: -0.18,
    defaultCamYaw: 0.62,
    targetOffsetY: 0.12,
    floorY: -1.65
  },
  {
    id: "FOUNDRY_FORGING_MANIPULATOR_ROBOT",
    index: 5,
    code: "FORGE-800",
    name: "Heavy Sculpted Parallel-Linkage Foundry Forging Manipulator",
    category: "Revolved Turret Bell, Curved Cast Booms, Tapered Peel & Forged Tongs",
    summary: "Engineered octagonal plinth, revolved cast-steel turret bell, curved parallel-bar forged links with contoured hydraulic cylinders, seamless tapered rotary peel shaft, and sculpted curved forging tongs gripping a radiant white-hot billet.",
    defaultCamDist: 3.85,
    defaultCamPitch: 0.22,
    defaultCamYaw: -0.62,
    targetOffsetY: -0.05,
    floorY: -1.28
  }
];
var IndustrialRobotsLibrary = class {
  disposed = false;
  emitMicroBolts = true;
  // Shared AAA PBR Cast-Metal, Anodized & Emissive Materials
  kukaOrangeCastMat;
  abbGraphiteWhiteMat;
  fanucYellowCastMat;
  gudelCobaltAnodizedMat;
  foundryCrimsonCastMat;
  stealthGraphiteMat;
  castCharcoalPocketMat;
  machinedAluminumMat;
  chromeShaftMat;
  copperElectrodeMat;
  brassNozzleMat;
  corrugatedDressMat;
  copperSpoolMat;
  tintedPolyCoverMat;
  hazardStripeMat;
  weldArcPlasmaEmitMat;
  weldSparkAmberEmitMat;
  laserScanRedEmitMat;
  moltenBilletEmitMat;
  statusGreenEmitMat;
  // Procedural Maps
  hazardMap;
  corrugatedMap;
  copperWireMap;
  // Shared Fastener Geometries
  hexSocketBoltGeo = new THREE2.CylinderGeometry(1, 1, 1, 8);
  constructor() {
    this.hazardMap = this.makeHazardStripeTexture();
    this.corrugatedMap = this.makeCorrugatedHoseTexture();
    this.copperWireMap = this.makeCopperSpoolTexture();
    this.kukaOrangeCastMat = new THREE2.MeshStandardMaterial({
      color: 15754264,
      roughness: 0.3,
      metalness: 0.24
    });
    this.abbGraphiteWhiteMat = new THREE2.MeshStandardMaterial({
      color: 15133680,
      roughness: 0.28,
      metalness: 0.22
    });
    this.fanucYellowCastMat = new THREE2.MeshStandardMaterial({
      color: 15775768,
      roughness: 0.3,
      metalness: 0.22
    });
    this.gudelCobaltAnodizedMat = new THREE2.MeshStandardMaterial({
      color: 1793720,
      roughness: 0.28,
      metalness: 0.55
    });
    this.foundryCrimsonCastMat = new THREE2.MeshStandardMaterial({
      color: 11543328,
      roughness: 0.36,
      metalness: 0.38
    });
    this.stealthGraphiteMat = new THREE2.MeshStandardMaterial({
      color: 2106411,
      roughness: 0.42,
      metalness: 0.68
    });
    this.castCharcoalPocketMat = new THREE2.MeshStandardMaterial({
      color: 1382430,
      roughness: 0.52,
      metalness: 0.62
    });
    this.machinedAluminumMat = new THREE2.MeshStandardMaterial({
      color: 13160666,
      roughness: 0.22,
      metalness: 0.88
    });
    this.chromeShaftMat = new THREE2.MeshStandardMaterial({
      color: 15594231,
      roughness: 0.08,
      metalness: 0.96
    });
    this.copperElectrodeMat = new THREE2.MeshStandardMaterial({
      color: 14251331,
      roughness: 0.22,
      metalness: 0.92
    });
    this.brassNozzleMat = new THREE2.MeshStandardMaterial({
      color: 13935688,
      roughness: 0.26,
      metalness: 0.88
    });
    this.corrugatedDressMat = new THREE2.MeshStandardMaterial({
      color: 16777215,
      map: this.corrugatedMap,
      roughness: 0.68,
      metalness: 0.16
    });
    this.copperSpoolMat = new THREE2.MeshStandardMaterial({
      color: 16777215,
      map: this.copperWireMap,
      roughness: 0.28,
      metalness: 0.88
    });
    this.tintedPolyCoverMat = new THREE2.MeshStandardMaterial({
      color: 2503232,
      roughness: 0.12,
      metalness: 0.1,
      transparent: true,
      opacity: 0.62
    });
    this.hazardStripeMat = new THREE2.MeshStandardMaterial({
      map: this.hazardMap,
      roughness: 0.44,
      metalness: 0.28
    });
    this.weldArcPlasmaEmitMat = new THREE2.MeshStandardMaterial({
      color: 16777215,
      emissive: new THREE2.Color(9168127),
      emissiveIntensity: 4.8,
      roughness: 0.1
    });
    this.weldSparkAmberEmitMat = new THREE2.MeshStandardMaterial({
      color: 16770204,
      emissive: new THREE2.Color(16747546),
      emissiveIntensity: 3.8,
      roughness: 0.18
    });
    this.laserScanRedEmitMat = new THREE2.MeshStandardMaterial({
      color: 16731469,
      emissive: new THREE2.Color(16718379),
      emissiveIntensity: 4,
      roughness: 0.15,
      transparent: true,
      opacity: 0.85,
      side: THREE2.DoubleSide
    });
    this.moltenBilletEmitMat = new THREE2.MeshStandardMaterial({
      color: 16759892,
      emissive: new THREE2.Color(16732682),
      emissiveIntensity: 3.5,
      roughness: 0.3
    });
    this.statusGreenEmitMat = new THREE2.MeshStandardMaterial({
      color: 6487964,
      emissive: new THREE2.Color(1894518),
      emissiveIntensity: 3.2,
      roughness: 0.2
    });
  }
  getSpec(id) {
    return ROBOT_PROP_CATALOG.find((r) => r.id === id) || ROBOT_PROP_CATALOG[0];
  }
  createRobot(id, includeMicroBolts = true) {
    this.emitMicroBolts = includeMicroBolts;
    const spec = this.getSpec(id);
    const root = new THREE2.Group();
    root.name = `RobotProp_${id}`;
    let updateKinematics = () => {
    };
    switch (id) {
      case "SPOT_WELDING_6AXIS_ROBOT":
        updateKinematics = this.buildSpotWelding6AxisRobot(root);
        break;
      case "MIG_ARC_WELDING_CELL_ROBOT":
        updateKinematics = this.buildMigArcWeldingCellRobot(root);
        break;
      case "OVERHEAD_RAIL_ROBOT_ARM":
        updateKinematics = this.buildOverheadRailRobotArm(root);
        break;
      case "OVERHEAD_CARTESIAN_GANTRY_ROBOT":
        updateKinematics = this.buildOverheadCartesianGantryRobot(root);
        break;
      case "FOUNDRY_FORGING_MANIPULATOR_ROBOT":
        updateKinematics = this.buildFoundryForgingManipulatorRobot(root);
        break;
    }
    updateKinematics(0.5, 0);
    root.traverse((obj) => {
      if (obj instanceof THREE2.Mesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
    return { id, spec, root, updateKinematics };
  }
  // ===========================================================================
  // SCULPTED ERGONOMIC DIE-CAST ALUMINUM CAD PRIMITIVES (ZERO BLOCKY BOXES!)
  // ===========================================================================
  makeSocketCapBolt(radius = 6e-3, height = 8e-3) {
    const m = new THREE2.Mesh(this.hexSocketBoltGeo, this.machinedAluminumMat);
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
  createHarmonicReducerDome(radius = 0.11, depth = 0.048, mat) {
    const g = new THREE2.Group();
    const pts = [
      new THREE2.Vector2(0, depth),
      new THREE2.Vector2(radius * 0.48, depth),
      new THREE2.Vector2(radius * 0.72, depth * 0.88),
      new THREE2.Vector2(radius * 0.94, depth * 0.48),
      new THREE2.Vector2(radius, depth * 0.18),
      new THREE2.Vector2(radius, 0)
    ];
    const domeGeo = new THREE2.LatheGeometry(pts, 26);
    const dome = new THREE2.Mesh(domeGeo, mat || this.stealthGraphiteMat);
    g.add(dome);
    const sealRing = new THREE2.Mesh(
      new THREE2.TorusGeometry(radius * 0.97, radius * 0.032, 8, 26),
      this.machinedAluminumMat
    );
    sealRing.rotation.x = Math.PI * 0.5;
    sealRing.position.y = depth * 0.08;
    g.add(sealRing);
    if (this.emitMicroBolts) {
      for (let i = 0; i < 8; i++) {
        const a = i / 8 * Math.PI * 2;
        const b = this.makeSocketCapBolt(radius * 0.045, 6e-3);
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
  createSculptedServoMotor(radius = 0.068, length = 0.18) {
    const g = new THREE2.Group();
    const pts = [
      new THREE2.Vector2(radius * 1.08, 0),
      new THREE2.Vector2(radius * 1.08, length * 0.12),
      new THREE2.Vector2(radius, length * 0.18),
      new THREE2.Vector2(radius, length * 0.82),
      new THREE2.Vector2(radius * 0.84, length * 0.95),
      new THREE2.Vector2(radius * 0.45, length),
      new THREE2.Vector2(0, length)
    ];
    const geo = new THREE2.LatheGeometry(pts, 22);
    const body = new THREE2.Mesh(geo, this.stealthGraphiteMat);
    g.add(body);
    const flangeRing = new THREE2.Mesh(
      new THREE2.CylinderGeometry(radius * 1.09, radius * 1.09, length * 0.08, 22),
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
  createRevolvedWaistPedestal(baseRadius = 0.34, waistRadius = 0.21, height = 0.34, bodyMat) {
    const g = new THREE2.Group();
    const baseRingPts = [
      new THREE2.Vector2(0, 0),
      new THREE2.Vector2(baseRadius, 0),
      new THREE2.Vector2(baseRadius, height * 0.11),
      new THREE2.Vector2(baseRadius * 0.93, height * 0.16),
      new THREE2.Vector2(0, height * 0.16)
    ];
    const baseRing = new THREE2.Mesh(
      new THREE2.LatheGeometry(baseRingPts, 32),
      this.stealthGraphiteMat
    );
    g.add(baseRing);
    const bellPts = [
      new THREE2.Vector2(baseRadius * 0.92, height * 0.14),
      new THREE2.Vector2(baseRadius * 0.82, height * 0.28),
      new THREE2.Vector2(waistRadius * 1.06, height * 0.56),
      new THREE2.Vector2(waistRadius, height * 0.82),
      new THREE2.Vector2(waistRadius * 1.08, height * 0.96),
      new THREE2.Vector2(0, height * 0.96)
    ];
    const bellMesh = new THREE2.Mesh(new THREE2.LatheGeometry(bellPts, 32), bodyMat);
    g.add(bellMesh);
    const slewSeal = new THREE2.Mesh(
      new THREE2.CylinderGeometry(waistRadius * 1.09, waistRadius * 1.09, height * 0.08, 32),
      this.stealthGraphiteMat
    );
    slewSeal.position.y = height * 0.96;
    g.add(slewSeal);
    const connHousing = new THREE2.Mesh(
      new THREE2.CylinderGeometry(waistRadius * 0.42, waistRadius * 0.48, height * 0.42, 16),
      this.stealthGraphiteMat
    );
    connHousing.position.set(-waistRadius * 0.82, height * 0.42, 0);
    connHousing.rotation.z = 0.22;
    g.add(connHousing);
    const statusLed = new THREE2.Mesh(
      new THREE2.CylinderGeometry(0.012, 0.012, 0.016, 12),
      this.statusGreenEmitMat
    );
    statusLed.rotation.z = Math.PI * 0.5;
    statusLed.position.set(waistRadius * 0.96, height * 0.72, 0);
    g.add(statusLed);
    if (this.emitMicroBolts) {
      for (let i = 0; i < 12; i++) {
        const a = i / 12 * Math.PI * 2;
        const bolt = this.makeSocketCapBolt(9e-3, 0.014);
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
  createErgonomicCastArmLink(length, rProx, rDist, depthZ, curveBowX, bodyMat) {
    const g = new THREE2.Group();
    const buildLinkShape = (r1, r2, bow) => {
      const s = new THREE2.Shape();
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
    const mainGeo = new THREE2.ExtrudeGeometry(mainShape, {
      depth: Math.max(0.012, depthZ - bev * 2),
      bevelEnabled: true,
      bevelThickness: bev,
      bevelSize: bev * 0.85,
      bevelSegments: 4
    });
    mainGeo.translate(0, 0, -(depthZ - bev * 2) * 0.5);
    const mainMesh = new THREE2.Mesh(mainGeo, bodyMat);
    g.add(mainMesh);
    if (length > 0.38) {
      const pShape = new THREE2.Shape();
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
      const pGeo = new THREE2.ExtrudeGeometry(pShape, {
        depth: depthZ + 6e-3,
        bevelEnabled: false
      });
      pGeo.translate(0, 0, -(depthZ + 6e-3) * 0.5);
      const pocketInsert = new THREE2.Mesh(pGeo, this.castCharcoalPocketMat);
      g.add(pocketInsert);
    }
    return g;
  }
  /**
   * Contoured Hydropneumatic / Hydraulic Cylinder (LatheGeometry barrel with rounded trunnion cap)
   */
  createContouredCylinder(radius, barrelLen, rodBaseLen, barrelMat) {
    const group = new THREE2.Group();
    const barrelGroup = new THREE2.Group();
    const rodGroup = new THREE2.Group();
    group.add(barrelGroup, rodGroup);
    const pts = [
      new THREE2.Vector2(0, 0),
      new THREE2.Vector2(radius * 0.72, barrelLen * 0.02),
      new THREE2.Vector2(radius * 1.06, barrelLen * 0.09),
      new THREE2.Vector2(radius, barrelLen * 0.16),
      new THREE2.Vector2(radius, barrelLen * 0.86),
      new THREE2.Vector2(radius * 1.08, barrelLen * 0.92),
      new THREE2.Vector2(radius * 0.76, barrelLen),
      new THREE2.Vector2(0, barrelLen)
    ];
    const barrelMesh = new THREE2.Mesh(new THREE2.LatheGeometry(pts, 22), barrelMat);
    barrelGroup.add(barrelMesh);
    const wiperRing = new THREE2.Mesh(
      new THREE2.CylinderGeometry(radius * 0.8, radius * 0.86, barrelLen * 0.06, 20),
      this.machinedAluminumMat
    );
    wiperRing.position.y = barrelLen * 0.98;
    barrelGroup.add(wiperRing);
    const rearEye = new THREE2.Mesh(
      new THREE2.CylinderGeometry(radius * 0.45, radius * 0.45, radius * 1.6, 14),
      this.machinedAluminumMat
    );
    rearEye.rotation.x = Math.PI * 0.5;
    barrelGroup.add(rearEye);
    const rodShaft = new THREE2.Mesh(
      new THREE2.CylinderGeometry(radius * 0.48, radius * 0.48, rodBaseLen, 16),
      this.chromeShaftMat
    );
    rodShaft.position.y = -rodBaseLen * 0.5;
    rodGroup.add(rodShaft);
    const frontEye = new THREE2.Mesh(
      new THREE2.CylinderGeometry(radius * 0.46, radius * 0.46, radius * 1.5, 14),
      this.machinedAluminumMat
    );
    frontEye.rotation.x = Math.PI * 0.5;
    rodGroup.add(frontEye);
    return { group, barrelGroup, rodGroup, barrelLen, rodBaseLen };
  }
  updateContouredCylinder(cyl, pRear, pFront) {
    const dir = pFront.clone().sub(pRear);
    const dist = Math.max(0.06, dir.length());
    const unit = dir.clone().normalize();
    const up = new THREE2.Vector3(0, 1, 0);
    cyl.barrelGroup.position.copy(pRear);
    cyl.barrelGroup.quaternion.setFromUnitVectors(up, unit);
    cyl.rodGroup.position.copy(pFront);
    cyl.rodGroup.quaternion.setFromUnitVectors(up, unit);
    const neededRod = Math.max(0.08, dist - cyl.barrelLen * 0.72);
    cyl.rodGroup.scale.set(1, neededRod / cyl.rodBaseLen, 1);
  }
  /** Creates a smooth corrugated umbilical / hydraulic dress-pack tube */
  createDressPackTube(points, radius = 0.022) {
    const curve = new THREE2.CatmullRomCurve3(points);
    const geo = new THREE2.TubeGeometry(curve, 24, radius, 12, false);
    return new THREE2.Mesh(geo, this.corrugatedDressMat);
  }
  /**
   * Builds a complete, cohesive, sculpted 6-Axis Articulated Cast-Aluminum Robot Arm Core
   * (Used by #01 Spot-Welding, #02 Hollow-Wrist MIG, and #03 Inverted Overhead Rail Robot!)
   * Base sits at y = 0 of `mountParent` (invert = false; orient mountParent for ceiling mount).
   */
  buildSculpted6AxisRobotCore(mountParent, bodyMat, opts = {}) {
    const sc = opts.scale ?? 1;
    const withCB = opts.withCounterbalance ?? true;
    const pedestalH = 0.34 * sc;
    const waistBell = this.createRevolvedWaistPedestal(
      0.33 * sc,
      0.205 * sc,
      pedestalH,
      bodyMat
    );
    mountParent.add(waistBell);
    const j1Turret = new THREE2.Group();
    j1Turret.position.y = pedestalH;
    mountParent.add(j1Turret);
    const panPts = [
      new THREE2.Vector2(0.215 * sc, 0),
      new THREE2.Vector2(0.235 * sc, 0.06 * sc),
      new THREE2.Vector2(0.21 * sc, 0.13 * sc),
      new THREE2.Vector2(0, 0.13 * sc)
    ];
    const turretPan = new THREE2.Mesh(new THREE2.LatheGeometry(panPts, 30), bodyMat);
    j1Turret.add(turretPan);
    const cheekShape = new THREE2.Shape();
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
    const cheekGeo = new THREE2.ExtrudeGeometry(cheekShape, {
      depth: 0.056 * sc,
      bevelEnabled: true,
      bevelThickness: 0.016 * sc,
      bevelSize: 0.015 * sc,
      bevelSegments: 4
    });
    for (const zCheek of [-0.145 * sc, 0.089 * sc]) {
      const cheekMesh = new THREE2.Mesh(cheekGeo, bodyMat);
      cheekMesh.position.z = zCheek;
      j1Turret.add(cheekMesh);
    }
    const j1Servo = this.createSculptedServoMotor(0.062 * sc, 0.2 * sc);
    j1Servo.position.set(-0.08 * sc, 0.12 * sc, 0);
    j1Turret.add(j1Servo);
    const j2Pos = new THREE2.Vector3(0.11 * sc, 0.25 * sc, 0);
    const j2LowerArm = new THREE2.Group();
    j2LowerArm.position.copy(j2Pos);
    j1Turret.add(j2LowerArm);
    const leftShDome = this.createHarmonicReducerDome(0.112 * sc, 0.042 * sc);
    leftShDome.rotation.x = -Math.PI * 0.5;
    leftShDome.position.set(0.11 * sc, 0.25 * sc, -0.162 * sc);
    j1Turret.add(leftShDome);
    const j2Servo = this.createSculptedServoMotor(0.072 * sc, 0.19 * sc);
    j2Servo.rotation.x = Math.PI * 0.5;
    j2Servo.position.set(0.11 * sc, 0.25 * sc, 0.162 * sc);
    j1Turret.add(j2Servo);
    const lowerArmLen = 0.88 * sc;
    const castLowerArm = this.createErgonomicCastArmLink(
      lowerArmLen,
      0.112 * sc,
      0.092 * sc,
      0.135 * sc,
      -0.065 * sc,
      // Signature forward-swept ergonomic S-curve!
      bodyMat
    );
    j2LowerArm.add(castLowerArm);
    const cbRearAnchor = new THREE2.Vector3(-0.17 * sc, 0.19 * sc, 0);
    const cbArmLocalLug = new THREE2.Vector3(-0.085 * sc, 0.22 * sc, 0);
    let counterbalance;
    if (withCB) {
      counterbalance = this.createContouredCylinder(
        0.056 * sc,
        0.26 * sc,
        0.24 * sc,
        this.stealthGraphiteMat
      );
      j1Turret.add(counterbalance.group);
    }
    const j3ElbowGroup = new THREE2.Group();
    j3ElbowGroup.position.set(0, lowerArmLen, 0);
    j2LowerArm.add(j3ElbowGroup);
    for (const sgn of [-1, 1]) {
      const elbDome = this.createHarmonicReducerDome(0.092 * sc, 0.036 * sc);
      elbDome.rotation.x = sgn > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      elbDome.position.z = sgn * 0.082 * sc;
      j3ElbowGroup.add(elbDome);
    }
    const elbShape = new THREE2.Shape();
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
      0 * sc,
      -0.085 * sc
    );
    elbShape.absarc(0, 0, 0.088 * sc, -Math.PI * 0.5, Math.PI * 0.85, true);
    elbShape.closePath();
    const elbGeo = new THREE2.ExtrudeGeometry(elbShape, {
      depth: 0.125 * sc,
      bevelEnabled: true,
      bevelThickness: 0.018 * sc,
      bevelSize: 0.016 * sc,
      bevelSegments: 4
    });
    elbGeo.translate(0, 0, -0.0625 * sc);
    const elbCasting = new THREE2.Mesh(elbGeo, bodyMat);
    j3ElbowGroup.add(elbCasting);
    for (const zMot of [-0.042 * sc, 0.042 * sc]) {
      const rearMot = this.createSculptedServoMotor(0.044 * sc, 0.15 * sc);
      rearMot.rotation.z = Math.PI * 0.5;
      rearMot.position.set(-0.18 * sc, 0.115 * sc, zMot);
      j3ElbowGroup.add(rearMot);
    }
    const j4ForearmRoll = new THREE2.Group();
    j4ForearmRoll.position.set(0.16 * sc, 0.115 * sc, 0);
    j3ElbowGroup.add(j4ForearmRoll);
    const forearmLen = 0.64 * sc;
    const wristR = (opts.hollowWrist ? 0.062 : 0.054) * sc;
    const faPts = [
      new THREE2.Vector2(0.084 * sc, 0),
      new THREE2.Vector2(0.086 * sc, forearmLen * 0.08),
      new THREE2.Vector2(0.076 * sc, forearmLen * 0.35),
      new THREE2.Vector2(wristR * 1.08, forearmLen * 0.84),
      new THREE2.Vector2(wristR, forearmLen),
      new THREE2.Vector2(0, forearmLen)
    ];
    const forearmGeo = new THREE2.LatheGeometry(faPts, 26);
    forearmGeo.rotateZ(-Math.PI * 0.5);
    const forearmMesh = new THREE2.Mesh(forearmGeo, bodyMat);
    j4ForearmRoll.add(forearmMesh);
    const j4Seal = new THREE2.Mesh(
      new THREE2.CylinderGeometry(0.087 * sc, 0.087 * sc, 0.022 * sc, 26),
      this.stealthGraphiteMat
    );
    j4Seal.rotation.z = Math.PI * 0.5;
    j4Seal.position.x = 0.012 * sc;
    j4ForearmRoll.add(j4Seal);
    const leanDress = this.createDressPackTube(
      [
        new THREE2.Vector3(-0.08 * sc, 0.06 * sc, 0.085 * sc),
        new THREE2.Vector3(0.06 * sc, 0.24 * sc, 0.055 * sc),
        new THREE2.Vector3(0.28 * sc, 0.21 * sc, 0),
        new THREE2.Vector3(0.48 * sc, 0.145 * sc, 0)
      ],
      0.021 * sc
    );
    j3ElbowGroup.add(leanDress);
    const dressClamp = new THREE2.Mesh(
      new THREE2.TorusGeometry(0.072 * sc, 0.011 * sc, 8, 20),
      this.stealthGraphiteMat
    );
    dressClamp.rotation.y = Math.PI * 0.5;
    dressClamp.position.set(0.32 * sc, 0.125 * sc, 0);
    j3ElbowGroup.add(dressClamp);
    const wfShape = new THREE2.Shape();
    wfShape.moveTo(-0.02 * sc, -wristR * 0.92);
    wfShape.lineTo(0.11 * sc, -wristR * 0.78);
    wfShape.absarc(0.11 * sc, 0, wristR * 0.78, -Math.PI * 0.5, Math.PI * 0.5, false);
    wfShape.lineTo(-0.02 * sc, wristR * 0.92);
    wfShape.closePath();
    const wfGeo = new THREE2.ExtrudeGeometry(wfShape, {
      depth: 0.022 * sc,
      bevelEnabled: true,
      bevelThickness: 6e-3 * sc,
      bevelSize: 6e-3 * sc,
      bevelSegments: 3
    });
    for (const zFork of [-wristR * 0.95, wristR * 0.55]) {
      const forkEar = new THREE2.Mesh(wfGeo, bodyMat);
      forkEar.position.set(forearmLen - 0.01 * sc, 0, zFork);
      j4ForearmRoll.add(forkEar);
    }
    const j5WristPitch = new THREE2.Group();
    j5WristPitch.position.set(forearmLen + 0.11 * sc, 0, 0);
    j4ForearmRoll.add(j5WristPitch);
    const wristCore = new THREE2.Mesh(
      new THREE2.SphereGeometry(wristR * 0.82, 22, 18),
      this.stealthGraphiteMat
    );
    j5WristPitch.add(wristCore);
    for (const sgn of [-1, 1]) {
      const cap = new THREE2.Mesh(
        new THREE2.CylinderGeometry(wristR * 0.52, wristR * 0.52, 0.018 * sc, 18),
        this.machinedAluminumMat
      );
      cap.rotation.x = Math.PI * 0.5;
      cap.position.z = sgn * wristR * 0.96;
      j5WristPitch.add(cap);
    }
    const nosePts = [
      new THREE2.Vector2(wristR * 0.76, 0),
      new THREE2.Vector2(wristR * 0.68, 0.065 * sc),
      new THREE2.Vector2(wristR * 0.78, 0.085 * sc),
      new THREE2.Vector2(0, 0.085 * sc)
    ];
    const wristNoseGeo = new THREE2.LatheGeometry(nosePts, 22);
    wristNoseGeo.rotateZ(-Math.PI * 0.5);
    const wristNose = new THREE2.Mesh(wristNoseGeo, this.stealthGraphiteMat);
    j5WristPitch.add(wristNose);
    const j6ToolFlange = new THREE2.Group();
    j6ToolFlange.position.set(0.092 * sc, 0, 0);
    j5WristPitch.add(j6ToolFlange);
    const isoDisc = new THREE2.Mesh(
      new THREE2.CylinderGeometry(wristR * 0.78, wristR * 0.78, 0.018 * sc, 24),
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
      lowerArmLen
    };
  }
  syncCounterbalance(rig) {
    if (!rig.counterbalance) return;
    const armWorldInTurret = rig.cbArmLocalLug.clone().applyAxisAngle(new THREE2.Vector3(0, 0, 1), rig.j2LowerArm.rotation.z).add(rig.j2LowerArm.position);
    this.updateContouredCylinder(rig.counterbalance, rig.cbRearAnchor, armWorldInTurret);
  }
  // ===========================================================================
  // #01 — SCULPTED 6-AXIS CAST-ALUMINUM SERVO SPOT-WELDING ROBOT (KR-240)
  // ===========================================================================
  buildSpotWelding6AxisRobot(root) {
    const floorY = -1.25;
    const baseMount = new THREE2.Group();
    baseMount.position.set(-0.22, floorY, 0);
    root.add(baseMount);
    const plinthShape = new THREE2.Shape();
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2 + Math.PI / 8;
      const px = Math.cos(a) * 0.42;
      const py = Math.sin(a) * 0.42;
      if (i === 0) plinthShape.moveTo(px, py);
      else plinthShape.lineTo(px, py);
    }
    plinthShape.closePath();
    const plinthGeo = new THREE2.ExtrudeGeometry(plinthShape, {
      depth: 0.055,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.014,
      bevelSegments: 3
    });
    plinthGeo.rotateX(-Math.PI * 0.5);
    plinthGeo.translate(0, 0.012, 0);
    baseMount.add(new THREE2.Mesh(plinthGeo, this.stealthGraphiteMat));
    const robotMount = new THREE2.Group();
    robotMount.position.y = 0.067;
    baseMount.add(robotMount);
    const rig = this.buildSculpted6AxisRobotCore(robotMount, this.kukaOrangeCastMat, {
      scale: 1.04,
      withCounterbalance: true,
      hollowWrist: false
    });
    const waistDress = this.createDressPackTube(
      [
        new THREE2.Vector3(-0.22, 0.14, 0.14),
        new THREE2.Vector3(-0.28, 0.52, 0.19),
        new THREE2.Vector3(-0.1, 0.88, 0.15)
      ],
      0.023
    );
    rig.j1Turret.add(waistDress);
    const gunRoot = new THREE2.Group();
    rig.j6ToolFlange.add(gunRoot);
    const mfTransformer = this.createSculptedServoMotor(0.068, 0.16);
    mfTransformer.rotation.z = -Math.PI * 0.5;
    mfTransformer.position.set(0.02, 0.065, 0);
    gunRoot.add(mfTransformer);
    const cShape = new THREE2.Shape();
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
    cShape.bezierCurveTo(0.03, -0.2, 0, -0.11, 0.02, -0.04);
    cShape.closePath();
    const cFrameGeo = new THREE2.ExtrudeGeometry(cShape, {
      depth: 0.048,
      bevelEnabled: true,
      bevelThickness: 0.01,
      bevelSize: 9e-3,
      bevelSegments: 4
    });
    cFrameGeo.translate(0, 0, -0.024);
    const cFrameMesh = new THREE2.Mesh(cFrameGeo, this.machinedAluminumMat);
    gunRoot.add(cFrameMesh);
    const gunServoAct = this.createSculptedServoMotor(0.042, 0.17);
    gunServoAct.position.set(0.35, 0.11, 0);
    gunRoot.add(gunServoAct);
    const upperElectrodeGroup = new THREE2.Group();
    upperElectrodeGroup.position.set(0.35, 0.07, 0);
    gunRoot.add(upperElectrodeGroup);
    const servoPlunger = new THREE2.Mesh(
      new THREE2.CylinderGeometry(0.016, 0.016, 0.085, 16),
      this.chromeShaftMat
    );
    servoPlunger.position.y = -0.035;
    upperElectrodeGroup.add(servoPlunger);
    const upperCopperHolder = new THREE2.Mesh(
      new THREE2.CylinderGeometry(0.015, 0.011, 0.065, 16),
      this.copperElectrodeMat
    );
    upperCopperHolder.position.y = -0.095;
    upperElectrodeGroup.add(upperCopperHolder);
    const lowerShankCurve = new THREE2.CatmullRomCurve3([
      new THREE2.Vector3(0.4, -0.13, 0),
      new THREE2.Vector3(0.37, -0.095, 0),
      new THREE2.Vector3(0.35, -0.055, 0)
    ]);
    const lowerCopperShank = new THREE2.Mesh(
      new THREE2.TubeGeometry(lowerShankCurve, 14, 0.013, 14, false),
      this.copperElectrodeMat
    );
    gunRoot.add(lowerCopperShank);
    const lowerWeldCap = new THREE2.Mesh(
      new THREE2.CylinderGeometry(8e-3, 0.013, 0.024, 14),
      this.copperElectrodeMat
    );
    lowerWeldCap.position.set(0.35, -0.044, 0);
    gunRoot.add(lowerWeldCap);
    const weldSpotCore = new THREE2.Mesh(
      new THREE2.SphereGeometry(0.02, 16, 12),
      this.weldArcPlasmaEmitMat
    );
    weldSpotCore.position.set(0.35, -0.028, 0);
    gunRoot.add(weldSpotCore);
    const weldSparkHalo = new THREE2.Mesh(
      new THREE2.TorusGeometry(0.032, 5e-3, 8, 20),
      this.weldSparkAmberEmitMat
    );
    weldSparkHalo.rotation.x = Math.PI * 0.5;
    weldSparkHalo.position.set(0.35, -0.028, 0);
    gunRoot.add(weldSparkHalo);
    return (deploy, t) => {
      rig.j1Turret.rotation.y = Math.sin(t * 0.52) * 0.34;
      const j2Ang = THREE2.MathUtils.lerp(0.14, -0.32, deploy);
      const j3Ang = THREE2.MathUtils.lerp(-0.18, 0.28, deploy);
      rig.j2LowerArm.rotation.z = j2Ang;
      rig.j3ElbowGroup.rotation.z = j3Ang;
      rig.j4ForearmRoll.rotation.x = Math.sin(t * 0.9) * 0.25;
      rig.j5WristPitch.rotation.z = -(j2Ang + j3Ang) - 0.12;
      rig.j6ToolFlange.rotation.x = Math.sin(t * 0.7) * 0.18;
      this.syncCounterbalance(rig);
      const pinch = Math.pow(Math.sin(t * 2.4) * 0.5 + 0.5, 1.6);
      upperElectrodeGroup.position.y = THREE2.MathUtils.lerp(0.11, 0.092, pinch);
      const arcGlow = pinch > 0.72 ? (pinch - 0.72) / 0.28 : 0.08;
      weldSpotCore.scale.setScalar(0.35 + arcGlow * 0.95);
      weldSparkHalo.scale.setScalar(0.4 + arcGlow * 1.15);
    };
  }
  // ===========================================================================
  // #02 — ERGONOMIC HOLLOW-WRIST MIG ARC-WELDING CELL & SKYHOOK POSITIONER
  // ===========================================================================
  buildMigArcWeldingCellRobot(root) {
    const floorY = -1.15;
    const skidW = 2.08;
    const skidD = 1.16;
    const rCorner = 0.14;
    const skidShape = new THREE2.Shape();
    skidShape.moveTo(-skidW * 0.5 + rCorner, -skidD * 0.5);
    skidShape.lineTo(skidW * 0.5 - rCorner, -skidD * 0.5);
    skidShape.absarc(skidW * 0.5 - rCorner, -skidD * 0.5 + rCorner, rCorner, -Math.PI * 0.5, 0, false);
    skidShape.lineTo(skidW * 0.5, skidD * 0.5 - rCorner);
    skidShape.absarc(skidW * 0.5 - rCorner, skidD * 0.5 - rCorner, rCorner, 0, Math.PI * 0.5, false);
    skidShape.lineTo(-skidW * 0.5 + rCorner, skidD * 0.5);
    skidShape.absarc(-skidW * 0.5 + rCorner, skidD * 0.5 - rCorner, rCorner, Math.PI * 0.5, Math.PI, false);
    skidShape.lineTo(-skidW * 0.5, -skidD * 0.5 + rCorner);
    skidShape.absarc(-skidW * 0.5 + rCorner, -skidD * 0.5 + rCorner, rCorner, Math.PI, Math.PI * 1.5, false);
    const skidGeo = new THREE2.ExtrudeGeometry(skidShape, {
      depth: 0.068,
      bevelEnabled: true,
      bevelThickness: 0.014,
      bevelSize: 0.014,
      bevelSegments: 3
    });
    skidGeo.rotateX(-Math.PI * 0.5);
    skidGeo.translate(0, floorY + 0.014, 0);
    root.add(new THREE2.Mesh(skidGeo, this.stealthGraphiteMat));
    for (const sz of [-1, 1]) {
      const strip = new THREE2.Mesh(
        new THREE2.BoxGeometry(1.68, 0.036, 0.012),
        this.hazardStripeMat
      );
      strip.position.set(0, floorY + 0.048, sz * (skidD * 0.5 + 8e-3));
      root.add(strip);
    }
    const robotBase = new THREE2.Group();
    robotBase.position.set(-0.56, floorY + 0.096, 0);
    root.add(robotBase);
    const rig = this.buildSculpted6AxisRobotCore(robotBase, this.abbGraphiteWhiteMat, {
      scale: 0.88,
      withCounterbalance: false,
      hollowWrist: true
    });
    const spoolUnit = new THREE2.Group();
    spoolUnit.position.set(-0.19, 0.22, 0);
    rig.j3ElbowGroup.add(spoolUnit);
    const feederCradle = new THREE2.Mesh(
      new THREE2.CylinderGeometry(0.055, 0.068, 0.11, 20),
      this.kukaOrangeCastMat
    );
    spoolUnit.add(feederCradle);
    const copperReel = new THREE2.Mesh(
      new THREE2.CylinderGeometry(0.095, 0.095, 0.068, 24),
      this.copperSpoolMat
    );
    copperReel.rotation.x = Math.PI * 0.5;
    copperReel.position.y = 0.11;
    spoolUnit.add(copperReel);
    const polyDome = new THREE2.Mesh(
      new THREE2.CylinderGeometry(0.108, 0.108, 0.082, 24, 1, false, 0, Math.PI * 1.35),
      this.tintedPolyCoverMat
    );
    polyDome.rotation.x = Math.PI * 0.5;
    polyDome.rotation.z = -0.35;
    polyDome.position.y = 0.11;
    spoolUnit.add(polyDome);
    const torchRoot = new THREE2.Group();
    rig.j6ToolFlange.add(torchRoot);
    const collisionMount = new THREE2.Mesh(
      new THREE2.CylinderGeometry(0.028, 0.036, 0.065, 18),
      this.stealthGraphiteMat
    );
    collisionMount.rotation.z = -Math.PI * 0.5;
    collisionMount.position.x = 0.032;
    torchRoot.add(collisionMount);
    const neckCurve = new THREE2.CatmullRomCurve3([
      new THREE2.Vector3(0.062, 0, 0),
      new THREE2.Vector3(0.145, 0.012, 0),
      new THREE2.Vector3(0.205, -0.038, 0),
      new THREE2.Vector3(0.235, -0.095, 0)
    ]);
    const swanNeck = new THREE2.Mesh(
      new THREE2.TubeGeometry(neckCurve, 18, 0.011, 14, false),
      this.chromeShaftMat
    );
    torchRoot.add(swanNeck);
    const gasNozzle = new THREE2.Mesh(
      new THREE2.CylinderGeometry(0.01, 0.016, 0.058, 16),
      this.copperElectrodeMat
    );
    gasNozzle.position.set(0.248, -0.122, 0);
    gasNozzle.rotation.z = 0.46;
    torchRoot.add(gasNozzle);
    const arcTipPlasma = new THREE2.Mesh(
      new THREE2.SphereGeometry(0.018, 16, 12),
      this.weldArcPlasmaEmitMat
    );
    arcTipPlasma.position.set(0.262, -0.152, 0);
    torchRoot.add(arcTipPlasma);
    const reamerPedestal = new THREE2.Mesh(
      new THREE2.CylinderGeometry(0.042, 0.056, 0.48, 18),
      this.stealthGraphiteMat
    );
    reamerPedestal.position.set(-0.12, floorY + 0.33, 0.36);
    root.add(reamerPedestal);
    const reamerCup = new THREE2.Mesh(
      new THREE2.CylinderGeometry(0.058, 0.044, 0.11, 18),
      this.kukaOrangeCastMat
    );
    reamerCup.position.set(-0.12, floorY + 0.61, 0.36);
    root.add(reamerCup);
    const posBase = new THREE2.Group();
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
    const tiltAxisGroup = new THREE2.Group();
    tiltAxisGroup.position.set(-0.12, 0.44, 0);
    posBase.add(tiltAxisGroup);
    const lShape = new THREE2.Shape();
    lShape.absarc(0, 0, 0.11, Math.PI * 0.35, Math.PI * 1.4, false);
    lShape.bezierCurveTo(-0.08, -0.24, -0.22, -0.34, -0.38, -0.32);
    lShape.absarc(-0.38, -0.22, 0.1, -Math.PI * 0.5, Math.PI * 0.5, false);
    lShape.bezierCurveTo(-0.24, -0.12, -0.12, -0.06, -0.06, 0.08);
    lShape.closePath();
    const lArmGeo = new THREE2.ExtrudeGeometry(lShape, {
      depth: 0.09,
      bevelEnabled: true,
      bevelThickness: 0.014,
      bevelSize: 0.014,
      bevelSegments: 4
    });
    lArmGeo.rotateY(Math.PI * 0.5);
    const skyhookArm = new THREE2.Mesh(lArmGeo, this.kukaOrangeCastMat);
    skyhookArm.position.set(-0.045, 0, 0);
    tiltAxisGroup.add(skyhookArm);
    const platterSpinGroup = new THREE2.Group();
    platterSpinGroup.position.set(-0.05, -0.14, -0.38);
    platterSpinGroup.rotation.x = Math.PI * 0.5;
    tiltAxisGroup.add(platterSpinGroup);
    platterSpinGroup.position.set(0, -0.13, 0.38);
    platterSpinGroup.rotation.set(0, 0, 0);
    const chuckTable = new THREE2.Mesh(
      new THREE2.CylinderGeometry(0.24, 0.21, 0.048, 28),
      this.machinedAluminumMat
    );
    platterSpinGroup.add(chuckTable);
    const impellerPts = [
      new THREE2.Vector2(0.18, 0.024),
      new THREE2.Vector2(0.175, 0.095),
      new THREE2.Vector2(0.13, 0.135),
      new THREE2.Vector2(0.115, 0.21),
      new THREE2.Vector2(0.065, 0.21),
      new THREE2.Vector2(0.065, 0.024)
    ];
    const impellerMesh = new THREE2.Mesh(
      new THREE2.LatheGeometry(impellerPts, 28),
      this.stealthGraphiteMat
    );
    platterSpinGroup.add(impellerMesh);
    const glowingWeldSeam = new THREE2.Mesh(
      new THREE2.TorusGeometry(0.132, 8e-3, 10, 32),
      this.weldSparkAmberEmitMat
    );
    glowingWeldSeam.rotation.x = Math.PI * 0.5;
    glowingWeldSeam.position.y = 0.135;
    platterSpinGroup.add(glowingWeldSeam);
    return (deploy, t) => {
      const tilt = THREE2.MathUtils.lerp(-0.28, 0.24, deploy);
      tiltAxisGroup.rotation.x = tilt;
      platterSpinGroup.rotation.y = t * 0.85;
      copperReel.rotation.z = t * 1.4;
      rig.j1Turret.rotation.y = -0.34 + Math.sin(t * 0.6) * 0.12;
      const j2 = THREE2.MathUtils.lerp(-0.18, -0.44, deploy);
      const j3 = THREE2.MathUtils.lerp(0.16, 0.42, deploy);
      rig.j2LowerArm.rotation.z = j2;
      rig.j3ElbowGroup.rotation.z = j3;
      rig.j5WristPitch.rotation.z = -(j2 + j3) - 0.36;
      rig.j6ToolFlange.rotation.x = Math.sin(t * 1.6) * 0.2;
      arcTipPlasma.scale.setScalar(0.82 + Math.sin(t * 18) * 0.22);
    };
  }
  // ===========================================================================
  // #03 — OVERHEAD 7-AXIS LINEAR-TRACK INVERTED ERGONOMIC ROBOT (M-900iB/7X)
  // ===========================================================================
  buildOverheadRailRobotArm(root) {
    const railY = 1.04;
    const railLen = 2.74;
    const girderProfile = new THREE2.Shape();
    girderProfile.moveTo(-0.22, -0.11);
    girderProfile.lineTo(0.22, -0.11);
    girderProfile.lineTo(0.24, -0.06);
    girderProfile.lineTo(0.18, 0.08);
    girderProfile.lineTo(0.23, 0.12);
    girderProfile.lineTo(-0.23, 0.12);
    girderProfile.lineTo(-0.18, 0.08);
    girderProfile.lineTo(-0.24, -0.06);
    girderProfile.closePath();
    const girderGeo = new THREE2.ExtrudeGeometry(girderProfile, {
      depth: railLen,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.01,
      bevelSegments: 2
    });
    girderGeo.rotateY(Math.PI * 0.5);
    girderGeo.translate(-railLen * 0.5, railY, 0);
    root.add(new THREE2.Mesh(girderGeo, this.stealthGraphiteMat));
    for (const zGuide of [-0.185, 0.185]) {
      const guideRail = new THREE2.Mesh(
        new THREE2.BoxGeometry(railLen - 0.06, 0.022, 0.026),
        this.chromeShaftMat
      );
      guideRail.position.set(0, railY - 0.118, zGuide);
      root.add(guideRail);
    }
    const archProfile = new THREE2.Shape();
    archProfile.moveTo(-0.32, 0.1);
    archProfile.lineTo(0.32, 0.1);
    archProfile.lineTo(0.36, 0.28);
    archProfile.lineTo(-0.36, 0.28);
    archProfile.closePath();
    const archGeo = new THREE2.ExtrudeGeometry(archProfile, {
      depth: 0.09,
      bevelEnabled: true,
      bevelThickness: 0.01,
      bevelSize: 0.01,
      bevelSegments: 3
    });
    archGeo.rotateY(Math.PI * 0.5);
    for (const xHanger of [-1.05, 0, 1.05]) {
      const hanger = new THREE2.Mesh(archGeo, this.machinedAluminumMat);
      hanger.position.set(xHanger - 0.045, railY, 0);
      root.add(hanger);
    }
    const carriageGroup = new THREE2.Group();
    carriageGroup.position.set(0, railY - 0.12, 0);
    root.add(carriageGroup);
    const saddleShape = new THREE2.Shape();
    saddleShape.moveTo(-0.34, 0.02);
    saddleShape.lineTo(0.34, 0.02);
    saddleShape.bezierCurveTo(0.38, -0.08, 0.28, -0.16, 0.18, -0.16);
    saddleShape.lineTo(-0.18, -0.16);
    saddleShape.bezierCurveTo(-0.28, -0.16, -0.38, -0.08, -0.34, 0.02);
    saddleShape.closePath();
    const saddleGeo = new THREE2.ExtrudeGeometry(saddleShape, {
      depth: 0.44,
      bevelEnabled: true,
      bevelThickness: 0.016,
      bevelSize: 0.015,
      bevelSegments: 4
    });
    saddleGeo.translate(0, 0, -0.22);
    carriageGroup.add(new THREE2.Mesh(saddleGeo, this.fanucYellowCastMat));
    const carriageServo = this.createSculptedServoMotor(0.058, 0.17);
    carriageServo.rotation.x = Math.PI * 0.5;
    carriageServo.position.set(0.22, -0.05, 0.24);
    carriageGroup.add(carriageServo);
    const invertedMount = new THREE2.Group();
    invertedMount.position.set(0, -0.15, 0);
    invertedMount.rotation.x = Math.PI;
    carriageGroup.add(invertedMount);
    const rig = this.buildSculpted6AxisRobotCore(invertedMount, this.fanucYellowCastMat, {
      scale: 0.9,
      withCounterbalance: true,
      hollowWrist: false
    });
    const laserHead = new THREE2.Group();
    rig.j6ToolFlange.add(laserHead);
    const headShape = new THREE2.Shape();
    headShape.moveTo(0, -0.055);
    headShape.lineTo(0.18, -0.075);
    headShape.bezierCurveTo(0.25, -0.075, 0.27, 0.075, 0.18, 0.075);
    headShape.lineTo(0, 0.055);
    headShape.closePath();
    const headGeo = new THREE2.ExtrudeGeometry(headShape, {
      depth: 0.072,
      bevelEnabled: true,
      bevelThickness: 0.01,
      bevelSize: 0.01,
      bevelSegments: 3
    });
    headGeo.translate(0.01, 0, -0.036);
    laserHead.add(new THREE2.Mesh(headGeo, this.stealthGraphiteMat));
    const focusCone = new THREE2.Mesh(
      new THREE2.CylinderGeometry(0.014, 0.034, 0.095, 20),
      this.brassNozzleMat
    );
    focusCone.rotation.z = -Math.PI * 0.5;
    focusCone.position.set(0.285, 0, 0);
    laserHead.add(focusCone);
    const scanFanGeo = new THREE2.ConeGeometry(0.095, 0.22, 3, 1, true);
    const scanFan = new THREE2.Mesh(scanFanGeo, this.laserScanRedEmitMat);
    scanFan.rotation.z = Math.PI * 0.5;
    scanFan.position.set(0.42, 0, 0);
    laserHead.add(scanFan);
    const focalPlasma = new THREE2.Mesh(
      new THREE2.SphereGeometry(0.02, 16, 12),
      this.weldArcPlasmaEmitMat
    );
    focalPlasma.position.set(0.35, 0, 0);
    laserHead.add(focalPlasma);
    return (deploy, t) => {
      const slideX = THREE2.MathUtils.lerp(-0.72, 0.72, deploy) + Math.sin(t * 0.45) * 0.18;
      carriageGroup.position.x = slideX;
      rig.j1Turret.rotation.y = Math.sin(t * 0.55) * 0.35;
      const j2 = THREE2.MathUtils.lerp(-0.12, -0.46, deploy);
      const j3 = THREE2.MathUtils.lerp(0.22, 0.58, deploy);
      rig.j2LowerArm.rotation.z = j2;
      rig.j3ElbowGroup.rotation.z = j3;
      rig.j4ForearmRoll.rotation.x = Math.sin(t * 0.8) * 0.22;
      rig.j5WristPitch.rotation.z = -(j2 + j3) + 0.45;
      this.syncCounterbalance(rig);
      focalPlasma.scale.setScalar(0.8 + Math.sin(t * 16) * 0.24);
    };
  }
  // ===========================================================================
  // #04 — PRECISION EXTRUDED XYZ PORTAL GANTRY & BELLOWS-Z ROBOT (ZP-4 XYZ)
  // ===========================================================================
  buildOverheadCartesianGantryRobot(root) {
    const portalY = 0.98;
    const xSpan = 2.48;
    const zSpan = 1.48;
    const buildChamferedPortalBeam = (w, h, len, mat) => {
      const ch = Math.min(w, h) * 0.22;
      const s = new THREE2.Shape();
      s.moveTo(-w * 0.5 + ch, -h * 0.5);
      s.lineTo(w * 0.5 - ch, -h * 0.5);
      s.lineTo(w * 0.5, -h * 0.5 + ch);
      s.lineTo(w * 0.5, h * 0.5 - ch);
      s.lineTo(w * 0.5 - ch, h * 0.5);
      s.lineTo(-w * 0.5 + ch, h * 0.5);
      s.lineTo(-w * 0.5, h * 0.5 - ch);
      s.lineTo(-w * 0.5, -h * 0.5 + ch);
      s.closePath();
      const geo = new THREE2.ExtrudeGeometry(s, { depth: len, bevelEnabled: false });
      geo.translate(0, 0, -len * 0.5);
      return new THREE2.Mesh(geo, mat);
    };
    for (const zSide of [-1, 1]) {
      const xBeam = buildChamferedPortalBeam(0.13, 0.16, xSpan, this.machinedAluminumMat);
      xBeam.rotation.y = Math.PI * 0.5;
      xBeam.position.set(0, portalY, zSide * (zSpan * 0.5));
      root.add(xBeam);
      const linRail = new THREE2.Mesh(
        new THREE2.BoxGeometry(xSpan - 0.08, 0.018, 0.024),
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
    const xBridgeGroup = new THREE2.Group();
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
    const yCarriageGroup = new THREE2.Group();
    xBridgeGroup.add(yCarriageGroup);
    const zHousingShape = new THREE2.Shape();
    zHousingShape.absarc(0, 0, 0.145, 0, Math.PI * 2, false);
    const zHousingGeo = new THREE2.ExtrudeGeometry(zHousingShape, {
      depth: 0.24,
      bevelEnabled: true,
      bevelThickness: 0.018,
      bevelSize: 0.018,
      bevelSegments: 4
    });
    zHousingGeo.rotateX(Math.PI * 0.5);
    zHousingGeo.translate(0, 0.12, 0);
    yCarriageGroup.add(new THREE2.Mesh(zHousingGeo, this.machinedAluminumMat));
    const zTopServo = this.createSculptedServoMotor(0.062, 0.19);
    zTopServo.position.set(0, 0.15, 0);
    yCarriageGroup.add(zTopServo);
    const pleatPts = [new THREE2.Vector2(0, 0)];
    const numPleats = 14;
    for (let i = 0; i <= numPleats; i++) {
      const r = i % 2 === 0 ? 0.092 : 0.066;
      pleatPts.push(new THREE2.Vector2(r, i / numPleats * 1));
    }
    pleatPts.push(new THREE2.Vector2(0, 1));
    const bellowsBoot = new THREE2.Mesh(
      new THREE2.LatheGeometry(pleatPts, 24),
      this.stealthGraphiteMat
    );
    yCarriageGroup.add(bellowsBoot);
    const zWristGroup = new THREE2.Group();
    yCarriageGroup.add(zWristGroup);
    const wristSphere = new THREE2.Mesh(
      new THREE2.SphereGeometry(0.088, 22, 18),
      this.gudelCobaltAnodizedMat
    );
    zWristGroup.add(wristSphere);
    const chuckHub = new THREE2.Mesh(
      new THREE2.CylinderGeometry(0.16, 0.19, 0.056, 28),
      this.machinedAluminumMat
    );
    chuckHub.position.y = -0.11;
    zWristGroup.add(chuckHub);
    const fingerShape = new THREE2.Shape();
    fingerShape.moveTo(0, 0.02);
    fingerShape.lineTo(0.065, 0.015);
    fingerShape.bezierCurveTo(0.08, -0.06, 0.065, -0.14, 0.02, -0.19);
    fingerShape.lineTo(-0.045, -0.19);
    fingerShape.lineTo(-0.045, -0.15);
    fingerShape.lineTo(-8e-3, -0.14);
    fingerShape.lineTo(-8e-3, -0.02);
    fingerShape.closePath();
    const fingerGeo = new THREE2.ExtrudeGeometry(fingerShape, {
      depth: 0.036,
      bevelEnabled: true,
      bevelThickness: 6e-3,
      bevelSize: 6e-3,
      bevelSegments: 3
    });
    fingerGeo.translate(0, 0, -0.018);
    const cncJaws = [];
    for (let k = 0; k < 4; k++) {
      const ang = k / 4 * Math.PI * 2 + Math.PI * 0.25;
      const jg = new THREE2.Group();
      jg.rotation.y = ang;
      const finger = new THREE2.Mesh(fingerGeo, this.gudelCobaltAnodizedMat);
      jg.add(finger);
      zWristGroup.add(jg);
      cncJaws.push({ group: jg, angle: ang });
    }
    return (deploy, t) => {
      xBridgeGroup.position.x = Math.sin(t * 0.48) * 0.62;
      yCarriageGroup.position.z = Math.cos(t * 0.62) * 0.36;
      const zStroke = THREE2.MathUtils.lerp(0.56, 1.24, deploy);
      bellowsBoot.scale.set(1, zStroke, 1);
      bellowsBoot.position.y = -0.12 - zStroke;
      zWristGroup.position.y = -0.18 - zStroke;
      zWristGroup.rotation.y = t * 0.55;
      const jawRadius = THREE2.MathUtils.lerp(0.165, 0.105, Math.sin(deploy * Math.PI));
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
  buildFoundryForgingManipulatorRobot(root) {
    const floorY = -1.28;
    const baseGroup = new THREE2.Group();
    baseGroup.position.set(-0.46, floorY, 0);
    root.add(baseGroup);
    const octShape = new THREE2.Shape();
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2 + Math.PI / 8;
      const px = Math.cos(a) * 0.54;
      const py = Math.sin(a) * 0.54;
      if (i === 0) octShape.moveTo(px, py);
      else octShape.lineTo(px, py);
    }
    octShape.closePath();
    const octGeo = new THREE2.ExtrudeGeometry(octShape, {
      depth: 0.085,
      bevelEnabled: true,
      bevelThickness: 0.016,
      bevelSize: 0.018,
      bevelSegments: 3
    });
    octGeo.rotateX(-Math.PI * 0.5);
    octGeo.translate(0, 0.016, 0);
    baseGroup.add(new THREE2.Mesh(octGeo, this.stealthGraphiteMat));
    const waistBell = this.createRevolvedWaistPedestal(
      0.44,
      0.29,
      0.38,
      this.foundryCrimsonCastMat
    );
    waistBell.position.y = 0.085;
    baseGroup.add(waistBell);
    const turret = new THREE2.Group();
    turret.position.set(-0.46, floorY + 0.465, 0);
    root.add(turret);
    const turretCheekShape = new THREE2.Shape();
    turretCheekShape.moveTo(-0.34, 0);
    turretCheekShape.bezierCurveTo(-0.38, 0.24, -0.24, 0.54, -0.02, 0.58);
    turretCheekShape.absarc(0.04, 0.48, 0.1, Math.PI * 0.65, -Math.PI * 0.35, true);
    turretCheekShape.bezierCurveTo(0.22, 0.32, 0.26, 0.14, 0.18, 0);
    turretCheekShape.closePath();
    const turretCheekGeo = new THREE2.ExtrudeGeometry(turretCheekShape, {
      depth: 0.068,
      bevelEnabled: true,
      bevelThickness: 0.016,
      bevelSize: 0.016,
      bevelSegments: 4
    });
    for (const zCheek of [-0.21, 0.142]) {
      const tc = new THREE2.Mesh(turretCheekGeo, this.foundryCrimsonCastMat);
      tc.position.z = zCheek;
      turret.add(tc);
    }
    const rearCounterPts = [
      new THREE2.Vector2(0, 0),
      new THREE2.Vector2(0.18, 0.02),
      new THREE2.Vector2(0.21, 0.18),
      new THREE2.Vector2(0.17, 0.34),
      new THREE2.Vector2(0, 0.36)
    ];
    const rearWeight = new THREE2.Mesh(
      new THREE2.LatheGeometry(rearCounterPts, 24),
      this.stealthGraphiteMat
    );
    rearWeight.position.set(-0.26, 0.06, 0);
    turret.add(rearWeight);
    const boomLen = 0.72;
    const pLowerBase = new THREE2.Vector3(0.08, 0.18, 0);
    const pUpperBase = new THREE2.Vector3(0.02, 0.48, 0);
    const lowerBoomGroup = new THREE2.Group();
    lowerBoomGroup.position.copy(pLowerBase);
    turret.add(lowerBoomGroup);
    const upperBoomGroup = new THREE2.Group();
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
    lowerLinkMesh.rotation.z = -Math.PI * 0.5;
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
    const liftCyls = [];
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
    const peelCarriage = new THREE2.Group();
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
    const rotaryPeel = new THREE2.Group();
    rotaryPeel.position.set(0.08, 0.15, 0);
    peelCarriage.add(rotaryPeel);
    const peelPts = [
      new THREE2.Vector2(0.125, 0),
      new THREE2.Vector2(0.132, 0.14),
      new THREE2.Vector2(0.105, 0.28),
      new THREE2.Vector2(0.088, 0.62),
      new THREE2.Vector2(0.108, 0.72),
      // Flared forging-tong clevis head!
      new THREE2.Vector2(0, 0.74)
    ];
    const peelGeo = new THREE2.LatheGeometry(peelPts, 28);
    peelGeo.rotateZ(-Math.PI * 0.5);
    rotaryPeel.add(new THREE2.Mesh(peelGeo, this.machinedAluminumMat));
    const slipBand = new THREE2.Mesh(
      new THREE2.CylinderGeometry(0.116, 0.116, 0.085, 28),
      this.copperElectrodeMat
    );
    slipBand.rotation.z = Math.PI * 0.5;
    slipBand.position.x = 0.24;
    rotaryPeel.add(slipBand);
    const buildForgedTongJaw = (zSign) => {
      const jg = new THREE2.Group();
      const s = new THREE2.Shape();
      s.moveTo(0, -zSign * 0.025);
      s.bezierCurveTo(0.12, zSign * 0.09, 0.26, zSign * 0.09, 0.36, zSign * 0.015);
      s.lineTo(0.35, -zSign * 0.032);
      s.bezierCurveTo(0.24, zSign * 0.035, 0.12, zSign * 0.035, 0.02, -zSign * 0.045);
      s.closePath();
      const jGeo = new THREE2.ExtrudeGeometry(s, {
        depth: 0.068,
        bevelEnabled: true,
        bevelThickness: 9e-3,
        bevelSize: 8e-3,
        bevelSegments: 3
      });
      jGeo.rotateX(Math.PI * 0.5);
      jGeo.translate(0, 0.034, 0);
      jg.add(new THREE2.Mesh(jGeo, this.stealthGraphiteMat));
      return jg;
    };
    const leftTong = buildForgedTongJaw(1);
    leftTong.position.set(0.7, 0, 0.068);
    rotaryPeel.add(leftTong);
    const rightTong = buildForgedTongJaw(-1);
    rightTong.position.set(0.7, 0, -0.068);
    rotaryPeel.add(rightTong);
    const billetGeo = new THREE2.CylinderGeometry(0.082, 0.082, 0.44, 8);
    billetGeo.rotateZ(Math.PI * 0.5);
    const glowingBillet = new THREE2.Mesh(billetGeo, this.moltenBilletEmitMat);
    glowingBillet.position.set(0.98, 0, 0);
    rotaryPeel.add(glowingBillet);
    return (deploy, t) => {
      turret.rotation.y = Math.sin(t * 0.38) * 0.24;
      const liftAngle = THREE2.MathUtils.lerp(-0.18, 0.26, deploy);
      lowerBoomGroup.rotation.z = liftAngle;
      upperBoomGroup.rotation.z = liftAngle;
      const dx = Math.cos(liftAngle) * boomLen;
      const dy = Math.sin(liftAngle) * boomLen;
      peelCarriage.position.set(pLowerBase.x + dx, pLowerBase.y + dy, 0);
      for (const lc of liftCyls) {
        const pRear = new THREE2.Vector3(-0.14, 0.09, lc.zOff);
        const pFront = new THREE2.Vector3(
          pLowerBase.x + Math.cos(liftAngle) * 0.42,
          pLowerBase.y + Math.sin(liftAngle) * 0.42,
          lc.zOff * 0.52
        );
        this.updateContouredCylinder(lc.cyl, pRear, pFront);
      }
      rotaryPeel.rotation.x = t * 0.65;
      const squeeze = 0.04 + Math.sin(t * 1.8) * 0.015;
      leftTong.rotation.y = squeeze;
      rightTong.rotation.y = -squeeze;
    };
  }
  dispose() {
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
  makeHazardStripeTexture() {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 64;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#eab308";
    ctx.fillRect(0, 0, 256, 64);
    ctx.fillStyle = "#14171c";
    for (let x = -64; x < 320; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 24, 0);
      ctx.lineTo(x + 56, 64);
      ctx.lineTo(x + 32, 64);
      ctx.closePath();
      ctx.fill();
    }
    const tex = new THREE2.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE2.RepeatWrapping;
    tex.repeat.set(3, 1);
    tex.colorSpace = THREE2.SRGBColorSpace;
    return tex;
  }
  makeCorrugatedHoseTexture() {
    const c = document.createElement("canvas");
    c.width = 128;
    c.height = 64;
    const ctx = c.getContext("2d");
    for (let x = 0; x < 128; x += 8) {
      ctx.fillStyle = x % 16 === 0 ? "#111317" : "#2f343e";
      ctx.fillRect(x, 0, 8, 64);
    }
    const tex = new THREE2.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE2.RepeatWrapping;
    tex.repeat.set(8, 1);
    tex.colorSpace = THREE2.SRGBColorSpace;
    return tex;
  }
  makeCopperSpoolTexture() {
    const c = document.createElement("canvas");
    c.width = 128;
    c.height = 64;
    const ctx = c.getContext("2d");
    for (let x = 0; x < 128; x += 4) {
      ctx.fillStyle = x % 8 === 0 ? "#b85b2c" : "#e68c58";
      ctx.fillRect(x, 0, 4, 64);
    }
    const tex = new THREE2.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE2.RepeatWrapping;
    tex.repeat.set(4, 1);
    tex.colorSpace = THREE2.SRGBColorSpace;
    return tex;
  }
};

// src/world/industrialFactorySystems.ts
import * as THREE3 from "three";
var FACTORY_SYSTEM_CATALOG = [
  {
    id: "OSHA_MEZZANINE_STAIR_FLIGHT",
    index: 1,
    code: "STR-MEZ",
    name: "Procedural OSHA Mezzanine Steel Staircase & Grated Catwalk",
    category: "Mitered C10 Stringers, Serrated Bar-Grating Treads & Return-Loop Rails",
    summary: 'Parametric 10-riser C10x15.3 channel-stringer stair flight with grouted anchor shoes, serrated open steel bar-grating treads, yellow abrasive bullnoses, continuous 1.5" smooth-bent handrails with 180\xB0 safety returns, 4" kickplates, and W8 H-beam platform.',
    defaultCamDist: 4.45,
    defaultCamPitch: 0.22,
    defaultCamYaw: -0.64,
    targetOffsetY: 0.12,
    floorY: -1.35
  },
  {
    id: "SWITCHBACK_STAIR_TOWER",
    index: 2,
    code: "STR-TWR",
    name: "Multi-Tier 180\xB0 Switchback Industrial Access Stair Tower",
    category: "Braced 4-Column W8 Frame, Mid Turn-Landing & Twin OSHA Flights",
    summary: "Self-supporting 4-column W-beam industrial stair tower with turnbuckle X-bracing, bolted shear gussets, lower stair flight, intermediate grated 180\xB0 switchback landing with perimeter toe-boards, upper flight, and top catwalk deck.",
    defaultCamDist: 4.95,
    defaultCamPitch: 0.18,
    defaultCamYaw: 0.68,
    targetOffsetY: 0.25,
    floorY: -1.65
  },
  {
    id: "PIPE_CROSSOVER_STAIR_BRIDGE",
    index: 3,
    code: "STR-XVR",
    name: "Equipment & Pipe-Rack Crossover Stair Bridge",
    category: "Symmetric Twin-Flight OSHA Bridge Spanning Live 3-Line ASME Pipe Header",
    summary: "Dual-flight industrial crossover bridge with grated central walkway, kickplates, and closed-loop tubular guardrails spanning cleanly over a live 3-line ASME flanged pipe sleeper rack with U-bolt clamps and rising-stem OS&Y gate valves.",
    defaultCamDist: 4.55,
    defaultCamPitch: 0.24,
    defaultCamYaw: -0.56,
    targetOffsetY: -0.08,
    floorY: -1.25
  },
  {
    id: "MULTI_TIER_ASME_PIPE_RACK",
    index: 4,
    code: "PIP-RCK",
    name: "2-Tier Structural W-Beam ASME Pipe Rack & Thermal Expansion Loop",
    category: "1.5D Long-Radius Elbows, Weld-Neck Flanges, Pipe Shoes & Control Bypass",
    summary: "Twin W-beam portal bents carrying 5 color-coded ANSI A13.1 pipelines: stainless-banded insulated steam line on sliding T-shoes, U-bolt clamped water/air/fire lines, U-bend thermal expansion loop, and drop-down OS&Y + pneumatic control valve bypass.",
    defaultCamDist: 4.65,
    defaultCamPitch: 0.18,
    defaultCamYaw: 0.58,
    targetOffsetY: 0.08,
    floorY: -1.45
  },
  {
    id: "HIGH_PRESSURE_MANIFOLD_SKID",
    index: 5,
    code: "PIP-MFD",
    name: "ASME Pressure Vessel, 4-Branch Header & Valve Skid",
    category: "Ellipsoidal-Head Receiver, OS&Y Gate Valves, Diaphragm Actuators & Syphon Gauges",
    summary: "Grouted steel process skid with a vertical ASME pressure vessel & sight-glass level gauge, 4-branch raised-face flanged distribution header, spoked-handwheel OS&Y gate valves, pneumatic diaphragm control valves, Y-strainer, and coiled-syphon pressure gauges.",
    defaultCamDist: 3.85,
    defaultCamPitch: 0.22,
    defaultCamYaw: -0.52,
    targetOffsetY: -0.05,
    floorY: -1.28
  },
  {
    id: "PROCEDURAL_FACTORY_BAY_MODULE",
    index: 6,
    code: "FAC-BAY",
    name: "Integrated Procedural Factory Bay (Mezzanine Stairs + Overhead Piping)",
    category: "Turnkey Procedural Factory Generator Slice: Walkways + Multi-Level Piping",
    summary: "Demonstrates the combined procedural Factory Generator: structural W-beam columns, mezzanine grated catwalk & OSHA access staircase integrated seamlessly with an overhead 2-tier pipe rack, spring-hung branch drops, and floor manifold skid.",
    defaultCamDist: 5.35,
    defaultCamPitch: 0.2,
    defaultCamYaw: -0.62,
    targetOffsetY: 0.18,
    floorY: -1.55
  }
];
var IndustrialFactorySystemsLibrary = class {
  disposed = false;
  emitMicroBolts = true;
  // Shared Industrial Steel, Grating, Safety & ASME Piping PBR Materials
  galvanizedSteelMat;
  structuralGunmetalMat;
  darkIronMat;
  safetyYellowRailMat;
  abrasiveNosingMat;
  barGratingMat;
  concretePlinthMat;
  chromeStemMat;
  brassInstrumentMat;
  crimsonHandwheelMat;
  actuatorGreenMat;
  gasketGraphiteMat;
  sightGlassMat;
  gaugeDialMat;
  // ANSI/ASME A13.1 Fluid Pipe Materials
  fluidMats;
  fluidLabelMats;
  // Procedural Canvas Textures
  gratingMap;
  gratingAlphaMap;
  nosingDiamondMap;
  steamLaggingMap;
  gaugeDialMap;
  flowTextures = [];
  // Shared Fastener Geometry
  hexBoltGeo = new THREE3.CylinderGeometry(1, 1, 1, 6);
  constructor() {
    const grat = this.makeOpenBarGratingTextures();
    this.gratingMap = grat.colorMap;
    this.gratingAlphaMap = grat.alphaMap;
    this.nosingDiamondMap = this.makeSafetyNosingTexture();
    this.steamLaggingMap = this.makeInsulatedLaggingTexture();
    this.gaugeDialMap = this.makePressureGaugeDialTexture();
    this.galvanizedSteelMat = new THREE3.MeshStandardMaterial({
      color: 12240079,
      roughness: 0.34,
      metalness: 0.82
    });
    this.structuralGunmetalMat = new THREE3.MeshStandardMaterial({
      color: 3423303,
      roughness: 0.46,
      metalness: 0.72
    });
    this.darkIronMat = new THREE3.MeshStandardMaterial({
      color: 1909032,
      roughness: 0.52,
      metalness: 0.68
    });
    this.safetyYellowRailMat = new THREE3.MeshStandardMaterial({
      color: 15774744,
      roughness: 0.32,
      metalness: 0.24
    });
    this.abrasiveNosingMat = new THREE3.MeshStandardMaterial({
      map: this.nosingDiamondMap,
      roughness: 0.58,
      metalness: 0.22
    });
    this.barGratingMat = new THREE3.MeshStandardMaterial({
      map: this.gratingMap,
      alphaMap: this.gratingAlphaMap,
      alphaTest: 0.42,
      side: THREE3.DoubleSide,
      roughness: 0.38,
      metalness: 0.82
    });
    this.concretePlinthMat = new THREE3.MeshStandardMaterial({
      color: 7041144,
      roughness: 0.86,
      metalness: 0.05
    });
    this.chromeStemMat = new THREE3.MeshStandardMaterial({
      color: 15660024,
      roughness: 0.1,
      metalness: 0.96
    });
    this.brassInstrumentMat = new THREE3.MeshStandardMaterial({
      color: 14067272,
      roughness: 0.26,
      metalness: 0.88
    });
    this.crimsonHandwheelMat = new THREE3.MeshStandardMaterial({
      color: 12854818,
      roughness: 0.34,
      metalness: 0.35
    });
    this.actuatorGreenMat = new THREE3.MeshStandardMaterial({
      color: 2062932,
      roughness: 0.32,
      metalness: 0.42
    });
    this.gasketGraphiteMat = new THREE3.MeshStandardMaterial({
      color: 1118999,
      roughness: 0.75,
      metalness: 0.2
    });
    this.sightGlassMat = new THREE3.MeshStandardMaterial({
      color: 9300223,
      roughness: 0.08,
      metalness: 0.1,
      transparent: true,
      opacity: 0.65
    });
    this.gaugeDialMat = new THREE3.MeshStandardMaterial({
      map: this.gaugeDialMap,
      roughness: 0.25,
      metalness: 0.1
    });
    this.fluidMats = {
      HIGH_PRESSURE_STEAM: new THREE3.MeshStandardMaterial({
        color: 14213096,
        map: this.steamLaggingMap,
        roughness: 0.28,
        metalness: 0.86
      }),
      PROCESS_WATER: new THREE3.MeshStandardMaterial({
        color: 1931334,
        roughness: 0.34,
        metalness: 0.38
      }),
      COMPRESSED_AIR: new THREE3.MeshStandardMaterial({
        color: 1925816,
        roughness: 0.34,
        metalness: 0.38
      }),
      HYDRAULIC_OIL: new THREE3.MeshStandardMaterial({
        color: 14256662,
        roughness: 0.34,
        metalness: 0.36
      }),
      FIRE_SUPPRESSION: new THREE3.MeshStandardMaterial({
        color: 12067358,
        roughness: 0.34,
        metalness: 0.36
      }),
      CRYO_COOLANT: new THREE3.MeshStandardMaterial({
        color: 1740702,
        roughness: 0.3,
        metalness: 0.45
      })
    };
    this.fluidLabelMats = {
      HIGH_PRESSURE_STEAM: this.makePipeMarkerMat("HP STEAM 450 PSI >>>", "#d97706", "#ffffff"),
      PROCESS_WATER: this.makePipeMarkerMat("COOLING WATER >>>", "#15803d", "#ffffff"),
      COMPRESSED_AIR: this.makePipeMarkerMat("PLANT AIR 125 PSI >>>", "#1d4ed8", "#ffffff"),
      HYDRAULIC_OIL: this.makePipeMarkerMat("HYDRAULIC SUPPLY >>>", "#eab308", "#111317"),
      FIRE_SUPPRESSION: this.makePipeMarkerMat("FIRE MAIN >>>", "#b91c1c", "#ffffff"),
      CRYO_COOLANT: this.makePipeMarkerMat("GLYCOL CHILLED >>>", "#0f766e", "#ffffff")
    };
  }
  getSpec(id) {
    return FACTORY_SYSTEM_CATALOG.find((s) => s.id === id) || FACTORY_SYSTEM_CATALOG[0];
  }
  createSystem(id, includeMicroBolts = true) {
    this.emitMicroBolts = includeMicroBolts;
    const spec = this.getSpec(id);
    const root = new THREE3.Group();
    root.name = `FactorySystem_${id}`;
    const animatedValves = [];
    switch (id) {
      case "OSHA_MEZZANINE_STAIR_FLIGHT":
        this.buildOshaMezzanineStairPreset(root, spec.floorY);
        break;
      case "SWITCHBACK_STAIR_TOWER":
        this.buildSwitchbackStairTowerPreset(root, spec.floorY);
        break;
      case "PIPE_CROSSOVER_STAIR_BRIDGE":
        this.buildPipeCrossoverStairBridgePreset(root, spec.floorY, animatedValves);
        break;
      case "MULTI_TIER_ASME_PIPE_RACK":
        this.buildMultiTierAsmePipeRackPreset(root, spec.floorY, animatedValves);
        break;
      case "HIGH_PRESSURE_MANIFOLD_SKID":
        this.buildHighPressureManifoldSkidPreset(root, spec.floorY, animatedValves);
        break;
      case "PROCEDURAL_FACTORY_BAY_MODULE":
        this.buildProceduralFactoryBayModulePreset(root, spec.floorY, animatedValves);
        break;
    }
    const updateKinematics = (deploy, timeSec) => {
      const valveOpen = THREE3.MathUtils.clamp(deploy, 0, 1);
      for (let i = 0; i < animatedValves.length; i++) {
        const v = animatedValves[i];
        if (v.handwheel) {
          v.handwheel.rotation.y = valveOpen * Math.PI * 4 + Math.sin(timeSec * 0.4 + i) * 0.08;
        }
        if (v.risingStem) {
          v.risingStem.position.y = v.stemBaseY + valveOpen * v.stemStroke;
        }
        if (v.gaugeNeedle) {
          v.gaugeNeedle.rotation.z = THREE3.MathUtils.lerp(0.85, -1.35, valveOpen) + Math.sin(timeSec * 3.2 + i * 1.7) * 0.06;
        }
      }
    };
    updateKinematics(0.5, 0);
    root.traverse((obj) => {
      if (obj instanceof THREE3.Mesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
    return { id, spec, root, updateKinematics };
  }
  // ===========================================================================
  // LOW-LEVEL STRUCTURAL STEEL & FASTENER HELPERS
  // ===========================================================================
  makeHexBolt(radius = 8e-3, height = 0.012) {
    const b = new THREE3.Mesh(this.hexBoltGeo, this.chromeStemMat);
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
  createWideFlangeBeam(length, depth = 0.16, flangeWidth = 0.14, webThick = 0.012, flangeThick = 0.016, mat) {
    const hw = flangeWidth * 0.5;
    const hd = depth * 0.5;
    const hwt = webThick * 0.5;
    const s = new THREE3.Shape();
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
    const geo = new THREE3.ExtrudeGeometry(s, { depth: length, bevelEnabled: false });
    geo.rotateX(-Math.PI * 0.5);
    return new THREE3.Mesh(geo, mat || this.structuralGunmetalMat);
  }
  /**
   * Structural W-Column with Grouted Concrete Plinth, 4-Bolt Baseplate & Corner Stiffener Gussets!
   * Bottom sits 100% flush at y = 0; top at y = height.
   */
  createAnchoredColumn(height, beamSize = 0.15, withConcretePlinth = true) {
    const g = new THREE3.Group();
    const plinthH = withConcretePlinth ? 0.09 : 0;
    if (withConcretePlinth) {
      const plinth = new THREE3.Mesh(
        new THREE3.BoxGeometry(beamSize * 2.1, plinthH, beamSize * 2.1),
        this.concretePlinthMat
      );
      plinth.position.y = plinthH * 0.5;
      g.add(plinth);
    }
    const basePlate = new THREE3.Mesh(
      new THREE3.BoxGeometry(beamSize * 1.75, 0.018, beamSize * 1.75),
      this.darkIronMat
    );
    basePlate.position.y = plinthH + 9e-3;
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
      const gus = new THREE3.Mesh(
        new THREE3.BoxGeometry(0.01, 0.09, beamSize * 0.35),
        this.structuralGunmetalMat
      );
      gus.position.set(0, plinthH + 0.06, dir * beamSize * 0.56);
      g.add(gus);
    }
    return g;
  }
  /** Spans a steel diagonal cross-bracing rod + central forged turnbuckle between pA and pB */
  createTurnbuckleBrace(pA, pB) {
    const g = new THREE3.Group();
    const diff = pB.clone().sub(pA);
    const len = Math.max(0.05, diff.length());
    const mid = pA.clone().addScaledVector(diff, 0.5);
    const quat = new THREE3.Quaternion().setFromUnitVectors(
      new THREE3.Vector3(0, 1, 0),
      diff.clone().normalize()
    );
    const rod = new THREE3.Mesh(
      new THREE3.CylinderGeometry(85e-4, 85e-4, len, 10),
      this.galvanizedSteelMat
    );
    rod.position.copy(mid);
    rod.quaternion.copy(quat);
    g.add(rod);
    const turnbuckle = new THREE3.Mesh(
      new THREE3.CylinderGeometry(0.018, 0.018, Math.min(0.16, len * 0.2), 8),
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
  createGratingTread(width, depth) {
    const g = new THREE3.Group();
    const thick = 0.032;
    for (const zEdge of [-depth * 0.5 + 5e-3, depth * 0.5 - 5e-3]) {
      const bar = new THREE3.Mesh(
        new THREE3.BoxGeometry(width, thick, 0.01),
        this.galvanizedSteelMat
      );
      bar.position.set(0, -thick * 0.5, zEdge);
      g.add(bar);
    }
    for (const zSide of [-1, 1]) {
      const carrier = new THREE3.Mesh(
        new THREE3.BoxGeometry(depth * 0.96, 0.056, 8e-3),
        this.structuralGunmetalMat
      );
      carrier.position.set(0, -0.024, zSide * (width * 0.5 - 4e-3));
      g.remove(carrier);
    }
    g.clear();
    const gratingTop = new THREE3.Mesh(
      new THREE3.PlaneGeometry(depth - 0.038, width - 0.016),
      this.barGratingMat
    );
    gratingTop.rotation.x = -Math.PI * 0.5;
    gratingTop.position.set(0.016, -2e-3, 0);
    g.add(gratingTop);
    const numRibs = Math.max(3, Math.floor(depth / 0.055));
    for (let r = 1; r < numRibs; r++) {
      const rx = -depth * 0.5 + 0.038 + r / numRibs * (depth - 0.048);
      const bearingBar = new THREE3.Mesh(
        new THREE3.BoxGeometry(5e-3, 0.028, width - 0.016),
        this.galvanizedSteelMat
      );
      bearingBar.position.set(rx, -0.015, 0);
      g.add(bearingBar);
    }
    const rearBar = new THREE3.Mesh(
      new THREE3.BoxGeometry(8e-3, 0.032, width),
      this.galvanizedSteelMat
    );
    rearBar.position.set(depth * 0.5 - 4e-3, -0.016, 0);
    g.add(rearBar);
    const nosingTop = new THREE3.Mesh(
      new THREE3.BoxGeometry(0.042, 8e-3, width - 8e-3),
      this.abrasiveNosingMat
    );
    nosingTop.position.set(-depth * 0.5 + 0.021, -3e-3, 0);
    g.add(nosingTop);
    const nosingLip = new THREE3.Mesh(
      new THREE3.BoxGeometry(8e-3, 0.034, width - 8e-3),
      this.abrasiveNosingMat
    );
    nosingLip.position.set(-depth * 0.5 + 4e-3, -0.017, 0);
    g.add(nosingLip);
    for (const zSign of [-1, 1]) {
      const endPlate = new THREE3.Mesh(
        new THREE3.BoxGeometry(depth * 0.86, 0.052, 8e-3),
        this.structuralGunmetalMat
      );
      endPlate.position.set(0.01, -0.026, zSign * (width * 0.5 - 4e-3));
      g.add(endPlate);
      for (const bx of [-depth * 0.25, depth * 0.26]) {
        const bolt = this.makeHexBolt(65e-4, 0.022);
        bolt.rotation.x = Math.PI * 0.5;
        bolt.position.set(bx, -0.028, zSign * (width * 0.5 + 8e-3));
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
  createGratedPlatformDeck(lengthX, widthZ, guards) {
    const g = new THREE3.Group();
    const frameH = 0.14;
    for (const zSign of [-1, 1]) {
      const zRim = new THREE3.Mesh(
        new THREE3.BoxGeometry(lengthX, frameH, 0.036),
        this.structuralGunmetalMat
      );
      zRim.position.set(0, -frameH * 0.5, zSign * (widthZ * 0.5 - 0.018));
      g.add(zRim);
    }
    for (const xSign of [-1, 1]) {
      const xRim = new THREE3.Mesh(
        new THREE3.BoxGeometry(0.036, frameH, widthZ - 0.072),
        this.structuralGunmetalMat
      );
      xRim.position.set(xSign * (lengthX * 0.5 - 0.018), -frameH * 0.5, 0);
      g.add(xRim);
    }
    const gratSurface = new THREE3.Mesh(
      new THREE3.PlaneGeometry(lengthX - 0.05, widthZ - 0.05),
      this.barGratingMat
    );
    gratSurface.rotation.x = -Math.PI * 0.5;
    gratSurface.position.y = -2e-3;
    g.add(gratSurface);
    const joistCount = Math.max(2, Math.floor(lengthX / 0.42));
    for (let j = 1; j < joistCount; j++) {
      const jx = -lengthX * 0.5 + j / joistCount * lengthX;
      const joist = new THREE3.Mesh(
        new THREE3.BoxGeometry(0.022, 0.095, widthZ - 0.072),
        this.galvanizedSteelMat
      );
      joist.position.set(jx, -0.052, 0);
      g.add(joist);
    }
    const addGuardRun = (p0, p1) => {
      const d = p1.clone().sub(p0);
      const runLen = d.length();
      if (runLen < 0.08) return;
      const dir = d.clone().normalize();
      const mid = p0.clone().addScaledVector(d, 0.5);
      const yaw = Math.atan2(-dir.z, dir.x);
      const railH = 1.06;
      const midH = 0.53;
      const pipeR = 0.019;
      const kickPlate = new THREE3.Mesh(
        new THREE3.BoxGeometry(runLen, 0.102, 0.01),
        this.safetyYellowRailMat
      );
      kickPlate.position.set(mid.x, 0.055, mid.z);
      kickPlate.rotation.y = yaw;
      g.add(kickPlate);
      const postCount = Math.max(2, Math.ceil(runLen / 0.95) + 1);
      for (let i = 0; i < postCount; i++) {
        const t = i / (postCount - 1);
        const px = THREE3.MathUtils.lerp(p0.x, p1.x, t);
        const pz = THREE3.MathUtils.lerp(p0.z, p1.z, t);
        const post = new THREE3.Mesh(
          new THREE3.CylinderGeometry(pipeR, pipeR, railH + 0.09, 12),
          this.safetyYellowRailMat
        );
        post.position.set(px, (railH - 0.09) * 0.5, pz);
        g.add(post);
        for (const fy of [midH, railH]) {
          const ball = new THREE3.Mesh(
            new THREE3.SphereGeometry(pipeR * 1.42, 12, 10),
            this.safetyYellowRailMat
          );
          ball.position.set(px, fy, pz);
          g.add(ball);
        }
        const socket = new THREE3.Mesh(
          new THREE3.BoxGeometry(0.068, 0.085, 0.068),
          this.structuralGunmetalMat
        );
        socket.position.set(px, -0.05, pz);
        g.add(socket);
      }
      const topCurve = new THREE3.LineCurve3(
        new THREE3.Vector3(p0.x, railH, p0.z),
        new THREE3.Vector3(p1.x, railH, p1.z)
      );
      const midCurve = new THREE3.LineCurve3(
        new THREE3.Vector3(p0.x, midH, p0.z),
        new THREE3.Vector3(p1.x, midH, p1.z)
      );
      g.add(
        new THREE3.Mesh(
          new THREE3.TubeGeometry(topCurve, 8, pipeR, 12, false),
          this.safetyYellowRailMat
        ),
        new THREE3.Mesh(
          new THREE3.TubeGeometry(midCurve, 8, pipeR * 0.88, 12, false),
          this.safetyYellowRailMat
        )
      );
    };
    const hx = lengthX * 0.5 - 0.02;
    const hz = widthZ * 0.5 - 0.02;
    if (guards.northZ) {
      addGuardRun(new THREE3.Vector3(-hx, 0, -hz), new THREE3.Vector3(hx, 0, -hz));
    }
    if (guards.southZ) {
      addGuardRun(new THREE3.Vector3(-hx, 0, hz), new THREE3.Vector3(hx, 0, hz));
    }
    if (guards.eastX) {
      addGuardRun(new THREE3.Vector3(hx, 0, -hz), new THREE3.Vector3(hx, 0, hz));
    }
    if (guards.westX) {
      addGuardRun(new THREE3.Vector3(-hx, 0, -hz), new THREE3.Vector3(-hx, 0, hz));
    }
    return g;
  }
  /**
   * PARAMETRIC PROCEDURAL OSHA INDUSTRIAL STEEL STAIR FLIGHT GENERATOR!
   * Computes exact uniform riser heights, mitered C10x15.3 C-channel stringers (ExtrudeGeometry),
   * bolted floor anchor shoes, serrated bar-grating treads + yellow abrasive bullnoses, and
   * continuous smooth-bent 1.5" tubular handrails with 180° OSHA closed return loops!
   */
  generateProceduralStairFlight(opts) {
    const group = new THREE3.Group();
    group.position.copy(opts.start);
    if (opts.yaw) {
      group.rotation.y = opts.yaw;
    }
    const width = opts.width ?? 0.96;
    const treadRun = opts.treadRun ?? 0.275;
    const numRisers = Math.max(2, Math.round(opts.totalRise / 0.195));
    const riserH = opts.totalRise / numRisers;
    const totalRun = (numRisers - 1) * treadRun;
    const treadDepth = treadRun + 0.032;
    const slopeAngle = Math.atan2(opts.totalRise, totalRun + treadRun);
    const vDrop = 0.135 / Math.cos(slopeAngle);
    const buildMiteredStringerSide = (zSide) => {
      const sg = new THREE3.Group();
      const xStartFoot = -0.14;
      const xTopEnd = totalRun + 0.04;
      const webShape = new THREE3.Shape();
      webShape.moveTo(xStartFoot, 0);
      webShape.lineTo(xStartFoot + 0.24, 0);
      webShape.lineTo(xTopEnd, opts.totalRise - vDrop * 1.15);
      webShape.lineTo(xTopEnd, opts.totalRise + 0.015);
      webShape.lineTo(xTopEnd - 0.14, opts.totalRise + 0.015);
      webShape.lineTo(xStartFoot, vDrop * 0.85);
      webShape.closePath();
      const webGeo = new THREE3.ExtrudeGeometry(webShape, { depth: 0.01, bevelEnabled: false });
      webGeo.translate(0, 0, zSide > 0 ? 0 : -0.01);
      sg.add(new THREE3.Mesh(webGeo, this.structuralGunmetalMat));
      const flangePairs = [
        [
          new THREE3.Vector3(xStartFoot, vDrop * 0.85, 0),
          new THREE3.Vector3(xTopEnd - 0.14, opts.totalRise + 0.015, 0)
        ],
        [
          new THREE3.Vector3(xStartFoot + 0.24, 8e-3, 0),
          new THREE3.Vector3(xTopEnd, opts.totalRise - vDrop * 1.15, 0)
        ]
      ];
      for (const [fA, fB] of flangePairs) {
        const fDiff = fB.clone().sub(fA);
        const fLen = fDiff.length();
        const fAng = Math.atan2(fDiff.y, fDiff.x);
        const flange = new THREE3.Mesh(
          new THREE3.BoxGeometry(fLen, 0.012, 0.068),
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
      const shoePlate = new THREE3.Mesh(
        new THREE3.BoxGeometry(0.28, 0.016, 0.12),
        this.darkIronMat
      );
      shoePlate.position.set(xStartFoot + 0.11, 8e-3, zSide * 0.045);
      sg.add(shoePlate);
      for (const bx of [xStartFoot + 0.04, xStartFoot + 0.19]) {
        const anchor = this.makeHexBolt(9e-3, 0.022);
        anchor.position.set(bx, 0.024, zSide * 0.058);
        sg.add(anchor);
      }
      const topClip = new THREE3.Mesh(
        new THREE3.BoxGeometry(0.065, 0.16, 0.075),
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
    for (let i = 1; i < numRisers; i++) {
      const tx = (i - 1) * treadRun + treadDepth * 0.5 - 0.032;
      const ty = i * riserH;
      const tread = this.createGratingTread(width - 4e-3, treadDepth);
      tread.position.set(tx, ty, 0);
      group.add(tread);
    }
    const buildStairHandrailSide = (zSide) => {
      const rz = zSide * (halfW + 0.048);
      const pipeR = 0.019;
      const railH = 0.965;
      const midH = 0.485;
      const numPosts = Math.max(2, Math.ceil((totalRun + 0.2) / 0.85) + 1);
      for (let p = 0; p < numPosts; p++) {
        const frac = p / (numPosts - 1);
        const px = THREE3.MathUtils.lerp(-0.04, totalRun, frac);
        const baseSlopeY = THREE3.MathUtils.lerp(riserH * 0.45, opts.totalRise, frac);
        const post = new THREE3.Mesh(
          new THREE3.CylinderGeometry(pipeR, pipeR, railH + 0.12, 12),
          this.safetyYellowRailMat
        );
        post.position.set(px, baseSlopeY + (railH - 0.12) * 0.5, rz);
        group.add(post);
        for (const fy of [midH, railH]) {
          const ball = new THREE3.Mesh(
            new THREE3.SphereGeometry(pipeR * 1.38, 12, 10),
            this.safetyYellowRailMat
          );
          ball.position.set(px, baseSlopeY + fy, rz);
          group.add(ball);
        }
        const sideBracket = new THREE3.Mesh(
          new THREE3.BoxGeometry(0.056, 0.088, 0.052),
          this.structuralGunmetalMat
        );
        sideBracket.position.set(px, baseSlopeY - 0.065, zSide * (halfW + 0.025));
        group.add(sideBracket);
      }
      const pBotTop = new THREE3.Vector3(-0.04, riserH * 0.45 + railH, rz);
      const pTopKnee = new THREE3.Vector3(totalRun, opts.totalRise + railH, rz);
      const pTopHoriz = new THREE3.Vector3(totalRun + 0.16, opts.totalRise + 1.06, rz);
      const pBotMid = new THREE3.Vector3(-0.04, riserH * 0.45 + midH, rz);
      const pTopMid = new THREE3.Vector3(totalRun + 0.14, opts.totalRise + 0.53, rz);
      const loopPath = new THREE3.CurvePath();
      loopPath.add(new THREE3.LineCurve3(pTopMid, pBotMid));
      loopPath.add(
        new THREE3.CubicBezierCurve3(
          pBotMid,
          new THREE3.Vector3(-0.24, riserH * 0.45 + midH - 0.06, rz),
          new THREE3.Vector3(-0.24, riserH * 0.45 + railH - 0.06, rz),
          pBotTop
        )
      );
      loopPath.add(new THREE3.LineCurve3(pBotTop, pTopKnee));
      loopPath.add(new THREE3.LineCurve3(pTopKnee, pTopHoriz));
      const continuousRailMesh = new THREE3.Mesh(
        new THREE3.TubeGeometry(loopPath, 56, pipeR, 12, false),
        this.safetyYellowRailMat
      );
      group.add(continuousRailMesh);
    };
    if (opts.railLeft !== false) buildStairHandrailSide(-1);
    if (opts.railRight !== false) buildStairHandrailSide(1);
    if (opts.topPlatformLength && opts.topPlatformLength > 0.2) {
      const platLen = opts.topPlatformLength;
      const platW = width + 0.12;
      const platform = this.createGratedPlatformDeck(platLen, platW, {
        northZ: opts.railLeft !== false,
        southZ: opts.railRight !== false,
        eastX: true
      });
      platform.position.set(totalRun + platLen * 0.5, opts.totalRise, 0);
      group.add(platform);
      if (opts.supportFloorY !== void 0) {
        const colH = opts.totalRise + opts.start.y - opts.supportFloorY - 0.14;
        if (colH > 0.25) {
          const xCols = [totalRun + 0.12, totalRun + platLen - 0.12];
          const zCols = [-platW * 0.5 + 0.1, platW * 0.5 - 0.1];
          for (const cx of xCols) {
            for (const cz of zCols) {
              const col = this.createAnchoredColumn(colH, 0.13, true);
              col.position.set(cx, -opts.totalRise + (opts.supportFloorY - opts.start.y) + opts.totalRise - colH - 0.14, cz);
              col.position.y = opts.supportFloorY - opts.start.y;
              group.add(col);
            }
          }
          const fy = opts.supportFloorY - opts.start.y + 0.14;
          const ty = opts.totalRise - 0.16;
          group.add(
            this.createTurnbuckleBrace(
              new THREE3.Vector3(xCols[1], fy, zCols[0]),
              new THREE3.Vector3(xCols[1], ty, zCols[1])
            ),
            this.createTurnbuckleBrace(
              new THREE3.Vector3(xCols[1], fy, zCols[1]),
              new THREE3.Vector3(xCols[1], ty, zCols[0])
            )
          );
        }
      }
    }
    return {
      group,
      topNoseLocal: new THREE3.Vector3(totalRun, opts.totalRise, 0),
      totalRun,
      numRisers
    };
  }
  // ===========================================================================
  // 2. PARAMETRIC PROCEDURAL ASME FACTORY PIPING, FLANGE & VALVE ENGINE
  // ===========================================================================
  /**
   * Builds a Bolted ASME B16.5 Raised-Face Weld-Neck Flange Pair + Graphite Gasket + Hex Studs!
   * Axis oriented along +Y at origin (rotate via quaternion to match pipe tangent).
   */
  createBoltedPipeFlangeJoint(pipeRadius, pipeMat) {
    const g = new THREE3.Group();
    const flangeR = pipeRadius * 1.72 + 0.018;
    const flangeThick = Math.max(0.016, pipeRadius * 0.34);
    const neckLen = flangeThick * 1.35;
    for (const side of [-1, 1]) {
      const hub = new THREE3.Mesh(
        new THREE3.CylinderGeometry(
          side > 0 ? pipeRadius * 1.04 : pipeRadius * 1.28,
          side > 0 ? pipeRadius * 1.28 : pipeRadius * 1.04,
          neckLen,
          20
        ),
        pipeMat
      );
      hub.position.y = side * (3e-3 + flangeThick + neckLen * 0.5);
      g.add(hub);
      const disc = new THREE3.Mesh(
        new THREE3.CylinderGeometry(flangeR, flangeR, flangeThick, 24),
        this.galvanizedSteelMat
      );
      disc.position.y = side * (3e-3 + flangeThick * 0.5);
      g.add(disc);
    }
    const gasket = new THREE3.Mesh(
      new THREE3.CylinderGeometry(pipeRadius * 1.38, pipeRadius * 1.38, 6e-3, 20),
      this.gasketGraphiteMat
    );
    g.add(gasket);
    const numBolts = pipeRadius >= 0.065 ? 12 : 8;
    const boltCircleR = (pipeRadius * 1.28 + flangeR) * 0.52;
    if (this.emitMicroBolts) {
      for (let i = 0; i < numBolts; i++) {
        const a = i / numBolts * Math.PI * 2;
        const stud = this.makeHexBolt(
          Math.max(55e-4, pipeRadius * 0.11),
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
  generateProceduralPipeRun(opts) {
    const group = new THREE3.Group();
    const pts = opts.waypoints;
    if (pts.length < 2) return group;
    const r = opts.radius;
    const mat = this.fluidMats[opts.fluid];
    const n = pts.length;
    const corners = new Array(n).fill(null);
    for (let i = 1; i < n - 1; i++) {
      const vIn = pts[i].clone().sub(pts[i - 1]);
      const vOut = pts[i + 1].clone().sub(pts[i]);
      const lenIn = vIn.length();
      const lenOut = vOut.length();
      if (lenIn < 1e-4 || lenOut < 1e-4) continue;
      const dIn = vIn.clone().normalize();
      const dOut = vOut.clone().normalize();
      const dot = THREE3.MathUtils.clamp(dIn.dot(dOut), -0.999, 0.999);
      const turnAngle = Math.acos(dot);
      if (turnAngle < 0.02) continue;
      const desiredBendR = r * 3;
      const maxTrim = Math.min(lenIn, lenOut) * 0.44;
      const rawTrim = desiredBendR * Math.tan(turnAngle * 0.5);
      const trimDist = Math.min(rawTrim, maxTrim);
      const bendR = trimDist / Math.tan(turnAngle * 0.5);
      const pTangentIn = pts[i].clone().addScaledVector(dIn, -trimDist);
      const pTangentOut = pts[i].clone().addScaledVector(dOut, trimDist);
      const inward = dOut.clone().addScaledVector(dIn, -dot).normalize();
      const center = pTangentIn.clone().addScaledVector(inward, bendR);
      const uAxis = pTangentIn.clone().sub(center).normalize();
      const vAxis = dIn.clone();
      corners[i] = {
        trimDist,
        bendR,
        angle: turnAngle,
        pTangentIn,
        pTangentOut,
        center,
        uAxis,
        vAxis
      };
    }
    const upY = new THREE3.Vector3(0, 1, 0);
    for (let seg = 0; seg < n - 1; seg++) {
      const pA = corners[seg] ? corners[seg].pTangentOut : pts[seg];
      const pB = corners[seg + 1] ? corners[seg + 1].pTangentIn : pts[seg + 1];
      const diff = pB.clone().sub(pA);
      const segLen = diff.length();
      if (segLen < 5e-3) continue;
      const unit = diff.clone().normalize();
      const mid = pA.clone().addScaledVector(diff, 0.5);
      const quat = new THREE3.Quaternion().setFromUnitVectors(upY, unit);
      const spool = new THREE3.Mesh(
        new THREE3.CylinderGeometry(r, r, segLen, 22),
        mat
      );
      spool.position.copy(mid);
      spool.quaternion.copy(quat);
      group.add(spool);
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
      if (opts.fluid === "HIGH_PRESSURE_STEAM" || opts.insulated) {
        const strapCount = Math.max(1, Math.floor(segLen / 0.45));
        for (let sIdx = 1; sIdx <= strapCount; sIdx++) {
          const st = new THREE3.Mesh(
            new THREE3.CylinderGeometry(r * 1.035, r * 1.035, 0.016, 22),
            this.chromeStemMat
          );
          st.position.copy(pA).addScaledVector(diff, sIdx / (strapCount + 1));
          st.quaternion.copy(quat);
          group.add(st);
        }
      }
      if (opts.flowLabel !== false && segLen > 0.55) {
        const bandLen = Math.min(0.32, segLen * 0.45);
        const markerSleeve = new THREE3.Mesh(
          new THREE3.CylinderGeometry(r * 1.028, r * 1.028, bandLen, 22, 1, true),
          this.fluidLabelMats[opts.fluid]
        );
        markerSleeve.position.copy(pA).addScaledVector(diff, 0.38);
        markerSleeve.quaternion.copy(quat);
        group.add(markerSleeve);
      }
    }
    for (let i = 1; i < n - 1; i++) {
      const c = corners[i];
      if (!c) continue;
      const wAxis = new THREE3.Vector3().crossVectors(c.uAxis, c.vAxis).normalize();
      const rotMat = new THREE3.Matrix4().makeBasis(c.uAxis, c.vAxis, wAxis);
      const elbowMesh = new THREE3.Mesh(
        new THREE3.TorusGeometry(c.bendR, r, 18, 22, c.angle),
        mat
      );
      elbowMesh.position.copy(c.center);
      elbowMesh.quaternion.setFromRotationMatrix(rotMat);
      group.add(elbowMesh);
      for (const seam of [
        { p: c.pTangentIn, dir: c.vAxis },
        {
          p: c.pTangentOut,
          dir: pts[i + 1].clone().sub(pts[i]).normalize()
        }
      ]) {
        const weldBead = new THREE3.Mesh(
          new THREE3.TorusGeometry(r * 1.015, Math.max(35e-4, r * 0.065), 8, 22),
          this.galvanizedSteelMat
        );
        weldBead.position.copy(seam.p);
        weldBead.quaternion.setFromUnitVectors(new THREE3.Vector3(0, 0, 1), seam.dir);
        group.add(weldBead);
      }
    }
    return group;
  }
  /**
   * Galvanized Steel U-Bolt Pipe Clamp anchoring a horizontal pipe onto a support beam top flange!
   * Pipe centerline at (0, pipeRadius + shoeClearance, 0); beam top flange at y = 0.
   */
  createUBoltPipeClamp(pipeRadius, isSlidingShoe = false) {
    const g = new THREE3.Group();
    if (isSlidingShoe) {
      const shoeH = 0.045;
      const basePlate = new THREE3.Mesh(
        new THREE3.BoxGeometry(pipeRadius * 1.8, 0.01, 0.14),
        this.structuralGunmetalMat
      );
      basePlate.position.y = 5e-3;
      g.add(basePlate);
      const web = new THREE3.Mesh(
        new THREE3.BoxGeometry(0.012, shoeH, 0.14),
        this.structuralGunmetalMat
      );
      web.position.y = shoeH * 0.5;
      g.add(web);
      const cradle = new THREE3.Mesh(
        new THREE3.CylinderGeometry(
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
    const pad = new THREE3.Mesh(
      new THREE3.BoxGeometry(pipeRadius * 2.35, 0.012, 0.048),
      this.gasketGraphiteMat
    );
    pad.position.y = 6e-3;
    g.add(pad);
    const uRadius = pipeRadius + 8e-3;
    const uArch = new THREE3.Mesh(
      new THREE3.TorusGeometry(uRadius, 55e-4, 8, 18, Math.PI),
      this.chromeStemMat
    );
    uArch.position.y = 0.012 + pipeRadius;
    g.add(uArch);
    for (const sx of [-1, 1]) {
      const leg = new THREE3.Mesh(
        new THREE3.CylinderGeometry(55e-4, 55e-4, pipeRadius + 0.042, 8),
        this.chromeStemMat
      );
      leg.position.set(sx * uRadius, (pipeRadius + 0.012) * 0.5 - 8e-3, 0);
      g.add(leg);
      const nut = this.makeHexBolt(95e-4, 0.012);
      nut.position.set(sx * uRadius, 0.016, 0);
      g.add(nut);
    }
    return g;
  }
  /**
   * Calibrated Variable-Spring Overhead Pipe Hanger (hangs from ceiling steel at topY down to pipeY!)
   */
  createVariableSpringPipeHanger(pipeCenter, pipeRadius, ceilingY) {
    const g = new THREE3.Group();
    g.position.copy(pipeCenter);
    const totalDrop = Math.max(0.22, ceilingY - pipeCenter.y);
    const band = new THREE3.Mesh(
      new THREE3.TorusGeometry(pipeRadius + 8e-3, 9e-3, 8, 22),
      this.galvanizedSteelMat
    );
    g.add(band);
    const canY = Math.min(totalDrop * 0.52, pipeRadius + 0.22);
    const canister = new THREE3.Mesh(
      new THREE3.CylinderGeometry(0.036, 0.036, 0.14, 16),
      this.safetyYellowRailMat
    );
    canister.position.y = canY;
    g.add(canister);
    const lowerRod = new THREE3.Mesh(
      new THREE3.CylinderGeometry(7e-3, 7e-3, Math.max(0.04, canY - pipeRadius), 10),
      this.chromeStemMat
    );
    lowerRod.position.y = (pipeRadius + canY) * 0.5;
    g.add(lowerRod);
    const upperRodLen = Math.max(0.05, totalDrop - canY - 0.07);
    const upperRod = new THREE3.Mesh(
      new THREE3.CylinderGeometry(7e-3, 7e-3, upperRodLen, 10),
      this.chromeStemMat
    );
    upperRod.position.y = canY + 0.07 + upperRodLen * 0.5;
    g.add(upperRod);
    const topBeamClamp = new THREE3.Mesh(
      new THREE3.BoxGeometry(0.085, 0.028, 0.085),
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
  createOSYGateValve(pipeRadius, animList) {
    const g = new THREE3.Group();
    const bodyLen = pipeRadius * 4.4 + 0.08;
    for (const sx of [-1, 1]) {
      const fl = this.createBoltedPipeFlangeJoint(pipeRadius, this.darkIronMat);
      fl.rotation.z = Math.PI * 0.5;
      fl.position.x = sx * (bodyLen * 0.5);
      g.add(fl);
    }
    const chest = new THREE3.Mesh(
      new THREE3.CylinderGeometry(pipeRadius * 1.18, pipeRadius * 1.18, bodyLen, 20),
      this.darkIronMat
    );
    chest.rotation.z = Math.PI * 0.5;
    g.add(chest);
    const bonnetNeck = new THREE3.Mesh(
      new THREE3.CylinderGeometry(pipeRadius * 1.25, pipeRadius * 1.42, pipeRadius * 2.2, 18),
      this.darkIronMat
    );
    bonnetNeck.position.y = pipeRadius * 1.1;
    g.add(bonnetNeck);
    const bonnetFlange = new THREE3.Mesh(
      new THREE3.CylinderGeometry(pipeRadius * 1.65, pipeRadius * 1.65, 0.024, 18),
      this.structuralGunmetalMat
    );
    bonnetFlange.position.y = pipeRadius * 2.2;
    g.add(bonnetFlange);
    const yokeH = pipeRadius * 2.8 + 0.09;
    for (const sz of [-1, 1]) {
      const arm = new THREE3.Mesh(
        new THREE3.CylinderGeometry(0.011, 0.015, yokeH, 10),
        this.structuralGunmetalMat
      );
      arm.position.set(0, pipeRadius * 2.2 + yokeH * 0.5, sz * pipeRadius * 0.95);
      arm.rotation.x = -sz * 0.14;
      g.add(arm);
    }
    const handwheelY = pipeRadius * 2.2 + yokeH;
    const yokeBoss = new THREE3.Mesh(
      new THREE3.CylinderGeometry(pipeRadius * 0.65, pipeRadius * 0.75, 0.048, 16),
      this.brassInstrumentMat
    );
    yokeBoss.position.y = handwheelY;
    g.add(yokeBoss);
    const wheelGroup = new THREE3.Group();
    wheelGroup.position.y = handwheelY + 0.028;
    const wheelR = Math.max(0.095, pipeRadius * 2.35);
    const rim = new THREE3.Mesh(
      new THREE3.TorusGeometry(wheelR, 0.011, 10, 26),
      this.crimsonHandwheelMat
    );
    rim.rotation.x = Math.PI * 0.5;
    wheelGroup.add(rim);
    for (let s = 0; s < 5; s++) {
      const sa = s / 5 * Math.PI * 2;
      const spoke = new THREE3.Mesh(
        new THREE3.CylinderGeometry(7e-3, 8e-3, wheelR, 8),
        this.crimsonHandwheelMat
      );
      spoke.rotation.z = Math.PI * 0.5;
      spoke.rotation.y = sa;
      spoke.position.set(Math.cos(sa) * wheelR * 0.5, 0, -Math.sin(sa) * wheelR * 0.5);
      wheelGroup.add(spoke);
    }
    g.add(wheelGroup);
    const stemBaseY = handwheelY - 0.02;
    const risingStem = new THREE3.Mesh(
      new THREE3.CylinderGeometry(0.011, 0.011, yokeH + 0.09, 12),
      this.brassInstrumentMat
    );
    risingStem.position.y = stemBaseY;
    g.add(risingStem);
    if (animList) {
      animList.push({
        handwheel: wheelGroup,
        risingStem,
        stemBaseY,
        stemStroke: 0.055
      });
    }
    return g;
  }
  /**
   * PNEUMATIC DIAPHRAGM GLOBE CONTROL VALVE + DIGITAL POSITIONER + INSTRUMENT TUBING!
   * Pipe axis along X at origin.
   */
  createPneumaticControlValve(pipeRadius) {
    const g = new THREE3.Group();
    const bodyLen = pipeRadius * 4.8 + 0.09;
    for (const sx of [-1, 1]) {
      const fl = this.createBoltedPipeFlangeJoint(pipeRadius, this.structuralGunmetalMat);
      fl.rotation.z = Math.PI * 0.5;
      fl.position.x = sx * (bodyLen * 0.5);
      g.add(fl);
    }
    const globe = new THREE3.Mesh(
      new THREE3.SphereGeometry(pipeRadius * 1.55, 20, 16),
      this.structuralGunmetalMat
    );
    g.add(globe);
    const pipeNeck = new THREE3.Mesh(
      new THREE3.CylinderGeometry(pipeRadius * 1.12, pipeRadius * 1.12, bodyLen, 18),
      this.structuralGunmetalMat
    );
    pipeNeck.rotation.z = Math.PI * 0.5;
    g.add(pipeNeck);
    const yokeH = pipeRadius * 2.6 + 0.11;
    for (const sz of [-1, 1]) {
      const leg = new THREE3.Mesh(
        new THREE3.BoxGeometry(0.024, yokeH, 0.016),
        this.galvanizedSteelMat
      );
      leg.position.set(0, pipeRadius * 1.3 + yokeH * 0.5, sz * 0.048);
      g.add(leg);
    }
    const stem = new THREE3.Mesh(
      new THREE3.CylinderGeometry(9e-3, 9e-3, yokeH, 12),
      this.chromeStemMat
    );
    stem.position.y = pipeRadius * 1.3 + yokeH * 0.5;
    g.add(stem);
    const domeR = Math.max(0.115, pipeRadius * 2.5);
    const domeY = pipeRadius * 1.3 + yokeH;
    const diaPts = [
      new THREE3.Vector2(0, 0),
      new THREE3.Vector2(domeR * 0.45, 5e-3),
      new THREE3.Vector2(domeR * 0.92, 0.032),
      new THREE3.Vector2(domeR * 1.08, 0.048),
      // Bolted diaphragm flange rim!
      new THREE3.Vector2(domeR * 1.08, 0.064),
      new THREE3.Vector2(domeR * 0.92, 0.08),
      new THREE3.Vector2(domeR * 0.52, 0.115),
      new THREE3.Vector2(0, 0.12)
    ];
    const diaphragmMesh = new THREE3.Mesh(
      new THREE3.LatheGeometry(diaPts, 24),
      this.actuatorGreenMat
    );
    diaphragmMesh.position.y = domeY;
    g.add(diaphragmMesh);
    const posBox = new THREE3.Mesh(
      new THREE3.BoxGeometry(0.072, 0.088, 0.056),
      this.safetyYellowRailMat
    );
    posBox.position.set(0.04, pipeRadius * 1.3 + yokeH * 0.52, 0.078);
    g.add(posBox);
    const tubeCurve = new THREE3.CatmullRomCurve3([
      new THREE3.Vector3(0.04, pipeRadius * 1.3 + yokeH * 0.65, 0.082),
      new THREE3.Vector3(0.06, domeY + 0.04, 0.11),
      new THREE3.Vector3(0, domeY + 0.122, 0)
    ]);
    const ssTube = new THREE3.Mesh(
      new THREE3.TubeGeometry(tubeCurve, 14, 4e-3, 8, false),
      this.chromeStemMat
    );
    g.add(ssTube);
    return g;
  }
  /**
   * Bourdon-Tube Industrial Dial Pressure Gauge + 360° Coiled Brass Syphon Pigtail!
   */
  createPressureGaugeAssembly(animList) {
    const g = new THREE3.Group();
    const boss = new THREE3.Mesh(
      new THREE3.CylinderGeometry(0.014, 0.014, 0.036, 6),
      this.brassInstrumentMat
    );
    boss.position.y = 0.018;
    g.add(boss);
    const syphonLoop = new THREE3.Mesh(
      new THREE3.TorusGeometry(0.028, 55e-4, 8, 20),
      this.brassInstrumentMat
    );
    syphonLoop.position.set(0.028, 0.075, 0);
    g.add(syphonLoop);
    const riser = new THREE3.Mesh(
      new THREE3.CylinderGeometry(6e-3, 6e-3, 0.14, 8),
      this.brassInstrumentMat
    );
    riser.position.y = 0.075;
    g.add(riser);
    const dialY = 0.185;
    const gaugeCase = new THREE3.Mesh(
      new THREE3.CylinderGeometry(0.056, 0.056, 0.028, 24),
      this.chromeStemMat
    );
    gaugeCase.rotation.x = Math.PI * 0.5;
    gaugeCase.position.y = dialY;
    g.add(gaugeCase);
    const dialFace = new THREE3.Mesh(
      new THREE3.CircleGeometry(0.05, 24),
      this.gaugeDialMat
    );
    dialFace.position.set(0, dialY, 0.015);
    g.add(dialFace);
    const needleGroup = new THREE3.Group();
    needleGroup.position.set(0, dialY, 0.017);
    const needle = new THREE3.Mesh(
      new THREE3.BoxGeometry(4e-3, 0.038, 2e-3),
      this.crimsonHandwheelMat
    );
    needle.position.y = 0.014;
    needleGroup.add(needle);
    g.add(needleGroup);
    if (animList) {
      animList.push({
        stemBaseY: 0,
        stemStroke: 0,
        gaugeNeedle: needleGroup
      });
    }
    return g;
  }
  // ===========================================================================
  // CURATED 6-SYSTEM SHOWCASE PRESET BUILDERS (USING THE PROCEDURAL ENGINES!)
  // ===========================================================================
  /** #01 — OSHA Mezzanine Steel Staircase & Grated Catwalk Platform */
  buildOshaMezzanineStairPreset(root, floorY) {
    const stairRes = this.generateProceduralStairFlight({
      start: new THREE3.Vector3(-1.42, floorY, 0),
      totalRise: 1.92,
      width: 0.98,
      treadRun: 0.27,
      railLeft: true,
      railRight: true,
      topPlatformLength: 1.24,
      supportFloorY: floorY
    });
    root.add(stairRes.group);
  }
  /** #02 — Multi-Tier 180° Switchback Industrial Access Stair Tower */
  buildSwitchbackStairTowerPreset(root, floorY) {
    const midY = floorY + 1.48;
    const topY = floorY + 2.96;
    const flightW = 0.86;
    const zGap = 0.16;
    const zFlight1 = -(flightW * 0.5 + zGap * 0.5);
    const zFlight2 = flightW * 0.5 + zGap * 0.5;
    const f1 = this.generateProceduralStairFlight({
      start: new THREE3.Vector3(-0.95, floorY, zFlight1),
      totalRise: 1.48,
      width: flightW,
      treadRun: 0.26,
      yaw: 0,
      railLeft: true,
      railRight: true
    });
    root.add(f1.group);
    const landW = flightW * 2 + zGap + 0.12;
    const midLanding = this.createGratedPlatformDeck(1.06, landW, {
      northZ: true,
      southZ: true,
      eastX: true
    });
    midLanding.position.set(-0.95 + f1.totalRun + 0.53, midY, 0);
    root.add(midLanding);
    const f2StartX = -0.95 + f1.totalRun;
    const f2 = this.generateProceduralStairFlight({
      start: new THREE3.Vector3(f2StartX, midY, zFlight2),
      totalRise: 1.48,
      width: flightW,
      treadRun: 0.26,
      yaw: Math.PI,
      // 180° switchback!
      railLeft: true,
      railRight: true
    });
    root.add(f2.group);
    const topDeck = this.createGratedPlatformDeck(1.12, landW, {
      northZ: true,
      southZ: true,
      westX: true
    });
    topDeck.position.set(f2StartX - f2.totalRun - 0.56, topY, 0);
    root.add(topDeck);
    const colXs = [f2StartX - f2.totalRun - 0.98, -0.95 + f1.totalRun + 0.94];
    const colZs = [-landW * 0.5 + 0.1, landW * 0.5 - 0.1];
    for (const cx of colXs) {
      for (const cz of colZs) {
        const colH = (cx > 0 ? midY : topY) - floorY - 0.14;
        const col = this.createAnchoredColumn(colH, 0.14, true);
        col.position.set(cx, floorY, cz);
        root.add(col);
      }
    }
    root.add(
      this.createTurnbuckleBrace(
        new THREE3.Vector3(colXs[0], floorY + 0.16, colZs[0]),
        new THREE3.Vector3(colXs[0], topY - 0.18, colZs[1])
      ),
      this.createTurnbuckleBrace(
        new THREE3.Vector3(colXs[0], floorY + 0.16, colZs[1]),
        new THREE3.Vector3(colXs[0], topY - 0.18, colZs[0])
      )
    );
  }
  /** #03 — Symmetric Dual-Flight Equipment & Pipe-Rack Crossover Stair Bridge */
  buildPipeCrossoverStairBridgePreset(root, floorY, animList) {
    const bridgeY = floorY + 1.38;
    const bridgeLen = 1.18;
    const bridgeW = 0.94;
    const centerDeck = this.createGratedPlatformDeck(bridgeLen, bridgeW + 0.08, {
      northZ: true,
      southZ: true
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
    const runApprox = 6 * 0.265;
    const leftStair = this.generateProceduralStairFlight({
      start: new THREE3.Vector3(-bridgeLen * 0.5 - runApprox, floorY, 0),
      totalRise: 1.38,
      width: bridgeW,
      treadRun: 0.265,
      yaw: 0,
      railLeft: true,
      railRight: true
    });
    root.add(leftStair.group);
    const rightStair = this.generateProceduralStairFlight({
      start: new THREE3.Vector3(bridgeLen * 0.5 + runApprox, floorY, 0),
      totalRise: 1.38,
      width: bridgeW,
      treadRun: 0.265,
      yaw: Math.PI,
      railLeft: true,
      railRight: true
    });
    root.add(rightStair.group);
    const sleeperY = floorY + 0.26;
    for (const zSlp of [-0.92, 0.92]) {
      const concreteSleeper = new THREE3.Mesh(
        new THREE3.BoxGeometry(0.92, 0.24, 0.18),
        this.concretePlinthMat
      );
      concreteSleeper.position.set(0, floorY + 0.12, zSlp);
      root.add(concreteSleeper);
      const steelCap = new THREE3.Mesh(
        new THREE3.BoxGeometry(0.92, 0.02, 0.16),
        this.structuralGunmetalMat
      );
      steelCap.position.set(0, sleeperY - 0.01, zSlp);
      root.add(steelCap);
    }
    const crossLines = [
      { x: -0.28, r: 0.068, fluid: "HIGH_PRESSURE_STEAM" },
      { x: 0.02, r: 0.056, fluid: "PROCESS_WATER", hasValve: true },
      { x: 0.28, r: 0.046, fluid: "COMPRESSED_AIR" }
    ];
    for (const cl of crossLines) {
      const isSteam = cl.fluid === "HIGH_PRESSURE_STEAM";
      const py = sleeperY + cl.r + (isSteam ? 0.045 : 0.012);
      const pipe = this.generateProceduralPipeRun({
        waypoints: [
          new THREE3.Vector3(cl.x, py, -1.55),
          new THREE3.Vector3(cl.x, py, 1.55)
        ],
        radius: cl.r,
        fluid: cl.fluid,
        flangeAtStart: true,
        flangeAtEnd: true,
        flangeInterval: 1.4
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
  buildMultiTierAsmePipeRackPreset(root, floorY, animList) {
    const tier1Y = floorY + 1.45;
    const tier2Y = floorY + 2.25;
    const rackZHalf = 0.68;
    const bentXs = [-1.25, 1.25];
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
    for (const sz of [-1, 1]) {
      const tie = new THREE3.Mesh(
        new THREE3.BoxGeometry(2.65, 0.08, 0.08),
        this.structuralGunmetalMat
      );
      tie.position.set(0, tier1Y - 0.08, sz * rackZHalf);
      root.add(tie);
    }
    const tier1Lines = [
      { z: -0.38, r: 0.068, fluid: "PROCESS_WATER" },
      { z: 0, r: 0.052, fluid: "COMPRESSED_AIR" },
      { z: 0.36, r: 0.058, fluid: "FIRE_SUPPRESSION" }
    ];
    for (const ln of tier1Lines) {
      const py = tier1Y + ln.r + 0.012;
      root.add(
        this.generateProceduralPipeRun({
          waypoints: [
            new THREE3.Vector3(-1.95, py, ln.z),
            new THREE3.Vector3(1.95, py, ln.z)
          ],
          radius: ln.r,
          fluid: ln.fluid,
          flangeAtStart: true,
          flangeAtEnd: true,
          flangeInterval: 1.5
        })
      );
      for (const bx of bentXs) {
        const uClamp = this.createUBoltPipeClamp(ln.r, false);
        uClamp.position.set(bx, tier1Y, ln.z);
        root.add(uClamp);
      }
    }
    const steamR = 0.072;
    const steamY = tier2Y + steamR + 0.045;
    root.add(
      this.generateProceduralPipeRun({
        waypoints: [
          new THREE3.Vector3(-1.95, steamY, -0.22),
          new THREE3.Vector3(-0.48, steamY, -0.22),
          new THREE3.Vector3(-0.48, steamY, 0.44),
          new THREE3.Vector3(0.48, steamY, 0.44),
          new THREE3.Vector3(0.48, steamY, -0.22),
          new THREE3.Vector3(1.95, steamY, -0.22)
        ],
        radius: steamR,
        fluid: "HIGH_PRESSURE_STEAM",
        flangeAtStart: true,
        flangeAtEnd: true,
        insulated: true
      })
    );
    for (const bx of bentXs) {
      const shoe = this.createUBoltPipeClamp(steamR, true);
      shoe.position.set(bx, tier2Y, -0.22);
      root.add(shoe);
    }
    const cryoR = 0.048;
    const cryoY = tier2Y + cryoR + 0.012;
    root.add(
      this.generateProceduralPipeRun({
        waypoints: [
          new THREE3.Vector3(-1.95, cryoY, -0.48),
          new THREE3.Vector3(1.95, cryoY, -0.48)
        ],
        radius: cryoR,
        fluid: "CRYO_COOLANT",
        flangeAtStart: true,
        flangeAtEnd: true
      })
    );
    for (const bx of bentXs) {
      const uClamp = this.createUBoltPipeClamp(cryoR, false);
      uClamp.position.set(bx, tier2Y, -0.48);
      root.add(uClamp);
    }
    const dropZ = 0.78;
    const stationY = floorY + 0.56;
    const dropR = 0.046;
    root.add(
      this.generateProceduralPipeRun({
        waypoints: [
          new THREE3.Vector3(-0.62, tier1Y + 0.07, 0.36),
          new THREE3.Vector3(-0.62, tier1Y + 0.07, dropZ),
          new THREE3.Vector3(-0.62, stationY, dropZ),
          new THREE3.Vector3(0.62, stationY, dropZ),
          new THREE3.Vector3(0.62, tier1Y + 0.07, dropZ),
          new THREE3.Vector3(0.62, tier1Y + 0.07, 0.36)
        ],
        radius: dropR,
        fluid: "HYDRAULIC_OIL",
        flangeAtStart: true,
        flangeAtEnd: true
      })
    );
    for (const sx of [-0.46, 0.46]) {
      const standPost = new THREE3.Mesh(
        new THREE3.CylinderGeometry(0.022, 0.026, stationY - floorY - dropR, 12),
        this.structuralGunmetalMat
      );
      standPost.position.set(sx, floorY + (stationY - floorY - dropR) * 0.5, dropZ);
      root.add(standPost);
      const foot = new THREE3.Mesh(
        new THREE3.BoxGeometry(0.14, 0.016, 0.14),
        this.darkIronMat
      );
      foot.position.set(sx, floorY + 8e-3, dropZ);
      root.add(foot);
      const saddle = this.createUBoltPipeClamp(dropR, false);
      saddle.position.set(sx, stationY - dropR - 0.012, dropZ);
      root.add(saddle);
    }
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
  buildHighPressureManifoldSkidPreset(root, floorY, animList) {
    const skidH = 0.14;
    const deckY = floorY + skidH;
    const skidDeck = this.createGratedPlatformDeck(2.55, 1.38, {});
    skidDeck.position.set(0, deckY, 0);
    root.add(skidDeck);
    const vesselX = -0.78;
    const vesselR = 0.34;
    const cylH = 1.28;
    const skirtH = 0.34;
    const vesselSkirt = new THREE3.Mesh(
      new THREE3.CylinderGeometry(vesselR * 0.92, vesselR * 1.04, skirtH, 28),
      this.structuralGunmetalMat
    );
    vesselSkirt.position.set(vesselX, deckY + skirtH * 0.5, 0);
    root.add(vesselSkirt);
    const shellY = deckY + skirtH + cylH * 0.5;
    const vesselShell = new THREE3.Mesh(
      new THREE3.CylinderGeometry(vesselR, vesselR, cylH, 32),
      this.galvanizedSteelMat
    );
    vesselShell.position.set(vesselX, shellY, 0);
    root.add(vesselShell);
    for (const sgn of [-1, 1]) {
      const head = new THREE3.Mesh(
        new THREE3.SphereGeometry(vesselR, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.5),
        this.galvanizedSteelMat
      );
      head.scale.set(1, 0.5, 1);
      if (sgn < 0) head.rotation.x = Math.PI;
      head.position.set(vesselX, shellY + sgn * (cylH * 0.5), 0);
      root.add(head);
    }
    const manway = this.createBoltedPipeFlangeJoint(0.12, this.structuralGunmetalMat);
    manway.rotation.x = Math.PI * 0.5;
    manway.position.set(vesselX, deckY + skirtH + 0.38, vesselR + 0.04);
    root.add(manway);
    const blindCover = new THREE3.Mesh(
      new THREE3.CylinderGeometry(0.22, 0.22, 0.025, 24),
      this.safetyYellowRailMat
    );
    blindCover.rotation.x = Math.PI * 0.5;
    blindCover.position.set(vesselX, deckY + skirtH + 0.38, vesselR + 0.09);
    root.add(blindCover);
    for (const ny of [shellY - 0.32, shellY + 0.32]) {
      const nozzle = new THREE3.Mesh(
        new THREE3.CylinderGeometry(0.016, 0.016, 0.12, 12),
        this.structuralGunmetalMat
      );
      nozzle.rotation.x = Math.PI * 0.5;
      nozzle.position.set(vesselX - 0.22, ny, vesselR + 0.03);
      root.add(nozzle);
    }
    const sightTube = new THREE3.Mesh(
      new THREE3.CylinderGeometry(0.018, 0.018, 0.68, 16),
      this.sightGlassMat
    );
    sightTube.position.set(vesselX - 0.22, shellY, vesselR + 0.09);
    root.add(sightTube);
    const topGauge = this.createPressureGaugeAssembly(animList);
    topGauge.position.set(vesselX, shellY + cylH * 0.5 + vesselR * 0.5, 0);
    root.add(topGauge);
    const headerY = deckY + 0.62;
    const headerR = 0.088;
    root.add(
      this.generateProceduralPipeRun({
        waypoints: [
          new THREE3.Vector3(vesselX + vesselR * 0.6, shellY + cylH * 0.5, 0),
          new THREE3.Vector3(vesselX + vesselR * 0.6, shellY + cylH * 0.5 + 0.28, 0),
          new THREE3.Vector3(-0.18, shellY + cylH * 0.5 + 0.28, 0),
          new THREE3.Vector3(-0.18, headerY, 0)
        ],
        radius: 0.064,
        fluid: "HIGH_PRESSURE_STEAM",
        flangeAtStart: true,
        flangeAtEnd: true
      })
    );
    const headerPipe = this.generateProceduralPipeRun({
      waypoints: [
        new THREE3.Vector3(-0.32, headerY, 0),
        new THREE3.Vector3(1.08, headerY, 0)
      ],
      radius: headerR,
      fluid: "PROCESS_WATER",
      flangeAtStart: true,
      flangeAtEnd: true
    });
    root.add(headerPipe);
    for (const sx of [-0.15, 0.92]) {
      const stand = new THREE3.Mesh(
        new THREE3.BoxGeometry(0.08, headerY - deckY - headerR, 0.16),
        this.structuralGunmetalMat
      );
      stand.position.set(sx, deckY + (headerY - deckY - headerR) * 0.5, 0);
      root.add(stand);
      const clamp = this.createUBoltPipeClamp(headerR, false);
      clamp.position.set(sx, headerY - headerR - 0.012, 0);
      root.add(clamp);
    }
    const branchSpecs = [
      { x: 0.14, fluid: "PROCESS_WATER", useControl: false },
      { x: 0.5, fluid: "COMPRESSED_AIR", useControl: true },
      { x: 0.86, fluid: "HYDRAULIC_OIL", useControl: false }
    ];
    for (const br of branchSpecs) {
      const brR = 0.044;
      root.add(
        this.generateProceduralPipeRun({
          waypoints: [
            new THREE3.Vector3(br.x, headerY, 0),
            new THREE3.Vector3(br.x, headerY, 0.56)
          ],
          radius: brR,
          fluid: br.fluid,
          flangeAtEnd: true,
          flowLabel: false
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
  buildProceduralFactoryBayModulePreset(root, floorY, animList) {
    const mezY = floorY + 1.62;
    const rackY = floorY + 2.58;
    const mezDeck = this.createGratedPlatformDeck(2.2, 1.05, {
      northZ: true,
      southZ: true,
      eastX: true
    });
    mezDeck.position.set(0.45, mezY, -0.45);
    root.add(mezDeck);
    const stairFlight = this.generateProceduralStairFlight({
      start: new THREE3.Vector3(-2.12, floorY, -0.45),
      totalRise: 1.62,
      width: 0.92,
      treadRun: 0.255,
      yaw: 0,
      railLeft: true,
      railRight: true
    });
    root.add(stairFlight.group);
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
    const headers = [
      { z: -0.58, r: 0.068, fluid: "HIGH_PRESSURE_STEAM" },
      { z: -0.15, r: 0.056, fluid: "PROCESS_WATER" },
      { z: 0.24, r: 0.048, fluid: "COMPRESSED_AIR" }
    ];
    for (const hd of headers) {
      const isSteam = hd.fluid === "HIGH_PRESSURE_STEAM";
      const py = rackY + hd.r + (isSteam ? 0.045 : 0.012);
      root.add(
        this.generateProceduralPipeRun({
          waypoints: [
            new THREE3.Vector3(-2.1, py, hd.z),
            new THREE3.Vector3(2.05, py, hd.z)
          ],
          radius: hd.r,
          fluid: hd.fluid,
          flangeAtStart: true,
          flangeAtEnd: true
        })
      );
      for (const px of portalXs) {
        const clamp = this.createUBoltPipeClamp(hd.r, isSteam);
        clamp.position.set(px, rackY, hd.z);
        root.add(clamp);
      }
    }
    const opValveY = mezY + 0.82;
    const branchR = 0.045;
    root.add(
      this.generateProceduralPipeRun({
        waypoints: [
          new THREE3.Vector3(0.45, rackY + 0.068, -0.15),
          new THREE3.Vector3(0.45, opValveY, -0.15),
          new THREE3.Vector3(0.45, opValveY, 0.42),
          new THREE3.Vector3(0.45, floorY + 0.48, 0.42),
          new THREE3.Vector3(1.45, floorY + 0.48, 0.42)
        ],
        radius: branchR,
        fluid: "PROCESS_WATER",
        flangeAtEnd: true
      })
    );
    root.add(
      this.createVariableSpringPipeHanger(
        new THREE3.Vector3(0.45, opValveY, 0.16),
        branchR,
        rackY
      )
    );
    const mezValve = this.createOSYGateValve(branchR, animList);
    mezValve.rotation.y = Math.PI * 0.5;
    mezValve.position.set(0.45, opValveY, -0.02);
    root.add(mezValve);
    const lowValve = this.createOSYGateValve(branchR, animList);
    lowValve.position.set(0.95, floorY + 0.48, 0.42);
    root.add(lowValve);
    const colClamp = this.createUBoltPipeClamp(branchR, false);
    colClamp.position.set(1.38, floorY + 0.48 - branchR - 0.012, 0.42);
    root.add(colClamp);
    const lowStand = new THREE3.Mesh(
      new THREE3.CylinderGeometry(0.02, 0.024, 0.48 - branchR, 12),
      this.structuralGunmetalMat
    );
    lowStand.position.set(1.38, floorY + (0.48 - branchR) * 0.5, 0.42);
    root.add(lowStand);
  }
  dispose() {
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
  makeOpenBarGratingTextures() {
    const cCol = document.createElement("canvas");
    cCol.width = 128;
    cCol.height = 128;
    const ctxC = cCol.getContext("2d");
    const cAlp = document.createElement("canvas");
    cAlp.width = 128;
    cAlp.height = 128;
    const ctxA = cAlp.getContext("2d");
    ctxC.fillStyle = "#101318";
    ctxC.fillRect(0, 0, 128, 128);
    ctxA.fillStyle = "#000000";
    ctxA.fillRect(0, 0, 128, 128);
    ctxC.fillStyle = "#bcc6d2";
    ctxA.fillStyle = "#ffffff";
    for (let y = 0; y < 128; y += 16) {
      ctxC.fillRect(0, y, 128, 5);
      ctxA.fillRect(0, y, 128, 5);
    }
    ctxC.fillStyle = "#8d98a6";
    for (let x = 0; x < 128; x += 32) {
      ctxC.fillRect(x, 0, 4, 128);
      ctxA.fillRect(x, 0, 4, 128);
    }
    const colorMap = new THREE3.CanvasTexture(cCol);
    const alphaMap = new THREE3.CanvasTexture(cAlp);
    colorMap.wrapS = colorMap.wrapT = THREE3.RepeatWrapping;
    alphaMap.wrapS = alphaMap.wrapT = THREE3.RepeatWrapping;
    colorMap.repeat.set(6, 6);
    alphaMap.repeat.set(6, 6);
    colorMap.colorSpace = THREE3.SRGBColorSpace;
    return { colorMap, alphaMap };
  }
  makeSafetyNosingTexture() {
    const c = document.createElement("canvas");
    c.width = 128;
    c.height = 64;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#f2b718";
    ctx.fillRect(0, 0, 128, 64);
    ctx.fillStyle = "#22262e";
    for (let x = 8; x < 128; x += 16) {
      for (let y = 8; y < 64; y += 16) {
        ctx.fillRect(x, y, 6, 4);
      }
    }
    const tex = new THREE3.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE3.RepeatWrapping;
    tex.repeat.set(6, 1);
    tex.colorSpace = THREE3.SRGBColorSpace;
    return tex;
  }
  makeInsulatedLaggingTexture() {
    const c = document.createElement("canvas");
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#cfd7e2";
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = "#9aa4b2";
    for (let y = 0; y < 128; y += 32) {
      ctx.fillRect(0, y, 128, 3);
    }
    const tex = new THREE3.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE3.RepeatWrapping;
    tex.repeat.set(2, 4);
    tex.colorSpace = THREE3.SRGBColorSpace;
    return tex;
  }
  makePressureGaugeDialTexture() {
    const c = document.createElement("canvas");
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = "#dc2626";
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(64, 64, 48, -0.4, 0.8);
    ctx.stroke();
    ctx.strokeStyle = "#1e293b";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(64, 64, 52, 2.3, 7.1);
    ctx.stroke();
    ctx.fillStyle = "#0f172a";
    ctx.font = "bold 16px monospace";
    ctx.textAlign = "center";
    ctx.fillText("PSI", 64, 94);
    const tex = new THREE3.CanvasTexture(c);
    tex.colorSpace = THREE3.SRGBColorSpace;
    return tex;
  }
  makePipeMarkerMat(label, bgHex, fgHex) {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 128;
    const ctx = c.getContext("2d");
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, 256, 128);
    ctx.save();
    ctx.translate(128, 64);
    ctx.rotate(Math.PI * 0.5);
    ctx.fillStyle = fgHex;
    ctx.font = "bold 20px monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, 0, -45);
    ctx.fillText(label, 0, 45);
    ctx.restore();
    const tex = new THREE3.CanvasTexture(c);
    tex.colorSpace = THREE3.SRGBColorSpace;
    this.flowTextures.push(tex);
    return new THREE3.MeshStandardMaterial({
      map: tex,
      roughness: 0.36,
      metalness: 0.25,
      side: THREE3.DoubleSide
    });
  }
};

// src/world/architecturalLightingProps.ts
import * as THREE4 from "three";
var LIGHTING_FIXTURE_CATALOG = [
  {
    id: "GEARED_TWIN_WING_PENDANT",
    index: 1,
    name: "Geared Twin-Wing V-Reflector Pendant",
    category: "Kinetic Industrial Sheet-Metal Linear",
    kelvin: 2800,
    lightColorHex: 16766366,
    summary: "Brushed anodized aluminum V-wings with folded lower lips, meshing 24-tooth knurled steel spur-gears, V-strut arms, dual glass LED tubes, and machined barrel cable grippers.",
    defaultCamDist: 0.78,
    defaultCamPitch: 0.16,
    defaultCamYaw: -0.68,
    targetOffsetY: 0.02,
    lightDir: "DOWN"
  },
  {
    id: "FOLDED_FLARE_SQUARE_PENDANT",
    index: 2,
    name: "Folded Twin-Plate Flared Square Pendant",
    category: "Brushed Anodized Architectural Compact",
    kelvin: 3e3,
    lightColorHex: 16769722,
    summary: "Parallel vertical brushed-silver aluminum plates press-bent at 38\xB0 into opposing flared lower skirts around a recessed warm-white PMMA block diffuser on braided silver cables.",
    defaultCamDist: 0.62,
    defaultCamPitch: 0.14,
    defaultCamYaw: 0.56,
    targetOffsetY: 0.02,
    lightDir: "DOWN"
  },
  {
    id: "INVERTED_T_RAW_STEEL_SLOT",
    index: 3,
    name: "Inverted-T Raw Folded Steel Amber Slot",
    category: "Brutalist Cold-Rolled Sheet Linear",
    kelvin: 2200,
    lightColorHex: 16752178,
    summary: "Cold-rolled mill-scale dark steel folded into twin vertical spine fins with corner rivet holes and 90\xB0 horizontal bottom flanges, concealing a molten 2200K amber light chimney.",
    defaultCamDist: 1.25,
    defaultCamPitch: 0.22,
    defaultCamYaw: 0.58,
    targetOffsetY: 0,
    lightDir: "DOWN"
  },
  {
    id: "CONTINUOUS_TUBULAR_ROD_BAR",
    index: 4,
    name: "Continuous Matte-Black Tubular Rod Bar",
    category: "Minimalist Extruded Ceiling-Stem Linear",
    kelvin: 4e3,
    lightColorHex: 16054527,
    summary: "Bi-material \xD834mm cylindrical extrusion with 210\xB0 satin-black anodized upper shell, flush 150\xB0 opal polycarbonate lower lens, machined joiner collars, rigid drop stems, and ceiling roses.",
    defaultCamDist: 1.48,
    defaultCamPitch: -0.18,
    defaultCamYaw: 0.54,
    targetOffsetY: 0.06,
    lightDir: "DOWN"
  },
  {
    id: "ASYMMETRIC_BRONZE_HOOD_TUBE",
    index: 5,
    name: "Asymmetric Folded Bronze Hood Linear",
    category: "Architectural Folded-Shade Rod Pendant",
    kelvin: 3e3,
    lightColorHex: 16769205,
    summary: "Lathe-stepped matte-bronze cylindrical spine protruding past a multi-plane folded dark-bronze sheet hood that frames a crisp recessed triangular 3000K diffuser trough.",
    defaultCamDist: 1.12,
    defaultCamPitch: -0.14,
    defaultCamYaw: -0.62,
    targetOffsetY: 0,
    lightDir: "DOWN"
  },
  {
    id: "DELTA_TRUSS_3TUBE_CHANDELIER",
    index: 6,
    name: "3-Tube Equilateral Delta-Truss Chandelier",
    category: "Modular Tubular Strap-Truss System",
    kelvin: 3500,
    lightColorHex: 16773336,
    summary: "Three frosted opal glass LED tubes arranged in an equilateral triangle cross-section, bound by four folded flat-bar triangular delta yokes with riveted top clevis lugs.",
    defaultCamDist: 1.45,
    defaultCamPitch: -0.15,
    defaultCamYaw: 0.58,
    targetOffsetY: 0.02,
    lightDir: "OMNI"
  },
  {
    id: "DUAL_TUBE_STRAP_YOKE_PAIR",
    index: 7,
    name: "Dual-Tube Delta & Vertical Stirrup Pair",
    category: "Modular Tubular Strap-Yoke Details",
    kelvin: 3400,
    lightColorHex: 16772820,
    summary: "Paired configurations: side-by-side twin frosted tubes in an open triangular flat-bar strap yoke alongside vertically stacked twin tubes in a parallel double-strap stirrup clamp.",
    defaultCamDist: 0.92,
    defaultCamPitch: -0.16,
    defaultCamYaw: -0.64,
    targetOffsetY: 0.02,
    lightDir: "OMNI"
  },
  {
    id: "COUPLED_SLEEVE_BRAIDED_TUBES",
    index: 8,
    name: "Coupler-Sleeve Opal Tubes & Braided Cord",
    category: "Precision Turned-Collar Linear System",
    kelvin: 3200,
    lightColorHex: 16771270,
    summary: "Staggered frosted glass LED tubes fitted with precision matte-charcoal end sleeves, mid-span recessed joiner collar, rigid suspension stems, and a draped black braided-fabric power cord.",
    defaultCamDist: 0.96,
    defaultCamPitch: -0.14,
    defaultCamYaw: -0.58,
    targetOffsetY: 0.04,
    lightDir: "OMNI"
  },
  {
    id: "COBALT_STRAP_T_SPOTLIGHTS",
    index: 9,
    name: "Cobalt Webbing-Strap T-Cylinder Spotlights",
    category: "Industrial Designer Accent Snoot Duo",
    kelvin: 3e3,
    lightColorHex: 16768946,
    summary: "Vertical and 34\xB0-canted matte ultramarine-blue T-cylinder snoot barrels with rear counterweight pucks, suspended by stitched woven cobalt cargo webbing straps and sinuous white cords.",
    defaultCamDist: 0.78,
    defaultCamPitch: 0.08,
    defaultCamYaw: 0.42,
    targetOffsetY: 0.04,
    lightDir: "ANGLED_SPOT"
  },
  {
    id: "FLAT_BAR_STIRRUP_SPOTLIGHT",
    index: 10,
    name: "Bent Flat-Bar Stirrup & Braided-Cord Spot",
    category: "Minimalist Architectural Accent Pendant",
    kelvin: 3e3,
    lightColorHex: 16769464,
    summary: "Continuous matte-black bent steel J-stirrup with top cord-pass grommet cradling a 28\xB0-tilted flanged spotlight cup with frosted COB lens and a slack S-curved braided cloth cord.",
    defaultCamDist: 0.64,
    defaultCamPitch: -0.06,
    defaultCamYaw: -0.52,
    targetOffsetY: 0.04,
    lightDir: "ANGLED_SPOT"
  },
  {
    id: "GEOMETRIC_TRIANGLE_CEILING_MATRIX",
    index: 11,
    name: "Intersecting-Triangle Recessed LED Matrix",
    category: "Architectural Flush Ceiling Constellation",
    kelvin: 4e3,
    lightColorHex: 15923199,
    summary: "Matte-black architectural ceiling cassette inlaid with mitered extruded aluminum linear channels forming interlocking giant triangles, chevrons, diamonds, and X-diagonals.",
    defaultCamDist: 1.85,
    defaultCamPitch: -0.46,
    defaultCamYaw: 0.48,
    targetOffsetY: 0.12,
    lightDir: "DOWN"
  },
  {
    id: "HEXAGONAL_HONEYCOMB_LED_GRID",
    index: 12,
    name: "Suspended Hexagonal Honeycomb Y-Hub Grid",
    category: "Modular 120\xB0 Open-Ceiling Network",
    kelvin: 4e3,
    lightColorHex: 16120319,
    summary: "Multi-cell 120\xB0 hexagonal honeycomb array of black-spined / frosted-diffuser linear LED bars linked by precision 3-way Y-hubs and suspended on slender aircraft cables.",
    defaultCamDist: 1.95,
    defaultCamPitch: -0.36,
    defaultCamYaw: 0.52,
    targetOffsetY: 0.06,
    lightDir: "DOWN"
  },
  {
    id: "TRACK_MOUNTED_COB_SPOTLIGHT",
    index: 13,
    name: "Degree-Indexed Track COB Waffle Spotlight",
    category: "Precision Museum & Retail Track Luminaire",
    kelvin: 3e3,
    lightColorHex: 16767902,
    summary: "Extruded H-track rail with copper busbars, silkscreened driver box, 60-30-0-30 degree-indexed rotary swivel collar, offset yoke arm, faceted mirror waffle reflector, and yellow COB LED die.",
    defaultCamDist: 0.54,
    defaultCamPitch: -0.16,
    defaultCamYaw: 0.48,
    targetOffsetY: 0.08,
    lightDir: "ANGLED_SPOT"
  },
  {
    id: "GALVANIZED_STIRRUP_DOWNLIGHT",
    index: 14,
    name: "Exposed Galvanized U-Stirrup Downlight",
    category: "Raw Plenum Industrial Recessed Assembly",
    kelvin: 3200,
    lightColorHex: 16771010,
    summary: "M10 threaded drop-rod with hex nuts & zip-tied grey leads, spangled galvanized steel U-stirrup with spring butterfly clips, labelled ballast box, and deep black SB-badged cone baffle.",
    defaultCamDist: 0.62,
    defaultCamPitch: -0.12,
    defaultCamYaw: -0.34,
    targetOffsetY: 0.06,
    lightDir: "DOWN"
  },
  {
    id: "SPUN_RLM_BARN_DOME_PENDANT",
    index: 15,
    name: "Spun-Metal RLM Industrial Barn Dome",
    category: "Classic Lathe-Spun Stem Reflector",
    kelvin: 2700,
    lightColorHex: 16766883,
    summary: "Two-screw circular ceiling canopy, rigid black conduit stem, lathe-turned triple-stepped bell neck, and wide matte-black spun dome with rolled bead rim and warm cream enamel interior.",
    defaultCamDist: 0.78,
    defaultCamPitch: -0.06,
    defaultCamYaw: 0.38,
    targetOffsetY: 0.08,
    lightDir: "DOWN"
  },
  {
    id: "WALNUT_HALO_SPREADER_PENDANT",
    index: 16,
    name: "Walnut Rectangular Halo & V-Spreader Pendant",
    category: "Warm Timber Architectural Chandelier",
    kelvin: 3e3,
    lightColorHex: 16769718,
    summary: "Quarter-sawn walnut ceiling canopy, mid-air horizontal walnut spreader beam, four diagonal V-stay tension cables with brass ferrules, and mitered walnut frame with continuous inner LED halo.",
    defaultCamDist: 1.52,
    defaultCamPitch: 0.22,
    defaultCamYaw: 0.54,
    targetOffsetY: 0.08,
    lightDir: "DOWN"
  },
  {
    id: "PRISMATIC_BLADE_WING_PENDANT",
    index: 17,
    name: "Micro-Prismatic Dual-Wing Edge-Lit Blade",
    category: "Optical Light-Guide Architectural Wing",
    kelvin: 4e3,
    lightColorHex: 16054527,
    summary: "Tapered matte-black cast spine with curved lenticular embossed badge end-caps and wire grippers flanking twin ultra-thin rounded PMMA wings etched with parallel micro-prismatic optical ribs.",
    defaultCamDist: 1.05,
    defaultCamPitch: 0.28,
    defaultCamYaw: -0.62,
    targetOffsetY: 0,
    lightDir: "DOWN"
  }
];
var ArchitecturalLightingLibrary = class {
  // Procedural Maps
  brushedSilverMap;
  brushedNormalMap;
  rawSteelMap;
  galvanizedMap;
  threadedRodMap;
  threadedRodNormalMap;
  degreeCollarMap;
  driverSpecMap;
  sbStickerMap;
  ballastNameplateMap;
  cobaltStrapMap;
  cobaltStrapNormalMap;
  braidedCordMap;
  braidedCordNormalMap;
  facetedReflectorMap;
  facetedReflectorNormalMap;
  cobChipMap;
  walnutMap;
  prismaticWingMap;
  prismaticWingAlphaMap;
  prismaticWingNormalMap;
  lenticularBadgeMap;
  // Shared non-emissive physical materials
  matteBlackAnodizedMat;
  satinCharcoalMat;
  darkBronzeMat;
  brushedAluminumMat;
  rawMillSteelMat;
  polishedChromeMat;
  steelCableMat;
  galvanizedSteelMat;
  threadedSteelMat;
  brassFerruleMat;
  cobaltPowderMat;
  cobaltWebbingMat;
  braidedBlackCordMat;
  whiteCordMat;
  greyLeadCableMat;
  walnutWoodMat;
  warmCreamEnamelMat;
  copperBusMat;
  facetedMirrorMat;
  clearLensGlassMat;
  constructor() {
    this.brushedSilverMap = this.makeBrushedMetalTexture(false);
    this.brushedNormalMap = this.makeBrushedMetalTexture(true);
    this.rawSteelMap = this.makeRawSteelTexture();
    this.galvanizedMap = this.makeGalvanizedSpangleTexture();
    const threads = this.makeThreadedRodTextures();
    this.threadedRodMap = threads.map;
    this.threadedRodNormalMap = threads.normal;
    this.degreeCollarMap = this.makeDegreeScaleCollarTexture();
    this.driverSpecMap = this.makeTrackDriverSilkscreenTexture();
    this.sbStickerMap = this.makeSBStickerTexture();
    this.ballastNameplateMap = this.makeBallastNameplateTexture();
    const strap = this.makeCobaltWebbingTextures();
    this.cobaltStrapMap = strap.map;
    this.cobaltStrapNormalMap = strap.normal;
    const cord = this.makeBraidedCordTextures();
    this.braidedCordMap = cord.map;
    this.braidedCordNormalMap = cord.normal;
    const refl = this.makeFacetedReflectorTextures();
    this.facetedReflectorMap = refl.map;
    this.facetedReflectorNormalMap = refl.normal;
    this.cobChipMap = this.makeCobDieTexture();
    this.walnutMap = this.makeWalnutVeneerTexture();
    const prism = this.makePrismaticWingTextures();
    this.prismaticWingMap = prism.map;
    this.prismaticWingAlphaMap = prism.alpha;
    this.prismaticWingNormalMap = prism.normal;
    this.lenticularBadgeMap = this.makeLenticularBadgeTexture();
    this.matteBlackAnodizedMat = new THREE4.MeshStandardMaterial({
      color: 1579550,
      roughness: 0.42,
      metalness: 0.62
    });
    this.satinCharcoalMat = new THREE4.MeshStandardMaterial({
      color: 2764083,
      roughness: 0.36,
      metalness: 0.72
    });
    this.darkBronzeMat = new THREE4.MeshStandardMaterial({
      color: 2893861,
      roughness: 0.39,
      metalness: 0.74
    });
    this.brushedAluminumMat = new THREE4.MeshStandardMaterial({
      color: 14936046,
      map: this.brushedSilverMap,
      normalMap: this.brushedNormalMap,
      normalScale: new THREE4.Vector2(0.28, 0.28),
      roughness: 0.26,
      metalness: 0.89
    });
    this.rawMillSteelMat = new THREE4.MeshStandardMaterial({
      color: 4540752,
      map: this.rawSteelMap,
      roughness: 0.47,
      metalness: 0.8
    });
    this.polishedChromeMat = new THREE4.MeshStandardMaterial({
      color: 15791354,
      roughness: 0.14,
      metalness: 0.96
    });
    this.steelCableMat = new THREE4.MeshStandardMaterial({
      color: 12765394,
      roughness: 0.3,
      metalness: 0.88
    });
    this.galvanizedSteelMat = new THREE4.MeshStandardMaterial({
      color: 13160408,
      map: this.galvanizedMap,
      roughness: 0.34,
      metalness: 0.85
    });
    this.threadedSteelMat = new THREE4.MeshStandardMaterial({
      color: 13357530,
      map: this.threadedRodMap,
      normalMap: this.threadedRodNormalMap,
      normalScale: new THREE4.Vector2(0.75, 0.75),
      roughness: 0.32,
      metalness: 0.88
    });
    this.brassFerruleMat = new THREE4.MeshStandardMaterial({
      color: 13742451,
      roughness: 0.26,
      metalness: 0.9
    });
    this.cobaltPowderMat = new THREE4.MeshStandardMaterial({
      color: 1194416,
      roughness: 0.46,
      metalness: 0.22
    });
    this.cobaltWebbingMat = new THREE4.MeshStandardMaterial({
      color: 16777215,
      map: this.cobaltStrapMap,
      normalMap: this.cobaltStrapNormalMap,
      normalScale: new THREE4.Vector2(0.65, 0.65),
      roughness: 0.78,
      metalness: 0.05,
      side: THREE4.DoubleSide
    });
    this.braidedBlackCordMat = new THREE4.MeshStandardMaterial({
      color: 16777215,
      map: this.braidedCordMap,
      normalMap: this.braidedCordNormalMap,
      normalScale: new THREE4.Vector2(0.7, 0.7),
      roughness: 0.84,
      metalness: 0.06
    });
    this.whiteCordMat = new THREE4.MeshStandardMaterial({
      color: 15856631,
      roughness: 0.44,
      metalness: 0.04
    });
    this.greyLeadCableMat = new THREE4.MeshStandardMaterial({
      color: 9343899,
      roughness: 0.52,
      metalness: 0.06
    });
    this.walnutWoodMat = new THREE4.MeshStandardMaterial({
      color: 16777215,
      map: this.walnutMap,
      roughness: 0.45,
      metalness: 0.06
    });
    this.warmCreamEnamelMat = new THREE4.MeshStandardMaterial({
      color: 16178878,
      roughness: 0.32,
      metalness: 0.08,
      emissive: new THREE4.Color(16764832),
      emissiveIntensity: 0.24,
      side: THREE4.DoubleSide
    });
    this.copperBusMat = new THREE4.MeshStandardMaterial({
      color: 13925960,
      roughness: 0.25,
      metalness: 0.92
    });
    this.facetedMirrorMat = new THREE4.MeshStandardMaterial({
      color: 16251647,
      map: this.facetedReflectorMap,
      normalMap: this.facetedReflectorNormalMap,
      normalScale: new THREE4.Vector2(1.15, 1.15),
      roughness: 0.09,
      metalness: 0.98,
      side: THREE4.DoubleSide
    });
    this.clearLensGlassMat = new THREE4.MeshPhysicalMaterial({
      color: 16317439,
      roughness: 0.08,
      metalness: 0,
      transmission: 0.78,
      transparent: true,
      opacity: 0.55,
      ior: 1.49,
      reflectivity: 0.7
    });
  }
  getSpec(id) {
    return LIGHTING_FIXTURE_CATALOG.find((s) => s.id === id) || LIGHTING_FIXTURE_CATALOG[0];
  }
  /**
   * Builds any of the 17 ultra-detailed architectural lighting props.
   */
  createFixture(id, dropLength = 0.88) {
    const spec = this.getSpec(id);
    const root = new THREE4.Group();
    root.name = `LightingFixture_${id}`;
    const swayPivot = new THREE4.Group();
    swayPivot.name = "SwayPivot";
    root.add(swayPivot);
    const emissiveMaterials = [];
    const makeEmitterMat = (albedoHex, emissiveHex, intensity, roughness = 0.24, extra) => {
      const mat = new THREE4.MeshStandardMaterial({
        color: albedoHex,
        emissive: new THREE4.Color(emissiveHex),
        emissiveIntensity: intensity,
        roughness,
        metalness: 0.04,
        ...extra
      });
      emissiveMaterials.push({
        mat,
        baseColor: new THREE4.Color(emissiveHex),
        baseIntensity: intensity
      });
      return mat;
    };
    switch (id) {
      case "GEARED_TWIN_WING_PENDANT":
        this.buildGearedTwinWingPendant(swayPivot, dropLength, makeEmitterMat);
        break;
      case "FOLDED_FLARE_SQUARE_PENDANT":
        this.buildFoldedFlareSquarePendant(swayPivot, dropLength, makeEmitterMat);
        break;
      case "INVERTED_T_RAW_STEEL_SLOT":
        this.buildInvertedTRawSteelSlot(swayPivot, dropLength, makeEmitterMat);
        break;
      case "CONTINUOUS_TUBULAR_ROD_BAR":
        this.buildContinuousTubularRodBar(swayPivot, dropLength, makeEmitterMat);
        break;
      case "ASYMMETRIC_BRONZE_HOOD_TUBE":
        this.buildAsymmetricBronzeHoodTube(swayPivot, dropLength, makeEmitterMat);
        break;
      case "DELTA_TRUSS_3TUBE_CHANDELIER":
        this.buildDeltaTruss3TubeChandelier(swayPivot, dropLength, makeEmitterMat);
        break;
      case "DUAL_TUBE_STRAP_YOKE_PAIR":
        this.buildDualTubeStrapYokePair(swayPivot, dropLength, makeEmitterMat);
        break;
      case "COUPLED_SLEEVE_BRAIDED_TUBES":
        this.buildCoupledSleeveBraidedTubes(swayPivot, dropLength, makeEmitterMat);
        break;
      case "COBALT_STRAP_T_SPOTLIGHTS":
        this.buildCobaltStrapTSpotlights(swayPivot, dropLength, makeEmitterMat);
        break;
      case "FLAT_BAR_STIRRUP_SPOTLIGHT":
        this.buildFlatBarStirrupSpotlight(swayPivot, dropLength, makeEmitterMat);
        break;
      case "GEOMETRIC_TRIANGLE_CEILING_MATRIX":
        this.buildGeometricTriangleCeilingMatrix(swayPivot, makeEmitterMat);
        break;
      case "HEXAGONAL_HONEYCOMB_LED_GRID":
        this.buildHexagonalHoneycombLedGrid(swayPivot, dropLength, makeEmitterMat);
        break;
      case "TRACK_MOUNTED_COB_SPOTLIGHT":
        this.buildTrackMountedCobSpotlight(swayPivot, makeEmitterMat);
        break;
      case "GALVANIZED_STIRRUP_DOWNLIGHT":
        this.buildGalvanizedStirrupDownlight(swayPivot, dropLength, makeEmitterMat);
        break;
      case "SPUN_RLM_BARN_DOME_PENDANT":
        this.buildSpunRlmBarnDomePendant(swayPivot, dropLength, makeEmitterMat);
        break;
      case "WALNUT_HALO_SPREADER_PENDANT":
        this.buildWalnutHaloSpreaderPendant(swayPivot, dropLength, makeEmitterMat);
        break;
      case "PRISMATIC_BLADE_WING_PENDANT":
        this.buildPrismaticBladeWingPendant(swayPivot, dropLength, makeEmitterMat);
        break;
    }
    root.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
    return { id, spec, root, swayPivot, emissiveMaterials };
  }
  // ===========================================================================
  // #01 — GEARED TWIN-WING V-REFLECTOR TUBE PENDANT (bbde95)
  // ===========================================================================
  buildGearedTwinWingPendant(group, dropLen, makeEmit) {
    const spanL = 0.96;
    const gearPitchR = 0.042;
    const teeth = 24;
    const makeWingShape = (sign) => {
      const s = new THREE4.Shape();
      const t = 32e-4;
      const xTop = sign * 0.036;
      const yTop = 0.095;
      const xMid = sign * 0.165;
      const yMid = -0.052;
      const xLip = sign * 0.184;
      const yLip = -0.056;
      s.moveTo(xTop, yTop);
      s.lineTo(xMid, yMid);
      s.lineTo(xLip, yLip);
      s.lineTo(xLip, yLip - t);
      s.lineTo(xMid - sign * 2e-3, yMid - t);
      s.lineTo(xTop - sign * t * 0.8, yTop - t * 0.7);
      s.closePath();
      return s;
    };
    for (const sign of [-1, 1]) {
      const wingGeo = new THREE4.ExtrudeGeometry(makeWingShape(sign), {
        depth: spanL,
        bevelEnabled: true,
        bevelThickness: 8e-4,
        bevelSize: 8e-4,
        bevelSegments: 2
      });
      wingGeo.translate(0, 0, -spanL * 0.5);
      const wing = new THREE4.Mesh(wingGeo, this.brushedAluminumMat);
      group.add(wing);
      const bounceMat = makeEmit(16115151, 16760435, 0.55, 0.35, {
        metalness: 0.55
      });
      const bounceStrip = new THREE4.Mesh(
        new THREE4.PlaneGeometry(0.165, spanL - 0.03),
        bounceMat
      );
      bounceStrip.position.set(sign * 0.098, 0.018, 0);
      bounceStrip.rotation.x = Math.PI * 0.5;
      bounceStrip.rotation.y = sign * 0.74;
      group.add(bounceStrip);
      for (const zBolt of [-spanL * 0.33, spanL * 0.33]) {
        const bolt = new THREE4.Mesh(
          new THREE4.CylinderGeometry(55e-4, 55e-4, 8e-3, 12),
          this.polishedChromeMat
        );
        bolt.position.set(sign * 0.096, 0.03, zBolt);
        bolt.rotation.z = -sign * 0.72;
        group.add(bolt);
        const socket = new THREE4.Mesh(
          new THREE4.CylinderGeometry(26e-4, 26e-4, 9e-3, 6),
          this.matteBlackAnodizedMat
        );
        socket.position.copy(bolt.position);
        socket.rotation.copy(bolt.rotation);
        group.add(socket);
      }
    }
    const gearShape = new THREE4.Shape();
    const innerRootR = gearPitchR - 42e-4;
    const outerTipR = gearPitchR + 42e-4;
    for (let i = 0; i < teeth; i++) {
      const a0 = i / teeth * Math.PI * 2;
      const step = Math.PI * 2 / teeth;
      const p0 = a0;
      const p1 = a0 + step * 0.2;
      const p2 = a0 + step * 0.32;
      const p3 = a0 + step * 0.62;
      const p4 = a0 + step * 0.74;
      if (i === 0) gearShape.moveTo(Math.cos(p0) * innerRootR, Math.sin(p0) * innerRootR);
      else gearShape.lineTo(Math.cos(p0) * innerRootR, Math.sin(p0) * innerRootR);
      gearShape.lineTo(Math.cos(p1) * innerRootR, Math.sin(p1) * innerRootR);
      gearShape.lineTo(Math.cos(p2) * outerTipR, Math.sin(p2) * outerTipR);
      gearShape.lineTo(Math.cos(p3) * outerTipR, Math.sin(p3) * outerTipR);
      gearShape.lineTo(Math.cos(p4) * innerRootR, Math.sin(p4) * innerRootR);
    }
    gearShape.closePath();
    const gearGeo = new THREE4.ExtrudeGeometry(gearShape, {
      depth: 0.012,
      bevelEnabled: true,
      bevelThickness: 1e-3,
      bevelSize: 9e-4,
      bevelSegments: 2
    });
    gearGeo.translate(0, 0, -6e-3);
    for (const zEnd of [-spanL * 0.5 + 0.036, spanL * 0.5 - 0.036]) {
      for (const sign of [-1, 1]) {
        const gx = sign * gearPitchR;
        const gy = 0.068;
        const gearMesh = new THREE4.Mesh(gearGeo, this.satinCharcoalMat);
        gearMesh.position.set(gx, gy, zEnd);
        gearMesh.rotation.z = sign > 0 ? Math.PI / teeth : 0;
        group.add(gearMesh);
        const hub = new THREE4.Mesh(
          new THREE4.CylinderGeometry(0.024, 0.024, 0.015, 24),
          this.brushedAluminumMat
        );
        hub.rotation.x = Math.PI * 0.5;
        hub.position.set(gx, gy, zEnd);
        group.add(hub);
        const axleBolt = new THREE4.Mesh(
          new THREE4.CylinderGeometry(7e-3, 7e-3, 0.02, 6),
          this.polishedChromeMat
        );
        axleBolt.rotation.x = Math.PI * 0.5;
        axleBolt.position.set(gx, gy, zEnd);
        group.add(axleBolt);
        const tx = sign * 0.056;
        const ty = -0.022;
        const dx = tx - gx;
        const dy = ty - gy;
        const armLen = Math.hypot(dx, dy);
        const arm = new THREE4.Mesh(
          new THREE4.BoxGeometry(0.011, armLen + 0.016, 5e-3),
          this.brushedAluminumMat
        );
        arm.position.set((gx + tx) * 0.5, (gy + ty) * 0.5, zEnd + (sign > 0 ? 0.011 : -0.011));
        arm.rotation.z = Math.atan2(dy, dx) - Math.PI * 0.5;
        group.add(arm);
        this.addCableWithBarrelGripper(group, gx, gy + 0.034, zEnd, dropLen);
      }
    }
    const tubeMat = makeEmit(16774370, 16764040, 2.55, 0.16);
    const tubeLen = spanL - 0.085;
    for (const sign of [-1, 1]) {
      const tx = sign * 0.056;
      const ty = -0.022;
      const coreTube = new THREE4.Mesh(
        new THREE4.CylinderGeometry(0.0135, 0.0135, tubeLen, 24),
        tubeMat
      );
      coreTube.rotation.x = Math.PI * 0.5;
      coreTube.position.set(tx, ty, 0);
      group.add(coreTube);
      const glassEnv = new THREE4.Mesh(
        new THREE4.CylinderGeometry(0.0155, 0.0155, tubeLen, 24, 1, true),
        this.clearLensGlassMat
      );
      glassEnv.rotation.x = Math.PI * 0.5;
      glassEnv.position.set(tx, ty, 0);
      group.add(glassEnv);
      for (const zCap of [-tubeLen * 0.5 - 0.014, tubeLen * 0.5 + 0.014]) {
        const cap = new THREE4.Mesh(
          new THREE4.CylinderGeometry(0.0162, 0.0162, 0.032, 24),
          this.satinCharcoalMat
        );
        cap.rotation.x = Math.PI * 0.5;
        cap.position.set(tx, ty, zCap);
        group.add(cap);
      }
    }
  }
  // ===========================================================================
  // #02 — FOLDED TWIN-PLATE FLARED SQUARE PENDANT (158615)
  // ===========================================================================
  buildFoldedFlareSquarePendant(group, dropLen, makeEmit) {
    const widthZ = 0.255;
    const plateThick = 42e-4;
    for (const sign of [-1, 1]) {
      const shape = new THREE4.Shape();
      const xIn = sign * 0.034;
      const xOut = sign * (0.034 + plateThick);
      const yTop = 0.145;
      const yBend = -0.018;
      const xFlareIn = sign * 0.118;
      const xFlareOut = sign * (0.118 + plateThick * 0.92);
      const yBot = -0.122;
      shape.moveTo(xIn, yTop);
      shape.lineTo(xOut, yTop);
      shape.lineTo(xOut, yBend);
      shape.lineTo(xFlareOut, yBot);
      shape.lineTo(xFlareIn, yBot - 18e-4);
      shape.lineTo(xIn, yBend - 25e-4);
      shape.closePath();
      const plateGeo = new THREE4.ExtrudeGeometry(shape, {
        depth: widthZ,
        bevelEnabled: true,
        bevelThickness: 9e-4,
        bevelSize: 9e-4,
        bevelSegments: 2
      });
      plateGeo.translate(0, 0, -widthZ * 0.5);
      const plate = new THREE4.Mesh(plateGeo, this.brushedAluminumMat);
      group.add(plate);
      const skirtGlow = new THREE4.Mesh(
        new THREE4.PlaneGeometry(0.128, widthZ - 0.012),
        makeEmit(16773596, 16766884, 0.7, 0.3, { metalness: 0.5 })
      );
      skirtGlow.position.set(sign * 0.074, -0.071, 0);
      skirtGlow.rotation.x = Math.PI * 0.5;
      skirtGlow.rotation.y = sign * 0.69;
      group.add(skirtGlow);
    }
    const coreDiffuser = new THREE4.Mesh(
      new THREE4.BoxGeometry(0.067, 0.184, widthZ - 0.016),
      makeEmit(16775922, 16770236, 2.25, 0.22)
    );
    coreDiffuser.position.set(0, 0.048, 0);
    group.add(coreDiffuser);
    const bottomAperture = new THREE4.Mesh(
      new THREE4.PlaneGeometry(0.068, widthZ - 0.014),
      makeEmit(16777215, 16771268, 3.1, 0.15)
    );
    bottomAperture.rotation.x = Math.PI * 0.5;
    bottomAperture.position.set(0, -0.045, 0);
    group.add(bottomAperture);
    for (const zOff of [-0.082, 0.082]) {
      const bushing = new THREE4.Mesh(
        new THREE4.CylinderGeometry(6e-3, 6e-3, 0.018, 16),
        this.polishedChromeMat
      );
      bushing.position.set(0, 0.146, zOff);
      group.add(bushing);
      const cable = new THREE4.Mesh(
        new THREE4.CylinderGeometry(22e-4, 22e-4, dropLen, 10),
        this.steelCableMat
      );
      cable.position.set(0, 0.146 + dropLen * 0.5, zOff);
      group.add(cable);
      const ceilingPuck = new THREE4.Mesh(
        new THREE4.CylinderGeometry(0.018, 0.018, 0.014, 20),
        this.brushedAluminumMat
      );
      ceilingPuck.position.set(0, 0.146 + dropLen, zOff);
      group.add(ceilingPuck);
    }
  }
  // ===========================================================================
  // #03 — INVERTED-T RAW FOLDED STEEL AMBER SLOT PENDANT (f2d269)
  // ===========================================================================
  buildInvertedTRawSteelSlot(group, dropLen, makeEmit) {
    const lenX = 1.38;
    const t = 38e-4;
    const slotHalf = 0.016;
    const finTop = 0.165;
    const wingY = -0.055;
    const wingOut = 0.148;
    for (const sign of [-1, 1]) {
      const s = new THREE4.Shape();
      s.moveTo(sign * slotHalf, finTop);
      s.lineTo(sign * (slotHalf + t), finTop);
      s.lineTo(sign * (slotHalf + t), wingY + t);
      s.lineTo(sign * wingOut, wingY + t);
      s.lineTo(sign * wingOut, wingY);
      s.lineTo(sign * slotHalf, wingY);
      s.closePath();
      const geo = new THREE4.ExtrudeGeometry(s, {
        depth: lenX,
        bevelEnabled: true,
        bevelThickness: 7e-4,
        bevelSize: 7e-4,
        bevelSegments: 2
      });
      geo.rotateY(Math.PI * 0.5);
      geo.translate(-lenX * 0.5, 0, 0);
      const halfBody = new THREE4.Mesh(geo, this.rawMillSteelMat);
      group.add(halfBody);
      const innerAmberWall = new THREE4.Mesh(
        new THREE4.PlaneGeometry(lenX - 0.02, 0.19),
        makeEmit(7226656, 16749604, 0.85, 0.42, { metalness: 0.65 })
      );
      innerAmberWall.position.set(0, 0.042, sign * (slotHalf - 6e-4));
      innerAmberWall.rotation.y = sign > 0 ? Math.PI : 0;
      group.add(innerAmberWall);
    }
    const amberEmitter = new THREE4.Mesh(
      new THREE4.BoxGeometry(lenX - 0.04, 0.022, slotHalf * 1.9),
      makeEmit(16768936, 16750110, 3.8, 0.18)
    );
    amberEmitter.position.set(0, -0.038, 0);
    group.add(amberEmitter);
    for (const xEnd of [-lenX * 0.5 + 0.028, lenX * 0.5 - 0.028]) {
      const spacer = new THREE4.Mesh(
        new THREE4.BoxGeometry(0.014, 0.042, slotHalf * 2),
        this.matteBlackAnodizedMat
      );
      spacer.position.set(xEnd, 0.132, 0);
      group.add(spacer);
      const rivet = new THREE4.Mesh(
        new THREE4.CylinderGeometry(38e-4, 38e-4, (slotHalf + t) * 2 + 4e-3, 12),
        this.matteBlackAnodizedMat
      );
      rivet.rotation.x = Math.PI * 0.5;
      rivet.position.set(xEnd, 0.142, 0);
      group.add(rivet);
      const wire = new THREE4.Mesh(
        new THREE4.CylinderGeometry(12e-4, 12e-4, dropLen, 8),
        this.steelCableMat
      );
      wire.position.set(xEnd, finTop + dropLen * 0.5, 0);
      group.add(wire);
    }
  }
  // ===========================================================================
  // #04 — CONTINUOUS SLIM MATTE-BLACK TUBULAR ROD BAR (3bac55)
  // ===========================================================================
  buildContinuousTubularRodBar(group, dropLen, makeEmit) {
    const totalLen = 2.08;
    const rad = 0.019;
    const upperThetaLen = Math.PI * 1.18;
    const lowerThetaLen = Math.PI * 2 - upperThetaLen;
    const upperShell = new THREE4.Mesh(
      new THREE4.CylinderGeometry(
        rad,
        rad,
        totalLen,
        32,
        1,
        false,
        -upperThetaLen * 0.5 + Math.PI * 0.5,
        upperThetaLen
      ),
      this.matteBlackAnodizedMat
    );
    upperShell.rotation.z = Math.PI * 0.5;
    group.add(upperShell);
    const lowerLens = new THREE4.Mesh(
      new THREE4.CylinderGeometry(
        rad * 0.992,
        rad * 0.992,
        totalLen - 0.016,
        32,
        1,
        false,
        upperThetaLen * 0.5 + Math.PI * 0.5,
        lowerThetaLen
      ),
      makeEmit(16777215, 15923199, 2.85, 0.2)
    );
    lowerLens.rotation.z = Math.PI * 0.5;
    group.add(lowerLens);
    for (const xJoin of [-totalLen * 0.5, 0, totalLen * 0.5]) {
      const collarW = xJoin === 0 ? 0.028 : 0.018;
      const collar = new THREE4.Mesh(
        new THREE4.CylinderGeometry(rad + 14e-4, rad + 14e-4, collarW, 32),
        this.matteBlackAnodizedMat
      );
      collar.rotation.z = Math.PI * 0.5;
      collar.position.set(xJoin, 0, 0);
      group.add(collar);
    }
    for (const xStem of [-0.78, 0, 0.78]) {
      const stem = new THREE4.Mesh(
        new THREE4.CylinderGeometry(36e-4, 36e-4, dropLen, 12),
        this.matteBlackAnodizedMat
      );
      stem.position.set(xStem, rad + dropLen * 0.5, 0);
      group.add(stem);
      const canopy = new THREE4.Mesh(
        new THREE4.CylinderGeometry(0.044, 0.044, 9e-3, 28),
        this.matteBlackAnodizedMat
      );
      canopy.position.set(xStem, rad + dropLen, 0);
      group.add(canopy);
    }
  }
  // ===========================================================================
  // #05 — ASYMMETRIC FOLDED BRONZE HOOD LINEAR PENDANT (74f64e)
  // ===========================================================================
  buildAsymmetricBronzeHoodTube(group, dropLen, makeEmit) {
    const hoodLen = 1.24;
    const rodLen = 1.38;
    const rodR = 0.021;
    const spine = new THREE4.Mesh(
      new THREE4.CylinderGeometry(rodR, rodR, rodLen, 32),
      this.darkBronzeMat
    );
    spine.rotation.z = Math.PI * 0.5;
    spine.position.set(0, 0.042, 0);
    group.add(spine);
    for (const sign of [-1, 1]) {
      const capGroup = new THREE4.Group();
      const step1 = new THREE4.Mesh(
        new THREE4.CylinderGeometry(rodR * 0.96, rodR * 0.96, 0.012, 28),
        this.satinCharcoalMat
      );
      step1.rotation.z = Math.PI * 0.5;
      step1.position.x = sign * (rodLen * 0.5 + 6e-3);
      capGroup.add(step1);
      const groove = new THREE4.Mesh(
        new THREE4.CylinderGeometry(rodR * 0.84, rodR * 0.84, 4e-3, 24),
        this.matteBlackAnodizedMat
      );
      groove.rotation.z = Math.PI * 0.5;
      groove.position.x = sign * (rodLen * 0.5 + 0.013);
      capGroup.add(groove);
      const tip = new THREE4.Mesh(
        new THREE4.CylinderGeometry(rodR * 0.96, rodR * 0.93, 0.018, 28),
        this.darkBronzeMat
      );
      tip.rotation.z = Math.PI * 0.5;
      tip.position.x = sign * (rodLen * 0.5 + 0.023);
      capGroup.add(tip);
      capGroup.position.y = 0.042;
      group.add(capGroup);
    }
    const hoodShape = new THREE4.Shape();
    const t = 28e-4;
    hoodShape.moveTo(-0.088, -0.056);
    hoodShape.lineTo(-0.023, 0.054);
    hoodShape.absarc(0, 0.042, rodR + 3e-3, Math.PI * 0.82, Math.PI * 0.16, true);
    hoodShape.lineTo(0.106, -0.044);
    hoodShape.lineTo(0.103, -0.044 - t);
    hoodShape.lineTo(0.019, 0.05);
    hoodShape.absarc(0, 0.042, rodR + 5e-4, Math.PI * 0.16, Math.PI * 0.82, false);
    hoodShape.lineTo(-0.085, -0.056 - t);
    hoodShape.closePath();
    const hoodGeo = new THREE4.ExtrudeGeometry(hoodShape, {
      depth: hoodLen,
      bevelEnabled: true,
      bevelThickness: 7e-4,
      bevelSize: 7e-4,
      bevelSegments: 2
    });
    hoodGeo.rotateY(Math.PI * 0.5);
    hoodGeo.translate(-hoodLen * 0.5, 0, 0);
    const hood = new THREE4.Mesh(hoodGeo, this.darkBronzeMat);
    group.add(hood);
    const diffuser = new THREE4.Mesh(
      new THREE4.PlaneGeometry(hoodLen - 0.012, 0.178),
      makeEmit(16775920, 16769717, 2.75, 0.18, { side: THREE4.DoubleSide })
    );
    diffuser.rotation.x = Math.PI * 0.5 - 0.06;
    diffuser.position.set(0, -0.032, 9e-3);
    group.add(diffuser);
    for (const xWire of [-hoodLen * 0.42, hoodLen * 0.42]) {
      this.addCableWithBarrelGripper(group, xWire, 0.042 + rodR + 0.012, 0, dropLen);
    }
  }
  // ===========================================================================
  // #06 — 3-TUBE EQUILATERAL DELTA-TRUSS CHANDELIER (7d6dec)
  // ===========================================================================
  buildDeltaTruss3TubeChandelier(group, dropLen, makeEmit) {
    const spanLen = 1.92;
    const tubeR = 0.0145;
    const sleeveR = 0.0168;
    const trussR = 0.064;
    const tubeOffsets = [
      [0, trussR * 0.92],
      // Top apex tube
      [-trussR * 0.88, -trussR * 0.52],
      // Bottom-left tube
      [trussR * 0.88, -trussR * 0.52]
      // Bottom-right tube
    ];
    const opalTubeMat = makeEmit(16776696, 16773076, 2.65, 0.18);
    const yokeXs = [-0.84, -0.28, 0.28, 0.84];
    for (const [zy, yy] of tubeOffsets) {
      const tube = new THREE4.Mesh(
        new THREE4.CylinderGeometry(tubeR, tubeR, spanLen - 0.04, 24),
        opalTubeMat
      );
      tube.rotation.z = Math.PI * 0.5;
      tube.position.set(0, yy, zy);
      group.add(tube);
      for (const xS of [-spanLen * 0.5 + 0.048, -0.28, 0.28, spanLen * 0.5 - 0.048]) {
        const isEnd = Math.abs(xS) > 0.5;
        const sleeve = new THREE4.Mesh(
          new THREE4.CylinderGeometry(sleeveR, sleeveR, isEnd ? 0.105 : 0.056, 24),
          this.satinCharcoalMat
        );
        sleeve.rotation.z = Math.PI * 0.5;
        sleeve.position.set(xS, yy, zy);
        group.add(sleeve);
      }
    }
    for (let i = 0; i < yokeXs.length; i++) {
      const xY = yokeXs[i];
      this.addTriangularStrapYoke(group, xY, trussR * 0.88, -trussR * 0.52, trussR * 1.38, 0.015);
      if (i === 0 || i === 1 || i === 3) {
        const wire = new THREE4.Mesh(
          new THREE4.CylinderGeometry(11e-4, 11e-4, dropLen, 8),
          this.steelCableMat
        );
        wire.position.set(xY, trussR * 1.5 + dropLen * 0.5, 0);
        group.add(wire);
      }
    }
  }
  // ===========================================================================
  // #07 — DUAL-TUBE STRAP YOKE PAIR: DELTA TWIN & VERTICAL STIRRUP (4b1eaf)
  // ===========================================================================
  buildDualTubeStrapYokePair(group, dropLen, makeEmit) {
    const opalMat = makeEmit(16776696, 16772818, 2.7, 0.18);
    const tubeLen = 1.18;
    const tubeR = 0.015;
    const sleeveR = 0.0176;
    const leftGroup = new THREE4.Group();
    leftGroup.position.set(-0.08, 0.085, -0.14);
    for (const zOff of [-0.068, 0.068]) {
      const tube = new THREE4.Mesh(
        new THREE4.CylinderGeometry(tubeR, tubeR, tubeLen, 24),
        opalMat
      );
      tube.rotation.z = Math.PI * 0.5;
      tube.position.set(0, -0.032, zOff);
      leftGroup.add(tube);
      for (const xCap of [-tubeLen * 0.5 + 0.04, tubeLen * 0.5 - 0.04]) {
        const sleeve = new THREE4.Mesh(
          new THREE4.CylinderGeometry(sleeveR, sleeveR, 0.125, 24),
          this.satinCharcoalMat
        );
        sleeve.rotation.z = Math.PI * 0.5;
        sleeve.position.set(xCap, -0.032, zOff);
        leftGroup.add(sleeve);
      }
    }
    for (const xY of [-tubeLen * 0.5 + 0.052, tubeLen * 0.5 - 0.052]) {
      this.addTriangularStrapYoke(leftGroup, xY, 0.068, -0.032, 0.098, 0.014);
      const wire = new THREE4.Mesh(
        new THREE4.CylinderGeometry(12e-4, 12e-4, dropLen, 8),
        this.steelCableMat
      );
      wire.position.set(xY, 0.112 + dropLen * 0.5, 0);
      leftGroup.add(wire);
    }
    group.add(leftGroup);
    const rightGroup = new THREE4.Group();
    rightGroup.position.set(0.08, -0.075, 0.14);
    for (const yOff of [-0.062, 0.062]) {
      const tube = new THREE4.Mesh(
        new THREE4.CylinderGeometry(tubeR, tubeR, tubeLen, 24),
        opalMat
      );
      tube.rotation.z = Math.PI * 0.5;
      tube.position.set(0, yOff, 0);
      rightGroup.add(tube);
      for (const xCap of [-tubeLen * 0.5 + 0.04, tubeLen * 0.5 - 0.04]) {
        const sleeve = new THREE4.Mesh(
          new THREE4.CylinderGeometry(sleeveR, sleeveR, 0.125, 24),
          this.satinCharcoalMat
        );
        sleeve.rotation.z = Math.PI * 0.5;
        sleeve.position.set(xCap, yOff, 0);
        rightGroup.add(sleeve);
      }
    }
    for (const xS of [-tubeLen * 0.5 + 0.052, tubeLen * 0.5 - 0.052]) {
      for (const zLeg of [-sleeveR - 18e-4, sleeveR + 18e-4]) {
        const leg = new THREE4.Mesh(
          new THREE4.BoxGeometry(0.014, 0.148, 32e-4),
          this.satinCharcoalMat
        );
        leg.position.set(xS, 0, zLeg);
        rightGroup.add(leg);
      }
      for (const yArc of [-0.062, 0.062]) {
        const arc = new THREE4.Mesh(
          new THREE4.CylinderGeometry(
            sleeveR + 34e-4,
            sleeveR + 34e-4,
            0.014,
            20,
            1,
            true,
            yArc > 0 ? -Math.PI * 0.5 : Math.PI * 0.5,
            Math.PI
          ),
          this.satinCharcoalMat
        );
        arc.rotation.z = Math.PI * 0.5;
        arc.position.set(xS, yArc, 0);
        rightGroup.add(arc);
      }
      const botScrew = new THREE4.Mesh(
        new THREE4.CylinderGeometry(45e-4, 45e-4, 6e-3, 12),
        this.matteBlackAnodizedMat
      );
      botScrew.position.set(xS, -0.062 - sleeveR - 4e-3, 0);
      rightGroup.add(botScrew);
      this.addCableWithBarrelGripper(rightGroup, xS, 0.062 + sleeveR + 0.014, 0, dropLen + 0.14);
    }
    group.add(rightGroup);
  }
  // ===========================================================================
  // #08 — STAGGERED COUPLER-SLEEVE OPAL TUBES & BRAIDED CLOTH CORD (b46721)
  // ===========================================================================
  buildCoupledSleeveBraidedTubes(group, dropLen, makeEmit) {
    const opalMat = makeEmit(16776696, 16771528, 2.75, 0.17);
    const tubeR = 0.0175;
    const sleeveR = 0.0205;
    {
      const y = 0.095;
      const z = -0.15;
      const t = new THREE4.Mesh(new THREE4.CylinderGeometry(tubeR, tubeR, 0.78, 28), opalMat);
      t.rotation.z = Math.PI * 0.5;
      t.position.set(-0.26, y, z);
      group.add(t);
      const endCap = new THREE4.Mesh(
        new THREE4.CylinderGeometry(sleeveR, sleeveR, 0.115, 28),
        this.satinCharcoalMat
      );
      endCap.rotation.z = Math.PI * 0.5;
      endCap.position.set(0.13, y, z);
      group.add(endCap);
      const stem = new THREE4.Mesh(
        new THREE4.CylinderGeometry(24e-4, 24e-4, dropLen, 10),
        this.matteBlackAnodizedMat
      );
      stem.position.set(0.125, y + sleeveR + dropLen * 0.5, z);
      group.add(stem);
    }
    {
      const y = 0.01;
      const z = 0;
      const tFull = new THREE4.Mesh(new THREE4.CylinderGeometry(tubeR, tubeR, 1.38, 28), opalMat);
      tFull.rotation.z = Math.PI * 0.5;
      tFull.position.set(0.02, y, z);
      group.add(tFull);
      const couplerOuter = new THREE4.Mesh(
        new THREE4.CylinderGeometry(sleeveR, sleeveR, 0.135, 32, 1, true),
        this.satinCharcoalMat
      );
      couplerOuter.rotation.z = Math.PI * 0.5;
      couplerOuter.position.set(-0.03, y, z);
      group.add(couplerOuter);
      for (const xRim of [-0.03 - 0.0675, -0.03 + 0.0675]) {
        const rimRing = new THREE4.Mesh(
          new THREE4.RingGeometry(tubeR * 1.01, sleeveR, 32),
          this.satinCharcoalMat
        );
        rimRing.rotation.y = xRim > -0.03 ? Math.PI * 0.5 : -Math.PI * 0.5;
        rimRing.position.set(xRim, y, z);
        group.add(rimRing);
      }
      const stem = new THREE4.Mesh(
        new THREE4.CylinderGeometry(24e-4, 24e-4, dropLen + 0.085, 10),
        this.matteBlackAnodizedMat
      );
      stem.position.set(-0.03, y + sleeveR + (dropLen + 0.085) * 0.5, z);
      group.add(stem);
    }
    {
      const y = -0.085;
      const z = 0.15;
      const t = new THREE4.Mesh(new THREE4.CylinderGeometry(tubeR, tubeR, 0.96, 28), opalMat);
      t.rotation.z = Math.PI * 0.5;
      t.position.set(-0.22, y, z);
      group.add(t);
      const endCap = new THREE4.Mesh(
        new THREE4.CylinderGeometry(sleeveR, sleeveR, 0.12, 32),
        this.satinCharcoalMat
      );
      endCap.rotation.z = Math.PI * 0.5;
      endCap.position.set(0.26, y, z);
      group.add(endCap);
      const grommet = new THREE4.Mesh(
        new THREE4.CylinderGeometry(55e-4, 65e-4, 0.012, 16),
        this.matteBlackAnodizedMat
      );
      grommet.rotation.z = Math.PI * 0.5;
      grommet.position.set(0.324, y, z);
      group.add(grommet);
      const stem = new THREE4.Mesh(
        new THREE4.CylinderGeometry(24e-4, 24e-4, dropLen + 0.18, 10),
        this.matteBlackAnodizedMat
      );
      stem.position.set(0.255, y + sleeveR + (dropLen + 0.18) * 0.5, z);
      group.add(stem);
      const cordCurve = new THREE4.CatmullRomCurve3([
        new THREE4.Vector3(0.326, y, z),
        new THREE4.Vector3(0.415, y + 0.045, z - 0.01),
        new THREE4.Vector3(0.445, y + 0.21, z - 0.03),
        new THREE4.Vector3(0.39, y + 0.46, z - 0.02),
        new THREE4.Vector3(0.31, y + sleeveR + dropLen + 0.18, z)
      ]);
      const cordGeo = new THREE4.TubeGeometry(cordCurve, 44, 42e-4, 12, false);
      const cordMesh = new THREE4.Mesh(cordGeo, this.braidedBlackCordMat);
      group.add(cordMesh);
    }
  }
  // ===========================================================================
  // #09 — WOVEN COBALT-BLUE WEBBING-STRAP T-CYLINDER SPOTLIGHTS (e2f460)
  // ===========================================================================
  buildCobaltStrapTSpotlights(group, dropLen, makeEmit) {
    const configs = [
      { pos: new THREE4.Vector3(-0.145, 0.06, 0.02), tiltZ: 0, strapDrop: dropLen },
      { pos: new THREE4.Vector3(0.145, -0.055, -0.02), tiltZ: -0.58, strapDrop: dropLen + 0.115 }
    ];
    const cobLensMat = makeEmit(16775658, 16767908, 3.2, 0.16);
    for (const cfg of configs) {
      const unit = new THREE4.Group();
      unit.position.copy(cfg.pos);
      const bodyPivot = new THREE4.Group();
      bodyPivot.rotation.z = cfg.tiltZ;
      const snootR = 0.033;
      const snootH = 0.205;
      const snootOuter = new THREE4.Mesh(
        new THREE4.CylinderGeometry(snootR, snootR, snootH, 32, 1, true),
        this.cobaltPowderMat
      );
      snootOuter.position.set(-0.048, -0.022, 0);
      bodyPivot.add(snootOuter);
      const topCap = new THREE4.Mesh(
        new THREE4.CylinderGeometry(snootR, snootR, 6e-3, 32),
        this.cobaltPowderMat
      );
      topCap.position.set(-0.048, snootH * 0.5 - 0.022, 0);
      bodyPivot.add(topCap);
      const botLip = new THREE4.Mesh(
        new THREE4.RingGeometry(snootR * 0.84, snootR, 32),
        this.cobaltPowderMat
      );
      botLip.rotation.x = Math.PI * 0.5;
      botLip.position.set(-0.048, -snootH * 0.5 - 0.022, 0);
      bodyPivot.add(botLip);
      const innerBaffle = new THREE4.Mesh(
        new THREE4.CylinderGeometry(snootR * 0.85, snootR * 0.85, 0.065, 28, 1, true),
        new THREE4.MeshStandardMaterial({ color: 860520, roughness: 0.65, side: THREE4.BackSide })
      );
      innerBaffle.position.set(-0.048, -snootH * 0.5 + 0.011, 0);
      bodyPivot.add(innerBaffle);
      const emitterDisc = new THREE4.Mesh(
        new THREE4.CircleGeometry(snootR * 0.72, 28),
        cobLensMat
      );
      emitterDisc.rotation.x = Math.PI * 0.5;
      emitterDisc.position.set(-0.048, -snootH * 0.5 + 0.038, 0);
      bodyPivot.add(emitterDisc);
      const neckR = 0.0165;
      const neck = new THREE4.Mesh(
        new THREE4.CylinderGeometry(neckR, neckR, 0.068, 24),
        this.cobaltPowderMat
      );
      neck.rotation.z = Math.PI * 0.5;
      neck.position.set(0, 0, 0);
      bodyPivot.add(neck);
      const rearPuck = new THREE4.Mesh(
        new THREE4.CylinderGeometry(0.027, 0.027, 0.03, 28),
        this.cobaltPowderMat
      );
      rearPuck.rotation.z = Math.PI * 0.5;
      rearPuck.position.set(0.046, 0, 0);
      bodyPivot.add(rearPuck);
      unit.add(bodyPivot);
      const strapW = 0.028;
      const strapT = 24e-4;
      const loopShape = new THREE4.Shape();
      const rIn = neckR + 5e-4;
      const rOut = rIn + strapT;
      loopShape.moveTo(-strapT * 0.5, 0.042);
      loopShape.absarc(0, 0, rOut, Math.PI * 0.72, -Math.PI * 0.72, true);
      loopShape.lineTo(strapT * 0.5, 0.042);
      loopShape.lineTo(strapT * 0.4, 0.042);
      loopShape.absarc(0, 0, rIn, -Math.PI * 0.72, Math.PI * 0.72, false);
      loopShape.closePath();
      const loopGeo = new THREE4.ExtrudeGeometry(loopShape, {
        depth: strapW,
        bevelEnabled: false
      });
      loopGeo.rotateY(Math.PI * 0.5);
      loopGeo.translate(-strapW * 0.5 + 3e-3, 0, 0);
      const strapLoop = new THREE4.Mesh(loopGeo, this.cobaltWebbingMat);
      strapLoop.rotation.z = cfg.tiltZ;
      unit.add(strapLoop);
      const stitchBar = new THREE4.Mesh(
        new THREE4.BoxGeometry(strapW + 2e-3, 0.012, 75e-4),
        this.cobaltWebbingMat
      );
      stitchBar.position.set(3e-3, 0.038, 0);
      unit.add(stitchBar);
      const vertStrap = new THREE4.Mesh(
        new THREE4.BoxGeometry(strapW, cfg.strapDrop, strapT * 1.4),
        this.cobaltWebbingMat
      );
      vertStrap.position.set(3e-3, 0.042 + cfg.strapDrop * 0.5, 0);
      unit.add(vertStrap);
      const whiteCurve = new THREE4.CatmullRomCurve3([
        new THREE4.Vector3(-0.022 * Math.cos(cfg.tiltZ), 0.02, 6e-3),
        new THREE4.Vector3(-0.036, 0.12, 0.018),
        new THREE4.Vector3(-0.018, 0.32, 0.012),
        new THREE4.Vector3(-0.026, 0.042 + cfg.strapDrop, 4e-3)
      ]);
      const whiteCord = new THREE4.Mesh(
        new THREE4.TubeGeometry(whiteCurve, 36, 24e-4, 10, false),
        this.whiteCordMat
      );
      unit.add(whiteCord);
      group.add(unit);
    }
  }
  // ===========================================================================
  // #10 — MATTE-BLACK BENT FLAT-BAR STIRRUP & BRAIDED CORD SPOTLIGHT (923b05)
  // ===========================================================================
  buildFlatBarStirrupSpotlight(group, dropLen, makeEmit) {
    const barW = 0.019;
    const barT = 38e-4;
    const bracketPts = [
      new THREE4.Vector2(-0.018, 0.165),
      new THREE4.Vector2(0.056, 0.165),
      new THREE4.Vector2(0.064, 0.157),
      new THREE4.Vector2(0.064, -0.105),
      new THREE4.Vector2(0.056, -0.114),
      new THREE4.Vector2(-0.012, -0.114)
    ];
    const s = new THREE4.Shape();
    s.moveTo(bracketPts[0].x, bracketPts[0].y);
    for (let i = 1; i < bracketPts.length; i++) s.lineTo(bracketPts[i].x, bracketPts[i].y);
    s.lineTo(-0.012, -0.114 + barT);
    s.lineTo(0.064 - barT, -0.114 + barT);
    s.lineTo(0.064 - barT, 0.165 - barT);
    s.lineTo(-0.018, 0.165 - barT);
    s.closePath();
    const bracketGeo = new THREE4.ExtrudeGeometry(s, {
      depth: barW,
      bevelEnabled: true,
      bevelThickness: 7e-4,
      bevelSize: 7e-4,
      bevelSegments: 2
    });
    bracketGeo.translate(0, 0, -barW * 0.5);
    const bracket = new THREE4.Mesh(bracketGeo, this.matteBlackAnodizedMat);
    group.add(bracket);
    const topGrommet = new THREE4.Mesh(
      new THREE4.CylinderGeometry(68e-4, 68e-4, 0.012, 16),
      this.satinCharcoalMat
    );
    topGrommet.position.set(2e-3, 0.165, 0);
    group.add(topGrommet);
    const canPivot = new THREE4.Group();
    canPivot.position.set(-0.018, -0.072, 0);
    canPivot.rotation.z = -0.5;
    const cupR = 0.039;
    const cupH = 0.088;
    const cupShell = new THREE4.Mesh(
      new THREE4.CylinderGeometry(cupR, cupR, cupH, 32, 1, true),
      this.matteBlackAnodizedMat
    );
    canPivot.add(cupShell);
    const rearFlange = new THREE4.Mesh(
      new THREE4.CylinderGeometry(cupR + 65e-4, cupR + 65e-4, 0.014, 32),
      this.matteBlackAnodizedMat
    );
    rearFlange.position.y = cupH * 0.5 - 5e-3;
    canPivot.add(rearFlange);
    const frontRing = new THREE4.Mesh(
      new THREE4.RingGeometry(cupR * 0.72, cupR, 32),
      this.matteBlackAnodizedMat
    );
    frontRing.rotation.x = Math.PI * 0.5;
    frontRing.position.y = -cupH * 0.5;
    canPivot.add(frontRing);
    const innerRim = new THREE4.Mesh(
      new THREE4.CylinderGeometry(cupR * 0.74, cupR * 0.74, 0.018, 28, 1, true),
      new THREE4.MeshStandardMaterial({ color: 1118741, roughness: 0.55, side: THREE4.BackSide })
    );
    innerRim.position.y = -cupH * 0.5 + 9e-3;
    canPivot.add(innerRim);
    const cobLens = new THREE4.Mesh(
      new THREE4.CircleGeometry(cupR * 0.73, 32),
      makeEmit(16775920, 16769716, 3.1, 0.2)
    );
    cobLens.rotation.x = Math.PI * 0.5;
    cobLens.position.y = -cupH * 0.5 + 0.016;
    canPivot.add(cobLens);
    const rearGrommet = new THREE4.Mesh(
      new THREE4.CylinderGeometry(6e-3, 7e-3, 0.012, 16),
      this.satinCharcoalMat
    );
    rearGrommet.position.y = cupH * 0.5 + 5e-3;
    canPivot.add(rearGrommet);
    group.add(canPivot);
    const upperCord = new THREE4.Mesh(
      new THREE4.CylinderGeometry(38e-4, 38e-4, dropLen, 12),
      this.braidedBlackCordMat
    );
    upperCord.position.set(2e-3, 0.165 + dropLen * 0.5, 0);
    group.add(upperCord);
    const slackCurve = new THREE4.CatmullRomCurve3([
      new THREE4.Vector3(2e-3, 0.162, 0),
      new THREE4.Vector3(4e-3, 0.095, 4e-3),
      new THREE4.Vector3(0.026, 0.032, 8e-3),
      new THREE4.Vector3(0.018, -0.016, 4e-3),
      new THREE4.Vector3(
        -0.018 + Math.sin(0.5) * (cupH * 0.5 + 6e-3),
        -0.072 + Math.cos(0.5) * (cupH * 0.5 + 6e-3),
        0
      )
    ]);
    const slackCord = new THREE4.Mesh(
      new THREE4.TubeGeometry(slackCurve, 40, 39e-4, 12, false),
      this.braidedBlackCordMat
    );
    group.add(slackCord);
  }
  // ===========================================================================
  // #11 — RECESSED GEOMETRIC INTERSECTING-TRIANGLE CEILING MATRIX (3abae1)
  // ===========================================================================
  buildGeometricTriangleCeilingMatrix(group, makeEmit) {
    const w = 2.24;
    const d = 1.48;
    const ceilingDeck = new THREE4.Mesh(
      new THREE4.BoxGeometry(w, 0.036, d),
      new THREE4.MeshStandardMaterial({ color: 1184792, roughness: 0.72, metalness: 0.25 })
    );
    ceilingDeck.position.y = 0.14;
    group.add(ceilingDeck);
    const stripMat = makeEmit(16777215, 15791871, 3.15, 0.16);
    const addLinearChannel = (x1, z1, x2, z2) => {
      const dx = x2 - x1;
      const dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      const yaw = Math.atan2(dx, dz);
      const chan = new THREE4.Group();
      chan.position.set((x1 + x2) * 0.5, 0.121, (z1 + z2) * 0.5);
      chan.rotation.y = yaw;
      const bezel = new THREE4.Mesh(
        new THREE4.BoxGeometry(0.034, 0.018, len + 0.012),
        this.satinCharcoalMat
      );
      chan.add(bezel);
      const lens = new THREE4.Mesh(new THREE4.BoxGeometry(0.022, 8e-3, len + 6e-3), stripMat);
      lens.position.y = -7e-3;
      chan.add(lens);
      group.add(chan);
    };
    const segments = [
      // Outer framing chevrons & long longitudinal spines
      [-1.02, -0.64, 1.02, -0.64],
      [-1.02, 0.64, 1.02, 0.64],
      // Giant intersecting X-triangles
      [-1.02, -0.64, 0.18, 0.64],
      [-1.02, 0.64, 0.18, -0.64],
      [-0.18, -0.64, 1.02, 0.64],
      [-0.18, 0.64, 1.02, -0.64],
      // Nested acute inner triangles & cross-ties
      [-1.02, -0.64, -1.02, 0.64],
      [1.02, -0.64, 1.02, 0.64],
      [-0.42, -0.64, -0.42, 0.64],
      [0.42, -0.64, 0.42, 0.64],
      [-1.02, 0, 0.42, -0.64],
      [-1.02, 0, 0.42, 0.64],
      [1.02, 0, -0.42, -0.64],
      [1.02, 0, -0.42, 0.64]
    ];
    for (const [x1, z1, x2, z2] of segments) {
      addLinearChannel(x1, z1, x2, z2);
    }
  }
  // ===========================================================================
  // #12 — SUSPENDED HEXAGONAL HONEYCOMB Y-HUB LED GRID (57c98a)
  // ===========================================================================
  buildHexagonalHoneycombLedGrid(group, dropLen, makeEmit) {
    const R = 0.34;
    const hexCenters = [
      [0, 0],
      [R * 1.5, R * Math.sqrt(3) * 0.5],
      [R * 1.5, -R * Math.sqrt(3) * 0.5],
      [-R * 1.5, R * Math.sqrt(3) * 0.5],
      [-R * 1.5, -R * Math.sqrt(3) * 0.5]
    ];
    const edgeMap = /* @__PURE__ */ new Map();
    const vertexMap = /* @__PURE__ */ new Map();
    const snapKey = (x, z) => `${Math.round(x * 200)}_${Math.round(z * 200)}`;
    for (const [cx, cz] of hexCenters) {
      const pts = [];
      for (let k = 0; k < 6; k++) {
        const ang = k / 6 * Math.PI * 2;
        const vx = cx + Math.cos(ang) * R;
        const vz = cz + Math.sin(ang) * R;
        pts.push([vx, vz]);
        vertexMap.set(snapKey(vx, vz), [vx, vz]);
      }
      for (let k = 0; k < 6; k++) {
        const [x1, z1] = pts[k];
        const [x2, z2] = pts[(k + 1) % 6];
        const k1 = snapKey(x1, z1);
        const k2 = snapKey(x2, z2);
        const ek = k1 < k2 ? `${k1}|${k2}` : `${k2}|${k1}`;
        if (!edgeMap.has(ek)) edgeMap.set(ek, [x1, z1, x2, z2]);
      }
    }
    for (const [sx, sz, ang] of [
      [R, 0, 0],
      [-R, 0, Math.PI],
      [R * 1.5 + R * 0.5, R * Math.sqrt(3), Math.PI / 3],
      [-R * 1.5 - R * 0.5, -R * Math.sqrt(3), -Math.PI * (2 / 3)]
    ]) {
      const ex = sx + Math.cos(ang) * R * 0.72;
      const ez = sz + Math.sin(ang) * R * 0.72;
      edgeMap.set(`spur_${sx}_${sz}`, [sx, sz, ex, ez]);
    }
    const diffuserMat = makeEmit(16777215, 15988991, 2.8, 0.18);
    for (const [, [x1, z1, x2, z2]] of edgeMap) {
      const dx = x2 - x1;
      const dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      const yaw = Math.atan2(dx, dz);
      const seg = new THREE4.Group();
      seg.position.set((x1 + x2) * 0.5, 0, (z1 + z2) * 0.5);
      seg.rotation.y = yaw;
      const topSpine = new THREE4.Mesh(
        new THREE4.BoxGeometry(0.026, 0.012, len - 0.016),
        this.matteBlackAnodizedMat
      );
      topSpine.position.y = 0.016;
      seg.add(topSpine);
      const glowBar = new THREE4.Mesh(
        new THREE4.BoxGeometry(0.025, 0.026, len - 0.016),
        diffuserMat
      );
      glowBar.position.y = -3e-3;
      seg.add(glowBar);
      group.add(seg);
    }
    let vIdx = 0;
    for (const [, [vx, vz]] of vertexMap) {
      const hubTop = new THREE4.Mesh(
        new THREE4.CylinderGeometry(0.019, 0.019, 0.013, 6),
        this.matteBlackAnodizedMat
      );
      hubTop.position.set(vx, 0.016, vz);
      group.add(hubTop);
      const hubGlow = new THREE4.Mesh(
        new THREE4.CylinderGeometry(0.018, 0.018, 0.026, 6),
        diffuserMat
      );
      hubGlow.position.set(vx, -3e-3, vz);
      group.add(hubGlow);
      if (vIdx % 3 === 0) {
        this.addCableWithBarrelGripper(group, vx, 0.028, vz, dropLen);
      }
      vIdx++;
    }
  }
  // ===========================================================================
  // #13 — TRACK-MOUNTED COB SPOTLIGHT WITH 60-30-0-30 COLLAR & WAFFLE CONE (3d90cd)
  // ===========================================================================
  buildTrackMountedCobSpotlight(group, makeEmit) {
    const trackLen = 0.56;
    const trackShape = new THREE4.Shape();
    trackShape.moveTo(-0.019, 0.255);
    trackShape.lineTo(0.019, 0.255);
    trackShape.lineTo(0.019, 0.214);
    trackShape.lineTo(9e-3, 0.214);
    trackShape.lineTo(9e-3, 0.224);
    trackShape.lineTo(0.014, 0.224);
    trackShape.lineTo(0.014, 0.248);
    trackShape.lineTo(-0.014, 0.248);
    trackShape.lineTo(-0.014, 0.224);
    trackShape.lineTo(-9e-3, 0.224);
    trackShape.lineTo(-9e-3, 0.214);
    trackShape.lineTo(-0.019, 0.214);
    trackShape.closePath();
    const trackGeo = new THREE4.ExtrudeGeometry(trackShape, {
      depth: trackLen,
      bevelEnabled: false
    });
    trackGeo.rotateY(Math.PI * 0.5);
    trackGeo.translate(-trackLen * 0.5, 0, 0);
    const trackRail = new THREE4.Mesh(trackGeo, this.matteBlackAnodizedMat);
    group.add(trackRail);
    for (const zBus of [-0.0125, 0.0125]) {
      const bus = new THREE4.Mesh(
        new THREE4.BoxGeometry(trackLen - 0.01, 4e-3, 2e-3),
        this.copperBusMat
      );
      bus.position.set(0, 0.236, zBus);
      group.add(bus);
    }
    for (const xCap of [-trackLen * 0.5, trackLen * 0.5]) {
      const cap = new THREE4.Mesh(
        new THREE4.BoxGeometry(6e-3, 0.043, 0.039),
        this.satinCharcoalMat
      );
      cap.position.set(xCap, 0.2345, 0);
      group.add(cap);
    }
    const driverBox = new THREE4.Mesh(
      new THREE4.BoxGeometry(0.168, 0.042, 0.038),
      this.matteBlackAnodizedMat
    );
    driverBox.position.set(0.015, 0.191, 0);
    group.add(driverBox);
    const specPlane = new THREE4.Mesh(
      new THREE4.PlaneGeometry(0.148, 0.032),
      new THREE4.MeshStandardMaterial({
        map: this.driverSpecMap,
        roughness: 0.42,
        metalness: 0.35
      })
    );
    specPlane.position.set(0.015, 0.191, 0.0194);
    group.add(specPlane);
    const lockTab = new THREE4.Mesh(
      new THREE4.BoxGeometry(0.022, 0.012, 0.044),
      this.satinCharcoalMat
    );
    lockTab.position.set(-0.052, 0.208, 0);
    group.add(lockTab);
    const collarMat = new THREE4.MeshStandardMaterial({
      map: this.degreeCollarMap,
      roughness: 0.38,
      metalness: 0.58
    });
    const degreeCollar = new THREE4.Mesh(
      new THREE4.CylinderGeometry(0.0175, 0.0175, 0.03, 32),
      collarMat
    );
    degreeCollar.position.set(-0.01, 0.155, 0);
    degreeCollar.rotation.y = -0.35;
    group.add(degreeCollar);
    const yokeBridge = new THREE4.Mesh(
      new THREE4.BoxGeometry(0.028, 0.014, 0.074),
      this.matteBlackAnodizedMat
    );
    yokeBridge.position.set(-0.01, 0.134, -0.028);
    group.add(yokeBridge);
    const yokeArm = new THREE4.Mesh(
      new THREE4.BoxGeometry(0.028, 0.152, 0.012),
      this.matteBlackAnodizedMat
    );
    yokeArm.position.set(-0.01, 0.062, -0.062);
    group.add(yokeArm);
    const hingeDisc = new THREE4.Mesh(
      new THREE4.CylinderGeometry(0.016, 0.016, 0.016, 24),
      this.satinCharcoalMat
    );
    hingeDisc.rotation.x = Math.PI * 0.5;
    hingeDisc.position.set(-0.01, -4e-3, -0.062);
    group.add(hingeDisc);
    const spotPivot = new THREE4.Group();
    spotPivot.position.set(-0.01, -4e-3, 0);
    spotPivot.rotation.order = "YXZ";
    spotPivot.rotation.z = 0.56;
    spotPivot.rotation.y = -0.5;
    const canR = 0.054;
    const canH = 0.168;
    const outerCan = new THREE4.Mesh(
      new THREE4.CylinderGeometry(canR, canR, canH, 40, 1, true),
      this.matteBlackAnodizedMat
    );
    spotPivot.add(outerCan);
    const rearCap = new THREE4.Mesh(
      new THREE4.CylinderGeometry(canR, canR * 0.96, 0.016, 40),
      this.matteBlackAnodizedMat
    );
    rearCap.position.y = canH * 0.5 + 6e-3;
    spotPivot.add(rearCap);
    const frontRim = new THREE4.Mesh(
      new THREE4.RingGeometry(canR * 0.84, canR, 40),
      this.matteBlackAnodizedMat
    );
    frontRim.rotation.x = Math.PI * 0.5;
    frontRim.position.y = -canH * 0.5;
    spotPivot.add(frontRim);
    const blackSnoot = new THREE4.Mesh(
      new THREE4.CylinderGeometry(canR * 0.85, canR * 0.85, 0.036, 40, 1, true),
      new THREE4.MeshStandardMaterial({ color: 921620, roughness: 0.6, side: THREE4.BackSide })
    );
    blackSnoot.position.y = -canH * 0.5 + 0.018;
    spotPivot.add(blackSnoot);
    const reflPts = [];
    for (let i = 0; i <= 8; i++) {
      const u = i / 8;
      const r = THREE4.MathUtils.lerp(0.016, canR * 0.845, Math.pow(u, 0.76));
      const y = THREE4.MathUtils.lerp(-6e-3, -canH * 0.5 + 0.035, u);
      reflPts.push(new THREE4.Vector2(r, y));
    }
    const reflGeo = new THREE4.LatheGeometry(reflPts, 28);
    const reflector = new THREE4.Mesh(reflGeo, this.facetedMirrorMat);
    spotPivot.add(reflector);
    const cobHolder = new THREE4.Mesh(
      new THREE4.BoxGeometry(0.026, 4e-3, 0.026),
      new THREE4.MeshStandardMaterial({ color: 16053752, roughness: 0.35 })
    );
    cobHolder.position.y = -4e-3;
    spotPivot.add(cobHolder);
    const cobDieMat = makeEmit(16764736, 16764998, 3.4, 0.22, {
      map: this.cobChipMap
    });
    const cobDie = new THREE4.Mesh(new THREE4.CircleGeometry(0.013, 28), cobDieMat);
    cobDie.rotation.x = Math.PI * 0.5;
    cobDie.position.y = -65e-4;
    spotPivot.add(cobDie);
    const clearLens = new THREE4.Mesh(
      new THREE4.CircleGeometry(canR * 0.84, 32),
      this.clearLensGlassMat
    );
    clearLens.rotation.x = Math.PI * 0.5;
    clearLens.position.y = -canH * 0.5 + 0.032;
    spotPivot.add(clearLens);
    group.add(spotPivot);
  }
  // ===========================================================================
  // #14 — EXPOSED GALVANIZED U-STIRRUP INDUSTRIAL DOWNLIGHT (d956b0)
  // ===========================================================================
  buildGalvanizedStirrupDownlight(group, dropLen, makeEmit) {
    const uHalfW = 0.098;
    const uTopY = 0.145;
    const uBotY = -0.068;
    const sheetT = 36e-4;
    const strapDepth = 0.044;
    const rodLen = Math.max(0.32, dropLen * 0.55);
    const threadedRod = new THREE4.Mesh(
      new THREE4.CylinderGeometry(65e-4, 65e-4, rodLen, 20),
      this.threadedSteelMat
    );
    threadedRod.position.set(0, uTopY + rodLen * 0.5 - 0.015, 0);
    group.add(threadedRod);
    for (const yNut of [uTopY + 6e-3, uTopY - 0.011, uTopY + rodLen * 0.65]) {
      const washer = new THREE4.Mesh(
        new THREE4.CylinderGeometry(0.016, 0.016, 25e-4, 24),
        this.galvanizedSteelMat
      );
      washer.position.set(0, yNut - 5e-3, 0);
      group.add(washer);
      const hexNut = new THREE4.Mesh(
        new THREE4.CylinderGeometry(0.012, 0.012, 9e-3, 6),
        this.polishedChromeMat
      );
      hexNut.position.set(0, yNut, 0);
      group.add(hexNut);
    }
    const zipY = uTopY + 0.135;
    const zipBand = new THREE4.Mesh(
      new THREE4.TorusGeometry(0.0125, 22e-4, 8, 24),
      this.matteBlackAnodizedMat
    );
    zipBand.rotation.x = Math.PI * 0.5;
    zipBand.position.set(4e-3, zipY, 3e-3);
    group.add(zipBand);
    const zipPawl = new THREE4.Mesh(
      new THREE4.BoxGeometry(65e-4, 65e-4, 7e-3),
      this.matteBlackAnodizedMat
    );
    zipPawl.position.set(0.015, zipY, 5e-3);
    group.add(zipPawl);
    const stirrupShape = new THREE4.Shape();
    stirrupShape.moveTo(-uHalfW - sheetT, uBotY);
    stirrupShape.lineTo(-uHalfW - sheetT, uTopY);
    stirrupShape.lineTo(uHalfW + sheetT, uTopY);
    stirrupShape.lineTo(uHalfW + sheetT, uBotY);
    stirrupShape.lineTo(uHalfW, uBotY);
    stirrupShape.lineTo(uHalfW, uTopY - sheetT);
    stirrupShape.lineTo(-uHalfW, uTopY - sheetT);
    stirrupShape.lineTo(-uHalfW, uBotY);
    stirrupShape.closePath();
    const stirrupGeo = new THREE4.ExtrudeGeometry(stirrupShape, {
      depth: strapDepth,
      bevelEnabled: true,
      bevelThickness: 7e-4,
      bevelSize: 7e-4,
      bevelSegments: 2
    });
    stirrupGeo.translate(0, 0, -strapDepth * 0.5);
    const stirrup = new THREE4.Mesh(stirrupGeo, this.galvanizedSteelMat);
    group.add(stirrup);
    for (const sign of [-1, 1]) {
      const slotDark = new THREE4.Mesh(
        new THREE4.BoxGeometry(5e-3, 0.068, 0.014),
        this.matteBlackAnodizedMat
      );
      slotDark.position.set(sign * (uHalfW + sheetT * 0.5), 0.045, 0);
      group.add(slotDark);
      const clipBracket = new THREE4.Mesh(
        new THREE4.BoxGeometry(0.028, 0.036, 0.026),
        this.galvanizedSteelMat
      );
      clipBracket.position.set(sign * (uHalfW + 0.016), -0.042, 0);
      clipBracket.rotation.z = -sign * 0.34;
      group.add(clipBracket);
      const springCoil = new THREE4.Mesh(
        new THREE4.CylinderGeometry(7e-3, 7e-3, 0.028, 14),
        this.polishedChromeMat
      );
      springCoil.rotation.x = Math.PI * 0.5;
      springCoil.position.set(sign * (uHalfW + 0.022), -0.052, 0);
      group.add(springCoil);
    }
    const driverBox = new THREE4.Mesh(
      new THREE4.BoxGeometry(0.118, 0.038, 0.064),
      this.galvanizedSteelMat
    );
    driverBox.position.set(0.014, uTopY + 0.019, 0.014);
    group.add(driverBox);
    const nameplate = new THREE4.Mesh(
      new THREE4.PlaneGeometry(0.098, 0.028),
      new THREE4.MeshStandardMaterial({
        map: this.ballastNameplateMap,
        roughness: 0.4,
        metalness: 0.25
      })
    );
    nameplate.position.set(0.014, uTopY + 0.019, 0.0465);
    group.add(nameplate);
    for (let k = 0; k < 2; k++) {
      const off = k === 0 ? -4e-3 : 5e-3;
      const leadCurve = new THREE4.CatmullRomCurve3([
        new THREE4.Vector3(8e-3 + off, uTopY + rodLen, 4e-3 + off * 0.5),
        new THREE4.Vector3(9e-3 + off, zipY, 6e-3),
        new THREE4.Vector3(0.038 + off * 2.5, uTopY + 0.072, 0.016 + off),
        new THREE4.Vector3(0.042 + k * 0.018, uTopY + 0.038, 0.018)
      ]);
      const lead = new THREE4.Mesh(
        new THREE4.TubeGeometry(leadCurve, 28, 36e-4, 10, false),
        this.greyLeadCableMat
      );
      group.add(lead);
    }
    const outerFlangeR = 0.132;
    const throatR = 0.056;
    const canHousing = new THREE4.Mesh(
      new THREE4.CylinderGeometry(0.094, 0.098, 0.078, 40),
      this.matteBlackAnodizedMat
    );
    canHousing.position.y = -0.046;
    group.add(canHousing);
    const trimFlange = new THREE4.Mesh(
      new THREE4.CylinderGeometry(outerFlangeR, outerFlangeR, 0.011, 48, 1, true),
      this.matteBlackAnodizedMat
    );
    trimFlange.position.y = -0.095;
    group.add(trimFlange);
    const trimRing = new THREE4.Mesh(
      new THREE4.RingGeometry(0.104, outerFlangeR, 48),
      this.matteBlackAnodizedMat
    );
    trimRing.rotation.x = Math.PI * 0.5;
    trimRing.position.y = -0.1005;
    group.add(trimRing);
    const trimTopRing = new THREE4.Mesh(
      new THREE4.RingGeometry(0.094, outerFlangeR, 48),
      this.matteBlackAnodizedMat
    );
    trimTopRing.rotation.x = -Math.PI * 0.5;
    trimTopRing.position.y = -0.0895;
    group.add(trimTopRing);
    const baffleCone = new THREE4.Mesh(
      new THREE4.CylinderGeometry(throatR, 0.105, 0.068, 48, 1, true),
      new THREE4.MeshStandardMaterial({
        color: 1382171,
        roughness: 0.48,
        metalness: 0.45,
        side: THREE4.DoubleSide
      })
    );
    baffleCone.position.y = -0.066;
    group.add(baffleCone);
    const sbPatch = new THREE4.Mesh(
      new THREE4.CylinderGeometry(
        0.078,
        0.086,
        0.016,
        16,
        1,
        true,
        Math.PI - 0.16,
        0.32
      ),
      new THREE4.MeshStandardMaterial({
        map: this.sbStickerMap,
        roughness: 0.35,
        side: THREE4.BackSide
      })
    );
    sbPatch.position.y = -0.068;
    group.add(sbPatch);
    const domeEmitter = new THREE4.Mesh(
      new THREE4.SphereGeometry(throatR * 0.96, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.55),
      makeEmit(16775920, 16770232, 2.95, 0.22)
    );
    domeEmitter.rotation.x = Math.PI;
    domeEmitter.position.y = -0.031;
    group.add(domeEmitter);
  }
  // ===========================================================================
  // #15 — SPUN-METAL RLM INDUSTRIAL BARN DOME PENDANT (b69ecb)
  // ===========================================================================
  buildSpunRlmBarnDomePendant(group, dropLen, makeEmit) {
    const stemLen = Math.max(0.28, dropLen * 0.52);
    const canopyY = 0.15 + stemLen;
    const canopy = new THREE4.Mesh(
      new THREE4.CylinderGeometry(0.064, 0.066, 0.022, 36),
      this.matteBlackAnodizedMat
    );
    canopy.position.y = canopyY;
    group.add(canopy);
    for (const xScrew of [-0.044, 0.044]) {
      const screw = new THREE4.Mesh(
        new THREE4.SphereGeometry(52e-4, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
        this.polishedChromeMat
      );
      screw.rotation.x = Math.PI;
      screw.position.set(xScrew, canopyY - 0.011, 0.014);
      group.add(screw);
    }
    const stem = new THREE4.Mesh(
      new THREE4.CylinderGeometry(85e-4, 85e-4, stemLen, 20),
      this.matteBlackAnodizedMat
    );
    stem.position.y = 0.15 + stemLen * 0.5;
    group.add(stem);
    const outerDomePts = [
      new THREE4.Vector2(9e-3, 0.155),
      new THREE4.Vector2(0.021, 0.151),
      new THREE4.Vector2(0.021, 0.136),
      new THREE4.Vector2(0.028, 0.131),
      // Step 1
      new THREE4.Vector2(0.028, 0.116),
      new THREE4.Vector2(0.036, 0.109),
      // Step 2
      new THREE4.Vector2(0.036, 0.092),
      new THREE4.Vector2(0.048, 0.082),
      // Step 3 bell flare
      new THREE4.Vector2(0.072, 0.068),
      new THREE4.Vector2(0.118, 0.044),
      new THREE4.Vector2(0.162, 6e-3),
      new THREE4.Vector2(0.188, -0.042),
      new THREE4.Vector2(0.196, -0.072)
    ];
    const outerDomeGeo = new THREE4.LatheGeometry(outerDomePts, 48);
    const outerDome = new THREE4.Mesh(outerDomeGeo, this.matteBlackAnodizedMat);
    group.add(outerDome);
    const rimBead = new THREE4.Mesh(
      new THREE4.TorusGeometry(0.195, 42e-4, 14, 48),
      this.matteBlackAnodizedMat
    );
    rimBead.rotation.x = Math.PI * 0.5;
    rimBead.position.y = -0.072;
    group.add(rimBead);
    const innerPts = [
      new THREE4.Vector2(0.032, 0.082),
      new THREE4.Vector2(0.069, 0.064),
      new THREE4.Vector2(0.115, 0.04),
      new THREE4.Vector2(0.158, 3e-3),
      new THREE4.Vector2(0.184, -0.043),
      new THREE4.Vector2(0.192, -0.071)
    ];
    const creamMat = makeEmit(16244672, 16764832, 0.52, 0.28, {
      side: THREE4.BackSide
    });
    const innerReflector = new THREE4.Mesh(new THREE4.LatheGeometry(innerPts, 48), creamMat);
    group.add(innerReflector);
    const bulb = new THREE4.Mesh(
      new THREE4.SphereGeometry(0.036, 28, 20),
      makeEmit(16775920, 16766878, 3.1, 0.16)
    );
    bulb.position.y = 0.045;
    group.add(bulb);
  }
  // ===========================================================================
  // #16 — WALNUT RECTANGULAR HALO & V-SPREADER PENDANT (a80c0a)
  // ===========================================================================
  buildWalnutHaloSpreaderPendant(group, dropLen, makeEmit) {
    const frameW = 1.46;
    const frameD = 0.58;
    const railH = 0.038;
    const railT = 0.026;
    const frontBackGeo = new THREE4.BoxGeometry(frameW, railH, railT);
    for (const zSign of [-1, 1]) {
      const rail = new THREE4.Mesh(frontBackGeo, this.walnutWoodMat);
      rail.position.set(0, 0, zSign * (frameD * 0.5 - railT * 0.5));
      group.add(rail);
    }
    const leftRightGeo = new THREE4.BoxGeometry(railT, railH, frameD - railT * 2);
    for (const xSign of [-1, 1]) {
      const rail = new THREE4.Mesh(leftRightGeo, this.walnutWoodMat);
      rail.position.set(xSign * (frameW * 0.5 - railT * 0.5), 0, 0);
      group.add(rail);
    }
    const haloMat = makeEmit(16776437, 16769716, 2.85, 0.18);
    const dThick = 0.011;
    const inW = frameW - railT * 2;
    const inD = frameD - railT * 2;
    for (const zSign of [-1, 1]) {
      const strip = new THREE4.Mesh(
        new THREE4.BoxGeometry(inW, railH - 5e-3, dThick),
        haloMat
      );
      strip.position.set(0, -2e-3, zSign * (inD * 0.5 - dThick * 0.5));
      group.add(strip);
    }
    for (const xSign of [-1, 1]) {
      const strip = new THREE4.Mesh(
        new THREE4.BoxGeometry(dThick, railH - 5e-3, inD - dThick * 2),
        haloMat
      );
      strip.position.set(xSign * (inW * 0.5 - dThick * 0.5), -2e-3, 0);
      group.add(strip);
    }
    const spreadY = Math.max(0.28, dropLen * 0.42);
    const ceilY = Math.max(0.56, dropLen * 0.86);
    const spreadHalfX = 0.24;
    const spreaderBar = new THREE4.Mesh(
      new THREE4.BoxGeometry(spreadHalfX * 2 + 0.05, 0.024, 0.024),
      this.walnutWoodMat
    );
    spreaderBar.position.set(0, spreadY, 0);
    group.add(spreaderBar);
    const ceilingBox = new THREE4.Mesh(
      new THREE4.BoxGeometry(spreadHalfX * 2 + 0.12, 0.042, 0.088),
      this.walnutWoodMat
    );
    ceilingBox.position.set(0, ceilY, 0);
    group.add(ceilingBox);
    for (const xSign of [-1, 1]) {
      const sx = xSign * spreadHalfX;
      const upperCable = new THREE4.Mesh(
        new THREE4.CylinderGeometry(14e-4, 14e-4, ceilY - spreadY, 8),
        this.steelCableMat
      );
      upperCable.position.set(sx, (ceilY + spreadY) * 0.5, 0);
      group.add(upperCable);
      const ferruleTop = new THREE4.Mesh(
        new THREE4.CylinderGeometry(48e-4, 48e-4, 0.014, 12),
        this.brassFerruleMat
      );
      ferruleTop.position.set(sx, spreadY + 0.015, 0);
      group.add(ferruleTop);
      for (const zSign of [-1, 1]) {
        const ax = xSign * (frameW * 0.5 - 0.14);
        const ay = railH * 0.5;
        const az = zSign * (frameD * 0.5 - railT * 0.5);
        const pStart = new THREE4.Vector3(sx, spreadY - 0.01, zSign * 6e-3);
        const pEnd = new THREE4.Vector3(ax, ay + 6e-3, az);
        const stayLen = pStart.distanceTo(pEnd);
        const stayMid = pStart.clone().add(pEnd).multiplyScalar(0.5);
        const stayCable = new THREE4.Mesh(
          new THREE4.CylinderGeometry(13e-4, 13e-4, stayLen, 8),
          this.steelCableMat
        );
        stayCable.position.copy(stayMid);
        stayCable.quaternion.setFromUnitVectors(
          new THREE4.Vector3(0, 1, 0),
          pEnd.clone().sub(pStart).normalize()
        );
        group.add(stayCable);
        const anchorPost = new THREE4.Mesh(
          new THREE4.CylinderGeometry(45e-4, 55e-4, 0.013, 12),
          this.brassFerruleMat
        );
        anchorPost.position.set(ax, ay + 6e-3, az);
        group.add(anchorPost);
      }
    }
  }
  // ===========================================================================
  // #17 — MICRO-PRISMATIC DUAL-WING EDGE-LIT BLADE PENDANT (0cd352, Hacel-style)
  // ===========================================================================
  buildPrismaticBladeWingPendant(group, dropLen, makeEmit) {
    const spineLen = 1.24;
    const wingLen = 1.18;
    const wingW = 0.215;
    const wingT = 7e-3;
    const spineShape = new THREE4.Shape();
    spineShape.moveTo(-0.044, -6e-3);
    spineShape.lineTo(-0.026, 0.026);
    spineShape.lineTo(0, 0.031);
    spineShape.lineTo(0.026, 0.026);
    spineShape.lineTo(0.044, -6e-3);
    spineShape.lineTo(0.036, -0.016);
    spineShape.lineTo(-0.036, -0.016);
    spineShape.closePath();
    const spineGeo = new THREE4.ExtrudeGeometry(spineShape, {
      depth: spineLen,
      bevelEnabled: true,
      bevelThickness: 2e-3,
      bevelSize: 2e-3,
      bevelSegments: 3
    });
    spineGeo.translate(0, 0, -spineLen * 0.5);
    const spine = new THREE4.Mesh(spineGeo, this.matteBlackAnodizedMat);
    group.add(spine);
    const badgeMat = new THREE4.MeshStandardMaterial({
      map: this.lenticularBadgeMap,
      roughness: 0.36,
      metalness: 0.55
    });
    for (const zSign of [-1, 1]) {
      const cap = new THREE4.Mesh(new THREE4.PlaneGeometry(0.084, 0.038), badgeMat);
      cap.position.set(0, 6e-3, zSign * (spineLen * 0.5 + 28e-4));
      if (zSign < 0) cap.rotation.y = Math.PI;
      group.add(cap);
    }
    const wingOpticalMat = makeEmit(16317439, 15660543, 2.35, 0.14, {
      map: this.prismaticWingMap,
      emissiveMap: this.prismaticWingMap,
      alphaMap: this.prismaticWingAlphaMap,
      normalMap: this.prismaticWingNormalMap,
      normalScale: new THREE4.Vector2(0.85, 0.85),
      transparent: true,
      opacity: 0.95
    });
    for (const xSign of [-1, 1]) {
      const rCorner = 0.038;
      const wShape = new THREE4.Shape();
      if (xSign > 0) {
        wShape.moveTo(0, -wingLen * 0.5);
        wShape.lineTo(wingW - rCorner, -wingLen * 0.5);
        wShape.quadraticCurveTo(wingW, -wingLen * 0.5, wingW, -wingLen * 0.5 + rCorner);
        wShape.lineTo(wingW, wingLen * 0.5 - rCorner);
        wShape.quadraticCurveTo(wingW, wingLen * 0.5, wingW - rCorner, wingLen * 0.5);
        wShape.lineTo(0, wingLen * 0.5);
      } else {
        wShape.moveTo(0, -wingLen * 0.5);
        wShape.lineTo(-wingW + rCorner, -wingLen * 0.5);
        wShape.quadraticCurveTo(-wingW, -wingLen * 0.5, -wingW, -wingLen * 0.5 + rCorner);
        wShape.lineTo(-wingW, wingLen * 0.5 - rCorner);
        wShape.quadraticCurveTo(-wingW, wingLen * 0.5, -wingW + rCorner, wingLen * 0.5);
        wShape.lineTo(0, wingLen * 0.5);
      }
      wShape.closePath();
      const wGeo = new THREE4.ExtrudeGeometry(wShape, {
        depth: wingT,
        bevelEnabled: true,
        bevelThickness: 14e-4,
        bevelSize: 14e-4,
        bevelSegments: 2
      });
      wGeo.rotateX(Math.PI * 0.5);
      const posAttr = wGeo.attributes.position;
      const uvAttr = wGeo.attributes.uv;
      for (let i = 0; i < posAttr.count; i++) {
        const px = Math.abs(posAttr.getX(i)) / wingW;
        const pz = (posAttr.getZ(i) + wingLen * 0.5) / wingLen;
        uvAttr.setXY(i, THREE4.MathUtils.clamp(px, 0, 1), THREE4.MathUtils.clamp(pz, 0, 1));
      }
      uvAttr.needsUpdate = true;
      const wingMesh = new THREE4.Mesh(wGeo, wingOpticalMat);
      wingMesh.position.set(xSign * 0.034, -1e-3, 0);
      group.add(wingMesh);
      const ledInjectionLine = new THREE4.Mesh(
        new THREE4.BoxGeometry(6e-3, 6e-3, wingLen - 0.01),
        makeEmit(16777215, 16186111, 3.6, 0.1)
      );
      ledInjectionLine.position.set(xSign * 0.038, -4e-3, 0);
      group.add(ledInjectionLine);
    }
    for (const zWire of [-spineLen * 0.34, spineLen * 0.34]) {
      this.addCableWithBarrelGripper(group, 0, 0.038, zWire, dropLen);
    }
  }
  // ===========================================================================
  // SHARED MECHANICAL HARDWARE HELPERS
  // ===========================================================================
  addCableWithBarrelGripper(parent, x, yGripperCenter, z, cableLen) {
    const lowerCollar = new THREE4.Mesh(
      new THREE4.CylinderGeometry(52e-4, 52e-4, 0.016, 16),
      this.polishedChromeMat
    );
    lowerCollar.position.set(x, yGripperCenter - 5e-3, z);
    parent.add(lowerCollar);
    const upperNozzle = new THREE4.Mesh(
      new THREE4.CylinderGeometry(32e-4, 48e-4, 0.011, 14),
      this.brushedAluminumMat
    );
    upperNozzle.position.set(x, yGripperCenter + 8e-3, z);
    parent.add(upperNozzle);
    const wire = new THREE4.Mesh(
      new THREE4.CylinderGeometry(11e-4, 11e-4, cableLen, 8),
      this.steelCableMat
    );
    wire.position.set(x, yGripperCenter + 0.012 + cableLen * 0.5, z);
    parent.add(wire);
  }
  addTriangularStrapYoke(parent, xPos, halfBaseZ, baseY, apexY, strapWidth) {
    const t = 32e-4;
    const rIn = 0.0178;
    const rOut = rIn + t;
    const s = new THREE4.Shape();
    s.moveTo(-halfBaseZ, baseY - rOut);
    s.lineTo(halfBaseZ, baseY - rOut);
    s.absarc(halfBaseZ, baseY, rOut, -Math.PI * 0.5, Math.PI * 0.22, false);
    s.lineTo(65e-4, apexY);
    s.lineTo(65e-4, apexY + 0.022);
    s.absarc(0, apexY + 0.022, 65e-4, 0, Math.PI, false);
    s.lineTo(-65e-4, apexY);
    s.absarc(-halfBaseZ, baseY, rOut, Math.PI * 0.78, Math.PI * 1.5, false);
    s.closePath();
    const hole = new THREE4.Path();
    hole.moveTo(-halfBaseZ, baseY - rIn);
    hole.absarc(-halfBaseZ, baseY, rIn, -Math.PI * 0.5, Math.PI * 0.78, true);
    hole.lineTo(0, apexY - 6e-3);
    hole.absarc(halfBaseZ, baseY, rIn, Math.PI * 0.22, -Math.PI * 0.5, true);
    hole.closePath();
    s.holes.push(hole);
    const geo = new THREE4.ExtrudeGeometry(s, {
      depth: strapWidth,
      bevelEnabled: true,
      bevelThickness: 6e-4,
      bevelSize: 6e-4,
      bevelSegments: 2
    });
    geo.rotateY(Math.PI * 0.5);
    geo.translate(xPos - strapWidth * 0.5, 0, 0);
    const yoke = new THREE4.Mesh(geo, this.satinCharcoalMat);
    parent.add(yoke);
    const clevisPin = new THREE4.Mesh(
      new THREE4.CylinderGeometry(34e-4, 34e-4, 0.018, 12),
      this.polishedChromeMat
    );
    clevisPin.rotation.x = Math.PI * 0.5;
    clevisPin.position.set(xPos, apexY + 0.012, 0);
    parent.add(clevisPin);
  }
  // ===========================================================================
  // PROCEDURAL HIGH-RES PBR CANVAS TEXTURE GENERATORS
  // ===========================================================================
  makeBrushedMetalTexture(isNormal) {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext("2d");
    if (isNormal) {
      ctx.fillStyle = "#8080ff";
      ctx.fillRect(0, 0, 256, 256);
      for (let y = 0; y < 256; y++) {
        const v = 128 + Math.sin(y * 1.9) * 14 + (y * 73 % 19 - 9);
        ctx.fillStyle = `rgb(128,${v},255)`;
        ctx.fillRect(0, y, 256, 1);
      }
    } else {
      ctx.fillStyle = "#dce1e8";
      ctx.fillRect(0, 0, 256, 256);
      for (let y = 0; y < 256; y++) {
        const lum = 214 + (y * 97 % 27 - 13);
        ctx.fillStyle = `rgb(${lum},${lum + 3},${lum + 7})`;
        ctx.fillRect(0, y, 256, 1);
      }
    }
    const tex = new THREE4.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE4.RepeatWrapping;
    tex.repeat.set(3, 3);
    if (!isNormal) tex.colorSpace = THREE4.SRGBColorSpace;
    return tex;
  }
  makeRawSteelTexture() {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#484c54";
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i++) {
      const x = i * 53 % 256;
      const y = i * 91 % 256;
      const r = 6 + i % 24;
      const v = 58 + i % 28;
      ctx.fillStyle = `rgba(${v},${v + 3},${v + 7},0.16)`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    const tex = new THREE4.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE4.RepeatWrapping;
    tex.colorSpace = THREE4.SRGBColorSpace;
    return tex;
  }
  makeGalvanizedSpangleTexture() {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#bfc6d0";
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 240; i++) {
      const cx = i * 67 % 256;
      const cy = i * 113 % 256;
      const lum = 168 + i % 66;
      ctx.fillStyle = `rgba(${lum},${lum + 4},${lum + 10},0.55)`;
      ctx.beginPath();
      for (let k = 0; k < 5; k++) {
        const a = k / 5 * Math.PI * 2 + i % 7 * 0.4;
        const rad = 6 + (i + k * 3) % 12;
        const px = cx + Math.cos(a) * rad;
        const py = cy + Math.sin(a) * rad;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    }
    const tex = new THREE4.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE4.RepeatWrapping;
    tex.repeat.set(2, 2);
    tex.colorSpace = THREE4.SRGBColorSpace;
    return tex;
  }
  makeThreadedRodTextures() {
    const c = document.createElement("canvas");
    const n = document.createElement("canvas");
    c.width = n.width = 64;
    c.height = n.height = 256;
    const ctx = c.getContext("2d");
    const nctx = n.getContext("2d");
    for (let y = 0; y < 256; y++) {
      const phase = y % 8 / 8 * Math.PI * 2;
      const s = Math.sin(phase);
      const lum = Math.round(175 + s * 55);
      ctx.fillStyle = `rgb(${lum},${lum + 4},${lum + 8})`;
      ctx.fillRect(0, y, 64, 1);
      const ny = Math.round(128 + Math.cos(phase) * 95);
      nctx.fillStyle = `rgb(128,${ny},235)`;
      nctx.fillRect(0, y, 64, 1);
    }
    const map = new THREE4.CanvasTexture(c);
    const normal = new THREE4.CanvasTexture(n);
    map.wrapS = map.wrapT = normal.wrapS = normal.wrapT = THREE4.RepeatWrapping;
    map.repeat.set(1, 6);
    normal.repeat.set(1, 6);
    map.colorSpace = THREE4.SRGBColorSpace;
    return { map, normal };
  }
  makeDegreeScaleCollarTexture() {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 128;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#181a1e";
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = "#eceff4";
    ctx.fillStyle = "#eceff4";
    ctx.font = "bold 24px monospace";
    ctx.textAlign = "center";
    const labels = ["90", "60", "30", "0", "30", "60", "90", ""];
    for (let i = 0; i < 32; i++) {
      const x = i / 32 * 512;
      const isMajor = i % 4 === 0;
      ctx.lineWidth = isMajor ? 3 : 1.6;
      ctx.beginPath();
      ctx.moveTo(x, 128);
      ctx.lineTo(x, isMajor ? 82 : 98);
      ctx.stroke();
      if (isMajor) {
        const lbl = labels[i / 4 % labels.length];
        if (lbl) ctx.fillText(lbl, x, 68);
      }
    }
    const tex = new THREE4.CanvasTexture(c);
    tex.colorSpace = THREE4.SRGBColorSpace;
    return tex;
  }
  makeTrackDriverSilkscreenTexture() {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 128;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#191b1f";
    ctx.fillRect(0, 0, 512, 128);
    ctx.fillStyle = "#dcdfe6";
    ctx.font = "bold 20px sans-serif";
    ctx.fillText("ARCHITECTURAL COB TRACK DRIVER", 22, 36);
    ctx.font = "16px monospace";
    ctx.fillStyle = "#b4bac4";
    ctx.fillText("AC 220-240V ~ 50/60Hz   32W   PF>0.95   CRI\u226595", 22, 66);
    ctx.fillText("CCT: 3000K   BEAM: 24\xB0   IP20   CE   RoHS", 22, 94);
    ctx.strokeStyle = "#cfd4dc";
    ctx.lineWidth = 2.5;
    ctx.strokeRect(436, 26, 52, 34);
    ctx.font = "bold 18px sans-serif";
    ctx.fillText("CE", 449, 50);
    const tex = new THREE4.CanvasTexture(c);
    tex.colorSpace = THREE4.SRGBColorSpace;
    return tex;
  }
  makeSBStickerTexture() {
    const c = document.createElement("canvas");
    c.width = 128;
    c.height = 96;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#f2f4f8";
    ctx.fillRect(0, 0, 128, 96);
    ctx.strokeStyle = "#111317";
    ctx.lineWidth = 5;
    ctx.strokeRect(6, 6, 116, 84);
    ctx.fillStyle = "#111317";
    ctx.font = "bold 48px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("SB", 64, 58);
    ctx.font = "bold 14px monospace";
    ctx.fillText("INSPECTED", 64, 80);
    const tex = new THREE4.CanvasTexture(c);
    tex.colorSpace = THREE4.SRGBColorSpace;
    return tex;
  }
  makeBallastNameplateTexture() {
    const c = document.createElement("canvas");
    c.width = 384;
    c.height = 128;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#e7ebf0";
    ctx.fillRect(0, 0, 384, 128);
    ctx.strokeStyle = "#2d323a";
    ctx.lineWidth = 4;
    ctx.strokeRect(6, 6, 372, 116);
    ctx.fillStyle = "#1b1e24";
    ctx.font = "bold 20px monospace";
    ctx.fillText("LED DOWNLIGHT UNIT  DL-2400G", 18, 34);
    ctx.font = "15px monospace";
    ctx.fillText("100-242V  50/60Hz  24.8W  3200K", 18, 60);
    ctx.fillText("TA 5-35\xB0C   CLASS I   PSE  JET", 18, 84);
    for (let x = 250; x < 362; x += 5) {
      ctx.fillRect(x, 66, x % 10 === 0 ? 3 : 1.5, 40);
    }
    const tex = new THREE4.CanvasTexture(c);
    tex.colorSpace = THREE4.SRGBColorSpace;
    return tex;
  }
  makeCobaltWebbingTextures() {
    const c = document.createElement("canvas");
    const n = document.createElement("canvas");
    c.width = n.width = 128;
    c.height = n.height = 512;
    const ctx = c.getContext("2d");
    const nctx = n.getContext("2d");
    ctx.fillStyle = "#1137b2";
    ctx.fillRect(0, 0, 128, 512);
    nctx.fillStyle = "#8080ff";
    nctx.fillRect(0, 0, 128, 512);
    for (let y = 0; y < 512; y += 3) {
      for (let x = 0; x < 128; x += 4) {
        const rib = (x + y) % 8 < 4;
        ctx.fillStyle = rib ? "rgba(34,78,214,0.5)" : "rgba(8,26,96,0.45)";
        ctx.fillRect(x, y, 3, 2);
        nctx.fillStyle = rib ? "rgb(138,142,255)" : "rgb(118,114,245)";
        nctx.fillRect(x, y, 3, 2);
      }
      if (y % 9 < 5) {
        ctx.fillStyle = "#2957dc";
        ctx.fillRect(6, y, 4, 4);
        ctx.fillRect(118, y, 4, 4);
      }
    }
    ctx.save();
    ctx.translate(64, 256);
    ctx.rotate(-Math.PI * 0.5);
    ctx.fillStyle = "rgba(48,96,235,0.55)";
    ctx.font = "bold 34px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("FIELD_BLT // 09", 0, 12);
    ctx.restore();
    const map = new THREE4.CanvasTexture(c);
    const normal = new THREE4.CanvasTexture(n);
    map.wrapS = map.wrapT = normal.wrapS = normal.wrapT = THREE4.RepeatWrapping;
    map.colorSpace = THREE4.SRGBColorSpace;
    return { map, normal };
  }
  makeBraidedCordTextures() {
    const c = document.createElement("canvas");
    const n = document.createElement("canvas");
    c.width = n.width = 64;
    c.height = n.height = 256;
    const ctx = c.getContext("2d");
    const nctx = n.getContext("2d");
    ctx.fillStyle = "#16181c";
    ctx.fillRect(0, 0, 64, 256);
    nctx.fillStyle = "#8080ff";
    nctx.fillRect(0, 0, 64, 256);
    for (let y = 0; y < 256; y += 4) {
      for (let x = 0; x < 64; x += 4) {
        const d = (x + y) % 12 < 6;
        ctx.fillStyle = d ? "#262930" : "#101215";
        ctx.fillRect(x, y, 3, 3);
        nctx.fillStyle = d ? "rgb(148,142,255)" : "rgb(108,114,242)";
        nctx.fillRect(x, y, 3, 3);
      }
    }
    const map = new THREE4.CanvasTexture(c);
    const normal = new THREE4.CanvasTexture(n);
    map.wrapS = map.wrapT = normal.wrapS = normal.wrapT = THREE4.RepeatWrapping;
    map.repeat.set(2, 10);
    normal.repeat.set(2, 10);
    map.colorSpace = THREE4.SRGBColorSpace;
    return { map, normal };
  }
  makeFacetedReflectorTextures() {
    const c = document.createElement("canvas");
    const n = document.createElement("canvas");
    c.width = n.width = 256;
    c.height = n.height = 256;
    const ctx = c.getContext("2d");
    const nctx = n.getContext("2d");
    const cols = 28;
    const rows = 9;
    const cw = 256 / cols;
    const ch = 256 / rows;
    for (let r = 0; r < rows; r++) {
      for (let col = 0; col < cols; col++) {
        const x0 = col * cw;
        const y0 = r * ch;
        const grad = ctx.createLinearGradient(x0, y0, x0 + cw, y0 + ch);
        grad.addColorStop(0, "#ffffff");
        grad.addColorStop(0.5, "#d6dde8");
        grad.addColorStop(1, "#9ca6b5");
        ctx.fillStyle = grad;
        ctx.fillRect(x0, y0, cw, ch);
        ctx.strokeStyle = "#6f7785";
        ctx.lineWidth = 1;
        ctx.strokeRect(x0, y0, cw, ch);
        for (let py = 0; py < ch; py++) {
          for (let px = 0; px < cw; px++) {
            const nx = Math.round(128 + (px / cw - 0.5) * 110);
            const ny = Math.round(128 + (py / ch - 0.5) * 110);
            nctx.fillStyle = `rgb(${nx},${ny},245)`;
            nctx.fillRect(x0 + px, y0 + py, 1, 1);
          }
        }
      }
    }
    const map = new THREE4.CanvasTexture(c);
    const normal = new THREE4.CanvasTexture(n);
    map.wrapS = map.wrapT = normal.wrapS = normal.wrapT = THREE4.RepeatWrapping;
    map.colorSpace = THREE4.SRGBColorSpace;
    return { map, normal };
  }
  makeCobDieTexture() {
    const c = document.createElement("canvas");
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#f3f5f8";
    ctx.fillRect(0, 0, 128, 128);
    const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 56);
    g.addColorStop(0, "#fff3a1");
    g.addColorStop(0.65, "#ffca38");
    g.addColorStop(0.92, "#e59a16");
    g.addColorStop(1, "#f0f2f6");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(64, 64, 56, 0, Math.PI * 2);
    ctx.fill();
    const tex = new THREE4.CanvasTexture(c);
    tex.colorSpace = THREE4.SRGBColorSpace;
    return tex;
  }
  makeWalnutVeneerTexture() {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 128;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#6b4529";
    ctx.fillRect(0, 0, 512, 128);
    for (let y = 0; y < 128; y++) {
      const wave = Math.sin(y * 0.24) * 14 + Math.cos(y * 0.61) * 7;
      const r = Math.round(98 + wave);
      const g = Math.round(63 + wave * 0.65);
      const b = Math.round(37 + wave * 0.42);
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(0, y, 512, 1);
    }
    ctx.strokeStyle = "rgba(42,23,11,0.34)";
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 26; i++) {
      ctx.beginPath();
      const yBase = i / 26 * 128;
      ctx.moveTo(0, yBase);
      ctx.bezierCurveTo(170, yBase + Math.sin(i) * 8, 340, yBase - Math.cos(i) * 8, 512, yBase);
      ctx.stroke();
    }
    const tex = new THREE4.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE4.RepeatWrapping;
    tex.colorSpace = THREE4.SRGBColorSpace;
    return tex;
  }
  makePrismaticWingTextures() {
    const c = document.createElement("canvas");
    const a = document.createElement("canvas");
    const n = document.createElement("canvas");
    c.width = a.width = n.width = 512;
    c.height = a.height = n.height = 256;
    const ctx = c.getContext("2d");
    const actx = a.getContext("2d");
    const nctx = n.getContext("2d");
    for (let x = 0; x < 512; x++) {
      const u = x / 511;
      const spineBoost = Math.pow(1 - u, 1.45);
      const rib = x % 6 < 3 ? 1 : -1;
      const lum = Math.round(THREE4.MathUtils.clamp(192 + spineBoost * 63 + rib * 12, 165, 255));
      ctx.fillStyle = `rgb(${lum},${Math.min(255, lum + 3)},255)`;
      ctx.fillRect(x, 0, 1, 256);
      const edgeRim = u > 0.955 ? 245 : Math.round(182 + spineBoost * 72 + rib * 8);
      actx.fillStyle = `rgb(${edgeRim},${edgeRim},${edgeRim})`;
      actx.fillRect(x, 0, 1, 256);
      const nx = 128 + rib * 54;
      nctx.fillStyle = `rgb(${nx},128,245)`;
      nctx.fillRect(x, 0, 1, 256);
    }
    const map = new THREE4.CanvasTexture(c);
    const alpha = new THREE4.CanvasTexture(a);
    const normal = new THREE4.CanvasTexture(n);
    map.colorSpace = THREE4.SRGBColorSpace;
    return { map, alpha, normal };
  }
  makeLenticularBadgeTexture() {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 128;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#181a1f";
    ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = "#383d47";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(128, 64, 118, 48, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "#aeb6c4";
    ctx.font = "italic bold 30px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText("Hacel", 128, 74);
    const tex = new THREE4.CanvasTexture(c);
    tex.colorSpace = THREE4.SRGBColorSpace;
    return tex;
  }
};

// .cache/run-cad-audit.ts
var mockCtx = new Proxy(
  {},
  {
    get(_target, prop) {
      if (prop === "createLinearGradient" || prop === "createRadialGradient") {
        return () => ({ addColorStop: () => {
        } });
      }
      if (prop === "measureText") {
        return () => ({ width: 40 });
      }
      return () => {
      };
    },
    set() {
      return true;
    }
  }
);
globalThis.document = {
  createElement: () => ({
    width: 128,
    height: 128,
    getContext: () => mockCtx,
    style: {},
    appendChild: () => {
    },
    querySelector: () => ({ addEventListener: () => {
    }, classList: { toggle: () => {
    } }, style: {} }),
    querySelectorAll: () => []
  }),
  head: { appendChild: () => {
  } }
};
function auditGroup(label, root, updateFn) {
  let nanCount = 0;
  for (const dep of [0, 0.5, 1]) {
    if (updateFn) updateFn(dep, dep * 2.3);
    root.updateMatrixWorld(true);
    root.traverse((obj) => {
      for (const e of obj.matrixWorld.elements) {
        if (!Number.isFinite(e)) nanCount++;
      }
      if (obj instanceof THREE5.Mesh) {
        const pos = obj.geometry.attributes.position;
        if (pos) {
          for (let i = 0; i < pos.count; i++) {
            if (!Number.isFinite(pos.getX(i)) || !Number.isFinite(pos.getY(i)) || !Number.isFinite(pos.getZ(i))) {
              nanCount++;
            }
          }
        }
      }
    });
  }
  if (updateFn) updateFn(0.5, 1);
  root.updateMatrixWorld(true);
  const meshes = [];
  let totalTris = 0;
  root.traverse((obj) => {
    if (obj instanceof THREE5.Mesh && obj.visible) {
      const box = new THREE5.Box3().setFromObject(obj);
      const idx = obj.geometry.index;
      const pos = obj.geometry.attributes.position;
      const tris = idx ? idx.count / 3 : pos ? pos.count / 3 : 0;
      totalTris += tris;
      if (!box.isEmpty()) {
        meshes.push({ mesh: obj, box, triCount: tris });
      }
    }
  });
  const eps = 0.035;
  const visited = new Uint8Array(meshes.length);
  const components = [];
  for (let i = 0; i < meshes.length; i++) {
    if (visited[i]) continue;
    const comp = [];
    const queue = [i];
    visited[i] = 1;
    while (queue.length > 0) {
      const cur = queue.pop();
      comp.push(cur);
      const expanded = meshes[cur].box.clone().expandByScalar(eps);
      for (let j = 0; j < meshes.length; j++) {
        if (!visited[j] && expanded.intersectsBox(meshes[j].box)) {
          visited[j] = 1;
          queue.push(j);
        }
      }
    }
    components.push(comp);
  }
  const fullBox = new THREE5.Box3().setFromObject(root);
  console.log(
    `[${label}] meshes=${meshes.length} tris=${Math.round(totalTris)} NaNs=${nanCount} components=${components.length} y=[${fullBox.min.y.toFixed(3)}, ${fullBox.max.y.toFixed(3)}]`
  );
  if (components.length > 1) {
    components.sort((a, b) => b.length - a.length);
    for (let c = 1; c < components.length; c++) {
      const sub = components[c];
      const subBox = new THREE5.Box3();
      for (const idx of sub) subBox.union(meshes[idx].box);
      const center = subBox.getCenter(new THREE5.Vector3());
      let minDist = Infinity;
      for (const idx of sub) {
        const pt = meshes[idx].box.getCenter(new THREE5.Vector3());
        for (const mIdx of components[0]) {
          const d = meshes[mIdx].box.distanceToPoint(pt);
          if (d < minDist) minDist = d;
        }
      }
      console.log(
        `   -> Subcomponent #${c}: ${sub.length} mesh(es) at center=(${center.x.toFixed(3)}, ${center.y.toFixed(3)}, ${center.z.toFixed(3)}) geo=${meshes[sub[0]].mesh.geometry.type} minGap~${minDist.toFixed(3)}m`
      );
    }
  }
}
var cranesLib = new IndustrialCranesLibrary();
for (const c of CRANE_PROP_CATALOG) {
  const built = cranesLib.createCrane(c.id, true);
  auditGroup(`CRANE:${c.code}`, built.root, built.updateKinematics);
}
var robotsLib = new IndustrialRobotsLibrary();
for (const r of ROBOT_PROP_CATALOG) {
  const built = robotsLib.createRobot(r.id, true);
  auditGroup(`ROBOT:${r.code}`, built.root, built.updateKinematics);
}
var factoryLib = new IndustrialFactorySystemsLibrary();
for (const f of FACTORY_SYSTEM_CATALOG) {
  const built = factoryLib.createSystem(f.id, true);
  auditGroup(`FACTORY:${f.code}`, built.root, built.updateKinematics);
}
var lightLib = new ArchitecturalLightingLibrary();
var lightNaNs = 0;
for (const l of LIGHTING_FIXTURE_CATALOG) {
  const built = lightLib.createFixture(l.id, 0.85);
  built.root.updateMatrixWorld(true);
  built.root.traverse((o) => {
    for (const e of o.matrixWorld.elements) if (!Number.isFinite(e)) lightNaNs++;
  });
}
console.log(`[LIGHTS:17] verified all 17 architectural luminaires, NaNs=${lightNaNs}`);
