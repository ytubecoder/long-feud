# Level world: three distance bands, a bigger Relay Valley, and enterable buildings

**Status:** Design for approval, 1 December 2026. Nothing here is built. Branch `level-look`.

This design replaces parts of [RELAY_VALLEY_READABILITY_SPEC.md](RELAY_VALLEY_READABILITY_SPEC.md); the list is in [section 11](#11-what-this-replaces). Where the two disagree, this document wins.

## 1. Intent

The valley should look like its paintings and be large enough to ski in. Today the map is 1,024 m square with the outposts 680 m apart and the boundary 172 m behind each one. The recorded straight downhill run peaks at ~134 km/h but averages about 21 m/s, so a crossing takes roughly half a minute, and a player who keeps going meets an invisible wall soon after. The ground is flat vertex colour, the outposts are a disc and a hologram, and the horizon is a ring of cones.

The owner wants three things, in their words:

- The level "aligned more to the way the art looks", especially the art for this level (plates 01, 06, 07, 08).
- A higher-fidelity background "to make them feel like they are in the map".
- Ground that looks like the artwork at a fidelity that is performant "but at the same time always allows users to feel the speed".

And one structural idea: the world is built in two or three **distance bands**, and whatever is generic about that is shared by every later level.

## 2. Goals, non-goals, anti-goals

**Goals**

1. A reusable level pattern: one level-definition file per map, read by generic terrain, material, backdrop and building code.
2. Relay Valley rebuilt on that pattern at about four times its current width.
3. Ground, light and sky that are recognisably plates 06–08 from player height.
4. A backdrop the player cannot reach, modelled closely on the plates.
5. Base buildings the player can walk, ski and jet through, with the flag in the open in front and the spawn point inside.
6. Speed stays readable everywhere: nothing in this work may make fast travel feel slower or the next slope harder to read.

**Non-goals**

- Inventory or refit stations, and anything else interactive. Another agent owns that. This design only reserves named places for them.
- New maps, or a general theory of map flow. A later map agent does that. Flow here is only what Relay Valley needs as a demo.
- Combat, health, weapons, multiplayer, AI.
- Doors, lifts, destructible or moving building parts.

**Anti-goals** (a build that does these has failed even if it runs)

- A painting stretched over the terrain or used as the ground's colour map.
- Scenery that looks solid and reachable but can be walked through, or an invisible wall where the ground looks open.
- Ground detail that reads as obstacles, shimmers at speed, or slides with the camera.
- A playable area cluttered with props. The middle band is for ski lines.
- A bigger map that only adds flat travel time.

## 3. Approaches considered

### 3.1 Making the map bigger

| Approach | Trade-off |
|---|---|
| **A. One mesh, coarser grid.** Keep ~257² vertices and stretch the cell from 4 m to 16 m. | Trivial to build. Collision facets become 16 m wide, small rollers vanish, and near ground looks faceted exactly where speed is read. |
| **B. Full-resolution heights, chunked drawing.** Keep the 4 m collision grid over the whole map; draw nearby chunks at 4 m and distant chunks coarser. | Contact stays as precise as today. Costs a chunk/level-of-detail drawing layer and a rule for seams. |
| **C. GPU clipmap.** Displace a camera-centred grid in the vertex shader from a height texture. | Cheapest to draw at any size. Hardest to keep visible ground and contact ground identical, and the most new machinery. |

**Chosen: B.** It is the only one that keeps the project's core rule, that what you ski on is what you see, without new rendering machinery. A is ruled out by the speed-feel goal. C is more than a 4 km demo map needs.

### 3.2 Making the ground look like the art

| Approach | Trade-off |
|---|---|
| **A. Painted or generated texture pages** tiled over the terrain. | Rich close up. Repeats visibly over 4 km, cannot follow the landform, and needs image assets with provenance. |
| **B. Procedural material** computed from world position, height and slope. | Bands and deposits wrap the real hills as in plate 06, never repeat, cost no downloads. Fine grain made from pure shader noise can sparkle at distance. |
| **C. Hybrid:** B for broad and medium scales, plus one small tiling grain texture for the finest scale. | The grain texture gets proper mip filtering, which is what stops sparkle at speed. One small generated asset. |

**Chosen: C.** The plates' character is in the medium scale (contour-following pale, rust and violet strata), which only a landform-aware material can produce. The fine scale is where speed is felt, and filtered texture is the stable way to draw it.

### 3.3 Making the backdrop

| Approach | Trade-off |
|---|---|
| **A. Painted panorama** on the sky dome. | Closest to the paintings in a still. No parallax, so across 4 km of travel it reads as wallpaper; needs a new 360° image. |
| **B. All geometry:** modelled ridges and megastructures with haze. | Correct parallax and lighting. Fidelity limited by triangle budget. |
| **C. Hybrid:** shader sky with cloud bands, layered ridge geometry, and modelled megastructures. | Parallax where the eye checks it (structures, ridges); painterly softness where nothing moves (sky). |

**Chosen: C.** Feeling "in the map" depends on the landmark shifting correctly as you travel.

### 3.4 Making buildings solid

| Approach | Trade-off |
|---|---|
| **A. Raise the heightfield** into building shapes. | No new collision. Cannot make a room, a roof over a floor, or a doorway. Ruled out by the ask. |
| **B. Simple solid pieces** (boxes and ramps), each both drawn and collided with. | Enough for Tribes-style bases. Shapes are blocky; curves are faked visually on top of a simpler solid. |
| **C. Arbitrary triangle-mesh collision.** | Any shape. Far more code, more ways to snag or tunnel at ski speed. |

**Chosen: B.** One list of pieces drives drawing, player contact and shot blocking, so they cannot disagree.

## 4. The pattern: three distance bands

Every level is described in these three bands. Generic code implements the bands; a level file supplies the content.

| Band | Reachable | What it holds | Fidelity rule |
|---|---|---|---|
| **Core** | Yes | Bases, flags, spawn, the few buildings, the contested ground between bases | Human-scale detail. Every solid collides. |
| **Middle** | Yes | Open terrain shaped for long ski lines. Flush markings at most; no solid props by default | Ground material and landform only. |
| **Backdrop** | No | Ridges, megastructures, sky | Highest silhouette and lighting fidelity; no collision, no interaction. Closely follows the level's paintings. |

The middle band ends at the **mission boundary**, modelled on the Tribes out-of-bounds grid. It is a line players can cross, not a wall:

- **Grid:** a translucent curtain of hexagonal cells stands on the boundary. It is invisible from a distance and fades in as a player comes within about 150 m, brightest where they are heading. It is drawn only near the player and tall enough that it cannot be seen over. It is not solid: players and shots pass through.
- **Countdown:** being outside the mission area starts a countdown, 6 seconds to begin with. "Outside" is a test of horizontal position at any height, not contact with the curtain, so flying over changes nothing. The countdown and a "return to the mission area" notice stay on the HUD the whole time the player is outside or the timer is below full. Coming back inside stops it, and it refills at one second per second, so hopping in and out does not reset it. The run clock keeps running throughout.
- **Death:** at zero the attempt fails: the run stops and waits for a restart. This is the outcome the combat spec already defines for death (its section 8), so both branches agree. It applies in every phase except a completed run, which stays complete. While an attempt is failed or complete the player is not moved at all, so a failed skier cannot coast on into the terrain edge. It is not a silent teleport back to spawn.
- **Flag:** a carried flag goes back to its stand the moment its carrier leaves the mission area, and the run returns to the outbound phase with the enemy standard shown again (Tribes 2 dropped the flag at the edge; with one player a dropped flag has no one to return it).
- **Skirting:** short excursions are meant to work. A route may clip outside for a few seconds and come back.
- **Ground beyond:** real, collidable terrain continues about 510 m past the grid and rises toward the terrain edge, so nothing visibly ends at the line. The margin is sized to the countdown: 6 seconds at 70 m/s is 420 m. There is no invisible stop anywhere. A player who still reaches the last 20 m of terrain fails the attempt at once; the old position clamp remains only as a numeric guard behind that. The rising ground inside the terrain square is collidable terrain; the backdrop's ridge meshes begin outside the square and continue its shape.

The boundary shape, countdown length and flag rule are level-definition values. The timer runs in the fixed-step game code, with no renderer involvement.

*Source and its limits:* Tribes 2 drew a green out-of-bounds grid at the mission-area edge that players could pass through, and a flag carrier who crossed it lost the flag there ([playt2.com guides](https://playt2.com/guides)); a later retrospective calls that grid "simply a suggestion" compared with Tribes: Vengeance's invisible wall ([Goldhaber](https://medium.com/@FishStix/tribes-the-most-influential-first-person-shooter-you-never-played-9be38258910e)). The hexagonal cells and the countdown-then-death rule are this project's choices, requested by the owner; I found no source confirming a death countdown in the original games.

```
            backdrop: ridges, relay megastructure, sky        (unreachable)
   ┌─────────────── mission boundary (grid) ───────────────┐
   │   middle band: open ski ground, outer loop routes      │
   │      ┌──────────────── core ────────────────┐          │
   │      │ [base]─flag   bowl  ridge  bowl  flag─[base]    │
   │      └──────────────────────────────────────┘          │
   │                                                        │
   └────────────────────────────────────────────────────────┘
```

### 4.1 Level definition

One plain-data module per map, for example `public/levels/relay-valley.js`, with no renderer or DOM imports. It supplies:

- terrain size, collision grid and mission-area shape
- for each base, as separate values: flag position, apron centre and radius, spawn position and facing, and the start region whose exit starts the run clock (the base building plus its apron)
- practice-target positions and any route markers, which today are hard-coded in `game.js` and `main.js`; markers in the new level are flush with the ground
- the height function and the band extents. The height function must give a level pad under each apron and building, and must be unchanged by a half-turn about the map centre so the two bases are equal (today's rollers are not)
- ground material parameters (palette, strata, deposit scales)
- sun, fill and haze settings
- the backdrop recipe (ridge layers, megastructure placements)
- the list of solid pieces and named anchors (section 8)

`terrain.js`, `physics.js` and `game.js` stay free of renderer code and take their map from the level definition instead of module constants. Generic modules own behaviour; the level file owns numbers.

## 5. Relay Valley at the new size

These numbers are my proposal. They live in the level definition and are expected to be tuned by the measured runs in section 10.

| Quantity | Today | Proposed |
|---|---|---|
| Terrain square | 1,024 m | 4,096 m (4× width, 16× area) |
| Mission area (inside the grid) | 1,014 m | 3,072 m square, centred |
| Collision grid | 4 m | 4 m, unchanged |
| Base to base | 680 m | 1,800 m flag to flag (flags at x = ±900, z = 0) |
| Open ground behind each base | 172 m | about 635 m to the grid, then about 510 m more |
| Core band | whole map | roughly \|x\| ≤ 1,100, \|z\| ≤ 600 |
| Edge | invisible clamp | hexagonal grid, countdown, then death; see section 4 |

The landform keeps the valley's existing idea and the plates' rounded shapes, enlarged: base on a shoulder, long descent into a bowl, a central ridge with a saddle, a mirror bowl, the climb to the far base. Hills grow wider by more than they grow taller, so descents are longer rather than steeper.

**Routes** (ski lines, not painted lanes):

- **Direct:** over the central saddle. Shortest; costs jet energy at the crest.
- **Inner flanks:** around either end of the central ridge. The default novice line.
- **Outer loops:** through the middle band north and south. Longest, with the biggest descents and the highest arrival speed.

**Where things happen:** capture at the open flag stand in front of each base; fights expected at the saddle and on the two base approaches; the middle band is for building and carrying speed.

**Timing target:** a light-suit reference run on the inner flank takes 60–90 seconds one way. Today's recorded jets-off run averages about 21 m/s; longer descents and jets should lift that to 20–30 m/s over 1,800 m. If the measured run falls outside the target, move the bases in the level file, not the physics.

The reference run is a numeric input tape (per-tick keys and heading) checked in with the terrain analysis tool before anyone tunes base positions: light suit, ski held, steering along the north inner flank, with short jet burns to clear crests and make the final climb. It does not pass through the waystation. The clock runs from leaving the home start region to touching the enemy flag. The existing jets-off straight descent is kept as a second measurement of raw downhill speed.

## 6. Terrain drawing

- Heights are stored once at 4 m over the whole map (1,025² samples, about 4 MB). `heightAt` and `normalAt` keep their exact-triangle behaviour.
- `terrain.js` keeps exporting `WORLD_SIZE`, `GRID_SPACING`, `HOME` and `ENEMY`, now read from the level definition. `HOME` and `ENEMY` mean each base's **spawn** position, since the code and the combat spec use `HOME` as where a player starts and restarts; flag and apron positions get their own names. The whole-map triangle list (`getTerrainMeshData`) is removed: at this size it would cost about 50 MB. It is replaced by an accessor that generates the collision triangles for a range of cells from the height array, with today's winding (`a-c-b`, `b-c-d`), so a sweep hits the same surface the player skis. Tests that assert the old mesh layout are rewritten against the accessor.
- The view is drawn in square chunks at a level of detail chosen by distance. The full-detail ring, where drawn triangles are the collision triangles, reaches at least four seconds of travel at 60 m/s, so 240 m, because that is the distance at which the next crest is read. Beyond it, coarser chunks may simplify, but they take their shading normals from the full-resolution heights so light does not pop as a chunk refines.
- **This narrows an existing rule.** `AGENTS.md` says visible mesh and contact use the same triangles. That now holds within the near ring only. The rule file is updated when this lands.
- Seams between detail levels must not show cracks or pop visibly at ski speed.
- Chunks at the same detail level are merged into a few meshes; one draw per chunk would break the draw-call budget.
- The exterior ground and first backdrop ridge continue the outer terrain's shape and material, so there is no visible edge to the ground.
- Camera range, haze and depth precision are re-set for a world about four times deeper. The builder chooses the method, with one constraint: the 0.08 m near distance that keeps the first-person launcher from clipping must survive.
- Stage 1 also makes the minimum backdrop changes needed to not look broken at the new size: the sky follows the camera, haze is retuned so the far base is visible, and the edge skirt and cone ring are removed in favour of a plain placeholder ridge.

**Budget, to be revised with measurements:** at most 350,000 terrain triangles in view; at most 150 draw calls for the whole scene.

## 7. Look

### 7.1 Ground (plates 06 and 07)

One material for all reachable ground, driven by world position, height and slope. Nothing scrolls with the player.

| Scale | What the plates show | Treatment |
|---|---|---|
| Broad, 100 m+ | Lit warm shoulders, cool violet basins | Height and slope tint; low sun does most of the work |
| Medium, 5–60 m | Pale wind-polished crests, plum troughs, striations that follow the contours and streaks that run down the fall line | Crest/trough tint from a per-vertex landform reading; contour striations and fall-line streaks keyed to slope |
| Fine, 0.2–2 m | Cracked mineral crust | One small tiling grain texture (colour and shallow normal), generated by a script in `tools/`, mip-filtered with bounded anisotropic filtering for oblique views, fading out with distance, and recorded in the art manifest |

*Owner decision, 4 December 2026: match the Relay Valley paintings (plates 01, 06, 07, 08).* The red strata and deposit marbling are retired: on this gentle landform (most slopes under 8°) they read as camouflage and hid the relief. The ground is now one violet family: lavender body, near-white crests and windward shoulders, deep plum troughs, no red. Colour comes from the landform: `public/terrain-chunks.js` gives every vertex a crest-to-trough reading (`shape`) from the full-resolution heights at 32, 64 and 128 m, so all detail levels shade a crest alike. Lighting uses a relief-exaggerated normal (drawing only, strongest on the gentlest slopes) with a warm key and cool shade, so slope direction reads at a glance. Steeper faces carry denser contour striations (iso-height lines, faded on flats and with distance) and fall-line streaks within about 340 m, so steepness and downhill read at speed. Beyond the mission boundary the same ground loses that teaching layer, greys and takes extra haze. The backdrop ridges use the same light (with their own layer colours), so the terrain edge has no seam.

Fine detail stays shallow and low contrast: it must never read as ankle-high rock. Flag colours and the crosshair stay the highest-contrast things on screen.

### 7.2 Light and air

A low warm sun from one side of the valley with a cooler, weaker fill, as in every valley plate. *Owner decision, 4 December 2026:* the sun now sits at 26° elevation, azimuth 245° (south-south-west), across the base-to-base axis so both travel directions get raking side light rather than one direction being flat front light. Haze thickens with distance toward the horizon colour so the three bands separate by tone. No terrain-wide shadows. Buildings get grounding (a contact-shadow treatment the builder chooses) so they do not float.

### 7.3 Backdrop (plates 01, 06, 08)

- **Sky:** peach-to-lilac gradient with soft horizontal cloud bands and a sun glow, drawn in a shader. *Owner decision, 4 December 2026:* pale lavender haze on the horizon (equal to the fog colour), apricot band under the sun and rose away from it, a darker dusty-lavender zenith, streaked peach cloud, and three far blue-violet ranges drawn in the dome so every direction has a skyline. Cloud density and the skyline are baked once at load into two small seamless textures (1024 × 256 and 1024 × 1), so the per-pixel sky cost stays near the old gradient.
- **Ridges:** two or three layers of mineral ridges beyond the terrain square, each bluer and hazier; the far layer breaks into peaks. They replace the cone ring and are lit by the ground's light.
- **The Quiet Works, east:** the dominant landmark. A great arch, a pair of tall tapered towers, a long viaduct at their feet, and a ring gantry around the main tower. Large clean masses first; warm gallery lights sparse.
- **A minor works, west:** one smaller, clearly different silhouette, so each direction of travel has its own landmark.

Budget: about 60,000 triangles for the whole backdrop. No backdrop piece has any part inside the terrain square.

## 8. Buildings

### 8.1 Solid pieces

A pure module (for example `public/solids.js`) holds a level's solid pieces and answers four questions:

- What supports a body at this point, and with what surface direction? (floors, roofs, ramps)
- What does a standing body of this radius and height hit when it moves from here to there? (walls, ceilings)
- Where does a small sphere swept along this straight path first hit a solid? A radius of zero gives a plain line test. (shots and line of sight)
- How far is this point from the nearest solid surface? (blast falloff and cover)

Pieces are boxes and ramps, turned to any compass heading. The drawn mesh for a piece is generated from the same record. Decorative trim may be added on top only if it stays within 0.15 m of the solid it dresses.

Movement rules indoors, all inside the existing fixed-step physics:

- A floor, roof or ramp is ground exactly like terrain: walking, skiing and jump edges behave the same.
- A wall removes only the motion into it; motion along it is kept, so a skier grazes a wall rather than stopping dead.
- A ceiling stops upward motion and nothing else.
- Steps up to 0.3 m are walked over. A parapet is a wall 1.1 m high, never a step.
- The body tested against solids is the capsule the combat spec gives each suit (radius/height 0.35/1.80, 0.38/2.00, 0.42/2.20 m). Terrain contact stays a point at the feet, as today.
- A support only catches a body whose feet reach it from above. It never pulls a jumping or jetting player down onto the nearest surface.
- When one substep meets two surfaces, the earliest contact is resolved first and the remaining motion continues from there, so a corner is slid around, not stuck on.
- Under every building footprint the level's heightfield is cut below the building's floor, so terrain never pokes through a room and the floor piece is the support. This applies to the two bases only; the waystation's floor is flush with the uncut ground. Starting and restarting place the player on the spawn room's floor piece, not at terrain height, which under a cut would be below the floor.
- No piece is thinner than 0.5 m. Wall and ceiling contact is a swept test along the motion, not a check of the end position: at the 220 m/s guard speed one substep travels about 0.6 m, which a position check would tunnel through.

The combat branch (`peon/lf-disc-hp`) has uncommitted code that indexes the whole-map triangle list, sweeps small spheres against it, and tests cover with a ray. Stage 1 of this branch removes that list, so it breaks that code as written; the cell-range accessor above is its replacement. This branch also connects the existing placeholder projectile to the solid sweep. Whichever branch reaches `main` second adapts to the other; if combat lands first, this branch does the adapting.

### 8.2 The base (plate 08)

Both bases are the same building mirrored; only colour markings differ.

- **Flag stand:** stays in the open on the existing 19 m apron. The protected lane runs along the base-to-base axis, straight through the flag: nothing solid within 10 m either side of that line for 60 m before and after the flag, so a full-speed grab from the direct and flank routes carries on past the base.
- **Base building:** behind the apron and to one side of that lane, as plate 08 shows it, set into the rising ground. It never crosses the lane, and no part of it, roof included, comes within 12 m of the flag, so nothing on the building is inside the 9 m capture reach. About 40 m × 22 m, with its opening facing the apron at an angle. The two bases are placed by half-turn symmetry about the map centre, so neither side has the building on its easier flank.
  - **Bay hall:** about 18 m wide, 14 m deep, 6 m high, with a 9 m × 4.5 m opening onto the apron.
  - **Spawn room:** about 8 m × 8 m off the hall. The player starts here facing the door; each base has its own facing, since the two buildings point opposite ways.
  - **Side corridor:** 4 m wide to a second exit on the flank, so the hall is not a dead end.
  - **Roof terrace:** reachable by a ramp and by jet; solid to land on; 1.1 m parapet; looks out over the apron.
  - **Station anchors:** two named, empty positions in the hall. Each is wall-backed, reserves 2 m × 1 m × 2.5 m and a clear floor 4 m wide × 3 m deep in front, and has a sightline to the hall opening. That is deliberately a little larger than the terminal body (about 1.4 × 0.8 × 2.4 m) and service area (4 × 2 m) in the existing specs. The station spec's first version uses one station per base; the second anchor is a spare. Nothing is built on them here, and the station spec's own text is left to its owner.
- **Clearances:** every doorway at least 3 m wide and 3.5 m high; every corridor at least 4 m wide. All three suits pass everywhere.
- **Look:** pale ceramic panels with graphite joints, chamfered corners, a warm lit interior visible from outside, a short mast on the roof. Interior light comes from glowing strips and ambient fill only; real point lights would also light the terrain outside.

### 8.3 Midfield waystation (my addition; strike it if unwanted)

One small roofed, open-sided platform on the central saddle, about 16 m × 10 m with openings at least 8 m wide and 5 m high, built from the same kit. It gives the saddle fight some cover and a landmark, and it tests skiing through a building at speed. Nothing else solid is placed in the core.

## 9. Order of work

Each stage ends playable and could merge on its own.

| Stage | Delivers | Main files |
|---|---|---|
| 1. Big valley | Level definition, 4,096 m heights, chunked drawing, mission boundary with grid and countdown, moved bases, updated tests and terrain analysis | `levels/relay-valley.js`, `terrain.js`, new terrain-view module, `main.js`, `world-art.js` (minimum fixes), `physics.js` (bounds only), `game.js` (constants and boundary timer), HUD, `tools/analyze-relay-valley.mjs` |
| 2. Ground and light | Ground material, grain texture and its generator, sun/fill/haze | new ground-material module, `world-art.js`, `tools/` |
| 3. Backdrop | Sky, ridge layers, the two works | `world-art.js` or a new backdrop module |
| 4. Buildings | Solid pieces, indoor movement, both bases, spawn inside, waystation, projectile blocking | `solids.js`, `physics.js`, `game.js`, new building-view module |

**Coordination with the combat branch.** Combat has uncommitted edits to `physics.js` and `game.js`. Stage 1 changes the terrain interface and the terrain setup in `main.js`, both of which that branch reads, so stage 1 is not a conflict-free merge; stages 2–3 are. Stage 4 changes the movement step itself, so it starts from a `main` that already contains the combat merge, or is rebased onto it before review.

## 10. Evidence required

- `npm test` passes, with new tests for full-map height sampling, the mission boundary (countdown start, stop, refill, death, flag return), and each solid-piece rule in 8.1 (support, wall slide, ceiling, step, no pass-through at guard speed, segment hits).
- `docs/maps/terrain-review.json` and its figure are regenerated for the new map, including the reference run time against the 60–90 second target.
- Real WebGL captures from saved poses: each base looking out, each bowl, the saddle, one outer loop, inside the bay hall looking out, and the roof. Each is paired with the plate it answers.
- A skiing capture along one inner-flank run showing no cracks, popping or shimmer.
- All three suits walk every doorway and corridor, land on the roof, and ski through the waystation without snagging.
- Measured draw calls, triangles and frame times at 1920×1080, and at 3440×1440 where a device allows, on a named device, against the budgets above. A missed budget is reported, not hidden. The old spec's "within 10% of baseline" check is dropped: a map with sixteen times the ground has no comparable baseline.
- The five-player perception trials kept from the old spec judge the finished look, but they do not block a merge; until they are run they are listed as outstanding. The indoor blast-jump check belongs to the combat work after both branches are merged.
- The terrain review samples the larger map at 32 m, to keep the committed file small.
- `public/standalone.html` regenerates and runs.

## 11. What this replaces

In [RELAY_VALLEY_READABILITY_SPEC.md](RELAY_VALLEY_READABILITY_SPEC.md):

- **Map size and shape frozen** (§1, RV-06 "conditional route reshaping"): replaced by section 5.
- **Outpost kit and open-fronted service bay with fixed coordinates** (§7.1, RV-04): replaced by section 8.2. Station placement is decided by the station work, using the anchors.
- **Remote relay bounds and skyline numbers** (§7.3): replaced by section 7.3, since all distances change.
- **Cost envelope** (§9): replaced by the budgets in sections 6 and 7.3.

Still in force from that document: the three-scale surface reasoning (§5), world-anchored detail, the camera rules (§8), the ban on using a painting as a texture, and the perception trials (§11), which remain the way to judge the result with players.

## 11a. Overlap with later documents (added 2 December 2026)

Two pieces of work landed on `main` after this design was written. Both cover ground this design also covers. These are my calls on how they fit; none is built yet.

| Other work | Overlap | Resolution |
|---|---|---|
| [PLAN_MAP_SET.md](plans/PLAN_MAP_SET.md) — map format in `public/maps/<id>.js`, loader, five maps | Its map definition and this design's level definition (section 4.1) are the same idea under two names. It also fixes world size at 768–1,536 m, keeps `getTerrainMeshData`, and migrates Relay Valley "bit-identical" at 1,024 m with flags at ±340. | This design wins on size, boundary and terrain interface, because the owner asked for the larger valley and the grid boundary after that plan was written. The map-set plan wins on file location and field names: when its MS-1 runs, the level definition moves to `public/maps/relay-valley.js` and takes that format, extended with the fields it lacks (mission area, boundary values, separate spawn/flag/apron, band extents). Before MS-0 is dispatched, that plan needs its size limit raised, its golden baseline taken from the 4,096 m valley, and `getTerrainMeshData` replaced by the cell-range accessor. |
| Stations simulation (branch `peon/lf-stations-sim`, milestone C) — `public/collision.js` with box solids and `public/world-layout.js` placing a service bay at each base | Stage 4 of this design also adds solid pieces (`public/solids.js`) and a base building. Two collision modules would be a defect. The bay is placed relative to the old base positions. | Stage 4 does not create `public/solids.js`. It extends whichever collision module is on `main` when it starts, adding ramps and the swept capsule test if they are missing. The service bay becomes part of the base hall of section 8.2: its station sits on one of the two station anchors. Stage 4 therefore starts only after the stations work has merged. |

Stage 1 (now in progress) is unaffected except for the file path, which is corrected when MS-1 runs.

## 12. Left to the builder

- The height function's exact shape, within section 5's sequence and timing target.
- Chunk size, detail levels and the seam method.
- Shader structure and the grain texture's generation method.
- The depth-range method for the deeper world.
- The contact-shadow treatment for buildings.
- Exact building dimensions within the stated clearances, and the trim.
- Whether backdrop and building views are new modules or extensions of `world-art.js`.
