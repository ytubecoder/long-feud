# PEON REPORT — UI-1 Replace the live exercise layout

Branch `peon/lf-ui1`. Increment UI-1 only. UI-2, UI-3 and station presentation were not started.

## What changed and why

`public/ui/hud.js` now owns the live HUD. It builds the DOM once, caches the nodes, and writes text, hidden, class, style and ARIA only when the displayed value changes. It reads the UI-0 view. It does not import the simulation and it does not write gameplay.

`public/ui/state.js` gives a finished attempt `result.time` (the same count-up string as the run clock) and `result.actions` with one entry, `restart` / `Restart`. `cause` stays the simulation word. Existing assertions that read `key`, `title`, `elapsed` and `cause` still hold.

`public/main.js` dropped the old `hud()` writer. Each frame renders the view. Completion and failure open `#hud-result` instead of relabelling the menu. The menu Restart control is hidden on that screen. Suit buttons still call `reset(suit)`.

`public/index.html` removed the superseded HUD blocks and mounts an empty `#hud`. The suit picker says that choosing a suit starts a fresh exercise. The prototype note no longer says Repair and Medical are absent.

`public/styles.css` removed the old HUD rules and the vignette. The new rules use CSS variables for the feather, the selected-slot tint and the layout bands. There is no backing slider, no parent opacity, no backdrop blur and no full-screen scrim.

Tests cover the mandated simulation cases, the zero-write second render, and the two overlap defects as rectangle math. `docs/hud-ui/IMPLEMENTATION_NOTES.md` and `docs/HANDOFF.md` record the DOM ids UI-2 and UI-3 will hook and the list that was not checked in a browser.

## Mandated tests

| Requirement | Test name |
|---|---|
| Carrying snapshot without a pickup event still points home and shows the carrier state | `carrying snapshot without a pickup event still points home` |
| Completion and failure each remove the carrier instruction and freeze the actual final time across further ticks | `completion and failure remove the carrier instruction and freeze the final time` |
| A lethal self-blast on the same tick as capture contact yields failure, never success | `lethal self-blast on the capture tick displays failure` |
| Zero ammo, zero energy and positive sub-1 HP are three distinct displayed states | `zero ammo, zero energy and fractional hp stay distinct` |
| Building the view repeatedly, including different viewers of the same state, does not alter run time, flags, position or inventory | `repeated views do not alter run time, flags, position or inventory` |
| The result view model carries the real elapsed time string and a single restart action | `result view carries the elapsed time and one restart action` |
| A second render of an unchanged view performs zero writes | `a second render of an unchanged view performs zero writes` |
| At 1280×720 the marker label must not cover the resource group | `marker label stays off the resource group at 1280x720` |
| At 390px wide with a desktop pointer the run clock must not cover the key hints | `run clock does not overlap key hints at 390px desktop width` |
| The HUD result builds one Restart control (the menu control is a separate pause-menu button, hidden while `body.result-open`) | `the exercise result builds one restart control` |

Additional check, not in the mandate: `repair tool displays energy and the real rejection`. A real missed repair shot displays `ENERGY` and `No target`.

The 107 tests that already existed were not edited. The suite is now 118 tests.

## npm test

```

> long-feud-movement-demo@0.1.0 test
> node --test tests/*.test.mjs

(node:96353) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
TAP version 13
# (node:96354) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: ski sound requires ground contact and held ski; wind remains audible in flight
ok 1 - ski sound requires ground contact and held ski; wind remains audible in flight
  ---
  duration_ms: 0.954541
  type: 'test'
  ...
# Subtest: ground contact mix follows tangent speed, while vertical falling contributes to wind
ok 2 - ground contact mix follows tangent speed, while vertical falling contributes to wind
  ---
  duration_ms: 0.156292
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
  duration_ms: 2.982625
  type: 'test'
  ...
# Subtest: landing responds to incoming normal velocity and ignores tangential travel
ok 5 - landing responds to incoming normal velocity and ignores tangential travel
  ---
  duration_ms: 0.221166
  type: 'test'
  ...
# (node:96355) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: bay solid blocks walking: every suit stops at the side wall and never ends inside it
ok 6 - bay solid blocks walking: every suit stops at the side wall and never ends inside it
  ---
  duration_ms: 12.763833
  type: 'test'
  ...
# Subtest: bay roof supports a player: landing rests at roof height and walking off falls
ok 7 - bay roof supports a player: landing rests at roof height and walking off falls
  ---
  duration_ms: 2.779
  type: 'test'
  ...
# Subtest: capsules fit the service volume at every corner and the centre of both bays
ok 8 - capsules fit the service volume at every corner and the centre of both bays
  ---
  duration_ms: 0.388791
  type: 'test'
  ...
# Subtest: through lane clear: no solid intersects abs(z) <= 10 within 60 m of either base
ok 9 - through lane clear: no solid intersects abs(z) <= 10 within 60 m of either base
  ---
  duration_ms: 0.192209
  type: 'test'
  ...
# Subtest: projectile vs solid: disc, chaingun, grenade and mortar stop at a bay wall with no 425 m/s tunnel
ok 10 - projectile vs solid: disc, chaingun, grenade and mortar stop at a bay wall with no 425 m/s tunnel
  ---
  duration_ms: 29.011833
  type: 'test'
  ...
# Subtest: wall blocks blast: a bay wall stops damage and impulse that the same offset deals in the open
ok 11 - wall blocks blast: a bay wall stops damage and impulse that the same offset deals in the open
  ---
  duration_ms: 2.603417
  type: 'test'
  ...
# (node:96356) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: disc jump spends one disc and health and leaves the ground without jump or jet
ok 12 - disc jump spends one disc and health and leaves the ground without jump or jet
  ---
  duration_ms: 47.180625
  type: 'test'
  ...
# Subtest: closer exposed blast deals strictly more damage and impulse than a farther one
ok 13 - closer exposed blast deals strictly more damage and impulse than a farther one
  ---
  duration_ms: 2.886917
  type: 'test'
  ...
# Subtest: medium and heavy blast impulse is the light impulse divided by suit mass
ok 14 - medium and heavy blast impulse is the light impulse divided by suit mass
  ---
  duration_ms: 0.939708
  type: 'test'
  ...
# Subtest: blast launch survives ski-off walking and landing still stops
ok 15 - blast launch survives ski-off walking and landing still stops
  ---
  duration_ms: 1.864375
  type: 'test'
  ...
# Subtest: terrain between a blast and the player blocks damage and impulse
ok 16 - terrain between a blast and the player blocks damage and impulse
  ---
  duration_ms: 0.385958
  type: 'test'
  ...
# Subtest: one explosion applies one damage event per target
ok 17 - one explosion applies one damage event per target
  ---
  duration_ms: 4.196667
  type: 'test'
  ...
# Subtest: disc speed, inheritance, expiry, cooldown and empty ammo follow the launcher
ok 18 - disc speed, inheritance, expiry, cooldown and empty ammo follow the launcher
  ---
  duration_ms: 35.430875
  type: 'test'
  ...
# Subtest: a disc cannot pass through terrain or a practice target between ticks
ok 19 - a disc cannot pass through terrain or a practice target between ticks
  ---
  duration_ms: 0.428792
  type: 'test'
  ...
# Subtest: default jet drain, recharge and trajectory match the normalised energy pool
ok 20 - default jet drain, recharge and trajectory match the normalised energy pool
  ---
  duration_ms: 8.511167
  type: 'test'
  ...
# Subtest: medkit heals once, stops on damage, and does not overheal
ok 21 - medkit heals once, stops on damage, and does not overheal
  ---
  duration_ms: 6.577208
  type: 'test'
  ...
# Subtest: a lethal self-blast fails the attempt once and reset clears combat state
ok 22 - a lethal self-blast fails the attempt once and reset clears combat state
  ---
  duration_ms: 1.787333
  type: 'test'
  ...
# Subtest: render cadence does not change the combat simulation
ok 23 - render cadence does not change the combat simulation
  ---
  duration_ms: 22.640666
  type: 'test'
  ...
# (node:96357) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: exercise remains ready on the home pad and starts on departure
ok 24 - exercise remains ready on the home pad and starts on departure
  ---
  duration_ms: 1.301291
  type: 'test'
  ...
# Subtest: passing high above the enemy or home standard does not collect or capture
ok 25 - passing high above the enemy or home standard does not collect or capture
  ---
  duration_ms: 0.153667
  type: 'test'
  ...
# Subtest: swept proximity collects the enemy standard even with endpoints outside its radius
ok 26 - swept proximity collects the enemy standard even with endpoints outside its radius
  ---
  duration_ms: 0.139542
  type: 'test'
  ...
# Subtest: swept return captures once and freezes the completion timer
ok 27 - swept return captures once and freezes the completion timer
  ---
  duration_ms: 0.13375
  type: 'test'
  ...
# Subtest: reset clears a completed attempt, projectiles, hits, and target cooldowns
ok 28 - reset clears a completed attempt, projectiles, hits, and target cooldowns
  ---
  duration_ms: 0.447292
  type: 'test'
  ...
# Subtest: a fired projectile hits a visible nearby target and starts its respawn timer
ok 29 - a fired projectile hits a visible nearby target and starts its respawn timer
  ---
  duration_ms: 31.43825
  type: 'test'
  ...
# Subtest: projectiles expire after their maximum lifetime
ok 30 - projectiles expire after their maximum lifetime
  ---
  duration_ms: 6.478041
  type: 'test'
  ...
# (node:96358) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: loadout capacities: each suit accepts exactly 3/5/4 held items and rejects one more
ok 31 - loadout capacities: each suit accepts exactly 3/5/4 held items and rejects one more
  ---
  duration_ms: 0.88
  type: 'test'
  ...
# Subtest: loadout legality: mortar, shield, duplicates and the default presets
ok 32 - loadout legality: mortar, shield, duplicates and the default presets
  ---
  duration_ms: 1.273292
  type: 'test'
  ...
# Subtest: ammo pools exist only for equipped items and match suit capacities
ok 33 - ammo pools exist only for equipped items and match suit capacities
  ---
  duration_ms: 0.775334
  type: 'test'
  ...
# (node:96359) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: mesh triangles and collision samples agree at barycentric interior points
ok 34 - mesh triangles and collision samples agree at barycentric interior points
  ---
  duration_ms: 18.536791
  type: 'test'
  ...
# Subtest: flat skiing creates no motion without input and dissipates existing motion slowly
ok 35 - flat skiing creates no motion without input and dissipates existing motion slowly
  ---
  duration_ms: 4.141417
  type: 'test'
  ...
# Subtest: downhill skiing accelerates with jets off, without a ski-button boost
ok 36 - downhill skiing accelerates with jets off, without a ski-button boost
  ---
  duration_ms: 3.624208
  type: 'test'
  ...
# Subtest: releasing ski while grounded stops high-speed travel immediately without input
ok 37 - releasing ski while grounded stops high-speed travel immediately without input
  ---
  duration_ms: 2.603125
  type: 'test'
  ...
# Subtest: grounded ski-to-walk obeys a new direction and suit speed without residual lateral drift
ok 38 - grounded ski-to-walk obeys a new direction and suit speed without residual lateral drift
  ---
  duration_ms: 0.211167
  type: 'test'
  ...
# Subtest: grounded walking preserves analog magnitude and has no diagonal speed bonus
ok 39 - grounded walking preserves analog magnitude and has no diagonal speed bonus
  ---
  duration_ms: 0.193792
  type: 'test'
  ...
# Subtest: releasing ski holds the boots still on an inclined surface
ok 40 - releasing ski holds the boots still on an inclined surface
  ---
  duration_ms: 4.247334
  type: 'test'
  ...
# Subtest: high-speed landing applies walking control on the contact substep
ok 41 - high-speed landing applies walking control on the contact substep
  ---
  duration_ms: 0.358
  type: 'test'
  ...
# Subtest: releasing ski in flight preserves momentum until genuine ground contact
ok 42 - releasing ski in flight preserves momentum until genuine ground contact
  ---
  duration_ms: 1.469542
  type: 'test'
  ...
# Subtest: walking can jump with ski released and keeps its takeoff momentum
ok 43 - walking can jump with ski released and keeps its takeoff momentum
  ---
  duration_ms: 0.61325
  type: 'test'
  ...
# Subtest: all armour presets can lift off and exhibit distinct lateral thrust
ok 44 - all armour presets can lift off and exhibit distinct lateral thrust
  ---
  duration_ms: 1.675
  type: 'test'
  ...
# Subtest: empty held jets stay empty; releasing allows bounded recharge
ok 45 - empty held jets stay empty; releasing allows bounded recharge
  ---
  duration_ms: 5.274792
  type: 'test'
  ...
# Subtest: jump separates from ground and is not snapped down during ascent
ok 46 - jump separates from ground and is not snapped down during ascent
  ---
  duration_ms: 0.258292
  type: 'test'
  ...
# Subtest: airborne momentum persists, and axes have correct camera yaw and no diagonal bonus
ok 47 - airborne momentum persists, and axes have correct camera yaw and no diagonal bonus
  ---
  duration_ms: 1.211958
  type: 'test'
  ...
# Subtest: render cadence does not alter a fixed-step simulation
ok 48 - render cadence does not alter a fixed-step simulation
  ---
  duration_ms: 2.795583
  type: 'test'
  ...
# Subtest: high-speed and varied-input trajectories stay finite and above terrain
ok 49 - high-speed and varied-input trajectories stay finite and above terrain
  ---
  duration_ms: 6.510041
  type: 'test'
  ...
# Subtest: blast-free movement is numerically identical to the pre-combat controller
ok 50 - blast-free movement is numerically identical to the pre-combat controller
  ---
  duration_ms: 35.757958
  type: 'test'
  ...
# Subtest: invalid state recovers to a safe spawn without throwing
ok 51 - invalid state recovers to a safe spawn without throwing
  ---
  duration_ms: 0.139084
  type: 'test'
  ...
# (node:96360) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: terminal LOS: inside the service volume with a clear view is eligible; a solid between eye and terminal face denies with the LOS reason
ok 52 - terminal LOS: inside the service volume with a clear view is eligible; a solid between eye and terminal face denies with the LOS reason
  ---
  duration_ms: 5.423791
  type: 'test'
  ...
# Subtest: denial reasons: overflight, over speed limit, enemy-owned, within 3 s of damage, and busy each deny with their own reason code and grant nothing
ok 53 - denial reasons: overflight, over speed limit, enemy-owned, within 3 s of damage, and busy each deny with their own reason code and grant nothing
  ---
  duration_ms: 20.773875
  type: 'test'
  ...
# Subtest: HP service rate: 20/30/40 HP/s by suit over 1 s, never above max, nothing granted on entry or exit ticks beyond the rate
ok 54 - HP service rate: 20/30/40 HP/s by suit over 1 s, never above max, nothing granted on entry or exit ticks beyond the rate
  ---
  duration_ms: 19.342958
  type: 'test'
  ...
# Subtest: ammo and medkit service: pools refill to capacity at the specified rate and stop; a used medkit is restored after 1 s of service
ok 55 - ammo and medkit service: pools refill to capacity at the specified rate and stop; a used medkit is restored after 1 s of service
  ---
  duration_ms: 7.49325
  type: 'test'
  ...
# Subtest: refit commit timing: commits on exactly the 42nd consecutive valid tick at 30/60/144 Hz stepping; a render frame with zero ticks neither loses nor duplicates the request
ok 56 - refit commit timing: commits on exactly the 42nd consecutive valid tick at 30/60/144 Hz stepping; a render frame with zero ticks neither loses nor duplicates the request
  ---
  duration_ms: 3.448209
  type: 'test'
  ...
# Subtest: refit cancellation: damage, death, leaving the volume, or station destruction on the completion tick leaves suit, slots, ammo, HP and energy untouched
ok 57 - refit cancellation: damage, death, leaving the volume, or station destruction on the completion tick leaves suit, slots, ammo, HP and energy untouched
  ---
  duration_ms: 3.58825
  type: 'test'
  ...
# Subtest: refit preserves the run: position, velocity, carried flag, elapsed time and score are identical before and after a successful mid-run refit; capture still happens exactly once afterwards
ok 58 - refit preserves the run: position, velocity, carried flag, elapsed time and score are identical before and after a successful mid-run refit; capture still happens exactly once afterwards
  ---
  duration_ms: 1.574875
  type: 'test'
  ...
# Subtest: refit creates nothing: repeated refits, re-applying the equipped preset, and swapping to and from a preset never increase HP, energy, ammunition or medkits and never clear a weapon cooldown
ok 59 - refit creates nothing: repeated refits, re-applying the equipped preset, and swapping to and from a preset never increase HP, energy, ammunition or medkits and never clear a weapon cooldown
  ---
  duration_ms: 4.4725
  type: 'test'
  ...
# Subtest: refit rejection: an illegal preset and an obstructed new capsule both reject and preserve all live equipment
ok 60 - refit rejection: an illegal preset and an obstructed new capsule both reject and preserve all live equipment
  ---
  duration_ms: 2.361166
  type: 'test'
  ...
# Subtest: absolute HP on refit: a medium at 78 HP refitting to heavy has 78 HP of 200; a heavy at 180 refitting to light has 100
ok 61 - absolute HP on refit: a medium at 78 HP refitting to heavy has 78 HP of 200; a heavy at 180 refitting to light has 100
  ---
  duration_ms: 2.769916
  type: 'test'
  ...
# Subtest: automatic mode: off by default; when on, one attempt per visit, waits for validity, uses the same validation
ok 62 - automatic mode: off by default; when on, one attempt per visit, waits for validity, uses the same validation
  ---
  duration_ms: 10.567625
  type: 'test'
  ...
# Subtest: station destruction and wreck: hostile damage to 0 emits exactly one destruction event; the wreck stays solid and gives no service
ok 63 - station destruction and wreck: hostile damage to 0 emits exactly one destruction event; the wreck stays solid and gives no service
  ---
  duration_ms: 1.168042
  type: 'test'
  ...
# Subtest: repair and hysteresis: repairing a wreck to 150 HP re-enables it; damage to 149 keeps it functional; repair never exceeds 600
ok 64 - repair and hysteresis: repairing a wreck to 150 HP re-enables it; damage to 149 keeps it functional; repair never exceeds 600
  ---
  duration_ms: 0.165208
  type: 'test'
  ...
# Subtest: same-tick claim: two actors entering on the same tick yield one deterministic claimant and one busy; cancelling releases the claim
ok 65 - same-tick claim: two actors entering on the same tick yield one deterministic claimant and one busy; cancelling releases the claim
  ---
  duration_ms: 0.229292
  type: 'test'
  ...
# Subtest: repair drill: starts medium beside a disabled station, records no flag time, and completes when the station is re-enabled
ok 66 - repair drill: starts medium beside a disabled station, records no flag time, and completes when the station is re-enabled
  ---
  duration_ms: 28.147791
  type: 'test'
  ...
# Subtest: spawn start: initial home-bay preparation keeps phase 'ready'; leaving the staging union starts the clock exactly once
ok 67 - spawn start: initial home-bay preparation keeps phase 'ready'; leaving the staging union starts the clock exactly once
  ---
  duration_ms: 0.365625
  type: 'test'
  ...
# Subtest: render cadence: 30/60/144 Hz with a scripted visit, refit, repair and service gives identical results
ok 68 - render cadence: 30/60/144 Hz with a scripted visit, refit, repair and service gives identical results
  ---
  duration_ms: 5.903625
  type: 'test'
  ...
# (node:96361) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: repair tool rules: energy is spent only on a damaged friendly structure in range with LOS
ok 69 - repair tool rules: energy is spent only on a damaged friendly structure in range with LOS
  ---
  duration_ms: 3.412167
  type: 'test'
  ...
# Subtest: medical tool rules: a second friendly actor is healed, never self, a wall, a corpse, or past maximum
ok 70 - medical tool rules: a second friendly actor is healed, never self, a wall, a corpse, or past maximum
  ---
  duration_ms: 1.088125
  type: 'test'
  ...
# (node:96362) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: event ids are stable, unique and assigned once
ok 71 - event ids are stable, unique and assigned once
  ---
  duration_ms: 7.440666
  type: 'test'
  ...
# Subtest: two same-type events in one tick get distinct ids
ok 72 - two same-type events in one tick get distinct ids
  ---
  duration_ms: 0.264375
  type: 'test'
  ...
# Subtest: ingesting the same batch twice yields no second cue
ok 73 - ingesting the same batch twice yields no second cue
  ---
  duration_ms: 0.390375
  type: 'test'
  ...
# Subtest: multiple ticks in one frame are consumed in order
ok 74 - multiple ticks in one frame are consumed in order
  ---
  duration_ms: 0.289709
  type: 'test'
  ...
# Subtest: a render frame with zero ticks mints no events
ok 75 - a render frame with zero ticks mints no events
  ---
  duration_ms: 0.4675
  type: 'test'
  ...
# Subtest: restart with reused tick numbers does not collide or resurrect events
ok 76 - restart with reused tick numbers does not collide or resurrect events
  ---
  duration_ms: 0.244792
  type: 'test'
  ...
# Subtest: target destruction is emitted once for the real transition
ok 77 - target destruction is emitted once for the real transition
  ---
  duration_ms: 43.189541
  type: 'test'
  ...
# Subtest: the event queue keeps only the newest events up to its bound
ok 78 - the event queue keeps only the newest events up to its bound
  ---
  duration_ms: 6.096875
  type: 'test'
  ...
# (node:96363) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: a second render of an unchanged view performs zero writes
ok 79 - a second render of an unchanged view performs zero writes
  ---
  duration_ms: 5.6065
  type: 'test'
  ...
# Subtest: the exercise result builds one restart control
ok 80 - the exercise result builds one restart control
  ---
  duration_ms: 0.600084
  type: 'test'
  ...
# Subtest: marker label stays off the resource group at 1280x720
ok 81 - marker label stays off the resource group at 1280x720
  ---
  duration_ms: 0.168458
  type: 'test'
  ...
# Subtest: run clock does not overlap key hints at 390px desktop width
ok 82 - run clock does not overlap key hints at 390px desktop width
  ---
  duration_ms: 0.182042
  type: 'test'
  ...
# (node:96364) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: adapter and event ingestion do not mutate a real run
ok 83 - adapter and event ingestion do not mutate a real run
  ---
  duration_ms: 43.022084
  type: 'test'
  ...
# Subtest: depart, pickup and complete set objective and carrier state
ok 84 - depart, pickup and complete set objective and carrier state
  ---
  duration_ms: 0.375958
  type: 'test'
  ...
# Subtest: lethal failure clears carrier and instruction immediately
ok 85 - lethal failure clears carrier and instruction immediately
  ---
  duration_ms: 4.48375
  type: 'test'
  ...
# Subtest: fractional positive hp is not dead or zero
ok 86 - fractional positive hp is not dead or zero
  ---
  duration_ms: 0.155208
  type: 'test'
  ...
# Subtest: unknown values stay unknown
ok 87 - unknown values stay unknown
  ---
  duration_ms: 0.1655
  type: 'test'
  ...
# Subtest: equipment view matches each default loadout
ok 88 - equipment view matches each default loadout
  ---
  duration_ms: 0.314375
  type: 'test'
  ...
# Subtest: repair and medical report selection, energy funding and rejection
ok 89 - repair and medical report selection, energy funding and rejection
  ---
  duration_ms: 0.93975
  type: 'test'
  ...
# Subtest: held jet at empty energy does not report thrust
ok 90 - held jet at empty energy does not report thrust
  ---
  duration_ms: 0.835333
  type: 'test'
  ...
# Subtest: online, roster, chat and station presentation stay disabled
ok 91 - online, roster, chat and station presentation stay disabled
  ---
  duration_ms: 0.269167
  type: 'test'
  ...
# Subtest: carrying snapshot without a pickup event still points home
ok 92 - carrying snapshot without a pickup event still points home
  ---
  duration_ms: 0.841
  type: 'test'
  ...
# Subtest: completion and failure remove the carrier instruction and freeze the final time
ok 93 - completion and failure remove the carrier instruction and freeze the final time
  ---
  duration_ms: 1.220791
  type: 'test'
  ...
# Subtest: lethal self-blast on the capture tick displays failure
ok 94 - lethal self-blast on the capture tick displays failure
  ---
  duration_ms: 0.416834
  type: 'test'
  ...
# Subtest: zero ammo, zero energy and fractional hp stay distinct
ok 95 - zero ammo, zero energy and fractional hp stay distinct
  ---
  duration_ms: 0.622958
  type: 'test'
  ...
# Subtest: repeated views do not alter run time, flags, position or inventory
ok 96 - repeated views do not alter run time, flags, position or inventory
  ---
  duration_ms: 0.168708
  type: 'test'
  ...
# Subtest: result view carries the elapsed time and one restart action
ok 97 - result view carries the elapsed time and one restart action
  ---
  duration_ms: 0.26625
  type: 'test'
  ...
# Subtest: repair tool displays energy and the real rejection
ok 98 - repair tool displays energy and the real rejection
  ---
  duration_ms: 1.013875
  type: 'test'
  ...
# (node:96365) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: slot selection: keys 1-5 select filled slots and never change suit, position, HP, energy or ammo
ok 99 - slot selection: keys 1-5 select filled slots and never change suit, position, HP, energy or ammo
  ---
  duration_ms: 2.781
  type: 'test'
  ...
# Subtest: switching cannot bypass cadence: cooldown and shot index persist across holster
ok 100 - switching cannot bypass cadence: cooldown and shot index persist across holster
  ---
  duration_ms: 52.27775
  type: 'test'
  ...
# Subtest: chaingun spin-up: no round before 0.30 s and then one round every 12 ticks
ok 101 - chaingun spin-up: no round before 0.30 s and then one round every 12 ticks
  ---
  duration_ms: 2.544958
  type: 'test'
  ...
# Subtest: chaingun spread determinism: indices 0..31 match the section 6 formula and repeat every 16
ok 102 - chaingun spread determinism: indices 0..31 match the section 6 formula and repeat every 16
  ---
  duration_ms: 0.729709
  type: 'test'
  ...
# Subtest: chaingun no tunnelling: a 425 m/s round cannot pass through a target or terrain
ok 103 - chaingun no tunnelling: a 425 m/s round cannot pass through a target or terrain
  ---
  duration_ms: 0.629708
  type: 'test'
  ...
# Subtest: chaingun inheritance: round velocity is aim direction times 425 plus shooter velocity
ok 104 - chaingun inheritance: round velocity is aim direction times 425 plus shooter velocity
  ---
  duration_ms: 0.201292
  type: 'test'
  ...
# Subtest: grenade pre-arm bounce uses the section 6 velocity and deals no damage
ok 105 - grenade pre-arm bounce uses the section 6 velocity and deals no damage
  ---
  duration_ms: 0.424541
  type: 'test'
  ...
# Subtest: grenade post-arm detonation: the first collision at or after 1.0 s detonates once
ok 106 - grenade post-arm detonation: the first collision at or after 1.0 s detonates once
  ---
  duration_ms: 0.340458
  type: 'test'
  ...
# Subtest: mortar timing and size: arms at 2.0 s with a 20 m 160 HP blast
ok 107 - mortar timing and size: arms at 2.0 s with a 20 m 160 HP blast
  ---
  duration_ms: 5.362167
  type: 'test'
  ...
# Subtest: resting arm: a shell at rest detonates on the tick its arming time arrives
ok 108 - resting arm: a shell at rest detonates on the tick its arming time arrives
  ---
  duration_ms: 0.472833
  type: 'test'
  ...
# Subtest: lifetime detonation: an airborne shell detonates once at 10 s
ok 109 - lifetime detonation: an airborne shell detonates once at 10 s
  ---
  duration_ms: 0.183125
  type: 'test'
  ...
# Subtest: grenade jump and mortar jump: self-blast damage and impulse follow suit mass
ok 110 - grenade jump and mortar jump: self-blast damage and impulse follow suit mass
  ---
  duration_ms: 0.575208
  type: 'test'
  ...
# Subtest: owner grace: a young shell misses its owner but its blast still hurts
ok 111 - owner grace: a young shell misses its owner but its blast still hurts
  ---
  duration_ms: 0.57
  type: 'test'
  ...
# Subtest: nominal range: 45-degree grenade and mortar land within 2% of the flat-ground figures
ok 112 - nominal range: 45-degree grenade and mortar land within 2% of the flat-ground figures
  ---
  duration_ms: 27.406625
  type: 'test'
  ...
# Subtest: shield diversion: hostile damage spends energy first and overflow reaches HP
ok 113 - shield diversion: hostile damage spends energy first and overflow reaches HP
  ---
  duration_ms: 0.201208
  type: 'test'
  ...
# Subtest: shield upkeep contention: shield and jets share one pool and do not oscillate at empty
ok 114 - shield upkeep contention: shield and jets share one pool and do not oscillate at empty
  ---
  duration_ms: 2.821834
  type: 'test'
  ...
# Subtest: shield self-blast bypass and lockout: own blast ignores shield and depletion locks reactivation
ok 115 - shield self-blast bypass and lockout: own blast ignores shield and depletion locks reactivation
  ---
  duration_ms: 0.87875
  type: 'test'
  ...
# Subtest: shield legality: a light suit cannot toggle the shield
ok 116 - shield legality: a light suit cannot toggle the shield
  ---
  duration_ms: 0.103292
  type: 'test'
  ...
# Subtest: repair and medical fire with no target spends nothing
ok 117 - repair and medical fire with no target spends nothing
  ---
  duration_ms: 0.559791
  type: 'test'
  ...
# Subtest: render cadence: 30/60/144 Hz with all four weapons and shield match
ok 118 - render cadence: 30/60/144 Hz with all four weapons and shield match
  ---
  duration_ms: 25.848584
  type: 'test'
  ...
1..118
# tests 118
# suites 0
# pass 118
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 282.489042
EXIT:0
```

## Standalone export

`esbuild` is not installed in this worktree. `public/standalone.html` was not regenerated and was not hand-edited.

```

> long-feud-movement-demo@0.1.0 export
> node tools/export-standalone.mjs public/standalone.html

node:internal/modules/package_json_reader:314
  throw new ERR_MODULE_NOT_FOUND(packageName, fileURLToPath(base), null);
        ^

Error [ERR_MODULE_NOT_FOUND]: Cannot find package 'esbuild' imported from /Users/llm/.peon/worktrees/longfeud-lf-ui1/tools/export-standalone.mjs
    at Object.getPackageJSONURL (node:internal/modules/package_json_reader:314:9)
    at packageResolve (node:internal/modules/esm/resolve:768:81)
    at moduleResolve (node:internal/modules/esm/resolve:855:18)
    at defaultResolve (node:internal/modules/esm/resolve:985:11)
    at #cachedDefaultResolve (node:internal/modules/esm/loader:731:20)
    at ModuleLoader.resolve (node:internal/modules/esm/loader:708:38)
    at ModuleLoader.getModuleJobForImport (node:internal/modules/esm/loader:310:38)
    at ModuleJob._link (node:internal/modules/esm/module_job:182:49) {
  code: 'ERR_MODULE_NOT_FOUND'
}

Node.js v22.22.2
EXIT:1
```

## Deviations and ambiguities

- The spec's completion line is "Restart / Review". The task requires exactly one Restart control. There is no Review control.
- The personal result uses the 28% badge feather, not the 90% menu-dialog treatment, and there is no full-screen scrim. `--hud-dialog-backing` (0.90) and `--hud-dialog-scrim` (0.12) exist and are unused.
- `#notice` stays. It is still a near-opaque toast. Replacing notification channels is UI-2.
- There is no readiness sweep. The view has cooldown seconds and not the weapon interval. The HUD shows READY, COOLDOWN, EMPTY, NO ENERGY, or the tool reason.
- The top bar and pause button stay on the screen edge, outside the 1560px core. They are menu chrome.
- `#vignette` was removed. It was a global scrim.
- The crosshair opacity was 0.8 and is now 1.
- "Self-inflicted blast" is HUD copy. `result.cause` remains `blast`.
- The clock avoidance box is 96px tall and the objective box is 72px tall. They are clearance rectangles, larger than the glyphs, so the hits line and the carrier sentence sit inside the obstacle test.
- Side-by-side layout starts at a viewport width of 668px. The CSS stacks at `max-width: 667px`. That is the same boundary. `body.hud-stacked` repeats it.
- `#hud-marker` is 168px wide with `overflow: hidden`, matching `HUD_METRICS.markerLabelWidth`. The painted label cannot leave the rectangle `placeMarker` tests. The diamond glyph is 12px. The avoidance stack counts a 16px shape, so the tested box is slightly taller than the glyph.
- A long distance string can be clipped inside that 168px box. Clipping was chosen so the label cannot spill onto the resource group.
- Completion calls `input.pause()` before `sound.update()` in the same frame. `audio.js` silences one-shots while input is inactive, so the capture cue may not be heard. `audio.js` was not edited. Failure still calls `sound.reset()`.
- Station presentation stays off. Repair and Medical show their real ENERGY resource and the adapter's rejection. There is no station prompt and no refit UI.
- Only occupied slots are drawn. An empty ammo count is the suffix " 0", not a faded slot.
- Targets destroyed is hidden at `max-width: 800px`. The "RELAY VALLEY" identity is hidden at `max-width: 720px`.
- No web font was added. The HUD uses the system sans stack. The page root still lists Inter and does not load it.
- `placeMarker` was checked with rectangle tests. The Three.js projection in `projectMarker` was not executed.

## Elements removed from index.html

- `#vignette`
- `#objective`, including the FIELD EXERCISE eyebrow, `#objective-title` and `#objective-distance`
- `#objective-marker`, including `.marker-diamond` and `#marker-label`
- `#telemetry`, including `#speed`, `#motion-state`, `.vitals`, `#hp-value`, `#hp-track`, `#hp-bar`, `#energy-value`, `#energy-track`, `#energy-bar`, `#shield-state`, `#weapon-label`, `#weapon-ammo`, `#medkit-count`, `#medkit-progress`, `#slot-strip`, `#suit-label` and `#pack-label`
- `#run-stats`, including `#run-time` and `#hit-count`

Kept: `#topbar`, `#pause-button`, `#crosshair`, `#spread-cone`, `#hit-flash`, `#notice`, `#desktop-hint`, `#touch-controls` (`#touch-cycle`, `#touch-shield` and the rest), the menu, the suit picker, the sound toggle, `#failure`, and `window.longFeudDiagnostics` in `main.js`.

Added: `#hud`, and `#suit-note` ("Choosing a suit starts a fresh exercise.").

## Not verified in a browser

No browser was opened. The overlap defects were checked as rectangles, not as a painted page. Also unobserved: the feather, the 12% selected tint, text over the valley, touch controls, pointer lock, the suit picker, the sound toggle, diagnostics, the camera projection, the capture cue, the WebGL scene, the crosshair, `#notice` and the hit flash. Whether the suit-lost screen shows only `#hud-restart` was reasoned from `body.result-open #menu { display: none }` and from `openResult` hiding `#restart-button`. It was not looked at.

## Left undone

- UI-2 notification channels, UI-3 menus and the backing slider, and any station interface. Out of scope.
- Regenerating `public/standalone.html`. Blocked on `esbuild`, which is not installed. No package was installed and no network was used.
- A browser pass.

## Git commit

`git commit` failed. The sandbox refused the index lock. The implementation, the tests, the notes and this report are plain files in the worktree. Nothing was retried. No new `.git` directory, no remote and no push.

```
fatal: Unable to create '/Users/llm/projects/longfeud/.git/worktrees/longfeud-lf-ui1/index.lock': Operation not permitted
```

The command exited 128. The foreman can commit.

## Open questions

- Should the completion frame leave input active until `sound.update()` has played the capture cue? UI-1 did not change `audio.js`.
- The spec says "Restart / Review" and the task says one Restart. The task won. Review was not added.
