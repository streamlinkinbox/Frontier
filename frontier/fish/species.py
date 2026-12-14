"""
Species definitions.

Each species is a declarative bundle of parameters: body proportions,
skin pattern, fin layout, and eye spec.  The generator (procedural.py)
turns a species + seed into a full FishResult.  Adding a species is just
adding an entry here.
"""
from __future__ import annotations

from typing import Dict

from .body import BodySpec
from .eyes import EyeSpec
from .materials import FinMaterial, SkinPattern


def _shark():
    return {
        "name": "Great White Shark",
        "body": BodySpec(length=1.0, max_depth=0.30, max_depth_pos=0.38,
                        ped_depth=0.10, snout_depth=0.055, max_width_frac=0.55,
                        ped_width_frac=0.55, snout_width_frac=0.5, cross_n=2.1,
                        belly_flatten=0.9, curve=0.15, p_tail=0.8, p_head=1.6,
                        scale_relief=0.0),
        "skin": SkinPattern(dorsal=(0.09, 0.12, 0.15), lateral=(0.30, 0.34, 0.37),
                            ventral=(0.95, 0.95, 0.93), countershade=1.0,
                            countershade_soft=0.30, gills=5, mottling=0.08,
                            seed=11),
        "fins": {
            "caudal": {"length": 0.34, "base_len": 0.30, "sweep": 0.25,
                       "shape": "forked", "fork": 0.55},
            "dorsal": {"length": 0.24, "base_len": 0.22, "sweep": 0.45,
                       "shape": "triangular", "pos": 0.02, "z": 0.13},
            "anal": {"length": 0.10, "base_len": 0.08, "sweep": 0.4,
                     "shape": "triangular", "pos": -0.30, "z": -0.07},
            "pectoral": {"length": 0.22, "base_len": 0.12, "sweep": 0.3,
                         "shape": "triangular", "pos": 0.26, "y": 0.09,
                         "z": -0.02, "splay": 50},
            "pelvic": {"length": 0.10, "base_len": 0.06, "sweep": 0.3,
                       "shape": "triangular", "pos": 0.05, "y": 0.05, "z": -0.11},
        },
        "fin_material": FinMaterial(base=(0.35, 0.38, 0.42), edge=(0.6, 0.62, 0.65),
                                    ray_color=(0.2, 0.22, 0.25), alpha=0.9, rays=7),
        "eye": EyeSpec(radius=0.018, pos_x=0.34, pos_y=0.075, pos_z=0.02,
                       iris_color=(0.15, 0.15, 0.15), pupil_frac=0.55),
    }


def _koi():
    return {
        "name": "Koi",
        "body": BodySpec(length=1.0, max_depth=0.34, max_depth_pos=0.34,
                        ped_depth=0.10, snout_depth=0.05, max_width_frac=0.62,
                        ped_width_frac=0.6, snout_width_frac=0.5, cross_n=2.0,
                        belly_flatten=0.8, curve=0.25, p_tail=0.85, p_head=1.7,
                        scale_relief=0.004, scale_rows=30),
        "skin": SkinPattern(dorsal=(0.92, 0.90, 0.86), lateral=(0.95, 0.93, 0.88),
                            ventral=(0.96, 0.94, 0.90), countershade=0.15,
                            spots=14, spot_color=(0.85, 0.25, 0.08),
                            spot_radius=0.09, spot_v_range=(0.15, 0.9),
                            scales=True, scale_rows=30, scale_contrast=0.13,
                            mottling=0.05, seed=7),
        "fins": {
            "caudal": {"length": 0.30, "base_len": 0.26, "sweep": 0.35,
                       "shape": "rounded", "fork": 0.0},
            "dorsal": {"length": 0.16, "base_len": 0.30, "sweep": 0.4,
                       "shape": "rounded", "pos": -0.08, "z": 0.15},
            "anal": {"length": 0.14, "base_len": 0.14, "sweep": 0.4,
                     "shape": "rounded", "pos": -0.32, "z": -0.12},
            "pectoral": {"length": 0.20, "base_len": 0.14, "sweep": 0.35,
                         "shape": "rounded", "pos": 0.26, "y": 0.10, "z": -0.04,
                         "splay": 60},
            "pelvic": {"length": 0.14, "base_len": 0.08, "sweep": 0.35,
                       "shape": "rounded", "pos": 0.12, "y": 0.06, "z": -0.13},
        },
        "fin_material": FinMaterial(base=(0.95, 0.85, 0.70), edge=(0.9, 0.6, 0.3),
                                    ray_color=(0.7, 0.5, 0.35), alpha=0.6, rays=11),
        "eye": EyeSpec(radius=0.02, pos_x=0.34, pos_y=0.08, pos_z=0.02,
                       iris_color=(0.8, 0.6, 0.25), pupil_frac=0.45),
    }


def _tigerfish():
    return {
        "name": "Tigerfish",
        "body": BodySpec(length=1.0, max_depth=0.26, max_depth_pos=0.36,
                        ped_depth=0.09, snout_depth=0.05, max_width_frac=0.5,
                        ped_width_frac=0.55, snout_width_frac=0.5, cross_n=2.1,
                        belly_flatten=0.9, curve=0.1, p_tail=0.8, p_head=1.6,
                        scale_relief=0.003, scale_rows=30),
        "skin": SkinPattern(dorsal=(0.55, 0.58, 0.55), lateral=(0.78, 0.80, 0.76),
                            ventral=(0.92, 0.92, 0.88), countershade=0.6,
                            countershade_soft=0.2, bars=7,
                            bar_color=(0.08, 0.08, 0.10), bar_soft=0.12,
                            bar_v_range=(0.2, 0.8), gills=5, scales=True, scale_rows=30, scale_contrast=0.15, mottling=0.04, seed=3),
        "fins": {
            "caudal": {"length": 0.26, "base_len": 0.24, "sweep": 0.3,
                       "shape": "forked", "fork": 0.4},
            "dorsal": {"length": 0.16, "base_len": 0.20, "sweep": 0.45,
                       "shape": "triangular", "pos": 0.0, "z": 0.11},
            "anal": {"length": 0.10, "base_len": 0.10, "sweep": 0.4,
                     "shape": "triangular", "pos": -0.30, "z": -0.08},
            "pectoral": {"length": 0.16, "base_len": 0.10, "sweep": 0.3,
                         "shape": "triangular", "pos": 0.26, "y": 0.08, "z": -0.02,
                         "splay": 50},
            "pelvic": {"length": 0.10, "base_len": 0.06, "sweep": 0.3,
                       "shape": "triangular", "pos": 0.08, "y": 0.05, "z": -0.10},
        },
        "fin_material": FinMaterial(base=(0.85, 0.35, 0.25), edge=(0.9, 0.5, 0.3),
                                    ray_color=(0.6, 0.2, 0.15), alpha=0.7, rays=9),
        "eye": EyeSpec(radius=0.02, pos_x=0.34, pos_y=0.07, pos_z=0.02,
                       iris_color=(0.85, 0.7, 0.3), pupil_frac=0.45),
    }


def _clownfish():
    return {
        "name": "Clownfish",
        "body": BodySpec(length=1.0, max_depth=0.42, max_depth_pos=0.40,
                        ped_depth=0.14, snout_depth=0.07, max_width_frac=0.45,
                        ped_width_frac=0.6, snout_width_frac=0.55, cross_n=2.0,
                        belly_flatten=0.85, curve=0.2, p_tail=0.9, p_head=1.8,
                        scale_relief=0.0025, scale_rows=26),
        "skin": SkinPattern(dorsal=(0.95, 0.45, 0.08), lateral=(0.97, 0.55, 0.12),
                            ventral=(0.96, 0.6, 0.2), countershade=0.2,
                            stripes=3, stripe_color=(0.97, 0.96, 0.94),
                            stripe_width=0.10, scales=True, scale_rows=26, scale_contrast=0.10, mottling=0.03, seed=5),
        "fins": {
            "caudal": {"length": 0.30, "base_len": 0.22, "sweep": 0.3,
                       "shape": "rounded", "fork": 0.0},
            "dorsal": {"length": 0.20, "base_len": 0.40, "sweep": 0.3,
                       "shape": "rounded", "pos": -0.05, "z": 0.19},
            "anal": {"length": 0.16, "base_len": 0.20, "sweep": 0.3,
                     "shape": "rounded", "pos": -0.30, "z": -0.18},
            "pectoral": {"length": 0.18, "base_len": 0.12, "sweep": 0.3,
                         "shape": "rounded", "pos": 0.28, "y": 0.08, "z": -0.02,
                         "splay": 55},
            "pelvic": {"length": 0.14, "base_len": 0.08, "sweep": 0.3,
                       "shape": "rounded", "pos": 0.15, "y": 0.05, "z": -0.17},
        },
        "fin_material": FinMaterial(base=(0.95, 0.5, 0.12), edge=(0.97, 0.96, 0.94),
                                    ray_color=(0.8, 0.35, 0.08), alpha=0.65, rays=10),
        "eye": EyeSpec(radius=0.022, pos_x=0.36, pos_y=0.07, pos_z=0.03,
                       iris_color=(0.2, 0.2, 0.2), pupil_frac=0.5),
    }


def _angelfish():
    return {
        "name": "Angelfish",
        "body": BodySpec(length=1.0, max_depth=0.55, max_depth_pos=0.42,
                        ped_depth=0.16, snout_depth=0.08, max_width_frac=0.30,
                        ped_width_frac=0.6, snout_width_frac=0.55, cross_n=2.2,
                        belly_flatten=0.9, curve=0.15, p_tail=0.95, p_head=1.9,
                        scale_relief=0.002, scale_rows=24),
        "skin": SkinPattern(dorsal=(0.75, 0.72, 0.65), lateral=(0.82, 0.80, 0.74),
                            ventral=(0.88, 0.86, 0.80), countershade=0.3,
                            bars=4, bar_color=(0.1, 0.1, 0.12), bar_soft=0.2,
                            bar_v_range=(0.1, 0.9), scales=True, scale_rows=24, scale_contrast=0.12, mottling=0.06, seed=9),
        "fins": {
            "caudal": {"length": 0.34, "base_len": 0.30, "sweep": 0.35,
                       "shape": "rounded", "fork": 0.0},
            "dorsal": {"length": 0.30, "base_len": 0.35, "sweep": 0.5,
                       "shape": "sickle", "pos": -0.05, "z": 0.26},
            "anal": {"length": 0.28, "base_len": 0.30, "sweep": 0.5,
                     "shape": "sickle", "pos": -0.28, "z": -0.24},
            "pectoral": {"length": 0.16, "base_len": 0.10, "sweep": 0.3,
                         "shape": "rounded", "pos": 0.30, "y": 0.05, "z": 0.0,
                         "splay": 50},
            "pelvic": {"length": 0.30, "base_len": 0.06, "sweep": 0.4,
                       "shape": "triangular", "pos": 0.20, "y": 0.03, "z": -0.20},
        },
        "fin_material": FinMaterial(base=(0.80, 0.78, 0.72), edge=(0.3, 0.3, 0.32),
                                    ray_color=(0.5, 0.48, 0.44), alpha=0.55, rays=12),
        "eye": EyeSpec(radius=0.02, pos_x=0.38, pos_y=0.05, pos_z=0.04,
                       iris_color=(0.7, 0.55, 0.2), pupil_frac=0.45),
    }


def _blue_tang():
    return {
        "name": "Blue Tang",
        "body": BodySpec(length=1.0, max_depth=0.40, max_depth_pos=0.40,
                        ped_depth=0.12, snout_depth=0.06, max_width_frac=0.40,
                        ped_width_frac=0.6, snout_width_frac=0.55, cross_n=2.0,
                        belly_flatten=0.85, curve=0.15, p_tail=0.9, p_head=1.8,
                        scale_relief=0.0025, scale_rows=26),
        "skin": SkinPattern(dorsal=(0.10, 0.20, 0.75), lateral=(0.12, 0.28, 0.85),
                            ventral=(0.2, 0.35, 0.85), countershade=0.25,
                            stripes=1, stripe_color=(0.05, 0.08, 0.25),
                            stripe_width=0.25, scales=True, scale_rows=26, scale_contrast=0.10, iridescence=0.3, mottling=0.03,
                            seed=4),
        "fins": {
            "caudal": {"length": 0.26, "base_len": 0.22, "sweep": 0.3,
                       "shape": "rounded", "fork": 0.0},
            "dorsal": {"length": 0.18, "base_len": 0.45, "sweep": 0.3,
                       "shape": "rounded", "pos": -0.05, "z": 0.18},
            "anal": {"length": 0.14, "base_len": 0.25, "sweep": 0.3,
                     "shape": "rounded", "pos": -0.28, "z": -0.16},
            "pectoral": {"length": 0.16, "base_len": 0.10, "sweep": 0.3,
                         "shape": "rounded", "pos": 0.28, "y": 0.07, "z": -0.02,
                         "splay": 50},
            "pelvic": {"length": 0.12, "base_len": 0.07, "sweep": 0.3,
                       "shape": "rounded", "pos": 0.15, "y": 0.05, "z": -0.15},
        },
        "fin_material": FinMaterial(base=(0.15, 0.3, 0.85), edge=(0.95, 0.8, 0.2),
                                    ray_color=(0.08, 0.15, 0.5), alpha=0.7, rays=10),
        "eye": EyeSpec(radius=0.02, pos_x=0.36, pos_y=0.06, pos_z=0.03,
                       iris_color=(0.3, 0.3, 0.35), pupil_frac=0.5),
    }


def _lionfish():
    return {
        "name": "Lionfish",
        "body": BodySpec(length=1.0, max_depth=0.36, max_depth_pos=0.38,
                        ped_depth=0.12, snout_depth=0.06, max_width_frac=0.45,
                        ped_width_frac=0.6, snout_width_frac=0.55, cross_n=2.0,
                        belly_flatten=0.85, curve=0.2, p_tail=0.9, p_head=1.8,
                        scale_relief=0.0025, scale_rows=26),
        "skin": SkinPattern(dorsal=(0.85, 0.82, 0.78), lateral=(0.9, 0.88, 0.84),
                            ventral=(0.92, 0.9, 0.86), countershade=0.2,
                            bars=12, bar_color=(0.55, 0.15, 0.08), bar_soft=0.08,
                            bar_v_range=(0.1, 0.9), scales=True, scale_rows=26, scale_contrast=0.14, mottling=0.05, seed=6),
        "fins": {
            "caudal": {"length": 0.30, "base_len": 0.26, "sweep": 0.3,
                       "shape": "rounded", "fork": 0.0},
            "dorsal": {"length": 0.30, "base_len": 0.40, "sweep": 0.4,
                       "shape": "sickle", "pos": -0.02, "z": 0.16},
            "anal": {"length": 0.20, "base_len": 0.20, "sweep": 0.4,
                     "shape": "rounded", "pos": -0.30, "z": -0.16},
            "pectoral": {"length": 0.26, "base_len": 0.14, "sweep": 0.35,
                         "shape": "rounded", "pos": 0.26, "y": 0.09, "z": -0.02,
                         "splay": 65},
            "pelvic": {"length": 0.16, "base_len": 0.08, "sweep": 0.35,
                       "shape": "triangular", "pos": 0.12, "y": 0.05, "z": -0.15},
        },
        "fin_material": FinMaterial(base=(0.9, 0.85, 0.8), edge=(0.6, 0.2, 0.1),
                                    ray_color=(0.7, 0.5, 0.4), alpha=0.6, rays=14),
        "eye": EyeSpec(radius=0.02, pos_x=0.36, pos_y=0.07, pos_z=0.03,
                       iris_color=(0.5, 0.35, 0.15), pupil_frac=0.45),
    }


def _mandarinfish():
    return {
        "name": "Mandarinfish",
        "body": BodySpec(length=1.0, max_depth=0.22, max_depth_pos=0.38,
                        ped_depth=0.08, snout_depth=0.04, max_width_frac=0.55,
                        ped_width_frac=0.6, snout_width_frac=0.5, cross_n=2.1,
                        belly_flatten=0.9, curve=0.1, p_tail=0.8, p_head=1.6,
                        scale_relief=0.002, scale_rows=26),
        "skin": SkinPattern(dorsal=(0.08, 0.40, 0.78), lateral=(0.92, 0.45, 0.10),
                            ventral=(0.95, 0.68, 0.25), countershade=1.0,
                            countershade_soft=0.35,
                            spots=26, spot_color=(0.12, 0.72, 0.95),
                            spot_radius=0.055, spot_v_range=(0.15, 0.85),
                            iridescence=0.3, mottling=0.15, mottle_scale=8.0,
                            seed=8),
        "fins": {
            "caudal": {"length": 0.24, "base_len": 0.18, "sweep": 0.3,
                       "shape": "rounded", "fork": 0.0},
            "dorsal": {"length": 0.16, "base_len": 0.25, "sweep": 0.4,
                       "shape": "rounded", "pos": -0.02, "z": 0.09},
            "anal": {"length": 0.10, "base_len": 0.15, "sweep": 0.4,
                     "shape": "rounded", "pos": -0.30, "z": -0.08},
            "pectoral": {"length": 0.16, "base_len": 0.10, "sweep": 0.3,
                         "shape": "rounded", "pos": 0.26, "y": 0.07, "z": -0.02,
                         "splay": 55},
            "pelvic": {"length": 0.10, "base_len": 0.06, "sweep": 0.3,
                       "shape": "rounded", "pos": 0.10, "y": 0.05, "z": -0.09},
        },
        "fin_material": FinMaterial(base=(0.2, 0.4, 0.9), edge=(0.9, 0.6, 0.2),
                                    ray_color=(0.1, 0.2, 0.6), alpha=0.65, rays=10),
        "eye": EyeSpec(radius=0.02, pos_x=0.36, pos_y=0.06, pos_z=0.02,
                       iris_color=(0.9, 0.5, 0.15), pupil_frac=0.45),
    }


def _tuna():
    return {
        "name": "Bluefin Tuna",
        "body": BodySpec(length=1.0, max_depth=0.30, max_depth_pos=0.40,
                        ped_depth=0.09, snout_depth=0.05, max_width_frac=0.55,
                        ped_width_frac=0.55, snout_width_frac=0.5, cross_n=2.1,
                        belly_flatten=0.9, curve=0.1, p_tail=0.75, p_head=1.5,
                        scale_relief=0.0),
        "skin": SkinPattern(dorsal=(0.08, 0.15, 0.35), lateral=(0.35, 0.45, 0.55),
                            ventral=(0.85, 0.87, 0.88), countershade=0.85,
                            countershade_soft=0.2, mottling=0.06, seed=2),
        "fins": {
            "caudal": {"length": 0.30, "base_len": 0.26, "sweep": 0.3,
                       "shape": "lunate", "fork": 0.5},
            "dorsal": {"length": 0.14, "base_len": 0.18, "sweep": 0.5,
                       "shape": "triangular", "pos": 0.05, "z": 0.13},
            "anal": {"length": 0.08, "base_len": 0.08, "sweep": 0.45,
                     "shape": "triangular", "pos": -0.28, "z": -0.07},
            "pectoral": {"length": 0.14, "base_len": 0.09, "sweep": 0.3,
                         "shape": "triangular", "pos": 0.28, "y": 0.08, "z": -0.02,
                         "splay": 45},
            "pelvic": {"length": 0.08, "base_len": 0.05, "sweep": 0.3,
                       "shape": "triangular", "pos": 0.10, "y": 0.05, "z": -0.11},
        },
        "fin_material": FinMaterial(base=(0.1, 0.18, 0.38), edge=(0.4, 0.5, 0.6),
                                    ray_color=(0.05, 0.1, 0.25), alpha=0.9, rays=7),
        "eye": EyeSpec(radius=0.018, pos_x=0.36, pos_y=0.075, pos_z=0.02,
                       iris_color=(0.1, 0.1, 0.12), pupil_frac=0.55),
    }


def _goldfish():
    return {
        "name": "Goldfish",
        "body": BodySpec(length=1.0, max_depth=0.42, max_depth_pos=0.40,
                        ped_depth=0.14, snout_depth=0.07, max_width_frac=0.55,
                        ped_width_frac=0.6, snout_width_frac=0.55, cross_n=2.0,
                        belly_flatten=0.8, curve=0.2, p_tail=0.9, p_head=1.8,
                        scale_relief=0.003, scale_rows=28),
        "skin": SkinPattern(dorsal=(0.95, 0.6, 0.15), lateral=(0.97, 0.7, 0.25),
                            ventral=(0.98, 0.8, 0.4), countershade=0.2,
                            scales=True, scale_rows=28, scale_contrast=0.14,
                            mottling=0.04, seed=12),
        "fins": {
            "caudal": {"length": 0.32, "base_len": 0.26, "sweep": 0.35,
                       "shape": "rounded", "fork": 0.0},
            "dorsal": {"length": 0.18, "base_len": 0.30, "sweep": 0.4,
                       "shape": "rounded", "pos": -0.05, "z": 0.19},
            "anal": {"length": 0.16, "base_len": 0.16, "sweep": 0.4,
                     "shape": "rounded", "pos": -0.30, "z": -0.17},
            "pectoral": {"length": 0.20, "base_len": 0.12, "sweep": 0.35,
                         "shape": "rounded", "pos": 0.28, "y": 0.09, "z": -0.03,
                         "splay": 60},
            "pelvic": {"length": 0.16, "base_len": 0.08, "sweep": 0.35,
                       "shape": "rounded", "pos": 0.14, "y": 0.06, "z": -0.16},
        },
        "fin_material": FinMaterial(base=(0.97, 0.7, 0.3), edge=(0.95, 0.55, 0.15),
                                    ray_color=(0.8, 0.5, 0.2), alpha=0.6, rays=11),
        "eye": EyeSpec(radius=0.022, pos_x=0.36, pos_y=0.08, pos_z=0.03,
                       iris_color=(0.15, 0.15, 0.15), pupil_frac=0.5),
    }


def _pufferfish():
    return {
        "name": "Pufferfish",
        "body": BodySpec(length=1.0, max_depth=0.50, max_depth_pos=0.42,
                        ped_depth=0.16, snout_depth=0.10, max_width_frac=0.85,
                        ped_width_frac=0.7, snout_width_frac=0.7, cross_n=2.0,
                        belly_flatten=0.9, curve=0.1, p_tail=0.95, p_head=1.9,
                        scale_relief=0.0015, scale_rows=20),
        "skin": SkinPattern(dorsal=(0.55, 0.5, 0.35), lateral=(0.7, 0.66, 0.5),
                            ventral=(0.88, 0.86, 0.78), countershade=0.5,
                            spots=10, spot_color=(0.3, 0.28, 0.2),
                            spot_radius=0.05, spot_v_range=(0.2, 0.8),
                            mottling=0.12, seed=15),
        "fins": {
            "caudal": {"length": 0.20, "base_len": 0.16, "sweep": 0.3,
                       "shape": "rounded", "fork": 0.0},
            "dorsal": {"length": 0.12, "base_len": 0.15, "sweep": 0.4,
                       "shape": "rounded", "pos": -0.10, "z": 0.22},
            "anal": {"length": 0.10, "base_len": 0.12, "sweep": 0.4,
                     "shape": "rounded", "pos": -0.30, "z": -0.20},
            "pectoral": {"length": 0.14, "base_len": 0.10, "sweep": 0.3,
                         "shape": "rounded", "pos": 0.25, "y": 0.12, "z": -0.02,
                         "splay": 60},
            "pelvic": {"length": 0.08, "base_len": 0.05, "sweep": 0.3,
                       "shape": "rounded", "pos": 0.10, "y": 0.08, "z": -0.18},
        },
        "fin_material": FinMaterial(base=(0.7, 0.66, 0.5), edge=(0.5, 0.46, 0.36),
                                    ray_color=(0.45, 0.42, 0.32), alpha=0.7, rays=8),
        "eye": EyeSpec(radius=0.03, pos_x=0.38, pos_y=0.12, pos_z=0.05,
                       iris_color=(0.6, 0.5, 0.25), pupil_frac=0.45),
    }


def _eel():
    return {
        "name": "Moray Eel",
        "body": BodySpec(length=1.0, max_depth=0.12, max_depth_pos=0.40,
                        ped_depth=0.08, snout_depth=0.04, max_width_frac=0.8,
                        ped_width_frac=0.8, snout_width_frac=0.7, cross_n=2.0,
                        belly_flatten=0.95, curve=0.6, p_tail=0.7, p_head=1.4,
                        scale_relief=0.0),
        "skin": SkinPattern(dorsal=(0.25, 0.2, 0.12), lateral=(0.35, 0.28, 0.16),
                            ventral=(0.5, 0.42, 0.28), countershade=0.4,
                            spots=25, spot_color=(0.12, 0.1, 0.06),
                            spot_radius=0.05, spot_v_range=(0.1, 0.9),
                            mottling=0.2, mottle_scale=10.0, seed=20),
        "fins": {
            "caudal": {"length": 0.10, "base_len": 0.14, "sweep": 0.2,
                       "shape": "rounded", "fork": 0.0},
            "dorsal": {"length": 0.06, "base_len": 0.70, "sweep": 0.2,
                       "shape": "rounded", "pos": -0.10, "z": 0.05},
            "anal": {"length": 0.05, "base_len": 0.60, "sweep": 0.2,
                     "shape": "rounded", "pos": -0.15, "z": -0.05},
            "pectoral": {"length": 0.08, "base_len": 0.06, "sweep": 0.3,
                         "shape": "rounded", "pos": 0.30, "y": 0.05, "z": -0.01,
                         "splay": 50},
        },
        "fin_material": FinMaterial(base=(0.3, 0.24, 0.14), edge=(0.2, 0.16, 0.1),
                                    ray_color=(0.15, 0.12, 0.07), alpha=0.8, rays=16),
        "eye": EyeSpec(radius=0.014, pos_x=0.38, pos_y=0.04, pos_z=0.015,
                       iris_color=(0.7, 0.55, 0.2), pupil_frac=0.5),
    }


SPECIES: Dict[str, dict] = {
    "shark": _shark(),
    "koi": _koi(),
    "tigerfish": _tigerfish(),
    "clownfish": _clownfish(),
    "angelfish": _angelfish(),
    "blue_tang": _blue_tang(),
    "lionfish": _lionfish(),
    "mandarinfish": _mandarinfish(),
    "tuna": _tuna(),
    "goldfish": _goldfish(),
    "pufferfish": _pufferfish(),
    "eel": _eel(),
}


def get_species(key: str) -> dict:
    key = key.lower().replace(" ", "_")
    if key not in SPECIES:
        raise KeyError(f"unknown species '{key}'. Available: {sorted(SPECIES)}")
    return SPECIES[key]


def list_species():
    return sorted(SPECIES)
