import { circuit } from "./circuit.js";
import { garage } from "./garage.js";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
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
light.shadow.bias = -0.00028;
light.target.position.set(14, 11, 22);
const sun = { value: V(-0.75, 0.67, -0.42).normalize() },
  clock = { value: rand() * 90 },
  wind = { value: 0.72 + rand() * 0.65 };
scene.fog = new T.FogExp2(0xb1c7d2, 0.00112);
const env = `uniform vec3 sun;uniform float time,wind;varying vec3 p;
float hash(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float n(vec2 p){vec2 a=floor(p),b=fract(p);b=b*b*(3.-2.*b);return mix(mix(hash(a),hash(a+vec2(1,0)),b.x),mix(hash(a+vec2(0,1)),hash(a+1.),b.x),b.y);}
vec3 sky(vec3 d){float h=max(.001,d.y),s=max(dot(d,sun),0.);vec3 c=mix(vec3(.65,.76,.83),vec3(.075,.235,.47),pow(h,.51));vec2 a=d.xz/(h+.06)*2.+time*.004;float f=0.;float k=.55;for(int i=0;i<6;i++){f+=n(a)*k;a=a*2.12+17.;k*=.5;}c=mix(c,vec3(.94,.94,.9),smoothstep(.49,.83,f)*smoothstep(.015,.14,h)*.79);return c+vec3(1.,.75,.42)*(.36*pow(s,12.)+5.*pow(s,1200.));}`;
const skyDome = new T.Mesh(
  new T.SphereGeometry(5100, 48, 24),
  new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: { sun, time: clock, wind },
    vertexShader:
      env +
      `void main(){p=position+cameraPosition;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader:
      env +
      `void main(){gl_FragColor=vec4(sky(normalize(p-cameraPosition)),1.);
#include <colorspace_fragment>
}`,
  }),
);
skyDome.frustumCulled = false;
skyDome.renderOrder = -2;
scene.add(skyDome);
// Disperse travelling waves around the prevailing wind. Fade frequencies below pixel scale.
const swell = `vec3 ocean(vec2 a,float footprint){
 vec3 wave=vec3(0.);float k=.113,amp=.46;
 for(int i=0;i<18;i++){
 float j=float(i);float angle=.64+sin(j*17.31)*(.41+.043*j);
 vec2 axis=vec2(cos(angle),sin(angle));float phase=dot(axis,a)*k-sqrt(9.81*k)*time+31.31*j;
 float weight=amp*(1.-smoothstep(.5,2.8,k*footprint));
 wave+=weight*vec3(sin(phase),axis*k*cos(phase));k*=1.47;amp*=.65;
 }return wave*wind;
}`;
const sea = new Reflector(new T.PlaneGeometry(2, 2, 420, 420), {
  textureWidth: 768,
  textureHeight: 512,
  multisample: 0,
  shader: {
    name: "Atlantic",
    uniforms: {
      time: clock,
      wind,
      sun,
      tDiffuse: { value: null },
      color: { value: null },
      textureMatrix: { value: null },
    },
    vertexShader:
      env +
      swell +
      `
uniform mat4 textureMatrix;varying vec4 reflection;
void main(){vec3 a=position;a.xy*=220.+3700.*pow(max(abs(a.x),abs(a.y)),5.);reflection=textureMatrix*vec4(a,1.);p=(modelMatrix*vec4(a,1.)).xyz;p.y+=ocean(p.xz,1.).x;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader:
      env +
      swell +
      `
uniform sampler2D tDiffuse;varying vec4 reflection;
void main(){vec3 eye=cameraPosition-p;float dist=length(eye);eye/=dist;
vec2 q=p.xz;float pixel=max(.012,dist*.0016);
vec3 wave=ocean(q,pixel);float chop=n(q*.085+time*.09);vec3 small=ocean(q.yx*1.64+chop*1.3,pixel*1.6);
vec3 N=normalize(vec3(-wave.y-.38*small.z,1.,-wave.z-.38*small.y));
vec3 reflected=reflect(-eye,N);float grazing=1.-max(0.,dot(eye,N));float fresnel=.025+.79*pow(grazing,4.6);
vec2 uv=reflection.xy/reflection.w+N.xz*vec2(.036,.085);vec3 mirror=texture2D(tDiffuse,clamp(uv,.002,.998)).rgb;
float border=min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y));vec3 horizon=sky(normalize(vec3(-eye.x,.018,-eye.z)));
mirror=mix(horizon,mirror,smoothstep(0.,.07,border));
float light=.52+.32*wave.x+.26*chop;vec3 water=mix(vec3(.004,.035,.067),vec3(.012,.155,.18),clamp(light,0.,1.));
float hull=max(abs(p.x)-19.*sqrt(clamp((p.z+166.)/95.,0.,1.)),abs(p.z)-165.);
water*=.53+.47*smoothstep(0.,12.,hull);vec3 col=mix(water,mirror,fresnel);
float shine=max(0.,dot(reflected,sun));col+=vec3(1.,.83,.61)*(pow(shine,480.)*1.75+pow(shine,48.)*.12);
float lace=n(q*.93+time*.24)+.48*n(q*3.2-time*.32);float foam=(1.-smoothstep(.15,3.7,hull))*smoothstep(.57,1.25,lace+wave.x*.25);
col=mix(col,vec3(.63,.78,.78),foam*.78);col=mix(col,horizon,1.-exp(-dist*dist*.0000018));gl_FragColor=vec4(col,1.);
#include <colorspace_fragment>
}`,
  },
});
Object.assign(sea.material.uniforms, { sun, time: clock, wind });
sea.rotation.x = -pi / 2;
sea.position.y = -19;
sea.frustumCulled = false;
scene.add(sea);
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
const edge = outline(0, 1),
  plan = new T.Shape(edge.map((p) => new T.Vector2(p.x, -p.z)));
for (const side of [-1, 1])
  plan.holes.push(
    new T.Path(
      [
        [-5.5, 60],
        [5.5, 60],
        [5.5, 110],
        [-5.5, 110],
      ].map(([x, z]) => new T.Vector2(x, z * side)),
    ),
  );
const deckGeo = new T.ShapeGeometry(plan).rotateX(-pi / 2),
  deck = new T.Mesh(deckGeo, mat(0x444b50));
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
const doors = [];
function rounded(w, h, r) {
  const a = w / 2,
    b = h / 2;
  const path = new T.Shape();
  path.moveTo(-a + r, -b);
  path.lineTo(a - r, -b);
  path.quadraticCurveTo(a, -b, a, -b + r);
  path.lineTo(a, b - r);
  path.quadraticCurveTo(a, b, a - r, b);
  path.lineTo(-a + r, b);
  path.quadraticCurveTo(-a, b, -a, b - r);
  path.lineTo(-a, -b + r);
  path.quadraticCurveTo(-a, -b, -a + r, -b);
  return path;
}
function frame(w, h, r, d, t) {
  const shape = rounded(w, h, r);
  shape.holes.push(rounded(w - 2 * t, h - 2 * t, r - t));
  return new T.ExtrudeGeometry(shape, {
    depth: d,
    bevelEnabled: false,
  }).rotateY(-pi / 2);
}
// Side bulkheads are continuous panels with cut-through openings, not door decals.
const corners = ring(0, 12, 32);
for (let i = 0; i < 8; i++) {
  if (i === 2 || i === 6) continue;
  const a = corners[i],
    b = corners[(i + 1) % 8];
  skin(paint, [
    [a, b],
    [a.clone().setY(9.8), b.clone().setY(9.8)],
  ]);
}
for (const s of [-1, 1]) {
  const x = X + s * 6,
    wall = new T.Shape([
      new T.Vector2(10.6, 0),
      new T.Vector2(39.4, 0),
      new T.Vector2(39.4, 9.8),
      new T.Vector2(10.6, 9.8),
    ]);
  for (const z of [14.5, 25, 33.7])
    for (const y of [1.18, 6.38]) {
      if (s < 0 && y > 6 && z === 25) continue;
      const hole = new T.Path(
        rounded(1.08, 2.12, 0.15)
          .getPoints()
          .map((q) => q.add(new T.Vector2(z, y))),
      );
      wall.holes.push(hole);
      put(frame(1.32, 2.34, 0.25, 0.21, 0.105), steel, x + 0.105, y, z);
      put(
        frame(1.13, 2.16, 0.17, 0.04, 0.04),
        black,
        x + s * 0.11 + 0.02,
        y,
        z,
      );
      const pivot = new T.Group();
      pivot.position.set(x + s * 0.17, y, z - 0.55);
      scene.add(pivot);
      doors.push({ pivot, s, x, y, z, open: false });
      function fit(g, m, a, b, c) {
        const o = new T.Mesh(g, m);
        o.position.set(s * a, b, c + 0.55);
        o.castShadow = o.receiveShadow = true;
        pivot.add(o);
        return o;
      }
      const face = rounded(1.12, 2.16, 0.16),
        port = new T.Path();
      port.absarc(0, 0.54, 0.168, 0, 2 * pi, true);
      face.holes.push(port);
      fit(
        new T.ExtrudeGeometry(face, {
          depth: 0.076,
          bevelThickness: 0.009,
          bevelSize: 0.01,
          bevelSegments: 3,
        })
          .translate(0, 0, -0.038)
          .rotateY(pi / 2),
        paint,
        0,
        0,
        0,
      );
      fit(frame(0.94, 1.97, 0.14, 0.04, 0.037), pale, 0.065 + s * 0.02, 0, 0);
      const disc = (r, h) =>
        new T.CylinderGeometry(r, r, h, 32).rotateZ(pi / 2);
      fit(disc(0.164, 0.012), glass, 0, 0.54, 0);
      fit(
        new T.TorusGeometry(0.184, 0.035, 12, 40).rotateY(pi / 2),
        steel,
        0.067,
        0.54,
        0,
      );
      for (let j = 0; j < 12; j++) {
        const a = (j * pi) / 6;
        fit(
          disc(0.013, 0.03),
          pale,
          0.095,
          0.54 + 0.184 * Math.sin(a),
          0.184 * Math.cos(a),
        );
      }
      for (const b of [-0.78, 0, 0.78]) {
        fit(
          new T.CylinderGeometry(0.048, 0.048, 0.22, 16),
          dark,
          0.035,
          b,
          -0.55,
        );
        fit(new T.BoxGeometry(0.065, 0.114, 0.29), steel, 0.067, b, -0.43);
        fit(new T.BoxGeometry(0.06, 0.05, 0.21), dark, 0.1, b, 0.51);
      }
      for (const b of [-0.72, -0.48, 0.23])
        fit(new T.BoxGeometry(0.042, 0.036, 0.83), steel, 0.056, b, 0);
      fit(
        new T.TorusGeometry(0.186, 0.017, 10, 36).rotateY(pi / 2),
        dark,
        0.175,
        -0.13,
        0.11,
      );
      fit(disc(0.045, 0.16), steel, 0.115, -0.13, 0.11);
      for (let k = 0; k < 3; k++)
        fit(
          new T.BoxGeometry(0.023, 0.365, 0.022).rotateX((k * pi) / 3),
          dark,
          0.17,
          -0.13,
          0.11,
        );
      // Recessed access bay and threshold.
      box(steel, x - s * 1.25, y - 1.1, z, 2.5, 0.085, 2.4);
      box(steel, x - s * 1.25, y + 1.19, z, 2.5, 0.09, 2.4);
      box(dark, x - s * 2.5, y, z, 0.1, 2.4, 2.4);
      for (const d of [-1, 1])
        box(steel, x - s * 1.25, y, z + d * 1.19, 2.5, 2.4, 0.09);
      box(pale, x - s * 2.42, y, z, 0.1, 0.86, 1.15);
      box(gold, x - s * 2.33, y + 0.24, z, 0.08, 0.1, 0.92);
    }
  put(
    new T.ExtrudeGeometry(wall, { depth: 0.1, bevelEnabled: false }).rotateY(
      -pi / 2,
    ),
    paint,
    x + (s < 0 ? 0.1 : 0),
    0,
    0,
  );
}
function nearest() {
  return doors.find((d) => cam.position.distanceTo(V(d.x, d.y, d.z)) < 4.5);
}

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
  for (const [index, z] of [18.8, 19.34, 27.6, 28.24, 34.97].entries()) {
    const R = index % 2 ? 0.086 : 0.132,
      offset = 0.39 + (index % 2) * 0.11,
      px = x + s * offset;
    const p = (y, a = offset) => V(x + s * a, y, z);
    const route = new T.CurvePath();
    const line = (a, b) => route.add(new T.LineCurve3(a, b));
    line(p(0.48, -0.1), p(0.48, offset - 0.28));
    route.add(
      new T.QuadraticBezierCurve3(p(0.48, offset - 0.28), p(0.48), p(0.76)),
    );
    line(p(0.76), p(14.75));
    route.add(
      new T.QuadraticBezierCurve3(p(14.75), p(15.1), p(15.1, offset - 0.35)),
    );
    line(p(15.1, offset - 0.35), p(15.1, -1));
    put(new T.TubeGeometry(route, 320, R, 20), index % 2 ? pale : steel);
    for (const y of [1.03, 2.05, 6.3, 11.42]) {
      for (const side of [-1, 1])
        rod(
          paint,
          p(y + 0.01 * side),
          p(y + 0.06 * side),
          R + 0.067,
          R + 0.067,
          24,
        );
      for (let k = 0; k < 8; k++) {
        const a = (k * pi) / 4,
          v = V((R + 0.039) * Math.cos(a), 0, (R + 0.039) * Math.sin(a));
        rod(dark, p(y - 0.085).add(v), p(y + 0.085).add(v), 0.014, 0.014, 6);
      }
    }
    for (const y of [2.54, 4.18, 7.3, 9.3, 12.4, 14.4]) {
      rod(dark, p(y - 0.036), p(y + 0.036), R + 0.018, R + 0.018, 20);
      box(steel, px - s * 0.36, y, z, 0.72, 0.088, 0.108);
    }
    if (index % 2 === 0) {
      put(new T.SphereGeometry(0.198, 20, 16), steel, px, 1.52, z);
      rod(dark, p(1.52), p(1.52, offset + 0.36), 0.039);
      const q = p(1.52, offset + 0.36);
      put(
        new T.TorusGeometry(0.197, 0.019, 10, 36).rotateY(pi / 2),
        red,
        ...q.toArray(),
      );
      for (let k = 0; k < 5; k++)
        rod(
          red,
          q,
          q
            .clone()
            .add(
              V(
                0,
                0.197 * Math.sin(k * pi * 0.4),
                0.197 * Math.cos(k * pi * 0.4),
              ),
            ),
          0.013,
        );
    }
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
// Swept corners keep sightlines continuous around both bridge wings.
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
// Cut metal numerals on island.
const seven = new T.Shape(
  [
    [0, 4],
    [2.4, 4],
    [2.4, 3.35],
    [1.05, 0],
    [0.34, 0],
    [1.72, 3.34],
    [0, 3.34],
  ].map((p) => new T.Vector2(...p)),
);
const eight = rounded(2.38, 4, 0.55);
for (const y of [-0.94, 0.94])
  eight.holes.push(
    new T.Path(
      rounded(1.12, 1.22, 0.28)
        .getPoints()
        .map((q) => q.add(new T.Vector2(0, y))),
    ),
  );
for (const [shape, u, v] of [
  [seven, -2.62, -2],
  [eight, 1.4, 0],
]) {
  const g = new T.ExtrudeGeometry(shape, {
    depth: 0.026,
    bevelEnabled: false,
  }).translate(u, v, 0);
  put(g.clone().rotateY(-pi / 2), pale, 18.965, 7.65, 23.45);
}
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
const bay = garage({
  scene,
  box,
  rod,
  steel,
  paint,
  dark,
  black,
  gold,
  pale,
  mat,
});
const track = circuit(scene, seed);
let racing = false;
function race() {
  racing = drive = bay.car.visible = true;
  walk = lower = false;
  speed = 0;
  heading = track.start(bay.car);
}
let drive = false,
  speed = 0,
  heading = 0,
  lower = false;
function toggleCar() {
  racing = false;
  drive = !drive;
  bay.car.visible = drive;
  walk = false;
  speed = heading = 0;
  if (drive) {
    const approach =
      Math.abs(cam.position.x) < 6 &&
      Math.abs(cam.position.z) > 110 &&
      Math.abs(cam.position.z) < 154;
    lower = !approach;
    bay.car.position.set(
      0,
      lower ? -7 : 0,
      lower ? 43 : Math.sign(cam.position.z) * 124,
    );
    if (approach && cam.position.z < 0) heading = Math.PI;
  }
}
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
  [15.45, 1.78, 23.8, 19, 1.58, 26.25],
  [2, -5.22, 33.5, 10, -4, 32],
  [0, 5, 121, 0, -4, 64],
];
let walk = false,
  day = 0;
function view(i) {
  racing = drive = bay.car.visible = false;
  lower = i === 6;
  walk = i === 2 || lower;
  cam.position.set(...views[i].slice(0, 3));
  cam.lookAt(...views[i].slice(3));
}
view(1);
document
  .querySelectorAll("button")
  .forEach(
    (b, i) =>
      (b.onclick = () => (i === 9 ? race() : i === 8 ? toggleCar() : view(i))),
  );
const keys = new Set();
onkeydown = (e) => {
  keys.add(e.code);
  if (e.repeat) return;
  if (/^Digit[1-8]$/.test(e.code)) view(+e.key - 1);
  if (e.code === "Digit9") race();
  const here = drive ? bay.car.position : cam.position;
  if (e.code === "KeyX" && here.y < 0) bay.dispatch(here);
  if (e.code === "KeyF" && here.y < 0) bay.toggle(here);
  if (e.code === "KeyF") {
    const d = nearest();
    if (d && (!walk || (cam.position.x - d.x) * d.s > 1.8)) d.open = !d.open;
  }
  if (e.code === "KeyV") toggleCar();
  if (e.code === "KeyG" && !drive) {
    walk = !walk;
    lower = cam.position.y < 0;
  }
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
  if (
    doors.some(
      (d) =>
        d.open &&
        Math.abs(d.pivot.rotation.y) > 1.32 &&
        d.y < 2 &&
        Math.abs(p.z - d.z) < 0.4 &&
        (p.x - d.x) * d.s > -2.18 &&
        (p.x - d.x) * d.s < 2.1,
    )
  )
    return true;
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
  for (const d of doors) {
    if (
      Math.abs(cam.position.z - d.z) < 0.45 &&
      Math.abs(cam.position.y - d.y) < 1.12 &&
      Math.abs(cam.position.x - d.x) < 0.48
    )
      d.open = true;
    d.pivot.rotation.y = T.MathUtils.damp(
      d.pivot.rotation.y,
      d.open ? d.s * 1.55 : 0,
      7,
      dt,
    );
  }
  rotors.forEach((o, i) => (o.rotation.y += dt * (0.45 + i * 0.3)));
  sun.value
    .set(-0.8, [0.67, 0.16, 1.4][day], [-0.45, 0.53, 0.28][day])
    .normalize();
  light.position.copy(light.target.position).addScaledVector(sun.value, 162);
  light.color.set(day === 1 ? 0xffb373 : 0xfff1dc);
  const axis = (a, b) =>
    Number(keys.has("Key" + a)) - Number(keys.has("Key" + b));
  const pos = drive ? bay.car.position : cam.position;
  let distance = 0;
  const step = V();
  if (drive) {
    const throttle = axis("W", "S");
    speed = T.MathUtils.clamp(speed + dt * throttle * 10, -9, 23);
    if (keys.has("Space"))
      speed = Math.sign(speed) * Math.max(0, Math.abs(speed) - dt * 26);
    else if (!throttle) speed = T.MathUtils.damp(speed, 0, 1.25, dt);
    heading += axis("A", "D") * dt * T.MathUtils.clamp(speed * 0.19, -1.4, 1.4);
    if (racing && track.waiting) speed = 0;
    distance = dt * speed;
    step.set(-Math.sin(heading) * distance, 0, -Math.cos(heading) * distance);
  } else {
    step.set(axis("D", "A"), 0, axis("S", "W")).applyQuaternion(cam.quaternion);
    step.y = walk ? 0 : step.y + axis("E", "Q");
    step
      .normalize()
      .multiplyScalar(dt * (walk ? 4 : 16) * (keys.has("ShiftLeft") ? 3 : 1));
  }
  if (!drive && !walk) pos.add(step);
  else {
    const margin = drive ? 1.25 : 0.32;
    function valid(q) {
      const z = Math.abs(q.z),
        x = Math.abs(q.x);
      if (lower && z < 60) {
        if (x > bay.limit(q) - margin || (z > 60 - margin && x > 5.4 - margin))
          return false;
        return !(
          Math.abs(x - 8) < margin + 0.44 &&
          Math.abs(q.z + 60 - 8 * Math.round((q.z + 60) / 8)) < margin + 0.44
        );
      }
      if (z >= 60 && z <= 110 && x < 5.5 + margin)
        return x <= 5.1 - margin && (lower || Math.abs(pos.z) >= 110);
      return (
        (!drive || !track.blocked(q)) &&
        safe(q) &&
        (!lower || z > 110) &&
        (!drive ||
          [V(1.35, 0, 0), V(-1.35, 0, 0), V(0, 0, 2.3), V(0, 0, -2.3)].every(
            (v) => safe(q.clone().add(v)),
          ))
      );
    }
    for (const k of ["x", "z"]) {
      const q = pos.clone();
      q[k] += step[k];
      if (valid(q)) {
        pos.copy(q);
        if (Math.abs(pos.z) > 110) lower = false;
        else if (Math.abs(pos.z) >= 60 && Math.abs(pos.x) < 5.5) lower = true;
      } else if (drive && Math.abs(step[k]) > 0.001) speed = 0;
    }
    pos.y = (lower ? bay.grade(pos.z) : 0) + (drive ? 0 : 1.78);
    if (drive) {
      const slope = lower && Math.abs(pos.z) > 60 ? Math.sign(pos.z) * 0.14 : 0;
      bay.car.rotation.set(-Math.atan(slope), heading, 0, "XYZ");
      cam.position
        .copy(pos)
        .add(V(0, 2.94, 7).applyAxisAngle(V(0, 1, 0), heading));
      cam.lookAt(
        pos.clone().add(V(0, 0.8, -3.5).applyAxisAngle(V(0, 1, 0), heading)),
      );
    }
  }
  cam.position.y = Math.max(-16, cam.position.y);
  bay.step(dt, pos, track.path);
  bay.update(cam.position, distance);
  const timing = track.update(dt, pos, racing);
  document.querySelector("#info").textContent =
    `${timing} ${pos.y < 0 ? bay.status(pos) : ""} ${drive ? Math.round(Math.abs(speed) * 3.6) + " KM/H" : walk ? (lower ? "GARAGE" : "ON DECK") : "FREE FLIGHT"}　 /　 ${Math.round(cam.position.y + 19)} M　 ·　 SEED ${seed}`;
  renderer.render(scene, cam);
});
