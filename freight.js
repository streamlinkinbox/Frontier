import { wash } from "./deckwash.js";
import R from "@dimforge/rapier3d-compat";
import { Vector3 as V, Quaternion, Euler } from "three";
import { createRng } from "./rock2/SpatialNoise3D.js";
export const dt = 1 / 60,
  v = (...a) => new V(...a),
  end = -118;
const { sin, cos, abs, min, max } = Math,
  clamp = (x, n) => min(n, max(-n, x));
// Wave components shared with the ocean mesh, in metres and seconds.
export const sea = [
  [0.051, 0.013, 3.8, 0.74],
  [-0.016, 0.023, 3.4, 0.53],
  [0.083, -0.047, 1.26, 1.08],
  [0.12, 0.19, 0.54, 1.47],
  [0.42, -0.26, 0.23, 2.24],
];
export function swell(x, z, t) {
  let h = 0;
  for (const [a, b, c, d] of sea) h += sin(x * a + z * b + t * d) * c;
  return h;
}
export async function freight(seed) {
  await R.init();
  const world = new R.World(v(0, -9.81, 0)),
    rng = createRng(seed).float,
    ship = world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased()),
    boxes = [],
    cars = [],
    cargo = [],
    pods = [],
    phase = rng() * 60;
  world.timestep = dt;
  world.numSolverIterations = 7;
  const pos = v(),
    q = new Quaternion(),
    inv = q.clone();
  let time = 0,
    roll = 0,
    pitch = 0,
    yaw = 0;
  function collider(b, x, y, z, w, h, d, mass = 0, f = 0.22) {
    const desc = R.ColliderDesc.cuboid(w / 2, h / 2, d / 2)
      .setTranslation(x, y, z)
      .setFriction(f);
    if (mass) desc.setMass(mass);
    return world.createCollider(desc, b);
  }
  function fixed(x, y, z, w, h, d, type) {
    collider(ship, x, y, z, w, h, d, 0, type === "deck" ? 0.066 : 0.22);
    boxes.push({ x, y, z, w, h, d, type });
  }
  function dynamic(x, y, z) {
    return world.createRigidBody(
      R.RigidBodyDesc.dynamic()
        .setTranslation(x, y, z)
        .setCcdEnabled(true)
        .setAngularDamping(0.41),
    );
  }
  fixed(0, -0.6, 0, 52, 1.2, 280, "deck");
  fixed(0, 6, 131, 44, 12, 15, "bridge");
  for (const side of [-1, 1]) {
    fixed(side * 25.8, 0.62, 0, 0.42, 1.24, 280, "rail");
    for (let i = 0; i < 17; i++) {
      let z = 111 - i * 13;
      for (let k = 0; k < 1 + Math.floor(rng() * 3); k++)
        fixed(side * 23, 1.35 + k * 2.7, z, 3.4, 2.7, 12.4, "stack");
    }
    for (const z of [81, 0, -81]) fixed(side * 19.8, 6, z, 1.65, 12, 3, "leg");
    fixed(side * 16, 1.1, end, 20, 2.2, 1, "gate");
  }
  for (let i = 0; i < 13; i++) {
    const side = i % 2 ? 1 : -1,
      z = 94 - i * 16,
      x = side * (7 + rng() * 8),
      B = dynamic(x, 1.68, z),
      w = 3.5,
      h = 3.24,
      d = 7.3;
    // Open-sided freight cage. A hinged full-height panel is restrained by a breakable latch.
    for (const a of [-1, 1]) {
      collider(B, 0, a * 1.53, 0, w, 0.18, d, 560, 0.025);
      collider(B, 0, 0, a * 3.57, w, h, 0.16, 210);
    }
    collider(B, side * 1.67, 0, 0, 0.16, h, d, 380);
    const lid = dynamic(x - side * 1.72, 1.68, z);
    collider(lid, 0, 0, 0, 0.14, 3.02, 7.01, 184);
    const hinge = world.createImpulseJoint(
      R.JointData.revolute(
        v(-side * 1.72, -1.51, 0),
        v(0, -1.51, 0),
        v(0, 0, 1),
      ),
      B,
      lid,
      true,
    );
    hinge.setContactsEnabled(false);
    const latch = world.createImpulseJoint(
      R.JointData.rope(0.035, v(-side * 1.72, 1.48, 0), v(0, 1.48, 0)),
      B,
      lid,
      true,
    );
    const pod = {
      B,
      lid,
      latch,
      side,
      x,
      z,
      w,
      h,
      d,
      kind: "cage",
      threshold: 0.027 + rng() * 0.34,
      load: 0,
      open: false,
      items: [],
    };
    cargo.push(pod);
    pods.push(pod);
    for (let a = 0; a < 5; a++) {
      const barrel = (a + i) % 3 === 0,
        U = dynamic(x - side * 0.84, 2.05, z + (a - 2) * 1.32);
      if (barrel)
        world.createCollider(
          R.ColliderDesc.cylinder(0.77, 0.56).setMass(240).setFriction(0.055),
          U,
        );
      else collider(U, 0, 0, 0, 1.17, 1.22, 1.18, 320, 0.055);
      const item = { B: U, kind: barrel ? "drum" : "crate", w: 1.16, d: 1.18 };
      cargo.push(item);
      pod.items.push(item);
    }
    if (i % 3 === 1) fixed(-side * 13, 1.35, z, 3.4, 2.7, 12, "stack");
  }
  for (let i = 0; i < 5; i++) {
    let B = dynamic((i - 2) * 4, 0.84, 111 + (i % 2) * 5);
    collider(B, 0, 0, 0, 2, 1.44, 4.2, 1520, 0.09);
    B.setAngularDamping(3);
    cars.push({
      B,
      i,
      speed: 8.5 + rng() * 3,
      lane: (i - 2) * 4,
      aim: (i - 2) * 4,
      brake: false,
      p: v(),
      last: 0,
    });
  }
  // Unlashed lumber consignments staggered between container rows.
  for (let i = 0; i < 7; i++) {
    const z = 86 - 32 * i,
      side = i % 2 ? 1 : -1;
    fixed(side * 15, 1.35, z, 12, 2.7, 3.4, "cross");
    const center = side * (rng() * 6 - 1);
    for (let j = -1; j <= 1; j++) {
      const B = dynamic(center + 4.5 * j, 0.72, z);
      collider(B, 0, 0, 0, 3.65, 1.28, 1.26, 1750, 0.046);
      cargo.push({ B, kind: "pallet", w: 3.65, d: 1.26 });
      if (j === 0)
        for (let k = -1; k <= 1; k++) {
          const U = dynamic(center + 1.24 * k, 2.04, z);
          collider(U, 0, 0, 0, 1.17, 1.22, 1.18, 405, 0.09);
          cargo.push({ B: U, kind: "crate", w: 1.17, d: 1.18 });
        }
    }
  }
  const cranes = [],
    barriers = [];
  function container(x, y, z, mass, grip) {
    const B = dynamic(x, y, z);
    const shell = mass - 170;
    collider(B, 0, -1.22, 0, 6.06, 0.15, 2.44, shell * 0.4, grip);
    collider(B, 0, 1.245, 0, 6.06, 0.1, 2.44, shell * 0.15, grip);
    for (const side of [-1, 1])
      collider(B, 0, 0, side * 1.17, 6.06, 2.34, 0.1, shell * 0.18, grip);
    collider(B, -2.975, 0, 0, 0.11, 2.34, 2.24, shell * 0.09, grip);
    const o = { B, kind: "container", w: 6.06, d: 2.44, x, z };
    o.leaves = [-1, 1].map((side) => ({
      side,
      angle: 0,
      lock: collider(B, 2.94, 0, side * 0.555, 0.1, 2.28, 1.1, 85, grip),
    }));
    cargo.push(o);
    return o;
  }
  // Replace each locked panel with a hinged body, inheriting motion at its centre.
  function unlock(o) {
    if (o && !o.opening) o.opening = time + 0.01;
  }
  function doors(o) {
    const B = o.B,
      rot = B.rotation(),
      vel = B.linvel();
    if (o.lines && o.dropped && o.fall < -4 && vel.y - o.fall > 3) unlock(o);
    if (o.push && o.previous && o.previous.distanceTo(vel) > 3.5) unlock(o);
    if (o.push) (o.previous ??= v()).copy(vel);
    o.fall = vel.y;
    if (!o.opening) return;
    for (const leaf of o.leaves) {
      const { side } = leaf;
      if (!leaf.body) {
        if (time < o.opening + (side > 0 ? 0.36 : 0)) continue;
        const p = v(2.94, 0, side * 0.555)
          .applyQuaternion(rot)
          .add(B.translation());
        const D = (leaf.body = dynamic(p.x, p.y, p.z));
        D.setRotation(rot, true);
        D.setLinvel(B.velocityAtPoint(p), true);
        D.setAngvel(B.angvel(), true);
        world.removeCollider(leaf.lock, true);
        collider(D, 0, 0, 0, 0.1, 2.28, 1.1, 85, 0.34);
        const hinge = world.createImpulseJoint(
          R.JointData.revolute(
            v(2.94, 0, side * 1.11),
            v(0, 0, side * 0.555),
            v(0, 1, 0),
          ),
          B,
          D,
          true,
        );
        hinge.setContactsEnabled(false);
        hinge.setLimits(side > 0 ? -3 : 0, side > 0 ? 0 : 3);
        D.applyImpulseAtPoint(
          v(92, 0, 0).applyQuaternion(rot),
          v(0, 0, -side * 0.47)
            .applyQuaternion(rot)
            .add(p),
          true,
        );
      }
      const rel = new Quaternion()
        .copy(rot)
        .invert()
        .multiply(new Quaternion().copy(leaf.body.rotation()));
      leaf.angle = Math.atan2(2 * rel.w * rel.y, 1 - 2 * rel.y * rel.y);
    }
  }
  const lashings = [];
  function secure(base, top) {
    for (const side of [-1, 1])
      for (const sign of [-1, 1]) {
        const a = v(sign * 2.94, -1.2, side * 1.24),
          b = v(-sign * 2.94, 1.2, side * 1.24),
          length = Math.hypot(5.88, 5.01);
        const joint = world.createImpulseJoint(
          R.JointData.rope(length + 0.025, a, b),
          base.B,
          top.B,
          true,
        );
        joint.setContactsEnabled(true);
        lashings.push({
          base,
          top,
          a,
          b,
          length,
          joint,
          wear: 0,
          limit: 0.045 + 0.09 * abs(sin(seed + lashings.length)),
        });
      }
    return top;
  }
  // Two nearly beam-wide rows. Empty boxes can skid under sustained tyre force.
  for (const z of [38, -58])
    for (let i = -3; i <= 3; i++) {
      const x = i * 6.075;
      const o = container(x, 1.31, z, 1780, 0.22);
      o.push = true;
      barriers.push(o);
      if (i === 0 || i === (z > 0 ? 1 : -1)) {
        const mid = secure(o, container(x, 3.92, z, 2020, 0.39));
        if (!i) secure(mid, container(x, 6.53, z, 2020, 0.39));
      }
    }
  for (const [i, z] of [81, 0, -81].entries()) {
    const x = (rng() - 0.5) * 13,
      o = container(x, 7.65, z, 2980, 0.19);
    o.lines = [];
    o.dropAt = 0.8 + rng() * (8 + i * 13);
    for (const a of [-1, 1])
      for (const b of [-1, 1]) {
        const anchor = v(x + a * 1.27, 11.22, z + b * 0.91),
          corner = v(a * 2.91, 1.31, b * 1.1);
        const len = anchor.distanceTo(corner.clone().add(v(x, 7.65, z)));
        const joint = world.createImpulseJoint(
          R.JointData.rope(len, anchor, corner),
          ship,
          o.B,
          true,
        );
        joint.setContactsEnabled(true);
        o.lines.push({ anchor, corner, joint });
      }
    // Cylindrical freight stowed athwart the long axis rolls towards the doors.
    for (let k = 0; k < 4; k++) {
      const B = dynamic(x + 2.25 - k * 1.27, 7.08, z),
        radius = [0.49, 0.55, 0.46][i];
      B.setRotation(
        new Quaternion().setFromAxisAngle(v(1, 0, 0), Math.PI / 2),
        true,
      );
      world.createCollider(
        R.ColliderDesc.cylinder(0.94, radius)
          .setMass([146, 325, 112][i])
          .setFriction(0.26),
        B,
      );
      cargo.push({
        B,
        parent: o,
        kind: ["pipe", "coil", "reel"][i],
        radius,
        w: radius * 2,
        d: 1.88,
      });
    }
    cranes.push(o);
  }
  function release(o) {
    if (!o || o.dropped) return;
    for (const l of o.lines) world.removeImpulseJoint(l.joint, true);
    o.dropped = true;
    o.B.wakeUp();
  }
  for (const c of cars) c.health = 100;
  function local(B) {
    return v().copy(B.translation()).sub(pos).applyQuaternion(inv);
  }
  const water = wash(boxes),
    velocity = [0, 0, 0, 0],
    state = [0, 0, 0, 0];
  function damp(i, goal, freq) {
    velocity[i] +=
      dt * (freq * freq * (goal - state[i]) - 1.65 * freq * velocity[i]);
    state[i] += velocity[i] * dt;
    return state[i];
  }
  const probe = v();
  function height(x, z) {
    probe.set(x, 0, z).applyQuaternion(q).add(pos);
    return swell(probe.x, probe.z, time + phase);
  }
  function update() {
    // Fit average height, longitudinal slope and transverse slope to the hull footprint.
    let lift = 0,
      bank = 0,
      trim = 0,
      twist = 0;
    for (let i = -6; i <= 6; i++) {
      const z = i * 20,
        left = height(-23, z),
        right = height(23, z),
        mid = (left + right + height(0, z)) / 3;
      lift += mid;
      bank += right - left;
      trim += mid * z;
      twist += (right - left) * i;
    }
    roll = damp(0, 0.165 * Math.tanh(bank / (13 * 46 * 0.094)), 1.48);
    pitch = damp(1, -0.029 * Math.tanh(trim / (72800 * 0.021)), 1.17);
    yaw = damp(2, 0.043 * Math.tanh(twist / 174), 0.84);
    const heave = damp(3, lift / 13, 1.31);
    ship.setNextKinematicRotation(
      new Quaternion().setFromEuler(new Euler(pitch, yaw, roll, "YXZ")),
    );
    ship.setNextKinematicTranslation(v(-roll * 6, heave, 0));
    if (stepId % 2 === 0)
      water.step(
        dt * 2,
        roll,
        pitch,
        (x, z) => {
          const wave = height(x, z);
          return (
            wave +
            Math.max(0, wave) * (1.48 + 0.42 * Math.min(time / 35, 1)) -
            10 -
            probe.y
          );
        },
        cargo,
      );
  }
  let stepId = 0;
  function step(input = null) {
    time += dt;
    stepId++;
    update();
    pos.copy(ship.translation());
    q.copy(ship.rotation());
    inv.copy(q).invert();
    for (const o of cranes) if (time >= o.dropAt) release(o);
    for (const l of lashings) {
      if (l.broken) continue;
      const anchor = (o, p) =>
        p.clone().applyQuaternion(o.B.rotation()).add(o.B.translation());
      const strain =
        anchor(l.base, l.a).distanceTo(anchor(l.top, l.b)) - l.length;
      l.wear += dt * max(0, strain - 0.013) * (1 + abs(roll) * 15);
      if (l.wear > l.limit || strain > 0.19) {
        world.removeImpulseJoint(l.joint, true);
        l.broken = true;
      }
    }
    const threats = [];
    for (const o of cargo) {
      if (o.leaves) doors(o);
      o.p = local(o.B);
      if (o.parent && !o.released) {
        const relative = v()
          .copy(o.B.translation())
          .sub(o.parent.B.translation())
          .applyQuaternion(
            new Quaternion().copy(o.parent.B.rotation()).invert(),
          );
        if (relative.x > 3.35) o.released = true;
        else continue;
      }
      if (o.p.y > 0 && o.p.y < 1.55) {
        const { x, z } = o.p,
          H = water.sample(x, z);
        if (H > 0.035) {
          const a = water.index(x, z),
            k = dt * min(o.B.mass(), 550) * H;
          o.B.applyImpulse(
            v(
              clamp(water.dx[a] * 62, 4),
              o.kind === "crate" ? 6 : 1,
              clamp(water.dz[a] * 62, 4),
            )
              .multiplyScalar(k)
              .applyQuaternion(q),
            true,
          );
        }
      }
      if (!o.push && o.p.y > -1 && o.p.y < 5) threats.push(o);
    }
    for (const b of boxes)
      if (b.type === "cross" || (b.type === "stack" && abs(b.x) < 18))
        threats.push({ p: b, w: b.w, d: b.d });
    for (const o of pods) {
      if (!o.open) {
        const tilt = o.side * v(0, 1, 0).applyQuaternion(o.B.rotation()).x;
        const shift = abs(o.p.x - o.x);
        o.load += dt * max(0, -tilt + 0.024 * shift - 0.035);
        if (o.load > o.threshold) {
          world.removeImpulseJoint(o.latch, true);
          o.open = true;
          o.lid.applyImpulse(
            v(-o.side * 270, 0, 0).applyQuaternion(o.B.rotation()),
            true,
          );
        }
      } else {
        const iq = new Quaternion().copy(o.B.rotation()).invert();
        for (const item of o.items)
          if (
            abs(
              v()
                .copy(item.B.translation())
                .sub(o.B.translation())
                .applyQuaternion(iq).x,
            ) > 2.2
          )
            item.released = true;
      }
    }
    for (const c of cars) c.p = local(c.B);
    for (const c of cars) {
      let { p, B } = c;
      if (c.out) continue;
      if (p.y < -2 || abs(p.x) > 27) {
        c.out = true;
        continue;
      }
      if (!c.finish && p.z < end && abs(p.x) < 6) c.finish = time;
      const u = v()
          .copy(B.linvel())
          .sub(ship.velocityAtPoint(B.translation()))
          .applyQuaternion(inv),
        manual = c.i === 0 && input;
      if (!c.finish && c.prev) {
        const shock = Math.hypot(u.x - c.prev.x, u.z - c.prev.z);
        if (shock > 2.1) {
          c.health = max(0, c.health - 1.05 * (shock - 1.5) ** 2);
          if (!c.health) {
            c.out = true;
            continue;
          }
        }
      }
      c.prev = u;
      if (stepId % 9 === c.i) {
        let best = Infinity;
        for (let x = -17; x <= 17; x++) {
          let cost =
            abs(x - c.aim) * 0.26 +
            abs(x - p.x) * 0.53 +
            abs(x - c.lane) * 0.12 +
            abs(x) * max(0, 1 - (p.z - end) / 55) * 2.2;
          for (const o of [...threats, ...cars]) {
            if (o === c) continue;
            const dz = p.z - o.p.z;
            if (dz < -3 || dz > 37) continue;
            const gap =
              abs(p.x + (x - p.x) * min(1, max(0.2, dz / 12)) - o.p.x) -
              (o.w ?? 2) * 0.5;
            if (gap < 2.4) cost += (2.4 - gap) * (1.4 - dz / 36) * 5;
          }
          if (cost < best) {
            best = cost;
            c.aim = x;
          }
        }
        if (p.z < end + 19) c.aim = clamp(c.aim, 4);
        if (abs(u.z) > 2) c.last = time;
      }
      const onDeck =
        p.y < 1.15 &&
        p.y > -0.15 &&
        v(0, 1, 0).applyQuaternion(B.rotation()).applyQuaternion(inv).y > 0.45;
      if (!onDeck) continue;
      const back = time - c.last > 2.3 && time - c.last < 3.8;
      if (time - c.last >= 3.8) c.last = time;
      const dx = manual ? input.turn * 7 : c.aim - p.x,
        speed = c.finish
          ? 0
          : manual
            ? input.gas * 17
            : back
              ? -5
              : c.speed * (0.72 + 0.0028 * c.health) - min(5, abs(dx) * 0.65),
        heading = v(0, 0, -1)
          .applyQuaternion(B.rotation())
          .applyQuaternion(inv),
        spin = v().copy(B.angvel()).applyQuaternion(inv);
      const impulse = v(
        clamp(dx * 3 - u.x * 2, 8),
        0,
        clamp((-speed - u.z) * 2, manual && input.gas === 0 ? 7 : 5.8),
      )
        .multiplyScalar(
          1520 * dt * (1 - Math.min(0.48, water.sample(p.x, p.z) * 1.8)),
        )
        .applyQuaternion(q);
      B.applyImpulse(impulse, true);
      B.applyTorqueImpulse(
        v(
          0,
          dt * (18000 * (heading.x - clamp(dx * 0.095, 0.52)) - 6200 * spin.y),
          0,
        ).applyQuaternion(q),
        true,
      );
    }
    world.step();
    q.copy(ship.rotation());
    pos.copy(ship.translation());
    inv.copy(q).invert();
    for (const c of cars) {
      if (c.finish || c.out) continue;
      if (c.p.y > 0.62 && c.p.y < 1.1) {
        const U = c.B;
        const vel = U.linvel();
        if (vel.y < ship.velocityAtPoint(U.translation()).y + 0.5)
          U.applyImpulse(v(0, -1520 * dt * 3, 0).applyQuaternion(q), true);
      }
    }
  }
  return {
    world,
    cranes,
    barriers,
    lashings,
    unlock,
    release,
    water,
    step,
    cars,
    cargo,
    boxes,
    pods,
    ship,
    q,
    pos,
    phase,
    get time() {
      return time;
    },
    get angles() {
      return [roll, pitch, yaw];
    },
  };
}
