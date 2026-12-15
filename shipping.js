import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { createRng } from "./rock2/SpatialNoise3D.js";
const library = new Map();
function build(id) {
  const r = createRng(381 + id).float,
    canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = ["#b08859", "#a67947", "#c6a26d", "#92704d"][id];
  ctx.fillRect(0, 0, 1024, 512);
  for (let k = 0; k < 4700; k++) {
    const x = r() * 1024,
      y = r() * 512;
    ctx.strokeStyle = r() > 0.44 ? "#47250924" : "#ffe1a51c";
    ctx.lineWidth = r() * 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(
      x + 60,
      y + r() * 12,
      x + 110,
      y - r() * 6,
      x + r() * 480,
      y + 2,
    );
    ctx.stroke();
  }
  for (let k = 0; k < 20; k++) {
    const x = r() * 1024,
      y = r() * 512;
    ctx.strokeStyle = "#3c281452";
    for (let j = 1; j < 8; j++) {
      ctx.beginPath();
      ctx.ellipse(x, y, j * 4, j * 1.5, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  // Separate atlas band for the faded stencil and manifest.
  ctx.fillStyle = "#d4ccb0";
  ctx.fillRect(0, 400, 510, 112);
  ctx.fillStyle = "#272924";
  ctx.font = "bold 42px monospace";
  ctx.fillText("BB / " + (4751 + id * 253), 16, 453);
  ctx.font = "bold 24px monospace";
  ctx.fillText(
    ["KEEP DRY", "FRAGILE", "THIS WAY UP", "MACHINERY"][id],
    16,
    495,
  );
  for (let i = 324; i < 490; i += 5) ctx.fillRect(i, 415, 1 + r() * 3, 82);
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  const pieces = [];
  function beam(
    x,
    y,
    z,
    w,
    h,
    d,
    rot = 0,
    turn = 0,
    tint = 0xffffff,
    label = false,
  ) {
    const g = new T.BoxGeometry(w, h, d),
      uv = g.attributes.uv,
      colors = [],
      color = new T.Color(tint).multiplyScalar(0.73 + r() * 0.27),
      a = r() * 0.25,
      b = 0.24 + r() * 0.43;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(
        i,
        label ? uv.getX(i) * 0.498 : a + uv.getX(i) * 0.73,
        label ? uv.getY(i) * 0.218 : b + uv.getY(i) * 0.31,
      );
      colors.push(...color.toArray());
    }
    g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    g.rotateZ(rot).rotateY(turn).translate(x, y, z);
    pieces.push(g);
  }
  for (const s of [-1, 1]) {
    for (let k = 0; k < 6; k++)
      beam(0, s * 0.501, (k - 2.5) * 0.17, 1.04, 0.077, 0.166);
    for (const turn of [0, Math.PI / 2]) {
      const face = (x, y, z, w, h, d, rot = 0, c, label) =>
        beam(turn ? z : x, y, turn ? -x : z, w, h, d, rot, turn, c, label);
      for (let j = -3; j <= 3; j++)
        face(0, j * 0.151, s * 0.51, 1.04, 0.147, 0.046);
      for (const k of [-1, 1]) {
        face(k * 0.464, 0, s * 0.549, 0.112, 1.109, 0.047);
        face(0, k * 0.474, s * 0.548, 0.823, 0.109, 0.049);
        for (const l of [-1, 1])
          face(
            k * 0.465,
            l * 0.472,
            s * 0.579,
            0.037,
            0.037,
            0.018,
            0,
            0x42474a,
          );
      }
      face(0, 0, s * 0.552, 1.067, 0.108, 0.038, (id % 2 ? 1 : -1) * s * 0.79);
      face(0, 0.225, s * 0.54, 0.335, 0.141, 0.012, 0, 0xffffff, true);
      face(s * 0.335, 0, s * 0.58, 0.036, 1.118, 0.012, 0, 0x343c43);
    }
    beam(s * 0.39, -0.565, 0, 0.154, 0.092, 1.13);
    beam(s * 0.335, 0.548, 0, 0.036, 0.019, 1.16, 0, 0, 0x343c43);
  }
  const g = mergeGeometries(pieces);
  return new T.Mesh(
    g,
    new T.MeshStandardMaterial({
      map: tex,
      vertexColors: true,
      roughness: 0.77,
    }),
  );
}
export function shipping(o, id) {
  const key = id % 4;
  if (!library.has(key)) library.set(key, build(key));
  const m = library.get(key).clone();
  m.castShadow = m.receiveShadow = true;
  o.add(m);
}
