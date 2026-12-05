import * as THREE from 'three';
import { GlitterAttractorSystem } from './glitterAttractorSystem';
import { MovingTargetBody, VineArenaEnvironment } from './vineArenaEnvironment';
import { createVineBotanyAssetPack, VineBotanyAssetPack } from './vineBotanyAssets';
import { VineSimulationEngine } from './vineSimulationEngine';
import {
  getVineSpeciesSpec,
  VINE_SPECIES_CATALOG,
  VineSpeciesId,
  VinesToolMode,
} from './vineSpeciesSpecs';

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

  // Camera Orbit / Pan / Zoom State
  private camYaw = 0.28;
  private camPitch = 0.34;
  private camDist = 9.4;
  private targetYaw = 0.28;
  private targetPitch = 0.34;
  private targetDist = 9.4;
  private readonly camTarget = new THREE.Vector3(0.2, 1.65, 0.2);
  private readonly desiredCamTarget = new THREE.Vector3(0.2, 1.65, 0.2);

  // Interactive Tool & Input State
  private activeTool: VinesToolMode = 'PAINT_ATTRACTOR';
  private activeSpecies: VineSpeciesId = 'ENGLISH_IVY';
  private brushRadius = 0.48;
  private autoSeedStroke = true;
  private patrolMotionOn = true;
  private twilightMode = false;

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
  private readonly stGrabsEl = document.getElementById('st-grabs')!;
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
    this.scene.fog = new THREE.FogExp2(0x16221c, 0.024);

    this.camera = new THREE.PerspectiveCamera(
      48,
      window.innerWidth / Math.max(1, window.innerHeight),
      0.08,
      140
    );

    // Botanical Sun + Sky Bounce + Rim Lighting
    this.hemiLight = new THREE.HemisphereLight(0xcde8ff, 0x384d34, 0.85);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff0d4, 2.55);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 1.0;
    this.sunLight.shadow.camera.far = 36;
    const d = 11.5;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);

    this.rimLight = new THREE.DirectionalLight(0x6fd8c4, 0.65);
    this.rimLight.position.set(-7, 5, -8);
    this.scene.add(this.rimLight);

    this.bioGlowLight = new THREE.PointLight(0x36f5d8, 0.45, 16);
    this.bioGlowLight.position.set(0, 2.4, 0.5);
    this.scene.add(this.bioGlowLight);

    // Subtle visual sun indicator high in the sky dome so Phototropism angle is visible!
    this.sunDiscMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0xffe89e })
    );
    this.scene.add(this.sunDiscMesh);

    // Instantiate Botanical Assets, Courtyard Arena, Glitter Painter & Vine Simulation Engine
    this.assets = createVineBotanyAssetPack();
    this.arena = new VineArenaEnvironment(this.assets);
    this.scene.add(this.arena.root);

    this.glitter = new GlitterAttractorSystem();
    this.scene.add(this.glitter.group);

    this.vines = new VineSimulationEngine(this.assets, this.arena, this.glitter);
    this.vines.params.growthSpeed = 1.15;
    this.vines.params.intelligence = 1.2;
    this.scene.add(this.vines.root);

    this.vines.onObjectGrabbedByVine = (body, spec) => {
      this.showToast(
        `${spec.shortName.toUpperCase()} LATCHED & COILED AROUND ${body.label.toUpperCase()}!`
      );
    };
    this.vines.onVineSnapped = () => {
      this.showToast('TENSILE STRESS EXCEEDED THRESHOLD · VINE STEM SNAPPED!');
    };

    this.syncSunLightPosition();
    this.buildUiBindings();
    this.bindPointerAndKeyboard();

    // Load Rich Default Living Sanctuary + Active Hunter Vines Preset!
    this.loadSanctuaryPreset();

    window.addEventListener('resize', () => this.onResize());
    requestAnimationFrame((t) => this.frame(t));
  }

  // ===========================================================================
  // CURATED SHOWCASE & GAMEPLAY PRESETS
  // ===========================================================================

  private loadSanctuaryPreset(): void {
    this.vines.clearAllVines();
    this.glitter.clearAll();
    this.arena.resetMovingBodies();
    this.arena.setPatrolMotionEnabled(this.patrolMotionOn);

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

    // 3. Pre-painted Shimmering Bio-Auxin Glitter Spiral on the Hollow Stone Ring Monument
    //    with a Bioluminescent Lux-Liana actively chasing & absorbing the glitter!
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
    // Paint vertical glitter trail up pedestal to feed into the ring!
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

    // 4. Intelligent Prehensile Predatory Snare & Passiflora Vines (Poised Upright & Column-Mounted!)
    this.vines.plantSeed(
      new THREE.Vector3(-0.35, 0.02, 0.05),
      new THREE.Vector3(0, 1, 0),
      'PREDATORY_SNARE',
      new THREE.Vector3(0.08, 0.96, 0.25),
      null,
      15
    );
    this.vines.plantSeed(
      new THREE.Vector3(1.62, 0.45, -3.55),
      new THREE.Vector3(-1, 0, 0.4).normalize(),
      'PREDATORY_SNARE',
      new THREE.Vector3(-0.25, 0.92, 0.32).normalize(),
      null,
      16
    );
    this.vines.plantSeed(
      new THREE.Vector3(1.8, 0.34, 2.24),
      new THREE.Vector3(0, 0, -1),
      'PASSIFLORA_TENDRIL',
      new THREE.Vector3(0.18, 0.96, -0.18).normalize(),
      null,
      20
    );
    this.vines.plantSeed(
      new THREE.Vector3(4.25, 0.02, -0.45),
      new THREE.Vector3(0, 1, 0),
      'PREDATORY_SNARE',
      new THREE.Vector3(-0.16, 0.96, 0.22).normalize(),
      null,
      15
    );

    this.showToast(
      'LIVING RUIN LOADED · PAINT GLITTER ON ANY SURFACE OR PRESS [F] TO TOSS MOVING TARGETS!'
    );
  }

  private loadBlankCanvasPreset(): void {
    this.vines.clearAllVines();
    this.glitter.clearAll();
    this.arena.resetMovingBodies();
    this.setToolMode('PAINT_ATTRACTOR');
    this.showToast(
      'CLEAN SCULPTURE CANVAS · DRAG LMB ACROSS WALLS, ARCHES OR RINGS TO PAINT GLITTER VINES!'
    );
  }

  private loadHunterGauntletPreset(): void {
    this.vines.clearAllVines();
    this.glitter.clearAll();
    this.arena.resetMovingBodies();
    this.patrolMotionOn = true;
    this.arena.setPatrolMotionEnabled(true);
    (document.getElementById('btn-patrol') as HTMLButtonElement).textContent = '⏸ Patrol: ON';

    // 5 Sculpted S-Curved Predatory Snare Hunters + 3 Column-Mounted Tendril/Lux Climbers!
    for (let i = 0; i < 5; i++) {
      const ang = (i / 5) * Math.PI * 2;
      const px = Math.cos(ang) * 2.45;
      const pz = 0.65 + Math.sin(ang) * 1.85;
      this.vines.plantSeed(
        new THREE.Vector3(px, 0.02, pz),
        new THREE.Vector3(0, 1, 0),
        'PREDATORY_SNARE',
        new THREE.Vector3(-Math.cos(ang) * 0.22, 0.96, -Math.sin(ang) * 0.22).normalize(),
        null,
        13
      );
    }
    this.vines.plantSeed(
      new THREE.Vector3(1.8, 0.34, 2.24),
      new THREE.Vector3(0, 0, -1),
      'PASSIFLORA_TENDRIL',
      new THREE.Vector3(0.15, 0.96, -0.15).normalize(),
      null,
      18
    );
    this.vines.plantSeed(
      new THREE.Vector3(1.94, 0.34, -1.6),
      new THREE.Vector3(1, 0, 0),
      'PASSIFLORA_TENDRIL',
      new THREE.Vector3(0.15, 0.96, 0.15).normalize(),
      null,
      18
    );
    this.vines.plantSeed(
      new THREE.Vector3(-1.62, 0.45, -3.55),
      new THREE.Vector3(1, 0, 0.4).normalize(),
      'LUX_MYCELIAL',
      new THREE.Vector3(0.18, 0.96, 0.18).normalize(),
      null,
      18
    );

    // Launch two bonus kinetic spheres into the gauntlet!
    this.arena.spawnThrownTargetOrb(
      new THREE.Vector3(-3.8, 1.7, 1.2),
      new THREE.Vector3(4.6, 1.4, -0.4)
    );
    this.arena.spawnThrownTargetOrb(
      new THREE.Vector3(4.0, 1.9, 0.2),
      new THREE.Vector3(-4.2, 1.1, 0.9)
    );

    this.showToast(
      'PREDATOR GAUNTLET ACTIVE · 8 INTELLIGENT VINES INTERCEPTING & COILING MOVING OBJECTS!'
    );
  }

  // ===========================================================================
  // UI & INTERACTION BINDINGS
  // ===========================================================================

  private buildUiBindings(): void {
    // Populate 5 Botanical Species Cards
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

    // Tool Mode Buttons
    document.querySelectorAll<HTMLButtonElement>('.tool-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.setToolMode(btn.dataset.tool as VinesToolMode);
      });
    });

    // Presets
    const setPresetActive = (id: string) => {
      ['pre-sanctuary', 'pre-canvas', 'pre-gauntlet'].forEach((pid) => {
        document.getElementById(pid)!.classList.toggle('active', pid === id);
      });
    };
    document.getElementById('pre-sanctuary')!.addEventListener('click', () => {
      setPresetActive('pre-sanctuary');
      this.loadSanctuaryPreset();
    });
    document.getElementById('pre-canvas')!.addEventListener('click', () => {
      setPresetActive('pre-canvas');
      this.loadBlankCanvasPreset();
    });
    document.getElementById('pre-gauntlet')!.addEventListener('click', () => {
      setPresetActive('pre-gauntlet');
      this.loadHunterGauntletPreset();
    });

    // Twilight / Bioluminescent Night Toggle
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

    // Sliders
    const bindSlider = (id: string, valId: string, fmt: (v: number) => string, cb: (v: number) => void) => {
      const inp = document.getElementById(id) as HTMLInputElement;
      const lbl = document.getElementById(valId)!;
      inp.addEventListener('input', () => {
        const v = parseFloat(inp.value);
        lbl.textContent = fmt(v);
        cb(v);
      });
    };

    bindSlider('rng-brush', 'val-brush', (v) => `${v.toFixed(2)} m`, (v) => {
      this.brushRadius = v;
    });
    bindSlider('rng-growth', 'val-growth', (v) => `${v.toFixed(2)}x`, (v) => {
      this.vines.params.growthSpeed = v;
    });
    bindSlider('rng-intel', 'val-intel', (v) => `${v.toFixed(2)}x`, (v) => {
      this.vines.params.intelligence = v;
    });
    bindSlider('rng-sun', 'val-sun', (v) => `${Math.round(v)}°`, (v) => {
      this.vines.params.sunAzimuthDeg = v;
      this.syncSunLightPosition();
    });
    bindSlider('rng-break', 'val-break', (v) => `${v.toFixed(2)}x`, (v) => {
      this.vines.params.breakThresholdScale = v;
    });
    bindSlider('rng-wind', 'val-wind', (v) => v.toFixed(2), (v) => {
      this.vines.params.windStrength = v;
    });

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
      this.showToast('CLEARED ALL VINES · READY TO SEED OR PAINT NEW GROWTH');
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
        this.targetDist = THREE.MathUtils.clamp(this.targetDist * factor, 0.65, 22.0);
      },
      { passive: false }
    );

    window.addEventListener('keydown', (e) => {
      this.keys.add(e.code);
      if (e.code === 'Digit1') this.setToolMode('PAINT_ATTRACTOR');
      else if (e.code === 'Digit2') this.setToolMode('PAINT_REPULSOR');
      else if (e.code === 'Digit3') this.setToolMode('PLANT_SEED');
      else if (e.code === 'Digit4') this.setToolMode('GRAB_INTERACT');
      else if (e.code === 'Digit5') this.setToolMode('PRUNE_SLASH');
      else if (e.code === 'KeyF') this.tossSphereAlongCursorRay();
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

    // Check if hit belongs to one of the MovingTargetBodies!
    let movingBody: MovingTargetBody | null = null;
    for (const b of this.arena.movingBodies) {
      if (hit.object === b.mesh || b.mesh.children.includes(hit.object)) {
        movingBody = b;
        break;
      }
    }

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
        this.vines.plantSeed(
          surf.point,
          surf.normal,
          this.activeSpecies,
          undefined,
          surf.movingBody,
          2
        );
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
      // 1. First check if clicking a Moving Rigid Body (Sphere / Pendulum / Crate)
      const surf = this.raycastPaintableSurface();
      if (surf && surf.movingBody) {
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

      // 2. Otherwise check if grabbing a Vine Stem Node directly!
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

    // Paint Glitter / Repulsor / Prune Blade also execute immediately on mousedown!
    this.handleToolHoverAndDrag();
  }

  private handleToolHoverAndDrag(): void {
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);

    // Handle active 3D Dragging of Object or Vine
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

    // Handle Prune / Slash Blade
    if (this.activeTool === 'PRUNE_SLASH') {
      this.glitter.updateCursor(false);
      if (this.isLmbDown) {
        const nodeIdx = this.vines.findClosestNodeToRay(this.raycaster.ray, 0.26);
        if (nodeIdx >= 0) {
          this.vines.severSubtreeAt(nodeIdx, false);
          this.showToast('PRUNED VINE BRANCH · DETACHED CUTTING FALLING!');
        }
      }
      return;
    }

    // Surface Cursor & Painting for Glitter Attractors, Repulsors & Seed Placement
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
        this.glitter.sprayDab(surf.point, surf.normal, this.brushRadius, kind, 18);

        // Smart Auto-Sprout: if painting Bio-Auxin Glitter on an isolated structure with no nearby vine,
        // sprout a new root seed right at the start of your painted glitter trail!
        if (
          kind === 'ATTRACTOR' &&
          this.autoSeedStroke &&
          !this.strokeSeededThisDrag &&
          !this.vines.hasLivingVineNear(surf.point, 2.35)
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
            `AUTO-SPROUTED ${sp.shortName.toUpperCase()} TO COLONIZE YOUR GLITTER STROKE!`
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
    this.toastTimer = 3.1;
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

    // Keyboard WASD / QE Smooth Pan
    const kbSpeed = 4.8 * dt;
    const forwardXZ = new THREE.Vector3(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw));
    const rightXZ = new THREE.Vector3(Math.cos(this.camYaw), 0, -Math.sin(this.camYaw));
    if (this.keys.has('KeyW')) this.desiredCamTarget.addScaledVector(forwardXZ, kbSpeed);
    if (this.keys.has('KeyS')) this.desiredCamTarget.addScaledVector(forwardXZ, -kbSpeed);
    if (this.keys.has('KeyD')) this.desiredCamTarget.addScaledVector(rightXZ, kbSpeed);
    if (this.keys.has('KeyA')) this.desiredCamTarget.addScaledVector(rightXZ, -kbSpeed);
    if (this.keys.has('KeyE')) {
      this.desiredCamTarget.y = Math.min(6.0, this.desiredCamTarget.y + kbSpeed);
    }
    if (this.keys.has('KeyQ')) {
      this.desiredCamTarget.y = Math.max(0.15, this.desiredCamTarget.y - kbSpeed);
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

    // Step Moving Objects, Glitter Shader & Living Vines Simulation!
    this.arena.stepPhysics(dt, this.elapsed);
    this.glitter.update(dt, this.elapsed);
    this.vines.update(dt, this.elapsed);

    // Update Telemetry Readouts
    const vStats = this.vines.getStats();
    const gStats = this.glitter.getActiveCounts();
    this.stPlantsEl.textContent = String(vStats.plants);
    this.stNodesEl.textContent = String(vStats.nodes);
    this.stGlitterEl.textContent = String(gStats.attractors);
    this.stGrabsEl.textContent = String(vStats.activeGrabs);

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
