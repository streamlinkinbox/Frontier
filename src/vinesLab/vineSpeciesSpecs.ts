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
  /** Helical twining torque around cylindrical supports (-1..1, Wisteria = +0.76) */
  helicalTwineStrength: number;
  /** Sinuous wave amplitude across flat walls so stems weave organically instead of straight lines */
  sinuousCurvature: number;
  /** Phototropism response toward sunlight vector (only while supported!) */
  phototropismWeight: number;
  /** Gravitropism (- = negative/upward shoot growth while supported!) */
  gravitropismWeight: number;

  // Physics & Shape-Matching Biomechanical Properties
  /** Shape-matching rest-pose stiffness [0.15..0.95] */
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
  /** Smooth organic reach velocity (m/s) when extending toward nearby moving objects */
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
      'Weaves in organic S-curved fans across stone walls & arches via adventitious rootlet pads, wrapping over cornices and staying completely still once grown.',
    segmentLength: 0.145,
    tipRadius: 0.0085,
    maxRadius: 0.044,
    pipeExponent: 2.18,
    growthRate: 0.58,
    branchProbability: 0.18,
    maxNodesPerPlant: 120,
    forwardWeight: 1.05,
    attractorWeight: 2.85,
    surfaceAdaptWeight: 2.8,
    helicalTwineStrength: 0.22,
    sinuousCurvature: 0.44,
    phototropismWeight: 0.35,
    gravitropismWeight: -0.42,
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
      'Spirals tightly around columns & pergola rafters in lush helical gyres, thickens into woody liana trunks, and drapes graceful weeping lavender blossom curtains.',
    segmentLength: 0.16,
    tipRadius: 0.0105,
    maxRadius: 0.062,
    pipeExponent: 2.08,
    growthRate: 0.62,
    branchProbability: 0.15,
    maxNodesPerPlant: 115,
    forwardWeight: 1.0,
    attractorWeight: 2.6,
    surfaceAdaptWeight: 2.35,
    helicalTwineStrength: 0.82,
    sinuousCurvature: 0.38,
    phototropismWeight: 0.38,
    gravitropismWeight: -0.46,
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
      'Climbs trellises in winding curves and extends curved prehensile shoots that smoothly uncoil to grasp nearby moving objects with dual-helix perversion springs.',
    segmentLength: 0.15,
    tipRadius: 0.008,
    maxRadius: 0.036,
    pipeExponent: 2.22,
    growthRate: 0.64,
    branchProbability: 0.14,
    maxNodesPerPlant: 105,
    forwardWeight: 1.02,
    attractorWeight: 2.65,
    surfaceAdaptWeight: 2.2,
    helicalTwineStrength: 0.48,
    sinuousCurvature: 0.42,
    phototropismWeight: 0.36,
    gravitropismWeight: -0.44,
    shapeMatchStiffness: 0.8,
    adhesionStrength: 0.88,
    breakStrainThreshold: 0.88,
    canReachMovingObjects: true,
    reachSenseRadius: 3.8,
    strikeSpeed: 1.75,
    coilContractionRatio: 0.78,
    pullForceNewtons: 58,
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
      'Grows into an organic S-curved botanical crozier arch. Completely motionless when idle; smoothly uncoils to intercept & tether nearby moving objects, then glides gently back to rest.',
    segmentLength: 0.15,
    tipRadius: 0.0115,
    maxRadius: 0.052,
    pipeExponent: 2.1,
    growthRate: 0.68,
    branchProbability: 0.0,
    maxNodesPerPlant: 15,
    forwardWeight: 1.05,
    attractorWeight: 2.5,
    surfaceAdaptWeight: 1.1,
    helicalTwineStrength: 0.32,
    sinuousCurvature: 0.48,
    phototropismWeight: 0.2,
    gravitropismWeight: -0.62,
    shapeMatchStiffness: 0.84,
    adhesionStrength: 0.85,
    breakStrainThreshold: 0.96,
    canReachMovingObjects: true,
    reachSenseRadius: 4.6,
    strikeSpeed: 2.2,
    coilContractionRatio: 0.74,
    pullForceNewtons: 88,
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
      'Bioluminescent climber that traces painted glitter in flowing sinuous veins, hangs glowing lantern pods, and smoothly reaches out when kinetic orbs pass near.',
    segmentLength: 0.15,
    tipRadius: 0.009,
    maxRadius: 0.042,
    pipeExponent: 2.2,
    growthRate: 0.65,
    branchProbability: 0.15,
    maxNodesPerPlant: 110,
    forwardWeight: 1.05,
    attractorWeight: 2.9,
    surfaceAdaptWeight: 2.4,
    helicalTwineStrength: 0.45,
    sinuousCurvature: 0.4,
    phototropismWeight: -0.15,
    gravitropismWeight: -0.4,
    shapeMatchStiffness: 0.84,
    adhesionStrength: 0.94,
    breakStrainThreshold: 0.78,
    canReachMovingObjects: true,
    reachSenseRadius: 3.9,
    strikeSpeed: 1.9,
    coilContractionRatio: 0.78,
    pullForceNewtons: 64,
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
