# PEON_REPORT — Stage 4 buildings

Branch `peon/lf-buildings`. No `public/solids.js`. Solids extend `public/collision.js`. The level file lists the pieces. `public/building-view.js` draws that same list.

## What changed

- `public/collision.js` — box and yaw-only ramp pieces: support, wall slide that keeps tangential speed, ceilings, a 0.45 m step-up, and a swept capsule along the whole motion. Ramp support and segment line of sight use the wedge. `combat.js` is unchanged, so a ramp's projectile hit is still that ramp's AABB.
- `public/physics.js` — contact step only. `supportUnder` replaces the old deck sample at the start and end of `integrate`. `options.solids` is threaded through. Omitted means every solid. `[]` means none, so a clear route stays on the heightfield. Feet on a deck snap to the deck top with no extra skin. Terrain still uses `heightAt + SKIN`.
- `public/world-layout.js` — the service bay is unchanged in size and anchor. Its back wall is split into two pieces so the mouth into the hall is a doorway. `allSolids()` is the bay boxes plus the level solids, returned as a shallow copy.
- `public/levels/relay-valley.js` — home pieces, the enemy half-turn, the waystation, spawn rooms, station anchors, passage centrelines, and an extra start-region rectangle for the hall mass. Spawn coordinates and the bay anchor are the old ones. `bases.home.facing` is −π/2 and `bases.enemy.facing` is +π/2, so spawn looks at the door. Bay facing is still the look from the bay toward the flag. `inStartRegion` is apron disc, or the old building pad box, or the new hall footprint. `game.js` was not edited. `terrain.js` was not edited: the pads are already flat at 55 m, and floors sit on that pad.
- `public/building-view.js` — new. Four merged meshes from the collision pieces: ceramic body, team trim, warm interior faces, one contact-shadow set.
- `public/main.js` — call sites only. The per-box bay meshes and the per-frame station HP tint are gone. `createBuildingView(scene, allSolids())` replaces them. `window.longFeudDiagnostics()` includes `buildings: buildingView.stats()`.
- `tests/buildings.test.mjs` — new, 17 tests.
- `tests/ui-state.test.mjs` — aim only. See below.
- `public/standalone.html` — regenerated.

Not edited: `public/terrain.js`, `public/game.js`, `public/stations.js`, `public/combat.js`, weapons, loadouts, `public/terrain-view.js`, `public/ground-material.js`, `public/backdrop.js`, `public/boundary-grid.js`, `tests/collision.test.mjs`, `tests/stations.test.mjs`, `tests/physics.test.mjs`, `tests/game.test.mjs`, `tests/terrain.test.mjs`, `tools/reference-run-tape.json`, `docs/maps/**`.

## Why

Spec 8.1–8.3 and section 11a. The stage brief overrides two numbers: step height is 0.45 m (spec 8.1 says 0.3 m), and doorways are at least 4.0 m wide and 3.5 m high (spec says at least 3 m). Hand grenades are out of scope: `public/throwables.js` is not on this branch. Projectiles, blasts and line of sight go through the collision queries that already exist.

## Decisions and dimensions

The spec leaves placement to the builder. These are the calls.

**Step and doors.** `STEP_HEIGHT` is 0.45. A 0.5 m rise is not climbed. The 1.1 m parapet is a wall. Door minimums used here are 4.0 m wide and 3.5 m high. Actual openings:

| Opening | Width | Clear height |
| --- | --- | --- |
| Spawn door (full east face, no lintel) | 4.9 m | 6.2 m |
| Bay mouth, between the piers | 5.0 m | 4.6 m (roof underside 59.6, pad 55) |
| Bay back doorway into the hall | 4.2 m | 4.6 m |
| Side corridor | 4.0 m | 4.2 m (roof underside 59.2) |
| Hall east opening into the corridor | 4.0 m | 5.8 m to the hall roof underside at 60 |

**Two masses, not one building across the lane.** The flag lane stays empty of base solids. The spawn room is north of the lane. The hall and the existing bay are south of it. A single joined footprint would cross `|z| <= 10` inside the 60 m window the old collision tests sample, and the stored golden traces leave the spawn toward the east. The spawn room is therefore shallow: interior 3.5 m east-west by 4.9 m north-south by 6.2 m high, not an 8×8 room. The player still spawns inside, on the floor, facing the door.

**No height cut.** Both masses sit on the existing pad, where `heightAt` is exactly 55. Floor box tops are 55. A box top within 0.02 m of `heightAt` is not a second support, so the player stands on the terrain sample. Feet rest at 55.035 (`SKIN` is 0.035), which is within 0.05 m of the floor top. `heightAt(x, z) === heightAt(-x, -z)` is unchanged because `terrain.js` is unchanged. A 1 m grid over every floor footprint stays at or under the floor top plus 0.02 m.

**Hall.** About 18 × 14 × 6 m, beside the lane, never across it. The back chamber is x −900..−882 (18 m) and z −28..−22 (6 m). The bay in front of it is x −894..−882 and z −22..−14 (8 m). Together the depth is 14 m (z −28..−14) and the roof top is 60.8, 5.8 m above the pad. Hall roof underside is y 60. The hall slab's role is `deck`, not `roof`, so the existing bay roof walk-off test still finds only `home-roof`.

**Ramp.** Home ramp origin (−891, 55, −44), length 16 m, width 6 m, rise 5.8 m, yaw π, thickness 0.6 m. Angle is atan(5.8/16) ≈ 19.9°. Uphill is +Z, from the apron side up to the hall's south edge. Crest is flush with the roof at 60.8. AABB is x −894..−888, y 54.4..60.8, z −44..−28. The solid is the wedge under the surface, so a skier on the surface is not overlapping it. Enemy ramp is the half-turn (yaw wraps to 0).

**Parapet.** 1.1 m, y 60.8..61.9, on the north bay lip, the west edges, and the south hall edge with a gap for the ramp. There is no east parapet: the old roof test walks east off `home-roof` and must fall.

**Mast.** A real solid, not decoration: x −897.2..−896.6, z −25.3..−24.7, y 60.8..63.0 (0.6 × 0.6 × 2.2 m) on the hall roof.

**Waystation.** Five pieces on the direct-route saddle: four 0.8 m posts and a roof, no floor slab, no excavation. Roof x −8..8, z −5..5 (16 × 10 m). Roof bottom is the max of the local `terrainHeight` on a 1 m grid over that footprint, plus 5 m: y 54.202038338088876 .. 54.80203833808888. Post centres (±7.2, ±4.6). Inner faces at |z| = 4.2, so the gap along z is 8.4 m and the gap along x is 13.6 m. The strip |z| <= 3 (6 m) is empty. Posts are buried 0.5 m into the local ground. The waystation is closed under the half-turn, so it is not duplicated. It sits near x = 0, outside the unmodified collision test's 60 m spawn window.

**Service bay kept.** Anchor stays at the centre of the open front edge: home (−888, −14), enemy (888, 14). Home bay facing 2.4329663814621227, enemy −0.7086262721276703. Terminal, service volume and approach rects are unchanged. Station id `station-b` is that terminal. The damage box is still the piece with role `terminal`.

**Station anchors (not solids).**

| Anchor | x | y | z | yaw |
| --- | --- | --- | --- | --- |
| home station-a (spare, wall-backed) | −889.2 | 55 | −26.7 | π |
| home station-b (live terminal) | −888 | 56.2 | −14 | π |
| enemy station-a | 889.2 | 55 | 26.7 | 0 |
| enemy station-b | 888 | 56.2 | 14 | 0 |

Home station-a reserve: x −890.2..−888.2, y 55..57.5, z −27.2..−26.2. Clear floor in front: x −891.2..−887.2, z −26.2..−23.2. Enemy reserve and clear are the half-turn of those.

**Spawns and facing.** HOME (−934, 20), facing −π/2 (east, at the door). ENEMY (934, −20), facing +π/2. Flags stay (−900, 0) and (900, 0). Apron radius stays 19. The terrain building pad box is unchanged: home x −978..−906, z 6..40. That box is a height pad, not a solid.

**Spawn rooms.**

| | Interior | Floor | Ceiling underside | Door point |
| --- | --- | --- | --- | --- |
| home | x −935.5..−932, z 18.6..23.5 | 55 | 61.2 | (−931.2, 56.7, 21.05) |
| enemy | x 932..935.5, z −23.5..−18.6 | 55 | 61.2 | (931.2, 56.7, −21.05) |

**Start region.** Still "building plus apron". Extra home rectangle: x −901.2..−873.2, z −44.6..−13.0. Enemy is the half-turn. (−880, 0) stays outside the union, so the staging test's departure point is still a departure. Leaving the region starts the run clock once. `game.js` was not edited.

**Passages** (feet y = 55, sampled every 0.25 m):

| id | from | to |
| --- | --- | --- |
| home-spawn-door | (−934.6, 21.05) | (−929, 21.05) |
| home-corridor | (−886, −24) | (−870, −24) |
| home-bay-mouth | (−889.55, −24) | (−889.55, −8) |
| enemy-spawn-door | (934.6, −21.05) | (929, −21.05) |
| enemy-corridor | (886, 24) | (870, 24) |
| enemy-bay-mouth | (889.55, 24) | (889.55, 8) |

The bay-mouth line is at x = ±889.55 so the heavy capsule (radius 0.42) clears the west pier (ends at −890.5) and the terminal (starts at −888.7).

**Half-turn.** Enemy box: minX' = −maxX, maxX' = −minX, minZ' = −maxZ, maxZ' = −minZ, y unchanged, yaw' = atan2(sin(yaw+π), cos(yaw+π)). Twins match on mirrored bounds and yaw, not on the id suffix (the home west pier mirrors onto the enemy east pier). Tolerance in the test: 0.01 m and 1e-6 rad.

**Home piece bounds.** Enemy copies are the half-turn and are not listed again. Bay pieces come from `world-layout.js`:

| id | role | min | max |
| --- | --- | --- | --- |
| home-pier-west | pier | (−894, 55, −22) | (−890.5, 60.8, −14) |
| home-pier-east | pier | (−885.5, 55, −22) | (−882, 60.8, −14) |
| home-back-west | back | (−894, 55, −22) | (−890.1, 60.8, −21.2) |
| home-back-east | back | (−885.9, 55, −22) | (−882, 60.8, −21.2) |
| home-roof | roof | (−894, 59.6, −22) | (−882, 60.8, −14) |
| home-terminal | terminal | (−888.7, 55, −14.8) | (−887.3, 57.4, −14) |
| home-spawn-floor | floor | (−936.3, 54.5, 18.6) | (−932, 55, 23.5) |
| home-spawn-west | wall | (−936.3, 54.5, 18.6) | (−935.5, 61.2, 23.5) |
| home-spawn-south | wall | (−935.5, 54.5, 17.8) | (−932, 61.2, 18.6) |
| home-spawn-north | wall | (−935.5, 54.5, 23.5) | (−932, 61.2, 24.3) |
| home-spawn-roof | ceiling | (−936.3, 61.2, 18.6) | (−932, 62, 23.5) |
| home-hall-floor | floor | (−900, 54.5, −28) | (−882, 55, −22) |
| home-hall-south | wall | (−900, 55, −28) | (−882, 60.8, −27.2) |
| home-hall-west | wall | (−900, 55, −27.2) | (−899.2, 60.8, −22) |
| home-hall-east | wall | (−882.8, 55, −27.2) | (−882, 60.8, −26) |
| home-hall-roof | deck | (−900, 60, −28) | (−882, 60.8, −22) |
| home-corridor-floor | floor | (−882, 54.5, −26) | (−874, 55, −22) |
| home-corridor-north | wall | (−882, 55, −22) | (−874, 60, −21.2) |
| home-corridor-south | wall | (−882, 55, −26.8) | (−874, 60, −26) |
| home-corridor-roof | deck | (−882, 59.2, −26) | (−874, 60, −22) |
| home-parapet-north | parapet | (−894, 60.8, −14) | (−882, 61.9, −13.2) |
| home-parapet-west | parapet | (−894.8, 60.8, −22) | (−894, 61.9, −14) |
| home-parapet-hall-west | parapet | (−900.8, 60.8, −28) | (−900, 61.9, −22) |
| home-parapet-south-west | parapet | (−900, 60.8, −28.8) | (−894.4, 61.9, −28) |
| home-parapet-south-east | parapet | (−887.6, 60.8, −28.8) | (−882, 61.9, −28) |
| home-mast | mast | (−897.2, 60.8, −25.3) | (−896.6, 63.0, −24.7) |
| home-ramp | ramp | AABB (−894, 54.4, −44) | (−888, 60.8, −28) |

Waystation posts (0.8 m, top at the roof underside):

| id | min y | max |
| --- | --- | --- |
| waystation-post-ne | 48.66795375670567 | (7.6, 54.202038338088876, 5) |
| waystation-post-se | 48.66434194823226 | (7.6, 54.202038338088876, −4.2) |
| waystation-post-nw | 48.66434194823226 | (−6.8, 54.202038338088876, 5) |
| waystation-post-sw | 48.66795375670567 | (−6.8, 54.202038338088876, −4.2) |

**12° ski.** The valley has no exact 12° plane, and `terrain.js` was not edited to make one. The test builds a 12° ramp in the air (length 48, rise = 48·tan(12°), y = 120, yaw 0) and skis it for 3 s with `solids: [ramp]`. It compares that speed with a ski from (−792, 40), yaw fixed from the initial terrain normal, `solids: []`. The comment in the test records that this patch stays between 11.95° and 12.42° over the 3 s. The test requires the start slope within 0.35° of 12 and the two speeds within 2%. It passed.

**Sweep.** Substeps were already `max(1, ceil(dt/FIXED_DT), ceil((speed+65·dt)·dt/0.65))`, capped at 128. The capsule is swept from the pre-move feet to the post-move feet. Hits whose normal.y > 0.7, and boxes whose top is within the step height of the origin feet, are not walls. A light suit at 90 m/s cannot cross a 0.8 m wall. None of the three suits can at 60 m/s.

**Projectiles.** `sweepProjectile` still hits any solid by AABB. That is conservative for the ramp: the wedge is the walkable surface, the box around it also blocks shots. Blast line of sight samples the wedge. A disc fired at the hall's south wall from outside does not damage a player standing inside. Fired through the corridor doorway, it does. Grenades needed nothing here.

**View.** Ceramic body `#ddd6c8`, roughness 0.86, metalness 0.04, double-sided, so rooms read from inside. Trim is graphite `#3e3648` or team colour (home `#7ec8c3`, enemy `#e2a15a`, waystation graphite), inset about 0.08 m, lifted 0.03 m, 0.06 m thick, inside the 0.15 m trim band, and it is not a collider. Warm faces `#ffb067` sit about 0.02 m on the room side of a wall that declares `warmFace`. The contact shadow is one merged dark quad set (`#1a1420`, opacity 0.28, depthWrite false) at `heightAt(centre) + 0.05`, expanded 0.35 m, and it is skipped when the piece's bottom is more than 1.2 m above the ground. Ramps use the same `rampBasis` as the collider. Yaw is not applied as `mesh.rotation.y`; boxes are placed from min/max. The old per-frame station HP colour tint left with the plain boxes. No test asserted that tint.

**Empty solids.** `stepPlayer(..., { solids: [] })` never consults the level. The existing golden test "blast-free movement is numerically identical to the pre-combat controller" passed unmodified, with the buildings present in the suite.

## Existing tests changed

One file.

`tests/ui-state.test.mjs`, test "repair and medical report selection, energy funding and rejection". The repair and medical "no target" shots used `pitch: π/2` (straight up). The player now stands under the spawn ceiling, and a 5 m repair ray hits `home-spawn-roof` and returns `toolReject: 'blocked'`. Both shots now aim out the east door: `yaw: -π/2`, `pitch: 0`. Spawn coordinates and bay coordinates were not moved. No other existing test was edited.

## Counts

From `createBuildingView(scene, allSolids()).stats()`, also printed by the buildings test and exposed as `longFeudDiagnostics().buildings`:

- pieces: 59 (12 bay boxes + 21 home level pieces + 21 enemy mirrors + 5 waystation pieces)
- draw calls: 4
- triangles: 950

Before this change, `main.js` built one mesh per bay box: 5 boxes × 2 bases = 10 draw calls, and tinted them every frame. Those 10 meshes are gone. The whole-scene `renderer.info.render.calls` number was not measured. The scene previously rested near 87 draw calls. Replacing 10 meshes with 4 is an estimate of about 81, under the 150 budget. That estimate is not a frame capture.

`public/standalone.html` is 8,671,213 bytes and contains the four material names: `Buildings / ceramic`, `Buildings / trim`, `Buildings / warm`, `Buildings / contact shadow`.

## How verified

`npm test` on this tree. 159 tests, 159 pass, 0 fail. That is the previous 142 plus the 17 buildings tests. Command: `npm test`.

```

> long-feud-movement-demo@0.1.0 test
> node --test tests/*.test.mjs

(node:8651) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
TAP version 13
# (node:8652) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: ski sound requires ground contact and held ski; wind remains audible in flight
ok 1 - ski sound requires ground contact and held ski; wind remains audible in flight
  ---
  duration_ms: 0.923459
  type: 'test'
  ...
# Subtest: ground contact mix follows tangent speed, while vertical falling contributes to wind
ok 2 - ground contact mix follows tangent speed, while vertical falling contributes to wind
  ---
  duration_ms: 0.167125
  type: 'test'
  ...
# Subtest: jet audio follows actual thrust, independent of speed or stored energy
ok 3 - jet audio follows actual thrust, independent of speed or stored energy
  ---
  duration_ms: 0.257333
  type: 'test'
  ...
# Subtest: paused state is silent and movement layers remain bounded at exceptional speeds
ok 4 - paused state is silent and movement layers remain bounded at exceptional speeds
  ---
  duration_ms: 2.601666
  type: 'test'
  ...
# Subtest: landing responds to incoming normal velocity and ignores tangential travel
ok 5 - landing responds to incoming normal velocity and ignores tangential travel
  ---
  duration_ms: 0.258541
  type: 'test'
  ...
# backdrop-stats {"triangles":42640,"drawCalls":5,"budget":60000,"skyTriangles":2208,"ridgeTriangles":38320,"shellTriangles":1804,"structureTriangles":128,"lightTriangles":180,"quietWorksTriangles":2064,"minorWorksTriangles":48,"seamVertices":1056,"seamGapMetres":0,"nearJoinDegrees":1.3333726843647355,"perimeterClearanceMetres":0,"worksClearanceMetres":338,"sunDirection":{"x":-0.764655042137058,"y":0.5000000275529867,"z":-0.4065742724046698},"quietBounds":{"minX":2416,"maxX":2860,"minY":134.0601291304121,"maxY":861.9532470703125,"minZ":-750,"maxZ":778},"minorBounds":{"minX":-2648,"maxX":-2386,"minY":142.77085230324533,"maxY":344.7708435058594,"minZ":-420,"maxZ":-60}}
# (node:8653) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: backdrop recipe builds the same geometry twice and stays in budget
ok 6 - backdrop recipe builds the same geometry twice and stays in budget
  ---
  duration_ms: 102.342084
  type: 'test'
  ...
# Subtest: ridge, shell, structure and lights stay outside the terrain square
ok 7 - ridge, shell, structure and lights stay outside the terrain square
  ---
  duration_ms: 46.83525
  type: 'test'
  ...
# Subtest: the near ridge sits on the terrain perimeter with a flat join
ok 8 - the near ridge sits on the terrain perimeter with a flat join
  ---
  duration_ms: 18.334584
  type: 'test'
  ...
# Subtest: the east slope faces the valley and solid parts keep outward normals
ok 9 - the east slope faces the valley and solid parts keep outward normals
  ---
  duration_ms: 10.935459
  type: 'test'
  ...
# Subtest: from the valley the far crest clears the middle crest, which clears the near crest
ok 10 - from the valley the far crest clears the middle crest, which clears the near crest
  ---
  duration_ms: 11.607542
  type: 'test'
  ...
# Subtest: the sky shader follows the recipe and does not use scene fog
ok 11 - the sky shader follows the recipe and does not use scene fog
  ---
  duration_ms: 21.923875
  type: 'test'
  ...
# Subtest: world art keeps the lights and fog and no longer builds the placeholder ridge
ok 12 - world art keeps the lights and fog and no longer builds the placeholder ridge
  ---
  duration_ms: 8.79175
  type: 'test'
  ...
# (node:8654) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: level presentation holds the honeycomb sizes and leaves the countdown rules alone
ok 13 - level presentation holds the honeycomb sizes and leaves the countdown rules alone
  ---
  duration_ms: 0.96675
  type: 'test'
  ...
# Subtest: pointy-top cells are about 6 m across and only a thin band sits on the outline
ok 14 - pointy-top cells are about 6 m across and only a thin band sits on the outline
  ---
  duration_ms: 10.719708
  type: 'test'
  ...
# Subtest: the grid is gone past 150 m, bright ahead of the player, and dissolved at the top
ok 15 - the grid is gone past 150 m, bright ahead of the player, and dissolved at the top
  ---
  duration_ms: 0.291291
  type: 'test'
  ...
# Subtest: the strip lies in the boundary plane, follows the foot, and stays local
ok 16 - the strip lies in the boundary plane, follows the foot, and stays local
  ---
  duration_ms: 2.135625
  type: 'test'
  ...
# Subtest: the foot uses the valley heightfield and the mesh is one non-solid draw
ok 17 - the foot uses the valley heightfield and the mesh is one non-solid draw
  ---
  duration_ms: 2.572959
  type: 'test'
  ...
# (node:8655) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: countdown starts when the player is outside the mission area, including high above it
ok 18 - countdown starts when the player is outside the mission area, including high above it
  ---
  duration_ms: 11.507625
  type: 'test'
  ...
# Subtest: countdown stops on re-entry, refills at one second per second, and resumes from the partial value
ok 19 - countdown stops on re-entry, refills at one second per second, and resumes from the partial value
  ---
  duration_ms: 13.176334
  type: 'test'
  ...
# Subtest: at zero the attempt is failed, the player stays put, and it waits for restart
ok 20 - at zero the attempt is failed, the player stays put, and it waits for restart
  ---
  duration_ms: 0.458167
  type: 'test'
  ...
# Subtest: a carrier leaving the mission area loses the flag at once and the phase returns to outbound
ok 21 - a carrier leaving the mission area loses the flag at once and the phase returns to outbound
  ---
  duration_ms: 0.381875
  type: 'test'
  ...
# Subtest: entering the last 20 m of terrain fails the attempt immediately
ok 22 - entering the last 20 m of terrain fails the attempt immediately
  ---
  duration_ms: 0.396292
  type: 'test'
  ...
# Subtest: a completed run stays complete outside the mission area and the player is not moved
ok 23 - a completed run stays complete outside the mission area and the player is not moved
  ---
  duration_ms: 0.425625
  type: 'test'
  ...
# building-view {"pieces":59,"drawCalls":4,"triangles":950}
# (node:8656) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: step height is the stage value
ok 24 - step height is the stage value
  ---
  duration_ms: 0.835375
  type: 'test'
  ...
# Subtest: a suit stands on a box top
ok 25 - a suit stands on a box top
  ---
  duration_ms: 2.733291
  type: 'test'
  ...
# Subtest: wall slide keeps tangential speed within 2%
ok 26 - wall slide keeps tangential speed within 2%
  ---
  duration_ms: 1.91075
  type: 'test'
  ...
# Subtest: a ceiling stops upward motion and clamps vy <= 0
ok 27 - a ceiling stops upward motion and clamps vy <= 0
  ---
  duration_ms: 5.908875
  type: 'test'
  ...
# Subtest: a 0.45 m step is climbed and a 0.5 m step is not
ok 28 - a 0.45 m step is climbed and a 0.5 m step is not
  ---
  duration_ms: 2.900708
  type: 'test'
  ...
# Subtest: no suit tunnels a 0.8 m wall at guard speed
ok 29 - no suit tunnels a 0.8 m wall at guard speed
  ---
  duration_ms: 5.117458
  type: 'test'
  ...
# Subtest: a 12 degree ramp matches a 12 degree terrain run within 2% after 3 s
ok 30 - a 12 degree ramp matches a 12 degree terrain run within 2% after 3 s
  ---
  duration_ms: 9.801208
  type: 'test'
  ...
# Subtest: a ramp is walkable: boots gain height up the slope
ok 31 - a ramp is walkable: boots gain height up the slope
  ---
  duration_ms: 0.875042
  type: 'test'
  ...
# Subtest: every doorway and corridor admits all three suits
ok 32 - every doorway and corridor admits all three suits
  ---
  duration_ms: 15.049583
  type: 'test'
  ...
# Subtest: createPlayer at HOME and ENEMY stands inside the spawn room, facing the door
ok 33 - createPlayer at HOME and ENEMY stands inside the spawn room, facing the door
  ---
  duration_ms: 0.679458
  type: 'test'
  ...
# Subtest: no base piece is within 12 m of its flag, and the lane stays open except the waystation
ok 34 - no base piece is within 12 m of its flag, and the lane stays open except the waystation
  ---
  duration_ms: 4.053125
  type: 'test'
  ...
# Subtest: every home piece has an enemy twin within 0.01 m and 1e-6 rad
ok 35 - every home piece has an enemy twin within 0.01 m and 1e-6 rad
  ---
  duration_ms: 1.635584
  type: 'test'
  ...
# Subtest: no terrain rises through a floor
ok 36 - no terrain rises through a floor
  ---
  duration_ms: 0.169333
  type: 'test'
  ...
# Subtest: a hall wall blocks a disc and the doorway does not
ok 37 - a hall wall blocks a disc and the doorway does not
  ---
  duration_ms: 7.831542
  type: 'test'
  ...
# Subtest: a light suit jets from the apron onto the roof, and the parapet stops a walk
ok 38 - a light suit jets from the apron onto the roof, and the parapet stops a walk
  ---
  duration_ms: 10.799625
  type: 'test'
  ...
# Subtest: all three suits ski the waystation at 30 m/s without dropping more than 5%
ok 39 - all three suits ski the waystation at 30 m/s without dropping more than 5%
  ---
  duration_ms: 8.916292
  type: 'test'
  ...
# Subtest: building view draws the collision pieces in a handful of calls
ok 40 - building view draws the collision pieces in a handful of calls
  ---
  duration_ms: 3.903667
  type: 'test'
  ...
# (node:8657) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: bay solid blocks walking: every suit stops at the side wall and never ends inside it
ok 41 - bay solid blocks walking: every suit stops at the side wall and never ends inside it
  ---
  duration_ms: 70.937083
  type: 'test'
  ...
# Subtest: bay roof supports a player: landing rests at roof height and walking off falls
ok 42 - bay roof supports a player: landing rests at roof height and walking off falls
  ---
  duration_ms: 16.182166
  type: 'test'
  ...
# Subtest: capsules fit the service volume at every corner and the centre of both bays
ok 43 - capsules fit the service volume at every corner and the centre of both bays
  ---
  duration_ms: 2.634208
  type: 'test'
  ...
# Subtest: through lane clear: no solid intersects abs(z) <= 10 within 60 m of either base
ok 44 - through lane clear: no solid intersects abs(z) <= 10 within 60 m of either base
  ---
  duration_ms: 0.143583
  type: 'test'
  ...
# Subtest: projectile vs solid: disc, chaingun, grenade and mortar stop at a bay wall with no 425 m/s tunnel
ok 45 - projectile vs solid: disc, chaingun, grenade and mortar stop at a bay wall with no 425 m/s tunnel
  ---
  duration_ms: 11.962833
  type: 'test'
  ...
# Subtest: wall blocks blast: a bay wall stops damage and impulse that the same offset deals in the open
ok 46 - wall blocks blast: a bay wall stops damage and impulse that the same offset deals in the open
  ---
  duration_ms: 5.109917
  type: 'test'
  ...
# (node:8658) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: disc jump spends one disc and health and leaves the ground without jump or jet
ok 47 - disc jump spends one disc and health and leaves the ground without jump or jet
  ---
  duration_ms: 66.553792
  type: 'test'
  ...
# Subtest: closer exposed blast deals strictly more damage and impulse than a farther one
ok 48 - closer exposed blast deals strictly more damage and impulse than a farther one
  ---
  duration_ms: 3.3625
  type: 'test'
  ...
# Subtest: medium and heavy blast impulse is the light impulse divided by suit mass
ok 49 - medium and heavy blast impulse is the light impulse divided by suit mass
  ---
  duration_ms: 3.782208
  type: 'test'
  ...
# Subtest: blast launch survives ski-off walking and landing still stops
ok 50 - blast launch survives ski-off walking and landing still stops
  ---
  duration_ms: 3.131667
  type: 'test'
  ...
# Subtest: terrain between a blast and the player blocks damage and impulse
ok 51 - terrain between a blast and the player blocks damage and impulse
  ---
  duration_ms: 0.412792
  type: 'test'
  ...
# Subtest: one explosion applies one damage event per target
ok 52 - one explosion applies one damage event per target
  ---
  duration_ms: 7.7245
  type: 'test'
  ...
# Subtest: disc speed, inheritance, expiry, cooldown and empty ammo follow the launcher
ok 53 - disc speed, inheritance, expiry, cooldown and empty ammo follow the launcher
  ---
  duration_ms: 171.962167
  type: 'test'
  ...
# Subtest: a disc cannot pass through terrain or a practice target between ticks
ok 54 - a disc cannot pass through terrain or a practice target between ticks
  ---
  duration_ms: 0.422708
  type: 'test'
  ...
# Subtest: default jet drain, recharge and trajectory match the normalised energy pool
ok 55 - default jet drain, recharge and trajectory match the normalised energy pool
  ---
  duration_ms: 65.340792
  type: 'test'
  ...
# Subtest: medkit heals once, stops on damage, and does not overheal
ok 56 - medkit heals once, stops on damage, and does not overheal
  ---
  duration_ms: 46.719541
  type: 'test'
  ...
# Subtest: a lethal self-blast fails the attempt once and reset clears combat state
ok 57 - a lethal self-blast fails the attempt once and reset clears combat state
  ---
  duration_ms: 2.048875
  type: 'test'
  ...
# Subtest: render cadence does not change the combat simulation
ok 58 - render cadence does not change the combat simulation
  ---
  duration_ms: 76.185708
  type: 'test'
  ...
# (node:8659) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: exercise remains ready inside the home start region and starts on departure
ok 59 - exercise remains ready inside the home start region and starts on departure
  ---
  duration_ms: 2.391
  type: 'test'
  ...
# Subtest: passing high above the enemy or home standard does not collect or capture
ok 60 - passing high above the enemy or home standard does not collect or capture
  ---
  duration_ms: 0.193666
  type: 'test'
  ...
# Subtest: swept proximity collects the enemy standard even with endpoints outside its radius
ok 61 - swept proximity collects the enemy standard even with endpoints outside its radius
  ---
  duration_ms: 0.134333
  type: 'test'
  ...
# Subtest: swept return captures once and freezes the completion timer
ok 62 - swept return captures once and freezes the completion timer
  ---
  duration_ms: 0.092708
  type: 'test'
  ...
# Subtest: reset clears a completed attempt, projectiles, hits, and target cooldowns
ok 63 - reset clears a completed attempt, projectiles, hits, and target cooldowns
  ---
  duration_ms: 0.463583
  type: 'test'
  ...
# Subtest: a fired projectile hits a visible nearby target and starts its respawn timer
ok 64 - a fired projectile hits a visible nearby target and starts its respawn timer
  ---
  duration_ms: 11.129625
  type: 'test'
  ...
# Subtest: flag stands are at x = ±900, distinct from the spawn pads, and a carry to the home stand completes the run
ok 65 - flag stands are at x = ±900, distinct from the spawn pads, and a carry to the home stand completes the run
  ---
  duration_ms: 0.188125
  type: 'test'
  ...
# Subtest: projectiles expire after their maximum lifetime
ok 66 - projectiles expire after their maximum lifetime
  ---
  duration_ms: 0.202875
  type: 'test'
  ...
# (node:8661) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: grain generator is deterministic and tiles, including across zero
ok 67 - grain generator is deterministic and tiles, including across zero
  ---
  duration_ms: 428.661583
  type: 'test'
  ...
# Subtest: checked-in grain matches the generator, the png and the recorded hash
ok 68 - checked-in grain matches the generator, the png and the recorded hash
  ---
  duration_ms: 131.040834
  type: 'test'
  ...
# Subtest: grain has crust contrast and shallow normals, not cliffs
ok 69 - grain has crust contrast and shallow normals, not cliffs
  ---
  duration_ms: 161.127917
  type: 'test'
  ...
# Subtest: level presentation has a complete finite ground, sun, fill and linear haze
ok 70 - level presentation has a complete finite ground, sun, fill and linear haze
  ---
  duration_ms: 0.7745
  type: 'test'
  ...
# Subtest: sun position is 30 degrees up at azimuth 208, and the ground is not the fog colour
ok 71 - sun position is 30 degrees up at azimuth 208, and the ground is not the fog colour
  ---
  duration_ms: 0.208834
  type: 'test'
  ...
# Subtest: haze is clear through 600 m, light at the far base, and thick farther out
ok 72 - haze is clear through 600 m, light at the far base, and thick farther out
  ---
  duration_ms: 0.106583
  type: 'test'
  ...
# Subtest: ground material uploads every look parameter and does not scroll the grain
ok 73 - ground material uploads every look parameter and does not scroll the grain
  ---
  duration_ms: 3.307458
  type: 'test'
  ...
# Subtest: an upward normal maps grain +Z to world +Z
ok 74 - an upward normal maps grain +Z to world +Z
  ---
  duration_ms: 0.119
  type: 'test'
  ...
# Subtest: terrain chunks share the ground material and carry no vertex colour
ok 75 - terrain chunks share the ground material and carry no vertex colour
  ---
  duration_ms: 54.368958
  type: 'test'
  ...
# Subtest: scene haze is linear fog taken from the level
ok 76 - scene haze is linear fog taken from the level
  ---
  duration_ms: 106.476042
  type: 'test'
  ...
# (node:8676) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: loadout capacities: each suit accepts exactly 3/5/4 held items and rejects one more
ok 77 - loadout capacities: each suit accepts exactly 3/5/4 held items and rejects one more
  ---
  duration_ms: 0.436541
  type: 'test'
  ...
# Subtest: loadout legality: mortar, shield, duplicates and the default presets
ok 78 - loadout legality: mortar, shield, duplicates and the default presets
  ---
  duration_ms: 13.683708
  type: 'test'
  ...
# Subtest: ammo pools exist only for equipped items and match suit capacities
ok 79 - ammo pools exist only for equipped items and match suit capacities
  ---
  duration_ms: 2.796208
  type: 'test'
  ...
# (node:8677) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: cell-range triangles and collision samples agree at barycentric interior points
ok 80 - cell-range triangles and collision samples agree at barycentric interior points
  ---
  duration_ms: 0.713375
  type: 'test'
  ...
# Subtest: flat skiing creates no motion without input and dissipates existing motion slowly
ok 81 - flat skiing creates no motion without input and dissipates existing motion slowly
  ---
  duration_ms: 84.418042
  type: 'test'
  ...
# Subtest: downhill skiing accelerates with jets off, without a ski-button boost
ok 82 - downhill skiing accelerates with jets off, without a ski-button boost
  ---
  duration_ms: 69.087375
  type: 'test'
  ...
# Subtest: releasing ski while grounded stops high-speed travel immediately without input
ok 83 - releasing ski while grounded stops high-speed travel immediately without input
  ---
  duration_ms: 152.399917
  type: 'test'
  ...
# Subtest: grounded ski-to-walk obeys a new direction and suit speed without residual lateral drift
ok 84 - grounded ski-to-walk obeys a new direction and suit speed without residual lateral drift
  ---
  duration_ms: 0.956
  type: 'test'
  ...
# Subtest: grounded walking preserves analog magnitude and has no diagonal speed bonus
ok 85 - grounded walking preserves analog magnitude and has no diagonal speed bonus
  ---
  duration_ms: 1.372125
  type: 'test'
  ...
# Subtest: releasing ski holds the boots still on an inclined surface
ok 86 - releasing ski holds the boots still on an inclined surface
  ---
  duration_ms: 18.431292
  type: 'test'
  ...
# Subtest: high-speed landing applies walking control on the contact substep
ok 87 - high-speed landing applies walking control on the contact substep
  ---
  duration_ms: 1.007167
  type: 'test'
  ...
# Subtest: releasing ski in flight preserves momentum until genuine ground contact
ok 88 - releasing ski in flight preserves momentum until genuine ground contact
  ---
  duration_ms: 5.45425
  type: 'test'
  ...
# Subtest: walking can jump with ski released and keeps its takeoff momentum
ok 89 - walking can jump with ski released and keeps its takeoff momentum
  ---
  duration_ms: 0.440375
  type: 'test'
  ...
# Subtest: all armour presets can lift off and exhibit distinct lateral thrust
ok 90 - all armour presets can lift off and exhibit distinct lateral thrust
  ---
  duration_ms: 9.94675
  type: 'test'
  ...
# Subtest: empty held jets stay empty; releasing allows bounded recharge
ok 91 - empty held jets stay empty; releasing allows bounded recharge
  ---
  duration_ms: 61.103292
  type: 'test'
  ...
# Subtest: jump separates from ground and is not snapped down during ascent
ok 92 - jump separates from ground and is not snapped down during ascent
  ---
  duration_ms: 0.23275
  type: 'test'
  ...
# Subtest: airborne momentum persists, and axes have correct camera yaw and no diagonal bonus
ok 93 - airborne momentum persists, and axes have correct camera yaw and no diagonal bonus
  ---
  duration_ms: 2.675542
  type: 'test'
  ...
# Subtest: render cadence does not alter a fixed-step simulation
ok 94 - render cadence does not alter a fixed-step simulation
  ---
  duration_ms: 9.442666
  type: 'test'
  ...
# Subtest: high-speed and varied-input trajectories stay finite and above terrain
ok 95 - high-speed and varied-input trajectories stay finite and above terrain
  ---
  duration_ms: 48.438084
  type: 'test'
  ...
# Subtest: blast-free movement is numerically identical to the pre-combat controller
ok 96 - blast-free movement is numerically identical to the pre-combat controller
  ---
  duration_ms: 316.875
  type: 'test'
  ...
# Subtest: invalid state recovers to a safe spawn without throwing
ok 97 - invalid state recovers to a safe spawn without throwing
  ---
  duration_ms: 0.474667
  type: 'test'
  ...
# (node:8702) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: terminal LOS: inside the service volume with a clear view is eligible; a solid between eye and terminal face denies with the LOS reason
ok 98 - terminal LOS: inside the service volume with a clear view is eligible; a solid between eye and terminal face denies with the LOS reason
  ---
  duration_ms: 6.164083
  type: 'test'
  ...
# Subtest: denial reasons: overflight, over speed limit, enemy-owned, within 3 s of damage, and busy each deny with their own reason code and grant nothing
ok 99 - denial reasons: overflight, over speed limit, enemy-owned, within 3 s of damage, and busy each deny with their own reason code and grant nothing
  ---
  duration_ms: 27.164
  type: 'test'
  ...
# Subtest: HP service rate: 20/30/40 HP/s by suit over 1 s, never above max, nothing granted on entry or exit ticks beyond the rate
ok 100 - HP service rate: 20/30/40 HP/s by suit over 1 s, never above max, nothing granted on entry or exit ticks beyond the rate
  ---
  duration_ms: 30.655041
  type: 'test'
  ...
# Subtest: ammo and medkit service: pools refill to capacity at the specified rate and stop; a used medkit is restored after 1 s of service
ok 101 - ammo and medkit service: pools refill to capacity at the specified rate and stop; a used medkit is restored after 1 s of service
  ---
  duration_ms: 9.094292
  type: 'test'
  ...
# Subtest: refit commit timing: commits on exactly the 42nd consecutive valid tick at 30/60/144 Hz stepping; a render frame with zero ticks neither loses nor duplicates the request
ok 102 - refit commit timing: commits on exactly the 42nd consecutive valid tick at 30/60/144 Hz stepping; a render frame with zero ticks neither loses nor duplicates the request
  ---
  duration_ms: 2.99475
  type: 'test'
  ...
# Subtest: refit cancellation: damage, death, leaving the volume, or station destruction on the completion tick leaves suit, slots, ammo, HP and energy untouched
ok 103 - refit cancellation: damage, death, leaving the volume, or station destruction on the completion tick leaves suit, slots, ammo, HP and energy untouched
  ---
  duration_ms: 3.996708
  type: 'test'
  ...
# Subtest: refit preserves the run: position, velocity, carried flag, elapsed time and score are identical before and after a successful mid-run refit; capture still happens exactly once afterwards
ok 104 - refit preserves the run: position, velocity, carried flag, elapsed time and score are identical before and after a successful mid-run refit; capture still happens exactly once afterwards
  ---
  duration_ms: 0.875417
  type: 'test'
  ...
# Subtest: refit creates nothing: repeated refits, re-applying the equipped preset, and swapping to and from a preset never increase HP, energy, ammunition or medkits and never clear a weapon cooldown
ok 105 - refit creates nothing: repeated refits, re-applying the equipped preset, and swapping to and from a preset never increase HP, energy, ammunition or medkits and never clear a weapon cooldown
  ---
  duration_ms: 5.9415
  type: 'test'
  ...
# Subtest: refit rejection: an illegal preset and an obstructed new capsule both reject and preserve all live equipment
ok 106 - refit rejection: an illegal preset and an obstructed new capsule both reject and preserve all live equipment
  ---
  duration_ms: 1.760958
  type: 'test'
  ...
# Subtest: absolute HP on refit: a medium at 78 HP refitting to heavy has 78 HP of 200; a heavy at 180 refitting to light has 100
ok 107 - absolute HP on refit: a medium at 78 HP refitting to heavy has 78 HP of 200; a heavy at 180 refitting to light has 100
  ---
  duration_ms: 1.634083
  type: 'test'
  ...
# Subtest: automatic mode: off by default; when on, one attempt per visit, waits for validity, uses the same validation
ok 108 - automatic mode: off by default; when on, one attempt per visit, waits for validity, uses the same validation
  ---
  duration_ms: 10.796584
  type: 'test'
  ...
# Subtest: station destruction and wreck: hostile damage to 0 emits exactly one destruction event; the wreck stays solid and gives no service
ok 109 - station destruction and wreck: hostile damage to 0 emits exactly one destruction event; the wreck stays solid and gives no service
  ---
  duration_ms: 0.813041
  type: 'test'
  ...
# Subtest: repair and hysteresis: repairing a wreck to 150 HP re-enables it; damage to 149 keeps it functional; repair never exceeds 600
ok 110 - repair and hysteresis: repairing a wreck to 150 HP re-enables it; damage to 149 keeps it functional; repair never exceeds 600
  ---
  duration_ms: 0.115833
  type: 'test'
  ...
# Subtest: same-tick claim: two actors entering on the same tick yield one deterministic claimant and one busy; cancelling releases the claim
ok 111 - same-tick claim: two actors entering on the same tick yield one deterministic claimant and one busy; cancelling releases the claim
  ---
  duration_ms: 0.335375
  type: 'test'
  ...
# Subtest: repair drill: starts medium beside a disabled station, records no flag time, and completes when the station is re-enabled
ok 112 - repair drill: starts medium beside a disabled station, records no flag time, and completes when the station is re-enabled
  ---
  duration_ms: 23.87075
  type: 'test'
  ...
# Subtest: spawn start: initial home-bay preparation keeps phase 'ready'; leaving the staging union starts the clock exactly once
ok 113 - spawn start: initial home-bay preparation keeps phase 'ready'; leaving the staging union starts the clock exactly once
  ---
  duration_ms: 0.912708
  type: 'test'
  ...
# Subtest: render cadence: 30/60/144 Hz with a scripted visit, refit, repair and service gives identical results
ok 114 - render cadence: 30/60/144 Hz with a scripted visit, refit, repair and service gives identical results
  ---
  duration_ms: 9.348
  type: 'test'
  ...
# (node:8703) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: full-map sampling stays finite at the corners, the centre and both flags
ok 115 - full-map sampling stays finite at the corners, the centre and both flags
  ---
  duration_ms: 0.449959
  type: 'test'
  ...
# Subtest: heightAt is unchanged by a half-turn about the map centre
ok 116 - heightAt is unchanged by a half-turn about the map centre
  ---
  duration_ms: 0.361333
  type: 'test'
  ...
# Subtest: each apron is level across its radius
ok 117 - each apron is level across its radius
  ---
  duration_ms: 1.397959
  type: 'test'
  ...
# Subtest: cell-range triangles use a-c-b / b-c-d and lie on the stored height plane
ok 118 - cell-range triangles use a-c-b / b-c-d and lie on the stored height plane
  ---
  duration_ms: 0.632917
  type: 'test'
  ...
# Subtest: full-detail chunks are the collision triangles, and the view stays inside budget
ok 119 - full-detail chunks are the collision triangles, and the view stays inside budget
  ---
  duration_ms: 92.928958
  type: 'test'
  ...
# Subtest: a coarser chunk shares the finer neighbour edge, including the midpoint
ok 120 - a coarser chunk shares the finer neighbour edge, including the midpoint
  ---
  duration_ms: 0.36675
  type: 'test'
  ...
# (node:8704) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: repair tool rules: energy is spent only on a damaged friendly structure in range with LOS
ok 121 - repair tool rules: energy is spent only on a damaged friendly structure in range with LOS
  ---
  duration_ms: 4.231625
  type: 'test'
  ...
# Subtest: medical tool rules: a second friendly actor is healed, never self, a wall, a corpse, or past maximum
ok 122 - medical tool rules: a second friendly actor is healed, never self, a wall, a corpse, or past maximum
  ---
  duration_ms: 1.503834
  type: 'test'
  ...
# (node:8705) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: event ids are stable, unique and assigned once
ok 123 - event ids are stable, unique and assigned once
  ---
  duration_ms: 9.855667
  type: 'test'
  ...
# Subtest: two same-type events in one tick get distinct ids
ok 124 - two same-type events in one tick get distinct ids
  ---
  duration_ms: 0.319625
  type: 'test'
  ...
# Subtest: ingesting the same batch twice yields no second cue
ok 125 - ingesting the same batch twice yields no second cue
  ---
  duration_ms: 0.43175
  type: 'test'
  ...
# Subtest: multiple ticks in one frame are consumed in order
ok 126 - multiple ticks in one frame are consumed in order
  ---
  duration_ms: 0.586833
  type: 'test'
  ...
# Subtest: a render frame with zero ticks mints no events
ok 127 - a render frame with zero ticks mints no events
  ---
  duration_ms: 1.0505
  type: 'test'
  ...
# Subtest: restart with reused tick numbers does not collide or resurrect events
ok 128 - restart with reused tick numbers does not collide or resurrect events
  ---
  duration_ms: 0.955459
  type: 'test'
  ...
# Subtest: target destruction is emitted once for the real transition
ok 129 - target destruction is emitted once for the real transition
  ---
  duration_ms: 12.9985
  type: 'test'
  ...
# Subtest: the event queue keeps only the newest events up to its bound
ok 130 - the event queue keeps only the newest events up to its bound
  ---
  duration_ms: 4.355167
  type: 'test'
  ...
# (node:8706) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: adapter and event ingestion do not mutate a real run
ok 131 - adapter and event ingestion do not mutate a real run
  ---
  duration_ms: 41.563958
  type: 'test'
  ...
# Subtest: depart, pickup and complete set objective and carrier state
ok 132 - depart, pickup and complete set objective and carrier state
  ---
  duration_ms: 0.508458
  type: 'test'
  ...
# Subtest: lethal failure clears carrier and instruction immediately
ok 133 - lethal failure clears carrier and instruction immediately
  ---
  duration_ms: 1.651333
  type: 'test'
  ...
# Subtest: fractional positive hp is not dead or zero
ok 134 - fractional positive hp is not dead or zero
  ---
  duration_ms: 0.32775
  type: 'test'
  ...
# Subtest: unknown values stay unknown
ok 135 - unknown values stay unknown
  ---
  duration_ms: 0.1935
  type: 'test'
  ...
# Subtest: equipment view matches each default loadout
ok 136 - equipment view matches each default loadout
  ---
  duration_ms: 0.313833
  type: 'test'
  ...
# Subtest: repair and medical report selection, energy funding and rejection
ok 137 - repair and medical report selection, energy funding and rejection
  ---
  duration_ms: 1.280167
  type: 'test'
  ...
# Subtest: held jet at empty energy does not report thrust
ok 138 - held jet at empty energy does not report thrust
  ---
  duration_ms: 0.31175
  type: 'test'
  ...
# Subtest: online, roster, chat and station presentation stay disabled
ok 139 - online, roster, chat and station presentation stay disabled
  ---
  duration_ms: 0.264
  type: 'test'
  ...
# (node:8707) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: slot selection: keys 1-5 select filled slots and never change suit, position, HP, energy or ammo
ok 140 - slot selection: keys 1-5 select filled slots and never change suit, position, HP, energy or ammo
  ---
  duration_ms: 3.614542
  type: 'test'
  ...
# Subtest: switching cannot bypass cadence: cooldown and shot index persist across holster
ok 141 - switching cannot bypass cadence: cooldown and shot index persist across holster
  ---
  duration_ms: 29.371417
  type: 'test'
  ...
# Subtest: chaingun spin-up: no round before 0.30 s and then one round every 12 ticks
ok 142 - chaingun spin-up: no round before 0.30 s and then one round every 12 ticks
  ---
  duration_ms: 4.026542
  type: 'test'
  ...
# Subtest: chaingun spread determinism: indices 0..31 match the section 6 formula and repeat every 16
ok 143 - chaingun spread determinism: indices 0..31 match the section 6 formula and repeat every 16
  ---
  duration_ms: 0.913625
  type: 'test'
  ...
# Subtest: chaingun no tunnelling: a 425 m/s round cannot pass through a target or terrain
ok 144 - chaingun no tunnelling: a 425 m/s round cannot pass through a target or terrain
  ---
  duration_ms: 1.181166
  type: 'test'
  ...
# Subtest: chaingun inheritance: round velocity is aim direction times 425 plus shooter velocity
ok 145 - chaingun inheritance: round velocity is aim direction times 425 plus shooter velocity
  ---
  duration_ms: 0.454833
  type: 'test'
  ...
# Subtest: grenade pre-arm bounce uses the section 6 velocity and deals no damage
ok 146 - grenade pre-arm bounce uses the section 6 velocity and deals no damage
  ---
  duration_ms: 0.942584
  type: 'test'
  ...
# Subtest: grenade post-arm detonation: the first collision at or after 1.0 s detonates once
ok 147 - grenade post-arm detonation: the first collision at or after 1.0 s detonates once
  ---
  duration_ms: 0.818
  type: 'test'
  ...
# Subtest: mortar timing and size: arms at 2.0 s with a 20 m 160 HP blast
ok 148 - mortar timing and size: arms at 2.0 s with a 20 m 160 HP blast
  ---
  duration_ms: 5.180458
  type: 'test'
  ...
# Subtest: resting arm: a shell at rest detonates on the tick its arming time arrives
ok 149 - resting arm: a shell at rest detonates on the tick its arming time arrives
  ---
  duration_ms: 0.468833
  type: 'test'
  ...
# Subtest: lifetime detonation: an airborne shell detonates once at 10 s
ok 150 - lifetime detonation: an airborne shell detonates once at 10 s
  ---
  duration_ms: 0.195125
  type: 'test'
  ...
# Subtest: grenade jump and mortar jump: self-blast damage and impulse follow suit mass
ok 151 - grenade jump and mortar jump: self-blast damage and impulse follow suit mass
  ---
  duration_ms: 0.949708
  type: 'test'
  ...
# Subtest: owner grace: a young shell misses its owner but its blast still hurts
ok 152 - owner grace: a young shell misses its owner but its blast still hurts
  ---
  duration_ms: 0.687458
  type: 'test'
  ...
# Subtest: nominal range: 45-degree grenade and mortar land within 2% of the flat-ground figures
ok 153 - nominal range: 45-degree grenade and mortar land within 2% of the flat-ground figures
  ---
  duration_ms: 39.3885
  type: 'test'
  ...
# Subtest: shield diversion: hostile damage spends energy first and overflow reaches HP
ok 154 - shield diversion: hostile damage spends energy first and overflow reaches HP
  ---
  duration_ms: 0.180167
  type: 'test'
  ...
# Subtest: shield upkeep contention: shield and jets share one pool and do not oscillate at empty
ok 155 - shield upkeep contention: shield and jets share one pool and do not oscillate at empty
  ---
  duration_ms: 6.432584
  type: 'test'
  ...
# Subtest: shield self-blast bypass and lockout: own blast ignores shield and depletion locks reactivation
ok 156 - shield self-blast bypass and lockout: own blast ignores shield and depletion locks reactivation
  ---
  duration_ms: 2.92125
  type: 'test'
  ...
# Subtest: shield legality: a light suit cannot toggle the shield
ok 157 - shield legality: a light suit cannot toggle the shield
  ---
  duration_ms: 0.13175
  type: 'test'
  ...
# Subtest: repair and medical fire with no target spends nothing
ok 158 - repair and medical fire with no target spends nothing
  ---
  duration_ms: 0.851042
  type: 'test'
  ...
# Subtest: render cadence: 30/60/144 Hz with all four weapons and shield match
ok 159 - render cadence: 30/60/144 Hz with all four weapons and shield match
  ---
  duration_ms: 37.130042
  type: 'test'
  ...
1..159
# tests 159
# suites 0
# pass 159
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 2528.641125
```

`npm ci` (esbuild was missing; this was the only network use). Command: `npm ci`.

```
(node:851) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)

added 2 packages, and audited 3 packages in 394ms

found 0 vulnerabilities
```

Standalone export after that install. Command: `npm run export -- public/standalone.html`.

```

> long-feud-movement-demo@0.1.0 export
> node tools/export-standalone.mjs public/standalone.html

/Users/llm/.peon/worktrees/longfeud-level-look-lf-buildings/public/standalone.html
```

Reference tape, not re-recorded. Command: `node /tmp/probe-tape.mjs` (reads `tools/reference-run-tape.json`, steps `createGame` / `stepSimulation`, stops at the carrying transition). Elapsed 64.125 s is inside 60–90 s. `docs/maps/**` was not touched. `tools/analyze-relay-valley.mjs` was not run, because that tool writes `docs/maps/terrain-review.json`.

```
{"captured":{"tick":8082,"elapsed":64.1249999999971},"phase":"carrying","elapsed":64.1249999999971,"alive":true,"end":{"x":894.4644712000171,"y":55.035,"z":-6.741599774372015}}
```

The same tape command, run again after the suite above, printed that same line.

## What a browser would still have to show

No browser was opened. Not verified:

- A full WebGL frame, and `renderer.info.render.calls` for the whole scene. The building view itself is 4 draw calls. The scene total is the estimate above.
- The look of the ceramic, the trim, the warm faces and the contact shadow.
- That the lost station HP tint is acceptable in play. It is an intentional result of deleting the plain bay boxes. Nothing in the tests read mesh colour.

## Open questions

- The whole-scene draw-call count is an estimate. A frame capture is the check.
- Ramp shots use the AABB, not the wedge, because `combat.js` was not to be edited. A shot that would miss the wedge but hit the box is blocked.
- There is no exact 12° plane in the valley. The comparison uses the measured patch at (−792, 40).
- The spawn room is 3.5 × 4.9 × 6.2 m, and the base is two masses. Joining them would put a solid across the flag lane.
- The station HP colour tint is gone with the old bay meshes.

## Commit

Not committed. `git add` of the ten paths failed before `git commit` ran:

```
fatal: Unable to create '/Users/llm/projects/longfeud/.git/worktrees/longfeud-level-look-lf-buildings/index.lock': Operation not permitted
```

The sandbox blocked the index lock. No new `.git` directory, no remote, and no push. The worktree still holds the changes as plain files. Intended author and committer, if the foreman commits: `Long Feud Agent <long-feud-agent@users.noreply.github.com>`.

Paths that belong in that commit:

- `public/collision.js`
- `public/world-layout.js`
- `public/physics.js`
- `public/levels/relay-valley.js`
- `public/building-view.js`
- `public/main.js`
- `public/standalone.html`
- `tests/buildings.test.mjs`
- `tests/ui-state.test.mjs`
- `PEON_REPORT.md`
