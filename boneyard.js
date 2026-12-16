import * as T from "three";
export function boneyard(
  city,
  {
    kit,
    place,
    bar,
    tube,
    orb,
    gem,
    paint,
    pick,
    r,
    jet,
    distant,
    pipe,
    cyl,
    cube,
    ring,
  },
) {
  const rust = 0x99472c,
    dark = 0x292827,
    sand = 0xc69968,
    ivory = 0xcbbea2,
    blue = 0x3a7777,
    steel = 0x615950;
  const tire = kit((f) => f(0, 0, 0, 1, 1, 1, 0xffffff, ring));
  const ribs = kit((f) => {
    for (let k = 0; k < 22; k++)
      f(
        k / 22 - 0.48,
        0,
        0,
        0.048,
        1,
        1,
        0xffffff,
        cube,
        0,
        (k % 2 ? 1 : -1) * 0.48,
      );
  });
  const hull = kit((f) => {
    // Taper both ends of the hull, with a raised bow and a rusted waterline.
    for (let j = -14; j <= 14; j++) {
      const u = j / 14,
        width = 16 * (1 - 0.84 * Math.pow(Math.abs(u), 4)),
        h = 10 + 4 * Math.pow(u, 4);
      f(j * 2.3, h * 0.45, 0, 2.36, h, width, rust);
      f(j * 2.3, h - 0.9, 0, 2.36, 3.1, width + 0.3, 0x424449);
      f(j * 2.3, h + 0.76, 0, 2.4, 0.26, width + 0.7, ivory);
      for (const a of [-1, 1]) {
        f(
          j * 2.3,
          h - 0.54,
          a * (width * 0.5 + 0.18),
          0.7,
          0.7,
          0.12,
          dark,
          cyl,
          Math.PI / 2,
        );
        f(j * 2.3, h + 1.4, a * width * 0.49, 0.08, 1.28, 0.08, steel);
      }
    }
    for (let k = 0; k < 3; k++) {
      f(-16, 12 + k * 3.3, 0, 15 - k * 2, 3.3, 13 - k, ivory);
      f(-16, 13.68 + k * 3.3, 0, 16 - k * 2, 0.24, 14 - k, rust);
      for (let j = -3; j <= 3; j++)
        for (const a of [-1, 1])
          f(
            -16 + j * 1.41,
            12 + k * 3.3,
            a * (6.55 - k * 0.5),
            1.04,
            1.26,
            0.13,
            dark,
          );
    }
    f(-7, 16, 0, 4, 11, 4, rust, cyl);
    f(-7, 21, 0, 4.2, 2, 4.2, dark, cyl);
    f(-16, 24, 0, 0.38, 10, 0.38, steel);
    f(-16, 26, 0, 7, 0.26, 0.32, steel);
    for (let j = 0; j < 3; j++) {
      f(4 + j * 8, 11, 0, 7.3, 1.7, 11, steel);
      f(4 + j * 8, 12, 0, 7.5, 0.24, 11.2, rust);
    }
  });
  const tunnel = kit((f) => {
    const skin = new T.CylinderGeometry(3.72, 3.72, 32, 40, 1, true);
    f(0, 1.68, 0, 1, 1, 1, ivory, skin, 0, 0, Math.PI / 2);
    f(0, 1.68, 0, -0.989, 1, 0.989, steel, skin, 0, 0, Math.PI / 2);
    f(0, -0.11, 0, 32, 0.22, 6, steel);
    for (let i = -15; i <= 15; i += 2) {
      f(
        i,
        1.68,
        0,
        7.48,
        0.14,
        7.48,
        rust,
        new T.CylinderGeometry(0.5, 0.5, 1, 32, 1, true),
        0,
        0,
        Math.PI / 2,
      );
    }
    for (const a of [-1, 1]) {
      for (let j = -14; j <= 14; j++)
        f(j, 2.64, a * 3.61, 0.53, 0.78, 0.16, dark);
      f(0, 0.08, a * 2.87, 32, 0.13, 0.16, 0xe5ad44);
      f(-1, 0.4, a * 9.55, 5, 0.35, 12, ivory, cube, 0, -a * 0.24);
      f(-13, 2, a * 6.8, 3, 0.24, 6.4, steel);
    }
    f(-13, 8.18, 0, 4, 6, 0.44, blue, cube, 0, 0, 0.36);
  });
  for (const { kind, x, z, w, d, height: H, style, ramp } of city.sites) {
    const color = paint[style],
      a = style % 2 ? 1 : -1;
    if (ramp) {
      place(tunnel, x, 2.74, z, 1, 1, 1, 0xffffff, 0.173);
      continue;
    }
    if (kind === "shop") {
      const y = 4 + style * 1.28;
      bar(x, y / 2, z, w, y, d, color);
      for (const side of [-1, 1]) {
        const Z = z + side * 4.08;
        place(ribs, x, y / 2, Z, w, y, 0.18, color);
        for (let k = 0; k < y - 2; k += 3.5) {
          bar(x, k + 2.15, Z + side * 0.18, 8.2, 1.4, 0.12, dark);
          for (let u = -3; u <= 3; u++)
            bar(
              x + u * 1.18,
              k + 2.15,
              Z + side * 0.27,
              0.11,
              1.42,
              0.16,
              steel,
            );
          bar(
            x,
            k + 3.17,
            Z + side * 0.85,
            9.3,
            0.16,
            1.88,
            pick(paint),
            0,
            0,
            0.25 * side,
          );
        }
        bar(x + side * 4.85, y * 0.5, z, 0.6, y + 0.3, 8.9, rust);
      }
      bar(x, y, z, 11, 0.34, 9.7, pick(paint), 0.04 * a);
      tube(x + 2.5, y + 2, z, 1, 5, 1, dark);
      if (style % 2) {
        place(
          distant[style],
          x - 1,
          y + 0.64,
          z,
          1,
          1,
          1,
          0xffffff,
          0.04,
          style,
        );
      }
      continue;
    }
    if (kind === "ship") {
      place(
        hull,
        x,
        -3,
        z,
        1,
        1,
        1,
        0xffffff,
        a * 0.064,
        0,
        (r() - 0.5) * 0.31,
      );
      for (let j = 0; j < 7; j++)
        place(
          orb,
          x + r() * 60 - 30,
          -0.8,
          z + (j % 2 ? 8 : -8),
          15,
          4 + r() * 4,
          6,
          sand,
        );
    } else if (kind === "air") {
      place(
        jet,
        x,
        1,
        z,
        1.55,
        1.55,
        2.44,
        0xe8d7ba,
        0.04,
        (a * Math.PI) / 2,
        0.03,
      );
      place(orb, x + 17 * a, 1, z, 8, 7.6, 7.6, ivory);
      bar(x + 19 * a, 2.7, z, 3, 1.14, 6, dark, -a * 0.34);
      for (let j = 0; j < 6; j++)
        place(
          orb,
          x + r() * 29 - 15,
          -0.49,
          z + (j % 2 ? 3 : -3),
          10,
          2 + r() * 3,
          5,
          sand,
        );
    } else if (kind === "heap") {
      place(gem, x, -1, z, w, 14, d, steel);
      for (let k = 0; k < 65; k++) {
        const u = r() - 0.5,
          v = r() - 0.5,
          h = 1 + 9 * (1 - Math.hypot(u, v) * 1.4);
        if (k % 12 === 0)
          place(
            distant[style],
            x + u * w,
            h,
            z + v * d,
            1,
            1,
            1,
            0xffffff,
            u,
            k,
            v,
          );
        else if (k % 4 === 0)
          place(tire, x + u * w, h, z + v * d, 2, 2, 2, dark, k, u, 1);
        else
          bar(
            x + u * w,
            h,
            z + v * d,
            2 + 6 * r(),
            0.22,
            1 + r(),
            pick(paint),
            u * 2,
            k,
            v * 2,
          );
      }
    } else {
      const open = kind === "arcade",
        y = open ? 5 : 0;
      if (open) {
        for (const sign of [-1, 1]) {
          for (const b of [-1, 1]) {
            bar(
              x + sign * (w / 2 - 0.35),
              2.6,
              z + b * d * 0.47,
              0.46,
              5.2,
              0.46,
              rust,
            );
            bar(
              x + sign * (w / 2 - 0.35),
              3.7,
              z + b * d * 0.47,
              0.21,
              4,
              0.22,
              steel,
              -sign * 0.75,
            );
          }
          place(
            ribs,
            x + sign * (w / 2 - 0.35),
            2.6,
            z,
            d,
            5.2,
            0.13,
            color,
            0,
            Math.PI / 2,
          );
          tube(x + sign * (w / 2 - 0.84), 2.5, z, 0.46, 5, 0.46, rust);
          bar(x, y - 0.15, z + sign * d * 0.45, w, 0.46, 0.45, dark);
        }
      }
      const floors = open ? 1 : 1 + Math.floor(H / 5);
      for (let k = 0; k < floors; k++) {
        const Y = y + 4 * k,
          X = x + (k ? r() * 2 - 1 : 0),
          W = w - k * 0.9;
        bar(X, Y + 2, z, W, 4, d, color);
        for (const sign of [-1, 1]) {
          const Z = z + sign * d * 0.51;
          place(ribs, X, Y + 2, Z, W, 3.86, 0.15, pick(paint));
          for (let j = -1; j <= 1; j++) {
            const U = X + j * W * 0.31;
            bar(U, Y + 2, Z + sign * 0.17, 2.64, 1.76, 0.15, dark);
            for (let b = -1; b <= 1; b++)
              bar(
                U + b * 0.8,
                Y + 2,
                Z + sign * 0.26,
                0.71,
                1.38,
                0.09,
                r() < 0.15 ? 0xd49450 : 0x354345,
              );
            bar(
              U,
              Y + 3,
              Z + sign * 0.74,
              3.4,
              0.14,
              1.63,
              pick(paint),
              0,
              0,
              sign * 0.22,
            );
          }
          if (!open && !k)
            bar(X + W * 0.15, 1.59, Z + sign * 0.3, 1.6, 3.2, 0.17, dark);
          tube(X + sign * W * 0.47, Y + 2, Z, 0.22, 4.3, 0.22, steel);
        }
        bar(X, Y + 4, z, W + 1.32, 0.26, d + 1.3, steel, (r() - 0.5) * 0.035);
      }
      const top = y + 4 * floors;
      tube(x + w * 0.25, top + 1.47, z, 2.5, 2.9, 2.5, color);
      for (const h of [0.2, 1.48, 2.86])
        tube(x + w * 0.25, top + h, z, 2.61, 0.11, 2.61, dark);
      tube(x - w * 0.35, top + 1.76, z, 0.3, 4, 0.3, rust);
      // Salvage shops spread into the alleys, leaving the central bay open.
      const front = z + d * 0.5;
      for (const sign of [-1, 1]) {
        const X = x + sign * (w * 0.5 - 0.79);
        tube(
          X,
          top * 0.5,
          front + 0.59,
          0.39,
          top,
          0.39,
          style % 2 ? blue : rust,
        );
        for (let k = 1; k < top; k += 2.65)
          tube(X, k, front + 0.59, 0.54, 0.16, 0.54, dark);
        for (let j = 0; j < 3; j++) {
          const U = X - sign * r() * 1.5,
            Z = front + 1 + r() * 1.7;
          if (j === 1) place(tire, U, 0.39, Z, 1.22, 1.22, 1.22, dark, 0.78);
          else {
            tube(U, 0.57, Z, 0.76, 1.14, 0.76, pick(paint));
            for (const y of [0.14, 0.83, 1.12])
              tube(U, y, Z, 0.81, 0.05, 0.81, steel);
          }
        }
        if (open) {
          for (let k = 0; k < 6; k++)
            bar(X, 4.51, front - (k * d) / 6, 0.16, 0.39, 0.19, steel);
          bar(
            X - sign * 1.28,
            4.32,
            front + 0.56,
            3.6,
            0.23,
            4.6,
            style % 2 ? blue : rust,
            sign * 0.17,
          );
          for (let k = 0; k < 9; k++)
            bar(
              X - sign * 1.28,
              4.44,
              front - 1.4 + k * 0.5,
              3.63,
              0.099,
              0.13,
              steel,
              sign * 0.17,
            );
          bar(X - sign * 1.2, 1, front - 1.15, 2, 0.11, 1.4, steel);
          for (const j of [-1, 1])
            bar(
              X - sign * 1.2 + j * 0.76,
              0.5,
              front - 1.15,
              0.09,
              1,
              0.11,
              dark,
            );
        }
      }
      if (style % 3 !== 1) {
        const X = x - w * 0.28;
        tube(X, top + 2.54, z, 0.12, 6, 0.12, dark);
        for (let j = 0; j < 5; j++)
          bar(X, top + 3.4 + j * 0.36, z, 1.3 + j * 0.32, 0.051, 0.058, steel);
        for (let j = 0; j <= 12; j++) {
          const t = j / 12;
          bar(
            x + w * (t - 0.5),
            top + 1.1 - 1.18 * Math.sin(Math.PI * t),
            front + 0.82,
            w / 12 + 0.08,
            0.055,
            0.055,
            dark,
            -0.26 * Math.cos(Math.PI * t),
          );
        }
      }
      if (open) {
        tube(x, top + 1, z + d * 0.5 + 1.1, 1, w + 3, 1, blue, Math.PI / 2);
        for (let j = -3; j <= 3; j++)
          tube(
            x + (w * j) / 6,
            top + 1,
            z + d * 0.5 + 1.1,
            1.22,
            0.2,
            1.22,
            steel,
            Math.PI / 2,
          );
      }
    }
  }
  for (const b of city.sites) {
    if (b.kind !== "hut" && b.kind !== "shop") continue;
    const next = city.sites.find(
      (c) =>
        c.x > b.x + 12 &&
        c.x < b.x + 46 &&
        Math.abs(c.z - b.z) < 4 &&
        c.kind === "hut",
    );
    if (!next) continue;
    const span = next.x - b.x;
    for (let j = 0; j < 3; j++) {
      const y = 6.35 + j * 0.61;
      tube(
        b.x + span * 0.5,
        y,
        b.z,
        0.48,
        span,
        0.48,
        j === 0 ? blue : rust,
        Math.PI / 2,
      );
      for (let k = 1; k < 7; k++)
        tube(
          b.x + (span * k) / 7,
          y,
          b.z,
          0.63,
          0.18,
          0.63,
          steel,
          Math.PI / 2,
        );
    }
  }
  for (let k = 0; k < 2900; k++) {
    const z = 40 - r() * 1030,
      x = city.route(z) + (r() - 0.5) * 530,
      scale = 0.14 + r() ** 3 * 0.78;
    place(
      gem,
      x,
      -0.05,
      z,
      scale * 1.9,
      scale * 0.42,
      scale,
      pick([sand, 0xaa865b, steel, 0xb99265]),
      0.11,
      r() * 6,
    );
  }
  for (let k = 0; k < 100; k++) {
    const x = (k % 2 ? 1 : -1) * (278 + r() * 45),
      z = 50 - r() * 1010,
      h = 16 + r() * 56;
    tube(x, h * 0.5, z, 8, h, 8, pick(paint));
    for (let j = 0; j < 6; j++) tube(x, (h * j) / 6, z, 8.8, 0.72, 8.8, dark);
    tube(x, h + 3, z, 2.7, 8, 2.7, steel);
    tube(x, h + 7, z, 3.2, 0.6, 3.2, rust);
  }
  for (let k = 0; k < 350; k++) {
    const x = (k % 2 ? 1 : -1) * (330 + r() * 220),
      z = 130 - r() * 1200;
    place(
      gem,
      x,
      -8,
      z,
      50 + 120 * r(),
      50 + 160 * r(),
      70 + r() * 100,
      0xa37b5b,
      r() * 0.3,
      k,
    );
  }
}
