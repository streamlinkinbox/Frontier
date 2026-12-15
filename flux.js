import R from "@dimforge/rapier3d-compat";
import { Vector3, Quaternion } from "three";
import { createRng } from "./rock2/SpatialNoise3D.js";
export const V = (...a) => new Vector3(...a),
  finish = 936,
  dt = 1 / 60;
const { sin, cos, abs, min, max, PI, hypot } = Math,
  limit = (a, m) => max(-m, min(m, a)),
  axis = V(0, 0, 1);
export async function yard(seed) {
  await R.init();
  const world = new R.World(V(0, -9.81, 0)),
    r = createRng(seed).float,
    metal = [],
    cars = [],
    cranes = [],
    machines = [],
    fixed = [],
    ground = world.createRigidBody(R.RigidBodyDesc.fixed());
  world.timestep = dt;
  world.numSolverIterations = 4;
  let time = 0,
    stepId = 0;
  function collider(B, w, h, d, mass, x = 0, y = 0, z = 0) {
    let c = R.ColliderDesc.cuboid(w / 2, h / 2, d / 2)
      .setTranslation(x, y, z)
      .setFriction(0.46);
    if (mass) c.setMass(mass);
    return world.createCollider(c, B);
  }
  function obstacle(x, y, z, w, h, d, kind) {
    collider(ground, w, h, d, 0, x, y, z);
    fixed.push({ x, y, z, w, h, d, kind });
  }
  collider(ground, 230, 2, 1180, 0, 0, -1, -450);
  for (const side of [-1, 1]) {
    obstacle(side * 59, 3, -450, 2, 6, 1040, "wall");
    obstacle(side * 34, 4, -finish, 51, 8, 3, "gate");
  }
  function dynamic(x, y, z, w, h, d, mass, kind) {
    const B = world.createRigidBody(
      R.RigidBodyDesc.dynamic()
        .setTranslation(x, y, z)
        .setLinearDamping(0.16)
        .setAngularDamping(0.86),
    );
    const shape = collider(B, w, h, d, mass);
    const o = {
      B,
      shape,
      w,
      h,
      d,
      mass,
      kind,
      base: V(x, y, z),
      idx: metal.length,
    };
    metal.push(o);
    return o;
  }
  const kin = (x, y, z) =>
    world.createRigidBody(
      R.RigidBodyDesc.kinematicPositionBased().setTranslation(x, y, z),
    );
  for (let i = 0; i < 10; i++) {
    const z = -55 - i * 90 + r() * 12,
      side = i % 2 ? 1 : -1,
      period = 11 + r() * 6,
      phase = i === 0 ? 0.135 : r(),
      span = 29 + r() * 9;
    const B = kin(0, 35, z);
    world.createCollider(R.ColliderDesc.cylinder(1, 4.5), B);
    const crane = { z, B, period, phase, span, side, i, power: 0 };
    cranes.push(crane);
    for (const a of [-1, 1]) {
      obstacle(46 * a, 18, z, 3, 36, 6, "pier");
      for (let k = 0; k < 4; k++)
        for (let j = 0; j < 4 - k; j++)
          for (let b = 0; b < 2; b++) {
            const x = a * span + (j - (3 - k) / 2) * 4.64;
            const o = dynamic(
              x,
              k * 1.16 + 0.59,
              z + (b - 0.5) * 2.4,
              4.35,
              1.11,
              2.13,
              720 + r() * 460,
              "wreck",
            );
            o.B.setRotation(
              new Quaternion().setFromAxisAngle(
                V(0, 1, 0),
                (r() - 0.5) * 0.085,
              ),
              true,
            );
          }
      for (let k = 0; k < 4; k++) {
        const beam = r() < 0.42;
        dynamic(
          a * (6 + r() * 14),
          0.65,
          z + (r() - 0.5) * 26,
          beam ? 5.5 : 1.47,
          beam ? 0.57 : 1.26,
          beam ? 0.52 : 1.55,
          beam ? 540 : 320,
          beam ? "beam" : "motor",
        );
      }
    }
    const X = (r() - 0.5) * 22,
      Z = z - 43;
    const press = i % 2 === 0;
    if (press) {
      for (const a of [-1, 1]) obstacle(X + 8 * a, 6, Z, 1.44, 12, 8, "post");
      const head = kin(X, 10, Z);
      collider(head, 14, 2, 8);
      machines.push({ B: head, x: X, z: Z, phase: r() * 6, kind: "press" });
    } else
      for (const a of [-1, 1]) {
        const x = X + 3.1 * a,
          B = kin(x, 1.45, Z);
        for (let j = 0; j < 3; j++)
          world.createCollider(
            R.ColliderDesc.cuboid(2.96, 0.41, 4.6).setRotation(
              new Quaternion().setFromAxisAngle(axis, (j * PI) / 3),
            ),
            B,
          );
        machines.push({ B, x, z: Z, sign: a, kind: "rotor" });
      }
    for (const sign of [-1, 1]) {
      let gap = 12 + r() * 11;
      obstacle(X + sign * (gap + 7), 2, Z, 12, 4, 7, "bales");
    }
  }
  for (let i = 0; i < 5; i++) {
    const o = dynamic(
      (i - 2) * 5,
      0.85,
      10 + i * 2,
      2.05,
      1.46,
      4.28,
      1440,
      "car",
    );
    o.shape.setFriction(0.14);
    o.B.setAngularDamping(2.7);
    o.B.enableCcd(true);
    Object.assign(o, {
      i,
      aim: o.base.x,
      speed: 16 + r() * 4,
      best: 25,
      last: 0,
      health: 100,
      lift: 0,
    });
    cars.push(o);
  }
  function cranesAt(t) {
    for (const c of cranes) {
      const f = (t / c.period + c.phase) % 1,
        k = 2 * PI * f;
      const x = c.side * c.span * cos(k),
        y = 8 + 11 * sin(k) ** 2,
        z = c.z + 4 * sin(2 * k);
      const p = V(x, y, z);
      c.p = p;
      c.power =
        f < 0.405
          ? min(1, f * 14)
          : f < 0.46
            ? -0.7
            : f < 0.5
              ? 0
              : f < 0.921
                ? min(1, (f - 0.5) * 14)
                : f < 0.968
                  ? -0.66
                  : 0;
      if (t < c.reverseUntil) c.power = -0.95;
      if (!t) c.B.setTranslation(p, true);
      c.B.setNextKinematicTranslation(p);
    }
  }
  cranesAt(0);
  for (let i = 0; i < 12; i++) world.step();
  function field(o, c) {
    const p = o.p,
      dx = c.p.x - p.x,
      dz = c.p.z - p.z;
    if (abs(dz) > 31 || abs(dx) > 39 || !c.power) return;
    // A line pole on alternating lifting beams strings debris into a temporary span.
    const x = dx - (c.i % 3 === 1 ? limit(dx, 12) : 0),
      y = c.p.y - 3.35 - p.y,
      d = hypot(x, y, dz),
      weight = max(0, 1 - (d / 33) ** 2);
    if (!weight) return;
    const force =
        (c.power * weight * (o.kind === "car" ? 22.4 : 25.8)) / max(3, d),
      damp = c.power > 0 ? weight * (o.kind === "car" ? 0.38 : 1.32) : 0;
    const u = o.B.linvel();
    o.B.applyImpulse(
      V(
        x * force - u.x * damp,
        y * force - u.y * damp,
        dz * force - u.z * damp,
      ).multiplyScalar(dt * o.mass),
      true,
    );
    if (c.power > 0 && o.kind !== "car") {
      const forward = V(1, 0, 0).applyQuaternion(o.B.rotation());
      o.B.applyTorqueImpulse(
        V(
          0,
          forward.x * forward.z * 4,
          -forward.y * forward.x * 5,
        ).multiplyScalar(o.mass * dt * weight),
        true,
      );
    }
  }
  function plan(o) {
    let best = Infinity;
    const p = o.p,
      near = metal.filter(
        (b) => b !== o && b.p.y < 4 && p.z - b.p.z > -3 && p.z - b.p.z < 50,
      );
    for (let x = -40; x <= 40; x += 2) {
      let score =
        0.41 * abs(x - p.x) +
        0.055 * abs(x - o.base.x) +
        0.15 * abs(x - o.aim) +
        max(0, 1 - (p.z + finish) / 85) * abs(x) * 2;
      function avoid(X, Z, w, d, cost) {
        const dz = p.z - Z;
        if (dz < -d / 2 || dz > 51) return;
        const gap =
          abs(p.x + (x - p.x) * min(1, max(0.22, dz / 18)) - X) - w / 2;
        if (gap < 2.5) score += (2.5 - gap) * cost * (1.2 - dz / 62);
      }
      for (const b of fixed) avoid(b.x, b.z, b.w, b.d, 16);
      for (const m of machines)
        avoid(
          m.x,
          m.z,
          m.kind === "press" ? 14 : 7,
          9,
          m.kind === "press" && m.B.translation().y > 6 ? 2 : 14,
        );
      for (const b of near)
        avoid(b.p.x, b.p.z, b.w, b.d, b.kind === "car" ? 4 : 2);
      for (const c of cranes) if (c.power > 0) avoid(c.p.x, c.z, 14, 14, 1.4);
      if (score < best) {
        best = score;
        o.aim = x;
      }
    }
    if (p.z + finish < 25) o.aim = limit(o.aim, 5);
  }
  function step(input) {
    time += dt;
    stepId++;
    cranesAt(time);
    for (const m of machines)
      if (m.kind === "press")
        m.B.setNextKinematicTranslation(
          V(
            m.x,
            1.28 + 8.2 * (0.5 + 0.5 * cos(time * 1.26 + m.phase)) ** 1.6,
            m.z,
          ),
        );
      else
        m.B.setNextKinematicRotation(
          new Quaternion().setFromAxisAngle(axis, m.sign * time * 2.35),
        );
    for (const o of metal) {
      o.p = o.B.translation();
      if (o.out || o.finish) continue;
      for (const c of cranes) field(o, c);
    }
    for (const o of cars) {
      const { B, p } = o;
      if (o.out || o.finish) continue;
      const u = B.linvel(),
        manual = input && o.i === 0;
      if (p.z < -finish && abs(p.x) < 8.5) {
        o.finish = time;
        B.setLinearDamping(2);
        continue;
      }
      if (p.z < o.best - 2) {
        o.best = p.z;
        o.last = time;
      }
      o.lift = max(o.lift, p.y - 0.75);
      if (o.prev) {
        const hit = hypot(u.x - o.prev.x, u.y - o.prev.y, u.z - o.prev.z);
        if (hit > 5) o.health -= 0.21 * (hit - 4) ** 2;
      }
      o.prev = u;
      for (const m of machines)
        if (
          abs(m.z - p.z) < 4.6 &&
          abs(m.x - p.x) < (m.kind === "press" ? 7 : 2.9) &&
          p.y < 3
        )
          o.health -=
            dt *
            (m.kind === "rotor" ? 85 : m.B.translation().y < 2.9 ? 165 : 0);
      if (o.health <= 0 || time - o.last > 27 || p.y < -3) {
        o.out = true;
        continue;
      }
      if (stepId % 12 === o.i) plan(o);
      if (p.y > 1.17) continue;
      const up = V(0, 1, 0).applyQuaternion(B.rotation());
      if (up.y < 0.48) {
        B.applyTorqueImpulse(V(-up.z * 72, 0, up.x * 72), true);
        continue;
      }
      const dx = manual ? input.turn * 10 : o.aim - p.x,
        goal = manual
          ? input.gas * 23
          : time - o.last > 3 && (time - o.last) % 4 < 1.7
            ? -6
            : o.speed - min(abs(dx) * 0.4, 7),
        f = V(0, 0, -1).applyQuaternion(B.rotation());
      B.applyImpulse(
        V(
          limit(dx * 3 - u.x * 2.8, 12),
          0,
          limit((-goal - u.z) * 3, 10),
        ).multiplyScalar(dt * o.mass),
        true,
      );
      B.applyTorqueImpulse(
        V(
          0,
          (f.x - limit(dx * 0.064, 0.62)) * 23000 - B.angvel().y * 7200,
          0,
        ).multiplyScalar(dt),
        true,
      );
    }
    world.step();
  }
  return {
    reverse(i) {
      cranes[i].reverseUntil = time + 1.2;
    },
    metal,
    cars,
    cranes,
    machines,
    fixed,
    step,
    world,
    get time() {
      return time;
    },
  };
}
