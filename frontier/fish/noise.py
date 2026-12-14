"""
Seeded value-noise / fractal-Brownian-motion utilities.

Pure numpy, deterministic given a seed, so the same (species, seed) always
produces the same fish.  Used for organic skin patterns and scale jitter.
"""
from __future__ import annotations

import numpy as np


def _hash2(ix, iy, seed):
    # integer hash -> [0,1)
    h = (ix * 374761393 + iy * 668265263 + seed * 2147483647) & 0x7FFFFFFF
    h = (h ^ (h >> 13)) * 1274126177
    h = (h ^ (h >> 16)) & 0x7FFFFFFF
    return (h % 100000) / 100000.0


def value_noise2(x, y, seed=0):
    """2D value noise in [0,1] with smooth (quintic) interpolation."""
    x0 = np.floor(x).astype(np.int64)
    y0 = np.floor(y).astype(np.int64)
    fx = x - x0
    fy = y - y0
    u = fx * fx * fx * (fx * (fx * 6 - 15) + 10)
    v = fy * fy * fy * (fy * (fy * 6 - 15) + 10)

    n00 = _hash2(x0, y0, seed)
    n10 = _hash2(x0 + 1, y0, seed)
    n01 = _hash2(x0, y0 + 1, seed)
    n11 = _hash2(x0 + 1, y0 + 1, seed)

    nx0 = n00 + (n10 - n00) * u
    nx1 = n01 + (n11 - n01) * u
    return nx0 + (nx1 - nx0) * v


def fbm2(x, y, seed=0, octaves=5, lacunarity=2.0, gain=0.5):
    """Fractal Brownian motion (sum of value-noise octaves) in roughly [0,1]."""
    amp = 1.0
    freq = 1.0
    total = 0.0
    norm = 0.0
    for _ in range(octaves):
        total += amp * value_noise2(x * freq, y * freq, seed + _ * 1013)
        norm += amp
        amp *= gain
        freq *= lacunarity
    return total / norm


def warp2(x, y, seed=0, amount=0.4):
    """Domain-warp (x,y) using a noise field for more organic shapes."""
    wx = fbm2(x, y, seed, 4)
    wy = fbm2(x + 31.7, y - 17.3, seed + 555, 4)
    return x + (wx - 0.5) * amount, y + (wy - 0.5) * amount


def rnd(seed, n=1):
    """Return n deterministic uniforms in [0,1) for a seed."""
    out = np.empty(n)
    for i in range(n):
        h = (i * 2654435761 + seed * 40503) & 0x7FFFFFFF
        h = (h ^ (h >> 13)) * 1274126177
        h = (h ^ (h >> 16)) & 0x7FFFFFFF
        out[i] = (h % 100000) / 100000.0
    return out
