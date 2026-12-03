// ---------------------------------------------------------------------------
// bridge.js — 100% procedural suspension bridge generator.
//
// Everything below is generated from a seed at runtime: towers, main cables
// (parabolic main span + bezier side spans), hanger ropes, stiffening truss,
// orthotropic deck, lane markings, railings, anchorages, approach viaduct,
// tunnel portals and lamp posts. No imported models or textures.
//
// Reference proportions: Golden-Gate-class (main span ~1280 m, side spans
// ~0.27*L, tower ~227 m above water, deck ~67 m, sag ratio ~1/8.5).
// ---------------------------------------------------------------------------

import { MeshBuilder, MODE_PLAIN, MODE_EMIT } from './geo.js';
import { col, clamp } from './math.js';
import { mulberry32 } from './rng.js';
import { terrainHeightJS } from './terrainField.js';

// sRGB authoring colors -> linear
const C = {
  steel: col('#c14a2e'),        // international-orange weathered steel
  steelDark: col('#8f3a26'),
  concrete: col('#9d968a'),
  concreteDark: col('#6f6a61'),
  asphalt: col('#33343a'),
  cableSteel: col('#b0492f'),
  hanger: col('#8d9299'),       // galvanized
  dark: col('#141416'),
  markingWhite: [0.82, 0.82, 0.78, MODE_PLAIN],
  markingYellow: [0.85, 0.62, 0.10, MODE_PLAIN],
};

export function makeBridgeConfig(seed) {
  const r = mulberry32(seed ^ 0x5f3759df);
  const mainSpan = Math.round(1280 * r.range(0.94, 1.06));
  const sideSpan = Math.round(mainSpan * r.range(0.255, 0.285));
  const deckWidth = +r.range(26.5, 29.5).toFixed(1);
  const roadWidth = deckWidth - 4.4;
  const deckY = +r.range(62, 73).toFixed(1);
  const towerAboveDeck = +r.range(150, 166).toFixed(1);
  const towerTopY = deckY + towerAboveDeck;
  const sagRatio = r.range(0.112, 0.124);
  const cableSag = Math.round(mainSpan * sagRatio);
  const hangerSpacing = +r.range(13.5, 16.5).toFixed(2);
  const cableRadius = +r.range(0.55, 0.78).toFixed(2);
  const legBase = +r.range(7.6, 9.0).toFixed(1);
  const legTop = +r.range(4.6, 5.8).toFixed(1);
  const legZ = deckWidth / 2 + 2.6;
  const towerX = mainSpan / 2;
  const anchorX = towerX + sideSpan;
  const deckEnd = anchorX + 97;
  const trussDepth = 6.0;
  const trussZ = deckWidth / 2 - 0.75;
  const anchorY = deckY - 8;          // anchorage block top
  const laneOffsets = [2.1, 5.9, 9.7];

  return {
    seed, mainSpan, sideSpan, deckWidth, roadWidth, deckY, towerTopY, towerAboveDeck,
    cableSag, hangerSpacing, cableRadius, legBase, legTop, legZ, towerX, anchorX,
    deckEnd, trussDepth, trussZ, anchorY, laneOffsets,
    cableZ: legZ,
    cableTopY: towerTopY + 2.2,       // cable rides on saddle 2.2 m above leg top
    lanes: [
      ...laneOffsets.map((z) => ({ z, dir: 1 })),
      ...laneOffsets.map((z) => ({ z: -z, dir: -1 })),
    ],
  };
}

// ---------------------------------------------------------------------------
// cable geometry — shared by tubes and hanger attachment
// ---------------------------------------------------------------------------

function mainSpanPath(cfg, n = 260) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const x = -cfg.towerX + 2 * cfg.towerX * u;
    const s = 2 * u - 1;
    const y = cfg.cableTopY - cfg.cableSag * (1 - s * s);
    pts.push([x, y]);
  }
  return pts;
}

// side span: quadratic bezier, tangent at tower matches main-span parabola slope
function sideSpanPath(cfg, sign, n = 90) {
  const p0 = [sign * cfg.towerX, cfg.cableTopY];
  const p2 = [sign * (cfg.anchorX - 2), cfg.deckY - 3];
  // main span parabola slope at tower: dy/dx = -4*sag*(2u-1)/(2*towerX), u=0 -> +4*sag/(2 towerX) going outward-down
  const slope = (4 * cfg.cableSag) / (2 * cfg.towerX);
  const s = Math.hypot(cfg.sideSpan * 0.55, slope * cfg.sideSpan * 0.55);
  const p1 = [p0[0] + sign * s, p0[1] - slope * s];
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const mt = 1 - t;
    const x = mt * mt * p0[0] + 2 * mt * t * p1[0] + t * t * p2[0];
    const y = mt * mt * p0[1] + 2 * mt * t * p1[1] + t * t * p2[1];
    pts.push([x, y]);
  }
  return pts;
}

function interpX(path, x, descending) {
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i];
    const hit = descending ? (x <= a[0] && x >= b[0]) : (x >= a[0] && x <= b[0]);
    if (hit) {
      const t = (x - a[0]) / (b[0] - a[0] || 1e-6);
      return a[1] + (b[1] - a[1]) * t;
    }
  }
  return path[path.length - 1][1];
}

function cableYAt(x, main, sides, towerX) {
  if (Math.abs(x) <= towerX) return interpX(main, x, false);
  return x > 0 ? interpX(sides.pos, x, false) : interpX(sides.neg, x, true);
}

// ---------------------------------------------------------------------------

export function generateBridge(seed) {
  const cfg = makeBridgeConfig(seed);
  const r = mulberry32(seed ^ 0x1234abcd);

  const B = {
    steel: new MeshBuilder(),
    concrete: new MeshBuilder(),
    cable: new MeshBuilder(),
    hanger: new MeshBuilder(),
    road: new MeshBuilder(),
    markings: new MeshBuilder(),
    dark: new MeshBuilder(),
    lightsRed: new MeshBuilder(),
    lightsWarm: new MeshBuilder(),
  };

  const main = mainSpanPath(cfg);
  const sides = {
    pos: sideSpanPath(cfg, 1),
    neg: sideSpanPath(cfg, -1),
  };

  buildTowers(cfg, B);
  buildCables(cfg, B, main, sides);
  buildHangers(cfg, B, main, sides);
  buildDeck(cfg, B, r);
  buildAnchorages(cfg, B);
  buildViaduct(cfg, B);
  buildPortals(cfg, B);
  buildLamps(cfg, B, r);

  let triangles = 0;
  for (const k of Object.keys(B)) triangles += B[k].triangleCount;

  return { cfg, buckets: B, triangles, cableYAt: (x) => cableYAt(x, main, sides, cfg.towerX) };
}

// ---------------------------------------------------------------------------
// Towers
// ---------------------------------------------------------------------------

function buildTowers(cfg, B) {
  const { towerX, towerTopY, deckY, legZ, legBase, legTop } = cfg;
  for (const s of [-1, 1]) {
    const tx = s * towerX;
    for (const z of [-1, 1]) {
      const lz = z * legZ;
      // foundation pier below waterline
      B.concrete.addBox(tx, -3, lz, legBase + 9, 26, legBase + 9, [1, 1, 1, MODE_PLAIN]);
      // tapered, slightly battered leg from pier to top
      B.steel.addTaperedBox(
        tx, lz, 8, legBase, legBase,
        tx, z * (legZ - 0.7), towerTopY, legTop, legTop * 0.92,
        [1, 1, 1, MODE_PLAIN]
      );
      // leg cap + cable saddle
      B.dark.addBox(tx, towerTopY + 0.9, lz, legTop + 1.6, 1.8, legTop * 0.92 + 2.4, [1, 1, 1, MODE_PLAIN]);
      // mast + aviation beacon
      B.steel.addCylinder([tx, towerTopY + 1.6, lz], [tx, towerTopY + 5.2, lz], 0.22, 0.16, 6, [1, 1, 1, MODE_PLAIN], false);
      B.lightsRed.addSphere([tx, towerTopY + 5.9, lz], 0.85, 8, 6, [1, 1, 1, MODE_EMIT]);
    }

    // portal bracing levels: [yBottom, strutHeight]
    const levels = [
      [deckY + 9, 8],
      [Math.round((deckY + towerTopY) / 2), 9],
      [towerTopY - 21, 10],
    ];
    for (const [y0, ph] of levels) {
      const zA = -(legZ - legTop * 0.35), zB = legZ - legTop * 0.35;
      // two horizontal struts
      for (const y of [y0, y0 + ph]) {
        B.steel.addBeam([tx, y, zA], [tx, y, zB], 2.4, 2.0, [1, 1, 1, MODE_PLAIN]);
      }
      // X bracing between struts
      const xm = legTop * 0.3;
      B.steel.addBeam([tx + s * xm, y0, zA], [tx - s * xm * 0.2, y0 + ph, zB], 0.85, 0.85, [1, 1, 1, MODE_PLAIN]);
      B.steel.addBeam([tx + s * xm, y0, zB], [tx - s * xm * 0.2, y0 + ph, zA], 0.85, 0.85, [1, 1, 1, MODE_PLAIN]);
    }

    // small inspection platform under top portal
    const py = towerTopY - 26;
    B.steel.addBox(tx, py, 0, 3.4, 0.35, 2 * legZ - 2, [1, 1, 1, MODE_PLAIN]);
  }
}

// ---------------------------------------------------------------------------
// Main cables
// ---------------------------------------------------------------------------

function buildCables(cfg, B, main, sides) {
  const { cableZ, cableRadius } = cfg;
  for (const z of [-1, 1]) {
    const zz = z * cableZ;
    const path = [];
    // order: left side span -> main span -> right side span
    for (let i = sides.neg.length - 1; i >= 0; i--) path.push([sides.neg[i][0], sides.neg[i][1], zz]);
    for (const p of main) path.push([p[0], p[1], zz]);
    for (const p of sides.pos) path.push([p[0], p[1], zz]);
    // dedupe consecutive near-identical points at joins
    const clean = [path[0]];
    for (let i = 1; i < path.length; i++) {
      const p = path[i], q = clean[clean.length - 1];
      if (Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.5) clean.push(p);
    }
    B.cable.addTube(clean, cableRadius, 10, [1, 1, 1, MODE_PLAIN], true);
  }
}

// ---------------------------------------------------------------------------
// Hanger ropes
// ---------------------------------------------------------------------------

function buildHangers(cfg, B, main, sides) {
  const { deckY, cableZ, trussZ, hangerSpacing, anchorX, cableRadius } = cfg;
  const xMax = anchorX - 14;
  const n = Math.floor(xMax / hangerSpacing);
  for (let i = -n; i <= n; i++) {
    const x = i * hangerSpacing;
    const cy = cableYAt(x, main, sides);
    if (cy - deckY < 4.5) continue;
    for (const z of [-1, 1]) {
      const top = [x, cy - cableRadius * 0.4, z * cableZ];
      const bot = [x, deckY + 1.0, z * trussZ];
      B.hanger.addCylinder(top, bot, 0.15, 0.15, 6, [1, 1, 1, MODE_PLAIN], false);
      // cable band at top
      B.dark.addBox(top[0], top[1] - 0.15, top[2], 0.5, 0.7, 0.5, [1, 1, 1, MODE_PLAIN]);
    }
  }
}

// ---------------------------------------------------------------------------
// Deck: slab, stiffening truss, floor system, railings, markings
// ---------------------------------------------------------------------------

function buildDeck(cfg, B, r) {
  const { deckEnd, deckY, deckWidth, roadWidth, trussZ, trussDepth, hangerSpacing } = cfg;
  const halfW = deckWidth / 2;

  // road slab
  B.road.addBox(0, deckY - 0.45, 0, 2 * deckEnd, 0.9, deckWidth, [1, 1, 1, MODE_PLAIN]);

  // panel grid
  const totalPanels = Math.max(8, Math.round((2 * deckEnd) / hangerSpacing));
  const panelLen = (2 * deckEnd) / totalPanels;
  const xs = [];
  for (let i = 0; i <= totalPanels; i++) xs.push(-deckEnd + i * panelLen);

  const yTop = deckY - 1.25;
  const yBot = deckY - 1.25 - trussDepth;

  for (const z of [-1, 1]) {
    const zz = z * trussZ;
    // chords (per panel)
    for (let i = 0; i < xs.length - 1; i++) {
      B.steel.addBeam([xs[i], yTop, zz], [xs[i + 1], yTop, zz], 0.62, 0.5, [1, 1, 1, MODE_PLAIN]);
      B.steel.addBeam([xs[i], yBot, zz], [xs[i + 1], yBot, zz], 0.62, 0.55, [1, 1, 1, MODE_PLAIN]);
      // verticals
      B.steel.addBeam([xs[i], yBot, zz], [xs[i], yTop, zz], 0.5, 0.5, [1, 1, 1, MODE_PLAIN]);
      // alternating diagonals
      if (i % 2 === 0) {
        B.steel.addBeam([xs[i], yBot, zz], [xs[i + 1], yTop, zz], 0.42, 0.42, [1, 1, 1, MODE_PLAIN]);
      } else {
        B.steel.addBeam([xs[i], yTop, zz], [xs[i + 1], yBot, zz], 0.42, 0.42, [1, 1, 1, MODE_PLAIN]);
      }
      // bottom lateral X bracing
      B.steel.addBeam([xs[i], yBot, -trussZ], [xs[i + 1], yBot, trussZ], 0.3, 0.3, [1, 1, 1, MODE_PLAIN], false);
      B.steel.addBeam([xs[i], yBot, trussZ], [xs[i + 1], yBot, -trussZ], 0.3, 0.3, [1, 1, 1, MODE_PLAIN], false);
    }
    B.steel.addBeam([xs[xs.length - 1], yBot, zz], [xs[xs.length - 1], yTop, zz], 0.5, 0.5, [1, 1, 1, MODE_PLAIN]);
  }

  // floor beams + stringers under the slab
  for (const x of xs) {
    B.steel.addBox(x, deckY - 1.75, 0, 0.55, 0.95, deckWidth - 0.6, [1, 1, 1, MODE_PLAIN]);
  }
  for (const z of [-8.5, -4, 4, 8.5]) {
    for (let i = 0; i < xs.length - 1; i++) {
      B.steel.addBeam([xs[i], deckY - 1.15, z], [xs[i + 1], deckY - 1.15, z], 0.32, 0.45, [1, 1, 1, MODE_PLAIN]);
    }
  }

  // sidewalks + railings
  for (const z of [-1, 1]) {
    const sz = z * (halfW - 1.15);
    B.concrete.addBox(0, deckY + 0.09, sz, 2 * deckEnd, 0.18, 2.0, [1, 1, 1, MODE_PLAIN]);
    const rz = z * (halfW - 0.3);
    // posts every ~3.05 m
    const nPosts = Math.floor((2 * deckEnd) / 3.05);
    for (let i = 0; i <= nPosts; i++) {
      const x = -deckEnd + i * ((2 * deckEnd) / nPosts);
      B.steel.addBeam([x, deckY + 0.18, rz], [x, deckY + 1.32, rz], 0.09, 0.09, [1, 1, 1, MODE_PLAIN], false);
    }
    // rails
    for (const ry of [deckY + 0.78, deckY + 1.3]) {
      B.steel.addBeam([-deckEnd, ry, rz], [deckEnd, ry, rz], 0.1, 0.1, [1, 1, 1, MODE_PLAIN], false);
    }
  }

  // expansion joints at towers
  for (const x of [-cfg.towerX, cfg.towerX]) {
    B.dark.addBox(x, deckY + 0.012, 0, 0.8, 0.05, roadWidth + 1, [1, 1, 1, MODE_PLAIN]);
  }

  // ---- lane markings (vertex colors) ----
  const yM = deckY + 0.05;
  const quad = (x0, x1, z0, z1, c) => {
    B.markings.addQuadFlat(
      [x0, yM, z0], [x1, yM, z0], [x1, yM, z1], [x0, yM, z1], [0, 1, 0], c
    );
  };
  const mEnd = deckEnd - 26;
  // double yellow center
  quad(-mEnd, mEnd, -0.24, -0.11, C.markingYellow);
  quad(-mEnd, mEnd, 0.11, 0.24, C.markingYellow);
  // solid white edges
  quad(-mEnd, mEnd, -(roadWidth / 2 - 0.55), -(roadWidth / 2 - 0.4), C.markingWhite);
  quad(-mEnd, mEnd, roadWidth / 2 - 0.4, roadWidth / 2 - 0.55, C.markingWhite);
  // dashed lane lines
  for (const z of [-7.8, -4.0, 4.0, 7.8]) {
    for (let x = -mEnd; x < mEnd; x += 12) {
      quad(x, Math.min(x + 3, mEnd), z - 0.07, z + 0.07, C.markingWhite);
    }
  }
}

// ---------------------------------------------------------------------------
// Anchorages
// ---------------------------------------------------------------------------

function buildAnchorages(cfg, B) {
  const { anchorX, deckY, anchorY, cableZ, deckWidth } = cfg;
  for (const s of [-1, 1]) {
    const cx = s * anchorX;
    // massive gravity block (tapered), top just below the roadway
    B.concrete.addTaperedBox(
      cx, 0, 6, 74, 44,
      cx, 0, anchorY, 62, 38,
      [1, 1, 1, MODE_PLAIN]
    );
    // stepped shoulder on the seaward face
    B.concrete.addBox(cx - s * 38, (6 + anchorY) / 2 - 4, 0, 10, anchorY - 6, 30, [1, 1, 1, MODE_PLAIN]);
    // cable anchor pedestals (cable dies into these)
    for (const z of [-1, 1]) {
      B.concrete.addBox(cx - s * 2, anchorY + 2.5, z * cableZ, 16, 7, 8, [1, 1, 1, MODE_PLAIN]);
      B.dark.addBox(cx - s * 9.5, anchorY + 3.4, z * cableZ, 1.2, 4.4, 5.2, [1, 1, 1, MODE_PLAIN]);
    }
    // vent blocks on top
    B.concrete.addBox(cx + s * 18, anchorY + 1.2, 10, 8, 2.4, 6, [1, 1, 1, MODE_PLAIN]);
    B.concrete.addBox(cx + s * 18, anchorY + 1.2, -10, 8, 2.4, 6, [1, 1, 1, MODE_PLAIN]);
  }
}

// ---------------------------------------------------------------------------
// Approach viaduct bents (anchorage -> tunnel portal)
// ---------------------------------------------------------------------------

function buildViaduct(cfg, B) {
  const { anchorX, deckEnd, deckY, trussDepth } = cfg;
  const bentXs = [anchorX + 14, anchorX + 56, deckEnd - 14];
  for (const s of [-1, 1]) {
    for (const bx of bentXs) {
      const x = s * bx;
      const groundY = Math.max(terrainHeightJS(x, 0) - 2, 2);
      const topY = deckY - 1.25 - trussDepth;
      for (const z of [-9, 9]) {
        B.concrete.addTaperedBox(x, z, groundY, 3.6, 4.2, x, z, topY, 2.3, 2.8, [1, 1, 1, MODE_PLAIN]);
      }
      B.concrete.addBox(x, topY - 0.7, 0, 2.8, 1.4, 22, [1, 1, 1, MODE_PLAIN]);
    }
  }
}

// ---------------------------------------------------------------------------
// Tunnel portals where the deck dives into the headlands
// ---------------------------------------------------------------------------

function buildPortals(cfg, B) {
  const { deckEnd, deckY, deckWidth, roadWidth } = cfg;
  for (const s of [-1, 1]) {
    const x = s * (deckEnd + 6);
    // portal house
    B.concrete.addBox(x, deckY + 6.5, 0, 26, 33, deckWidth + 9, [1, 1, 1, MODE_PLAIN]);
    // cornice
    B.concrete.addBox(x, deckY + 23.8, 0, 28, 1.8, deckWidth + 11, [1, 1, 1, MODE_PLAIN]);
    // dark opening the road disappears into
    const ox = s * (deckEnd - 7.2);
    B.dark.addQuadFlat(
      [ox, deckY, -roadWidth / 2 - 1.6], [ox, deckY, roadWidth / 2 + 1.6],
      [ox, deckY + 9.5, roadWidth / 2 + 1.6], [ox, deckY + 9.5, -roadWidth / 2 - 1.6],
      [-s, 0, 0], [1, 1, 1, MODE_PLAIN]
    );
    // opening frame
    B.dark.addBox(ox, deckY + 10.2, 0, 1.4, 1.4, roadWidth + 5.4, [1, 1, 1, MODE_PLAIN]);
    for (const z of [-1, 1]) {
      B.dark.addBox(ox, deckY + 5, z * (roadWidth / 2 + 2.2), 1.4, 10.5, 1.4, [1, 1, 1, MODE_PLAIN]);
    }
  }
}

// ---------------------------------------------------------------------------
// Lamp posts along the sidewalks
// ---------------------------------------------------------------------------

function buildLamps(cfg, B, r) {
  const { deckEnd, deckY, deckWidth } = cfg;
  const step = 45;
  let side = 1;
  for (let x = -deckEnd + 30; x <= deckEnd - 30; x += step) {
    const z = side * (deckWidth / 2 - 1.1);
    const y0 = deckY + 0.18;
    B.steel.addCylinder([x, y0, z], [x, y0 + 7.4, z], 0.13, 0.09, 6, [1, 1, 1, MODE_PLAIN], false);
    const armZ = z - side * 1.3;
    B.steel.addBeam([x, y0 + 7.2, z], [x, y0 + 7.55, armZ], 0.09, 0.09, [1, 1, 1, MODE_PLAIN], false);
    B.lightsWarm.addSphere([x, y0 + 7.35, armZ], 0.34, 7, 5, [1, 1, 1, MODE_EMIT]);
    side = -side;
  }
}

// material definitions per bucket (albedo linear, emissive, roughness, metallic)
export function bucketMaterials() {
  return {
    steel: { albedo: C.steel, emissive: [0, 0, 0], roughness: 0.55, metallic: 0.25 },
    concrete: { albedo: C.concrete, emissive: [0, 0, 0], roughness: 0.92, metallic: 0.0 },
    cable: { albedo: C.cableSteel, emissive: [0, 0, 0], roughness: 0.5, metallic: 0.35, isCable: true },
    hanger: { albedo: C.hanger, emissive: [0, 0, 0], roughness: 0.42, metallic: 0.6 },
    road: { albedo: C.asphalt, emissive: [0, 0, 0], roughness: 0.88, metallic: 0.0 },
    markings: { albedo: [1, 1, 1], emissive: [0, 0, 0], roughness: 0.6, metallic: 0.0, useVertexColor: true },
    dark: { albedo: C.dark, emissive: [0, 0, 0], roughness: 0.8, metallic: 0.1 },
    lightsRed: { albedo: [0.1, 0, 0], emissive: [3.2, 0.16, 0.08], roughness: 0.4, metallic: 0.0, pulse: 1 },
    lightsWarm: { albedo: [0.2, 0.16, 0.1], emissive: [2.6, 1.7, 0.75], roughness: 0.4, metallic: 0.0 },
  };
}