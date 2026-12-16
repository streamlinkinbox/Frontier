import { facility } from "./helios.js";
import { vacuum } from "./lunar/vacuum.js";
import * as T from "three";
import { Sky } from "three/addons/objects/Sky.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { expedition, dt, distance } from "./expedition.js";
import { createRng } from "./rock2/SpatialNoise3D.js";
import { observer } from "./observer.js";
const { sin, cos, PI, abs, min, max } = Math,
  moon = document.body.dataset.world === "moon",
  seed =
    +new URLSearchParams(location.search).get("seed") ||
    crypto.getRandomValues(new Uint32Array(1))[0],
  r = createRng(seed ^ 9102).float,
  s = expedition(seed, moon),
  V = (...p) => new T.Vector3(...p),
  scene = new T.Scene(),
  cam = new T.PerspectiveCamera(62, 1, 0.16, 6800),
  renderer = new T.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(min(devicePixelRatio, 1.6));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = moon ? 1.03 : 0.99;
document.body.append(renderer.domElement);
onresize = () => {
  cam.aspect = innerWidth / innerHeight;
  cam.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
};
onresize();
const sun = new T.DirectionalLight(
    moon ? 0xfff7e9 : 0xffedd7,
    moon ? 3.15 : 2.42,
  ),
  direction = (moon ? V(-0.61, 0.264, -1) : V(-0.66, 0.68, -0.49)).normalize(),
  sky = new T.Group();
scene.add(
  sky,
  sun,
  sun.target,
  new T.HemisphereLight(
    0xe3efff,
    moon ? 0x797687 : 0xa79981,
    moon ? 0.24 : 1.58,
  ),
);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, {
  left: -108,
  right: 108,
  top: 108,
  bottom: -108,
  far: 520,
});
sun.shadow.normalBias = 0.065;
const white = 0xdedfd9,
  ink = 0x172131,
  blue = 0x1e5167,
  alloy = 0x768796,
  orange = 0xf07525,
  gold = 0xd49b43,
  glass = 0x153342,
  teal = 0x1ba9b6;
const cube = new T.BoxGeometry(),
  round = new RoundedBoxGeometry(1, 1, 1, 2, 0.12),
  ball = new T.SphereGeometry(0.5, 24, 14),
  cylinder = new T.CylinderGeometry(0.5, 0.5, 1, 24),
  cone = new T.ConeGeometry(0.5, 1, 24),
  rock = new T.DodecahedronGeometry(0.6, moon ? 1 : 0),
  ring = new T.TorusGeometry(0.48, 0.021, 7, 48).rotateX(PI / 2),
  dummy = new T.Object3D(),
  batches = new Map(),
  moves = [],
  baseMat = new T.MeshStandardMaterial({ roughness: 0.61, metalness: 0.21 }),
  lit = new T.MeshBasicMaterial(),
  palette = new Map();
function put(
  g,
  x,
  y,
  z,
  w,
  h,
  d,
  color,
  rx = 0,
  ry = 0,
  rz = 0,
  mat = baseMat,
) {
  const key = [Math.floor(z / 200), g.id, mat.id].join();
  if (!batches.has(key)) batches.set(key, { g, mat, items: [] });
  dummy.position.set(x, y, z);
  dummy.rotation.set(rx, ry, rz, "YXZ");
  dummy.scale.set(w, h, d);
  dummy.updateMatrix();
  batches.get(key).items.push([dummy.matrix.clone(), new T.Color(color)]);
}
const box = (...args) => put(cube, ...args),
  tube = (...args) => put(cylinder, ...args),
  orb = (...args) => put(ball, ...args);
function group(x, y, z) {
  const g = new T.Group();
  scene.add(g);
  g.position.set(x, y, z);
  return g;
}
function part(o, g, x, y, z, w, h, d, c, emissive = false) {
  const key = c + ":" + emissive;
  if (!palette.has(key))
    palette.set(
      key,
      emissive
        ? new T.MeshBasicMaterial({ color: c })
        : new T.MeshStandardMaterial({
            color: c,
            metalness: 0.34,
            roughness: 0.46,
          }),
    );
  const m = new T.Mesh(g, palette.get(key));
  m.position.set(x, y, z);
  m.scale.set(w, h, d);
  m.castShadow = m.receiveShadow = true;
  o.add(m);
  return m;
}
const noise = `float hash(vec2 p){vec3 a=fract(p.xyx*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}float fb(vec2 p){float k=0.,a=.53;for(int i=0;i<6;i++){k+=a*n(p);p=mat2(1.7,1.12,-1.12,1.7)*p+8.;a*=.51;}return k;}`;
let cosmos;
if (moon) {
  cosmos = vacuum(sky, direction, noise);
  scene.background = new T.Color(0x000000);
  renderer.shadowMap.type = T.PCFShadowMap;
} else {
  const dome = new Sky();
  dome.scale.setScalar(3700);
  dome.material.uniforms.sunPosition.value.copy(direction);
  dome.material.uniforms.turbidity.value = 3;
  sky.add(dome);
  scene.fog = new T.FogExp2(0xc4d9e2, 0.0023);
}
if (moon) {
  const terrain = new T.PlaneGeometry(
      910,
      2100,
      moon ? 554 : 2,
      moon ? 1240 : 2,
    )
      .rotateX(-PI / 2)
      .translate(0, 0, -850),
    p = terrain.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, s.terrain(p.getX(i), -p.getZ(i)));
  terrain.computeVertexNormals();
  const soil = new T.MeshStandardMaterial({ roughness: 1 });
  soil.onBeforeCompile = (u) => {
    u.vertexShader =
      "varying vec3 P;\n" +
      u.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nP=position;",
      );
    u.fragmentShader =
      noise +
      "varying vec3 P;\n" +
      u.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
 vec2 q=P.xz;float stone=fb(q*.042)*.58+fb(q*.84)*.28+n(q*22.)*.14;
 diffuseColor.rgb=${moon ? "mix(vec3(.095,.091,.089),vec3(.53,.516,.49),smoothstep(.16,.86,stone))*(.74+.47*n(q*41.))" : "mix(vec3(.044,.105,.069),vec3(.39,.38,.18),stone)"};`,
      );
  };
  const land = new T.Mesh(terrain, soil);
  land.receiveShadow = true;
  land.castShadow = moon;
  scene.add(land);
  // A continuous apron overlaps the playable terrain, with a broken ridge line
  // beyond the survey area. There is no atmospheric fade on the Moon.
  const apron = new T.PlaneGeometry(4200, 5200, 360, 468)
    .rotateX(-PI / 2)
    .translate(0, 0, -850);
  const pos = apron.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      z = pos.getZ(i),
      edge = max(abs(x) - 385, abs(z + 850) - 969);
    let h = 0;
    for (let k = 0; k < 6; k++) {
      const freq = 0.008 * 2 ** k;
      h +=
        abs(
          sin(x * freq + cos(z * freq * 1.21) + k) *
            cos(z * freq * 0.92 + sin(x * freq) * 2 + k),
        ) *
        (moon ? 73 : 135) *
        0.55 ** k;
    }
    const t = min(1, max(0, edge / 384));
    pos.setY(
      i,
      edge < 0 ? -24 : min(0, -24 + edge * 0.58) + h * t * t * (3 - 2 * t),
    );
  }
  apron.computeVertexNormals();
  const ridge = new T.Mesh(
    apron,
    moon ? soil : new T.MeshStandardMaterial({ color: 0x747d71 }),
  );
  scene.add(ridge);
  for (let i = 0; i < 8600; i++) {
    const d = r() * 1870 - 70,
      x = (r() - 0.5) * 780,
      y = s.terrain(x, d),
      h = r() ** 3;
    if (s.sites.some((b) => Math.hypot(x - b.x, d - b.d) < 51)) continue;
    if (moon) {
      const scale = 0.16 + h * (abs(x - s.path(d)) > 30 ? 4 : 0.53);
      put(
        rock,
        x,
        y,
        -d,
        scale * 1.6,
        scale,
        scale * 1.3,
        [0x868584, 0x615f60, 0x484746, 0x94918a][i % 4],
        r(),
        r() * 6,
        r(),
      );
      if (scale > 2)
        s.obstacles.push({ x, d, radius: scale * 0.55, h: y + scale * 0.5 });
    }
  }
  for (let d = 0; d <= distance; d += 20)
    for (const a of [-1, 1]) {
      const x = s.path(d) + a * 27,
        y = s.terrain(x, d);
      tube(x, y + 0.87, -d, 0.22, 1.8, 0.22, ink);
      put(cylinder, x, y + 1.78, -d, 0.29, 0.51, 0.29, 0x61fff7, 0, 0, 0, lit);
    }
  for (const d of [180, 480, 780, 1080, 1380, 1680, distance])
    for (const a of [-1, 1]) {
      const x = s.path(d) + 32 * a,
        y = s.terrain(x, d);
      tube(x, y + 8, -d, 0.61, 16, 0.61, white);
      for (let j = 0; j < 4; j++)
        put(
          cube,
          x - a * 1.45,
          y + 4 + j * 3,
          -d,
          3.4,
          1.2,
          0.68,
          d === distance ? 0x55ffd0 : 0xffa62a,
          0,
          0,
          a * 0.34,
          lit,
        );
    }
} else {
  scene.fog = new T.FogExp2(0x778892, 0.0031);
  sun.intensity = 2.05;
  facility(s, {
    scene,
    box,
    tube,
    put,
    cube,
    lit,
    noise,
    group,
    part,
    moves,
    round,
    cam,
  });
}
const glazing = new T.MeshPhysicalMaterial({
  color: 0x91ebff,
  transparent: true,
  opacity: 0.15,
  depthWrite: false,
  roughness: 0.14,
  metalness: 0.32,
  side: T.DoubleSide,
});
const petals = new T.SphereGeometry(0.5, 15, 8);
for (let i = 0; i < petals.attributes.position.count; i++) {
  const p = petals.attributes.position;
  p.setY(i, p.getY(i) * 0.24 + p.getZ(i) ** 2 * 0.94);
}
petals.computeVertexNormals();
function flower(x, z, h, c) {
  tube(x, h / 2, z, h * 0.047, h, h * 0.047, 0x3b7a40);
  for (let j = 0; j < 5; j++) {
    let a = j * 2.4;
    put(
      petals,
      x + sin(a) * h * 0.11,
      h * (0.24 + j * 0.12),
      z + cos(a) * h * 0.11,
      h * 0.18,
      h * 0.19,
      h * 0.39,
      0x408442,
      0,
      a,
      0.22,
    );
  }
  for (let j = 0; j < 17; j++) {
    const a = j * 2.399,
      f = j < 10 ? 1 : 0.68;
    put(
      petals,
      x + sin(a) * h * 0.14 * f,
      h + (1 - f) * h * 0.15,
      z + cos(a) * h * 0.14 * f,
      h * 0.188 * f,
      h * 0.32,
      h * 0.38 * f,
      c,
      -(1 - f),
      a,
    );
  }
  orb(x, h + 0.45, z, h * 0.23, h * 0.13, h * 0.23, 0xffbc30);
  for (let j = 0; j < 9; j++)
    orb(
      x + cos(j * 2.4) * h * 0.073,
      h + 1.27,
      z + sin(j * 2.4) * h * 0.073,
      0.48,
      0.78,
      0.48,
      0xffe97a,
    );
}
function biome(x, z, type) {
  // Rain cycle, drifting sand and floating pollen stay inside their own dome.
  const climate = new T.BufferGeometry(),
    coords = new T.BufferAttribute(new Float32Array(1250 * 3), 3);
  climate.setAttribute("position", coords);
  const motes = new T.Points(
    climate,
    new T.PointsMaterial({
      size: type === "garden" ? 0.18 : 0.14,
      color:
        type === "desert" ? 0xffbe73 : type === "garden" ? 0xffec96 : 0xbcfaff,
      transparent: true,
      opacity: 0.74,
    }),
  );
  motes.position.set(x, 0, z);
  motes.frustumCulled = false;
  scene.add(motes);
  moves.push((t) => {
    for (let i = 0; i < coords.count; i++) {
      const f = (i * 0.618 + t * (type === "jungle" ? 0.56 : 0.068)) % 1,
        a = i * 3.33 + t * (type === "desert" ? 0.7 : 0.065),
        rad = 35 * Math.sqrt((i * 0.754877) % 1);
      const ceiling = Math.sqrt(1480 - rad * rad);
      coords.setXYZ(
        i,
        rad * cos(a),
        2 +
          (type === "jungle" ? 1 - f : type === "desert" ? f * 0.22 : f) *
            (ceiling - 2),
        rad * sin(a),
      );
    }
    coords.needsUpdate = true;
  });
  const glasshouse = new T.Mesh(
    new T.SphereGeometry(40, 64, 30, 0, PI * 2, 0, PI * 0.5),
    glazing,
  );
  glasshouse.position.set(x, 1, z);
  scene.add(glasshouse);
  const wire = new T.LineSegments(
    new T.WireframeGeometry(new T.IcosahedronGeometry(40, 5)),
    new T.LineBasicMaterial({
      color: 0xb3e0e2,
      transparent: true,
      opacity: 0.52,
    }),
  );
  wire.position.copy(glasshouse.position);
  scene.add(wire);
  tube(x, 0.6, z, 82, 1.2, 82, alloy);
  tube(x, 1.23, z, 79, 0.17, 79, type === "desert" ? 0xd8a267 : 0x317649);
  for (let j = 0; j < 5; j++) {
    const y = 1 + j * 7,
      D = 2 * Math.sqrt(1600 - (y - 1) ** 2);
    put(ring, x, y, z, D, 0.24, D, white);
  }
  for (let k = 0; k < 39; k++) {
    const a = r() * PI * 2,
      R = 33 * Math.sqrt(r()),
      X = x + cos(a) * R,
      Z = z + sin(a) * R;
    if (type === "garden" && k < 21)
      flower(
        X,
        Z,
        8 + r() * 10,
        [0xee4262, 0xff8b32, 0xc560ec, 0xffdf70][k % 4],
      );
    else if (type === "jungle") {
      const h = 7 + r() * 12;
      tube(X, h / 2, Z, 0.85, h, 0.85, 0x695337);
      for (let j = 0; j < 4; j++)
        orb(
          X + sin(j * 3) * 3,
          h - j,
          Z + cos(j * 3) * 3,
          8,
          7,
          8,
          j % 2 ? 0x438e49 : 0x256c49,
        );
    } else if (type === "desert") {
      put(rock, X, 2, Z, 6 + r() * 5, 4 + r() * 8, 6, 0xbf7543, 0.2, a);
      tube(X + 3, 3, Z, 1, 6, 1, 0x6e964b);
    } else put(petals, X, 2, Z, 4, 6, 9, 0x589344, 0, a);
  }
}
function launch(x, z) {
  tube(x, 1, z, 69, 2, 69, alloy);
  tube(x, 3, z, 28, 4, 28, ink);
  tube(x, 38, z, 10, 65, 10, white);
  for (const y of [7, 10, 38, 42, 64, 69])
    tube(x, y, z, 10.24, 1.3, 10.24, ink);
  put(cone, x, 79, z, 10, 17, 10, white);
  for (const a of [-1, 1]) {
    tube(x + a * 7.6, 22, z, 4.8, 39, 4.8, white);
    put(cone, x + a * 7.6, 45, z, 4.85, 8, 4.85, orange);
    tube(x + a * 7.6, 11, z, 4.95, 2, 4.95, ink);
  }
  for (const a of [-1, 1])
    for (const b of [-1, 1])
      box(x + 17 + a * 4, 39, z + b * 4, 1, 78, 1, orange);
  for (let j = 0; j < 10; j++) {
    box(x + 17, 4 + 8 * j, z, 10, 0.61, 10, alloy);
    for (const a of [-1, 1])
      box(
        x + 17,
        8 + 8 * j,
        z + a * 4,
        0.46,
        11.3,
        0.46,
        orange,
        0,
        0,
        j % 2 ? 0.785 : -0.785,
      );
    if (j % 3 === 1) box(x + 10, 4 + 8 * j, z, 12, 1, 3, ink);
  }
  for (let k = 0; k < 4; k++) {
    const X = x - 21 + k * 10;
    tube(X, 6, z - 25, 7, 12, 7, white);
    orb(X, 12, z - 25, 7, 5, 7, alloy);
    tube(X, 7, z - 25, 7.2, 1, 7, orange);
  }
}
const cooler = new T.LatheGeometry(
  Array.from(
    { length: 26 },
    (_, j) => new T.Vector2(10 + 0.028 * (j - 17) ** 2, j * 1.92),
  ),
  48,
);
const blades = new T.CylinderGeometry(0.1, 1.55, 28, 8);
for (const b of s.sites) {
  const { x, d, type, side } = b,
    z = -d;
  function block(X, Z, radius, h) {
    s.obstacles.push({ x: X, d: -Z, radius, h });
  }
  if (["garden", "jungle", "desert"].includes(type)) {
    block(x, z, 40, 40);
    biome(x, z, type);
    if (type === "garden")
      for (let j = -3; j <= 3; j++) {
        const X = x - side * 46,
          Z = z + j * 11;
        tube(X, 0.73, Z, 7.46, 1.43, 7.46, alloy);
        tube(X, 1.46, Z, 7.21, 0.13, 7.21, 0x312e22);
        for (const y of [0.18, 1.19]) tube(X, y, Z, 7.6, 0.17, 7.6, ink);
        for (let l = 0; l < 16; l++) {
          const a = l * 2.4;
          put(
            petals,
            X + 2.3 * sin(a),
            1.86 + r() * 0.54,
            Z + 2.3 * cos(a),
            1.21,
            2.1,
            2.8,
            0x42713e,
            -0.56,
            a,
          );
        }
        flower(X, Z, 10 + r() * 12, j % 2 ? 0xc84e76 : 0xf1a048);
        block(X, Z, 3.7, 4);
      }
  }
  if (type === "rocket") {
    launch(x, z);
    if (!moon)
      for (let j = 0; j < 7; j++) {
        const y = 12 + j * 10;
        for (const a of [-1, 1]) {
          box(x + 9, y, z + a * 4.73, 13, 0.62, 2.2, alloy);
          box(x + 9, y + 1.3, z + a * 5.68, 13, 0.11, 0.11, orange);
          for (let k = 0; k < 8; k++)
            box(
              x + 3 + k * 1.72,
              y + 0.78,
              z + a * 5.68,
              0.11,
              1.23,
              0.11,
              orange,
            );
        }
      }
    block(x, z, 19, 80);
  }
  if (type === "plant") {
    // Ring service galleries and ribbed expansion joints.
    for (const sign of [-1, 1]) {
      const X = x + sign * 23,
        Z = z + 21;
      for (const y of [2, 11, 15, 17.6])
        tube(X, y, Z, 29.65, 0.22, 29.65, alloy);
      for (let i = 0; i < 32; i++) {
        const a = (i * PI) / 16;
        box(
          X + cos(a) * 14.6,
          6.5,
          Z + sin(a) * 14.6,
          0.26,
          12,
          0.35,
          alloy,
          0,
          -a,
        );
        box(
          X + cos(a) * 14.73,
          13,
          Z + sin(a) * 14.73,
          0.36,
          1.3,
          1.97,
          glass,
          0,
          -a,
        );
        box(
          X + cos(a) * 15.4,
          16.2,
          Z + sin(a) * 15.4,
          0.084,
          1.37,
          0.084,
          alloy,
        );
      }
      for (const y of [15.6, 16.8]) put(ring, X, y, Z, 32, 0.21, 32, alloy);
      for (let j = 0; j < 3; j++) {
        const U = X + 7 + j * 2;
        tube(U, 4, z + 40, 1, 21, 1, j === 1 ? teal : alloy, PI / 2);
        tube(U, 2, z + 50, 0.98, 4, 0.98, alloy);
      }
      for (let j = -3; j <= 3; j++)
        box(X + j * 3, 2, z + 42, 0.23, 4, 0.35, ink);
      box(X, 3.36, z + 42, 19, 0.45, 0.41, ink);
    }

    for (const a of [-1, 1]) {
      const X = x + a * 23;
      for (let j = 0; j < 24; j++) {
        const A = (j * PI) / 12;
        tube(
          X + cos(A) * 17.8,
          2,
          z - 19 + sin(A) * 17.8,
          0.65,
          5,
          0.65,
          alloy,
        );
      }
      put(cooler, X, 0, z - 19, 1, 1, 1, 0xb1b5ae);
      tube(X, 47, z - 19, 23.6, 1, 23.6, white);
      tube(X, 46.94, z - 19, 22, 0.02, 22, ink);
      block(X, z - 19, 17, 48);
      tube(X, 9, z + 21, 29, 18, 29, white);
      orb(X, 18, z + 21, 29, 22, 29, white);
      tube(X, 13, z + 21, 29.4, 2, 29.4, teal);
      block(X, z + 21, 15, 27);
      for (let j = 0; j < 6; j++)
        tube(X - 6 + j * 2, 3, z, 1, 25, 1, alloy, PI / 2);
    }
  }
  if (type === "wind")
    for (const a of [-1, 1])
      for (const k of [-1, 1]) {
        const X = x + a * 32,
          Z = z + k * 39;
        block(X, Z, 2.5, 58);
        tube(X, 29, Z, 3, 58, 3, white);
        box(X, 58, Z, 4, 4, 9, white);
        const rotor = group(X, 58, Z + 5);
        part(rotor, ball, 0, 0, 0, 5, 5, 5, teal);
        for (let j = 0; j < 3; j++) {
          const A = (2 * PI * j) / 3;
          part(
            rotor,
            blades,
            -sin(A) * 14,
            cos(A) * 14,
            0,
            1,
            1,
            0.47,
            white,
          ).rotation.z = A;
        }
        moves.push((t) => (rotor.rotation.z = t * 0.81 + a * k));
      }
  if (type === "farm")
    for (let j = -3; j <= 3; j++)
      for (let k = -3; k <= 3; k++) {
        const X = x + j * 13,
          Z = z + k * 14;
        block(X, Z, 5, 6);
        tube(X, 2, Z, 0.63, 4, 0.63, alloy);
        box(X, 4, Z, 12, 0.37, 9, 0x142d59, 0.41);
        for (let a = -4; a <= 4; a++)
          box(X + a * 1.45, 4.21, Z, 0.072, 0.06, 9, alloy, 0.41);
        for (let a = -3; a <= 3; a++)
          box(X, 4.22 - a * 0.58, Z + a * 1.33, 12, 0.05, 0.068, alloy, 0.41);
      }
  if (type === "lab" || type === "base") {
    for (let j = -1; j <= 1; j++)
      for (const a of [-1, 1]) {
        const X = x + 28 * j,
          Z = z + 19 * a;
        block(X, Z, 12, 16);
        if (moon) {
          tube(X, 5, Z, 14, 21, 14, white, 0, 0, PI / 2);
          for (let k = -3; k <= 3; k++)
            tube(
              X + k * 3.3,
              5,
              Z,
              14.25,
              0.49,
              14.25,
              k % 3 ? alloy : orange,
              0,
              0,
              PI / 2,
            );
          box(X, 6, Z, 18, 2.8, 14.22, glass);
          for (let i = -4; i <= 4; i++)
            box(X + i * 2, 6, Z, 0.26, 3, 14.42, white);
          tube(X, 3, z, 6, 38, 6, alloy, PI / 2);
          tube(X, 4, Z, 8, 32, 8, ink, 0, 0, PI / 2);
        } else {
          for (let k = 0; k < 3 + (j === 0 ? 2 : 0); k++) {
            put(round, X, 2 + k * 4, Z, 26, 4, 23, glass);
            box(X, 4 + k * 4, Z, 27, 1, 24, white);
            for (let i = -5; i <= 5; i++)
              box(X + i * 2.29, 2 + k * 4, Z, 0.23, 4, 23.15, alloy);
          }
          for (const b of [-1, 1]) {
            for (let k = 0; k < (j === 0 ? 5 : 3); k++) {
              for (let t = -4; t <= 4; t++) {
                box(
                  X + 13 * b,
                  k * 4 + 2,
                  Z + t * 2.5,
                  0.19,
                  3.95,
                  0.17,
                  alloy,
                );
                if ((k + t) % 3 !== 0)
                  put(
                    cube,
                    X + 13.1 * b,
                    k * 4 + 3.21,
                    Z + t * 2.5,
                    0.08,
                    0.092,
                    1.93,
                    0xbcd7d5,
                    0,
                    0,
                    0,
                    lit,
                  );
              }
              box(X + b * 13.48, k * 4 + 0.98, Z, 0.16, 0.29, 23.2, alloy);
            }
            for (const off of [-8, 8])
              box(X + b * 13.47, 6, Z + off, 0.28, 12, 0.33, white);
          }
          box(X, 1, Z, 26, 1, 24, teal);
          box(X, 8, z, 9, 4, 27, blue);
        }
      }
    if (moon) {
      for (const sign of [-1, 1]) {
        const X = x + sign * 43;
        for (const k of [-1, 1]) {
          const Z = z + k * 19;
          tube(X, 4, Z, 9, 3, 9, alloy, 0, 0, PI / 2);
          tube(X + sign * 1.7, 4, Z, 7, 0.65, 7, ink, 0, 0, PI / 2);
          tube(X + sign * 2.1, 4, Z, 6, 0.5, 6, orange, 0, 0, PI / 2);
          tube(X + sign * 2.5, 4, Z, 5, 0.41, 5, white, 0, 0, PI / 2);
          for (let j = 0; j < 6; j++)
            box(
              X + sign * (2.6 + j * 0.56),
              1.6 - j * 0.28,
              Z,
              0.67,
              0.31,
              3.9,
              alloy,
            );
          for (let j = 0; j < 4; j++) {
            const U = x + sign * (4 + j * 7);
            put(
              cube,
              U,
              6,
              Z + k * 7.15,
              3.7,
              1.32,
              0.12,
              0x88cbe1,
              0,
              0,
              0,
              lit,
            );
            box(U, 7.28, Z + k * 7.47, 4.52, 0.14, 1.19, alloy);
          }
        }
        tube(x + sign * 15, 14, z - 19, 0.45, 18, 0.45, alloy);
        put(
          ball,
          x + sign * 15,
          23,
          z - 19,
          0.74,
          0.74,
          0.74,
          0xff4a20,
          0,
          0,
          0,
          lit,
        );
      }
      for (let j = 0; j < 5; j++) {
        const X = x - 14 + j * 7;
        tube(X, 14, z + 19, 0.49, 6, 0.49, alloy);
        box(X, 16.9, z + 19, 6.65, 0.2, 9, 0x153676, 0.38);
        for (let k = -2; k <= 2; k++)
          box(X + k * 1.36, 17.05, z + 19, 0.072, 0.06, 9, white, 0.38);
      }
      orb(x, 5, z, 21, 17, 21, white);
      tube(x, 6, z, 21, 2, 21, blue);
      block(x, z, 10, 13);
    }
  }
  if (type === "dish")
    for (let k = -1; k <= 1; k++) {
      const X = x + 30 * k,
        Z = z + k * 19;
      block(X, Z, 7, 22);
      tube(X, 6, Z, 5, 12, 5, alloy);
      const pivot = group(X, 13, Z);
      const dish = new T.LatheGeometry(
        Array.from({ length: 14 }, (_, j) => new T.Vector2(j, j * j * 0.033)),
        36,
      );
      const bowl = part(pivot, dish, 0, 0, 0, 1, 1, 1, white);
      bowl.material.side = T.DoubleSide;
      part(pivot, cylinder, 0, 6, 0, 0.31, 12, 0.31, ink);
      part(pivot, ball, 0, 12, 0, 1.6, 2, 1.6, orange);
      moves.push((t) =>
        pivot.rotation.set(0.76, k + 0.46 * sin(t * 0.22), 0.27, "YXZ"),
      );
    }
  if (type === "vent") {
    const slope = new T.LatheGeometry(
      [
        new T.Vector2(43, -5),
        new T.Vector2(35, 1.2),
        new T.Vector2(25, 8),
        new T.Vector2(21, 12),
        new T.Vector2(15, 9),
        new T.Vector2(12, 6),
      ],
      76,
    );
    const att = slope.attributes.position;
    for (let k = 0; k < att.count; k++)
      att.setY(
        k,
        att.getY(k) +
          1.51 * sin(att.getX(k) * 0.6 + att.getZ(k) * 0.4) +
          0.65 * cos(att.getZ(k) * 2),
      );
    slope.computeVertexNormals();
    put(slope, x, 0, z, 1, 1, 1, 0x514746);
    for (let k = 0; k < 7; k++) {
      const a = k * 2.39;
      for (let j = 0; j < 18; j++) {
        const R = 19 + j * 0.93,
          A = a + sin(j * 0.43) * 0.036;
        put(
          rock,
          x + cos(A) * R,
          13 - j * 0.65,
          z + sin(A) * R,
          1.6,
          1.33,
          1.72,
          j % 3 ? 0xff4a08 : 0xffb248,
          0,
          A,
          0,
          lit,
        );
      }
    }
    for (let j = 0; j < 26; j++) {
      const a = (j * 2 * PI) / 26;
      put(
        rock,
        x + cos(a) * 20,
        4,
        z + sin(a) * 20,
        14,
        10 + r() * 7,
        14,
        0x423e42,
        0.3,
        a,
      );
    }
    tube(x, 10.6, z, 36, 0.31, 38, 0xea4b11, 0, 0, 0, lit);
    block(x, z, 26, 14);
    s.vents.push({ x, d, phase: 1.8 + r(), volcano: true });
  }
}
for (const vent of s.vents) {
  const { x, d, volcano } = vent,
    z = -d,
    y = volcano ? 8 : s.terrain(x, d);
  if (!volcano) {
    put(ring, x, y + 0.19, z, 8, 2, 8, 0xe6c28d, 0, 0, 0, lit);
    for (let k = 0; k < 13; k++)
      put(
        rock,
        x + cos(k * 0.483) * 4,
        y,
        z + sin(k * 0.483) * 4,
        1.5,
        1.18,
        1.3,
        0x605957,
      );
  }
  const points = new T.BufferGeometry(),
    attr = new T.BufferAttribute(new Float32Array(240 * 3), 3);
  points.setAttribute("position", attr);
  const jet = new T.Points(
    points,
    new T.PointsMaterial({
      color: volcano ? 0xff8734 : 0xcbe9ff,
      size: volcano ? 0.62 : 0.33,
      transparent: true,
      opacity: 0.76,
    }),
  );
  jet.position.set(x, y, z);
  jet.frustumCulled = false;
  scene.add(jet);
  moves.push((t) => {
    for (let i = 0; i < 240; i++) {
      const f = (i * 0.618 + t * (volcano ? 0.39 : 0.78)) % 1,
        h =
          max(0, sin((t - f * (volcano ? 2.56 : 1.28)) * 1.17 + vent.phase)) **
          4,
        rad = f * (volcano ? 24 : 6) * h;
      attr.setXYZ(
        i,
        cos(i * 31) * rad,
        4 * f * (1 - f) * (volcano ? 57 : 17) * h - 0.16,
        sin(i * 31) * rad,
      );
    }
    attr.needsUpdate = true;
  });
}
for (const { g, mat, items } of batches.values()) {
  const m = new T.InstancedMesh(g, mat, items.length);
  items.forEach(([a, c], i) => {
    m.setMatrixAt(i, a);
    m.setColorAt(i, c);
  });
  m.receiveShadow = m.castShadow = mat !== lit;
  scene.add(m);
}
batches.clear();
for (const c of s.cars) {
  const o = (c.obj = group(0, 0, 0)),
    paint = [orange, teal, 0xe43b57, 0xffbc39, 0x4664fa][c.i];
  part(o, round, 0, 0, 0, 2.38, 0.86, 4.26, paint);
  part(o, round, 0, 0.69, 0.13, 2, 1, 2.42, glass);
  part(o, round, 0, 1.2, 0.22, 2.02, 0.16, 2.26, white);
  part(o, cube, 0, -0.14, 2.12, 2, 0.36, 0.28, ink);
  for (const a of [-1, 1]) {
    part(o, cube, a * 0.68, 0.06, -2.13, 0.78, 0.15, 0.09, 0xfffbd5, true);
    part(o, cube, a * 0.76, 0.16, 2.15, 0.54, 0.18, 0.08, 0xff3e1a, true);
    for (const j of [-1, 1]) {
      part(
        o,
        cylinder,
        a * 1.19,
        -0.33,
        j * 1.33,
        1.22,
        0.54,
        1.22,
        0x141619,
      ).rotation.z = PI / 2;
      part(
        o,
        cylinder,
        a * 1.49,
        -0.33,
        j * 1.33,
        0.72,
        0.09,
        0.72,
        alloy,
      ).rotation.z = PI / 2;
      part(
        o,
        cylinder,
        a * 1.55,
        -0.33,
        j * 1.33,
        0.36,
        0.09,
        0.36,
        paint,
      ).rotation.z = PI / 2;
    }
    if (moon) {
      part(o, cylinder, a * 0.78, 0.59, 1.65, 0.59, 1.62, 0.59, alloy);
      part(o, cylinder, a * 0.78, 0.19, 1.65, 0.65, 0.18, 0.65, orange);
      const jet = part(
        o,
        cone,
        a * 0.78,
        -0.92,
        1.65,
        0.57,
        1.68,
        0.57,
        0x51dfff,
        true,
      );
      jet.rotation.x = PI;
      moves.push((t) => {
        jet.visible = c.boost;
        jet.scale.y = 1.53 + 0.27 * sin(t * 44);
      });
    }
  }
}
let follow = -1,
  manual = false,
  zone = 0,
  paused = false,
  last = performance.now(),
  carry = 0;
const keys = new Set(),
  fly = observer(cam, renderer.domElement, keys, () => follow < 0),
  axis = (a, b) => Number(keys.has(a)) - Number(keys.has(b));
function siteView(index) {
  manual = false;
  follow = -1;
  zone = (index + 6) % 6;
  const b =
    s.sites[zone * 2 + (moon ? (zone === 1 ? 1 : 0) : zone < 3 ? 1 : 0)];
  if (!moon) {
    cam.position.set(
      b.x - b.side * (zone === 4 ? 84 : 54),
      zone === 5 ? 13 : zone === 4 ? 21 : 6,
      (zone === 5 ? 74 : zone === 4 ? 75 : 55) - b.d,
    );
    cam.lookAt(
      b.x,
      zone === 5 ? 36 : zone === 4 ? 32 : zone === 3 ? 19 : 12,
      -b.d,
    );
    return;
  }
  const reach = zone === 4 ? 120 : zone === 5 ? 90 : 74;
  cam.position.set(
    b.x - b.side * reach * 0.72,
    zone === 2 && moon ? 38 : zone === 5 ? 29 : zone === 4 ? 41 : 18,
    reach - b.d,
  );
  cam.lookAt(
    b.x,
    zone === 5 ? 39 : moon ? 7 : zone === 4 ? 33 : zone === 3 ? 22 : 14,
    -b.d,
  );
}
function start() {
  manual = false;
  follow = -1;
  cam.position.set(s.path(0) + 9, moon ? 9 : 4.2, 27);
  cam.lookAt(moon ? cam.position.x - 1 : s.path(39), moon ? 14 : 5, -42);
}
start();
onkeydown = (e) => {
  keys.add(e.code);
  if (e.repeat) return;
  if (moon && e.code === "KeyN") {
    cosmos.stars.visible = !cosmos.stars.visible;
    renderer.toneMappingExposure = cosmos.stars.visible ? 1.03 : 0.77;
  }
  if (moon && e.code === "KeyZ") {
    cam.fov = cam.fov === 62 ? 9 : 62;
    cam.updateProjectionMatrix();
  }
  if (moon && ["KeyU", "KeyY"].includes(e.code)) {
    manual = false;
    follow = -1;
    cam.lookAt(
      cam.position
        .clone()
        .add(
          e.code === "KeyU"
            ? direction
            : cosmos.earth.position.clone().normalize(),
        ),
    );
  }
  if (e.code === "KeyP") {
    manual = false;
    follow = -1;
    const b = s.sites.find((o) => o.type === (moon ? "dish" : "farm"));
    cam.position.set(b.x - 59, 32, 64 - b.d);
    cam.lookAt(b.x, 7, -b.d);
  }
  if (e.code === "KeyB" && !moon) {
    manual = false;
    follow = -1;
    const b = s.sites.find((o) => o.type === "jungle");
    cam.position.set(b.x + 8, 13, 28 - b.d);
    cam.lookAt(b.x, 9, -b.d);
  }
  if (e.key === "0") start();
  if (e.key === "[" || e.key === "]") siteView(zone + (e.key === "[" ? -1 : 1));
  if (/^[6-9]$/.test(e.key))
    siteView((moon ? [0, 1, 2, 5] : [2, 3, 4, 5])[+e.key - 6]);
  if (/^[1-5]$/.test(e.key)) {
    manual = false;
    follow = +e.key - 1;
  }
  if (e.code === "KeyV") {
    manual = !manual;
    follow = manual ? 0 : -1;
    if (manual && s.cars[0].finish)
      location.search = "?seed=" + seed + "&drive";
  }
  if (e.code === "Space") {
    e.preventDefault();
    paused = !paused;
  }
  if (e.key === "Enter") location.search = "?seed=" + seed;
  if (e.code === "KeyR")
    location.search = "?seed=" + crypto.getRandomValues(new Uint32Array(1))[0];
};
onkeyup = (e) => keys.delete(e.code);
onblur = () => keys.clear();
if (location.search.includes("drive")) {
  manual = true;
  follow = 0;
}
function render(now) {
  const elapsed = min(0.12, (now - last) * 0.001);
  last = now;
  if (!paused) carry += elapsed;
  while (carry >= dt) {
    s.step(
      manual
        ? {
            gas: axis("KeyW", "KeyS"),
            turn: axis("KeyD", "KeyA"),
            boost: keys.has("ShiftLeft") || keys.has("ShiftRight"),
          }
        : null,
    );
    carry -= dt;
  }
  for (const c of s.cars) {
    c.obj.position.set(c.x, c.y, -c.d);
    const a = c.heading,
      H = (x, d) =>
        s.terrain(c.x + x * cos(a) + d * sin(a), c.d - x * sin(a) + d * cos(a));
    c.obj.rotation.set(
      c.ground ? Math.atan((H(0, 1.6) - H(0, -1.6)) / 3.2) : c.vy * 0.022,
      -a,
      c.ground ? Math.atan((H(1, 0) - H(-1, 0)) * 0.5) : 0,
      "YXZ",
    );
  }
  for (const move of moves) move(s.time);
  if (follow >= 0) {
    const c = s.cars[follow],
      dir = V(sin(c.heading), 0, -cos(c.heading));
    cam.position.copy(c.obj.position).addScaledVector(dir, -10);
    cam.position.y = max(
      c.y + 4,
      s.terrain(cam.position.x, -cam.position.z) + 2,
    );
    cam.lookAt(c.obj.position.clone().addScaledVector(dir, 8));
  } else cam.position.add(fly(elapsed).multiplyScalar(3));
  sky.position.copy(cam.position);
  sun.target.position.copy(cam.position);
  sun.position.copy(cam.position).addScaledVector(direction, 245);
  const player = s.cars[0],
    next = player.checkpoint < 6 ? 180 + player.checkpoint * 300 : distance;
  document.querySelector("span").textContent =
    (manual ? "DRIVE 01" : follow < 0 ? "SURVEY" : "FOLLOW 0" + (follow + 1)) +
    "　/　" +
    s.stations[
      max(0, min(5, Math.floor(((moon ? 140 : 120) - cam.position.z) / 300)))
    ] +
    "　·　" +
    seed;
  document.querySelector("aside").innerHTML =
    (paused ? "PAUSED" : s.time.toFixed(1) + " S") +
    "<br>" +
    s.cars
      .map(
        (c) =>
          `0${c.i + 1}　${c.finish ? c.finish.toFixed(2) + " S" : Math.round(distance - c.d) + " M"}`,
      )
      .join("<br>") +
    (manual
      ? `<br>GATES ${player.checkpoint}/6 · ${Math.round(Math.hypot(player.x - s.path(next), player.d - next))} M`
      : "") +
    (moon && follow >= 0
      ? "<br>THRUST " + Math.round(100 * s.cars[follow].fuel) + "%"
      : "");
  renderer.render(scene, cam);
}
renderer.setAnimationLoop(render);
