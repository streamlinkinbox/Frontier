# Frontier

Procedural racing worlds in the browser — **WebGPU, zero assets**. Every vertex you see
is generated at runtime from a seed.

## Level 01 — The Suspension Bridge

A Golden-Gate-class suspension bridge (~1280 m main span) crossing a strait between two
headlands, with live traffic, generated **100% procedurally**:

- **Structure** — tapered/battered steel towers with multi-level portal bracing, parabolic
  main-span cables + bezier side spans, hanger ropes at panel points, stiffening truss
  (verticals, alternating diagonals, bottom lateral X-bracing), orthotropic deck with
  floor beams and stringers, sidewalks, railings, lane markings, expansion joints,
  gravity anchorages with cable pedestals, approach viaduct bents, tunnel portals,
  lamp posts, blinking aviation beacons.
- **Environment** — noise-free analytic heightfield (strait + headlands + hills),
  animated water with fresnel sky reflection and shoreline foam computed from the *same*
  height function the terrain mesh is built from, HDR sky with sun disc and drifting
  fbm clouds, directional shadow mapping (PCF), exponential fog, ACES tonemapping, 4× MSAA.
- **Traffic** — procedural cars (sedan/SUV/hatch/pickup/van/box truck/bus/taxi) with
  car-following behavior; traffic slows during shock events.
- **Sway model** — the preview of the level mechanic: ambient wind sway + **SHOCK TEST**
  (space) fires a seismic event — lateral sway, vertical heave, deck torsion (the buckle)
  and cable flutter, all deformed analytically in the vertex shader so towers, cables,
  deck, hangers, cars and their shadows stay perfectly connected.

### Run

```bash
npm start            # python3 -m http.server 8080 --bind 0.0.0.0
# open http://localhost:8080  (WebGPU: Chrome/Edge 113+, Safari 26+)
```

### Controls

| Input | Action |
|---|---|
| drag / wheel / shift+drag | orbit / zoom / pan |
| `space` or ⚡ SHOCK TEST | seismic shock (sway + buckle mechanic preview) |
| `1..5` | overview / tower / water / side / deck-ride cameras |
| `C` | auto-orbit · `R` new seed · `H` hide UI |
| sliders | traffic density, sun elevation |

The seed lives in the URL hash (`#s=12345`) — same seed ⇒ same bridge, terrain and traffic.

### Headless validation (no browser needed)

```bash
npm run check   # geometry invariants + WGSL compiled through Dawn + math roundtrips
node tools/smoke.mjs   # boots the real app on Dawn's null backend, pumps full frames
```

### Layout

```
src/math.js          mat4/vec3 (column-major, WGSL-compatible)
src/rng.js           seeded PRNG
src/geo.js           procedural mesh builder (beams, tapered boxes, tubes, spheres)
src/terrainField.js  heightfield as DATA — JS evaluator + auto-generated WGSL mirror
src/bridge.js        the suspension bridge generator
src/traffic.js       vehicle meshes + traffic sim
src/environment.js   terrain mesh, trees, water, sky palette
src/sway.js          bridge dynamics model (mirrored in WGSL)
src/shaders.js       all WGSL (scene/shadow/sky/terrain/water)
src/renderer.js      WebGPU plumbing (pipelines, shadow map, MSAA resolve)
src/camera.js        orbit / deck-ride camera
tools/check.mjs      headless validation suite
```