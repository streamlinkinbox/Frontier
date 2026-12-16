import * as T from "three";
// Local datum: feet on the service slab. The dish axis is independent of the tower.
export const dishBase = new T.Vector3(-2220, -400, 158);
export function tracking({ pad, box, beam, pipe, put, batches }) {
  const V = (x, y, z) => new T.Vector3(x, y, z).add(dishBase),
    up = new T.Vector3(0, 1, 0);
  const paint = 0xe1e2dc,
    edge = 0x919596,
    steel = 0x676c70,
    dark = 0x393938,
    rust = 0x8c5b39;
  const block = (x, y, z, w, h, d, c) =>
    box(...V(x, y, z).toArray(), w, h, d, c);
  const bar = (a, b, w, c = paint) =>
    beam(...a.toArray(), ...b.toArray(), w, c, pipe);
  const barrel = new T.CylinderGeometry(0.5, 0.5, 1, 48),
    taper = new T.CylinderGeometry(1.7, 6, 23, 32);
  batches.set(barrel, []);
  batches.set(taper, []);
  function drum(p, r, h, c, dir = up) {
    put(barrel, ...p.toArray(), 2 * r, h, 2 * r, c, dir);
  }
  block(0, -0.28, 0, 57, 1.5, 42, steel);
  put(taper, ...V(0, 12, 0).toArray(), 1, 1, 1, paint);
  drum(V(0, 1, 0), 7, 1, edge);
  drum(V(0, 33, 0), 1.75, 24, edge);
  for (let i = 0; i < 20; i++) {
    const a = (i * Math.PI) / 10;
    drum(V(6.5 * Math.cos(a), 1.7, 6.5 * Math.sin(a)), 0.23, 0.53, rust);
  }
  // Splayed feet, hinge plates and diagonal tension members.
  for (const s of [-1, 1])
    for (const b of [-1, 1]) {
      const foot = V(s * 22, 2, b * 14),
        joint = V(s * 13, 22, b * 9);
      block(s * 22, 1.1, b * 14, 5, 1.2, 5, edge);
      block(s * 13, 22, b * 9, 3, 1.5, 3, steel);
      bar(foot, joint, 1.08);
      bar(joint, V(s * 3, 44, b * 3), 0.84);
      bar(joint, V(-s * 4, 3, b * 3), 0.54, edge);
      bar(joint, V(-s * 13, 22, b * 9), 0.6);
      bar(joint, V(s * 13, 22, -b * 9), 0.55);
      for (const k of [-1, 1])
        drum(V(s * 22 + k * 1.7, 1.86, b * 14), 0.24, 0.6, rust);
    }
  // Grated maintenance landing with an opening for the front ladder.
  for (let i = -20; i <= 20; i++) block(i, 44.5, 0, 0.78, 0.34, 26, edge);
  for (const b of [-1, 1]) {
    block(0, 44, b * 13, 42, 1, 1, paint);
    block(b * 20, 44, 0, 1, 1, 26, paint);
    for (let j = -20; j <= 20; j += 5) {
      if (b === 1 && j === 0) continue;
      bar(V(j, 44, b * 13), V(j, 54, b * 13), 0.24);
    }
    for (const h of [49, 54]) {
      bar(V(b * 20, h, -13), V(b * 20, h, 13), 0.22);
      if (b === -1) bar(V(-20, h, -13), V(20, h, -13), 0.23);
      bar(V(b * 5, h, 13), V(b * 20, h, 13), 0.23);
    }
    bar(V(b * 2, 1, 13), V(b * 2, 50, 13), 0.34, steel);
    for (const y of [4, 22, 41])
      bar(V(b * 2, y, 13), V(b * 2, y, 0), 0.28, edge);
  }
  for (let y = 2; y < 46; y += 1.8) bar(V(-2, y, 13), V(2, y, 13), 0.23, steel);
  // Elevation drive and the connection to the bowl's centre.
  const n = new T.Vector3(-0.597, 0.65, 0.47).normalize(),
    u = new T.Vector3(n.y, -n.x, 0).normalize(),
    v = n.clone().cross(u),
    pivot = V(0, 61, 0),
    center = V(-9, 84, 2);
  drum(V(0, 46, 0), 7, 2, steel);
  drum(V(0, 50, 0), 5.6, 7, paint);
  const axle = new T.Vector3(0.32, 0, 0.95).normalize();
  for (const s of [-1, 1]) {
    block(0, 55, 5 * s, 9, 14, 2, paint);
    drum(pivot.clone().addScaledVector(axle, s * 5), 7.8, 3, paint, axle);
    bar(V(s * 4, 50, 0), center, 1.4, edge);
  }
  drum(pivot, 6.8, 10, steel, axle);
  block(2, 59, 8, 4, 6, 3, paint);
  bar(pivot, center, 8, steel);
  bar(V(4, 62, -1), V(7, 80, 1), 2, paint);
  const point = (a, t, h = 0) =>
    center
      .clone()
      .addScaledVector(u, 43 * t * Math.cos(a))
      .addScaledVector(v, 43 * t * Math.sin(a))
      .addScaledVector(n, 12 * t * t + h);
  const axis = (d) => center.clone().addScaledVector(n, d);
  // Radial gores and fine perforations. The UVs follow each metal sheet.
  const pos = [],
    uv = [],
    colors = [],
    indices = [];
  for (let i = 0; i < 36; i++) {
    const a = (i * Math.PI) / 18,
      b = a + Math.PI / 18;
    const color = new T.Color(
      i === 5
        ? 0x925f39
        : [0xb7b8b5, 0xc4c6c6, 0xa2a6a6, 0xd4d4ce, 0xbbc0c1][(7 * i) % 5],
    );
    for (let j = 0; j <= 18; j++) {
      const t = 0.09 + (0.91 * j) / 18;
      for (const [k, angle] of [a, b].entries()) {
        const id = pos.length / 3;
        pos.push(...point(angle, t).toArray());
        uv.push(k, j / 18);
        colors.push(...color.toArray());
        if (j && k) indices.push(id - 3, id - 1, id, id - 3, id, id - 2);
      }
    }
    bar(point(a, 0.09), point(a, 0.54, -2.4), 0.38, edge);
    for (let j = 0; j < 8; j++) {
      const r = 0.1 + j * 0.1125,
        R = r + 0.1125;
      bar(
        point(a, r, 0.12),
        point(a, R, 0.12),
        i % 3 ? 0.085 : 0.24,
        i % 3 ? steel : paint,
      );
      if (j % 2 || j === 0)
        bar(point(a, R, 0.12), point(b, R, 0.12), j === 7 ? 0.45 : 0.16, paint);
    }
    const back = (t) => point(a, t, -5 + 4 * t);
    if (i % 2 === 0) {
      for (let j = 0; j < 5; j++) {
        const r = 0.1 + j * 0.18,
          R = r + 0.18;
        bar(back(r), back(R), 0.43);
        bar(back(r), point(a, R), 0.25, edge);
        bar(back(R), point(a, R), 0.22, steel);
        bar(back(R), point(a + Math.PI / 9, R, -5 + 4 * R), 0.26, edge);
      }
    }
  }
  const geo = new T.BufferGeometry();
  for (const [name, data, size] of [
    ["position", pos, 3],
    ["uv", uv, 2],
    ["color", colors, 3],
  ])
    geo.setAttribute(name, new T.Float32BufferAttribute(data, size));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const meshMetal = new T.MeshStandardMaterial({
    side: T.DoubleSide,
    vertexColors: true,
    roughness: 0.52,
    metalness: 0.34,
  });
  meshMetal.onBeforeCompile = (s) => {
    s.vertexShader =
      "varying vec2 sheet;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n sheet=uv;",
      );
    s.fragmentShader =
      "varying vec2 sheet;\n" +
      s.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
 vec2 grid=sheet*vec2(22.,126.);float f=max(fwidth(grid.x),fwidth(grid.y));float hole=length(fract(grid)-.5);
 if(f<.45 && hole<.26)discard;
 diffuseColor.rgb*=mix(.55+.45*smoothstep(.25,.38,hole),.82,smoothstep(.35,1.,f));`,
      );
  };
  const bowl = new T.Mesh(geo, meshMetal);
  pad.add(bowl);
  drum(center, 4.3, 1, steel, n);
  drum(axis(-4), 6, 6, edge, n);
  for (const a of [-1.48, 0.12, 2.41]) {
    const socket = point(a, 0.075, 32);
    bar(point(a, 0.94), socket, 0.87);
    bar(point(a, 0.94), point(a, 0.94, -2), 1.15, steel);
    bar(socket, axis(32), 1.35, edge);
  }
  for (const [h, r, d, c] of [
    [31, 2.7, 4, paint],
    [33.5, 3.2, 1, steel],
    [35, 3.6, 2, paint],
    [36, 3.8, 0.45, dark],
    [36.8, 3.4, 1.2, edge],
  ])
    drum(axis(h), r, d, c, n);
  function cable(points, w, c) {
    const path = new T.CatmullRomCurve3(points).getPoints(36);
    for (let i = 1; i < path.length; i++) bar(path[i - 1], path[i], w, c);
  }
  cable(
    [
      axis(32),
      point(-0.6, 0.4, 4),
      point(-1, 0.71, 0.7),
      point(-1.5, 0.94),
      V(-10, 61, 5),
      V(-9, 45, 6),
    ],
    0.21,
    dark,
  );
  cable(
    [
      V(2, 61, 8),
      V(4, 51, 9),
      V(-3, 49, 7),
      V(1, 41, 2),
      V(2, 22, 0),
      V(15, 10, 6),
      V(17, 2, 10),
      V(25, 1, 10),
    ],
    0.32,
    dark,
  );
}
