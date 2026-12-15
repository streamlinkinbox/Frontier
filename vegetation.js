import * as T from "three";
const { sin, cos, PI, pow, abs } = Math;
// Parametric leaf surfaces. Width rows carry the midrib, folded lamina and margins.
export function specimen(kind, detail, random) {
  const positions = [],
    colors = [],
    indices = [],
    uv = [];
  function surface(rows, cols, point) {
    const stride = cols + 1;
    for (let i = 0; i <= rows; i++)
      for (let j = 0; j <= cols; j++) {
        const t = i / rows,
          s = (j / cols) * 2 - 1,
          k = positions.length / 3;
        const [x, y, z, g] = point(t, s);
        positions.push(x, y, z);
        uv.push(s, t);
        colors.push(g * (0.22 + 0.2 * t), g, g * (kind === 1 ? 0.29 : 0.19));
        if (i && j)
          indices.push(k - stride - 1, k - stride, k, k - stride - 1, k, k - 1);
      }
  }
  const res = [4, 9, 22][detail],
    width = [1, 4, 10][detail];
  if (kind === 2) {
    // Notched, crinkled floating pads
    const phase = random() * 6;
    surface(res, [12, 28, 72][detail], (r, s) => {
      const a = s * 2.99,
        l = r * (0.28 + 0.012 * sin(a * 11 + phase) + 0.007 * sin(a * 23));
      return [
        cos(a) * l,
        0.015 + r * r * (0.02 + 0.012 * sin(a * 7 + phase)),
        sin(a) * l,
        0.13 + 0.1 * r + 0.024 * cos(16 * a),
      ];
    });
  } else
    for (let i = 0; i < (kind === 1 ? 7 : 10); i++) {
      const a = i * 2.4 + random() * 0.65,
        c = cos(a),
        d = sin(a),
        L = 0.33 + random() * 0.56,
        H = 0.26 + random() * 0.54,
        k = 0.21 + random() * 0.23;
      const local = (x, y, z, g) => [c * x - d * z, y, d * x + c * z, g];
      if (kind === 1) {
        // Arching fern rachis with opposing pinnae
        const axis = (t, b, y, g) =>
          local(L * t + 0.09 * t * t, H * (1.6 * t - 1.23 * t * t) + y, b, g);
        surface(res, 1, (t, s) => axis(t, s * 0.008, 0, k));
        for (let j = 0; j < (detail ? 14 : 8); j++)
          for (const side of [-1, 1]) {
            const u = 0.16 + (0.81 * j) / (detail ? 14 : 8),
              span = 0.18 * sin(PI * pow(u, 0.78)) + 0.028;
            surface([2, 4, 8][detail], [1, 2, 4][detail], (t, s) =>
              axis(
                u + t * 0.106 + s * (detail ? 0.033 : 0.059) * sin(PI * t),
                side * t * span,
                0.03 * sin(t * PI) - 0.028 * t * t + 0.009 * abs(s),
                k * (0.54 + 0.42 * t + 0.18 * u),
              ),
            );
          }
      } else {
        const twist = random() - 0.5,
          w = 0.073 + random() * 0.089;
        surface(res, width, (t, s) => {
          const blade = Math.max(0, (t - 0.31) / 0.69),
            b =
              w *
              s *
              (0.025 + pow(sin(PI * pow(blade, 0.65)), 0.76)) *
              (1 + 0.044 * sin(32 * t));
          const fold =
            abs(b) * (0.31 + 0.16 * sin(t * 10)) +
            b * twist +
            0.011 * sin(26 * t) * s * s * blade;
          return local(
            L * pow(t, 1.75),
            H * t + 0.23 * sin(PI * t) - 0.24 * t ** 5 + fold,
            b,
            k *
              (0.16 + 0.84 * t) *
              (1 + 0.17 * cos(PI * s) + 0.18 * abs(s) ** 6),
          );
        });
      }
    }
  const geo = new T.BufferGeometry();
  geo.setIndex(indices);
  for (const [key, data, size] of [
    ["position", positions, 3],
    ["color", colors, 3],
    ["uv", uv, 2],
  ])
    geo.setAttribute(key, new T.Float32BufferAttribute(data, size));
  geo.computeVertexNormals();
  return geo;
}
export function plantMarsh(scene, cam, height, noise, rand, time) {
  const material = new T.MeshStandardMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    roughness: 0.46,
  });
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { time, player: { value: cam.position } });
    s.vertexShader =
      `uniform float time;uniform vec3 player;varying vec2 leaf;\n` +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        `leaf=uv;vec3 transformed=position;
 vec3 p=(instanceMatrix*vec4(position,1.)).xyz;vec2 delta=p.xz-player.xz;
 float influence=max(0.,1.-length(delta))*max(0.,1.-abs(player.y-p.y)*.45);
 float wave=sin(time*1.8+dot(p.xz,vec2(.8,.6))+.5*position.y);
 vec2 push=position.y*(vec2(.076,.04)*wave+delta*influence*1.65);
 transformed+=transpose(mat3(instanceMatrix))*vec3(push.x,0.,push.y);`,
      );
    s.fragmentShader =
      `varying vec2 leaf;\n` +
      s.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
 float x=abs(leaf.x);float vein=leaf.y*13.-x*.79-x*x*.42;
 float ribs=pow(.5+.5*cos(6.283*vein),18.)*(1.-x);
 diffuseColor.rgb*=1.+.19*ribs+.34*exp(-x*44.)+.045*sin(leaf.y*92.+leaf.x*63.);
 `,
      );
  };
  const groups = Array.from({ length: 9 }, () => []),
    obj = new T.Object3D();
  for (let i = 0; i < 41000; i++) {
    const x = (rand() - 0.5) * (i % 3 ? 144 : 26),
      z = rand() * 360 - 284,
      h = height(x, z),
      patch = noise(x * 0.36, z * 0.36);
    if (h < -0.51 || h > 0.46 || patch < -0.28) continue;
    const kind =
      h < -0.16 ? 2 : h > 0.065 && noise(x * 0.64, z * 0.64) > 0.04 ? 1 : 0;
    if (kind === 2 && (patch < 0.37 || rand() < 0.32)) continue;
    obj.position.set(x, kind === 2 ? 0 : h - 0.047, z);
    obj.rotation.y = rand() * 6.28;
    obj.scale.setScalar((0.56 + rand() * 0.62) * (kind === 1 ? 1.15 : 1));
    obj.updateMatrix();
    groups[kind * 3 + Math.floor(rand() * 3)].push(obj.matrix.clone());
  }
  // Compact visible instances by distance so close plants can afford thousands of triangles.
  let seed = 417;
  const random = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const batches = groups.map((plants, index) =>
    [0, 1, 2].map((level) => {
      seed = index + 417;
      const batch = new T.InstancedMesh(
        specimen(Math.floor(index / 3), level, random),
        material,
        plants.length,
      );
      batch.receiveShadow = true;
      batch.frustumCulled = false;
      scene.add(batch);
      return batch;
    }),
  );
  const last = new T.Vector3(Infinity, 0, 0);
  return () => {
    if (last.distanceToSquared(cam.position) < 1) return;
    last.copy(cam.position);
    groups.forEach((plants, i) => {
      const list = batches[i];
      for (const batch of list) batch.count = 0;
      for (const m of plants) {
        const a = m.elements,
          d =
            (a[12] - last.x) ** 2 +
            (a[14] - last.z) ** 2 +
            (a[13] - last.y) ** 2;
        if (d > 68 ** 2) continue;
        const batch = list[d < 8 ** 2 ? 2 : d < 21 ** 2 ? 1 : 0];
        batch.setMatrixAt(batch.count++, m);
      }
      for (const batch of list) {
        batch.visible = batch.count > 0;
        batch.instanceMatrix.needsUpdate = true;
      }
    });
  };
}
