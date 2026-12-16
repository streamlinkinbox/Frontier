import { intermodal } from "./intermodal.js";
import { shipping } from "./shipping.js";
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

import { freight, dt, v, sea, end } from "./freight.js";
import { observer } from "./observer.js";
import { createRng } from "./rock2/SpatialNoise3D.js";
const { PI, sin, cos, min, max, abs } = Math,
  seed =
    +new URLSearchParams(location.search).get("seed") ||
    crypto.getRandomValues(new Uint32Array(1))[0],
  r = createRng(seed ^ 177).float,
  scene = new T.Scene(),
  cam = new T.PerspectiveCamera(65, 1, 0.15, 2100),
  renderer = new T.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(min(1.5, devicePixelRatio));
document.body.append(renderer.domElement);
onresize = () => {
  cam.aspect = innerWidth / innerHeight;
  cam.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
};
onresize();
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
scene.fog = new T.FogExp2(0x8493a1, 0.0033);
scene.background = scene.fog.color;
const sun = new T.DirectionalLight(0xd5e8ff, 1.94),
  flash = new T.DirectionalLight(0xe3eeff, 0);
sun.position.set(-65, 100, -56);
flash.position.set(40, 60, 40);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, {
  left: -77,
  right: 77,
  bottom: -77,
  top: 77,
  far: 285,
});
sun.shadow.normalBias = 0.033;
scene.add(
  new T.HemisphereLight(0xeaf4ff, 0x6c7b89, 1.48),
  sun,
  sun.target,
  flash,
);
const clock = { value: 0 },
  noise = `float hash(vec2 p){vec3 a=fract(p.xyx*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}float fb(vec2 p){float a=.54,k=0.;for(int i=0;i<5;i++){k+=a*n(p);a*=.5;p=mat2(1.8,1.2,-1.2,1.8)*p+15.;}return k;}`;
const sky = new T.Mesh(
  new T.SphereGeometry(1700, 32, 18),
  new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: { t: clock, light: { value: 0 } },
    vertexShader: `varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(d,1.);}`,
    fragmentShader:
      noise +
      `varying vec3 d;uniform float t,light;void main(){vec3 a=normalize(d);vec2 p=a.xz/(.24+max(.0,a.y))+vec2(t*.017,0.);float f=fb(p*1.4+fb(p*2.));vec3 c=mix(vec3(.018,.032,.054),vec3(.29,.38,.47),smoothstep(.31,.87,f));gl_FragColor=vec4(mix(vec3(.23,.29,.36),c,smoothstep(.0,.32,a.y))+light*.28,1.);
#include <colorspace_fragment>
}`,
  }),
);
scene.add(sky);
const grid = new T.PlaneGeometry(2, 2, 370, 370).rotateX(-PI / 2),
  verts = grid.attributes.position;
for (let i = 0; i < verts.count; i++) {
  const x = verts.getX(i),
    z = verts.getZ(i);
  verts.setXYZ(i, x * (240 + 940 * x * x), -11, z * (285 + 960 * z * z));
}
const water = new T.Mesh(
  grid,
  new T.ShaderMaterial({
    uniforms: {
      t: clock,
      light: sky.material.uniforms.light,
      deckInverse: { value: new T.Matrix4() },
    },
    vertexShader: `uniform float t;varying vec3 pt;void main(){pt=position;${sea.map(([a, b, c, d]) => `pt.y+=sin(pt.x*${a}+pt.z*${b}+t*${d})*${c};`).join("")}gl_Position=projectionMatrix*viewMatrix*vec4(pt,1.);}`,
    fragmentShader:
      noise +
      `varying vec3 pt;uniform float t,light;uniform mat4 deckInverse;void main(){vec3 local=(deckInverse*vec4(pt,1.)).xyz;
 float width=local.z< -140.?26.*clamp((local.z+166.)/26.,0.,1.):25.95;
 if(local.z<144.&&abs(local.x)<width)discard;
 vec2 p=local.xz;float foam=fb(p*.37+vec2(t*.48,0.));vec3 N=normalize(cross(dFdx(pt),dFdy(pt)));N.xz+=vec2(foam-.5,n(p*.85+t)-.5)*.28;vec3 eye=normalize(cameraPosition-pt);float f=pow(1.-clamp(dot(normalize(N),eye),0.,1.),3.);vec3 c=mix(vec3(.005,.035,.052),vec3(.19,.32,.4),f);float edge=abs(abs(pt.x)-26.);float wake=(1.-smoothstep(0.,8.,edge))*step(abs(pt.z),141.);c+=vec3(.57,.72,.78)*smoothstep(.7,1.03,foam+(pt.y+10.)*.055+wake*.39);gl_FragColor=vec4(mix(c+light*.21,vec3(.23,.29,.36),smoothstep(80.,560.,distance(pt,cameraPosition))),1.);
#include <colorspace_fragment>
}`,
  }),
);
scene.add(water);
const white = 0xd1d5cf,
  yellow = 0xf1ac29,
  dark = 0x1a2830,
  red = 0xb83820,
  steel = 0x53646e,
  black = 0x111821,
  colors = [0xb23d28, 0x265d71, 0xe09d31, 0x317a76, 0x7c8c9b],
  teams = [0xf7a522, 0x30bcd7, 0xdd4533, 0xeeeeee, 0x8065cf];
const box = new T.BoxGeometry(),
  tube = new T.CylinderGeometry(0.5, 0.5, 1, 18),
  rounded = new RoundedBoxGeometry(1, 1, 1, 1, 0.08),
  palette = new Map();
function group(parent = scene) {
  let o = new T.Group();
  parent.add(o);
  return o;
}
function part(o, x, y, z, w, h, d, c, g = box, rx = 0, rz = 0) {
  if (!palette.has(c))
    palette.set(
      c,
      new T.MeshStandardMaterial({
        color: c,
        roughness: 0.38,
        metalness: 0.31,
      }),
    );
  const m = new T.Mesh(g, palette.get(c));
  m.position.set(x, y, z);
  m.scale.set(w, h, d);
  m.rotation.set(rx, 0, rz);
  m.castShadow = m.receiveShadow = true;
  o.add(m);
  return m;
}
function batch(o) {
  const groups = new Map();
  for (const child of [...o.children]) {
    if (!child.isMesh) continue;
    const key = child.material.uuid + child.geometry.uuid;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(child);
  }
  for (const a of groups.values()) {
    if (a.length < 2) continue;
    const m = new T.InstancedMesh(a[0].geometry, a[0].material, a.length);
    a.forEach((u, i) => {
      u.updateMatrix();
      m.setMatrixAt(i, u.matrix);
      o.remove(u);
    });
    m.castShadow = m.receiveShadow = true;
    o.add(m);
  }
}
const hull = group();
function shell() {
  const xyz = [],
    ind = [];
  const sections = [
    [-166, 0.1, 4],
    [-162, 8, 3],
    [-155, 17, 1.5],
    [-140, 26, 0],
    [115, 26, 0],
    [140, 26, 0],
    [146, 22, 0],
    [149, 0.1, 0],
  ];
  for (const [z, w, rise] of sections) {
    for (const [k, y] of [
      [-1, rise],
      [-1, -4],
      [-0.97, -12],
      [-0.82, -16],
      [-0.54, -19],
      [0.54, -19],
      [0.82, -16],
      [0.97, -12],
      [1, -4],
      [1, rise],
    ])
      xyz.push(w * k, y, z);
  }
  for (let j = 0; j < sections.length - 1; j++)
    for (let i = 0; i < 10; i++) {
      const a = j * 10 + i,
        b = j * 10 + ((i + 1) % 10);
      ind.push(a, b, a + 10, a + 10, b, b + 10);
    }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
  g.setIndex(ind);
  g.computeVertexNormals();
  const m = new T.Mesh(
    g,
    new T.MeshStandardMaterial({ color: dark, side: T.DoubleSide }),
  );
  m.position.y = -0.035;
  hull.add(m);
}
shell();
function lamp(x, y, z, c) {
  const m = new T.Mesh(
    new T.SphereGeometry(0.19),
    new T.MeshBasicMaterial({ color: c }),
  );
  m.position.set(x, y, z);
  hull.add(m);
  const l = new T.PointLight(c, 17, 8);
  l.position.copy(m.position);
  hull.add(l);
}
function fittings() {
  for (const s of [-1, 1]) {
    for (let j = -137; j <= 137; j += 3) {
      part(hull, s * 25.69, 1.01, j, 0.115, 1.96, 0.115, white);
      part(
        hull,
        s * 25.54,
        0.53,
        j,
        0.18,
        1.37,
        0.16,
        steel,
        box,
        0,
        -s * 0.25,
      );
    }
    for (const y of [1.44, 1.93])
      part(hull, s * 25.68, y, 0, 0.11, 0.11, 277, white);
    for (let j = -132; j <= 120; j += 9) {
      part(hull, s * 25.5, -1.17, j, 1.2, 1.44, 4.15, red, rounded);
      part(hull, s * 25.55, -1, j, 1.25, 0.37, 4.2, white);
    }
    for (let k = 0; k < 4; k++) {
      const y = 4 + k * 3.38;
      part(hull, 0, y, 131, 39 - k * 2, 3.31, 13, white, rounded);
      part(hull, 0, y - 1.62, 131, 43 - k * 1.4, 0.32, 16, steel);
      for (let i = -8; i <= 8; i++)
        part(hull, i * 1.84, y + 0.4, 124.42, 1.18, 1.32, 0.23, dark, rounded);
      part(hull, s * (21 - k * 0.7), y - 1, 131, 0.09, 0.09, 16, white);
    }
    for (let i = 0; i < 2; i++) {
      part(hull, s * 12, 19 + i * 2, 133, 4.8, 4, 4.8, i ? dark : red, tube);
      part(hull, s * 12, 21.4, 133, 4.97, 0.37, 4.97, white, tube);
    }
    for (let k = 0; k < 9; k++)
      part(hull, s * 6, 1.82 + k * 0.64, end, 0.5, 0.32, 0.58, white);
    part(hull, s * 6, 3.5, end, 0.46, 7, 0.55, yellow);
    lamp(s * 5.82, 5.9, end + 1, 0x48ffad);
    for (let k = -130; k <= 120; k += 10) {
      part(hull, s * 10, 0.015, k, 0.055, 0.021, 10, dark);
      part(hull, s * 16, 0.015, k, 0.12, 0.025, 9.91, yellow);
      for (let j = -2; j <= 2; j++)
        part(hull, s * 12 + j * 4, 0.018, k, 0.24, 0.03, 0.52, black);
    }
  }
  for (let j = -140; j < 140; j += 10)
    part(hull, 0, 0.003, j, 51, 0.008, 0.042, black);
  part(hull, 0, 6.85, end, 13, 0.71, 0.58, yellow);
  part(hull, 0, 21, 132, 0.62, 14, 0.62, white, tube);
  for (let i = 0; i < 4; i++)
    part(hull, 0, 18 + 2 * i, 132, 10 - i * 1.7, 0.16, 0.21, steel);
  for (const z of [-81, 0, 81]) {
    for (const s of [-1, 1]) {
      part(hull, 0, 12, z + s * 1.52, 42, 0.44, 0.45, yellow);
      part(hull, 0, 14.8, z + s * 1.52, 42, 0.34, 0.34, yellow);
      for (let j = 0; j < 20; j++)
        part(
          hull,
          -19 + j * 2,
          13.4,
          z + s * 1.52,
          0.19,
          3.46,
          0.19,
          yellow,
          box,
          0,
          j % 2 ? 0.62 : -0.62,
        );
      for (let k = 0; k < 23; k++)
        part(hull, s * 19.8, 0.44 + k * 0.5, z + 1.62, 1.2, 0.075, 0.13, dark);
      lamp(s * 19.8, 15, z, 0xff431e);
    }
  }
}
function deckWater({ nx, nz, depth }) {
  const g = new T.PlaneGeometry(52, 280, nx - 1, nz - 1).rotateX(-PI / 2);
  g.setAttribute("depthM", new T.BufferAttribute(depth, 1));
  const m = new T.Mesh(
    g,
    new T.ShaderMaterial({
      uniforms: { t: clock },
      transparent: true,
      depthWrite: false,
      vertexShader: `attribute float depthM; varying vec3 deck;varying float level;void main(){level=depthM;deck=position;deck.y=level+.028;gl_Position=projectionMatrix*modelViewMatrix*vec4(deck,1.);}`,
      fragmentShader:
        noise +
        `uniform float t;varying vec3 deck;varying float level;
 void main(){if(level<.003)discard;float n1=fb(deck.xz*vec2(.8,1.9)+vec2(t*.61,t*.27));float crest=smoothstep(.51,.88,n1+.13*smoothstep(.1,.4,level));vec3 col=mix(vec3(.043,.144,.195),vec3(.43,.61,.68),n1);col=mix(col,vec3(.89,.96,1.),crest);gl_FragColor=vec4(col,smoothstep(.003,.045,level)*(.36+crest*.46));
 #include <colorspace_fragment>
 }`,
    }),
  );
  hull.add(m);
  return g.attributes.depthM;
}
function setup(s) {
  fittings();
  for (const load of s.cranes) {
    part(hull, load.x, 11.64, load.z, 3.8, 0.78, 3.5, yellow, rounded);
    part(hull, load.x, 11.25, load.z, 3.42, 0.24, 2.76, black);
    for (const l of load.lines)
      l.mesh = part(scene, 0, 0, 0, 0.056, 1, 0.056, black, tube);
  }
  for (const { x, y, z, w, h, d, type } of s.boxes) {
    const c =
      type === "stack"
        ? colors[Math.floor(r() * 5)]
        : type === "leg" || type === "gate"
          ? yellow
          : type === "deck"
            ? 0x526068
            : dark;
    if (type === "cross" || type === "stack") {
      const container = intermodal(Math.floor(r() * 6));
      container.position.set(x, y, z);
      container.rotation.y = type === "stack" ? Math.PI / 2 : 0;
      container.scale.set(
        Math.max(w, d) / 6.06,
        h / 2.59,
        Math.min(w, d) / 2.44,
      );
      hull.add(container);
      continue;
    }
    const element = part(hull, x, y, z, w, h, d, c);
    if (type === "deck") {
      element.material = element.material.clone();
      element.material.onBeforeCompile = (u) => {
        u.vertexShader =
          "varying vec2 floorUV;\n" +
          u.vertexShader.replace(
            "#include <begin_vertex>",
            "#include <begin_vertex>\n floorUV=position.xz*vec2(52.,280.);",
          );
        u.fragmentShader =
          noise +
          "varying vec2 floorUV;\n" +
          u.fragmentShader.replace(
            "#include <roughnessmap_fragment>",
            `#include <roughnessmap_fragment>
       float wet=smoothstep(.39,.58,fb(floorUV*.32)+.09*n(floorUV*8.));
       diffuseColor.rgb*=.93-.32*wet+.14*n(floorUV*31.);
       roughnessFactor=mix(.61,.12,wet);`,
          );
      };
    }
  }
  batch(hull);
  for (const [i, o] of s.cargo.entries()) {
    const m = (o.obj = group()),
      c = colors[i % 5];
    if (o.kind === "container") {
      o.shell = intermodal(i, true);
      m.add(o.shell);
      continue;
    }
    if (o.kind === "cage") {
      const L = (o.door = group());
      for (const a of [-1, 1]) {
        part(m, 0, a * 1.53, 0, 3.5, 0.18, 7.3, c);
        part(m, 0, 0, a * 3.57, 3.5, 3.24, 0.16, c);
        for (let k = -1; k <= 1; k++)
          part(m, k * 1.36, 0, a * 3.69, 0.09, 3.09, 0.11, steel);
        part(L, 0, a * 1.4, 0, 0.21, 0.18, 7, yellow);
        part(L, 0, 0, a * 3.38, 0.21, 2.91, 0.16, dark);
      }
      part(m, o.side * 1.67, 0, 0, 0.16, 3.24, 7.3, c);
      part(L, 0, 0, 0, 0.14, 3, 7, c);
      for (let j = -3.15; j <= 3.16; j += 0.35) {
        part(m, o.side * 1.78, 0, j, 0.105, 2.94, 0.14, c);
        part(L, 0, 0, j, 0.2, 2.74, 0.13, c);
      }
      batch(L);
    } else if (o.kind === "drum") {
      part(m, 0, 0, 0, 1.12, 1.54, 1.12, c, tube);
      for (const y of [-0.72, -0.38, 0.38, 0.72])
        part(m, 0, y, 0, 1.17, 0.074, 1.17, dark, tube);
      part(m, 0, 0, 0, 1.13, 0.36, 1.13, white, tube);
    } else {
      shipping(m, i);
      if (o.kind === "pallet") {
        for (const sign of [-1, 1]) {
          const rack = new T.Group();
          rack.position.x = sign * 1.218;
          m.add(rack);
          shipping(rack, i + sign + 4);
          part(m, sign * 1.16, 0, 0, 0.064, 1.29, 1.23, dark);
        }
        part(m, 0, -0.606, 0, 3.65, 0.084, 1.25, 0x765338);
      }
    }
    batch(m);
  }
  for (const c of s.cars) {
    const m = (c.obj = group()),
      color = teams[c.i];
    part(m, 0, 0.04, 0, 2, 0.71, 4.18, color, rounded);
    part(m, 0, 0.55, 0.19, 1.79, 0.68, 2.59, black, rounded);
    part(m, 0, 0.91, 0.29, 1.68, 0.1, 2.13, color, rounded);
    for (const a of [-1, 1]) {
      part(m, a * 0.61, 0.19, 2.09, 0.64, 0.15, 0.046, 0xff3232);
      part(m, a * 0.61, 0.19, -2.09, 0.64, 0.16, 0.049, white);
      part(m, a * 0.83, 0.52, 0.46, 0.12, 0.73, 0.12, color);
      for (const j of [-1, 1]) {
        part(
          m,
          a * 0.98,
          -0.32,
          j * 1.39,
          0.84,
          0.36,
          0.84,
          black,
          tube,
          0,
          PI / 2,
        );
        part(
          m,
          a * 1.17,
          -0.32,
          j * 1.39,
          0.45,
          0.05,
          0.45,
          steel,
          tube,
          0,
          PI / 2,
        );
      }
    }
    batch(m);
  }
}
const lines = new Float32Array(6200 * 6),
  rainGeo = new T.BufferGeometry();
for (let i = 0; i < lines.length; i += 6) {
  lines[i] = r() * 100 - 50;
  lines[i + 1] = r() * 80 - 40;
  lines[i + 2] = r() * 100 - 50;
}
rainGeo.setAttribute("position", new T.BufferAttribute(lines, 3));
const rain = new T.LineSegments(
  rainGeo,
  new T.LineBasicMaterial({
    color: 0xc2dce9,
    transparent: true,
    opacity: 0.26,
    depthWrite: false,
  }),
);
rain.frustumCulled = false;
scene.add(rain);
freight(seed).then((s) => {
  setup(s);
  const washAttribute = deckWater(s.water);
  let craneIndex = 0;
  let follow = -1,
    manual = false,
    run = true,
    slow = false,
    carry = 0,
    last = performance.now();
  const keys = new Set(),
    fly = observer(cam, renderer.domElement, keys, () => follow < 0),
    axis = (a, b) => keys.has("Key" + a) - keys.has("Key" + b);
  function view(i) {
    manual = false;
    follow = -1;
    const a =
      i === 6 ? [158, 78, 132] : i === 7 ? [1, 8, 101] : [-10, 10.8, 122];
    cam.position.set(...a);
    cam.lookAt(
      ...(i === 6 ? [0, 0, 5] : i === 7 ? [-10, 2, 94] : [1, 0.2, 96]),
    );
  }
  view(0);
  if (new URLSearchParams(location.search).has("drive")) {
    manual = true;
    follow = 0;
  }
  onkeydown = (e) => {
    keys.add(e.code);
    if (e.repeat) return;
    if (e.code === "Space") run = !run;
    if (e.code === "KeyT") slow = !slow;
    if (e.code === "KeyC")
      s.release(
        follow === -3 ? s.cranes[craneIndex] : s.cranes.find((o) => !o.dropped),
      );
    if (e.code === "KeyO") {
      manual = false;
      if (follow === -4) craneIndex = (craneIndex + 1) % 3;
      follow = -4;
      s.unlock(s.cranes[craneIndex]);
    }
    if (e.key === "9") {
      manual = false;
      craneIndex =
        follow === -3
          ? (craneIndex + 1) % 3
          : Math.max(
              0,
              s.cranes.findIndex((o) => !o.dropped),
            );
      follow = -3;
    }
    if (e.code === "KeyV") {
      if (!manual && (s.cars[0].finish || s.cars[0].out)) {
        location.search = "?seed=" + seed + "&drive";
        return;
      }
      manual = !manual;
      follow = manual ? 0 : -1;
    }
    if (e.code === "KeyR" || e.code === "Enter")
      location.search =
        "?seed=" +
        (e.code === "Enter"
          ? seed
          : crypto.getRandomValues(new Uint32Array(1))[0]);
    if (/^[1-5]$/.test(e.key)) {
      manual = false;
      follow = +e.key - 1;
    }
    if ("067".includes(e.key)) view(+e.key);
    if (e.key === "8") {
      manual = false;
      follow = -2;
    }
    if (!manual && "wasdqe".includes(e.key)) follow = -1;
  };
  onkeyup = (e) => keys.delete(e.code);
  onblur = () => keys.clear();
  function sync(m, B) {
    m.position.copy(B.translation());
    m.quaternion.copy(B.rotation());
  }
  function render(now) {
    const delta = min(0.12, (now - last) / 1000);
    last = now;
    const elapsed = run ? delta * (slow ? 0.25 : 1) : 0;
    carry += elapsed;
    while (carry >= dt) {
      s.step(manual ? { gas: axis("W", "S"), turn: axis("D", "A") } : null);
      carry -= dt;
    }
    sync(hull, s.ship);
    hull.updateMatrix();
    water.material.uniforms.deckInverse.value.copy(hull.matrix).invert();
    washAttribute.needsUpdate = true;
    for (const o of [...s.cars, ...s.cargo]) {
      sync(o.obj, o.B);
      if (o.shell)
        o.leaves.forEach(
          (leaf, i) => (o.shell.children[i].rotation.y = leaf.angle),
        );
      if (o.door) sync(o.door, o.lid);
    }
    for (const o of s.cranes)
      for (const l of o.lines) {
        const m = l.mesh,
          start = l.anchor.clone().applyQuaternion(s.q).add(s.pos),
          bottom = o.dropped
            ? start.clone().add(v(0, -0.72, 0))
            : l.corner
                .clone()
                .applyQuaternion(o.obj.quaternion)
                .add(o.obj.position);
        m.position.lerpVectors(start, bottom, 0.5);
        m.scale.y = start.distanceTo(bottom);
        m.quaternion.setFromUnitVectors(
          v(0, 1, 0),
          start.sub(bottom).normalize(),
        );
      }
    if (follow === -4) {
      const m = s.cranes[craneIndex].obj;
      cam.position.copy(
        v(8, 0.7, 1.6).applyQuaternion(m.quaternion).add(m.position),
      );
      cam.lookAt(v(2.6, 0, 0).applyQuaternion(m.quaternion).add(m.position));
    } else if (follow === -3) {
      const o = s.cranes[craneIndex];
      cam.position.copy(
        v(o.x + 7, 7, o.z + 14)
          .applyQuaternion(s.q)
          .add(s.pos),
      );
      cam.lookAt(v(o.x, 6, o.z).applyQuaternion(s.q).add(s.pos));
    } else if (follow === -2) {
      const item = s.cargo.find((o) => o.kind === "pallet");
      const p = item.obj.position;
      cam.position.copy(p).add(v(3.35, 1.85, 4.75).applyQuaternion(s.q));
      cam.lookAt(p);
    } else if (follow >= 0) {
      const p = s.cars[follow].obj.position;
      cam.position.copy(p).add(v(0, 4.75, 10).applyQuaternion(s.q));
      cam.lookAt(p.clone().add(v(0, 1, -9).applyQuaternion(s.q)));
    } else cam.position.add(fly(delta).multiplyScalar(1.8));
    const pos = cam.position;
    sun.target.position.copy(pos);
    sun.position.copy(pos).add(v(-65, 100, -56));
    clock.value = s.phase + s.time;
    sky.position.copy(pos);
    rain.position.copy(pos);
    flash.intensity =
      3 * max(0, sin(clock.value * 1.63) * cos(clock.value * 0.41)) ** 55;
    sky.material.uniforms.light.value = flash.intensity;
    for (let i = 0; i < lines.length; i += 6) {
      lines[i] = ((lines[i] + 50 + elapsed * 12) % 100) - 50;
      lines[i + 1] = ((lines[i + 1] + 120 - elapsed * 32) % 80) - 40;
      lines[i + 3] = lines[i] + 0.27;
      lines[i + 4] = lines[i + 1] - 0.72;
      lines[i + 5] = lines[i + 2] - 0.13;
    }
    rainGeo.attributes.position.needsUpdate = true;
    document.querySelector("span").textContent =
      (manual
        ? "DRIVING 01"
        : follow === -3
          ? "CRANE CAM"
          : follow === -2
            ? "PALLET CAM"
            : follow < 0
              ? "FREE CAMERA"
              : "FOLLOW 0" + (follow + 1)) +
      "　 /　 " +
      seed +
      "　 ·　 ROLL " +
      ((s.angles[0] * 180) / PI).toFixed(1) +
      "°";
    document.querySelector("aside").innerHTML =
      (run ? (slow ? "¼ SPEED" : "LIVE") : "PAUSED") +
      "　" +
      s.time.toFixed(1) +
      " S<br>" +
      s.cars
        .map(
          (c) =>
            `0${c.i + 1}　${c.finish ? c.finish.toFixed(2) + " S" : c.out ? (c.health ? "OVERBOARD" : "WRECKED") : Math.max(0, Math.round(c.p.z - end)) + " M　·　" + Math.ceil(c.health) + "%"}`,
        )
        .join("<br>") +
      "<br>" +
      s.cargo.filter((o) => o.released).length +
      " LOOSE";
    renderer.render(scene, cam);
  }
  renderer.setAnimationLoop(render);
});
