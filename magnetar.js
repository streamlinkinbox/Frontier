import { patisserie } from "./patisserie.js";
import { grade } from "./workings.js";
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { Sky } from "three/addons/objects/Sky.js";
import { observer } from "./observer.js";
import { createRng } from "./rock2/SpatialNoise3D.js";
import { yard, V, dt, finish } from "./flux.js";
const seed =
    +new URLSearchParams(location.search).get("seed") ||
    crypto.getRandomValues(new Uint32Array(1))[0],
  r = createRng(seed ^ 1407).float,
  { min, max, abs, PI, sin, cos } = Math,
  scene = new T.Scene(),
  cam = new T.PerspectiveCamera(63, 1, 0.12, 3200),
  renderer = new T.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(min(devicePixelRatio, 1.5));
document.body.append(renderer.domElement);
onresize = () => {
  cam.aspect = innerWidth / innerHeight;
  cam.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
};
onresize();
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
const sky = new Sky(),
  sun = new T.DirectionalLight(0xffcf94, 2.85);
sky.scale.setScalar(2400);
sky.material.uniforms.sunPosition.value.set(-0.73, 0.37, -0.47);
sky.material.uniforms.cloudCoverage.value = 0.72;
sky.material.uniforms.turbidity.value = 10;
sky.material.fragmentShader = sky.material.fragmentShader.replace(
  "gl_FragColor = vec4( texColor, 1.0 );",
  "gl_FragColor=vec4(mix(vec3(.55,.48,.39),texColor/(1.4+texColor)*vec3(.95,.79,.63),smoothstep(0.,.36,direction.y)),1.);",
);
scene.fog = new T.FogExp2(0xc5b8a6, 0.0056);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, {
  left: -82,
  right: 82,
  top: 82,
  bottom: -82,
  far: 340,
});
sun.shadow.normalBias = 0.045;
scene.add(
  sky,
  sun,
  sun.target,
  new T.HemisphereLight(0xe3ecff, 0x93816f, 1.42),
);
const orange = 0xd58523,
  iron = 0x464647,
  black = 0x1f2426,
  white = 0xc4beb0,
  rust = 0x893f27,
  teal = 0x34646b,
  steel = 0x84817a,
  trim = 0x121519,
  paint = [rust, 0x515d60, 0x8d7752, teal, 0x9c9a8a, 0x682c23, 0x746150, iron],
  teams = [0xffb319, 0x37cfe1, 0xe04329, 0xebe7d3, 0x8164d6];
const mat = new T.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.68,
  metalness: 0.27,
});
mat.onBeforeCompile = (u) => {
  u.vertexShader =
    "varying vec3 localP;\n" +
    u.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
 localP=position;
 #ifdef USE_INSTANCING
 localP*=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
 #endif`,
    );
  u.fragmentShader =
    `varying vec3 localP;
 float h(vec2 p){vec3 a=fract(p.xyx*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}\n` +
    u.fragmentShader.replace(
      "#include <color_fragment>",
      `#include <color_fragment>
 vec2 a=localP.xz+vec2(.49,1.3)*localP.y;float d=n(a*2.)*.42+n(a*8.)*.27+n(a*33.)*.2+n(a*111.)*.11;diffuseColor.rgb*=.49+.93*d;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.145,.048,.018),smoothstep(.62,.82,d)*.67);`,
    );
};
const cube = new T.BoxGeometry(),
  rounded = new RoundedBoxGeometry(1, 1, 1, 1, 0.085),
  cyl = new T.CylinderGeometry(0.5, 0.5, 1, 16),
  ring = new T.TorusGeometry(0.45, 0.053, 6, 32).rotateX(PI / 2);
function kit(fn) {
  const list = [];
  function piece(x, y, z, w, h, d, c, g = cube, ax = 0, ay = 0, az = 0) {
    let a = g.index ? g.toNonIndexed() : g.clone();
    a.scale(w, h, d).rotateX(ax).rotateY(ay).rotateZ(az).translate(x, y, z);
    const color = new T.Color(c),
      rgb = [];
    for (let i = 0; i < a.attributes.position.count; i++)
      rgb.push(color.r, color.g, color.b);
    a.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
    list.push(a);
  }
  fn(piece);
  return mergeGeometries(list);
}
const blocks = new Map(),
  dummy = new T.Object3D();
function place(
  g,
  x,
  y,
  z,
  w = 1,
  h = 1,
  d = 1,
  c = white,
  rz = 0,
  ry = 0,
  rx = 0,
) {
  const key = g.uuid + ":" + Math.floor(z / 140);
  if (!blocks.has(key)) blocks.set(key, { g, list: [] });
  dummy.position.set(x, y, z);
  dummy.rotation.set(rx, ry, rz);
  dummy.scale.set(w, h, d);
  dummy.updateMatrix();
  blocks.get(key).list.push([dummy.matrix.clone(), new T.Color(c)]);
}
const plain = kit((f) => f(0, 0, 0, 1, 1, 1, 0xffffff)),
  pipe = kit((f) => f(0, 0, 0, 1, 1, 1, 0xffffff, cyl));
function bar(...a) {
  place(plain, ...a);
}
function tube(...a) {
  place(pipe, ...a);
}
function wreck(i, detail = true) {
  const color = paint[i],
    g = kit((f) => {
      f(0, -0.22, 0, 4.31, 0.49, 2, color);
      f(-0.24, 0.18, 0, 2.49, 0.37, 1.85, black, cube, 0, 0, 0.06);
      f(-0.2, 0.42, 0, 2.53, 0.14, 1.92, color, cube, 0, 0, 0.04);
      for (const s of [-1, 1]) {
        f(s * 1.78, 0.05, 0, 0.88, 0.14, 1.92, color, cube, 0, 0, s * 0.1);
        f(0, -0.1, s * 0.998, 0.16, 0.75, 0.056, color);
        if (detail) {
          f(s * 2.13, -0.32, 0, 0.12, 0.16, 2.11, steel);
          for (const a of [-1, 1]) {
            f(s * 1.43, -0.32, a * 0.94, 0.54, 0.22, 0.54, trim, cyl, PI / 2);
            f(s * 1.43, -0.32, a * 1.06, 0.31, 0.058, 0.31, steel, cyl, PI / 2);
            f(
              s * 1.22,
              0.19,
              a * 0.89,
              0.094,
              0.58,
              0.11,
              color,
              cube,
              0,
              0,
              s * 0.36,
            );
            f(s * 2.18, -0.16, a * 0.68, 0.08, 0.19, 0.39, black);
          }
        }
      }
    });
  const p = g.attributes.position;
  for (let j = 0; j < p.count; j++) {
    const x = p.getX(j),
      y = p.getY(j),
      z = p.getZ(j);
    p.setXYZ(
      j,
      x + 0.095 * sin(6 * y + i + z),
      y + 0.115 * sin(4 * x + i + z) * cos(z * 2) + 0.09 * sin(8 * z + i) * y,
      z + 0.12 * cos(i + 2 * x + 6 * y),
    );
  }
  g.computeVertexNormals();
  return g;
}
const wrecks = paint.map((_, i) => wreck(i)),
  distant = paint.map((_, i) => wreck(i, false)),
  beam = kit((f) => {
    for (const s of [-1, 1]) f(0, s * 0.251, 0, 5.5, 0.066, 0.52, rust);
    f(0, 0, 0, 5.5, 0.47, 0.089, iron);
  }),
  motor = kit((f) => {
    f(0, 0, 0, 1.3, 1.15, 1.39, iron);
    for (let j = -3; j <= 3; j++)
      f(j * 0.18, 0.16, 0, 0.105, 1.04, 1.53, steel);
    f(0, 0.12, 0, 1.04, 1.49, 1.04, rust, cyl, 0, 0, PI / 2);
  });
function racer(c) {
  return kit((f) => {
    f(0, -0.03, 0, 2, 0.7, 4.27, c, rounded);
    f(0, 0.48, 0.14, 1.82, 0.76, 2.65, black, rounded);
    f(0, 0.87, 0.22, 1.81, 0.115, 2.32, c, rounded);
    for (const s of [-1, 1]) {
      f(s * 0.87, 0.51, 0.21, 0.1, 0.74, 0.105, c);
      f(s * 0.67, 0.04, 2.14, 0.55, 0.13, 0.05, 0xff3322);
      f(s * 0.59, 0.02, -2.14, 0.69, 0.16, 0.05, 0xfef7d4);
      for (const a of [-1, 1]) {
        f(s * 0.98, -0.32, a * 1.4, 0.87, 0.42, 0.87, trim, cyl, 0, 0, PI / 2);
        f(s * 1.2, -0.32, a * 1.4, 0.5, 0.042, 0.5, steel, cyl, 0, 0, PI / 2);
      }
    }
  });
}
function model(g) {
  const m = new T.Mesh(g, mat);
  m.castShadow = m.receiveShadow = true;
  scene.add(m);
  return m;
}
function wire() {
  return model(pipe);
}
function connect(m, a, b, d = 0.085) {
  m.position.lerpVectors(a, b, 0.5);
  m.scale.set(d, a.distanceTo(b), d);
  m.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize());
}
const theme = document.body.dataset.level || "",
  candy = theme === "candy",
  mine = theme === "mine";
const ball = new T.SphereGeometry(0.5, 18, 12),
  rock = new T.DodecahedronGeometry(0.56, 1),
  sugar = [0xff4983, 0x69ecc1, 0xffcc42, 0xa780ff, 0x5bcdef],
  pick = (a) => a[Math.floor(r() * a.length)];
const gem = kit((f) => f(0, 0, 0, 1, 1, 1, 0xffffff, rock)),
  orb = kit((f) => f(0, 0, 0, 1, 1, 1, 0xffffff, ball));
const parts = {
  leg: kit((f) => {
    f(0, 0, 0, 0.51, 8, 0.51, rust, cyl);
    for (let i = -3; i <= 3; i++) {
      f(0, i, 0, 0.64, 0.14, 0.64, steel, cyl);
      f(0.23, i, 0, 0.09, 0.84, 0.25, orange);
    }
  }),
  room: kit((f) => {
    f(0, 0, 0, 8.8, 3.2, 7.8, iron);
    for (const a of [-1, 1]) {
      f(0, 1.55, 0, 9.6, 0.2, 8.5, rust);
      for (let k = -4; k <= 4; k++) {
        f(k, 0, 4 * a, 0.98, 3, 0.1, pick(paint));
        f(k, 0, 4.08 * a, 0.08, 3, 0.08, steel);
        f(4.48 * a, 0, k * 0.88, 0.12, 3, 0.85, pick(paint));
      }
      for (const x of [-2.6, 1.6]) {
        f(x, 0.22, a * 4.12, 2, 1.35, 0.15, black);
        for (let j = -1; j <= 1; j++)
          f(
            x + j * 0.61,
            0.22,
            a * 4.23,
            0.54,
            1,
            0.09,
            j === 1 ? 0xe8b457 : teal,
          );
        f(x, 1, a * 4.37, 2.4, 0.12, 0.8, steel, cube, a * 0.21);
      }
      for (let j = 0; j < 9; j++)
        f(4.68 * a, -1.5 + j * 0.37, 1, 0.47, 0.07, 0.1, orange);
      for (const z of [0.77, 1.23]) f(4.68 * a, 0, z, 0.07, 3.3, 0.07, iron);
    }
  }),
  junk: kit((f) => {
    for (let k = 0; k < 8; k++)
      f(
        0,
        (k - 4) * 0.11,
        0,
        2,
        0.11,
        0.72,
        pick(paint),
        cube,
        0.23,
        k * 0.75,
        0.16,
      );
  }),
  rock: kit((f) => f(0, 0, 0, 2, 2, 2, iron, rock)),
  dropgum: kit((f) => f(0, 0, 0, 2, 2, 2, 0xff4078, ball)),
};
const jet = kit((f) => {
  const shell = new T.CylinderGeometry(0.5, 0.5, 1, 36, 1, true);
  f(0, 0, 0, 5, 14, 5, white, shell, PI / 2);
  f(0, 0, 0, 4.78, 14, 4.78, iron, shell, PI / 2);
  for (let i = -7; i <= 7; i++) f(0, 0, i, 5, 0.19, 5, steel, ring, PI / 2);
  for (const a of [-1, 1]) {
    f(a * 2.47, -0.24, 0, 0.14, 0.51, 14, teal);
    for (let i = -6; i <= 6; i++)
      f(a * 2.43, 0.52, i, 0.22, 0.64, 0.45, black, rounded);
  }
  f(0, -0.84, 0, 4.6, 0.18, 14, steel);
  f(0, 4.3, -4, 0.36, 6, 2.9, teal, cube, -0.36);
  f(0, 5, -4, 0.42, 0.54, 3, orange, cube, -0.36);
  f(5, -0.7, 1, 8, 0.29, 3.4, steel, cube, 0, -0.38, 0.11);
  f(5, -1.6, 1, 2.2, 3, 2.2, iron, cyl, PI / 2);
  f(5, -1.6, 2.5, 2.2, 0.66, 2.2, white, ring, PI / 2);
  for (let j = 0; j < 10; j++)
    f(5, -1.6, 2.54, 0.09, 1.8, 0.13, steel, cube, 0, 0, j * 0.32);
});
if (mine) {
  const wood = 0x905537;
  parts.cart = kit((f) => {
    f(0, -0.48, 0, 3, 0.23, 1.88, black);
    for (const a of [-1, 1]) {
      f(0, 0.24, a * 0.84, 3, 1.32, 0.12, rust, cube, a * 0.13);
      f(a * 1.44, 0.24, 0, 0.12, 1.32, 1.73, iron);
      f(0, 0.91, a * 0.95, 3, 0.12, 0.14, steel);
      for (const b of [-1, 1]) {
        f(b * 0.98, -0.74, a * 0.76, 0.72, 0.24, 0.72, black, cyl, PI / 2);
        f(b * 0.98, -0.74, a * 0.9, 0.33, 0.1, 0.33, steel, cyl, PI / 2);
        f(b * 1, 0.21, a * 0.94, 0.12, 1.37, 0.1, orange);
      }
    }
    for (let i = 0; i < 15; i++)
      f(
        r() * 2.5 - 1.25,
        0.78,
        r() - 0.5,
        0.74,
        0.73,
        0.79,
        iron,
        rock,
        r(),
        r(),
      );
  });
  parts.pitprop = kit((f) => {
    f(0, 0, 0, 0.56, 9.3, 0.56, wood);
    for (let k = -4; k <= 4; k += 2) f(0, k, 0, 0.61, 0.22, 0.61, iron);
  });
  parts.lintel = kit((f) => {
    f(0, 0, 0, 13, 0.8, 0.7, wood);
    for (let k = -6; k <= 6; k += 2) f(k, 0, 0, 0.23, 0.86, 0.78, steel);
  });
  parts.slab = kit((f) => {
    f(0, 0.17, 0, 2.55, 1.1, 7.6, 0x413b38);
    for (let j = 0; j < 6; j++)
      f(
        0,
        -0.24,
        j * 1.26 - 3.15,
        2.7,
        1.25,
        1.8,
        pick([0x57504a, 0x665848, iron]),
        rock,
        r(),
        r(),
      );
    for (let a of [-1, 1]) f(a * 0.93, -0.78, 0, 0.37, 0.19, 7.6, wood);
  });
}
function tunnel(b) {
  const { x, y, z, w, h, d, kind } = b,
    cap = kind === "cap";
  bar(x, y, z, w, h, d, 0x393432);
  for (let j = 0; j < (cap ? 52 : 32); j++) {
    const a = j % 2 ? 1 : -1;
    place(
      gem,
      x + (cap ? r() - 0.5 : a * 0.4) * w,
      cap ? 14.7 : r() * 14,
      z + (r() - 0.5) * d,
      cap ? 12 : 3.3,
      cap ? 4 : 5 + r() * 4,
      5 + r() * 5,
      pick([0x443d37, 0x695448, 0x574b45, 0x746254]),
      r() * 0.4,
      r() * 0.4,
      r() * 0.28,
    );
  }
  if (!cap) return;
  for (const a of [-1, 1]) {
    bar(0, 0.04, z + 5 + a * 0.76, 68, 0.09, 0.13, steel);
    for (let j = -6; j <= 6; j++) {
      bar(j * 5, 12, z + a * 12, 5, 0.38, 0.38, 0x7b5239);
      tube(j * 5, 11.56, z + a * 12, 0.42, 0.6, 0.42, 0xffcb72);
    }
    for (let j = 0; j < 15; j++) {
      const u = j / 14;
      bar(
        a * u * 14,
        0.053,
        z + 5 + u * u * 12,
        2,
        0.09,
        0.14,
        steel,
        0,
        -a * Math.atan(u * 1.71),
      );
    }
  }
  for (let j = -22; j <= 22; j++)
    bar(j * 1.5, 0.02, z + 5, 0.27, 0.08, 2.6, 0x503929);
}
const bakery = candy ? patisserie({ kit, place, r, pick, sugar }) : null;
function factory(s) {
  bar(
    0,
    -0.22,
    -465,
    1400,
    0.4,
    2100,
    candy ? 0xffdfce : mine ? 0x524339 : 0x756554,
  );
  if (candy) {
    mat.onBeforeCompile = () => {};
    mat.metalness = 0.05;
    mat.roughness = 0.32;
    orb.finish = bakery.candy;
    pipe.finish = bakery.icing;
    plain.finish = bakery.icing;
    parts.dropgum.finish = bakery.candy;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    scene.fog.color.set(0xffd7ec);
    sun.color.set(0xfff5fa);
    sky.visible = false;
    scene.background = new T.Color(0x9ee6ff);
  }
  if (mine) {
    scene.fog = new T.FogExp2(0x302c2d, 0.019);
    sun.intensity = 1.3;
    scene.children.find((o) => o.isHemisphereLight).intensity = 0.64;
    for (const a of [-1, 1]) bar(a * 1.7, 0.05, -450, 0.16, 0.14, 1050, steel);
    for (let i = 0; i < 520; i++)
      bar(0, 0.02, 38 - i * 2, 4.8, 0.07, 0.38, 0x36251d);
  }
  if (!theme) {
    for (let j = 0; j < 110; j++) {
      const x = (j % 2 ? 1 : -1) * (45 + 38 * r()),
        z = 24 - j * 9;
      for (let i = 0; i < 46; i++)
        bar(
          x + r() * 9,
          0.25 + i * 0.095,
          z + r() * 8,
          2 + r() * 6,
          0.19 + r() * 0.5,
          0.6 + r(),
          pick(paint),
          r() - 0.5,
          r() * PI,
          r() - 0.5,
        );
    }
    for (let i = 0; i < 20; i++) {
      const { x, z } = s.drops[i * 5 + 2].base;
      bar(x, 30, z, 16, 3, 5, orange);
      bar(x, 32, z, 12, 1, 4, iron);
      for (const a of [-1, 1]) {
        bar(x, 28, z + a * 2, 15, 2, 0.25, steel, -0, 0, a * 0.44);
        for (const b of [-1, 1]) {
          bar(x + a * 6, 32, z + b * 4, 0.65, 0.7, 8, iron);
          tube(x + a * 6, 33, z + b * 7, 6, 0.3, 6, black);
          tube(x + a * 6, 33.3, z + b * 7, 2, 0.7, 2, orange);
        }
      }
      for (let k = -7; k < 8; k++)
        bar(x + k, 30, z + 2.55, 0.28, 3, 0.12, black, 0.32);
    }
  }
}
function scenery({ kind, x, y, z, w, h, d }) {
  const pink = pick(sugar),
    wood = 0x75452c,
    cream = 0xfff6da;
  if (kind === "jet")
    place(jet, x, y, z, 1, 1, 1, 0xffffff, 0.15, x > 0 ? 0 : PI, 0.06);
  else if (kind === "bank") {
    // Soft, overlapping marzipan hills rather than a vertical boundary wall.
    for (let j = 0; j < 12; j++) {
      const depth = j % 3,
        X = x + Math.sign(x) * (depth * 12 - 4),
        Z = z + Math.floor(j / 3) * 12 - 18;
      const size = 13 + r() * 8,
        height = 10 + depth * 12 + r() * 18;
      place(orb, X, -1, Z, size, height, 19, pick(sugar));
      place(
        orb,
        X,
        height * 0.325 - 1,
        Z,
        size * 0.78,
        height * 0.38,
        14.9,
        cream,
      );
      for (let k = 0; k < 10; k++) {
        const angle = r() * 6.28,
          t = r() * 0.75;
        place(
          bakery.bean,
          X + size * 0.39 * t * cos(angle),
          height * (0.325 + 0.19 * Math.sqrt(1 - t * t)) - 0.94,
          Z + 7.45 * t * sin(angle),
          0.33,
          0.35,
          1.18,
          pick(sugar),
          0,
          r() * PI,
        );
      }
    }
  } else if (kind === "gum") place(orb, x, y, z, 4, 4, 4, pink);
  else if (kind === "sweet") {
    const h = 6 + r() * 9;
    tube(x, h / 2, z, 1, h, 1, cream);
    for (let j = 0; j < h; j++) tube(x, j, z, 1.04, 0.34, 1.04, pink, 0.24);
    if (r() < 0.52) {
      for (let j = 0; j < 4; j++)
        place(orb, x, h + j * 1.5, z, 7 - j, 4, 7 - j, j % 2 ? cream : pink);
    } else {
      place(bakery.disc, x, h, z, 6, 1, 6, pink, 0, 0, PI / 2);
      for (const a of [-1, 1])
        place(bakery.swirl, x, h, z + a * 0.5, 5.81, 5.81, 5.81, cream);
    }
  } else if (kind === "house") {
    bakery.house(x, z, pink);
  } else bar(x, y, z, w, h, d, kind === "gate" ? orange : iron);
}
function crane(c) {
  const z = c.z;
  for (const s of [-1, 1]) {
    for (const y of [35, 41]) {
      bar(0, y, z + s * 3, 97, 0.67, 0.72, orange);
      bar(0, y + 0.4, z + s * 3, 97, 0.15, 1.23, iron);
    }
    for (let k = -11; k <= 11; k++) {
      bar(k * 4, 38, z + s * 3, 0.43, 7.12, 0.42, orange, k % 2 ? 0.59 : -0.59);
      bar(k * 4, 42, z + s * 3, 0.09, 1.41, 0.09, white);
    }
    bar(0, 42.7, z + s * 3, 95, 0.085, 0.09, white);
    for (let k = 0; k < 9; k++) {
      bar(
        s * 46,
        2 + k * 4,
        z + 3.11,
        0.48,
        4.8,
        0.37,
        orange,
        k % 2 ? 0.56 : -0.56,
      );
      bar(s * 46, 4 * k, z, 4, 0.22, 7, iron);
    }
    bar(s * 45, 30, z, 6, 5, 7, orange);
    bar(s * 45, 31, z, 6.12, 2.1, 7.13, black);
  }
  c.trolley = model(
    kit((f) => {
      f(0, 0, 0, 9, 2, 8, iron);
      f(0, -1.4, 0, 6, 2, 5, orange);
      for (const s of [-1, 1])
        f(s * 2, -2, 0, 1.33, 6, 1.33, steel, cyl, PI / 2);
    }),
  );
  c.obj = model(
    kit((f) => {
      f(0, 0, 0, 9, 1.69, 9, iron, cyl);
      f(0, 0.91, 0, 7, 0.55, 7, rust, cyl);
      f(0, 1.5, 0, 2.4, 0.81, 2.4, black, cyl);
      for (let k = 0; k < 24; k++) {
        const a = (k * PI) / 12;
        f(
          cos(a) * 4.42,
          0.17,
          sin(a) * 4.42,
          0.51,
          1.34,
          0.38,
          orange,
          cube,
          0,
          -a,
        );
      }
    }),
  );
  c.band = new T.Mesh(
    new T.TorusGeometry(4.42, 0.21, 8, 48),
    new T.MeshBasicMaterial(),
  );
  c.band.rotation.x = PI / 2;
  c.band.position.y = -0.79;
  c.obj.add(c.band);
  c.light = new T.PointLight(0x31eaff, 0, 32);
  c.light.position.y = -1.7;
  c.obj.add(c.light);
  c.cables = [wire(), wire(), wire(), wire()];
}
function machine(m) {
  if (m.kind === "press") {
    bar(m.x, 12, m.z, 18, 2, 9, iron);
    m.obj = model(
      kit((f) => {
        f(0, 0, 0, 14, 2, 8, orange);
        for (let k = -6; k <= 6; k++)
          f(k, 0, 4.02, 0.41, 2, 0.05, black, cube, 0, 0, -0.4);
      }),
    );
    m.rods = [wire(), wire()];
  } else
    m.obj = model(
      kit((f) => {
        f(0, 0, 0, 3.9, 9, 3.9, black, cyl, PI / 2);
        for (let k = -6; k <= 6; k++)
          for (let j = 0; j < 3; j++)
            f(
              0,
              0,
              k * 0.71,
              5.99,
              0.57,
              0.49,
              k % 2 ? steel : rust,
              cube,
              0,
              0,
              (PI * j) / 3,
            );
      }),
    );
}
yard(seed, theme).then((s) => {
  factory(s);
  const lamp = new T.PointLight(0xffbf76, 650, 48);
  const flash = new T.PointLight(0xff852e, 0, 42),
    cloud = new T.InstancedMesh(
      rock,
      new T.MeshBasicMaterial({
        color: 0xa38b73,
        transparent: true,
        opacity: 0.3,
        depthWrite: false,
      }),
      60,
    );
  if (mine) {
    scene.rotation.x = -grade;
    scene.add(lamp, flash, cloud);
    cloud.frustumCulled = false;
    sky.visible = false;
    scene.background = scene.fog.color;
  }

  for (const b of s.fixed) {
    const { x, y, z, w, h, d, kind } = b;
    if (kind === "bales") {
      for (let j = 0; j < 4; j++)
        for (let k = -1; k <= 1; k++)
          for (let a = -1; a <= 1; a++)
            place(
              distant[(j + k + a + 8) % 8],
              x + k * 4,
              j + 0.48,
              z + a * 2.12,
              0.94,
              0.94,
              1,
              white,
              0.03 * r(),
              0.18 * r(),
            );
    } else if (mine && kind !== "gate" && kind !== "wall") tunnel(b);
    else scenery(b);
  }
  for (const c of s.cranes) crane(c);
  for (const m of s.machines) machine(m);
  for (const a of [-1, 1]) {
    bar(8 * a, 6, -finish, 0.65, 12, 1, orange);
    bar(8 * a, 6, -finish + 1, 0.42, 12, 0.49, 0x38ffbd);
  }
  bar(0, 12, -finish, 18, 1, 1, orange);
  for (const { g, list } of blocks.values()) {
    const m = new T.InstancedMesh(g, g.finish || mat, list.length);
    list.forEach(([a, c], i) => {
      m.setMatrixAt(i, a);
      m.setColorAt(i, c);
    });
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
  }
  blocks.clear();
  const pools = new Map();
  for (const o of s.metal) {
    const g =
      parts[o.kind] ||
      (o.kind === "car"
        ? racer(teams[o.i])
        : o.kind === "motor"
          ? motor
          : o.kind === "beam"
            ? beam
            : wrecks[o.idx % 8]);
    if (!pools.has(g)) pools.set(g, { items: [] });
    pools.get(g).items.push(o);
  }
  for (const [g, b] of pools) {
    b.mesh = new T.InstancedMesh(g, g.finish || mat, b.items.length);
    b.mesh.castShadow = b.mesh.receiveShadow = true;
    b.mesh.frustumCulled = false;
    scene.add(b.mesh);
  }
  const filings = new T.BufferGeometry(),
    dust = new Float32Array(3 * 1000);
  filings.setAttribute("position", new T.BufferAttribute(dust, 3));
  const sparks = new T.Points(
    filings,
    new T.PointsMaterial({
      color: 0xffe4ac,
      size: 0.11,
      transparent: true,
      opacity: 0.83,
      depthWrite: false,
    }),
  );
  sparks.frustumCulled = false;
  scene.add(sparks);
  const keys = new Set(),
    fly = observer(cam, renderer.domElement, keys, () => follow < 0);
  let follow = -1,
    manual = false,
    run = true,
    slow = false,
    which = 0,
    last = performance.now(),
    carry = 0;
  function view(i) {
    if (theme) {
      which = (i + 20) % 20;
      follow = -1;
      manual = false;
      cam.position.set(6, 6, 8 - which * 46);
      cam.lookAt(0, mine ? -4 : 4, -28 - which * 46);
      return;
    }
    which = (i + 10) % 10;
    manual = false;
    follow = -1;
    const z = s.cranes[which].z;
    cam.position.set(24, 13, z + 31);
    cam.lookAt(1, 11, z);
  }
  function start() {
    which = 0;
    manual = false;
    follow = -1;
    cam.position.set(candy ? -4 : -13, candy ? 4 : 7, candy ? 21 : 28);
    cam.lookAt(4, mine ? -7 : 6, -26);
  }
  start();
  if (new URLSearchParams(location.search).has("drive")) {
    manual = true;
    follow = 0;
  }
  let storefront = 0;
  onkeydown = (e) => {
    if (candy && e.key === "6" && !e.repeat) {
      const shops = s.fixed.filter((b) => b.kind === "house"),
        b = shops[storefront++ % shops.length];
      manual = false;
      follow = -1;
      cam.position.set(b.x - Math.sign(b.x) * 19, 5, b.z + 10);
      cam.lookAt(b.x, 5.9, b.z);
    }
    keys.add(e.code);
    if (e.repeat) return;
    if (e.code === "Space") run = !run;
    if (e.code === "KeyF") s.reverse(which);
    if (e.code === "KeyT") slow = !slow;
    if (e.code === "KeyV") {
      if (!manual && (s.cars[0].out || s.cars[0].finish)) {
        location.search = "?seed=" + seed + "&drive";
        return;
      }
      manual = !manual;
      follow = manual ? 0 : -1;
    }
    if (e.key === "[") view(which - 1);
    if (e.key === "]") view(which + 1);
    if (e.key === "0") start();
    if (/^[1-5]$/.test(e.key)) {
      manual = false;
      follow = +e.key - 1;
    }
    if (!manual && "wasdqe".includes(e.key)) follow = -1;
    if (e.key === "r" || e.key === "Enter")
      location.search =
        "?seed=" +
        (e.key === "r" ? crypto.getRandomValues(new Uint32Array(1))[0] : seed);
  };
  onkeyup = (e) => keys.delete(e.code);
  onblur = () => keys.clear();
  function render(now) {
    const delta = min(0.12, (now - last) * 0.001);
    last = now;
    if (run) carry += delta * (slow ? 0.25 : 1);
    while (carry >= dt) {
      s.step(
        manual
          ? {
              gas: keys.has("KeyW") - keys.has("KeyS"),
              turn: keys.has("KeyD") - keys.has("KeyA"),
            }
          : null,
      );
      carry -= dt;
    }
    for (const { mesh, items } of pools.values()) {
      items.forEach((o, i) => {
        dummy.position.copy(o.B.translation());
        dummy.quaternion.copy(o.B.rotation());
        dummy.scale.setScalar(o.B.isEnabled() ? 1 : 0);
        if (o.half) dummy.scale.y *= 0.5;
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
    let count = 0;
    for (const c of s.cranes)
      if (c.power > 0.3) {
        for (let j = 0; j < 100; j++) {
          const f = (s.time * 0.52 + j * 0.618) % 1,
            angle = j * 3.87 + f * 0.81,
            dist = 3 + 8 * (1 - f) ** 2;
          dust[count++] = c.p.x + cos(angle) * dist;
          dust[count++] = f * (c.p.y - 1);
          dust[count++] = c.p.z + sin(angle) * dist;
        }
      }
    filings.setDrawRange(0, count / 3);
    filings.attributes.position.needsUpdate = true;
    for (const c of s.cranes) {
      c.obj.position.copy(c.B.translation());
      c.trolley.position.set(c.p.x, 36, c.z);
      c.band.material.color.set(
        c.power < 0 ? 0xff5826 : c.power > 0.2 ? 0x43faff : 0x393a35,
      );
      c.light.color.copy(c.band.material.color);
      c.light.intensity = abs(c.power) * 740;
      c.cables.forEach((m, i) => {
        const x = i % 2 ? 2 : -2,
          z = i < 2 ? -2 : 2;
        connect(
          m,
          V(c.p.x + x, 34, c.z + z),
          c.obj.position.clone().add(V(x, 0.98, z)),
        );
      });
    }
    for (const m of s.machines) {
      m.obj.position.copy(m.B.translation());
      m.obj.quaternion.copy(m.B.rotation());
      m.rods?.forEach((a, i) =>
        connect(
          a,
          V(m.x + (i ? 4 : -4), 12, m.z),
          V(m.x + (i ? 4 : -4), m.obj.position.y, m.z),
          1.34,
        ),
      );
    }
    if (follow >= 0) {
      const p = s.cars[follow].B.translation();
      cam.position.set(p.x + 3, p.y + 5, p.z + 11);
      cam.lookAt(p.x, p.y, p.z - 7);
    } else cam.position.add(fly(delta).multiplyScalar(2.2));
    if (mine) {
      flash.intensity = 0;
      cloud.count = 0;
      const bay = s.pit.bays
        .filter(
          (b) =>
            b.start && b.pieces.length && (!b.blast || s.time - b.blast < 3),
        )
        .sort(
          (a, b) => abs(a.z - cam.position.z) - abs(b.z - cam.position.z),
        )[0];
      if (bay) {
        const age = s.time - bay.blast;
        flash.position.set(bay.x, 6, bay.z);
        flash.intensity = bay.blast
          ? 9000 * Math.exp(-age * 5)
          : 230 * (1 + sin(s.time * 26));
        if (bay.blast) {
          cloud.count = 60;
          cloud.material.opacity = 0.29 * (1 - age / 3);
          for (let k = 0; k < 60; k++) {
            dummy.position.set(
              bay.x + sin(k * 41) * (3 + age * 4),
              8 - age * 2 + 3 * cos(k),
              bay.z + cos(k * 21) * age * 4,
            );
            dummy.scale.setScalar(1 + age * 3);
            dummy.updateMatrix();
            cloud.setMatrixAt(k, dummy.matrix);
          }
          cloud.instanceMatrix.needsUpdate = true;
        }
      }
      lamp.position.copy(cam.position);
      lamp.position.z -= 8;
    }
    sky.position.copy(cam.position);
    sky.material.uniforms.time.value = s.time;
    sun.target.position.copy(cam.position);
    sun.position.copy(cam.position).add(V(-90, 120, 40));
    document.querySelector("span").textContent =
      (manual
        ? "DRIVING 01"
        : follow < 0
          ? "FREE CAMERA"
          : "FOLLOW 0" + (follow + 1)) +
      "　 /　 " +
      seed +
      (mine
        ? ` · ${Math.max(0, Math.round(-cam.position.z * Math.sin(grade)))} M BELOW PORTAL`
        : theme
          ? ""
          : `　 ·　 CRANE ${which + 1}　 /　 ${s.cranes[which].power < 0 ? "RELEASE" : s.cranes[which].power > 0.2 ? "PULL" : "OFF"}`);
    document.querySelector("aside").innerHTML =
      (run ? (slow ? "¼ SPEED" : "LIVE") : "PAUSED") +
      "　" +
      s.time.toFixed(1) +
      " S<br>" +
      s.cars
        .map(
          (c) =>
            `0${c.i + 1}　${c.out ? "OUT" : c.finish ? c.finish.toFixed(1) + " S" : Math.round(c.B.translation().z + finish) + " M　" + Math.ceil(c.health) + "%"}`,
        )
        .join("<br>");
    if (mine) {
      cam.position.applyAxisAngle(V(1, 0, 0), -grade);
      if (follow >= 0) cam.rotateX(-grade);
    }
    renderer.render(scene, cam);
    if (mine) {
      if (follow >= 0) cam.rotateX(grade);
      cam.position.applyAxisAngle(V(1, 0, 0), grade);
    }
  }
  renderer.setAnimationLoop(render);
});
