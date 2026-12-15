import { Vector3 as V } from "three";
import { createRng, clamp } from "./rock2/SpatialNoise3D.js";
export const finish = 720,
  cell = 0.625,
  nx = 385,
  nz = 1329,
  top = 50;
const { sin, cos, hypot, abs, max, min, exp } = Math;
export function simulation(seed, emit = () => {}) {
  const r = createRng(seed).float,
    heights = new Float32Array(nx * nz),
    burn = new Float32Array(nx * nz),
    rocks = [],
    debris = [];
  const car = {
    p: new V(),
    speed: 0,
    yaw: 0,
    health: 100,
    air: 0,
    vy: 0,
    time: 0,
    state: "ready",
    shock: 0,
  };
  const stats = { craters: 0, splits: 0, skids: 0, revision: 0 };
  function sample(data, x, z) {
    const i = clamp(x / cell + 192, 0, nx - 1.001),
      j = clamp((top - z) / cell, 0, nz - 1.001),
      a = Math.floor(i),
      b = Math.floor(j),
      k = b * nx + a,
      u = i - a,
      v = j - b;
    return (
      (data[k] * (1 - u) + data[k + 1] * u) * (1 - v) +
      (data[k + nx] * (1 - u) + data[k + nx + 1] * u) * v
    );
  }
  const height = (x, z) => sample(heights, x, z);
  // Only rebuild settled batches where new craters change the ground.
  const deposits = new Map(),
    dirty = new Set();
  const tile = (x) => Math.floor(x / 24);
  function settle(o) {
    const key = tile(o.p.x) + "," + tile(o.p.z);
    if (!deposits.has(key)) deposits.set(key, []);
    deposits
      .get(key)
      .push({
        x: o.p.x,
        z: o.p.z,
        size: o.size,
        angle: o.life,
        meteor: o.bounces === undefined,
      });
    dirty.add(key);
    o.dead = true;
  }
  function carve(p, size, drag = false) {
    const radius = max(1.18, size * 3.6),
      depth = min(3.3, radius * 0.29) * (drag ? 0.48 : 1),
      reach = Math.ceil((radius * 1.6) / cell),
      a = Math.round(p.x / cell) + 192,
      b = Math.round((top - p.z) / cell),
      phase = r() * 6;
    const original = height(p.x, p.z),
      base = drag ? 0 : Math.min(0.2, original);
    for (let j = max(0, b - reach); j <= min(nz - 1, b + reach); j++)
      for (let i = max(0, a - reach); i <= min(nx - 1, a + reach); i++) {
        const x = (i - 192) * cell - p.x,
          z = top - j * cell - p.z,
          t = Math.atan2(z, x),
          q =
            (hypot(x, z) / radius) *
            (1 + 0.046 * sin(7 * t + phase) + 0.028 * cos(t * 13));
        if (q > 1.6) continue;
        const k = j * nx + i,
          old = heights[k],
          rim = depth * 0.29 * exp(-((q - 1) ** 2) * 27) * (0.91 + r() * 0.23);
        heights[k] =
          q < 0.87
            ? max(-4.2, min(old, base - depth * (1 - q * q) + rim))
            : old < 0
              ? old
              : max(old, min(0.96, base + rim));
        burn[k] = max(burn[k], clamp((1.53 - q) * 1.42, 0, 1));
      }
    for (let i = tile(p.x - reach * cell); i <= tile(p.x + reach * cell); i++)
      for (
        let j = tile(p.z - reach * cell);
        j <= tile(p.z + reach * cell);
        j++
      ) {
        const key = i + "," + j;
        if (deposits.has(key)) dirty.add(key);
      }
    stats.revision++;
    if (!drag) stats.craters++;
  }
  function spawn(p, v, size, gen = 0) {
    const rock = { p, v, size, gen, life: 0, slide: 0, trail: 0 };
    rocks.push(rock);
    return rock;
  }
  function shower(x, z, kind = r()) {
    const shallow = kind < 0.13,
      size = 0.31 + 2.64 * r() ** 3,
      v = new V(
        shallow ? 44 + r() * 19 : 6 + r() * 14,
        shallow ? -12 : -49 - r() * 34,
        (r() - 0.5) * 12,
      ),
      time = shallow ? 1.35 : 1.9 + r() * 1.1;
    const p = new V(x, 0, z).addScaledVector(v, -time);
    p.y += 4.9 * time * time;
    spawn(p, v, size);
    if (kind > 0.85) {
      const t = time * 0.57,
        other = new V(-25, -44, 11);
      spawn(
        p.clone().addScaledVector(v.clone().sub(other), t),
        other,
        0.74 + size * 0.64,
      );
    }
  }
  function eject(p, s, v, n) {
    for (let i = 0; i < n; i++) {
      const a = r() * 6.283,
        k = (2 + r() * 14) * Math.sqrt(s);
      debris.push({
        p: p.clone(),
        v: new V(
          cos(a) * k + v.x * 0.19,
          k * (0.5 + r()),
          sin(a) * k + v.z * 0.19,
        ),
        size: (0.04 + r() ** 4 * 0.39) * Math.sqrt(s),
        life: 0,
        bounces: 0,
      });
    }
  }
  function split(a, b) {
    const p = a.p.clone().lerp(b.p, 0.5),
      ma = a.size ** 3,
      mb = b.size ** 3,
      v = a.v
        .clone()
        .multiplyScalar(ma)
        .addScaledVector(b.v, mb)
        .divideScalar(ma + mb),
      n = 4 + Math.floor(r() * 4),
      s = Math.cbrt(((ma + mb) * 0.85) / n);
    a.dead = b.dead = true;
    stats.splits++;
    for (let i = 0; i < n; i++) {
      const angle = (6.283 * i) / n;
      spawn(
        p.clone(),
        v
          .clone()
          .add(new V(cos(angle) * 16, (r() - 0.4) * 19, sin(angle) * 16)),
        s,
        1,
      );
    }
    emit("split", p, s * 2, v);
    eject(p, s, v, 12);
  }
  function damage(amount) {
    if (car.state !== "running") return;
    car.health = max(0, car.health - amount);
    car.shock = min(1, car.shock + amount * 0.05);
    if (!car.health) car.state = "wrecked";
  }
  function strike(o) {
    const { p, v, size: s } = o;
    p.y = height(p.x, p.z);
    carve(p, s);
    emit("impact", p, s, v);
    eject(p, s, v, Math.ceil(16 + s * 20));
    damage(max(0, 1 - car.p.distanceTo(p) / (3 + s * 5)) * (28 + s * 34));
    if (-v.y < hypot(v.x, v.z) * 0.68) {
      o.slide = 1;
      v.y = 0;
      v.multiplyScalar(0.68);
      stats.skids++;
    } else settle(o);
  }
  let next = 0,
    t = 0;
  function step(dt, input = {}, rain = true) {
    t += dt;
    next -= dt;
    car.shock *= exp(-dt * 4);
    if (rain && next <= 0 && rocks.length < 86) {
      next = 0.08 + r() * 0.17;
      const near = r() < 0.28;
      shower(
        clamp(car.p.x + (r() - 0.5) * (near ? 46 : 205), -102, 102),
        max(-755, car.p.z - 12 - r() * (near ? 115 : 290)),
      );
    }
    const count = rocks.length;
    for (let i = 0; i < count; i++) {
      const o = rocks[i];
      if (o.dead) continue;
      o.life += dt;
      const { p, v, size: s } = o;
      if (o.slide) {
        v.multiplyScalar(exp(-1.94 * dt));
        p.addScaledVector(v, dt);
        o.slide += dt;
        o.trail -= dt;
        if (o.trail <= 0) {
          o.trail = 0.045;
          carve(p, s, true);
          eject(p, s, v, 4);
          emit("skid", p, s, v);
        }
        p.y = height(p.x, p.z) + s * 0.42;
        if (p.distanceTo(car.p) < s + 1.15) damage(dt * 100);
        if (v.length() < 3) settle(o);
        continue;
      }
      // Continuous closest approach over this step prevents small, fast fragments tunnelling.
      if (!o.gen)
        for (let j = i + 1; j < count; j++) {
          const b = rocks[j];
          if (b.dead || b.slide || b.gen) continue;
          const dx = b.p.x - p.x,
            dy = b.p.y - p.y,
            dz = b.p.z - p.z,
            x = b.v.x - v.x,
            y = b.v.y - v.y,
            z = b.v.z - v.z;
          const u = clamp(
            -(dx * x + dy * y + dz * z) / (x * x + y * y + z * z + 0.00001),
            0,
            dt,
          );
          if (
            (dx + x * u) ** 2 + (dy + y * u) ** 2 + (dz + z * u) ** 2 <
            (s + b.size) ** 2
          ) {
            split(o, b);
            break;
          }
        }
      if (o.dead) continue;
      p.addScaledVector(v, dt);
      p.y -= 4.9 * dt * dt;
      v.y -= 9.8 * dt;
      o.trail -= dt;
      if (o.trail <= 0) {
        o.samples = (o.samples ?? 0) + 1;
        emit("trail", p, s, v, o.samples);
        o.trail = 0.014;
      }
      if (p.y <= height(p.x, p.z) + s * 0.44) strike(o);
    }
    for (let i = rocks.length - 1; i >= 0; i--)
      if (rocks[i].dead) rocks.splice(i, 1);
    for (let i = debris.length - 1; i >= 0; i--) {
      const o = debris[i];
      o.life += dt;
      o.v.y -= 17 * dt;
      o.p.addScaledVector(o.v, dt);
      const h = height(o.p.x, o.p.z) + o.size * 0.38;
      if (o.p.y < h) {
        o.p.y = h;
        o.v.multiplyScalar(0.49);
        o.v.y = abs(o.v.y) * 0.6;
        o.bounces++;
      }
      if (o.bounces > 4) {
        settle(o);
        debris.splice(i, 1);
      }
    }
    if (car.state !== "running") return;
    car.time += dt;
    const p = car.p;
    car.speed =
      clamp(car.speed + (input.gas || 0) * dt * 16, -10, 42) *
      exp(-dt * (input.brake ? 4 : input.gas ? 0.14 : 0.65));
    car.yaw = clamp(car.yaw + (input.steer || 0) * dt * 1.36, -1.48, 1.48);
    if (!input.steer) car.yaw *= exp(-dt * 1.75);
    p.x = clamp(p.x + sin(car.yaw) * car.speed * dt, -92, 92);
    p.z = min(12, p.z - cos(car.yaw) * car.speed * dt);
    const y = height(p.x, p.z);
    car.vy -= 24 * dt;
    p.y += car.vy * dt;
    if (p.y <= y) {
      if (car.vy < -7) damage((-car.vy - 7) * 1.45);
      car.vy = 0;
      p.y = y;
      car.speed *= exp(-dt * sample(burn, p.x, p.z) * 1.38);
    }
    if (p.z <= -finish && car.state === "running") car.state = "finished";
  }
  return {
    rocks,
    deposits,
    dirty,
    debris,
    car,
    stats,
    heights,
    burn,
    height,
    spawn,
    step,
    shower,
    get time() {
      return t;
    },
  };
}
