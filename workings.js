// Local Z runs uphill. Keep Rapier in track coordinates and project gravity onto the grade.
export const grade = 0.205;
export function workings({
  r,
  V,
  world,
  obstacle,
  dynamic,
  lock,
  release,
  cars,
  metal,
}) {
  world.gravity = V(0, -9.81 * Math.cos(grade), -9.81 * Math.sin(grade));
  const bays = [];
  for (let i = 0; i < 20; i++) {
    const z = -19 - 46 * i,
      side = r() < 0.5 ? -1 : 1,
      x = side * (6 + Math.floor(r() * 3) * 8),
      pieces = [],
      train = [];
    for (const a of [-1, 1]) obstacle(a * 39, 8, z, 10, 16, 46, "seam");
    // Offset rock islands divide successive chambers. Crosscuts between them remain open.
    if (i < 19) {
      const offset = (r() - 0.5) * 12;
      for (const a of [-1, 1])
        obstacle(
          offset + a * 11,
          7,
          z - 11,
          6 + r() * 3,
          14,
          15 + r() * 5,
          "seam",
        );
    }
    const hot = i % 2 === 0 || r() < 0.34;
    obstacle(0, 16, z, 78, 4, 46, "cap");
    const pin = (X, Y, Z, w, h, d, m, k) =>
      pieces.push(lock(dynamic(X, Y, Z, w, h, d, m, k)));
    if (hot) {
      for (let k = -2; k <= 2; k++)
        pin(x + k * 2.56, 11, z, 2.55, 1.7, 7.6, 2100, "slab");
      for (const a of [-1, 1]) {
        pin(x, 9.7, z + a * 3, 13, 0.8, 0.7, 750, "lintel");
        for (const b of [-1, 1])
          pin(x + b * 6, 4.65, z + a * 3, 0.56, 9.3, 0.56, 380, "pitprop");
      }
    }
    const dir = side,
      origin = -dir * 29;
    for (let j = 0; j < 3; j++) {
      const c = lock(
        dynamic(origin + dir * j * 3.4, 1.14, z + 5, 3, 2, 1.9, 820, "cart"),
      );
      train.push(c);
    }
    bays.push({
      z,
      x,
      dir,
      train,
      pieces,
      delay: 0.3 + r() * 1.45,
      range: 42 + r() * 21,
      split: 8 + r() * 9,
    });
  }
  function tick(time) {
    for (const bay of bays) {
      const { z, x, dir, train, pieces } = bay;
      if (!bay.start) {
        if (!cars.some((c) => !c.out && c.B.translation().z - z < bay.range))
          continue;
        bay.start = time;
        for (const o of train) {
          release(o);
          o.B.enableCcd(true);
        }
      }
      const elapsed = time - bay.start;
      if (!bay.splitAt && Math.abs(train[2].B.translation().x) < bay.split) {
        bay.splitAt = time;
        train.forEach((o, j) =>
          o.B.setLinvel(V(dir * 12, 0, (j - 1) * 11), true),
        );
      }
      if (!bay.splitAt && elapsed < 3)
        for (const o of train) o.B.setLinvel(V(dir * 15, 0, 0), true);
      if (!pieces.length || bay.blast || elapsed < bay.delay) continue;
      bay.blast = time;
      for (const o of pieces) {
        release(o);
        o.B.setLinvel(V((r() - 0.5) * 6, -2 - r() * 4, (r() - 0.5) * 6), true);
        o.B.setAngvel(V(r(), r(), r()), true);
      }
      for (const o of metal) {
        if (!o.B.isDynamic() || pieces.includes(o)) continue;
        const p = o.B.translation(),
          dx = p.x - x,
          dz = p.z - z,
          d = Math.hypot(dx, dz);
        if (d < 15)
          o.B.applyImpulse(
            V(dx, 4, dz).multiplyScalar(o.mass * (1 - d / 15)),
            true,
          );
      }
    }
  }
  return { bays, tick };
}
