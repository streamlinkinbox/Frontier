import * as T from "three";
import { createRng } from "./rock2/SpatialNoise3D.js";

// A rolled sheet has real creases, an uneven cut edge and a slight buckle. Reuse
// these profiles for the walls, lean-tos and roofs rather than tiling a texture.
function skin(cloth = false) {
  const v = [],
    idx = [],
    n = cloth ? 14 : 32,
    rows = cloth ? 6 : 2;
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i <= n; i++) {
      const u = i / n,
        t = j / rows,
        k = j * (n + 1) + i;
      const sag = Math.sin(Math.PI * u);
      v.push(
        u - 0.5,
        t - 0.5 - (cloth ? 0.17 * sag : 0.022 * Math.sin(i * 0.8)) * (1 - t),
        cloth
          ? 0.32 * Math.sin(13 * u) + 0.6 * sag * Math.sin(t * 3)
          : 0.48 * Math.cos((i * Math.PI) / 2) + 0.24 * Math.sin(7 * u + 3 * t),
      );
      if (j && i) idx.push(k - n - 2, k - n - 1, k, k - n - 2, k, k - 1);
    }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(v, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
function salvageFinish(wood) {
  const m = new T.MeshStandardMaterial({
    roughness: wood ? 0.97 : 0.76,
    metalness: wood ? 0 : 0.22,
    side: T.DoubleSide,
  });
  m.customProgramCacheKey = () => (wood ? "timber" : "tin");
  m.onBeforeCompile = (s) => {
    s.vertexShader =
      "varying vec3 yardP; varying vec3 cut;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
 yardP=(instanceMatrix*vec4(position,1.)).xyz;cut=position;`,
      );
    s.fragmentShader =
      `varying vec3 yardP;varying vec3 cut;
 float hash(vec2 a){vec3 b=fract(a.xyx*.1031);b+=dot(b,b.yzx+33.33);return fract((b.x+b.y)*b.z);}
 float rough(vec2 a){vec2 q=floor(a),f=smoothstep(0.,1.,fract(a));return mix(mix(hash(q),hash(q+vec2(1,0)),f.x),mix(hash(q+vec2(0,1)),hash(q+1.),f.x),f.y);}
 ` +
      s.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
 vec2 p=vec2(yardP.x+yardP.z*.81,yardP.y+yardP.z*.42);
 float patina=rough(p*1.65)*.5+rough(p*6.)*.28+rough(p*18.)*.15+rough(p*85.)*.07;
 ${
   wood
     ? `float grain=rough(vec2(cut.x*41.+patina*4.,p.y*1.2));diffuseColor.rgb*=.25+.68*patina+.65*grain;`
     : `float drip=rough(p*vec2(19.,.75));float wear=patina+.18*drip+.16*smoothstep(.37,.51,abs(cut.y));
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.19,.055,.018),smoothstep(.64,.82,wear)*.86);diffuseColor.rgb*=.4+.68*patina+.45*drip;`
 }
 diffuseColor.rgb*=.59+.41*smoothstep(0.,2.3,yardP.y);`,
      );
  };
  return m;
}
export function shacks({ place, bar, tube, tire, distant }) {
  const tin = skin(),
    cloth = skin(true),
    plank = new T.BoxGeometry();
  tin.finish = salvageFinish(false);
  cloth.finish = plank.finish = salvageFinish(true);
  const plates = [
      0xa24629, 0x6c3526, 0x705849, 0x7b7265, 0x485056, 0x976e49, 0x5e6352,
      0x864430, 0x414644,
    ],
    wood = [0x94704b, 0x563d2d, 0x71513c, 0x9e805d],
    roof = [0x31797b, 0x346769, 0x538f8c, 0x9c5231, 0x574c44, 0x80725f];
  // Running-bond exposed clay pillars with recessed mortar, chipped edges and kiln variation.
  const masonry = new T.BoxGeometry();
  masonry.finish = new T.MeshStandardMaterial({ roughness: 0.97 });
  masonry.finish.onBeforeCompile = (u) => {
    u.vertexShader =
      "varying vec2 faceP;\n" +
      u.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
    vec3 size=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
    faceP=vec2(abs(normal.z)>.5?position.x*size.x:position.z*size.z,position.y*size.y);`,
      );
    u.fragmentShader =
      "varying vec2 faceP;\n" +
      u.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
    vec2 grid=faceP/vec2(.42,.178);grid.x+=.5*mod(floor(grid.y),2.);
    float kiln=fract(sin(dot(floor(grid),vec2(127.1,311.7)))*4375.45);
    vec2 edge=min(fract(grid),1.-fract(grid));float clay=smoothstep(.022,.068,min(edge.x*2.,edge.y));
    diffuseColor.rgb=mix(vec3(.27,.22,.18),diffuseColor.rgb*(.65+.68*kiln),clay);`,
      );
  };
  const colors = [
    0xed7655, 0x1db5af, 0xe5a332, 0x467ed0, 0xd55883, 0x69ae63, 0x22a2c6,
    0xf2ba74, 0xb485cf,
  ];
  const iron = 0x413c37,
    black = 0x201d1c,
    brass = 0xb08349;
  return function shack({
    kind,
    x,
    z,
    w,
    d,
    style,
    floors = 1,
    brick = false,
  }) {
    const r = createRng((x * 73189 + z * 88271) | 0).float,
      pick = (a) => a[Math.floor(r() * a.length)],
      jitter = (s) => (r() - 0.5) * s;
    const small = kind === "shop",
      open = kind === "arcade",
      base = open ? 5 : 0;
    const timber = (X, y, Z, W, H, D, rz = 0, ry = 0, rx = 0) =>
      place(plank, X, y, Z, W, H, D, pick(wood), rz, ry, rx);
    const sheet = (X, y, Z, W, H, c, rz = 0, ry = 0, rx = 0) =>
      place(tin, X, y, Z, W, H, 0.108, c, rz, ry, rx);
    const front = z + d / 2;
    if (open) {
      for (const s of [-1, 1]) {
        const X = x + s * (w / 2 - 0.35);
        for (const a of [-1, 1]) {
          const Z = z + a * (d * 0.5 - 0.24);
          bar(X, 2.5, Z, 0.48, 5, 0.45, iron);
          timber(X - s * 0.83, 4.05, Z, 0.22, 2.58, 0.21, -s * 0.78);
          bar(x, 4.81, Z, w, 0.38, 0.32, iron);
        }
        sheet(X, 2.45, z, d, 5, pick(plates), 0, Math.PI / 2);
        tube(X - s * 0.34, 2.48, front, 0.42, 5, 0.42, 0x8c4b31);
      }
      for (let k = -4; k <= 4; k++)
        timber(x + k * w * 0.11, 4.9, z, 0.16, 0.2, d + 0.8);
    }
    // Staggered upper rooms sit inside the lot rather than repeating the floor below.
    const tiers = [];
    let X = x,
      W = w,
      D = d,
      Y = base,
      Z = z;
    for (let k = 0; k < floors; k++) {
      if (k) {
        W = w * (0.69 + r() * 0.27);
        D = d * (0.72 + r() * 0.22);
        X = x + jitter(w - W);
        Z = z + jitter(d - D);
      }
      const h = (k ? 3.1 : 4.05) + jitter(0.68),
        F = Z + D / 2,
        top = Y + h;
      const color =
        colors[(style + k * 3 + Math.floor(r() * 3)) % colors.length];
      tiers.push([X, Y, Z, W, h, D, color]);
      if (brick && !k) {
        // Exposed masonry carries the first floor, with shops recessed between piers.
        for (const end of [-1, 1]) {
          for (const i of [-1, 0, 1])
            place(
              masonry,
              X + i * (W / 2 - 0.3),
              Y + h / 2,
              Z + end * D * 0.5,
              0.83,
              h,
              0.94,
              0xbc5433,
            );
          place(
            masonry,
            X + end * (W / 2 - 0.3),
            Y + h / 2,
            Z,
            0.86,
            h,
            1.05,
            0xc36142,
          );
          place(
            masonry,
            X + end * (W / 2 - 0.3),
            Y + 0.48,
            Z,
            0.85,
            0.96,
            D,
            0x94452e,
          );
        }
        bar(X, top, F + 0.03, W + 0.74, 0.34, 1.2, 0xa69376);
      }
      if (k && floors >= 4 && k % 2) {
        const u = X + jitter(W * 0.35),
          span = W * 0.56;
        bar(u, Y + 0.16, F + 0.72, span, 0.19, 1.65, 0x655548);
        for (const level of [0.64, 1.22])
          bar(u, Y + level, F + 1.48, span, 0.065, 0.08, iron);
        for (let j = 0; j <= 9; j++)
          bar(
            u + span * (j / 9 - 0.5),
            Y + 0.7,
            F + 1.48,
            0.055,
            1.15,
            0.07,
            iron,
          );
        for (let j = 0; j < 3; j++)
          place(
            cloth,
            u + (span * (j - 1)) / 4,
            Y + 0.86,
            F + 1.58,
            0.81,
            0.85,
            0.12,
            pick(colors),
            jitter(0.12),
          );
      }
      // Recess the dark inner room so the front openings have real depth.
      bar(X, Y + h * 0.5, Z - 0.58, W - 0.27, h - 0.12, D - 1.18, black);
      const bays = Math.max(3, Math.round(W / 2.6)),
        step = W / bays,
        door = Math.floor(bays * (0.26 + r() * 0.48));
      for (let i = 0; i < bays; i++) {
        const U = X - W / 2 + step * (i + 0.5),
          opening = i === door || (!k && i === door + 1 && bays > 4 && !open);
        const timbered = r() < 0.18;
        if (opening) {
          if (k || open) {
            timber(U, Y + 0.5, F, step, 0.97, 0.15);
            for (let q = -1; q <= 1; q++)
              timber(
                U + q * step * 0.34,
                Y + 1.67,
                F - 0.08,
                0.084,
                1.5,
                0.1,
                jitter(0.15),
              );
          }
          sheet(
            U,
            top - 0.45,
            F,
            step + 0.12,
            0.95,
            pick(plates),
            jitter(0.08),
          );
          if (!small) {
            timber(U, top - 1, F + 0.24, step + 0.3, 0.16, 0.55, jitter(0.08));
            if (k || open)
              timber(
                U,
                Y + 1.78,
                F + 0.04,
                step + 0.08,
                0.18,
                0.14,
                jitter(0.4),
              );
            else bar(U, 1.04, F - 0.5, step * 0.92, 0.15, 0.9, iron);
          }
        } else if (timbered) {
          for (let n = 0; n < 6; n++)
            timber(
              U + step * ((n + 0.5) / 6 - 0.5),
              Y + h / 2,
              F + jitter(0.08),
              step / 6 - 0.018,
              h + jitter(0.24),
              0.13,
              jitter(0.025),
            );
          timber(
            U,
            Y + h * 0.52,
            F + 0.17,
            0.17,
            h * 0.91,
            0.12,
            (i % 2 ? 1 : -1) * 0.55,
          );
        } else {
          sheet(
            U,
            Y + h / 2,
            F + jitter(0.1),
            step + 0.16,
            h + 0.13,
            r() < 0.84 ? color : pick(plates),
            jitter(0.044),
          );
          if (r() < 0.62)
            sheet(
              U + jitter(0.64),
              Y + 0.85 + r() * (h - 1.65),
              F + 0.138,
              step * (0.38 + r() * 0.48),
              0.7 + r() * 1.22,
              pick(plates),
              jitter(0.27),
            );
        }
        timber(
          U - step / 2,
          Y + h / 2,
          F + 0.12,
          0.13,
          h + 0.28,
          0.17,
          jitter(0.05),
        );
      }
      for (const s of [-1, 1]) {
        const side = X + s * (W / 2 - 0.03);
        timber(side, Y + h * 0.5, F + 0.13, 0.21, h + 0.52, 0.24, jitter(0.04));
        for (let a = 0; a < 3; a++)
          sheet(
            side,
            Y + h / 2,
            Z + ((a - 1) * D) / 3,
            D / 3 + 0.18,
            h + 0.18,
            a === 1 && r() < 0.28 ? pick(plates) : color,
            0,
            Math.PI / 2,
          );
        for (const t of [0.22, 0.81])
          timber(
            side + s * 0.12,
            Y + t * h,
            Z,
            0.14,
            0.16,
            D + 0.4,
            0,
            0,
            jitter(0.08),
          );
        if (s === 1) sheet(X, Y + h * 0.5, Z - D * 0.5, W, h, color);
      }
      timber(X, top - 0.16, F + 0.23, W + 0.65, 0.23, 0.22, jitter(0.019));
      const paint = !k && !small ? pick(roof.slice(0, 3)) : pick(roof),
        slope = 0.065 + r() * 0.09,
        rise = k === floors - 1 ? D * 0.5 * Math.tan(slope) : 0;
      if (rise) {
        bar(X, top + rise, Z - D / 2, W, 2 * rise, 0.15, iron);
        for (const s of [-1, 1])
          for (let q = 0; q < 8; q++) {
            const h = (2 * rise * (8 - q)) / 8;
            bar(
              X + s * (W / 2 - 0.11),
              top + h / 2,
              Z + D * ((q + 0.5) / 8 - 0.5),
              0.19,
              h,
              D / 8,
              iron,
            );
          }
      }
      for (let b = 0; b < bays; b++) {
        const u = X - W / 2 + step * (b + 0.5);
        sheet(
          u,
          top + 0.3 + rise,
          Z,
          step + 0.37,
          D + 1.46 + jitter(0.65),
          r() < 0.7 ? paint : pick(roof),
          jitter(0.04),
          jitter(0.025),
          Math.PI / 2 + (k === floors - 1 ? slope : 0.025),
        );
      }
      if (k === floors - 1 && floors > 1) {
        // Worn tyres hold the last sloping sheets down. Two sidewalls and a tread.
        for (const side of [-1, 1]) {
          const dx = side * W * 0.3,
            dz = D * 0.32;
          const count = side === 1 ? 1 + (style % 3) : 1;
          for (let n = 0; n < count; n++)
            for (const offset of [-0.075, 0, 0.075])
              place(
                tire,
                X + dx,
                top + rise + 0.51 - dz * Math.tan(slope) + n * 0.3 + offset,
                Z + dz,
                1.32,
                1.2,
                1.32,
                offset ? black : 0x343432,
                0,
                0,
                slope,
              );
        }
      }
      // Uneven lean-to, with genuinely folded sheets instead of a solid wedge.
      const span = W * (0.5 + r() * 0.45),
        mid = X + jitter(W - span),
        pitch = 0.19 + r() * 0.22,
        len = 1.6 + r() * 1.25;
      for (let a = 0; a < 4; a++)
        sheet(
          mid + (span * (a - 1.5)) / 4,
          top - 0.74 + jitter(0.09),
          F + len * 0.44,
          span / 4 + 0.16,
          len + jitter(0.34),
          a === 0 ? pick(roof) : paint,
          jitter(0.055),
          jitter(0.04),
          Math.PI / 2 + pitch,
        );
      for (const s of [-1, 1]) {
        const post = mid + s * span * 0.47;
        timber(
          post,
          top - 0.83,
          F + len * 0.39,
          0.11,
          0.13,
          len + 0.2,
          0,
          0,
          pitch,
        );
        if (!open && !k)
          timber(
            post,
            (top - 1) / 2,
            F + len * 0.8,
            0.13,
            top - 0.75,
            0.14,
            jitter(0.12),
          );
        else timber(post, top - 1.26, F + 0.72, 0.13, 1.63, 0.13, 0, 0, 0.94);
      }
      if (!small && k && r() < 0.81) {
        const U = X + jitter(W * 0.52);
        place(
          cloth,
          U,
          top - 1.26,
          F + 0.6,
          2 + r() * 2.7,
          2,
          0.42,
          pick([0xb88969, 0x949383, 0x7d583f]),
          jitter(0.16),
        );
        timber(U, top - 0.22, F + 0.61, 4.8, 0.09, 0.09);
      }
      Y = top + 0.25 + rise;
    }
    // Exhaust stacks, water drums, improvised rooftop salvage.
    const stack = X + W * 0.26;
    tube(stack, Y + 1, Z, 0.55, 3.6, 0.55, iron);
    tube(stack, Y + 2.74, Z, 0.76, 0.23, 0.76, black);
    if (style % 3 === 1)
      place(
        distant[style],
        X - 0.7,
        Y + 0.83,
        Z,
        1,
        1,
        1,
        0xffffff,
        jitter(0.23),
        style,
      );
    else {
      tube(X - W * 0.23, Y + 1.07, Z, 2, 2.38, 2, pick(plates));
      for (const h of [0.09, 1.8, 2.23])
        tube(X - W * 0.23, Y + h, Z, 2.12, 0.11, 2.12, iron);
    }
    // The service mast is fixed to the front corner, even on stepped upper floors.
    const feed = x - w * 0.44;
    const mastTop = Math.max(7.4, Y + 1.9);
    tiers.mast = mastTop;
    tube(
      feed,
      (mastTop + base) / 2,
      front + 0.44,
      0.138,
      mastTop - base,
      0.138,
      iron,
    );
    bar(feed, mastTop - 0.19, front + 0.44, 1.72, 0.11, 0.12, 0x655443);
    for (const offset of [-0.68, 0, 0.68]) {
      tube(
        feed + offset,
        mastTop - 0.03,
        front + 0.44,
        0.135,
        0.29,
        0.135,
        0xa5b8a8,
      );
      tube(
        feed + offset,
        mastTop + 0.04,
        front + 0.44,
        0.205,
        0.065,
        0.205,
        0x506660,
      );
    }
    bar(feed + 0.29, base + 2.6, front + 0.39, 0.5, 0.72, 0.27, 0x485052);
    bar(feed + 0.29, base + 2.71, front + 0.54, 0.32, 0.19, 0.06, 0x151c1d);
    tube(
      feed + 0.18,
      (base + 2.95 + mastTop) / 2,
      front + 0.51,
      0.043,
      mastTop - base - 2.95,
      0.043,
      black,
    );
    if (small) return tiers;
    const s = style % 2 ? 1 : -1,
      px = x + s * (w / 2 - 0.82),
      py = base + 0.92;
    tube(px, (Y + py) / 2, front + 0.6, 0.53, Y - py, 0.53, brass);
    for (let h = py; h < Y; h += 1.62)
      tube(px, h, front + 0.6, 0.71, 0.14, 0.71, iron);
    tube(px - s * 1.02, py, front + 0.6, 0.53, 2.09, 0.53, brass, Math.PI / 2);
    for (let i = 0; i < 4; i++) {
      const u = x - s * (w * 0.5 - 0.84 - i * 0.75);
      if (!open) {
        const v = front + 1 + r();
        tube(u, 0.58, v, 0.74, 1.16, 0.74, pick(plates));
        for (const t of [0.1, 0.8, 1.15]) tube(u, t, v, 0.79, 0.06, 0.79, iron);
      }
      timber(
        u,
        base + 1.33,
        front + 0.32 + i * 0.12,
        0.19,
        2 + r() * 1.64,
        0.14,
        jitter(0.65),
        0,
        0.2,
      );
    }
    if (!open)
      place(
        tire,
        px - 0.8,
        0.56,
        front + 1.35,
        1.39,
        1.39,
        1.39,
        black,
        1.18,
        0.2,
      );
    // Tie both ends of the overhead wire into the structural posts.
    const pole = x - w * 0.44;
    for (const side of [-1, 1]) {
      const u = x + side * w * 0.44;
      tube(
        u,
        base + (Y - base) / 2 + 0.4,
        front + 0.44,
        0.143,
        Y - base + 0.8,
        0.143,
        iron,
      );
      for (let h = base + 1; h < Y; h += 2.9)
        bar(u, h, front - 0.14, 0.2, 0.14, 1.45, iron);
    }
    // Recovered ducting bends into the facade and returns to the tank level.
    tube(
      px - s * 2.02,
      py,
      front + 0.04,
      0.54,
      1.18,
      0.54,
      brass,
      0,
      0,
      Math.PI / 2,
    );
    tube(
      px - s * 2.02,
      py,
      front + 0.25,
      0.74,
      0.12,
      0.74,
      iron,
      0,
      0,
      Math.PI / 2,
    );
    tube(px, Y, front + 0.6, 0.72, 0.36, 0.72, iron);
    const run = front + 0.6 - z;
    tube(
      px,
      Y,
      front + 0.6 - run / 2,
      0.52,
      run,
      0.52,
      brass,
      0,
      0,
      Math.PI / 2,
    );
    tube(px, (Y + base) * 0.5, z, 0.46, Y - base, 0.46, brass);
    for (let h = base + 0.86; h < Y; h += 2.2)
      bar(px, h, front + 0.25, 0.32, 0.11, 0.9, iron);
    if (!open) {
      // Leaning pallet, crate and surplus sheet offcuts at the shop edge.
      const u = x - s * (w * 0.5 - 2.8),
        v = front + 2.23;
      for (let j = 0; j < 5; j++)
        timber(
          u + j * 0.25,
          1,
          v,
          0.22,
          2 + jitter(0.15),
          0.085,
          0.08,
          0,
          -0.28,
        );
      for (const h of [0.4, 1.48])
        timber(u + 0.5, h, v + 0.08 + (1 - h) * 0.28, 1.52, 0.14, 0.12, 0.04);
      const rack = x + s * (w * 0.17 + jitter(1));
      for (let j = 0; j < 3; j++)
        timber(
          rack,
          1.1 + j * 0.33,
          front + 1.45,
          1.93,
          0.12,
          0.75,
          jitter(0.07),
        );
      for (const d of [-0.78, 0.78])
        timber(rack + d, 0.91, front + 1.43, 0.13, 1.87, 0.16);
      for (let j = 0; j < 6; j++)
        tube(
          rack - 0.69 + j * 0.26,
          1.96,
          front + 1.45,
          0.2,
          0.28,
          0.2,
          pick(plates),
        );
    }

    tube(pole, Y + 1, front + 0.44, 0.1, 4, 0.1, iron);
    for (let j = 0; j < (style % 3 === 0 ? 0 : 4); j++)
      bar(
        pole,
        Y + 1.5 + j * 0.35,
        front + 0.44,
        1.2 + j * 0.31,
        0.05,
        0.07,
        iron,
      );
    for (let q = 0; q < 2; q++)
      for (let i = 0; i < 12; i++) {
        const a = (i + 0.5) / 12,
          h = 1.15 + q * 0.41;
        bar(
          x + w * 0.88 * (a - 0.5),
          Y + 0.7 - h * Math.sin(Math.PI * a),
          front + 0.48,
          (w * 0.88) / 12 + 0.035,
          0.05,
          0.055,
          black,
          -Math.atan((h * Math.PI * Math.cos(Math.PI * a)) / (0.88 * w)),
        );
      }
    return tiers;
  };
}
