import { district } from "./salvage.js";
import { workings } from "./workings.js";
import R from "@dimforge/rapier3d-compat";
import { Vector3, Quaternion } from "three";
import { createRng } from "./rock2/SpatialNoise3D.js";
export const V = (...a) => new Vector3(...a),
  finish = 936,
  dt = 1 / 60;
const { sin, cos, abs, min, max, PI, hypot } = Math,
  limit = (a, m) => max(-m, min(m, a)),
  axis = V(0, 0, 1);
export async function yard(seed, theme = "") {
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
  function obstacle(x, y, z, w, h, d, kind, yaw = 0) {
    const body = collider(ground, w, h, d, 0, x, y, z);
    if (yaw) {
      body.setRotationWrtParent(
        new Quaternion().setFromAxisAngle(V(0, 1, 0), yaw),
      );
      // Planner operates on conservative world-space footprints.
      const c = abs(cos(yaw)),
        s = abs(sin(yaw));
      [w, d] = [w * c + d * s, d * c + w * s];
    }
    fixed.push({ x, y, z, w, h, d, kind });
  }
  const city = theme ? null : district(seed, obstacle);
  for (const site of city?.sites ?? [])
    if (site.ramp) {
      const angle = 0.173,
        q = new Quaternion().setFromAxisAngle(V(0, 0, 1), angle);
      for (const sign of [-1, 0, 1]) {
        const local = V(0, sign ? 2.4 : -0.11, sign * 3.05).applyQuaternion(q);
        collider(
          ground,
          32,
          sign ? 4.8 : 0.22,
          sign ? 0.32 : 6,
          0,
          site.x + local.x,
          2.74 + local.y,
          site.z + local.z,
        ).setRotationWrtParent(q);
      }
    }
  collider(ground, theme ? 230 : 780, 2, 1180, 0, 0, -1, -450);
  for (const side of [-1, 1]) {
    obstacle(side * (theme ? 94 : 369), 3, -450, 2, 6, 1040, "wall");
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
  if (!theme)
    for (let i = 0; i < 10; i++) {
      const z = -42.5 - i * 85 + r() * 6,
        centre = city.route(z),
        side = i % 2 ? 1 : -1,
        period = 11 + r() * 6,
        phase = i === 0 ? 0.135 : r(),
        span = 29 + r() * 9;
      const B = kin(0, 35, z);
      world.createCollider(R.ColliderDesc.cylinder(1, 4.5), B);
      const crane = { centre, z, B, period, phase, span, side, i, power: 0 };
      cranes.push(crane);
      for (const a of [-1, 1]) {
        if (a === side) obstacle(centre + 46 * a, 12, z, 8, 24, 8, "pier");
        for (let k = 0; k < 4; k++)
          for (let j = 0; j < 4 - k; j++)
            for (let b = 0; b < 2; b++) {
              const x = centre + a * span + (j - (3 - k) / 2) * 4.64;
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
            centre + a * (6 + r() * 14),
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
      const X = centre - side * 66,
        Z = z - 9;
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
  const towers = [],
    drops = [];
  function lock(o) {
    o.B.setBodyType(R.RigidBodyType.Fixed, true);
    return o;
  }
  function release(o) {
    o.B.setBodyType(R.RigidBodyType.Dynamic, true);
    o.B.wakeUp();
  }
  const pit =
    theme === "mine"
      ? workings({
          wall(x, z, angle) {
            collider(ground, 3.6, 5.6, 1.2, 0, x, 2.8, z).setRotation(
              new Quaternion().setFromAxisAngle(V(0, 1, 0), angle),
            );
          },
          r,
          V,
          world,
          obstacle,
          dynamic,
          lock,
          release,
          cars,
          metal,
        })
      : null;
  if (!pit)
    for (let i = 0; i < 20; i++) {
      const side = i % 2 ? 1 : -1,
        z = -12 - i * 46,
        x =
          (city?.route(z) ?? 0) +
          side * (theme ? 14 + r() * 15 : 22 + r() * 17);
      if (theme) {
        for (const sign of [-1, 1]) {
          obstacle(sign * 46, 10, z, 22, 20, 47, "bank");
          if (theme === "candy" && i % 9 >= 4) {
            for (let k = 0; k < 10; k++)
              obstacle(
                sign * (9 + r() * 24),
                4,
                z + 6 - k * 4,
                1.6,
                8,
                1.6,
                "sweet",
              );
            continue;
          }
          obstacle(sign * (18 + r() * 10), 5, z, 10, 10, 11, "house");
          for (let k = 0; k < 5; k++)
            obstacle(
              sign * (13 + r() * 21),
              4,
              z - 10 - k * 6,
              1.6,
              8,
              1.6,
              "sweet",
            );
        }
        obstacle((r() - 0.5) * 21, 2, z - 17, 4, 4, 4, "gum");
      } else {
        const legs = [],
          rooms = [];
        for (const a of [-1, 1])
          for (const b of [-1, 1])
            legs.push(
              lock(
                dynamic(x + 3.6 * a, 4, z + 3 * b, 0.56, 8, 0.56, 340, "leg"),
              ),
            );
        for (let k = 0, n = 3 + Math.floor(r() * 4); k < n; k++)
          rooms.push(
            lock(
              dynamic(
                x + r() - 0.5,
                9.65 + k * 3.3,
                z,
                9,
                3.3,
                8,
                2600,
                "room",
              ),
            ),
          );
        for (const l of legs) {
          const o = lock(
            dynamic(l.base.x, 6, l.base.z, 0.56, 4, 0.56, 170, "leg"),
          );
          o.B.setEnabled(false);
          o.half = true;
          l.top = o;
        }
        towers.push({ legs, rooms });
        obstacle(city.route(z) - side * 42, 2.5, z - 3, 5, 5, 14, "jet");
      }
      for (let k = 0; k < 5; k++) {
        const h = theme ? 2 : 1.1,
          X = (theme ? side * 9 : city.route(z) + side * 7) + (k - 2) * 3,
          Z = z - 11;
        const o = lock(
          dynamic(X, 27, Z, 2, h, 2, 450, theme ? "dropgum" : "junk"),
        );
        o.at = (i * 46 + 18) / 17 + r() * 4;
        o.B.setEnabled(false);
        drops.push(o);
      }
    }
  function snap(l) {
    if (!l.B.isFixed()) return;
    l.half = true;
    l.shape.setHalfExtents(V(0.28, 2, 0.28));
    l.shape.setMass(170);
    l.B.setTranslation(V(l.base.x, 2, l.base.z), true);
    release(l);
    l.top.B.setEnabled(true);
    release(l.top);
    l.B.setLinvel(V(3, 0, -14), true);
    l.top.B.setLinvel(V(-6, 0, 5), true);
    l.top.B.setAngvel(V(3, 0, 2), true);
    l.B.applyImpulseAtPoint(V(450, 0, -1800), V(l.base.x, 1, l.base.z), true);
  }
  function damage() {
    for (const o of drops)
      if (time >= o.at) {
        o.at = Infinity;
        o.B.setEnabled(true);
        release(o);
        o.B.setAngvel(V(1, 0.5, 2), true);
      }
    for (const t of towers) {
      if (t.down) continue;
      for (const l of t.legs)
        if (l.B.isFixed())
          world.contactPairsWith(l.shape, (c) => {
            const b = c.parent();
            if (!b.isDynamic()) return;
            world.contactPair(l.shape, c, (m) => {
              for (let j = 0; j < m.numContacts(); j++)
                if (m.contactImpulse(j) > 950) l.hit = true;
            });
          });
      for (const l of t.legs) if (l.hit) snap(l);
      if (t.legs.filter((l) => l.hit).length >= 2) {
        t.down = true;
        t.legs.forEach(snap);
        t.rooms.forEach(release);
        t.rooms.at(-1).B.applyImpulse(V(8500, 0, 2200), true);
      }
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
      const x = c.centre + c.side * c.span * cos(k),
        y = 6.6 + 14 * sin(k) ** 2,
        z = c.z + 10 * sin(2 * k);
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
      if (t && c.power <= 0 && c.grip) {
        world.removeImpulseJoint(c.grip, true);
        c.grip = null;
        c.load = null;
        c.dumps = (c.dumps || 0) + 1;
      }
      if (t && c.power > 0.15 && !c.grip && y < 10) {
        let best = 10,
          item;
        for (const o of metal) {
          if (o.kind !== "wreck") continue;
          const a = o.B.translation(),
            dist = hypot(a.x - x, a.z - z, a.y - y + 2);
          if (dist < best) {
            best = dist;
            item = o;
          }
        }
        if (item) {
          c.load = item;
          c.grip = world.createImpulseJoint(
            R.JointData.rope(1.65, V(0, -1, 0), V(0, 0, 0)),
            c.B,
            item.B,
            true,
          );
          c.grip.setContactsEnabled(false);
        }
      }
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
      weight = max(0, 1 - (d / (o.kind === "car" ? 25 : 29)) ** 2);
    if (!weight) return;
    const force =
        (c.power * weight * (o.kind === "car" ? 15.6 : 25.8)) / max(3, d),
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
        (b) => b !== o && b.p.y < 5 && p.z - b.p.z > -3 && p.z - b.p.z < 50,
      );
    const goal = city ? city.route(p.z - 10) + o.base.x * 0.47 : 0;
    const nearby = city
      ? fixed.filter((b) => b.z < p.z + 9 && b.z > p.z - 54 && b.kind !== "cap")
      : fixed;
    for (
      let x = city ? Math.round(goal) - 24 : -40;
      x <= (city ? goal + 24 : 40);
      x += 2
    ) {
      let score =
        (city ? 0.14 : 0.41) * abs(x - p.x) +
        (city ? 1.9 * abs(x - goal) : 0) +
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
      for (const b of nearby)
        if (b.kind !== "cap") avoid(b.x, b.z, b.w, b.d, 16);
      if (pit)
        for (const b of pit.bays)
          if (b.start && b.pieces.length) avoid(b.x, b.z, 13, 9, 8);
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
    pit?.tick(time);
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
      if (!o.B.isDynamic() || o.out || o.finish) continue;
      for (const c of cranes) field(o, c);
    }
    for (const o of cars) {
      const { B, p } = o;
      if (!o.B.isDynamic() || o.out || o.finish) continue;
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
        if (hit > 5) o.health -= (city ? 0.095 : 0.21) * (hit - 4) ** 2;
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
      if (o.health <= 0 || (!manual && time - o.last > 27) || p.y < -3) {
        o.out = true;
        continue;
      }
      if (stepId % 12 === o.i) plan(o);
      const ramp =
        manual &&
        city &&
        city.sites.find(
          (b) => b.ramp && abs(p.x - b.x) < 16 && abs(p.z - b.z) < 3.1,
        );
      if (p.y > (ramp ? 4.15 + (p.x - ramp.x) * 0.175 : city ? 2.9 : 1.17))
        continue;
      const up = V(0, 1, 0).applyQuaternion(B.rotation());
      if (city)
        B.applyTorqueImpulse(
          V(-up.z * 360 - B.angvel().x * 65, 0, up.x * 360 - B.angvel().z * 65),
          true,
        );
      if (up.y < 0.48) {
        B.applyTorqueImpulse(V(-up.z * 72, 0, up.x * 72), true);
        continue;
      }
      if (city && manual) {
        const forward = V(0, 0, -1).applyQuaternion(B.rotation());
        forward.y = 0;
        forward.normalize();
        const accel = forward
          .multiplyScalar(input.gas * 22)
          .sub(V(u.x, 0, u.z))
          .multiplyScalar(3)
          .clampLength(0, 17);
        B.applyImpulse(accel.multiplyScalar(dt * o.mass), true);
        B.applyTorqueImpulse(
          V(0, (-input.turn * 1.48 - B.angvel().y) * 7800 * dt, 0),
          true,
        );
        continue;
      }
      const dx = manual
          ? input.turn * 10
          : city
            ? city.route(p.z - 9) +
              o.base.x * 0.43 -
              p.x +
              limit(o.aim - (city.route(p.z - 10) + o.base.x * 0.47), 4) * 0.28
            : o.aim - p.x,
        goal = manual
          ? input.gas * 23
          : time - o.last > 3 && (time - o.last) % 4 < 1.7
            ? -6
            : city
              ? max(5, o.speed - min(12, abs(dx) * 0.66))
              : o.speed - min(abs(dx) * 0.4, 7),
        f = V(0, 0, -1).applyQuaternion(B.rotation());
      B.applyImpulse(
        V(
          limit(city ? dx * 5 - u.x * 3.5 : dx * 3 - u.x * 2.8, city ? 29 : 12),
          0,
          limit((-goal - u.z) * 3, city ? 18 : 10),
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
    damage();
  }
  return {
    city,
    pit,
    towers,
    drops,
    reverse(i) {
      if (theme) return;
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
