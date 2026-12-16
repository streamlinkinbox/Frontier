import * as T from "three";
export function storm(scene, cam, random) {
  let audio,
    muted = false,
    next = 3,
    start = -10;
  const bolts = new T.Group();
  scene.add(bolts);
  const pending = [];
  function enable() {
    if (muted || !window.AudioContext) return;
    audio ??= new AudioContext();
    if (audio.state === "suspended") audio.resume();
  }
  addEventListener("pointerdown", enable);
  addEventListener("keydown", enable);
  function thunder(distance) {
    if (!audio || muted) return;
    const rate = audio.sampleRate,
      buffer = audio.createBuffer(1, rate * 5, rate),
      data = buffer.getChannelData(0);
    let low = 0,
      bass = 0;
    for (let i = 0; i < data.length; i++) {
      const t = i / rate;
      low += 0.055 * (Math.random() * 2 - 1 - low);
      bass += 0.012 * (low - bass);
      const echo =
        Math.exp(-Math.abs(t - 0.46) * 8) +
        0.65 * Math.exp(-Math.abs(t - 1.28) * 4);
      data[i] =
        (Math.tanh(
          (low * 2.6 * Math.exp(-t * 10) +
            bass * (4 + echo * 6) * Math.exp(-t * 0.72)) *
            Math.min(1, t * 130),
        ) *
          0.62) /
        (1 + distance / 620);
    }
    const source = audio.createBufferSource();
    source.buffer = buffer;
    source.connect(audio.destination);
    source.start();
  }
  function strike(time) {
    start = time;
    next = time + 6 + random() * 10;
    for (const m of bolts.children) {
      m.geometry.dispose();
      m.material.dispose();
    }
    bolts.clear();
    const direction = cam.getWorldDirection(new T.Vector3());
    direction.y = 0;
    direction.normalize();
    const foot = cam.position
      .clone()
      .addScaledVector(
        direction.applyAxisAngle(
          new T.Vector3(0, 1, 0),
          (random() - 0.5) * 0.96,
        ),
        330 + random() * 440,
      );
    foot.y = -72;
    if (Math.abs(foot.x) < 65) foot.x += 120;
    const distance = cam.position.distanceTo(foot);
    pending.push([time + distance / 343, distance]);
    function fork(a, b, main) {
      const points = [a];
      function split(p, q, n) {
        if (!n) {
          points.push(q);
          return;
        }
        const m = p.clone().lerp(q, 0.5),
          d = p.distanceTo(q) * 0.27;
        m.x += (random() - 0.5) * d;
        m.z += (random() - 0.5) * d;
        split(p, m, n - 1);
        split(m, q, n - 1);
      }
      split(a, b, main ? 7 : 5);
      const path = new T.CatmullRomCurve3(points);
      for (const glow of [false, true])
        bolts.add(
          new T.Mesh(
            new T.TubeGeometry(
              path,
              points.length,
              (main ? 0.68 : 0.22) * (glow ? 5 : 1),
              5,
              false,
            ),
            new T.MeshBasicMaterial({
              color: glow ? 0x779aff : 0xe1f6ff,
              fog: false,
              transparent: true,
              opacity: glow ? 0.13 : main ? 1 : 0.67,
              blending: T.AdditiveBlending,
              depthWrite: false,
            }),
          ),
        );
      if (main)
        for (let i = 19; i < 114; i += 14) {
          const p = points[i];
          fork(
            p,
            p
              .clone()
              .add(
                new T.Vector3(
                  (random() - 0.5) * 185,
                  -50 - random() * 75,
                  (random() - 0.5) * 190,
                ),
              ),
            false,
          );
        }
    }
    fork(foot.clone().add(new T.Vector3(70, 570, 10)), foot, true);
  }
  return {
    strike,
    mute() {
      muted = !muted;
      if (audio) muted ? audio.suspend() : audio.resume();
    },
    tick(t) {
      if (t >= next) strike(t);
      while (pending.length && pending[0][0] <= t) thunder(pending.shift()[1]);
      const age = t - start;
      bolts.visible = age < 0.17;
      return 2.2 * Math.exp(-age * 8);
    },
  };
}
