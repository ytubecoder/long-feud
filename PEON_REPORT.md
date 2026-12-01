# PEON REPORT — P1 pack registry and state machine

Branch: `peon/lf-packs-p1`. Increment P1 of `docs/plans/PLAN_PACKS_AND_RECOVERY.md` (sections 2, 3.0–3.2, and the P1 increment).

## Commit

Not committed. `git add` failed before any commit, so the worktree still holds the edits as plain files. The sandbox refused the index lock:

```
fatal: Unable to create '/Users/llm/projects/longfeud/.git/worktrees/longfeud-equipment-lf-packs-p1/index.lock': Operation not permitted
```

No second Git directory, remote, or push was attempted. The foreman can commit these files. Intended identity: author and committer `Long Feud Agent <long-feud-agent@users.noreply.github.com>`. Intended message:

```
Move Energy and Shield behind the pack catalogue.

P1 adds public/packs.js with all eleven pack rows. Ammo, Veil and the deployer packs stay unavailable. Shield timing, absorption and Energy recharge keep the current behaviour.
```

`PEON_REPORT.md` belongs in that commit as well.

## What changed

- Added `public/packs.js`. It owns the eleven-pack catalogue, a per-caller pack registry, pack records, recharge multiplier, upkeep, Shield funding, Shield absorption, Q handling, the refit lockout copy, and `ammoCapacity`.
- `public/resources.js` `rechargeRate` now asks `packRechargeMultiplier`. The Energy pack still returns `suit.recharge` itself.
- `public/loadouts.js` `validateLoadout` uses the catalogue, suit legality, and `isPackAvailable`. An omitted registry is a fresh empty one.
- `public/combat.js` Shield call sites delegate to `packs.js`: Q, upkeep settlement, hostile absorption, and the lockout clock. Live players still store `pack` as a string and Shield on `shieldActive`, `shieldLockout` (seconds), and `shieldDepleted`.
- Added `tests/packs.test.mjs`.

Catalogue order: `energy`, `shield`, `ammo`, `veil`, `field_refit`, `supply_cache`, `sentry`, `camera`, `pulse_sensor`, `motion_sensor`, `jammer_mast`. Repair is absent. With an empty registry, light may wear Energy only, and medium and heavy may wear Energy and Shield. Ammo, Veil, and every deployer are unavailable.

## Why

Milestone D already runs Energy recharge and Shield. P1 moves that behaviour behind one pack module and reserves rows for the other packs without turning those packs on. Existing trajectory and Shield tests stay on the same player fields, because `physics.js`, `game.js`, and `main.js` are outside this increment.

## How it was verified

Command: `npm test` (`node --test tests/*.test.mjs`). Exit code 0. 73 tests, 73 pass, 0 fail. No browser. `stations.js` does not exist, so nothing station-side was exercised.

```

> long-feud-movement-demo@0.1.0 test
> node --test tests/*.test.mjs

(node:3415) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
TAP version 13
# (node:3416) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: ski sound requires ground contact and held ski; wind remains audible in flight
ok 1 - ski sound requires ground contact and held ski; wind remains audible in flight
  ---
  duration_ms: 0.420292
  type: 'test'
  ...
# Subtest: ground contact mix follows tangent speed, while vertical falling contributes to wind
ok 2 - ground contact mix follows tangent speed, while vertical falling contributes to wind
  ---
  duration_ms: 0.0665
  type: 'test'
  ...
# Subtest: jet audio follows actual thrust, independent of speed or stored energy
ok 3 - jet audio follows actual thrust, independent of speed or stored energy
  ---
  duration_ms: 0.088
  type: 'test'
  ...
# Subtest: paused state is silent and movement layers remain bounded at exceptional speeds
ok 4 - paused state is silent and movement layers remain bounded at exceptional speeds
  ---
  duration_ms: 0.818916
  type: 'test'
  ...
# Subtest: landing responds to incoming normal velocity and ignores tangential travel
ok 5 - landing responds to incoming normal velocity and ignores tangential travel
  ---
  duration_ms: 0.099792
  type: 'test'
  ...
# (node:3417) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: disc jump spends one disc and health and leaves the ground without jump or jet
ok 6 - disc jump spends one disc and health and leaves the ground without jump or jet
  ---
  duration_ms: 21.131625
  type: 'test'
  ...
# Subtest: closer exposed blast deals strictly more damage and impulse than a farther one
ok 7 - closer exposed blast deals strictly more damage and impulse than a farther one
  ---
  duration_ms: 1.652917
  type: 'test'
  ...
# Subtest: medium and heavy blast impulse is the light impulse divided by suit mass
ok 8 - medium and heavy blast impulse is the light impulse divided by suit mass
  ---
  duration_ms: 1.353875
  type: 'test'
  ...
# Subtest: blast launch survives ski-off walking and landing still stops
ok 9 - blast launch survives ski-off walking and landing still stops
  ---
  duration_ms: 0.592458
  type: 'test'
  ...
# Subtest: terrain between a blast and the player blocks damage and impulse
ok 10 - terrain between a blast and the player blocks damage and impulse
  ---
  duration_ms: 0.293334
  type: 'test'
  ...
# Subtest: one explosion applies one damage event per target
ok 11 - one explosion applies one damage event per target
  ---
  duration_ms: 1.007375
  type: 'test'
  ...
# Subtest: disc speed, inheritance, expiry, cooldown and empty ammo follow the launcher
ok 12 - disc speed, inheritance, expiry, cooldown and empty ammo follow the launcher
  ---
  duration_ms: 17.102875
  type: 'test'
  ...
# Subtest: a disc cannot pass through terrain or a practice target between ticks
ok 13 - a disc cannot pass through terrain or a practice target between ticks
  ---
  duration_ms: 0.468541
  type: 'test'
  ...
# Subtest: default jet drain, recharge and trajectory match the normalised energy pool
ok 14 - default jet drain, recharge and trajectory match the normalised energy pool
  ---
  duration_ms: 2.827291
  type: 'test'
  ...
# Subtest: medkit heals once, stops on damage, and does not overheal
ok 15 - medkit heals once, stops on damage, and does not overheal
  ---
  duration_ms: 2.525333
  type: 'test'
  ...
# Subtest: a lethal self-blast fails the attempt once and reset clears combat state
ok 16 - a lethal self-blast fails the attempt once and reset clears combat state
  ---
  duration_ms: 0.4365
  type: 'test'
  ...
# Subtest: render cadence does not change the combat simulation
ok 17 - render cadence does not change the combat simulation
  ---
  duration_ms: 17.309834
  type: 'test'
  ...
# (node:3418) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: exercise remains ready on the home pad and starts on departure
ok 18 - exercise remains ready on the home pad and starts on departure
  ---
  duration_ms: 1.002666
  type: 'test'
  ...
# Subtest: passing high above the enemy or home standard does not collect or capture
ok 19 - passing high above the enemy or home standard does not collect or capture
  ---
  duration_ms: 0.176
  type: 'test'
  ...
# Subtest: swept proximity collects the enemy standard even with endpoints outside its radius
ok 20 - swept proximity collects the enemy standard even with endpoints outside its radius
  ---
  duration_ms: 0.0825
  type: 'test'
  ...
# Subtest: swept return captures once and freezes the completion timer
ok 21 - swept return captures once and freezes the completion timer
  ---
  duration_ms: 0.083958
  type: 'test'
  ...
# Subtest: reset clears a completed attempt, projectiles, hits, and target cooldowns
ok 22 - reset clears a completed attempt, projectiles, hits, and target cooldowns
  ---
  duration_ms: 0.389583
  type: 'test'
  ...
# Subtest: a fired projectile hits a visible nearby target and starts its respawn timer
ok 23 - a fired projectile hits a visible nearby target and starts its respawn timer
  ---
  duration_ms: 17.991417
  type: 'test'
  ...
# Subtest: projectiles expire after their maximum lifetime
ok 24 - projectiles expire after their maximum lifetime
  ---
  duration_ms: 0.487375
  type: 'test'
  ...
# (node:3419) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: loadout capacities: each suit accepts exactly 3/5/4 held items and rejects one more
ok 25 - loadout capacities: each suit accepts exactly 3/5/4 held items and rejects one more
  ---
  duration_ms: 0.698666
  type: 'test'
  ...
# Subtest: loadout legality: mortar, shield, duplicates and the default presets
ok 26 - loadout legality: mortar, shield, duplicates and the default presets
  ---
  duration_ms: 0.207667
  type: 'test'
  ...
# Subtest: ammo pools exist only for equipped items and match suit capacities
ok 27 - ammo pools exist only for equipped items and match suit capacities
  ---
  duration_ms: 0.387708
  type: 'test'
  ...
# (node:3420) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: packs: catalogue lists eleven packs and excludes repair
ok 28 - packs: catalogue lists eleven packs and excludes repair
  ---
  duration_ms: 0.666917
  type: 'test'
  ...
# Subtest: packs: legal packs per suit with empty registry
ok 29 - packs: legal packs per suit with empty registry
  ---
  duration_ms: 0.145875
  type: 'test'
  ...
# Subtest: packs: energy pack recharge equals current traversal
ok 30 - packs: energy pack recharge equals current traversal
  ---
  duration_ms: 1.927709
  type: 'test'
  ...
# Subtest: packs: shield behaviour unchanged after move
ok 31 - packs: shield behaviour unchanged after move
  ---
  duration_ms: 0.236333
  type: 'test'
  ...
# Subtest: packs: Q on energy pack is a no-op
ok 32 - packs: Q on energy pack is a no-op
  ---
  duration_ms: 0.090125
  type: 'test'
  ...
# Subtest: packs: pack change keeps lockout
ok 33 - packs: pack change keeps lockout
  ---
  duration_ms: 0.449584
  type: 'test'
  ...
# Subtest: packs: unavailable pack rejected by validateLoadout
ok 34 - packs: unavailable pack rejected by validateLoadout
  ---
  duration_ms: 0.282292
  type: 'test'
  ...
# Subtest: packs: none is illegal in presets
ok 35 - packs: none is illegal in presets
  ---
  duration_ms: 0.090375
  type: 'test'
  ...
# (node:3421) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: mesh triangles and collision samples agree at barycentric interior points
ok 36 - mesh triangles and collision samples agree at barycentric interior points
  ---
  duration_ms: 12.086667
  type: 'test'
  ...
# Subtest: flat skiing creates no motion without input and dissipates existing motion slowly
ok 37 - flat skiing creates no motion without input and dissipates existing motion slowly
  ---
  duration_ms: 1.946958
  type: 'test'
  ...
# Subtest: downhill skiing accelerates with jets off, without a ski-button boost
ok 38 - downhill skiing accelerates with jets off, without a ski-button boost
  ---
  duration_ms: 1.059792
  type: 'test'
  ...
# Subtest: releasing ski while grounded stops high-speed travel immediately without input
ok 39 - releasing ski while grounded stops high-speed travel immediately without input
  ---
  duration_ms: 1.132
  type: 'test'
  ...
# Subtest: grounded ski-to-walk obeys a new direction and suit speed without residual lateral drift
ok 40 - grounded ski-to-walk obeys a new direction and suit speed without residual lateral drift
  ---
  duration_ms: 0.217416
  type: 'test'
  ...
# Subtest: grounded walking preserves analog magnitude and has no diagonal speed bonus
ok 41 - grounded walking preserves analog magnitude and has no diagonal speed bonus
  ---
  duration_ms: 0.166875
  type: 'test'
  ...
# Subtest: releasing ski holds the boots still on an inclined surface
ok 42 - releasing ski holds the boots still on an inclined surface
  ---
  duration_ms: 1.986709
  type: 'test'
  ...
# Subtest: high-speed landing applies walking control on the contact substep
ok 43 - high-speed landing applies walking control on the contact substep
  ---
  duration_ms: 0.183583
  type: 'test'
  ...
# Subtest: releasing ski in flight preserves momentum until genuine ground contact
ok 44 - releasing ski in flight preserves momentum until genuine ground contact
  ---
  duration_ms: 0.450458
  type: 'test'
  ...
# Subtest: walking can jump with ski released and keeps its takeoff momentum
ok 45 - walking can jump with ski released and keeps its takeoff momentum
  ---
  duration_ms: 0.277917
  type: 'test'
  ...
# Subtest: all armour presets can lift off and exhibit distinct lateral thrust
ok 46 - all armour presets can lift off and exhibit distinct lateral thrust
  ---
  duration_ms: 0.426958
  type: 'test'
  ...
# Subtest: empty held jets stay empty; releasing allows bounded recharge
ok 47 - empty held jets stay empty; releasing allows bounded recharge
  ---
  duration_ms: 2.603625
  type: 'test'
  ...
# Subtest: jump separates from ground and is not snapped down during ascent
ok 48 - jump separates from ground and is not snapped down during ascent
  ---
  duration_ms: 0.176333
  type: 'test'
  ...
# Subtest: airborne momentum persists, and axes have correct camera yaw and no diagonal bonus
ok 49 - airborne momentum persists, and axes have correct camera yaw and no diagonal bonus
  ---
  duration_ms: 0.227333
  type: 'test'
  ...
# Subtest: render cadence does not alter a fixed-step simulation
ok 50 - render cadence does not alter a fixed-step simulation
  ---
  duration_ms: 1.994375
  type: 'test'
  ...
# Subtest: high-speed and varied-input trajectories stay finite and above terrain
ok 51 - high-speed and varied-input trajectories stay finite and above terrain
  ---
  duration_ms: 3.618083
  type: 'test'
  ...
# Subtest: blast-free movement is numerically identical to the pre-combat controller
ok 52 - blast-free movement is numerically identical to the pre-combat controller
  ---
  duration_ms: 16.349792
  type: 'test'
  ...
# Subtest: invalid state recovers to a safe spawn without throwing
ok 53 - invalid state recovers to a safe spawn without throwing
  ---
  duration_ms: 0.1015
  type: 'test'
  ...
# (node:3422) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: slot selection: keys 1-5 select filled slots and never change suit, position, HP, energy or ammo
ok 54 - slot selection: keys 1-5 select filled slots and never change suit, position, HP, energy or ammo
  ---
  duration_ms: 1.92875
  type: 'test'
  ...
# Subtest: switching cannot bypass cadence: cooldown and shot index persist across holster
ok 55 - switching cannot bypass cadence: cooldown and shot index persist across holster
  ---
  duration_ms: 28.013667
  type: 'test'
  ...
# Subtest: chaingun spin-up: no round before 0.30 s and then one round every 12 ticks
ok 56 - chaingun spin-up: no round before 0.30 s and then one round every 12 ticks
  ---
  duration_ms: 2.189667
  type: 'test'
  ...
# Subtest: chaingun spread determinism: indices 0..31 match the section 6 formula and repeat every 16
ok 57 - chaingun spread determinism: indices 0..31 match the section 6 formula and repeat every 16
  ---
  duration_ms: 0.9745
  type: 'test'
  ...
# Subtest: chaingun no tunnelling: a 425 m/s round cannot pass through a target or terrain
ok 58 - chaingun no tunnelling: a 425 m/s round cannot pass through a target or terrain
  ---
  duration_ms: 0.555333
  type: 'test'
  ...
# Subtest: chaingun inheritance: round velocity is aim direction times 425 plus shooter velocity
ok 59 - chaingun inheritance: round velocity is aim direction times 425 plus shooter velocity
  ---
  duration_ms: 0.179459
  type: 'test'
  ...
# Subtest: grenade pre-arm bounce uses the section 6 velocity and deals no damage
ok 60 - grenade pre-arm bounce uses the section 6 velocity and deals no damage
  ---
  duration_ms: 0.418542
  type: 'test'
  ...
# Subtest: grenade post-arm detonation: the first collision at or after 1.0 s detonates once
ok 61 - grenade post-arm detonation: the first collision at or after 1.0 s detonates once
  ---
  duration_ms: 0.4195
  type: 'test'
  ...
# Subtest: mortar timing and size: arms at 2.0 s with a 20 m 160 HP blast
ok 62 - mortar timing and size: arms at 2.0 s with a 20 m 160 HP blast
  ---
  duration_ms: 4.974875
  type: 'test'
  ...
# Subtest: resting arm: a shell at rest detonates on the tick its arming time arrives
ok 63 - resting arm: a shell at rest detonates on the tick its arming time arrives
  ---
  duration_ms: 0.330667
  type: 'test'
  ...
# Subtest: lifetime detonation: an airborne shell detonates once at 10 s
ok 64 - lifetime detonation: an airborne shell detonates once at 10 s
  ---
  duration_ms: 0.264459
  type: 'test'
  ...
# Subtest: grenade jump and mortar jump: self-blast damage and impulse follow suit mass
ok 65 - grenade jump and mortar jump: self-blast damage and impulse follow suit mass
  ---
  duration_ms: 0.521667
  type: 'test'
  ...
# Subtest: owner grace: a young shell misses its owner but its blast still hurts
ok 66 - owner grace: a young shell misses its owner but its blast still hurts
  ---
  duration_ms: 0.550833
  type: 'test'
  ...
# Subtest: nominal range: 45-degree grenade and mortar land within 2% of the flat-ground figures
ok 67 - nominal range: 45-degree grenade and mortar land within 2% of the flat-ground figures
  ---
  duration_ms: 26.689166
  type: 'test'
  ...
# Subtest: shield diversion: hostile damage spends energy first and overflow reaches HP
ok 68 - shield diversion: hostile damage spends energy first and overflow reaches HP
  ---
  duration_ms: 0.242
  type: 'test'
  ...
# Subtest: shield upkeep contention: shield and jets share one pool and do not oscillate at empty
ok 69 - shield upkeep contention: shield and jets share one pool and do not oscillate at empty
  ---
  duration_ms: 1.901667
  type: 'test'
  ...
# Subtest: shield self-blast bypass and lockout: own blast ignores shield and depletion locks reactivation
ok 70 - shield self-blast bypass and lockout: own blast ignores shield and depletion locks reactivation
  ---
  duration_ms: 0.895083
  type: 'test'
  ...
# Subtest: shield legality: a light suit cannot toggle the shield
ok 71 - shield legality: a light suit cannot toggle the shield
  ---
  duration_ms: 0.112792
  type: 'test'
  ...
# Subtest: repair and medical fire is rejected as not implemented and spends nothing
ok 72 - repair and medical fire is rejected as not implemented and spends nothing
  ---
  duration_ms: 0.235667
  type: 'test'
  ...
# Subtest: render cadence: 30/60/144 Hz with all four weapons and shield match
ok 73 - render cadence: 30/60/144 Hz with all four weapons and shield match
  ---
  duration_ms: 19.586416
  type: 'test'
  ...
1..73
# tests 73
# suites 0
# pass 73
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 157.947
```

### Mandated P1 tests

| Test | Result |
|---|---|
| packs: catalogue lists eleven packs and excludes repair | pass |
| packs: legal packs per suit with empty registry | pass |
| packs: energy pack recharge equals current traversal | pass |
| packs: shield behaviour unchanged after move | pass |
| packs: Q on energy pack is a no-op | pass |
| packs: pack change keeps lockout | pass |
| packs: unavailable pack rejected by validateLoadout | pass |
| packs: none is illegal in presets | pass |

The Shield-move test checks that the milestone D Shield test names are still in `tests/weapons.test.mjs`. Those tests ran in the same `npm test` and passed: shield diversion, shield upkeep contention, shield self-blast bypass and lockout, shield legality, and the shield render-cadence test.

## Deviations from the plan

- Ammo has `shipped: false`. Section 3.0 `isPackAvailable` does not name an ammo gate. P1 requires the row and requires it to be unavailable. Veil is hidden by `requires: 'sensors'`. Deployers are hidden until a deployer is registered. Ammo has neither gate, so the row carries this flag until P2.
- Live `player.pack` stays a string. The plan's `{id, active, lockoutUntilTick, consumedId}` record is what `createPackState` and `onPackChanged` use. Replacing the string would change `physics.js` recharge, the HUD, and existing tests. Those files are outside the allowlist. `onPackChanged` leaves a string pack as a string and still clears `shieldActive` when the id changes. It does not clear `shieldLockout`.
- Live Shield lockout stays in seconds (`shieldLockout = 1`, counted down by `dt`), which is what milestone D asserts. A pack record stores `lockoutUntilTick = tick + 120`.
- `requestPackUse` on Energy returns `accepted: false`, `events: []`, and does not change energy or a pending refit. The live combat path, for a string pack, still emits the milestone D notices before that call: `shield_illegal` on light, `passive_pack` on any other non-Shield pack. Section 3.1 says Energy Q produces no event. Removing those notices would fail `shield legality` unmodified.
- Energy recharge returns `suit.recharge`, not `intrinsicRecharge * 1.5`. `packRechargeMultiplier` is still 1.5. The product is not bit-identical to the traversal constant. Other packs use `intrinsicRecharge * multiplier`.
- `ammoCapacity` adds the bonus only when that pool exists and the suit's base capacity is above 0. Light and medium mortar stay 0. Plasma, hand grenade, mine, and beacon stay 0 until those pools exist. The bonuses are on the Ammo row: disc +10, bullet +100, grenade +5, mortar +4, plasma +20, handGrenade +2, mine +1, beacon +1. `ammoPools` is not wired to `ammoCapacity`. Default spawns stay on the base tables. P2 owns that wiring. Energy's bonus is empty, so a wired call would not change current counts.
- Shield's catalogue row includes `absorbPerHp: 0.01`. Section 3.0's field list does not name it. Absorption needs the number in this module.
- Extra exports used by combat and resources: `packIdOf`, `advancePackLockout`, `resolveShieldHit`, `SIM_TICKS_PER_SECOND`.
- `loadouts.js` no longer defines its own two-pack `PACKS`. Nothing in the repo imported that export. The shape is now the plan's catalogue (`displayName`, `legalSuits`, `kind`, and the rest).
- The registry is not hung on the object `createGame` returns. `game.js` is outside the allowlist. `createPackRegistry()` is not module-global. `validateLoadout` creates an empty registry when the caller does not pass one.
- An accepted Shield Q clears `pendingRefit` and `stationService` only when that property is already present. A rejected or passive Q does not. There is no station transaction to cancel.
- A deployer that has been registered is `isPackAvailable` true, per section 3.0. `requestPackUse` still returns `unavailable` and consumes nothing. Placement is P4. With the empty registry every deployer is unavailable, which is the P1 rule. Veil with `sensorsAvailable: true` is likewise selectable and not yet togglable. The toggle is P3.
- Death still sets `shieldActive = false` inside `killPlayer` and does not start a lockout or emit `shield_depleted`. That is the current combat behaviour. Veil's death event is P3.
- `takeContinuous` still sums jet, tool, and shield only. Veil upkeep is P3.

## Skipped because `public/stations.js` does not exist

No P1 mandated test was skipped. Each one runs without a station module.

Rules in sections 3.0–3.2 that need a station module, and were not built:

- A stored preset whose pack is unavailable is invalid and falls back to its default under the storage-recovery rule. `validateLoadout` rejects the pack (`unavailable_pack:<id>`, and `illegal_pack:none` for `none`). There is no preset store and no recovery fallback.
- The refit transaction does not call `onPackChanged`. The function is implemented and covered by `packs: pack change keeps lockout`. Nothing commits a refit.
- Station service is not a running loop here. The accepted-Q hook only nulls `stationService` and `pendingRefit` when those fields already exist.

Later increments, not this dispatch: P2 Ammo behaviour and its tests (extended capacities in play, slower recharge, refit clamp, station fill, spawn grant, medkit cap), P3 Veil and its tests, P4 deployer hand-off and its tests, P5 pickups, P6 presentation. P2's station-fill test and P4's station-restock test also need `stations.js`.

## Open questions

- P2 should delete `shipped: false` on Ammo, or set it true. `isPackAvailable` treats `shipped === false` as unavailable.
- When a later increment replaces `player.pack` with a pack record, `rechargeRate`, `game.js`, and the HUD have to read `pack.id` and `pack.active`. This increment left the string in place on purpose.
- The cancel hook looks for `pendingRefit` and `stationService` on the actor and the world. The station plan may use different field names. Wire the real transaction to `cancelActivationEffects` or to `requestPackUse`'s accepted path.
- `ammoCapacity('mortar', 'light', 'ammo')` is 0, not 4. Confirm P2 wants illegal pools to stay illegal rather than base 0 plus the bonus.
