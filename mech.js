import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
const { sin, cos, PI } = Math,
  scene = new T.Scene(),
  camera = new T.PerspectiveCamera(32, 1, 0.04, 170),
  renderer = new T.WebGLRenderer({ antialias: true });
document.body.append(renderer.domElement);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFShadowMap;
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.13;
scene.background = new T.Color(0x84949a);
scene.fog = new T.FogExp2(0x637480, 0.019);
const controls = new OrbitControls(camera, renderer.domElement);
camera.position.set(7.65, 3.95, 10.25);
controls.target.set(0, 2.86, 0);
controls.minDistance = 2;
controls.maxDistance = 12.85;
controls.enableDamping = true;
controls.update();
controls.saveState();
onresize = () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  renderer.setPixelRatio(Math.min(2, devicePixelRatio));
};
onresize();
const mat = (color, metalness = 0.55, roughness = 0.45) =>
    new T.MeshStandardMaterial({ color, metalness, roughness }),
  blue = mat(0x526e87),
  edge = mat(0x829baa),
  dark = mat(0x172534, 0.74),
  joint = mat(0x313f4b, 0.79),
  black = mat(0x080f17),
  silver = mat(0xb5cbd4, 0.84, 0.26),
  gold = mat(0xf39a32),
  lamp = new T.MeshBasicMaterial({ color: 0xcaffff, toneMapped: false });
function put(parent, item, x = 0, y = 0, z = 0) {
  parent.add(item);
  item.position.set(x, y, z);
  return item;
}
const group = (...args) => put(args[0], new T.Group(), ...args.slice(1));
function part(g, m, p, ...pos) {
  let o = put(p, new T.Mesh(g, m), ...pos);
  o.castShadow = o.receiveShadow = true;
  return o;
}
function plate(p, m, points, depth, x = 0, y = 0, z = 0) {
  let path = new T.Shape(points.map(([a, b]) => new T.Vector2(a, b)));
  return part(
    new T.ExtrudeGeometry(path, { depth, bevelEnabled: false }).translate(
      0,
      0,
      -depth / 2,
    ),
    m,
    p,
    x,
    y,
    z,
  );
}
function box(p, m, x, y, z, a, b, c) {
  return part(new T.BoxGeometry(a, b, c), m, p, x, y, z);
}
function axle(p, m, x, y, z, r, l, axis = "z", sides = 36) {
  let o = part(new T.CylinderGeometry(r, r, l, sides), m, p, x, y, z);
  if (axis === "z") o.rotation.x = PI / 2;
  if (axis === "x") o.rotation.z = PI / 2;
  return o;
}
const chassis = group(scene),
  top = group(chassis, 0, 1.27, 0),
  beams = [];
// Hip yoke rises toward the central spindle, with an open underside.
for (const side of [-1, 1]) {
  const half = group(chassis);
  half.rotation.y = (-side * PI) / 2;
  plate(
    half,
    blue,
    [
      [-0.02, 0.37],
      [0.36, 0.36],
      [1.29, 0.14],
      [1.35, -0.23],
      [1.11, -0.41],
      [0.43, -0.19],
      [-0.02, -0.16],
    ],
    0.84,
  );
  plate(
    half,
    joint,
    [
      [0, -0.1],
      [0.45, -0.1],
      [1.12, -0.34],
      [1.1, -0.51],
      [0.28, -0.37],
      [0, -0.32],
    ],
    0.67,
  );
  axle(chassis, dark, 0, 0, side * 0.96, 0.29, 0.53);
}
axle(chassis, black, 0, 0.47, 0, 0.5, 0.54, "y");
plate(
  top,
  dark,
  [
    [-1.18, 0.25],
    [-0.7, 0.5],
    [0.62, 0.24],
    [1.52, -0.11],
    [1.39, -0.62],
    [0.68, -0.67],
    [-0.98, -0.28],
  ],
  1.16,
);
plate(
  top,
  blue,
  [
    [-1.15, 0.34],
    [-0.57, 0.69],
    [0.43, 0.54],
    [1.5, -0.02],
    [1.47, -0.18],
    [0.74, -0.11],
    [-1.13, 0.08],
  ],
  1.37,
);
axle(top, joint, -0.39, 0.23, 0, 0.32, 3.24);
const L = 1.51,
  M = 1.74,
  N = 0.77;
const legs = [1, -1].map((s) => {
  const pod = group(top, -0.48, 0.39, s * 1.69);
  plate(
    pod,
    blue,
    [
      [-0.99, 0.27],
      [-0.76, 0.49],
      [0.84, 0.46],
      [0.93, -0.14],
      [0.72, -0.24],
      [-0.96, -0.16],
    ],
    0.76,
  );
  plate(
    pod,
    blue,
    [
      [-0.99, -0.17],
      [-0.4, -0.14],
      [-0.54, -0.99],
      [-0.92, -0.99],
      [-1.06, -0.46],
    ],
    0.42,
    0,
    0,
    s * 0.17,
  );
  axle(pod, dark, 0.24, -0.44, 0, 0.15, 1.84, "x");
  box(top, blue, 0.23, 0.44, s * 0.77, 0.82, 0.45, 0.36);
  box(top, lamp, 0.65, 0.44, s * 0.77, 0.035, 0.17, 0.12);
  const beam = put(
    top,
    new T.SpotLight(0xb0eaff, 70, 22, 0.29, 0.6),
    0.72,
    0.44,
    s * 0.77,
  );
  beam.target = put(top, new T.Object3D(), 10, -4, s * 0.8);
  beams.push(beam);
  const thigh = group(chassis, 0, 0, s * 1.23),
    shin = group(thigh, 0, -L, 0),
    ankle = group(shin, 0, -M, 0),
    foot = group(ankle, 0, -N, 0);
  axle(thigh, dark, 0, 0, 0, 0.315, 0.73);
  plate(
    thigh,
    blue,
    [
      [-0.43, -0.28],
      [-0.29, 0.09],
      [0.18, 0.14],
      [0.46, -0.23],
      [0.32, -1.32],
      [0.1, -1.55],
      [-0.26, -1.37],
      [-0.43, -0.8],
    ],
    0.61,
  );
  axle(shin, black, 0, 0, 0, 0.25, 0.6);
  plate(
    shin,
    dark,
    [
      [-0.21, 0],
      [0.17, -0.04],
      [0.27, -0.72],
      [0.15, -1.69],
      [-0.16, -1.69],
      [-0.34, -0.86],
    ],
    0.43,
  );
  plate(
    shin,
    blue,
    [
      [-0.25, -0.44],
      [0.12, -0.29],
      [0.24, -0.73],
      [0.12, -1.46],
      [-0.23, -1.46],
      [-0.36, -0.89],
    ],
    0.48,
  );
  axle(shin, joint, -0.05, -0.87, 0, 0.265, 0.51);
  axle(ankle, dark, 0, 0, 0, 0.19, 0.45);
  plate(
    ankle,
    blue,
    [
      [-0.18, -0.1],
      [0.17, -0.1],
      [0.2, -0.68],
      [-0.14, -0.7],
    ],
    0.38,
  );
  axle(foot, dark, 0, 0, 0, 0.145, 0.37);
  plate(
    foot,
    joint,
    [
      [-0.3, -0.11],
      [-0.12, 0.04],
      [0.13, 0.05],
      [0.52, -0.12],
      [0.48, -0.19],
      [-0.31, -0.19],
    ],
    0.48,
  );
  return { thigh, shin, ankle, foot, s };
});
function pose(t) {
  chassis.position.y = 3.38 - 0.08 * cos(4 * PI * t);
  for (const { thigh, shin, ankle, foot, s } of legs) {
    const p = (t + (s === 1 ? 0.5 : 0)) % 1,
      u = Math.max(0, (p - 0.54) / 0.46),
      lift = sin(PI * u) ** 2;
    const x = 1.53 - 5.65 * p + 5.65 * (u - sin(2 * PI * u) / (2 * PI)),
      y = 0.19 + 0.59 * lift;
    const a = 0.06 + 0.33 * x - 0.35 * lift,
      dx = x - N * sin(a),
      dy = chassis.position.y - y - N * cos(a),
      d = Math.hypot(dx, dy);
    const hip =
      Math.atan2(dx, dy) +
      Math.acos(
        T.MathUtils.clamp((d * d + L * L - M * M) / (2 * L * d), -1, 1),
      );
    const knee = Math.atan2(dx - L * sin(hip), dy - L * cos(hip));
    thigh.rotation.z = hip;
    shin.rotation.z = knee - hip;
    ankle.rotation.z = a - knee;
    foot.rotation.z = -a - 0.24 * sin(2 * PI * u) * lift;
  }
}
import { buildCity } from "./city.js";
const seed =
  Number(new URLSearchParams(location.search).get("seed")) ||
  crypto.getRandomValues(new Uint32Array(1))[0];
let city;
buildCity(scene, seed).then((result) => {
  city = result;
  ui("replay").disabled = false;
  ui("replay").onclick = city.replay;
  console.log("Debris bodies", city.count);
});
put(scene, new T.HemisphereLight(0xc7e4ff, 0x876465, 1.88));
function illuminate(color, intensity, x, y, z) {
  const l = put(scene, new T.DirectionalLight(color, intensity), x, y, z);
  return l;
}
const key = illuminate(0xe5f7ff, 2.55, 4, 9, 5);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
key.shadow.normalBias = 0.018;
illuminate(0x67dcff, 2, -3, 5, -6);
illuminate(0xff815b, 0.58, -6, 1, 2);
const ui = (id) => document.getElementById(id);
let moving = false,
  phase = 0.02;
function toggle() {
  moving = !moving;
  ui("walk").textContent = moving ? "Ⅱ PAUSE" : "▶ WALK";
}
ui("walk").onclick = toggle;
ui("light").onclick = () => {
  lamp.visible = !lamp.visible;
  beams.forEach((l) => (l.visible = lamp.visible));
};
ui("reset").onclick = () => {
  controls.reset();
  camera.position.x += chassis.position.x;
  controls.target.x += chassis.position.x;
};
onkeydown = (e) => {
  if (e.code === "Space") {
    e.preventDefault();
    if (!e.repeat) toggle();
  }
};
let last = 0;
renderer.setAnimationLoop((now) => {
  const dt = Math.min(0.08, (now - last) / 1000);
  last = now;
  city?.update(dt);
  if (moving && city) {
    phase += dt * 0.44;
    if (phase > 10.02) {
      phase = 0.02;
      toggle();
    }
  }
  pose(phase);
  const x = (phase - 0.02) * 5.65,
    delta = x - chassis.position.x;
  chassis.position.x = x;
  camera.position.x += delta;
  controls.target.x += delta;
  controls.update();
  ui("status").textContent = city
    ? `SEED ${seed} · ${moving ? "WALKING" : "STANDBY"}`
    : "GENERATING CITY";
  renderer.render(scene, camera);
});
