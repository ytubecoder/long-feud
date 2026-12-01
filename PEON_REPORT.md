# Boundary grid

The mission boundary is a translucent honeycomb in the vertical plane of the boundary. One shader on one strip mesh draws it. Cell interiors stay nearly clear, so the ground and sky beyond remain visible. It is not solid and it does not touch the simulation.

## What changed

- Removed the old curtain in `public/terrain-view.js`. That curtain stood a hex prism on each boundary sample and extruded every edge into a filled vertical quad, 240 m tall, with a single material opacity. At 86 m the stacked quads read as a pale-green wall with vertical stripes.
- Added `public/boundary-grid.js`. It builds a strip in the boundary plane, foot on `heightAt`, and draws pointy-top hex outlines in the fragment shader.
- Added the look values to `presentation.boundaryGrid` in `public/levels/relay-valley.js`. Countdown, refill, flag rule and terrain-edge failure are unchanged.
- Added `tests/boundary-grid.test.mjs`.
- Regenerated `public/standalone.html`.
- `public/main.js` is unchanged. `window.longFeudDiagnostics().terrain` already spreads `terrainView.stats()`, which now includes `boundaryGrid`.

## Why

Spec section 4 asks for a Tribes-style out-of-bounds grid: thin bright hex outlines about 6 m across, drawn only near the player, invisible beyond about 150 m, brightest in the direction of travel and nearest the player, fading with height so there is no hard top and the grid cannot be seen over, following the terrain at its foot. One draw call. Colour and sizes are level data.

## Decisions

1. The grid lives in its own module. `terrain-view.js` only creates it and forwards the camera position and yaw.
2. The mesh is one strip per nearby edge of the square, packed into one geometry. A corner produces two spans and still one draw.
3. Both triangle windings are in that geometry, and the material culls back faces. A double-sided transparent plane would blend the coplanar back face as well, which doubles the line alpha and can shimmer.
4. Hex coordinates are metres along the boundary and world Y. Cells stay regular 6 m hexes. The bottom vertices follow the heightfield, so partial cells meet the ground.
5. Samples are every 4 m, the collision grid spacing. The mission edge is on that grid, so the foot lies on the stored segments.
6. The strip extends `fadeFarMetres + endPadMetres` (166 m) and the shader fades the ends. Moving the player only rebuilds when a new sample column enters the window. Yaw updates a uniform and does not rebuild.
7. The shader includes Three.js logarithmic-depth chunks because the renderer uses a logarithmic depth buffer. Output goes through `colorspace_fragment`. Tone mapping is off so ACES does not crush the thin lines.
8. Fog is off. Haze density 0.00028 at 150 m is about a 0.2% mix, under the distance fade.
9. The green `#3ee08a` stays off the cyan home marker `#80e8e6` and the amber enemy marker `#ffbc72`. It is saturated enough to read on the peach sky in plates 01 and 06.
10. Fragments under 1/255 alpha are discarded, which removes the last whisper of the fade and any hard rectangle at the top.

## Parameters

All of these are `presentation.boundaryGrid` in `public/levels/relay-valley.js`.

| Name | Value | Role |
|---|---|---|
| color | `#3ee08a` | Unlit outline colour, sRGB |
| cellAcrossMetres | 6 | Flat-to-flat width of one pointy-top cell |
| outlineMetres | 0.34 | Full width of an outline |
| outlineOpacity | 0.84 | Line alpha before distance, heading and height |
| interiorOpacity | 0.016 | Cell fill alpha before those fades |
| fadeFarMetres | 150 | Invisible at this distance and beyond |
| fadeNearMetres | 64 | Full strength at this distance and closer |
| lateralBrightness | 0.4 | Strength beside and behind the direction of travel, relative to straight ahead |
| heightMetres | 420 | Height of the strip above the foot |
| heightFadeStart | 0.1 | Fraction of that height where the vertical fade begins. Alpha is 0 at the top |
| footClearanceMetres | 0.2 | Gap above the terrain so the foot does not z-fight |
| endPadMetres | 16 | Extra strip past the fade so the mesh edge is already invisible |
| sampleMetres | 4 | Distance between foot samples |

At 86 m, facing the boundary, at the foot, `gridStrength` is 0.837. Outline alpha is 0.703. Interior alpha is 0.013. A 0.25 m lattice over the cells puts 10.18% of samples inside the 0.17 m half-width of an edge (2,140 of 21,025).

Heading uses the same yaw as the camera: yaw 0 looks down −Z, forward `(-sin yaw, -cos yaw)`.

## Draw calls and triangles

- Draw calls added: 1 while the player is within 150 m of the boundary, 0 otherwise. This replaces the old curtain's single mesh, so the scene does not gain a draw call over stage 1.
- Terrain triangles: unchanged.
- Grid triangles at 86 m from the middle of an edge: 288 (73 columns, both windings, span 288 m).
- Grid triangles near a corner, 30 m from both edges: 392.
- Worst case found by stepping the player along the boundary: 472 triangles, at (1431, −1440). Far under the 350,000 terrain budget.

Diagnostics, after the view has updated:

`window.longFeudDiagnostics().terrain.boundaryGrid`

Fields: `visible`, `drawCalls`, `triangles`, `segments`, `distanceMetres`, `approach`, `outlineAlphaAtPlayer`, `interiorAlphaAtPlayer`, `parameters`. `terrain.curtain` is still the visible boolean.

## How this was verified

`npm test` (exit 0):

```

> long-feud-movement-demo@0.1.0 test
> node --test tests/*.test.mjs

(node:11674) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
TAP version 13
# (node:11675) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: ski sound requires ground contact and held ski; wind remains audible in flight
ok 1 - ski sound requires ground contact and held ski; wind remains audible in flight
  ---
  duration_ms: 0.421375
  type: 'test'
  ...
# Subtest: ground contact mix follows tangent speed, while vertical falling contributes to wind
ok 2 - ground contact mix follows tangent speed, while vertical falling contributes to wind
  ---
  duration_ms: 0.067667
  type: 'test'
  ...
# Subtest: jet audio follows actual thrust, independent of speed or stored energy
ok 3 - jet audio follows actual thrust, independent of speed or stored energy
  ---
  duration_ms: 0.091417
  type: 'test'
  ...
# Subtest: paused state is silent and movement layers remain bounded at exceptional speeds
ok 4 - paused state is silent and movement layers remain bounded at exceptional speeds
  ---
  duration_ms: 0.644166
  type: 'test'
  ...
# Subtest: landing responds to incoming normal velocity and ignores tangential travel
ok 5 - landing responds to incoming normal velocity and ignores tangential travel
  ---
  duration_ms: 0.197792
  type: 'test'
  ...
# (node:11676) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: level presentation holds the honeycomb sizes and leaves the countdown rules alone
ok 6 - level presentation holds the honeycomb sizes and leaves the countdown rules alone
  ---
  duration_ms: 0.990958
  type: 'test'
  ...
# Subtest: pointy-top cells are about 6 m across and only a thin band sits on the outline
ok 7 - pointy-top cells are about 6 m across and only a thin band sits on the outline
  ---
  duration_ms: 7.032709
  type: 'test'
  ...
# Subtest: the grid is gone past 150 m, bright ahead of the player, and dissolved at the top
ok 8 - the grid is gone past 150 m, bright ahead of the player, and dissolved at the top
  ---
  duration_ms: 0.1485
  type: 'test'
  ...
# Subtest: the strip lies in the boundary plane, follows the foot, and stays local
ok 9 - the strip lies in the boundary plane, follows the foot, and stays local
  ---
  duration_ms: 1.20475
  type: 'test'
  ...
# Subtest: the foot uses the valley heightfield and the mesh is one non-solid draw
ok 10 - the foot uses the valley heightfield and the mesh is one non-solid draw
  ---
  duration_ms: 1.35125
  type: 'test'
  ...
# (node:11677) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: countdown starts when the player is outside the mission area, including high above it
ok 11 - countdown starts when the player is outside the mission area, including high above it
  ---
  duration_ms: 2.360833
  type: 'test'
  ...
# Subtest: countdown stops on re-entry, refills at one second per second, and resumes from the partial value
ok 12 - countdown stops on re-entry, refills at one second per second, and resumes from the partial value
  ---
  duration_ms: 2.744875
  type: 'test'
  ...
# Subtest: at zero the attempt is failed, the player stays put, and it waits for restart
ok 13 - at zero the attempt is failed, the player stays put, and it waits for restart
  ---
  duration_ms: 0.156041
  type: 'test'
  ...
# Subtest: a carrier leaving the mission area loses the flag at once and the phase returns to outbound
ok 14 - a carrier leaving the mission area loses the flag at once and the phase returns to outbound
  ---
  duration_ms: 0.098667
  type: 'test'
  ...
# Subtest: entering the last 20 m of terrain fails the attempt immediately
ok 15 - entering the last 20 m of terrain fails the attempt immediately
  ---
  duration_ms: 0.133208
  type: 'test'
  ...
# Subtest: a completed run stays complete outside the mission area and the player is not moved
ok 16 - a completed run stays complete outside the mission area and the player is not moved
  ---
  duration_ms: 0.066208
  type: 'test'
  ...
# (node:11678) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: disc jump spends one disc and health and leaves the ground without jump or jet
ok 17 - disc jump spends one disc and health and leaves the ground without jump or jet
  ---
  duration_ms: 14.208625
  type: 'test'
  ...
# Subtest: closer exposed blast deals strictly more damage and impulse than a farther one
ok 18 - closer exposed blast deals strictly more damage and impulse than a farther one
  ---
  duration_ms: 1.695125
  type: 'test'
  ...
# Subtest: medium and heavy blast impulse is the light impulse divided by suit mass
ok 19 - medium and heavy blast impulse is the light impulse divided by suit mass
  ---
  duration_ms: 1.441958
  type: 'test'
  ...
# Subtest: blast launch survives ski-off walking and landing still stops
ok 20 - blast launch survives ski-off walking and landing still stops
  ---
  duration_ms: 0.292791
  type: 'test'
  ...
# Subtest: terrain between a blast and the player blocks damage and impulse
ok 21 - terrain between a blast and the player blocks damage and impulse
  ---
  duration_ms: 0.601792
  type: 'test'
  ...
# Subtest: one explosion applies one damage event per target
ok 22 - one explosion applies one damage event per target
  ---
  duration_ms: 1.242125
  type: 'test'
  ...
# Subtest: disc speed, inheritance, expiry, cooldown and empty ammo follow the launcher
ok 23 - disc speed, inheritance, expiry, cooldown and empty ammo follow the launcher
  ---
  duration_ms: 22.017833
  type: 'test'
  ...
# Subtest: a disc cannot pass through terrain or a practice target between ticks
ok 24 - a disc cannot pass through terrain or a practice target between ticks
  ---
  duration_ms: 0.264458
  type: 'test'
  ...
# Subtest: default jet drain, recharge and trajectory match the normalised energy pool
ok 25 - default jet drain, recharge and trajectory match the normalised energy pool
  ---
  duration_ms: 3.476333
  type: 'test'
  ...
# Subtest: medkit heals once, stops on damage, and does not overheal
ok 26 - medkit heals once, stops on damage, and does not overheal
  ---
  duration_ms: 2.660875
  type: 'test'
  ...
# Subtest: a lethal self-blast fails the attempt once and reset clears combat state
ok 27 - a lethal self-blast fails the attempt once and reset clears combat state
  ---
  duration_ms: 0.356458
  type: 'test'
  ...
# Subtest: render cadence does not change the combat simulation
ok 28 - render cadence does not change the combat simulation
  ---
  duration_ms: 20.422042
  type: 'test'
  ...
# (node:11679) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: exercise remains ready inside the home start region and starts on departure
ok 29 - exercise remains ready inside the home start region and starts on departure
  ---
  duration_ms: 2.490666
  type: 'test'
  ...
# Subtest: passing high above the enemy or home standard does not collect or capture
ok 30 - passing high above the enemy or home standard does not collect or capture
  ---
  duration_ms: 0.2615
  type: 'test'
  ...
# Subtest: swept proximity collects the enemy standard even with endpoints outside its radius
ok 31 - swept proximity collects the enemy standard even with endpoints outside its radius
  ---
  duration_ms: 0.138584
  type: 'test'
  ...
# Subtest: swept return captures once and freezes the completion timer
ok 32 - swept return captures once and freezes the completion timer
  ---
  duration_ms: 0.094292
  type: 'test'
  ...
# Subtest: reset clears a completed attempt, projectiles, hits, and target cooldowns
ok 33 - reset clears a completed attempt, projectiles, hits, and target cooldowns
  ---
  duration_ms: 0.491
  type: 'test'
  ...
# Subtest: a fired projectile hits a visible nearby target and starts its respawn timer
ok 34 - a fired projectile hits a visible nearby target and starts its respawn timer
  ---
  duration_ms: 8.512292
  type: 'test'
  ...
# Subtest: flag stands are at x = ±900, distinct from the spawn pads, and a carry to the home stand completes the run
ok 35 - flag stands are at x = ±900, distinct from the spawn pads, and a carry to the home stand completes the run
  ---
  duration_ms: 0.197834
  type: 'test'
  ...
# Subtest: projectiles expire after their maximum lifetime
ok 36 - projectiles expire after their maximum lifetime
  ---
  duration_ms: 0.203625
  type: 'test'
  ...
# (node:11680) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: loadout capacities: each suit accepts exactly 3/5/4 held items and rejects one more
ok 37 - loadout capacities: each suit accepts exactly 3/5/4 held items and rejects one more
  ---
  duration_ms: 0.429834
  type: 'test'
  ...
# Subtest: loadout legality: mortar, shield, duplicates and the default presets
ok 38 - loadout legality: mortar, shield, duplicates and the default presets
  ---
  duration_ms: 1.246875
  type: 'test'
  ...
# Subtest: ammo pools exist only for equipped items and match suit capacities
ok 39 - ammo pools exist only for equipped items and match suit capacities
  ---
  duration_ms: 0.893333
  type: 'test'
  ...
# (node:11681) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: cell-range triangles and collision samples agree at barycentric interior points
ok 40 - cell-range triangles and collision samples agree at barycentric interior points
  ---
  duration_ms: 0.770334
  type: 'test'
  ...
# Subtest: flat skiing creates no motion without input and dissipates existing motion slowly
ok 41 - flat skiing creates no motion without input and dissipates existing motion slowly
  ---
  duration_ms: 2.364917
  type: 'test'
  ...
# Subtest: downhill skiing accelerates with jets off, without a ski-button boost
ok 42 - downhill skiing accelerates with jets off, without a ski-button boost
  ---
  duration_ms: 0.974792
  type: 'test'
  ...
# Subtest: releasing ski while grounded stops high-speed travel immediately without input
ok 43 - releasing ski while grounded stops high-speed travel immediately without input
  ---
  duration_ms: 2.04175
  type: 'test'
  ...
# Subtest: grounded ski-to-walk obeys a new direction and suit speed without residual lateral drift
ok 44 - grounded ski-to-walk obeys a new direction and suit speed without residual lateral drift
  ---
  duration_ms: 0.176334
  type: 'test'
  ...
# Subtest: grounded walking preserves analog magnitude and has no diagonal speed bonus
ok 45 - grounded walking preserves analog magnitude and has no diagonal speed bonus
  ---
  duration_ms: 0.13175
  type: 'test'
  ...
# Subtest: releasing ski holds the boots still on an inclined surface
ok 46 - releasing ski holds the boots still on an inclined surface
  ---
  duration_ms: 2.312292
  type: 'test'
  ...
# Subtest: high-speed landing applies walking control on the contact substep
ok 47 - high-speed landing applies walking control on the contact substep
  ---
  duration_ms: 0.117792
  type: 'test'
  ...
# Subtest: releasing ski in flight preserves momentum until genuine ground contact
ok 48 - releasing ski in flight preserves momentum until genuine ground contact
  ---
  duration_ms: 0.447958
  type: 'test'
  ...
# Subtest: walking can jump with ski released and keeps its takeoff momentum
ok 49 - walking can jump with ski released and keeps its takeoff momentum
  ---
  duration_ms: 0.278417
  type: 'test'
  ...
# Subtest: all armour presets can lift off and exhibit distinct lateral thrust
ok 50 - all armour presets can lift off and exhibit distinct lateral thrust
  ---
  duration_ms: 0.604875
  type: 'test'
  ...
# Subtest: empty held jets stay empty; releasing allows bounded recharge
ok 51 - empty held jets stay empty; releasing allows bounded recharge
  ---
  duration_ms: 2.666792
  type: 'test'
  ...
# Subtest: jump separates from ground and is not snapped down during ascent
ok 52 - jump separates from ground and is not snapped down during ascent
  ---
  duration_ms: 0.075541
  type: 'test'
  ...
# Subtest: airborne momentum persists, and axes have correct camera yaw and no diagonal bonus
ok 53 - airborne momentum persists, and axes have correct camera yaw and no diagonal bonus
  ---
  duration_ms: 0.206334
  type: 'test'
  ...
# Subtest: render cadence does not alter a fixed-step simulation
ok 54 - render cadence does not alter a fixed-step simulation
  ---
  duration_ms: 1.469875
  type: 'test'
  ...
# Subtest: high-speed and varied-input trajectories stay finite and above terrain
ok 55 - high-speed and varied-input trajectories stay finite and above terrain
  ---
  duration_ms: 4.928208
  type: 'test'
  ...
# Subtest: blast-free movement is numerically identical to the pre-combat controller
ok 56 - blast-free movement is numerically identical to the pre-combat controller
  ---
  duration_ms: 17.367167
  type: 'test'
  ...
# Subtest: invalid state recovers to a safe spawn without throwing
ok 57 - invalid state recovers to a safe spawn without throwing
  ---
  duration_ms: 0.107542
  type: 'test'
  ...
# (node:11682) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: full-map sampling stays finite at the corners, the centre and both flags
ok 58 - full-map sampling stays finite at the corners, the centre and both flags
  ---
  duration_ms: 0.949291
  type: 'test'
  ...
# Subtest: heightAt is unchanged by a half-turn about the map centre
ok 59 - heightAt is unchanged by a half-turn about the map centre
  ---
  duration_ms: 0.815
  type: 'test'
  ...
# Subtest: each apron is level across its radius
ok 60 - each apron is level across its radius
  ---
  duration_ms: 2.377416
  type: 'test'
  ...
# Subtest: cell-range triangles use a-c-b / b-c-d and lie on the stored height plane
ok 61 - cell-range triangles use a-c-b / b-c-d and lie on the stored height plane
  ---
  duration_ms: 0.724541
  type: 'test'
  ...
# Subtest: full-detail chunks are the collision triangles, and the view stays inside budget
ok 62 - full-detail chunks are the collision triangles, and the view stays inside budget
  ---
  duration_ms: 77.450083
  type: 'test'
  ...
# Subtest: a coarser chunk shares the finer neighbour edge, including the midpoint
ok 63 - a coarser chunk shares the finer neighbour edge, including the midpoint
  ---
  duration_ms: 0.299208
  type: 'test'
  ...
# (node:11683) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: slot selection: keys 1-5 select filled slots and never change suit, position, HP, energy or ammo
ok 64 - slot selection: keys 1-5 select filled slots and never change suit, position, HP, energy or ammo
  ---
  duration_ms: 2.047834
  type: 'test'
  ...
# Subtest: switching cannot bypass cadence: cooldown and shot index persist across holster
ok 65 - switching cannot bypass cadence: cooldown and shot index persist across holster
  ---
  duration_ms: 22.881042
  type: 'test'
  ...
# Subtest: chaingun spin-up: no round before 0.30 s and then one round every 12 ticks
ok 66 - chaingun spin-up: no round before 0.30 s and then one round every 12 ticks
  ---
  duration_ms: 2.853041
  type: 'test'
  ...
# Subtest: chaingun spread determinism: indices 0..31 match the section 6 formula and repeat every 16
ok 67 - chaingun spread determinism: indices 0..31 match the section 6 formula and repeat every 16
  ---
  duration_ms: 1.1985
  type: 'test'
  ...
# Subtest: chaingun no tunnelling: a 425 m/s round cannot pass through a target or terrain
ok 68 - chaingun no tunnelling: a 425 m/s round cannot pass through a target or terrain
  ---
  duration_ms: 0.51875
  type: 'test'
  ...
# Subtest: chaingun inheritance: round velocity is aim direction times 425 plus shooter velocity
ok 69 - chaingun inheritance: round velocity is aim direction times 425 plus shooter velocity
  ---
  duration_ms: 0.436166
  type: 'test'
  ...
# Subtest: grenade pre-arm bounce uses the section 6 velocity and deals no damage
ok 70 - grenade pre-arm bounce uses the section 6 velocity and deals no damage
  ---
  duration_ms: 0.766
  type: 'test'
  ...
# Subtest: grenade post-arm detonation: the first collision at or after 1.0 s detonates once
ok 71 - grenade post-arm detonation: the first collision at or after 1.0 s detonates once
  ---
  duration_ms: 0.364042
  type: 'test'
  ...
# Subtest: mortar timing and size: arms at 2.0 s with a 20 m 160 HP blast
ok 72 - mortar timing and size: arms at 2.0 s with a 20 m 160 HP blast
  ---
  duration_ms: 5.158083
  type: 'test'
  ...
# Subtest: resting arm: a shell at rest detonates on the tick its arming time arrives
ok 73 - resting arm: a shell at rest detonates on the tick its arming time arrives
  ---
  duration_ms: 0.343167
  type: 'test'
  ...
# Subtest: lifetime detonation: an airborne shell detonates once at 10 s
ok 74 - lifetime detonation: an airborne shell detonates once at 10 s
  ---
  duration_ms: 0.7545
  type: 'test'
  ...
# Subtest: grenade jump and mortar jump: self-blast damage and impulse follow suit mass
ok 75 - grenade jump and mortar jump: self-blast damage and impulse follow suit mass
  ---
  duration_ms: 1.005083
  type: 'test'
  ...
# Subtest: owner grace: a young shell misses its owner but its blast still hurts
ok 76 - owner grace: a young shell misses its owner but its blast still hurts
  ---
  duration_ms: 1.240375
  type: 'test'
  ...
# Subtest: nominal range: 45-degree grenade and mortar land within 2% of the flat-ground figures
ok 77 - nominal range: 45-degree grenade and mortar land within 2% of the flat-ground figures
  ---
  duration_ms: 32.530042
  type: 'test'
  ...
# Subtest: shield diversion: hostile damage spends energy first and overflow reaches HP
ok 78 - shield diversion: hostile damage spends energy first and overflow reaches HP
  ---
  duration_ms: 0.285666
  type: 'test'
  ...
# Subtest: shield upkeep contention: shield and jets share one pool and do not oscillate at empty
ok 79 - shield upkeep contention: shield and jets share one pool and do not oscillate at empty
  ---
  duration_ms: 2.720042
  type: 'test'
  ...
# Subtest: shield self-blast bypass and lockout: own blast ignores shield and depletion locks reactivation
ok 80 - shield self-blast bypass and lockout: own blast ignores shield and depletion locks reactivation
  ---
  duration_ms: 1.5645
  type: 'test'
  ...
# Subtest: shield legality: a light suit cannot toggle the shield
ok 81 - shield legality: a light suit cannot toggle the shield
  ---
  duration_ms: 0.14025
  type: 'test'
  ...
# Subtest: repair and medical fire is rejected as not implemented and spends nothing
ok 82 - repair and medical fire is rejected as not implemented and spends nothing
  ---
  duration_ms: 0.244167
  type: 'test'
  ...
# Subtest: render cadence: 30/60/144 Hz with all four weapons and shield match
ok 83 - render cadence: 30/60/144 Hz with all four weapons and shield match
  ---
  duration_ms: 25.14375
  type: 'test'
  ...
1..83
# tests 83
# suites 0
# pass 83
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 486.660709
```

The worktree had no `node_modules`. `npm ci --offline --ignore-scripts` installed the locked esbuild (2 packages, 0 vulnerabilities). Then:

`npm run export -- public/standalone.html` (exit 0):

```

> long-feud-movement-demo@0.1.0 export
> node tools/export-standalone.mjs public/standalone.html

/Users/llm/.peon/worktrees/longfeud-level-look-lf-grid/public/standalone.html
```

The bundle contains `hexEdgeDistance`, `boundary-grid` and `#3ee08a`. The old curtain colour `#b7f0c8` is gone.

## What a browser still has to confirm

No browser was opened. The shader was not compiled, and logarithmic depth was not compared against the terrain on a GPU. These are unchecked:

- That the outlines read as hexagons at 86 m, on both the violet ground and the peach sky, and that the 1.3% interior does not veil the landscape.
- That 0.34 m lines are thick enough at that distance (about 2.5 px at a 1080p, 80° vertical view) and do not shimmer.
- That the height fade has no hard top, and that a jet cannot look over a crisp edge.
- That the foot sits on the slopes without a gap or a z-fight.
- That heading brightness tracks travel, and that both sides of the boundary show the grid.
- Fill-rate cost of the tall transparent strip.

## Open questions

- If the vertical sides of the pointy-top cells still read as stripes, switch the hex orientation to flat-top. Cell size stays 6 m flat-to-flat.
- `outlineMetres`, `outlineOpacity`, `fadeNearMetres`, `heightMetres`, `heightFadeStart` and `color` are the knobs if the lines should be heavier, the approach fade different, or the green different.
- `footClearanceMetres` is 0.2 so the strip clears the ground. Set it to 0 if the foot should be flush.

## Commit

The sandbox blocked the commit. `git add` could not create the index lock:

```
fatal: Unable to create '/Users/llm/projects/longfeud/.git/worktrees/longfeud-level-look-lf-grid/index.lock': Operation not permitted
```

Nothing was committed. The grid, the test, the regenerated `public/standalone.html` and this report are plain files in the worktree. The foreman can commit them.
