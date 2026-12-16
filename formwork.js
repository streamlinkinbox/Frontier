// A cast frame grows from enclosed floors to open pours. Leave the central race bays open.
export function frame({
  x,
  y,
  z,
  width,
  levels,
  side,
  index,
  seed,
  box,
  draw,
}) {
  const count = Math.round(width / 7.8),
    pitch = (width - 2) / count,
    top = y + levels * 6;
  const hash = (a, b) =>
    Math.abs(Math.sin(seed + index * 97 + a * 147 + b * 303));
  const concrete = (X, Y, Z, W, H, D, c = 0xb5ada1, solid = false) => {
    draw("cast", X, Y, Z, W, H, D, c);
    if (solid) box(X, Y, Z, W, H, D);
  };
  if ((index + side) % 3 !== 0) draw("placing", x, top, z, side);
  const core = x + side * width * 0.23;
  // Stiffening core and returns behind the facade, with actual openings onto the landings.
  for (const a of [-1, 1]) {
    concrete(
      core + a * 6,
      top - levels * 3,
      z,
      0.6,
      levels * 6,
      19,
      0x928b81,
      true,
    );
    concrete(
      core,
      top - levels * 3,
      z + a * 9,
      12,
      levels * 6,
      0.46,
      0x999083,
      true,
    );
  }
  for (const face of [-1, 1]) {
    const Z = z + face * 19.8;
    for (let u = 0; u <= count; u++) {
      const X = x - width / 2 + 1 + pitch * u;
      concrete(X, y + 3 * levels, Z, 1.03, levels * 6, 1.06, 0xc5beb2, true);
      if (hash(u, face) > 0.38) draw("starter", X, top, Z, hash(u, 0));
    }
    for (let k = 0; k < levels; k++) {
      const Y = y + 6 * k;
      concrete(x, Y + 5.14, Z, width, 1.02, 0.88, 0xb1a99c);
      concrete(x, Y + 5.58, z + face * 21.44, width, 0.8, 0.24, 0xd0c7b9);
      for (let u = 0; u < count; u++) {
        const X = x - width / 2 + 1 + pitch * (u + 0.5),
          stage = k / levels + hash(u, face) * 0.39;
        concrete(X, Y + 5.25, z + face * 10.4, 0.36, 0.57, 20, 0x8e8679);
        if (stage < 0.78) {
          const inset = Z - face * (1.4 + hash(u, 3) * 2.5);
          concrete(X, Y + 0.66, inset, pitch, 1.32, 0.39, 0x978d7d, true);
          concrete(X, Y + 4.43, inset, pitch, 1.08, 0.42, 0x9f988b);
          concrete(
            X - pitch * 0.39,
            Y + 2.6,
            inset,
            pitch * 0.23,
            5,
            0.42,
            0xb1a08d,
            true,
          );
          if (stage < 0.56)
            concrete(
              X,
              Y + 2.55,
              Z - face * 6,
              pitch,
              5.1,
              0.32,
              0x756e65,
              true,
            );
        } else if (stage < 1.02) {
          concrete(X, Y + 0.4, Z, pitch, 0.8, 0.38, 0xb8aea0, true);
          draw("guard", X, Y, Z, pitch);
        } else if (k >= levels - 2)
          draw("shores", X, Y, Z - face * 0.88, pitch);
        if (hash(u, k + face) > 0.75)
          concrete(
            X - pitch * 0.5,
            Y + 2.46,
            Z - face * 6,
            0.46,
            4.92,
            11,
            0x827b70,
            true,
          );
      }
    }
  }
  // Return walls are especially visible looking up between two buildings.
  for (const a of [-1, 1])
    for (let k = 0; k < levels; k++) {
      const X = x + a * (width / 2 - 0.65),
        Y = y + 6 * k;
      concrete(X, Y + 5.23, z, 1, 0.84, 42, 0xafa797);
      for (const b of [-1, 1]) {
        concrete(X, Y + 2.45, z + b * 10, 1.18, 5.1, 1.36, 0xbfb8af, true);
        if (k < levels - 2)
          concrete(
            X - a * 0.5,
            Y + 1.04,
            z + b * 10,
            0.44,
            2.08,
            18,
            0xa49786,
            true,
          );
      }
    }
}
