import { shacks } from "./shacks.js";
import * as T from "three";
export function boneyard(
  city,
  {
    lot,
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
  const shack = shacks({ place, bar, tube, tire, distant });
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
  for (const {
    kind,
    x,
    z,
    w,
    d,
    height: H,
    style,
    ramp,
    yaw,
    floors,
    brick,
  } of city.sites) {
    const color = paint[style],
      a = style % 2 ? 1 : -1;
    if (ramp) {
      place(tunnel, x, 2.74, z, 1, 1, 1, 0xffffff, 0.173);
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
      lot(x, z, true, yaw);
      const tiers = shack({
        kind,
        x,
        z,
        w,
        d,
        height: H,
        style,
        floors,
        brick,
      });
      lot(x, z, false, yaw);
      for (const [X, Y, Z, W, h, D, c] of tiers) {
        bar(X, Y + h / 2, Z, W, h, D, c);
        bar(X, Y + h, Z, W + 1, 0.22, D + 1, steel);
        bar(X, Y + h * 0.5, Z + D / 2, W * 0.65, 0.94, 0.12, dark);
      }
      if (kind === "arcade")
        for (const sign of [-1, 1])
          bar(x + sign * (w / 2 - 0.35), 2.5, z, 0.7, 5, d, rust);
      lot();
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
