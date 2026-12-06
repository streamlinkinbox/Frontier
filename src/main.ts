import './style.css';
import * as THREE from 'three';
import { clamp, lerp } from './math/noise';
import { createProceduralTextureLibrary } from './graphics/proceduralTextures';
import {
  BIOME_SPECS,
  BiomeId,
  CrisscrossRootBridge,
  HollowLogTunnel,
  TrailCorridorWorld,
  WorldObstacle,
} from './world/trailCorridor';
import { VehicleControls, VehicleRigidBody } from './physics/vehiclePhysics';
import { VEHICLE_DESIGNS, VehicleDesignId } from './vehicle/vehicleConfigs';
import { VineEcosystem } from './vines/vineSystem';
import { FrontierBuggyVisual } from './vehicle/buggyMesh';
import { OffroadParticleSystem, RallyVineAudioEngine } from './graphics/particlesAndAudio';
import { UnrealObserverCamera } from './camera/unrealCamera';
import { ExploreMode, ExpeditionHud } from './ui/hud';
import { LightingPropShowcase } from './ui/lightingPropShowcase';
import { ArchitecturalLightingLibrary } from './world/architecturalLightingProps';
import { IndustrialCranesLibrary } from './world/industrialCranesProps';
import { IndustrialRobotsLibrary } from './world/industrialRobotsProps';

const BIOME_ORDER: BiomeId[] = [
  'FOREST',
  'SWAMP',
  'DESERT',
  'DEADWOOD',
  'SINGULARITY',
  'GIANT_LOG',
  'GLACIAL_ICE',
  'CARNIVOROUS_BOG',
  'UNDERGROUND_MARKET',
  'CANYON_BRIDGES',
  'CLOCKWORK_FOUNDRY',
  'CARGO_MEGASHIPS',
  'RUNAWAY_TRAINS',
  'STRIP_MINE',
  'SKYSCRAPER_RIG',
  'AVALANCHE_GALLERY',
  'SUBWAY_TBM_BORE',
  'DYNAMITE_CLIFFSIDE',
  'ICE_GOLEM_GLACIER',
  'OVERGROWN_RUINS_CITY',
  'ROMAN_PARTHENON_HALLS',
  'SUNKEN_SHIPWRECK_REEF',
  'GIANT_FUNGI_FOREST',
];
const LEVEL_PORTAL_Z = -860;

class FrontierSimulationApp {
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private hemiLight: THREE.HemisphereLight;
  private sunLight: THREE.DirectionalLight;
  private sunTarget: THREE.Object3D;
  private skyDome: THREE.Mesh;
  private skyMat: THREE.ShaderMaterial;

  private world: TrailCorridorWorld;
  private vehicle: VehicleRigidBody;
  private vines: VineEcosystem;
  private buggyVisual: FrontierBuggyVisual;
  private particles: OffroadParticleSystem;
  private audio: RallyVineAudioEngine;
  private unrealCam: UnrealObserverCamera;
  private hud: ExpeditionHud;
  private lightingShowcase: LightingPropShowcase;

  private exploreMode: ExploreMode = 'UNREAL_CAMERA';
  private keys = new Set<string>();
  private controls: VehicleControls = {
    throttle: 0,
    brake: 0,
    steer: 0,
    handbrake: false,
    boost: false,
  };

  private camCurrentPos = new THREE.Vector3(0, 4.5, 7.5);
  private camCurrentLook = new THREE.Vector3(0, 1.5, -10);

  private physicsAccumulator = 0;
  private elapsedTime = 0;
  private lastFrameTime = performance.now();
  private portalWarpCooldown = 0;
  private cliffFallTimer = 0;
  private _stormFogBase = new THREE.Color();
  private _lightningTint = new THREE.Color(0xdcf8ff);

  private nearbyObstaclesCache: WorldObstacle[] = [];
  private nearbyHollowLogsCache: HollowLogTunnel[] = [];
  private nearbyRootBridgesCache: CrisscrossRootBridge[] = [];

  constructor() {
    const appEl = document.getElementById('app')!;
    const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;

    this.scene = new THREE.Scene();
    const textures = createProceduralTextureLibrary();
    this.scene.environment = textures.skyEnvMap;
    this.scene.environmentIntensity = 0.72;
    this.scene.fog = new THREE.FogExp2(0xc5bf9e, 0.0034);

    const skyGeo = new THREE.SphereGeometry(720, 24, 16);
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uSunDir: { value: new THREE.Vector3(-0.42, 0.68, -0.6).normalize() },
        uHorizon: { value: new THREE.Color(0.82, 0.78, 0.64) },
        uZenith: { value: new THREE.Color(0.27, 0.49, 0.62) },
      },
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vWorldDir = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec3 vWorldDir;
        uniform vec3 uSunDir;
        uniform vec3 uHorizon;
        uniform vec3 uZenith;
        void main() {
          vec3 d = normalize(vWorldDir);
          float h = clamp(d.y, 0.0, 1.0);
          vec3 col = mix(uHorizon, uZenith, pow(h, 0.56));
          float sunAmt = max(dot(d, uSunDir), 0.0);
          col += vec3(1.0, 0.87, 0.58) * (pow(sunAmt, 24.0) * 0.78 + pow(sunAmt, 4.0) * 0.22);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.skyDome = new THREE.Mesh(skyGeo, this.skyMat);
    this.scene.add(this.skyDome);

    this.camera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.25, 820);

    this.hemiLight = new THREE.HemisphereLight(0xdce8dc, 0x3e3b26, 0.94);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff0cc, 3.0);
    this.sunTarget = new THREE.Object3D();
    this.scene.add(this.sunLight);
    this.scene.add(this.sunTarget);
    this.sunLight.target = this.sunTarget;

    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 6;
    this.sunLight.shadow.camera.far = 225;
    const shadowHalf = 82;
    this.sunLight.shadow.camera.left = -shadowHalf;
    this.sunLight.shadow.camera.right = shadowHalf;
    this.sunLight.shadow.camera.top = shadowHalf;
    this.sunLight.shadow.camera.bottom = -shadowHalf;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.04;

    this.world = new TrailCorridorWorld(textures);
    this.scene.add(this.world.group);

    this.vehicle = new VehicleRigidBody();
    // Protect parked showcase car while observing in Unreal Free-Cam
    this.vehicle.passiveObserverProtection = true;

    this.vines = new VineEcosystem(textures);
    this.scene.add(this.vines.group);

    this.world.onChunkSpawned((chunkIndex, anchors, rootAnchors) => {
      this.vines.spawnForChunk(chunkIndex, anchors, rootAnchors, this.world);
    });
    this.world.onChunkRemoved((chunkIndex) => {
      this.vines.removeChunkVines(chunkIndex);
    });

    this.buggyVisual = new FrontierBuggyVisual(textures, this.vines.chassisCreepGroup);
    this.scene.add(this.buggyVisual.root);

    this.particles = new OffroadParticleSystem(textures);
    this.scene.add(this.particles.points);
    this.scene.add(this.particles.pollenPoints);

    this.audio = new RallyVineAudioEngine();
    // Start muted in Observer Mode so inspecting levels is peaceful unless toggled ON
    this.audio.toggleMute();

    this.unrealCam = new UnrealObserverCamera(canvas, () => this.exploreMode === 'UNREAL_CAMERA');

    this.hud = new ExpeditionHud(appEl, this.vines, {
      onSelectBiome: (biome) => this.loadBiomeLevel(biome),
      onCycleNextBiome: () => this.cycleNextBiomeLevel(),
      onJumpCourseZ: (targetZ, label) => this.jumpObserverToCourseZ(targetZ, label),
      onJumpForwardDelta: (deltaM) => {
        const curZ =
          this.exploreMode === 'UNREAL_CAMERA' ? this.unrealCam.position.z : this.vehicle.position.z;
        this.jumpObserverToCourseZ(curZ - deltaM, `JUMPED +${deltaM}m DOWN COURSE`);
      },
      onSummonVehicleHere: () => this.placeVehicleInFrontOfObserver(),
      onToggleExploreMode: () => this.toggleExploreMode(),
      onSelectVehicle: (id) => this.selectVehicleDesign(id),
      onToggleAudio: () => {
        this.audio.unlock();
        return this.audio.toggleMute();
      },
      onChangeFlySpeed: (spd) => {
        this.unrealCam.baseSpeedMps = spd;
      },
      onOpenFoundryShowcase: () => {
        this.lightingShowcase.setOpen(true, 'FOUNDRY');
      },
      onOpenCranesShowcase: () => {
        this.lightingShowcase.setOpen(true, 'CRANES');
      },
      onOpenRobotsShowcase: () => {
        this.lightingShowcase.setOpen(true, 'ROBOTS');
      },
      onOpenFactoryShowcase: () => {
        this.lightingShowcase.setOpen(true, 'FACTORY');
      },
      onOpenContainersShowcase: () => {
        this.lightingShowcase.setOpen(true, 'CONTAINERS');
      },
      onOpenLightingShowcase: () => {
        this.lightingShowcase.setOpen(true, 'LIGHTING');
      },
    });

    this.lightingShowcase = new LightingPropShowcase(
      appEl,
      this.renderer,
      new ArchitecturalLightingLibrary(),
      new IndustrialCranesLibrary(),
      new IndustrialRobotsLibrary(),
      this.world.cargoMegashipBuilder.factoryLibrary,
      this.world.cargoMegashipBuilder.foundryLibrary
    );
    this.hud.setVisible(!this.lightingShowcase.isOpen);
    this.lightingShowcase.onToggleStateChange = (open) => {
      this.hud.setVisible(!open);
    };
    this.lightingShowcase.onJumpToCranesWorld = () => {
      this.loadBiomeLevel('CARGO_MEGASHIPS');
      this.hud.showCallout(
        'MEGA-FOUNDRY, CONTINUOUS CASTER, CRANES, ROBOTS & PIPING DEPLOYED ON MEGASHIPS!'
      );
    };
    this.lightingShowcase.onJumpToMarketWorld = () => {
      this.loadBiomeLevel('UNDERGROUND_MARKET');
      this.hud.showCallout(
        'ALL 17 ARCHITECTURAL LIGHTING PROPS INSTALLED OVERHEAD IN UNDERGROUND MARKET!'
      );
    };

    this.unrealCam.onSpeedChanged = (spd) => {
      this.hud.syncFlySpeedUI(spd);
    };

    // Ambient World Visual FX (Falling Trees & Martian Sandstorm Lightning Strikes!)
    this.world.onTreeStartFalling = (basePos) => {
      this.particles.emitImpactDust(basePos, 1.0);
      this.audio.playTimberCrackSound();
    };
    this.world.onTreeSlamImpact = (impactPos) => {
      this.particles.emitTimberSlamShockwave(impactPos);
      this.audio.playTimberSlamSound();
    };
    this.world.singularityBuilder.onLightningStrike = (strikePos: THREE.Vector3) => {
      const dist = strikePos.distanceTo(this.camera.position);
      const intensity = clamp(1.25 - dist / 140.0, 0.45, 1.25);
      this.particles.emitImpactDust(strikePos, 1.45);
      this.audio.playThunderStrikeSound(intensity);
    };
    this.world.giantLogBuilder.onWormStrikeVehicle = (strikePos: THREE.Vector3) => {
      this.particles.emitImpactDust(strikePos, 1.15);
      this.audio.playVineLatchSound();
      this.hud.showCallout('PARASITE LOG-WORM LATCHED · BOOST [SHIFT] TO BREAK FREE!');
    };
    this.world.giantLogBuilder.onVehicleStuckInWeb = (stuckPos: THREE.Vector3) => {
      this.particles.emitImpactDust(stuckPos, 1.1);
      this.audio.playVineLatchSound();
      this.hud.showCallout('STUCK IN SPIDERWEB NETWORK · MASH [SHIFT] BOOST & [W/A/D] TO RIP FREE!');
    };
    this.world.giantLogBuilder.onVehicleBreakFreeWeb = (freePos: THREE.Vector3) => {
      this.particles.emitImpactDust(freePos, 1.35);
      this.audio.playVineSnapSound(true);
      this.hud.showCallout('TORE FREE FROM SPIDERWEB!');
    };
    this.world.giantLogBuilder.onMushroomBounce = (mushPos: THREE.Vector3) => {
      this.particles.emitImpactDust(mushPos, 1.25);
      this.audio.playFuelPickupSound();
      this.hud.showCallout('GIANT JELLY-CAP MUSHROOM LAUNCH!');
    };
    this.world.giantLogBuilder.onPuffballBurst = (puffPos: THREE.Vector3) => {
      this.particles.emitTimberSlamShockwave(puffPos);
      this.audio.playTimberCrackSound();
      this.hud.showCallout('SPORE PUFFBALL RUPTURED!');
    };
    this.world.glacialIceBuilder.onIceFractureBurst = (fracturePos: THREE.Vector3) => {
      const dist = fracturePos.distanceTo(this.camera.position);
      if (dist < 115) {
        this.particles.emitIceShatterBurst(fracturePos, 18);
        this.audio.playIceFracturePingSound(clamp(1.1 - dist / 115, 0.25, 1.0));
      }
    };
    this.world.glacialIceBuilder.onIcicleShatterSlam = (
      impactPos: THREE.Vector3,
      kind: 'POINTY_ICICLE' | 'ICE_BLOCK'
    ) => {
      const dist = impactPos.distanceTo(this.camera.position);
      if (dist < 130) {
        this.particles.emitIceShatterBurst(impactPos, kind === 'ICE_BLOCK' ? 36 : 26);
        this.audio.playIcicleShatterSound(clamp(1.2 - dist / 130, 0.3, 1.15));
      }
      if (dist < 42 && this.exploreMode === 'PEACEFUL_DRIVE') {
        this.hud.showCallout(
          kind === 'POINTY_ICICLE'
            ? 'FALLING CAVE ICICLE IMPALED ICE FLOOR!'
            : 'GLACIAL CAVE ICE BLOCK CRASHED DOWN!'
        );
      }
    };
    this.world.glacialIceBuilder.onVehicleCrossOpenCrack = (joltPos: THREE.Vector3) => {
      this.particles.emitIceShatterBurst(joltPos, 22);
      this.audio.playIceFracturePingSound(0.95);
      this.hud.showCallout('SLIPPERY ICE FRACTURE JOLT · COUNTER-STEER ON BLACK ICE!');
    };
    this.world.carnivorousBogBuilder.onFlytrapSnapShut = (
      snapPos: THREE.Vector3,
      caughtVehicle: boolean
    ) => {
      const dist = snapPos.distanceTo(this.camera.position);
      if (dist < 115) {
        this.particles.emitCarnivorousMistBurst(snapPos, true, caughtVehicle ? 34 : 22);
        this.audio.playFlytrapSnapSound(clamp(1.15 - dist / 115, 0.25, 1.1));
      }
      if (caughtVehicle) {
        this.hud.showCallout('CAUGHT IN COLOSSAL FLYTRAP JAWS · MASH [SHIFT] BOOST TO RIP FREE!');
      }
    };
    this.world.carnivorousBogBuilder.onVehicleBreakFreeFlytrap = (freePos: THREE.Vector3) => {
      this.particles.emitCarnivorousMistBurst(freePos, false, 28);
      this.audio.playVineSnapSound(true);
      this.hud.showCallout('TORE OUT OF INTERLOCKING FLYTRAP SPINES!');
    };
    this.world.carnivorousBogBuilder.onSundewMucilageHit = (hitPos: THREE.Vector3) => {
      this.particles.emitCarnivorousMistBurst(hitPos, true, 20);
      this.audio.playVineLatchSound();
      this.hud.showCallout('COATED IN STICKY SUNDEW MUCILAGE · [SHIFT] BOOST THROUGH!');
    };
    this.world.carnivorousBogBuilder.onLilyPadSubmerge = (padPos: THREE.Vector3) => {
      this.particles.emitCarnivorousMistBurst(padPos, false, 24);
      this.hud.showCallout('VICTORIA LILY PAD SUBMERGED · KEEP MOMENTUM ACROSS PADS!');
    };
    this.world.carnivorousBogBuilder.onPitcherGrappleLatch = (anchorPos: THREE.Vector3) => {
      this.particles.emitCarnivorousMistBurst(anchorPos, false, 18);
      this.audio.playPitcherGrappleSound();
      this.hud.showCallout('LATCHED PITCHER-PLANT VINE · HOLD [LMB] TO SWING ACROSS LAGOON!');
    };
    this.world.carnivorousBogBuilder.onPitcherGrappleRelease = () => {
      this.audio.playVineSnapSound(false);
    };
    this.world.undergroundMarketBuilder.onCrateSmash = (cratePos: THREE.Vector3) => {
      this.particles.emitImpactDust(cratePos, 1.15);
      this.audio.playTimberCrackSound();
    };
    this.world.undergroundMarketBuilder.onNeonSparkZap = (zapPos: THREE.Vector3) => {
      this.particles.emitVineSnapBurst(zapPos, true);
    };
    this.world.canyonBridgeBuilder.onRottenPlankSnap = (snapPos: THREE.Vector3) => {
      this.particles.emitImpactDust(snapPos, 1.45);
      this.audio.playTimberCrackSound();
      if (snapPos.distanceTo(this.camera.position) < 42) {
        this.hud.showCallout('ROTTEN BRIDGE PLANK SNAPPED · KEEP SPEED UP ACROSS THE GAP!');
      }
    };
    this.world.canyonBridgeBuilder.onBridgeCreak = () => {
      this.audio.playVineLatchSound();
    };
    this.world.clockworkBuilder.onSeesawAnvilSeat = (seatPos: THREE.Vector3) => {
      this.particles.emitVineSnapBurst(seatPos, true);
      this.audio.playTimberSlamSound();
      if (seatPos.distanceTo(this.camera.position) < 42) {
        this.hud.showCallout('COUNTERWEIGHT SEESAW BRIDGE SEATED FLUSH ON TARGET COGWHEEL!');
      }
    };
    this.world.clockworkBuilder.onGearPathwayLocked = (lockPos: THREE.Vector3) => {
      if (lockPos.distanceTo(this.camera.position) < 58) {
        this.particles.emitVineSnapBurst(lockPos, true);
        this.audio.playTimberSlamSound();
      }
      if (lockPos.distanceTo(this.camera.position) < 34) {
        this.hud.showCallout('GENEVA BRIDGE-GEAR LOCKED · PATHWAY ALIGNED TO CROSS!');
      }
    };
    this.world.clockworkBuilder.onPistonSteamVent = (ventPos: THREE.Vector3) => {
      if (ventPos.distanceTo(this.camera.position) < 60) {
        this.particles.emitImpactDust(ventPos, 0.9);
      }
    };
    this.world.cargoMegashipBuilder.onGantryBridgeLocked = (lockPos: THREE.Vector3) => {
      if (lockPos.distanceTo(this.camera.position) < 62) {
        this.particles.emitImpactDust(lockPos, 1.25);
        this.audio.playTimberSlamSound();
      }
      if (lockPos.distanceTo(this.camera.position) < 38) {
        this.hud.showCallout('GANTRY CRANE CONTAINER BRIDGE LOCKED · CLEAR TO CROSS!');
      }
    };
    this.world.cargoMegashipBuilder.onMagnetCapture = (magPos: THREE.Vector3) => {
      this.particles.emitIceShatterBurst(magPos, 20);
      this.audio.playPitcherGrappleSound();
      this.hud.showCallout(
        'ELECTROMAGNET CRANE LOCKED ON · HOISTING VEHICLE! [HOLD SHIFT BOOST TO SNAP FREE]'
      );
    };
    this.world.cargoMegashipBuilder.onMagnetRelease = (
      magPos: THREE.Vector3,
      brokeByBoost: boolean
    ) => {
      this.particles.emitVineSnapBurst(magPos, true);
      this.audio.playVineSnapSound(true);
      this.hud.showCallout(
        brokeByBoost
          ? 'BOOST OVERLOADED ELECTROMAGNET · BROKE FREE MID-AIR!'
          : 'CRANE COILS SHORTED OUT · DROPPING VEHICLE ONTO DECK!'
      );
    };
    this.world.cargoMegashipBuilder.onCraneBreakSpark = (sparkPos: THREE.Vector3) => {
      if (sparkPos.distanceTo(this.camera.position) < 75) {
        this.particles.emitVineSnapBurst(sparkPos, true);
        this.audio.playTimberCrackSound();
      }
    };
    this.world.cargoMegashipBuilder.onCraneCargoCrash = (crashPos: THREE.Vector3) => {
      if (crashPos.distanceTo(this.camera.position) < 78) {
        this.particles.emitTimberSlamShockwave(crashPos);
        this.particles.emitImpactDust(crashPos, 1.45);
        this.audio.playTimberSlamSound();
      }
      if (
        this.exploreMode === 'PEACEFUL_DRIVE' &&
        crashPos.distanceTo(this.vehicle.position) < 28
      ) {
        this.hud.showCallout('CRANE CABLE SNAPPED · LOOSE CONTAINER CRASHED ONTO DECK!');
      }
    };
    this.world.cargoMegashipBuilder.onLooseCargoSlam = (slamPos: THREE.Vector3) => {
      if (slamPos.distanceTo(this.camera.position) < 55) {
        this.particles.emitVineSnapBurst(slamPos, true);
        this.audio.playTimberCrackSound();
      }
    };
    this.world.cargoMegashipBuilder.onStormThunder = (intensity: number) => {
      this.audio.playThunderStrikeSound(intensity);
    };
    this.world.runawayTrainBuilder.onTrestleDynamiteBlast = (blastPos: THREE.Vector3) => {
      if (blastPos.distanceTo(this.camera.position) < 92) {
        this.particles.emitTimberSlamShockwave(blastPos);
        this.particles.emitVineSnapBurst(blastPos, true);
        this.particles.emitImpactDust(blastPos, 1.65);
        this.audio.playThunderStrikeSound(0.95);
        this.audio.playTimberSlamSound();
      }
      if (blastPos.distanceTo(this.camera.position) < 56) {
        this.hud.showCallout(
          'DYNAMITED TRESTLE COLLAPSING AHEAD · JUMP SIDEWAYS TO PARALLEL TRAIN!'
        );
      }
    };
    this.world.runawayTrainBuilder.onLogChainSnap = (snapPos: THREE.Vector3) => {
      if (snapPos.distanceTo(this.camera.position) < 62) {
        this.particles.emitVineSnapBurst(snapPos, true);
        this.audio.playTimberCrackSound();
      }
    };
    this.world.runawayTrainBuilder.onLocomotiveSteamBlast = (steamPos: THREE.Vector3) => {
      if (steamPos.distanceTo(this.camera.position) < 58) {
        this.particles.emitImpactDust(steamPos, 0.95);
      }
    };
    this.world.runawayTrainBuilder.onSignalBoomImpact = (hitPos: THREE.Vector3) => {
      this.particles.emitVineSnapBurst(hitPos, true);
      this.audio.playTimberSlamSound();
    };
    this.world.stripMineBuilder.onBenchDynamiteBlast = (
      blastPos: THREE.Vector3,
      chargeIndex: number
    ) => {
      if (blastPos.distanceTo(this.camera.position) < 96) {
        this.particles.emitTimberSlamShockwave(blastPos);
        this.particles.emitVineSnapBurst(blastPos, true);
        this.particles.emitImpactDust(blastPos, 1.55);
        this.audio.playThunderStrikeSound(0.78 + chargeIndex * 0.06);
        this.audio.playTimberSlamSound();
      }
      if (chargeIndex === 3 && blastPos.distanceTo(this.camera.position) < 62) {
        this.hud.showCallout(
          'RIPPLING HIGHWALL BLAST DROPPED FRESH LIMESTONE RAMP SHORTCUT!'
        );
      }
    };
    this.world.stripMineBuilder.onBucketWheelImpact = (hitPos: THREE.Vector3) => {
      this.particles.emitVineSnapBurst(hitPos, true);
      this.particles.emitImpactDust(hitPos, 1.35);
      this.audio.playTimberSlamSound();
      this.hud.showCallout('GRAZED 20M ROTATING BUCKET WHEEL · EXIT BOOM ON PORT RAMP!');
    };
    this.world.stripMineBuilder.onOreBoulderImpact = (hitPos: THREE.Vector3) => {
      this.particles.emitImpactDust(hitPos, 1.15);
      this.audio.playTimberCrackSound();
    };

    // Level [15] 5-LEVEL SKYSCRAPER STEEL-FRAME RIG, LIFTS & CRANES FX callbacks!
    this.world.skyscraperRigBuilder.onBarrierSmash = (smashPos: THREE.Vector3) => {
      this.particles.emitVineSnapBurst(smashPos, true);
      this.particles.emitImpactDust(smashPos, 1.1);
      this.audio.playTimberCrackSound();
      if (smashPos.distanceTo(this.camera.position) < 52) {
        this.hud.showCallout('SMASHED PERIMETER SAFETY BARRIER · LAUNCHING ACROSS STREET CHASM!');
      }
    };
    this.world.skyscraperRigBuilder.onScaffoldSnap = (snapPos: THREE.Vector3) => {
      this.particles.emitVineSnapBurst(snapPos, true);
      this.particles.emitImpactDust(snapPos, 1.35);
      this.audio.playTimberCrackSound();
      this.audio.playTimberSlamSound();
      if (snapPos.distanceTo(this.camera.position) < 58) {
        this.hud.showCallout('CANTILEVERED SCAFFOLD SNAPPED · DROPPING TO LOWER TIER / STREET GROUND!');
      }
    };
    this.world.skyscraperRigBuilder.onScaffoldCollapseStart = (collapsePos: THREE.Vector3) => {
      this.particles.emitImpactDust(collapsePos, 1.2);
      this.audio.playTimberCrackSound();
      if (collapsePos.distanceTo(this.camera.position) < 56) {
        this.hud.showCallout('SCAFFOLDING BUCKLING ONTO ROADWAY · SWERVE OR TAKE A LIFT!');
      }
    };
    this.world.skyscraperRigBuilder.onScaffoldSlamPlayer = (slamPos: THREE.Vector3) => {
      this.particles.emitVineSnapBurst(slamPos, true);
      this.particles.emitImpactDust(slamPos, 1.55);
      this.audio.playTimberSlamSound();
      this.hud.showCallout('SLAMMED BY FALLING SCAFFOLDING · LANE BLOCKED BY WRECKAGE!');
    };
    this.world.skyscraperRigBuilder.onCraneLoadImpact = (hitPos: THREE.Vector3, archetype) => {
      this.particles.emitVineSnapBurst(hitPos, true);
      this.particles.emitImpactDust(hitPos, 1.35);
      this.audio.playTimberSlamSound();
      const loadLabel =
        archetype === 'CONCRETE_KIBBLE_BUCKET'
          ? 'SWINGING 4-TON CONCRETE BUCKET'
          : archetype === 'GENERATOR_HVAC_SKID'
          ? 'CRANE-SLUNG DIESEL GENERATOR SKID'
          : 'SWINGING STEEL PIPE BUNDLE & HOOK';
      this.hud.showCallout(`STRUCK BY ${loadLabel}!`);
    };
    this.world.skyscraperRigBuilder.onColumnImpact = (hitPos: THREE.Vector3) => {
      this.particles.emitImpactDust(hitPos, 1.05);
      this.audio.playTimberSlamSound();
    };

    // Level [16] Alpine Avalanche Gallery & Gondola Gorge Callouts & FX
    this.world.avalancheGalleryBuilder.onAvalancheSurgeStart = (avPos: THREE.Vector3) => {
      if (avPos.distanceTo(this.camera.position) < 92) {
        this.audio.playTimberSlamSound();
        this.hud.showCallout('POWDER-SLAB AVALANCHE ROARING OVERHEAD · TAKE COVER IN SNOW-SHED!');
      }
    };
    this.world.avalancheGalleryBuilder.onAvalancheBlastHit = (hitPos: THREE.Vector3) => {
      this.particles.emitIceShatterBurst(hitPos, 26);
      this.audio.playTimberSlamSound();
      this.hud.showCallout('CAUGHT IN EXPOSED AVALANCHE BLAST · STEER INTO MOUNTAIN!');
    };

    // Level [17] Subway Tunnel-Boring Machine & Twin Metro Tubes Callouts & FX
    this.world.subwayTbmBuilder.onTbmCutterImpact = (hitPos: THREE.Vector3) => {
      this.particles.emitVineSnapBurst(hitPos, true);
      this.particles.emitImpactDust(hitPos, 1.6);
      this.audio.playTimberSlamSound();
      this.hud.showCallout('CLIPPED 14M ROTATING TBM CUTTERHEAD · TAKE CROSS-PASSAGE OR GANTRY RAMP!');
    };
    this.world.subwayTbmBuilder.onSegmentErectorImpact = (hitPos: THREE.Vector3) => {
      this.particles.emitVineSnapBurst(hitPos, true);
      this.particles.emitImpactDust(hitPos, 1.35);
      this.audio.playTimberSlamSound();
      this.hud.showCallout('STRUCK BY 360° RING-ERECTOR CONCRETE SEGMENT!');
    };
    this.world.subwayTbmBuilder.onWaterMainBurstHit = (hitPos: THREE.Vector3) => {
      this.particles.emitIceShatterBurst(hitPos, 30);
      this.hud.showCallout('HIGH-PRESSURE WATER-MAIN BURST · HYDRO-LAUNCHING UPWARD!');
    };

    // Level [18] Cliffside Detonation Road & Boulder-Slide Benches Callouts & FX
    this.world.dynamiteCliffsideBuilder.onWarningSirenStart = (sirenPos: THREE.Vector3) => {
      if (sirenPos.distanceTo(this.camera.position) < 95) {
        this.audio.playTimberCrackSound();
        this.hud.showCallout(
          'BLASTING SIRENS SOUNDING · CLEAR OUTER SHELF FOR DOZER LANE OR SWITCHBACK!'
        );
      }
    };
    this.world.dynamiteCliffsideBuilder.onCliffChargeDetonate = (
      blastPos: THREE.Vector3,
      chargeIndex: number
    ) => {
      if (blastPos.distanceTo(this.camera.position) < 105) {
        this.particles.emitTimberSlamShockwave(blastPos);
        this.particles.emitVineSnapBurst(blastPos, true);
        this.particles.emitImpactDust(blastPos, 1.65);
        this.audio.playThunderStrikeSound(0.82 + chargeIndex * 0.06);
        this.audio.playTimberSlamSound();
      }
      if (chargeIndex === 2 && blastPos.distanceTo(this.camera.position) < 75) {
        this.hud.showCallout(
          'OUTER CLIFF SHELF BLOWN AWAY · STEEL BAILEY BRIDGE LAUNCHING ACROSS CHASM!'
        );
      }
    };
    this.world.dynamiteCliffsideBuilder.onBlastShockwaveHit = (carPos: THREE.Vector3) => {
      this.particles.emitImpactDust(carPos, 1.5);
      this.hud.showCallout('CAUGHT IN ANFO CLIFF-BLAST SHOCKWAVE!');
    };
    this.world.dynamiteCliffsideBuilder.onBoulderAvalancheImpact = (hitPos: THREE.Vector3) => {
      this.particles.emitVineSnapBurst(hitPos, true);
      this.particles.emitImpactDust(hitPos, 1.55);
      this.audio.playTimberSlamSound();
      this.hud.showCallout('SLAMMED BY 6-TON TUMBLING CLIFF BOULDER!');
    };
    this.world.dynamiteCliffsideBuilder.onDozerBladeImpact = (hitPos: THREE.Vector3) => {
      this.particles.emitVineSnapBurst(hitPos, true);
      this.particles.emitImpactDust(hitPos, 1.25);
      this.audio.playTimberSlamSound();
      this.hud.showCallout('HIT ARMORED D9 BULLDOZER BLADE · USE REAR RAMP OR BAILEY BRIDGE!');
    };

    // Level [19] Craggy Frost-Behemoth & Shattering Glacier Callouts & FX
    this.world.iceGolemBuilder.onGolemWindupRoar = (golemPos: THREE.Vector3) => {
      if (golemPos.distanceTo(this.camera.position) < 92) {
        this.audio.playTimberCrackSound();
        this.hud.showCallout(
          'CRAGGY FROST-BEHEMOTH RAISING SPIKED ICE-CLUB · DODGE TARGET RING OR TAKE FROST BRIDGE!'
        );
      }
    };
    this.world.iceGolemBuilder.onIceSheetShatterSlam = (craterPos: THREE.Vector3) => {
      if (craterPos.distanceTo(this.camera.position) < 105) {
        this.particles.emitIceShatterBurst(craterPos, 42);
        this.particles.emitTimberSlamShockwave(craterPos);
        this.audio.playThunderStrikeSound(0.95);
        this.audio.playTimberSlamSound();
      }
      if (craterPos.distanceTo(this.camera.position) < 62) {
        this.hud.showCallout(
          'ICE-CLUB SHATTERED THE GLACIER SHEET · JUMP HEAVED ICE FLOES OVER DARK WATER!'
        );
      }
    };
    this.world.iceGolemBuilder.onVehicleClubSmashed = (hitPos: THREE.Vector3) => {
      this.particles.emitIceShatterBurst(hitPos, 36);
      this.audio.playTimberSlamSound();
      this.hud.showCallout('SMASHED BY CRAGGY FROST-BEHEMOTH’S SPIKED ICE-CLUB!');
    };
    this.world.iceGolemBuilder.onGolemBodyBump = (hitPos: THREE.Vector3) => {
      this.particles.emitIceShatterBurst(hitPos, 20);
      this.audio.playTimberSlamSound();
      this.hud.showCallout('BOUNCED OFF CRAGGY FROST-BEHEMOTH COLOSSUS!');
    };
    this.world.iceGolemBuilder.onSnowBoulderHit = (hitPos: THREE.Vector3) => {
      this.particles.emitIceShatterBurst(hitPos, 26);
      this.audio.playTimberSlamSound();
      this.hud.showCallout('HIT BY ROLLING GIANT GLACIAL ICE-BOULDER!');
    };

    // Level [20] Abandoned Nuclear Waste Metropolis Callouts & FX
    this.world.overgrownCityBuilder.onBuildingStartCrumble = (warnPos: THREE.Vector3) => {
      if (warnPos.distanceTo(this.camera.position) < 92) {
        this.audio.playTimberCrackSound();
        this.hud.showCallout(
          'FRAGILE NUCLEAR RUIN GROANING · SWERVE ANY STREET OR DUCK INTO HOLLOW BUILDING!'
        );
      }
    };
    this.world.overgrownCityBuilder.onBuildingSlamRoad = (slamPos: THREE.Vector3) => {
      if (slamPos.distanceTo(this.camera.position) < 105) {
        this.particles.emitTimberSlamShockwave(slamPos);
        this.particles.emitVineSnapBurst(slamPos, true);
        this.particles.emitImpactDust(slamPos, 1.75);
        this.audio.playThunderStrikeSound(0.88);
        this.audio.playTimberSlamSound();
      }
      if (slamPos.distanceTo(this.camera.position) < 62) {
        this.hud.showCallout(
          'RUINED TOWER CRUMBLED ONTO STREET · VAULT RUBBLE, TAKE BROKEN BRIDGE, OR CUT THROUGH RUIN!'
        );
      }
    };
    this.world.overgrownCityBuilder.onVehicleCrushedByRubble = (hitPos: THREE.Vector3) => {
      this.particles.emitVineSnapBurst(hitPos, true);
      this.particles.emitImpactDust(hitPos, 1.65);
      this.audio.playTimberSlamSound();
      this.hud.showCallout('SLAMMED BY FALLING MULTI-STORY BUILDING FACADE!');
    };
    this.world.overgrownCityBuilder.onWreckedVehicleHit = (hitPos: THREE.Vector3) => {
      this.particles.emitImpactDust(hitPos, 1.15);
      this.audio.playTimberSlamSound();
    };
    this.world.overgrownCityBuilder.onOverpassBridgeLaunch = (launchPos: THREE.Vector3) => {
      this.particles.emitImpactDust(launchPos, 1.35);
      this.hud.showCallout('AIRBORNE OFF BROKEN HIGHWAY OVERPASS BRIDGE!');
    };
    this.world.overgrownCityBuilder.onRadioactiveSludgeSplash = (splashPos: THREE.Vector3) => {
      this.particles.emitVineSnapBurst(splashPos, true);
      if (splashPos.distanceTo(this.camera.position) < 42) {
        this.hud.showCallout('SPLASHED THROUGH GLOWING RADIOACTIVE WASTE POOL!');
      }
    };

    // Level [21] Roman Parthenon & Pantheon Interior Halls Callouts & FX
    this.world.romanParthenonBuilder.onColumnStartCrack = (warnPos: THREE.Vector3) => {
      if (warnPos.distanceTo(this.camera.position) < 88) {
        this.audio.playTimberCrackSound();
        this.hud.showCallout(
          'GIANT FLUTED MARBLE COLUMN CRACKING · DODGE NAVE OR CLIMB PERISTYLE GALLERY!'
        );
      }
    };
    this.world.romanParthenonBuilder.onColumnSlamMarble = (slamPos: THREE.Vector3) => {
      if (slamPos.distanceTo(this.camera.position) < 102) {
        this.particles.emitTimberSlamShockwave(slamPos);
        this.particles.emitImpactDust(slamPos, 1.7);
        this.audio.playThunderStrikeSound(0.92);
        this.audio.playTimberSlamSound();
      }
      if (slamPos.distanceTo(this.camera.position) < 58) {
        this.hud.showCallout(
          'COLOSSAL PARTHENON COLUMN CRASHED ACROSS MARBLE HALL · LAUNCH OFF FALLEN CAPITAL!'
        );
      }
    };
    this.world.romanParthenonBuilder.onVehicleHitByColumn = (hitPos: THREE.Vector3) => {
      this.particles.emitVineSnapBurst(hitPos, true);
      this.particles.emitImpactDust(hitPos, 1.6);
      this.audio.playTimberSlamSound();
      this.hud.showCallout('STRUCK BY TOPPLING 19.6M ROMAN MARBLE COLUMN!');
    };
    this.world.romanParthenonBuilder.onBrazierPendulumHit = (hitPos: THREE.Vector3) => {
      this.particles.emitVineSnapBurst(hitPos, true);
      this.particles.emitImpactDust(hitPos, 1.45);
      this.audio.playTimberSlamSound();
      this.hud.showCallout('CLIPPED SWINGING BRONZE PANTHEON FIRE-BRAZIER!');
    };

    // Level [22] Abyssal Shipwreck Graveyard & Tsunami Reef Callouts & FX
    this.world.shipwreckReefBuilder.onClamSnapShut = (clamPos: THREE.Vector3) => {
      if (clamPos.distanceTo(this.camera.position) < 95) {
        this.particles.emitIceShatterBurst(clamPos, 30);
        this.particles.emitTimberSlamShockwave(clamPos);
        this.audio.playTimberSlamSound();
      }
      if (clamPos.distanceTo(this.camera.position) < 46) {
        this.hud.showCallout('GIANT ABYSSAL CLAM SNAPPED SHUT · HYDRO-SHOCKWAVE ERUPTED!');
      }
    };
    this.world.shipwreckReefBuilder.onGeyserHydroLaunch = (ventPos: THREE.Vector3) => {
      this.particles.emitIceShatterBurst(ventPos, 34);
      this.audio.playThunderStrikeSound(0.8);
      this.hud.showCallout('LAUNCHED SKYWARD BY HYDROTHERMAL STEAM GEYSER!');
    };
    this.world.shipwreckReefBuilder.onTsunamiWaveSurgeHit = (wavePos: THREE.Vector3) => {
      this.particles.emitIceShatterBurst(wavePos, 28);
      this.audio.playThunderStrikeSound(0.75);
      this.hud.showCallout('SWEPT BY ROGUE TSUNAMI SURGE-WAVE · CLIMB GALLEON DECK OR CORAL ARCH!');
    };
    this.world.shipwreckReefBuilder.onShipwreckHullBump = (hitPos: THREE.Vector3) => {
      this.particles.emitImpactDust(hitPos, 1.15);
      this.audio.playTimberCrackSound();
    };

    // Level [23] Bioluminescent Giant Fungi Forest & Mycelium Hollow ([G]) unique mycology callbacks!
    this.world.giantFungiBuilder.onCanopyCapReached = (capPos: THREE.Vector3) => {
      this.particles.emitIceShatterBurst(capPos, 20);
      this.hud.showCallout('ATOP GIANT MUSHROOM CAP CANOPY · LEAP ACROSS GILL-SILK SKYWAY!');
    };
    this.world.giantFungiBuilder.onMyceliumSynapseBloom = (nodePos: THREE.Vector3) => {
      this.particles.emitIceShatterBurst(nodePos, 22);
      this.hud.showCallout('MYCELIUM SYNAPSE PULSE FIRED · GIANT PARASOL MUSHROOMS BLOOMING!');
    };
    this.world.giantFungiBuilder.onFairyRingLowGravEnter = (ringPos: THREE.Vector3) => {
      this.particles.emitIceShatterBurst(ringPos, 18);
      this.hud.showCallout('ENTERED FAIRY RING SPORE UPDRAFT · 0.44g LOW-GRAVITY FLOAT!');
    };
    this.world.giantFungiBuilder.onClathrusCageBoing = (hitPos: THREE.Vector3) => {
      this.particles.emitImpactDust(hitPos, 1.1);
      this.audio.playTimberCrackSound();
    };

    // Preload Level [9] Underground Market so pressing [L / ESC] drops directly underneath all 17 installed luminaires!
    this.loadBiomeLevel('UNDERGROUND_MARKET', true);

    this.bindInputEvents();
    window.addEventListener('resize', () => this.onResize());

    requestAnimationFrame((t) => this.animate(t));
  }

  private applyBiomeAtmosphere(biome: BiomeId): void {
    const spec = BIOME_SPECS[biome];
    const fog = this.scene.fog as THREE.FogExp2;
    fog.color.setHex(spec.fogColorHex);
    fog.density = spec.fogDensity;

    this.sunLight.color.setHex(spec.sunColorHex);
    this.sunLight.intensity = spec.sunIntensity;
    this.hemiLight.color.setHex(spec.hemiSkyHex);
    this.hemiLight.groundColor.setHex(spec.hemiGroundHex);
    this.skyMat.uniforms.uHorizon.value.setRGB(
      spec.skyHorizonRGB[0],
      spec.skyHorizonRGB[1],
      spec.skyHorizonRGB[2]
    );
    this.skyMat.uniforms.uZenith.value.setRGB(
      spec.skyZenithRGB[0],
      spec.skyZenithRGB[1],
      spec.skyZenithRGB[2]
    );
  }

  private loadBiomeLevel(biome: BiomeId, initialBoot = false): void {
    this.vines.resetAll();
    this.applyBiomeAtmosphere(biome);

    this.world.setBiomeAndRebuild(biome, -8);
    this.world.setPortalGateAt(LEVEL_PORTAL_Z, false);

    // Park showcase vehicle peacefully just ahead of the camera so you can see scale & lighting!
    this.vehicle.resetAt(this.world, -14);
    this.vehicle.linearVelocity.set(0, 0, 0);
    this.vehicle.angularVelocity.set(0, 0, 0);

    // Position Unreal Camera directly behind the showcase car on the EXACT SAME FLOOR & LANE
    // (clamped below any overhead ceiling/2nd-floor slab so a floor never blocks the view)!
    this.unrealCam.placeBehindVehicle(this.world, this.vehicle.position, 9.2);
    this.snapDriveCameraImmediate();
    this.portalWarpCooldown = 1.5;

    this.hud.highlightSelectedBiome(biome);
    if (!initialBoot) {
      this.hud.flashPortalWarp();
      this.audio.playPortalWarpSound();
      this.hud.showCallout(`LOADED LEVEL: ${BIOME_SPECS[biome].title}`);
    }
  }

  private cycleNextBiomeLevel(): void {
    const curIdx = BIOME_ORDER.indexOf(this.world.currentBiome);
    const nextBiome = BIOME_ORDER[(curIdx + 1) % BIOME_ORDER.length];
    this.loadBiomeLevel(nextBiome);
  }

  private jumpObserverToCourseZ(targetZ: number, label: string): void {
    this.portalWarpCooldown = 1.5;
    this.world.updateStreaming(
      new THREE.Vector3(0, 0, targetZ),
      new THREE.Vector3(),
      this.elapsedTime,
      0,
      this.vehicle.position,
      0,
      this.exploreMode === 'UNREAL_CAMERA'
    );

    if (this.exploreMode === 'UNREAL_CAMERA') {
      this.unrealCam.placeAtCourseZ(
        this.world,
        targetZ,
        this.world.currentBiome === 'UNDERGROUND_MARKET'
          ? 4.0
          : this.world.currentBiome === 'AVALANCHE_GALLERY' ||
            this.world.currentBiome === 'SUBWAY_TBM_BORE'
          ? 4.4
          : 8.5
      );
    } else {
      this.vehicle.resetAt(this.world, targetZ);
      this.snapDriveCameraImmediate();
    }
    this.hud.showCallout(label);
  }

  private placeVehicleInFrontOfObserver(): void {
    const fwd = this.unrealCam.getForwardVector();
    const horizFwd = new THREE.Vector3(fwd.x, 0, fwd.z);
    if (horizFwd.lengthSq() < 1e-4) horizFwd.set(0, 0, -1);
    horizFwd.normalize();

    const targetX = this.unrealCam.position.x + horizFwd.x * 11.0;
    const targetZ = this.unrealCam.position.z + horizFwd.z * 11.0;

    this.world.getNearbyRootBridges(targetZ - 35, targetZ + 35, this.nearbyRootBridgesCache);
    let groundY = this.world.sampleHeightRaw(
      targetX,
      targetZ,
      this.unrealCam.position.y + 1.0
    ).height;
    const rootY = this.world.sampleCrisscrossRootDeck(
      targetX,
      targetZ,
      this.unrealCam.position.y + 4.0,
      this.nearbyRootBridgesCache,
      new THREE.Vector3()
    );
    if (rootY !== null && rootY > groundY) {
      groundY = rootY;
    }

    this.vehicle.position.set(targetX, groundY + 0.85, targetZ);
    const yaw = Math.atan2(-horizFwd.x, -horizFwd.z);
    this.vehicle.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    this.vehicle.linearVelocity.set(0, 0, 0);
    this.vehicle.angularVelocity.set(0, 0, 0);
    this.hud.showCallout('PLACED SHOWCASE VEHICLE AHEAD OF CAMERA');
  }

  private toggleExploreMode(): ExploreMode {
    if (this.exploreMode === 'UNREAL_CAMERA') {
      this.placeVehicleInFrontOfObserver();
      this.exploreMode = 'PEACEFUL_DRIVE';
      this.vehicle.passiveObserverProtection = false;
      this.camera.fov = 66;
      this.camera.updateProjectionMatrix();
      this.snapDriveCameraImmediate();
      this.hud.showCallout('DRIVE MODE · RACE THROUGH VILLAGE SHACKS, LIVE ROOTS & HAZARDS');
    } else {
      this.exploreMode = 'UNREAL_CAMERA';
      this.world.carnivorousBogBuilder.releasePitcherGrapple();
      this.vehicle.passiveObserverProtection = true;
      this.unrealCam.position.copy(this.camera.position);
      this.unrealCam.velocity.set(0, 0, 0);
      const fwd = new THREE.Vector3();
      this.camera.getWorldDirection(fwd);
      this.unrealCam.yaw = Math.atan2(-fwd.x, -fwd.z);
      this.unrealCam.pitch = clamp(Math.asin(clamp(fwd.y, -1, 1)), -1.45, 1.45);
      this.camera.fov = 68;
      this.camera.updateProjectionMatrix();
      this.hud.showCallout('UNREAL WASD FREE-CAM · DRAG MOUSE TO LOOK, WASD TO FLY');
    }
    return this.exploreMode;
  }

  private selectVehicleDesign(id: VehicleDesignId): void {
    const preset = VEHICLE_DESIGNS.find((d) => d.id === id);
    if (!preset) return;
    this.vehicle.applyPreset(preset);
    this.buggyVisual.setVehicleDesign(preset);
    this.hud.highlightSelectedVehicle(id);
    this.hud.showCallout(`VEHICLE MODEL: ${preset.name} (${preset.subtitle})`);
  }

  private bindInputEvents(): void {
    window.addEventListener('keydown', (e) => {
      const code = e.code;

      if (code === 'KeyU') {
        this.lightingShowcase.toggle('FOUNDRY');
        return;
      }
      if (code === 'KeyK') {
        this.lightingShowcase.toggle('CRANES');
        return;
      }
      if (code === 'KeyI') {
        this.lightingShowcase.toggle('ROBOTS');
        return;
      }
      if (code === 'KeyO') {
        this.lightingShowcase.toggle('FACTORY');
        return;
      }
      if (code === 'KeyX') {
        // C is the free-camera descend key, so the container park sits on X.
        this.lightingShowcase.toggle('CONTAINERS');
        return;
      }
      if (code === 'KeyL') {
        this.lightingShowcase.toggle('LIGHTING');
        return;
      }
      if (this.lightingShowcase.isOpen) {
        if (code === 'Escape') {
          this.lightingShowcase.setOpen(false);
        } else if (code === 'ArrowLeft') {
          this.lightingShowcase.stepItem(-1);
        } else if (code === 'ArrowRight') {
          this.lightingShowcase.stepItem(1);
        } else if (code === 'Equal') {
          this.lightingShowcase.setOpen(false);
          this.loadBiomeLevel('CARGO_MEGASHIPS');
        } else if (code === 'Digit9') {
          this.lightingShowcase.setOpen(false);
          this.loadBiomeLevel('UNDERGROUND_MARKET');
        }
        return;
      }

      this.keys.add(code);

      if (code === 'Tab') {
        e.preventDefault();
        this.hud.toggleLab();
      } else if (code === 'Digit1') {
        this.loadBiomeLevel('FOREST');
      } else if (code === 'Digit2') {
        this.loadBiomeLevel('SWAMP');
      } else if (code === 'Digit3') {
        this.loadBiomeLevel('DESERT');
      } else if (code === 'Digit4') {
        this.loadBiomeLevel('DEADWOOD');
      } else if (code === 'Digit5') {
        this.loadBiomeLevel('SINGULARITY');
      } else if (code === 'Digit6') {
        this.loadBiomeLevel('GIANT_LOG');
      } else if (code === 'Digit7') {
        this.loadBiomeLevel('GLACIAL_ICE');
      } else if (code === 'Digit8') {
        this.loadBiomeLevel('CARNIVOROUS_BOG');
      } else if (code === 'Digit9') {
        this.loadBiomeLevel('UNDERGROUND_MARKET');
      } else if (code === 'Digit0') {
        this.loadBiomeLevel('CANYON_BRIDGES');
      } else if (code === 'Minus' || code === 'NumpadSubtract') {
        this.loadBiomeLevel('CLOCKWORK_FOUNDRY');
      } else if (code === 'Equal' || code === 'NumpadAdd') {
        this.loadBiomeLevel('CARGO_MEGASHIPS');
      } else if (code === 'Backslash' || code === 'BracketLeft') {
        this.loadBiomeLevel('RUNAWAY_TRAINS');
      } else if (code === 'BracketRight') {
        this.loadBiomeLevel('STRIP_MINE');
      } else if (code === 'Backquote') {
        this.loadBiomeLevel('SKYSCRAPER_RIG');
      } else if (code === 'Semicolon') {
        this.loadBiomeLevel('AVALANCHE_GALLERY');
      } else if (code === 'Quote') {
        this.loadBiomeLevel('SUBWAY_TBM_BORE');
      } else if (code === 'Period') {
        this.loadBiomeLevel('DYNAMITE_CLIFFSIDE');
      } else if (code === 'Slash') {
        this.loadBiomeLevel('ICE_GOLEM_GLACIER');
      } else if (code === 'Comma') {
        this.loadBiomeLevel('OVERGROWN_RUINS_CITY');
      } else if (code === 'KeyN') {
        this.loadBiomeLevel('ROMAN_PARTHENON_HALLS');
      } else if (code === 'KeyB') {
        this.loadBiomeLevel('SUNKEN_SHIPWRECK_REEF');
      } else if (code === 'KeyG') {
        this.loadBiomeLevel('GIANT_FUNGI_FOREST');
      } else if (code === 'KeyP') {
        this.cycleNextBiomeLevel();
      } else if (code === 'KeyR' && this.exploreMode === 'PEACEFUL_DRIVE') {
        this.world.giantLogBuilder.clearActiveWebSnare();
        this.world.carnivorousBogBuilder.releasePitcherGrapple();
        this.vehicle.resetAt(this.world, this.vehicle.position.z);
        this.snapDriveCameraImmediate();
        this.hud.showCallout('VEHICLE RECOVERED ON ROAD');
      } else if (code === 'KeyJ') {
        const curZ =
          this.exploreMode === 'UNREAL_CAMERA' ? this.unrealCam.position.z : this.vehicle.position.z;
        this.jumpObserverToCourseZ(curZ - 200, 'JUMPED +200m DOWN COURSE');
      } else if (code === 'KeyT') {
        this.placeVehicleInFrontOfObserver();
      } else if (code === 'KeyV') {
        const mode = this.toggleExploreMode();
        this.hud.setExploreModeLabel(mode);
      } else if (code === 'KeyM') {
        this.audio.unlock();
        const muted = this.audio.toggleMute();
        this.hud.setAudioLabel(muted);
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    // [LMB] Pitcher-Plant Vine Grapple-Swing in Drive Mode!
    window.addEventListener('mousedown', (e) => {
      if (
        e.button === 0 &&
        this.exploreMode === 'PEACEFUL_DRIVE' &&
        this.world.currentBiome === 'CARNIVOROUS_BOG' &&
        !(e.target as HTMLElement | null)?.closest('.hud-layer button, .hud-layer input')
      ) {
        this.audio.unlock();
        const chunks = this.world.getActiveCarnivorousBogChunks();
        this.world.carnivorousBogBuilder.tryLatchPitcherGrapple(chunks, this.vehicle.position);
      }
    });

    window.addEventListener('mouseup', (e) => {
      if (e.button === 0 && this.world.carnivorousBogBuilder.activeGrappleAnchor) {
        this.world.carnivorousBogBuilder.releasePitcherGrapple(this.vehicle.linearVelocity);
      }
    });

    window.addEventListener('blur', () => {
      this.keys.clear();
      this.world.carnivorousBogBuilder.releasePitcherGrapple();
    });
  }

  private pollDriveControls(dt: number): void {
    if (this.exploreMode !== 'PEACEFUL_DRIVE') {
      this.controls.throttle = 0;
      this.controls.brake = 1.0; // Keep parked showcase vehicle stationary on slopes!
      this.controls.steer = 0;
      this.controls.handbrake = true;
      this.controls.boost = false;
      return;
    }

    const accelPressed = this.keys.has('KeyW') || this.keys.has('ArrowUp');
    const brakePressed = this.keys.has('KeyS') || this.keys.has('ArrowDown');
    const leftPressed = this.keys.has('KeyA') || this.keys.has('ArrowLeft');
    const rightPressed = this.keys.has('KeyD') || this.keys.has('ArrowRight');

    this.controls.throttle = lerp(this.controls.throttle, accelPressed ? 1 : 0, clamp(14 * dt, 0, 1));
    this.controls.brake = lerp(this.controls.brake, brakePressed ? 1 : 0, clamp(16 * dt, 0, 1));

    const rawSteer = (rightPressed ? 1 : 0) - (leftPressed ? 1 : 0);
    this.controls.steer = lerp(this.controls.steer, rawSteer, clamp(14 * dt, 0, 1));
    this.controls.handbrake = this.keys.has('Space');
    this.controls.boost = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
  }

  private _camFwd = new THREE.Vector3();
  private _camVelDir = new THREE.Vector3();
  private _desiredCamPos = new THREE.Vector3();
  private _desiredLookAt = new THREE.Vector3();

  /**
   * Multi-Floor / Stacked-Deck Unobstructed Chase-Camera Solver:
   * Guarantees the camera ALWAYS stays on the SAME floor as the vehicle:
   * - Never snaps onto Floor 2 / Roof / Mezzanine while the vehicle is on Floor 1 (and stays `1.42m` clear below overhead slabs & I-beams).
   * - Never lingers on Floor 1 staring into the underside of Floor 2 when the vehicle climbs/launches onto Floor 2+.
   */
  private computeSameFloorChaseTargets(): {
    lowestCeilingY: number;
    minUpperSightlineY: number;
  } {
    const carPos = this.vehicle.position;
    this._camFwd.set(0, 0, -1).applyQuaternion(this.vehicle.quaternion);
    this._camFwd.y = clamp(this._camFwd.y, -0.35, 0.35);
    this._camFwd.normalize();

    if (this.vehicle.linearVelocity.lengthSq() > 9.0 && this.vehicle.forwardSpeedMps > 1.5) {
      this._camVelDir.copy(this.vehicle.linearVelocity).normalize();
      this._camFwd.lerp(this._camVelDir, 0.38).normalize();
    }

    const inLog = this.vehicle.isInsideHollowLog;
    const inSubway = this.world.currentBiome === 'SUBWAY_TBM_BORE';
    let distBack = inLog ? 5.6 : inSubway ? 6.6 : 7.8;
    let heightUp = inLog ? 1.8 : inSubway ? 2.35 : 2.8;

    const prelimX = carPos.x - this._camFwd.x * distBack;
    const prelimZ = carPos.z - this._camFwd.z * distBack;
    const midX = (carPos.x + prelimX) * 0.5;
    const midZ = (carPos.z + prelimZ) * 0.5;

    // 1. Determine the vehicle's own supporting floor (`carFloorY`) and lowest ground beneath it!
    const carFloorY = this.world.sampleHeightRaw(carPos.x, carPos.z, carPos.y - 0.15).height;
    const lowestGroundAtCar = this.world.sampleHeightRaw(carPos.x, carPos.z, -48.0).height;

    // 2. Probe for any overhead stacked floor / roof / mezzanine slab STRICTLY ABOVE `carFloorY + 2.6m`!
    let lowestCeilingY = Infinity;
    const probePts: [number, number][] = [
      [carPos.x, carPos.z],
      [midX, midZ],
      [prelimX, prelimZ],
    ];
    for (const [px, pz] of probePts) {
      for (const probeOffset of [5.5, 8.3]) {
        const h = this.world.sampleHeightRaw(px, pz, carPos.y + probeOffset).height;
        if (h > Math.max(carPos.y + 1.75, carFloorY + 2.6) && h < carPos.y + 9.4) {
          lowestCeilingY = Math.min(lowestCeilingY, h);
        }
      }
    }
    if (this.world.currentBiome === 'UNDERGROUND_MARKET') {
      lowestCeilingY = Math.min(lowestCeilingY, 8.2);
    } else if (this.world.currentBiome === 'SUBWAY_TBM_BORE') {
      lowestCeilingY = Math.min(lowestCeilingY, carPos.y > 5.0 ? 17.0 : 13.1);
    }

    // Tuck closer & lower when driving beneath a low 2nd-floor / snow-shed / mezzanine ceiling!
    if (lowestCeilingY < Infinity && lowestCeilingY - carPos.y < 6.8) {
      distBack = Math.min(distBack, 6.1);
      heightUp = clamp(lowestCeilingY - 1.45 - carPos.y, 1.32, heightUp);
    }

    this._desiredCamPos.copy(carPos).addScaledVector(this._camFwd, -distBack);
    this._desiredCamPos.y = carPos.y + heightUp;

    // 3. Sample ground at camera XZ STRICTLY using the VEHICLE'S floor reference (`carPos.y + 0.30`),
    //    so `camGround` NEVER promotes the camera up onto the floor above the vehicle!
    const camGroundSameTier = this.world.sampleHeightRaw(
      this._desiredCamPos.x,
      this._desiredCamPos.z,
      carPos.y + 0.3
    ).height;

    if (
      camGroundSameTier < lowestCeilingY - 1.55 &&
      Math.abs(camGroundSameTier - carFloorY) < 3.4
    ) {
      this._desiredCamPos.y = Math.max(this._desiredCamPos.y, camGroundSameTier + 1.38);
    }

    // 4. UNCONDITIONAL UPPER-FLOOR SIGHTLINE RULE:
    //    Whenever the vehicle is on an elevated 2nd+ floor (`carFloorY` above a hollow lower floor),
    //    NEVER allow the camera to sit on Floor 1 below `carFloorY + 1.35` (even if `camZ` is just behind the floor's aft edge)!
    let minUpperSightlineY = -Infinity;
    const carOnElevatedFloor =
      carFloorY > lowestGroundAtCar + 2.0 && carPos.y >= carFloorY - 0.35;
    if (carOnElevatedFloor) {
      minUpperSightlineY = carFloorY + 1.35;
      this._desiredCamPos.y = Math.max(this._desiredCamPos.y, minUpperSightlineY);
    }

    // 5. Hard ceiling soffit clearance (`1.42m` below upper deck top surface, while never dropping below `carFloorY + 1.30`)
    if (lowestCeilingY < Infinity) {
      this._desiredCamPos.y = Math.max(
        minUpperSightlineY > -Infinity ? minUpperSightlineY : -Infinity,
        Math.min(this._desiredCamPos.y, lowestCeilingY - 1.42)
      );
    }

    const lookUp =
      lowestCeilingY < Infinity && lowestCeilingY - carPos.y < 6.2
        ? 1.35
        : inLog
        ? 1.15
        : 1.85;
    this._desiredLookAt.copy(carPos).addScaledVector(this._camFwd, 11.0);
    this._desiredLookAt.y = carPos.y + lookUp;
    if (lowestCeilingY < Infinity) {
      this._desiredLookAt.y = Math.min(this._desiredLookAt.y, lowestCeilingY - 1.25);
    }

    return { lowestCeilingY, minUpperSightlineY };
  }

  private snapDriveCameraImmediate(): void {
    this.computeSameFloorChaseTargets();
    this.camCurrentPos.copy(this._desiredCamPos);
    this.camCurrentLook.copy(this._desiredLookAt);
    this.camera.position.copy(this.camCurrentPos);
    this.camera.lookAt(this.camCurrentLook);
  }

  private updateCameraAndEnvironment(dt: number): void {
    if (this.exploreMode === 'UNREAL_CAMERA') {
      this.unrealCam.step(dt, this.keys, this.camera, this.world);
    } else {
      const { lowestCeilingY, minUpperSightlineY } = this.computeSameFloorChaseTargets();

      this.camCurrentPos.lerp(this._desiredCamPos, clamp(11.0 * dt, 0, 1));
      this.camCurrentLook.lerp(this._desiredLookAt, clamp(13.5 * dt, 0, 1));

      // Enforce hard anti-slab-occlusion bounds on `camCurrentPos.y` even mid-lerp!
      if (lowestCeilingY < Infinity && this.camCurrentPos.y > lowestCeilingY - 1.38) {
        this.camCurrentPos.y = lowestCeilingY - 1.38;
      }
      if (minUpperSightlineY > -Infinity && this.camCurrentPos.y < minUpperSightlineY) {
        this.camCurrentPos.y = minUpperSightlineY;
      }

      this.camera.position.copy(this.camCurrentPos);
      this.camera.lookAt(this.camCurrentLook);
    }

    // Center SkyDome, Shadow Frustum & Ambient Pollen around active observer viewpoint!
    const focus = this.camera.position;
    this.skyDome.position.copy(focus);

    const snap = 3.0;
    const focusX = Math.round(focus.x / snap) * snap;
    const focusZ = Math.round((focus.z - 24) / snap) * snap;
    const focusY =
      Math.round(this.world.sampleHeightRaw(focus.x, focus.z, focus.y).height / snap) * snap;

    this.sunTarget.position.set(focusX, focusY, focusZ);
    this.sunLight.position.set(focusX - 42, focusY + 78, focusZ - 34);
  }

  private onResize(): void {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.lightingShowcase.resize(window.innerWidth, window.innerHeight);
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  private animate(nowMs: number): void {
    requestAnimationFrame((t) => this.animate(t));

    const frameDt = Math.min((nowMs - this.lastFrameTime) / 1000, 0.05);
    this.lastFrameTime = nowMs;
    this.elapsedTime += frameDt;

    if (this.lightingShowcase.isOpen) {
      this.lightingShowcase.updateAndRender(frameDt, this.renderer);
      return;
    }

    this.portalWarpCooldown = Math.max(0, this.portalWarpCooldown - frameDt);

    this.pollDriveControls(frameDt);
    this.updateCameraAndEnvironment(frameDt);

    const activeFocusPos =
      this.exploreMode === 'UNREAL_CAMERA' ? this.unrealCam.position : this.vehicle.position;
    const activeFocusVel =
      this.exploreMode === 'UNREAL_CAMERA' ? this.unrealCam.velocity : this.vehicle.linearVelocity;

    // Stream chunks & animate ambient level set-pieces around the active focus!
    this.world.updateStreaming(
      activeFocusPos,
      activeFocusVel,
      this.elapsedTime,
      frameDt,
      this.vehicle.position,
      Math.abs(this.vehicle.forwardSpeedMps),
      this.exploreMode === 'UNREAL_CAMERA',
      this.vehicle.linearVelocity,
      this.vehicle.isBoosting,
      this.controls.throttle,
      this.controls.steer
    );

    // Fly or drive through the Stone Pass Gate at the end of a course to warp to the next biome!
    if (this.portalWarpCooldown <= 0 && this.world.activePortal) {
      const pPos = this.world.activePortal.group.position;
      const distToPortal = Math.hypot(activeFocusPos.x - pPos.x, activeFocusPos.z - pPos.z);
      if (distToPortal < 16.5 && Math.abs(activeFocusPos.y - pPos.y) < 18.0) {
        this.cycleNextBiomeLevel();
      }
    }

    this.world.getNearbyObstacles(
      this.vehicle.position.z - 40,
      this.vehicle.position.z + 28,
      this.nearbyObstaclesCache
    );
    this.world.getNearbyHollowLogs(
      this.vehicle.position.z - 40,
      this.vehicle.position.z + 28,
      this.nearbyHollowLogsCache
    );
    this.world.getNearbyRootBridges(
      this.vehicle.position.z - 40,
      this.vehicle.position.z + 28,
      this.nearbyRootBridgesCache
    );

    const fixedDt = 1 / 240;
    this.physicsAccumulator = Math.min(this.physicsAccumulator + frameDt, fixedDt * 8);

    while (this.physicsAccumulator >= fixedDt) {
      // Vines wake, grow & sway around the observer camera, with allowVehicleAttack = FALSE in Unreal Cam!
      this.vines.stepPhysicsSubstep(
        fixedDt,
        this.elapsedTime,
        this.vehicle,
        this.world,
        this.nearbyObstaclesCache,
        activeFocusPos,
        this.exploreMode === 'PEACEFUL_DRIVE'
      );
      this.vehicle.stepPhysics(
        fixedDt,
        this.controls,
        this.world,
        this.nearbyObstaclesCache,
        this.nearbyHollowLogsCache,
        this.nearbyRootBridgesCache
      );
      if (this.exploreMode === 'PEACEFUL_DRIVE' && this.world.currentBiome === 'CARNIVOROUS_BOG') {
        this.world.carnivorousBogBuilder.stepPitcherGrappleSubstep(
          fixedDt,
          this.vehicle.position,
          this.vehicle.linearVelocity
        );
      }
      this.physicsAccumulator -= fixedDt;
    }

    // Auto-recover vehicle if it plunges off a sheer precipice, overboard into the storm sea, or into the trestle gorge!
    if (
      this.exploreMode === 'PEACEFUL_DRIVE' &&
      (this.world.currentBiome === 'SINGULARITY' ||
        this.world.currentBiome === 'CANYON_BRIDGES' ||
        this.world.currentBiome === 'CLOCKWORK_FOUNDRY' ||
        this.world.currentBiome === 'CARGO_MEGASHIPS' ||
        this.world.currentBiome === 'RUNAWAY_TRAINS' ||
        this.world.currentBiome === 'STRIP_MINE' ||
        this.world.currentBiome === 'SKYSCRAPER_RIG' ||
        this.world.currentBiome === 'AVALANCHE_GALLERY' ||
        this.world.currentBiome === 'SUBWAY_TBM_BORE' ||
        this.world.currentBiome === 'DYNAMITE_CLIFFSIDE' ||
        this.world.currentBiome === 'ROMAN_PARTHENON_HALLS')
    ) {
      const cliffSpec = this.world.getTrailSpec(this.vehicle.position.z);
      const rescueThresholdY =
        this.world.currentBiome === 'CARGO_MEGASHIPS'
          ? -10.5
          : this.world.currentBiome === 'SUBWAY_TBM_BORE'
          ? -12.0
          : this.world.currentBiome === 'ROMAN_PARTHENON_HALLS'
          ? -14.0
          : this.world.currentBiome === 'AVALANCHE_GALLERY' ||
            this.world.currentBiome === 'DYNAMITE_CLIFFSIDE'
          ? -18.0
          : this.world.currentBiome === 'SKYSCRAPER_RIG'
          ? -18.0
          : this.world.currentBiome === 'RUNAWAY_TRAINS' ||
            this.world.currentBiome === 'STRIP_MINE'
          ? -14.0
          : cliffSpec.baseY - 22.0;
      if (this.vehicle.position.y < rescueThresholdY) {
        this.cliffFallTimer += frameDt;
        if (this.cliffFallTimer > 0.75) {
          this.cliffFallTimer = 0;
          this.vehicle.resetAt(this.world, this.vehicle.position.z);
          this.snapDriveCameraImmediate();
          this.hud.showCallout(
            this.world.currentBiome === 'ROMAN_PARTHENON_HALLS'
              ? 'ROMAN FORUM HOIST · RETURNED INSIDE MARBLE TEMPLE HALL!'
              : this.world.currentBiome === 'DYNAMITE_CLIFFSIDE'
              ? 'CANYON GORGE CRANE RESCUE · RETURNED TO CLIFFSIDE HAUL BENCH!'
              : this.world.currentBiome === 'SUBWAY_TBM_BORE'
              ? 'SUBWAY DRAINAGE SUMP RESCUE · RETURNED TO NEAREST METRO STATION OR BORE!'
              : this.world.currentBiome === 'AVALANCHE_GALLERY'
              ? 'ALPINE GORGE HELI-HOIST RESCUE · RETURNED TO SNOW-SHED GALLERY!'
              : this.world.currentBiome === 'SKYSCRAPER_RIG'
              ? 'TOWER CRANE RESCUE · RETURNED TO SKYSCRAPER CONSTRUCTION AVENUE!'
              : this.world.currentBiome === 'STRIP_MINE'
              ? 'OPEN-PIT SUMP RESCUE · HOISTED ONTO NEAREST QUARRY HAUL BENCH!'
              : this.world.currentBiome === 'RUNAWAY_TRAINS'
              ? 'TRESTLE GORGE RESCUE · HOISTED ONTO NEAREST RUNAWAY TRAIN!'
              : this.world.currentBiome === 'CARGO_MEGASHIPS'
              ? 'MAN OVERBOARD RESCUE · HOISTED BACK ONTO NEAREST MEGASHIP DECK!'
              : this.world.currentBiome === 'CLOCKWORK_FOUNDRY'
              ? 'MOLTEN FOUNDRY RESCUE · RETURNED TO NEAREST BRASS COGWHEEL!'
              : this.world.currentBiome === 'CANYON_BRIDGES'
              ? 'CANYON CHASM RESCUE · RETURNED TO NEAREST SKY-ISLAND!'
              : 'CLIFF ABYSS RESCUE · RETURNED TO RIDGE'
          );
        }
      } else {
        this.cliffFallTimer = 0;
      }
    } else {
      this.cliffFallTimer = 0;
    }

    // Dynamic Storm Lightning Sky/Fog Flash Modulation (Martian Singularity & Storm-Tossed Cargo Megaships)!
    if (
      this.world.currentBiome === 'SINGULARITY' ||
      this.world.currentBiome === 'CARGO_MEGASHIPS'
    ) {
      const spec = BIOME_SPECS[this.world.currentBiome];
      const flash =
        this.world.currentBiome === 'CARGO_MEGASHIPS'
          ? this.world.cargoMegashipBuilder.currentLightningFlash
          : this.world.singularityBuilder.currentLightningFlash;
      const fog = this.scene.fog as THREE.FogExp2;
      this._stormFogBase.setHex(spec.fogColorHex);
      fog.color.copy(this._stormFogBase).lerp(this._lightningTint, flash * 0.62);
      this.sunLight.intensity = spec.sunIntensity + flash * 4.8;
      this.skyMat.uniforms.uHorizon.value.setRGB(
        lerp(spec.skyHorizonRGB[0], 0.88, flash * 0.72),
        lerp(spec.skyHorizonRGB[1], 0.96, flash * 0.72),
        lerp(spec.skyHorizonRGB[2], 1.0, flash * 0.72)
      );
      this.skyMat.uniforms.uZenith.value.setRGB(
        lerp(spec.skyZenithRGB[0], 0.55, flash * 0.65),
        lerp(spec.skyZenithRGB[1], 0.76, flash * 0.65),
        lerp(spec.skyZenithRGB[2], 0.88, flash * 0.65)
      );
    }

    this.buggyVisual.syncWithPhysics(this.vehicle, frameDt, false);
    this.vines.updateVisualGeometry();
    this.particles.update(frameDt, this.vehicle, this.elapsedTime, activeFocusPos);
    this.audio.updateContinuous(this.vehicle, 0);
    this.hud.update(this.exploreMode, this.unrealCam, this.vehicle, this.world);

    this.renderer.render(this.scene, this.camera);
  }
}

new FrontierSimulationApp();
