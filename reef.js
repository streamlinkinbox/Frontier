import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
const V = (...a) => new T.Vector3(...a),
  { cos, sin, PI } = Math;
// Parametric patches carry their own pigments down to individual growing tips.
function patch(rows, cols, sample) {
  const p = [],
    c = [],
    idx = [];
  for (let i = 0; i <= rows; i++)
    for (let j = 0; j <= cols; j++) {
      const [v, tone] = sample(i / rows, j / cols),
        q = p.length / 3;
      p.push(...v.toArray());
      c.push(...tone.toArray());
      if (i * j)
        idx.push(q - cols - 2, q - cols - 1, q, q - cols - 2, q, q - 1);
    }
  const g = new T.BufferGeometry();
  g.setIndex(idx);
  g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(c, 3));
  g.computeVertexNormals();
  return g;
}
function colony(type, r) {
  const parts = [],
    white = new T.Color(0xfff6de),
    color = new T.Color(
      [0xf79647, 0xff5353, 0xffbf43, 0xd854ac, 0x72ba45, 0x36d6bc][type],
    );
  if (type === 0) {
    for (let i = 0; i < 4; i++) {
      const radius = 1.27 - i * 0.18,
        phase = r() * 6;
      parts.push(
        patch(15, 78, (u, v) => {
          const a = v * PI * 2,
            s =
              u *
              radius *
              (1 +
                0.11 * cos(a * 5 + phase) +
                0.043 * sin(a * 13) +
                0.012 * sin(a * 45)),
            h =
              0.09 +
              i * 0.17 +
              0.16 * u * u +
              0.06 * u * sin(a * 4 + phase) +
              0.02 * sin(76 * a) * u;
          return [
            V(s * cos(a) + i * 0.08, h, s * sin(a)),
            color
              .clone()
              .multiplyScalar(0.48 + 0.61 * u)
              .lerp(white, u ** 31),
          ];
        }),
      );
    }
  } else if (type === 1 || type === 3) {
    const flat = type === 3;
    function grow(start, a, len, depth) {
      const d = V(
          sin(a),
          cos(a),
          flat ? (r() - 0.5) * 0.22 : r() - 0.5,
        ).normalize(),
        end = start.clone().addScaledVector(d, len),
        width = (flat ? 0.037 : 0.088) * (0.43 + depth * 0.18);
      const g = new T.TubeGeometry(
        new T.CatmullRomCurve3([
          start,
          start
            .clone()
            .lerp(end, 0.5)
            .add(V(0.033, 0, 0.015)),
          end,
        ]),
        5,
        width,
        7,
      );
      g.deleteAttribute("uv");
      const colors = [];
      for (let j = 0; j < g.attributes.position.count; j++)
        colors.push(
          ...color
            .clone()
            .lerp(white, depth ? 0 : (0.43 * j) / g.attributes.position.count)
            .toArray(),
        );
      g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
      parts.push(g);
      if (depth)
        for (const sign of [-1, 1])
          grow(
            end,
            a * 0.74 + sign * (0.23 + r() * 0.65),
            len * (0.63 + r() * 0.26),
            depth - 1,
          );
      else {
        const cap = new T.SphereGeometry(width, 7, 5).translate(
          ...end.toArray(),
        );
        cap.deleteAttribute("uv");
        cap.setAttribute(
          "color",
          new T.Float32BufferAttribute(
            Array.from({ length: cap.attributes.position.count }, () =>
              color.clone().lerp(white, 0.5).toArray(),
            ).flat(),
            3,
          ),
        );
        parts.push(cap);
      }
    }
    for (let i = -1; i <= 1; i++) grow(V(), i * 0.88, 0.39, flat ? 5 : 4);
  } else if (type === 4) {
    for (let i = 0; i < 25; i++) {
      const a = r() * 6.28,
        l = 0.51 + r() * 0.94,
        k = r();
      parts.push(
        patch(14, 4, (t, s) => {
          const w = (s - 0.5) * 0.094 * (1 - t ** 4),
            d = 0.2 * k + 0.47 * t * t + 0.075 * sin(6 * t + a);
          return [
            V(
              d * cos(a) - w * sin(a),
              l * t - 0.04 * (s - 0.5) ** 2,
              d * sin(a) + w * cos(a),
            ),
            color.clone().multiplyScalar(0.26 + t),
          ];
        }),
      );
    }
  } else {
    for (let i = 0; i < 54; i++) {
      const a = i * 2.4,
        d = 0.71 * Math.sqrt(i / 54),
        h = 0.26 + 0.63 * (1 - d) + 0.22 * r();
      parts.push(
        patch(12, 9, (u, v) => {
          const radius = (0.093 + 0.046 * u) * Math.sqrt(1 - u ** 12),
            s = d * (0.49 + 0.65 * u);
          return [
            V(
              s * cos(a) + radius * cos(6.283 * v),
              h * u,
              s * sin(a) + radius * sin(6.283 * v),
            ),
            color
              .clone()
              .multiplyScalar(0.42 + 0.68 * u)
              .lerp(white, u ** 8 * 0.63),
          ];
        }),
      );
    }
  }
  return mergeGeometries(parts);
}
export function populate(scene, { floor, rock, n }, r, time, player) {
  const banks = [],
    solid = [];
  for (let i = 0; i < 12; i++) {
    const mat = new T.MeshStandardMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      roughness: 0.72,
    });
    if (i % 6 === 4)
      mat.onBeforeCompile = (s) => {
        s.uniforms.time = time;
        s.vertexShader =
          "uniform float time;\n" +
          s.vertexShader.replace(
            "#include <begin_vertex>",
            `vec3 transformed=position;transformed.x+=.22*position.y*position.y*sin(time*1.7+position.y+instanceMatrix[3].x);`,
          );
      };
    const m = new T.InstancedMesh(colony(i % 6, r), mat, 450);
    m.count = 0;
    m.frustumCulled = false;
    m.samples = [];
    m.receiveShadow = true;
    m.castShadow = i % 6 !== 4;
    scene.add(m);
    banks.push(m);
  }
  const o = new T.Object3D();
  for (let i = 0; i < 2600; i++) {
    const z = r() * 54 - 30,
      x = (r() < 0.5 ? -1 : 1) * (2.25 + r() * 14) + 1.35 * sin(z * 0.23),
      sand = floor(x, z);
    let y = 12;
    while (y > sand && rock(x, y, z) > 0) y -= 0.095;
    const grass = y <= sand;
    if (grass && r() < 0.44) continue;
    const type = grass ? 4 : [0, 0, 1, 2, 3, 5][Math.floor(r() * 6)],
      m = banks[type + (r() < 0.5 ? 6 : 0)];
    if (m.samples.length >= 450) continue;
    const size = (0.26 + r() ** 2 * 1.13) * (grass ? 0.68 : 1);
    o.position.set(x, Math.max(y, sand) - 0.047, z);
    o.rotation.set(0.15 * n(x, y, z), r() * 6, 0.13 * sin(z));
    o.scale.setScalar(size);
    o.updateMatrix();
    m.samples.push([
      o.matrix.clone(),
      o.position.clone(),
      size,
      new T.Color().setHSL(0.07 + r() * 0.55, 0.32, 0.74 + r() * 0.23),
    ]);
    if (!grass && size > 0.6) solid.push([x, y, z, size, type]);
  }
  // Disc-shaped reef fish with individual steering, stripes and forked tails.
  const animals = [];
  for (let i = 0; i < 63; i++) {
    const ray = i < 4,
      base = new T.Color([0xffd522, 0x16ccdf, 0xff7517][i % 3]);
    const geom = ray
      ? patch(28, 42, (t, s) => {
          const x = 2 * s - 1,
            w = 1 - Math.abs(x) ** 1.45;
          return [
            V(
              x * 1.65,
              0.18 * sin(PI * t) * w - 0.09 * x * x,
              (t - 0.5) * w * 1.84 - 0.34 * x * x,
            ),
            new T.Color(0x316084).multiplyScalar(0.63 + 0.35 * cos(x * 4)),
          ];
        })
      : patch(44, 22, (t, s) => {
          const h = sin(t * PI) ** 0.68,
            a = s * PI * 2;
          return [
            V(0.064 * h * cos(a), 0.174 * h * sin(a), 0.49 * t - 0.24),
            sin(t * PI * (i % 3 === 2 ? 6 : 12) + 0.8 * sin(a)) > 0.48
              ? new T.Color(i % 3 === 2 ? 0xffffff : 0x102337)
              : base,
          ];
        });
    const mat = new T.MeshStandardMaterial({
      vertexColors: true,
      side: T.DoubleSide,
    });
    if (ray)
      mat.onBeforeCompile = (s) => {
        s.uniforms.time = time;
        s.vertexShader =
          "uniform float time;\n" +
          s.vertexShader.replace(
            "#include <begin_vertex>",
            `vec3 transformed=position;transformed.y+=.22*position.x*position.x*sin(time*2.-abs(position.x)*1.4);`,
          );
      };
    const body = new T.Mesh(geom, mat);
    scene.add(body);
    const tail = new T.Mesh(
      ray
        ? new T.ConeGeometry(0.042, 2, 10)
            .rotateX(-PI / 2)
            .translate(0, 0, -1.64)
        : patch(5, 5, (t, s) => [
            V(
              0,
              (s - 0.5) * (0.05 + 0.17 * t),
              -0.19 - t * 0.16 + 0.05 * t * sin(s * PI),
            ),
            base,
          ]),
      ray ? new T.MeshStandardMaterial({ color: 0x244159 }) : mat,
    );
    body.add(tail);
    if (!ray)
      for (const side of [-1, 1]) {
        const eye = new T.Mesh(
          new T.SphereGeometry(0.019, 8, 6),
          new T.MeshBasicMaterial({ color: 0x090e1a }),
        );
        eye.position.set(side * 0.041, 0.046, 0.155);
        body.add(eye);
      }
    body.position.set(
      (r() - 0.5) * 3,
      ray ? 10 + r() * 3 : 2 + r() * 4,
      r() * 29 - 16,
    );
    animals.push({ body, tail, ray, v: V(cos(i), 0, sin(i)), phase: i * 1.43 });
  }
  const last = V(100, 100, 100);
  function update(t, dt) {
    if (last.distanceTo(player) > 1.5) {
      last.copy(player);
      for (const m of banks) {
        m.count = 0;
        for (const [matrix, pos, size, tint] of m.samples) {
          if (pos.distanceTo(player) > 12 + size * 12) continue;
          m.setMatrixAt(m.count, matrix);
          m.setColorAt(m.count++, tint);
        }
        m.instanceMatrix.needsUpdate = true;
        if (m.instanceColor) m.instanceColor.needsUpdate = true;
        m.visible = m.count > 0;
      }
    }

    for (const { body, tail, ray, v, phase } of animals) {
      const a = body.position,
        goal = V(
          (ray ? 8 : 3) * cos(0.3 * t + phase),
          ray ? 11 + sin(phase + t * 0.3) : 3.5 + 1.6 * cos(phase + t * 0.51),
          3 + (ray ? 17 : 13) * sin(0.22 * t + phase),
        );
      const steer = goal.sub(a);
      if (a.distanceTo(player) < 2.8)
        steer.addScaledVector(a.clone().sub(player), 9);
      v.lerp(steer.normalize().multiplyScalar(ray ? 2.8 : 1.29), dt * 2);
      const q = a.clone().addScaledVector(v, dt);
      if (
        rock(q.x, q.y, q.z) > (ray ? 1.5 : 0.36) &&
        q.y > floor(q.x, q.z) + 0.4
      )
        a.copy(q);
      else v.multiplyScalar(-1);
      body.lookAt(a.clone().add(v));
      tail.rotation.y = 0.34 * sin(phase + t * (ray ? 2 : 10));
    }
  }
  update.blocked = ({ x, y, z }) =>
    solid.some(
      ([u, v, w, s, k]) =>
        Math.abs(y - v - 0.42 * s) < 0.54 * s &&
        (x - u) ** 2 + (z - w) ** 2 < (s * (k === 0 ? 1 : 0.57)) ** 2,
    );
  return update;
}
