import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
const { sin, cos, PI } = Math,
  V = (...v) => new T.Vector3(...v);
// Giant kelp: each blade starts on a short neck behind a buoyant gas bladder.
function frond(rand, high) {
  const parts = [],
    phase = rand() * 6;
  const axis = (t) =>
    V(
      0.21 * sin(10 * t + phase) * t + 0.68 * t * t + 0.49 * t,
      10 * t,
      0.48 * sin(t * 6) * t,
    );
  function tube(points, r, steps = 10) {
    parts.push(
      new T.TubeGeometry(
        new T.CatmullRomCurve3(points),
        steps,
        r,
        high ? 8 : 4,
        false,
      ),
    );
  }
  tube(
    Array.from({ length: 35 }, (_, i) => axis(i / 34)),
    0.029,
    48,
  );
  // Branching haptera form an interwoven low mound, not elevated prop roots.
  for (let i = 0; i < (high ? 17 : 6); i++) {
    const a = i * 2.4 + rand(),
      r = 0.14 + rand() * 0.19;
    const point = (t, h, offset = 0) =>
      V(
        r * t * cos(a + t * 0.63 + offset),
        h,
        r * t * sin(a + t * 0.63 + offset),
      );
    const joint = point(0.58, 0.095);
    tube(
      [
        axis(0.017 + rand() * 0.009),
        point(0.31, 0.165, rand() * 0.5),
        joint,
        point(0.8, 0.077),
        point(1, -0.08),
      ],
      0.018 + rand() * 0.013,
      8,
    );
    if (high)
      for (const side of [-1, 1])
        tube(
          [
            joint,
            point(0.72, 0.103, side * 0.28),
            point(0.94, 0.061, side * 0.52),
            point(1.19, -0.08, side * 0.47),
          ],
          0.012,
          6,
        );
  }
  for (let i = 0; i < 39; i++) {
    const t = 0.072 + i * 0.0237,
      start = axis(t),
      a = i * 2.4 + rand() * 0.77,
      L = 0.94 + rand() * 0.93 + 0.34 * t,
      w = 0.052 + rand() * 0.063;
    const dir = V(0.63 * cos(a), 0.78, 0.63 * sin(a)).normalize();
    const tip = start.clone().addScaledVector(dir, 0.188);
    // Elongated pneumatocyst in line between stipe and blade base.
    const sac = new T.SphereGeometry(1, high ? 10 : 5, high ? 10 : 5);
    const attr = sac.attributes.position;
    for (let k = 0; k < attr.count; k++) {
      const h = attr.getY(k),
        r = 0.036 * (1 + 0.31 * h);
      attr.setXYZ(k, r * attr.getX(k), 0.083 * h, r * attr.getZ(k));
    }
    sac.computeVertexNormals();
    sac.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0, 1, 0), dir));
    sac.translate(...start.clone().addScaledVector(dir, 0.113).toArray());
    parts.push(sac);
    tube(
      [
        start,
        start.clone().addScaledVector(dir, 0.024),
        start.clone().addScaledVector(dir, 0.049),
      ],
      0.011,
      2,
    );
    const rows = high ? 33 : 10,
      cols = high ? 8 : 2,
      colors = [],
      pos = [],
      idx = [];
    const curl = rand() * 1.8 - 0.9;
    for (let j = 0; j <= rows; j++)
      for (let k = 0; k <= cols; k++) {
        const f = j / rows,
          s = (2 * k) / cols - 1,
          h = sin(PI * f),
          theta = a + curl * f * 0.88;
        const breadth =
          w *
          s *
          (0.07 + 0.93 * Math.pow(h, 0.59)) *
          (1 + 0.09 * sin(f * 51 + a));
        const r = f * L * (0.61 + 0.14 * f),
          twist = sin(f * 5 + phase) * 1.04;
        const flap = sin(37 * f + 2 * a + s * 0.72) * s * s * 0.018 * h;
        const kEdge = Math.abs(s),
          tone =
            0.44 + 0.34 * f + 0.22 * kEdge ** 4 + 0.19 * Math.exp(-s * s * 80);
        colors.push(tone * (1.14 + 0.1 * f), tone, tone * 0.72);
        pos.push(
          tip.x + r * cos(theta) - breadth * sin(theta) * cos(twist),
          tip.y +
            L * (f * (0.87 - 0.32 * f) + 0.09 * h) +
            breadth * sin(twist) +
            flap -
            0.015 * s * s * h +
            0.012 * h * Math.exp(-s * s * 65),
          tip.z + r * sin(theta) + breadth * cos(theta) * cos(twist),
        );
        const q = j * (cols + 1) + k;
        if (j && k)
          idx.push(q - cols - 2, q - cols - 1, q, q - cols - 2, q, q - 1);
      }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    parts.push(g);
  }
  for (const g of parts) {
    g.deleteAttribute("uv");
    if (!g.attributes.color)
      g.setAttribute(
        "color",
        new T.BufferAttribute(
          new Float32Array(g.attributes.position.count * 3).fill(0.74),
          3,
        ),
      );
  }
  return mergeGeometries(parts);
}
export function kelp(scene, terrain, rand, time, player) {
  const mat = new T.MeshStandardMaterial({
    roughness: 0.47,
    vertexColors: true,
    side: T.DoubleSide,
  });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { time, player: { value: player } });
    s.vertexShader =
      "uniform float time;uniform vec3 player;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        `vec3 transformed=position;vec3 p=(instanceMatrix*vec4(position,1.)).xyz;
 float t=max(position.y*.1,0.);float phase=time*1.07+p.z*.35+p.x*.32-t*4.;
 vec2 flow=t*vec2(.95*sin(phase)+.57,.37*cos(phase*.79));
 vec3 away=p-player;flow+=away.xz*max(0.,1.65-length(away))*min(1.,t*8.);
 transformed+=transpose(mat3(instanceMatrix))*vec3(flow.x,.05*t*sin(phase*3.),flow.y);
 transformed.y+=.036*sin(position.x*8.+position.y*4.+time*2.)*length(position.xz);`,
      );
    s.fragmentShader = s.fragmentShader.replace(
      "#include <opaque_fragment>",
      `outgoingLight+=diffuseColor.rgb*(gl_FrontFacing?.075:.21);\n#include <opaque_fragment>`,
    );
  };
  const batches = Array.from({ length: 5 }, () => {
    const state = [];
    return {
      state,
      models: [false, true].map((high) => {
        const m = new T.InstancedMesh(frond(rand, high), mat, 600);
        m.frustumCulled = false;
        scene.add(m);
        return m;
      }),
    };
  });
  for (let i = 0; i < 265; i++) {
    const x = i < 213 ? 7 + rand() * 36 : -18 + rand() * 12,
      z = i < 213 ? -23 + rand() * 51 : 7 + rand() * 18;
    if (terrain.rock(x, 4, z) < 1 || terrain.n(x * 0.16, 0, z * 0.16) < -0.36)
      continue;
    const y = terrain.floor(x, z);
    for (let j = 0; j < 3; j++) {
      const obj = new T.Object3D();
      obj.position.set(
        x + 0.067 * cos(j * 2.094),
        y - 0.045,
        z + 0.067 * sin(j * 2.094),
      );
      obj.rotation.y = rand() * 6.28;
      obj.scale.set(
        0.68 + rand() * 0.5,
        0.87 + rand() * 0.84,
        0.75 + rand() * 0.47,
      );
      obj.updateMatrix();
      const tint = new T.Color().setHSL(
        0.174 + rand() * 0.085,
        0.48 + rand() * 0.31,
        0.21 + rand() * 0.22,
      );
      batches[(i + j) % 5].state.push({ obj, tint });
    }
  }
  let last = V(1e4, 0, 0);
  return () => {
    if (last.distanceTo(player) < 1) return;
    last.copy(player);
    for (const { state, models } of batches) {
      for (const m of models) m.count = 0;
      for (const { obj, tint } of state) {
        const d = Math.hypot(
          player.x - obj.position.x,
          player.z - obj.position.z,
        );
        if (d > 35) continue;
        const m = models[+(d < 11)];
        m.setMatrixAt(m.count, obj.matrix);
        m.setColorAt(m.count++, tint);
      }
      for (const m of models) {
        m.instanceMatrix.needsUpdate = true;
        if (m.instanceColor) m.instanceColor.needsUpdate = true;
        m.visible = m.count > 0;
      }
    }
  };
}
