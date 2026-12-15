import * as T from "three";
import { createRng } from "./rock2/SpatialNoise3D.js";
export function specimens(scene) {
  const V = (...a) => new T.Vector3(...a),
    r = createRng(109).float,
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
  const fibers = [];
  function thread(a, b, sag, thick = false) {
    const mid = a.clone().lerp(b, 0.5);
    mid.y -= sag;
    const path = new T.QuadraticBezierCurve3(a, mid, b);
    if (thick) add(new T.TubeGeometry(path, 20, 0.023, 6), cord, V());
    let prev = a;
    for (let i = 1; i <= 10; i++) {
      const q = path.getPoint(i / 10);
      fibers.push(...prev.toArray(), ...q.toArray());
      prev = q;
    }
  }
  // Three-dimensional cobweb: junctions on suspended runners and tensioned gumfoot drops.
  const posts = [V(-25, 7, -4), V(-15, 6, -4), V(-17, 4, 1), V(-24, 4, 2)];
  posts.forEach(stick);
  const nodes = [];
  for (let i = 0; i < 12; i++) {
    const a = posts[i % 4],
      b = posts[(i + 1 + (i % 3)) % 4];
    const mid = a.clone().lerp(b, 0.5);
    mid.y -= 0.6 + i * 0.35;
    const path = new T.QuadraticBezierCurve3(a, mid, b);
    thread(a, b, 0.6 + i * 0.35, true);
    for (let j = 1; j < 12; j++) nodes.push(path.getPoint(j / 12));
  }
  for (let i = 0; i < nodes.length; i++) {
    const a = nodes[i];
    for (let k = 0; k < 3; k++) {
      const b = nodes[Math.floor(r() * nodes.length)];
      if (a.distanceTo(b) < 5) thread(a, b, 0.14 * r());
    }
    if (i % 5 === 0) thread(a, V(a.x + 0.3 * r(), 0, a.z), 0);
  }
  // Flared silk collar narrowing into a rock opening.
  for (let i = 0; i < 18; i++) {
    const a = (tau * i) / 18;
    rock(
      V(20 + 4.3 * Math.cos(a), 2 + 3.4 * Math.sin(a), -4),
      V(1.65, 1.43, 2.4),
    );
  }
  function throat(i, j) {
    const a = (tau * i) / 240,
      u = j / 46,
      k = 0.24 + 0.76 * (1 - u) ** 3;
    return V(
      20 + 4.7 * k * Math.cos(a),
      2.1 + 3.1 * k * Math.sin(a),
      -0.55 - 8 * u + 0.45 * Math.sin(3 * a) * (1 - u),
    );
  }
  for (let i = 0; i < 240; i++)
    for (let j = 0; j < 46; j++) {
      const a = throat(i, j);
      thread(a, throat(i, j + 1), 0.003);
      thread(a, throat(i + 1, j), 0.004);
      if ((i + j) % 3 === 0) thread(a, throat(i + 1, j + 1), 0);
    }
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
  for (let i = 0; i <= 400; i++)
    for (let j = 0; j < 32; j++) {
      const a = hammock(j / 32, i / 400);
      thread(a, hammock((j + 1) / 32, i / 400), 0.003);
      if (i % 4 === 0 && i < 400)
        thread(a, hammock(j / 32, (i + 4) / 400), 0.002);
    }
  for (let i = 0; i <= 12; i++)
    add(
      new T.TubeGeometry(
        new T.CatmullRomCurve3(
          Array.from({ length: 33 }, (_, j) => hammock(j / 32, i / 12)),
        ),
        64,
        0.032,
        6,
      ),
      cord,
      V(),
    );
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(fibers, 3));
  scene.add(
    new T.LineSegments(
      geo,
      new T.LineBasicMaterial({
        color: 0xe1f3ff,
        transparent: true,
        opacity: 0.36,
        depthWrite: false,
      }),
    ),
  );
}
