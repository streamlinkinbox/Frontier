import * as T from "three";

const { sin, cos, PI } = Math,
  V = (...a) => new T.Vector3(...a);
// Mesh strips for recurved, pinnate date palm fronds and grass blades.
function foliage(r, grass, remote) {
  const points = [],
    colors = [],
    idx = [];
  function blade(origin, along, side, length, drop, width, col, segments) {
    let q = points.length / 3;
    for (let i = 0; i <= segments; i++) {
      const t = i / segments,
        p = origin.clone().addScaledVector(along, length * t);
      p.y -= drop * t * t;
      const w = width * (1 - t * t);
      for (let k = -1; k <= 1; k++) {
        const a = p.clone().addScaledVector(side, k * w);
        if (!k) a.y += 0.25 * w;
        points.push(...a.toArray());
        colors.push(
          ...col
            .clone()
            .multiplyScalar((0.55 + 0.6 * t) * (k === 1 ? 0.8 : 1))
            .toArray(),
        );
      }
      if (i)
        for (let j = q; j < q + 2; j++)
          idx.push(j - 3, j - 2, j, j - 2, j + 1, j);
      q += 3;
    }
  }
  for (let i = 0; i < (grass ? 11 : remote ? 18 : 29); i++) {
    const a = i * 2.4 + r() * 0.24,
      rad = V(cos(a), 0, sin(a)),
      side = V(-sin(a), 0, cos(a)),
      rise = grass ? 0.96 : 1.33 - i * 0.052;
    const dir = rad
        .clone()
        .multiplyScalar(grass ? 0.16 + r() * 0.63 : 1)
        .setY(rise)
        .normalize(),
      length = grass ? 0.29 + r() * 0.67 : 2.84 + r() * 1.68,
      drop = grass ? 0.21 : 0.74 + i * 0.054;
    const base = V(0, grass ? 0 : -i * 0.022, 0),
      color = new T.Color().setHSL(
        grass ? 0.17 + r() * 0.09 : 0.2 + r() * 0.08,
        0.58,
        grass ? 0.34 : 0.23 + r() * 0.13,
      );
    blade(
      base,
      dir,
      side,
      length,
      drop,
      grass ? 0.033 : 0.048,
      color,
      grass ? 4 : 20,
    );
    if (grass) continue;
    for (let j = 0; j < (remote ? 16 : 35); j++)
      for (const s of [-1, 1]) {
        const t = 0.125 + j * (remote ? 0.053 : 0.024),
          root = base.clone().addScaledVector(dir, t * length);
        root.y -= drop * t * t;
        const l = (0.31 + 0.55 * sin(t * PI)) * (0.83 + r() * 0.34);
        blade(
          root,
          side
            .clone()
            .multiplyScalar(s)
            .addScaledVector(rad, 0.5)
            .setY(0.14 + rise * 0.25),
          rad,
          l,
          0.25 + r() * 0.36,
          remote ? 0.115 : 0.072,
          color,
          4,
        );
      }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
export function oasis(scene, height, shore, r, time, field) {
  const trees = [];
  const o = new T.Object3D();
  for (let k = 0; k < 10; k++) {
    const grass = k % 2 === 1,
      remote = k >= 2,
      basin = field.basins[k < 6 ? 0 : k < 8 ? 1 : 2],
      mat = new T.MeshStandardMaterial({
        vertexColors: true,
        side: T.DoubleSide,
        roughness: 0.81,
      });
    mat.onBeforeCompile = (s) => {
      s.uniforms.time = time;
      s.vertexShader =
        "uniform float time;\n" +
        s.vertexShader.replace(
          "#include <begin_vertex>",
          `vec3 transformed=position;float gust=sin(time*1.66+instanceMatrix[3].x*.28+position.z*.73);transformed.x+=gust*${grass ? "position.y*position.y*.33" : "length(position.xz)*.041"};`,
        );
    };
    const count = grass ? 1850 : 24,
      batch = new T.InstancedMesh(foliage(r, grass, remote), mat, count);
    scene.add(batch);
    batch.castShadow = !grass;
    batch.receiveShadow = true;
    batch.count = 0;
    for (let i = 0; i < count * 80 && batch.count < count; i++) {
      const z = remote ? -133 + r() * 476 : 104 + (r() - 0.5) * 78,
        x = field.center(z, basin) + (r() - 0.5) * 102,
        y = height(x, z),
        d = shore(x, z);
      if (
        y < field.stage(z) + 0.11 ||
        (remote && field.n(x * 0.042, z * 0.047) < -0.19) ||
        d > (grass ? 6 : 10) ||
        d < (grass ? 0.65 : 4.9) ||
        Math.hypot(x - 194, z - 84) < 3
      )
        continue;
      if (!grass) {
        if (trees.some((t) => Math.hypot(x - t.x, z - t.z) < 4.4)) continue;
        const h = 6 + r() * 7,
          lean = (field.center(z, basin) - x) * 0.05,
          leanZ = (r() - 0.5) * 3;
        const trunk = new T.CylinderGeometry(0.21, 0.4, h, 14, 90),
          a = trunk.attributes.position;
        for (let j = 0; j < a.count; j++) {
          const t = a.getY(j) / h + 0.5,
            scale = 1 + 0.14 * sin(t * 190);
          a.setXYZ(
            j,
            a.getX(j) * scale + t * t * lean,
            a.getY(j),
            a.getZ(j) * scale + t * t * leanZ,
          );
        }
        trunk.computeVertexNormals();
        const stem = new T.Mesh(
          trunk,
          new T.MeshStandardMaterial({ color: 0x805036, flatShading: true }),
        );
        stem.position.set(x, y + h * 0.5 - 0.16, z);
        stem.castShadow = true;
        scene.add(stem);
        trees.push({ x, z, y, h, lean, leanZ, stem });
        o.position.set(x + lean, y + h - 0.16, z + leanZ);
      } else o.position.set(x, y - 0.057, z);
      o.rotation.y = r() * PI * 2;
      o.scale.setScalar(grass ? 0.43 + r() * 0.81 : 0.78 + r() * 0.46);
      o.updateMatrix();
      batch.setMatrixAt(batch.count, o.matrix);
      batch.setColorAt(
        batch.count++,
        new T.Color().setHSL(0.13 + r() * 0.18, 0.38, 0.68 + r() * 0.28),
      );
    }
  }
  // Riparian scrub colonises sheltered patches, leaving alternate banks bare.
  const clumps = new T.InstancedMesh(
    shrub(r),
    new T.MeshStandardMaterial({
      roughness: 0.94,
      flatShading: true,
      vertexColors: true,
      side: T.DoubleSide,
    }),
    8500,
  );
  clumps.count = 0;
  clumps.castShadow = clumps.receiveShadow = true;
  scene.add(clumps);
  const reeds = new T.InstancedMesh(
    foliage(r, true, true),
    new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide }),
    6500,
  );
  reeds.count = 0;
  reeds.receiveShadow = true;
  scene.add(reeds);
  for (const b of field.basins)
    for (let i = 0; i < 1360; i++) {
      const z = r() * 455 - 126,
        x = field.center(z, b) + (r() - 0.5) * 88,
        d = shore(x, z);
      if (d < 0.6 || d > 8.5 || field.n(x * 0.064, z * 0.067) < -0.15) continue;
      const radius = 1 + r() * 2.6;
      for (let k = 0; k < 28; k++) {
        const u = x + (r() - 0.5) * radius * 2,
          v = z + (r() - 0.5) * radius,
          y = height(u, v),
          l = shore(u, v);
        if (l < 0.31) continue;
        const m = l < 4.8 ? reeds : clumps;
        if (m.count >= m.instanceMatrix.count) continue;
        const s = m === reeds ? 0.56 + r() * 1.36 : 0.19 + r() * 0.64;
        o.position.set(u, y + (m === reeds ? -0.04 : 0.24 * s), v);
        o.scale.set(s, s * (0.65 + r() * 0.66), s * 0.95);
        o.rotation.y = r() * 6.28;
        o.updateMatrix();
        m.setMatrixAt(m.count, o.matrix);
        m.setColorAt(
          m.count++,
          new T.Color().setHSL(
            0.17 + 0.09 * r(),
            0.42,
            m === reeds ? 0.62 : 0.139 + 0.13 * r(),
          ),
        );
      }
    }
  return {
    trees,
    blocked: (p) =>
      trees.some((t) => {
        const f = (p.y - t.y) / t.h;
        return (
          f < 1 &&
          Math.hypot(p.x - t.x - t.lean * f * f, p.z - t.z - t.leanZ * f * f) <
            0.66
        );
      }),
  };
}
// Woody saltbush: each spray branches into folded pairs of dusty, tapered leaves.
function shrub(r) {
  const pos = [],
    cols = [],
    idx = [];
  function face(a, b, c, d, tone) {
    const i = pos.length / 3;
    for (const v of [a, b, c, d]) {
      pos.push(...v.toArray());
      const k = (0.53 + 0.52 * v.y) * tone;
      cols.push(k, k, k * 0.87);
    }
    idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  for (let j = 0; j < 17; j++) {
    const a = 2.4 * j,
      rad = V(cos(a), 0, sin(a)),
      cross = V(-sin(a), 0, cos(a));
    const foot = V(0, -0.43, 0),
      s = 0.35 + r() * 0.6,
      tip = rad
        .clone()
        .multiplyScalar(s)
        .setY(1.43 - s * 0.83 + 0.34 * r());
    face(
      foot.clone().addScaledVector(cross, -0.037),
      foot.clone().addScaledVector(cross, 0.037),
      tip.clone().addScaledVector(cross, 0.015),
      tip,
      0.59,
    );
    for (let k = 0; k < 9; k++) {
      const root = foot.clone().lerp(tip, 0.41 + 0.068 * k),
        direction = cross
          .clone()
          .multiplyScalar(k % 2 ? 1 : -1)
          .addScaledVector(rad, r() - 0.18)
          .setY(0.33 + r())
          .normalize();
      const mid = root.clone().addScaledVector(direction, 0.19),
        end = root.clone().addScaledVector(direction, 0.38);
      end.y -= 0.129;
      face(
        root,
        mid.clone().addScaledVector(rad, 0.135),
        end,
        mid.clone().addScaledVector(rad, -0.135),
        1 + r(),
      );
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(cols, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
