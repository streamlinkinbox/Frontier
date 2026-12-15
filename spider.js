import * as T from "three";
const V = (...a) => new T.Vector3(...a),
  { sin, cos, PI, max, min } = Math,
  up = V(0, 1, 0);
// Contract: ground(x,z) returns surface height, allowed(p) rejects obstacles.
// Body and feet are independent of the level's terrain representation.
export function hunter(
  scene,
  {
    ground,
    allowed = () => true,
    route = null,
    home,
    random: r,
    scale = 1,
    range = 28,
  },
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
  const thorax = new T.Group(),
    palps = [];
  actor.add(thorax);
  hide(thorax, V(0, 0.27, -1.18), V(1.05, 0.86, 1.39), true);
  hide(thorax, V(0, 0, 0.52), V(0.81, 0.59, 0.98), false);
  for (const side of [-1, 1]) {
    for (let j = 0; j < 4; j++) {
      const sx = [0.093, 0.221, 0.268, 0.343][j] * side,
        y = [0.21, 0.15, 0.31, 0.16][j],
        radius = [0.078, 0.053, 0.049, 0.039][j],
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
    palp.translate(-side * 0.42, 0, -1);
    palps.push(mesh(thorax, palp, black, side * 0.42, 0, 1));
  }
  // Local segment axis +Y. Chitin rings, pale patella markings and directional bristles.
  function segment(index) {
    const root = new T.Group();
    scene.add(root);
    const rad = [0.19, 0.166, 0.158, 0.17, 0.124, 0.09, 0.057][index];
    const along = (t) =>
      rad * (0.72 + 0.35 * sin(t * PI)) * (1 - t * (index === 6 ? 0.81 : 0.19));
    const pigment = (t) =>
      new T.Color(
        t > 0.82 || t < 0.08
          ? 0x24160f
          : (index === 2 || index === 3) && t > 0.62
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
          0.017 + r() ** 3 * 0.071,
          pigment(t).multiplyScalar(1.5),
        ];
      },
      [90, 85, 760, 260, 710, 550, 155][index],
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
  // Coxa, trochanter, femur, patella, tibia, metatarsus, tarsus.
  for (const side of [-1, 1])
    for (let j = 0; j < 4; j++) {
      const reach = [1.07, 0.99, 0.98, 1.1][j];
      legs.push({
        side,
        j,
        segments: Array.from({ length: 7 }, (_, i) => segment(i)),
        lengths: [0.32, 0.21, 1.51, 0.43, 1.31, 1.25, 0.46].map(
          (v) => v * scale * reach,
        ),
        foot: null,
        progress: 1,
        group: (j + (side > 0 ? 1 : 0)) % 2,
      });
    }
  const pos = actor.position;
  let yaw, speed, stun, alert, cycle, strike, rest, group, phase;
  function reset() {
    pos.copy(home);
    pos.y = ground(home.x, home.z) + scale * 1.02;
    yaw = 0.31;
    speed = stun = alert = cycle = strike = rest = group = phase = 0;
    for (const l of legs) {
      l.hold = 0;
      l.contact = null;
      l.foot = null;
      l.progress = 1;
    }
  }
  reset();
  function at(x, y, z, heading = yaw) {
    return V(x, y, z)
      .multiplyScalar(scale)
      .applyAxisAngle(up, heading)
      .add(pos);
  }
  function solve(l) {
    const s = l.side,
      j = l.j,
      [co, tr, fe, pa, ti, me, ta] = l.lengths;
    const hip = thorax.localToWorld(
      V(s * [0.53, 0.65, 0.64, 0.48][j], -0.16, 1.03 - 0.385 * j),
    );
    // Separate angular workspaces keep adjacent legs ordered through pivot turns.
    const local = l.foot.clone().sub(hip).applyAxisAngle(up, -yaw);
    const centre = [1.04, 0.43, -0.36, -1.04][j];
    const angle = T.MathUtils.clamp(
      Math.atan2(local.z, s * local.x),
      centre - 0.21,
      centre + 0.21,
    );
    const dir = V(s * cos(angle), 0, sin(angle)).applyAxisAngle(up, yaw);
    const reach = T.MathUtils.clamp(
      Math.hypot(local.x, local.z),
      2.64 * scale,
      3.92 * scale,
    );
    const foot = hip.clone().addScaledVector(dir, reach);
    foot.y =
      ground(foot.x, foot.z) +
      max(0.031 * scale, l.foot.y - ground(l.foot.x, l.foot.z));
    const curl = l.hold || 0;
    if (curl) {
      foot.lerp(l.contact, curl);
      foot.y += 0.48 * scale * sin(PI * curl);
    }
    const along = (p, len, a) =>
      p
        .clone()
        .addScaledVector(dir, len * cos(a))
        .addScaledVector(up, len * sin(a));
    const c = along(hip, co, -0.2),
      base = along(c, tr, 0.45);
    // Keep the distal pad nearly flat. Solve the elevated femur hinge in the
    // plane of the planted toe. The short patella has a fixed bend to the tibia.
    const hook = dir
      .clone()
      .multiplyScalar(-cos(0.37))
      .addScaledVector(up, sin(0.37));
    if (curl) {
      const inward = V(s, 0.5, j === 0 ? 0.24 : -0.12)
        .normalize()
        .applyAxisAngle(up, yaw);
      hook.applyQuaternion(
        new T.Quaternion().slerp(
          new T.Quaternion().setFromUnitVectors(hook, inward),
          curl,
        ),
      );
    }
    const ankle = foot.clone().addScaledVector(hook, ta),
      bend = 0.53,
      lower = Math.hypot(pa + ti * cos(bend), ti * sin(bend));
    // Continuously extend the metatarsus as the toe trails the moving hip.
    const extension = T.MathUtils.smoothstep(
      ankle.distanceTo(base) / scale,
      1.95,
      4.1,
    );
    const ankleAngle = 0.94 - 0.54 * extension;
    const shin = along(ankle, -me, -ankleAngle);
    if (curl) {
      // Fold the distal links inward around the load, not back through the hip.
      const outside = base
        .clone()
        .addScaledVector(dir, 2.22 * scale)
        .addScaledVector(up, 0.32 * scale);
      const distal = outside.sub(ankle).normalize();
      const rest = shin.clone().sub(ankle).normalize();
      const rotation = new T.Quaternion().setFromUnitVectors(rest, distal);
      rest.applyQuaternion(new T.Quaternion().slerp(rotation, curl));
      shin.copy(ankle).addScaledVector(rest, me);
    }
    let span = shin.clone().sub(base),
      dist = span.length();
    if (dist > fe + lower) {
      // Beyond stride envelope: release the foothold rather than stretch a bone.
      const correction = span
        .clone()
        .multiplyScalar((fe + lower - 0.01) / dist);
      correction.sub(span);
      foot.add(correction);
      if (!curl && l.progress === 1) {
        const dy = ground(foot.x, foot.z) + 0.031 * scale - foot.y;
        foot.y += dy;
        ankle.y += dy;
        shin.y += dy;
      }
      ankle.add(correction);
      shin.add(correction);
      span = shin.clone().sub(base);
      dist = span.length();
    }
    const axis = span.normalize(),
      pole = up.clone().addScaledVector(axis, -axis.y).normalize();
    const x = (fe * fe - lower * lower + dist * dist) / (2 * max(0.001, dist));
    const knee = base
      .clone()
      .addScaledVector(axis, x)
      .addScaledVector(pole, Math.sqrt(max(0, fe * fe - x * x)));
    const bone = shin.clone().sub(knee).normalize(),
      normal = up.clone().addScaledVector(bone, -bone.y).normalize();
    const tilt = Math.atan2(ti * sin(bend), pa + ti * cos(bend));
    const patella = knee
      .clone()
      .addScaledVector(bone, pa * cos(tilt))
      .addScaledVector(normal, pa * sin(tilt));
    l.joints = [hip, c, base, knee, patella, shin, ankle, foot];
    l.segments.forEach((fn, i) => fn(l.joints[i], l.joints[i + 1]));
  }
  function update(
    t,
    dt,
    player,
    vibration = false,
    lure = null,
    stalking = false,
    gripping = false,
    pose = null,
  ) {
    const target = lure || player,
      d = pos.distanceTo(target);
    if (lure || (d < range && (vibration || d < range * 0.56))) alert = 6;
    else alert = max(0, alert - dt);
    stun = max(0, stun - dt);
    rest = max(0, rest - dt);
    const chase = alert > 0 && !stun,
      goal = chase ? target : home;
    const orbit = gripping && pose?.mode === 7;
    const radius = orbit ? 2.6 + pose.length : 0;
    const seek = orbit
        ? target
            .clone()
            .add(
              pos
                .clone()
                .sub(target)
                .setY(0)
                .normalize()
                .applyAxisAngle(up, 0.85)
                .multiplyScalar(radius),
            )
        : route
          ? route(pos, goal)
          : goal,
      offset = seek.clone().sub(pos).setY(0),
      distance = offset.length();
    const turn = Math.atan2(offset.x, offset.z) - yaw,
      error = Math.atan2(sin(turn), cos(turn));
    const dyaw =
      !stun && distance > 0.25
        ? T.MathUtils.clamp(error, -dt * 1.77, dt * 1.77)
        : 0;
    yaw += dyaw;
    if (
      !gripping &&
      !stalking &&
      !rest &&
      chase &&
      d < 2.73 * scale &&
      Math.abs(error) < 0.67
    ) {
      strike = 0.83;
      rest = 1.44;
    }
    const lastStrike = strike;
    strike = stun ? 0 : max(0, strike - dt);
    const hit =
      chase &&
      lastStrike > 0.39 &&
      strike <= 0.39 &&
      d < 2.93 * scale &&
      Math.abs(error) < 0.88;
    const crouch = sin(PI * T.MathUtils.clamp((0.83 - strike) / 0.26, 0, 1)),
      push = sin(PI * T.MathUtils.clamp((0.57 - strike) / 0.43, 0, 1));
    const desired = orbit
      ? 4.2 * max(0, cos(error))
      : (!stalking || d > 5.65) &&
          !stun &&
          !gripping &&
          !strike &&
          distance > (chase ? 1.89 * scale : 0.24)
        ? (stalking ? 1.32 : chase ? 4.86 : 1.85) * max(0, cos(error))
        : 0;
    speed += T.MathUtils.clamp(desired - speed, -dt * 19, dt * 10);
    const forward = V(sin(yaw), 0, cos(yaw));
    let moved = 0;
    for (const turn of [0, 0.73, -0.73, 1.4, -1.4]) {
      const q = pos
        .clone()
        .addScaledVector(V(sin(yaw + turn), 0, cos(yaw + turn)), speed * dt);
      if (!allowed(q)) continue;
      moved = q.distanceTo(pos);
      pos.copy(q);
      break;
    }
    // Alternate opposing tetrads, advancing by distance and outer-foot turning arc.
    const travel = moved + Math.abs(dyaw) * 2.37 * scale;
    cycle += travel / (0.91 * scale);
    phase += travel / (0.91 * scale);
    const pending = [];
    for (const l of legs) {
      const j = l.j,
        s = l.side;
      const a = at(
        s * [2.38, 3.81, 3.72, 2.55][j],
        0,
        [4.16, 1.99, -0.97, -3.55][j],
        yaw + (dyaw * 0.112) / max(0.01, dt),
      );
      a.addScaledVector(forward, min(speed * 0.155, 0.67 * scale));
      a.y = ground(a.x, a.z) + 0.031 * scale;
      if (!l.foot) l.foot = a.clone();
      if (l.progress === 1 && l.foot.distanceTo(a) > 0.23 * scale)
        pending.push([l, a]);
      if (l.progress < 1) {
        l.progress = min(1, l.progress + dt / l.duration);
        const k = l.progress,
          u = k * k * (3 - 2 * k);
        l.foot.lerpVectors(l.start, l.end, u);
        l.foot.y += sin(k * PI) * l.lift;
        l.foot.y = max(l.foot.y, ground(l.foot.x, l.foot.z) + 0.031 * scale);
      }
    }
    if (
      pending.length &&
      legs.every((l) => l.progress === 1) &&
      (cycle >= 1 ||
        speed < 0.24 ||
        legs.some((l) => l.foot.distanceTo(pos) > 4.45 * scale))
    ) {
      if (!pending.some(([l]) => l.group === group)) group = 1 - group;
      for (const [l, a] of pending)
        if (l.group === group) {
          l.start = l.foot.clone();
          l.end = a;
          l.progress = 0;
          l.duration =
            T.MathUtils.clamp(
              (0.77 * scale) / max(speed, (Math.abs(dyaw) * 3) / max(dt, 0.01)),
              0.115,
              0.286,
            ) +
            l.j * 0.008;
          l.lift =
            (0.19 + 0.09 * (3 - l.j)) * scale +
            Math.abs(a.y - l.start.y) * 0.33;
        }
      group = 1 - group;
      cycle = 0;
    }
    const pitch = (x, z) =>
      Math.atan2(
        ground(pos.x + x, pos.z + z) - ground(pos.x - x, pos.z - z),
        2 * Math.hypot(x, z),
      );
    const pace = min(1, speed / 3),
      lean = sin(phase * PI) * 0.07 * pace;
    pos.y =
      ground(pos.x, pos.z) +
      scale *
        (1.04 +
          0.052 * cos(phase * PI * 2) * pace +
          0.012 * sin(t * 2) -
          0.21 * crouch +
          0.08 * push -
          (stun ? 0.23 : 0));
    if (pose?.mode === 3)
      pos.y += scale * (1.3 * crouch + (gripping ? pose.height * 0.84 : 0));
    actor.rotation.y = yaw;
    thorax.position.set(lean, 0, 0.75 * push - 0.19 * crouch);
    thorax.rotation.x =
      -pitch(forward.x * scale, forward.z * scale) +
      (gripping ? -0.12 : 0.16 * push) -
      0.18 * crouch;
    thorax.rotation.z = lean + pitch(forward.z * scale, -forward.x * scale);
    for (const [i, o] of palps.entries()) {
      o.rotation.x = 0.06 * sin(t * 3 + i) - 0.4 * crouch + 0.23 * push;
      o.rotation.y =
        (i ? 1 : -1) * (0.045 * sin(t * 2) + (gripping ? -0.11 : push * 0.2));
    }
    actor.updateMatrixWorld();
    for (const l of legs) {
      const grasp =
        gripping && pose && [2, 3, 5].includes(pose.mode) && l.j < 2;
      if (grasp) {
        const relative = target.clone().sub(pos).applyAxisAngle(up, -yaw);
        const far = l.j === 0;
        const z = far
          ? T.MathUtils.clamp(relative.z + pose.length * 0.68, 2.55, 3.65)
          : T.MathUtils.clamp(relative.z - pose.length * 0.68, 0.55, 1.18);
        const x = Math.max(far ? 0.5 : 1.32, pose.width + 0.055);
        const contact = at(l.side * x, 0, z);
        contact.y =
          target.y + pose.height * (pose.mode === 3 ? 0.92 : far ? 0.42 : 0.12);
        l.contact = contact;
      }
      const close = grasp && pose.age > l.j * 0.09;
      l.hold = T.MathUtils.clamp(
        (l.hold || 0) + ((close ? 1 : -1) * dt) / 0.46,
        0,
        1,
      );
      solve(l);
    }
    return {
      position: pos,
      chase,
      hit: hit && !lure,
      lureHit: hit && !!lure,
      state: stalking
        ? "STALKING"
        : stun
          ? "RECOILING"
          : strike
            ? "STRIKING"
            : lure
              ? "TRACKING LURE"
              : chase
                ? "HUNTING"
                : "LISTENING",
    };
  }
  return {
    update,
    reset,
    legs,
    position: pos,
    grip: () => thorax.localToWorld(V(0, -0.39, 1.86)),
    spinneret: () => thorax.localToWorld(V(0, 0.16, -2.48)),
    repel: () => {
      alert = strike = 0;
      stun = 1.7;
      speed = 0;
    },
  };
}
