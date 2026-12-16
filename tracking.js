import * as T from "three";
// Single western station. Local origin is the centre of the service deck.
export function tracking({ pad, box, beam, pipe, put, batches, cabinet }) {
  const segment = new T.BoxGeometry();
  batches.set(segment, []);
  const O = new T.Vector3(-2150, -300, 1180),
    V = (x, y, z) => O.clone().add(new T.Vector3(x, y, z));
  const iron = 0x383c43,
    graphite = 0x24282e,
    grey = 0x686d75,
    alloy = 0xa2a5a7,
    cream = 0xd4d3ce,
    yellow = 0xd09c35;
  const up = new T.Vector3(0, 1, 0),
    ring = new T.CylinderGeometry(0.5, 0.5, 1, 96);
  batches.set(ring, []);
  const block = (x, y, z, w, h, d, c) =>
    box(...V(x, y, z).toArray(), w, h, d, c);
  function shaft(a, b, r, c, g = pipe) {
    beam(...a.toArray(), ...b.toArray(), r, c, g);
  }
  function cylinder(p, r, h, c, dir = up) {
    put(ring, ...p.toArray(), r * 2, h, r * 2, c, dir);
  }
  const polar = (a, r, h) => V(Math.cos(a) * r, h, Math.sin(a) * r);
  const tau = Math.PI * 2;
  // Stepped turntable, recessed machinery and segmented outer maintenance race.
  for (const [r, h, y, c] of [
    [304, 14, -94, iron],
    [276, 58, -61, graphite],
    [290, 12, -30, grey],
    [278, 14, -19, iron],
    [219, 10, -8, grey],
    [119, 12, 1, graphite],
    [103, 14, 12, iron],
    [95, 5, 21, alloy],
    [89, 9, 27, graphite],
  ])
    cylinder(V(0, y, 0), r, h, c);
  for (let i = 0; i < 96; i++) {
    const a = (tau * i) / 96,
      b = (tau * (i + 1)) / 96;
    if (i < 26 || i > 37) {
      for (const [r, y, w, h, c] of [
        [256, -4, 40, 14, i % 4 ? grey : iron],
        [236, 4, 3, 4, alloy],
        [276, 4, 3, 4, alloy],
        [255, 3, 33, 1, 0x838488],
      ]) {
        batches.get(segment).push([
          new T.Matrix4()
            .makeRotationY(-a)
            .scale(new T.Vector3(w, h, 2 * r * Math.tan(Math.PI / 96) - 0.35))
            .setPosition(polar(a, r, y)),
          new T.Color(c),
        ]);
      }
    }
    for (const r of [112, 155, 213, 285])
      shaft(
        polar(a, r, r === 285 ? -25 : -2),
        polar(b, r, r === 285 ? -25 : -2),
        2,
        graphite,
      );
    if (i % 3 === 0) {
      shaft(polar(a, 117, -2), polar(a, 213, -2), 2, iron);
      shaft(polar(a, 271, -84), polar(a, 288, -31), 7, grey);
    }
    if (i % 8 === 0) shaft(polar(a, 85, 33), polar(a, 85, 44), 5, alloy);
  }
  function deckMaterial(color) {
    return new T.MeshStandardMaterial({ color, roughness: 0.76 });
  }
  // Landing apron, bridge and the paired yellow conduit route.
  function slab(points, y, d, c) {
    const shape = new T.Shape(points.map(([x, z]) => new T.Vector2(x, -z)));
    const m = new T.Mesh(
      new T.ExtrudeGeometry(shape, {
        depth: d,
        bevelThickness: 1,
        bevelSize: 1,
        bevelSegments: 1,
      }),
      deckMaterial(c),
    );
    m.rotation.x = -Math.PI / 2;
    m.position.copy(V(0, y - d, 0));
    pad.add(m);
  }
  const apron = [
    [-696, 344],
    [-386, 344],
    [-251, 450],
    [-251, 611],
    [-355, 722],
    [-679, 722],
    [-763, 628],
    [-763, 421],
  ];
  slab(apron, -53, 47, iron);
  slab(apron, -49, 5, alloy);
  slab(
    [
      [-425, 385],
      [-183, 149],
      [-57, 227],
      [-283, 496],
    ],
    -24,
    54,
    grey,
  );
  for (let i = 0; i < 8; i++) {
    const [x, z] = apron[i],
      [X, Z] = apron[(i + 1) % 8];
    shaft(V(x, -48, z), V(X, -48, Z), 5, cream);
  }
  for (let i = 0; i < 8; i++)
    shaft(
      V(-180 - i * 11, -22, 165 + i * 11),
      V(-81 - i * 11, -22, 252 + i * 11),
      3,
      iron,
    );
  for (const offset of [-5, 5]) {
    const route = [
      [14, 24, 61],
      [39, 21, 116],
      [21, 5, 155],
      [-67, 3, 171],
      [-144, 5, 206],
      [-175, -21, 255],
      [-323, -21, 418],
      [-344, -21, 442],
      [-354, -44, 454],
      [-493, -45, 586],
      [-475, -45, 645],
      [-493, -45, 720],
    ];
    for (let i = 1; i < route.length; i++) {
      const p = ([x, y, z]) => V(x + offset, y, z);
      shaft(p(route[i - 1]), p(route[i]), 5, yellow);
    }
  }
  box(-1426, -401, 556, 1480, 6, 52, iron);
  box(-2150, -401, 760, 52, 6, 405, iron);
  for (let j = 0; j < 3; j++) {
    const X = -635 + j * 77;
    block(X, -41, 367, 63, 15, 29, iron);
    block(X, -32, 367, 65, 3, 31, grey);
    for (let k = 0; k < 7; k++)
      block(X - 24 + k * 8, -42, 382, 5, 9, 2, graphite);
  }
  for (const x of [-650, -315]) block(x, -46, 532, 6, 1, 145, cream);
  for (const a of [0.3, 1.22, 2.49, 3.34, 4.5, 5.2]) {
    const p = polar(a, 194, 0);
    cabinet(p.x, p.y, p.z, 26, 19);
  }
  for (const a of [0, Math.PI]) {
    const p = polar(a, 287, -20);
    shaft(p, polar(a, 390, -46), 3, graphite);
  }
  // Three faceted radomes on satellite outriggers.
  const globe = new T.IcosahedronGeometry(29, 1),
    edges = new T.EdgesGeometry(globe, 1);
  for (const [x, z] of [
    [-340, 25],
    [332, -44],
    [123, 312],
  ]) {
    const a = Math.atan2(z, x);
    shaft(polar(a, 276, -24), V(x, -14, z), 6, grey);
    shaft(polar(a, 247, -20), V(x, -21, z), 15, iron);
    shaft(polar(a, 255, -69), V(x, -21, z), 7, grey);
    cylinder(V(x, -16, z), 5, 119, iron);
    cylinder(V(x, 28, z), 12, 8, grey);
    cylinder(V(x, 33, z), 10, 3, yellow);
    const dome = new T.Mesh(
      globe,
      new T.MeshStandardMaterial({ color: 0xe4e3db, flatShading: true }),
    );
    dome.position.copy(V(x, 62, z));
    dome.add(
      new T.LineSegments(edges, new T.LineBasicMaterial({ color: grey })),
    );
    pad.add(dome);
  }
  // A compact enclosed yoke underneath the elevation axis.
  for (const s of [-1, 1]) {
    block(s * 55, 67, 0, 36, 72, 91, iron);
    block(s * 55, 63, 48, 34, 41, 6, grey);
    block(s * 55, 67, 52, 14, 22, 2, yellow);
    shaft(V(s * 70, 38, -51), V(s * 47, 198, 0), 24, grey);
    shaft(V(s * 72, 37, 51), V(s * 47, 198, 0), 22, alloy);
    for (let j = 0; j < 7; j++)
      block(s * 55, 43 + j * 3, 53, 23, 1, 3, graphite);
    for (let j = 0; j < 5; j++) {
      const curve = new T.CatmullRomCurve3([
        V(s * 72, 38, -28 + j * 4),
        V(s * 107, 84, -48 + j * 4),
        V(s * 93, 178, -34 + j * 4),
        V(s * 47, 196, j * 4),
      ]);
      const m = new T.Mesh(
        new T.TubeGeometry(curve, 32, 1.5, 6),
        deckMaterial(graphite),
      );
      pad.add(m);
    }
  }
  for (let i = 0; i < 6; i++)
    cabinet(O.x - 86 + i * 24, O.y + 6, O.z + 87, 20, 23);
  const axis = new T.Vector3(-0.45, 0.866, 0.215).normalize(),
    U = new T.Vector3(0.77, 0.49, -0.41).projectOnPlane(axis).normalize(),
    W = axis.clone().cross(U),
    hub = V(0, 209, 0);
  function axial(d) {
    return hub.clone().addScaledVector(axis, d);
  }
  cylinder(hub, 26, 176, iron, U);
  for (const s of [-1, 1])
    cylinder(hub.clone().addScaledVector(U, s * 78), 35, 12, alloy, U);
  cylinder(axial(18), 56, 54, grey, axis);
  cylinder(axial(45), 46, 11, graphite, axis);
  const R = 302;
  function point(a, r, h = 0) {
    return axial(49 + 76 * r * r + h)
      .addScaledVector(U, R * r * Math.cos(a))
      .addScaledVector(W, R * r * Math.sin(a));
  }
  // Each skin panel is a curved annular sector. Missing panels reveal the open space frame.
  const verts = [],
    colors = [],
    idx = [];
  for (let i = 0; i < 96; i++) {
    const a = (tau * i) / 96,
      b = (tau * (i + 1)) / 96;
    for (let j = 0; j < 9; j++) {
      const r = 0.1 + j * 0.1,
        t = r + 0.1;
      const gap =
        (i >= 19 && i < 34 && j > 3 && (i % 4 !== 0 || j === 8)) ||
        (i >= 59 && i < 65 && j > 1) ||
        (i === 43 && j > 2) ||
        (i === 11 && j > 5) ||
        (i === 93 && j > 4) ||
        (i === 35 && j > 4);
      const c = new T.Color(
        [0xbbbfc3, 0xc6c8c8, 0xd4d4cf, 0xb9bdc2, 0xdad9d3][
          (i * 7 + Math.floor(j / 3)) % 5
        ],
      );
      if (!gap) {
        const k = verts.length / 3;
        for (const radius of [r + 0.0009, t - 0.0009])
          for (const angle of [a + 0.00065, b - 0.00065]) {
            verts.push(...point(angle, radius).toArray());
            colors.push(...c.toArray());
          }
        idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
      }
      if (j % 2 === 0 || gap)
        shaft(point(a, t, -4), point(b, t, -4), 1.6, iron);
      if (i % 3 === 0 || gap) {
        shaft(point(a, r, -4), point(a, t, -4), 2.4, grey);
        if (gap) shaft(point(a, r, -4), point(b, t, -4), 1.3, iron);
      }
    }
    shaft(point(a, 1), point(b, 1), 4, grey);
    shaft(point(a, 1, -12), point(b, 1, -12), 3, iron);
    if (i % 3 === 0) {
      for (let j = 0; j < 4; j++) {
        const r = 0.12 + j * 0.22,
          t = r + 0.22;
        const A = point(a, r, -54 + 42 * r),
          B = point(a, t, -54 + 42 * t);
        shaft(A, B, 5, iron);
        shaft(A, point(a, t, -3), 3, grey);
        shaft(B, point(a, t, -3), 3, iron);
        shaft(B, point(a + tau / 32, t, -54 + 42 * t), 3, grey);
      }
    }
  }

  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  pad.add(
    new T.Mesh(
      g,
      new T.MeshStandardMaterial({
        vertexColors: true,
        side: T.DoubleSide,
        metalness: 0.22,
        roughness: 0.6,
      }),
    ),
  );
  // Asymmetric receiver booms and fine stays visible against the dish.
  cylinder(axial(61), 32, 25, iron, axis);
  cylinder(axial(83), 20, 23, grey, axis);
  for (const a of [0.48, 2.12, 3.84, 5.4]) {
    const end = point(a, 0.49, 146);
    shaft(point(a, 0.06, 20), end, 10, iron);
    shaft(point(a + 0.1, 0.09, 16), end, 4, alloy);
    shaft(end, point(a, 0.97), 1.8, iron);
    shaft(end, axial(185), 1.6, grey);
  }
  shaft(axial(67), axial(274), 5, iron);
  cylinder(axial(184), 11, 61, alloy, axis);
}
