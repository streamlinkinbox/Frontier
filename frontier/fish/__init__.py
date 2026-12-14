"""
frontier.fish — procedural realistic 3D sea-fish generator.

Quick start::

    from frontier.fish import generate, export_all

    fish = generate("shark", seed=42)
    export_all(fish, "out/")           # OBJ + glTF + PLY + STL
    fish.to_scene()                    # renderable parts
    fish.stats()                       # vertex/face counts

CLI::

    python -m frontier.fish list
    python -m frontier.fish preview shark --seed 42 -o shark.png
    python -m frontier.fish gen koi --seed 7 -o out/
    python -m frontier.fish gallery -o gallery.png
    python -m frontier.fish viewer --port 8765
"""
from .export import export_all, export_gltf, export_obj, export_ply, export_stl
from .procedural import FishResult, generate, generate_variations
from .species import SPECIES, get_species, list_species

__all__ = [
    "generate",
    "generate_variations",
    "FishResult",
    "SPECIES",
    "get_species",
    "list_species",
    "export_obj",
    "export_gltf",
    "export_ply",
    "export_stl",
    "export_all",
]
