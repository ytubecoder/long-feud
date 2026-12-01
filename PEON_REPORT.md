# PEON_REPORT

Stage 3 backdrop for Relay Valley. Branch `peon/lf-backdrop`. No push.

## What changed

- New `public/backdrop.js`. It builds a shader sky, three ridge layers, and the east and west works from the level recipe. No WebGL context is required to build the geometry.
- `public/world-art.js` no longer builds the placeholder sky, the placeholder ridge, or the relay group. `addWorldArt` still sets the background, the exponential fog, and the two lights, then calls `addBackdrop`. The launcher and `WORLD_ART` are unchanged.
- `public/levels/relay-valley.js` replaces the placeholder backdrop record with the recipe. Sun, haze, ground, heights, bases, and solids are unchanged.
- `public/main.js` adds `backdrop:world.backdrop.stats()` to `window.longFeudDiagnostics()`. The existing `world.sky.position.set(camX,camY,camZ)` line is what makes the sky follow the camera.
- `tests/backdrop.test.mjs` builds the recipe twice in Node, checks the half-plane, the seam, the winding, the crest order, and the world-art wiring.
- `public/standalone.html` regenerated with `npm run export -- public/standalone.html`.

## Why

Section 7.3 asks for a peach-to-lilac sky with cloud bands and a sun glow, two or three paler ridge layers that continue the terrain edge, the Quiet Works to the east (arch, a pair of tapered towers, a long viaduct, a ring gantry, reservoirs, sparse warm lights), and a clearly smaller work to the west. Nothing scenic sits inside the 4,096 m square. Nothing collides. The triangle budget is about 60,000, in few draw calls. Section 3.3's approach is modelled geometry plus a shader sky, not a painted panorama.

## Decisions

- The sky is a `BackSide` sphere of radius 16,000 m, centred on the camera by the existing position update. Object-space `normalize(position)` is the view direction while the mesh stays unrotated. Scene fog is off on this material: in this Three.js revision fog runs after tone mapping, and a 16,000 m shell would become solid haze. The horizon colour is the haze colour `#e4c3a6`, so the sky meets the fogged distance as closely as that pipeline allows. Logarithmic-depth chunks are included so the depth test matches the terrain. `depthWrite` is false. The sky is the one backdrop piece allowed to cover the square, because a camera-centred dome cannot sit outside it.
- The sun glow uses `presentation.sun.position` at build time, normalised. It is not copied into the recipe. Measured direction: x -0.7126715072183699, y 0.6176486395892539, z 0.33258003670190595.
- Ridges are one indexed mesh with vertex colours and smooth normals. Each ring is the square offset outward, with a quarter-circle at each corner, so the corner does not pinch the way a radial offset did. The near layer's inner ring is the terrain perimeter at `heightAt`, and the profile is flat there (shelf smoothstep plus a hump that starts at t 0.62). The measured join is 1.33 degrees. Seam colour `#b3a3ad` duplicates `terrainHigh`. At the edge the current terrain tint is already saturated to that colour. The colour is duplicated so this module does not import the ground material.
- Three layers, with gaps so they are not coplanar: near ends at 980 m, the ring's outer edge is about 812 m, the middle starts at 1,080 m, the far starts at 1,960 m. The far lift is 520 m so its crest clears the middle crest from the valley. A node probe of this geometry, looking in a 35 degree cone, measured these elevation angles in degrees (near, middle, far): map centre looking east 4.27, 6.13, 7.25; east base looking east 5.40, 7.84, 8.67; west base looking west 6.49, 7.84, 9.62. The test locks centre-east as far above middle above near, each by more than half a degree.
- The near seam uses 256 steps per 4,096 m side, which is 16 m. From the mission boundary, about 512 m inside the edge, one step is about 1.8 degrees. Finer would spend the triangle budget on the seam.
- Quiet Works stand on the near layer's shelf, east of the square. Feet use the same continuation height as the ridge, then a bury, so they sit in the slope. The deck is a level line `deckLift` above the highest ground under it. The viaduct's far edge (outward 570 m) meets the towers (valley face near outward 524 m). The arch springs between the towers. The ring is a torus in the horizontal plane around the main tower, with four spokes from `spokes.count`. The west piece is a wedge bastion, a short deck, one mast, and one gallery light. No arch, no pair of towers, no ring.
- Five draw calls: sky, ridges, ceramic shell, graphite structure, occupation lights. Copper is a vertex colour on the structure mesh, so it uses the structure roughness 0.72 and metalness 0.26. Occupation lights are unlit `MeshBasic` quads. They are not point lights. Winding of Three.js primitives is copied; an upward hint had been flipping bottoms and vertical faces. The west mast's 12 triangles point away from its centre, and the shell has downward faces.
- No collision. Movement still samples `heightAt` only. Backdrop meshes set `userData.role` to `backdrop` or `sky` and `userData.solid` to false. This module does not import `terrain.js`, `physics.js`, `game.js`, or `combat.js`.
- No painting is used as a texture. Plates 01, 06, and 08 set the parts and the materials, not measured dimensions.
- Lights, fog, and the ground material were left for the other agents. `main.js` gained one field inside the existing diagnostics call.

## Parameters

Distances are metres. `outward` is measured from the terrain edge, not the map centre. Sky glow direction is `presentation.sun.position` (`x -900, y 780, z 420`), not a recipe field.

Recipe root: `stage` shader-sky-ridges-works, `budget` 60000, `haze` #e4c3a6.

Sky: `radius` 16000, `widthSegments` 48, `heightSegments` 24, `zenith` #b7a4c6, `horizon` #e4c3a6, `nadir` #5e566c, `cloud` #f6dccb, `sun` #ffd3aa, `cloudFrequency` 9.5, `cloudWarp` 6.5, `cloudCoverage` 0.42, `cloudSoftness` 0.38, `cloudStrength` 0.55, `sunPower` 48, `sunStrength` 1.15, `haloPower` 6, `haloStrength` 0.28, `zenithReach` 0.62, `nadirReach` 0.55, `cloudFloor` 0.02, `cloudFloorFade` 0.18, `cloudCrown` 0.92, `cloudCrownFade` 0.47.

Fixed in the shader, not the recipe: two warp harmonics at amplitudes 0.06 and 0.04, frequency scales 0.73, 0.37 and 0.51, a second band at height scale 2.15, warp scale 1.6 and phase 1.7, mixed 0.7 and 0.3.

Materials: shell #c6beb0, roughness 0.78, metalness 0.1. Structure #474653, roughness 0.72, metalness 0.26. Copper #98694f (colour only). Occupation #d7a16b. Ridge roughness 1, metalness 0.

Near ridge: `outward` 0, `reach` 980, `rings` 14, `sideSteps` 256, `cornerSteps` 8, `shelf` 18, `shelfEnd` 0.35, `humpStart` 0.62, `lift` 120, `valley` -28, `power` 3.2, `lobes` 5, `undulation` 34, `phaseTurns` 0.18, `color` #b3a3ad, `haze` 0.2, `seam` true.

Middle ridge: `outward` 1080, `reach` 760, `rings` 8, `sideSteps` 128, `cornerSteps` 6, `shelf` 0, `shelfEnd` 1, `humpStart` 0, `lift` 250, `valley` -40, `power` 2.2, `lobes` 4, `undulation` 48, `phaseTurns` 0.62, `color` #cbbec6, `haze` 0.46, `seam` false.

Far ridge: `outward` 1960, `reach` 900, `rings` 6, `sideSteps` 80, `cornerSteps` 4, `shelf` 0, `shelfEnd` 1, `humpStart` 0, `lift` 520, `valley` -30, `power` 2, `lobes` 3, `undulation` 40, `phaseTurns` 0.33, `color` #e3d4d2, `haze` 0.7, `seam` false.

Quiet Works, side east. Viaduct: `outward` 370, `depth` 200, `length` 1500, `thickness` 24, `deckLift` 78, `cap` 6, `capInsetDepth` 10, `capInsetLength` 20. Piers `along` -680, -500, -60, 540, 740, `baseX` 52, `baseZ` 38, `topX` 26, `topZ` 20, `bury` 10. Conduits: `radius` 9, `belowDeck` 16, `spacing` 24, `segments` 10, `endInset` 48. Reservoirs `along` -640, 40, 680, `radius` 36, `height` 46, `segments` 16, `embed` 1. Main tower: `along` -320, `outward` 600, `bottom` 76, `top` 22, `height` 700, `segments` 8. Pair tower: `along` 360, `outward` 600, `bottom` 62, `top` 18, `height` 660, `segments` 8. Footing: `extra` 16, `bury` 14, `rise` 8, `topScale` 0.4. Arch: `depth` 50, `thickness` 34, `segments` 40, `springLift` 300, `embed` 0.45. Arch lights: fractions 0.28, 0.5, 0.72, `width` 14, `height` 5, `depth` 1.2, `standoff` 0.8, `drop` 0.35. Ring: `radius` 200, `tube` 12, `radialSegments` 8, `tubularSegments` 64, `heightFraction` 0.74. Ring nodes: `width` 6, `height` 3.5, `depth` 6, `lift` 1.2. Collar: `extra` 14, `height` 20. Spokes: `thickness` 8, `count` 4. Gallery: `height` 7, `depth` 1.6, `margin` 70, `standoff` 0.4. Tower lights: `width` 16, `height` 11, `depth` 1.4, `standoff` 0.3, fractions 0.34, 0.5, 0.64. Copper marks: `width` 12, `height` 52, `depth` 1.1, `offset` 22, `fraction` 0.42, `standoff` 0.3.

West bastion: `along` -240, `outward` 390, `length` 360, `depth` 210, `faceHeight` 36, `backHeight` 118, `deckReach` 52, `deckThickness` 9, `bury` 6. Mast: `width` 16, `depth` 16, `height` 84. Gallery: `height` 6, `width` 128, `depth` 1.4, `standoff` 0.4.

## Draw calls and triangles

Measured by `buildBackdrop` and printed by the test:

| Mesh | Triangles | Draw calls |
| --- | ---: | ---: |
| Sky | 2,208 | 1 |
| Ridges | 38,320 | 1 |
| Shell | 1,804 | 1 |
| Structure | 128 | 1 |
| Occupation lights | 180 | 1 |
| Total | 42,640 | 5 |

Budget 60,000. Quiet Works 2,064 triangles. West bastion 48 triangles. Seam vertices 1,056. Seam gap 0 m. Near join 1.333 degrees. Perimeter clearance 0 m, because the seam is the perimeter. Works clearance 338 m (the west deck's valley face). Quiet bounds x 2,416 to 2,860, y 134.06 to 861.95, z -750 to 778. Minor bounds x -2,648 to -2,386, y 142.77 to 344.77, z -420 to -60. Half the square is 2,048.

The removed stage 1 art was 1 sky mesh, 1 ridge mesh, and 59 relay meshes (counted from the deleted constructors). That is 61 draws replaced by 5, a net of 56 fewer backdrop draws. If the stage 1 scene was about 115 draws including those 61, this leaves about 59 before the other agents add theirs. The 150 draw budget and the 350,000 terrain-triangle budget are untouched. I did not re-measure the deleted placeholder's triangle count.

`window.longFeudDiagnostics().backdrop` returns the stats object above, including `quietBounds` and `minorBounds`.

## How this was verified

`npm test` — 85 tests, 0 failures. The backdrop tests build geometry in Node with the real `heightAt`, compare two builds vertex for vertex, reject any scenery triangle that is not entirely in one outer half-plane, check the seam against `heightAt`, check the east hump normal points back toward the valley (`normal.x` about -0.35), check the west mast faces point outward, and check crest order. No browser and no GPU.

`npm run export -- public/standalone.html` wrote the bundle. This worktree had no `node_modules`; esbuild was resolved through a temporary symlink to the existing install in the main checkout, then the symlink was removed. The generated file contains `zenithReach`, `uCloudFrequency`, and `Quiet Works`. It is not committed as a symlink and `node_modules` is not in the tree.

## What a browser still has to show

- Whether the seam disappears against the terrain once the ground-material agent lands, including after ACES. The seam colour matches today's saturated edge tint. Fog after tone mapping can still leave a line.
- Whether the three ridges, the arch, the ring, and the viaduct read as plates 01, 06, and 08. Crest angles were measured. Pixels were not.
- The real frame's draw-call count. The figure of 5 is the mesh count.
- The deck meeting the towers (about 46 m of overlap) and the ring sitting in front of the middle ridge.
- The sky following the camera while the player turns. The position update is the existing line; it was not exercised in a renderer.

## Open questions

- If the ground material stops saturating to `#b3a3ad` at the edge, the duplicated seam colour will show. It should then track that tint.
- 16 m seam steps may look faceted from the last legal metres before the fail band. `sideSteps` is the knob. Raising it spends ridge triangles; 17,360 of the 60,000 budget are unused.
- Copper cannot have its own roughness without a sixth draw call.
- The west bastion is a wedge because the spec asks for a minor work, not a second Quiet Works. Plate 01's relay is the east mass.

## Command output

### `npm test`

```
> long-feud-movement-demo@0.1.0 test
> node --test tests/*.test.mjs

(node:44493) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
TAP version 13
# (node:44494) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: ski sound requires ground contact and held ski; wind remains audible in flight
ok 1 - ski sound requires ground contact and held ski; wind remains audible in flight
  ---
  duration_ms: 0.429375
  type: 'test'
  ...
# Subtest: ground contact mix follows tangent speed, while vertical falling contributes to wind
ok 2 - ground contact mix follows tangent speed, while vertical falling contributes to wind
  ---
  duration_ms: 0.067458
  type: 'test'
  ...
# Subtest: jet audio follows actual thrust, independent of speed or stored energy
ok 3 - jet audio follows actual thrust, independent of speed or stored energy
  ---
  duration_ms: 0.089209
  type: 'test'
  ...
# Subtest: paused state is silent and movement layers remain bounded at exceptional speeds
ok 4 - paused state is silent and movement layers remain bounded at exceptional speeds
  ---
  duration_ms: 0.650875
  type: 'test'
  ...
# Subtest: landing responds to incoming normal velocity and ignores tangential travel
ok 5 - landing responds to incoming normal velocity and ignores tangential travel
  ---
  duration_ms: 0.178125
  type: 'test'
  ...
# backdrop-stats {"triangles":42640,"drawCalls":5,"budget":60000,"skyTriangles":2208,"ridgeTriangles":38320,"shellTriangles":1804,"structureTriangles":128,"lightTriangles":180,"quietWorksTriangles":2064,"minorWorksTriangles":48,"seamVertices":1056,"seamGapMetres":0,"nearJoinDegrees":1.3333726843647355,"perimeterClearanceMetres":0,"worksClearanceMetres":338,"sunDirection":{"x":-0.7126715072183699,"y":0.6176486395892539,"z":0.33258003670190595},"quietBounds":{"minX":2416,"maxX":2860,"minY":134.0601291304121,"maxY":861.9532470703125,"minZ":-750,"maxZ":778},"minorBounds":{"minX":-2648,"maxX":-2386,"minY":142.77085230324533,"maxY":344.7708435058594,"minZ":-420,"maxZ":-60}}
# (node:44495) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: backdrop recipe builds the same geometry twice and stays in budget
ok 6 - backdrop recipe builds the same geometry twice and stays in budget
  ---
  duration_ms: 64.627333
  type: 'test'
  ...
# Subtest: ridge, shell, structure and lights stay outside the terrain square
ok 7 - ridge, shell, structure and lights stay outside the terrain square
  ---
  duration_ms: 13.391459
  type: 'test'
  ...
# Subtest: the near ridge sits on the terrain perimeter with a flat join
ok 8 - the near ridge sits on the terrain perimeter with a flat join
  ---
  duration_ms: 9.753042
  type: 'test'
  ...
# Subtest: the east slope faces the valley and solid parts keep outward normals
ok 9 - the east slope faces the valley and solid parts keep outward normals
  ---
  duration_ms: 11.111917
  type: 'test'
  ...
# Subtest: from the valley the far crest clears the middle crest, which clears the near crest
ok 10 - from the valley the far crest clears the middle crest, which clears the near crest
  ---
  duration_ms: 11.416209
  type: 'test'
  ...
# Subtest: the sky shader follows the recipe and does not use scene fog
ok 11 - the sky shader follows the recipe and does not use scene fog
  ---
  duration_ms: 17.314917
  type: 'test'
  ...
# Subtest: world art keeps the lights and fog and no longer builds the placeholder ridge
ok 12 - world art keeps the lights and fog and no longer builds the placeholder ridge
  ---
  duration_ms: 9.105583
  type: 'test'
  ...
# (node:44496) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: countdown starts when the player is outside the mission area, including high above it
ok 13 - countdown starts when the player is outside the mission area, including high above it
  ---
  duration_ms: 2.263125
  type: 'test'
  ...
# Subtest: countdown stops on re-entry, refills at one second per second, and resumes from the partial value
ok 14 - countdown stops on re-entry, refills at one second per second, and resumes from the partial value
  ---
  duration_ms: 4.033792
  type: 'test'
  ...
# Subtest: at zero the attempt is failed, the player stays put, and it waits for restart
ok 15 - at zero the attempt is failed, the player stays put, and it waits for restart
  ---
  duration_ms: 0.150083
  type: 'test'
  ...
# Subtest: a carrier leaving the mission area loses the flag at once and the phase returns to outbound
ok 16 - a carrier leaving the mission area loses the flag at once and the phase returns to outbound
  ---
  duration_ms: 0.093584
  type: 'test'
  ...
# Subtest: entering the last 20 m of terrain fails the attempt immediately
ok 17 - entering the last 20 m of terrain fails the attempt immediately
  ---
  duration_ms: 0.131208
  type: 'test'
  ...
# Subtest: a completed run stays complete outside the mission area and the player is not moved
ok 18 - a completed run stays complete outside the mission area and the player is not moved
  ---
  duration_ms: 0.06475
  type: 'test'
  ...
# (node:44497) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: disc jump spends one disc and health and leaves the ground without jump or jet
ok 19 - disc jump spends one disc and health and leaves the ground without jump or jet
  ---
  duration_ms: 11.970917
  type: 'test'
  ...
# Subtest: closer exposed blast deals strictly more damage and impulse than a farther one
ok 20 - closer exposed blast deals strictly more damage and impulse than a farther one
  ---
  duration_ms: 1.596292
  type: 'test'
  ...
# Subtest: medium and heavy blast impulse is the light impulse divided by suit mass
ok 21 - medium and heavy blast impulse is the light impulse divided by suit mass
  ---
  duration_ms: 0.845708
  type: 'test'
  ...
# Subtest: blast launch survives ski-off walking and landing still stops
ok 22 - blast launch survives ski-off walking and landing still stops
  ---
  duration_ms: 0.287459
  type: 'test'
  ...
# Subtest: terrain between a blast and the player blocks damage and impulse
ok 23 - terrain between a blast and the player blocks damage and impulse
  ---
  duration_ms: 0.820625
  type: 'test'
  ...
# Subtest: one explosion applies one damage event per target
ok 24 - one explosion applies one damage event per target
  ---
  duration_ms: 1.13175
  type: 'test'
  ...
# Subtest: disc speed, inheritance, expiry, cooldown and empty ammo follow the launcher
ok 25 - disc speed, inheritance, expiry, cooldown and empty ammo follow the launcher
  ---
  duration_ms: 19.804208
  type: 'test'
  ...
# Subtest: a disc cannot pass through terrain or a practice target between ticks
ok 26 - a disc cannot pass through terrain or a practice target between ticks
  ---
  duration_ms: 0.591833
  type: 'test'
  ...
# Subtest: default jet drain, recharge and trajectory match the normalised energy pool
ok 27 - default jet drain, recharge and trajectory match the normalised energy pool
  ---
  duration_ms: 5.643667
  type: 'test'
  ...
# Subtest: medkit heals once, stops on damage, and does not overheal
ok 28 - medkit heals once, stops on damage, and does not overheal
  ---
  duration_ms: 4.161667
  type: 'test'
  ...
# Subtest: a lethal self-blast fails the attempt once and reset clears combat state
ok 29 - a lethal self-blast fails the attempt once and reset clears combat state
  ---
  duration_ms: 0.805583
  type: 'test'
  ...
# Subtest: render cadence does not change the combat simulation
ok 30 - render cadence does not change the combat simulation
  ---
  duration_ms: 21.033459
  type: 'test'
  ...
# (node:44498) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: exercise remains ready inside the home start region and starts on departure
ok 31 - exercise remains ready inside the home start region and starts on departure
  ---
  duration_ms: 1.166333
  type: 'test'
  ...
# Subtest: passing high above the enemy or home standard does not collect or capture
ok 32 - passing high above the enemy or home standard does not collect or capture
  ---
  duration_ms: 0.205541
  type: 'test'
  ...
# Subtest: swept proximity collects the enemy standard even with endpoints outside its radius
ok 33 - swept proximity collects the enemy standard even with endpoints outside its radius
  ---
  duration_ms: 0.140583
  type: 'test'
  ...
# Subtest: swept return captures once and freezes the completion timer
ok 34 - swept return captures once and freezes the completion timer
  ---
  duration_ms: 0.088042
  type: 'test'
  ...
# Subtest: reset clears a completed attempt, projectiles, hits, and target cooldowns
ok 35 - reset clears a completed attempt, projectiles, hits, and target cooldowns
  ---
  duration_ms: 0.43875
  type: 'test'
  ...
# Subtest: a fired projectile hits a visible nearby target and starts its respawn timer
ok 36 - a fired projectile hits a visible nearby target and starts its respawn timer
  ---
  duration_ms: 8.620709
  type: 'test'
  ...
# Subtest: flag stands are at x = ±900, distinct from the spawn pads, and a carry to the home stand completes the run
ok 37 - flag stands are at x = ±900, distinct from the spawn pads, and a carry to the home stand completes the run
  ---
  duration_ms: 0.1665
  type: 'test'
  ...
# Subtest: projectiles expire after their maximum lifetime
ok 38 - projectiles expire after their maximum lifetime
  ---
  duration_ms: 0.490708
  type: 'test'
  ...
# (node:44499) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: loadout capacities: each suit accepts exactly 3/5/4 held items and rejects one more
ok 39 - loadout capacities: each suit accepts exactly 3/5/4 held items and rejects one more
  ---
  duration_ms: 0.439083
  type: 'test'
  ...
# Subtest: loadout legality: mortar, shield, duplicates and the default presets
ok 40 - loadout legality: mortar, shield, duplicates and the default presets
  ---
  duration_ms: 0.999458
  type: 'test'
  ...
# Subtest: ammo pools exist only for equipped items and match suit capacities
ok 41 - ammo pools exist only for equipped items and match suit capacities
  ---
  duration_ms: 0.4035
  type: 'test'
  ...
# (node:44500) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: cell-range triangles and collision samples agree at barycentric interior points
ok 42 - cell-range triangles and collision samples agree at barycentric interior points
  ---
  duration_ms: 0.822333
  type: 'test'
  ...
# Subtest: flat skiing creates no motion without input and dissipates existing motion slowly
ok 43 - flat skiing creates no motion without input and dissipates existing motion slowly
  ---
  duration_ms: 2.324959
  type: 'test'
  ...
# Subtest: downhill skiing accelerates with jets off, without a ski-button boost
ok 44 - downhill skiing accelerates with jets off, without a ski-button boost
  ---
  duration_ms: 2.085709
  type: 'test'
  ...
# Subtest: releasing ski while grounded stops high-speed travel immediately without input
ok 45 - releasing ski while grounded stops high-speed travel immediately without input
  ---
  duration_ms: 2.155833
  type: 'test'
  ...
# Subtest: grounded ski-to-walk obeys a new direction and suit speed without residual lateral drift
ok 46 - grounded ski-to-walk obeys a new direction and suit speed without residual lateral drift
  ---
  duration_ms: 0.361917
  type: 'test'
  ...
# Subtest: grounded walking preserves analog magnitude and has no diagonal speed bonus
ok 47 - grounded walking preserves analog magnitude and has no diagonal speed bonus
  ---
  duration_ms: 0.295666
  type: 'test'
  ...
# Subtest: releasing ski holds the boots still on an inclined surface
ok 48 - releasing ski holds the boots still on an inclined surface
  ---
  duration_ms: 2.541667
  type: 'test'
  ...
# Subtest: high-speed landing applies walking control on the contact substep
ok 49 - high-speed landing applies walking control on the contact substep
  ---
  duration_ms: 0.184541
  type: 'test'
  ...
# Subtest: releasing ski in flight preserves momentum until genuine ground contact
ok 50 - releasing ski in flight preserves momentum until genuine ground contact
  ---
  duration_ms: 0.879375
  type: 'test'
  ...
# Subtest: walking can jump with ski released and keeps its takeoff momentum
ok 51 - walking can jump with ski released and keeps its takeoff momentum
  ---
  duration_ms: 0.342167
  type: 'test'
  ...
# Subtest: all armour presets can lift off and exhibit distinct lateral thrust
ok 52 - all armour presets can lift off and exhibit distinct lateral thrust
  ---
  duration_ms: 0.461667
  type: 'test'
  ...
# Subtest: empty held jets stay empty; releasing allows bounded recharge
ok 53 - empty held jets stay empty; releasing allows bounded recharge
  ---
  duration_ms: 3.637958
  type: 'test'
  ...
# Subtest: jump separates from ground and is not snapped down during ascent
ok 54 - jump separates from ground and is not snapped down during ascent
  ---
  duration_ms: 0.102166
  type: 'test'
  ...
# Subtest: airborne momentum persists, and axes have correct camera yaw and no diagonal bonus
ok 55 - airborne momentum persists, and axes have correct camera yaw and no diagonal bonus
  ---
  duration_ms: 0.279375
  type: 'test'
  ...
# Subtest: render cadence does not alter a fixed-step simulation
ok 56 - render cadence does not alter a fixed-step simulation
  ---
  duration_ms: 3.006375
  type: 'test'
  ...
# Subtest: high-speed and varied-input trajectories stay finite and above terrain
ok 57 - high-speed and varied-input trajectories stay finite and above terrain
  ---
  duration_ms: 6.994584
  type: 'test'
  ...
# Subtest: blast-free movement is numerically identical to the pre-combat controller
ok 58 - blast-free movement is numerically identical to the pre-combat controller
  ---
  duration_ms: 17.008042
  type: 'test'
  ...
# Subtest: invalid state recovers to a safe spawn without throwing
ok 59 - invalid state recovers to a safe spawn without throwing
  ---
  duration_ms: 0.213417
  type: 'test'
  ...
# (node:44501) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: full-map sampling stays finite at the corners, the centre and both flags
ok 60 - full-map sampling stays finite at the corners, the centre and both flags
  ---
  duration_ms: 0.482
  type: 'test'
  ...
# Subtest: heightAt is unchanged by a half-turn about the map centre
ok 61 - heightAt is unchanged by a half-turn about the map centre
  ---
  duration_ms: 0.369209
  type: 'test'
  ...
# Subtest: each apron is level across its radius
ok 62 - each apron is level across its radius
  ---
  duration_ms: 2.185583
  type: 'test'
  ...
# Subtest: cell-range triangles use a-c-b / b-c-d and lie on the stored height plane
ok 63 - cell-range triangles use a-c-b / b-c-d and lie on the stored height plane
  ---
  duration_ms: 0.592333
  type: 'test'
  ...
# Subtest: full-detail chunks are the collision triangles, and the view stays inside budget
ok 64 - full-detail chunks are the collision triangles, and the view stays inside budget
  ---
  duration_ms: 79.643334
  type: 'test'
  ...
# Subtest: a coarser chunk shares the finer neighbour edge, including the midpoint
ok 65 - a coarser chunk shares the finer neighbour edge, including the midpoint
  ---
  duration_ms: 0.2755
  type: 'test'
  ...
# (node:44502) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: slot selection: keys 1-5 select filled slots and never change suit, position, HP, energy or ammo
ok 66 - slot selection: keys 1-5 select filled slots and never change suit, position, HP, energy or ammo
  ---
  duration_ms: 2.055375
  type: 'test'
  ...
# Subtest: switching cannot bypass cadence: cooldown and shot index persist across holster
ok 67 - switching cannot bypass cadence: cooldown and shot index persist across holster
  ---
  duration_ms: 23.184333
  type: 'test'
  ...
# Subtest: chaingun spin-up: no round before 0.30 s and then one round every 12 ticks
ok 68 - chaingun spin-up: no round before 0.30 s and then one round every 12 ticks
  ---
  duration_ms: 2.946708
  type: 'test'
  ...
# Subtest: chaingun spread determinism: indices 0..31 match the section 6 formula and repeat every 16
ok 69 - chaingun spread determinism: indices 0..31 match the section 6 formula and repeat every 16
  ---
  duration_ms: 1.07225
  type: 'test'
  ...
# Subtest: chaingun no tunnelling: a 425 m/s round cannot pass through a target or terrain
ok 70 - chaingun no tunnelling: a 425 m/s round cannot pass through a target or terrain
  ---
  duration_ms: 1.183334
  type: 'test'
  ...
# Subtest: chaingun inheritance: round velocity is aim direction times 425 plus shooter velocity
ok 71 - chaingun inheritance: round velocity is aim direction times 425 plus shooter velocity
  ---
  duration_ms: 0.409541
  type: 'test'
  ...
# Subtest: grenade pre-arm bounce uses the section 6 velocity and deals no damage
ok 72 - grenade pre-arm bounce uses the section 6 velocity and deals no damage
  ---
  duration_ms: 0.65125
  type: 'test'
  ...
# Subtest: grenade post-arm detonation: the first collision at or after 1.0 s detonates once
ok 73 - grenade post-arm detonation: the first collision at or after 1.0 s detonates once
  ---
  duration_ms: 0.352
  type: 'test'
  ...
# Subtest: mortar timing and size: arms at 2.0 s with a 20 m 160 HP blast
ok 74 - mortar timing and size: arms at 2.0 s with a 20 m 160 HP blast
  ---
  duration_ms: 5.07475
  type: 'test'
  ...
# Subtest: resting arm: a shell at rest detonates on the tick its arming time arrives
ok 75 - resting arm: a shell at rest detonates on the tick its arming time arrives
  ---
  duration_ms: 0.333416
  type: 'test'
  ...
# Subtest: lifetime detonation: an airborne shell detonates once at 10 s
ok 76 - lifetime detonation: an airborne shell detonates once at 10 s
  ---
  duration_ms: 0.265583
  type: 'test'
  ...
# Subtest: grenade jump and mortar jump: self-blast damage and impulse follow suit mass
ok 77 - grenade jump and mortar jump: self-blast damage and impulse follow suit mass
  ---
  duration_ms: 0.928667
  type: 'test'
  ...
# Subtest: owner grace: a young shell misses its owner but its blast still hurts
ok 78 - owner grace: a young shell misses its owner but its blast still hurts
  ---
  duration_ms: 0.698333
  type: 'test'
  ...
# Subtest: nominal range: 45-degree grenade and mortar land within 2% of the flat-ground figures
ok 79 - nominal range: 45-degree grenade and mortar land within 2% of the flat-ground figures
  ---
  duration_ms: 33.9075
  type: 'test'
  ...
# Subtest: shield diversion: hostile damage spends energy first and overflow reaches HP
ok 80 - shield diversion: hostile damage spends energy first and overflow reaches HP
  ---
  duration_ms: 0.198791
  type: 'test'
  ...
# Subtest: shield upkeep contention: shield and jets share one pool and do not oscillate at empty
ok 81 - shield upkeep contention: shield and jets share one pool and do not oscillate at empty
  ---
  duration_ms: 3.915041
  type: 'test'
  ...
# Subtest: shield self-blast bypass and lockout: own blast ignores shield and depletion locks reactivation
ok 82 - shield self-blast bypass and lockout: own blast ignores shield and depletion locks reactivation
  ---
  duration_ms: 2.020916
  type: 'test'
  ...
# Subtest: shield legality: a light suit cannot toggle the shield
ok 83 - shield legality: a light suit cannot toggle the shield
  ---
  duration_ms: 0.110125
  type: 'test'
  ...
# Subtest: repair and medical fire is rejected as not implemented and spends nothing
ok 84 - repair and medical fire is rejected as not implemented and spends nothing
  ---
  duration_ms: 0.237833
  type: 'test'
  ...
# Subtest: render cadence: 30/60/144 Hz with all four weapons and shield match
ok 85 - render cadence: 30/60/144 Hz with all four weapons and shield match
  ---
  duration_ms: 32.304416
  type: 'test'
  ...
1..85
# tests 85
# suites 0
# pass 85
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 508.474
```

### `npm run export -- public/standalone.html`

```
> long-feud-movement-demo@0.1.0 export
> node tools/export-standalone.mjs public/standalone.html

/Users/llm/.peon/worktrees/longfeud-level-look-lf-backdrop/public/standalone.html
```

## Commit

The sandbox blocked the commit. Nothing was committed. The files are left in the worktree.

```
fatal: Unable to create '/Users/llm/projects/longfeud/.git/worktrees/longfeud-level-look-lf-backdrop/index.lock': Operation not permitted
```
