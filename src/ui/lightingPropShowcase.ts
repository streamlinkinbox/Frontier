import * as THREE from 'three';
import {
  ArchitecturalLightingLibrary,
  BuiltLightingFixture,
  createStudioSoftboxEnvMap,
  LIGHTING_FIXTURE_CATALOG,
  LightingFixtureId,
} from '../world/architecturalLightingProps';

type BackdropTheme = 'CHARCOAL' | 'SEAMLESS_GREY' | 'VAULT_NIGHT';

export class LightingPropShowcase {
  public isOpen = true;

  private readonly library: ArchitecturalLightingLibrary;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly envMap: THREE.Texture;

  private readonly keyLight: THREE.DirectionalLight;
  private readonly fillLight: THREE.DirectionalLight;
  private readonly rimLight: THREE.DirectionalLight;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly fixtureSpot: THREE.SpotLight;
  private readonly fixturePoint: THREE.PointLight;
  private readonly floorMesh: THREE.Mesh;
  private readonly ceilingPlateMesh: THREE.Mesh;
  private readonly cycloramaMat: THREE.MeshStandardMaterial;

  private activeFixture: BuiltLightingFixture | null = null;
  private activeIndex = 0;

  // Orbit camera state
  private camYaw = -0.62;
  private camPitch = 0.16;
  private camDist = 0.85;
  private targetYaw = -0.62;
  private targetPitch = 0.16;
  private targetDist = 0.85;
  private panOffset = new THREE.Vector3(0, 0, 0);
  private targetPan = new THREE.Vector3(0, 0, 0);

  private dimmer = 1.0;
  private autoRotate = true;
  private gentleSway = true;
  private backdropTheme: BackdropTheme = 'CHARCOAL';
  private elapsed = 0;

  private isDragging = false;
  private dragButton = 0;
  private lastMouseX = 0;
  private lastMouseY = 0;

  // DOM Elements
  private rootEl!: HTMLDivElement;
  private titleEl!: HTMLElement;
  private catEl!: HTMLElement;
  private descEl!: HTMLElement;
  private kelvinBadgeEl!: HTMLElement;
  private indexBadgeEl!: HTMLElement;
  private dimmerValEl!: HTMLElement;
  private chipButtons: HTMLButtonElement[] = [];

  public onJumpToMarketWorld: (() => void) | null = null;
  public onToggleStateChange: ((open: boolean) => void) | null = null;

  constructor(
    container: HTMLElement,
    renderer: THREE.WebGLRenderer,
    sharedLibrary: ArchitecturalLightingLibrary
  ) {
    this.library = sharedLibrary;
    this.scene = new THREE.Scene();
    this.envMap = createStudioSoftboxEnvMap(renderer);
    this.scene.environment = this.envMap;
    this.scene.environmentIntensity = 1.18;
    this.scene.background = new THREE.Color(0x171a20);

    this.camera = new THREE.PerspectiveCamera(
      38,
      window.innerWidth / window.innerHeight,
      0.02,
      40
    );

    // Three-point architectural product photography lighting
    this.hemiLight = new THREE.HemisphereLight(0xf3f6ff, 0x2a2d35, 0.85);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfffaf2, 1.85);
    this.keyLight.position.set(2.4, 3.6, 2.8);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(2048, 2048);
    this.keyLight.shadow.camera.near = 0.2;
    this.keyLight.shadow.camera.far = 14;
    const sc = 2.2;
    this.keyLight.shadow.camera.left = -sc;
    this.keyLight.shadow.camera.right = sc;
    this.keyLight.shadow.camera.top = sc;
    this.keyLight.shadow.camera.bottom = -sc;
    this.keyLight.shadow.bias = -0.0004;
    this.scene.add(this.keyLight);

    this.fillLight = new THREE.DirectionalLight(0xdce8ff, 0.95);
    this.fillLight.position.set(-3.0, 1.8, 2.2);
    this.scene.add(this.fillLight);

    this.rimLight = new THREE.DirectionalLight(0xffe9cc, 1.15);
    this.rimLight.position.set(-0.6, 2.5, -3.2);
    this.scene.add(this.rimLight);

    // Live emitted light from the active luminaire onto the studio plinth/floor
    this.fixtureSpot = new THREE.SpotLight(0xffe0b2, 3.6, 6.5, Math.PI * 0.36, 0.58, 1.3);
    this.fixtureSpot.position.set(0, 0, 0);
    this.fixtureSpot.target.position.set(0, -1.2, 0);
    this.scene.add(this.fixtureSpot);
    this.scene.add(this.fixtureSpot.target);

    this.fixturePoint = new THREE.PointLight(0xffe0b2, 1.2, 4.5, 1.5);
    this.fixturePoint.position.set(0, -0.04, 0);
    this.scene.add(this.fixturePoint);

    // Satin architectural studio floor catching realistic light pools & specular reflections
    this.cycloramaMat = new THREE.MeshStandardMaterial({
      color: 0x20242c,
      roughness: 0.36,
      metalness: 0.18,
    });
    this.floorMesh = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 5.5, 0.06, 64), this.cycloramaMat);
    this.floorMesh.position.y = -0.86;
    this.floorMesh.receiveShadow = true;
    this.scene.add(this.floorMesh);

    // Subtle upper architectural ceiling mounting datum plane
    this.ceilingPlateMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(1.65, 1.65, 0.04, 64),
      new THREE.MeshStandardMaterial({
        color: 0x1a1d24,
        roughness: 0.65,
        metalness: 0.2,
      })
    );
    this.ceilingPlateMesh.position.y = 0.98;
    this.ceilingPlateMesh.receiveShadow = true;
    this.scene.add(this.ceilingPlateMesh);

    this.injectStyles();
    this.buildDom(container);
    this.selectFixtureByIndex(0);
    this.applyBackdropTheme('CHARCOAL');
  }

  public setOpen(open: boolean): void {
    if (this.isOpen === open) return;
    this.isOpen = open;
    this.rootEl.style.display = open ? 'flex' : 'none';
    if (this.onToggleStateChange) this.onToggleStateChange(open);
  }

  public toggle(): void {
    this.setOpen(!this.isOpen);
  }

  public resize(width: number, height: number): void {
    this.camera.aspect = width / Math.max(1, height);
    this.camera.updateProjectionMatrix();
  }

  public selectFixtureById(id: LightingFixtureId): void {
    const idx = LIGHTING_FIXTURE_CATALOG.findIndex((f) => f.id === id);
    if (idx >= 0) this.selectFixtureByIndex(idx);
  }

  public stepFixture(delta: number): void {
    this.selectFixtureByIndex(this.activeIndex + delta);
  }

  public selectFixtureByIndex(index: number): void {
    const count = LIGHTING_FIXTURE_CATALOG.length;
    this.activeIndex = ((index % count) + count) % count;
    const spec = LIGHTING_FIXTURE_CATALOG[this.activeIndex];

    if (this.activeFixture) {
      this.scene.remove(this.activeFixture.root);
    }

    const dropLen =
      spec.id === 'GEOMETRIC_TRIANGLE_CEILING_MATRIX'
        ? 0.0
        : spec.id === 'TRACK_MOUNTED_COB_SPOTLIGHT'
        ? 0.0
        : 0.86;

    this.activeFixture = this.library.createFixture(spec.id, dropLen);

    // Align ceiling mount seamlessly to sub-millimeter precision with upper architectural slab
    if (spec.id === 'GEOMETRIC_TRIANGLE_CEILING_MATRIX') {
      this.ceilingPlateMesh.visible = false;
      this.activeFixture.root.position.set(0, 0.1, 0);
    } else {
      this.activeFixture.root.position.set(0, 0, 0);
      this.activeFixture.root.updateMatrixWorld(true);
      const bbox = new THREE.Box3().setFromObject(this.activeFixture.root);
      this.ceilingPlateMesh.visible = true;
      this.ceilingPlateMesh.position.y = bbox.max.y + 0.018;
    }

    this.scene.add(this.activeFixture.root);

    // Frame camera cleanly onto the newly selected luminaire
    this.targetYaw = spec.defaultCamYaw;
    this.targetPitch = spec.defaultCamPitch;
    this.targetDist = spec.defaultCamDist;
    this.targetPan.set(0, spec.targetOffsetY, 0);

    // Update live spotlight/pointlight color & aim
    this.fixtureSpot.color.setHex(spec.lightColorHex);
    this.fixturePoint.color.setHex(spec.lightColorHex);
    if (spec.lightDir === 'ANGLED_SPOT') {
      this.fixtureSpot.target.position.set(-0.35, -0.86, 0.15);
    } else {
      this.fixtureSpot.target.position.set(0, -0.86, 0);
    }
    this.applyDimmer(this.dimmer);

    // Update UI text & active chip highlight
    this.indexBadgeEl.textContent = `PROP ${String(spec.index).padStart(2, '0')} / 17`;
    this.titleEl.textContent = spec.name;
    this.catEl.textContent = spec.category.toUpperCase();
    this.descEl.textContent = spec.summary;
    this.kelvinBadgeEl.textContent = `${spec.kelvin}K`;

    this.chipButtons.forEach((btn, i) => {
      btn.classList.toggle('active', i === this.activeIndex);
    });
    const activeBtn = this.chipButtons[this.activeIndex];
    if (activeBtn) {
      activeBtn.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
    }
  }

  private applyDimmer(val: number): void {
    this.dimmer = val;
    this.dimmerValEl.textContent = val <= 0.01 ? 'OFF (0%)' : `${Math.round(val * 100)}%`;
    if (this.activeFixture) {
      for (const item of this.activeFixture.emissiveMaterials) {
        item.mat.emissiveIntensity = item.baseIntensity * val;
      }
    }
    this.fixtureSpot.intensity = 3.8 * val;
    this.fixturePoint.intensity = 1.25 * val;
  }

  private applyBackdropTheme(theme: BackdropTheme): void {
    this.backdropTheme = theme;
    if (theme === 'SEAMLESS_GREY') {
      // Exact studio light-grey seamless paper from reference photos #01, #05, #07-#10, #13-#15, #17!
      this.scene.background = new THREE.Color(0xdadce2);
      this.cycloramaMat.color.setHex(0xd2d5dc);
      this.cycloramaMat.roughness = 0.68;
      this.cycloramaMat.metalness = 0.04;
      this.hemiLight.intensity = 1.35;
      this.keyLight.intensity = 2.05;
    } else if (theme === 'VAULT_NIGHT') {
      this.scene.background = new THREE.Color(0x0b0d12);
      this.cycloramaMat.color.setHex(0x151821);
      this.cycloramaMat.roughness = 0.22;
      this.cycloramaMat.metalness = 0.32;
      this.hemiLight.intensity = 0.35;
      this.keyLight.intensity = 0.85;
    } else {
      this.scene.background = new THREE.Color(0x181b22);
      this.cycloramaMat.color.setHex(0x21252e);
      this.cycloramaMat.roughness = 0.36;
      this.cycloramaMat.metalness = 0.18;
      this.hemiLight.intensity = 0.92;
      this.keyLight.intensity = 1.85;
    }

    const themeBtns = this.rootEl.querySelectorAll<HTMLButtonElement>('[data-backdrop]');
    themeBtns.forEach((b) => {
      b.classList.toggle('active', b.dataset.backdrop === theme);
    });
  }

  public updateAndRender(dt: number, renderer: THREE.WebGLRenderer): void {
    if (!this.isOpen) return;
    this.elapsed += dt;

    if (this.autoRotate && !this.isDragging) {
      this.targetYaw += dt * 0.26;
    }

    // Smooth subtle pendulum cable breeze on suspended fixtures
    if (this.activeFixture) {
      const id = this.activeFixture.id;
      const isRigidCeiling =
        id === 'GEOMETRIC_TRIANGLE_CEILING_MATRIX' ||
        id === 'TRACK_MOUNTED_COB_SPOTLIGHT' ||
        id === 'GALVANIZED_STIRRUP_DOWNLIGHT';
      if (this.gentleSway && !isRigidCeiling) {
        this.activeFixture.swayPivot.rotation.z = Math.sin(this.elapsed * 1.15) * 0.012;
        this.activeFixture.swayPivot.rotation.x = Math.cos(this.elapsed * 0.87) * 0.009;
      } else {
        this.activeFixture.swayPivot.rotation.set(0, 0, 0);
      }
    }

    const smooth = 1 - Math.exp(-12 * dt);
    this.camYaw += (this.targetYaw - this.camYaw) * smooth;
    this.camPitch += (this.targetPitch - this.camPitch) * smooth;
    this.camDist += (this.targetDist - this.camDist) * smooth;
    this.panOffset.lerp(this.targetPan, smooth);

    const cosP = Math.cos(this.camPitch);
    this.camera.position.set(
      this.panOffset.x + Math.sin(this.camYaw) * cosP * this.camDist,
      this.panOffset.y + Math.sin(this.camPitch) * this.camDist,
      this.panOffset.z + Math.cos(this.camYaw) * cosP * this.camDist
    );
    this.camera.lookAt(this.panOffset);

    renderer.render(this.scene, this.camera);
  }

  private buildDom(container: HTMLElement): void {
    const el = document.createElement('div');
    el.className = 'lps-overlay';
    this.rootEl = el;

    const cardsHtml = LIGHTING_FIXTURE_CATALOG.map(
      (f, idx) => `
      <button class="lps-chip ${idx === 0 ? 'active' : ''}" data-idx="${idx}">
        <span class="lps-chip-num">#${String(f.index).padStart(2, '0')}</span>
        <span class="lps-chip-name">${f.name}</span>
        <span class="lps-chip-k">${f.kelvin}K</span>
      </button>`
    ).join('');

    el.innerHTML = `
      <div class="lps-drag-stage" id="lps-stage" title="Drag to Orbit 360° · Right-Drag to Pan · Scroll to Macro-Zoom"></div>

      <div class="lps-top-bar">
        <div class="lps-brand-card">
          <div class="lps-eyebrow">
            <span class="lps-badge" id="lps-index-badge">PROP 01 / 17</span>
            <span class="lps-cat" id="lps-cat">KINETIC INDUSTRIAL LINEAR</span>
            <span class="lps-kelvin" id="lps-kelvin">2800K</span>
          </div>
          <h2 class="lps-title" id="lps-title">Geared Twin-Wing V-Reflector Pendant</h2>
          <p class="lps-desc" id="lps-desc"></p>
        </div>

        <div class="lps-controls-card">
          <div class="lps-ctrl-row">
            <button class="lps-btn lps-btn-primary" id="lps-btn-market">[9] SEE INSTALLED IN UNDERGROUND MARKET</button>
            <button class="lps-btn lps-btn-close" id="lps-btn-close">[L / ESC] RETURN TO DRIVING</button>
          </div>

          <div class="lps-ctrl-row">
            <span class="lps-lbl">STUDIO BACKDROP:</span>
            <button class="lps-pill active" data-backdrop="CHARCOAL">DARK GALLERY</button>
            <button class="lps-pill" data-backdrop="SEAMLESS_GREY">STUDIO PAPER</button>
            <button class="lps-pill" data-backdrop="VAULT_NIGHT">NIGHT BEAM</button>
          </div>

          <div class="lps-ctrl-row">
            <span class="lps-lbl">CAMERA ANGLE:</span>
            <button class="lps-pill" id="lps-cam-hero">HERO 3/4</button>
            <button class="lps-pill" id="lps-cam-macro">MACRO HARDWARE</button>
            <button class="lps-pill" id="lps-cam-optic">UNDERSIDE OPTIC</button>
            <button class="lps-pill active" id="lps-btn-spin">TURNTABLE: ON</button>
          </div>

          <div class="lps-slider-wrap">
            <div class="lps-slider-head">
              <span>LUMINAIRE OUTPUT / DIMMER</span>
              <strong id="lps-dimmer-val">100%</strong>
            </div>
            <input type="range" id="lps-dimmer" min="0" max="1.6" step="0.02" value="1.0" />
          </div>
        </div>
      </div>

      <div class="lps-bottom-dock">
        <div class="lps-nav-bar">
          <button class="lps-arrow" id="lps-prev">◀ PREV FIXTURE</button>
          <span class="lps-hint">LMB DRAG: 360° ORBIT &nbsp;·&nbsp; RMB DRAG: PAN &nbsp;·&nbsp; SCROLL: MACRO ZOOM (UP TO 16cm) &nbsp;·&nbsp; [◀ / ▶] CYCLE ALL 17 PROPS</span>
          <button class="lps-arrow" id="lps-next">NEXT FIXTURE ▶</button>
        </div>
        <div class="lps-catalog-strip" id="lps-strip">
          ${cardsHtml}
        </div>
      </div>
    `;

    container.appendChild(el);

    this.titleEl = el.querySelector('#lps-title')!;
    this.catEl = el.querySelector('#lps-cat')!;
    this.descEl = el.querySelector('#lps-desc')!;
    this.kelvinBadgeEl = el.querySelector('#lps-kelvin')!;
    this.indexBadgeEl = el.querySelector('#lps-index-badge')!;
    this.dimmerValEl = el.querySelector('#lps-dimmer-val')!;
    this.chipButtons = Array.from(el.querySelectorAll<HTMLButtonElement>('.lps-chip'));

    this.chipButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.idx || '0');
        this.selectFixtureByIndex(idx);
      });
    });

    el.querySelector('#lps-prev')!.addEventListener('click', () => {
      this.selectFixtureByIndex(this.activeIndex - 1);
    });
    el.querySelector('#lps-next')!.addEventListener('click', () => {
      this.selectFixtureByIndex(this.activeIndex + 1);
    });

    el.querySelector('#lps-btn-close')!.addEventListener('click', () => {
      this.setOpen(false);
    });
    el.querySelector('#lps-btn-market')!.addEventListener('click', () => {
      this.setOpen(false);
      if (this.onJumpToMarketWorld) this.onJumpToMarketWorld();
    });

    el.querySelectorAll<HTMLButtonElement>('[data-backdrop]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.applyBackdropTheme(btn.dataset.backdrop as BackdropTheme);
      });
    });

    const spinBtn = el.querySelector<HTMLButtonElement>('#lps-btn-spin')!;
    spinBtn.addEventListener('click', () => {
      this.autoRotate = !this.autoRotate;
      spinBtn.textContent = `TURNTABLE: ${this.autoRotate ? 'ON' : 'OFF'}`;
      spinBtn.classList.toggle('active', this.autoRotate);
    });

    el.querySelector('#lps-cam-hero')!.addEventListener('click', () => {
      if (!this.activeFixture) return;
      const s = this.activeFixture.spec;
      this.targetYaw = s.defaultCamYaw;
      this.targetPitch = s.defaultCamPitch;
      this.targetDist = s.defaultCamDist;
      this.targetPan.set(0, s.targetOffsetY, 0);
    });
    el.querySelector('#lps-cam-macro')!.addEventListener('click', () => {
      if (!this.activeFixture) return;
      const s = this.activeFixture.spec;
      this.targetDist = Math.max(0.28, s.defaultCamDist * 0.46);
      this.targetPitch = 0.24;
      this.targetPan.set(0, s.targetOffsetY + 0.08, 0);
    });
    el.querySelector('#lps-cam-optic')!.addEventListener('click', () => {
      if (!this.activeFixture) return;
      const s = this.activeFixture.spec;
      this.targetDist = Math.max(0.34, s.defaultCamDist * 0.62);
      this.targetPitch = -0.62;
      this.targetPan.set(0, s.targetOffsetY - 0.03, 0);
    });

    const dimmerInput = el.querySelector<HTMLInputElement>('#lps-dimmer')!;
    dimmerInput.addEventListener('input', () => {
      this.applyDimmer( parseFloat(dimmerInput.value) );
    });

    // Interactive 360° Orbit / Pan / Macro-Zoom on stage
    const stage = el.querySelector<HTMLElement>('#lps-stage')!;
    stage.addEventListener('contextmenu', (e) => e.preventDefault());
    stage.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      this.isDragging = true;
      this.dragButton = e.button;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
      stage.setPointerCapture(e.pointerId);
    });
    stage.addEventListener('pointermove', (e) => {
      if (!this.isDragging) return;
      e.stopPropagation();
      const dx = e.clientX - this.lastMouseX;
      const dy = e.clientY - this.lastMouseY;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;

      if (this.dragButton === 2 || e.shiftKey) {
        const panScale = this.targetDist * 0.0016;
        const right = new THREE.Vector3(Math.cos(this.camYaw), 0, -Math.sin(this.camYaw));
        this.targetPan.addScaledVector(right, -dx * panScale);
        this.targetPan.y += dy * panScale;
      } else {
        this.targetYaw -= dx * 0.0068;
        this.targetPitch = THREE.MathUtils.clamp(this.targetPitch + dy * 0.0062, -1.38, 1.32);
      }
    });
    const endDrag = (e: PointerEvent) => {
      if (!this.isDragging) return;
      this.isDragging = false;
      try {
        stage.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    };
    stage.addEventListener('pointerup', endDrag);
    stage.addEventListener('pointercancel', endDrag);

    stage.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        e.stopPropagation();
        const factor = Math.exp(e.deltaY * 0.0011);
        this.targetDist = THREE.MathUtils.clamp(this.targetDist * factor, 0.16, 4.2);
      },
      { passive: false }
    );
  }

  private injectStyles(): void {
    const style = document.createElement('style');
    style.textContent = `
      .lps-overlay {
        position: fixed;
        inset: 0;
        z-index: 45;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        pointer-events: none;
        font-family: 'Inter', 'Segoe UI', system-ui, sans-serif;
        color: #eef2f9;
        user-select: none;
      }
      .lps-drag-stage {
        position: fixed;
        inset: 0;
        pointer-events: auto;
        cursor: grab;
      }
      .lps-drag-stage:active {
        cursor: grabbing;
      }
      .lps-top-bar {
        position: relative;
        z-index: 2;
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 16px;
        padding: 16px 20px 0;
        pointer-events: none;
      }
      .lps-brand-card,
      .lps-controls-card,
      .lps-bottom-dock {
        pointer-events: auto;
        background: rgba(14, 17, 23, 0.82);
        backdrop-filter: blur(14px);
        border: 1px solid rgba(255, 255, 255, 0.13);
        border-radius: 10px;
        box-shadow: 0 12px 34px rgba(0, 0, 0, 0.45);
      }
      .lps-brand-card {
        max-width: 540px;
        padding: 13px 16px;
      }
      .lps-eyebrow {
        display: flex;
        align-items: center;
        gap: 8px;
        margin-bottom: 6px;
        font-size: 11px;
        letter-spacing: 0.08em;
        font-weight: 700;
      }
      .lps-badge {
        background: #ffb648;
        color: #121418;
        padding: 2px 7px;
        border-radius: 4px;
      }
      .lps-cat {
        color: #9fb0c9;
      }
      .lps-kelvin {
        margin-left: auto;
        background: rgba(255, 224, 172, 0.16);
        border: 1px solid rgba(255, 214, 150, 0.4);
        color: #ffdfa8;
        padding: 2px 7px;
        border-radius: 4px;
      }
      .lps-title {
        margin: 0 0 5px;
        font-size: 18px;
        font-weight: 700;
        letter-spacing: -0.01em;
        color: #ffffff;
      }
      .lps-desc {
        margin: 0;
        font-size: 12px;
        line-height: 1.45;
        color: #c2cbd9;
      }
      .lps-controls-card {
        padding: 12px 14px;
        display: flex;
        flex-direction: column;
        gap: 8px;
        min-width: 410px;
      }
      .lps-ctrl-row {
        display: flex;
        align-items: center;
        gap: 6px;
        flex-wrap: wrap;
      }
      .lps-lbl {
        font-size: 10px;
        font-weight: 700;
        letter-spacing: 0.08em;
        color: #93a1b8;
        margin-right: 4px;
      }
      .lps-btn {
        border: 1px solid rgba(255,255,255,0.2);
        border-radius: 6px;
        padding: 7px 11px;
        font-size: 11px;
        font-weight: 700;
        letter-spacing: 0.04em;
        cursor: pointer;
        transition: all 0.15s ease;
      }
      .lps-btn-primary {
        background: linear-gradient(135deg, #f3a93b, #e07b1c);
        color: #111317;
        border-color: #ffbe5c;
        flex: 1;
      }
      .lps-btn-primary:hover {
        filter: brightness(1.08);
      }
      .lps-btn-close {
        background: rgba(255,255,255,0.09);
        color: #eef3fb;
      }
      .lps-btn-close:hover {
        background: rgba(255,255,255,0.18);
      }
      .lps-pill {
        background: rgba(255,255,255,0.06);
        color: #cfd7e6;
        border: 1px solid rgba(255,255,255,0.14);
        border-radius: 5px;
        padding: 4px 8px;
        font-size: 10px;
        font-weight: 700;
        letter-spacing: 0.05em;
        cursor: pointer;
      }
      .lps-pill:hover {
        background: rgba(255,255,255,0.14);
      }
      .lps-pill.active {
        background: rgba(94, 214, 255, 0.2);
        border-color: #62d8ff;
        color: #9be8ff;
      }
      .lps-slider-wrap {
        display: flex;
        flex-direction: column;
        gap: 3px;
      }
      .lps-slider-head {
        display: flex;
        justify-content: space-between;
        font-size: 10px;
        letter-spacing: 0.06em;
        color: #aebad0;
      }
      .lps-slider-wrap input[type="range"] {
        width: 100%;
        accent-color: #ffb648;
        cursor: pointer;
      }
      .lps-bottom-dock {
        position: relative;
        z-index: 2;
        margin: 0 20px 14px;
        padding: 10px 14px;
      }
      .lps-nav-bar {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 8px;
      }
      .lps-hint {
        font-size: 11px;
        letter-spacing: 0.05em;
        color: #9fb0c9;
      }
      .lps-arrow {
        background: rgba(255,255,255,0.09);
        color: #f3f6fc;
        border: 1px solid rgba(255,255,255,0.18);
        border-radius: 5px;
        padding: 5px 12px;
        font-size: 11px;
        font-weight: 700;
        cursor: pointer;
      }
      .lps-arrow:hover {
        background: rgba(255, 182, 72, 0.25);
        border-color: #ffb648;
      }
      .lps-catalog-strip {
        display: flex;
        gap: 8px;
        overflow-x: auto;
        padding-bottom: 4px;
        scrollbar-width: thin;
      }
      .lps-chip {
        flex: 0 0 auto;
        display: flex;
        align-items: center;
        gap: 7px;
        background: rgba(255,255,255,0.05);
        border: 1px solid rgba(255,255,255,0.12);
        border-radius: 6px;
        padding: 6px 10px;
        color: #d6deec;
        font-size: 11px;
        cursor: pointer;
        transition: all 0.14s ease;
      }
      .lps-chip:hover {
        background: rgba(255,255,255,0.12);
      }
      .lps-chip.active {
        background: rgba(255, 182, 72, 0.22);
        border-color: #ffb648;
        color: #ffffff;
        box-shadow: 0 0 12px rgba(255, 182, 72, 0.25);
      }
      .lps-chip-num {
        font-weight: 800;
        color: #ffb648;
        font-family: monospace;
      }
      .lps-chip-name {
        font-weight: 600;
        max-width: 175px;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .lps-chip-k {
        font-size: 10px;
        color: #9fb0c9;
        font-family: monospace;
      }
    `;
    document.head.appendChild(style);
  }
}
