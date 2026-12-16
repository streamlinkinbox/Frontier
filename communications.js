import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

// Locations on the service road, beside the western annex and beyond the tank yard.
export const masts = [
  [795, -401, 738, 382],
  [-1560, -401, 648, 435],
  [1280, -401, -207, 476],
];
export function communications({ pad, cabinet }) {
  const metal = 0x575a5b,
    zinc = 0x959697,
    shade = 0x25292c,
    porcelain = 0xeeeae1,
    wire = 0x17171a;
  const cube = new T.BoxGeometry(),
    tube = new T.CylinderGeometry(0.5, 0.5, 1, 16),
    panel = new RoundedBoxGeometry(11, 62, 4.6, 2, 0.82),
    dish = new T.CylinderGeometry(0.5, 0.5, 1, 48);
  const material = new T.MeshStandardMaterial({
    metalness: 0.21,
    roughness: 0.56,
  });
  const red = new T.MeshStandardMaterial({
    color: 0x99180c,
    emissive: 0xff1707,
    emissiveIntensity: 1.1,
  });
  const up = new T.Vector3(0, 1, 0);
  masts.forEach(([x, y, z, H], index) => {
    const group = new T.Group();
    group.position.set(x, y + H, z);
    pad.add(group);
    const batches = new Map();
    let angle = 0;
    // All bracket and jumper dimensions are local to the current sector.
    const p = (a, h, r) =>
      new T.Vector3(
        a * Math.cos(angle) + r * Math.sin(angle),
        h,
        r * Math.cos(angle) - a * Math.sin(angle),
      );
    function part(
      geo,
      pos,
      w,
      h,
      d,
      color,
      q = new T.Quaternion().setFromAxisAngle(up, angle),
    ) {
      if (!batches.has(geo)) batches.set(geo, []);
      batches
        .get(geo)
        .push([
          new T.Matrix4().compose(pos, q, new T.Vector3(w, h, d)),
          new T.Color(color),
        ]);
    }
    const box = (a, h, r, w, b, d, c) => part(cube, p(a, h, r), w, b, d, c);
    const post = (a, h, r, d, b, c) => part(tube, p(a, h, r), d, b, d, c);
    function line(A, B, d, c) {
      const v = B.clone().sub(A);
      part(
        tube,
        A.clone().lerp(B, 0.5),
        d,
        v.length(),
        d,
        c,
        new T.Quaternion().setFromUnitVectors(up, v.normalize()),
      );
    }
    function loom(points, d = 0.37) {
      const path = new T.CatmullRomCurve3(points.map((v) => p(...v))).getPoints(
        points.length * 4,
      );
      for (let i = 1; i < path.length; i++) line(path[i - 1], path[i], d, wire);
    }
    post(0, -H / 2, 0, 14, H, metal);
    post(0, -H + 4, 0, 34, 8, zinc);
    post(0, -H + 10, 0, 21, 5, shade);
    for (let i = 0; i < 12; i++)
      post(
        9 * Math.cos((i * Math.PI) / 6),
        -H + 13,
        9 * Math.sin((i * Math.PI) / 6),
        1.3,
        4,
        zinc,
      );
    cabinet(x + 25, y, z + 12, 20, 30);
    for (const a of [-1, 1]) {
      post(a * 3.4, -H / 2, 9, 0.78, H, zinc);
      for (let j = 0; j < 5; j++)
        post(
          a * (7.9 + 0.54 * j),
          -H / 2 - 4,
          2 + j * 0.45,
          0.68,
          H - 12,
          wire,
        );
    }
    for (let h = -H + 12; h < -6; h += 5.4) box(0, h, 9, 7, 0.46, 0.55, zinc);
    for (let h = -H + 15; h < 0; h += 16) {
      post(0, h, 0, 15, 1.35, shade);
      box(0, h, 6, 21, 0.86, 1, zinc);
      for (const s of [-1, 1]) box(s * 3.4, h, 7, 1, 1, 5, metal);
    }
    function radio(a, h, r) {
      box(a, h, r, 10, 14, 6, 0xd2cfc7);
      box(a, h, r - 3.4, 11, 12, 1.6, metal);
      for (let j = -4; j <= 4; j++)
        box(a + j, h, r + 3.2, 0.45, 11, 1, j === 0 ? zinc : metal);
      for (let j = -1; j <= 1; j++) {
        post(a + j * 2.7, h - 8, r, 1.3, 2, shade);
        loom([
          [a + j * 2.7, h - 9, r],
          [a + j * 3, h - 14, r + 1],
          [a + j, h - 18 + j, r - 3],
          [a * 0.6, h - 15, 8],
          [a * 0.6, h - 23, 6.8],
        ]);
      }
    }
    function sector(yaw, h, r, size, pair) {
      angle = yaw;
      for (const a of pair ? [-8, 8] : [0]) {
        const half = 31 * size;
        part(panel, p(a, h, r), 1, size, 1, porcelain);
        post(a, h, r - 5, 1.8, half * 2 + 2, zinc);
        for (const b of [-1, 1]) {
          const t = h + b * (half - 5);
          box(a / 2, t, (r - 5) / 2 + 2, 1.5, 1.55, r - 9, metal);
          box(a / 2, t, r - 5, Math.abs(a) + 3, 1.55, 1.7, zinc);
          box(a, t, r - 3.7, 5, 3, 2.2, zinc);
          post(a, t, r - 5, 2.7, 1.2, shade);
          box(a, h + b * half, r, 10.2, 0.68, 4.1, zinc);
        }
        for (let k = 0; k < 5; k++) {
          const dx = (k - 2) * 1.9,
            t = h - half;
          post(a + dx, t - 1.5, r, 1.1, 2.7, shade);
          loom(
            [
              [a + dx, t - 2, r],
              [a + dx, t - 7 - k, r + 1],
              [a + dx * 0.68, t - 13 - k * 1.7, r - 5],
              [a * 0.64 + dx, t - 15 - k, 13],
              [a * 0.46 + dx, t - 8, 10],
              [a * 0.46 + dx, t - 27, 7.5],
            ],
            0.46,
          );
        }
      }
      radio(0, h - 8, 11);
      post(0, h, 0, 15.4, 3, metal);
    }
    const base = index === 0 ? -0.54 : 0.23;
    for (let j = 0; j < 3; j++)
      sector(
        base + (j * 2 * Math.PI) / 3,
        -28 - j * 2,
        35,
        index === 0 ? 0.86 : 1,
        index === 1,
      );
    if (index === 2) {
      for (let j = 0; j < 3; j++)
        sector(1.1 + (j * 2 * Math.PI) / 3, -121, 31, 0.79, false);
    }
    for (let j = 0; j < 4; j++) {
      angle = 0.59 + (j * Math.PI) / 2;
      const h = index === 2 ? -195 : -104;
      box(0, h + 7, 10, 2, 2, 15, zinc);
      box(0, h - 15, 10, 2, 2, 15, zinc);
      post(0, h, 16, 1.7, 52, zinc);
      radio(0, h + 5, 19);
      radio(0, h - 21, 19);
      loom(
        [
          [0, h - 24, 18],
          [2, h - 31, 19],
          [9, h - 36, 19],
          [12, h - 28, 18],
          [6, h - 24, 17],
          [0, h - 30, 15],
          [3, h - 43, 9],
          [1, h - 55, 7],
        ],
        0.59,
      );
    }
    angle = 0.38;
    for (const h of [-10, -42, -65]) box(0, h, 12, 2, 2, 13, zinc);
    post(0, -31, 17, 2, 73, metal);
    radio(0, -4, 20);
    radio(0, -37, 20);
    angle = -0.36;
    const discAxis = new T.Quaternion().setFromUnitVectors(
      up,
      p(0, 0.06, 1).normalize(),
    );
    for (const h of index === 2 ? [11, -243] : [11]) {
      box(0, h - 10, 10, 2, 1.5, 16, metal);
      post(0, h - 8, 17, 1.8, 31, zinc);
      for (const [r, d, w, c] of [
        [18, 16, 4, metal],
        [21, 21, 3, zinc],
        [22.7, 19.9, 0.8, porcelain],
      ])
        part(dish, p(0, h, r), d, w, d, c, discAxis);
    }
    angle = 0;
    post(0, 12, 0, 1.25, 36, zinc);
    post(0, 34, 0, 0.42, 16, metal);
    post(0, 3, 0, 9, 6, shade);
    const beacon = new T.Mesh(new T.CylinderGeometry(1.35, 1.8, 3.8, 12), red);
    beacon.position.set(0, 8, 0);
    group.add(beacon);
    for (const [g, items] of batches) {
      const mesh = new T.InstancedMesh(g, material, items.length);
      items.forEach(([m, c], i) => {
        mesh.setMatrixAt(i, m);
        mesh.setColorAt(i, c);
      });
      group.add(mesh);
    }
  });
}
