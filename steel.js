import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { Sky } from "three/addons/objects/Sky.js";
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { steel, districts } from "./steel-world.js";
import { observer } from "./observer.js";
import { createRng } from "./rock2/SpatialNoise3D.js";
const seed =
    +new URLSearchParams(location.search).get("seed") ||
    crypto.getRandomValues(new Uint32Array(1))[0],
  r = createRng(seed ^ 318).float,
  scene = new T.Scene(),
  cam = new T.PerspectiveCamera(62, 1, 0.12, 2400),
  renderer = new T.WebGLRenderer({ antialias: true }),
  V = (...a) => new T.Vector3(...a),
  { abs, cos, sin, PI } = Math;
document.body.append(renderer.domElement);
renderer.setPixelRatio(Math.min(1.5, devicePixelRatio));
onresize = () => {
  cam.aspect = innerWidth / innerHeight;
  cam.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
};
onresize();
scene.background = new T.Color(0xcddbe3);
scene.fog = new T.FogExp2(scene.background, 0.00265);
const sun = new T.DirectionalLight(0xffebc8, 2.36);
scene.add(new T.HemisphereLight(0xebf5ff, 0x998778, 1.65), sun, sun.target);
sun.position.set(-80, 115, 46);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, {
  left: -85,
  right: 85,
  bottom: -85,
  top: 85,
  far: 325,
});
sun.shadow.normalBias = 0.043;
const gray = 0x526273,
  iron = 0x293742,
  gold = 0xf5a820,
  rust = 0xb54824,
  floor = 0xaea99d,
  glass = 0x47778c,
  black = 0x151c23,
  white = 0xe3e6df,
  teams = [0xdf3830, 0x28b4ba, 0xffb013, 0xf3eee0, 0x6171d5];
const brace = [new T.BoxGeometry(), new T.BoxGeometry()],
  drum = new T.CylinderGeometry(0.28, 0.5, 1, 24),
  mound = new T.ConeGeometry(0.5, 1, 22, 7).translate(0, 0.5, 0);
for (const [i, g] of brace.entries()) {
  const p = g.attributes.position;
  for (let j = 0; j < p.count; j++)
    p.setY(j, p.getY(j) + p.getZ(j) * (i ? 1 : -1) * 13);
  g.computeVertexNormals();
}
{
  const p = mound.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let X = p.getX(i),
      Y = p.getY(i),
      Z = p.getZ(i);
    p.setXYZ(
      i,
      X + 0.1 * Y,
      Y * (1 + 0.09 * sin(X * 47 + Z * 39)),
      Z + 0.05 * sin(Y * 8),
    );
  }
  mound.computeVertexNormals();
}
const cube = new T.BoxGeometry(),
  trim = new RoundedBoxGeometry(1, 1, 1, 1, 0.04),
  tube = new T.CylinderGeometry(0.5, 0.5, 1, 12),
  barZ = tube.clone().rotateX(PI / 2),
  hopper = new T.CylinderGeometry(0.5, 0.14, 1, 32),
  hoop = new T.TorusGeometry(0.47, 0.03, 6, 32).rotateX(PI / 2).scale(1, 16, 1),
  bail = new T.TorusGeometry(0.5, 0.021, 6, 30, PI).scale(1, 1, 20),
  obj = new T.Object3D(),
  batches = new Map(),
  mat = new T.MeshStandardMaterial({ roughness: 0.69 }),
  clear = new T.MeshStandardMaterial({
    color: glass,
    transparent: true,
    opacity: 0.54,
  });
const cast = new T.BoxGeometry(),
  cement = new T.MeshStandardMaterial({ roughness: 0.93 });
cement.onBeforeCompile = (s) => {
  s.vertexShader =
    "varying vec3 formP;\n" +
    s.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
 formP=(instanceMatrix*vec4(position,1.)).xyz;`,
    );
  s.fragmentShader =
    `varying vec3 formP;
 float grit(vec2 q){vec3 a=fract(q.xyx*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
 float stain(vec2 p){vec2 i=floor(p),a=fract(p);a=a*a*(3.-2.*a);return mix(mix(grit(i),grit(i+vec2(1,0)),a.x),mix(grit(i+vec2(0,1)),grit(i+1.),a.x),a.y);}
 ` +
    s.fragmentShader.replace(
      "#include <color_fragment>",
      `#include <color_fragment>
 vec2 p=abs(normalize(cross(dFdx(formP),dFdy(formP))).y)>.8?formP.xz:vec2(formP.x+formP.z,formP.y+.13*formP.z);
 vec2 panel=p/vec2(2.44,1.22);vec2 f=fract(panel);vec2 border=min(f,1.-f)/max(fwidth(panel),vec2(.001));
 float variation=.57+.26*stain(p*.68)+.17*stain(p*5.)+.15*stain(p*39.)+.12*grit(floor(panel))+.09*stain(p*vec2(16.,.63));
 float seam=1.-smoothstep(.15,1.,min(border.x,border.y));
 float ties=1.-smoothstep(.012,.025+length(fwidth(p)),length((fract(panel*2.)-.5)*vec2(1.22,.61)));
 diffuseColor.rgb*=variation*(1.-.15*seam-.36*ties);`,
    );
};
function block(x, y, z, w, h, d, c, rot = 0, g = cube) {
  obj.position.set(x, y, z);
  obj.rotation.set(0, 0, rot);
  obj.scale.set(w, h, d);
  obj.updateMatrix();
  const key = [Math.floor(x / 140), Math.floor(z / 140), g.id].join();
  if (!batches.has(key)) batches.set(key, { g, list: [] });
  batches.get(key).list.push([obj.matrix.clone(), new T.Color(c)]);
}
function group(x = 0, y = 0, z = 0) {
  const o = new T.Group();
  scene.add(o);
  o.position.set(x, y, z);
  return o;
}
const mats = new Map();
function part(o, x, y, z, w, h, d, c, g = trim) {
  if (!mats.has(c))
    mats.set(
      c,
      new T.MeshStandardMaterial({
        color: c,
        roughness: 0.47,
        metalness: 0.24,
      }),
    );
  const m = new T.Mesh(g, mats.get(c));
  o.add(m);
  m.position.set(x, y, z);
  m.scale.set(w, h, d);
  m.castShadow = m.receiveShadow = true;
  return m;
}
function line(m, a, b) {
  m.position.lerpVectors(a, b, 0.5);
  m.scale.y = a.distanceTo(b);
  m.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize());
}
function tower(x, y, z, w, d, n, zone, i, j, high, hole) {
  let steelwork = !j && (zone === 0 || zone === 3),
    c = steelwork ? iron : 0x888981,
    top = y + 6,
    deep = y - n * 6;
  // Slab pour joints, tied reinforcement stock and perimeter edge protection.
  if (!hole)
    for (let k = -5; k <= 5; k++) {
      block(x + (k * w) / 11, y + 0.005, z, 0.035, 0.01, d, gray);
      block(x, y + 0.005, z + (k * d) / 11, w, 0.01, 0.042, gray);
    }
  if (!hole?.shaft)
    for (let k = -2; k <= 2; k++) {
      let X = x + k * w * 0.19;
      for (const s of [-1, 1]) {
        const Z = z + s * d * 0.32;
        if (j || k % 2) {
          for (let a = -2; a <= 2; a++)
            for (let b = 0; b < 3; b++)
              block(
                X + 0.23 * a,
                y + 0.12 + 0.21 * b,
                Z,
                0.19,
                0.19,
                9,
                zone === 1 ? rust : gray,
              );
          for (let a of [-3, 3])
            block(X, y + 0.35, Z + a, 1.23, 0.7, 0.1, gold);
        }
      }
    }
  if (deep > 0) block(x, deep / 2, z, w * 0.94, deep, d * 0.94, gray);
  for (let k = 0; k < n; k++) {
    let h = y - k * 6;
    if (h < -12) break;
    if (!(hole?.shaft && k < 3) && (k || !hole))
      block(
        x,
        h - 0.26,
        z,
        w,
        0.52,
        d,
        new T.Color(floor).multiplyScalar(0.76 + r() * 0.25),
        0,
        cast,
      );
    for (let s of [-1, 1]) {
      block(x, h - 0.66, z + s * (d / 2 - 0.55), w, 0.36, 0.38, c);
      if (!j && k <= 5) {
        const face = z + s * (d / 2 - 0.6);
        for (const a of [-1, 1]) {
          block(a * 44, h + 2.7, face, 2, 5.4, 0.43, gray);
          block(a * 42.9, h + 2.6, face, 0.25, 5.2, 0.48, gold);
        }
        block(0, h + 5.12, face, 86, 0.42, 0.57, iron);
        continue;
      }
      if (!j && k > 5) {
        block(
          x,
          h + 2.6,
          z + s * (d / 2 - 6),
          w * 0.98,
          5.2,
          0.5,
          0x716d66,
          0,
          cast,
        );
      }
      if ((zone === 2 || (zone === 0 && k > 5)) && k > 0 && r() > 0.18) {
        block(x, h + 2.65, z + s * (d / 2 - 0.6), w * 0.97, 5.26, 0.12, glass);
        block(x, h + 1, z + s * (d / 2 - 0.49), w * 0.97, 0.12, 0.1, iron);
      }
    }
  }
  for (let a = -2; a <= 2; a++)
    for (let b = -2; b <= 2; b++) {
      let X = x + a * w * 0.19,
        Z = z + b * d * 0.205;
      block(X, top / 2 - 6, Z, steelwork ? 0.28 : 1.1, top + 12, 1.1, c);
      if (steelwork)
        for (let s of [-1, 1])
          block(X, top / 2 - 6, Z + s * 0.51, 1.1, top + 12, 0.12, c);
      else
        for (const s of [-1, 1])
          block(X + s * 0.32, top + 0.68, Z, 0.07, 1.5, 0.07, rust);
      if (!j) {
        block(X, y + 0.12, Z, 1.55, 0.24, 1.46, gray);
        block(X, y + 1, Z, 1.14, 0.34, 1.16, gold);
      }
    }
  for (const s of [-1, 1]) {
    if (zone === 2 || zone === 0)
      for (let u = -10; u <= 10; u++)
        block(
          x + u * w * 0.047,
          y / 2,
          z + s * (d / 2 - 0.37),
          0.16,
          y,
          0.19,
          gray,
        );
    if (s === 1)
      for (let k = 0; k < 5; k++) {
        let Z = z + (k - 2) * d * 0.205;
        block(x, y + 5.65, Z, w, 0.18, 0.54, c);
        block(x, y + 5.29, Z, w, 0.62, 0.13, c);
        block(x, y + 4.95, Z, w, 0.14, 0.54, c);
        if (!j && s === 1)
          for (let a = -2; a <= 2; a++) {
            const X = x + a * w * 0.19;
            for (const side of [-1, 1]) {
              block(X + side * 0.54, y + 5.24, Z, 0.69, 0.71, 0.19, gray);
              for (const u of [-1, 1])
                for (const t of [-1, 1])
                  block(
                    X + side * 0.54 + u * 0.23,
                    y + 5.24 + t * 0.22,
                    Z,
                    0.084,
                    0.084,
                    0.25,
                    white,
                  );
            }
            if (k < 4) {
              block(X, y + 5.65, Z + d * 0.1025, 0.4, 0.16, d * 0.205, c);
              block(X, y + 5.36, Z + d * 0.1025, 0.13, 0.51, d * 0.205, c);
              block(X, y + 5.08, Z + d * 0.1025, 0.4, 0.11, d * 0.205, c);
            }
          }
      }
    for (let k = -3; k <= 3; k++) {
      const Z = z + k * 12;
      block(x + s * (w / 2 - 0.3), y + 0.65, Z, 0.13, 1.32, 0.13, rust);
      block(x + s * (w / 2 - 0.3), y + 1.25, Z, 0.11, 0.1, 12, gold);
    }
  }
  if (high) {
    for (let k = 1; k <= high; k++) {
      const cut =
        j && k === high && (i + seed + (j > 0 ? 1 : 0)) % 3 !== 0 ? 18 : 0;
      block(
        x - (j * cut) / 2,
        y + k * 6 - 0.25,
        z,
        w - cut,
        0.5,
        43,
        floor,
        0,
        cast,
      );
      for (let a = -2; a <= 2; a++)
        for (let b = -1; b <= 1; b++)
          block(
            x + a * w * 0.19,
            y + 6 * k - 3,
            z + b * d * 0.205,
            1.1,
            6,
            1.1,
            c,
          );
    }
  }
  if (j) {
    const X = x + j * w * 0.23;
    block(X, y + 7, z, 12, 14, 19, 0x898378);
    for (let k = 0; k < 9; k++)
      block(X - 4 + k, y + 14.9, z, 0.08, 1.9, 0.08, rust);
  }
  if (zone === 5)
    for (let k = 0; k < 14; k++)
      block(
        x + (r() - 0.5) * w,
        1,
        z + 60 + r() * 12,
        1.55,
        6,
        1.55,
        floor,
        0,
        tube,
      );
}
const girder = (a, b, size, color) => {
  const u = V(...a),
    v = V(...b),
    delta = v.clone().sub(u),
    mid = u.add(v).multiplyScalar(0.5);
  const rotation = new T.Quaternion().setFromUnitVectors(
    V(0, 1, 0),
    delta.normalize(),
  );
  obj.position.copy(mid);
  obj.quaternion.copy(rotation);
  obj.scale.set(size, V(...a).distanceTo(v), size);
  obj.updateMatrix();
  const key = "crane" + Math.floor(mid.z / 140);
  if (!batches.has(key)) batches.set(key, { g: cube, list: [] });
  batches.get(key).list.push([obj.matrix.clone(), new T.Color(color)]);
};

function crane(x, y, z, i) {
  let X = x + (x > 0 ? 30 : -30),
    s = x > 0 ? -1 : 1,
    h = y + 68,
    C = i % 3 ? gold : rust;
  for (const a of [-1, 1])
    for (const b of [-1, 1])
      block(X + a * 1.7, h / 2, z + b * 1.7, 0.26, h, 0.26, C);
  for (let k = 0; k < h; k += 4)
    for (const a of [-1, 1]) {
      block(X, k, z + a * 1.7, 3.6, 0.16, 0.18, C);
      block(X, k + 2, z + a * 1.7, 0.18, 5.25, 0.18, C, a * 0.705);
      block(X + a * 1.7, k, z, 0.18, 0.18, 3.6, C);
    }
  for (const a of [-1, 1]) {
    for (let t = Math.max(0, h - 96); t < h; t += 4)
      girder(
        [X + 1.7 * a, t, z - 1.7 * a],
        [X + 1.7 * a, t + 4, z + 1.7 * a],
        0.157,
        C,
      );
    for (let k = -4; k <= 15; k++) {
      const U = X + s * k * 4;
      block(U, h, z + a * 1.34, 4.06, 0.23, 0.21, C);
      for (const b of [-1, 1])
        girder([U + b * 2, h, z + a * 1.34], [U, h + 2.65, z], 0.14, C);
      block(U, h + 2.65, z, 4, 0.2, 0.19, C);
      block(U, h - 0.03, z, 0.1, 0.15, 2.8, C);
      if (k < 1) {
        block(U, h + 1.09, z + a * 1.52, 4.02, 0.055, 0.056, gray);
        block(U, h + 0.57, z + a * 1.52, 0.065, 1.17, 0.065, gray);
      }
    }
    girder([X - 1.53, h, z + a * 1.25], [X, h + 12, z + a * 0.38], 0.28, C);
    girder([X + 1.53, h, z + a * 1.25], [X, h + 12, z + a * 0.38], 0.28, C);
    for (const L of [-15, 29, 57])
      girder(
        [X, h + 11.84, z + a * 0.38],
        [X + s * L, h + 2.66, z + a * 0.16],
        0.073,
        iron,
      );
    for (let k = 0; k < 9; k++)
      block(
        X,
        h + k * 1.23,
        z + a * (1.17 - k * 0.081),
        3.14 - k * 0.321,
        0.1,
        0.1,
        C,
      );
  }
  for (const Y of [h - 8, h - 2]) {
    block(X, Y, z, 5.44, 0.22, 5.44, gray);
    for (const a of [-1, 1]) {
      for (const H of [0.55, 1.08]) {
        block(X, Y + H, z + a * 2.66, 5.4, 0.063, 0.063, C);
        block(X + a * 2.66, Y + H, z, 0.063, 0.063, 5.4, C);
      }
      for (let k = -2; k <= 2; k++) {
        block(X + k * 1.3, Y + 0.55, z + a * 2.66, 0.063, 1.12, 0.063, C);
        block(X + a * 2.66, Y + 0.55, z + k * 1.3, 0.063, 1.12, 0.063, C);
      }
    }
  }
  block(X, h - 1, z, 4.6, 1.27, 4.6, C, 0, tube);
  for (let k = 0; k < 5; k++)
    block(
      X - s * (11 + k * 1.33),
      h - 1.16,
      z,
      1.26,
      3.55,
      3.28,
      0xa8a39b,
      0,
      cast,
    );
  const cab = X + s * 3.7;
  block(cab, h - 1.67, z, 2.78, 2.94, 2.36, 0x24414b);
  for (const a of [-1, 1]) {
    block(cab, h - 1.7 + a * 1.49, z, 3.01, 0.23, 2.63, C);
    for (let k = -1; k <= 1; k++)
      block(cab + k * 1.36, h - 1.61, z + 1.19 * a, 0.11, 3, 0.11, iron);
  }
  const cargo = group(),
    trolley = group(),
    ropes = [];
  for (let k = -2; k <= 2; k++)
    part(cargo, 0, 0, k * 0.75, 12, 1.44, 0.69, gray);
  for (const a of [-1, 1]) {
    part(cargo, a * 4, 0, 0, 0.22, 1.55, 4, gold);
    ropes.push(part(scene, 0, 0, 0, 0.085, 1, 0.085, black, cube));
  }
  part(trolley, 0, 0, 0, 3, 1, 3, iron);
  return { cargo, trolley, ropes };
}
// Merge fittings once per assembly type, then instance intact assemblies by block.
const templates = new Map();
function assembly(key, x, y, z, tilt, make) {
  if (!templates.has(key)) {
    const list = [];
    make((x, y, z, w, h, d, c, angle = 0, roll = 0, yaw = 0) => {
      let g = cube
        .clone()
        .scale(w, h, d)
        .rotateX(angle)
        .rotateZ(roll)
        .rotateY(yaw)
        .translate(x, y, z);
      const arr = [];
      const col = new T.Color(c);
      for (let i = 0; i < 24; i++) arr.push(col.r, col.g, col.b);
      g.setAttribute("color", new T.Float32BufferAttribute(arr, 3));
      list.push(g);
    });
    templates.set(key, mergeGeometries(list));
  }
  const g = templates.get(key),
    name = "unit" + key + Math.floor(z / 140);
  if (!batches.has(name)) batches.set(name, { g, list: [] });
  const list = batches.get(name).list,
    o = new T.Object3D();
  o.position.set(x, y, z);
  o.rotation.set(tilt, 0, 0, "YXZ");
  o.updateMatrix();
  const entry = [o.matrix.clone(), new T.Color(white), o];
  list.push(entry);
  return o;
}
const fitting = new T.MeshStandardMaterial({ vertexColors: true });
function draw(type, ...a) {
  const item = build(type, ...a);
  if (item && ["deck", "stock", "leg"].includes(type)) {
    item.rotation.y = type === "deck" ? a[5] : a[4];
    if (type === "leg") item.scale.y = a[5] / 1.12;
    item.updateMatrix();
  }
  return item;
}

function build(type, ...a) {
  const [x, y, z, w, h, d, c] = a;
  switch (type) {
    case "pour": {
      block(x - w * 7.65, y - 0.14, z, 2.7, 0.28, 43, 0x989895);
      const rod = 0x674638,
        ply = 0xb98450;
      // Shuttering below the top of the pour, with a pair of tied reinforcement mats.
      for (let i = 0; i < 12; i++)
        for (let k = 0; k < 14; k++)
          block(
            x - 8.25 + i * 1.5,
            y - 0.32,
            z - 19.95 + k * 3.07,
            1.484,
            0.08,
            3.054,
            [ply, 0xa46f43, 0xc49562][(i + k) % 3],
          );
      for (let k = -21; k <= 21; k++)
        block(x, y - 0.49, z + k, 18, 0.25, 0.115, 0x986337);
      for (const sign of [-1, 1]) {
        block(x + sign * 8.95, y - 0.14, z, 0.11, 0.42, 43, ply);
        block(x, y - 0.14, z + sign * 21.46, 18, 0.42, 0.1, ply);
        for (let i = -10; i <= 10; i++)
          block(x + sign * 9.08, y - 0.33, z + i * 2, 0.16, 0.86, 0.14, iron);
      }
      for (const H of [-0.216, -0.07]) {
        for (let i = -35; i <= 35; i++)
          block(x + i * 0.25, y + H, z, 0.033, 0.033, 42.9, rod, 0, barZ);
        for (let i = -85; i <= 85; i++)
          block(
            x - w * 0.45,
            y + H + 0.035,
            z + i * 0.25,
            0.034,
            18.8,
            0.034,
            0x594943,
            PI / 2,
            tube,
          );
      }
      for (let i = -4; i <= 4; i++)
        for (let k = -10; k <= 10; k++)
          block(
            x + i * 2,
            y - 0.15,
            z + k * 2,
            0.052,
            0.24,
            0.052,
            iron,
            0,
            tube,
          );
      for (const k of [-16, -4, 14]) {
        const X = x + w * 6.25,
          Z = z + k;
        for (const a of [-1, 1])
          for (const b of [-1, 1]) {
            block(
              X + a * 0.42,
              y + 1.29,
              Z + b * 0.42,
              0.065,
              3.15,
              0.065,
              rod,
              0,
              tube,
            );
            block(
              X + a * 0.42,
              y + 2.86,
              Z + b * 0.42,
              0.1,
              0.11,
              0.1,
              gold,
              0,
              tube,
            );
          }
        for (let i = 0; i < 12; i++)
          for (const a of [-1, 1]) {
            block(X, y + i * 0.209, Z + a * 0.44, 0.95, 0.032, 0.032, iron);
            block(X + a * 0.44, y + i * 0.209, Z, 0.032, 0.032, 0.95, iron);
          }
      }
      // Work boards, concrete skip, lifting frame and coiled delivery hose.
      for (let i = 0; i < 4; i++)
        block(x - w * 3 + i * 0.31, y + 0.025, z + 2, 0.29, 0.09, 19, ply);
      const Z = z + 6;
      for (const a of [-1, 1]) {
        block(x + a * 1.12, y + 0.1, Z, 0.14, 0.16, 3.2, iron);
        for (const b of [-1, 1])
          block(x + a * 1.12, y + 1, Z + b * 1.13, 0.13, 2, 0.13, iron);
      }
      block(x, y + 1.25, Z, 2.26, 1.72, 2.26, gold, 0, hopper);
      block(x, y + 2.115, Z, 2.15, 0.02, 2.15, gray, 0, tube);
      block(x, y + 2.13, Z, 2.3, 0.09, 2.3, iron, 0, hoop);
      block(x, y + 2.07, Z, 2.5, 3.25, 0.1, iron, 0, bail);
      for (let k = 0; k < 4; k++)
        block(
          x + 3,
          y + 0.085 + k * 0.12,
          Z + 3,
          2.1,
          0.13,
          2.1,
          black,
          0,
          hoop,
        );
      draw("site", x - w * 5, y, z - 5);
      break;
    }
    case "site": {
      // Towable compressor with a drawbar, radiator louvres and axle.
      block(x, y + 0.54, z, 1.65, 0.21, 3.3, iron);
      block(x, y + 1.07, z, 1.62, 0.99, 2.96, gold, 0, trim);
      block(x, y + 1.09, z + 1.5, 1.34, 0.72, 0.065, black);
      for (let k = -4; k <= 4; k++)
        block(x, y + 1.09 + k * 0.078, z + 1.55, 1.33, 0.028, 0.05, gray);
      for (const a of [-1, 1]) {
        block(x + a * 0.92, y + 0.41, z, 0.82, 0.26, 0.82, black, PI / 2, tube);
        block(x + a * 1.06, y + 0.41, z, 0.43, 0.06, 0.43, gray, PI / 2, tube);
        block(x + a * 0.92, y + 0.89, z, 0.39, 0.065, 1.05, iron);
        for (let k = -5; k <= 5; k++)
          block(
            x + a * 0.82,
            y + 1.21,
            z + k * 0.112,
            0.032,
            0.36,
            0.055,
            iron,
          );
      }
      block(x, y + 0.46, z - 2, 0.13, 0.13, 1.24, iron);
      block(x + 0.49, y + 1.83, z - 0.84, 0.1, 0.67, 0.1, black, 0, tube);
      for (let k = 0; k < 3; k++)
        block(x, y + 0.08 + k * 0.115, z + 3, 1.45, 0.12, 1.45, black, 0, hoop);
      break;
    }
    case "parkingSlope":
      assembly("garage-incline", x, y, z, d, (add) => {
        add(0, 0, 0, w, 0.44, h, 0x848587);
        for (let lane = -2; lane <= 2; lane++) {
          add(15 * lane, 0.235, 0, 0.15, 0.025, h, gold);
          add(15 * lane, 0.37, 0, 0.48, 0.28, h, 0x595b5d);
        }
        for (const X of [-22.5, -7.5, 7.5, 22.5]) {
          for (let j = -6; j <= 6; j++)
            add(X, 0.229, j * 1.53, 13.5, 0.025, 0.065, gray);
          for (const dir of [-1, 1]) {
            add(X + dir * 3, 0.25, 0, 0.27, 0.03, 3.2, white);
            for (const a of [-1, 1]) {
              const mark = add(
                X + dir * 3 + a * 0.39,
                0.25,
                -dir * 1,
                0.15,
                0.03,
                1.48,
                white,
                0,
                0,
                -a * dir * 0.62,
              );
            }
          }
        }
      });
      break;
    case "services": {
      const garage = w,
        k = h,
        shaft = d,
        paint = garage ? [0x247781, 0xbf6a2a, 0x4464a1, 0x809342][k] : gold;
      for (const a of [-1, 1]) {
        // Ground mains and overhead branches meet the same risers on each storey.
        for (let i = 0; i < 3; i++) {
          const X = a * (42.4 + i * 0.46),
            C = [0xbc432a, 0x54788b, 0x9da4a6][i],
            D = [0.23, 0.34, 0.18][i];
          block(X, y + 0.26, z, D, D, 94, C, 0, barZ);
          block(X, y + 2.51, z - 47, D, 4.5, D, C, 0, tube);
          block(X, y + 4.76, z, D, D, 94, C, 0, barZ);
          block(X, y + 2.52, z + 47, D, 6, D, C, 0, tube);
          for (const end of [-47, 47])
            for (const H of [0.26, 4.76])
              block(
                X,
                y + H,
                z + end,
                D * 1.15,
                D * 1.15,
                D * 1.15,
                C,
                0,
                trim,
              );
          for (let t = -42; t <= 42; t += 12)
            for (const H of [0.26, 4.76])
              block(X, y + H, z + t, D + 0.09, D + 0.09, 0.13, iron, 0, barZ);
        }
        for (let t = -42; t <= 42; t += 6) {
          block(a * 42.85, y + 0.068, z + t, 1.88, 0.136, 0.26, iron);
          block(a * 42.85, y + 4.49, z + t, 1.95, 0.095, 0.14, gray);
          for (const sign of [-1, 1])
            block(
              a * 42.85 + sign * 0.91,
              y + 4.99,
              z + t,
              0.044,
              1,
              0.044,
              iron,
              0,
              tube,
            );
        }
        if (garage) {
          for (let j = -11; j <= 11; j++)
            block(a * 38.8, y + 0.018, z + 4 * j + 2, 6, 0.027, 0.11, white);
          for (const j of [-3, -1, 2, 4]) {
            const X = a * 38.8,
              Z = z + j * 8;
            block(
              X,
              y + 0.65,
              Z,
              4.48,
              0.79,
              2.1,
              [0x364558, 0xd6d1c9, 0x883726, 0x3d4546][(j + k + 5) % 4],
              0,
              trim,
            );
            block(
              X + 0.21 * a,
              y + 1.22,
              Z,
              2.52,
              0.64,
              1.93,
              0x24313a,
              0,
              trim,
            );
            block(X + 0.21 * a, y + 1.56, Z, 2.19, 0.1, 1.86, gray);
            for (const b of [-1, 1]) {
              block(
                X - 2.24 * a,
                y + 0.76,
                Z + b * 0.71,
                0.07,
                0.22,
                0.53,
                white,
              );
              for (const l of [-1, 1])
                block(
                  X + b * 1.39,
                  y + 0.37,
                  Z + l,
                  0.72,
                  0.72,
                  0.26,
                  black,
                  0,
                  barZ,
                );
            }
          }
        } else {
          const X = a * 39,
            Z = z + a * (k % 2 ? 12 : 28);
          if (a > 0) {
            // scissor lift, folding arms, work basket
            block(X, y + 0.55, Z, 2.1, 0.69, 4.1, gold, 0, trim);
            for (const b of [-1, 1]) {
              for (const e of [-1, 1]) {
                block(
                  X + b,
                  y + 0.39,
                  Z + e * 1.45,
                  0.82,
                  0.34,
                  0.82,
                  black,
                  PI / 2,
                  tube,
                );
                for (let l = 0; l < 2; l++)
                  block(
                    X + b * 0.76,
                    y + 1.28 + l * 0.77,
                    Z,
                    0.12,
                    0.14,
                    3.25,
                    iron,
                    e * 0.238,
                  );
                block(
                  X + b * 0.96,
                  y + 2.9,
                  Z + e * 1.8,
                  0.09,
                  1.2,
                  0.09,
                  gold,
                );
              }
              for (const H of [2.92, 3.48])
                block(X + b * 0.96, y + H, Z, 0.085, 0.085, 3.7, gold);
              block(X, y + 3.48, Z + b * 1.8, 2, 0.085, 0.085, gold);
            }
            block(X, y + 2.41, Z, 2.15, 0.22, 3.88, gold);
          } else {
            block(X, y + 1.32, Z, 2.96, 2.64, 4.93, 0x486577, 0, trim);
            block(X, y + 2.68, Z, 3.2, 0.14, 5.12, white);
            block(X, y + 1.13, Z + 2.49, 1.07, 2.24, 0.09, iron);
            for (const b of [-1, 1]) {
              block(X + b * 1.49, y + 1.56, Z, 0.09, 1.15, 2.91, white);
              for (const l of [-1, 1])
                block(
                  X + b * 1.55,
                  y + 1.56,
                  Z + l * 0.7,
                  0.09,
                  0.95,
                  1.23,
                  glass,
                );
            }
          }
          for (let j = 0; j < 4; j++) {
            const xx = X - a * 2.19,
              zz = Z + 2.8 - j * 1.75;
            block(xx, y + 0.06, zz, 0.68, 0.12, 0.68, black);
            block(xx, y + 0.49, zz, 0.27, 0.84, 0.27, rust, 0, tube);
            block(xx, y + 0.61, zz, 0.28, 0.17, 0.28, white, 0, tube);
          }
        }
      }
      for (const Z of [-43, -14, 14, 43]) {
        if (!k || (shaft && k < 3 && Math.abs(Z - (28 - 28 * (k - 1))) < 12))
          continue;
        block(0, y + 4.81, z + Z, 0.18, 85, 0.18, 0xb54d37, PI / 2, tube);
        block(0, y + 4.52, z + Z + 0.52, 0.24, 86, 0.24, gray, PI / 2, tube);
        for (let j = -5; j <= 5; j++) {
          block(j * 8, y + 4.93, z + Z + 0.28, 0.065, 1.07, 0.065, iron);
          block(j * 8, y + 4.29, z + Z + 0.52, 2.66, 0.18, 0.51, iron);
          block(j * 8, y + 4.18, z + Z + 0.52, 2.44, 0.09, 0.37, 0xffefc4);
        }
      }
      if (garage)
        for (let i = -2; i <= 2; i++)
          for (const t of [-41, 0, 41])
            block(i * 17.1, y + 1.6, z + t, 1.17, 0.79, 1.18, paint);
      break;
    }
    case "placing": {
      const base = x - w * 18,
        Z = z - 15,
        red = 0xcb3823;
      block(base, y + 1.75, Z, 1.3, 3.5, 1.3, iron, 0, tube);
      for (const h of [0.2, 3.4])
        block(base, y + h, Z, 2.33, 0.42, 2.33, gold, 0, tube);
      const nodes = [
        [base, y + 4, Z],
        [base + w * 8, y + 14, Z],
        [base + w * 19, y + 10, Z + 2],
        [base + w * 11, y + 7, Z + 3],
        [base + w * 24, y + 5, Z + 4],
      ];
      nodes.forEach(([X, Y, D], i) => {
        block(X, Y, D, 1, 0.91, 1.21, red, 0, trim);
        block(X, Y, D, 0.59, 0.59, 1.43, iron, 0, barZ);
        if (!i) return;
        const [A, B, C] = nodes[i - 1];
        girder([A, B, C], [X, Y, D], 0.68 - i * 0.07, red);
        girder([A, B, C - 0.55], [X, Y, D - 0.55], 0.16, white);
        girder(
          [A, B - 0.76, C],
          [(A + X) * 0.5, (B + Y) * 0.5, (C + D) * 0.5],
          0.23,
          iron,
        );
      });
      const [X, Y, D] = nodes.at(-1);
      block(X, Y - 2, D, 0.23, 4, 0.23, black, 0, tube);
      break;
    }
    case "cast":
      return block(x, y, z, w, h, d, c, 0, cast);
    case "starter": {
      for (const a of [-1, 1])
        for (const b of [-1, 0, 1])
          block(
            x + 0.34 * a,
            y + 0.98,
            z + b * 0.32,
            0.043,
            2 + w,
            0.043,
            0x6b4737,
            0,
            tube,
          );
      for (let k = 0; k < 7; k++)
        for (const a of [-1, 1]) {
          block(x + a * 0.38, y + k * 0.28, z, 0.032, 0.032, 0.78, iron);
          block(x, y + k * 0.28, z + a * 0.38, 0.78, 0.032, 0.032, iron);
        }
      break;
    }
    case "guard": {
      for (const a of [-1, 1])
        block(x + a * w * 0.35, y + 1.12, z, 0.076, 1.05, 0.076, rust);
      for (let k = 0; k < 2; k++)
        block(x, y + 1.1 + 0.48 * k, z, w, 0.086, 0.076, 0xab7950);
      break;
    }
    case "shores": {
      for (const a of [-1, 1]) {
        const X = x + a * w * 0.31;
        block(X, y + 2.65, z, 0.115, 5.3, 0.115, 0xd48327, 0, tube);
        block(X, y + 1.46, z, 0.166, 2.9, 0.166, rust, 0, tube);
        block(X, y + 2.81, z, 0.228, 0.18, 0.228, gray, 0, tube);
        block(X, y + 0.08, z, 0.44, 0.16, 0.42, iron);
        block(X, y + 5.14, z, 0.39, 0.34, 0.42, 0x825133);
      }
      for (let k = -2; k <= 2; k++)
        block(x + (k * w) / 5, y + 5.36, z, 0.165, 0.24, 6.6, 0x98633f);
      break;
    }
    case "portal": {
      for (const a of [-1, 1]) {
        const X = x + (a * w) / 2;
        block(X, y + 2.46, z, 0.41, 4.92, 0.65, iron);
        for (let i = 0; i < 7; i++)
          block(
            X,
            y + 0.22 + i * 0.44,
            z,
            0.45,
            0.4,
            0.68,
            i % 2 ? black : gold,
          );
        block(X, y + 4.43, z, 0.62, 0.38, 0.84, white);
      }
      block(x, y + 4.8, z, w, 0.53, 0.85, gray);
      for (let i = 0; i < 4; i++)
        block(x, y + 4.39 + i * 0.12, z, w - 0.4, 0.09, 0.21, iron);
      break;
    }
    case "carrier": {
      const deck = group(),
        carriage = group(),
        ropes = [],
        top = y + (h ? 16 : 6);
      part(deck, 0, 0, 0, 8, 0.44, 9.96, gray);
      part(carriage, 0, 0, 0, 8.6, 0.8, 4.4, h ? gold : rust);
      for (const a of [-1, 1]) {
        part(deck, a * 3.89, 0.8, 0, 0.18, 1.32, 9.95, gold);
        for (const b of [-1, 1]) {
          part(deck, a * 3.89, 1, b * 4.5, 0.24, 2, 0.27, iron);
          ropes.push({ a, b, m: part(scene, 0, 0, 0, 1, 1, 1, black, tube) });
        }
        if (!h) {
          for (const b of [-1, 1])
            block(x + a * 4.4, y - 6, z + b * 4, 0.27, 25, 0.27, rust);
          for (let i = 0; i < 6; i++) {
            block(x + a * 4.4, y - 18 + i * 4, z, 0.21, 0.22, 8, gray);
            block(
              x + a * 4.4,
              y - 16 + i * 4,
              z,
              0.14,
              0.14,
              8.94,
              gold,
              0,
              brace[i % 2],
            );
          }
          block(x + a * 4.4, y + 6, z, 0.48, 0.53, 9, iron);
        }
      }
      if (h) {
        const mid = (z + w) / 2,
          span = z - w + 16;
        for (const a of [-1, 1]) {
          const X = x + a * 5;
          for (const Z of [z + 8, w - 8]) {
            const low = Z < mid ? y - 18 : y;
            block(X, (low + top) / 2, Z, 0.58, top - low, 0.58, gold);
            block(X, low + 0.25, Z, 1.65, 0.5, 1.65, iron);
            for (let H = low + 1; H < top; H += 3)
              block(X, H, Z, 0.68, 0.22, 0.68, iron);
          }
          for (const H of [top, top + 3])
            block(X, H, mid, 0.55, 0.42, span, gold);
          for (let j = 0; j < 12; j++)
            block(
              X,
              top + 1.5,
              z + 8 - (span * (j + 0.5)) / 12,
              0.23,
              0.23,
              Math.hypot(3, span / 12),
              gold,
              0,
              brace[j % 2],
            );
        }
        for (const Z of [z + 8, w - 8]) block(x, top, Z, 11, 0.56, 0.6, iron);
        block(x - 5.8, top - 1, z + 8, 2.4, 2.65, 3.6, gold);
        block(x - 5.8, top - 0.8, z + 6.15, 2.15, 1.52, 0.17, glass);
      }
      return { deck, carriage, ropes, top };
    }
    case "yard": {
      if (w > 0) {
        // A-frame glazing rack with separated, gasketed panes.
        for (const a of [-1, 1]) {
          block(x + a * 1.2, y + 0.15, z, 0.24, 0.3, 5.4, iron);
          for (const b of [-1, 1])
            block(
              x + a * 0.52,
              y + 1.6,
              z + b * 2.2,
              0.13,
              3.2,
              0.15,
              gold,
              a * 0.31,
            );
          for (let i = 0; i < 4; i++) {
            const X = x + a * (0.67 + i * 0.11);
            const sheet = part(
              scene,
              X,
              y + 1.55,
              z,
              0.066,
              2.7,
              4.1,
              glass,
              cube,
            );
            sheet.material = clear;
            sheet.rotation.z = a * 0.31;
            block(X - a * 0.41, y + 2.84, z, 0.06, 0.043, 4.1, 0x7eb7bc);
          }
        }
      } else {
        for (const a of [-1, 1]) {
          block(x + a * 0.9, y + 0.4, z, 0.82, 0.28, 0.82, black, PI / 2, tube);
          block(x + a * 0.78, y + 1, z, 0.15, 1.7, 0.14, iron);
        }
        block(x, y + 1, z, 2, 0.16, 2.9, rust);
        block(x, y + 1.68, z, 1.62, 1.85, 1.62, gold, 0.77, drum);
        block(x - 0.68, y + 2.35, z, 0.99, 0.095, 0.99, black, 0.77, tube);
        block(x + 1.25, y + 1.38, z, 0.8, 0.75, 1.09, rust, 0, trim);
        block(x, y + 1, z + 1.5, 1.18, 0.14, 1.18, iron, 0, hoop);
      }
      for (let k = 0; k < 3; k++)
        block(
          x + w * (3.6 + k * 0.85),
          y - 0.06,
          z + k * 0.75,
          3 + k * 0.5,
          1.35 - k * 0.14,
          4.2,
          k === 1 ? 0xb59b76 : 0xc7ae82,
          0,
          mound,
        );
      break;
    }
    case "plant": {
      const zinc = 0xabb4b4,
        roof = h ? 0x506b78 : 0x828884;
      // Portal frames with base plates, haunches and triangulated rafters.
      for (let i = -2; i <= 2; i++) {
        const Z = z + i * 6;
        for (const a of [-1, 1]) {
          const X = x + a * 6;
          block(X, y + 3, Z, 0.31, 6, 0.37, iron);
          block(X, y + 0.1, Z, 0.77, 0.2, 0.76, gray);
          block(X - a * 0.87, y + 5.05, Z, 0.2, 2.55, 0.23, iron, a * 0.785);
          block(X, y + 6.35, z + i * 5, 0.38, 0.38, 5, iron);
        }
        for (const H of [5.58, 6.32])
          block(x, y + H, Z, 12.45, 0.18, 0.27, iron);
        for (let k = 0; k < 12; k++)
          block(
            x - 5.5 + k,
            y + 5.95,
            Z,
            0.108,
            1.25,
            0.13,
            gray,
            k % 2 ? 0.93 : -0.93,
          );
      }
      for (let i = -4; i <= 4; i++)
        block(x + i * 1.48, y + 6.46, z, 0.15, 0.16, 25, gray);
      for (let i = -16; i <= 16; i++) {
        block(x + i * 0.4, y + 6.63, z, 0.4, 0.13, 25, roof);
        block(x + i * 0.4, y + 6.73, z, 0.062, 0.11, 25, zinc);
      }
      for (const a of [-1, 1])
        block(x + a * 6.56, y + 6.58, z, 0.19, 0.44, 25.2, iron);
      // Paired supply and return headers from the service shaft into the plant.
      for (let k = 0; k < 3; k++) {
        const X = x - 5 + k * 0.64,
          C = [0xb74936, 0x317a96, zinc][k],
          D = k === 2 ? 0.27 : 0.41;
        block(X, y + 2 - 3 * w, z - 10, D, 6 * w + 4, D, C, 0, tube);
        for (let j = 0; j < w; j++)
          block(
            X,
            y - 6 * j - 1,
            z - 10,
            D + 0.1,
            0.18,
            D + 0.1,
            iron,
            0,
            tube,
          );
        block(X, y + 4, z - 10, D + 0.04, D + 0.04, D + 0.04, C, 0, trim);
        const port = z + 9 - k;
        block(X, y + 4, z - 0.5 - k * 0.5, D, D, 19 - k, C, 0, barZ);
        for (let j = -9; j <= 7; j += 4)
          block(X, y + 4, z + j, D + 0.1, D + 0.1, 0.15, iron, 0, barZ);
        block(X, y + 4, port, 0.65, 0.65, 0.65, C, 0, trim);
        block((X + x) / 2, y + 4, port, D, x - X, D, C, PI / 2, tube);
        block(x, y + 3.5, port, D, 1.2, D, C, 0, tube);
        block(X, y + 4.41, z - 4, 0.092, 0.67, 0.092, iron, 0, tube);
        block(X, y + 4.75, z - 4, 0.58, 0.045, 0.58, rust, 0, hoop);
      }
      for (const j of [-6, 0, 6]) {
        block(x - 4.4, y + 3.7, z + j, 2.57, 0.1, 0.15, zinc);
        for (const a of [-1, 1])
          block(x - 4.4 + a * 1.22, y + 4.68, z + j, 0.064, 2, 0.064, zinc);
      }
      block(x, y + 1.55, z + 8, 7, 3.1, 4, gray, 0, trim);
      for (const a of [-1, 1]) {
        block(x + a * 1.82, y + 3.16, z + 8, 2.95, 0.14, 2.95, black, 0, tube);
        for (let i = -6; i <= 6; i++)
          block(
            x + a * 1.82 + i * 0.21,
            y + 3.25,
            z + 8,
            0.047,
            0.045,
            2.86,
            zinc,
          );
        for (let j = 0; j < 13; j++)
          block(
            x + a * 1.75,
            y + 0.37 + j * 0.19,
            z + 5.98,
            3.25,
            0.08,
            0.12,
            zinc,
          );
      }
      break;
    }
    case "shore":
      for (let i = 0; i < 6; i++)
        assembly("shore" + (i % 2), x, y + i * 3, z, 0, (add) => {
          for (const a of [-1, 1])
            for (const b of [-1, 1]) {
              add(a * 0.21, 1.5, b * 0.21, 0.094, 3, 0.094, gray);
              add(a * 0.21, 0.12, b * 0.21, 0.145, 0.22, 0.145, rust);
            }
          add(0, 2.94, 0, 0.65, 0.14, 0.67, iron);
          for (const a of [-1, 1])
            add(
              a * 0.22,
              1.5,
              0,
              0.076,
              3.03,
              0.076,
              gold,
              (i % 2 ? 1 : -1) * 0.14,
            );
        });
      break;
    case "landing":
      assembly("landing" + w, x, y, z, 0, (add) => {
        for (let k = -5; k <= 5; k++)
          add(0, -0.11, k * 0.54, w, 0.22, 0.53, k % 2 ? 0xa8845c : 0xc3a377);
        for (const a of [-1, 1]) {
          add(0, -0.45, a * 1.9, w, 0.5, 0.32, iron);
          add(a * (w / 2 - 0.48), -0.27, 0, 0.46, 0.35, 6, gray);
          for (const b of [-1, 1])
            add(a * (w / 2 - 0.48), -3, 0, 0.105, 6.7, 0.105, gold, b * 0.59);
        }
      });
      break;
    case "lip":
      assembly("lip" + w, x, y, z, h, (add) => {
        for (let k = 0; k < 5; k++)
          add(((k - 2) * w) / 5, 0, 0, w / 5 - 0.016, 0.22, 4, 0x687c87);
        for (let i = -4; i <= 4; i++)
          add((i * w) / 10, -0.23, -1.38, 0.21, 0.32, 1.12, rust);
        add(0, 0.12, -1.9, w, 0.02, 0.15, gold);
      });
      break;
    case "link": {
      const style = a[7];
      const length = h,
        angle = d;
      assembly(
        "link" + style + ":" + w + ":" + length + ":" + angle + ":" + (c % 2),
        x,
        y,
        z,
        angle,
        (add) => {
          const rise = 6 * cos(angle);
          for (const level of [0, -rise]) {
            const shift = level === 0 ? 0 : 6 * sin(angle);
            add(0, level - 0.18, shift, w, 0.36, length + 0.02, floor);
            for (const a of [-1, 1]) {
              add(
                a * (w / 2 - 0.55),
                level + 0.012,
                shift,
                0.15,
                0.022,
                length,
                gold,
              );
              add(
                a * (w / 2 - 0.15),
                level - 0.35,
                shift,
                0.42,
                0.64,
                length,
                iron,
              );
            }
            add(0, level - 0.39, shift, w, 0.14, 0.24, gray);
          }
          for (const a of [-1, 1]) {
            const X = a * (w / 2 - 0.12);
            if (style === 1) {
              // concrete box with deep spandrels and rectangular openings
              for (const level of [-0.65, -rise + 0.53])
                add(X, level, 0, 0.52, 1.13, length + 0.06, 0xb1ae9e);
              add(X, -rise / 2, 0, 0.52, rise, 0.72, 0xb1ae9e);
              add(X, -rise - 0.63, 0, 0.77, 1.14, length + 0.05, 0x716e64);
            } else if (style === 2) {
              // twin steel portal girders and overhead crossheads
              for (const t of [-0.25, 0.25])
                add(X, -rise / 2, t, 0.32, rise, 0.1, 0x396272);
              add(X, -rise / 2, 0, 0.15, rise, 0.5, 0x396272);
              for (const level of [-0.48, -rise + 0.4])
                add(X, level, 0, 0.38, 0.72, length + 0.04, 0x396272);
              for (const t of [-1, 1])
                add(X, -1.03, t * 0.48, 0.22, 1.5, 0.22, gold, t * 0.76);
              add(0, -0.55, 0, w, 0.32, 0.42, iron);
            } else {
              add(X, -rise / 2, 0, 0.21, rise, 0.22, iron);
              add(
                X,
                -rise / 2,
                0,
                0.19,
                Math.hypot(rise, length),
                0.21,
                rust,
                (c % 2 ? 1 : -1) * Math.atan2(length, rise),
              );
            }
            add(X, 0.55, 0, 0.11, 1.12, 0.12, iron);
            for (const t of [0.55, 1.1])
              add(X, t, 0, 0.1, 0.085, length + 0.14, gold);
            add(X, -rise + 1, 0, 0.13, 0.13, length, gray);
          }
        },
      );
      break;
    }
    case "tower":
      return tower(...a);
    case "block":
      return block(...a);
    case "crane":
      return crane(...a);
    case "receive":
      block(x, y - 0.16, z, w, 0.32, 6, gray);
      block(x, y - 0.33, z + 3, w, 0.34, 0.18, gold);
      for (let i = 3; i < w; i += 7)
        block(x - w / 2 + i, y - 1, z, 0.21, 1.9, 5.5, iron);
      break;
    case "ramp":
      part(scene, x, y, z, w, h, d, floor, cube).rotation.x = c;
      break;
    case "deck": {
      const style =
        Math.abs(
          Math.imul(Math.round(x * 2 + z * 7 + y * 13) ^ seed, 2654435761) >>>
            8,
        ) % 5;
      return assembly("salvage" + style, x, y, z, h, (add) => {
        if (style === 0 || style === 3) {
          const cut = style === 0 ? 1.4 : -2.25;
          for (const [lo, hi] of [
            [-5.5, cut],
            [cut, 5.5],
          ])
            add(
              (lo + hi) / 2,
              0,
              0,
              hi - lo - 0.025,
              0.32,
              8,
              lo < -5 ? 0xb0ac9f : gray,
            );
          for (let i = -5; i <= 5; i++)
            add(i, 0.01, -4.16, 0.045, 0.045, 0.43, rust);
        } else {
          const wood = style === 1;
          for (let i = 0; i < 6; i++)
            add(-5 + i * 2, -0.055, 0, 0.18, 0.21, 8, wood ? 0x986739 : iron);
          for (let i = 0; i < 4; i++)
            for (let j = 0; j < 2; j++) {
              const X = -4.125 + i * 2.75,
                Z = -2 + j * 4;
              add(
                X,
                0.105,
                Z,
                2.735,
                0.11,
                3.99,
                wood
                  ? [0xc5a272, 0xd7b990, 0xb69a74][(i + j) % 3]
                  : style === 2
                    ? 0x69787c
                    : 0x9c6b50,
              );
              if (!wood)
                for (let k = -3; k <= 3; k++)
                  add(
                    X + k * 0.37,
                    0.17,
                    Z,
                    0.075,
                    0.035,
                    3.98,
                    style === 2 ? gray : rust,
                  );
            }
        }
      });
    }
    case "works": {
      const zinc = 0xb5b9b7,
        red = 0xb23d27;
      for (let level = 0; level < w; level++) {
        const open = level === w - 1 && h,
          ladder = level % 3 === 0;
        assembly("bay" + open + ladder, x, y + level * 3, z, 0, (add) => {
          for (const a of [-1, 1]) {
            for (const b of [-1, 1]) {
              const X = a * 1.96,
                Z = b * 0.81;
              add(X, 1.5, Z, 0.082, 3, 0.082, zinc);
              for (const Y of [0.17, 1.08, 2.89])
                add(X, Y, Z, 0.126, 0.105, 0.126, Y === 1.08 ? red : iron);
              add(X, 2.38, Z, 0.095, 0.22, 0.095, red);
            }
            for (const Y of [0.05, 1.05, 2.92])
              add(a * 1.96, Y, 0, 0.086, 0.086, 1.7, zinc);
            if (!open) {
              for (const Y of [0.58, 1.1])
                add(0, Y, a * 0.81, 4, 0.064, 0.064, zinc);
              add(0, 0.18, a * 0.79, 3.93, 0.2, 0.06, red);
              for (const b of [-1, 1])
                add(0, 1.48, a * 0.87, 4.78, 0.061, 0.061, zinc, 0, b * 0.619);
            }
          }
          if (!open)
            for (let k = -2; k <= 2; k++)
              add(0, 0.035, k * 0.306, 3.88, 0.092, 0.29, k % 2 ? gray : zinc);
          if (ladder) {
            for (const a of [-1, 1])
              add(-1.82, 1.5, a * 0.29, 0.064, 3, 0.064, zinc);
            for (let i = 1; i <= 9; i++)
              add(-1.82, i * 0.31, 0, 0.058, 0.048, 0.62, zinc);
          }
        });
      }
      break;
    }
    case "stock": {
      return assembly("stock" + w, x, y, z, 0, (add) => {
        for (const Z of [-2, 0, 2]) add(0, 0.09, Z, 1.54, 0.18, 0.25, 0x946846);
        for (let j = 0; j < 5; j++)
          for (let k = 0; k < 3; k++)
            add(
              (k - 1) * 0.48,
              0.27 + j * 0.17,
              -0.18 + sin(k + j) * 0.17,
              0.45,
              0.15,
              4.62 - k * 0.16,
              [0xbd9561, iron, rust][w],
            );
        for (const Z of [-1.65, 1.65]) add(0, 0.61, Z, 1.48, 0.9, 0.069, gold);
      });
      break;
    }
    case "leg":
      return assembly("crib" + w, x, y, z, 0, (add) => {
        for (let i = 0; i < 4; i++) {
          add(
            0.04 * sin(i),
            -0.42 + i * 0.28,
            0,
            1.44,
            0.273,
            0.89,
            w > 0 ? 0xa4a198 : 0xaf8454,
          );
          if (w > 0)
            for (const X of [-0.36, 0.36])
              for (const a of [-1, 1])
                add(X, -0.42 + i * 0.28, a * 0.447, 0.38, 0.138, 0.01, iron);
        }
      });
    case "pane": {
      let m = part(scene, x, y, z, w || 9, 4.8, 0.1, glass, cube);
      m.material = clear;
      return m;
    }
    case "car": {
      const o = group(),
        C = teams[x];
      part(o, 0, 0, 0, 1.96, 0.66, 4.25, C);
      part(o, 0, 0.53, 0.23, 1.63, 0.67, 2, black);
      part(o, 0, 0.89, 0.24, 1.56, 0.11, 1.72, C);
      part(o, 0, 0.64, 1.94, 2, 0.11, 0.4, iron);
      for (const s of [-1, 1]) {
        part(o, s * 0.66, 0.43, 1.94, 0.11, 0.42, 0.14, iron);
        part(o, s * 0.61, 0.1, 2.13, 0.65, 0.15, 0.058, 0xff3322);
        part(o, s * 0.61, 0.13, -2.13, 0.64, 0.14, 0.05, white);
        for (const k of [-1, 1]) {
          part(
            o,
            s * 0.97,
            -0.39,
            k * 1.5,
            0.87,
            0.39,
            0.87,
            black,
            tube,
          ).rotation.z = PI / 2;
          part(
            o,
            s * 1.18,
            -0.39,
            k * 1.5,
            0.44,
            0.05,
            0.44,
            gray,
            tube,
          ).rotation.z = PI / 2;
        }
      }
      return o;
    }
  }
}
steel(seed, draw).then((sim) => {
  for (let i = 0; i < 520; i++) {
    let x = (r() < 0.5 ? -1 : 1) * (184 + r() * 650),
      z = 300 - r() * 3600,
      h = 44 + r() ** 2 * 390,
      w = 26 + r() * 47;
    block(x, h / 2, z, w, h, w, 0x64798a);
    for (let j = 0; j < h; j += 9)
      block(x, j, z, w + 0.52, 1.5, w + 0.52, 0x87949b);
    block(x, h + 4, z, w * 0.51, 8, w * 0.69, gray);
  }
  block(0, -14, -1400, 4000, 1, 5000, gray);
  for (const { g, list } of batches.values()) {
    const m = new T.InstancedMesh(
      g,
      g === cast ? cement : g.attributes.color ? fitting : mat,
      list.length,
    );
    list.forEach(([matrix, color], i) => {
      m.setMatrixAt(i, list[i][2]?.matrix || matrix);
      m.setColorAt(i, color);
      const unit = list[i][2];
      if (unit)
        unit.userData.release = () => {
          m.setMatrixAt(i, new T.Matrix4().makeScale(0, 0, 0));
          m.instanceMatrix.needsUpdate = true;
          unit.add(new T.Mesh(g, fitting));
          scene.add(unit);
          delete unit.userData.release;
        };
    });
    m.receiveShadow = m.castShadow = true;
    scene.add(m);
  }
  batches.clear();
  const sky = new Sky();
  sky.scale.setScalar(1600);
  sky.material.uniforms.sunPosition.value.copy(sun.position).normalize();
  sky.material.fragmentShader = sky.material.fragmentShader.replace(
    "gl_FragColor = vec4( texColor, 1.0 );",
    `gl_FragColor=vec4(mix(vec3(.79,.845,.9),vec3(.09,.29,.63),smoothstep(0.,.87,direction.y))+.08*texColor/(texColor+1.),1.);`,
  );
  sky.material.uniforms.cloudCoverage.value = 0.12;
  sky.material.uniforms.turbidity.value = 4;
  scene.add(sky);
  const keys = new Set(),
    fly = observer(cam, renderer.domElement, keys);
  let follow = -1,
    run = true,
    slow = false,
    zone = 0;
  function visit(i) {
    follow = -1;
    zone = (i + 6) % 6;
    const row = sim.rows.find((b) => b.zone === zone);
    cam.position.set(-47, row.y + 29, row.z + 78);
    cam.lookAt(5, row.y + 1, row.z - 12);
  }
  let edgeIndex = 0,
    manual = false;
  function survey(index) {
    manual = false;
    follow = -1;
    const m = sim.machines[index % sim.machines.length],
      side = Math.sign(m.x);
    cam.position.set(side * 96, m.y + 8, m.z - 53);
    cam.lookAt(side * 61, m.y + 34, m.z + 4);
  }
  survey(0);
  onkeydown = (e) => {
    keys.add(e.code);
    if (e.repeat) return;
    if (["g", "h", "j"].includes(e.key)) {
      follow = -1;
      manual = false;
      const choices = sim.rows.filter((row) =>
          e.key === "g" ? row.garage : e.key === "h" ? row.drop : !row.lower,
        ),
        row = choices[edgeIndex++ % choices.length];
      if (e.key === "j") {
        cam.position.set(34, row.y - 3.8, row.z + 18);
        cam.lookAt(39, row.y - 4.4, row.z + 12);
      } else {
        cam.position.set(23, row.y - 3.6, row.z + 16);
        cam.lookAt(31, row.y - 8, row.z + 3);
      }
    }
    if (["c", "l", "k"].includes(e.key)) {
      manual = false;
      follow = -1;
      const lift = sim.lifts[e.key === "c" ? 1 : 0];
      cam.position.set(lift.X + 15, lift.y + 7, lift.Z - 24);
      cam.lookAt(lift.X, lift.y + (lift.crane ? 4 : -2), lift.Z - 6);
      if (e.key === "k") {
        const X = ((seed % 9) + 53) * (edgeIndex++ % 2 ? 1 : -1);
        cam.position.set(X + 5, 363, -4);
        cam.lookAt(X, 361, -11);
      }
    }
    if (e.key === "f") survey(edgeIndex++);
    if (e.key === "p") {
      follow = -1;
      manual = false;
      const { x, y, z } = sim.rows[edgeIndex++ % 21].plant;
      cam.position.set(x + 4, y + 2, z - 6);
      cam.lookAt(x - 4, y + 4, z + 1);
    }
    if (e.key === "b") {
      manual = false;
      follow = -1;
      const sites = sim.rows.filter((row) => row.pour),
        { x, y, z, side } = sites[edgeIndex++ % sites.length].pour;
      cam.position.set(x - side * 9, y + 5, z + 13);
      cam.lookAt(x, y + 0.25, z + 2);
    }
    if (e.code === "KeyV") {
      if (follow < 0) follow = 2;
      manual = !manual;
      return;
    }
    if ("0123456789[]".includes(e.key)) manual = false;
    if (e.key === "8" || e.key === "9") {
      const entries = sim.rows.filter((row) =>
        e.key === "8" ? row.hole : row.links.length,
      );
      const list = entries.flatMap((row) =>
        (e.key === "8" ? row.links.slice(0, 1) : row.links).map((link) => ({
          row,
          link,
        })),
      );
      const { row, link } = list[edgeIndex++ % list.length];
      follow = -1;
      if (e.key === "8") {
        cam.position.set(link.x + 2, row.y + 4.4, row.z + 9);
        cam.lookAt(link.x, row.y - 4, row.z - 10);
      } else {
        cam.position.set(link.x + 23, link.from + 4, row.z - 63);
        cam.lookAt(link.x, (link.from + link.to) / 2 - 2, row.z - 68);
      }
    }
    if (e.key === "7") {
      follow = -1;
      const row = sim.rows[edgeIndex++ % 20];
      cam.position.set(41, row.y + 8, row.z + 37);
      cam.lookAt(64, row.y + 6, row.z + 22);
    }
    if (e.key === "6") {
      follow = -1;
      const sites = sim.rows.filter((row) => !row.lower && row.launch.size);
      const choices = [
        ...sites[edgeIndex++ % sites.length].launch.values(),
      ].filter((o) => o.legs && abs(o.x) < 40);
      const d = choices[edgeIndex % choices.length];
      cam.position.set(d.x + 6, d.y + 3, d.z - 8);
      cam.lookAt(d.x, d.y + 0.6, d.z);
    }
    if (e.code === "Space") run = !run;
    if (e.key === "Enter") location.search = "?seed=" + seed;
    if (e.key === "t") slow = !slow;
    if (e.key === "r")
      location.search =
        "?seed=" + crypto.getRandomValues(new Uint32Array(1))[0];
    if ("012345".includes(e.key)) follow = Number(e.key) - 1;
    if (e.key === "[") visit(zone - 1);
    if (e.key === "]") visit(zone + 1);
    if (!manual && "wasdqe".includes(e.key)) follow = -1;
  };
  onkeyup = (e) => keys.delete(e.code);
  onblur = () => keys.clear();
  function sync(o, B) {
    o.userData.release?.();
    o.position.copy(B.translation());
    o.quaternion.copy(B.rotation());
  }
  let last = performance.now(),
    debt = 0;
  renderer.setAnimationLoop((now) => {
    let dt = Math.min(0.12, (now - last) / 1000);
    last = now;
    if (run) debt += dt * (slow ? 0.25 : 1);
    while (debt >= 1 / 60) {
      sim.step(
        manual
          ? {
              i: follow,
              gas: keys.has("KeyW") - keys.has("KeyS"),
              turn: keys.has("KeyD") - keys.has("KeyA"),
            }
          : null,
      );
      debt -= 1 / 60;
    }
    for (const c of [...sim.cars, ...sim.parts]) sync(c.display, c.B);
    for (const lift of sim.lifts) {
      const { deck, carriage, ropes, top } = lift.display;
      deck.position.copy(lift.B.translation());
      carriage.position.set(lift.X, top, deck.position.z);
      for (const { a, b, m } of ropes)
        line(
          m,
          carriage.position.clone().add(V(a * 3.86, 0, b * 1.96)),
          deck.position.clone().add(V(a * 3.89, 2, b * 4.5)),
        );
    }
    for (const {
      display: { cargo, trolley, ropes },
      B,
      A,
      y,
      z,
    } of sim.machines) {
      sync(cargo, B);
      trolley.position.set(A.translation().x, y + 67.4, z);
      ropes.forEach((m, i) =>
        line(
          m,
          trolley.position.clone().add(V(i - 0.5, 0, 0)),
          V(i ? 4 : -4, 0.75, 0)
            .applyQuaternion(cargo.quaternion)
            .add(cargo.position),
        ),
      );
    }
    if (follow >= 0) {
      let p = sim.cars[follow].display.position;
      cam.position.copy(p).add(V(-1, 2.2, 6));
      cam.lookAt(p.x, p.y, p.z - 6);
    } else cam.position.add(fly(dt).multiplyScalar(2));
    const pos = cam.position;
    sky.position.copy(pos);
    sky.material.uniforms.time.value = sim.time;
    sun.target.position.copy(pos);
    sun.position.copy(pos).add(V(-80, 115, 46));
    const row = sim.rows[Math.max(0, Math.min(20, Math.round(-pos.z / 140)))];
    document.querySelector("span").textContent =
      (manual
        ? "DRIVING 0" + (follow + 1)
        : districts[row.zone].toUpperCase()) +
      "　 /　 " +
      Math.round(pos.y) +
      " M　 ·　 " +
      seed;
    document.querySelector("aside").innerHTML =
      (run ? (slow ? "¼ SPEED" : "LIVE") : "PAUSED") +
      "　" +
      sim.time.toFixed(1) +
      " S<br>" +
      sim.cars
        .map(
          (c) =>
            `<span style="color:#${teams[c.i].toString(16)}">●</span>　0${c.i + 1}　${c.out ? "OUT" : c.finish ? c.finish.toFixed(1) + " S" : Math.round(3210 + c.B.translation().z) + " M"}`,
        )
        .join("<br>");
    renderer.render(scene, cam);
  });
});
