import { Vector3 } from "three";
export function observer(camera, canvas, keys, enabled = () => true) {
  camera.rotation.order = "YXZ";
  canvas.onpointerdown = (e) => canvas.setPointerCapture(e.pointerId);
  canvas.onpointermove = (e) => {
    if (enabled() && canvas.hasPointerCapture(e.pointerId)) {
      camera.rotation.y -= e.movementX * 0.003;
      camera.rotation.x = Math.max(
        -1.52,
        Math.min(1.52, camera.rotation.x - e.movementY * 0.003),
      );
    }
  };
  return (dt, walk = false) => {
    const axis = (a, b) => keys.has("Key" + a) - keys.has("Key" + b);
    const v = new Vector3(axis("D", "A"), 0, axis("S", "W"));
    if (walk) v.applyAxisAngle(new Vector3(0, 1, 0), camera.rotation.y);
    else {
      v.applyQuaternion(camera.quaternion);
      v.y += axis("E", "Q");
    }
    return v
      .normalize()
      .multiplyScalar(
        dt * (walk ? 3.6 : 12) * (keys.has("ShiftLeft") ? (walk ? 1.9 : 4) : 1),
      );
  };
}
