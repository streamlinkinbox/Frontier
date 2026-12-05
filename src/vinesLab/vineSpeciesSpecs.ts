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
  /** Helical twining torque around cylindrical supports (-1..1, Wisteria = +0.78) */
  helicalTwineStrength: number;
  /** Phototropism response toward sunlight vector */
  phototropismWeight: number;
  /** Gravitropism (- = negative/upward shoot growth, + = drooping curtain shoots) */
  gravitropismWeight: number;
  /** Darwinian circumnutation exploratory oscillation amplitude */
  circumnutationAmp: number;
  /** Circumnutation angular frequency (rad/sec) */
  circumnutationFreq: number;

  // Physics & Biomechanical Properties
  /** Bending stiffness [0.1..0.95] */
  stiffness: number;
  /** Surface holdfast / rootlet adhesion strength (N-equivalent spring) */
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
      'Clings tightly to stone walls, arches, and crates via thousands of adventitious aerial rootlet pads. Follows painted glitter trails with dense 5-lobed waxy foliage.',
    segmentLength: 0.14,
    tipRadius: 0.008,
    maxRadius: 0.052,
    pipeExponent: 2.15,
    growthRate: 0.95,
    branchProbability: 0.22,
    maxNodesPerPlant: 190,
    forwardWeight: 0.9,
    attractorWeight: 2.5,
    surfaceAdaptWeight: 2.35,
    helicalTwineStrength: 0.12,
    phototropismWeight: 0.55,
    gravitropismWeight: -0.35,
    circumnutationAmp: 0.18,
    circumnutationFreq: 1.8,
    stiffness: 0.72,
    adhesionStrength: 0.94,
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
      'Woody helical stem twiner that spirals tightly around columns & pergola beams, thickens into corded liana trunks, and drapes pendulous lavender blossom racemes.',
    segmentLength: 0.16,
    tipRadius: 0.01,
    maxRadius: 0.072,
    pipeExponent: 2.05,
    growthRate: 1.05,
    branchProbability: 0.17,
    maxNodesPerPlant: 175,
    forwardWeight: 1.0,
    attractorWeight: 2.2,
    surfaceAdaptWeight: 1.55,
    helicalTwineStrength: 0.86,
    phototropismWeight: 0.68,
    gravitropismWeight: -0.45,
    circumnutationAmp: 0.42,
    circumnutationFreq: 2.2,
    stiffness: 0.82,
    adhesionStrength: 0.68,
    breakStrainThreshold: 0.78,
    canReachMovingObjects: true,
    reachSenseRadius: 2.6,
    strikeSpeed: 3.4,
    coilContractionRatio: 0.84,
    pullForceNewtons: 38,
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
      'Extends touch-sensitive circumnutating tendrils that latch onto trellises & moving objects, winding into dual-handed Goriely-Gerbode helical shock-absorbing springs.',
    segmentLength: 0.15,
    tipRadius: 0.007,
    maxRadius: 0.038,
    pipeExponent: 2.25,
    growthRate: 1.12,
    branchProbability: 0.19,
    maxNodesPerPlant: 170,
    forwardWeight: 0.92,
    attractorWeight: 2.35,
    surfaceAdaptWeight: 1.45,
    helicalTwineStrength: 0.52,
    phototropismWeight: 0.62,
    gravitropismWeight: -0.38,
    circumnutationAmp: 0.58,
    circumnutationFreq: 2.9,
    stiffness: 0.58,
    adhesionStrength: 0.62,
    breakStrainThreshold: 0.88,
    canReachMovingObjects: true,
    reachSenseRadius: 4.4,
    strikeSpeed: 7.2,
    coilContractionRatio: 0.72,
    pullForceNewtons: 64,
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
      'Active motion-sensing hunter vine! Predicts moving object trajectories via lead-pursuit, lunges its 3-claw barbed apex to latch on, coils around prey, and winches it in.',
    segmentLength: 0.17,
    tipRadius: 0.012,
    maxRadius: 0.058,
    pipeExponent: 2.1,
    growthRate: 1.18,
    branchProbability: 0.11,
    maxNodesPerPlant: 140,
    forwardWeight: 0.85,
    attractorWeight: 2.1,
    surfaceAdaptWeight: 0.95,
    helicalTwineStrength: 0.65,
    phototropismWeight: 0.35,
    gravitropismWeight: -0.48,
    circumnutationAmp: 0.85,
    circumnutationFreq: 3.6,
    stiffness: 0.66,
    adhesionStrength: 0.45,
    breakStrainThreshold: 0.96,
    canReachMovingObjects: true,
    reachSenseRadius: 6.4,
    strikeSpeed: 13.5,
    coilContractionRatio: 0.64,
    pullForceNewtons: 118,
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
      'Translucent bioluminescent jungle creeper with glowing cyan-jade sap pulses and spore-lantern pods that flare brilliantly when colonizing glitter or tethering kinetic orbs.',
    segmentLength: 0.15,
    tipRadius: 0.0085,
    maxRadius: 0.046,
    pipeExponent: 2.2,
    growthRate: 1.08,
    branchProbability: 0.2,
    maxNodesPerPlant: 180,
    forwardWeight: 0.95,
    attractorWeight: 2.65,
    surfaceAdaptWeight: 1.85,
    helicalTwineStrength: 0.48,
    phototropismWeight: -0.25, // Skototropic: seeks shaded crevices & silhouettes!
    gravitropismWeight: -0.32,
    circumnutationAmp: 0.48,
    circumnutationFreq: 2.5,
    stiffness: 0.64,
    adhesionStrength: 0.82,
    breakStrainThreshold: 0.76,
    canReachMovingObjects: true,
    reachSenseRadius: 5.0,
    strikeSpeed: 9.4,
    coilContractionRatio: 0.75,
    pullForceNewtons: 78,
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
