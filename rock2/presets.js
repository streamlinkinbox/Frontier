// RockFormationStackEngine.js — spline presets from the supplied Rock Formation 2.0 branch.
export function buildRock2SplinePresetKnots(preset = 'arc', span = 9.2, depth = 2.0)
{
    const half = span * 0.5;
    if (preset === 'desert_arch')
    {
        const archSpan = Math.max(6.0, span * 1.16);
        const h = archSpan * 0.5;
        const apexY = archSpan * 0.56;
        return [
            { x: -h,        y: 0.0,          z:  depth * 0.16, scale: 1.24 },
            { x: -h * 0.68, y: apexY * 0.68, z: -depth * 0.10, scale: 1.02 },
            { x:  0.0,      y: apexY,        z: -depth * 0.20, scale: 0.82 },
            { x:  h * 0.68, y: apexY * 0.66, z:  depth * 0.08, scale: 1.02 },
            { x:  h,        y: 0.0,          z:  depth * 0.20, scale: 1.26 }
        ];
    }
    if (preset === 'sea_arch')
    {
        const archSpan = Math.max(6.4, span * 1.20);
        const h = archSpan * 0.5;
        const apexY = archSpan * 0.52;
        return [
            { x: -h,        y: 0.0,          z: -depth * 0.25, scale: 1.42 },
            { x: -h * 0.58, y: apexY * 0.86, z: -depth * 0.12, scale: 1.18 },
            { x:  h * 0.06, y: apexY,        z:  depth * 0.06, scale: 0.88 },
            { x:  h * 0.66, y: apexY * 0.64, z:  depth * 0.22, scale: 0.98 },
            { x:  h * 0.96, y: 0.0,          z:  depth * 0.30, scale: 1.18 }
        ];
    }
    if (preset === 'cathedral_arch')
    {
        const archSpan = Math.max(6.0, span * 1.14);
        const h = archSpan * 0.5;
        const apexY = archSpan * 0.72;
        return [
            { x: -h,        y: 0.0,          z:  depth * 0.14, scale: 1.30 },
            { x: -h * 0.64, y: apexY * 0.64, z: -depth * 0.08, scale: 1.04 },
            { x:  0.0,      y: apexY,        z: -depth * 0.16, scale: 0.78 },
            { x:  h * 0.64, y: apexY * 0.64, z: -depth * 0.08, scale: 1.04 },
            { x:  h,        y: 0.0,          z:  depth * 0.14, scale: 1.30 }
        ];
    }
    if (preset === 'natural_bridge')
    {
        const archSpan = Math.max(6.8, span * 1.24);
        const h = archSpan * 0.5;
        const deckY = archSpan * 0.46;
        return [
            { x: -h,        y: 0.0,          z:  depth * 0.12, scale: 1.32 },
            { x: -h * 0.56, y: deckY * 0.94, z: -depth * 0.08, scale: 0.96 },
            { x:  0.0,      y: deckY,        z: -depth * 0.12, scale: 0.84 },
            { x:  h * 0.56, y: deckY * 0.94, z: -depth * 0.08, scale: 0.96 },
            { x:  h,        y: 0.0,          z:  depth * 0.12, scale: 1.32 }
        ];
    }
    if (preset === 'scurve')
    {
        return [
            { x: -half,        y: 0.0, z:  depth * 0.55, scale: 1.0 },
            { x: -half * 0.50, y: 0.0, z: -depth * 0.75, scale: 1.05 },
            { x:  0.0,         y: 0.0, z:  0.0,          scale: 1.0 },
            { x:  half * 0.50, y: 0.0, z:  depth * 0.75, scale: 1.05 },
            { x:  half,        y: 0.0, z: -depth * 0.55, scale: 1.0 }
        ];
    }
    if (preset === 'box_canyon')
    {
        return [
            { x: -half * 0.88, y: 0.0, z:  depth * 1.35, scale: 0.95 },
            { x: -half * 0.82, y: 0.0, z: -depth * 0.75, scale: 1.05 },
            { x:  0.0,         y: 0.0, z: -depth * 1.25, scale: 1.12 },
            { x:  half * 0.82, y: 0.0, z: -depth * 0.75, scale: 1.05 },
            { x:  half * 0.88, y: 0.0, z:  depth * 1.35, scale: 0.95 }
        ];
    }
    if (preset === 'line')
    {
        return [
            { x: -half,         y: 0.0, z: 0.0, scale: 1.0 },
            { x: -half * 0.333, y: 0.0, z: 0.0, scale: 1.0 },
            { x:  half * 0.333, y: 0.0, z: 0.0, scale: 1.0 },
            { x:  half,         y: 0.0, z: 0.0, scale: 1.0 }
        ];
    }
    if (preset === 'ring')
    {
        const R = Math.max(1.2, span * 0.42);
        const pts = [];
        for (let i = 0; i < 6; i++)
        {
            const a = (i / 6) * Math.PI * 2.0;
            pts.push({ x: Math.cos(a) * R, y: 0.0, z: Math.sin(a) * R, scale: 1.0 });
        }
        return pts;
    }
    // Default 'arc': natural curved cliff / canyon amphitheater wall
    return [
        { x: -half,        y: 0.0, z:  depth * 0.55, scale: 0.96 },
        { x: -half * 0.36, y: 0.0, z: -depth * 0.52, scale: 1.04 },
        { x:  half * 0.36, y: 0.0, z: -depth * 0.52, scale: 1.04 },
        { x:  half,        y: 0.0, z:  depth * 0.55, scale: 0.96 }
    ];
}
