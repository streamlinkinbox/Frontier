import * as T from "three";
// Nearest-neighbour feeders, separately on either side of the crane course.
export function feeders(masts, route) {
  const edges = [],
    seen = new Set();
  for (const [i, a] of masts.entries()) {
    const options = [];
    for (const [j, b] of masts.entries()) {
      if (
        j === i ||
        Math.sign(a.x - route(a.z)) !== Math.sign(b.x - route(b.z))
      )
        continue;
      const span = Math.hypot(a.x - b.x, a.z - b.z);
      if (span < 3 || span > 75) continue;
      options.push({ j, span, cost: span + 0.48 * Math.abs(a.y - b.y) });
    }
    options.sort((a, b) => a.cost - b.cost);
    for (const { j, span } of options.slice(0, 2)) {
      const id = Math.min(i, j) + ":" + Math.max(i, j);
      if (seen.has(id)) continue;
      seen.add(id);
      edges.push({ a, b: masts[j], span });
    }
  }
  return edges;
}
export function powerLines(masts, route, place, kit) {
  const wire = kit((f) =>
    f(
      0,
      0,
      0,
      1,
      1,
      1,
      0x191817,
      new T.CylinderGeometry(0.5, 0.5, 1, 4, 1, true),
    ),
  );
  const axis = new T.Vector3(0, 1, 0),
    q = new T.Quaternion(),
    e = new T.Euler();
  for (const { a, b, span } of feeders(masts, route)) {
    const steps = Math.ceil(span / 4) + 3;
    const reverse = Math.cos(a.yaw - b.yaw) < 0 ? -1 : 1;
    for (const k of [-1, 0, 1]) {
      const sag = Math.min(
        span * (0.077 + k * 0.012),
        Math.min(a.y, b.y) - 4.9,
      );
      const attach = (p, side) =>
        new T.Vector3(
          p.x + side * 0.68 * Math.cos(p.yaw),
          p.y + 0.09,
          p.z - side * 0.68 * Math.sin(p.yaw),
        );
      const A = attach(a, k),
        B = attach(b, k * reverse);
      let from = A;
      for (let i = 1; i <= steps; i++) {
        const t = i / steps,
          to = A.clone().lerp(B, t);
        to.y -= 4 * t * (1 - t) * sag;
        const delta = to.clone().sub(from),
          len = delta.length(),
          mid = from.clone().lerp(to, 0.5);
        q.setFromUnitVectors(axis, delta.normalize());
        e.setFromQuaternion(q);
        place(
          wire,
          mid.x,
          mid.y,
          mid.z,
          0.057,
          len + 0.014,
          0.057,
          0xffffff,
          e.z,
          e.y,
          e.x,
        );
        from = to;
      }
    }
  }
}
