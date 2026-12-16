export const railEnd = 43;
export const grade = 0.205;
export function turnout(u) {
  const t = Math.max(0, Math.min(1, u / 21, (53 - u) / 21));
  return [
    5 * t * t * (3 - 2 * t),
    ((30 * t * (1 - t)) / 21) * (u > 26 ? -1 : 1),
  ];
}
// One closed haulage road: alternating crosscuts, horseshoe bends and a west return drift.
export function railway(bays, branch) {
  const points = [];
  for (const b of bays) {
    for (let u = -railEnd; u < railEnd; u++)
      points.push({
        x: b.dir * u,
        z: b.railZ + branch * turnout(u + b.split)[0],
        bay: b,
      });
    const last = b === bays.at(-1);
    if (!last) {
      for (let k = 0; k < 73; k++) {
        const a = (k * Math.PI) / 73;
        points.push({
          x: b.dir * (railEnd + 23 * Math.sin(a)),
          z: b.railZ - 23 * (1 - Math.cos(a)),
        });
      }
    } else {
      const top = bays[0].railZ;
      for (let k = 0; k < 19; k++) points.push({ x: -railEnd - k, z: b.railZ });
      for (let k = 0; k < 30; k++) {
        const a = (k * Math.PI) / 60;
        points.push({
          x: -railEnd - 19 - 19 * Math.sin(a),
          z: b.railZ + 19 * (1 - Math.cos(a)),
        });
      }
      for (let z = b.railZ + 19; z < top - 19; z++)
        points.push({ x: -railEnd - 38, z });
      for (let k = 0; k < 30; k++) {
        const a = (k * Math.PI) / 60;
        points.push({
          x: -railEnd - 19 - 19 * Math.cos(a),
          z: top - 19 + 19 * Math.sin(a),
        });
      }
      for (let k = 19; k > 0; k--) points.push({ x: -railEnd - k, z: top });
    }
  }
  return points;
}
export function workings({
  r,
  V,
  world,
  obstacle,
  wall,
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
    for (const a of [-1, 1]) obstacle(a * 40, 8, z - 8, 6, 16, 36, "pier");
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
    const dir = i % 2 ? -1 : 1,
      origin = -dir * 41,
      railZ = z + 15;
    for (let j = 0; j < 3; j++) {
      const c = lock(
        dynamic(origin + dir * j * 4.2, 1.14, railZ, 3, 2, 1.9, 820, "cart"),
      );
      if (dir < 0) c.B.setRotation({ x: 0, y: 1, z: 0, w: 0 }, true);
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
      split: Math.round(21 + r() * 3),
    });
  }
  const paths = [-1, 0, 1].map((a) => railway(bays, a));
  paths[1].forEach((p, i, path) => {
    if (p.bay || i % 3) return;
    const q = path[(i + 1) % path.length],
      angle = -Math.atan2(q.z - p.z, q.x - p.x);
    for (const a of [-4, 4])
      wall(p.x + a * Math.sin(angle), p.z + a * Math.cos(angle), angle);
  });
  for (const bay of bays)
    bay.train.forEach(
      (o, j) =>
        (o.cursor = paths[j].findIndex(
          (p) => p.bay === bay && Math.abs(p.x - o.base.x) < 0.55,
        )),
    );
  // Two parallel roads connected by return curves beyond the last crosscuts.
  const main = [],
    haul = [];
  for (const side of [1, -1]) {
    for (let k = 0; k < 918; k++)
      main.push({ x: 25 * side, z: side > 0 ? 10 - k : -908 + k });
    for (let k = 0; k < 79; k++) {
      const a = (k * Math.PI) / 79;
      main.push({
        x: side * 25 * Math.cos(a),
        z: (side > 0 ? -908 : 10) - side * 25 * Math.sin(a),
      });
    }
  }
  for (const side of [1, -1])
    for (let k = 0; k < 9; k++) {
      const cursor =
        (side > 0 ? 0 : 997) + (side > 0 ? 1 : 846) + k * 100 * side;
      const p = main[cursor],
        o = dynamic(p.x, 1.14, p.z, 3, 2, 1.9, 820, "cart");
      o.mainline = true;
      o.cursor = cursor;
      o.B.enableCcd(true);
      o.B.setRotation(
        { x: 0, y: side * Math.SQRT1_2, z: 0, w: Math.SQRT1_2 },
        true,
      );
      haul.push(o);
    }
  function guide(o, path, bay, time) {
    if (o.derailed) return;
    const p = o.B.translation(),
      v = o.B.linvel(),
      n = path.length;
    let best = Infinity,
      next = o.cursor;
    for (let d = -2; d <= 3; d++) {
      const i = (o.cursor + d + n) % n,
        q = path[i],
        dist = Math.hypot(q.x - p.x, q.z - p.z);
      if (dist < best) {
        best = dist;
        next = i;
      }
    }
    if (best > 1.7 || p.y > 1.7) {
      o.derailed = true;
      return;
    }
    o.cursor = next;
    const q = path[next],
      a = path[(next + n - 1) % n],
      b = path[(next + 1) % n],
      theta = Math.atan2(b.z - a.z, b.x - a.x),
      tx = Math.cos(theta),
      tz = Math.sin(theta),
      err = (p.x - q.x) * tz - (p.z - q.z) * tx;
    if (q.bay && q.x * q.bay.dir >= -q.bay.split && !bay.splitAt)
      bay.splitAt = time;
    if (q.bay && q.bay !== bay) o.crossed = true;
    const rot = o.B.rotation(),
      yaw = Math.atan2(
        2 * (rot.w * rot.y + rot.x * rot.z),
        1 - 2 * (rot.y * rot.y + rot.z * rot.z),
      ),
      angle = -theta - yaw;
    o.B.applyTorqueImpulse(
      V(
        0,
        Math.max(
          -85,
          Math.min(85, 320 * Math.sin(angle) - 38 * o.B.angvel().y),
        ),
        0,
      ),
      true,
    );
    const speed = q.bay
      ? 14
      : o.mainline && Math.abs(tz) > 0.999
        ? tz < 0
          ? 18
          : 12
        : 10;
    o.B.applyImpulse(
      V(
        tx * speed - tz * err * 8 - v.x,
        0,
        tz * speed + tx * err * 8 - v.z,
      ).multiplyScalar(180),
      true,
    );
  }
  function tick(time) {
    for (const o of haul) guide(o, main, null, time);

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
      train.forEach((o, j) => guide(o, paths[j], bay, time));
      if (!pieces.length || time - bay.start < bay.delay) continue;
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
  return { bays, tick, paths, main, haul };
}
