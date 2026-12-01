# PEON REPORT — UI-1 revision, round 2

Branch `peon/lf-ui1`. Worktree `/Users/llm/.peon/worktrees/longfeud-lf-ui1`. Base for this revision is `9ef8c63` (foreman adopt of the round-1 HUD). No push. No branch switch. `public/audio.js`, `public/ui/events.js`, `public/ui/state.js` and `public/main.js` were not edited. No new dependencies. `public/standalone.html` was not regenerated (`esbuild` is still absent) and was not hand-edited.

Round 1 items 1, 3, 4 and 5 stay as accepted. The locked rectangles are desktop 1280×720, desktop 1920×1080, desktop 667×375 groups, and touch 390×780. This round changes two layouts the review still saw broken, plus the notice top on viewports at or under 430px tall. That notice move is the exception the review allowed. The toast itself is not restyled.

This round was not opened in a browser. Overlap is `layoutBands` rectangle math, including joystick and touch-button boxes read from the same stylesheet numbers the page paints.

## A. Phone landscape with touch

A coarse pointer hides `#desktop-hint` and shows `#touch-controls`. The old 176px bottom reserve lifted the full resource and equipment groups into the top bar on a 390px-tall screen. `layoutBands` now tries that reserve only when the bottom groups still clear the top cluster, the 96×96 crosshair box and the controls. Phone portrait 390×780 still uses it (resource `24,492` 342×88, equipment `24,448` 342×40). A shorter coarse portrait that cannot, including 360×640, reserves the real control height plus 8px and uses the tight bottom stack (resource `24,431` 312×60).

Landscape touch from 568×320 through 932×430 cannot fit a bottom stack under the crosshair, so `hud-corner` places the groups in the side columns:

- Wordmark subtitle hidden (`hud-title-compact`, only while playing or on a result).
- Clock is the run time only (`hud-clock-short`, 30px tall, 148px wide).
- Objective is one instruction line. Its painted `left` is `--hud-corner-objective-left`, with `transform: none`, so a left-aligned box is not re-centred over the Menu button.
- Resources are suit, speed, HP and energy. Pack and motion are hidden.
- Equipment is one line (selected name, count, slots, medkit) when the column is at least 300px. A narrower column uses `hud-corner-split`: name and count on one line, five slots under them at 10px. The medkit line is hidden in that split.
- Both groups sit beside the crosshair (8px gap) and above the joystick and the action row. They do not sit on the vertical centre band.

Measured this run, coarse:

| Viewport | Placement | Resource | Equipment | Objective |
|---|---|---|---|---|
| 844×390 | corner, one-line equipment | 32,153 304×88 | 512,153 300×56 | 238,73 369×24, centred |
| 932×430 | corner, one-line equipment | 32,153 304×88 | 600,153 300×56 | 282,73 369×24, centred |
| 667×375 | corner, split | 24,137 254×88 | 390,137 254×52 | 24,57 369×24, left-aligned |
| 568×320 | corner, split, tight (HP and energy) | 24,89 204×60 | 340,89 204×52 | 24,57 369×24, left-aligned |

Joystick is 112×112 at left 24px and bottom 1.1rem (17.6px). Six action buttons are 60×55 (52 wide at or under 440px), gap 0.55rem, right 1rem, bottom 1.4rem, wrapping inside `100vw - 9.5rem`. At 568 and wider they stay one row (404×55). Pairwise hits among wordmark, menu, clock, objective, resources, equipment, joystick, actions and the crosshair box were none at the six required touch sizes and across the 568–932 by 320–430 sweep.

`#notice` is not redesigned. On a viewport at or under 430px tall, `--hud-notice-top` moves so the toast misses the clock and the objective. On the four landscapes above it also misses the groups and the controls. On 568×320 it sits at y 150, just above the joystick, and it does overlap the lower part of the 96×96 crosshair box. That box is an aim exclusion for the groups, not a toast ban. Taller than 430px, including touch 390×780 and touch 360×640, the toast keeps 22% (24% at or under 440px wide) and can still meet the objective. That was already true before this round.

## B. 390×780 with a desktop pointer

`#desktop-hint kbd` inherited `line-height: 28px` plus vertical padding `.2rem` and a 1px border, so each wrapped row was taller than the 28px the model reserved. The chips are now `inline-block`, `line-height: 1`, `padding: 0 .35rem`. A row stays 28px. At 390px the 750px chip run wraps to 3 rows (84px). The bottom reserve is that height plus an 8px gap: 92px. Resource bottom is y 664 and the hint starts at y 672. The hint stays on screen. The menu still lists the controls, and the existing 390×720 test still requires `bands.hint`.

Wider than 800px the reserve is `max(hint height + 8, 40)`. Desktop 1280×720 stays reserve 40, clock y 24 height 90, resource y 408 height 248, equipment y 420 height 236. Desktop 1920×1080 stays reserve 40, resource y 768. Desktop 667×375 stays tight, hint hidden, reserve 0, resource y 291, equipment y 247. On that 375px-tall desktop the notice top does move (y 134) so it misses the clock and the objective. The groups do not.

## How the CSS and the model stay in step

`layoutBands` does not read the live stylesheet. `HUD_METRICS` copies the custom properties and the control rem values, and multiplies rem by the 16px root. The safe-area inset in the model is 0. `styles.css` still adds `env(safe-area-inset-bottom)` on the controls. The test `layout metrics stay on the same numbers as styles.css` reads `public/styles.css` and fails if any of these drift: root `font-size:16px`, `--hud-safe:24px`, `--hud-resource-width:304px`, `--hud-equipment-width:300px`, both `--hud-bottom-reserve` values (40px and 176px), the `#move-pad` left/bottom/size declaration, the `.touch-actions` offset, gap and `max-width: calc(100vw - 9.5rem)`, button min sizes 60×55 and 52, `#desktop-hint` line-height 28px and the kbd rule, both notice `top` fallbacks, and the corner custom properties including `--hud-corner-objective-left`. A CSS edit that changes one of those strings fails the test until `HUD_METRICS` is updated to the same number. `render` writes the live corner, objective-width and notice-top variables only when the value changes. It does not overwrite the 304px and 300px design tokens.

## Files

| File | Why |
|---|---|
| `public/ui/hud.js` | Coarse and height-aware `layoutBands`. Corner placement. Notice top on short viewports. Joystick and action rectangles. |
| `public/styles.css` | Hint row height. Corner columns, split slots, short clock, hidden subtitle. Objective left. Notice top variable. |
| `tests/ui-hud.test.mjs` | Stylesheet lock. Pairwise touch and 390px desktop checks. Locked round-1 rectangles. |
| `docs/hud-ui/IMPLEMENTATION_NOTES.md` | Corner classes, notice offset, and the stylesheet lock. |
| `PEON_REPORT.md` | This revision. |

## Tests kept

- carrying snapshot without a pickup event still points home
- completion and failure remove the carrier instruction and freeze the final time
- lethal self-blast on the capture tick displays failure
- zero ammo, zero energy and fractional hp stay distinct
- repeated views do not alter run time, flags, position or inventory
- result view carries the elapsed time and one restart action
- a second render of an unchanged view performs zero writes
- marker label stays off the resource group at 1280x720
- run clock does not overlap key hints at 390px desktop width
- the exercise result builds one restart control
- repair tool displays energy and the real rejection
- hud groups stay apart and clear of the crosshair
- five occupied slots use a one-row medical abbreviation
- a result hides movement and readiness and keeps critical health

## Tests added

- layout metrics stay on the same numbers as styles.css
- touch landscapes and the narrow desktop hint stay apart (touch 844×390, 667×375, 568×320, 932×430, 390×780, 360×640, a 32×20 sweep of 568–932 by 320–430, and desktop 390×780)
- accepted round-1 desktop and portrait rectangles stay put

## Not verified in a browser

The painted corner columns, the 10px slot line, the three hint rows under the energy bar, and the moved notice were not opened here. `public/standalone.html` was not rebuilt.

## Git

One `git add` of the five paths above was attempted. It did not stage anything, and `git commit` did not run. The sandbox refused the index lock. Exact error:

```
fatal: Unable to create '/Users/llm/projects/longfeud/.git/worktrees/longfeud-lf-ui1/index.lock': Operation not permitted
```

The worktree stays dirty on `peon/lf-ui1` at `9ef8c63`. No retry. No push. No branch switch. The foreman can commit these paths.

## npm test

Command: `npm test` in `/Users/llm/.peon/worktrees/longfeud-lf-ui1`. Exit code 0. 124 tests, 124 pass, 0 fail. `duration_ms` 283.292959. Output below is the run, unmodified.

```
> long-feud-movement-demo@0.1.0 test
> node --test tests/*.test.mjs

(node:21600) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
TAP version 13
# (node:21601) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: ski sound requires ground contact and held ski; wind remains audible in flight
ok 1 - ski sound requires ground contact and held ski; wind remains audible in flight
  ---
  duration_ms: 0.425333
  type: 'test'
  ...
# Subtest: ground contact mix follows tangent speed, while vertical falling contributes to wind
ok 2 - ground contact mix follows tangent speed, while vertical falling contributes to wind
  ---
  duration_ms: 0.067459
  type: 'test'
  ...
# Subtest: jet audio follows actual thrust, independent of speed or stored energy
ok 3 - jet audio follows actual thrust, independent of speed or stored energy
  ---
  duration_ms: 0.089083
  type: 'test'
  ...
# Subtest: paused state is silent and movement layers remain bounded at exceptional speeds
ok 4 - paused state is silent and movement layers remain bounded at exceptional speeds
  ---
  duration_ms: 0.63325
  type: 'test'
  ...
# Subtest: landing responds to incoming normal velocity and ignores tangential travel
ok 5 - landing responds to incoming normal velocity and ignores tangential travel
  ---
  duration_ms: 0.184792
  type: 'test'
  ...
# (node:21602) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: bay solid blocks walking: every suit stops at the side wall and never ends inside it
ok 6 - bay solid blocks walking: every suit stops at the side wall and never ends inside it
  ---
  duration_ms: 14.587959
  type: 'test'
  ...
# Subtest: bay roof supports a player: landing rests at roof height and walking off falls
ok 7 - bay roof supports a player: landing rests at roof height and walking off falls
  ---
  duration_ms: 2.68575
  type: 'test'
  ...
# Subtest: capsules fit the service volume at every corner and the centre of both bays
ok 8 - capsules fit the service volume at every corner and the centre of both bays
  ---
  duration_ms: 0.395125
  type: 'test'
  ...
# Subtest: through lane clear: no solid intersects abs(z) <= 10 within 60 m of either base
ok 9 - through lane clear: no solid intersects abs(z) <= 10 within 60 m of either base
  ---
  duration_ms: 0.195
  type: 'test'
  ...
# Subtest: projectile vs solid: disc, chaingun, grenade and mortar stop at a bay wall with no 425 m/s tunnel
ok 10 - projectile vs solid: disc, chaingun, grenade and mortar stop at a bay wall with no 425 m/s tunnel
  ---
  duration_ms: 28.026958
  type: 'test'
  ...
# Subtest: wall blocks blast: a bay wall stops damage and impulse that the same offset deals in the open
ok 11 - wall blocks blast: a bay wall stops damage and impulse that the same offset deals in the open
  ---
  duration_ms: 2.025625
  type: 'test'
  ...
# (node:21603) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: disc jump spends one disc and health and leaves the ground without jump or jet
ok 12 - disc jump spends one disc and health and leaves the ground without jump or jet
  ---
  duration_ms: 34.915083
  type: 'test'
  ...
# Subtest: closer exposed blast deals strictly more damage and impulse than a farther one
ok 13 - closer exposed blast deals strictly more damage and impulse than a farther one
  ---
  duration_ms: 3.723875
  type: 'test'
  ...
# Subtest: medium and heavy blast impulse is the light impulse divided by suit mass
ok 14 - medium and heavy blast impulse is the light impulse divided by suit mass
  ---
  duration_ms: 1.568625
  type: 'test'
  ...
# Subtest: blast launch survives ski-off walking and landing still stops
ok 15 - blast launch survives ski-off walking and landing still stops
  ---
  duration_ms: 1.031917
  type: 'test'
  ...
# Subtest: terrain between a blast and the player blocks damage and impulse
ok 16 - terrain between a blast and the player blocks damage and impulse
  ---
  duration_ms: 2.303
  type: 'test'
  ...
# Subtest: one explosion applies one damage event per target
ok 17 - one explosion applies one damage event per target
  ---
  duration_ms: 4.592
  type: 'test'
  ...
# Subtest: disc speed, inheritance, expiry, cooldown and empty ammo follow the launcher
ok 18 - disc speed, inheritance, expiry, cooldown and empty ammo follow the launcher
  ---
  duration_ms: 33.896708
  type: 'test'
  ...
# Subtest: a disc cannot pass through terrain or a practice target between ticks
ok 19 - a disc cannot pass through terrain or a practice target between ticks
  ---
  duration_ms: 0.409834
  type: 'test'
  ...
# Subtest: default jet drain, recharge and trajectory match the normalised energy pool
ok 20 - default jet drain, recharge and trajectory match the normalised energy pool
  ---
  duration_ms: 7.839208
  type: 'test'
  ...
# Subtest: medkit heals once, stops on damage, and does not overheal
ok 21 - medkit heals once, stops on damage, and does not overheal
  ---
  duration_ms: 5.272667
  type: 'test'
  ...
# Subtest: a lethal self-blast fails the attempt once and reset clears combat state
ok 22 - a lethal self-blast fails the attempt once and reset clears combat state
  ---
  duration_ms: 0.6235
  type: 'test'
  ...
# Subtest: render cadence does not change the combat simulation
ok 23 - render cadence does not change the combat simulation
  ---
  duration_ms: 26.344958
  type: 'test'
  ...
# (node:21604) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: exercise remains ready on the home pad and starts on departure
ok 24 - exercise remains ready on the home pad and starts on departure
  ---
  duration_ms: 1.285333
  type: 'test'
  ...
# Subtest: passing high above the enemy or home standard does not collect or capture
ok 25 - passing high above the enemy or home standard does not collect or capture
  ---
  duration_ms: 0.156084
  type: 'test'
  ...
# Subtest: swept proximity collects the enemy standard even with endpoints outside its radius
ok 26 - swept proximity collects the enemy standard even with endpoints outside its radius
  ---
  duration_ms: 0.139958
  type: 'test'
  ...
# Subtest: swept return captures once and freezes the completion timer
ok 27 - swept return captures once and freezes the completion timer
  ---
  duration_ms: 0.134334
  type: 'test'
  ...
# Subtest: reset clears a completed attempt, projectiles, hits, and target cooldowns
ok 28 - reset clears a completed attempt, projectiles, hits, and target cooldowns
  ---
  duration_ms: 0.447166
  type: 'test'
  ...
# Subtest: a fired projectile hits a visible nearby target and starts its respawn timer
ok 29 - a fired projectile hits a visible nearby target and starts its respawn timer
  ---
  duration_ms: 30.600958
  type: 'test'
  ...
# Subtest: projectiles expire after their maximum lifetime
ok 30 - projectiles expire after their maximum lifetime
  ---
  duration_ms: 1.110416
  type: 'test'
  ...
# (node:21605) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: loadout capacities: each suit accepts exactly 3/5/4 held items and rejects one more
ok 31 - loadout capacities: each suit accepts exactly 3/5/4 held items and rejects one more
  ---
  duration_ms: 0.877417
  type: 'test'
  ...
# Subtest: loadout legality: mortar, shield, duplicates and the default presets
ok 32 - loadout legality: mortar, shield, duplicates and the default presets
  ---
  duration_ms: 0.961708
  type: 'test'
  ...
# Subtest: ammo pools exist only for equipped items and match suit capacities
ok 33 - ammo pools exist only for equipped items and match suit capacities
  ---
  duration_ms: 0.422375
  type: 'test'
  ...
# (node:21606) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: mesh triangles and collision samples agree at barycentric interior points
ok 34 - mesh triangles and collision samples agree at barycentric interior points
  ---
  duration_ms: 18.517625
  type: 'test'
  ...
# Subtest: flat skiing creates no motion without input and dissipates existing motion slowly
ok 35 - flat skiing creates no motion without input and dissipates existing motion slowly
  ---
  duration_ms: 5.4195
  type: 'test'
  ...
# Subtest: downhill skiing accelerates with jets off, without a ski-button boost
ok 36 - downhill skiing accelerates with jets off, without a ski-button boost
  ---
  duration_ms: 3.459292
  type: 'test'
  ...
# Subtest: releasing ski while grounded stops high-speed travel immediately without input
ok 37 - releasing ski while grounded stops high-speed travel immediately without input
  ---
  duration_ms: 3.166166
  type: 'test'
  ...
# Subtest: grounded ski-to-walk obeys a new direction and suit speed without residual lateral drift
ok 38 - grounded ski-to-walk obeys a new direction and suit speed without residual lateral drift
  ---
  duration_ms: 0.451416
  type: 'test'
  ...
# Subtest: grounded walking preserves analog magnitude and has no diagonal speed bonus
ok 39 - grounded walking preserves analog magnitude and has no diagonal speed bonus
  ---
  duration_ms: 0.4085
  type: 'test'
  ...
# Subtest: releasing ski holds the boots still on an inclined surface
ok 40 - releasing ski holds the boots still on an inclined surface
  ---
  duration_ms: 4.812542
  type: 'test'
  ...
# Subtest: high-speed landing applies walking control on the contact substep
ok 41 - high-speed landing applies walking control on the contact substep
  ---
  duration_ms: 0.171334
  type: 'test'
  ...
# Subtest: releasing ski in flight preserves momentum until genuine ground contact
ok 42 - releasing ski in flight preserves momentum until genuine ground contact
  ---
  duration_ms: 0.623208
  type: 'test'
  ...
# Subtest: walking can jump with ski released and keeps its takeoff momentum
ok 43 - walking can jump with ski released and keeps its takeoff momentum
  ---
  duration_ms: 0.301125
  type: 'test'
  ...
# Subtest: all armour presets can lift off and exhibit distinct lateral thrust
ok 44 - all armour presets can lift off and exhibit distinct lateral thrust
  ---
  duration_ms: 2.187333
  type: 'test'
  ...
# Subtest: empty held jets stay empty; releasing allows bounded recharge
ok 45 - empty held jets stay empty; releasing allows bounded recharge
  ---
  duration_ms: 5.647291
  type: 'test'
  ...
# Subtest: jump separates from ground and is not snapped down during ascent
ok 46 - jump separates from ground and is not snapped down during ascent
  ---
  duration_ms: 0.196416
  type: 'test'
  ...
# Subtest: airborne momentum persists, and axes have correct camera yaw and no diagonal bonus
ok 47 - airborne momentum persists, and axes have correct camera yaw and no diagonal bonus
  ---
  duration_ms: 0.32475
  type: 'test'
  ...
# Subtest: render cadence does not alter a fixed-step simulation
ok 48 - render cadence does not alter a fixed-step simulation
  ---
  duration_ms: 2.955167
  type: 'test'
  ...
# Subtest: high-speed and varied-input trajectories stay finite and above terrain
ok 49 - high-speed and varied-input trajectories stay finite and above terrain
  ---
  duration_ms: 7.028541
  type: 'test'
  ...
# Subtest: blast-free movement is numerically identical to the pre-combat controller
ok 50 - blast-free movement is numerically identical to the pre-combat controller
  ---
  duration_ms: 35.616708
  type: 'test'
  ...
# Subtest: invalid state recovers to a safe spawn without throwing
ok 51 - invalid state recovers to a safe spawn without throwing
  ---
  duration_ms: 0.203125
  type: 'test'
  ...
# (node:21607) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: terminal LOS: inside the service volume with a clear view is eligible; a solid between eye and terminal face denies with the LOS reason
ok 52 - terminal LOS: inside the service volume with a clear view is eligible; a solid between eye and terminal face denies with the LOS reason
  ---
  duration_ms: 2.437291
  type: 'test'
  ...
# Subtest: denial reasons: overflight, over speed limit, enemy-owned, within 3 s of damage, and busy each deny with their own reason code and grant nothing
ok 53 - denial reasons: overflight, over speed limit, enemy-owned, within 3 s of damage, and busy each deny with their own reason code and grant nothing
  ---
  duration_ms: 20.173625
  type: 'test'
  ...
# Subtest: HP service rate: 20/30/40 HP/s by suit over 1 s, never above max, nothing granted on entry or exit ticks beyond the rate
ok 54 - HP service rate: 20/30/40 HP/s by suit over 1 s, never above max, nothing granted on entry or exit ticks beyond the rate
  ---
  duration_ms: 24.332333
  type: 'test'
  ...
# Subtest: ammo and medkit service: pools refill to capacity at the specified rate and stop; a used medkit is restored after 1 s of service
ok 55 - ammo and medkit service: pools refill to capacity at the specified rate and stop; a used medkit is restored after 1 s of service
  ---
  duration_ms: 5.643166
  type: 'test'
  ...
# Subtest: refit commit timing: commits on exactly the 42nd consecutive valid tick at 30/60/144 Hz stepping; a render frame with zero ticks neither loses nor duplicates the request
ok 56 - refit commit timing: commits on exactly the 42nd consecutive valid tick at 30/60/144 Hz stepping; a render frame with zero ticks neither loses nor duplicates the request
  ---
  duration_ms: 1.974125
  type: 'test'
  ...
# Subtest: refit cancellation: damage, death, leaving the volume, or station destruction on the completion tick leaves suit, slots, ammo, HP and energy untouched
ok 57 - refit cancellation: damage, death, leaving the volume, or station destruction on the completion tick leaves suit, slots, ammo, HP and energy untouched
  ---
  duration_ms: 5.063166
  type: 'test'
  ...
# Subtest: refit preserves the run: position, velocity, carried flag, elapsed time and score are identical before and after a successful mid-run refit; capture still happens exactly once afterwards
ok 58 - refit preserves the run: position, velocity, carried flag, elapsed time and score are identical before and after a successful mid-run refit; capture still happens exactly once afterwards
  ---
  duration_ms: 1.196084
  type: 'test'
  ...
# Subtest: refit creates nothing: repeated refits, re-applying the equipped preset, and swapping to and from a preset never increase HP, energy, ammunition or medkits and never clear a weapon cooldown
ok 59 - refit creates nothing: repeated refits, re-applying the equipped preset, and swapping to and from a preset never increase HP, energy, ammunition or medkits and never clear a weapon cooldown
  ---
  duration_ms: 1.860042
  type: 'test'
  ...
# Subtest: refit rejection: an illegal preset and an obstructed new capsule both reject and preserve all live equipment
ok 60 - refit rejection: an illegal preset and an obstructed new capsule both reject and preserve all live equipment
  ---
  duration_ms: 2.294625
  type: 'test'
  ...
# Subtest: absolute HP on refit: a medium at 78 HP refitting to heavy has 78 HP of 200; a heavy at 180 refitting to light has 100
ok 61 - absolute HP on refit: a medium at 78 HP refitting to heavy has 78 HP of 200; a heavy at 180 refitting to light has 100
  ---
  duration_ms: 1.908791
  type: 'test'
  ...
# Subtest: automatic mode: off by default; when on, one attempt per visit, waits for validity, uses the same validation
ok 62 - automatic mode: off by default; when on, one attempt per visit, waits for validity, uses the same validation
  ---
  duration_ms: 8.564792
  type: 'test'
  ...
# Subtest: station destruction and wreck: hostile damage to 0 emits exactly one destruction event; the wreck stays solid and gives no service
ok 63 - station destruction and wreck: hostile damage to 0 emits exactly one destruction event; the wreck stays solid and gives no service
  ---
  duration_ms: 0.46625
  type: 'test'
  ...
# Subtest: repair and hysteresis: repairing a wreck to 150 HP re-enables it; damage to 149 keeps it functional; repair never exceeds 600
ok 64 - repair and hysteresis: repairing a wreck to 150 HP re-enables it; damage to 149 keeps it functional; repair never exceeds 600
  ---
  duration_ms: 0.128667
  type: 'test'
  ...
# Subtest: same-tick claim: two actors entering on the same tick yield one deterministic claimant and one busy; cancelling releases the claim
ok 65 - same-tick claim: two actors entering on the same tick yield one deterministic claimant and one busy; cancelling releases the claim
  ---
  duration_ms: 0.2235
  type: 'test'
  ...
# Subtest: repair drill: starts medium beside a disabled station, records no flag time, and completes when the station is re-enabled
ok 66 - repair drill: starts medium beside a disabled station, records no flag time, and completes when the station is re-enabled
  ---
  duration_ms: 23.565041
  type: 'test'
  ...
# Subtest: spawn start: initial home-bay preparation keeps phase 'ready'; leaving the staging union starts the clock exactly once
ok 67 - spawn start: initial home-bay preparation keeps phase 'ready'; leaving the staging union starts the clock exactly once
  ---
  duration_ms: 0.806083
  type: 'test'
  ...
# Subtest: render cadence: 30/60/144 Hz with a scripted visit, refit, repair and service gives identical results
ok 68 - render cadence: 30/60/144 Hz with a scripted visit, refit, repair and service gives identical results
  ---
  duration_ms: 6.065834
  type: 'test'
  ...
# (node:21608) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: repair tool rules: energy is spent only on a damaged friendly structure in range with LOS
ok 69 - repair tool rules: energy is spent only on a damaged friendly structure in range with LOS
  ---
  duration_ms: 6.705583
  type: 'test'
  ...
# Subtest: medical tool rules: a second friendly actor is healed, never self, a wall, a corpse, or past maximum
ok 70 - medical tool rules: a second friendly actor is healed, never self, a wall, a corpse, or past maximum
  ---
  duration_ms: 1.155042
  type: 'test'
  ...
# (node:21609) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: event ids are stable, unique and assigned once
ok 71 - event ids are stable, unique and assigned once
  ---
  duration_ms: 8.068
  type: 'test'
  ...
# Subtest: two same-type events in one tick get distinct ids
ok 72 - two same-type events in one tick get distinct ids
  ---
  duration_ms: 0.612708
  type: 'test'
  ...
# Subtest: ingesting the same batch twice yields no second cue
ok 73 - ingesting the same batch twice yields no second cue
  ---
  duration_ms: 0.5035
  type: 'test'
  ...
# Subtest: multiple ticks in one frame are consumed in order
ok 74 - multiple ticks in one frame are consumed in order
  ---
  duration_ms: 0.337084
  type: 'test'
  ...
# Subtest: a render frame with zero ticks mints no events
ok 75 - a render frame with zero ticks mints no events
  ---
  duration_ms: 0.471542
  type: 'test'
  ...
# Subtest: restart with reused tick numbers does not collide or resurrect events
ok 76 - restart with reused tick numbers does not collide or resurrect events
  ---
  duration_ms: 0.249084
  type: 'test'
  ...
# Subtest: target destruction is emitted once for the real transition
ok 77 - target destruction is emitted once for the real transition
  ---
  duration_ms: 29.900792
  type: 'test'
  ...
# Subtest: the event queue keeps only the newest events up to its bound
ok 78 - the event queue keeps only the newest events up to its bound
  ---
  duration_ms: 5.638833
  type: 'test'
  ...
# (node:21610) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: a second render of an unchanged view performs zero writes
ok 79 - a second render of an unchanged view performs zero writes
  ---
  duration_ms: 5.181084
  type: 'test'
  ...
# Subtest: the exercise result builds one restart control
ok 80 - the exercise result builds one restart control
  ---
  duration_ms: 0.241916
  type: 'test'
  ...
# Subtest: marker label stays off the resource group at 1280x720
ok 81 - marker label stays off the resource group at 1280x720
  ---
  duration_ms: 0.133208
  type: 'test'
  ...
# Subtest: hud groups stay apart and clear of the crosshair
ok 82 - hud groups stay apart and clear of the crosshair
  ---
  duration_ms: 0.81375
  type: 'test'
  ...
# Subtest: five occupied slots use a one-row medical abbreviation
ok 83 - five occupied slots use a one-row medical abbreviation
  ---
  duration_ms: 1.075375
  type: 'test'
  ...
# Subtest: a result hides movement and readiness and keeps critical health
ok 84 - a result hides movement and readiness and keeps critical health
  ---
  duration_ms: 1.347375
  type: 'test'
  ...
# Subtest: layout metrics stay on the same numbers as styles.css
ok 85 - layout metrics stay on the same numbers as styles.css
  ---
  duration_ms: 0.776333
  type: 'test'
  ...
# Subtest: touch landscapes and the narrow desktop hint stay apart
ok 86 - touch landscapes and the narrow desktop hint stay apart
  ---
  duration_ms: 8.897208
  type: 'test'
  ...
# Subtest: accepted round-1 desktop and portrait rectangles stay put
ok 87 - accepted round-1 desktop and portrait rectangles stay put
  ---
  duration_ms: 0.543
  type: 'test'
  ...
# Subtest: run clock does not overlap key hints at 390px desktop width
ok 88 - run clock does not overlap key hints at 390px desktop width
  ---
  duration_ms: 0.705625
  type: 'test'
  ...
# (node:21611) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: adapter and event ingestion do not mutate a real run
ok 89 - adapter and event ingestion do not mutate a real run
  ---
  duration_ms: 55.588083
  type: 'test'
  ...
# Subtest: depart, pickup and complete set objective and carrier state
ok 90 - depart, pickup and complete set objective and carrier state
  ---
  duration_ms: 0.365042
  type: 'test'
  ...
# Subtest: lethal failure clears carrier and instruction immediately
ok 91 - lethal failure clears carrier and instruction immediately
  ---
  duration_ms: 1.307
  type: 'test'
  ...
# Subtest: fractional positive hp is not dead or zero
ok 92 - fractional positive hp is not dead or zero
  ---
  duration_ms: 0.153667
  type: 'test'
  ...
# Subtest: unknown values stay unknown
ok 93 - unknown values stay unknown
  ---
  duration_ms: 0.163834
  type: 'test'
  ...
# Subtest: equipment view matches each default loadout
ok 94 - equipment view matches each default loadout
  ---
  duration_ms: 0.292375
  type: 'test'
  ...
# Subtest: repair and medical report selection, energy funding and rejection
ok 95 - repair and medical report selection, energy funding and rejection
  ---
  duration_ms: 1.021792
  type: 'test'
  ...
# Subtest: held jet at empty energy does not report thrust
ok 96 - held jet at empty energy does not report thrust
  ---
  duration_ms: 0.202416
  type: 'test'
  ...
# Subtest: online, roster, chat and station presentation stay disabled
ok 97 - online, roster, chat and station presentation stay disabled
  ---
  duration_ms: 0.264959
  type: 'test'
  ...
# Subtest: carrying snapshot without a pickup event still points home
ok 98 - carrying snapshot without a pickup event still points home
  ---
  duration_ms: 1.227542
  type: 'test'
  ...
# Subtest: completion and failure remove the carrier instruction and freeze the final time
ok 99 - completion and failure remove the carrier instruction and freeze the final time
  ---
  duration_ms: 0.533875
  type: 'test'
  ...
# Subtest: lethal self-blast on the capture tick displays failure
ok 100 - lethal self-blast on the capture tick displays failure
  ---
  duration_ms: 1.038833
  type: 'test'
  ...
# Subtest: zero ammo, zero energy and fractional hp stay distinct
ok 101 - zero ammo, zero energy and fractional hp stay distinct
  ---
  duration_ms: 0.671958
  type: 'test'
  ...
# Subtest: repeated views do not alter run time, flags, position or inventory
ok 102 - repeated views do not alter run time, flags, position or inventory
  ---
  duration_ms: 0.156834
  type: 'test'
  ...
# Subtest: result view carries the elapsed time and one restart action
ok 103 - result view carries the elapsed time and one restart action
  ---
  duration_ms: 0.264584
  type: 'test'
  ...
# Subtest: repair tool displays energy and the real rejection
ok 104 - repair tool displays energy and the real rejection
  ---
  duration_ms: 0.182292
  type: 'test'
  ...
# (node:21612) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: slot selection: keys 1-5 select filled slots and never change suit, position, HP, energy or ammo
ok 105 - slot selection: keys 1-5 select filled slots and never change suit, position, HP, energy or ammo
  ---
  duration_ms: 3.480542
  type: 'test'
  ...
# Subtest: switching cannot bypass cadence: cooldown and shot index persist across holster
ok 106 - switching cannot bypass cadence: cooldown and shot index persist across holster
  ---
  duration_ms: 35.992875
  type: 'test'
  ...
# Subtest: chaingun spin-up: no round before 0.30 s and then one round every 12 ticks
ok 107 - chaingun spin-up: no round before 0.30 s and then one round every 12 ticks
  ---
  duration_ms: 2.195208
  type: 'test'
  ...
# Subtest: chaingun spread determinism: indices 0..31 match the section 6 formula and repeat every 16
ok 108 - chaingun spread determinism: indices 0..31 match the section 6 formula and repeat every 16
  ---
  duration_ms: 0.721875
  type: 'test'
  ...
# Subtest: chaingun no tunnelling: a 425 m/s round cannot pass through a target or terrain
ok 109 - chaingun no tunnelling: a 425 m/s round cannot pass through a target or terrain
  ---
  duration_ms: 0.57175
  type: 'test'
  ...
# Subtest: chaingun inheritance: round velocity is aim direction times 425 plus shooter velocity
ok 110 - chaingun inheritance: round velocity is aim direction times 425 plus shooter velocity
  ---
  duration_ms: 0.191084
  type: 'test'
  ...
# Subtest: grenade pre-arm bounce uses the section 6 velocity and deals no damage
ok 111 - grenade pre-arm bounce uses the section 6 velocity and deals no damage
  ---
  duration_ms: 0.409792
  type: 'test'
  ...
# Subtest: grenade post-arm detonation: the first collision at or after 1.0 s detonates once
ok 112 - grenade post-arm detonation: the first collision at or after 1.0 s detonates once
  ---
  duration_ms: 0.431167
  type: 'test'
  ...
# Subtest: mortar timing and size: arms at 2.0 s with a 20 m 160 HP blast
ok 113 - mortar timing and size: arms at 2.0 s with a 20 m 160 HP blast
  ---
  duration_ms: 5.152333
  type: 'test'
  ...
# Subtest: resting arm: a shell at rest detonates on the tick its arming time arrives
ok 114 - resting arm: a shell at rest detonates on the tick its arming time arrives
  ---
  duration_ms: 0.461084
  type: 'test'
  ...
# Subtest: lifetime detonation: an airborne shell detonates once at 10 s
ok 115 - lifetime detonation: an airborne shell detonates once at 10 s
  ---
  duration_ms: 0.177542
  type: 'test'
  ...
# Subtest: grenade jump and mortar jump: self-blast damage and impulse follow suit mass
ok 116 - grenade jump and mortar jump: self-blast damage and impulse follow suit mass
  ---
  duration_ms: 0.657125
  type: 'test'
  ...
# Subtest: owner grace: a young shell misses its owner but its blast still hurts
ok 117 - owner grace: a young shell misses its owner but its blast still hurts
  ---
  duration_ms: 0.545625
  type: 'test'
  ...
# Subtest: nominal range: 45-degree grenade and mortar land within 2% of the flat-ground figures
ok 118 - nominal range: 45-degree grenade and mortar land within 2% of the flat-ground figures
  ---
  duration_ms: 26.593459
  type: 'test'
  ...
# Subtest: shield diversion: hostile damage spends energy first and overflow reaches HP
ok 119 - shield diversion: hostile damage spends energy first and overflow reaches HP
  ---
  duration_ms: 0.192459
  type: 'test'
  ...
# Subtest: shield upkeep contention: shield and jets share one pool and do not oscillate at empty
ok 120 - shield upkeep contention: shield and jets share one pool and do not oscillate at empty
  ---
  duration_ms: 2.774
  type: 'test'
  ...
# Subtest: shield self-blast bypass and lockout: own blast ignores shield and depletion locks reactivation
ok 121 - shield self-blast bypass and lockout: own blast ignores shield and depletion locks reactivation
  ---
  duration_ms: 1.053
  type: 'test'
  ...
# Subtest: shield legality: a light suit cannot toggle the shield
ok 122 - shield legality: a light suit cannot toggle the shield
  ---
  duration_ms: 0.134583
  type: 'test'
  ...
# Subtest: repair and medical fire with no target spends nothing
ok 123 - repair and medical fire with no target spends nothing
  ---
  duration_ms: 0.642291
  type: 'test'
  ...
# Subtest: render cadence: 30/60/144 Hz with all four weapons and shield match
ok 124 - render cadence: 30/60/144 Hz with all four weapons and shield match
  ---
  duration_ms: 27.056291
  type: 'test'
  ...
1..124
# tests 124
# suites 0
# pass 124
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 283.292959
```
