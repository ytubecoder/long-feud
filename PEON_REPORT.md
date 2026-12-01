# PEON_REPORT — stage 2, ground and light

Branch `peon/lf-ground`. Stage 2 of `docs/LEVEL_WORLD_SPEC.md` (sections 3.2, 7.1, 7.2). The flat hazy pink was the old vertex tint (three similar pinks) plus a hemisphere fill of 1.7 sitting on the same exposure as the sun. This stage replaces that tint with one shared ground shader, a low warm sun, a weaker cool fill, and linear haze.

## What changed

- `public/ground-material.js` — one `ShaderMaterial` named `Relay Valley ground` for every terrain chunk. Broad colour from height and slope. Medium colour from world-position strata and deposits. Fine colour and a shallow normal from one generated grain tile. Lighting is Lambert times `RECIPROCAL_PI`, the same factor MeshStandard uses, so the ceramic apron and the `#aaa2aa` capture pad share an exposure.
- `tools/generate-ground-grain.mjs` writes `public/textures/relay-valley-grain.png`, `.js`, and `.json`. The runtime imports the JS module (base64 RGBA). The standalone exporter only inlines local audio, image, and CSS URLs, so a `TextureLoader` path would be dropped. The PNG is the review copy. The test decodes it.
- `public/terrain-view.js` takes that material and no longer writes a vertex colour. Chunk counts, the curtain, and the LOD rebuild are unchanged.
- `public/levels/relay-valley.js` presentation block holds every ground, sun, fill, and haze number. Apron centres stay on `bases.home.apron` and `bases.enemy.apron`.
- `public/world-art.js` sets `THREE.Fog(color, near, far)`. The directional light and the hemisphere already read `presentation.sun` and `presentation.fill`, so those intensities moved with the level data. The placeholder ridge is still `MeshStandardMaterial` `#69677b`.
- `public/main.js` builds the material, passes it into `createTerrainView`, and adds `ground: groundDiagnostics()` on `window.longFeudDiagnostics()`.
- `tests/ground-material.test.mjs` checks generator determinism, the checked-in grain, and that every presentation number is present and finite.
- `public/standalone.html` regenerated. It contains the shader name, `RECIPROCAL_PI`, `grainMetres`, and grain sha256 `cbd049d9ad302831e965db1f656e7b6488113e5ca9040f3aa0381d570caba7c6`. It does not reference `textures/relay-valley-grain.png`.

Draw calls added: **0**. Triangles added: **0**. The chunks that stage 1 already drew now share this material. One grain texture is bound on those draws. At the home flag `(-900, 0)`, `createTerrainView` reports 5 terrain draw calls and 95,456 triangles (budget 350,000). The whole-scene budget is 150 draws. Stage 1 rested near 115. This stage does not add a mesh.

## Decisions

1. **Approach C** from section 3.2. Height, slope, strata, and deposits are computed from world position. The 0.2–2 m crust is the only texture, so it can be mip-filtered. No painting is sampled. Nothing is offset by the camera. There is no `uTime`.
2. **Custom shader, lights off.** A `MeshStandardMaterial` would take the scene hemisphere and flatten the slopes the way the old fill did. The shader reads the same presentation numbers the scene lights use. Other meshes (pad, launcher, ridge) still use those scene lights.
3. **`/π`.** `BRDF_Lambert` is `albedo / π`. Intensities stay in DirectionalLight and HemisphereLight units. Sun 2.7 and fill 0.62 are meaningful next to the pad.
4. **Sun.** Elevation 30° (the spec's start). Azimuth 208°: degrees from +X toward +Z, so 0 is east, 90 is north, 180 is west, 208 is west-southwest. Position `(-3058.62, 2000, -1626.297)` is that direction at about 4,000 m. The scene light's target is the origin, so its direction is `normalize(position)`. A node check of that vector is 30.000° elevation and 208.000° azimuth (`atan2` returns the equivalent −152°). Wrap 0.18 keeps a fully back-facing face dark and lifts an upward face from N·L 0.5 to 0.576. Shade grade 0.55 multiplies the albedo toward `shadeCool` in shade and `shadeWarm` in light. 25° and 40° were not compared in a view. 25° with this fill would crush the troughs. 40° would flatten the shoulders. 30° is the recorded choice.
5. **Fill.** Sky `#d5c3cf`, ground `#3c3348`, intensity 0.62. The old intensity was 1.7. The hemisphere position stays at Three.js `DEFAULT_UP` `(0, 1, 0)`, so the sky colour comes from world +Y.
6. **Haze is linear.** `near` 760, `far` 5600, colour `#e8c4a8`. `THREE.Fog` uses `smoothstep(near, far, distance)`, and the shader includes the same `fog_fragment` chunk, after tone mapping and the sRGB encode, which is the order MeshBasic uses in this Three.js build. `hazeFactor` matches that weight. At 600 m the weight is 0. At 1,800 m it is 0.119. At 3,200 m it is about 0.50. At 4,500 m it is 0.869. At 5,600 m it is 1. The old `FogExp2` density 0.00028 was a small part of the pink; the albedo was close to the fog colour. The nearest 600 m is outside the fog. The far base is thinned, and the ground under it is still the ground colour.
7. **Three scales, all world-anchored.** Strata repeat every 11.5 m of elevation (about 44 m along a 15° slope), warped by ±8 m. Deposits at 0.042 per metre are about 24 m across and remain after the grain fades. Metre noise at 0.21 per metre is about 4.5 m, faded from 22 m to 88 m. The grain tile is 2.4 m, faded from 8 m to 38 m. Each pattern also fades by `fwidth` of its domain, so a distant pixel does not sparkle and the tile does not become a grid. UVs are `vWorld.xz / grainMetres`. There is no noise warp on those UVs.
8. **Grain.** 128×128 RGBA8, 65,536 bytes, sha256 `cbd049d9ad302831e965db1f656e7b6488113e5ca9040f3aa0381d570caba7c6`. Height amplitude 0.014 m (crack depth a few millimetres). R albedo mean 118.21, stddev 15.35, range 56–168. Normals are world +X and world +Z, byte 128 neutral, range about 92–163, slope at most ±0.124 (about 7°) after `grainSlopeScale` 0.45. Anisotropy 4. `LinearMipmapLinearFilter`, repeat, `flipY` false, `NoColorSpace`. `highp` because world XZ near ±2,048 would quantise in `mediump`. The tangent is world +X projected onto the geometric normal. `cross(up, +X)` is −Z, so the A channel is applied as `N0 + T * nx - B * nz`.
9. **Apron.** Pale ceramic disc, radius 22 m, softness 18 m, strength 0.8, suppressed once the slope passes 0.2. Centres are copied from the base records (−900 and +900). It is applied after the grain so the flag marker sits on a clean disc against the violet basin. The existing 19 m pad mesh is unchanged. The marker meshes were not enlarged; they are outside this stage's files. At 1,800 m the disc is on the order of 16 pixels at 1080p and 80° vertical field of view. Readability is the contrast plus the light haze, and it was not seen in a browser.
10. **The placeholder ridge is untouched.** The allowlist for `world-art.js` is lights and fog. The ridge will not match the new ground until stage 3.
11. **Art manifest.** Section 7.1 says to record the grain there. `public/art/manifest.json` is outside the allowlist, so it was not edited. Provenance is `public/textures/relay-valley-grain.json`.

## Parameters

Sun: color `#ffd0a6`, intensity `2.7`, elevationDegrees `30`, azimuthDegrees `208`, wrap `0.18`, shadeGrade `0.55`, position `{x: -3058.62, y: 2000, z: -1626.297}`.

Fill: sky `#d5c3cf`, ground `#3c3348`, intensity `0.62`.

Haze: color `#e8c4a8`, near `760`, far `5600`. No density field.

Ground colours: basin `#6a5d78`, shoulder `#c9a08e`, crest `#f3e6d0`, rust `#c2654e`, seam `#3e3648`, rock `#7a564c`, ceramic `#ddd6c8`, shadeCool `#b7c0d6`, shadeWarm `#ffd2b4`.

Ground numbers: heightLow `16`, heightHigh `82`, slopeRockStart `0.16`, slopeRockFull `0.48`, capStart `0.55`, capEnd `0.9`, capSlopeStart `0.08`, capSlopeEnd `0.36`, capStrength `0.82`, strataSpacing `11.5`, strataWarpMetres `8`, strataWarpFrequency `0.0105`, strataContrast `0.72`, strataCreamCenter `0.08`, strataCreamWidth `0.15`, strataRustCenter `0.36`, strataRustWidth `0.13`, strataSeamWidth `0.03`, strataAliasStart `0.2`, strataAliasEnd `0.62`, depositFrequency `0.042`, depositContrast `0.38`, depositPaleStart `0.52`, depositPaleEnd `0.72`, depositDarkStart `0.4`, depositDarkEnd `0.22`, depositSlopeStart `0.06`, depositSlopeEnd `0.34`, depositAliasStart `0.22`, depositAliasEnd `0.8`, metreFrequency `0.21`, metreContrast `0.2`, metreCenter `0.44`, metreFadeStart `22`, metreFadeEnd `88`, metreAliasStart `0.28`, metreAliasEnd `0.95`, metreStreakFrequency `0.47`, metreStreakStart `0.74`, metreStreakEnd `0.9`, grainMetres `2.4`, grainFadeStart `8`, grainFadeEnd `38`, grainAlbedo `0.72`, grainWarmth `0.16`, grainNormal `1`, grainSlopeScale `0.45`, grainAnisotropy `4`, grainAliasStart `1.5`, grainAliasEnd `5`, apronRadius `22`, apronSoftness `18`, apronStrength `0.8`, apronSlopeLimit `0.2`, apronSlopeSoft `0.1`.

`groundDiagnostics()` at the time of this report: drawCallsAdded `0`, trianglesAdded `0`, haze at600 `0`, at1800 `0.11867274115878595`, at3000 `0.4443177514068102`, at4500 `0.8685199098422238`, sun direction `{x: -0.764655042137058, y: 0.5000000275529867, z: -0.4065742724046698}`.

## How it was verified

`npm test` — 88 tests, 88 pass, exit 0. Output:

```
> long-feud-movement-demo@0.1.0 test
> node --test tests/*.test.mjs

(node:15779) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
TAP version 13
# (node:15781) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: ski sound requires ground contact and held ski; wind remains audible in flight
ok 1 - ski sound requires ground contact and held ski; wind remains audible in flight
  ---
  duration_ms: 0.973417
  type: 'test'
  ...
# Subtest: ground contact mix follows tangent speed, while vertical falling contributes to wind
ok 2 - ground contact mix follows tangent speed, while vertical falling contributes to wind
  ---
  duration_ms: 0.175125
  type: 'test'
  ...
# Subtest: jet audio follows actual thrust, independent of speed or stored energy
ok 3 - jet audio follows actual thrust, independent of speed or stored energy
  ---
  duration_ms: 0.217416
  type: 'test'
  ...
# Subtest: paused state is silent and movement layers remain bounded at exceptional speeds
ok 4 - paused state is silent and movement layers remain bounded at exceptional speeds
  ---
  duration_ms: 0.826708
  type: 'test'
  ...
# Subtest: landing responds to incoming normal velocity and ignores tangential travel
ok 5 - landing responds to incoming normal velocity and ignores tangential travel
  ---
  duration_ms: 0.149125
  type: 'test'
  ...
# (node:15782) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: countdown starts when the player is outside the mission area, including high above it
ok 6 - countdown starts when the player is outside the mission area, including high above it
  ---
  duration_ms: 2.299833
  type: 'test'
  ...
# Subtest: countdown stops on re-entry, refills at one second per second, and resumes from the partial value
ok 7 - countdown stops on re-entry, refills at one second per second, and resumes from the partial value
  ---
  duration_ms: 2.85225
  type: 'test'
  ...
# Subtest: at zero the attempt is failed, the player stays put, and it waits for restart
ok 8 - at zero the attempt is failed, the player stays put, and it waits for restart
  ---
  duration_ms: 0.156375
  type: 'test'
  ...
# Subtest: a carrier leaving the mission area loses the flag at once and the phase returns to outbound
ok 9 - a carrier leaving the mission area loses the flag at once and the phase returns to outbound
  ---
  duration_ms: 0.1065
  type: 'test'
  ...
# Subtest: entering the last 20 m of terrain fails the attempt immediately
ok 10 - entering the last 20 m of terrain fails the attempt immediately
  ---
  duration_ms: 0.138417
  type: 'test'
  ...
# Subtest: a completed run stays complete outside the mission area and the player is not moved
ok 11 - a completed run stays complete outside the mission area and the player is not moved
  ---
  duration_ms: 0.067417
  type: 'test'
  ...
# (node:15783) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: disc jump spends one disc and health and leaves the ground without jump or jet
ok 12 - disc jump spends one disc and health and leaves the ground without jump or jet
  ---
  duration_ms: 11.424
  type: 'test'
  ...
# Subtest: closer exposed blast deals strictly more damage and impulse than a farther one
ok 13 - closer exposed blast deals strictly more damage and impulse than a farther one
  ---
  duration_ms: 1.032458
  type: 'test'
  ...
# Subtest: medium and heavy blast impulse is the light impulse divided by suit mass
ok 14 - medium and heavy blast impulse is the light impulse divided by suit mass
  ---
  duration_ms: 0.744417
  type: 'test'
  ...
# Subtest: blast launch survives ski-off walking and landing still stops
ok 15 - blast launch survives ski-off walking and landing still stops
  ---
  duration_ms: 0.263792
  type: 'test'
  ...
# Subtest: terrain between a blast and the player blocks damage and impulse
ok 16 - terrain between a blast and the player blocks damage and impulse
  ---
  duration_ms: 0.478792
  type: 'test'
  ...
# Subtest: one explosion applies one damage event per target
ok 17 - one explosion applies one damage event per target
  ---
  duration_ms: 1.418042
  type: 'test'
  ...
# Subtest: disc speed, inheritance, expiry, cooldown and empty ammo follow the launcher
ok 18 - disc speed, inheritance, expiry, cooldown and empty ammo follow the launcher
  ---
  duration_ms: 24.696292
  type: 'test'
  ...
# Subtest: a disc cannot pass through terrain or a practice target between ticks
ok 19 - a disc cannot pass through terrain or a practice target between ticks
  ---
  duration_ms: 0.472375
  type: 'test'
  ...
# Subtest: default jet drain, recharge and trajectory match the normalised energy pool
ok 20 - default jet drain, recharge and trajectory match the normalised energy pool
  ---
  duration_ms: 2.63975
  type: 'test'
  ...
# Subtest: medkit heals once, stops on damage, and does not overheal
ok 21 - medkit heals once, stops on damage, and does not overheal
  ---
  duration_ms: 3.729542
  type: 'test'
  ...
# Subtest: a lethal self-blast fails the attempt once and reset clears combat state
ok 22 - a lethal self-blast fails the attempt once and reset clears combat state
  ---
  duration_ms: 0.871583
  type: 'test'
  ...
# Subtest: render cadence does not change the combat simulation
ok 23 - render cadence does not change the combat simulation
  ---
  duration_ms: 24.619791
  type: 'test'
  ...
# (node:15784) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: exercise remains ready inside the home start region and starts on departure
ok 24 - exercise remains ready inside the home start region and starts on departure
  ---
  duration_ms: 1.142333
  type: 'test'
  ...
# Subtest: passing high above the enemy or home standard does not collect or capture
ok 25 - passing high above the enemy or home standard does not collect or capture
  ---
  duration_ms: 0.221125
  type: 'test'
  ...
# Subtest: swept proximity collects the enemy standard even with endpoints outside its radius
ok 26 - swept proximity collects the enemy standard even with endpoints outside its radius
  ---
  duration_ms: 0.12525
  type: 'test'
  ...
# Subtest: swept return captures once and freezes the completion timer
ok 27 - swept return captures once and freezes the completion timer
  ---
  duration_ms: 0.086125
  type: 'test'
  ...
# Subtest: reset clears a completed attempt, projectiles, hits, and target cooldowns
ok 28 - reset clears a completed attempt, projectiles, hits, and target cooldowns
  ---
  duration_ms: 0.435875
  type: 'test'
  ...
# Subtest: a fired projectile hits a visible nearby target and starts its respawn timer
ok 29 - a fired projectile hits a visible nearby target and starts its respawn timer
  ---
  duration_ms: 11.351417
  type: 'test'
  ...
# Subtest: flag stands are at x = ±900, distinct from the spawn pads, and a carry to the home stand completes the run
ok 30 - flag stands are at x = ±900, distinct from the spawn pads, and a carry to the home stand completes the run
  ---
  duration_ms: 0.186958
  type: 'test'
  ...
# Subtest: projectiles expire after their maximum lifetime
ok 31 - projectiles expire after their maximum lifetime
  ---
  duration_ms: 0.360708
  type: 'test'
  ...
# (node:15785) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: grain generator is deterministic and tiles, including across zero
ok 32 - grain generator is deterministic and tiles, including across zero
  ---
  duration_ms: 120.652
  type: 'test'
  ...
# Subtest: checked-in grain matches the generator, the png and the recorded hash
ok 33 - checked-in grain matches the generator, the png and the recorded hash
  ---
  duration_ms: 66.355542
  type: 'test'
  ...
# Subtest: grain has crust contrast and shallow normals, not cliffs
ok 34 - grain has crust contrast and shallow normals, not cliffs
  ---
  duration_ms: 58.999375
  type: 'test'
  ...
# Subtest: level presentation has a complete finite ground, sun, fill and linear haze
ok 35 - level presentation has a complete finite ground, sun, fill and linear haze
  ---
  duration_ms: 0.390375
  type: 'test'
  ...
# Subtest: sun position is 30 degrees up at azimuth 208, and the ground is not the fog colour
ok 36 - sun position is 30 degrees up at azimuth 208, and the ground is not the fog colour
  ---
  duration_ms: 0.106333
  type: 'test'
  ...
# Subtest: haze is clear through 600 m, light at the far base, and thick farther out
ok 37 - haze is clear through 600 m, light at the far base, and thick farther out
  ---
  duration_ms: 0.0545
  type: 'test'
  ...
# Subtest: ground material uploads every look parameter and does not scroll the grain
ok 38 - ground material uploads every look parameter and does not scroll the grain
  ---
  duration_ms: 1.665125
  type: 'test'
  ...
# Subtest: an upward normal maps grain +Z to world +Z
ok 39 - an upward normal maps grain +Z to world +Z
  ---
  duration_ms: 0.05375
  type: 'test'
  ...
# Subtest: terrain chunks share the ground material and carry no vertex colour
ok 40 - terrain chunks share the ground material and carry no vertex colour
  ---
  duration_ms: 18.791375
  type: 'test'
  ...
# Subtest: scene haze is linear fog taken from the level
ok 41 - scene haze is linear fog taken from the level
  ---
  duration_ms: 6.407375
  type: 'test'
  ...
# (node:15786) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: loadout capacities: each suit accepts exactly 3/5/4 held items and rejects one more
ok 42 - loadout capacities: each suit accepts exactly 3/5/4 held items and rejects one more
  ---
  duration_ms: 0.945166
  type: 'test'
  ...
# Subtest: loadout legality: mortar, shield, duplicates and the default presets
ok 43 - loadout legality: mortar, shield, duplicates and the default presets
  ---
  duration_ms: 0.998417
  type: 'test'
  ...
# Subtest: ammo pools exist only for equipped items and match suit capacities
ok 44 - ammo pools exist only for equipped items and match suit capacities
  ---
  duration_ms: 0.438584
  type: 'test'
  ...
# (node:15787) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: cell-range triangles and collision samples agree at barycentric interior points
ok 45 - cell-range triangles and collision samples agree at barycentric interior points
  ---
  duration_ms: 0.73775
  type: 'test'
  ...
# Subtest: flat skiing creates no motion without input and dissipates existing motion slowly
ok 46 - flat skiing creates no motion without input and dissipates existing motion slowly
  ---
  duration_ms: 2.226042
  type: 'test'
  ...
# Subtest: downhill skiing accelerates with jets off, without a ski-button boost
ok 47 - downhill skiing accelerates with jets off, without a ski-button boost
  ---
  duration_ms: 0.880125
  type: 'test'
  ...
# Subtest: releasing ski while grounded stops high-speed travel immediately without input
ok 48 - releasing ski while grounded stops high-speed travel immediately without input
  ---
  duration_ms: 1.182708
  type: 'test'
  ...
# Subtest: grounded ski-to-walk obeys a new direction and suit speed without residual lateral drift
ok 49 - grounded ski-to-walk obeys a new direction and suit speed without residual lateral drift
  ---
  duration_ms: 0.178417
  type: 'test'
  ...
# Subtest: grounded walking preserves analog magnitude and has no diagonal speed bonus
ok 50 - grounded walking preserves analog magnitude and has no diagonal speed bonus
  ---
  duration_ms: 0.131292
  type: 'test'
  ...
# Subtest: releasing ski holds the boots still on an inclined surface
ok 51 - releasing ski holds the boots still on an inclined surface
  ---
  duration_ms: 2.478583
  type: 'test'
  ...
# Subtest: high-speed landing applies walking control on the contact substep
ok 52 - high-speed landing applies walking control on the contact substep
  ---
  duration_ms: 0.256416
  type: 'test'
  ...
# Subtest: releasing ski in flight preserves momentum until genuine ground contact
ok 53 - releasing ski in flight preserves momentum until genuine ground contact
  ---
  duration_ms: 0.452917
  type: 'test'
  ...
# Subtest: walking can jump with ski released and keeps its takeoff momentum
ok 54 - walking can jump with ski released and keeps its takeoff momentum
  ---
  duration_ms: 0.280958
  type: 'test'
  ...
# Subtest: all armour presets can lift off and exhibit distinct lateral thrust
ok 55 - all armour presets can lift off and exhibit distinct lateral thrust
  ---
  duration_ms: 0.429459
  type: 'test'
  ...
# Subtest: empty held jets stay empty; releasing allows bounded recharge
ok 56 - empty held jets stay empty; releasing allows bounded recharge
  ---
  duration_ms: 3.277958
  type: 'test'
  ...
# Subtest: jump separates from ground and is not snapped down during ascent
ok 57 - jump separates from ground and is not snapped down during ascent
  ---
  duration_ms: 0.219917
  type: 'test'
  ...
# Subtest: airborne momentum persists, and axes have correct camera yaw and no diagonal bonus
ok 58 - airborne momentum persists, and axes have correct camera yaw and no diagonal bonus
  ---
  duration_ms: 0.484084
  type: 'test'
  ...
# Subtest: render cadence does not alter a fixed-step simulation
ok 59 - render cadence does not alter a fixed-step simulation
  ---
  duration_ms: 2.202667
  type: 'test'
  ...
# Subtest: high-speed and varied-input trajectories stay finite and above terrain
ok 60 - high-speed and varied-input trajectories stay finite and above terrain
  ---
  duration_ms: 3.566916
  type: 'test'
  ...
# Subtest: blast-free movement is numerically identical to the pre-combat controller
ok 61 - blast-free movement is numerically identical to the pre-combat controller
  ---
  duration_ms: 19.877042
  type: 'test'
  ...
# Subtest: invalid state recovers to a safe spawn without throwing
ok 62 - invalid state recovers to a safe spawn without throwing
  ---
  duration_ms: 0.114
  type: 'test'
  ...
# (node:15788) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: full-map sampling stays finite at the corners, the centre and both flags
ok 63 - full-map sampling stays finite at the corners, the centre and both flags
  ---
  duration_ms: 0.476916
  type: 'test'
  ...
# Subtest: heightAt is unchanged by a half-turn about the map centre
ok 64 - heightAt is unchanged by a half-turn about the map centre
  ---
  duration_ms: 0.36225
  type: 'test'
  ...
# Subtest: each apron is level across its radius
ok 65 - each apron is level across its radius
  ---
  duration_ms: 1.925875
  type: 'test'
  ...
# Subtest: cell-range triangles use a-c-b / b-c-d and lie on the stored height plane
ok 66 - cell-range triangles use a-c-b / b-c-d and lie on the stored height plane
  ---
  duration_ms: 1.196334
  type: 'test'
  ...
# Subtest: full-detail chunks are the collision triangles, and the view stays inside budget
ok 67 - full-detail chunks are the collision triangles, and the view stays inside budget
  ---
  duration_ms: 78.846
  type: 'test'
  ...
# Subtest: a coarser chunk shares the finer neighbour edge, including the midpoint
ok 68 - a coarser chunk shares the finer neighbour edge, including the midpoint
  ---
  duration_ms: 0.251458
  type: 'test'
  ...
# (node:15789) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: slot selection: keys 1-5 select filled slots and never change suit, position, HP, energy or ammo
ok 69 - slot selection: keys 1-5 select filled slots and never change suit, position, HP, energy or ammo
  ---
  duration_ms: 2.052333
  type: 'test'
  ...
# Subtest: switching cannot bypass cadence: cooldown and shot index persist across holster
ok 70 - switching cannot bypass cadence: cooldown and shot index persist across holster
  ---
  duration_ms: 17.681833
  type: 'test'
  ...
# Subtest: chaingun spin-up: no round before 0.30 s and then one round every 12 ticks
ok 71 - chaingun spin-up: no round before 0.30 s and then one round every 12 ticks
  ---
  duration_ms: 2.953584
  type: 'test'
  ...
# Subtest: chaingun spread determinism: indices 0..31 match the section 6 formula and repeat every 16
ok 72 - chaingun spread determinism: indices 0..31 match the section 6 formula and repeat every 16
  ---
  duration_ms: 0.756875
  type: 'test'
  ...
# Subtest: chaingun no tunnelling: a 425 m/s round cannot pass through a target or terrain
ok 73 - chaingun no tunnelling: a 425 m/s round cannot pass through a target or terrain
  ---
  duration_ms: 0.489542
  type: 'test'
  ...
# Subtest: chaingun inheritance: round velocity is aim direction times 425 plus shooter velocity
ok 74 - chaingun inheritance: round velocity is aim direction times 425 plus shooter velocity
  ---
  duration_ms: 0.171792
  type: 'test'
  ...
# Subtest: grenade pre-arm bounce uses the section 6 velocity and deals no damage
ok 75 - grenade pre-arm bounce uses the section 6 velocity and deals no damage
  ---
  duration_ms: 0.413958
  type: 'test'
  ...
# Subtest: grenade post-arm detonation: the first collision at or after 1.0 s detonates once
ok 76 - grenade post-arm detonation: the first collision at or after 1.0 s detonates once
  ---
  duration_ms: 0.558666
  type: 'test'
  ...
# Subtest: mortar timing and size: arms at 2.0 s with a 20 m 160 HP blast
ok 77 - mortar timing and size: arms at 2.0 s with a 20 m 160 HP blast
  ---
  duration_ms: 5.293666
  type: 'test'
  ...
# Subtest: resting arm: a shell at rest detonates on the tick its arming time arrives
ok 78 - resting arm: a shell at rest detonates on the tick its arming time arrives
  ---
  duration_ms: 0.343083
  type: 'test'
  ...
# Subtest: lifetime detonation: an airborne shell detonates once at 10 s
ok 79 - lifetime detonation: an airborne shell detonates once at 10 s
  ---
  duration_ms: 0.270875
  type: 'test'
  ...
# Subtest: grenade jump and mortar jump: self-blast damage and impulse follow suit mass
ok 80 - grenade jump and mortar jump: self-blast damage and impulse follow suit mass
  ---
  duration_ms: 0.557459
  type: 'test'
  ...
# Subtest: owner grace: a young shell misses its owner but its blast still hurts
ok 81 - owner grace: a young shell misses its owner but its blast still hurts
  ---
  duration_ms: 0.670916
  type: 'test'
  ...
# Subtest: nominal range: 45-degree grenade and mortar land within 2% of the flat-ground figures
ok 82 - nominal range: 45-degree grenade and mortar land within 2% of the flat-ground figures
  ---
  duration_ms: 41.029583
  type: 'test'
  ...
# Subtest: shield diversion: hostile damage spends energy first and overflow reaches HP
ok 83 - shield diversion: hostile damage spends energy first and overflow reaches HP
  ---
  duration_ms: 0.186209
  type: 'test'
  ...
# Subtest: shield upkeep contention: shield and jets share one pool and do not oscillate at empty
ok 84 - shield upkeep contention: shield and jets share one pool and do not oscillate at empty
  ---
  duration_ms: 3.559291
  type: 'test'
  ...
# Subtest: shield self-blast bypass and lockout: own blast ignores shield and depletion locks reactivation
ok 85 - shield self-blast bypass and lockout: own blast ignores shield and depletion locks reactivation
  ---
  duration_ms: 1.494875
  type: 'test'
  ...
# Subtest: shield legality: a light suit cannot toggle the shield
ok 86 - shield legality: a light suit cannot toggle the shield
  ---
  duration_ms: 0.254333
  type: 'test'
  ...
# Subtest: repair and medical fire is rejected as not implemented and spends nothing
ok 87 - repair and medical fire is rejected as not implemented and spends nothing
  ---
  duration_ms: 0.518833
  type: 'test'
  ...
# Subtest: render cadence: 30/60/144 Hz with all four weapons and shield match
ok 88 - render cadence: 30/60/144 Hz with all four weapons and shield match
  ---
  duration_ms: 31.248625
  type: 'test'
  ...
1..88
# tests 88
# suites 0
# pass 88
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 611.361417
```

Spawn readout, from `node --input-type=module` importing `createTerrainView` and `groundDiagnostics`, `update(-900, 0, 0)`:

```
{
  "terrainStats": {
    "triangles": 95456,
    "drawCalls": 5,
    "curtain": false,
    "terrainDrawCalls": 5
  },
  "chunkMeshes": 5,
  "haze": {
    "color": "#e8c4a8",
    "near": 760,
    "far": 5600,
    "at600": 0,
    "at1800": 0.11867274115878595,
    "at3000": 0.4443177514068102,
    "at4500": 0.8685199098422238
  },
  "sun": {
    "color": "#ffd0a6",
    "intensity": 2.7,
    "elevationDegrees": 30,
    "azimuthDegrees": 208,
    "wrap": 0.18,
    "shadeGrade": 0.55,
    "direction": {
      "x": -0.764655042137058,
      "y": 0.5000000275529867,
      "z": -0.4065742724046698
    }
  },
  "fill": {
    "sky": "#d5c3cf",
    "ground": "#3c3348",
    "intensity": 0.62
  },
  "grain": {
    "size": 128,
    "metres": 2.4,
    "bytes": 65536,
    "anisotropy": 4,
    "sha256": "cbd049d9ad302831e965db1f656e7b6488113e5ca9040f3aa0381d570caba7c6"
  },
  "drawCallsAdded": 0,
  "trianglesAdded": 0
}
```

`npm run export -- public/standalone.html`. This worktree has no `node_modules`. esbuild 0.25.5 was resolved through a temporary symlink to `/Users/llm/projects/longfeud/node_modules`, then the symlink was removed. Export exit 0. Output:

```
> long-feud-movement-demo@0.1.0 export
> node tools/export-standalone.mjs public/standalone.html

/Users/llm/.peon/worktrees/longfeud-level-look-lf-ground/public/standalone.html
```

The written file is 8,593,799 bytes.

## What a browser still has to show

No WebGL context was created. The shader source was not compiled. These are unconfirmed until someone looks:

- Slopes, crests, and bowls reading as relief from eye height at 50 km/h and at 350 km/h.
- Ground streaming past, and the absence of shimmer or a distant tile grid.
- The far base and its flag marker still readable at 1,800 m. The haze weight there is 0.119 and the apron is a pale disc, but the flag beam is about one pixel at 1080p. Marker size was left alone.
- Whether 30° is better than 25° or 40° in both travel directions.
- Whether the apron and the capture pad match after ACES at exposure 1.05. The wrap term makes an upward ground face a little brighter than the pad's raw Lambert.
- The seam where the placeholder ridge meets the new ground.
- Frame time at 1920×1080 and at 3440×1440. The full shader still evaluates the noise on distant fragments. The fades are visual. If a device is GPU-bound, that is the first place to look.
- Whole-scene draw calls on a real frame. This stage adds none. A parallel backdrop or boundary change can move the 150-draw budget on its own.

## Commit

`git commit` did not run. Staging failed first:

```
fatal: Unable to create '/Users/llm/projects/longfeud/.git/worktrees/longfeud-level-look-lf-ground/index.lock': Operation not permitted
```

`git commit -F` then exited 128 with the same `index.lock` error. HEAD is still the previous commit, `merge peon/lf-big-valley`. The author and committer on that commit are already `Long Feud Agent <long-feud-agent@users.noreply.github.com>`. Nothing was pushed. No new `.git` directory, no remote, and no second attempt. The stage 2 files and this report are uncommitted in the worktree.

## Open questions

- Record the grain in `public/art/manifest.json` when that file is in scope. The texture JSON is the record for now.
- Stage 3 should put the ridge on this material, or accept a seam until then.
- The flag hologram at 1,800 m may still be too small even with the apron and the thinner haze. Enlarging it belongs to the outpost, which this stage did not edit.
