// Construction phases — every tagged mesh carries one of these indices.
// The timeline slider (0..100) maps onto phase progress.
export const PHASES = [
  { name: "Excavation & Foundation", short: "Foundation", desc: "Site cleared, piles driven, footings and raft slab poured. Rebar mesh laid in the raft." },
  { name: "Rebar & Formwork", short: "Rebar", desc: "Column, beam and slab rebar cages tied in place. Formwork shuttering erected around the cages." },
  { name: "Concrete Structure", short: "Structure", desc: "Columns, beams and floor slabs cast floor by floor. The frame climbs storey by storey." },
  { name: "Core & Shear Walls", short: "Core", desc: "Lift/stair core and shear walls rise through the frame — the building's spine." },
  { name: "Facade Installation", short: "Facade", desc: "Modern curtain wall hung on the frame: glass units, mullions, spandrel panels and louvers." },
  { name: "MEP Piping & Systems", short: "MEP", desc: "Plumbing risers, electrical containment and HVAC ducts threaded through every floor." },
  { name: "Lobby & Interior Fit-out", short: "Lobby", desc: "Double-height ground-floor lobby, entrance canopy, reception and interior partitions." },
  { name: "Top Floor & Roof Plant", short: "Top floor", desc: "Penthouse setback, parapet, elevator overrun, water tank, HVAC plant and antenna." },
  { name: "Complete / Handover", short: "Complete", desc: "Snagging done. Clean ground floors, finished facades, systems commissioned." },
];

export const PHASE_COUNT = PHASES.length; // 9

// Map a 0..100 slider value to a fractional phase (0..9)
export function sliderToPhase(v) { return (v / 100) * PHASE_COUNT; }

// Category -> phase index (for tagging meshes)
export const CAT_PHASE = {
  foundation: 0,
  rebar: 1,
  structure: 2,
  core: 3,
  facade: 4,
  mep: 5,
  lobby: 6,
  top: 7,
  interior: 6,
  rubble: 8,
  ground: 8,
};
