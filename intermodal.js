import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { createRng } from "./rock2/SpatialNoise3D.js";
const library = new Map();
// ISO footprint along X; doors at the positive end.
function build(id, moving) {
  const rng = createRng(id + 1392).float,
    paint = [0x9e3624, 0x285b74, 0xd69932, 0x36695c, 0x8f4231, 0x455664][id],
    metal = 0x98a0a0,
    rim = 0x29363b,
    parts = [];
  function part(x, y, z, w, h, d, c = paint, rod = false) {
    let g = rod
      ? new T.CylinderGeometry(w / 2, w / 2, h, 10)
      : new T.BoxGeometry(w, h, d);
    g.translate(x, y, z);
    const rgb = [],
      col = new T.Color(c).multiplyScalar(0.85 + rng() * 0.15);
    for (let i = 0; i < g.attributes.position.count; i++)
      rgb.push(...col.toArray());
    g.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
    parts.push(g);
  }
  const leaves = [];
  part(0, 1.22, 0, 5.84, 0.055, 2.3);
  part(-2.92, 0, 0, 0.06, 2.44, 2.3);
  for (let k = -6; k <= 6; k++)
    part(0, -1.208, k * 0.176, 5.82, 0.13, 0.174, 0x936639);
  for (const side of [-1, 1]) {
    // Folded continuous steel with trapezoidal flutes.
    const points = [],
      indices = [],
      colors = [];
    for (let i = 0; i <= 96; i++) {
      const x = (i / 96 - 0.5) * 5.78,
        z = side * (i % 4 === 1 || i % 4 === 2 ? 1.199 : 1.15);
      const col = new T.Color(paint).multiplyScalar(0.92 + rng() * 0.09);
      for (const y of [-1.21, 1.21]) {
        points.push(x, y, z);
        colors.push(...col.toArray());
      }
      if (i) {
        let a = i * 2;
        indices.push(a - 2, a, a + 1, a - 2, a + 1, a - 1);
      }
    }
    const wall = new T.BufferGeometry();
    wall.setIndex(indices);
    wall.setAttribute("position", new T.Float32BufferAttribute(points, 3));
    wall.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    const flat = wall.toNonIndexed();
    flat.computeVertexNormals();
    flat.setIndex(
      Array.from({ length: flat.attributes.position.count }, (_, i) => i),
    );
    flat.setAttribute(
      "uv",
      new T.Float32BufferAttribute(
        new Float32Array(flat.attributes.position.count * 2),
        2,
      ),
    );
    parts.push(flat);
    for (const a of [-1, 1]) {
      part(0, a * 1.235, side * 1.163, 6, 0.115, 0.11);
      part(a * 2.94, 0, side * 1.143, 0.142, 2.55, 0.137);
      part(a * 2.946, side * 1.23, 0, 0.14, 0.119, 2.4);
      for (const k of [-1, 1]) {
        part(a * 2.94, k * 1.222, side * 1.142, 0.18, 0.145, 0.155, rim);
        part(a * 2.94, k * 1.222, side * 1.221, 0.101, 0.054, 0.009, 0x0b1113);
      }
    }
    const start = parts.length;
    part(2.938, 0, side * 0.559, 0.067, 2.32, 1.099);
    for (let j = -2; j <= 2; j++)
      part(2.973, j * 0.44, side * 0.55, 0.026, 0.12, 0.98);
    for (const a of [0.235, 0.882]) {
      part(3.003, 0, side * a, 0.042, 2.36, 0.042, metal, true);
      part(3.027, -0.48, side * (a + 0.12), 0.048, 0.053, 0.32, metal);
      for (const y of [-1.09, -0.36, 0.44, 1.09])
        part(3.006, y, side * a, 0.061, 0.076, 0.095, rim);
    }
    for (let j = -2; j <= 2; j++)
      part(3.007, j * 0.48, side * 1.057, 0.052, 0.091, 0.207, metal);
    if (moving) {
      part(2.938, 0, side * 0.019, 0.082, 2.32, 0.036, rim);
      leaves.push(
        mergeGeometries(parts.splice(start)).translate(-2.94, 0, -side * 1.11),
      );
    }
  }
  for (let i = -10; i <= 10; i++) {
    part(i * 0.266, 1.255, 0, 0.116, 0.034, 2.19);
    part(-2.947, 0, i * 0.104, 0.06, 2.34, 0.044);
  }
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, 1024, 512);
  for (let j = 0; j < 24000; j++) {
    const x = rng() * 1024,
      y = rng() * 512;
    ctx.fillStyle = rng() < 0.3 ? "#74371829" : "#111c2217";
    ctx.fillRect(x, y, 1 + rng() * 2, rng() * 4 + (x % 42 < 3 ? 17 : 0));
  }
  const tex = new T.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.colorSpace = T.SRGBColorSpace;
  const mat = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.49,
    metalness: 0.44,
    map: tex,
    side: T.DoubleSide,
  });
  mat.onBeforeCompile = (u) => {
    u.vertexShader = u.vertexShader.replace(
      "#include <uv_vertex>",
      "#include <uv_vertex>\nvMapUv=vec2(position.x*.16+position.z*.35,position.y*.36+position.z*.1);",
    );
  };
  const g = mergeGeometries(parts);
  const mesh = new T.Mesh(g, mat);
  mesh.castShadow = mesh.receiveShadow = true;
  leaves.forEach((g, i) => {
    const leaf = new T.Mesh(g, mat);
    leaf.position.set(2.94, 0, i ? 1.11 : -1.11);
    leaf.castShadow = leaf.receiveShadow = true;
    mesh.add(leaf);
  });
  const decal = document.createElement("canvas");
  decal.width = 1024;
  decal.height = 256;
  const c = decal.getContext("2d");
  c.fillStyle = "#ebe5cb";
  c.font = "bold 122px Arial";
  c.fillText(
    ["NORTH", "PELAGIC", "BALTIC", "MERIDIAN", "STRAND", "KAIROS"][id],
    24,
    152,
  );
  c.font = "bold 32px monospace";
  c.fillText("FRTU  " + (830251 + id * 994) + "  " + id, 727, 85);
  c.fillText("22G1   ↑ ↑", 727, 133);
  c.fillStyle = "#edbb37";
  c.fillRect(727, 164, 208, 28);
  c.fillStyle = "#252525";
  c.font = "bold 21px monospace";
  c.fillText("MAX 30 480 KG", 738, 186);
  const mark = new T.CanvasTexture(decal);
  mark.colorSpace = T.SRGBColorSpace;
  const label = new T.MeshBasicMaterial({
    map: mark,
    transparent: true,
    depthWrite: false,
  });
  for (const s of [-1, 1]) {
    const tag = new T.Mesh(new T.PlaneGeometry(4.95, 1.23), label);
    tag.position.set(0, 0.31, 1.205 * s);
    tag.rotation.y = s > 0 ? 0 : Math.PI;
    mesh.add(tag);
  }
  return mesh;
}
export function intermodal(id, moving = false) {
  const key = (id % 6) + (moving ? 6 : 0);
  if (!library.has(key)) library.set(key, build(id % 6, moving));
  return library.get(key).clone();
}
