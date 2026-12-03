// ---------------------------------------------------------------------------
// traffic.js — procedural vehicles + traffic simulation.
// Cars are built from primitives at runtime (body / greenhouse / wheels /
// lights), instanced per type, and driven with a simple car-following model.
// They ride the flat deck in instance space; the bridge sway deformation is
// applied in the shader (and in sway.js for the camera), so traffic stays
// glued to the deck as it sways, buckles and twists.
// ---------------------------------------------------------------------------

import { MeshBuilder, MODE_PLAIN, MODE_TINT, MODE_EMIT } from './geo.js';
import { mulberry32 } from './rng.js';
import { clamp } from './math.js';

const GLASS = [0.05, 0.07, 0.10, MODE_PLAIN];
const TIRE = [0.045, 0.045, 0.05, MODE_PLAIN];
const HUB = [0.35, 0.36, 0.38, MODE_PLAIN];
const TRIM = [0.09, 0.09, 0.10, MODE_PLAIN];
const HEADLIGHT = [1.5, 1.35, 1.0, MODE_EMIT];
const TAILLIGHT = [1.6, 0.09, 0.05, MODE_EMIT];
const BODY = [1, 1, 1, MODE_TINT];

// realistic fleet palette (sRGB-ish values used directly as linear tints)
const PALETTE = [
  [0.75, 0.76, 0.78], [0.52, 0.54, 0.57], [0.28, 0.29, 0.31], [0.10, 0.10, 0.11],
  [0.45, 0.045, 0.035], [0.28, 0.03, 0.03], [0.045, 0.10, 0.30], [0.03, 0.045, 0.12],
  [0.04, 0.13, 0.06], [0.42, 0.36, 0.27], [0.72, 0.50, 0.05], [0.06, 0.06, 0.07],
];

const TYPES = [
  // key, weight, cruise range, heavy?
  { key: 'sedan', w: 34, v: [24, 30] },
  { key: 'suv', w: 20, v: [23, 29] },
  { key: 'hatch', w: 12, v: [24, 31] },
  { key: 'pickup', w: 8, v: [22, 28] },
  { key: 'van', w: 8, v: [21, 26] },
  { key: 'boxtruck', w: 10, v: [19, 23], heavy: true },
  { key: 'bus', w: 4, v: [18, 22], heavy: true },
  { key: 'taxi', w: 4, v: [25, 31], forcedColor: [0.78, 0.55, 0.04] },
];

function wheels(mb, xs, z, r, w) {
  for (const x of xs) {
    for (const s of [-1, 1]) {
      mb.addCylinder([x, r, s * (z - w / 2)], [x, r, s * (z + w / 2)], r, r, 10, TIRE, true);
      mb.addCylinder([x, r, s * (z + w / 2 - 0.02)], [x, r, s * (z + w / 2 + 0.045)], r * 0.55, r * 0.55, 8, HUB, false);
    }
  }
}

function lightQuad(mb, x, y, z, s, c) {
  mb.addBox(x, y, z, 0.1, s * 0.55, s, c);
}

function buildCarMesh(type, r) {
  const mb = new MeshBuilder();
  const L = type.len, W = type.wid;
  const wr = type.wheelR;
  const floor = wr * 0.62;

  if (type.key === 'boxtruck') {
    // tractor unit
    mb.addTaperedBox(L * 0.30, 0, floor, L * 0.26, W, L * 0.30, 0, floor + 2.5, L * 0.24, W * 0.96, BODY);
    mb.addTaperedBox(L * 0.30, 0, floor + 1.35, L * 0.25, W * 0.98, L * 0.285, 0, floor + 2.45, L * 0.20, W * 0.88, GLASS);
    mb.addBox(L * 0.30, floor + 2.55, 0, L * 0.245, 0.12, W * 0.97, BODY);
    // box trailer
    mb.addBox(-L * 0.16, floor + 1.85, 0, L * 0.62, 3.1, W * 1.02, [0.68, 0.68, 0.66, MODE_PLAIN]);
    mb.addBox(-L * 0.16, floor + 3.45, 0, L * 0.63, 0.14, W * 1.03, TRIM);
    mb.addBox(-L * 0.472, floor + 1.85, 0, 0.1, 3.0, W * 1.0, TRIM);
    // chassis
    mb.addBox(0, floor - 0.15, 0, L * 0.94, 0.3, W * 0.7, TRIM);
    wheels(mb, [L * 0.34, -L * 0.28, -L * 0.40], W / 2 - 0.05, wr, 0.34);
    lightQuad(mb, L * 0.435, floor + 0.35, W * 0.33, 0.3, HEADLIGHT);
    lightQuad(mb, L * 0.435, floor + 0.35, -W * 0.33, 0.3, HEADLIGHT);
    lightQuad(mb, -L * 0.478, floor + 0.45, W * 0.36, 0.28, TAILLIGHT);
    lightQuad(mb, -L * 0.478, floor + 0.45, -W * 0.36, 0.28, TAILLIGHT);
    return mb;
  }

  if (type.key === 'bus') {
    mb.addBox(0, floor + 1.35, 0, L, 2.7, W, BODY);
    // window band
    mb.addBox(0, floor + 2.05, 0, L * 0.94, 0.95, W * 1.005, GLASS);
    mb.addBox(0, floor + 2.75, 0, L * 0.98, 0.14, W * 0.96, [0.55, 0.56, 0.57, MODE_PLAIN]);
    // destination sign
    mb.addBox(L * 0.49, floor + 2.35, 0, 0.06, 0.35, W * 0.6, [0.9, 0.75, 0.2, MODE_EMIT]);
    mb.addBox(0, floor + 0.25, 0, L * 0.99, 0.5, W * 0.98, TRIM);
    wheels(mb, [L * 0.34, -L * 0.30], W / 2 - 0.08, wr, 0.36);
    lightQuad(mb, L * 0.5, floor + 0.5, W * 0.34, 0.3, HEADLIGHT);
    lightQuad(mb, L * 0.5, floor + 0.5, -W * 0.34, 0.3, HEADLIGHT);
    lightQuad(mb, -L * 0.5, floor + 0.55, W * 0.36, 0.3, TAILLIGHT);
    lightQuad(mb, -L * 0.5, floor + 0.55, -W * 0.36, 0.3, TAILLIGHT);
    return mb;
  }

  if (type.key === 'pickup') {
    const cabL = L * 0.42;
    mb.addBox(0, floor + 0.42, 0, L, 0.84, W, BODY);                       // lower body incl. bed sides
    mb.addBox(-L * 0.28, floor + 0.62, 0, L * 0.36, 0.5, W * 0.9, TRIM);   // bed interior
    mb.addTaperedBox(L * 0.14, 0, floor + 0.84, cabL, W * 0.98, L * 0.10, 0, floor + 1.62, cabL * 0.86, W * 0.88, BODY);
    mb.addTaperedBox(L * 0.14, 0, floor + 0.98, cabL * 0.99, W * 0.99, L * 0.115, 0, floor + 1.55, cabL * 0.8, W * 0.9, GLASS);
    mb.addBox(L * 0.11, floor + 1.66, 0, cabL * 0.84, 0.1, W * 0.86, BODY);
    wheels(mb, [L * 0.32, -L * 0.30], W / 2 - 0.06, wr, 0.3);
    lightQuad(mb, L * 0.5, floor + 0.5, W * 0.32, 0.28, HEADLIGHT);
    lightQuad(mb, L * 0.5, floor + 0.5, -W * 0.32, 0.28, HEADLIGHT);
    lightQuad(mb, -L * 0.5, floor + 0.55, W * 0.34, 0.26, TAILLIGHT);
    lightQuad(mb, -L * 0.5, floor + 0.55, -W * 0.34, 0.26, TAILLIGHT);
    return mb;
  }

  if (type.key === 'van') {
    mb.addBox(0, floor + 0.85, 0, L, 1.7, W, BODY);
    mb.addTaperedBox(L * 0.30, 0, floor + 0.9, L * 0.34, W * 0.99, L * 0.31, 0, floor + 1.75, L * 0.28, W * 0.9, GLASS);
    mb.addBox(0, floor + 1.78, 0, L * 0.97, 0.1, W * 0.97, BODY);
    mb.addBox(-L * 0.1, floor + 1.15, W * 0.502, L * 0.5, 0.7, 0.03, GLASS);
    mb.addBox(-L * 0.1, floor + 1.15, -W * 0.502, L * 0.5, 0.7, 0.03, GLASS);
    mb.addBox(0, floor + 0.18, 0, L * 0.99, 0.36, W * 0.96, TRIM);
    wheels(mb, [L * 0.32, -L * 0.30], W / 2 - 0.06, wr, 0.28);
    lightQuad(mb, L * 0.5, floor + 0.5, W * 0.33, 0.28, HEADLIGHT);
    lightQuad(mb, L * 0.5, floor + 0.5, -W * 0.33, 0.28, HEADLIGHT);
    lightQuad(mb, -L * 0.5, floor + 0.6, W * 0.35, 0.26, TAILLIGHT);
    lightQuad(mb, -L * 0.5, floor + 0.6, -W * 0.35, 0.26, TAILLIGHT);
    return mb;
  }

  // sedan / suv / hatch / taxi — three-box or hatch proportions
  const suv = type.key === 'suv';
  const hatch = type.key === 'hatch';
  const bodyH = suv ? 0.92 : 0.66;
  const cabH = suv ? 0.72 : 0.56;
  const cabL = hatch ? L * 0.58 : L * (suv ? 0.55 : 0.5);
  const cabX = hatch ? -L * 0.06 : -L * 0.05;

  mb.addBox(0, floor + bodyH / 2, 0, L, bodyH, W, BODY);
  // greenhouse
  mb.addTaperedBox(cabX, 0, floor + bodyH, cabL, W * 0.94, cabX - L * 0.03, 0, floor + bodyH + cabH, cabL * 0.82, W * 0.8, GLASS);
  // roof
  mb.addBox(cabX - L * 0.035, floor + bodyH + cabH + 0.03, 0, cabL * 0.8, 0.09, W * 0.78, BODY);
  // bumpers / trim
  mb.addBox(L * 0.5 - 0.06, floor + 0.12, 0, 0.14, 0.24, W * 0.92, TRIM);
  mb.addBox(-L * 0.5 + 0.06, floor + 0.12, 0, 0.14, 0.24, W * 0.92, TRIM);
  if (suv) mb.addBox(0, floor + bodyH + 0.08, W * 0.3, cabL * 0.6, 0.07, 0.09, TRIM),
    mb.addBox(0, floor + bodyH + 0.08, -W * 0.3, cabL * 0.6, 0.07, 0.09, TRIM);

  wheels(mb, [L * (hatch ? 0.30 : 0.33), -L * (hatch ? 0.30 : 0.32)], W / 2 - 0.055, wr, 0.26);
  lightQuad(mb, L * 0.5 - 0.02, floor + bodyH * 0.62, W * 0.3, suv ? 0.3 : 0.26, HEADLIGHT);
  lightQuad(mb, L * 0.5 - 0.02, floor + bodyH * 0.62, -W * 0.3, suv ? 0.3 : 0.26, HEADLIGHT);
  lightQuad(mb, -L * 0.5 + 0.02, floor + bodyH * 0.66, W * 0.31, 0.24, TAILLIGHT);
  lightQuad(mb, -L * 0.5 + 0.02, floor + bodyH * 0.66, -W * 0.31, 0.24, TAILLIGHT);
  return mb;
}

const TYPE_DIMS = {
  sedan: { len: 4.65, wid: 1.84, wheelR: 0.33 },
  suv: { len: 4.85, wid: 1.97, wheelR: 0.37 },
  hatch: { len: 4.05, wid: 1.78, wheelR: 0.32 },
  pickup: { len: 5.35, wid: 1.96, wheelR: 0.36 },
  van: { len: 5.65, wid: 2.02, wheelR: 0.35 },
  boxtruck: { len: 9.6, wid: 2.45, wheelR: 0.48 },
  bus: { len: 11.9, wid: 2.5, wheelR: 0.5 },
  taxi: { len: 4.7, wid: 1.86, wheelR: 0.33 },
};

export class Traffic {
  constructor(seed, cfg, capacity = 220) {
    this.cfg = cfg;
    this.rng = mulberry32(seed ^ 0x77aa33);
    this.capacity = capacity;
    this.cars = [];
    this.byType = [];
    this.density = 90;

    // build one mesh per vehicle type
    const totalW = TYPES.reduce((s, t) => s + t.w, 0);
    for (const t of TYPES) {
      const dims = TYPE_DIMS[t.key];
      const type = { ...t, ...dims };
      const mb = buildCarMesh(type, this.rng);
      this.byType.push({
        key: t.key,
        heavy: !!t.heavy,
        forcedColor: t.forcedColor || null,
        mesh: mb,
        cruise: t.v,
        instances: new Float32Array(capacity * 20),
        count: 0,
        capacity,
      });
    }

    this.wrapSpan = 2 * (cfg.deckEnd - 10);
    this.assign();
  }

  setDensity(n) {
    this.density = clamp(Math.round(n), 0, this.capacity);
    this.assign();
  }

  assign() {
    const rnd = mulberry32((this.cfg.seed ^ 0x77aa33) + this.density * 2654435761);
    this.cars = [];
    const lanes = this.cfg.lanes;
    const perLane = Math.ceil(this.density / lanes.length);
    let id = 0;
    for (let li = 0; li < lanes.length; li++) {
      const lane = lanes[li];
      const n = perLane;
      for (let i = 0; i < n && this.cars.length < this.density; i++) {
        // pick type by weight
        let roll = rnd() * TYPES.reduce((s, t) => s + t.w, 0);
        let ti = 0;
        while (roll > TYPES[ti].w && ti < TYPES.length - 1) { roll -= TYPES[ti].w; ti++; }
        const t = TYPES[ti];
        // heavy vehicles -> outer lane
        let laneIdx = li;
        if (t.heavy) laneIdx = lane.dir === 1 ? 2 : 5;
        const x = -this.wrapSpan / 2 + 20 + rnd() * (this.wrapSpan - 40);
        this.cars.push({
          id: id++,
          typeIdx: ti,
          lane: laneIdx,
          dir: lanes[laneIdx].dir,
          laneZ: lanes[laneIdx].z,
          x,
          cruise: rnd.range(t.v[0], t.v[1]) * (t.heavy ? 0.92 : 1),
          v: 0,
          len: TYPE_DIMS[t.key].len * rnd.range(0.97, 1.04),
          phase: rnd() * Math.PI * 2,
          scale: rnd.range(0.96, 1.05),
          color: t.forcedColor || rnd.pick(PALETTE),
        });
      }
    }
    // sort per lane along travel direction for following model
    this.cars.sort((a, b) => a.lane - b.lane || a.x - b.x);
  }

  update(dt, time, env, shock) {
    const wrap = this.wrapSpan;
    const lo = -wrap / 2, hi = wrap / 2;

    // group active cars per lane in travel order
    const laneCars = new Map();
    for (const c of this.cars) {
      const key = c.lane;
      if (!laneCars.has(key)) laneCars.set(key, []);
      laneCars.get(key).push(c);
    }

    for (const [lane, cars] of laneCars) {
      cars.sort((a, b) => (a.dir === 1 ? a.x - b.x : b.x - a.x));
      for (let i = 0; i < cars.length; i++) {
        const c = cars[i];
        const lead = cars[(i + 1) % cars.length];
        let gap;
        if (lead === c || lead.id === c.id) {
          gap = wrap; // no leader in this (small) lane snapshot
        } else {
          gap = (lead.dir === 1 ? lead.x - c.x : c.x - lead.x);
          if (gap < 0) gap += wrap;
          gap -= (c.len + lead.len) * 0.5;
        }
        let target = c.cruise;
        if (shock > 0.18) target *= 0.42;                    // traffic slows in the shock
        const gapSpeed = clamp((gap - 6.5) * 0.85, 0, target);
        c.v += clamp(gapSpeed - c.v, -9 * dt, 3.2 * dt);     // bounded accel/brake
        c.v = clamp(c.v, 0, c.cruise);
        c.x += c.v * dt * c.dir;
        if (c.dir === 1 && c.x > hi) c.x -= wrap;
        if (c.dir === -1 && c.x < lo) c.x += wrap;
      }
    }

    // write instance data grouped per type
    for (const g of this.byType) g.count = 0;
    for (const c of this.cars) {
      const g = this.byType[c.typeIdx];
      if (g.count >= g.capacity) continue;
      const o = g.count * 20;
      const inst = g.instances;
      // weave & suspension motion during the shock
      const weave = Math.sin(time * 2.3 + c.phase) * 1.15 * clamp(shock * 1.4, 0, 1);
      const bob = Math.sin(time * 5.1 + c.phase * 2.7) * 0.05 * env;
      const z = clamp(c.laneZ + weave, -this.cfg.roadWidth / 2 + 1.2, this.cfg.roadWidth / 2 - 1.2);
      const y = this.cfg.deckY + 0.03 + bob;
      const rotY = c.dir === 1 ? 0 : Math.PI;
      const cs = Math.cos(rotY) * c.scale, sn = Math.sin(rotY) * c.scale;
      // column-major mat4: R_y * S then translate
      inst[o + 0] = cs; inst[o + 1] = 0; inst[o + 2] = -sn; inst[o + 3] = 0;
      inst[o + 4] = 0; inst[o + 5] = c.scale; inst[o + 6] = 0; inst[o + 7] = 0;
      inst[o + 8] = sn; inst[o + 9] = 0; inst[o + 10] = cs; inst[o + 11] = 0;
      inst[o + 12] = c.x; inst[o + 13] = y; inst[o + 14] = z; inst[o + 15] = 1;
      inst[o + 16] = c.color[0]; inst[o + 17] = c.color[1]; inst[o + 18] = c.color[2]; inst[o + 19] = c.v / 30;
      g.count++;
    }
  }
}

export const trafficMaterial = {
  albedo: [1, 1, 1], emissive: [0, 0, 0], roughness: 0.38, metallic: 0.25,
  useVertexColor: true, useInstanceColor: true,
};