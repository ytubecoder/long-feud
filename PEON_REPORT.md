# PEON_REPORT: throwables increments 1 and 2

Branch `peon/lf-throw-t12`. Increments 1 and 2 of `docs/plans/PLAN_THROWABLES_AND_TARGETING.md`, plus the review revision. Mines, beacons, the finder and the explosion queue are not built. No push.

## Revision

The `trappedByOwner` pin is gone. A grenade bounces with the written formula and rests only when post-bounce speed is under 0.5 m/s on a static support. Nothing pins it inside the owner.

The foreman amended `light grenade jump costs 75 HP and launches` because the plan's "rests inside the capsule, HP exactly 25" does not follow from the launch and bounce numbers. The test now checks:

- Light HP after the blast is between 25 and 27 inclusive.
- That HP equals `100 - 75·f·C` within 1e-6. `f` is computed in the test from the detonation origin (rest position plus 0.02 m along `supportNormal`). `C` is the blast's coverage.
- `Δv_y >= 15` m/s, and `grounded` is false after the tick.
- Per unit of falloff, heavy impulse magnitude is the light impulse magnitude divided by 1.8.
- An identical rerun gives the same HP and the same landing position.

`fuse starts on release not on press` now asserts no detonation and no HP change on the release tick and on every tick through release+239.

`createPlayer gains full hand pools on the first combat tick and a spent pool stays spent` uses `createPlayer` plus `stepSimulation`, which is the path in `public/main.js`. There is no `spawnPlayer` call. Light, medium and heavy each receive a full pool on tick 1. Setting grenades and mines to 0 and beacons to 1, then stepping ten more ticks, leaves those counts unchanged.

## What changed

Increment 1, configuration and carried pools:

- `public/weapons.js`: `THROWABLES` and `FINDER` (`version: 'lf-throwables-1'`), every section 2.1 number with a unit comment, referenced from `COMBAT_CONFIG`. Default presets, slot counts and `COMBAT_CONFIG_VERSION` are unchanged. Finder is not a held item.
- `public/loadouts.js`: `grantSpawnHand`, `ensureHandState` (no-op once `player.hand` exists), `refitHandPools`. Refit clamps, grants nothing, keeps the throw lock and finder cue, cancels a charge with reason `refit` when a game is passed, and zeroes `handSupply`.
- `public/game.js`: `createGame` owns `throwables: []` and `beacons: []`. `spawnPlayer` and `clearAttempt` grant full pools. `clearAttempt` grants onto the fresh player before it deletes keys the fresh object lacks.
- `tests/hand-pools.test.mjs`.

`createPlayer` does not carry hand fields. `public/physics.js` is outside the allowlist. `main.js` builds the actor with `createPlayer` and calls `stepSimulation`, so the first combat tick backfills through `ensureHandState`.

Increment 2, hand grenade and G:

- `public/throwables.js`: charge, cancel, release, obstructed origin, caps, flight, fuse detonation through one `explodeDisc` call.
- `public/combat.js`: `resolveHandGrenade` at the end of `beginCombatTick`. `advanceHandGrenades` in `endCombatTick` after projectiles are kept and before the medkit heal.
- `public/input.js`: `KeyG` only. `clear()` drops held and both edges.
- `public/game.js`: `releaseChargeOnFreeze`. Death uses reason `death`. Phase `complete` or `failed` uses reason `frozen`. Later frozen ticks still set `events = []` and do not emit again.
- `tests/hand-grenade.test.mjs`, `tests/fixtures/hand-grenade.mjs`.

## Why

Increment 1 stores the suit pools and the actor fields later increments read. Increment 2 is section 2.4: charge, strength `0.3 + 0.7 × k / 120`, fuse 240 ticks from release, launch `30·s·u + playerVelocity`, blocked origin, caps 5 and 32, throw lock 60, bounce `0.75` tangent and `0.15` restitution, rest under 0.5 m/s, detonate at `fuseTick`.

The pin made a look-down grenade stick on the first ground hit. That is not in the plan, so the revision removes it. The amended test accepts the HP the bounce actually deals.

## How verified

Command: `npm test`. Exit code 0. 79 passed, 0 failed. No browser. `input.js` needs a DOM, so the G key path is not executed by node.

```
> long-feud-movement-demo@0.1.0 test
> node --test tests/*.test.mjs

(node:53099) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
TAP version 13
# (node:53100) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: ski sound requires ground contact and held ski; wind remains audible in flight
ok 1 - ski sound requires ground contact and held ski; wind remains audible in flight
  ---
  duration_ms: 0.418667
  type: 'test'
  ...
# Subtest: ground contact mix follows tangent speed, while vertical falling contributes to wind
ok 2 - ground contact mix follows tangent speed, while vertical falling contributes to wind
  ---
  duration_ms: 0.064917
  type: 'test'
  ...
# Subtest: jet audio follows actual thrust, independent of speed or stored energy
ok 3 - jet audio follows actual thrust, independent of speed or stored energy
  ---
  duration_ms: 0.088834
  type: 'test'
  ...
# Subtest: paused state is silent and movement layers remain bounded at exceptional speeds
ok 4 - paused state is silent and movement layers remain bounded at exceptional speeds
  ---
  duration_ms: 0.638333
  type: 'test'
  ...
# Subtest: landing responds to incoming normal velocity and ignores tangential travel
ok 5 - landing responds to incoming normal velocity and ignores tangential travel
  ---
  duration_ms: 0.18475
  type: 'test'
  ...
# (node:53101) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: disc jump spends one disc and health and leaves the ground without jump or jet
ok 6 - disc jump spends one disc and health and leaves the ground without jump or jet
  ---
  duration_ms: 22.637333
  type: 'test'
  ...
# Subtest: closer exposed blast deals strictly more damage and impulse than a farther one
ok 7 - closer exposed blast deals strictly more damage and impulse than a farther one
  ---
  duration_ms: 1.319
  type: 'test'
  ...
# Subtest: medium and heavy blast impulse is the light impulse divided by suit mass
ok 8 - medium and heavy blast impulse is the light impulse divided by suit mass
  ---
  duration_ms: 1.047291
  type: 'test'
  ...
# Subtest: blast launch survives ski-off walking and landing still stops
ok 9 - blast launch survives ski-off walking and landing still stops
  ---
  duration_ms: 0.613042
  type: 'test'
  ...
# Subtest: terrain between a blast and the player blocks damage and impulse
ok 10 - terrain between a blast and the player blocks damage and impulse
  ---
  duration_ms: 0.34925
  type: 'test'
  ...
# Subtest: one explosion applies one damage event per target
ok 11 - one explosion applies one damage event per target
  ---
  duration_ms: 1.404209
  type: 'test'
  ...
# Subtest: disc speed, inheritance, expiry, cooldown and empty ammo follow the launcher
ok 12 - disc speed, inheritance, expiry, cooldown and empty ammo follow the launcher
  ---
  duration_ms: 20.453125
  type: 'test'
  ...
# Subtest: a disc cannot pass through terrain or a practice target between ticks
ok 13 - a disc cannot pass through terrain or a practice target between ticks
  ---
  duration_ms: 0.60175
  type: 'test'
  ...
# Subtest: default jet drain, recharge and trajectory match the normalised energy pool
ok 14 - default jet drain, recharge and trajectory match the normalised energy pool
  ---
  duration_ms: 3.432667
  type: 'test'
  ...
# Subtest: medkit heals once, stops on damage, and does not overheal
ok 15 - medkit heals once, stops on damage, and does not overheal
  ---
  duration_ms: 2.351625
  type: 'test'
  ...
# Subtest: a lethal self-blast fails the attempt once and reset clears combat state
ok 16 - a lethal self-blast fails the attempt once and reset clears combat state
  ---
  duration_ms: 0.473625
  type: 'test'
  ...
# Subtest: render cadence does not change the combat simulation
ok 17 - render cadence does not change the combat simulation
  ---
  duration_ms: 21.315375
  type: 'test'
  ...
# (node:53102) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: exercise remains ready on the home pad and starts on departure
ok 18 - exercise remains ready on the home pad and starts on departure
  ---
  duration_ms: 1.074166
  type: 'test'
  ...
# Subtest: passing high above the enemy or home standard does not collect or capture
ok 19 - passing high above the enemy or home standard does not collect or capture
  ---
  duration_ms: 0.191333
  type: 'test'
  ...
# Subtest: swept proximity collects the enemy standard even with endpoints outside its radius
ok 20 - swept proximity collects the enemy standard even with endpoints outside its radius
  ---
  duration_ms: 0.089125
  type: 'test'
  ...
# Subtest: swept return captures once and freezes the completion timer
ok 21 - swept return captures once and freezes the completion timer
  ---
  duration_ms: 0.12775
  type: 'test'
  ...
# Subtest: reset clears a completed attempt, projectiles, hits, and target cooldowns
ok 22 - reset clears a completed attempt, projectiles, hits, and target cooldowns
  ---
  duration_ms: 0.382792
  type: 'test'
  ...
# Subtest: a fired projectile hits a visible nearby target and starts its respawn timer
ok 23 - a fired projectile hits a visible nearby target and starts its respawn timer
  ---
  duration_ms: 20.364125
  type: 'test'
  ...
# Subtest: projectiles expire after their maximum lifetime
ok 24 - projectiles expire after their maximum lifetime
  ---
  duration_ms: 0.342875
  type: 'test'
  ...
# (node:53103) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: charge strength maps 0 to 120 ticks onto 0.3 to 1.0
ok 25 - charge strength maps 0 to 120 ticks onto 0.3 to 1.0
  ---
  duration_ms: 20.558833
  type: 'test'
  ...
# Subtest: fuse starts on release not on press
ok 26 - fuse starts on release not on press
  ---
  duration_ms: 25.945625
  type: 'test'
  ...
# Subtest: moving thrower inherits full velocity
ok 27 - moving thrower inherits full velocity
  ---
  duration_ms: 0.313625
  type: 'test'
  ...
# Subtest: cancel on input clear throws nothing
ok 28 - cancel on input clear throws nothing
  ---
  duration_ms: 0.17825
  type: 'test'
  ...
# Subtest: throw lock blocks a second throw for 60 ticks
ok 29 - throw lock blocks a second throw for 60 ticks
  ---
  duration_ms: 1.32275
  type: 'test'
  ...
# Subtest: impact does not detonate before fuse
ok 30 - impact does not detonate before fuse
  ---
  duration_ms: 7.128458
  type: 'test'
  ...
# Subtest: light grenade jump costs 75 HP and launches
ok 31 - light grenade jump costs 75 HP and launches
  ---
  duration_ms: 12.6845
  type: 'test'
  ...
# Subtest: blocked origin rejects without consuming
ok 32 - blocked origin rejects without consuming
  ---
  duration_ms: 0.1545
  type: 'test'
  ...
# Subtest: owner cap of five live grenades
ok 33 - owner cap of five live grenades
  ---
  duration_ms: 1.024666
  type: 'test'
  ...
# (node:53104) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: throwables config holds every section 2.1 value
ok 34 - throwables config holds every section 2.1 value
  ---
  duration_ms: 0.608291
  type: 'test'
  ...
# Subtest: spawn grants full hand pools per suit
ok 35 - spawn grants full hand pools per suit
  ---
  duration_ms: 0.518917
  type: 'test'
  ...
# Subtest: refit clamps hand pools and grants nothing
ok 36 - refit clamps hand pools and grants nothing
  ---
  duration_ms: 0.113708
  type: 'test'
  ...
# Subtest: restart clears throwable state
ok 37 - restart clears throwable state
  ---
  duration_ms: 0.124583
  type: 'test'
  ...
# Subtest: createPlayer gains full hand pools on the first combat tick and a spent pool stays spent
ok 38 - createPlayer gains full hand pools on the first combat tick and a spent pool stays spent
  ---
  duration_ms: 1.751916
  type: 'test'
  ...
# (node:53105) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: loadout capacities: each suit accepts exactly 3/5/4 held items and rejects one more
ok 39 - loadout capacities: each suit accepts exactly 3/5/4 held items and rejects one more
  ---
  duration_ms: 1.123792
  type: 'test'
  ...
# Subtest: loadout legality: mortar, shield, duplicates and the default presets
ok 40 - loadout legality: mortar, shield, duplicates and the default presets
  ---
  duration_ms: 0.378209
  type: 'test'
  ...
# Subtest: ammo pools exist only for equipped items and match suit capacities
ok 41 - ammo pools exist only for equipped items and match suit capacities
  ---
  duration_ms: 0.478291
  type: 'test'
  ...
# (node:53106) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: mesh triangles and collision samples agree at barycentric interior points
ok 42 - mesh triangles and collision samples agree at barycentric interior points
  ---
  duration_ms: 11.362458
  type: 'test'
  ...
# Subtest: flat skiing creates no motion without input and dissipates existing motion slowly
ok 43 - flat skiing creates no motion without input and dissipates existing motion slowly
  ---
  duration_ms: 2.680084
  type: 'test'
  ...
# Subtest: downhill skiing accelerates with jets off, without a ski-button boost
ok 44 - downhill skiing accelerates with jets off, without a ski-button boost
  ---
  duration_ms: 0.915375
  type: 'test'
  ...
# Subtest: releasing ski while grounded stops high-speed travel immediately without input
ok 45 - releasing ski while grounded stops high-speed travel immediately without input
  ---
  duration_ms: 1.39525
  type: 'test'
  ...
# Subtest: grounded ski-to-walk obeys a new direction and suit speed without residual lateral drift
ok 46 - grounded ski-to-walk obeys a new direction and suit speed without residual lateral drift
  ---
  duration_ms: 0.147167
  type: 'test'
  ...
# Subtest: grounded walking preserves analog magnitude and has no diagonal speed bonus
ok 47 - grounded walking preserves analog magnitude and has no diagonal speed bonus
  ---
  duration_ms: 0.122834
  type: 'test'
  ...
# Subtest: releasing ski holds the boots still on an inclined surface
ok 48 - releasing ski holds the boots still on an inclined surface
  ---
  duration_ms: 2.250583
  type: 'test'
  ...
# Subtest: high-speed landing applies walking control on the contact substep
ok 49 - high-speed landing applies walking control on the contact substep
  ---
  duration_ms: 0.141625
  type: 'test'
  ...
# Subtest: releasing ski in flight preserves momentum until genuine ground contact
ok 50 - releasing ski in flight preserves momentum until genuine ground contact
  ---
  duration_ms: 0.465541
  type: 'test'
  ...
# Subtest: walking can jump with ski released and keeps its takeoff momentum
ok 51 - walking can jump with ski released and keeps its takeoff momentum
  ---
  duration_ms: 0.277167
  type: 'test'
  ...
# Subtest: all armour presets can lift off and exhibit distinct lateral thrust
ok 52 - all armour presets can lift off and exhibit distinct lateral thrust
  ---
  duration_ms: 0.683875
  type: 'test'
  ...
# Subtest: empty held jets stay empty; releasing allows bounded recharge
ok 53 - empty held jets stay empty; releasing allows bounded recharge
  ---
  duration_ms: 4.747833
  type: 'test'
  ...
# Subtest: jump separates from ground and is not snapped down during ascent
ok 54 - jump separates from ground and is not snapped down during ascent
  ---
  duration_ms: 0.18675
  type: 'test'
  ...
# Subtest: airborne momentum persists, and axes have correct camera yaw and no diagonal bonus
ok 55 - airborne momentum persists, and axes have correct camera yaw and no diagonal bonus
  ---
  duration_ms: 0.364333
  type: 'test'
  ...
# Subtest: render cadence does not alter a fixed-step simulation
ok 56 - render cadence does not alter a fixed-step simulation
  ---
  duration_ms: 2.071917
  type: 'test'
  ...
# Subtest: high-speed and varied-input trajectories stay finite and above terrain
ok 57 - high-speed and varied-input trajectories stay finite and above terrain
  ---
  duration_ms: 3.235584
  type: 'test'
  ...
# Subtest: blast-free movement is numerically identical to the pre-combat controller
ok 58 - blast-free movement is numerically identical to the pre-combat controller
  ---
  duration_ms: 16.744292
  type: 'test'
  ...
# Subtest: invalid state recovers to a safe spawn without throwing
ok 59 - invalid state recovers to a safe spawn without throwing
  ---
  duration_ms: 0.097458
  type: 'test'
  ...
# (node:53107) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: slot selection: keys 1-5 select filled slots and never change suit, position, HP, energy or ammo
ok 60 - slot selection: keys 1-5 select filled slots and never change suit, position, HP, energy or ammo
  ---
  duration_ms: 2.017917
  type: 'test'
  ...
# Subtest: switching cannot bypass cadence: cooldown and shot index persist across holster
ok 61 - switching cannot bypass cadence: cooldown and shot index persist across holster
  ---
  duration_ms: 33.889833
  type: 'test'
  ...
# Subtest: chaingun spin-up: no round before 0.30 s and then one round every 12 ticks
ok 62 - chaingun spin-up: no round before 0.30 s and then one round every 12 ticks
  ---
  duration_ms: 2.81125
  type: 'test'
  ...
# Subtest: chaingun spread determinism: indices 0..31 match the section 6 formula and repeat every 16
ok 63 - chaingun spread determinism: indices 0..31 match the section 6 formula and repeat every 16
  ---
  duration_ms: 0.914041
  type: 'test'
  ...
# Subtest: chaingun no tunnelling: a 425 m/s round cannot pass through a target or terrain
ok 64 - chaingun no tunnelling: a 425 m/s round cannot pass through a target or terrain
  ---
  duration_ms: 0.544417
  type: 'test'
  ...
# Subtest: chaingun inheritance: round velocity is aim direction times 425 plus shooter velocity
ok 65 - chaingun inheritance: round velocity is aim direction times 425 plus shooter velocity
  ---
  duration_ms: 0.379042
  type: 'test'
  ...
# Subtest: grenade pre-arm bounce uses the section 6 velocity and deals no damage
ok 66 - grenade pre-arm bounce uses the section 6 velocity and deals no damage
  ---
  duration_ms: 0.502791
  type: 'test'
  ...
# Subtest: grenade post-arm detonation: the first collision at or after 1.0 s detonates once
ok 67 - grenade post-arm detonation: the first collision at or after 1.0 s detonates once
  ---
  duration_ms: 0.337042
  type: 'test'
  ...
# Subtest: mortar timing and size: arms at 2.0 s with a 20 m 160 HP blast
ok 68 - mortar timing and size: arms at 2.0 s with a 20 m 160 HP blast
  ---
  duration_ms: 5.136166
  type: 'test'
  ...
# Subtest: resting arm: a shell at rest detonates on the tick its arming time arrives
ok 69 - resting arm: a shell at rest detonates on the tick its arming time arrives
  ---
  duration_ms: 0.326875
  type: 'test'
  ...
# Subtest: lifetime detonation: an airborne shell detonates once at 10 s
ok 70 - lifetime detonation: an airborne shell detonates once at 10 s
  ---
  duration_ms: 0.750875
  type: 'test'
  ...
# Subtest: grenade jump and mortar jump: self-blast damage and impulse follow suit mass
ok 71 - grenade jump and mortar jump: self-blast damage and impulse follow suit mass
  ---
  duration_ms: 0.443875
  type: 'test'
  ...
# Subtest: owner grace: a young shell misses its owner but its blast still hurts
ok 72 - owner grace: a young shell misses its owner but its blast still hurts
  ---
  duration_ms: 0.671292
  type: 'test'
  ...
# Subtest: nominal range: 45-degree grenade and mortar land within 2% of the flat-ground figures
ok 73 - nominal range: 45-degree grenade and mortar land within 2% of the flat-ground figures
  ---
  duration_ms: 30.33
  type: 'test'
  ...
# Subtest: shield diversion: hostile damage spends energy first and overflow reaches HP
ok 74 - shield diversion: hostile damage spends energy first and overflow reaches HP
  ---
  duration_ms: 0.189125
  type: 'test'
  ...
# Subtest: shield upkeep contention: shield and jets share one pool and do not oscillate at empty
ok 75 - shield upkeep contention: shield and jets share one pool and do not oscillate at empty
  ---
  duration_ms: 1.737625
  type: 'test'
  ...
# Subtest: shield self-blast bypass and lockout: own blast ignores shield and depletion locks reactivation
ok 76 - shield self-blast bypass and lockout: own blast ignores shield and depletion locks reactivation
  ---
  duration_ms: 0.756416
  type: 'test'
  ...
# Subtest: shield legality: a light suit cannot toggle the shield
ok 77 - shield legality: a light suit cannot toggle the shield
  ---
  duration_ms: 0.077166
  type: 'test'
  ...
# Subtest: repair and medical fire is rejected as not implemented and spends nothing
ok 78 - repair and medical fire is rejected as not implemented and spends nothing
  ---
  duration_ms: 0.331333
  type: 'test'
  ...
# Subtest: render cadence: 30/60/144 Hz with all four weapons and shield match
ok 79 - render cadence: 30/60/144 Hz with all four weapons and shield match
  ---
  duration_ms: 22.430375
  type: 'test'
  ...
1..79
# tests 79
# suites 0
# pass 79
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 182.171833
```

## Mandated tests

| Test | Result |
|---|---|
| spawn grants full hand pools per suit | pass |
| station supply refills an empty pool in one second | skipped, no `public/stations.js` |
| interrupted supply discards fractional progress | skipped, no `public/stations.js` |
| refit clamps hand pools and grants nothing | pass |
| restart clears throwable state | pass |
| charge strength maps 0 to 120 ticks onto 0.3 to 1.0 | pass |
| fuse starts on release not on press | pass, every tick through +239 |
| moving thrower inherits full velocity | pass |
| cancel on input clear throws nothing | pass |
| throw lock blocks a second throw for 60 ticks | pass |
| impact does not detonate before fuse | pass |
| light grenade jump costs 75 HP and launches | pass, amended assertions |
| blocked origin rejects without consuming | pass |
| owner cap of five live grenades | pass |
| createPlayer gains full hand pools on the first combat tick and a spent pool stays spent | pass, added for the review |

Extra test, not mandated by name: `throwables config holds every section 2.1 value` (pass). No existing catalogue assertion was extended.

## Skipped rules

- Section 2.13 station supply. While eligible, each carried pool gains one full capacity per second. `handSupply` holds the fraction. Only whole units are granted. Interruption discards the fraction. Spawn and restart grants are implemented. `handSupply` exists and starts at 0. Refit zeroes it.
- Section 2.13: deployed mines and beacons never count against the carried pool. There is no station loop to apply that.
- Section 2.4 rule 7, station half only: an accepted throw does not stop station service or a pending refit. It does cancel an active medkit with reason `fire`.
- F-first station refit. That needs `stations.js`.

Not built, as ordered: mine toss and arming, beacon placement, finder operation, the FIFO explosion queue. Config and the section 2.2 fields for those are present.

## Deviations

- Plan grenade-jump contract said the grenade rests inside the capsule and Light HP is exactly 25. The foreman amended the test. With bounce only, a strength-0.3 throw at pitch −1.45 rests outside the light capsule. Light HP is inside 25–27 and matches `100 - 75·f·C`. This is the recorded plan deviation.
- Heavy and light do not rest at the same offset (different eye height and capsule), so the impulse vectors are not scalar copies. The test checks `|J| / (f·C)`, which is `18` for light and `18 / 1.8` for heavy.
- Rest position is the sphere centre the sweep already returned. A horizontal floor reports the surface, so the radius is added back. Terrain reports the centre. `flyExplosive` adds `radius × normal` for every hit, including terrain, which lifts the centre by another radius. Grenades do not copy that second lift. Copying it drops light `Δv_y` from about 15.41 m/s to 14.80 m/s, under the amended line.
- The vertical plane used by `impact does not detonate before fuse` is swept in `throwables.js` (`sweepSpherePlane` on `{normal, distance}` solids). `sweepProjectile` only accepts horizontal floors `{id, y}`. That plane path must be replaced by the shared collision module when one is merged. Do not leave a second wall sweep in `throwables.js` after that merge. The fixture plane is 1.2 m ahead of the eye. A 3 m plane is not reached in the first 30 ticks of a minimum-strength throw.
- Inheritance is `velocity += 1.0 × playerVelocity`. Comparing a still launch `L` with `L + (10,0,0)` gives `(L+10)−L = 9.999999999999998`. The test accepts ±1e-9. The plan's word is "exactly".
- Pools are granted from `loadouts.js` through `spawnPlayer`, `clearAttempt` and `ensureHandState`, not from `createPlayer`. `recover()` in `physics.js` assigns a fresh player without deleting extra keys, so hand fields survive an invalid-state recovery.
- Bounce-notice thresholds (2 m/s, at most once per 12 ticks) are constants in `throwables.js`. They are section 2.11, not fields on `THROWABLES`.
- Section 2.4 rule 9 says the grenade enqueues an explosion. Increment 2 forbids the queue, so this uses one `explodeDisc` call and emits `throwable_detonated` with `causeExplosionId: null`.

## Commit

Not committed. The sandbox refused the index lock. Exit 128:

```
fatal: Unable to create '/Users/llm/projects/longfeud/.git/worktrees/longfeud-equipment-lf-throw-t12/index.lock': Operation not permitted
```

`git add -- public/weapons.js` failed before the index changed. `git commit` was not reached. No retry, no new `.git`, no remote, no push. Increments 1 and 2, the review revision, and this report are plain files in the worktree.

Suggested split when the lock is allowed:

1. Increment 1: `public/weapons.js`, `public/loadouts.js`, `tests/hand-pools.test.mjs`, and the pool parts of `public/game.js` (`throwables` / `beacons` on `createGame`, `spawnPlayer`, `clearAttempt`).
2. Increment 2: `public/throwables.js`, `public/combat.js`, `public/input.js`, `tests/hand-grenade.test.mjs`, `tests/fixtures/hand-grenade.mjs`, and `releaseChargeOnFreeze` in `public/game.js`.
3. This report.

## Open questions

- Station refill waits on `public/stations.js`.
- `main.js` does not call `spawnPlayer`. The new test covers the first-tick backfill and a spent pool.
- G is wired in `input.js` and was not exercised in a browser.
- When a shared collision module lands, delete `sweepSpherePlane` and send vertical walls through that module.
