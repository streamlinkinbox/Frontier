import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import * as T from "three";
import { MarchingCubes } from "three/addons/objects/MarchingCubes.js";
import { MeshSurfaceSampler } from "three/addons/math/MeshSurfaceSampler.js";
import { createRng } from "./rock2/SpatialNoise3D.js";
import { createNoise3D } from "simplex-noise";
const { sin, cos, min, max, PI, abs, sqrt, hypot } = Math,
  V = (...a) => new T.Vector3(...a),
  sat = (x) => max(0, min(1, x));
// Smooth unions in a narrow band around anatomical masses. X runs nose to tail.
function surface(forms) {
  const n = 158,
    scale = 2.37,
    unit = (2 * scale) / n,
    mc = new MarchingCubes(n, new T.MeshBasicMaterial(), false, false, 230000);
  mc.isolation = 0;
  mc.field.fill(-1);
  for (const [x, y, z, a, b, c, roll = 0, k = 0.045] of forms) {
    const co = cos(roll),
      si = sin(roll),
      w = abs(co) * a + abs(si) * b,
      h = abs(si) * a + abs(co) * b,
      lo = (u) => max(1, Math.floor((u + scale - 0.1) / unit)),
      hi = (u) => min(n - 2, Math.ceil((u + scale + 0.1) / unit));
    for (let l = lo(z - c); l <= hi(z + c); l++)
      for (let j = lo(y - 1 - b - h); j <= hi(y - 1 + h); j++)
        for (let i = lo(x - w); i <= hi(x + w); i++) {
          const dx = i * unit - scale - x,
            dy = j * unit - scale + 1 - y,
            dz = l * unit - scale - z,
            idx = i + j * n + l * n * n;
          const f =
              (1 -
                hypot(
                  (dx * co + dy * si) / a,
                  (dy * co - dx * si) / b,
                  dz / c,
                )) *
              min(a, b, c),
            old = mc.field[idx],
            blend = max(k - abs(f - old), 0);
          mc.field[idx] = max(old, f) + (blend * blend) / (4 * k);
        }
  }
  mc.update();
  const g = new T.BufferGeometry();
  for (const key of ["position", "normal"])
    g.setAttribute(
      key,
      new T.BufferAttribute(
        mc.geometry.attributes[key].array.slice(0, mc.count * 3),
        3,
      ),
    );
  g.scale(scale, scale, scale).translate(0, 1, 0);
  g.normalizeNormals();
  mc.geometry.dispose();
  mc.material.dispose();
  return g;
}
function anatomy(b) {
  let f = b
    ? [
        [0.08, 1.23, 0, 1.13, 0.605, 0.46, -0.07, 0.15],
        [-0.48, 1.38, 0, 0.67, 0.69, 0.51, 0.12, 0.17],
        [-0.51, 1.78, 0, 0.48, 0.4, 0.33, -0.15, 0.15],
        [-0.18, 1.72, 0, 0.73, 0.26, 0.3, -0.27, 0.13],
        [0.81, 1.25, 0, 0.48, 0.51, 0.4, -0.12, 0.16],
        [-0.93, 1.32, 0, 0.67, 0.48, 0.41, 0.59, 0.15],
        [-1.31, 1.15, 0, 0.425, 0.493, 0.37, 0.25, 0.1],
        [-1.53, 0.95, 0, 0.425, 0.272, 0.248, 0.81, 0.096],
        [-1.721, 0.748, 0, 0.212, 0.157, 0.206, 0.48, 0.045],
        [-1.49, 0.79, 0, 0.31, 0.165, 0.204, 0.47, 0.052],
        [-1.32, 0.68, 0, 0.205, 0.22, 0.154, 0.23, 0.04],
      ]
    : [
        [-0.01, 1.02, 0, 1.38, 0.68, 0.675, -0.025, 0.16],
        [0.84, 1.04, 0, 0.68, 0.617, 0.588, -0.11, 0.18],
        [-0.86, 1.018, 0, 0.637, 0.562, 0.597, 0.09, 0.14],
        [-1.24, 1.125, 0, 0.595, 0.456, 0.495, 0.1, 0.09],
        [-1.6, 1.028, 0, 0.57, 0.34, 0.472, -0.04, 0.097],
        [-1.855, 1.007, 0, 0.395, 0.315, 0.542, 0, 0.06],
      ];
  for (const s of [-1, 1]) {
    if (b)
      f.push(
        [-0.552, 1.15, s * 0.32, 0.317, 0.526, 0.227, -0.28, 0.092],
        [-0.54, 0.782, s * 0.34, 0.15, 0.38, 0.145, 0.19, 0.063],
        [-0.61, 0.343, s * 0.34, 0.078, 0.292, 0.084, -0.02, 0.038],
        [-0.61, 0.53, s * 0.34, 0.108, 0.133, 0.091],
        [-0.59, 0.179, s * 0.34, 0.091, 0.107, 0.088],
        [0.823, 1.078, s * 0.269, 0.306, 0.475, 0.211, -0.47, 0.078],
        [0.79, 0.759, s * 0.292, 0.157, 0.34, 0.147, 0.61, 0.071],
        [0.94, 0.546, s * 0.297, 0.097, 0.128, 0.086],
        [0.884, 0.343, s * 0.297, 0.065, 0.254, 0.069, 0.27, 0.035],
        [0.832, 0.164, s * 0.297, 0.083, 0.099, 0.082],
      );
    else
      f.push(
        [-0.85, 0.715, s * 0.366, 0.255, 0.526, 0.224, -0.16, 0.09],
        [-0.819, 0.424, s * 0.379, 0.175, 0.28, 0.175, 0.23, 0.059],
        [-0.888, 0.234, s * 0.38, 0.149, 0.197, 0.155, -0.09, 0.041],
        [-0.928, 0.119, s * 0.38, 0.211, 0.119, 0.196, 0.04, 0.042],
        [0.919, 0.845, s * 0.36, 0.353, 0.532, 0.284, -0.26, 0.13],
        [0.907, 0.594, s * 0.382, 0.216, 0.326, 0.19, 0.53, 0.069],
        [1.047, 0.384, s * 0.387, 0.155, 0.206, 0.158, 0.12, 0.045],
        [0.996, 0.217, s * 0.387, 0.136, 0.2, 0.151, -0.24, 0.047],
        [0.964, 0.118, s * 0.387, 0.211, 0.118, 0.192, 0.06, 0.05],
        [-1.31, 1.456, s * 0.307, 0.184, 0.154, 0.144, -0.2, 0.044],
        [-2.05, 1.246, s * 0.265, 0.139, 0.099, 0.123, 0.13, 0.028],
        [-1.92, 0.98, s * 0.35, 0.258, 0.256, 0.215, 0.06, 0.04],
      );
  }
  return surface(f);
}
export function animal(b) {
  const root = new T.Group(),
    r = createRng(304).float,
    N = createNoise3D(r),
    materials = [],
    cycle = { value: 0 },
    mode = { value: 0 },
    action = { value: new T.Vector4() };
  const rig = `uniform float cycle,mode;uniform vec4 action;vec3 pivot(vec3 p,vec2 center,float a){vec2 q=p.xy-center;p.xy=center+mat2(cos(a),sin(a),-sin(a),cos(a))*q;return p;}
 vec3 pose(vec3 p,float jaw,float tail,float ear){bool attack=mode==5.;float t=(attack?action.z:cycle)*6.2831853;bool run=mode==2.||attack;bool walk=mode==1.||run;float B=${b ? "1." : "0."};float front=1.-step(0.,p.x);float side=step(0.,p.z);float ground=1.-smoothstep(.17,.92,p.y);float membrane=step(1.5,jaw);if(membrane>.5)jaw=clamp((.985-p.y)/.12,0.,1.);float leg=(1.-jaw)*(1.-membrane)*ground*smoothstep(.18,.49,abs(p.x))*smoothstep(-1.34,-1.02,p.x);float head=(1.-smoothstep(-1.36,-.86,p.x))*max(smoothstep(.4,1.05,p.y),1.-smoothstep(-1.34,-1.12,p.x));float a=t+side*3.14159+front*(run?2.85:1.57);float strength=attack?action.w:1.;float swing=(run?(.28+.11*B):.245)*strength;float lift=max(0.,sin(a))*strength;float bob=walk?-.044*cos(2.*t)*strength:.009*sin(t);float dip=mode==3.?.58+.05*sin(t*2.):.026*sin(t);float show=mode==4.?pow(.5-.5*cos(t),2.):0.;
 if(attack){dip=action.y;show=action.x;}
 if(tail>.5){p.z+=.257*sin(t)*smoothstep(1.18,1.63,p.x);p.x+=.056*sin(2.*t)*(1.-smoothstep(.5,.98,p.y));}
 else if(walk){p.x+=leg*swing*cos(a);p.y+=leg*lift*(run?.235:.143);p.x+=sin(a)*leg*(1.-ground)*.17*(front-.5);}
 if(B<.5){float skull=max(membrane,max(head,jaw));skull=max(skull,smoothstep(1.18,1.42,p.y)*(1.-smoothstep(-1.29,-.58,p.x)));
 float liftHead=1.21*show;float dropJaw=.60*smoothstep(0.,.83,show);
 float gape=mix(-liftHead,dropJaw,jaw);
 p.z*=1.-.13*show*skull*(1.-smoothstep(1.17,1.4,p.y))*exp(-16.*pow(abs(p.x+1.35),2.));
 p=pivot(p,vec2(-1.19,.94),skull*(gape+dip));
 p.y+=skull*show*.13;p.x-=skull*show*.135;}
 else p=pivot(p,vec2(-.75,1.26),head*(dip*(attack?1.:.68)-show*.23));p.z+=head*show*B*.18*sin(3.*t);p.y+=bob*(1.-ground)+ear*.022*sin(4.*t)*smoothstep(1.42,1.65,p.y);p.z*=1.+.018*sin(t)*(1.-ground);return p;}`;
  function material(
    color,
    roughness = 0.73,
    jaw = 0,
    tail = 0,
    ear = 0,
    vertexColors = false,
  ) {
    const m = new T.MeshStandardMaterial({
      color,
      roughness,
      vertexColors,
      side: T.DoubleSide,
    });
    m.userData = { jaw, tail, ear };
    bind(m, jaw, tail, ear);
    materials.push(m);
    return m;
  }
  function bind(m, j = 0, l = 0, e = 0) {
    m.customProgramCacheKey = () => [b, j, l, e].join(":");
    m.onBeforeCompile = (u) => {
      u.uniforms.cycle = cycle;
      u.uniforms.action = action;
      u.uniforms.mode = mode;
      u.vertexShader =
        rig +
        "\n" +
        u.vertexShader.replace(
          "#include <begin_vertex>",
          `vec3 transformed=pose(position,${j}.,${l}.,${e}.);`,
        );
    };
  }
  function add(g, m) {
    const o = new T.Mesh(g, m);
    o.frustumCulled = false;
    root.add(o);
    o.castShadow = true;
    o.customDepthMaterial = new T.MeshDepthMaterial({
      depthPacking: T.RGBADepthPacking,
    });
    const { jaw, tail, ear } = m.userData;
    bind(o.customDepthMaterial, jaw, tail, ear);
    return o;
  }
  function oval(x, y, z, w, h, d, m, angle = 0) {
    return add(
      new T.SphereGeometry(1, 32, 22)
        .scale(w, h, d)
        .rotateZ(angle)
        .translate(x, y, z),
      m,
    );
  }
  function sweep(points, widths, m, flat = 1) {
    const curve = new T.CatmullRomCurve3(points.map((p) => V(...p))),
      g = new T.TubeGeometry(curve, 40, 1, 16, false),
      p = g.attributes.position;
    for (let i = 0; i <= 40; i++) {
      const t = i / 40,
        u = t * (widths.length - 1),
        k = min(widths.length - 2, Math.floor(u)),
        radius = widths[k] + (widths[k + 1] - widths[k]) * (u - k),
        c = curve.getPointAt(t);
      for (let j = 0; j <= 16; j++) {
        const n = i * 17 + j,
          d = V().fromBufferAttribute(p, n).sub(c).multiplyScalar(radius);
        d.y *= flat;
        d.add(c);
        p.setXYZ(n, ...d.toArray());
      }
    }
    g.computeVertexNormals();
    return add(g, m);
  }
  function skin(g, jaw = 0) {
    let p = g.attributes.position,
      colors = [];
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i),
        tone = N(x * 4, y * 4, z * 4) * 0.11 + N(x * 32, y * 32, z * 32) * 0.09;
      const col = b
        ? new T.Color(0x271914).lerp(
            new T.Color(0x754a2e),
            sat(0.68 + x * 0.9 + tone),
          )
        : new T.Color(0x534944).lerp(
            new T.Color(0x9a6861),
            sat(0.19 + tone + (0.88 - y) * 0.68 + max(0, -x - 1.36) * 0.5),
          );
      col.multiplyScalar(0.75 + tone + 0.18 * y);
      colors.push(col.r, col.g, col.b);
    }
    if (!b && !jaw) {
      // Fine compression folds at shoulder, cheeks and hock.
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i),
          y = p.getY(i),
          z = p.getZ(i),
          a = x + 0.23 * (y - 1) ** 2 + 0.017 * N(x * 4, y * 4, z * 4);
        const neck = Math.exp(-(((a + 1.08) / 0.2) ** 2)),
          hip = Math.exp(-(((a - 0.72) / 0.2) ** 2));
        const fold =
          (neck + hip) * (0.011 * sin(88 * a) + 0.008 * sin(44 * a)) +
          0.009 * Math.exp(-(((y - 0.34) / 0.2) ** 2)) * sin(72 * y + 4 * x);
        p.setZ(i, z + fold * Math.sign(z) * sat(abs(z) * 4));
      }
      g.computeVertexNormals();
    }
    g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    const m = material(0xffffff, b ? 0.9 : 0.46, jaw, 0, 0, true);
    const map = new Uint8Array(256 * 256);
    for (let i = 0; i < map.length; i++) map[i] = r() * 255;
    const tex = new T.DataTexture(map, 256, 256, T.RedFormat);
    tex.needsUpdate = true;
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.magFilter = T.LinearFilter;
    const uv = [];
    for (let i = 0; i < p.count; i++)
      uv.push(
        p.getX(i) * 0.65 + p.getZ(i) * 0.21,
        p.getY(i) * 0.62 + p.getZ(i) * 0.36,
      );
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    m.bumpMap = tex;
    m.bumpScale = 0.003;
    return add(g, m);
  }
  const body = skin(anatomy(b)),
    black = material(0x100d0c, 0.4),
    nose = material(b ? 0x282123 : 0x75504e, 0.38),
    rim = material(b ? 0x38231b : 0x604646),
    iris = material(0x512b13, 0.17),
    gloss = material(0x090704, 0.1),
    hoof = material(b ? 0x241f1b : 0x665753),
    horn = material(0xc7cbd0, 0.24),
    steel = material(0x555e65, 0.28),
    brass = material(0xd19853, 0.31),
    inside = material(0x411e21, 0.61, 1),
    enamel = material(0xe4ce9e, 0.42, 1),
    ear = material(b ? 0x352017 : 0x513c3b, 0.69, 0, 0, 1),
    tail = material(b ? 0x50321e : 0x644c43, 0.77, 0, 1);
  for (const m of [horn, steel, brass]) {
    m.metalness = 0.92;
    m.envMapIntensity = 2.25;
  }
  if (!b) {
    skin(
      surface([
        [-1.67, 0.752, 0, 0.561, 0.219, 0.482, -0.01, 0.05],
        [-1.28, 0.885, 0, 0.295, 0.285, 0.407, 0.28, 0.057],
        [-2, 0.772, 0, 0.229, 0.175, 0.51, 0, 0.035],
      ]),
      1,
    );
    oval(-1.71, 0.882, 0, 0.49, 0.092, 0.446, inside);
    oval(-1.72, 0.94, 0, 0.41, 0.075, 0.32, material(0xb86c72, 0.43, 1));
    oval(-1.75, 0.774, 0, 0.449, 0.107, 0.406, material(0x672835, 0.51));
    for (let k = 0; k < 6; k++)
      oval(
        -1.55 - k * 0.076,
        0.687,
        0,
        0.026,
        0.024,
        0.251,
        material(0x974f4f, 0.56),
      );
  }
  for (const s of [-1, 1]) {
    const x = b ? -1.527 : -1.387,
      y = b ? 1.195 : 1.486,
      z = s * (b ? 0.313 : 0.406);
    oval(x, y, z, 0.067, 0.052, 0.042, rim);
    oval(x - 0.014, y, z + s * 0.024, 0.043, 0.033, 0.032, iris);
    oval(x - 0.023, y, z + s * 0.039, 0.032, 0.027, 0.023, gloss);
    oval(
      x - 0.036,
      y + 0.011,
      z + s * 0.056,
      0.006,
      0.005,
      0.005,
      material(0xffedd3),
    );
    if (b) {
      const path = [
        [-1.29, 1.406, s * 0.265],
        [-1.324, 1.455, s * 0.474],
        [-1.412, 1.473, s * 0.722],
        [-1.57, 1.559, s * 0.913],
        [-1.679, 1.759, s * 0.974],
        [-1.724, 1.968, s * 0.925],
      ];
      sweep(path, [0.132, 0.123, 0.093, 0.065, 0.032, 0.001], horn);
      const axis = new T.CatmullRomCurve3(path.map((p) => V(...p)));
      for (const [u, w, len, m] of [
        [0.075, 0.159, 0.132, steel],
        [0.144, 0.149, 0.029, brass],
        [0.195, 0.136, 0.055, steel],
        [0.304, 0.115, 0.027, steel],
        [0.47, 0.098, 0.018, steel],
        [0.62, 0.071, 0.014, brass],
      ]) {
        const tangent = axis.getTangentAt(u),
          pos = axis.getPointAt(u),
          q = new T.Quaternion().setFromUnitVectors(V(0, 1, 0), tangent);
        add(
          new T.CylinderGeometry(w, w * 1.04, len, 36)
            .applyQuaternion(q)
            .translate(...pos.toArray()),
          m,
        );
        if (u === 0.075)
          for (let k = 0; k < 8; k++) {
            const a = (k * PI) / 4;
            const bolt = V(cos(a) * w, 0, sin(a) * w)
              .applyQuaternion(q)
              .add(pos);
            oval(...bolt.toArray(), 0.019, 0.019, 0.019, horn);
          }
      }
      sweep(
        [
          [-1.16, 1.29, s * 0.292],
          [-1.075, 1.298, s * 0.464],
          [-0.99, 1.38, s * 0.57],
        ],
        [0.054, 0.094, 0.002],
        ear,
        0.71,
      );
      oval(-1.843, 0.747, s * 0.081, 0.093, 0.116, 0.124, nose, 0.39);
      oval(-1.914, 0.784, s * 0.106, 0.026, 0.045, 0.043, black, 0.46);
      sweep(
        [
          [-1.864, 0.658, 0],
          [-1.79, 0.646, s * 0.131],
          [-1.583, 0.694, s * 0.177],
        ],
        [0.007, 0.01, 0.001],
        black,
      );
    } else {
      // Fan of cheek tissue with continuously blended mandibular weights.
      const web = [],
        faces = [];
      for (let j = 0; j <= 26; j++)
        for (let i = 0; i <= 14; i++) {
          const u = i / 14,
            t = j / 26;
          web.push(
            -1.17 - u * (0.33 - 0.12 * sin(PI * t)),
            0.985 - 0.12 * t,
            s * (0.32 + 0.109 * u - 0.044 * sin(PI * t)),
          );
          const k = j * 15 + i;
          if (i && j) faces.push(k - 16, k - 15, k, k - 16, k, k - 1);
        }
      const cheek = new T.BufferGeometry();
      cheek.setAttribute("position", new T.Float32BufferAttribute(web, 3));
      cheek.setIndex(faces);
      cheek.computeVertexNormals();
      add(cheek, material(0x883c40, 0.47, 2));
      const upper = material(0xd5b488, 0.38);
      sweep(
        [
          [-1.873, 0.871, s * 0.347],
          [-1.911, 0.753, s * 0.356],
          [-1.951, 0.68, s * 0.352],
        ],
        [0.069, 0.052, 0.009],
        upper,
      );
      for (let k = 0; k < 2; k++)
        oval(-2.092, 0.821, s * (0.062 + k * 0.123), 0.063, 0.102, 0.05, upper);
      oval(-2.125, 1.278, s * 0.273, 0.067, 0.029, 0.052, black, 0.54);
      // Rolled pinna with a recessed concha and narrow attachment at the skull.
      const pinna = new T.BufferGeometry();
      const verts = [],
        indices = [],
        colors = [];
      for (let k = 0; k <= 12; k++)
        for (let j = 0; j < 36; j++) {
          const a = (j * PI) / 18,
            q = k / 12,
            u = q * cos(a),
            w = q * sin(a),
            edge = Math.exp(-(((q - 0.83) / 0.17) ** 2));
          verts.push(
            -1.013 - 0.045 * edge + 0.038 * w + 0.025 * u,
            1.564 + w * 0.115,
            s * (0.343 + u * 0.082 * (1 + 0.3 * w) + 0.052 * w),
          );
          const c = new T.Color(0x492423).lerp(
            new T.Color(0x987069),
            0.15 + 0.69 * edge,
          );
          colors.push(c.r, c.g, c.b);
          if (k) {
            const m = k * 36 + j,
              n = k * 36 + ((j + 1) % 36);
            indices.push(m - 36, m, n, n, n - 36, m - 36);
          }
        }
      pinna.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
      pinna.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
      pinna.setIndex(indices);
      pinna.computeVertexNormals();
      add(pinna, material(0xffffff, 0.65, 0, 0, 1, true));
      oval(-0.971, 1.494, s * 0.309, 0.066, 0.105, 0.066, ear, -0.12);
      sweep(
        [
          [-1.99, 0.845, s * 0.345],
          [-2.082, 1.013, s * 0.336],
          [-2.07, 1.155, s * 0.301],
        ],
        [0.068, 0.048, 0.004],
        enamel,
      );
      sweep(
        [
          [-1.29, 0.88, s * 0.367],
          [-1.68, 0.848, s * 0.484],
          [-2.052, 0.85, s * 0.474],
          [-2.217, 0.84, s * 0.36],
          [-2.24, 0.82, 0],
        ],
        [0.012, 0.019, 0.016, 0.013, 0.011],
        inside,
      );
      for (let i = 0; i < 3; i++)
        oval(
          -2.138,
          0.961,
          s * (0.047 + i * 0.085),
          0.046,
          0.081,
          0.039,
          enamel,
        );
    }
    for (const X of b ? [-0.635, 0.813] : [-0.929, 0.961]) {
      const Z = s * (b ? (X < 0 ? 0.34 : 0.297) : 0.384);
      if (b) {
        // Paired toe shells, independent tread blocks and fetlock collar.
        for (const side of [-1, 1]) {
          const z = Z + side * 0.069;
          for (const [y, w, h, d, m] of [
            [0.025, 0.34, 0.047, 0.131, steel],
            [0.108, 0.319, 0.139, 0.128, horn],
            [0.173, 0.25, 0.045, 0.115, steel],
          ]) {
            const g = new RoundedBoxGeometry(w, h, d, 3, 0.022),
              p = g.attributes.position;
            for (let i = 0; i < p.count; i++)
              p.setX(i, p.getX(i) + p.getY(i) * 0.37);
            g.computeVertexNormals();
            add(g.translate(X - 0.017, y, z), m);
          }
          for (const dx of [-0.092, 0.048])
            oval(X + dx, 0.103, z + side * 0.065, 0.018, 0.018, 0.011, brass);
        }
        for (const [y, w, h, m] of [
          [0.212, 0.126, 0.075, steel],
          [0.246, 0.128, 0.017, brass],
          [0.269, 0.113, 0.024, horn],
        ])
          add(
            new T.CylinderGeometry(w * 0.91, w, h, 28).translate(
              X + 0.032,
              y,
              Z,
            ),
            m,
          );
        continue;
      }
      for (let i = 0; i < (b ? 2 : 4); i++) {
        const offset = b ? (i - 0.5) * 0.092 : (i - 1.5) * 0.079;
        oval(
          X - (b ? 0 : 0.154),
          b ? 0.078 : 0.065,
          Z + offset,
          b ? 0.133 : 0.091,
          b ? 0.08 : 0.062,
          b ? 0.046 : 0.052,
          hoof,
          0.045,
        );
      }
    }
  }
  sweep(
    b
      ? [
          [1.18, 1.51, 0],
          [1.327, 1.18, 0],
          [1.35, 0.766, 0],
          [1.322, 0.533, 0],
        ]
      : [
          [1.36, 1.285, 0],
          [1.545, 1.084, 0],
          [1.576, 0.919, 0],
        ],
    [0.048, 0.037, 0.027, 0.017],
    tail,
  );
  if (b)
    sweep(
      [
        [1.35, 0.7, 0],
        [1.334, 0.553, 0],
        [1.298, 0.389, 0],
      ],
      [0.029, 0.07, 0.001],
      material(0x281b14, 0.88, 0, 1),
    );
  let fur;
  if (b) {
    const sampler = new MeshSurfaceSampler(body).setRandomGenerator(r).build(),
      p = V(),
      n = V(),
      xyz = [],
      rgb = [];
    for (let i = 0; i < 154000; i++) {
      sampler.sample(p, n);
      if (
        p.y < 0.25 ||
        p.x < -1.74 ||
        (p.x < -1.43 && abs(p.y - 1.195) < 0.069 && abs(p.z) > 0.24)
      )
        continue;
      const mane = sat((0.06 - p.x) * 2.35),
        beard = sat((-p.x - 1.08) * 6) * sat((0.842 - p.y) * 9),
        curl = N(p.x * 16, p.y * 16, p.z * 16),
        len =
          (0.014 + 0.118 * mane + 0.109 * beard) *
          (0.58 + r() * 0.62 + 0.14 * curl) *
          (p.y < 0.69 && p.x > -0.93 ? 0.52 : 1);
      let c = new T.Color(0x291910).lerp(
        new T.Color(0x92613b),
        sat(0.2 + 0.65 * p.x + 0.38 * (p.y - 1) + 0.16 * curl + 0.21 * r()),
      );
      if (p.x < -1) c.multiplyScalar(0.55);
      c.multiplyScalar(0.45 + r() * 0.96);
      let q = p.clone();
      for (let j = 1; j <= 4; j++) {
        const t = j / 4,
          h = p
            .clone()
            .addScaledVector(n, len * (0.36 * t + 0.29 * sin(t * 2.6)));
        h.y -= len * t * t * 0.8;
        h.x += len * (0.34 + 0.2 * curl) * t;
        h.z += len * (0.14 * curl * t + 0.056 * sin(t * 6 + i));
        xyz.push(...q.toArray(), ...h.toArray());
        rgb.push(c.r * 0.84, c.g * 0.84, c.b * 0.84, c.r, c.g, c.b);
        q = h;
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
    const m = new T.LineBasicMaterial({ vertexColors: true });
    bind(m);
    fur = new T.LineSegments(g, m);
    root.add(fur);
  }
  return {
    root,
    fur,
    materials,
    update(t, k, a) {
      if (a) action.value.set(a.gape, a.dip, a.stride, a.drive);
      cycle.value = t;
      mode.value = k;
    },
  };
}
