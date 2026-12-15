import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { createRng } from "./rock2/SpatialNoise3D.js";
const seed =
    +new URLSearchParams(location.search).get("seed") ||
    crypto.getRandomValues(new Uint32Array(1))[0],
  rand = createRng(seed).float,
  V = (...a) => new T.Vector3(...a),
  pi = Math.PI;
const scene = new T.Scene(),
  cam = new T.PerspectiveCamera(54, 1, 0.09, 6500),
  renderer = new T.WebGLRenderer({ antialias: true });
document.body.append(renderer.domElement);
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
cam.rotation.order = "YXZ";
onresize = () => {
  cam.aspect = innerWidth / innerHeight;
  cam.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
};
onresize();
const light = new T.DirectionalLight(0xffefd6, 2.45),
  skyLight = new T.HemisphereLight(0xe4f2ff, 0x8995a5, 1.43);
scene.add(light, light.target, skyLight);
light.castShadow = true;
light.shadow.mapSize.set(2048, 2048);
Object.assign(light.shadow.camera, {
  left: -60,
  right: 60,
  top: 60,
  bottom: -60,
  near: 1,
  far: 380,
});
light.shadow.normalBias = 0.022;
light.shadow.bias = -0.00012;
light.target.position.set(14, 11, 22);
const sun = { value: V(-0.75, 0.67, -0.42).normalize() },
  clock = { value: rand() * 90 },
  wind = { value: 0.72 + rand() * 0.65 };
scene.fog = new T.FogExp2(0xb1c7d2, 0.00112);
const env = `uniform vec3 sun;uniform float time,wind;varying vec3 p;
float hash(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float n(vec2 p){vec2 a=floor(p),b=fract(p);b=b*b*(3.-2.*b);return mix(mix(hash(a),hash(a+vec2(1,0)),b.x),mix(hash(a+vec2(0,1)),hash(a+1.),b.x),b.y);}
vec3 sky(vec3 d){float h=max(.001,d.y),s=max(dot(d,sun),0.);vec3 c=mix(vec3(.65,.76,.83),vec3(.075,.235,.47),pow(h,.51));vec2 a=d.xz/(h+.06)*2.+time*.004;float f=0.;float k=.55;for(int i=0;i<6;i++){f+=n(a)*k;a=a*2.12+17.;k*=.5;}c=mix(c,vec3(.94,.94,.9),smoothstep(.49,.83,f)*smoothstep(.015,.14,h)*.79);return c+vec3(1.,.75,.42)*(.36*pow(s,12.)+5.*pow(s,1200.));}`;
for (const sea of [false, true]) {
  const wave = `vec3 swell(vec2 a){vec3 w=vec3(0);vec2 d=vec2(.8,.6);float k=.28,b=.44;for(int i=0;i<12;i++){float t=dot(a,d)*k-time*sqrt(9.81*k);w+=b*vec3(sin(t),d*k*cos(t));d=mat2(.36,.933,-.933,.36)*d;k*=1.62;b*=.56;}return w*wind;}`;
  const obj = new T.Mesh(
    sea
      ? new T.PlaneGeometry(2, 2, 390, 390).rotateX(-pi / 2)
      : new T.SphereGeometry(5000, 48, 24),
    new T.ShaderMaterial({
      side: T.DoubleSide,
      uniforms: { sun, time: clock, wind },
      vertexShader:
        env +
        wave +
        `void main(){p=position;${sea ? "p.xz*=380.+3100.*pow(max(abs(p.x),abs(p.z)),6.);p.y=-19.+swell(p.xz).x;" : "p+=cameraPosition;"}gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader:
        env +
        wave +
        `void main(){vec3 d=normalize(p-cameraPosition);vec3 c=sky(d);${sea ? `vec2 uv=p.xz;uv+=vec2(n(uv*.034),n(uv*.028+24.))*10.+vec2(n(uv*.27),n(uv*.36+17.))*.67;vec3 w=swell(uv);vec3 N=normalize(vec3(-w.y,1.,-w.z));vec3 r=reflect(d,N);float f=pow(1.-clamp(dot(-d,N),0.,1.),4.);c=mix(vec3(.012,.091,.13)*(1.+w.x*.24),sky(r),.12+.78*f)+pow(max(0.,dot(r,sun)),240.)*2.;c=mix(c,sky(d),smoothstep(150.,1800.,distance(p,cameraPosition)));` : ""}gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
}`,
    }),
  );
  obj.frustumCulled = false;
  scene.add(obj);
}
const mat = (color, extra = {}) =>
    new T.MeshStandardMaterial({
      color,
      roughness: 0.69,
      side: T.DoubleSide,
      ...extra,
    }),
  paint = mat(0x98a5ad),
  pale = mat(0xc2cbd0),
  steel = mat(0x657580),
  dark = mat(0x303c45),
  black = mat(0x17242a),
  red = mat(0xae4526),
  gold = mat(0xe9ac39),
  glass = mat(0x183643, { roughness: 0.16, metalness: 0.34 });
const batches = new Map();
function put(g, m, x = 0, y = 0, z = 0) {
  if (!batches.has(m)) batches.set(m, []);
  g.translate(x, y, z);
  if (g.index) g = g.toNonIndexed();
  g.deleteAttribute("uv");
  g.computeVertexNormals();
  batches.get(m).push(g);
}
function box(m, x, y, z, w, h, d) {
  put(new T.BoxGeometry(w, h, d), m, x, y, z);
}
function rod(m, a, b, r = 0.04, r2 = r, sides = 8) {
  const dir = b.clone().sub(a),
    g = new T.CylinderGeometry(r2, r, dir.length(), sides);
  g.applyQuaternion(
    new T.Quaternion().setFromUnitVectors(V(0, 1, 0), dir.normalize()),
  );
  put(g, m, ...a.clone().lerp(b, 0.5).toArray());
}
function skin(m, rows) {
  const v = [];
  for (let j = 1; j < rows.length; j++)
    for (let i = 0; i < rows[j].length; i++) {
      const k = (i + 1) % rows[j].length,
        a = rows[j - 1],
        b = rows[j];
      for (const p of [a[i], a[k], b[k], a[i], b[k], b[i]])
        v.push(...p.toArray());
    }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(v, 3));
  put(g, m);
}
function rails(a, b, h = 1) {
  const count = Math.ceil(a.distanceTo(b) / 1.55);
  for (let i = 0; i <= count; i++) {
    const q = a.clone().lerp(b, i / count);
    rod(steel, q, q.clone().add(V(0, h, 0)), 0.029);
  }
  for (const k of [0.46, 1]) {
    const v = V(0, h * k, 0);
    rod(pale, a.clone().add(v), b.clone().add(v), 0.027);
  }
}
const stations = [
  [-165, -16, 16],
  [-146, -21, 21],
  [-102, -24, 27],
  [-85, -35, 34],
  [-57, -36, 34],
  [-43, -31, 34],
  [-20, -34, 34],
  [25, -39, 34],
  [60, -40, 34],
  [76, -35, 34],
  [121, -32, 31],
  [153, -30, 28],
  [165, -25, 24],
];
function outline(y, f) {
  return [
    ...stations.map(([z, x]) => V(x * f, y, z)),
    ...stations
      .slice()
      .reverse()
      .map(([z, , x]) => V(x * f, y, z)),
  ];
}
function hull(y, w) {
  return outline(y, 1).map((p) =>
    V(
      Math.sign(p.x) *
        w *
        Math.sqrt(Math.min(1, (p.z + 166) / 95)) *
        (p.z > 120 ? 1 - (p.z - 120) * 0.004 : 1),
      y,
      p.z,
    ),
  );
}
skin(steel, [hull(-25, 17), hull(-12, 21), hull(-5, 23), outline(-1.7, 0.98)]);
skin(dark, [hull(-21, 19), hull(-17, 20)]);
skin(paint, [outline(-1.7, 0.98), outline(0, 1)]);
function canvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c.getContext("2d");
}
function texture(c) {
  const t = new T.CanvasTexture(c.canvas);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
const ctx = canvas(1024, 4096);
ctx.fillStyle = "#444b50";
ctx.fillRect(0, 0, 1024, 4096);
for (let i = 0; i < 170000; i++) {
  ctx.fillStyle = rand() < 0.5 ? "#ffffff09" : "#00000012";
  ctx.fillRect(rand() * 1024, rand() * 4096, rand() * 4, rand() * 9);
}
ctx.scale(1024 / 84, 4096 / 330);
ctx.translate(42, 165);
function stripe(x, z, X, Z, w, c = "#d2d0be", dash = []) {
  ctx.strokeStyle = c;
  ctx.lineWidth = w;
  ctx.setLineDash(dash);
  ctx.beginPath();
  ctx.moveTo(x, z);
  ctx.lineTo(X, Z);
  ctx.stroke();
}
for (let z = -162; z < 165; z += 3.6)
  for (let x = -40; x < 37; x += 3.6) {
    ctx.fillStyle = "#242e35";
    ctx.beginPath();
    ctx.arc(x, z, 0.104, 0, 7);
    ctx.fill();
  }
for (const s of [-1, 1]) {
  for (let i = 1; i < stations.length; i++) {
    const [z, l, r] = stations[i - 1],
      [Z, L, R] = stations[i];
    const a = s < 0 ? l : r,
      b = s < 0 ? L : R;
    stripe(a - s * 1.35, z, b - s * 1.35, Z, 0.24);
    stripe(a - s * 2, z, b - s * 2, Z, 0.18, "#bb6746", [0.8, 0.55]);
  }
  stripe(-24 + s * 11, -78, 6 + s * 11, 165, 0.31);
  stripe(s * 7, -163, s * 7, -6, 0.48, "#222c31");
  stripe(s * 7 + 0.5, -163, s * 7 + 0.5, -6, 0.12);
}
stripe(-24, -78, 6, 165, 0.52, "#deb24e", [4, 2]);
stripe(0, -165, 0, -5, 0.26, "#ede5cd", [5, 3]);
ctx.fillStyle = "#d1d1c3";
ctx.font = "bold 13px sans-serif";
ctx.fillText("78", -7, -139);
const edge = outline(0, 1),
  deckGeo = new T.ShapeGeometry(
    new T.Shape(edge.map((p) => new T.Vector2(p.x, -p.z))),
  ).rotateX(-pi / 2),
  uv = deckGeo.attributes.uv;
for (let i = 0; i < uv.count; i++)
  uv.setXY(i, uv.getX(i) / 84 + 0.5, uv.getY(i) / 330 + 0.5);
const deck = new T.Mesh(deckGeo, mat(0xffffff, { map: texture(ctx) }));
deck.receiveShadow = true;
scene.add(deck);
for (let i = 0; i < edge.length; i++) {
  const a = edge[i],
    b = edge[(i + 1) % edge.length],
    v = b.clone().sub(a).normalize(),
    out = V(-v.z, 0, v.x).multiplyScalar(1.24);
  const A = a.clone().add(out).setY(-1.1),
    B = b.clone().add(out).setY(-1.1);
  rails(A, B, 0.93);
  rod(steel, A, B, 0.16);
  for (let j = 0; j < a.distanceTo(b); j += 3) {
    const q = A.clone().addScaledVector(v, j);
    rod(steel, q, q.clone().sub(out).setY(-1.6), 0.13);
  }
}
// Island: faceted bridge wings and outboard galleries, metres above deck.
const X = 25,
  Z = 25;
function ring(y, w, d, c = 1.6, z = Z, x = X) {
  w /= 2;
  d /= 2;
  return [
    [-w + c, -d],
    [w - c, -d],
    [w, -d + c],
    [w, d - c],
    [w - c, d],
    [-w + c, d],
    [-w, d - c],
    [-w, -d + c],
  ].map(([a, b]) => V(x + a, y, z + b));
}
function slab(y, w, d, h, m, z = Z, x = X, c = 1.6) {
  const a = ring(y, w, d, c, z, x);
  skin(m, [a, ring(y + h, w, d, c, z, x)]);
  const g = new T.ShapeGeometry(
    new T.Shape(a.map((p) => new T.Vector2(p.x, -p.z))),
  ).rotateX(-pi / 2);
  put(g, m, 0, y + h);
  put(g.clone(), m, 0, -h);
}
function gallery(y, w, d, z = Z, x = X) {
  slab(y - 0.27, w, d, 0.27, steel, z, x);
  const points = ring(y, w, d, 1.6, z, x);
  points.forEach((a, i) => {
    const b = points[(i + 1) % 8];
    rails(a, b);
    for (let j = 0; j < a.distanceTo(b); j += 2.6) {
      const q = a.clone().lerp(b, j / a.distanceTo(b));
      rod(
        steel,
        q,
        q
          .clone()
          .lerp(V(x, y, z), 0.26)
          .setY(y - 1.85),
        0.105,
      );
    }
  });
}
slab(0, 12, 32, 9.8, paint);
skin(paint, [ring(9.8, 12, 32), ring(17, 10, 28)]);
slab(16.9, 10, 28, 3, paint);
gallery(5.2, 14.5, 34);
gallery(10.1, 15, 34);
gallery(16.2, 14.7, 32);
for (const s of [-1, 1]) {
  const x = X + s * 6;
  for (const z of [12, 17, 22, 30, 36, 38]) {
    box(steel, x, 2.25, z, 0.22, 4.5, 0.13);
    for (let j = 0; j < 3; j++) {
      if (s < 0 && j === 1 && z === 22) continue;
      const y = 1.9 + j * 5.15;
      box(dark, x - s * (j === 2 ? 0.4 : 0), y, z, 0.24, 1.65, 1.36);
      for (let k = 0; k < 12; k++)
        box(
          paint,
          x + s * (j === 2 ? -0.25 : 0.14),
          y - 0.72 + k * 0.13,
          z,
          0.13,
          0.056,
          1.29,
        );
    }
  }
  for (const z of [14.5, 25, 33.7])
    for (const y of [1.18, 6.4]) {
      if (s < 0 && y > 6 && z === 25) continue;
      box(steel, x + s * 0.1, y, z, 0.25, 2.22, 1.18);
      box(pale, x + s * 0.25, y, z, 0.08, 2.04, 1);
      rod(black, V(x, y + 0.51, z), V(x + s * 0.32, y + 0.51, z), 0.2, 0.2, 20);
      for (const a of [-1, 1])
        for (let k = 0; k < 3; k++)
          box(
            dark,
            x + s * 0.32,
            y - 0.75 + k * 0.65,
            z + a * 0.47,
            0.12,
            0.11,
            0.17,
          );
    }
  for (const z of [18.8, 19.26, 27.6, 28.2, 34.8]) {
    rod(steel, V(x + s * 0.28, 0.2, z), V(x + s * 0.28, 15.8, z), 0.118);
    for (let y = 1; y < 16; y += 1.9)
      rod(pale, V(x + s * 0.28, y, z), V(x + s * 0.28, y + 0.11, z), 0.16);
  }
  for (const z of [16, 32]) {
    for (const a of [-0.34, 0.34])
      rod(pale, V(x + s * 1.1, 0.2, z + a), V(x + s * 1.1, 16.9, z + a), 0.043);
    for (let y = 0.3; y < 16.9; y += 0.31)
      rod(
        steel,
        V(x + s * 1.1, y, z - 0.34),
        V(x + s * 1.1, y, z + 0.34),
        0.036,
      );
  }
}
function bridge(y, w, d, z, x) {
  slab(y, w, d, 1.14, paint, z, x);
  const lo = ring(y + 1.14, w, d, 1.6, z, x),
    hi = ring(y + 3.18, w + 1.12, d + 1.12, 1.6, z, x);
  skin(glass, [lo, hi]);
  slab(y + 3.18, w + 1.6, d + 1.6, 0.31, pale, z, x);
  slab(y + 3.49, w + 0.9, d + 0.9, 0.17, steel, z, x);
  lo.forEach((a, i) => {
    const k = (i + 1) % 8,
      b = lo[k],
      n = Math.ceil(a.distanceTo(b) / 1.48);
    rod(dark, a, b, 0.088);
    for (let j = 0; j < n; j++) {
      const A = a.clone().lerp(b, j / n),
        B = hi[i].clone().lerp(hi[k], j / n);
      rod(pale, A, B, j === 0 ? 0.13 : 0.068);
      const mid = A.clone().lerp(B, 0.84);
      rod(
        dark,
        mid,
        mid
          .clone()
          .lerp(b, 0.65 / n)
          .setY(y + 1.36),
        0.021,
      );
    }
  });
}
bridge(17.1, 17, 17, 18, 23.6);
gallery(21.1, 19.8, 19, 18, 23.6);
bridge(21.1, 15, 16, 18, 23.6);
bridge(17.1, 14, 10, 34, 24.6);
gallery(21, 15, 11, 34, 24.6);
slab(20.8, 8, 7.5, 5, paint, 31);
slab(25.8, 8.6, 8, 0.42, dark, 31);
for (const z of [29.4, 32.6]) {
  rod(steel, V(25, 25.8, z), V(25, 27.5, z), 1.54, 1.68, 32);
  rod(black, V(25, 27.51, z), V(25, 27.55, z), 1.52, 1.52, 32);
}
const id = canvas(512, 320);
id.font = "bold 297px Arial";
id.fillStyle = "#25303a";
id.fillText("78", 94, 276);
id.fillStyle = "#eeeadd";
id.fillText("78", 83, 265);
const num = new T.Mesh(
  new T.PlaneGeometry(8.5, 5.3),
  new T.MeshStandardMaterial({ map: texture(id), transparent: true }),
);
num.rotation.y = -pi / 2;
num.position.set(18.86, 7.63, 23);
scene.add(num);
for (const z of [18, 35])
  for (const s of [-1, 1]) {
    const x = 25 + s * (z === 18 ? 7.3 : 5.2),
      y = z === 18 ? 24.8 : 21;
    rod(paint, V(x, y, z), V(x, y + 1.35, z), 0.7, 0.57);
    put(new T.SphereGeometry(1.17, 32, 24), pale, x, y + 2.05, z);
    rod(steel, V(x, y, z - 2), V(x, y + 7, z - 2), 0.092, 0.033);
  }
const rotors = [];
for (const [z, start, h, r] of [
  [21, 24.7, 21, 2.6],
  [36, 21, 14, 1.55],
]) {
  const p = (i, j) =>
    V(
      25 + Math.sign(Math.cos(((i + 0.5) * pi) / 2)) * r * (1 - j * 0.11),
      start + (h * j) / 7,
      z + Math.sign(Math.sin(((i + 0.5) * pi) / 2)) * r * (1 - j * 0.11),
    );
  for (let j = 0; j < 7; j++)
    for (let i = 0; i < 4; i++) {
      const a = p(i, j);
      rod(steel, a, p(i, j + 1), 0.15, 0.116);
      rod(paint, a, p(i + 1, j + 1), 0.067);
      rod(steel, a, p(i + 1, j), 0.09);
      rod(paint, p(i + 1, j), p(i, j + 1), 0.062);
    }
  for (const j of [2, 4, 6]) {
    const y = start + (h * j) / 7;
    gallery(y, 8 - j * 0.35, 5, z);
    for (const s of [-1, 1]) {
      rod(steel, V(25, y, z), V(25 + s * 6, y, z), 0.14, 0.08);
      rod(steel, V(25, y - 2, z), V(25 + s * 5, y, z), 0.08);
      for (let l = 0; l < 3; l++) {
        const x = 25 + s * (4.5 + l * 0.75);
        rod(pale, V(x, y, z), V(x, y + 1 + rand() * 3, z), 0.052, 0.018);
      }
    }
  }
  rod(paint, V(25, start, z), V(25, start + h + 3, z), 0.53, 0.22);
  const rotor = new T.Group();
  rotor.position.set(25, start + h + 0.6, z);
  scene.add(rotor);
  rotors.push(rotor);
  for (let i = -8; i <= 8; i++) {
    const o = new T.Mesh(
      new T.BoxGeometry(0.36, 1.04, 0.23),
      i % 4 === 0 ? steel : pale,
    );
    o.position.x = i * 0.39;
    rotor.add(o);
  }
  rod(red, V(25, start + h + 3, z), V(25, start + h + 3.36, z), 0.115);
}
// Forward service facade, raised seams and conduit runs beneath the overhang.
for (const y of [0, 5.2, 10.1]) {
  const z = 9 - (y > 10 ? -0.58 : 0);
  for (let i = -3; i <= 3; i++) {
    const x = X + i * 1.12;
    box(steel, x, y + 2.36, z, 0.041, 4.68, 0.08);
    if (y < 10) {
      box(black, x, y + 3.52, z - 0.07, 0.82, 0.59, 0.14);
      box(pale, x, y + 3.9, z - 0.16, 0.99, 0.065, 0.37);
      box(steel, x, y + 3.52, z - 0.16, 0.038, 0.6, 0.08);
    }
  }
  for (const k of [-1, 1]) {
    box(steel, X + k * 2.8, y + 1.53, z - 0.18, 1.52, 1.53, 0.31);
    for (let i = 0; i < 10; i++)
      box(pale, X + k * 2.8, y + 0.91 + i * 0.138, z - 0.36, 1.41, 0.064, 0.11);
  }
  for (let i = 0; i < 3; i++)
    rod(
      paint,
      V(21, y + 0.4 + i * 0.16, z - 0.18),
      V(29, y + 0.4 + i * 0.16, z - 0.18),
      0.058,
    );
  box(dark, 25, y + 1.6, z - 0.21, 1.38, 1.75, 0.18);
  box(paint, 25, y + 1.6, z - 0.34, 1.22, 1.6, 0.12);
  box(gold, 25, y + 2.04, z - 0.42, 0.42, 0.22, 0.045);
}
for (const z of [11, 18, 25, 32, 39])
  for (const y of [5.2, 10.1, 16.2]) {
    const x = 17.6;
    box(steel, x, y + 0.92, z, 0.22, 0.25, 0.34);
    box(pale, x - 0.12, y + 0.94, z, 0.056, 0.18, 0.3);
  }
for (const s of [-1, 1]) {
  for (const y of [4.76, 9.62, 15.86])
    for (let k = 0; k < 3; k++)
      rod(
        steel,
        V(X + s * (6.55 + k * 0.16), y, 10),
        V(X + s * (6.55 + k * 0.16), y, 40),
        0.062,
      );
  // Outboard catwalks with flotation canisters and diagonal brackets.
  for (let i = 1; i < stations.length; i++) {
    const a = stations[i - 1],
      b = stations[i],
      idx = s === 1 ? 2 : 1;
    const start = V(a[idx], -1.22, a[0]),
      end = V(b[idx], -1.22, b[0]);
    const length = start.distanceTo(end),
      dir = end.clone().sub(start).normalize();
    const out = V(dir.z, 0, -dir.x).multiplyScalar(s);
    const A = start.clone().addScaledVector(out, 1.28),
      B = end.clone().addScaledVector(out, 1.28);
    skin(steel, [
      [start, end],
      [A, B],
    ]);
    for (let d = 1; d < length - 1; d += 3.5) {
      const p = start.clone().addScaledVector(dir, d);
      rod(steel, p, p.clone().addScaledVector(out, -3.4).setY(-3.58), 0.19);
      if (i > 2 && d % 25 < 16) {
        const q = p.clone().addScaledVector(out, 0.34).setY(-1.96);
        rod(pale, q, q.clone().addScaledVector(dir, 2.07), 0.36, 0.36, 16);
        for (const f of [0.3, 1.72])
          rod(
            dark,
            q.clone().addScaledVector(dir, f),
            q.clone().addScaledVector(dir, f + 0.12),
            0.38,
            0.38,
            16,
          );
      }
    }
  }
}
// Subtle irregular paint fading in world space, shared across adjoining panels.
for (const m of [paint, steel, pale])
  m.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "varying vec3 surface;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nsurface=position;",
      );
    shader.fragmentShader =
      "varying vec3 surface;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
 vec2 st=vec2(surface.x+surface.z,surface.y);float wear=.5+.5*sin(st.x*5.8+sin(st.y*1.2)+sin(st.x*17.1));float streak=pow(wear,5.)*max(0.,cos(st.y*1.34+sin(st.x)));
 diffuseColor.rgb*=.98-.115*streak+.017*sin(st.y*69.+st.x*112.);`,
      );
  };

for (const [m, gs] of batches) {
  const o = new T.Mesh(mergeGeometries(gs), m);
  o.castShadow = o.receiveShadow = true;
  scene.add(o);
}
batches.clear();
const views = [
  [-28, 29, -19, 24, 18, 23],
  [-174, 106, -220, 0, 0, 0],
  [-6, 1.8, -32, 23, 12, 21],
  [3, 23, 3, 22, 21, 17],
  [-88, 48, 249, 0, 1, 40],
];
let walk = false,
  day = 0;
function view(i) {
  walk = i === 2;
  cam.position.set(...views[i].slice(0, 3));
  cam.lookAt(...views[i].slice(3));
}
view(0);
document
  .querySelectorAll("button")
  .forEach((b, i) => (b.onclick = () => view(i)));
const keys = new Set();
onkeydown = (e) => {
  keys.add(e.code);
  if (e.repeat) return;
  if (/^Digit[1-5]$/.test(e.code)) view(+e.key - 1);
  if (e.code === "KeyG") walk = !walk;
  if (e.code === "KeyT") day = (day + 1) % 3;
  if (e.code === "KeyR")
    location.search = "?seed=" + crypto.getRandomValues(new Uint32Array(1))[0];
};
onkeyup = (e) => keys.delete(e.code);
onblur = () => keys.clear();
renderer.domElement.onpointermove = (e) => {
  if (e.buttons) {
    cam.rotation.y -= e.movementX * 0.003;
    cam.rotation.x = T.MathUtils.clamp(
      cam.rotation.x - e.movementY * 0.003,
      -1.55,
      1.55,
    );
  }
};
function safe(p) {
  const i = stations.findIndex((s) => s[0] >= p.z);
  if (i < 1) return false;
  const a = stations[i - 1],
    b = stations[i],
    at = (k) => T.MathUtils.lerp(a[k], b[k], (p.z - a[0]) / (b[0] - a[0]));
  return (
    p.x > at(1) + 0.4 &&
    p.x < at(2) - 0.4 &&
    !(p.x > 17.2 && p.x < 32.8 && p.z > 8 && p.z < 42)
  );
}
let last = performance.now();
renderer.setAnimationLoop((now) => {
  const dt = Math.min(0.07, (now - last) / 1000);
  last = now;
  clock.value += dt;
  rotors.forEach((o, i) => (o.rotation.y += dt * (0.45 + i * 0.3)));
  sun.value
    .set(-0.8, [0.67, 0.16, 1.4][day], [-0.45, 0.53, 0.28][day])
    .normalize();
  light.position.copy(light.target.position).addScaledVector(sun.value, 162);
  light.color.set(day === 1 ? 0xffb373 : 0xfff1dc);
  const axis = (a, b) =>
    Number(keys.has("Key" + a)) - Number(keys.has("Key" + b));
  const step = V(axis("D", "A"), 0, axis("S", "W")).applyQuaternion(
    cam.quaternion,
  );
  step.y = walk ? 0 : step.y + axis("E", "Q");
  step
    .normalize()
    .multiplyScalar(dt * (walk ? 4 : 16) * (keys.has("ShiftLeft") ? 3 : 1));
  if (walk && !safe(cam.position)) view(2);
  for (const k of ["x", "y", "z"]) {
    const q = cam.position.clone();
    q[k] += step[k];
    if (!walk || safe(q)) cam.position.copy(q);
  }
  cam.position.y = walk ? 1.78 : Math.max(-16, cam.position.y);
  document.querySelector("#info").textContent =
    `${walk ? "ON DECK" : "FREE FLIGHT"}　 /　 ${Math.round(cam.position.y + 19)} M　 ·　 SEED ${seed}`;
  renderer.render(scene, cam);
});
