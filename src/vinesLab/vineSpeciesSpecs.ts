export type VineSpeciesId =
  | 'ENGLISH_IVY'
  | 'WISTERIA_LIANA'
  | 'PASSIFLORA_TENDRIL'
  | 'PREDATORY_SNARE'
  | 'LUX_MYCELIAL';

export type VinesToolMode =
  | 'PAINT_ATTRACTOR'
  | 'PAINT_REPULSOR'
  | 'PLANT_SEED'
  | 'GRAB_INTERACT'
  | 'PRUNE_SLASH'
  | 'TOSS_OBJECT';

export interface VineSpeciesSpec {
  id: VineSpeciesId;
  shortName: string;
  scientificName: string;
  climbingHabit: string;
  badgeColor: string;
  description: string;

  /** Base internode segment length (meters) */
  segmentLength: number;
  /** Apical meristem radius before secondary cambial thickening (meters) */
  tipRadius: number;
  /** Maximum woody trunk radius via Pipe-Model thickening (meters) */
  maxRadius: number;
  /** Pipe-model exponent (da Vinci ~2.0–2.4) */
  pipeExponent: number;
  /** Elongation speed (meters/sec at growthSpeed = 1) */
  growthRate: number;
  /** Probability per internode of spawning an axillary lateral shoot */
  branchProbability: number;
  /** Maximum internode count per root plant before maturation */
  maxNodesPerPlant: number;

  // Hädrich et al. (Eurographics 2017) Tropism & Adaptation Weights
  /** Persistence of current apical heading */
  forwardWeight: number;
  /** Pull toward painted Bio-Auxin Glitter attractors (Space Colonization) */
  attractorWeight: number;
  /** Surface adaptation & thigmotropic adhesion to nearby support geometry */
  surfaceAdaptWeight: number;
  /** Helical twining torque around cylindrical supports (-1..1, Wisteria = +0.62) */
  helicalTwineStrength: number;
  /** Phototropism response toward sunlight vector */
  phototropismWeight: number;
  /** Gravitropism (- = negative/upward shoot growth) */
  gravitropismWeight: number;
  /** Gentle botanical curvature wave amplitude during growth */
  circumnutationAmp: number;
  /** Curvature frequency (rad/sec) */
  circumnutationFreq: number;

  // Physics & Shape-Matching Biomechanical Properties
  /** Shape-matching rest-pose stiffness [0.15..0.95] — prevents flopping & tangling! */
  shapeMatchStiffness: number;
  /** Surface holdfast / rootlet adhesion strength */
  adhesionStrength: number;
  /** Strain ratio (L - L0) / L0 at which stem turns crimson and snaps */
  breakStrainThreshold: number;

  // Intelligent Prehensile Reaching & Moving-Object Grasping
  /** Can this species actively sense, intercept & coil around moving objects? */
  canReachMovingObjects: boolean;
  /** Sensory detection radius for moving objects (meters) */
  reachSenseRadius: number;
  /** Active muscular strike velocity (m/s) when lunging to intercept moving prey/objects */
  strikeSpeed: number;
  /** Rest-length contraction ratio after latching (Goriely-Gerbode perversion winch) */
  coilContractionRatio: number;
  /** Pull force (Newtons) applied to captured rigid bodies */
  pullForceNewtons: number;

  // Visual Palette
  youngStemHex: number;
  matureBarkHex: number;
  leafPrimaryHex: number;
  leafSecondaryHex: number;
  accentOrganHex: number;
  bioluminescentIntensity: number;
  spawnsRootletPads: boolean;
  spawnsCoilingTendrils: boolean;
  spawnsHangingRacemes: boolean;
  spawnsThornsAndClaws: boolean;
}

export const VINE_SPECIES_CATALOG: readonly VineSpeciesSpec[] = [
  {
    id: 'ENGLISH_IVY',
    shortName: 'English Ivy',
    scientificName: 'Hedera helix',
    climbingHabit: 'Adhesive Rootlet Climber',
    badgeColor: '#52d67a',
    description:
      'Locks firmly onto stone walls, arches, and crates via adventitious rootlet pads. Spreads in clean, non-overlapping fan patterns along painted glitter trails.',
    segmentLength: 0.15,
    tipRadius: 0.0085,
    maxRadius: 0.048,
    pipeExponent: 2.18,
    growthRate: 0.92,
    branchProbability: 0.18,
    maxNodesPerPlant: 165,
    forwardWeight: 1.25,
    attractorWeight: 2.7,
    surfaceAdaptWeight: 2.6,
    helicalTwineStrength: 0.08,
    phototropismWeight: 0.48,
    gravitropismWeight: -0.45,
    circumnutationAmp: 0.06,
    circumnutationFreq: 1.2,
    shapeMatchStiffness: 0.88,
    adhesionStrength: 0.98,
    breakStrainThreshold: 0.62,
    canReachMovingObjects: false,
    reachSenseRadius: 0,
    strikeSpeed: 0,
    coilContractionRatio: 1.0,
    pullForceNewtons: 0,
    youngStemHex: 0x62a84f,
    matureBarkHex: 0x4d4338,
    leafPrimaryHex: 0x1e5c2e,
    leafSecondaryHex: 0x4ca64c,
    accentOrganHex: 0x8c7355,
    bioluminescentIntensity: 0.0,
    spawnsRootletPads: true,
    spawnsCoilingTendrils: false,
    spawnsHangingRacemes: false,
    spawnsThornsAndClaws: false,
  },
  {
    id: 'WISTERIA_LIANA',
    shortName: 'Wisteria Liana',
    scientificName: 'Wisteria sinensis',
    climbingHabit: 'Helical Stem Twiner',
    badgeColor: '#b784ff',
    description:
      'Woody helical stem twiner that spirals cleanly around columns & pergola rafters, thickens into stationary liana trunks, and drapes lavender blossom racemes.',
    segmentLength: 0.17,
    tipRadius: 0.011,
    maxRadius: 0.068,
    pipeExponent: 2.08,
    growthRate: 0.98,
    branchProbability: 0.14,
    maxNodesPerPlant: 150,
    forwardWeight: 1.2,
    attractorWeight: 2.4,
    surfaceAdaptWeight: 1.9,
    helicalTwineStrength: 0.68,
    phototropismWeight: 0.58,
    gravitropismWeight: -0.52,
    circumnutationAmp: 0.1,
    circumnutationFreq: 1.4,
    shapeMatchStiffness: 0.86,
    adhesionStrength: 0.92,
    breakStrainThreshold: 0.78,
    canReachMovingObjects: false,
    reachSenseRadius: 0,
    strikeSpeed: 0,
    coilContractionRatio: 1.0,
    pullForceNewtons: 0,
    youngStemHex: 0x769e54,
    matureBarkHex: 0x5c4f45,
    leafPrimaryHex: 0x3b7a36,
    leafSecondaryHex: 0x6ab547,
    accentOrganHex: 0xa86cf5,
    bioluminescentIntensity: 0.08,
    spawnsRootletPads: false,
    spawnsCoilingTendrils: false,
    spawnsHangingRacemes: true,
    spawnsThornsAndClaws: false,
  },
  {
    id: 'PASSIFLORA_TENDRIL',
    shortName: 'Passionflower',
    scientificName: 'Passiflora caerulea',
    climbingHabit: 'Perversion-Spring Tendril Climber',
    badgeColor: '#5ec8ff',
    description:
      'Climbs trellises and extends poised, upright prehensile shoots that reach out to latch onto moving objects with Goriely-Gerbode dual-helix perversion springs.',
    segmentLength: 0.16,
    tipRadius: 0.008,
    maxRadius: 0.038,
    pipeExponent: 2.22,
    growthRate: 1.02,
    branchProbability: 0.14,
    maxNodesPerPlant: 140,
    forwardWeight: 1.2,
    attractorWeight: 2.5,
    surfaceAdaptWeight: 1.75,
    helicalTwineStrength: 0.38,
    phototropismWeight: 0.55,
    gravitropismWeight: -0.5,
    circumnutationAmp: 0.12,
    circumnutationFreq: 1.6,
    shapeMatchStiffness: 0.76,
    adhesionStrength: 0.88,
    breakStrainThreshold: 0.88,
    canReachMovingObjects: true,
    reachSenseRadius: 4.3,
    strikeSpeed: 7.5,
    coilContractionRatio: 0.74,
    pullForceNewtons: 68,
    youngStemHex: 0x5cbd5e,
    matureBarkHex: 0x4f523f,
    leafPrimaryHex: 0x267339,
    leafSecondaryHex: 0x58bd59,
    accentOrganHex: 0x6f7dff,
    bioluminescentIntensity: 0.12,
    spawnsRootletPads: false,
    spawnsCoilingTendrils: true,
    spawnsHangingRacemes: false,
    spawnsThornsAndClaws: false,
  },
  {
    id: 'PREDATORY_SNARE',
    shortName: 'Predatory Snare',
    scientificName: 'Calamus raptoria',
    climbingHabit: 'Intelligent Prehensile Hunter',
    badgeColor: '#ff5d6c',
    description:
      'Stands in a poised, self-supporting upright arch above the ground. Tracks moving objects via lead-pursuit, strikes cleanly to grab & winch targets, and returns smoothly to stance.',
    segmentLength: 0.17,
    tipRadius: 0.012,
    maxRadius: 0.056,
    pipeExponent: 2.1,
    growthRate: 1.08,
    branchProbability: 0.0, // Clean single unbranched muscular hunting stalks so stalks never self-knot!
    maxNodesPerPlant: 20,
    forwardWeight: 1.35,
    attractorWeight: 2.2,
    surfaceAdaptWeight: 0.85,
    helicalTwineStrength: 0.25,
    phototropismWeight: 0.35,
    gravitropismWeight: -0.78, // Strongly upright self-supporting muscular arch!
    circumnutationAmp: 0.08,
    circumnutationFreq: 1.5,
    shapeMatchStiffness: 0.82,
    adhesionStrength: 0.85,
    breakStrainThreshold: 0.96,
    canReachMovingObjects: true,
    reachSenseRadius: 5.8,
    strikeSpeed: 12.8,
    coilContractionRatio: 0.68,
    pullForceNewtons: 115,
    youngStemHex: 0x6e8c3a,
    matureBarkHex: 0x3f292b,
    leafPrimaryHex: 0x2d5927,
    leafSecondaryHex: 0x8c2f39,
    accentOrganHex: 0xe63946,
    bioluminescentIntensity: 0.22,
    spawnsRootletPads: false,
    spawnsCoilingTendrils: true,
    spawnsHangingRacemes: false,
    spawnsThornsAndClaws: true,
  },
  {
    id: 'LUX_MYCELIAL',
    shortName: 'Bioluminescent Vine',
    scientificName: 'Lux-Liana abyssalis',
    climbingHabit: 'Skototropic Energy Conduit',
    badgeColor: '#36f5d8',
    description:
      'Bioluminescent climber with glowing cyan-jade sap pulses and spore-lantern pods. Colonizes painted glitter in clean parallel veins and tethers nearby kinetic orbs.',
    segmentLength: 0.16,
    tipRadius: 0.009,
    maxRadius: 0.045,
    pipeExponent: 2.2,
    growthRate: 1.02,
    branchProbability: 0.15,
    maxNodesPerPlant: 155,
    forwardWeight: 1.25,
    attractorWeight: 2.75,
    surfaceAdaptWeight: 2.1,
    helicalTwineStrength: 0.35,
    phototropismWeight: -0.2,
    gravitropismWeight: -0.45,
    circumnutationAmp: 0.08,
    circumnutationFreq: 1.4,
    shapeMatchStiffness: 0.82,
    adhesionStrength: 0.94,
    breakStrainThreshold: 0.78,
    canReachMovingObjects: true,
    reachSenseRadius: 4.5,
    strikeSpeed: 8.8,
    coilContractionRatio: 0.76,
    pullForceNewtons: 76,
    youngStemHex: 0x2ec4b6,
    matureBarkHex: 0x1d3b44,
    leafPrimaryHex: 0x136f63,
    leafSecondaryHex: 0x48cae4,
    accentOrganHex: 0x56cfe1,
    bioluminescentIntensity: 1.0,
    spawnsRootletPads: true,
    spawnsCoilingTendrils: true,
    spawnsHangingRacemes: false,
    spawnsThornsAndClaws: false,
  },
];

export function getVineSpeciesSpec(id: VineSpeciesId): VineSpeciesSpec {
  return VINE_SPECIES_CATALOG.find((s) => s.id === id) ?? VINE_SPECIES_CATALOG[0];
}
