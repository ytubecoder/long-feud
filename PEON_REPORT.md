# PEON_REPORT: throwables increments 1 and 2

Branch `peon/lf-throw-t12`. Increments 1 and 2 of `docs/plans/PLAN_THROWABLES_AND_TARGETING.md` (sections 2.1–2.4, 2.12, 2.13 as they apply). Mines, beacons, the finder and the explosion queue are not built. No push.

## What changed

Increment 1, configuration and carried pools:

- `public/weapons.js`: `THROWABLES` and `FINDER` (`version: 'lf-throwables-1'`), every section 2.1 number with a unit comment, referenced from `COMBAT_CONFIG`. Default presets, slot counts and `COMBAT_CONFIG_VERSION` are unchanged. Finder is not a held item.
- `public/loadouts.js`: `handPoolsFor`, `grantSpawnHand`, `ensureHandState` (no refill if `player.hand` already exists), `refitHandPools`. Refit clamps to the new suit, grants nothing, keeps `throwReadyTick` and `finderCueReadyTick`, cancels a charge with reason `refit` when a game is passed, and zeroes `handSupply`.
- `public/game.js`: `createGame` owns `throwables: []` and `beacons: []`, so Restart clears them. `spawnPlayer` and `clearAttempt` grant full pools. `clearAttempt` grants onto the fresh player before it deletes keys the fresh object lacks.
- `tests/hand-pools.test.mjs`.

Hand fields are not on `createPlayer`. `public/physics.js` is outside the allowlist, and it copies only selected loadout fields. `public/main.js` still does `createPlayer` plus `resetGame`, so the first combat tick calls `ensureHandState` when `player.hand` is missing.

Increment 2, hand grenade and G:

- `public/throwables.js` (new): charge, cancel, release, obstructed origin, owner and world caps, flight, fuse detonation through the existing single-pass `explodeDisc`.
- `public/combat.js`: `resolveHandGrenade` at the end of `beginCombatTick` (tick-start pose, after `tryFire`). `advanceHandGrenades` in `endCombatTick` after projectiles are kept and before the medkit heal.
- `public/input.js`: `KeyG` only. Sample fields `grenadeHeld`, `grenadePressed`, `grenadeReleased`. `clear()` drops held and both edges, and a later key-up does not emit a release. Key repeat does not emit a new press. No M, B or touch Grenade button.
- `public/game.js`: `releaseChargeOnFreeze` after the tick. Death cancels with reason `death`. Phase `complete` or `failed` cancels with reason `frozen`. The early frozen return still sets `events = []` and does not emit again.
- `tests/hand-grenade.test.mjs`, `tests/fixtures/hand-grenade.mjs`.

## Why

The plan's increment 1 stores suit pools and the actor fields later increments read. Increment 2 is the hand-grenade rules in 2.4: charge on press or hold, strength `0.3 + 0.7 × k / 120` capped at 120 ticks, fuse 240 ticks from release, launch `30·s·u + playerVelocity`, blocked origin, caps 5 and 32, throw lock 60, bounce `0.75` tangent and `0.15` restitution, rest under 0.5 m/s on a static support, detonate at `fuseTick` with a 75 HP / 10 m / 18 m/s blast.

## How verified

Command: `npm test` (package script `node --test tests/*.test.mjs`). Exit code 0. 78 passed, 0 failed. That includes every pre-existing test. No browser. `input.js` needs a DOM, so the G key path is not executed by node; the simulation tests pass samples directly.

```
> long-feud-movement-demo@0.1.0 test
> node --test tests/*.test.mjs

(node:27762) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
TAP version 13
# (node:27763) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: ski sound requires ground contact and held ski; wind remains audible in flight
ok 1 - ski sound requires ground contact and held ski; wind remains audible in flight
  ---
  duration_ms: 0.882125
  type: 'test'
  ...
# Subtest: ground contact mix follows tangent speed, while vertical falling contributes to wind
ok 2 - ground contact mix follows tangent speed, while vertical falling contributes to wind
  ---
  duration_ms: 0.156417
  type: 'test'
  ...
# Subtest: jet audio follows actual thrust, independent of speed or stored energy
ok 3 - jet audio follows actual thrust, independent of speed or stored energy
  ---
  duration_ms: 0.191125
  type: 'test'
  ...
# Subtest: paused state is silent and movement layers remain bounded at exceptional speeds
ok 4 - paused state is silent and movement layers remain bounded at exceptional speeds
  ---
  duration_ms: 1.335125
  type: 'test'
  ...
# Subtest: landing responds to incoming normal velocity and ignores tangential travel
ok 5 - landing responds to incoming normal velocity and ignores tangential travel
  ---
  duration_ms: 0.198041
  type: 'test'
  ...
# (node:27764) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: disc jump spends one disc and health and leaves the ground without jump or jet
ok 6 - disc jump spends one disc and health and leaves the ground without jump or jet
  ---
  duration_ms: 22.851459
  type: 'test'
  ...
# Subtest: closer exposed blast deals strictly more damage and impulse than a farther one
ok 7 - closer exposed blast deals strictly more damage and impulse than a farther one
  ---
  duration_ms: 1.100084
  type: 'test'
  ...
# Subtest: medium and heavy blast impulse is the light impulse divided by suit mass
ok 8 - medium and heavy blast impulse is the light impulse divided by suit mass
  ---
  duration_ms: 0.631041
  type: 'test'
  ...
# Subtest: blast launch survives ski-off walking and landing still stops
ok 9 - blast launch survives ski-off walking and landing still stops
  ---
  duration_ms: 0.250583
  type: 'test'
  ...
# Subtest: terrain between a blast and the player blocks damage and impulse
ok 10 - terrain between a blast and the player blocks damage and impulse
  ---
  duration_ms: 0.34475
  type: 'test'
  ...
# Subtest: one explosion applies one damage event per target
ok 11 - one explosion applies one damage event per target
  ---
  duration_ms: 1.0865
  type: 'test'
  ...
# Subtest: disc speed, inheritance, expiry, cooldown and empty ammo follow the launcher
ok 12 - disc speed, inheritance, expiry, cooldown and empty ammo follow the launcher
  ---
  duration_ms: 22.023541
  type: 'test'
  ...
# Subtest: a disc cannot pass through terrain or a practice target between ticks
ok 13 - a disc cannot pass through terrain or a practice target between ticks
  ---
  duration_ms: 0.845208
  type: 'test'
  ...
# Subtest: default jet drain, recharge and trajectory match the normalised energy pool
ok 14 - default jet drain, recharge and trajectory match the normalised energy pool
  ---
  duration_ms: 3.62275
  type: 'test'
  ...
# Subtest: medkit heals once, stops on damage, and does not overheal
ok 15 - medkit heals once, stops on damage, and does not overheal
  ---
  duration_ms: 2.464958
  type: 'test'
  ...
# Subtest: a lethal self-blast fails the attempt once and reset clears combat state
ok 16 - a lethal self-blast fails the attempt once and reset clears combat state
  ---
  duration_ms: 0.394875
  type: 'test'
  ...
# Subtest: render cadence does not change the combat simulation
ok 17 - render cadence does not change the combat simulation
  ---
  duration_ms: 21.693625
  type: 'test'
  ...
# (node:27765) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: exercise remains ready on the home pad and starts on departure
ok 18 - exercise remains ready on the home pad and starts on departure
  ---
  duration_ms: 1.070834
  type: 'test'
  ...
# Subtest: passing high above the enemy or home standard does not collect or capture
ok 19 - passing high above the enemy or home standard does not collect or capture
  ---
  duration_ms: 0.188916
  type: 'test'
  ...
# Subtest: swept proximity collects the enemy standard even with endpoints outside its radius
ok 20 - swept proximity collects the enemy standard even with endpoints outside its radius
  ---
  duration_ms: 0.088083
  type: 'test'
  ...
# Subtest: swept return captures once and freezes the completion timer
ok 21 - swept return captures once and freezes the completion timer
  ---
  duration_ms: 0.126083
  type: 'test'
  ...
# Subtest: reset clears a completed attempt, projectiles, hits, and target cooldowns
ok 22 - reset clears a completed attempt, projectiles, hits, and target cooldowns
  ---
  duration_ms: 0.379167
  type: 'test'
  ...
# Subtest: a fired projectile hits a visible nearby target and starts its respawn timer
ok 23 - a fired projectile hits a visible nearby target and starts its respawn timer
  ---
  duration_ms: 21.113625
  type: 'test'
  ...
# Subtest: projectiles expire after their maximum lifetime
ok 24 - projectiles expire after their maximum lifetime
  ---
  duration_ms: 0.501708
  type: 'test'
  ...
# (node:27766) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: charge strength maps 0 to 120 ticks onto 0.3 to 1.0
ok 25 - charge strength maps 0 to 120 ticks onto 0.3 to 1.0
  ---
  duration_ms: 16.619709
  type: 'test'
  ...
# Subtest: fuse starts on release not on press
ok 26 - fuse starts on release not on press
  ---
  duration_ms: 27.704334
  type: 'test'
  ...
# Subtest: moving thrower inherits full velocity
ok 27 - moving thrower inherits full velocity
  ---
  duration_ms: 0.3575
  type: 'test'
  ...
# Subtest: cancel on input clear throws nothing
ok 28 - cancel on input clear throws nothing
  ---
  duration_ms: 0.168
  type: 'test'
  ...
# Subtest: throw lock blocks a second throw for 60 ticks
ok 29 - throw lock blocks a second throw for 60 ticks
  ---
  duration_ms: 3.32375
  type: 'test'
  ...
# Subtest: impact does not detonate before fuse
ok 30 - impact does not detonate before fuse
  ---
  duration_ms: 5.576458
  type: 'test'
  ...
# Subtest: light grenade jump costs 75 HP and launches
ok 31 - light grenade jump costs 75 HP and launches
  ---
  duration_ms: 10.636667
  type: 'test'
  ...
# Subtest: blocked origin rejects without consuming
ok 32 - blocked origin rejects without consuming
  ---
  duration_ms: 0.149167
  type: 'test'
  ...
# Subtest: owner cap of five live grenades
ok 33 - owner cap of five live grenades
  ---
  duration_ms: 1.528625
  type: 'test'
  ...
# (node:27767) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: throwables config holds every section 2.1 value
ok 34 - throwables config holds every section 2.1 value
  ---
  duration_ms: 0.602625
  type: 'test'
  ...
# Subtest: spawn grants full hand pools per suit
ok 35 - spawn grants full hand pools per suit
  ---
  duration_ms: 0.525959
  type: 'test'
  ...
# Subtest: refit clamps hand pools and grants nothing
ok 36 - refit clamps hand pools and grants nothing
  ---
  duration_ms: 0.299875
  type: 'test'
  ...
# Subtest: restart clears throwable state
ok 37 - restart clears throwable state
  ---
  duration_ms: 0.1875
  type: 'test'
  ...
# (node:27768) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: loadout capacities: each suit accepts exactly 3/5/4 held items and rejects one more
ok 38 - loadout capacities: each suit accepts exactly 3/5/4 held items and rejects one more
  ---
  duration_ms: 1.622208
  type: 'test'
  ...
# Subtest: loadout legality: mortar, shield, duplicates and the default presets
ok 39 - loadout legality: mortar, shield, duplicates and the default presets
  ---
  duration_ms: 0.342791
  type: 'test'
  ...
# Subtest: ammo pools exist only for equipped items and match suit capacities
ok 40 - ammo pools exist only for equipped items and match suit capacities
  ---
  duration_ms: 0.632708
  type: 'test'
  ...
# (node:27769) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: mesh triangles and collision samples agree at barycentric interior points
ok 41 - mesh triangles and collision samples agree at barycentric interior points
  ---
  duration_ms: 12.642792
  type: 'test'
  ...
# Subtest: flat skiing creates no motion without input and dissipates existing motion slowly
ok 42 - flat skiing creates no motion without input and dissipates existing motion slowly
  ---
  duration_ms: 1.851375
  type: 'test'
  ...
# Subtest: downhill skiing accelerates with jets off, without a ski-button boost
ok 43 - downhill skiing accelerates with jets off, without a ski-button boost
  ---
  duration_ms: 1.163833
  type: 'test'
  ...
# Subtest: releasing ski while grounded stops high-speed travel immediately without input
ok 44 - releasing ski while grounded stops high-speed travel immediately without input
  ---
  duration_ms: 1.516708
  type: 'test'
  ...
# Subtest: grounded ski-to-walk obeys a new direction and suit speed without residual lateral drift
ok 45 - grounded ski-to-walk obeys a new direction and suit speed without residual lateral drift
  ---
  duration_ms: 0.325542
  type: 'test'
  ...
# Subtest: grounded walking preserves analog magnitude and has no diagonal speed bonus
ok 46 - grounded walking preserves analog magnitude and has no diagonal speed bonus
  ---
  duration_ms: 0.268375
  type: 'test'
  ...
# Subtest: releasing ski holds the boots still on an inclined surface
ok 47 - releasing ski holds the boots still on an inclined surface
  ---
  duration_ms: 2.45
  type: 'test'
  ...
# Subtest: high-speed landing applies walking control on the contact substep
ok 48 - high-speed landing applies walking control on the contact substep
  ---
  duration_ms: 0.14975
  type: 'test'
  ...
# Subtest: releasing ski in flight preserves momentum until genuine ground contact
ok 49 - releasing ski in flight preserves momentum until genuine ground contact
  ---
  duration_ms: 0.498833
  type: 'test'
  ...
# Subtest: walking can jump with ski released and keeps its takeoff momentum
ok 50 - walking can jump with ski released and keeps its takeoff momentum
  ---
  duration_ms: 0.291125
  type: 'test'
  ...
# Subtest: all armour presets can lift off and exhibit distinct lateral thrust
ok 51 - all armour presets can lift off and exhibit distinct lateral thrust
  ---
  duration_ms: 0.7495
  type: 'test'
  ...
# Subtest: empty held jets stay empty; releasing allows bounded recharge
ok 52 - empty held jets stay empty; releasing allows bounded recharge
  ---
  duration_ms: 3.424583
  type: 'test'
  ...
# Subtest: jump separates from ground and is not snapped down during ascent
ok 53 - jump separates from ground and is not snapped down during ascent
  ---
  duration_ms: 0.09825
  type: 'test'
  ...
# Subtest: airborne momentum persists, and axes have correct camera yaw and no diagonal bonus
ok 54 - airborne momentum persists, and axes have correct camera yaw and no diagonal bonus
  ---
  duration_ms: 0.217542
  type: 'test'
  ...
# Subtest: render cadence does not alter a fixed-step simulation
ok 55 - render cadence does not alter a fixed-step simulation
  ---
  duration_ms: 1.970458
  type: 'test'
  ...
# Subtest: high-speed and varied-input trajectories stay finite and above terrain
ok 56 - high-speed and varied-input trajectories stay finite and above terrain
  ---
  duration_ms: 3.3785
  type: 'test'
  ...
# Subtest: blast-free movement is numerically identical to the pre-combat controller
ok 57 - blast-free movement is numerically identical to the pre-combat controller
  ---
  duration_ms: 16.120833
  type: 'test'
  ...
# Subtest: invalid state recovers to a safe spawn without throwing
ok 58 - invalid state recovers to a safe spawn without throwing
  ---
  duration_ms: 0.091709
  type: 'test'
  ...
# (node:27770) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: slot selection: keys 1-5 select filled slots and never change suit, position, HP, energy or ammo
ok 59 - slot selection: keys 1-5 select filled slots and never change suit, position, HP, energy or ammo
  ---
  duration_ms: 2.000959
  type: 'test'
  ...
# Subtest: switching cannot bypass cadence: cooldown and shot index persist across holster
ok 60 - switching cannot bypass cadence: cooldown and shot index persist across holster
  ---
  duration_ms: 33.083833
  type: 'test'
  ...
# Subtest: chaingun spin-up: no round before 0.30 s and then one round every 12 ticks
ok 61 - chaingun spin-up: no round before 0.30 s and then one round every 12 ticks
  ---
  duration_ms: 1.828916
  type: 'test'
  ...
# Subtest: chaingun spread determinism: indices 0..31 match the section 6 formula and repeat every 16
ok 62 - chaingun spread determinism: indices 0..31 match the section 6 formula and repeat every 16
  ---
  duration_ms: 0.727417
  type: 'test'
  ...
# Subtest: chaingun no tunnelling: a 425 m/s round cannot pass through a target or terrain
ok 63 - chaingun no tunnelling: a 425 m/s round cannot pass through a target or terrain
  ---
  duration_ms: 0.522167
  type: 'test'
  ...
# Subtest: chaingun inheritance: round velocity is aim direction times 425 plus shooter velocity
ok 64 - chaingun inheritance: round velocity is aim direction times 425 plus shooter velocity
  ---
  duration_ms: 0.179125
  type: 'test'
  ...
# Subtest: grenade pre-arm bounce uses the section 6 velocity and deals no damage
ok 65 - grenade pre-arm bounce uses the section 6 velocity and deals no damage
  ---
  duration_ms: 0.571583
  type: 'test'
  ...
# Subtest: grenade post-arm detonation: the first collision at or after 1.0 s detonates once
ok 66 - grenade post-arm detonation: the first collision at or after 1.0 s detonates once
  ---
  duration_ms: 0.340625
  type: 'test'
  ...
# Subtest: mortar timing and size: arms at 2.0 s with a 20 m 160 HP blast
ok 67 - mortar timing and size: arms at 2.0 s with a 20 m 160 HP blast
  ---
  duration_ms: 5.108792
  type: 'test'
  ...
# Subtest: resting arm: a shell at rest detonates on the tick its arming time arrives
ok 68 - resting arm: a shell at rest detonates on the tick its arming time arrives
  ---
  duration_ms: 0.326333
  type: 'test'
  ...
# Subtest: lifetime detonation: an airborne shell detonates once at 10 s
ok 69 - lifetime detonation: an airborne shell detonates once at 10 s
  ---
  duration_ms: 0.269833
  type: 'test'
  ...
# Subtest: grenade jump and mortar jump: self-blast damage and impulse follow suit mass
ok 70 - grenade jump and mortar jump: self-blast damage and impulse follow suit mass
  ---
  duration_ms: 0.936125
  type: 'test'
  ...
# Subtest: owner grace: a young shell misses its owner but its blast still hurts
ok 71 - owner grace: a young shell misses its owner but its blast still hurts
  ---
  duration_ms: 0.67775
  type: 'test'
  ...
# Subtest: nominal range: 45-degree grenade and mortar land within 2% of the flat-ground figures
ok 72 - nominal range: 45-degree grenade and mortar land within 2% of the flat-ground figures
  ---
  duration_ms: 29.111334
  type: 'test'
  ...
# Subtest: shield diversion: hostile damage spends energy first and overflow reaches HP
ok 73 - shield diversion: hostile damage spends energy first and overflow reaches HP
  ---
  duration_ms: 0.189375
  type: 'test'
  ...
# Subtest: shield upkeep contention: shield and jets share one pool and do not oscillate at empty
ok 74 - shield upkeep contention: shield and jets share one pool and do not oscillate at empty
  ---
  duration_ms: 1.927958
  type: 'test'
  ...
# Subtest: shield self-blast bypass and lockout: own blast ignores shield and depletion locks reactivation
ok 75 - shield self-blast bypass and lockout: own blast ignores shield and depletion locks reactivation
  ---
  duration_ms: 0.82225
  type: 'test'
  ...
# Subtest: shield legality: a light suit cannot toggle the shield
ok 76 - shield legality: a light suit cannot toggle the shield
  ---
  duration_ms: 0.114334
  type: 'test'
  ...
# Subtest: repair and medical fire is rejected as not implemented and spends nothing
ok 77 - repair and medical fire is rejected as not implemented and spends nothing
  ---
  duration_ms: 0.279125
  type: 'test'
  ...
# Subtest: render cadence: 30/60/144 Hz with all four weapons and shield match
ok 78 - render cadence: 30/60/144 Hz with all four weapons and shield match
  ---
  duration_ms: 20.716208
  type: 'test'
  ...
1..78
# tests 78
# suites 0
# pass 78
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 173.881875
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
| fuse starts on release not on press | pass |
| moving thrower inherits full velocity | pass |
| cancel on input clear throws nothing | pass |
| throw lock blocks a second throw for 60 ticks | pass |
| impact does not detonate before fuse | pass |
| light grenade jump costs 75 HP and launches | pass |
| blocked origin rejects without consuming | pass |
| owner cap of five live grenades | pass |

Extra test, not mandated by name: `throwables config holds every section 2.1 value` (pass). No existing catalogue assertion was extended.

## Skipped rules

- Section 2.13 station supply. While eligible, each carried pool gains one full capacity per second. `handSupply` holds the fraction. Only whole units are granted. Interruption discards the fraction. Spawn and restart grants are implemented. `handSupply` exists and starts at 0. Refit zeroes it.
- Section 2.13: deployed mines and beacons never count against the carried pool. There is no station loop to apply that.
- Section 2.4 rule 7, station half only: an accepted throw does not stop station service or a pending refit, because there is no station service. It does cancel an active medkit with reason `fire`.
- F-first station refit. That needs `stations.js` and is increment 3.

Not built, as ordered: mine toss and arming, beacon placement, finder operation, the FIFO explosion queue. Grenade blasts call `explodeDisc` once. Config and the section 2.2 fields for mines, beacons and the finder are present so later increments can fill them.

## Deviations

- Pools are granted from `loadouts.js` through `spawnPlayer`, `clearAttempt` and `ensureHandState`, not from `createPlayer`. `physics.js` is not editable. `recover()` in `physics.js` assigns a fresh player without deleting extra keys, so hand fields survive an invalid-state recovery.
- `sweepProjectile` solids are horizontal floors `{id, y}` only. Vertical test walls are `{normal, distance}` planes swept in `throwables.js` and are not passed into `sweepProjectile`.
- Bounce-notice thresholds from section 2.11 (2 m/s, at most once per 12 ticks) are constants in `throwables.js`. They are not fields on `THROWABLES`, which is the section 2.1 table.
- Inheritance is `velocity += 1.0 × playerVelocity`. Comparing a still launch `L` with `L + (10,0,0)` gives `(L+10)−L = 9.999999999999998`. The test accepts ±1e-9 and also checks each component against `a + (10,0,0)` at the same tolerance. The plan's word is "exactly".
- Pure bounce does not meet the grenade-jump contract. A strength-0.3 throw at pitch −1.45 leaves the hand 0.16 m to the side with about 1.44 m/s of horizontal speed. The first ground hop (restitution 0.15, tangent retention 0.75) rests near 0.45 m from the light axis. The light radius is 0.35 m, so damage would not be exactly 75. Owner grace is 30 ticks, and the hop happens inside that window, so the body does not stop it. Flight therefore pins a grenade on the first static support contact whose rest position is already inside its owner's capsule (`trappedByOwner` in `public/throwables.js`). With that pin, Light ends at HP 25, impulse.y ≥ 15, grounded false, and Heavy's impulse speed is `18/1.8`. A wall or a landing outside the capsule still bounces with the written formula.
- Rest placement matches `flyExplosive`: the sweep point for terrain is already the sphere centre, then the code adds `radius × normal`. That extra lift is what puts the pinned look-down grenade inside the capsule.
- The wall fixture uses a plane 1.2 m in front of the eye. A 3 m plane is not reached in the first 30 ticks of a minimum-strength throw (horizontal speed about 8.7 m/s). The logged bounce matches the formula, and the grenade still detonates only at the fuse tick.
- Section 2.4 rule 9 says the grenade enqueues an explosion. Increment 2 forbids the queue, so this uses one `explodeDisc` call and emits `throwable_detonated` with `causeExplosionId: null`.

## Commit

Not committed. One attempt, increment 1 paths only (`public/weapons.js`, `public/loadouts.js`, `public/game.js`, `tests/hand-pools.test.mjs`), author and committer `Long Feud Agent <long-feud-agent@users.noreply.github.com>`. Exit 128:

```
fatal: Unable to create '/Users/llm/projects/longfeud/.git/worktrees/longfeud-equipment-lf-throw-t12/index.lock': Operation not permitted
```

The index was not updated. No retry, no new `.git`, no remote, no push. The worktree holds both increments plus this report as plain files.

Suggested split when the lock is allowed:

1. Increment 1: `public/weapons.js`, `public/loadouts.js`, `tests/hand-pools.test.mjs`, and the pool parts of `public/game.js` (`throwables`/`beacons` on `createGame`, `spawnPlayer`, `clearAttempt`).
2. Increment 2: `public/throwables.js`, `public/combat.js`, `public/input.js`, `tests/hand-grenade.test.mjs`, `tests/fixtures/hand-grenade.mjs`, and the freeze hook in `public/game.js` (`cancelHandCharge`, `releaseChargeOnFreeze`).
3. This report.

`public/game.js` contains both increments, so a path-only split needs a checkout edit around `releaseChargeOnFreeze`.

## Open questions

- Should the owner-capsule pin stay? It is the only way the written launch and bounce numbers meet "rests inside the capsule" and HP exactly 25. Removing it makes `light grenade jump costs 75 HP and launches` fail.
- Station refill waits on `public/stations.js`.
- `main.js` does not call `spawnPlayer`. The first combat tick backfills hand state. A spent pool is not refilled.
- G is wired in `input.js` and was not exercised in a browser.
