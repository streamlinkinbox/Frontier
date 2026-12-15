import * as T from "three";
// TerrainLandformPrimitives' bent wind ripple, resolved at grain transport scale.
// Shift sand from exposed slopes into the lee on a wraparound 8 m patch.
export function ripples(phase) {
  const w = 512,
    h = new Float32Array(w * w),
    next = h.slice(),
    tau = 2 * Math.PI;
  for (let j = 0; j < w; j++)
    for (let i = 0; i < w; i++) {
      const x = i / w,
        z = j / w,
        bend =
          0.086 * Math.sin(tau * (z * 2 + x) + phase) +
          0.042 * Math.sin(tau * (z * 5 - x * 2));
      h[j * w + i] =
        0.008 * Math.sin(tau * (x * 26 + bend * 2.4)) +
        0.004 * Math.sin(tau * (x * 25 - z * 2) + phase);
    }
  for (let t = 0; t < 18; t++) {
    next.set(h);
    for (let i = 0; i < h.length; i++) {
      const row = i & ~511,
        slope = (h[row + ((i + 1) & 511)] - h[row + ((i - 1) & 511)]) * 32;
      const moved = 0.00058 * T.MathUtils.smoothstep(slope, -0.14, 0.22);
      next[i] -= moved;
      next[row + ((i + 5) & 511)] += moved;
    }
    h.set(next);
  }
  const bytes = new Uint8Array(h.length);
  for (let i = 0; i < h.length; i++)
    bytes[i] = T.MathUtils.clamp(128 + h[i] * 5900, 0, 255);
  const map = new T.DataTexture(bytes, w, w, T.RedFormat);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipMapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}
// A movable, cell-aligned patch follows the original terrain triangulation.
// Every coarse triangle is subdivided in the same direction as PlaneGeometry.
export function ripplePatch(scene, ground, map, angle, terrain) {
  const { step, size, half, height } = terrain,
    segments = 8 * 64;
  const g = new T.PlaneGeometry(8 * step, 8 * step, segments, segments).rotateX(
    -Math.PI / 2,
  );
  g.setAttribute(
    "channel",
    new T.BufferAttribute(new Float32Array(g.attributes.position.count), 1),
  );
  const m = ground.material.clone();
  m.customProgramCacheKey = () => "rippleRelief";
  m.onBeforeCompile = (s) => {
    ground.material.onBeforeCompile(s);
    s.vertexShader =
      "uniform sampler2D ripples;\n" +
      s.vertexShader.replace(
        "land=position;",
        `land=position;vec2 st=mat2(${Math.cos(angle)},${Math.sin(angle)},${-Math.sin(angle)},${Math.cos(angle)})*land.xz/8.;st+=.029*sin(st.yx*2.3);
 float blend=1.-smoothstep(5.,8.5,distance(cameraPosition.xz,land.xz));
 transformed.y+=blend*(.001+texture2D(ripples,st).r*.043);`,
      );
    s.fragmentShader = s.fragmentShader.replace(
      "float dist=length(cameraPosition-land);",
      "if(distance(cameraPosition.xz,land.xz)>8.45)discard;float dist=length(cameraPosition-land);",
    );
  };
  const patch = new T.Mesh(g, m);
  patch.receiveShadow = true;
  patch.frustumCulled = false;
  scene.add(patch);
  const base = ground.geometry.attributes,
    color = new T.BufferAttribute(
      new Float32Array(g.attributes.position.count * 3),
      3,
    );
  g.setAttribute("color", color);
  let last = -1;
  return (p) => {
    patch.visible = p.y - height(p.x, p.z) < 12;
    if (!patch.visible) return;
    const left = Math.round((p.x + half) / step) - 4,
      top = Math.round((p.z + half) / step) - 4,
      id = left + top * size;
    if (id === last) return;
    last = id;
    for (let j = 0; j <= segments; j++)
      for (let i = 0; i <= segments; i++) {
        const u = left + i / 64,
          v = top + j / 64,
          x = u * step - half,
          z = v * step - half,
          q = j * (segments + 1) + i;
        g.attributes.position.setXYZ(q, x, height(x, z), z);
        g.attributes.channel.setX(
          q,
          base.channel.getX(Math.round(u) + size * Math.round(v)),
        );
        const a = u % 1,
          b = v % 1,
          k = Math.floor(u) + size * Math.floor(v),
          flip = a + b > 1;
        for (const attr of ["normal", "color"]) {
          const src = base[attr].array,
            dst = g.attributes[attr].array;
          for (let c = 0; c < 3; c++) {
            const idx = k * 3 + c;
            dst[q * 3 + c] = flip
              ? src[idx + 3 * size + 3] * (a + b - 1) +
                src[idx + 3] * (1 - b) +
                src[idx + 3 * size] * (1 - a)
              : src[idx] * (1 - a - b) +
                src[idx + 3] * a +
                src[idx + 3 * size] * b;
          }
        }
      }
    for (const name of ["position", "normal", "color", "channel"])
      g.attributes[name].needsUpdate = true;
  };
}
