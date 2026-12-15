import { abyss } from "./abyss.js";
import { populate } from "./reef.js";
const reef =
  location.pathname.endsWith("reef.html") ||
  document.body.dataset.reef !== undefined;
import { ocean } from "./ocean.js";
import * as T from "three";
import { geology } from "./geology.js";
import { kelp } from "./kelp.js";
import { createRng } from "./rock2/SpatialNoise3D.js";
const seed =
    Number(new URLSearchParams(location.search).get("seed")) ||
    crypto.getRandomValues(new Uint32Array(1))[0],
  rand = createRng(seed + 100).float;
const V = (...a) => new T.Vector3(...a),
  ui = (id) => document.getElementById(id),
  { sin, cos, PI } = Math;
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(68, 1, 0.05, 145),
  renderer = new T.WebGLRenderer({ antialias: true }),
  time = { value: 0 };
document.body.append(renderer.domElement);
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.shadowMap.enabled = true;
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;
renderer.shadowMap.type = T.PCFShadowMap;
scene.background = new T.Color(0x1687a1);
scene.fog = new T.FogExp2(reef ? 0x0369a7 : 0x11627a, 0.046);
scene.add(camera);
const p = camera.position;
const forestStart =
  new URLSearchParams(location.search).get("entry") === "kelp";
p.set(...(forestStart ? [24, 4.6, 19] : [1, 4.65, 16]));
ui("entry").href = `?seed=${seed}&entry=${forestStart ? "cave" : "kelp"}`;
ui("entry").textContent = forestStart
  ? "DIVE AT CAVES ↗"
  : "DIVE IN KELP FOREST ↗";
if (reef) {
  p.set(0, 3.85, 17);
  ui("entry").href = "./sea.html";
  ui("entry").textContent = "03 / BLUE VAULT ↗";
}
const deep = reef && location.search.includes("entry=basin");
if (reef) {
  ui("basin").href =
    `./reef.html?seed=${seed}&entry=${deep ? "garden" : "basin"}`;
  if (deep) {
    scene.fog.color.set(0x032741);
    p.set(0, 1, -94);
    ui("basin").textContent = "CORAL GARDENS ↗";
  }
}
camera.rotation.order = "YXZ";
camera.rotation.x = deep ? -0.64 : reef ? -0.22 : -0.076;
onresize = () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
};
onresize();
function add(g, m, x = 0, y = 0, z = 0) {
  const o = new T.Mesh(g, m);
  o.position.set(x, y, z);
  scene.add(o);
  return o;
}
const terrain = geology(seed, reef),
  { floor, rock, n, axis, shaft } = terrain;
const sun = new T.DirectionalLight(0xc8fff1, 3.3);
sun.position.set(14, 47, -14);
scene.add(sun);
sun.castShadow = true;
Object.assign(sun.shadow.camera, {
  left: -49,
  right: 49,
  top: 49,
  bottom: -49,
  far: 158,
});
sun.shadow.camera.updateProjectionMatrix();
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.normalBias = 0.09;
scene.add(new T.HemisphereLight(0x94f4ff, 0x376b78, 1.14));
const lamp = new T.SpotLight(0xe1fffd, 32, 19, 0.57, 0.65);
camera.add(lamp, lamp.target);
lamp.target.position.set(0, 0, -1);
const sea = ocean(scene, time, p);
const substrate = new T.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.84,
  side: T.DoubleSide,
});
substrate.onBeforeCompile = (s) => {
  s.uniforms.flux = sea.map;
  s.uniforms.center = sea.origin;
  s.vertexShader =
    "varying vec3 world;\n" +
    s.vertexShader.replace(
      "#include <worldpos_vertex>",
      `#include <worldpos_vertex>
 world=worldPosition.xyz;`,
    );
  s.fragmentShader =
    "varying vec3 world;uniform sampler2D flux;uniform vec2 center;\n" +
    s.fragmentShader
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
 vec2 uv=(world.xz+world.y*vec2(-.22,.22)-center)/62.+.5;
 float grain=fract(sin(dot(floor(world*74.),vec3(12.47,9.57,1.51)))*4743.);
 diffuseColor.rgb*=.86+.24*grain;`,
      )
      .replace(
        "#include <lights_fragment_end>",
        `#include <lights_fragment_end>
 float energy=texture2D(flux,uv).r;
 float influence=1.-smoothstep(.36,.48,max(abs(uv.x-.5),abs(uv.y-.5)));
 reflectedLight.directDiffuse*=mix(1.,.47+.56*min(energy,4.),influence);`,
      );
};
const { positions, indices } = terrain.mesh();
const g = new T.BufferGeometry();
g.setAttribute("position", new T.BufferAttribute(positions, 3));
g.setIndex(new T.BufferAttribute(indices, 1));
g.computeVertexNormals();
function colorGeo(geo, sand) {
  const v = geo.attributes.position,
    colors = [];
  for (let i = 0; i < v.count; i++) {
    const x = v.getX(i),
      y = v.getY(i),
      z = v.getZ(i),
      a = n(x * 0.39, y * 0.67, z * 0.39),
      b = n(x * 2, y * 2, z * 2),
      k = 0.82 + 0.33 * a + 0.18 * b;
    const sheltered = Math.abs(x + 3) < 17 && z < 2 && z > -26 && y < 10;
    const c = new T.Color(sand ? 0x9e9c7d : 0x666b60);
    if (reef && sand && z < -33) {
      const band = n(x * 0.11, z * 0.16, y * 0.67);
      const radius = Math.hypot(x, z + 111);
      c.set(
        radius < 29
          ? 0x45383b
          : y < -34
            ? 0x827972
            : band > 0.16
              ? 0x986956
              : 0x565763,
      );
      c.multiplyScalar(0.84 + 0.29 * band);
    }
    if (!sand) c.lerp(new T.Color(0x546e34), Math.max(0, a * 0.83));
    c.multiplyScalar(k * (sheltered ? 0.52 : 1));
    colors.push(...c.toArray());
  }
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
}
colorGeo(g, false);
const formation = add(g, substrate);
formation.castShadow = formation.receiveShadow = true;
const bottom = new T.PlaneGeometry(
    reef ? 190 : 148,
    reef ? 268 : 526,
    reef ? 660 : 340,
    reef ? 950 : 1060,
  )
    .rotateX(-PI / 2)
    .translate(0, 0, reef ? -62 : -191),
  bp = bottom.attributes.position;
for (let i = 0; i < bp.count; i++) bp.setY(i, floor(bp.getX(i), bp.getZ(i)));
bottom.computeVertexNormals();
colorGeo(bottom, true);
const seabed = add(bottom, substrate);
seabed.receiveShadow = true;
seabed.castShadow = reef;
const basin = reef ? abyss(scene, terrain, createRng(seed + 39).float) : null;
// Mineral scree on the sand, with non-uniform erosion of each prototype.
for (let j = 0; j < 7; j++) {
  const geo = new T.IcosahedronGeometry(1, 3),
    a = geo.attributes.position;
  for (let i = 0; i < a.count; i++) {
    let v = V().fromBufferAttribute(a, i);
    v.multiplyScalar(1 + 0.23 * n(v.x + j, v.y * 2, v.z));
    a.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  colorGeo(geo, false);
  const rubble = new T.InstancedMesh(geo, substrate, 750),
    o = new T.Object3D();
  scene.add(rubble);
  rubble.receiveShadow = true;
  for (let i = 0; i < 750; i++) {
    const x = rand() * 94 - 47,
      z = rand() * 218 - 173,
      r = 0.042 + rand() ** 4 * 0.48;
    o.position.set(x, floor(x, z), z);
    o.scale.set(r, r * 0.52, r * 0.78);
    o.rotation.y = rand() * 6.28;
    o.updateMatrix();
    rubble.setMatrixAt(i, o.matrix);
  }
}
const plants = reef
  ? populate(scene, terrain, rand, time, p)
  : kelp(scene, terrain, rand, time, p);
const ceiling = 21;
const dust = new T.BufferGeometry(),
  coords = Float32Array.from({ length: 32000 * 3 }, (_, i) =>
    i % 3 === 1 ? rand() * 21 : rand() * 100 - 50,
  );
dust.setAttribute("position", new T.BufferAttribute(coords, 3));
const plankton = new T.Points(
  dust,
  new T.PointsMaterial({
    size: 0.024,
    color: 0xa4efff,
    transparent: true,
    opacity: 0.47,
    depthWrite: false,
  }),
);
scene.add(plankton);
// A shoal steers around rock, separates from neighbours and flees approaching divers.
// Swept cross-sections taper into a narrow caudal peduncle.
const fishGeo = new T.BufferGeometry(),
  verts = [],
  tones = [],
  triangles = [];
for (let i = 0; i <= 34; i++)
  for (let j = 0; j <= 22; j++) {
    const t = i / 34,
      a = (j / 22) * PI * 2,
      r = Math.pow(sin(PI * t), 0.63) * (0.35 + 0.96 * t),
      q = verts.length / 3;
    verts.push(
      0.052 * cos(a) * r,
      0.098 * sin(a) * r + 0.012 * sin(t * PI),
      t * 0.49 - 0.25,
    );
    const shade = new T.Color(0xb9e4ce).lerp(
      new T.Color(0x174659),
      0.5 + 0.5 * sin(a),
    );
    if (Math.abs(sin(a)) < 0.14) shade.set(0xe7c770);
    shade.multiplyScalar(0.85 + 0.15 * cos(i * 1.1));
    tones.push(...shade.toArray());
    if (i * j) triangles.push(q - 24, q - 23, q, q - 24, q, q - 1);
  }
fishGeo.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
fishGeo.setAttribute("color", new T.Float32BufferAttribute(tones, 3));
fishGeo.setIndex(triangles);
fishGeo.computeVertexNormals();
const fishMat = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.31,
    side: T.DoubleSide,
  }),
  finMat = new T.MeshStandardMaterial({ color: 0x689995, side: T.DoubleSide });
function fin(points) {
  return new T.ShapeGeometry(
    new T.Shape(points.map(([a, b]) => new T.Vector2(a, b))),
  ).rotateY(-PI / 2);
}
const tailGeo = fin([
    [0, 0.018],
    [-0.123, 0.105],
    [-0.088, 0.01],
    [-0.13, -0.11],
    [0.01, -0.016],
  ]),
  dorsal = fin([
    [0.08, 0.075],
    [0.03, 0.126],
    [-0.118, 0.1],
    [-0.162, 0.04],
  ]),
  eye = new T.SphereGeometry(0.013, 10, 8),
  pupil = new T.MeshBasicMaterial({ color: 0x031a23 });
const shoal = Array.from({ length: 36 }, () => {
  const o = add(
    fishGeo,
    fishMat,
    rand() * 12 - 3,
    3 + rand() * 6,
    8 + rand() * 4,
  );
  o.scale.setScalar(0.51 + rand() * 0.55);
  const tail = new T.Mesh(tailGeo, finMat);
  tail.position.z = -0.221;
  o.add(tail, new T.Mesh(dorsal, finMat));
  for (const side of [-1, 1]) {
    let e = new T.Mesh(eye, pupil);
    e.position.set(side * 0.038, 0.027, 0.159);
    o.add(e);
  }
  return { o, tail, v: V(rand(), 0, rand()) };
});
function swim(t, dt) {
  const center = V(),
    heading = V();
  for (const f of shoal) {
    center.add(f.o.position);
    heading.add(f.v);
  }
  center.divideScalar(shoal.length);
  heading.divideScalar(shoal.length);
  for (const { o, tail, v } of shoal) {
    let a = o.position,
      steer = center.clone().sub(a).multiplyScalar(0.44).add(heading).sub(v);
    steer.add(
      V(8 + 12 * sin(t * 0.23), 6 + sin(t * 0.4) * 2, 11 + cos(t * 0.31) * 5)
        .sub(a)
        .multiplyScalar(0.38),
    );
    for (const b of shoal) {
      const d = a.distanceToSquared(b.o.position);
      if (d > 0 && d < 1.6)
        steer.addScaledVector(a.clone().sub(b.o.position), 1.3 / d);
    }
    if (a.distanceTo(p) < 4)
      steer.addScaledVector(a.clone().sub(p).normalize(), 11);
    v.addScaledVector(steer, dt).clampLength(0.5, 3.6);
    const q = a.clone().addScaledVector(v, dt);
    if (rock(q.x, q.y, q.z) > 0.4 && q.y > floor(q.x, q.z) + 0.42 && q.y < 20)
      a.copy(q);
    else v.multiplyScalar(-1);
    o.lookAt(a.clone().add(v));
    tail.rotation.y = 0.62 * sin(t * 12 + a.x);
  }
}
// Day shafts sampled against the same shadow map as the limestone.
const rt = new T.WebGLRenderTarget(1, 1, {
    depthTexture: new T.DepthTexture(1, 1),
    type: T.HalfFloatType,
  }),
  pass = new T.Scene(),
  ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1),
  visibility = { value: null };
pass.add(
  new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms: {
        time,
        flux: sea.map,
        center: sea.origin,
        visibility,
        image: { value: rt.texture },
        depthMap: { value: rt.depthTexture },
        inv: { value: camera.projectionMatrixInverse },
        world: { value: camera.matrixWorld },
        sunMat: { value: sun.shadow.matrix },
      },
      vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader: `varying vec2 v;uniform mat4 inv,world,sunMat;uniform sampler2D image,depthMap,flux;uniform vec2 center;uniform highp sampler2DShadow visibility;uniform float time;
void main(){vec4 h=inv*vec4(v*2.-1.,texture2D(depthMap,v).r*2.-1.,1.);vec3 ray=mat3(world)*h.xyz/h.w;float stepSize=min(length(ray),39.)/22.;float sum=0.;float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
for(int i=0;i<22;i++){float d=(float(i)+jitter)*stepSize;vec3 p=world[3].xyz+normalize(ray)*d;vec3 u=(sunMat*vec4(p,1.)).xyz;float lit=texture(visibility,u+vec3(0.,0.,.0003));vec2 coord=(p.xz+vec2(-.22,.22)*p.y-center)/62.+.5;float energy=texture2D(flux,coord).r;sum+=lit*stepSize*exp(-d*.055)*(.005+.007*min(energy,3.));}
vec3 c=texture2D(image,v).rgb+sum*vec3(.29,.87,.91);gl_FragColor=vec4(c*(1.-.64*dot(v-.5,v-.5)),1.);
#include <colorspace_fragment>
}`,
    }),
  ),
);
const stations = reef
  ? [
      V(0, 3, 9),
      V(9, 2.15, 5),
      V(-8, 2.15, -5),
      V(0, 4, -20),
      V(0, -25, -66),
      V(0, -6, -111),
    ]
  : [-1, -124, -248, -390].map((z) => V(...axis(z), z));
const tags = stations.map((loc) => {
  const tag = add(
    new T.TorusGeometry(0.28, 0.034, 12, 48),
    new T.MeshBasicMaterial({ color: 0x8dffe3 }),
    ...loc.toArray(),
  );
  const glow = new T.PointLight(0x46ffdd, 9, 6);
  tag.add(glow);
  return tag;
});
let air = 180,
  done = false;
const velocity = V(),
  keys = new Set();
function scan() {
  for (const tag of tags)
    if (
      tag.visible &&
      (reef || tag === tags.find((t) => t.visible)) &&
      tag.position.distanceTo(p) < 2.15
    ) {
      tag.visible = false;
      air = Math.min(180, air + (reef ? 55 : 110));
    }
}
onkeydown = (e) => {
  keys.add(e.code);
  if (e.repeat) return;
  if (e.code === "KeyR") location.assign(reef ? "./reef.html" : "./sea.html");
  if (e.code === "KeyL") lamp.visible = !lamp.visible;
  if (e.code === "KeyF") scan();
};
onkeyup = (e) => keys.delete(e.code);
onblur = () => keys.clear();
const canvas = renderer.domElement;
canvas.onclick = () => canvas.requestPointerLock?.()?.catch(() => {});
onpointermove = (e) => {
  if (!document.pointerLockElement && !e.buttons) return;
  camera.rotation.y -= e.movementX * 0.0026;
  camera.rotation.x = T.MathUtils.clamp(
    camera.rotation.x - e.movementY * 0.0026,
    -1.55,
    1.55,
  );
};
function clear(v) {
  return (
    Math.abs(v.x) < (reef ? 71 : 49) &&
    v.z < 46 &&
    v.z > (reef ? -169 : -415) &&
    v.y < ceiling - 0.44 &&
    v.y > floor(v.x, v.z) + 0.52 &&
    rock(v.x, v.y, v.z) > 0.55 &&
    !plants.blocked?.(v) &&
    !basin?.blocked(v)
  );
}
function update(t, dt) {
  const fast = keys.has("ShiftLeft"),
    wish = V(
      +keys.has("KeyD") - keys.has("KeyA"),
      0,
      +keys.has("KeyS") - keys.has("KeyW"),
    ).applyAxisAngle(V(0, 1, 0), camera.rotation.y);
  velocity.y = 0;
  wish.y += +keys.has("KeyE") - keys.has("KeyQ");
  wish.normalize().multiplyScalar(fast ? 5.9 : 3.3);
  if (wish.lengthSq() === 0) velocity.set(0, 0, 0);
  else velocity.y = wish.y;
  if (wish.x || wish.z) {
    wish.x += 0.21 * sin(p.z * 0.12 + t * 0.63);
    wish.z += 0.12 * cos(t * 0.74 + p.x * 0.2);
  }
  velocity.lerp(wish, 1 - Math.exp(-dt * 4.5));
  const count = Math.max(1, Math.ceil((velocity.length() * dt) / 0.1));
  for (let j = 0; j < count; j++)
    for (const key of ["x", "y", "z"]) {
      const next = p.clone();
      next[key] += (velocity[key] * dt) / count;
      if (clear(next)) p.copy(next);
      else velocity[key] = 0;
    }
  const depth = ceiling - p.y,
    inside =
      !reef &&
      p.z < 3 &&
      p.z > -386 &&
      p.y < 13 &&
      Math.abs(p.x - axis(p.z)[0]) < 15;
  air = T.MathUtils.clamp(
    air + dt * (depth < 1 ? 18 : -(1 + depth * 0.021 + (fast ? 0.49 : 0))),
    0,
    180,
  );
  ui("air").value = air;
  ui("depth").textContent =
    `${depth.toFixed(1)} M　·　AIR ${Math.ceil(air / 1.8)}%`;
  ui("region").textContent =
    `${reef ? (p.z < -45 ? (Math.hypot(p.x, p.z + 111) < 29 ? "FIRE MOUNT" : "BASALT CANYON") : "CORAL GARDENS") : inside ? `VAULT ${Math.min(3, 1 + Math.floor(Math.max(0, -p.z) / 124))} / 3` : p.x > 8 ? "KELP FOREST" : "OUTER REEF"} · ${seed}`;
  for (const tag of tags) tag.lookAt(p);
  const remaining = tags
    .filter((o) => o.visible)
    .sort((a, b) => a.position.distanceTo(p) - b.position.distanceTo(p));
  const nearest = (reef ? remaining[0] : tags.find((o) => o.visible))?.position;

  ui("mission").textContent = remaining.length
    ? `SURVEY BEACONS　${tags.length - remaining.length} / ${tags.length}`
    : "ASCEND TO THE SURFACE";
  const delta = nearest
    ?.clone()
    .sub(p)
    .applyQuaternion(camera.quaternion.clone().invert());
  ui("guide").textContent =
    air < 32 && depth > 1 && !inside
      ? "LOW AIR · ASCEND TO REFILL"
      : !delta
        ? "↑　RISE TO OPEN WATER"
        : delta.length() < 2.15
          ? reef
            ? "F　/　SCAN BEACON"
            : "F　/　SCAN + REFILL AIR"
          : `${Math.abs(delta.x) < 1 && delta.z < 0 ? (delta.y > 1 ? "↑" : delta.y < -1 ? "↓" : "AHEAD") : delta.x > 0 ? "→" : "←"}　${Math.ceil(delta.length())} M`;
  if (air <= 0 || (!nearest && depth < 1)) {
    done = true;
    ui("guide").textContent =
      (air <= 0 ? "AIR DEPLETED" : "SURVEY COMPLETE") + "　·　R TO DIVE AGAIN";
  }
  const fog = reef
    ? p.z < -45
      ? 0x032741
      : 0x0369a7
    : inside
      ? 0x032337
      : 0x12667b;
  scene.fog.color.lerp(new T.Color(fog), dt * 2);
  if (reef) scene.background.copy(scene.fog.color);
  scene.fog.density =
    0.034 + 0.014 * Math.min(1, depth / 21) + 0.004 * sin(t * 0.07 + seed);
  plankton.position.x = sin(t * 0.1) * 2;
  plankton.position.y = 0.4 * cos(t * 0.31);
  renderer.domElement.dataset.position = p.toArray().join(",");
  basin?.update(t);
  plants(t, dt);
  swim(t, dt);
}
let last = performance.now();
renderer.setAnimationLoop((now) => {
  const dt = Math.min(0.075, (now - last) / 1000);
  last = now;
  if (done) return;
  time.value += dt;
  update(time.value, dt);
  rt.setSize(renderer.domElement.width, renderer.domElement.height);
  sea.render(renderer);
  if (
    Math.abs(sun.target.position.z - p.z) > 16 ||
    Math.abs(sun.target.position.x - p.x) > 16
  ) {
    sun.target.position.set(p.x, 0, p.z);
    sun.position.x = p.x + 14;
    sun.target.updateMatrixWorld();
    sun.position.z = p.z - 14;
    renderer.shadowMap.needsUpdate = true;
  }
  renderer.setRenderTarget(rt);
  renderer.render(scene, camera);
  visibility.value = sun.shadow.map.depthTexture;
  renderer.setRenderTarget(null);
  renderer.render(pass, ortho);
  ui("loading")?.remove();
});
