import * as T from "three";
// Hold RMB for editor flight. Leave the orbit pivot ahead of the lens on release.
export function flight(camera, controls, canvas, draw) {
  let active = false,
    last = 0,
    speed = 95,
    reach,
    frame;
  const keys = new Set(),
    velocity = new T.Vector3(),
    euler = new T.Euler(0, 0, 0, "YXZ");
  function tick(t) {
    if (!active) return;
    const dt = Math.min(0.08, (t - last) / 1000);
    last = t;
    const axis = (a, b) => Number(keys.has(a)) - Number(keys.has(b));
    const move = new T.Vector3(
      axis("KeyD", "KeyA"),
      0,
      axis("KeyS", "KeyW"),
    ).applyQuaternion(camera.quaternion);
    move.y += axis("KeyE", "KeyQ");
    move
      .normalize()
      .multiplyScalar(
        speed * (keys.has("ShiftLeft") || keys.has("ShiftRight") ? 5 : 1),
      );
    velocity.lerp(move, 1 - Math.exp(-13 * dt));
    camera.position.addScaledVector(velocity, dt);
    controls.target
      .set(0, 0, -reach)
      .applyQuaternion(camera.quaternion)
      .add(camera.position);
    draw();
    frame = requestAnimationFrame(tick);
  }
  function stop() {
    if (!active) return;
    active = false;
    cancelAnimationFrame(frame);
    keys.clear();
    velocity.setScalar(0);
    controls.enabled = true;
    canvas.style.cursor = "";
    window.dispatchEvent(new CustomEvent("flight", { detail: false }));
  }
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  canvas.addEventListener(
    "pointerdown",
    (e) => {
      if (e.button !== 2 || active) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      active = true;
      controls.enabled = false;
      canvas.setPointerCapture(e.pointerId);
      canvas.style.cursor = "crosshair";
      reach = camera.position.distanceTo(controls.target);
      euler.setFromQuaternion(camera.quaternion);
      last = performance.now();
      frame = requestAnimationFrame(tick);
      window.dispatchEvent(new CustomEvent("flight", { detail: true }));
    },
    true,
  );
  canvas.addEventListener("pointermove", (e) => {
    if (!active) return;
    euler.y -= e.movementX * 0.003;
    euler.x = T.MathUtils.clamp(euler.x - e.movementY * 0.003, -1.54, 1.54);
    camera.quaternion.setFromEuler(euler);
  });
  canvas.addEventListener(
    "wheel",
    (e) => {
      if (active) {
        e.preventDefault();
        speed = T.MathUtils.clamp(speed * Math.exp(-e.deltaY * 0.002), 4, 1500);
      }
    },
    { passive: false },
  );
  window.addEventListener(
    "keydown",
    (e) => {
      if (active) {
        e.stopImmediatePropagation();
        e.preventDefault();
        keys.add(e.code);
        if (e.code === "Escape") stop();
      }
    },
    true,
  );
  window.addEventListener("keyup", (e) => keys.delete(e.code));
  window.addEventListener("blur", stop);
  canvas.addEventListener("lostpointercapture", stop);
  window.addEventListener("pointerup", (e) => {
    if (e.button === 2) stop();
  });
}
