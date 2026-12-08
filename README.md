# Storm Deck

A real-time, no-HUD 3D environment: a 200 m container ship caught in a Sea State 7
storm. Walk the cargo deck while the hull rolls and pitches, containers tear loose
and slide across the plating, boarding seas wash over the bulwarks, and containers
occasionally go over the side.

Built with [Three.js](https://threejs.org) + [cannon-es](https://github.com/pmndrs/cannon-es).
Everything is procedural — no external models or texture files.

## Run

```bash
npm install
npm run dev      # http://localhost:5173
```

Production build:

```bash
npm run build && npm run preview
```

## Controls

| Input | Action |
| --- | --- |
| `W` `A` `S` `D` | Walk |
| `Shift` | Run |
| `Space` | Jump |
| Mouse | Look (click to capture the pointer) |
| `C` | Switch to the **external camera** (or back to walking) |
| `F` | Free-fly inspection camera (in walk mode) |
| Wheel | Fly / observer speed |
| `R` | Respawn on deck |

### Camera modes

- **Walk** — the camera is parented to the hull, so you ride every roll, pitch
  and heave of the deck. This is the default.
- **Observe (`C`)** — a free camera in world space, independent of the ship.
  `WASD` + `Q`/`E` fly, mouse-drag looks, wheel changes speed. Stand still and
  the hull sails past you while you watch the cargo slide around the deck.

:::note
The observer camera deliberately does *not* follow the ship — that is the point
of it. Walking is what puts you on the moving deck.
:::

If the mouse doesn't turn the view, **click once on the canvas** to capture the
pointer (the browser requires a click before it grants pointer lock). Movement
works without clicking; only mouse-look needs it.

The renderer watches its own frame time and steps quality down automatically
(pixel ratio → bloom → shadows → ocean grid) so the walk stays responsive on
weaker GPUs instead of the controls feeling heavy.

## What's simulated

**Ocean** — Six Gerstner waves summed with analytic normals, evaluated by the same
routine on the GPU (for the render mesh) and the CPU (for buoyancy), so the hull
floats on exactly the surface you see. The render mesh is a radial grid: rings grow
quadratically from the ship, giving sub-metre detail at your feet and a 9 km horizon
from one mesh. Foam is driven by the wave-field Jacobian (crests pinch and tear),
plus a hull-relative bow wave and wake.

**Ship motion** — The hull is sampled at 11 stations × 6 beam points per frame
against the wave field. Those samples produce heave / pitch / roll targets which
feed a second-order spring–damper tuned to the hull's natural periods (roll ≈ 12 s,
pitch ≈ 7.6 s, heave ≈ 8.4 s). Because the response *lags* the sea, the deck and the
water are never in phase — which is what actually sells the weight.

**Cargo & player binding** — Physics runs in *ship-local* space (that is what
lets a rolling deck throw cargo). Every mesh in that space — containers, deck
gear, lashings — is parented to the hull group, and the walk camera is a child of
it too, so all of them inherit the ship's transform. The observer camera is the
one exception: it is world-space and stays put on purpose.

**Cargo** — Purely physics-driven in *ship-local* space. Each frame the world gravity
vector is rotated into the hull's frame and the deck's linear acceleration is added
as a pseudo-force, so a 20° roll genuinely makes cargo slide downhill and a heave
slam briefly unweights it. Lower stack tiers are static (that's what lashings do);
the top two tiers of every stack and all deck gear are dynamic, with periodic gusts
tearing lashings loose.

**Weather** — 26 000 camera-following rain streaks, wind-advected sea spray, funnel
exhaust, drifting fog banks, and multi-pulse lightning that lights the cloud dome, the
sea and every surface for a few frames. Boarding seas spawn a water curtain over the
rail, a green-water sheet across the deck, a spray burst, impulses on loose cargo in
the flooded strip, and a camera slam if you're standing in it.

**Rendering** — ACES filmic tonemapping, HDR bloom, wet-lens droplets in the grade
pass, chromatic aberration, film grain, cold shadow lift, and physical materials with
a clearcoat water layer on the deck and hull.

## Layout

```
src/
  main.js         orchestrator: loop, events, lighting rig
  config.js       all tuning constants
  ocean.js        Gerstner field, shader, radial grid, CPU sampling
  ship.js         lofted hull, decks, superstructure, collision proxy
  shipMotion.js   buoyancy sampling + hull spring response
  physics.js      cannon world, groups, ship-local gravity trick
  cargo.js        stacks, hatch covers, lashing rods, loose deck gear
  weather.js      rain, spray, splashes, lightning, smoke, fog
  fx.js           storm sky dome + lightning bolt geometry
  player.js       first-person walk / free-fly
  textures.js     procedural albedo / roughness / normal generation
  post.js         bloom + grade pipeline
```

## Notes

`tools/` contains headless screenshot helpers used during development; they are not
part of the build. The scene targets a discrete/modern GPU — it renders several
hundred thousand triangles of displaced ocean plus a full physics step each frame.
