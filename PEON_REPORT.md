# PEON_REPORT — P3 Veil Pack (simulation)

Branch `peon/lf-packs-p3`. Simulation only. No push.

## Commit

Not committed. `git add` failed before `git commit`:

```text
fatal: Unable to create '/Users/llm/projects/longfeud/.git/worktrees/longfeud-equipment-lf-packs-p3/index.lock': Operation not permitted
```

The sandbox blocked the worktree index lock. Changes and this report are plain files in the worktree. No second `.git`, no remote, and no push. `HEAD` is still `b3fd5a5`. The foreman can commit.

## What changed

- `public/packs.js`: Veil Q state machine (on at energy ≥ 0.05, manual off, 120-tick lockout), `settlePackFunding` depletion (`veil_depleted` when the paid fraction is short), death and restart hooks, `listVeilFields` and `isActorVeiledFrom`. Catalogue row unchanged except `fieldRadius: 18`. `sensorsAvailable` stays false on a new registry, so Veil stays out of `legalPacksFor` and `validateLoadout`.
- `public/resources.js`: `takeContinuous` accepts a `veil` request and includes it in the one paid fraction. A zero `veil` does not change jet, tool, or shield totals.
- `public/combat.js`: `killPlayer` calls `onPackDeath` (one `veil_toggled {on:false, reason:'death'}` if the veil was active). New `restartPackState` calls `onPackRestart`.
- `tests/packs.test.mjs`: the nine mandated Veil tests.

## Why

Section 3.4 and increment P3. Veil is a Light/Medium toggle that spends 0.08 energy/s, does not block recharge, and hides same-team actors inside an 18 m sphere from hostile observers. It stays unavailable until a registry sets `sensorsAvailable`.

## Mandated tests

| Test | Result |
|---|---|
| `veil: hidden until sensors exist` | pass |
| `veil: heavy cannot equip` | pass |
| `veil: activation needs energy` | pass |
| `veil: idle net recharge` | pass |
| `veil: shares the ledger with jets` | pass |
| `veil: no reactivation while locked` | pass |
| `veil: field membership` | pass |
| `veil: field absent on depletion tick` | pass |
| `veil: refit and death` | pass |

No mandated P3 test was skipped. `npm test`: 96 pass, 0 fail.

Idle light, veil on, 120 ticks from 0.5 ends at `0.5599999999999936` (6.4e-15 under 0.56), inside the plan's ±1e-9.

Jets plus veil from 0.2: request per tick is `(0.22 + 0.08) / 120 = 0.0025`. Ticks 1–80 pay in full and land on energy 0 with `p = 1`, so the veil stays on. Tick 81 is the first `p < 1` (`p = 0`): one `veil_depleted`, `lockoutUntilTick = tick + 120`, field list empty, energy 0. That is the written rule (off only when `p < 1`), not the Shield extra "also off at empty energy".

## Left for the presentation increment

Plan allowlist files not edited: `public/main.js`, `public/index.html`, `public/styles.css`.

Not built:

- HUD text `Veil — On / Off / Depleted / Locked 0.6 s` (state is in the pack record and the events; the four labels are not rendered).
- Faint 18 m ring for the wearer's team.
- The P3 "done when" line that the HUD shows those four states with text.

## stations.js

`public/stations.js` does not exist. P3 simulation does not need it. No station rule and no mandated test were skipped for that reason. Accepted Veil Q still clears `pendingRefit` / `stationService` when those fields are already present (`cancelActivationEffects` from P1).

## Deviations

- Live upkeep still arrives in `takeContinuous` as the existing `shield` argument. `allocateSuitEnergy` in `combat.js` already passes `packUpkeepRequest`, which returns 0.08/s while a Veil record is active. Retitling that argument is not a death/restart hook, so it was left. One worn pack means the paid fraction matches jets + 0.08. `takeContinuous` also accepts a separate `veil` key for a later caller.
- The live body still stores `player.pack` as a string (`createPlayer` in `physics.js`, outside this increment). `tryShield` already forwards an object pack into `requestPackUse`, and the tests use that record. A string `'veil'` still hits the P1 early return (light → `shield_illegal`, anything else non-shield → `passive_pack`). Not changed.
- `listVeilFields` reads `world.actors`, or `world.player` if there is no array. `createGame` does not attach the player (`game.js` is outside this increment). `sourceId` is `veil:<ownerId>`. The plan names the field and not that string.
- Team is `actor.team`, otherwise `actor.teamId` (the live player uses `teamId`).
- "Within 18 m" is `distance² ≤ 18²`, so exactly 18 m is veiled. 17.9 is veiled, 18.1 is not.
- Shortfall uses the Shield epsilon `p < 1 - 1e-12`. The jet case hits `p = 0`, so the epsilon does not move the depletion tick.
- `takeContinuous` still returns `fraction: 0` when the request sum is 0. The plan's `p = 1` when `R = 0` was already not what this function did. Left as-is. An active Veil always has a positive upkeep request.
- In-place restart is `restartPackState` → `onPackRestart` (veil off, `lockoutUntilTick = 0`, and the legacy shield flags cleared). Live restart is `clearAttempt` / `createPlayer`, which replaces the actor with the default Energy pack and does not call the hook (`game.js` is outside this increment). The death test checks both. Death turns the field off and does not clear a lockout; restart does.
- Turning on emits `veil_toggled {on:true, reason:'manual'}`. The plan names the off, depleted, and death events. The on event uses the same shape as the named off event.
- Q while `alive === false` is rejected (`dead`) and emits nothing. The state machine requires alive to turn on. Death has already turned an active veil off.

## Open questions

- Should `sourceId` stay `veil:<ownerId>`, or should the sensors plan use the wearer id as the source?
- Should the live player move from a string `pack` to a pack record before sensors set `sensorsAvailable`? Until then, Q on a string `'veil'` does not reach this state machine.
- Who attaches actors for `listVeilFields` — the sensors world, or a later edit to `createGame`?

## Verification

Command: `npm test` (`node --test tests/*.test.mjs`). Exit code 0.

```text

> long-feud-movement-demo@0.1.0 test
> node --test tests/*.test.mjs

(node:81793) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
TAP version 13
# (node:81794) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: ski sound requires ground contact and held ski; wind remains audible in flight
ok 1 - ski sound requires ground contact and held ski; wind remains audible in flight
  ---
  duration_ms: 0.451334
  type: 'test'
  ...
# Subtest: ground contact mix follows tangent speed, while vertical falling contributes to wind
ok 2 - ground contact mix follows tangent speed, while vertical falling contributes to wind
  ---
  duration_ms: 0.069875
  type: 'test'
  ...
# Subtest: jet audio follows actual thrust, independent of speed or stored energy
ok 3 - jet audio follows actual thrust, independent of speed or stored energy
  ---
  duration_ms: 0.092042
  type: 'test'
  ...
# Subtest: paused state is silent and movement layers remain bounded at exceptional speeds
ok 4 - paused state is silent and movement layers remain bounded at exceptional speeds
  ---
  duration_ms: 1.025542
  type: 'test'
  ...
# Subtest: landing responds to incoming normal velocity and ignores tangential travel
ok 5 - landing responds to incoming normal velocity and ignores tangential travel
  ---
  duration_ms: 0.181833
  type: 'test'
  ...
# (node:81795) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: disc jump spends one disc and health and leaves the ground without jump or jet
ok 6 - disc jump spends one disc and health and leaves the ground without jump or jet
  ---
  duration_ms: 22.78875
  type: 'test'
  ...
# Subtest: closer exposed blast deals strictly more damage and impulse than a farther one
ok 7 - closer exposed blast deals strictly more damage and impulse than a farther one
  ---
  duration_ms: 1.8115
  type: 'test'
  ...
# Subtest: medium and heavy blast impulse is the light impulse divided by suit mass
ok 8 - medium and heavy blast impulse is the light impulse divided by suit mass
  ---
  duration_ms: 1.100042
  type: 'test'
  ...
# Subtest: blast launch survives ski-off walking and landing still stops
ok 9 - blast launch survives ski-off walking and landing still stops
  ---
  duration_ms: 0.27375
  type: 'test'
  ...
# Subtest: terrain between a blast and the player blocks damage and impulse
ok 10 - terrain between a blast and the player blocks damage and impulse
  ---
  duration_ms: 0.273625
  type: 'test'
  ...
# Subtest: one explosion applies one damage event per target
ok 11 - one explosion applies one damage event per target
  ---
  duration_ms: 1.48675
  type: 'test'
  ...
# Subtest: disc speed, inheritance, expiry, cooldown and empty ammo follow the launcher
ok 12 - disc speed, inheritance, expiry, cooldown and empty ammo follow the launcher
  ---
  duration_ms: 21.696834
  type: 'test'
  ...
# Subtest: a disc cannot pass through terrain or a practice target between ticks
ok 13 - a disc cannot pass through terrain or a practice target between ticks
  ---
  duration_ms: 0.432167
  type: 'test'
  ...
# Subtest: default jet drain, recharge and trajectory match the normalised energy pool
ok 14 - default jet drain, recharge and trajectory match the normalised energy pool
  ---
  duration_ms: 3.394167
  type: 'test'
  ...
# Subtest: medkit heals once, stops on damage, and does not overheal
ok 15 - medkit heals once, stops on damage, and does not overheal
  ---
  duration_ms: 2.533541
  type: 'test'
  ...
# Subtest: a lethal self-blast fails the attempt once and reset clears combat state
ok 16 - a lethal self-blast fails the attempt once and reset clears combat state
  ---
  duration_ms: 0.50975
  type: 'test'
  ...
# Subtest: render cadence does not change the combat simulation
ok 17 - render cadence does not change the combat simulation
  ---
  duration_ms: 24.07075
  type: 'test'
  ...
# (node:81796) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: exercise remains ready on the home pad and starts on departure
ok 18 - exercise remains ready on the home pad and starts on departure
  ---
  duration_ms: 1.105083
  type: 'test'
  ...
# Subtest: passing high above the enemy or home standard does not collect or capture
ok 19 - passing high above the enemy or home standard does not collect or capture
  ---
  duration_ms: 0.187417
  type: 'test'
  ...
# Subtest: swept proximity collects the enemy standard even with endpoints outside its radius
ok 20 - swept proximity collects the enemy standard even with endpoints outside its radius
  ---
  duration_ms: 0.08875
  type: 'test'
  ...
# Subtest: swept return captures once and freezes the completion timer
ok 21 - swept return captures once and freezes the completion timer
  ---
  duration_ms: 0.123125
  type: 'test'
  ...
# Subtest: reset clears a completed attempt, projectiles, hits, and target cooldowns
ok 22 - reset clears a completed attempt, projectiles, hits, and target cooldowns
  ---
  duration_ms: 0.393208
  type: 'test'
  ...
# Subtest: a fired projectile hits a visible nearby target and starts its respawn timer
ok 23 - a fired projectile hits a visible nearby target and starts its respawn timer
  ---
  duration_ms: 20.655584
  type: 'test'
  ...
# Subtest: projectiles expire after their maximum lifetime
ok 24 - projectiles expire after their maximum lifetime
  ---
  duration_ms: 0.356792
  type: 'test'
  ...
# (node:81797) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: charge strength maps 0 to 120 ticks onto 0.3 to 1.0
ok 25 - charge strength maps 0 to 120 ticks onto 0.3 to 1.0
  ---
  duration_ms: 19.549625
  type: 'test'
  ...
# Subtest: fuse starts on release not on press
ok 26 - fuse starts on release not on press
  ---
  duration_ms: 25.079417
  type: 'test'
  ...
# Subtest: moving thrower inherits full velocity
ok 27 - moving thrower inherits full velocity
  ---
  duration_ms: 0.374791
  type: 'test'
  ...
# Subtest: cancel on input clear throws nothing
ok 28 - cancel on input clear throws nothing
  ---
  duration_ms: 0.163958
  type: 'test'
  ...
# Subtest: throw lock blocks a second throw for 60 ticks
ok 29 - throw lock blocks a second throw for 60 ticks
  ---
  duration_ms: 1.993084
  type: 'test'
  ...
# Subtest: impact does not detonate before fuse
ok 30 - impact does not detonate before fuse
  ---
  duration_ms: 6.022791
  type: 'test'
  ...
# Subtest: light grenade jump costs 75 HP and launches
ok 31 - light grenade jump costs 75 HP and launches
  ---
  duration_ms: 16.670667
  type: 'test'
  ...
# Subtest: blocked origin rejects without consuming
ok 32 - blocked origin rejects without consuming
  ---
  duration_ms: 0.173958
  type: 'test'
  ...
# Subtest: owner cap of five live grenades
ok 33 - owner cap of five live grenades
  ---
  duration_ms: 0.968292
  type: 'test'
  ...
# (node:81798) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: throwables config holds every section 2.1 value
ok 34 - throwables config holds every section 2.1 value
  ---
  duration_ms: 0.611625
  type: 'test'
  ...
# Subtest: spawn grants full hand pools per suit
ok 35 - spawn grants full hand pools per suit
  ---
  duration_ms: 0.537166
  type: 'test'
  ...
# Subtest: refit clamps hand pools and grants nothing
ok 36 - refit clamps hand pools and grants nothing
  ---
  duration_ms: 0.117292
  type: 'test'
  ...
# Subtest: restart clears throwable state
ok 37 - restart clears throwable state
  ---
  duration_ms: 0.123375
  type: 'test'
  ...
# Subtest: createPlayer gains full hand pools on the first combat tick and a spent pool stays spent
ok 38 - createPlayer gains full hand pools on the first combat tick and a spent pool stays spent
  ---
  duration_ms: 2.307708
  type: 'test'
  ...
# (node:81799) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: loadout capacities: each suit accepts exactly 3/5/4 held items and rejects one more
ok 39 - loadout capacities: each suit accepts exactly 3/5/4 held items and rejects one more
  ---
  duration_ms: 0.450458
  type: 'test'
  ...
# Subtest: loadout legality: mortar, shield, duplicates and the default presets
ok 40 - loadout legality: mortar, shield, duplicates and the default presets
  ---
  duration_ms: 0.18475
  type: 'test'
  ...
# Subtest: ammo pools exist only for equipped items and match suit capacities
ok 41 - ammo pools exist only for equipped items and match suit capacities
  ---
  duration_ms: 0.372542
  type: 'test'
  ...
# (node:81800) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: packs: catalogue lists eleven packs and excludes repair
ok 42 - packs: catalogue lists eleven packs and excludes repair
  ---
  duration_ms: 0.734583
  type: 'test'
  ...
# Subtest: packs: legal packs per suit with empty registry
ok 43 - packs: legal packs per suit with empty registry
  ---
  duration_ms: 0.178166
  type: 'test'
  ...
# Subtest: packs: energy pack recharge equals current traversal
ok 44 - packs: energy pack recharge equals current traversal
  ---
  duration_ms: 2.681792
  type: 'test'
  ...
# Subtest: packs: shield behaviour unchanged after move
ok 45 - packs: shield behaviour unchanged after move
  ---
  duration_ms: 0.301375
  type: 'test'
  ...
# Subtest: packs: Q on energy pack is a no-op
ok 46 - packs: Q on energy pack is a no-op
  ---
  duration_ms: 0.110417
  type: 'test'
  ...
# Subtest: packs: pack change keeps lockout
ok 47 - packs: pack change keeps lockout
  ---
  duration_ms: 0.072625
  type: 'test'
  ...
# Subtest: packs: unavailable pack rejected by validateLoadout
ok 48 - packs: unavailable pack rejected by validateLoadout
  ---
  duration_ms: 0.134
  type: 'test'
  ...
# Subtest: packs: none is illegal in presets
ok 49 - packs: none is illegal in presets
  ---
  duration_ms: 0.045041
  type: 'test'
  ...
# Subtest: veil: hidden until sensors exist
ok 50 - veil: hidden until sensors exist
  ---
  duration_ms: 0.226
  type: 'test'
  ...
# Subtest: veil: heavy cannot equip
ok 51 - veil: heavy cannot equip
  ---
  duration_ms: 0.315917
  type: 'test'
  ...
# Subtest: veil: activation needs energy
ok 52 - veil: activation needs energy
  ---
  duration_ms: 0.141542
  type: 'test'
  ...
# Subtest: veil: idle net recharge
ok 53 - veil: idle net recharge
  ---
  duration_ms: 1.167958
  type: 'test'
  ...
# Subtest: veil: shares the ledger with jets
ok 54 - veil: shares the ledger with jets
  ---
  duration_ms: 2.102334
  type: 'test'
  ...
# Subtest: veil: no reactivation while locked
ok 55 - veil: no reactivation while locked
  ---
  duration_ms: 2.11425
  type: 'test'
  ...
# Subtest: veil: field membership
ok 56 - veil: field membership
  ---
  duration_ms: 0.3215
  type: 'test'
  ...
# Subtest: veil: field absent on depletion tick
ok 57 - veil: field absent on depletion tick
  ---
  duration_ms: 1.172917
  type: 'test'
  ...
# Subtest: veil: refit and death
ok 58 - veil: refit and death
  ---
  duration_ms: 0.3485
  type: 'test'
  ...
# (node:81801) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: mesh triangles and collision samples agree at barycentric interior points
ok 59 - mesh triangles and collision samples agree at barycentric interior points
  ---
  duration_ms: 13.8815
  type: 'test'
  ...
# Subtest: flat skiing creates no motion without input and dissipates existing motion slowly
ok 60 - flat skiing creates no motion without input and dissipates existing motion slowly
  ---
  duration_ms: 1.805292
  type: 'test'
  ...
# Subtest: downhill skiing accelerates with jets off, without a ski-button boost
ok 61 - downhill skiing accelerates with jets off, without a ski-button boost
  ---
  duration_ms: 0.997541
  type: 'test'
  ...
# Subtest: releasing ski while grounded stops high-speed travel immediately without input
ok 62 - releasing ski while grounded stops high-speed travel immediately without input
  ---
  duration_ms: 1.208375
  type: 'test'
  ...
# Subtest: grounded ski-to-walk obeys a new direction and suit speed without residual lateral drift
ok 63 - grounded ski-to-walk obeys a new direction and suit speed without residual lateral drift
  ---
  duration_ms: 0.217542
  type: 'test'
  ...
# Subtest: grounded walking preserves analog magnitude and has no diagonal speed bonus
ok 64 - grounded walking preserves analog magnitude and has no diagonal speed bonus
  ---
  duration_ms: 0.166
  type: 'test'
  ...
# Subtest: releasing ski holds the boots still on an inclined surface
ok 65 - releasing ski holds the boots still on an inclined surface
  ---
  duration_ms: 2.676833
  type: 'test'
  ...
# Subtest: high-speed landing applies walking control on the contact substep
ok 66 - high-speed landing applies walking control on the contact substep
  ---
  duration_ms: 0.134958
  type: 'test'
  ...
# Subtest: releasing ski in flight preserves momentum until genuine ground contact
ok 67 - releasing ski in flight preserves momentum until genuine ground contact
  ---
  duration_ms: 0.482375
  type: 'test'
  ...
# Subtest: walking can jump with ski released and keeps its takeoff momentum
ok 68 - walking can jump with ski released and keeps its takeoff momentum
  ---
  duration_ms: 0.778125
  type: 'test'
  ...
# Subtest: all armour presets can lift off and exhibit distinct lateral thrust
ok 69 - all armour presets can lift off and exhibit distinct lateral thrust
  ---
  duration_ms: 0.467041
  type: 'test'
  ...
# Subtest: empty held jets stay empty; releasing allows bounded recharge
ok 70 - empty held jets stay empty; releasing allows bounded recharge
  ---
  duration_ms: 5.183333
  type: 'test'
  ...
# Subtest: jump separates from ground and is not snapped down during ascent
ok 71 - jump separates from ground and is not snapped down during ascent
  ---
  duration_ms: 0.086416
  type: 'test'
  ...
# Subtest: airborne momentum persists, and axes have correct camera yaw and no diagonal bonus
ok 72 - airborne momentum persists, and axes have correct camera yaw and no diagonal bonus
  ---
  duration_ms: 0.205083
  type: 'test'
  ...
# Subtest: render cadence does not alter a fixed-step simulation
ok 73 - render cadence does not alter a fixed-step simulation
  ---
  duration_ms: 1.711125
  type: 'test'
  ...
# Subtest: high-speed and varied-input trajectories stay finite and above terrain
ok 74 - high-speed and varied-input trajectories stay finite and above terrain
  ---
  duration_ms: 3.506709
  type: 'test'
  ...
# Subtest: blast-free movement is numerically identical to the pre-combat controller
ok 75 - blast-free movement is numerically identical to the pre-combat controller
  ---
  duration_ms: 17.574
  type: 'test'
  ...
# Subtest: invalid state recovers to a safe spawn without throwing
ok 76 - invalid state recovers to a safe spawn without throwing
  ---
  duration_ms: 0.097084
  type: 'test'
  ...
# (node:81802) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: slot selection: keys 1-5 select filled slots and never change suit, position, HP, energy or ammo
ok 77 - slot selection: keys 1-5 select filled slots and never change suit, position, HP, energy or ammo
  ---
  duration_ms: 2.04025
  type: 'test'
  ...
# Subtest: switching cannot bypass cadence: cooldown and shot index persist across holster
ok 78 - switching cannot bypass cadence: cooldown and shot index persist across holster
  ---
  duration_ms: 35.338917
  type: 'test'
  ...
# Subtest: chaingun spin-up: no round before 0.30 s and then one round every 12 ticks
ok 79 - chaingun spin-up: no round before 0.30 s and then one round every 12 ticks
  ---
  duration_ms: 2.689584
  type: 'test'
  ...
# Subtest: chaingun spread determinism: indices 0..31 match the section 6 formula and repeat every 16
ok 80 - chaingun spread determinism: indices 0..31 match the section 6 formula and repeat every 16
  ---
  duration_ms: 0.705042
  type: 'test'
  ...
# Subtest: chaingun no tunnelling: a 425 m/s round cannot pass through a target or terrain
ok 81 - chaingun no tunnelling: a 425 m/s round cannot pass through a target or terrain
  ---
  duration_ms: 0.565
  type: 'test'
  ...
# Subtest: chaingun inheritance: round velocity is aim direction times 425 plus shooter velocity
ok 82 - chaingun inheritance: round velocity is aim direction times 425 plus shooter velocity
  ---
  duration_ms: 0.186041
  type: 'test'
  ...
# Subtest: grenade pre-arm bounce uses the section 6 velocity and deals no damage
ok 83 - grenade pre-arm bounce uses the section 6 velocity and deals no damage
  ---
  duration_ms: 0.450833
  type: 'test'
  ...
# Subtest: grenade post-arm detonation: the first collision at or after 1.0 s detonates once
ok 84 - grenade post-arm detonation: the first collision at or after 1.0 s detonates once
  ---
  duration_ms: 0.475417
  type: 'test'
  ...
# Subtest: mortar timing and size: arms at 2.0 s with a 20 m 160 HP blast
ok 85 - mortar timing and size: arms at 2.0 s with a 20 m 160 HP blast
  ---
  duration_ms: 5.109083
  type: 'test'
  ...
# Subtest: resting arm: a shell at rest detonates on the tick its arming time arrives
ok 86 - resting arm: a shell at rest detonates on the tick its arming time arrives
  ---
  duration_ms: 0.328791
  type: 'test'
  ...
# Subtest: lifetime detonation: an airborne shell detonates once at 10 s
ok 87 - lifetime detonation: an airborne shell detonates once at 10 s
  ---
  duration_ms: 0.266291
  type: 'test'
  ...
# Subtest: grenade jump and mortar jump: self-blast damage and impulse follow suit mass
ok 88 - grenade jump and mortar jump: self-blast damage and impulse follow suit mass
  ---
  duration_ms: 0.715
  type: 'test'
  ...
# Subtest: owner grace: a young shell misses its owner but its blast still hurts
ok 89 - owner grace: a young shell misses its owner but its blast still hurts
  ---
  duration_ms: 0.672625
  type: 'test'
  ...
# Subtest: nominal range: 45-degree grenade and mortar land within 2% of the flat-ground figures
ok 90 - nominal range: 45-degree grenade and mortar land within 2% of the flat-ground figures
  ---
  duration_ms: 33.410917
  type: 'test'
  ...
# Subtest: shield diversion: hostile damage spends energy first and overflow reaches HP
ok 91 - shield diversion: hostile damage spends energy first and overflow reaches HP
  ---
  duration_ms: 0.228792
  type: 'test'
  ...
# Subtest: shield upkeep contention: shield and jets share one pool and do not oscillate at empty
ok 92 - shield upkeep contention: shield and jets share one pool and do not oscillate at empty
  ---
  duration_ms: 1.987583
  type: 'test'
  ...
# Subtest: shield self-blast bypass and lockout: own blast ignores shield and depletion locks reactivation
ok 93 - shield self-blast bypass and lockout: own blast ignores shield and depletion locks reactivation
  ---
  duration_ms: 0.871209
  type: 'test'
  ...
# Subtest: shield legality: a light suit cannot toggle the shield
ok 94 - shield legality: a light suit cannot toggle the shield
  ---
  duration_ms: 0.080625
  type: 'test'
  ...
# Subtest: repair and medical fire is rejected as not implemented and spends nothing
ok 95 - repair and medical fire is rejected as not implemented and spends nothing
  ---
  duration_ms: 0.253791
  type: 'test'
  ...
# Subtest: render cadence: 30/60/144 Hz with all four weapons and shield match
ok 96 - render cadence: 30/60/144 Hz with all four weapons and shield match
  ---
  duration_ms: 23.216834
  type: 'test'
  ...
1..96
# tests 96
# suites 0
# pass 96
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 193.13225

```
