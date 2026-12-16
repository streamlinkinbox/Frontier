import { Vector3 } from "three";
// External galleries, utility risers and bridge undersides. All parts share the pad's instancing batches.
export function services({ box, beam, pipe, fence, drum, put, round }) {
  const iron = 0x45494a,
    zinc = 0x9d9b90,
    shadow = 0x282929,
    silver = 0xc2bfb4,
    enamel = 0xdedbd1,
    rust = 0x854935,
    cable = 0x272624,
    yellow = 0xd29944;
  function run(points, d, c) {
    for (let i = 1; i < points.length; i++)
      beam(...points[i - 1], ...points[i], d, c, pipe);
  }
  function loom(x, y, z, X, Y, Z, drop, count) {
    for (let j = 0; j < count; j++) {
      const path = [];
      for (let i = 0; i <= 10; i++) {
        const t = i / 10;
        path.push([
          x + (X - x) * t,
          y + (Y - y) * t - 4 * t * (1 - t) * (drop + j * 1.45),
          z + (Z - z) * t + j * 0.78,
        ]);
      }
      run(path, 0.7, j === 1 ? iron : cable);
    }
  }
  function cabinet(x, y, z, w, h) {
    box(x, y + h / 2, z, w, h, 12, zinc);
    box(x, y + h, z, w + 2, 1, 14, silver);
    box(x, y + h * 0.5, z + 6.1, w - 2, h - 2, 0.5, iron);
    for (const a of [-1, 1]) {
      box(x + a * w * 0.23, y + h * 0.5, z + 6.5, w * 0.44, h - 3, 0.6, silver);
      box(x + a * 1.5, y + h * 0.46, z + 7, 0.5, 2, 0.5, shadow);
    }
    for (let j = 0; j < 5; j++)
      box(x, y + h - 3 - j * 0.88, z + 7, w * 0.67, 0.42, 0.6, iron);
  }
  function deck(x, y, z, w, d) {
    box(x, y, z, w, 2, d, iron);
    box(x, y - 10, z - d / 2, w, 18, 1.5, iron);
    for (let k = 0; k < w; k += 6)
      box(x - w / 2 + k, y - 11, z - d / 2 + 1, 2, 15, 2, zinc);
    fence(x - w / 2, z + d / 2, x + w / 2, z + d / 2, y + 1);
    for (const s of [-1, 1])
      fence(x + (s * w) / 2, z - d / 2, x + (s * w) / 2, z + d / 2, y + 1);
    for (let i = 0; i <= w; i += 12) {
      const X = x - w / 2 + i;
      box(X, y - 2, z, 1, 3, d, zinc);
      beam(X, y - 17, z - d / 2, X, y - 3, z + d / 2, 1.4, iron);
    }
    box(x, y - 2, z + d / 2, w, 3, 1.5, zinc);
    for (let j = 0; j < 3; j++)
      beam(
        x - w / 2,
        y - 5 - j * 1.65,
        z + d * 0.4,
        x + w / 2,
        y - 5 - j * 1.65,
        z + d * 0.4,
        1.25,
        j === 1 ? shadow : silver,
        pipe,
      );
    for (let j = 0; j < w - 21; j += 26)
      box(x - w / 2 + 11 + j, y - 3, z, 9, 1, 2, 0xffe4a2);
  }
  function ladder(x, y, z, H) {
    for (const a of [-4, 4]) box(x + a, y + H / 2, z, 0.84, H, 1, zinc);
    for (let h = 0; h < H; h += 3) box(x, y + h, z, 8, 0.69, 0.7, silver);
    for (let h = 14; h < H; h += 11) {
      const points = [];
      for (let j = 0; j <= 8; j++)
        points.push([
          x + 6 * Math.cos((j * Math.PI) / 8),
          y + h,
          z + 7 * Math.sin((j * Math.PI) / 8),
        ]);
      run(points, 0.55, yellow);
    }
    for (const a of [-4, 0, 4])
      box(x + a, y + (H + 14) / 2, z + (a ? 5 : 7), 0.46, H - 14, 0.46, zinc);
  }
  // The changeout room has an enclosed face, deep offsets and suspended work platforms.
  box(-486, -17, 9, 87, 361, 25, enamel);
  for (let j = 0; j < 22; j++)
    box(-527 + j * 4, -17, 22, 0.96, 360, 1.5, 0xb7b6af);
  for (const X of [-532, -440]) {
    box(X, -20, 24, 6, 365, 7, silver);
    box(X, -20, 28, 9, 365, 1, iron);
  }
  for (const [i, [y, w, d]] of [
    [-268, 204, 46],
    [-217, 220, 59],
    [-179, 162, 38],
    [-117, 121, 48],
    [-63, 172, 34],
    [-27, 88, 41],
    [35, 142, 44],
    [92, 196, 32],
    [148, 135, 56],
    [182, 102, 27],
  ].entries()) {
    const x = -474 + ((i % 3) - 1) * 19;
    deck(x, y, 22 + d / 2, w, d);
    cabinet(x - w * 0.29, y + 1, 34, 26, 23);
    loom(
      x - w * 0.45,
      y - 3,
      25 + d,
      x + w * 0.28,
      y - 3,
      25 + d,
      9 + (i % 4) * 4,
      4,
    );
    if (i % 2 === 0) ladder(x + w / 2 - 8, y, 24 + d, 42);
  }
  for (const X of [-560, -377]) {
    box(X, -348, -15, 40, 18, 65, iron);
    for (let j = 0; j < 4; j++)
      put(
        pipe,
        X - 15 + j * 10,
        -365,
        -15,
        17,
        52,
        17,
        shadow,
        new Vector3(0, 0, 1),
      );
  }
  // Conduits rise in separate racks and peel away at the receiving platform.
  for (const [x, z, base, levels] of [
    [-320, 109, -377, [-242, -122, -2, 58, 118, 178, 238, 298]],
    [-426, 49, -341, [-217, -179, -117, -63, 35, 92, 148, 182]],
    [-225, 106, -363, [-182, -62, -2, 58, 178]],
  ]) {
    levels.forEach((top, j) => {
      const X = x + j * 4.7,
        r = j % 3 === 0 ? 3.6 : 2.3,
        c = [silver, zinc, iron, 0xa99a82][j % 4];
      run(
        [
          [X, base, z],
          [X, top + 13, z],
          [X, top + 16, z - 1],
          [X, top + 18, z - 4],
          [X, top + 18, z - 30],
        ],
        r,
        c,
      );
      for (let h = base + 22; h < top + 12; h += 36) {
        drum(X, h, z, r * 0.76, 1.25, iron);
        drum(X, h + 1.3, z, r * 0.71, 0.83, silver);
      }
    });
    for (let y = base + 10; y < levels.at(-1); y += 29) {
      box(x + 15, y, z - 3, 41, 2, 3, iron);
      for (const a of [-2, 31]) box(x + a, y, z - 11, 2, 2, 22, zinc);
    }
  }
  for (const [i, y] of [
    -302, -242, -182, -122, -62, -2, 58, 118, 178, 238, 298,
  ].entries()) {
    const X = i % 2 ? -278 : -245;
    cabinet(X, y + 2, 81, 25, 25);
    cabinet(-301, y + 2, 62, 16, 17);
    if ([1, 3, 5, 6, 8, 10].includes(i)) {
      deck(-226, y, 116, i === 6 ? 94 : 66, 34);
      loom(-253, y - 4, 133, -196, y - 4, 133, 6 + i * 0.67, 4);
    }
    if (i % 3 === 0) {
      deck(-289, y + 29, 111, 63, 32);
      ladder(-272, y + 1, 131, 32);
    }
    for (const a of [-318, -198]) {
      box(a, y, 99, 12, 11, 1.6, iron);
      for (const j of [-4, 4])
        for (const k of [-3, 3])
          box(a + j, y + k, 100, 1.25, 1.25, 1.1, silver);
    }
  }
  // Pinned bridge roots, cable troughs, cross ties and suspended service loops.
  for (const [y, z, end, w] of [
    [58, 78, -48, 23],
    [-2, 44, -101, 57],
    [-122, 15, -115, 32],
    [178, 0, -52, 20],
  ]) {
    const q = z + w / 2;
    drum(-189, y - 9, z, 9, 56, iron);
    for (const h of [-32, -19, 3, 12]) drum(-189, y + h, z, 11, 2.6, zinc);
    for (let j = 0; j < 5; j++) {
      const h = y - 19 - j * 2.2;
      run(
        [
          [-202, h, q + 4 + j * 2],
          [end - 15, h, q + 4 + j * 2],
          [end - 10, h + 3, q + 4 + j * 2],
          [end - 10, y - 5, q + 4 + j * 2],
          [end - 10, y - 2, q],
        ],
        j === 0 ? 2.4 : 1.42,
        [silver, iron, zinc, rust, shadow][j],
      );
    }
    for (let x = -186; x < end - 12; x += 13) {
      box(x, y - 29, q + 6, 1.4, 1.6, 19, iron);
      box(x, y - 15, q + 14, 1, 29, 1, zinc);
      box(x, y - 16, z, 1.7, 2, w, iron);
    }
    loom(-206, y + 9, q + 2, -158, y - 3, q + 2, 17, 5);
    loom(-177, y - 28, q, end - 11, y - 26, q, 10, 4);
    for (let j = 0; j < 3; j++)
      beam(-195, y + 28 + j * 2, q, -120, y + 1, q, 0.83, iron, pipe);
  }
  // Hinged inspection platforms and tiered equipment below the crew bridge.
  deck(-156, 16, 89, 94, 42);
  deck(-145, -43, 83, 93, 44);
  cabinet(-172, 17, 82, 32, 20);
  ladder(-182, -42, 111, 57);
  for (let x = -192; x < -116; x += 18) {
    box(x, 34, 98, 2, 36, 2, zinc);
    beam(x, 16, 98, x + 18, 42, 98, 1.45, iron);
  }
  for (let j = 0; j < 3; j++) box(-53 + j * 8, 69, 91.3, 5, 6, 1, 0x273940);
  for (let j = 0; j < 7; j++) box(-58 + j * 4.6, 68, 92, 0.56, 20, 1, silver);
  // Deck edge utilities, valves and service pedestals.
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const X = s * (143 + i * 9);
      run(
        [
          [X, -369, -71],
          [X, -266, -71],
          [X, -260, -65],
          [X, -260, 95],
          [X, -266, 101],
          [X, -347, 101],
        ],
        5.4,
        i === 1 ? rust : silver,
      );
      for (let z = -55; z < 90; z += 18)
        beam(X, -260, z, X, -260, z + 2, 8, iron, pipe);
    }
    for (let j = 0; j < 4; j++)
      cabinet(s * (111 + j * 19), -281, 158, 17, 17 + (j % 2) * 6);
    loom(s * 109, -266, 165, s * 171, -266, 165, 6, 3);
    for (const X of [82, 124]) {
      box(s * X, -234, 34, 11, 96, 16, iron);
      box(s * X, -186, 34, 14, 3, 18, silver);
    }
    deck(s * 102, -226, 52, 57, 22);
    ladder(s * 124, -280, 66, 55);
  }

  // Reservoir maintenance ring, downcomer, and inspection cage.
  function ring(x, y, z, r, n) {
    for (let j = 0; j < n; j++) {
      const a = (j * 2 * Math.PI) / n,
        b = ((j + 1) * 2 * Math.PI) / n,
        X = x + r * Math.cos(a),
        Z = z + r * Math.sin(a);
      box(X, y + 5, Z, 0.75, 10, 0.75, zinc);
      for (const h of [0, 5, 10])
        beam(
          X,
          y + h,
          Z,
          x + r * Math.cos(b),
          y + h,
          z + r * Math.sin(b),
          h ? 0.65 : 2,
          h ? zinc : iron,
          pipe,
        );
    }
  }
  ring(461, 18, -313, 84, 36);
  ring(461, 91, -313, 16, 12);
  ladder(461, -378, -227, 397);
  for (let i = 0; i < 11; i++) {
    const y = -367 + 36 * i;
    beam(461, y, -260, 461, y, -225, 2, iron);
    drum(448, y, -244, 3.4, 1.5, iron);
  }
  drum(448, -180, -244, 2.6, 396, silver);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const X = s * (780 + i * 166);
      ring(X, -245, -330, 26, 14);
      drum(X, -245, -330, 27, 2, iron);
      run(
        [
          [X, -240, -330],
          [X, -230, -330],
          [X, -230, -253],
          [X, -235, -248],
          [X, -382, -248],
          [X, -385, -241],
          [s * 650, -385, -241],
        ],
        4,
        zinc,
      );
      ladder(X + 16, -392, -258, 148);
      box(X + 16, -246, -281, 12, 2, 54, iron);
    }
    for (let i = 0; i < 4; i++) {
      const X = s * (360 + 74 * i);
      cabinet(X + 27, -377, 387, 11, 15);
      box(X, -342, 391, 51, 2, 11, zinc);
      for (let j = 0; j < 5; j++)
        box(X - 23 + j * 11, -335, 389, 9, 6, 1, 0x36434c);
      for (let j = 0; j < 8; j++)
        box(X - 10 + j * 3, -317, 343, 1.3, 8, 2, shadow);
      for (let j = -3; j <= 3; j++)
        box(X + 10 * j, -323, 332, 0.9, 2, 110, zinc);
    }
  }
  // Catenaries from the top mast to the pad perimeter.
  for (const s of [-1, 1])
    loom(-258, 626, 35, -258 + s * 1660, -400, 35 + s * 1030, 100, 1);
  return { ladder, ring, cabinet, run };
}
