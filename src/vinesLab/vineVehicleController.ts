import * as THREE from 'three';
import { createProceduralTextureLibrary } from '../graphics/proceduralTextures';
import { VehicleRigidBody } from '../physics/vehiclePhysics';
import { FrontierBuggyVisual } from '../vehicle/buggyMesh';
import {
  VEHICLE_DESIGNS,
  VehicleDesignId,
  VehicleDesignPreset,
} from '../vehicle/vehicleConfigs';
import { StaticSupportCollider } from './vineArenaEnvironment';

export interface CarHardpointSpec {
  id: string;
  label: string;
  localPos: THREE.Vector3;
  localNormal: THREE.Vector3;
  isWindshield?: boolean;
}

interface CoverageZone {
  localPos: THREE.Vector3;
  isWindshield: boolean;
  covered: boolean;
}

export interface CarDriveInput {
  forward: number; // -1..1
  steer: number; // -1..1 (+1 left, -1 right)
  boost: boolean;
  brake: boolean;
}

export const CAR_BODY_ID = 'frontier_car';

export const CAR_GRAB_HARDPOINTS: readonly CarHardpointSpec[] = [
  {
    id: 'WINDSHIELD_CENTER',
    label: 'Windshield Glass Center',
    localPos: new THREE.Vector3(0.0, 0.76, -0.76),
    localNormal: new THREE.Vector3(0, 0.78, -0.62).normalize(),
    isWindshield: true,
  },
  {
    id: 'WINDSHIELD_L',
    label: 'Windshield Driver Side',
    localPos: new THREE.Vector3(-0.38, 0.75, -0.78),
    localNormal: new THREE.Vector3(-0.18, 0.76, -0.62).normalize(),
    isWindshield: true,
  },
  {
    id: 'WINDSHIELD_R',
    label: 'Windshield Passenger Side',
    localPos: new THREE.Vector3(0.38, 0.75, -0.78),
    localNormal: new THREE.Vector3(0.18, 0.76, -0.62).normalize(),
    isWindshield: true,
  },
  {
    id: 'HOOD_DECK',
    label: 'Composite Hood',
    localPos: new THREE.Vector3(0.0, 0.56, -1.38),
    localNormal: new THREE.Vector3(0, 0.96, -0.28).normalize(),
  },
  {
    id: 'FRONT_BULLBAR',
    label: 'Front Bullbar',
    localPos: new THREE.Vector3(0.0, 0.36, -2.02),
    localNormal: new THREE.Vector3(0, 0.25, -0.97).normalize(),
  },
  {
    id: 'APILLAR_L',
    label: 'Left A-Pillar Frame',
    localPos: new THREE.Vector3(-0.6, 0.76, -0.78),
    localNormal: new THREE.Vector3(-0.72, 0.55, -0.42).normalize(),
    isWindshield: true,
  },
  {
    id: 'APILLAR_R',
    label: 'Right A-Pillar Frame',
    localPos: new THREE.Vector3(0.6, 0.76, -0.78),
    localNormal: new THREE.Vector3(0.72, 0.55, -0.42).normalize(),
    isWindshield: true,
  },
  {
    id: 'ROOF_FL',
    label: 'Roof Rack Left',
    localPos: new THREE.Vector3(-0.48, 0.99, -0.15),
    localNormal: new THREE.Vector3(-0.25, 0.97, 0).normalize(),
  },
  {
    id: 'ROOF_FR',
    label: 'Roof Rack Right',
    localPos: new THREE.Vector3(0.48, 0.99, -0.15),
    localNormal: new THREE.Vector3(0.25, 0.97, 0).normalize(),
  },
  {
    id: 'DOOR_POD_L',
    label: 'Left Side Pod',
    localPos: new THREE.Vector3(-0.84, 0.38, 0.12),
    localNormal: new THREE.Vector3(-1, 0.12, 0).normalize(),
  },
  {
    id: 'DOOR_POD_R',
    label: 'Right Side Pod',
    localPos: new THREE.Vector3(0.84, 0.38, 0.12),
    localNormal: new THREE.Vector3(1, 0.12, 0).normalize(),
  },
  {
    id: 'REAR_SPARE',
    label: 'Rear Spare Tire Cradle',
    localPos: new THREE.Vector3(0.0, 0.68, 1.68),
    localNormal: new THREE.Vector3(0, 0.42, 0.91).normalize(),
  },
];

/**
 * Integrates the exact `FrontierBuggyVisual` vehicle (`NOMAD`, `TITAN`, `MANTIS`, `IRONCLAD`)
 * with a physical 3D Windshield Glass mesh, courtyard driving + boost vine-breaking physics,
 * 3D hull/windshield SDF for creeping vines, and 36-zone complete immobilization tracking.
 */
export class VineVehicleController {
  public readonly root = new THREE.Group();
  public readonly buggyVisual: FrontierBuggyVisual;
  public readonly windshieldMesh: THREE.Mesh;
  public readonly paintableCarMeshes: THREE.Object3D[] = [];

  public preset: VehicleDesignPreset = VEHICLE_DESIGNS[0];
  public readonly position = new THREE.Vector3(0.0, 0.72, 6.2);
  public readonly velocity = new THREE.Vector3();
  public readonly quaternion = new THREE.Quaternion();
  public headingYaw = Math.PI * 0.5; // +X/+Z convention: forward in car-local is -Z!
  public pitchAngle = 0;
  public rollAngle = 0;
  public speedMps = 0;
  public speedKmh = 0;
  public steerAngle = 0;

  public autoDriveEnabled = true;
  public carEnabled = true;
  public isDisabledByVines = false;
  public windshieldCoverage = 0; // 0..1
  public hullCoverage = 0; // 0..1
  public totalOvergrowth = 0; // 0..1 (1.0 = car completely disabled!)
  /** Number of coverage zones still exposed (drives how much extra creeper growth vines get) */
  public uncoveredZoneCount = 36;
  public activeVineTethers = 0;
  public vinesBrokenByCar = 0;

  public onCarDisabled: (() => void) | null = null;
  public onCarRecovered: (() => void) | null = null;

  private readonly rigidProxy: VehicleRigidBody;
  private readonly creepGroup = new THREE.Group();
  private readonly windshieldMat: THREE.MeshPhysicalMaterial;
  private readonly coverageZones: CoverageZone[] = [];
  private readonly accumVineForce = new THREE.Vector3();

  private autoWaypointIdx = 0;
  private wheelSpin = 0;
  private readonly waypoints: THREE.Vector3[] = [
    new THREE.Vector3(5.6, 0.72, 5.4),
    new THREE.Vector3(7.4, 0.72, 0.6),
    new THREE.Vector3(5.2, 0.72, -4.8),
    new THREE.Vector3(0.0, 0.72, -1.2),
    new THREE.Vector3(-5.8, 0.72, -2.4),
    new THREE.Vector3(-6.4, 0.72, 4.2),
    new THREE.Vector3(-0.8, 0.72, 5.8),
  ];

  private readonly _fwd = new THREE.Vector3();
  private readonly _right = new THREE.Vector3();
  private readonly _invQuat = new THREE.Quaternion();
  private readonly _euler = new THREE.Euler(0, 0, 0, 'YXZ');
  private readonly _tmpLocal = new THREE.Vector3();

  constructor() {
    const texLib = createProceduralTextureLibrary();
    this.buggyVisual = new FrontierBuggyVisual(texLib, this.creepGroup);
    this.rigidProxy = new VehicleRigidBody();
    this.root.add(this.buggyVisual.root);

    // Build Physical 3D Laminated Windshield Glass Panel across the A-pillars!
    this.windshieldMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(0x9ad8eb),
      emissive: new THREE.Color(0x0b2416),
      emissiveIntensity: 0.0,
      roughness: 0.12,
      metalness: 0.05,
      transmission: 0.58,
      transparent: true,
      opacity: 0.46,
      ior: 1.5,
      side: THREE.DoubleSide,
    });

    const wsGeo = this.createCurvedWindshieldGeometry();
    this.windshieldMesh = new THREE.Mesh(wsGeo, this.windshieldMat);
    this.windshieldMesh.name = 'CarWindshieldGlass';
    this.windshieldMesh.receiveShadow = true;
    this.buggyVisual.chassisGroup.add(this.windshieldMesh);

    // Collect all car & windshield meshes so raycasting can paint glitter or plant seeds directly onto the car!
    this.buggyVisual.chassisGroup.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        if (m.geometry && m.material && !(m.material as THREE.Material).blending) {
          this.paintableCarMeshes.push(m);
        }
      }
    });
    if (!this.paintableCarMeshes.includes(this.windshieldMesh)) {
      this.paintableCarMeshes.push(this.windshieldMesh);
    }

    this.buildCoverageZones();
    this.setVehicleDesign('NOMAD');
    this.resetCarPose(new THREE.Vector3(-1.2, 0.72, 5.8), -Math.PI * 0.48);
  }

  private createCurvedWindshieldGeometry(): THREE.BufferGeometry {
    // Sloped slightly-curved rally windshield spanning z: -1.12 (cowl) to -0.46 (roof header)
    const segX = 10;
    const segY = 6;
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    for (let iy = 0; iy <= segY; iy++) {
      const ty = iy / segY; // 0 = cowl base, 1 = roof bar
      const halfW = THREE.MathUtils.lerp(0.6, 0.54, ty);
      const baseY = THREE.MathUtils.lerp(0.51, 0.96, ty);
      const baseZ = THREE.MathUtils.lerp(-1.12, -0.46, ty);

      for (let ix = 0; ix <= segX; ix++) {
        const tx = ix / segX;
        const u = tx * 2 - 1; // -1..1
        const x = u * halfW;
        // Subtle aerodynamic wrap curve
        const zBow = (1 - u * u) * -0.055;
        const yBow = (1 - u * u) * 0.02;
        positions.push(x, baseY + yBow, baseZ + zBow);
        uvs.push(tx, ty);
      }
    }

    const row = segX + 1;
    for (let iy = 0; iy < segY; iy++) {
      for (let ix = 0; ix < segX; ix++) {
        const a = iy * row + ix;
        const b = a + 1;
        const c = (iy + 1) * row + ix;
        const d = c + 1;
        indices.push(a, b, c, b, d, c);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  private buildCoverageZones(): void {
    this.coverageZones.length = 0;

    // 1. 12 Windshield Glass Zones (3 rows x 4 columns across the driver & passenger sightline!)
    for (let r = 0; r < 3; r++) {
      const ty = (r + 0.5) / 3;
      const y = THREE.MathUtils.lerp(0.56, 0.93, ty);
      const z = THREE.MathUtils.lerp(-1.06, -0.52, ty);
      for (let c = 0; c < 4; c++) {
        const x = THREE.MathUtils.lerp(-0.46, 0.46, c / 3);
        this.coverageZones.push({
          localPos: new THREE.Vector3(x, y, z),
          isWindshield: true,
          covered: false,
        });
      }
    }

    // 2. 24 Exterior Hull, Engine Hood, Roof, Side Door & Wheel-Well Zones!
    const hullPts: [number, number, number][] = [
      // Hood & Front Air Intake (6)
      [-0.38, 0.44, -1.78],
      [0.0, 0.46, -1.85],
      [0.38, 0.44, -1.78],
      [-0.42, 0.54, -1.32],
      [0.0, 0.56, -1.35],
      [0.42, 0.54, -1.32],
      // Cabin Roof & Rollcage (6)
      [-0.45, 0.98, -0.22],
      [0.0, 0.99, -0.22],
      [0.45, 0.98, -0.22],
      [-0.45, 0.98, 0.36],
      [0.0, 0.99, 0.36],
      [0.45, 0.98, 0.36],
      // Left & Right Doors / Side Pods (6)
      [-0.82, 0.38, -0.45],
      [-0.84, 0.38, 0.18],
      [-0.78, 0.45, 0.82],
      [0.82, 0.38, -0.45],
      [0.84, 0.38, 0.18],
      [0.78, 0.45, 0.82],
      // 4 Wheel Wells + Rear Engine Deck (6)
      [-0.92, 0.22, -1.42],
      [0.92, 0.22, -1.42],
      [-0.94, 0.22, 1.42],
      [0.94, 0.22, 1.42],
      [-0.35, 0.62, 1.45],
      [0.35, 0.62, 1.45],
    ];

    for (const [x, y, z] of hullPts) {
      this.coverageZones.push({
        localPos: new THREE.Vector3(x, y, z),
        isWindshield: false,
        covered: false,
      });
    }
  }

  public setVehicleDesign(id: VehicleDesignId): VehicleDesignPreset {
    const found = VEHICLE_DESIGNS.find((d) => d.id === id) ?? VEHICLE_DESIGNS[0];
    this.preset = found;
    this.rigidProxy.applyPreset(found);
    this.buggyVisual.setVehicleDesign(found);

    // Adapt windshield height slightly for tall Titan/Ironclad vs low Mantis canopy
    if (id === 'TITAN' || id === 'IRONCLAD') {
      this.windshieldMesh.position.set(0, 0.08, 0.05);
      this.windshieldMesh.scale.set(1.12, 1.08, 1.0);
    } else if (id === 'MANTIS') {
      this.windshieldMesh.position.set(0, -0.05, -0.04);
      this.windshieldMesh.scale.set(0.92, 0.92, 1.05);
    } else {
      this.windshieldMesh.position.set(0, 0, 0);
      this.windshieldMesh.scale.set(1, 1, 1);
    }

    return found;
  }

  public resetCarPose(pos?: THREE.Vector3, yaw?: number): void {
    if (pos) this.position.copy(pos);
    if (yaw !== undefined) this.headingYaw = yaw;
    const rideHeight = this.preset.wheelRadius + this.preset.suspRestLength * 0.48;
    this.position.y = rideHeight;
    this.velocity.set(0, 0, 0);
    this.pitchAngle = 0;
    this.rollAngle = 0;
    this.speedMps = 0;
    this.speedKmh = 0;
    this.accumVineForce.set(0, 0, 0);
    this.isDisabledByVines = false;
    this.windshieldCoverage = 0;
    this.hullCoverage = 0;
    this.totalOvergrowth = 0;
    this.uncoveredZoneCount = this.coverageZones.length;
    this.syncTransforms(0.016, false, false);
  }

  /**
   * Accumulates world-space vine pull force onto the car chassis for this physics tick.
   */
  public addVineTensionForce(worldForce: THREE.Vector3): void {
    this.accumVineForce.add(worldForce);
  }

  /**
   * Exact analytical 3D Signed Distance Field of the Car Hull + Sloped Windshield Glass in Car-Local Space!
   * Used by `VineSimulationEngine` so vines growing on the car wrap seamlessly over the hood,
   * climb across the windshield glass, spread across the roof, and encase the doors & wheels.
   */
  public queryLocalCarSurface(
    localPt: THREE.Vector3,
    outLocalNormal: THREE.Vector3
  ): { distance: number; onWindshield: boolean } {
    let bestDist = Infinity;
    let bestNx = 0;
    let bestNy = 1;
    let bestNz = 0;
    let onWindshield = false;

    const evalRoundedBox = (
      cx: number,
      cy: number,
      cz: number,
      hx: number,
      hy: number,
      hz: number,
      roundR: number,
      isWs = false
    ) => {
      const lx = localPt.x - cx;
      const ly = localPt.y - cy;
      const lz = localPt.z - cz;
      const qx = Math.abs(lx) - hx;
      const qy = Math.abs(ly) - hy;
      const qz = Math.abs(lz) - hz;
      const ox = Math.max(qx, 0);
      const oy = Math.max(qy, 0);
      const oz = Math.max(qz, 0);
      const outLen = Math.hypot(ox, oy, oz);
      const d = outLen + Math.min(Math.max(qx, qy, qz), 0) - roundR;
      if (d < bestDist) {
        bestDist = d;
        onWindshield = isWs;
        if (outLen > 1e-5) {
          bestNx = ((lx >= 0 ? 1 : -1) * ox) / outLen;
          bestNy = ((ly >= 0 ? 1 : -1) * oy) / outLen;
          bestNz = ((lz >= 0 ? 1 : -1) * oz) / outLen;
        } else if (qy >= qx && qy >= qz) {
          bestNx = 0;
          bestNy = ly >= 0 ? 1 : -1;
          bestNz = 0;
        } else if (qx >= qz) {
          bestNx = lx >= 0 ? 1 : -1;
          bestNy = 0;
          bestNz = 0;
        } else {
          bestNx = 0;
          bestNy = 0;
          bestNz = lz >= 0 ? 1 : -1;
        }
      }
    };

    // 1. Lower Main Chassis Tub & Hood Deck
    evalRoundedBox(0, 0.28, -0.05, 0.72, 0.22, 1.88, 0.08, false);

    // 2. Sloped Windshield Wedge & Upper Cabin Greenhouse!
    //    Interpolate windshield plane between cowl (y=0.52, z=-1.12) and roof header (y=0.97, z=-0.46)
    const wsT = THREE.MathUtils.clamp((localPt.z - -1.12) / (-0.46 - -1.12), 0, 1);
    const wsY = THREE.MathUtils.lerp(0.52, 0.97, wsT);
    const wsZ = THREE.MathUtils.lerp(-1.12, -0.46, wsT);
    const clampedWsX = THREE.MathUtils.clamp(localPt.x, -0.56, 0.56);
    const dxWs = localPt.x - clampedWsX;
    const dyWs = localPt.y - wsY;
    const dzWs = localPt.z - wsZ;
    const dWs = Math.hypot(dxWs, dyWs, dzWs) - 0.045;
    if (dWs < bestDist) {
      bestDist = dWs;
      onWindshield = true;
      // Outward windshield normal (~55 deg upward/forward)
      const len = Math.hypot(dxWs, dyWs + 0.06, dzWs - 0.05) || 1;
      bestNx = dxWs / len;
      bestNy = (dyWs + 0.06) / len;
      bestNz = (dzWs - 0.05) / len;
      if (bestNy < 0.35 && Math.abs(localPt.x) < 0.54) {
        bestNx = 0;
        bestNy = 0.82;
        bestNz = -0.57;
      }
    }

    // 3. Cabin Roof & Rollcage Deck
    evalRoundedBox(0, 0.76, 0.12, 0.56, 0.2, 0.58, 0.06, false);

    // 4. Four Wide-Track Wheels / Fenders
    const wheelCoords: [number, number][] = [
      [-0.95, -1.46],
      [0.95, -1.46],
      [-0.97, 1.44],
      [0.97, 1.44],
    ];
    for (const [wx, wz] of wheelCoords) {
      evalRoundedBox(wx, -0.16, wz, 0.16, 0.38, 0.38, 0.07, false);
    }

    outLocalNormal.set(bestNx, bestNy, bestNz).normalize();
    return { distance: bestDist, onWindshield };
  }

  /**
   * Computes exact Windshield & Total Car Coverage % from all vine nodes attached to the car,
   * and triggers Complete Car Immobilization (`isDisabledByVines`) when fully overgrown!
   */
  public evaluateVineOvergrowth(
    carAttachedLocalPoints: readonly THREE.Vector3[]
  ): void {
    let wsCovered = 0;
    let wsTotal = 0;
    let hullCovered = 0;
    let hullTotal = 0;

    const coverRadSq = 0.46 * 0.46;

    for (let z = 0; z < this.coverageZones.length; z++) {
      const zone = this.coverageZones[z];
      let hit = false;
      for (let p = 0; p < carAttachedLocalPoints.length; p++) {
        if (zone.localPos.distanceToSquared(carAttachedLocalPoints[p]) <= coverRadSq) {
          hit = true;
          break;
        }
      }
      zone.covered = hit;
      if (zone.isWindshield) {
        wsTotal++;
        if (hit) wsCovered++;
      } else {
        hullTotal++;
        if (hit) hullCovered++;
      }
    }

    this.windshieldCoverage = wsTotal > 0 ? wsCovered / wsTotal : 0;
    this.hullCoverage = hullTotal > 0 ? hullCovered / hullTotal : 0;
    this.uncoveredZoneCount = Math.max(0, wsTotal + hullTotal - wsCovered - hullCovered);

    // Combined immobilization progress (reaches 100% when windshield + body are heavily covered!)
    const rawProgress = this.windshieldCoverage * 0.46 + this.hullCoverage * 0.54;
    this.totalOvergrowth = THREE.MathUtils.clamp(rawProgress / 0.86, 0, 1.0);

    // Tint & cloud the 3D windshield glass progressively as vines smother it!
    this.windshieldMat.opacity = THREE.MathUtils.lerp(0.44, 0.86, this.windshieldCoverage);
    this.windshieldMat.roughness = THREE.MathUtils.lerp(0.12, 0.72, this.windshieldCoverage);
    this.windshieldMat.color.setRGB(
      THREE.MathUtils.lerp(0.6, 0.22, this.windshieldCoverage),
      THREE.MathUtils.lerp(0.85, 0.48, this.windshieldCoverage),
      THREE.MathUtils.lerp(0.92, 0.24, this.windshieldCoverage)
    );
    this.windshieldMat.emissiveIntensity = this.windshieldCoverage * 0.35;

    // Trigger Complete Vehicle Disable at 100% Overgrowth (and recover if pruned below 60%)!
    if (!this.isDisabledByVines && this.totalOvergrowth >= 0.995) {
      this.isDisabledByVines = true;
      if (this.onCarDisabled) this.onCarDisabled();
    } else if (this.isDisabledByVines && this.totalOvergrowth < 0.6) {
      this.isDisabledByVines = false;
      if (this.onCarRecovered) this.onCarRecovered();
    }
  }

  /**
   * Finds the best local Point on an UNCOVERED Windshield or Hull Zone so vines creeping on the car
   * actively seek out and smother the windshield and remaining exposed body panels!
   */
  public findUncoveredTargetLocal(fromLocal: THREE.Vector3, outDirLocal: THREE.Vector3): boolean {
    let bestScore = Infinity;
    let found = false;

    for (let i = 0; i < this.coverageZones.length; i++) {
      const z = this.coverageZones[i];
      if (z.covered) continue;
      const d = fromLocal.distanceTo(z.localPos);
      if (d < 0.08) continue;
      // Strongly prioritize covering the Windshield first, then nearest uncovered hull panel!
      const score = d * (z.isWindshield ? 0.58 : 1.0);
      if (score < bestScore) {
        bestScore = score;
        outDirLocal.subVectors(z.localPos, fromLocal).normalize();
        found = true;
      }
    }
    return found;
  }

  /**
   * Steps real-time Car Driving Physics, Engine vs. Vine Pull-Force Competition,
   * Obstacle Avoidance, and Articulated 4-Wheel Suspension!
   */
  public stepPhysics(
    dt: number,
    _elapsed: number,
    playerInput: CarDriveInput,
    staticColliders: readonly StaticSupportCollider[]
  ): void {
    if (!this.carEnabled) {
      this.root.visible = false;
      this.accumVineForce.set(0, 0, 0);
      return;
    }
    this.root.visible = true;

    const subDt = Math.min(dt, 0.033);
    const hasManualInput =
      Math.abs(playerInput.forward) > 0.05 ||
      Math.abs(playerInput.steer) > 0.05 ||
      playerInput.boost ||
      playerInput.brake;

    // Forward unit vector in world space (FrontierBuggyVisual forward is local -Z!)
    this._fwd.set(-Math.sin(this.headingYaw), 0, -Math.cos(this.headingYaw));
    this._right.set(Math.cos(this.headingYaw), 0, -Math.sin(this.headingYaw));

    let throttle = 0;
    let steerCmd = 0;
    let isBraking = playerInput.brake;
    let isBoosting = false;

    if (this.isDisabledByVines) {
      // COMPLETELY DISABLED BY VINE OVERGROWTH: Engine dead, wheels bound by woody stems!
      throttle = 0;
      steerCmd = 0;
      isBraking = true;
      isBoosting = false;
    } else if (hasManualInput) {
      throttle = playerInput.forward;
      steerCmd = playerInput.steer;
      isBoosting = playerInput.boost && throttle >= 0;
    } else if (this.autoDriveEnabled) {
      // Autonomous Test Driver: steers around sanctuary waypoints & punches boost when snared to try breaking vines!
      const wp = this.waypoints[this.autoWaypointIdx];
      const toWpX = wp.x - this.position.x;
      const toWpZ = wp.z - this.position.z;
      const distWp = Math.hypot(toWpX, toWpZ);
      if (distWp < 2.2) {
        this.autoWaypointIdx = (this.autoWaypointIdx + 1) % this.waypoints.length;
      }

      const invD = 1 / Math.max(0.1, distWp);
      const dirX = toWpX * invD;
      const dirZ = toWpZ * invD;
      const crossY = this._fwd.z * dirX - this._fwd.x * dirZ;
      const dotF = this._fwd.x * dirX + this._fwd.z * dirZ;

      steerCmd = THREE.MathUtils.clamp(crossY * 2.4 + (dotF < 0 ? (crossY >= 0 ? 1 : -1) : 0), -1, 1);
      throttle = Math.abs(steerCmd) > 0.75 ? 0.58 : 0.78;

      // When vines grab the car, the driver floors the throttle (+ bursts of boost) to rip & break the vines!
      if (this.activeVineTethers > 0 && this.totalOvergrowth < 0.75) {
        throttle = 1.0;
        isBoosting = Math.sin(_elapsed * 2.6) > 0.25;
      }
    }

    // Progressive engine power loss as vines choke the air intake & snag the axles. Deliberately
    // BACK-LOADED: a partly colonised car still drives nearly normally (the body panels it is
    // wearing are just weight), and the engine only really dies as coverage approaches total.
    const chokeFactor = Math.max(0.1, 1.0 - Math.pow(this.totalOvergrowth, 2.6) * 0.88);
    const enginePeakForceN =
      (this.preset.peakTorqueNm * this.preset.finalDrive * 2.35) *
      (isBoosting ? 1.58 : 1.0) *
      chokeFactor;

    const effectiveMass = this.preset.massKg;

    // Smooth steering rack
    const maxSteer = 0.56 * (1.0 - this.totalOvergrowth * 0.55);
    const targetSteer = steerCmd * maxSteer;
    this.steerAngle += (targetSteer - this.steerAngle) * Math.min(1, subDt * 9.0);

    // Longitudinal drive force + braking + rolling resistance
    const signedFwdSpeed = this.velocity.dot(this._fwd);
    let driveForce = throttle * enginePeakForceN;

    // Cap natural cruising top speed (~8.8 m/s = ~32 km/h in courtyard, ~12.5 m/s on Boost!)
    const maxCruiseMps = (isBoosting ? 11.8 : 7.6) * (0.35 + 0.65 * chokeFactor);
    if (throttle > 0 && signedFwdSpeed > maxCruiseMps) {
      driveForce *= Math.max(0, 1.0 - (signedFwdSpeed - maxCruiseMps) * 0.8);
    } else if (throttle < 0 && signedFwdSpeed < -5.2) {
      driveForce = 0;
    }

    // Apply Engine Drive Force
    this.velocity.addScaledVector(this._fwd, (driveForce / effectiveMass) * subDt);

    // Apply Real World-Space Vine Tether Pull Force!
    // (Scaled so 1 vine tugs noticeably, 3-4 vines drag hard, while full V8 throttle + boost can stretch & SNAP vines!)
    const vineForceScale = 14.5;
    this.velocity.addScaledVector(
      this.accumVineForce,
      ((vineForceScale / effectiveMass) * subDt)
    );

    // Lateral Tire Grip (prevents ice-skating sideways while allowing slight dirt slip under vine yank!)
    const latSpeed = this.velocity.dot(this._right);
    const latGrip = Math.min(1, subDt * 9.5 * this.preset.gripBias);
    this.velocity.addScaledVector(this._right, -latSpeed * latGrip);

    // Rolling drag + Vine Wheel-Entanglement Drag + Disabled Lock!
    const baseDrag = isBraking ? 4.8 : Math.abs(throttle) < 0.05 ? 1.85 : 0.42;
    // Worn vines are extra weight and windage, not a brake: gentle drag until the car is fully
    // smothered. The *actual* stopping power has to come from vine tension + coverage choke.
    const vineWheelDrag = this.totalOvergrowth * 0.9 + (this.isDisabledByVines ? 14.0 : 0);
    this.velocity.multiplyScalar(Math.exp(-(baseDrag + vineWheelDrag) * subDt));
    this.velocity.y = 0;

    // Bicycle-Model Heading Yaw Update
    const wheelbase = Math.abs(this.preset.wheelbaseHalfF) + Math.abs(this.preset.wheelbaseHalfR);
    const turnRate = (this.velocity.dot(this._fwd) / Math.max(2.2, wheelbase)) * Math.tan(this.steerAngle);
    this.headingYaw += turnRate * subDt;

    // Integrate Position
    this.position.addScaledVector(this.velocity, subDt);

    // Keep car cleanly inside the 34m x 30m Sanctuary Courtyard & outside static stone columns/walls!
    this.resolveCourtyardCollisions(staticColliders);

    const rideHeight = this.preset.wheelRadius + this.preset.suspRestLength * 0.48;
    this.position.y = rideHeight;

    this.speedMps = this.velocity.length();
    this.speedKmh = this.speedMps * 3.6;
    this.wheelSpin += (this.velocity.dot(this._fwd) / Math.max(0.3, this.preset.wheelRadius)) * subDt;

    // Dynamic Suspension Squat/Dive & Roll from Acceleration + Vine Tugging!
    const vinePitchPull = this.accumVineForce.dot(this._fwd) * 0.00018;
    const vineRollPull = this.accumVineForce.dot(this._right) * 0.00025;
    const targetPitch = THREE.MathUtils.clamp(-throttle * 0.038 + vinePitchPull, -0.1, 0.1);
    const targetRoll = THREE.MathUtils.clamp(
      -turnRate * this.speedMps * 0.014 + vineRollPull,
      -0.12,
      0.12
    );
    this.pitchAngle += (targetPitch - this.pitchAngle) * Math.min(1, subDt * 8.0);
    this.rollAngle += (targetRoll - this.rollAngle) * Math.min(1, subDt * 8.0);

    this.accumVineForce.set(0, 0, 0);
    this.syncTransforms(subDt, isBraking, isBoosting);
  }

  private resolveCourtyardCollisions(staticColliders: readonly StaticSupportCollider[]): void {
    // Courtyard perimeter guard
    const maxX = 14.2;
    const maxZ = 12.2;
    if (Math.abs(this.position.x) > maxX) {
      this.position.x = Math.sign(this.position.x) * maxX;
      this.velocity.x *= -0.35;
    }
    if (this.position.z > maxZ) {
      this.position.z = maxZ;
      this.velocity.z *= -0.35;
    }
    if (this.position.z < -7.2) {
      this.position.z = -7.2;
      this.velocity.z *= -0.35;
    }

    // Smooth circle-vs-column/wall pushout in XZ so the car never clips stone architecture
    const carHorizRad = 1.42;
    for (let i = 0; i < staticColliders.length; i++) {
      const col = staticColliders[i];
      if (col.id === 'floor_slab') continue;
      // Skip overhead crossbeams/arches higher than the car's roof!
      if (col.kind === 'BOX' && col.center.y - col.params.y > 1.85) continue;
      if (col.kind !== 'BOX' && col.center.y > 2.2) continue;

      if (col.kind === 'BOX') {
        const dx = this.position.x - col.center.x;
        const dz = this.position.z - col.center.z;
        const cx = THREE.MathUtils.clamp(dx, -col.params.x, col.params.x);
        const cz = THREE.MathUtils.clamp(dz, -col.params.z, col.params.z);
        const rx = dx - cx;
        const rz = dz - cz;
        const d = Math.hypot(rx, rz);
        if (d < carHorizRad) {
          const nx = d > 1e-4 ? rx / d : 0;
          const nz = d > 1e-4 ? rz / d : 1;
          this.position.x += nx * (carHorizRad - d);
          this.position.z += nz * (carHorizRad - d);
          const vn = this.velocity.x * nx + this.velocity.z * nz;
          if (vn < 0) {
            this.velocity.x -= nx * vn * 1.2;
            this.velocity.z -= nz * vn * 1.2;
          }
        }
      } else if (col.kind === 'CYLINDER_Y') {
        const rx = this.position.x - col.center.x;
        const rz = this.position.z - col.center.z;
        const d = Math.hypot(rx, rz);
        const minD = carHorizRad + col.params.x;
        if (d < minD) {
          const nx = d > 1e-4 ? rx / d : 0;
          const nz = d > 1e-4 ? rz / d : 1;
          this.position.x += nx * (minD - d);
          this.position.z += nz * (minD - d);
          const vn = this.velocity.x * nx + this.velocity.z * nz;
          if (vn < 0) {
            this.velocity.x -= nx * vn * 1.2;
            this.velocity.z -= nz * vn * 1.2;
          }
        }
      }
    }
  }

  private syncTransforms(dt: number, isBraking: boolean, isBoosting: boolean): void {
    this._euler.set(this.pitchAngle, this.headingYaw, this.rollAngle);
    this.quaternion.setFromEuler(this._euler);

    this.rigidProxy.position.copy(this.position);
    this.rigidProxy.quaternion.copy(this.quaternion);
    this.rigidProxy.linearVelocity.copy(this.velocity);
    this.rigidProxy.isBoosting = isBoosting && !this.isDisabledByVines;

    const baseSusp = this.preset.suspRestLength * 0.56;
    for (let i = 0; i < 4; i++) {
      const w = this.rigidProxy.wheels[i];
      const isFront = i < 2;
      const isLeft = i % 2 === 0;
      const pitchShift = (isFront ? -1 : 1) * this.pitchAngle * 0.9;
      const rollShift = (isLeft ? -1 : 1) * this.rollAngle * 0.8;
      w.suspensionLength = THREE.MathUtils.clamp(baseSusp + pitchShift + rollShift, 0.28, 0.78);
      w.steerAngle = isFront ? this.steerAngle : 0;
      w.spinAngle = this.wheelSpin;
    }

    this.buggyVisual.syncWithPhysics(this.rigidProxy, dt, isBraking);
  }

  public worldToLocal(worldPt: THREE.Vector3, outLocal: THREE.Vector3): THREE.Vector3 {
    this._invQuat.copy(this.quaternion).invert();
    return outLocal.copy(worldPt).sub(this.position).applyQuaternion(this._invQuat);
  }

  public localToWorld(localPt: THREE.Vector3, outWorld: THREE.Vector3): THREE.Vector3 {
    return outWorld.copy(localPt).applyQuaternion(this.quaternion).add(this.position);
  }

  public getNearestHardpointToWorld(worldPt: THREE.Vector3): CarHardpointSpec {
    this.worldToLocal(worldPt, this._tmpLocal);
    let best = CAR_GRAB_HARDPOINTS[0];
    let bestDistSq = Infinity;
    for (let i = 0; i < CAR_GRAB_HARDPOINTS.length; i++) {
      const hp = CAR_GRAB_HARDPOINTS[i];
      const dSq = hp.localPos.distanceToSquared(this._tmpLocal);
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        best = hp;
      }
    }
    return best;
  }
}
