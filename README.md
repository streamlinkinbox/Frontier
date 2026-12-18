# Frontier — Mecha "74" (SolidArc CAD)

The assault mecha from [`reference_mech.jpg`](reference_mech.jpg), transcribed 1:1 into
**SolidArc parametric CAD** and previewed live in a Three.js viewer. 100% flat-PBR,
zero image textures — even the "74" stencil is real extruded geometry.

![build](https://img.shields.io/badge/solidarc-sketcher%20v1-blue) 141 bodies · 288 feature
steps · 17.5k triangles · every solid closed/watertight · `.solidarc` passes decoder validation.

## Preview

```bash
npm install
npm run dev          # live viewer on http://0.0.0.0:5173
```

Controls: drag to orbit · scroll to zoom · `R` reset camera · `W` wireframe · `O` auto-orbit.
The HUD can toggle between the artwork's **Ruins** mood (teal fog, warm firelight, drifting
ash, escort walker half-eaten by fog) and a clean **Studio** mood.

## Rebuild the model

```bash
python3 cad/build_mech.py
```

Writes:

- `cad/solidarc/Mecha_74.solidarc` — intact parametric SolidArc Sketcher v1 document
  (parameters, sketch planes, extrude/loft/revolve/pipe feature tree), validated against
  the SketcherDocumentCodec rules.
- `public/cad/mecha_74.glb` — Y-up binary glTF 2.0, one node per sub-assembly group,
  per-solid crease-angle normals, emissive light strips baked in.

## What is modelled (from the artwork only)

- **Sensor head** — wide faceted wedge: vertical strip of 3 glowing indicator dots on the
  starboard face, twin glowing white chin slots, stubby nose barrel, dark dome sensor,
  whip antenna arcing up from the top.
- **Starboard shoulder** — dark launcher pod (top rail, access box, rear drum canister) with
  the rust-red hanging side plate stencilled **74** (extruded digits).
- **Port shoulder** — pale weapon box with a large glowing pale-cyan panel and a dark top
  rail; below it a ribbed rotary cannon with concentric muzzle face and barrel stubs.
- **Heavy cannon** — dark collared barrel with muzzle brake and recessed bore, emerging from
  a dark mount, ~12° depressed; pale deflector plate below the mount.
- **Torso** — angular hull + sloped nose block + chin block, ribbed waist swivel, starboard
  accumulator drum, pale flank side box (vent drum, slots, bolts, stencil marks).
- **Legs** — drum hips and knees with concentric caps, big pale flank-thigh armour plates
  (yellow sticker + dark panel on the near one), knee guard plate on the far side, red-orange
  inner knee/shin faces, pale hydraulic actuators and shin pistons, pale ankle guard box,
  angular feet with red-orange toe/heel accents, mid-stride on rubble (0.01 m / 0.39 m rest
  heights).
- **Belly** — red-orange keel pan with hard chine strips hanging between the legs.

Palette sampled from the artwork: pale blue-gray armour, dark blue-gray mechanisms, warm
red-orange accents, rust "74" plate, white/cyan emissive lights.

## Layout

```
cad/
  mechs/mecha_74.py     the mecha (SolidArc StudioKit part definition)
  build_mech.py         build + validate + export
  solidarc_kit/         SolidArc StudioKit (from egoistinbox-hue/Frontier
                        branch arena/88696ba4-frontier — Assembly, Geometry,
                        MeshKit, Materials, SolidArcDocument, ValidateSolidArc)
  solidarc/Mecha_74.solidarc   generated CAD document
public/cad/mecha_74.glb        generated runtime mesh
src/main.js                    Three.js preview (fog, rubble, ash, bloom, HUD)
reference_mech.jpg             source artwork
```

`cad/solidarc_kit/` is an unmodified copy of the SolidArc StudioKit from
[`egoistinbox-hue/Frontier`](https://github.com/egoistinbox-hue/Frontier/tree/arena%2F88696ba4-frontier).
