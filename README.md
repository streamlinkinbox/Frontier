# FRONTIER — City Generator

A procedural 3D city builder for two jobs:

1. **Construction simulation** — every building is assembled from tagged parts in 9 build
   phases, so you can play the sequence storey by storey and script it.
2. **Apocalypse / nuclear-war scenes** — the same models carry rebar, structure, MEP and
   interiors, so a blast strips the cladding, spalls the concrete, leaves the rebar sticking
   out and pancakes the upper floors.

Runs entirely offline — three.js r160 is vendored in `vendor/`, no CDN.

## Run

Any static file server (ES modules need `http://`, not `file://`):

```bash
python3 -m http.server 8000      # then open http://localhost:8000
```

## What gets built

| Layer | Contents |
| --- | --- |
| `foundation` | piles, pile caps, raft slab, basement walls |
| `rebar` | slab mats, column cages, beam cages, stirrups, raft mesh, core rebar |
| `structure` | columns, beams, cast floor slabs (tall buildings are frames, not solid boxes) |
| `core` | lift/stair shaft, shear walls |
| `facade` | curtain wall: glass units, mullions, transoms, spandrel panels, cladding |
| `mep` | plumbing risers, electrical containment, HVAC ducts |
| `lobby` | double-height ground floor, reception, canopy, entrance glazing |
| `interior` | per-floor partitions and ceilings |
| `top` | parapet, penthouse setback, elevator overrun, water tank, HVAC plant, antenna |

Every mesh (and some groups) carries `userData = { category, phase, label, floor?, maxFloor? }`.

## Controls

- **City** — seed, grid size, max height, density, facade style (glass / concrete / mixed / brutalist).
- **Building essentials** — toggle any of the eight systems; the rest stays put.
- **View** — X-ray (transparent outer shell), explode (layers separate vertically), wireframe, ghost.
- **Apocalypse** — damage 0–100 %, blast centre with distance falloff, exposed rebar,
  broken glass, rubble field, lean/pancake collapse, blast on/off.
- **Construction sequence** — 9-phase timeline, play/pause, click a phase to jump.
- **Export** — `.glb` (full 3D model with category/phase metadata) and `.json` (city + element list).

Camera presets: orbit, top, street, blast. Hover any element for its label and phase.

## Construction phases

`foundation → rebar → structure → core → facade → mep → lobby/interior → top floor → complete`

At any fractional phase the timeline reveals per-floor elements storey by storey
(`floor < ceil(progress × floors)`), which is what makes the sequence readable.

## Damage model

`dmg = clamp((damage/100) × (0.15 + 0.85 × falloff) × (directHit ? 1.35 : 1), 0, 1)`

- falloff is `(1 − dist / (radius·1.6))^0.6` from the blast centre; the nearest building is
  flagged as a direct hit so the epicentre is always visibly levelled.
- cladding and glass are blown off with probability ∝ `dmg`; columns and beams are cut back
  (spalled) so rebar is exposed; damaged buildings get soot-darkened material clones.
- above ~55 % the building shears off at a failure level: floors above pancake down, the core
  is truncated, MEP and roofs are cut to the wreck.
- rubble/debris field with rebar spikes, scaled by damage.

## Tests

No browser or GPU required — `jsdom` + a software rasteriser are used for verification.

```bash
npm install            # three (for the tests) + jsdom
node test/smoke.mjs    # geometry, categories, determinism, damage, toggles
node test/app.mjs      # runs the real js/main.js against index.html (UI wiring, phase reveal)
node test/export.mjs   # JSON + GLB validity, metadata survival, scene not mutated
node test/render.mjs --grid=3 --seed=42 --out=docs/preview.png   # offscreen PNG preview
```

`test/render.mjs` accepts `--damage=85`, `--view=street|top`, `--style=concrete`, and writes a
PNG so geometry can be inspected without a GPU.

## Layout

```
index.html      UI shell + control panel + phase timeline
css/style.css   dark UI
js/main.js      scene, renderer, phase/material/explode state machine, UI wiring
js/city.js      city grid, roads, lamps, plots, rubble, direct-hit selection
js/building.js  one building: foundation → rebar → frame → core → facade → MEP → lobby → roof
js/materials.js shared material palette
js/phases.js    9 phases + category→phase map
js/exporters.js JSON description + GLB export (sanitises metadata, restores scene state)
js/rng.js       seeded mulberry32 RNG (same seed ⇒ same city)
vendor/         three.js r160 + OrbitControls, BufferGeometryUtils, GLTFExporter
```
