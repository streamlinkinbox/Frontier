import * as T from "three";
const V = (...a) => new T.Vector3(...a),
  { sin, cos, PI, max, min } = Math,
  up = V(0, 1, 0);
// Contract: ground(x,z) returns surface height, allowed(p) rejects obstacles.
// Body and feet are independent of the level's terrain representation.
export function hunter(
  scene,
  { ground, allowed = () => true, home, random: r, scale = 1, range = 28 },
) {
  const actor = new T.Group();
  scene.add(actor);
  actor.scale.setScalar(scale);
  const shell = new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.69,
    }),
    black = new T.MeshStandardMaterial({ color: 0x160e0a, roughness: 0.26 }),
    eye = new T.MeshPhysicalMaterial({
      color: 0x111821,
      roughness: 0.09,
      clearcoat: 1,
      emissive: 0x18202b,
    });
  function mesh(parent, g, m, x = 0, y = 0, z = 0) {
    const o = new T.Mesh(g, m);
    o.castShadow = o.receiveShadow = true;
    o.position.set(x, y, z);
    parent.add(o);
    return o;
  }
  function groom(parent, sample, count) {
    const verts = [],
      colors = [];
    for (let i = 0; i < count; i++) {
      const [a, n, dir, len, col] = sample();
      const c = col.clone().multiplyScalar(0.29 + r() * 0.77),
        b = a.clone().addScaledVector(n, len * 0.58),
        d = b.clone().addScaledVector(dir, len * 0.74);
      d.y -= len * 0.24;
      verts.push(
        ...a.toArray(),
        ...b.toArray(),
        ...b.toArray(),
        ...d.toArray(),
      );
      colors.push(
        ...c.toArray(),
        ...c.toArray(),
        ...c.toArray(),
        ...c.multiplyScalar(1.7).toArray(),
      );
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    parent.add(
      new T.LineSegments(
        g,
        new T.LineBasicMaterial({
          vertexColors: true,
          transparent: true,
          opacity: 0.76,
        }),
      ),
    );
  }
  function hide(parent, center, radii, abdomen) {
    const g = new T.SphereGeometry(1, 72, 48),
      pos = g.attributes.position,
      cols = [];
    function coat(u) {
      const mark = sin(23 * u.z + 8 * Math.abs(u.x) + sin(u.x * 10));
      return new T.Color(abdomen ? 0x45291d : 0x32201a).lerp(
        new T.Color(0xbb8750),
        Math.max(0, mark) * 0.64 * Math.max(0, u.y),
      );
    }
    for (let i = 0; i < pos.count; i++) {
      const u = V().fromBufferAttribute(pos, i);
      cols.push(...coat(u).toArray());
    }
    g.setAttribute("color", new T.Float32BufferAttribute(cols, 3));
    g.scale(...radii.toArray());
    mesh(parent, g, shell, ...center.toArray());
    groom(
      parent,
      () => {
        const u = V(r() - 0.5, r() - 0.5, r() - 0.5).normalize(),
          a = u.clone().multiply(radii).add(center);
        return [
          a,
          u,
          V(0.37 * u.x, -0.17, -1),
          0.044 + r() ** 2 * 0.127,
          coat(u).multiplyScalar(1.6),
        ];
      },
      abdomen ? 21500 : 12800,
    );
  }
  const thorax = new T.Group();
  actor.add(thorax);
  hide(thorax, V(0, 0.27, -1.18), V(0.99, 0.91, 1.39), true);
  hide(thorax, V(0, 0, 0.52), V(0.81, 0.59, 0.98), false);
  for (const side of [-1, 1]) {
    for (let j = 0; j < 4; j++) {
      const sx = [0.143, 0.36, 0.47, 0.58][j] * side,
        y = [0.21, 0.15, 0.31, 0.16][j],
        radius = [0.109, 0.066, 0.061, 0.048][j],
        z =
          0.52 +
          0.98 * Math.sqrt(max(0.02, 1 - (sx / 0.81) ** 2 - (y / 0.59) ** 2));
      mesh(thorax, new T.SphereGeometry(radius, 20, 16), eye, sx, y, z);
      mesh(
        thorax,
        new T.SphereGeometry(radius * 0.17, 10, 8),
        new T.MeshBasicMaterial({ color: 0xf3f5ff }),
        sx - 0.028,
        y + 0.037,
        z + radius * 0.91,
      );
    }
    mesh(
      thorax,
      new T.SphereGeometry(1, 28, 20).scale(0.21, 0.34, 0.26),
      black,
      0.224 * side,
      -0.19,
      1.34,
    );
    const fang = new T.CatmullRomCurve3([
        V(side * 0.23, -0.32, 1.49),
        V(side * 0.21, -0.58, 1.58),
        V(side * 0.066, -0.75, 1.5),
      ]),
      g = new T.TubeGeometry(fang, 16, 0.071, 9);
    for (let i = 0; i < g.attributes.position.count; i++) {
      const t = Math.floor(i / 10) / 16,
        v = V()
          .fromBufferAttribute(g.attributes.position, i)
          .lerp(fang.getPointAt(t), t * t);
      g.attributes.position.setXYZ(i, ...v.toArray());
    }
    mesh(thorax, g, black);
    const palp = new T.TubeGeometry(
      new T.CatmullRomCurve3([
        V(side * 0.42, 0, 1),
        V(side * 0.74, -0.11, 1.35),
        V(side * 0.62, -0.44, 1.78),
        V(side * 0.44, -0.48, 1.89),
      ]),
      18,
      0.106,
      12,
    );
    mesh(thorax, palp, black);
  }
  // Local segment axis +Y. Chitin rings, pale patella markings and directional bristles.
  function segment(index) {
    const root = new T.Group();
    scene.add(root);
    const rad = [0.174, 0.161, 0.115, 0.069][index];
    const along = (t) =>
      rad * (0.72 + 0.35 * sin(t * PI)) * (1 - t * (index === 3 ? 0.81 : 0.19));
    const pigment = (t) =>
      new T.Color(
        t > 0.82 || t < 0.08
          ? 0x24160f
          : index < 2 && t > 0.62
            ? 0xa86c38
            : 0x553321,
      );
    const path = Array.from(
        { length: 25 },
        (_, j) => new T.Vector2(along(j / 24), j / 24),
      ),
      g = new T.LatheGeometry(path, 16),
      colors = [];
    for (let i = 0; i < g.attributes.position.count; i++)
      colors.push(...pigment(g.attributes.position.getY(i)).toArray());
    g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    mesh(root, g, shell);
    groom(
      root,
      () => {
        const t = r(),
          a = 2 * PI * r(),
          u = V(cos(a), 0, sin(a));
        return [
          u.clone().multiplyScalar(along(t)).setY(t),
          u,
          V(u.x * 0.55, 0.79, u.z * 0.55),
          0.025 + r() ** 3 * 0.104,
          pigment(t).multiplyScalar(1.5),
        ];
      },
      index < 2 ? 980 : 460,
    );
    const joint = mesh(scene, new T.SphereGeometry(rad * 0.84, 16, 10), black);
    joint.scale.setScalar(scale);
    return (a, b) => {
      const d = b.clone().sub(a);
      root.position.copy(a);
      joint.position.copy(a);
      root.scale.set(scale, d.length(), scale);
      root.quaternion.setFromUnitVectors(up, d.normalize());
    };
  }
  const legs = [];
  for (const side of [-1, 1])
    for (let j = 0; j < 4; j++)
      legs.push({
        side,
        j,
        segments: Array.from({ length: 4 }, (_, i) => segment(i)),
        foot: null,
        progress: 1,
        group: (j + (side > 0 ? 1 : 0)) % 2,
      });
  let yaw = 0.42,
    clock = 0,
    alert = 0,
    stun = 0;
  const pos = actor.position;
  function reset() {
    pos.copy(home);
    pos.y = ground(home.x, home.z) + scale * 1.13;
    yaw = 0.42;
    clock = 0;
    alert = stun = 0;
    for (const l of legs) l.foot = null;
  }
  reset();
  function at(x, y, z) {
    return V(x, y, z).multiplyScalar(scale).applyAxisAngle(up, yaw).add(pos);
  }
  function update(t, dt, player, vibration = false) {
    const d = pos.distanceTo(player),
      sensed = d < range && (vibration || d < range * 0.56);
    if (sensed) alert = 5;
    else alert = max(0, alert - dt);
    stun = max(0, stun - dt);
    const chase = alert > 0 && !stun,
      goal = chase ? player : home,
      offset = goal.clone().sub(pos).setY(0),
      distance = offset.length(),
      speed = stun ? 0 : chase ? 3.08 : 1.53;
    if (stun === 0 && distance > 0.14) {
      const a = Math.atan2(offset.x, offset.z) - yaw;
      yaw += T.MathUtils.clamp(Math.atan2(sin(a), cos(a)), -dt * 2.4, dt * 2.4);
      if (distance > (chase ? 1.54 * scale : 0.18)) {
        for (const turn of [0, 0.84, -0.84]) {
          const next = pos
            .clone()
            .addScaledVector(
              V(sin(yaw + turn), 0, cos(yaw + turn)),
              speed * dt,
            );
          if (next.distanceTo(home) > range * 1.64 || !allowed(next)) continue;
          pos.copy(next);
          break;
        }
      }
    }
    const step = 0.55 * scale;
    pos.y =
      ground(pos.x, pos.z) +
      scale * (1.12 + 0.042 * sin(t * 2.8) + (stun ? -0.26 : 0));
    actor.rotation.y = yaw;
    const incline = (a, b) =>
      Math.atan2(
        ground(pos.x + a, pos.z + b) - ground(pos.x - a, pos.z - b),
        2 * step,
      );
    thorax.rotation.x = -incline(step * sin(yaw), step * cos(yaw));
    thorax.rotation.z = incline(step * cos(yaw), -step * sin(yaw));
    actor.updateMatrixWorld();
    clock += dt * (chase ? 4.6 : 3.1);
    for (const l of legs) {
      const { side: s, j } = l;
      const hip = thorax.localToWorld(V(0.46 * s, -0.09, 0.99 - j * 0.414));
      const dest = at(
        s * [2.41, 3.65, 3.85, 2.81][j],
        0,
        [3.53, 1.63, -0.84, -3.15][j],
      );
      dest.y = ground(dest.x, dest.z) + 0.031 * scale;
      if (!l.foot) l.foot = dest.clone();
      if (
        l.progress >= 1 &&
        l.foot.distanceTo(dest) > 0.34 * scale &&
        Math.floor(clock) % 2 === l.group
      ) {
        l.start = l.foot.clone();
        l.end = dest;
        l.progress = 0;
      }
      if (l.progress < 1) {
        l.progress = min(1, l.progress + dt * 5.4);
        l.foot.lerpVectors(l.start, l.end, l.progress);
        l.foot.y += 0.5 * sin(PI * l.progress) * scale;
      }
      const ankle = l.foot.clone().lerp(hip, 0.112);
      ankle.y = l.foot.y + 0.36 * scale;
      const mid = ankle.clone().lerp(hip, 0.34);
      mid.y += 0.45 * scale;
      const knee = hip.clone().lerp(mid, 0.61);
      knee.y +=
        Math.sqrt(
          max(
            0.41,
            3.8 - (hip.distanceToSquared(mid) * 0.25) / (scale * scale),
          ),
        ) * scale;
      const joints = [hip, knee, mid, ankle, l.foot];
      l.segments.forEach((fn, i) => fn(joints[i], joints[i + 1]));
    }
    return { chase, hit: chase && d < 2.34 * scale, position: pos };
  }
  return {
    update,
    reset,
    spinneret: () => at(0, 0.16, -2.48),
    repel: () => {
      stun = 1.7;
      alert = 0;
    },
    position: pos,
    legs,
  };
}
