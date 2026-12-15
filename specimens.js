import { filaments } from "./filaments.js";
import * as T from "three";
import { createRng } from "./rock2/SpatialNoise3D.js";
export function specimens(scene, seed) {
  const V = (...a) => new T.Vector3(...a),
    r = createRng(seed).float,
    tau = 2 * Math.PI;
  const wood = new T.MeshStandardMaterial({ color: 0x664936 }),
    stone = new T.MeshStandardMaterial({ color: 0x525661, flatShading: true }),
    cord = new T.MeshStandardMaterial({ color: 0xc4d5db });
  function add(g, m, p) {
    const o = new T.Mesh(g, m);
    o.position.copy(p);
    scene.add(o);
    o.castShadow = true;
    return o;
  }
  function rock(p, size) {
    const g = new T.IcosahedronGeometry(1, 4),
      a = g.attributes.position;
    for (let i = 0; i < a.count; i++) {
      const v = V().fromBufferAttribute(a, i);
      v.multiplyScalar(
        1 +
          0.09 * Math.sin(6 * v.x + 3 * v.y) * Math.cos(5 * v.z) +
          0.04 * Math.sin(16 * v.y + 7 * v.z),
      );
      a.setXYZ(i, ...v.toArray());
    }
    add(g, stone, p).scale.copy(size);
  }
  function stick(p) {
    const base = V(p.x + 0.5, 0, p.z + 0.3);
    rock(base, V(1, 0.64, 0.8));
    const path = new T.CatmullRomCurve3([
      base,
      base
        .clone()
        .lerp(p, 0.55)
        .add(V(-0.38, 0, 0.19)),
      p,
    ]);
    add(new T.TubeGeometry(path, 18, 0.113, 10), wood, V());
    add(
      new T.TubeGeometry(
        new T.LineCurve3(path.getPoint(0.71), p.clone().add(V(-1, -0.5, 0.35))),
        6,
        0.06,
        8,
      ),
      wood,
      V(),
    );
  }
  const { lay, finish } = filaments(scene);
  function thread(a, b, sag, thick = false) {
    const mid = a.clone().lerp(b, 0.5);
    mid.y -= sag;
    const path = new T.QuadraticBezierCurve3(a, mid, b);
    lay(path.getPoints(14), thick ? 0.019 : 0.006 + r() * 0.005);
    return path;
  }
  // Three-dimensional cobweb: junctions on suspended runners and tensioned gumfoot drops.
  const posts = [V(-25, 7, -4), V(-15, 6, -4), V(-17, 4, 1), V(-24, 4, 2)];
  posts.forEach(stick);
  // Each generation subdivides the space between existing lines, never free endpoints.
  const spans = [];
  for (let i = 0; i < 4; i++)
    for (let j = i + 1; j < 4; j++)
      spans.push(thread(posts[i], posts[j], 0.8 + r() * 2, true));
  for (let i = 0; i < 18; i++) {
    const a = spans[i % 6].getPoint(r());
    spans.push(thread(a, V(a.x + 0.4 * r(), 0, a.z), 0));
  }
  for (let i = 0; i < 2900; i++) {
    const pick = () =>
      spans[Math.floor(r() * (r() < 0.55 ? 24 : spans.length))].getPoint(
        0.05 + 0.9 * r(),
      );
    const a = pick(),
      b = pick(),
      d = a.distanceTo(b);
    if (d > 0.14 && d < 1.8 + 3 * Math.exp(-i / 350))
      spans.push(thread(a, b, d * 0.055 * r()));
  }
  // Fine secondary curtains suspended between neighboring support runs.
  for (let i = 0; i < 8; i++) {
    const a = spans[i % 6],
      b = spans[6 + Math.floor(r() * 18)],
      start = r() * 0.72;
    for (let j = 0; j < 38; j++) {
      const f = j / 38;
      thread(
        a.getPoint(start + 0.23 * f),
        b.getPoint(0.05 + 0.44 * f),
        0.22 + 0.3 * f + 0.06 * r(),
      );
    }
  }
  // Flared silk collar narrowing into a rock opening.
  for (let i = 0; i < 18; i++) {
    const a = (tau * i) / 18;
    rock(
      V(20 + 4.3 * Math.cos(a), 2 + 3.4 * Math.sin(a), -4),
      V(1.65, 1.43, 2.4),
    );
  }
  // Fan bundles off the stone lip, twist down the throat and double back.
  function throat(a, u) {
    const k = 0.22 + 0.78 * (1 - u) ** 2.3,
      ruffle = 0.13 * Math.sin(5 * a + u * 3) + 0.06 * Math.cos(9 * a - u * 2);
    return V(
      20 + (4.2 + ruffle) * k * Math.cos(a),
      Math.max(0.03, 2.15 + (2.88 + ruffle) * k * Math.sin(a)),
      -2.55 - 6 * u + Math.sin(3 * a) * 0.33,
    );
  }
  function sweep(count, sample) {
    for (let i = 0; i < count; i++) {
      const path = [];
      const f = sample();
      for (let j = 0; j <= 32; j++) path.push(f(j / 32));
      lay(path, 0.002 + r() ** 3 * 0.007, 0.48 + 0.5 * r());
    }
  }
  const twist = r() * tau;
  for (let layer = 1; layer <= 3; layer++)
    sweep(360, () => {
      const a = twist + layer * 2 + r() * 1.6,
        b = (r() - 0.5) * 2.1,
        depth = layer * 0.31 + r() * 0.13;
      return (t) => {
        const p = throat(a + b * t, t * 0.73);
        p.z += depth * Math.sin(Math.PI * t);
        p.y -= depth * 0.46 * Math.sin(Math.PI * t);
        return p;
      };
    });
  sweep(2900, () => {
    const a = (Math.floor(r() * 46) * tau) / 46,
      b = (r() - 0.5) * 2.2,
      w = r() * 6;
    return (t) =>
      throat(
        a + b * t + 0.052 * Math.sin(7 * t + w) * Math.sin(Math.PI * t),
        t,
      );
  });
  sweep(1250, () => {
    const a = r() * tau,
      b = 0.3 + r() * 2,
      u = r() * 0.66;
    return (t) => throat(a + b * t, u + 0.18 * t + 0.023 * Math.sin(5 * t + a));
  });
  // Hammock with doubled selvage, longitudinal bundles and fine cross threads.
  for (const x of [35, 45])
    for (const z of [-5, 1]) stick(V(x, z < 0 ? 6 : 3, z));
  function hammock(u, v) {
    return V(
      35 + 10 * u,
      6 - 3 * v - 2.4 * Math.sin(Math.PI * u) - 0.75 * Math.sin(Math.PI * v),
      -5 + 6 * v + 0.45 * Math.sin(Math.PI * u),
    );
  }
  // Multiple passes from corner anchors to bowed edge cables. Leave two eyelets.
  for (let i = 0; i < 4; i++) {
    const edge = (t) =>
      [hammock(t, 0), hammock(t, 1), hammock(0, t), hammock(1, t)][i];
    lay(
      Array.from({ length: 49 }, (_, j) => edge(j / 48)),
      0.03,
    );
  }
  const holes = [
    [0.24 + r() * 0.14, 0.35 + r() * 0.24, 0.085 + r() * 0.05],
    [0.63 + r() * 0.14, 0.51 + r() * 0.22, 0.055 + r() * 0.04],
  ];
  const folds = [-0.8 - r() * 0.45, -0.35, 0, 0.38 + r() * 0.4];
  sweep(3300, () => {
    const a = r() < 0.52 ? Math.round(r()) : r(),
      b = r(),
      cross = r() < 0.34,
      phase = r() * tau,
      loft = folds[r() < 0.52 ? 2 : Math.floor(r() * 4)] + r() ** 3 * 0.13;
    return (t) => {
      let u = t,
        v = a + (b - a) * t;
      if (cross) [u, v] = [v, u];
      for (const [x, y, size] of holes) {
        const dx = u - x,
          dy = v - y,
          d = Math.hypot(dx, dy);
        if (d < size * 2) {
          const offset =
            (size * (1 - d / (size * 2)) ** 2) / Math.max(0.0001, d);
          u += dx * offset;
          v += dy * offset;
        }
      }
      const p = hammock(u, v);
      p.y +=
        Math.sin(Math.PI * u) *
        Math.sin(Math.PI * v) *
        (loft + 0.032 * Math.sin(8 * t + phase));
      return p;
    };
  });
  finish();
}
