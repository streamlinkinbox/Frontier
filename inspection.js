import { laboratory } from "./behavior.js";
import { filaments } from "./filaments.js";
import { specimens } from "./specimens.js";
import * as T from "three";
import { hunter } from "./spider.js";
import { createRng } from "./rock2/SpatialNoise3D.js";
const $ = (id) => document.getElementById(id),
  V = (...args) => new T.Vector3(...args),
  tau = Math.PI * 2;
const seed =
  Number(new URLSearchParams(location.search).get("seed")) ||
  crypto.getRandomValues(new Uint32Array(1))[0];
const rng = createRng(seed).float,
  phase = rng() * tau;
document.querySelector("h1").textContent = "Orb Weaver";
document.querySelector("header a").textContent = "FRONTIER   /   OBSERVER 11";
$("quest").textContent = "1 ORB · 2 COBWEB · 3 ENTRANCE · 4 SHEET";
$("health").remove();
$("seed").innerHTML = "<br>SEED " + seed + ' · <a href="?cave">CAVE MODE ↗</a>';
document.querySelector("footer").innerHTML =
  "<b>WASD</b>FLY　<b>Q E</b>HEIGHT　<b>SHIFT</b>FAST　DRAG TO LOOK<br>CLICK GROUND TO SEND BALL　<b>B</b>AUTO　<b>N</b>NEW SILK　<b>R</b>RESET　<b>P</b>PAUSE";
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
const { lay, finish } = filaments(scene),
  bronze = mat(0xa47747, 0.72, 0.32),
  N = 28 + 4 * Math.floor(rng() * 3),
  turns = 23 + Math.floor(rng() * 8);
function point(i, r) {
  const angle = (tau * i) / N,
    a =
      angle + 0.038 * Math.sin(3 * angle + phase) + 0.02 * Math.cos(5 * angle);
  r *= 1 + 0.055 * Math.cos(4 * a + phase) + 0.032 * Math.sin(3 * a);
  return V(
    -0.45 + 6.5 * r * Math.cos(a),
    5.78 + 4.86 * r * Math.sin(a),
    -5 + 0.48 * (1 - r * r),
  );
}
function strand(path, width, steps) {
  lay(path.getPoints(steps), width);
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
  mid.lerp(point(0, 0), 0.025 + 0.012 * Math.sin(i * 0.32));
  mid.y -= a.distanceTo(b) * 0.045;
  mid.z += 0.008;
  const curve = new T.QuadraticBezierCurve3(a, mid, b);
  for (let j = 0; j < 4; j++) spiral.push(curve.getPoint(j / 4));
  if (i === N * turns - 1) spiral.push(b);
}
lay(spiral, 0.012);
finish();
specimens(scene, seed);
const spider = hunter(scene, {
  ground: () => 0,
  home: V(-2, 0, 0),
  random: createRng(74).float,
  range: 1e6,
});
const ball = mesh(
  new T.SphereGeometry(0.43, 48, 32),
  mat(0xef791a, 0.53, 0.23),
  0,
  0,
  0,
);
ball.castShadow = true;
for (let i = 0; i < 3; i++) {
  const hoop = new T.Mesh(new T.TorusGeometry(0.44, 0.024, 12, 64), bronze);
  hoop.rotation.y = (i * Math.PI) / 3;
  ball.add(hoop);
}
const glow = new T.PointLight(0xff862a, 7, 4);
ball.add(glow);
glow.position.y = 0.38;
const lab = laboratory(scene, ball, spider, () => reset(true)),
  target = lab.target;
const keys = new Set();
let paused,
  hits,
  goal,
  impact,
  t = 0,
  last = performance.now();
const marker = mesh(
  new T.RingGeometry(0.46, 0.51, 64),
  new T.MeshBasicMaterial({ color: 0xffbd52, side: T.DoubleSide }),
  0,
  0.02,
  0,
);
marker.rotation.x = -Math.PI / 2;
const ray = new T.Raycaster(),
  plane = new T.Plane(V(0, 1, 0), 0);
let press;
canvas.style.cursor = "crosshair";
canvas.onpointerdown = (e) => {
  if (e.button === 0) press = [e.clientX, e.clientY];
};
canvas.onpointerup = (e) => {
  if (!press || e.button !== 0) return;
  const [x, y] = press;
  press = null;
  if (Math.hypot(x - e.clientX, y - e.clientY) > 5) return;
  const box = canvas.getBoundingClientRect();
  camera.updateMatrixWorld();
  ray.setFromCamera(
    new T.Vector2(
      (2 * (x - box.left)) / box.width - 1,
      1 - (2 * (y - box.top)) / box.height,
    ),
    camera,
  );
  const hit = ray.ray.intersectPlane(plane, V());
  if (!hit || hit.distanceTo(camera.position) > 600) return;
  goal = hit.setY(lab.height());
  marker.position.copy(goal).setY(0.02);
  marker.visible = true;
  if (impact) {
    impact = 0;
    spider.repel();
  }
};
let tracking = true;
function track(enabled) {
  tracking = enabled;
  $("frame").textContent = enabled
    ? "C · Release camera"
    : "C · Track encounter";
}
$("frame").onclick = () => track(!tracking);
track(true);
function reset(keepCamera = false) {
  marker.visible = false;
  if (!keepCamera) {
    track(true);
    document.querySelector("h1").textContent = "Orb Weaver";
    camera.position.set(0, 3.6, 13);
    camera.rotation.set(0.02, 0, 0);
  }
  spider.reset();
  target.position.set(5, 0.44, 0);
  lab.reset();
  goal = V(2, lab.height(), -0.5);
  hits = impact = 0;
  paused = false;
}
reset();
onkeydown = (e) => {
  keys.add(e.code);
  if (e.repeat) return;
  if (e.code === "KeyC") track(!tracking);
  if (/^Digit[1-4]$/.test(e.code)) {
    track(false);
    const i = Number(e.code.slice(-1)) - 1;
    camera.position.set([0, -20, 20, 40][i], i ? 3 : 3.6, i ? 10 : 13);
    camera.rotation.set(i ? -0.04 : 0.02, 0, 0);
    document.querySelector("h1").textContent = [
      "Orb Weaver",
      "Cobweb",
      "Funnel Entrance",
      "Heavy Sheet",
    ][i];
  }
  if (e.code === "KeyR") reset();
  if (e.code === "KeyP") paused = !paused;
  if (e.code === "KeyN") {
    const url = new URL(location.href);
    url.searchParams.set("seed", crypto.getRandomValues(new Uint32Array(1))[0]);
    location.assign(url);
  }
  if (e.code === "KeyB") {
    marker.visible = false;
    goal = V(target.position.x > 0 ? -5 : 5, 0.44, 0);
  }
};
onkeyup = (e) => keys.delete(e.code);
onblur = () => keys.clear();
canvas.onpointermove = (e) => {
  if (e.buttons) {
    track(false);
    camera.rotation.y -= e.movementX * 0.004;
    camera.rotation.x = T.MathUtils.clamp(
      camera.rotation.x - e.movementY * 0.004,
      -1.55,
      1.55,
    );
  }
};
renderer.setAnimationLoop((now) => {
  const frameTime = Math.min(0.07, (now - last) / 1000);
  last = now;
  const axis = (a, b) =>
    Number(keys.has("Key" + a)) - Number(keys.has("Key" + b));
  const step = V(axis("D", "A"), 0, axis("S", "W")).applyQuaternion(
    camera.quaternion,
  );
  step.y += axis("E", "Q");
  if (step.lengthSq()) track(false);
  camera.position.addScaledVector(
    step.normalize(),
    frameTime * (keys.has("ShiftLeft") ? 19 : 6),
  );
  camera.position.y = Math.max(0.12, camera.position.y);
  floor.position.set(camera.position.x, 0, camera.position.z);
  if (!paused) {
    const dt = frameTime * lab.rate();
    t += dt;
    const held = impact > 0;
    if (!held) {
      goal.y = lab.height();
      const delta = goal.clone().sub(target.position).setY(0);
      if (!marker.visible && delta.length() < 0.2)
        goal = V(5 * Math.cos(t * 1.4), 0.44, 2 + 3 * Math.sin(t * 0.85));
      const move = Math.min(
        delta.length(),
        dt *
          (marker.visible
            ? lab.speed() * 1.65
            : spider.position.distanceTo(target.position) < 3
              ? lab.speed() * 0.12
              : lab.speed()),
      );
      target.position.addScaledVector(delta.normalize(), move);
      lab.rollWheels(move * delta.x);
      ball.rotation.z -= (move * delta.x) / 0.43;
      ball.rotation.x += (move * delta.z) / 0.43;
      target.position.y = Math.max(lab.height(), target.position.y - dt * 2);
    }
    const s = spider.update(
      t,
      dt,
      target.position,
      true,
      target.position,
      false,
      held,
      lab.pose(),
    );
    if (
      !held &&
      (!marker.visible || target.position.distanceTo(goal) < 0.15) &&
      (lab.mode === 6
        ? Math.abs(target.position.x - 2.7) < 0.35 &&
          Math.abs(target.position.z) < 3
        : s.lureHit &&
          (lab.mode !== 1 || spider.grip().distanceTo(target.position) < 0.95))
    ) {
      lab.begin();
      impact = lab.mode === 1 ? 1.65 : lab.mode === 7 ? 4 : 2.7;
      hits++;
    }
    lab.draw(impact > 0, dt);
    if (impact > 0) {
      impact = Math.max(0, impact - dt);
      if (!impact) {
        if (!marker.visible)
          goal = V(
            target.position.x > 0 ? -6 : 6,
            0.44,
            2 + 3 * Math.sin(hits * 2),
          );
        spider.repel();
      }
    }
    $("state").textContent =
      (impact ? lab.label() : s.state) + " · " + hits + " GRABS";
    $("guide").textContent = impact
      ? lab.label()
      : marker.visible
        ? "DIRECTED · B FOR AUTO"
        : "";
  } else $("guide").textContent = "SIMULATION PAUSED";
  if (tracking) {
    const focus = spider.position.clone().lerp(target.position, 0.48);
    focus.y = 1.15;
    focus.x += 1.1;
    const distance = Math.max(
      7.2,
      spider.position.distanceTo(target.position) * 0.88 + 5.2,
      8 / camera.aspect,
    );
    camera.position.lerp(
      focus.clone().add(V(-0.22, 0.48, 1).multiplyScalar(distance)),
      1 - Math.exp(-frameTime * 5),
    );
    camera.lookAt(focus);
  }
  renderer.render(scene, camera);
  $("loading")?.remove();
});
