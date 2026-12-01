# PEON_REPORT

Branch `peon/lf-throw-t63`. Increments 6 and 3 of `docs/plans/PLAN_THROWABLES_AND_TARGETING.md` are in the working tree. Git commit did not run: the sandbox cannot create `index.lock` in the worktree git dir. No workaround was used (no extra `.git`, no remote, no push). The foreman needs to commit.

## Commit attempt

```
fatal: Unable to create '/Users/llm/projects/longfeud/.git/worktrees/longfeud-equipment-lf-throw-t63/index.lock': Operation not permitted
fatal: Unable to create '/Users/llm/projects/longfeud/.git/worktrees/longfeud-equipment-lf-throw-t63/index.lock': Operation not permitted
```

A direct write probe of that directory failed the same way: `touch: .../index.lock's directory: Operation not permitted`.

Both increments are mixed in the shared files because the increment-6 commit was blocked before increment 3 was written. Suggested split, if the foreman makes two commits:

- Increment 6: explosion queue, mine flight/settle/arm/trigger, M key, `tests/mines.test.mjs`, `tests/explosion-queue.test.mjs`, `tests/fixtures/mines.mjs`, and the queue arrays in `public/game.js`.
- Increment 3: beacon place/expiry/removal, B key, `beaconRemovePressed`, `tests/beacons.test.mjs`.

Identity requested for both: `Long Feud Agent <long-feud-agent@users.noreply.github.com>` as author and committer.

## What changed

`public/throwables.js` now tosses, flies, settles, arms, fizzles and triggers proximity mines, and places, expires and removes marker beacons. Hand-grenade fuse expiry enqueues one explosion (`sourceKind: 'handGrenade'`, time of impact 1, `causeExplosionId` null) and `throwable_detonated` is emitted when that entry resolves.

`public/combat.js` owns the FIFO. `enqueueExplosion` assigns `game.nextId`. This tick's primaries sort by `(timeOfImpact, sourceId)` and append after any carry-over prefix. Chains append at the tail. Resolution stops at 128; leftovers stay at the head next tick and are not merged into the new sort. Bullet chips and proximity triggers join by time of impact and do not spend the budget. `explodeDisc` is unchanged for direct callers: it still uses `game.explosionId` and omits `causeExplosionId`. Queued blasts pass `options.queue`.

`public/game.js` initialises `explosionQueue` and `explosionIncoming`. `public/input.js` adds KeyM and KeyB edges. `sample()` returns `beaconRemovePressed: false`. There is no KeyF binding.

## Why

Section 2.4 rule 9 requires the grenade to enqueue. Sections 2.5 and 2.6 are the mine and the scoped chain. Section 2.7 is the beacon. Station refit cannot be built: `public/stations.js` does not exist. Removal is `resolveBeaconRemoval`, driven by `beaconRemovePressed`.

## Mandated tests

Increment 6, all pass:

- `mine arms only after 120 continuous resting ticks` — pass
- `a bump resets settling` — pass
- `unsettled mine fizzles at 10 s without blast` — pass
- `crowded mine fizzles` — pass
- `hostile within 2.5 m triggers; owner and friend do not` — pass
- `trigger needs line of sight` — pass
- `fast hostile cannot skip the trigger` — pass
- `invalid toss consumes nothing` — pass
- `disc on own mine gives two accounted blasts` — pass
- `a mine detonates once under simultaneous blasts` — pass
- `mine blast alone does not chain an intact mine` — pass
- `cover blocks mine damage` — pass
- `friendly policy holds through chains` — pass
- `queue bound carries over in order` — pass
- `light mine self-blast at zero distance is lethal` — pass

Increment 3:

- `beacon places on flat ground within 3 m` — pass
- `invalid placement consumes nothing` — pass
- `owner cap of three deployed` — pass
- `F prefers the station inside the service volume` — skipped
- `F removes an aimed own beacon outside stations` — pass
- `beacon expires at 120 s` — pass
- `hostile blast destroys beacon; friendly does nothing` — pass
- `refit does not duplicate deployed beacons` — pass

`tests/hand-grenade.test.mjs` was not edited. Every existing grenade assertion still passes, including fuse tick and `throwable_detonated`.

## Skipped because stations are absent

- Section 2.7 rule 2, station half: an F press does not call a station path, and feet inside a service volume cannot take priority.
- Mandated test `F prefers the station inside the service volume`.
- Section 2.13 station supply. Deployed beacons are not refilled by a station. The owner-cap and refit tests write `player.hand.beacon` back to the suit capacity to stand in for a full refill. `refitHandPools` itself only clamps the carried pool.
- Section 2.12 row "F station-first then beacon removal" is only the removal half, and only via `beaconRemovePressed`.
- HUD copy `F — Remove beacon` is presentation (increment 7) and was left alone.

## Deviations

- Queue time of impact for a projectile hit is the fractional `hit.t` in `[0, 1]`. Impact events are still ordered by absolute age. Mixing absolute age into the queue would let an older disc resolve after a same-tick grenade fuse.
- A mine explosion's origin is the mine centre. The written neighbour formula needs centre separation 0.5 m so `d = 0.35`. Surface bias would change that distance.
- "HP loss equals the sum" at about 3 m: a disc (75 HP, 7.5 m) plus a mine (110 HP, 10 m) is more than a light suit's 100 HP, so the second blast is clamped by remaining HP. The test asserts each `rawDamage = maxDamage * falloff * coverage` and that HP loss equals the sum of the clamped `hpDamage` values. There is no combination multiplier.
- The intact-neighbour shot is a chaingun round into a mine with 10 HP. A disc at 0.5 m would also damage the survivor (blast radius 7.5 m) and the written `3.4625` would no longer be the mine term alone. With the bullet, the survivor stays at `30 - 110 * (1 - 0.35/10) * 0.25`. Pre-damaged to 20 HP, it chains.
- The fast hostile is the end-of-tick pose: capsule 1 m above the mine, velocity 200 m/s. Actors are not integrated. Section 2.5 rule 7 says there is no swept trigger.
- Disc flight still ignores vertical planes (existing sweep). The cover test detonates the disc on a practice target on the near side of the plane. The plane blocks the ray to the mine, and the mine stays at 30 HP.
- A dead M or B press emits no rejection. `beginCombatTick` returns before toss and placement when the player is dead or the phase is frozen. The dead reason exists on the resolver for a direct call.
- Beacon target point is `position + 0.30·n`. Position is `hit + 0.02·n`, so the point is 0.32 m above the surface. The place test asserts that formula.
- Aiming a light eye (1.7 m) at flat ground 2.5 m away is a slant of about 3.02 m. The placement ray is 3.0 m, so that aim rejects with `no_surface` and consumes nothing. The successful place aims at ground 2.0 m away, which the ray reaches.
- Expiry is `expireTick = placedTick + 14400`. The press is applied after the tick increment, so the first place lands on tick 1. The beacon is present at `placedTick + 14399` and removed on `placedTick + 14400`. Absolute ticks 14399 and 14400 would require a place at tick 0.
- Beacon clearance uses a strict less-than: distance under 1.0 m from a beacon or mine, or capsule surface under 0.3 m, is crowded. Exactly 1.0 m and exactly 0.3 m are allowed. Mine arming still uses `<= 1.0`. The 0.8 m case is crowded either way.
- The placing actor's own capsule is excluded from beacon clearance, so a beacon can be placed at their feet. Other actors still crowd.
- `placement_rejected` carries `item: 'beacon'` plus `reason`. The plan names the event and the reasons.
- Point-target damage to a mine or beacon does not emit `damage_applied`. Destruction is the chain explosion or `beacon_destroyed`.
- No HUD, audio, `standalone.html`, or `public/stations.js` changes. Those stay for later increments.

## How it was verified

`npm test` (`node --test tests/*.test.mjs`): 110 tests, 109 pass, 1 skipped, 0 fail. Raw output:

```

> long-feud-movement-demo@0.1.0 test
> node --test tests/*.test.mjs

(node:84262) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
TAP version 13
# (node:84263) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: ski sound requires ground contact and held ski; wind remains audible in flight
ok 1 - ski sound requires ground contact and held ski; wind remains audible in flight
  ---
  duration_ms: 0.434125
  type: 'test'
  ...
# Subtest: ground contact mix follows tangent speed, while vertical falling contributes to wind
ok 2 - ground contact mix follows tangent speed, while vertical falling contributes to wind
  ---
  duration_ms: 0.068333
  type: 'test'
  ...
# Subtest: jet audio follows actual thrust, independent of speed or stored energy
ok 3 - jet audio follows actual thrust, independent of speed or stored energy
  ---
  duration_ms: 0.089042
  type: 'test'
  ...
# Subtest: paused state is silent and movement layers remain bounded at exceptional speeds
ok 4 - paused state is silent and movement layers remain bounded at exceptional speeds
  ---
  duration_ms: 0.905667
  type: 'test'
  ...
# Subtest: landing responds to incoming normal velocity and ignores tangential travel
ok 5 - landing responds to incoming normal velocity and ignores tangential travel
  ---
  duration_ms: 0.207541
  type: 'test'
  ...
# (node:84264) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: beacon places on flat ground within 3 m
ok 6 - beacon places on flat ground within 3 m
  ---
  duration_ms: 33.446542
  type: 'test'
  ...
# Subtest: invalid placement consumes nothing
ok 7 - invalid placement consumes nothing
  ---
  duration_ms: 3.807791
  type: 'test'
  ...
# Subtest: owner cap of three deployed
ok 8 - owner cap of three deployed
  ---
  duration_ms: 2.579625
  type: 'test'
  ...
# Subtest: F prefers the station inside the service volume
ok 9 - F prefers the station inside the service volume # SKIP
  ---
  duration_ms: 0.117458
  type: 'test'
  ...
# Subtest: F removes an aimed own beacon outside stations
ok 10 - F removes an aimed own beacon outside stations
  ---
  duration_ms: 1.115458
  type: 'test'
  ...
# Subtest: beacon expires at 120 s
ok 11 - beacon expires at 120 s
  ---
  duration_ms: 44.844291
  type: 'test'
  ...
# Subtest: hostile blast destroys beacon; friendly does nothing
ok 12 - hostile blast destroys beacon; friendly does nothing
  ---
  duration_ms: 6.357334
  type: 'test'
  ...
# Subtest: refit does not duplicate deployed beacons
ok 13 - refit does not duplicate deployed beacons
  ---
  duration_ms: 0.684083
  type: 'test'
  ...
# (node:84265) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: disc jump spends one disc and health and leaves the ground without jump or jet
ok 14 - disc jump spends one disc and health and leaves the ground without jump or jet
  ---
  duration_ms: 51.309959
  type: 'test'
  ...
# Subtest: closer exposed blast deals strictly more damage and impulse than a farther one
ok 15 - closer exposed blast deals strictly more damage and impulse than a farther one
  ---
  duration_ms: 1.072084
  type: 'test'
  ...
# Subtest: medium and heavy blast impulse is the light impulse divided by suit mass
ok 16 - medium and heavy blast impulse is the light impulse divided by suit mass
  ---
  duration_ms: 0.751292
  type: 'test'
  ...
# Subtest: blast launch survives ski-off walking and landing still stops
ok 17 - blast launch survives ski-off walking and landing still stops
  ---
  duration_ms: 0.273209
  type: 'test'
  ...
# Subtest: terrain between a blast and the player blocks damage and impulse
ok 18 - terrain between a blast and the player blocks damage and impulse
  ---
  duration_ms: 0.417625
  type: 'test'
  ...
# Subtest: one explosion applies one damage event per target
ok 19 - one explosion applies one damage event per target
  ---
  duration_ms: 1.135667
  type: 'test'
  ...
# Subtest: disc speed, inheritance, expiry, cooldown and empty ammo follow the launcher
ok 20 - disc speed, inheritance, expiry, cooldown and empty ammo follow the launcher
  ---
  duration_ms: 41.816542
  type: 'test'
  ...
# Subtest: a disc cannot pass through terrain or a practice target between ticks
ok 21 - a disc cannot pass through terrain or a practice target between ticks
  ---
  duration_ms: 1.052417
  type: 'test'
  ...
# Subtest: default jet drain, recharge and trajectory match the normalised energy pool
ok 22 - default jet drain, recharge and trajectory match the normalised energy pool
  ---
  duration_ms: 7.16075
  type: 'test'
  ...
# Subtest: medkit heals once, stops on damage, and does not overheal
ok 23 - medkit heals once, stops on damage, and does not overheal
  ---
  duration_ms: 6.980417
  type: 'test'
  ...
# Subtest: a lethal self-blast fails the attempt once and reset clears combat state
ok 24 - a lethal self-blast fails the attempt once and reset clears combat state
  ---
  duration_ms: 0.984416
  type: 'test'
  ...
# Subtest: render cadence does not change the combat simulation
ok 25 - render cadence does not change the combat simulation
  ---
  duration_ms: 28.73925
  type: 'test'
  ...
# (node:84266) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: disc on own mine gives two accounted blasts
ok 26 - disc on own mine gives two accounted blasts
  ---
  duration_ms: 45.776458
  type: 'test'
  ...
# Subtest: a mine detonates once under simultaneous blasts
ok 27 - a mine detonates once under simultaneous blasts
  ---
  duration_ms: 2.911125
  type: 'test'
  ...
# Subtest: mine blast alone does not chain an intact mine
ok 28 - mine blast alone does not chain an intact mine
  ---
  duration_ms: 2.250458
  type: 'test'
  ...
# Subtest: cover blocks mine damage
ok 29 - cover blocks mine damage
  ---
  duration_ms: 5.542042
  type: 'test'
  ...
# Subtest: friendly policy holds through chains
ok 30 - friendly policy holds through chains
  ---
  duration_ms: 3.020292
  type: 'test'
  ...
# Subtest: queue bound carries over in order
ok 31 - queue bound carries over in order
  ---
  duration_ms: 19.4215
  type: 'test'
  ...
# Subtest: light mine self-blast at zero distance is lethal
ok 32 - light mine self-blast at zero distance is lethal
  ---
  duration_ms: 0.296209
  type: 'test'
  ...
# (node:84267) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: exercise remains ready on the home pad and starts on departure
ok 33 - exercise remains ready on the home pad and starts on departure
  ---
  duration_ms: 1.410791
  type: 'test'
  ...
# Subtest: passing high above the enemy or home standard does not collect or capture
ok 34 - passing high above the enemy or home standard does not collect or capture
  ---
  duration_ms: 0.173625
  type: 'test'
  ...
# Subtest: swept proximity collects the enemy standard even with endpoints outside its radius
ok 35 - swept proximity collects the enemy standard even with endpoints outside its radius
  ---
  duration_ms: 0.1415
  type: 'test'
  ...
# Subtest: swept return captures once and freezes the completion timer
ok 36 - swept return captures once and freezes the completion timer
  ---
  duration_ms: 0.145916
  type: 'test'
  ...
# Subtest: reset clears a completed attempt, projectiles, hits, and target cooldowns
ok 37 - reset clears a completed attempt, projectiles, hits, and target cooldowns
  ---
  duration_ms: 0.414875
  type: 'test'
  ...
# Subtest: a fired projectile hits a visible nearby target and starts its respawn timer
ok 38 - a fired projectile hits a visible nearby target and starts its respawn timer
  ---
  duration_ms: 53.289709
  type: 'test'
  ...
# Subtest: projectiles expire after their maximum lifetime
ok 39 - projectiles expire after their maximum lifetime
  ---
  duration_ms: 7.076375
  type: 'test'
  ...
# (node:84268) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: charge strength maps 0 to 120 ticks onto 0.3 to 1.0
ok 40 - charge strength maps 0 to 120 ticks onto 0.3 to 1.0
  ---
  duration_ms: 44.757708
  type: 'test'
  ...
# Subtest: fuse starts on release not on press
ok 41 - fuse starts on release not on press
  ---
  duration_ms: 55.53675
  type: 'test'
  ...
# Subtest: moving thrower inherits full velocity
ok 42 - moving thrower inherits full velocity
  ---
  duration_ms: 0.367125
  type: 'test'
  ...
# Subtest: cancel on input clear throws nothing
ok 43 - cancel on input clear throws nothing
  ---
  duration_ms: 0.797625
  type: 'test'
  ...
# Subtest: throw lock blocks a second throw for 60 ticks
ok 44 - throw lock blocks a second throw for 60 ticks
  ---
  duration_ms: 2.573958
  type: 'test'
  ...
# Subtest: impact does not detonate before fuse
ok 45 - impact does not detonate before fuse
  ---
  duration_ms: 8.005333
  type: 'test'
  ...
# Subtest: light grenade jump costs 75 HP and launches
ok 46 - light grenade jump costs 75 HP and launches
  ---
  duration_ms: 19.5075
  type: 'test'
  ...
# Subtest: blocked origin rejects without consuming
ok 47 - blocked origin rejects without consuming
  ---
  duration_ms: 0.469709
  type: 'test'
  ...
# Subtest: owner cap of five live grenades
ok 48 - owner cap of five live grenades
  ---
  duration_ms: 1.873959
  type: 'test'
  ...
# (node:84269) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: throwables config holds every section 2.1 value
ok 49 - throwables config holds every section 2.1 value
  ---
  duration_ms: 0.613208
  type: 'test'
  ...
# Subtest: spawn grants full hand pools per suit
ok 50 - spawn grants full hand pools per suit
  ---
  duration_ms: 0.527833
  type: 'test'
  ...
# Subtest: refit clamps hand pools and grants nothing
ok 51 - refit clamps hand pools and grants nothing
  ---
  duration_ms: 0.11575
  type: 'test'
  ...
# Subtest: restart clears throwable state
ok 52 - restart clears throwable state
  ---
  duration_ms: 0.42825
  type: 'test'
  ...
# Subtest: createPlayer gains full hand pools on the first combat tick and a spent pool stays spent
ok 53 - createPlayer gains full hand pools on the first combat tick and a spent pool stays spent
  ---
  duration_ms: 4.340792
  type: 'test'
  ...
# (node:84270) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: loadout capacities: each suit accepts exactly 3/5/4 held items and rejects one more
ok 54 - loadout capacities: each suit accepts exactly 3/5/4 held items and rejects one more
  ---
  duration_ms: 1.170042
  type: 'test'
  ...
# Subtest: loadout legality: mortar, shield, duplicates and the default presets
ok 55 - loadout legality: mortar, shield, duplicates and the default presets
  ---
  duration_ms: 0.435083
  type: 'test'
  ...
# Subtest: ammo pools exist only for equipped items and match suit capacities
ok 56 - ammo pools exist only for equipped items and match suit capacities
  ---
  duration_ms: 0.778333
  type: 'test'
  ...
# (node:84271) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: mine arms only after 120 continuous resting ticks
ok 57 - mine arms only after 120 continuous resting ticks
  ---
  duration_ms: 6.125
  type: 'test'
  ...
# Subtest: a bump resets settling
ok 58 - a bump resets settling
  ---
  duration_ms: 43.875125
  type: 'test'
  ...
# Subtest: unsettled mine fizzles at 10 s without blast
ok 59 - unsettled mine fizzles at 10 s without blast
  ---
  duration_ms: 104.508292
  type: 'test'
  ...
# Subtest: crowded mine fizzles
ok 60 - crowded mine fizzles
  ---
  duration_ms: 0.335083
  type: 'test'
  ...
# Subtest: hostile within 2.5 m triggers; owner and friend do not
ok 61 - hostile within 2.5 m triggers; owner and friend do not
  ---
  duration_ms: 5.59525
  type: 'test'
  ...
# Subtest: trigger needs line of sight
ok 62 - trigger needs line of sight
  ---
  duration_ms: 0.919292
  type: 'test'
  ...
# Subtest: fast hostile cannot skip the trigger
ok 63 - fast hostile cannot skip the trigger
  ---
  duration_ms: 0.509458
  type: 'test'
  ...
# Subtest: invalid toss consumes nothing
ok 64 - invalid toss consumes nothing
  ---
  duration_ms: 0.299291
  type: 'test'
  ...
# (node:84272) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: packs: catalogue lists eleven packs and excludes repair
ok 65 - packs: catalogue lists eleven packs and excludes repair
  ---
  duration_ms: 1.5545
  type: 'test'
  ...
# Subtest: packs: legal packs per suit with empty registry
ok 66 - packs: legal packs per suit with empty registry
  ---
  duration_ms: 0.317
  type: 'test'
  ...
# Subtest: packs: energy pack recharge equals current traversal
ok 67 - packs: energy pack recharge equals current traversal
  ---
  duration_ms: 22.38275
  type: 'test'
  ...
# Subtest: packs: shield behaviour unchanged after move
ok 68 - packs: shield behaviour unchanged after move
  ---
  duration_ms: 1.605834
  type: 'test'
  ...
# Subtest: packs: Q on energy pack is a no-op
ok 69 - packs: Q on energy pack is a no-op
  ---
  duration_ms: 0.125458
  type: 'test'
  ...
# Subtest: packs: pack change keeps lockout
ok 70 - packs: pack change keeps lockout
  ---
  duration_ms: 0.073
  type: 'test'
  ...
# Subtest: packs: unavailable pack rejected by validateLoadout
ok 71 - packs: unavailable pack rejected by validateLoadout
  ---
  duration_ms: 0.143042
  type: 'test'
  ...
# Subtest: packs: none is illegal in presets
ok 72 - packs: none is illegal in presets
  ---
  duration_ms: 0.04275
  type: 'test'
  ...
# (node:84273) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: mesh triangles and collision samples agree at barycentric interior points
ok 73 - mesh triangles and collision samples agree at barycentric interior points
  ---
  duration_ms: 20.31875
  type: 'test'
  ...
# Subtest: flat skiing creates no motion without input and dissipates existing motion slowly
ok 74 - flat skiing creates no motion without input and dissipates existing motion slowly
  ---
  duration_ms: 2.214041
  type: 'test'
  ...
# Subtest: downhill skiing accelerates with jets off, without a ski-button boost
ok 75 - downhill skiing accelerates with jets off, without a ski-button boost
  ---
  duration_ms: 1.9555
  type: 'test'
  ...
# Subtest: releasing ski while grounded stops high-speed travel immediately without input
ok 76 - releasing ski while grounded stops high-speed travel immediately without input
  ---
  duration_ms: 1.216792
  type: 'test'
  ...
# Subtest: grounded ski-to-walk obeys a new direction and suit speed without residual lateral drift
ok 77 - grounded ski-to-walk obeys a new direction and suit speed without residual lateral drift
  ---
  duration_ms: 0.223
  type: 'test'
  ...
# Subtest: grounded walking preserves analog magnitude and has no diagonal speed bonus
ok 78 - grounded walking preserves analog magnitude and has no diagonal speed bonus
  ---
  duration_ms: 0.175334
  type: 'test'
  ...
# Subtest: releasing ski holds the boots still on an inclined surface
ok 79 - releasing ski holds the boots still on an inclined surface
  ---
  duration_ms: 5.048292
  type: 'test'
  ...
# Subtest: high-speed landing applies walking control on the contact substep
ok 80 - high-speed landing applies walking control on the contact substep
  ---
  duration_ms: 0.158209
  type: 'test'
  ...
# Subtest: releasing ski in flight preserves momentum until genuine ground contact
ok 81 - releasing ski in flight preserves momentum until genuine ground contact
  ---
  duration_ms: 0.481333
  type: 'test'
  ...
# Subtest: walking can jump with ski released and keeps its takeoff momentum
ok 82 - walking can jump with ski released and keeps its takeoff momentum
  ---
  duration_ms: 0.285791
  type: 'test'
  ...
# Subtest: all armour presets can lift off and exhibit distinct lateral thrust
ok 83 - all armour presets can lift off and exhibit distinct lateral thrust
  ---
  duration_ms: 0.753917
  type: 'test'
  ...
# Subtest: empty held jets stay empty; releasing allows bounded recharge
ok 84 - empty held jets stay empty; releasing allows bounded recharge
  ---
  duration_ms: 3.344334
  type: 'test'
  ...
# Subtest: jump separates from ground and is not snapped down during ascent
ok 85 - jump separates from ground and is not snapped down during ascent
  ---
  duration_ms: 0.0915
  type: 'test'
  ...
# Subtest: airborne momentum persists, and axes have correct camera yaw and no diagonal bonus
ok 86 - airborne momentum persists, and axes have correct camera yaw and no diagonal bonus
  ---
  duration_ms: 1.727
  type: 'test'
  ...
# Subtest: render cadence does not alter a fixed-step simulation
ok 87 - render cadence does not alter a fixed-step simulation
  ---
  duration_ms: 2.147333
  type: 'test'
  ...
# Subtest: high-speed and varied-input trajectories stay finite and above terrain
ok 88 - high-speed and varied-input trajectories stay finite and above terrain
  ---
  duration_ms: 4.189
  type: 'test'
  ...
# Subtest: blast-free movement is numerically identical to the pre-combat controller
ok 89 - blast-free movement is numerically identical to the pre-combat controller
  ---
  duration_ms: 25.931334
  type: 'test'
  ...
# Subtest: invalid state recovers to a safe spawn without throwing
ok 90 - invalid state recovers to a safe spawn without throwing
  ---
  duration_ms: 0.124375
  type: 'test'
  ...
# (node:84275) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: slot selection: keys 1-5 select filled slots and never change suit, position, HP, energy or ammo
ok 91 - slot selection: keys 1-5 select filled slots and never change suit, position, HP, energy or ammo
  ---
  duration_ms: 3.529041
  type: 'test'
  ...
# Subtest: switching cannot bypass cadence: cooldown and shot index persist across holster
ok 92 - switching cannot bypass cadence: cooldown and shot index persist across holster
  ---
  duration_ms: 38.931667
  type: 'test'
  ...
# Subtest: chaingun spin-up: no round before 0.30 s and then one round every 12 ticks
ok 93 - chaingun spin-up: no round before 0.30 s and then one round every 12 ticks
  ---
  duration_ms: 2.910166
  type: 'test'
  ...
# Subtest: chaingun spread determinism: indices 0..31 match the section 6 formula and repeat every 16
ok 94 - chaingun spread determinism: indices 0..31 match the section 6 formula and repeat every 16
  ---
  duration_ms: 1.199125
  type: 'test'
  ...
# Subtest: chaingun no tunnelling: a 425 m/s round cannot pass through a target or terrain
ok 95 - chaingun no tunnelling: a 425 m/s round cannot pass through a target or terrain
  ---
  duration_ms: 0.702375
  type: 'test'
  ...
# Subtest: chaingun inheritance: round velocity is aim direction times 425 plus shooter velocity
ok 96 - chaingun inheritance: round velocity is aim direction times 425 plus shooter velocity
  ---
  duration_ms: 0.19625
  type: 'test'
  ...
# Subtest: grenade pre-arm bounce uses the section 6 velocity and deals no damage
ok 97 - grenade pre-arm bounce uses the section 6 velocity and deals no damage
  ---
  duration_ms: 0.445833
  type: 'test'
  ...
# Subtest: grenade post-arm detonation: the first collision at or after 1.0 s detonates once
ok 98 - grenade post-arm detonation: the first collision at or after 1.0 s detonates once
  ---
  duration_ms: 0.492917
  type: 'test'
  ...
# Subtest: mortar timing and size: arms at 2.0 s with a 20 m 160 HP blast
ok 99 - mortar timing and size: arms at 2.0 s with a 20 m 160 HP blast
  ---
  duration_ms: 5.169792
  type: 'test'
  ...
# Subtest: resting arm: a shell at rest detonates on the tick its arming time arrives
ok 100 - resting arm: a shell at rest detonates on the tick its arming time arrives
  ---
  duration_ms: 0.36575
  type: 'test'
  ...
# Subtest: lifetime detonation: an airborne shell detonates once at 10 s
ok 101 - lifetime detonation: an airborne shell detonates once at 10 s
  ---
  duration_ms: 0.284958
  type: 'test'
  ...
# Subtest: grenade jump and mortar jump: self-blast damage and impulse follow suit mass
ok 102 - grenade jump and mortar jump: self-blast damage and impulse follow suit mass
  ---
  duration_ms: 0.537041
  type: 'test'
  ...
# Subtest: owner grace: a young shell misses its owner but its blast still hurts
ok 103 - owner grace: a young shell misses its owner but its blast still hurts
  ---
  duration_ms: 0.455
  type: 'test'
  ...
# Subtest: nominal range: 45-degree grenade and mortar land within 2% of the flat-ground figures
ok 104 - nominal range: 45-degree grenade and mortar land within 2% of the flat-ground figures
  ---
  duration_ms: 21.811333
  type: 'test'
  ...
# Subtest: shield diversion: hostile damage spends energy first and overflow reaches HP
ok 105 - shield diversion: hostile damage spends energy first and overflow reaches HP
  ---
  duration_ms: 0.225375
  type: 'test'
  ...
# Subtest: shield upkeep contention: shield and jets share one pool and do not oscillate at empty
ok 106 - shield upkeep contention: shield and jets share one pool and do not oscillate at empty
  ---
  duration_ms: 2.415875
  type: 'test'
  ...
# Subtest: shield self-blast bypass and lockout: own blast ignores shield and depletion locks reactivation
ok 107 - shield self-blast bypass and lockout: own blast ignores shield and depletion locks reactivation
  ---
  duration_ms: 0.960916
  type: 'test'
  ...
# Subtest: shield legality: a light suit cannot toggle the shield
ok 108 - shield legality: a light suit cannot toggle the shield
  ---
  duration_ms: 0.088792
  type: 'test'
  ...
# Subtest: repair and medical fire is rejected as not implemented and spends nothing
ok 109 - repair and medical fire is rejected as not implemented and spends nothing
  ---
  duration_ms: 0.489625
  type: 'test'
  ...
# Subtest: render cadence: 30/60/144 Hz with all four weapons and shield match
ok 110 - render cadence: 30/60/144 Hz with all four weapons and shield match
  ---
  duration_ms: 22.391875
  type: 'test'
  ...
1..110
# tests 110
# suites 0
# pass 109
# fail 0
# cancelled 0
# skipped 1
# todo 0
# duration_ms 320.150166
```

## Open questions

- Should beacon clearance at exactly 1.0 m and exactly 0.3 m match the mine arming rule (`<=`), or stay a strict less-than?
- The own-capsule exemption lets a player place a beacon at their feet. Confirm that other actors within 0.3 m should still reject the place.
- The foreman needs to commit. Both increments are in this tree together. The sandbox cannot write `/Users/llm/projects/longfeud/.git/worktrees/longfeud-equipment-lf-throw-t63`.
