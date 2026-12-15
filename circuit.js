import * as T from "three";
import { createRng } from "./rock2/SpatialNoise3D.js";
const V = (x, z, y = 0) => new T.Vector3(x, y, z);
export function route(seed) {
  const r = createRng(seed).float,
    pts = [];
  // Keep both hairpins and both pit exits clear; distribute extra width into alternating bends.
  const nose = 126 + r() * 8,
    tail = 126 + r() * 12;
  pts.push(V(-13, -nose));
  for (let i = 0; i < 8; i++) {
    const z = -101 + i * 29 + r() * 8;
    pts.push(V(-(i % 2 ? 12 + r() * 3 : 17 + r() * (i === 0 ? 1 : 8)), z));
  }
  pts.push(
    V(-14, tail),
    V(-10, tail + 10),
    V(0, tail + 14),
    V(10, tail + 10),
    V(13, tail),
  );
  for (let i = 0; i < 8; i++) {
    const z = 104 - i * 29 - r() * 6;
    pts.push(
      V(z > -4 && z < 55 ? 10 + r() * 1.2 : 12 + r() * (i % 2 ? 6 : 2), z),
    );
  }
  pts.push(V(13, -nose), V(9, -nose - 10), V(0, -nose - 14), V(-9, -nose - 10));
  const path = new T.CatmullRomCurve3(pts, true);
  path.arcLengthDivisions = 1500;
  return path;
}
export function circuit(scene, seed) {
  const path = route(seed),
    L = path.getLength(),
    r = createRng(seed + 9).float,
    groups = new Map(),
    walls = [],
    cones = [];
  const color = (c) =>
      new T.MeshStandardMaterial({ color: c, roughness: 0.76 }),
    red = color(0xca3929),
    white = color(0xeae5d8),
    ink = color(0x202529),
    orange = color(0xff6314),
    metal = color(0x717d86),
    rubber = color(0x121619);
  const cube = new T.BoxGeometry(),
    tire = new T.LatheGeometry(
      [
        [0.24, -0.13],
        [0.42, -0.13],
        [0.45, -0.09],
        [0.45, 0.09],
        [0.42, 0.13],
        [0.24, 0.13],
        [0.24, -0.13],
      ].map((v) => new T.Vector2(...v)),
      24,
    ),
    cone = new T.CylinderGeometry(0.04, 0.185, 0.65, 16),
    band = new T.CylinderGeometry(0.083, 0.114, 0.126, 16);
  function add(g, m, p, yaw = 0, scale = [1, 1, 1]) {
    const key = g.uuid + m.uuid;
    if (!groups.has(key)) groups.set(key, { g, m, items: [] });
    const o = new T.Object3D();
    o.position.copy(p);
    o.rotation.y = yaw;
    o.scale.set(...scale);
    o.updateMatrix();
    groups.get(key).items.push(o);
    return o;
  }
  const box = (m, p, w, h, d, a = 0) => add(cube, m, p, a, [w, h, d]);
  const N = Math.ceil(L / 1.9),
    nodes = [];
  for (let i = 0; i < N; i++) {
    const t = i / N,
      p = path.getPointAt(t),
      f = path.getTangentAt(t),
      side = V(f.z, -f.x),
      yaw = Math.atan2(f.x, f.z);
    nodes.push(p);
    const curve = f.distanceTo(path.getTangentAt((t + 0.012) % 1));
    for (const s of [-1, 1]) {
      const at = (d, y) =>
        p
          .clone()
          .addScaledVector(side, s * d)
          .setY(y);
      const pit =
        s === 1 &&
        Math.abs(p.z) > 113 &&
        Math.abs(p.x) > 6 &&
        Math.abs(p.x) < 16;
      if (pit) continue;
      const q = at(4.3, 0.028);
      box(i % 2 ? red : white, q, 0.52, 0.055, 1.93, yaw);
      box(white, at(3.91, 0.01), 0.099, 0.018, 1.94, yaw);
      if (curve > 0.24 && i % 2 === 0) {
        for (let j = -1; j <= 1; j++) {
          const a = at(5.05, 0).addScaledVector(f, j * 0.91);
          walls.push(a);
          for (let k = 0; k < 3; k++)
            add(
              tire,
              k === 2 && i % 4 ? white : rubber,
              a.clone().setY(0.14 + 0.27 * k),
            );
        }
      } else if (i % 3 === 0) {
        const a = at(4.55, 0);
        cones.push({
          p: a,
          parts: [
            box(ink, a.clone().setY(0.04), 0.48, 0.08, 0.48, yaw),
            add(cone, orange, a.clone().setY(0.4)),
            add(band, white, a.clone().setY(0.47)),
          ],
        });
      } else if (i % 10 === 1 && curve < 0.14 && r() < 0.7) {
        box(metal, at(4.85, 1.38), 0.055, 2.76, 0.055);
        box(i % 2 ? red : orange, at(4.85, 2.18), 0.06, 1.35, 0.62, yaw);
      }
    }
  }
  const start = nodes.findIndex((p) => p.x < 0 && p.z >= -54),
    origin = nodes[start],
    a = path.getTangentAt(start / N),
    angle = Math.atan2(a.x, a.z),
    local = (x, z, y) =>
      V(x, z, y)
        .applyAxisAngle(V(0, 0, 1), angle)
        .add(origin);
  for (let i = 0; i < 16; i++)
    for (let j = 0; j < 3; j++)
      box(
        (i + j) % 2 ? ink : white,
        local((i - 7.5) * 0.48, j * 0.48, 0.012),
        0.48,
        0.022,
        0.48,
        angle,
      );
  for (const s of [-1, 1])
    box(ink, local(s * 4.9, 0, 2.7), 0.32, 5.4, 0.42, angle);
  box(ink, local(0, 0, 5), 10.2, 1.12, 0.49, angle);
  const bulbs = [];
  for (let i = 0; i < 5; i++) {
    const bulb = new T.Mesh(
      new T.SphereGeometry(0.31, 20, 14),
      new T.MeshStandardMaterial({ color: 0x121616 }),
    );
    bulb.position.copy(local(i - 2, -0.24, 5));
    scene.add(bulb);
    bulbs.push(bulb);
  }
  for (const { g, m, items } of groups.values()) {
    const inst = new T.InstancedMesh(g, m, items.length);
    items.forEach((o, i) => {
      inst.setMatrixAt(i, o.matrix);
      o.userData = { inst, i };
    });
    inst.castShadow = inst.receiveShadow = true;
    scene.add(inst);
  }
  let timer = 0,
    elapsed = 0,
    lap = 1,
    next = 1,
    best = Infinity;
  const gate = (i) => nodes[(start + Math.round((i * N) / 16)) % N];
  return {
    path,
    blocked: (p) => walls.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 1.55),
    start(car) {
      timer = 4;
      elapsed = 0;
      lap = next = 1;
      car.position.copy(local(0, -6, 0));
      return angle + Math.PI;
    },
    get waiting() {
      return timer > 0;
    },
    update(dt, p, active) {
      timer = Math.max(0, timer - dt);
      bulbs.forEach((o, i) =>
        o.material.emissive.setHex(
          !timer
            ? 0x15fd65
            : i < Math.ceil(5 - timer * 1.25)
              ? 0xff1304
              : 0x220000,
        ),
      );
      if (!active) return "";
      if (timer) return `START ${Math.ceil(timer)}`;
      for (const c of cones)
        if (!c.down && p.distanceTo(c.p) < 1.32) {
          c.down = true;
          for (const o of c.parts) {
            o.position.sub(c.p).applyAxisAngle(V(1, 0), 1.43).add(c.p);
            o.position.y += 0.19;
            o.rotation.x = 1.43;
            o.updateMatrix();
            const { inst, i } = o.userData;
            inst.setMatrixAt(i, o.matrix);
            inst.instanceMatrix.needsUpdate = true;
          }
        }
      elapsed += dt;
      if (p.distanceTo(gate(next)) < 6.5 && ++next > 16) {
        best = Math.min(best, elapsed);
        elapsed = 0;
        lap++;
        next = 1;
      }
      return (
        `LAP ${lap} · ${next - 1}/16 · ${elapsed.toFixed(1)}s ` +
        (isFinite(best) ? `BEST ${best.toFixed(1)}s` : "")
      );
    },
  };
}
