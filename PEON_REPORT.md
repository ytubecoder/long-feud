# PEON_REPORT

Look pass on the base buildings and the waystation. Branch `peon/lf-bldlook`. Layout and collision are unchanged.

## What changed

`public/building-view.js` still draws the collision pieces (boxes and the yaw-only ramps). The view is four merged meshes plus one mesh per service terminal: ceramic body, trim, warm occupation strips, contact shadow, and `Buildings / terminal home` / `enemy`. Measured cost is 6 draw calls and 2,022 triangles. The budget in `tests/buildings.test.mjs` is 8 draw calls and 6,000 triangles.

Shaded faces pick up a bounce term inside the building `MeshStandardMaterial` (`onBeforeCompile` on the ceramic, the trim, and each terminal). The term is `irradiance += bounceColor * (ambient + shade * shadeLift)`, where `shade` is 1 on a face pointing away from the sun and 0 on a face pointing at the sun. No light is added to the scene. The terrain shader is untouched.

Vertex colours, all from `presentation.buildings`:

- Exterior ceramic `#e5dcd0` on outside faces, roof tops, and the ramp deck.
- Walls `#c9bbaa` on interior faces and on shade-side walls.
- Floor `#8a8884` on the floor slabs, plus a finish quad 0.02 m above the pad so the mineral colour wins the coplanar heightfield.
- Ceiling `#e3dbd0` on the underside of roofs and decks.
- Soffit `#b7a898` on the ramp underside.
- Graphite `#3e3648` for plinth, door-head line, parapet coping, roof-edge coping, ramp edge strips, and ceiling beam lines.
- Door frames use the team accent: home `#7ec8c3`, enemy `#e2a15a`.

Trim is generated from the existing piece records. The proudest offset is the door frame at 0.08 m. `proudMax` is 0.1 m. A throw at create time rejects a proud factor above that. 3,836 ceramic and trim vertices were tested against every piece AABB expanded by 0.1 m; none fell outside.

The service terminal keeps the previous state tint, now named: full home `#8fd0c8`, full enemy `#e2a15a`, damaged home `#d7a15a`, damaged enemy `#c47848`, down `#6e625e`.

`public/levels/relay-valley.js` gained `presentation.buildings` only. Solids, sun, fill, haze, and ground are unchanged. `public/standalone.html` was regenerated with `npm run export -- public/standalone.html` after `npm ci` (esbuild was not installed).

## Why

The home flag wall faces east (+X). The sun direction is about (-0.765, 0.500, -0.407), so that wall and every downward face get no direct sun. Hemisphere fill on a down-facing normal uses the dark ground colour. The old body was one dark lambert material, and the floor carried a team-coloured cap, which read as teal on the home base. Pale ceramic albedo plus a shade-only bounce lifts those faces without a second scene light and without blowing out the sunlit side.

## Values chosen

Colours and factors live on `presentation.buildings`. Lighting and material:

| Name | Value |
| --- | --- |
| exterior | `#e5dcd0` |
| wall | `#c9bbaa` |
| floor | `#8a8884` |
| ceiling | `#e3dbd0` |
| soffit | `#b7a898` |
| graphite | `#3e3648` |
| home / enemy frame | `#7ec8c3` / `#e2a15a` |
| warm strip | `#ffb067`, emissive 0.42 |
| bounce | `#f3e6d4` |
| ambient | 0.72 |
| shadeLift | 1.55 |
| ceramic roughness / metalness | 0.86 / 0.04 |
| trim roughness / metalness | 0.58 / 0.16 |

Proud distances, all ≤ 0.1 m: plinth 0.045 (height 0.42), door-head line 0.06 (centre 3.5 m above the visual base, band 0.12), frame 0.08 (width 0.16), warm strip 0.05, coping 0.05 with a 0.025 lift and a 0.22 top border, floor finish 0.02, ceiling beams dropped 0.04 (spacing 4, width 0.18), ramp edge strips lifted 0.03.

Displayed colour is a CPU estimate of the Three.js r187 physical shader plus ACES at exposure 1.05, then sRGB. Direct sun is multiplied by 0.93 for a mid-angle Fresnel. `keep 1` leaves all indirect light in the diffuse lobe. `keep 0.88` is a pessimistic allowance for the specular energy the physical shader removes. CIE L* is from the tone-mapped linear colour. The apron row uses the ground shader's wrap lighting (wrap 0.18, shadeGrade 0.55) on a flat pad: height blend of basin and shoulder, then 80% toward apron ceramic `#ddd6c8`, with strata and grain left out. Haze starts at 760 m, so 60 m and 400 m are unfogged.

Using keep 0.88: shaded exterior `#c4b8a8` L* 75.4, sunlit exterior `#d9c4ad` L* 80.4, shaded wall `#b29f89` L* 66.7, floor `#8f7b68` L* 52.9, ceiling `#beb2a1` L* 73.1, shaded graphite `#1b121c` L* 6.9. The apron up-face estimates `#b4896c` L* 60.6. The shaded ceramic sits lighter than that apron, so the flag wall should read as pale stone rather than a black silhouette. Graphite stays a dark joint against it.

## How verified

No browser. The task forbids one. Collision is covered by the existing suite. Colour, trim, bounds, terminal tint, and the bounce hook were checked in Node by reading vertex attributes and by evaluating the lighting formula above.

`npm test` — 162 passed, 0 failed. The building-view line in that log is `building-view {"pieces":59,"drawCalls":6,"triangles":2022}`.

### `env -u NO_COLOR FORCE_COLOR=0 node /tmp/check-buildings2.mjs`

```
stats {"pieces":59,"drawCalls":6,"triangles":2022}
ok  draw calls  6
ok  triangles  2022
ok  no scene lights
trim/body vertices 3836 outside proudMax 0
ok  trim stays within proudMax
home floor top { n: 8, buckets: { '#8a8884': 8 } }
home flag wall { n: 10, buckets: { '#e5dcd0': 10 } }
home inner wall { n: 8, buckets: { '#c9bbaa': 8 } }
home ceiling down { n: 12, buckets: { '#e3dbd0': 12 } }
enemy flag wall { n: 10, buckets: { '#e5dcd0': 10 } }
ok  floor top is mineral
ok  home flag wall is exterior
ok  home inner wall is darker ceramic
ok  home ceiling is the ceiling colour
ok  enemy flag wall is exterior
plinth { n: 20, buckets: { '#3e3648': 20 } }
door head { n: 20, buckets: { '#3e3648': 20 } }
team frame { n: 16, buckets: { '#7ec8c3': 16 } }
enemy frame { n: 16, buckets: { '#e2a15a': 16 } }
parapet coping { n: 2, buckets: { '#3e3648': 2 } }
ceiling beams { n: 136, buckets: { '#3e3648': 136 } }
ok  plinth is graphite
ok  door-head line is graphite
ok  door frame is home accent
ok  door frame is enemy accent
ok  parapet coping is graphite
ok  ceiling beams are graphite
ok  terminal full
ok  terminal damaged/down
ok  terminal restored
ok  bounce hook
sun unit -0.765 0.500 -0.407
exterior shade +x keep1 #cbc0b1 L*78.1 y0.535 | keep0.88 #c4b8a8 L*75.4
exterior sun -x keep1 #dbc7b2 L*81.4 y0.592 | keep0.88 #d9c4ad L*80.4
wall shade +x keep1 #bba892 L*70.0 y0.408 | keep0.88 #b29f89 L*66.7
floor up keep1 #95816f L*55.2 y0.232 | keep0.88 #8f7b68 L*52.9
ceiling down keep1 #c5baaa L*76.0 y0.500 | keep0.88 #beb2a1 L*73.1
graphite shade keep1 #1f151f L*8.4 y0.009 | keep0.88 #1b121c L*6.9
graphite sun keep1 #29191f L*10.9 y0.012 | keep0.88 #27171d L*10.1
home accent shade keep1 #74a89b L*65.2 y0.343 | keep0.88 #6a9f92 L*61.7
enemy accent sun keep1 #d99445 L*66.9 y0.365 | keep0.88 #d79041 L*65.6
apron up (height blend, 80% ceramic) #b4896c L*60.6 y0.288
apron vertical shade, same albedo recipe #231b1f L*11.0
disposed 0
ALL CHECKS PASSED

```

The flag-wall sample starts above y = 55.05. At y = 55 the floor slab's buried east face shares the wall's x and is floor-coloured. That edge sits under the plinth.

### `npm ci`

```
(node:42132) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)

added 2 packages, and audited 3 packages in 391ms

found 0 vulnerabilities

```

### `npm run export -- public/standalone.html`

```

> long-feud-movement-demo@0.1.0 export
> node tools/export-standalone.mjs public/standalone.html

/Users/llm/.peon/worktrees/longfeud-level-look-lf-bldlook/public/standalone.html

```

### Bundle strings in `public/standalone.html`

```
$ rg -c 'buildingShade' public/standalone.html
$ rg -c 'buildingBounceColor' public/standalone.html
$ rg -c 'long-feud-building-bounce' public/standalone.html
5
4
1

```

### `npm test`

```

> long-feud-movement-demo@0.1.0 test
> node --test tests/*.test.mjs

(node:40557) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
TAP version 13
# (node:40560) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: ski sound requires ground contact and held ski; wind remains audible in flight
ok 1 - ski sound requires ground contact and held ski; wind remains audible in flight
  ---
  duration_ms: 0.900625
  type: 'test'
  ...
# Subtest: ground contact mix follows tangent speed, while vertical falling contributes to wind
ok 2 - ground contact mix follows tangent speed, while vertical falling contributes to wind
  ---
  duration_ms: 0.151375
  type: 'test'
  ...
# Subtest: jet audio follows actual thrust, independent of speed or stored energy
ok 3 - jet audio follows actual thrust, independent of speed or stored energy
  ---
  duration_ms: 0.184792
  type: 'test'
  ...
# Subtest: paused state is silent and movement layers remain bounded at exceptional speeds
ok 4 - paused state is silent and movement layers remain bounded at exceptional speeds
  ---
  duration_ms: 1.87775
  type: 'test'
  ...
# Subtest: landing responds to incoming normal velocity and ignores tangential travel
ok 5 - landing responds to incoming normal velocity and ignores tangential travel
  ---
  duration_ms: 0.11225
  type: 'test'
  ...
# backdrop-stats {"triangles":42640,"drawCalls":5,"budget":60000,"skyTriangles":2208,"ridgeTriangles":38320,"shellTriangles":1804,"structureTriangles":128,"lightTriangles":180,"quietWorksTriangles":2064,"minorWorksTriangles":48,"seamVertices":1056,"seamGapMetres":0,"nearJoinDegrees":1.3333726843647355,"perimeterClearanceMetres":0,"worksClearanceMetres":338,"sunDirection":{"x":-0.764655042137058,"y":0.5000000275529867,"z":-0.4065742724046698},"quietBounds":{"minX":2416,"maxX":2860,"minY":134.0601291304121,"maxY":861.9532470703125,"minZ":-750,"maxZ":778},"minorBounds":{"minX":-2648,"maxX":-2386,"minY":142.77085230324533,"maxY":344.7708435058594,"minZ":-420,"maxZ":-60}}
# (node:40561) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: backdrop recipe builds the same geometry twice and stays in budget
ok 6 - backdrop recipe builds the same geometry twice and stays in budget
  ---
  duration_ms: 99.493208
  type: 'test'
  ...
# Subtest: ridge, shell, structure and lights stay outside the terrain square
ok 7 - ridge, shell, structure and lights stay outside the terrain square
  ---
  duration_ms: 13.215709
  type: 'test'
  ...
# Subtest: the near ridge sits on the terrain perimeter with a flat join
ok 8 - the near ridge sits on the terrain perimeter with a flat join
  ---
  duration_ms: 13.444375
  type: 'test'
  ...
# Subtest: the east slope faces the valley and solid parts keep outward normals
ok 9 - the east slope faces the valley and solid parts keep outward normals
  ---
  duration_ms: 9.904166
  type: 'test'
  ...
# Subtest: from the valley the far crest clears the middle crest, which clears the near crest
ok 10 - from the valley the far crest clears the middle crest, which clears the near crest
  ---
  duration_ms: 11.096792
  type: 'test'
  ...
# Subtest: the sky shader follows the recipe and does not use scene fog
ok 11 - the sky shader follows the recipe and does not use scene fog
  ---
  duration_ms: 41.605458
  type: 'test'
  ...
# Subtest: world art keeps the lights and fog and no longer builds the placeholder ridge
ok 12 - world art keeps the lights and fog and no longer builds the placeholder ridge
  ---
  duration_ms: 20.48275
  type: 'test'
  ...
# (node:40562) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: level presentation holds the honeycomb sizes and leaves the countdown rules alone
ok 13 - level presentation holds the honeycomb sizes and leaves the countdown rules alone
  ---
  duration_ms: 0.460417
  type: 'test'
  ...
# Subtest: pointy-top cells are about 6 m across and only a thin band sits on the outline
ok 14 - pointy-top cells are about 6 m across and only a thin band sits on the outline
  ---
  duration_ms: 7.885709
  type: 'test'
  ...
# Subtest: the grid is gone past 150 m, bright ahead of the player, and dissolved at the top
ok 15 - the grid is gone past 150 m, bright ahead of the player, and dissolved at the top
  ---
  duration_ms: 0.143583
  type: 'test'
  ...
# Subtest: the strip lies in the boundary plane, follows the foot, and stays local
ok 16 - the strip lies in the boundary plane, follows the foot, and stays local
  ---
  duration_ms: 1.186167
  type: 'test'
  ...
# Subtest: the foot uses the valley heightfield and the mesh is one non-solid draw
ok 17 - the foot uses the valley heightfield and the mesh is one non-solid draw
  ---
  duration_ms: 1.349584
  type: 'test'
  ...
# (node:40563) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: countdown starts when the player is outside the mission area, including high above it
ok 18 - countdown starts when the player is outside the mission area, including high above it
  ---
  duration_ms: 11.049042
  type: 'test'
  ...
# Subtest: countdown stops on re-entry, refills at one second per second, and resumes from the partial value
ok 19 - countdown stops on re-entry, refills at one second per second, and resumes from the partial value
  ---
  duration_ms: 32.074334
  type: 'test'
  ...
# Subtest: at zero the attempt is failed, the player stays put, and it waits for restart
ok 20 - at zero the attempt is failed, the player stays put, and it waits for restart
  ---
  duration_ms: 0.202166
  type: 'test'
  ...
# Subtest: a carrier leaving the mission area loses the flag at once and the phase returns to outbound
ok 21 - a carrier leaving the mission area loses the flag at once and the phase returns to outbound
  ---
  duration_ms: 0.177167
  type: 'test'
  ...
# Subtest: entering the last 20 m of terrain fails the attempt immediately
ok 22 - entering the last 20 m of terrain fails the attempt immediately
  ---
  duration_ms: 0.117
  type: 'test'
  ...
# Subtest: a completed run stays complete outside the mission area and the player is not moved
ok 23 - a completed run stays complete outside the mission area and the player is not moved
  ---
  duration_ms: 0.135708
  type: 'test'
  ...
# building-view {"pieces":59,"drawCalls":6,"triangles":2022}
# (node:40564) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: step height is the stage value
ok 24 - step height is the stage value
  ---
  duration_ms: 0.429292
  type: 'test'
  ...
# Subtest: a suit stands on a box top
ok 25 - a suit stands on a box top
  ---
  duration_ms: 4.981584
  type: 'test'
  ...
# Subtest: wall slide keeps tangential speed within 2%
ok 26 - wall slide keeps tangential speed within 2%
  ---
  duration_ms: 0.9445
  type: 'test'
  ...
# Subtest: a ceiling stops upward motion and clamps vy <= 0
ok 27 - a ceiling stops upward motion and clamps vy <= 0
  ---
  duration_ms: 0.496333
  type: 'test'
  ...
# Subtest: a 0.45 m step is climbed and a 0.5 m step is not
ok 28 - a 0.45 m step is climbed and a 0.5 m step is not
  ---
  duration_ms: 4.820667
  type: 'test'
  ...
# Subtest: no suit tunnels a 0.8 m wall at guard speed
ok 29 - no suit tunnels a 0.8 m wall at guard speed
  ---
  duration_ms: 0.993333
  type: 'test'
  ...
# Subtest: a 12 degree ramp matches a 12 degree terrain run within 2% after 3 s
ok 30 - a 12 degree ramp matches a 12 degree terrain run within 2% after 3 s
  ---
  duration_ms: 28.670666
  type: 'test'
  ...
# Subtest: a ramp is walkable: boots gain height up the slope
ok 31 - a ramp is walkable: boots gain height up the slope
  ---
  duration_ms: 3.374709
  type: 'test'
  ...
# Subtest: every doorway and corridor admits all three suits
ok 32 - every doorway and corridor admits all three suits
  ---
  duration_ms: 5.621
  type: 'test'
  ...
# Subtest: createPlayer at HOME and ENEMY stands inside the spawn room, facing the door
ok 33 - createPlayer at HOME and ENEMY stands inside the spawn room, facing the door
  ---
  duration_ms: 0.732125
  type: 'test'
  ...
# Subtest: no base piece is within 12 m of its flag, and the lane stays open except the waystation
ok 34 - no base piece is within 12 m of its flag, and the lane stays open except the waystation
  ---
  duration_ms: 2.861083
  type: 'test'
  ...
# Subtest: every home piece has an enemy twin within 0.01 m and 1e-6 rad
ok 35 - every home piece has an enemy twin within 0.01 m and 1e-6 rad
  ---
  duration_ms: 0.224375
  type: 'test'
  ...
# Subtest: no terrain rises through a floor
ok 36 - no terrain rises through a floor
  ---
  duration_ms: 0.70625
  type: 'test'
  ...
# Subtest: a hall wall blocks a disc and the doorway does not
ok 37 - a hall wall blocks a disc and the doorway does not
  ---
  duration_ms: 8.3865
  type: 'test'
  ...
# Subtest: a light suit jets from the apron onto the roof, and the parapet stops a walk
ok 38 - a light suit jets from the apron onto the roof, and the parapet stops a walk
  ---
  duration_ms: 13.89425
  type: 'test'
  ...
# Subtest: all three suits ski the waystation at 30 m/s without dropping more than 5%
ok 39 - all three suits ski the waystation at 30 m/s without dropping more than 5%
  ---
  duration_ms: 12.922083
  type: 'test'
  ...
# Subtest: building view draws the collision pieces in a handful of calls
ok 40 - building view draws the collision pieces in a handful of calls
  ---
  duration_ms: 9.5595
  type: 'test'
  ...
# Subtest: forward from spawn reaches the flag stand
ok 41 - forward from spawn reaches the flag stand
  ---
  duration_ms: 17.922166
  type: 'test'
  ...
# Subtest: a straight walk out the open route is unchanged when the level solids are removed
ok 42 - a straight walk out the open route is unchanged when the level solids are removed
  ---
  duration_ms: 18.134083
  type: 'test'
  ...
# Subtest: the base is one connected building behind the flag
ok 43 - the base is one connected building behind the flag
  ---
  duration_ms: 1.624458
  type: 'test'
  ...
# (node:40565) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: bay solid blocks walking: every suit stops at the side wall and never ends inside it
ok 44 - bay solid blocks walking: every suit stops at the side wall and never ends inside it
  ---
  duration_ms: 44.822625
  type: 'test'
  ...
# Subtest: bay roof supports a player: landing rests at roof height and walking off falls
ok 45 - bay roof supports a player: landing rests at roof height and walking off falls
  ---
  duration_ms: 8.308292
  type: 'test'
  ...
# Subtest: capsules fit the service volume at every corner and the centre of both bays
ok 46 - capsules fit the service volume at every corner and the centre of both bays
  ---
  duration_ms: 0.288042
  type: 'test'
  ...
# Subtest: through lane clear: no solid intersects abs(z) <= 10 between the flags
ok 47 - through lane clear: no solid intersects abs(z) <= 10 between the flags
  ---
  duration_ms: 0.070667
  type: 'test'
  ...
# Subtest: projectile vs solid: disc, chaingun, grenade and mortar stop at a bay wall with no 425 m/s tunnel
ok 48 - projectile vs solid: disc, chaingun, grenade and mortar stop at a bay wall with no 425 m/s tunnel
  ---
  duration_ms: 10.88175
  type: 'test'
  ...
# Subtest: wall blocks blast: a bay wall stops damage and impulse that the same offset deals in the open
ok 49 - wall blocks blast: a bay wall stops damage and impulse that the same offset deals in the open
  ---
  duration_ms: 4.878208
  type: 'test'
  ...
# (node:40566) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: disc jump spends one disc and health and leaves the ground without jump or jet
ok 50 - disc jump spends one disc and health and leaves the ground without jump or jet
  ---
  duration_ms: 32.839333
  type: 'test'
  ...
# Subtest: closer exposed blast deals strictly more damage and impulse than a farther one
ok 51 - closer exposed blast deals strictly more damage and impulse than a farther one
  ---
  duration_ms: 2.75075
  type: 'test'
  ...
# Subtest: medium and heavy blast impulse is the light impulse divided by suit mass
ok 52 - medium and heavy blast impulse is the light impulse divided by suit mass
  ---
  duration_ms: 0.9835
  type: 'test'
  ...
# Subtest: blast launch survives ski-off walking and landing still stops
ok 53 - blast launch survives ski-off walking and landing still stops
  ---
  duration_ms: 0.391541
  type: 'test'
  ...
# Subtest: terrain between a blast and the player blocks damage and impulse
ok 54 - terrain between a blast and the player blocks damage and impulse
  ---
  duration_ms: 1.458
  type: 'test'
  ...
# Subtest: one explosion applies one damage event per target
ok 55 - one explosion applies one damage event per target
  ---
  duration_ms: 1.696291
  type: 'test'
  ...
# Subtest: disc speed, inheritance, expiry, cooldown and empty ammo follow the launcher
ok 56 - disc speed, inheritance, expiry, cooldown and empty ammo follow the launcher
  ---
  duration_ms: 76.835792
  type: 'test'
  ...
# Subtest: a disc cannot pass through terrain or a practice target between ticks
ok 57 - a disc cannot pass through terrain or a practice target between ticks
  ---
  duration_ms: 1.032792
  type: 'test'
  ...
# Subtest: default jet drain, recharge and trajectory match the normalised energy pool
ok 58 - default jet drain, recharge and trajectory match the normalised energy pool
  ---
  duration_ms: 45.229625
  type: 'test'
  ...
# Subtest: medkit heals once, stops on damage, and does not overheal
ok 59 - medkit heals once, stops on damage, and does not overheal
  ---
  duration_ms: 33.397834
  type: 'test'
  ...
# Subtest: a lethal self-blast fails the attempt once and reset clears combat state
ok 60 - a lethal self-blast fails the attempt once and reset clears combat state
  ---
  duration_ms: 1.065125
  type: 'test'
  ...
# Subtest: render cadence does not change the combat simulation
ok 61 - render cadence does not change the combat simulation
  ---
  duration_ms: 39.091167
  type: 'test'
  ...
# (node:40567) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: exercise remains ready inside the home start region and starts on departure
ok 62 - exercise remains ready inside the home start region and starts on departure
  ---
  duration_ms: 1.5955
  type: 'test'
  ...
# Subtest: passing high above the enemy or home standard does not collect or capture
ok 63 - passing high above the enemy or home standard does not collect or capture
  ---
  duration_ms: 0.182541
  type: 'test'
  ...
# Subtest: swept proximity collects the enemy standard even with endpoints outside its radius
ok 64 - swept proximity collects the enemy standard even with endpoints outside its radius
  ---
  duration_ms: 0.136958
  type: 'test'
  ...
# Subtest: swept return captures once and freezes the completion timer
ok 65 - swept return captures once and freezes the completion timer
  ---
  duration_ms: 0.092167
  type: 'test'
  ...
# Subtest: reset clears a completed attempt, projectiles, hits, and target cooldowns
ok 66 - reset clears a completed attempt, projectiles, hits, and target cooldowns
  ---
  duration_ms: 0.476791
  type: 'test'
  ...
# Subtest: a fired projectile hits a visible nearby target and starts its respawn timer
ok 67 - a fired projectile hits a visible nearby target and starts its respawn timer
  ---
  duration_ms: 13.559125
  type: 'test'
  ...
# Subtest: flag stands are at x = ±900, distinct from the spawn pads, and a carry to the home stand completes the run
ok 68 - flag stands are at x = ±900, distinct from the spawn pads, and a carry to the home stand completes the run
  ---
  duration_ms: 0.1895
  type: 'test'
  ...
# Subtest: projectiles expire after their maximum lifetime
ok 69 - projectiles expire after their maximum lifetime
  ---
  duration_ms: 0.21525
  type: 'test'
  ...
# (node:40568) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: grain generator is deterministic and tiles, including across zero
ok 70 - grain generator is deterministic and tiles, including across zero
  ---
  duration_ms: 240.590333
  type: 'test'
  ...
# Subtest: checked-in grain matches the generator, the png and the recorded hash
ok 71 - checked-in grain matches the generator, the png and the recorded hash
  ---
  duration_ms: 125.994125
  type: 'test'
  ...
# Subtest: grain has crust contrast and shallow normals, not cliffs
ok 72 - grain has crust contrast and shallow normals, not cliffs
  ---
  duration_ms: 106.420875
  type: 'test'
  ...
# Subtest: level presentation has a complete finite ground, sun, fill and linear haze
ok 73 - level presentation has a complete finite ground, sun, fill and linear haze
  ---
  duration_ms: 0.413667
  type: 'test'
  ...
# Subtest: sun position is 30 degrees up at azimuth 208, and the ground is not the fog colour
ok 74 - sun position is 30 degrees up at azimuth 208, and the ground is not the fog colour
  ---
  duration_ms: 0.121125
  type: 'test'
  ...
# Subtest: haze is clear through 600 m, light at the far base, and thick farther out
ok 75 - haze is clear through 600 m, light at the far base, and thick farther out
  ---
  duration_ms: 0.064708
  type: 'test'
  ...
# Subtest: ground material uploads every look parameter and does not scroll the grain
ok 76 - ground material uploads every look parameter and does not scroll the grain
  ---
  duration_ms: 2.442583
  type: 'test'
  ...
# Subtest: an upward normal maps grain +Z to world +Z
ok 77 - an upward normal maps grain +Z to world +Z
  ---
  duration_ms: 0.074417
  type: 'test'
  ...
# Subtest: terrain chunks share the ground material and carry no vertex colour
ok 78 - terrain chunks share the ground material and carry no vertex colour
  ---
  duration_ms: 31.377708
  type: 'test'
  ...
# Subtest: scene haze is linear fog taken from the level
ok 79 - scene haze is linear fog taken from the level
  ---
  duration_ms: 45.224542
  type: 'test'
  ...
# (node:40569) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: loadout capacities: each suit accepts exactly 3/5/4 held items and rejects one more
ok 80 - loadout capacities: each suit accepts exactly 3/5/4 held items and rejects one more
  ---
  duration_ms: 0.823375
  type: 'test'
  ...
# Subtest: loadout legality: mortar, shield, duplicates and the default presets
ok 81 - loadout legality: mortar, shield, duplicates and the default presets
  ---
  duration_ms: 1.197416
  type: 'test'
  ...
# Subtest: ammo pools exist only for equipped items and match suit capacities
ok 82 - ammo pools exist only for equipped items and match suit capacities
  ---
  duration_ms: 0.746042
  type: 'test'
  ...
# (node:40570) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: cell-range triangles and collision samples agree at barycentric interior points
ok 83 - cell-range triangles and collision samples agree at barycentric interior points
  ---
  duration_ms: 1.6385
  type: 'test'
  ...
# Subtest: flat skiing creates no motion without input and dissipates existing motion slowly
ok 84 - flat skiing creates no motion without input and dissipates existing motion slowly
  ---
  duration_ms: 36.272833
  type: 'test'
  ...
# Subtest: downhill skiing accelerates with jets off, without a ski-button boost
ok 85 - downhill skiing accelerates with jets off, without a ski-button boost
  ---
  duration_ms: 8.535958
  type: 'test'
  ...
# Subtest: releasing ski while grounded stops high-speed travel immediately without input
ok 86 - releasing ski while grounded stops high-speed travel immediately without input
  ---
  duration_ms: 11.64175
  type: 'test'
  ...
# Subtest: grounded ski-to-walk obeys a new direction and suit speed without residual lateral drift
ok 87 - grounded ski-to-walk obeys a new direction and suit speed without residual lateral drift
  ---
  duration_ms: 0.564417
  type: 'test'
  ...
# Subtest: grounded walking preserves analog magnitude and has no diagonal speed bonus
ok 88 - grounded walking preserves analog magnitude and has no diagonal speed bonus
  ---
  duration_ms: 0.278875
  type: 'test'
  ...
# Subtest: releasing ski holds the boots still on an inclined surface
ok 89 - releasing ski holds the boots still on an inclined surface
  ---
  duration_ms: 14.227541
  type: 'test'
  ...
# Subtest: high-speed landing applies walking control on the contact substep
ok 90 - high-speed landing applies walking control on the contact substep
  ---
  duration_ms: 1.634875
  type: 'test'
  ...
# Subtest: releasing ski in flight preserves momentum until genuine ground contact
ok 91 - releasing ski in flight preserves momentum until genuine ground contact
  ---
  duration_ms: 5.14025
  type: 'test'
  ...
# Subtest: walking can jump with ski released and keeps its takeoff momentum
ok 92 - walking can jump with ski released and keeps its takeoff momentum
  ---
  duration_ms: 0.84225
  type: 'test'
  ...
# Subtest: all armour presets can lift off and exhibit distinct lateral thrust
ok 93 - all armour presets can lift off and exhibit distinct lateral thrust
  ---
  duration_ms: 13.728125
  type: 'test'
  ...
# Subtest: empty held jets stay empty; releasing allows bounded recharge
ok 94 - empty held jets stay empty; releasing allows bounded recharge
  ---
  duration_ms: 33.007458
  type: 'test'
  ...
# Subtest: jump separates from ground and is not snapped down during ascent
ok 95 - jump separates from ground and is not snapped down during ascent
  ---
  duration_ms: 0.560958
  type: 'test'
  ...
# Subtest: airborne momentum persists, and axes have correct camera yaw and no diagonal bonus
ok 96 - airborne momentum persists, and axes have correct camera yaw and no diagonal bonus
  ---
  duration_ms: 2.534125
  type: 'test'
  ...
# Subtest: render cadence does not alter a fixed-step simulation
ok 97 - render cadence does not alter a fixed-step simulation
  ---
  duration_ms: 25.119583
  type: 'test'
  ...
# Subtest: high-speed and varied-input trajectories stay finite and above terrain
ok 98 - high-speed and varied-input trajectories stay finite and above terrain
  ---
  duration_ms: 45.20675
  type: 'test'
  ...
# Subtest: blast-free movement is numerically identical to the pre-combat controller
ok 99 - blast-free movement is numerically identical to the pre-combat controller
  ---
  duration_ms: 291.508917
  type: 'test'
  ...
# Subtest: invalid state recovers to a safe spawn without throwing
ok 100 - invalid state recovers to a safe spawn without throwing
  ---
  duration_ms: 0.151209
  type: 'test'
  ...
# (node:40574) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: terminal LOS: inside the service volume with a clear view is eligible; a solid between eye and terminal face denies with the LOS reason
ok 101 - terminal LOS: inside the service volume with a clear view is eligible; a solid between eye and terminal face denies with the LOS reason
  ---
  duration_ms: 3.274541
  type: 'test'
  ...
# Subtest: denial reasons: overflight, over speed limit, enemy-owned, within 3 s of damage, and busy each deny with their own reason code and grant nothing
ok 102 - denial reasons: overflight, over speed limit, enemy-owned, within 3 s of damage, and busy each deny with their own reason code and grant nothing
  ---
  duration_ms: 36.459708
  type: 'test'
  ...
# Subtest: HP service rate: 20/30/40 HP/s by suit over 1 s, never above max, nothing granted on entry or exit ticks beyond the rate
ok 103 - HP service rate: 20/30/40 HP/s by suit over 1 s, never above max, nothing granted on entry or exit ticks beyond the rate
  ---
  duration_ms: 56.138833
  type: 'test'
  ...
# Subtest: ammo and medkit service: pools refill to capacity at the specified rate and stop; a used medkit is restored after 1 s of service
ok 104 - ammo and medkit service: pools refill to capacity at the specified rate and stop; a used medkit is restored after 1 s of service
  ---
  duration_ms: 17.024
  type: 'test'
  ...
# Subtest: refit commit timing: commits on exactly the 42nd consecutive valid tick at 30/60/144 Hz stepping; a render frame with zero ticks neither loses nor duplicates the request
ok 105 - refit commit timing: commits on exactly the 42nd consecutive valid tick at 30/60/144 Hz stepping; a render frame with zero ticks neither loses nor duplicates the request
  ---
  duration_ms: 6.557958
  type: 'test'
  ...
# Subtest: refit cancellation: damage, death, leaving the volume, or station destruction on the completion tick leaves suit, slots, ammo, HP and energy untouched
ok 106 - refit cancellation: damage, death, leaving the volume, or station destruction on the completion tick leaves suit, slots, ammo, HP and energy untouched
  ---
  duration_ms: 6.030083
  type: 'test'
  ...
# Subtest: refit preserves the run: position, velocity, carried flag, elapsed time and score are identical before and after a successful mid-run refit; capture still happens exactly once afterwards
ok 107 - refit preserves the run: position, velocity, carried flag, elapsed time and score are identical before and after a successful mid-run refit; capture still happens exactly once afterwards
  ---
  duration_ms: 2.421125
  type: 'test'
  ...
# Subtest: refit creates nothing: repeated refits, re-applying the equipped preset, and swapping to and from a preset never increase HP, energy, ammunition or medkits and never clear a weapon cooldown
ok 108 - refit creates nothing: repeated refits, re-applying the equipped preset, and swapping to and from a preset never increase HP, energy, ammunition or medkits and never clear a weapon cooldown
  ---
  duration_ms: 7.236208
  type: 'test'
  ...
# Subtest: refit rejection: an illegal preset and an obstructed new capsule both reject and preserve all live equipment
ok 109 - refit rejection: an illegal preset and an obstructed new capsule both reject and preserve all live equipment
  ---
  duration_ms: 2.883625
  type: 'test'
  ...
# Subtest: absolute HP on refit: a medium at 78 HP refitting to heavy has 78 HP of 200; a heavy at 180 refitting to light has 100
ok 110 - absolute HP on refit: a medium at 78 HP refitting to heavy has 78 HP of 200; a heavy at 180 refitting to light has 100
  ---
  duration_ms: 3.31
  type: 'test'
  ...
# Subtest: automatic mode: off by default; when on, one attempt per visit, waits for validity, uses the same validation
ok 111 - automatic mode: off by default; when on, one attempt per visit, waits for validity, uses the same validation
  ---
  duration_ms: 23.347292
  type: 'test'
  ...
# Subtest: station destruction and wreck: hostile damage to 0 emits exactly one destruction event; the wreck stays solid and gives no service
ok 112 - station destruction and wreck: hostile damage to 0 emits exactly one destruction event; the wreck stays solid and gives no service
  ---
  duration_ms: 1.591459
  type: 'test'
  ...
# Subtest: repair and hysteresis: repairing a wreck to 150 HP re-enables it; damage to 149 keeps it functional; repair never exceeds 600
ok 113 - repair and hysteresis: repairing a wreck to 150 HP re-enables it; damage to 149 keeps it functional; repair never exceeds 600
  ---
  duration_ms: 0.141291
  type: 'test'
  ...
# Subtest: same-tick claim: two actors entering on the same tick yield one deterministic claimant and one busy; cancelling releases the claim
ok 114 - same-tick claim: two actors entering on the same tick yield one deterministic claimant and one busy; cancelling releases the claim
  ---
  duration_ms: 0.269291
  type: 'test'
  ...
# Subtest: repair drill: starts medium beside a disabled station, records no flag time, and completes when the station is re-enabled
ok 115 - repair drill: starts medium beside a disabled station, records no flag time, and completes when the station is re-enabled
  ---
  duration_ms: 37.973
  type: 'test'
  ...
# Subtest: spawn start: initial home-bay preparation keeps phase 'ready'; leaving the staging union starts the clock exactly once
ok 116 - spawn start: initial home-bay preparation keeps phase 'ready'; leaving the staging union starts the clock exactly once
  ---
  duration_ms: 1.693416
  type: 'test'
  ...
# Subtest: render cadence: 30/60/144 Hz with a scripted visit, refit, repair and service gives identical results
ok 117 - render cadence: 30/60/144 Hz with a scripted visit, refit, repair and service gives identical results
  ---
  duration_ms: 14.919
  type: 'test'
  ...
# (node:40575) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: full-map sampling stays finite at the corners, the centre and both flags
ok 118 - full-map sampling stays finite at the corners, the centre and both flags
  ---
  duration_ms: 0.934875
  type: 'test'
  ...
# Subtest: heightAt is unchanged by a half-turn about the map centre
ok 119 - heightAt is unchanged by a half-turn about the map centre
  ---
  duration_ms: 0.721625
  type: 'test'
  ...
# Subtest: each apron is level across its radius
ok 120 - each apron is level across its radius
  ---
  duration_ms: 3.193792
  type: 'test'
  ...
# Subtest: cell-range triangles use a-c-b / b-c-d and lie on the stored height plane
ok 121 - cell-range triangles use a-c-b / b-c-d and lie on the stored height plane
  ---
  duration_ms: 0.676583
  type: 'test'
  ...
# Subtest: full-detail chunks are the collision triangles, and the view stays inside budget
ok 122 - full-detail chunks are the collision triangles, and the view stays inside budget
  ---
  duration_ms: 103.456541
  type: 'test'
  ...
# Subtest: a coarser chunk shares the finer neighbour edge, including the midpoint
ok 123 - a coarser chunk shares the finer neighbour edge, including the midpoint
  ---
  duration_ms: 0.279291
  type: 'test'
  ...
# (node:40576) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: repair tool rules: energy is spent only on a damaged friendly structure in range with LOS
ok 124 - repair tool rules: energy is spent only on a damaged friendly structure in range with LOS
  ---
  duration_ms: 5.106791
  type: 'test'
  ...
# Subtest: medical tool rules: a second friendly actor is healed, never self, a wall, a corpse, or past maximum
ok 125 - medical tool rules: a second friendly actor is healed, never self, a wall, a corpse, or past maximum
  ---
  duration_ms: 1.479416
  type: 'test'
  ...
# (node:40577) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: event ids are stable, unique and assigned once
ok 126 - event ids are stable, unique and assigned once
  ---
  duration_ms: 12.935584
  type: 'test'
  ...
# Subtest: two same-type events in one tick get distinct ids
ok 127 - two same-type events in one tick get distinct ids
  ---
  duration_ms: 0.323375
  type: 'test'
  ...
# Subtest: ingesting the same batch twice yields no second cue
ok 128 - ingesting the same batch twice yields no second cue
  ---
  duration_ms: 0.429042
  type: 'test'
  ...
# Subtest: multiple ticks in one frame are consumed in order
ok 129 - multiple ticks in one frame are consumed in order
  ---
  duration_ms: 0.433542
  type: 'test'
  ...
# Subtest: a render frame with zero ticks mints no events
ok 130 - a render frame with zero ticks mints no events
  ---
  duration_ms: 0.557459
  type: 'test'
  ...
# Subtest: restart with reused tick numbers does not collide or resurrect events
ok 131 - restart with reused tick numbers does not collide or resurrect events
  ---
  duration_ms: 1.061375
  type: 'test'
  ...
# Subtest: target destruction is emitted once for the real transition
ok 132 - target destruction is emitted once for the real transition
  ---
  duration_ms: 15.25975
  type: 'test'
  ...
# Subtest: the event queue keeps only the newest events up to its bound
ok 133 - the event queue keeps only the newest events up to its bound
  ---
  duration_ms: 4.625875
  type: 'test'
  ...
# (node:40578) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: adapter and event ingestion do not mutate a real run
ok 134 - adapter and event ingestion do not mutate a real run
  ---
  duration_ms: 22.476917
  type: 'test'
  ...
# Subtest: depart, pickup and complete set objective and carrier state
ok 135 - depart, pickup and complete set objective and carrier state
  ---
  duration_ms: 0.42125
  type: 'test'
  ...
# Subtest: lethal failure clears carrier and instruction immediately
ok 136 - lethal failure clears carrier and instruction immediately
  ---
  duration_ms: 0.687042
  type: 'test'
  ...
# Subtest: fractional positive hp is not dead or zero
ok 137 - fractional positive hp is not dead or zero
  ---
  duration_ms: 0.128833
  type: 'test'
  ...
# Subtest: unknown values stay unknown
ok 138 - unknown values stay unknown
  ---
  duration_ms: 0.144375
  type: 'test'
  ...
# Subtest: equipment view matches each default loadout
ok 139 - equipment view matches each default loadout
  ---
  duration_ms: 0.274709
  type: 'test'
  ...
# Subtest: repair and medical report selection, energy funding and rejection
ok 140 - repair and medical report selection, energy funding and rejection
  ---
  duration_ms: 1.585792
  type: 'test'
  ...
# Subtest: held jet at empty energy does not report thrust
ok 141 - held jet at empty energy does not report thrust
  ---
  duration_ms: 0.326792
  type: 'test'
  ...
# Subtest: online, roster, chat and station presentation stay disabled
ok 142 - online, roster, chat and station presentation stay disabled
  ---
  duration_ms: 0.245959
  type: 'test'
  ...
# (node:40579) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: slot selection: keys 1-5 select filled slots and never change suit, position, HP, energy or ammo
ok 143 - slot selection: keys 1-5 select filled slots and never change suit, position, HP, energy or ammo
  ---
  duration_ms: 3.844833
  type: 'test'
  ...
# Subtest: switching cannot bypass cadence: cooldown and shot index persist across holster
ok 144 - switching cannot bypass cadence: cooldown and shot index persist across holster
  ---
  duration_ms: 34.726167
  type: 'test'
  ...
# Subtest: chaingun spin-up: no round before 0.30 s and then one round every 12 ticks
ok 145 - chaingun spin-up: no round before 0.30 s and then one round every 12 ticks
  ---
  duration_ms: 6.093792
  type: 'test'
  ...
# Subtest: chaingun spread determinism: indices 0..31 match the section 6 formula and repeat every 16
ok 146 - chaingun spread determinism: indices 0..31 match the section 6 formula and repeat every 16
  ---
  duration_ms: 1.513792
  type: 'test'
  ...
# Subtest: chaingun no tunnelling: a 425 m/s round cannot pass through a target or terrain
ok 147 - chaingun no tunnelling: a 425 m/s round cannot pass through a target or terrain
  ---
  duration_ms: 1.195208
  type: 'test'
  ...
# Subtest: chaingun inheritance: round velocity is aim direction times 425 plus shooter velocity
ok 148 - chaingun inheritance: round velocity is aim direction times 425 plus shooter velocity
  ---
  duration_ms: 0.506875
  type: 'test'
  ...
# Subtest: grenade pre-arm bounce uses the section 6 velocity and deals no damage
ok 149 - grenade pre-arm bounce uses the section 6 velocity and deals no damage
  ---
  duration_ms: 0.517459
  type: 'test'
  ...
# Subtest: grenade post-arm detonation: the first collision at or after 1.0 s detonates once
ok 150 - grenade post-arm detonation: the first collision at or after 1.0 s detonates once
  ---
  duration_ms: 0.373416
  type: 'test'
  ...
# Subtest: mortar timing and size: arms at 2.0 s with a 20 m 160 HP blast
ok 151 - mortar timing and size: arms at 2.0 s with a 20 m 160 HP blast
  ---
  duration_ms: 5.215833
  type: 'test'
  ...
# Subtest: resting arm: a shell at rest detonates on the tick its arming time arrives
ok 152 - resting arm: a shell at rest detonates on the tick its arming time arrives
  ---
  duration_ms: 0.462625
  type: 'test'
  ...
# Subtest: lifetime detonation: an airborne shell detonates once at 10 s
ok 153 - lifetime detonation: an airborne shell detonates once at 10 s
  ---
  duration_ms: 0.572417
  type: 'test'
  ...
# Subtest: grenade jump and mortar jump: self-blast damage and impulse follow suit mass
ok 154 - grenade jump and mortar jump: self-blast damage and impulse follow suit mass
  ---
  duration_ms: 0.930875
  type: 'test'
  ...
# Subtest: owner grace: a young shell misses its owner but its blast still hurts
ok 155 - owner grace: a young shell misses its owner but its blast still hurts
  ---
  duration_ms: 0.632917
  type: 'test'
  ...
# Subtest: nominal range: 45-degree grenade and mortar land within 2% of the flat-ground figures
ok 156 - nominal range: 45-degree grenade and mortar land within 2% of the flat-ground figures
  ---
  duration_ms: 48.018583
  type: 'test'
  ...
# Subtest: shield diversion: hostile damage spends energy first and overflow reaches HP
ok 157 - shield diversion: hostile damage spends energy first and overflow reaches HP
  ---
  duration_ms: 0.25475
  type: 'test'
  ...
# Subtest: shield upkeep contention: shield and jets share one pool and do not oscillate at empty
ok 158 - shield upkeep contention: shield and jets share one pool and do not oscillate at empty
  ---
  duration_ms: 9.722167
  type: 'test'
  ...
# Subtest: shield self-blast bypass and lockout: own blast ignores shield and depletion locks reactivation
ok 159 - shield self-blast bypass and lockout: own blast ignores shield and depletion locks reactivation
  ---
  duration_ms: 2.76225
  type: 'test'
  ...
# Subtest: shield legality: a light suit cannot toggle the shield
ok 160 - shield legality: a light suit cannot toggle the shield
  ---
  duration_ms: 0.213834
  type: 'test'
  ...
# Subtest: repair and medical fire with no target spends nothing
ok 161 - repair and medical fire with no target spends nothing
  ---
  duration_ms: 0.965583
  type: 'test'
  ...
# Subtest: render cadence: 30/60/144 Hz with all four weapons and shield match
ok 162 - render cadence: 30/60/144 Hz with all four weapons and shield match
  ---
  duration_ms: 36.470667
  type: 'test'
  ...
1..162
# tests 162
# suites 0
# pass 162
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 1167.825666

```

## What a reviewer must check by eye

- Home flag side, east of the building, at about 60 m and at about 400 m. The east wall is in shade. It should read as pale ceramic against the apron, with a graphite plinth, a graphite line near door-head height, cyan frames on the openings, and graphite coping along the parapet.
- Enemy flag side, west of that building, at the same two distances. That wall is in the sun. It should be the same ceramic, a little warmer, with amber frames.
- Inside the home spawn room: floor a muted warm stone, walls a step darker than the exterior ceramic, ceiling pale with graphite beam lines. No face pure black. The warm strips stay visible through the openings.
- Service terminals: an intact home terminal stays the mint state colour and an intact enemy terminal stays amber. Damaged and destroyed states still shift the tint.
- Ground next to the buildings matches the previous lighting. The bounce is only in the building materials.
- Doorways, the ramp, the parapet, and the waystation ski line feel the same. Trim does not collide.

## Open questions

- Sunlit exterior estimates at L* 80.4 and shaded exterior at L* 75.4. ACES pulls them together. If the flag side looks flat at 400 m, lower `shadeLift` (the shaded face darkens, the sunlit face barely moves).
- Shaded graphite estimates at `#1b121c`, L* 6.9. Confirm the plinth and the door-head line still read as lines at 60 m.
- Floor albedo is neutral `#8a8884`. The warm sun shifts the displayed colour to about `#8f7b68`. Confirm that reads as mineral.
- Waystation posts use the same plinth and door-head band as the walls. Confirm that collar is wanted on an 0.8 m post.
- Trim is a geometric offset, with no polygon offset on the body. At 400 m the 4–8 cm bands may shimmer.

## Commit

The sandbox blocked `git commit`. Nothing was committed. The foreman can commit the five files below. No workaround was attempted.

```
fatal: Unable to create '/Users/llm/projects/longfeud/.git/worktrees/longfeud-level-look-lf-bldlook/index.lock': Operation not permitted
fatal: Unable to create '/Users/llm/projects/longfeud/.git/worktrees/longfeud-level-look-lf-bldlook/index.lock': Operation not permitted
COMMIT_EXIT:128
```

`git status --short` after that attempt:

```
 M public/building-view.js
 M public/levels/relay-valley.js
 M public/standalone.html
 M tests/buildings.test.mjs
?? PEON_REPORT.md
```

HEAD is still `ea73621cb82f36d5ceb03bc782973d283b5f5b27`. Author and committer for the attempted commit were `Long Feud Agent <long-feud-agent@users.noreply.github.com>`. Suggested message: "Lift shaded bases so they read as pale ceramic".
