import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
const V = (...v) => new T.Vector3(...v),
  pi = Math.PI,
  scene = new T.Scene(),
  camera = new T.PerspectiveCamera(36, 1, 0.045, 145),
  renderer = new T.WebGLRenderer({ antialias: true });
document.body.append(renderer.domElement);
renderer.setPixelRatio(Math.min(1.6, devicePixelRatio));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
camera.rotation.order = "YXZ";
const room = new RoomEnvironment(),
  pm = new T.PMREMGenerator(renderer);
scene.environment = pm.fromScene(room, 0.06).texture;
room.dispose();
pm.dispose();
scene.environmentIntensity = 0.21;
scene.background = new T.Color(0x202a36);
scene.fog = new T.FogExp2(0x47576a, 0.019);
const mat = (color, metalness = 0.55, roughness = 0.44, emissive = 0) =>
    new T.MeshStandardMaterial({ color, metalness, roughness, emissive }),
  steel = mat(0x485053),
  iron = mat(0x24292c),
  black = mat(0x0d141e),
  silver = mat(0x9caabb, 0.82, 0.29),
  brass = mat(0xb59550),
  sand = mat(0xa99c71, 0.48, 0.61),
  yellow = mat(0xe5bb51),
  gray = mat(0x656e70),
  glass = mat(0x152334, 0.82, 0.14),
  white = mat(0xe6f7ff, 0, 0.25, 0xd3eeff),
  amber = mat(0xffda80, 0, 0.24, 0xffca50),
  deck = mat(0x434b4d, 0.53, 0.34);
const cube = new T.BoxGeometry(),
  round = new RoundedBoxGeometry(1, 1, 1, 2, 0.09),
  cyl = new T.CylinderGeometry(1, 1, 1, 24),
  orb = new T.SphereGeometry(1, 20, 14),
  groups = new Map(),
  bounds = [];
let parent = new T.Matrix4();
function object(g, m, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) {
  const o = new T.Object3D();
  o.position.set(x, y, z);
  o.scale.set(w, h, d);
  o.rotation.set(rx, ry, rz);
  o.updateMatrix();
  store(g, m, o.matrix);
}
function store(g, m, matrix) {
  const k = g.uuid + m.uuid;
  if (!groups.has(k)) groups.set(k, { g, m, items: [] });
  groups.get(k).items.push(matrix.premultiply(parent));
}
const box = (m, ...v) => object(cube, m, ...v),
  plate = (m, ...v) => object(round, m, ...v),
  ball = (m, x, y, z, r) => object(orb, m, x, y, z, r, r, r);
function link(g, m, a, b, w, d = w) {
  const v = b.clone().sub(a),
    q = new T.Quaternion().setFromUnitVectors(
      V(0, 1, 0),
      v.clone().normalize(),
    );
  store(
    g,
    m,
    new T.Matrix4().compose(a.clone().lerp(b, 0.5), q, V(w, v.length(), d)),
  );
}
const rod = (m, a, b, r) => link(cyl, m, a, b, r),
  beam = (m, a, b, w, d) => link(cube, m, a, b, w, d);
function rail(x, y, z, w) {
  for (let j = 0; j <= w; j += 1)
    box(iron, x - w / 2 + j, y + 0.51, z, 0.065, 1.02, 0.065);
  for (const h of [0.52, 1]) box(steel, x, y + h, z, w, 0.052, 0.052);
}
function vent(x, y, z, w, h, n) {
  box(black, x, y, z, w, h, 0.09);
  for (let j = 0; j < n; j++)
    box(
      steel,
      x,
      y + h * ((j + 0.5) / n - 0.5),
      z + 0.06,
      w * 0.95,
      (h * 0.35) / n,
      0.1,
      0.28,
    );
}
function stripes(x, y, z, n) {
  for (let j = 0; j < n; j++)
    box(brass, x + (j - n * 0.5) * 0.35, y, z, 0.15, 0.89, 0.025, 0, 0, 0.45);
}
function obstacle(x, z, w, d) {
  bounds.push([x, z, w / 2 + 0.31, d / 2 + 0.31]);
}
const hull = mat(0xb7c3c3, 0.45, 0.33),
  stripe = mat(0xc1a035, 0.48),
  cool = mat(0x98cdda, 0.2, 0.26, 0x9ddce3);
white.emissiveIntensity = 3;
amber.emissiveIntensity = 4;
function polygon(m, pts) {
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pts.flat(), 3));
  const idx = [];
  for (let i = 2; i < pts.length; i++) idx.push(0, i - 1, i);
  g.setIndex(idx);
  g.computeVertexNormals();
  m.side = T.DoubleSide;
  store(g, m, new T.Matrix4());
}
function cable(points, r = 0.028, m = black) {
  store(
    new T.TubeGeometry(
      new T.CatmullRomCurve3(points.map((p) => V(...p))),
      40,
      r,
      8,
    ),
    m,
    new T.Matrix4(),
  );
}
function lamp(x, y, z, power, color = 0xbfefff, range = 10) {
  const o = new T.PointLight(color, power, range);
  o.position.set(x, y, z);
  scene.add(o);
  return o;
}
// Flush apron, recessed tracks and perimeter grilles.
box(black, 0, -0.24, 3, 54, 0.32, 36);
for (let x = -24; x <= 24; x += 4)
  for (let z = -12; z <= 18; z += 3) {
    box(z >= 12 ? iron : deck, x, -0.055, z, 3.975, 0.11, 2.978);
    for (const s of [-1, 1]) {
      box(black, x + s * 1.73, 0.003, z + 1.29, 0.26, 0.008, 0.057);
      box(steel, x + s * 1.73, 0.011, z + 1.29, 0.19, 0.009, 0.022);
    }
    if (z === 12 || z === -9) {
      box(black, x, 0.006, z, 3.88, 0.012, 0.67);
      for (let i = 0; i < 30; i++)
        box(steel, x - 1.87 + i * 0.126, 0.014, z, 0.084, 0.016, 0.61);
      box(stripe, x + 1.83, 0.025, z, 0.28, 0.017, 0.53);
    }
  }
for (const x of [-14, -2, 6])
  for (const z of [-5, 4, 13]) {
    box(black, x, 0.012, z, 0.24, 0.024, 8.96);
    box(steel, x, 0.024, z, 0.052, 0.025, 8.82);
  }
for (const s of [-1, 1]) {
  box(iron, 0, 4.84, 3 + s * 16.5, 55, 10, 0.58);
  box(black, 26 * s, 5, 3, 0.42, 10, 34);
}
box(black, 0, 10.23, 3, 54, 0.52, 36);
// Canted panel bays on the long wall.
for (let i = 0; i < 13; i++) {
  const x = -24 + i * 4;
  box(steel, x, 4.92, -12.91, 3.86, 8.68, 0.48);
  box(iron, x, 3.1, -12.52, 3.67, 1.26, 0.28);
  plate(gray, x, 6.11, -12.52, 3.58, 3.32, 0.31);
  box(black, x, 4, -12.26, 3.5, 0.15, 0.18);
  box(black, x, 1.97, -12.32, 3.81, 0.58, 0.47);
  box(cool, x, 1.94, -12.05, 3.44, 0.141, 0.08);
  box(gray, x, 1.28, -12.16, 3.72, 1.03, 0.51);
  box(steel, x, 0.51, -11.65, 3.71, 0.28, 1.51, -0.56);
  if (i % 3 !== 2) {
    vent(x, 6.42, -12.33, 1.47, 0.72, 8);
    box(iron, x, 5.36, -12.3, 2.74, 0.27, 0.15);
    box(cool, x, 4.79, -12.22, 1.07, 0.075, 0.12);
  } else {
    plate(stripe, x, 6.24, -12.16, 3.25, 2.98, 0.32);
    vent(x + 0.61, 6.25, -11.91, 1.09, 1.91, 14);
  }
  for (const s of [-1, 1]) {
    const u = x + s * 1.88;
    box(iron, u, 4.87, -12.42, 0.21, 6.18, 0.76);
    beam(steel, V(u, 1.87, -12.3), V(u, 0.03, -10.92), 0.23, 0.39);
    beam(iron, V(u, 7.93, -12.45), V(u, 9.83, -10.6), 0.29, 0.48);
    for (const y of [2.54, 4.35, 7.68])
      box(silver, u, y, -12.04, 0.32, 0.09, 0.12);
  }
  if (i % 3 === 0) {
    box(black, x - 1.55, 5.31, -11.84, 0.91, 6.41, 1.2);
    plate(stripe, x - 1.55, 5.49, -11.16, 0.63, 5.81, 0.45);
    beam(stripe, V(x - 1.55, 8.32, -11.16), V(x - 1.55, 9.71, -9.9), 0.65, 0.5);
  }
}
for (const x of [-13, -9, -5]) {
  box(black, x, 5.1, -11.51, 3.73, 3.63, 0.64);
  for (let j = -1; j <= 1; j++)
    box(white, x + j * 0.99, 5.35, -11.13, 0.87, 2.49, 0.13, -0.21);
}
// Deep transverse frames and closed far bulkhead.
for (const x of [-24, -15, -4, 8, 19]) {
  for (const s of [-1, 1]) {
    const z = 3 + s * 14.2;
    box(iron, x, 4, z, 1.1, 7.36, 1.16);
    beam(iron, V(x, 6.7, z), V(x, 9.37, z - s * 2.28), 1.2, 1.38);
    box(brass, x + 0.54, 4, z, 0.22, 6.51, 0.93);
    beam(
      brass,
      V(x + 0.54, 7.18, z),
      V(x + 0.54, 9.41, z - s * 2.06),
      0.22,
      0.87,
    );
    for (let k = 0; k < 3; k++)
      box(black, x + 0.69, 5.47 + k * 0.26, z, 0.11, 0.094, 0.63);
  }
  box(iron, x, 9.46, 3, 1.83, 1.11, 25.1);
  for (let j = -2; j <= 2; j++) {
    plate(black, x, 8.9, j * 4.82 + 3, 1.22, 0.17, 3.95);
    plate(white, x, 8.8, j * 4.82 + 3, 0.47, 0.07, 2.69);
    box(cool, x + 0.62, 8.84, j * 4.82 + 4.64, 0.17, 0.08, 0.36);
  }
}
for (let x = -22; x <= 22; x += 4)
  for (let z = -9; z <= 15; z += 4) {
    box(steel, x, 9.94, z, 3.91, 0.22, 3.88);
    box(iron, x, 9.78, z + 1.78, 3.94, 0.14, 0.14);
    box(black, x, 9.8, z, 2.48, 0.08, 1.41);
    for (let k = 0; k < 14; k++)
      box(steel, x - 1.14 + k * 0.175, 9.72, z, 0.113, 0.09, 1.34);
  }
for (const z of [-7, 6]) {
  box(iron, 0, 8.95, z, 51, 0.74, 0.84);
  box(silver, 0, 8.54, z, 51, 0.11, 1.18);
  for (let x = -23; x <= 23; x += 2.6)
    beam(steel, V(x, 8.27, z), V(x + 1.3, 8.92, z), 0.16, 0.16);
}
for (const x of [-17, -5]) {
  box(stripe, x, 8.36, -0.5, 0.89, 0.59, 14.8);
  box(black, x, 8, -0.5, 1, 0.12, 14.8);
  for (let j = 0; j < 38; j++)
    box(brass, x, 7.92, -7 + j * 0.36, 0.84, 0.08, 0.18);
  for (const z of [-7, 6]) {
    plate(brass, x, 8.24, z, 2.18, 0.84, 1.76);
    vent(x, 8.31, z + 0.9, 1.4, 0.42, 5);
  }
  plate(steel, x, 7.72, -1, 2.15, 0.65, 1.96);
  for (const s of [-1, 1])
    rod(iron, V(x + s * 0.61, 7.5, -1), V(x + s * 0.61, 6.46, -1), 0.041);
  plate(gray, x, 6.19, -1, 1.62, 0.71, 1.2);
  for (const s of [-1, 1]) box(iron, x + s * 0.49, 6.17, -1, 0.15, 0.84, 1.28);
}
// Faceted lifting bodies, shaped canopies, swept wing roots and split tail fins.
function craft(x, z, scale) {
  parent
    .makeRotationY(-1.08)
    .setPosition(x, 0, z)
    .scale(V(scale, scale, scale));
  function shell(m, rows) {
    let last;
    for (const [z, w, b, t] of rows) {
      const ring = [
        [-w * 0.67, b],
        [w * 0.67, b],
        [w, b + 0.12],
        [w * 0.68, t - 0.06],
        [w * 0.41, t],
        [-w * 0.41, t],
        [-w * 0.68, t - 0.06],
        [-w, b + 0.12],
      ].map(([x, y]) => [x, y, z]);
      if (last)
        ring.forEach((v, i) =>
          polygon(m, [last[i], last[(i + 1) % 8], ring[(i + 1) % 8], v]),
        );
      else polygon(m, ring);
      last = ring;
    }
    polygon(m, last);
  }
  shell(hull, [
    [6.85, 0.12, 1.16, 1.32],
    [3.4, 0.84, 1.06, 1.68],
    [1.31, 1.42, 0.89, 1.93],
    [-1, 1.95, 0.96, 2.26],
    [-3.55, 1.57, 1.04, 2.07],
    [-4.6, 0.74, 1.21, 1.62],
  ]);
  shell(glass, [
    [3.5, 0.19, 1.63, 1.68],
    [1.32, 0.76, 1.77, 2.56],
    [0.34, 0.81, 1.88, 2.64],
    [-0.89, 0.73, 2.02, 2.24],
  ]);
  for (const s of [-1, 1]) {
    const wing = [
      [0.71, 1.27, 3.5],
      [2.1, 1.27, 0.85],
      [6.36, 1.04, -3.69],
      [6.24, 1.05, -4.23],
      [1.24, 1.17, -3.41],
    ].map(([a, b, c]) => [a * s, b, c]);
    const top = wing.map(([a, b, c]) => [
      a,
      b + (0.39 - 0.052 * Math.abs(a)),
      c,
    ]);
    polygon(hull, top);
    polygon(steel, wing);
    for (let j = 0; j < 5; j++)
      polygon(gray, [wing[j], top[j], top[(j + 1) % 5], wing[(j + 1) % 5]]);
    polygon(iron, [
      [s * 1.8, 1.61, -2],
      [s * 2.36, 1.54, -2.1],
      [s * 5.86, 1.13, -3.88],
      [s * 4.84, 1.24, -3.96],
    ]);
    const fin = [
      [1.25, 1.8, -1.56],
      [2.63, 3.69, -4.06],
      [2.73, 3.82, -4.46],
      [1.49, 1.66, -2.94],
    ].map(([a, b, c]) => [s * a, b, c]);
    polygon(gray, fin);
    beam(hull, V(...fin[0]), V(...fin[1]), 0.095, 0.13);
    beam(
      silver,
      V(s * 0.16, 1.69, 3.49),
      V(s * 0.48, 2.61, 1.11),
      0.045,
      0.046,
    );
    rod(steel, V(s * 1.67, 1.54, -0.4), V(s * 1.67, 1.54, -4.57), 0.57);
    rod(black, V(s * 1.67, 1.54, -4.5), V(s * 1.67, 1.54, -4.76), 0.49);
    rod(amber, V(s * 1.67, 1.54, -4.77), V(s * 1.67, 1.54, -4.8), 0.33);
    beam(steel, V(s * 1.23, 1.28, -1.28), V(s * 1.94, 0.28, -1.63), 0.17, 0.2);
    rod(silver, V(s * 1.71, 1.24, -0.69), V(s * 1.94, 0.28, -1.63), 0.07);
    plate(iron, s * 1.94, 0.14, -1.63, 0.64, 0.25, 1.19);
    for (let j = 0; j < 6; j++)
      box(
        iron,
        s * (1.01 + 0.054 * j),
        1.92 - j * 0.043,
        -0.48 - j * 0.18,
        0.49,
        0.088,
        0.094,
        0,
        0.16 * s,
      );
  }
  rod(steel, V(0, 1.17, 3.8), V(0, 0.17, 4.16), 0.108);
  plate(black, 0, 0.13, 4.16, 0.43, 0.24, 1.01);
  parent.identity();
  obstacle(x, z, 8.2 * scale, 8.6 * scale);
}
craft(-5.7, -.65, 1);
craft(-17.9, 1, 0.81);
for (const [x, z] of [
  [0.3, 2.4],
  [4.6, -0.5],
]) {
  for (const h of [0.12, 0.88]) box(steel, x, h, z, 0.22, 0.15, 4.86);
  for (let i = 0; i < 6; i++)
    beam(
      gray,
      V(x, i % 2 ? 0.11 : 0.9, z - 2.42 + i * 0.81),
      V(x, i % 2 ? 0.9 : 0.11, z - 1.61 + i * 0.81),
      0.13,
      0.13,
    );
  obstacle(x, z, 0.25, 4.85);
}
for (const x of [-2, 11, 15]) {
  for (const h of [0.47, 1.36])
    for (let j = 0; j < (h === 0.47 ? 2 : 1); j++) {
      const a = x + j * 1.13;
      plate(gray, a, h, -10, 1.06, 0.93, 1);
      for (const s of [-1, 1])
        plate(black, a + s * 0.35, h, -10, 0.13, 1.01, 1.09);
      plate(steel, a, h, -9.48, 0.73, 0.65, 0.08);
    }
  obstacle(x + 0.5, -10, 2.26, 1.08);
}
for (const [x, z, h] of [
  [5.1, 6, 0.45],
  [9, 4, 1.21],
  [13.2, 6.2, 1.55],
  [10, -6, 0.75],
]) {
  plate(black, x, 0.14, z, 0.83, 0.27, 0.64);
  box(iron, x, h / 2, z, 0.42, h, 0.46);
  plate(black, x, h, z, 0.59, 0.34, 0.78, 0, 0, 0.44);
  box(cool, x - 0.326, h + 0.15, z, 0.061, 0.35, 0.67, 0, 0, 0.44);
  obstacle(x, z, 0.7, 0.65);
}
cable([
  [5.1, 0.19, 6],
  [5.2, 0.036, 6.85],
  [6.2, 0.036, 7.3],
  [7, 0.036, 5.3],
  [8.1, 0.036, 4.71],
  [9, 0.16, 4],
]);
cable([
  [9, 0.18, 4],
  [10, 0.034, 4.35],
  [12, 0.034, 6.1],
  [13.2, 0.18, 6.2],
]);
for (const x of [14.34, 15.9]) {
  plate(iron, x, 0.39, 6.2, 1.16, 0.78, 1.02);
  for (const s of [-1, 1]) box(black, x + s * 0.4, 0.4, 6.2, 0.09, 0.83, 1.09);
  obstacle(x, 6.2, 1.3, 1.1);
}
for (const z of [10, 14]) {
  box(black, -8, 0.12, z, 12, 0.25, 3.2);
  box(iron, -8, 0.278, z, 11.8, 0.08, 3.07);
  for (const x of [-10, -7]) box(steel, x, 0.33, z, 0.14, 0.025, 3.04);
  rail(-9, 0.36, z - 1.47, 4);
}
// Angular return at the dark end of the hangar.
for (const x of [-24, -19])
  for (const s of [-1, 1]) {
    box(iron, x, 3, 1 + s * 9, 0.85, 5.8, 1.28);
    box(stripe, x + 0.47, 3, 1 + s * 9, 0.16, 5.7, 0.67);
    beam(steel, V(x, 5.7, 1 + s * 9), V(x, 9, 1 + s * 6), 1.03, 1.24);
    beam(
      stripe,
      V(x + 0.58, 5.7, 1 + s * 9),
      V(x + 0.58, 9, 1 + s * 6),
      0.19,
      0.52,
    );
    box(iron, x, 9, 1, 1.3, 0.99, 13);
    for (let k = 0; k < 3; k++)
      box(black, x + 0.6, 4.9 + k * 0.25, 1 + s * 9, 0.08, 0.08, 0.48);
  }
for (let j = 0; j < 6; j++) {
  const x = -20 + j * 5;
  box(black, x, 8.66, 1.6, 4.96, 0.3, 0.45);
  box(white, x, 8.48, 1.6, 3.19, 0.12, 0.26);
  for (const z of [-3.75, 4.5]) {
    box(steel, x, 8.73, z, 4.96, 0.38, 0.6);
    box(silver, x, 8.52, z, 4.96, 0.046, 0.63);
  }
}
for (let i = 0; i < 6; i++) {
  const x = -17 + i * 5;
  box(black, x, 7.8, -11, 4.92, 1, 0.49);
  for (let j = 0; j < 4; j++)
    box(
      i < 4 ? white : gray,
      x + j * 0.75 - 1,
      7.8,
      -10.73,
      0.64,
      0.56,
      0.075,
      0,
      0,
      0.42,
    );
}
for (const x of [1, 5, 9]) {
  box(black, x, 0.058, 14.7, 3.89, 0.1, 4.34);
  box(iron, x, 0.119, 14.7, 3.72, 0.06, 4.14);
  for (const s of [-1, 1]) {
    box(steel, x + s * 1.73, 0.17, 14.7, 0.14, 0.04, 4.02);
    box(silver, x + s * 1.3, 0.16, 13.16, 0.54, 0.039, 0.063);
  }
  box(gray, x, 0.16, 12.84, 1.39, 0.027, 0.067);
  box(stripe, x + 1.64, 0.18, 12.8, 0.26, 0.04, 0.19);
}
parent.makeTranslation(-1.4, 0, 4.8);
plate(iron, 0, 1.11, 0, 0.44, 0.59, 0.31);
ball(black, 0, 1.61, 0, 0.164);
plate(brass, 0, 1.62, 0.11, 0.25, 0.09, 0.12);
for (const s of [-1, 1]) {
  beam(black, V(s * 0.1, 0.85, 0), V(s * 0.21, 0.41, 0), 0.164, 0.165);
  beam(steel, V(s * 0.21, 0.41, 0), V(s * 0.31, 0.09, 0.07), 0.126, 0.142);
  plate(black, s * 0.32, 0.07, 0.1, 0.16, 0.14, 0.31);
  beam(steel, V(s * 0.189, 1.33, 0), V(s * 0.27, 0.99, 0.08), 0.124, 0.14);
  beam(black, V(s * 0.27, 0.99, 0.08), V(s * 0.24, 0.86, 0.26), 0.104, 0.13);
}
parent.identity();
for (const { g, m, items } of groups.values()) {
  const mesh = new T.InstancedMesh(g, m, items.length);
  items.forEach((v, i) => mesh.setMatrixAt(i, v));
  mesh.castShadow = mesh.receiveShadow = m !== white;
  scene.add(mesh);
}
groups.clear();
scene.add(new T.HemisphereLight(0xd2e8ef, 0x666873, 0.53));
for (const x of [-10, -4, 2, 9, 14]) lamp(x, 2.31, -10.62, 98);
for (const [x, z, power] of [
  [-6, 2, 2850],
  [-13, 3, 1500],
  [1, -4, 490],
]) {
  const o = new T.SpotLight(0xe3faff, power, 17, 0.61, 0.82);
  o.position.set(x + 1, 7.12, z + 1);
  o.target.position.set(x, 0, z);
  if (x === -6) {
    o.castShadow = true;
    o.shadow.mapSize.set(2048, 2048);
    o.shadow.bias = -0.00015;
    o.shadow.normalBias = 0.012;
  }
  scene.add(o, o.target);
  box(white, x + 1, 9.42, z + 1, 2.71, 0.13, 2.42);
}
lamp(-3, 4, 2, 122, 0xfff6d8, 13);
lamp(5, 5, -4, 170, 0xd8eaff, 16);
lamp(-16, 6, 5, 140, 0xd0e7ff, 18);
const reflection = new Reflector(new T.PlaneGeometry(51, 32), {
  textureWidth: 640,
  textureHeight: 340,
  multisample: 0,
  color: 0xf7ffff,
});
reflection.rotation.x = -pi / 2;
reflection.position.set(0, 0.005, 3);
reflection.material.transparent = true;
reflection.material.depthWrite = false;
reflection.material.fragmentShader = reflection.material.fragmentShader.replace(
  "gl_FragColor = vec4( blendOverlay( base.rgb, color ), 1.0 );",
  `vec2 uv=vUv.xy/vUv.w;vec3 glow=base.rgb;for(int i=1;i<=18;i++){float a=float(i)*2.39996;vec2 offset=vec2(.009*cos(a),.054*sin(a))*sqrt(float(i)/18.);glow+=texture2D(tDiffuse,uv+offset).rgb;}gl_FragColor=vec4(glow/19.,.14);`,
);
scene.add(reflection);
const target = new T.WebGLRenderTarget(1, 1, {
  depthTexture: new T.DepthTexture(1, 1),
  type: T.HalfFloatType,
});
const pass = new T.Scene(),
  screen = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const post = new T.ShaderMaterial({
  uniforms: {
    image: { value: target.texture },
    depth: { value: target.depthTexture },
    viewWorld: { value: camera.matrixWorld },
    projectionInv: { value: camera.projectionMatrixInverse },
  },
  vertexShader: `varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader: `varying vec2 st;uniform sampler2D image,depth;uniform mat4 viewWorld,projectionInv;
void main(){vec4 end=projectionInv*vec4(st*2.-1.,texture2D(depth,st).r*2.-1.,1.);vec3 v=(viewWorld*vec4(end.xyz/end.w,0.)).xyz;float len=min(length(v),65.);vec3 stepRay=normalize(v)*len/38.;float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));vec3 q=viewWorld[3].xyz+stepRay*jitter;float fog=0.;
for(int i=0;i<38;i++){float h=9.6-q.y;vec2 loc=q.xz+vec2(.18,.09)*h+vec2(5.,-1.);float bay=clamp(floor(loc.x/7.+.5),-1.,1.);loc.x-=7.*bay;loc.y-=2.;float strength=exp(-dot(loc,loc)/(2.+.23*abs(h)))*(.62+.38*cos(loc.x*5.)*cos(loc.y*3.));fog+=strength*step(.0,h)*exp(-.09*abs(h));q+=stepRay;}
vec3 col=texture2D(image,st).rgb*.64+fog*len/38.*vec3(.075,.095,.102);vec2 px=1./vec2(textureSize(image,0));for(int i=0;i<12;i++){float a=float(i)*2.4;vec3 sampleCol=texture2D(image,st+px*vec2(cos(a),sin(a))*(1.+float(i))).rgb;col+=max(sampleCol-.58,0.)*.043;}col=col/(1.+col*.55);col*=1.-.91*dot(st-.5,st-.5);gl_FragColor=vec4(col,1.);
#include <colorspace_fragment>
}`,
});
pass.add(new T.Mesh(new T.PlaneGeometry(2, 2), post));

function reset() {
  camera.position.set(14, 3.72, 15.85);
  camera.lookAt(-2.2, -0.68, -3.5);
}
reset();
onresize = () => {
  camera.aspect = innerWidth / innerHeight;
  camera.fov = (2 * Math.atan(Math.max(0.49, 0.91 / camera.aspect)) * 180) / pi;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  target.setSize(renderer.domElement.width, renderer.domElement.height);
};
onresize();
const keys = new Set();
let walk = false;
onkeydown = (e) => {
  keys.add(e.code);
  if (e.code === "KeyR") {
    walk = false;
    reset();
  }
  if (e.code === "KeyG" && !e.repeat) walk = !walk;
};
onkeyup = (e) => keys.delete(e.code);
onblur = () => keys.clear();
renderer.domElement.onpointermove = (e) => {
  if (e.buttons) {
    camera.rotation.y -= e.movementX * 0.003;
    camera.rotation.x = T.MathUtils.clamp(
      camera.rotation.x - e.movementY * 0.003,
      -1.53,
      1.53,
    );
  }
};
let last = performance.now();
renderer.setAnimationLoop((now) => {
  const dt = Math.min(0.06, (now - last) / 1000);
  last = now;
  const axis = (a, b) => keys.has("Key" + a) - keys.has("Key" + b);
  const dir = V(axis("D", "A"), 0, axis("S", "W")).applyQuaternion(
    camera.quaternion,
  );
  dir.y = walk ? 0 : dir.y + axis("E", "Q");
  dir.normalize().multiplyScalar(dt * (keys.has("ShiftLeft") ? 17 : 5));
  for (const k of ["x", "y", "z"]) {
    const p = camera.position.clone();
    p[k] += dir[k];
    if (walk) {
      p.y = 1.71;
      if (
        Math.abs(p.x) > 24 ||
        p.z > 19 ||
        p.z < -10.7 ||
        bounds.some(
          ([x, z, w, d]) => Math.abs(p.x - x) < w && Math.abs(p.z - z) < d,
        )
      )
        continue;
    }
    camera.position.copy(p);
  }
  renderer.setRenderTarget(target);
  renderer.render(scene, camera);
  renderer.setRenderTarget(null);
  renderer.render(pass, screen);
});
