# PEON REPORT — increment 4, laser finder simulation

Branch: `peon/lf-throw-t4`. Simulation only. No push.

## What changed

The laser finder from plan section 2.8 is a held tool. It spends shared suit energy, casts a designation ray, and publishes that point to the ballistic helper already in `public/targeting.js`. `public/weapons.js` was left alone: `FINDER` was already there (`minEnergy` 0.05, `demandPerSecond` 0.15, `rayLength` 1000, `cueCooldownTicks` 1800, `helperIntervalTicks` 12, `helperRange` 1000, `slotCost` 1).

- `public/loadouts.js`: catalogue row `finder` (Laser finder, all suits, slot cost from `FINDER.slotCost`, resource `shared suit energy`, `kind: 'tool'`, `editorHidden: true`). `heldItem` and `editorHeldItems` serve validation and the editor filter. `validateLoadout`, `ammoPools`, and `selectSlot` resolve the finder through `heldItem`. The finder is not in `WEAPONS`. Default presets are unchanged.
- `public/resources.js`: `registerToolConsumer` and `toolDemand`. `takeContinuous` is unchanged. The finder registers a demand of `0.15 * dt` while active.
- `public/combat.js`: edges run before `allocateSuitEnergy`. The tool bucket is `toolDemand`. `tryFire` returns when the selected item is `finder`. `killPlayer` stops the finder with reason `death`. The ray, the energy-stop, and the helper publish run at the end of `endCombatTick`.
- `public/game.js`: `createGame` carries `finderTick`, `helper`, and `targetPoints`. Recharge is skipped while `finderTick.blocksRecharge` is set. `clearAttempt` emits `laser_finder_stopped` reason `reset` when a beam or a point was live, after the wipe. A finished attempt clears the designation with no event.
- `public/targeting.js`: start, reject, cue, ray, stop, team target points, and the helper feed.
- `tests/finder.test.mjs`: the nine mandated tests plus one extra helper-feed test.

Start requires the finder selected, equip delay at 0, fire held, alive, `needsRelease` false, and energy at least 0.05. Below that, a coalesced `laser_finder_rejected` (`reason: 'energy'`, same 60-tick gap as throwables) is emitted and the finder stays off. An accepted start emits `laser_finder_activated`. If `tick >= finderCueReadyTick`, it also emits `laser_finder_started` with `local: true` for the solo player and sets `finderCueReadyTick = tick + 1800`. The cue survives switch, holster, refit, and reacquire. Restart is what returns it to 0.

While active, the finder requests `0.15 * dt` on the existing continuous allocator. A paid fraction above 0 keeps the ray for that tick. A fraction below 1 stops at the end of the tick with reason `energy` and sets `needsRelease`. Fraction 0 casts no ray. Release clears `needsRelease`. Energy is not taken below 0. Recharge is blocked on a tick the finder demanded energy, including the tick that stops for energy. Held fire after that stop does not start again.

The ray starts at the core muzzle (`muzzleFromAim`) along `aimFromAngles` for 1000 m. It tests terrain, `{y}` floors, boxes, oriented planes, and other actors' capsules. Self, mines, beacons, projectiles, and practice targets are not queried. A hit stores `point = hit + 0.05 * n`, `hitKind` of `terrain`, `solid`, or `actor`, and `range` as the distance from the muzzle to the surface. A miss clears `point` and `range` and leaves the finder active and paid. The point is recomputed every tick.

Stop reasons that emit `laser_finder_stopped` are `release`, `switch`, `energy`, `death`, and `reset`. Each clears the point. A second stop in the cleared state emits nothing.

`getTeamTargetPoints` collects live beacons and finder designations for the team. After the ray, `presentHelper` writes `game.targetPoints` and `game.helper` only. The helper still solves only for grenade and mortar.

Medkit cancel is the existing fire interrupt in `beginCombatTick` (`interruptMedkit` reason `fire`). No separate finder hook was added. Grenade, mine, and beacon actions are not blocked while the finder is active.

## Why

Increment 4 asks for the section 2.8 rules in simulation: catalogue, allocator demand, ray, designation registry, and cue cooldown. The helper from increment 5 needs the designation point as a team target. The preset editor stays hidden until increment 7, so `editorHidden` stays true.

## How verified

Command, from the worktree root:

```
npm test
```

That is `node --test tests/*.test.mjs`. Exit code 0. Transcript:

```
> long-feud-movement-demo@0.1.0 test
> node --test tests/*.test.mjs

(node:10900) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
TAP version 13
# (node:10901) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: ski sound requires ground contact and held ski; wind remains audible in flight
ok 1 - ski sound requires ground contact and held ski; wind remains audible in flight
  ---
  duration_ms: 0.434
  type: 'test'
  ...
# Subtest: ground contact mix follows tangent speed, while vertical falling contributes to wind
ok 2 - ground contact mix follows tangent speed, while vertical falling contributes to wind
  ---
  duration_ms: 0.0675
  type: 'test'
  ...
# Subtest: jet audio follows actual thrust, independent of speed or stored energy
ok 3 - jet audio follows actual thrust, independent of speed or stored energy
  ---
  duration_ms: 0.089833
  type: 'test'
  ...
# Subtest: paused state is silent and movement layers remain bounded at exceptional speeds
ok 4 - paused state is silent and movement layers remain bounded at exceptional speeds
  ---
  duration_ms: 0.820542
  type: 'test'
  ...
# Subtest: landing responds to incoming normal velocity and ignores tangential travel
ok 5 - landing responds to incoming normal velocity and ignores tangential travel
  ---
  duration_ms: 0.13425
  type: 'test'
  ...
# (node:10902) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: level launcher solutions match the closed form
ok 6 - level launcher solutions match the closed form
  ---
  duration_ms: 0.988125
  type: 'test'
  ...
# Subtest: beyond nominal range is out_of_range
ok 7 - beyond nominal range is out_of_range
  ---
  duration_ms: 0.359583
  type: 'test'
  ...
# Subtest: inherited velocity is honoured
ok 8 - inherited velocity is honoured
  ---
  duration_ms: 0.602042
  type: 'test'
  ...
# Subtest: same target gives unarmed low and clear high
ok 9 - same target gives unarmed low and clear high
  ---
  duration_ms: 57.173916
  type: 'test'
  ...
# Subtest: mortar arming boundary
ok 10 - mortar arming boundary
  ---
  duration_ms: 27.419292
  type: 'test'
  ...
# Subtest: wall gives blocked
ok 11 - wall gives blocked
  ---
  duration_ms: 49.745
  type: 'test'
  ...
# Subtest: low ceiling blocks the high arc
ok 12 - low ceiling blocks the high arc
  ---
  duration_ms: 2.609416
  type: 'test'
  ...
# Subtest: target above and below
ok 13 - target above and below
  ---
  duration_ms: 0.178666
  type: 'test'
  ...
# Subtest: solver is deterministic
ok 14 - solver is deterministic
  ---
  duration_ms: 22.005792
  type: 'test'
  ...
# Subtest: second muzzle pass still reaches a flat target
ok 15 - second muzzle pass still reaches a flat target
  ---
  duration_ms: 11.123292
  type: 'test'
  ...
# Subtest: path trace matches the live shell first contact
ok 16 - path trace matches the live shell first contact
  ---
  duration_ms: 3.266208
  type: 'test'
  ...
# Subtest: muzzle offset matches the core eye offset
ok 17 - muzzle offset matches the core eye offset
  ---
  duration_ms: 0.0505
  type: 'test'
  ...
# Subtest: primary target prefers the smaller aim angle and the lower id
ok 18 - primary target prefers the smaller aim angle and the lower id
  ---
  duration_ms: 0.148292
  type: 'test'
  ...
# Subtest: helper recomputes every 12 ticks and at once when the target changes
ok 19 - helper recomputes every 12 ticks and at once when the target changes
  ---
  duration_ms: 45.134417
  type: 'test'
  ...
# Subtest: helper matches live launch
ok 20 - helper matches live launch
  ---
  duration_ms: 23.60775
  type: 'test'
  ...
# Subtest: helper arming state matches live shell
ok 21 - helper arming state matches live shell
  ---
  duration_ms: 18.014084
  type: 'test'
  ...
# Subtest: helper reads speed, gravity, inheritance, muzzle and arming from the live config
ok 22 - helper reads speed, gravity, inheritance, muzzle and arming from the live config
  ---
  duration_ms: 20.551125
  type: 'test'
  ...
# (node:10903) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: disc jump spends one disc and health and leaves the ground without jump or jet
ok 23 - disc jump spends one disc and health and leaves the ground without jump or jet
  ---
  duration_ms: 34.46275
  type: 'test'
  ...
# Subtest: closer exposed blast deals strictly more damage and impulse than a farther one
ok 24 - closer exposed blast deals strictly more damage and impulse than a farther one
  ---
  duration_ms: 1.918
  type: 'test'
  ...
# Subtest: medium and heavy blast impulse is the light impulse divided by suit mass
ok 25 - medium and heavy blast impulse is the light impulse divided by suit mass
  ---
  duration_ms: 1.258958
  type: 'test'
  ...
# Subtest: blast launch survives ski-off walking and landing still stops
ok 26 - blast launch survives ski-off walking and landing still stops
  ---
  duration_ms: 0.795875
  type: 'test'
  ...
# Subtest: terrain between a blast and the player blocks damage and impulse
ok 27 - terrain between a blast and the player blocks damage and impulse
  ---
  duration_ms: 0.729916
  type: 'test'
  ...
# Subtest: one explosion applies one damage event per target
ok 28 - one explosion applies one damage event per target
  ---
  duration_ms: 2.099791
  type: 'test'
  ...
# Subtest: disc speed, inheritance, expiry, cooldown and empty ammo follow the launcher
ok 29 - disc speed, inheritance, expiry, cooldown and empty ammo follow the launcher
  ---
  duration_ms: 27.974417
  type: 'test'
  ...
# Subtest: a disc cannot pass through terrain or a practice target between ticks
ok 30 - a disc cannot pass through terrain or a practice target between ticks
  ---
  duration_ms: 0.435708
  type: 'test'
  ...
# Subtest: default jet drain, recharge and trajectory match the normalised energy pool
ok 31 - default jet drain, recharge and trajectory match the normalised energy pool
  ---
  duration_ms: 3.929708
  type: 'test'
  ...
# Subtest: medkit heals once, stops on damage, and does not overheal
ok 32 - medkit heals once, stops on damage, and does not overheal
  ---
  duration_ms: 4.207209
  type: 'test'
  ...
# Subtest: a lethal self-blast fails the attempt once and reset clears combat state
ok 33 - a lethal self-blast fails the attempt once and reset clears combat state
  ---
  duration_ms: 1.248792
  type: 'test'
  ...
# Subtest: render cadence does not change the combat simulation
ok 34 - render cadence does not change the combat simulation
  ---
  duration_ms: 36.871417
  type: 'test'
  ...
# (node:10904) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: finder costs one held slot and is universal
ok 35 - finder costs one held slot and is universal
  ---
  duration_ms: 0.823875
  type: 'test'
  ...
# Subtest: start needs 0.05 energy
ok 36 - start needs 0.05 energy
  ---
  duration_ms: 18.964375
  type: 'test'
  ...
# Subtest: drain is 0.15 per second and blocks recharge
ok 37 - drain is 0.15 per second and blocks recharge
  ---
  duration_ms: 13.029333
  type: 'test'
  ...
# Subtest: energy exhaustion stops and needs release
ok 38 - energy exhaustion stops and needs release
  ---
  duration_ms: 0.364084
  type: 'test'
  ...
# Subtest: designation tracks first hit and clears on miss
ok 39 - designation tracks first hit and clears on miss
  ---
  duration_ms: 0.48375
  type: 'test'
  ...
# Subtest: designation never passes through a wall
ok 40 - designation never passes through a wall
  ---
  duration_ms: 6.368916
  type: 'test'
  ...
# Subtest: cue event respects 15 s cooldown
ok 41 - cue event respects 15 s cooldown
  ---
  duration_ms: 15.465125
  type: 'test'
  ...
# Subtest: switch, refit and hold do not reset the cue cooldown
ok 42 - switch, refit and hold do not reset the cue cooldown
  ---
  duration_ms: 35.136959
  type: 'test'
  ...
# Subtest: stop reasons
ok 43 - stop reasons
  ---
  duration_ms: 7.141834
  type: 'test'
  ...
# Subtest: finder designation feeds the helper
ok 44 - finder designation feeds the helper
  ---
  duration_ms: 25.44575
  type: 'test'
  ...
# (node:10905) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: exercise remains ready on the home pad and starts on departure
ok 45 - exercise remains ready on the home pad and starts on departure
  ---
  duration_ms: 1.394209
  type: 'test'
  ...
# Subtest: passing high above the enemy or home standard does not collect or capture
ok 46 - passing high above the enemy or home standard does not collect or capture
  ---
  duration_ms: 0.180792
  type: 'test'
  ...
# Subtest: swept proximity collects the enemy standard even with endpoints outside its radius
ok 47 - swept proximity collects the enemy standard even with endpoints outside its radius
  ---
  duration_ms: 0.146417
  type: 'test'
  ...
# Subtest: swept return captures once and freezes the completion timer
ok 48 - swept return captures once and freezes the completion timer
  ---
  duration_ms: 0.159542
  type: 'test'
  ...
# Subtest: reset clears a completed attempt, projectiles, hits, and target cooldowns
ok 49 - reset clears a completed attempt, projectiles, hits, and target cooldowns
  ---
  duration_ms: 0.421375
  type: 'test'
  ...
# Subtest: a fired projectile hits a visible nearby target and starts its respawn timer
ok 50 - a fired projectile hits a visible nearby target and starts its respawn timer
  ---
  duration_ms: 25.487667
  type: 'test'
  ...
# Subtest: projectiles expire after their maximum lifetime
ok 51 - projectiles expire after their maximum lifetime
  ---
  duration_ms: 0.5575
  type: 'test'
  ...
# (node:10906) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: charge strength maps 0 to 120 ticks onto 0.3 to 1.0
ok 52 - charge strength maps 0 to 120 ticks onto 0.3 to 1.0
  ---
  duration_ms: 26.438291
  type: 'test'
  ...
# Subtest: fuse starts on release not on press
ok 53 - fuse starts on release not on press
  ---
  duration_ms: 39.56025
  type: 'test'
  ...
# Subtest: moving thrower inherits full velocity
ok 54 - moving thrower inherits full velocity
  ---
  duration_ms: 0.359
  type: 'test'
  ...
# Subtest: cancel on input clear throws nothing
ok 55 - cancel on input clear throws nothing
  ---
  duration_ms: 0.177625
  type: 'test'
  ...
# Subtest: throw lock blocks a second throw for 60 ticks
ok 56 - throw lock blocks a second throw for 60 ticks
  ---
  duration_ms: 2.258334
  type: 'test'
  ...
# Subtest: impact does not detonate before fuse
ok 57 - impact does not detonate before fuse
  ---
  duration_ms: 9.347334
  type: 'test'
  ...
# Subtest: light grenade jump costs 75 HP and launches
ok 58 - light grenade jump costs 75 HP and launches
  ---
  duration_ms: 27.995833
  type: 'test'
  ...
# Subtest: blocked origin rejects without consuming
ok 59 - blocked origin rejects without consuming
  ---
  duration_ms: 0.402375
  type: 'test'
  ...
# Subtest: owner cap of five live grenades
ok 60 - owner cap of five live grenades
  ---
  duration_ms: 1.916291
  type: 'test'
  ...
# (node:10907) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: throwables config holds every section 2.1 value
ok 61 - throwables config holds every section 2.1 value
  ---
  duration_ms: 0.628916
  type: 'test'
  ...
# Subtest: spawn grants full hand pools per suit
ok 62 - spawn grants full hand pools per suit
  ---
  duration_ms: 0.547459
  type: 'test'
  ...
# Subtest: refit clamps hand pools and grants nothing
ok 63 - refit clamps hand pools and grants nothing
  ---
  duration_ms: 0.118625
  type: 'test'
  ...
# Subtest: restart clears throwable state
ok 64 - restart clears throwable state
  ---
  duration_ms: 0.140542
  type: 'test'
  ...
# Subtest: createPlayer gains full hand pools on the first combat tick and a spent pool stays spent
ok 65 - createPlayer gains full hand pools on the first combat tick and a spent pool stays spent
  ---
  duration_ms: 2.687041
  type: 'test'
  ...
# (node:10908) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: loadout capacities: each suit accepts exactly 3/5/4 held items and rejects one more
ok 66 - loadout capacities: each suit accepts exactly 3/5/4 held items and rejects one more
  ---
  duration_ms: 0.998792
  type: 'test'
  ...
# Subtest: loadout legality: mortar, shield, duplicates and the default presets
ok 67 - loadout legality: mortar, shield, duplicates and the default presets
  ---
  duration_ms: 0.484459
  type: 'test'
  ...
# Subtest: ammo pools exist only for equipped items and match suit capacities
ok 68 - ammo pools exist only for equipped items and match suit capacities
  ---
  duration_ms: 0.786917
  type: 'test'
  ...
# (node:10909) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: packs: catalogue lists eleven packs and excludes repair
ok 69 - packs: catalogue lists eleven packs and excludes repair
  ---
  duration_ms: 1.399875
  type: 'test'
  ...
# Subtest: packs: legal packs per suit with empty registry
ok 70 - packs: legal packs per suit with empty registry
  ---
  duration_ms: 0.300542
  type: 'test'
  ...
# Subtest: packs: energy pack recharge equals current traversal
ok 71 - packs: energy pack recharge equals current traversal
  ---
  duration_ms: 7.423333
  type: 'test'
  ...
# Subtest: packs: shield behaviour unchanged after move
ok 72 - packs: shield behaviour unchanged after move
  ---
  duration_ms: 0.34775
  type: 'test'
  ...
# Subtest: packs: Q on energy pack is a no-op
ok 73 - packs: Q on energy pack is a no-op
  ---
  duration_ms: 0.120833
  type: 'test'
  ...
# Subtest: packs: pack change keeps lockout
ok 74 - packs: pack change keeps lockout
  ---
  duration_ms: 0.074875
  type: 'test'
  ...
# Subtest: packs: unavailable pack rejected by validateLoadout
ok 75 - packs: unavailable pack rejected by validateLoadout
  ---
  duration_ms: 0.139042
  type: 'test'
  ...
# Subtest: packs: none is illegal in presets
ok 76 - packs: none is illegal in presets
  ---
  duration_ms: 0.045333
  type: 'test'
  ...
# (node:10910) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: mesh triangles and collision samples agree at barycentric interior points
ok 77 - mesh triangles and collision samples agree at barycentric interior points
  ---
  duration_ms: 15.084375
  type: 'test'
  ...
# Subtest: flat skiing creates no motion without input and dissipates existing motion slowly
ok 78 - flat skiing creates no motion without input and dissipates existing motion slowly
  ---
  duration_ms: 2.636458
  type: 'test'
  ...
# Subtest: downhill skiing accelerates with jets off, without a ski-button boost
ok 79 - downhill skiing accelerates with jets off, without a ski-button boost
  ---
  duration_ms: 2.1015
  type: 'test'
  ...
# Subtest: releasing ski while grounded stops high-speed travel immediately without input
ok 80 - releasing ski while grounded stops high-speed travel immediately without input
  ---
  duration_ms: 1.93475
  type: 'test'
  ...
# Subtest: grounded ski-to-walk obeys a new direction and suit speed without residual lateral drift
ok 81 - grounded ski-to-walk obeys a new direction and suit speed without residual lateral drift
  ---
  duration_ms: 0.276083
  type: 'test'
  ...
# Subtest: grounded walking preserves analog magnitude and has no diagonal speed bonus
ok 82 - grounded walking preserves analog magnitude and has no diagonal speed bonus
  ---
  duration_ms: 0.178041
  type: 'test'
  ...
# Subtest: releasing ski holds the boots still on an inclined surface
ok 83 - releasing ski holds the boots still on an inclined surface
  ---
  duration_ms: 2.465083
  type: 'test'
  ...
# Subtest: high-speed landing applies walking control on the contact substep
ok 84 - high-speed landing applies walking control on the contact substep
  ---
  duration_ms: 0.142875
  type: 'test'
  ...
# Subtest: releasing ski in flight preserves momentum until genuine ground contact
ok 85 - releasing ski in flight preserves momentum until genuine ground contact
  ---
  duration_ms: 0.50425
  type: 'test'
  ...
# Subtest: walking can jump with ski released and keeps its takeoff momentum
ok 86 - walking can jump with ski released and keeps its takeoff momentum
  ---
  duration_ms: 0.291625
  type: 'test'
  ...
# Subtest: all armour presets can lift off and exhibit distinct lateral thrust
ok 87 - all armour presets can lift off and exhibit distinct lateral thrust
  ---
  duration_ms: 0.575667
  type: 'test'
  ...
# Subtest: empty held jets stay empty; releasing allows bounded recharge
ok 88 - empty held jets stay empty; releasing allows bounded recharge
  ---
  duration_ms: 2.880375
  type: 'test'
  ...
# Subtest: jump separates from ground and is not snapped down during ascent
ok 89 - jump separates from ground and is not snapped down during ascent
  ---
  duration_ms: 0.092042
  type: 'test'
  ...
# Subtest: airborne momentum persists, and axes have correct camera yaw and no diagonal bonus
ok 90 - airborne momentum persists, and axes have correct camera yaw and no diagonal bonus
  ---
  duration_ms: 0.665542
  type: 'test'
  ...
# Subtest: render cadence does not alter a fixed-step simulation
ok 91 - render cadence does not alter a fixed-step simulation
  ---
  duration_ms: 2.25775
  type: 'test'
  ...
# Subtest: high-speed and varied-input trajectories stay finite and above terrain
ok 92 - high-speed and varied-input trajectories stay finite and above terrain
  ---
  duration_ms: 4.992125
  type: 'test'
  ...
# Subtest: blast-free movement is numerically identical to the pre-combat controller
ok 93 - blast-free movement is numerically identical to the pre-combat controller
  ---
  duration_ms: 35.11825
  type: 'test'
  ...
# Subtest: invalid state recovers to a safe spawn without throwing
ok 94 - invalid state recovers to a safe spawn without throwing
  ---
  duration_ms: 0.26525
  type: 'test'
  ...
# (node:10911) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: slot selection: keys 1-5 select filled slots and never change suit, position, HP, energy or ammo
ok 95 - slot selection: keys 1-5 select filled slots and never change suit, position, HP, energy or ammo
  ---
  duration_ms: 4.324792
  type: 'test'
  ...
# Subtest: switching cannot bypass cadence: cooldown and shot index persist across holster
ok 96 - switching cannot bypass cadence: cooldown and shot index persist across holster
  ---
  duration_ms: 60.656041
  type: 'test'
  ...
# Subtest: chaingun spin-up: no round before 0.30 s and then one round every 12 ticks
ok 97 - chaingun spin-up: no round before 0.30 s and then one round every 12 ticks
  ---
  duration_ms: 1.952875
  type: 'test'
  ...
# Subtest: chaingun spread determinism: indices 0..31 match the section 6 formula and repeat every 16
ok 98 - chaingun spread determinism: indices 0..31 match the section 6 formula and repeat every 16
  ---
  duration_ms: 0.705083
  type: 'test'
  ...
# Subtest: chaingun no tunnelling: a 425 m/s round cannot pass through a target or terrain
ok 99 - chaingun no tunnelling: a 425 m/s round cannot pass through a target or terrain
  ---
  duration_ms: 0.647416
  type: 'test'
  ...
# Subtest: chaingun inheritance: round velocity is aim direction times 425 plus shooter velocity
ok 100 - chaingun inheritance: round velocity is aim direction times 425 plus shooter velocity
  ---
  duration_ms: 0.182375
  type: 'test'
  ...
# Subtest: grenade pre-arm bounce uses the section 6 velocity and deals no damage
ok 101 - grenade pre-arm bounce uses the section 6 velocity and deals no damage
  ---
  duration_ms: 0.444334
  type: 'test'
  ...
# Subtest: grenade post-arm detonation: the first collision at or after 1.0 s detonates once
ok 102 - grenade post-arm detonation: the first collision at or after 1.0 s detonates once
  ---
  duration_ms: 0.312833
  type: 'test'
  ...
# Subtest: mortar timing and size: arms at 2.0 s with a 20 m 160 HP blast
ok 103 - mortar timing and size: arms at 2.0 s with a 20 m 160 HP blast
  ---
  duration_ms: 5.1325
  type: 'test'
  ...
# Subtest: resting arm: a shell at rest detonates on the tick its arming time arrives
ok 104 - resting arm: a shell at rest detonates on the tick its arming time arrives
  ---
  duration_ms: 0.344
  type: 'test'
  ...
# Subtest: lifetime detonation: an airborne shell detonates once at 10 s
ok 105 - lifetime detonation: an airborne shell detonates once at 10 s
  ---
  duration_ms: 0.263583
  type: 'test'
  ...
# Subtest: grenade jump and mortar jump: self-blast damage and impulse follow suit mass
ok 106 - grenade jump and mortar jump: self-blast damage and impulse follow suit mass
  ---
  duration_ms: 0.558125
  type: 'test'
  ...
# Subtest: owner grace: a young shell misses its owner but its blast still hurts
ok 107 - owner grace: a young shell misses its owner but its blast still hurts
  ---
  duration_ms: 0.492792
  type: 'test'
  ...
# Subtest: nominal range: 45-degree grenade and mortar land within 2% of the flat-ground figures
ok 108 - nominal range: 45-degree grenade and mortar land within 2% of the flat-ground figures
  ---
  duration_ms: 23.421542
  type: 'test'
  ...
# Subtest: shield diversion: hostile damage spends energy first and overflow reaches HP
ok 109 - shield diversion: hostile damage spends energy first and overflow reaches HP
  ---
  duration_ms: 0.250125
  type: 'test'
  ...
# Subtest: shield upkeep contention: shield and jets share one pool and do not oscillate at empty
ok 110 - shield upkeep contention: shield and jets share one pool and do not oscillate at empty
  ---
  duration_ms: 2.643417
  type: 'test'
  ...
# Subtest: shield self-blast bypass and lockout: own blast ignores shield and depletion locks reactivation
ok 111 - shield self-blast bypass and lockout: own blast ignores shield and depletion locks reactivation
  ---
  duration_ms: 1.002791
  type: 'test'
  ...
# Subtest: shield legality: a light suit cannot toggle the shield
ok 112 - shield legality: a light suit cannot toggle the shield
  ---
  duration_ms: 0.0885
  type: 'test'
  ...
# Subtest: repair and medical fire is rejected as not implemented and spends nothing
ok 113 - repair and medical fire is rejected as not implemented and spends nothing
  ---
  duration_ms: 0.364917
  type: 'test'
  ...
# Subtest: render cadence: 30/60/144 Hz with all four weapons and shield match
ok 114 - render cadence: 30/60/144 Hz with all four weapons and shield match
  ---
  duration_ms: 22.304583
  type: 'test'
  ...
1..114
# tests 114
# suites 0
# pass 114
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 358.512625
```

An earlier `node --test tests/finder.test.mjs` also exited 0 (10 pass, 0 fail). The transcript above is the full suite and includes those tests.

### Mandated tests

| Test | Result |
|---|---|
| `finder costs one held slot and is universal` | pass |
| `start needs 0.05 energy` | pass |
| `drain is 0.15 per second and blocks recharge` | pass |
| `energy exhaustion stops and needs release` | pass |
| `designation tracks first hit and clears on miss` | pass |
| `designation never passes through a wall` | pass |
| `cue event respects 15 s cooldown` | pass |
| `switch, refit and hold do not reset the cue cooldown` | pass |
| `stop reasons` | pass |

None skipped. None failed. The editor-hidden check is inside the first test: `editorHeldItems` omits `finder` for light, medium, and heavy, and `DEFAULT_PRESETS` do not list it.

Additional test, not mandated: `finder designation feeds the helper` — pass. A same-team finder point is the grenade helper primary. An enemy point is excluded.

## Deviations

- The ray runs at the end of `endCombatTick`, after that function's projectile and damage pass. Movement has already run (`stepPlayer` before `endCombatTick`). Recharge runs after. Plan section 2.12 places the ray in advance (step 3), before damage (step 4). The designation does not affect damage.
- Plan 2.8.5 lists game freeze as a stop, and the reason tokens are only `release`, `switch`, `energy`, `death`, and `reset`. Freeze clears the designation with `clearFinder` and emits no event. No `frozen` reason was added. Pause is a cleared fire input, so the next tick stops with `release`.
- Plan 2.8.6 says an active finder blocks station service. `public/stations.js` does not exist, so that block is not implemented.
- A published designation is `{id, kind:'finder', ownerId, teamId, point}` plus `moving`. `moving` is true only when `hitKind` is `actor`, so the existing helper can mark an actor lock as not predicted. Terrain and solid locks stay non-moving. This is not a new finder rule.
- The cue test sets `game.tick = -1` before the first step so the first processed tick is 0. `beginCombatTick` increments the tick first. A fresh game at tick 0 processes its first step as tick 1. The cooldown rule itself is `tick >= finderCueReadyTick`, then `finderCueReadyTick = tick + 1800`.

## Open questions

- Which `laser_finder_stopped` reason should a completed or failed attempt use? The plan names freeze as a stop and does not give it a token.
- Station service blocking waits on `stations.js`. When that module exists, an active finder should refuse service the same way other tool use does.

## Commit

The sandbox blocked the commit. No commit was created. The worktree still holds the implementation and this report as plain files. Nothing was pushed, and the branch was not switched.

Command:

```
git add -- public/combat.js public/game.js public/loadouts.js public/resources.js public/targeting.js tests/finder.test.mjs && git diff --cached --stat && git commit -F - <<'EOF'
Add the laser finder simulation from increment 4.

The finder is a held tool on shared suit energy. It casts a designation for the ballistic helper and stays hidden in the preset editor.
EOF
```

Environment intended for author and committer: `Long Feud Agent <long-feud-agent@users.noreply.github.com>`.

Actual output:

```
fatal: Unable to create '/Users/llm/projects/longfeud/.git/worktrees/longfeud-equipment-lf-throw-t4/index.lock': Operation not permitted
 M public/combat.js
 M public/game.js
 M public/loadouts.js
 M public/resources.js
 M public/targeting.js
?? PEON_REPORT.md
?? tests/finder.test.mjs
author=Long Feud Agent <long-feud-agent@users.noreply.github.com>
committer=Long Feud Agent <long-feud-agent@users.noreply.github.com>
merge peon/lf-throw-t5: Implement increment 5 (ballistic solver and helper states) o
```

`git log -1` is still the previous merge of increment 5. `git status --short` after the failure lists the six paths above. `PEON_REPORT.md` was written after that status line, so it is the extra untracked file.
