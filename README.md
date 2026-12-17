# Frontier

Procedural city generator (Three.js / WebGL, plain JavaScript).

Every building is built from layered, individually-toggleable systems:
site & footings, structural core and columns with **rebar cages**, slabs with
**rebar mats**, edge beams, safety rails, hoist and tower crane, facades
(curtain / fins / ribbon) with glazed **lobby** storefronts, distinct top
floors (full glass or louvred mechanical), rooftop plant, and MEP
(copper / standpipe / conduit risers, branches, sprinklers, ducts, cable tray,
foundation drains).

## Modes

- **Finished** — completed city, daylight.
- **Construction** — scrub the timeline (or *Run sequence*) to watch
  site → foundations → structure → envelope → services. Rebar is laid before
  every pour.
- **Apocalypse** — post-nuclear city. Blast epicentre + damage slider bake
  per-building damage: blown facades expose rebar and services, columns
  break with bent rebar, slabs lean, tops fragment, craters, rubble, ash.

## Run

```
npm install
npm run dev      # http://localhost:5173
npm run build
npm test         # headless generation checks (no WebGL needed)
```

Keys: `Space` play/pause · `R` regenerate · `X` x-ray (fade envelope, force
rebar/pipes visible) · `1/2/3` finished / construction / apocalypse.
Click a building for its info card.

## Layout

- `src/core/` — RNG, palette & timeline constants, geometry tagging helpers
- `src/build/` — per-building builders (`building.js` orchestrates)
- `src/city/` — city layout generator and static city decor
- `src/app/` — renderer/sky/lights (`world.js`) and UI wiring (`ui.js`)
- `src/main.js` — app state, generation, modes, picking, export (`.glb`)
