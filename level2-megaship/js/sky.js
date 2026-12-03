// ============ sky.js — shared WGSL chunks + fullscreen sky shader ============
// Procedural: starfield, milky way, sun, procedural Earth (continents, clouds,
// night lights, atmosphere rim), re-entry plasma streaks, atmosphere haze.
// No textures — everything is hashed noise.

export const FRAME_GLSL = /* wgsl */`
struct Frame {
  viewProj    : mat4x4<f32>,
  invViewProj : mat4x4<f32>,
  camPos      : vec4<f32>,   // xyz, w = time
  camRight    : vec4<f32>,   // xyz, w = heat
  camUp       : vec4<f32>,   // xyz, w = gforce
  camFwd      : vec4<f32>,   // xyz, w = shake
  p0          : vec4<f32>,   // atmo, fogDensity, plasma, gravity
  p1          : vec4<f32>,   // earthDist, earthR, sunI, integrity
  earthPos    : vec4<f32>,   // xyz, w = earthSpin
  sunDir      : vec4<f32>,   // xyz, w = unused
  shipQuat    : vec4<f32>,   // ship attitude (world = rot(shipQuat, local))
  shipVel     : vec4<f32>,   // xyz = ram direction (normalized), w = phase
  misc        : vec4<f32>,   // x = alarmLevel, y = cycleT, z = redAlert, w = unused
};
@group(0) @binding(0) var<uniform> frame : Frame;

fn rotQuat(q : vec4<f32>, v : vec3<f32>) -> vec3<f32> {
  let t = 2.0 * cross(q.xyz, v);
  return v + q.w * t + cross(q.xyz, t);
}
fn hash13(p3 : vec3<f32>) -> f32 {
  var q = fract(p3 * 0.1031);
  q = q + vec3<f32>(dot(q, q.yzx + 33.33));
  return fract((q.x + q.y) * q.z);
}
fn vnoise(p : vec3<f32>) -> f32 {
  let i = floor(p); let f = fract(p);
  let u = f * f * (3.0 - 2.0 * f);
  let n000 = hash13(i);
  let n100 = hash13(i + vec3<f32>(1,0,0));
  let n010 = hash13(i + vec3<f32>(0,1,0));
  let n110 = hash13(i + vec3<f32>(1,1,0));
  let n001 = hash13(i + vec3<f32>(0,0,1));
  let n101 = hash13(i + vec3<f32>(1,0,1));
  let n011 = hash13(i + vec3<f32>(0,1,1));
  let n111 = hash13(i + vec3<f32>(1,1,1));
  let nx00 = mix(n000, n100, u.x); let nx10 = mix(n010, n110, u.x);
  let nx01 = mix(n001, n101, u.x); let nx11 = mix(n011, n111, u.x);
  let nxy0 = mix(nx00, nx10, u.y); let nxy1 = mix(nx01, nx11, u.y);
  return mix(nxy0, nxy1, u.z);
}
fn fbm(p : vec3<f32>) -> f32 {
  var s = 0.0; var a = 0.5; var q = p;
  for (var i = 0; i < 4; i = i + 1) { s += a * vnoise(q); q = q * 2.07 + 11.3; a *= 0.5; }
  return s;
}
fn gamma(c : vec3<f32>) -> vec3<f32> { return pow(max(c, vec3<f32>(0.0)), vec3<f32>(1.0/2.2)); }
`;

// point-light declaration — only lit shaders include this (group1 stays free for particles elsewhere)
export const LIGHTS_GLSL = /* wgsl */`
struct Light { p : vec4<f32>, c : vec4<f32> };  // p: xyz pos ; c: rgb color, w intensity
@group(1) @binding(0) var<storage, read> lights : array<Light>;
`;

export const SKY_VS = /* wgsl */`
${FRAME_GLSL}
@vertex fn vsMain(@builtin(vertex_index) vid : u32) -> @builtin(position) vec4<f32> {
  let x = select(-1.0, 3.0, vid == 1u);
  let y = select(-1.0, 3.0, vid == 2u);
  return vec4<f32>(x, y, 0.999999, 1.0);
}
`;

const SKY_FS_DEPS = /* wgsl */`
fn starLayer(dir : vec3<f32>, scale : f32, t : f32, seed : f32) -> vec3<f32> {
  let s = dir * scale;
  let id = floor(s);
  let f = fract(s) - 0.5;
  let h = hash13(id + vec3<f32>(seed));
  if (h < 0.977) { return vec3<f32>(0.0); }
  let d = length(f);
  let tw = 0.65 + 0.35 * sin(t * (1.5 + h * 40.0) + h * 240.0);
  let b = (h - 0.977) / 0.023;
  let tint = mix(vec3<f32>(0.75, 0.82, 1.0), vec3<f32>(1.0, 0.88, 0.72), fract(h * 91.7));
  return tint * smoothstep(0.14, 0.0, d) * b * tw;
}
fn earthSurface(n : vec3<f32>, V : vec3<f32>, sun : vec3<f32>, t : f32, spin : f32, detail : f32, heat : f32) -> vec3<f32> {
  let cs = cos(spin); let ss = sin(spin);
  let np = vec3<f32>(cs * n.x + ss * n.z, n.y, -ss * n.x + cs * n.z);
  let sp = np * 2.7;
  let h = fbm(sp + vec3<f32>(11.3, 3.7, 7.1)) + 0.55 * fbm(sp * 2.3 + 4.2);
  let land = smoothstep(0.66, 0.72, h);
  var ocean = mix(vec3<f32>(0.015, 0.07, 0.20), vec3<f32>(0.04, 0.17, 0.38), fbm(sp * 3.1));
  var ground = mix(vec3<f32>(0.13, 0.26, 0.10), vec3<f32>(0.36, 0.30, 0.14), fbm(sp * 3.7 + 7.0));
  ground = mix(ground, vec3<f32>(0.48, 0.42, 0.26), smoothstep(0.58, 0.82, fbm(sp * 2.1 + 3.0)));
  if (detail > 0.01) {
    ground = ground * (0.72 + 0.62 * fbm(np * 24.0));
    ocean = ocean * (0.82 + 0.44 * fbm(np * 18.0));
  }
  var surf = mix(ocean, ground, land);
  let ice = smoothstep(0.80, 0.90, abs(np.y) + 0.09 * fbm(sp * 5.0));
  surf = mix(surf, vec3<f32>(0.88, 0.92, 0.97), ice);
  var cl = fbm(np * 4.6 + vec3<f32>(t * 0.006, 0.0, t * 0.003) + vec3<f32>(fbm(np * 2.2) * 2.4));
  cl = smoothstep(0.50, 0.74, cl);
  if (detail > 0.01) {
    let cl2 = fbm(np * 14.0 + vec3<f32>(t * 0.02, 0, 0));
    cl = clamp(cl + (cl2 - 0.5) * 0.5 * detail, 0.0, 1.0);
  }
  let day = dot(np, sun);
  let lit = smoothstep(-0.14, 0.28, day);
  var col = surf * (0.045 + 1.35 * max(day, 0.0));
  let cities = land * (1.0 - lit) * smoothstep(0.62, 0.78, fbm(sp * 8.5)) * (1.0 - cl * 0.85);
  col += vec3<f32>(1.0, 0.72, 0.38) * cities * 0.55;
  col = mix(col, vec3<f32>(1.0) * (0.07 + 1.15 * max(day, 0.0)), cl * 0.88);
  let R = reflect(-sun, np);
  let spec = pow(max(dot(R, V), 0.0), 28.0);
  col += vec3<f32>(1.0, 0.95, 0.8) * spec * (1.0 - land) * lit * 0.35;
  col += vec3<f32>(0.9, 0.35, 0.12) * (1.0 - smoothstep(0.0, 0.35, abs(day))) * 0.25;
  col += vec3<f32>(1.0, 0.30, 0.06) * heat * 0.5 * (0.4 + 0.6 * cl) * smoothstep(-0.2, 0.6, day);
  return col;
}
`;

// Real sky fragment shader — resolution baked in (rebuilt on resize).
export function skyFS(resX, resY) {
  return /* wgsl */`
${FRAME_GLSL}
${SKY_FS_DEPS}
@fragment fn fsMain(@builtin(position) frag : vec4<f32>) -> @location(0) vec4<f32> {
  let res = vec2<f32>(${resX.toFixed(1)}, ${resY.toFixed(1)});
  var ndc = (frag.xy / res) * 2.0 - 1.0;
  ndc.y = -ndc.y;
  let p4 = frame.invViewProj * vec4<f32>(ndc, 1.0, 1.0);
  let dir = normalize(p4.xyz / p4.w - frame.camPos.xyz);
  let t = frame.camPos.w;
  let atmo = frame.p0.x;
  let plasma = frame.p0.z;
  let heat = frame.camRight.w;
  let time = t;

  var col = vec3<f32>(0.0);

  // ---- stars + milky way + nebula (fade with atmosphere)
  let spaceVis = clamp(1.0 - atmo * 1.15, 0.0, 1.0);
  if (spaceVis > 0.01) {
    col += starLayer(dir, 150.0, time, 3.1) * 0.9 * spaceVis;
    col += starLayer(dir, 320.0, time, 17.7) * 0.55 * spaceVis;
    col += starLayer(dir, 620.0, time, 41.3) * 0.3 * spaceVis;
    let band = exp(-pow(dot(dir, normalize(vec3<f32>(0.34, 0.78, -0.24))) * 3.0, 2.0));
    col += vec3<f32>(0.14, 0.15, 0.22) * band * fbm(dir * 6.0) * 0.9 * spaceVis;
    col += vec3<f32>(0.16, 0.08, 0.22) * fbm(dir * 2.2 + 5.0) * 0.06 * spaceVis;
  }

  // ---- sun
  let sun = normalize(frame.sunDir.xyz);
  let sd = max(dot(dir, sun), 0.0);
  col += vec3<f32>(1.0, 0.96, 0.88) * (pow(sd, 4000.0) * 40.0 + pow(sd, 120.0) * 0.6 + pow(sd, 9.0) * 0.05) * (1.0 - atmo * 0.55);

  // ---- earth + atmosphere
  let C = frame.earthPos.xyz;
  let R = frame.p1.y;
  let earthDirN = normalize(C);
  let oc = frame.camPos.xyz - C;
  let b = dot(oc, dir);
  let c = dot(oc, oc) - R * R;
  let disc = b * b - c;
  let detail = smoothstep(14000.0, 3800.0, frame.p1.x);
  if (disc > 0.0) {
    let tH = -b - sqrt(disc);
    if (tH > 0.0) {
      let hp = frame.camPos.xyz + dir * tH;
      let n = normalize(hp - C);
      let V = normalize(frame.camPos.xyz - hp);
      let surf = earthSurface(n, V, sun, time, frame.earthPos.w, detail, heat);
      let rim = pow(1.0 - max(dot(n, -dir), 0.0), 3.2);
      let day = max(dot(n, sun), 0.0);
      let rimCol = mix(vec3<f32>(0.28, 0.52, 1.0), vec3<f32>(1.0, 0.42, 0.14), clamp(heat * 1.4, 0.0, 1.0));
      col = surf + rimCol * rim * (0.22 + 1.15 * day) * (0.6 + atmo * 0.8);
      col += rimCol * pow(rim, 5.0) * 0.8;
    }
  }
  // atmosphere glow around the limb (also for near-miss rays)
  let tca = max(-b, 0.0);
  let dmin = length(oc + dir * tca);
  let hGlow = max(dmin - R, 0.0) / max(R, 1.0);
  let glow = exp(-hGlow * 26.0);
  let glowCol = mix(vec3<f32>(0.3, 0.55, 1.0), vec3<f32>(1.0, 0.4, 0.12), clamp(heat, 0.0, 1.0));
  col += glowCol * glow * (0.35 + atmo * 1.6 + heat * 1.2);

  // ---- atmosphere haze sky
  if (atmo > 0.005) {
    let upDir = dot(dir, -earthDirN);
    let skyBase = mix(vec3<f32>(0.30, 0.48, 0.85), vec3<f32>(0.015, 0.03, 0.07), smoothstep(-0.25, 0.55, upDir));
    let velN = normalize(frame.shipVel.xyz + vec3<f32>(0.0001));
    let ram = max(dot(dir, velN), 0.0);
    let haze = skyBase * atmo * 0.85;
    let ramGlow = vec3<f32>(1.0, 0.42, 0.13) * pow(ram, 3.0) * plasma * 1.7;
    col = mix(col, col * 0.25 + haze + ramGlow, clamp(atmo, 0.0, 1.0));
    if (plasma > 0.01) {
      let sideN = normalize(cross(velN, vec3<f32>(0, 1, 0)) + vec3<f32>(0.0001));
      let upN = normalize(cross(sideN, velN));
      let a = dot(dir, velN);
      let sN = fbm(vec3<f32>(dot(dir, sideN) * 30.0, dot(dir, upN) * 30.0, a * 3.0 - time * 8.0));
      let sN2 = fbm(vec3<f32>(dot(dir, sideN) * 90.0, dot(dir, upN) * 90.0, a * 9.0 - time * 16.0));
      let streak = (sN * 0.7 + sN2 * 0.5) * smoothstep(-0.1, 0.75, a + 0.25);
      col += mix(vec3<f32>(1.0, 0.55, 0.2), vec3<f32>(1.0, 0.9, 0.6), sN2) * streak * plasma * 1.15;
    }
    col = mix(col, col * vec3<f32>(1.25, 0.72, 0.5) + vec3<f32>(0.10, 0.035, 0.01), heat * 0.65);
  }

  // ---- breakup alarm glow
  col += vec3<f32>(0.5, 0.06, 0.02) * frame.misc.x * 0.10 * (0.5 + 0.5 * sin(time * 9.0));

  col = col / (1.0 + col * 0.55);
  return vec4<f32>(gamma(col), 1.0);
}
`;
}