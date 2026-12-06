import * as THREE from 'three';
import {
  ArchitecturalLightingLibrary,
  BuiltLightingFixture,
  createStudioSoftboxEnvMap,
  LIGHTING_FIXTURE_CATALOG,
  LightingFixtureId,
} from '../world/architecturalLightingProps';
import {
  BuiltCraneProp,
  CRANE_PROP_CATALOG,
  CranePropId,
  IndustrialCranesLibrary,
} from '../world/industrialCranesProps';
import {
  BuiltRobotProp,
  IndustrialRobotsLibrary,
  ROBOT_PROP_CATALOG,
  RobotPropId,
} from '../world/industrialRobotsProps';
import {
  BuiltFactorySystem,
  FACTORY_SYSTEM_CATALOG,
  FactorySystemId,
  IndustrialFactorySystemsLibrary,
} from '../world/industrialFactorySystems';
import {
  BuiltCargoCrate,
  CARGO_CRATE_CATALOG,
  CargoCrateId,
  CargoCrateLibrary,
} from '../world/cargoCrateLibrary';
import {
  BuiltMegaFoundryProp,
  MEGA_FOUNDRY_PROP_CATALOG,
  MegaFoundryPropId,
  MegaFoundryPropsLibrary,
} from '../world/megaFoundryProps';

type BackdropTheme = 'CHARCOAL' | 'SEAMLESS_GREY' | 'VAULT_NIGHT';
export type ShowcaseTab = 'FOUNDRY' | 'CRANES' | 'ROBOTS' | 'FACTORY' | 'CONTAINERS' | 'LIGHTING';

export class LightingPropShowcase {
  public isOpen = true;
  public activeTab: ShowcaseTab = 'FOUNDRY';

  private readonly lightingLibrary: ArchitecturalLightingLibrary;
  private readonly cranesLibrary: IndustrialCranesLibrary;
  private readonly robotsLibrary: IndustrialRobotsLibrary;
  private readonly factoryLibrary: IndustrialFactorySystemsLibrary;
  private readonly foundryLibrary: MegaFoundryPropsLibrary;
  private readonly crateLibrary: CargoCrateLibrary;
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

  private activeLighting: BuiltLightingFixture | null = null;
  private activeCrane: BuiltCraneProp | null = null;
  private activeRobot: BuiltRobotProp | null = null;
  private activeFactory: BuiltFactorySystem | null = null;
  private activeFoundry: BuiltMegaFoundryProp | null = null;
  private activeCrate: BuiltCargoCrate | null = null;
  private lightingIndex = 0;
  private craneIndex = 0;
  private robotIndex = 0;
  private factoryIndex = 0;
  private foundryIndex = 0;
  private crateIndex = 0;
  /** Container door swing, 0..1. Shares the one slider with the other tabs, but is read as a fraction. */
  private crateDoorOpen = 1;
  private crateLockRelease = 1;

  // Orbit camera state
  private camYaw = -0.62;
  private camPitch = -0.14;
  private camDist = 3.35;
  private targetYaw = -0.62;
  private targetPitch = -0.14;
  private targetDist = 3.35;
  private panOffset = new THREE.Vector3(0, 0, 0);
  private targetPan = new THREE.Vector3(0, 0, 0);

  private dimmer = 1.0;
  private craneDeploy = 0.68;
  private autoActuateCrane = true;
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
  private sliderLabelEl!: HTMLElement;
  private sliderValEl!: HTMLElement;
  private sliderInputEl!: HTMLInputElement;
  private hintEl!: HTMLElement;
  private stripEl!: HTMLElement;
  private worldBtnEl!: HTMLButtonElement;
  private actuateBtnEl!: HTMLButtonElement;
  private tabFoundryBtn!: HTMLButtonElement;
  private tabCranesBtn!: HTMLButtonElement;
  private tabRobotsBtn!: HTMLButtonElement;
  private tabFactoryBtn!: HTMLButtonElement;
  private tabContainersBtn!: HTMLButtonElement;
  private tabLightsBtn!: HTMLButtonElement;
  private chipButtons: HTMLButtonElement[] = [];

  public onJumpToMarketWorld: (() => void) | null = null;
  public onJumpToCranesWorld: (() => void) | null = null;
  public onToggleStateChange: ((open: boolean) => void) | null = null;

  constructor(
    container: HTMLElement,
    renderer: THREE.WebGLRenderer,
    sharedLightingLib: ArchitecturalLightingLibrary,
    sharedCranesLib?: IndustrialCranesLibrary,
    sharedRobotsLib?: IndustrialRobotsLibrary,
    sharedFactoryLib?: IndustrialFactorySystemsLibrary,
    sharedFoundryLib?: MegaFoundryPropsLibrary,
    sharedCrateLib?: CargoCrateLibrary
  ) {
    this.lightingLibrary = sharedLightingLib;
    this.cranesLibrary = sharedCranesLib || new IndustrialCranesLibrary();
    this.robotsLibrary = sharedRobotsLib || new IndustrialRobotsLibrary();
    this.factoryLibrary = sharedFactoryLib || new IndustrialFactorySystemsLibrary();
    this.foundryLibrary = sharedFoundryLib || new MegaFoundryPropsLibrary();
    this.crateLibrary = sharedCrateLib || new CargoCrateLibrary();

    this.scene = new THREE.Scene();
    this.envMap = createStudioSoftboxEnvMap(renderer);
    this.scene.environment = this.envMap;
    this.scene.environmentIntensity = 1.18;
    this.scene.background = new THREE.Color(0x171a20);

    this.camera = new THREE.PerspectiveCamera(
      38,
      window.innerWidth / window.innerHeight,
      0.02,
      65
    );

    // Three-point studio product & heavy-machinery lighting
    this.hemiLight = new THREE.HemisphereLight(0xf3f6ff, 0x2a2d35, 0.92);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfffaf2, 1.95);
    this.keyLight.position.set(4.8, 7.2, 5.4);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(2048, 2048);
    this.keyLight.shadow.camera.near = 0.3;
    this.keyLight.shadow.camera.far = 24;
    const sc = 4.2;
    this.keyLight.shadow.camera.left = -sc;
    this.keyLight.shadow.camera.right = sc;
    this.keyLight.shadow.camera.top = sc;
    this.keyLight.shadow.camera.bottom = -sc;
    this.keyLight.shadow.bias = -0.0004;
    this.scene.add(this.keyLight);

    this.fillLight = new THREE.DirectionalLight(0xdce8ff, 1.0);
    this.fillLight.position.set(-5.0, 3.2, 4.0);
    this.scene.add(this.fillLight);

    this.rimLight = new THREE.DirectionalLight(0xffe9cc, 1.2);
    this.rimLight.position.set(-1.2, 4.5, -5.8);
    this.scene.add(this.rimLight);

    // Live emitted light for lighting props & crane work-lights
    this.fixtureSpot = new THREE.SpotLight(0xffe0b2, 3.2, 9.5, Math.PI * 0.38, 0.58, 1.2);
    this.fixtureSpot.position.set(0, 0.6, 0);
    this.fixtureSpot.target.position.set(0, -1.8, 0);
    this.scene.add(this.fixtureSpot);
    this.scene.add(this.fixtureSpot.target);

    this.fixturePoint = new THREE.PointLight(0xffe0b2, 1.1, 6.5, 1.4);
    this.fixturePoint.position.set(0, -0.1, 0);
    this.scene.add(this.fixturePoint);

    this.cycloramaMat = new THREE.MeshStandardMaterial({
      color: 0x20242c,
      roughness: 0.38,
      metalness: 0.16,
    });
    this.floorMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(8.5, 8.5, 0.08, 64),
      this.cycloramaMat
    );
    this.floorMesh.position.y = -1.65;
    this.floorMesh.receiveShadow = true;
    this.scene.add(this.floorMesh);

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
    this.switchTab('FOUNDRY');
    this.applyBackdropTheme('CHARCOAL');
  }

  public setOpen(open: boolean, tab?: ShowcaseTab): void {
    if (tab && tab !== this.activeTab) {
      this.switchTab(tab);
    }
    if (this.isOpen === open) return;
    this.isOpen = open;
    this.rootEl.style.display = open ? 'flex' : 'none';
    if (this.onToggleStateChange) this.onToggleStateChange(open);
  }

  public toggle(preferredTab?: ShowcaseTab): void {
    if (!this.isOpen) {
      this.setOpen(true, preferredTab);
    } else if (preferredTab && this.activeTab !== preferredTab) {
      this.switchTab(preferredTab);
    } else {
      this.setOpen(false);
    }
  }

  public resize(width: number, height: number): void {
    this.camera.aspect = width / Math.max(1, height);
    this.camera.updateProjectionMatrix();
  }

  public switchTab(tab: ShowcaseTab): void {
    this.activeTab = tab;
    this.tabFoundryBtn.classList.toggle('active', tab === 'FOUNDRY');
    this.tabCranesBtn.classList.toggle('active', tab === 'CRANES');
    this.tabRobotsBtn.classList.toggle('active', tab === 'ROBOTS');
    this.tabFactoryBtn.classList.toggle('active', tab === 'FACTORY');
    this.tabContainersBtn.classList.toggle('active', tab === 'CONTAINERS');
    this.tabLightsBtn.classList.toggle('active', tab === 'LIGHTING');

    this.rebuildCatalogStrip();

    if (tab === 'FOUNDRY') {
      this.actuateBtnEl.style.display = '';
      this.sliderLabelEl.textContent = 'MOLTEN POUR TILT / CASTER ROLL-SPEED';
      this.sliderInputEl.min = '0';
      this.sliderInputEl.max = '1';
      this.sliderInputEl.step = '0.01';
      this.sliderInputEl.value = String(this.craneDeploy);
      this.worldBtnEl.textContent = '[=] SEE FOUNDRY & MACHINERY IN WORLD';
      this.hintEl.innerHTML =
        'LMB DRAG: 360° ORBIT &nbsp;·&nbsp; RMB DRAG: PAN &nbsp;·&nbsp; SCROLL: ZOOM (0.16m–15.5m) &nbsp;·&nbsp; [◀ / ▶] CYCLE ALL 8 MEGA-FOUNDRY &amp; CASTER PROPS';
      this.selectFoundryByIndex(this.foundryIndex);
    } else if (tab === 'CRANES') {
      this.actuateBtnEl.style.display = '';
      this.sliderLabelEl.textContent = 'HYDRAULIC / GRAPPLE DEPLOYMENT';
      this.sliderInputEl.min = '0';
      this.sliderInputEl.max = '1';
      this.sliderInputEl.step = '0.01';
      this.sliderInputEl.value = String(this.craneDeploy);
      this.worldBtnEl.textContent = '[=] SEE CRANES, ROBOTS & FACTORY ON MEGASHIPS';
      this.hintEl.innerHTML =
        'LMB DRAG: 360° ORBIT &nbsp;·&nbsp; RMB DRAG: PAN &nbsp;·&nbsp; SCROLL: ZOOM (0.16m–13m) &nbsp;·&nbsp; [◀ / ▶] CYCLE ALL 5 CRANES &amp; GANTRIES';
      this.selectCraneByIndex(this.craneIndex);
    } else if (tab === 'ROBOTS') {
      this.actuateBtnEl.style.display = '';
      this.sliderLabelEl.textContent = 'SERVO / WELD-CYCLE DEPLOYMENT';
      this.sliderInputEl.min = '0';
      this.sliderInputEl.max = '1';
      this.sliderInputEl.step = '0.01';
      this.sliderInputEl.value = String(this.craneDeploy);
      this.worldBtnEl.textContent = '[=] SEE ROBOTS, CRANES & FACTORY ON MEGASHIPS';
      this.hintEl.innerHTML =
        'LMB DRAG: 360° ORBIT &nbsp;·&nbsp; RMB DRAG: PAN &nbsp;·&nbsp; SCROLL: ZOOM (0.16m–13m) &nbsp;·&nbsp; [◀ / ▶] CYCLE ALL 5 SCULPTED ROBOTS';
      this.selectRobotByIndex(this.robotIndex);
    } else if (tab === 'FACTORY') {
      this.actuateBtnEl.style.display = '';
      this.sliderLabelEl.textContent = 'OS&Y VALVE HANDWHEEL & PSI GAUGE ACTUATION';
      this.sliderInputEl.min = '0';
      this.sliderInputEl.max = '1';
      this.sliderInputEl.step = '0.01';
      this.sliderInputEl.value = String(this.craneDeploy);
      this.worldBtnEl.textContent = '[=] SEE PROCEDURAL STAIRS & PIPING IN WORLD';
      this.hintEl.innerHTML =
        'LMB DRAG: 360° ORBIT &nbsp;·&nbsp; RMB DRAG: PAN &nbsp;·&nbsp; SCROLL: ZOOM (0.16m–13.5m) &nbsp;·&nbsp; [◀ / ▶] CYCLE ALL 6 PROCEDURAL STAIR &amp; PIPING SYSTEMS';
      this.selectFactoryByIndex(this.factoryIndex);
    } else if (tab === 'CONTAINERS') {
      // The one slider drives the door swing, and the lock release is slaved to it: the hardware has to
      // come off before the leaf can move, which is the order the real gear works in.
      this.actuateBtnEl.style.display = '';
      this.sliderLabelEl.textContent = 'DOOR SWING / LOCK-ROD RELEASE';
      this.sliderInputEl.min = '0';
      this.sliderInputEl.max = '1';
      this.sliderInputEl.step = '0.01';
      this.sliderInputEl.value = String(this.crateDoorOpen);
      this.worldBtnEl.textContent = '[=] SEE CARGO CRATES & CONTAINERS ON MEGASHIPS';
      this.hintEl.innerHTML =
        'LMB DRAG: 360° ORBIT &nbsp;·&nbsp; RMB DRAG: PAN &nbsp;·&nbsp; SCROLL: ZOOM &nbsp;·&nbsp; [◀ / ▶] CYCLE ALL 14 CONTAINERS &amp; CRATES';
      this.selectContainerByIndex(this.crateIndex);
    } else {
      this.actuateBtnEl.style.display = 'none';
      this.sliderLabelEl.textContent = 'LUMINAIRE OUTPUT / DIMMER';
      this.sliderInputEl.min = '0';
      this.sliderInputEl.max = '1.6';
      this.sliderInputEl.step = '0.02';
      this.sliderInputEl.value = String(this.dimmer);
      this.worldBtnEl.textContent = '[9] SEE INSTALLED IN UNDERGROUND MARKET';
      this.hintEl.innerHTML =
        'LMB DRAG: 360° ORBIT &nbsp;·&nbsp; RMB DRAG: PAN &nbsp;·&nbsp; SCROLL: MACRO ZOOM (UP TO 16cm) &nbsp;·&nbsp; [◀ / ▶] CYCLE ALL 17 LIGHTING PROPS';
      this.selectLightingByIndex(this.lightingIndex);
    }
  }

  public stepItem(delta: number): void {
    if (this.activeTab === 'FOUNDRY') {
      this.selectFoundryByIndex(this.foundryIndex + delta);
    } else if (this.activeTab === 'CRANES') {
      this.selectCraneByIndex(this.craneIndex + delta);
    } else if (this.activeTab === 'ROBOTS') {
      this.selectRobotByIndex(this.robotIndex + delta);
    } else if (this.activeTab === 'FACTORY') {
      this.selectFactoryByIndex(this.factoryIndex + delta);
    } else if (this.activeTab === 'CONTAINERS') {
      this.selectContainerByIndex(this.crateIndex + delta);
    } else {
      this.selectLightingByIndex(this.lightingIndex + delta);
    }
  }

  public selectFixtureById(id: LightingFixtureId): void {
    this.switchTab('LIGHTING');
    const idx = LIGHTING_FIXTURE_CATALOG.findIndex((f) => f.id === id);
    if (idx >= 0) this.selectLightingByIndex(idx);
  }

  public selectCraneById(id: CranePropId): void {
    this.switchTab('CRANES');
    const idx = CRANE_PROP_CATALOG.findIndex((c) => c.id === id);
    if (idx >= 0) this.selectCraneByIndex(idx);
  }

  public selectRobotById(id: RobotPropId): void {
    this.switchTab('ROBOTS');
    const idx = ROBOT_PROP_CATALOG.findIndex((r) => r.id === id);
    if (idx >= 0) this.selectRobotByIndex(idx);
  }

  public selectFactoryById(id: FactorySystemId): void {
    this.switchTab('FACTORY');
    const idx = FACTORY_SYSTEM_CATALOG.findIndex((f) => f.id === id);
    if (idx >= 0) this.selectFactoryByIndex(idx);
  }

  public selectFoundryById(id: MegaFoundryPropId): void {
    this.switchTab('FOUNDRY');
    const idx = MEGA_FOUNDRY_PROP_CATALOG.findIndex((f) => f.id === id);
    if (idx >= 0) this.selectFoundryByIndex(idx);
  }

  private clearActive3DObject(): void {
    if (this.activeLighting) {
      this.scene.remove(this.activeLighting.root);
      this.activeLighting = null;
    }
    if (this.activeCrane) {
      this.scene.remove(this.activeCrane.root);
      this.activeCrane = null;
    }
    if (this.activeRobot) {
      this.scene.remove(this.activeRobot.root);
      this.activeRobot = null;
    }
    if (this.activeFactory) {
      this.scene.remove(this.activeFactory.root);
      this.activeFactory = null;
    }
    if (this.activeFoundry) {
      this.scene.remove(this.activeFoundry.root);
      this.activeFoundry = null;
    }
    if (this.activeCrate) {
      this.scene.remove(this.activeCrate.root);
      this.activeCrate = null;
    }
  }

  public selectFoundryByIndex(index: number): void {
    const count = MEGA_FOUNDRY_PROP_CATALOG.length;
    this.foundryIndex = ((index % count) + count) % count;
    const spec = MEGA_FOUNDRY_PROP_CATALOG[this.foundryIndex];

    this.clearActive3DObject();
    this.ceilingPlateMesh.visible = false;
    this.floorMesh.position.y = spec.floorY - 0.04;

    this.activeFoundry = this.foundryLibrary.createProp(spec.id);
    this.scene.add(this.activeFoundry.root);

    this.targetYaw = spec.defaultCamYaw;
    this.targetPitch = spec.defaultCamPitch;
    this.targetDist = spec.defaultCamDist;
    this.targetPan.set(0, spec.targetOffsetY, 0);

    this.fixtureSpot.color.setHex(0xffc978);
    this.fixtureSpot.intensity = 2.75;
    this.fixturePoint.color.setHex(0xff8a24);
    this.fixturePoint.intensity = 1.15;

    this.indexBadgeEl.textContent = `FOUNDRY ${String(spec.index).padStart(2, '0')} / 08`;
    this.titleEl.textContent = spec.name;
    this.catEl.textContent = spec.category.toUpperCase();
    this.descEl.textContent = spec.summary;
    this.kelvinBadgeEl.textContent = spec.code;
    this.sliderValEl.textContent = `${Math.round(this.craneDeploy * 100)}%`;

    this.highlightActiveChip(this.foundryIndex);
  }

  public selectFactoryByIndex(index: number): void {
    const count = FACTORY_SYSTEM_CATALOG.length;
    this.factoryIndex = ((index % count) + count) % count;
    const spec = FACTORY_SYSTEM_CATALOG[this.factoryIndex];

    this.clearActive3DObject();
    this.ceilingPlateMesh.visible = false;
    this.floorMesh.position.y = spec.floorY - 0.04;

    this.activeFactory = this.factoryLibrary.createSystem(spec.id);
    this.scene.add(this.activeFactory.root);

    this.targetYaw = spec.defaultCamYaw;
    this.targetPitch = spec.defaultCamPitch;
    this.targetDist = spec.defaultCamDist;
    this.targetPan.set(0, spec.targetOffsetY, 0);

    this.fixtureSpot.color.setHex(0xe8f3ff);
    this.fixtureSpot.intensity = 2.4;
    this.fixturePoint.intensity = 0.85;

    this.indexBadgeEl.textContent = `FACTORY ${String(spec.index).padStart(2, '0')} / 06`;
    this.titleEl.textContent = spec.name;
    this.catEl.textContent = spec.category.toUpperCase();
    this.descEl.textContent = spec.summary;
    this.kelvinBadgeEl.textContent = spec.code;
    this.sliderValEl.textContent = `${Math.round(this.craneDeploy * 100)}%`;

    this.highlightActiveChip(this.factoryIndex);
  }

  public selectRobotByIndex(index: number): void {
    const count = ROBOT_PROP_CATALOG.length;
    this.robotIndex = ((index % count) + count) % count;
    const spec = ROBOT_PROP_CATALOG[this.robotIndex];

    this.clearActive3DObject();
    this.ceilingPlateMesh.visible = false;
    this.floorMesh.position.y = spec.floorY - 0.04;

    this.activeRobot = this.robotsLibrary.createRobot(spec.id);
    this.scene.add(this.activeRobot.root);

    this.targetYaw = spec.defaultCamYaw;
    this.targetPitch = spec.defaultCamPitch;
    this.targetDist = spec.defaultCamDist;
    this.targetPan.set(0, spec.targetOffsetY, 0);

    this.fixtureSpot.color.setHex(0xd8efff);
    this.fixtureSpot.intensity = 2.5;
    this.fixturePoint.intensity = 0.85;

    this.indexBadgeEl.textContent = `ROBOT ${String(spec.index).padStart(2, '0')} / 05`;
    this.titleEl.textContent = spec.name;
    this.catEl.textContent = spec.category.toUpperCase();
    this.descEl.textContent = spec.summary;
    this.kelvinBadgeEl.textContent = spec.code;
    this.sliderValEl.textContent = `${Math.round(this.craneDeploy * 100)}%`;

    this.highlightActiveChip(this.robotIndex);
  }

  public selectCraneByIndex(index: number): void {
    const count = CRANE_PROP_CATALOG.length;
    this.craneIndex = ((index % count) + count) % count;
    const spec = CRANE_PROP_CATALOG[this.craneIndex];

    this.clearActive3DObject();
    this.ceilingPlateMesh.visible = false;
    this.floorMesh.position.y = spec.floorY - 0.04;

    this.activeCrane = this.cranesLibrary.createCrane(spec.id);
    this.scene.add(this.activeCrane.root);

    this.targetYaw = spec.defaultCamYaw;
    this.targetPitch = spec.defaultCamPitch;
    this.targetDist = spec.defaultCamDist;
    this.targetPan.set(0, spec.targetOffsetY, 0);

    this.fixtureSpot.color.setHex(0xffdfad);
    this.fixtureSpot.intensity = 2.4;
    this.fixturePoint.intensity = 0.75;

    this.indexBadgeEl.textContent = `CRANE ${String(spec.index).padStart(2, '0')} / 05`;
    this.titleEl.textContent = spec.name;
    this.catEl.textContent = spec.category.toUpperCase();
    this.descEl.textContent = spec.summary;
    this.kelvinBadgeEl.textContent = spec.code;
    this.sliderValEl.textContent = `${Math.round(this.craneDeploy * 100)}%`;

    this.highlightActiveChip(this.craneIndex);
  }

  public selectContainerById(id: CargoCrateId): void {
    this.switchTab('CONTAINERS');
    const idx = CARGO_CRATE_CATALOG.findIndex((c) => c.id === id);
    if (idx >= 0) this.selectContainerByIndex(idx);
  }

  public selectContainerByIndex(index: number): void {
    const count = CARGO_CRATE_CATALOG.length;
    this.crateIndex = ((index % count) + count) % count;
    const spec = CARGO_CRATE_CATALOG[this.crateIndex];

    this.clearActive3DObject();
    this.ceilingPlateMesh.visible = false;
    this.floorMesh.position.y = -0.04;

    this.activeCrate = this.crateLibrary.createCrate(spec.id);
    this.scene.add(this.activeCrate.root);

    // The camera faces the unit's door end, so the hardware is what you land on.
    this.targetYaw = spec.defaultCamYaw;
    this.targetPitch = spec.defaultCamPitch;
    this.targetDist = spec.defaultCamDist;
    this.targetPan.set(0, spec.targetOffsetY, 0);

    // Yard floodlighting: overcast sky fill plus a warm key, so cadmium and primer both read true.
    this.fixtureSpot.color.setHex(0xfff0d8);
    this.fixtureSpot.intensity = 2.6;
    this.fixturePoint.color.setHex(0xbcd2e8);
    this.fixturePoint.intensity = 1.1;

    this.indexBadgeEl.textContent = `CRATE ${String(spec.index).padStart(2, '0')} / ${String(count).padStart(2, '0')}`;
    this.titleEl.textContent = spec.name;
    this.catEl.textContent = spec.family;
    this.descEl.textContent = `${spec.summary}  DOORS: ${spec.doors}.  LOCKS: ${spec.locks}.`;
    this.kelvinBadgeEl.textContent = spec.code;
    this.sliderValEl.textContent = `${Math.round(this.crateDoorOpen * 100)}%`;

    this.activeCrate.updateKinematics(this.crateDoorOpen, this.crateLockRelease, this.elapsed);
    this.highlightActiveChip(this.crateIndex);
  }

  public selectLightingByIndex(index: number): void {
    const count = LIGHTING_FIXTURE_CATALOG.length;
    this.lightingIndex = ((index % count) + count) % count;
    const spec = LIGHTING_FIXTURE_CATALOG[this.lightingIndex];

    this.clearActive3DObject();
    this.floorMesh.position.y = -0.86;

    const dropLen =
      spec.id === 'GEOMETRIC_TRIANGLE_CEILING_MATRIX' ||
      spec.id === 'TRACK_MOUNTED_COB_SPOTLIGHT'
        ? 0.0
        : 0.86;

    this.activeLighting = this.lightingLibrary.createFixture(spec.id, dropLen);

    if (spec.id === 'GEOMETRIC_TRIANGLE_CEILING_MATRIX') {
      this.ceilingPlateMesh.visible = false;
      this.activeLighting.root.position.set(0, 0.1, 0);
    } else {
      this.activeLighting.root.position.set(0, 0, 0);
      this.activeLighting.root.updateMatrixWorld(true);
      const bbox = new THREE.Box3().setFromObject(this.activeLighting.root);
      this.ceilingPlateMesh.visible = true;
      this.ceilingPlateMesh.position.y = bbox.max.y + 0.018;
    }

    this.scene.add(this.activeLighting.root);

    this.targetYaw = spec.defaultCamYaw;
    this.targetPitch = spec.defaultCamPitch;
    this.targetDist = spec.defaultCamDist;
    this.targetPan.set(0, spec.targetOffsetY, 0);

    this.fixtureSpot.color.setHex(spec.lightColorHex);
    this.fixturePoint.color.setHex(spec.lightColorHex);
    if (spec.lightDir === 'ANGLED_SPOT') {
      this.fixtureSpot.target.position.set(-0.35, -0.86, 0.15);
    } else {
      this.fixtureSpot.target.position.set(0, -0.86, 0);
    }
    this.applyLightingDimmer(this.dimmer);

    this.indexBadgeEl.textContent = `PROP ${String(spec.index).padStart(2, '0')} / 17`;
    this.titleEl.textContent = spec.name;
    this.catEl.textContent = spec.category.toUpperCase();
    this.descEl.textContent = spec.summary;
    this.kelvinBadgeEl.textContent = `${spec.kelvin}K`;

    this.highlightActiveChip(this.lightingIndex);
  }

  private highlightActiveChip(activeIdx: number): void {
    this.chipButtons.forEach((btn, i) => {
      btn.classList.toggle('active', i === activeIdx);
    });
    const activeBtn = this.chipButtons[activeIdx];
    if (activeBtn) {
      activeBtn.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
    }
  }

  private applyLightingDimmer(val: number): void {
    this.dimmer = val;
    this.sliderValEl.textContent = val <= 0.01 ? 'OFF (0%)' : `${Math.round(val * 100)}%`;
    if (this.activeLighting) {
      for (const item of this.activeLighting.emissiveMaterials) {
        item.mat.emissiveIntensity = item.baseIntensity * val;
      }
    }
    this.fixtureSpot.intensity = 3.8 * val;
    this.fixturePoint.intensity = 1.25 * val;
  }

  private applyBackdropTheme(theme: BackdropTheme): void {
    this.backdropTheme = theme;
    if (theme === 'SEAMLESS_GREY') {
      this.scene.background = new THREE.Color(0xdadce2);
      this.cycloramaMat.color.setHex(0xd2d5dc);
      this.cycloramaMat.roughness = 0.68;
      this.cycloramaMat.metalness = 0.04;
      this.hemiLight.intensity = 1.38;
      this.keyLight.intensity = 2.1;
    } else if (theme === 'VAULT_NIGHT') {
      this.scene.background = new THREE.Color(0x0b0d12);
      this.cycloramaMat.color.setHex(0x151821);
      this.cycloramaMat.roughness = 0.22;
      this.cycloramaMat.metalness = 0.32;
      this.hemiLight.intensity = 0.42;
      this.keyLight.intensity = 1.05;
    } else {
      this.scene.background = new THREE.Color(0x181b22);
      this.cycloramaMat.color.setHex(0x21252e);
      this.cycloramaMat.roughness = 0.36;
      this.cycloramaMat.metalness = 0.18;
      this.hemiLight.intensity = 0.96;
      this.keyLight.intensity = 1.95;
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
      this.targetYaw += dt * (this.activeTab === 'LIGHTING' ? 0.26 : 0.2);
    }

    if (this.activeTab === 'FOUNDRY' && this.activeFoundry) {
      let liveDeploy = this.craneDeploy;
      if (this.autoActuateCrane) {
        liveDeploy = 0.5 + 0.48 * Math.sin(this.elapsed * 0.88);
        this.sliderInputEl.value = liveDeploy.toFixed(2);
        this.sliderValEl.textContent = `${Math.round(liveDeploy * 100)}%`;
      }
      this.activeFoundry.updateKinematics(liveDeploy, this.elapsed);
    } else if (this.activeTab === 'CRANES' && this.activeCrane) {
      let liveDeploy = this.craneDeploy;
      if (this.autoActuateCrane) {
        liveDeploy = 0.5 + 0.48 * Math.sin(this.elapsed * 0.95);
        this.sliderInputEl.value = liveDeploy.toFixed(2);
        this.sliderValEl.textContent = `${Math.round(liveDeploy * 100)}%`;
      }
      this.activeCrane.updateKinematics(liveDeploy, this.elapsed);
    } else if (this.activeTab === 'ROBOTS' && this.activeRobot) {
      let liveDeploy = this.craneDeploy;
      if (this.autoActuateCrane) {
        liveDeploy = 0.5 + 0.48 * Math.sin(this.elapsed * 1.1);
        this.sliderInputEl.value = liveDeploy.toFixed(2);
        this.sliderValEl.textContent = `${Math.round(liveDeploy * 100)}%`;
      }
      this.activeRobot.updateKinematics(liveDeploy, this.elapsed);
    } else if (this.activeTab === 'FACTORY' && this.activeFactory) {
      let liveDeploy = this.craneDeploy;
      if (this.autoActuateCrane) {
        liveDeploy = 0.5 + 0.48 * Math.sin(this.elapsed * 0.85);
        this.sliderInputEl.value = liveDeploy.toFixed(2);
        this.sliderValEl.textContent = `${Math.round(liveDeploy * 100)}%`;
      }
      this.activeFactory.updateKinematics(liveDeploy, this.elapsed);
    } else if (this.activeTab === 'CONTAINERS' && this.activeCrate) {
      let liveOpen = this.crateDoorOpen;
      if (this.autoActuateCrane) {
        // Dog the gear, hold, open the leaves, then close them again.
        const cycle = (Math.sin(this.elapsed * 0.55) + 1) * 0.5;
        liveOpen = THREE.MathUtils.smoothstep(cycle, 0.1, 0.9);
        this.sliderInputEl.value = liveOpen.toFixed(2);
        this.sliderValEl.textContent = `${Math.round(liveOpen * 100)}%`;
      }
      this.activeCrate.updateKinematics(liveOpen, liveOpen > 0.02 ? 1 : 0, this.elapsed);
    } else if (this.activeTab === 'LIGHTING' && this.activeLighting) {
      const id = this.activeLighting.id;
      const isRigidCeiling =
        id === 'GEOMETRIC_TRIANGLE_CEILING_MATRIX' ||
        id === 'TRACK_MOUNTED_COB_SPOTLIGHT' ||
        id === 'GALVANIZED_STIRRUP_DOWNLIGHT';
      if (this.gentleSway && !isRigidCeiling) {
        this.activeLighting.swayPivot.rotation.z = Math.sin(this.elapsed * 1.15) * 0.012;
        this.activeLighting.swayPivot.rotation.x = Math.cos(this.elapsed * 0.87) * 0.009;
      } else {
        this.activeLighting.swayPivot.rotation.set(0, 0, 0);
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

  private rebuildCatalogStrip(): void {
    if (this.activeTab === 'FOUNDRY') {
      this.stripEl.innerHTML = MEGA_FOUNDRY_PROP_CATALOG.map(
        (f, idx) => `
        <button class="lps-chip ${idx === this.foundryIndex ? 'active' : ''}" data-idx="${idx}">
          <span class="lps-chip-num">#0${f.index}</span>
          <span class="lps-chip-name">${f.name}</span>
          <span class="lps-chip-k">${f.code}</span>
        </button>`
      ).join('');
    } else if (this.activeTab === 'CRANES') {
      this.stripEl.innerHTML = CRANE_PROP_CATALOG.map(
        (c, idx) => `
        <button class="lps-chip ${idx === this.craneIndex ? 'active' : ''}" data-idx="${idx}">
          <span class="lps-chip-num">#0${c.index}</span>
          <span class="lps-chip-name">${c.name}</span>
          <span class="lps-chip-k">${c.code}</span>
        </button>`
      ).join('');
    } else if (this.activeTab === 'ROBOTS') {
      this.stripEl.innerHTML = ROBOT_PROP_CATALOG.map(
        (r, idx) => `
        <button class="lps-chip ${idx === this.robotIndex ? 'active' : ''}" data-idx="${idx}">
          <span class="lps-chip-num">#0${r.index}</span>
          <span class="lps-chip-name">${r.name}</span>
          <span class="lps-chip-k">${r.code}</span>
        </button>`
      ).join('');
    } else if (this.activeTab === 'FACTORY') {
      this.stripEl.innerHTML = FACTORY_SYSTEM_CATALOG.map(
        (f, idx) => `
        <button class="lps-chip ${idx === this.factoryIndex ? 'active' : ''}" data-idx="${idx}">
          <span class="lps-chip-num">#0${f.index}</span>
          <span class="lps-chip-name">${f.name}</span>
          <span class="lps-chip-k">${f.code}</span>
        </button>`
      ).join('');
    } else if (this.activeTab === 'CONTAINERS') {
      this.stripEl.innerHTML = CARGO_CRATE_CATALOG.map(
        (c, idx) => `
        <button class="lps-chip ${idx === this.crateIndex ? 'active' : ''}" data-idx="${idx}">
          <span class="lps-chip-num">#${String(c.index).padStart(2, '0')}</span>
          <span class="lps-chip-name">${c.name}</span>
          <span class="lps-chip-k">${c.code}</span>
        </button>`
      ).join('');
    } else {
      this.stripEl.innerHTML = LIGHTING_FIXTURE_CATALOG.map(
        (f, idx) => `
        <button class="lps-chip ${idx === this.lightingIndex ? 'active' : ''}" data-idx="${idx}">
          <span class="lps-chip-num">#${String(f.index).padStart(2, '0')}</span>
          <span class="lps-chip-name">${f.name}</span>
          <span class="lps-chip-k">${f.kelvin}K</span>
        </button>`
      ).join('');
    }

    this.chipButtons = Array.from(this.stripEl.querySelectorAll<HTMLButtonElement>('.lps-chip'));
    this.chipButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.idx || '0');
        if (this.activeTab === 'FOUNDRY') this.selectFoundryByIndex(idx);
        else if (this.activeTab === 'CRANES') this.selectCraneByIndex(idx);
        else if (this.activeTab === 'ROBOTS') this.selectRobotByIndex(idx);
        else if (this.activeTab === 'FACTORY') this.selectFactoryByIndex(idx);
        else if (this.activeTab === 'CONTAINERS') this.selectContainerByIndex(idx);
        else this.selectLightingByIndex(idx);
      });
    });
  }

  private buildDom(container: HTMLElement): void {
    const el = document.createElement('div');
    el.className = 'lps-overlay';
    this.rootEl = el;

    el.innerHTML = `
      <div class="lps-drag-stage" id="lps-stage" title="Drag to Orbit 360° · Right-Drag to Pan · Scroll to Zoom"></div>

      <div class="lps-top-bar">
        <div class="lps-brand-card">
          <div class="lps-tab-row">
            <button class="lps-tab active" id="lps-tab-foundry">MEGA FOUNDRY (8)</button>
            <button class="lps-tab" id="lps-tab-cranes">CRANES (5)</button>
            <button class="lps-tab" id="lps-tab-robots">ROBOTS (5)</button>
            <button class="lps-tab" id="lps-tab-factory">STAIRS &amp; PIPING (6)</button>
            <button class="lps-tab" id="lps-tab-containers">CONTAINERS (14)</button>
            <button class="lps-tab" id="lps-tab-lights">LIGHTS (17)</button>
            <a class="lps-tab" href="/vines.html" style="text-decoration:none;border-color:#8ef56a;color:#c9ffba">🌿 VINES DEMO</a>
          </div>
          <div class="lps-eyebrow">
            <span class="lps-badge" id="lps-index-badge">FOUNDRY 01 / 08</span>
            <span class="lps-cat" id="lps-cat">MEGA FOUNDRY</span>
            <span class="lps-kelvin" id="lps-kelvin">FDY-LDL</span>
          </div>
          <h2 class="lps-title" id="lps-title">Overhead Monorail J-Hook Tilting Molten Steel Ladle</h2>
          <p class="lps-desc" id="lps-desc"></p>
        </div>

        <div class="lps-controls-card">
          <div class="lps-ctrl-row">
            <button class="lps-btn lps-btn-primary" id="lps-btn-world">[=] SEE FOUNDRY &amp; MACHINERY IN WORLD</button>
            <button class="lps-btn lps-btn-close" id="lps-btn-close">[U / K / I / O / L / ESC] RETURN TO DRIVING</button>
          </div>

          <div class="lps-ctrl-row">
            <span class="lps-lbl">STUDIO BACKDROP:</span>
            <button class="lps-pill active" data-backdrop="CHARCOAL">DARK GALLERY</button>
            <button class="lps-pill" data-backdrop="SEAMLESS_GREY">STUDIO PAPER</button>
            <button class="lps-pill" data-backdrop="VAULT_NIGHT">NIGHT BEAM</button>
          </div>

          <div class="lps-ctrl-row">
            <span class="lps-lbl">VIEW:</span>
            <button class="lps-pill" id="lps-cam-hero">HERO 3/4</button>
            <button class="lps-pill" id="lps-cam-macro">MACRO DETAIL</button>
            <button class="lps-pill" id="lps-cam-optic">LOW / UNDERSIDE</button>
            <button class="lps-pill active" id="lps-btn-spin">TURNTABLE: ON</button>
            <button class="lps-pill active" id="lps-btn-actuate">AUTO-ACTUATE: ON</button>
          </div>

          <div class="lps-slider-wrap">
            <div class="lps-slider-head">
              <span id="lps-slider-lbl">HYDRAULIC / GRAPPLE DEPLOYMENT</span>
              <strong id="lps-dimmer-val">68%</strong>
            </div>
            <input type="range" id="lps-dimmer" min="0" max="1.0" step="0.01" value="0.68" />
          </div>
        </div>
      </div>

      <div class="lps-bottom-dock">
        <div class="lps-nav-bar">
          <button class="lps-arrow" id="lps-prev">◀ PREV</button>
          <span class="lps-hint" id="lps-hint">LMB DRAG: 360° ORBIT &nbsp;·&nbsp; RMB DRAG: PAN &nbsp;·&nbsp; SCROLL: ZOOM</span>
          <button class="lps-arrow" id="lps-next">NEXT ▶</button>
        </div>
        <div class="lps-catalog-strip" id="lps-strip"></div>
      </div>
    `;

    container.appendChild(el);

    this.titleEl = el.querySelector('#lps-title')!;
    this.catEl = el.querySelector('#lps-cat')!;
    this.descEl = el.querySelector('#lps-desc')!;
    this.kelvinBadgeEl = el.querySelector('#lps-kelvin')!;
    this.indexBadgeEl = el.querySelector('#lps-index-badge')!;
    this.sliderLabelEl = el.querySelector('#lps-slider-lbl')!;
    this.sliderValEl = el.querySelector('#lps-dimmer-val')!;
    this.sliderInputEl = el.querySelector('#lps-dimmer')!;
    this.hintEl = el.querySelector('#lps-hint')!;
    this.stripEl = el.querySelector('#lps-strip')!;
    this.worldBtnEl = el.querySelector('#lps-btn-world')!;
    this.actuateBtnEl = el.querySelector('#lps-btn-actuate')!;
    this.tabFoundryBtn = el.querySelector('#lps-tab-foundry')!;
    this.tabCranesBtn = el.querySelector('#lps-tab-cranes')!;
    this.tabRobotsBtn = el.querySelector('#lps-tab-robots')!;
    this.tabFactoryBtn = el.querySelector('#lps-tab-factory')!;
    this.tabContainersBtn = el.querySelector('#lps-tab-containers')!;
    this.tabLightsBtn = el.querySelector('#lps-tab-lights')!;

    this.tabFoundryBtn.addEventListener('click', () => this.switchTab('FOUNDRY'));
    this.tabCranesBtn.addEventListener('click', () => this.switchTab('CRANES'));
    this.tabRobotsBtn.addEventListener('click', () => this.switchTab('ROBOTS'));
    this.tabFactoryBtn.addEventListener('click', () => this.switchTab('FACTORY'));
    this.tabContainersBtn.addEventListener('click', () => this.switchTab('CONTAINERS'));
    this.tabLightsBtn.addEventListener('click', () => this.switchTab('LIGHTING'));

    el.querySelector('#lps-prev')!.addEventListener('click', () => this.stepItem(-1));
    el.querySelector('#lps-next')!.addEventListener('click', () => this.stepItem(1));

    el.querySelector('#lps-btn-close')!.addEventListener('click', () => {
      this.setOpen(false);
    });
    this.worldBtnEl.addEventListener('click', () => {
      this.setOpen(false);
      if (this.activeTab !== 'LIGHTING') {
        if (this.onJumpToCranesWorld) this.onJumpToCranesWorld();
      } else {
        if (this.onJumpToMarketWorld) this.onJumpToMarketWorld();
      }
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

    this.actuateBtnEl.addEventListener('click', () => {
      this.autoActuateCrane = !this.autoActuateCrane;
      this.actuateBtnEl.textContent = `AUTO-ACTUATE: ${this.autoActuateCrane ? 'ON' : 'OFF'}`;
      this.actuateBtnEl.classList.toggle('active', this.autoActuateCrane);
    });

    const getActiveSpec = () => {
      if (this.activeTab === 'FOUNDRY') return this.activeFoundry?.spec;
      if (this.activeTab === 'CRANES') return this.activeCrane?.spec;
      if (this.activeTab === 'ROBOTS') return this.activeRobot?.spec;
      if (this.activeTab === 'FACTORY') return this.activeFactory?.spec;
      return this.activeLighting?.spec;
    };

    el.querySelector('#lps-cam-hero')!.addEventListener('click', () => {
      const s = getActiveSpec();
      if (s) {
        this.targetYaw = s.defaultCamYaw;
        this.targetPitch = s.defaultCamPitch;
        this.targetDist = s.defaultCamDist;
        this.targetPan.set(0, s.targetOffsetY, 0);
      }
    });
    el.querySelector('#lps-cam-macro')!.addEventListener('click', () => {
      const s = getActiveSpec();
      if (!s) return;
      if (this.activeTab === 'LIGHTING') {
        this.targetDist = Math.max(0.28, s.defaultCamDist * 0.46);
        this.targetPitch = 0.24;
        this.targetPan.set(0, s.targetOffsetY + 0.08, 0);
      } else {
        this.targetDist = s.defaultCamDist * 0.44;
        this.targetPitch = 0.14;
        this.targetPan.set(0, s.targetOffsetY + 0.1, 0);
      }
    });
    el.querySelector('#lps-cam-optic')!.addEventListener('click', () => {
      const s = getActiveSpec();
      if (!s) return;
      if (this.activeTab === 'LIGHTING') {
        this.targetDist = Math.max(0.34, s.defaultCamDist * 0.62);
        this.targetPitch = -0.62;
        this.targetPan.set(0, s.targetOffsetY - 0.03, 0);
      } else {
        this.targetDist = s.defaultCamDist * 0.65;
        this.targetPitch = -0.34;
        this.targetPan.set(0, s.targetOffsetY - 0.12, 0);
      }
    });

    this.sliderInputEl.addEventListener('input', () => {
      const val = parseFloat(this.sliderInputEl.value);
      if (this.activeTab !== 'LIGHTING') {
        this.autoActuateCrane = false;
        this.actuateBtnEl.textContent = 'AUTO-ACTUATE: OFF';
        this.actuateBtnEl.classList.remove('active');
        this.craneDeploy = val;
        this.sliderValEl.textContent = `${Math.round(val * 100)}%`;
        if (this.activeTab === 'FOUNDRY' && this.activeFoundry) {
          this.activeFoundry.updateKinematics(val, this.elapsed);
        } else if (this.activeTab === 'CRANES' && this.activeCrane) {
          this.activeCrane.updateKinematics(val, this.elapsed);
        } else if (this.activeTab === 'ROBOTS' && this.activeRobot) {
          this.activeRobot.updateKinematics(val, this.elapsed);
        } else if (this.activeTab === 'FACTORY' && this.activeFactory) {
          this.activeFactory.updateKinematics(val, this.elapsed);
        } else if (this.activeTab === 'CONTAINERS' && this.activeCrate) {
          // Slider sits on the door swing; the lock gear comes off as soon as the leaves are asked to move.
          this.crateDoorOpen = val;
          this.crateLockRelease = val > 0.02 ? 1 : 0;
          this.activeCrate.updateKinematics(this.crateDoorOpen, this.crateLockRelease, this.elapsed);
        }
      } else {
        this.applyLightingDimmer(val);
      }
    });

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
        // Containers go up to 40ft (12.2 m) and the camera has to clear the whole unit, so they
        // get a deeper zoom-out than the machinery tabs.
        const maxZoom =
          this.activeTab === 'LIGHTING' ? 4.2 : this.activeTab === 'CONTAINERS' ? 34 : 15.5;
        this.targetDist = THREE.MathUtils.clamp(this.targetDist * factor, 0.16, maxZoom);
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
        background: rgba(14, 17, 23, 0.84);
        backdrop-filter: blur(14px);
        border: 1px solid rgba(255, 255, 255, 0.14);
        border-radius: 10px;
        box-shadow: 0 12px 34px rgba(0, 0, 0, 0.45);
      }
      .lps-brand-card {
        max-width: 560px;
        padding: 12px 16px;
      }
      .lps-tab-row {
        display: flex;
        gap: 6px;
        margin-bottom: 9px;
      }
      .lps-tab {
        flex: 1;
        background: rgba(255, 255, 255, 0.06);
        border: 1px solid rgba(255, 255, 255, 0.15);
        color: #b8c4d9;
        border-radius: 6px;
        padding: 6px 10px;
        font-size: 11px;
        font-weight: 800;
        letter-spacing: 0.06em;
        cursor: pointer;
        transition: all 0.15s ease;
      }
      .lps-tab:hover {
        background: rgba(255, 255, 255, 0.13);
      }
      .lps-tab.active {
        background: rgba(255, 182, 72, 0.24);
        border-color: #ffb648;
        color: #ffffff;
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
        min-width: 440px;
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
        padding: 6px 12px;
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
        max-width: 235px;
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
