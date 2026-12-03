// ---------------------------------------------------------------------------
// shaders.js — all WGSL for the scene.
//
// Modules:
//   scene   — standard PBR meshes (bridge buckets) + instanced variant (cars/trees)
//   shadow  — depth-only cast pass (matches the sway deformation)
//   sky     — fullscreen gradient + sun + fbm clouds
//   terrain — procedural rock/grass/sand shading
//   water   — animated waves, fresnel sky reflection, shoreline foam
//             (uses the SAME terrain height function the mesh was built from)
//
// {GAMMA} is substituted at runtime: 2.2 for bgra8unorm, 1.0 for *-srgb.
// ---------------------------------------------------------------------------

import { terrainHeightWGSL } from './terrainField.js';

// --- shared chunks ----------------------------------------------------------

const CHUNK_GLOBALS = /* wgsl */ `
struct Globals {
  viewProj: mat4x4f,
  invViewProj: mat4x4f,
  camPos: vec4f,        // xyz
  sunDir: vec4f,        // xyz, toward sun
  sunColor: vec4f,      // rgb, w = intensity
  zenith: vec4f,        // rgb
  horizon: vec4f,       // rgb
  fogColor: vec4f,      // rgb, w = density
  ambientTop: vec4f,    // rgb
  ambientBottom: vec4f, // rgb
  shadowVP: mat4x4f,
  sway: vec4f,          // time, env, deckY, pin
  extra: vec4f,         // shadowTexel, exposure
};
@group(0) @binding(0) var<uniform> G: Globals;
`;

// texture bindings live in their own chunk: the depth-only shadow pass must NOT
// declare/sample them (it renders INTO that texture).
const CHUNK_GLOBALS_TEX = /* wgsl */ `
@group(0) @binding(1) var tShadow: texture_depth_2d;
@group(0) @binding(2) var sShadow: sampler_comparison;
`;

const CHUNK_MATERIAL = /* wgsl */ `
struct Material {
  albedo: vec4f,   // rgb (linear)
  emissive: vec4f, // rgb (linear, HDR), w = blink flag
  params: vec4f,   // roughness, metallic, useVertexColor, isCable
  params2: vec4f,  // useInstanceColor
};
@group(1) @binding(0) var<uniform> M: Material;
`;

const CHUNK_NOISE = /* wgsl */ `
const PI: f32 = 3.14159265358979;

fn hash21(p: vec2f) -> f32 {
  var p3 = fract(vec3f(p.x, p.y, p.x) * 0.1031);
  p3 = p3 + vec3f(dot(p3, p3.yzx + 33.33));
  return fract((p3.x + p3.y) * p3.z);
}

fn vnoise(p: vec2f) -> f32 {
  let i = floor(p);
  let f = fract(p);
  let u = f * f * (3.0 - 2.0 * f);
  let a = hash21(i);
  let b = hash21(i + vec2f(1.0, 0.0));
  let c = hash21(i + vec2f(0.0, 1.0));
  let d = hash21(i + vec2f(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

fn fbm(p: vec2f) -> f32 {
  var s = 0.0;
  var a = 0.5;
  var q = p;
  for (var i = 0; i < 4; i++) {
    s += a * vnoise(q);
    q = q * 2.03 + vec2f(17.3, 9.1);
    a *= 0.5;
  }
  return s;
}
`;

const CHUNK_SWAY = /* wgsl */ `
// Mirrors src/sway.js EXACTLY — keep the two in sync.
fn swayDeform(pIn: vec3f, deckY: f32, pin: f32, t: f32, env: f32, isCable: f32) -> vec3f {
  let u = clamp((pIn.x + pin) / (2.0 * pin), 0.0, 1.0);
  let p1 = sin(PI * u);
  let p2 = sin(2.0 * PI * u);
  var Z = env * (0.85 * sin(0.31 * t + 0.7) * p1 + 0.34 * sin(0.53 * t + 2.1) * p2)
        + env * 0.06 * sin(pIn.x * 0.008 + 1.9 * t);
  var Y = env * (0.42 * sin(0.23 * t + 1.3) * p1 + 0.18 * sin(0.41 * t) * p2);
  let T = env * (0.0085 * sin(0.47 * t + 0.4) * p1 + 0.0035 * sin(0.83 * t + 2.6) * p2);
  var p = pIn;
  p.z = p.z + Z;
  p.y = p.y + Y;
  let dy0 = pIn.y - deckY;
  let w = 1.0 - smoothstep(5.0, 16.0, abs(dy0));
  p.y = p.y - T * w * pIn.z;
  p.z = p.z + T * w * dy0;
  if isCable > 0.5 {
    p.y = p.y + env * (0.55 * sin(1.9 * t + pIn.x * 0.013) * p1
                     + 0.22 * sin(3.1 * t + pIn.x * 0.031) * p2);
  }
  return p;
}
`;

const CHUNK_TERRAIN_HEIGHT = terrainHeightWGSL();

const CHUNK_SKY = /* wgsl */ `
fn skyBase(dir: vec3f) -> vec3f {
  let up = dir.y;
  var colr: vec3f;
  if up >= 0.0 {
    colr = mix(G.horizon.rgb, G.zenith.rgb, pow(up, 0.42));
  } else {
    colr = mix(G.horizon.rgb, G.fogColor.rgb * 0.85, smoothstep(0.0, -0.18, up));
  }
  let sd = max(dot(dir, G.sunDir.xyz), 0.0);
  colr = colr + G.sunColor.rgb * (pow(sd, 900.0) * 2.0 + pow(sd, 14.0) * 0.26)
         * smoothstep(-0.06, 0.02, up);
  colr = colr + vec3f(1.0, 0.96, 0.88) * smoothstep(0.99990, 0.999965, sd) * 26.0;
  if up > 0.015 {
    let tPlane = (950.0 - G.camPos.y) / max(up, 0.015);
    let pc = (G.camPos.xyz + dir * tPlane).xz;
    let q = pc * 0.00026 + vec2f(G.sway.x * 0.0035, G.sway.x * 0.0012);
    let f = fbm(q);
    let cover = smoothstep(0.52, 0.70, f);
    let fade = smoothstep(0.015, 0.14, up);
    let lit = G.sunColor.rgb * 0.75 + G.ambientTop.rgb * 1.15 + vec3f(0.06);
    let dark = G.ambientTop.rgb * 0.75 + G.horizon.rgb * 0.30;
    let cc = mix(dark, lit, smoothstep(0.42, 0.72, f + pow(sd, 6.0) * 0.18));
    colr = mix(colr, cc, cover * fade * 0.88);
  }
  return colr;
}
`;

const CHUNK_LIGHT = /* wgsl */ `
fn shadowFactor(P: vec3f, N: vec3f) -> f32 {
  let sp = G.shadowVP * vec4f(P + N * 1.7, 1.0);
  let co = sp.xyz * (1.0 / sp.w) * 0.5 + 0.5;
  let inside = select(0.0, 1.0,
    co.x >= 0.001 && co.x <= 0.999 && co.y >= 0.001 && co.y <= 0.999 &&
    co.z >= 0.0 && co.z <= 0.9995);
  let cu = clamp(co.xy, vec2f(0.002), vec2f(0.998));
  let tx = G.extra.x;
  var sum = 0.0;
  for (var j = -1; j <= 1; j++) {
    for (var i = -1; i <= 1; i++) {
      sum += textureSampleCompare(tShadow, sShadow, cu + vec2f(f32(i), f32(j)) * tx, co.z);
    }
  }
  return mix(1.0, sum * (1.0 / 9.0), inside);
}

fn pbrShade(P: vec3f, N: vec3f, V: vec3f, albedo: vec3f, rough: f32, metal: f32, emissive: vec3f) -> vec3f {
  let L = G.sunDir.xyz;
  let sh = shadowFactor(P, N);
  let sunRad = G.sunColor.rgb * G.sunColor.w;
  let ndl = max(dot(N, L), 0.0);
  var colr = vec3f(0.0);
  if ndl > 0.0 {
    let Hv = normalize(V + L);
    let ndh = max(dot(N, Hv), 0.0);
    let ndv = max(dot(N, V), 0.0001);
    let vdh = max(dot(V, Hv), 0.0);
    let a = clamp(rough * rough, 0.002, 1.0);
    let a2 = a * a;
    let den = ndh * ndh * (a2 - 1.0) + 1.0;
    let D = a2 / (PI * den * den + 0.0000001);
    let Vis = 0.5 / (mix(2.0 * ndl * ndv, ndl + ndv, a) + 0.0000001);
    let F0 = mix(vec3f(0.04), albedo, metal);
    let F = F0 + (vec3f(1.0) - F0) * pow(1.0 - vdh, 5.0);
    let spec = D * Vis * F;
    let diff = albedo * (1.0 - metal) * (1.0 / PI);
    colr = colr + (diff * (1.0 - F) + spec) * sunRad * ndl * sh;
  }
  let up = 0.5 + 0.5 * N.y;
  let irr = mix(G.ambientBottom.rgb, G.ambientTop.rgb, up);
  colr = colr + albedo * (1.0 - metal) * irr;
  colr = colr + emissive;
  return colr;
}

fn applyFog(colr: vec3f, P: vec3f) -> vec3f {
  let d = length(G.camPos.xyz - P);
  let f = 1.0 - exp(-pow(d * G.fogColor.w, 2.0));
  return mix(colr, G.fogColor.rgb, clamp(f, 0.0, 1.0));
}

fn acesF(x: vec3f) -> vec3f {
  let a = 2.51; let b = 0.03; let c = 2.43; let d = 0.59; let e = 0.14;
  return clamp((x * (a * x + vec3f(b))) / (x * (c * x + vec3f(d)) + vec3f(e)), vec3f(0.0), vec3f(1.0));
}

fn finishColor(colr: vec3f) -> vec3f {
  let mapped = acesF(colr * G.extra.y);
  return pow(mapped, vec3f(1.0 / {GAMMA}));
}
`;

// --- scene module -----------------------------------------------------------

const SCENE_SRC = /* wgsl */ `
${CHUNK_GLOBALS}
${CHUNK_GLOBALS_TEX}
${CHUNK_MATERIAL}
${CHUNK_NOISE}
${CHUNK_SWAY}
${CHUNK_LIGHT}

struct VSOut {
  @builtin(position) clip: vec4f,
  @location(0) world: vec3f,
  @location(1) normal: vec3f,
  @location(2) color: vec4f,
  @location(3) inst: vec4f,
};

@vertex
fn vsMain(
  @location(0) pos: vec3f,
  @location(1) nrm: vec3f,
  @location(2) vc: vec4f,
) -> VSOut {
  var o: VSOut;
  let wp = swayDeform(pos, G.sway.z, G.sway.w, G.sway.x, G.sway.y, M.params.w);
  o.clip = G.viewProj * vec4f(wp, 1.0);
  o.world = wp;
  o.normal = nrm;
  o.color = vc;
  o.inst = vec4f(1.0, 1.0, 1.0, 0.0);
  return o;
}

@vertex
fn vsInst(
  @location(0) pos: vec3f,
  @location(1) nrm: vec3f,
  @location(2) vc: vec4f,
  @location(3) m0: vec4f,
  @location(4) m1: vec4f,
  @location(5) m2: vec4f,
  @location(6) m3: vec4f,
  @location(7) ic: vec4f,
) -> VSOut {
  var o: VSOut;
  let model = mat4x4f(m0, m1, m2, m3);
  let wp0 = (model * vec4f(pos, 1.0)).xyz;
  let wp = swayDeform(wp0, G.sway.z, G.sway.w, G.sway.x, G.sway.y, 0.0);
  o.clip = G.viewProj * vec4f(wp, 1.0);
  o.world = wp;
  o.normal = (model * vec4f(nrm, 0.0)).xyz;
  o.color = vc;
  o.inst = ic;
  return o;
}

struct FSIn {
  @location(0) world: vec3f,
  @location(1) normal: vec3f,
  @location(2) color: vec4f,
  @location(3) inst: vec4f,
  @builtin(front_facing) facing: bool,
};

@fragment
fn fsMain(v: FSIn) -> @location(0) vec4f {
  var N = normalize(v.normal);
  if !v.facing { N = -N; }
  let P = v.world;
  let V = normalize(G.camPos.xyz - P);

  var albedo = M.albedo.rgb;
  var emissive = vec3f(0.0);
  let vc = v.color;
  if M.params.z > 0.5 {
    albedo = albedo * vc.rgb;
    if vc.a > 1.5 {
      emissive = vc.rgb * M.emissive.rgb;
      if M.emissive.w > 0.5 {
        let blink = 0.22 + 0.78 * pow(max(sin(G.sway.x * 2.1 + P.x * 0.004), 0.0), 6.0);
        emissive = emissive * blink;
      }
    } else if vc.a > 0.5 && M.params2.x > 0.5 {
      albedo = albedo * v.inst.rgb;
    }
  }

  let rough = clamp(M.params.x, 0.045, 1.0);
  let colr = pbrShade(P, N, V, albedo, rough, M.params.y, emissive);
  return vec4f(finishColor(applyFog(colr, P)), 1.0);
}
`;

// --- shadow module ----------------------------------------------------------

const SHADOW_SRC = /* wgsl */ `
${CHUNK_GLOBALS}
${CHUNK_MATERIAL}
${CHUNK_NOISE}
${CHUNK_SWAY}

@vertex
fn vsShadow(
  @location(0) pos: vec3f,
  @location(1) nrm: vec3f,
  @location(2) vc: vec4f,
) -> @builtin(position) vec4f {
  let wp = swayDeform(pos, G.sway.z, G.sway.w, G.sway.x, G.sway.y, M.params.w);
  return G.shadowVP * vec4f(wp, 1.0);
}

@vertex
fn vsShadowInst(
  @location(0) pos: vec3f,
  @location(1) nrm: vec3f,
  @location(2) vc: vec4f,
  @location(3) m0: vec4f,
  @location(4) m1: vec4f,
  @location(5) m2: vec4f,
  @location(6) m3: vec4f,
  @location(7) ic: vec4f,
) -> @builtin(position) vec4f {
  let model = mat4x4f(m0, m1, m2, m3);
  let wp0 = (model * vec4f(pos, 1.0)).xyz;
  let wp = swayDeform(wp0, G.sway.z, G.sway.w, G.sway.x, G.sway.y, 0.0);
  return G.shadowVP * vec4f(wp, 1.0);
}
`;

// --- sky module -------------------------------------------------------------

const SKY_SRC = /* wgsl */ `
${CHUNK_GLOBALS}
${CHUNK_GLOBALS_TEX}
${CHUNK_NOISE}
${CHUNK_SKY}
${CHUNK_LIGHT}

struct SkyOut {
  @builtin(position) clip: vec4f,
  @location(0) ndc: vec2f,
};

@vertex
fn vsSky(@builtin(vertex_index) vid: u32) -> SkyOut {
  var o: SkyOut;
  let xs = array<vec2f, 3>(vec2f(-1.0, -1.0), vec2f(3.0, -1.0), vec2f(-1.0, 3.0));
  let p = xs[vid];
  o.clip = vec4f(p, 1.0, 1.0);
  o.ndc = p;
  return o;
}

struct SkyIn {
  @location(0) ndc: vec2f,
};

@fragment
fn fsSky(v: SkyIn) -> @location(0) vec4f {
  let pw = G.invViewProj * vec4f(v.ndc, 1.0, 1.0);
  let dir = normalize(pw.xyz / pw.w - G.camPos.xyz);
  return vec4f(finishColor(skyBase(dir)), 1.0);
}
`;

// --- terrain module -----------------------------------------------------------

const TERRAIN_SRC = /* wgsl */ `
${CHUNK_GLOBALS}
${CHUNK_GLOBALS_TEX}
${CHUNK_NOISE}
${CHUNK_LIGHT}

struct TOut {
  @builtin(position) clip: vec4f,
  @location(0) world: vec3f,
  @location(1) normal: vec3f,
};

@vertex
fn vsTerrain(
  @location(0) pos: vec3f,
  @location(1) nrm: vec3f,
  @location(2) vc: vec4f,
) -> TOut {
  var o: TOut;
  o.clip = G.viewProj * vec4f(pos, 1.0);
  o.world = pos;
  o.normal = nrm;
  return o;
}

struct TIn {
  @location(0) world: vec3f,
  @location(1) normal: vec3f,
  @builtin(front_facing) facing: bool,
};

@fragment
fn fsTerrain(v: TIn) -> @location(0) vec4f {
  var N = normalize(v.normal);
  if !v.facing { N = -N; }
  let P = v.world;
  let V = normalize(G.camPos.xyz - P);

  let n1 = fbm(P.xz * 0.011);
  let n2 = vnoise(P.xz * 0.33);
  let slope = 1.0 - N.y;

  var rockAmt = smoothstep(0.26, 0.52, slope)
              + smoothstep(240.0, 340.0, P.y) * 0.55
              + smoothstep(150.0, 280.0, P.y) * 0.25;
  rockAmt = clamp(rockAmt + (n1 - 0.5) * 0.3, 0.0, 1.0);
  let mottle = 0.72 + 0.55 * n2;

  var colr = mix(vec3f(0.050, 0.080, 0.030), vec3f(0.092, 0.086, 0.040), smoothstep(0.42, 0.72, n1));
  colr = mix(colr, vec3f(0.105, 0.092, 0.076) * mottle, rockAmt);
  colr = mix(colr, vec3f(0.150, 0.140, 0.125), smoothstep(0.55, 0.80, slope) * 0.5);

  let shore = smoothstep(6.5, 1.0, P.y) * smoothstep(0.60, 0.28, slope);
  colr = mix(colr, vec3f(0.155, 0.135, 0.095) * (0.80 + 0.40 * n2), shore);
  colr = colr * mix(1.0, 0.42, smoothstep(1.8, 0.1, P.y));
  colr = colr * mix(0.55, 1.0, smoothstep(-6.0, 0.5, P.y));

  let lit = pbrShade(P, N, V, colr, 0.94, 0.0, vec3f(0.0));
  return vec4f(finishColor(applyFog(lit, P)), 1.0);
}
`;

// --- water module -------------------------------------------------------------

const WATER_SRC = /* wgsl */ `
${CHUNK_GLOBALS}
${CHUNK_GLOBALS_TEX}
${CHUNK_NOISE}
${CHUNK_SKY}
${CHUNK_TERRAIN_HEIGHT}
${CHUNK_LIGHT}

struct WOut {
  @builtin(position) clip: vec4f,
  @location(0) world: vec3f,
};

@vertex
fn vsWater(
  @location(0) pos: vec3f,
  @location(1) nrm: vec3f,
  @location(2) vc: vec4f,
) -> WOut {
  var o: WOut;
  o.clip = G.viewProj * vec4f(pos, 1.0);
  o.world = pos;
  return o;
}

@fragment
fn fsWater(v: WOut) -> @location(0) vec4f {
  let P = v.world;
  let V = normalize(G.camPos.xyz - P);
  let dist = length(G.camPos.xyz - P);
  let t = G.sway.x;
  let att = 1.0 / (1.0 + dist * 0.0030);

  var grad = vec2f(0.0);
  grad = grad + 0.55 * 0.021 * cos(dot(vec2f(0.94, 0.34), P.xz) * 0.021 + t * 1.1) * vec2f(0.94, 0.34);
  grad = grad + 0.34 * 0.034 * cos(dot(vec2f(-0.52, 0.85), P.xz) * 0.034 + t * 1.5) * vec2f(-0.52, 0.85);
  grad = grad + 0.70 * 0.0125 * cos(dot(vec2f(0.28, -0.96), P.xz) * 0.0125 + t * 0.8) * vec2f(0.28, -0.96);
  grad = grad + 0.16 * 0.055 * cos(dot(vec2f(-0.87, -0.50), P.xz) * 0.055 + t * 2.2) * vec2f(-0.87, -0.50);
  grad = grad + 0.07 * 0.110 * cos(dot(vec2f(0.60, 0.80), P.xz) * 0.110 + t * 3.1) * vec2f(0.60, 0.80);
  grad = grad * (att * 1.6);
  let rp = P.xz * 0.5 + vec2f(t * 0.8, -t * 0.6);
  grad = grad + (vec2f(vnoise(rp), vnoise(rp + vec2f(37.2, 11.7))) - vec2f(0.5)) * 0.05 * att;
  let N = normalize(vec3f(-grad.x, 1.0, -grad.y));

  let ht = terrainHeight(P.x, P.z);
  let depth = max(-ht, 0.0);
  var base = mix(vec3f(0.008, 0.024, 0.038), vec3f(0.020, 0.075, 0.085), smoothstep(15.0, 0.4, depth));
  let bed = mix(vec3f(0.028, 0.048, 0.038), vec3f(0.085, 0.075, 0.050), vnoise(P.xz * 0.05));
  base = mix(bed, base, smoothstep(0.15, 2.0, depth));

  let foamN = fbm(P.xz * 0.22 + vec2f(t * 0.30, t * 0.21));
  let band = smoothstep(1.9, 0.0, abs(ht - 0.22));
  let foam = clamp(band * smoothstep(0.38, 0.72, foamN + 0.22 * sin(t * 1.4 + P.x * 0.04 + P.z * 0.03)), 0.0, 0.88);
  base = mix(base, vec3f(0.50, 0.53, 0.53), foam);
  base = base + G.ambientTop.rgb * 0.10;

  let reflDir = reflect(-V, N);
  let refl = skyBase(reflDir);
  let fres = 0.02 + 0.98 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
  let sh = shadowFactor(P, vec3f(0.0, 1.0, 1.0));
  let Hv = normalize(V + G.sunDir.xyz);
  let spec = pow(max(dot(N, Hv), 0.0), 420.0) * G.sunColor.rgb * G.sunColor.w * sh * 1.4;

  let colr = mix(base + spec, refl, clamp(fres * 0.92, 0.0, 1.0));
  return vec4f(finishColor(applyFog(colr, P)), 1.0);
}
`;

// ---------------------------------------------------------------------------

export function buildShaderSources(gammaPow) {
  const sub = (s) => s.replace(/\{GAMMA\}/g, String(gammaPow));
  return {
    scene: sub(SCENE_SRC),
    shadow: sub(SHADOW_SRC),
    sky: sub(SKY_SRC),
    terrain: sub(TERRAIN_SRC),
    water: sub(WATER_SRC),
  };
}

// byte size of the uniforms blocks (must match WGSL structs)
export const GLOBALS_BYTES = 88 * 4;    // 352
export const MATERIAL_BYTES = 64;
export const INSTANCE_STRIDE = 80;      // mat4 + vec4
export const INSTANCE_FLOATS = 20;
export const MESH_STRIDE = 40;          // pos3 + nrm3 + col4