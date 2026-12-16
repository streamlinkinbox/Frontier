import { dishBase } from "./tracking.js";
import { flight } from "./flight.js";
import { masts } from "./communications.js";
let towerIndex = -1;
import { launchpad } from "./launchpad.js";
import { toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";
import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
const renderer = new T.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setClearColor(0x17191c);
const canvas = renderer.domElement;
document.body.append(canvas);
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(37, 1, 1, 50000);
camera.position.set(175, -194, 1030);
const controls = new OrbitControls(camera, canvas);
controls.minDistance = 4;
controls.maxDistance = 6500;
controls.maxPolarAngle = Math.PI - 0.02;
controls.enablePan = false;
controls.minZoom = 0.5;
controls.maxZoom = 6;
controls.addEventListener("change", draw);
canvas.ondblclick = () =>
  window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyX" }));
function draw() {
  renderer.shadowMap.needsUpdate = true;
  pad.visible = controls.target.y !== -218;
  renderer.render(scene, camera);
}
function resize() {
  camera.aspect = innerWidth / innerHeight;
  camera.fov = T.MathUtils.radToDeg(
    2 * Math.atan(Math.max(0.335, 0.21 / camera.aspect)),
  );
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  draw();
}
window.addEventListener("resize", resize);
const key = new T.DirectionalLight(0xfff6ee, 2);
key.position.set(4, 6, 3);
const fill = new T.HemisphereLight(0xdce5f4, 0x948577, 1.14);
scene.add(key, fill);
let dusk = false;
let hour = 0;
// Cross sections in the cropped photograph: row, left, right, depth center, depth radius.
// Depth is inferred. Ring winding runs around the longitudinal axis; cap both ends.
function loft(name, rows, power = 1, material = paint) {
  const vertices = [],
    faces = [],
    N = power < 1 ? 8 : 80;
  // Flat skins with narrow bevels; preserve round pressure shells.
  const bevel = [
    [1, 0.54],
    [0.93, 1],
    [-0.93, 1],
    [-1, 0.54],
    [-1, -0.54],
    [-0.93, -1],
    [0.93, -1],
    [1, -0.54],
  ];
  rows.forEach(([y, l, r, z, d], i) => {
    for (let j = 0; j < N; j++) {
      const a = (j * Math.PI * 2) / N;
      vertices.push(
        (l + r + (r - l) * (N === 8 ? bevel[j][0] : Math.cos(a))) / 2,
        263 - y,
        z + d * (N === 8 ? bevel[j][1] : Math.sin(a)),
      );
      const k = i * N + j,
        b = i * N + ((j + 1) % N);
      if (i) faces.push(k - N, b - N, k, b - N, b, k);
    }
  });
  const end = (rows.length - 1) * N;
  for (let j = 1; j < N - 1; j++)
    faces.push(0, j + 1, j, end, end + j, end + j + 1);
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  g.setIndex(faces);
  g.computeVertexNormals();
  const mesh = new T.Mesh(toCreasedNormals(g, N === 8 ? 0.24 : 0.48), material);
  mesh.name = name;
  scene.add(mesh);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
renderer.shadowMap.enabled = true;
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.type = T.PCFSoftShadowMap;
key.position.set(760, 235, 490);
const pad = launchpad(scene, key);
key.castShadow = true;
Object.assign(key.shadow.camera, {
  left: -510,
  right: 510,
  top: 510,
  bottom: -510,
  far: 2000,
});
key.shadow.camera.updateProjectionMatrix();
key.shadow.mapSize.set(2048, 2048);
key.shadow.normalBias = 0.42;
const rim = new T.DirectionalLight(0xddeaff, 1.15);
rim.position.set(-4, 1, -2);
scene.add(rim);
const bounce = new T.DirectionalLight(0xc7d7ed, 1.05);
bounce.position.set(-4, -3, 2);
scene.add(bounce);
const finish = (color, roughness = 0.62) =>
  new T.MeshStandardMaterial({ color, roughness, side: T.DoubleSide });
const paint = finish(0xeae4dd),
  joint = finish(0x514c49),
  glass = finish(0x0b202b, 0.13),
  edge = finish(0xbcb6b1);
// Station dimensions measured from the tip, centered on the stack axis.
const centered = (rows) => rows.map(([y, r, z = 0, d = r]) => [y, -r, r, z, d]);
const external = loft(
  "Tank",
  centered([
    [0, 0.6],
    [2, 3.5],
    [8, 9],
    [18, 15.5],
    [32, 23],
    [49, 30],
    [66, 35],
    [88, 39],
    [107, 42],
    [155, 49],
    [190, 51],
    [421, 51],
    [456, 47],
    [468, 40],
  ]),
  1,
  finish(0xbc5925, 0.92),
);
loft(
  "Tank joint",
  centered([
    [88, 39.25],
    [89.4, 39.5],
  ]),
  1,
  joint,
);
// Dark thermal underside, with the upper shell left white.
const thermal = paint.clone();
thermal.onBeforeCompile = (shader) => {
  shader.vertexShader =
    "varying float underside;\n" +
    shader.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\n underside=position.z;",
    );
  shader.fragmentShader =
    "varying float underside;\n" +
    shader.fragmentShader.replace(
      "#include <color_fragment>",
      "#include <color_fragment>\n diffuseColor.rgb*=mix(.045,1.,smoothstep(59.8,60.2,underside));",
    );
};
const cabin = [
  [130, 1, 49],
  [132, 5, 51],
  [137, 9, 58],
  [144, 12, 60],
  [152, 16, 63],
  [160, 20, 68],
  [170, 25, 73],
  [183, 29, 76],
  [200, 31, 77],
  [224, 32, 78],
  [285, 33, 78],
  [378, 34, 78],
  [395, 36, 78],
  [423, 40, 78],
  [455, 44, 78, 41],
  [482, 45, 78, 40],
  [502, 43, 78, 39],
  [509, 39, 78, 37],
  [511, 36, 78, 35],
];
const body = loft("Orbiter", centered(cabin));
// Wrap each pane around the actual cabin sections, including the side-facing lights.
function windshield(side, top, bottom) {
  const points = [],
    idx = [];
  function at(u, v) {
    const [a, b, y, h] = top.map((n, i) => T.MathUtils.lerp(n, bottom[i], v));
    const angle = T.MathUtils.lerp(a, b, u),
      row = T.MathUtils.lerp(y, h, u);
    const i = cabin.findIndex((p) => p[0] >= row);
    const [start, r, z] = cabin[i - 1],
      [end, R, Z] = cabin[i];
    const t = (row - start) / (end - start),
      radius = T.MathUtils.lerp(r, R, t) + 0.35;
    return new T.Vector3(
      side * radius * Math.sin(angle),
      263 - row,
      T.MathUtils.lerp(z, Z, t) + radius * Math.cos(angle),
    );
  }
  for (let j = 0; j <= 16; j++)
    for (let i = 0; i <= 16; i++) {
      points.push(at(i / 16, j / 16));
      const k = j * 17 + i;
      if (i && j) idx.push(k - 18, k - 17, k, k - 18, k, k - 1);
    }
  const geo = new T.BufferGeometry().setFromPoints(points);
  geo.setIndex(idx);
  geo.computeVertexNormals();
  scene.add(new T.Mesh(geo, glass));
  for (const v of [0, 1])
    for (const swap of [false, true]) {
      const path = Array.from({ length: 17 }, (_, i) =>
        swap ? at(v, i / 16) : at(i / 16, v),
      );
      seam(path, 0.49, joint);
      for (let i = 2; i < 16; i += 4) {
        const clip = new T.Mesh(new T.SphereGeometry(0.19, 8, 6), edge);
        clip.position.copy(path[i]);
        clip.position.z += 0.46;
        scene.add(clip);
      }
    }
}
// Fit glazing and joints to the actual triangles rather than floating flat panels.
const ray = new T.Raycaster();
ray.ray.direction.set(0, 0, -1);
function surface(mesh, x, y) {
  ray.ray.origin.set(x, 263 - y, 310);
  const hit = ray.intersectObject(mesh, false)[0];
  if (!hit) throw Error(`${mesh.name}: ${x},${y}`);
  return hit.point.addScaledVector(hit.face.normal, 0.24);
}
function seam(points, r = 0.38, material = joint) {
  const line = new T.CatmullRomCurve3(points);
  scene.add(
    new T.Mesh(new T.TubeGeometry(line, points.length * 4, r, 8), material),
  );
}
function panel(mesh, side, rows, material) {
  const v = [],
    indices = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    const [x, y, u, w] = rows[0].map((a, j) => a + (rows[1][j] - a) * t);
    for (let j = 0; j <= 6; j++) {
      const k = i * 7 + j;
      v.push(
        ...surface(
          mesh,
          side * (x + ((u - x) * j) / 6),
          y + ((w - y) * j) / 6,
        ).toArray(),
      );
      if (i && j) indices.push(k - 8, k - 7, k, k - 8, k, k - 1);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(v, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  scene.add(new T.Mesh(g, material));
}
for (const s of [-1, 1]) {
  function pair(name, rows, p = 1, m = paint) {
    return loft(
      name,
      rows.map(([y, l, r, z, d]) => [
        y,
        s === 1 ? l : -r,
        s === 1 ? r : -l,
        z,
        d,
      ]),
      p,
      m,
    );
  }
  const booster = pair("Side stack", [
    [103, 52, 54, 0, 1],
    [109, 48, 58, 0, 5],
    [126, 43, 65, 0, 11],
    [150, 39, 73, 0, 17],
    [183, 35, 83, 0, 24],
    [206, 32, 86, 0, 27],
    [350, 32, 86, 0, 27],
    [455, 32, 86, 0, 27],
    [472, 34, 84, 0, 25],
  ]);
  pair(
    "Rear flare",
    [
      [316, 53, 74, 0, 14],
      [345, 51, 85, 0, 16],
      [363, 51, 93, 0, 16],
      [405, 51, 122, 0, 13],
      [425, 51, 129, 0, 10],
      [439, 51, 131, 0, 8],
    ],
    0.48,
  );
  const wing = pair(
    "Delta wing",
    [
      [219, 18, 28, 62, 4],
      [254, 16, 34, 62, 8],
      [312, 16, 42, 62, 10],
      [334, 16, 48, 62, 10],
      [350, 16, 56, 62, 10],
      [364, 16, 68, 62, 10],
      [397, 16, 103, 62, 9],
      [414, 16, 117, 62, 8],
      [430, 16, 127, 62, 8],
      [440, 16, 131, 62, 7.6],
      [449, 16, 134, 62, 7],
      [458, 16, 136.5, 62, 6.55],
      [467, 16, 138, 62, 6],
      [470, 16, 138, 62, 5],
    ],
    0.51,
  );
  wing.material = thermal;
  // Split trailing control surfaces at the hinge break.
  pair(
    "Inner elevon",
    [
      [470, 34, 81, 62, 4.7],
      [491, 35, 80, 61, 2.3],
      [493, 36, 80, 61, 1],
    ],
    0.32,
    edge,
  );
  pair(
    "Outer elevon",
    [
      [470, 81.7, 130, 62, 4.7],
      [489, 80.7, 118, 61, 2.3],
      [491, 80.7, 116, 61, 1],
    ],
    0.32,
    edge,
  );
  for (const x of [70, 81, 92, 103]) {
    const y = 365 + (x - 68) * 0.94;
    seam(
      [0, 1, 2, 3, 4].map((t) => surface(wing, s * (x - t), y + t)),
      0.16,
      joint,
    );
  }
  seam(
    [42, 60, 80, 100, 120, 129].map((x) => surface(wing, s * x, 469)),
    0.4,
    joint,
  );
  pair(
    "Wingtip",
    [
      [431, 123, 126, 62, 2],
      [450, 128, 135, 62, 4],
      [469, 129, 139, 62, 5],
      [488, 135, 140, 62, 3],
      [509, 139.8, 140, 62, 0.25],
    ],
    0.65,
  );
  seam(
    [
      [32, 261],
      [38, 312],
      [44, 334],
      [52, 350],
      [64, 364],
      [99, 397],
      [113, 414],
      [123, 430],
      [130, 449],
    ].map(([x, y]) => surface(wing, s * x, y)),
    0.68,
    joint,
  );
  seam(
    [
      [47, 160],
      [51, 190],
      [52, 206],
      [52, 299],
      [52, 350],
      [52, 386],
    ].map(([x, y]) => surface(booster, s * x, y)),
    0.42,
  );
  windshield(s, [0.042, 0.48, 160, 162], [0.038, 0.59, 172, 174]);
  windshield(s, [0.55, 0.91, 163, 168], [0.65, 0.99, 175, 179]);
  windshield(s, [0.98, 1.52, 169, 180], [1.055, 1.57, 180, 192]);
  panel(
    body,
    s,
    [
      [0.2, 141, 5, 142],
      [0.2, 144, 5, 145],
    ],
    edge,
  );
  for (const y of [221, 382])
    seam(
      Array.from({ length: 17 }, (_, i) => surface(body, s * i * 1.88, y)),
      0.29,
      edge,
    );
  seam(
    [
      [25, 382],
      [29, 396],
      [33, 423],
      [36, 455],
      [36, 482],
      [35, 502],
    ].map(([x, y]) => surface(body, s * x, y)),
    0.45,
    edge,
  );
}
loft(
  "Vertical stabilizer",
  centered([
    [380, 1, 111, 2],
    [393, 4, 116, 8],
    [423, 7, 128, 22],
    [476, 8, 148, 45],
    [496, 6, 156, 53],
    [508, 4, 178, 36],
    [525, 1, 213, 4],
  ]),
  0.5,
);

// Render-only bell shells. A dark return wall keeps the mouths hollow from below.
const graphite = finish(0x25262a, 0.77),
  alloy = finish(0x837d78, 0.37),
  lip = finish(0xc6bdb2, 0.32),
  liner = finish(0x514743, 0.85);
alloy.metalness = 0.44;
lip.metalness = 0.36;
function bell(x, row, z, scale) {
  const mount = new T.Group();
  mount.position.set(x, 263 - row, z);
  mount.scale.setScalar(scale);
  scene.add(mount);
  // Raised longitudinal rails and larger bent external lines on the orbiter bells.
  if (scale === 1) {
    for (let j = 0; j < 24; j++) {
      const angle = (j * Math.PI) / 12,
        pipe = j % 6 === 0;
      const path = [
        [3, 10],
        [6, 8],
        [9, 8.65],
        [12, 10.15],
        [15, 11.85],
        [20, 13.75],
        [25, 14.77],
      ].map(([h, r], i) => {
        const a = angle + (pipe && i < 3 ? 0.15 : 0);
        return new T.Vector3(Math.cos(a) * r, -h, Math.sin(a) * r);
      });
      const rail = new T.Mesh(
        new T.TubeGeometry(
          new T.CatmullRomCurve3(path),
          24,
          pipe ? 0.48 : 0.145,
          8,
        ),
        pipe ? lip : joint,
      );
      rail.castShadow = true;
      mount.add(rail);
    }
    for (const sign of [-1, 1]) {
      const strut = new T.Mesh(new T.CylinderGeometry(1.2, 0.85, 7, 12), alloy);
      strut.position.set(sign * 10, -4, 0);
      strut.rotation.z = -sign * 0.62;
      mount.add(strut);
    }
  }
  function skin(points, mat) {
    const g = new T.LatheGeometry(
      points.map(([r, h]) => new T.Vector2(r, -h)),
      96,
    );
    const m = new T.Mesh(toCreasedNormals(g, 0.42), mat);
    m.castShadow = m.receiveShadow = true;
    mount.add(m);
  }
  skin(
    [
      [14, -3],
      [14, 1],
      [12, 2],
      [8, 3],
      [7, 6],
    ],
    graphite,
  );
  skin(
    [
      [7, 5],
      [7.6, 8],
      [9, 11],
      [11.3, 15],
      [13.2, 20],
      [14.2, 24],
      [14.4, 26],
    ],
    alloy,
  );
  skin(
    [
      [13.7, 26],
      [13.5, 24],
      [12.5, 20],
      [10.6, 15],
      [8.3, 11],
      [6.3, 6],
    ],
    liner,
  );
  skin(
    [
      [6.4, 6],
      [0, 6],
    ],
    graphite,
  );
  for (const [h, r] of [
    [1, 14],
    [5, 7.2],
    [8, 7.7],
    [11, 9.1],
    [13, 10.24],
    [15, 11.4],
    [17.5, 12.35],
    [20, 13.3],
    [22.7, 14],
    [25.5, 14.45],
  ])
    skin(
      [
        [r - 0.4, h - 0.55],
        [r + 0.28, h - 0.4],
        [r + 0.34, h + 0.3],
        [r - 0.1, h + 0.52],
      ],
      lip,
    );
  skin(
    [
      [14.5, 26],
      [13.6, 26],
      [13.6, 25.6],
    ],
    lip,
  );
}
for (const side of [-1, 1]) {
  bell(side * 59, 472, 0, 1.38);
  bell(side * 17, 511, 67, 1);
}
bell(0, 511, 93, 1);
function dishView(close = false) {
  camera.zoom = 1;
  camera.updateProjectionMatrix();
  controls.target.copy(dishBase);
  controls.target.y += close ? 96 : 59;
  camera.position.copy(dishBase);
  camera.position.x += close ? 70 : 106;
  camera.position.y += close ? 83 : 12;
  camera.position.z += close ? 97 : 203;
  controls.update();
  draw();
}
flight(camera, controls, canvas, draw);
window.addEventListener("keydown", (e) => {
  if (e.code === "KeyX") {
    controls.reset();
    return;
  }
  if (e.repeat) return;
  if (e.code === "KeyF") {
    controls.reset();
    towerIndex = (towerIndex + 1) % masts.length;
    const [x, y, z, h] = masts[towerIndex];
    const height = y + h - (towerIndex === 2 ? 110 : 62);
    controls.target.set(x, height, z);
    camera.position.set(x + 18, height - 36, z + 352);
    camera.zoom = towerIndex === 2 ? 0.68 : 1.04;
    camera.updateProjectionMatrix();
    controls.update();
    draw();
    return;
  }
  if (e.code === "KeyM") {
    controls.reset();
    dishView(true);
    controls.update();
    draw();
    return;
  }
  if (e.code === "KeyD" || e.code === "KeyP") {
    controls.reset();
    if (e.code === "KeyD") {
      dishView();
    } else {
      controls.target.set(535, -112, 2120);
      camera.position.set(947, 296, 2970);
    }
    controls.update();
    draw();
    return;
  }
  if (e.code === "KeyL" || e.code === "KeyH") {
    if (e.code === "KeyH") {
      hour = (hour + 1) % 5;
      dusk = false;
    } else dusk = !dusk;
    const t = (hour * Math.PI) / 4;
    key.position.set(
      760 * Math.cos(t),
      dusk ? 8 : 235 + 580 * Math.sin(t),
      490,
    );
    key.intensity = dusk ? 0.27 : 2;
    fill.intensity = dusk ? 0.24 : 1.14;
    rim.intensity = dusk ? 0.19 : 1.15;
    bounce.intensity = dusk ? 0.1 : 1.05;
    pad.userData.setDusk(dusk);
    draw();
    return;
  }
  if (e.code === "KeyS") {
    controls.reset();
    controls.target.set(855, -205, 12);
    camera.position.set(1240, 27, 748);
    controls.update();
    draw();
    return;
  }
  if (e.code === "KeyT") {
    external.material.color.setHex(
      external.material.color.getHex() === 0xbc5925 ? 0xeae4dd : 0xbc5925,
    );
    draw();
    return;
  }
  if (e.code === "KeyA" || e.code === "KeyB") {
    controls.reset();
    if (e.code === "KeyA") {
      controls.target.set(0, -224, 1400);
      camera.position.set(115, 82, 3680);
    } else {
      controls.target.set(453, -346, 340);
      camera.position.set(580, -216, 708);
    }
    controls.update();
    draw();
    return;
  }
  if (e.code === "KeyR") {
    controls.reset();
    controls.target.set(0, 0, 780);
    camera.position.set(1120, 1480, 3930);
    controls.update();
    draw();
    return;
  }
  if (e.code === "KeyG") {
    controls.reset();
    controls.target.set(-179, 39, 79);
    camera.position.set(21, -87, 486);
    camera.zoom = 1.22;
    camera.updateProjectionMatrix();
    controls.update();
    draw();
    return;
  }
  if (e.code === "KeyW") {
    controls.reset();
    controls.target.set(-80, 105, 0);
    camera.position.set(590, 330, 2110);
    controls.update();
    draw();
    return;
  }
  if (e.code === "KeyC") {
    if (controls.target.y === 88) {
      controls.reset();
      return;
    }
    controls.target.set(0, 88, 83);
    camera.position.set(490, 510, 900);
    camera.zoom = 5.8;
    camera.updateProjectionMatrix();
    controls.update();
    draw();
    return;
  }
  if (e.code !== "KeyE") return;
  if (controls.target.y === -218) {
    controls.reset();
    return;
  }
  controls.target.set(0, -218, 64);
  camera.position.set(260, -470, 580);
  camera.zoom = 2.1;
  camera.updateProjectionMatrix();
  controls.update();
  draw();
});
resize();
dishView();
canvas.dataset.ready = "yes";

let last = 0;
function turbineFrame(t) {
  requestAnimationFrame(turbineFrame);
  if (t - last < 40 || !pad.visible) return;
  if (
    camera.position.z > 1300 ||
    camera.position.z < 0 ||
    Math.abs(camera.position.x) > 1050
  ) {
    last = t;
    pad.userData.spin(t / 1000);
    renderer.render(scene, camera);
  }
}
requestAnimationFrame(turbineFrame);
