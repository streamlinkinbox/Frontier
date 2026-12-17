# Shipwreck Atlas

Two high-detail wreck studies built entirely from code: a **46 m wooden galleon broken in a desert dune field**, and a **128 m steel bulk carrier snapped in two on the abyssal plain**.

Every vertex is generated at runtime: lofted hull surfaces, individually placed planks and steel plates, exposed frames, torn plate flaps, masts and rigging, hatch covers, deck machinery, dunes, sediment, caustics and light shafts. There are **no image textures, no scanned meshes and no AI-generated imagery** in the project. Surface detail comes from geometry and flat-shaded, vertex-coloured PBR materials only.

![Desert galleon](previews/scene_desert.png)
![Abyss freighter](previews/scene_underwater.png)

*(Images above are CPU QA renders of the actual geometry — lighting, fog and post FX are approximate there; open the app for the real-time look.)*

---

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # static build in dist/
```

Controls: drag to orbit · scroll to dolly · right-drag to pan · `1`–`6` camera presets · `D` / `U` to switch scenes · **Export wreck · GLB** downloads the active wreck for Unreal / Unity / Blender.

---

## The two scenes

### 01 · Desert Galleon
A 46 m, ~500 ton galleon, snapped just aft of midships, stern-first into a dune field. The stern half is settled and half-swallowed by sand, the bow half has pitched up so the fracture opens.

- Round-bilged section with tumblehome, raked stem, overhanging counter stern
- 44 strakes of individually modelled planking (thickness, butt joints, ragged ends, open seams)
- 38 exposed frames, deck beams, collapsed deck planking, sand fill inside the hold
- Stern castle with three rows of stern lights, transom mouldings, poop rail
- Broken main and mizzen masts with splintered stumps, standing foremast with yards and furled canvas, tattered strips
- Nine gunports per side, some with ports open and iron guns run out; one gun fallen in the sand
- Bowsprit with gammoning, beakhead rails, anchor with chain, capstan, wheel, hatch grating, barrels and crates
- Wind ripples, drifting sand, bleached bones, scrub, boulders, dust motes, warm sky with sun disc

### 02 · Abyss Freighter
A 128 m handysize bulk carrier, broken at 50% LOA, on an abyssal sediment plain at ~84 m.

- Bow section driven nose-down into the silt; stern section capsized on its side 40 m away, propeller and rudder exposed
- Real steel proportions: 2.3–2.4 m shell strakes, 13–18 m plates, weld beads at every seam, web frames and longitudinals inside, bilge radius, flare, bulbous bow, transom stern
- Torn breach with splayed plate flaps, missing plating around the fracture, exposed internals
- Four cargo holds with coamings, corrugated hatch covers (one hold open, ore heap inside), cranes, deck piping, bollards, rails, ladders, lifeboat and davits
- Three-deck deckhouse with window bands, bridge wings, funnel with banding, radar mast
- Five-bladed propeller, rudder, rudder stock, hawse pipes and hanging chain
- Caustic webs crawling over the hull, marine growth tinting low plating, vertical rust run-off, silt in the holds and on deck, marine snow, god rays, blue-green fog

---

## Art direction decisions

**Silhouette before detail.** The galleon reads from 200 m because of three shapes: the high stern castle and transom, the tall bow with its bowsprit, and the snapped keel. The freighter reads from its flat sheer, hatch coamings, deckhouse and the capsized propeller. Detail is layered on afterwards.

**Damage is not random noise.** Planking loss is graded: heavy at the fracture, patchy around the waterline and along the sheer, intact below the sand line. Steel plates are missing around the breach and the break, with torn flaps bent outward and hanging downward under gravity. Nothing is destroyed uniformly, which is what makes generated damage read as a story.

**Two rigid halves, one hull.** The hull is generated as a continuous surface, then every element is routed into a bow or stern group by its station. Each half is an independent rigid body, so you can pose them (and export them) separately, while sharing the same hull design.

**Flat materials, no textures.** Every surface is a `MeshStandardMaterial` with `flatShading`, `vertexColors` and no maps. Colour is authored per element: per strake, per plate, per plank, per frame. Weathering is baked into vertex colours — sun-bleached topsides, tarred lower hull, rust streaks stretched vertically below fittings, algae on low steel. Facets do the work textures normally do.

**Sand and silt as geometry.** The desert galleon has a sand surface poured into the hold, spilling at the fracture, plus drifts on surviving deck planks. The freighter has sediment floors in its holds, drifts on deck, and a silt pile inside the breach. This is what sells "wreck" more than any model detail.

---

## Technical notes

### Hull generation
Both hulls are parametric surfaces `P(s, v)` defined in [`src/ships/hullProfile.js`](src/ships/hullProfile.js):

- `s` runs stern (0) to bow (1); `v` runs keel (0) to rail (1)
- Station curves (`curve()` — Catmull-Rom with clamped end tangents) define beam, keel rise, rail/sheer height and stem rake
- The galleon uses a section profile of `halfBeam · zProfile(v)` with tumblehome near the rail
- The freighter uses height-based plating: `z` is derived per strake height so plate rows are real 2.3–2.4 m strakes, with a bilge arc of radius ≈ 1.5 m
- `vAtY()` inverts the surface so a strake at y = 4.7 m sits at the correct `v` on every station

### Break geometry
The break is a jagged line in `(s, v)` space (`breakAt(v)`), not a plane. Shells, plating, keels, deck plates and frames are all clipped against it, and elements that would cross it are trimmed with a ragged end. Torn flaps are curved patches anchored at the fracture edge, rotated outward and downward.

### Materials & shading
[`src/core/materials.js`](src/core/materials.js) holds the palette and a single shared uniform block. `injectCaustics()` patches the standard shader through `onBeforeCompile`: world position/normal are passed to the fragment shader and an animated procedural caustic field is added before tone mapping. Switching scenes ramps `uCaustics` between 0 (desert) and 0.85 (underwater).

### Renderer
ACES filmic tone mapping, PCF soft shadows (2048² directional), `FogExp2`, UnrealBloom, and a vignette/grain pass. Both scenes live in memory; switching swaps the render pass scene, exposure and bloom strength.

### Budget (measured)
| Item | Triangles | Meshes |
|---|---|---|
| Desert galleon | ~86 k | 18 |
| Abyss freighter | ~72 k | 17 |
| Desert terrain (340² grid) | ~230 k | 1 |
| Seabed (300² grid) | ~180 k | 1 |
| Debris / rocks / scrub | ~25 k | 5 |
| God rays + particles | < 1 k | 17 |

Both wrecks are hero-scale assets (roughly 80 k triangles each) with plenty of headroom for LODs, decals or tessellation in-engine.

---

## Using the wrecks in a game engine

Prebuilt exports live in [`public/assets/`](public/assets):

- `galleon-wreck.glb` — 86.1 k triangles, 18 meshes, 61 × 22 × 15 m (8.9 MB)
- `freighter-wreck.glb` — 72.5 k triangles, 17 meshes, 144 × 31 × 45 m (7.5 MB)

The **Export wreck · GLB** button re-exports the active wreck with its current pose.

**Import settings**
- Units are metres, Y-up, matching Blender/Unreal/Unity defaults. Import scale 1.0.
- Each wreck exports as two root nodes (`…-bow`, `…-stern`) plus their material groups. Detach and place them independently if you want a different break-up.
- Vertex colours carry albedo. In Unreal, use a material with `VertexColor` → Base Color; in Unity, enable a vertex-colour shader; in Blender, the `Col` attribute is already wired to Principled Base Color via an Attribute node if you rebuild the material.
- Normals are baked per face (non-indexed geometry), so flat shading is inherent. Do **not** enable smooth shading or normal recalculation.
- Roughness guide: weathered wood 0.9–0.95 / metallic 0; wet or algae-covered steel 0.35–0.55 / metallic 0.6–0.7; glass 0.22 / metallic 0.35.
- Collision: use convex decomposition on the larger hull groups. The interior frames and deck structure are open, so a single convex hull per half with a few interior blockers works well.

**If you want textures**, bake the vertex colours to a 2K albedo + curvature/AO in Blender or Substance — the colour attribute is the only source of surface variation, so a bake transfers the whole look.

---

## Repository map

```
src/
  core/
    noise.js         value noise, fBm, ridged multifractal, deterministic RNG
    builder.js       Part accumulator, thickness-aware shell patches, sweeps
    materials.js     palette, flat PBR materials, caustic shader injection
  ships/
    hullProfile.js   galleon + freighter hull math, station curves
    galleon.js       planking, frames, castle, transom, masts, guns, sand fill
    freighter.js     strakes, welds, web frames, holds, deckhouse, propeller, silt
  env/
    terrain.js       height-field terrain and dune/seabed colouring
    atmosphere.js    procedural sky, particles, god rays
    debris.js        planks, barrels, crates, rocks, bones, scrub
    desert.js        scene lighting, wreck pose, debris, dust, presets
    underwater.js    capsize pose, seabed, sediment, cargo debris, caustics
  main.js            renderer, composer, camera rig, HUD, export
index.html / src/style.css
public/assets/       prebuilt GLB wrecks
tools/               QA-only scripts (CPU rasteriser, shader checks, GLB export)
```

### QA tooling
Because the sandbox has no GPU browser, the wrecks are verified with a small CPU rasteriser (`tools/raster.mjs`) that renders the real geometry to PNG: `node tools/preview_scene.mjs desert|underwater`. Shaders are syntax-checked with a GLSL parser (`tools/check_shaders*.mjs`), and exports are validated by re-loading the GLB (`tools/validate_glb.mjs`).

---

## Known limitations / next ideas

- The galleon's rigging is intentionally minimal — the wreck is stripped, and shroud systems are suggested rather than fully modelled.
- No cloth simulation on the tattered canvas; panels are modelled as torn strips.
- Suggested next pass: interior deck clutter (cargo, ballast stones, a collapsed deckhouse), barnacle crusts on the freighter's keel, and a third scene variant (steel wreck beached in the dunes) using the same generator with a different environment.
