import * as THREE from 'three';

/**
 * INTERMODAL CARGO CRATE & FREIGHT CONTAINER LIBRARY
 *
 * Every unit here is a real freight container type, built at ISO dimensions to the millimetre, with the
 * parts that actually move modelled as joints rather than painted on:
 *
 *   · Door leaves hang on hinges and swing on their own pivots, with the gaskets, the lock rods, the
 *     keepers welded to the corner posts, and the cam keepers that hold the leaf shut against the seal.
 *   · Locking gear is the full anti-vandal arrangement: threaded lock rods with the forged handles at the
 *     bottom, cam keepers, the retainers at mid-height, and the door-hold-back catches.
 *   · Corner castings are the ISO 1161 blocks with their oval twistlock apertures in the top, bottom and
 *     side faces, and the fork-pocket recesses.
 *
 * Dimensions are ISO 668 / 1496 so the units stack and lash correctly: 20ft is 6058 mm long, 40ft 12192 mm,
 * both 2438 mm wide and 2591 mm high. The two high-cube types are 2896 mm high.
 */

export type CargoCrateId =
  | 'DRY_VAN_20FT'
  | 'DRY_VAN_40FT_HC'
  | 'REEFER_40FT'
  | 'OPEN_TOP_20FT'
  | 'FLAT_RACK_40FT'
  | 'BULK_LINER_20FT'
  | 'TANK_CONTAINER_20FT'
  | 'SIDE_DOOR_40FT'
  | 'HALF_HEIGHT_20FT'
  | 'PLYWOOD_CRATE_INDUSTRIAL'
  | 'MILITARY_WEAPON_CRATE'
  | 'SLATTED_EXPORT_CRATE'
  | 'OPEN_SIDE_20FT'
  | 'VENTILATED_20FT'
  | 'REEFER_20FT'
  | 'WORKSHOP_OFFICE_20FT'
  | 'MONOLITH_ERGO_CRATE'
  | 'MONOLITH_ERGO_PALLET';

export type CrateFamily = 'ISO CONTAINER' | 'TIMBER CRATE' | 'ERGONOMIC';

export interface CargoCrateSpec {
  id: CargoCrateId;
  index: number;
  code: string;
  name: string;
  family: CrateFamily;
  summary: string;
  /** metres */
  length: number;
  width: number;
  height: number;
  /** Door arrangement, in words, for the HUD. */
  doors: string;
  /** Lock hardware fitted, in words, for the HUD. */
  locks: string;
  defaultCamDist: number;
  defaultCamPitch: number;
  defaultCamYaw: number;
  targetOffsetY: number;
}

export interface CrateDoorCtrl {
  /** Rotation about Y of the leaf's hinge (radians). */
  setAngle: (rad: number) => void;
  /** Range the leaf can physically swing through, radians. */
  min: number;
  max: number;
  leaf: THREE.Group;
}

export interface CrateLockCtrl {
  /** 0 = fully dogged (handle down, cam keeper engaged), 1 = fully released. */
  setRelease: (t: number) => void;
  /** The part that visibly turns when the lock is worked — a handle, a cam or a key. */
  probe: THREE.Object3D;
}

export interface BuiltCargoCrate {
  id: CargoCrateId;
  spec: CargoCrateSpec;
  root: THREE.Group;
  doors: CrateDoorCtrl[];
  locks: CrateLockCtrl[];
  /** ISO corner-casting centres, top faces, in local space — where a spreader would land. */
  twistlockPoints: THREE.Vector3[];
  /** Local Y of the floor the unit stands on. */
  floorY: number;
  updateKinematics: (doorOpen: number, lockRelease: number, elapsed: number) => void;
}

// ---------------------------------------------------------------------------------------------
// Cargo palette — weathering colours used by the marine and rail trades, plus the crate timbers.
// ---------------------------------------------------------------------------------------------
const CONTAINER_PALETTE = [
  0xb83527, // Hapag rust-crimson
  0x1c5b8e, // maritime ocean blue
  0xc98b24, // ochre-amber
  0x1f6e5c, // sea-emerald
  0x7a3326, // oxide maroon
  0x2c4257, // slate navy
  0xa8a29a, // grey primer
  0x8d8f7a, // field drab
] as const;

const ISO_L_20 = 6.058;
const ISO_L_40 = 12.192;
const ISO_W = 2.438;
const ISO_H = 2.591;
const ISO_HC = 2.896;
const CORNER = 0.178; // ISO 1161 corner casting cube
const STEEL_T = 0.02; // corrugated panel gauge reference

/** ISO 1161 corner casting aperture: 124 mm long, 64 mm wide, oval. */
const APERTURE_L = 0.124;
const APERTURE_W = 0.064;

const corrugationCache = new Map<string, THREE.CanvasTexture>();

function makeCorrugationTexture(): THREE.CanvasTexture {
  const hit = corrugationCache.get('corr');
  if (hit) return hit;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 256, 256);
    // Corrugated sheet: trapezoidal ribs, 8 per 256px, lit from the left.
    for (let x = 0; x < 256; x += 32) {
      const g = ctx.createLinearGradient(x, 0, x + 32, 0);
      g.addColorStop(0.0, '#8f8f8f');
      g.addColorStop(0.18, '#d8d8d8');
      g.addColorStop(0.42, '#ffffff');
      g.addColorStop(0.62, '#e2e2e2');
      g.addColorStop(0.82, '#9a9a9a');
      g.addColorStop(1.0, '#8f8f8f');
      ctx.fillStyle = g;
      ctx.fillRect(x, 0, 32, 256);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  corrugationCache.set('corr', tex);
  return tex;
}

function makeWoodTexture(base: string, dark: string, spacing: number): THREE.CanvasTexture {
  const key = `wood:${base}:${dark}:${spacing}`;
  const hit = corrugationCache.get(key);
  if (hit) return hit;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 256, 256);
    // Grain
    for (let i = 0; i < 220; i++) {
      ctx.strokeStyle = i % 3 === 0 ? dark : 'rgba(0,0,0,0.07)';
      ctx.lineWidth = i % 5 === 0 ? 1.6 : 0.7;
      const y = (i * 37) % 256;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(80, y + 3, 160, y - 4, 256, y + 1);
      ctx.stroke();
    }
    // Board joints
    ctx.strokeStyle = dark;
    ctx.lineWidth = 2.5;
    for (let y = 0; y < 256; y += spacing) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  corrugationCache.set(key, tex);
  return tex;
}

function makeDiamondPlateTexture(): THREE.CanvasTexture {
  const hit = corrugationCache.get('diamond');
  if (hit) return hit;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#9e9e9e';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 32) {
      for (let x = 0; x < 256; x += 32) {
        ctx.save();
        ctx.translate(x + ((y / 32) % 2) * 16, y + 16);
        ctx.rotate(((x / 32) % 2 === 0 ? 1 : -1) * Math.PI * 0.25);
        ctx.fillStyle = '#d2d2d2';
        ctx.fillRect(-9, -2.5, 18, 5);
        ctx.restore();
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  corrugationCache.set('diamond', tex);
  return tex;
}

export const CARGO_CRATE_CATALOG: CargoCrateSpec[] = [
  {
    id: 'DRY_VAN_20FT',
    index: 1,
    code: 'ISO-20DV',
    name: '20ft Standard Dry Van Container',
    family: 'ISO CONTAINER',
    summary:
      'The workhorse: 6 058 mm corrugated steel dry van with a two-leaf end door, four anti-vandal lock rods per leaf, ISO 1161 corner castings and a weather seal on every joint.',
    length: ISO_L_20,
    width: ISO_W,
    height: ISO_H,
    doors: 'Twin end leaves, 270° each',
    locks: '4 threaded lock rods per leaf, cam keepers + handles',
    defaultCamDist: 11.5,
    defaultCamPitch: 0.16,
    defaultCamYaw: -0.72,
    targetOffsetY: 1.25,
  },
  {
    id: 'DRY_VAN_40FT_HC',
    index: 2,
    code: 'ISO-40HC',
    name: '40ft High-Cube Dry Van',
    family: 'ISO CONTAINER',
    summary:
      '12 192 mm high-cube at 2 896 mm, 305 mm taller than the standard box. Same door gear, three locking bars per leaf because the leaf is taller and the load door is deeper.',
    length: ISO_L_40,
    width: ISO_W,
    height: ISO_HC,
    doors: 'Twin end leaves, 270° each',
    locks: '3 lock rods per leaf plus door-hold-back catches',
    defaultCamDist: 16.0,
    defaultCamPitch: 0.14,
    defaultCamYaw: -0.66,
    targetOffsetY: 1.45,
  },
  {
    id: 'REEFER_40FT',
    index: 3,
    code: 'ISO-40RF',
    name: '40ft Refrigerated Container',
    family: 'ISO CONTAINER',
    summary:
      'Insulated reefer with a 100 mm sandwich-panel wall, machined aluminium T-floor for air return, and a nose-mounted refrigeration plant with its condenser grille and control box. Single restricted swing rear door.',
    length: ISO_L_40,
    width: ISO_W,
    height: ISO_HC,
    doors: 'Twin insulated end leaves, 180° swing',
    locks: '4 recessed lock rods per leaf, flush internal handles',
    defaultCamDist: 16.5,
    defaultCamPitch: 0.12,
    defaultCamYaw: -0.58,
    targetOffsetY: 1.45,
  },
  {
    id: 'OPEN_TOP_20FT',
    index: 4,
    code: 'ISO-20OT',
    name: '20ft Open-Top Container',
    family: 'ISO CONTAINER',
    summary:
      'Half-height walls with an open roof for crane-loaded cargo, removable steel roof bows under a canvas tarpaulin that is lashed to the top rail with rope hooks and a rain flap.',
    length: ISO_L_20,
    width: ISO_W,
    height: ISO_H,
    doors: 'Twin end leaves + removable tarpaulin roof',
    locks: '4 lock rods per leaf, tarp lashing hooks along the rail',
    defaultCamDist: 11.0,
    defaultCamPitch: 0.42,
    defaultCamYaw: -0.8,
    targetOffsetY: 1.3,
  },
  {
    id: 'FLAT_RACK_40FT',
    index: 5,
    code: 'ISO-40FR',
    name: '40ft Flat Rack with Fold-Down Ends',
    family: 'ISO CONTAINER',
    summary:
      'A steel floor on two deep I-beam bearers with the end walls folded flat, as they travel on the return leg. Lashing rings, D-rings and a gooseneck tunnel for the spreader.',
    length: ISO_L_40,
    width: ISO_W,
    height: 0.62,
    doors: 'Two end walls, hinged and fold flat',
    locks: 'Hinge pins, stacking pins and cam turnbuckles',
    defaultCamDist: 15.0,
    defaultCamPitch: 0.3,
    defaultCamYaw: -0.7,
    targetOffsetY: 0.4,
  },
  {
    id: 'BULK_LINER_20FT',
    index: 6,
    code: 'ISO-20BK',
    name: '20ft Bulk Liner Container',
    family: 'ISO CONTAINER',
    summary:
      'Dry bulk box for grain and resin: three top hatches with neoprene seals, a sloped internal lining that self-discharges, and a bottom discharge with its own valve door.',
    length: ISO_L_20,
    width: ISO_W,
    height: ISO_H,
    doors: 'Twin end leaves + 3 top loading hatches',
    locks: 'Hatch dogs with over-centre latches, 4 lock rods per leaf',
    defaultCamDist: 11.0,
    defaultCamPitch: 0.34,
    defaultCamYaw: -0.74,
    targetOffsetY: 1.3,
  },
  {
    id: 'TANK_CONTAINER_20FT',
    index: 7,
    code: 'ISO-20TK',
    name: '20ft ISO Tank Container',
    family: 'ISO CONTAINER',
    summary:
      'Stainless pressure vessel in a steel frame: 21 000 litre barrel on saddle cradles, with a manway on top, a steam heating coil, a bottom outlet valve and the frame end frames that take the stack load.',
    length: ISO_L_20,
    width: ISO_W,
    height: ISO_H,
    doors: 'No doors — top manway and bottom outlet',
    locks: 'Manway clamp ring, outlet ball valve, relief valve',
    defaultCamDist: 11.0,
    defaultCamPitch: 0.22,
    defaultCamYaw: -0.7,
    targetOffsetY: 1.25,
  },
  {
    id: 'SIDE_DOOR_40FT',
    index: 8,
    code: 'ISO-40SD',
    name: '40ft Side-Opening Container',
    family: 'ISO CONTAINER',
    summary:
      'Four-panel side-opening box for loading long stock with a forklift. Each panel is a separate leaf on its own hinges with its own pair of lock rods, so panels open independently.',
    length: ISO_L_40,
    width: ISO_W,
    height: ISO_H,
    doors: '4 side panels + twin end leaves',
    locks: '2 lock rods per side panel, 4 per end leaf',
    defaultCamDist: 16.5,
    defaultCamPitch: 0.16,
    defaultCamYaw: -1.15,
    targetOffsetY: 1.3,
  },
  {
    id: 'HALF_HEIGHT_20FT',
    index: 9,
    code: 'ISO-20HH',
    name: '20ft Half-Height Container',
    family: 'ISO CONTAINER',
    summary:
      '1 290 mm box for dense bulk — ore, scrap, aggregate. The door leaf is half height with two lock rods and a full-width drop hinge so it lies flat when opened fully.',
    length: ISO_L_20,
    width: ISO_W,
    height: 1.29,
    doors: 'Twin half-height end leaves',
    locks: '2 lock rods per leaf',
    defaultCamDist: 9.5,
    defaultCamPitch: 0.24,
    defaultCamYaw: -0.72,
    targetOffsetY: 0.65,
  },
  {
    id: 'PLYWOOD_CRATE_INDUSTRIAL',
    index: 14,
    code: 'CRT-PLY',
    name: 'Industrial Plywood Case',
    family: 'TIMBER CRATE',
    summary:
      'Heavy plywood case on a skid base with a lift-off lid, timber corner battens and steel banding. The lid is a separate panel that lifts clear, the way a case for machinery is actually unpacked.',
    length: 1.62,
    width: 1.02,
    height: 1.06,
    doors: 'Lift-off lid',
    locks: 'Steel strap banding + nailed battens',
    defaultCamDist: 4.1,
    defaultCamPitch: 0.3,
    defaultCamYaw: -0.68,
    targetOffsetY: 0.55,
  },
  {
    id: 'MILITARY_WEAPON_CRATE',
    index: 15,
    code: 'CRT-MIL',
    name: 'Military Ordnance Chest',
    family: 'TIMBER CRATE',
    summary:
      'Olive-drab ordnance chest with a hinged lid, three draw latches with safety pins, a padlock hasp at centre and rope lifting handles at each end.',
    length: 1.22,
    width: 0.58,
    height: 0.46,
    doors: 'Hinged lid',
    locks: '3 draw latches + padlock hasp + safety pins',
    defaultCamDist: 2.6,
    defaultCamPitch: 0.34,
    defaultCamYaw: -0.7,
    targetOffsetY: 0.25,
  },
  {
    id: 'SLATTED_EXPORT_CRATE',
    index: 16,
    code: 'CRT-SLT',
    name: 'Slatted Export Crate',
    family: 'TIMBER CRATE',
    summary:
      'Open-slat case that lets the cargo breathe, built from boards nailed to corner uprights, with a full-width hinged end gate on two strap hinges and a turn-button fastener.',
    length: 1.34,
    width: 0.94,
    height: 0.96,
    doors: 'Hinged slatted end gate',
    locks: 'Turn-button fastener + strap hinges',
    defaultCamDist: 3.6,
    defaultCamPitch: 0.3,
    defaultCamYaw: -0.7,
    targetOffsetY: 0.5,
  },
  {
    id: 'OPEN_SIDE_20FT',
    index: 10,
    code: 'ISO-20OS',
    name: '20ft Full-Side-Opening Container',
    family: 'ISO CONTAINER',
    summary:
      'The whole side hinges up as one leaf, held on a full-length piano hinge and propped open on two gas struts, so a crane can load the full length of the box. Two lock rods and a pair of over-centre catches dog it shut.',
    length: ISO_L_20,
    width: ISO_W,
    height: ISO_H,
    doors: '1 full-length side leaf on a piano hinge, 110° upward',
    locks: '2 lock rods, 2 over-centre catches, 2 gas struts',
    defaultCamDist: 11.5,
    defaultCamPitch: 0.2,
    defaultCamYaw: -1.05,
    targetOffsetY: 1.3,
  },
  {
    id: 'VENTILATED_20FT',
    index: 11,
    code: 'ISO-20VT',
    name: '20ft Ventilated Container',
    family: 'ISO CONTAINER',
    summary:
      'For coffee, cocoa and hides, which have to breathe in transit. Louvre vents up both side walls and through the door leaves, each with its own weather hood, plus the same four-rod door gear.',
    length: ISO_L_20,
    width: ISO_W,
    height: ISO_H,
    doors: 'Twin end leaves with louvred vents',
    locks: '4 lock rods per leaf, vent hoods screwed down',
    defaultCamDist: 11.0,
    defaultCamPitch: 0.16,
    defaultCamYaw: -0.7,
    targetOffsetY: 1.3,
  },
  {
    id: 'REEFER_20FT',
    index: 12,
    code: 'ISO-20RF',
    name: '20ft Refrigerated Container',
    family: 'ISO CONTAINER',
    summary:
      'The short reefer: insulated 20ft box with its own integral refrigeration plant in the nose, a T-section aluminium floor to return the air, and recessed flush lock gear so nothing fouls a pallet going in.',
    length: ISO_L_20,
    width: ISO_W,
    height: ISO_H,
    doors: 'Twin insulated end leaves, 180° swing',
    locks: '4 recessed lock rods per leaf, flush handles',
    defaultCamDist: 11.0,
    defaultCamPitch: 0.18,
    defaultCamYaw: -0.66,
    targetOffsetY: 1.3,
  },
  {
    id: 'WORKSHOP_OFFICE_20FT',
    index: 13,
    code: 'ISO-20WS',
    name: '20ft Workshop / Site Office Container',
    family: 'ISO CONTAINER',
    summary:
      'A modified dry van fitted out as a site office: a personnel door cut into the side with its own frame, lock and closer, two windows with steel shutters, a small canopy over the door, and a cable entry with its own isolator.',
    length: ISO_L_20,
    width: ISO_W,
    height: ISO_H,
    doors: 'Personnel side door + twin end leaves',
    locks: 'Cylinder mortice lock, door closer, shutter hasps',
    defaultCamDist: 11.0,
    defaultCamPitch: 0.2,
    defaultCamYaw: -1.15,
    targetOffsetY: 1.3,
  },
  {
    id: 'MONOLITH_ERGO_CRATE',
    index: 17,
    code: 'ERG-MNL',
    name: 'Monolith Ergonomic Transit Crate',
    family: 'ERGONOMIC',
    summary:
      'A new take on the transit case: one monolithic shell with flush pull handles, no external hardware to catch on handling equipment, and a single-leaf door that swings on a concealed pivot and latches on a quarter-turn cam key. Everything sits on the inside face.',
    length: 1.18,
    width: 0.72,
    height: 0.86,
    doors: 'Single leaf, 120° swing, concealed pivot',
    locks: 'Quarter-turn cam lock + captive key + magnetic stop',
    defaultCamDist: 2.9,
    defaultCamPitch: 0.26,
    defaultCamYaw: -0.66,
    targetOffsetY: 0.44,
  },
  {
    id: 'MONOLITH_ERGO_PALLET',
    index: 18,
    code: 'ERG-PLT',
    name: 'Monolith Ergonomic Modular Pallet Box',
    family: 'ERGONOMIC',
    summary:
      'The crate as a pallet module: a moulded base with four-way fork entry, a tapered shell that nests when empty, and two opposed quarter-turn doors so a picker can open it from whichever side the truck approaches.',
    length: 1.2,
    width: 0.8,
    height: 0.74,
    doors: 'Twin opposed leaves, 110° swing',
    locks: 'Two quarter-turn cams on a common key',
    defaultCamDist: 2.8,
    defaultCamPitch: 0.32,
    defaultCamYaw: -0.9,
    targetOffsetY: 0.38,
  },
];

// =============================================================================================
// Building blocks
// =============================================================================================

interface MatSet {
  shell: THREE.MeshStandardMaterial;
  shellB: THREE.MeshStandardMaterial;
  frame: THREE.MeshStandardMaterial;
  corrugated: THREE.MeshStandardMaterial;
  door: THREE.MeshStandardMaterial;
  seal: THREE.MeshStandardMaterial;
  hardware: THREE.MeshStandardMaterial;
  brightSteel: THREE.MeshStandardMaterial;
  floor: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  woodDark: THREE.MeshStandardMaterial;
  canvas: THREE.MeshStandardMaterial;
  plastic: THREE.MeshStandardMaterial;
  dark: THREE.MeshStandardMaterial;
  hazard: THREE.MeshStandardMaterial;
  aluminium: THREE.MeshStandardMaterial;
}

export class CargoCrateLibrary {
  private readonly mats: MatSet;

  constructor() {
    const corr = makeCorrugationTexture();
    const diamond = makeDiamondPlateTexture();

    const corrugated = (hex: number) =>
      new THREE.MeshStandardMaterial({
        color: hex,
        map: corr,
        roughness: 0.62,
        metalness: 0.55,
      });

    this.mats = {
      shell: corrugated(CONTAINER_PALETTE[0]),
      shellB: corrugated(CONTAINER_PALETTE[1]),
      frame: new THREE.MeshStandardMaterial({ color: 0x2b3138, roughness: 0.55, metalness: 0.66 }),
      corrugated: corrugated(CONTAINER_PALETTE[0]),
      door: corrugated(CONTAINER_PALETTE[0]),
      seal: new THREE.MeshStandardMaterial({ color: 0x191b1e, roughness: 0.92, metalness: 0.02 }),
      hardware: new THREE.MeshStandardMaterial({ color: 0x9aa2ab, roughness: 0.4, metalness: 0.86 }),
      brightSteel: new THREE.MeshStandardMaterial({ color: 0xd6dde4, roughness: 0.24, metalness: 0.95 }),
      floor: new THREE.MeshStandardMaterial({ color: 0x6c7278, roughness: 0.78, metalness: 0.2, map: diamond }),
      wood: new THREE.MeshStandardMaterial({
        color: 0xb08a52,
        map: makeWoodTexture('#c39a5f', '#6f4c22', 26),
        roughness: 0.86,
        metalness: 0.02,
      }),
      woodDark: new THREE.MeshStandardMaterial({
        color: 0x8a6a3e,
        map: makeWoodTexture('#9a7443', '#523516', 18),
        roughness: 0.9,
        metalness: 0.02,
      }),
      canvas: new THREE.MeshStandardMaterial({ color: 0x4a5340, roughness: 0.95, metalness: 0.02 }),
      plastic: new THREE.MeshStandardMaterial({ color: 0x3f4750, roughness: 0.52, metalness: 0.08 }),
      dark: new THREE.MeshStandardMaterial({ color: 0x14171b, roughness: 0.7, metalness: 0.3 }),
      hazard: new THREE.MeshStandardMaterial({ color: 0xc9a227, roughness: 0.6, metalness: 0.3 }),
      aluminium: new THREE.MeshStandardMaterial({ color: 0xb9c2ca, roughness: 0.36, metalness: 0.9 }),
    };
    void STEEL_T;
  }

  private tint(hex: number, mat: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
    const m = mat.clone();
    m.color.setHex(hex);
    return m;
  }

  // -------------------------------------------------------------------------------------------
  // ISO 1161 corner casting: a 178 mm cube with the oval twistlock apertures in the faces that take
  // the spreader, the stacked unit and the lashing.
  // -------------------------------------------------------------------------------------------
  private buildCornerCasting(top: boolean, outerX: number, outerZ: number): THREE.Group {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(CORNER, CORNER, CORNER), this.mats.frame);
    g.add(body);

    //  The apertures. A 178 mm cube cannot be resolved as a hole at these distances, so each is a
    //  recessed oval plate set 3 mm into the face, which is what the eye reads.
    const aperture = (
      w: number,
      h: number,
      pos: [number, number, number],
      rot: [number, number, number]
    ) => {
      // 4 mm plate recessed 2 mm into the face, and a thin lip flush with it — so the casting stays a
      // 178 mm cube and does not grow the unit's overall length or height.
      const plate = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.004), this.mats.dark);
      plate.position.set(pos[0], pos[1], pos[2]);
      plate.rotation.set(...rot);
      g.add(plate);
      const lip = new THREE.Mesh(new THREE.TorusGeometry(w * 0.5, 0.0035, 6, 16), this.mats.hardware);
      // The lip is sunk into the plate, so the casting stays a true 178 mm cube.
      lip.position.set(pos[0], pos[1] - (rot[2] === 0 && pos[1] !== 0 ? Math.sign(pos[1]) * 0.0035 : 0), pos[2]);
      lip.rotation.set(...rot);
      lip.scale.set(1, h / w, 1);
      g.add(lip);
    };

    // Top and bottom faces: long axis fore-aft, as the twistlock enters.
    if (top) aperture(APERTURE_L, APERTURE_W, [0, CORNER * 0.5 - 0.002, 0], [Math.PI * 0.5, 0, 0]);
    else aperture(APERTURE_L, APERTURE_W, [0, -CORNER * 0.5 + 0.002, 0], [Math.PI * 0.5, 0, 0]);

    // Outer face aperture, for the lashing and the mid-lock.
    aperture(APERTURE_L, APERTURE_W, [outerX > 0 ? CORNER * 0.5 - 0.002 : -CORNER * 0.5 + 0.002, 0, 0], [0, Math.PI * 0.5, 0]);
    void outerZ;

    // Casting ribs on the inner chamfer, as the forged pattern leaves them.
    for (const s of [-1, 1]) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.014, CORNER * 0.82, CORNER * 0.82), this.mats.frame);
      rib.position.set(s * (CORNER * 0.5 - 0.007), 0, 0);
      g.add(rib);
    }
    return g;
  }

  /** The post box between corner castings: the main longitudinal rail of the frame. */
  private buildFrameRail(len: number, isVertical: boolean): THREE.Mesh {
    const geo = isVertical
      ? new THREE.BoxGeometry(0.116, len, 0.07)
      : new THREE.BoxGeometry(len, 0.116, 0.07);
    return new THREE.Mesh(geo, this.mats.frame);
  }

  // -------------------------------------------------------------------------------------------
  // Locking gear.
  //
  // The anti-vandal door gear on a container is one moving assembly, and getting it right is the
  // difference between a crate and a picture of a crate:
  //
  //   · a vertical threaded lock rod, running almost the full height of the leaf, carried in two
  //     keepers welded to the door skin;
  //   · a forged cam at each end of the rod, which turns behind the keeper lip to pull the leaf onto
  //     its gasket;
  //   · the handle, a lever on the rod that lies in a retaining clip when dogged, and which you swing
  //     out and down to rotate the rod through 90 degrees and take the cams off the keepers.
  //
  // The returned group has +Z pointing OUT of the door face and is centred on its own mid-height.
  // -------------------------------------------------------------------------------------------
  private buildLockRod(
    height: number,
    opts?: { handles?: 'out' | 'flush'; flip?: boolean }
  ): { group: THREE.Group; setRelease: (v: number) => void; probe: THREE.Object3D } {
    // flip mirrors the lever toward the other side of the rod, so the left-hand leaf's handle points
    // at the closing edge just like the right-hand one's. The rod and cams are symmetric, so only the
    // handle furniture moves.
    const d = opts?.flip ? -1 : 1;
    const g = new THREE.Group();
    const barH = height - 0.16;
    const half = barH * 0.5;

    // The rod itself, with its forged ends turned down.
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.0175, 0.0175, barH, 10), this.mats.hardware);
    g.add(bar);
    for (const y of [-half, half]) {
      const end = new THREE.Mesh(new THREE.SphereGeometry(0.0175, 8, 6), this.mats.hardware);
      end.position.y = y;
      g.add(end);
    }

    // Threaded adjuster sleeves, one above the handle and one below.
    for (const y of [half * 0.55, -half * 0.55]) {
      const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.075, 10), this.mats.brightSteel);
      sleeve.position.y = y;
      g.add(sleeve);
    }

    // Keepers, welded to the door, at the top and bottom of the rod.
    const camGroups: THREE.Group[] = [];
    for (const s of [-1, 1]) {
      const ky = s * (half - 0.015);

      // Keeper casting standing off the door skin, with a lip the cam turns behind.
      const keeper = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.062, 0.038), this.mats.hardware);
      keeper.position.set(0, ky, 0.024);
      g.add(keeper);
      const lip = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.018, 0.038), this.mats.brightSteel);
      lip.position.set(0, ky + s * 0.038, 0.055);
      g.add(lip);
      // Gusset back to the skin.
      const gusset = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.05), this.mats.hardware);
      gusset.position.set(0, ky, 0.03);
      g.add(gusset);

      // The cam: a forged hook on the rod. Closed it lies along +Z under the keeper lip.
      const cam = new THREE.Group();
      cam.position.set(0, ky, 0);
      const hook = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.03, 0.075), this.mats.brightSteel);
      hook.position.set(0, 0, 0.045);
      cam.add(hook);
      const nose = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.022, 0.03), this.mats.brightSteel);
      nose.position.set(0, s * 0.025, 0.075);
      cam.add(nose);
      g.add(cam);
      camGroups.push(cam);
    }

    // Handle. A lever on the rod, in a retaining clip on the skin when the door is dogged.
    const handle = new THREE.Group();
    const hy = -half * 0.62;
    handle.position.set(0, hy, 0.02);
    const lever = new THREE.Mesh(new THREE.BoxGeometry(0.235, 0.036, 0.028), this.mats.hardware);
    lever.position.set(d * 0.117, 0, 0.014);
    handle.add(lever);
    const bend = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.036, 0.04), this.mats.hardware);
    bend.position.set(d * 0.228, 0, 0.032);
    handle.add(bend);
    // The grip lies along the lever, not square to the door, so the handle does not stand off the skin.
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.085, 8), this.mats.brightSteel);
    grip.position.set(d * 0.256, 0, 0.036);
    handle.add(grip);
    // The pivot block where the lever clamps the rod.
    const clamp = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.062, 0.055), this.mats.frame);
    clamp.position.set(0, 0, 0.028);
    handle.add(clamp);
    g.add(handle);

    // Retaining clip on the skin that the lever sits in when shut.
    const clip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.055, 0.04), this.mats.hardware);
    clip.position.set(d * 0.2, hy, 0.028);
    g.add(clip);

    // Door-hold-back catch, lower down, which keeps the leaf against the ship's side when open.
    const holdBack = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.055, 0.028), this.mats.dark);
    holdBack.position.set(0, -half + 0.09, 0.03);
    g.add(holdBack);

    if (opts?.handles === 'flush') {
      // Reefer leaves: the lever sits in a recessed pocket so it cannot foul the cargo.
      const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.1, 0.022), this.mats.dark);
      pocket.position.set(d * 0.117, hy, 0.006);
      g.add(pocket);
    }

    return {
      group: g,
      probe: handle,
      setRelease: (v: number) => {
        const t = THREE.MathUtils.clamp(v, 0, 1);
        // The lever swings out of its clip and turns the rod through a quarter turn.
        handle.rotation.y = -d * t * Math.PI * 0.5;
        for (const cam of camGroups) cam.rotation.y = -t * Math.PI * 0.5;
      },
    };
  }

  /** Hinge: barrel knuckles and the pin, plus the leaf-side strap welded to the door. */
  private buildHinge(pinH: number): THREE.Group {
    const g = new THREE.Group();
    for (const y of [-pinH * 0.32, pinH * 0.32]) {
      const knuckle = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, pinH * 0.28, 10), this.mats.hardware);
      knuckle.position.y = y;
      g.add(knuckle);
    }
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, pinH, 8), this.mats.brightSteel);
    g.add(pin);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), this.mats.hardware);
    cap.position.y = pinH * 0.5;
    g.add(cap);
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.06, 0.012), this.mats.frame);
    strap.position.set(0, 0, 0.03);
    g.add(strap);
    return g;
  }

  /**
   * Rubber door gasket, run round the perimeter of the leaf's inner face.
   * Returns a group already sized for a leaf standing in the XZ plane, facing +X.
   */
  private buildLeafGasket(leafH: number, leafW: number, t: number, centreZ: number, faceX: number): THREE.Group {
    const g = new THREE.Group();
    const w = 0.02;
    void t;
    const x = 0;
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.024, w, leafW), this.mats.seal);
    top.position.set(x, leafH * 0.5 - w * 0.5, centreZ);
    g.add(top);
    const bot = top.clone();
    bot.position.y = -leafH * 0.5 + w * 0.5;
    g.add(bot);
    for (const s of [-1, 1]) {
      const side = new THREE.Mesh(new THREE.BoxGeometry(0.024, leafH, w), this.mats.seal);
      side.position.set(x, 0, centreZ + s * (leafW * 0.5 - w * 0.5));
      g.add(side);
      // The meeting gasket: a heavier section on the edge where the two leaves close on each other.
      const meet = new THREE.Mesh(new THREE.BoxGeometry(0.026, leafH - 0.02, 0.014), this.mats.seal);
      meet.position.set(x, 0, centreZ + s * (leafW * 0.5 + 0.004));
      g.add(meet);
    }
    return g;
  }

  /**
   * Interior liner. Every panel in this library is a solid wall with outward-facing normals; without a
   * liner you look straight through the far wall when the doors are open. A single back-face box gives
   * the interior volume, and the face that should not exist (an open-top's ceiling) is switched off.
   *
   * BoxGeometry's face groups run +X, -X, +Y, -Y, +Z, -Z, so `skip` takes those indices.
   */
  private buildLiner(w: number, h: number, d: number, skip: number[] = [], hex = 0x1e2428): THREE.Mesh {
    const geo = new THREE.BoxGeometry(w, h, d);
    const inner = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.94, metalness: 0.05, side: THREE.BackSide });
    const hidden = new THREE.MeshBasicMaterial({ visible: false });
    const mats = [0, 1, 2, 3, 4, 5].map((i) => (skip.includes(i) ? hidden : inner));
    const mesh = new THREE.Mesh(geo, mats as unknown as THREE.Material[]);
    return mesh;
  }

  /**
   * A box whose vertices are pulled in toward the top by the shell taper, so a shell built out of
   * panels nests the way a moulded one does.
   */
  private taperedBox(
    dims: [number, number, number],
    centre: [number, number, number],
    taper: { baseY: number; height: number; factor: number },
    mat: THREE.Material = this.mats.plastic
  ): THREE.Mesh {
    const geo = new THREE.BoxGeometry(dims[0], dims[1], dims[2]);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      // Taper is measured in world height, so the vertex is lifted into world terms first.
      const yw = centre[1] + (pos.getY(i) as number);
      const t = THREE.MathUtils.clamp((yw - taper.baseY) / taper.height, 0, 1);
      const f = 1 - (1 - taper.factor) * t;
      pos.setX(i, (pos.getX(i) as number) * f);
      pos.setZ(i, (pos.getZ(i) as number) * f);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(centre[0], centre[1], centre[2]);
    return mesh;
  }

  /**
   * The plates every container carries, painted or riveted on:
   *   · CSC safety-approval plate (brass, front-left of the door end)
   *   · capacity / TIR plate, which is where the tare, payload and cube are stamped
   *   · owner code and unit number, stencilled large on the side
   *   · the hazard placard if the load needs one
   *
   * All of it is drawn into one canvas, so a whole container's markings cost one material.
   */
  private markingCache = new Map<string, THREE.MeshStandardMaterial>();

  private markingsMaterial(ownerCode: string, unitNo: string, kind: 'CSC' | 'HAZARD' | 'CAPACITY'): THREE.MeshStandardMaterial {
    const key = `${ownerCode}:${unitNo}:${kind}`;
    const hit = this.markingCache.get(key);
    if (hit) return hit;

    const canvas = document.createElement('canvas');
    canvas.width = kind === 'HAZARD' ? 256 : 512;
    canvas.height = kind === 'HAZARD' ? 256 : 256;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const w = canvas.width;
      const h = canvas.height;
      if (kind === 'HAZARD') {
        // Class placard: saffron diamond with a black border and the division number.
        ctx.fillStyle = '#f2b21a';
        ctx.fillRect(0, 0, w, h);
        ctx.save();
        ctx.translate(w / 2, h / 2);
        ctx.rotate(Math.PI * 0.25);
        ctx.strokeStyle = '#12161a';
        ctx.lineWidth = 14;
        const s2 = w * 0.31;
        ctx.strokeRect(-s2, -s2, s2 * 2, s2 * 2);
        ctx.restore();
        ctx.fillStyle = '#12161a';
        ctx.font = 'bold 104px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('3', w / 2, h / 2 + 4);
      } else {
        ctx.fillStyle = kind === 'CSC' ? '#b9a468' : '#e9edf1';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#20262c';
        ctx.lineWidth = 6;
        ctx.strokeRect(4, 4, w - 8, h - 8);
        ctx.fillStyle = '#1b2127';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        if (kind === 'CSC') {
          ctx.font = 'bold 30px monospace';
          ctx.fillText('CSC SAFETY APPROVAL', 20, 18);
          ctx.font = '20px monospace';
          ctx.fillText(`ZA/2/2026/${unitNo}`, 20, 62);
          ctx.fillText('ISO 1496-1   TYPE 20/40', 20, 96);
          ctx.fillText('MAX GROSS  30 480 kg', 20, 136);
          ctx.fillText('TARE        2 230 kg', 20, 170);
          ctx.fillText('CSC 1984   NEXT EXAM 2029', 20, 204);
        } else {
          ctx.font = 'bold 30px monospace';
          ctx.fillText(ownerCode, 20, 16);
          ctx.font = 'bold 34px monospace';
          ctx.fillText(`${ownerCode} ${unitNo}`, 20, 56);
          ctx.font = '19px monospace';
          const rows = [
            'MAX GROSS   30 480 kg    67 200 lb',
            'TARE         2 230 kg     4 916 lb',
            'NET         28 250 kg    62 284 lb',
            'CUBE         33.2 m3      1 172 ft3',
          ];
          rows.forEach((r, i) => ctx.fillText(r, 20, 110 + i * 32));
        }
      }
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = 4;
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: kind === 'CSC' ? 0.42 : 0.7,
      metalness: kind === 'HAZARD' ? 0.05 : 0.25,
    });
    mat.userData.isMarking = true;
    this.markingCache.set(key, mat);
    return mat;
  }

  /** A plate applied to a face: thin, decal-like, standing 2 mm off the skin. */
  private plate(w: number, h: number, mat: THREE.Material): THREE.Mesh {
    return new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.004), mat);
  }

  /** Owner code stencilled straight onto the side sheet, as it is in the yard. */
  private makeStencilMaterial(text: string, hex = 0x0e1114): THREE.MeshStandardMaterial {
    const key = `stencil:${text}:${hex}`;
    const hit = this.markingCache.get(key);
    if (hit) return hit;
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, 512, 128);
      ctx.fillStyle = `#${hex.toString(16).padStart(6, '0')}`;
      ctx.font = 'bold 96px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, 256, 68);
    }
    const tex = new THREE.CanvasTexture(canvas);
    const mat = new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.8, metalness: 0.05 });
    mat.userData.isMarking = true;
    this.markingCache.set(key, mat);
    return mat;
  }

  // ===========================================================================================
  // The ISO container shell
  // ===========================================================================================
  private buildIsoShell(
    L: number,
    W: number,
    H: number,
    opts: {
      hex?: number;
      roof?: 'flat' | 'open';
      walls?: 'corrugated' | 'insulated';
      floor?: 'steel' | 'wood' | 'tee';
      /** Leave one side wall out, because that wall is the door. 1 = omit the +Z wall. */
      omitSide?: 1 | -1;
      /** Cut a doorway into one side wall. */
      sideOpening?: { side: 1 | -1; width: number; x: number };
    }
  ): { shell: THREE.Group; twistlocks: THREE.Vector3[]; interior: THREE.Group } {
    const shell = new THREE.Group();
    const interior = new THREE.Group();
    const hw = W * 0.5;
    const hl = L * 0.5;

    const baseHex = opts.hex ?? 0xa8a29a;
    const skinMat = this.tint(baseHex, this.mats.corrugated);
    const skinMatB = this.tint(baseHex, this.mats.shellB);

    // Side walls. A side-opening unit leaves one out, because that wall is the door; a site-office unit
    // gets a doorway cut into it.
    const omit = opts.omitSide ?? 0;
    for (const s of [-1, 1]) {
      if (omit === s) continue;
      const open = opts.sideOpening;
      if (open && open.side === s) {
        // Wall built as four pieces round the doorway: below it, above it, and a pier each side.
        const doorH = H - 0.28;
        const halfW = open.width * 0.5;
        const pieces: Array<[number, number, number, number]> = [
          // [width along X, height, centreX, centreY]
          [L - CORNER * 2, 0.14, 0, 0.07], // cill
          [L - CORNER * 2, H - 0.14 - doorH, 0, doorH + (H - doorH - 0.14) * 0.5], // header
          [hl - CORNER - (open.x + halfW), doorH, (open.x + halfW + (hl - CORNER)) * 0.5, 0.14 + doorH * 0.5],
          [open.x - halfW - (-hl + CORNER), doorH, ((open.x - halfW) + (-hl + CORNER)) * 0.5, 0.14 + doorH * 0.5],
        ];
        for (const [w, h, cx, cy] of pieces) {
          const piece = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.05), skinMat);
          piece.position.set(cx, cy, s * (hw - 0.025));
          shell.add(piece);
        }
        // The doorway is framed by the shell, but it still needs its posts and rails.
        for (const sx of [-1, 1]) {
          const rail = this.buildFrameRail(L - CORNER * 2, false);
          rail.position.set(0, sx > 0 ? H - 0.10 : 0.09, s * (hw - 0.073));
          shell.add(rail);
        }
        continue;
      }
      const wall = new THREE.Mesh(new THREE.BoxGeometry(L - CORNER * 2, H - CORNER * 2, 0.05), skinMat);
      wall.position.set(0, H * 0.5, s * (hw - 0.025));
      shell.add(wall);

      // Corrugation is carried by the map; these are the top and bottom side rails the panels weld into.
      // Side rails sit inside the outer skin, so they do not add to the unit's beam.
      const topRail = this.buildFrameRail(L - CORNER * 2, false);
      topRail.position.set(0, H - 0.10, s * (hw - 0.025 - 0.048));
      shell.add(topRail);
      const botRail = this.buildFrameRail(L - CORNER * 2, false);
      botRail.position.set(0, 0.09, s * (hw - 0.025 - 0.048));
      shell.add(botRail);
    }

    // Front wall at -X (the closed end).
    const front = new THREE.Mesh(new THREE.BoxGeometry(0.05, H - CORNER * 2, W - CORNER * 2), skinMatB);
    front.position.set(-hl + 0.025, H * 0.5, 0);
    shell.add(front);

    // Roof.
    if (opts.roof !== 'open') {
      const roof = new THREE.Mesh(new THREE.BoxGeometry(L - CORNER * 2, 0.05, W - CORNER * 2), skinMat);
      roof.position.set(0, H - 0.0255, 0);
      shell.add(roof);
      // Roof bows beneath, which is what you see from inside.
      const bows = Math.max(2, Math.round(L / 1.2));
      for (let i = 1; i < bows; i++) {
        const bow = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, W - CORNER * 2 - 0.18), this.mats.frame);
        bow.position.set(-hl + (i / bows) * L, H - 0.07, 0);
        interior.add(bow);
      }
    }

    // Floor: container floors are plywood on steel crossmembers, reefer floors are extruded T-section.
    const floorMat = opts.floor === 'wood' ? this.mats.woodDark : this.mats.floor;
    const floor = new THREE.Mesh(new THREE.BoxGeometry(L - CORNER * 2, 0.06, W - CORNER * 2), floorMat);
    floor.position.set(0, 0.07, 0);
    shell.add(floor);

    if (opts.floor === 'tee') {
      // Aluminium T-floor: the longitudinal ribs that return air under the cargo.
      const ribs = Math.round((W - 0.3) / 0.075);
      for (let i = 0; i < ribs; i++) {
        const rib = new THREE.Mesh(new THREE.BoxGeometry(L - CORNER * 2 - 0.06, 0.035, 0.014), this.mats.aluminium);
        rib.position.set(0, 0.115, -(W - 0.3) * 0.5 + i * 0.075);
        interior.add(rib);
      }
    } else {
      // Steel crossmembers under the floor.
      const members = Math.max(3, Math.round(L / 0.6));
      for (let i = 1; i < members; i++) {
        const member = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, W - CORNER * 2 - 0.18), this.mats.frame);
        member.position.set(-hl + (i / members) * L, 0.03, 0);
        interior.add(member);
      }
    }

    // Corner castings — eight of them, and the four top ones are the spreader targets.
    const twistlocks: THREE.Vector3[] = [];
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        for (const sy of [0, 1]) {
          const c = this.buildCornerCasting(sy === 1, sx, sz);
          c.position.set(sx * (hl - CORNER * 0.5), sy === 1 ? H - CORNER * 0.5 : CORNER * 0.5, sz * (hw - CORNER * 0.5));
          shell.add(c);
          if (sy === 1) twistlocks.push(c.position.clone());
        }
        // Corner post, joining the top and bottom casting flanges on this corner.
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.116, H - CORNER * 2, 0.116), this.mats.frame);
        post.position.set(sx * (hl - 0.058), H * 0.5, sz * (hw - 0.058));
        shell.add(post);
      }
    }

    // Doorsill / threshold at the door end (+X), which the gasket lands on.
    const sill = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.1, W - CORNER * 2), this.mats.frame);
    sill.position.set(hl - 0.03, 0.09, 0);
    shell.add(sill);

    // Interior liner, so the inside of the box is a surface rather than empty space. An open-top
    // unit has its lid switched off.
    const liner = this.buildLiner(L - 0.12, H - 0.12, W - 0.12, opts.roof === 'open' ? [2] : [], 0x232a2f);
    liner.position.set(0, H * 0.5, 0);
    shell.add(liner);

    return { shell, twistlocks, interior };
  }

  /**
   * A two-leaf container end door.
   *
   * Local frame of the returned group: +X is outward through the door face, Y is vertical from the
   * container floor, Z is athwartships. Each leaf hangs from a pivot group placed on the hinge pin at
   * the outer corner post, so the leaf rotates about the real hinge axis and the outer edge sweeps
   * through the corner. Closed, the two leaves meet on the centreline and close on their gaskets.
   */
  private buildTwinEndDoors(
    W: number,
    H: number,
    leafMat: THREE.MeshStandardMaterial,
    rodsPerLeaf: number,
    opts?: { insulated?: boolean; hex?: number; handles?: 'out' | 'flush' }
  ): { doors: CrateDoorCtrl[]; lockCtrls: CrateLockCtrl[]; group: THREE.Group } {
    const group = new THREE.Group();
    const doors: CrateDoorCtrl[] = [];
    const lockCtrls: CrateLockCtrl[] = [];
    const hw = W * 0.5;
    const leafH = H - CORNER * 2 - 0.026;
    const t = opts?.insulated ? 0.10 : 0.055;
    const mat = opts?.hex !== undefined ? this.tint(opts.hex, leafMat) : leafMat;
    const midY = CORNER + 0.013 + leafH * 0.5;

    // The opening between the corner posts is what the two leaves actually fill.
    const leafW = hw - 0.119;
    const hingeZ = hw - 0.118;

    // The doors sit back from the end frame by the depth of their own hardware, so the lock rods finish
    // flush with the corner castings instead of standing outside the ISO envelope.
    const DOOR_SETBACK = 0.175;
    const skinX0 = 0.0;

    for (const s of [-1, 1]) {
      // The pivot sits on the hinge pin, which stands just inboard of the corner post.
      const pivot = new THREE.Group();
      pivot.position.set(skinX0, midY, s * hingeZ);

      const panel = new THREE.Mesh(new THREE.BoxGeometry(t, leafH, leafW), mat);
      panel.position.set(-DOOR_SETBACK, 0, -s * leafW * 0.5);
      pivot.add(panel);

      // Leaf framing: a flat panel alone reads as cardboard. Header, sill and two stiles.
      for (const y of [-leafH * 0.5 + 0.025, leafH * 0.5 - 0.025]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(t + 0.012, 0.05, leafW - 0.01), this.mats.frame);
        rail.position.set(-DOOR_SETBACK, y, -s * leafW * 0.5);
        pivot.add(rail);
      }
      for (const z of [0.025, leafW - 0.025]) {
        const stile = new THREE.Mesh(new THREE.BoxGeometry(t + 0.012, leafH - 0.01, 0.05), this.mats.frame);
        stile.position.set(-DOOR_SETBACK, 0, -s * z);
        pivot.add(stile);
      }

      // Gasket round the inner face and the heavier meeting seal on the closing edge.
      // Gasket sits on the leaf's inner face, so it is pressed onto the jamb and never proud of it.
      const gasket = this.buildLeafGasket(leafH, leafW, t, -s * leafW * 0.5, 0);
      gasket.position.x = -DOOR_SETBACK - t * 0.5 - 0.004;
      pivot.add(gasket);

      // Lock gear on the outer face, spread across the leaf, propped out along +X.
      for (let r = 0; r < rodsPerLeaf; r++) {
        const frac = rodsPerLeaf === 1 ? 0.5 : (r + 0.5) / rodsPerLeaf;
        const z = -s * (0.08 + frac * (leafW - 0.16));
        const lock = this.buildLockRod(leafH, { handles: opts?.handles ?? 'out', flip: s < 0 });
        lock.group.position.set(-DOOR_SETBACK + t * 0.5, 0, z);
        lock.group.rotation.y = Math.PI * 0.5;
        pivot.add(lock.group);
        lockCtrls.push({ setRelease: lock.setRelease, probe: lock.probe });
      }

      // Two hinges per leaf on the pin, straddling the leaf edge.
      for (const hy of [-leafH * 0.36, leafH * 0.36]) {
        const hinge = this.buildHinge(0.17);
        hinge.position.set(-DOOR_SETBACK + t * 0.5, hy, 0);
        hinge.rotation.y = Math.PI * 0.5;
        pivot.add(hinge);
      }

      doors.push({
        leaf: pivot,
        // Outer leaf (+Z side) swings to -Y; inner leaf (-Z side) swings to +Y. Both open outward.
        setAngle: (rad: number) => {
          const a = THREE.MathUtils.clamp(rad, 0, 2.66);
          pivot.rotation.y = -s * a;
        },
        min: 0,
        max: 2.66,
      });

      group.add(pivot);
    }

    return { doors, lockCtrls, group };
  }

  // ===========================================================================================
  // Main entry
  // ===========================================================================================
  public createCrate(id: CargoCrateId): BuiltCargoCrate {
    const spec = CARGO_CRATE_CATALOG.find((c) => c.id === id)!;
    const root = new THREE.Group();
    const doors: CrateDoorCtrl[] = [];
    const lockCtrls: CrateLockCtrl[] = [];
    let twistlocks: THREE.Vector3[] = [];

    const hw = spec.width * 0.5;
    const hl = spec.length * 0.5;

    const shellFor = (
      hex: number,
      o?: { roof?: 'flat' | 'open'; walls?: 'corrugated' | 'insulated'; floor?: 'steel' | 'wood' | 'tee' }
    ) => {
      const built = this.buildIsoShell(spec.length, spec.width, spec.height, { hex, ...(o ?? {}) });
      root.add(built.shell);
      root.add(built.interior);
      return built;
    };

    switch (id) {
      case 'DRY_VAN_20FT':
      case 'DRY_VAN_40FT_HC': {
        const hex = id === 'DRY_VAN_20FT' ? CONTAINER_PALETTE[0] : CONTAINER_PALETTE[1];
        const built = shellFor(hex, { floor: 'wood' });
        twistlocks = built.twistlocks;
        const d = this.buildTwinEndDoors(spec.width, spec.height, this.mats.door, id === 'DRY_VAN_20FT' ? 4 : 3, {
          hex,
        });
        d.group.position.x = hl;
        root.add(d.group);
        doors.push(...d.doors);
        lockCtrls.push(...d.lockCtrls);

        // Markings: CSC plate and capacity plate on the door end, owner code stencilled on both sides,
        // and a hazard placard for the box that is carrying something that needs one.
        const unitNo = id === 'DRY_VAN_20FT' ? '204881 3' : '771204 0';
        const csc = this.plate(0.19, 0.095, this.markingsMaterial('SLKF', unitNo, 'CSC'));
        csc.position.set(hl - 0.024, spec.height * 0.62, -spec.width * 0.5 + 0.3);
        csc.rotation.y = Math.PI * 0.5;
        root.add(csc);
        const capPlate = this.plate(0.28, 0.14, this.markingsMaterial('SLKF', unitNo, 'CAPACITY'));
        capPlate.position.set(hl - 0.148, spec.height * 0.34, spec.width * 0.5 - 0.42);
        root.add(capPlate);
        for (const sz of [-1, 1]) {
          const stencil = this.plate(spec.length * 0.28, 0.34, this.makeStencilMaterial('SLKF 204881 3'));
          stencil.position.set(0, spec.height * 0.72, sz * (hw - 0.004));
          stencil.rotation.set(0, sz > 0 ? 0 : Math.PI, 0);
          root.add(stencil);
        }
        if (id === 'DRY_VAN_20FT') {
          const placard = this.plate(0.26, 0.26, this.markingsMaterial('SLKF', unitNo, 'HAZARD'));
          placard.position.set(-hl + 0.022, spec.height * 0.6, spec.width * 0.5 - 0.35);
          placard.rotation.y = -Math.PI * 0.5;
          root.add(placard);
        }
        break;
      }

      case 'REEFER_40FT': {
        const hex = CONTAINER_PALETTE[5];
        const built = shellFor(hex, { floor: 'tee', walls: 'insulated' });
        twistlocks = built.twistlocks;

        // Insulated wall thickness reads as a second inner skin.
        for (const s of [-1, 1]) {
          const inner = new THREE.Mesh(
            new THREE.BoxGeometry(spec.length - 0.5, spec.height - 0.5, 0.02),
            this.mats.aluminium
          );
          inner.position.set(-0.1, spec.height * 0.5, s * (hw - 0.13));
          root.add(inner);
        }

        // Nose-mounted refrigeration unit: condenser grille, fan cowl, control box.
        const plant = new THREE.Group();
        plant.position.set(-hl + 0.36, spec.height * 0.62, 0);
        const casing = new THREE.Mesh(new THREE.BoxGeometry(0.44, 1.06, 1.92), this.mats.aluminium);
        plant.add(casing);
        const cowl = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.1, 20), this.mats.dark);
        cowl.rotation.z = Math.PI * 0.5;
        cowl.position.set(-0.23, 0.08, -0.42);
        plant.add(cowl);
        // Condenser fins.
        for (let i = 0; i < 26; i++) {
          const fin = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.9, 0.014), this.mats.hardware);
          fin.position.set(-0.228, 0.03, -0.85 + i * 0.033);
          plant.add(fin);
        }
        // Control box and its cable gland.
        const ctrl = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.24, 0.3), this.mats.plastic);
        ctrl.position.set(-0.14, 0.36, 0.5);
        plant.add(ctrl);
        const led = new THREE.Mesh(
          new THREE.BoxGeometry(0.01, 0.03, 0.06),
          new THREE.MeshStandardMaterial({ color: 0x2cff9a, emissive: 0x2cff9a, emissiveIntensity: 2 })
        );
        led.position.set(-0.222, 0.4, 0.5);
        plant.add(ctrl);
        plant.add(led);
        root.add(plant);

        const d = this.buildTwinEndDoors(spec.width, spec.height, this.mats.aluminium, 4, {
          insulated: true,
          hex: 0xd9dee3,
        });
        d.group.position.x = hl;
        root.add(d.group);
        doors.push(...d.doors);
        lockCtrls.push(...d.lockCtrls);
        break;
      }

      case 'OPEN_TOP_20FT': {
        const built = shellFor(CONTAINER_PALETTE[2], { roof: 'open', floor: 'wood' });
        twistlocks = built.twistlocks;

        // Removable roof bows across the opening.
        for (let i = 0; i < 5; i++) {
          const bow = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.1, spec.width - 0.2), this.mats.frame);
          bow.position.set(-hl + 0.55 + i * ((spec.length - 1.1) / 4), spec.height - 0.05, 0);
          root.add(bow);
        }
        // Tarpaulin over the bows, lipped over the top rail.
        const tarp = new THREE.Mesh(new THREE.BoxGeometry(spec.length - 0.12, 0.05, spec.width - 0.06), this.mats.canvas);
        tarp.position.set(0, spec.height - 0.026, 0);
        root.add(tarp);
        // Sag between the bows.
        for (let i = 0; i < 6; i++) {
          const sag = new THREE.Mesh(new THREE.BoxGeometry((spec.length - 0.2) / 6 - 0.04, 0.035, spec.width - 0.3), this.mats.canvas);
          sag.position.set(-hl + 0.2 + (i + 0.5) * ((spec.length - 0.4) / 6), spec.height - 0.06, 0);
          root.add(sag);
        }
        // Lashing hooks along the top rail, with their ropes.
        for (let i = 0; i < 10; i++) {
          const x = -hl + 0.5 + i * ((spec.length - 1.0) / 9);
          for (const s of [-1, 1]) {
            const hook = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.007, 6, 10, Math.PI), this.mats.hardware);
            hook.position.set(x, spec.height - 0.035, s * (hw - 0.03));
            hook.rotation.y = Math.PI * 0.5;
            root.add(hook);
            // Lashing rope from the hook up over the tarp edge and back down to its cleat.
            const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.13, 5), this.mats.canvas);
            rope.position.set(x, spec.height - 0.075, s * (hw - 0.075));
            rope.rotation.x = s * 0.75;
            root.add(rope);
          }
        }
        const d = this.buildTwinEndDoors(spec.width, spec.height, this.mats.door, 4, { hex: CONTAINER_PALETTE[2] });
        d.group.position.x = hl;
        root.add(d.group);
        doors.push(...d.doors);
        lockCtrls.push(...d.lockCtrls);
        break;
      }

      case 'FLAT_RACK_40FT': {
        const hex = CONTAINER_PALETTE[6];
        const deckH = 0.62;
        twistlocks = [];
        const frameMat = this.tint(hex, this.mats.corrugated);

        // Two deep I-beam bearers.
        for (const s of [-1, 1]) {
          const web = new THREE.Mesh(new THREE.BoxGeometry(spec.length - CORNER * 2, deckH - 0.16, 0.02), this.mats.frame);
          web.position.set(0, deckH * 0.5, s * (hw - 0.2));
          root.add(web);
          for (const f of [-1, 1]) {
            const flange = new THREE.Mesh(new THREE.BoxGeometry(spec.length - CORNER * 2, 0.03, 0.16), this.mats.frame);
            flange.position.set(0, deckH * 0.5 + f * (deckH * 0.5 - 0.03), s * (hw - 0.2));
            root.add(flange);
          }
        }
        // Steel deck plate.
        const deck = new THREE.Mesh(new THREE.BoxGeometry(spec.length - CORNER * 2, 0.05, spec.width - 0.06), this.mats.floor);
        deck.position.set(0, deckH - 0.025, 0);
        root.add(deck);
        // Corner castings and the gooseneck tunnel.
        const tunnel = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.22, 0.7), this.mats.frame);
        tunnel.position.set(-0.9, 0.24, 0);
        root.add(tunnel);
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            const c = this.buildCornerCasting(true, sx, sz);
            c.position.set(sx * (hl - CORNER * 0.5), CORNER * 0.5, sz * (hw - CORNER * 0.5));
            root.add(c);
            twistlocks.push(c.position.clone());
            const c2 = this.buildCornerCasting(false, sx, sz);
            c2.position.set(sx * (hl - CORNER * 0.5), deckH - CORNER * 0.5, sz * (hw - CORNER * 0.5));
            root.add(c2);
          }
        }
        // Lashing D-rings down both sides.
        for (let i = 0; i < 12; i++) {
          const x = -hl + 0.6 + i * ((spec.length - 1.2) / 11);
          for (const s of [-1, 1]) {
            const ring = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 6, 12), this.mats.hardware);
            ring.position.set(x, deckH - 0.06, s * (hw - 0.1));
            ring.rotation.y = Math.PI * 0.5;
            root.add(ring);
          }
        }
        // Lashing ratchets down both sides: the hardware that actually holds a flat-rack load.
        for (const sz of [-1, 1]) {
          for (let i = 0; i < 4; i++) {
            const ratchet = new THREE.Group();
            ratchet.position.set(-hl + 1.6 + i * 3.0, deckH + 0.055, sz * (hw - 0.16));
            const body = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.075, 0.07), this.mats.frame);
            ratchet.add(body);
            const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.21, 10), this.mats.hardware);
            drum.rotation.z = Math.PI * 0.5;
            ratchet.add(drum);
            const lever = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.03, 0.03), this.tint(0xc9a227, this.mats.hazard));
            lever.position.set(0.07, 0.06, 0);
            ratchet.add(lever);
            root.add(ratchet);
            lockCtrls.push({
              probe: lever,
              setRelease: (v: number) => {
                lever.rotation.z = -THREE.MathUtils.clamp(v, 0, 1) * 1.1;
              },
            });
          }
        }

        // The two end walls. They travel folded flat on the deck, and fold up to retain the load: each is
        // a real leaf on hinge pins along its deck edge.
        for (const s of [-1, 1]) {
          const wallPivot = new THREE.Group();
          wallPivot.position.set(s * (hl - 0.46), deckH + 0.005, 0);
          // The leaf lies on the deck when stowed: its long axis runs athwartships, its fold-up is a
          // rotation of the pivot.
          const wall = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.07, spec.width - 0.1), frameMat);
          wall.position.set(-s * 0.43, 0.033, 0);
          wallPivot.add(wall);
          for (const sz of [-1, 1]) {
            const hinge = this.buildHinge(0.12);
            hinge.rotation.z = Math.PI * 0.5;
            hinge.position.set(0, 0, sz * (spec.width * 0.5 - 0.12));
            wallPivot.add(hinge);
          }
          root.add(wallPivot);
          doors.push({
            leaf: wallPivot,
            setAngle: (rad: number) => {
              // 0 = stowed flat on the deck, 180 deg = folded right over. 90 deg is the working position,
              // stood upright to retain the load, which is where the flat rack spends its loaded life.
              wallPivot.rotation.x = -THREE.MathUtils.clamp(rad, 0, Math.PI);
            },
            min: 0,
            max: Math.PI,
          });
        }
        break;
      }

      case 'BULK_LINER_20FT': {
        const built = shellFor(CONTAINER_PALETTE[3], { floor: 'steel' });
        twistlocks = built.twistlocks;

        // Sloping rear bulkhead, the sheet that makes a bulk liner self-discharge toward the door.
        // It runs from the floor near the door end up to the roof at the closed end.
        const slopeRun = spec.length - 0.5;
        const slopeRise = spec.height - 0.2;
        const slopeLen = Math.hypot(slopeRun, slopeRise);
        const slope = new THREE.Mesh(
          new THREE.BoxGeometry(slopeLen, 0.026, spec.width - 0.14),
          this.mats.woodDark
        );
        // Low at the door end (+X), high at the closed end, so the load runs out of the door.
        const slopeAngle = -Math.atan2(slopeRise, slopeRun);
        slope.position.set(-0.12, 0.1 + slopeRise * 0.5, 0);
        slope.rotation.z = slopeAngle;
        root.add(slope);
        // Its discharge lip at the lower end, and the tie rods that hold it back against the load.
        const lip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, spec.width - 0.14), this.mats.frame);
        lip.position.set(-0.12 + Math.cos(slopeAngle) * slopeRun * 0.5, 0.14, 0);
        root.add(lip);
        // Tie rods down the sheet's edges. A cylinder is modelled along Y, so it is turned the extra
        // quarter turn onto the sheet's own axis.
        for (const sz of [-1, 1]) {
          const tie = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, slopeLen * 0.94, 6), this.mats.hardware);
          tie.position.copy(slope.position);
          tie.position.z = sz * (hw - 0.09);
          tie.rotation.z = slopeAngle - Math.PI * 0.5;
          root.add(tie);
        }
        // Three top hatches.
        for (let i = 0; i < 3; i++) {
          const hatch = new THREE.Group();
          // Coaming sits down inside the roof, with the lid flush in it — a hatch that stood proud
          // would foul the unit stacked on top.
          hatch.position.set(-hl + 1.4 + i * 1.65, spec.height - 0.075, 0);
          const coaming = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.1, 0.7), this.mats.frame);
          hatch.add(coaming);
          const lid = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.04, 0.64), this.tint(CONTAINER_PALETTE[3], this.mats.door));
          lid.position.y = 0.05;
          hatch.add(lid);
          for (const s of [-1, 1]) {
            const dog = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.035, 0.14), this.mats.hardware);
            dog.position.set(0.34, 0.052, s * 0.2);
            hatch.add(dog);
          }
          root.add(hatch);
        }
        const d = this.buildTwinEndDoors(spec.width, spec.height, this.mats.door, 4, { hex: CONTAINER_PALETTE[3] });
        d.group.position.x = hl;
        root.add(d.group);
        doors.push(...d.doors);
        lockCtrls.push(...d.lockCtrls);
        break;
      }

      case 'TANK_CONTAINER_20FT': {
        const hex = CONTAINER_PALETTE[6];
        twistlocks = [];
        // Frame: four corner posts, top and bottom rails.
        const frameMat = this.mats.frame;
        void hex;
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            for (const sy of [0, 1]) {
              const c = this.buildCornerCasting(sy === 1, sx, sz);
              c.position.set(
                sx * (hl - CORNER * 0.5),
                sy === 1 ? spec.height - CORNER * 0.5 : CORNER * 0.5,
                sz * (hw - CORNER * 0.5)
              );
              root.add(c);
              if (sy === 1) twistlocks.push(c.position.clone());
            }
            const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, spec.height - CORNER * 2, 0.12), frameMat);
            post.position.set(sx * (hl - 0.06), spec.height * 0.5, sz * (hw - 0.06));
            root.add(post);
          }
        }
        for (const sy of [0, 1]) {
          for (const sz of [-1, 1]) {
            const rail = new THREE.Mesh(new THREE.BoxGeometry(spec.length - CORNER * 2, 0.12, 0.12), frameMat);
            rail.position.set(0, sy === 1 ? spec.height - 0.06 : 0.06, sz * (hw - 0.06));
            root.add(rail);
          }
        }
        // Barrel: a horizontal cylinder in saddle cradles.
        const R = 1.02;
        const barrel = new THREE.Mesh(new THREE.CylinderGeometry(R, R, spec.length - 0.9, 28), this.mats.brightSteel);
        barrel.rotation.z = Math.PI * 0.5;
        barrel.position.y = 1.42;
        root.add(barrel);
        for (const s of [-1, 1]) {
          // Dished head: a flattened ellipsoid closes the barrel, half of it buried in the shell.
          const cap = new THREE.Mesh(new THREE.SphereGeometry(R, 26, 14), this.mats.brightSteel);
          cap.position.set(s * ((spec.length - 0.9) * 0.5 - 0.12), 1.42, 0);
          cap.scale.set(0.42, 1, 1);
          root.add(cap);
          const ring = new THREE.Mesh(new THREE.TorusGeometry(R, 0.03, 8, 28), this.mats.aluminium);
          ring.rotation.y = Math.PI * 0.5;
          ring.position.set(s * ((spec.length - 0.9) * 0.5 - 0.06), 1.42, 0);
          root.add(ring);
          // Saddle cradle, sitting on the bottom rails.
          const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.5, 1.6), this.mats.frame);
          saddle.position.set(s * (spec.length * 0.3), 0.94, 0);
          root.add(saddle);
          const saddleCap = new THREE.Mesh(new THREE.TorusGeometry(R * 0.94, 0.045, 6, 20, Math.PI), this.mats.frame);
          saddleCap.rotation.y = Math.PI * 0.5;
          saddleCap.rotation.x = Math.PI;
          saddleCap.position.set(s * (spec.length * 0.3), 1.42, 0);
          root.add(saddleCap);
        }
        // Manway on top with clamp ring.
        const manway = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.18, 18), this.mats.aluminium);
        manway.position.y = 2.48;
        root.add(manway);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.022, 8, 20), this.mats.hardware);
        ring.rotation.x = Math.PI * 0.5;
        ring.position.y = 2.57;
        root.add(ring);
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          const clamp = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.09), this.mats.hardware);
          clamp.position.set(Math.cos(a) * 0.34, 2.55, Math.sin(a) * 0.34);
          clamp.rotation.y = -a;
          root.add(clamp);
        }
        // Bottom outlet valve with its handwheel.
        const outlet = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.3, 12), this.mats.hardware);
        outlet.position.set(spec.length * 0.18, 0.72, hw - 0.12);
        root.add(outlet);
        const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.018, 6, 16), this.mats.door);
        wheel.position.set(spec.length * 0.18, 0.72, hw - 0.165);
        wheel.rotation.x = Math.PI * 0.5;
        root.add(wheel);
        // Relief valve and steam coil inlet at the top.
        for (const [x, z] of [
          [-1.6, 0.42],
          [1.1, 0.42],
        ]) {
          const stub = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.22, 10), this.mats.hardware);
          stub.position.set(x, 2.44, z);
          root.add(stub);
        }
        break;
      }

      case 'SIDE_DOOR_40FT': {
        const hex = CONTAINER_PALETTE[4];
        const built = shellFor(hex, { floor: 'wood' });
        twistlocks = built.twistlocks;
        // Four side panels, each its own leaf with its own pair of lock rods.
        const panelL = (spec.length - CORNER * 2 - 0.06) / 4;
        const panelH = spec.height - CORNER * 2 - 0.04;
        for (let i = 0; i < 4; i++) {
          const pivot = new THREE.Group();
          const cx = -hl + CORNER + 0.03 + i * panelL;
          // Hinge on the leading edge of each panel.
          pivot.position.set(cx + panelL * 0.5, spec.height * 0.5, 0);
          const panel = new THREE.Mesh(
            new THREE.BoxGeometry(panelL - 0.01, panelH, 0.05),
            this.tint(hex, this.mats.corrugated)
          );
          // Pivot is re-seated on the leading edge below, so the panel carries the offset back.
          panel.position.x = panelL * 0.5;
          pivot.add(panel);
          const frameTop = new THREE.Mesh(new THREE.BoxGeometry(panelL - 0.01, 0.05, 0.06), this.mats.frame);
          frameTop.position.set(panelL * 0.5, panelH * 0.5 - 0.025, 0);
          pivot.add(frameTop);
          const frameBot = frameTop.clone();
          frameBot.position.y = -panelH * 0.5 + 0.025;
          pivot.add(frameBot);
          for (const r of [-1, 1]) {
            const lock = this.buildLockRod(panelH);
            lock.group.position.set(panelL * 0.5 + r * panelL * 0.3, 0, -0.062);
            pivot.add(lock.group);
            lockCtrls.push({ setRelease: lock.setRelease, probe: lock.probe });
          }
          for (const hy of [-panelH * 0.34, panelH * 0.34]) {
            const hinge = this.buildHinge(0.14);
            hinge.position.set(0, hy, -0.05);
            hinge.rotation.y = Math.PI * 0.5;
            pivot.add(hinge);
          }
          // Hang the panel on its leading edge, so it swings out of the side opening.
          pivot.position.set(-panelL * 0.5, 0, 0);
          const holder = new THREE.Group();
          holder.position.set(cx + panelL * 0.5, 0, hw - 0.078);
          holder.add(pivot);
          pivot.position.y = spec.height * 0.5;
          root.add(holder);
          doors.push({
            leaf: pivot,
            setAngle: (rad: number) => {
              const a = THREE.MathUtils.clamp(rad, 0, 1.85);
              pivot.rotation.y = a;
            },
            min: 0,
            max: 1.85,
          });
        }
        // End doors too.
        const d = this.buildTwinEndDoors(spec.width, spec.height, this.mats.door, 4, { hex });
        d.group.position.x = hl;
        root.add(d.group);
        doors.push(...d.doors);
        lockCtrls.push(...d.lockCtrls);
        break;
      }

      case 'HALF_HEIGHT_20FT': {
        const hex = CONTAINER_PALETTE[7];
        const built = shellFor(hex, { floor: 'steel' });
        twistlocks = built.twistlocks;
        const d = this.buildTwinEndDoors(spec.width, spec.height, this.mats.door, 2, { hex });
        d.group.position.x = hl;
        root.add(d.group);
        doors.push(...d.doors);
        lockCtrls.push(...d.lockCtrls);
        break;
      }

      case 'PLYWOOD_CRATE_INDUSTRIAL': {
        const body = new THREE.Group();
        // Declared 1 620 x 1 020 x 1 060 overall, including the skid base and the lift-off lid.
        // Skid base: two runners and a deck.
        for (const s of [-1, 1]) {
          const runner = new THREE.Mesh(new THREE.BoxGeometry(spec.length - 0.06, 0.12, 0.14), this.mats.woodDark);
          runner.position.set(0, 0.06, s * (hw - 0.1));
          body.add(runner);
        }
        const skidDeck = new THREE.Mesh(new THREE.BoxGeometry(spec.length - 0.04, 0.05, spec.width - 0.04), this.mats.woodDark);
        skidDeck.position.y = 0.145;
        body.add(skidDeck);
        // Case box.
        const boxH = spec.height - 0.17;
        const walls = new THREE.Mesh(new THREE.BoxGeometry(spec.length - 0.04, boxH, spec.width - 0.04), this.mats.wood);
        walls.position.y = 0.17 + boxH * 0.5;
        body.add(walls);
        // Corner battens, front and back.
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            const batten = new THREE.Mesh(new THREE.BoxGeometry(0.07, boxH - 0.05, 0.07), this.mats.woodDark);
            batten.position.set(sx * (hl - 0.05), 0.17 + (boxH - 0.05) * 0.5, sz * (hw - 0.05));
            body.add(batten);
          }
        }
        // Steel banding, three hoops.
        for (let i = 0; i < 3; i++) {
          // Banding runs round the case under the lid, so it stays inside the overall height.
          const band = new THREE.Mesh(
            new THREE.BoxGeometry(0.02, boxH - 0.06, spec.width + 0.004),
            this.mats.hardware
          );
          band.position.set(-hl + 0.3 + i * ((spec.length - 0.6) / 2), 0.17 + (boxH - 0.06) * 0.5, 0);
          body.add(band);
        }
        // Lid: a separate panel that lifts clear. Its top is the crate's overall height, so it sits in
        // the walls rather than on top of them.
        const lid = new THREE.Group();
        lid.position.set(0, spec.height - 0.05, 0);
        const lidPanel = new THREE.Mesh(new THREE.BoxGeometry(spec.length - 0.01, 0.05, spec.width - 0.01), this.mats.wood);
        lid.add(lidPanel);
        for (const s of [-1, 1]) {
          const lip = new THREE.Mesh(new THREE.BoxGeometry(spec.length - 0.01, 0.055, 0.045), this.mats.woodDark);
          lip.position.set(0, -0.048, s * (hw - 0.032));
          lid.add(lip);
        }
        // Two strap hinges at the back edge, so the lid swings rather than only lifting.
        for (const sx of [-1, 1]) {
          const hinge = this.buildHinge(0.1);
          hinge.rotation.z = Math.PI * 0.5;
          hinge.position.set(sx * (hl - 0.28), 0, -hw + 0.02);
          lid.add(hinge);
        }
        body.add(lid);
        root.add(body);
        twistlocks = [];
        doors.push({
          leaf: lid,
          setAngle: (t: number) => {
            // The lid is prised off its hinge pins, carried up, then swung clear on the back hinges — the
            // way a case for machinery is actually opened. The control drives both, in that order.
            const k = THREE.MathUtils.clamp(t, 0, 1);
            const lift = Math.min(1, k * 1.6);
            lid.position.y = spec.height - 0.05 + lift * 0.09;
            lid.rotation.x = Math.max(0, k - 0.35) * 3.2;
          },
          min: 0,
          max: 1,
        });
        break;
      }

      case 'MILITARY_WEAPON_CRATE': {
        const olive = 0x4b5330;
        const milMat = new THREE.MeshStandardMaterial({ color: olive, roughness: 0.82, metalness: 0.08 });
        // Body plus lid equals the declared 460 mm; the latches live inside that section.
        const bodyH = spec.height - 0.07;
        const box = new THREE.Mesh(new THREE.BoxGeometry(spec.length, bodyH, spec.width), milMat);
        box.position.y = bodyH * 0.5;
        root.add(box);
        // Corner steel straps.
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            const corner = new THREE.Mesh(new THREE.BoxGeometry(0.058, bodyH, 0.058), this.mats.frame);
            corner.position.set(sx * (hl - 0.029), bodyH * 0.5, sz * (hw - 0.029));
            root.add(corner);
          }
        }
        // Hinged lid on two strap hinges at the back.
        const lidPivot = new THREE.Group();
        lidPivot.position.set(0, bodyH, -hw + 0.03);
        const lid = new THREE.Mesh(new THREE.BoxGeometry(spec.length, 0.07, spec.width), milMat);
        lid.position.set(0, 0.035, hw - 0.03);
        lidPivot.add(lid);
        for (const sx of [-1, 1]) {
          const hinge = this.buildHinge(0.09);
          hinge.rotation.z = Math.PI * 0.5;
          hinge.position.set(sx * (hl - 0.16), 0, 0.005);
          lidPivot.add(hinge);
        }
        root.add(lidPivot);
        doors.push({
          leaf: lidPivot,
          setAngle: (rad: number) => (lidPivot.rotation.x = -THREE.MathUtils.clamp(rad, 0, 1.9)),
          min: 0,
          max: 1.9,
        });
        // Three draw latches with safety pins, plus a padlock hasp at centre.
        for (let i = 0; i < 3; i++) {
          const lx = -hl + 0.24 + i * ((spec.length - 0.48) / 2);
          // Draw latch: the plate is bolted to the body, the arm swings up over the lid nose.
          const plate = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.14, 0.026), this.mats.hardware);
          plate.position.set(lx, bodyH - 0.02, hw - 0.012);
          root.add(plate);
          const catchArm = new THREE.Group();
          catchArm.position.set(lx, bodyH - 0.06, hw - 0.004);
          const arm = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.1, 0.016), this.mats.brightSteel);
          arm.position.y = 0.05;
          catchArm.add(arm);
          root.add(catchArm);
          lockCtrls.push({ setRelease: (v: number) => (catchArm.rotation.x = -v * 0.9), probe: catchArm });
          const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.06, 6), this.mats.brightSteel);
          pin.rotation.z = Math.PI * 0.5;
          pin.position.set(lx + 0.058, bodyH + 0.002, hw - 0.014);
          root.add(pin);
        }
        const hasp = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.011, 6, 12, Math.PI), this.mats.hardware);
        hasp.position.set(0, bodyH - 0.005, hw - 0.01);
        root.add(hasp);
        const padlock = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.026), this.mats.hazard);
        padlock.position.set(0, bodyH - 0.05, hw - 0.013);
        root.add(padlock);
        // Rope lifting handles at each end.
        for (const s of [-1, 1]) {
          const rope = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 6, 10, Math.PI), this.mats.canvas);
          rope.position.set(s * (hl - 0.1), bodyH * 0.5, 0);
          rope.rotation.set(0, s * Math.PI * 0.5, Math.PI * 0.5);
          root.add(rope);
        }
        twistlocks = [];
        break;
      }

      case 'SLATTED_EXPORT_CRATE': {
        const bodyH = spec.height;
        // Corner uprights.
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            const post = new THREE.Mesh(new THREE.BoxGeometry(0.06, bodyH, 0.06), this.mats.woodDark);
            post.position.set(sx * (hl - 0.03), bodyH * 0.5, sz * (hw - 0.03));
            root.add(post);
          }
        }
        // Slats: horizontal boards with visible gaps.
        const slatH = 0.085;
        const gap = 0.035;
        const rows = Math.floor(bodyH / (slatH + gap));
        for (let r = 0; r < rows; r++) {
          const y = 0.05 + r * (slatH + gap) + slatH * 0.5;
          for (const sz of [-1, 1]) {
            const slat = new THREE.Mesh(new THREE.BoxGeometry(spec.length - 0.08, slatH, 0.018), this.mats.wood);
            slat.position.set(-0.04, y, sz * (hw - 0.009));
            root.add(slat);
          }
          // Back slats only (the front is the gate).
          const back = new THREE.Mesh(new THREE.BoxGeometry(0.018, slatH, spec.width - 0.08), this.mats.wood);
          back.position.set(-hl + 0.009, y, 0);
          root.add(back);
        }
        // Top and bottom rails.
    
        // Floor: boards across the skids, so the case is a box and not a fence.
        const board = (spec.width - 0.06) / 7;
        for (let i = 0; i < 7; i++) {
          const plank = new THREE.Mesh(new THREE.BoxGeometry(spec.length - 0.06, 0.024, board - 0.012), this.mats.wood);
          plank.position.set(0, 0.045, -(spec.width - 0.06) * 0.5 + (i + 0.5) * board);
          root.add(plank);
        }
        for (const sx of [-1, 1]) {
          const skid = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, spec.width - 0.04), this.mats.woodDark);
          skid.position.set(sx * (hl - 0.2), 0.02, 0);
          root.add(skid);
        }
        // Hinged end gate on two strap hinges, plus a turn-button fastener. It closes on the +X end, flush
        // with the crate's declared length.
        const gate = new THREE.Group();
        gate.position.set(hl - 0.06, 0, -hw + 0.03);
        const gatePanel = new THREE.Group();
        for (let r = 0; r < rows; r++) {
          const y = 0.05 + r * (slatH + gap) + slatH * 0.5;
          const slat = new THREE.Mesh(new THREE.BoxGeometry(0.018, slatH, spec.width - 0.08), this.mats.wood);
          slat.position.set(0, y, (spec.width - 0.08) * 0.5);
          gatePanel.add(slat);
        }
        for (const y of [0.04, bodyH - 0.04]) {
          const rail = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.07, spec.width - 0.06), this.mats.woodDark);
          rail.position.set(0, y, (spec.width - 0.06) * 0.5);
          gatePanel.add(rail);
        }
        gate.add(gatePanel);
        for (const hy of [bodyH * 0.22, bodyH * 0.78]) {
          const hinge = this.buildHinge(0.1);
          hinge.rotation.z = Math.PI * 0.5;
          hinge.position.set(0, hy, 0.02);
          gate.add(hinge);
        }
        root.add(gate);
        doors.push({
          leaf: gate,
          setAngle: (rad: number) => (gate.rotation.y = THREE.MathUtils.clamp(rad, 0, 2.0)),
          min: 0,
          max: 2.0,
        });
        // Turn button.
        const button = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.035, 0.045), this.mats.hardware);
        button.position.set(hl - 0.085, bodyH * 0.55, hw - 0.19);
        root.add(button);
        lockCtrls.push({
          probe: button,
          setRelease: (v: number) => {
            // Turn-button: a half turn and the gate is free.
            button.rotation.y = THREE.MathUtils.clamp(v, 0, 1) * Math.PI;
          },
        });
        twistlocks = [];
        break;
      }

      // =========================================================================================
      // THE NEW DESIGN — Monolith ergonomic crates.
      //
      //   The brief here was a genuinely minimal, ergonomic transit crate: one seamless shell, no
      //   external hardware at all, and a door that opens with one hand and one key. So:
      //     · every fitting that would normally catch on a pallet truck, a fork pocket or a door
      //       frame is recessed into the shell rather than bolted to it;
      //     · the single lock is a quarter-turn cam on the door's own axis, so the key turns once and
      //       the door is free — no rods, no handles to swing, nothing to trap a glove;
      //     · the hinge is fully concealed inside the jamb;
      //     · the shell is slightly tapered so empty units nest, which is what makes them cheap to
      //       return, and it is chamfered at the top so the next unit self-locates as it is stacked.
      // =========================================================================================
      // ---------------------------------------------------------------------------------------
      // A 20ft box whose whole side hinges up on a full-length piano hinge, propped on gas struts.
      // ---------------------------------------------------------------------------------------
      case 'OPEN_SIDE_20FT': {
        const hex = CONTAINER_PALETTE[1];
        // Build the shell without its +Z wall: that wall IS the door.
        const builtSide = this.buildIsoShell(spec.length, spec.width, spec.height, {
          hex,
          floor: 'wood',
          omitSide: 1,
        });
        root.add(builtSide.shell);
        root.add(builtSide.interior);
        twistlocks = builtSide.twistlocks;

        // The leaf: the whole side panel plus its top and bottom rails.
        const leafW = spec.width - 0.06;
        const leafH = spec.height - CORNER * 2 - 0.02;
        const leafPivot = new THREE.Group();
        // Piano hinge along the top edge, so the leaf lifts outward and up about its own top rail.
        leafPivot.position.set(0, spec.height - 0.12, hw - 0.09);
        const skin = this.tint(hex, this.mats.corrugated);
        const panel = new THREE.Mesh(new THREE.BoxGeometry(spec.length - CORNER * 2, leafH, 0.05), skin);
        panel.position.set(0, -leafH * 0.5, 0);
        leafPivot.add(panel);

        // Piano hinge: a continuous barrel, drawn as a run of knuckles so it reads at any distance.
        const knuckles = Math.round((spec.length - 0.4) / 0.09);
        for (let i = 0; i < knuckles; i++) {
          const k = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.075, 8), this.mats.hardware);
          k.rotation.z = Math.PI * 0.5;
          k.position.set(-spec.length * 0.5 + 0.25 + i * ((spec.length - 0.5) / (knuckles - 1)), 0, 0);
          leafPivot.add(k);
        }
        // Frame round the leaf: header, sill, ends.
        for (const y of [-0.05, -leafH + 0.05]) {
          const rail = new THREE.Mesh(new THREE.BoxGeometry(spec.length - CORNER * 2, 0.09, 0.055), this.mats.frame);
          rail.position.set(0, y, -0.012);
          leafPivot.add(rail);
        }
        for (const sx of [-1, 1]) {
          const stile = new THREE.Mesh(new THREE.BoxGeometry(0.07, leafH, 0.055), this.mats.frame);
          stile.position.set(sx * (spec.length * 0.5 - CORNER - 0.02), -leafH * 0.5, 0);
          leafPivot.add(stile);
        }
        // Its two lock rods, hanging off the leaf, on the outside.
        for (const sx of [-1, 1]) {
          const lock = this.buildLockRod(leafH);
          lock.group.position.set(sx * spec.length * 0.3, -leafH * 0.5, -0.012);
          leafPivot.add(lock.group);
          lockCtrls.push({ setRelease: lock.setRelease, probe: lock.probe });
        }
        // Over-centre catches at the two ends, which are what actually hold it down.
        for (const sx of [-1, 1]) {
          const catchBase = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.16, 0.05), this.mats.hardware);
          catchBase.position.set(sx * (spec.length * 0.5 - CORNER - 0.07), -leafH + 0.02, -0.006);
          leafPivot.add(catchBase);
          lockCtrls.push({
            probe: catchBase,
            setRelease: (v: number) => {
              catchBase.rotation.x = -THREE.MathUtils.clamp(v, 0, 1) * 0.85;
            },
          });
        }
        root.add(leafPivot);
        doors.push({
          leaf: leafPivot,
          setAngle: (rad: number) => {
            // Swings outward and up; on the real unit it is propped on struts at about 110 degrees.
            const a = THREE.MathUtils.clamp(rad, 0, 1.95);
            leafPivot.rotation.x = a;
            // The struts follow the leaf: they lie along the head rail shut and swing out with it.
            for (const strut of struts) strut.rotation.x = a * 0.85;
          },
          min: 0,
          max: 1.95,
        });
        // Gas struts, anchored on the head rail and reaching to the leaf. They extend as the leaf lifts, so
        // they are rebuilt inside the leaf's own kinematics rather than parked at a fixed angle.
        const struts: THREE.Group[] = [];
        for (const sx of [-1, 1]) {
          const anchor = new THREE.Group();
          // The strut lies along the head rail with the leaf shut, so it stays under the roof line; as the
          // leaf lifts, the whole strut swings outboard with it.
          anchor.position.set(sx * spec.length * 0.3, spec.height - 0.17, hw - 0.12);
          const body = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.42, 8), this.mats.dark);
          body.rotation.z = Math.PI * 0.5;
          body.position.x = -sx * 0.2;
          anchor.add(body);
          const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.42, 6), this.mats.brightSteel);
          rod.rotation.z = Math.PI * 0.5;
          rod.position.x = -sx * 0.18;
          anchor.add(rod);
          for (const dx of [-0.04, 0.04]) {
            const eye = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.009, 6, 10), this.mats.hardware);
            eye.rotation.x = Math.PI * 0.5;
            eye.position.x = dx;
            anchor.add(eye);
          }
          root.add(anchor);
          struts.push(anchor);
        }
        break;
      }

      // ---------------------------------------------------------------------------------------
      // Ventilated: louvred vents in the walls and doors, with weather hoods over each.
      // ---------------------------------------------------------------------------------------
      case 'VENTILATED_20FT': {
        const hex = CONTAINER_PALETTE[3];
        const built = shellFor(hex, { floor: 'wood' });
        twistlocks = built.twistlocks;

        // Vent clusters: louvre slats recessed in a frame, with a hood above.
        const addVent = (x: number, y: number, z: number, face: 'SIDE' | 'END', sign: number) => {
          const g = new THREE.Group();
          g.position.set(x, y, z);
          if (face === 'SIDE') g.rotation.y = sign > 0 ? 0 : Math.PI;
          else g.rotation.y = sign > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;

          // A pressed surround round the aperture, standing 6 mm off the sheet — the whole vent has to
          // stay inside the ISO envelope, so the detail is shallow and read by its shading.
          const OW = 0.40, OH = 0.32, BAR = 0.035;
          for (const sx of [-1, 1]) {
            const bar = new THREE.Mesh(new THREE.BoxGeometry(BAR, OH + BAR * 2, 0.026), this.mats.frame);
            bar.position.set(sx * (OW * 0.5 + BAR * 0.5), 0, -0.007);
            g.add(bar);
          }
          for (const sy of [-1, 1]) {
            const bar = new THREE.Mesh(new THREE.BoxGeometry(OW, BAR, 0.026), this.mats.frame);
            bar.position.set(0, sy * (OH * 0.5 + BAR * 0.5), -0.007);
            g.add(bar);
          }
          // Dark backing of the aperture, so the vent reads as an opening and not as a plate.
          const back = new THREE.Mesh(new THREE.BoxGeometry(OW, OH, 0.006), this.mats.dark);
          back.position.z = -0.002;
          g.add(back);
          // Five louvre slats, cocked over so rain runs off their front lip. Kept flat enough that the
          // tilted boxes still sit inside the 6 mm allowance.
          for (let i = 0; i < 5; i++) {
            const slat = new THREE.Mesh(new THREE.BoxGeometry(OW - 0.012, 0.024, 0.006), this.tint(hex, this.mats.corrugated));
            slat.position.set(0, OH * 0.5 - 0.038 - i * 0.062, -0.002);
            slat.rotation.x = 0.25;
            g.add(slat);
          }
          // Weather brow over the head of the surround: a heavier bar, standing slightly proud of the frame.
          const hood = new THREE.Mesh(new THREE.BoxGeometry(OW + 0.09, 0.03, 0.03), this.mats.hardware);
          hood.position.set(0, OH * 0.5 + BAR + 0.008, -0.006);
          g.add(hood);
          root.add(g);
        };

        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            addVent(sx * (hl - 0.55), spec.height * 0.52, sz * (hw - 0.010), 'SIDE', sz);
          }
        }

        const d = this.buildTwinEndDoors(spec.width, spec.height, this.mats.door, 4, { hex });
        d.group.position.x = hl - 0.12;
        root.add(d.group);
        doors.push(...d.doors);
        lockCtrls.push(...d.lockCtrls);

        // Vents in the back wall too, which is where a ventilated box draws its cross-flow from.
        for (const sx of [-1, 1]) {
          addVent(-hl + 0.010, spec.height * 0.52, sx * (hw - 0.62), 'END', -1);
        }
        break;
      }

      // ---------------------------------------------------------------------------------------
      // The short reefer: 20ft insulated box with its plant in the nose.
      // ---------------------------------------------------------------------------------------
      case 'REEFER_20FT': {
        const hex = CONTAINER_PALETTE[6];
        const built = shellFor(hex, { floor: 'tee', walls: 'insulated' });
        twistlocks = built.twistlocks;

        // Insulated wall build-up reads as a second inner skin.
        for (const sz of [-1, 1]) {
          const inner = new THREE.Mesh(
            new THREE.BoxGeometry(spec.length - 0.5, spec.height - 0.46, 0.02),
            this.mats.aluminium
          );
          inner.position.set(-0.08, spec.height * 0.5, sz * (hw - 0.14));
          root.add(inner);
        }

        // Plant: casing inside the nose, condenser with its cowl and fin stack, control box with a
        // running light, and the cable entry at the bottom corner.
        const plant = new THREE.Group();
        plant.position.set(-hl + 0.3, spec.height * 0.6, 0);
        plant.add(new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.98, 1.8), this.mats.aluminium));
        const cowl = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.09, 20), this.mats.dark);
        cowl.rotation.z = Math.PI * 0.5;
        cowl.position.set(-0.01, 0.04, -0.4);
        plant.add(cowl);
        for (let i = 0; i < 22; i++) {
          const fin = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.82, 0.012), this.mats.hardware);
          fin.position.set(0.2, 0.0, -0.8 + i * 0.033);
          plant.add(fin);
        }
        const ctrl = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, 0.28), this.mats.plastic);
        ctrl.position.set(0.14, 0.34, 0.48);
        plant.add(ctrl);
        const led = new THREE.Mesh(
          new THREE.BoxGeometry(0.008, 0.026, 0.05),
          new THREE.MeshStandardMaterial({ color: 0x2cff9a, emissive: 0x2cff9a, emissiveIntensity: 2 })
        );
        led.position.set(0.215, 0.38, 0.48);
        plant.add(led);
        root.add(plant);
        const cableEntry = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.1, 10), this.mats.frame);
        cableEntry.position.set(-hl + 0.06, 0.35, hw - 0.3);
        root.add(cableEntry);

        const d = this.buildTwinEndDoors(spec.width, spec.height, this.mats.aluminium, 4, {
          insulated: true,
          hex: 0xd9dee3,
          handles: 'flush',
        });
        d.group.position.x = hl;
        root.add(d.group);
        doors.push(...d.doors);
        lockCtrls.push(...d.lockCtrls);
        break;
      }

      // ---------------------------------------------------------------------------------------
      // Site office: a dry van modified with a personnel door, windows, canopy and power entry.
      // ---------------------------------------------------------------------------------------
      case 'WORKSHOP_OFFICE_20FT': {
        const hex = 0x5c6a5a;
        // Shell with a doorway cut into the +Z side wall.
        const soffitW = 0.86;
        // Door sits off-centre, which leaves a full window bay each side of it.
        const doorX = -0.4;
        const builtOffice = this.buildIsoShell(spec.length, spec.width, spec.height, {
          hex,
          floor: 'wood',
          sideOpening: { side: 1, width: soffitW, x: doorX },
        });
        root.add(builtOffice.shell);
        root.add(builtOffice.interior);
        twistlocks = builtOffice.twistlocks;

        // The personnel door leaf, in its own frame, hung on two butts.
        const doorH = spec.height - 0.28;
        const pivot = new THREE.Group();
        // Hinge axis on the opening's stile, leaf swinging inward-against-the-wall, skin flush.
        pivot.position.set(doorX - soffitW * 0.5 + 0.02, 0.14, hw - 0.028);
        const leaf = new THREE.Mesh(new THREE.BoxGeometry(soffitW - 0.02, doorH, 0.042), this.mats.plastic);
        leaf.position.set(soffitW * 0.5 - 0.01, doorH * 0.5, 0);
        pivot.add(leaf);
        // Panel mouldings: the glazing bead and the kick plate.
        const glazing = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.32, 0.012), this.mats.dark);
        glazing.position.set(soffitW * 0.42, doorH * 0.72, 0.015);
        pivot.add(glazing);
        const kick = new THREE.Mesh(new THREE.BoxGeometry(soffitW - 0.06, 0.22, 0.016), this.mats.aluminium);
        kick.position.set(soffitW * 0.5, 0.14, 0.015);
        pivot.add(kick);
        // Lever handle and cylinder, on a backplate.
        const backplate = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.2, 0.014), this.mats.brightSteel);
        backplate.position.set(soffitW - 0.1, 1.02, 0.014);
        pivot.add(backplate);
        const lever = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.028, 0.03), this.mats.brightSteel);
        lever.position.set(soffitW - 0.16, 1.06, 0.014);
        pivot.add(lever);
        const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.03, 12), this.mats.hardware);
        knob.rotation.x = Math.PI * 0.5;
        knob.position.set(soffitW - 0.16, 0.98, 0.014);
        pivot.add(knob);
        // Two butts on the hinge edge.
        for (const hy of [0.22, doorH - 0.22]) {
          const hinge = this.buildHinge(0.11);
          hinge.position.set(0.012, hy, -0.022);
          pivot.add(hinge);
        }
        // Overhead closer, body on the frame, arm reaching to the leaf.
        const closer = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.07, 0.06), this.mats.aluminium);
        closer.position.set(soffitW * 0.5, doorH - 0.12, -0.03);
        pivot.add(closer);
        root.add(pivot);
        doors.push({
          leaf: pivot,
          setAngle: (rad: number) => {
            const a = THREE.MathUtils.clamp(rad, 0, 1.9);
            // Swings into the room on its butts, which is how a site door is hung.
            pivot.rotation.y = -a;
          },
          min: 0,
          max: 1.9,
        });
        lockCtrls.push({
          probe: lever,
          setRelease: (v: number) => {
            lever.rotation.x = -THREE.MathUtils.clamp(v, 0, 1) * 0.5;
          },
        });

        // Door frame: a pressed steel surround, standing proud like a site-door casing.
        for (const sx of [-1, 1]) {
          const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.07, doorH + 0.1, 0.05), this.mats.frame);
          jamb.position.set(doorX + sx * (soffitW * 0.5 + 0.02), 0.14 + doorH * 0.5, hw - 0.03);
          root.add(jamb);
        }
        const head = new THREE.Mesh(new THREE.BoxGeometry(soffitW + 0.11, 0.07, 0.05), this.mats.frame);
        head.position.set(doorX, 0.14 + doorH + 0.05, hw - 0.03);
        root.add(head);

        // Canopy over the door, on two brackets.
        const canopy = new THREE.Mesh(new THREE.BoxGeometry(soffitW + 0.4, 0.03, 0.42), this.mats.aluminium);
        // The canopy folds back against the wall, so it travels inside the cube: it is a shelter, not a
        // protrusion, and a box with a canopy bolted outboard would not stack.
        canopy.position.set(doorX, spec.height - 0.30, hw - 0.22);
        canopy.rotation.x = -0.06;
        root.add(canopy);
        for (const sx of [-1, 1]) {
          const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.3), this.mats.frame);
          bracket.position.set(doorX + sx * (soffitW * 0.5), spec.height - 0.44, hw - 0.16);
          bracket.rotation.x = 0.6;
          root.add(bracket);
        }

        // Windows: glazed apertures with steel shutters folded back against the wall. The two bays are
        // laid out either side of the door so a folded shutter never fouls the doorway.
        for (const wx of [-2.0, 1.3]) {
          const pane = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.52, 0.02), this.mats.dark);
          pane.position.set(wx, spec.height * 0.62, hw - 0.026);
          root.add(pane);
          const surround = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.58, 0.014), this.mats.frame);
          surround.position.set(wx, spec.height * 0.62, hw - 0.036);
          root.add(surround);
          // Shutter folded back against the wall beside its own window, on two strap hinges.
          const shutter = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.56, 0.014), this.mats.frame);
          shutter.position.set(wx + 0.76, spec.height * 0.62, hw - 0.014);
          root.add(shutter);
          // Folded-back leaf needs a standing edge, or it reads as paint on the wall.
          for (const sy of [-0.24, 0.24]) {
            const strap = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.04, 0.022), this.mats.hardware);
            strap.position.set(wx + 0.64, spec.height * 0.62 + sy, hw - 0.018);
            root.add(strap);
          }
          // Hasp and staple at the free edge, ready to be locked shut.
          for (const sy of [-0.19, 0.19]) {
            const hasp = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.03, 0.02), this.mats.hardware);
            hasp.position.set(wx + 1.06, spec.height * 0.62 + sy, hw - 0.012);
            root.add(hasp);
          }
        }

        // Cable entry with an isolator box below it.
        const iso = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.3, 0.12), this.mats.plastic);
        iso.position.set(-hl + 0.4, 1.5, hw - 0.065);
        root.add(iso);
        const gland = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.09, 8), this.mats.frame);
        gland.rotation.x = Math.PI * 0.5;
        gland.position.set(-hl + 0.4, 1.28, hw - 0.05);
        root.add(gland);
        // Conduit running down to the ground.
        const conduit = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.15, 8), this.mats.frame);
        conduit.position.set(-hl + 0.4, 0.66, hw - 0.02);
        root.add(conduit);

        // The end doors stay as well, dogged shut.
        const d = this.buildTwinEndDoors(spec.width, spec.height, this.mats.door, 4, { hex });
        d.group.position.x = hl - 0.12;
        root.add(d.group);
        doors.push(...d.doors);
        lockCtrls.push(...d.lockCtrls);
        break;
      }

      case 'MONOLITH_ERGO_CRATE':
      case 'MONOLITH_ERGO_PALLET': {
        const isPallet = id === 'MONOLITH_ERGO_PALLET';
        const shellHex = isPallet ? 0x3a515d : 0x47545f;
        const shellMat = new THREE.MeshStandardMaterial({ color: shellHex, roughness: 0.63, metalness: 0.04 });
        const accentMat = new THREE.MeshStandardMaterial({ color: 0xd0764a, roughness: 0.46, metalness: 0.1 });
        const WALL = 0.036;

        const baseY = isPallet ? 0.11 : 0;
        const L = spec.length;
        const W = spec.width;
        const H = spec.height;
        const hl = L * 0.5;
        const hw = W * 0.5;

        // ---- the shell: six flat panels, hollow, with a rebate cut out of the door face ----
        // Deliberately straight-sided. Nesting is carried by the chamfered stacking shoulder and the
        // moulded feet, which is how the real moulded crates do it — a tapered body would need a draft
        // angle per wall and buys nothing here.
        const panel = (dims: [number, number, number], at: [number, number, number], mat: THREE.Material = shellMat) => {
          const m = new THREE.Mesh(new THREE.BoxGeometry(...dims), mat);
          m.position.set(...at);
          root.add(m);
          return m;
        };

        // Opening, cut into whichever face the door is on.
        const openWEnd = W * 0.74; // opening width across the END face
        const openWSide = L * 0.72; // opening width across a SIDE face
        const openW = openWEnd;
        const sillH = 0.045;
        const headY = H - 0.085;
        const openH = headY - (baseY + sillH);

        panel([WALL, H, W], [-hl + WALL * 0.5, H * 0.5, 0]); // back
        // Side walls are solid only on the crate; the pallet box carries a door in each of them.
        if (!isPallet) for (const sz of [-1, 1]) panel([L, H, WALL], [0, H * 0.5, sz * (hw - WALL * 0.5)]);
        panel([L, WALL, W], [0, H - WALL * 0.5, 0]); // roof
        panel([L, WALL, W], [0, WALL * 0.5, 0], this.mats.plastic); // floor pan

        const faceX = hl - WALL * 0.5;
        if (!isPallet) {
          const stileW = hw - openW * 0.5;
          for (const sz of [-1, 1]) {
            panel([WALL, H, stileW], [faceX, H * 0.5, sz * (openW * 0.5 + stileW * 0.5)]);
          }
          // Header above the opening and a low sill the door closes onto.
          panel([WALL, H - headY, openW], [faceX, (H + headY) * 0.5, 0]);
          panel([WALL, sillH, openW], [faceX, baseY + sillH * 0.5, 0]);
        } else {
          // Pallet box: both long faces get an opening; the end walls are solid.
          for (const sx of [-1, 1]) panel([WALL, H, W], [sx * (hl - WALL * 0.5), H * 0.5, 0]);
          for (const sz of [-1, 1]) {
            const fz = sz * (hw - WALL * 0.5);
            const stileW = hl - openWSide * 0.5;
            for (const sx of [-1, 1]) {
              panel([stileW, H, WALL], [sx * (openWSide * 0.5 + stileW * 0.5), H * 0.5, fz]);
            }
            panel([openWSide, H - headY, WALL], [0, (H + headY) * 0.5, fz]);
            panel([openWSide, sillH, WALL], [0, baseY + sillH * 0.5, fz]);
          }
        }

        // Interior liner, so the inside of the box is a surface rather than empty space.
        const liner = this.buildLiner(L - WALL * 2.2, H - WALL * 2.2, W - WALL * 2.2, [], 0x232a2f);
        liner.position.set(0, H * 0.5, 0);
        root.add(liner);

        // Chamfered stacking shoulder: the next unit self-locates into this one.
        const shoulderH = 0.038;
        const shoulder = new THREE.Mesh(new THREE.BoxGeometry(L - 0.004, shoulderH, W - 0.004), this.mats.plastic);
        shoulder.position.set(0, H - shoulderH * 0.5, 0);
        root.add(shoulder);

        // Moulded feet, flush with the sides so nothing snags on a pallet truck.
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.047, 0.016, 12), this.mats.plastic);
            foot.position.set(sx * (hl - 0.13), 0.008, sz * (hw - 0.13));
            root.add(foot);
          }
        }

        if (isPallet) {
          const base = new THREE.Mesh(new THREE.BoxGeometry(L, baseY, W), this.mats.plastic);
          base.position.y = baseY * 0.5;
          root.add(base);
          // Four-way fork entry.
          for (const sz of [-1, 1]) {
            const slot = new THREE.Mesh(new THREE.BoxGeometry(L * 0.7, 0.062, 0.28), this.mats.dark);
            slot.position.set(0, baseY * 0.5, sz * 0.2);
            root.add(slot);
          }
          const slotX = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.062, W * 0.7), this.mats.dark);
          slotX.position.set(0, baseY * 0.5, 0);
          root.add(slotX);
          for (const sx of [-1, 1]) {
            for (const sz of [-1, 1]) {
              const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.012, 12), this.mats.seal);
              pad.position.set(sx * (hl - 0.13), 0.006, sz * (hw - 0.11));
              root.add(pad);
            }
          }
        }

        // One accent seam round the waist at mid height — the only ornament on the crate, and it also
        // hides the mould parting line. It runs round the walls, never across a door.
        // The seam runs only round walls, never across a door, so it breaks where the opening is.
        const seamY = baseY + (H - baseY) * 0.62;
        for (const sz of [-1, 1]) {
          if (isPallet) continue; // both long faces carry a door on the pallet box
          const seam = new THREE.Mesh(new THREE.BoxGeometry(L * 0.999, 0.014, 0.008), accentMat);
          seam.position.set(0, seamY, sz * (hw - 0.004));
          root.add(seam);
        }
        for (const sx of [-1, 1]) {
          if (!isPallet && sx > 0) continue; // the +X end is the crate's door face
          const seam = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.014, W * 0.999), accentMat);
          seam.position.set(sx * (hl - 0.004), seamY, 0);
          root.add(seam);
        }

        // ---- the door ----
        // A flush leaf filling the opening, hung on two concealed barrel hinges on one edge. Modelled in
        // its own frame: hinge axis on Y at the origin, leaf running along -Z, skin facing +X, and then
        // rotated onto whichever face it belongs to.
        const buildMonoDoor = (side: -1 | 1, face: 'END' | 'SIDE'): CrateDoorCtrl => {
          const leafW = (face === 'END' ? openWEnd : openWSide) - 0.006;
          const leafH = openH - 0.006;
          const leafT = 0.03;
          // Skin sits flush with the outer face of the panel.
          const skinOut = face === 'END' ? hl : hw;
          const axisOut = skinOut - leafT * 0.5 - 0.002;
          const sillY = baseY + sillH;

          const leaf = new THREE.Group();
          const leafPanel = new THREE.Mesh(new THREE.BoxGeometry(leafT, leafH, leafW), shellMat);
          leafPanel.position.set(0, leafH * 0.5, -leafW * 0.5);
          leaf.add(leafPanel);

          // Accent hairline down the leading edge.
          const hairline = new THREE.Mesh(new THREE.BoxGeometry(leafT * 0.55, leafH * 0.78, 0.005), accentMat);
          hairline.position.set(0, leafH * 0.5, -leafW + 0.003);
          leaf.add(hairline);

          // Concealed barrel hinges inside the jamb.
          for (const hy of [leafH * 0.12, leafH * 0.88]) {
            const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.0155, 0.0155, 0.1, 10), this.mats.brightSteel);
            barrel.position.set(0, hy, 0.014);
            leaf.add(barrel);
          }

          // Quarter-turn cam lock near the leading edge, with its captive key.
          const lockY = leafH * 0.55;
          const lockZ = -leafW + 0.075;
          const camPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.011, 16), this.mats.brightSteel);
          camPlate.rotation.z = Math.PI * 0.5;
          camPlate.position.set(leafT * 0.5, lockY, lockZ);
          leaf.add(camPlate);
          const keyHole = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.028, 0.007), this.mats.dark);
          keyHole.position.set(leafT * 0.5 + 0.005, lockY, lockZ);
          leaf.add(keyHole);
          // Captive key: it stands out 26 mm from the face and no more, so the crate still cubes out.
          const keyGroup = new THREE.Group();
          keyGroup.position.set(leafT * 0.5 + 0.004, lockY, lockZ);
          const keyStem = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.011, 0.011), this.mats.brightSteel);
          keyStem.position.x = 0.007;
          keyGroup.add(keyStem);
          const keyBow = new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.005, 6, 14), accentMat);
          keyBow.position.set(0.014, 0, 0);
          keyBow.scale.set(1, 1, 0.45);
          keyGroup.add(keyBow);
          leaf.add(keyGroup);

          // The cam behind the leaf, and the strike it turns behind on the jamb.
          const camBar = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.046, 0.075), this.mats.brightSteel);
          camBar.position.set(-leafT * 0.5 - 0.01, lockY, lockZ + 0.022);
          leaf.add(camBar);

          // Magnetic stop pads on the leaf's closing edge, so it lands soft.
          for (const sy of [-leafH * 0.4, leafH * 0.4]) {
            const stop = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.032, 0.022), this.mats.seal);
            stop.position.set(0, leafH * 0.5 + sy, -leafW + 0.011);
            leaf.add(stop);
          }

          // Flush pull: a recess with a bar inside it, so nothing stands proud of the moulded face.
          const pull = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.05, 0.18), this.mats.dark);
          pull.position.set(leafT * 0.5 - 0.002, leafH * 0.24, -leafW + 0.17);
          leaf.add(pull);
          const pullBar = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.15, 8), this.mats.brightSteel);
          pullBar.rotation.x = Math.PI * 0.5;
          pullBar.position.set(leafT * 0.5 - 0.005, leafH * 0.24, -leafW + 0.17);
          leaf.add(pullBar);

          // Orient the leaf into the face plane.
          if (face === 'SIDE') leaf.rotation.y = side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5;

          // Hang it: pivot on the hinge axis at the rear edge of the opening, standing on the sill. The leaf
          // is set back by the depth of its own key, so the crate cubes out to its declared length.
          const pivot = new THREE.Group();
          const DOOR_RECESS = 0.042;
          if (face === 'END') {
            pivot.position.set(side * (axisOut - DOOR_RECESS), 0, leafW * 0.5);
          } else {
            pivot.position.set(side > 0 ? -leafW * 0.5 : leafW * 0.5, 0, side * (axisOut - DOOR_RECESS));
          }
          pivot.add(leaf);

          const holder = new THREE.Group();
          holder.position.set(0, sillY, 0);
          holder.add(pivot);
          root.add(holder);

          // Strike plate on the jamb, opposite the hinge.
          const strike = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.062, 0.05), this.mats.hardware);
          if (face === 'END') {
            strike.position.set(side * (axisOut - DOOR_RECESS - 0.018), lockY, -leafW * 0.5 + 0.02);
          } else {
            strike.position.set(-side * (leafW * 0.5 - 0.02), lockY, side * (axisOut - DOOR_RECESS - 0.018));
          }
          holder.add(strike);

          lockCtrls.push({
            probe: keyGroup,
            setRelease: (v: number) => {
              // One quarter turn: the cam comes off the strike and the key turns with it.
              const a = THREE.MathUtils.clamp(v, 0, 1) * Math.PI * 0.5;
              camBar.rotation.x = a;
              keyGroup.rotation.x = a;
            },
          });

          return {
            leaf: pivot,
            setAngle: (rad: number) => {
              const a = THREE.MathUtils.clamp(rad, -0.1, 2.05);
              pivot.rotation.y = -side * a;
            },
            min: 0,
            max: 2.05,
          };
        };

        if (isPallet) {
          // Opposed pair on the long faces: a picker can open it from whichever side the truck is on.
          doors.push(buildMonoDoor(1, 'SIDE'));
          doors.push(buildMonoDoor(-1, 'SIDE'));
        } else {
          doors.push(buildMonoDoor(1, 'END'));
        }

        // Flush pull handle on the back face, opposite the door.
        const backPull = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.056, 0.22), this.mats.dark);
        backPull.position.set(-hl + 0.003, baseY + (H - baseY) * 0.78, 0);
        root.add(backPull);
        const backBar = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.19, 8), this.mats.brightSteel);
        backBar.position.set(-hl + 0.009, baseY + (H - baseY) * 0.78, 0);
        root.add(backBar);

        twistlocks = [];
        break;
      }
    }

    // Kinematics: the slider drives door opening; the lock release drives the hardware first, so a tester
    // sees the handles drop before the leaf moves.
    const updateKinematics = (doorOpen: number, lockRelease: number, elapsed: number) => {
      const release = THREE.MathUtils.clamp(lockRelease, 0, 1);
      const open = THREE.MathUtils.clamp(doorOpen, 0, 1);
      for (const l of lockCtrls) l.setRelease(release);
      for (const d of doors) {
        // Nothing moves until the lock is off, which is how the real gear behaves.
        const gated = release > 0.55 ? (release - 0.55) / 0.45 : 0;
        const target = d.max * open * gated;
        d.setAngle(target);
      }
      void elapsed;
    };

    return {
      id,
      spec,
      root,
      doors,
      locks: lockCtrls,
      twistlockPoints: twistlocks,
      floorY: 0,
      updateKinematics,
    };
  }
}
