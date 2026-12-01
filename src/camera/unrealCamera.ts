import * as THREE from 'three';
import { clamp, lerp } from '../math/noise';
import { TrailCorridorWorld } from '../world/trailCorridor';

export class UnrealObserverCamera {
  public readonly position = new THREE.Vector3(0, 6.5, 6.0);
  public readonly velocity = new THREE.Vector3();

  /** Yaw around +Y (0 = looking straight down -Z along the course) */
  public yaw = 0;
  /** Pitch up/down in radians */
  public pitch = -0.14;

  /** Unreal viewport base flight speed in m/s (Mouse Wheel adjusts 6..260 m/s) */
  public baseSpeedMps = 44.0;
  public isDraggingLook = false;

  private activePointerId: number | null = null;
  private lastPointerX = 0;
  private lastPointerY = 0;

  private _euler = new THREE.Euler(0, 0, 0, 'YXZ');
  private _quat = new THREE.Quaternion();
  private _forward = new THREE.Vector3();
  private _right = new THREE.Vector3();
  private _targetVel = new THREE.Vector3();

  public onSpeedChanged?: (newSpeedMps: number) => void;

  constructor(canvas: HTMLCanvasElement, private isEnabledCheck: () => boolean) {
    // Prevent right-click context menu on viewport so Unreal RMB+WASD works cleanly!
    canvas.addEventListener('contextmenu', (e) => {
      e.preventDefault();
    });

    canvas.addEventListener('pointerdown', (e) => {
      if (!this.isEnabledCheck()) return;
      if (e.button === 0 || e.button === 2 || e.button === 1) {
        this.isDraggingLook = true;
        this.activePointerId = e.pointerId;
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
        try {
          canvas.setPointerCapture(e.pointerId);
        } catch {
          // Ignore in headless/synthetic environments
        }
      }
    });

    window.addEventListener('pointermove', (e) => {
      if (!this.isEnabledCheck() || !this.isDraggingLook) return;
      if (this.activePointerId !== null && e.pointerId !== this.activePointerId) return;

      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;

      const sensitivity = 0.0032;
      this.yaw -= dx * sensitivity;
      this.pitch = clamp(this.pitch - dy * sensitivity, -1.48, 1.48);
    });

    const endDrag = (e: PointerEvent) => {
      if (this.activePointerId === null || e.pointerId === this.activePointerId) {
        this.isDraggingLook = false;
        this.activePointerId = null;
      }
    };
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);

    // Unreal Editor Scroll Wheel -> Adjust Camera Flight Speed!
    canvas.addEventListener(
      'wheel',
      (e) => {
        if (!this.isEnabledCheck()) return;
        e.preventDefault();
        const factor = e.deltaY < 0 ? 1.18 : 1 / 1.18;
        this.baseSpeedMps = clamp(this.baseSpeedMps * factor, 6.0, 260.0);
        if (this.onSpeedChanged) this.onSpeedChanged(this.baseSpeedMps);
      },
      { passive: false }
    );
  }

  /**
   * Places the Unreal Observer Camera on the EXACT same floor & lane directly behind `vehiclePos`,
   * clamping beneath any overhead 2nd-floor / tunnel ceiling slab so a floor never blocks the view!
   */
  public placeBehindVehicle(
    world: TrailCorridorWorld,
    vehiclePos: THREE.Vector3,
    distBack = 9.2
  ): void {
    const camX = vehiclePos.x;
    const camZ = vehiclePos.z + distBack;
    const carFloorY = world.sampleHeightRaw(
      vehiclePos.x,
      vehiclePos.z,
      vehiclePos.y - 0.15
    ).height;
    const rawCamFloorY = world.sampleHeightRaw(camX, camZ, vehiclePos.y + 0.35).height;
    const safeFloorY =
      Math.abs(rawCamFloorY - carFloorY) < 2.2 ? rawCamFloorY : carFloorY;

    // Always place camera on the SAME floor as the vehicle (`>= carFloorY + 1.55`) even if `camZ` is just behind the floor's aft edge!
    let desiredY = Math.max(vehiclePos.y + 2.25, carFloorY + 1.55, safeFloorY + 1.55);

    // Probe for any overhead stacked floor / snow-shed roof / mezzanine slab above car or camera!
    const ceilAtCar = world.sampleHeightRaw(vehiclePos.x, vehiclePos.z, vehiclePos.y + 5.6).height;
    const ceilAtCam = world.sampleHeightRaw(camX, camZ, vehiclePos.y + 5.6).height;
    let lowestOverheadSlab = Infinity;
    for (const cY of [ceilAtCar, ceilAtCam]) {
      if (cY > carFloorY + 2.6 && cY < vehiclePos.y + 9.5) {
        lowestOverheadSlab = Math.min(lowestOverheadSlab, cY);
      }
    }
    if (world.currentBiome === 'UNDERGROUND_MARKET') {
      lowestOverheadSlab = Math.min(lowestOverheadSlab, 7.8);
    } else if (world.currentBiome === 'SUBWAY_TBM_BORE' && vehiclePos.y < 5.0) {
      lowestOverheadSlab = Math.min(lowestOverheadSlab, 12.8);
    }
    if (lowestOverheadSlab < Infinity) {
      desiredY = Math.max(carFloorY + 1.4, Math.min(desiredY, lowestOverheadSlab - 1.42));
    }

    this.position.set(camX, desiredY, camZ);
    this.velocity.set(0, 0, 0);

    const lookZ = vehiclePos.z - 8.0;
    const dx = vehiclePos.x - camX;
    const dy = vehiclePos.y + 0.85 - desiredY;
    const dz = lookZ - camZ;
    const horiz = Math.max(0.1, Math.hypot(dx, dz));
    this.yaw = Math.atan2(-dx, -dz);
    this.pitch = clamp(Math.atan2(dy, horiz), -0.45, 0.25);
  }

  public placeAtCourseZ(world: TrailCorridorWorld, z: number, heightAboveGround = 4.6): void {
    const spec = world.getTrailSpec(z);
    let spawnX =
      spec.splitFactor > 0.25 ? spec.centerX - spec.splitOffset : spec.centerX;
    let groundY = world.sampleHeightRaw(spawnX, z, 2.0).height;
    if (world.currentBiome === 'CANYON_BRIDGES') {
      const isl = world.canyonBridgeBuilder.findNearestIslandSpawn(
        spawnX,
        z,
        (sz) => world.getTrailSpec(sz).centerX
      );
      spawnX = isl.x;
      groundY = Math.max(isl.y, 0.0);
    } else if (world.currentBiome === 'CLOCKWORK_FOUNDRY') {
      const gear = world.clockworkBuilder.findNearestGearSpawn(
        spawnX,
        z,
        (sz) => world.getTrailSpec(sz).centerX
      );
      spawnX = gear.x;
      groundY = Math.max(gear.y, 0.0);
    } else if (world.currentBiome === 'CARGO_MEGASHIPS') {
      const ship = world.cargoMegashipBuilder.findNearestShipSpawn(
        spawnX,
        z,
        (sz) => world.getTrailSpec(sz).centerX
      );
      spawnX = ship.x;
      groundY = Math.max(ship.y - 0.85, 1.5);
    } else if (world.currentBiome === 'RUNAWAY_TRAINS') {
      const tr = world.runawayTrainBuilder.findNearestTrainSpawn(
        spawnX,
        z,
        (sz) => world.getTrailSpec(sz).centerX
      );
      spawnX = tr.x;
      groundY = Math.max(tr.y - 0.85, 3.4);
    } else if (world.currentBiome === 'STRIP_MINE') {
      const q = world.stripMineBuilder.findNearestQuarrySpawn(
        spawnX,
        z,
        (sz) => world.getTrailSpec(sz).centerX
      );
      spawnX = q.x;
      groundY = Math.max(q.y - 0.85, 2.0);
    } else if (world.currentBiome === 'SKYSCRAPER_RIG') {
      const sk = world.skyscraperRigBuilder.findNearestSkyscraperSpawn(
        spawnX,
        z,
        (sz) => world.getTrailSpec(sz).centerX
      );
      spawnX = sk.x;
      groundY = Math.max(sk.y - 0.85, 0.0);
    } else if (world.currentBiome === 'AVALANCHE_GALLERY') {
      const av = world.avalancheGalleryBuilder.findNearestGallerySpawn(
        spawnX,
        z,
        (sz) => world.getTrailSpec(sz).centerX
      );
      spawnX = av.x;
      groundY = Math.max(av.y - 0.85, 0.0);
    } else if (world.currentBiome === 'SUBWAY_TBM_BORE') {
      const sb = world.subwayTbmBuilder.findNearestSubwaySpawn(
        spawnX,
        z,
        (sz) => world.getTrailSpec(sz).centerX
      );
      spawnX = sb.x;
      groundY = Math.max(sb.y - 0.85, 0.0);
    } else if (world.currentBiome === 'DYNAMITE_CLIFFSIDE') {
      const dc = world.dynamiteCliffsideBuilder.findNearestCliffsideSpawn(
        spawnX,
        z,
        (sz) => world.getTrailSpec(sz).centerX
      );
      spawnX = dc.x;
      groundY = dc.y - 0.85;
    } else if (world.currentBiome === 'ICE_GOLEM_GLACIER') {
      const ig = world.iceGolemBuilder.findNearestIceGolemSpawn(
        spawnX,
        z,
        (sz) => world.getTrailSpec(sz).centerX
      );
      spawnX = ig.x;
      groundY = ig.y - 0.82;
    } else if (world.currentBiome === 'OVERGROWN_RUINS_CITY') {
      const oc = world.overgrownCityBuilder.findNearestRuinedCitySpawn(
        spawnX,
        z,
        (sz) => world.getTrailSpec(sz).centerX
      );
      spawnX = oc.x;
      groundY = oc.y - 0.82;
    } else if (world.currentBiome === 'ROMAN_PARTHENON_HALLS') {
      const rp = world.romanParthenonBuilder.findNearestRomanHallSpawn(
        spawnX,
        z,
        (sz) => world.getTrailSpec(sz).centerX
      );
      spawnX = rp.x;
      groundY = rp.y - 0.82;
    } else if (world.currentBiome === 'SUNKEN_SHIPWRECK_REEF') {
      const sr = world.shipwreckReefBuilder.findNearestShipwreckSpawn(
        spawnX,
        z,
        (sz) => world.getTrailSpec(sz).centerX,
        (sx, sz) => world.sampleHeightRaw(sx, sz).height
      );
      spawnX = sr.x;
      groundY = sr.y - 0.82;
    } else if (world.currentBiome === 'GIANT_FUNGI_FOREST') {
      const gf = world.giantFungiBuilder.findNearestFungiSpawn(
        spawnX,
        z,
        (sz) => world.getTrailSpec(sz).centerX,
        (sx, sz) => world.sampleHeightRaw(sx, sz).height
      );
      spawnX = gf.x;
      groundY = gf.y - 0.82;
    }

    let camY = groundY + heightAboveGround;
    const overheadProbe = world.sampleHeightRaw(spawnX, z, groundY + 6.5).height;
    if (overheadProbe > groundY + 2.2 && overheadProbe < groundY + 10.0) {
      camY = Math.min(camY, overheadProbe - 1.45);
    }
    this.position.set(spawnX, camY, z);
    this.velocity.set(0, 0, 0);
    // Point camera along the natural curve of the trail ahead
    this.yaw = Math.atan2(spec.slopeX, 1.0);
    this.pitch = -0.12;
  }

  public getForwardVector(out = new THREE.Vector3()): THREE.Vector3 {
    this._euler.set(this.pitch, this.yaw, 0, 'YXZ');
    this._quat.setFromEuler(this._euler);
    return out.set(0, 0, -1).applyQuaternion(this._quat).normalize();
  }

  public step(
    dt: number,
    keys: ReadonlySet<string>,
    camera: THREE.PerspectiveCamera,
    world: TrailCorridorWorld
  ): void {
    // Optional Arrow-Key Look (convenient alongside mouse RMB/LMB drag)
    const keyTurnSpeed = 1.65;
    if (keys.has('ArrowLeft')) this.yaw += keyTurnSpeed * dt;
    if (keys.has('ArrowRight')) this.yaw -= keyTurnSpeed * dt;
    if (keys.has('ArrowUp')) this.pitch = clamp(this.pitch + keyTurnSpeed * 0.8 * dt, -1.48, 1.48);
    if (keys.has('ArrowDown')) this.pitch = clamp(this.pitch - keyTurnSpeed * 0.8 * dt, -1.48, 1.48);

    this._euler.set(this.pitch, this.yaw, 0, 'YXZ');
    this._quat.setFromEuler(this._euler);

    this._forward.set(0, 0, -1).applyQuaternion(this._quat).normalize();
    this._right.set(1, 0, 0).applyQuaternion(this._quat);
    this._right.y = 0;
    if (this._right.lengthSq() > 1e-5) this._right.normalize();

    const moveFwd = (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0);
    const moveRight = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0);
    const moveUp =
      (keys.has('KeyE') || keys.has('Space') ? 1 : 0) -
      (keys.has('KeyQ') || keys.has('KeyC') ? 1 : 0);

    const sprintMult = keys.has('ShiftLeft') || keys.has('ShiftRight') ? 3.2 : 1.0;
    const speed = this.baseSpeedMps * sprintMult;

    this._targetVel.set(0, 0, 0);
    this._targetVel.addScaledVector(this._forward, moveFwd);
    this._targetVel.addScaledVector(this._right, moveRight);
    this._targetVel.y += moveUp;

    if (this._targetVel.lengthSq() > 1.0) {
      this._targetVel.normalize();
    }
    this._targetVel.multiplyScalar(speed);

    // Responsive Unreal viewport damping
    const accelBlend = clamp(14.0 * dt, 0, 1);
    this.velocity.x = lerp(this.velocity.x, this._targetVel.x, accelBlend);
    this.velocity.y = lerp(this.velocity.y, this._targetVel.y, accelBlend);
    this.velocity.z = lerp(this.velocity.z, this._targetVel.z, accelBlend);

    this.position.addScaledVector(this.velocity, dt);

    // Keep within corridor bounds & gently above CURRENT floor skin (never snapping up onto higher stacked floors!)
    const spec = world.getTrailSpec(this.position.z);
    this.position.x = clamp(this.position.x, spec.centerX - 150, spec.centerX + 150);
    const camFloorRefY =
      moveUp < -0.1 || this._targetVel.y < -1.5 ? -48.0 : this.position.y - 0.45;
    const minGroundY =
      world.sampleHeightRaw(this.position.x, this.position.z, camFloorRefY).height + 0.65;
    if (this.position.y < minGroundY) {
      this.position.y = minGroundY;
      if (this.velocity.y < 0) this.velocity.y = 0;
    }
    this.position.y = Math.min(this.position.y, 240);

    camera.position.copy(this.position);
    camera.quaternion.copy(this._quat);
  }
}
