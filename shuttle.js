import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import photo from "./shuttle-reference.png";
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
const texture = new T.TextureLoader().load(photo, () => {
  draw();
  canvas.dataset.ready = "yes";
});
texture.colorSpace = T.SRGBColorSpace;
// Project the visible finish only onto forward-facing surfaces. Hidden faces use plain paint.
const paint = new T.MeshStandardMaterial({ color: 0xe1dad3, roughness: 0.68 });
paint.onBeforeCompile = (s) => {
  s.uniforms.reference = { value: texture };
  s.vertexShader =
    "varying vec3 projection;\n" +
    s.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
projection=vec3(position.x/285.+.5,position.y/526.+.5,normal.z);`,
    );
  s.fragmentShader =
    "uniform sampler2D reference; varying vec3 projection;\n" +
    s.fragmentShader.replace(
      "#include <opaque_fragment>",
      `vec4 pigment=texture2D(reference,projection.xy);
outgoingLight=mix(outgoingLight,pigment.rgb,.93*pigment.a*smoothstep(.0,.45,projection.z));
#include <opaque_fragment>`,
    );
};
// Cross sections in the cropped photograph: row, left, right, depth center, depth radius.
// Depth is inferred. Ring winding runs around the longitudinal axis; cap both ends.
function loft(name, rows, power = 1) {
  const vertices = [],
    faces = [],
    N = 80;
  const curve = (v) => Math.sign(v) * Math.abs(v) ** power;
  rows.forEach(([y, l, r, z, d], i) => {
    for (let j = 0; j < N; j++) {
      const a = (j * Math.PI * 2) / N;
      vertices.push(
        (l + r + (r - l) * curve(Math.cos(a))) / 2 - 142.5,
        263 - y,
        z + d * curve(Math.sin(a)),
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
  const mesh = new T.Mesh(g, paint);
  mesh.name = name;
  scene.add(mesh);
}
loft("Tank", [
  [0, 159, 161, 0, 1],
  [4, 155, 165, 0, 5],
  [14, 148, 172, 0, 12],
  [34, 138, 182, 0, 22],
  [57, 130, 190, 0, 30],
  [88, 121, 199, 0, 39],
  [107, 116, 202, 0, 43],
  [157, 106, 207, 0, 50],
  [350, 98, 208, 0, 55],
  [420, 100, 205, 0, 52],
  [465, 110, 194, 0, 42],
]);
loft("Left stack", [
  [105, 114, 116, 0, 1],
  [120, 108, 125, 0, 9],
  [151, 100, 138, 0, 19],
  [206, 76, 137, 0, 31],
  [324, 73, 135, 0, 31],
  [355, 67, 133, 0, 32],
  [405, 60, 127, 0, 33],
  [462, 57, 124, 0, 33],
]);
loft("Right stack", [
  [100, 197, 200, 0, 2],
  [115, 187, 211, 0, 12],
  [142, 180, 218, 0, 19],
  [204, 178, 239, 0, 31],
  [342, 179, 243, 0, 32],
  [408, 180, 246, 0, 33],
  [460, 180, 246, 0, 33],
]);
loft(
  "Aft skirt",
  [
    [280, 85, 233, 0, 13],
    [347, 69, 244, 0, 21],
    [406, 36, 278, 0, 16],
    [424, 25, 284, 0, 12],
    [437, 22, 284, 0, 9],
  ],
  0.5,
);
loft(
  "Orbiter",
  [
    [130, 140, 142, 58, 1],
    [136, 135, 148, 61, 7],
    [152, 126, 154, 65, 15],
    [165, 118, 161, 71, 23],
    [185, 110, 166, 75, 29],
    [204, 106, 169, 76, 32],
    [265, 102, 171, 76, 35],
    [380, 97, 172, 76, 38],
    [407, 92, 181, 76, 42],
    [454, 89, 187, 76, 46],
    [488, 87, 189, 76, 45],
    [511, 100, 170, 76, 34],
  ],
  0.88,
);
loft(
  "Port wing",
  [
    [235, 107, 113, 56, 3],
    [315, 94, 120, 56, 9],
    [351, 78, 120, 56, 10],
    [390, 45, 120, 56, 10],
    [416, 23, 120, 56, 9],
    [445, 10, 120, 56, 8],
    [475, 2, 120, 56, 7],
    [489, 0, 102, 56, 5],
    [490, 0, 13, 56, 3],
    [506, 0, 6, 56, 2],
  ],
  0.48,
);
loft(
  "Starboard wing",
  [
    [235, 160, 169, 56, 3],
    [315, 160, 182, 56, 9],
    [351, 160, 199, 56, 10],
    [390, 160, 237, 56, 10],
    [412, 160, 256, 56, 9],
    [444, 160, 269, 56, 8],
    [480, 160, 275, 56, 7],
    [484, 169, 276, 56, 5],
    [485, 258, 276, 56, 3],
    [510, 273, 276, 56, 2],
  ],
  0.48,
);
loft("Fin", [
  [377, 136, 139, 111, 4],
  [407, 126, 143, 125, 18],
  [477, 109, 133, 152, 47],
  [511, 103, 115, 166, 41],
  [525, 103, 105, 205, 3],
]);
resize();
