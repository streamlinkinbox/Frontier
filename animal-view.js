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
const cache = new Map();
function view(k = 0) {
  let z = Math.max(6.4, 10.4 / cam.aspect);
  ctrl.target.set(k === 2 ? -1.41 : -0.24, k === 2 ? 1.23 : 1.05, 0);
  cam.position.set(
    ...(k === 2
      ? [-3.33, 1.64, 1.9]
      : k === 1
        ? [-0.24, 1.14, z]
        : [-0.24 - z * 0.49, 1.67, z * 0.93]),
  );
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
  toggle();
  view();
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
$("motion").onchange = () => {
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
      (t + (dt * Number($("speed").value)) / [4.8, 1.28, 0.69, 5.8, 4][k]) % 1;
    $("time").value = t;
  }
  model.update(t, k);
  renderer.render(scene, cam);
});
