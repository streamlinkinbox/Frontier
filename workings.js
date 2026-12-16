// Local Z runs uphill. Keep Rapier in track coordinates and project gravity onto the grade.
export const railEnd = 29;
export const grade = 0.205;
// Lateral displacement and tangent of the two diverging switch roads.
export function turnout(u) {
  const t = Math.max(0, Math.min(1, u / 21));
  return [8 * t * t * (3 - 2 * t), (48 * t * (1 - t)) / 21];
}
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
    for (const a of [-1, 1]) obstacle(a * 42, 8, z, 10, 16, 46, "seam");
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
          11 + r() * 2,
          "seam",
        );
    }
    const hot = i % 2 === 0 || r() < 0.34;
    obstacle(0, 16, z, 78, 4, 46, "cap");
    const pin = (X, Y, Z, w, h, d, m, k) =>
      pieces.push(lock(dynamic(X, Y, Z, w, h, d, m, k)));
    if (hot) {
      for (let k = -2; k <= 2; k++) {
        pin(x + k * 2.56, 10.24, z, 0.38, 0.27, 7.6, 155, "lagging");
        for (let j = -1; j <= 1; j++)
          pin(x + k * 2.56, 11.23, z + j * 2.5, 2.53, 1.68, 2.48, 760, "slab");
      }
      for (const a of [-1, 1]) {
        pin(x, 9.7, z + a * 3, 13, 0.8, 0.7, 750, "lintel");
        for (const b of [-1, 1])
          pin(x + b * 6, 4.65, z + a * 3, 0.56, 9.3, 0.56, 380, "pitprop");
      }
    }
    const dir = side,
      origin = -dir * 26,
      railZ = z + 15;
    for (const branch of [-1, 0, 1])
      obstacle(
        dir * railEnd,
        0.63,
        railZ + branch * 8,
        0.6,
        1.26,
        2.55,
        "buffer",
      );
    obstacle(-dir * railEnd, 0.63, railZ, 0.6, 1.26, 2.55, "buffer");
    for (let j = 0; j < 3; j++) {
      const c = lock(
        dynamic(origin + dir * j * 3.4, 1.14, railZ, 3, 2, 1.9, 820, "cart"),
      );
      train.push(c);
    }
    bays.push({
      z,
      x,
      dir,
      train,
      railZ,
      pieces,
      delay: 0.3 + r() * 1.45,
      range: 42 + r() * 21,
      split: Math.round(8 + r() * 9),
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
          o.B.setLinvel(V(dir * 14, 0, 0), true);
        }
      }
      const elapsed = time - bay.start;
      train.forEach((o, j) => {
        if (o.derailed) return;
        const p = o.B.translation(),
          u = dir * p.x + bay.split,
          [offset, slope] = turnout(u),
          branch = j - 1;
        if (u >= 0 && !bay.splitAt) bay.splitAt = time;
        const err = bay.railZ + branch * offset - p.z,
          v = o.B.linvel();
        if (
          Math.abs(err) > 1.45 ||
          p.y > 1.7 ||
          elapsed > 5 ||
          dir * p.x > railEnd - 2.2
        ) {
          o.derailed = true;
          return;
        }
        const angle = -Math.atan(branch * slope * dir),
          q = o.B.rotation(),
          yaw = Math.atan2(
            2 * (q.w * q.y + q.x * q.z),
            1 - 2 * (q.y * q.y + q.z * q.z),
          );
        o.B.applyTorqueImpulse(
          V(
            0,
            Math.max(
              -85,
              Math.min(85, 220 * (angle - yaw) - 38 * o.B.angvel().y),
            ),
            0,
          ),
          true,
        );
        const speed = 14 / Math.hypot(1, slope * branch);
        o.B.applyImpulse(
          V(
            dir * speed - v.x,
            0,
            speed * slope * branch + err * 8 - v.z,
          ).multiplyScalar(180),
          true,
        );
      });
      if (!pieces.length || elapsed < bay.delay) continue;
      if (bay.blast) {
        for (const o of pieces) {
          if (o.B.isFixed() && time - bay.blast >= o.wait) {
            release(o);
            if (o.kind === "pitprop")
              o.B.applyImpulseAtPoint(
                V((o.base.x - x) * 135, 0, (o.base.z - z) * 190),
                V(o.base.x, 8, o.base.z),
                true,
              );
            else if (o.kind === "slab")
              o.B.setAngvel(V(r() - 0.5, 0, r() - 0.5), true);
          }
          if (!o.impact && o.kind === "slab" && o.B.translation().y < 1.55) {
            o.impact = time;
            o.contact = o.B.translation();
            bay.impact = time;
          }
        }
        continue;
      }
      bay.blast = time;
      for (const o of pieces) {
        const d = Math.hypot(o.base.x - x + dir * 6, o.base.z - z - 3);
        o.wait =
          0.047 * d +
          { pitprop: 0, lintel: 0.1, lagging: 0.22, slab: 0.34 }[o.kind] +
          r() * 0.13;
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
