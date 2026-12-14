"""
The procedural fish generator — the library's front door.

``generate(species, seed)`` builds a complete, textured fish:
body (lofted superellipse), fins, eyes, and procedural textures.
The result can be rendered to PNG, exported to OBJ/glTF/PLY/STL, or
served to the interactive web viewer.
"""
from __future__ import annotations

from dataclasses import dataclass, field
from typing import Dict, List, Optional

import numpy as np

from .body import BodySpec, build_body
from .eyes import build_eyes, make_eye_texture
from .fins import build_fins
from .materials import make_fin_texture, make_skin_texture
from .mesh import Mesh
from .species import get_species


@dataclass
class FishResult:
    species: str
    seed: int
    body: Mesh
    fins: List[Mesh]
    eyes: List[Mesh]
    skin_texture: np.ndarray
    fin_texture: np.ndarray
    eye_texture: np.ndarray
    body_spec: BodySpec

    def all_meshes(self) -> List[Mesh]:
        return [self.body] + self.fins + self.eyes

    def to_scene(self) -> List[dict]:
        """Scene dicts for the software renderer."""
        scene = [{"mesh": self.body, "texture": self.skin_texture,
                  "transparent": False, "specular": 0.5}]
        for fin in self.fins:
            scene.append({"mesh": fin, "texture": self.fin_texture,
                          "transparent": True, "specular": 0.3})
        for eye in self.eyes:
            scene.append({"mesh": eye, "texture": self.eye_texture,
                          "transparent": False, "specular": 0.8})
        return scene

    def stats(self) -> Dict[str, int]:
        total_v = sum(len(m) for m in self.all_meshes())
        total_f = sum(m.n_faces for m in self.all_meshes())
        return {"vertices": total_v, "faces": total_f,
                "body_vertices": len(self.body), "body_faces": self.body.n_faces,
                "fins": len(self.fins), "eyes": len(self.eyes)}


def generate(species: str = "shark", seed: int = 0,
             n_u: int = 110, n_theta: int = 56,
             texture_size: int = 512, relief: bool = True) -> FishResult:
    """Generate a complete fish of the given species and seed."""
    sp = get_species(species)
    body_spec: BodySpec = sp["body"]
    # reseed pattern-dependent randomness for reproducibility (copy the
    # pattern so the shared species dict is never mutated)
    from dataclasses import replace as _dc_replace
    skin = _dc_replace(sp["skin"], seed=seed * 1000 + sp["skin"].seed)

    body = build_body(body_spec, n_u=n_u, n_theta=n_theta, seed=seed,
                      relief=relief)
    fins = build_fins(sp["fins"], body_spec.length, seed=seed,
                      body_spec=body_spec)
    eyes = build_eyes(sp["eye"], body_spec.length, body_spec=body_spec)

    skin_tex = make_skin_texture(skin, width=texture_size, height=texture_size)
    fin_tex = make_fin_texture(sp["fin_material"], width=256, height=256)
    eye_tex = make_eye_texture(sp["eye"])

    return FishResult(species=sp["name"], seed=seed, body=body, fins=fins,
                      eyes=eyes, skin_texture=skin_tex, fin_texture=fin_tex,
                      eye_texture=eye_tex, body_spec=body_spec)


def generate_variations(species: str, seeds) -> List[FishResult]:
    return [generate(species, s) for s in seeds]
