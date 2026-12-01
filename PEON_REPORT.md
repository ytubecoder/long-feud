# PEON_REPORT

UI-0 only: adapt actual state and accepted events. No UI-1 layout work.

## What changed

- `public/ui/state.js` — pure snapshot-to-view-model adapter with an explicit capability table.
- `public/ui/events.js` — pure accepted-event translation, stable ids, session identity, bounded queues.
- `public/main.js` — ingest each completed tick after the existing `events()` call, build the view after the catch-up loop, start a new presentation session on `reset()`. `hud()` is unchanged. Diagnostics gain a `presentation` field.
- `tests/ui-state.test.mjs`, `tests/ui-events.test.mjs`, `tests/fixtures/ui-fixtures.mjs` — node:test against `createGame` / `createPlayer` / `stepSimulation`.
- `docs/hud-ui/IMPLEMENTATION_NOTES.md` — field map and the names UI-1 should call.
- `docs/HANDOFF.md` — short UI-0 status and two module-table rows. The historical research-package sentence is unchanged.

## Why

The live HUD still reads the simulation directly. UI-1 needs a renderer-independent view and a cue log that can be tested without DOM. Repair and Medical are real tools in this checkout, so the view reports them. Station rows are copied and not presented.

## Mandated checks

| Requirement | Test |
|---|---|
| Adapter does not mutate a real run | `adapter and event ingestion do not mutate a real run` |
| Depart, pickup, complete set objective and carrier state | `depart, pickup and complete set objective and carrier state` |
| Lethal failure clears carrier and instruction immediately | `lethal failure clears carrier and instruction immediately` |
| Event ids are stable, unique, assigned once | `event ids are stable, unique and assigned once` |
| Two same-type events in one tick get distinct ids | `two same-type events in one tick get distinct ids` |
| Ingesting the same batch twice yields no second cue | `ingesting the same batch twice yields no second cue` |
| Multiple ticks per frame are consumed in order | `multiple ticks in one frame are consumed in order` |
| A render frame with zero ticks mints no events | `a render frame with zero ticks mints no events` |
| Restart with reused tick numbers does not collide or resurrect | `restart with reused tick numbers does not collide or resurrect events` |
| Target destruction is emitted once for the real transition | `target destruction is emitted once for the real transition` |
| Fractional positive HP is not dead or 0 | `fractional positive hp is not dead or zero` |
| Unknown values stay unknown | `unknown values stay unknown` |
| Equipment matches the three default loadouts | `equipment view matches each default loadout` |
| Held jet at empty energy does not report thrust; ski and grounded stay distinct | `held jet at empty energy does not report thrust` |
| Online, roster, chat and station presentation stay off; a catalogue row enables nothing | `online, roster, chat and station presentation stay disabled` |
| Bounded queue retains the newest events | `the event queue keeps only the newest events up to its bound` |
| Repair and Medical report selection, energy funding and rejection | `repair and medical report selection, energy funding and rejection` |

The last row is the baseline correction. It is not a separate sentence in the plan's UI-0 block.

## npm test

```

> long-feud-movement-demo@0.1.0 test
> node --test tests/*.test.mjs

(node:28994) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
TAP version 13
# (node:28995) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: ski sound requires ground contact and held ski; wind remains audible in flight
ok 1 - ski sound requires ground contact and held ski; wind remains audible in flight
  ---
  duration_ms: 0.94825
  type: 'test'
  ...
# Subtest: ground contact mix follows tangent speed, while vertical falling contributes to wind
ok 2 - ground contact mix follows tangent speed, while vertical falling contributes to wind
  ---
  duration_ms: 0.166958
  type: 'test'
  ...
# Subtest: jet audio follows actual thrust, independent of speed or stored energy
ok 3 - jet audio follows actual thrust, independent of speed or stored energy
  ---
  duration_ms: 0.242792
  type: 'test'
  ...
# Subtest: paused state is silent and movement layers remain bounded at exceptional speeds
ok 4 - paused state is silent and movement layers remain bounded at exceptional speeds
  ---
  duration_ms: 0.860791
  type: 'test'
  ...
# Subtest: landing responds to incoming normal velocity and ignores tangential travel
ok 5 - landing responds to incoming normal velocity and ignores tangential travel
  ---
  duration_ms: 0.175834
  type: 'test'
  ...
# (node:28996) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: bay solid blocks walking: every suit stops at the side wall and never ends inside it
ok 6 - bay solid blocks walking: every suit stops at the side wall and never ends inside it
  ---
  duration_ms: 15.579
  type: 'test'
  ...
# Subtest: bay roof supports a player: landing rests at roof height and walking off falls
ok 7 - bay roof supports a player: landing rests at roof height and walking off falls
  ---
  duration_ms: 2.896334
  type: 'test'
  ...
# Subtest: capsules fit the service volume at every corner and the centre of both bays
ok 8 - capsules fit the service volume at every corner and the centre of both bays
  ---
  duration_ms: 0.605041
  type: 'test'
  ...
# Subtest: through lane clear: no solid intersects abs(z) <= 10 within 60 m of either base
ok 9 - through lane clear: no solid intersects abs(z) <= 10 within 60 m of either base
  ---
  duration_ms: 0.14975
  type: 'test'
  ...
# Subtest: projectile vs solid: disc, chaingun, grenade and mortar stop at a bay wall with no 425 m/s tunnel
ok 10 - projectile vs solid: disc, chaingun, grenade and mortar stop at a bay wall with no 425 m/s tunnel
  ---
  duration_ms: 25.657
  type: 'test'
  ...
# Subtest: wall blocks blast: a bay wall stops damage and impulse that the same offset deals in the open
ok 11 - wall blocks blast: a bay wall stops damage and impulse that the same offset deals in the open
  ---
  duration_ms: 1.549459
  type: 'test'
  ...
# (node:28997) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: disc jump spends one disc and health and leaves the ground without jump or jet
ok 12 - disc jump spends one disc and health and leaves the ground without jump or jet
  ---
  duration_ms: 40.344667
  type: 'test'
  ...
# Subtest: closer exposed blast deals strictly more damage and impulse than a farther one
ok 13 - closer exposed blast deals strictly more damage and impulse than a farther one
  ---
  duration_ms: 2.490292
  type: 'test'
  ...
# Subtest: medium and heavy blast impulse is the light impulse divided by suit mass
ok 14 - medium and heavy blast impulse is the light impulse divided by suit mass
  ---
  duration_ms: 1.325166
  type: 'test'
  ...
# Subtest: blast launch survives ski-off walking and landing still stops
ok 15 - blast launch survives ski-off walking and landing still stops
  ---
  duration_ms: 0.844292
  type: 'test'
  ...
# Subtest: terrain between a blast and the player blocks damage and impulse
ok 16 - terrain between a blast and the player blocks damage and impulse
  ---
  duration_ms: 0.414542
  type: 'test'
  ...
# Subtest: one explosion applies one damage event per target
ok 17 - one explosion applies one damage event per target
  ---
  duration_ms: 2.229208
  type: 'test'
  ...
# Subtest: disc speed, inheritance, expiry, cooldown and empty ammo follow the launcher
ok 18 - disc speed, inheritance, expiry, cooldown and empty ammo follow the launcher
  ---
  duration_ms: 36.022417
  type: 'test'
  ...
# Subtest: a disc cannot pass through terrain or a practice target between ticks
ok 19 - a disc cannot pass through terrain or a practice target between ticks
  ---
  duration_ms: 0.876083
  type: 'test'
  ...
# Subtest: default jet drain, recharge and trajectory match the normalised energy pool
ok 20 - default jet drain, recharge and trajectory match the normalised energy pool
  ---
  duration_ms: 7.612458
  type: 'test'
  ...
# Subtest: medkit heals once, stops on damage, and does not overheal
ok 21 - medkit heals once, stops on damage, and does not overheal
  ---
  duration_ms: 5.96425
  type: 'test'
  ...
# Subtest: a lethal self-blast fails the attempt once and reset clears combat state
ok 22 - a lethal self-blast fails the attempt once and reset clears combat state
  ---
  duration_ms: 1.251375
  type: 'test'
  ...
# Subtest: render cadence does not change the combat simulation
ok 23 - render cadence does not change the combat simulation
  ---
  duration_ms: 46.332209
  type: 'test'
  ...
# (node:28998) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: exercise remains ready on the home pad and starts on departure
ok 24 - exercise remains ready on the home pad and starts on departure
  ---
  duration_ms: 2.964
  type: 'test'
  ...
# Subtest: passing high above the enemy or home standard does not collect or capture
ok 25 - passing high above the enemy or home standard does not collect or capture
  ---
  duration_ms: 0.337083
  type: 'test'
  ...
# Subtest: swept proximity collects the enemy standard even with endpoints outside its radius
ok 26 - swept proximity collects the enemy standard even with endpoints outside its radius
  ---
  duration_ms: 0.340834
  type: 'test'
  ...
# Subtest: swept return captures once and freezes the completion timer
ok 27 - swept return captures once and freezes the completion timer
  ---
  duration_ms: 0.419542
  type: 'test'
  ...
# Subtest: reset clears a completed attempt, projectiles, hits, and target cooldowns
ok 28 - reset clears a completed attempt, projectiles, hits, and target cooldowns
  ---
  duration_ms: 5.288417
  type: 'test'
  ...
# Subtest: a fired projectile hits a visible nearby target and starts its respawn timer
ok 29 - a fired projectile hits a visible nearby target and starts its respawn timer
  ---
  duration_ms: 30.174667
  type: 'test'
  ...
# Subtest: projectiles expire after their maximum lifetime
ok 30 - projectiles expire after their maximum lifetime
  ---
  duration_ms: 0.398042
  type: 'test'
  ...
# (node:28999) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: loadout capacities: each suit accepts exactly 3/5/4 held items and rejects one more
ok 31 - loadout capacities: each suit accepts exactly 3/5/4 held items and rejects one more
  ---
  duration_ms: 0.97525
  type: 'test'
  ...
# Subtest: loadout legality: mortar, shield, duplicates and the default presets
ok 32 - loadout legality: mortar, shield, duplicates and the default presets
  ---
  duration_ms: 1.298834
  type: 'test'
  ...
# Subtest: ammo pools exist only for equipped items and match suit capacities
ok 33 - ammo pools exist only for equipped items and match suit capacities
  ---
  duration_ms: 0.838792
  type: 'test'
  ...
# (node:29000) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: mesh triangles and collision samples agree at barycentric interior points
ok 34 - mesh triangles and collision samples agree at barycentric interior points
  ---
  duration_ms: 19.703375
  type: 'test'
  ...
# Subtest: flat skiing creates no motion without input and dissipates existing motion slowly
ok 35 - flat skiing creates no motion without input and dissipates existing motion slowly
  ---
  duration_ms: 4.749292
  type: 'test'
  ...
# Subtest: downhill skiing accelerates with jets off, without a ski-button boost
ok 36 - downhill skiing accelerates with jets off, without a ski-button boost
  ---
  duration_ms: 3.247666
  type: 'test'
  ...
# Subtest: releasing ski while grounded stops high-speed travel immediately without input
ok 37 - releasing ski while grounded stops high-speed travel immediately without input
  ---
  duration_ms: 3.156708
  type: 'test'
  ...
# Subtest: grounded ski-to-walk obeys a new direction and suit speed without residual lateral drift
ok 38 - grounded ski-to-walk obeys a new direction and suit speed without residual lateral drift
  ---
  duration_ms: 0.378125
  type: 'test'
  ...
# Subtest: grounded walking preserves analog magnitude and has no diagonal speed bonus
ok 39 - grounded walking preserves analog magnitude and has no diagonal speed bonus
  ---
  duration_ms: 0.379083
  type: 'test'
  ...
# Subtest: releasing ski holds the boots still on an inclined surface
ok 40 - releasing ski holds the boots still on an inclined surface
  ---
  duration_ms: 4.414917
  type: 'test'
  ...
# Subtest: high-speed landing applies walking control on the contact substep
ok 41 - high-speed landing applies walking control on the contact substep
  ---
  duration_ms: 0.329084
  type: 'test'
  ...
# Subtest: releasing ski in flight preserves momentum until genuine ground contact
ok 42 - releasing ski in flight preserves momentum until genuine ground contact
  ---
  duration_ms: 1.389833
  type: 'test'
  ...
# Subtest: walking can jump with ski released and keeps its takeoff momentum
ok 43 - walking can jump with ski released and keeps its takeoff momentum
  ---
  duration_ms: 0.313209
  type: 'test'
  ...
# Subtest: all armour presets can lift off and exhibit distinct lateral thrust
ok 44 - all armour presets can lift off and exhibit distinct lateral thrust
  ---
  duration_ms: 1.184083
  type: 'test'
  ...
# Subtest: empty held jets stay empty; releasing allows bounded recharge
ok 45 - empty held jets stay empty; releasing allows bounded recharge
  ---
  duration_ms: 5.984875
  type: 'test'
  ...
# Subtest: jump separates from ground and is not snapped down during ascent
ok 46 - jump separates from ground and is not snapped down during ascent
  ---
  duration_ms: 0.3045
  type: 'test'
  ...
# Subtest: airborne momentum persists, and axes have correct camera yaw and no diagonal bonus
ok 47 - airborne momentum persists, and axes have correct camera yaw and no diagonal bonus
  ---
  duration_ms: 0.524542
  type: 'test'
  ...
# Subtest: render cadence does not alter a fixed-step simulation
ok 48 - render cadence does not alter a fixed-step simulation
  ---
  duration_ms: 2.931584
  type: 'test'
  ...
# Subtest: high-speed and varied-input trajectories stay finite and above terrain
ok 49 - high-speed and varied-input trajectories stay finite and above terrain
  ---
  duration_ms: 6.310708
  type: 'test'
  ...
# Subtest: blast-free movement is numerically identical to the pre-combat controller
ok 50 - blast-free movement is numerically identical to the pre-combat controller
  ---
  duration_ms: 47.144459
  type: 'test'
  ...
# Subtest: invalid state recovers to a safe spawn without throwing
ok 51 - invalid state recovers to a safe spawn without throwing
  ---
  duration_ms: 0.132166
  type: 'test'
  ...
# (node:29001) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: terminal LOS: inside the service volume with a clear view is eligible; a solid between eye and terminal face denies with the LOS reason
ok 52 - terminal LOS: inside the service volume with a clear view is eligible; a solid between eye and terminal face denies with the LOS reason
  ---
  duration_ms: 2.420041
  type: 'test'
  ...
# Subtest: denial reasons: overflight, over speed limit, enemy-owned, within 3 s of damage, and busy each deny with their own reason code and grant nothing
ok 53 - denial reasons: overflight, over speed limit, enemy-owned, within 3 s of damage, and busy each deny with their own reason code and grant nothing
  ---
  duration_ms: 20.816167
  type: 'test'
  ...
# Subtest: HP service rate: 20/30/40 HP/s by suit over 1 s, never above max, nothing granted on entry or exit ticks beyond the rate
ok 54 - HP service rate: 20/30/40 HP/s by suit over 1 s, never above max, nothing granted on entry or exit ticks beyond the rate
  ---
  duration_ms: 34.433959
  type: 'test'
  ...
# Subtest: ammo and medkit service: pools refill to capacity at the specified rate and stop; a used medkit is restored after 1 s of service
ok 55 - ammo and medkit service: pools refill to capacity at the specified rate and stop; a used medkit is restored after 1 s of service
  ---
  duration_ms: 7.698417
  type: 'test'
  ...
# Subtest: refit commit timing: commits on exactly the 42nd consecutive valid tick at 30/60/144 Hz stepping; a render frame with zero ticks neither loses nor duplicates the request
ok 56 - refit commit timing: commits on exactly the 42nd consecutive valid tick at 30/60/144 Hz stepping; a render frame with zero ticks neither loses nor duplicates the request
  ---
  duration_ms: 2.016875
  type: 'test'
  ...
# Subtest: refit cancellation: damage, death, leaving the volume, or station destruction on the completion tick leaves suit, slots, ammo, HP and energy untouched
ok 57 - refit cancellation: damage, death, leaving the volume, or station destruction on the completion tick leaves suit, slots, ammo, HP and energy untouched
  ---
  duration_ms: 1.883708
  type: 'test'
  ...
# Subtest: refit preserves the run: position, velocity, carried flag, elapsed time and score are identical before and after a successful mid-run refit; capture still happens exactly once afterwards
ok 58 - refit preserves the run: position, velocity, carried flag, elapsed time and score are identical before and after a successful mid-run refit; capture still happens exactly once afterwards
  ---
  duration_ms: 1.802459
  type: 'test'
  ...
# Subtest: refit creates nothing: repeated refits, re-applying the equipped preset, and swapping to and from a preset never increase HP, energy, ammunition or medkits and never clear a weapon cooldown
ok 59 - refit creates nothing: repeated refits, re-applying the equipped preset, and swapping to and from a preset never increase HP, energy, ammunition or medkits and never clear a weapon cooldown
  ---
  duration_ms: 2.097167
  type: 'test'
  ...
# Subtest: refit rejection: an illegal preset and an obstructed new capsule both reject and preserve all live equipment
ok 60 - refit rejection: an illegal preset and an obstructed new capsule both reject and preserve all live equipment
  ---
  duration_ms: 2.36025
  type: 'test'
  ...
# Subtest: absolute HP on refit: a medium at 78 HP refitting to heavy has 78 HP of 200; a heavy at 180 refitting to light has 100
ok 61 - absolute HP on refit: a medium at 78 HP refitting to heavy has 78 HP of 200; a heavy at 180 refitting to light has 100
  ---
  duration_ms: 5.683833
  type: 'test'
  ...
# Subtest: automatic mode: off by default; when on, one attempt per visit, waits for validity, uses the same validation
ok 62 - automatic mode: off by default; when on, one attempt per visit, waits for validity, uses the same validation
  ---
  duration_ms: 9.296375
  type: 'test'
  ...
# Subtest: station destruction and wreck: hostile damage to 0 emits exactly one destruction event; the wreck stays solid and gives no service
ok 63 - station destruction and wreck: hostile damage to 0 emits exactly one destruction event; the wreck stays solid and gives no service
  ---
  duration_ms: 0.512292
  type: 'test'
  ...
# Subtest: repair and hysteresis: repairing a wreck to 150 HP re-enables it; damage to 149 keeps it functional; repair never exceeds 600
ok 64 - repair and hysteresis: repairing a wreck to 150 HP re-enables it; damage to 149 keeps it functional; repair never exceeds 600
  ---
  duration_ms: 0.115833
  type: 'test'
  ...
# Subtest: same-tick claim: two actors entering on the same tick yield one deterministic claimant and one busy; cancelling releases the claim
ok 65 - same-tick claim: two actors entering on the same tick yield one deterministic claimant and one busy; cancelling releases the claim
  ---
  duration_ms: 0.590333
  type: 'test'
  ...
# Subtest: repair drill: starts medium beside a disabled station, records no flag time, and completes when the station is re-enabled
ok 66 - repair drill: starts medium beside a disabled station, records no flag time, and completes when the station is re-enabled
  ---
  duration_ms: 18.92675
  type: 'test'
  ...
# Subtest: spawn start: initial home-bay preparation keeps phase 'ready'; leaving the staging union starts the clock exactly once
ok 67 - spawn start: initial home-bay preparation keeps phase 'ready'; leaving the staging union starts the clock exactly once
  ---
  duration_ms: 0.93975
  type: 'test'
  ...
# Subtest: render cadence: 30/60/144 Hz with a scripted visit, refit, repair and service gives identical results
ok 68 - render cadence: 30/60/144 Hz with a scripted visit, refit, repair and service gives identical results
  ---
  duration_ms: 8.611917
  type: 'test'
  ...
# (node:29002) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: repair tool rules: energy is spent only on a damaged friendly structure in range with LOS
ok 69 - repair tool rules: energy is spent only on a damaged friendly structure in range with LOS
  ---
  duration_ms: 6.759542
  type: 'test'
  ...
# Subtest: medical tool rules: a second friendly actor is healed, never self, a wall, a corpse, or past maximum
ok 70 - medical tool rules: a second friendly actor is healed, never self, a wall, a corpse, or past maximum
  ---
  duration_ms: 2.89625
  type: 'test'
  ...
# (node:29003) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: event ids are stable, unique and assigned once
ok 71 - event ids are stable, unique and assigned once
  ---
  duration_ms: 24.364209
  type: 'test'
  ...
# Subtest: two same-type events in one tick get distinct ids
ok 72 - two same-type events in one tick get distinct ids
  ---
  duration_ms: 0.279917
  type: 'test'
  ...
# Subtest: ingesting the same batch twice yields no second cue
ok 73 - ingesting the same batch twice yields no second cue
  ---
  duration_ms: 0.396
  type: 'test'
  ...
# Subtest: multiple ticks in one frame are consumed in order
ok 74 - multiple ticks in one frame are consumed in order
  ---
  duration_ms: 0.301375
  type: 'test'
  ...
# Subtest: a render frame with zero ticks mints no events
ok 75 - a render frame with zero ticks mints no events
  ---
  duration_ms: 0.64
  type: 'test'
  ...
# Subtest: restart with reused tick numbers does not collide or resurrect events
ok 76 - restart with reused tick numbers does not collide or resurrect events
  ---
  duration_ms: 0.288875
  type: 'test'
  ...
# Subtest: target destruction is emitted once for the real transition
ok 77 - target destruction is emitted once for the real transition
  ---
  duration_ms: 34.089166
  type: 'test'
  ...
# Subtest: the event queue keeps only the newest events up to its bound
ok 78 - the event queue keeps only the newest events up to its bound
  ---
  duration_ms: 4.081292
  type: 'test'
  ...
# (node:29004) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: adapter and event ingestion do not mutate a real run
ok 79 - adapter and event ingestion do not mutate a real run
  ---
  duration_ms: 59.453834
  type: 'test'
  ...
# Subtest: depart, pickup and complete set objective and carrier state
ok 80 - depart, pickup and complete set objective and carrier state
  ---
  duration_ms: 1.393292
  type: 'test'
  ...
# Subtest: lethal failure clears carrier and instruction immediately
ok 81 - lethal failure clears carrier and instruction immediately
  ---
  duration_ms: 1.55525
  type: 'test'
  ...
# Subtest: fractional positive hp is not dead or zero
ok 82 - fractional positive hp is not dead or zero
  ---
  duration_ms: 0.34875
  type: 'test'
  ...
# Subtest: unknown values stay unknown
ok 83 - unknown values stay unknown
  ---
  duration_ms: 0.391708
  type: 'test'
  ...
# Subtest: equipment view matches each default loadout
ok 84 - equipment view matches each default loadout
  ---
  duration_ms: 1.188459
  type: 'test'
  ...
# Subtest: repair and medical report selection, energy funding and rejection
ok 85 - repair and medical report selection, energy funding and rejection
  ---
  duration_ms: 2.342125
  type: 'test'
  ...
# Subtest: held jet at empty energy does not report thrust
ok 86 - held jet at empty energy does not report thrust
  ---
  duration_ms: 0.37475
  type: 'test'
  ...
# Subtest: online, roster, chat and station presentation stay disabled
ok 87 - online, roster, chat and station presentation stay disabled
  ---
  duration_ms: 0.290125
  type: 'test'
  ...
# (node:29005) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: slot selection: keys 1-5 select filled slots and never change suit, position, HP, energy or ammo
ok 88 - slot selection: keys 1-5 select filled slots and never change suit, position, HP, energy or ammo
  ---
  duration_ms: 2.788125
  type: 'test'
  ...
# Subtest: switching cannot bypass cadence: cooldown and shot index persist across holster
ok 89 - switching cannot bypass cadence: cooldown and shot index persist across holster
  ---
  duration_ms: 63.304667
  type: 'test'
  ...
# Subtest: chaingun spin-up: no round before 0.30 s and then one round every 12 ticks
ok 90 - chaingun spin-up: no round before 0.30 s and then one round every 12 ticks
  ---
  duration_ms: 8.895708
  type: 'test'
  ...
# Subtest: chaingun spread determinism: indices 0..31 match the section 6 formula and repeat every 16
ok 91 - chaingun spread determinism: indices 0..31 match the section 6 formula and repeat every 16
  ---
  duration_ms: 0.908958
  type: 'test'
  ...
# Subtest: chaingun no tunnelling: a 425 m/s round cannot pass through a target or terrain
ok 92 - chaingun no tunnelling: a 425 m/s round cannot pass through a target or terrain
  ---
  duration_ms: 0.629875
  type: 'test'
  ...
# Subtest: chaingun inheritance: round velocity is aim direction times 425 plus shooter velocity
ok 93 - chaingun inheritance: round velocity is aim direction times 425 plus shooter velocity
  ---
  duration_ms: 0.20275
  type: 'test'
  ...
# Subtest: grenade pre-arm bounce uses the section 6 velocity and deals no damage
ok 94 - grenade pre-arm bounce uses the section 6 velocity and deals no damage
  ---
  duration_ms: 2.262833
  type: 'test'
  ...
# Subtest: grenade post-arm detonation: the first collision at or after 1.0 s detonates once
ok 95 - grenade post-arm detonation: the first collision at or after 1.0 s detonates once
  ---
  duration_ms: 0.924292
  type: 'test'
  ...
# Subtest: mortar timing and size: arms at 2.0 s with a 20 m 160 HP blast
ok 96 - mortar timing and size: arms at 2.0 s with a 20 m 160 HP blast
  ---
  duration_ms: 7.399708
  type: 'test'
  ...
# Subtest: resting arm: a shell at rest detonates on the tick its arming time arrives
ok 97 - resting arm: a shell at rest detonates on the tick its arming time arrives
  ---
  duration_ms: 0.532
  type: 'test'
  ...
# Subtest: lifetime detonation: an airborne shell detonates once at 10 s
ok 98 - lifetime detonation: an airborne shell detonates once at 10 s
  ---
  duration_ms: 0.208041
  type: 'test'
  ...
# Subtest: grenade jump and mortar jump: self-blast damage and impulse follow suit mass
ok 99 - grenade jump and mortar jump: self-blast damage and impulse follow suit mass
  ---
  duration_ms: 0.652291
  type: 'test'
  ...
# Subtest: owner grace: a young shell misses its owner but its blast still hurts
ok 100 - owner grace: a young shell misses its owner but its blast still hurts
  ---
  duration_ms: 0.661833
  type: 'test'
  ...
# Subtest: nominal range: 45-degree grenade and mortar land within 2% of the flat-ground figures
ok 101 - nominal range: 45-degree grenade and mortar land within 2% of the flat-ground figures
  ---
  duration_ms: 31.869417
  type: 'test'
  ...
# Subtest: shield diversion: hostile damage spends energy first and overflow reaches HP
ok 102 - shield diversion: hostile damage spends energy first and overflow reaches HP
  ---
  duration_ms: 0.234
  type: 'test'
  ...
# Subtest: shield upkeep contention: shield and jets share one pool and do not oscillate at empty
ok 103 - shield upkeep contention: shield and jets share one pool and do not oscillate at empty
  ---
  duration_ms: 2.868208
  type: 'test'
  ...
# Subtest: shield self-blast bypass and lockout: own blast ignores shield and depletion locks reactivation
ok 104 - shield self-blast bypass and lockout: own blast ignores shield and depletion locks reactivation
  ---
  duration_ms: 0.973375
  type: 'test'
  ...
# Subtest: shield legality: a light suit cannot toggle the shield
ok 105 - shield legality: a light suit cannot toggle the shield
  ---
  duration_ms: 0.094834
  type: 'test'
  ...
# Subtest: repair and medical fire with no target spends nothing
ok 106 - repair and medical fire with no target spends nothing
  ---
  duration_ms: 0.768084
  type: 'test'
  ...
# Subtest: render cadence: 30/60/144 Hz with all four weapons and shield match
ok 107 - render cadence: 30/60/144 Hz with all four weapons and shield match
  ---
  duration_ms: 24.515
  type: 'test'
  ...
1..107
# tests 107
# suites 0
# pass 107
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 290.936
```

## export

`npm run export -- public/standalone.html` exited 1. `esbuild` is not installed. `public/standalone.html` was not edited.

```

> long-feud-movement-demo@0.1.0 export
> node tools/export-standalone.mjs public/standalone.html

node:internal/modules/package_json_reader:314
  throw new ERR_MODULE_NOT_FOUND(packageName, fileURLToPath(base), null);
        ^

Error [ERR_MODULE_NOT_FOUND]: Cannot find package 'esbuild' imported from /Users/llm/.peon/worktrees/longfeud-lf-ui0/tools/export-standalone.mjs
[90m    at Object.getPackageJSONURL (node:internal/modules/package_json_reader:314:9)[39m
[90m    at packageResolve (node:internal/modules/esm/resolve:768:81)[39m
[90m    at moduleResolve (node:internal/modules/esm/resolve:855:18)[39m
[90m    at defaultResolve (node:internal/modules/esm/resolve:985:11)[39m
[90m    at #cachedDefaultResolve (node:internal/modules/esm/loader:731:20)[39m
[90m    at ModuleLoader.resolve (node:internal/modules/esm/loader:708:38)[39m
[90m    at ModuleLoader.getModuleJobForImport (node:internal/modules/esm/loader:310:38)[39m
[90m    at ModuleJob._link (node:internal/modules/esm/module_job:182:49)[39m {
  code: [32m'ERR_MODULE_NOT_FOUND'[39m
}

Node.js v22.22.2
```

`node --check` passed for `public/main.js`, `public/ui/state.js`, `public/ui/events.js` and the three test files before this `npm test`.

The HUD pixels were not re-checked. This increment must not change layout, `hud()` was not edited, and no browser was opened.

## Deviations and ambiguities

- The plan still says Repair and Medical are unsupported and that stations are not simulated. The task's baseline correction overrides that. The plan file was not edited. Repair and Medical capabilities are on because the tools execute. An empty catalogue still leaves them on. Station presentation stays off while facts are copied.
- `public/base/seams.js` and `public/hud-format.js` are absent. New modules use the plan's proposed names.
- `formatRunClock` duplicates `game.formatTime` so `state.js` does not import `game.js`.
- Presentation session identity lives on the event log (`currentSession`, `eventWatermark`), not on the view. `view.session` is simulation tick, time, mode, phase and pause.
- Duplicate delivery is the whole committed tick (`sessionId:tick`), not object identity. A second different batch at the same tick without a new session would be dropped. The simulation does not emit one.
- History length 64 is a UI-0 choice. The catalog's 64 is the reorder-buffer size, not a history length. Id memory is the catalog's 2048. Objective 4 and local-result 2 follow the catalog and spec. Refusal 4, recovery 4 and other 8 are UI-0 choices.
- The 64-envelope / 250 ms reorder buffer is not implemented. Solo ticks are in order. `eventWatermark` records the last accepted sequence and does not yet reject a lower sequence, because nothing delivers one.
- Durable outbound text is "Recover the enemy standard" under key `exercise.outbound`. That key is not in the catalog. The depart cue uses catalog key `exercise.depart`.
- Complete sets both `instruction` and `result` to the same title. Failure clears instruction and puts the title on `result`.
- Self `damage_applied` (`self` or `kind === 'player'`) is `damage.self` on channel `other`, so it is not an outgoing hit.
- Target destruction and medkit completion are synthesized. They are not simulation events. `game.hits` is not written.
- `main.js` discards the array returned by `endFrame`. The queues still keep the cues. A numerical recovery `reset()` runs before ingestion, so that broken tick is not translated.
- Tool tests call `hold()` to set `selected`, `selectedIndex` and `equipDelay = 0`, then one real `stepSimulation`. They do not walk the 0.25 s equip delay. The funded repair shot uses yaw 0 at service position 4, the pose in `tests/tools.test.mjs`. The camera default yaw `-PI/2` does not hit that station, so the first fixture missed, the beam did not block recharge, and energy was no longer empty after the tick.
- Unknown medkit count is coerced with `finite()`, so `undefined` becomes `null`.

## Left undone

- UI-1 and every later increment.
- Standalone export. Needs `esbuild`, which this task forbids installing.
- No browser pass of the existing HUD.
- No station UI, no reorder buffer, no DOM cue channels.

## Commit

`git commit` did not run. The sandbox refused the worktree index lock. No commit was created. Nothing was pushed. The changes and this report are plain files in the worktree.

```
fatal: Unable to create '/Users/llm/projects/longfeud/.git/worktrees/longfeud-lf-ui0/index.lock': Operation not permitted
```

The command was `git add` of the UI-0 paths followed by `git commit` with author and committer `Long Feud Agent <long-feud-agent@users.noreply.github.com>`. `git add` needs the same lock, so the index was not updated. The foreman can commit.

## Open questions

- UI-1 should decide whether a completed run shows `objective.instruction` and `objective.result` together or only the result. Both are set today.
- A transport later has to decide whether a second distinct batch on an already ingested tick is a hard error. UI-0 drops it.
- Refusal, recovery and the internal `other` channel budgets can be tightened when UI-2 draws them. The spec's interaction line is one row; the refusal queue currently keeps four.
