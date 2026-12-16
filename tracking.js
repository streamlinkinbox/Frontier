import * as T from "three";
// Western telemetry annex. Local Y on each reflector is the boresight.
export function tracking({
  pad,
  box,
  beam,
  put,
  pipe,
  drum,
  round,
  fence,
  cabinet,
  ladder,
  batches,
}) {
  const steel = 0x56616a,
    white = 0xf2f1ec,
    silver = 0xb5bfc1,
    dark = 0x303940;
  const concrete = new T.CylinderGeometry(0.5, 0.5, 1, 64);
  batches.set(concrete, []);
  const disc = (x, y, z, r, h, c) => put(concrete, x, y, z, r * 2, h, r * 2, c);
  const profile = Array.from(
    { length: 33 },
    (_, i) => new T.Vector2(i / 32, 0.29 * (i / 32) ** 2),
  );
  const bowl = new T.LatheGeometry(profile, 96),
    face = new T.MeshStandardMaterial({
      color: white,
      side: T.DoubleSide,
      roughness: 0.66,
    });
  function antenna(x, z, r, az, el) {
    const y = -396 + 1.14 * r;
    disc(x, -400, z, r * 1.12, 4, 0x8d908e);
    disc(x, -393, z, 0.62 * r, 11, steel);
    for (const [h, w, c] of [
      [0.26, 0.34, white],
      [0.49, 0.37, steel],
      [0.54, 0.38, silver],
      [0.58, 0.36, dark],
    ])
      disc(x, -391 + h * r, z, w * r, (h === 0.26 ? 0.49 : 0.05) * r, c);
    const yaw = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), az);
    const q = yaw
      .clone()
      .multiply(
        new T.Quaternion().setFromAxisAngle(
          new T.Vector3(1, 0, 0),
          Math.PI / 2 - el,
        ),
      );
    const center = new T.Vector3(x, y, z);
    // A continuous slew rail with bogies and a pair of triangulated elevation cheeks.
    const local = (u, h, v) =>
      new T.Vector3(u, h, v).multiplyScalar(r).applyQuaternion(yaw).add(center);
    const strut = (a, b, w, c) =>
      beam(...a.toArray(), ...b.toArray(), w * r, c);
    disc(x, -391 + 0.54 * r, z, 0.49 * r, 0.044 * r, dark);
    disc(x, -391 + 0.59 * r, z, 0.51 * r, 0.045 * r, steel);
    for (let i = 0; i < 32; i++) {
      const a = (i * Math.PI) / 16,
        b = a + Math.PI / 16;
      const circum = (t, d, h) =>
        new T.Vector3(
          x + r * d * Math.cos(t),
          -391 + h * r,
          z + r * d * Math.sin(t),
        );
      for (const h of [0.44, 0.47, 0.5])
        strut(circum(a, 0.48, h), circum(b, 0.48, h), 0.006, silver);
      strut(circum(a, 0.48, 0.43), circum(a, 0.48, 0.5), 0.006, steel);
      if (i % 2 === 0) {
        strut(circum(a, 0.34, 0.29), circum(a, 0.47, 0.44), 0.024, steel);
        strut(circum(a, 0.49, 0.02), circum(a, 0.34, 0.32), 0.037, white);
      }
    }
    disc(x, -391 + r * 0.43, z, r * 0.49, 3, silver);
    ladder(x, -388, z + r * 0.49, 0.43 * r);
    cabinet(x, -398, z + r * 0.38, 24, 24);
    const axis = new T.Vector3(1, 0, 0).applyQuaternion(yaw);
    rod(local(-0.45, 0, 0), local(0.45, 0, 0), 0.096, dark);
    for (const s of [-1, 1]) {
      const mount = local(0.335 * s, 0, 0);
      for (const a of [-1, 1]) {
        const base = local(0.335 * s, -0.51, 0.29 * a);
        strut(base, mount, 0.073, white);
        strut(base, local(0.335 * s, -0.24, 0), 0.033, silver);
        strut(base, local(-0.335 * s, -0.51, 0.29 * a), 0.046, steel);
      }
      strut(local(0.335 * s, -0.51, 0), mount, 0.052, steel);
      for (const [d, radius, c] of [
        [0.335, 0.235, steel],
        [0.39, 0.19, white],
        [0.425, 0.128, dark],
        [0.46, 0.08, silver],
      ])
        put(
          pipe,
          ...local(s * d, 0, 0).toArray(),
          r * radius,
          r * 0.056,
          r * radius,
          c,
          axis,
        );
      // Load path from the axle into the dish backing ring.
      for (const a of [-1, 1])
        rod(
          local(0.19 * s, 0, 0),
          point((s === 1 ? 0 : Math.PI) + (a * Math.PI) / 3, 0.32, -0.246),
          0.038,
          white,
        );
    }
    for (let i = 0; i < 24; i++) {
      const a = (i * Math.PI) / 12;
      rod(
        point(a, 0.32, -0.246),
        point(a + Math.PI / 12, 0.32, -0.246),
        0.032,
        steel,
      );
      rod(point(a, 0.32, -0.246), point(a, 0.32), 0.018, silver);
    }
    const mesh = new T.Mesh(bowl, face);
    mesh.scale.setScalar(r);
    mesh.quaternion.copy(q);
    mesh.position
      .copy(center)
      .addScaledVector(new T.Vector3(0, 1, 0).applyQuaternion(q), r * 0.22);
    pad.add(mesh);
    function point(a, d, h = 0) {
      return new T.Vector3(
        Math.cos(a) * d,
        0.22 + 0.29 * d * d + h,
        Math.sin(a) * d,
      )
        .multiplyScalar(r)
        .applyQuaternion(q)
        .add(center);
    }
    function rod(A, B, w, c) {
      beam(...A.toArray(), ...B.toArray(), w * r, c, pipe);
    }
    for (let i = 0; i < 48; i++) {
      const a = (i * Math.PI) / 24,
        b = a + Math.PI / 24;
      for (const d of [0.25, 0.5, 0.75, 1]) {
        rod(point(a, d), point(b, d), d === 1 ? 0.013 : 0.0035, silver);
        rod(point(a, d - 0.25), point(a, d), 0.003, silver);
      }
      if (i % 2 === 0) {
        const p = point(a, 0.32, -0.246),
          mid = point(a, 0.66, -0.145);
        rod(p, mid, 0.027, steel);
        rod(mid, point(a, 1), 0.021, steel);
        rod(mid, point(a, 0.66), 0.019, steel);
        rod(mid, point(a + Math.PI / 12, 0.66, -0.145), 0.017, silver);
        rod(p, point(a, 0.5), 0.018, silver);
      }
      if (i % 12 === 0) rod(point(a, 0.9), point(0, 0, 0.84), 0.016, steel);
    }
    const feed = point(0, 0, 0.84);
    put(
      pipe,
      ...feed.toArray(),
      r * 0.14,
      r * 0.14,
      r * 0.14,
      dark,
      new T.Vector3(0, 1, 0).applyQuaternion(q),
    );
    put(
      round,
      ...point(0, 0, 0.765).toArray(),
      r * 0.17,
      r * 0.06,
      r * 0.17,
      silver,
    );
  }
  antenna(-1980, 1230, 224, 0.47, 0.55);
  antenna(-1580, 756, 152, -0.24, 0.88);
  antenna(-2400, 735, 169, 0.84, 0.71);
  // Branch road, galleries, dark ribbon windows, rooftop plant and radomes.
  box(-1730, -400, 547, 2060, 5, 54, 0x464b50);
  box(-1420, -400, 967, 49, 5, 843, 0x464b50);
  box(-1595, -398, 1230, 372, 7, 345, 0x939594);
  for (const [x, z, w, h] of [
    [-1590, 1190, 269, 84],
    [-1667, 1300, 125, 52],
  ]) {
    box(x, -395 + h / 2, z, w, h, 108, 0xcccac0);
    box(x, -394 + h, z, w + 9, 4, 117, steel);
    for (let i = 0; i < w - 10; i += 12) {
      for (const level of h > 60 ? [22, 56] : [25])
        box(x - w / 2 + 8 + i, -395 + level, z + 55, 11, 15, 3, 0x243848);
    }
    fence(x - w / 2, z + 54, x + w / 2, z + 54, h - 392);
    ladder(x + w / 2 - 4, -395, z + 58, h);
    cabinet(x - w * 0.21, h - 392, z + 20, 37, 15);
    disc(x + 25, h - 390, z, 26, 6, steel);
    put(round, x + 25, h - 387, z, 51, 51, 51, white);
  }
  for (let i = 0; i < 5; i++) cabinet(-1530 + i * 20, -394, 1323, 17, 22);
  for (const X of [-1750, -1450]) {
    box(X, -352, 1390, 2, 86, 2, steel);
    box(X, -308, 1390, 12, 4, 6, white);
  }
}
