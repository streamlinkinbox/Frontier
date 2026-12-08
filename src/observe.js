import * as THREE from 'three';

/* ============================================================================
   External observer camera.

   WASD + QE fly, mouse-drag looks. It lives in WORLD space and is independent
   of the ship, so you can stand still and watch the hull roll, pitch and sail
   past you — and watch cargo slide around the deck from the outside.

   Press C to drop out of it and go back to walking the deck.
   ========================================================================== */

export class ObserveCamera {
  constructor(camera, renderer, scene) {
    this.camera = camera;
    this.renderer = renderer;
    this.scene = scene;
    this.active = false;

    this.pos = new THREE.Vector3(0, 40, 120);
    this.yaw = Math.PI * 0.5;
    this.pitch = -0.14;
    this.speed = 24;
    this.boosting = false;
    this.dragging = false;

    this.keys = new Set();
    this._bind();
  }

  _bind() {
    window.addEventListener('mousedown', (e) => {
      if (!this.active || e.button !== 0) return;
      this.dragging = true;
      this.renderer.domElement.requestPointerLock?.();
    });
    window.addEventListener('mouseup', () => { this.dragging = false; });
    window.addEventListener('mousemove', (e) => {
      if (!this.active) return;
      if (!this.dragging && document.pointerLockElement !== this.renderer.domElement) return;
      this.yaw -= e.movementX * 0.0022;
      this.pitch -= e.movementY * 0.0022;
      const lim = Math.PI / 2 - 0.02;
      this.pitch = Math.max(-lim, Math.min(lim, this.pitch));
    });
    window.addEventListener('wheel', (e) => {
      if (!this.active) return;
      this.speed = Math.max(2, Math.min(400, this.speed * (e.deltaY > 0 ? 0.85 : 1.18)));
    }, { passive: true });
  }

  enter(shipPos) {
    this.active = true;
    // frame the hull from a useful distance, slightly above and to one side
    const dist = 150;
    this.pos.copy(shipPos).add(new THREE.Vector3(-dist * 0.55, 62, dist * 0.7));
    this.yaw = Math.atan2(-(shipPos.x - this.pos.x), -(shipPos.z - this.pos.z));
    this.pitch = -0.16;
    this.speed = 24;
  }

  exit() {
    this.active = false;
    this.dragging = false;
    if (document.pointerLockElement) document.exitPointerLock?.();
  }

  update(dt, keys) {
    if (!this.active) return;
    const k = keys;
    const fwd = (k.has('KeyW') ? 1 : 0) - (k.has('KeyS') ? 1 : 0);
    const side = (k.has('KeyD') ? 1 : 0) - (k.has('KeyA') ? 1 : 0);
    const up = (k.has('KeyE') || k.has('Space') ? 1 : 0) - (k.has('KeyQ') || k.has('ControlLeft') ? 1 : 0);
    const run = k.has('ShiftLeft') || k.has('ShiftRight');

    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
    const dir = new THREE.Vector3();
    dir.x += -sy * cp * fwd + cy * side;
    dir.y += sp * fwd + up;
    dir.z += -cy * cp * fwd - sy * side;
    if (dir.lengthSq() > 0) dir.normalize();

    this.pos.addScaledVector(dir, this.speed * (run ? 3.5 : 1) * dt);

    this.camera.position.copy(this.pos);
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.set(this.pitch, this.yaw, 0);
  }
}
