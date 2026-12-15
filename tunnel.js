import { lighting, controls, finish } from "./tunnel-materials.js";
import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
const V = (...v) => new T.Vector3(...v),
  scene = new T.Scene(),
  camera = new T.PerspectiveCamera(42, 1, 0.045, 400),
  renderer = new T.WebGLRenderer({ antialias: true });
document.body.append(renderer.domElement);
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
camera.rotation.order = "YXZ";
scene.background = new T.Color(0x242424);
lighting(scene, renderer);
const key = new T.DirectionalLight(0xfff8ee, 1.58);
key.position.set(6, 27, 16);
key.target.position.set(0, 1, -8);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, {
  left: -35,
  right: 35,
  top: 35,
  bottom: -35,
  far: 95,
});
key.shadow.normalBias = 0.016;
key.shadow.bias = -0.00012;
scene.add(key, key.target, new T.HemisphereLight(0xe1ecff, 0xaca7a1, 1.08));
const M = 0x858587,
  L = 0xa1a1a2,
  G = 0x626266,
  D = 0x444448,
  B = 0x29292c,
  Y = 0xedb448,
  F = 0xb8b6b4;
const groups = new Map();
const sections = 5,
  length = 36 * sections;
const junctions = [2, 6, 10, 14, 18].map((i) => -9 * (i + 0.5));
let transform = null;
function add(g, c, flatNormals = true) {
  if (transform) g.applyMatrix4(transform);

  if (g.index) g = g.toNonIndexed();
  g.deleteAttribute("uv");
  if (flatNormals) g.computeVertexNormals();
  if (!groups.has(c)) groups.set(c, []);
  groups.get(c).push(g);
}
function box(c, x, y, z, w, h, d, a = 0) {
  add(new T.BoxGeometry(w, h, d).rotateZ(a).translate(x, y, z), c);
}
function panel(c, pts, z, d) {
  const shape = new T.Shape(pts.map(([x, y]) => new T.Vector2(x, y)));
  add(
    new T.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false }).translate(
      0,
      0,
      z,
    ),
    c,
  );
}
function beam(c, a, b, w, h = w) {
  const dir = b.clone().sub(a),
    g = new T.BoxGeometry(w, h, dir.length());
  g.applyQuaternion(
    new T.Quaternion().setFromUnitVectors(V(0, 0, 1), dir.normalize()),
  );
  add(g.translate(...a.lerp(b, 0.5).toArray()), c);
}
function pipe(c, pts, r) {
  const path = new T.CatmullRomCurve3(pts);
  add(new T.TubeGeometry(path, 24, r, 12), c, false);
}
function tile(x, z, w, d, y, c) {
  const a = w / 2,
    b = d / 2,
    k = 0.16;
  const shape = new T.Shape(
    [
      [-a + k, -b],
      [a - k, -b],
      [a, -b + k],
      [a, b - k],
      [a - k, b],
      [-a + k, b],
      [-a, b - k],
      [-a, -b + k],
    ].map((q) => new T.Vector2(...q)),
  );
  add(
    new T.ExtrudeGeometry(shape, {
      depth: 0.19,
      bevelThickness: 0.024,
      bevelSize: 0.03,
      bevelSegments: 1,
    })
      .rotateX(-Math.PI / 2)
      .translate(x, y - 0.214, z),
    c,
  );
}
// Section coordinates: 1.8 m survey figure, move the side assemblies out without scaling their details.
const extra = 5.35,
  slope = 0.67,
  base = 10.3;
for (const s of [-1, 1]) {
  transform = new T.Matrix4().makeTranslation(s * extra, 0, 0);
  const profile = (c, pts, z, d) =>
    panel(
      c,
      pts.map(([x, y]) => [s * x, y]),
      z,
      d,
    );
  profile(
    G,
    [
      [base, 0],
      [49, 0],
      [49, 14.1],
      [19.75, 14.1],
    ],
    -2.2,
    2.2,
  );
  profile(
    D,
    [
      [10.2, 0],
      [10.68, 0],
      [20, 14],
      [19.43, 14],
    ],
    -0.4,
    0.45,
  );
  // Outside diagonal compression cheeks.
  function cheek(c, u, v, y, h, z, d) {
    profile(
      c,
      [
        [base + u + slope * y, y],
        [base + v + slope * y, y],
        [base + v + slope * (y + h), y + h],
        [base + u + slope * (y + h), y + h],
      ],
      z,
      d,
    );
  }
  cheek(M, -0.58, 0.08, 0.08, 13.94, -1.7, 1.94);
  cheek(D, -1.08, -0.66, 0.26, 13.28, -1.78, 1.95);
  for (const [y, h] of [
    [0.42, 2.24],
    [2.83, 3.1],
    [6.12, 2.41],
    [8.68, 4.35],
  ]) {
    cheek(M, -0.63, -0.05, y, h, 0.23, 0.17);
    cheek(D, -0.93, -0.7, y, h, 0.21, 0.24);
    cheek(L, -0.98, -0.92, y + 0.06, h - 0.12, 0.45, 0.06);
  }
  cheek(G, 0.13, 1.42, 6.8, 2.3, 0.04, 0.56);
  cheek(M, 0.24, 1.25, 7, 1.94, 0.62, 0.12);
  for (const y of [1.5, 3.1, 6.1, 9.2, 12.1]) {
    cheek(G, -1.41, 0.04, y, 0.36, 0.26, 0.46);
    cheek(Y, -1.04, -0.71, y + 0.055, 0.24, 0.72, 0.04);
  }
  cheek(Y, -0.18, -0.08, 2.9, 1.45, 0.43, 0.03);
  cheek(Y, -0.18, -0.08, 10, 2.74, 0.43, 0.03);
  // Interior inclined walls, stepped armor and inset service reveals.
  function wall(i) {
    const z = -9 * (i + 1),
      d = 8.94;
    cheek(G, -1.45, 0.15, 0, 13.4, z, d);
    cheek(D, -2.28, -1.4, 0.06, 11.95, z + 0.08, d - 0.16);
    cheek(M, -2.72, -2.26, 2.65, 8.7, z + 0.18, d - 0.36);
    cheek(L, -2.82, -2.7, 7.92, 3.1, z + 0.23, d - 0.46);
    cheek(G, -3.23, -2.68, 6.5, 0.58, z + 0.11, d - 0.22);
    cheek(D, -3.08, -2.76, 3.12, 0.78, z + 0.18, d - 0.36);
    cheek(M, -3.45, -2.79, 4.04, 2.29, z + 0.44, d - 0.88);
    cheek(G, -3.63, -3.38, 4.13, 0.2, z + 0.78, d - 1.56);
    cheek(L, -3.6, -3.4, 6.16, 0.11, z + 0.75, d - 1.5);
    for (const offset of [0.6, d - 1.12]) {
      cheek(G, -3.82, -3.4, 4.21, 0.38, z + offset, 0.52);
      cheek(D, -3.6, -2.75, 3.91, 2.83, z + offset, 0.16);
    }
    for (let k = 0; k < 16; k++)
      cheek(steelColor(k), -2.82, -2.26, 1.5, 0.93, z + 0.3 + k * 0.52, 0.29);
    cheek(G, -3.06, -1.65, 0.05, 1.62, z, d);
    cheek(Y, -3.1, -2.97, 1.53, 0.31, z, d - 0.13);
    cheek(D, -3.29, -2.6, 0.2, 0.61, z + 0.13, d - 0.26);
    cheek(G, -3.78, -2.68, 10.46, 1.71, z, d - 0.1);
    cheek(Y, -3.83, -3.66, 10.5, 0.21, z, d - 0.17);
    for (const y of [3.1, 7.45]) cheek(D, -2.92, -2.4, y, 0.12, z, 0.72);
  }
  for (let i = 0; i < sections * 4; i++) {
    const z = -9 * (i + 0.5);
    if (!junctions.includes(z)) {
      wall(i);
      continue;
    }
    // Omit the full wall bay at each branch, retaining its upper cladding.
    cheek(G, -2.65, 0.15, 5.2, 8.2, z - 4.5, 9);
    cheek(M, -2.79, -2.62, 6.2, 5.1, z - 4.5, 9);
    cheek(Y, -2.95, -2.64, 5.23, 0.18, z - 4.5, 9);
    for (const end of [-1, 1]) {
      box(G, s * 9.05, 2.65, z + end * 3.83, 3.8, 5.3, 1.34);
      box(Y, s * 7.12, 1.59, z + end * 3.83, 0.1, 0.19, 1.32);
    }
    box(G, s * 9.04, 4.98, z, 3.82, 0.51, 6.42);
    box(D, s * 9.04, 4.7, z, 3.82, 0.085, 6.42);
    box(Y, s * 7.12, 4.85, z, 0.09, 0.13, 6.4);
  }
  // Heavy diagonal inner jamb and visible hydraulic strut.
  cheek(G, -3.22, -1.18, 0.16, 12.95, -3.16, 1.84);
  cheek(M, -3.43, -1.31, 4.77, 8.68, -1.33, 0.64);
  cheek(D, -3.41, -2.06, 4.5, 0.43, -0.72, 0.27);
  profile(
    G,
    [
      [6.8, 0.07],
      [10.1, 0.07],
      [11.1, 1.58],
      [8.1, 1.58],
      [6.8, 0.84],
    ],
    -3.58,
    2.24,
  );
  box(Y, s * 8.64, 1.61, -2.42, 3.74, 0.26, 2.22);
  box(D, s * 8.41, 0.77, -1.27, 1.52, 0.94, 0.18);
  for (let j = 0; j < 11; j++)
    box(M, s * (7.77 + j * 0.126), 0.79, -1.16, 0.05, 0.82, 0.1);
  const A = V(s * 7.3, 1.12, -2.52),
    C = V(s * 11.3, 6.4, -1.07);
  beam(D, A.clone(), C, 0.29);
  beam(Y, A.clone().add(V(0, 0, 0.15)), C.clone().add(V(0, 0, 0.15)), 0.16);
  for (const k of [0.08, 0.34, 0.69, 0.91])
    beam(G, A.clone().lerp(C, k), A.clone().lerp(C, k + 0.036), 0.31);
  beam(Y, C.clone(), V(s * 11.54, 4.27, -0.67), 0.115);
  function overhead() {
    // Segmented overhead beams and recessed pipe bends.
    profile(
      G,
      [
        [8.6, 11.28],
        [12.4, 11.28],
        [15.3, 13.91],
        [8.6, 13.91],
      ],
      -35.9,
      34.65,
    );
    box(Y, s * 8.84, 11.17, -17.95, 0.52, 0.18, 33.35);
    box(M, s * 10.21, 12.54, -1.21, 3.23, 2.1, 1.01);
    for (let k = 0; k < 9; k++)
      box(D, s * 10.98, 11.83 + 0.13 * k, -0.67, 0.89, 0.058, 0.08);
    for (const x of [12.24, 14.58]) {
      pipe(
        L,
        [
          V(s * (x - 0.73), 11.48, -4.7),
          V(s * (x - 0.73), 11.48, -2.5),
          V(s * x, 11.69, -2.04),
          V(s * x, 12.58, -2.02),
          V(s * x, 13.63, -2.02),
        ],
        0.34,
      );
      for (const y of [12, 13.31]) box(G, s * x, y, -2.02, 0.84, 0.16, 0.85);
    }
    box(D, s * 5.7, 13.52, -18, 1.21, 1.19, 35.7);
    box(M, s * 5.7, 12.96, -18, 1.42, 0.21, 35.8);
    for (let j = 0; j < 5; j++) {
      const z = -3.8 - j * 7;
      box(B, s * 2.84, 13.81, z, 4.02, 0.16, 6.67);
      for (const k of [-1, 1])
        beam(
          M,
          V(s * 0.97, 13.53, z + k * 3.17),
          V(s * 4.78, 13.53, z - k * 3.17),
          0.136,
        );
      box(G, s * 2.85, 13.37, z + 3.36, 4.46, 0.34, 0.32);
    }
    for (const x of [0.46, 0.86]) {
      box(G, s * x, 13, -18, 0.23, 0.48, 35.6);
      box(L, s * x, 12.74, -18, 0.27, 0.08, 35.6);
    }
  }
  for (let j = 0; j < sections; j++) {
    transform = new T.Matrix4().makeTranslation(s * extra, 0, -36 * j);
    overhead();
  }
  transform = null;
  // Same wall and ceiling components rotated out into the lateral corridors.
  for (const z of junctions)
    for (const side of [-1, 1]) {
      transform = new T.Matrix4()
        .makeTranslation(side * (9 + extra), 0, z)
        .multiply(new T.Matrix4().makeRotationY((-side * Math.PI) / 2))
        .scale(V(0.245, 0.35, 1));
      for (let i = 0; i < 4; i++) wall(i);
      overhead();
      transform = null;
    }
  transform = new T.Matrix4().makeTranslation(s * extra, 0, 0);
  // Roof shoulders.
  profile(
    G,
    [
      [7.08, 13.74],
      [9.4, 14.97],
      [17.76, 14.97],
      [20.48, 13.86],
      [19.69, 13.35],
      [9.15, 13.35],
    ],
    -3.8,
    4.01,
  );
  box(M, s * 13.38, 14.47, 0.22, 8.53, 0.51, 0.26);
  box(D, s * 12.56, 13.92, 0.26, 10.23, 0.17, 0.29);
}
transform = null;
function steelColor(k) {
  return k % 3 === 1 ? L : G;
}
box(G, 0, 14.26, -length / 2, 19 + 2 * extra, 0.56, length);
for (const z of junctions)
  for (const side of [-1, 1]) {
    box(G, side * (27 + extra), 5.01, z, 36, 0.27, 8.95);
    box(D, side * (28 + extra), -0.28, z, 36, 0.38, 8.9);
    for (let k = 0; k < 7; k++) {
      const x = side * (12.95 + extra + 5 * k);
      tile(x, z, 4.9, 3.55, 0.015, L);
      for (const e of [-1, 1])
        box(Y, x, 0.055, z + e * 1.6, 4.86, 0.065, 0.075);
    }
  }

// Repeat the original recessed, cross-braced roof cassette across the new span.
for (const side of [-1, 1]) {
  for (let j = 0; j < sections * 5; j++) {
    const z = -3.6 - j * 7.2;
    box(B, side * 2.85, 13.81, z, 4.12, 0.16, 6.86);
    for (const k of [-1, 1])
      beam(
        M,
        V(side * 0.94, 13.53, z + k * 3.29),
        V(side * 4.78, 13.53, z - k * 3.29),
        0.136,
      );
    box(G, side * 2.85, 13.37, z + 3.39, 4.52, 0.34, 0.32);
  }
  for (const x of [0.46, 0.86]) {
    box(G, side * x, 13, -length / 2, 0.23, 0.48, length);
    box(L, side * x, 12.74, -length / 2, 0.27, 0.08, length);
  }
}
for (let j = 0; j < sections * 2; j++) {
  transform = new T.Matrix4().makeTranslation(0, 0, -18 * j);
  box(D, 0, 13.38, -0.67, 28.98, 0.65, 1.2);
  for (let i = -5; i <= 5; i++) {
    box(M, i * 2.54, 13.94, 0.08, 2.5, 0.42, 0.31);
    box(G, i * 2.54, 13.37, -0.04, 0.14, 0.69, 0.45);
  }
}
transform = null;
function bulkhead() {
  box(G, 0, 7, -25.3, 39, 14, 0.6);
  for (const s of [-1, 1]) {
    box(D, s * 8.5, 7, -24.86, 16.9, 0.38, 0.41);
    for (const z of [0, 1, 2]) {
      box(M, s * (2.33 + z * 4.72), 5.19, -24.47, 4.57, 3.04, 0.78);
      box(D, s * (2.33 + z * 4.72), 3.9, -23.96, 4.23, 0.31, 0.39);
    }
    for (let j = 0; j < 6; j++)
      beam(
        M,
        V(s * (1 + j * 1.62), 0, -23.72),
        V(s * (0.55 + j * 1.62), 3.55, -24.44),
        0.52,
        0.6,
      );
  }
  for (const s of [-1, 1]) {
    box(M, s * 7, 10.4, -24.88, 13.89, 4.94, 0.17);
    box(D, s * 7, 8.5, -24.67, 13.84, 0.39, 0.34);
    box(L, s * 7, 7.67, -24.67, 13.8, 0.09, 0.42);
    for (const x of [1, 5.6, 10.4]) {
      box(G, s * x, 5.8, -23.87, 0.19, 4.34, 0.37);
      box(B, s * x, 7.88, -23.82, 0.34, 0.55, 0.41);
    }
  }
}
transform = new T.Matrix4()
  .makeTranslation(0, 0, 25 - length)
  .scale(V(1.31, 1, 1));
bulkhead();
for (const z of junctions)
  for (const side of [-1, 1]) {
    transform = new T.Matrix4()
      .makeTranslation(side * (20 + extra), 0, z)
      .multiply(new T.Matrix4().makeRotationY((-side * Math.PI) / 2))
      .scale(V(0.245, 0.35, 1));
    bulkhead();
  }
transform = null;
for (const s of [-1, 1]) {
  transform = new T.Matrix4().makeTranslation(s * extra, 0, 0);
  for (let i = 0; i < length / 5; i++) {
    const z = -3 - i * 5;
    box(G, s * 9.86, 11.14, z, 2.8, 0.17, 4.75);
    box(Y, s * 9.9, 11.01, z, 2.72, 0.13, 4.68);
    box(D, s * 9.96, 10.91, z, 2.54, 0.11, 4.64);
    box(G, s * 5.76, 12.84, z, 1.62, 0.25, 0.27);
  }
  for (let j = 0; j < sections * 2; j++) {
    transform = new T.Matrix4().makeTranslation(s * extra, 0, -18 * j);
    for (const x of [12.1, 14.36]) {
      box(D, s * x, 13.02, -0.96, 0.87, 1.36, 1.12);
      pipe(
        L,
        [
          V(s * (x - 0.48), 11.7, -1.7),
          V(s * x, 11.95, -0.45),
          V(s * x, 12.5, -0.18),
          V(s * x, 13.24, -0.18),
        ],
        0.28,
      );
    }
    box(Y, s * 10.16, 11.51, -0.67, 3.18, 0.16, 0.17);
  }
  transform = null;
  for (const z of [-4, -14, -22]) {
    const spot = new T.SpotLight(0xe9eeff, 138, 19, 0.52, 0.85);
    spot.position.set(s * 4.65, 12.86, z);
    spot.target.position.set(s * 7, 0, z - 2);
    scene.add(spot, spot.target);
  }
}
// Separate deck plates, inset guide channels, and central spine.
box(D, 0, -0.59, (24 - length) / 2, 72, 0.62, length + 24);
for (let j = 0; j < (length + 24) / 5; j++) {
  const z = 21.5 - j * 5;
  for (const s of [-1, 1]) {
    tile(s * 2.65, z, 5.19, 4.9, 0.02, j % 3 ? L : M);
    tile(s * 7.92, z, 4.91, 4.9, 0, L);
    tile(s * 13.03, z, 5.19, 4.9, 0, M);
    if (z > 0) tile(s * 18.24, z, 4.99, 4.9, 0, M);
    if (z > 0) tile(s * 27.4, z, 13.22, 4.9, 0, M);
    if (z < 0 && !junctions.some((j) => Math.abs(z - j) < 4.5)) {
      box(D, s * (5.34 + extra), 0.09, z, 0.29, 0.34, 4.96);
      box(M, s * (5.34 + extra), 0.29, z, 0.24, 0.09, 4.88);
      for (let k = 0; k < 8; k++)
        box(G, s * (5.64 + extra), 0.05, z - 2.1 + k * 0.6, 0.36, 0.1, 0.23);
    }
  }
}
for (let j = 0; j < length / 4.5 - 1; j++) {
  const z = -5 - j * 4.5;
  tile(0, z, 2.17, 4.36, 0.31, M);
  for (const s of [-1, 1]) {
    box(D, s * 0.93, 0.15, z, 0.22, 0.26, 4.38);
    for (let k = -2; k <= 2; k++)
      beam(
        G,
        V(s * 1.26, 0.03, z + k * 0.79),
        V(s * 0.93, 0.28, z + k * 0.79 + 0.25),
        0.088,
      );
  }
}
// White scale silhouette from the drawing.
const ivory = 0xfafafa;
for (const s of [-1, 1]) {
  beam(
    ivory,
    V(22.25 + s * 0.13, 0.04, 1.4),
    V(22.25 + s * 0.065, 0.84, 1.4),
    0.115,
  );
  beam(
    ivory,
    V(22.25 + s * 0.17, 1.34, 1.4),
    V(22.25 + s * 0.235, 0.84, 1.4),
    0.088,
  );
}
add(
  new T.CapsuleGeometry(0.19, 0.4, 6, 12)
    .scale(1, 1, 0.64)
    .translate(22.25, 1.12, 1.4),
  ivory,
  false,
);
add(
  new T.SphereGeometry(0.136, 18, 12)
    .scale(0.86, 1.25, 1)
    .translate(22.25, 1.66, 1.4),
  ivory,
  false,
);
const finishes = new Map([
  [M, finish(0x80868a, 0.48, 0.37)],
  [L, finish(0xa8acae, 0.44, 0.52)],
  [G, finish(0x575e65, 0.54, 0.47)],
  [D, finish(0x394148, 0.38, 0.67)],
  [B, finish(0x1c2227, 0.61, 0.33)],
  [Y, finish(0xefa923, 0.42, 0.17)],
  [ivory, new T.MeshStandardMaterial({ color: ivory, emissive: 0x999999 })],
]);
for (const [c, gs] of groups) {
  const o = new T.Mesh(mergeGeometries(gs), finishes.get(c));
  o.castShadow = o.receiveShadow = true;
  scene.add(o);
}
groups.clear();
controls([M, L, G, D, B, Y].map((c) => finishes.get(c)));
function reset() {
  camera.position.set(-10, 3.55, 37);
  camera.lookAt(-0.42, 6.35, 0);
}
reset();
onresize = () => {
  camera.aspect = innerWidth / innerHeight;
  camera.fov =
    (2 * Math.atan(Math.max(0.296, 0.665 / camera.aspect)) * 180) / Math.PI;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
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
      p.y = 1.74 + (p.z < -2.8 && Math.abs(p.x) < 1.24 ? 0.31 : 0);
      const main =
        p.z > -length + 1.7 &&
        (p.z >= 0.6 ||
          Math.abs(p.x) < (p.z > -4 ? 6.44 + extra : 6.92 + extra));
      const branch =
        Math.abs(p.x) < 43.4 + extra &&
        junctions.some((z) => Math.abs(p.z - z) < 1.46);
      if (!main && !branch) continue;
    }
    camera.position.copy(p);
  }
  renderer.render(scene, camera);
});
