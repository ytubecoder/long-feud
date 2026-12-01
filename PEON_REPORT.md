# PEON REPORT — UI-1 revision (browser defects)

Branch `peon/lf-ui1`. Worktree `/Users/llm/.peon/worktrees/longfeud-lf-ui1`. Base for this revision is `3ec94cf` (foreman adopt of the UI-1 HUD). No push. No branch switch. `audio.js` was not edited. No new dependencies. `public/standalone.html` was not regenerated (`esbuild` is still absent) and was not hand-edited.

This revision was not opened in a browser. Overlap is the pure `layoutBands` math the review asked for, checked at 390×780, 667×375, 1024×768, 1280×720 and 1920×1080, plus 390×720 and 360×640 in a one-off dump. The foreman's headless Chrome pass is what found the defects.

## The five items

1. **Duplicate identity.** Removed `#hud-identity` from `public/ui/hud.js` (node, mount, render write) and from `public/styles.css` (the rule and the `max-width: 720px` hide). It is not in `index.html`. The top bar wordmark remains the identity. `HUD_METRICS` has no identity reservation.

2. **390px desktop-pointer viewport.**
   - **Wordmark vs clock.** While `body.playing` or `body.result-open`, viewports at or under 800px hide `.wordmark span`. `layoutBands` places the clock on the top safe line only when that box misses the wordmark and the Menu button, narrowing the box if needed. At 390px the centred clock cannot fit, so it moves below the top bar (`--hud-clock-top`). The objective follows it (`--hud-objective-top`).
   - **Hint rows.** `#desktop-hint` is `line-height: 28px` and its `kbd` chips are `inline-block`, so wrapped rows no longer share a line box. Height is `rows * 28`, with `rows = ceil(750 / available width)`. 750px is the measured chip run. At 390px that is 3 rows (84px). `--hud-bottom-reserve` is at least that tall while the hint is shown, so the resource group sits above it.
   - **Crosshair.** Stacked equipment and resources both anchor to the bottom. Equipment is one line (selected name, count, slots) plus the medkit line (56px). The resource group is suit, speed, HP and energy (88px); motion and pack are hidden while stacked. If that stack would meet the 96×96 crosshair box, the layout drops the medkit line (`hud-stack-slim`) and, if still needed, hides the hint and keeps only HP and energy (`hud-tight`). 667×375 takes that last step: two hint rows plus both groups cannot sit under the crosshair box, so the hint is hidden there. 390×780 keeps the three-row hint and the fuller stack. The slot number stays above the label. The selected underline stays. Stacked mode hides readiness and the AMMO kind so the five chips stay on that one line. Side-by-side still shows both.

3. **Slot row.** Medical abbreviates to MED. `.hud-slots` is `flex-wrap: nowrap` with a 4px gap and a 2.4rem minimum. Measured side-by-side labels (DISC, CHAIN, G.L., REPAIR, MED) sum to about 260px inside the 300px equipment group. The number stays above the label. The selected underline stays.

4. **Completion audio.** Before UI-1 (`8716330`) completion did not call `input.pause()` or `sound.reset()`. `events()` started `flag-capture` while input stayed active, and `sound.update()` did not silence it. The cue was audible. UI-1 silenced it by pausing inside `openResult()` before `sound.update()`, and the next frame would silence it anyway: `sound.update()` calls `silence()` when input is inactive and the audio module is still active. `public/main.js` now updates audio while input is still active, then calls `openResult()`. Later frames with `result-open` skip `sound.update()`, so the one-shot is not cut off. Failure still calls `sound.reset()` inside the tick, before that update, and the result frame then skips the update. `audio.js` was not edited. Movement loops hold the gain from the completion frame until reset, because skipping the update is what keeps `silence()` from running.

5. **Result instruments.** `projectHud` sets `movementHidden` when `objective.result` is set. Speed, the KM/H unit, the motion line and readiness are hidden and blanked. HP text, the HP meter and CRITICAL stay. A failed 0 HP view still shows `0 / 100` and CRITICAL.

## Files

| File | Why |
|---|---|
| `public/ui/hud.js` | Removed identity. Hint-row and crosshair layout. Stacked bottom groups. MED. Result instruments hidden. |
| `public/styles.css` | Matching clock, objective, hint, stacked compact groups, slot row, subtitle hide. |
| `public/main.js` | Completion frame updates audio before pause, then skips `sound.update()` while the result is open. |
| `tests/ui-hud.test.mjs` | Pairwise and crosshair rectangles at the five sizes. MED abbreviation. Result instruments. Existing assertions kept. |
| `docs/hud-ui/IMPLEMENTATION_NOTES.md` | DOM list, layout, audio order, and what this revision did not open in a browser. |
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

## Tests added

- hud groups stay apart and clear of the crosshair
- five occupied slots use a one-row medical abbreviation
- a result hides movement and readiness and keeps critical health

## npm test

```

> long-feud-movement-demo@0.1.0 test
> node --test tests/*.test.mjs

(node:46228) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
TAP version 13
# (node:46229) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: ski sound requires ground contact and held ski; wind remains audible in flight
ok 1 - ski sound requires ground contact and held ski; wind remains audible in flight
  ---
  duration_ms: 0.418542
  type: 'test'
  ...
# Subtest: ground contact mix follows tangent speed, while vertical falling contributes to wind
ok 2 - ground contact mix follows tangent speed, while vertical falling contributes to wind
  ---
  duration_ms: 0.068334
  type: 'test'
  ...
# Subtest: jet audio follows actual thrust, independent of speed or stored energy
ok 3 - jet audio follows actual thrust, independent of speed or stored energy
  ---
  duration_ms: 0.088042
  type: 'test'
  ...
# Subtest: paused state is silent and movement layers remain bounded at exceptional speeds
ok 4 - paused state is silent and movement layers remain bounded at exceptional speeds
  ---
  duration_ms: 0.560792
  type: 'test'
  ...
# Subtest: landing responds to incoming normal velocity and ignores tangential travel
ok 5 - landing responds to incoming normal velocity and ignores tangential travel
  ---
  duration_ms: 0.069584
  type: 'test'
  ...
# (node:46230) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: bay solid blocks walking: every suit stops at the side wall and never ends inside it
ok 6 - bay solid blocks walking: every suit stops at the side wall and never ends inside it
  ---
  duration_ms: 11.958792
  type: 'test'
  ...
# Subtest: bay roof supports a player: landing rests at roof height and walking off falls
ok 7 - bay roof supports a player: landing rests at roof height and walking off falls
  ---
  duration_ms: 3.981333
  type: 'test'
  ...
# Subtest: capsules fit the service volume at every corner and the centre of both bays
ok 8 - capsules fit the service volume at every corner and the centre of both bays
  ---
  duration_ms: 0.207834
  type: 'test'
  ...
# Subtest: through lane clear: no solid intersects abs(z) <= 10 within 60 m of either base
ok 9 - through lane clear: no solid intersects abs(z) <= 10 within 60 m of either base
  ---
  duration_ms: 0.102625
  type: 'test'
  ...
# Subtest: projectile vs solid: disc, chaingun, grenade and mortar stop at a bay wall with no 425 m/s tunnel
ok 10 - projectile vs solid: disc, chaingun, grenade and mortar stop at a bay wall with no 425 m/s tunnel
  ---
  duration_ms: 25.2885
  type: 'test'
  ...
# Subtest: wall blocks blast: a bay wall stops damage and impulse that the same offset deals in the open
ok 11 - wall blocks blast: a bay wall stops damage and impulse that the same offset deals in the open
  ---
  duration_ms: 1.580375
  type: 'test'
  ...
# (node:46231) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: disc jump spends one disc and health and leaves the ground without jump or jet
ok 12 - disc jump spends one disc and health and leaves the ground without jump or jet
  ---
  duration_ms: 46.374292
  type: 'test'
  ...
# Subtest: closer exposed blast deals strictly more damage and impulse than a farther one
ok 13 - closer exposed blast deals strictly more damage and impulse than a farther one
  ---
  duration_ms: 1.234292
  type: 'test'
  ...
# Subtest: medium and heavy blast impulse is the light impulse divided by suit mass
ok 14 - medium and heavy blast impulse is the light impulse divided by suit mass
  ---
  duration_ms: 1.285583
  type: 'test'
  ...
# Subtest: blast launch survives ski-off walking and landing still stops
ok 15 - blast launch survives ski-off walking and landing still stops
  ---
  duration_ms: 1.144042
  type: 'test'
  ...
# Subtest: terrain between a blast and the player blocks damage and impulse
ok 16 - terrain between a blast and the player blocks damage and impulse
  ---
  duration_ms: 0.400667
  type: 'test'
  ...
# Subtest: one explosion applies one damage event per target
ok 17 - one explosion applies one damage event per target
  ---
  duration_ms: 2.300667
  type: 'test'
  ...
# Subtest: disc speed, inheritance, expiry, cooldown and empty ammo follow the launcher
ok 18 - disc speed, inheritance, expiry, cooldown and empty ammo follow the launcher
  ---
  duration_ms: 30.678042
  type: 'test'
  ...
# Subtest: a disc cannot pass through terrain or a practice target between ticks
ok 19 - a disc cannot pass through terrain or a practice target between ticks
  ---
  duration_ms: 0.722625
  type: 'test'
  ...
# Subtest: default jet drain, recharge and trajectory match the normalised energy pool
ok 20 - default jet drain, recharge and trajectory match the normalised energy pool
  ---
  duration_ms: 7.430375
  type: 'test'
  ...
# Subtest: medkit heals once, stops on damage, and does not overheal
ok 21 - medkit heals once, stops on damage, and does not overheal
  ---
  duration_ms: 8.23675
  type: 'test'
  ...
# Subtest: a lethal self-blast fails the attempt once and reset clears combat state
ok 22 - a lethal self-blast fails the attempt once and reset clears combat state
  ---
  duration_ms: 0.454208
  type: 'test'
  ...
# Subtest: render cadence does not change the combat simulation
ok 23 - render cadence does not change the combat simulation
  ---
  duration_ms: 23.523708
  type: 'test'
  ...
# (node:46232) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: exercise remains ready on the home pad and starts on departure
ok 24 - exercise remains ready on the home pad and starts on departure
  ---
  duration_ms: 1.26375
  type: 'test'
  ...
# Subtest: passing high above the enemy or home standard does not collect or capture
ok 25 - passing high above the enemy or home standard does not collect or capture
  ---
  duration_ms: 0.152625
  type: 'test'
  ...
# Subtest: swept proximity collects the enemy standard even with endpoints outside its radius
ok 26 - swept proximity collects the enemy standard even with endpoints outside its radius
  ---
  duration_ms: 0.14375
  type: 'test'
  ...
# Subtest: swept return captures once and freezes the completion timer
ok 27 - swept return captures once and freezes the completion timer
  ---
  duration_ms: 0.136208
  type: 'test'
  ...
# Subtest: reset clears a completed attempt, projectiles, hits, and target cooldowns
ok 28 - reset clears a completed attempt, projectiles, hits, and target cooldowns
  ---
  duration_ms: 0.702708
  type: 'test'
  ...
# Subtest: a fired projectile hits a visible nearby target and starts its respawn timer
ok 29 - a fired projectile hits a visible nearby target and starts its respawn timer
  ---
  duration_ms: 28.436291
  type: 'test'
  ...
# Subtest: projectiles expire after their maximum lifetime
ok 30 - projectiles expire after their maximum lifetime
  ---
  duration_ms: 0.407333
  type: 'test'
  ...
# (node:46233) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: loadout capacities: each suit accepts exactly 3/5/4 held items and rejects one more
ok 31 - loadout capacities: each suit accepts exactly 3/5/4 held items and rejects one more
  ---
  duration_ms: 0.44725
  type: 'test'
  ...
# Subtest: loadout legality: mortar, shield, duplicates and the default presets
ok 32 - loadout legality: mortar, shield, duplicates and the default presets
  ---
  duration_ms: 1.857875
  type: 'test'
  ...
# Subtest: ammo pools exist only for equipped items and match suit capacities
ok 33 - ammo pools exist only for equipped items and match suit capacities
  ---
  duration_ms: 0.437083
  type: 'test'
  ...
# (node:46234) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: mesh triangles and collision samples agree at barycentric interior points
ok 34 - mesh triangles and collision samples agree at barycentric interior points
  ---
  duration_ms: 16.587125
  type: 'test'
  ...
# Subtest: flat skiing creates no motion without input and dissipates existing motion slowly
ok 35 - flat skiing creates no motion without input and dissipates existing motion slowly
  ---
  duration_ms: 3.834625
  type: 'test'
  ...
# Subtest: downhill skiing accelerates with jets off, without a ski-button boost
ok 36 - downhill skiing accelerates with jets off, without a ski-button boost
  ---
  duration_ms: 3.593333
  type: 'test'
  ...
# Subtest: releasing ski while grounded stops high-speed travel immediately without input
ok 37 - releasing ski while grounded stops high-speed travel immediately without input
  ---
  duration_ms: 5.074916
  type: 'test'
  ...
# Subtest: grounded ski-to-walk obeys a new direction and suit speed without residual lateral drift
ok 38 - grounded ski-to-walk obeys a new direction and suit speed without residual lateral drift
  ---
  duration_ms: 0.219916
  type: 'test'
  ...
# Subtest: grounded walking preserves analog magnitude and has no diagonal speed bonus
ok 39 - grounded walking preserves analog magnitude and has no diagonal speed bonus
  ---
  duration_ms: 0.199042
  type: 'test'
  ...
# Subtest: releasing ski holds the boots still on an inclined surface
ok 40 - releasing ski holds the boots still on an inclined surface
  ---
  duration_ms: 5.935791
  type: 'test'
  ...
# Subtest: high-speed landing applies walking control on the contact substep
ok 41 - high-speed landing applies walking control on the contact substep
  ---
  duration_ms: 0.176041
  type: 'test'
  ...
# Subtest: releasing ski in flight preserves momentum until genuine ground contact
ok 42 - releasing ski in flight preserves momentum until genuine ground contact
  ---
  duration_ms: 1.241833
  type: 'test'
  ...
# Subtest: walking can jump with ski released and keeps its takeoff momentum
ok 43 - walking can jump with ski released and keeps its takeoff momentum
  ---
  duration_ms: 0.336167
  type: 'test'
  ...
# Subtest: all armour presets can lift off and exhibit distinct lateral thrust
ok 44 - all armour presets can lift off and exhibit distinct lateral thrust
  ---
  duration_ms: 1.522417
  type: 'test'
  ...
# Subtest: empty held jets stay empty; releasing allows bounded recharge
ok 45 - empty held jets stay empty; releasing allows bounded recharge
  ---
  duration_ms: 6.361542
  type: 'test'
  ...
# Subtest: jump separates from ground and is not snapped down during ascent
ok 46 - jump separates from ground and is not snapped down during ascent
  ---
  duration_ms: 0.097042
  type: 'test'
  ...
# Subtest: airborne momentum persists, and axes have correct camera yaw and no diagonal bonus
ok 47 - airborne momentum persists, and axes have correct camera yaw and no diagonal bonus
  ---
  duration_ms: 0.278208
  type: 'test'
  ...
# Subtest: render cadence does not alter a fixed-step simulation
ok 48 - render cadence does not alter a fixed-step simulation
  ---
  duration_ms: 1.58475
  type: 'test'
  ...
# Subtest: high-speed and varied-input trajectories stay finite and above terrain
ok 49 - high-speed and varied-input trajectories stay finite and above terrain
  ---
  duration_ms: 5.915375
  type: 'test'
  ...
# Subtest: blast-free movement is numerically identical to the pre-combat controller
ok 50 - blast-free movement is numerically identical to the pre-combat controller
  ---
  duration_ms: 37.249625
  type: 'test'
  ...
# Subtest: invalid state recovers to a safe spawn without throwing
ok 51 - invalid state recovers to a safe spawn without throwing
  ---
  duration_ms: 0.49075
  type: 'test'
  ...
# (node:46235) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: terminal LOS: inside the service volume with a clear view is eligible; a solid between eye and terminal face denies with the LOS reason
ok 52 - terminal LOS: inside the service volume with a clear view is eligible; a solid between eye and terminal face denies with the LOS reason
  ---
  duration_ms: 2.376875
  type: 'test'
  ...
# Subtest: denial reasons: overflight, over speed limit, enemy-owned, within 3 s of damage, and busy each deny with their own reason code and grant nothing
ok 53 - denial reasons: overflight, over speed limit, enemy-owned, within 3 s of damage, and busy each deny with their own reason code and grant nothing
  ---
  duration_ms: 13.518083
  type: 'test'
  ...
# Subtest: HP service rate: 20/30/40 HP/s by suit over 1 s, never above max, nothing granted on entry or exit ticks beyond the rate
ok 54 - HP service rate: 20/30/40 HP/s by suit over 1 s, never above max, nothing granted on entry or exit ticks beyond the rate
  ---
  duration_ms: 22.179791
  type: 'test'
  ...
# Subtest: ammo and medkit service: pools refill to capacity at the specified rate and stop; a used medkit is restored after 1 s of service
ok 55 - ammo and medkit service: pools refill to capacity at the specified rate and stop; a used medkit is restored after 1 s of service
  ---
  duration_ms: 7.068458
  type: 'test'
  ...
# Subtest: refit commit timing: commits on exactly the 42nd consecutive valid tick at 30/60/144 Hz stepping; a render frame with zero ticks neither loses nor duplicates the request
ok 56 - refit commit timing: commits on exactly the 42nd consecutive valid tick at 30/60/144 Hz stepping; a render frame with zero ticks neither loses nor duplicates the request
  ---
  duration_ms: 1.6285
  type: 'test'
  ...
# Subtest: refit cancellation: damage, death, leaving the volume, or station destruction on the completion tick leaves suit, slots, ammo, HP and energy untouched
ok 57 - refit cancellation: damage, death, leaving the volume, or station destruction on the completion tick leaves suit, slots, ammo, HP and energy untouched
  ---
  duration_ms: 2.407625
  type: 'test'
  ...
# Subtest: refit preserves the run: position, velocity, carried flag, elapsed time and score are identical before and after a successful mid-run refit; capture still happens exactly once afterwards
ok 58 - refit preserves the run: position, velocity, carried flag, elapsed time and score are identical before and after a successful mid-run refit; capture still happens exactly once afterwards
  ---
  duration_ms: 0.78
  type: 'test'
  ...
# Subtest: refit creates nothing: repeated refits, re-applying the equipped preset, and swapping to and from a preset never increase HP, energy, ammunition or medkits and never clear a weapon cooldown
ok 59 - refit creates nothing: repeated refits, re-applying the equipped preset, and swapping to and from a preset never increase HP, energy, ammunition or medkits and never clear a weapon cooldown
  ---
  duration_ms: 2.526125
  type: 'test'
  ...
# Subtest: refit rejection: an illegal preset and an obstructed new capsule both reject and preserve all live equipment
ok 60 - refit rejection: an illegal preset and an obstructed new capsule both reject and preserve all live equipment
  ---
  duration_ms: 1.626416
  type: 'test'
  ...
# Subtest: absolute HP on refit: a medium at 78 HP refitting to heavy has 78 HP of 200; a heavy at 180 refitting to light has 100
ok 61 - absolute HP on refit: a medium at 78 HP refitting to heavy has 78 HP of 200; a heavy at 180 refitting to light has 100
  ---
  duration_ms: 4.862959
  type: 'test'
  ...
# Subtest: automatic mode: off by default; when on, one attempt per visit, waits for validity, uses the same validation
ok 62 - automatic mode: off by default; when on, one attempt per visit, waits for validity, uses the same validation
  ---
  duration_ms: 9.322291
  type: 'test'
  ...
# Subtest: station destruction and wreck: hostile damage to 0 emits exactly one destruction event; the wreck stays solid and gives no service
ok 63 - station destruction and wreck: hostile damage to 0 emits exactly one destruction event; the wreck stays solid and gives no service
  ---
  duration_ms: 0.564041
  type: 'test'
  ...
# Subtest: repair and hysteresis: repairing a wreck to 150 HP re-enables it; damage to 149 keeps it functional; repair never exceeds 600
ok 64 - repair and hysteresis: repairing a wreck to 150 HP re-enables it; damage to 149 keeps it functional; repair never exceeds 600
  ---
  duration_ms: 0.123125
  type: 'test'
  ...
# Subtest: same-tick claim: two actors entering on the same tick yield one deterministic claimant and one busy; cancelling releases the claim
ok 65 - same-tick claim: two actors entering on the same tick yield one deterministic claimant and one busy; cancelling releases the claim
  ---
  duration_ms: 0.181584
  type: 'test'
  ...
# Subtest: repair drill: starts medium beside a disabled station, records no flag time, and completes when the station is re-enabled
ok 66 - repair drill: starts medium beside a disabled station, records no flag time, and completes when the station is re-enabled
  ---
  duration_ms: 21.152625
  type: 'test'
  ...
# Subtest: spawn start: initial home-bay preparation keeps phase 'ready'; leaving the staging union starts the clock exactly once
ok 67 - spawn start: initial home-bay preparation keeps phase 'ready'; leaving the staging union starts the clock exactly once
  ---
  duration_ms: 0.894542
  type: 'test'
  ...
# Subtest: render cadence: 30/60/144 Hz with a scripted visit, refit, repair and service gives identical results
ok 68 - render cadence: 30/60/144 Hz with a scripted visit, refit, repair and service gives identical results
  ---
  duration_ms: 8.686792
  type: 'test'
  ...
# (node:46236) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: repair tool rules: energy is spent only on a damaged friendly structure in range with LOS
ok 69 - repair tool rules: energy is spent only on a damaged friendly structure in range with LOS
  ---
  duration_ms: 7.605042
  type: 'test'
  ...
# Subtest: medical tool rules: a second friendly actor is healed, never self, a wall, a corpse, or past maximum
ok 70 - medical tool rules: a second friendly actor is healed, never self, a wall, a corpse, or past maximum
  ---
  duration_ms: 2.906917
  type: 'test'
  ...
# (node:46237) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: event ids are stable, unique and assigned once
ok 71 - event ids are stable, unique and assigned once
  ---
  duration_ms: 7.5385
  type: 'test'
  ...
# Subtest: two same-type events in one tick get distinct ids
ok 72 - two same-type events in one tick get distinct ids
  ---
  duration_ms: 0.260709
  type: 'test'
  ...
# Subtest: ingesting the same batch twice yields no second cue
ok 73 - ingesting the same batch twice yields no second cue
  ---
  duration_ms: 0.423625
  type: 'test'
  ...
# Subtest: multiple ticks in one frame are consumed in order
ok 74 - multiple ticks in one frame are consumed in order
  ---
  duration_ms: 0.285
  type: 'test'
  ...
# Subtest: a render frame with zero ticks mints no events
ok 75 - a render frame with zero ticks mints no events
  ---
  duration_ms: 0.44675
  type: 'test'
  ...
# Subtest: restart with reused tick numbers does not collide or resurrect events
ok 76 - restart with reused tick numbers does not collide or resurrect events
  ---
  duration_ms: 0.232875
  type: 'test'
  ...
# Subtest: target destruction is emitted once for the real transition
ok 77 - target destruction is emitted once for the real transition
  ---
  duration_ms: 41.79775
  type: 'test'
  ...
# Subtest: the event queue keeps only the newest events up to its bound
ok 78 - the event queue keeps only the newest events up to its bound
  ---
  duration_ms: 4.987583
  type: 'test'
  ...
# (node:46238) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: a second render of an unchanged view performs zero writes
ok 79 - a second render of an unchanged view performs zero writes
  ---
  duration_ms: 6.837417
  type: 'test'
  ...
# Subtest: the exercise result builds one restart control
ok 80 - the exercise result builds one restart control
  ---
  duration_ms: 0.216667
  type: 'test'
  ...
# Subtest: marker label stays off the resource group at 1280x720
ok 81 - marker label stays off the resource group at 1280x720
  ---
  duration_ms: 0.128541
  type: 'test'
  ...
# Subtest: hud groups stay apart and clear of the crosshair
ok 82 - hud groups stay apart and clear of the crosshair
  ---
  duration_ms: 0.200792
  type: 'test'
  ...
# Subtest: five occupied slots use a one-row medical abbreviation
ok 83 - five occupied slots use a one-row medical abbreviation
  ---
  duration_ms: 0.414125
  type: 'test'
  ...
# Subtest: a result hides movement and readiness and keeps critical health
ok 84 - a result hides movement and readiness and keeps critical health
  ---
  duration_ms: 0.510292
  type: 'test'
  ...
# Subtest: run clock does not overlap key hints at 390px desktop width
ok 85 - run clock does not overlap key hints at 390px desktop width
  ---
  duration_ms: 0.127541
  type: 'test'
  ...
# (node:46239) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: adapter and event ingestion do not mutate a real run
ok 86 - adapter and event ingestion do not mutate a real run
  ---
  duration_ms: 39.773625
  type: 'test'
  ...
# Subtest: depart, pickup and complete set objective and carrier state
ok 87 - depart, pickup and complete set objective and carrier state
  ---
  duration_ms: 0.373458
  type: 'test'
  ...
# Subtest: lethal failure clears carrier and instruction immediately
ok 88 - lethal failure clears carrier and instruction immediately
  ---
  duration_ms: 3.728084
  type: 'test'
  ...
# Subtest: fractional positive hp is not dead or zero
ok 89 - fractional positive hp is not dead or zero
  ---
  duration_ms: 0.359167
  type: 'test'
  ...
# Subtest: unknown values stay unknown
ok 90 - unknown values stay unknown
  ---
  duration_ms: 0.36675
  type: 'test'
  ...
# Subtest: equipment view matches each default loadout
ok 91 - equipment view matches each default loadout
  ---
  duration_ms: 0.689167
  type: 'test'
  ...
# Subtest: repair and medical report selection, energy funding and rejection
ok 92 - repair and medical report selection, energy funding and rejection
  ---
  duration_ms: 1.550042
  type: 'test'
  ...
# Subtest: held jet at empty energy does not report thrust
ok 93 - held jet at empty energy does not report thrust
  ---
  duration_ms: 0.217791
  type: 'test'
  ...
# Subtest: online, roster, chat and station presentation stay disabled
ok 94 - online, roster, chat and station presentation stay disabled
  ---
  duration_ms: 0.265208
  type: 'test'
  ...
# Subtest: carrying snapshot without a pickup event still points home
ok 95 - carrying snapshot without a pickup event still points home
  ---
  duration_ms: 1.052709
  type: 'test'
  ...
# Subtest: completion and failure remove the carrier instruction and freeze the final time
ok 96 - completion and failure remove the carrier instruction and freeze the final time
  ---
  duration_ms: 1.253042
  type: 'test'
  ...
# Subtest: lethal self-blast on the capture tick displays failure
ok 97 - lethal self-blast on the capture tick displays failure
  ---
  duration_ms: 0.929834
  type: 'test'
  ...
# Subtest: zero ammo, zero energy and fractional hp stay distinct
ok 98 - zero ammo, zero energy and fractional hp stay distinct
  ---
  duration_ms: 1.138209
  type: 'test'
  ...
# Subtest: repeated views do not alter run time, flags, position or inventory
ok 99 - repeated views do not alter run time, flags, position or inventory
  ---
  duration_ms: 0.363417
  type: 'test'
  ...
# Subtest: result view carries the elapsed time and one restart action
ok 100 - result view carries the elapsed time and one restart action
  ---
  duration_ms: 1.159917
  type: 'test'
  ...
# Subtest: repair tool displays energy and the real rejection
ok 101 - repair tool displays energy and the real rejection
  ---
  duration_ms: 0.200958
  type: 'test'
  ...
# (node:46240) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: slot selection: keys 1-5 select filled slots and never change suit, position, HP, energy or ammo
ok 102 - slot selection: keys 1-5 select filled slots and never change suit, position, HP, energy or ammo
  ---
  duration_ms: 2.765167
  type: 'test'
  ...
# Subtest: switching cannot bypass cadence: cooldown and shot index persist across holster
ok 103 - switching cannot bypass cadence: cooldown and shot index persist across holster
  ---
  duration_ms: 48.10075
  type: 'test'
  ...
# Subtest: chaingun spin-up: no round before 0.30 s and then one round every 12 ticks
ok 104 - chaingun spin-up: no round before 0.30 s and then one round every 12 ticks
  ---
  duration_ms: 2.545208
  type: 'test'
  ...
# Subtest: chaingun spread determinism: indices 0..31 match the section 6 formula and repeat every 16
ok 105 - chaingun spread determinism: indices 0..31 match the section 6 formula and repeat every 16
  ---
  duration_ms: 0.693834
  type: 'test'
  ...
# Subtest: chaingun no tunnelling: a 425 m/s round cannot pass through a target or terrain
ok 106 - chaingun no tunnelling: a 425 m/s round cannot pass through a target or terrain
  ---
  duration_ms: 0.586625
  type: 'test'
  ...
# Subtest: chaingun inheritance: round velocity is aim direction times 425 plus shooter velocity
ok 107 - chaingun inheritance: round velocity is aim direction times 425 plus shooter velocity
  ---
  duration_ms: 0.520375
  type: 'test'
  ...
# Subtest: grenade pre-arm bounce uses the section 6 velocity and deals no damage
ok 108 - grenade pre-arm bounce uses the section 6 velocity and deals no damage
  ---
  duration_ms: 0.932292
  type: 'test'
  ...
# Subtest: grenade post-arm detonation: the first collision at or after 1.0 s detonates once
ok 109 - grenade post-arm detonation: the first collision at or after 1.0 s detonates once
  ---
  duration_ms: 0.593625
  type: 'test'
  ...
# Subtest: mortar timing and size: arms at 2.0 s with a 20 m 160 HP blast
ok 110 - mortar timing and size: arms at 2.0 s with a 20 m 160 HP blast
  ---
  duration_ms: 5.573625
  type: 'test'
  ...
# Subtest: resting arm: a shell at rest detonates on the tick its arming time arrives
ok 111 - resting arm: a shell at rest detonates on the tick its arming time arrives
  ---
  duration_ms: 0.477042
  type: 'test'
  ...
# Subtest: lifetime detonation: an airborne shell detonates once at 10 s
ok 112 - lifetime detonation: an airborne shell detonates once at 10 s
  ---
  duration_ms: 0.178917
  type: 'test'
  ...
# Subtest: grenade jump and mortar jump: self-blast damage and impulse follow suit mass
ok 113 - grenade jump and mortar jump: self-blast damage and impulse follow suit mass
  ---
  duration_ms: 0.444333
  type: 'test'
  ...
# Subtest: owner grace: a young shell misses its owner but its blast still hurts
ok 114 - owner grace: a young shell misses its owner but its blast still hurts
  ---
  duration_ms: 0.655792
  type: 'test'
  ...
# Subtest: nominal range: 45-degree grenade and mortar land within 2% of the flat-ground figures
ok 115 - nominal range: 45-degree grenade and mortar land within 2% of the flat-ground figures
  ---
  duration_ms: 28.095334
  type: 'test'
  ...
# Subtest: shield diversion: hostile damage spends energy first and overflow reaches HP
ok 116 - shield diversion: hostile damage spends energy first and overflow reaches HP
  ---
  duration_ms: 0.212083
  type: 'test'
  ...
# Subtest: shield upkeep contention: shield and jets share one pool and do not oscillate at empty
ok 117 - shield upkeep contention: shield and jets share one pool and do not oscillate at empty
  ---
  duration_ms: 2.822958
  type: 'test'
  ...
# Subtest: shield self-blast bypass and lockout: own blast ignores shield and depletion locks reactivation
ok 118 - shield self-blast bypass and lockout: own blast ignores shield and depletion locks reactivation
  ---
  duration_ms: 1.049833
  type: 'test'
  ...
# Subtest: shield legality: a light suit cannot toggle the shield
ok 119 - shield legality: a light suit cannot toggle the shield
  ---
  duration_ms: 0.104042
  type: 'test'
  ...
# Subtest: repair and medical fire with no target spends nothing
ok 120 - repair and medical fire with no target spends nothing
  ---
  duration_ms: 0.621333
  type: 'test'
  ...
# Subtest: render cadence: 30/60/144 Hz with all four weapons and shield match
ok 121 - render cadence: 30/60/144 Hz with all four weapons and shield match
  ---
  duration_ms: 26.82625
  type: 'test'
  ...
1..121
# tests 121
# suites 0
# pass 121
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 275.743292

```

Exit 0. 121 tests, 121 passed, 0 failed. The node warning about NO_COLOR and FORCE_COLOR is from the test runner environment and is not a failure.

## Git

Commit was not created. `git add` failed before `git commit` ran:

```
fatal: Unable to create '/Users/llm/projects/longfeud/.git/worktrees/longfeud-lf-ui1/index.lock': Operation not permitted
```

The worktree is still on `peon/lf-ui1` at `3ec94cf`. The six files above are modified and unstaged. Nothing was pushed. The branch was not switched. No second attempt and no workaround.
