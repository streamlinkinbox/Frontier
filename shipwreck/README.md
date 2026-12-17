# Shipwreck Scenes — Desert & Ocean

High-detail, procedural shipwreck scenes for game work — **no AI-generated images,
no textures**: every surface is a solid flat material over curved, lofted geometry.

- **Desert wreck** — a 17th-century galleon half-buried in dunes (broken masts,
  tattered sails, sagging rigging, gunports, cannons), plus a capsized modern
  freighter stern in the background, debris drift line, rocks, dead tree, cacti.
- **Ocean wreck** — a modern cargo freighter snapped in two on the seabed
  (superstructure, funnel, radar mast, lifeboats, deck cranes, toppled containers),
  a listing coral-encrusted galleon, reef clusters, kelp, rocks, rising bubbles,
  a fish school and surface light shafts.

Nothing is boxy: hulls are lofted from smooth cross-sections (rounded bilge,
tapered bow, sheer line, rocker keel), breaks are torn with noise-eaten faces,
exposed frames and hanging plates, and every rock/coral/dune is noise-displaced.

## Run the viewer

```bash
cd shipwreck
npm install
npm run dev
```

Open the printed URL. Drag to orbit, scroll to zoom. The panel switches between
the desert and ocean scenes, toggles auto-rotate / flat shading / wireframe,
shows live triangle + draw-call counts, and exports the current scene as `.glb`.

## Export game assets

```bash
npm run export
```

Writes to `shipwreck/exports/`:

| File | Contents |
|---|---|
| `desert_shipwreck_scene.glb` | Full desert diorama |
| `ocean_shipwreck_scene.glb` | Full ocean diorama |
| `old_galleon_wreck.glb` | Old sailing ship wreck (full hull) |
| `old_galleon_bow_section.glb` | Torn-off bow section |
| `modern_freighter_wreck.glb` | Modern freighter (full hull) |
| `modern_freighter_stern_section.glb` | Stern + superstructure, torn midship |
| `modern_freighter_bow_section.glb` | Bow + containers, torn midship |
| `fallen_mast.glb` | Snapped mast debris |

## Importing into engines

- **Unreal**: File → Import — or drop into `Content/`. Nanite-friendly dense meshes.
- **Unity**: drag into `Assets/`, drop on a scene, scale as needed (1 unit = 1 m).
- **Blender**: File → Import → glTF 2.0.

The GLBs carry solid-color materials only — that is the point ("flat materials").
They are ideal look-dev / blockout-plus bases: assign your own PBR texture sets
per surface in-engine while keeping the detailed silhouette and topology.

## Where the detail lives

- `src/geometry/hull.js` — parametric lofted hull, deck, transom, torn edges
- `src/geometry/oldShip.js` — galleon: masts, yards, tattered sails, rigging, guns
- `src/geometry/modernShip.js` — freighter: superstructure, cranes, containers
- `src/geometry/props.js` / `terrain.js` — coral, kelp, rocks, dunes, debris
- `src/scenes/` — desert + ocean set dressing, lighting, animation
