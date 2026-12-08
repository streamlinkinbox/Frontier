import * as CANNON from 'cannon-es';
import * as THREE from 'three';
import { CFG } from './config.js';

/* ============================================================================
   Physics.

   Everything is simulated in SHIP-LOCAL space.  Each frame we rotate world
   gravity into the ship frame and add the deck's linear acceleration as a
   pseudo-force, so a 22° roll genuinely makes cargo slide downhill and a heave
   slam genuinely lifts it off the deck.  Player and camera then simply live in
   local space and inherit the ship's motion for free.
   ========================================================================== */

export const GROUP = { DECK: 1, CARGO: 2, PLAYER: 4, WALL: 8, STATIC_CARGO: 16 };

export class Physics {
  constructor(shipColliders) {
    const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -9.81, 0) });
    // NaiveBroadphase: ~280 bodies, and SAP misses contacts against these
    // static deck bodies. Correctness over micro-optimisation.
    world.broadphase = new CANNON.NaiveBroadphase();
    world.allowSleep = true;
    world.solver.iterations = 12;
    world.solver.tolerance = 0.002;
    world.defaultContactMaterial.friction = 0.42;
    world.defaultContactMaterial.restitution = 0.06;
    this.world = world;

    const matDeck = new CANNON.Material('deck');
    const matCargo = new CANNON.Material('cargo');
    const matPlayer = new CANNON.Material('player');
    this.materials = { matDeck, matCargo, matPlayer };

    world.addContactMaterial(new CANNON.ContactMaterial(matDeck, matCargo, {
      friction: 0.34, restitution: 0.10, contactEquationStiffness: 1e8, contactEquationRelaxation: 3,
    }));
    world.addContactMaterial(new CANNON.ContactMaterial(matCargo, matCargo, {
      friction: 0.30, restitution: 0.07,
    }));
    world.addContactMaterial(new CANNON.ContactMaterial(matDeck, matPlayer, {
      friction: 0.02, restitution: 0.0,
    }));
    world.addContactMaterial(new CANNON.ContactMaterial(matCargo, matPlayer, {
      friction: 0.05, restitution: 0.0,
    }));
    this.matDeck = matDeck; this.matCargo = matCargo; this.matPlayer = matPlayer;

    this.shipBodies = [];
    this.cargo = [];
    this.statics = [];
    this._buildShipColliders(shipColliders);
  }

  _buildShipColliders(cols) {
    for (const c of cols) {
      const body = new CANNON.Body({
        mass: 0,
        type: CANNON.Body.STATIC,
        material: this.matDeck,
        collisionFilterGroup: GROUP.WALL,
        collisionFilterMask: GROUP.CARGO | GROUP.PLAYER,
      });
      body.addShape(new CANNON.Box(new CANNON.Vec3(c.h[0], c.h[1], c.h[2])));
      body.position.set(c.p[0], c.p[1], c.p[2]);
      if (c.ry) body.quaternion.setFromEuler(0, c.ry, 0);
      this.world.addBody(body);
      this.shipBodies.push(body);
    }
  }

  /**
   * Add a dynamic box. `mesh` is the three.js object kept in sync.
   */
  addBox(mesh, half, mass, opts = {}) {
    const body = new CANNON.Body({
      mass,
      material: this.matCargo,
      collisionFilterGroup: GROUP.CARGO,
      collisionFilterMask: GROUP.CARGO | GROUP.WALL | GROUP.PLAYER | GROUP.STATIC_CARGO,
      linearDamping: opts.linearDamping ?? 0.02,
      angularDamping: opts.angularDamping ?? 0.18,
      allowSleep: true,
      sleepSpeedLimit: 0.12,
      sleepTimeLimit: 0.9,
    });
    body.addShape(new CANNON.Box(new CANNON.Vec3(half.x, half.y, half.z)));
    body.position.set(mesh.position.x, mesh.position.y, mesh.position.z);
    body.quaternion.set(mesh.quaternion.x, mesh.quaternion.y, mesh.quaternion.z, mesh.quaternion.w);
    this.world.addBody(body);
    const item = { body, mesh, half, mass, type: 'box' };
    this.cargo.push(item);
    return item;
  }

  createPlayer(pos) {
    const body = new CANNON.Body({
      mass: 78,
      material: this.matPlayer,
      collisionFilterGroup: GROUP.PLAYER,
      collisionFilterMask: GROUP.CARGO | GROUP.WALL | GROUP.STATIC_CARGO,
      fixedRotation: true,
      linearDamping: 0.0,
      angularDamping: 1.0,
      allowSleep: false,
    });
    // capsule approximated by two spheres + cylinder: use a sphere for stability
    // Capsule standing height: bottom sphere 0.55 - r below the body centre.
    // The eye then sits EYE_ABOVE_FEET above the feet, not above the centre.
    const r = CFG.player.radius;
    body.addShape(new CANNON.Sphere(r), new CANNON.Vec3(0, -0.55, 0));
    body.addShape(new CANNON.Sphere(r), new CANNON.Vec3(0, 0.55, 0));
    body.position.set(pos[0], pos[1], pos[2]);
    body.updateMassProperties();
    this.world.addBody(body);
    this.playerBody = body;
    return body;
  }

  /** Ground check via short ray down in local space. */
  /** Distance from the body centre down to the soles of the capsule. */
  static get feetOffset() { return 0.55 + CFG.player.radius; }

  groundCheck(body, maxDist = 0.35) {
    // player capsule: two r=0.34 spheres at +/-0.55 -> feet at centre - 0.89.
    // Cast from the body centre down past the feet so the ray never starts
    // inside the deck box (which would make it skip the entry face).
    const from = new CANNON.Vec3(body.position.x, body.position.y, body.position.z);
    const feet = this.constructor.feetOffset;
    const to = new CANNON.Vec3(body.position.x, body.position.y - (feet + maxDist), body.position.z);
    const res = new CANNON.RaycastResult();
    res.reset();
    this.world.raycastClosest(from, to, {
      skipBackfaces: true,
      collisionFilterMask: GROUP.DECK | GROUP.WALL | GROUP.CARGO | GROUP.STATIC_CARGO,
      collisionFilterGroup: GROUP.PLAYER,
    }, res);
    return res.hasHit;
  }

  setGravityFromShip(invQuatThree, worldGravity, accelLocal) {
    // g_local = R^-1 * g_world  (rotate the world gravity into ship-local axes)
    const q = this._q || (this._q = new CANNON.Quaternion());
    q.set(invQuatThree.x, invQuatThree.y, invQuatThree.z, invQuatThree.w);
    const g = new CANNON.Vec3(worldGravity.x, worldGravity.y, worldGravity.z);
    q.vmult(g, g);
    if (accelLocal) {
      g.x -= accelLocal.x; g.y -= accelLocal.y; g.z -= accelLocal.z;
    }
    this.world.gravity.set(g.x, g.y, g.z);
    this.gravityLocal = g;
  }

  step(dt) {
    // fixed 1/60 base step, generous substep budget: a 20 fps frame must still
    // simulate 50 ms of physics, otherwise the world runs in slow motion.
    this.world.step(1 / 60, Math.min(dt, 1 / 9), 30);
  }
}

/* --------------------------------------------------------- cargo placement */
export const CONTAINER_SPECS = [
  { len: 12.192, wid: 2.438, hgt: 2.591, mass: 16500, color: 0xb04a30 }, // oxide red
  { len: 12.192, wid: 2.438, hgt: 2.591, mass: 12500, color: 0x2f6f96 }, // ocean blue
  { len: 12.192, wid: 2.438, hgt: 2.591, mass: 14000, color: 0x5c8a4e }, // cargo green
  { len: 12.192, wid: 2.438, hgt: 2.591, mass: 13200, color: 0x8d949b }, // grey
  { len: 12.192, wid: 2.438, hgt: 2.591, mass: 15200, color: 0xc08a34 }, // ochre
  { len: 12.192, wid: 2.438, hgt: 2.591, mass: 12000, color: 0x3d444c }, // near-black
  { len: 12.192, wid: 2.438, hgt: 2.591, mass: 11800, color: 0x6a5a92 }, // violet
  { len: 12.192, wid: 2.438, hgt: 2.591, mass: 12200, color: 0xa8452f }, // rust red
  { len: 12.192, wid: 2.438, hgt: 2.591, mass: 13600, color: 0xd9dde0 }, // white
];
