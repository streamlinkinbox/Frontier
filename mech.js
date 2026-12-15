import { streetLife } from "./street.js";
import * as T from "three";

const { sin, cos, PI } = Math,
  scene = new T.Scene(),
  camera = new T.PerspectiveCamera(54, 1, 0.04, 170),
  renderer = new T.WebGLRenderer({ antialias: true });
document.body.append(renderer.domElement);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFShadowMap;
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.13;
scene.background = new T.Color(0x84949a);
scene.fog = new T.FogExp2(0x637480, 0.019);
const keys = new Set(),
  velocity = new T.Vector3();
camera.rotation.order = "YXZ";
function resetView() {
  camera.position.set(chassis.position.x + 5.6, 3.55, 7.25);
  camera.lookAt(chassis.position.x, 2.84, 0);
  velocity.set(0, 0, 0);
}
const canvas = renderer.domElement;
canvas.onclick = () => canvas.requestPointerLock?.()?.catch(() => {});
onpointermove = (e) => {
  if (!city || (!document.pointerLockElement && !e.buttons)) return;
  camera.rotation.y -= e.movementX * 0.0024;
  camera.rotation.x = T.MathUtils.clamp(
    camera.rotation.x - e.movementY * 0.0024,
    -1.56,
    1.56,
  );
};
onblur = () => keys.clear();
onkeyup = (e) => keys.delete(e.code);
function fly(dt) {
  const wish = new T.Vector3(
    +keys.has("KeyD") - keys.has("KeyA"),
    0,
    +keys.has("KeyS") - keys.has("KeyW"),
  ).applyQuaternion(camera.quaternion);
  wish.y += +keys.has("KeyE") - keys.has("KeyQ");
  velocity.lerp(
    wish
      .normalize()
      .multiplyScalar(
        keys.has("ShiftLeft") ? 21 : keys.has("ControlLeft") ? 1.6 : 6.4,
      ),
    1 - Math.exp(-18 * dt),
  );
  camera.position.addScaledVector(velocity, dt);
  camera.position.y = Math.max(0.32, camera.position.y);
}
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
// Each diagonal connects the central waist block directly to a hip pin.
box(chassis, blue, 0, 0.41, 0, 0.69, 0.44, 0.57);
axle(chassis, black, 0, 0.67, 0, 0.29, 0.18, "y");
for (const side of [-1, 1]) {
  const inner = new T.Vector3(0, 0.41, side * 0.21),
    outer = new T.Vector3(0, 0, side * 0.89);
  const axis = outer.clone().sub(inner),
    mid = inner.clone().lerp(outer, 0.5);
  const link = axle(chassis, blue, ...mid.toArray(), 0.164, axis.length(), "y");
  link.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), axis.normalize());
}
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
  // Splay each complete hinge plane, rather than merely widening the hips.
  const mount = group(chassis, 0, 0, s * 0.93);
  mount.rotation.x = -s * 0.238;
  const thigh = group(mount),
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
      y =
        0.19 +
        0.59 * lift +
        (city?.roadData.elevation(chassis.position.x + x, s * 1.67) ?? 0);
    const a = 0.06 + 0.33 * x - 0.35 * lift,
      dx = x - N * sin(a),
      dy = (chassis.position.y - y) / cos(0.238) - N * cos(a),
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
    foot.rotation.x = s * 0.238;
    foot.rotation.order = "ZXY";
    foot.rotation.z = -a - 0.24 * sin(2 * PI * u) * lift;
  }
}
import { buildCity } from "./city.js";
const seed =
  Number(new URLSearchParams(location.search).get("seed")) ||
  crypto.getRandomValues(new Uint32Array(1))[0];
let city;
let animateStreet;
const ui = (id) => document.getElementById(id);
const survey = new Set();
let target,
  range = Infinity;
async function enter() {
  ui("load").textContent = `SEED ${seed}  /  GENERATING DISTRICT`;
  const result = await buildCity(scene, seed);
  const stats = await result.settle((active, frame) => {
    ui("load").textContent =
      `SETTLING RUINS  /  ${active} MOVING OF ${result.count}`;
    ui("progress").value = 1 - active / result.count;
  });
  console.log("City ready", stats);
  resetView();
  animateStreet = streetLife(scene, seed, result.roadData);
  city = result;
  ui("loading").remove();
}
function inspect() {
  const sites = city.sitesOfInterest;
  target = sites
    .filter((v) => !survey.has(v))
    .sort(
      (a, b) => a.distanceTo(camera.position) - b.distanceTo(camera.position),
    )[0];
  if (!target) {
    ui("survey").textContent = "SURVEY COMPLETE";
    return;
  }
  const delta = target
    .clone()
    .sub(camera.position)
    .applyQuaternion(camera.quaternion.clone().invert());
  range = delta.length();
  const hint =
    delta.z < 0 && Math.abs(delta.x) < 2
      ? delta.y > 2
        ? "↑"
        : delta.y < -2
          ? "↓"
          : "AHEAD"
      : delta.x > 0
        ? "→"
        : "←";
  ui("survey").textContent =
    `BREACH SURVEY ${survey.size}/${sites.length}　·　${range < 4 ? "F TO RECORD" : hint + " " + Math.ceil(range) + " M"}`;
}
put(scene, new T.HemisphereLight(0xc7e4ff, 0x876465, 1.88));
function illuminate(color, intensity, x, y, z) {
  const l = put(scene, new T.DirectionalLight(color, intensity), x, y, z);
  return l;
}
const key = illuminate(0xffe5c8, 2.55, 24, 56, 33);
scene.add(key.target);
Object.assign(key.shadow.camera, {
  left: -56,
  right: 56,
  top: 42,
  bottom: -42,
  far: 160,
});
key.shadow.camera.updateProjectionMatrix();
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
key.shadow.normalBias = 0.018;
illuminate(0x67dcff, 0.72, -3, 5, -6);
illuminate(0xff815b, 0.58, -6, 1, 2);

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
ui("reset").onclick = resetView;
ui("regenerate").onclick = () => location.assign("./mech.html");
onkeydown = (e) => {
  if (!city) return;
  keys.add(e.code);
  if (e.code === "KeyF" && target && range < 4) survey.add(target);
  if (e.code === "KeyR") ui("regenerate").click();
  if (e.code === "Space") {
    e.preventDefault();
    if (!e.repeat) toggle();
  }
};
let last = 0;
renderer.setAnimationLoop((now) => {
  const dt = Math.min(0.08, (now - last) / 1000);
  last = now;
  if (!city) return;
  fly(dt);
  animateStreet(dt, now * 0.001);
  canvas.dataset.position = camera.position.toArray().join(",");
  inspect();
  const sunPhase = (seed % 628) / 100 + now * 0.000037;
  key.intensity = 1.91 + 1.1 * sin(sunPhase);
  key.position.x = chassis.position.x + 30 * cos(sunPhase);
  key.target.position.x = chassis.position.x;
  scene.fog.density = 0.017 + 0.006 * sin(sunPhase * 2 + now * 0.00013);
  if (moving && city) {
    phase += dt * 0.44;
    if (phase > 5.02) {
      phase = 0.02;
      toggle();
    }
  }
  pose(phase);
  chassis.position.x = (phase - 0.02) * 5.65;
  ui("status").textContent =
    `SEED ${seed} · ${moving ? "WALKING" : "FREE FLIGHT"}`;
  renderer.render(scene, camera);
});

enter().catch((error) => {
  console.error(error);
  ui("load").textContent = "CITY FAILED TO SETTLE · RELOAD TO RETRY";
});
