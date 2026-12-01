# PEON REPORT — UI-1 revision, round 3

Branch `peon/lf-ui1`. Worktree `/Users/llm/.peon/worktrees/longfeud-lf-ui1`. Base for this revision is `0e9f61e` (foreman adopt of round 2). No push. No branch switch. `public/audio.js`, `public/ui/events.js`, `public/ui/state.js`, `public/input.js` and `public/standalone.html` were not edited. No new dependencies. `esbuild` is still absent, so `public/standalone.html` was not regenerated.

Round 1 items 1, 3, 4 and 5 stay as accepted. Desktop layouts and phone portrait stay as accepted. Locked rectangles still hold: desktop 1280×720 (reserve 40, clock y 24 height 90, resource y 408 height 248, equipment y 420 height 236), desktop 1920×1080 (resource y 768), desktop 667×375 groups (tight, reserve 0, resource y 291, equipment y 247), touch portrait 390×780 (reserve 176, resource y 492 height 88, equipment y 448 height 40). The 390px desktop hint is still three rows, height 84, reserve 92.

This round was not opened in a browser. The checks are rectangle math in `layoutBands`. The foreman does the Chrome pass.

## 1. Slot labels

Medium loadout labels are DISC, CHAIN, G.L., REPAIR, MED (22 characters). Row width is characters times the measured semibold advance, plus a 4px gap. The advance is that ink divided by 22: 9.53 at 16px, 7.38 at 12px, 6.27 at 10px. The 12px row is 178.36px. The 10px row is 153.94px. The 16px row is 225.66px.

Landscape cells are `min-width: max-content` and `flex: 0 0 auto`. A cell sizes to its glyphs and does not shrink into the next cell. 12px is used when that row fits the equipment width. 10px is the fallback. Desktop side-by-side still uses the 16px names inside the 300px block. Stacked portrait still uses the 12px names in the leftover column (5.5rem name cap, a short count, two 8px gaps). Those rules were not restyled.

`medium slot labels fit their container at every tested viewport` asserts the row against that container for desktop 1280×720, 1920×1080, 1024×768, 667×375, 390×780 and 390×720, for touch 844×390, 932×430, 667×375, 568×320, 390×780 and 360×640, and for the 568–932 by 320–430 sweep.

## 2. Aiming band

Touch landscape (`pointer: coarse`, width greater than height) anchors resources to the top left and equipment to the top right. Both end at or above 35% of the height. The band from 35% to 65% contains no HUD group. The crosshair, the marker and the transient notice may sit there. The short clock and the instruction stay top-centre between the blocks. The instruction box is the free gap, at least 120px, with `max-width: 100%` on the line, and it wraps inside two 16px lines (line-height 20px, foreground clipped at 40px).

Resource top is 56px on every tested landscape. That clears the 30px clock, which hangs below the wordmark. Content height matches the CSS line stack: suit 22 + HP 18 + track 8 + energy 18 + track 8 = 74. Tight, with the suit row hidden, is 52. Equipment is name 18 + row gap 2 + slot key 10 + slot name 12 + underline 3 = 45.

| Viewport | Resource | Equipment | Instruction |
|---|---|---|---|
| 844×390 | 32,56 304×74 | 512,69 300×45 | 344,62 156×40, centred |
| 932×430 | 32,56 304×74 | 600,69 300×45 | 344,62 244×40, centred |
| 667×375 | 24,56 241.5×74 | 401.5,64.2 241.5×45 | 273.5,57.2 120×40, centred |
| 568×320 | 24,56 192×52, tight | 352,64.2 192×45 | 224,57.2 120×40, centred |

`touch landscape keeps HUD groups out of the aiming band` asserts that wordmark, menu, clock, objective, resources and equipment miss the 35%–65% band at those four sizes. The same check runs on the sweep inside `touch landscapes and the narrow desktop hint stay apart`.

## 3. 568×320

Resources are 192×52 at y 56. Equipment is 192×45 at y 64.2, under the Menu button (bottom 60.2). The clock is 148×30, centred at x 210, in the top row between the wordmark and the Menu button. The instruction is 120px and centred. The 12px slot row is 178.36px inside the 192px block, so the five labels render. The joystick is 112×112 at x 24, y 190.4. The resource block ends at y 108, so the two do not meet.

192 and 192, rather than 180 and 200, is the width a centred 120px instruction leaves after an 8px gap on each side and the 24px inset. 180 and 200 would move that line off centre or close the gap.

The notice on this viewport is centred at y 117.2 (423.2×40.3), under the groups and off the clock and the objective. `placeMarker` moves a centre-screen label, and the behind-camera side pins, off that toast. The centre label lands at y 165.5.

### Why round 2 said this viewport passed

Chrome painted overlaps. The model scored a different rectangle, and it scored the wrong question.

- Clearance was only against a 96×96 crosshair box. Side columns at crosshair height missed that box and still sat in the aiming band. At 844×390 the round-2 model placed resources at x 32, y 153, 304×88, level with the crosshair. The test accepted it.
- Slot cells used `min-width: 0` and `flex: 1 1 0`. The group rectangle could fit while the glyphs overflowed and overprinted. The stacked one-line grid also gave the selected name 5.5rem and the slots `minmax(0, 1fr)`. That is the crushed row ("Disc lau…", the medkit line still up, the slot names gone). The model never measured label ink.
- At 568×320 the model left-aligned the objective. A 369px instruction reached the side blocks.
- The model height was the border box. The CSS line stack was taller, and `overflow: visible` keeps `getBoundingClientRect` on the border box, so the test still passed.
- `public/input.js` samples `pointer: coarse` once at `createInput`. The stylesheet query is live. A device-mode change after load showed the joystick while the HUD still placed the desktop stack. `input.js` is outside the allowlist. `main.js` now reads `matchMedia('(pointer: coarse)')` each frame for the HUD only. Pointer lock still uses the input snapshot. The audio lines above `openResult` were not moved.
- The round-2 568 model rectangle was x 24, y 89, 204×60. That border box misses the joystick (y about 190) on paper. The rectangle cited from Chrome (x 32–336, y 160–245) is the 844×390 corner block, not that 568 model. The `max-width: 667px` rule also set both groups to the full core width. It loses to `body.hud-corner` on specificity, and only when that class and the variables are present. This round scopes the rule to `body:not(.hud-corner)` and writes inline top, left, width and height on the groups while `hud-corner` is set, so the painted border box is the model rectangle.

The safe-area inset in the model stays 0. `styles.css` still adds `env(safe-area-inset-bottom)` on the controls.

## How the CSS and the model stay in step

`layoutBands` does not read the live stylesheet. `HUD_METRICS` copies the custom properties, the control rem values, and the landscape line stack, and multiplies rem by the 16px root. The test `layout metrics stay on the same numbers as styles.css` reads `public/styles.css` and fails if any of these drift: root `font-size:16px`, `--hud-safe:24px`, `--hud-resource-width:304px`, `--hud-equipment-width:300px`, both `--hud-bottom-reserve` values, the `#move-pad` declaration, the `.touch-actions` offsets, button min sizes, `#desktop-hint` line-height, both notice tops, the corner custom properties, `body:not(.hud-corner)` on the 667px rule, `min-width:max-content`, `--hud-slot-size`, and the landscape line-heights (22, 18, track margin 1px, instruction 20, slot key 10, slot name 12, underline 2). `render` writes `--hud-slot-size` and the corner variables when the value changes. It does not overwrite the 304px and 300px design tokens.

## Files

| File | Why |
|---|---|
| `public/ui/hud.js` | Top-anchored touch landscape. Slot-row width. Notice kept off the groups. Marker kept off the notice. |
| `public/styles.css` | Landscape line stack, `max-content` slots, instruction max-width, `body:not(.hud-corner)` on the 667px rule. |
| `public/main.js` | HUD coarse flag read from `matchMedia` each frame. |
| `tests/ui-hud.test.mjs` | Slot-row fit. Aiming-band clearance at the four landscapes. 568×320 widths. Stylesheet needles. |
| `docs/hud-ui/IMPLEMENTATION_NOTES.md` | Top anchor, measured advances, and why the round-2 model disagreed with Chrome. |
| `PEON_REPORT.md` | This revision. |

## Tests

`npm test` — 126 pass, 0 fail, `duration_ms` 292.267083. Two tests are new: `medium slot labels fit their container at every tested viewport` and `touch landscape keeps HUD groups out of the aiming band`. The round-1 and round-2 tests still pass, including the locked rectangles and the 390px hint.

Output of that run:

```

> long-feud-movement-demo@0.1.0 test
> node --test tests/*.test.mjs

(node:84019) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
TAP version 13
# (node:84020) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: ski sound requires ground contact and held ski; wind remains audible in flight
ok 1 - ski sound requires ground contact and held ski; wind remains audible in flight
  ---
  duration_ms: 0.918125
  type: 'test'
  ...
# Subtest: ground contact mix follows tangent speed, while vertical falling contributes to wind
ok 2 - ground contact mix follows tangent speed, while vertical falling contributes to wind
  ---
  duration_ms: 0.148458
  type: 'test'
  ...
# Subtest: jet audio follows actual thrust, independent of speed or stored energy
ok 3 - jet audio follows actual thrust, independent of speed or stored energy
  ---
  duration_ms: 0.189416
  type: 'test'
  ...
# Subtest: paused state is silent and movement layers remain bounded at exceptional speeds
ok 4 - paused state is silent and movement layers remain bounded at exceptional speeds
  ---
  duration_ms: 1.201917
  type: 'test'
  ...
# Subtest: landing responds to incoming normal velocity and ignores tangential travel
ok 5 - landing responds to incoming normal velocity and ignores tangential travel
  ---
  duration_ms: 0.160833
  type: 'test'
  ...
# (node:84021) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: bay solid blocks walking: every suit stops at the side wall and never ends inside it
ok 6 - bay solid blocks walking: every suit stops at the side wall and never ends inside it
  ---
  duration_ms: 14.979833
  type: 'test'
  ...
# Subtest: bay roof supports a player: landing rests at roof height and walking off falls
ok 7 - bay roof supports a player: landing rests at roof height and walking off falls
  ---
  duration_ms: 1.572334
  type: 'test'
  ...
# Subtest: capsules fit the service volume at every corner and the centre of both bays
ok 8 - capsules fit the service volume at every corner and the centre of both bays
  ---
  duration_ms: 0.358958
  type: 'test'
  ...
# Subtest: through lane clear: no solid intersects abs(z) <= 10 within 60 m of either base
ok 9 - through lane clear: no solid intersects abs(z) <= 10 within 60 m of either base
  ---
  duration_ms: 0.1325
  type: 'test'
  ...
# Subtest: projectile vs solid: disc, chaingun, grenade and mortar stop at a bay wall with no 425 m/s tunnel
ok 10 - projectile vs solid: disc, chaingun, grenade and mortar stop at a bay wall with no 425 m/s tunnel
  ---
  duration_ms: 37.073834
  type: 'test'
  ...
# Subtest: wall blocks blast: a bay wall stops damage and impulse that the same offset deals in the open
ok 11 - wall blocks blast: a bay wall stops damage and impulse that the same offset deals in the open
  ---
  duration_ms: 2.611125
  type: 'test'
  ...
# (node:84022) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: disc jump spends one disc and health and leaves the ground without jump or jet
ok 12 - disc jump spends one disc and health and leaves the ground without jump or jet
  ---
  duration_ms: 43.432625
  type: 'test'
  ...
# Subtest: closer exposed blast deals strictly more damage and impulse than a farther one
ok 13 - closer exposed blast deals strictly more damage and impulse than a farther one
  ---
  duration_ms: 3.390375
  type: 'test'
  ...
# Subtest: medium and heavy blast impulse is the light impulse divided by suit mass
ok 14 - medium and heavy blast impulse is the light impulse divided by suit mass
  ---
  duration_ms: 0.976875
  type: 'test'
  ...
# Subtest: blast launch survives ski-off walking and landing still stops
ok 15 - blast launch survives ski-off walking and landing still stops
  ---
  duration_ms: 0.664375
  type: 'test'
  ...
# Subtest: terrain between a blast and the player blocks damage and impulse
ok 16 - terrain between a blast and the player blocks damage and impulse
  ---
  duration_ms: 0.691917
  type: 'test'
  ...
# Subtest: one explosion applies one damage event per target
ok 17 - one explosion applies one damage event per target
  ---
  duration_ms: 4.093084
  type: 'test'
  ...
# Subtest: disc speed, inheritance, expiry, cooldown and empty ammo follow the launcher
ok 18 - disc speed, inheritance, expiry, cooldown and empty ammo follow the launcher
  ---
  duration_ms: 40.492291
  type: 'test'
  ...
# Subtest: a disc cannot pass through terrain or a practice target between ticks
ok 19 - a disc cannot pass through terrain or a practice target between ticks
  ---
  duration_ms: 0.792
  type: 'test'
  ...
# Subtest: default jet drain, recharge and trajectory match the normalised energy pool
ok 20 - default jet drain, recharge and trajectory match the normalised energy pool
  ---
  duration_ms: 7.541375
  type: 'test'
  ...
# Subtest: medkit heals once, stops on damage, and does not overheal
ok 21 - medkit heals once, stops on damage, and does not overheal
  ---
  duration_ms: 6.847084
  type: 'test'
  ...
# Subtest: a lethal self-blast fails the attempt once and reset clears combat state
ok 22 - a lethal self-blast fails the attempt once and reset clears combat state
  ---
  duration_ms: 0.965875
  type: 'test'
  ...
# Subtest: render cadence does not change the combat simulation
ok 23 - render cadence does not change the combat simulation
  ---
  duration_ms: 30.144833
  type: 'test'
  ...
# (node:84023) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: exercise remains ready on the home pad and starts on departure
ok 24 - exercise remains ready on the home pad and starts on departure
  ---
  duration_ms: 2.508667
  type: 'test'
  ...
# Subtest: passing high above the enemy or home standard does not collect or capture
ok 25 - passing high above the enemy or home standard does not collect or capture
  ---
  duration_ms: 0.322541
  type: 'test'
  ...
# Subtest: swept proximity collects the enemy standard even with endpoints outside its radius
ok 26 - swept proximity collects the enemy standard even with endpoints outside its radius
  ---
  duration_ms: 0.306625
  type: 'test'
  ...
# Subtest: swept return captures once and freezes the completion timer
ok 27 - swept return captures once and freezes the completion timer
  ---
  duration_ms: 0.283458
  type: 'test'
  ...
# Subtest: reset clears a completed attempt, projectiles, hits, and target cooldowns
ok 28 - reset clears a completed attempt, projectiles, hits, and target cooldowns
  ---
  duration_ms: 0.938292
  type: 'test'
  ...
# Subtest: a fired projectile hits a visible nearby target and starts its respawn timer
ok 29 - a fired projectile hits a visible nearby target and starts its respawn timer
  ---
  duration_ms: 27.332917
  type: 'test'
  ...
# Subtest: projectiles expire after their maximum lifetime
ok 30 - projectiles expire after their maximum lifetime
  ---
  duration_ms: 0.911583
  type: 'test'
  ...
# (node:84024) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: loadout capacities: each suit accepts exactly 3/5/4 held items and rejects one more
ok 31 - loadout capacities: each suit accepts exactly 3/5/4 held items and rejects one more
  ---
  duration_ms: 0.433042
  type: 'test'
  ...
# Subtest: loadout legality: mortar, shield, duplicates and the default presets
ok 32 - loadout legality: mortar, shield, duplicates and the default presets
  ---
  duration_ms: 0.966458
  type: 'test'
  ...
# Subtest: ammo pools exist only for equipped items and match suit capacities
ok 33 - ammo pools exist only for equipped items and match suit capacities
  ---
  duration_ms: 0.373167
  type: 'test'
  ...
# (node:84025) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: mesh triangles and collision samples agree at barycentric interior points
ok 34 - mesh triangles and collision samples agree at barycentric interior points
  ---
  duration_ms: 18.45975
  type: 'test'
  ...
# Subtest: flat skiing creates no motion without input and dissipates existing motion slowly
ok 35 - flat skiing creates no motion without input and dissipates existing motion slowly
  ---
  duration_ms: 6.770167
  type: 'test'
  ...
# Subtest: downhill skiing accelerates with jets off, without a ski-button boost
ok 36 - downhill skiing accelerates with jets off, without a ski-button boost
  ---
  duration_ms: 3.112
  type: 'test'
  ...
# Subtest: releasing ski while grounded stops high-speed travel immediately without input
ok 37 - releasing ski while grounded stops high-speed travel immediately without input
  ---
  duration_ms: 2.661584
  type: 'test'
  ...
# Subtest: grounded ski-to-walk obeys a new direction and suit speed without residual lateral drift
ok 38 - grounded ski-to-walk obeys a new direction and suit speed without residual lateral drift
  ---
  duration_ms: 0.214875
  type: 'test'
  ...
# Subtest: grounded walking preserves analog magnitude and has no diagonal speed bonus
ok 39 - grounded walking preserves analog magnitude and has no diagonal speed bonus
  ---
  duration_ms: 0.203916
  type: 'test'
  ...
# Subtest: releasing ski holds the boots still on an inclined surface
ok 40 - releasing ski holds the boots still on an inclined surface
  ---
  duration_ms: 4.625792
  type: 'test'
  ...
# Subtest: high-speed landing applies walking control on the contact substep
ok 41 - high-speed landing applies walking control on the contact substep
  ---
  duration_ms: 0.361125
  type: 'test'
  ...
# Subtest: releasing ski in flight preserves momentum until genuine ground contact
ok 42 - releasing ski in flight preserves momentum until genuine ground contact
  ---
  duration_ms: 1.033833
  type: 'test'
  ...
# Subtest: walking can jump with ski released and keeps its takeoff momentum
ok 43 - walking can jump with ski released and keeps its takeoff momentum
  ---
  duration_ms: 0.599125
  type: 'test'
  ...
# Subtest: all armour presets can lift off and exhibit distinct lateral thrust
ok 44 - all armour presets can lift off and exhibit distinct lateral thrust
  ---
  duration_ms: 1.860334
  type: 'test'
  ...
# Subtest: empty held jets stay empty; releasing allows bounded recharge
ok 45 - empty held jets stay empty; releasing allows bounded recharge
  ---
  duration_ms: 7.602958
  type: 'test'
  ...
# Subtest: jump separates from ground and is not snapped down during ascent
ok 46 - jump separates from ground and is not snapped down during ascent
  ---
  duration_ms: 0.213
  type: 'test'
  ...
# Subtest: airborne momentum persists, and axes have correct camera yaw and no diagonal bonus
ok 47 - airborne momentum persists, and axes have correct camera yaw and no diagonal bonus
  ---
  duration_ms: 0.744959
  type: 'test'
  ...
# Subtest: render cadence does not alter a fixed-step simulation
ok 48 - render cadence does not alter a fixed-step simulation
  ---
  duration_ms: 3.024667
  type: 'test'
  ...
# Subtest: high-speed and varied-input trajectories stay finite and above terrain
ok 49 - high-speed and varied-input trajectories stay finite and above terrain
  ---
  duration_ms: 7.625417
  type: 'test'
  ...
# Subtest: blast-free movement is numerically identical to the pre-combat controller
ok 50 - blast-free movement is numerically identical to the pre-combat controller
  ---
  duration_ms: 40.957875
  type: 'test'
  ...
# Subtest: invalid state recovers to a safe spawn without throwing
ok 51 - invalid state recovers to a safe spawn without throwing
  ---
  duration_ms: 0.119459
  type: 'test'
  ...
# (node:84026) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: terminal LOS: inside the service volume with a clear view is eligible; a solid between eye and terminal face denies with the LOS reason
ok 52 - terminal LOS: inside the service volume with a clear view is eligible; a solid between eye and terminal face denies with the LOS reason
  ---
  duration_ms: 3.641042
  type: 'test'
  ...
# Subtest: denial reasons: overflight, over speed limit, enemy-owned, within 3 s of damage, and busy each deny with their own reason code and grant nothing
ok 53 - denial reasons: overflight, over speed limit, enemy-owned, within 3 s of damage, and busy each deny with their own reason code and grant nothing
  ---
  duration_ms: 16.010166
  type: 'test'
  ...
# Subtest: HP service rate: 20/30/40 HP/s by suit over 1 s, never above max, nothing granted on entry or exit ticks beyond the rate
ok 54 - HP service rate: 20/30/40 HP/s by suit over 1 s, never above max, nothing granted on entry or exit ticks beyond the rate
  ---
  duration_ms: 18.589875
  type: 'test'
  ...
# Subtest: ammo and medkit service: pools refill to capacity at the specified rate and stop; a used medkit is restored after 1 s of service
ok 55 - ammo and medkit service: pools refill to capacity at the specified rate and stop; a used medkit is restored after 1 s of service
  ---
  duration_ms: 6.677459
  type: 'test'
  ...
# Subtest: refit commit timing: commits on exactly the 42nd consecutive valid tick at 30/60/144 Hz stepping; a render frame with zero ticks neither loses nor duplicates the request
ok 56 - refit commit timing: commits on exactly the 42nd consecutive valid tick at 30/60/144 Hz stepping; a render frame with zero ticks neither loses nor duplicates the request
  ---
  duration_ms: 3.68625
  type: 'test'
  ...
# Subtest: refit cancellation: damage, death, leaving the volume, or station destruction on the completion tick leaves suit, slots, ammo, HP and energy untouched
ok 57 - refit cancellation: damage, death, leaving the volume, or station destruction on the completion tick leaves suit, slots, ammo, HP and energy untouched
  ---
  duration_ms: 3.967291
  type: 'test'
  ...
# Subtest: refit preserves the run: position, velocity, carried flag, elapsed time and score are identical before and after a successful mid-run refit; capture still happens exactly once afterwards
ok 58 - refit preserves the run: position, velocity, carried flag, elapsed time and score are identical before and after a successful mid-run refit; capture still happens exactly once afterwards
  ---
  duration_ms: 1.133917
  type: 'test'
  ...
# Subtest: refit creates nothing: repeated refits, re-applying the equipped preset, and swapping to and from a preset never increase HP, energy, ammunition or medkits and never clear a weapon cooldown
ok 59 - refit creates nothing: repeated refits, re-applying the equipped preset, and swapping to and from a preset never increase HP, energy, ammunition or medkits and never clear a weapon cooldown
  ---
  duration_ms: 3.972375
  type: 'test'
  ...
# Subtest: refit rejection: an illegal preset and an obstructed new capsule both reject and preserve all live equipment
ok 60 - refit rejection: an illegal preset and an obstructed new capsule both reject and preserve all live equipment
  ---
  duration_ms: 1.139125
  type: 'test'
  ...
# Subtest: absolute HP on refit: a medium at 78 HP refitting to heavy has 78 HP of 200; a heavy at 180 refitting to light has 100
ok 61 - absolute HP on refit: a medium at 78 HP refitting to heavy has 78 HP of 200; a heavy at 180 refitting to light has 100
  ---
  duration_ms: 1.876625
  type: 'test'
  ...
# Subtest: automatic mode: off by default; when on, one attempt per visit, waits for validity, uses the same validation
ok 62 - automatic mode: off by default; when on, one attempt per visit, waits for validity, uses the same validation
  ---
  duration_ms: 10.358208
  type: 'test'
  ...
# Subtest: station destruction and wreck: hostile damage to 0 emits exactly one destruction event; the wreck stays solid and gives no service
ok 63 - station destruction and wreck: hostile damage to 0 emits exactly one destruction event; the wreck stays solid and gives no service
  ---
  duration_ms: 1.729875
  type: 'test'
  ...
# Subtest: repair and hysteresis: repairing a wreck to 150 HP re-enables it; damage to 149 keeps it functional; repair never exceeds 600
ok 64 - repair and hysteresis: repairing a wreck to 150 HP re-enables it; damage to 149 keeps it functional; repair never exceeds 600
  ---
  duration_ms: 0.287167
  type: 'test'
  ...
# Subtest: same-tick claim: two actors entering on the same tick yield one deterministic claimant and one busy; cancelling releases the claim
ok 65 - same-tick claim: two actors entering on the same tick yield one deterministic claimant and one busy; cancelling releases the claim
  ---
  duration_ms: 0.419417
  type: 'test'
  ...
# Subtest: repair drill: starts medium beside a disabled station, records no flag time, and completes when the station is re-enabled
ok 66 - repair drill: starts medium beside a disabled station, records no flag time, and completes when the station is re-enabled
  ---
  duration_ms: 24.006708
  type: 'test'
  ...
# Subtest: spawn start: initial home-bay preparation keeps phase 'ready'; leaving the staging union starts the clock exactly once
ok 67 - spawn start: initial home-bay preparation keeps phase 'ready'; leaving the staging union starts the clock exactly once
  ---
  duration_ms: 1.32025
  type: 'test'
  ...
# Subtest: render cadence: 30/60/144 Hz with a scripted visit, refit, repair and service gives identical results
ok 68 - render cadence: 30/60/144 Hz with a scripted visit, refit, repair and service gives identical results
  ---
  duration_ms: 8.362541
  type: 'test'
  ...
# (node:84027) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: repair tool rules: energy is spent only on a damaged friendly structure in range with LOS
ok 69 - repair tool rules: energy is spent only on a damaged friendly structure in range with LOS
  ---
  duration_ms: 3.504666
  type: 'test'
  ...
# Subtest: medical tool rules: a second friendly actor is healed, never self, a wall, a corpse, or past maximum
ok 70 - medical tool rules: a second friendly actor is healed, never self, a wall, a corpse, or past maximum
  ---
  duration_ms: 1.141334
  type: 'test'
  ...
# (node:84028) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: event ids are stable, unique and assigned once
ok 71 - event ids are stable, unique and assigned once
  ---
  duration_ms: 7.79775
  type: 'test'
  ...
# Subtest: two same-type events in one tick get distinct ids
ok 72 - two same-type events in one tick get distinct ids
  ---
  duration_ms: 0.270833
  type: 'test'
  ...
# Subtest: ingesting the same batch twice yields no second cue
ok 73 - ingesting the same batch twice yields no second cue
  ---
  duration_ms: 0.392625
  type: 'test'
  ...
# Subtest: multiple ticks in one frame are consumed in order
ok 74 - multiple ticks in one frame are consumed in order
  ---
  duration_ms: 0.290708
  type: 'test'
  ...
# Subtest: a render frame with zero ticks mints no events
ok 75 - a render frame with zero ticks mints no events
  ---
  duration_ms: 0.450333
  type: 'test'
  ...
# Subtest: restart with reused tick numbers does not collide or resurrect events
ok 76 - restart with reused tick numbers does not collide or resurrect events
  ---
  duration_ms: 0.236791
  type: 'test'
  ...
# Subtest: target destruction is emitted once for the real transition
ok 77 - target destruction is emitted once for the real transition
  ---
  duration_ms: 31.634458
  type: 'test'
  ...
# Subtest: the event queue keeps only the newest events up to its bound
ok 78 - the event queue keeps only the newest events up to its bound
  ---
  duration_ms: 6.266791
  type: 'test'
  ...
# (node:84029) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: a second render of an unchanged view performs zero writes
ok 79 - a second render of an unchanged view performs zero writes
  ---
  duration_ms: 9.471958
  type: 'test'
  ...
# Subtest: the exercise result builds one restart control
ok 80 - the exercise result builds one restart control
  ---
  duration_ms: 0.255667
  type: 'test'
  ...
# Subtest: marker label stays off the resource group at 1280x720
ok 81 - marker label stays off the resource group at 1280x720
  ---
  duration_ms: 0.142167
  type: 'test'
  ...
# Subtest: hud groups stay apart and clear of the crosshair
ok 82 - hud groups stay apart and clear of the crosshair
  ---
  duration_ms: 0.266333
  type: 'test'
  ...
# Subtest: five occupied slots use a one-row medical abbreviation
ok 83 - five occupied slots use a one-row medical abbreviation
  ---
  duration_ms: 0.443792
  type: 'test'
  ...
# Subtest: a result hides movement and readiness and keeps critical health
ok 84 - a result hides movement and readiness and keeps critical health
  ---
  duration_ms: 1.80325
  type: 'test'
  ...
# Subtest: layout metrics stay on the same numbers as styles.css
ok 85 - layout metrics stay on the same numbers as styles.css
  ---
  duration_ms: 0.870625
  type: 'test'
  ...
# Subtest: touch landscapes and the narrow desktop hint stay apart
ok 86 - touch landscapes and the narrow desktop hint stay apart
  ---
  duration_ms: 9.30775
  type: 'test'
  ...
# Subtest: medium slot labels fit their container at every tested viewport
ok 87 - medium slot labels fit their container at every tested viewport
  ---
  duration_ms: 1.868833
  type: 'test'
  ...
# Subtest: touch landscape keeps HUD groups out of the aiming band
ok 88 - touch landscape keeps HUD groups out of the aiming band
  ---
  duration_ms: 2.029125
  type: 'test'
  ...
# Subtest: accepted round-1 desktop and portrait rectangles stay put
ok 89 - accepted round-1 desktop and portrait rectangles stay put
  ---
  duration_ms: 0.290292
  type: 'test'
  ...
# Subtest: run clock does not overlap key hints at 390px desktop width
ok 90 - run clock does not overlap key hints at 390px desktop width
  ---
  duration_ms: 0.130334
  type: 'test'
  ...
# (node:84030) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: adapter and event ingestion do not mutate a real run
ok 91 - adapter and event ingestion do not mutate a real run
  ---
  duration_ms: 54.174125
  type: 'test'
  ...
# Subtest: depart, pickup and complete set objective and carrier state
ok 92 - depart, pickup and complete set objective and carrier state
  ---
  duration_ms: 0.371
  type: 'test'
  ...
# Subtest: lethal failure clears carrier and instruction immediately
ok 93 - lethal failure clears carrier and instruction immediately
  ---
  duration_ms: 3.447292
  type: 'test'
  ...
# Subtest: fractional positive hp is not dead or zero
ok 94 - fractional positive hp is not dead or zero
  ---
  duration_ms: 0.157667
  type: 'test'
  ...
# Subtest: unknown values stay unknown
ok 95 - unknown values stay unknown
  ---
  duration_ms: 0.161916
  type: 'test'
  ...
# Subtest: equipment view matches each default loadout
ok 96 - equipment view matches each default loadout
  ---
  duration_ms: 0.295959
  type: 'test'
  ...
# Subtest: repair and medical report selection, energy funding and rejection
ok 97 - repair and medical report selection, energy funding and rejection
  ---
  duration_ms: 0.962542
  type: 'test'
  ...
# Subtest: held jet at empty energy does not report thrust
ok 98 - held jet at empty energy does not report thrust
  ---
  duration_ms: 0.187541
  type: 'test'
  ...
# Subtest: online, roster, chat and station presentation stay disabled
ok 99 - online, roster, chat and station presentation stay disabled
  ---
  duration_ms: 0.243208
  type: 'test'
  ...
# Subtest: carrying snapshot without a pickup event still points home
ok 100 - carrying snapshot without a pickup event still points home
  ---
  duration_ms: 1.313333
  type: 'test'
  ...
# Subtest: completion and failure remove the carrier instruction and freeze the final time
ok 101 - completion and failure remove the carrier instruction and freeze the final time
  ---
  duration_ms: 0.802833
  type: 'test'
  ...
# Subtest: lethal self-blast on the capture tick displays failure
ok 102 - lethal self-blast on the capture tick displays failure
  ---
  duration_ms: 0.375208
  type: 'test'
  ...
# Subtest: zero ammo, zero energy and fractional hp stay distinct
ok 103 - zero ammo, zero energy and fractional hp stay distinct
  ---
  duration_ms: 0.582084
  type: 'test'
  ...
# Subtest: repeated views do not alter run time, flags, position or inventory
ok 104 - repeated views do not alter run time, flags, position or inventory
  ---
  duration_ms: 0.141208
  type: 'test'
  ...
# Subtest: result view carries the elapsed time and one restart action
ok 105 - result view carries the elapsed time and one restart action
  ---
  duration_ms: 0.633875
  type: 'test'
  ...
# Subtest: repair tool displays energy and the real rejection
ok 106 - repair tool displays energy and the real rejection
  ---
  duration_ms: 0.506542
  type: 'test'
  ...
# (node:84031) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: slot selection: keys 1-5 select filled slots and never change suit, position, HP, energy or ammo
ok 107 - slot selection: keys 1-5 select filled slots and never change suit, position, HP, energy or ammo
  ---
  duration_ms: 2.755375
  type: 'test'
  ...
# Subtest: switching cannot bypass cadence: cooldown and shot index persist across holster
ok 108 - switching cannot bypass cadence: cooldown and shot index persist across holster
  ---
  duration_ms: 51.934584
  type: 'test'
  ...
# Subtest: chaingun spin-up: no round before 0.30 s and then one round every 12 ticks
ok 109 - chaingun spin-up: no round before 0.30 s and then one round every 12 ticks
  ---
  duration_ms: 2.281833
  type: 'test'
  ...
# Subtest: chaingun spread determinism: indices 0..31 match the section 6 formula and repeat every 16
ok 110 - chaingun spread determinism: indices 0..31 match the section 6 formula and repeat every 16
  ---
  duration_ms: 0.713042
  type: 'test'
  ...
# Subtest: chaingun no tunnelling: a 425 m/s round cannot pass through a target or terrain
ok 111 - chaingun no tunnelling: a 425 m/s round cannot pass through a target or terrain
  ---
  duration_ms: 0.606084
  type: 'test'
  ...
# Subtest: chaingun inheritance: round velocity is aim direction times 425 plus shooter velocity
ok 112 - chaingun inheritance: round velocity is aim direction times 425 plus shooter velocity
  ---
  duration_ms: 0.195458
  type: 'test'
  ...
# Subtest: grenade pre-arm bounce uses the section 6 velocity and deals no damage
ok 113 - grenade pre-arm bounce uses the section 6 velocity and deals no damage
  ---
  duration_ms: 0.543375
  type: 'test'
  ...
# Subtest: grenade post-arm detonation: the first collision at or after 1.0 s detonates once
ok 114 - grenade post-arm detonation: the first collision at or after 1.0 s detonates once
  ---
  duration_ms: 0.386541
  type: 'test'
  ...
# Subtest: mortar timing and size: arms at 2.0 s with a 20 m 160 HP blast
ok 115 - mortar timing and size: arms at 2.0 s with a 20 m 160 HP blast
  ---
  duration_ms: 5.072833
  type: 'test'
  ...
# Subtest: resting arm: a shell at rest detonates on the tick its arming time arrives
ok 116 - resting arm: a shell at rest detonates on the tick its arming time arrives
  ---
  duration_ms: 0.481959
  type: 'test'
  ...
# Subtest: lifetime detonation: an airborne shell detonates once at 10 s
ok 117 - lifetime detonation: an airborne shell detonates once at 10 s
  ---
  duration_ms: 0.178542
  type: 'test'
  ...
# Subtest: grenade jump and mortar jump: self-blast damage and impulse follow suit mass
ok 118 - grenade jump and mortar jump: self-blast damage and impulse follow suit mass
  ---
  duration_ms: 1.077125
  type: 'test'
  ...
# Subtest: owner grace: a young shell misses its owner but its blast still hurts
ok 119 - owner grace: a young shell misses its owner but its blast still hurts
  ---
  duration_ms: 0.84
  type: 'test'
  ...
# Subtest: nominal range: 45-degree grenade and mortar land within 2% of the flat-ground figures
ok 120 - nominal range: 45-degree grenade and mortar land within 2% of the flat-ground figures
  ---
  duration_ms: 26.622166
  type: 'test'
  ...
# Subtest: shield diversion: hostile damage spends energy first and overflow reaches HP
ok 121 - shield diversion: hostile damage spends energy first and overflow reaches HP
  ---
  duration_ms: 0.190666
  type: 'test'
  ...
# Subtest: shield upkeep contention: shield and jets share one pool and do not oscillate at empty
ok 122 - shield upkeep contention: shield and jets share one pool and do not oscillate at empty
  ---
  duration_ms: 2.784125
  type: 'test'
  ...
# Subtest: shield self-blast bypass and lockout: own blast ignores shield and depletion locks reactivation
ok 123 - shield self-blast bypass and lockout: own blast ignores shield and depletion locks reactivation
  ---
  duration_ms: 0.889375
  type: 'test'
  ...
# Subtest: shield legality: a light suit cannot toggle the shield
ok 124 - shield legality: a light suit cannot toggle the shield
  ---
  duration_ms: 0.081834
  type: 'test'
  ...
# Subtest: repair and medical fire with no target spends nothing
ok 125 - repair and medical fire with no target spends nothing
  ---
  duration_ms: 0.736417
  type: 'test'
  ...
# Subtest: render cadence: 30/60/144 Hz with all four weapons and shield match
ok 126 - render cadence: 30/60/144 Hz with all four weapons and shield match
  ---
  duration_ms: 27.359125
  type: 'test'
  ...
1..126
# tests 126
# suites 0
# pass 126
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 292.267083

```

## Git

The commit was not created. `git add` of the six paths failed before anything was staged, and it was not retried:

```
fatal: Unable to create '/Users/llm/projects/longfeud/.git/worktrees/longfeud-lf-ui1/index.lock': Operation not permitted
```

Working tree still holds this revision on `peon/lf-ui1`, on top of `0e9f61e`. No push. No branch switch.
