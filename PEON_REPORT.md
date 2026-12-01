# Peon report: station simulation (milestone C)

Branch `peon/lf-stations-sim`. Simulation only. No browser was opened. Nothing was pushed.

## What changed

Service bays, station state, timed resupply, the refit transaction, repair and medical tools, and the repair-drill mode now live in the fixed 1/120 s tick. The preset editor, F/I keys, HUD prompts, bay art and the repair-drill menu were not built.

| File | Why |
|---|---|
| `public/world-layout.js` | One blockout per base: piers, back wall, roof, terminal, service rectangle, approach corridor, visit margin. Anchored to `heightAt`. |
| `public/collision.js` | AABB capsule resolution, swept sphere hits, and segment tests for blasts, tools and the terminal. |
| `public/stations.js` | Station HP and latch, eligibility, one claimant, supply, the 42-tick refit, pause, `restartExercise`, `startRepairDrill`. |
| `public/combat.js` | Tool plan, pay and refund through the existing energy allocator. Projectiles and blasts stop on bay solids. Station damage joins the existing damage path. |
| `public/game.js` | `stepSimulation` runs tools and stations after damage and before recharge. Staging union delays the ready clock. Repair drill does not record a flag time. |
| `public/physics.js` | Capsule resolution after the terrain integrator. A roof within the contact band settles onto the deck. Clear of solids, the integrator is unchanged. |
| `public/loadouts.js` | Refit keeps and clamps ammunition by resource. A new resource starts empty. Spawn grants stay full. |
| `public/weapons.js` | Repair and medical carry range 5 m, 0.15 energy/s, and 20 / 15 HP/s. |
| `public/input.js` | `sample()` passes `refitPressed`, `autoRefit`, `presetId` and `pendingPreset`, all forced off. No F or I binding. |
| `public/main.js` | Untextured bay boxes from the same layout, recoloured from station state. Pause and resume call the station clock. Suit buttons still call `reset(suit)`. |
| `tests/collision.test.mjs` | Bay walking, roof, capsule fit, open lane, projectiles, blast occlusion. |
| `tests/stations.test.mjs` | Eligibility, supply, refit, wreck, drill, spawn, cadence. |
| `tests/tools.test.mjs` | Repair and medical rules, including a second friendly actor. |
| `tests/weapons.test.mjs` | The old "not implemented" tool shot now expects `no_target`. |
| `docs/HANDOFF.md`, `README.md` | Implemented versus verified. No browser claim. |

`public/resources.js` was not forked. Tools pay through `takeContinuous`.

## Mandated tests

| Required behaviour | Test name |
|---|---|
| Bay solid blocks walking | `bay solid blocks walking: every suit stops at the side wall and never ends inside it` |
| Bay roof supports a player | `bay roof supports a player: landing rests at roof height and walking off falls` |
| Capsules fit the service volume | `capsules fit the service volume at every corner and the centre of both bays` |
| Through lane clear | `through lane clear: no solid intersects abs(z) <= 10 within 60 m of either base` |
| Projectile versus solid | `projectile vs solid: disc, chaingun, grenade and mortar stop at a bay wall with no 425 m/s tunnel` |
| Wall blocks blast | `wall blocks blast: a bay wall stops damage and impulse that the same offset deals in the open` |
| Terminal line of sight | `terminal LOS: inside the service volume with a clear view is eligible; a solid between eye and terminal face denies with the LOS reason` |
| Denial reasons | `denial reasons: overflight, over speed limit, enemy-owned, within 3 s of damage, and busy each deny with their own reason code and grant nothing` |
| HP service rate | `HP service rate: 20/30/40 HP/s by suit over 1 s, never above max, nothing granted on entry or exit ticks beyond the rate` |
| Ammo and medkit service | `ammo and medkit service: pools refill to capacity at the specified rate and stop; a used medkit is restored after 1 s of service` |
| Refit commit timing | `refit commit timing: commits on exactly the 42nd consecutive valid tick at 30/60/144 Hz stepping; a render frame with zero ticks neither loses nor duplicates the request` |
| Refit cancellation | `refit cancellation: damage, death, leaving the volume, or station destruction on the completion tick leaves suit, slots, ammo, HP and energy untouched` |
| Refit preserves the run | `refit preserves the run: position, velocity, carried flag, elapsed time and score are identical before and after a successful mid-run refit; capture still happens exactly once afterwards` |
| Refit creates nothing | `refit creates nothing: repeated refits, re-applying the equipped preset, and swapping to and from a preset never increase HP, energy, ammunition or medkits and never clear a weapon cooldown` |
| Refit rejection | `refit rejection: an illegal preset and an obstructed new capsule both reject and preserve all live equipment` |
| Absolute HP | `absolute HP on refit: a medium at 78 HP refitting to heavy has 78 HP of 200; a heavy at 180 refitting to light has 100` |
| Automatic mode | `automatic mode: off by default; when on, one attempt per visit, waits for validity, uses the same validation` |
| Station destruction and wreck | `station destruction and wreck: hostile damage to 0 emits exactly one destruction event; the wreck stays solid and gives no service` |
| Repair and hysteresis | `repair and hysteresis: repairing a wreck to 150 HP re-enables it; damage to 149 keeps it functional; repair never exceeds 600` |
| Repair tool | `repair tool rules: energy is spent only on a damaged friendly structure in range with LOS` |
| Medical tool | `medical tool rules: a second friendly actor is healed, never self, a wall, a corpse, or past maximum` |
| Same-tick claim | `same-tick claim: two actors entering on the same tick yield one deterministic claimant and one busy; cancelling releases the claim` |
| Repair drill | `repair drill: starts medium beside a disabled station, records no flag time, and completes when the station is re-enabled` |
| Spawn start | `spawn start: initial home-bay preparation keeps phase 'ready'; leaving the staging union starts the clock exactly once` |
| Render cadence | `render cadence: 30/60/144 Hz with a scripted visit, refit, repair and service gives identical results` |

The denial test also checks `contested` for a living hostile inside 12 m with a clear view of the terminal. Solo play has no such actor, so that reason stays false until a fixture adds one.

## Existing test edited

`tests/weapons.test.mjs` only.

- Old title: `repair and medical fire is rejected as not implemented and spends nothing`.
- New title: `repair and medical fire with no target spends nothing`.
- The assertion reason changed from `not_implemented` to `no_target`.

The shot is still lofted, with pitch 0.2 and no structure or ally in the beam. Energy, HP, ammunition and the projectile list stay unchanged. A missing weapon id still rejects as `not_implemented`.

`tests/physics.test.mjs` `blast-free movement is numerically identical to the pre-combat controller` was not edited. It passed. None of its trajectories enter a bay.

## Deviations and ambiguities

- Pier inner faces sit at base.x ± 2.5 rather than ± 2. A heavy capsule of radius 0.42 m centred on a service corner overlapped a pier that was flush with the ± 2 m service edge. The opening is 5.0 m, still wider than the required 4 m. Outer faces stay at base.x ± 6. The roof slab runs from support + 4.6 m to support + 5.8 m, so the clearance under the roof is 4.6 m. The spec asked for at least 3.5 m.
- Supply starts after 0.35 s. `serviceTicks === 42` grants nothing. The next 120 ticks grant exactly 20, 30 or 40 HP and one full ammunition capacity. The entry tick and the exit tick grant nothing. Partial ammunition fraction and medkit progress are discarded on release. Awarded amounts remain.
- `overflight` is its own reason code. The HUD sentence list folds that case into "Move into service bay". `outside` means the feet are not in the service rectangle. The later UI can map both codes onto that sentence.
- Terminal terrain occlusion is an 8-sample heightfield probe in `segmentHitsTerrain`. Stations do not import combat, so they do not use the combat triangle sweep. Blast line of sight does use that sweep, plus solids. The flat pads do not trip the probe.
- The medkit channel still advances inside `endCombatTick`, before tool work and station supply. Fire cancels the medkit at the start of the tick.
- The disc integrator flies at disc speed and ignores a crafted 425 m/s velocity. The 425 m/s no-tunnel check for a disc is `sweepProjectile`. The integrated disc, chaingun, grenade and mortar shots are separate and stop on the near face. A grenade younger than 1 s bounces. A grenade at or past 1 s detonates.
- `input.sample()` always sends `refitPressed: false`, `autoRefit: false`, `presetId: null` and `pendingPreset: null`. The live page cannot refit or enable automatic mode until the UI dispatch fills those fields. `notePresetInput` copies `autoRefit` only when the property is present.
- Menu suit buttons still call `reset(suit)`. `restartExercise(player, game, preset)` is the spawn-from-preset path and is not connected to those buttons.
- One full repair battery funds about 6.67 s and about 133 HP, short of the 150 HP re-enable line, because a valid beam blocks recharge. The drill test releases the tool, recharges, and completes. That matches the stations spec.
- Automatic mode waits out the 1 s refit cooldown without spending the visit. Starting a request, or failing validation, spends it. Leaving the visit margin (the service rectangle expanded by 1 m) for 60 ticks arms the next visit.
- There is no `game.score` or `player.carried` field. The preserved score is `game.hits`. The carried flag is `game.phase === 'carrying'`. Elapsed time is not reset by a refit. On the commit tick it advances by one simulation tick.
- A damage or death cancellation cannot leave HP literally identical to the pre-damage value. The test compares equipment with the pre-tick snapshot and checks that HP matches the damage or the death, not a refit. A living cancellation tick still recharges energy. A death tick does not.
- Player walking reads `allSolids()` from the layout, not `game.solids`. Projectile sweep, blast occlusion, tool rays and the refit capsule check use `game.solids`, which `createGame` fills from that same layout. Pushing a test solid onto `game.solids` does not move the walking walls.
- Friendly blasts do not damage the home station. Destruction tests inject hostile damage with `queueDamage`.
- Bay meshes exist and were not observed. `npm run export` failed because `esbuild` is not installed. `public/standalone.html` was not regenerated and was not hand-edited.

## Left undone

- Preset editor, saved `longFeud.loadouts.v1` storage, F and I bindings, HUD denial text, bay materials, repair-drill menu, and new audio.
- Menu migration from `reset(suit)` to queued preset plus `restartExercise`.
- Browser check of the bay boxes and station colours.
- Standalone export, until `esbuild` is installed.
- Generators, power, and anything under `docs/plans/`.

## Later UI dispatch

Call these. Do not rebuild the rules.

- `getStationEligibility(station, actor, game, input)` returns `{ ok, reason }`.
- `queuePreset(actor, preset)`, `notePresetInput(actor, input)`, `noteRefitPress(game, actor, input)`.
- `stepStations` already runs from `stepSimulation`. The page should pass `refitPressed`, `autoRefit`, `presetId` or `pendingPreset` on the input object. A `dt <= 0` frame must not call `stepSimulation`.
- `pauseStations(game, actors)` and `resumeStations(game)` already run from `main.js`.
- `restartExercise(player, game, preset)` for a real restart. `startRepairDrill(player, game)` for the drill. `inStagingUnion(position)` is the ready-clock boundary.
- `layoutFor`, `allLayouts`, `servicePositions` for prompts and any later art. Render from these, not a second copy of the boxes.
- `validateLoadout`, `defaultPresetRecord`, `applyPreset` remain the equipment gate. Refit itself calls them.

Reason codes to display: `destroyed`, `enemy_station`, `contested`, `busy`, `outside`, `overflight`, `los`, `speed`, `activity`, `damage_recovery`, `refit_cooldown`, `illegal_preset`, `obstructed`, `preset_changed`, `already_equipped`, `paused`, `dead`, plus catalogue reasons such as `mortar_requires_heavy`.

Tool reject codes: `no_target`, `full`, `dead`, `blocked`, `wrong_target`, `self`, `equipping`. `not_implemented` remains only for an unknown weapon id.

State the HUD can read:

- Player: `pendingPreset`, `autoRefit`, `resupplyOnly`, `autoArmed`, `denial`, `refit`, `refitCooldownTicks`, `serviceTicks`, `serviceStationId`, `hp`, `maxHp`, `energy`, `ammo`, `medkits`, `armourId`, `slots`, `pack`.
- Station: `id`, `teamId`, `hp`, `maxHp`, `operational`, `revision`, `claimantId`.
- Game: `mode` (`exercise` or `repair-drill`), `drillComplete`, `paused`, `phase`, `elapsed`, `hits`.
- Events: `station_denied`, `refit_committed`, `refit_cancelled`, `refit_rejected`, `refit_unchanged`, `station_destroyed`, `station_enabled`, `station_repaired`, `repair_drill_started`, `repair_drill_complete`, `healing_applied`, `spawn`.

`longFeudDiagnostics()` now includes `mode` and each station's `id`, `hp`, `operational` and `claimantId`.

## Verification output

### `npm test`

```
> long-feud-movement-demo@0.1.0 test
> node --test tests/*.test.mjs

(node:56026) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
TAP version 13
# (node:56027) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: ski sound requires ground contact and held ski; wind remains audible in flight
ok 1 - ski sound requires ground contact and held ski; wind remains audible in flight
  ---
  duration_ms: 1.02075
  type: 'test'
  ...
# Subtest: ground contact mix follows tangent speed, while vertical falling contributes to wind
ok 2 - ground contact mix follows tangent speed, while vertical falling contributes to wind
  ---
  duration_ms: 0.164167
  type: 'test'
  ...
# Subtest: jet audio follows actual thrust, independent of speed or stored energy
ok 3 - jet audio follows actual thrust, independent of speed or stored energy
  ---
  duration_ms: 0.199333
  type: 'test'
  ...
# Subtest: paused state is silent and movement layers remain bounded at exceptional speeds
ok 4 - paused state is silent and movement layers remain bounded at exceptional speeds
  ---
  duration_ms: 0.956292
  type: 'test'
  ...
# Subtest: landing responds to incoming normal velocity and ignores tangential travel
ok 5 - landing responds to incoming normal velocity and ignores tangential travel
  ---
  duration_ms: 0.19625
  type: 'test'
  ...
# (node:56028) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: bay solid blocks walking: every suit stops at the side wall and never ends inside it
ok 6 - bay solid blocks walking: every suit stops at the side wall and never ends inside it
  ---
  duration_ms: 8.241916
  type: 'test'
  ...
# Subtest: bay roof supports a player: landing rests at roof height and walking off falls
ok 7 - bay roof supports a player: landing rests at roof height and walking off falls
  ---
  duration_ms: 2.2185
  type: 'test'
  ...
# Subtest: capsules fit the service volume at every corner and the centre of both bays
ok 8 - capsules fit the service volume at every corner and the centre of both bays
  ---
  duration_ms: 0.444708
  type: 'test'
  ...
# Subtest: through lane clear: no solid intersects abs(z) <= 10 within 60 m of either base
ok 9 - through lane clear: no solid intersects abs(z) <= 10 within 60 m of either base
  ---
  duration_ms: 0.251708
  type: 'test'
  ...
# Subtest: projectile vs solid: disc, chaingun, grenade and mortar stop at a bay wall with no 425 m/s tunnel
ok 10 - projectile vs solid: disc, chaingun, grenade and mortar stop at a bay wall with no 425 m/s tunnel
  ---
  duration_ms: 22.757542
  type: 'test'
  ...
# Subtest: wall blocks blast: a bay wall stops damage and impulse that the same offset deals in the open
ok 11 - wall blocks blast: a bay wall stops damage and impulse that the same offset deals in the open
  ---
  duration_ms: 2.087375
  type: 'test'
  ...
# (node:56029) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: disc jump spends one disc and health and leaves the ground without jump or jet
ok 12 - disc jump spends one disc and health and leaves the ground without jump or jet
  ---
  duration_ms: 33.485
  type: 'test'
  ...
# Subtest: closer exposed blast deals strictly more damage and impulse than a farther one
ok 13 - closer exposed blast deals strictly more damage and impulse than a farther one
  ---
  duration_ms: 2.552541
  type: 'test'
  ...
# Subtest: medium and heavy blast impulse is the light impulse divided by suit mass
ok 14 - medium and heavy blast impulse is the light impulse divided by suit mass
  ---
  duration_ms: 1.525791
  type: 'test'
  ...
# Subtest: blast launch survives ski-off walking and landing still stops
ok 15 - blast launch survives ski-off walking and landing still stops
  ---
  duration_ms: 0.796291
  type: 'test'
  ...
# Subtest: terrain between a blast and the player blocks damage and impulse
ok 16 - terrain between a blast and the player blocks damage and impulse
  ---
  duration_ms: 0.655833
  type: 'test'
  ...
# Subtest: one explosion applies one damage event per target
ok 17 - one explosion applies one damage event per target
  ---
  duration_ms: 2.166625
  type: 'test'
  ...
# Subtest: disc speed, inheritance, expiry, cooldown and empty ammo follow the launcher
ok 18 - disc speed, inheritance, expiry, cooldown and empty ammo follow the launcher
  ---
  duration_ms: 27.532959
  type: 'test'
  ...
# Subtest: a disc cannot pass through terrain or a practice target between ticks
ok 19 - a disc cannot pass through terrain or a practice target between ticks
  ---
  duration_ms: 1.022583
  type: 'test'
  ...
# Subtest: default jet drain, recharge and trajectory match the normalised energy pool
ok 20 - default jet drain, recharge and trajectory match the normalised energy pool
  ---
  duration_ms: 9.404417
  type: 'test'
  ...
# Subtest: medkit heals once, stops on damage, and does not overheal
ok 21 - medkit heals once, stops on damage, and does not overheal
  ---
  duration_ms: 8.263959
  type: 'test'
  ...
# Subtest: a lethal self-blast fails the attempt once and reset clears combat state
ok 22 - a lethal self-blast fails the attempt once and reset clears combat state
  ---
  duration_ms: 0.886708
  type: 'test'
  ...
# Subtest: render cadence does not change the combat simulation
ok 23 - render cadence does not change the combat simulation
  ---
  duration_ms: 27.108667
  type: 'test'
  ...
# (node:56030) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: exercise remains ready on the home pad and starts on departure
ok 24 - exercise remains ready on the home pad and starts on departure
  ---
  duration_ms: 1.743834
  type: 'test'
  ...
# Subtest: passing high above the enemy or home standard does not collect or capture
ok 25 - passing high above the enemy or home standard does not collect or capture
  ---
  duration_ms: 0.162958
  type: 'test'
  ...
# Subtest: swept proximity collects the enemy standard even with endpoints outside its radius
ok 26 - swept proximity collects the enemy standard even with endpoints outside its radius
  ---
  duration_ms: 0.149084
  type: 'test'
  ...
# Subtest: swept return captures once and freezes the completion timer
ok 27 - swept return captures once and freezes the completion timer
  ---
  duration_ms: 0.137542
  type: 'test'
  ...
# Subtest: reset clears a completed attempt, projectiles, hits, and target cooldowns
ok 28 - reset clears a completed attempt, projectiles, hits, and target cooldowns
  ---
  duration_ms: 0.468084
  type: 'test'
  ...
# Subtest: a fired projectile hits a visible nearby target and starts its respawn timer
ok 29 - a fired projectile hits a visible nearby target and starts its respawn timer
  ---
  duration_ms: 19.49825
  type: 'test'
  ...
# Subtest: projectiles expire after their maximum lifetime
ok 30 - projectiles expire after their maximum lifetime
  ---
  duration_ms: 0.911333
  type: 'test'
  ...
# (node:56031) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: loadout capacities: each suit accepts exactly 3/5/4 held items and rejects one more
ok 31 - loadout capacities: each suit accepts exactly 3/5/4 held items and rejects one more
  ---
  duration_ms: 0.889625
  type: 'test'
  ...
# Subtest: loadout legality: mortar, shield, duplicates and the default presets
ok 32 - loadout legality: mortar, shield, duplicates and the default presets
  ---
  duration_ms: 0.839166
  type: 'test'
  ...
# Subtest: ammo pools exist only for equipped items and match suit capacities
ok 33 - ammo pools exist only for equipped items and match suit capacities
  ---
  duration_ms: 0.433208
  type: 'test'
  ...
# (node:56032) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: mesh triangles and collision samples agree at barycentric interior points
ok 34 - mesh triangles and collision samples agree at barycentric interior points
  ---
  duration_ms: 14.748
  type: 'test'
  ...
# Subtest: flat skiing creates no motion without input and dissipates existing motion slowly
ok 35 - flat skiing creates no motion without input and dissipates existing motion slowly
  ---
  duration_ms: 3.393916
  type: 'test'
  ...
# Subtest: downhill skiing accelerates with jets off, without a ski-button boost
ok 36 - downhill skiing accelerates with jets off, without a ski-button boost
  ---
  duration_ms: 1.982416
  type: 'test'
  ...
# Subtest: releasing ski while grounded stops high-speed travel immediately without input
ok 37 - releasing ski while grounded stops high-speed travel immediately without input
  ---
  duration_ms: 2.732666
  type: 'test'
  ...
# Subtest: grounded ski-to-walk obeys a new direction and suit speed without residual lateral drift
ok 38 - grounded ski-to-walk obeys a new direction and suit speed without residual lateral drift
  ---
  duration_ms: 0.35075
  type: 'test'
  ...
# Subtest: grounded walking preserves analog magnitude and has no diagonal speed bonus
ok 39 - grounded walking preserves analog magnitude and has no diagonal speed bonus
  ---
  duration_ms: 0.200375
  type: 'test'
  ...
# Subtest: releasing ski holds the boots still on an inclined surface
ok 40 - releasing ski holds the boots still on an inclined surface
  ---
  duration_ms: 3.149291
  type: 'test'
  ...
# Subtest: high-speed landing applies walking control on the contact substep
ok 41 - high-speed landing applies walking control on the contact substep
  ---
  duration_ms: 0.157875
  type: 'test'
  ...
# Subtest: releasing ski in flight preserves momentum until genuine ground contact
ok 42 - releasing ski in flight preserves momentum until genuine ground contact
  ---
  duration_ms: 0.890792
  type: 'test'
  ...
# Subtest: walking can jump with ski released and keeps its takeoff momentum
ok 43 - walking can jump with ski released and keeps its takeoff momentum
  ---
  duration_ms: 0.304125
  type: 'test'
  ...
# Subtest: all armour presets can lift off and exhibit distinct lateral thrust
ok 44 - all armour presets can lift off and exhibit distinct lateral thrust
  ---
  duration_ms: 1.118208
  type: 'test'
  ...
# Subtest: empty held jets stay empty; releasing allows bounded recharge
ok 45 - empty held jets stay empty; releasing allows bounded recharge
  ---
  duration_ms: 4.5815
  type: 'test'
  ...
# Subtest: jump separates from ground and is not snapped down during ascent
ok 46 - jump separates from ground and is not snapped down during ascent
  ---
  duration_ms: 0.227834
  type: 'test'
  ...
# Subtest: airborne momentum persists, and axes have correct camera yaw and no diagonal bonus
ok 47 - airborne momentum persists, and axes have correct camera yaw and no diagonal bonus
  ---
  duration_ms: 0.628375
  type: 'test'
  ...
# Subtest: render cadence does not alter a fixed-step simulation
ok 48 - render cadence does not alter a fixed-step simulation
  ---
  duration_ms: 2.52375
  type: 'test'
  ...
# Subtest: high-speed and varied-input trajectories stay finite and above terrain
ok 49 - high-speed and varied-input trajectories stay finite and above terrain
  ---
  duration_ms: 7.291542
  type: 'test'
  ...
# Subtest: blast-free movement is numerically identical to the pre-combat controller
ok 50 - blast-free movement is numerically identical to the pre-combat controller
  ---
  duration_ms: 32.26
  type: 'test'
  ...
# Subtest: invalid state recovers to a safe spawn without throwing
ok 51 - invalid state recovers to a safe spawn without throwing
  ---
  duration_ms: 0.138
  type: 'test'
  ...
# (node:56033) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: terminal LOS: inside the service volume with a clear view is eligible; a solid between eye and terminal face denies with the LOS reason
ok 52 - terminal LOS: inside the service volume with a clear view is eligible; a solid between eye and terminal face denies with the LOS reason
  ---
  duration_ms: 2.393
  type: 'test'
  ...
# Subtest: denial reasons: overflight, over speed limit, enemy-owned, within 3 s of damage, and busy each deny with their own reason code and grant nothing
ok 53 - denial reasons: overflight, over speed limit, enemy-owned, within 3 s of damage, and busy each deny with their own reason code and grant nothing
  ---
  duration_ms: 16.435458
  type: 'test'
  ...
# Subtest: HP service rate: 20/30/40 HP/s by suit over 1 s, never above max, nothing granted on entry or exit ticks beyond the rate
ok 54 - HP service rate: 20/30/40 HP/s by suit over 1 s, never above max, nothing granted on entry or exit ticks beyond the rate
  ---
  duration_ms: 14.582208
  type: 'test'
  ...
# Subtest: ammo and medkit service: pools refill to capacity at the specified rate and stop; a used medkit is restored after 1 s of service
ok 55 - ammo and medkit service: pools refill to capacity at the specified rate and stop; a used medkit is restored after 1 s of service
  ---
  duration_ms: 5.644916
  type: 'test'
  ...
# Subtest: refit commit timing: commits on exactly the 42nd consecutive valid tick at 30/60/144 Hz stepping; a render frame with zero ticks neither loses nor duplicates the request
ok 56 - refit commit timing: commits on exactly the 42nd consecutive valid tick at 30/60/144 Hz stepping; a render frame with zero ticks neither loses nor duplicates the request
  ---
  duration_ms: 2.945958
  type: 'test'
  ...
# Subtest: refit cancellation: damage, death, leaving the volume, or station destruction on the completion tick leaves suit, slots, ammo, HP and energy untouched
ok 57 - refit cancellation: damage, death, leaving the volume, or station destruction on the completion tick leaves suit, slots, ammo, HP and energy untouched
  ---
  duration_ms: 1.898917
  type: 'test'
  ...
# Subtest: refit preserves the run: position, velocity, carried flag, elapsed time and score are identical before and after a successful mid-run refit; capture still happens exactly once afterwards
ok 58 - refit preserves the run: position, velocity, carried flag, elapsed time and score are identical before and after a successful mid-run refit; capture still happens exactly once afterwards
  ---
  duration_ms: 1.05825
  type: 'test'
  ...
# Subtest: refit creates nothing: repeated refits, re-applying the equipped preset, and swapping to and from a preset never increase HP, energy, ammunition or medkits and never clear a weapon cooldown
ok 59 - refit creates nothing: repeated refits, re-applying the equipped preset, and swapping to and from a preset never increase HP, energy, ammunition or medkits and never clear a weapon cooldown
  ---
  duration_ms: 2.417125
  type: 'test'
  ...
# Subtest: refit rejection: an illegal preset and an obstructed new capsule both reject and preserve all live equipment
ok 60 - refit rejection: an illegal preset and an obstructed new capsule both reject and preserve all live equipment
  ---
  duration_ms: 1.26725
  type: 'test'
  ...
# Subtest: absolute HP on refit: a medium at 78 HP refitting to heavy has 78 HP of 200; a heavy at 180 refitting to light has 100
ok 61 - absolute HP on refit: a medium at 78 HP refitting to heavy has 78 HP of 200; a heavy at 180 refitting to light has 100
  ---
  duration_ms: 1.427958
  type: 'test'
  ...
# Subtest: automatic mode: off by default; when on, one attempt per visit, waits for validity, uses the same validation
ok 62 - automatic mode: off by default; when on, one attempt per visit, waits for validity, uses the same validation
  ---
  duration_ms: 6.413834
  type: 'test'
  ...
# Subtest: station destruction and wreck: hostile damage to 0 emits exactly one destruction event; the wreck stays solid and gives no service
ok 63 - station destruction and wreck: hostile damage to 0 emits exactly one destruction event; the wreck stays solid and gives no service
  ---
  duration_ms: 1.663625
  type: 'test'
  ...
# Subtest: repair and hysteresis: repairing a wreck to 150 HP re-enables it; damage to 149 keeps it functional; repair never exceeds 600
ok 64 - repair and hysteresis: repairing a wreck to 150 HP re-enables it; damage to 149 keeps it functional; repair never exceeds 600
  ---
  duration_ms: 0.472708
  type: 'test'
  ...
# Subtest: same-tick claim: two actors entering on the same tick yield one deterministic claimant and one busy; cancelling releases the claim
ok 65 - same-tick claim: two actors entering on the same tick yield one deterministic claimant and one busy; cancelling releases the claim
  ---
  duration_ms: 0.246292
  type: 'test'
  ...
# Subtest: repair drill: starts medium beside a disabled station, records no flag time, and completes when the station is re-enabled
ok 66 - repair drill: starts medium beside a disabled station, records no flag time, and completes when the station is re-enabled
  ---
  duration_ms: 23.662583
  type: 'test'
  ...
# Subtest: spawn start: initial home-bay preparation keeps phase 'ready'; leaving the staging union starts the clock exactly once
ok 67 - spawn start: initial home-bay preparation keeps phase 'ready'; leaving the staging union starts the clock exactly once
  ---
  duration_ms: 0.846791
  type: 'test'
  ...
# Subtest: render cadence: 30/60/144 Hz with a scripted visit, refit, repair and service gives identical results
ok 68 - render cadence: 30/60/144 Hz with a scripted visit, refit, repair and service gives identical results
  ---
  duration_ms: 7.441334
  type: 'test'
  ...
# (node:56034) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: repair tool rules: energy is spent only on a damaged friendly structure in range with LOS
ok 69 - repair tool rules: energy is spent only on a damaged friendly structure in range with LOS
  ---
  duration_ms: 4.59175
  type: 'test'
  ...
# Subtest: medical tool rules: a second friendly actor is healed, never self, a wall, a corpse, or past maximum
ok 70 - medical tool rules: a second friendly actor is healed, never self, a wall, a corpse, or past maximum
  ---
  duration_ms: 1.095875
  type: 'test'
  ...
# (node:56035) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: slot selection: keys 1-5 select filled slots and never change suit, position, HP, energy or ammo
ok 71 - slot selection: keys 1-5 select filled slots and never change suit, position, HP, energy or ammo
  ---
  duration_ms: 2.862625
  type: 'test'
  ...
# Subtest: switching cannot bypass cadence: cooldown and shot index persist across holster
ok 72 - switching cannot bypass cadence: cooldown and shot index persist across holster
  ---
  duration_ms: 43.100875
  type: 'test'
  ...
# Subtest: chaingun spin-up: no round before 0.30 s and then one round every 12 ticks
ok 73 - chaingun spin-up: no round before 0.30 s and then one round every 12 ticks
  ---
  duration_ms: 3.542834
  type: 'test'
  ...
# Subtest: chaingun spread determinism: indices 0..31 match the section 6 formula and repeat every 16
ok 74 - chaingun spread determinism: indices 0..31 match the section 6 formula and repeat every 16
  ---
  duration_ms: 1.213708
  type: 'test'
  ...
# Subtest: chaingun no tunnelling: a 425 m/s round cannot pass through a target or terrain
ok 75 - chaingun no tunnelling: a 425 m/s round cannot pass through a target or terrain
  ---
  duration_ms: 0.60775
  type: 'test'
  ...
# Subtest: chaingun inheritance: round velocity is aim direction times 425 plus shooter velocity
ok 76 - chaingun inheritance: round velocity is aim direction times 425 plus shooter velocity
  ---
  duration_ms: 0.1985
  type: 'test'
  ...
# Subtest: grenade pre-arm bounce uses the section 6 velocity and deals no damage
ok 77 - grenade pre-arm bounce uses the section 6 velocity and deals no damage
  ---
  duration_ms: 0.806375
  type: 'test'
  ...
# Subtest: grenade post-arm detonation: the first collision at or after 1.0 s detonates once
ok 78 - grenade post-arm detonation: the first collision at or after 1.0 s detonates once
  ---
  duration_ms: 0.36325
  type: 'test'
  ...
# Subtest: mortar timing and size: arms at 2.0 s with a 20 m 160 HP blast
ok 79 - mortar timing and size: arms at 2.0 s with a 20 m 160 HP blast
  ---
  duration_ms: 5.313667
  type: 'test'
  ...
# Subtest: resting arm: a shell at rest detonates on the tick its arming time arrives
ok 80 - resting arm: a shell at rest detonates on the tick its arming time arrives
  ---
  duration_ms: 0.47375
  type: 'test'
  ...
# Subtest: lifetime detonation: an airborne shell detonates once at 10 s
ok 81 - lifetime detonation: an airborne shell detonates once at 10 s
  ---
  duration_ms: 0.457666
  type: 'test'
  ...
# Subtest: grenade jump and mortar jump: self-blast damage and impulse follow suit mass
ok 82 - grenade jump and mortar jump: self-blast damage and impulse follow suit mass
  ---
  duration_ms: 0.475292
  type: 'test'
  ...
# Subtest: owner grace: a young shell misses its owner but its blast still hurts
ok 83 - owner grace: a young shell misses its owner but its blast still hurts
  ---
  duration_ms: 0.833375
  type: 'test'
  ...
# Subtest: nominal range: 45-degree grenade and mortar land within 2% of the flat-ground figures
ok 84 - nominal range: 45-degree grenade and mortar land within 2% of the flat-ground figures
  ---
  duration_ms: 41.929042
  type: 'test'
  ...
# Subtest: shield diversion: hostile damage spends energy first and overflow reaches HP
ok 85 - shield diversion: hostile damage spends energy first and overflow reaches HP
  ---
  duration_ms: 0.217459
  type: 'test'
  ...
# Subtest: shield upkeep contention: shield and jets share one pool and do not oscillate at empty
ok 86 - shield upkeep contention: shield and jets share one pool and do not oscillate at empty
  ---
  duration_ms: 3.277375
  type: 'test'
  ...
# Subtest: shield self-blast bypass and lockout: own blast ignores shield and depletion locks reactivation
ok 87 - shield self-blast bypass and lockout: own blast ignores shield and depletion locks reactivation
  ---
  duration_ms: 1.034542
  type: 'test'
  ...
# Subtest: shield legality: a light suit cannot toggle the shield
ok 88 - shield legality: a light suit cannot toggle the shield
  ---
  duration_ms: 0.115708
  type: 'test'
  ...
# Subtest: repair and medical fire with no target spends nothing
ok 89 - repair and medical fire with no target spends nothing
  ---
  duration_ms: 0.638209
  type: 'test'
  ...
# Subtest: render cadence: 30/60/144 Hz with all four weapons and shield match
ok 90 - render cadence: 30/60/144 Hz with all four weapons and shield match
  ---
  duration_ms: 24.183667
  type: 'test'
  ...
1..90
# tests 90
# suites 0
# pass 90
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 218.088625
```

### `npm run export -- public/standalone.html`

```
> long-feud-movement-demo@0.1.0 export
> node tools/export-standalone.mjs public/standalone.html

node:internal/modules/package_json_reader:314
  throw new ERR_MODULE_NOT_FOUND(packageName, fileURLToPath(base), null);
        ^

Error [ERR_MODULE_NOT_FOUND]: Cannot find package 'esbuild' imported from /Users/llm/.peon/worktrees/longfeud-lf-stations-sim/tools/export-standalone.mjs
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
```

Exit code 1. `public/standalone.html` was left as it was.

## Commit

`git add` and `git commit` did not run. Both stopped on the sandbox with:

```
fatal: Unable to create '/Users/llm/projects/longfeud/.git/worktrees/longfeud-lf-stations-sim/index.lock': Operation not permitted
```

No commit was created. The branch is still `peon/lf-stations-sim` at `eb058a4`. The simulation, tests, `docs/HANDOFF.md`, `README.md` and this report are plain files in the worktree. Nothing was pushed, and no second git directory was made. The foreman can commit them.
