// ============================================================
// City decor — roads, sidewalks, lane paint, crossings,
// streetlights, trees, cars, craters, rubble lots, debris.
// Static geometry (no construction timeline).
// ============================================================
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { B, C, D, tag } from '../core/geo.js';
import { CAR_COLORS } from '../core/palette.js';
import { RNG } from '../core/rng.js';
import { BLOCK_W, STREET, SIDEWALK } from './layout.js';

export const DECOR_MATS = {
  asphalt: { color: 0x35373c, roughness: 0.96 },
  sidewalk: { color: 0xa5a39e, roughness: 0.9 },
  pad: { color: 0x8f8d87, roughness: 0.92 },
  park: { color: 0x5d7a4c, roughness: 0.95 },
  parking: { color: 0x3b3d41, roughness: 0.94 },
  plaza: { color: 0xb5b1a8, roughness: 0.88 },
  paint: { color: 0xe6e3d9, roughness: 0.8 },
  pole: { color: 0x4a4d52, roughness: 0.5, metalness: 0.7 },
  trunk: { color: 0x6b5644, roughness: 0.95 },
  leaf: { color: 0x4f7a46, roughness: 0.9 },
  dead: { color: 0x585049, roughness: 1.0 },
  carWin: { color: 0x14171a, roughness: 0.3, metalness: 0.4 },
  carBurnt: { color: 0x1e1d1b, roughness: 0.95 },
  craterDark: { color: 0x141210, roughness: 1.0 },
  scorch: { color: 0x2a231d, roughness: 1.0 },
  rim: { color: 0x5c564e, roughness: 1.0 },
  rubble: { color: 0x726d65, roughness: 1.0 },
  charred: { color: 0x1b1a18, roughness: 0.97 },
  concrete: { color: 0xb7b4ae, roughness: 0.92 },
  rebar: { color: 0x767b82, roughness: 0.5, metalness: 0.9 },
  stall: { color: 0xd8d5cc, roughness: 0.85 },
};
CAR_COLORS.forEach((c, i) => {
  DECOR_MATS['car' + i] = { color: c, roughness: 0.4, metalness: 0.5 };
});

export function buildDecor(city) {
  const groups = new Map();
  const add = (key, g) => {
    if (!g) return;
    if (!g.attributes.aBirth) tag(g, 0, 0);
    let a = groups.get(key);
    if (!a) groups.set(key, (a = []));
    a.push(g);
  };

  const { grid, cellW, cellD, totalW, totalD, ox, oz, mode } = city;
  const apo = mode === 'apocalypse';
  const dr = new RNG(`${city.seed}|decor|${city.sizeKey}`);

  // ---------- road surface (covers whole city extent) ----------
  add('asphalt', D(Math.hypot(totalW, totalD) * 0.56, { y: 0.02 }));

  // road centre lines + crosswalks
  const roadsX = [];
  for (let i = 0; i <= grid[0]; i++) roadsX.push(ox + i * cellW);
  const roadsZ = [];
  for (let j = 0; j <= grid[1]; j++) roadsZ.push(oz + j * cellD);

  for (const rx of roadsX) {
    for (let z = oz - STREET / 2; z < oz + totalD + STREET / 2; z += 7) {
      if (roadsZ.some((iz) => Math.abs(z - iz) < 11)) continue;
      add('paint', B(0.34, 0.02, 3.2, { x: rx, y: 0.045, z: z + 1.6 }));
    }
    for (const iz of roadsZ) {
      for (let k = 0; k < 5; k++) {
        add('paint', B(STREET - 2, 0.02, 0.62, { x: rx, y: 0.045, z: iz + STREET / 2 + 2.4 + k * 1.35 }));
        add('paint', B(STREET - 2, 0.02, 0.62, { x: rx, y: 0.045, z: iz - STREET / 2 - 2.4 - k * 1.35 }));
      }
    }
  }
  for (const rz of roadsZ) {
    for (let x = ox - STREET / 2; x < ox + totalW + STREET / 2; x += 7) {
      if (roadsX.some((ix) => Math.abs(x - ix) < 11)) continue;
      add('paint', B(3.2, 0.02, 0.34, { x: x + 1.6, y: 0.045, z: rz }));
    }
    for (const ix of roadsX) {
      for (let k = 0; k < 5; k++) {
        add('paint', B(0.62, 0.02, STREET - 2, { x: ix + STREET / 2 + 2.4 + k * 1.35, y: 0.045, z: rz }));
        add('paint', B(0.62, 0.02, STREET - 2, { x: ix - STREET / 2 - 2.4 - k * 1.35, y: 0.045, z: rz }));
      }
    }
  }

  // ---------- blocks: sidewalk ring + inner pad ----------
  for (const b of city.blocks) {
    const { x0, z0, w, d } = b;
    add('sidewalk', B(w, 0.18, SIDEWALK, { x: x0 + w / 2, y: 0.09, z: z0 + SIDEWALK / 2 }));
    add('sidewalk', B(w, 0.18, SIDEWALK, { x: x0 + w / 2, y: 0.09, z: z0 + d - SIDEWALK / 2 }));
    add('sidewalk', B(SIDEWALK, 0.18, d - SIDEWALK * 2, { x: x0 + SIDEWALK / 2, y: 0.09, z: z0 + d / 2 }));
    add('sidewalk', B(SIDEWALK, 0.18, d - SIDEWALK * 2, { x: x0 + d * 0 + w - SIDEWALK / 2, y: 0.09, z: z0 + d / 2 }));
    add('pad', B(w - SIDEWALK * 2, 0.16, d - SIDEWALK * 2, { x: x0 + w / 2, y: 0.08, z: z0 + d / 2 }));
  }

  // ---------- special grounds: parks / parking / plazas ----------
  for (const g of city.grounds) {
    if (g.type === 'park') {
      add('park', B(g.w, 0.03, g.d, { x: g.x, y: 0.165, z: g.z }));
    } else if (g.type === 'parking') {
      add('parking', B(g.w, 0.02, g.d, { x: g.x, y: 0.17, z: g.z }));
      // stall lines
      const r = g.rng;
      const vertical = g.w >= g.d;
      const n = Math.floor((vertical ? g.w : g.d) / 2.7);
      for (let i = 0; i <= n; i++) {
        const t = -((vertical ? g.w : g.d) / 2) + i * 2.7;
        add('stall', vertical
          ? B(0.14, 0.02, g.d * 0.5, { x: g.x + t, y: 0.185, z: g.z + g.d * 0.22 })
          : B(g.w * 0.5, 0.02, 0.14, { x: g.x + g.w * 0.22, y: 0.185, z: g.z + t }));
      }
      void r;
    } else if (g.type === 'plaza') {
      add('plaza', B(g.w, 0.025, g.d, { x: g.x, y: 0.168, z: g.z }));
      // simple bench blocks
      add('concrete', B(2.6, 0.45, 0.6, { x: g.x - g.w * 0.25, y: 0.42, z: g.z - g.d * 0.25 }));
      add('concrete', B(0.6, 0.45, 2.6, { x: g.x + g.w * 0.25, y: 0.42, z: g.z + g.d * 0.25 }));
    }
  }

  // ---------- streetlights ----------
  for (const l of city.lights) {
    const parts = [
      C(0.09, 7.0, { y: 3.6 }),
      B(0.1, 0.1, 2.0, { y: 7.0, z: -1.0 }),
      B(0.55, 0.16, 0.95, { y: 6.9, z: -1.9 }),
    ];
    for (const p of parts) {
      p.rotateY(l.rot);
      p.translate(l.x, 0.18, l.z);
      add('pole', p);
    }
  }

  // ---------- trees ----------
  const dead = apo;
  const treeAt = (t, big) => {
    const s = (t.s || 1) * (big ? 1.4 : 1);
    const trunk = C(0.16 * s, 2.8 * s, { y: 1.4 * s });
    trunk.translate(t.x, 0.18, t.z);
    add('trunk', trunk);
    if (dead) {
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + 0.4;
        const br = C(0.055 * s, 1.9 * s, {
          x: Math.cos(a) * 0.55 * s, y: 3.4 * s, z: Math.sin(a) * 0.55 * s,
          rx: Math.sin(a) * 0.75, rz: -Math.cos(a) * 0.75,
        });
        br.translate(t.x, 0.18, t.z);
        add('dead', br);
      }
    } else {
      const blobs = [
        [0, 3.9, 0, 1.5],
        [-0.9, 3.4, 0.5, 1.05],
        [0.8, 3.5, -0.6, 1.1],
        [0.2, 4.7, 0.4, 0.9],
      ];
      for (const [bx, by, bz, br] of blobs) {
        const c = C(br * s, br * 1.5 * s, { x: bx * s, y: by * s, z: bz * s, sz: 0.85 });
        c.translate(t.x, 0.18, t.z);
        add('leaf', c);
      }
    }
  };
  for (const t of city.trees) treeAt(t, false);
  for (const t of city.parkTrees) treeAt(t, true);

  // ---------- cars ----------
  const carParts = (c) => {
    const parts = [
      B(4.4, 0.85, 1.9, { y: 0.62 }),
      B(2.5, 0.62, 1.72, { x: -0.25, y: 1.28 }),
      B(2.3, 0.4, 1.76, { x: -0.25, y: 1.34 }, 0), // window band placeholder
    ];
    parts.pop(); // window band built separately below
    for (const [wx, wz] of [[-1.45, -0.92], [1.45, -0.92], [-1.45, 0.92], [1.45, 0.92]]) {
      parts.push(C(0.3, 0.24, { x: wx, y: 0.34, z: wz, rx: Math.PI / 2 }));
    }
    return parts;
  };
  for (const c of city.cars) {
    const key = c.burnt ? 'carBurnt' : 'car' + c.color;
    const parts = carParts(c);
    // dark window band
    const win = B(2.3, 0.42, 1.76, { x: -0.25, y: 1.3 });
    parts.push(win);
    for (const g of parts) {
      g.rotateY(c.rot);
      if (c.flip) g.rotateZ(c.flip);
      g.rotateX(c.burnt && c.flip ? c.flip * 0.5 : 0);
      g.translate(c.x, c.burnt && c.flip ? 0.55 : 0.02, c.z);
      add(g === win ? 'carWin' : key, g);
    }
  }

  // ---------- craters ----------
  for (const cr of city.craters) {
    add('scorch', D(cr.r * 1.7, { x: cr.x, y: 0.05, z: cr.z }));
    add('craterDark', D(cr.r, { x: cr.x, y: 0.07, z: cr.z }));
    const rim = new THREE.TorusGeometry(cr.r, cr.r * 0.14, 6, 26);
    rim.rotateX(-Math.PI / 2);
    rim.scale(1, 1, 1);
    rim.translate(cr.x, 0.12, cr.z);
    add('rim', rim);
    // ejecta + rebar around the rim
    for (let i = 0; i < 14; i++) {
      const a = dr.next() * Math.PI * 2;
      const rr = cr.r * (1.1 + dr.next() * 0.9);
      add(dr.next() < 0.6 ? 'rubble' : 'charred',
        B(0.5 + dr.next() * 1.6, 0.5, 0.5 + dr.next() * 1.4, {
          x: cr.x + Math.cos(a) * rr, y: 0.3, z: cr.z + Math.sin(a) * rr,
          rx: dr.next() * 3, ry: dr.next() * 3, rz: dr.next() * 3,
        }));
    }
    for (let i = 0; i < 6; i++) {
      const a = dr.next() * Math.PI * 2;
      const rr = cr.r * (0.7 + dr.next() * 0.7);
      const db = C(0.03, 1.6, {
        x: cr.x + Math.cos(a) * rr, y: 0.8, z: cr.z + Math.sin(a) * rr,
        rx: dr.next() * 0.9 - 0.45, rz: dr.next() * 0.9 - 0.45,
      });
      add('rebar', db);
    }
  }

  // ---------- flattened lots (rubble fields) ----------
  for (const rl of city.rubbleLots) {
    const r = rl.seedRng;
    add('scorch', B(rl.w + 3, 0.03, rl.d + 3, { x: rl.x, y: 0.17, z: rl.z }));
    const n = 40 + r.int(0, 50);
    for (let i = 0; i < n; i++) {
      const px = rl.x + r.range(-rl.w / 2, rl.w / 2);
      const pz = rl.z + r.range(-rl.d / 2, rl.d / 2);
      const s = r.range(0.4, 2.4);
      const kind = r.next();
      add(kind < 0.5 ? 'rubble' : kind < 0.75 ? 'concrete' : 'charred',
        B(s, s * r.range(0.3, 0.9), s * r.range(0.5, 1.3), {
          x: px, y: r.range(0.2, 1.4), z: pz,
          rx: r.range(0, 3.14), ry: r.range(0, 3.14), rz: r.range(0, 3.14),
        }));
    }
    // exposed rebar forest
    for (let i = 0; i < 10 + r.int(0, 14); i++) {
      const px = rl.x + r.range(-rl.w / 2, rl.w / 2);
      const pz = rl.z + r.range(-rl.d / 2, rl.d / 2);
      add('rebar', C(0.03, r.range(0.8, 2.6), {
        x: px, y: 1.0, z: pz,
        rx: r.range(-0.5, 0.5), rz: r.range(-0.5, 0.5),
      }));
    }
    // leaning slab
    add('concrete', B(r.range(3, 6), 0.32, r.range(2, 4), {
      x: rl.x + r.range(-2, 2), y: 1.2, z: rl.z + r.range(-2, 2),
      rx: r.range(-1, 1), ry: r.range(0, 3.14), rz: r.range(-1, 1),
    }));
  }

  // ---------- street debris ----------
  for (const db of city.debris) {
    add(db.charred ? 'charred' : (Math.random() < 0.5 ? 'rubble' : 'concrete'),
      B(db.s, db.s * 0.6, db.s * 0.8, {
        x: db.x, y: 0.12 + db.s * 0.2, z: db.z,
        ry: db.rot, rx: db.rot * 0.4, rz: db.rot * 0.7,
      }));
  }

  // ---------- merge everything ----------
  const out = [];
  for (const [key, list] of groups) {
    if (!list.length) continue;
    let merged = null;
    try {
      merged = mergeGeometries(list, false);
    } catch (e) {
      console.warn('decor merge failed', key, e);
    }
    if (merged) {
      merged.computeBoundingSphere();
      out.push({ key, geometry: merged });
    }
    for (const g of list) g.dispose();
  }
  return out;
}
