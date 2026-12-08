import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, mulberry32, noise2D } from '../math/noise';
import { abyssStandard } from './abyssShading';
import type { AbyssTerrain } from './abyssTerrain';

/**
 * Everything that grows.
 *
 * The reef in the concept art is all silhouette and colour: table plates stacked in shelves, staghorn
 * thickets, sea fans catching the light, tube sponges, soft anemones and kelp drifting towards the
 * surface. Each family is built once as a single geometry (with per-vertex colour so one material can
 * carry the whole shape) and then instanced across the valley floor.
 *
 * Sway is a vertex-shader term keyed off local Y, so it bends from the base rather than sliding.
 */

interface Species {
  geometry: THREE.BufferGeometry;
  material: THREE.MeshStandardMaterial;
  /** How many instances to scatter. */
  count: number;
  /** Instance scale range. */
  scale: [number, number];
  /** Preferred slope band (radians from vertical); plants avoid cliffs. */
  slope: [number, number];
  /** Where in the valley it wants to be: distance from the centre. */
  radius: [number, number];
  /** Chance of landing on an existing rock rather than open sand. */
  onRock?: number;
  castShadow?: boolean;
  /** Tints blended into the instance colour. */
  palette: number[];
  /** Collision radius per instance, relative to its scale. */
  collide?: number;
}

function pushColor(geo: THREE.BufferGeometry, fn: (x: number, y: number, z: number) => THREE.Color): THREE.BufferGeometry {
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const col = fn(pos.getX(i), pos.getY(i), pos.getZ(i));
    c.copy(col);
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

/** Strip everything but position/normal before merging, so mixed primitives always combine cleanly. */
function clean(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  for (const key of Object.keys(geo.attributes)) {
    if (key !== 'position' && key !== 'normal') geo.deleteAttribute(key);
  }
  if (!geo.getAttribute('normal')) geo.computeVertexNormals();
  // Mixed indexed and non-indexed primitives cannot be merged, so flatten everything.
  return geo.index ? geo.toNonIndexed() : geo;
}

/** A tapered tube from a to b, used for every branch in the reef. */
function limb(
  a: THREE.Vector3,
  b: THREE.Vector3,
  r0: number,
  r1: number,
  segments = 6
): THREE.BufferGeometry {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const geo = new THREE.CylinderGeometry(r1, r0, len, segments, 1, true);
  geo.translate(0, len * 0.5, 0);
  const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
  geo.applyQuaternion(quat);
  geo.translate(a.x, a.y, a.z);
  return geo;
}

/** Branching thicket: recursive, tapering, always curving away from straight up. */
function buildStaghorn(rng: () => number, tint: THREE.Color): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const grow = (base: THREE.Vector3, dir: THREE.Vector3, radius: number, length: number, depth: number) => {
    const tip = base.clone().addScaledVector(dir, length);
    // Never let a branch come to a point: real coral tips are blunt.
    parts.push(limb(base, tip, radius, radius * 0.72, depth > 2 ? 5 : 7));
    if (depth <= 0) return;
    const children = depth === 3 ? 2 + Math.floor(rng() * 2) : 2;
    for (let i = 0; i < children; i++) {
      const spread = 0.45 + rng() * 0.55;
      const roll = rng() * Math.PI * 2;
      const axis = new THREE.Vector3(Math.cos(roll), 0, Math.sin(roll));
      const newDir = dir
        .clone()
        .applyAxisAngle(axis, spread)
        .add(new THREE.Vector3(0, 0.16, 0))
        .normalize();
      grow(tip, newDir, radius * 0.7, length * (0.68 + rng() * 0.12), depth - 1);
    }
  };
  const trunks = 3 + Math.floor(rng() * 3);
  for (let i = 0; i < trunks; i++) {
    const a = (i / trunks) * Math.PI * 2 + rng() * 0.6;
    const base = new THREE.Vector3(Math.cos(a) * 0.1, 0, Math.sin(a) * 0.1);
    const dir = new THREE.Vector3(Math.cos(a) * 0.32, 1, Math.sin(a) * 0.32).normalize();
    grow(base, dir, 0.075 + rng() * 0.03, 0.34 + rng() * 0.1, 3);
  }
  const geo = mergeGeometries(parts.map(clean), false)!;
  geo.computeBoundingBox();
  const top = geo.boundingBox!.max.y;
  return pushColor(geo, (_x, y, _z) => tint.clone().multiplyScalar(0.55 + 0.55 * clamp(y / top, 0, 1)));
}

/** Table coral: a shelf of thin plates, each with a wavy rim and a raised centre. */
function buildTablePlate(rng: () => number, tint: THREE.Color): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const shelves = 1 + Math.floor(rng() * 3);
  for (let s = 0; s < shelves; s++) {
    const radius = 0.5 - s * 0.11 + rng() * 0.12;
    const height = 0.05 + s * (0.13 + rng() * 0.06);
    const rings = 5;
    const seg = 44;
    const positions: number[] = [];
    const indices: number[] = [];
    const wobble = 0.16 + rng() * 0.12;
    const phase = rng() * 10;
    for (let ri = 0; ri <= rings; ri++) {
      const t = ri / rings;
      for (let si = 0; si <= seg; si++) {
        const a = (si / seg) * Math.PI * 2;
        const wob = 1 + Math.sin(a * (3 + (s % 3)) + phase) * wobble * t;
        const r = radius * t * wob;
        const droop = -0.055 * t * t;
        const y = height + Math.cos(t * Math.PI * 0.5) * 0.045 + droop + noise2D(Math.cos(a) * 2 + s * 4, Math.sin(a) * 2) * 0.012 * t;
        positions.push(Math.cos(a) * r, y, Math.sin(a) * r);
      }
    }
    const stride = seg + 1;
    for (let ri = 0; ri < rings; ri++) {
      for (let si = 0; si < seg; si++) {
        const a = ri * stride + si;
        const b = a + 1;
        const c = a + stride;
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }
    const top = new THREE.BufferGeometry();
    top.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    top.setIndex(indices);
    top.computeVertexNormals();
    // A shelf is a plate: give it an underside so it is not a single-sided sheet.
    const bottom = top.clone();
    bottom.scale(1, 1, 1);
    const bottomPos = bottom.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < bottomPos.count; i++) {
      bottomPos.setY(i, bottomPos.getY(i) - 0.022);
    }
    const bottomIndex = bottom.getIndex()!;
    for (let i = 0; i < bottomIndex.count; i += 3) {
      const a = bottomIndex.getX(i);
      bottomIndex.setX(i, bottomIndex.getX(i + 1));
      bottomIndex.setX(i + 1, a);
    }
    bottom.computeVertexNormals();
    parts.push(top, bottom);
    // The stalk that carries the shelf.
    if (s === 0) {
      parts.push(limb(new THREE.Vector3(0, -0.3, 0), new THREE.Vector3(0, height + 0.01, 0), 0.16, 0.13, 12));
    }
  }
  const geo = mergeGeometries(parts.map(clean), false)!;
  geo.computeBoundingBox();
  const maxY = geo.boundingBox!.max.y;
  return pushColor(geo, (x, y, z) => {
    const rim = clamp(Math.hypot(x, z) / 0.62, 0, 1);
    return tint.clone().lerp(new THREE.Color(0xf2e6cf), (1 - rim) * 0.22).multiplyScalar(0.68 + 0.42 * clamp(y / maxY, 0, 1));
  });
}

/** Brain coral: a dome cut through with meandering grooves. */
function buildBrain(rng: () => number, tint: THREE.Color): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(0.5, 4);
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const arr = pos.array as Float32Array;
  const seed = rng() * 40;
  for (let i = 0; i < arr.length; i += 3) {
    const x = arr[i];
    const y = arr[i + 1];
    const z = arr[i + 2];
    const n = new THREE.Vector3(x, y, z).normalize();
    const groove = Math.sin(n.x * 15 + seed + Math.sin(n.z * 11 + seed) * 2.2) * 0.5 + 0.5;
    const bulge = 1 + groove * 0.055 + noise2D(n.x * 3 + seed, n.z * 3 - seed) * 0.05;
    arr[i] = x * bulge;
    arr[i + 1] = y * bulge * 0.66;
    arr[i + 2] = z * bulge;
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  const maxY = geo.boundingBox!.max.y;
  return pushColor(geo, (x, y, z) => {
    const n = new THREE.Vector3(x, y * 1.5, z).normalize();
    const groove = Math.sin(n.x * 15 + seed + Math.sin(n.z * 11 + seed) * 2.2) * 0.5 + 0.5;
    return tint
      .clone()
      .multiplyScalar(0.6 + 0.5 * groove)
      .multiplyScalar(0.75 + 0.35 * clamp(y / maxY, 0, 1));
  });
}

/** Sea fan: a flat, lace-like net that lives in a plane and catches the current. */
function buildFan(rng: () => number, tint: THREE.Color): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const grow = (base: THREE.Vector3, angle: number, length: number, radius: number, depth: number) => {
    const dir = new THREE.Vector3(Math.cos(angle) * 0.85, 1, Math.sin(angle) * 0.18).normalize();
    const tip = base.clone().addScaledVector(dir, length);
    parts.push(limb(base, tip, radius, radius * 0.62, 4));
    if (depth <= 0) return;
    const splits = rng() > 0.35 ? 2 : 1;
    for (let i = 0; i < splits; i++) {
      const spread = (i === 0 ? 1 : -1) * (0.24 + rng() * 0.26);
      grow(tip, angle + spread, length * (0.72 + rng() * 0.1), radius * 0.72, depth - 1);
    }
    // Lace: a few struts across the net so the fan reads as a mesh rather than a stick.
    if (depth === 1 && rng() > 0.45) {
      const other = tip.clone().add(new THREE.Vector3(0.05 + rng() * 0.05, -0.02, 0));
      parts.push(limb(tip, other, 0.012, 0.008, 3));
    }
  };
  const stems = 2 + Math.floor(rng() * 2);
  for (let i = 0; i < stems; i++) {
    grow(
      new THREE.Vector3((i - stems / 2) * 0.05, 0, 0),
      -Math.PI * 0.5 + (rng() - 0.5) * 0.4 + i * 0.16,
      0.38,
      0.03,
      4
    );
  }
  const geo = mergeGeometries(parts.map(clean), false)!;
  geo.computeBoundingBox();
  const maxY = geo.boundingBox!.max.y;
  return pushColor(geo, (_x, y) => tint.clone().multiplyScalar(0.45 + 0.75 * clamp(y / maxY, 0, 1)));
}

/** Tube sponges: a bundle of open-mouthed chimneys of different heights. */
function buildSponge(rng: () => number, tint: THREE.Color): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const tubes = 4 + Math.floor(rng() * 4);
  for (let i = 0; i < tubes; i++) {
    const a = (i / tubes) * Math.PI * 2 + rng() * 0.5;
    const r = 0.08 + rng() * 0.16;
    const h = 0.35 + rng() * 0.55;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const wedge = new THREE.CylinderGeometry(0.05 + rng() * 0.03, 0.035, h, 10, 1, true);
    wedge.translate(x, h * 0.5, z);
    parts.push(wedge);
    // A lip, so the mouth catches light.
    const lip = new THREE.TorusGeometry(0.055 + rng() * 0.02, 0.008, 4, 10);
    lip.rotateX(Math.PI * 0.5);
    lip.translate(x, h, z);
    parts.push(lip);
    const base = new THREE.SphereGeometry(0.07, 8, 6);
    base.scale(1, 0.6, 1);
    base.translate(x, 0.02, z);
    parts.push(base);
  }
  const geo = mergeGeometries(parts.map(clean), false)!;
  geo.computeBoundingBox();
  const maxY = geo.boundingBox!.max.y;
  return pushColor(geo, (_x, y) => tint.clone().multiplyScalar(0.5 + 0.6 * clamp(y / maxY, 0, 1)));
}

/** Soft anemone: a squat column and a crown of tentacles. */
function buildAnemone(rng: () => number, tint: THREE.Color): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const body = new THREE.CylinderGeometry(0.12, 0.15, 0.16, 14, 1, false);
  body.translate(0, 0.08, 0);
  parts.push(body);
  const tentacles = 26;
  for (let i = 0; i < tentacles; i++) {
    const a = (i / tentacles) * Math.PI * 2 + rng() * 0.2;
    const ring = i % 3;
    const rr = 0.04 + ring * 0.035;
    const len = 0.14 + rng() * 0.1;
    const base = new THREE.Vector3(Math.cos(a) * rr, 0.15, Math.sin(a) * rr);
    const dir = new THREE.Vector3(Math.cos(a) * (0.5 + ring * 0.2), 1, Math.sin(a) * (0.5 + ring * 0.2)).normalize();
    parts.push(limb(base, base.clone().addScaledVector(dir, len), 0.016, 0.006, 4));
  }
  const geo = mergeGeometries(parts.map(clean), false)!;
  geo.computeBoundingBox();
  const maxY = geo.boundingBox!.max.y;
  return pushColor(geo, (_x, y) => tint.clone().multiplyScalar(1.05 - 0.4 * clamp(y / maxY, 0, 1)).lerp(new THREE.Color(0xfff0f6), clamp(y / maxY, 0, 1) * 0.3));
}

/**
 * Kelp: one stipe, a handful of long straps, and the gas bladders that hold the canopy up.
 *
 * The straps are narrow on purpose — a kelp blade is maybe a hand's width across and metres long, so at
 * instance scale the silhouette is a few thin ribbons with a bulb at the base of each, not a leaf.
 */
function buildKelp(rng: () => number, tint: THREE.Color): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const height = 2.6 + rng() * 2.8;
  const segments = 14;
  const blades = 3 + Math.floor(rng() * 3);
  parts.push(limb(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, height, 0), 0.028, 0.011, 5));

  for (let b = 0; b < blades; b++) {
    const startY = height * (0.16 + (b / blades) * 0.72);
    const angle = rng() * Math.PI * 2;
    const width = 0.055 + rng() * 0.035;
    const len = 0.75 + rng() * 0.75;
    const lean = 0.55 + rng() * 0.5;
    const twist0 = rng() * 0.9;
    const positions: number[] = [];
    const indices: number[] = [];
    const cols = 2;
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const taper = Math.sin(Math.PI * Math.min(1, 0.08 + t * 0.95)) * width;
      const twist = twist0 + t * 1.1;
      const cx = Math.cos(angle) * (t * len * lean);
      const cz = Math.sin(angle) * (t * len * lean);
      const y = startY + t * len * 0.72 - t * t * len * 0.34;
      for (let c = 0; c <= cols; c++) {
        const sN = (c / cols) * 2 - 1;
        // The strap hangs in a plane that rolls as it climbs, which is what makes kelp look alive.
        const wx = Math.cos(angle + Math.PI * 0.5) * taper * sN;
        const wz = Math.sin(angle + Math.PI * 0.5) * taper * sN;
        const rise = -Math.abs(sN) * taper * 0.22;
        positions.push(
          cx + wx * Math.cos(twist) - Math.sin(twist) * rise,
          y + rise * Math.cos(twist),
          cz + wz * Math.cos(twist) + Math.sin(twist) * rise
        );
      }
    }
    const stride = cols + 1;
    for (let i = 0; i < segments; i++) {
      for (let c = 0; c < cols; c++) {
        const a = i * stride + c;
        const bb = a + 1;
        const cc = a + stride;
        const d = cc + 1;
        indices.push(a, cc, bb, bb, cc, d);
      }
    }
    const blade = new THREE.BufferGeometry();
    blade.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    blade.setIndex(indices);
    blade.computeVertexNormals();
    parts.push(blade);

    // Gas bladder at the root of every strap.
    const bladder = new THREE.SphereGeometry(0.035 + rng() * 0.012, 7, 5);
    bladder.translate(Math.cos(angle) * 0.045, startY + 0.02, Math.sin(angle) * 0.045);
    parts.push(bladder);
  }

  const geo = mergeGeometries(parts.map(clean), false)!;
  geo.computeBoundingBox();
  const maxY = geo.boundingBox!.max.y;
  return pushColor(geo, (_x, y) => tint.clone().multiplyScalar(0.42 + 0.78 * clamp(y / maxY, 0, 1)));
}

/** Ribbon weed: low, dense, bladed clumps. */
function buildWeed(rng: () => number, tint: THREE.Color): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const blades = 8 + Math.floor(rng() * 10);
  for (let i = 0; i < blades; i++) {
    const a = (i / blades) * Math.PI * 2 + rng() * 0.5;
    const h = 0.28 + rng() * 0.5;
    const lean = 0.25 + rng() * 0.5;
    const w = 0.03 + rng() * 0.02;
    const base = new THREE.Vector3(Math.cos(a) * 0.05, 0, Math.sin(a) * 0.05);
    const mid = new THREE.Vector3(Math.cos(a) * lean * 0.5, h * 0.55, Math.sin(a) * lean * 0.5);
    const tip = new THREE.Vector3(Math.cos(a) * lean, h, Math.sin(a) * lean);
    for (const [p, q, r0, r1] of [
      [base, mid, w, w * 0.8],
      [mid, tip, w * 0.8, w * 0.25],
    ] as Array<[THREE.Vector3, THREE.Vector3, number, number]>) {
      parts.push(limb(p, q, r0, r1, 3));
    }
  }
  const geo = mergeGeometries(parts.map(clean), false)!;
  geo.computeBoundingBox();
  const maxY = geo.boundingBox!.max.y;
  return pushColor(geo, (_x, y) => tint.clone().multiplyScalar(0.45 + 0.75 * clamp(y / maxY, 0, 1)));
}

/** A coral head with a few polyps standing off it, which reads at mid distance. */
function buildPolypHead(rng: () => number, tint: THREE.Color): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const base = new THREE.IcosahedronGeometry(0.22, 2);
  base.scale(1, 0.8, 1);
  parts.push(base);
  const n = 22;
  for (let i = 0; i < n; i++) {
    const a = rng() * Math.PI * 2;
    const p = Math.acos(1 - rng() * 1.1);
    const dir = new THREE.Vector3(Math.sin(p) * Math.cos(a), Math.cos(p), Math.sin(p) * Math.sin(a));
    const basep = dir.clone().multiplyScalar(0.2);
    parts.push(limb(basep, basep.clone().addScaledVector(dir, 0.05 + rng() * 0.05), 0.022, 0.016, 4));
  }
  const geo = mergeGeometries(parts.map(clean), false)!;
  return pushColor(geo, (_x, y) => tint.clone().multiplyScalar(0.8 + clamp(y, 0, 0.3) * 1.2));
}

const PALETTE = {
  rose: 0xff5f9e,
  magenta: 0xd94fce,
  tangerine: 0xff8a52,
  amber: 0xffc36b,
  cream: 0xf6e7c8,
  lilac: 0xb98ce8,
  teal: 0x3fc9b0,
  jade: 0x77d98a,
  coral: 0xff6f5e,
  ochre: 0xd9a24e,
  violet: 0x8a6fd6,
};

export class AbyssReef {
  public readonly group = new THREE.Group();
  public readonly colliders: THREE.Vector3[] = [];
  /** Instances actually built, after the density multiplier — what the HUD reports. */
  public count = 0;

  constructor(
    private readonly terrain: AbyssTerrain,
    seed = 918273,
    /** Multiplier on every species' instance count, so a slower machine still gets the same layout. */
    private readonly density = 1
  ) {
    this.group.name = 'abyss-reef';
    const rng = mulberry32(seed);

    const species: Species[] = [
      this.species(buildTablePlate(rng, new THREE.Color(PALETTE.ochre)), {
        count: 240,
        scale: [1.1, 3.6],
        slope: [0, 0.3],
        radius: [4, 240],
        palette: [PALETTE.ochre, PALETTE.tangerine, PALETTE.cream, PALETTE.amber],
        castShadow: true,
      }, rng, 'table'),
      this.species(buildStaghorn(rng, new THREE.Color(PALETTE.rose)), {
        count: 320,
        scale: [0.9, 2.6],
        slope: [0, 0.42],
        radius: [3, 230],
        palette: [PALETTE.rose, PALETTE.magenta, PALETTE.lilac, PALETTE.coral],
        castShadow: true,
      }, rng, 'staghorn'),
      this.species(buildBrain(rng, new THREE.Color(PALETTE.teal)), {
        count: 230,
        scale: [0.7, 2.4],
        slope: [0, 0.5],
        radius: [3, 250],
        palette: [PALETTE.teal, PALETTE.jade, PALETTE.ochre, PALETTE.violet],
        castShadow: true,
      }, rng, 'brain'),
      this.species(buildFan(rng, new THREE.Color(PALETTE.violet)), {
        count: 190,
        scale: [1.2, 3.2],
        slope: [0.1, 0.7],
        radius: [8, 250],
        palette: [PALETTE.violet, PALETTE.magenta, PALETTE.coral],
        onRock: 0.55,
        sway: { amount: 0.055, speed: 0.9 },
      }, rng, 'fan'),
      this.species(buildSponge(rng, new THREE.Color(PALETTE.amber)), {
        count: 170,
        scale: [0.9, 2.4],
        slope: [0, 0.55],
        radius: [5, 240],
        palette: [PALETTE.amber, PALETTE.tangerine, PALETTE.cream],
        castShadow: true,
      }, rng, 'sponge'),
      this.species(buildAnemone(rng, new THREE.Color(PALETTE.magenta)), {
        count: 330,
        scale: [0.7, 2.0],
        slope: [0, 0.6],
        radius: [2, 190],
        palette: [PALETTE.magenta, PALETTE.rose, PALETTE.lilac, PALETTE.jade],
        sway: { amount: 0.09, speed: 1.3 },
        ruffled: true,
      }, rng, 'anemone'),
      this.species(buildPolypHead(rng, new THREE.Color(PALETTE.coral)), {
        count: 420,
        scale: [0.8, 2.2],
        slope: [0, 0.75],
        radius: [2, 220],
        palette: [PALETTE.coral, PALETTE.amber, PALETTE.cream, PALETTE.teal],
      }, rng, 'polyp'),
      this.species(buildWeed(rng, new THREE.Color(PALETTE.jade)), {
        count: 700,
        scale: [0.8, 2.4],
        slope: [0, 0.35],
        radius: [2, 260],
        palette: [PALETTE.jade, PALETTE.teal, PALETTE.ochre],
        sway: { amount: 0.14, speed: 1.15 },
      }, rng, 'weed'),
      this.species(buildKelp(rng, new THREE.Color(0x6f9c46)), {
        count: 420,
        scale: [0.8, 1.6],
        slope: [0, 0.3],
        radius: [6, 270],
        palette: [0x6f9c46, 0x8fae4a, 0x4f7f42],
        collide: 0.35,
        sway: { amount: 0.34, speed: 0.62 },
      }, rng, 'kelp'),
    ];

    this.count = this.group.children.reduce((n, c) => n + ((c as THREE.InstancedMesh).count ?? 0), 0);
    void species;
  }

  private species(
    geometry: THREE.BufferGeometry,
    opts: Omit<Species, 'geometry' | 'material'> & { sway?: { amount: number; speed: number }; ruffled?: boolean },
    rng: () => number,
    name: string
  ): Species & { sway?: { amount: number; speed: number } } {
    const sway = (opts as { sway?: { amount: number; speed: number } }).sway;
    const material = abyssStandard(
      {
        vertexColors: true,
        roughness: opts.ruffled ? 0.55 : 0.72,
        metalness: 0.02,
        side: THREE.DoubleSide,
        envMapIntensity: 0.4,
      },
      {
        caustic: 1.5,
        cacheKey: `coral-${name}`,
        sway: sway
          ? { amount: sway.amount, speed: sway.speed, start: 0, height: 1.0 }
          : { amount: 0.06, speed: 0.7, start: 0.05, height: 0.6 },
        emissiveCode: /* glsl */ `
  {
    // Translucency stand-in: a warm rim on grazing angles, stronger on the thin, fleshier growths.
    float rim = pow( 1.0 - clamp( dot( normal, normalize( vViewPosition ) ), 0.0, 1.0 ), 2.4 );
    totalEmissiveRadiance += diffuseColor.rgb * rim * 0.22;
  }
`,
        fragmentCode: /* glsl */ `
  {
    // Coral surfaces are mottled: a little low-frequency colour drift keeps the instanced copies apart.
    float mottle = abyssFbm( vAbyssWorld.xz * 1.4 + vAbyssWorld.y * 0.6 );
    diffuseColor.rgb *= mix( 0.86, 1.12, mottle );
  }
`,
      }
    );

    // Scatter onto the heightfield.
    const inst: THREE.Matrix4[] = [];
    const colours: THREE.Color[] = [];
    const support: number[] = [];
    let guard = 0;
    const target = Math.max(8, Math.round(opts.count * this.density));
    while (inst.length < target && guard++ < target * 60) {
      const angle = rng() * Math.PI * 2;
      // Weighted towards the middle: the reef is dense where the player walks and thins out with
      // distance, which is both what the concept art shows and what the fill rate can afford.
      const radius = opts.radius[0] + Math.pow(rng(), 1.9) * (opts.radius[1] - opts.radius[0]);
      let x = Math.cos(angle) * radius;
      let z = Math.sin(angle) * radius;
      let y = this.terrain.heightAt(x, z);
      if (opts.onRock && rng() < opts.onRock && this.terrain.rocks.length) {
        // Sit on the crown of a rock: sample the rock surface, not a random height above it, or the
        // growth ends up hovering in the water.
        const rock = this.terrain.rocks[Math.floor(rng() * this.terrain.rocks.length)];
        const a = rng() * Math.PI * 2;
        const rr = rock.radius * Math.sqrt(rng()) * 0.72;
        x = rock.position.x + Math.cos(a) * rr;
        z = rock.position.z + Math.sin(a) * rr;
        const crown = rock.position.y + Math.sqrt(Math.max(0, rock.radius * rock.radius - rr * rr)) * 0.62;
        y = Math.max(y, crown - rock.radius * 0.12);
      }
      const slope = this.terrain.slopeAt(x, z);
      if (slope < opts.slope[0] || slope > opts.slope[1]) continue;
      const s = opts.scale[0] + Math.pow(rng(), 1.6) * (opts.scale[1] - opts.scale[0]);
      const quat = new THREE.Quaternion().setFromEuler(
        new THREE.Euler((rng() - 0.5) * 0.12, rng() * Math.PI * 2, (rng() - 0.5) * 0.12)
      );
      // Bed the base slightly into the sand.
      inst.push(new THREE.Matrix4().compose(new THREE.Vector3(x, y - s * 0.04, z), quat, new THREE.Vector3(s, s, s)));
      // Height of whatever the plant is standing on: sand, or the crown of a rock.
      support.push(y);
      const tint = new THREE.Color(opts.palette[Math.floor(rng() * opts.palette.length)]);
      tint.offsetHSL((rng() - 0.5) * 0.02, (rng() - 0.5) * 0.1, (rng() - 0.5) * 0.06);
      colours.push(tint);
      if (opts.collide && s > 1.1) this.colliders.push(new THREE.Vector3(x, y + 1.5 * s, z));
    }

    const mesh = new THREE.InstancedMesh(geometry, material, inst.length);
    inst.forEach((m, i) => {
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, colours[i]);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.castShadow = opts.castShadow ?? true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.name = `reef-${name}`;
    mesh.userData.support = support;
    this.group.add(mesh);

    return { geometry, material, ...opts } as Species & { sway?: { amount: number; speed: number } };
  }
}
