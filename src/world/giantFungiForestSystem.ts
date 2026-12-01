import * as THREE from 'three';
import { clamp, fbm2D, lerp, mulberry32, ridge2D, smoothstep } from '../math/noise';
import { ProceduralTextureLibrary } from '../graphics/proceduralTextures';
import type { CanopyAnchor, RootAnchor, WorldObstacle } from './trailCorridor';

/**
 * 1. DRIVABLE COLOSSAL CANOPY MUSHROOMS WITH HELICAL POLYPORE STAIRCASES
 *    Players can spiral UP overlapping fan-shaped bracket fungi wrapping 240° around a giant
 *    stalk to drive directly ON TOP of a 22m-28m-wide spongy mushroom cap (+6.4m..+8.8m high),
 *    and leap across glowing Gill-Silk Canopy Spans to neighboring mushroom caps!
 */
export interface CanopyMushroomPlatform {
  x: number;
  baseY: number;
  z: number;
  stalkRadius: number;
  capRadius: number;
  deckHeight: number;
  /** Starting angle (rad) at ground level where the helical polypore staircase begins */
  stairStartAngle: number;
  /** Total angular sweep (rad, positive = CCW, negative = CW) of the helical ramp around stalk */
  stairSweep: number;
  stairWidth: number;
  notifiedCapVisit: boolean;
}

export interface GillSilkCanopySpan {
  ax: number;
  ay: number;
  az: number;
  bx: number;
  by: number;
  bz: number;
  dirX: number;
  dirZ: number;
  length: number;
  halfWidth: number;
  sag: number;
}

/**
 * 2. REACTIVE "WOOD WIDE WEB" MYCELIUM SYNAPSE NODES & BLOOMING PARASOL MUSHROOMS
 *    Driving over a glowing Mycelium Synapse Node fires a visible bio-electric light pulse along
 *    branching hyphae veins (`0 -> 1`), causing dormant folded Pleated Parasol Mushrooms ahead
 *    to blossom & unfurl their glowing canopies in real time!
 */
export interface BloomingParasolItem {
  capPivot: THREE.Group;
  gillMesh: THREE.Mesh;
  maxCapRadius: number;
  capHeight: number;
}

export interface MyceliumSynapseNetwork {
  nodeX: number;
  nodeY: number;
  nodeZ: number;
  triggerRadius: number;
  triggered: boolean;
  pulseProgress: number;
  bloomProgress: number;
  nodeOrb: THREE.Mesh;
  pulseOrbs: Array<{
    mesh: THREE.Mesh;
    startX: number;
    startY: number;
    startZ: number;
    endX: number;
    endY: number;
    endZ: number;
  }>;
  parasols: BloomingParasolItem[];
}

/**
 * 3. ROLLING HOLLOW GEODESIC BASKET-STINKHORN CAGES (*Clathrus ruber*)
 *    True icosahedral lattice bio-spheres of spongy coral-crimson fungal tubes that wander &
 *    tumble organically across the mossy glade, casting lattice shadows and rebounding softly!
 */
export interface RollingClathrusCage {
  id: number;
  originX: number;
  originZ: number;
  currentX: number;
  currentY: number;
  currentZ: number;
  radius: number;
  wanderAxisAngle: number;
  wanderHalfSpan: number;
  speed: number;
  phase: number;
  squishTimer: number;
  cageGroup: THREE.Group;
}

/**
 * 4. LOW-GRAVITY FAIRY-RING SPORE UPDRAFT ANOMALIES
 *    Circles of 16 synchronized pulsing Mycena & lacy Bridal-Veil (*Phallus indusiatus*) mushrooms
 *    enclosing a shimmering column of rising spiral spores with moon-like 0.44g buoyancy!
 */
export interface FairyRingAnomaly {
  x: number;
  baseY: number;
  z: number;
  radius: number;
  notifiedEnter: boolean;
  ringCaps: THREE.Mesh[];
  sporeSpiralGroup: THREE.Group;
}

/**
 * 5. DELIQUESCENT MELTING INK-CAP GROVES & WEEPING LION'S-MANE CASCADES
 *    Dripping obsidian-violet *Coprinopsis* ink droplets animated in continuous cycle!
 */
export interface DrippingInkDrop {
  mesh: THREE.Mesh;
  baseX: number;
  topY: number;
  groundY: number;
  baseZ: number;
  phase: number;
  fallSpeed: number;
}

export interface GiantFungiChunkData {
  chunkIndex: number;
  zStart: number;
  chunkLength: number;
  canopyPlatforms: CanopyMushroomPlatform[];
  canopySpans: GillSilkCanopySpan[];
  synapseNetworks: MyceliumSynapseNetwork[];
  rollingCages: RollingClathrusCage[];
  fairyRings: FairyRingAnomaly[];
  inkDrops: DrippingInkDrop[];
}

export class GiantFungiForestBuilder {
  // Sculpted Fungal, Chitin & Bioluminescent Materials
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
  private gillSilkBridgeMat: THREE.MeshStandardMaterial;

  // Unique Mycological Materials (Clathrus Cage, Cordyceps Chitin, Bridal Veil, Ink-Cap, Lion's Mane)
  private clathrusCoralCageMat: THREE.MeshStandardMaterial;
  private glebaCoreGlowMat: THREE.MeshStandardMaterial;
  private beetleChitinDarkMat: THREE.MeshStandardMaterial;
  private cordycepsStromaOrangeMat: THREE.MeshStandardMaterial;
  private bridalVeilLaceMat: THREE.MeshStandardMaterial;
  private inkCapObsidianMat: THREE.MeshStandardMaterial;
  private inkSlickGlossMat: THREE.MeshPhysicalMaterial;
  private lionsManeCascadeMat: THREE.MeshStandardMaterial;
  private synapsePulseGoldMat: THREE.MeshStandardMaterial;

  // Custom Sculpted Geometries
  private sculptedCapGeo: THREE.BufferGeometry;
  private drivableCanopyCapGeo: THREE.BufferGeometry;
  private pleatedParasolCapGeo: THREE.BufferGeometry;
  private gillUndersideGeo: THREE.BufferGeometry;
  private twistedStalkGeo: THREE.BufferGeometry;
  private polyporeStepGeo: THREE.BufferGeometry;
  private morelHoneycombGeo: THREE.BufferGeometry;
  private wartBlobGeo: THREE.BufferGeometry;
  private clathrusGeodesicCageGeo: THREE.BufferGeometry;
  private beetleCarapaceGeo: THREE.BufferGeometry;
  private curvedHornGeo: THREE.BufferGeometry;
  private cordycepsClubGeo: THREE.BufferGeometry;
  private bridalVeilSkirtGeo: THREE.BufferGeometry;
  private lionsManeIcicleGeo: THREE.BufferGeometry;
  private boxGeo: THREE.BoxGeometry;
  private cylGeo: THREE.CylinderGeometry;
  private discGeo: THREE.CircleGeometry;

  private _tmpAxis = new THREE.Vector3();
  private _tmpQuat = new THREE.Quaternion();

  // Unique Giant Fungi Forest Event Callbacks (wired in `src/main.ts`)
  public onCanopyCapReached: ((pos: THREE.Vector3) => void) | null = null;
  public onMyceliumSynapseBloom: ((pos: THREE.Vector3) => void) | null = null;
  public onFairyRingLowGravEnter: ((pos: THREE.Vector3) => void) | null = null;
  public onClathrusCageBoing: ((pos: THREE.Vector3) => void) | null = null;

  private boingCooldown = 0;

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
      emissiveIntensity: 0.36,
      map: texLib.rock.map,
      roughness: 0.46,
      metalness: 0.04,
    });

    this.mycenaCyanCapMat = new THREE.MeshStandardMaterial({
      color: 0x1ec8d6,
      emissive: new THREE.Color(0x097a96),
      emissiveIntensity: 0.82,
      roughness: 0.34,
      metalness: 0.06,
    });

    this.amethystVioletCapMat = new THREE.MeshStandardMaterial({
      color: 0x8438d9,
      emissive: new THREE.Color(0x42117a),
      emissiveIntensity: 0.75,
      roughness: 0.38,
      metalness: 0.06,
    });

    this.chanterelleGoldCapMat = new THREE.MeshStandardMaterial({
      color: 0xf29f24,
      emissive: new THREE.Color(0x6e3904),
      emissiveIntensity: 0.5,
      roughness: 0.48,
      metalness: 0.04,
    });

    this.capWartWhiteMat = new THREE.MeshStandardMaterial({
      color: 0xf7f2e6,
      emissive: new THREE.Color(0x302b22),
      emissiveIntensity: 0.22,
      roughness: 0.82,
    });

    this.gillCyanGlowMat = new THREE.MeshStandardMaterial({
      color: 0x6ef7ff,
      emissive: new THREE.Color(0x1bd6e8),
      emissiveIntensity: 1.4,
      roughness: 0.35,
      side: THREE.DoubleSide,
    });

    this.gillVioletGlowMat = new THREE.MeshStandardMaterial({
      color: 0xd98cff,
      emissive: new THREE.Color(0x9d2eff),
      emissiveIntensity: 1.4,
      roughness: 0.35,
      side: THREE.DoubleSide,
    });

    this.gillAmberGlowMat = new THREE.MeshStandardMaterial({
      color: 0xffd275,
      emissive: new THREE.Color(0xff8c1a),
      emissiveIntensity: 1.2,
      roughness: 0.4,
      side: THREE.DoubleSide,
    });

    this.polyporeShelfMat = new THREE.MeshStandardMaterial({
      color: 0xa86438,
      emissive: new THREE.Color(0x361908),
      emissiveIntensity: 0.32,
      map: texLib.bark.map,
      roughness: 0.64,
      metalness: 0.04,
    });

    this.gillSilkBridgeMat = new THREE.MeshStandardMaterial({
      color: 0x9ef7e8,
      emissive: new THREE.Color(0x19a89d),
      emissiveIntensity: 0.95,
      roughness: 0.32,
      transparent: true,
      opacity: 0.9,
    });

    this.clathrusCoralCageMat = new THREE.MeshStandardMaterial({
      color: 0xf24153,
      emissive: new THREE.Color(0x8c1124),
      emissiveIntensity: 0.72,
      roughness: 0.42,
      metalness: 0.05,
    });

    this.glebaCoreGlowMat = new THREE.MeshStandardMaterial({
      color: 0xa8eb34,
      emissive: new THREE.Color(0x5da808),
      emissiveIntensity: 1.25,
      roughness: 0.28,
    });

    this.beetleChitinDarkMat = new THREE.MeshStandardMaterial({
      color: 0x1e242b,
      emissive: new THREE.Color(0x09131a),
      emissiveIntensity: 0.25,
      roughness: 0.26,
      metalness: 0.58,
    });

    this.cordycepsStromaOrangeMat = new THREE.MeshStandardMaterial({
      color: 0xff6b1a,
      emissive: new THREE.Color(0xd93800),
      emissiveIntensity: 1.35,
      roughness: 0.38,
    });

    this.bridalVeilLaceMat = new THREE.MeshStandardMaterial({
      color: 0xf2fffb,
      emissive: new THREE.Color(0x4de8c9),
      emissiveIntensity: 0.95,
      wireframe: true,
      roughness: 0.4,
    });

    this.inkCapObsidianMat = new THREE.MeshStandardMaterial({
      color: 0x1a1326,
      emissive: new THREE.Color(0x4b1d8c),
      emissiveIntensity: 0.65,
      roughness: 0.18,
      metalness: 0.22,
    });

    this.inkSlickGlossMat = new THREE.MeshPhysicalMaterial({
      color: 0x120b1f,
      emissive: new THREE.Color(0x3a1473),
      emissiveIntensity: 0.75,
      roughness: 0.08,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.88,
    });

    this.lionsManeCascadeMat = new THREE.MeshStandardMaterial({
      color: 0xe8fbff,
      emissive: new THREE.Color(0x3bb4d6),
      emissiveIntensity: 0.78,
      roughness: 0.62,
    });

    this.synapsePulseGoldMat = new THREE.MeshStandardMaterial({
      color: 0xfff08a,
      emissive: new THREE.Color(0xffb71c),
      emissiveIntensity: 1.85,
      roughness: 0.22,
    });

    // Build all custom botanical/mycological meshes
    this.sculptedCapGeo = this.buildOrganicMushroomCapGeo(11.4, 0.58, 0.12, false);
    this.drivableCanopyCapGeo = this.buildOrganicMushroomCapGeo(27.2, 0.22, 0.06, true);
    this.pleatedParasolCapGeo = this.buildPleatedParasolCapGeo();
    this.gillUndersideGeo = this.buildFlutedGillUndersideGeo();
    this.twistedStalkGeo = this.buildTwistedFungalStalkGeo(7.3);
    this.polyporeStepGeo = this.buildPolyporeStepGeo();
    this.morelHoneycombGeo = this.buildHoneycombMorelGeo();
    this.wartBlobGeo = this.buildOrganicBlobGeo(43.1, 0.26);
    this.clathrusGeodesicCageGeo = this.buildClathrusGeodesicCageGeo();
    this.beetleCarapaceGeo = this.buildBeetleCarapaceGeo();
    this.curvedHornGeo = this.buildCurvedBeetleHornGeo();
    this.cordycepsClubGeo = this.buildCordycepsClubGeo();
    this.bridalVeilSkirtGeo = new THREE.ConeGeometry(1.0, 1.45, 18, 5, true);
    this.lionsManeIcicleGeo = this.buildLionsManeCascadeGeo();
    this.boxGeo = new THREE.BoxGeometry(1, 1, 1);
    this.cylGeo = new THREE.CylinderGeometry(1, 1, 1, 12);
    this.discGeo = new THREE.CircleGeometry(1, 22);
    this.discGeo.rotateX(-Math.PI * 0.5);
  }

  // ===========================================================================
  // CUSTOM MYCOLOGICAL GEOMETRIES (CLATHRUS CAGES, CORDYCEPS BEETLES, CANOPIES)
  // ===========================================================================

  private buildOrganicMushroomCapGeo(
    seed: number,
    domeHeight: number,
    wavyAmp: number,
    flatDrivableCrown: boolean
  ): THREE.BufferGeometry {
    const base = new THREE.SphereGeometry(1, 30, 14, 0, Math.PI * 2, 0, Math.PI * 0.54);
    const pos = base.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const radHoriz = Math.hypot(vx, vz);
      const ang = Math.atan2(vz, vx);

      const marginFactor = smoothstep(0.38, 1.0, radHoriz);
      const wave =
        (Math.sin(ang * 5.0 + seed) * 0.6 + Math.cos(ang * 9.0 - seed * 1.4) * 0.4) *
        wavyAmp *
        marginFactor;
      const flare = 1.0 + marginFactor * 0.1 + wave * 0.5;

      let outY: number;
      if (flatDrivableCrown) {
        // Smooth, broad drivable bolete/amanita crown matching `(1 - r^2) * 0.07` physics profile!
        const rClamped = Math.min(1.0, radHoriz);
        outY = (1.0 - rClamped * rClamped) * 0.075 - smoothstep(0.86, 1.0, rClamped) * 0.14 + wave * 0.25;
      } else {
        const umbo = (1.0 - smoothstep(0.0, 0.42, radHoriz)) * 0.14;
        const noiseBump = fbm2D(vx * 2.1 + seed, vz * 2.1, 2) * 0.07;
        outY = vy * domeHeight + umbo + wave * 0.45 + noiseBump;
      }

      pos.setXYZ(i, vx * flare, outY, vz * flare);
    }
    base.computeVertexNormals();
    return base;
  }

  private buildPleatedParasolCapGeo(): THREE.BufferGeometry {
    // Radially pleated *Coprinus* / *Mycena* origami umbrella cap!
    const base = new THREE.ConeGeometry(1.0, 0.72, 32, 6, true);
    const pos = base.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i); // -0.36 .. +0.36
      const vz = pos.getZ(i);
      const ang = Math.atan2(vz, vx);
      const rad = Math.hypot(vx, vz);
      const pleat = Math.sin(ang * 16.0) * 0.065 * rad;
      const bellCurve = Math.pow(rad, 0.75) * 0.12;
      pos.setXYZ(i, vx * (1.0 + pleat), vy + bellCurve, vz * (1.0 + pleat));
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
      const pleat = Math.sin(ang * 18.0) * 0.055;
      pos.setXYZ(i, vx, -vy * 0.65 + pleat, vz);
    }
    base.computeVertexNormals();
    return base;
  }

  private buildTwistedFungalStalkGeo(seed: number): THREE.BufferGeometry {
    const base = new THREE.CylinderGeometry(0.62, 1.04, 1.0, 14, 10);
    const pos = base.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const u = vy + 0.5;
      const ang = Math.atan2(vz, vx);
      const volvaBulge = Math.exp(-u * 6.5) * 0.36;
      const apexFlare = smoothstep(0.75, 1.0, u) * 0.22;
      const rib = Math.sin(ang * 7.0 + u * 2.5) * 0.045;
      const scaleR = 1.0 + volvaBulge + apexFlare + rib;
      const bendX = Math.sin(u * Math.PI * 1.1 + seed) * 0.08 * Math.sin(u * Math.PI);
      const bendZ = Math.cos(u * Math.PI * 0.9 - seed) * 0.06 * Math.sin(u * Math.PI);
      pos.setXYZ(i, vx * scaleR + bendX, u, vz * scaleR + bendZ);
    }
    base.computeVertexNormals();
    return base;
  }

  private buildPolyporeStepGeo(): THREE.BufferGeometry {
    // Thick semicircular bracket shelf with wavy outer margin for helical staircases!
    const base = new THREE.CylinderGeometry(1.0, 0.78, 0.34, 18, 2, false, -Math.PI * 0.5, Math.PI);
    const pos = base.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const r = Math.hypot(vx, vz);
      const ang = Math.atan2(vz, vx);
      const lip = Math.sin(ang * 8.0) * 0.045 * r;
      pos.setXYZ(i, vx, vy + lip, vz * 1.12);
    }
    base.computeVertexNormals();
    return base;
  }

  /**
   * Builds a true hollow geodesic *Clathrus ruber* (Red Basket Stinkhorn) lattice cage
   * by extracting all 30 unique edges of a unit Icosahedron and fitting fleshy fungal struts
   * + swollen vertex junctions!
   */
  private buildClathrusGeodesicCageGeo(): THREE.BufferGeometry {
    const t = (1 + Math.sqrt(5)) / 2;
    const rawVerts = [
      [-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0],
      [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t],
      [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1],
    ].map(([x, y, z]) => new THREE.Vector3(x, y, z).normalize());

    const strutCyl = new THREE.CylinderGeometry(0.115, 0.115, 1.0, 7, 3);
    const nodeSph = new THREE.IcosahedronGeometry(0.165, 1);

    const parts: THREE.BufferGeometry[] = [];
    const up = new THREE.Vector3(0, 1, 0);
    const dir = new THREE.Vector3();
    const mid = new THREE.Vector3();
    const q = new THREE.Quaternion();
    const m4 = new THREE.Matrix4();
    const sVec = new THREE.Vector3();

    // Add 30 unique icosahedron struts (`dist ≈ 1.0515`)
    for (let i = 0; i < rawVerts.length; i++) {
      // Vertex junction bulge
      const ng = nodeSph.index ? nodeSph.toNonIndexed() : nodeSph.clone();
      m4.compose(rawVerts[i], q.identity(), sVec.set(1, 1, 1));
      const nCopy = ng.clone();
      nCopy.applyMatrix4(m4);
      parts.push(nCopy);

      for (let j = i + 1; j < rawVerts.length; j++) {
        const d = rawVerts[i].distanceTo(rawVerts[j]);
        if (d < 1.15) {
          mid.addVectors(rawVerts[i], rawVerts[j]).multiplyScalar(0.5);
          dir.subVectors(rawVerts[j], rawVerts[i]).normalize();
          q.setFromUnitVectors(up, dir);
          m4.compose(mid, q, sVec.set(1, d * 1.02, 1));
          const sg = (strutCyl.index ? strutCyl.toNonIndexed() : strutCyl).clone();
          sg.applyMatrix4(m4);
          parts.push(sg);
        }
      }
    }

    const merged = this.mergeNonIndexedGeometries(parts);
    strutCyl.dispose();
    nodeSph.dispose();
    for (const p of parts) p.dispose();
    return merged;
  }

  private buildBeetleCarapaceGeo(): THREE.BufferGeometry {
    // Sculpted ribbed arthropod thorax/elytra shell with dorsal seam & segmented plates!
    const base = new THREE.SphereGeometry(1.0, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.58);
    const pos = base.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      // Elongate along Z, pinch along dorsal elytra seam (`x ≈ 0`), and add segment ridges!
      const seamDip = Math.exp(-vx * vx * 18.0) * 0.14;
      const segRidge = Math.sin(vz * 9.0) * 0.04;
      pos.setXYZ(i, vx * 0.88, vy * 0.72 - seamDip + segRidge, vz * 1.55);
    }
    base.computeVertexNormals();
    return base;
  }

  private buildCurvedBeetleHornGeo(): THREE.BufferGeometry {
    const base = new THREE.ConeGeometry(0.28, 1.0, 10, 10);
    const pos = base.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i); // -0.5 .. +0.5
      const vz = pos.getZ(i);
      const u = vy + 0.5; // 0 .. 1
      const curveZ = Math.pow(u, 1.7) * 0.48;
      pos.setXYZ(i, vx, u, vz + curveZ);
    }
    base.computeVertexNormals();
    return base;
  }

  private buildCordycepsClubGeo(): THREE.BufferGeometry {
    // Slender sinuous stalk swelling into a studded perithecial club head at the apex (`u = 0.68..1.0`)!
    const base = new THREE.CylinderGeometry(0.12, 0.18, 1.0, 10, 12);
    const pos = base.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const u = vy + 0.5;
      const clubSwelling = Math.sin(clamp((u - 0.58) / 0.42, 0, 1) * Math.PI) * 1.65;
      const swayX = Math.sin(u * 4.2) * 0.16 * u;
      pos.setXYZ(i, vx * (1.0 + clubSwelling) + swayX, u, vz * (1.0 + clubSwelling));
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

  private buildLionsManeCascadeGeo(): THREE.BufferGeometry {
    // Tiered weeping fungal icicle spines (*Hericium erinaceus*)!
    const base = new THREE.ConeGeometry(1.0, 1.8, 16, 8);
    const pos = base.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const ang = Math.atan2(vz, vx);
      const tendril = Math.abs(Math.sin(ang * 11.0)) * 0.28;
      pos.setXYZ(i, vx * (1.0 + tendril), -vy, vz * (1.0 + tendril));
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

  private mergeNonIndexedGeometries(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
    let totalVerts = 0;
    for (const g of geos) totalVerts += g.attributes.position.count;
    const positions = new Float32Array(totalVerts * 3);
    const normals = new Float32Array(totalVerts * 3);
    let offset = 0;
    for (const g of geos) {
      const p = g.attributes.position.array as Float32Array;
      positions.set(p, offset);
      if (!g.attributes.normal) g.computeVertexNormals();
      const n = g.attributes.normal.array as Float32Array;
      normals.set(n, offset);
      offset += p.length;
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    return out;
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
      for (const cp of d.canopyPlatforms) {
        const dist = Math.hypot(carPos.x - cp.x, carPos.z - cp.z);
        if (dist <= cp.capRadius + 1.0 && carPos.y >= cp.baseY + cp.deckHeight - 1.6) {
          return 'ATOP GIANT MUSHROOM CAP CANOPY · LEAP TO NEXT CAP OR DIVE!';
        }
        if (dist <= cp.stalkRadius + cp.stairWidth + 1.0 && carPos.y > cp.baseY + 1.6) {
          return 'CLIMBING HELICAL POLYPORE SHELF STAIRCASE TO MUSHROOM CROWN!';
        }
      }
      for (const fr of d.fairyRings) {
        if (Math.hypot(carPos.x - fr.x, carPos.z - fr.z) < fr.radius) {
          return 'INSIDE LOW-GRAVITY FAIRY RING · 0.44g FLOATING SPORE UPDRAFT!';
        }
      }
    }
    return 'GIANT FUNGI FOREST · SPIRAL UP TOADSTOOL CAPS · TRIGGER MYCELIUM BLOOMS & FAIRY RINGS';
  }

  // ===========================================================================
  // PURELY PROCEDURAL CHUNK POPULATION (ZERO RECYCLED LEVEL MECHANICS)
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
        canopyPlatforms: [],
        canopySpans: [],
        synapseNetworks: [],
        rollingCages: [],
        fairyRings: [],
        inkDrops: [],
      };
    }

    const canopyPlatforms: CanopyMushroomPlatform[] = [];
    const canopySpans: GillSilkCanopySpan[] = [];
    const synapseNetworks: MyceliumSynapseNetwork[] = [];
    const rollingCages: RollingClathrusCage[] = [];
    const fairyRings: FairyRingAnomaly[] = [];
    const inkDrops: DrippingInkDrop[] = [];
    const usedZones: Array<{ x: number; z: number; r: number }> = [];

    // 1. DRIVABLE COLOSSAL MUSHROOM CAP PLATFORMS + HELICAL POLYPORE STAIRCASES
    //    AND CAP-TO-CAP GILL-SILK CANOPY SPANS (`1` solo or `2` linked canopy caps per chunk!)
    const zFirstCap = zStart - lerp(26.0, 46.0, rng());
    if (zFirstCap < -32.0) {
      const cx1 = sampleCourseX(zFirstCap);
      const px1 = cx1 + (rng() - 0.5) * 44.0;
      const py1 = sampleGroundY(px1, zFirstCap);
      const cap1 = this.buildDrivableCanopyMushroom(
        chunkGroup,
        chunkIndex,
        px1,
        py1,
        zFirstCap,
        rng,
        true,
        anchors,
        nextAnchorId
      );
      canopyPlatforms.push(cap1);
      usedZones.push({ x: px1, z: zFirstCap, r: cap1.capRadius + 3.0 });

      // 70% chance of a linked SECOND Canopy Mushroom further down-glade connected by a Glowing Gill-Silk Skyway!
      if (rng() < 0.72) {
        const zSecondCap = zFirstCap - lerp(30.0, 38.0, rng());
        if (zSecondCap > zStart - chunkLength + 24.0) {
          const cx2 = sampleCourseX(zSecondCap);
          const px2 = clamp(px1 + (rng() - 0.5) * 20.0, cx2 - 34.0, cx2 + 34.0);
          const py2 = sampleGroundY(px2, zSecondCap);
          const cap2 = this.buildDrivableCanopyMushroom(
            chunkGroup,
            chunkIndex,
            px2,
            py2,
            zSecondCap,
            rng,
            rng() < 0.55,
            anchors,
            nextAnchorId
          );
          canopyPlatforms.push(cap2);
          usedZones.push({ x: px2, z: zSecondCap, r: cap2.capRadius + 3.0 });

          // Span a shimmering Gill-Silk Canopy Ribbon from Cap 1's rim to Cap 2's rim!
          const span = this.buildGillSilkCanopySpan(chunkGroup, cap1, cap2);
          if (span) canopySpans.push(span);
        }
      }
    }

    // 2. REACTIVE "WOOD WIDE WEB" MYCELIUM SYNAPSE NODES & BLOOMING PARASOL GROVES (`2` per chunk!)
    for (let s = 0; s < 2; s++) {
      for (let attempt = 0; attempt < 12; attempt++) {
        const zs = zStart - lerp(18.0, chunkLength - 22.0, (s + 0.15 + rng() * 0.65) / 2);
        if (zs > -26.0) continue;
        const cx = sampleCourseX(zs);
        const sx = cx + (rng() - 0.5) * 62.0;
        if (!usedZones.some((uz) => Math.hypot(uz.x - sx, uz.z - zs) < uz.r + 7.5)) {
          usedZones.push({ x: sx, z: zs, r: 8.5 });
          synapseNetworks.push(
            this.buildMyceliumSynapseGrove(
              chunkGroup,
              chunkIndex,
              sx,
              zs,
              sampleGroundY,
              rng,
              obstacles,
              nextObstacleId
            )
          );
          break;
        }
      }
    }

    // 3. COLOSSAL CORDYCEPS-INFECTED ARTHROPOD TITANS (`1 to 2` overgrown beetle/millipede husks per chunk!)
    const numBeetles = 1 + (rng() < 0.65 ? 1 : 0);
    for (let b = 0; b < numBeetles; b++) {
      for (let attempt = 0; attempt < 12; attempt++) {
        const zb = zStart - lerp(16.0, chunkLength - 16.0, rng());
        if (zb > -30.0) continue;
        const cx = sampleCourseX(zb);
        const bx = cx + (rng() - 0.5) * 68.0;
        if (!usedZones.some((uz) => Math.hypot(uz.x - bx, uz.z - zb) < uz.r + 8.5)) {
          usedZones.push({ x: bx, z: zb, r: 8.0 });
          this.buildCordycepsBeetleTitan(
            chunkGroup,
            chunkIndex,
            bx,
            sampleGroundY(bx, zb),
            zb,
            rng,
            obstacles,
            nextObstacleId
          );
          break;
        }
      }
    }

    // 4. LOW-GRAVITY FAIRY-RING SPORE UPDRAFT ANOMALIES (`1 to 2` per chunk!)
    const numRings = 1 + (rng() < 0.55 ? 1 : 0);
    for (let r = 0; r < numRings; r++) {
      for (let attempt = 0; attempt < 12; attempt++) {
        const zr = zStart - lerp(20.0, chunkLength - 20.0, rng());
        if (zr > -28.0) continue;
        const cx = sampleCourseX(zr);
        const rx = cx + (rng() - 0.5) * 58.0;
        if (!usedZones.some((uz) => Math.hypot(uz.x - rx, uz.z - zr) < uz.r + 11.0)) {
          const ringRadius = lerp(12.5, 16.5, rng());
          usedZones.push({ x: rx, z: zr, r: ringRadius });
          fairyRings.push(
            this.buildFairyRingLowGravAnomaly(
              chunkGroup,
              rx,
              zr,
              ringRadius,
              sampleGroundY,
              rng
            )
          );
          break;
        }
      }
    }

    // 5. ROLLING HOLLOW GEODESIC BASKET-STINKHORN CAGES (`2 to 3` *Clathrus ruber* spheres per chunk!)
    const numCages = 2 + (rng() < 0.55 ? 1 : 0);
    for (let c = 0; c < numCages; c++) {
      const zc = zStart - lerp(16.0, chunkLength - 16.0, (c + 0.2 + rng() * 0.6) / numCages);
      if (zc > -28.0) continue;
      const cx = sampleCourseX(zc);
      const xc = cx + (rng() - 0.5) * 54.0;
      rollingCages.push(
        this.createRollingClathrusCage(
          chunkGroup,
          chunkIndex * 4 + c,
          xc,
          sampleGroundY(xc, zc),
          zc,
          rng
        )
      );
    }

    // 6. TOWERING SCULPTED TITAN TOADSTOOLS, WEEPING LION'S-MANE CASCADES & MELTING INK-CAPS (`7 to 9` per chunk!)
    const numTitans = 7 + Math.floor(rng() * 3);
    for (let m = 0; m < numTitans; m++) {
      for (let attempt = 0; attempt < 10; attempt++) {
        const zm = zStart - lerp(8.0, chunkLength - 8.0, rng());
        if (zm > -26.0) continue;
        const cx = sampleCourseX(zm);
        const mx = cx + (rng() - 0.5) * 82.0;

        if (!usedZones.some((uz) => Math.hypot(uz.x - mx, uz.z - zm) < uz.r + 5.0)) {
          usedZones.push({ x: mx, z: zm, r: 3.6 });
          this.buildColossalTitanToadstool(
            chunkGroup,
            chunkIndex,
            mx,
            sampleGroundY(mx, zm),
            zm,
            rng,
            inkDrops,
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

    // Sculpted Honeycomb Morel Spires (`5` per chunk)
    for (let k = 0; k < 5; k++) {
      const zk = zStart - lerp(8.0, chunkLength - 8.0, rng());
      if (zk > -26.0) continue;
      const cx = sampleCourseX(zk);
      const kx = cx + (rng() - 0.5) * 76.0;
      if (usedZones.some((uz) => Math.hypot(uz.x - kx, uz.z - zk) < uz.r + 4.5)) continue;
      const ky = sampleGroundY(kx, zk);
      const rad = lerp(1.3, 2.1, rng());
      const hScale = lerp(2.2, 3.6, rng());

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
      canopyPlatforms,
      canopySpans,
      synapseNetworks,
      rollingCages,
      fairyRings,
      inkDrops,
    };
  }

  // ===========================================================================
  // 1. DRIVABLE MUSHROOM CAP PLATFORMS + HELICAL POLYPORE STAIRCASES + SKYWAYS
  // ===========================================================================

  private buildDrivableCanopyMushroom(
    chunkGroup: THREE.Group,
    chunkIndex: number,
    x: number,
    baseY: number,
    z: number,
    rng: () => number,
    hasHelicalStair: boolean,
    anchors?: CanopyAnchor[],
    nextAnchorId?: () => number
  ): CanopyMushroomPlatform {
    const stalkRadius = lerp(2.4, 3.0, rng());
    const capRadius = lerp(11.0, 14.2, rng());
    const deckHeight = lerp(6.4, 8.2, rng());
    // Entry faces broadly toward approaching players (`+Z`, angle ≈ +PI/2 in `atan2(dz, dx)`)
    const dirSign = rng() < 0.5 ? 1 : -1;
    const stairStartAngle = Math.PI * 0.5 - dirSign * 0.45;
    const stairSweep = hasHelicalStair ? dirSign * Math.PI * 1.35 : 0; // 243° smooth wrap!
    const stairWidth = 5.6;

    const grp = new THREE.Group();
    grp.position.set(x, baseY, z);

    const { capMat, gillMat, hasSpottedWarts } = this.pickCapAndGillMaterials(rng);

    // 1. Thick Sculpted Emperor Stalk supporting the drivable cap
    const stalk = new THREE.Mesh(this.twistedStalkGeo, this.stalkCreamMat);
    stalk.scale.set(stalkRadius, deckHeight, stalkRadius);
    stalk.position.set(0, -0.25, 0);
    stalk.castShadow = true;
    stalk.receiveShadow = true;
    grp.add(stalk);

    // 2. Broad Spongy Drivable Mushroom Cap Crown + Glowing Fluted Gills Underneath!
    const capMesh = new THREE.Mesh(this.drivableCanopyCapGeo, capMat);
    capMesh.scale.set(capRadius, capRadius, capRadius);
    capMesh.position.set(0, deckHeight, 0);
    capMesh.castShadow = true;
    capMesh.receiveShadow = true;
    grp.add(capMesh);

    const gills = new THREE.Mesh(this.gillUndersideGeo, gillMat);
    gills.scale.set(capRadius * 0.96, 3.2, capRadius * 0.96);
    gills.position.set(0, deckHeight - 0.18, 0);
    grp.add(gills);

    if (hasSpottedWarts) {
      for (let w = 0; w < 10; w++) {
        const wa = (w / 10) * Math.PI * 2 + rng() * 0.35;
        const wr = lerp(0.32, 0.82, (w % 3) / 2.2);
        const wart = new THREE.Mesh(this.wartBlobGeo, this.capWartWhiteMat);
        wart.scale.set(1.15, 0.22, 1.15);
        wart.position.set(
          Math.cos(wa) * capRadius * wr,
          deckHeight + (1.0 - wr * wr) * capRadius * 0.075,
          Math.sin(wa) * capRadius * wr
        );
        grp.add(wart);
      }
    }

    // 3. Helical Overlapping Polypore Bracket-Fungus Staircase (`22` wide overlapping bracket fans!)
    if (hasHelicalStair) {
      const stepCount = 22;
      for (let i = 0; i <= stepCount; i++) {
        const u = i / stepCount;
        const ang = stairStartAngle + u * stairSweep;
        const h = u * deckHeight;
        // Radius flares smoothly near the top (`u > 0.72`) to merge right onto the mushroom cap rim!
        const midR = lerp(
          stalkRadius + stairWidth * 0.46,
          capRadius * 0.78,
          smoothstep(0.68, 1.0, u)
        );
        const sx = Math.cos(ang) * midR;
        const sz = Math.sin(ang) * midR;

        const shelf = new THREE.Mesh(this.polyporeStepGeo, this.polyporeShelfMat);
        shelf.scale.set(stairWidth * 0.62, 1.45, 2.85);
        const tangentYaw = Math.atan2(-Math.cos(ang) * dirSign, Math.sin(ang) * dirSign);
        shelf.rotation.set(0, tangentYaw, 0);
        shelf.position.set(sx, h - 0.22, sz);
        shelf.castShadow = true;
        shelf.receiveShadow = true;
        grp.add(shelf);

        // Glowing cyan/violet bioluminescent trim mushrooms guiding the spiral ascent!
        if (i % 3 === 0) {
          const outerR = midR + stairWidth * 0.44;
          const guide = new THREE.Mesh(
            this.sculptedCapGeo,
            i % 6 === 0 ? this.mycenaCyanCapMat : this.amethystVioletCapMat
          );
          guide.scale.set(0.75, 0.75, 0.75);
          guide.position.set(Math.cos(ang) * outerR, h + 0.55, Math.sin(ang) * outerR);
          grp.add(guide);
        }
      }
    }

    if (anchors && nextAnchorId) {
      anchors.push({
        id: nextAnchorId(),
        chunkIndex,
        position: new THREE.Vector3(x, baseY + deckHeight + 8.5, z),
        branchTangent: new THREE.Vector3(1, 0, 0),
        trailCenterBelow: new THREE.Vector3(x, baseY + deckHeight, z),
        trailHalfWidth: capRadius,
        preferredArchetype: 'STRIKER',
      });
    }

    chunkGroup.add(grp);

    return {
      x,
      baseY,
      z,
      stalkRadius,
      capRadius,
      deckHeight,
      stairStartAngle,
      stairSweep,
      stairWidth,
      notifiedCapVisit: false,
    };
  }

  private buildGillSilkCanopySpan(
    chunkGroup: THREE.Group,
    capA: CanopyMushroomPlatform,
    capB: CanopyMushroomPlatform
  ): GillSilkCanopySpan | null {
    const dxFull = capB.x - capA.x;
    const dzFull = capB.z - capA.z;
    const centerDist = Math.hypot(dxFull, dzFull);
    if (centerDist <= capA.capRadius + capB.capRadius - 2.0) return null;

    const dirX = dxFull / centerDist;
    const dirZ = dzFull / centerDist;

    // Anchor each end just inside the drivable mushroom cap rims!
    const ax = capA.x + dirX * (capA.capRadius * 0.82);
    const az = capA.z + dirZ * (capA.capRadius * 0.82);
    const ay = capA.baseY + capA.deckHeight + 0.15;

    const bx = capB.x - dirX * (capB.capRadius * 0.82);
    const bz = capB.z - dirZ * (capB.capRadius * 0.82);
    const by = capB.baseY + capB.deckHeight + 0.15;

    const spanLen = Math.hypot(bx - ax, bz - az);
    const halfWidth = 3.9;
    const sag = 0.65;
    const yaw = Math.atan2(dirX, dirZ);

    const segs = 8;
    for (let i = 0; i < segs; i++) {
      const u0 = i / segs;
      const u1 = (i + 1) / segs;
      const uMid = (u0 + u1) * 0.5;
      const y0 = lerp(ay, by, u0) - Math.sin(u0 * Math.PI) * sag;
      const y1 = lerp(ay, by, u1) - Math.sin(u1 * Math.PI) * sag;
      const mx = lerp(ax, bx, uMid);
      const my = (y0 + y1) * 0.5;
      const mz = lerp(az, bz, uMid);
      const segL = spanLen / segs;
      const pitch = Math.atan2(y1 - y0, segL);

      const silkRibbon = new THREE.Mesh(this.boxGeo, this.gillSilkBridgeMat);
      silkRibbon.scale.set(halfWidth * 1.9, 0.36, Math.hypot(segL, y1 - y0) + 0.25);
      silkRibbon.position.set(mx, my - 0.16, mz);
      silkRibbon.rotation.order = 'YXZ';
      silkRibbon.rotation.y = yaw;
      silkRibbon.rotation.x = -pitch;
      chunkGroup.add(silkRibbon);
    }

    return {
      ax,
      ay,
      az,
      bx,
      by,
      bz,
      dirX,
      dirZ,
      length: spanLen,
      halfWidth,
      sag,
    };
  }

  // ===========================================================================
  // 2. REACTIVE "WOOD WIDE WEB" MYCELIUM SYNAPSE NODES & BLOOMING PARASOLS
  // ===========================================================================

  private buildMyceliumSynapseGrove(
    chunkGroup: THREE.Group,
    chunkIndex: number,
    nodeX: number,
    nodeZ: number,
    sampleGroundY: (x: number, z: number) => number,
    rng: () => number,
    obstacles: WorldObstacle[],
    nextObstacleId: () => number
  ): MyceliumSynapseNetwork {
    const nodeY = sampleGroundY(nodeX, nodeZ);

    // Glowing Mycelium Receptor Bulb on the forest floor!
    const nodePad = new THREE.Mesh(this.discGeo, this.gillCyanGlowMat);
    nodePad.scale.set(3.8, 1, 3.8);
    nodePad.position.set(nodeX, nodeY + 0.06, nodeZ);
    chunkGroup.add(nodePad);

    const nodeOrb = new THREE.Mesh(this.wartBlobGeo, this.synapsePulseGoldMat);
    nodeOrb.scale.set(1.15, 0.65, 1.15);
    nodeOrb.position.set(nodeX, nodeY + 0.35, nodeZ);
    chunkGroup.add(nodeOrb);

    const pulseOrbs: MyceliumSynapseNetwork['pulseOrbs'] = [];
    const parasols: BloomingParasolItem[] = [];

    // Connect 3 giant folded Pleated Parasol Mushrooms further down-glade (`-Z`) via glowing hyphae!
    const count = 3;
    for (let i = 0; i < count; i++) {
      const ang = Math.PI + (i - 1) * 0.58 + (rng() - 0.5) * 0.25; // Fanning forward along -Z
      const dist = lerp(11.0, 19.0, rng());
      const px = nodeX + Math.sin(ang) * dist;
      const pz = nodeZ + Math.cos(ang) * dist;
      const py = sampleGroundY(px, pz);

      // Surface Mycelium Hyphae Cord linking Node -> Parasol Stalk!
      const cordLen = Math.hypot(px - nodeX, pz - nodeZ);
      const cordYaw = Math.atan2(px - nodeX, pz - nodeZ);
      const cordPitch = Math.atan2(py - nodeY, cordLen);
      const cord = new THREE.Mesh(this.boxGeo, this.gillCyanGlowMat);
      cord.scale.set(0.28, 0.14, cordLen);
      cord.position.set((nodeX + px) * 0.5, (nodeY + py) * 0.5 + 0.08, (nodeZ + pz) * 0.5);
      cord.rotation.order = 'YXZ';
      cord.rotation.y = cordYaw;
      cord.rotation.x = -cordPitch;
      chunkGroup.add(cord);

      // Traveling Bio-Electric Synapse Pulse Orb!
      const pOrb = new THREE.Mesh(this.wartBlobGeo, this.synapsePulseGoldMat);
      pOrb.scale.setScalar(0.58);
      pOrb.visible = false;
      pOrb.position.set(nodeX, nodeY + 0.35, nodeZ);
      chunkGroup.add(pOrb);
      pulseOrbs.push({
        mesh: pOrb,
        startX: nodeX,
        startY: nodeY + 0.35,
        startZ: nodeZ,
        endX: px,
        endY: py + 0.5,
        endZ: pz,
      });

      // Giant Origami-Pleated Parasol Mushroom (starts tightly folded like a pointed bud!)
      const stalkH = lerp(9.5, 14.5, rng());
      const maxCapR = lerp(5.8, 8.6, rng());
      const capH = maxCapR * 0.55;

      const pGrp = new THREE.Group();
      pGrp.position.set(px, py - 0.2, pz);

      const st = new THREE.Mesh(this.twistedStalkGeo, this.stalkVioletFibrousMat);
      st.scale.set(0.75, stalkH, 0.75);
      st.castShadow = true;
      pGrp.add(st);

      const capPivot = new THREE.Group();
      capPivot.position.set(0, stalkH, 0);
      // Initially tightly folded (`0.26` radial width, tall pointed bud `1.45` Y)!
      capPivot.scale.set(0.26, 1.45, 0.26);

      const umbrella = new THREE.Mesh(
        this.pleatedParasolCapGeo,
        i % 2 === 0 ? this.amethystVioletCapMat : this.mycenaCyanCapMat
      );
      umbrella.scale.set(maxCapR, capH, maxCapR);
      umbrella.castShadow = true;
      capPivot.add(umbrella);

      const gillMesh = new THREE.Mesh(this.gillUndersideGeo, this.gillAmberGlowMat);
      gillMesh.scale.set(maxCapR * 0.94, capH * 0.5, maxCapR * 0.94);
      capPivot.add(gillMesh);

      pGrp.add(capPivot);
      chunkGroup.add(pGrp);

      parasols.push({
        capPivot,
        gillMesh,
        maxCapRadius: maxCapR,
        capHeight: capH,
      });

      obstacles.push({
        id: nextObstacleId(),
        chunkIndex,
        kind: 'buttress_tree',
        position: new THREE.Vector3(px, py, pz),
        radius: 0.72,
        height: stalkH,
        canShearVine: true,
      });
    }

    return {
      nodeX,
      nodeY,
      nodeZ,
      triggerRadius: 9.5,
      triggered: false,
      pulseProgress: 0,
      bloomProgress: 0,
      nodeOrb,
      pulseOrbs,
      parasols,
    };
  }

  // ===========================================================================
  // 3. COLOSSAL CORDYCEPS-INFECTED ARTHROPOD TITANS (*Ophiocordyceps* Husks)
  // ===========================================================================

  private buildCordycepsBeetleTitan(
    chunkGroup: THREE.Group,
    chunkIndex: number,
    x: number,
    groundY: number,
    z: number,
    rng: () => number,
    obstacles: WorldObstacle[],
    nextObstacleId: () => number
  ): void {
    const scale = lerp(3.4, 4.8, rng());
    const yaw = rng() * Math.PI * 2;
    const rollTilt = (rng() - 0.5) * 0.28;

    const beetle = new THREE.Group();
    beetle.position.set(x, groundY + scale * 0.42, z);
    beetle.rotation.set((rng() - 0.5) * 0.16, yaw, rollTilt);

    // 1. Cracked Iridescent Chitin Abdomen / Elytra + Pronotum Shield!
    const abdomen = new THREE.Mesh(this.beetleCarapaceGeo, this.beetleChitinDarkMat);
    abdomen.scale.set(scale, scale, scale);
    abdomen.castShadow = true;
    beetle.add(abdomen);

    const thorax = new THREE.Mesh(this.beetleCarapaceGeo, this.beetleChitinDarkMat);
    thorax.scale.set(scale * 0.74, scale * 0.68, scale * 0.55);
    thorax.position.set(0, scale * 0.08, scale * 1.55);
    thorax.castShadow = true;
    beetle.add(thorax);

    // 2. Twin Sweeping Stag-Beetle / Hercules Mandible Pincers!
    for (const side of [-1, 1]) {
      const horn = new THREE.Mesh(this.curvedHornGeo, this.beetleChitinDarkMat);
      horn.scale.set(scale * 0.45, scale * 2.1, scale * 0.45);
      horn.position.set(side * scale * 0.36, scale * 0.1, scale * 2.1);
      horn.rotation.x = Math.PI * 0.42;
      horn.rotation.z = -side * 0.26;
      horn.castShadow = true;
      beetle.add(horn);
    }

    // 3. Six Jointed Chitin Legs (`femur + tibia`) anchored into the mossy loam!
    for (let legIdx = 0; legIdx < 3; legIdx++) {
      const lz = (legIdx - 1) * scale * 0.95;
      for (const side of [-1, 1]) {
        const femur = new THREE.Mesh(this.cylGeo, this.beetleChitinDarkMat);
        femur.scale.set(0.24, scale * 0.95, 0.24);
        femur.position.set(side * scale * 0.95, scale * 0.15, lz);
        femur.rotation.z = -side * 1.05;
        beetle.add(femur);

        const tibia = new THREE.Mesh(this.cylGeo, this.beetleChitinDarkMat);
        tibia.scale.set(0.18, scale * 1.25, 0.18);
        tibia.position.set(side * scale * 1.52, -scale * 0.42, lz);
        tibia.rotation.z = -side * 0.25;
        beetle.add(tibia);
      }
    }

    // 4. Erupting Glowing Orange *Ophiocordyceps* Stromata Antler-Clubs bursting from the dorsal crack!
    const cordycepsCount = 9;
    for (let c = 0; c < cordycepsCount; c++) {
      const cz = lerp(-scale * 1.2, scale * 1.6, c / (cordycepsCount - 1));
      const cxOff = (rng() - 0.5) * scale * 0.55;
      const clubH = scale * lerp(1.35, 2.65, rng());

      const stroma = new THREE.Mesh(this.cordycepsClubGeo, this.cordycepsStromaOrangeMat);
      stroma.scale.set(scale * 0.28, clubH, scale * 0.28);
      stroma.position.set(cxOff, scale * 0.48, cz);
      stroma.rotation.set((rng() - 0.5) * 0.45, rng() * Math.PI * 2, (rng() - 0.5) * 0.52);
      beetle.add(stroma);
    }

    // Parasitic shelf fungi colonizing the carapace flanks
    for (let p = 0; p < 4; p++) {
      const side = p % 2 === 0 ? -1 : 1;
      const shelf = new THREE.Mesh(this.polyporeStepGeo, this.polyporeShelfMat);
      shelf.scale.set(1.4, 1.1, 1.4);
      shelf.rotation.y = side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      shelf.position.set(side * scale * 0.78, scale * 0.18, (p - 1.5) * scale * 0.7);
      beetle.add(shelf);
    }

    chunkGroup.add(beetle);

    // Core carapace obstacle (`legs & horns remain open around the perimeter`)
    obstacles.push({
      id: nextObstacleId(),
      chunkIndex,
      kind: 'boulder',
      position: new THREE.Vector3(x, groundY, z),
      radius: scale * 0.92,
      height: scale * 2.4,
      canShearVine: true,
    });
  }

  // ===========================================================================
  // 4. LOW-GRAVITY FAIRY-RING SPORE UPDRAFT ANOMALIES & ROLLING CLATHRUS CAGES
  // ===========================================================================

  private buildFairyRingLowGravAnomaly(
    chunkGroup: THREE.Group,
    x: number,
    z: number,
    radius: number,
    sampleGroundY: (x: number, z: number) => number,
    rng: () => number
  ): FairyRingAnomaly {
    const baseY = sampleGroundY(x, z);
    const ringCaps: THREE.Mesh[] = [];

    // 16 sculpted bioluminescent Mycena & lacy Bridal-Veil (*Phallus indusiatus*) mushrooms in a true Fairy Ring!
    const ringCount = 16;
    for (let i = 0; i < ringCount; i++) {
      const ang = (i / ringCount) * Math.PI * 2;
      const mx = x + Math.cos(ang) * radius;
      const mz = z + Math.sin(ang) * radius;
      const my = sampleGroundY(mx, mz);

      const mGrp = new THREE.Group();
      mGrp.position.set(mx, my - 0.1, mz);

      const h = lerp(2.2, 3.8, rng());
      const st = new THREE.Mesh(this.twistedStalkGeo, this.stalkCreamMat);
      st.scale.set(0.32, h, 0.32);
      mGrp.add(st);

      const cap = new THREE.Mesh(
        this.sculptedCapGeo,
        i % 2 === 0 ? this.mycenaCyanCapMat : this.amethystVioletCapMat
      );
      const cr = lerp(1.05, 1.65, rng());
      cap.scale.set(cr, cr * 0.85, cr);
      cap.position.set(0, h, 0);
      mGrp.add(cap);
      ringCaps.push(cap);

      // Every other mushroom wears a delicate lacy Bridal-Veil (*Phallus indusiatus*) net skirt!
      if (i % 2 === 0) {
        const veil = new THREE.Mesh(this.bridalVeilSkirtGeo, this.bridalVeilLaceMat);
        veil.scale.set(cr * 1.25, h * 0.65, cr * 1.25);
        veil.position.set(0, h * 0.58, 0);
        mGrp.add(veil);
      }

      chunkGroup.add(mGrp);
    }

    // Rising Spiral Spore-Mote Vortex inside the Fairy Ring!
    const sporeSpiralGroup = new THREE.Group();
    sporeSpiralGroup.position.set(x, baseY, z);
    for (let s = 0; s < 14; s++) {
      const u = s / 14;
      const sa = u * Math.PI * 4.0;
      const sr = lerp(radius * 0.25, radius * 0.78, (s % 3) / 2.2);
      const mote = new THREE.Mesh(
        this.wartBlobGeo,
        s % 2 === 0 ? this.gillCyanGlowMat : this.gillVioletGlowMat
      );
      mote.scale.setScalar(lerp(0.24, 0.46, rng()));
      mote.position.set(Math.cos(sa) * sr, 1.2 + u * 11.5, Math.sin(sa) * sr);
      sporeSpiralGroup.add(mote);
    }
    chunkGroup.add(sporeSpiralGroup);

    return {
      x,
      baseY,
      z,
      radius,
      notifiedEnter: false,
      ringCaps,
      sporeSpiralGroup,
    };
  }

  private createRollingClathrusCage(
    chunkGroup: THREE.Group,
    id: number,
    originX: number,
    groundY: number,
    originZ: number,
    rng: () => number
  ): RollingClathrusCage {
    const radius = lerp(3.1, 4.3, rng());
    const cageGroup = new THREE.Group();
    cageGroup.position.set(originX, groundY + radius * 0.92, originZ);

    // Outer Geodesic *Clathrus ruber* Coral-Red Lattice Cage!
    const cageMesh = new THREE.Mesh(this.clathrusGeodesicCageGeo, this.clathrusCoralCageMat);
    cageMesh.scale.setScalar(radius);
    cageMesh.castShadow = true;
    cageGroup.add(cageMesh);

    // Suspended Inner Bioluminescent Gleba Spore-Droplet Core visible through the hexagonal cage windows!
    const glebaCore = new THREE.Mesh(this.wartBlobGeo, this.glebaCoreGlowMat);
    glebaCore.scale.setScalar(radius * 0.34);
    cageGroup.add(glebaCore);

    chunkGroup.add(cageGroup);

    return {
      id,
      originX,
      originZ,
      currentX: originX,
      currentY: groundY + radius * 0.92,
      currentZ: originZ,
      radius,
      wanderAxisAngle: rng() * Math.PI,
      wanderHalfSpan: lerp(12.0, 22.0, rng()),
      speed: lerp(0.55, 0.95, rng()),
      phase: rng() * Math.PI * 2,
      squishTimer: 0,
      cageGroup,
    };
  }

  // ===========================================================================
  // 5. TITAN CANOPY TOADSTOOLS + WEEPING LION'S MANE + DELIQUESCENT INK-CAPS
  // ===========================================================================

  private pickCapAndGillMaterials(rng: () => number): {
    capMat: THREE.MeshStandardMaterial;
    gillMat: THREE.MeshStandardMaterial;
    hasSpottedWarts: boolean;
  } {
    const roll = rng();
    if (roll < 0.3) {
      return {
        capMat: this.amanitaCrimsonCapMat,
        gillMat: this.gillAmberGlowMat,
        hasSpottedWarts: true,
      };
    }
    if (roll < 0.58) {
      return {
        capMat: this.mycenaCyanCapMat,
        gillMat: this.gillCyanGlowMat,
        hasSpottedWarts: false,
      };
    }
    if (roll < 0.82) {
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
    inkDrops: DrippingInkDrop[],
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

    const isDeliquescentInkCap = rng() < 0.28;
    const stalkH = lerp(17.0, 32.0, rng());
    const stalkR = lerp(1.3, 2.25, rng());
    const capR = isDeliquescentInkCap ? lerp(5.8, 8.8, rng()) : lerp(8.0, 14.5, rng());
    const stalkMat = rng() < 0.58 ? this.stalkCreamMat : this.stalkVioletFibrousMat;
    const { capMat, gillMat, hasSpottedWarts } = this.pickCapAndGillMaterials(rng);

    const stalk = new THREE.Mesh(this.twistedStalkGeo, stalkMat);
    stalk.scale.set(stalkR, stalkH, stalkR);
    stalk.castShadow = true;
    stalk.receiveShadow = true;
    grp.add(stalk);

    // Weeping Lion's-Mane (*Hericium*) cascading white-cyan icicle beards clinging to the upper stalk!
    if (rng() < 0.65) {
      for (let lm = 0; lm < 2; lm++) {
        const a = lm * Math.PI + rng() * 0.8;
        const mane = new THREE.Mesh(this.lionsManeIcicleGeo, this.lionsManeCascadeMat);
        const ms = lerp(1.4, 2.3, rng());
        mane.scale.set(ms, ms * 1.4, ms);
        mane.position.set(Math.cos(a) * stalkR * 0.85, stalkH * (0.48 + lm * 0.18), Math.sin(a) * stalkR * 0.85);
        grp.add(mane);
      }
    }

    if (isDeliquescentInkCap) {
      // Melting Obsidian-Violet *Coprinopsis* Ink-Cap + Glossy Ink Pool + Falling Glowing Ink Droplets!
      const inkBell = new THREE.Mesh(this.pleatedParasolCapGeo, this.inkCapObsidianMat);
      inkBell.scale.set(capR, capR * 1.15, capR);
      inkBell.position.set(0, stalkH - 0.4, 0);
      inkBell.castShadow = true;
      grp.add(inkBell);

      const inkGills = new THREE.Mesh(this.gillUndersideGeo, this.gillVioletGlowMat);
      inkGills.scale.set(capR * 0.94, capR * 0.5, capR * 0.94);
      inkGills.position.set(0, stalkH - 0.5, 0);
      grp.add(inkGills);

      const inkPuddle = new THREE.Mesh(this.discGeo, this.inkSlickGlossMat);
      inkPuddle.scale.set(capR * 0.95, 1, capR * 0.95);
      inkPuddle.position.set(x, groundY + 0.05, z);
      chunkGroup.add(inkPuddle);

      for (let d = 0; d < 2; d++) {
        const da = rng() * Math.PI * 2;
        const dx = x + Math.cos(da) * (capR * 0.82);
        const dz = z + Math.sin(da) * (capR * 0.82);
        const dropMesh = new THREE.Mesh(this.wartBlobGeo, this.gillVioletGlowMat);
        dropMesh.scale.set(0.22, 0.52, 0.22);
        dropMesh.position.set(dx, groundY + stalkH * 0.5, dz);
        chunkGroup.add(dropMesh);
        inkDrops.push({
          mesh: dropMesh,
          baseX: dx,
          topY: groundY + stalkH - 1.2,
          groundY: groundY + 0.2,
          baseZ: dz,
          phase: rng(),
          fallSpeed: lerp(0.32, 0.52, rng()),
        });
      }
    } else {
      // Classic Giant Sculpted Canopy Toadstool with Lacy Skirt, Warts & Glowing Radial Gills!
      const veil = new THREE.Mesh(this.bridalVeilSkirtGeo, this.bridalVeilLaceMat);
      veil.scale.set(stalkR * 2.3, 4.2, stalkR * 2.3);
      veil.position.set(0, stalkH * 0.74, 0);
      grp.add(veil);

      const capMesh = new THREE.Mesh(this.sculptedCapGeo, capMat);
      capMesh.scale.set(capR, capR * 0.65, capR);
      capMesh.position.set(0, stalkH - 0.35, 0);
      capMesh.castShadow = true;
      grp.add(capMesh);

      const gills = new THREE.Mesh(this.gillUndersideGeo, gillMat);
      gills.scale.set(capR * 0.96, capR * 0.42, capR * 0.96);
      gills.position.set(0, stalkH - 0.28, 0);
      grp.add(gills);

      if (hasSpottedWarts) {
        for (let w = 0; w < 8; w++) {
          const wa = (w / 8) * Math.PI * 2 + rng() * 0.4;
          const wr = lerp(0.28, 0.78, (w % 3) / 2.2);
          const wart = new THREE.Mesh(this.wartBlobGeo, this.capWartWhiteMat);
          const ws = capR * lerp(0.06, 0.1, rng());
          wart.scale.set(ws * 1.3, ws * 0.65, ws * 1.3);
          wart.position.set(
            Math.cos(wa) * capR * wr,
            stalkH + capR * (0.28 * (1.0 - wr * wr * 0.68)),
            Math.sin(wa) * capR * wr
          );
          grp.add(wart);
        }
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

    if (anchors && nextAnchorId && rng() < 0.68) {
      const va = rng() * Math.PI * 2;
      const vx = x + Math.cos(va) * (capR * 0.72);
      const vz = z + Math.sin(va) * (capR * 0.72);
      anchors.push({
        id: nextAnchorId(),
        chunkIndex,
        position: new THREE.Vector3(vx, groundY + Math.min(stalkH - 0.8, 16.5), vz),
        branchTangent: new THREE.Vector3(-Math.sin(va), 0, Math.cos(va)),
        trailCenterBelow: new THREE.Vector3(vx, groundY, vz),
        trailHalfWidth: 18.0,
        preferredArchetype: rng() < 0.6 ? 'CURTAIN' : 'STRIKER',
      });
    }

    if (rootAnchors && nextRootId && rng() < 0.42) {
      rootAnchors.push({
        id: nextRootId(),
        chunkIndex,
        position: new THREE.Vector3(x + stalkR, groundY + 0.2, z),
        reachTargetPos: new THREE.Vector3(x + (rng() < 0.5 ? -7.0 : 7.0), groundY + 0.6, z - 4.5),
      });
    }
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
      const x = cx + side * lerp(42.0, 76.0, rng());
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

      const cp = new THREE.Mesh(this.sculptedCapGeo, capMat);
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
  // LIVE MYCOLOGICAL ANIMATIONS, MULTI-FLOOR HEIGHTS & 240Hz PHYSICS
  // ===========================================================================

  public updateGiantFungiChunk(
    data: GiantFungiChunkData,
    elapsed: number,
    dt: number,
    vehiclePos?: THREE.Vector3,
    sampleGroundY?: (x: number, z: number) => number
  ): void {
    this.boingCooldown = Math.max(0, this.boingCooldown - dt);

    // 1. Check if player climbed onto a Giant Mushroom Cap Crown!
    if (vehiclePos) {
      for (let i = 0; i < data.canopyPlatforms.length; i++) {
        const cp = data.canopyPlatforms[i];
        if (
          !cp.notifiedCapVisit &&
          Math.hypot(vehiclePos.x - cp.x, vehiclePos.z - cp.z) < cp.capRadius * 0.88 &&
          vehiclePos.y >= cp.baseY + cp.deckHeight - 1.2
        ) {
          cp.notifiedCapVisit = true;
          this.onCanopyCapReached?.(vehiclePos.clone());
        }
      }
    }

    // 2. Reactive "Wood Wide Web" Mycelium Synapse Pulses & Blooming Pleated Parasol Mushrooms!
    for (let i = 0; i < data.synapseNetworks.length; i++) {
      const net = data.synapseNetworks[i];
      const throb = 1.0 + Math.sin(elapsed * 3.8 + i) * 0.14;
      net.nodeOrb.scale.set(1.15 * throb, 0.65 * throb, 1.15 * throb);

      if (
        !net.triggered &&
        vehiclePos &&
        Math.hypot(vehiclePos.x - net.nodeX, vehiclePos.z - net.nodeZ) < net.triggerRadius
      ) {
        net.triggered = true;
        net.pulseProgress = 0.01;
        this.onMyceliumSynapseBloom?.(new THREE.Vector3(net.nodeX, net.nodeY + 1.0, net.nodeZ));
      }

      if (net.triggered) {
        if (net.pulseProgress < 1.0) {
          net.pulseProgress = Math.min(1.0, net.pulseProgress + dt * 2.4);
          for (const po of net.pulseOrbs) {
            po.mesh.visible = net.pulseProgress < 0.99;
            po.mesh.position.set(
              lerp(po.startX, po.endX, net.pulseProgress),
              lerp(po.startY, po.endY, net.pulseProgress) + Math.sin(net.pulseProgress * Math.PI) * 0.65,
              lerp(po.startZ, po.endZ, net.pulseProgress)
            );
          }
        } else if (net.bloomProgress < 1.0) {
          // Synapse pulse arrived — unfurl all connected Giant Pleated Parasol Mushrooms!
          net.bloomProgress = Math.min(1.0, net.bloomProgress + dt * 1.55);
          const ease = 1.0 - Math.pow(1.0 - net.bloomProgress, 3);
          // Slight elastic overshoot as the umbrella pops open!
          const springOpen = ease + Math.sin(net.bloomProgress * Math.PI) * 0.08;
          const sxz = lerp(0.26, 1.0, springOpen);
          const sy = lerp(1.45, 0.88, ease);
          for (const p of net.parasols) {
            p.capPivot.scale.set(sxz, sy, sxz);
          }
        }
      }
    }

    // 3. Rolling Hollow Geodesic *Clathrus ruber* Basket-Stinkhorn Bio-Spheres!
    for (let i = 0; i < data.rollingCages.length; i++) {
      const cage = data.rollingCages[i];
      const prevX = cage.currentX;
      const prevZ = cage.currentZ;

      const s = Math.sin(elapsed * cage.speed + cage.phase);
      const offset = s * cage.wanderHalfSpan;
      const cosA = Math.cos(cage.wanderAxisAngle);
      const sinA = Math.sin(cage.wanderAxisAngle);
      cage.currentX = cage.originX + cosA * offset;
      cage.currentZ = cage.originZ + sinA * offset;
      if (sampleGroundY) {
        cage.currentY = sampleGroundY(cage.currentX, cage.currentZ) + cage.radius * 0.92;
      }

      const stepDx = cage.currentX - prevX;
      const stepDz = cage.currentZ - prevZ;
      const stepDist = Math.hypot(stepDx, stepDz);
      if (stepDist > 1e-4) {
        // Physically accurate rolling rotation: axis = Up x MoveDir = (dz, 0, -dx)
        this._tmpAxis.set(stepDz / stepDist, 0, -stepDx / stepDist);
        this._tmpQuat.setFromAxisAngle(this._tmpAxis, stepDist / cage.radius);
        cage.cageGroup.quaternion.premultiply(this._tmpQuat);
      }

      if (cage.squishTimer > 0) {
        cage.squishTimer = Math.max(0, cage.squishTimer - dt);
        const sq = Math.sin((cage.squishTimer / 0.4) * Math.PI) * 0.18;
        cage.cageGroup.scale.set(1 + sq, 1 - sq, 1 + sq);
      } else {
        cage.cageGroup.scale.set(1, 1, 1);
      }
      cage.cageGroup.position.set(cage.currentX, cage.currentY, cage.currentZ);
    }

    // 4. Low-Gravity Fairy-Ring Traveling Wave & Rising Spiral Spores!
    for (let i = 0; i < data.fairyRings.length; i++) {
      const fr = data.fairyRings[i];
      fr.sporeSpiralGroup.rotation.y = elapsed * 0.65;
      fr.sporeSpiralGroup.position.y = fr.baseY + ((elapsed * 1.4) % 2.2);

      for (let c = 0; c < fr.ringCaps.length; c++) {
        const wave = 1.0 + Math.sin(elapsed * 4.5 - c * 0.45) * 0.14;
        fr.ringCaps[c].scale.y = wave;
      }
    }

    // 5. Dripping Deliquescent Obsidian-Violet Ink Droplets!
    for (let i = 0; i < data.inkDrops.length; i++) {
      const d = data.inkDrops[i];
      const u = (elapsed * d.fallSpeed + d.phase) % 1.0;
      const y = lerp(d.topY, d.groundY, u * u);
      d.mesh.position.set(d.baseX, y, d.baseZ);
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

    // 1. Drivable Colossal Mushroom Cap Platforms + Helical Polypore Bracket Staircases!
    for (let i = 0; i < data.canopyPlatforms.length; i++) {
      const cp = data.canopyPlatforms[i];
      const dx = x - cp.x;
      const dz = z - cp.z;
      const r = Math.hypot(dx, dz);

      // A. Top of the Giant Mushroom Cap (`22m-28m` diameter drivable canopy!)
      if (r <= cp.capRadius) {
        const normR = r / cp.capRadius;
        const crownDome =
          (1.0 - normR * normR) * cp.capRadius * 0.075 - smoothstep(0.86, 1.0, normR) * 0.35;
        const capTopY = cp.baseY + cp.deckHeight + crownDome;
        if (refY >= cp.baseY + cp.deckHeight - 0.85) {
          bestH = Math.max(bestH, capTopY);
        }
      }

      // B. Helical Polypore Bracket Staircase wrapping around the giant stalk!
      if (cp.stairSweep !== 0) {
        const ang = Math.atan2(dz, dx);
        const dirSign = cp.stairSweep > 0 ? 1 : -1;
        let deltaAng = (ang - cp.stairStartAngle) * dirSign;
        while (deltaAng < -0.35) deltaAng += Math.PI * 2;
        while (deltaAng >= Math.PI * 2 - 0.35) deltaAng -= Math.PI * 2;

        const absSweep = Math.abs(cp.stairSweep);
        if (deltaAng >= -0.18 && deltaAng <= absSweep + 0.15) {
          const u = clamp(deltaAng / absSweep, 0, 1);
          const midR = lerp(
            cp.stalkRadius + cp.stairWidth * 0.46,
            cp.capRadius * 0.78,
            smoothstep(0.68, 1.0, u)
          );
          const halfStairW = cp.stairWidth * 0.56;
          const radialDist = Math.abs(r - midR);
          if (radialDist <= halfStairW) {
            const targetTopY = cp.baseY + cp.deckHeight;
            const rawRampY = lerp(baseGroundY, targetTopY, u);
            // Feather the outer side lip near ground level so crossing sideways never snags the chassis!
            const lowRampMask = 1.0 - smoothstep(0.05, 0.22, u);
            const sideFeather = lerp(1.0, smoothstep(halfStairW, halfStairW - 0.9, radialDist), lowRampMask);
            const rampY = lerp(baseGroundY, rawRampY, sideFeather);
            if (rampY - baseGroundY < 0.55 || refY >= rampY - 0.95) {
              bestH = Math.max(bestH, rampY);
            }
          }
        }
      }
    }

    // 2. Cap-to-Cap Glowing Gill-Silk Canopy Skyways!
    for (let i = 0; i < data.canopySpans.length; i++) {
      const sp = data.canopySpans[i];
      const rx = x - sp.ax;
      const rz = z - sp.az;
      const along = rx * sp.dirX + rz * sp.dirZ;
      if (along >= -0.5 && along <= sp.length + 0.5) {
        const perp = Math.abs(-rx * sp.dirZ + rz * sp.dirX);
        if (perp <= sp.halfWidth) {
          const u = clamp(along / sp.length, 0, 1);
          const spanY = lerp(sp.ay, sp.by, u) - Math.sin(u * Math.PI) * sp.sag;
          if (refY >= spanY - 2.0) {
            bestH = Math.max(bestH, spanY);
          }
        }
      }
    }

    return { height: bestH, waterDepth: 0 };
  }

  public sampleFungiForcesInChunk(
    data: GiantFungiChunkData,
    carPos: THREE.Vector3,
    outForce: THREE.Vector3
  ): boolean {
    let applied = false;

    // Low-Gravity Fairy-Ring Spore Updraft Anomaly (`0.44g` dreamlike floating moon-gravity + gentle swirl!)
    for (let i = 0; i < data.fairyRings.length; i++) {
      const fr = data.fairyRings[i];
      const dx = carPos.x - fr.x;
      const dz = carPos.z - fr.z;
      const d = Math.hypot(dx, dz);
      if (d < fr.radius && carPos.y < fr.baseY + 18.0) {
        if (!fr.notifiedEnter) {
          fr.notifiedEnter = true;
          this.onFairyRingLowGravEnter?.(carPos.clone());
        }
        // Counteracts ~56% of vehicle weight (`1620kg * 9.81 * 0.56 ≈ 8900 N`) + gentle swirling spore lift!
        const heightFade = 1.0 - smoothstep(8.0, 18.0, carPos.y - fr.baseY);
        outForce.y += 9200.0 * heightFade;
        // Subtle tangential fairy-wind swirl (`~1.2 kN`)
        if (d > 0.5) {
          outForce.x += (-dz / d) * 1150.0 * heightFade;
          outForce.z += (dx / d) * 1150.0 * heightFade;
        }
        applied = true;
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
    // 1. Canopy Mushroom Central Stalk ( ONLY below `deckHeight - 0.8m` so top of cap is 100% open!)
    for (let i = 0; i < data.canopyPlatforms.length; i++) {
      const cp = data.canopyPlatforms[i];
      if (pos.y < cp.baseY + cp.deckHeight - 0.85) {
        const dx = pos.x - cp.x;
        const dz = pos.z - cp.z;
        const d = Math.hypot(dx, dz);
        const minD = cp.stalkRadius * 0.92 + carRadius * 0.72;
        if (d < minD && d > 0.01) {
          const nx = dx / d;
          const nz = dz / d;
          pos.x += nx * (minD - d);
          pos.z += nz * (minD - d);
          const vn = vel.x * nx + vel.z * nz;
          if (vn < 0) {
            vel.x -= 1.2 * vn * nx;
            vel.z -= 1.2 * vn * nz;
          }
        }
      }
    }

    // 2. Viscoelastic Spongy Rebound off Rolling Geodesic *Clathrus ruber* Lattice Bio-Spheres!
    for (let i = 0; i < data.rollingCages.length; i++) {
      const cage = data.rollingCages[i];
      const dx = pos.x - cage.currentX;
      const dy = pos.y - cage.currentY;
      const dz = pos.z - cage.currentZ;
      const d = Math.hypot(dx, dz);
      const minD = cage.radius + carRadius * 0.72;
      if (d < minD && d > 0.01 && Math.abs(dy) < cage.radius + 1.4) {
        const nx = dx / d;
        const nz = dz / d;
        pos.x += nx * (minD - d);
        pos.z += nz * (minD - d);

        const vn = vel.x * nx + vel.z * nz;
        if (vn < 0) {
          const bounceSpeed = Math.max(4.5, -vn * 1.3);
          vel.x += (bounceSpeed - vn) * nx;
          vel.z += (bounceSpeed - vn) * nz;
          vel.y = Math.max(vel.y, 2.2);
        }
        cage.squishTimer = 0.4;
        if (this.boingCooldown <= 0) {
          this.boingCooldown = 0.6;
          this.onClathrusCageBoing?.(pos.clone());
        }
      }
    }
  }
}
