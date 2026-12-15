import * as T from "three";
import { createNoise3D } from "simplex-noise";
import { createRng } from "./rock2/SpatialNoise3D.js";
import { hunter } from "./spider.js?hunt=3";
import { spunSilk, anchors, dragline } from "./silk.js?hunt=3";
const V = (...v) => new T.Vector3(...v),
  { sin, cos, PI, abs, max, min } = Math,
  ui = (id) => document.getElementById(id);
const seed =
    Number(new URLSearchParams(location.search).get("seed")) ||
    crypto.getRandomValues(new Uint32Array(1))[0],
  r = createRng(seed).float,
  n = createNoise3D(r);
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(62, 1, 0.05, 125),
  renderer = new T.WebGLRenderer({ antialias: true }),
  canvas = renderer.domElement;
renderer.setPixelRatio(min(1.5, devicePixelRatio));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFShadowMap;
document.body.append(canvas);
scene.add(camera);
scene.background = new T.Color(0x080e13);
scene.fog = new T.FogExp2(0x0c1720, 0.047);
camera.rotation.order = "YXZ";
onresize = () => {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
};
onresize();
function add(g, m, x = 0, y = 0, z = 0) {
  const o = new T.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = o.receiveShadow = true;
  scene.add(o);
  return o;
}
const phase = r() * 6,
  axis = (z) =>
    min(1, max(0, -z * 0.043)) *
    (4.7 * sin(0.19 * z + phase) + 2.3 * sin(z * 0.32)),
  ground = (x, z) =>
    0.34 * n(x * 0.15, 1, z * 0.15) +
    0.112 * n(x * 0.46, 5, z * 0.38) +
    0.047 * n(x * 1.16, 9, z * 0.91),
  width = (z) => 9.3 + 1.45 * sin(z * 0.27 + phase) + 1.23 * sin(z * 0.46);
function surface(a, z) {
  const rough =
    n(2.7 * cos(a), 3.8 * sin(a), z * 0.18) +
    0.45 * n(8 * cos(a), 8 * sin(a), z * 0.44) +
    0.164 * n(24 * cos(a), 24 * sin(a), z * 1.37);
  return V(
    axis(z) + (width(z) + rough) * cos(a),
    3.38 + (6.54 + rough) * sin(a),
    z,
  );
}
const walls = new T.PlaneGeometry(1, 1, 190, 680),
  bed = new T.PlaneGeometry(46, 102, 240, 512)
    .rotateX(-PI / 2)
    .translate(0, 0, -25),
  stone = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.74,
    side: T.DoubleSide,
  });
for (const g of [walls, bed]) {
  const a = g.attributes.position,
    uv = g.attributes.uv,
    c = [];
  for (let i = 0; i < a.count; i++) {
    const q =
      g === walls
        ? surface(2 * PI * uv.getX(i), 26 - 102 * uv.getY(i))
        : V(a.getX(i), ground(a.getX(i), a.getZ(i)), a.getZ(i));
    a.setXYZ(i, ...q.toArray());
    const f = n(q.x * 0.47, q.y * 0.74, q.z * 0.58),
      v = n(q.x * 3, q.y * 3, q.z * 3);
    c.push(
      ...new T.Color(0x544c44)
        .lerp(new T.Color(0x273338), 0.53 + 0.45 * f)
        .multiplyScalar(1 + 0.35 * v)
        .toArray(),
    );
  }
  g.setAttribute("color", new T.Float32BufferAttribute(c, 3));
  g.computeVertexNormals();
}
const cave = add(walls, stone),
  floor = add(bed, stone);
scene.updateMatrixWorld();
// Section profiles provide cheap collision queries; sheet contact points use exact triangle hits.
function clear(q) {
  const z = q.z;
  return (
    z < 20 &&
    z > -71 &&
    q.y >= ground(q.x, z) + 0.38 &&
    ((q.x - axis(z)) / (width(z) - 1.6)) ** 2 + ((q.y - 3.38) / 5.18) ** 2 < 1
  );
}
const silk = spunSilk(scene, r);
function contact(z, a) {
  // Rays stay at constant Z; restrict triangle tests to the intersected strips.
  for (const g of [walls, bed]) {
    const { widthSegments: w, heightSegments: h } = g.parameters;
    g.setDrawRange((Math.floor(((z + 76) * h) / 102) - 1) * w * 6, 3 * w * 6);
  }
  const hit = anchors(
    [cave, floor],
    V(axis(z), 3.38, z),
    [V(cos(a), sin(a), 0)],
    24,
  )[0];
  for (const g of [walls, bed]) g.setDrawRange(0, Infinity);
  return hit;
}
for (const [z, radius] of [
  [1, 4.28],
  [-22, 3.36],
  [-48, 3.71],
]) {
  const edge = Array.from({ length: 28 }, (_, j) =>
    contact(z + r() * 2, (2 * PI * j) / 28),
  );
  silk.funnel(V(axis(z), 3.35, z - 3), radius, edge, 8);
  for (let j = 0; j < 11; j++) {
    const a = PI * r();
    silk.cable(
      contact(z + 1, a),
      contact(z + 6 + r() * 6, a + 0.34),
      0.29 + r() * 1.13,
    );
  }
}
for (let j = 0; j < 26; j++) {
  const z = 17 - j * 3.27,
    a = j % 2 ? 0 : PI,
    s = j % 2 ? 1 : -1;
  silk.sheet(
    contact(z, a - 0.46 * s),
    contact(z - 6, a - 0.4 * s),
    contact(z, a + 0.36 * s),
    contact(z - 6, a + 0.54 * s),
    0.49 + r() * 1.2,
  );
  if (j % 3 === 0)
    silk.sheet(
      contact(z, 0.89),
      contact(z - 5, 0.48),
      contact(z, 2.7),
      contact(z - 5, 2.25),
      1.2 + r(),
    );
  const left = contact(z, a - 0.31 * s),
    right = contact(z - 5, a - 0.46 * s),
    foot = (d) => {
      const x = axis(d) + s * (2 + r() * 2);
      return V(x, ground(x, d) + 0.12, d);
    };
  silk.sheet(left, right, foot(z + 1), foot(z - 6), 0.31);
}
const seals = [-7, -31, -56].map((z) => {
  const a = contact(z, PI + 0.28),
    b = contact(z, -0.29),
    c = contact(z - 1, 2.73),
    d = contact(z + 1, 0.44);
  const sheet = silk.sheet(a, b, c, d, 1.87, z);
  return { sheet, z };
});
const spider = hunter(scene, {
  ground,
  home: V(0, 0, 1.85),
  random: r,
  allowed: (q) => abs(q.x - axis(q.z)) < width(q.z) - 3.92,
  range: 140,
  // Follow the bend rather than steering into a cliff when the player disappears around it.
  route: (pos, goal) => {
    const dz = goal.z - pos.z;
    if (Math.abs(dz) > 3) {
      const z = pos.z + Math.sign(dz) * 2.6;
      return V(axis(z), ground(axis(z), z), z);
    }
    const x = axis(goal.z),
      w = width(goal.z) - 4;
    return V(T.MathUtils.clamp(goal.x, x - w, x + w), goal.y, goal.z);
  },
});
// Thrown brass bell: a moving decoy until it settles or the spider strikes it.
const bell = add(
  new T.SphereGeometry(0.24, 32, 18),
  new T.MeshStandardMaterial({
    color: 0xc58c3d,
    metalness: 0.58,
    roughness: 0.33,
  }),
);
const beacon = new T.PointLight(0xff8e25, 7, 4);
bell.add(beacon);
bell.visible = false;
const band = new T.Mesh(
  new T.TorusGeometry(0.235, 0.021, 8, 36),
  new T.MeshStandardMaterial({ color: 0x3c2c20 }),
);
band.rotation.x = PI / 2;
bell.add(band);
// A caught bell is bound with a continuous winding thread, not a material swap.
const wrapping = [];
for (let i = 0; i <= 2700; i++) {
  const a = i * 0.13,
    b = i * 0.039;
  wrapping.push(
    0.265 * Math.cos(a) * Math.cos(b),
    0.265 * Math.sin(a),
    0.265 * Math.cos(a) * Math.sin(b),
  );
}
const wrapGeo = new T.BufferGeometry();
wrapGeo.setAttribute("position", new T.Float32BufferAttribute(wrapping, 3));
wrapGeo.setDrawRange(0, 0);
bell.add(
  new T.Line(
    wrapGeo,
    new T.LineBasicMaterial({
      color: 0xdde2e6,
      transparent: true,
      opacity: 0.71,
    }),
  ),
);
let binding = 0;
let lifespan = 0;
const launch = V();
function throwBell() {
  if (bell.visible) return;
  bell.visible = true;
  lifespan = 10;
  bell.position.copy(p);
  camera.getWorldDirection(launch).multiplyScalar(9);
  launch.y += 3.2;
}
function animateBell(dt) {
  if (!bell.visible) return;
  if (binding > 0) {
    binding = Math.max(0, binding - dt);
    wrapGeo.setDrawRange(0, Math.floor(2701 * (1 - binding / 1.7)));
    if (!binding) {
      bell.visible = false;
      wrapGeo.setDrawRange(0, 0);
    }
    return;
  }
  lifespan -= dt;
  beacon.intensity = 5 + 3 * sin(17 * t);
  launch.y -= dt * 12;
  for (const dim of ["x", "z"]) {
    const next = bell.position.clone();
    next[dim] += launch[dim] * dt;
    next.y = max(next.y, ground(next.x, next.z) + 0.4);
    if (clear(next)) bell.position[dim] = next[dim];
    else launch[dim] *= -0.36;
  }
  const base = ground(bell.position.x, bell.position.z) + 0.24;
  bell.position.y += launch.y * dt;
  if (bell.position.y < base) {
    bell.position.y = base;
    launch.y *= -0.29;
    launch.x *= 0.72;
    launch.z *= 0.72;
  }
  bell.rotation.x += launch.z * dt * 3;
  if (lifespan <= 0) bell.visible = false;
}
const spin = dragline(scene, contact(0, 2.09), ground);
// Scattered gravel and silken egg clutches gathered at the margins.
for (let k = 0; k < 4; k++) {
  const g = new T.IcosahedronGeometry(1, 2),
    a = g.attributes.position;
  for (let j = 0; j < a.count; j++) {
    const v = V().fromBufferAttribute(a, j);
    v.multiplyScalar(1 + 0.24 * n(v.x + k, v.y, v.z));
    a.setXYZ(j, ...v.toArray());
  }
  g.computeVertexNormals();
  const m = new T.InstancedMesh(
    g,
    new T.MeshStandardMaterial({ color: k === 3 ? 0xafa89b : 0x453e36 }),
    950,
  );
  scene.add(m);
  m.receiveShadow = true;
  const obj = new T.Object3D();
  for (let i = 0; i < m.count; i++) {
    const z = r() * 86 - 69,
      x =
        axis(z) +
        (r() - 0.5) * (k === 3 ? 1 : 16) +
        (k === 3 ? (i % 2 ? 1 : -1) * (width(z) * 0.73) : 0),
      s = 0.018 + r() ** 4 * (k === 3 ? 0.139 : 0.21);
    obj.position.set(x, ground(x, z) + s * 0.31, z);
    obj.scale.set(s, s * (k === 3 ? 1.35 : 0.53), s);
    obj.rotation.y = r() * PI;
    obj.updateMatrix();
    m.setMatrixAt(i, obj.matrix);
  }
}
scene.add(new T.HemisphereLight(0xb2d4fc, 0x60452d, 0.65));
function light(x, y, z, color, power, reach) {
  const l = new T.PointLight(color, power, reach);
  l.position.set(x, y, z);
  scene.add(l);
  return l;
}
for (let z = 6; z > -74; z -= 14) light(axis(z) - 3, 6, z, 0xa4d6fb, 86, 17);
light(2, 4, -2, 0xffb774, 88, 14);
const moon = new T.SpotLight(0xe4f5ff, 166, 19, 1.14, 0.63);
moon.position.set(-3, 7, 1);
moon.target.position.set(0, 0, 2);
moon.castShadow = true;
moon.shadow.normalBias = 0.018;
moon.shadow.mapSize.set(1024, 1024);
scene.add(moon, moon.target);
light(0, 3, 6, 0xffca93, 26, 12);
const exit = V(axis(-67), 1.58, -67);
light(exit.x, 2, -67, 0xffc879, 320, 19);
add(
  new T.TorusGeometry(1.4, 0.049, 10, 62),
  new T.MeshBasicMaterial({ color: 0xffe3ad }),
  ...exit.toArray(),
);
const lamp = new T.SpotLight(0xfff1d6, 185, 27, 0.64, 0.65);
camera.add(lamp, lamp.target);
lamp.target.position.z = -1;
lamp.castShadow = true;
lamp.shadow.mapSize.set(1024, 1024);
lamp.shadow.normalBias = 0.025;
const particles = new T.BufferGeometry();
particles.setAttribute(
  "position",
  new T.Float32BufferAttribute(
    Array.from({ length: 16000 }, (_, i) =>
      i % 3 === 0 ? r() * 22 - 11 : i % 3 === 1 ? r() * 9 : r() * 89 - 71,
    ).slice(0, 15999),
    3,
  ),
);
const dust = new T.Points(
  particles,
  new T.PointsMaterial({
    size: 0.017,
    transparent: true,
    opacity: 0.34,
    color: 0xffedcd,
  }),
);
scene.add(dust);
const p = camera.position,
  keys = new Set();
let fly,
  health,
  won,
  flash,
  cooldown,
  active = false;
function reset() {
  keys.clear();
  bell.visible = false;
  fly = won = false;
  health = 100;
  flash = cooldown = 0;
  p.set(-1.82, ground(-1.82, 10.36) + 2.12, 10.36);
  camera.rotation.set(0.013, -0.191, 0);
  for (const s of seals) s.sheet.visible = true;
  binding = 0;
  wrapGeo.setDrawRange(0, 0);
  spin(null);
  spider.reset();
  active = false;
}
reset();
ui("seed").textContent = "HUNT 03　·　SEED " + seed;
const close = () => seals.find((s) => s.sheet.visible && abs(p.z - s.z) < 2.8);
onkeydown = (e) => {
  if (e.repeat) return;
  if (e.code === "KeyR") location.assign("./lair.html");
  if (health <= 0 || won) {
    if (e.code === "Enter") reset();
    return;
  }
  active = true;
  if (e.code === "KeyB") throwBell();
  keys.add(e.code);
  if (e.code === "KeyG") fly = !fly;
  if (e.code === "KeyL") lamp.visible = !lamp.visible;
  if (e.code === "Space" && !cooldown) {
    flash = 0.24;
    cooldown = 4;
    if (spider.position.distanceTo(p) < 14) spider.repel();
  }
  if (e.code === "KeyF" && close()) {
    close().sheet.visible = false;
  }
};
onkeyup = (e) => keys.delete(e.code);
onblur = () => keys.clear();
canvas.onclick = () => {
  active = true;
  canvas.requestPointerLock?.()?.catch(() => {});
};
onpointermove = (e) => {
  if (!document.pointerLockElement && !e.buttons) return;
  camera.rotation.y -= e.movementX * 0.0025;
  camera.rotation.x = T.MathUtils.clamp(
    camera.rotation.x - e.movementY * 0.0025,
    -1.54,
    1.54,
  );
};
let last = performance.now(),
  t = 0;
renderer.setAnimationLoop((now) => {
  const dt = Math.max(0, Math.min(0.075, (now - last) / 1000));
  last = now;
  if (won || health <= 0) return;
  t += dt;
  flash = max(0, flash - dt);
  cooldown = max(0, cooldown - dt);

  lamp.intensity = 185 + flash * 18000;
  silk.update(t);
  dust.position.x = sin(t * 0.55) * 0.51;
  const step = V(
    +keys.has("KeyD") - keys.has("KeyA"),
    fly ? +keys.has("KeyE") - keys.has("KeyQ") : 0,
    +keys.has("KeyS") - keys.has("KeyW"),
  )
    .normalize()
    .applyAxisAngle(V(0, 1, 0), camera.rotation.y)
    .multiplyScalar(
      dt * (keys.has("ShiftLeft") ? 6.3 : 3.65) * (close() ? 0.55 : 1),
    );
  for (const dim of ["x", "y", "z"]) {
    const q = p.clone();
    q[dim] += step[dim];
    if (!fly) q.y = ground(q.x, q.z) + 1.74;
    if (
      (q.distanceTo(spider.position) > 1.21 ||
        q.distanceTo(spider.position) > p.distanceTo(spider.position)) &&
      clear(q) &&
      !seals.some((s) => s.sheet.visible && abs(q.z - s.z) < 0.65)
    )
      p.copy(q);
  }
  animateBell(dt);
  const status = spider.update(
    t,
    dt,
    p,
    active,
    bell.visible && !binding ? bell.position : null,
    !active,
  );
  spin(spider.spinneret(), t, dt);
  if (status.lureHit) {
    binding = 1.7;
    launch.set(0, 0, 0);
    spider.repel();
  }
  if (status.hit) health = max(0, health - 29);
  const count = seals.filter((s) => !s.sheet.visible).length;
  won = count === 3 && p.distanceTo(exit) < 2.2;
  ui("quest").textContent = `SILK BARRIERS　${count} / 3`;
  ui("health").value = health;
  ui("state").textContent =
    (binding ? "BINDING LURE" : status.state) +
    "　·　" +
    (cooldown ? "FLASH " + Math.ceil(cooldown) + "s" : "FLASH READY");
  ui("guide").textContent = won
    ? "ESCAPED　·　ENTER TO REPLAY"
    : !health
      ? "CAUGHT　·　ENTER TO RETRY"
      : close()
        ? "F　/　CLEAR THE SHEET"
        : status.hit
          ? "SPACE　/　REPEL"
          : count === 3
            ? "REACH THE AMBER RING"
            : "B　/　THROW A LURE　·　FOLLOW THE TUNNEL";
  canvas.dataset.position = p.toArray().join(",");
  canvas.dataset.range = spider.position.distanceTo(p);
  renderer.render(scene, camera);
  ui("loading")?.remove();
});
