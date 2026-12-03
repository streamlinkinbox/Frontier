// ============ renderer.js — WebGPU pipelines + frame assembly ============
import { buildPipeline, makeStorageBuffer, makeUniformBuffer } from './gpu.js';
import { FRAME_GLSL, LIGHTS_GLSL, SKY_VS, skyFS } from './sky.js';

export const MAX_PARTS = 4096;
export const MAX_LIGHTS = 16;
export const FRAME_FLOATS = 76;      // 304 bytes
const LIGHT_FLOATS = MAX_LIGHTS * 8; // 128

const INST_STRIDE = 24; // mat4 + vec4 + vec4 = 96 bytes

// ---------------------------------------------------------------------------
// shared lit shaders
// ---------------------------------------------------------------------------
const LIT_VS = /* wgsl */`
${FRAME_GLSL}
struct Inst { model : mat4x4<f32>, p0 : vec4<f32>, p1 : vec4<f32> };
@group(2) @binding(0) var<storage, read> insts : array<Inst>;

struct VSIn {
  @location(0) pos : vec3<f32>,
  @location(1) nrm : vec3<f32>,
  @location(2) col : vec4<f32>,
  @location(3) uv  : vec2<f32>,
  @location(4) emis: vec4<f32>,
  @location(5) aux : f32,
};
struct VSOut {
  @builtin(position) clip : vec4<f32>,
  @location(0) wpos : vec3<f32>,
  @location(1) nrm  : vec3<f32>,
  @location(2) col  : vec4<f32>,
  @location(3) emis : vec4<f32>,
  @location(4) aux  : f32,
  @location(5) p0   : vec4<f32>,
  @location(6) p1   : vec4<f32>,
  @location(7) dist : f32,
};
@vertex fn vsMain(v : VSIn, @builtin(instance_index) iidx : u32) -> VSOut {
  let inst = insts[iidx];
  var lp = v.pos;
  // airlock panels slide apart along local z
  if (v.aux > 0.5 && v.aux < 1.5) {
    lp.z = lp.z + sign(v.aux) * inst.p0.x * 2.62;
  }
  let wp4 = inst.model * vec4<f32>(lp, 1.0);
  let m3 = mat3x3<f32>(inst.model[0].xyz, inst.model[1].xyz, inst.model[2].xyz);
  var o : VSOut;
  o.clip = frame.viewProj * wp4;
  o.wpos = wp4.xyz;
  o.nrm = normalize(m3 * v.nrm);
  o.col = v.col;
  o.emis = v.emis;
  o.aux = v.aux;
  o.p0 = inst.p0;
  o.p1 = inst.p1;
  o.dist = length(wp4.xyz - frame.camPos.xyz);
  return o;
}
`;

function litFS(mode) {
  return /* wgsl */`
${FRAME_GLSL}
${LIGHTS_GLSL}
const MODE : i32 = ${mode};

struct FSIn {
  @location(0) wpos : vec3<f32>,
  @location(1) nrm  : vec3<f32>,
  @location(2) col  : vec4<f32>,
  @location(3) emis : vec4<f32>,
  @location(4) aux  : f32,
  @location(5) p0   : vec4<f32>,
  @location(6) p1   : vec4<f32>,
  @location(7) dist : f32,
};

fn seamLine(v : f32, period : f32, w : f32) -> f32 {
  let f = abs(fract(v / period + 0.5) - 0.5) * period;
  return smoothstep(w, 0.0, f);
}

@fragment fn fsMain(in : FSIn) -> @location(0) vec4<f32> {
  let n = normalize(in.nrm);
  let wp = in.wpos;
  let qinv = vec4<f32>(-frame.shipQuat.xyz, frame.shipQuat.w);
  let local = rotQuat(qinv, wp);
  let nl = rotQuat(qinv, n);
  let t = frame.camPos.w;

  var albedo = in.col.rgb;
  var emis = in.emis.rgb * in.emis.a;

  // ---- instance-color semantics
  if (MODE == 1 || MODE == 4 || MODE == 5) { albedo = albedo * in.p1.rgb; }
  if (MODE == 2) {
    albedo = albedo * in.p1.rgb;
    if (in.aux > 4.5) { albedo = mix(albedo, in.p1.rgb, 0.85); }
    if (in.aux > 3.5 && in.aux < 4.5) {
      let pulse = 0.85 + 0.15 * sin(t * 44.0);
      emis = emis + vec3<f32>(1.0, 0.42, 0.12) * in.p0.x * 2.4 * pulse;
    }
    emis = emis + vec3<f32>(1.0, 0.82, 0.6) * in.p0.y;
  }
  if (MODE == 3 && in.aux > 1.5) {
    let pulse = 0.72 + 0.28 * sin(t * 7.0);
    emis = emis + in.p1.rgb * 2.6 * pulse;
  }
  if (MODE == 0) {
    // section damage / heat
    let dmg = in.p0.x;
    let heat = in.p0.y;
    let sc = fbm(wp * 1.15 + 3.7);
    let scorch = smoothstep(0.32, 0.78, sc);
    albedo = albedo * (1.0 - dmg * 0.62 * scorch);
    emis = emis + vec3<f32>(1.0, 0.26, 0.05) * heat * (0.30 + 0.70 * scorch) * 0.85;
  }
  if (MODE == 1) {
    emis = emis + vec3<f32>(1.0, 0.30, 0.06) * in.p0.x * 1.1;
    albedo = albedo * (1.0 - in.p0.x * 0.45);
  }
  if (MODE == 4) { emis = emis + vec3<f32>(1.0, 0.36, 0.09) * in.p0.x; }

  // ---- panel seams + grime
  var s : f32;
  if (abs(n.y) > 0.65) { s = max(seamLine(wp.x, 2.0, 0.035), seamLine(wp.z, 1.8, 0.03)); }
  else if (abs(n.x) > 0.65) { s = max(seamLine(wp.y, 1.7, 0.03), seamLine(wp.z, 2.0, 0.03)); }
  else { s = max(seamLine(wp.x, 2.0, 0.03), seamLine(wp.y, 1.7, 0.03)); }
  albedo = albedo * (1.0 - 0.38 * s);
  let grime = fbm(wp * 0.55);
  albedo = albedo * (0.80 + 0.40 * grime);
  // corner AO by ship-local height
  let hAO = 0.72 + 0.34 * clamp(local.y / 7.0, 0.0, 1.0);
  albedo = albedo * hAO;

  // ---- emissive strip flicker (broken sections)
  if (in.emis.a > 0.01 && MODE == 0 && in.p0.x > 0.05) {
    let seg = floor(local.x * 0.5);
    let h = hash13(vec3<f32>(seg, 11.0, 2.0));
    if (h < in.p0.x * 0.4) {
      let fl = step(0.4, fract(sin(t * 39.0 + h * 173.0) * 43758.5));
      emis = emis * (0.15 + 0.85 * fl);
    }
  }

  // ---- ambient
  var diff = vec3<f32>(0.105, 0.112, 0.13);
  diff = diff * (0.8 + 0.25 * (0.5 + 0.5 * nl.y));
  // earthshine (blue, from the planet side)
  let earthN = normalize(frame.earthPos.xyz + vec3<f32>(0.0001));
  let es = max(dot(n, earthN), 0.0) * (1.0 - frame.p0.x * 0.55);
  diff = diff + vec3<f32>(0.20, 0.38, 0.72) * es * 0.20;

  // ---- analytic corridor strip lights (ship-local, 2 lines at y=6.93, z=±1.8)
  let redAlert = frame.misc.z;
  let stripBase = mix(vec3<f32>(1.0, 0.94, 0.82), vec3<f32>(1.0, 0.22, 0.14), redAlert * (0.55 + 0.45 * sin(t * 8.0)));
  let heatTint = mix(stripBase, vec3<f32>(1.0, 0.6, 0.3), frame.camRight.w * 0.35);
  for (var k = 0; k < 2; k = k + 1) {
    let zs = select(-1.8, 1.8, k == 1);
    let dy = local.y - 6.93;
    let dz = local.z - zs;
    let d2 = dy * dy + dz * dz;
    let att = 1.0 / (1.0 + d2 * 0.17);
    let seg = floor(local.x * 0.5);
    let h = hash13(vec3<f32>(seg, zs * 7.0, 5.0));
    var fl = 1.0;
    if (MODE == 0 && h < in.p0.x * 0.45) {
      fl = step(0.35, fract(sin(t * 37.0 + h * 91.0) * 43758.5)) * (0.45 + 0.55 * sin(t * 53.0 + h * 70.0));
    } else if (h > 0.962) {
      fl = 0.72 + 0.28 * sin(t * 21.0 + h * 55.0);
    }
    let Ld = normalize(vec3<f32>(0.0, 6.93 - local.y, zs - local.z) + vec3<f32>(0.0001, 0.0002, 0.0001));
    let ndl = max(dot(nl, Ld), 0.0);
    diff = diff + heatTint * (2.05 * att * fl * ndl);
  }

  // ---- dynamic lights
  for (var i = 0u; i < 16u; i = i + 1u) {
    let L = lights[i];
    let inten = L.c.w;
    if (inten <= 0.002) { continue; }
    let d = L.p.xyz - wp;
    let r2 = dot(d, d);
    if (r2 > 6400.0) { continue; }
    let att = inten / (1.0 + r2 * 0.055);
    let ld = d / sqrt(max(r2, 0.0001));
    diff = diff + L.c.rgb * (att * max(dot(n, ld), 0.0));
  }

  var col = albedo * diff + emis;

  // ---- fog
  let fogD = frame.p0.y;
  let f = 1.0 - exp(-pow(in.dist * fogD, 1.55));
  let fogCol = mix(vec3<f32>(0.035, 0.042, 0.055), vec3<f32>(0.26, 0.09, 0.035), frame.camRight.w * 0.75);
  col = mix(col, fogCol, clamp(f, 0.0, 0.93));

  return vec4<f32>(gamma(col), 1.0);
}
`;
}

// ---------------------------------------------------------------------------
const GLASS_VS = /* wgsl */`
${FRAME_GLSL}
struct Inst { model : mat4x4<f32>, p0 : vec4<f32>, p1 : vec4<f32> };
@group(2) @binding(0) var<storage, read> insts : array<Inst>;
struct VSIn {
  @location(0) pos : vec3<f32>,
  @location(1) nrm : vec3<f32>,
  @location(2) col : vec4<f32>,
  @location(3) uv  : vec2<f32>,
  @location(4) emis: vec4<f32>,
  @location(5) aux : f32,
};
struct VSOut {
  @builtin(position) clip : vec4<f32>,
  @location(0) wpos : vec3<f32>,
  @location(1) nrm  : vec3<f32>,
  @location(2) uv   : vec2<f32>,
  @location(3) p0   : vec4<f32>,
};
@vertex fn vsMain(v : VSIn, @builtin(instance_index) iidx : u32) -> VSOut {
  let inst = insts[iidx];
  let wp4 = inst.model * vec4<f32>(v.pos, 1.0);
  let m3 = mat3x3<f32>(inst.model[0].xyz, inst.model[1].xyz, inst.model[2].xyz);
  var o : VSOut;
  o.clip = frame.viewProj * wp4;
  o.wpos = wp4.xyz;
  o.nrm = normalize(m3 * v.nrm);
  o.uv = v.uv;
  o.p0 = inst.p0;
  return o;
}
`;

const GLASS_FS = /* wgsl */`
${FRAME_GLSL}
struct FSIn {
  @location(0) wpos : vec3<f32>,
  @location(1) nrm  : vec3<f32>,
  @location(2) uv   : vec2<f32>,
  @location(3) p0   : vec4<f32>,
};
@fragment fn fsMain(in : FSIn) -> @location(0) vec4<f32> {
  let V = normalize(frame.camPos.xyz - in.wpos);
  let n = normalize(in.nrm);
  let fres = pow(1.0 - abs(dot(n, V)), 3.0);
  let heat = frame.camRight.w;
  let cracked = in.p0.y;
  let seed = in.p0.z;
  var col = vec3<f32>(0.0);
  var a = 0.045 + fres * 0.30;

  col = col + mix(vec3<f32>(0.30, 0.55, 1.0), vec3<f32>(1.0, 0.5, 0.18), clamp(heat * 1.3, 0.0, 1.0)) * fres * (0.22 + heat * 0.9);

  // re-entry heat streaks streaming across the pane
  if (heat > 0.02) {
    let st = fbm(vec3<f32>(in.uv.x * 7.0 - frame.camPos.w * (2.0 + heat * 5.0), in.uv.y * 16.0, seed * 31.0));
    let st2 = fbm(vec3<f32>(in.uv.x * 20.0 - frame.camPos.w * (5.0 + heat * 9.0), in.uv.y * 30.0, seed * 17.0));
    col = col + vec3<f32>(1.0, 0.45, 0.14) * smoothstep(0.42, 0.86, st) * heat * 1.5;
    col = col + vec3<f32>(1.0, 0.75, 0.35) * smoothstep(0.55, 0.95, st2) * heat * 0.8;
    a = a + smoothstep(0.5, 0.9, st) * heat * 0.28;
  }
  // cracks after impacts
  if (cracked > 0.5) {
    let w1 = fbm(vec3<f32>(in.uv * 7.0, seed));
    let w2 = fbm(vec3<f32>(in.uv * 5.0 + 9.0, seed));
    let cr = abs(sin(in.uv.x * 19.0 + w1 * 7.0)) * abs(sin(in.uv.y * 13.0 - w2 * 6.0));
    let line = smoothstep(0.09, 0.0, cr);
    let dC = length(in.uv - vec2<f32>(0.5, 0.52));
    let burst = smoothstep(0.20, 0.0, dC);
    col = col + vec3<f32>(0.72, 0.84, 1.0) * (line * 0.85 + burst * 0.7);
    a = a + line * 0.4 + burst * 0.25;
  }
  // sealed edge glow
  let edge = smoothstep(0.055, 0.0, min(min(in.uv.x, 1.0 - in.uv.x), min(in.uv.y, 1.0 - in.uv.y)));
  col = col + vec3<f32>(0.3, 0.8, 1.1) * edge * 0.55;
  a = a + edge * 0.45;

  a = clamp(a, 0.0, 0.94);
  return vec4<f32>(gamma(col), a);
}
`;

// ---------------------------------------------------------------------------
const PART_VS = /* wgsl */`
${FRAME_GLSL}
struct Part { posSize : vec4<f32>, col : vec4<f32>, vel : vec4<f32>, pmeta : vec4<f32> };
@group(1) @binding(0) var<storage, read> parts : array<Part>;
struct VOut {
  @builtin(position) clip : vec4<f32>,
  @location(0) uv   : vec2<f32>,
  @location(1) col  : vec4<f32>,
  @location(2) pmeta : vec4<f32>,
};
@vertex fn vsMain(@builtin(vertex_index) vid : u32, @builtin(instance_index) iidx : u32) -> VOut {
  let p = parts[iidx];
  let cx = select(0.0, 1.0, vid == 1u || vid == 4u || vid == 5u);
  let cy = select(0.0, 1.0, vid >= 2u);
  let local = vec2<f32>(cx, cy) - 0.5;
  let wc = rotQuat(frame.shipQuat, p.posSize.xyz);
  var wp : vec3<f32>;
  let streak = p.pmeta.z;
  if (streak > 0.001) {
    let vd = normalize(rotQuat(frame.shipQuat, p.vel.xyz) + vec3<f32>(0.0, 0.0001, 0.0));
    let toCam = normalize(frame.camPos.xyz - wc + vec3<f32>(0.0, 0.0001, 0.0));
    let side = normalize(cross(vd, toCam) + vec3<f32>(0.00001));
    let spd = length(p.vel.xyz);
    let len = p.posSize.w * (1.0 + streak * spd * 0.085);
    wp = wc + vd * (local.x * len) + side * (local.y * p.posSize.w * 0.32);
  } else {
    wp = wc + frame.camRight.xyz * (local.x * p.posSize.w) + frame.camUp.xyz * (local.y * p.posSize.w);
  }
  var o : VOut;
  o.clip = frame.viewProj * vec4<f32>(wp, 1.0);
  o.uv = vec2<f32>(cx, cy);
  o.col = p.col;
  o.pmeta = p.pmeta;
  return o;
}
`;

const PART_FS_ADD = /* wgsl */`
${FRAME_GLSL}
struct FSIn {
  @location(0) uv   : vec2<f32>,
  @location(1) col  : vec4<f32>,
  @location(2) pmeta : vec4<f32>,
};
@fragment fn fsMain(in : FSIn) -> @location(0) vec4<f32> {
  let kind = i32(in.pmeta.x + 0.5);
  let lf = in.pmeta.y; // 0 = born, 1 = dead
  let d = length(in.uv - vec2<f32>(0.5)) * 2.0;
  let t = frame.camPos.w;
  var a = 0.0;
  var c = in.col.rgb;
  if (kind == 0) {          // spark
    a = smoothstep(1.0, 0.12, d);
    c = c * (1.0 - lf * 0.55) + vec3<f32>(0.4, 0.2, 0.05) * lf;
  } else if (kind == 1) {   // fire
    let w = fbm(vec3<f32>(in.uv * 5.5, t * 3.4));
    a = smoothstep(1.0, 0.04, d + (w - 0.5) * 0.5);
    c = mix(in.col.rgb, vec3<f32>(1.0, 0.88, 0.45), (1.0 - lf) * 0.65) * a;
  } else if (kind == 3) {   // vent jet
    a = smoothstep(0.85, 0.0, d) * 0.85;
  } else if (kind == 4) {   // shockwave ring
    a = exp(-pow((d - 0.76) * 7.5, 2.0));
    c = c * a;
  } else if (kind == 5) {   // flash
    a = pow(max(0.0, 1.0 - d), 2.2);
  } else if (kind == 6) {   // glow dot
    a = smoothstep(1.0, 0.0, d);
  } else if (kind == 8) {   // ember
    a = smoothstep(0.9, 0.15, d) * (0.55 + 0.45 * sin(t * 26.0 + in.col.g * 60.0));
  } else { discard; }
  let alpha = a * in.col.a;
  if (alpha < 0.004) { discard; }
  return vec4<f32>(gamma(c) * alpha, 1.0);
}
`;

const PART_FS_ALPHA = /* wgsl */`
${FRAME_GLSL}
struct FSIn {
  @location(0) uv   : vec2<f32>,
  @location(1) col  : vec4<f32>,
  @location(2) pmeta : vec4<f32>,
};
@fragment fn fsMain(in : FSIn) -> @location(0) vec4<f32> {
  let kind = i32(in.pmeta.x + 0.5);
  let d = length(in.uv - vec2<f32>(0.5)) * 2.0;
  let t = frame.camPos.w;
  var a = 0.0;
  var c = in.col.rgb;
  if (kind == 2) {          // smoke
    let w = fbm(vec3<f32>(in.uv * 4.2, t * 0.7 + in.col.b * 37.0));
    a = smoothstep(1.0, 0.28, d) * in.col.a * (0.30 + 0.45 * w);
    c = c * (0.55 + 0.6 * w);
  } else if (kind == 7) {   // dust mote
    a = smoothstep(1.0, 0.15, d) * in.col.a;
  } else { discard; }
  if (a < 0.004) { discard; }
  return vec4<f32>(gamma(c), a);
}
`;

// ---------------------------------------------------------------------------
export class Renderer {
  constructor(device, context, format, meshes) {
    this.device = device; this.context = context; this.format = format;
    this.meshes = meshes;
    this.w = 2; this.h = 2;

    this.frameBuf = makeUniformBuffer(device, FRAME_FLOATS * 4);
    this.lightsBuf = makeStorageBuffer(device, LIGHT_FLOATS * 4);

    // instance storage buffers (one per catalog / mesh)
    this.instBufs = {};
    const cap = (n) => makeStorageBuffer(device, n * INST_STRIDE * 4);
    this.instBufs.secStd = cap(40); this.instBufs.secWide = cap(40);
    this.instBufs.door = cap(24); this.instBufs.pane = cap(96);
    this.instBufs.crate = cap(96); this.instBufs.barrel = cap(96); this.instBufs.container = cap(32);
    this.instBufs.rockA = cap(96); this.instBufs.rockB = cap(320);
    this.instBufs.girder = cap(24); this.instBufs.plate = cap(24); this.instBufs.pod = cap(8);
    this.partsBuf = makeStorageBuffer(device, MAX_PARTS * 64);

    // pipelines
    const P = (o) => buildPipeline(device, { format, ...o });
    this.pSky = null; // rebuilt on resize (resolution baked)
    this.pLit = [P({ vsCode: LIT_VS, fsCode: litFS(0) }),   // 0 sections
                P({ vsCode: LIT_VS, fsCode: litFS(1) }),   // 1 cargo
                P({ vsCode: LIT_VS, fsCode: litFS(2) }),   // 2 pods
                P({ vsCode: LIT_VS, fsCode: litFS(3) }),   // 3 doors
                P({ vsCode: LIT_VS, fsCode: litFS(4) }),   // 4 rocks
                P({ vsCode: LIT_VS, fsCode: litFS(5) })];  // 5 plain (girders/plates)
    this.pGlass = P({ vsCode: GLASS_VS, fsCode: GLASS_FS, blend: 'alpha', depthWrite: false });
    this.pPartAdd = P({ vsCode: PART_VS, fsCode: PART_FS_ADD, blend: 'additive', depthWrite: false, buffers: false });
    this.pPartAlpha = P({ vsCode: PART_VS, fsCode: PART_FS_ALPHA, blend: 'alpha', depthWrite: false, buffers: false });

    // bind groups (nested entries: one array per bind-group index)
    this.bgSky = null;
    this.litBG = {};
    const order = [
      ['secStd', 0], ['secWide', 0], ['crate', 1], ['barrel', 1], ['container', 1],
      ['pod', 2], ['door', 3], ['rockA', 4], ['rockB', 4], ['girder', 5], ['plate', 5],
    ];
    for (const [name, mode] of order) {
      const pl = this.pLit[mode];
      this.litBG[name] = this._makeBG(pl, [
        [{ binding: 0, resource: { buffer: this.frameBuf } }],
        [{ binding: 0, resource: { buffer: this.lightsBuf } }],
        [{ binding: 0, resource: { buffer: this.instBufs[name] } }],
      ], [0, 1, 2]);
    }
    this.bgGlass = this._makeBG(this.pGlass, [
      [{ binding: 0, resource: { buffer: this.frameBuf } }],
      [{ binding: 0, resource: { buffer: this.instBufs.pane } }],
    ], [0, 2]);
    this.bgPartAdd = this._makeBG(this.pPartAdd, [
      [{ binding: 0, resource: { buffer: this.frameBuf } }],
      [{ binding: 0, resource: { buffer: this.partsBuf } }],
    ], [0, 1]);
    this.bgPartAlpha = this._makeBG(this.pPartAlpha, [
      [{ binding: 0, resource: { buffer: this.frameBuf } }],
      [{ binding: 0, resource: { buffer: this.partsBuf } }],
    ], [0, 1]);

    this.depthTex = null;
    this.resize(2, 2);
  }

  _makeBG(pipeline, entries, groups) {
    const device = this.device;
    const g = [];
    for (let gi = 0; gi < groups.length; gi++) {
      const list = entries[gi];
      g.push(device.createBindGroup({
        layout: pipeline.getBindGroupLayout(groups[gi]),
        entries: list.map((e) => ({ binding: e.binding, resource: e.resource })),
      }));
    }
    return g;
  }

  resize(w, h) {
    w = Math.max(2, w | 0); h = Math.max(2, h | 0);
    this.w = w; this.h = h;
    if (this.depthTex) this.depthTex.destroy();
    this.depthTex = this.device.createTexture({
      size: [w, h], format: 'depth24plus', usage: GPUTextureUsage.RENDER_ATTACHMENT,
    });
    // rebuild resolution-dependent sky pipeline
    if (this.pSky) { /* shader module recreated below */ }
    this.pSky = buildPipeline(this.device, { vsCode: SKY_VS, fsCode: skyFS(w, h), format: this.format, useDepth: false, buffers: false });
    this.bgSky = this._makeBG(this.pSky, [[{ binding: 0, resource: { buffer: this.frameBuf } }]], [0]);
  }

  _drawInstanced(pass, pipeline, meshName, count) {
    if (count <= 0) return;
    const mesh = this.meshes[meshName];
    pass.setPipeline(pipeline);
    pass.setBindGroup(0, this.litBG[meshName][0]);
    pass.setBindGroup(1, this.litBG[meshName][1]);
    pass.setBindGroup(2, this.litBG[meshName][2]);
    pass.setVertexBuffer(0, mesh.vbo);
    pass.setIndexBuffer(mesh.ibo, 'uint32');
    pass.draw(mesh.indexCount, count);
  }

  render(F) {
    const { device, context } = this;
    device.queue.writeBuffer(this.frameBuf, 0, F.frameArr.buffer, F.frameArr.byteOffset, FRAME_FLOATS * 4);
    device.queue.writeBuffer(this.lightsBuf, 0, F.lightsArr.buffer, F.lightsArr.byteOffset, LIGHT_FLOATS * 4);
    const write = (name, data, count) => {
      const bytes = count * INST_STRIDE * 4;
      if (bytes > 0) device.queue.writeBuffer(this.instBufs[name], 0, data.buffer, data.byteOffset, bytes);
    };
    for (const name of Object.keys(F.inst)) write(name, F.inst[name].data, F.inst[name].count);
    if (F.parts.count > 0) device.queue.writeBuffer(this.partsBuf, 0, F.parts.data.buffer, F.parts.data.byteOffset, F.parts.count * 64);

    const pass = context.beginRenderPass({
      colorAttachments: [{
        view: context.getCurrentTexture().createView(),
        clearValue: { r: 0, g: 0, b: 0, a: 1 },
        loadOp: 'clear', storeOp: 'store',
      }],
      depthStencilAttachment: {
        view: this.depthTex.createView(),
        depthClearValue: 1.0, depthLoadOp: 'clear', depthStoreOp: 'store',
      },
    });

    // 1. sky
    pass.setPipeline(this.pSky);
    pass.setBindGroup(0, this.bgSky[0]);
    pass.draw(3, 1);

    // 2. opaque lit geometry
    const I = F.inst;
    this._drawInstanced(pass, this.pLit[0], 'secStd', I.secStd.count);
    this._drawInstanced(pass, this.pLit[0], 'secWide', I.secWide.count);
    this._drawInstanced(pass, this.pLit[3], 'door', I.door.count);
    this._drawInstanced(pass, this.pLit[1], 'crate', I.crate.count);
    this._drawInstanced(pass, this.pLit[1], 'barrel', I.barrel.count);
    this._drawInstanced(pass, this.pLit[1], 'container', I.container.count);
    this._drawInstanced(pass, this.pLit[4], 'rockA', I.rockA.count);
    this._drawInstanced(pass, this.pLit[4], 'rockB', I.rockB.count);
    this._drawInstanced(pass, this.pLit[5], 'girder', I.girder.count);
    this._drawInstanced(pass, this.pLit[5], 'plate', I.plate.count);
    this._drawInstanced(pass, this.pLit[2], 'pod', I.pod.count);

    // 3. glass panes
    if (I.pane.count > 0) {
      pass.setPipeline(this.pGlass);
      pass.setBindGroup(0, this.bgGlass[0]);
      pass.setBindGroup(2, this.bgGlass[1]);
      const mesh = this.meshes.pane;
      pass.setVertexBuffer(0, mesh.vbo);
      pass.setIndexBuffer(mesh.ibo, 'uint32');
      pass.draw(mesh.indexCount, I.pane.count);
    }

    // 4. smoke / dust (alpha)
    if (F.parts.count > 0) {
      pass.setPipeline(this.pPartAlpha);
      pass.setBindGroup(0, this.bgPartAlpha[0]);
      pass.setBindGroup(1, this.bgPartAlpha[1]);
      pass.draw(6, F.parts.count);
      // 5. additive (sparks/fire/glow/rings/flashes)
      pass.setPipeline(this.pPartAdd);
      pass.setBindGroup(0, this.bgPartAdd[0]);
      pass.setBindGroup(1, this.bgPartAdd[1]);
      pass.draw(6, F.parts.count);
    }

    pass.end();
  }
}