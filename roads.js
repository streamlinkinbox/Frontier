import * as T from "three";
import { Delaunay } from "d3-delaunay";
import { createNoise2D } from "simplex-noise";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
export function roads(scene, seed, block) {
  const rand = () =>
      (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296,
    noise = createNoise2D(rand);
  const drains = [];
  for (const cx of [-21, 63])
    for (const side of [-1, 1]) {
      for (const k of [-28, -9, 9, 28])
        drains.push({
          x: cx + k,
          z: side * 7.67,
          w: 0.86,
          d: 0.42,
          type: "grate",
          y: 0,
        });
      for (const k of [-18, 18])
        drains.push({
          x: cx + k,
          z: side * 10.02,
          w: 2.6,
          d: 0.15,
          type: "slot",
          y: 0,
        });
      for (const sign of [-1, 1]) {
        drains.push({
          x: cx + sign * 16,
          z: side * 10.57,
          w: 2.42,
          d: 0.18,
          type: "trench",
          y: 0.18,
        });
        drains.push({
          x: cx + sign * 31.84,
          z: side * 38,
          w: 0.48,
          d: 0.48,
          type: "grid",
          y: 0.18,
        });
        drains.push({
          x: cx + sign * 33.33,
          z: side * 43,
          w: 0.42,
          d: 0.86,
          type: "grate",
          y: 0,
        });
      }
    }
  const inlets = drains.filter((a) => !a.y);
  function crown(x, z) {
    const longitudinal = Math.min(Math.abs(z), Math.abs(Math.abs(z) - 74));
    const lateral = Math.min(...[-63, 21, 105].map((c) => Math.abs(x - c)));
    // Approximately 2% crossfall; taper to level through junctions and crossings.
    const profile = (distance, width) =>
      Math.max(0, width - Math.hypot(distance, 0.28)) * 0.02;
    return (
      profile(longitudinal, 7.35) * T.MathUtils.smoothstep(lateral, 12, 16) +
      profile(lateral, 5.36) * T.MathUtils.smoothstep(longitudinal, 14, 18)
    );
  }
  const verts = [
      [-97, -90],
      [133, -90],
      [133, 90],
      [-97, 90],
    ],
    ys = [0, 0, 0, 0],
    holes = [];
  for (let x = -95; x < 132; x += 1)
    for (let z = -88; z < 90; z += 1) {
      verts.push([x, z]);
      ys.push(0);
    }
  for (let i = 0; i < 240; i++) {
    const cross = i % 2 === 1,
      x =
        i === 0
          ? 2.6
          : cross
            ? [-63, 21, 105][i % 3] + rand() * 7 - 3.5
            : rand() * 169 - 61,
      z =
        i === 0
          ? 2.55
          : cross
            ? rand() * 136 - 68
            : [0, 0, -74, 74][(i / 2) % 4] + rand() * 11 - 5.5;
    const size = i === 0 ? 1.9 : 0.33 + rand() ** 2 * 1.88,
      rx = size * (cross ? 0.61 : 1),
      rz = size * (cross ? 1 : 0.61),
      depth = 0.047 + rand() * 0.17;
    if (holes.some((h) => Math.hypot(x - h.x, z - h.z) < 1.2 * (size + h.size)))
      continue;
    if (
      [-63, 21, 105].some(
        (c) => Math.abs(x - c) < 10 + rx * 1.35 && Math.abs(z) < 12 + rz * 1.35,
      ) ||
      inlets.some(
        (a) =>
          Math.abs(a.x - x) < rx * 1.45 + a.w / 2 &&
          Math.abs(a.z - z) < rz * 1.45 + a.d / 2,
      )
    )
      continue;
    holes.push({ x, z, size, rx, rz, depth });
  }
  function elevation(x, z) {
    let y = crown(x, z);
    for (const h of holes) {
      if (Math.abs(h.x - x) > h.rx * 1.5 || Math.abs(h.z - z) > h.rz * 1.5)
        continue;
      const d =
        Math.hypot((x - h.x) / h.rx, (z - h.z) / h.rz) +
        0.16 * noise(x * 2, z * 2) +
        0.063 * noise(x * 10, z * 10);
      y = Math.min(
        y,
        crown(x, z) -
          (crown(x, z) + h.depth) *
            (1 - T.MathUtils.smoothstep(d, 0.37, 1)) *
            (0.88 + 0.16 * noise(x * 4, z * 4)),
      );
    }
    return y;
  }
  for (let i = 0; i < verts.length; i++) ys[i] = elevation(...verts[i]);
  for (const h of holes) {
    for (let k = 0; k < 10; k++)
      for (let j = 0; j < 52; j++) {
        const a = (j * Math.PI) / 26,
          r = (k + rand() * 0.6) * 0.145,
          x = h.x + r * h.rx * Math.cos(a),
          z = h.z + r * h.rz * Math.sin(a);
        verts.push([x, z]);
        ys.push(elevation(x, z));
      }
  }
  // Perimeter edges are sampled more closely than their clearance to adjacent
  // vertices, so Delaunay retains the four boundaries of each rectangular cut.
  const inside = (x, z, a, pad = 0) =>
    Math.abs(x - a.x) < a.w / 2 + pad && Math.abs(z - a.z) < a.d / 2 + pad;
  for (let i = verts.length - 1; i >= 0; i--) {
    const [x, z] = verts[i];
    if (inlets.some((a) => inside(x, z, a, 0.1))) {
      verts.splice(i, 1);
      ys.splice(i, 1);
    }
  }
  for (const a of inlets) {
    for (const s of [-1, 1]) {
      for (let j = 0; j <= Math.ceil(a.w / 0.08); j++) {
        verts.push([
          a.x + a.w * (j / Math.ceil(a.w / 0.08) - 0.5),
          a.z + (s * a.d) / 2,
        ]);
        ys.push(0);
      }
      for (let j = 1; j < Math.ceil(a.d / 0.08); j++) {
        verts.push([
          a.x + (s * a.w) / 2,
          a.z + a.d * (j / Math.ceil(a.d / 0.08) - 0.5),
        ]);
        ys.push(0);
      }
    }
  }
  const geo = new T.BufferGeometry(),
    xyz = [],
    rgb = [];
  verts.forEach(([x, z], i) => {
    xyz.push(x, ys[i], z);
    const wet = T.MathUtils.smoothstep(-ys[i], 0, 0.033);
    const color = new T.Color(0x454649).lerp(new T.Color(0x37271a), wet);
    rgb.push(...color.toArray());
  });
  geo.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
  const tris = Delaunay.from(verts).triangles,
    indices = [];
  for (let i = 0; i < tris.length; i += 3) {
    const a = tris[i],
      b = tris[i + 1],
      c = tris[i + 2],
      x = (verts[a][0] + verts[b][0] + verts[c][0]) / 3,
      z = (verts[a][1] + verts[b][1] + verts[c][1]) / 3;
    if (!inlets.some((h) => inside(x, z, h))) indices.push(a, b, c);
  }
  geo.setIndex(new T.BufferAttribute(new Uint32Array(indices), 1));
  geo.computeVertexNormals();
  const asphalt = new T.Mesh(
    geo,
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 }),
  );
  // Markings are paint, not raised boxes. They follow the actual road triangles.
  asphalt.material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "varying vec3 road;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
    road=position;`,
      );
    shader.fragmentShader =
      "varying vec3 road;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
    float x=road.x,z=abs(road.z),dx=min(abs(x+21.),abs(x-63.));
    float lane=min(abs(x-21.),min(abs(x+63.),abs(x-105.)));
    float curb=min(abs(z-9.1),abs(z-66.9));
    bool parking=dx<25.25&&curb<1.095;
    if(parking)diffuseColor.rgb*=1.22;
    bool crossing=(abs(lane-10.5)<1.2&&z<8.&&abs(mod(z+.545,1.09)-.545)<.245)||(min(abs(z-12.5),abs(z-63.5))<1.2&&lane<6.&&abs(mod(lane+.575,1.15)-.575)<.265);
    bool line=(parking&&(abs(mod(dx+3.15,6.3)-3.15)<.04||curb>1.055))||(abs(z-3.4)<.046&&dx<28.&&mod(x,3.)<1.46)||(lane<.047&&z>13.&&z<67.&&mod(z,3.)<1.68);
    if(road.y>=-.001&&(crossing||line))diffuseColor.rgb=crossing?vec3(.5,.48,.41):vec3(.39,.35,.26);
    `,
      );
  };
  asphalt.name = "Crowned asphalt";
  scene.add(asphalt);
  asphalt.receiveShadow = true;
  const groups = new Map();
  function put(g, color, x, y, z) {
    if (!groups.has(color)) groups.set(color, []);
    groups.get(color).push(g.translate(x, y, z));
  }
  const steel = 0x26282a,
    rim = 0x585350,
    red = 0xa73322;
  function cylinder(x, y, z, r, h, c, axis = false) {
    const g = new T.CylinderGeometry(r, r, h, 24);
    if (axis) g.rotateX(Math.PI / 2);
    put(g, c, x, y, z);
  }
  for (const { x, z, w, d, type, y } of drains) {
    // Recessed catch basin, perimeter frame and removable flush insert.
    block(0x090d10, x, y - 0.26, z, w, 0.02, d);
    for (const s of [-1, 1]) {
      block(steel, x + s * (w / 2 - 0.014), y - 0.13, z, 0.028, 0.26, d);
      block(steel, x, y - 0.13, z + s * (d / 2 - 0.014), w, 0.26, 0.028);
    }
    if (type === "slot") {
      for (const s of [-1, 1])
        block(rim, x, y - 0.023, z + s * 0.046, w - 0.05, 0.046, 0.056);
    } else {
      const across = w >= d,
        len = across ? w : d,
        count = Math.ceil(len / (type === "trench" ? 0.046 : 0.068));
      for (let i = 1; i < count; i++) {
        const a = len * (i / count - 0.5);
        block(
          rim,
          x + (across ? a : 0),
          y - 0.022,
          z + (across ? 0 : a),
          across ? 0.024 : w - 0.05,
          0.044,
          across ? d - 0.05 : 0.024,
        );
        if (type === "grid")
          block(rim, x, y - 0.016, z + a, w - 0.05, 0.032, 0.022);
      }
    }
  }
  function fixtures(x, z, side) {
    const hx = x + 1.45,
      hz = side * 10.85;
    cylinder(hx, 0.64, hz, 0.116, 0.9, red);
    for (const y of [0.25, 0.36, 0.97, 1.05])
      cylinder(hx, y, hz, 0.155, 0.052, y === 0.25 ? steel : red);
    put(
      new T.SphereGeometry(0.141, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2),
      red,
      hx,
      1.075,
      hz,
    );
    cylinder(hx, 1.228, hz, 0.045, 0.08, rim);
    cylinder(hx, 0.785, hz, 0.081, 0.52, red, true);
    for (const s of [-1, 1]) {
      cylinder(hx, 0.785, hz + s * 0.239, 0.096, 0.066, rim, true);
      cylinder(hx, 0.785, hz + s * 0.278, 0.048, 0.04, steel, true);
    }
  }
  for (const s of [-1, 1])
    for (const cx of [-21, 63])
      for (const k of [-28, -9, 9, 28]) fixtures(cx + k, 0, s);
  function manhole(x, z) {
    if (elevation(x, z) < 0) return;
    const grade = elevation(x, z);
    cylinder(x, grade + 0.009, z, 0.436, 0.02, rim);
    cylinder(x, grade + 0.021, z, 0.39, 0.017, steel);
    for (let j = -7; j <= 7; j++) {
      let a = j * 0.048;
      block(
        rim,
        x,
        grade + 0.031,
        z + a,
        2 * Math.sqrt(0.36 ** 2 - a * a),
        0.005,
        0.013,
      );
    }
    for (const sign of [-1, 1])
      block(0x101214, x + sign * 0.275, grade + 0.035, z, 0.054, 0.006, 0.103);
  }
  for (let i = -3; i <= 5; i++) manhole(i * 18 + 3, -1.53);
  for (let x of [-63, 21, 105])
    for (let i = -3; i <= 3; i++) manhole(x + 1, i * 18 + 3);
  for (const [color, geos] of groups) {
    const object = new T.Mesh(
      mergeGeometries(geos),
      new T.MeshStandardMaterial({ color, metalness: 0.46, roughness: 0.53 }),
    );
    object.castShadow = object.receiveShadow = true;
    scene.add(object);
  }
  return { geo, elevation, holes, drains, crown };
}
