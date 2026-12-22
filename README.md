# KoK Building Creator

## Kalos City prologue

Open **New building project → Kalos City → Opening district**, or use **Architecture → Connected floors → Open Kalos district**. The creator saves the current project first. Pick a building on the parcel, open Structure and select a floor to work on interiors. Save the scene project to retain the hierarchy and editable furnishings. The three individual templates also appear in Building presets and Add building.

The combined site covers 172 × 88 m. Kalos Grand faces the chauffeur court on the west side. Mega Park occupies the centre and Kala House stands immediately east. The 9-storey hotel has a lobby, dining room and 32 guest suites. The 6-deck car park includes 162 marked bays, alternating ramps and a meeting on P4. The 12-storey corporate building has a public atrium, workspaces and boardrooms. Each default building includes stairs and a lift. For a custom count under four decks, the meeting moves to the highest deck.

Rebuild all three buildings and the scene with `npm run assets:kalos -- output`. Each set has an editable project, a metre-scale GLB and a JSON blueprint or scene manifest. Ramps use the stair entity with subtype ramp and a full-length shaft cut. Parked saloons are static set dressing. The pickup, meeting and ambush markers are for the future mission script. The exports contain no traffic simulator or live ambush sequence.

Run `npm test` for layout, opening, landing and traversal checks. `npm run build` builds the standalone editor. The older starter pack remains separate from the Kalos exports.

A browser-based architectural and furnishing studio for Kings of Kala. Open the editable Kalagun demo to explore Charles and Reggie’s ground-floor apartment, the finished and furnished upper floor and the shared compound. Start from a blank property or one of sixteen editable templates.

## Connected buildings and scenes

**Architecture → Connected floors** creates flats, a clinic, shops or offices. Each has an entrance, rooms and a choice of stairs, lift or both. Select one storey to isolate it. Width, height, depth and floor levels are in metres, even if you display centimetres. Edit a floor’s Height to move upper storeys and refit the connections. For an existing project, use **Structure → Manage floors**, select a lower floor, then **Link stairs** or **Add elevator** and click the floor plan. The elevator serves every level up to its highest stop. Change its width and depth in Dimensions. Fit rise updates the flight and step count. Validate checks the landing, rise, clearance and disconnected storeys. Check unusual or manually furnished layouts in Walk inside. WASD moves, dragging looks around and Escape returns to orbit.

Use **Structure → Test Passenger lift** then the inspector’s **Ride to** buttons for a first-person ride. The preview samples the visible walking surfaces and tests walls and furnishings. The game still needs its own runtime controller for newly exported lifts. GLB includes the cab, sliding landing doors and travel clips. KoK JSON includes floor IDs, stops and landing positions.

**Scene** opens the whole property. Start a new parcel or work on the current one. Add buildings, place props or import a GLB. Drag an object to move it along the ground plane. Drag empty ground to orbit. For exact rotation, scale and elevation, use Transform. Save scene exports the editable project, including custom assets. Scene GLB combines the property and props, with a scene manifest in the root extras. Scene JSON contains the same manifest and an optional world anchor. Place it via **File → Place building scene** in World Builder. Keep the matching GLB next to the exported map. World Builder uses your clicked position and keeps the authored origin as metadata.

## Run locally

Use Node.js 20.19+ or 22.12+. GitHub Actions uses Node.js 24.

```sh
npm ci
npm run dev
npm test
npm run build
npm run preview
```

The production build in `dist/` can be served from an HTTPS site or localhost. After its first successful load, the service worker caches the application for offline editing. Projects and imported assets are stored in browser IndexedDB for the current origin. Use **Export → Download portable project bundle** to keep a copy or transfer it to another browser.

## Editing

1. Choose a property or draw a footprint in **Architecture**. Click polygon vertices, then press Enter. Draw rectangular rooms or straight walls with two clicks. Snap intervals and display units are under **Settings**.
2. Use the floor menu to add a storey or basement. The floor inspector supports exact elevation, slab thickness, occupancy and streaming metadata. Use **Structure** to place wall openings, stairs and roofs. Draw ceiling footprints in the plan.
3. Select a room to edit it or apply a room furnishing preset. Place objects using the asset library and the plan or 3D viewport. In automatic placement mode, select a furnishing surface to parent a small object to it. Move or transform its parent to move the whole assembly.
4. Use the inspector to set dimensions, transforms, materials, interaction metadata and collision classification. Use **Exterior**, **Utilities** and **Gameplay** to lay out the compound and tag engine integration points.
5. Review validation messages, then export the relevant model scope and blueprint. Save the portable bundle whenever you need an editable copy.

The view menu provides orbit, orthographic, directional and walkthrough views. Use the mouse to orbit and pan, the wheel to zoom and W/A/S/D in walkthrough. Floor isolation, cutaway, visibility masks and exploded floors are editor controls.

## Architecture

- `src/model.ts` defines the project tree, transforms, metric geometry and World Blueprint adapter.
- `src/catalog.ts` defines 202 procedural asset presets, sixteen building templates, furnishing presets and the two-floor demonstration.
- `src/geometry.ts` builds the Three.js model, including openings, scoped renders and functional nodes.
- `src/plan.ts` draws the synchronized SVG plan and produces standalone SVG exports.
- `src/viewport.ts` manages camera interaction, ray picking and the WebGL preview.
- `src/io.ts` implements project storage, validation, navigation metadata, blueprint serialization and GLB export with reimport checks.
- `src/blueprint.schema.json` is the versioned building blueprint JSON Schema.

## Game export pack

Open **Game export assets** in the Build Library to load any of the 20 generated building types as an editable project. Download the full ZIP from the **Export** menu on the deployed site, or open [game export asset](game%20export%20asset/) in the repository. The pack includes verified GLB models, companion KoK blueprints, editable projects and a manifest. The finished Kalagun property is included as a bonus.

Regenerate the pack with `npm run assets:export`. Pass a seed with `npm run assets:export -- 310519` for reproducible layouts. The production build packages the folder at `dist/game-export-asset.zip`.

## Asset preparation

Use Blender or an equivalent tool to prepare GLB assets using metre dimensions. Apply mesh transforms, orient for Y-up glTF export, place the pivot at the intended physical hinge or base, name movable nodes and embed textures. Import the asset and calibrate dimensions and pivot in the inspector. Custom GLB scenes can keep their published geometry, materials, textures and animation tracks. Import stand-ins as references to exclude them from building export.

The built-in catalog shares procedural shape families and pairs them with editable proportions and component layouts. Additional modeled assets, authored low-detail variants, architectural joinery and bespoke Nigerian materials are part of art production.

## Game engine integration

The blueprint stores metre dimensions, right-handed Three.js Y-up coordinates and parent-local transforms. Floor and room polygons use local X/Z points. GLB nodes carry persistent entity IDs and metadata in glTF extras. Hinge, drawer and interaction node names derive from their parent entity names and IDs. A building export starts at its local origin. A property export retains the property arrangement.

The footprint importer reads `kok_world_builder` building records with local points or rectangular dimensions. It retains the source building ID and world position. The World Builder's positive X-to-Z rotation is converted to the Three.js Y-axis sign convention. The engine can use this placement reference to position an exported building in the world.

The editor supplies navigation candidates, connectivity metadata, collision proxies, interaction anchors, utility links and streaming labels. Runtime pathfinding, physics, electrical and plumbing simulation, occupancy, access control and streaming are engine responsibilities. Blueprint schema 1.0.0 follows the supplied building specification. The integration was verified against the World Builder footprint schema. Engine-side consumption still needs an engine acceptance test.

## Current implementation limits

- Roofs, curved construction, opening variants, stairs and furniture are procedural. Several named variants share geometry families. Pitched roofs use bounding spans and simple profiles, while flat slabs and terraces respect the edited polygon.
- Room recognition traces simple closed wall loops. Rectangular divide and merge do not provide automatic topology repair for complex junctions. Shell geometry edited after room creation needs manual inspection for alignment.
- Navigation previews check basic connectivity. Collision and furnishing checks use lightweight proxies and do not guarantee clear routes. Ceiling fixtures, switch links and appliances carry runtime metadata with representative editor previews.
- Detail profiles use filtering and shared primitive geometry. General-purpose instancing, prepared automatic LOD selection, material atlases, advanced surface wear, authored animation for every item and performance certification on 4 GB machines remain production work.
- The Kalagun layout and furnishing are provisional art and story choices.

## GitHub Pages

Set **Settings → Pages → Build and deployment → Source** to **GitHub Actions**. The included workflow installs the locked dependencies, runs tests, builds the relative-path production bundle and publishes the static artifact.
