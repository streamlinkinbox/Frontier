// ============================================================
// City layout — streets, blocks, lots → building specs.
// Deterministic from (seed, size). Mode selects finished /
// apocalypse damage bake.
// ============================================================
import { RNG } from '../core/rng.js';
import { GLASS_TINTS, PANEL_COLORS, FRAME_COLORS } from '../core/palette.js';

export const BLOCK_W = 96;
export const BLOCK_D = 80;
export const STREET = 26;
export const SIDEWALK = 5;

const STREET_A = ['Meridian', 'Vanguard', 'Kestrel', 'Aurora', 'Halcyon', 'Ironside', 'Lumen', 'Cinder', 'Nova', 'Parallax', 'Sable', 'Zephyr'];
const STREET_B = ['Row', 'Avenue', 'Way', 'Street', 'Boulevard', 'Lane'];
const LOBBY_TINTS = [0xdad6cd, 0xd8d2c4, 0xcfd4d2, 0xe0d8cc, 0xd2d6d8];

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

export function generateCity(seed, sizeKey, mode, damageIntensity) {
  const rng = new RNG(`${seed}|${sizeKey}`);
  const grid = { small: [3, 3], medium: [4, 4], large: [5, 5] }[sizeKey] || [4, 4];
  const cellW = BLOCK_W + STREET;
  const cellD = BLOCK_D + STREET;
  const totalW = grid[0] * cellW;
  const totalD = grid[1] * cellD;
  const ox = -totalW / 2;
  const oz = -totalD / 2;
  const apo = mode === 'apocalypse';

  const blastX = rng.range(-totalW * 0.1, totalW * 0.1);
  const blastZ = rng.range(-totalD * 0.1, totalD * 0.1);
  const maxR = Math.hypot(totalW, totalD) * 0.5;

  const city = {
    seed, sizeKey, mode, damageIntensity,
    grid, cellW, cellD, totalW, totalD, ox, oz,
    blocks: [], specs: [], grounds: [], trees: [], parkTrees: [],
    cars: [], lights: [], craters: [], rubbleLots: [], debris: [],
    blastX, blastZ, maxR,
  };

  let id = 0;
  for (let bx = 0; bx < grid[0]; bx++) {
    for (let bz = 0; bz < grid[1]; bz++) {
      const x0 = ox + bx * cellW + STREET / 2;
      const z0 = oz + bz * cellD + STREET / 2;
      const cx = x0 + BLOCK_W / 2;
      const cz = z0 + BLOCK_D / 2;
      const streetName = `${STREET_A[bx % STREET_A.length]} ${STREET_B[bz % STREET_B.length]}`;
      const block = { bx, bz, x0, z0, cx, cz, w: BLOCK_W, d: BLOCK_D, streetName };
      city.blocks.push(block);

      // choose subdivision pattern
      const pat = rng.wpick([['quad', 4], ['stripW', 2.2], ['stripD', 2.2], ['single', 1.6]]);
      const ix = x0 + SIDEWALK, iz = z0 + SIDEWALK;
      const iw = BLOCK_W - SIDEWALK * 2, idp = BLOCK_D - SIDEWALK * 2;
      let lots = [];
      const gap = 6;
      if (pat === 'quad') {
        const lw = (iw - gap) / 2, ld = (idp - gap) / 2;
        for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) {
          lots.push({ x: ix + a * (lw + gap), z: iz + b * (ld + gap), w: lw, d: ld });
        }
      } else if (pat === 'stripW') {
        const lw = (iw - gap) / 2;
        for (let a = 0; a < 2; a++) lots.push({ x: ix + a * (lw + gap), z: iz, w: lw, d: idp });
      } else if (pat === 'stripD') {
        const ld = (idp - gap) / 2;
        for (let b = 0; b < 2; b++) lots.push({ x: ix, z: iz + b * (ld + gap), w: iw, d: ld });
      } else {
        lots.push({ x: ix, z: iz, w: iw, d: idp });
      }

      // park / parking / plaza probability shifts per mode
      lots.forEach((lot, li) => {
        const lcX = lot.x + lot.w / 2;
        const lcZ = lot.z + lot.d / 2;
        const r = rng.next();
        const buildP = apo ? 0.72 : 0.66;
        const num = rng.int(4, 380);

        // rubble lot (blast flattened it)
        if (apo && r < buildP + 0.1 && rng.chance(damageIntensity * 0.16)) {
          city.rubbleLots.push({ x: lcX, z: lcZ, w: lot.w, d: lot.d, seedRng: new RNG(`${seed}|rl${id}`) });
          id++;
          return;
        }

        if (r < buildP) {
          city.specs.push(makeSpec({ rng, seed, id, lot, block, lcX, lcZ, num, streetName, apo, damageIntensity, blastX, blastZ, maxR, totalW, totalD }));
          id++;
        } else if (r < buildP + 0.16) {
          city.grounds.push({ type: 'park', x: lcX, z: lcZ, w: lot.w, d: lot.d });
          const nT = rng.int(3, 7);
          for (let t = 0; t < nT; t++) {
            city.parkTrees.push({
              x: lcX + rng.range(-lot.w * 0.36, lot.w * 0.36),
              z: lcZ + rng.range(-lot.d * 0.36, lot.d * 0.36),
              s: rng.range(0.8, 1.5),
            });
          }
        } else if (r < buildP + 0.3) {
          city.grounds.push({ type: 'parking', x: lcX, z: lcZ, w: lot.w, d: lot.d, rng: new RNG(`${seed}|pk${id}`) });
          id++;
        } else {
          city.grounds.push({ type: 'plaza', x: lcX, z: lcZ, w: lot.w, d: lot.d });
          city.parkTrees.push({ x: lcX + lot.w * 0.3, z: lcZ + lot.d * 0.3, s: 0.9 });
          city.parkTrees.push({ x: lcX - lot.w * 0.3, z: lcZ - lot.d * 0.3, s: 1.1 });
        }
      });

      // ---- street furniture along this block's sidewalk ----
      const swOff = SIDEWALK / 2 + 1.2;
      const edges = [
        { x: cx, z: z0 - swOff, rot: 0, len: BLOCK_W },
        { x: cx, z: z0 + BLOCK_D + swOff, rot: Math.PI, len: BLOCK_W },
        { x: x0 - swOff, z: cz, rot: Math.PI / 2, len: BLOCK_D },
        { x: x0 + BLOCK_W + swOff, z: cz, rot: -Math.PI / 2, len: BLOCK_D },
      ];
      for (const e of edges) {
        const n = Math.floor(e.len / 30);
        for (let k = 0; k <= n; k++) {
          const t = n === 0 ? 0.5 : k / n;
          const along = (t - 0.5) * e.len;
          const lx = e.rot === 0 || e.rot === Math.PI ? e.x + along : e.x;
          const lz = e.rot === 0 || e.rot === Math.PI ? e.z : e.z + along;
          city.lights.push({ x: lx, z: lz, rot: e.rot });
          // street trees between lights
          if (rng.chance(0.55)) {
            const tx = e.rot === 0 || e.rot === Math.PI ? e.x + along + 14 : e.x;
            const tz = e.rot === 0 || e.rot === Math.PI ? e.z : e.z + along + 14;
            if (Math.abs(tx - cx) < BLOCK_W / 2 + SIDEWALK && Math.abs(tz - cz) < BLOCK_D / 2 + SIDEWALK) {
              city.trees.push({ x: tx, z: tz, s: rng.range(0.7, 1.15) });
            }
          }
        }
      }

      // ---- parked cars along the curbs ----
      const carP = apo ? 0.5 : 0.8;
      for (const e of edges) {
        if (!rng.chance(carP)) continue;
        const nC = rng.int(1, 3);
        for (let k = 0; k < nC; k++) {
          const along = rng.range(-e.len * 0.4, e.len * 0.4);
          const off = STREET / 2 - 3.4;
          let px, pz, rot;
          if (e.rot === 0) { px = e.x + along; pz = e.z - off - SIDEWALK; rot = 0; }
          else if (e.rot === Math.PI) { px = e.x + along; pz = e.z + off + SIDEWALK; rot = 0; }
          else if (e.rot === Math.PI / 2) { px = e.x - off - SIDEWALK; pz = e.z + along; rot = Math.PI / 2; }
          else { px = e.x + off + SIDEWALK; pz = e.z + along; rot = Math.PI / 2; }
          city.cars.push({
            x: px, z: pz, rot,
            color: rng.int(0, 5),
            burnt: apo && rng.chance(0.62),
            flip: apo && rng.chance(0.12) ? rng.range(0.15, 0.5) : 0,
          });
        }
      }
    }
  }

  // ---- craters (apocalypse) ----
  if (apo) {
    const nC = 2 + Math.round(damageIntensity * 5);
    for (let i = 0; i < nC; i++) {
      const near = i === 0;
      const a = rng.range(0, Math.PI * 2);
      const rr = near ? rng.range(0, 0.1) : rng.range(0.15, 0.75);
      city.craters.push({
        x: blastX + Math.cos(a) * rr * maxR,
        z: blastZ + Math.sin(a) * rr * maxR,
        r: rng.range(7, near ? 22 : 15) * (0.6 + damageIntensity * 0.7),
      });
    }
    // street debris
    const nD = Math.round(60 + damageIntensity * 160);
    for (let i = 0; i < nD; i++) {
      city.debris.push({
        x: rng.range(-totalW / 2, totalW / 2),
        z: rng.range(-totalD / 2, totalD / 2),
        s: rng.range(0.25, 1.4),
        rot: rng.range(0, Math.PI * 2),
        charred: rng.chance(0.5),
      });
    }
  }

  return city;
}

function makeSpec(p) {
  const { rng, seed, id, lot, block, lcX, lcZ, num, streetName, apo, damageIntensity, blastX, blastZ, maxR, totalW, totalD } = p;

  // footprint inside the lot
  const w = clamp(lot.w * rng.range(0.66, 0.87), 10, 46);
  const d = clamp(lot.d * rng.range(0.66, 0.87), 9, 40);
  const cx = lcX + rng.range(-lot.w * 0.05, lot.w * 0.05);
  const cz = lcZ + rng.range(-lot.d * 0.05, lot.d * 0.05);

  // district height factor — towers at the centre
  const distC = Math.hypot(cx, cz);
  const f = 1 - clamp(distC / (maxR * 0.6), 0, 1);
  let floors = Math.round(3 + Math.pow(rng.next(), 1.6) * 26 * (0.4 + 0.9 * f) + f * f * 8 * rng.next());
  if (f > 0.6 && rng.chance(0.35)) floors += rng.int(6, 16);
  floors = clamp(floors, 2, 40);

  const type = floors <= 5 ? 'low' : floors <= 13 ? 'mid' : 'tower';
  const groundH = type === 'tower' ? rng.range(5.6, 6.6) : rng.range(4.6, 5.8);
  const floorH = rng.range(3.25, 3.6);
  const topH = rng.range(3.4, 4.3);

  // story heights & slab elevations
  const storyH = [];
  for (let i = 0; i < floors; i++) {
    storyH.push(i === 0 ? groundH : i === floors - 1 ? topH : floorH);
  }
  const ySlab = [0.3];
  for (let i = 0; i < floors; i++) ySlab.push(ySlab[i] + storyH[i]);

  // column grid
  const nx = clamp(Math.round(w / 7), 2, 5);
  const nz = clamp(Math.round(d / 7), 2, 5);
  const xs = [], zs = [];
  for (let j = 0; j < nx; j++) xs.push(-w / 2 + 1.1 + (nx === 1 ? 0 : (j / (nx - 1)) * (w - 2.2)));
  for (let j = 0; j < nz; j++) zs.push(-d / 2 + 1.1 + (nz === 1 ? 0 : (j / (nz - 1)) * (d - 2.2)));

  // entrance faces the nearest street (away from block centre)
  const dxB = lcX - block.cx;
  const dzB = lcZ - block.cz;
  const dir = Math.abs(dxB) / BLOCK_W > Math.abs(dzB) / BLOCK_D
    ? { x: Math.sign(dxB) || 1, z: 0 }
    : { x: 0, z: Math.sign(dzB) || 1 };

  // styles
  const facade = type === 'tower'
    ? rng.wpick([['curtain', 5], ['fins', 3], ['ribbon', 1]])
    : rng.wpick([['curtain', 3], ['fins', 2.5], ['ribbon', 3]]);
  const style = {
    facade,
    fins: facade === 'fins',
    mechTop: type === 'tower' && rng.chance(0.55),
    glassTint: rng.pick(GLASS_TINTS),
    panelColor: rng.pick(PANEL_COLORS),
    frameColor: rng.pick(FRAME_COLORS),
    lobbyTint: rng.pick(LOBBY_TINTS),
  };

  // construction wave delay: centre starts first
  const dn = clamp(distC / (maxR * 0.9), 0, 1);
  const delay = dn * 1.7 + rng.range(0, 0.8);

  // blast damage
  let damage = 0;
  let blastAngle = 0;
  if (apo) {
    const db = Math.hypot(cx - blastX, cz - blastZ);
    blastAngle = Math.atan2(blastX - cx, blastZ - cz);
    damage = clamp(damageIntensity * Math.exp(-db / (maxR * 0.45)) * (0.5 + rng.next() * 1.15), 0, 1);
    if (rng.chance(0.15)) damage = 0;
    if (damage > 0 && rng.chance(0.08)) damage = Math.min(1, damage + 0.3);
  }

  // crane on the side facing the block interior, jib reaching over the building
  const towardX = Math.sign(-dxB) || 1;
  const towardZ = Math.sign(-dzB) || 1;
  const hasCrane = floors >= 5 && rng.chance(0.6);
  const craneAxis = Math.abs(dxB) / BLOCK_W > Math.abs(dzB) / BLOCK_D ? 'x' : 'z';
  const craneDir = craneAxis === 'x' ? -towardX : -towardZ; // jib reaches over the building

  return {
    id: `b${id}`,
    name: `${num} ${streetName}`,
    type,
    floors,
    w, d, cx, cz,
    groundH, floorH, topH, storyH, ySlab,
    xs, zs,
    core: {
      x: rng.range(-w * 0.06, w * 0.06),
      z: rng.range(-d * 0.06, d * 0.06),
      w: clamp(w * 0.3, 5.5, 10),
      d: clamp(d * 0.3, 5, 9),
    },
    coreBulk: type === 'tower' ? 4.5 : 3.6,
    dir,
    style,
    delay,
    damage,
    blastAngle,
    hasCrane,
    craneExtra: rng.range(14, 26),
    craneX: craneAxis === 'x' ? towardX * (w / 2 + 4.5) : 0,
    craneZ: craneAxis === 'z' ? towardZ * (d / 2 + 4.5) : 0,
    craneAxis,
    craneDir,
    hasSolar: type !== 'tower' && rng.chance(0.32),
    rng: new RNG(`${seed}|b${id}`),
    blockName: streetName,
    lotIndex: id,
  };
}
