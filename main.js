import { plantMarsh } from "./vegetation.js";
import { marsh } from "./marsh.js";
import * as T from "three";
import { createNoise2D } from "simplex-noise";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
const seed =
  Number(new URLSearchParams(location.search).get("seed")) ||
  crypto.getRandomValues(new Uint32Array(1))[0];
let state = seed;
function rand() {
  state = (Math.imul(1664525, state) + 1013904223) >>> 0;
  return state / 4294967296;
}
const n = createNoise2D(rand),
  V = (...a) => new T.Vector3(...a),
  C = (x) => new T.Color(x),
  { sin, cos, PI } = Math,
  tau = PI * 2;
const scene = new T.Scene(),
  cam = new T.PerspectiveCamera(64, 1, 0.06, 155),
  renderer = new T.WebGLRenderer({ antialias: true });
document.body.append(renderer.domElement);
onresize = () => {
  cam.aspect = innerWidth / innerHeight;
  cam.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
};
onresize();
scene.background = C(0x738964);
scene.fog = new T.FogExp2(0x475e43, 0.039);
function add(o, x = 0, y = 0, z = 0) {
  scene.add(o);
  o.position.set(x, y, z);
  return o;
}
function mesh(g, m, ...p) {
  return add(new T.Mesh(g, m), ...p);
}
const hemi = add(new T.HemisphereLight(0xbacaa4, 0x34452b, 1)),
  sun = add(new T.DirectionalLight(0xffefba, 1.6), -12, 17, -7),
  core = add(new T.PointLight(0xbbff85, 89, 24), 0, 3, -6);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFShadowMap;
scene.add(sun.target);
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;
sun.castShadow = true;
Object.assign(sun.shadow.camera, {
  left: -58,
  right: 58,
  top: 58,
  bottom: -58,
  far: 180,
});
sun.shadow.camera.updateProjectionMatrix();
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.normalBias = 0.045;
function texture(size, fn) {
  let d = new Uint8Array(size * size * 4);
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++)
      d.set(fn(i / size, j / size), 4 * (j * size + i));
  let t = new T.DataTexture(d, size, size);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.magFilter = T.LinearFilter;
  t.minFilter = T.LinearMipMapLinearFilter;
  t.generateMipmaps = t.needsUpdate = true;
  return t;
}
const bark = texture(512, (u, v) => {
  let x = u + 0.025 * n(u * 8, v * 4) + 0.006 * n(u * 36, v * 15),
    a = n(x * 32, v * 4),
    m = Math.max(0, n(u * 6, v * 7) + 0.32 * n(u * 44, v * 44)),
    k = Math.max(
      5,
      48 +
        24 * a +
        19 * n(x * 90, v * 12) +
        13 * n(x * 230, v * 36) +
        rand() * 16 -
        32 * Math.exp(-30 * a * a),
    );
  return [k + m * 19, k * 0.9 + m * 48, k * 0.62 + m * 12, 255];
});
bark.colorSpace = T.SRGBColorSpace;
const wood = new T.MeshStandardMaterial({
    map: bark,
    bumpMap: bark,
    bumpScale: 0.17,
    vertexColors: true,
  }),
  parts = [],
  walls = [];
function limb(
  points,
  r,
  R,
  steps = 10,
  sides = 8,
  tint = 1,
  solid = true,
  broken = false,
) {
  let path = new T.CatmullRomCurve3(points),
    frames = path.computeFrenetFrames(steps, false),
    pos = [],
    uv = [],
    colors = [],
    flex = [],
    idx = [],
    phase = rand() * 6,
    len = path.getLength(),
    prev;
  for (let i = 0; i <= steps; i++) {
    let t = i / steps,
      p = path.getPointAt(t),
      w = R + (r - R) * (1 - t) ** 1.35;
    if (solid && prev && p.y < 2.2 && prev.y > -1) walls.push([prev, p, w]);
    prev = p;
    for (let j = 0; j <= sides; j++) {
      let a = (tau * j) / sides + t * 1.7 + 0.16 * sin(phase + t * 10),
        f =
          w *
          (1 +
            0.16 * sin(5 * a + phase + t * 3) +
            0.12 * sin(9 * a + t * 5) +
            0.115 * n(cos(a) * 4, t * 19 + phase)),
        q = p
          .clone()
          .addScaledVector(frames.normals[i], cos(a) * f)
          .addScaledVector(frames.binormals[i], sin(a) * f),
        k =
          tint *
          (0.69 + 0.28 * sin(5 * a + phase + t * 3) + 0.16 * n(q.x, q.y));
      if (broken && i === steps)
        q.y +=
          R *
          (0.36 * sin(a * 4) +
            0.22 * sin(a * 11) +
            0.53 * Math.max(0, sin(a * 7)) ** 6);
      flex.push(solid ? 0 : t * t * len);
      pos.push(...q.toArray());
      colors.push(k, k, k);
      uv.push((j / sides) * Math.ceil(r * 1.6), (t * len) / 5);
      let b = i * (sides + 1) + j;
      if (i * j)
        idx.push(b - sides - 2, b - sides - 1, b, b - sides - 2, b, b - 1);
    }
  }
  if (broken) {
    const top = points.at(-1),
      base = steps * (sides + 1),
      center = flex.length;
    pos.push(top.x, top.y - R * 0.56, top.z);
    colors.push(0.55, 0.36, 0.2);
    uv.push(0.5, 0.5);
    flex.push(0);
    for (let j = 0; j < sides; j++) idx.push(base + j, base + j + 1, center);
  }
  let g = new T.BufferGeometry();
  g.setAttribute("hang", new T.Float32BufferAttribute(flex, 1));
  for (let [key, data, size] of [
    ["position", pos, 3],
    ["color", colors, 3],
    ["uv", uv, 2],
  ])
    g.setAttribute(key, new T.Float32BufferAttribute(data, size));
  g.setIndex(idx);
  g.computeVertexNormals();
  parts.push(g);
}
const breeze = { value: 0 };
wood.onBeforeCompile = (shader) => {
  shader.uniforms.breeze = breeze;
  shader.vertexShader =
    "uniform float breeze;attribute float hang;\n" +
    shader.vertexShader.replace(
      "#include <begin_vertex>",
      `vec3 transformed=position;
 if(hang>0.){vec3 anchor=(modelMatrix*vec4(position,1.)).xyz;
 float gust=breeze*1.35+dot(anchor.xz,vec2(.34,.19))-.12*hang;
 transformed.xz+=hang*vec2(.074*sin(gust)+.018*sin(gust*2.7),.039*cos(gust*.86));
 transformed.y+=hang*.003*sin(gust)*sin(gust);}`,
    );
};
function vine(start, len) {
  if (len < 0.4) return;
  const phase = rand() * tau,
    spread = 0.045 + rand() * 0.16;
  const path = Array.from({ length: 10 }, (_, i) => {
    let t = i / 9;
    return start
      .clone()
      .add(
        V(
          spread * t * sin(phase + 8 * t),
          -len * t,
          spread * t * cos(phase + 6 * t),
        ),
      );
  });
  limb(path, 0.04 + rand() * 0.042, 0.003, 13, 5, 0.79, false);
  if (rand() < 0.46) {
    const twin = path.map((p, i) =>
      p.clone().add(V(0.082 * sin(i * 1.8), 0, 0.082 * cos(i * 1.8))),
    );
    limb(twin, 0.026, 0.002, 17, 4, 1.24, false);
  }
}
function crown(path, r, spread) {
  const angle = rand() * tau;
  for (let j = 0; j < 10; j++) {
    const f = 0.08 + j * 0.09,
      a = angle + j * 2.4,
      base = path.getPoint(f),
      L = (0.64 + rand() * 0.5) * spread * (1 - f * 0.63),
      dir = V(cos(a), 0, sin(a));
    const at = (u, y, b) =>
      base
        .clone()
        .addScaledVector(dir, L * u)
        .add(V(-sin(a) * b, L * y, cos(a) * b));
    const fork = at(0.53, 0.31, 0.32);
    limb(
      [
        base,
        at(0.23, 0.18, -0.22),
        fork,
        at(0.84, 0.45, -0.09),
        at(1, 0.47 + rand() * 0.43, 0.24),
      ],
      r * (1 - f * 0.67),
      0.002,
      10,
      7,
    );
    for (let side of [-1, 1])
      limb(
        [
          fork,
          at(0.62, 0.52, 0.43 * side),
          at(0.78, 0.63, side * L * 0.28),
          at(0.83, 0.76 + rand() * 0.25, side * L * 0.38),
        ],
        r * 0.25,
        0.001,
        5,
        5,
      );
  }
}
function tree(x, z, r, lean) {
  let point = (dx, y, dz) => V(x + dx, y, z + dz),
    p = point(lean, 10, 1);
  limb(
    [
      point(0, -2, 0),
      point(-lean * 0.16, 3, -0.46),
      point(lean * 0.35, 6.5, 0.8),
      p,
      point(lean * 1.3 + 1, 14, -0.8),
      point(lean * 1.6, 19, -2),
      point(lean * 0.9, 25, 1),
      point(lean, 29, 2),
    ],
    r,
    r * 0.24,
    36,
    38,
  );
  const leader = [
    point(lean * 1.6, 19, -2),
    point(lean * 0.9, 25, 1),
    point(lean, 29, 2),
    point(lean + 1.2, 32, 1),
    point(lean + 0.6, 34 + rand() * 4, 2.5),
  ];
  limb(leader.slice(2), r * 0.28, 0.001, 14, 12);
  crown(new T.CatmullRomCurve3(leader), r * 0.31, 8);
  for (let i = 0; i < 10; i++) {
    let a = i * 0.628 + rand() * 0.45,
      L = r * (1.6 + rand() * 1.7),
      root = (l, y, b = 0) => point(cos(a + b) * L * l, y, sin(a + b) * L * l);
    limb(
      [
        point(lean * 0.7, 7 + rand() * 6, 0),
        root(0.36, 4),
        root(0.72, 1.3, 0.14),
        root(0.94, 0.45),
        root(1.15, -1, 0.18),
      ],
      r * 0.48,
      0.13,
      18,
      13,
    );
  }
  for (let i = 0; i < 5; i++) {
    let a = rand() * tau,
      d = V(cos(a), 0, sin(a)),
      start = point(lean, 7 + rand() * 10, 0),
      end = start.clone().addScaledVector(d, 7 + rand() * 8);
    const load = rand(),
      sag = Math.min(start.y - 4, load * load * 9),
      reach = end.distanceTo(start);
    const branch = new T.CatmullRomCurve3(
      Array.from({ length: 7 }, (_, k) => {
        const f = k / 6;
        return start
          .clone()
          .addScaledVector(d, reach * f)
          .add(
            V(
              -d.z * 0.72 * sin(f * 7),
              (6 - 5 * load) * f - sag * f * f + 0.42 * sin(f * 9),
              d.x * 0.72 * sin(f * 7),
            ),
          );
      }),
    );
    limb(branch.points, r * 0.39, 0.04, 14, 12);
    for (let j = 0; j < 7; j++) {
      let q = branch.getPoint(0.32 + rand() * 0.66),
        l = Math.min(q.y - 3.8, 2 + rand() * 8);
      if (l < 0.3) continue;
      vine(q, l);
    }
  }
}
tree(-12, -4, 3.5, 2);
tree(13, -6, 3.9, 2);
const bend = (z) => 2.7 * sin(z * 0.137) + 1.4 * sin(z * 0.29);
// Paired banks support interlocking boughs above the navigation channel.
for (let z = 3; z > -284; z -= 17 + rand() * 18) {
  const x = bend(z),
    crown = 6.7 + rand() * 3;
  for (const side of [-1, 1]) {
    const base = x + side * (8 + rand() * 2),
      offset = rand() * 1.6;
    tree(base, z, 1.68 + rand() * 0.5, -side * 3);
    const arch = [
      V(base, 2, z),
      V(base - side, 4, z + 0.5),
      V(x + side * 4, crown - 0.65, z + offset),
      V(x + side, crown, z),
      V(x - side * 3, crown + 0.7, z - 0.85),
      V(x - side * 7, crown + 2, z - 1),
    ];
    limb(arch, 1.46, 0.12, 38, 24);
    const curve = new T.CatmullRomCurve3(arch);
    for (let k = 0; k < 11; k++) {
      const start = curve.getPoint(0.34 + rand() * 0.48),
        drop = (start.y - 4.1) * rand();
      vine(start, drop);
    }
  }
}
// Share unique tree geometries across the outer wetlands, transforming collision segments too.
const templates = [];
for (let k = 0; k < 18; k++) {
  const first = parts.length,
    wi = walls.length;
  tree(0, 0, 1.35 + rand() * 1.55, rand() * 9 - 4.5);
  templates.push({
    geo: mergeGeometries(parts.splice(first)),
    segments: walls.splice(wi),
  });
}
for (let side of [-1, 1])
  for (let z = -302; z < 91; z += 12)
    for (let x = 17; x < 90; x += 13) {
      const { geo, segments } =
          templates[Math.floor(rand() * templates.length)],
        trunk = mesh(geo, wood, side * (x + rand() * 9), 0, z + rand() * 10);
      trunk.rotation.y = rand() * tau;
      trunk.scale.setScalar(0.76 + rand() * 0.47);
      trunk.updateMatrix();
      trunk.castShadow = trunk.receiveShadow = true;
      for (const [a, b, r] of segments)
        walls.push([
          a.clone().applyMatrix4(trunk.matrix),
          b.clone().applyMatrix4(trunk.matrix),
          r * trunk.scale.x,
        ]);
    }
const pools = Array.from({ length: 51 }, (_, i) => [
  (i % 2 ? 1 : -1) * (6 + rand() * 5),
  68 - i * 7,
  2 + rand() * 2,
]);
function height(x, z) {
  let d = Math.min(
      Math.abs(x - bend(z)),
      Math.abs(Math.abs(x) - 49 - 10 * sin(z * 0.051 + x * 0.02)) * 0.64,
      Math.abs(Math.abs(x) - 20 - 5 * sin(z * 0.085 + x * 0.08)) * 0.85,
    ),
    h =
      -0.49 +
      0.79 * T.MathUtils.smoothstep(d, 1, 6) +
      0.19 * n(x * 0.17, z * 0.11);
  for (let [u, v, r] of pools)
    if (Math.abs(z - v) < 8)
      h = Math.min(
        h,
        -0.36 +
          0.74 *
            T.MathUtils.smoothstep(
              Math.hypot(x - u, (z - v) * 0.78),
              r * 0.35,
              r * 1.32,
            ),
      );
  return (
    h +
    0.067 * n(x * 0.58, z * 0.58) +
    0.026 * n(x * 2, z * 2) +
    Math.max(0, Math.abs(x) - 72, z - 76, -z - 284) * 0.26
  );
}
// Flood-tolerant cypress: broad fluted bases, narrow leaders and weathered snags.
function cypress(x, z, dead) {
  const r = 0.32 + rand() * 0.56,
    H = dead ? 0.69 + rand() * 2.1 : 14 + rand() * 14;
  const pt = (y, dx = 0, dz = 0) => V(x + dx, y, z + dz);
  const base = pt(-0.84),
    neck = pt(dead ? H * 0.58 : 2.2),
    tip = pt(H, r * 0.34, -r * 0.18);
  limb([base, pt(0.1), neck], r * 1.74, r * 0.71, 10, 18);
  if (dead) {
    limb(
      [neck, pt(0.84 * H, r * 0.14), tip],
      r * 0.74,
      r * 0.56,
      7,
      32,
      0.85,
      true,
      true,
    );
    for (let i = 0; i < 4; i++) {
      let a = rand() * tau;
      const shard = (t) =>
        pt(
          H + r * t,
          r * (0.32 + 0.41 * cos(a) + t * 0.11),
          r * (0.4 * sin(a) - 0.18),
        );
      limb(
        [shard(-0.68), shard(-0.12), shard(0.15 + rand() * 0.82)],
        r * 0.18,
        0.006,
        5,
        6,
        1.42,
      );
    }
  } else {
    const leader = new T.CatmullRomCurve3([
      neck,
      pt(H * 0.42, 0.08),
      pt(H * 0.74, -0.17, 0.21),
      tip,
    ]);
    limb(leader.points, r * 0.75, 0.002, 24, 14);
    crown(leader, r * 0.33, 4.1);
  }
}
for (let i = 0; i < 215; i++) {
  const z = rand() * 354 - 280,
    x =
      i < 85
        ? bend(z) + (i % 2 ? 1 : -1) * (3.9 + rand() * 6)
        : rand() * 132 - 66;
  if (Math.abs(x - bend(z)) < 3.7 || height(x, z) > 0.32 || !clear(x, z))
    continue;
  cypress(x, z, rand() < 0.4);
}
// Windthrows: a torn root plate perpendicular to the fallen bole.
const forestState = state;
function windthrow(x, z, angle) {
  const radius = 0.41 + rand() * 0.34,
    length = 7 + rand() * 7;
  const point = (l, h, b) =>
    V(
      x + l * cos(angle) - b * sin(angle),
      h,
      z + l * sin(angle) + b * cos(angle),
    );
  const base = height(x, z) + radius * 1.24;
  const spine = Array.from({ length: 8 }, (_, j) => {
    const f = j / 7,
      p = point(f * length, 0, 0.32 * sin(f * 5));
    p.y = Math.max(
      height(p.x, p.z) + radius * (1 - f * 0.7),
      base * (1 - f) - 0.09,
    );
    return p;
  });
  const path = new T.CatmullRomCurve3(spine);
  limb(spine, radius * 1.23, radius * 0.24, 32, 24, 0.87, true, true);
  for (let j = 0; j < 24; j++) {
    const a = (j * tau) / 24 + rand() * 0.16,
      L = radius * (1.8 + rand() * 2.3);
    const root = (u, v, w) =>
      point(u, base + sin(a + w) * v * L, cos(a + w) * v * L);
    const fork = root(-0.38, 0.57, 0.19);
    limb(
      [
        spine[1],
        root(0.06, 0.28, 0),
        fork,
        root(-0.57, 0.83, -0.06),
        root(-0.9 - rand(), 1, 0.12),
      ],
      radius * 0.49,
      0.012,
      13,
      9,
      0.65,
    );
    for (const sign of [-1, 1])
      limb(
        [
          fork,
          root(-0.7, 0.68, 0.19 + sign * 0.23),
          root(-0.99 - rand(), 0.9, 0.19 + sign * 0.31),
        ],
        0.065,
        0.004,
        7,
        5,
        0.78,
      );
  }
  for (let j = 0; j < 9; j++) {
    const start = path.getPoint(0.32 + rand() * 0.66),
      d = V(-sin(angle), 0, cos(angle)).multiplyScalar(
        (j % 2 ? 1 : -1) * (0.35 + rand()),
      );
    const middle = start
      .clone()
      .add(d)
      .add(V(0.25, 0.29, 0));
    limb(
      [
        start,
        middle,
        middle
          .clone()
          .addScaledVector(d, 0.76)
          .add(V(0.14, rand() * 0.83, 0)),
      ],
      radius * 0.25,
      0.035,
      8,
      8,
      0.89,
      true,
      true,
    );
  }
}
windthrow(-4.6, 7, -1.99);
for (let i = 0; i < 46; i++) {
  const z = rand() * 344 - 276,
    side = rand() < 0.5 ? -1 : 1,
    x = i % 3 ? side * (9 + rand() * 53) : bend(z) + side * (5 + rand() * 3);
  if (height(x, z) > -0.24 && clear(x, z))
    windthrow(x, z, (side === 1 ? 0 : PI) + rand() * 2.8 - 1.4);
}
state = forestState;
const forest = mesh(mergeGeometries(parts), wood);
parts.length = 0;
forest.castShadow = forest.receiveShadow = true;
const ground = new T.PlaneGeometry(192, 408, 512, 1088)
    .rotateX(-PI / 2)
    .translate(0, 0, -104),
  gp = ground.attributes.position;
for (let i = 0; i < gp.count; i++) gp.setY(i, height(gp.getX(i), gp.getZ(i)));
ground.computeVertexNormals();
let soil = texture(512, (u, v) => {
  let a = 104 + 41 * n(u * 6, v * 6) + 29 * n(u * 37, v * 37) + rand() * 32;
  return [a, a * 0.78, a * 0.53, 255];
});
soil.colorSpace = T.SRGBColorSpace;
soil.repeat.set(55, 117);
const moisture = new Float32Array(gp.count * 3);
for (let i = 0; i < gp.count; i++) {
  const dry = T.MathUtils.smoothstep(
    gp.getY(i) + 0.033 * n(gp.getX(i) * 2, gp.getZ(i) * 2),
    0.005,
    0.29,
  );
  moisture.set(
    [0.14 + 0.86 * dry, 0.17 + 0.83 * dry, 0.18 + 0.82 * dry],
    3 * i,
  );
}
ground.setAttribute("color", new T.BufferAttribute(moisture, 3));
mesh(
  ground,
  new T.MeshStandardMaterial({
    map: soil,
    vertexColors: true,
    color: 0xc4af99,
    bumpMap: soil,
    bumpScale: 0.16,
  }),
).receiveShadow = true;
groundMaterial();
function groundMaterial() {
  scene.children.find((o) => o.geometry === ground).material.onBeforeCompile = (
    shader,
  ) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <roughnessmap_fragment>",
      `#include <roughnessmap_fragment>
roughnessFactor=mix(.18,.97,vColor.r);`,
    );
  };
}
const halo = texture(128, (u, v) => [
  255,
  255,
  255,
  255 * Math.max(0, 1 - Math.hypot(u - 0.5, v - 0.5) * 2) ** 3,
]);
function glow(x, y, z, w, h, alpha, color = 0xcaff98) {
  let o = add(
    new T.Sprite(
      new T.SpriteMaterial({
        map: halo,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        opacity: alpha,
        color,
        fog: false,
      }),
    ),
    x,
    y,
    z,
  );
  o.scale.set(w, h, 1);
  return o;
}

const { water, time, wake, render } = marsh(
  scene,
  cam,
  renderer,
  height,
  texture,
  rand,
);
const updatePlants = plantMarsh(scene, cam, height, n, rand, time);
const keys = {},
  promptEl = document.querySelector("#prompt"),
  goal = document.querySelector("#goal"),
  sky = document.querySelector("#sky"),
  bar = document.querySelector("#health");
let yaw = 0,
  pitch = 0.095,
  t = 0,
  hp = 100,
  count = 0,
  near,
  done = false,
  phase = rand() * tau,
  weather = rand(),
  change = 25 + rand() * 35;
cam.rotation.order = "YXZ";
cam.position.set(0, 1.65, 15);
function clear(x, z, ignore) {
  if (Math.abs(x) > 72 || z > 76 || z < -284) return false;
  for (const wall of walls) {
    if (wall === ignore) continue;
    const [a, b, r] = wall;
    if (Math.abs(a.x - x) > r + 5 || Math.abs(a.z - z) > r + 5) continue;
    let dx = b.x - a.x,
      dz = b.z - a.z,
      f = T.MathUtils.clamp(
        ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1),
        0,
        1,
      );
    if ((x - a.x - f * dx) ** 2 + (z - a.z - f * dz) ** 2 < (r + 0.32) ** 2)
      return false;
  }
  return true;
}
let lights = [],
  hunters = [];
for (let i = 0; i < 5; i++) {
  let x, z;
  do {
    x = rand() * 16 - 8;
    z = 6 - i * 63 + rand() * 4;
  } while (
    !clear(x, z) ||
    lights.some((l) => Math.hypot(l.position.x - x, l.position.z - z) < 5)
  );
  if (!i) {
    x = 0;
    z = 6;
  }
  let o = mesh(
    new T.SphereGeometry(0.115, 32, 24),
    new T.MeshBasicMaterial({ color: 0xf5ffce }),
    x,
    1,
    z,
  );
  o.add(glow(0, 0, 0, 1.3, 1.3, 0.39));
  o.add(new T.PointLight(0xbaff88, 1.4, 4));
  lights.push(o);
  if (i) hunters.push(glow(x, 0.5, z, 1.1, 0.5, 0.61, 0xff4422));
}
const gate = glow(0, 1, -278, 4, 6, 0.55, 0xffdb87);
gate.visible = false;
// Each drifting log owns a moving capsule in the same collision list as trees.
const driftwood = [];
function launchLog(x, z, yaw, half, r) {
  const along = V(cos(yaw), 0, -sin(yaw));
  for (let i = -4; i <= 4; i++) {
    const u = x + (along.x * half * i) / 4,
      v = z + (along.z * half * i) / 4;
    if (height(u, v) > -r * 0.85 || !clear(u, v)) return;
  }
  const first = parts.length,
    wi = walls.length;
  for (const side of [-1, 1]) {
    limb(
      [
        V(-side * 0.06, 0, 0),
        V(side * half * 0.42, 0.025, 0.03),
        V(side * half, 0, 0),
      ],
      r,
      r * (0.68 + rand() * 0.2),
      12,
      18,
      0.86,
      true,
      true,
    );
    const b = side * half * rand();
    limb(
      [V(b, 0, 0), V(b + 0.12, r, 0.08), V(b + 0.24, r * 1.8, 0.15)],
      r * 0.43,
      0.025,
      6,
      8,
      0.79,
      true,
      true,
    );
  }
  walls.length = wi;
  const log = mesh(mergeGeometries(parts.splice(first)), wood, x, -0.025, z);
  log.rotation.y = yaw;
  log.castShadow = log.receiveShadow = true;
  const capsule = [
    log.position.clone().addScaledVector(along, -half),
    log.position.clone().addScaledVector(along, half),
    r,
  ];
  walls.push(capsule);
  driftwood.push({
    log,
    half,
    r,
    capsule,
    yaw,
    phase: rand() * tau,
    vy: 0,
    v: V(),
  });
}
const beforeLogs = state;
launchLog(2.24, 10, 1.2, 1.48, 0.215);
for (let i = 0; i < 220 && driftwood.length < 42; i++) {
  const z = rand() * 345 - 277,
    x =
      i % 2
        ? bend(z) + (rand() - 0.5) * 3.6
        : (rand() < 0.5 ? -1 : 1) * (20 + 5 * sin(z * 0.085));
  launchLog(x, z, rand() * PI, 1.05 + rand() * 1.64, 0.14 + rand() * 0.15);
}
state = beforeLogs;
function drift(dt, t) {
  for (const body of driftwood) {
    const { log, half, r, capsule, yaw, phase, v } = body,
      p = log.position;
    if (p.distanceToSquared(cam.position) > 75 ** 2) continue;
    const wave = sin(t * 1.58 + phase + p.x * 0.43);
    body.vy += dt * ((-0.14 * r + 0.026 * wave - p.y) * 15 - 5 * body.vy);
    p.y += body.vy * dt;
    v.x += dt * (0.052 * sin(t * 0.36 + phase) - v.x);
    v.z += dt * (-0.041 + 0.025 * wave - v.z);
    const a = yaw + 0.115 * sin(phase + t * 0.29),
      dx = half * cos(a),
      dz = -half * sin(a),
      x = p.x + dt * v.x,
      z = p.z + dt * v.z;
    let free = true;
    for (const f of [-1, -0.5, 0, 0.5, 1]) {
      const u = x + dx * f,
        w = z + dz * f;
      if (
        height(u, w) > -r * 0.77 ||
        !clear(u, w, capsule) ||
        (!flying &&
          Math.hypot(cam.position.x - u, cam.position.z - w) < r + 0.4)
      ) {
        free = false;
        break;
      }
    }
    if (free) {
      p.x = x;
      p.z = z;
      log.rotation.y = a;
      capsule[0].set(x - dx, 0, z - dz);
      capsule[1].set(x + dx, 0, z + dz);
    } else v.multiplyScalar(-0.45);
    log.rotation.order = "YXZ";
    log.rotation.z = 0.026 * cos(phase + t * 1.25);
    log.rotation.x = 0.08 * wave;
  }
}
let flying = true;
onkeydown = (e) => {
  keys[e.code] = true;
  if (e.code === "KeyG" && !e.repeat) flying = !flying;
  if (["KeyQ", "KeyE"].includes(e.code)) flying = true;
  if (e.code === "KeyR") location.assign(location.pathname);
  if (e.code === "KeyF" && near && !done) {
    near.visible = false;
    near = null;
    count++;
    hp = Math.min(100, hp + 22);
    gate.visible = count === 5;
  }
};
onkeyup = (e) => (keys[e.code] = false);
onblur = () => Object.keys(keys).forEach((k) => (keys[k] = false));
const velocity = V();
renderer.domElement.onclick = () =>
  renderer.domElement.requestPointerLock?.()?.catch(() => {});
document.onpointerlockchange = () => {
  if (!document.pointerLockElement) onblur();
};
onpointermove = (e) => {
  if (document.pointerLockElement || e.buttons) {
    yaw -= e.movementX * 0.0023;
    pitch = T.MathUtils.clamp(pitch + e.movementY * 0.0023, -1.3, 1.3);
  }
};
const clock = new T.Clock();
renderer.setAnimationLoop(() => {
  let dt = Math.min(0.075, clock.getDelta());
  if (done) return;
  t += dt;
  let day = 0.5 + 0.5 * sin(phase + t * 0.022);
  if (t > change) {
    change = t + 25 + rand() * 40;
    weather = rand();
  }
  let wet = water.material.uniforms.wet;
  wet.value += (weather - wet.value) * dt * 0.4;
  let mist = wet.value;
  scene.fog.density = 0.012 + 0.007 * mist + 0.009 * (1 - day);
  scene.background.copy(scene.fog.color).multiplyScalar(0.55 + day * 0.45);
  hemi.intensity = 0.56 + day * 0.77;
  sun.intensity = 0.55 + day * 1.65;
  breeze.value = t;
  water.material.uniforms.time.value = t;
  let p = cam.position,
    h = height(p.x, p.z),
    move = V(+!!keys.KeyD - !!keys.KeyA, 0, +!!keys.KeyS - !!keys.KeyW)
      .applyAxisAngle(V(1, 0, 0), flying ? -pitch : 0)
      .applyAxisAngle(V(0, 1, 0), yaw);
  move.y += Number(!!keys.KeyE) - Number(!!keys.KeyQ);
  move
    .normalize()
    .multiplyScalar(
      flying
        ? keys.ShiftLeft
          ? 18
          : 5
        : (keys.ShiftLeft ? 6 : 3.5) * T.MathUtils.clamp(1 + h * 0.47, 0.48, 1),
    );
  velocity.lerp(move, 1 - Math.exp(-dt * 15));
  move.copy(velocity).multiplyScalar(dt);
  if (p.y < 1.8 && h < 0 && velocity.length() > 0.2 && t - wake.value.z > 0.85)
    wake.value.set(p.x, p.z, t);
  if (flying) {
    p.add(move);
    p.x = T.MathUtils.clamp(p.x, -72, 72);
    p.z = T.MathUtils.clamp(p.z, -284, 76);
    p.y = T.MathUtils.clamp(p.y, Math.max(0, height(p.x, p.z)) + 0.19, 42);
  } else {
    if (clear(p.x + move.x, p.z)) p.x += move.x;
    if (clear(p.x, p.z + move.z)) p.z += move.z;
    p.y += (1.63 + Math.max(-0.24, h) - p.y) * dt * 9;
  }
  cam.rotation.set(-pitch, yaw, 0, "YXZ");
  near = null;
  lights.forEach((o, i) => {
    o.position.y = 1 + sin(t * 2 + i) * 0.14;
    if (o.visible && p.distanceTo(o.position) < 2.25) near = o;
  });
  hunters.forEach((o, i) => {
    let q = o.position,
      d = p.distanceTo(q),
      target =
        d < 5 + mist * 3 - day * 2
          ? p
          : lights[i + 1].position
              .clone()
              .add(V(3 * cos(t * 0.5 + i), 0, 3 * sin(t * 0.5 + i)));
    let v = target
      .clone()
      .sub(q)
      .setY(0)
      .normalize()
      .multiplyScalar(dt * (1.1 + mist + count * 0.14));
    if (clear(q.x + v.x, q.z + v.z)) q.add(v);
    q.y = 0.85 + 0.2 * sin(t * 3 + i);
    if (d < 1.5) hp -= dt * 18;
  });
  let targets = count === 5 ? [gate] : lights.filter((o) => o.visible),
    dest = targets.sort(
      (a, b) => p.distanceTo(a.position) - p.distanceTo(b.position),
    )[0].position,
    delta = dest
      .clone()
      .sub(p)
      .applyAxisAngle(V(0, 1, 0), -yaw);
  goal.textContent =
    count === 5 ? "REACH THE AMBER LIGHT" : `GATHER WISPS　 ${count} / 5`;
  bar.style.width = hp + "%";
  sky.innerHTML = `${day < 0.25 ? "NIGHT" : day > 0.75 ? "DAY" : cos(phase + t * 0.022) > 0 ? "DAWN" : "DUSK"}　·　${mist > 0.58 ? "DENSE FOG" : "LIGHT MIST"}<br><small>SEED ${seed}</small>`;
  promptEl.textContent = near
    ? "F　·　Gather wisp"
    : `${Math.abs(delta.x) < 2 && delta.z < 0 ? "↑" : delta.x > 0 ? "→" : "←"}　${Math.ceil(delta.length())} m`;
  if (hp <= 0 || (count === 5 && delta.length() < 2)) {
    done = true;
    promptEl.textContent =
      (hp <= 0 ? "Lost to the mire" : "The crossing is complete") +
      "　·　R to replay";
  }
  drift(dt, t);
  updatePlants();
  render();
});
