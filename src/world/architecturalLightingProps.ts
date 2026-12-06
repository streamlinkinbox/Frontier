import * as THREE from 'three';

export type LightingFixtureId =
  | 'GEARED_TWIN_WING_PENDANT'
  | 'FOLDED_FLARE_SQUARE_PENDANT'
  | 'INVERTED_T_RAW_STEEL_SLOT'
  | 'CONTINUOUS_TUBULAR_ROD_BAR'
  | 'ASYMMETRIC_BRONZE_HOOD_TUBE'
  | 'DELTA_TRUSS_3TUBE_CHANDELIER'
  | 'DUAL_TUBE_STRAP_YOKE_PAIR'
  | 'COUPLED_SLEEVE_BRAIDED_TUBES'
  | 'COBALT_STRAP_T_SPOTLIGHTS'
  | 'FLAT_BAR_STIRRUP_SPOTLIGHT'
  | 'GEOMETRIC_TRIANGLE_CEILING_MATRIX'
  | 'HEXAGONAL_HONEYCOMB_LED_GRID'
  | 'TRACK_MOUNTED_COB_SPOTLIGHT'
  | 'GALVANIZED_STIRRUP_DOWNLIGHT'
  | 'SPUN_RLM_BARN_DOME_PENDANT'
  | 'WALNUT_HALO_SPREADER_PENDANT'
  | 'PRISMATIC_BLADE_WING_PENDANT';

export interface LightingFixtureSpec {
  id: LightingFixtureId;
  index: number; // 1..17
  name: string;
  category: string;
  kelvin: number;
  lightColorHex: number;
  summary: string;
  defaultCamDist: number;
  defaultCamPitch: number;
  defaultCamYaw: number;
  targetOffsetY: number;
  lightDir: 'DOWN' | 'OMNI' | 'ANGLED_SPOT';
}

export interface BuiltLightingFixture {
  id: LightingFixtureId;
  spec: LightingFixtureSpec;
  root: THREE.Group;
  swayPivot: THREE.Group;
  emissiveMaterials: Array<{
    mat: THREE.MeshStandardMaterial;
    baseColor: THREE.Color;
    baseIntensity: number;
  }>;
}

export const LIGHTING_FIXTURE_CATALOG: LightingFixtureSpec[] = [
  {
    id: 'GEARED_TWIN_WING_PENDANT',
    index: 1,
    name: 'Geared Twin-Wing V-Reflector Pendant',
    category: 'Kinetic Industrial Sheet-Metal Linear',
    kelvin: 2800,
    lightColorHex: 0xffd59e,
    summary:
      'Brushed anodized aluminum V-wings with folded lower lips, meshing 24-tooth knurled steel spur-gears, V-strut arms, dual glass LED tubes, and machined barrel cable grippers.',
    defaultCamDist: 0.78,
    defaultCamPitch: 0.16,
    defaultCamYaw: -0.68,
    targetOffsetY: 0.02,
    lightDir: 'DOWN',
  },
  {
    id: 'FOLDED_FLARE_SQUARE_PENDANT',
    index: 2,
    name: 'Folded Twin-Plate Flared Square Pendant',
    category: 'Brushed Anodized Architectural Compact',
    kelvin: 3000,
    lightColorHex: 0xffe2ba,
    summary:
      'Parallel vertical brushed-silver aluminum plates press-bent at 38° into opposing flared lower skirts around a recessed warm-white PMMA block diffuser on braided silver cables.',
    defaultCamDist: 0.62,
    defaultCamPitch: 0.14,
    defaultCamYaw: 0.56,
    targetOffsetY: 0.02,
    lightDir: 'DOWN',
  },
  {
    id: 'INVERTED_T_RAW_STEEL_SLOT',
    index: 3,
    name: 'Inverted-T Raw Folded Steel Amber Slot',
    category: 'Brutalist Cold-Rolled Sheet Linear',
    kelvin: 2200,
    lightColorHex: 0xff9e32,
    summary:
      'Cold-rolled mill-scale dark steel folded into twin vertical spine fins with corner rivet holes and 90° horizontal bottom flanges, concealing a molten 2200K amber light chimney.',
    defaultCamDist: 1.25,
    defaultCamPitch: 0.22,
    defaultCamYaw: 0.58,
    targetOffsetY: 0.0,
    lightDir: 'DOWN',
  },
  {
    id: 'CONTINUOUS_TUBULAR_ROD_BAR',
    index: 4,
    name: 'Continuous Matte-Black Tubular Rod Bar',
    category: 'Minimalist Extruded Ceiling-Stem Linear',
    kelvin: 4000,
    lightColorHex: 0xf4f8ff,
    summary:
      'Bi-material Ø34mm cylindrical extrusion with 210° satin-black anodized upper shell, flush 150° opal polycarbonate lower lens, machined joiner collars, rigid drop stems, and ceiling roses.',
    defaultCamDist: 1.48,
    defaultCamPitch: -0.18,
    defaultCamYaw: 0.54,
    targetOffsetY: 0.06,
    lightDir: 'DOWN',
  },
  {
    id: 'ASYMMETRIC_BRONZE_HOOD_TUBE',
    index: 5,
    name: 'Asymmetric Folded Bronze Hood Linear',
    category: 'Architectural Folded-Shade Rod Pendant',
    kelvin: 3000,
    lightColorHex: 0xffe0b5,
    summary:
      'Lathe-stepped matte-bronze cylindrical spine protruding past a multi-plane folded dark-bronze sheet hood that frames a crisp recessed triangular 3000K diffuser trough.',
    defaultCamDist: 1.12,
    defaultCamPitch: -0.14,
    defaultCamYaw: -0.62,
    targetOffsetY: 0.0,
    lightDir: 'DOWN',
  },
  {
    id: 'DELTA_TRUSS_3TUBE_CHANDELIER',
    index: 6,
    name: '3-Tube Equilateral Delta-Truss Chandelier',
    category: 'Modular Tubular Strap-Truss System',
    kelvin: 3500,
    lightColorHex: 0xfff0d8,
    summary:
      'Three frosted opal glass LED tubes arranged in an equilateral triangle cross-section, bound by four folded flat-bar triangular delta yokes with riveted top clevis lugs.',
    defaultCamDist: 1.45,
    defaultCamPitch: -0.15,
    defaultCamYaw: 0.58,
    targetOffsetY: 0.02,
    lightDir: 'OMNI',
  },
  {
    id: 'DUAL_TUBE_STRAP_YOKE_PAIR',
    index: 7,
    name: 'Dual-Tube Delta & Vertical Stirrup Pair',
    category: 'Modular Tubular Strap-Yoke Details',
    kelvin: 3400,
    lightColorHex: 0xffeed4,
    summary:
      'Paired configurations: side-by-side twin frosted tubes in an open triangular flat-bar strap yoke alongside vertically stacked twin tubes in a parallel double-strap stirrup clamp.',
    defaultCamDist: 0.92,
    defaultCamPitch: -0.16,
    defaultCamYaw: -0.64,
    targetOffsetY: 0.02,
    lightDir: 'OMNI',
  },
  {
    id: 'COUPLED_SLEEVE_BRAIDED_TUBES',
    index: 8,
    name: 'Coupler-Sleeve Opal Tubes & Braided Cord',
    category: 'Precision Turned-Collar Linear System',
    kelvin: 3200,
    lightColorHex: 0xffe8c6,
    summary:
      'Staggered frosted glass LED tubes fitted with precision matte-charcoal end sleeves, mid-span recessed joiner collar, rigid suspension stems, and a draped black braided-fabric power cord.',
    defaultCamDist: 0.96,
    defaultCamPitch: -0.14,
    defaultCamYaw: -0.58,
    targetOffsetY: 0.04,
    lightDir: 'OMNI',
  },
  {
    id: 'COBALT_STRAP_T_SPOTLIGHTS',
    index: 9,
    name: 'Cobalt Webbing-Strap T-Cylinder Spotlights',
    category: 'Industrial Designer Accent Snoot Duo',
    kelvin: 3000,
    lightColorHex: 0xffdfb2,
    summary:
      'Vertical and 34°-canted matte ultramarine-blue T-cylinder snoot barrels with rear counterweight pucks, suspended by stitched woven cobalt cargo webbing straps and sinuous white cords.',
    defaultCamDist: 0.78,
    defaultCamPitch: 0.08,
    defaultCamYaw: 0.42,
    targetOffsetY: 0.04,
    lightDir: 'ANGLED_SPOT',
  },
  {
    id: 'FLAT_BAR_STIRRUP_SPOTLIGHT',
    index: 10,
    name: 'Bent Flat-Bar Stirrup & Braided-Cord Spot',
    category: 'Minimalist Architectural Accent Pendant',
    kelvin: 3000,
    lightColorHex: 0xffe1b8,
    summary:
      'Continuous matte-black bent steel J-stirrup with top cord-pass grommet cradling a 28°-tilted flanged spotlight cup with frosted COB lens and a slack S-curved braided cloth cord.',
    defaultCamDist: 0.64,
    defaultCamPitch: -0.06,
    defaultCamYaw: -0.52,
    targetOffsetY: 0.04,
    lightDir: 'ANGLED_SPOT',
  },
  {
    id: 'GEOMETRIC_TRIANGLE_CEILING_MATRIX',
    index: 11,
    name: 'Intersecting-Triangle Recessed LED Matrix',
    category: 'Architectural Flush Ceiling Constellation',
    kelvin: 4000,
    lightColorHex: 0xf2f7ff,
    summary:
      'Matte-black architectural ceiling cassette inlaid with mitered extruded aluminum linear channels forming interlocking giant triangles, chevrons, diamonds, and X-diagonals.',
    defaultCamDist: 1.85,
    defaultCamPitch: -0.46,
    defaultCamYaw: 0.48,
    targetOffsetY: 0.12,
    lightDir: 'DOWN',
  },
  {
    id: 'HEXAGONAL_HONEYCOMB_LED_GRID',
    index: 12,
    name: 'Suspended Hexagonal Honeycomb Y-Hub Grid',
    category: 'Modular 120° Open-Ceiling Network',
    kelvin: 4000,
    lightColorHex: 0xf5f9ff,
    summary:
      'Multi-cell 120° hexagonal honeycomb array of black-spined / frosted-diffuser linear LED bars linked by precision 3-way Y-hubs and suspended on slender aircraft cables.',
    defaultCamDist: 1.95,
    defaultCamPitch: -0.36,
    defaultCamYaw: 0.52,
    targetOffsetY: 0.06,
    lightDir: 'DOWN',
  },
  {
    id: 'TRACK_MOUNTED_COB_SPOTLIGHT',
    index: 13,
    name: 'Degree-Indexed Track COB Waffle Spotlight',
    category: 'Precision Museum & Retail Track Luminaire',
    kelvin: 3000,
    lightColorHex: 0xffdb9e,
    summary:
      'Extruded H-track rail with copper busbars, silkscreened driver box, 60-30-0-30 degree-indexed rotary swivel collar, offset yoke arm, faceted mirror waffle reflector, and yellow COB LED die.',
    defaultCamDist: 0.54,
    defaultCamPitch: -0.16,
    defaultCamYaw: 0.48,
    targetOffsetY: 0.08,
    lightDir: 'ANGLED_SPOT',
  },
  {
    id: 'GALVANIZED_STIRRUP_DOWNLIGHT',
    index: 14,
    name: 'Exposed Galvanized U-Stirrup Downlight',
    category: 'Raw Plenum Industrial Recessed Assembly',
    kelvin: 3200,
    lightColorHex: 0xffe7c2,
    summary:
      'M10 threaded drop-rod with hex nuts & zip-tied grey leads, spangled galvanized steel U-stirrup with spring butterfly clips, labelled ballast box, and deep black SB-badged cone baffle.',
    defaultCamDist: 0.62,
    defaultCamPitch: -0.12,
    defaultCamYaw: -0.34,
    targetOffsetY: 0.06,
    lightDir: 'DOWN',
  },
  {
    id: 'SPUN_RLM_BARN_DOME_PENDANT',
    index: 15,
    name: 'Spun-Metal RLM Industrial Barn Dome',
    category: 'Classic Lathe-Spun Stem Reflector',
    kelvin: 2700,
    lightColorHex: 0xffd7a3,
    summary:
      'Two-screw circular ceiling canopy, rigid black conduit stem, lathe-turned triple-stepped bell neck, and wide matte-black spun dome with rolled bead rim and warm cream enamel interior.',
    defaultCamDist: 0.78,
    defaultCamPitch: -0.06,
    defaultCamYaw: 0.38,
    targetOffsetY: 0.08,
    lightDir: 'DOWN',
  },
  {
    id: 'WALNUT_HALO_SPREADER_PENDANT',
    index: 16,
    name: 'Walnut Rectangular Halo & V-Spreader Pendant',
    category: 'Warm Timber Architectural Chandelier',
    kelvin: 3000,
    lightColorHex: 0xffe2b6,
    summary:
      'Quarter-sawn walnut ceiling canopy, mid-air horizontal walnut spreader beam, four diagonal V-stay tension cables with brass ferrules, and mitered walnut frame with continuous inner LED halo.',
    defaultCamDist: 1.52,
    defaultCamPitch: 0.22,
    defaultCamYaw: 0.54,
    targetOffsetY: 0.08,
    lightDir: 'DOWN',
  },
  {
    id: 'PRISMATIC_BLADE_WING_PENDANT',
    index: 17,
    name: 'Micro-Prismatic Dual-Wing Edge-Lit Blade',
    category: 'Optical Light-Guide Architectural Wing',
    kelvin: 4000,
    lightColorHex: 0xf4f8ff,
    summary:
      'Tapered matte-black cast spine with curved lenticular embossed badge end-caps and wire grippers flanking twin ultra-thin rounded PMMA wings etched with parallel micro-prismatic optical ribs.',
    defaultCamDist: 1.05,
    defaultCamPitch: 0.28,
    defaultCamYaw: -0.62,
    targetOffsetY: 0.0,
    lightDir: 'DOWN',
  },
];

/**
 * Generates a rich HDR-like Studio Softbox PMREM reflection map so brushed aluminum,
 * chrome gears, specular parabolic reflectors, satin anodized barrels, and galvanized zinc
 * catch realistic softbox studio highlights from every angle.
 */
export function createStudioSoftboxEnvMap(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x181a1f);

  const makePanel = (
    w: number,
    h: number,
    colorHex: number,
    intensity: number,
    pos: [number, number, number],
    look: [number, number, number]
  ) => {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(colorHex).multiplyScalar(intensity),
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.lookAt(look[0], look[1], look[2]);
    envScene.add(mesh);
  };

  // Main overhead studio octabox + twin vertical rim strip-boxes + warm floor bounce
  makePanel(14, 9, 0xf6f8ff, 3.2, [0, 11, 0], [0, 0, 0]);
  makePanel(5, 13, 0xe8f1ff, 2.6, [-11, 3.5, 6], [0, 0, 0]);
  makePanel(5, 13, 0xfff1de, 2.3, [11, 3.0, 5], [0, 0, 0]);
  makePanel(12, 6, 0xd8e4f8, 1.7, [0, 4.5, -12], [0, 0, 0]);
  makePanel(18, 18, 0x3b3e45, 0.75, [0, -9, 0], [0, 0, 0]);

  const rt = pmrem.fromScene(envScene, 0.032);
  pmrem.dispose();
  return rt.texture;
}

/**
 * Shared procedural PBR texture & material library for all 17 architectural lighting fixtures.
 */
export class ArchitecturalLightingLibrary {
  // Procedural Maps
  private readonly brushedSilverMap: THREE.CanvasTexture;
  private readonly brushedNormalMap: THREE.CanvasTexture;
  private readonly rawSteelMap: THREE.CanvasTexture;
  private readonly galvanizedMap: THREE.CanvasTexture;
  private readonly threadedRodMap: THREE.CanvasTexture;
  private readonly threadedRodNormalMap: THREE.CanvasTexture;
  private readonly degreeCollarMap: THREE.CanvasTexture;
  private readonly driverSpecMap: THREE.CanvasTexture;
  private readonly sbStickerMap: THREE.CanvasTexture;
  private readonly ballastNameplateMap: THREE.CanvasTexture;
  private readonly cobaltStrapMap: THREE.CanvasTexture;
  private readonly cobaltStrapNormalMap: THREE.CanvasTexture;
  private readonly braidedCordMap: THREE.CanvasTexture;
  private readonly braidedCordNormalMap: THREE.CanvasTexture;
  private readonly facetedReflectorMap: THREE.CanvasTexture;
  private readonly facetedReflectorNormalMap: THREE.CanvasTexture;
  private readonly cobChipMap: THREE.CanvasTexture;
  private readonly walnutMap: THREE.CanvasTexture;
  private readonly prismaticWingMap: THREE.CanvasTexture;
  private readonly prismaticWingAlphaMap: THREE.CanvasTexture;
  private readonly prismaticWingNormalMap: THREE.CanvasTexture;
  private readonly lenticularBadgeMap: THREE.CanvasTexture;

  // Shared non-emissive physical materials
  public readonly matteBlackAnodizedMat: THREE.MeshStandardMaterial;
  public readonly satinCharcoalMat: THREE.MeshStandardMaterial;
  public readonly darkBronzeMat: THREE.MeshStandardMaterial;
  public readonly brushedAluminumMat: THREE.MeshStandardMaterial;
  public readonly rawMillSteelMat: THREE.MeshStandardMaterial;
  public readonly polishedChromeMat: THREE.MeshStandardMaterial;
  public readonly steelCableMat: THREE.MeshStandardMaterial;
  public readonly galvanizedSteelMat: THREE.MeshStandardMaterial;
  public readonly threadedSteelMat: THREE.MeshStandardMaterial;
  public readonly brassFerruleMat: THREE.MeshStandardMaterial;
  public readonly cobaltPowderMat: THREE.MeshStandardMaterial;
  public readonly cobaltWebbingMat: THREE.MeshStandardMaterial;
  public readonly braidedBlackCordMat: THREE.MeshStandardMaterial;
  public readonly whiteCordMat: THREE.MeshStandardMaterial;
  public readonly greyLeadCableMat: THREE.MeshStandardMaterial;
  public readonly walnutWoodMat: THREE.MeshStandardMaterial;
  public readonly warmCreamEnamelMat: THREE.MeshStandardMaterial;
  public readonly copperBusMat: THREE.MeshStandardMaterial;
  public readonly facetedMirrorMat: THREE.MeshStandardMaterial;
  public readonly clearLensGlassMat: THREE.MeshPhysicalMaterial;

  constructor() {
    this.brushedSilverMap = this.makeBrushedMetalTexture(false);
    this.brushedNormalMap = this.makeBrushedMetalTexture(true);
    this.rawSteelMap = this.makeRawSteelTexture();
    this.galvanizedMap = this.makeGalvanizedSpangleTexture();
    const threads = this.makeThreadedRodTextures();
    this.threadedRodMap = threads.map;
    this.threadedRodNormalMap = threads.normal;
    this.degreeCollarMap = this.makeDegreeScaleCollarTexture();
    this.driverSpecMap = this.makeTrackDriverSilkscreenTexture();
    this.sbStickerMap = this.makeSBStickerTexture();
    this.ballastNameplateMap = this.makeBallastNameplateTexture();
    const strap = this.makeCobaltWebbingTextures();
    this.cobaltStrapMap = strap.map;
    this.cobaltStrapNormalMap = strap.normal;
    const cord = this.makeBraidedCordTextures();
    this.braidedCordMap = cord.map;
    this.braidedCordNormalMap = cord.normal;
    const refl = this.makeFacetedReflectorTextures();
    this.facetedReflectorMap = refl.map;
    this.facetedReflectorNormalMap = refl.normal;
    this.cobChipMap = this.makeCobDieTexture();
    this.walnutMap = this.makeWalnutVeneerTexture();
    const prism = this.makePrismaticWingTextures();
    this.prismaticWingMap = prism.map;
    this.prismaticWingAlphaMap = prism.alpha;
    this.prismaticWingNormalMap = prism.normal;
    this.lenticularBadgeMap = this.makeLenticularBadgeTexture();

    this.matteBlackAnodizedMat = new THREE.MeshStandardMaterial({
      color: 0x181a1e,
      roughness: 0.42,
      metalness: 0.62,
    });
    this.satinCharcoalMat = new THREE.MeshStandardMaterial({
      color: 0x2a2d33,
      roughness: 0.36,
      metalness: 0.72,
    });
    this.darkBronzeMat = new THREE.MeshStandardMaterial({
      color: 0x2c2825,
      roughness: 0.39,
      metalness: 0.74,
    });
    this.brushedAluminumMat = new THREE.MeshStandardMaterial({
      color: 0xe3e7ee,
      map: this.brushedSilverMap,
      normalMap: this.brushedNormalMap,
      normalScale: new THREE.Vector2(0.28, 0.28),
      roughness: 0.26,
      metalness: 0.89,
    });
    this.rawMillSteelMat = new THREE.MeshStandardMaterial({
      color: 0x454950,
      map: this.rawSteelMap,
      roughness: 0.47,
      metalness: 0.8,
    });
    this.polishedChromeMat = new THREE.MeshStandardMaterial({
      color: 0xf0f4fa,
      roughness: 0.14,
      metalness: 0.96,
    });
    this.steelCableMat = new THREE.MeshStandardMaterial({
      color: 0xc2c8d2,
      roughness: 0.3,
      metalness: 0.88,
    });
    this.galvanizedSteelMat = new THREE.MeshStandardMaterial({
      color: 0xc8cfd8,
      map: this.galvanizedMap,
      roughness: 0.34,
      metalness: 0.85,
    });
    this.threadedSteelMat = new THREE.MeshStandardMaterial({
      color: 0xcbd1da,
      map: this.threadedRodMap,
      normalMap: this.threadedRodNormalMap,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughness: 0.32,
      metalness: 0.88,
    });
    this.brassFerruleMat = new THREE.MeshStandardMaterial({
      color: 0xd1b173,
      roughness: 0.26,
      metalness: 0.9,
    });
    this.cobaltPowderMat = new THREE.MeshStandardMaterial({
      color: 0x1239b0,
      roughness: 0.46,
      metalness: 0.22,
    });
    this.cobaltWebbingMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.cobaltStrapMap,
      normalMap: this.cobaltStrapNormalMap,
      normalScale: new THREE.Vector2(0.65, 0.65),
      roughness: 0.78,
      metalness: 0.05,
      side: THREE.DoubleSide,
    });
    this.braidedBlackCordMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.braidedCordMap,
      normalMap: this.braidedCordNormalMap,
      normalScale: new THREE.Vector2(0.7, 0.7),
      roughness: 0.84,
      metalness: 0.06,
    });
    this.whiteCordMat = new THREE.MeshStandardMaterial({
      color: 0xf1f3f7,
      roughness: 0.44,
      metalness: 0.04,
    });
    this.greyLeadCableMat = new THREE.MeshStandardMaterial({
      color: 0x8e939b,
      roughness: 0.52,
      metalness: 0.06,
    });
    this.walnutWoodMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.walnutMap,
      roughness: 0.45,
      metalness: 0.06,
    });
    this.warmCreamEnamelMat = new THREE.MeshStandardMaterial({
      color: 0xf6debe,
      roughness: 0.32,
      metalness: 0.08,
      emissive: new THREE.Color(0xffcfa0),
      emissiveIntensity: 0.24,
      side: THREE.DoubleSide,
    });
    this.copperBusMat = new THREE.MeshStandardMaterial({
      color: 0xd47e48,
      roughness: 0.25,
      metalness: 0.92,
    });
    this.facetedMirrorMat = new THREE.MeshStandardMaterial({
      color: 0xf7faff,
      map: this.facetedReflectorMap,
      normalMap: this.facetedReflectorNormalMap,
      normalScale: new THREE.Vector2(1.15, 1.15),
      roughness: 0.09,
      metalness: 0.98,
      side: THREE.DoubleSide,
    });
    this.clearLensGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0xf8fbff,
      roughness: 0.08,
      metalness: 0.0,
      transmission: 0.78,
      transparent: true,
      opacity: 0.55,
      ior: 1.49,
      reflectivity: 0.7,
    });
  }

  public getSpec(id: LightingFixtureId): LightingFixtureSpec {
    return LIGHTING_FIXTURE_CATALOG.find((s) => s.id === id) || LIGHTING_FIXTURE_CATALOG[0];
  }

  /**
   * Builds any of the 17 ultra-detailed architectural lighting props.
   */
  public createFixture(id: LightingFixtureId, dropLength = 0.88): BuiltLightingFixture {
    const spec = this.getSpec(id);
    const root = new THREE.Group();
    root.name = `LightingFixture_${id}`;
    const swayPivot = new THREE.Group();
    swayPivot.name = 'SwayPivot';
    root.add(swayPivot);

    const emissiveMaterials: BuiltLightingFixture['emissiveMaterials'] = [];
    const makeEmitterMat = (
      albedoHex: number,
      emissiveHex: number,
      intensity: number,
      roughness = 0.24,
      extra?: Partial<THREE.MeshStandardMaterialParameters>
    ) => {
      const mat = new THREE.MeshStandardMaterial({
        color: albedoHex,
        emissive: new THREE.Color(emissiveHex),
        emissiveIntensity: intensity,
        roughness,
        metalness: 0.04,
        ...extra,
      });
      emissiveMaterials.push({
        mat,
        baseColor: new THREE.Color(emissiveHex),
        baseIntensity: intensity,
      });
      return mat;
    };

    switch (id) {
      case 'GEARED_TWIN_WING_PENDANT':
        this.buildGearedTwinWingPendant(swayPivot, dropLength, makeEmitterMat);
        break;
      case 'FOLDED_FLARE_SQUARE_PENDANT':
        this.buildFoldedFlareSquarePendant(swayPivot, dropLength, makeEmitterMat);
        break;
      case 'INVERTED_T_RAW_STEEL_SLOT':
        this.buildInvertedTRawSteelSlot(swayPivot, dropLength, makeEmitterMat);
        break;
      case 'CONTINUOUS_TUBULAR_ROD_BAR':
        this.buildContinuousTubularRodBar(swayPivot, dropLength, makeEmitterMat);
        break;
      case 'ASYMMETRIC_BRONZE_HOOD_TUBE':
        this.buildAsymmetricBronzeHoodTube(swayPivot, dropLength, makeEmitterMat);
        break;
      case 'DELTA_TRUSS_3TUBE_CHANDELIER':
        this.buildDeltaTruss3TubeChandelier(swayPivot, dropLength, makeEmitterMat);
        break;
      case 'DUAL_TUBE_STRAP_YOKE_PAIR':
        this.buildDualTubeStrapYokePair(swayPivot, dropLength, makeEmitterMat);
        break;
      case 'COUPLED_SLEEVE_BRAIDED_TUBES':
        this.buildCoupledSleeveBraidedTubes(swayPivot, dropLength, makeEmitterMat);
        break;
      case 'COBALT_STRAP_T_SPOTLIGHTS':
        this.buildCobaltStrapTSpotlights(swayPivot, dropLength, makeEmitterMat);
        break;
      case 'FLAT_BAR_STIRRUP_SPOTLIGHT':
        this.buildFlatBarStirrupSpotlight(swayPivot, dropLength, makeEmitterMat);
        break;
      case 'GEOMETRIC_TRIANGLE_CEILING_MATRIX':
        this.buildGeometricTriangleCeilingMatrix(swayPivot, makeEmitterMat);
        break;
      case 'HEXAGONAL_HONEYCOMB_LED_GRID':
        this.buildHexagonalHoneycombLedGrid(swayPivot, dropLength, makeEmitterMat);
        break;
      case 'TRACK_MOUNTED_COB_SPOTLIGHT':
        this.buildTrackMountedCobSpotlight(swayPivot, makeEmitterMat);
        break;
      case 'GALVANIZED_STIRRUP_DOWNLIGHT':
        this.buildGalvanizedStirrupDownlight(swayPivot, dropLength, makeEmitterMat);
        break;
      case 'SPUN_RLM_BARN_DOME_PENDANT':
        this.buildSpunRlmBarnDomePendant(swayPivot, dropLength, makeEmitterMat);
        break;
      case 'WALNUT_HALO_SPREADER_PENDANT':
        this.buildWalnutHaloSpreaderPendant(swayPivot, dropLength, makeEmitterMat);
        break;
      case 'PRISMATIC_BLADE_WING_PENDANT':
        this.buildPrismaticBladeWingPendant(swayPivot, dropLength, makeEmitterMat);
        break;
    }

    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });

    return { id, spec, root, swayPivot, emissiveMaterials };
  }

  // ===========================================================================
  // #01 — GEARED TWIN-WING V-REFLECTOR TUBE PENDANT (bbde95)
  // ===========================================================================
  private buildGearedTwinWingPendant(
    group: THREE.Group,
    dropLen: number,
    makeEmit: (a: number, e: number, i: number, r?: number, ex?: Partial<THREE.MeshStandardMaterialParameters>) => THREE.MeshStandardMaterial
  ): void {
    const spanL = 0.96;
    const gearPitchR = 0.042;
    const teeth = 24;

    // 1. Brushed aluminum angled reflector wings with folded outer drip lips
    //  The wing is a 3.2 mm sheet, so the outline is the bend line offset to both sides of the gauge. Doing
    //  the offset by hand (dropping y by t instead) leaves the corners uneven at the fold and the lip, and
    //  at 0.8 mm bevel that is enough for the two wings' faces to come out coplanar where they cross the
    //  centre. Mitring the offset at each vertex gives a true constant-thickness band.
    const makeWingShape = (sign: number) => {
      const s = new THREE.Shape();
      const t = 0.0032;
      const xTop = sign * 0.036;
      const yTop = 0.095;
      const xMid = sign * 0.165;
      const yMid = -0.052;
      const xLip = sign * 0.184;
      const yLip = -0.056;
      // Mitred band: offset the bend line to both sides of the gauge, then walk out and back.
      const bend = [new THREE.Vector2(xTop, yTop), new THREE.Vector2(xMid, yMid), new THREE.Vector2(xLip, yLip)];
      const outer: THREE.Vector2[] = [];
      const inner: THREE.Vector2[] = [];
      for (let i = 0; i < bend.length; i++) {
        const prev = bend[Math.max(0, i - 1)];
        const next = bend[Math.min(bend.length - 1, i + 1)];
        const dirIn = new THREE.Vector2().subVectors(bend[i], prev);
        const dirOut = new THREE.Vector2().subVectors(next, bend[i]);
        if (dirIn.lengthSq() === 0) dirIn.copy(dirOut);
        if (dirOut.lengthSq() === 0) dirOut.copy(dirIn);
        dirIn.normalize();
        dirOut.normalize();
        const nIn = new THREE.Vector2(-dirIn.y, dirIn.x);
        const nOut = new THREE.Vector2(-dirOut.y, dirOut.x);
        const mitre = new THREE.Vector2().addVectors(nIn, nOut).normalize();
        const scale = t * 0.5 / Math.max(0.35, Math.abs(mitre.dot(nOut)));
        outer.push(new THREE.Vector2(bend[i].x + mitre.x * scale, bend[i].y + mitre.y * scale));
        inner.push(new THREE.Vector2(bend[i].x - mitre.x * scale, bend[i].y - mitre.y * scale));
      }
      s.moveTo(outer[0].x, outer[0].y);
      for (let i = 1; i < outer.length; i++) s.lineTo(outer[i].x, outer[i].y);
      for (let i = inner.length - 1; i >= 0; i--) s.lineTo(inner[i].x, inner[i].y);
      s.closePath();
      return s;
    };

    for (const sign of [-1, 1]) {
      const wingGeo = new THREE.ExtrudeGeometry(makeWingShape(sign), {
        depth: spanL,
        bevelEnabled: true,
        bevelThickness: 0.0008,
        bevelSize: 0.0008,
        bevelSegments: 2,
      });
      wingGeo.translate(0, 0, -spanL * 0.5);
      const wing = new THREE.Mesh(wingGeo, this.brushedAluminumMat);
      group.add(wing);

      // Warm bounce glow liner along inner underside of each aluminum wing
      const bounceMat = makeEmit(0xf5e5cf, 0xffbe73, 0.55, 0.35, {
        metalness: 0.55,
      });
      //  Polished bounce strip, laid ON the wing's reflective face. It was a 165 x 930 mm blade stood
      //  upright at x = +-0.098 and merely yawed 42 deg: a plane cannot be turned to follow a slope that
      //  way, so it cut straight across the cavity and impaled both LED tubes along its whole length.
      //  The face it should sit against runs (0.036, 0.095) -> (0.165, -0.052); the strip now takes that
      //  tangent, its width across the span, and its normal off the face's own inward direction.
      const faceDir = new THREE.Vector3(sign * 0.129, -0.147, 0).normalize();
      const faceMid = new THREE.Vector3(sign * 0.1005, 0.0215, 0);
      const inward = new THREE.Vector3(sign * -0.7516, -0.6595, 0).normalize();
      const stripUp = new THREE.Vector3(0, 0, 1);
      const stripNormal = new THREE.Vector3().crossVectors(faceDir, stripUp);
      if (stripNormal.dot(inward) < 0) stripUp.negate();
      const stripBasis = new THREE.Matrix4().makeBasis(faceDir, stripUp, inward);
      const bounceStrip = new THREE.Mesh(
        new THREE.PlaneGeometry(0.150, spanL - 0.03),
        bounceMat
      );
      bounceStrip.quaternion.setFromRotationMatrix(stripBasis);
      bounceStrip.position.copy(faceMid).addScaledVector(inward, 0.0008 + 0.0008);
      group.add(bounceStrip);

      // 2 stainless button-head bolts + inner hex nuts piercing each wing face (as in photo #01)
      for (const zBolt of [-spanL * 0.33, spanL * 0.33]) {
        const bolt = new THREE.Mesh(
          new THREE.CylinderGeometry(0.0055, 0.0055, 0.008, 12),
          this.polishedChromeMat
        );
        bolt.position.set(sign * 0.096, 0.03, zBolt);
        bolt.rotation.z = -sign * 0.72;
        group.add(bolt);

        const socket = new THREE.Mesh(
          new THREE.CylinderGeometry(0.0026, 0.0026, 0.009, 6),
          this.matteBlackAnodizedMat
        );
        socket.position.copy(bolt.position);
        socket.rotation.copy(bolt.rotation);
        group.add(socket);
      }
    }

    // 2. Meshing 24-tooth steel spur-gears at BOTH ends + radial tube linkage struts + aircraft cable grippers
    const gearShape = new THREE.Shape();
    const innerRootR = gearPitchR - 0.0042;
    const outerTipR = gearPitchR + 0.0042;
    for (let i = 0; i < teeth; i++) {
      const a0 = (i / teeth) * Math.PI * 2;
      const step = (Math.PI * 2) / teeth;
      const p0 = a0;
      const p1 = a0 + step * 0.2;
      const p2 = a0 + step * 0.32;
      const p3 = a0 + step * 0.62;
      const p4 = a0 + step * 0.74;
      if (i === 0) gearShape.moveTo(Math.cos(p0) * innerRootR, Math.sin(p0) * innerRootR);
      else gearShape.lineTo(Math.cos(p0) * innerRootR, Math.sin(p0) * innerRootR);
      gearShape.lineTo(Math.cos(p1) * innerRootR, Math.sin(p1) * innerRootR);
      gearShape.lineTo(Math.cos(p2) * outerTipR, Math.sin(p2) * outerTipR);
      gearShape.lineTo(Math.cos(p3) * outerTipR, Math.sin(p3) * outerTipR);
      gearShape.lineTo(Math.cos(p4) * innerRootR, Math.sin(p4) * innerRootR);
    }
    gearShape.closePath();

    const gearGeo = new THREE.ExtrudeGeometry(gearShape, {
      depth: 0.012,
      bevelEnabled: true,
      bevelThickness: 0.001,
      bevelSize: 0.0009,
      bevelSegments: 2,
    });
    gearGeo.translate(0, 0, -0.006);

    for (const zEnd of [-spanL * 0.5 + 0.036, spanL * 0.5 - 0.036]) {
      for (const sign of [-1, 1]) {
        //  Pitch circles TOUCH, they do not coincide. Both gears were centred on +-gearPitchR with pitch
        //  radius gearPitchR, so their centres were one radius apart and each stood half its own depth
        //  inside its partner — the two 24-tooth wheels of every pair were one solid lump.
        //
        //  The drive wheels sit ABOVE the wing tops, not inside the V. A 92 mm wheel cannot live in a
        //  67 mm cavity that closes upwards: centred anywhere in it, the disc cuts clean through a wing on
        //  both flights — and it also swallowed its own hub, axle bolt and cable gripper, which were all
        //  placed on the gear's centre point. Above the folded lips (y = 0.097) there is clear air out to
        //  the ceiling, and a pair of exposed spur wheels there reads as the drive of a kinetic fitting.
        const gearTipR = 0.0462;
        const gx = sign * 0.047;
        const gy = 0.150;
        const gearMesh = new THREE.Mesh(gearGeo, this.satinCharcoalMat);
        gearMesh.position.set(gx, gy, zEnd);
        // Half-pitch offset on +1 gear so teeth mesh cleanly into -1 gear valleys!
        gearMesh.rotation.z = sign > 0 ? Math.PI / teeth : 0;
        group.add(gearMesh);

        // Everything that touches the wheel lives OUTBOARD of its 12 mm face, so nothing is buried in it.
        const sideZ = zEnd + sign * 0.013;

        // Machined silver recessed side hub + center hex cap screw
        const hub = new THREE.Mesh(
          new THREE.CylinderGeometry(0.024, 0.024, 0.015, 24),
          this.brushedAluminumMat
        );
        hub.rotation.x = Math.PI * 0.5;
        hub.position.set(gx, gy, zEnd);
        group.add(hub);

        const axleBolt = new THREE.Mesh(
          new THREE.CylinderGeometry(0.007, 0.007, 0.02, 6),
          this.polishedChromeMat
        );
        axleBolt.rotation.x = Math.PI * 0.5;
        axleBolt.position.set(gx, gy, zEnd);
        group.add(axleBolt);

        //  V-strut linkage back to the tube socket: a vertical riser in the cavity, then a short link into
        //  the wheel. A single straight arm from the socket to the hub had to cross the wing to get from
        //  inside the V up to the top edge, so it is bent at the apex instead.
        const tx = sign * 0.056;
        const ty = -0.022;
        const riserX = sign * 0.026;
        const riser = new THREE.Mesh(
          new THREE.BoxGeometry(0.010, gy - ty, 0.005),
          this.brushedAluminumMat
        );
        riser.position.set(riserX, (gy + ty) * 0.5, sideZ);
        group.add(riser);

        const linkLen = Math.abs(gx - riserX) + 0.010;
        const link = new THREE.Mesh(new THREE.BoxGeometry(linkLen, 0.010, 0.005), this.brushedAluminumMat);
        link.position.set((gx + riserX) * 0.5, gy, sideZ);
        group.add(link);

        //  Suspension: a strap climbs the wheel rim outboard of its face to a barrel gripper clear above the
        //  tooth tips. Hung from the hub centre the gripper was a 5 mm cylinder embedded in the teeth — and
        //  the strap ran up its whole length, so the gripper sat inside the strap instead of on top of it.
        //  The strap now stops at the collar's underside and the gripper's 28 mm body stands clear above.
        const gripperY = gy + gearTipR + 0.045;
        const strapBottom = gy + gearTipR - 0.004;
        const strapTop = gripperY - 0.014; // the gripper's lower collar starts 13 mm below its centre
        const strap = new THREE.Mesh(
          new THREE.BoxGeometry(0.009, strapTop - strapBottom, 0.003),
          this.brushedAluminumMat
        );
        strap.position.set(gx, (strapTop + strapBottom) * 0.5, sideZ);
        group.add(strap);

        // Machined barrel cable-gripper + vertical stainless suspension wire
        this.addCableWithBarrelGripper(group, gx, gripperY, sideZ, dropLen);
      }
    }

    // 3. Dual parallel glowing LED tubes + dark-chrome end sleeves inside the V-cavity
    const tubeMat = makeEmit(0xfff4e2, 0xffcc88, 2.55, 0.16);
    const tubeLen = spanL - 0.085;
    for (const sign of [-1, 1]) {
      const tx = sign * 0.056;
      const ty = -0.022;

      const coreTube = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0135, 0.0135, tubeLen, 24),
        tubeMat
      );
      coreTube.rotation.x = Math.PI * 0.5;
      coreTube.position.set(tx, ty, 0);
      group.add(coreTube);

      // Outer clear glass envelope around phosphor tube
      const glassEnv = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0155, 0.0155, tubeLen, 24, 1, true),
        this.clearLensGlassMat
      );
      glassEnv.rotation.x = Math.PI * 0.5;
      glassEnv.position.set(tx, ty, 0);
      group.add(glassEnv);

      for (const zCap of [-tubeLen * 0.5 - 0.014, tubeLen * 0.5 + 0.014]) {
        const cap = new THREE.Mesh(
          new THREE.CylinderGeometry(0.0162, 0.0162, 0.032, 24),
          this.satinCharcoalMat
        );
        cap.rotation.x = Math.PI * 0.5;
        cap.position.set(tx, ty, zCap);
        group.add(cap);
      }
    }
  }

  // ===========================================================================
  // #02 — FOLDED TWIN-PLATE FLARED SQUARE PENDANT (158615)
  // ===========================================================================
  private buildFoldedFlareSquarePendant(
    group: THREE.Group,
    dropLen: number,
    makeEmit: (a: number, e: number, i: number, r?: number, ex?: Partial<THREE.MeshStandardMaterialParameters>) => THREE.MeshStandardMaterial
  ): void {
    const widthZ = 0.255;
    const plateThick = 0.0042;

    for (const sign of [-1, 1]) {
      const shape = new THREE.Shape();
      const xIn = sign * 0.034;
      const xOut = sign * (0.034 + plateThick);
      const yTop = 0.145;
      const yBend = -0.018;
      const xFlareIn = sign * 0.118;
      const xFlareOut = sign * (0.118 + plateThick * 0.92);
      const yBot = -0.122;

      shape.moveTo(xIn, yTop);
      shape.lineTo(xOut, yTop);
      shape.lineTo(xOut, yBend);
      shape.lineTo(xFlareOut, yBot);
      shape.lineTo(xFlareIn, yBot - 0.0018);
      shape.lineTo(xIn, yBend - 0.0025);
      shape.closePath();

      const plateGeo = new THREE.ExtrudeGeometry(shape, {
        depth: widthZ,
        bevelEnabled: true,
        bevelThickness: 0.0009,
        bevelSize: 0.0009,
        bevelSegments: 2,
      });
      plateGeo.translate(0, 0, -widthZ * 0.5);
      const plate = new THREE.Mesh(plateGeo, this.brushedAluminumMat);
      group.add(plate);

      // Soft warm grazing highlight on the inner flared skirt.
      //
      //    Built from the plate's OWN inner face — it runs (0.034, -0.0205) to (0.118, -0.1238) — and oriented
      //    off that face's frame rather than by stacking two Euler angles, which is what put a 128 mm panel
      //    through a 96 mm gap: `rotation.x` then `rotation.y` in XYZ order does not lay a plane on a slope.
      const innerX0 = 0.034;
      const innerY0 = yBend - 0.0025;
      const innerX1 = 0.118;
      const innerY1 = yBot - 0.0018;
      const runX = innerX1 - innerX0;
      const runY = innerY1 - innerY0;
      const runLen = Math.hypot(runX, runY) || 1;
      const tangent = new THREE.Vector3(runX / runLen, runY / runLen, 0).multiplyScalar(sign);
      const across = new THREE.Vector3(0, 0, 1);
      const normal = new THREE.Vector3().crossVectors(tangent, across).normalize();
      const skirtGlow = new THREE.Mesh(
        new THREE.PlaneGeometry(runLen - 0.020, widthZ - 0.030),
        makeEmit(0xfff1dc, 0xffd7a4, 0.7, 0.3, { metalness: 0.5 })
      );
      skirtGlow.quaternion.setFromRotationMatrix(
        new THREE.Matrix4().makeBasis(tangent, across, normal)
      );
      // Centre of the inner face, stepped 1.5 mm along its outward normal so the decal floats off the metal.
      skirtGlow.position.set(
        sign * ((innerX0 + innerX1) * 0.5 + normal.x * sign * 0.0015),
        (innerY0 + innerY1) * 0.5 + normal.y * 0.0015,
        0
      );
    }

    // Recessed warm-white frosted PMMA diffuser block sandwiched between plates.
    // The plates' inner faces sit at x = +-0.034 and their bevels bring them in another 0.9 mm, so a 67 mm
    // block was 0.4 mm too wide and stood 0.4 mm THROUGH both plates for the full depth of the sandwich.
    const innerFace = 0.034 - 0.0009;
    const coreDiffuser = new THREE.Mesh(
      new THREE.BoxGeometry(2 * innerFace - 0.0016, 0.184, widthZ - 0.016),
      makeEmit(0xfffaf2, 0xffe4bc, 2.25, 0.22)
    );
    coreDiffuser.position.set(0, 0.048, 0);
    group.add(coreDiffuser);

    // Bright downward optical exit face at the bottom throat of the flare
    const bottomAperture = new THREE.Mesh(
      new THREE.PlaneGeometry(0.068, widthZ - 0.014),
      makeEmit(0xffffff, 0xffe8c4, 3.1, 0.15)
    );
    bottomAperture.rotation.x = Math.PI * 0.5;
    bottomAperture.position.set(0, -0.045, 0);
    group.add(bottomAperture);

    // 4 internal stainless standoff pins + dual braided silver suspension cables
    for (const zOff of [-0.082, 0.082]) {
      // The block's top face is at y = 0.048 + 0.092 = 0.140. A bushing centred at 0.146 stood 3 mm down
      // into it; seat it ON the block instead.
      const bushing = new THREE.Mesh(
        new THREE.CylinderGeometry(0.006, 0.006, 0.016, 16),
        this.polishedChromeMat
      );
      bushing.position.set(0, 0.148, zOff);
      group.add(bushing);

      const cable = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0022, 0.0022, dropLen, 10),
        this.steelCableMat
      );
      cable.position.set(0, 0.146 + dropLen * 0.5, zOff);
      group.add(cable);

      const ceilingPuck = new THREE.Mesh(
        new THREE.CylinderGeometry(0.018, 0.018, 0.014, 20),
        this.brushedAluminumMat
      );
      ceilingPuck.position.set(0, 0.146 + dropLen, zOff);
      group.add(ceilingPuck);
    }
  }

  // ===========================================================================
  // #03 — INVERTED-T RAW FOLDED STEEL AMBER SLOT PENDANT (f2d269)
  // ===========================================================================
  private buildInvertedTRawSteelSlot(
    group: THREE.Group,
    dropLen: number,
    makeEmit: (a: number, e: number, i: number, r?: number, ex?: Partial<THREE.MeshStandardMaterialParameters>) => THREE.MeshStandardMaterial
  ): void {
    const lenX = 1.38;
    const t = 0.0038;
    const slotHalf = 0.016;
    const finTop = 0.165;
    const wingY = -0.055;
    const wingOut = 0.148;

    for (const sign of [-1, 1]) {
      const s = new THREE.Shape();
      s.moveTo(sign * slotHalf, finTop);
      s.lineTo(sign * (slotHalf + t), finTop);
      s.lineTo(sign * (slotHalf + t), wingY + t);
      s.lineTo(sign * wingOut, wingY + t);
      s.lineTo(sign * wingOut, wingY);
      s.lineTo(sign * slotHalf, wingY);
      s.closePath();

      const geo = new THREE.ExtrudeGeometry(s, {
        depth: lenX,
        bevelEnabled: true,
        bevelThickness: 0.0007,
        bevelSize: 0.0007,
        bevelSegments: 2,
      });
      geo.rotateY(Math.PI * 0.5);
      geo.translate(-lenX * 0.5, 0, 0);
      const halfBody = new THREE.Mesh(geo, this.rawMillSteelMat);
      group.add(halfBody);

      // Warm molten-amber bounce reflection along inner vertical spine & horizontal bend crease
      const innerAmberWall = new THREE.Mesh(
        new THREE.PlaneGeometry(lenX - 0.02, 0.19),
        makeEmit(0x6e4520, 0xff9424, 0.85, 0.42, { metalness: 0.65 })
      );
      innerAmberWall.position.set(0, 0.042, sign * (slotHalf - 0.0006));
      innerAmberWall.rotation.y = sign > 0 ? Math.PI : 0;
      group.add(innerAmberWall);
    }

    // Recessed molten-amber 2200K linear LED bar deep inside the central slot
    const amberEmitter = new THREE.Mesh(
      new THREE.BoxGeometry(lenX - 0.04, 0.022, slotHalf * 1.9),
      makeEmit(0xffdfa8, 0xff961e, 3.8, 0.18)
    );
    amberEmitter.position.set(0, -0.038, 0);
    group.add(amberEmitter);

    // End spacer blocks + upper corner rivet holes/bolts (matching photo #03)
    for (const xEnd of [-lenX * 0.5 + 0.028, lenX * 0.5 - 0.028]) {
      const spacer = new THREE.Mesh(
        new THREE.BoxGeometry(0.014, 0.042, slotHalf * 2),
        this.matteBlackAnodizedMat
      );
      spacer.position.set(xEnd, 0.132, 0);
      group.add(spacer);

      const rivet = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0038, 0.0038, (slotHalf + t) * 2 + 0.004, 12),
        this.matteBlackAnodizedMat
      );
      rivet.rotation.x = Math.PI * 0.5;
      rivet.position.set(xEnd, 0.142, 0);
      group.add(rivet);

      // Ultra-thin steel wire suspension
      const wire = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0012, 0.0012, dropLen, 8),
        this.steelCableMat
      );
      wire.position.set(xEnd, finTop + dropLen * 0.5, 0);
      group.add(wire);
    }
  }

  // ===========================================================================
  // #04 — CONTINUOUS SLIM MATTE-BLACK TUBULAR ROD BAR (3bac55)
  // ===========================================================================
  private buildContinuousTubularRodBar(
    group: THREE.Group,
    dropLen: number,
    makeEmit: (a: number, e: number, i: number, r?: number, ex?: Partial<THREE.MeshStandardMaterialParameters>) => THREE.MeshStandardMaterial
  ): void {
    const totalLen = 2.08;
    const rad = 0.019;
    const upperThetaLen = Math.PI * 1.18;
    const lowerThetaLen = Math.PI * 2 - upperThetaLen;

    // Upper matte-black 212° anodized extrusion shell
    const upperShell = new THREE.Mesh(
      new THREE.CylinderGeometry(
        rad,
        rad,
        totalLen,
        32,
        1,
        false,
        -upperThetaLen * 0.5 + Math.PI * 0.5,
        upperThetaLen
      ),
      this.matteBlackAnodizedMat
    );
    upperShell.rotation.z = Math.PI * 0.5;
    group.add(upperShell);

    // Lower 148° flush frosted-white polycarbonate diffuser lens
    const lowerLens = new THREE.Mesh(
      new THREE.CylinderGeometry(
        rad * 0.992,
        rad * 0.992,
        totalLen - 0.016,
        32,
        1,
        false,
        upperThetaLen * 0.5 + Math.PI * 0.5,
        lowerThetaLen
      ),
      makeEmit(0xffffff, 0xf2f7ff, 2.85, 0.2)
    );
    lowerLens.rotation.z = Math.PI * 0.5;
    group.add(lowerLens);

    // Center & end machined matte-black joiner rings + flat end caps
    for (const xJoin of [-totalLen * 0.5, 0, totalLen * 0.5]) {
      const collarW = xJoin === 0 ? 0.028 : 0.018;
      const collar = new THREE.Mesh(
        new THREE.CylinderGeometry(rad + 0.0014, rad + 0.0014, collarW, 32),
        this.matteBlackAnodizedMat
      );
      collar.rotation.z = Math.PI * 0.5;
      collar.position.set(xJoin, 0, 0);
      group.add(collar);
    }

    // 3 rigid slim matte-black vertical stems + circular ceiling canopy discs
    for (const xStem of [-0.78, 0.0, 0.78]) {
      const stem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0036, 0.0036, dropLen, 12),
        this.matteBlackAnodizedMat
      );
      stem.position.set(xStem, rad + dropLen * 0.5, 0);
      group.add(stem);

      const canopy = new THREE.Mesh(
        new THREE.CylinderGeometry(0.044, 0.044, 0.009, 28),
        this.matteBlackAnodizedMat
      );
      canopy.position.set(xStem, rad + dropLen, 0);
      group.add(canopy);
    }
  }

  // ===========================================================================
  // #05 — ASYMMETRIC FOLDED BRONZE HOOD LINEAR PENDANT (74f64e)
  // ===========================================================================
  private buildAsymmetricBronzeHoodTube(
    group: THREE.Group,
    dropLen: number,
    makeEmit: (a: number, e: number, i: number, r?: number, ex?: Partial<THREE.MeshStandardMaterialParameters>) => THREE.MeshStandardMaterial
  ): void {
    const hoodLen = 1.24;
    const rodLen = 1.38;
    const rodR = 0.021;

    // Central dark-bronze cylindrical spine protruding past both ends of the folded hood
    const spine = new THREE.Mesh(
      new THREE.CylinderGeometry(rodR, rodR, rodLen, 32),
      this.darkBronzeMat
    );
    spine.rotation.z = Math.PI * 0.5;
    spine.position.set(0, 0.042, 0);
    group.add(spine);

    // Lathe-stepped machined end-caps with circumferential V-groove at both protruding ends
    for (const sign of [-1, 1]) {
      const capGroup = new THREE.Group();
      const step1 = new THREE.Mesh(
        new THREE.CylinderGeometry(rodR * 0.96, rodR * 0.96, 0.012, 28),
        this.satinCharcoalMat
      );
      step1.rotation.z = Math.PI * 0.5;
      step1.position.x = sign * (rodLen * 0.5 + 0.006);
      capGroup.add(step1);

      const groove = new THREE.Mesh(
        new THREE.CylinderGeometry(rodR * 0.84, rodR * 0.84, 0.004, 24),
        this.matteBlackAnodizedMat
      );
      groove.rotation.z = Math.PI * 0.5;
      groove.position.x = sign * (rodLen * 0.5 + 0.013);
      capGroup.add(groove);

      const tip = new THREE.Mesh(
        new THREE.CylinderGeometry(rodR * 0.96, rodR * 0.93, 0.018, 28),
        this.darkBronzeMat
      );
      tip.rotation.z = Math.PI * 0.5;
      tip.position.x = sign * (rodLen * 0.5 + 0.023);
      capGroup.add(tip);

      capGroup.position.y = 0.042;
      group.add(capGroup);
    }

    // Asymmetric folded sheet-metal hood wrapping over the cylindrical spine
    const hoodShape = new THREE.Shape();
    const t = 0.0028;
    hoodShape.moveTo(-0.088, -0.056);
    hoodShape.lineTo(-0.023, 0.054);
    hoodShape.absarc(0, 0.042, rodR + 0.003, Math.PI * 0.82, Math.PI * 0.16, true);
    hoodShape.lineTo(0.106, -0.044);
    hoodShape.lineTo(0.103, -0.044 - t);
    hoodShape.lineTo(0.019, 0.05);
    hoodShape.absarc(0, 0.042, rodR + 0.0005, Math.PI * 0.16, Math.PI * 0.82, false);
    hoodShape.lineTo(-0.085, -0.056 - t);
    hoodShape.closePath();

    const hoodGeo = new THREE.ExtrudeGeometry(hoodShape, {
      depth: hoodLen,
      bevelEnabled: true,
      bevelThickness: 0.0007,
      bevelSize: 0.0007,
      bevelSegments: 2,
    });
    hoodGeo.rotateY(Math.PI * 0.5);
    hoodGeo.translate(-hoodLen * 0.5, 0, 0);
    const hood = new THREE.Mesh(hoodGeo, this.darkBronzeMat);
    group.add(hood);

    // Recessed glowing warm-white 3000K diffuser plane + triangular end cheek baffles
    const diffuser = new THREE.Mesh(
      new THREE.PlaneGeometry(hoodLen - 0.012, 0.178),
      makeEmit(0xfffaf0, 0xffe2b5, 2.75, 0.18, { side: THREE.DoubleSide })
    );
    diffuser.rotation.x = Math.PI * 0.5 - 0.06;
    diffuser.position.set(0, -0.032, 0.009);
    group.add(diffuser);

    // Cable grippers + taut suspension wires
    for (const xWire of [-hoodLen * 0.42, hoodLen * 0.42]) {
      this.addCableWithBarrelGripper(group, xWire, 0.042 + rodR + 0.012, 0, dropLen);
    }
  }

  // ===========================================================================
  // #06 — 3-TUBE EQUILATERAL DELTA-TRUSS CHANDELIER (7d6dec)
  // ===========================================================================
  private buildDeltaTruss3TubeChandelier(
    group: THREE.Group,
    dropLen: number,
    makeEmit: (a: number, e: number, i: number, r?: number, ex?: Partial<THREE.MeshStandardMaterialParameters>) => THREE.MeshStandardMaterial
  ): void {
    const spanLen = 1.92;
    const tubeR = 0.0145;
    const sleeveR = 0.0168;
    const trussR = 0.064;

    const tubeOffsets: Array<[number, number]> = [
      [0, trussR * 0.92], // Top apex tube
      [-trussR * 0.88, -trussR * 0.52], // Bottom-left tube
      [trussR * 0.88, -trussR * 0.52], // Bottom-right tube
    ];

    const opalTubeMat = makeEmit(0xfffdf8, 0xffefd4, 2.65, 0.18);
    const yokeXs = [-0.84, -0.28, 0.28, 0.84];

    for (const [zy, yy] of tubeOffsets) {
      const tube = new THREE.Mesh(
        new THREE.CylinderGeometry(tubeR, tubeR, spanLen - 0.04, 24),
        opalTubeMat
      );
      tube.rotation.z = Math.PI * 0.5;
      tube.position.set(0, yy, zy);
      group.add(tube);

      // Machined matte-charcoal cylindrical sleeves at ends & yoke stations
      for (const xS of [-spanLen * 0.5 + 0.048, -0.28, 0.28, spanLen * 0.5 - 0.048]) {
        const isEnd = Math.abs(xS) > 0.5;
        const sleeve = new THREE.Mesh(
          new THREE.CylinderGeometry(sleeveR, sleeveR, isEnd ? 0.105 : 0.056, 24),
          this.satinCharcoalMat
        );
        sleeve.rotation.z = Math.PI * 0.5;
        sleeve.position.set(xS, yy, zy);
        group.add(sleeve);
      }
    }

    // 4 Folded Flat-Bar Triangular Delta Yokes + Top Clevis Rivet Lugs
    for (let i = 0; i < yokeXs.length; i++) {
      const xY = yokeXs[i];
      this.addTriangularStrapYoke(group, xY, trussR * 0.88, -trussR * 0.52, trussR * 1.38, 0.015);
      if (i === 0 || i === 1 || i === 3) {
        const wire = new THREE.Mesh(
          new THREE.CylinderGeometry(0.0011, 0.0011, dropLen, 8),
          this.steelCableMat
        );
        wire.position.set(xY, trussR * 1.5 + dropLen * 0.5, 0);
        group.add(wire);
      }
    }
  }

  // ===========================================================================
  // #07 — DUAL-TUBE STRAP YOKE PAIR: DELTA TWIN & VERTICAL STIRRUP (4b1eaf)
  // ===========================================================================
  private buildDualTubeStrapYokePair(
    group: THREE.Group,
    dropLen: number,
    makeEmit: (a: number, e: number, i: number, r?: number, ex?: Partial<THREE.MeshStandardMaterialParameters>) => THREE.MeshStandardMaterial
  ): void {
    const opalMat = makeEmit(0xfffdf8, 0xffeed2, 2.7, 0.18);
    const tubeLen = 1.18;
    const tubeR = 0.015;
    const sleeveR = 0.0176;

    // A) UPPER-LEFT ASSEMBLY: Horizontal Twin-Tube in Open Triangular Delta Flat-Bar Yoke
    const leftGroup = new THREE.Group();
    leftGroup.position.set(-0.08, 0.085, -0.14);
    for (const zOff of [-0.068, 0.068]) {
      const tube = new THREE.Mesh(
        new THREE.CylinderGeometry(tubeR, tubeR, tubeLen, 24),
        opalMat
      );
      tube.rotation.z = Math.PI * 0.5;
      tube.position.set(0, -0.032, zOff);
      leftGroup.add(tube);

      for (const xCap of [-tubeLen * 0.5 + 0.04, tubeLen * 0.5 - 0.04]) {
        const sleeve = new THREE.Mesh(
          new THREE.CylinderGeometry(sleeveR, sleeveR, 0.125, 24),
          this.satinCharcoalMat
        );
        sleeve.rotation.z = Math.PI * 0.5;
        sleeve.position.set(xCap, -0.032, zOff);
        leftGroup.add(sleeve);
      }
    }
    for (const xY of [-tubeLen * 0.5 + 0.052, tubeLen * 0.5 - 0.052]) {
      this.addTriangularStrapYoke(leftGroup, xY, 0.068, -0.032, 0.098, 0.014);
      const wire = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0012, 0.0012, dropLen, 8),
        this.steelCableMat
      );
      wire.position.set(xY, 0.112 + dropLen * 0.5, 0);
      leftGroup.add(wire);
    }
    group.add(leftGroup);

    // B) LOWER-RIGHT ASSEMBLY: Vertically Stacked Twin-Tube in Parallel Double-Strap Stirrup
    const rightGroup = new THREE.Group();
    rightGroup.position.set(0.08, -0.075, 0.14);
    for (const yOff of [-0.062, 0.062]) {
      const tube = new THREE.Mesh(
        new THREE.CylinderGeometry(tubeR, tubeR, tubeLen, 24),
        opalMat
      );
      tube.rotation.z = Math.PI * 0.5;
      tube.position.set(0, yOff, 0);
      rightGroup.add(tube);

      for (const xCap of [-tubeLen * 0.5 + 0.04, tubeLen * 0.5 - 0.04]) {
        const sleeve = new THREE.Mesh(
          new THREE.CylinderGeometry(sleeveR, sleeveR, 0.125, 24),
          this.satinCharcoalMat
        );
        sleeve.rotation.z = Math.PI * 0.5;
        sleeve.position.set(xCap, yOff, 0);
        rightGroup.add(sleeve);
      }
    }

    // Parallel twin vertical flat-bar stirrup clamps + bottom screw + top cylindrical wire gripper
    for (const xS of [-tubeLen * 0.5 + 0.052, tubeLen * 0.5 - 0.052]) {
      for (const zLeg of [-sleeveR - 0.0018, sleeveR + 0.0018]) {
        const leg = new THREE.Mesh(
          new THREE.BoxGeometry(0.014, 0.148, 0.0032),
          this.satinCharcoalMat
        );
        leg.position.set(xS, 0, zLeg);
        rightGroup.add(leg);
      }
      // Curved top & bottom strap saddle bridges
      for (const yArc of [-0.062, 0.062]) {
        const arc = new THREE.Mesh(
          new THREE.CylinderGeometry(
            sleeveR + 0.0034,
            sleeveR + 0.0034,
            0.014,
            20,
            1,
            true,
            yArc > 0 ? -Math.PI * 0.5 : Math.PI * 0.5,
            Math.PI
          ),
          this.satinCharcoalMat
        );
        arc.rotation.z = Math.PI * 0.5;
        arc.position.set(xS, yArc, 0);
        rightGroup.add(arc);
      }
      const botScrew = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0045, 0.0045, 0.006, 12),
        this.matteBlackAnodizedMat
      );
      botScrew.position.set(xS, -0.062 - sleeveR - 0.004, 0);
      rightGroup.add(botScrew);

      this.addCableWithBarrelGripper(rightGroup, xS, 0.062 + sleeveR + 0.014, 0, dropLen + 0.14);
    }
    group.add(rightGroup);
  }

  // ===========================================================================
  // #08 — STAGGERED COUPLER-SLEEVE OPAL TUBES & BRAIDED CLOTH CORD (b46721)
  // ===========================================================================
  private buildCoupledSleeveBraidedTubes(
    group: THREE.Group,
    dropLen: number,
    makeEmit: (a: number, e: number, i: number, r?: number, ex?: Partial<THREE.MeshStandardMaterialParameters>) => THREE.MeshStandardMaterial
  ): void {
    const opalMat = makeEmit(0xfffdf8, 0xffe9c8, 2.75, 0.17);
    const tubeR = 0.0175;
    const sleeveR = 0.0205;

    // 1. Rear-upper terminated tube
    {
      const y = 0.095;
      const z = -0.15;
      const t = new THREE.Mesh(new THREE.CylinderGeometry(tubeR, tubeR, 0.78, 28), opalMat);
      t.rotation.z = Math.PI * 0.5;
      t.position.set(-0.26, y, z);
      group.add(t);

      const endCap = new THREE.Mesh(
        new THREE.CylinderGeometry(sleeveR, sleeveR, 0.115, 28),
        this.satinCharcoalMat
      );
      endCap.rotation.z = Math.PI * 0.5;
      endCap.position.set(0.13, y, z);
      group.add(endCap);

      const stem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0024, 0.0024, dropLen, 10),
        this.matteBlackAnodizedMat
      );
      stem.position.set(0.125, y + sleeveR + dropLen * 0.5, z);
      group.add(stem);
    }

    // 2. Center continuous coupled tube with stepped mid-span joiner collar
    {
      const y = 0.01;
      const z = 0.0;
      const tFull = new THREE.Mesh(new THREE.CylinderGeometry(tubeR, tubeR, 1.38, 28), opalMat);
      tFull.rotation.z = Math.PI * 0.5;
      tFull.position.set(0.02, y, z);
      group.add(tFull);

      // Mid-span hollow coupler sleeve showing recessed rim step around the glowing glass
      const couplerOuter = new THREE.Mesh(
        new THREE.CylinderGeometry(sleeveR, sleeveR, 0.135, 32, 1, true),
        this.satinCharcoalMat
      );
      couplerOuter.rotation.z = Math.PI * 0.5;
      couplerOuter.position.set(-0.03, y, z);
      group.add(couplerOuter);

      for (const xRim of [-0.03 - 0.0675, -0.03 + 0.0675]) {
        const rimRing = new THREE.Mesh(
          new THREE.RingGeometry(tubeR * 1.01, sleeveR, 32),
          this.satinCharcoalMat
        );
        rimRing.rotation.y = xRim > -0.03 ? Math.PI * 0.5 : -Math.PI * 0.5;
        rimRing.position.set(xRim, y, z);
        group.add(rimRing);
      }

      const stem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0024, 0.0024, dropLen + 0.085, 10),
        this.matteBlackAnodizedMat
      );
      stem.position.set(-0.03, y + sleeveR + (dropLen + 0.085) * 0.5, z);
      group.add(stem);
    }

    // 3. Front-lower tube with end-cap grommet & graceful curved black braided-cloth power cord!
    {
      const y = -0.085;
      const z = 0.15;
      const t = new THREE.Mesh(new THREE.CylinderGeometry(tubeR, tubeR, 0.96, 28), opalMat);
      t.rotation.z = Math.PI * 0.5;
      t.position.set(-0.22, y, z);
      group.add(t);

      const endCap = new THREE.Mesh(
        new THREE.CylinderGeometry(sleeveR, sleeveR, 0.12, 32),
        this.satinCharcoalMat
      );
      endCap.rotation.z = Math.PI * 0.5;
      endCap.position.set(0.26, y, z);
      group.add(endCap);

      // Strain-relief grommet at center of flat end-cap
      const grommet = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0055, 0.0065, 0.012, 16),
        this.matteBlackAnodizedMat
      );
      grommet.rotation.z = Math.PI * 0.5;
      grommet.position.set(0.324, y, z);
      group.add(grommet);

      const stem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0024, 0.0024, dropLen + 0.18, 10),
        this.matteBlackAnodizedMat
      );
      stem.position.set(0.255, y + sleeveR + (dropLen + 0.18) * 0.5, z);
      group.add(stem);

      // Sinuous 3D braided fabric power cord sweeping out of end-cap up to ceiling
      const cordCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.326, y, z),
        new THREE.Vector3(0.415, y + 0.045, z - 0.01),
        new THREE.Vector3(0.445, y + 0.21, z - 0.03),
        new THREE.Vector3(0.39, y + 0.46, z - 0.02),
        new THREE.Vector3(0.31, y + sleeveR + dropLen + 0.18, z),
      ]);
      const cordGeo = new THREE.TubeGeometry(cordCurve, 44, 0.0042, 12, false);
      const cordMesh = new THREE.Mesh(cordGeo, this.braidedBlackCordMat);
      group.add(cordMesh);
    }
  }

  // ===========================================================================
  // #09 — WOVEN COBALT-BLUE WEBBING-STRAP T-CYLINDER SPOTLIGHTS (e2f460)
  // ===========================================================================
  private buildCobaltStrapTSpotlights(
    group: THREE.Group,
    dropLen: number,
    makeEmit: (a: number, e: number, i: number, r?: number, ex?: Partial<THREE.MeshStandardMaterialParameters>) => THREE.MeshStandardMaterial
  ): void {
    const configs = [
      { pos: new THREE.Vector3(-0.145, 0.06, 0.02), tiltZ: 0.0, strapDrop: dropLen },
      { pos: new THREE.Vector3(0.145, -0.055, -0.02), tiltZ: -0.58, strapDrop: dropLen + 0.115 },
    ];

    const cobLensMat = makeEmit(0xfff9ea, 0xffdba4, 3.2, 0.16);

    for (const cfg of configs) {
      const unit = new THREE.Group();
      unit.position.copy(cfg.pos);

      // Rotating T-body assembly (snoot + side neck + rear counterweight puck)
      const bodyPivot = new THREE.Group();
      bodyPivot.rotation.z = cfg.tiltZ;

      const snootR = 0.033;
      const snootH = 0.205;
      // The barrel hangs off the T-neck on a shoulder, so its crown clears the 28 mm webbing column that
      // carries the whole fitting. Centred at x = -0.048 the tilted crown swings to x = +0.004 and the
      // top 20 mm of the barrel runs DOWN THE INSIDE of the strap. Offsetting the barrel to clear the
      // strap's near face (x = -0.014) at full length is the difference between a pendant and a lamp
      // impaled on its own webbing.
      const barrelX = -0.048 - 0.030;
      const barrelY = -0.022;
      const snootOuter = new THREE.Mesh(
        new THREE.CylinderGeometry(snootR, snootR, snootH, 32, 1, true),
        this.cobaltPowderMat
      );
      snootOuter.position.set(barrelX, barrelY, 0);
      bodyPivot.add(snootOuter);

      // Top closed cap + rolled bottom snoot lip
      const topCap = new THREE.Mesh(
        new THREE.CylinderGeometry(snootR, snootR, 0.006, 32),
        this.cobaltPowderMat
      );
      topCap.position.set(barrelX, snootH * 0.5 + barrelY, 0);
      bodyPivot.add(topCap);

      const botLip = new THREE.Mesh(
        new THREE.RingGeometry(snootR * 0.84, snootR, 32),
        this.cobaltPowderMat
      );
      botLip.rotation.x = Math.PI * 0.5;
      botLip.position.set(barrelX, -snootH * 0.5 + barrelY, 0);
      bodyPivot.add(botLip);

      // Deep dark inner baffle + recessed warm COB lens inside bottom snoot
      const innerBaffle = new THREE.Mesh(
        new THREE.CylinderGeometry(snootR * 0.85, snootR * 0.85, 0.065, 28, 1, true),
        new THREE.MeshStandardMaterial({ color: 0x0d2168, roughness: 0.65, side: THREE.BackSide })
      );
      innerBaffle.position.set(barrelX, -snootH * 0.5 + 0.011 + barrelY, 0);
      bodyPivot.add(innerBaffle);

      const emitterDisc = new THREE.Mesh(
        new THREE.CircleGeometry(snootR * 0.72, 28),
        cobLensMat
      );
      emitterDisc.rotation.x = Math.PI * 0.5;
      emitterDisc.position.set(barrelX, -snootH * 0.5 + 0.038 + barrelY, 0);
      bodyPivot.add(emitterDisc);

      // Perpendicular cylindrical T-neck + rear stepped counterweight puck.
      //  The neck must actually JOIN the two: it ran from -0.002 to 0.011, a 13 mm stub floating 6 mm off
      //  the counterweight's face and 10 mm inside the barrel. Now it bites 1 mm into the puck's end face
      //  and 1 mm into the barrel's shell — deep enough to close the seam, shallow enough to be a weld.
      const neckR = 0.0165;
      const neckInner = 0.032; // 1 mm inside the puck's inboard face at x = 0.031
      const neckFar = barrelX + snootR + 0.001; // 1 mm into the barrel's shell
      const neck = new THREE.Mesh(
        new THREE.CylinderGeometry(neckR, neckR, neckFar - neckInner, 24),
        this.cobaltPowderMat
      );
      neck.rotation.z = Math.PI * 0.5;
      neck.position.set((neckInner + neckFar) * 0.5, 0, 0);
      bodyPivot.add(neck);

      const rearPuck = new THREE.Mesh(
        new THREE.CylinderGeometry(0.027, 0.027, 0.03, 28),
        this.cobaltPowderMat
      );
      rearPuck.rotation.z = Math.PI * 0.5;
      rearPuck.position.set(0.046, 0.0, 0);
      bodyPivot.add(rearPuck);

      unit.add(bodyPivot);

      //  Woven cobalt webbing: a yoke wrapped around the T-neck, with the flat strap rising from its crown.
      //
      //  The loop used to be an open arc centred on x = 0 — the whole point of a strap loop is that it
      //  encircles the neck it hangs the fitting from, so centred anywhere else the neck passes through the
      //  webbing wall instead of through its eye. It is now a true eye about the neck's own axis, and the
      //  flat strap rises from its crown, so the load path is straight up the webbing into the ceiling.
      const strapW = 0.028;
      const strapT = 0.0024;
      const rIn = neckR + 0.0005;
      const rOut = rIn + strapT;
      //  The eye sits on the mid-neck: clear of the counterweight (a 27 mm disc that would otherwise have
      //  the strap's 28 mm crown inside its flank) and clear of the barrel's shoulder.
      const neckX = 0.005;

      //  A webbing sling, not a washer: a circular eye about the neck drawn up into a flat crown above it,
      //  where the flat strap is sewn on. A plain annulus leaves the strap's plumb bottom edge cutting into
      //  the shoulder of the tilted neck (7.7 mm of rise across a 28 mm edge at 33 degrees of tilt), so the
      //  crown rises far enough to clear the neck at its widest point.
      const halfW = strapW * 0.5;
      const crown = rIn + halfW * Math.abs(Math.sin(cfg.tiltZ)) + 0.002;
      const ySide = Math.sqrt(Math.max(1e-6, rOut * rOut - halfW * halfW));
      const thetaSide = Math.atan2(ySide, halfW);
      const loopShape = new THREE.Shape();
      loopShape.moveTo(-halfW, crown);
      loopShape.lineTo(-halfW, ySide);
      const sweep = Math.PI + 2 * thetaSide;
      for (let i = 1; i <= 40; i++) {
        const a = Math.PI - thetaSide + (sweep * i) / 40;
        loopShape.lineTo(Math.cos(a) * rOut, Math.sin(a) * rOut);
      }
      loopShape.lineTo(halfW, crown);
      loopShape.closePath();
      const loopEye = new THREE.Path();
      loopEye.absarc(0, 0, rIn, 0, Math.PI * 2, true);
      loopShape.holes.push(loopEye);

      const loopGeo = new THREE.ExtrudeGeometry(loopShape, {
        depth: strapW,
        bevelEnabled: false,
      });
      loopGeo.rotateY(Math.PI * 0.5);
      loopGeo.translate(neckX - strapW * 0.5, 0, 0); // centre the 28 mm band on the neck, don't start it there
      const strapLoop = new THREE.Mesh(loopGeo, this.cobaltWebbingMat);
      strapLoop.rotation.z = cfg.tiltZ;
      unit.add(strapLoop);

      //  Flat strap rising from the crown, sewn to it and hanging plumb to the ceiling. The crown is a
      //  point in the BODY frame, so it is carried through the body's tilt before the strap is placed —
      //  put at the untilted crown, the tilted unit's strap stood off the webbing and ran straight
      //  through the barrel's upper flank.
      const crownPoint = new THREE.Vector2(neckX, crown).rotateAround(new THREE.Vector2(0, 0), cfg.tiltZ);
      const vertStrap = new THREE.Mesh(
        new THREE.BoxGeometry(strapW, cfg.strapDrop - crownPoint.y, strapT * 1.4),
        this.cobaltWebbingMat
      );
      vertStrap.position.set(crownPoint.x, (cfg.strapDrop + crownPoint.y) * 0.5, 0);
      unit.add(vertStrap);

      //  Sinuous thin white insulated power cord rising beside the cobalt strap.
      //
      //  It leaves through a brass gland in the rear counterweight and climbs in its own clear channel
      //  outboard of the webbing (x = 0.070, against the strap column at x = 0.020 and the barrel at
      //  x = -0.111..-0.045). Anchored on the puck's own frame first, so tilting carries the gland with it.
      const gland = new THREE.Mesh(
        new THREE.CylinderGeometry(0.006, 0.006, 0.012, 12),
        this.brassFerruleMat
      );
      gland.rotation.z = Math.PI * 0.5;
      gland.position.set(0.058, 0.0, 0);
      bodyPivot.add(gland);

      const glandMouth = new THREE.Vector3(0.064, 0.010, 0.0).applyAxisAngle(
        new THREE.Vector3(0, 0, 1),
        cfg.tiltZ
      );
      const whiteCurve = new THREE.CatmullRomCurve3([
        glandMouth,
        new THREE.Vector3(0.070, 0.075, 0.010),
        new THREE.Vector3(0.072, 0.32, 0.008),
        new THREE.Vector3(0.070, 0.042 + cfg.strapDrop, 0.004),
      ]);
      const whiteCord = new THREE.Mesh(
        new THREE.TubeGeometry(whiteCurve, 36, 0.0024, 10, false),
        this.whiteCordMat
      );
      unit.add(whiteCord);

      group.add(unit);
    }
  }

  // ===========================================================================
  // #10 — MATTE-BLACK BENT FLAT-BAR STIRRUP & BRAIDED CORD SPOTLIGHT (923b05)
  // ===========================================================================
  private buildFlatBarStirrupSpotlight(
    group: THREE.Group,
    dropLen: number,
    makeEmit: (a: number, e: number, i: number, r?: number, ex?: Partial<THREE.MeshStandardMaterialParameters>) => THREE.MeshStandardMaterial
  ): void {
    const barW = 0.019;
    const barT = 0.0038;

    // 1. Continuous bent flat-steel J-stirrup bracket (top cord tab -> vertical spine -> bottom cradle)
    //
    //    The strap is a BAND following the bend line, not the loop the bend line bounds. Traced as one
    //    closed outline — out along the top, down the spine, back along the cradle, then straight back up to
    //    the start — the shape encloses the whole 68 x 279 mm mouth and the "stirrup" is a solid slab:
    //    every part of the fitting hangs inside it, so the cup, the grommet and the slack cord all pass
    //    through solid steel. Offset the bend line by half the strap thickness in both directions and it is
    //    a strap again, with the opening it is meant to have.
    const bracketPts = [
      new THREE.Vector2(-0.018, 0.165),
      new THREE.Vector2(0.056, 0.165),
      new THREE.Vector2(0.064, 0.157),
      new THREE.Vector2(0.064, -0.105),
      new THREE.Vector2(0.056, -0.114),
      new THREE.Vector2(-0.012, -0.114),
    ];
    const s = new THREE.Shape();
    const outward: THREE.Vector2[] = [];
    const inward: THREE.Vector2[] = [];
    const half = barT * 0.5;
    for (let i = 0; i < bracketPts.length; i++) {
      // Mitre the offset at each vertex, the way a folded strap is actually bent.
      const prev = bracketPts[(i - 1 + bracketPts.length) % bracketPts.length];
      const next = bracketPts[(i + 1) % bracketPts.length];
      const dirIn = new THREE.Vector2().subVectors(bracketPts[i], prev).normalize();
      const dirOut = new THREE.Vector2().subVectors(next, bracketPts[i]).normalize();
      const normalIn = new THREE.Vector2(-dirIn.y, dirIn.x);
      const normalOut = new THREE.Vector2(-dirOut.y, dirOut.x);
      const mitre = new THREE.Vector2().addVectors(normalIn, normalOut).normalize();
      const scale = half / Math.max(0.35, Math.abs(mitre.dot(normalOut)));
      outward.push(new THREE.Vector2().addScaledVector(bracketPts[i], 1).addScaledVector(mitre, scale));
      inward.push(new THREE.Vector2().addScaledVector(bracketPts[i], 1).addScaledVector(mitre, -scale));
    }
    s.moveTo(outward[0].x, outward[0].y);
    for (let i = 1; i < outward.length; i++) s.lineTo(outward[i].x, outward[i].y);
    for (let i = inward.length - 1; i >= 0; i--) s.lineTo(inward[i].x, inward[i].y);
    s.closePath();

    const bracketGeo = new THREE.ExtrudeGeometry(s, {
      depth: barW,
      bevelEnabled: true,
      bevelThickness: 0.0007,
      bevelSize: 0.0007,
      bevelSegments: 2,
    });
    bracketGeo.translate(0, 0, -barW * 0.5);
    const bracket = new THREE.Mesh(bracketGeo, this.matteBlackAnodizedMat);
    group.add(bracket);

    //  Top cord-pass strain grommet in the top horizontal tab. A grommet is a collar seated in the metal
    //  with a lip proud of each face — 3.8 mm of strap plus its lips, not a 12 mm barrel standing in it.
    const topGrommet = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0068, 0.0068, barT + 0.0032, 16),
      this.satinCharcoalMat
    );
    topGrommet.position.set(0.002, 0.165, 0);
    group.add(topGrommet);

    // 2. Tilted 28° Flanged Matte-Black Cylindrical Spotlight Cup + Recessed Frosted COB Lens
    //  The can sits IN the cradle, not through it. Hung from -0.072 its 78 mm shell reached y = -0.129,
    //  a full 24 mm below the strap's own bottom face, so the lower half of the cup passed through the
    //  steel it is supposed to be carried by. Raised until the shell rests on the cradle's inner face.
    const canPivot = new THREE.Group();
    canPivot.position.set(-0.018, -0.046, 0);
    canPivot.rotation.z = -0.5; // Aimed down-left as in photo #10

    const cupR = 0.039;
    const cupH = 0.088;
    const cupShell = new THREE.Mesh(
      new THREE.CylinderGeometry(cupR, cupR, cupH, 32, 1, true),
      this.matteBlackAnodizedMat
    );
    canPivot.add(cupShell);

    // Stepped wider rear flange collar (signature silhouette in photo #10!)
    const rearFlange = new THREE.Mesh(
      new THREE.CylinderGeometry(cupR + 0.0065, cupR + 0.0065, 0.014, 32),
      this.matteBlackAnodizedMat
    );
    rearFlange.position.y = cupH * 0.5 - 0.005;
    canPivot.add(rearFlange);

    // Front trim ring + recessed frosted COB disc
    const frontRing = new THREE.Mesh(
      new THREE.RingGeometry(cupR * 0.72, cupR, 32),
      this.matteBlackAnodizedMat
    );
    frontRing.rotation.x = Math.PI * 0.5;
    frontRing.position.y = -cupH * 0.5;
    canPivot.add(frontRing);

    const innerRim = new THREE.Mesh(
      new THREE.CylinderGeometry(cupR * 0.74, cupR * 0.74, 0.018, 28, 1, true),
      new THREE.MeshStandardMaterial({ color: 0x111215, roughness: 0.55, side: THREE.BackSide })
    );
    innerRim.position.y = -cupH * 0.5 + 0.009;
    canPivot.add(innerRim);

    const cobLens = new THREE.Mesh(
      new THREE.CircleGeometry(cupR * 0.73, 32),
      makeEmit(0xfffaf0, 0xffe2b4, 3.1, 0.2)
    );
    cobLens.rotation.x = Math.PI * 0.5;
    cobLens.position.y = -cupH * 0.5 + 0.016;
    canPivot.add(cobLens);

    // Rear cord entry bushing
    const rearGrommet = new THREE.Mesh(
      new THREE.CylinderGeometry(0.006, 0.007, 0.012, 16),
      this.satinCharcoalMat
    );
    rearGrommet.position.y = cupH * 0.5 + 0.005;
    canPivot.add(rearGrommet);

    group.add(canPivot);

    // 3. Taut ceiling braided cord + realistic S-curved slack loop inside the open bracket!
    const upperCord = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0038, 0.0038, dropLen, 12),
      this.braidedBlackCordMat
    );
    upperCord.position.set(0.002, 0.165 + dropLen * 0.5, 0);
    group.add(upperCord);

    // The slack loop lives INSIDE the stirrup, clear of the strap it hangs in. At z = 0.008 it grazed the
    // strap's inner face (which sits at 0.0077) and was drawn through it over the whole of the loop's belly.
    //  The cord lands on the rear flange's face, derived from the can's own pivot — it was still written
    //  against the old, 26 mm lower cup and finished inside the flange instead of on it.
    const canAxis = new THREE.Vector2(Math.sin(0.5), Math.cos(0.5));
    const flangeRearY = cupH * 0.5 - 0.005 + 0.007; // rear face of the collar
    const cupRear = new THREE.Vector2(
      canPivot.position.x + canAxis.x * flangeRearY,
      canPivot.position.y + canAxis.y * flangeRearY
    );
    //  Enter the fitting along the can's own axis, as a cable gland does. Diving at it from the side left
    //  the cord lying in the flange.
    const alongAxis = (d: number) => new THREE.Vector3(cupRear.x + canAxis.x * d, cupRear.y + canAxis.y * d, 0);
    const slackCurve = new THREE.CatmullRomCurve3([
      //  Starts above the tab so the cord is seen to come down THROUGH the grommet, not to stop short of it.
      new THREE.Vector3(0.002, 0.172, 0),
      new THREE.Vector3(0.010, 0.100, 0.0025),
      new THREE.Vector3(0.022, 0.045, 0.004),
      alongAxis(0.030),
      alongAxis(0.0012),
    ]);
    const slackCord = new THREE.Mesh(
      new THREE.TubeGeometry(slackCurve, 40, 0.0039, 12, false),
      this.braidedBlackCordMat
    );
    group.add(slackCord);
  }

  // ===========================================================================
  // #11 — RECESSED GEOMETRIC INTERSECTING-TRIANGLE CEILING MATRIX (3abae1)
  // ===========================================================================
  private buildGeometricTriangleCeilingMatrix(
    group: THREE.Group,
    makeEmit: (a: number, e: number, i: number, r?: number, ex?: Partial<THREE.MeshStandardMaterialParameters>) => THREE.MeshStandardMaterial
  ): void {
    const w = 2.24;
    const d = 1.48;

    // Architectural matte-black recessed ceiling plenum deck + perimeter trim frame
    const ceilingDeck = new THREE.Mesh(
      new THREE.BoxGeometry(w, 0.036, d),
      new THREE.MeshStandardMaterial({ color: 0x121418, roughness: 0.72, metalness: 0.25 })
    );
    ceilingDeck.position.y = 0.14;
    group.add(ceilingDeck);

    const stripMat = makeEmit(0xffffff, 0xf0f6ff, 3.15, 0.16);

    const addLinearChannel = (x1: number, z1: number, x2: number, z2: number) => {
      const dx = x2 - x1;
      const dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      const yaw = Math.atan2(dx, dz);

      const chan = new THREE.Group();
      chan.position.set((x1 + x2) * 0.5, 0.121, (z1 + z2) * 0.5);
      chan.rotation.y = yaw;

      const bezel = new THREE.Mesh(
        new THREE.BoxGeometry(0.034, 0.018, len + 0.012),
        this.satinCharcoalMat
      );
      chan.add(bezel);

      const lens = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.008, len + 0.006), stripMat);
      lens.position.y = -0.007;
      chan.add(lens);

      group.add(chan);
    };

    // Interlocking giant triangles, chevrons, diamonds & X-crossing diagonals (photo #11)
    const segments: Array<[number, number, number, number]> = [
      // Outer framing chevrons & long longitudinal spines
      [-1.02, -0.64, 1.02, -0.64],
      [-1.02, 0.64, 1.02, 0.64],
      // Giant intersecting X-triangles
      [-1.02, -0.64, 0.18, 0.64],
      [-1.02, 0.64, 0.18, -0.64],
      [-0.18, -0.64, 1.02, 0.64],
      [-0.18, 0.64, 1.02, -0.64],
      // Nested acute inner triangles & cross-ties
      [-1.02, -0.64, -1.02, 0.64],
      [1.02, -0.64, 1.02, 0.64],
      [-0.42, -0.64, -0.42, 0.64],
      [0.42, -0.64, 0.42, 0.64],
      [-1.02, 0.0, 0.42, -0.64],
      [-1.02, 0.0, 0.42, 0.64],
      [1.02, 0.0, -0.42, -0.64],
      [1.02, 0.0, -0.42, 0.64],
    ];

    for (const [x1, z1, x2, z2] of segments) {
      addLinearChannel(x1, z1, x2, z2);
    }
  }

  // ===========================================================================
  // #12 — SUSPENDED HEXAGONAL HONEYCOMB Y-HUB LED GRID (57c98a)
  // ===========================================================================
  private buildHexagonalHoneycombLedGrid(
    group: THREE.Group,
    dropLen: number,
    makeEmit: (a: number, e: number, i: number, r?: number, ex?: Partial<THREE.MeshStandardMaterialParameters>) => THREE.MeshStandardMaterial
  ): void {
    const R = 0.34; // Hexagon side length
    const hexCenters: Array<[number, number]> = [
      [0, 0],
      [R * 1.5, R * Math.sqrt(3) * 0.5],
      [R * 1.5, -R * Math.sqrt(3) * 0.5],
      [-R * 1.5, R * Math.sqrt(3) * 0.5],
      [-R * 1.5, -R * Math.sqrt(3) * 0.5],
    ];

    const edgeMap = new Map<string, [number, number, number, number]>();
    const vertexMap = new Map<string, [number, number]>();
    const snapKey = (x: number, z: number) => `${Math.round(x * 200)}_${Math.round(z * 200)}`;

    for (const [cx, cz] of hexCenters) {
      const pts: Array<[number, number]> = [];
      for (let k = 0; k < 6; k++) {
        const ang = (k / 6) * Math.PI * 2;
        const vx = cx + Math.cos(ang) * R;
        const vz = cz + Math.sin(ang) * R;
        pts.push([vx, vz]);
        vertexMap.set(snapKey(vx, vz), [vx, vz]);
      }
      for (let k = 0; k < 6; k++) {
        const [x1, z1] = pts[k];
        const [x2, z2] = pts[(k + 1) % 6];
        const k1 = snapKey(x1, z1);
        const k2 = snapKey(x2, z2);
        const ek = k1 < k2 ? `${k1}|${k2}` : `${k2}|${k1}`;
        if (!edgeMap.has(ek)) edgeMap.set(ek, [x1, z1, x2, z2]);
      }
    }

    // Also add 4 open 120° spur branches extending outward like photo #12!
    for (const [sx, sz, ang] of [
      [R, 0, 0],
      [-R, 0, Math.PI],
      [R * 1.5 + R * 0.5, R * Math.sqrt(3), Math.PI / 3],
      [-R * 1.5 - R * 0.5, -R * Math.sqrt(3), -Math.PI * (2 / 3)],
    ]) {
      const ex = sx + Math.cos(ang) * R * 0.72;
      const ez = sz + Math.sin(ang) * R * 0.72;
      edgeMap.set(`spur_${sx}_${sz}`, [sx, sz, ex, ez]);
    }

    const diffuserMat = makeEmit(0xffffff, 0xf3f8ff, 2.8, 0.18);

    for (const [, [x1, z1, x2, z2]] of edgeMap) {
      const dx = x2 - x1;
      const dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      const yaw = Math.atan2(dx, dz);

      const seg = new THREE.Group();
      seg.position.set((x1 + x2) * 0.5, 0, (z1 + z2) * 0.5);
      seg.rotation.y = yaw;

      // Matte-black upper heatsink spine + glowing white lower/side frosted diffuser bar
      const topSpine = new THREE.Mesh(
        new THREE.BoxGeometry(0.026, 0.012, len - 0.016),
        this.matteBlackAnodizedMat
      );
      topSpine.position.y = 0.016;
      seg.add(topSpine);

      const glowBar = new THREE.Mesh(
        new THREE.BoxGeometry(0.025, 0.026, len - 0.016),
        diffuserMat
      );
      glowBar.position.y = -0.003;
      seg.add(glowBar);

      group.add(seg);
    }

    // 120° Y-connector vertex hubs + selective aircraft wire drops
    let vIdx = 0;
    for (const [, [vx, vz]] of vertexMap) {
      const hubTop = new THREE.Mesh(
        new THREE.CylinderGeometry(0.019, 0.019, 0.013, 6),
        this.matteBlackAnodizedMat
      );
      hubTop.position.set(vx, 0.016, vz);
      group.add(hubTop);

      const hubGlow = new THREE.Mesh(
        new THREE.CylinderGeometry(0.018, 0.018, 0.026, 6),
        diffuserMat
      );
      hubGlow.position.set(vx, -0.003, vz);
      group.add(hubGlow);

      if (vIdx % 3 === 0) {
        this.addCableWithBarrelGripper(group, vx, 0.028, vz, dropLen);
      }
      vIdx++;
    }
  }

  // ===========================================================================
  // #13 — TRACK-MOUNTED COB SPOTLIGHT WITH 60-30-0-30 COLLAR & WAFFLE CONE (3d90cd)
  // ===========================================================================
  private buildTrackMountedCobSpotlight(
    group: THREE.Group,
    makeEmit: (a: number, e: number, i: number, r?: number, ex?: Partial<THREE.MeshStandardMaterialParameters>) => THREE.MeshStandardMaterial
  ): void {
    const trackLen = 0.56;

    // 1. Extruded Matte-Black Ceiling H-Track Rail with internal slot & copper bus strips
    const trackShape = new THREE.Shape();
    trackShape.moveTo(-0.019, 0.255);
    trackShape.lineTo(0.019, 0.255);
    trackShape.lineTo(0.019, 0.214);
    trackShape.lineTo(0.009, 0.214);
    trackShape.lineTo(0.009, 0.224);
    trackShape.lineTo(0.014, 0.224);
    trackShape.lineTo(0.014, 0.248);
    trackShape.lineTo(-0.014, 0.248);
    trackShape.lineTo(-0.014, 0.224);
    trackShape.lineTo(-0.009, 0.224);
    trackShape.lineTo(-0.009, 0.214);
    trackShape.lineTo(-0.019, 0.214);
    trackShape.closePath();

    const trackGeo = new THREE.ExtrudeGeometry(trackShape, {
      depth: trackLen,
      bevelEnabled: false,
    });
    trackGeo.rotateY(Math.PI * 0.5);
    trackGeo.translate(-trackLen * 0.5, 0, 0);
    const trackRail = new THREE.Mesh(trackGeo, this.matteBlackAnodizedMat);
    group.add(trackRail);

    // Internal copper busbars visible inside track channel
    for (const zBus of [-0.0125, 0.0125]) {
      const bus = new THREE.Mesh(
        new THREE.BoxGeometry(trackLen - 0.01, 0.004, 0.002),
        this.copperBusMat
      );
      bus.position.set(0, 0.236, zBus);
      group.add(bus);
    }

    // Track end caps
    for (const xCap of [-trackLen * 0.5, trackLen * 0.5]) {
      const cap = new THREE.Mesh(
        new THREE.BoxGeometry(0.006, 0.043, 0.039),
        this.satinCharcoalMat
      );
      cap.position.set(xCap, 0.2345, 0);
      group.add(cap);
    }

    // 2. Rectangular Track Driver Box with Printed White Technical Silkscreen
    const driverBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.168, 0.042, 0.038),
      this.matteBlackAnodizedMat
    );
    driverBox.position.set(0.015, 0.191, 0);
    group.add(driverBox);

    const specPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(0.148, 0.032),
      new THREE.MeshStandardMaterial({
        map: this.driverSpecMap,
        roughness: 0.42,
        metalness: 0.35,
      })
    );
    specPlane.position.set(0.015, 0.191, 0.0194);
    group.add(specPlane);

    // Track cam-lock lever tab
    const lockTab = new THREE.Mesh(
      new THREE.BoxGeometry(0.022, 0.012, 0.044),
      this.satinCharcoalMat
    );
    lockTab.position.set(-0.052, 0.208, 0);
    group.add(lockTab);

    // 3. Graduated Rotary Swivel Collar ('60 | 30 | 0 | 30' white tick-mark ring!)
    const collarMat = new THREE.MeshStandardMaterial({
      map: this.degreeCollarMap,
      roughness: 0.38,
      metalness: 0.58,
    });
    const degreeCollar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0175, 0.0175, 0.03, 32),
      collarMat
    );
    degreeCollar.position.set(-0.01, 0.155, 0);
    degreeCollar.rotation.y = -0.35;
    group.add(degreeCollar);

    // 4. Offset Rectangular Side Yoke Arm + Pivot Hinge Disc
    const yokeBridge = new THREE.Mesh(
      new THREE.BoxGeometry(0.028, 0.014, 0.074),
      this.matteBlackAnodizedMat
    );
    yokeBridge.position.set(-0.01, 0.134, -0.028);
    group.add(yokeBridge);

    const yokeArm = new THREE.Mesh(
      new THREE.BoxGeometry(0.028, 0.152, 0.012),
      this.matteBlackAnodizedMat
    );
    yokeArm.position.set(-0.01, 0.062, -0.062);
    group.add(yokeArm);

    const hingeDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.016, 0.016, 24),
      this.satinCharcoalMat
    );
    hingeDisc.rotation.x = Math.PI * 0.5;
    hingeDisc.position.set(-0.01, -0.004, -0.062);
    group.add(hingeDisc);

    // 5. Tilted Matte-Black Cylindrical Spotlight Can + Specular Faceted Waffle Reflector + Yellow COB Die!
    const spotPivot = new THREE.Group();
    spotPivot.position.set(-0.01, -0.004, 0);
    spotPivot.rotation.order = 'YXZ';
    spotPivot.rotation.z = 0.56;
    spotPivot.rotation.y = -0.5; // Aims front waffle reflector & yellow COB die directly into front-right hero view!

    const canR = 0.054;
    const canH = 0.168;

    // Outer matte-black cylinder + solid rear heatsink cap
    const outerCan = new THREE.Mesh(
      new THREE.CylinderGeometry(canR, canR, canH, 40, 1, true),
      this.matteBlackAnodizedMat
    );
    spotPivot.add(outerCan);

    const rearCap = new THREE.Mesh(
      new THREE.CylinderGeometry(canR, canR * 0.96, 0.016, 40),
      this.matteBlackAnodizedMat
    );
    rearCap.position.y = canH * 0.5 + 0.006;
    spotPivot.add(rearCap);

    // Front anti-glare matte-black baffle sleeve
    const frontRim = new THREE.Mesh(
      new THREE.RingGeometry(canR * 0.84, canR, 40),
      this.matteBlackAnodizedMat
    );
    frontRim.rotation.x = Math.PI * 0.5;
    frontRim.position.y = -canH * 0.5;
    spotPivot.add(frontRim);

    const blackSnoot = new THREE.Mesh(
      new THREE.CylinderGeometry(canR * 0.85, canR * 0.85, 0.036, 40, 1, true),
      new THREE.MeshStandardMaterial({ color: 0x0e1014, roughness: 0.6, side: THREE.BackSide })
    );
    blackSnoot.position.y = -canH * 0.5 + 0.018;
    spotPivot.add(blackSnoot);

    // Multi-faceted specular aluminum parabolic waffle reflector cone (LatheGeometry with 24 radial facets!)
    const reflPts: THREE.Vector2[] = [];
    for (let i = 0; i <= 8; i++) {
      const u = i / 8;
      const r = THREE.MathUtils.lerp(0.016, canR * 0.845, Math.pow(u, 0.76));
      const y = THREE.MathUtils.lerp(-0.006, -canH * 0.5 + 0.035, u);
      reflPts.push(new THREE.Vector2(r, y));
    }
    const reflGeo = new THREE.LatheGeometry(reflPts, 28);
    const reflector = new THREE.Mesh(reflGeo, this.facetedMirrorMat);
    spotPivot.add(reflector);

    // Square white ceramic COB substrate + warm-yellow circular COB phosphor LED die at reflector apex!
    const cobHolder = new THREE.Mesh(
      new THREE.BoxGeometry(0.026, 0.004, 0.026),
      new THREE.MeshStandardMaterial({ color: 0xf4f5f8, roughness: 0.35 })
    );
    cobHolder.position.y = -0.004;
    spotPivot.add(cobHolder);

    const cobDieMat = makeEmit(0xffcf40, 0xffd046, 3.4, 0.22, {
      map: this.cobChipMap,
    });
    const cobDie = new THREE.Mesh(new THREE.CircleGeometry(0.013, 28), cobDieMat);
    cobDie.rotation.x = Math.PI * 0.5;
    cobDie.position.y = -0.0065;
    spotPivot.add(cobDie);

    // Clear protective optical glass lens recessed inside snoot
    const clearLens = new THREE.Mesh(
      new THREE.CircleGeometry(canR * 0.84, 32),
      this.clearLensGlassMat
    );
    clearLens.rotation.x = Math.PI * 0.5;
    clearLens.position.y = -canH * 0.5 + 0.032;
    spotPivot.add(clearLens);

    group.add(spotPivot);
  }

  // ===========================================================================
  // #14 — EXPOSED GALVANIZED U-STIRRUP INDUSTRIAL DOWNLIGHT (d956b0)
  // ===========================================================================
  private buildGalvanizedStirrupDownlight(
    group: THREE.Group,
    dropLen: number,
    makeEmit: (a: number, e: number, i: number, r?: number, ex?: Partial<THREE.MeshStandardMaterialParameters>) => THREE.MeshStandardMaterial
  ): void {
    const uHalfW = 0.098;
    const uTopY = 0.145;
    const uBotY = -0.068;
    const sheetT = 0.0036;
    const strapDepth = 0.044;

    // 1. M10 Threaded Ceiling Drop-Rod + 6-Sided Hex Nuts + Washer + Black Nylon Zip-Tie!
    const rodLen = Math.max(0.32, dropLen * 0.55);
    const threadedRod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0065, 0.0065, rodLen, 20),
      this.threadedSteelMat
    );
    threadedRod.position.set(0, uTopY + rodLen * 0.5 - 0.015, 0);
    group.add(threadedRod);

    for (const yNut of [uTopY + 0.006, uTopY - 0.011, uTopY + rodLen * 0.65]) {
      const washer = new THREE.Mesh(
        new THREE.CylinderGeometry(0.016, 0.016, 0.0025, 24),
        this.galvanizedSteelMat
      );
      washer.position.set(0, yNut - 0.005, 0);
      group.add(washer);

      const hexNut = new THREE.Mesh(
        new THREE.CylinderGeometry(0.012, 0.012, 0.009, 6),
        this.polishedChromeMat
      );
      hexNut.position.set(0, yNut, 0);
      group.add(hexNut);
    }

    // Black nylon zip-tie strapping the twin grey power leads onto the threaded rod!
    const zipY = uTopY + 0.135;
    const zipBand = new THREE.Mesh(
      new THREE.TorusGeometry(0.0125, 0.0022, 8, 24),
      this.matteBlackAnodizedMat
    );
    zipBand.rotation.x = Math.PI * 0.5;
    zipBand.position.set(0.004, zipY, 0.003);
    group.add(zipBand);

    const zipPawl = new THREE.Mesh(
      new THREE.BoxGeometry(0.0065, 0.0065, 0.007),
      this.matteBlackAnodizedMat
    );
    zipPawl.position.set(0.015, zipY, 0.005);
    group.add(zipPawl);

    // 2. Bent Spangled Galvanized Steel U-Stirrup Frame
    const stirrupShape = new THREE.Shape();
    stirrupShape.moveTo(-uHalfW - sheetT, uBotY);
    stirrupShape.lineTo(-uHalfW - sheetT, uTopY);
    stirrupShape.lineTo(uHalfW + sheetT, uTopY);
    stirrupShape.lineTo(uHalfW + sheetT, uBotY);
    stirrupShape.lineTo(uHalfW, uBotY);
    stirrupShape.lineTo(uHalfW, uTopY - sheetT);
    stirrupShape.lineTo(-uHalfW, uTopY - sheetT);
    stirrupShape.lineTo(-uHalfW, uBotY);
    stirrupShape.closePath();

    const stirrupGeo = new THREE.ExtrudeGeometry(stirrupShape, {
      depth: strapDepth,
      bevelEnabled: true,
      bevelThickness: 0.0007,
      bevelSize: 0.0007,
      bevelSegments: 2,
    });
    stirrupGeo.translate(0, 0, -strapDepth * 0.5);
    const stirrup = new THREE.Mesh(stirrupGeo, this.galvanizedSteelMat);
    group.add(stirrup);

    // Stamped side knockout slots & butterfly spring-clip assemblies on left/right stirrup legs
    for (const sign of [-1, 1]) {
      const slotDark = new THREE.Mesh(
        new THREE.BoxGeometry(0.005, 0.068, 0.014),
        this.matteBlackAnodizedMat
      );
      slotDark.position.set(sign * (uHalfW + sheetT * 0.5), 0.045, 0);
      group.add(slotDark);

      // Galvanized spring-clip mounting ear + coiled steel wire torsion spring
      const clipBracket = new THREE.Mesh(
        new THREE.BoxGeometry(0.028, 0.036, 0.026),
        this.galvanizedSteelMat
      );
      clipBracket.position.set(sign * (uHalfW + 0.016), -0.042, 0);
      clipBracket.rotation.z = -sign * 0.34;
      group.add(clipBracket);

      const springCoil = new THREE.Mesh(
        new THREE.CylinderGeometry(0.007, 0.007, 0.028, 14),
        this.polishedChromeMat
      );
      springCoil.rotation.x = Math.PI * 0.5;
      springCoil.position.set(sign * (uHalfW + 0.022), -0.052, 0);
      group.add(springCoil);
    }

    // 3. Top Rectangular Sheet-Metal LED Driver Box with Printed Japanese/Spec Nameplate + Twin Grey Leads
    const driverBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.118, 0.038, 0.064),
      this.galvanizedSteelMat
    );
    driverBox.position.set(0.014, uTopY + 0.019, 0.014);
    group.add(driverBox);

    const nameplate = new THREE.Mesh(
      new THREE.PlaneGeometry(0.098, 0.028),
      new THREE.MeshStandardMaterial({
        map: this.ballastNameplateMap,
        roughness: 0.4,
        metalness: 0.25,
      })
    );
    nameplate.position.set(0.014, uTopY + 0.019, 0.0465);
    group.add(nameplate);

    // Twin curved grey PVC-insulated power leads bundled to rod & entering driver box
    for (let k = 0; k < 2; k++) {
      const off = k === 0 ? -0.004 : 0.005;
      const leadCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.008 + off, uTopY + rodLen, 0.004 + off * 0.5),
        new THREE.Vector3(0.009 + off, zipY, 0.006),
        new THREE.Vector3(0.038 + off * 2.5, uTopY + 0.072, 0.016 + off),
        new THREE.Vector3(0.042 + k * 0.018, uTopY + 0.038, 0.018),
      ]);
      const lead = new THREE.Mesh(
        new THREE.TubeGeometry(leadCurve, 28, 0.0036, 10, false),
        this.greyLeadCableMat
      );
      group.add(lead);
    }

    // 4. Stepped Matte-Black Circular Downlight Bezel + Deep Anti-Glare Cone ('SB' sticker!) + Frosted Dome
    const outerFlangeR = 0.132;
    const throatR = 0.056;

    // Upper cylindrical housing inside stirrup
    const canHousing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.094, 0.098, 0.078, 40),
      this.matteBlackAnodizedMat
    );
    canHousing.position.y = -0.046;
    group.add(canHousing);

    // Wide stepped circular ceiling bezel trim
    const trimFlange = new THREE.Mesh(
      new THREE.CylinderGeometry(outerFlangeR, outerFlangeR, 0.011, 48, 1, true),
      this.matteBlackAnodizedMat
    );
    trimFlange.position.y = -0.095;
    group.add(trimFlange);

    const trimRing = new THREE.Mesh(
      new THREE.RingGeometry(0.104, outerFlangeR, 48),
      this.matteBlackAnodizedMat
    );
    trimRing.rotation.x = Math.PI * 0.5;
    trimRing.position.y = -0.1005;
    group.add(trimRing);

    const trimTopRing = new THREE.Mesh(
      new THREE.RingGeometry(0.094, outerFlangeR, 48),
      this.matteBlackAnodizedMat
    );
    trimTopRing.rotation.x = -Math.PI * 0.5;
    trimTopRing.position.y = -0.0895;
    group.add(trimTopRing);

    // Deep matte-black conical anti-glare baffle
    const baffleCone = new THREE.Mesh(
      new THREE.CylinderGeometry(throatR, 0.105, 0.068, 48, 1, true),
      new THREE.MeshStandardMaterial({
        color: 0x15171b,
        roughness: 0.48,
        metalness: 0.45,
        side: THREE.DoubleSide,
      })
    );
    baffleCone.position.y = -0.066;
    group.add(baffleCone);

    // Authentic 'SB' inspection decal adhered inside the conical baffle wall (facing front camera!)
    const sbPatch = new THREE.Mesh(
      new THREE.CylinderGeometry(
        0.078,
        0.086,
        0.016,
        16,
        1,
        true,
        Math.PI - 0.16,
        0.32
      ),
      new THREE.MeshStandardMaterial({
        map: this.sbStickerMap,
        roughness: 0.35,
        side: THREE.BackSide,
      })
    );
    sbPatch.position.y = -0.068;
    group.add(sbPatch);

    // Recessed glowing frosted hemispherical dome emitter
    const domeEmitter = new THREE.Mesh(
      new THREE.SphereGeometry(throatR * 0.96, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.55),
      makeEmit(0xfffaf0, 0xffe4b8, 2.95, 0.22)
    );
    domeEmitter.rotation.x = Math.PI;
    domeEmitter.position.y = -0.031;
    group.add(domeEmitter);
  }

  // ===========================================================================
  // #15 — SPUN-METAL RLM INDUSTRIAL BARN DOME PENDANT (b69ecb)
  // ===========================================================================
  private buildSpunRlmBarnDomePendant(
    group: THREE.Group,
    dropLen: number,
    makeEmit: (a: number, e: number, i: number, r?: number, ex?: Partial<THREE.MeshStandardMaterialParameters>) => THREE.MeshStandardMaterial
  ): void {
    const stemLen = Math.max(0.28, dropLen * 0.52);
    const canopyY = 0.15 + stemLen;

    // 1. Stepped Circular Matte-Black Ceiling Canopy Rose + 2 Silver Mounting Screws!
    const canopy = new THREE.Mesh(
      new THREE.CylinderGeometry(0.064, 0.066, 0.022, 36),
      this.matteBlackAnodizedMat
    );
    canopy.position.y = canopyY;
    group.add(canopy);

    for (const xScrew of [-0.044, 0.044]) {
      const screw = new THREE.Mesh(
        new THREE.SphereGeometry(0.0052, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
        this.polishedChromeMat
      );
      screw.rotation.x = Math.PI;
      screw.position.set(xScrew, canopyY - 0.011, 0.014);
      group.add(screw);
    }

    // 2. Rigid Matte-Black Conduit Stem Rod
    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0085, 0.0085, stemLen, 20),
      this.matteBlackAnodizedMat
    );
    stem.position.y = 0.15 + stemLen * 0.5;
    group.add(stem);

    // 3. Lathe-Turned Triple-Stepped Bell Socket Neck + Spun Barn Dome Shade (LatheGeometry!)
    const outerDomePts: THREE.Vector2[] = [
      new THREE.Vector2(0.009, 0.155),
      new THREE.Vector2(0.021, 0.151),
      new THREE.Vector2(0.021, 0.136),
      new THREE.Vector2(0.028, 0.131), // Step 1
      new THREE.Vector2(0.028, 0.116),
      new THREE.Vector2(0.036, 0.109), // Step 2
      new THREE.Vector2(0.036, 0.092),
      new THREE.Vector2(0.048, 0.082), // Step 3 bell flare
      new THREE.Vector2(0.072, 0.068),
      new THREE.Vector2(0.118, 0.044),
      new THREE.Vector2(0.162, 0.006),
      new THREE.Vector2(0.188, -0.042),
      new THREE.Vector2(0.196, -0.072),
    ];
    const outerDomeGeo = new THREE.LatheGeometry(outerDomePts, 48);
    const outerDome = new THREE.Mesh(outerDomeGeo, this.matteBlackAnodizedMat);
    group.add(outerDome);

    // Rolled circular outer rim bead at bottom lip of spun dome
    const rimBead = new THREE.Mesh(
      new THREE.TorusGeometry(0.195, 0.0042, 14, 48),
      this.matteBlackAnodizedMat
    );
    rimBead.rotation.x = Math.PI * 0.5;
    rimBead.position.y = -0.072;
    group.add(rimBead);

    // Separate Warm Cream-Peach Enameled Interior Reflector Shell!
    const innerPts: THREE.Vector2[] = [
      new THREE.Vector2(0.032, 0.082),
      new THREE.Vector2(0.069, 0.064),
      new THREE.Vector2(0.115, 0.04),
      new THREE.Vector2(0.158, 0.003),
      new THREE.Vector2(0.184, -0.043),
      new THREE.Vector2(0.192, -0.071),
    ];
    const creamMat = makeEmit(0xf7dfc0, 0xffcfa0, 0.52, 0.28, {
      side: THREE.BackSide,
    });
    const innerReflector = new THREE.Mesh(new THREE.LatheGeometry(innerPts, 48), creamMat);
    group.add(innerReflector);

    // Recessed warm frosted glass A19/G25 lamp globe inside bell throat
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.036, 28, 20),
      makeEmit(0xfffaf0, 0xffd79e, 3.1, 0.16)
    );
    bulb.position.y = 0.045;
    group.add(bulb);
  }

  // ===========================================================================
  // #16 — WALNUT RECTANGULAR HALO & V-SPREADER PENDANT (a80c0a)
  // ===========================================================================
  private buildWalnutHaloSpreaderPendant(
    group: THREE.Group,
    dropLen: number,
    makeEmit: (a: number, e: number, i: number, r?: number, ex?: Partial<THREE.MeshStandardMaterialParameters>) => THREE.MeshStandardMaterial
  ): void {
    const frameW = 1.46;
    const frameD = 0.58;
    const railH = 0.038;
    const railT = 0.026;

    // 1. Mitered Walnut Outer Rectangular Frame
    const frontBackGeo = new THREE.BoxGeometry(frameW, railH, railT);
    for (const zSign of [-1, 1]) {
      const rail = new THREE.Mesh(frontBackGeo, this.walnutWoodMat);
      rail.position.set(0, 0, zSign * (frameD * 0.5 - railT * 0.5));
      group.add(rail);
    }

    const leftRightGeo = new THREE.BoxGeometry(railT, railH, frameD - railT * 2);
    for (const xSign of [-1, 1]) {
      const rail = new THREE.Mesh(leftRightGeo, this.walnutWoodMat);
      rail.position.set(xSign * (frameW * 0.5 - railT * 0.5), 0, 0);
      group.add(rail);
    }

    // 2. Continuous Inner & Lower Warm-White 3000K Opal LED Diffuser Halo
    const haloMat = makeEmit(0xfffcf5, 0xffe2b4, 2.85, 0.18);
    const dThick = 0.011;
    const inW = frameW - railT * 2;
    const inD = frameD - railT * 2;

    for (const zSign of [-1, 1]) {
      const strip = new THREE.Mesh(
        new THREE.BoxGeometry(inW, railH - 0.005, dThick),
        haloMat
      );
      strip.position.set(0, -0.002, zSign * (inD * 0.5 - dThick * 0.5));
      group.add(strip);
    }
    for (const xSign of [-1, 1]) {
      const strip = new THREE.Mesh(
        new THREE.BoxGeometry(dThick, railH - 0.005, inD - dThick * 2),
        haloMat
      );
      strip.position.set(xSign * (inW * 0.5 - dThick * 0.5), -0.002, 0);
      group.add(strip);
    }

    // 3. Mid-Air Horizontal Walnut Spreader Bar + 4 Diagonal V-Stay Tension Cables + Ceiling Box!
    const spreadY = Math.max(0.28, dropLen * 0.42);
    const ceilY = Math.max(0.56, dropLen * 0.86);
    const spreadHalfX = 0.24;

    const spreaderBar = new THREE.Mesh(
      new THREE.BoxGeometry(spreadHalfX * 2 + 0.05, 0.024, 0.024),
      this.walnutWoodMat
    );
    spreaderBar.position.set(0, spreadY, 0);
    group.add(spreaderBar);

    // Walnut rectangular ceiling canopy box
    const ceilingBox = new THREE.Mesh(
      new THREE.BoxGeometry(spreadHalfX * 2 + 0.12, 0.042, 0.088),
      this.walnutWoodMat
    );
    ceilingBox.position.set(0, ceilY, 0);
    group.add(ceilingBox);

    // Twin vertical drop cables from ceiling box to spreader bar + 4 diagonal V-stays to frame corners!
    for (const xSign of [-1, 1]) {
      const sx = xSign * spreadHalfX;
      const upperCable = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0014, 0.0014, ceilY - spreadY, 8),
        this.steelCableMat
      );
      upperCable.position.set(sx, (ceilY + spreadY) * 0.5, 0);
      group.add(upperCable);

      const ferruleTop = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0048, 0.0048, 0.014, 12),
        this.brassFerruleMat
      );
      ferruleTop.position.set(sx, spreadY + 0.015, 0);
      group.add(ferruleTop);

      for (const zSign of [-1, 1]) {
        const ax = xSign * (frameW * 0.5 - 0.14);
        const ay = railH * 0.5;
        const az = zSign * (frameD * 0.5 - railT * 0.5);

        const pStart = new THREE.Vector3(sx, spreadY - 0.01, zSign * 0.006);
        const pEnd = new THREE.Vector3(ax, ay + 0.006, az);
        const stayLen = pStart.distanceTo(pEnd);
        const stayMid = pStart.clone().add(pEnd).multiplyScalar(0.5);

        const stayCable = new THREE.Mesh(
          new THREE.CylinderGeometry(0.0013, 0.0013, stayLen, 8),
          this.steelCableMat
        );
        stayCable.position.copy(stayMid);
        stayCable.quaternion.setFromUnitVectors(
          new THREE.Vector3(0, 1, 0),
          pEnd.clone().sub(pStart).normalize()
        );
        group.add(stayCable);

        const anchorPost = new THREE.Mesh(
          new THREE.CylinderGeometry(0.0045, 0.0055, 0.013, 12),
          this.brassFerruleMat
        );
        anchorPost.position.set(ax, ay + 0.006, az);
        group.add(anchorPost);
      }
    }
  }

  // ===========================================================================
  // #17 — MICRO-PRISMATIC DUAL-WING EDGE-LIT BLADE PENDANT (0cd352, Hacel-style)
  // ===========================================================================
  private buildPrismaticBladeWingPendant(
    group: THREE.Group,
    dropLen: number,
    makeEmit: (a: number, e: number, i: number, r?: number, ex?: Partial<THREE.MeshStandardMaterialParameters>) => THREE.MeshStandardMaterial
  ): void {
    const spineLen = 1.24;
    const wingLen = 1.18;
    const wingW = 0.215;
    const wingT = 0.007;

    // 1. Tapered Matte-Black Cast-Aluminum Central Spine
    const spineShape = new THREE.Shape();
    spineShape.moveTo(-0.044, -0.006);
    spineShape.lineTo(-0.026, 0.026);
    spineShape.lineTo(0, 0.031);
    spineShape.lineTo(0.026, 0.026);
    spineShape.lineTo(0.044, -0.006);
    spineShape.lineTo(0.036, -0.016);
    spineShape.lineTo(-0.036, -0.016);
    spineShape.closePath();

    const spineGeo = new THREE.ExtrudeGeometry(spineShape, {
      depth: spineLen,
      bevelEnabled: true,
      bevelThickness: 0.002,
      bevelSize: 0.002,
      bevelSegments: 3,
    });
    spineGeo.translate(0, 0, -spineLen * 0.5);
    const spine = new THREE.Mesh(spineGeo, this.matteBlackAnodizedMat);
    group.add(spine);

    // Curved lenticular branded badge end-caps on front & rear ends of the central spine!
    const badgeMat = new THREE.MeshStandardMaterial({
      map: this.lenticularBadgeMap,
      roughness: 0.36,
      metalness: 0.55,
    });
    for (const zSign of [-1, 1]) {
      const cap = new THREE.Mesh(new THREE.PlaneGeometry(0.084, 0.038), badgeMat);
      cap.position.set(0, 0.006, zSign * (spineLen * 0.5 + 0.0028));
      if (zSign < 0) cap.rotation.y = Math.PI;
      group.add(cap);
    }

    // 2. Twin Rounded-Corner Micro-Prismatic Optical Light-Guide Wings!
    const wingOpticalMat = makeEmit(0xf8fbff, 0xeef5ff, 2.35, 0.14, {
      map: this.prismaticWingMap,
      emissiveMap: this.prismaticWingMap,
      alphaMap: this.prismaticWingAlphaMap,
      normalMap: this.prismaticWingNormalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      transparent: true,
      opacity: 0.95,
    });

    for (const xSign of [-1, 1]) {
      const rCorner = 0.038;
      const wShape = new THREE.Shape();
      if (xSign > 0) {
        wShape.moveTo(0, -wingLen * 0.5);
        wShape.lineTo(wingW - rCorner, -wingLen * 0.5);
        wShape.quadraticCurveTo(wingW, -wingLen * 0.5, wingW, -wingLen * 0.5 + rCorner);
        wShape.lineTo(wingW, wingLen * 0.5 - rCorner);
        wShape.quadraticCurveTo(wingW, wingLen * 0.5, wingW - rCorner, wingLen * 0.5);
        wShape.lineTo(0, wingLen * 0.5);
      } else {
        wShape.moveTo(0, -wingLen * 0.5);
        wShape.lineTo(-wingW + rCorner, -wingLen * 0.5);
        wShape.quadraticCurveTo(-wingW, -wingLen * 0.5, -wingW, -wingLen * 0.5 + rCorner);
        wShape.lineTo(-wingW, wingLen * 0.5 - rCorner);
        wShape.quadraticCurveTo(-wingW, wingLen * 0.5, -wingW + rCorner, wingLen * 0.5);
        wShape.lineTo(0, wingLen * 0.5);
      }
      wShape.closePath();

      const wGeo = new THREE.ExtrudeGeometry(wShape, {
        depth: wingT,
        bevelEnabled: true,
        bevelThickness: 0.0014,
        bevelSize: 0.0014,
        bevelSegments: 2,
      });
      wGeo.rotateX(Math.PI * 0.5);
      // Normalize planar UVs so parallel ribs & spine-to-edge optical falloff align cleanly!
      const posAttr = wGeo.attributes.position;
      const uvAttr = wGeo.attributes.uv;
      for (let i = 0; i < posAttr.count; i++) {
        const px = Math.abs(posAttr.getX(i)) / wingW;
        const pz = (posAttr.getZ(i) + wingLen * 0.5) / wingLen;
        uvAttr.setXY(i, THREE.MathUtils.clamp(px, 0, 1), THREE.MathUtils.clamp(pz, 0, 1));
      }
      uvAttr.needsUpdate = true;

      const wingMesh = new THREE.Mesh(wGeo, wingOpticalMat);
      wingMesh.position.set(xSign * 0.034, -0.001, 0);
      group.add(wingMesh);

      // Brilliant spine-edge LED injection seam line
      const ledInjectionLine = new THREE.Mesh(
        new THREE.BoxGeometry(0.006, 0.006, wingLen - 0.01),
        makeEmit(0xffffff, 0xf6faff, 3.6, 0.1)
      );
      ledInjectionLine.position.set(xSign * 0.038, -0.004, 0);
      group.add(ledInjectionLine);
    }

    // Central spine wire grippers + thin stainless suspension cables
    for (const zWire of [-spineLen * 0.34, spineLen * 0.34]) {
      this.addCableWithBarrelGripper(group, 0, 0.038, zWire, dropLen);
    }
  }

  // ===========================================================================
  // SHARED MECHANICAL HARDWARE HELPERS
  // ===========================================================================
  private addCableWithBarrelGripper(
    parent: THREE.Group,
    x: number,
    yGripperCenter: number,
    z: number,
    cableLen: number
  ): void {
    // Two-stage machined barrel cable gripper + side set-screw
    const lowerCollar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0052, 0.0052, 0.016, 16),
      this.polishedChromeMat
    );
    lowerCollar.position.set(x, yGripperCenter - 0.005, z);
    parent.add(lowerCollar);

    const upperNozzle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0032, 0.0048, 0.011, 14),
      this.brushedAluminumMat
    );
    upperNozzle.position.set(x, yGripperCenter + 0.008, z);
    parent.add(upperNozzle);

    const wire = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0011, 0.0011, cableLen, 8),
      this.steelCableMat
    );
    wire.position.set(x, yGripperCenter + 0.012 + cableLen * 0.5, z);
    parent.add(wire);
  }

  private addTriangularStrapYoke(
    parent: THREE.Group,
    xPos: number,
    halfBaseZ: number,
    baseY: number,
    apexY: number,
    strapWidth: number
  ): void {
    const t = 0.0032;
    const rIn = 0.0178;
    const rOut = rIn + t;
    const s = new THREE.Shape();
    // Outer contour wrapping tangentially around left & right lower cylindrical sleeves up to pinched top clevis lug
    s.moveTo(-halfBaseZ, baseY - rOut);
    s.lineTo(halfBaseZ, baseY - rOut);
    s.absarc(halfBaseZ, baseY, rOut, -Math.PI * 0.5, Math.PI * 0.22, false);
    s.lineTo(0.0065, apexY);
    s.lineTo(0.0065, apexY + 0.022);
    s.absarc(0, apexY + 0.022, 0.0065, 0, Math.PI, false);
    s.lineTo(-0.0065, apexY);
    s.absarc(-halfBaseZ, baseY, rOut, Math.PI * 0.78, Math.PI * 1.5, false);
    s.closePath();

    // Inner triangular aperture hugging inner tangent of both sleeves
    const hole = new THREE.Path();
    hole.moveTo(-halfBaseZ, baseY - rIn);
    hole.absarc(-halfBaseZ, baseY, rIn, -Math.PI * 0.5, Math.PI * 0.78, true);
    hole.lineTo(0, apexY - 0.006);
    hole.absarc(halfBaseZ, baseY, rIn, Math.PI * 0.22, -Math.PI * 0.5, true);
    hole.closePath();
    s.holes.push(hole);

    const geo = new THREE.ExtrudeGeometry(s, {
      depth: strapWidth,
      bevelEnabled: true,
      bevelThickness: 0.0006,
      bevelSize: 0.0006,
      bevelSegments: 2,
    });
    geo.rotateY(Math.PI * 0.5);
    geo.translate(xPos - strapWidth * 0.5, 0, 0);
    const yoke = new THREE.Mesh(geo, this.satinCharcoalMat);
    parent.add(yoke);

    // Stainless cross-rivet pin through top pinched clevis lug
    const clevisPin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0034, 0.0034, 0.018, 12),
      this.polishedChromeMat
    );
    clevisPin.rotation.x = Math.PI * 0.5;
    clevisPin.position.set(xPos, apexY + 0.012, 0);
    parent.add(clevisPin);
  }

  // ===========================================================================
  // PROCEDURAL HIGH-RES PBR CANVAS TEXTURE GENERATORS
  // ===========================================================================
  private makeBrushedMetalTexture(isNormal: boolean): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    if (isNormal) {
      ctx.fillStyle = '#8080ff';
      ctx.fillRect(0, 0, 256, 256);
      for (let y = 0; y < 256; y++) {
        const v = 128 + Math.sin(y * 1.9) * 14 + (((y * 73) % 19) - 9);
        ctx.fillStyle = `rgb(128,${v},255)`;
        ctx.fillRect(0, y, 256, 1);
      }
    } else {
      ctx.fillStyle = '#dce1e8';
      ctx.fillRect(0, 0, 256, 256);
      for (let y = 0; y < 256; y++) {
        const lum = 214 + (((y * 97) % 27) - 13);
        ctx.fillStyle = `rgb(${lum},${lum + 3},${lum + 7})`;
        ctx.fillRect(0, y, 256, 1);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 3);
    if (!isNormal) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private makeRawSteelTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#484c54';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i++) {
      const x = (i * 53) % 256;
      const y = (i * 91) % 256;
      const r = 6 + (i % 24);
      const v = 58 + (i % 28);
      ctx.fillStyle = `rgba(${v},${v + 3},${v + 7},0.16)`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private makeGalvanizedSpangleTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#bfc6d0';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 240; i++) {
      const cx = (i * 67) % 256;
      const cy = (i * 113) % 256;
      const lum = 168 + (i % 66);
      ctx.fillStyle = `rgba(${lum},${lum + 4},${lum + 10},0.55)`;
      ctx.beginPath();
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2 + (i % 7) * 0.4;
        const rad = 6 + ((i + k * 3) % 12);
        const px = cx + Math.cos(a) * rad;
        const py = cy + Math.sin(a) * rad;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private makeThreadedRodTextures(): { map: THREE.CanvasTexture; normal: THREE.CanvasTexture } {
    const c = document.createElement('canvas');
    const n = document.createElement('canvas');
    c.width = n.width = 64;
    c.height = n.height = 256;
    const ctx = c.getContext('2d')!;
    const nctx = n.getContext('2d')!;
    for (let y = 0; y < 256; y++) {
      const phase = ((y % 8) / 8) * Math.PI * 2;
      const s = Math.sin(phase);
      const lum = Math.round(175 + s * 55);
      ctx.fillStyle = `rgb(${lum},${lum + 4},${lum + 8})`;
      ctx.fillRect(0, y, 64, 1);
      const ny = Math.round(128 + Math.cos(phase) * 95);
      nctx.fillStyle = `rgb(128,${ny},235)`;
      nctx.fillRect(0, y, 64, 1);
    }
    const map = new THREE.CanvasTexture(c);
    const normal = new THREE.CanvasTexture(n);
    map.wrapS = map.wrapT = normal.wrapS = normal.wrapT = THREE.RepeatWrapping;
    map.repeat.set(1, 6);
    normal.repeat.set(1, 6);
    map.colorSpace = THREE.SRGBColorSpace;
    return { map, normal };
  }

  private makeDegreeScaleCollarTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#181a1e';
    ctx.fillRect(0, 0, 512, 128);

    // Precision white graduation ticks & numerals ('90  60  30  0  30  60') matching photo #13!
    ctx.strokeStyle = '#eceff4';
    ctx.fillStyle = '#eceff4';
    ctx.font = 'bold 24px monospace';
    ctx.textAlign = 'center';

    const labels = ['90', '60', '30', '0', '30', '60', '90', ''];
    for (let i = 0; i < 32; i++) {
      const x = (i / 32) * 512;
      const isMajor = i % 4 === 0;
      ctx.lineWidth = isMajor ? 3 : 1.6;
      ctx.beginPath();
      ctx.moveTo(x, 128);
      ctx.lineTo(x, isMajor ? 82 : 98);
      ctx.stroke();
      if (isMajor) {
        const lbl = labels[(i / 4) % labels.length];
        if (lbl) ctx.fillText(lbl, x, 68);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private makeTrackDriverSilkscreenTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#191b1f';
    ctx.fillRect(0, 0, 512, 128);

    ctx.fillStyle = '#dcdfe6';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('ARCHITECTURAL COB TRACK DRIVER', 22, 36);
    ctx.font = '16px monospace';
    ctx.fillStyle = '#b4bac4';
    ctx.fillText('AC 220-240V ~ 50/60Hz   32W   PF>0.95   CRI≥95', 22, 66);
    ctx.fillText('CCT: 3000K   BEAM: 24°   IP20   CE   RoHS', 22, 94);

    ctx.strokeStyle = '#cfd4dc';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(436, 26, 52, 34);
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('CE', 449, 50);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private makeSBStickerTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 96;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#f2f4f8';
    ctx.fillRect(0, 0, 128, 96);
    ctx.strokeStyle = '#111317';
    ctx.lineWidth = 5;
    ctx.strokeRect(6, 6, 116, 84);
    ctx.fillStyle = '#111317';
    ctx.font = 'bold 48px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SB', 64, 58);
    ctx.font = 'bold 14px monospace';
    ctx.fillText('INSPECTED', 64, 80);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private makeBallastNameplateTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 384;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#e7ebf0';
    ctx.fillRect(0, 0, 384, 128);
    ctx.strokeStyle = '#2d323a';
    ctx.lineWidth = 4;
    ctx.strokeRect(6, 6, 372, 116);

    ctx.fillStyle = '#1b1e24';
    ctx.font = 'bold 20px monospace';
    ctx.fillText('LED DOWNLIGHT UNIT  DL-2400G', 18, 34);
    ctx.font = '15px monospace';
    ctx.fillText('100-242V  50/60Hz  24.8W  3200K', 18, 60);
    ctx.fillText('TA 5-35°C   CLASS I   PSE  JET', 18, 84);
    // Barcode stripes
    for (let x = 250; x < 362; x += 5) {
      ctx.fillRect(x, 66, x % 10 === 0 ? 3 : 1.5, 40);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private makeCobaltWebbingTextures(): { map: THREE.CanvasTexture; normal: THREE.CanvasTexture } {
    const c = document.createElement('canvas');
    const n = document.createElement('canvas');
    c.width = n.width = 128;
    c.height = n.height = 512;
    const ctx = c.getContext('2d')!;
    const nctx = n.getContext('2d')!;

    ctx.fillStyle = '#1137b2';
    ctx.fillRect(0, 0, 128, 512);
    nctx.fillStyle = '#8080ff';
    nctx.fillRect(0, 0, 128, 512);

    // Herringbone nylon cargo strap weave + edge stitching
    for (let y = 0; y < 512; y += 3) {
      for (let x = 0; x < 128; x += 4) {
        const rib = ((x + y) % 8) < 4;
        ctx.fillStyle = rib ? 'rgba(34,78,214,0.5)' : 'rgba(8,26,96,0.45)';
        ctx.fillRect(x, y, 3, 2);
        nctx.fillStyle = rib ? 'rgb(138,142,255)' : 'rgb(118,114,245)';
        nctx.fillRect(x, y, 3, 2);
      }
      // Edge stitch dashes
      if (y % 9 < 5) {
        ctx.fillStyle = '#2957dc';
        ctx.fillRect(6, y, 4, 4);
        ctx.fillRect(118, y, 4, 4);
      }
    }

    // Subtle tonal jacquard embossed lettering along strap (photo #09!)
    ctx.save();
    ctx.translate(64, 256);
    ctx.rotate(-Math.PI * 0.5);
    ctx.fillStyle = 'rgba(48,96,235,0.55)';
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('FIELD_BLT // 09', 0, 12);
    ctx.restore();

    const map = new THREE.CanvasTexture(c);
    const normal = new THREE.CanvasTexture(n);
    map.wrapS = map.wrapT = normal.wrapS = normal.wrapT = THREE.RepeatWrapping;
    map.colorSpace = THREE.SRGBColorSpace;
    return { map, normal };
  }

  private makeBraidedCordTextures(): { map: THREE.CanvasTexture; normal: THREE.CanvasTexture } {
    const c = document.createElement('canvas');
    const n = document.createElement('canvas');
    c.width = n.width = 64;
    c.height = n.height = 256;
    const ctx = c.getContext('2d')!;
    const nctx = n.getContext('2d')!;
    ctx.fillStyle = '#16181c';
    ctx.fillRect(0, 0, 64, 256);
    nctx.fillStyle = '#8080ff';
    nctx.fillRect(0, 0, 64, 256);

    for (let y = 0; y < 256; y += 4) {
      for (let x = 0; x < 64; x += 4) {
        const d = ((x + y) % 12) < 6;
        ctx.fillStyle = d ? '#262930' : '#101215';
        ctx.fillRect(x, y, 3, 3);
        nctx.fillStyle = d ? 'rgb(148,142,255)' : 'rgb(108,114,242)';
        nctx.fillRect(x, y, 3, 3);
      }
    }
    const map = new THREE.CanvasTexture(c);
    const normal = new THREE.CanvasTexture(n);
    map.wrapS = map.wrapT = normal.wrapS = normal.wrapT = THREE.RepeatWrapping;
    map.repeat.set(2, 10);
    normal.repeat.set(2, 10);
    map.colorSpace = THREE.SRGBColorSpace;
    return { map, normal };
  }

  private makeFacetedReflectorTextures(): { map: THREE.CanvasTexture; normal: THREE.CanvasTexture } {
    const c = document.createElement('canvas');
    const n = document.createElement('canvas');
    c.width = n.width = 256;
    c.height = n.height = 256;
    const ctx = c.getContext('2d')!;
    const nctx = n.getContext('2d')!;

    const cols = 28;
    const rows = 9;
    const cw = 256 / cols;
    const ch = 256 / rows;

    for (let r = 0; r < rows; r++) {
      for (let col = 0; col < cols; col++) {
        const x0 = col * cw;
        const y0 = r * ch;
        const grad = ctx.createLinearGradient(x0, y0, x0 + cw, y0 + ch);
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.5, '#d6dde8');
        grad.addColorStop(1, '#9ca6b5');
        ctx.fillStyle = grad;
        ctx.fillRect(x0, y0, cw, ch);
        ctx.strokeStyle = '#6f7785';
        ctx.lineWidth = 1;
        ctx.strokeRect(x0, y0, cw, ch);

        // Cushion bevel normal per rectangular mirror cell so studio lights glint off individual facets!
        for (let py = 0; py < ch; py++) {
          for (let px = 0; px < cw; px++) {
            const nx = Math.round(128 + ((px / cw) - 0.5) * 110);
            const ny = Math.round(128 + ((py / ch) - 0.5) * 110);
            nctx.fillStyle = `rgb(${nx},${ny},245)`;
            nctx.fillRect(x0 + px, y0 + py, 1, 1);
          }
        }
      }
    }
    const map = new THREE.CanvasTexture(c);
    const normal = new THREE.CanvasTexture(n);
    map.wrapS = map.wrapT = normal.wrapS = normal.wrapT = THREE.RepeatWrapping;
    map.colorSpace = THREE.SRGBColorSpace;
    return { map, normal };
  }

  private makeCobDieTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#f3f5f8';
    ctx.fillRect(0, 0, 128, 128);
    const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 56);
    g.addColorStop(0, '#fff3a1');
    g.addColorStop(0.65, '#ffca38');
    g.addColorStop(0.92, '#e59a16');
    g.addColorStop(1, '#f0f2f6');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(64, 64, 56, 0, Math.PI * 2);
    ctx.fill();
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private makeWalnutVeneerTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#6b4529';
    ctx.fillRect(0, 0, 512, 128);
    for (let y = 0; y < 128; y++) {
      const wave = Math.sin(y * 0.24) * 14 + Math.cos(y * 0.61) * 7;
      const r = Math.round(98 + wave);
      const g = Math.round(63 + wave * 0.65);
      const b = Math.round(37 + wave * 0.42);
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(0, y, 512, 1);
    }
    ctx.strokeStyle = 'rgba(42,23,11,0.34)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 26; i++) {
      ctx.beginPath();
      const yBase = (i / 26) * 128;
      ctx.moveTo(0, yBase);
      ctx.bezierCurveTo(170, yBase + Math.sin(i) * 8, 340, yBase - Math.cos(i) * 8, 512, yBase);
      ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private makePrismaticWingTextures(): {
    map: THREE.CanvasTexture;
    alpha: THREE.CanvasTexture;
    normal: THREE.CanvasTexture;
  } {
    const c = document.createElement('canvas');
    const a = document.createElement('canvas');
    const n = document.createElement('canvas');
    c.width = a.width = n.width = 512;
    c.height = a.height = n.height = 256;
    const ctx = c.getContext('2d')!;
    const actx = a.getContext('2d')!;
    const nctx = n.getContext('2d')!;

    // x = 0 (at central spine LED edge) -> x = 511 (rounded outer wing tip)
    for (let x = 0; x < 512; x++) {
      const u = x / 511;
      const spineBoost = Math.pow(1 - u, 1.45);
      const rib = (x % 6) < 3 ? 1 : -1;
      const lum = Math.round(THREE.MathUtils.clamp(192 + spineBoost * 63 + rib * 12, 165, 255));
      ctx.fillStyle = `rgb(${lum},${Math.min(255, lum + 3)},255)`;
      ctx.fillRect(x, 0, 1, 256);

      // Edge-polished frosted alpha profile
      const edgeRim = u > 0.955 ? 245 : Math.round(182 + spineBoost * 72 + rib * 8);
      actx.fillStyle = `rgb(${edgeRim},${edgeRim},${edgeRim})`;
      actx.fillRect(x, 0, 1, 256);

      const nx = 128 + rib * 54;
      nctx.fillStyle = `rgb(${nx},128,245)`;
      nctx.fillRect(x, 0, 1, 256);
    }

    const map = new THREE.CanvasTexture(c);
    const alpha = new THREE.CanvasTexture(a);
    const normal = new THREE.CanvasTexture(n);
    map.colorSpace = THREE.SRGBColorSpace;
    return { map, alpha, normal };
  }

  private makeLenticularBadgeTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#181a1f';
    ctx.fillRect(0, 0, 256, 128);

    // Lenticular curved outline + subtle silver designer script badge (photo #17!)
    ctx.strokeStyle = '#383d47';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(128, 64, 118, 48, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#aeb6c4';
    ctx.font = 'italic bold 30px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('Hacel', 128, 74);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }
}
