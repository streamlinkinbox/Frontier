import { iceberg } from "./iceberg.js";
import * as T from "three";
import { Sky } from "three/addons/objects/Sky.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { createNoise2D } from "simplex-noise";
import { createRng } from "./rock2/SpatialNoise3D.js";
import { observer } from "./observer.js";
import { ocean, dt, finish } from "./pack.js";
import { orca } from "./orca.js";
const { min, max, sin, cos, PI, abs } = Math,
  V = (...a) => new T.Vector3(...a),
  seed =
    +new URLSearchParams(location.search).get("seed") ||
    crypto.getRandomValues(new Uint32Array(1))[0],
  r = createRng(seed ^ 610).float,
  N = createNoise2D(r),
  s = ocean(seed),
  scene = new T.Scene(),
  cam = new T.PerspectiveCamera(65, 1, 0.075, 3700),
  renderer = new T.WebGLRenderer({ antialias: true });
document.body.append(renderer.domElement);
renderer.setPixelRatio(min(1.5, devicePixelRatio));
onresize = () => {
  cam.aspect = innerWidth / innerHeight;
  cam.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
};
onresize();
const sun = new T.DirectionalLight(0xfff3da, 1.92),
  ambient = new T.HemisphereLight(0xddefff, 0x6898b2, 1.79),
  sky = new Sky(),
  clock = { value: 0 };
sky.scale.setScalar(3150);
sun.position.set(230, 95, -176);
sky.material.uniforms.sunPosition.value.copy(sun.position).normalize();
sky.material.uniforms.turbidity.value = 5;
sky.material.uniforms.cloudCoverage.value = 0.68;
sky.material.fragmentShader = sky.material.fragmentShader.replace(
  "gl_FragColor = vec4( texColor, 1.0 );",
  "gl_FragColor=vec4(mix(vec3(.64,.79,.87),texColor/(.75+texColor),smoothstep(.0,.34,direction.y)),1.);",
);
scene.add(sun, ambient, sky);
scene.fog = new T.FogExp2(0xd4e4ee, 0.0017);
scene.background = scene.fog.color;
const noise = `float h(vec2 p){vec3 a=fract(p.xyx*.1031);a+=dot(a,a.yzx+33.3);return fract((a.x+a.y)*a.z);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}float fb(vec2 p){return n(p)*.54+n(p*2.21)*.27+n(p*5.2)*.13+n(p*14.1)*.06;}`;
function polar(m, water = false, berg = false, sheet = false) {
  m.customProgramCacheKey = () => String(water) + berg + sheet;
  m.onBeforeCompile = (u) => {
    u.uniforms.t = clock;
    u.vertexShader =
      "varying vec3 wp;\n" +
      u.vertexShader.replace(
        "#include <project_vertex>",
        `#include <project_vertex>
 vec4 pt=vec4(transformed,1.);
 #ifdef USE_INSTANCING
 pt=instanceMatrix*pt;
 #endif
 wp=(modelMatrix*pt).xyz;`,
      );
    u.fragmentShader =
      noise +
      "uniform float t; varying vec3 wp;\n" +
      u.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
 vec2 a=wp.xz+wp.y*vec2(.31,.56);float f=fb(a*.16);float g=fb(a*vec2(.61,2.8)+f*4.);
 ${
   berg
     ? `float level=wp.y+.09*wp.x+.14*wp.z+3.*f+.35*g;
 float strata=fb(vec2(level*.87,wp.x*.028));
 float flute=fb(wp.xz*.46+wp.y*.016+g*.28);
 float streak=smoothstep(.57,.84,flute);
 diffuseColor.rgb*=.49+.42*strata+.36*g+.24*f;
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.012,.137,.237),.56*streak+.34*exp(-abs(wp.y)*.48));
 diffuseColor.rgb+=vec3(.14,.19,.21)*smoothstep(.71,.85,strata);
 if(wp.y<0.)diffuseColor.rgb*=vec3(.27,.67,.78);`
     : water
       ? `float ripple=fb(a*vec2(.52,1.58)+vec2(t*.4,f+t*.08));diffuseColor.rgb*=.6+ripple;diffuseColor.rgb+=vec3(.24,.37,.43)*pow(ripple,5.);`
       : `diffuseColor.rgb*=.66+.34*f+.18*g;
 if(wp.y<-.01)diffuseColor.rgb*=vec3(.39,.82,.95)*(.92+.43*pow(1.-abs(fb(a*.34+t*.09)-.5),13.));`
 }`,
      );
    if (sheet)
      u.fragmentShader = u.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
 float fresnel=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
 float frost=smoothstep(.38,.78,.46*f+.24*g+.3*fb(wp.xz*.031));
 outgoingLight=mix(outgoingLight,vec3(.73,.88,.96),.36*frost+.30*fresnel);
 diffuseColor.a=clamp(diffuseColor.a+.43*frost+.5*fresnel,.12,.98);
 #include <opaque_fragment>`,
      );
  };
  return m;
}
const frozen = polar(
    new T.MeshStandardMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      roughness: 0.21,
      transparent: true,
      forceSinglePass: true,
    }),
    false,
    false,
    true,
  ),
  solid = polar(
    new T.MeshStandardMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      roughness: 0.72,
    }),
  );
function mesh(g, m, o = scene) {
  const a = new T.Mesh(g, m);
  o.add(a);
  return a;
}
function geometry(xyz, colors) {
  let g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 4));
  g.computeVertexNormals();
  return g;
}
function plate(p, poly, xyz, colors, loose = false) {
  const x = loose ? 0 : p.x,
    z = loose ? 0 : p.z;
  if (loose) {
    // Subdivide fracture lips before tapering the submerged keel.
    poly = poly.flatMap(([x, z], i) => {
      const [u, w] = poly[(i + 1) % poly.length];
      const n = Math.min(16, Math.ceil(Math.hypot(u - x, w - z) / 0.58));
      return Array.from({ length: n }, (_, j) => {
        const t = j / n,
          a = x + (u - x) * t,
          b = z + (w - z) * t,
          k = 1 + 0.084 * N(a * 1.78 + p.i, b * 1.78);
        return [a * k, b * k];
      });
    });
  }
  function vertex(a, layer) {
    const X = a[0],
      Z = a[1],
      snow = loose
        ? 0.18 + 0.016 * N(X + p.i, Z)
        : max(
            0,
            0.19 + 0.2 * N(X * 0.024, Z * 0.024) + 0.08 * N(X * 0.13, Z * 0.13),
          );
    let y = (loose ? 0 : 0.135) + snow * 0.46;
    const tint = loose
        ? 0.63 + 0.32 * N(X * 0.72 + p.i, Z * 0.72)
        : min(1, snow * 1.9 + 0.38 + 0.36 * N(X * 0.03, Z * 0.03)),
      c = new T.Color(0x316883).lerp(new T.Color(0xe9f5fd), max(0.01, tint));
    if (layer === 1) {
      y -= 0.15;
      c.set(0x94d2e6);
    }
    if (layer === 2) {
      y -= p.thick + 0.22;
      c.set(0x40859d);
    }
    const bevel =
      loose && layer ? 1 - 0.05 * layer + 0.058 * N(X + layer, Z + p.i) : 1;
    if (loose && layer === 2) y += 0.03 * N(X * 2, Z * 2);
    xyz.push(X * bevel, y, Z * bevel);
    colors.push(
      c.r,
      c.g,
      c.b,
      loose
        ? 1
        : layer === 1
          ? 0.78
          : min(0.85, 0.09 + 0.28 * tint * tint + 0.13 * p.thick),
    );
  }
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i],
      b = poly[(i + 1) % poly.length];
    vertex([x, z], 0);
    vertex(b, 0);
    vertex(a, 0);
    vertex([x, z], 2);
    vertex(a, 2);
    vertex(b, 2);
    if (!loose) continue;
    for (let k = 0; k < 2; k++) {
      vertex(a, k);
      vertex(b, k);
      vertex(b, k + 1);
      vertex(b, k + 1);
      vertex(a, k + 1);
      vertex(a, k);
    }
  }
}
const tiles = new Map();
for (const p of s.ice) {
  if (p.open) continue;
  const id = Math.floor(p.z / 150) * 100 + Math.floor(p.x / 150);
  if (!tiles.has(id)) tiles.set(id, []);
  tiles.get(id).push(p);
}
for (const cells of tiles.values()) {
  const xyz = [],
    colors = [];
  for (const p of cells) {
    p.start = xyz.length;
    plate(p, p.poly, xyz, colors);
    p.end = xyz.length;
  }
  const g = geometry(xyz, colors);
  g.computeBoundingSphere();
  mesh(g, frozen);
  for (const p of cells) p.buf = g.attributes.position;
}
const water = mesh(
  new T.PlaneGeometry(1800, 4450),
  polar(
    new T.MeshStandardMaterial({
      color: 0x10506c,
      roughness: 0.24,
      side: T.DoubleSide,
      transparent: true,
      opacity: 0.36,
    }),
    true,
  ),
);
water.rotation.x = -PI / 2;
water.position.z = -1900;
water.renderOrder = -1;
const crackMat = new T.MeshBasicMaterial({
  vertexColors: true,
  side: T.DoubleSide,
  transparent: true,
  opacity: 0.86,
  depthWrite: false,
});
function fracture(p) {
  if (p.crack) {
    scene.remove(p.crack);
    p.crack.geometry.dispose();
  }
  if (p.open) {
    if (p.buf) {
      p.buf.array.fill(0, p.start, p.end);
      p.buf.needsUpdate = true;
    }
    return;
  }
  const xyz = [],
    colors = [],
    rand = createRng(p.i ^ seed).float;
  function branch(x, z, angle, len, width, depth) {
    const count = Math.max(3, Math.ceil(len / 0.49));
    let heading = angle;
    for (let k = 0; k < count; k++) {
      heading += (angle - heading) * 0.55 + (rand() - 0.5) * 0.94;
      const X = x + (cos(heading) * len) / count,
        Z = z + (sin(heading) * len) / count;
      if (s.at(X, Z).open) break;
      const w = width * (1 - k / count) ** 0.61,
        dx = -sin(heading) * w,
        dz = cos(heading) * w;
      for (const side of [-1, 1]) {
        const a = side < 0 ? 0.018 : 0.59;
        for (const [u, v] of [
          [x, z],
          [X, Z],
          [x + side * dx, z + side * dz],
          [X, Z],
          [X + side * dx, Z + side * dz],
          [x + side * dx, z + side * dz],
        ]) {
          xyz.push(u, 0.348, v);
          colors.push(a, a + 0.12, a + 0.19);
        }
      }
      if (depth && k > 1 && rand() < 0.18)
        branch(
          X,
          Z,
          heading + (rand() < 0.5 ? -1 : 1) * (0.58 + rand()),
          len * 0.32,
          w * 0.55,
          depth - 1,
        );
      x = X;
      z = Z;
    }
  }
  for (let j = 0; j < 2 * p.stage; j++) {
    const [x, z] = p.poly[((p.axis || 0) + j * 2) % p.poly.length];
    branch(
      p.x,
      p.z,
      Math.atan2(z - p.z, x - p.x),
      Math.hypot(z - p.z, x - p.x) * 1.22,
      0.05 * p.stage,
      2,
    );
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  p.crack = mesh(g, crackMat);
  p.crack.renderOrder = 3;
}
const forms = new Map(),
  rock = new T.IcosahedronGeometry(1, 1),
  box = new T.BoxGeometry(),
  round = new RoundedBoxGeometry(1, 1, 1, 1, 0.09),
  cyl = new T.CylinderGeometry(0.5, 0.5, 1, 12),
  dummy = new T.Object3D();
function batch(g, x, y, z, a, b, c, color, tilt = 0, angle = 0) {
  const k = g.id + ":" + Math.floor(z / 260) + ":" + Math.floor(x / 320);
  if (!forms.has(k)) forms.set(k, { g, list: [] });
  dummy.position.set(x, y, z);
  dummy.scale.set(a, b, c);
  dummy.rotation.set(0, angle, tilt);
  dummy.updateMatrix();
  forms.get(k).list.push([dummy.matrix.clone(), new T.Color(color)]);
}
const cliffs = Array.from({ length: 11 }, (_, i) =>
  iceberg(seed + i * 753, 22),
);
const iceFace = polar(
  new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.47,
    side: T.DoubleSide,
  }),
  false,
  true,
);
function glacier(x, y, z, a, b, c) {
  batch(
    cliffs[Math.floor(r() * cliffs.length)],
    x,
    y,
    z,
    a,
    b,
    c,
    0xffffff,
    (r() - 0.5) * 0.37,
    r() * 0.42 - 0.21,
  );
}
let serial = 0;
for (const g of s.cliffs) {
  const { x, z, a, b, h } = g;
  const key = seed + 997 * ++serial,
    berg = new T.LOD();
  for (const [n, d] of [
    [104, 0],
    [42, 225],
    [18, 540],
  ])
    berg.addLevel(new T.Mesh(iceberg(key, n), iceFace), d);
  berg.position.set(x, h * 0.36, z);
  berg.scale.set(a, h * 0.65, b);
  scene.add(berg);
  for (let j = 0; j < 6; j++) {
    const angle = r() * 6.28;
    glacier(
      x + cos(angle) * a * 0.83,
      h * 0.17,
      z + b * 0.79 * sin(angle),
      a * (0.14 + r() * 0.22),
      h * (0.19 + r() * 0.39),
      b * 0.28,
    );
  }
  for (let j = 0; j < 18; j++)
    batch(
      rock,
      x + (r() - 0.5) * a * 2.2,
      -22 - r() * 60,
      z + (r() - 0.5) * b * 1.9,
      13,
      37,
      19,
      0x284d60,
      r() - 0.5,
    );
}
for (let i = 0; i < 21; i++) {
  const z = -1220 - i * 34;
  glacier(-124, 70 + r() * 16, z, 162, 36 + r() * 14, 35);
  for (let k = 0; k < 24; k++)
    glacier(
      -260 + r() * 272,
      41 + r() * 16,
      z + r() * 29,
      1 + r() * 3,
      6 + r() * 21,
      2 + r() * 2,
    );
}
for (let j = 0; j < 120; j++) {
  const x = (j % 2 ? 1 : -1) * (680 + r() * 440),
    z = 200 - r() * 4600;
  glacier(x, 30, z, 185, 120 + r() * 340, 180);
}
for (const p of s.ice) {
  if (p.open) {
    // Windrows of crushed ice collect against exposed banks, not in the channel centre.
    p.poly.forEach(([x, z], i) => {
      const [u, w] = p.poly[(i + 1) % p.poly.length];
      if (s.at((u + x) * 0.51 - p.x * 0.02, (w + z) * 0.51 - p.z * 0.02).open)
        return;
      for (let t = 0; t < 1; t += 0.088) {
        let k = 0.3 + r() ** 2 * 1.34;
        batch(
          rock,
          x + (u - x) * t + r() - 0.5,
          -0.14,
          z + (w - z) * t + r() - 0.5,
          k,
          k * 0.43,
          k * 0.7,
          0x9dc7d8,
          r() * 0.6,
        );
      }
    });
  }
  if (p.open || r() > 0.085) continue;
  const n = p.thick < 0.6 ? 8 : 3;
  for (let i = 0; i < n; i++) {
    const w = 0.25 + r() ** 3 * 1.88;
    batch(
      rock,
      p.x + i * 1.4,
      -0.19,
      p.z + i * 0.66,
      w,
      0.15 + w * 0.46,
      w * 0.74,
      0xb7d7e4,
      r() - 0.5,
    );
    batch(
      rock,
      p.x + i * 1.4,
      -1,
      p.z + i * 0.6,
      w * 2,
      1 + r() * 4,
      w,
      0x679fb3,
    );
  }
}
const floor = mesh(
  new T.PlaneGeometry(1750, 4300, 100, 240).rotateX(-PI / 2),
  new T.MeshStandardMaterial({ color: 0x1b4353 }),
);
floor.position.z = -1910;
const bottom = floor.geometry.attributes.position;
for (let i = 0; i < bottom.count; i++)
  bottom.setY(i, -161 + 54 * N(bottom.getX(i) * 0.007, bottom.getZ(i) * 0.006));
floor.geometry.computeVertexNormals();
const red = 0xc43c22,
  iron = 0x273a48,
  ice = 0xe0f0fa,
  gold = 0xffa227;
function station(x, z) {
  for (let j = -1; j <= 1; j++) {
    let X = x + 46 * j;
    for (const side of [-1, 1]) {
      for (let k = -3; k <= 3; k++)
        batch(box, X + side * 14, 4, z + k * 8, 0.75, 9, 0.75, iron);
      batch(round, X, 10, z, 32, 6, 58, j ? red : gold);
      batch(box, X, 13.3, z, 33, 0.76, 59, ice);
      for (let k = -5; k <= 5; k++) {
        batch(box, X + side * 16.05, 10.45, z + k * 4.7, 0.12, 1.8, 3.9, iron);
        batch(
          box,
          X + side * 16.15,
          10.45,
          z + k * 4.7,
          0.14,
          1.26,
          3.48,
          0x7fabb9,
        );
      }
    }
    for (let k = 0; k < 26; k++) {
      batch(box, X, 14 + k, z, 0.24, 2, 0.24, iron);
      if (k % 4 === 0) batch(box, X, 14 + k, z, 5, 0.17, 0.24, red);
    }
  }
}
station(0, -2810);
station(0, -3926);
const lights = [];
for (let i = 0; i < 29; i++)
  for (const sign of [-1, 1]) {
    const x = sign * (16 + i * 1.8),
      z = -3900 + i * 16;
    batch(cyl, x, 2, z, 0.24, 4, 0.24, red);
    const o = mesh(
      new T.SphereGeometry(0.47),
      new T.MeshBasicMaterial({ color: gold }),
    );
    o.position.set(x, 4, z);
    lights.push(o);
  }
for (const sign of [-1, 1]) batch(box, sign * 26, 4, -3900, 22, 8, 3, red);
batch(box, 0, 8, -3900, 34, 1.4, 3, iron);
for (const { g, list } of forms.values()) {
  const m = new T.InstancedMesh(
    g,
    g.attributes.color ? iceFace : polar(new T.MeshStandardMaterial()),
    list.length,
  );
  list.forEach(([a, c], i) => {
    m.setMatrixAt(i, a);
    m.setColorAt(i, c);
  });
  scene.add(m);
}
forms.clear();
for (const b of s.fronts) {
  b.obj = mesh(cliffs[2], iceFace);
  b.obj.scale.set(b.size, b.size * 1.61, b.size);
}
const teams = [0xff4e24, 0xffb81d, 0x227ed2, 0x34ada2, 0x9b3e88];
for (const c of s.cars) {
  const o = (c.obj = new T.Group());
  scene.add(o);
  function add(x, y, z, w, h, d, color, g = round) {
    const m = mesh(g, new T.MeshStandardMaterial({ color }), o);
    m.position.set(x, y, z);
    m.scale.set(w, h, d);
    return m;
  }
  let C = teams[c.i];
  add(0, 0.87, 0, 2.25, 0.96, 4.85, C);
  add(0, 1.72, 0.28, 1.99, 0.96, 2.86, iron);
  add(0, 2.21, 0.3, 2.05, 0.15, 2.94, C);
  for (const side of [-1, 1]) {
    add(side * 0.98, 1.8, 0.55, 0.1, 0.94, 0.16, C);
    add(side * 0.73, 0.99, 2.42, 0.62, 0.17, 0.11, red);
    add(side * 0.73, 0.99, -2.42, 0.62, 0.17, 0.11, ice);
    for (const j of [-1, 1]) {
      add(
        side * 1.12,
        0.59,
        j * 1.56,
        1.26,
        0.62,
        1.26,
        0x151d25,
        cyl,
      ).rotation.z = PI / 2;
      add(side * 1.45, 0.59, j * 1.56, 0.64, 0.07, 0.64, iron, cyl).rotation.z =
        PI / 2;
    }
  }
  const shadow = mesh(
    new T.CircleGeometry(1, 24),
    new T.MeshBasicMaterial({ color: iron, transparent: true, opacity: 0.34 }),
  );
  shadow.rotation.x = -PI / 2;
  shadow.scale.set(1.72, 2.84, 1);
  c.shadow = shadow;
}
for (const o of s.pod) {
  o.model = orca(o.i);
  scene.add(o.model.root);
}
const snow = new T.BufferGeometry(),
  snowPos = new Float32Array(6000 * 3);
for (let i = 0; i < snowPos.length; i++) snowPos[i] = r() * 76 - 38;
snow.setAttribute("position", new T.BufferAttribute(snowPos, 3));
const flakes = new T.Points(
  snow,
  new T.PointsMaterial({
    color: 0xffffff,
    transparent: true,
    size: 0.095,
    opacity: 0.72,
  }),
);
scene.add(flakes);
const keys = new Set(),
  move = observer(cam, renderer.domElement, keys),
  regions = [
    [0, 13, 58],
    [58, 78, -510],
    [-163, 9, -1345],
    [21, 21, -1980],
    [0, 17, -2726],
    [0, 8, -3432],
    [0, 7, -3860],
  ],
  names = [
    "Frozen Expanse",
    "Glacier Labyrinth",
    "Ice Cathedral",
    "Calving Front",
    "Research Station",
    "Whiteout",
    "Extraction",
  ];
let follow = 0,
  run = true,
  slow = false,
  zone = 0,
  elapsed = 0,
  last = performance.now();
function visit(i) {
  follow = 0;
  zone = (i + 7) % 7;
  cam.position.set(...regions[zone]);
  cam.lookAt(
    cam.position.x,
    zone === 1 ? 36 : 1,
    cam.position.z - (zone === 1 ? 142 : 55),
  );
}
visit(0);
onkeydown = (e) => {
  keys.add(e.code);
  if (e.repeat) return;
  if (e.code === "Space") {
    run = !run;
    if (!audio && window.AudioContext) audio = new AudioContext();
    audio?.resume();
  }
  if (e.key === "t") slow = !slow;
  if (e.key === "r" || e.key === "Enter")
    location.search =
      "?seed=" +
      (e.key === "r" ? crypto.getRandomValues(new Uint32Array(1))[0] : seed);
  if (/^\d$/.test(e.key)) follow = Number(e.key);
  if (e.key === "[") visit(zone - 1);
  if (e.key === "]") visit(zone + 1);
  if ("wasdqe".includes(e.key)) follow = 0;
};
onkeyup = (e) => keys.delete(e.code);
onblur = () => keys.clear();
let audio;
function rumble(stage, d) {
  const a = audio,
    t = a.currentTime,
    o = a.createOscillator(),
    g = a.createGain();
  o.type = "triangle";
  o.frequency.setValueAtTime(164 - stage * 19, t);
  o.frequency.exponentialRampToValueAtTime(28, t + 0.4);
  g.gain.setValueAtTime(0.044 * stage * (1 - d / 125), t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.43);
  o.connect(g);
  g.connect(a.destination);
  o.start();
  o.stop(t + 0.47);
}
const snowMat = new T.MeshStandardMaterial({ color: 0xdeeffa });
// Ballistic spindrift and crushed ice around the moving pressure front.
const spray = new T.InstancedMesh(
  new T.IcosahedronGeometry(1, 0),
  snowMat,
  4096,
);
spray.frustumCulled = false;
scene.add(spray);
function splash() {
  let n = 0;
  for (const wave of s.waves) {
    const { age, p, power } = wave;
    for (let i = 0; i < 420 && n < 4096; i++) {
      const a = i * 2.39996,
        b = 0.5 + 0.5 * sin(i * 47.122),
        t = age - 0.24 * b;
      if (t < 0) continue;
      const y = t * (3 + 10 * b) - 4.905 * t * t,
        foam = y < 0;
      const d = foam ? age * (7 + 3 * b) : 2 + b * 3 + t * (4 + power * 1.2);
      const x = p.x + d * cos(a),
        z = p.z + d * sin(a);
      if (foam && (!s.at(x, z).open || age > 3)) continue;
      const w = (0.047 + 0.21 * b * b) * (foam ? 1 - age / 3 : 1);
      dummy.position.set(x, 0.14 + max(0, y), z);
      dummy.scale.set(w, w * (foam ? 0.25 : 1.8), w * 0.67);
      dummy.rotation.set(a + t, i, t * 4);
      dummy.updateMatrix();
      spray.setMatrixAt(n++, dummy.matrix);
    }
  }
  spray.count = n;
  spray.instanceMatrix.needsUpdate = true;
}
const shafts = mesh(
  new T.SphereGeometry(105, 24, 16),
  new T.ShaderMaterial({
    uniforms: { t: clock },
    transparent: true,
    depthWrite: false,
    side: T.BackSide,
    blending: T.AdditiveBlending,
    vertexShader: `varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:
      noise +
      `uniform float t;varying vec3 ray;void main(){vec3 p=normalize(ray);float f=fb(vec2((p.x-.39*p.y)*11.+t*.06,p.z*2.));float rays=pow(f,4.)*smoothstep(-.4,.56,p.y);gl_FragColor=vec4(.26,.76,.97,rays*.47);}`,
  }),
);
const shoal = new T.InstancedMesh(
  new T.SphereGeometry(1, 8, 5),
  new T.MeshStandardMaterial({ color: 0x77abb8 }),
  720,
);
shoal.frustumCulled = false;
scene.add(shoal);

function below(p) {
  shafts.position.copy(p);
  for (let i = 0; i < 720; i++) {
    const k = Math.floor(i / 24),
      time = s.time * 0.21;
    dummy.position.set(
      66 * sin(k * 3.4) + 15 * sin(time + k) + 7 * cos(i * 77),
      -18 - 12 * sin(k) + 3 * cos(i * 25 + time),
      -143 - k * 127 + 13 * sin(i) + 8 * cos(time + k),
    );
    dummy.rotation.set(0, time + k + 0.2 * sin(i + 9 * time), 0);
    dummy.scale.set(0.095, 0.15, 0.62);
    dummy.updateMatrix();
    shoal.setMatrixAt(i, dummy.matrix);
  }
  shoal.instanceMatrix.needsUpdate = true;
}
function render(now) {
  let delta = min(0.12, (now - last) * 0.001);
  last = now;
  if (run) elapsed += delta * (slow ? 0.25 : 1);
  while (elapsed >= dt) {
    s.step();
    elapsed -= dt;
  }
  clock.value = s.time;
  sky.material.uniforms.time.value = s.time;
  for (const p of s.dirty) fracture(p);
  s.dirty.clear();
  for (const event of s.events) {
    const d = Math.hypot(
      cam.position.x - event.p.x,
      cam.position.z - event.p.z,
    );
    if (d < 125 && audio) rumble(event.stage, d);
  }
  s.events.length = 0;
  for (const a of s.slides)
    for (const b of a.blocks) {
      if (!b.obj) {
        b.obj = mesh(rock, snowMat);
        b.obj.scale.set(b.size * 1.5, b.size, b.size * 1.2);
      }
      b.obj.position.copy(b.p);
      b.obj.rotation.z = b.v.x * 0.044;
    }
  for (const f of s.floes) {
    if (!f.obj) {
      const xyz = [],
        col = [];
      plate(f.source, f.poly, xyz, col, true);
      f.obj = mesh(geometry(xyz, col), solid);
    }
    f.obj.position.copy(f.p);
    f.obj.rotation.set(...f.rot.toArray());
  }
  for (const b of s.fronts) {
    b.obj.position.copy(b.p);
    b.obj.rotation.z = b.angle;
  }
  for (const c of s.cars) {
    c.obj.position.copy(c.p);
    c.obj.rotation.y = Math.atan2(-c.v.x, -c.v.z || 1);
    c.shadow.position.set(c.p.x, 0.38, c.p.z);
    c.shadow.visible = !s.at(c.p.x, c.p.z).open;
  }
  for (const o of s.pod) o.model.update(o, delta);
  const p = cam.position;
  if (follow) {
    const whale = follow > 5,
      target = whale ? s.pod[follow - 6] : s.cars[follow - 1];
    p.copy(target.p).add(whale ? V(23, 1, 16) : V(6, 6, 13));
    cam.lookAt(target.p.x, target.p.y, target.p.z - (whale ? 0 : 7));
  } else p.add(move(delta).multiplyScalar(2.4));
  sky.position.copy(p);
  water.renderOrder = p.y < 0 ? 2 : -1;
  const under = p.y < 0,
    storm = s.storm(p.x, p.z),
    dark = max(0.05, 1 + p.y / 180);
  const range = under
    ? 145
    : Math.min(1400, 2.7 / (0.0015 + 0.009 * storm ** 2 + 0.105 * storm ** 9));
  if (Math.abs(cam.far - range) > 5) {
    cam.far = range;
    cam.updateProjectionMatrix();
  }
  sky.visible = !under && storm < 0.72;
  scene.fog.color
    .set(under ? 0x12516a : 0xd4e4ee)
    .multiplyScalar(under ? dark : 1);
  scene.fog.density = under
    ? 0.019 + 0.018 * (1 - dark)
    : 0.0015 + 0.009 * storm ** 2 + 0.105 * storm ** 9;
  sun.intensity = under ? 0.64 : 1.94 - storm * 1.43;
  ambient.intensity = under ? 1.57 * dark : 1.85;
  splash();
  shafts.visible = shoal.visible = under;
  if (under) below(p);
  flakes.visible = under || storm > 0.045;
  flakes.material.size = under ? 0.037 : 0.095;
  flakes.material.opacity = under ? 0.31 : 0.72;
  flakes.position.copy(p);
  snow.setDrawRange(0, under ? 1800 : Math.floor(6000 * storm));
  for (let i = 0; i < snowPos.length; i += 3) {
    snowPos[i] += (under ? 0.24 : 4 + storm * 27) * delta;
    if (snowPos[i] > 38) snowPos[i] -= 76;
    snowPos[i + 1] -= (under ? -0.35 : 2 + (i % 7)) * delta;
    if (snowPos[i + 1] > 38) snowPos[i + 1] -= 76;
    if (snowPos[i + 1] < -38) snowPos[i + 1] += 76;
  }
  snow.attributes.position.needsUpdate = true;
  for (const l of lights)
    l.material.color.set(sin(s.time * 5 + l.position.z) > 0.3 ? 0xffd77b : red);
  const area = regions.reduce(
    (a, b, i) => (abs(b[2] - p.z) < abs(regions[a][2] - p.z) ? i : a),
    0,
  );
  document.querySelector("span").textContent =
    names[area].toUpperCase() +
    " · " +
    seed +
    " / " +
    (under
      ? Math.round(-p.y) + " M DEEP"
      : Math.round(1.6 / scene.fog.density) + " M VIS");
  document.querySelector("aside").innerHTML =
    (run ? "LIVE" : "PAUSED") +
    "　" +
    s.time.toFixed(1) +
    " S<br>" +
    s.cars
      .map(
        (c) =>
          `${c.i + 1}　${c.out ? "OUT" : c.finish ? c.finish.toFixed(1) + " S" : Math.round(finish + c.p.z) + " M"}`,
      )
      .join("<br>") +
    "<br>" +
    s.stats.failures +
    " FRACTURES" +
    (follow > 5 ? "<br>" + s.pod[follow - 6].mode.toUpperCase() : "");
  renderer.render(scene, cam);
}
renderer.setAnimationLoop(render);
