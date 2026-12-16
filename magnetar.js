import { boneyard } from "./boneyard.js";
import { colliery } from "./colliery.js";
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
// Switch all parts of a block together, including overhanging roofs and wiring.
let cell = null;
const parcel = new T.Matrix4();
function lot(x, z, detail, yaw = 0) {
  parcel
    .makeRotationY(yaw)
    .setPosition(
      x - x * cos(yaw) - z * sin(yaw),
      0,
      z + x * sin(yaw) - z * cos(yaw),
    );
  cell =
    x === undefined
      ? null
      : { x: Math.round(x / 68) * 68, z: Math.round(z / 68) * 68, detail };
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
  const key =
    g.uuid +
    ":" +
    (cell ? `${cell.x}/${cell.z}/${cell.detail}` : Math.floor(z / 140));
  if (!blocks.has(key)) blocks.set(key, { g, cell, list: [] });
  dummy.position.set(x, y, z);
  dummy.rotation.set(rx, ry, rz);
  dummy.scale.set(w, h, d);
  dummy.updateMatrix();
  if (cell) dummy.matrix.premultiply(parcel);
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
const quarry = mine
  ? colliery({ kit, place, bar, tube, parts, r, pick, cyl, cube, rounded })
  : null;
const bakery = candy ? patisserie({ kit, place, r, pick, sugar }) : null;
function factory(s) {
  bar(
    0,
    -0.22,
    -465,
    1400,
    0.4,
    2100,
    candy ? 0xffdfce : mine ? 0x524339 : 0xd7ac7b,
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
    quarry.track(s.pit);
  }
  if (!theme) {
    scene.fog.color.set(0xe0bd91);
    scene.fog.density = 0.0046;
    boneyard(s.city, {
      lot,
      kit,
      place,
      bar,
      tube,
      orb,
      gem,
      paint,
      pick,
      r,
      jet,
      distant,
      pipe,
      cyl,
      cube,
      ring,
    });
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
  c.baseX = c.centre + c.side * 46;
  const X = c.baseX;
  for (let j = 0; j < 7; j++) {
    tube(
      X,
      1 + j * 3.5,
      z,
      10 - j * 0.47,
      3.48,
      10 - j * 0.47,
      j % 2 ? iron : rust,
    );
    tube(X, 2.6 + j * 3.5, z, 10.6 - j * 0.47, 0.37, 10.6 - j * 0.47, black);
  }
  c.boom = model(
    kit((f) => {
      f(-7, 0, 0, 23, 2.4, 9, iron);
      f(-13, 2, 0, 8, 5, 8, rust);
      for (let k = 0; k < 6; k++) f(-15 + k, 2, 4.1, 0.41, 4, 0.21, steel);
      f(2, 3, 4, 6, 5, 4, orange);
      f(2, 3.6, 4, 6.15, 2.55, 4.12, black);
      for (const a of [-1, 1]) {
        for (const y of [8, 12]) f(41, y, a * 2, 85, 0.38, 0.38, orange);
        for (let k = 0; k < 21; k++) {
          f(
            1 + k * 4,
            10,
            a * 2,
            0.27,
            5.64,
            0.27,
            orange,
            cube,
            0,
            0,
            k % 2 ? 0.785 : -0.785,
          );
          f(1 + k * 4, 8, 0, 0.22, 0.22, 4.2, iron);
        }
        f(0, 10, a * 2, 0.73, 21, 0.73, orange);
        f(-6, 11, a * 2, 0.45, 21, 0.45, orange, cube, 0, 0, -0.57);
        for (const L of [34, 80])
          f(
            L / 2,
            16,
            a * 2,
            0.105,
            Math.hypot(L, 8),
            0.105,
            iron,
            cube,
            0,
            0,
            Math.atan2(L, 8),
          );
      }
    }),
  );
  c.boom.position.set(X, 24, z);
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
      new T.PlaneGeometry(),
      new T.MeshBasicMaterial({
        color: 0xa38b73,
        transparent: true,
        opacity: 0.3,
        depthWrite: false,
      }),
      60,
    );
  if (mine) {
    const dust = document.createElement("canvas");
    dust.width = dust.height = 128;
    const ctx = dust.getContext("2d"),
      gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    gradient.addColorStop(0, "#fff");
    gradient.addColorStop(0.55, "#ffffff60");
    gradient.addColorStop(1, "#ffffff00");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
    cloud.material.map = new T.CanvasTexture(dust);
    scene.rotation.x = -grade;
    scene.add(lamp, flash, cloud);
    cloud.frustumCulled = false;
    sky.visible = false;
    scene.background = scene.fog.color;
  }

  for (const b of s.fixed) {
    const { x, y, z, w, h, d, kind } = b;
    if (!theme && ["salvage", "cap", "pier", "wall"].includes(kind)) continue;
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
    } else if (mine && kind !== "gate" && kind !== "wall") quarry.tunnel(b);
    else scenery(b);
  }
  for (const c of s.cranes) crane(c);
  for (const m of s.machines) machine(m);
  for (const a of [-1, 1]) {
    bar(8 * a, 6, -finish, 0.65, 12, 1, orange);
    bar(8 * a, 6, -finish + 1, 0.42, 12, 0.49, 0x38ffbd);
  }
  bar(0, 12, -finish, 18, 1, 1, orange);
  const lots = [];
  for (const { g, list, cell } of blocks.values()) {
    const m = new T.InstancedMesh(g, g.finish || mat, list.length);
    list.forEach(([a, c], i) => {
      m.setMatrixAt(i, a);
      m.setColorAt(i, c);
    });
    m.castShadow = m.receiveShadow = true;
    if (cell) lots.push({ m, cell });
    scene.add(m);
  }
  blocks.clear();
  const pools = new Map();
  for (const o of s.metal) {
    const g =
      parts[
        o.kind +
          (o.kind === "cart" ? o.idx % 3 : o.kind === "slab" ? o.idx % 6 : "")
      ] ||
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
    follow = -2;
    const z = s.cranes[which].z;
    cam.position.set(s.cranes[which].centre + 3, 11, z + 32);
    cam.lookAt(s.cranes[which].centre, 13, z);
  }
  function start() {
    which = 0;
    manual = false;
    follow = -1;
    cam.position.set(candy ? -4 : -13, candy ? 4 : 7, candy ? 21 : 28);
    cam.lookAt(4, mine ? -7 : 6, -26);
  }
  let alley = 0,
    currentHut;
  function shantyView(rooftop = false) {
    const huts = s.city.sites
      .filter(
        (b) =>
          b.kind === "hut" &&
          b.w > 14 &&
          abs(b.x) < 235 &&
          b.z < -50 &&
          b.z > -820,
      )
      .map((b) => {
        const u = b.w * 0.42,
          v = b.d / 2 + 11;
        return {
          b,
          x: b.x + u * cos(b.yaw) + v * sin(b.yaw),
          z: b.z - u * sin(b.yaw) + v * cos(b.yaw),
        };
      })
      .filter(
        ({ b, x, z }) =>
          !s.city.sites.some(
            (o) =>
              o !== b &&
              abs(o.x - x) < (o.hx ?? o.w / 2) + 2 &&
              abs(o.z - z) < (o.hz ?? o.d / 2) + 2,
          ),
      )
      .sort((a, b) => b.b.floors - a.b.floors);
    if (!huts.length) return start();
    if (!rooftop || !currentHut) currentHut = huts[alley++ % huts.length];
    const { b, x, z } = currentHut;
    manual = false;
    follow = -1;
    if (rooftop) {
      const u = -b.w * 0.18,
        v = b.d * 0.65;
      cam.position.set(
        b.x + u * cos(b.yaw) + v * sin(b.yaw),
        b.floors * 3.35 + 8,
        b.z - u * sin(b.yaw) + v * cos(b.yaw),
      );
      cam.lookAt(b.x, b.floors * 3.35 + 1, b.z);
      return;
    }
    cam.position.set(x, 2.8, z);
    cam.lookAt(
      b.x + (sin(b.yaw) * b.d) / 2,
      Math.min(8, b.floors * 1.95),
      b.z + (cos(b.yaw) * b.d) / 2,
    );
  }
  if (theme) start();
  else shantyView();
  if (new URLSearchParams(location.search).has("drive")) {
    manual = true;
    follow = 0;
  }
  let storefront = 0,
    haulView = 0;
  onkeydown = (e) => {
    if (!theme && e.code === "KeyU" && !e.repeat && currentHut) {
      const { b, x, z } = currentHut;
      const mast = b.mast;
      if (mast) {
        manual = false;
        follow = -1;
        cam.position.set(x, mast.y + 1.7, z);
        cam.lookAt(mast.x, mast.y - 1.6, mast.z);
      }
      return;
    }
    if (!theme && e.code === "KeyJ" && !e.repeat) shantyView(true);
    if (!theme && e.code === "KeyH" && !e.repeat) shantyView();
    if (!theme && e.code === "KeyP" && !e.repeat) {
      const ramps = s.city.sites.filter((b) => b.ramp);
      if (ramps.length) {
        manual = false;
        follow = -1;
        const b = ramps[storefront++ % ramps.length];
        cam.position.set(b.x - 24, 2, b.z + 1);
        cam.lookAt(b.x, 4, b.z);
      }
    }
    if (!theme && "6789".includes(e.key) && !e.repeat) {
      manual = false;
      follow = -1;
      const list = s.city.sites.filter(
        (b) => b.kind === { 6: "arcade", 7: "ship", 8: "air", 9: "hut" }[e.key],
      );
      if (e.key === "9" && currentHut) {
        const { b } = currentHut;
        cam.position.set(
          b.x + Math.sign(b.x) * 28,
          b.floors * 3.35 + 17,
          b.z + 36,
        );
        cam.lookAt(b.x, b.floors * 1.85, b.z);
        return;
      }
      if (e.key === "7")
        list.sort(
          (a, b) =>
            Math.abs(Math.abs(a.x) - 172) - Math.abs(Math.abs(b.x) - 172),
        );
      const b =
        list[
          (storefront++ +
            Math.floor(list.length * (e.key === "7" ? 0 : 0.42))) %
            list.length
        ];
      if (e.key === "7") {
        cam.position.set(b.x - Math.sign(b.x) * 47, 32, b.z + 61);
        cam.lookAt(b.x, 5, b.z);
        return;
      }
      cam.position.set(
        b.x +
          (e.key === "9" ? 47 : e.key === "7" ? -22 : e.key === "8" ? 18 : 4),
        e.key === "9" ? 68 : e.key === "7" ? 29 : e.key === "8" ? 9 : 4,
        b.z +
          (e.key === "7" ? 34 : e.key === "9" ? 72 : e.key === "8" ? 30 : 23),
      );
      cam.lookAt(b.x, e.key === "7" ? 7 : 3, b.z);
    }
    if (mine && e.key === "9" && !e.repeat) {
      manual = false;
      follow = -1;
      const side = haulView++ % 2 ? -1 : 1;
      const o =
          s.pit.haul.find((o) => o.B.linvel().z * side < -5) ||
          s.pit.haul[side === 1 ? 0 : 9],
        p = o.B.translation();
      cam.position.set(p.x - side * 4, 3, p.z + side * 9);
      cam.lookAt(p.x, 1.2 - side * 2, p.z);
    }
    if (mine && e.key === "8") {
      follow = -1;
      manual = false;
      cam.position.set(-44, 1.9, s.pit.bays[0].railZ + 1);
      cam.lookAt(-58, 1.2, s.pit.bays[0].railZ);
    }
    if (mine && e.key === "6" && !e.repeat) {
      follow = -1;
      manual = false;
      const bay = s.pit.bays.find((b) => !b.start) || s.pit.bays[0];
      cam.position.set(-bay.dir * 20, 2.1, bay.railZ + 6);
      cam.lookAt(-bay.dir * 35, 1.45, bay.railZ);
    }
    if (mine && e.key === "7" && !e.repeat) {
      follow = -1;
      manual = false;
      const bay =
        s.pit.bays.find(
          (b) => b.pieces.length && (!b.blast || s.time - b.blast < 2),
        ) || s.pit.bays[0];
      cam.position.set(bay.x - bay.dir * 7, 3, bay.z + 15);
      cam.lookAt(bay.x, 5.1, bay.z);
    }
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
      c.boom.rotation.y = Math.atan2(c.z - c.p.z, c.p.x - c.baseX);
      c.trolley.rotation.y = c.boom.rotation.y;
      c.trolley.position.set(c.p.x, 32, c.p.z);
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
          V(x, -2, z)
            .applyQuaternion(c.trolley.quaternion)
            .add(c.trolley.position),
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
    if (follow === -2) {
      const c = s.cranes[which];
      cam.position.set(c.p.x * 0.68 + c.centre * 0.32, c.p.y + 6, c.z + 24);
      cam.lookAt(c.p.x, c.p.y - 1.8, c.p.z);
    } else if (follow >= 0) {
      const p = s.cars[follow].B.translation();
      if (!theme && manual) {
        const dir = V(0, 0, -1).applyQuaternion(s.cars[follow].B.rotation());
        dir.y = 0;
        dir.normalize();
        cam.position
          .copy(p)
          .addScaledVector(dir, -7)
          .add(V(0, 2.39, 0));
        cam.lookAt(V().copy(p).addScaledVector(dir, 5));
      } else {
        cam.position.set(
          p.x + 3,
          p.y + (theme ? 5 : 2.6),
          p.z + (theme ? 11 : 7),
        );
        cam.lookAt(p.x, p.y, p.z - 7);
      }
    } else cam.position.add(fly(delta).multiplyScalar(2.2));
    if (mine) {
      flash.intensity = 0;
      cloud.count = 0;
      const bay = s.pit.bays
        .filter(
          (b) =>
            b.start &&
            b.pieces.length &&
            (!b.blast || s.time - (b.impact || b.blast) < 5),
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
          cloud.material.opacity =
            0.34 * (1 - (s.time - (bay.impact || bay.blast)) / 5);
          for (let k = 0; k < 60; k++) {
            const piece = bay.pieces[k % bay.pieces.length],
              hit = piece.impact,
              dt = hit ? s.time - hit : age,
              p = hit ? piece.contact : piece.base;
            dummy.position.set(
              p.x + sin(k * 41) * dt * 2,
              hit ? 0.4 + dt * (1 + 0.6 * cos(k)) : p.y - 1.8 * dt + cos(k),
              p.z + cos(k * 21) * dt * 2,
            );
            dummy.quaternion.copy(cam.quaternion);
            dummy.scale.setScalar(
              hit
                ? Math.max(0, 1 - dt / 4) * (2 + dt * 5)
                : Math.max(0, 1 - age / 4) * (1 + age * 2),
            );
            dummy.updateMatrix();
            cloud.setMatrixAt(k, dummy.matrix);
          }
          cloud.instanceMatrix.needsUpdate = true;
        }
      }
      lamp.position.copy(cam.position);
      lamp.intensity = Math.abs(cam.position.x) > 37 ? 85 : 410;
      lamp.position.addScaledVector(cam.getWorldDirection(V()), 5);
    }
    sky.position.copy(cam.position);
    sky.material.uniforms.time.value = s.time;
    sun.target.position.copy(cam.position);
    sun.position.copy(cam.position).add(V(-90, 120, 40));
    document.querySelector("span").textContent =
      (manual
        ? "DRIVING 01"
        : follow === -2
          ? "SALVAGE CAM"
          : follow < 0
            ? "FREE CAMERA"
            : "FOLLOW 0" + (follow + 1)) +
      "　 /　 " +
      seed +
      (mine
        ? ` · ${Math.max(0, Math.round(-cam.position.z * Math.sin(grade)))} M BELOW PORTAL`
        : theme
          ? ""
          : `　 ·　 CRANE ${which + 1}　 /　 ${s.cranes[which].power < 0 ? "RELEASE" : s.cranes[which].load ? "CARRYING WRECK" : s.cranes[which].power > 0.2 ? "PULL" : "OFF"}`);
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
    for (const { m, cell } of lots) {
      const dx = cam.position.x - cell.x,
        dz = cam.position.z - cell.z;
      m.visible = dx * dx + dz * dz < 135 * 135 === cell.detail;
    }
    renderer.render(scene, cam);
    if (mine) {
      if (follow >= 0) cam.rotateX(grade);
      cam.position.applyAxisAngle(V(1, 0, 0), grade);
    }
  }
  renderer.setAnimationLoop(render);
});
