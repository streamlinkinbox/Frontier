import * as THREE from 'three';
import { CFG } from './config.js';

/* ============================================================================
   First-person walk controller, in SHIP-LOCAL space.

   Because the physics world is local and attached to the hull, the player
   automatically rides every roll / pitch / heave.  Two modes:

     WALK  — WASD on the deck, space to jump, shift to run
     FLY   — press F: a free camera to inspect the level (wheel = speed)

   Mouse look is always active (click to capture the pointer).
   ========================================================================== */

export class Player {
  constructor(camera, physics, dom, shipGroup) {
    this.camera = camera;
    // The controller works entirely in ship-local space, so the camera must be
    // parented to the hull to inherit roll / pitch / heave for free.
    if (shipGroup) shipGroup.add(camera);
    this.physics = physics;
    this.dom = dom;

    this.body = physics.createPlayer(CFG.player.start);

    this.yaw = -Math.PI * 0.5;   // looking down the deck toward the bow
    this.pitch = -0.03;
    this.fly = false;
    this.flySpeed = 22;
    this.onGround = false;
    this.bob = 0;
    this.eye = CFG.player.eyeHeight;
    this.camShake = new THREE.Vector3();
    this.camRoll = 0;
    this.fovBase = 72;
    this.fovTarget = 72;
    this.runBlend = 0;

    this.keys = new Set();
    this.mouseDown = false;
    this.pointerLocked = false;
    this.flyPos = new THREE.Vector3(CFG.player.start[0], CFG.player.start[1], CFG.player.start[2]);

    this._bind();
  }

  _bind() {
    const d = this.dom;
    window.addEventListener('keydown', (e) => {
      this.keys.add(e.code);
      if (e.code === 'KeyF') this.toggleFly();
      if (e.code === 'KeyR') this.respawn();
      if (e.code === 'KeyV') {
        this.cinematic = !this.cinematic;
      }
      if (e.code === 'Space') e.preventDefault();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));

    d.addEventListener('mousedown', (e) => {
      if (e.button === 0) {
        this.mouseDown = true;
        if (!this.pointerLocked) d.requestPointerLock?.();
      }
    });
    window.addEventListener('mouseup', () => { this.mouseDown = false; });
    document.addEventListener('pointerlockchange', () => {
      this.pointerLocked = document.pointerLockElement === d;
    });
    window.addEventListener('mousemove', (e) => {
      if (!this.pointerLocked && !this.mouseDown) return;
      const sens = 0.0021;
      this.yaw -= e.movementX * sens;
      this.pitch -= e.movementY * sens;
      const lim = Math.PI / 2 - 0.015;
      this.pitch = Math.max(-lim, Math.min(lim, this.pitch));
    });
    window.addEventListener('wheel', (e) => {
      if (!this.fly) return;
      this.flySpeed = Math.max(1.5, Math.min(160, this.flySpeed * (e.deltaY > 0 ? 0.85 : 1.18)));
    }, { passive: true });
  }

  toggleFly() {
    this.fly = !this.fly;
    if (this.fly) {
      this.flyPos.copy(this.body.position);
      this.flyPos.y += 0.6;
      this.body.type = 2;               // kinematic: stop integration
      this.body.collisionResponse = false;
      this.body.velocity.setZero();
    } else {
      this.body.type = 1;               // dynamic
      this.body.collisionResponse = true;
      this.body.position.set(this.flyPos.x, this.flyPos.y - 0.6, this.flyPos.z);
      this.body.velocity.setZero();
      this.body.wakeUp();
    }
  }

  respawn() {
    this.body.type = 1;
    this.body.collisionResponse = true;
    this.body.position.set(CFG.player.start[0], CFG.player.start[1] + 1.0, CFG.player.start[2]);
    this.body.velocity.setZero();
    this.flyPos.copy(this.body.position);
  }

  /** Free-look direction in local space. */
  lookDir(out = new THREE.Vector3()) {
    const cp = Math.cos(this.pitch);
    return out.set(
      -Math.sin(this.yaw) * cp,
      Math.sin(this.pitch),
      -Math.cos(this.yaw) * cp
    );
  }

  update(dt) {
    const k = this.keys;
    const fwdIn = (k.has('KeyW') ? 1 : 0) - (k.has('KeyS') ? 1 : 0);
    const sideIn = (k.has('KeyD') ? 1 : 0) - (k.has('KeyA') ? 1 : 0);
    const run = k.has('ShiftLeft') || k.has('ShiftRight');
    const jump = k.has('Space');

    // ground-plane basis from yaw
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
    // forward = (-sin y, 0, -cos y), right = (cos y, 0, -sin y)
    const fx = -sy, fz = -cy;
    const rx = cy, rz = -sy;

    if (this.fly) {
      const dir = new THREE.Vector3();
      const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
      dir.x = fx * cp * fwdIn + rx * sideIn;
      dir.y = sp * fwdIn;
      dir.z = fz * cp * fwdIn + rz * sideIn;
      if (k.has('Space')) dir.y += 1;
      if (k.has('ControlLeft') || k.has('KeyC')) dir.y -= 1;
      if (dir.lengthSq() > 0) dir.normalize();
      const sp2 = this.flySpeed * (run ? 3.4 : 1);
      this.flyPos.addScaledVector(dir, sp2 * dt);
      this.body.position.set(this.flyPos.x, this.flyPos.y, this.flyPos.z);
      this.body.velocity.setZero();
      this.onGround = false;
      this.fovTarget = 78;
      this.applyCamera(this.flyPos, 0);
      return;
    }

    const speed = run ? CFG.player.runSpeed : CFG.player.walkSpeed;
    const dirX = fx * fwdIn + rx * sideIn;
    const dirZ = fz * fwdIn + rz * sideIn;
    const dLen = Math.hypot(dirX, dirZ);
    const nx = dLen > 0.001 ? dirX / dLen : 0;
    const nz = dLen > 0.001 ? dirZ / dLen : 0;

    this.onGround = this.physics.groundCheck(this.body, 0.35);
    const v = this.body.velocity;
    // while standing, bleed off the downward velocity that gravity keeps
    // feeding in, otherwise the capsule slowly buries itself in the plating
    if (this.onGround && v.y < 0) v.y = 0;
    const accel = this.onGround ? 34 : 6;
    const ctl = this.onGround ? 1 : 0.35;
    const tvx = dLen > 0.001 ? nx * speed : 0;
    const tvz = dLen > 0.001 ? nz * speed : 0;
    v.x += (tvx - v.x) * Math.min(1, accel * dt * ctl);
    v.z += (tvz - v.z) * Math.min(1, accel * dt * ctl);

    if (jump && this.onGround) {
      v.y = CFG.player.jump;
      this.onGround = false;
    }

    if (this.body.position.y < -45) this.respawn();

    const planar = Math.hypot(v.x, v.z);
    this.bob += dt * planar * 1.9;
    const bobY = this.onGround ? Math.sin(this.bob * 2) * 0.032 * Math.min(1, planar / 4.5) : 0;
    this.runBlend += ((run && planar > 5 ? 1 : 0) - this.runBlend) * Math.min(1, dt * 4);
    this.fovTarget = this.fovBase + this.runBlend * 6;

    this.applyCamera(this.body.position, bobY);
  }

  applyCamera(pos, bobY) {
    const cam = this.camera;
    // body centre sits feetOffset above the soles; add the remaining eye height
    const feet = this.physics.constructor.feetOffset;
    const eyeAboveCentre = this.eye - feet;   // 1.68 - 0.89 = 0.79
    cam.position.set(
      pos.x + this.camShake.x,
      pos.y + eyeAboveCentre + bobY + this.camShake.y,
      pos.z + this.camShake.z
    );
    cam.rotation.order = 'YXZ';
    cam.rotation.set(this.pitch, this.yaw, this.camRoll);
  }
}
