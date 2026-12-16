import * as T from "three";
// Stations in the reference image's vertical coordinate system, nose to skirt.
export function shuttle(root) {
  root.scale.setScalar(0.15);
  root.rotation.y = 0.53;
  const porcelain = new T.MeshStandardMaterial({
      color: 0xf5efe7,
      roughness: 0.54,
      side: T.DoubleSide,
    }),
    shade = porcelain.clone(),
    glass = porcelain.clone(),
    seam = porcelain.clone();
  shade.color.setHex(0xb7b2ac);
  glass.color.setHex(0x17212a);
  glass.roughness = 0.15;
  seam.color.setHex(0x544f4e);
  // Bake the high-bay side light into local normals without relighting the other halls.
  for (const m of [porcelain, shade, glass, seam]) m.vertexColors = true;
  function mesh(g, m) {
    const n = g.attributes.normal,
      colors = [];
    for (let i = 0; i < n.count; i++) {
      const light =
        0.35 +
        0.86 *
          Math.max(0, 0.84 * n.getX(i) + 0.42 * n.getY(i) + 0.34 * n.getZ(i));
      colors.push(light, light, light);
    }
    g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    const o = new T.Mesh(g, m);
    root.add(o);
    return o;
  }
  // Closed transverse sections. Last two columns control fore/aft camber and flattening.
  function shell(rows, x, z, m = porcelain) {
    const v = [],
      idx = [],
      N = 96;
    for (const [i, [y, w, h = w, c = 0, p = 1]] of rows.entries()) {
      for (let j = 0; j < N; j++) {
        const a = (j * 2 * Math.PI) / N,
          f = (t) => Math.sign(t) * Math.abs(t) ** p;
        v.push(x + w * f(Math.cos(a)), 580 - y, z + c + h * f(Math.sin(a)));
        const k = i * N + j,
          l = i * N + ((j + 1) % N);
        if (i) idx.push(k - N, l - N, k, l - N, l, k);
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(v, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    mesh(g, m);
  }
  shell(
    [
      [55, 0],
      [56, 4],
      [60, 8],
      [70, 15],
      [85, 23],
      [103, 30],
      [126, 36],
      [145, 40],
      [161, 41],
      [177, 41],
      [178, 58],
      [194, 72],
      [221, 81],
      [256, 87],
      [378, 87],
      [414, 86],
      [500, 79],
      [519, 72],
      [520, 0],
    ],
    0,
    0,
  );
  shell(
    [
      [145, 40.3],
      [146.4, 40.7],
    ],
    0,
    0,
    seam,
  );
  for (const s of [-1, 1]) {
    shell(
      [
        [158, 0],
        [161, 6],
        [174, 13],
        [195, 19],
        [232, 24],
        [258, 25],
        [395, 25],
        [476, 24],
        [494, 22],
        [495, 0],
      ],
      s * 61,
      9,
    );
    shell(
      [
        [216, 0],
        [220, 6],
        [238, 12],
        [264, 14],
        [460, 14],
        [508, 16],
        [544, 15],
        [545, 0],
      ],
      s * 35,
      80,
    );
    // Swept leading edges, tip and separate trailing control surface.
    const wing = [
      [300, 33],
      [351, 47],
      [383, 59],
      [405, 70],
      [424, 88],
      [448, 111],
      [466, 125],
      [488, 134],
      [513, 139],
      [539, 140],
      [555, 137],
    ];
    function foil(points, z, mat) {
      const path = new T.Shape(
        points.map(([x, y]) => new T.Vector2(s * x, 580 - y)),
      );
      const g = new T.ExtrudeGeometry(path, {
        depth: 3,
        bevelSegments: 5,
        bevelSize: 1,
        bevelThickness: 1.5,
      });
      g.translate(0, 0, z);
      mesh(g, mat);
    }
    foil(
      [...wing.map(([y, x]) => [x, y]), [128, 524], [48, 528], [30, 540]],
      100,
      porcelain,
    );
    foil(
      [
        [48, 530],
        [126, 526],
        [116, 546],
        [43, 548],
      ],
      100,
      shade,
    );
    foil(
      [
        [76, 345],
        [89, 396],
        [117, 451],
        [124, 488],
        [91, 483],
      ],
      4,
      porcelain,
    );
  }
  shell(
    [
      [186, 0, 0, -8],
      [188, 5, 6, -8],
      [194, 10, 13, -7],
      [205, 15, 22, -6],
      [215, 20, 28, -4],
      [231, 27, 34, 0],
      [247, 30, 36, 2],
      [275, 32, 37, 3],
      [325, 33, 38, 3],
      [438, 34, 39, 3],
      [476, 40, 40, 2, 0.8],
      [517, 43, 39, 0, 0.65],
      [551, 44, 36, -1, 0.55],
      [563, 40, 32, 0, 0.6],
      [564, 0, 0],
    ],
    0,
    109,
  );
  // Cockpit panes follow the curved forward cabin.
  for (const s of [-1, 1])
    for (const [a, b] of [
      [0.055, 0.59],
      [0.65, 1.04],
      [1.1, 1.41],
    ]) {
      const v = [],
        idx = [];
      for (let j = 0; j <= 12; j++) {
        const t = a + ((b - a) * j) / 12;
        for (const y of [218 + 8 * t * t, 229 + 9 * t * t]) {
          const u = (y - 215) / 16;
          v.push(
            s * (20 + 7 * u) * Math.sin(t),
            580 - y,
            105 + 4 * u + (29 + 6 * u) * Math.cos(t),
          );
        }
        const k = j * 2;
        if (j) idx.push(k - 2, k - 1, k, k - 1, k + 1, k);
      }
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(v, 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      mesh(g, glass);
    }
  // Vertical stabilizer, swept back towards the camera.
  const fin = new T.Shape(
    [
      [138, 154],
      [148, 134],
      [202, 20],
      [209, 2],
      [179, 11],
      [135, 58],
    ].map(([z, y]) => new T.Vector2(-z, y)),
  );
  const tail = mesh(
    new T.ExtrudeGeometry(fin, {
      depth: 4,
      bevelSize: 1,
      bevelThickness: 1,
      bevelSegments: 4,
    }),
    porcelain,
  );
  tail.rotation.y = Math.PI / 2;
  tail.position.x = -2;
  tail.position.y = 18;
}
