import * as T from "three";
import { hunter } from "./spider.js";
import { createRng } from "./rock2/SpatialNoise3D.js";
const $ = (id) => document.getElementById(id),
  V = (...args) => new T.Vector3(...args),
  tau = Math.PI * 2;
document.querySelector("h1").textContent = "Orb Weaver";
document.querySelector("header a").textContent = "FRONTIER   /   INSPECTION 04";
$("quest").textContent = "32 SPOKES   /   26 TURNS";
$("health").remove();
$("seed").innerHTML = '<br>CAMERA SAFE · <a href="?cave">CAVE MODE ↗</a>';
document.querySelector("footer").innerHTML =
  "<b>WASD</b>FLY　<b>Q E</b>HEIGHT　<b>SHIFT</b>FAST　DRAG TO LOOK<br><b>B</b>REDIRECT DECOY　<b>H</b>HUNT ME　<b>R</b>RESET　<b>P</b>PAUSE";
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(57, 1, 0.04, 600),
  renderer = new T.WebGLRenderer({ antialias: true });
const canvas = renderer.domElement;
document.body.append(canvas);
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
onresize = () => {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
};
onresize();
camera.rotation.order = "YXZ";
scene.background = new T.Color(0x253a47);
scene.fog = new T.FogExp2(0x253a47, 0.014);
function mesh(g, m, x, y, z) {
  const o = new T.Mesh(g, m);
  o.position.set(x, y, z);
  scene.add(o);
  return o;
}
const mat = (color, metalness = 0, roughness = 0.52) =>
  new T.MeshStandardMaterial({ color, metalness, roughness });
const floor = mesh(
  new T.PlaneGeometry(1200, 1200),
  mat(0x283843, 0, 0.95),
  0,
  0,
  0,
);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(new T.HemisphereLight(0xe3f2ff, 0x8895aa, 1.95));
const sun = new T.DirectionalLight(0xffe1bc, 3.3);
sun.position.set(-9, 16, 8);
scene.add(sun);
sun.castShadow = true;
Object.assign(sun.shadow.camera, {
  left: -22,
  right: 22,
  top: 22,
  bottom: -22,
});
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.normalBias = 0.012;
const rim = new T.DirectionalLight(0x99dfff, 4);
rim.position.set(2, 4, -9);
scene.add(rim);
// One continuous capture spiral. Integer steps land exactly on radial threads.
const silk = mat(0xc3e8f5, 0.24, 0.29),
  bronze = mat(0xa47747, 0.72, 0.32),
  N = 32,
  turns = 26;
function point(i, r) {
  const a = (tau * i) / N;
  return V(
    6.5 * r * Math.cos(a),
    5.4 + 5 * r * Math.sin(a),
    -5 + 0.48 * (1 - r * r),
  );
}
function strand(path, width, steps) {
  return mesh(new T.TubeGeometry(path, steps, width, 6), silk, 0, 0, 0);
}
for (let i = 0; i < N; i++) {
  strand(
    new T.CatmullRomCurve3([0, 0.25, 0.5, 0.75, 1].map((r) => point(i, r))),
    0.018,
    20,
  );
  strand(new T.LineCurve3(point(i, 1), point(i + 1, 1)), 0.026, 1);
  if (i % 4 === 2) {
    const a = point(i, 1),
      b = V(Math.sign(a.x) * 7.6, a.y > 5.4 ? 10.6 : 0.35, -5);
    strand(new T.LineCurve3(a, b), 0.024, 1);
  }
}
for (const x of [-7.6, 7.6]) {
  mesh(
    new T.CylinderGeometry(0.06, 0.13, 10.8, 24),
    bronze,
    x,
    5.4,
    -5,
  ).castShadow = true;
  for (const y of [0.35, 10.6])
    mesh(new T.CylinderGeometry(0.17, 0.17, 0.15, 24), bronze, x, y, -5);
}
const spiral = [];
for (let i = 0; i < N * turns; i++) {
  const a = point(i, 0.047 + (0.94 * i) / (N * turns)),
    b = point(i + 1, 0.047 + (0.94 * (i + 1)) / (N * turns));
  const mid = a.clone().lerp(b, 0.5);
  mid.y -= a.distanceTo(b) * 0.028;
  mid.z += 0.008;
  const curve = new T.QuadraticBezierCurve3(a, mid, b);
  for (let j = 0; j < 4; j++) spiral.push(curve.getPoint(j / 4));
  if (i === N * turns - 1) spiral.push(b);
}
strand(new T.CatmullRomCurve3(spiral), 0.009, spiral.length * 2);
const spider = hunter(scene, {
  ground: () => 0,
  home: V(-2, 0, 0),
  random: createRng(74).float,
  range: 1e6,
});
const target = mesh(
  new T.SphereGeometry(0.43, 48, 32),
  mat(0xef791a, 0.53, 0.23),
  0,
  0,
  0,
);
target.castShadow = true;
for (let i = 0; i < 3; i++) {
  const hoop = new T.Mesh(new T.TorusGeometry(0.44, 0.024, 12, 64), bronze);
  hoop.rotation.y = (i * Math.PI) / 3;
  target.add(hoop);
}
const glow = new T.PointLight(0xff862a, 7, 4);
target.add(glow);
glow.position.y = 0.38;
const keys = new Set();
let hunt,
  paused,
  hits,
  goal,
  impact,
  t = 0,
  last = performance.now();
function reset() {
  camera.position.set(0, 3.6, 13);
  camera.rotation.set(0.02, 0, 0);
  spider.reset();
  target.position.set(4, 0.44, 4);
  goal = V(1, 0.44, 6);
  hits = impact = 0;
  hunt = paused = false;
}
reset();
onkeydown = (e) => {
  keys.add(e.code);
  if (e.repeat) return;
  if (e.code === "KeyR") reset();
  if (e.code === "KeyP") paused = !paused;
  if (e.code === "KeyH") hunt = !hunt;
  if (e.code === "KeyB") {
    hunt = false;
    goal = camera
      .getWorldDirection(V())
      .setY(0)
      .normalize()
      .multiplyScalar(7)
      .add(camera.position);
    goal.y = 0.44;
    goal.z = Math.max(-1, goal.z);
  }
};
onkeyup = (e) => keys.delete(e.code);
onblur = () => keys.clear();
canvas.onpointermove = (e) => {
  if (e.buttons) {
    camera.rotation.y -= e.movementX * 0.004;
    camera.rotation.x = T.MathUtils.clamp(
      camera.rotation.x - e.movementY * 0.004,
      -1.55,
      1.55,
    );
  }
};
renderer.setAnimationLoop((now) => {
  const dt = Math.min(0.07, (now - last) / 1000);
  last = now;
  const axis = (a, b) =>
    Number(keys.has("Key" + a)) - Number(keys.has("Key" + b));
  const step = V(axis("D", "A"), 0, axis("S", "W")).applyQuaternion(
    camera.quaternion,
  );
  step.y += axis("E", "Q");
  camera.position.addScaledVector(
    step.normalize(),
    dt * (keys.has("ShiftLeft") ? 19 : 6),
  );
  camera.position.y = Math.max(0.12, camera.position.y);
  floor.position.set(camera.position.x, 0, camera.position.z);
  if (!paused) {
    t += dt;
    impact = Math.max(0, impact - dt);
    const delta = goal.clone().sub(target.position).setY(0);
    const move = Math.min(delta.length(), dt * (impact ? 12 : 1.35));
    target.position.addScaledVector(delta.normalize(), move);
    target.rotation.z -= (move * delta.x) / 0.43;
    target.rotation.x += (move * delta.z) / 0.43;
    target.position.y = 0.44 + 0.93 * Math.sin((Math.PI * impact) / 0.65);
    const s = spider.update(
      t,
      dt,
      camera.position,
      true,
      hunt ? null : target.position,
    );
    if (s.lureHit || s.hit) {
      hits++;
      if (s.lureHit) {
        impact = 0.65;
        goal = V(hits % 2 ? -5 : 5, 0.44, 3 + 2 * Math.cos(hits * 2));
      }
    }
    $("state").textContent =
      (hunt ? "PLAYER" : "DECOY") +
      "  /  " +
      s.state +
      "  ·  " +
      hits +
      " HITS";
    $("guide").textContent = impact
      ? "DECOY STRUCK"
      : hunt
        ? "HUNT MODE · H TO DISENGAGE"
        : "";
  } else $("guide").textContent = "SIMULATION PAUSED";
  $("seed").firstElementChild.nextSibling.textContent = hunt
    ? "CAMERA TARGETED · "
    : "CAMERA SAFE · ";
  renderer.render(scene, camera);
  $("loading")?.remove();
});
