"""
Procedural skin / fin materials.

A *texture* here is an RGBA numpy array (H, W, 4) in UV space where
``u`` runs around the body (0..1) and ``v`` runs tail->head (0..1).
Patterns are evaluated analytically per-pixel from a small set of
primitives (countershading, bars, spots, stripes, scale tessellation,
iridescence) so the same code yields a shark's grey countershading, a
koi's red patches, or a tigerfish's vertical bars.

Fin membranes get their own translucent, ray-striated texture.
"""
from __future__ import annotations

from dataclasses import dataclass, field
from typing import Callable, List, Optional, Sequence, Tuple

import numpy as np

from .geometry import smoothstep
from .noise import fbm2


def _srgb_to_linear(c):
    c = np.clip(np.asarray(c, float), 0, 1)
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def _linear_to_srgb(c):
    c = np.clip(np.asarray(c, float), 0, 1)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055)


def hex_to_rgb(h: str) -> Tuple[float, float, float]:
    h = h.lstrip("#")
    if len(h) == 3:
        h = "".join(ch * 2 for ch in h)
    return tuple(int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4))


def _blend(a, b, t):
    """Blend colours a,b by mask t, broadcasting (3,) over (H,W) masks."""
    a = np.asarray(a, float)
    b = np.asarray(b, float)
    t = np.asarray(t, float)
    if t.ndim != a.ndim:
        t = t.reshape(t.shape + (1,) * abs(a.ndim - t.ndim))
    return a * (1 - t) + b * t


@dataclass
class SkinPattern:
    """Declarative description of a fish skin pattern."""
    dorsal: Tuple[float, float, float] = (0.25, 0.30, 0.35)
    lateral: Tuple[float, float, float] = (0.55, 0.60, 0.62)
    ventral: Tuple[float, float, float] = (0.85, 0.86, 0.84)
    countershade: float = 0.55          # 0 = uniform, 1 = strong top/bottom split
    countershade_soft: float = 0.25     # softness of the transition
    bars: int = 0                       # number of vertical bars
    bar_color: Tuple[float, float, float] = (0.1, 0.1, 0.1)
    bar_soft: float = 0.15
    bar_v_range: Tuple[float, float] = (0.15, 0.85)   # v range bars span
    spots: int = 0                      # number of spots
    spot_color: Tuple[float, float, float] = (0.9, 0.3, 0.1)
    spot_radius: float = 0.05
    spot_v_range: Tuple[float, float] = (0.2, 0.8)
    stripes: int = 0                    # number of longitudinal stripes
    stripe_color: Tuple[float, float, float] = (0.95, 0.5, 0.1)
    stripe_width: float = 0.08
    gills: int = 0                      # visible gill slits behind the head
    gill_color: Tuple[float, float, float] = (0.13, 0.13, 0.14)
    gill_v: Tuple[float, float] = (0.70, 0.86)   # v range the slits span
    gill_u: float = 0.10                # flank half-width (in u) of slits
    scales: bool = False                # painted scale tessellation
    scale_rows: int = 22
    scale_contrast: float = 0.25
    iridescence: float = 0.0            # 0..1 rainbow sheen
    mottling: float = 0.0               # fbm mottling strength
    mottle_scale: float = 6.0
    fin_edge: Tuple[float, float, float] = (0.9, 0.9, 0.9)
    seed: int = 0

    def base_color(self, u, v, theta):
        """Return (..., 3) linear-ish RGB for arrays u (around), v (along)."""
        # countershading: theta=90deg is the back (+Z), 270deg the belly
        # (theta=0 lies on the flank), so dorsalness = sin(theta)
        dorsalness = np.sin(theta)
        t = np.clip(0.5 + 0.5 * dorsalness, 0, 1)
        t = smoothstep(0.5 - self.countershade_soft, 0.5 + self.countershade_soft, t)
        t = t * self.countershade
        col = _blend(np.asarray(self.ventral, float),
                     np.asarray(self.dorsal, float), t)
        # lateral band
        lat = np.exp(-((dorsalness) ** 2) / 0.08) * 0.5
        col = _blend(col, np.asarray(self.lateral, float), lat * 0.6)

        # vertical bars
        if self.bars > 0:
            bv0, bv1 = self.bar_v_range
            in_range = smoothstep(bv0 - 0.05, bv0 + 0.05, v) * \
                       (1 - smoothstep(bv1 - 0.05, bv1 + 0.05, v))
            phase = (v * self.bars) % 1.0
            bar = smoothstep(0.5 - self.bar_soft, 0.5, phase) * \
                  (1 - smoothstep(0.5, 0.5 + self.bar_soft, phase))
            # fade bars toward belly (independent of countershade strength)
            belly_fade = 0.55 + 0.45 * np.clip(dorsalness * 0.5 + 0.5, 0, 1)
            bar *= belly_fade
            col = _blend(col, np.asarray(self.bar_color, float), bar * in_range)

        # longitudinal stripes (constant theta bands)
        if self.stripes > 0:
            th = theta / (2 * np.pi)
            ph = (th * self.stripes) % 1.0
            st = smoothstep(0.5 - self.stripe_width, 0.5, ph) * \
                 (1 - smoothstep(0.5, 0.5 + self.stripe_width, ph))
            col = _blend(col, np.asarray(self.stripe_color, float), st * 0.85)

        # spots (deterministic pseudo-random placement)
        if self.spots > 0:
            rng = np.random.default_rng(self.seed)
            sv0, sv1 = self.spot_v_range
            spot_mask = np.zeros_like(v)
            for _ in range(self.spots):
                su = rng.random()
                sv = sv0 + rng.random() * (sv1 - sv0)
                sr = self.spot_radius * (0.6 + 0.8 * rng.random())
                du = np.minimum(np.abs(u - su), 1 - np.abs(u - su))
                dv = (v - sv) / max(1e-6, (sv1 - sv0))
                d = np.sqrt((du / max(sr, 1e-6)) ** 2 + (dv / max(sr, 1e-6)) ** 2)
                spot_mask = np.maximum(spot_mask, np.clip(1 - d, 0, 1))
            col = _blend(col, np.asarray(self.spot_color, float), spot_mask * 0.9)

        # gill slits: thin vertical cuts on the flank behind the head
        if self.gills > 0:
            gv0, gv1 = self.gill_v
            region = (smoothstep(gv0 - 0.04, gv0 + 0.04, v) *
                      (1 - smoothstep(gv1 - 0.04, gv1 + 0.04, v)))
            du0 = np.minimum(np.abs(u - 0.0), 1 - np.abs(u - 0.0))
            du1 = np.minimum(np.abs(u - 0.5), 1 - np.abs(u - 0.5))
            du = np.minimum(du0, du1)
            ufade = np.clip(1.0 - du / max(self.gill_u, 1e-6), 0, 1) ** 1.5
            for k in range(self.gills):
                gv = gv0 + (k + 0.5) * (gv1 - gv0) / self.gills
                dv = np.exp(-((v - gv) ** 2) / (2 * 0.007 ** 2))
                slit = dv * ufade * region
                col = _blend(col, np.asarray(self.gill_color, float),
                             slit * 0.7)

        # mottling (embedded on a circle so it is seamless at u=0/1)
        if self.mottling > 0:
            s = self.mottle_scale
            m = fbm2(np.cos(2 * np.pi * u) * s,
                     np.sin(2 * np.pi * u) * s + v * s * 0.8,
                     self.seed, 4)
            col = col * (1.0 + self.mottling * (m - 0.5)[..., None] * 2.0)

        # scales: darken the groove between scales (integer column count
        # keeps the pattern seamless around the body; ~0.45 * rows gives
        # roughly square scales given a fish's circumference/length ratio)
        if self.scales:
            row = v * self.scale_rows
            cols = max(8, int(round(self.scale_rows * 0.45)))
            coln = (theta / (2 * np.pi)) * cols + 0.5 * (np.floor(row) % 2)
            fr = row - np.floor(row)
            fc = coln - np.floor(coln)
            groove = np.sin(np.pi * fr) * np.sin(np.pi * fc)
            col = col * (1.0 - self.scale_contrast * (1.0 - groove))[..., None]

        # iridescence: hue shift by angle
        if self.iridescence > 0:
            hue = (theta / (2 * np.pi) + v * 0.5) % 1.0
            # simple rainbow
            r = np.clip(np.abs(hue * 6 - 3) - 1, 0, 1)
            g = np.clip(np.abs(hue * 6 - 2) - 1, 0, 1)
            b = np.clip(np.abs(hue * 6 - 4) - 1, 0, 1)
            rainbow = np.stack([r, g, b], -1)
            col = _blend(col, rainbow * np.mean(col, -1, keepdims=True) * 1.6,
                         self.iridescence * 0.5)
        return col


def make_skin_texture(pattern: SkinPattern, width=512, height=512) -> np.ndarray:
    """Render a SkinPattern into an (H, W, 4) uint8 RGBA texture."""
    us = np.linspace(0, 1, width, endpoint=False)
    vs = np.linspace(0, 1, height, endpoint=False)
    uu, vv = np.meshgrid(us, vs)
    theta = uu * 2 * np.pi
    rgb = pattern.base_color(uu, vv, theta)
    rgb = _linear_to_srgb(np.clip(rgb, 0, 1))
    alpha = np.full((height, width), 255, np.uint8)
    out = np.dstack([(rgb * 255).astype(np.uint8), alpha])
    return out


@dataclass
class FinMaterial:
    base: Tuple[float, float, float] = (0.75, 0.72, 0.65)
    edge: Tuple[float, float, float] = (0.9, 0.88, 0.8)
    ray_color: Tuple[float, float, float] = (0.45, 0.42, 0.38)
    alpha: float = 0.55
    rays: int = 9
    mottling: float = 0.15
    seed: int = 0


def make_fin_texture(mat: FinMaterial, width=256, height=256) -> np.ndarray:
    """Translucent fin membrane with radiating rays."""
    us = np.linspace(0, 1, width)
    vs = np.linspace(0, 1, height)
    uu, vv = np.meshgrid(us, vs)
    # rays radiate from the fin base (v=0) outward
    ang = (uu - 0.5) * np.pi * 0.9
    ray_phase = (ang / np.pi * mat.rays) % 1.0
    ray = np.sin(np.pi * ray_phase) ** 2
    rgb = _blend(np.asarray(mat.base, float), np.asarray(mat.ray_color, float),
                 ray * 0.6)
    # edge darkening near the tip (v->1)
    edge_t = smoothstep(0.7, 1.0, vv)
    rgb = _blend(rgb, np.asarray(mat.edge, float), edge_t * 0.5)
    if mat.mottling > 0:
        m = fbm2(uu * 5, vv * 5, mat.seed, 3)
        rgb = rgb * (1 + mat.mottling * (m - 0.5)[..., None] * 2)
    rgb = _linear_to_srgb(np.clip(rgb, 0, 1))
    # fins read as solid membranes: apply an opacity floor so thin fins
    # don't wash out against the background
    a0 = min(1.0, mat.alpha + 0.25)
    alpha = (np.clip(a0 * (0.7 + 0.3 * (1 - vv)), 0, 1) * 255).astype(np.uint8)
    return np.dstack([(rgb * 255).astype(np.uint8), alpha])
