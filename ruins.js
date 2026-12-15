import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { createRng } from "./rock2/SpatialNoise3D.js";
import { specimen } from "./vegetation.js";
import { observer } from "./observer.js";
import { carve } from "./maze.js";
const seed =
    +new URLSearchParams(location.search).get("seed") ||
    crypto.getRandomValues(new Uint32Array(1))[0],
  r = createRng(seed).float,
  { open, id } = carve(r),
  { sin, cos, abs, PI, round } = Math;
const scene = new T.Scene(),
  cam = new T.PerspectiveCamera(68, 1, 0.04, 160),
  renderer = new T.WebGLRenderer({ antialias: true });
document.body.append(renderer.domElement);
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
onresize = () => {
  renderer.setSize(innerWidth, innerHeight);
  cam.aspect = innerWidth / innerHeight;
  cam.updateProjectionMatrix();
};
onresize();
scene.add(cam);
cam.position.set(0, 1.65, 18);
cam.rotation.x = 0.13;
scene.background = new T.Color(0xdce6cd);
scene.fog = new T.FogExp2(0xdce6cd, 0.036);
const sky = new T.HemisphereLight(0xfff9df, 0x666347, 1.25),
  sun = new T.DirectionalLight(0xffe3aa, 3),
  lamp = new T.PointLight(0xffbd70, 22, 10);
cam.add(lamp);
scene.add(sky, sun);
sun.position.set(-14, 25, 13);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, {
  left: -31,
  right: 31,
  top: 31,
  bottom: -31,
  far: 85,
});
sun.shadow.normalBias = 0.035;
const batches = new Map(),
  obj = new T.Object3D(),
  solid = [],
  stone = new RoundedBoxGeometry(1, 1, 1, 1, 0.045),
  rock = new T.IcosahedronGeometry(1, 1),
  wood = new T.CylinderGeometry(0.65, 1, 1, 10),
  leaf = new T.SphereGeometry(1, 5, 4),
  fern = specimen(1, 1, r),
  grass = specimen(0, 0, r);
function put(g, c, x, y, z, w, h, d, angle = 0, tilt = 0) {
  obj.position.set(x, y, z);
  obj.scale.set(w, h, d);
  obj.rotation.set(0, angle, tilt, "YXZ");
  obj.updateMatrix();
  if (!batches.has(g)) batches.set(g, []);
  batches
    .get(g)
    .push([
      obj.matrix.clone(),
      new T.Color(c).multiplyScalar(0.66 + 0.46 * r()),
    ]);
}
function block(x, y, z, w, h, d, a = 0, c = 0x928976) {
  put(stone, c, x, y, z, w, h, d, a);
  if (y + h / 2 > 0.32 && y - h / 2 < 1.8 && (z > 1.5 || z < -49.5))
    solid.push([x, z, w / 2, d / 2]);
}
block(0, -0.28, -16, 110, 0.5, 110, 0, 0x514936);
for (let j = -10; j <= 26; j++)
  for (let i = -2; i <= 2; i++)
    block(
      i * 1.04,
      0.01 + r() * 0.035,
      j * 1.03,
      1.02,
      0.13,
      1.01,
      r() * 0.05,
      0x786e59,
    );
for (let y = 0; y <= 16; y++)
  for (let x = -9; x <= 9; x++) {
    if (open.has(id(x, y))) {
      block(x * 3, 4, -3 * y, 3.1, 0.65, 3.1);
      block(x * 3, 0, -3 * y, 3, 0.14, 3);
      continue;
    }
    for (let k = 0; k < 6; k++)
      block(
        x * 3,
        k * 0.68 + 0.34,
        -3 * y,
        3 + r() * 0.08,
        0.69,
        3 + r() * 0.08,
        0,
        k === 5 ? 0x505838 : 0x817561,
      );
    if (y === 0 || y === 16)
      for (let k = 0; k < 4; k++)
        block(
          x * 3,
          4.36 + k * 0.63,
          -3 * y,
          3.04,
          0.63,
          3.1 - k * 0.18,
          0,
          0x686649,
        );
  }
function pillar(x, z, n) {
  for (let k = 0; k < n; k++) {
    let w = k < 2 || k === n - 1 ? 1.86 : k % 5 === 0 ? 1.54 : 1.29;
    block(
      x,
      0.28 + k * 0.56,
      z,
      w,
      0.56,
      w,
      0.05 * r(),
      k % 5 === 0 ? 0x625f4a : 0x998e72,
    );
  }
  for (let i = 0; i < 6; i++)
    put(
      rock,
      0x52632b,
      x + r() - 0.5,
      n * 0.56,
      z + r() - 0.5,
      0.49,
      0.15,
      0.47,
    );
}
for (const s of [-1, 1]) {
  for (let i = 0; i < 6; i++)
    pillar(s * (4.6 + r()), 6 + i * 4, 3 + Math.floor(r() * 10));
  for (let i = 0; i < 5; i++) {
    let x = s * (2.48 + i * 3.3);
    pillar(x, 2, 14 - i);
    for (let k = 0; k < 12 - i; k++)
      block(x, k * 0.56 + 0.28, 1.55, 3.22, 0.56, 1);
  }
  for (let j = 0; j < 4; j++)
    block(s * 2.42, 3.86 + j * 0.52, 2.27, 1.91 + j * 0.59, 0.52, 1.32);
}
for (let j = 0; j < 6; j++)
  for (let i = -3 + Math.floor(j / 2); i <= 3 - Math.floor(j / 2); i++)
    block(
      i * 2.3,
      6.17 + j * 0.55,
      1.45,
      2.31,
      0.55,
      3.47 - j * 0.28,
      0,
      j % 2 ? 0x656348 : 0x998769,
    );
for (let j = 0; j < 4; j++)
  block(0, 3.98 + j * 0.62, 1.45, 3.3, 0.63, 3, 0, 0x655f4b);
for (let i = 0; i < 42; i++) {
  let x = r() * 44 - 22,
    z = -2 - r() * 13,
    h = 7 + r() * 13;
  put(wood, 0x413629, x, 4 + h / 2, z, 0.45, h, 0.45);
  for (let j = 0; j < 8; j++) {
    let a = j * 2.4,
      b = 2 + r() * 3;
    put(
      wood,
      0x514630,
      x + cos(a) * b * 0.5,
      h * 0.71 + 4,
      z - sin(a) * b * 0.5,
      0.16,
      b * 1.45,
      0.16,
      a,
      -0.8,
    );
    for (let k = 0; k < 36; k++)
      put(
        leaf,
        0x546831,
        x + b * cos(a) + r() * 3 - 1.5,
        h * 0.71 + 4 + b * 0.5 + r() * 1.5,
        z - b * sin(a) + r() * 3 - 1.5,
        0.45 + r() * 0.6,
        0.17,
        0.39,
        a,
        r() - 0.5,
      );
  }
}
for (let i = 0; i < 24; i++) {
  let a = (i * PI) / 12;
  put(
    stone,
    0xc1a776,
    1.22 * sin(a),
    7.57 + 1.22 * cos(a),
    3.21,
    0.25,
    0.48,
    0.41,
    0,
    -a,
  );
}
for (let i = 0; i < 180; i++) {
  let x = r() * 32 - 16,
    z = 3.48,
    y = 6.45 + Math.max(0, 2.8 - abs(x) * 0.36);
  if (abs(x) < 1.6) continue;
  let n = 3 + r() * 24;
  for (let k = 0; k < n; k++) {
    x += 0.052 * sin(k * 0.6 + i);
    put(
      leaf,
      0x50652a,
      x,
      y - k * 0.14,
      z,
      0.12,
      0.19,
      0.084,
      0,
      sin(k * 3 + i),
    );
  }
}
for (let i = 0; i < 270; i++) {
  let x = r() * 88 - 44,
    z = r() * 103 - 68;
  if (abs(x) < 7 || (z < 5 && z > -51 && abs(x) < 30)) continue;
  let h = 9 + r() * 16,
    w = 0.27 + r() * 0.67;
  solid.push([x, z, w, w]);
  put(wood, 0x473929, x, h / 2, z, w, h, w);
  for (let k = 0; k < 8; k++) {
    let a = k * 2.4,
      b = 2 + r() * 3;
    put(
      wood,
      0x4a3c2d,
      x + cos(a) * w,
      0.41,
      z - sin(a) * w,
      w * 0.47,
      w * 3,
      w * 0.48,
      a,
      1.14,
    );
    put(
      wood,
      0x433a2a,
      x + cos(a) * b * 0.5,
      h * 0.75,
      z - sin(a) * b * 0.5,
      0.21,
      b * 1.4,
      0.21,
      a,
      -0.81,
    );
    for (let j = 0; j < 14; j++)
      put(
        rock,
        j % 2 ? 0x405525 : 0x647b32,
        x + b * cos(a) + r() * 3 - 1.5,
        h * 0.75 + b * 0.5 + r() * 2,
        z - b * sin(a) + r() * 3 - 1.5,
        1 + r(),
        0.34 + r() * 0.56,
        1 + r(),
        a,
        r() * 0.55,
      );
  }
}
for (let i = 0; i < 4300; i++) {
  let x = r() * 56 - 28,
    z = r() < 0.8 ? 2 + r() * 31 : -50 - r() * 16;
  if (abs(x) < 1.65) continue;
  let w = (0.26 + r() * 0.86) * Math.min(1, (abs(x) - 1.5) * 0.55);
  if (i % 6 === 0) put(rock, 0x606344, x, 0, z, w, w * 0.6, w * 0.7, r() * 6);
  else put(i % 4 ? grass : fern, 0x96a76c, x, 0, z, w, w, w, r() * 6);
}
for (const [g, items] of batches) {
  const plant = g === fern || g === grass;
  const mat = new T.MeshStandardMaterial({
    vertexColors: plant,
    side: plant ? T.DoubleSide : T.FrontSide,
  });
  mat.onBeforeCompile = (s) => {
    s.vertexShader =
      "varying vec3 wp;\n" +
      s.vertexShader.replace(
        "#include <project_vertex>",
        "#include <project_vertex>\nwp=(instanceMatrix*vec4(transformed,1.)).xyz;",
      );
    s.fragmentShader =
      `varying vec3 wp;
 float hash3(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
 float grain(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 v;for(int k=0;k<2;k++){vec3 a=i+vec3(0,0,k);v[k]=mix(mix(hash3(a),hash3(a+vec3(1,0,0)),f.x),mix(hash3(a+vec3(0,1,0)),hash3(a+vec3(1,1,0)),f.x),f.y);}return mix(v.x,v.y,f.z);}
 ` +
      s.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
 float n=grain(wp*1.7)*.5+grain(wp*7.)*.3+grain(wp*34.)*.2; diffuseColor.rgb*=.25+n*1.25;diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.38,.65,.19),smoothstep(.54,.73,n));`,
      );
  };
  const m = new T.InstancedMesh(g, mat, items.length);
  items.forEach(([a, c], i) => {
    m.setMatrixAt(i, a);
    m.setColorAt(i, c);
  });
  m.castShadow = m.receiveShadow = true;
  scene.add(m);
}
const keys = new Set(),
  move = observer(cam, renderer.domElement, keys),
  p = cam.position;
let walk = true,
  entered = false,
  won = false;
onkeydown = (e) => {
  keys.add(e.code);
  if (e.repeat) return;
  if (e.code === "KeyR")
    location.search = "?seed=" + crypto.getRandomValues(new Uint32Array(1))[0];
  if (e.code === "KeyG") {
    walk = !walk;
    if (walk && !clear(p.x, p.z)) p.set(0, 1.65, 18);
  }
};
onkeyup = (e) => keys.delete(e.code);
onblur = () => keys.clear();
function clear(x, z) {
  if (abs(x) > 26 || z > 32 || z < -63) return false;
  for (const a of [-0.31, 0.31])
    for (const b of [-0.31, 0.31]) {
      let j = round(-(z + b) / 3);
      if (j >= 0 && j <= 16 && !open.has(id(round((x + a) / 3), j)))
        return false;
    }
  return !solid.some(
    ([u, v, w, d]) => abs(x - u) < w + 0.31 && abs(z - v) < d + 0.31,
  );
}
const route = new Map([["0,16", null]]);
for (const a of route.keys()) {
  let [x, y] = a.split(",").map(Number);
  for (const b of [id(x + 1, y), id(x - 1, y), id(x, y + 1), id(x, y - 1)])
    if (open.has(b) && !route.has(b)) route.set(b, a);
}
function update(dt) {
  let v = move(dt, walk);
  if (walk) {
    if (clear(p.x + v.x, p.z)) p.x += v.x;
    if (clear(p.x, p.z + v.z)) p.z += v.z;
    p.y = 1.65;
    if (p.z < 0) entered = true;
    if (entered && p.z < -50) won = true;
  } else {
    p.add(v);
    entered = false;
  }
  const tunnel = Math.max(0, Math.min(1, 1 - p.z / 3, (p.z + 51) / 3, 5 - p.y));
  sky.intensity = 1.25 - tunnel * 1.18;
  sun.intensity = 3 * (1 - tunnel);
  lamp.intensity = 25 * tunnel;
  scene.fog.color.copy(scene.background).multiplyScalar(1 - tunnel * 0.99);
  let a = route.get(id(round(p.x / 3), round(-p.z / 3))),
    msg = won
      ? "EXIT REACHED"
      : !walk
        ? "FREE CAMERA"
        : tunnel
          ? "FIND THE FAR EXIT"
          : "ENTER THE TEMPLE";
  if (keys.has("KeyH") && a) {
    const [x, y] = a.split(",").map(Number);
    let ang = Math.atan2(x * 3 - p.x, y * 3 + p.z) + cam.rotation.y;
    msg = ["FORWARD", "RIGHT", "TURN BACK", "LEFT"][
      ((round((ang * 2) / PI) % 4) + 4) % 4
    ];
  }
  document.querySelector("span").textContent = msg + "　 /　 " + seed;
}
const clock = new T.Clock();
renderer.setAnimationLoop(() => {
  update(Math.min(clock.getDelta(), 0.06));
  renderer.render(scene, cam);
});
