import * as THREE from 'three';
import { VineBotanyAssetPack } from './vineBotanyAssets';
import {
  CAR_BODY_ID,
  CarDriveInput,
  VineVehicleController,
} from './vineVehicleController';

export type StaticSdfKind = 'BOX' | 'CYLINDER_Y' | 'CYLINDER_X' | 'CYLINDER_Z' | 'TORUS_Z';

export interface StaticSupportCollider {
  id: string;
  kind: StaticSdfKind;
  center: THREE.Vector3;
  /** BOX: halfExtents (hx, hy, hz); CYLINDER: (radius, halfLen, 0); TORUS_Z: (majorR, tubeR, 0) */
  params: THREE.Vector3;
  isCylindricalTwineSupport: boolean;
}

export type MovingBodyBehavior =
  | 'PATROL_ORB'
  | 'PENDULUM_BOB'
  | 'FREE_RIGID'
  | 'VEHICLE_CAR';

export interface MovingTargetBody {
  id: string;
  label: string;
  behavior: MovingBodyBehavior;
  shape: 'SPHERE' | 'BOX';
  radius: number;
  halfExtents: THREE.Vector3;
  mass: number;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  angularVelocity: THREE.Vector3;
  quaternion: THREE.Quaternion;
  mesh: THREE.Object3D;
  /** Optional pendulum suspension pivot & length */
  pivot?: THREE.Vector3;
  ropeLength?: number;
  ropeLine?: THREE.Mesh;
  /** Autonomous patrol parameters */
  patrolPhase?: number;
  patrolRadiusX?: number;
  patrolRadiusZ?: number;
  patrolCenter?: THREE.Vector3;
  patrolSpeed?: number;
  /** Count of vines currently latched onto this body */
  grabbedByVineCount: number;
  isUserDragged: boolean;
}

export interface SdfContactSample {
  distance: number;
  normal: THREE.Vector3;
  closestPoint: THREE.Vector3;
  colliderId: string;
  isTwinePole: boolean;
  poleAxis: THREE.Vector3;
  poleCenter: THREE.Vector3;
}

export class VineArenaEnvironment {
  public readonly root = new THREE.Group();
  public readonly paintableMeshes: THREE.Object3D[] = [];
  public readonly staticColliders: StaticSupportCollider[] = [];
  public readonly movingBodies: MovingTargetBody[] = [];
  public readonly car: VineVehicleController;
  public playerCarInput: CarDriveInput = {
    forward: 0,
    steer: 0,
    boost: false,
    brake: false,
  };

  private readonly stoneMat: THREE.MeshStandardMaterial;
  private readonly darkStoneMat: THREE.MeshStandardMaterial;
  private readonly timberMat: THREE.MeshStandardMaterial;
  private readonly ironMat: THREE.MeshStandardMaterial;
  private readonly bronzeOrbMat: THREE.MeshStandardMaterial;
  private readonly jadeCoreMat: THREE.MeshStandardMaterial;
  private readonly crateWoodMat: THREE.MeshStandardMaterial;

  private patrolEnabled = true;
  private thrownCounter = 0;

  private readonly _tmpV = new THREE.Vector3();
  private readonly _tmpN = new THREE.Vector3();
  private readonly _tmpClosest = new THREE.Vector3();

  constructor(assets: VineBotanyAssetPack) {
    assets.stoneMap.repeat.set(3, 3);
    assets.stoneNormalMap.repeat.set(3, 3);

    this.stoneMat = new THREE.MeshStandardMaterial({
      color: 0xd8d2c5,
      map: assets.stoneMap,
      normalMap: assets.stoneNormalMap,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughness: 0.84,
      metalness: 0.04,
    });

    this.darkStoneMat = new THREE.MeshStandardMaterial({
      color: 0x9b968b,
      map: assets.stoneMap,
      normalMap: assets.stoneNormalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughness: 0.88,
      metalness: 0.06,
    });

    this.timberMat = new THREE.MeshStandardMaterial({
      color: 0xb88b5e,
      map: assets.woodMap,
      roughness: 0.76,
      metalness: 0.05,
    });

    this.ironMat = new THREE.MeshStandardMaterial({
      color: 0x2b3138,
      roughness: 0.45,
      metalness: 0.78,
    });

    this.bronzeOrbMat = new THREE.MeshStandardMaterial({
      color: 0xd99b43,
      roughness: 0.28,
      metalness: 0.82,
    });

    this.jadeCoreMat = new THREE.MeshStandardMaterial({
      color: 0x3ef2c8,
      emissive: new THREE.Color(0x149e82),
      emissiveIntensity: 0.75,
      roughness: 0.22,
      metalness: 0.25,
    });

    this.crateWoodMat = new THREE.MeshStandardMaterial({
      color: 0xc99a64,
      map: assets.woodMap,
      roughness: 0.68,
      metalness: 0.08,
    });

    this.car = new VineVehicleController();
    this.root.add(this.car.root);
    for (const cm of this.car.paintableCarMeshes) {
      this.paintableMeshes.push(cm);
    }

    this.buildCourtyardArchitecture();
    this.spawnDefaultMovingBodies();
  }

  public findMovingBodyForObject(hitObj: THREE.Object3D): MovingTargetBody | null {
    // Check if hitObj is inside the Frontier Vehicle hierarchy (windshield, hood, roof, wheels, etc.)
    let cur: THREE.Object3D | null = hitObj;
    while (cur) {
      if (cur === this.car.root || cur === this.car.buggyVisual.chassisGroup) {
        return this.movingBodies.find((b) => b.id === CAR_BODY_ID) ?? null;
      }
      for (let i = 0; i < this.movingBodies.length; i++) {
        if (this.movingBodies[i].mesh === cur) return this.movingBodies[i];
      }
      cur = cur.parent;
    }
    return null;
  }

  public setPatrolMotionEnabled(enabled: boolean): void {
    this.patrolEnabled = enabled;
  }

  private addBoxSupport(
    id: string,
    cx: number,
    cy: number,
    cz: number,
    sx: number,
    sy: number,
    sz: number,
    mat: THREE.Material,
    twine = false
  ): THREE.Mesh {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat);
    mesh.position.set(cx, cy, cz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData.supportId = id;
    this.root.add(mesh);
    this.paintableMeshes.push(mesh);
    this.staticColliders.push({
      id,
      kind: 'BOX',
      center: new THREE.Vector3(cx, cy, cz),
      params: new THREE.Vector3(sx * 0.5, sy * 0.5, sz * 0.5),
      isCylindricalTwineSupport: twine,
    });
    return mesh;
  }

  private addCylinderSupport(
    id: string,
    axis: 'X' | 'Y' | 'Z',
    cx: number,
    cy: number,
    cz: number,
    radius: number,
    length: number,
    mat: THREE.Material,
    radialSegs = 24
  ): THREE.Mesh {
    const geo = new THREE.CylinderGeometry(radius, radius, length, radialSegs);
    if (axis === 'X') geo.rotateZ(Math.PI * 0.5);
    if (axis === 'Z') geo.rotateX(Math.PI * 0.5);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(cx, cy, cz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData.supportId = id;
    this.root.add(mesh);
    this.paintableMeshes.push(mesh);
    this.staticColliders.push({
      id,
      kind: axis === 'Y' ? 'CYLINDER_Y' : axis === 'X' ? 'CYLINDER_X' : 'CYLINDER_Z',
      center: new THREE.Vector3(cx, cy, cz),
      params: new THREE.Vector3(radius, length * 0.5, 0),
      isCylindricalTwineSupport: true,
    });
    return mesh;
  }

  private buildCourtyardArchitecture(): void {
    // 1. Sunlit Limestone Flagstone Floor
    const floorMat = this.darkStoneMat.clone();
    const floorTex = floorMat.map!.clone();
    floorTex.repeat.set(12, 11);
    floorTex.needsUpdate = true;
    floorMat.map = floorTex;
    this.addBoxSupport('floor_slab', 0, -0.25, 2.0, 34, 0.5, 28, floorMat, false);

    // 2. Rear Monumental Limestone Wall & Classical Archway (z = -4.3)
    this.addBoxSupport('wall_left_wing', -4.2, 2.2, -4.3, 4.0, 4.4, 0.68, this.stoneMat);
    this.addBoxSupport('wall_right_wing', 4.2, 2.2, -4.3, 4.0, 4.4, 0.68, this.stoneMat);
    this.addBoxSupport('wall_top_lintel', 0, 4.15, -4.3, 12.6, 0.62, 0.84, this.stoneMat);
    this.addBoxSupport('wall_cornice', 0, 4.55, -4.3, 13.0, 0.22, 1.02, this.darkStoneMat);

    // Twin Archway Pier Columns flanking the central opening
    this.addCylinderSupport('arch_pier_L', 'Y', -2.05, 1.95, -3.9, 0.34, 3.9, this.stoneMat, 24);
    this.addCylinderSupport('arch_pier_R', 'Y', 2.05, 1.95, -3.9, 0.34, 3.9, this.stoneMat, 24);
    this.addBoxSupport('arch_plinth_L', -2.05, 0.22, -3.9, 0.92, 0.44, 0.92, this.darkStoneMat);
    this.addBoxSupport('arch_plinth_R', 2.05, 0.22, -3.9, 0.92, 0.44, 0.92, this.darkStoneMat);

    // Semicircular Stone Arch Ring above opening
    const archGeo = new THREE.TorusGeometry(2.05, 0.3, 16, 36, Math.PI);
    const archMesh = new THREE.Mesh(archGeo, this.stoneMat);
    archMesh.position.set(0, 2.15, -4.3);
    archMesh.castShadow = true;
    archMesh.receiveShadow = true;
    this.root.add(archMesh);
    this.paintableMeshes.push(archMesh);
    this.staticColliders.push({
      id: 'stone_arch_torus',
      kind: 'TORUS_Z',
      center: new THREE.Vector3(0, 2.15, -4.3),
      params: new THREE.Vector3(2.05, 0.3, 0),
      isCylindricalTwineSupport: true,
    });

    // 3. Central Sculpted Botanical Monument: Stepped Plinth + Hollow Stone Ring (Great for Glitter Painting!)
    this.addBoxSupport('center_plinth_base', -3.6, 0.22, 0.3, 1.85, 0.44, 1.85, this.darkStoneMat);
    this.addBoxSupport('center_plinth_pedestal', -3.6, 1.15, 0.3, 1.18, 1.45, 1.18, this.stoneMat);
    const ringSculpt = new THREE.Mesh(
      new THREE.TorusGeometry(1.05, 0.22, 20, 44),
      this.stoneMat
    );
    ringSculpt.position.set(-3.6, 2.82, 0.3);
    ringSculpt.castShadow = true;
    ringSculpt.receiveShadow = true;
    this.root.add(ringSculpt);
    this.paintableMeshes.push(ringSculpt);
    this.staticColliders.push({
      id: 'sculpture_torus_ring',
      kind: 'TORUS_Z',
      center: new THREE.Vector3(-3.6, 2.82, 0.3),
      params: new THREE.Vector3(1.05, 0.22, 0),
      isCylindricalTwineSupport: true,
    });

    // 4. Right-Side Timber & Wrought-Iron Pergola Trellis (Ideal for Twining Wisteria & Coiling Tendrils!)
    const pxLeft = 1.8;
    const pxRight = 5.4;
    const pzFront = 2.4;
    const pzBack = -1.6;
    const pergolaH = 3.55;

    for (const px of [pxLeft, pxRight]) {
      for (const pz of [pzBack, pzFront]) {
        this.addBoxSupport(`pergola_foot_${px}_${pz}`, px, 0.16, pz, 0.44, 0.32, 0.44, this.darkStoneMat);
        this.addCylinderSupport(
          `pergola_col_${px}_${pz}`,
          'Y',
          px,
          pergolaH * 0.5,
          pz,
          0.14,
          pergolaH,
          this.timberMat,
          18
        );
      }
      // Longitudinal main timber rafters along Z
      this.addBoxSupport(
        `pergola_rafter_${px}`,
        px,
        pergolaH + 0.08,
        (pzFront + pzBack) * 0.5,
        0.18,
        0.2,
        pzFront - pzBack + 0.7,
        this.timberMat,
        true
      );
    }

    // Overhead Cross-Trellis Bars along X for Tendril Coiling & Hanging Blossoms!
    for (let i = 0; i < 6; i++) {
      const zBar = THREE.MathUtils.lerp(pzBack - 0.15, pzFront + 0.15, i / 5);
      this.addCylinderSupport(
        `pergola_crossbar_${i}`,
        'X',
        (pxLeft + pxRight) * 0.5,
        pergolaH + 0.24,
        zBar,
        0.055,
        pxRight - pxLeft + 0.75,
        this.ironMat,
        12
      );
    }

    // Side Wrought-Iron Climbing Lattice Bars on outer pergola face (x = pxRight)
    for (let r = 1; r <= 3; r++) {
      this.addCylinderSupport(
        `lattice_rail_${r}`,
        'Z',
        pxRight,
        r * 0.85,
        (pzFront + pzBack) * 0.5,
        0.032,
        pzFront - pzBack,
        this.ironMat,
        10
      );
    }
  }

  public resetMovingBodies(): void {
    for (const b of this.movingBodies) {
      if (b.id === CAR_BODY_ID) continue;
      this.root.remove(b.mesh);
      if (b.ropeLine) this.root.remove(b.ropeLine);
      const pIdx = this.paintableMeshes.indexOf(b.mesh);
      if (pIdx >= 0) this.paintableMeshes.splice(pIdx, 1);
    }
    this.movingBodies.length = 0;
    this.spawnDefaultMovingBodies();
  }

  private registerCarTargetBody(): void {
    this.movingBodies.push({
      id: CAR_BODY_ID,
      label: this.car.preset.name,
      behavior: 'VEHICLE_CAR',
      shape: 'BOX',
      radius: 1.55,
      halfExtents: new THREE.Vector3(0.95, 0.65, 2.05),
      mass: this.car.preset.massKg,
      position: this.car.position,
      velocity: this.car.velocity,
      angularVelocity: new THREE.Vector3(),
      quaternion: this.car.quaternion,
      mesh: this.car.buggyVisual.chassisGroup,
      grabbedByVineCount: 0,
      isUserDragged: false,
    });
  }

  private spawnDefaultMovingBodies(): void {
    this.registerCarTargetBody();

    // 1. Patrol Kinetic Orb #1 — Glides near Center Courtyard & Predatory Snare Vines!
    const orb1Mesh = this.createGyroOrbMesh(0.38);
    this.root.add(orb1Mesh);
    this.paintableMeshes.push(orb1Mesh);
    this.movingBodies.push({
      id: 'patrol_orb_alpha',
      label: 'Kinetic Patrol Sphere Alpha',
      behavior: 'PATROL_ORB',
      shape: 'SPHERE',
      radius: 0.38,
      halfExtents: new THREE.Vector3(0.38, 0.38, 0.38),
      mass: 6.5,
      position: new THREE.Vector3(-0.3, 1.25, 1.3),
      velocity: new THREE.Vector3(1.4, 0, 0.5),
      angularVelocity: new THREE.Vector3(0, 1.2, 0),
      quaternion: new THREE.Quaternion(),
      mesh: orb1Mesh,
      patrolPhase: 0.0,
      patrolRadiusX: 2.35,
      patrolRadiusZ: 1.55,
      patrolCenter: new THREE.Vector3(-0.15, 1.2, 1.15),
      patrolSpeed: 0.48,
      grabbedByVineCount: 0,
      isUserDragged: false,
    });

    // 2. Patrol Kinetic Orb #2 — Sweeps near Pergola & Passiflora Tendrils!
    const orb2Mesh = this.createGyroOrbMesh(0.34);
    this.root.add(orb2Mesh);
    this.paintableMeshes.push(orb2Mesh);
    this.movingBodies.push({
      id: 'patrol_orb_beta',
      label: 'Kinetic Patrol Sphere Beta',
      behavior: 'PATROL_ORB',
      shape: 'SPHERE',
      radius: 0.34,
      halfExtents: new THREE.Vector3(0.34, 0.34, 0.34),
      mass: 5.2,
      position: new THREE.Vector3(3.4, 1.45, 0.5),
      velocity: new THREE.Vector3(-0.7, 0, 0.7),
      angularVelocity: new THREE.Vector3(0.3, -0.8, 0),
      quaternion: new THREE.Quaternion(),
      mesh: orb2Mesh,
      patrolPhase: 2.2,
      patrolRadiusX: 1.45,
      patrolRadiusZ: 1.65,
      patrolCenter: new THREE.Vector3(3.5, 1.4, 0.45),
      patrolSpeed: 0.54,
      grabbedByVineCount: 0,
      isUserDragged: false,
    });

    // 3. Swinging Heavy Bronze Pendulum Bob suspended from Archway/Pergola Span!
    const pivot = new THREE.Vector3(0.0, 3.85, -1.65);
    const ropeLength = 2.15;
    const pendMesh = this.createGyroOrbMesh(0.42);
    this.root.add(pendMesh);
    this.paintableMeshes.push(pendMesh);

    const ropeGeo = new THREE.CylinderGeometry(0.018, 0.018, 1.0, 8);
    const ropeLine = new THREE.Mesh(ropeGeo, this.ironMat);
    this.root.add(ropeLine);

    this.movingBodies.push({
      id: 'swing_pendulum',
      label: 'Swinging Bronze Censer',
      behavior: 'PENDULUM_BOB',
      shape: 'SPHERE',
      radius: 0.42,
      halfExtents: new THREE.Vector3(0.42, 0.42, 0.42),
      mass: 11.0,
      position: new THREE.Vector3(1.35, pivot.y - Math.sqrt(ropeLength * ropeLength - 1.35 * 1.35), pivot.z),
      velocity: new THREE.Vector3(0, 0, 0.85),
      angularVelocity: new THREE.Vector3(),
      quaternion: new THREE.Quaternion(),
      mesh: pendMesh,
      pivot,
      ropeLength,
      ropeLine,
      grabbedByVineCount: 0,
      isUserDragged: false,
    });

    // 4. Interactive Movable Wooden Relic Crates (Can be grabbed, dragged, or climbed by vines!)
    const cratePositions = [
      new THREE.Vector3(-1.45, 0.42, 2.65),
      new THREE.Vector3(1.85, 0.38, 3.05),
    ];
    cratePositions.forEach((pos, idx) => {
      const sz = idx === 0 ? 0.84 : 0.76;
      const crateMesh = this.createBandedCrateMesh(sz);
      crateMesh.position.copy(pos);
      this.root.add(crateMesh);
      this.paintableMeshes.push(crateMesh);

      this.movingBodies.push({
        id: `cargo_crate_${idx}`,
        label: `Movable Timber Crate #${idx + 1}`,
        behavior: 'FREE_RIGID',
        shape: 'BOX',
        radius: sz * 0.62,
        halfExtents: new THREE.Vector3(sz * 0.5, sz * 0.5, sz * 0.5),
        mass: 9.5,
        position: pos.clone(),
        velocity: new THREE.Vector3(),
        angularVelocity: new THREE.Vector3(),
        quaternion: new THREE.Quaternion(),
        mesh: crateMesh,
        grabbedByVineCount: 0,
        isUserDragged: false,
      });
    });
  }

  /**
   * Spawns & launches a high-speed kinetic target orb from camera/origin so intelligent vines snatch it mid-air!
   */
  public spawnThrownTargetOrb(origin: THREE.Vector3, velocity: THREE.Vector3): MovingTargetBody {
    // Keep thrown orbs capped to 6 so FPS stays locked at 60!
    const existingThrown = this.movingBodies.filter((b) => b.id.startsWith('thrown_orb_'));
    if (existingThrown.length >= 6) {
      const oldest = existingThrown[0];
      this.root.remove(oldest.mesh);
      const pIdx = this.paintableMeshes.indexOf(oldest.mesh);
      if (pIdx >= 0) this.paintableMeshes.splice(pIdx, 1);
      const bIdx = this.movingBodies.indexOf(oldest);
      if (bIdx >= 0) this.movingBodies.splice(bIdx, 1);
    }

    const r = 0.32;
    const mesh = this.createGyroOrbMesh(r);
    mesh.position.copy(origin);
    this.root.add(mesh);
    this.paintableMeshes.push(mesh);

    const body: MovingTargetBody = {
      id: `thrown_orb_${++this.thrownCounter}`,
      label: `Tossed Kinetic Sphere #${this.thrownCounter}`,
      behavior: 'FREE_RIGID',
      shape: 'SPHERE',
      radius: r,
      halfExtents: new THREE.Vector3(r, r, r),
      mass: 4.2,
      position: origin.clone(),
      velocity: velocity.clone(),
      angularVelocity: new THREE.Vector3(
        (Math.random() - 0.5) * 6,
        (Math.random() - 0.5) * 6,
        (Math.random() - 0.5) * 6
      ),
      quaternion: new THREE.Quaternion(),
      mesh,
      grabbedByVineCount: 0,
      isUserDragged: false,
    };
    this.movingBodies.push(body);
    return body;
  }

  private createGyroOrbMesh(radius: number): THREE.Mesh {
    const core = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.84, 24, 18), this.jadeCoreMat);
    core.castShadow = true;
    core.receiveShadow = true;

    const ring1 = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 0.94, radius * 0.1, 10, 28),
      this.bronzeOrbMat
    );
    ring1.castShadow = true;
    core.add(ring1);

    const ring2 = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 0.94, radius * 0.09, 10, 28),
      this.bronzeOrbMat
    );
    ring2.rotation.x = Math.PI * 0.5;
    ring2.castShadow = true;
    core.add(ring2);

    core.userData.isMovingBody = true;
    return core;
  }

  private createBandedCrateMesh(size: number): THREE.Mesh {
    const box = new THREE.Mesh(new THREE.BoxGeometry(size, size, size), this.crateWoodMat);
    box.castShadow = true;
    box.receiveShadow = true;
    const strap = new THREE.Mesh(
      new THREE.BoxGeometry(size * 1.03, size * 0.14, size * 1.03),
      this.ironMat
    );
    const strap2 = new THREE.Mesh(
      new THREE.BoxGeometry(size * 0.14, size * 1.03, size * 1.03),
      this.ironMat
    );
    box.add(strap, strap2);
    box.userData.isMovingBody = true;
    return box;
  }

  /**
   * Evaluates Closest Signed Distance Field (SDF) across all Static Architectural Supports
   */
  public queryClosestSupport(p: THREE.Vector3): SdfContactSample {
    let bestDist = Infinity;
    const bestNormal = new THREE.Vector3(0, 1, 0);
    const bestClosest = new THREE.Vector3();
    let bestId = 'floor_slab';
    let bestTwine = false;
    const bestAxis = new THREE.Vector3(0, 1, 0);
    const bestPoleCenter = new THREE.Vector3();

    for (let i = 0; i < this.staticColliders.length; i++) {
      const col = this.staticColliders[i];
      const lx = p.x - col.center.x;
      const ly = p.y - col.center.y;
      const lz = p.z - col.center.z;

      let d = Infinity;
      let nx = 0;
      let ny = 1;
      let nz = 0;
      let axisX = 0;
      let axisY = 1;
      let axisZ = 0;

      if (col.kind === 'BOX') {
        const hx = col.params.x;
        const hy = col.params.y;
        const hz = col.params.z;
        const qx = Math.abs(lx) - hx;
        const qy = Math.abs(ly) - hy;
        const qz = Math.abs(lz) - hz;
        const outX = Math.max(qx, 0);
        const outY = Math.max(qy, 0);
        const outZ = Math.max(qz, 0);
        const outLen = Math.hypot(outX, outY, outZ);
        const inDist = Math.min(Math.max(qx, qy, qz), 0);
        d = outLen + inDist;

        if (outLen > 1e-5) {
          nx = (outX * Math.sign(lx || 1)) / outLen;
          ny = (outY * Math.sign(ly || 1)) / outLen;
          nz = (outZ * Math.sign(lz || 1)) / outLen;
        } else if (qx >= qy && qx >= qz) {
          nx = lx >= 0 ? 1 : -1;
          ny = 0;
          nz = 0;
        } else if (qy >= qx && qy >= qz) {
          nx = 0;
          ny = ly >= 0 ? 1 : -1;
          nz = 0;
        } else {
          nx = 0;
          ny = 0;
          nz = lz >= 0 ? 1 : -1;
        }
      } else if (
        col.kind === 'CYLINDER_Y' ||
        col.kind === 'CYLINDER_X' ||
        col.kind === 'CYLINDER_Z'
      ) {
        const rad = col.params.x;
        const hLen = col.params.y;
        let rDist = 0;
        let axDist = 0;
        let rnx = 0;
        let rny = 0;
        let rnz = 0;

        if (col.kind === 'CYLINDER_Y') {
          rDist = Math.hypot(lx, lz);
          axDist = Math.abs(ly) - hLen;
          if (rDist > 1e-5) {
            rnx = lx / rDist;
            rnz = lz / rDist;
          } else {
            rnx = 1;
          }
          axisX = 0;
          axisY = 1;
          axisZ = 0;
        } else if (col.kind === 'CYLINDER_X') {
          rDist = Math.hypot(ly, lz);
          axDist = Math.abs(lx) - hLen;
          if (rDist > 1e-5) {
            rny = ly / rDist;
            rnz = lz / rDist;
          } else {
            rny = 1;
          }
          axisX = 1;
          axisY = 0;
          axisZ = 0;
        } else {
          rDist = Math.hypot(lx, ly);
          axDist = Math.abs(lz) - hLen;
          if (rDist > 1e-5) {
            rnx = lx / rDist;
            rny = ly / rDist;
          } else {
            rnx = 1;
          }
          axisX = 0;
          axisY = 0;
          axisZ = 1;
        }

        const dr = rDist - rad;
        const outR = Math.max(dr, 0);
        const outA = Math.max(axDist, 0);
        d = Math.hypot(outR, outA) + Math.min(Math.max(dr, axDist), 0);
        nx = rnx;
        ny = rny;
        nz = rnz;
      } else if (col.kind === 'TORUS_Z') {
        const R = col.params.x;
        const r = col.params.y;
        // Semicircle check for archway vs full ring sculpture
        const isHalfArch = col.id === 'stone_arch_torus';
        const clampedLy = isHalfArch ? Math.max(0, ly) : ly;
        const qxy = Math.hypot(lx, clampedLy) || 1e-5;
        const cx = (lx / qxy) * R;
        const cy = (clampedLy / qxy) * R;
        const dx = lx - cx;
        const dy = ly - cy;
        const dz = lz;
        const tubeDist = Math.hypot(dx, dy, dz) || 1e-5;
        d = tubeDist - r;
        nx = dx / tubeDist;
        ny = dy / tubeDist;
        nz = dz / tubeDist;
        // Tangent axis around torus ring for twining!
        axisX = -cy / R;
        axisY = cx / R;
        axisZ = 0;
      }

      if (d < bestDist) {
        bestDist = d;
        bestNormal.set(nx, ny, nz);
        bestClosest.set(p.x - nx * d, p.y - ny * d, p.z - nz * d);
        bestId = col.id;
        bestTwine = col.isCylindricalTwineSupport;
        bestAxis.set(axisX, axisY, axisZ);
        bestPoleCenter.copy(col.center);
      }
    }

    return {
      distance: bestDist,
      normal: bestNormal,
      closestPoint: bestClosest,
      colliderId: bestId,
      isTwinePole: bestTwine,
      poleAxis: bestAxis,
      poleCenter: bestPoleCenter,
    };
  }

  /**
   * Steps all Moving Target Rigid Bodies (Patrol Motors, Pendulum Constraints, Gravity, Floor & Object Collisions)
   */
  public stepPhysics(dt: number, _elapsed: number): void {
    const subDt = Math.min(dt, 0.033);

    for (let i = 0; i < this.movingBodies.length; i++) {
      const b = this.movingBodies[i];

      if (b.behavior === 'VEHICLE_CAR') {
        this.car.activeVineTethers = b.grabbedByVineCount;
        b.grabbedByVineCount = 0;
        b.mass = this.car.preset.massKg;
        b.label = this.car.preset.name;
        this.car.stepPhysics(subDt, _elapsed, this.playerCarInput, this.staticColliders);
        continue;
      }

      b.grabbedByVineCount = 0;

      if (b.isUserDragged) {
        b.mesh.position.copy(b.position);
        this.syncPendulumRope(b);
        continue;
      }

      if (b.behavior === 'PATROL_ORB' && b.patrolCenter) {
        if (this.patrolEnabled) {
          b.patrolPhase = (b.patrolPhase ?? 0) + subDt * (b.patrolSpeed ?? 0.9);
          const ph = b.patrolPhase;
          // Smooth Lissajous / Figure-8 Courtyard Patrol Target
          const tx = b.patrolCenter.x + Math.sin(ph) * (b.patrolRadiusX ?? 2.0);
          const tz = b.patrolCenter.z + Math.sin(ph * 2.0) * (b.patrolRadiusZ ?? 1.4);
          const ty = b.patrolCenter.y + Math.sin(ph * 1.7) * 0.32;

          // Gentle autonomous hover-thruster PD force (so vines can physically overpower & tug it!)
          const kp = 14.0;
          const kd = 3.8;
          b.velocity.x += (((tx - b.position.x) * kp - b.velocity.x * kd) / b.mass) * subDt * 3.2;
          b.velocity.y += (((ty - b.position.y) * kp - b.velocity.y * kd) / b.mass) * subDt * 3.2;
          b.velocity.z += (((tz - b.position.z) * kp - b.velocity.z * kd) / b.mass) * subDt * 3.2;
        } else {
          // Gravity when patrol motor paused
          b.velocity.y -= 9.81 * subDt;
        }
      } else if (b.behavior === 'PENDULUM_BOB' && b.pivot && b.ropeLength) {
        // Gravity + gentle self-sustaining censer drive so it keeps swinging unless arrested by vines!
        b.velocity.y -= 9.81 * subDt;
        if (this.patrolEnabled && b.grabbedByVineCount === 0) {
          b.velocity.x += Math.cos(_elapsed * 1.95) * 1.35 * subDt;
          b.velocity.z += Math.sin(_elapsed * 1.35) * 0.55 * subDt;
        }
      } else {
        // Free Rigid Body (Crates & Thrown Spheres)
        b.velocity.y -= 9.81 * subDt;
      }

      // Air & rolling damping
      const linDrag = b.behavior === 'FREE_RIGID' ? 0.985 : 0.994;
      b.velocity.multiplyScalar(linDrag);
      b.position.addScaledVector(b.velocity, subDt);

      // Pendulum inextensible rod/cable constraint!
      if (b.behavior === 'PENDULUM_BOB' && b.pivot && b.ropeLength) {
        this._tmpV.subVectors(b.position, b.pivot);
        const len = this._tmpV.length() || 1e-4;
        this._tmpV.divideScalar(len);
        b.position.copy(b.pivot).addScaledVector(this._tmpV, b.ropeLength);
        const radVel = b.velocity.dot(this._tmpV);
        if (radVel > 0) {
          b.velocity.addScaledVector(this._tmpV, -radVel);
        }
      }

      // Floor & Static Architecture Collision
      const minFloorY = b.shape === 'BOX' ? b.halfExtents.y : b.radius;
      if (b.position.y < minFloorY) {
        b.position.y = minFloorY;
        if (b.velocity.y < 0) {
          b.velocity.y = -b.velocity.y * (b.shape === 'SPHERE' ? 0.52 : 0.18);
        }
        // Floor friction
        b.velocity.x *= b.shape === 'BOX' ? 0.86 : 0.96;
        b.velocity.z *= b.shape === 'BOX' ? 0.86 : 0.96;
      }

      // Keep inside courtyard bounds
      b.position.x = THREE.MathUtils.clamp(b.position.x, -9.5, 9.5);
      b.position.z = THREE.MathUtils.clamp(b.position.z, -3.5, 8.5);

      // Spin visual mesh from velocity
      if (b.shape === 'SPHERE') {
        const speed = b.velocity.length();
        if (speed > 0.02) {
          this._tmpN.set(b.velocity.z, 0, -b.velocity.x).normalize();
          const dq = new THREE.Quaternion().setFromAxisAngle(
            this._tmpN,
            (speed / b.radius) * subDt * 0.65
          );
          b.quaternion.premultiply(dq).normalize();
        }
      }

      b.mesh.position.copy(b.position);
      b.mesh.quaternion.copy(b.quaternion);
      this.syncPendulumRope(b);
    }

    // Sphere-Sphere / Body-Body Elastic Separation (Car acts as heavy bumper pushing light orbs/crates!)
    for (let i = 0; i < this.movingBodies.length; i++) {
      for (let j = i + 1; j < this.movingBodies.length; j++) {
        const a = this.movingBodies[i];
        const b = this.movingBodies[j];
        this._tmpV.subVectors(b.position, a.position);
        const d = this._tmpV.length();
        const minSep = a.radius + b.radius;
        if (d > 1e-4 && d < minSep) {
          const overlap = minSep - d;
          this._tmpClosest.copy(this._tmpV).divideScalar(d);
          const wA = a.behavior === 'VEHICLE_CAR' ? 0.04 : 0.5;
          const wB = b.behavior === 'VEHICLE_CAR' ? 0.04 : 0.5;
          const wSum = wA + wB;
          a.position.addScaledVector(this._tmpClosest, -overlap * (wA / wSum));
          b.position.addScaledVector(this._tmpClosest, overlap * (wB / wSum));
          const relVn = b.velocity.clone().sub(a.velocity).dot(this._tmpClosest);
          if (relVn < 0) {
            const imp = -relVn * 0.72;
            a.velocity.addScaledVector(this._tmpClosest, -imp * (wA / wSum));
            b.velocity.addScaledVector(this._tmpClosest, imp * (wB / wSum));
          }
        }
      }
    }
  }

  private syncPendulumRope(b: MovingTargetBody): void {
    if (!b.ropeLine || !b.pivot) return;
    const diff = this._tmpV.subVectors(b.position, b.pivot);
    const len = diff.length();
    b.ropeLine.position.copy(b.pivot).addScaledVector(diff, 0.5);
    b.ropeLine.scale.set(1, len, 1);
    b.ropeLine.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      diff.normalize()
    );
  }
}
