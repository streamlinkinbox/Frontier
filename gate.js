import { storm } from "./gate-storm.js";
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

import { span, dt, length, ds, count, laneX } from "./suspension.js";
const v = (...a) => new T.Vector3(...a),
  sea = [
    [0.052, 0.028, 4.2, 0.8],
    [-0.036, 0.079, 2.8, 0.92],
    [0.12, 0.09, 1.2, 1.34],
    [0.26, 0.22, 0.62, 1.86],
  ];
import { observer } from "./observer.js";
import { createRng } from "./rock2/SpatialNoise3D.js";
const { PI, sin, cos, min, max, abs } = Math,
  seed =
    +new URLSearchParams(location.search).get("seed") ||
    crypto.getRandomValues(new Uint32Array(1))[0],
  r = createRng(seed ^ 177).float,
  scene = new T.Scene(),
  cam = new T.PerspectiveCamera(65, 1, 0.15, 4200),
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
scene.fog = new T.FogExp2(0x8493a1, 0.00172);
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
  new T.SphereGeometry(3400, 32, 18),
  new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: { t: clock, light: { value: 0 } },
    vertexShader: `varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(d,1.);}`,
    fragmentShader:
      noise +
      `varying vec3 d;uniform float t,light;void main(){vec3 a=normalize(d);vec2 p=a.xz/(.24+max(.0,a.y))+vec2(t*.017,0.);float f=fb(p*1.4+fb(p*2.));vec3 c=mix(vec3(.018,.032,.054),vec3(.29,.38,.47),smoothstep(.31,.87,f));gl_FragColor=vec4(mix(vec3(.23,.29,.36),c,smoothstep(.0,.32,a.y))+light*.14,1.);
#include <colorspace_fragment>
}`,
  }),
);
scene.add(sky);
const grid = new T.PlaneGeometry(2, 2, 420, 980).rotateX(-PI / 2),
  verts = grid.attributes.position;
for (let i = 0; i < verts.count; i++) {
  const x = verts.getX(i),
    z = verts.getZ(i);
  verts.setXYZ(i, x * (240 + 940 * x * x), -72, z * (1650 + 660 * z * z));
}
const water = new T.Mesh(
  grid,
  new T.ShaderMaterial({
    uniforms: {
      t: clock,
      light: sky.material.uniforms.light,
    },
    vertexShader: `uniform float t;varying vec3 pt;void main(){pt=position;${sea.map(([a, b, c, d]) => `pt.y+=sin(pt.x*${a}+pt.z*${b}+t*${d})*${c};`).join("")}gl_Position=projectionMatrix*viewMatrix*vec4(pt,1.);}`,
    fragmentShader:
      noise +
      `varying vec3 pt;uniform float t,light;void main(){ // Continuous wave gradients keep reflections smooth across triangle edges.
 vec2 p=pt.xz,slope=vec2(0.);float compression=0.;
 ${sea.map(([x, z, h, w]) => `{vec2 k=vec2(${x},${z});float phase=dot(p,k)+t*${w};slope+=k*${h}*cos(phase);compression+=length(k)*${h}*sin(phase);}`).join("")}
 vec2 drift=p+vec2(.76,.41)*t;
 vec2 swirl=vec2(fb(drift*.31),fb(drift*.27+13.7))-.5;
 vec2 q=drift+swirl*2.4;
 vec2 ripple=vec2(n(q*2.1+t*.72),n(q*3.2-t*.49))-.5;
 slope+=swirl*.31+ripple*.11;
 vec3 N=normalize(vec3(-slope.x,1.,-slope.y));vec3 eye=normalize(cameraPosition-pt);
 float f=.035+.965*pow(1.-clamp(dot(N,eye),0.,1.),4.);
 vec3 ref=reflect(-eye,N);
 vec3 skyCol=mix(vec3(.27,.34,.42),vec3(.085,.13,.18),smoothstep(0.,.8,ref.y));
 vec3 c=mix(vec3(.009,.045,.051)+vec3(.006,.028,.031)*smoothstep(-78.,-65.,pt.y),skyCol,f);
 float crest=smoothstep(.36,.69,compression-.17*slope.x+swirl.y*.23);
 float fine=n(q*8.+swirl*7.);
 float froth=crest*smoothstep(.49,.81,fb(q*1.35+swirl.yx*2.3)+.14*fine)*(.28+.53*fine);
 c=mix(c,vec3(.65,.77,.8),froth);
gl_FragColor=vec4(mix(c+light*(.027+.083*f),vec3(.23,.29,.36),smoothstep(180.,1100.,distance(pt,cameraPosition))),1.);
#include <colorspace_fragment>
}`,
  }),
);
scene.add(water);
const s = span(seed),
  red = 0xc84321,
  dark = 0x772515,
  steel = 0x343e46,
  ivory = 0xeae1bd,
  amber = 0xffb13b,
  coal = 0x172333;
const colors = new Map(),
  unit = new T.BoxGeometry(),
  round = new RoundedBoxGeometry(1, 1, 1, 1, 0.085),
  tube = new T.CylinderGeometry(0.5, 0.5, 1, 12),
  dummy = new T.Object3D();
function material(c) {
  if (!colors.has(c))
    colors.set(
      c,
      new T.MeshStandardMaterial({
        color: c,
        metalness: 0.25,
        roughness: 0.44,
      }),
    );
  return colors.get(c);
}
function piece(o, x, y, z, w, h, d, c, g = unit, rz = 0) {
  const m = new T.Mesh(g, material(c));
  m.position.set(x, y, z);
  m.rotation.z = rz;
  m.scale.set(w, h, d);
  m.castShadow = m.receiveShadow = true;
  o.add(m);
  return m;
}
const batches = new Map();
function bar(x, y, z, w, h, d, c, angle = 0, g = unit) {
  let key = c + ":" + g.id;
  if (!batches.has(key)) batches.set(key, { c, g, items: [] });
  dummy.position.set(x, y, z);
  dummy.scale.set(w, h, d);
  dummy.rotation.set(0, 0, angle);
  dummy.updateMatrix();
  batches.get(key).items.push(dummy.matrix.clone());
}
for (const z of [-640, 640]) {
  bar(0, -70, z, 82, 15, 42, 0x545357);
  bar(0, -61, z, 72, 6, 35, 0x939491);
  for (const side of [-1, 1]) {
    for (let j = 0; j < 5; j++) {
      let w = 9 - j * 0.85,
        d = 16 - j * 1.38,
        x = side * (22.5 - j * 0.39),
        h = 44,
        y = -37 + 44 * j;
      bar(x, y, z, w, h, d, red);
      for (const a of [-1, 1]) {
        bar(x + a * (w * 0.5 - 0.25), y, z, 0.65, h, d + 0.85, dark);
        for (let k = -2; k <= 2; k++)
          bar(x + k * w * 0.167, y, z + a * d * 0.5, 0.35, h, 0.65, red);
      }
      for (const sign of [-1, 1]) {
        const face = z + sign * (d / 2 + 0.4);
        for (let k = -2; k <= 2; k++) {
          const H = y + 8 * k;
          bar(x, H, face, w + 0.3, 0.32, 0.22, dark);
          for (let b = -5; b <= 5; b++)
            bar(
              x + b * w * 0.088,
              H,
              face + sign * 0.15,
              0.129,
              0.129,
              0.14,
              0xd26339,
            );
        }
        for (const b of [-1, 1])
          bar(x + b * w * 0.46, y, face, 0.55, h, 0.45, red);
        for (let k = -2; k <= 2; k++)
          bar(
            x + sign * (w / 2 + 0.1),
            y + k * 8,
            z,
            0.32,
            0.39,
            d + 0.4,
            dark,
          );
      }
      bar(x, y + 21.45, z, w + 0.94, 1.13, d + 1, red);
    }
    for (let k = 0; k < 4; k++)
      bar(
        side * 22.5,
        -57 + k * 1.2,
        z,
        15 - k * 1.4,
        1.22,
        23 - k * 1.5,
        k < 2 ? 0x858782 : dark,
      );
    for (const sign of [-1, 1]) {
      bar(side * 22.5, -51, z + sign * 8.1, 10, 6, 0.41, dark);
      for (let j = -4; j <= 4; j++)
        bar(side * 22.5 + j, -51, z + sign * 8.56, 0.38, 6, 0.9, red);
    }
    bar(side * 20.9, 150, z, 7, 4, 12, dark);
    bar(side * 20.9, 154, z, 5, 6, 8, red);
    piece(scene, side * 20.9, 157.5, z, 1, 1, 1, red, tube).material =
      new T.MeshBasicMaterial({ color: 0xff3516 });
  }
  for (const h of [-45, -10, 32, 64, 94, 121, 145]) {
    bar(0, h, z, 43, 3.9, 8, red);
    for (const side of [-1, 1]) {
      for (let k = -8; k < 8; k++)
        bar(
          k * 2 + 1,
          h,
          z + side * 4.22,
          0.21,
          4.29,
          0.24,
          red,
          k % 2 ? 0.47 : -0.47,
        );
      for (const sign of [-1, 1]) {
        bar(sign * 16, h, z + side * 4.34, 2.3, 4, 0.28, dark);
        for (let j = -2; j <= 2; j++)
          for (const b of [-1, 1])
            bar(
              sign * 16 + b * 0.77,
              h + j * 0.72,
              z + side * 4.55,
              0.17,
              0.17,
              0.17,
              red,
            );
      }
      bar(0, h + side * 2, z, 44, 0.58, 9.3, dark);
      bar(side * 16, h - 3, z, 10, 1.4, 7, red, side * 0.63);
      for (let k = -8; k <= 8; k++)
        bar(k * 2, h, z + side * 4.08, 0.29, 4, 0.4, dark);
    }
  }
}
for (const a of [-1, 1]) {
  for (const sign of [-1, 1]) {
    const X = sign * 21.6;
    bar(X, 4.9, a * 1047, 7.1, 10, 21, 0x838584);
    bar(X, 10, a * 1047, 7.4, 0.56, 21.4, steel);
    for (const b of [-1, 1])
      bar(X + b * 2.98, 5, a * 1047, 0.61, 11, 22, 0x999893);
    bar(sign * 18.9, 9, a * 1037, 1.9, 2.4, 2.4, dark);
  }
  bar(0, -11, 1049 * a, 66, 22, 30, steel);
  for (let i = 0; i < 84; i++) {
    const x = (r() - 0.5) * 1460,
      z = (1190 + r() * 550) * a,
      h = 34 + r() * 175;
    bar(
      x,
      -61,
      z,
      95 + r() * 180,
      h,
      170 + r() * 110,
      0x4b5553,
      r() - 0.5,
      new T.IcosahedronGeometry(1, 1),
    );
  }
}
for (const { c, g, items } of batches.values()) {
  const m = new T.InstancedMesh(g, material(c), items.length);
  items.forEach((a, i) => m.setMatrixAt(i, a));
  scene.add(m);
  m.castShadow = m.receiveShadow = true;
}
// All lane ribbons, kerbs and girder flanges share a single indexed surface.
const xyz = [],
  rgb = [],
  indices = [],
  ranges = [],
  color = new T.Color();
function strip(a, b, one, two, c) {
  const start = xyz.length / 3;
  color.set(c);
  for (let i = a; i <= b; i++) {
    for (const fn of [one, two]) {
      const [x, h] = fn(i);
      xyz.push(x, h, 1040 - i);
      rgb.push(color.r, color.g, color.b);
    }
    if (i > a) {
      const j = start + (i - a) * 2;
      ranges.push(i - 1);
      indices.push(j - 2, j - 1, j, j, j - 1, j + 1);
    }
  }
}
function band(a, b, l, x1, y1, x2, y2, c) {
  const at = (x, y) => (i) => [x, y + (l < 0 ? 0 : s.route(i, l))];
  strip(a, b, at(x1, y1), at(x2, y2), c);
}
for (let l = 0; l < 6; l++) {
  const x = laneX(l),
    edge = (u, h, U, H, c) => band(0, length, l, x + u, h, x + U, H, c);
  edge(-3, 0, 3, 0, 0x363d43);
  edge(-3, -0.71, 3, -0.71, steel);
  for (const a of [-1, 1]) {
    edge(a * 3, 0, a * 3, -0.71, dark);
    edge(a * 2.76, 0.025, a * 2.9, 0.025, l === 0 || l === 5 ? amber : ivory);
    edge(a * 2.54, -0.7, a * 2.54, -1.16, red);
    edge(a * 2.38, -1.16, a * 2.68, -1.16, red);
    if (abs(x + a * 3) >= 12) {
      edge(a * 2.94, 0, a * 2.94, 0.78, steel);
      edge(a * 2.82, 0.78, a * 3, 0.78, red);
    }
  }
  // The second slab is continuous except for the two transfer slots.
  let from = 0;
  for (const portal of [...s.sections, { start: length }]) {
    if (portal.start !== length && !portal.layout[l]) continue;
    const end = portal.start,
      y = -s.route(from, l);
    band(from, end, -1, x - 3, y, x + 3, y, 0x363d43);
    band(from, end, -1, x - 3, y - 0.68, x + 3, y - 0.68, steel);
    for (const a of [-1, 1]) {
      band(from, end, -1, x + a * 3, y, x + a * 3, y - 0.68, red);
      band(
        from,
        end,
        -1,
        x + a * 2.76,
        y + 0.025,
        x + a * 2.9,
        y + 0.025,
        ivory,
      );
      if (abs(x + a * 3) >= 12)
        band(from, end, -1, x + a * 2.94, y, x + a * 2.94, y + 0.8, red);
    }
    from = portal.end;
  }
}
for (const a of [-1, 1]) {
  for (const y of [-5.5, 3.1, 5.26]) {
    band(0, length, -1, a * 17.85, y, a * 17.85, y + 0.25, red);
    band(0, length, -1, a * 17.65, y, a * 18.1, y, red);
  }
}
const g = new T.BufferGeometry();
g.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
g.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
g.setIndex(indices);
g.computeVertexNormals();
const deck = new T.Mesh(
  g,
  new T.MeshStandardMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    roughness: 0.27,
    metalness: 0.16,
  }),
);
deck.frustumCulled = false;
deck.receiveShadow = deck.castShadow = true;
scene.add(deck);
const profile = new Float32Array((length + 1) * 4);
let breaks = -1;
function bend() {
  for (let i = 0; i <= length; i++) {
    const a = s.sample(i, "roll");
    profile[i * 4] = s.sample(i, "x");
    profile[i * 4 + 1] = s.sample(i, "y");
    profile[i * 4 + 2] = cos(a);
    profile[i * 4 + 3] = sin(a);
  }
  const p = g.attributes.position.array;
  for (let i = 0; i < p.length; i += 3) {
    const j = (1040 - xyz[i + 2]) * 4,
      x = xyz[i],
      h = xyz[i + 1];
    p[i] = profile[j] + x * profile[j + 2] - h * profile[j + 3];
    p[i + 1] = profile[j + 1] + x * profile[j + 3] + h * profile[j + 2];
  }
  g.attributes.position.needsUpdate = true;
  const failures =
    s.nodes.filter((n) => n.free).length * 1000 +
    s.nodes.filter((n) => n.damage > 0.65).length +
    s.broken * 1000000;
  if (failures !== breaks) {
    breaks = failures;
    let k = 0;
    for (let i = 0; i < ranges.length; i++) {
      const station = ranges[i];
      const X = (xyz[indices[i * 6] * 3] + xyz[indices[i * 6 + 1] * 3]) / 2;
      if (s.fracture(station + 0.5, X)) continue;
      if (s.gap(station - 2) !== s.gap(station + 2)) continue;
      for (let j = 0; j < 6; j++) g.index.array[k++] = indices[i * 6 + j];
    }
    g.setDrawRange(0, k);
    g.index.needsUpdate = true;
  }
}
const lamp = new T.MeshBasicMaterial({ color: 0xffe4ac }),
  beacon = new T.MeshBasicMaterial({ color: 0xff9900 });
const coneForm = new T.CylinderGeometry(0.075, 0.32, 0.92, 12);
const labels = new Map();
function sign(group, text, y, w, h) {
  if (!labels.has(text)) {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 192;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#ff8919";
    ctx.fillRect(0, 0, 512, 192);
    ctx.lineWidth = 9;
    ctx.strokeRect(9, 9, 494, 174);
    ctx.fillStyle = "#191818";
    ctx.font = "bold 72px Arial";
    ctx.textAlign = "center";
    ctx.fillText(text, 256, 120, 461);
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    labels.set(text, new T.MeshBasicMaterial({ map }));
  }
  const m = new T.Mesh(new T.PlaneGeometry(w, h), labels.get(text));
  m.position.set(0, y, 0.14);
  group.add(m);
}
for (const b of s.works) {
  const g = (b.group = new T.Group());
  scene.add(g);
  const part = (...args) => piece(g, ...args);
  if (b.kind === "roller") {
    b.drums = [];
    for (const sign of [-1, 1]) {
      b.drums.push(
        part(0, 0.73, sign * 1.57, 1.45, 2.57, 1.45, steel, tube, PI / 2),
      );
      for (const a of [-1, 1]) {
        part(a * 1.33, 0.77, sign * 1.57, 0.19, 0.44, 1.7, amber, round);
        part(a * 1.45, 0.74, sign * 1.57, 0.47, 0.17, 0.47, dark, tube, PI / 2);
        part(a * 0.91, 2.46, sign * 0.82, 0.095, 2, 0.1, coal);
      }
    }
    part(0, 1.26, 0, 2.7, 0.87, 2.3, amber, round);
    part(0, 1.79, 1, 2.39, 0.58, 1.12, amber, round);
    for (let j = -4; j <= 4; j++)
      part(j * 0.19, 1.8, 1.57, 0.09, 0.37, 0.06, coal);
    part(0, 2.03, 0, 1, 0.25, 1, coal, round);
    part(0, 2.44, 0.39, 1, 0.92, 0.22, coal, round);
    part(0, 3.51, 0, 2.45, 0.19, 2.39, amber, round);
    part(0.78, 3.73, 0.54, 0.28, 0.3, 0.28, amber, tube).material = beacon;
  }
  if (b.kind === "cone") {
    part(0, 0.055, 0, 0.72, 0.11, 0.72, coal);
    part(0, 0.54, 0, 1, 1, 1, amber, coneForm);
    part(0, 0.56, 0, 0.41, 0.14, 0.41, ivory, tube);
  }
  if (b.kind === "block") {
    part(0, 0.5, 0, 3.2, 0.94, 0.71, 0xec511d, round);
    part(0, 0.15, 0, 3.38, 0.3, 0.92, steel);
    for (let k = -2; k <= 2; k++)
      part(k * 0.59, 0.64, 0, 0.27, 0.57, 0.74, ivory, unit, -0.4);
  }
  if (b.kind === "compressor") {
    part(0, 1, 0, 2.2, 1.29, 3.6, amber, round);
    part(0, 0.49, 0, 2.25, 0.3, 4, steel);
    for (const a of [-1, 1]) {
      part(a * 1.11, 0.44, 0, 0.9, 0.31, 0.9, coal, tube, PI / 2);
      part(a * 1.28, 0.44, 0, 0.49, 0.07, 0.49, steel, tube, PI / 2);
    }
    for (let j = 0; j < 6; j++)
      part(0, 0.82 + j * 0.11, 1.81, 1.72, 0.055, 0.04, coal);
    part(0.58, 1.96, -1, 0.17, 0.9, 0.17, steel, tube);
  }
  if (b.kind === "board" || b.kind === "mast") {
    const high = b.kind === "mast";
    for (const a of [-1, 1]) {
      part(a * 0.74, 0.09, 0, 0.27, 0.18, 1.45, steel);
      part(a * 0.74, 0.94, 0, 0.11, 1.84, 0.1, steel);
    }
    part(0, 0.31, 0, 1.65, 0.18, 0.26, steel);
    if (high) {
      part(0, 2.5, 0, 0.17, 4.8, 0.17, steel);
      part(0, 4.7, 0, 2, 0.12, 0.2, steel);
      for (const a of [-1, 1])
        part(a * 0.65, 4.9, 0, 0.89, 0.59, 0.38, ivory).material = lamp;
    } else {
      part(0, 1.82, 0, 3.5, 1.38, 0.22, coal);
      sign(g, "ROAD WORK", 1.82, 3.43, 1.29);
      part(0, 2.66, 0, 0.31, 0.31, 0.31, amber, tube).material = beacon;
    }
  }
}
function repairs() {
  beacon.color.setHex(sin(s.time * 8) > 0 ? 0xffbf16 : 0x954118);
  for (const b of s.works) {
    const g = b.group;
    if (b.drums) for (const drum of b.drums) drum.rotation.x = -b.travel / 0.73;
    g.visible = b.drop < 4;
    if (!g.visible) continue;
    if (!b.drop) g.position.set(...s.point(b.s, b.x, b.h));
    else
      g.position.set(
        b.origin[0] + b.vx * b.drop,
        b.origin[1] - 4.905 * b.drop * b.drop,
        b.origin[2] - b.vs * b.drop,
      );
    g.rotation.set(-b.tip - b.drop, b.yaw, s.sample(b.s, "roll"), "ZXY");
  }
}
const lights = new T.InstancedMesh(unit, lamp, 300),
  cracks = new T.InstancedMesh(unit, material(coal), 6200);
const ropes = new T.InstancedMesh(tube, material(red), 6500),
  plates = new T.InstancedMesh(unit, material(dark), 6200),
  pins = new T.InstancedMesh(tube, material(0x99351f), 6500),
  frames = new T.InstancedMesh(unit, material(red), 9500);
for (const m of [ropes, frames, plates, pins, lights, cracks]) {
  scene.add(m);
  m.castShadow = true;
  m.frustumCulled = false;
}
function spanBar(m, a, b, w, d = w) {
  dummy.position.lerpVectors(a, b, 0.5);
  dummy.scale.set(w, a.distanceTo(b), d);
  dummy.quaternion.setFromUnitVectors(v(0, 1, 0), b.clone().sub(a).normalize());
  dummy.updateMatrix();
  m.setMatrixAt(m.count++, dummy.matrix);
}
function cables() {
  lights.count = cracks.count = 0;
  ropes.count = frames.count = pins.count = plates.count = 0;
  for (const side of [-1, 1]) {
    const main = [];
    for (let i = 0; i <= count; i++) {
      const n = s.nodes[i],
        c = n.cables[side < 0 ? 0 : 1],
        top = v(
          side * (18.7 + (2.2 * n.h) / 149) + c.x,
          n.h + c.y,
          1040 - i * ds,
        );
      main.push(top);
      if (n.fixed) continue;
      const base = v(...s.point(i * ds, side * 17.84, 1.1));
      if (c.cut && !n.free) {
        // Fractures radiate from the hanger socket into each deck.
        for (const h of [-4.2, 4.2]) {
          let last = v(...s.point(i * ds, side * 17.98, h + 0.049));
          for (let j = 1; j <= 10; j++) {
            const reach = j * min(0.58, 0.19 + n.damage * 0.59),
              next = v(
                ...s.point(
                  i * ds + sin(i + j * 12.1) * 0.52 + sin(j * 7) * 0.29,
                  side * (18 - reach),
                  h + 0.049,
                ),
              );
            spanBar(cracks, last, next, 0.08 + n.damage * 0.18);
            last = next;
          }
        }
      }
      if (c.cut) {
        const swing = Math.exp(-c.age * 0.34);
        base.copy(top);
        base.y -= n.h - 1.1;
        base.x += swing * side * min(6, c.fall * 0.25) * sin(s.time * 1.7 + i);
        base.z += swing * 3 * cos(s.time * 2.1 + i);
      }
      // Twin suspenders share a cable band and terminate at a deck socket.
      for (const sign of [-1, 1]) {
        const offset = v(0, 0, sign * 0.24);
        let prev = top.clone().add(offset);
        for (let j = 1; j <= 8; j++) {
          const u = j / 8,
            p = top.clone().lerp(base, u).add(offset);
          p.x +=
            (sin(PI * u) *
              sin(s.time * 1.3 + i * 0.13) *
              n.h *
              (c.cut ? 0.002 + 0.02 * Math.exp(-c.age * 0.34) : 0.002)) /
            (0.65 + c.tension);
          spanBar(ropes, prev, p, 0.103);
          prev = p;
        }
        spanBar(ropes, prev, prev.clone().lerp(top, 1.1 / max(2, n.h)), 0.29);
      }
      const tangent = top
        .clone()
        .sub(main[i - 1])
        .normalize()
        .multiplyScalar(0.52);
      for (const sign of [-1, 1]) {
        const centre = top.clone().addScaledVector(tangent, sign * 0.77);
        spanBar(
          pins,
          centre.clone().addScaledVector(tangent, -0.13),
          centre.clone().addScaledVector(tangent, 0.13),
          1.34,
        );
        const joint = top.clone().add(v(0, -0.68, sign * 0.24));
        spanBar(plates, joint, top, 0.38, 0.18);
        spanBar(
          pins,
          joint.clone().add(v(-0.29, 0, 0)),
          joint.clone().add(v(0.29, 0, 0)),
          0.18,
        );
      }
      spanBar(ropes, top.clone().sub(tangent), top.clone().add(tangent), 1.22);
    }
    const path = new T.CatmullRomCurve3(main);
    let prev = main[0];
    for (let j = 1; j <= count * 4; j++) {
      let p = path.getPoint(j / (count * 4));
      const overlap = p.clone().sub(prev).normalize().multiplyScalar(0.04);
      spanBar(ropes, prev.clone().sub(overlap), p.clone().add(overlap), 0.95);
      prev = p;
    }
  }
  for (let i = 0; i <= length; i += 8) {
    const pt = (x, h) => v(...s.point(i, x, h));
    for (const a of [-1, 1]) {
      spanBar(frames, pt(a * 17.85, -5.5), pt(a * 17.85, 5.4), 0.26);
      // Paired flanges, joint plates and through bolts move with the deck.
      const X = a * 17.86;
      for (const y of [-5.32, 3.19]) {
        spanBar(plates, pt(X, y - 0.63), pt(X, y + 0.63), 0.68, 1.27);
        for (const sign of [-1, 1])
          for (const row of [-1, 1]) {
            const bolt = pt(X, y + row * 0.37);
            bolt.z += sign * 0.39;
            const tip = pt(X + a * 0.42, y + row * 0.37);
            tip.z = bolt.z;
            spanBar(pins, bolt, tip, 0.125);
          }
      }
      if (i < length && s.gap(i) === s.gap(i + 8)) {
        const end = (x, y) => v(...s.point(i + 8, x, y));
        const low = i % 16 === 0 ? -5.3 : 3.2,
          high = -2.1 - low;
        spanBar(frames, pt(X, low), end(X, high), 0.34, 0.41);
        for (const sign of [-1, 1]) {
          const flange = X + sign * 0.19;
          spanBar(plates, pt(flange, low), end(flange, high), 0.08, 0.52);
        }
        spanBar(frames, pt(X, high), end(X, low), 0.16, 0.22);
        for (const y of [-5.4, 3.18])
          spanBar(frames, pt(X, y), end(X, y), 0.56, 0.39);
        spanBar(plates, pt(X, -5.64), end(0, -5.64), 0.26, 0.3);
      }
      if (i % 32 === 0)
        spanBar(frames, pt(a * 17.89, 5), pt(a * 17.89, 8), 0.16);
    }
    // Floor beams and lateral bracing below the upper slab. Keep ramp slots clear.
    const slot = s.sections.some((r) => i + 8 >= r.start && i <= r.end);
    for (const a of [-1, 1]) {
      const inner = slot ? 6.22 : 0;
      spanBar(frames, pt(a * inner, 2.95), pt(a * 17.85, 2.95), 0.65, 0.39);
      spanBar(plates, pt(a * inner, 2.61), pt(a * 17.85, 2.61), 0.13, 0.61);
      if (i < length && s.gap(i) === s.gap(i + 8)) {
        const end = (x, y) => v(...s.point(i + 8, x, y));
        spanBar(frames, pt(a * inner, 2.43), end(a * 17.8, 2.43), 0.19, 0.19);
        spanBar(frames, pt(a * 17.8, 2.43), end(a * inner, 2.43), 0.19, 0.19);
      }
      if (i % 40 === 0) {
        spanBar(lights, pt(a * 11, 2.46), pt(a * 14, 2.46), 0.11, 0.33);
      }
    }
  }
  for (const l of s.lamps) {
    const base = (x, y) => v(...s.point(l.s, x, y)),
      root = base(l.x, 4.2);
    const pivot = (h, w = 0) =>
      base(
        l.x - l.side * (sin(l.tip) * h + cos(l.tip) ** 2 * w),
        4.36 + cos(l.tip) * h - sin(l.tip) * cos(l.tip) * w,
      ).add(v(0, 0, w * sin(l.tip)));
    spanBar(plates, root, base(l.x, 4.56), 0.44, 0.44);
    spanBar(plates, pivot(0), pivot(8.3), 0.18);
    for (const sign of l.x ? [1] : [-1, 1]) {
      const reach = sign * 2.6;
      spanBar(plates, pivot(8.3), pivot(8.88, reach), 0.15);
      spanBar(
        l.broken ? plates : lights,
        pivot(8.88, reach),
        pivot(8.88, reach + sign * 1.31),
        0.21,
        0.52,
      );
    }
  }
  lights.instanceMatrix.needsUpdate = cracks.instanceMatrix.needsUpdate = true;
  pins.instanceMatrix.needsUpdate = plates.instanceMatrix.needsUpdate = true;
  ropes.instanceMatrix.needsUpdate = frames.instanceMatrix.needsUpdate = true;
}
for (const o of s.all) {
  const obj = (o.obj = new T.Group());
  scene.add(obj);
  const c = (
    o.dir > 0
      ? [0xf7a423, 0x29bade, 0xe04629, 0xedead8, 0x8857be]
      : [steel, ivory, coal, red, 0x998a6b]
  )[o.i % 5];
  piece(obj, 0, 0.03, 0, 2, 0.74, 4.23, c, round);
  piece(obj, 0, 0.51, 0.17, 1.76, 0.7, 2.53, coal, round);
  piece(obj, 0, 0.86, 0.23, 1.67, 0.12, 2.14, c, round);
  for (const side of [-1, 1]) {
    piece(obj, side * 0.88, 0.56, 0.18, 0.13, 0.64, 0.12, c);
    for (const a of [-1, 1]) {
      piece(
        obj,
        side * 0.91,
        -0.38,
        a * 1.4,
        0.88,
        0.43,
        0.88,
        0x141619,
        tube,
        PI / 2,
      );
      piece(
        obj,
        side * 1.14,
        -0.38,
        a * 1.4,
        0.5,
        0.052,
        0.5,
        steel,
        tube,
        PI / 2,
      );
      piece(obj, side * 0.64, 0.08, a * 2.118, 0.54, 0.17, 0.06, c).material =
        new T.MeshBasicMaterial({ color: a > 0 ? 0xff4131 : 0xfff4cd });
    }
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
const keys = new Set(),
  fly = observer(cam, renderer.domElement, keys, () => follow < 0);
let follow = -1,
  run = true,
  slow = false,
  carry = 0,
  last = performance.now();
function view(i) {
  follow = -1;
  const a = s.sections[0],
    j = a.layout.indexOf(-1),
    x = laneX(j);
  const [from, to] = {
    0: [
      [-6, 6, 1038],
      [0, 6, 966],
    ],
    6: [
      [320, 153, 906],
      [0, 23, 440],
    ],
    7: [
      [-49, 9, 1070 - a.start],
      [0, 1, 962 - a.start],
    ],
    8: [
      [x, -1.6, 914 - a.start],
      [x, -2, 851 - a.start],
    ],
    9: [
      [76, 24, 156],
      [0, 10, 40],
    ],
  }[i];
  cam.position.set(...from);
  cam.lookAt(...to);
}
const weather = storm(scene, cam, createRng(seed ^ 819).float);
view(0);
onkeydown = (e) => {
  keys.add(e.code);
  if (e.repeat) return;
  if (e.code === "Space") run = !run;
  if (e.code === "KeyL") weather.strike(s.time);
  if (e.code === "KeyM") weather.mute();
  if (e.code === "KeyJ") {
    follow = -1;
    const roller = s.works.find((b) => b.drums && !b.drop);
    if (roller) {
      cam.position.set(...s.point(roller.s - 10, roller.x + 4, roller.h + 2.8));
      cam.lookAt(...s.point(roller.s, roller.x, roller.h + 1.5));
    }
  }
  if (e.code === "KeyB") {
    follow = -1;
    cam.position.set(-4, -1, 943);
    cam.lookAt(-9, -2, 912);
  }
  if (e.code === "KeyG") s.gust();
  if (e.code === "KeyT") slow = !slow;
  if (/^[1-5]$/.test(e.key)) follow = +e.key - 1;
  if (/^[06789]$/.test(e.key)) view(+e.key);
  if ("wasdqe".includes(e.key)) follow = -1;
  if (e.key === "r" || e.key === "Enter")
    location.search =
      "?seed=" +
      (e.key === "r" ? crypto.getRandomValues(new Uint32Array(1))[0] : seed);
};
onkeyup = (e) => keys.delete(e.code);
onblur = () => keys.clear();
s.step();
function render(now) {
  const delta = min(0.12, (now - last) * 0.001);
  last = now;
  const elapsed = run ? delta * (slow ? 0.25 : 1) : 0;
  carry += elapsed;
  while (carry >= dt) {
    s.step();
    carry -= dt;
  }
  bend();
  repairs();
  cables();
  for (const o of s.all) {
    if (!o.pos) continue;
    o.obj.position.set(...o.pos);
    o.obj.rotation.set(o.pitch * o.dir, o.yaw, o.roll * o.dir, "YXZ");
  }
  if (follow >= 0 && s.cars[follow].pos) {
    const o = s.cars[follow],
      p = o.obj.position;
    cam.position.copy(p).add(v(0, 2.8, 8).applyQuaternion(o.obj.quaternion));
    cam.lookAt(p.clone().add(v(0, 0, -6).applyQuaternion(o.obj.quaternion)));
  } else cam.position.add(fly(delta).multiplyScalar(3.5));
  const pos = cam.position;
  sun.target.position.copy(pos);
  sun.position.copy(pos).add(v(-70, 124, 58));
  clock.value = s.time;
  sky.position.copy(pos);
  rain.position.copy(pos);
  flash.intensity = weather.tick(s.time);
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
    (follow < 0 ? "FREE CAMERA" : "FOLLOW 0" + (follow + 1)) +
    "　 /　 SEED " +
    seed +
    "　 ·　 " +
    s.broken +
    " HANGERS LOST";
  document.querySelector("aside").innerHTML =
    (run ? (slow ? "¼ SPEED" : "LIVE") : "PAUSED") +
    "　" +
    s.time.toFixed(1) +
    " S<br>" +
    s.cars
      .map(
        (o) =>
          `0${o.i + 1}　${o.finish ? o.finish.toFixed(1) + " S" : o.out ? "OUT" : Math.round(length - o.s - 20) + " M　" + (s.route(o.s, o.lane) > 1 ? "UP" : s.route(o.s, o.lane) < -1 ? "LOW" : "MAIN")}`,
      )
      .join("<br>");
  renderer.render(scene, cam);
}
renderer.setAnimationLoop(render);
