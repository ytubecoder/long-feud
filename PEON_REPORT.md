# PEON_REPORT — UI-2 Route notifications and accepted feedback

Branch `peon/lf-ui2`. UI-2 only. UI-3 (menus, preferences, settings) and station presentation were not started. No gameplay module was edited.

## Files changed and why

- `public/ui/events.js` — Presentation clock, live channel rows, copy, lifetimes, hysteresis, pickup suppression, hit-flash flag, and `presentNotice`. History queues and their bounds are unchanged.
- `public/ui/hud.js` — Draws `#hud-objective-note`, `#hud-local-results` and `#hud-refusal` from `frame.notifications`. Layout model places those boxes at their two-line maximum and keeps them off the instruments and the 96×96 crosshair.
- `public/main.js` — Removes `notify()`, `#notice` and the wall-clock hit timer. One frame calls `sound.present` for objective cues and advances the pause clock by consumed simulation time.
- `public/audio.js` — `sound.event` no longer plays pickup or capture. `sound.present` is the only objective-cue owner. Existing fire, impact and movement paths are unchanged. No new asset.
- `public/index.html` — Removes `#notice`.
- `public/styles.css` — Replaces the opaque `#notice` toast with `.hud-note` badge backing. Adds the coarse `max-width: 666px` cap so touch-landscape blocks cannot stay at 304 px below 667 px.
- `tests/ui-events.test.mjs`, `tests/ui-hud.test.mjs`, `tests/audio.test.mjs` — Mandated checks. Existing assertions were not rewritten.
- `docs/hud-ui/IMPLEMENTATION_NOTES.md` — What UI-2 built, DOM ids UI-3 will hook, and the not-verified-in-a-browser list.
- `docs/HANDOFF.md` — HUD handoff now names UI-2.

## Mandated checks and test names

| Check | Test name |
| --- | --- |
| Queue overflow keeps the newest within each bound | `queue overflow keeps the newest cue in each channel bound` |
| Duplicate ids: one message and one cue | `a duplicate id produces one message and one objective cue`; `an objective cue is claimed once and muted playback shows no cue` |
| Two distinct same-type events both appear | `two distinct destructions both appear on the local-result channel` (existing `two same-type events in one tick get distinct ids` still covers one tick) |
| Pickup superseded by completion | `completion drops a same-frame pickup message and its cue`; `a pickup that already played is cleared by completion and is not played again` |
| Pause freezes lifetimes; resume expires on the remainder | `pause freezes lifetimes and resume expires on the remaining time` |
| Threshold oscillation is one transition | `oscillating around a threshold emits one HP and one energy transition` |
| Held empty fire: one edge, then the rate limit | `held empty fire refuses once on the edge and then only at the rate limit` |
| Self damage vs practice destruction | `self damage and practice destruction use different channels` |
| Medkit interrupted by fire, damage and death; early completion is not 35 HP | `firing, damage and death end medkit progress without refunding or claiming 35 HP` |
| Restart clears queues | `restart clears every queue and no old message reappears` |
| Muted audio still shows messages | `muted audio still shows every visible message`; `an objective cue is claimed once and muted playback shows no cue` |
| Notification rectangles, including 568×320 touch | `notification channels at full line count miss the instruments and the crosshair` |
| Channel DOM | `the HUD draws objective, local-result and refusal lines from the frame` |

Station events stay off the three channels in `station events and weapon cooldown stay unpresented`. Pointer-lock and position-recovered lines are covered by `a non-simulation notice is cleared with the session`.

## Where every old `notify()` message went

1. `reset()`: "{suit} suit ready. Recover the amber standard." — Dropped. It is a briefing line, not a catalogue event. The durable objective already says what to do.
2. `shot_rejected` / `not_implemented`: "That tool is not available yet." — Refusal channel, same sentence, 2 s, from the accepted event.
3. `shield_depleted`: "Shield depleted." — Refusal channel, catalogue sentence "Shield off: energy depleted", 2.5 s.
4. `pickup`: "STANDARD RECOVERED · Return to the cyan outpost." — Objective channel, catalogue sentence "You have the enemy flag", 3 s. The durable carrier line is still the snapshot text "YOU HAVE THE ENEMY FLAG · Return home".
5. `complete`: "STANDARD SECURED · {time} · Press R for another run." — Dropped as a toast. `#hud-result` already shows FLAG SECURED · RUN COMPLETE, the time and Restart. `flag-capture` still plays once.
6. `recovering`: "Position recovered. A fresh exercise is ready." — Kept. `presentNotice` puts it on the objective channel for 2.5 s after `startSession`.
7. `input.js` `onNotice`: "Mouse capture unavailable. Drag the scene to look; use E for jets." — Kept. `main.js` passes that string to the refusal channel for 2.5 s. `input.js` was not edited.

## Deviations and ambiguities

- Visible budgets are 1 objective, 2 local results, 1 refusal and 1 recovery. History bounds stay 4 / 2 / 4 / 4 / 8. The catalogue's "one visible, at most three waiting" matches the objective history bound of 4. The HUD shows only the newest visible row.
- Recovery text shares the refusal box so a fourth rectangle is not added. The catalogue treats healing as an interaction line.
- No new sounds. Critical health, low energy, refusals, healing lines and the hit flash are visual. Only `flag-pickup` and `flag-capture` are objective cues. Launcher fire, practice impact and movement loops stay on the old paths.
- `hit.shield` is history only. A second flash or sound would be new feedback. `weapon.cooldown` is readiness, not a toast.
- `bands.notice` is still the old clearance rectangle. Marker tests keep a real obstacle. The painted channels are `objectiveNote`, `localResults` and `refusal`.
- The 568×320 layout model already returned 192 px blocks. The new CSS cap stops a missing corner variable from painting the 304 px width. 667 px is outside that query.
- The hit flash is 120 ms of simulation time and freezes while paused. The old timer was 180 ms of wall time.
- On resume, a pickup is dropped if the player is no longer carrying, critical health if HP is above 30%, and low energy if energy is above 20%. The re-arm itself is not a message.
- A "Run started" row can still be visible after completion removes the pickup, until its own 2 s life ends.
- Healing-complete copy uses the synthesized delivered total, truncated to a tenth. It is not rounded up to 35.
- `esbuild` is not installed (`node_modules/esbuild` is absent). `public/standalone.html` was not regenerated and was not hand-edited.

## Commit

`git add` of the twelve allowed paths failed before a commit object was written:

```
fatal: Unable to create '/Users/llm/projects/longfeud/.git/worktrees/longfeud-lf-ui2/index.lock': Operation not permitted
```

The sandbox blocked the worktree index lock. Nothing was staged. No new `.git` directory, remote, or push was attempted. The changes and this report are plain files for the foreman to commit. Identity that was going to be used: Long Feud Agent <long-feud-agent@users.noreply.github.com> for author and committer. Message: "Route notifications through bounded HUD channels."

## Left undone

- The git commit on `peon/lf-ui2`. The sandbox blocked `index.lock`. See Commit above.
- UI-3 menus, preferences, settings and the backing slider.
- Station, refit and repair-drill presentation. Those events are stored and not shown.
- Browser verification. The list is in `docs/hud-ui/IMPLEMENTATION_NOTES.md`.
- Standalone export.
- Combat-feed and chat channels.
- A directional damage indicator.

## Verification

`npm test` from the worktree root. Exit code 0. 143 tests, 143 passed. That is the previous 126 plus 17 new tests. Existing assertions were not edited.

```

> long-feud-movement-demo@0.1.0 test
> node --test tests/*.test.mjs

(node:47471) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
TAP version 13
# (node:47472) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: ski sound requires ground contact and held ski; wind remains audible in flight
ok 1 - ski sound requires ground contact and held ski; wind remains audible in flight
  ---
  duration_ms: 0.411583
  type: 'test'
  ...
# Subtest: ground contact mix follows tangent speed, while vertical falling contributes to wind
ok 2 - ground contact mix follows tangent speed, while vertical falling contributes to wind
  ---
  duration_ms: 0.104834
  type: 'test'
  ...
# Subtest: jet audio follows actual thrust, independent of speed or stored energy
ok 3 - jet audio follows actual thrust, independent of speed or stored energy
  ---
  duration_ms: 0.055291
  type: 'test'
  ...
# Subtest: paused state is silent and movement layers remain bounded at exceptional speeds
ok 4 - paused state is silent and movement layers remain bounded at exceptional speeds
  ---
  duration_ms: 0.364958
  type: 'test'
  ...
# Subtest: landing responds to incoming normal velocity and ignores tangential travel
ok 5 - landing responds to incoming normal velocity and ignores tangential travel
  ---
  duration_ms: 0.169625
  type: 'test'
  ...
# Subtest: an objective cue is claimed once and muted playback shows no cue
ok 6 - an objective cue is claimed once and muted playback shows no cue
  ---
  duration_ms: 0.656166
  type: 'test'
  ...
# (node:47473) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: bay solid blocks walking: every suit stops at the side wall and never ends inside it
ok 7 - bay solid blocks walking: every suit stops at the side wall and never ends inside it
  ---
  duration_ms: 12.720708
  type: 'test'
  ...
# Subtest: bay roof supports a player: landing rests at roof height and walking off falls
ok 8 - bay roof supports a player: landing rests at roof height and walking off falls
  ---
  duration_ms: 4.078959
  type: 'test'
  ...
# Subtest: capsules fit the service volume at every corner and the centre of both bays
ok 9 - capsules fit the service volume at every corner and the centre of both bays
  ---
  duration_ms: 0.362166
  type: 'test'
  ...
# Subtest: through lane clear: no solid intersects abs(z) <= 10 within 60 m of either base
ok 10 - through lane clear: no solid intersects abs(z) <= 10 within 60 m of either base
  ---
  duration_ms: 0.197542
  type: 'test'
  ...
# Subtest: projectile vs solid: disc, chaingun, grenade and mortar stop at a bay wall with no 425 m/s tunnel
ok 11 - projectile vs solid: disc, chaingun, grenade and mortar stop at a bay wall with no 425 m/s tunnel
  ---
  duration_ms: 48.846416
  type: 'test'
  ...
# Subtest: wall blocks blast: a bay wall stops damage and impulse that the same offset deals in the open
ok 12 - wall blocks blast: a bay wall stops damage and impulse that the same offset deals in the open
  ---
  duration_ms: 1.365541
  type: 'test'
  ...
# (node:47474) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: disc jump spends one disc and health and leaves the ground without jump or jet
ok 13 - disc jump spends one disc and health and leaves the ground without jump or jet
  ---
  duration_ms: 40.922166
  type: 'test'
  ...
# Subtest: closer exposed blast deals strictly more damage and impulse than a farther one
ok 14 - closer exposed blast deals strictly more damage and impulse than a farther one
  ---
  duration_ms: 2.83675
  type: 'test'
  ...
# Subtest: medium and heavy blast impulse is the light impulse divided by suit mass
ok 15 - medium and heavy blast impulse is the light impulse divided by suit mass
  ---
  duration_ms: 1.292875
  type: 'test'
  ...
# Subtest: blast launch survives ski-off walking and landing still stops
ok 16 - blast launch survives ski-off walking and landing still stops
  ---
  duration_ms: 0.314833
  type: 'test'
  ...
# Subtest: terrain between a blast and the player blocks damage and impulse
ok 17 - terrain between a blast and the player blocks damage and impulse
  ---
  duration_ms: 0.675291
  type: 'test'
  ...
# Subtest: one explosion applies one damage event per target
ok 18 - one explosion applies one damage event per target
  ---
  duration_ms: 1.044959
  type: 'test'
  ...
# Subtest: disc speed, inheritance, expiry, cooldown and empty ammo follow the launcher
ok 19 - disc speed, inheritance, expiry, cooldown and empty ammo follow the launcher
  ---
  duration_ms: 31.580916
  type: 'test'
  ...
# Subtest: a disc cannot pass through terrain or a practice target between ticks
ok 20 - a disc cannot pass through terrain or a practice target between ticks
  ---
  duration_ms: 0.401708
  type: 'test'
  ...
# Subtest: default jet drain, recharge and trajectory match the normalised energy pool
ok 21 - default jet drain, recharge and trajectory match the normalised energy pool
  ---
  duration_ms: 7.699125
  type: 'test'
  ...
# Subtest: medkit heals once, stops on damage, and does not overheal
ok 22 - medkit heals once, stops on damage, and does not overheal
  ---
  duration_ms: 4.57575
  type: 'test'
  ...
# Subtest: a lethal self-blast fails the attempt once and reset clears combat state
ok 23 - a lethal self-blast fails the attempt once and reset clears combat state
  ---
  duration_ms: 0.923958
  type: 'test'
  ...
# Subtest: render cadence does not change the combat simulation
ok 24 - render cadence does not change the combat simulation
  ---
  duration_ms: 29.774667
  type: 'test'
  ...
# (node:47475) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: exercise remains ready on the home pad and starts on departure
ok 25 - exercise remains ready on the home pad and starts on departure
  ---
  duration_ms: 1.24175
  type: 'test'
  ...
# Subtest: passing high above the enemy or home standard does not collect or capture
ok 26 - passing high above the enemy or home standard does not collect or capture
  ---
  duration_ms: 0.151
  type: 'test'
  ...
# Subtest: swept proximity collects the enemy standard even with endpoints outside its radius
ok 27 - swept proximity collects the enemy standard even with endpoints outside its radius
  ---
  duration_ms: 0.141375
  type: 'test'
  ...
# Subtest: swept return captures once and freezes the completion timer
ok 28 - swept return captures once and freezes the completion timer
  ---
  duration_ms: 0.135083
  type: 'test'
  ...
# Subtest: reset clears a completed attempt, projectiles, hits, and target cooldowns
ok 29 - reset clears a completed attempt, projectiles, hits, and target cooldowns
  ---
  duration_ms: 0.687333
  type: 'test'
  ...
# Subtest: a fired projectile hits a visible nearby target and starts its respawn timer
ok 30 - a fired projectile hits a visible nearby target and starts its respawn timer
  ---
  duration_ms: 27.824333
  type: 'test'
  ...
# Subtest: projectiles expire after their maximum lifetime
ok 31 - projectiles expire after their maximum lifetime
  ---
  duration_ms: 0.37775
  type: 'test'
  ...
# (node:47476) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: loadout capacities: each suit accepts exactly 3/5/4 held items and rejects one more
ok 32 - loadout capacities: each suit accepts exactly 3/5/4 held items and rejects one more
  ---
  duration_ms: 0.430834
  type: 'test'
  ...
# Subtest: loadout legality: mortar, shield, duplicates and the default presets
ok 33 - loadout legality: mortar, shield, duplicates and the default presets
  ---
  duration_ms: 1.045875
  type: 'test'
  ...
# Subtest: ammo pools exist only for equipped items and match suit capacities
ok 34 - ammo pools exist only for equipped items and match suit capacities
  ---
  duration_ms: 0.420792
  type: 'test'
  ...
# (node:47477) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: mesh triangles and collision samples agree at barycentric interior points
ok 35 - mesh triangles and collision samples agree at barycentric interior points
  ---
  duration_ms: 23.767791
  type: 'test'
  ...
# Subtest: flat skiing creates no motion without input and dissipates existing motion slowly
ok 36 - flat skiing creates no motion without input and dissipates existing motion slowly
  ---
  duration_ms: 6.025458
  type: 'test'
  ...
# Subtest: downhill skiing accelerates with jets off, without a ski-button boost
ok 37 - downhill skiing accelerates with jets off, without a ski-button boost
  ---
  duration_ms: 1.979292
  type: 'test'
  ...
# Subtest: releasing ski while grounded stops high-speed travel immediately without input
ok 38 - releasing ski while grounded stops high-speed travel immediately without input
  ---
  duration_ms: 3.760459
  type: 'test'
  ...
# Subtest: grounded ski-to-walk obeys a new direction and suit speed without residual lateral drift
ok 39 - grounded ski-to-walk obeys a new direction and suit speed without residual lateral drift
  ---
  duration_ms: 0.449958
  type: 'test'
  ...
# Subtest: grounded walking preserves analog magnitude and has no diagonal speed bonus
ok 40 - grounded walking preserves analog magnitude and has no diagonal speed bonus
  ---
  duration_ms: 0.395292
  type: 'test'
  ...
# Subtest: releasing ski holds the boots still on an inclined surface
ok 41 - releasing ski holds the boots still on an inclined surface
  ---
  duration_ms: 5.329667
  type: 'test'
  ...
# Subtest: high-speed landing applies walking control on the contact substep
ok 42 - high-speed landing applies walking control on the contact substep
  ---
  duration_ms: 0.172875
  type: 'test'
  ...
# Subtest: releasing ski in flight preserves momentum until genuine ground contact
ok 43 - releasing ski in flight preserves momentum until genuine ground contact
  ---
  duration_ms: 0.634167
  type: 'test'
  ...
# Subtest: walking can jump with ski released and keeps its takeoff momentum
ok 44 - walking can jump with ski released and keeps its takeoff momentum
  ---
  duration_ms: 0.30125
  type: 'test'
  ...
# Subtest: all armour presets can lift off and exhibit distinct lateral thrust
ok 45 - all armour presets can lift off and exhibit distinct lateral thrust
  ---
  duration_ms: 1.005333
  type: 'test'
  ...
# Subtest: empty held jets stay empty; releasing allows bounded recharge
ok 46 - empty held jets stay empty; releasing allows bounded recharge
  ---
  duration_ms: 8.665667
  type: 'test'
  ...
# Subtest: jump separates from ground and is not snapped down during ascent
ok 47 - jump separates from ground and is not snapped down during ascent
  ---
  duration_ms: 0.124667
  type: 'test'
  ...
# Subtest: airborne momentum persists, and axes have correct camera yaw and no diagonal bonus
ok 48 - airborne momentum persists, and axes have correct camera yaw and no diagonal bonus
  ---
  duration_ms: 1.071583
  type: 'test'
  ...
# Subtest: render cadence does not alter a fixed-step simulation
ok 49 - render cadence does not alter a fixed-step simulation
  ---
  duration_ms: 4.103834
  type: 'test'
  ...
# Subtest: high-speed and varied-input trajectories stay finite and above terrain
ok 50 - high-speed and varied-input trajectories stay finite and above terrain
  ---
  duration_ms: 8.751708
  type: 'test'
  ...
# Subtest: blast-free movement is numerically identical to the pre-combat controller
ok 51 - blast-free movement is numerically identical to the pre-combat controller
  ---
  duration_ms: 38.369708
  type: 'test'
  ...
# Subtest: invalid state recovers to a safe spawn without throwing
ok 52 - invalid state recovers to a safe spawn without throwing
  ---
  duration_ms: 0.231416
  type: 'test'
  ...
# (node:47478) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: terminal LOS: inside the service volume with a clear view is eligible; a solid between eye and terminal face denies with the LOS reason
ok 53 - terminal LOS: inside the service volume with a clear view is eligible; a solid between eye and terminal face denies with the LOS reason
  ---
  duration_ms: 2.4085
  type: 'test'
  ...
# Subtest: denial reasons: overflight, over speed limit, enemy-owned, within 3 s of damage, and busy each deny with their own reason code and grant nothing
ok 54 - denial reasons: overflight, over speed limit, enemy-owned, within 3 s of damage, and busy each deny with their own reason code and grant nothing
  ---
  duration_ms: 18.197042
  type: 'test'
  ...
# Subtest: HP service rate: 20/30/40 HP/s by suit over 1 s, never above max, nothing granted on entry or exit ticks beyond the rate
ok 55 - HP service rate: 20/30/40 HP/s by suit over 1 s, never above max, nothing granted on entry or exit ticks beyond the rate
  ---
  duration_ms: 18.781666
  type: 'test'
  ...
# Subtest: ammo and medkit service: pools refill to capacity at the specified rate and stop; a used medkit is restored after 1 s of service
ok 56 - ammo and medkit service: pools refill to capacity at the specified rate and stop; a used medkit is restored after 1 s of service
  ---
  duration_ms: 5.862209
  type: 'test'
  ...
# Subtest: refit commit timing: commits on exactly the 42nd consecutive valid tick at 30/60/144 Hz stepping; a render frame with zero ticks neither loses nor duplicates the request
ok 57 - refit commit timing: commits on exactly the 42nd consecutive valid tick at 30/60/144 Hz stepping; a render frame with zero ticks neither loses nor duplicates the request
  ---
  duration_ms: 2.553541
  type: 'test'
  ...
# Subtest: refit cancellation: damage, death, leaving the volume, or station destruction on the completion tick leaves suit, slots, ammo, HP and energy untouched
ok 58 - refit cancellation: damage, death, leaving the volume, or station destruction on the completion tick leaves suit, slots, ammo, HP and energy untouched
  ---
  duration_ms: 3.887417
  type: 'test'
  ...
# Subtest: refit preserves the run: position, velocity, carried flag, elapsed time and score are identical before and after a successful mid-run refit; capture still happens exactly once afterwards
ok 59 - refit preserves the run: position, velocity, carried flag, elapsed time and score are identical before and after a successful mid-run refit; capture still happens exactly once afterwards
  ---
  duration_ms: 0.533958
  type: 'test'
  ...
# Subtest: refit creates nothing: repeated refits, re-applying the equipped preset, and swapping to and from a preset never increase HP, energy, ammunition or medkits and never clear a weapon cooldown
ok 60 - refit creates nothing: repeated refits, re-applying the equipped preset, and swapping to and from a preset never increase HP, energy, ammunition or medkits and never clear a weapon cooldown
  ---
  duration_ms: 4.151834
  type: 'test'
  ...
# Subtest: refit rejection: an illegal preset and an obstructed new capsule both reject and preserve all live equipment
ok 61 - refit rejection: an illegal preset and an obstructed new capsule both reject and preserve all live equipment
  ---
  duration_ms: 5.901833
  type: 'test'
  ...
# Subtest: absolute HP on refit: a medium at 78 HP refitting to heavy has 78 HP of 200; a heavy at 180 refitting to light has 100
ok 62 - absolute HP on refit: a medium at 78 HP refitting to heavy has 78 HP of 200; a heavy at 180 refitting to light has 100
  ---
  duration_ms: 6.535375
  type: 'test'
  ...
# Subtest: automatic mode: off by default; when on, one attempt per visit, waits for validity, uses the same validation
ok 63 - automatic mode: off by default; when on, one attempt per visit, waits for validity, uses the same validation
  ---
  duration_ms: 17.892291
  type: 'test'
  ...
# Subtest: station destruction and wreck: hostile damage to 0 emits exactly one destruction event; the wreck stays solid and gives no service
ok 64 - station destruction and wreck: hostile damage to 0 emits exactly one destruction event; the wreck stays solid and gives no service
  ---
  duration_ms: 1.780875
  type: 'test'
  ...
# Subtest: repair and hysteresis: repairing a wreck to 150 HP re-enables it; damage to 149 keeps it functional; repair never exceeds 600
ok 65 - repair and hysteresis: repairing a wreck to 150 HP re-enables it; damage to 149 keeps it functional; repair never exceeds 600
  ---
  duration_ms: 0.305292
  type: 'test'
  ...
# Subtest: same-tick claim: two actors entering on the same tick yield one deterministic claimant and one busy; cancelling releases the claim
ok 66 - same-tick claim: two actors entering on the same tick yield one deterministic claimant and one busy; cancelling releases the claim
  ---
  duration_ms: 0.39425
  type: 'test'
  ...
# Subtest: repair drill: starts medium beside a disabled station, records no flag time, and completes when the station is re-enabled
ok 67 - repair drill: starts medium beside a disabled station, records no flag time, and completes when the station is re-enabled
  ---
  duration_ms: 28.778083
  type: 'test'
  ...
# Subtest: spawn start: initial home-bay preparation keeps phase 'ready'; leaving the staging union starts the clock exactly once
ok 68 - spawn start: initial home-bay preparation keeps phase 'ready'; leaving the staging union starts the clock exactly once
  ---
  duration_ms: 0.922958
  type: 'test'
  ...
# Subtest: render cadence: 30/60/144 Hz with a scripted visit, refit, repair and service gives identical results
ok 69 - render cadence: 30/60/144 Hz with a scripted visit, refit, repair and service gives identical results
  ---
  duration_ms: 8.271416
  type: 'test'
  ...
# (node:47479) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: repair tool rules: energy is spent only on a damaged friendly structure in range with LOS
ok 70 - repair tool rules: energy is spent only on a damaged friendly structure in range with LOS
  ---
  duration_ms: 7.457625
  type: 'test'
  ...
# Subtest: medical tool rules: a second friendly actor is healed, never self, a wall, a corpse, or past maximum
ok 71 - medical tool rules: a second friendly actor is healed, never self, a wall, a corpse, or past maximum
  ---
  duration_ms: 2.441834
  type: 'test'
  ...
# (node:47480) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: event ids are stable, unique and assigned once
ok 72 - event ids are stable, unique and assigned once
  ---
  duration_ms: 9.286042
  type: 'test'
  ...
# Subtest: two same-type events in one tick get distinct ids
ok 73 - two same-type events in one tick get distinct ids
  ---
  duration_ms: 0.300916
  type: 'test'
  ...
# Subtest: ingesting the same batch twice yields no second cue
ok 74 - ingesting the same batch twice yields no second cue
  ---
  duration_ms: 0.395625
  type: 'test'
  ...
# Subtest: multiple ticks in one frame are consumed in order
ok 75 - multiple ticks in one frame are consumed in order
  ---
  duration_ms: 0.319834
  type: 'test'
  ...
# Subtest: a render frame with zero ticks mints no events
ok 76 - a render frame with zero ticks mints no events
  ---
  duration_ms: 0.447375
  type: 'test'
  ...
# Subtest: restart with reused tick numbers does not collide or resurrect events
ok 77 - restart with reused tick numbers does not collide or resurrect events
  ---
  duration_ms: 0.23125
  type: 'test'
  ...
# Subtest: target destruction is emitted once for the real transition
ok 78 - target destruction is emitted once for the real transition
  ---
  duration_ms: 32.762459
  type: 'test'
  ...
# Subtest: the event queue keeps only the newest events up to its bound
ok 79 - the event queue keeps only the newest events up to its bound
  ---
  duration_ms: 4.609167
  type: 'test'
  ...
# Subtest: queue overflow keeps the newest cue in each channel bound
ok 80 - queue overflow keeps the newest cue in each channel bound
  ---
  duration_ms: 0.452709
  type: 'test'
  ...
# Subtest: a duplicate id produces one message and one objective cue
ok 81 - a duplicate id produces one message and one objective cue
  ---
  duration_ms: 0.356666
  type: 'test'
  ...
# Subtest: two distinct destructions both appear on the local-result channel
ok 82 - two distinct destructions both appear on the local-result channel
  ---
  duration_ms: 0.128625
  type: 'test'
  ...
# Subtest: completion drops a same-frame pickup message and its cue
ok 83 - completion drops a same-frame pickup message and its cue
  ---
  duration_ms: 0.208042
  type: 'test'
  ...
# Subtest: a pickup that already played is cleared by completion and is not played again
ok 84 - a pickup that already played is cleared by completion and is not played again
  ---
  duration_ms: 0.129583
  type: 'test'
  ...
# Subtest: pause freezes lifetimes and resume expires on the remaining time
ok 85 - pause freezes lifetimes and resume expires on the remaining time
  ---
  duration_ms: 0.08725
  type: 'test'
  ...
# Subtest: oscillating around a threshold emits one HP and one energy transition
ok 86 - oscillating around a threshold emits one HP and one energy transition
  ---
  duration_ms: 0.153958
  type: 'test'
  ...
# Subtest: held empty fire refuses once on the edge and then only at the rate limit
ok 87 - held empty fire refuses once on the edge and then only at the rate limit
  ---
  duration_ms: 5.089417
  type: 'test'
  ...
# Subtest: self damage and practice destruction use different channels
ok 88 - self damage and practice destruction use different channels
  ---
  duration_ms: 2.022541
  type: 'test'
  ...
# Subtest: firing, damage and death end medkit progress without refunding or claiming 35 HP
ok 89 - firing, damage and death end medkit progress without refunding or claiming 35 HP
  ---
  duration_ms: 6.271416
  type: 'test'
  ...
# Subtest: restart clears every queue and no old message reappears
ok 90 - restart clears every queue and no old message reappears
  ---
  duration_ms: 0.096167
  type: 'test'
  ...
# Subtest: muted audio still shows every visible message
ok 91 - muted audio still shows every visible message
  ---
  duration_ms: 0.071958
  type: 'test'
  ...
# Subtest: station events and weapon cooldown stay unpresented
ok 92 - station events and weapon cooldown stay unpresented
  ---
  duration_ms: 0.068875
  type: 'test'
  ...
# Subtest: a non-simulation notice is cleared with the session
ok 93 - a non-simulation notice is cleared with the session
  ---
  duration_ms: 0.093209
  type: 'test'
  ...
# (node:47481) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: a second render of an unchanged view performs zero writes
ok 94 - a second render of an unchanged view performs zero writes
  ---
  duration_ms: 6.764583
  type: 'test'
  ...
# Subtest: the exercise result builds one restart control
ok 95 - the exercise result builds one restart control
  ---
  duration_ms: 0.682542
  type: 'test'
  ...
# Subtest: marker label stays off the resource group at 1280x720
ok 96 - marker label stays off the resource group at 1280x720
  ---
  duration_ms: 0.357959
  type: 'test'
  ...
# Subtest: hud groups stay apart and clear of the crosshair
ok 97 - hud groups stay apart and clear of the crosshair
  ---
  duration_ms: 0.756084
  type: 'test'
  ...
# Subtest: five occupied slots use a one-row medical abbreviation
ok 98 - five occupied slots use a one-row medical abbreviation
  ---
  duration_ms: 1.028125
  type: 'test'
  ...
# Subtest: a result hides movement and readiness and keeps critical health
ok 99 - a result hides movement and readiness and keeps critical health
  ---
  duration_ms: 1.396792
  type: 'test'
  ...
# Subtest: layout metrics stay on the same numbers as styles.css
ok 100 - layout metrics stay on the same numbers as styles.css
  ---
  duration_ms: 0.783958
  type: 'test'
  ...
# Subtest: touch landscapes and the narrow desktop hint stay apart
ok 101 - touch landscapes and the narrow desktop hint stay apart
  ---
  duration_ms: 156.163209
  type: 'test'
  ...
# Subtest: medium slot labels fit their container at every tested viewport
ok 102 - medium slot labels fit their container at every tested viewport
  ---
  duration_ms: 28.077792
  type: 'test'
  ...
# Subtest: touch landscape keeps HUD groups out of the aiming band
ok 103 - touch landscape keeps HUD groups out of the aiming band
  ---
  duration_ms: 6.70175
  type: 'test'
  ...
# Subtest: accepted round-1 desktop and portrait rectangles stay put
ok 104 - accepted round-1 desktop and portrait rectangles stay put
  ---
  duration_ms: 0.144459
  type: 'test'
  ...
# Subtest: notification channels at full line count miss the instruments and the crosshair
ok 105 - notification channels at full line count miss the instruments and the crosshair
  ---
  duration_ms: 1.900958
  type: 'test'
  ...
# Subtest: the HUD draws objective, local-result and refusal lines from the frame
ok 106 - the HUD draws objective, local-result and refusal lines from the frame
  ---
  duration_ms: 0.716209
  type: 'test'
  ...
# Subtest: run clock does not overlap key hints at 390px desktop width
ok 107 - run clock does not overlap key hints at 390px desktop width
  ---
  duration_ms: 0.0695
  type: 'test'
  ...
# (node:47482) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: adapter and event ingestion do not mutate a real run
ok 108 - adapter and event ingestion do not mutate a real run
  ---
  duration_ms: 48.563666
  type: 'test'
  ...
# Subtest: depart, pickup and complete set objective and carrier state
ok 109 - depart, pickup and complete set objective and carrier state
  ---
  duration_ms: 0.358875
  type: 'test'
  ...
# Subtest: lethal failure clears carrier and instruction immediately
ok 110 - lethal failure clears carrier and instruction immediately
  ---
  duration_ms: 4.458625
  type: 'test'
  ...
# Subtest: fractional positive hp is not dead or zero
ok 111 - fractional positive hp is not dead or zero
  ---
  duration_ms: 0.158917
  type: 'test'
  ...
# Subtest: unknown values stay unknown
ok 112 - unknown values stay unknown
  ---
  duration_ms: 0.1665
  type: 'test'
  ...
# Subtest: equipment view matches each default loadout
ok 113 - equipment view matches each default loadout
  ---
  duration_ms: 0.294583
  type: 'test'
  ...
# Subtest: repair and medical report selection, energy funding and rejection
ok 114 - repair and medical report selection, energy funding and rejection
  ---
  duration_ms: 0.983667
  type: 'test'
  ...
# Subtest: held jet at empty energy does not report thrust
ok 115 - held jet at empty energy does not report thrust
  ---
  duration_ms: 0.186625
  type: 'test'
  ...
# Subtest: online, roster, chat and station presentation stay disabled
ok 116 - online, roster, chat and station presentation stay disabled
  ---
  duration_ms: 0.242709
  type: 'test'
  ...
# Subtest: carrying snapshot without a pickup event still points home
ok 117 - carrying snapshot without a pickup event still points home
  ---
  duration_ms: 1.50275
  type: 'test'
  ...
# Subtest: completion and failure remove the carrier instruction and freeze the final time
ok 118 - completion and failure remove the carrier instruction and freeze the final time
  ---
  duration_ms: 0.884334
  type: 'test'
  ...
# Subtest: lethal self-blast on the capture tick displays failure
ok 119 - lethal self-blast on the capture tick displays failure
  ---
  duration_ms: 1.78675
  type: 'test'
  ...
# Subtest: zero ammo, zero energy and fractional hp stay distinct
ok 120 - zero ammo, zero energy and fractional hp stay distinct
  ---
  duration_ms: 0.908459
  type: 'test'
  ...
# Subtest: repeated views do not alter run time, flags, position or inventory
ok 121 - repeated views do not alter run time, flags, position or inventory
  ---
  duration_ms: 0.144209
  type: 'test'
  ...
# Subtest: result view carries the elapsed time and one restart action
ok 122 - result view carries the elapsed time and one restart action
  ---
  duration_ms: 0.244542
  type: 'test'
  ...
# Subtest: repair tool displays energy and the real rejection
ok 123 - repair tool displays energy and the real rejection
  ---
  duration_ms: 0.428959
  type: 'test'
  ...
# (node:47483) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: slot selection: keys 1-5 select filled slots and never change suit, position, HP, energy or ammo
ok 124 - slot selection: keys 1-5 select filled slots and never change suit, position, HP, energy or ammo
  ---
  duration_ms: 2.759917
  type: 'test'
  ...
# Subtest: switching cannot bypass cadence: cooldown and shot index persist across holster
ok 125 - switching cannot bypass cadence: cooldown and shot index persist across holster
  ---
  duration_ms: 38.773625
  type: 'test'
  ...
# Subtest: chaingun spin-up: no round before 0.30 s and then one round every 12 ticks
ok 126 - chaingun spin-up: no round before 0.30 s and then one round every 12 ticks
  ---
  duration_ms: 2.212792
  type: 'test'
  ...
# Subtest: chaingun spread determinism: indices 0..31 match the section 6 formula and repeat every 16
ok 127 - chaingun spread determinism: indices 0..31 match the section 6 formula and repeat every 16
  ---
  duration_ms: 0.696333
  type: 'test'
  ...
# Subtest: chaingun no tunnelling: a 425 m/s round cannot pass through a target or terrain
ok 128 - chaingun no tunnelling: a 425 m/s round cannot pass through a target or terrain
  ---
  duration_ms: 0.56675
  type: 'test'
  ...
# Subtest: chaingun inheritance: round velocity is aim direction times 425 plus shooter velocity
ok 129 - chaingun inheritance: round velocity is aim direction times 425 plus shooter velocity
  ---
  duration_ms: 0.18725
  type: 'test'
  ...
# Subtest: grenade pre-arm bounce uses the section 6 velocity and deals no damage
ok 130 - grenade pre-arm bounce uses the section 6 velocity and deals no damage
  ---
  duration_ms: 0.405709
  type: 'test'
  ...
# Subtest: grenade post-arm detonation: the first collision at or after 1.0 s detonates once
ok 131 - grenade post-arm detonation: the first collision at or after 1.0 s detonates once
  ---
  duration_ms: 0.33425
  type: 'test'
  ...
# Subtest: mortar timing and size: arms at 2.0 s with a 20 m 160 HP blast
ok 132 - mortar timing and size: arms at 2.0 s with a 20 m 160 HP blast
  ---
  duration_ms: 5.334625
  type: 'test'
  ...
# Subtest: resting arm: a shell at rest detonates on the tick its arming time arrives
ok 133 - resting arm: a shell at rest detonates on the tick its arming time arrives
  ---
  duration_ms: 0.46025
  type: 'test'
  ...
# Subtest: lifetime detonation: an airborne shell detonates once at 10 s
ok 134 - lifetime detonation: an airborne shell detonates once at 10 s
  ---
  duration_ms: 0.170375
  type: 'test'
  ...
# Subtest: grenade jump and mortar jump: self-blast damage and impulse follow suit mass
ok 135 - grenade jump and mortar jump: self-blast damage and impulse follow suit mass
  ---
  duration_ms: 0.525959
  type: 'test'
  ...
# Subtest: owner grace: a young shell misses its owner but its blast still hurts
ok 136 - owner grace: a young shell misses its owner but its blast still hurts
  ---
  duration_ms: 0.529542
  type: 'test'
  ...
# Subtest: nominal range: 45-degree grenade and mortar land within 2% of the flat-ground figures
ok 137 - nominal range: 45-degree grenade and mortar land within 2% of the flat-ground figures
  ---
  duration_ms: 26.396583
  type: 'test'
  ...
# Subtest: shield diversion: hostile damage spends energy first and overflow reaches HP
ok 138 - shield diversion: hostile damage spends energy first and overflow reaches HP
  ---
  duration_ms: 0.217417
  type: 'test'
  ...
# Subtest: shield upkeep contention: shield and jets share one pool and do not oscillate at empty
ok 139 - shield upkeep contention: shield and jets share one pool and do not oscillate at empty
  ---
  duration_ms: 2.897125
  type: 'test'
  ...
# Subtest: shield self-blast bypass and lockout: own blast ignores shield and depletion locks reactivation
ok 140 - shield self-blast bypass and lockout: own blast ignores shield and depletion locks reactivation
  ---
  duration_ms: 0.933459
  type: 'test'
  ...
# Subtest: shield legality: a light suit cannot toggle the shield
ok 141 - shield legality: a light suit cannot toggle the shield
  ---
  duration_ms: 0.179
  type: 'test'
  ...
# Subtest: repair and medical fire with no target spends nothing
ok 142 - repair and medical fire with no target spends nothing
  ---
  duration_ms: 0.579083
  type: 'test'
  ...
# Subtest: render cadence: 30/60/144 Hz with all four weapons and shield match
ok 143 - render cadence: 30/60/144 Hz with all four weapons and shield match
  ---
  duration_ms: 26.622959
  type: 'test'
  ...
1..143
# tests 143
# suites 0
# pass 143
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 332.884833
```
