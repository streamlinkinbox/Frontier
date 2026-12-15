import * as T from "three";
const V = (...a) => new T.Vector3(...a),
  { sin, cos, PI } = Math;
// Raycast real surfaces, including transformed and instanced triangle meshes.
export function anchors(objects, origin, directions, limit = 50) {
  const ray = new T.Raycaster();
  ray.far = limit;
  for (const obj of objects) obj.updateWorldMatrix(true, true);
  const points = [];
  for (const d of directions) {
    ray.set(origin, d.clone().normalize());
    const hit = ray.intersectObjects(objects, true)[0];
    if (hit) points.push(hit.point);
  }
  return points;
}
export function spunSilk(scene, random) {
  const r = random,
    webs = [],
    time = { value: 0 };
  // A silk network is an indexed graph, not a sheet of polygons. Long warp
  // strands, oblique return runs and cross ties share physical junctions.
  function weave(point, closed, opacity, filaments, trigger) {
    const group = new T.Group(),
      g = new T.BufferGeometry(),
      positions = [],
      colors = [],
      edges = [];
    const columns = closed ? 224 : trigger ? 112 : 47,
      rows = closed ? 68 : trigger ? 38 : 22;
    const id = (i, j) => j * columns + ((i + columns) % columns);
    const us = Array.from({ length: columns }, (_, i) =>
      i === 0
        ? 0
        : i === columns - 1 && !closed
          ? 1
          : (i + 0.41 * (r() - 0.5)) / (columns - (closed ? 0 : 1)),
    );
    const nodes = [];
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i < columns; i++) {
        const v = j / rows,
          u = us[i],
          t = j === 0 || j === rows ? v : v + ((r() - 0.5) * 0.73) / rows;
        const warp =
          sin(PI * t) *
          (0.024 * sin(9 * u + 5 * t) + 0.013 * sin(16 * t + 9 * u));
        const a = point(
          closed ? (u + warp + 1) % 1 : u + warp * sin(PI * u),
          t,
        );
        a.y +=
          sin(PI * t) * (0.061 * sin(18 * u + t * 7) + 0.047 * (r() - 0.5));
        nodes.push(a);
        positions.push(...a.toArray());
        const brightness =
          (0.58 + r() * 0.39) * (closed ? 0.12 + 0.88 * t : 0.86);
        colors.push(0.78 * brightness, 0.89 * brightness, brightness);
      }
    // Lay continuous runs first, then bridge between neighbouring runs.
    for (let i = 0; i < columns; i++)
      for (let j = 0; j < rows; j++) edges.push(id(i, j), id(i, j + 1));
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i < columns - (closed ? 0 : 1); i++) {
        if (j === 0 || j === rows || r() < 0.58)
          edges.push(id(i, j), id(i + 1, j));
        if (j < rows && r() < 0.63) edges.push(id(i, j), id(i + 1, j + 1));
      }
    // Loose bridging filaments follow the spun frame and attach at both ends.
    for (let k = 0; k < filaments; k++) {
      let i = Math.floor(r() * columns),
        j = Math.floor(r() * rows),
        last = id(i, j);
      const count = Math.min(rows - j, 4 + Math.floor(r() * 18)),
        dir = r() < 0.5 ? 1 : -1;
      for (let s = 1; s <= count; s++) {
        const x = i + dir * Math.floor(s * 0.69);
        if (!closed && (x < 0 || x >= columns)) break;
        const next = id(x, j + s);
        edges.push(last, next);
        last = next;
      }
    }
    g.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    g.setIndex(edges);
    const lines = new T.LineSegments(
      g,
      new T.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: closed ? 0.21 : trigger ? 0.29 : 0.196,
        depthWrite: false,
      }),
    );
    group.add(lines);
    // Load-bearing bundles have real circular cross sections and receive light.
    const ribs = [],
      tri = [];
    for (let i = 0; i < columns; i += closed ? 14 : 12) {
      const curve = new T.CatmullRomCurve3(
        Array.from({ length: rows + 1 }, (_, j) => nodes[id(i, j)]),
      );
      const tube = new T.TubeGeometry(curve, rows, closed ? 0.016 : 0.008, 5);
      const start = ribs.length / 3;
      ribs.push(...tube.attributes.position.array);
      for (const q of tube.index.array) tri.push(q + start);
      tube.dispose();
    }
    const supports = new T.BufferGeometry();
    supports.setAttribute("position", new T.Float32BufferAttribute(ribs, 3));
    supports.setIndex(tri);
    supports.computeVertexNormals();
    group.add(
      new T.Mesh(
        supports,
        new T.MeshStandardMaterial({
          color: 0xaebccc,
          roughness: 0.42,
          transparent: true,
          opacity: 0.58,
        }),
      ),
    );
    scene.add(group);
    webs.push({ group, trigger });
    return group;
  }
  // The throat continues backwards into the dark recess; radial threads widen into a sheet.
  function funnel(center, radius, edge, depth) {
    if (edge.length < 4) return;
    const path = new T.CatmullRomCurve3(edge, true);
    return weave(
      (u, t) => {
        const a = u * PI * 2,
          f = radius * (0.64 + 0.36 * t + 0.038 * sin(5 * a + t * 3)),
          lip = center
            .clone()
            .add(
              V(
                f * cos(a),
                f * sin(a) * 0.89,
                depth * (t - 1) + 0.27 * sin(3 * a + t * 4),
              ),
            );
        const k = t ** 3;
        lip.lerp(path.getPoint(u), k);
        lip.y -= 1.16 * sin(k * PI);
        lip.z += 0.28 * sin(PI * t) * sin(a * 6 + 0.7);
        return lip;
      },
      true,
      0.78,
      1350,
    );
  }
  function sheet(a, b, c, d, sag = 1, trigger = null) {
    return weave(
      (u, t) => {
        const p = a.clone().lerp(b, u).lerp(c.clone().lerp(d, u), t);
        p.y -= sag * (sin(u * PI) + 0.61 * sin(PI * t));
        p.z += 0.13 * sin(u * PI * 5) * sin(PI * t);
        return p;
      },
      false,
      0.375,
      179,
      trigger,
    );
  }
  function cable(a, b, sag = 0.4) {
    const vertices = [];
    for (let j = 0; j < 16; j++) {
      const offset = r() * 0.095;
      for (let i = 0; i < 20; i++)
        for (let k = 0; k < 2; k++) {
          const t = (i + k) / 20,
            p = a.clone().lerp(b, t);
          p.y -= (sag + offset) * sin(t * PI);
          p.z += offset * sin(PI * t);
          vertices.push(...p.toArray());
        }
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
    const line = new T.LineSegments(
      g,
      new T.LineBasicMaterial({
        color: 0xdbe4ec,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
      }),
    );
    scene.add(line);
    return line;
  }
  return { funnel, sheet, cable, webs, update: (t) => (time.value = t) };
}
// Dragline between a fixed anchor and the moving spinnerets. Pinned Verlet
// particles retain slack as the spider changes direction; wind bends loose silk.
export function dragline(scene, start, ground) {
  const count = 42,
    nodes = Array.from({ length: count }, () => start.clone()),
    old = nodes.map((a) => a.clone());
  const geometry = new T.BufferGeometry(),
    attr = new T.BufferAttribute(new Float32Array(count * 3), 3);
  geometry.setAttribute("position", attr);
  const thread = new T.Line(
    geometry,
    new T.LineBasicMaterial({
      color: 0xf6f5ed,
      transparent: true,
      opacity: 0.78,
    }),
  );
  thread.frustumCulled = false;
  scene.add(thread);
  let length = 0;
  // Keep paid-out segments after the animal fastens a new dragline to the floor.
  const origin = start.clone(),
    trail = new T.BufferGeometry(),
    history = new T.BufferAttribute(new Float32Array(12000 * 3), 3);
  trail.setAttribute("position", history);
  trail.setDrawRange(0, 0);
  const tracks = new T.LineSegments(trail, thread.material);
  tracks.frustumCulled = false;
  scene.add(tracks);
  let cursor = 0;
  function tie(point) {
    for (let i = 0; i < 18; i++)
      for (let k = 0; k < 2; k++) {
        const f = (i + k) / 18,
          a = start.clone().lerp(point, f);
        a.y = Math.max(
          ground(a.x, a.z) + 0.018,
          a.y - 0.44 * Math.sin(f * Math.PI),
        );
        history.setXYZ(cursor++ % 12000, ...a.toArray());
      }
    trail.setDrawRange(0, Math.min(cursor, 12000));
    history.needsUpdate = true;
    start.copy(point);
    length = 0;
    nodes.forEach((a, i) => {
      a.copy(point);
      old[i].copy(a);
    });
  }

  return (tip, t, dt) => {
    if (!tip) {
      tie(origin);
      cursor = 0;
      trail.setDrawRange(0, 0);
      return;
    }
    if (Math.hypot(tip.x - start.x, tip.z - start.z) > 6)
      tie(V(tip.x, ground(tip.x, tip.z) + 0.034, tip.z));
    const dist = tip.distanceTo(start);
    length = Math.max(dist * 1.012, length - dt * 1.6);
    nodes[count - 1].copy(tip);
    for (let i = 1; i < count - 1; i++) {
      const a = nodes[i],
        v = a.clone().sub(old[i]);
      old[i].copy(a);
      a.addScaledVector(v, 0.956);
      a.y -= dt * dt * 3.5;
      a.x += dt * dt * sin(t + i * 0.074);
      a.y = Math.max(a.y, ground(a.x, a.z) + 0.03);
    }
    for (let pass = 0; pass < 9; pass++)
      for (let i = 1; i < count; i++) {
        const a = nodes[i - 1],
          b = nodes[i],
          d = b.clone().sub(a),
          l = d.length();
        if (l <= length / (count - 1)) continue;
        d.multiplyScalar(0.5 * (1 - length / (count - 1) / l));
        if (i !== 1) a.add(d);
        if (i !== count - 1) b.sub(d);
      }
    nodes.forEach((v, i) => attr.setXYZ(i, ...v.toArray()));
    attr.needsUpdate = true;
  };
}
