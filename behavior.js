import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
const V = (...v) => new T.Vector3(...v),
  pi = Math.PI;
export function laboratory(scene, ball, spider, restart) {
  const panel = document.createElement("details");
  panel.open = true;
  panel.style.cssText =
    "position:absolute;z-index:3;right:3%;top:19%;width:205px;padding:12px;background:#101c25ed;border:1px solid #73858d77;border-radius:8px;max-height:68vh;overflow:auto;letter-spacing:1px";
  panel.innerHTML = `<style>details summary{cursor:pointer;color:#ffd399}details label{display:block;margin-top:6px}details select,details button,details input{width:100%;margin-top:5px;accent-color:#ebac69}details select,details button{background:#233744;color:white;border:1px solid #52636b;border-radius:4px;padding:6px}details button{cursor:pointer;color:#ffd399}</style><summary>BEHAVIOUR LAB</summary><button id="frame">C · Track encounter</button><select aria-label="Playback speed" id="rate"><option value="1">Normal speed</option><option selected value=".45">Slow motion · 45%</option><option value=".2">Slow motion · 20%</option></select><label>Animation<select id="attack">${["Adaptive", "Pincer grab", "Four-leg grapple", "Pounce & pin", "Silk tether", "Overturn", "Web ambush", "Cocoon"].map((s, i) => `<option value="${i}">${s}</option>`).join("")}</select></label><label>Target<select id="objectType"><option>Ball</option><option>Bike</option><option>Car</option><option>Truck</option><option selected>Trail pickup</option></select></label>${[
    ["speed", 1, 16, 6],
    ["size", 65, 150, 100],
    ["mass", 1, 100, 38],
  ]
    .map(
      ([id, min, max, value]) =>
        `<label>${id.toUpperCase()} <output></output><input type=range id=${id} min=${min} max=${max} value=${value}></label>`,
    )
    .join("")}<button id="playMove">↻ Replay encounter</button>`;
  document.body.append(panel);
  const el = (id) => panel.querySelector("#" + id),
    type = () => el("objectType").selectedIndex,
    num = (id) => +el(id).value;
  function labels() {
    for (const input of panel.querySelectorAll("input"))
      input.previousElementSibling.value =
        input.value + { speed: " m/s", mass: " ×", size: "%" }[input.id];
  }
  labels();
  panel.oninput = labels;
  panel.addEventListener("change", (e) => e.target.blur());
  panel.onkeydown = (e) => e.stopPropagation();
  const bodies = [ball];
  for (let i = 1; i <= 4; i++) {
    const car = new T.Group();
    scene.add(car);
    bodies.push(car);
    function part(g, c, x, y, z) {
      const o = new T.Mesh(
        g,
        new T.MeshStandardMaterial({
          color: c,
          metalness: 0.36,
          roughness: 0.39,
        }),
      );
      o.position.set(x, y, z);
      o.castShadow = true;
      car.add(o);
      return o;
    }
    const box = (w, h, d, c, x, y, z) =>
        part(new RoundedBoxGeometry(w, h, d, 3, 0.075), c, x, y, z),
      w = [0, 0.49, 1.65, 2][i],
      l = [0, 2, 3.45, 4.6][i];
    if (i === 4) {
      const paint = 0xf49b21,
        trim = 0x19232a,
        glass = 0x234155;
      box(4.05, 0.48, 1.77, paint, 0, -0.04, 0);
      box(4.29, 0.17, 1.88, trim, 0, -0.23, 0);
      box(1.12, 0.19, 1.69, paint, -1.45, 0.23, 0);
      box(1.72, 0.76, 1.58, glass, -0.15, 0.55, 0);
      box(1.85, 0.12, 1.72, paint, -0.15, 0.94, 0);
      box(1.22, 0.06, 1.48, trim, 1.33, 0.21, 0);
      box(0.11, 0.34, 1.72, paint, 1.98, 0.36, 0);
      box(0.08, 0.29, 1.6, trim, -2.04, 0.08, 0);
      for (let k = 0; k < 4; k++)
        box(0.04, 0.022, 0.83, 0x939da1, -2.09, 0.16 - k * 0.057, 0);
      for (const s of [-1, 1]) {
        box(1.32, 0.33, 0.12, paint, 1.33, 0.36, s * 0.82);
        box(1.78, 0.14, 0.08, paint, -0.15, 0.26, s * 0.8);
        for (const x of [-0.96, -0.06, 0.66])
          box(0.08, 0.64, 0.08, trim, x, 0.61, s * 0.79);
        box(0.21, 0.12, 0.24, trim, -0.82, 0.5, s * 0.93);
        box(0.22, 0.04, 0.04, trim, -0.27, 0.22, s * 0.88);
        box(
          0.08,
          0.17,
          0.29,
          0xffefbb,
          -2.09,
          0.1,
          s * 0.63,
        ).material.emissive.setHex(0xffdfa9);
        box(0.07, 0.28, 0.17, 0xc32412, 2.05, 0.24, s * 0.72);
        box(1.88, 0.06, 0.075, trim, -0.15, 1.06, s * 0.64);
        for (const x of [-1.34, 1.34]) {
          const wheel = new T.Group();
          car.add(wheel);
          wheel.position.set(x, -0.29, s * 0.87);
          wheel.name = "wheel";
          for (const [radius, depth, color] of [
            [0.43, 0.32, 0x11171a],
            [0.27, 0.34, 0xaab1b3],
            [0.19, 0.36, trim],
            [0.08, 0.38, paint],
          ]) {
            const o = part(
              new T.CylinderGeometry(radius, radius, depth, 36),
              color,
              0,
              0,
              0,
            );
            o.rotation.x = pi / 2;
            wheel.add(o);
          }
          for (let k = 0; k < 24; k++) {
            const a = (k * pi) / 12;
            const o = box(
              0.064,
              0.105,
              0.33,
              trim,
              0.422 * Math.cos(a),
              0.422 * Math.sin(a),
              0,
            );
            o.rotation.z = a;
            wheel.add(o);
          }
        }
      }
      continue;
    }
    box(w, 0.54, l, 0xb95523, 0, -0.08, 0);
    box(
      w * 0.86,
      0.59,
      i === 3 ? 1.25 : l * 0.54,
      0x193443,
      0,
      0.43,
      i === 3 ? 1.45 : 0,
    );
    box(
      w * 0.89,
      0.1,
      i === 3 ? 1.32 : l * 0.56,
      0xe4863c,
      0,
      0.74,
      i === 3 ? 1.45 : 0,
    );
    if (i === 3) box(1.98, 1.2, 2.92, 0x68757c, 0, 0.65, -0.73);
    for (const side of [-1, 1]) {
      box(w * 0.22, 0.13, 0.08, 0xffeca2, side * w * 0.32, 0, l / 2);
      for (const end of [-1, 1]) {
        const x = i === 1 ? 0 : side * w * 0.49;
        if (i === 1 && side === 1) continue;
        for (const [radius, depth, color] of [
          [0.37, 0.23, 0x15191c],
          [0.2, 0.25, 0x89929b],
        ])
          part(
            new T.CylinderGeometry(radius, radius, depth, 32),
            color,
            x,
            -0.36,
            end * l * 0.34,
          ).rotation.z = pi / 2;
      }
    }
  }
  const target = new T.Group();
  scene.add(target);
  for (const b of bodies) target.add(b);
  let mode,
    age = 0,
    anchor,
    velocity = V(),
    roll = 0,
    broken = false;
  const lines = new T.BufferGeometry(),
    buf = new T.BufferAttribute(new Float32Array(6000 * 3), 3);
  lines.setAttribute("position", buf);
  const silk = new T.LineSegments(
    lines,
    new T.LineBasicMaterial({
      color: 0xd9efff,
      transparent: true,
      opacity: 0.72,
    }),
  );
  silk.frustumCulled = false;
  scene.add(silk);
  const size = () => num("size") / 100,
    height = () => size() * (type() ? 0.73 : 0.44),
    width = () => size() * [0.44, 0.36, 0.91, 1.09, 2.05][type()],
    length = () => size() * [0.44, 1, 1.73, 2.3, 0.99][type()];
  function reset() {
    mode = num("attack") || [1, 2, 3, 4, 2][type()];
    age = 0;
    broken = false;
    velocity.setScalar(0);
    roll = 0;
    lines.setDrawRange(0, 0);
    target.rotation.set(0, 0, 0);
    target.scale.setScalar(size());
    bodies.forEach((b, i) => (b.visible = i === type()));
    target.position.y = height();
    anchor = V(2.7, height(), 0);
  }
  el("objectType").onchange = () => {
    el("mass").value = [5, 18, 47, 90, 38][type()];
    labels();
    restart();
  };
  for (const id of ["attack", "size"]) el(id).onchange = restart;
  el("playMove").onclick = () => {
    restart();
    el("playMove").blur();
  };
  let cursor = 0;
  function line(a, b) {
    buf.setXYZ(cursor++, ...a.toArray());
    buf.setXYZ(cursor++, ...b.toArray());
  }
  function draw(held, dt) {
    cursor = 0;
    const p = target.position;
    if (mode === 6) {
      for (let i = 0; i < 19; i++) {
        const a = anchor.clone().add(V(0, i * 0.135 - height(), -3)),
          b = a.clone().add(V(0, 0, 6)),
          mid = a.clone().lerp(b, 0.5);
        if (held) mid.x = p.x;
        line(a, mid);
        line(mid, b);
        if (i === 0)
          for (const v of [a, b]) line(v, v.clone().add(V(0, 2.6, 0)));
      }
    }
    if (held) {
      age += dt;
      const u = Math.min(1, age / 0.55),
        grip = spider.grip(),
        mass = num("mass");
      if (mode === 1) p.lerp(grip, age > 0.19 ? 1 : Math.min(1, dt * 18));
      if (mode === 2 || mode === 3) {
        const aim = grip.clone();
        aim.y =
          height() +
          (mode === 2
            ? 1.05 *
              Math.sin(pi * Math.min(1, age / 2.7)) *
              Math.min(1, 35 / mass)
            : -0.09 * Math.sin(pi * u));
        p.lerp(aim, Math.min(1, dt * 12));
        target.rotation.z = 0.32 * Math.sin(age * 6) * Math.exp(-age * 0.75);
      }
      if (mode === 5) {
        roll += dt * Math.max(0, 2.8 - mass * 0.023 * width());
        target.rotation.z = Math.min(pi, roll);
        p.y =
          height() * Math.abs(Math.cos(target.rotation.z)) +
          width() * Math.abs(Math.sin(target.rotation.z));
      }
      if (mode === 4 || mode === 6) {
        const source = mode === 4 ? spider.spinneret() : anchor;
        const d = source.clone().sub(p).setY(0),
          stretch = Math.max(0, d.length() - (mode === 4 ? 3.7 : 0.15));
        if (stretch > 6) broken = true;
        if (!broken) {
          velocity
            .addScaledVector(d.normalize(), (dt * stretch * 240) / (mass + 6))
            .multiplyScalar(Math.exp(-dt * 2));
          p.addScaledVector(velocity, dt);
          for (let i = 0; i < 9; i++) {
            const end = p
              .clone()
              .add(
                V(
                  width() * 0.65 * Math.cos(i),
                  height() * 0.65 * Math.sin(i),
                  0,
                ),
              );
            const mid = source.clone().lerp(end, 0.5);
            mid.y -= 0.23 / (1 + stretch);
            line(source, mid);
            line(mid, end);
          }
        }
      }
      if (mode === 7) {
        const count = Math.floor(2600 * Math.min(1, age / 3));
        let prev;
        for (let i = 0; i < count; i++) {
          const a = i * 0.16,
            b = i * 0.027;
          const q = V(
            width() * 1.07 * Math.cos(a),
            height() * 1.08 * Math.sin(a) * Math.cos(b),
            length() * 1.1 * Math.sin(a) * Math.sin(b),
          );
          if (type())
            q.divideScalar(
              Math.max(
                0.01,
                Math.abs(q.x / width()),
                Math.abs(q.y / height()),
                Math.abs(q.z / length()),
              ) * 0.94,
            );
          q.add(p);
          if (prev) line(prev, q);
          prev = q;
        }
        if (prev) line(prev, spider.spinneret());
      }
    } else age = 0;
    lines.setDrawRange(0, cursor);
    buf.needsUpdate = true;
  }
  return {
    target,
    reset,
    height,
    draw,
    get mode() {
      return mode;
    },
    rate: () => num("rate"),
    rollWheels(dx) {
      if (type() === 4)
        for (const o of bodies[4].children)
          if (o.name === "wheel") o.rotation.z -= dx / (0.44 * size());
    },
    speed: () => num("speed"),
    begin() {
      age = 0;
      velocity.setScalar(0);
      broken = false;
      roll = 0;
    },
    pose() {
      return { mode, age, width: width(), height: height(), length: length() };
    },
    label: () =>
      broken
        ? "SILK BROKE"
        : [
            "",
            "GRIPPING",
            "GRAPPLING",
            "PINNING",
            "TETHERED",
            "ROLLING",
            "TRAPPED",
            "WRAPPING",
          ][mode],
  };
}
