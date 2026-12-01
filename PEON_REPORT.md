# PEON REPORT — Stage 1, Big valley

Branch `peon/lf-big-valley`. Stage 1 only. Bases stayed at x = ±900. `docs/LEVEL_WORLD_SPEC.md` was not edited.

## What changed

- `public/levels/relay-valley.js` holds the plain level: terrain 4096 m at a 4 m grid, mission square 3072 m centred, flags at (−900, 0) and (900, 0), apron radius 19 m, spawns, facings, start regions, practice targets, route markers, the height function, band extents, and the boundary rules (6 s countdown, 1 s/s refill, flag returned on leaving, 20 m terrain-edge fail).
- `public/terrain.js` stores that height once (1,025 × 1,025). `heightAt` and `normalAt` stay exact-triangle. `HOME` and `ENEMY` are the spawn positions. `HOME_FLAG`, `ENEMY_FLAG`, `HOME_APRON`, and `ENEMY_APRON` are separate. `getTerrainMeshData` is gone. `terrainTrianglesInCellRange` builds collision triangles with winding a-c-b, b-c-d. Combat sweeps use that accessor.
- `public/game.js` runs the mission boundary in the fixed step, after objectives and before recharge. Outside is a horizontal test at any height. The countdown refills at 1 s/s and resumes from a partial value. At zero the attempt uses the same failed state as death, and later ticks do not move the player. A completed run stays complete. A carried flag returns to its stand the moment the carrier leaves the mission square, and the phase returns to outbound. The last 20 m of terrain fails the attempt immediately. The old position clamp remains only as a numeric guard.
- `public/terrain-chunks.js` and `public/terrain-view.js` draw square chunks. The HUD shows "Return to the mission area" and the countdown the whole time the player is outside or the timer is below full (`#boundary-warning` in `public/index.html` and `public/styles.css`).
- `public/main.js` and `public/world-art.js` keep the near distance at 0.08 m, set the far distance to 40,000 m, turn on a logarithmic depth buffer, retune haze, make the sky follow the camera, delete the edge skirt and the cone ring, and draw a placeholder ridge outside the terrain square. Outpost stands stay at the flag positions. Route marks are one flush mesh. Practice targets come from the level.
- `tools/analyze-relay-valley.mjs` samples the new map at 32 m and replays `tools/reference-run-tape.json`. `docs/maps/terrain-review.json` was regenerated from that replay. `tools/render-terrain-review.py` now reads that JSON. `AGENTS.md` now says shared triangles hold inside the near full-detail ring.
- Tests: new `tests/terrain.test.mjs` and `tests/boundary.test.mjs`. Existing tests were rewritten only where they asserted the 1,024 m layout, `getTerrainMeshData`, or the old flag-equals-spawn positions. The blast-free movement goldens were regenerated on this heightfield.
- `public/standalone.html` was regenerated with `npm run export -- public/standalone.html`.

## Why

The spec moves Relay Valley from a 1,024 m square to a 4,096 m valley with a 3,072 m mission square, a stored heightfield, and chunked drawing, while the combat code on this branch keeps hitting the same surface. The reference clock had to land between 60 s and 90 s without changing physics. It landed at 64.125 s, so the flag x positions stayed at ±900.

## Builder decisions

Height function (`terrainHeight` in the level file). Along z = 0 the land is a shoulder under each base, a bowl, a central saddle, the mirror bowl, and the far shoulder. Wide gaussians: shoulders of radius 280 m and amplitude 24 m centred at x = ±900, bowls of radius 250 m and depth 16 m centred at x = ±480, a saddle of radius 230 m and amplitude 12 m, on a 26 m floor. The north-south ridge is a gaussian across x (radius 200 m) times (36 × a wide crest in z minus 24 × a narrow notch), so the crest sits off the base-to-base line and the saddle is the low point on that line. Outer basins subtract up to 10 m around z = ±980. A 2.1 m ripple uses sin(x/175) sin(z/220). Past the mission boundary the ground rises by up to 125 m, smoothstep from Chebyshev radius 1,620 m to 2,048 m. The stored sample is the average of the shape and its half-turn, so `heightAt(x, z) === heightAt(−x, −z)`. Pads are exactly 55 m: a hard-flat disc of radius 52 m around each flag, blended out to 155 m, plus each building box blended over 64 m. Home spawn is (−934, 20), facing the home flag. The enemy spawn and building are the half-turn of the home ones. Apron radius is 19 m.

Chunk size is 64 m (16 cells), 64 chunks on a side. Detail strides are 1, 2, 4, 8, and 16 cells (4 m through 64 m). A chunk uses the next stride once the nearest point of the chunk is farther than 240 m, 520 m, 1,040 m, or 2,000 m. The full-detail ring is the 240 m band. Eight passes only refine a chunk so that a neighbour is at most one level finer. The seam is a 2:1 split: the coarser chunk adds the midpoint vertices of an edge that borders a finer neighbour, sampled from the same grid indices. There are no skirts. Full-detail chunks emit a-c-b, b-c-d and nothing else. Shading normals at every vertex, including coarse ones, come from the full-resolution grid. Chunks of one detail level are concatenated into one mesh (at most five terrain draw calls). Indices are Uint32. Edge vertices are duplicated rather than welded. Chunks are not frustum-culled; the measured totals are already inside the triangle budget.

Depth method: Three.js logarithmic depth buffer, near 0.08 m, far 40,000 m. Haze is exponential, colour `#e4c3a6`, density 0.00028. The sky sphere has radius 16,000 m and is moved to the camera each frame. The placeholder ridge is one mesh in `world-art.js`: the inner ring lies on the terrain perimeter, later rings step outward (0, 40, 120, 240, 420, 680 m) and lift (0, 8, 28, 70, 90, 50 m). The relay group sits at x = 2,468 so its near face stays outside the square. The mission curtain is a new module, not a solid: local hex prisms (radius 5.5 m, inset 0.86, spacing radius × √3, height 240 m) on the 3,072 m square, only within about 170 m of the player, opacity smoothstep from 150 m out to 20 m out, `MeshBasicMaterial`, double sided, depth write off. Stage 2 grain, stage 3 backdrop art, and stage 4 building contact shadows were left for those stages. Backdrop and the ridge stay in `world-art.js`. The chunk view is `public/terrain-view.js`.

The reference tape is open-loop. Light suit, ski held, forward, no strafe. It follows the north-flank route markers, then, once x > 640, aims at a point 26 m north of the enemy flag until it has passed the stand. Short jet burns (48 ticks on, 70 ticks coast) are used on crests while the flag is still more than 220 m away. The clock is `game.elapsed`, from leaving the home start region to the touch. An earlier tape missed the 9 m touch to the south and then failed the boundary. Another over-aimed and captured on the way back at 92.325 s. The checked-in tape is the one that touches at 64.125 s. Physics constants were not changed. Flag positions were not moved.

## Measured terrain cost

`buildVisibleTerrain` at six viewpoints, this session. Five terrain draw calls at each. The largest triangle count is 98,568, under 350,000.

```
{"name":"origin","x":0,"z":0,"triangles":98568,"drawCalls":5,"lods":[{"lod":0,"triangles":30720},{"lod":1,"triangles":24824},{"lod":2,"triangles":21560},{"lod":3,"triangles":19136},{"lod":4,"triangles":2328}]}
{"name":"home spawn","x":-934,"z":20,"triangles":96089,"drawCalls":5,"lods":[{"lod":0,"triangles":32768},{"lod":1,"triangles":23760},{"lod":2,"triangles":21520},{"lod":3,"triangles":14756},{"lod":4,"triangles":3285}]}
{"name":"home flag","x":-900,"z":0,"triangles":95456,"drawCalls":5,"lods":[{"lod":0,"triangles":30720},{"lod":1,"triangles":24824},{"lod":2,"triangles":21752},{"lod":3,"triangles":14948},{"lod":4,"triangles":3212}]}
{"name":"offset","x":400,"z":400,"triangles":95492,"drawCalls":5,"lods":[{"lod":0,"triangles":30720},{"lod":1,"triangles":23630},{"lod":2,"triangles":21710},{"lod":3,"triangles":16634},{"lod":4,"triangles":2798}]}
{"name":"near east","x":1900,"z":0,"triangles":67054,"drawCalls":5,"lods":[{"lod":0,"triangles":24576},{"lod":1,"triangles":15112},{"lod":2,"triangles":12236},{"lod":3,"triangles":10156},{"lod":4,"triangles":4974}]}
{"name":"corner","x":-2000,"z":-2000,"triangles":35302,"drawCalls":5,"lods":[{"lod":0,"triangles":11264},{"lod":1,"triangles":6508},{"lod":2,"triangles":5904},{"lod":3,"triangles":4964},{"lod":4,"triangles":6662}]}
{"measuredMeshesBeforeOutposts":75,"statsAtHomeSpawn":{"triangles":96089,"drawCalls":5,"curtain":false,"terrainDrawCalls":5},"outpostMeshes":24,"routeMeshes":1,"targetMeshes":15,"restingSceneMeshes":115,"restingDrawCallsIfCurtainHidden":114}
```

The 75 is a Three.js scene-graph count of `addWorldArt` + `createTerrainView` + the wrist launcher, with no WebGL renderer. Outposts (12 meshes × 2, counted from `makeOutpost`), the one route-mark mesh, and the 15 target meshes (5 targets × 3) bring the resting scene to 115 meshes. The curtain mesh is hidden at the home spawn, so a renderer that skips hidden objects would submit 114 draws. That figure is not `renderer.info.render.calls`. Projectiles, trails, and impact effects are extra and were not included. The curtain adds one draw when the player is near the mission square.

## Reference run

Replay of the checked-in tape. `referenceSeconds` is 64.125, inside 60–90. Jets-off straight descent from the home spawn, 45 s, ski held, yaw −π/2: light 126.978 km/h, medium 125.584 km/h, heavy 124.486 km/h. The tape is 8,083 ticks. The review sample at the touch is (894.464, 55.035, −6.742), phase `carrying`, elapsed 64.125 s. Horizontal distance to the enemy flag is under 9 m.

## How it was verified

`npm test` (78 tests, 0 failures):

```

> long-feud-movement-demo@0.1.0 test
> node --test tests/*.test.mjs

(node:50891) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
TAP version 13
# (node:50892) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: ski sound requires ground contact and held ski; wind remains audible in flight
ok 1 - ski sound requires ground contact and held ski; wind remains audible in flight
  ---
  duration_ms: 0.4215
  type: 'test'
  ...
# Subtest: ground contact mix follows tangent speed, while vertical falling contributes to wind
ok 2 - ground contact mix follows tangent speed, while vertical falling contributes to wind
  ---
  duration_ms: 0.064542
  type: 'test'
  ...
# Subtest: jet audio follows actual thrust, independent of speed or stored energy
ok 3 - jet audio follows actual thrust, independent of speed or stored energy
  ---
  duration_ms: 0.087833
  type: 'test'
  ...
# Subtest: paused state is silent and movement layers remain bounded at exceptional speeds
ok 4 - paused state is silent and movement layers remain bounded at exceptional speeds
  ---
  duration_ms: 0.539667
  type: 'test'
  ...
# Subtest: landing responds to incoming normal velocity and ignores tangential travel
ok 5 - landing responds to incoming normal velocity and ignores tangential travel
  ---
  duration_ms: 0.06775
  type: 'test'
  ...
# (node:50893) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: countdown starts when the player is outside the mission area, including high above it
ok 6 - countdown starts when the player is outside the mission area, including high above it
  ---
  duration_ms: 4.682917
  type: 'test'
  ...
# Subtest: countdown stops on re-entry, refills at one second per second, and resumes from the partial value
ok 7 - countdown stops on re-entry, refills at one second per second, and resumes from the partial value
  ---
  duration_ms: 3.634709
  type: 'test'
  ...
# Subtest: at zero the attempt is failed, the player stays put, and it waits for restart
ok 8 - at zero the attempt is failed, the player stays put, and it waits for restart
  ---
  duration_ms: 0.316625
  type: 'test'
  ...
# Subtest: a carrier leaving the mission area loses the flag at once and the phase returns to outbound
ok 9 - a carrier leaving the mission area loses the flag at once and the phase returns to outbound
  ---
  duration_ms: 0.208083
  type: 'test'
  ...
# Subtest: entering the last 20 m of terrain fails the attempt immediately
ok 10 - entering the last 20 m of terrain fails the attempt immediately
  ---
  duration_ms: 0.272208
  type: 'test'
  ...
# Subtest: a completed run stays complete outside the mission area and the player is not moved
ok 11 - a completed run stays complete outside the mission area and the player is not moved
  ---
  duration_ms: 0.151542
  type: 'test'
  ...
# (node:50894) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: disc jump spends one disc and health and leaves the ground without jump or jet
ok 12 - disc jump spends one disc and health and leaves the ground without jump or jet
  ---
  duration_ms: 12.608459
  type: 'test'
  ...
# Subtest: closer exposed blast deals strictly more damage and impulse than a farther one
ok 13 - closer exposed blast deals strictly more damage and impulse than a farther one
  ---
  duration_ms: 1.611709
  type: 'test'
  ...
# Subtest: medium and heavy blast impulse is the light impulse divided by suit mass
ok 14 - medium and heavy blast impulse is the light impulse divided by suit mass
  ---
  duration_ms: 1.591917
  type: 'test'
  ...
# Subtest: blast launch survives ski-off walking and landing still stops
ok 15 - blast launch survives ski-off walking and landing still stops
  ---
  duration_ms: 0.599833
  type: 'test'
  ...
# Subtest: terrain between a blast and the player blocks damage and impulse
ok 16 - terrain between a blast and the player blocks damage and impulse
  ---
  duration_ms: 0.680041
  type: 'test'
  ...
# Subtest: one explosion applies one damage event per target
ok 17 - one explosion applies one damage event per target
  ---
  duration_ms: 1.023333
  type: 'test'
  ...
# Subtest: disc speed, inheritance, expiry, cooldown and empty ammo follow the launcher
ok 18 - disc speed, inheritance, expiry, cooldown and empty ammo follow the launcher
  ---
  duration_ms: 18.946375
  type: 'test'
  ...
# Subtest: a disc cannot pass through terrain or a practice target between ticks
ok 19 - a disc cannot pass through terrain or a practice target between ticks
  ---
  duration_ms: 0.592417
  type: 'test'
  ...
# Subtest: default jet drain, recharge and trajectory match the normalised energy pool
ok 20 - default jet drain, recharge and trajectory match the normalised energy pool
  ---
  duration_ms: 3.053875
  type: 'test'
  ...
# Subtest: medkit heals once, stops on damage, and does not overheal
ok 21 - medkit heals once, stops on damage, and does not overheal
  ---
  duration_ms: 2.301791
  type: 'test'
  ...
# Subtest: a lethal self-blast fails the attempt once and reset clears combat state
ok 22 - a lethal self-blast fails the attempt once and reset clears combat state
  ---
  duration_ms: 0.838
  type: 'test'
  ...
# Subtest: render cadence does not change the combat simulation
ok 23 - render cadence does not change the combat simulation
  ---
  duration_ms: 21.96575
  type: 'test'
  ...
# (node:50895) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: exercise remains ready inside the home start region and starts on departure
ok 24 - exercise remains ready inside the home start region and starts on departure
  ---
  duration_ms: 1.174917
  type: 'test'
  ...
# Subtest: passing high above the enemy or home standard does not collect or capture
ok 25 - passing high above the enemy or home standard does not collect or capture
  ---
  duration_ms: 0.228167
  type: 'test'
  ...
# Subtest: swept proximity collects the enemy standard even with endpoints outside its radius
ok 26 - swept proximity collects the enemy standard even with endpoints outside its radius
  ---
  duration_ms: 0.151791
  type: 'test'
  ...
# Subtest: swept return captures once and freezes the completion timer
ok 27 - swept return captures once and freezes the completion timer
  ---
  duration_ms: 0.238916
  type: 'test'
  ...
# Subtest: reset clears a completed attempt, projectiles, hits, and target cooldowns
ok 28 - reset clears a completed attempt, projectiles, hits, and target cooldowns
  ---
  duration_ms: 0.924875
  type: 'test'
  ...
# Subtest: a fired projectile hits a visible nearby target and starts its respawn timer
ok 29 - a fired projectile hits a visible nearby target and starts its respawn timer
  ---
  duration_ms: 8.526959
  type: 'test'
  ...
# Subtest: flag stands are at x = ±900, distinct from the spawn pads, and a carry to the home stand completes the run
ok 30 - flag stands are at x = ±900, distinct from the spawn pads, and a carry to the home stand completes the run
  ---
  duration_ms: 0.193834
  type: 'test'
  ...
# Subtest: projectiles expire after their maximum lifetime
ok 31 - projectiles expire after their maximum lifetime
  ---
  duration_ms: 0.193917
  type: 'test'
  ...
# (node:50896) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: loadout capacities: each suit accepts exactly 3/5/4 held items and rejects one more
ok 32 - loadout capacities: each suit accepts exactly 3/5/4 held items and rejects one more
  ---
  duration_ms: 0.415959
  type: 'test'
  ...
# Subtest: loadout legality: mortar, shield, duplicates and the default presets
ok 33 - loadout legality: mortar, shield, duplicates and the default presets
  ---
  duration_ms: 0.73575
  type: 'test'
  ...
# Subtest: ammo pools exist only for equipped items and match suit capacities
ok 34 - ammo pools exist only for equipped items and match suit capacities
  ---
  duration_ms: 0.81825
  type: 'test'
  ...
# (node:50897) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: cell-range triangles and collision samples agree at barycentric interior points
ok 35 - cell-range triangles and collision samples agree at barycentric interior points
  ---
  duration_ms: 0.809625
  type: 'test'
  ...
# Subtest: flat skiing creates no motion without input and dissipates existing motion slowly
ok 36 - flat skiing creates no motion without input and dissipates existing motion slowly
  ---
  duration_ms: 2.4025
  type: 'test'
  ...
# Subtest: downhill skiing accelerates with jets off, without a ski-button boost
ok 37 - downhill skiing accelerates with jets off, without a ski-button boost
  ---
  duration_ms: 0.86675
  type: 'test'
  ...
# Subtest: releasing ski while grounded stops high-speed travel immediately without input
ok 38 - releasing ski while grounded stops high-speed travel immediately without input
  ---
  duration_ms: 1.455834
  type: 'test'
  ...
# Subtest: grounded ski-to-walk obeys a new direction and suit speed without residual lateral drift
ok 39 - grounded ski-to-walk obeys a new direction and suit speed without residual lateral drift
  ---
  duration_ms: 0.310916
  type: 'test'
  ...
# Subtest: grounded walking preserves analog magnitude and has no diagonal speed bonus
ok 40 - grounded walking preserves analog magnitude and has no diagonal speed bonus
  ---
  duration_ms: 0.146625
  type: 'test'
  ...
# Subtest: releasing ski holds the boots still on an inclined surface
ok 41 - releasing ski holds the boots still on an inclined surface
  ---
  duration_ms: 1.70725
  type: 'test'
  ...
# Subtest: high-speed landing applies walking control on the contact substep
ok 42 - high-speed landing applies walking control on the contact substep
  ---
  duration_ms: 0.559166
  type: 'test'
  ...
# Subtest: releasing ski in flight preserves momentum until genuine ground contact
ok 43 - releasing ski in flight preserves momentum until genuine ground contact
  ---
  duration_ms: 0.777167
  type: 'test'
  ...
# Subtest: walking can jump with ski released and keeps its takeoff momentum
ok 44 - walking can jump with ski released and keeps its takeoff momentum
  ---
  duration_ms: 0.317583
  type: 'test'
  ...
# Subtest: all armour presets can lift off and exhibit distinct lateral thrust
ok 45 - all armour presets can lift off and exhibit distinct lateral thrust
  ---
  duration_ms: 0.434167
  type: 'test'
  ...
# Subtest: empty held jets stay empty; releasing allows bounded recharge
ok 46 - empty held jets stay empty; releasing allows bounded recharge
  ---
  duration_ms: 3.121375
  type: 'test'
  ...
# Subtest: jump separates from ground and is not snapped down during ascent
ok 47 - jump separates from ground and is not snapped down during ascent
  ---
  duration_ms: 0.08975
  type: 'test'
  ...
# Subtest: airborne momentum persists, and axes have correct camera yaw and no diagonal bonus
ok 48 - airborne momentum persists, and axes have correct camera yaw and no diagonal bonus
  ---
  duration_ms: 0.21025
  type: 'test'
  ...
# Subtest: render cadence does not alter a fixed-step simulation
ok 49 - render cadence does not alter a fixed-step simulation
  ---
  duration_ms: 1.557375
  type: 'test'
  ...
# Subtest: high-speed and varied-input trajectories stay finite and above terrain
ok 50 - high-speed and varied-input trajectories stay finite and above terrain
  ---
  duration_ms: 3.972458
  type: 'test'
  ...
# Subtest: blast-free movement is numerically identical to the pre-combat controller
ok 51 - blast-free movement is numerically identical to the pre-combat controller
  ---
  duration_ms: 16.134959
  type: 'test'
  ...
# Subtest: invalid state recovers to a safe spawn without throwing
ok 52 - invalid state recovers to a safe spawn without throwing
  ---
  duration_ms: 0.111542
  type: 'test'
  ...
# (node:50898) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: full-map sampling stays finite at the corners, the centre and both flags
ok 53 - full-map sampling stays finite at the corners, the centre and both flags
  ---
  duration_ms: 0.479292
  type: 'test'
  ...
# Subtest: heightAt is unchanged by a half-turn about the map centre
ok 54 - heightAt is unchanged by a half-turn about the map centre
  ---
  duration_ms: 0.38975
  type: 'test'
  ...
# Subtest: each apron is level across its radius
ok 55 - each apron is level across its radius
  ---
  duration_ms: 1.817584
  type: 'test'
  ...
# Subtest: cell-range triangles use a-c-b / b-c-d and lie on the stored height plane
ok 56 - cell-range triangles use a-c-b / b-c-d and lie on the stored height plane
  ---
  duration_ms: 0.682458
  type: 'test'
  ...
# Subtest: full-detail chunks are the collision triangles, and the view stays inside budget
ok 57 - full-detail chunks are the collision triangles, and the view stays inside budget
  ---
  duration_ms: 68.99525
  type: 'test'
  ...
# Subtest: a coarser chunk shares the finer neighbour edge, including the midpoint
ok 58 - a coarser chunk shares the finer neighbour edge, including the midpoint
  ---
  duration_ms: 0.255
  type: 'test'
  ...
# (node:50899) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: slot selection: keys 1-5 select filled slots and never change suit, position, HP, energy or ammo
ok 59 - slot selection: keys 1-5 select filled slots and never change suit, position, HP, energy or ammo
  ---
  duration_ms: 2.34875
  type: 'test'
  ...
# Subtest: switching cannot bypass cadence: cooldown and shot index persist across holster
ok 60 - switching cannot bypass cadence: cooldown and shot index persist across holster
  ---
  duration_ms: 21.593292
  type: 'test'
  ...
# Subtest: chaingun spin-up: no round before 0.30 s and then one round every 12 ticks
ok 61 - chaingun spin-up: no round before 0.30 s and then one round every 12 ticks
  ---
  duration_ms: 3.988875
  type: 'test'
  ...
# Subtest: chaingun spread determinism: indices 0..31 match the section 6 formula and repeat every 16
ok 62 - chaingun spread determinism: indices 0..31 match the section 6 formula and repeat every 16
  ---
  duration_ms: 0.830209
  type: 'test'
  ...
# Subtest: chaingun no tunnelling: a 425 m/s round cannot pass through a target or terrain
ok 63 - chaingun no tunnelling: a 425 m/s round cannot pass through a target or terrain
  ---
  duration_ms: 0.552875
  type: 'test'
  ...
# Subtest: chaingun inheritance: round velocity is aim direction times 425 plus shooter velocity
ok 64 - chaingun inheritance: round velocity is aim direction times 425 plus shooter velocity
  ---
  duration_ms: 0.181459
  type: 'test'
  ...
# Subtest: grenade pre-arm bounce uses the section 6 velocity and deals no damage
ok 65 - grenade pre-arm bounce uses the section 6 velocity and deals no damage
  ---
  duration_ms: 0.426708
  type: 'test'
  ...
# Subtest: grenade post-arm detonation: the first collision at or after 1.0 s detonates once
ok 66 - grenade post-arm detonation: the first collision at or after 1.0 s detonates once
  ---
  duration_ms: 0.525584
  type: 'test'
  ...
# Subtest: mortar timing and size: arms at 2.0 s with a 20 m 160 HP blast
ok 67 - mortar timing and size: arms at 2.0 s with a 20 m 160 HP blast
  ---
  duration_ms: 5.25825
  type: 'test'
  ...
# Subtest: resting arm: a shell at rest detonates on the tick its arming time arrives
ok 68 - resting arm: a shell at rest detonates on the tick its arming time arrives
  ---
  duration_ms: 0.360208
  type: 'test'
  ...
# Subtest: lifetime detonation: an airborne shell detonates once at 10 s
ok 69 - lifetime detonation: an airborne shell detonates once at 10 s
  ---
  duration_ms: 0.270042
  type: 'test'
  ...
# Subtest: grenade jump and mortar jump: self-blast damage and impulse follow suit mass
ok 70 - grenade jump and mortar jump: self-blast damage and impulse follow suit mass
  ---
  duration_ms: 0.554417
  type: 'test'
  ...
# Subtest: owner grace: a young shell misses its owner but its blast still hurts
ok 71 - owner grace: a young shell misses its owner but its blast still hurts
  ---
  duration_ms: 0.553
  type: 'test'
  ...
# Subtest: nominal range: 45-degree grenade and mortar land within 2% of the flat-ground figures
ok 72 - nominal range: 45-degree grenade and mortar land within 2% of the flat-ground figures
  ---
  duration_ms: 22.905625
  type: 'test'
  ...
# Subtest: shield diversion: hostile damage spends energy first and overflow reaches HP
ok 73 - shield diversion: hostile damage spends energy first and overflow reaches HP
  ---
  duration_ms: 0.206125
  type: 'test'
  ...
# Subtest: shield upkeep contention: shield and jets share one pool and do not oscillate at empty
ok 74 - shield upkeep contention: shield and jets share one pool and do not oscillate at empty
  ---
  duration_ms: 1.91
  type: 'test'
  ...
# Subtest: shield self-blast bypass and lockout: own blast ignores shield and depletion locks reactivation
ok 75 - shield self-blast bypass and lockout: own blast ignores shield and depletion locks reactivation
  ---
  duration_ms: 0.809042
  type: 'test'
  ...
# Subtest: shield legality: a light suit cannot toggle the shield
ok 76 - shield legality: a light suit cannot toggle the shield
  ---
  duration_ms: 0.095917
  type: 'test'
  ...
# Subtest: repair and medical fire is rejected as not implemented and spends nothing
ok 77 - repair and medical fire is rejected as not implemented and spends nothing
  ---
  duration_ms: 0.243916
  type: 'test'
  ...
# Subtest: render cadence: 30/60/144 Hz with all four weapons and shield match
ok 78 - render cadence: 30/60/144 Hz with all four weapons and shield match
  ---
  duration_ms: 21.53675
  type: 'test'
  ...
1..78
# tests 78
# suites 0
# pass 78
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 476.098791
```

`node tools/analyze-relay-valley.mjs`:

```
{
  "referenceSeconds": 64.125,
  "withinTarget": true,
  "straight": [
    {
      "suit": "light",
      "peakKmh": 126.978
    },
    {
      "suit": "medium",
      "peakKmh": 125.584
    },
    {
      "suit": "heavy",
      "peakKmh": 124.486
    }
  ],
  "views": [
    {
      "name": "Home flag",
      "height": 55
    },
    {
      "name": "Home spawn",
      "height": 55
    },
    {
      "name": "West bowl",
      "height": 12.703
    },
    {
      "name": "Saddle",
      "height": 49.174
    },
    {
      "name": "Ridge crest",
      "height": 59.528
    },
    {
      "name": "North flank",
      "height": 39.565
    },
    {
      "name": "East bowl",
      "height": 12.703
    },
    {
      "name": "Enemy flag",
      "height": 55
    }
  ]
}
```

This worktree has no `node_modules`, and Node ESM does not resolve `NODE_PATH`, so the first `npm run export -- public/standalone.html` failed with `ERR_MODULE_NOT_FOUND` for `esbuild`. A temporary gitignored symlink was pointed at the esbuild 0.25.5 already installed in the main longfeud checkout, the same command was run again, and the symlink was removed. Nothing was installed and the network was not used. Successful export:

```

> long-feud-movement-demo@0.1.0 export
> node tools/export-standalone.mjs public/standalone.html

/Users/llm/.peon/worktrees/longfeud-level-look-lf-big-valley/public/standalone.html
```

`python3 tools/render-terrain-review.py`:

```
Traceback (most recent call last):
  File "/Users/llm/.peon/worktrees/longfeud-level-look-lf-big-valley/tools/render-terrain-review.py", line 6, in <module>
    import numpy as np
ModuleNotFoundError: No module named 'numpy'. Did you mean: 'runpy'?
```

`docs/maps/relay-valley-relief.png` was left as it is. It still shows the old 1,024 m map. The figure was not invented.

## Not finished, and not checked in a browser

- The relief PNG was not regenerated, because numpy is not installed. The script that would draw it is updated and reads `docs/maps/terrain-review.json`.
- No browser was opened. These were not seen: chunk seams at ski speed, the curtain fade, logarithmic depth with the 0.08 m near plane, haze at the far base, the placeholder ridge against the terrain edge, and the boundary HUD. The boundary rules, the heightfield, the chunk triangles, and the seam midpoint test were checked in `node --test` only.
- Stage 2 ground material, stage 3 backdrop art, and stage 4 buildings were not started. `presentation.ground` and an empty `solids` list are data for those stages.

## Commit

The sandbox blocked `git add` and `git commit`. No commit was created. The changes and this report are plain files in the worktree. The error was:

```
fatal: Unable to create '/Users/llm/projects/longfeud/.git/worktrees/longfeud-level-look-lf-big-valley/index.lock': Operation not permitted
fatal: Unable to create '/Users/llm/projects/longfeud/.git/worktrees/longfeud-level-look-lf-big-valley/index.lock': Operation not permitted
```

`git status` afterwards still lists every stage 1 path as modified or untracked. Nothing was pushed and the branch was not switched. A second attempt, after the ruff and HUD follow-up, failed the same way: `git add` could not create `index.lock` (`Operation not permitted`, exit 128).

## Follow-up after the blocked commit

`ruff check tools/render-terrain-review.py` had failed on the rewritten script. Imports are now ordered (`json`, `pathlib`, then `matplotlib`, `numpy`), and the script is executable so the shebang satisfies EXE001. A second `ruff check` reported `All checks passed`.

The boundary notice no longer puts the ticking seconds inside an `aria-live` region. The sentence is the live status. The time is `aria-hidden` and its text is written only when the displayed tenth changes. `public/standalone.html` was exported again after that HTML change, by the same temporary esbuild link, which was removed afterwards.

## Open questions

- Whether 114 estimated resting draws match a real WebGL `renderer.info` count.
- Whether a person skiing the north flank, without the tape's 26 m north aim point, still touches the enemy flag inside 60–90 s. The checked-in tape does.
- Whether the 240 m curtain reads as tall enough from the valley floor. The height is 240 m and it was not viewed.
