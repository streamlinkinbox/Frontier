import { target, encounter } from "./attack.js";
import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { animal } from "./wildlife.js";
const $ = (id) => document.getElementById(id),
  scene = new T.Scene(),
  cam = new T.PerspectiveCamera(32, 1, 0.02, 100),
  renderer = new T.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
document.body.append(renderer.domElement);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
scene.background = new T.Color(0x4e5555);
scene.fog = new T.FogExp2(scene.background, 0.053);
const env = new T.PMREMGenerator(renderer);
scene.environment = env.fromScene(new RoomEnvironment()).texture;
scene.environmentIntensity = 0.44;
const ctrl = new OrbitControls(cam, renderer.domElement);
ctrl.minDistance = 0.35;
ctrl.maxDistance = 14;
ctrl.maxPolarAngle = 1.59;
onresize = () => {
  cam.aspect = innerWidth / innerHeight;
  cam.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
};
onresize();
const floor = new T.Mesh(
  new T.PlaneGeometry(140, 140),
  new T.MeshStandardMaterial({ color: 0x68675f, roughness: 0.93 }),
);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);
const sun = new T.DirectionalLight(0xffe6ce, 2.27);
sun.position.set(-4, 6, 3);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, {
  left: -3,
  right: 3,
  bottom: -3,
  top: 3,
  near: 0.1,
  far: 15,
});
sun.shadow.normalBias = 0.005;
const rim = new T.DirectionalLight(0xd7e9ff, 3.7);
rim.position.set(2, 3, -3);
scene.add(sun, rim, new T.HemisphereLight(0xfff8ef, 0x908571, 0.86));
let model,
  playing = true,
  b = true,
  t = 0;
const cache = new Map(),
  car = target();
scene.add(car);
let strike,
  tracking = 0,
  auto = true;
ctrl.addEventListener("start", () => (auto = false));
function setup() {
  const combat = $("motion").selectedIndex === 5;
  car.visible = combat;
  model.root.position.x = 0;
  strike = encounter(b, 0);
  ctrl.maxDistance = combat ? 36 : 14;
  const size = combat ? 8 : 3;
  Object.assign(sun.shadow.camera, {
    left: -size,
    right: size,
    top: size,
    bottom: -size,
    far: 24,
  });
  sun.shadow.camera.updateProjectionMatrix();
  scene.fog.density = combat ? 0.019 : 0.053;
  $("info").textContent = combat
    ? b
      ? "Charge  /  Player vehicle"
      : "Giant hippo  /  17 m  ·  Player vehicle"
    : "Drag to orbit   ·   Scroll to inspect   ·   Right-drag to pan";
  view();
}

function view(k = 0) {
  tracking = 0;
  auto = k === 0;
  let z = Math.max(6.4, 10.4 / cam.aspect);
  ctrl.target.set(k === 2 ? -1.41 : -0.24, k === 2 ? 1.23 : 1.05, 0);
  cam.position.set(
    ...(k === 2
      ? [-3.33, 1.64, 1.9]
      : k === 1
        ? [-0.24, 1.14, z]
        : [-0.24 - z * 0.49, 1.67, z * 0.93]),
  );
  if (car.visible) {
    const x = k === 2 ? model.root.position.x - 1.5 : -0.4;
    ctrl.target.set(x, 1, 0);
    let d = Math.max(8.6, 18 / cam.aspect);
    cam.position.set(
      ...(k === 2
        ? [x - 1.55, 1.52, 3.23]
        : [x - (k ? 0 : d * 0.21), k ? 1.15 : 2.47, d]),
    );
  }
  ctrl.update();
}
function toggle() {
  if (model.fur) model.fur.visible = $("fur").checked && !$("wire").checked;
  for (const m of model.materials) m.wireframe = $("wire").checked;
}
function load(species) {
  b = species;
  if (model) scene.remove(model.root);
  if (!cache.has(b)) cache.set(b, animal(b));
  model = cache.get(b);
  scene.add(model.root);
  $("bison").classList.toggle("active", b);
  $("hippo").classList.toggle("active", !b);
  $("name").textContent = b ? "American bison" : "Common hippopotamus";
  $("coat").hidden = !b;
  $("motion").options[4].textContent = b ? "Head toss" : "Jaw display";
  $("info").textContent =
    "Drag to orbit   ·   Scroll to inspect   ·   Right-drag to pan";
  $("motion").options[5].textContent = b ? "Charge" : "Bite attack";
  toggle();
  t = 0;
  setup();
  play(true);
}
$("bison").onclick = () => load(true);
$("hippo").onclick = () => load(false);
$("fur").onchange = $("wire").onchange = toggle;
$("reset").onclick = () => view();
$("face").onclick = () => view(2);
$("side").onclick = () => view(1);
function play(v) {
  playing = v;
  $("play").textContent = v ? "Pause" : "Play";
}
$("play").onclick = () => play(!playing);
$("time").oninput = (e) => {
  play(false);
  t = +e.target.value;
};
$("replay").onclick = () => {
  t = 0;
  play(true);
};
$("motion").onchange = () => {
  setup();
  t = 0;
  play(true);
};
load(true);
const clock = new T.Clock();
renderer.setAnimationLoop(() => {
  let dt = Math.min(0.09, clock.getDelta()),
    k = $("motion").selectedIndex;
  if (playing) {
    t =
      (t +
        (dt * Number($("speed").value)) /
          [4.8, 1.28, 0.69, 5.8, 4, b ? 4 : 5][k]) %
      1;
    $("time").value = t;
  }
  if (k === 5) {
    const hit = strike(t, model, car);
    if (auto) {
      const shift = Math.max(
        -3.1,
        (car.position.x + model.root.position.x) * 0.5 + 0.34,
      );
      cam.position.x += shift - tracking;
      ctrl.target.x += shift - tracking;
      tracking = shift;
      ctrl.update();
    }
    $("info").textContent =
      (b ? "Bison charge" : "Giant hippo · 17 m") +
      "　 /　 " +
      (hit ? "CONTACT" : t < 0.13 ? "READY" : b ? "CHARGING" : "LUNGE");
  } else model.update(t, k);
  renderer.render(scene, cam);
});
