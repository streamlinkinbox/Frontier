import { toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";
import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
const renderer = new T.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setClearColor(0x17191c);
const canvas = renderer.domElement;
document.body.append(canvas);
const scene = new T.Scene(),
  camera = new T.OrthographicCamera(-300, 300, 300, -300, 1, 3000);
camera.position.z = 1000;
const controls = new OrbitControls(camera, canvas);
controls.enablePan = false;
controls.minZoom = 0.5;
controls.maxZoom = 6;
controls.addEventListener("change", draw);
canvas.ondblclick = () => controls.reset();
function draw() {
  renderer.render(scene, camera);
}
function resize() {
  const scale = Math.max(580 / innerHeight, 360 / innerWidth) / 2;
  camera.right = innerWidth * scale;
  camera.left = -camera.right;
  camera.top = innerHeight * scale;
  camera.bottom = -camera.top;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  draw();
}
window.addEventListener("resize", resize);
const key = new T.DirectionalLight(0xfff6ee, 2);
key.position.set(4, 6, 3);
scene.add(key, new T.HemisphereLight(0xffffff, 0xbcbcc6, 1.5));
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
renderer.shadowMap.type = T.PCFSoftShadowMap;
key.position.set(340, 420, 500);
key.castShadow = true;
Object.assign(key.shadow.camera, {
  left: -310,
  right: 310,
  top: 310,
  bottom: -310,
  far: 1200,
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
  glass = finish(0x151c20, 0.18),
  edge = finish(0xbcb6b1);
// Station dimensions measured from the tip, centered on the stack axis.
const centered = (rows) => rows.map(([y, r, z = 0, d = r]) => [y, -r, r, z, d]);
loft(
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
const body = loft(
  "Orbiter",
  centered([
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
  ]),
);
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
      [449, 16, 134, 62, 7],
      [467, 16, 138, 62, 6],
      [470, 16, 138, 62, 5],
    ],
    0.51,
  );
  pair(
    "Elevon",
    [
      [469.8, 33, 129, 62, 5],
      [489, 34, 118, 61, 4],
      [492, 35, 116, 61, 3],
    ],
    0.32,
    edge,
  );
  pair(
    "Wingtip",
    [
      [431, 123, 126, 62, 2],
      [450, 128, 135, 62, 4],
      [469, 129, 139, 62, 5],
      [488, 135, 140, 62, 3],
      [509, 139, 140, 62, 1],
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
    0.65,
    edge,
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
  panel(
    body,
    s,
    [
      [1, 163, 10, 165],
      [1, 172, 14, 175],
    ],
    glass,
  );
  panel(
    body,
    s,
    [
      [12, 166, 18, 171],
      [16, 176, 21, 180],
    ],
    glass,
  );
  panel(
    body,
    s,
    [
      [19, 173, 23, 180],
      [22, 182, 26, 190],
    ],
    glass,
  );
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
    [15, 11.4],
    [20, 13.3],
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
window.addEventListener("keydown", (e) => {
  if (e.code !== "KeyE" || e.repeat) return;
  if (controls.target.y < 0) {
    controls.reset();
    return;
  }
  controls.target.set(0, -218, 64);
  camera.position.set(250, -1060, 530);
  camera.zoom = 2.2;
  camera.updateProjectionMatrix();
  controls.update();
  draw();
});
resize();
canvas.dataset.ready = "yes";
