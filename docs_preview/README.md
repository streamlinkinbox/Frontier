# Drowned Sky — composition frames

Software-rendered output of `scripts/abyss-cpu-fallback.ts`, four fixed cameras, no GPU.

These exist so the level's layout can be reviewed in a diff or on a machine without WebGL. They are
*not* a preview of the browser render: the fallback rasteriser has flat lambert shading, no bloom, no
volumetric shafts, no screen-space god rays, no per-pixel caustics, and it approximates the water
membrane analytically instead of running its shader. Composition, silhouettes, colour and scale are
representative; the lighting is not.

Open `drowned-sky.html` for the real thing.
