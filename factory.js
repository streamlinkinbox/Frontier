import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
const V = (...v) => new T.Vector3(...v),
  pi = Math.PI,
  scene = new T.Scene(),
  camera = new T.PerspectiveCamera(36, 1, 0.045, 145),
  renderer = new T.WebGLRenderer({ antialias: true });
document.body.append(renderer.domElement);
renderer.setPixelRatio(Math.min(1.6, devicePixelRatio));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
camera.rotation.order = "YXZ";
const room = new RoomEnvironment(),
  pm = new T.PMREMGenerator(renderer);
scene.environment = pm.fromScene(room, 0.06).texture;
room.dispose();
pm.dispose();
scene.environmentIntensity = 0.32;
scene.background = new T.Color(0x202a36);
scene.fog = new T.FogExp2(0x455870, 0.018);
const mat = (color, metalness = 0.55, roughness = 0.44, emissive = 0) =>
    new T.MeshStandardMaterial({ color, metalness, roughness, emissive }),
  steel = mat(0x485568),
  iron = mat(0x212936),
  black = mat(0x0d141e),
  silver = mat(0x9caabb, 0.82, 0.29),
  brass = mat(0xb59550),
  sand = mat(0xb5a675, 0.38, 0.49),
  yellow = mat(0xe5bb51),
  gray = mat(0x637080),
  glass = mat(0x152334, 0.82, 0.14),
  white = mat(0xe6f7ff, 0, 0.25, 0xd3eeff),
  amber = mat(0xffda80, 0, 0.24, 0xffca50),
  deck = mat(0x384453, 0.64, 0.33);
const cube = new T.BoxGeometry(),
  round = new RoundedBoxGeometry(1, 1, 1, 2, 0.09),
  cyl = new T.CylinderGeometry(1, 1, 1, 24),
  orb = new T.SphereGeometry(1, 20, 14),
  groups = new Map(),
  bounds = [];
let parent = new T.Matrix4();
function object(g, m, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) {
  const o = new T.Object3D();
  o.position.set(x, y, z);
  o.scale.set(w, h, d);
  o.rotation.set(rx, ry, rz);
  o.updateMatrix();
  store(g, m, o.matrix);
}
function store(g, m, matrix) {
  const k = g.uuid + m.uuid;
  if (!groups.has(k)) groups.set(k, { g, m, items: [] });
  groups.get(k).items.push(matrix.premultiply(parent));
}
const box = (m, ...v) => object(cube, m, ...v),
  plate = (m, ...v) => object(round, m, ...v),
  ball = (m, x, y, z, r) => object(orb, m, x, y, z, r, r, r);
function link(g, m, a, b, w, d = w) {
  const v = b.clone().sub(a),
    q = new T.Quaternion().setFromUnitVectors(
      V(0, 1, 0),
      v.clone().normalize(),
    );
  store(
    g,
    m,
    new T.Matrix4().compose(a.clone().lerp(b, 0.5), q, V(w, v.length(), d)),
  );
}
const rod = (m, a, b, r) => link(cyl, m, a, b, r),
  beam = (m, a, b, w, d) => link(cube, m, a, b, w, d);
function rail(x, y, z, w) {
  for (let j = 0; j <= w; j += 1)
    box(iron, x - w / 2 + j, y + 0.51, z, 0.065, 1.02, 0.065);
  for (const h of [0.52, 1]) box(steel, x, y + h, z, w, 0.052, 0.052);
}
function vent(x, y, z, w, h, n) {
  box(black, x, y, z, w, h, 0.09);
  for (let j = 0; j < n; j++)
    box(
      steel,
      x,
      y + h * ((j + 0.5) / n - 0.5),
      z + 0.06,
      w * 0.95,
      (h * 0.35) / n,
      0.1,
      0.28,
    );
}
function stripes(x, y, z, n) {
  for (let j = 0; j < n; j++)
    box(brass, x + (j - n * 0.5) * 0.35, y, z, 0.15, 0.89, 0.025, 0, 0, 0.45);
}
function obstacle(x, z, w, d) {
  bounds.push([x, z, w / 2 + 0.31, d / 2 + 0.31]);
}
// Modular deck cassettes and recessed guide lamps.
box(black, 0, -0.25, 7, 62, 0.38, 50);
for (let i = -10; i <= 10; i++)
  for (let j = -5; j < 11; j++) {
    const x = i * 3,
      z = j * 3;
    box((i + j) % 4 ? deck : steel, x, -0.056, z, 2.966, 0.11, 2.964);
    box(iron, x, 0.004, z + 1.28, 2.43, 0.009, 0.042);
    for (const s of [-1, 1]) {
      box(iron, x + s * 1.31, 0.004, z - 1.08, 0.105, 0.01, 0.34);
      box(steel, x + s * 1.31, 0.011, z - 1.08, 0.05, 0.012, 0.17);
    }
    if (i % 5 === 0) {
      box(black, x, 0.012, z, 0.42, 0.028, 2.89);
      box(j % 3 ? steel : white, x, 0.034, z, 0.14, 0.015, 2.36);
    }
    if (Math.abs(i) === 2 && j % 2 === 0)
      for (let k = 0; k < 4; k++)
        box(brass, x, 0.012, z + k * 0.2, 0.62, 0.01, 0.072);
  }
// Shared gantry columns, conduit runs, louvres and diagonal service braces.
for (const x of [-24, -8, 8, 24]) {
  obstacle(x, 2, 2.1, 2.6);
  box(iron, x, 9, 2, 1.48, 18, 2);
  plate(steel, x, 1, 2, 2.2, 2, 2.6);
  for (const s of [-1, 1]) {
    box(gray, x + s * 0.67, 9, 3.04, 0.18, 17, 0.21);
    rod(silver, V(x + s * 0.81, 1, 2.78), V(x + s * 0.81, 17, 2.78), 0.089);
    beam(steel, V(x, 14, 2), V(x + s * 3.4, 18, 2), 0.66, 1.8);
    for (let k = 0; k < 4; k++)
      box(black, x + s * 0.72, 2.45 + k * 3.6, 2, 0.37, 0.24, 2.52);
  }
  plate(brass, x, 9.1, 3.23, 0.64, 6.22, 0.28);
  for (let i = 0; i < 16; i++)
    box(iron, x, 6.39 + i * 0.36, 3.39, 0.47, 0.116, 0.04);
  vent(x, 2.2, 3.27, 1.18, 0.85, 6);
  box(silver, x, 3.8, 3.08, 0.37, 1.87, 0.23);
  stripes(x + 0.12, 1.38, 3.32, 5);
}
box(iron, 0, 9, -10, 60, 19, 0.6);
box(iron, 0, 18.4, 7, 60, 0.48, 46);
for (const s of [-1, 1]) {
  box(steel, s * 28, 9, 7, 0.6, 19, 46);
  for (let j = 0; j < 7; j++) {
    const z = j * 6 - 8;
    box(iron, s * 27, 8, z, 0.97, 16, 0.63);
    for (const h of [6, 10]) {
      box(black, s * 27.52, h, z, 0.44, 1.88, 5.88);
      for (let i = -4; i <= 4; i++)
        box(brass, s * 27.26, h, z + i * 0.47, 0.05, 0.95, 0.2, 0.46);
    }
  }
}
for (let i = 0; i < 7; i++) {
  const z = i * 6 - 9;
  box(steel, 0, 17.77, z, 55, 0.52, 0.42);
  for (const s of [-1, 1]) {
    beam(steel, V(27 * s, 13, z), V(22 * s, 18, z), 0.93, 0.85);
    box(white, s * 22, 17.38, z, 5, 0.12, 0.18);
  }
}
function machine(x, yaw) {
  parent = new T.Matrix4().makeRotationY(yaw).setPosition(x, 1.46, -0.6);
  // Suspension frame and enclosed torso.
  plate(black, 0, 7.87, 0, 3.18, 2.35, 2.68);
  plate(steel, 0, 9.31, 0, 4.26, 2.69, 3.46);
  plate(sand, 0, 10.43, 0.26, 3.51, 1.13, 3.52);
  plate(iron, 0, 9.64, 1.7, 1.55, 1.71, 0.58, -0.18);
  plate(glass, 0, 9.88, 2.02, 1.25, 0.76, 0.22, -0.24);
  vent(0, 10.62, 2.055, 0.92, 0.48, 4);
  vent(0, 8.72, 1.97, 1.1, 0.69, 5);
  object(cyl, iron, 0, 6.7, 0, 1.06, 1.51, 1.06);
  for (let i = 0; i < 5; i++)
    object(cyl, silver, 0, 6.1 + i * 0.246, 1e-3, 1.08, 0.071, 1.08);
  plate(steel, 0, 5.65, 0, 3.1, 1.33, 1.87);
  plate(sand, 0, 5.7, 0.93, 1.25, 1.31, 0.63, 0.15);
  plate(black, 0, 5.73, 1.29, 0.53, 0.73, 0.09);
  box(amber, 0, 5.58, 1.36, 0.081, 0.29, 0.045);
  for (const s of [-1, 1]) {
    plate(steel, s * 1.19, 7.91, 1.21, 0.67, 1.28, 0.84, 0.2, 0, -s * 0.26);
    for (let k = 0; k < 4; k++) {
      plate(iron, s * (0.4 + 0.34 * k), 8.11, 1.74, 0.24, 0.62, 0.32, 0.19);
      rod(
        silver,
        V(s * (0.43 + 0.28 * k), 8, 1.64),
        V(s * (0.48 + 0.22 * k), 6.14, 0.68),
        0.071,
      );
    }
    for (let k = 0; k < 4; k++) {
      box(steel, s * 1.51, 9.51 - k * 0.145, 1.97, 0.74, 0.077, 0.1);
      ball(silver, s * 1.88, 10.19 - 0.31 * k, 1.84, 0.074);
    }
    vent(s * 1.07, 10.74, 2.04, 0.74, 0.37, 4);
    plate(black, s * 1.75, 10.02, -1.37, 1.37, 1.11, 2.64);
    box(silver, s * 1.89, 10.37, -1.49, 0.32, 0.56, 2.5);
    const axle = (p, r) => {
      for (const [m, k, l] of [
        [iron, 1, 0.68],
        [steel, 0.83, 0.79],
        [black, 0.57, 0.84],
        [brass, 0.31, 0.88],
      ])
        rod(
          m,
          p.clone().add(V(-s * l, 0, 0)),
          p.clone().add(V(s * l, 0, 0)),
          r * k,
        );
    };
    const hip = V(s * 1.15, 5.65, 0),
      knee = V(s * 1.99, 3.37, 0.64),
      ankle = V(s * 2.33, 0.72, -0.17);
    axle(hip, 0.69);
    beam(iron, hip, knee, 1.11, 1.21);
    beam(
      sand,
      hip.clone().add(V(0, -0.28, 0.47)),
      knee.clone().add(V(0, 0.29, 0.48)),
      1.12,
      0.48,
    );
    for (let i = 0; i < 7; i++)
      box(
        i === 0 ? black : steel,
        s * (1.45 + i * 0.041),
        4.88 - i * 0.112,
        1.08 + i * 0.029,
        0.68,
        0.053,
        0.095,
        0,
        0,
        s * 0.31,
      );
    axle(knee, 0.71);
    plate(steel, knee.x, 3.47, 1.27, 1.07, 1.03, 0.47);
    vent(knee.x, 3.58, 1.53, 0.74, 0.39, 4);
    beam(black, knee, ankle, 0.99, 0.87);
    beam(
      sand,
      knee.clone().add(V(0.1 * s, -0.6, 0.44)),
      ankle.clone().add(V(0, 0.42, 0.49)),
      1.18,
      0.64,
    );
    for (const a of [-1, 1])
      rod(
        silver,
        knee.clone().add(V(a * 0.54, 0, -0.29)),
        ankle.clone().add(V(a * 0.54, 0, -0.23)),
        0.105,
      );
    axle(ankle, 0.47);
    plate(black, s * 2.33, 0.17, 0.28, 1.64, 0.34, 2.67);
    plate(steel, s * 2.33, 0.48, 0.29, 1.5, 0.57, 2.36);
    plate(iron, s * 2.33, 0.58, 1.09, 1.37, 0.33, 1, -0.22);
    for (let j = 0; j < 4; j++)
      box(brass, s * 2.33, 1.48 + j * 0.14, 0.65 + j * 0.04, 0.91, 0.064, 0.12);
    plate(sand, s * 1.48, 9.73, 1.22, 0.98, 1.92, 1.44, 0.2, 0, s * 0.16);
    for (let k = 0; k < 2; k++)
      box(amber, s * (1.37 + k * 0.24), 9.84, 2, 0.115, 0.43, 0.11);
    plate(iron, s * 2.29, 9.36, 0, 1.06, 2.12, 2.45);
    const shoulder = V(s * 2.48, 9.48, 0),
      elbow = V(s * 3.89, 7.68, 0.39),
      hand = V(s * (2.91 + 0.32 * s), 5.83 + s * 0.36, 1.82 + s * 0.58);
    axle(shoulder, 0.91);
    plate(sand, s * 2.34, 10.22, -0.06, 1.46, 0.56, 2.36);
    beam(steel, shoulder, elbow, 0.96, 1);
    for (const k of [-1, 1])
      rod(
        silver,
        shoulder.clone().add(V(0, 0, k * 0.52)),
        elbow.clone().add(V(0, 0, k * 0.52)),
        0.118,
      );
    axle(elbow, 0.49);
    beam(iron, elbow, hand, 1.05, 1.08);
    beam(
      sand,
      elbow.clone().add(V(0, 0.02, 0.51)),
      hand.clone().add(V(0, 0.35, 0.49)),
      1.29,
      0.55,
    );
    ball(steel, hand.x, hand.y, hand.z, 0.6);
    plate(black, hand.x, hand.y - 0.28, hand.z + 0.25, 0.91, 0.87, 0.88);
    box(amber, hand.x, hand.y - 0.18, hand.z + 0.73, 0.31, 0.24, 0.05);
    for (let k = 0; k < 4; k++) {
      const p = hand.clone().add(V((k - 1.5) * 0.221, -0.5, 0.24)),
        a = p.clone().add(V(-s * 0.2, -0.49, 0.08));
      beam(steel, p, a, 0.187, 0.22);
      beam(iron, a, a.clone().add(V(-s * 0.21, -0.11, -0.22)), 0.167, 0.18);
    }
    for (let j = 0; j < 6; j++) {
      const a = (j * pi) / 3;
      ball(
        silver,
        s * 3.28,
        9.48 + 0.64 * Math.cos(a),
        0.64 * Math.sin(a),
        0.065,
      );
    }
  }
  parent.identity();
}
for (const x of [-16, 0, 16]) {
  obstacle(x, -0.8, 10, 7.4);
  plate(iron, x, 0.66, -0.8, 10, 1.32, 7.4);
  box(steel, x, 1.39, -0.8, 10.23, 0.14, 7.52);
  vent(x, 0.7, 2.94, 5, 0.85, 5);
  for (const s of [-1, 1]) {
    beam(gray, V(x + s * 4.93, 0.05, 3), V(x + s * 4.26, 1.4, 3), 0.34, 0.32);
    box(white, x + s * 4, 0.88, 3, 0.18, 0.13, 0.14);
    rail(x + s * 6.5, 1.4, -3, 3);
    for (let j = 0; j < 8; j++)
      box(
        steel,
        x + s * 4.27,
        j * 0.16 + 0.08,
        5.18 - j * 0.29,
        1.28,
        0.16,
        0.3,
      );
  }
  for (const h of [3, 7, 11, 15]) {
    box(steel, x, h, -9.51, 15.74, 3.67, 0.55);
    box(black, x, h + 1.87, -9.04, 15.93, 0.28, 0.81);
    for (const s of [-1, 1]) {
      box(iron, x + s * 6, h, -9, 1.03, 3.81, 1.65);
      box(gray, x + s * 4.1, h, -9.1, 1.74, 2.67, 0.29);
      if (h === 7) stripes(x + s * 4.1, h, -8.87, 4);
    }
  }
  box(white, x, 6.55, -8.85, 1.71, 2.64, 0.18);
  rail(x, 2.3, -6.4, 14);
  box(steel, x, 2.21, -7.88, 15, 0.21, 3.19);
  for (let j = 0; j < 5; j++) {
    const z = -6 + j * 6;
    for (let i = -3; i <= 3; i++) {
      box(black, x + i * 0.85, 17.96, z, 0.84, 0.28, 4.89);
      box(white, x + i * 0.85, 17.79, z, 0.72, 0.09, 4.62);
    }
    for (const k of [-1, 1]) box(iron, x, 17.62, z + k, 6.18, 0.24, 0.19);
  }
  for (const s of [-1, 1])
    for (let j = 0; j < 4; j++)
      rod(
        j === 2 ? silver : steel,
        V(x + s * (4 + j * 0.44), 17.1, -9),
        V(x + s * (4 + j * 0.44), 17.1, 28),
        0.175,
      );
  machine(x, x === 0 ? -0.41 : x < 0 ? 1.18 : -0.47);
  const spot = new T.SpotLight(0xe1f3ff, 920, 29, 0.71, 0.75);
  spot.position.set(x - 2, 17.25, 3.42);
  spot.target.position.set(x, 0, -1);
  scene.add(spot, spot.target);
}
function crate(x, y, z) {
  plate(iron, x, y + 0.39, z, 1.62, 0.78, 1.12);
  plate(black, x, y + 0.36, z + 0.54, 1.41, 0.54, 0.072);
  box(steel, x, y + 0.785, z, 1.57, 0.08, 1.12);
  for (const s of [-1, 1]) {
    box(steel, x + s * 0.55, y + 0.41, z, 0.104, 0.87, 1.19);
    box(silver, x + s * 0.55, y + 0.6, z + 0.61, 0.13, 0.14, 0.064);
  }
  box(gray, x, y + 0.49, z + 0.6, 0.39, 0.075, 0.05);
  if (!y) obstacle(x, z, 1.65, 1.21);
}
for (const [x, z] of [
  [-4.9, 18],
  [-3.16, 18],
  [-5.8, 16.6],
  [5.98, 17],
  [7.68, 17],
])
  crate(x, 0, z);
crate(-4.68, 0.86, 18);
for (const s of [-1, 1]) {
  for (let j = 0; j < 9; j++) {
    const z = 10 + j * 1.93;
    box(black, s * 7.25, 0.69, z, 0.21, 1.39, 0.19);
    for (const h of [0.3, 1.3]) box(iron, s * 7.25, h, z, 0.22, 0.16, 1.94);
  }
  obstacle(s * 7.25, 17.7, 0.25, 17.5);
}
// Scale reference: maintenance worker in the central aisle.
parent.makeTranslation(3.28, 0, 4);
plate(iron, 0, 1.11, 0, 0.44, 0.59, 0.31);
ball(black, 0, 1.61, 0, 0.164);
plate(brass, 0, 1.62, 0.11, 0.25, 0.09, 0.12);
for (const s of [-1, 1]) {
  beam(black, V(s * 0.1, 0.85, 0), V(s * 0.21, 0.41, 0), 0.164, 0.165);
  beam(steel, V(s * 0.21, 0.41, 0), V(s * 0.31, 0.09, 0.07), 0.126, 0.142);
  plate(black, s * 0.32, 0.07, 0.1, 0.16, 0.14, 0.31);
  beam(steel, V(s * 0.189, 1.33, 0), V(s * 0.27, 0.99, 0.08), 0.124, 0.14);
  beam(black, V(s * 0.27, 0.99, 0.08), V(s * 0.24, 0.86, 0.26), 0.104, 0.13);
}
parent.identity();
for (const { g, m, items } of groups.values()) {
  const mesh = new T.InstancedMesh(g, m, items.length);
  items.forEach((v, i) => mesh.setMatrixAt(i, v));
  mesh.castShadow = mesh.receiveShadow = m !== white;
  scene.add(mesh);
}
groups.clear();
const light = new T.DirectionalLight(0xe4efff, 1.08);
light.position.set(-9, 16, 6);
light.castShadow = true;
light.shadow.mapSize.set(2048, 2048);
Object.assign(light.shadow.camera, {
  left: -28,
  right: 28,
  top: 26,
  bottom: -26,
  far: 65,
});
light.shadow.normalBias = 0.021;
scene.add(light, new T.HemisphereLight(0xe1ecff, 0x758699, 0.57));
// Integrate light below the three overhead grilles up to the visible surface.
const target = new T.WebGLRenderTarget(1, 1, {
  depthTexture: new T.DepthTexture(1, 1),
  type: T.HalfFloatType,
});
const pass = new T.Scene(),
  screen = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const post = new T.ShaderMaterial({
  uniforms: {
    image: { value: target.texture },
    depth: { value: target.depthTexture },
    viewWorld: { value: camera.matrixWorld },
    projectionInv: { value: camera.projectionMatrixInverse },
  },
  vertexShader: `varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader: `varying vec2 st;uniform sampler2D image,depth;uniform mat4 viewWorld,projectionInv;
void main(){vec4 end=projectionInv*vec4(st*2.-1.,texture2D(depth,st).r*2.-1.,1.);vec3 v=(viewWorld*vec4(end.xyz/end.w,0.)).xyz;float len=min(length(v),65.);vec3 stepRay=normalize(v)*len/38.;float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));vec3 q=viewWorld[3].xyz+stepRay*jitter;float fog=0.;
for(int i=0;i<38;i++){float h=17.8-q.y;vec2 loc=q.xz+vec2(.27,-.13)*h;float bay=clamp(floor(loc.x/16.+.5),-1.,1.);loc.x-=16.*bay;loc.y-=2.;float strength=exp(-dot(loc,loc)/(7.+.55*abs(h)))*(.62+.38*cos(loc.x*5.)*cos(loc.y*3.));fog+=strength*step(.0,h)*exp(-.09*abs(h));q+=stepRay;}
vec3 col=texture2D(image,st).rgb*.64+fog*len/38.*vec3(.04,.069,.099);vec2 px=1./vec2(textureSize(image,0));for(int i=0;i<12;i++){float a=float(i)*2.4;vec3 sampleCol=texture2D(image,st+px*vec2(cos(a),sin(a))*(1.+float(i))).rgb;col+=max(sampleCol-.58,0.)*.043;}col=col/(1.+col*.55);col*=1.-.26*dot(st-.5,st-.5);gl_FragColor=vec4(col,1.);
#include <colorspace_fragment>
}`,
});
pass.add(new T.Mesh(new T.PlaneGeometry(2, 2), post));

function reset() {
  camera.position.set(0, 0.92, 27);
  camera.lookAt(0, 5.33, 0);
}
reset();
onresize = () => {
  camera.aspect = innerWidth / innerHeight;
  camera.fov =
    (2 * Math.atan(Math.max(0.335, 0.701 / camera.aspect)) * 180) / pi;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  target.setSize(renderer.domElement.width, renderer.domElement.height);
};
onresize();
const keys = new Set();
let walk = false;
onkeydown = (e) => {
  keys.add(e.code);
  if (e.code === "KeyR") {
    walk = false;
    reset();
  }
  if (e.code === "KeyG" && !e.repeat) walk = !walk;
};
onkeyup = (e) => keys.delete(e.code);
onblur = () => keys.clear();
renderer.domElement.onpointermove = (e) => {
  if (e.buttons) {
    camera.rotation.y -= e.movementX * 0.003;
    camera.rotation.x = T.MathUtils.clamp(
      camera.rotation.x - e.movementY * 0.003,
      -1.53,
      1.53,
    );
  }
};
let last = performance.now();
renderer.setAnimationLoop((now) => {
  const dt = Math.min(0.06, (now - last) / 1000);
  last = now;
  const axis = (a, b) => keys.has("Key" + a) - keys.has("Key" + b);
  const dir = V(axis("D", "A"), 0, axis("S", "W")).applyQuaternion(
    camera.quaternion,
  );
  dir.y = walk ? 0 : dir.y + axis("E", "Q");
  dir.normalize().multiplyScalar(dt * (keys.has("ShiftLeft") ? 17 : 5));
  for (const k of ["x", "y", "z"]) {
    const p = camera.position.clone();
    p[k] += dir[k];
    if (walk) {
      p.y = 1.71;
      if (
        Math.abs(p.x) > 26.2 ||
        p.z > 29 ||
        p.z < -6 ||
        bounds.some(
          ([x, z, w, d]) => Math.abs(p.x - x) < w && Math.abs(p.z - z) < d,
        )
      )
        continue;
    }
    camera.position.copy(p);
  }
  renderer.setRenderTarget(target);
  renderer.render(scene, camera);
  renderer.setRenderTarget(null);
  renderer.render(pass, screen);
});
