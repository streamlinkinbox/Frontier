import * as T from "three";
const { sin, cos, PI, abs, max, sqrt, exp } = Math;
// Longitudinal loft, local forward -Z. Cross sections describe melon, trunk and caudal stock.
export function orca(id) {
  const root = new T.Group(),
    time = { value: 0 },
    power = { value: 1 },
    skin = new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.37,
      side: T.DoubleSide,
    });
  skin.onBeforeCompile = (s) => {
    s.uniforms.stroke = time;
    s.uniforms.power = power;
    s.vertexShader =
      "uniform float stroke,power;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
 float tail=smoothstep(-1.,11.,position.z);float phase=stroke-position.z*.24;
 transformed.y+=power*(tail*tail*2.85*sin(phase)+.095*sin(stroke));
 transformed.z-=tail*tail*.42*power*abs(sin(phase));
 transformed.x+=.12*sin(phase)*tail;`,
      );
  };
  const dark = new T.Color(0x111921),
    white = new T.Color(0xe4efec),
    grey = new T.Color(0x687b82);
  function loft(n, m, sample) {
    const xyz = [],
      colors = [],
      index = [];
    for (let i = 0; i <= n; i++)
      for (let j = 0; j < m; j++) {
        const [x, y, z, col = dark] = sample(i / n, (2 * PI * j) / m);
        xyz.push(x, y, z);
        colors.push(col.r, col.g, col.b);
        if (i < n) {
          const a = i * m + j,
            b = i * m + ((j + 1) % m);
          index.push(a, b, a + m, b, b + m, a + m);
        }
      }
    const g = new T.BufferGeometry();
    g.setIndex(index);
    g.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    g.computeVertexNormals();
    const mesh = new T.Mesh(g, skin);
    root.add(mesh);
    return mesh;
  }
  const sections = [
    [-11, 0, 0, -0.55],
    [-10.75, 0.95, 0.82, -0.38],
    [-10, 1.58, 1.57, -0.13],
    [-8.8, 1.97, 2.03, 0],
    [-6.4, 2.32, 2.29, 0.05],
    [-3, 2.44, 2.44, 0.04],
    [0, 2.23, 2.28, 0.02],
    [3, 1.76, 1.85, 0],
    [6, 1.06, 1.28, -0.05],
    [8, 0.59, 0.88, -0.06],
    [10, 0.46, 0.47, -0.09],
    [11, 0.18, 0.16, -0.07],
    [11.3, 0, 0, 0],
  ];
  function profile(t) {
    let f = t * (sections.length - 1),
      i = Math.min(sections.length - 2, Math.floor(f)),
      u = f - i;
    return sections[i].map((b, k) => {
      const a = (sections[i - 1] || sections[i])[k],
        c = sections[i + 1][k],
        d = (sections[i + 2] || sections[i + 1])[k];
      return (
        b +
        0.5 *
          u *
          (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a)))
      );
    });
  }
  loft(258, 160, (t, a) => {
    const [z, w, h, off] = profile(t),
      x = w * cos(a),
      y = h * sin(a) + off,
      yy = sin(a);
    let col = dark.clone().multiplyScalar(0.74 + 0.33 * (1 + yy));
    const jaw =
      -0.78 +
      0.42 * exp(-(((z + 10) / 2.4) ** 2)) +
      0.34 * exp(-(((z - 3) / 2.3) ** 2));
    if (
      yy < jaw ||
      ((z + 7.18) / 1.39) ** 2 + ((y - 0.49 - 0.21 * (z + 7.18)) / 0.54) ** 2 <
        1
    )
      col = white;
    if (
      z > 0 &&
      ((z - 1.55 + 0.95 * yy) / 1.7) ** 2 + ((yy - 1.02) / 0.57) ** 2 < 1 &&
      z > 0.65 + 1.4 * (1 - yy)
    )
      col = grey;
    if (z < -7.6 && abs(y + 0.79 + 0.045 * (z + 8) ** 2) < 0.06)
      col = new T.Color(0x06080a);
    if (abs(z + 3 + id * 0.46 + 1.7 * y) < 0.05 && abs(y - 0.35) < 0.43)
      col = grey;
    return [x, y, z, col];
  });
  // Tapered foil sections for the dorsal, paired paddles and swept notched flukes.
  loft(62, 42, (u, a) => {
    const b = (1 - u) ** 0.61;
    return [
      0.37 * b * cos(a) + id * 0.065 * u * u,
      1.88 + (4.9 - id * 0.45) * u,
      -0.77 + u * (1.1 + id * 0.19) + b * 1.7 * sin(a),
    ];
  });
  for (const side of [-1, 1]) {
    const paddle = loft(62, 42, (u, a) => {
      let w = sqrt(max(0, 1 - u * u));
      return [
        side * (1.56 + 3.75 * u),
        -1.24 - 1.55 * u + 0.28 * w * cos(a),
        -5.5 + 2 * u + 1.61 * w * sin(a),
      ];
    });
    paddle.userData.paddle = side;
    loft(74, 48, (u, a) => {
      const w = (1 - u) ** 0.71 * (0.8 + u * 2.6);
      return [
        side * 5.1 * u,
        -0.12 + 0.41 * w * cos(a) - 0.34 * u * u,
        10.27 + 2.72 * u + 1.52 * w * sin(a),
        cos(a) < -0.5 ? white : dark,
      ];
    });
    const eye = new T.Mesh(
      new T.SphereGeometry(0.127, 20, 12),
      new T.MeshStandardMaterial({ color: 0x04080d, roughness: 0.12 }),
    );
    eye.position.set(side * 1.9, -0.23, -9.06);
    root.add(eye);
  }
  const blow = new T.Mesh(
    new T.TorusGeometry(0.17, 0.051, 8, 22),
    new T.MeshStandardMaterial({ color: 0x070f13 }),
  );
  blow.rotation.x = PI / 2;
  blow.position.set(0, 2.345, -6.4);
  root.add(blow);
  root.scale.setScalar(1.21 - id * 0.062);
  let yaw = 0,
    bank = 0;
  return {
    root,
    update(o, dt) {
      root.position.copy(o.p);
      const angle = Math.atan2(-o.v.x, -o.v.z),
        turn = Math.atan2(sin(angle - yaw), cos(angle - yaw));
      yaw += turn * Math.min(1, dt * 3);
      bank += (-turn * 0.31 - bank) * Math.min(1, dt * 3);
      root.rotation.set(
        Math.atan2(o.v.y, Math.hypot(o.v.x, o.v.z)),
        yaw,
        bank,
        "YXZ",
      );
      time.value = o.phase;
      power.value = 0.32 + 0.042 * o.v.length();
      for (const m of root.children)
        if (m.userData.paddle) m.rotation.z = bank * 0.19;
    },
  };
}
