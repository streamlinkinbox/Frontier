import { Sky } from "three/addons/objects/Sky.js";
import { wakes } from "./wakes.js";
import { observer } from "./observer.js";
import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { simulation, nx, nz, top, cell, finish } from "./impact.js";
import { createRng } from "./rock2/SpatialNoise3D.js";
const $ = (id) => document.getElementById(id),
  seed =
    Number(new URLSearchParams(location.search).get("seed")) ||
    crypto.getRandomValues(new Uint32Array(1))[0],
  r = createRng(seed ^ 9531).float,
  V = (...a) => new T.Vector3(...a),
  { sin, cos, abs, min, max, exp, pi } = Math;
$("seed").textContent = "SEED " + seed;
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(58, 1, 0.13, 1400),
  renderer = new T.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(min(devicePixelRatio, 1.5));
document.body.append(renderer.domElement);
onresize = () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
};
onresize();
scene.fog = new T.FogExp2(0x72808c, 0.0064);
scene.add(new T.HemisphereLight(0xd7e4ff, 0x7b7772, 1.51));
const sun = new T.DirectionalLight(0xe4ecff, 1.92);
sun.position.set(9, 5, -4);
scene.add(sun);
const time = { value: 0 };
const noise = `float hash(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+31.32);return fract((q.x+q.y)*q.z);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}float fb(vec2 p){float a=.53,v=0.;for(int i=0;i<5;i++){v+=a*n(p);p=mat2(1.7,1.19,-1.19,1.7)*p+17.;a*=.5;}return v;}`;
const ribbons = wakes(scene, time, noise);
const sky = new Sky();
sky.scale.setScalar(1000);
scene.add(sky);
const atmosphere = sky.material.uniforms;
atmosphere.time = time;
atmosphere.turbidity.value = 13;
atmosphere.rayleigh.value = 1.7;
atmosphere.mieCoefficient.value = 0.018;
atmosphere.cloudCoverage.value = 0.86;
atmosphere.cloudDensity.value = 1.35;
atmosphere.cloudSpeed.value = 0.000006;
// Compress the sky radiance without changing exposure on the fire sprites.
sky.material.fragmentShader = sky.material.fragmentShader.replace(
  "gl_FragColor = vec4( texColor, 1.0 );",
  `vec2 ashUV=direction.xz/(.38+max(direction.y,0.));
   float soot=clamp(.52+.42*fbm(ashUV*1.65+vec2(time*.005,0.),time*.002),0.,1.);
   float light=smoothstep(-.55,.92,cosTheta-.48*soot);
   vec3 radiance=max(texColor,vec3(0.));
   vec3 ash=mix(vec3(.011,.016,.024),vec3(.19,.245,.28),light*light);
   vec3 cloud=ash*(1.22-.85*soot)+vec3(.045,.06,.072)*radiance/(1.+radiance);
   gl_FragColor=vec4(mix(vec3(.155,.201,.242),cloud,smoothstep(-.07,.42,direction.y)),1.);`,
);
function daylight() {
  const azimuth = 0.4 + time.value * 0.0015;
  sun.position
    .set(sin(azimuth), 0.29 + 0.09 * sin(time.value * 0.003), -cos(azimuth))
    .normalize();
  atmosphere.sunPosition.value.copy(sun.position);
  sky.position.copy(camera.position);
}
const smoke = [],
  lights = [],
  fires = [];
function puff(p, size, age, speed, kind = 0) {
  smoke.push({
    x: p.x,
    y: p.y,
    z: p.z,
    size,
    age: 0,
    life: age,
    speed,
    kind,
    key: r() * 46,
  });
}
function glow(p, size, life, kind = 1) {
  lights.push({ p: p.clone(), size, life, age: 0, kind });
}
function event(kind, p, s, v, o, t) {
  if (kind === "trail") {
    if (o.samples % 4 === 1) ribbons.add(o, t);
    puff(p, max(0.92, s * 0.92), 1.4 + r(), 1.15 + r() * 0.38, -1);
    return;
  }
  const impact = kind === "impact",
    skid = kind === "skid";
  glow(p, s * (skid ? 3 : 12), skid ? 0.26 : 0.61);
  if (impact || skid) {
    fires.push({ p: p.clone(), s, age: 0, life: skid ? 3 : 14 + r() * 16 });
    if (fires.length > 320) fires.shift();
  }
  for (let i = 0; i < (skid ? 2 : impact ? 22 : 8); i++) {
    const a = r() * 6.283,
      k = r() * s * 1.1;
    const q = p.clone().add(V(k * cos(a), 0, k * sin(a)));
    puff(q, s * (0.6 + r()), 1 + r() * 2.8, 3 + r() * 9, impact ? 2 : 0);
  }
}
let sim = simulation(seed, event),
  { car } = sim;
// The grid is shared by impact deformation, tyres and debris contacts.
const ground = new T.PlaneGeometry(
  240,
  (nz - 1) * cell,
  nx - 1,
  nz - 1,
).rotateX(-Math.PI / 2);
const pos = ground.attributes.position;
for (let j = 0; j < nz; j++)
  for (let i = 0; i < nx; i++)
    pos.setXYZ(j * nx + i, (i - 192) * cell, 0, top - j * cell);
// Reverse the winding after reversing the row order.
const index = ground.index.array;
for (let i = 0; i < index.length; i += 3)
  [index[i], index[i + 1]] = [index[i + 1], index[i]];
ground.setAttribute("burn", new T.BufferAttribute(sim.burn, 1));
const soil = new T.MeshStandardMaterial({ roughness: 0.86 });
const wheelShadow = { value: V(500, 0, 0) };
soil.onBeforeCompile = (shader) => {
  shader.uniforms.wheelShadow = wheelShadow;
  shader.vertexShader =
    "attribute float burn; varying float scorch; varying vec3 world;\n" +
    shader.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\nworld=position;scorch=burn;",
    );
  shader.fragmentShader =
    noise +
    "uniform vec3 wheelShadow; varying vec3 world; varying float scorch;\n" +
    shader.fragmentShader.replace(
      "#include <color_fragment>",
      `#include <color_fragment>
vec2 q=world.xz;float m=fb(q*.23),d=fb(vec2(q.y*.019,q.x*.001)+m*.086);float fine=n(q*13.);float shade=smoothstep(.26,.51,d);vec3 ash=mix(vec3(.046,.063,.095),vec3(.298,.334,.351),shade);ash*=.61+.58*m+.22*fine;diffuseColor.rgb=mix(ash,vec3(.021,.019,.018)*(.41+1.3*m),smoothstep(.04,.92,scorch+.14*(fine-.5)));
vec2 delta=q-wheelShadow.xy;float a=wheelShadow.z;delta=mat2(cos(a),sin(a),-sin(a),cos(a))*delta;diffuseColor.rgb*=1.-.86*exp(-dot(delta*vec2(.72,.39),delta*vec2(.72,.39)));`,
    );
};
const terrain = new T.Mesh(ground, soil);
terrain.frustumCulled = false;
scene.add(terrain);
const horizon = new T.Mesh(
  new T.PlaneGeometry(2100, 1900).rotateX(-Math.PI / 2),
  new T.MeshBasicMaterial({ color: 0x59616a }),
);
horizon.position.set(0, -4.5, -350);
scene.add(horizon);
let revision = -1;
function surface() {
  if (revision === sim.stats.revision) return;
  revision = sim.stats.revision;
  const normals = ground.attributes.normal;
  for (let i = 0; i < sim.heights.length; i++) {
    const h = sim.heights[i];
    if (pos.getY(i) === h && sim.burn[i] === 0) continue;
    pos.setY(i, h);
    const a = sim.heights;
    normals.setXYZ(
      i,
      (a[i - 1] || 0) - (a[i + 1] || 0),
      2 * cell,
      (a[i + nx] || 0) - (a[i - nx] || 0),
    );
  }
  pos.needsUpdate =
    normals.needsUpdate =
    ground.attributes.burn.needsUpdate =
      true;
}
// Soft volumetric-looking soot and dust billows, ordered back to front.
function sprites(cap, additive) {
  const g = new T.InstancedBufferGeometry(),
    quad = new T.PlaneGeometry(2, 2);
  g.setIndex(quad.index);
  g.setAttribute("position", quad.attributes.position);
  const data = new T.InstancedInterleavedBuffer(new Float32Array(cap * 8), 8);
  data.setUsage(T.DynamicDrawUsage);
  g.setAttribute("center", new T.InterleavedBufferAttribute(data, 4, 0));
  g.setAttribute("params", new T.InterleavedBufferAttribute(data, 4, 4));
  const material = new T.ShaderMaterial({
    uniforms: { time },
    transparent: true,
    depthWrite: false,
    blending: additive ? T.AdditiveBlending : T.NormalBlending,
    vertexShader: `attribute vec4 center,params;varying vec2 st;varying vec4 v;varying float dist;void main(){vec4 q=viewMatrix*vec4(center.xyz,1.);dist=-q.z;st=position.xy;v=params;q.xy+=position.xy*center.w*vec2(params.w,1.);gl_Position=projectionMatrix*q;}`,
    fragmentShader:
      noise +
      `varying vec2 st;varying vec4 v;varying float dist;uniform float time;void main(){float l=length(st);if(l>1.)discard;float haze=exp(-dist*dist*.000023);${additive ? `float strength=pow(max(0.,1.-l),4.);vec3 col=mix(vec3(1.,.16,.021),vec3(1.,.88,.54),exp(-l*14.));gl_FragColor=vec4(col,strength*v.x*haze);` : `vec2 uv=st*1.87+vec2(v.y,v.y*.62-time*.26);float a=fb(uv);float edge=smoothstep(0.,.51,1.-l+(a-.64)*1.08);vec3 c=mix(vec3(.012,.019,.033),vec3(.065,.082,.11),a*.68+.27*st.x);if(v.z>1.)c=mix(vec3(.073,.087,.104),vec3(.32,.35,.37),a);c=mix(vec3(.163,.21,.26),c,haze);gl_FragColor=vec4(c,edge*v.x*smoothstep(.6,4.,dist));`}
#include <colorspace_fragment>
}`,
  });
  const mesh = new T.Mesh(g, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = additive ? 2 : 1;
  scene.add(mesh);
  let i = 0;
  return {
    push(x, y, z, size, alpha, key = 0, kind = 0, aspect = 1) {
      if (i >= cap || size < 0.001) return;
      data.array.set([x, y, z, size, alpha, key, kind, aspect], 8 * i++);
    },
    flush() {
      g.instanceCount = i;
      data.needsUpdate = true;
      i = 0;
    },
  };
}
const soot = sprites(7800, false),
  fire = sprites(5200, true);
const stone = new T.IcosahedronGeometry(1, 2),
  vertices = stone.attributes.position;
for (let i = 0; i < vertices.count; i++) {
  const p = V().fromBufferAttribute(vertices, i);
  p.multiplyScalar(
    0.89 + 0.18 * sin(8 * p.x + 3 * p.z) * cos(7 * p.y) + 0.09 * sin(13 * p.z),
  );
  vertices.setXYZ(i, ...p.toArray());
}
stone.computeVertexNormals();
let chunks = new T.InstancedMesh(
    stone,
    new T.MeshStandardMaterial({ color: 0x211e20, roughness: 0.94 }),
    1650,
  ),
  dummy = new T.Object3D();
chunks.frustumCulled = false;
scene.add(chunks);
const settled = new Map(),
  gravel = new T.IcosahedronGeometry(1, 0);
function syncDeposits() {
  for (const key of sim.dirty) {
    const all = sim.deposits.get(key);
    for (const meteor of [true, false]) {
      const batch = key + meteor,
        items = all.filter((o) => o.meteor === meteor);
      if (!items.length) continue;
      let mesh = settled.get(batch);
      if (!mesh || items.length > mesh.instanceMatrix.count) {
        if (mesh) {
          scene.remove(mesh);
          mesh.dispose();
        }
        mesh = new T.InstancedMesh(
          meteor ? stone : gravel,
          chunks.material,
          Math.max(16, items.length * 2),
        );
        settled.set(batch, mesh);
        scene.add(mesh);
      }
      mesh.count = items.length;
      items.forEach(({ x, z, size, angle }, i) => {
        dummy.position.set(
          x,
          sim.height(x, z) + size * (meteor ? 0.18 : 0.33),
          z,
        );
        dummy.scale.set(size, size * 0.81, size * 0.93);
        dummy.rotation.set(angle * 3, angle * 4, 1);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
  }
  sim.dirty.clear();
}
function particles(dt) {
  syncDeposits();
  const active = sim.rocks.length + sim.debris.length;
  if (active > chunks.instanceMatrix.count) {
    scene.remove(chunks);
    chunks.dispose();
    chunks = new T.InstancedMesh(stone, chunks.material, active * 2);
    chunks.frustumCulled = false;
    scene.add(chunks);
  }
  let n = 0;
  for (const o of [...sim.rocks, ...sim.debris]) {
    dummy.position.copy(o.p);
    dummy.scale.set(o.size, o.size * 0.81, o.size * 0.93);
    dummy.rotation.set(o.life * 3, o.life * 4, 1);
    dummy.updateMatrix();
    chunks.setMatrixAt(n++, dummy.matrix);
    if (o.bounces === undefined) {
      fire.push(
        o.p.x + o.size * 0.24,
        o.p.y - o.size * 0.55,
        o.p.z + o.size * 1.05,
        o.size * 1.9,
        2.55,
      );
      fire.push(
        o.p.x + o.size * 0.24,
        o.p.y - o.size * 0.55,
        o.p.z + o.size * 1.05,
        o.size * 0.42,
        1.24,
        0,
        0,
        7,
      );
      fire.push(o.p.x, o.p.y, o.p.z, o.size * 3, 1.6);
      const ds = 0.0036 * o.size;
      for (let j = 0; j < 23; j++)
        fire.push(
          o.p.x - o.v.x * j * ds,
          o.p.y - o.v.y * j * ds,
          o.p.z - o.v.z * j * ds,
          o.size * (1.64 - 0.046 * j),
          0.62,
        );
    } else if (o.life < 1.75 && o.size < 0.25)
      fire.push(o.p.x, o.p.y, o.p.z, 0.69, (1.75 - o.life) * 0.8);
  }
  chunks.count = n;
  chunks.instanceMatrix.needsUpdate = true;
  for (let i = fires.length - 1; i >= 0; i--) {
    const f = fires[i],
      p = f.p;
    if ((f.age += dt) > f.life) {
      fires.splice(i, 1);
      continue;
    }
    const s = f.s;
    if (r() < dt * 6) puff(p, s * 1.65, 6 + r() * 5, 3 + r() * 3);
    for (let j = 0; j < 12; j++) {
      const x = p.x + sin(j * 78) * s * 2.93,
        z = p.z + cos(j * 12) * s * 2.73;
      fire.push(
        x,
        sim.height(x, z) + 0.16,
        z,
        s * (0.33 + r() * 0.48),
        (0.4 + r()) * min(1, f.life - f.age),
      );
    }
  }
  for (let i = smoke.length - 1; i >= 0; i--) {
    const p = smoke[i];
    if ((p.age += dt) > p.life) {
      smoke.splice(i, 1);
      continue;
    }
    p.y += p.speed * dt;
    p.x -= dt * (1.65 + 0.6 * sin(p.key + p.age));
    p.z += dt * cos(p.key);
    p.dist =
      (p.x - camera.position.x) ** 2 +
      (p.y - camera.position.y) ** 2 +
      (p.z - camera.position.z) ** 2;
  }
  smoke.sort((a, b) => b.dist - a.dist);
  for (const p of smoke) {
    const f = p.age / p.life;

    if (p.kind === -1 && p.age < 0.48)
      fire.push(p.x, p.y, p.z, p.size * 1.65, 1.24 * (1 - p.age / 0.48) ** 2);
    soot.push(
      p.x,
      p.y,
      p.z,
      p.size * (1 + f * 1.8) + 0.67 * p.age,
      0.42 * (1 - f) ** 1.3,
      p.key,
      p.kind,
    );
  }
  soot.flush();
  for (let i = lights.length - 1; i >= 0; i--) {
    const l = lights[i];
    if ((l.age += dt) > l.life) lights.splice(i, 1);
    else fire.push(...l.p.toArray(), l.size, 1.86 * (1 - l.age / l.life));
  }
  fire.flush();
}
const rover = new T.Group(),
  tires = [];
scene.add(rover);
function part(g, c, x, y, z, lit = false) {
  const o = new T.Mesh(
    g,
    new T.MeshStandardMaterial({
      color: c,
      metalness: 0.34,
      roughness: 0.43,
      emissive: lit ? c : 0,
    }),
  );
  o.position.set(x, y, z);
  rover.add(o);
  return o;
}
const box = (x, y, z, w, h, d, c, lit) =>
  part(new RoundedBoxGeometry(w, h, d, 3, 0.06), c, x, y, z, lit);
box(0, 0.64, 0, 2.16, 0.65, 4.31, 0xb06032);
box(0, 0.39, 0, 2.22, 0.21, 4.48, 0x202026);
box(0, 1.18, 0.28, 1.88, 0.84, 2.43, 0x17242b);
box(0, 1.63, 0.32, 1.96, 0.14, 2.53, 0x884421);
box(0, 0.74, 2.18, 1.93, 0.31, 0.16, 0x201e1c);
for (const s of [-1, 1]) {
  box(0.7 * s, 0.77, 2.27, 0.46, 0.14, 0.04, 0xff3512, true);
  box(0.7 * s, 0.73, -2.16, 0.48, 0.19, 0.1, 0xffedbf, true);
  box(s * 0.9, 1.22, 0.28, 0.1, 0.82, 0.12, 0x302b29);
  box(s * 0.88, 1.2, 1.44, 0.17, 0.8, 0.17, 0x87492e);
  box(s * 0.84, 1.79, 0.34, 0.075, 0.18, 2.57, 0x23252c);
  for (const end of [-1, 1]) {
    box(s * 0.01, 1.87, end * 0.95 + 0.29, 1.83, 0.06, 0.09, 0x15171c);
    const g = new T.Group();
    g.position.set(1.02 * s, 0.49, 1.39 * end);
    tires.push(g);
    rover.add(g);
    for (const [radius, w, c] of [
      [0.49, 0.46, 0x16171a],
      [0.28, 0.48, 0x535459],
      [0.19, 0.49, 0x252733],
    ])
      g.add(
        new T.Mesh(
          new T.CylinderGeometry(radius, radius, w, 24).rotateZ(Math.PI / 2),
          new T.MeshStandardMaterial({ color: c }),
        ),
      );
    for (let k = 0; k < 22; k++) {
      const a = (k * Math.PI) / 11,
        o = box(
          0,
          0.484 * cos(a),
          0.484 * sin(a),
          0.47,
          0.046,
          0.097,
          0x19191a,
        );
      o.rotation.x = a;
      g.add(o);
    }
  }
}
const keys = new Set();
let view = 0;
camera.position.set(0, 3.1, 5);
camera.lookAt(0, 11.2, -34);
const fly = observer(
  camera,
  renderer.domElement,
  keys,
  () => car.state === "ready",
);
function start() {
  if (car.state === "ready") {
    // Preview duration must not change the race seed's starting conditions.
    $("controls").textContent =
      "WASD DRIVE · SPACE BRAKE · C VIEW · V OBSERVE · R NEW SEED";
    for (const m of settled.values()) {
      scene.remove(m);
      m.dispose();
    }
    settled.clear();
    ribbons.reset();
    sim = simulation(seed, event);
    car = sim.car;
    ground.attributes.burn.array = sim.burn;
    revision = -1;
    smoke.length = fires.length = lights.length = 0;
    carry = 0;
    prime();
    car.state = "running";
    $("msg").innerHTML = "";
  } else if (car.state !== "running") location.search = "?seed=" + seed;
}
$("msg").innerHTML = "<button>ENTER　 /　 OPTIONAL RACE</button>";
$("msg").onclick = start;
onkeydown = (e) => {
  keys.add(e.code);
  if (e.repeat) return;
  if (e.code === "KeyV" && car.state !== "ready")
    location.search = "?seed=" + seed;
  if (e.code === "Enter") start();
  if (e.code === "KeyC") view = 1 - view;
  if (e.code === "KeyR")
    location.search = "?seed=" + crypto.getRandomValues(new Uint32Array(1))[0];
};
onkeyup = (e) => keys.delete(e.code);
onblur = () => keys.clear();
function pov(dt) {
  const p = car.p;
  rover.position.copy(p);
  rover.rotation.set(
    Math.atan2(sim.height(p.x, p.z - 1.4) - sim.height(p.x, p.z + 1.4), 2.8),
    -car.yaw,
    Math.atan2(sim.height(p.x + 1, p.z) - sim.height(p.x - 1, p.z), 2),
    "YXZ",
  );
  for (const o of tires) o.rotation.x -= (car.speed * dt) / 0.5;
  const ready = car.state === "ready";
  rover.visible = !ready;
  wheelShadow.value.set(ready ? 500 : p.x, p.z, -car.yaw);
  if (!ready && abs(car.speed) > 4 && p.y - sim.height(p.x, p.z) < 0.12) {
    for (const s of [-1, 1])
      puff(
        V(s, 0, 1.46)
          .applyAxisAngle(V(0, 1, 0), -car.yaw)
          .add(p),
        0.42,
        0.64,
        1.3,
        2,
      );
  }
  if (ready) {
    camera.position.add(fly(dt));
    camera.position.y = max(
      camera.position.y,
      sim.height(camera.position.x, camera.position.z) + 0.45,
    );
    p.set(camera.position.x, 0, camera.position.z);
    $("hud").textContent = "FREE CAMERA";
    return;
  } else {
    const forward = V(sin(car.yaw), 0, -cos(car.yaw));
    camera.position.copy(p).addScaledVector(forward, view ? -1 : -9.2);
    camera.position.y =
      max(0, p.y) +
      (view ? 2.05 : 4.24) +
      car.shock * sin(time.value * 70) * 0.31;
    camera.lookAt(p.clone().addScaledVector(forward, 19).setY(2.45));
  }
  $("hud").innerHTML =
    `${max(0, Math.ceil(finish + p.z))} M　·　${car.time.toFixed(1)} S<br>${Math.round(abs(car.speed) * 3.6)} KM/H　·　${Math.ceil(car.health)}%<br><progress max="100" value="${car.health}"></progress>`;
  if (
    (car.state === "wrecked" || car.state === "finished") &&
    !$("msg").firstChild
  )
    $("msg").innerHTML =
      `<button>${car.state === "finished" ? "CROSSED · " + car.time.toFixed(2) + " S" : "WRECKED"}　 /　 ENTER TO RETRY</button>`;
}
const tick = 1 / 90;
function advance(dt) {
  const axis = (a, b) => keys.has(a) - keys.has(b);
  sim.step(dt, {
    gas: axis("KeyW", "KeyS"),
    steer: axis("KeyD", "KeyA"),
    brake: keys.has("Space"),
  });
  time.value = sim.time;
}
// Let the first wave reach the plain before exposing the starting view.
function prime() {
  for (let i = 0; i < 630; i++) {
    advance(tick);
    if (i % 5 === 0) particles(tick * 5);
  }
}
prime();
let last = performance.now(),
  carry = 0;
renderer.setAnimationLoop((now) => {
  const dt = min(0.1, (now - last) / 1000);
  last = now;
  carry += dt;
  while (carry >= tick) {
    advance(tick);
    carry -= tick;
  }
  surface();
  pov(dt);
  particles(dt);
  daylight();
  renderer.render(scene, camera);
});
