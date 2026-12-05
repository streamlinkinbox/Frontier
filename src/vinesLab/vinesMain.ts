import * as THREE from 'three';
import { VEHICLE_DESIGNS, VehicleDesignId } from '../vehicle/vehicleConfigs';
import { GlitterAttractorSystem, RigidAttachmentTransform } from './glitterAttractorSystem';
import { MovingTargetBody, VineArenaEnvironment } from './vineArenaEnvironment';
import { createVineBotanyAssetPack, VineBotanyAssetPack } from './vineBotanyAssets';
import { VineSimulationEngine } from './vineSimulationEngine';
import {
  getVineSpeciesSpec,
  VINE_SPECIES_CATALOG,
  VineSpeciesId,
  VinesToolMode,
} from './vineSpeciesSpecs';
import { CAR_BODY_ID } from './vineVehicleController';

class StandaloneVinesApplication {
  private readonly canvas: HTMLCanvasElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;

  private readonly sunLight: THREE.DirectionalLight;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly rimLight: THREE.DirectionalLight;
  private readonly bioGlowLight: THREE.PointLight;
  private readonly sunDiscMesh: THREE.Mesh;

  private readonly assets: VineBotanyAssetPack;
  private readonly arena: VineArenaEnvironment;
  private readonly glitter: GlitterAttractorSystem;
  private readonly vines: VineSimulationEngine;

  // Camera Orbit / Pan / Follow-Car State
  private camYaw = 0.26;
  private camPitch = 0.36;
  private camDist = 11.2;
  private targetYaw = 0.26;
  private targetPitch = 0.36;
  private targetDist = 11.2;
  private followCarCam = false;
  private readonly camTarget = new THREE.Vector3(0.2, 1.55, 1.6);
  private readonly desiredCamTarget = new THREE.Vector3(0.2, 1.55, 1.6);

  // Interactive Tool & Input State
  private activeTool: VinesToolMode = 'PAINT_ATTRACTOR';
  private activeSpecies: VineSpeciesId = 'ENGLISH_IVY';
  private brushRadius = 0.48;
  private autoSeedStroke = true;
  private patrolMotionOn = true;
  private twilightMode = false;
  private wasCarDisabledLastFrame = false;

  private isLmbDown = false;
  private isOrbiting = false;
  private isPanning = false;
  private strokeSeededThisDrag = false;
  private lastMouseX = 0;
  private lastMouseY = 0;
  private readonly lastPaintWorldPt = new THREE.Vector3(999, 999, 999);
  private readonly pointerNdc = new THREE.Vector2();
  private readonly raycaster = new THREE.Raycaster();
  private readonly keys = new Set<string>();

  // Dragging Moving Rigid Bodies or Vine Stems in 3D
  private draggedBody: MovingTargetBody | null = null;
  private readonly dragPlane = new THREE.Plane();
  private readonly dragPlaneHit = new THREE.Vector3();
  private readonly prevDragPos = new THREE.Vector3();

  private lastTimeMs = performance.now();
  private elapsed = 0;
  private toastTimer = 0;

  // UI Elements
  private readonly stPlantsEl = document.getElementById('st-plants')!;
  private readonly stNodesEl = document.getElementById('st-nodes')!;
  private readonly stGlitterEl = document.getElementById('st-glitter')!;
  private readonly stWrapsEl = document.getElementById('st-wraps')!;
  private readonly stSticksEl = document.getElementById('st-sticks')!;
  private readonly stBrokenEl = document.getElementById('st-broken')!;
  private readonly stSpeedEl = document.getElementById('st-speed')!;
  private readonly valWindshieldEl = document.getElementById('val-windshield')!;
  private readonly barWindshieldEl = document.getElementById('bar-windshield')!;
  private readonly valOvergrowthEl = document.getElementById('val-overgrowth')!;
  private readonly barOvergrowthEl = document.getElementById('bar-overgrowth')!;
  private readonly carDisabledBannerEl = document.getElementById('car-disabled-banner')!;
  private readonly carChassisLblEl = document.getElementById('car-chassis-lbl')!;
  private readonly btnCarModeEl = document.getElementById('btn-car-mode') as HTMLButtonElement;
  private readonly btnCamFollowEl = document.getElementById('btn-cam-follow') as HTMLButtonElement;
  private readonly descEl = document.getElementById('species-desc')!;
  private readonly toastEl = document.getElementById('event-toast')!;

  constructor() {
    this.canvas = document.getElementById('vines-canvas') as HTMLCanvasElement;
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x16221c);
    this.scene.fog = new THREE.FogExp2(0x16221c, 0.019);

    this.camera = new THREE.PerspectiveCamera(
      48,
      window.innerWidth / Math.max(1, window.innerHeight),
      0.08,
      160
    );

    // Botanical Sun + Sky Bounce + Rim Lighting
    this.hemiLight = new THREE.HemisphereLight(0xcde8ff, 0x384d34, 0.85);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff0d4, 2.55);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 1.0;
    this.sunLight.shadow.camera.far = 42;
    const d = 15.0;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);

    this.rimLight = new THREE.DirectionalLight(0x6fd8c4, 0.65);
    this.rimLight.position.set(-7, 5, -8);
    this.scene.add(this.rimLight);

    this.bioGlowLight = new THREE.PointLight(0x36f5d8, 0.45, 18);
    this.bioGlowLight.position.set(0, 2.4, 1.5);
    this.scene.add(this.bioGlowLight);

    this.sunDiscMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0xffe89e })
    );
    this.scene.add(this.sunDiscMesh);

    // Instantiate Botanical Assets, Courtyard + Frontier Vehicle Arena, Glitter Painter & Vines Engine
    this.assets = createVineBotanyAssetPack();
    this.arena = new VineArenaEnvironment(this.assets);
    this.scene.add(this.arena.root);

    this.glitter = new GlitterAttractorSystem();
    this.scene.add(this.glitter.group);

    this.vines = new VineSimulationEngine(this.assets, this.arena, this.glitter);
    this.vines.params.growthSpeed = 1.15;
    this.vines.params.intelligence = 1.25;
    this.scene.add(this.vines.root);

    this.vines.onObjectGrabbedByVine = (body, spec) => {
      this.showToast(
        `${spec.shortName.toUpperCase()} LATCHED & COILED ONTO ${body.label.toUpperCase()}!`
      );
    };
    this.vines.onVineBrokenByCar = () => {
      this.showToast(
        `⚡ ${this.arena.car.preset.name.toUpperCase()} TORQUE SNAPPED & BROKE LATCHED VINE!`
      );
    };
    this.vines.onCarColonizedByVine = (spec) => {
      this.showToast(
        `🌿 ${spec.shortName.toUpperCase()} SPROUTED ONTO CAR HULL — CREEPING TOWARD WINDSHIELD!`
      );
    };
    this.vines.onVineSnapped = () => {
      this.showToast('TENSILE STRESS EXCEEDED THRESHOLD · VINE STEM SNAPPED!');
    };

    this.syncSunLightPosition();
    this.buildUiBindings();
    this.bindPointerAndKeyboard();

    // Load Rich Default Living Sanctuary + Frontier Vehicle Target!
    this.loadSanctuaryPreset();

    window.addEventListener('resize', () => this.onResize());
    requestAnimationFrame((t) => this.frame(t));
  }

  // ===========================================================================
  // CURATED SHOWCASE & VEHICLE INTERACTION PRESETS
  // ===========================================================================

  private loadSanctuaryPreset(): void {
    this.vines.clearAllVines();
    this.glitter.clearAll();
    this.arena.resetMovingBodies();
    this.arena.setPatrolMotionEnabled(this.patrolMotionOn);
    this.syncCarModeButton();

    // 1. English Ivy climbing Left Archway Column & Stone Wall
    this.vines.plantSeed(
      new THREE.Vector3(-2.05, 0.45, -3.54),
      new THREE.Vector3(0, 0, 1),
      'ENGLISH_IVY',
      new THREE.Vector3(-0.1, 0.96, 0.1),
      null,
      26
    );
    this.vines.plantSeed(
      new THREE.Vector3(-3.8, 0.05, -3.94),
      new THREE.Vector3(0, 0, 1),
      'ENGLISH_IVY',
      new THREE.Vector3(0.15, 0.96, 0.05),
      null,
      22
    );

    // 2. Wisteria Liana twining up Right Pergola Columns & Draping Lavender Blossoms Overhead!
    this.vines.plantSeed(
      new THREE.Vector3(1.94, 0.34, -1.6),
      new THREE.Vector3(1, 0, 0),
      'WISTERIA_LIANA',
      new THREE.Vector3(0, 0.98, 0.15),
      null,
      28
    );
    this.vines.plantSeed(
      new THREE.Vector3(5.26, 0.34, 2.4),
      new THREE.Vector3(-1, 0, 0),
      'WISTERIA_LIANA',
      new THREE.Vector3(-0.1, 0.96, -0.2),
      null,
      26
    );

    // 3. Shimmering Bio-Auxin Glitter Spiral on the Hollow Stone Ring Monument
    for (let i = 0; i < 26; i++) {
      const ang = -Math.PI * 0.65 + (i / 25) * Math.PI * 1.85;
      const gx = -3.6 + Math.cos(ang) * 1.05;
      const gy = 2.82 + Math.sin(ang) * 1.05;
      const gz = 0.52;
      this.glitter.sprayDab(
        new THREE.Vector3(gx, gy, gz),
        new THREE.Vector3(0, 0, 1),
        0.22,
        'ATTRACTOR',
        12
      );
    }
    for (let y = 0.55; y <= 1.85; y += 0.24) {
      this.glitter.sprayDab(
        new THREE.Vector3(-3.6, y, 0.9),
        new THREE.Vector3(0, 0, 1),
        0.2,
        'ATTRACTOR',
        10
      );
    }
    this.vines.plantSeed(
      new THREE.Vector3(-3.6, 0.45, 0.92),
      new THREE.Vector3(0, 0, 1),
      'LUX_MYCELIAL',
      new THREE.Vector3(0, 1, 0),
      null,
      6
    );

    // 4. Intelligent Prehensile Predatory Snare & Passiflora Vines along the Car's Courtyard Loop!
    this.vines.plantSeed(
      new THREE.Vector3(-0.35, 0.02, 2.65),
      new THREE.Vector3(0, 1, 0),
      'PREDATORY_SNARE',
      new THREE.Vector3(0.08, 0.96, 0.25),
      null,
      16
    );
    this.vines.plantSeed(
      new THREE.Vector3(-3.4, 0.02, 5.1),
      new THREE.Vector3(0, 1, 0),
      'PREDATORY_SNARE',
      new THREE.Vector3(0.18, 0.96, -0.15).normalize(),
      null,
      16
    );
    this.vines.plantSeed(
      new THREE.Vector3(3.6, 0.02, 5.3),
      new THREE.Vector3(0, 1, 0),
      'PASSIFLORA_TENDRIL',
      new THREE.Vector3(-0.18, 0.96, -0.12).normalize(),
      null,
      17
    );
    this.vines.plantSeed(
      new THREE.Vector3(1.8, 0.34, 2.24),
      new THREE.Vector3(0, 0, -1),
      'PASSIFLORA_TENDRIL',
      new THREE.Vector3(0.18, 0.96, -0.18).normalize(),
      null,
      20
    );

    this.showToast(
      'LIVING RUIN + FRONTIER CAR READY · DRIVE WITH WASD + SHIFT BOOST TO SNAP GRABBING VINES!'
    );
  }

  private loadCarAmbushPreset(): void {
    this.vines.clearAllVines();
    this.glitter.clearAll();
    this.arena.resetMovingBodies();
    this.patrolMotionOn = true;
    this.arena.setPatrolMotionEnabled(true);
    (document.getElementById('btn-patrol') as HTMLButtonElement).textContent = '⏸ Patrol: ON';

    // Park car along the ambush corridor & set Auto-Drive ON (press WASD anytime to take the wheel!)
    this.arena.car.resetCarPose(new THREE.Vector3(-6.2, 0.56, 5.6), -Math.PI * 0.5);
    this.arena.car.autoDriveEnabled = true;
    this.syncCarModeButton();

    // Line both sides of the corridor with 8 intelligent vehicle-grabbing Predatory Snare & Passiflora vines!
    const ambushSpots: Array<[number, number, VineSpeciesId]> = [
      [-3.8, 3.6, 'PREDATORY_SNARE'],
      [-3.2, 7.5, 'PASSIFLORA_TENDRIL'],
      [-0.6, 3.5, 'PREDATORY_SNARE'],
      [0.2, 7.6, 'LUX_MYCELIAL'],
      [2.6, 3.6, 'PREDATORY_SNARE'],
      [3.2, 7.4, 'PASSIFLORA_TENDRIL'],
      [5.5, 4.2, 'PREDATORY_SNARE'],
      [-5.6, 2.2, 'WISTERIA_LIANA'],
    ];
    for (const [ax, az, sp] of ambushSpots) {
      this.vines.plantSeed(
        new THREE.Vector3(ax, 0.02, az),
        new THREE.Vector3(0, 1, 0),
        sp,
        new THREE.Vector3(0, 0.96, az > 5.5 ? -0.22 : 0.22).normalize(),
        null,
        16
      );
    }

    // Also seed a starter creeper right on the hood edge so windshield colonization begins immediately!
    this.seedCarWindshieldAndHood(2);

    this.showToast(
      'CAR AMBUSH GAUNTLET · HOLD [W + SHIFT] BOOST TO RIP THROUGH VINES BEFORE OVERGROWTH HITS 100%!'
    );
  }

  private loadBlankCanvasPreset(): void {
    this.vines.clearAllVines();
    this.glitter.clearAll();
    this.arena.resetMovingBodies();
    // Park car cleanly in front of the archway so user can paint glitter directly across its windshield & hood!
    this.arena.car.resetCarPose(new THREE.Vector3(0.0, 0.56, 4.8), Math.PI * 0.32);
    this.arena.car.autoDriveEnabled = false;
    this.syncCarModeButton();
    this.setToolMode('PAINT_ATTRACTOR');
    this.showToast(
      'PAINT CANVAS · PAINT SHIMMERING GLITTER DIRECTLY ON WALLS OR ACROSS THE CAR WINDSHIELD!'
    );
  }

  private loadHunterGauntletPreset(): void {
    this.vines.clearAllVines();
    this.glitter.clearAll();
    this.arena.resetMovingBodies();
    this.patrolMotionOn = true;
    this.arena.setPatrolMotionEnabled(true);
    this.arena.car.autoDriveEnabled = true;
    this.syncCarModeButton();
    (document.getElementById('btn-patrol') as HTMLButtonElement).textContent = '⏸ Patrol: ON';

    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const px = Math.cos(ang) * 2.85;
      const pz = 2.2 + Math.sin(ang) * 2.35;
      this.vines.plantSeed(
        new THREE.Vector3(px, 0.02, pz),
        new THREE.Vector3(0, 1, 0),
        i % 2 === 0 ? 'PREDATORY_SNARE' : 'PASSIFLORA_TENDRIL',
        new THREE.Vector3(-Math.cos(ang) * 0.2, 0.96, -Math.sin(ang) * 0.2).normalize(),
        null,
        15
      );
    }

    this.arena.spawnThrownTargetOrb(
      new THREE.Vector3(-3.8, 1.7, 1.2),
      new THREE.Vector3(4.6, 1.4, -0.4)
    );
    this.arena.spawnThrownTargetOrb(
      new THREE.Vector3(4.0, 1.9, 0.2),
      new THREE.Vector3(-4.2, 1.1, 0.9)
    );

    this.showToast(
      'HUNTER ARENA · VINES INTERCEPTING PATROL SPHERES, PENDULUM & MOVING FRONTIER VEHICLE!'
    );
  }

  /**
   * Plants climbing vines + sparkling Bio-Auxin Glitter across the car's windshield & hood/roof
   * so vines rapidly crawl across the glass and hull toward 100% vehicle disablement!
   */
  private seedCarWindshieldAndHood(seedCount = 4): void {
    const carBody = this.arena.movingBodies.find((b) => b.id === CAR_BODY_ID);
    if (!carBody) return;

    const attach: RigidAttachmentTransform = {
      id: CAR_BODY_ID,
      position: carBody.position,
      quaternion: carBody.quaternion,
    };

    // Spray Bio-Auxin Glitter across the curved windshield, hood, roof & side doors!
    const localGlitterTargets: Array<[number, number, number]> = [
      [0.0, 0.92, -0.62],
      [-0.45, 0.95, -0.58],
      [0.45, 0.95, -0.58],
      [0.0, 1.12, -0.35],
      [0.0, 0.64, -1.35],
      [0.0, 1.28, 0.25],
      [-0.95, 0.58, 0.0],
      [0.95, 0.58, 0.0],
      [0.0, 0.72, 1.38],
    ];
    const tmpWorld = new THREE.Vector3();
    const tmpLocalNrm = new THREE.Vector3();
    const tmpWorldNrm = new THREE.Vector3();

    for (const [lx, ly, lz] of localGlitterTargets) {
      const lp = new THREE.Vector3(lx, ly, lz);
      this.arena.car.queryLocalCarSurface(lp, tmpLocalNrm);
      this.arena.car.localToWorld(lp, tmpWorld);
      tmpWorldNrm.copy(tmpLocalNrm).applyQuaternion(carBody.quaternion).normalize();
      this.glitter.sprayDab(tmpWorld, tmpWorldNrm, 0.42, 'ATTRACTOR', 18, attach);
    }

    const seedLocalSpots: Array<[number, number, number, VineSpeciesId]> = [
      [-0.42, 0.66, -1.12, 'ENGLISH_IVY'],
      [0.42, 0.66, -1.12, 'PASSIFLORA_TENDRIL'],
      [-0.78, 0.58, 0.35, 'LUX_MYCELIAL'],
      [0.78, 0.58, 0.35, 'WISTERIA_LIANA'],
    ];
    for (let i = 0; i < Math.min(seedCount, seedLocalSpots.length); i++) {
      const [sx, sy, sz, spId] = seedLocalSpots[i];
      const lp = new THREE.Vector3(sx, sy, sz);
      this.arena.car.queryLocalCarSurface(lp, tmpLocalNrm);
      this.arena.car.localToWorld(lp, tmpWorld);
      tmpWorldNrm.copy(tmpLocalNrm).applyQuaternion(carBody.quaternion).normalize();
      this.vines.plantSeed(tmpWorld, tmpWorldNrm, spId, undefined, carBody, 3);
    }
  }

  // ===========================================================================
  // UI & INTERACTION BINDINGS
  // ===========================================================================

  private syncCarModeButton(): void {
    const auto = this.arena.car.autoDriveEnabled;
    this.btnCarModeEl.textContent = auto ? '🚗 Auto-Drive: ON' : '🎮 Manual WASD';
    this.btnCarModeEl.classList.toggle('active', auto);
  }

  private buildUiBindings(): void {
    // 1. Populate 5 Botanical Species Cards
    const speciesBar = document.getElementById('species-bar')!;
    speciesBar.innerHTML = VINE_SPECIES_CATALOG.map(
      (sp) => `
      <button class="species-chip ${sp.id === this.activeSpecies ? 'active' : ''}" data-species="${sp.id}">
        <span class="sp-name" style="color:${sp.badgeColor}">${sp.shortName}</span>
        <span class="sp-sub">${sp.climbingHabit}</span>
      </button>
    `
    ).join('');

    speciesBar.querySelectorAll<HTMLButtonElement>('.species-chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.activeSpecies = btn.dataset.species as VineSpeciesId;
        speciesBar
          .querySelectorAll('.species-chip')
          .forEach((b) => b.classList.toggle('active', b === btn));
        const spec = getVineSpeciesSpec(this.activeSpecies);
        this.descEl.textContent = `${spec.shortName} (${spec.scientificName}) — ${spec.description}`;
      });
    });

    // 2. Populate 4 Frontier Vehicle Designs (`NOMAD`, `TITAN`, `MANTIS`, `IRONCLAD`)
    const vehBar = document.getElementById('veh-design-bar')!;
    vehBar.innerHTML = VEHICLE_DESIGNS.map(
      (d) => `
      <button class="mini-btn ${d.id === this.arena.car.preset.id ? 'active' : ''}" data-veh="${d.id}" title="${d.subtitle}">
        ${d.id}
      </button>
    `
    ).join('');

    vehBar.querySelectorAll<HTMLButtonElement>('button[data-veh]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.veh as VehicleDesignId;
        const preset = this.arena.car.setVehicleDesign(id);
        vehBar
          .querySelectorAll('button[data-veh]')
          .forEach((b) => b.classList.toggle('active', b === btn));
        this.carChassisLblEl.textContent = preset.name.toUpperCase();
        this.showToast(
          `SWITCHED CHASSIS TO ${preset.name.toUpperCase()} (${preset.massKg} KG · ${preset.subtitle.toUpperCase()})`
        );
      });
    });

    // 3. Vehicle Controls (`Auto-Drive`, `Follow Cam`, `Seed Windshield`, `Clean & Repair Car`)
    this.btnCarModeEl.addEventListener('click', () => {
      this.arena.car.autoDriveEnabled = !this.arena.car.autoDriveEnabled;
      this.syncCarModeButton();
      this.showToast(
        this.arena.car.autoDriveEnabled
          ? 'AUTONOMOUS PATROL DRIVING ENABLED'
          : 'MANUAL DRIVING ACTIVE · USE WASD / ARROWS + [SHIFT] BOOST!'
      );
    });

    this.btnCamFollowEl.addEventListener('click', () => {
      this.followCarCam = !this.followCarCam;
      this.btnCamFollowEl.textContent = this.followCarCam
        ? '🎥 Cam: Follow Car'
        : '🎥 Cam: Free Orbit';
      this.btnCamFollowEl.classList.toggle('active', this.followCarCam);
    });

    document.getElementById('btn-seed-car')!.addEventListener('click', () => {
      this.seedCarWindshieldAndHood(4);
      this.showToast(
        'SEEDED CREEPING VINES & GLITTER ON WINDSHIELD · WATCH COVERAGE CLIMB TOWARD 100%!'
      );
    });

    document.getElementById('btn-clean-car')!.addEventListener('click', () => {
      this.vines.clearVinesOnBody(CAR_BODY_ID);
      this.wasCarDisabledLastFrame = false;
      this.showToast('✨ STRIPPED ALL VINES OFF CAR & WINDSHIELD · ENGINE & STEERING RESTORED!');
    });

    // 4. Tool Mode Buttons
    document.querySelectorAll<HTMLButtonElement>('.tool-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.setToolMode(btn.dataset.tool as VinesToolMode);
      });
    });

    // 5. Scene Presets
    const presetIds = ['pre-sanctuary', 'pre-car-ambush', 'pre-canvas', 'pre-gauntlet'];
    const setPresetActive = (id: string) => {
      presetIds.forEach((pid) => {
        document.getElementById(pid)!.classList.toggle('active', pid === id);
      });
    };
    document.getElementById('pre-sanctuary')!.addEventListener('click', () => {
      setPresetActive('pre-sanctuary');
      this.loadSanctuaryPreset();
    });
    document.getElementById('pre-car-ambush')!.addEventListener('click', () => {
      setPresetActive('pre-car-ambush');
      this.loadCarAmbushPreset();
    });
    document.getElementById('pre-canvas')!.addEventListener('click', () => {
      setPresetActive('pre-canvas');
      this.loadBlankCanvasPreset();
    });
    document.getElementById('pre-gauntlet')!.addEventListener('click', () => {
      setPresetActive('pre-gauntlet');
      this.loadHunterGauntletPreset();
    });

    // 6. Twilight Toggle
    const nightBtn = document.getElementById('btn-night') as HTMLButtonElement;
    nightBtn.addEventListener('click', () => {
      this.twilightMode = !this.twilightMode;
      nightBtn.textContent = this.twilightMode ? '☀️ TWILIGHT: ON' : '🌙 TWILIGHT: OFF';
      nightBtn.classList.toggle('active', this.twilightMode);
      if (this.twilightMode) {
        this.scene.background = new THREE.Color(0x070d12);
        (this.scene.fog as THREE.FogExp2).color.setHex(0x070d12);
        this.sunLight.intensity = 0.55;
        this.sunLight.color.setHex(0x7aa8ff);
        this.hemiLight.intensity = 0.35;
        this.bioGlowLight.intensity = 1.65;
      } else {
        this.scene.background = new THREE.Color(0x16221c);
        (this.scene.fog as THREE.FogExp2).color.setHex(0x16221c);
        this.sunLight.intensity = 2.55;
        this.sunLight.color.setHex(0xfff0d4);
        this.hemiLight.intensity = 0.85;
        this.bioGlowLight.intensity = 0.45;
      }
    });

    // 7. Sliders
    const bindSlider = (
      id: string,
      valId: string,
      fmt: (v: number) => string,
      cb: (v: number) => void
    ) => {
      const inp = document.getElementById(id) as HTMLInputElement;
      const lbl = document.getElementById(valId)!;
      inp.addEventListener('input', () => {
        const v = parseFloat(inp.value);
        lbl.textContent = fmt(v);
        cb(v);
      });
    };

    bindSlider(
      'rng-brush',
      'val-brush',
      (v) => `${v.toFixed(2)} m`,
      (v) => {
        this.brushRadius = v;
      }
    );
    bindSlider(
      'rng-growth',
      'val-growth',
      (v) => `${v.toFixed(2)}x`,
      (v) => {
        this.vines.params.growthSpeed = v;
      }
    );
    bindSlider(
      'rng-intel',
      'val-intel',
      (v) => `${v.toFixed(2)}x`,
      (v) => {
        this.vines.params.intelligence = v;
      }
    );
    bindSlider(
      'rng-sun',
      'val-sun',
      (v) => `${Math.round(v)}°`,
      (v) => {
        this.vines.params.sunAzimuthDeg = v;
        this.syncSunLightPosition();
      }
    );
    bindSlider(
      'rng-break',
      'val-break',
      (v) => `${v.toFixed(2)}x`,
      (v) => {
        this.vines.params.breakThresholdScale = v;
      }
    );
    bindSlider(
      'rng-wind',
      'val-wind',
      (v) => v.toFixed(2),
      (v) => {
        this.vines.params.windStrength = v;
      }
    );

    const chkAuto = document.getElementById('chk-autoseed') as HTMLInputElement;
    chkAuto.addEventListener('change', () => {
      this.autoSeedStroke = chkAuto.checked;
    });

    const patrolBtn = document.getElementById('btn-patrol') as HTMLButtonElement;
    patrolBtn.addEventListener('click', () => {
      this.patrolMotionOn = !this.patrolMotionOn;
      this.arena.setPatrolMotionEnabled(this.patrolMotionOn);
      patrolBtn.textContent = this.patrolMotionOn ? '⏸ Patrol: ON' : '▶ Patrol: OFF';
    });

    document.getElementById('btn-clear-glitter')!.addEventListener('click', () => {
      this.glitter.clearAll();
      this.showToast('CLEARED ALL SURFACE GLITTER PARTICLES');
    });

    document.getElementById('btn-clear-vines')!.addEventListener('click', () => {
      this.vines.clearAllVines();
      this.wasCarDisabledLastFrame = false;
      this.showToast('CLEARED ALL VINES · CAR & SANCTUARY CLEAN');
    });
  }

  private setToolMode(mode: VinesToolMode): void {
    this.activeTool = mode;
    document.querySelectorAll<HTMLButtonElement>('.tool-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tool === mode);
    });
    if (mode !== 'PAINT_ATTRACTOR' && mode !== 'PAINT_REPULSOR' && mode !== 'PLANT_SEED') {
      this.glitter.updateCursor(false);
    }
  }

  private bindPointerAndKeyboard(): void {
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    this.canvas.addEventListener('mousedown', (e) => {
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
      this.updatePointerNdc(e);

      if (e.button === 2 || (e.button === 0 && e.altKey)) {
        this.isOrbiting = true;
        return;
      }
      if (e.button === 1) {
        this.isPanning = true;
        return;
      }
      if (e.button === 0) {
        this.isLmbDown = true;
        this.strokeSeededThisDrag = false;
        this.lastPaintWorldPt.set(999, 999, 999);
        this.handleToolPrimaryDown();
      }
    });

    window.addEventListener('mousemove', (e) => {
      const dx = e.clientX - this.lastMouseX;
      const dy = e.clientY - this.lastMouseY;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
      this.updatePointerNdc(e);

      if (this.isOrbiting) {
        this.targetYaw -= dx * 0.0055;
        this.targetPitch = THREE.MathUtils.clamp(
          this.targetPitch + dy * 0.0052,
          -0.12,
          1.42
        );
        return;
      }

      if (this.isPanning) {
        this.followCarCam = false;
        this.btnCamFollowEl.textContent = '🎥 Cam: Free Orbit';
        this.btnCamFollowEl.classList.remove('active');
        const panScale = this.camDist * 0.0014;
        const right = new THREE.Vector3(Math.cos(this.camYaw), 0, -Math.sin(this.camYaw));
        this.desiredCamTarget.addScaledVector(right, -dx * panScale);
        this.desiredCamTarget.y = THREE.MathUtils.clamp(
          this.desiredCamTarget.y + dy * panScale,
          0.15,
          6.0
        );
        return;
      }

      this.handleToolHoverAndDrag();
    });

    window.addEventListener('mouseup', () => {
      this.isLmbDown = false;
      this.isOrbiting = false;
      this.isPanning = false;
      if (this.draggedBody) {
        this.draggedBody.isUserDragged = false;
        this.draggedBody = null;
      }
      this.vines.userGrabbedNodeIdx = -1;
    });

    this.canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const factor = e.deltaY > 0 ? 1.1 : 0.9;
        this.targetDist = THREE.MathUtils.clamp(this.targetDist * factor, 0.65, 26.0);
      },
      { passive: false }
    );

    window.addEventListener('keydown', (e) => {
      this.keys.add(e.code);
      if (e.code === 'Space') e.preventDefault();

      if (e.code === 'Digit1') this.setToolMode('PAINT_ATTRACTOR');
      else if (e.code === 'Digit2') this.setToolMode('PAINT_REPULSOR');
      else if (e.code === 'Digit3') this.setToolMode('PLANT_SEED');
      else if (e.code === 'Digit4') this.setToolMode('GRAB_INTERACT');
      else if (e.code === 'Digit5') this.setToolMode('PRUNE_SLASH');
      else if (e.code === 'KeyF') this.tossSphereAlongCursorRay();
      else if (
        e.code === 'KeyW' ||
        e.code === 'KeyA' ||
        e.code === 'KeyS' ||
        e.code === 'KeyD' ||
        e.code === 'ArrowUp' ||
        e.code === 'ArrowDown' ||
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight'
      ) {
        if (this.arena.car.autoDriveEnabled) {
          this.arena.car.autoDriveEnabled = false;
          this.syncCarModeButton();
        }
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });
  }

  private updatePointerNdc(e: MouseEvent): void {
    this.pointerNdc.x = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
    this.pointerNdc.y = -(e.clientY / Math.max(1, window.innerHeight)) * 2 + 1;
  }

  private raycastPaintableSurface(): {
    point: THREE.Vector3;
    normal: THREE.Vector3;
    object: THREE.Object3D;
    movingBody: MovingTargetBody | null;
  } | null {
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hits = this.raycaster.intersectObjects(this.arena.paintableMeshes, true);
    if (hits.length === 0) return null;
    const hit = hits[0];
    const worldNormal = hit.face
      ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld).normalize()
      : new THREE.Vector3(0, 1, 0);

    const movingBody = this.arena.findMovingBodyForObject(hit.object);

    return {
      point: hit.point.clone(),
      normal: worldNormal,
      object: hit.object,
      movingBody,
    };
  }

  private handleToolPrimaryDown(): void {
    if (this.activeTool === 'TOSS_OBJECT') {
      this.tossSphereAlongCursorRay();
      return;
    }

    if (this.activeTool === 'PLANT_SEED') {
      const surf = this.raycastPaintableSurface();
      if (surf) {
        const planted = this.vines.plantSeed(
          surf.point,
          surf.normal,
          this.activeSpecies,
          undefined,
          surf.movingBody,
          2
        );
        if (planted < 0) {
          this.showToast('A LIVING VINE ALREADY CLAIMS THIS SURFACE PATCH · TRY ANOTHER SPOT!');
          return;
        }
        const sp = getVineSpeciesSpec(this.activeSpecies);
        this.showToast(
          surf.movingBody
            ? `PLANTED ${sp.shortName.toUpperCase()} DIRECTLY ON ${surf.movingBody.label.toUpperCase()}!`
            : `PLANTED ${sp.shortName.toUpperCase()} SEED`
        );
      }
      return;
    }

    if (this.activeTool === 'GRAB_INTERACT') {
      this.raycaster.setFromCamera(this.pointerNdc, this.camera);
      const surf = this.raycastPaintableSurface();
      if (surf && surf.movingBody && surf.movingBody.id !== CAR_BODY_ID) {
        this.draggedBody = surf.movingBody;
        this.draggedBody.isUserDragged = true;
        this.prevDragPos.copy(this.draggedBody.position);
        const camForward = new THREE.Vector3();
        this.camera.getWorldDirection(camForward);
        this.dragPlane.setFromNormalAndCoplanarPoint(camForward.negate(), this.draggedBody.position);
        this.showToast(
          `GRABBED ${this.draggedBody.label.toUpperCase()} · DRAG PAST VINES OR YANK TO TEST TENSION!`
        );
        return;
      }

      const nodeIdx = this.vines.findClosestNodeToRay(this.raycaster.ray, 0.34);
      if (nodeIdx >= 0) {
        this.vines.userGrabbedNodeIdx = nodeIdx;
        const nodePos = this.vines.nodes[nodeIdx].pos;
        this.vines.userGrabTarget.copy(nodePos);
        const camForward = new THREE.Vector3();
        this.camera.getWorldDirection(camForward);
        this.dragPlane.setFromNormalAndCoplanarPoint(camForward.negate(), nodePos);
        this.showToast('GRABBED VINE BRANCH · PULL GENTLY TO BEND OR YANK HARD TO SNAP!');
      }
      return;
    }

    this.handleToolHoverAndDrag();
  }

  private handleToolHoverAndDrag(): void {
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);

    if (this.isLmbDown && this.activeTool === 'GRAB_INTERACT') {
      if (this.raycaster.ray.intersectPlane(this.dragPlane, this.dragPlaneHit)) {
        this.dragPlaneHit.y = Math.max(0.28, this.dragPlaneHit.y);
        if (this.draggedBody) {
          this.draggedBody.velocity
            .subVectors(this.dragPlaneHit, this.prevDragPos)
            .multiplyScalar(28);
          this.prevDragPos.copy(this.dragPlaneHit);
          this.draggedBody.position.copy(this.dragPlaneHit);
        } else if (this.vines.userGrabbedNodeIdx >= 0) {
          this.vines.userGrabTarget.copy(this.dragPlaneHit);
        }
      }
      return;
    }

    if (this.activeTool === 'PRUNE_SLASH') {
      this.glitter.updateCursor(false);
      if (this.isLmbDown) {
        const nodeIdx = this.vines.findClosestNodeToRay(this.raycaster.ray, 0.28);
        if (nodeIdx >= 0) {
          this.vines.severSubtreeAt(nodeIdx, false);
          this.showToast('PRUNED VINE BRANCH · DETACHED CUTTING FALLING!');
        }
      }
      return;
    }

    const surf = this.raycastPaintableSurface();
    if (
      !surf ||
      (this.activeTool !== 'PAINT_ATTRACTOR' &&
        this.activeTool !== 'PAINT_REPULSOR' &&
        this.activeTool !== 'PLANT_SEED')
    ) {
      this.glitter.updateCursor(false);
      return;
    }

    const cursorHex =
      this.activeTool === 'PAINT_REPULSOR'
        ? 0xff477e
        : this.activeTool === 'PLANT_SEED'
          ? 0x56ffe8
          : 0x9ef556;
    const cursorRad = this.activeTool === 'PLANT_SEED' ? 0.16 : this.brushRadius;
    this.glitter.updateCursor(true, surf.point, surf.normal, cursorRad, cursorHex);

    if (
      this.isLmbDown &&
      (this.activeTool === 'PAINT_ATTRACTOR' || this.activeTool === 'PAINT_REPULSOR')
    ) {
      if (surf.point.distanceTo(this.lastPaintWorldPt) >= this.brushRadius * 0.24) {
        this.lastPaintWorldPt.copy(surf.point);
        const kind = this.activeTool === 'PAINT_ATTRACTOR' ? 'ATTRACTOR' : 'REPULSOR';
        const attachment: RigidAttachmentTransform | undefined = surf.movingBody
          ? {
              id: surf.movingBody.id,
              position: surf.movingBody.position,
              quaternion: surf.movingBody.quaternion,
            }
          : undefined;

        this.glitter.sprayDab(surf.point, surf.normal, this.brushRadius, kind, 18, attachment);

        const hostId = surf.movingBody ? surf.movingBody.id : null;
        if (
          kind === 'ATTRACTOR' &&
          this.autoSeedStroke &&
          !this.strokeSeededThisDrag &&
          !this.vines.hasLivingVineNear(surf.point, hostId ? 1.35 : 2.35, hostId)
        ) {
          this.strokeSeededThisDrag = true;
          this.vines.plantSeed(
            surf.point,
            surf.normal,
            this.activeSpecies,
            undefined,
            surf.movingBody,
            1
          );
          const sp = getVineSpeciesSpec(this.activeSpecies);
          this.showToast(
            surf.movingBody
              ? `SPROUTED ${sp.shortName.toUpperCase()} ON ${surf.movingBody.label.toUpperCase()}!`
              : `AUTO-SPROUTED ${sp.shortName.toUpperCase()} TO COLONIZE YOUR GLITTER STROKE!`
          );
        }
      }
    }
  }

  private tossSphereAlongCursorRay(): void {
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const spawnOrigin = this.camera.position
      .clone()
      .addScaledVector(this.raycaster.ray.direction, 1.4);
    spawnOrigin.y = Math.max(0.75, spawnOrigin.y);
    const launchVel = this.raycaster.ray.direction
      .clone()
      .multiplyScalar(8.6)
      .add(new THREE.Vector3(0, 1.6, 0));
    this.arena.spawnThrownTargetOrb(spawnOrigin, launchVel);
    this.showToast('LAUNCHED KINETIC SPHERE · WATCH INTELLIGENT VINES PREDICT & GRAB IT!');
  }

  private syncSunLightPosition(): void {
    const az = THREE.MathUtils.degToRad(this.vines.params.sunAzimuthDeg);
    const el = THREE.MathUtils.degToRad(this.vines.params.sunElevationDeg);
    const r = 16.5;
    this.sunLight.position.set(
      Math.cos(el) * Math.sin(az) * r,
      Math.sin(el) * r,
      Math.cos(el) * Math.cos(az) * r
    );
    this.sunDiscMesh.position.copy(this.sunLight.position).multiplyScalar(1.6);
  }

  private showToast(msg: string): void {
    this.toastEl.textContent = msg;
    this.toastEl.classList.add('visible');
    this.toastTimer = 3.2;
  }

  private onResize(): void {
    this.camera.aspect = window.innerWidth / Math.max(1, window.innerHeight);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  // ===========================================================================
  // MAIN 60 FPS RENDER & SIMULATION LOOP
  // ===========================================================================

  private frame(nowMs: number): void {
    requestAnimationFrame((t) => this.frame(t));

    const dt = Math.min((nowMs - this.lastTimeMs) * 0.001, 0.05);
    this.lastTimeMs = nowMs;
    this.elapsed += dt;

    // 1. Update Manual Car Driving Input (`WASD` / `Arrows` + `Shift` Boost + `Space` Brake)
    const fwd = (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) -
      (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0);
    const str = (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0) -
      (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0);
    this.arena.playerCarInput.forward = fwd;
    this.arena.playerCarInput.steer = str;
    this.arena.playerCarInput.boost =
      this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    this.arena.playerCarInput.brake = this.keys.has('Space');

    // 2. Camera Pan (`IJKL` + `QE`) or Follow-Car Tracking
    const kbSpeed = 5.4 * dt;
    const forwardXZ = new THREE.Vector3(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw));
    const rightXZ = new THREE.Vector3(Math.cos(this.camYaw), 0, -Math.sin(this.camYaw));
    if (this.keys.has('KeyI')) this.desiredCamTarget.addScaledVector(forwardXZ, kbSpeed);
    if (this.keys.has('KeyK')) this.desiredCamTarget.addScaledVector(forwardXZ, -kbSpeed);
    if (this.keys.has('KeyL')) this.desiredCamTarget.addScaledVector(rightXZ, kbSpeed);
    if (this.keys.has('KeyJ')) this.desiredCamTarget.addScaledVector(rightXZ, -kbSpeed);
    if (this.keys.has('KeyE')) {
      this.desiredCamTarget.y = Math.min(6.0, this.desiredCamTarget.y + kbSpeed);
    }
    if (this.keys.has('KeyQ')) {
      this.desiredCamTarget.y = Math.max(0.15, this.desiredCamTarget.y - kbSpeed);
    }

    if (this.followCarCam) {
      this.desiredCamTarget.set(
        this.arena.car.position.x,
        this.arena.car.position.y + 0.75,
        this.arena.car.position.z
      );
    }

    // Smooth Camera Interpolation
    const smooth = 1.0 - Math.exp(-12.0 * dt);
    this.camYaw += (this.targetYaw - this.camYaw) * smooth;
    this.camPitch += (this.targetPitch - this.camPitch) * smooth;
    this.camDist += (this.targetDist - this.camDist) * smooth;
    this.camTarget.lerp(this.desiredCamTarget, smooth);

    const cosP = Math.cos(this.camPitch);
    this.camera.position.set(
      this.camTarget.x + Math.sin(this.camYaw) * cosP * this.camDist,
      this.camTarget.y + Math.sin(this.camPitch) * this.camDist,
      this.camTarget.z + Math.cos(this.camYaw) * cosP * this.camDist
    );
    this.camera.lookAt(this.camTarget);

    // 3. Step Vehicle & Moving Objects, Sync Car-Mounted Glitter, and Step Living Vines!
    this.arena.stepPhysics(dt, this.elapsed);
    this.glitter.update(dt, this.elapsed, this.arena.movingBodies);
    this.vines.update(dt, this.elapsed);

    // 4. Alert on 100% Car Vine Overgrowth Disablement!
    if (this.arena.car.isDisabledByVines && !this.wasCarDisabledLastFrame) {
      this.wasCarDisabledLastFrame = true;
      this.showToast(
        '⚠️ 100% VINE OVERGROWTH — VEHICLE COMPLETELY COVERED & DISABLED! CLICK [CLEAN & REPAIR CAR]'
      );
    } else if (!this.arena.car.isDisabledByVines) {
      this.wasCarDisabledLastFrame = false;
    }

    // 5. Update Telemetry Readouts & Overgrowth Bars
    const vStats = this.vines.getStats();
    const gStats = this.glitter.getActiveCounts();
    this.stPlantsEl.textContent = String(vStats.plants);
    this.stNodesEl.textContent = String(vStats.nodes);
    this.stGlitterEl.textContent = String(gStats.attractors);
    this.stWrapsEl.textContent = String(vStats.activeWraps);
    this.stSticksEl.textContent = String(vStats.activeSticks);
    this.stBrokenEl.textContent = String(this.arena.car.vinesBrokenByCar);
    this.stSpeedEl.textContent = this.arena.car.isDisabledByVines
      ? 'DISABLED'
      : `${Math.round(this.arena.car.speedKmh)} km/h`;

    const wsPct = Math.round(this.arena.car.windshieldCoverage * 100);
    const totalPct = Math.round(this.arena.car.totalOvergrowth * 100);
    this.valWindshieldEl.textContent = `${wsPct}%`;
    this.barWindshieldEl.style.width = `${wsPct}%`;
    this.barWindshieldEl.classList.toggle('critical', wsPct >= 75);

    this.valOvergrowthEl.textContent = `${totalPct}%`;
    this.barOvergrowthEl.style.width = `${totalPct}%`;
    this.barOvergrowthEl.classList.toggle('critical', totalPct >= 80);

    this.carDisabledBannerEl.classList.toggle('visible', this.arena.car.isDisabledByVines);

    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) {
        this.toastEl.classList.remove('visible');
      }
    }

    this.renderer.render(this.scene, this.camera);
  }
}

new StandaloneVinesApplication();
