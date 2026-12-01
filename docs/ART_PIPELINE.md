# Art into the game

**Status:** First integration workflow, 1 December 2026. The concept set supplies a working visual direction. Scene designs, insignia and faction treatments remain provisional; implementation must preserve the movement prototype's scope and simulation rules.

The immediate goal is a coherent passage from the illustrated briefing to the procedural valley and the wider lore pages. Later modelling should develop the same forms at interaction distance, with explicit dimensions, motion and collision.

## 1. Read the right source for the decision

| Question | Source |
|---|---|
| What exists in the proposed universe? | [SETTING.md](SETTING.md) defines the factions, obligations and political premise. The public lore page presents that material to readers. |
| How should it look and feel? | [ART_DIRECTION.md](ART_DIRECTION.md) defines scale, density, materials, technology and atmosphere. |
| Which painting is the reference? | [ART_CATALOG.md](ART_CATALOG.md) identifies the eight plates, their uses and unresolved design questions. |
| How must the game behave? | [DEMO_SPEC.md](DEMO_SPEC.md), [HANDOFF.md](HANDOFF.md) and the simulation modules define movement, objectives and collision. |
| Which actual image file is in use? | [The asset manifest](../public/art/manifest.json) records its versioned path and integrity metadata; [set-one prompts](art-prompts-v1.json) and [set-two prompts](art-prompts-v2.json) preserve how they were generated. |
| What is implemented now? | Inspect the current source and verification record. A painting, roadmap entry or generation prompt is not evidence of a runtime feature. |

Read the relevant section rather than copying the entire guide into every task. If a painting's apparent geometry conflicts with a clear travel route, change the visual blockout or explicitly plan the necessary collision work. Preserve the setting's distinctions: factions share equipment, and Sere commanders can be elected.

## 2. Map plates to their uses

| Plate | Immediate use | Later asset work |
|---|---|---|
| `01-relay-valley` | Game briefing image; mineral terrain/sky palette and distant industrial forms in `main.js` and `world-art.js`; environmental reference in the public site | Dimensioned outpost kit, terrain composition and installation blockout |
| `02-deep-works` | Lore/fieldbook illustration; reference for occupied space and geological excavation | Interior kit, access routes and an appropriate collision model |
| `03-household-transport` | Lore/fieldbook illustration; reference for logistics and scale | Transport layout, load paths, landing/flight configurations and cargo access |
| `04-household-muster` | Lore/fieldbook illustration; reference for finite formations, standards and identifiable command | Household markings and campaign imagery; no crowd system is required by the current demo |
| `05-three-suits` | Collapsible armour study in the game briefing and suit-family fieldbook reference | Consistent design sheets, then character models and movement poses |
| `06-reading-the-valley` | Relay Valley composition and slope-lighting target | Terrain regions, consecutive landforms and revised relay skyline |
| `07-reading-the-descent` | Relay Valley player-height surface and speed target | Metre-scaled mineral material, nearby motion cues and filtering checks |
| `08-the-last-climb` | Relay Valley outpost approach and service-bay target | Dimensioned ceramic apron, refit bay, station condition and matching collision |

The initial 3D integration is procedural. `world-art.js` supplies the palette, sky/lighting, remote industrial forms and a compact ceramic launcher; `main.js` composes them with the existing shared terrain and game objects. This adopts the paintings' material hierarchy and silhouette language without reconstructing their geometry exactly. The existing three suit presets remain simulation settings. A suit illustration does not supply a rigged player model, and the convoy plate does not add a drivable vehicle.

## 3. Use a short asset brief

Before building a new asset, record these decisions in its task or handoff:

- **Purpose and reference:** which plate, which function, and which view or distance will use it.
- **Placement and scale:** intended dimensions, a consistent human-scale reference, and its relationship to the playable area.
- **Movement and collision:** surfaces players can reach, required clearances, and whether it changes the collision world.
- **Visual contribution:** dominant silhouette, material family, lighting and faction marks, with unresolved choices identified.
- **Delivery and verification:** destination files, expected runtime cost, and the views or actions that will demonstrate success.

A small task such as a distant relay needs a small brief. A traversable base or articulated suit needs more design work because it affects movement, visibility or animation.

## 4. Build in the order that exposes mistakes

1. **Resolve the shape.** Block out the dominant volume, supports, entrances and a human-scale reference. For armour, normalize wearer proportions before differentiating protection and carried systems.
2. **Check it in context.** Inspect landmarks from player height and along actual ski routes. Check a suit in a skiing turn, landing and firing pose. A fixed concept-camera composition is insufficient for a moving first-person game.
3. **Add materials and functional detail.** Begin with pale engineered shells, dark joints/service zones and restrained occupation light. Preserve cyan/amber objective cues. Add specific service or access details where they explain the object.
4. **Integrate through the appropriate boundary.** Keep presentation in the renderer/scene modules. Terrain geometry changes must update the shared visible/contact surface. Traversable structures need collision before being treated as solid gameplay space.
5. **Record the result.** Update the consuming page or module, relevant guide/status text and asset metadata. Regenerate the standalone export when its source or embedded presentation changes. Report observed checks and remaining device tests.

The current heightfield represents one ground surface at each horizontal position. A future cavern with stacked walkways or enclosed rooms needs a deliberate collision extension; the cavern painting does not solve that implementation problem.

## 5. Asset files and versioning

The eight full-resolution concept images live in `public/art/images/` with `-v1.png` names. Reuse those files from HTML/CSS with relative URLs; do not add CDN dependencies or duplicate the same bitmap under each page. Keep dimensions on image elements to prevent layout jumps, provide descriptive alternative text, and load nonessential lower-page images lazily.

For a new concept revision, add a new versioned filename and retain the previous reference. Record the image ID, title, relative file path, version, width, height, byte size and SHA-256 in `public/art/manifest.json`. Save the exact generation/edit prompt and reference provenance in `docs/`, then update the catalogue and consuming pages together. Do not replace the manifest's existing entries with unrelated runtime metadata.

If smaller delivery images are needed later, keep their relationship to the full-resolution source explicit and check the rendered result. Dedicated models, textures and animation data should have their own runtime asset records when those assets are introduced; no model importer or asset-build system is claimed by the current project.

Keep development notes and prompt records outside `public/`. All files inside `public/` are deployment assets. The optional standalone exporter must embed the resources it needs or clearly remove links that require the separate site; verify the generated file after changing its source.

## 6. Checks that matter

| Concern | Practical acceptance check |
|---|---|
| Scale and purpose | A human, door, service route or cargo item gives consistent scale. Major forms have an identifiable structural or operational role. |
| Movement readability | From player height, the next descent, crest and objective remain understandable. Verify at movement speed, not only in a still image. |
| Collision | Every reachable solid-looking surface agrees with collision. Non-solid beacons read as light. Distant solid scenery remains beyond reachable map bounds, including jet-assisted approaches to the edges. |
| Objective contrast | Cyan home and amber enemy cues remain distinct from ambient light, with labels and geometry providing additional identification. |
| Performance | Compare renderer counters and frame behaviour at the same representative viewpoints on the same device. Reuse geometry/materials; record the measured cost before adding more repetition. The 60 fps target remains a measurement goal. |
| Site presentation | Briefing, lore and fieldbook images load from local paths; navigation works beneath the project URL prefix; small-screen text and controls remain usable; WebGL failure still permits reading the site. |
| Scope and fidelity | Captions distinguish concept art from gameplay. Report which procedural changes are present and which models, animations or systems remain proposed. |

Run `npm test` when simulation changes, and use the existing workflow checks for integration. Numerical checks do not establish visual quality or movement feel. For scene changes, inspect the browser and disclose a disabled graphics driver rather than marking the 3D pass as complete.

## 7. Next bounded tasks

**Relay Valley transformation:** [RELAY_VALLEY_READABILITY_SPEC.md](RELAY_VALLEY_READABILITY_SPEC.md) is the concrete level brief for plates 01 and 06–08. It requires material, lighting, outpost/service-kit and skyline work, with exact initial placement, collision, performance and perception checks. The station and weapon specs in [NEXT_BUILD.md](NEXT_BUILD.md) own gameplay; keep their transforms and state visible in the same authored world layout.

**Outpost kit:** establish one repeatable support, access module and surface family. Show the kit from both outposts and on a complete traversal. Keep skyline-only geometry outside the reachable area until a collision task brings it into play.

**Suit sheets:** produce front, side and rear views at a shared wearer scale, plus a skiing turn and landing pose. Resolve pressure closure, joint clearance, jet direction and boot contact before a detailed mesh. Distinguish classes through protection and equipment volume; test their outlines at expected play distances.

**First model:** select one resolved asset for a measured runtime trial. Demonstrate scale, material response, movement or animation where applicable, and rendering cost before expanding the asset library.

**Later interiors and vehicles:** begin only with a specific gameplay role or lore illustration task. Keep full base interiors, troop crowds and functional transports separate from the current solo movement exercise.
