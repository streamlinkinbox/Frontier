import * as T from "three";
import { createNoise3D } from "simplex-noise";
import { railEnd } from "./workings.js";

export function colliery({
  kit,
  place,
  bar,
  tube,
  parts,
  r,
  pick,
  cyl,
  cube,
  rounded,
}) {
  const noise = createNoise3D(r),
    { sin, cos, PI } = Math,
    iron = 0x403936,
    steel = 0x898580,
    wood = 0x795032,
    black = 0x211f1e;
  // Displace shared positions before computing normals so adjacent faces stay sealed.
  function fracture(n) {
    const g = new T.BoxGeometry(1, 1, 1, n, n, n),
      p = g.attributes.position,
      seed = r() * 100;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i),
        s = seed + y * 0.65 + x * 0.13 - z * 0.08;
      const fold =
        noise(x * 2, s * 4, z * 2) * 0.16 +
        noise(x * 5, s * 11, z * 5) * 0.073 +
        noise(x * 14, s * 35, z * 14) * 0.027;
      const bevel =
        1 - 0.54 * Math.max(0, Math.abs(x) + Math.abs(z) + Math.abs(y) - 0.96);
      p.setXYZ(
        i,
        x * (bevel + fold) + y * 0.14,
        y * (bevel + fold * 0.58) + x * 0.082,
        z * (bevel + fold) - y * 0.09,
      );
    }
    g.computeVertexNormals();
    return g;
  }
  const stone = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.94,
  });
  stone.onBeforeCompile = (u) => {
    u.vertexShader =
      "varying vec3 vein;\n" +
      u.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
 vein=(instanceMatrix*vec4(position,1.)).xyz;`,
      );
    u.fragmentShader =
      `varying vec3 vein;
 float hashRock(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
 float strata(vec3 p){vec3 i=floor(p),a=fract(p);a=a*a*(3.-2.*a);vec3 x=vec3(1,0,0),y=x.yxz,z=x.yzx;
 return mix(mix(mix(hashRock(i),hashRock(i+x),a.x),mix(hashRock(i+y),hashRock(i+x+y),a.x),a.y),mix(mix(hashRock(i+z),hashRock(i+x+z),a.x),mix(hashRock(i+y+z),hashRock(i+1.),a.x),a.y),a.z);}
 ` +
      u.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
 vec3 vp=vein;vp.y+=vp.x*.19+vp.z*.08+strata(vp*.5)*.4;
 float band=strata(vp*vec3(.67,11.,.7)), grain=strata(vp*18.)*.6+strata(vp*77.)*.4;
 diffuseColor.rgb*=.21+band*.74+grain*.84; diffuseColor.rgb+=vec3(.11,.085,.048)*smoothstep(.78,.93,band);`,
      );
  };
  const ore = Array.from({ length: 6 }, () => fracture(3)),
    blocks = Array.from({ length: 7 }, () => {
      const g = kit((f) => f(0, 0, 0, 1, 1, 1, 0xffffff, fracture(9)));
      g.finish = stone;
      return g;
    });
  const chips = kit((f) => f(0, 0, 0, 1, 1, 1, 0xffffff, fracture(2)));
  const palette = [0x776252, 0x574e47, 0x6f6962, 0x51483f, 0x463b35];
  for (let i = 0; i < 6; i++)
    parts["slab" + i] = kit((f) => {
      f(0, 0, 0, 2.62, 1.85, 2.58, pick(palette), fracture(8));
      for (let j = 0; j < 5; j++)
        f(
          r() * 1.8 - 0.9,
          -0.73,
          r() * 1.8 - 0.9,
          0.74,
          0.37,
          0.68,
          pick(palette),
          pick(ore),
          r(),
          r(),
        );
    });
  parts.lagging = kit((f) => {
    for (const a of [-1, 1]) f(a * 0.48, 0, 0, 0.78, 0.27, 7.6, wood);
  });
  parts.pitprop = kit((f) => {
    f(0, 0, 0, 0.57, 9.3, 0.57, wood);
    for (const a of [-1, 1]) {
      f(0, a * 4.28, 0, 0.65, 0.42, 0.65, iron);
      for (const b of [-1, 1])
        f(0, a * 4.28, b * 0.34, 0.13, 0.07, 0.13, steel, cyl, PI / 2);
    }
  });
  parts.lintel = kit((f) => {
    f(0, 0, 0, 13, 0.8, 0.7, wood);
    for (let i = -6; i <= 6; i += 3) f(i, 0, 0, 0.28, 0.86, 0.76, iron);
  });
  for (let i = 0; i < 3; i++)
    parts["cart" + i] = kit((f) => {
      for (const a of [-1, 1]) {
        f(a * 1.53, 0.21, 0, 0.12, 0.32, 0.34, black, rounded);
        f(
          a * 1.61,
          0.21,
          0,
          0.09,
          0.22,
          0.24,
          a > 0 ? 0xffedaa : 0xe12316,
          rounded,
        );
      }
      const oxide = [0xad5027, 0x885132, 0xb37430][i];
      f(0, -0.36, 0, 3.05, 0.18, 1.62, black, rounded);
      for (const a of [-1, 1]) {
        f(0, -0.49, a * 0.49, 3.2, 0.2, 0.18, iron);
        f(a * 1.56, -0.48, 0, 0.31, 0.2, 0.49, steel, rounded);
        f(0, 0.29, a * 0.789, 2.86, 1.24, 0.075, oxide, cube, a * 0.22);
        f(a * 1.4, 0.29, 0, 0.08, 1.24, 1.74, oxide, cube, 0, 0, -a * 0.115);
        for (const y of [-0.26, 0.9]) {
          f(0, y, a * (0.84 + 0.22 * y - 0.06), 3, 0.096, 0.13, iron);
          f(a * (1.39 + 0.11 * y), y, 0, 0.13, 0.1, 1.85, iron);
        }
        for (const x of [-1.32, -0.62, 0.62, 1.32]) {
          f(x, 0.29, a * 0.855, 0.105, 1.28, 0.09, iron, cube, a * 0.22);
          for (let k = 0; k < 5; k++)
            f(
              x,
              k * 0.257 - 0.23,
              a * (0.8 + 0.057 * k),
              0.063,
              0.045,
              0.063,
              steel,
              cyl,
              PI / 2,
            );
        }
        f(a * 0.94, -0.68, 0, 0.17, 1.98, 0.17, black, cyl, PI / 2);
        for (const b of [-1, 1]) {
          const X = 0.94 * b,
            Z = 0.76 * a;
          f(X, -0.68, Z, 0.64, 0.19, 0.64, steel, cyl, PI / 2);
          f(X, -0.68, Z - a * 0.1, 0.72, 0.05, 0.72, iron, cyl, PI / 2);
          f(X, -0.68, Z + a * 0.1, 0.5, 0.05, 0.5, black, cyl, PI / 2);
          for (let k = 0; k < 4; k++)
            f(
              X,
              -0.68,
              Z + a * 0.135,
              0.055,
              0.51,
              0.043,
              iron,
              cube,
              0,
              0,
              (k * PI) / 4,
            );
          f(X, -0.68, Z + a * 0.17, 0.21, 0.12, 0.21, steel, cyl, PI / 2);
        }
        f(a * 1.51, 0.5, 0, 0.08, 0.38, 0.64, black);
        for (let k = 0; k <= i; k++)
          f(a * 1.56, 0.5, k * 0.15 - 0.14, 0.03, 0.26, 0.08, 0xffda8a);
      }
      f(0, 0.48, 0, 2.69, 0.46, 1.46, black);
      for (let j = 0; j < 42; j++) {
        const x = r() * 2.35 - 1.175,
          z = r() * 1.26 - 0.63;
        f(
          x,
          0.79 + r() * 0.23 - 0.19 * Math.abs(z),
          z,
          0.3 + r() * 0.38,
          0.3 + r() * 0.36,
          0.42,
          pick([black, iron, 0x413832, 0x766253]),
          pick(ore),
          r(),
          r(),
        );
      }
    });
  function track({ paths, bays, main }) {
    function line(x, Z, angle, step, ties) {
      const dx = sin(angle),
        dz = cos(angle);
      if (ties) bar(x, 0.012, Z, 0.25, 0.075, 2.5, wood, 0, angle);
      for (const a of [-1, 1]) {
        const X = x + a * dx * 0.76,
          Y = Z + a * dz * 0.76;
        bar(X, 0.065, Y, step, 0.036, 0.17, iron, 0, angle);
        bar(X, 0.114, Y, step, 0.08, 0.054, 0x693d26, 0, angle);
        bar(X, 0.164, Y, step, 0.047, 0.098, steel, 0, angle);
        if (ties)
          for (const b of [-1, 1])
            tube(
              X + b * dx * 0.14,
              0.081,
              Y + b * dz * 0.14,
              0.078,
              0.089,
              0.078,
              black,
            );
      }
    }
    main.forEach((p, i) => {
      const q = main[(i + 1) % main.length];
      line(
        (p.x + q.x) / 2,
        (p.z + q.z) / 2,
        -Math.atan2(q.z - p.z, q.x - p.x),
        Math.hypot(q.z - p.z, q.x - p.x) + 0.045,
        true,
      );
    });
    paths.forEach((path, index) =>
      path.forEach((p, i) => {
        const q = path[(i + 1) % path.length],
          offset = Math.abs(p.z - paths[1][i].z);
        if (
          index !== 1 &&
          offset < 0.01 &&
          Math.abs(q.z - paths[1][(i + 1) % path.length].z) < 0.01
        )
          return;
        const angle = -Math.atan2(q.z - p.z, q.x - p.x),
          x = (p.x + q.x) / 2,
          z = (p.z + q.z) / 2;
        line(
          x,
          z,
          angle,
          Math.hypot(q.x - p.x, q.z - p.z) + 0.055,
          index === 1 || offset > 1.95,
        );
        if (p.bay || index !== 1) return;
        const dx = sin(angle),
          dz = cos(angle);
        bar(x, 6, z, 1.28, 1.5, 9, 0x312923, 0, angle);
        if (i % 3 === 0)
          for (const a of [-1, 1]) {
            place(
              pick(blocks),
              x + a * dx * 3.88,
              2.6,
              z + a * dz * 3.88,
              4.6,
              6.1,
              1.8,
              pick(palette),
              0,
              angle,
            );
            place(
              chips,
              x + a * dx * 2.7,
              0.14,
              z + a * dz * 2.7,
              1.9,
              0.62,
              1.3,
              pick(palette),
              0,
              angle,
            );
          }
        for (const a of [-1, 1]) {
          bar(
            x + a * dx * 4,
            2.6,
            z + a * dz * 4,
            1.26,
            6,
            1.3,
            0x443d37,
            0,
            angle,
          );
          if (i % 5 === 0)
            bar(
              x + a * dx * 2.95,
              2.49,
              z + a * dz * 2.95,
              0.39,
              5,
              0.44,
              wood,
              0,
              angle,
            );
        }
        if (i % 5 === 0) {
          bar(x, 4.95, z, 0.48, 0.56, 6.64, wood, 0, angle);
          tube(x, 4.5, z, 0.45, 0.42, 0.45, 0xffc077);
        }
      }),
    );
    for (const { railZ } of bays)
      for (let j = 0; j < 145; j++) {
        const size = 0.05 + r() * 0.24;
        place(
          chips,
          (r() - 0.5) * railEnd * 2,
          0.025,
          railZ + (j % 2 ? 1 : -1) * (0.85 + r() * 0.93),
          size,
          0.53 * size,
          size,
          pick(palette),
          r(),
          r(),
        );
      }
  }
  function tunnel({ x, y, z, w, h, d, kind }) {
    if (kind === "pier") {
      bar(x, y, z, w, h, d, 0x413933);
      bar(x, 10, z + 23, w, 10, 10, 0x403938);
      for (const a of [-1, 1]) {
        bar(x, 2.5, z + 23 + a * 3.5, 0.6, 5, 0.64, wood);
        bar(x, 4.7, z + 23, 0.65, 0.57, 7.6, wood);
      }
      return;
    }
    const cap = kind === "cap";
    bar(x, y, z, w * 0.91, h, d * 0.97, 0x302a26);
    if (cap) {
      for (let j = 0; j < 42; j++)
        place(
          pick(blocks),
          -33 + 11 * (j % 7),
          14.4 + r(),
          z - 19 + Math.floor(j / 7) * 7.6,
          15,
          4 + r(),
          11,
          pick(palette),
          r() * 0.15,
          r() * 0.24,
        );
      for (const a of [-1, 1])
        for (let j = -5; j <= 5; j++) {
          bar(j * 6, 11.96, z + a * 12, 6, 0.32, 0.3, wood);
          tube(j * 6, 11.47, z + a * 12, 0.42, 0.56, 0.42, 0xffbb56);
          tube(j * 6, 11.77, z + a * 12, 0.71, 0.16, 0.71, iron);
        }
    } else {
      for (let i = 0; i < 7; i++)
        for (let j = 0; j < Math.ceil(d / 5); j++) {
          place(
            pick(blocks),
            x + (r() - 0.5) * 0.59,
            i * 2.16 + 0.92,
            Math.abs(x) > 35
              ? z - d / 2 + ((j + 0.5) * d) / Math.ceil(d / 5)
              : z + (j - 1) * 2.85,
            Math.abs(x) > 35 ? w * 0.98 : w * 1.14,
            2.94 + r(),
            Math.abs(x) > 35 ? 6 + r() * 2 : 4 + r() * 0.7,
            pick(palette),
            0.05 + r() * 0.12,
            r() * 0.13,
            r() * 0.13,
          );
        }
      for (let j = 0; j < 56; j++) {
        const size = 0.14 + r() ** 3 * 1.1;
        place(
          chips,
          x + (j % 2 ? 1 : -1) * (w * 0.52 + r()),
          size * 0.21,
          z + (r() - 0.5) * d,
          size,
          size * 0.74,
          size,
          pick(palette),
          r(),
          r(),
        );
      }
    }
  }
  return { track, tunnel };
}
