# KoK game export assets

This pack contains 20 building types generated with seed 310519, plus the completed Kalagun demo. Use `manifest.json` to find each asset by name, category, dimensions and file path.

- **`.glb`** is the model for game-engine import. Models use metres and Y-up coordinates, include working door pivots, and preserve stable node IDs. Closed doors are the starting state.
- **`.kok-building.json`** contains companion geometry references, interaction markers, collision proxies and navigation hints. Resolve the GLB path relative to this file. Each upper floor's collision entry lists its stair openings.
- **`.kok-project.json`** is the editable source. Open it with **Import → Open portable project bundle**.

The 20 buildings are exported in building-local coordinates. The Kalagun demo is a property export that also includes the compound.
