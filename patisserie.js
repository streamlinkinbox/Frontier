import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
// Separate batches for porous biscuit, whipped icing, pulled sugar and window glass.
export function patisserie({ kit, place, r, pick, sugar }) {
  const cream = 0xfff6da,
    cocoa = 0x73371e,
    red = 0xec254f;
  function surface(roughness, grain, glaze = 0) {
    const m = new T.MeshPhysicalMaterial({
      vertexColors: true,
      roughness,
      clearcoat: glaze,
      clearcoatRoughness: 0.17,
    });
    if (grain) {
      const size = 256,
        data = new Uint8Array(size * size);
      for (let i = 0; i < data.length; i++)
        data[i] = Math.floor(80 + r() * 135 - (r() < 0.08 ? 78 : 0));
      const tex = new T.DataTexture(data, size, size, T.RedFormat);
      tex.wrapS = tex.wrapT = T.RepeatWrapping;
      tex.generateMipmaps = true;
      tex.minFilter = T.LinearMipmapLinearFilter;
      tex.magFilter = T.LinearFilter;
      tex.needsUpdate = true;
      m.bumpMap = tex;
      m.bumpScale = grain;
      m.onBeforeCompile = (u) => {
        u.vertexShader = u.vertexShader.replace(
          "#include <uv_vertex>",
          `#include <uv_vertex>
 vec3 scaleP=position*vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
 vBumpMapUv=vec2(scaleP.x+scaleP.z*.72,scaleP.y+scaleP.z*.81)*.24;`,
        );
        u.fragmentShader = u.fragmentShader.replace(
          "#include <color_fragment>",
          `#include <color_fragment>
 diffuseColor.rgb*=.71+.43*texture2D(bumpMap,vBumpMapUv).r;`,
        );
      };
    }
    return m;
  }
  const bread = surface(0.91, 0.065),
    icing = surface(0.42, 0.009, 0.15),
    candy = surface(0.18, 0, 0.66),
    glass = surface(0.21, 0, 0.42);
  glass.emissive.set(0xff9e38);
  glass.emissiveIntensity = 0.75;
  function geo(shape, material) {
    const g = kit((f) => f(0, 0, 0, 1, 1, 1, 0xffffff, shape));
    g.finish = material;
    return g;
  }
  const round = new RoundedBoxGeometry(1, 1, 1, 2, 0.085),
    ball = new T.SphereGeometry(0.5, 14, 10),
    cyl = new T.CylinderGeometry(0.5, 0.5, 1, 28),
    biscuit = geo(round, bread),
    fondant = geo(round, icing),
    drop = geo(ball, icing),
    bean = geo(ball, candy),
    pane = geo(round, glass),
    column = geo(cyl, bread),
    cake = geo(cyl, icing),
    cone = geo(new T.ConeGeometry(0.5, 1, 32), candy),
    rim = geo(new T.TorusGeometry(0.45, 0.055, 8, 32), icing),
    disc = geo(cyl, candy);
  const tri = new T.Shape();
  tri.moveTo(-0.5, 0);
  tri.lineTo(0.5, 0);
  tri.lineTo(0, 1);
  tri.closePath();
  const gable = geo(
    new T.ExtrudeGeometry(tri, { depth: 1, bevelEnabled: false }).translate(
      0,
      0,
      -0.5,
    ),
    bread,
  );
  const swirl = geo(
    new T.TubeGeometry(
      new T.CatmullRomCurve3(
        Array.from({ length: 100 }, (_, i) => {
          const a = i * 0.18;
          return new T.Vector3(
            0.0047 * i * Math.cos(a),
            0.0047 * i * Math.sin(a),
            0,
          );
        }),
      ),
      110,
      0.039,
      8,
      false,
    ),
    icing,
  );
  function house(x, z, colour) {
    const turn = x > 0 ? -Math.PI / 2 : Math.PI / 2,
      flavour = pick([0xb65b32, 0xd9834b, 0xb96333, 0xda904d]),
      accent = pick(sugar),
      H = 6.6 + r() * 1.7,
      style = Math.floor(r() * 3);
    // Shopfronts face the route; both gable ends get windows.
    function put(g, u, y, v, w, h, d, c, rz = 0, rx = 0) {
      const q = new T.Euler().setFromQuaternion(
        new T.Quaternion()
          .setFromEuler(new T.Euler(0, turn, 0))
          .multiply(new T.Quaternion().setFromEuler(new T.Euler(rx, 0, rz))),
      );
      place(
        g,
        x + v * Math.sin(turn),
        y,
        z - u * Math.sin(turn),
        w,
        h,
        d,
        c,
        q.z,
        q.y,
        q.x,
      );
    }
    function windowAt(u, y, v, front) {
      const f = front;
      put(biscuit, u, y, v, 2.28, 2.76, 0.32, cocoa);
      put(fondant, u, y, v + f * 0.17, 2.05, 2.53, 0.22, cream);
      put(pane, u, y, v + f * 0.3, 1.65, 2.14, 0.11, 0xffbf52);
      for (const k of [-1, 1]) {
        put(fondant, u + 0.39 * k, y, v + f * 0.39, 0.09, 2.2, 0.08, cream);
        put(fondant, u, y + k * 0.38, v + f * 0.39, 1.76, 0.1, 0.08, cream);
      }
      put(fondant, u, y - 1.34, v + f * 0.36, 2.46, 0.25, 0.74, cream);
      for (let i = -2; i <= 2; i++)
        put(
          bean,
          u + i * 0.39,
          y - 1.05,
          v + f * 0.53,
          0.39,
          0.42,
          0.39,
          pick(sugar),
        );
    }
    // Scalloped wafer terrace and a path of sandwich biscuits.
    put(fondant, 0, 0.015, 1.1, 13.8, 0.18, 14, 0xffbca4);
    for (let i = -6; i <= 6; i++) {
      put(drop, i, 0.09, 8, 1.18, 0.32, 1.07, cream);
      for (const a of [-1, 1])
        put(drop, a * 6.7, 0.11, i + 1, 1.16, 0.37, 1.16, cream);
    }
    for (let i = 0; i < 3; i++)
      put(biscuit, 0, 0.14, 5.95 + i * 1.24, 3.28, 0.16, 1.15, 0xe9a76a);
    for (const a of [-1, 1]) {
      put(biscuit, a * 4, 0.39, 6.21, 3.81, 0.68, 1.43, cocoa);
      put(fondant, a * 4, 0.74, 6.21, 3.92, 0.18, 1.57, cream);
      for (let j = 0; j < 7; j++)
        put(
          bean,
          a * (2.47 + j * 0.5),
          0.96,
          6.21,
          0.68,
          0.55 + r() * 0.91,
          0.89,
          pick(sugar),
        );
    }
    put(biscuit, 0, H / 2, 0, 10.9, H, 9.9, flavour);
    for (let j = 0; j < 3; j++)
      put(
        fondant,
        0,
        0.28 + j * 0.34,
        0,
        11.05,
        0.31,
        10.12,
        j === 1 ? cream : cocoa,
      );
    for (const a of [-1, 1]) {
      for (const b of [-1, 1]) {
        for (let j = 0; j < H / 0.52; j++)
          put(
            cake,
            5.22 * a,
            0.26 + j * 0.52,
            4.83 * b,
            0.67,
            0.55,
            0.67,
            j % 2 ? cream : red,
            0.13,
          );
        windowAt(a * 3.16, 3.27, b * 4.96, b);
      }
      for (let i = -1; i <= 1; i++) {
        place(
          fondant,
          x + i * 2.95,
          3.56,
          z + a * 5.44,
          2.23,
          2.89,
          0.32,
          cream,
        );
        place(
          pane,
          x + i * 2.95,
          3.56,
          z + a * 5.64,
          1.84,
          2.47,
          0.16,
          0xffb454,
        );
        place(
          biscuit,
          x + i * 2.95,
          3.56,
          z + a * 5.78,
          0.13,
          2.54,
          0.12,
          cocoa,
        );
        place(
          biscuit,
          x + i * 2.95,
          3.56,
          z + a * 5.78,
          1.9,
          0.13,
          0.12,
          cocoa,
        );
        place(
          fondant,
          x + i * 2.95,
          2.06,
          z + a * 5.67,
          2.47,
          0.23,
          0.65,
          cream,
        );
      }
    }
    put(fondant, 0, 2.13, 5, 2.88, 4.38, 0.5, cream);
    put(biscuit, 0, 2.08, 5.24, 2.46, 4.17, 0.26, cocoa);
    put(fondant, 0, 2, 5.39, 2.13, 3.96, 0.22, colour);
    put(rim, 0, 2.8, 5.54, 1.37, 1.37, 1.2, cream);
    put(bean, 0, 2.8, 5.52, 1.13, 1.13, 0.26, accent);
    put(bean, 0.79, 1.71, 5.6, 0.31, 0.31, 0.32, 0xffcb30);
    for (let k = -5; k <= 5; k++) {
      put(
        fondant,
        k * 0.39,
        4.8,
        5.74,
        0.4,
        0.22,
        1.98,
        k % 2 ? cream : colour,
        0,
        0.3,
      );
      put(drop, k * 0.39, 4.49, 6.65, 0.44, 0.49, 0.4, k % 2 ? cream : colour);
    }
    if (style !== 2) {
      const rise = style ? 5.6 : 3.7,
        angle = Math.atan(rise / 5.5);
      put(gable, 0, H - 0.15, 0, 10.92, rise, 9.82, flavour);
      for (const a of [-1, 1]) {
        put(
          fondant,
          3 * a,
          H + rise * 0.45,
          0,
          6.28 / Math.cos(angle),
          0.55,
          11.6,
          colour,
          -a * angle,
        );
        for (let j = 0; j < 7; j++)
          for (let k = -4; k <= 4; k++) {
            const u = 0.45 + j * 0.85;
            put(
              bean,
              u * a,
              H + rise - u * Math.tan(angle) + 0.35,
              k * 1.19,
              1.45,
              0.54,
              1.35,
              (j + k) % 3 ? colour : accent,
              -a * angle,
            );
          }
        for (let j = -8; j <= 8; j++)
          put(drop, a * 6.04, H - 0.45, j * 0.69, 0.77, 0.8 + r(), 0.86, cream);
        for (let k = 0; k <= 12; k++)
          put(
            drop,
            k * 0.49 * a,
            H + rise - k * 0.49 * Math.tan(angle),
            5.78,
            0.85,
            0.88,
            0.73,
            cream,
          );
      }
      put(rim, 0, H + 1.24, 5, 2.02, 2.02, 2, cream);
      put(bean, 0, H + 1.24, 5.04, 1.73, 1.73, 0.27, accent);
      put(swirl, 0, H + 1.24, 5.21, 1.76, 1.76, 1.76, cream);
      put(biscuit, -3.2, H + rise * 0.72, -2, 1.33, 4, 1.44, cocoa);
      put(fondant, -3.2, H + rise * 0.72 + 2, -2, 1.68, 0.53, 1.74, cream);
    } else {
      put(fondant, 0, H, 0, 11.8, 0.85, 10.9, cream);
      for (let k = 0; k < 3; k++) {
        const w = 10.6 - k * 2.7,
          h = H + 1 + k * 1.57;
        put(column, 0, h, 0, w, 1.62, w, flavour);
        put(
          cake,
          0,
          h + 0.56,
          0,
          w + 0.34,
          0.65,
          w + 0.34,
          k % 2 ? accent : colour,
        );
        for (let j = 0; j < 22; j++) {
          const a = (j * Math.PI) / 11;
          put(
            drop,
            w * 0.5 * Math.cos(a),
            h + 0.42,
            w * 0.5 * Math.sin(a),
            0.65,
            0.77 + r(),
            0.65,
            cream,
          );
        }
      }
      put(bean, 0, H + 5.6, 0, 1.92, 1.95, 1.92, red);
    }
    if (style === 1) {
      put(column, -4, H * 0.66, 3, 3.2, H * 1.32, 3.2, flavour);
      put(cake, -4, H * 1.3, 3, 3.8, 0.74, 3.8, cream);
      put(cone, -4, H * 1.3 + 2.6, 3, 4, 5, 4, accent);
      put(bean, -4, H * 1.3 + 5.1, 3, 0.84, 0.84, 0.84, red);
    }
  }
  return { house, swirl, disc, bean, icing, candy, bread };
}
