# PEON report: increment 5, ballistic solver and helper states

Branch `peon/lf-throw-t5`. Increment 5 of `docs/plans/PLAN_THROWABLES_AND_TARGETING.md` (section 2.9 and the increment 5 text).

## Revision

The review asked for proof that the helper previews the same flight the real projectile takes. Three tests were added to `tests/ballistics.test.mjs`. They passed against the existing helper, so no product code changed.

| Revision test | Result |
|---|---|
| `helper matches live launch` | pass |
| `helper arming state matches live shell` | pass |
| `helper reads speed, gravity, inheritance, muzzle and arming from the live config` | pass |

`helper matches live launch` covers the grenade launcher and the mortar. The shooter velocity is `(12, 0, −7)` m/s. The ground is the flat fixture floor. `evaluateBallistics` is called with the eye, a seed yaw and pitch, and `shooterVelocity`. The call does not receive a muzzle or an inherited velocity. The test then takes the low solution and fires that solution's yaw and pitch.

The shot goes through `tryFire` in `beginCombatTick` and `flyExplosive` in `endCombatTick`, with the player velocity set to `(12, 0, −7)` before the firing tick. `stepSimulation` is not used. The fixture floor is at `y = 4000`, and `stepPlayer` treats a pose above `y = 1400` as invalid, recovers the player, and `stepSimulation` then returns before `endCombatTick`, so the shell would never fly. The combat-tick pair is the real weapon step. The first ground event (`projectile_bounced` or `projectile_detonated`) is within 0.25 m of `low.contactPoint` and within 2 ticks of `low.contactTick`.

`helper arming state matches live shell` has two grenade cases. The 20 m low solution is predicted `unarmed`; the live shell's `armed` flag at the bounce is false. The 80 m low solution is predicted `clear`; the live shell's `armed` flag at detonation is true.

`helper reads speed, gravity, inheritance, muzzle and arming from the live config` imports `WEAPONS` and `MUZZLE` and passes neither speed, gravity, inheritance, radius, lifetime, arming delay, nor a muzzle into the helper. A two-pass solve and a path trace built only from those imported objects reproduce the helper's direction and contact point. The live spawn position equals the eye plus the `MUZZLE` offset, and the live spawn velocity equals `launchSpeed` times the aim plus `inheritance` times the shooter velocity, both fields taken from the same `WEAPONS` entry the helper uses. `WEAPONS` and `MUZZLE` are frozen, so the test compares both consumers to the imported objects instead of writing new numbers into them.

`world.boxes` is unchanged. It must be replaced by the shared collision module when one is merged. `traceProjectilePath` still sweeps those boxes itself, because `sweepProjectile` only sees terrain and horizontal floors.

## Commit

The first peon commit was blocked. `git add` failed before any commit object was written:

```
fatal: Unable to create '/Users/llm/projects/longfeud/.git/worktrees/longfeud-equipment-lf-throw-t5/index.lock': Operation not permitted
```

The foreman then committed that tree as `60ba47c8ab4cb8a0b14b94472d3bdc266598890d` (`foreman adopt: commit grok peon work (provider sandbox could not run git)`). Author and committer are Long Feud Agent `<long-feud-agent@users.noreply.github.com>`. No new `.git` directory, remote, or push was made.

The revision commit was blocked by the same sandbox error. `git add -- tests/ballistics.test.mjs PEON_REPORT.md` failed before any commit object was written:

```
fatal: Unable to create '/Users/llm/projects/longfeud/.git/worktrees/longfeud-equipment-lf-throw-t5/index.lock': Operation not permitted
```

HEAD is still `60ba47c8ab4cb8a0b14b94472d3bdc266598890d`. No new `.git` directory, remote, or push was attempted. The three live-launch tests and this report are uncommitted for the foreman:

- `tests/ballistics.test.mjs`
- `PEON_REPORT.md`

## What changed

- `public/targeting.js` (new). Pure solver and helper state. The target point is a plain argument. This file does not contain the laser finder.
- `public/combat.js`. Appended `traceProjectilePath`, a side-effect-free projectile path stepper, and a private swept-box test used only by that stepper. `flyExplosive` and the rest of the file are unchanged.
- `tests/ballistics.test.mjs` (new).
- `tests/fixtures/ballistics.mjs` (new). Flat floor, wall, and roof worlds used by the tests.

`solveBallistic` samples `t = j/120` for `j = 1 … 120·L`, bisects each sign change of `f(t) = |R(t)|² − s²·t²` 48 times or until the bracket is narrower than `1e-7` s, and returns the smallest root as `low` and the largest as `high`. One root fills both. `R(t) = T − M − w·t − ½·G·t²` with `G = (0, −20, 0)`.

`evaluateBallistics` classifies each root by tracing a shell from `M` with velocity `s·u + w` through `traceProjectilePath`. The trace uses `ballisticChord` at `1/120` s and `sweepProjectile` against terrain and horizontal floors. It stops at the first contact, at lifetime, or on world exit. Tolerance is `max(1 m, 0.01·|T − M|)`. States and labels:

| State | HUD text |
|---|---|
| `out_of_range` | `Out of range` |
| `blocked` | `Blocked` |
| `unarmed` | `Unarmed — will bounce` |
| `clear` | `Clear` |

Launcher numbers come from `WEAPONS.grenade` (55 m/s, arming 1 s, radius 0.12 m, gravity 20, lifetime 10 s). Mortar numbers come from `WEAPONS.mortar` (74 m/s, arming 2 s, radius 0.20 m). When the caller passes an eye pose and no explicit muzzle, the solve runs twice: the first aim rebuilds `M` with the core offset (0.45 m forward, 0.16 m camera-right, 0.15 m down) and the second solve uses that muzzle.

`selectPrimaryTarget` picks the in-range point (≤ 1000 m) with the smallest angle between aim and `point − eye`, breaking ties by lower id. `stepHelper` recomputes every 12 ticks, and at once when the item id or the primary id changes. A missing point sets phase `lost` and text `Target lost`. `active: false` returns the previous state. Nothing here writes the game.

## Why

Section 2.9 needs low and high aims checked against the real shell step, with four honest states, before any HUD exists. Increment 4 is not on this branch, so the finder and the beacon list are not read. Callers pass the point.

`flyExplosive` is not side-effect-free: it emits events, bounces, and detonates. The plan says to export a side-effect-free stepper when D lacks one. `traceProjectilePath` is that stepper. Its first floor contact matches a live grenade bounce position exactly.

## How it was verified

`npm test` (the command below), re-run after the revision tests. 82 tests, 82 pass, 0 fail. That includes every pre-existing test and the three revision tests. The run before this revision was 79 pass, 0 fail.

Mandated increment 5 tests, all in `tests/ballistics.test.mjs`:

| Mandated test | Result |
|---|---|
| `level launcher solutions match the closed form` | pass |
| `beyond nominal range is out_of_range` | pass |
| `inherited velocity is honoured` | pass |
| `same target gives unarmed low and clear high` | pass |
| `mortar arming boundary` | pass |
| `wall gives blocked` | pass |
| `low ceiling blocks the high arc` | pass |
| `target above and below` | pass |
| `solver is deterministic` | pass |

Additional tests in the same file, also passing:

- `second muzzle pass still reaches a flat target`
- `path trace matches the live shell first contact`
- `muzzle offset matches the core eye offset`
- `primary target prefers the smaller aim angle and the lower id`
- `helper recomputes every 12 ticks and at once when the target changes`

Revision tests, also passing:

- `helper matches live launch`
- `helper arming state matches live shell`
- `helper reads speed, gravity, inheritance, muzzle and arming from the live config`

No browser, no dev server. This increment has no UI.

### `npm test` output

```

> long-feud-movement-demo@0.1.0 test
> node --test tests/*.test.mjs

(node:61748) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
TAP version 13
# (node:61749) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: ski sound requires ground contact and held ski; wind remains audible in flight
ok 1 - ski sound requires ground contact and held ski; wind remains audible in flight
  ---
  duration_ms: 0.473292
  type: 'test'
  ...
# Subtest: ground contact mix follows tangent speed, while vertical falling contributes to wind
ok 2 - ground contact mix follows tangent speed, while vertical falling contributes to wind
  ---
  duration_ms: 0.069208
  type: 'test'
  ...
# Subtest: jet audio follows actual thrust, independent of speed or stored energy
ok 3 - jet audio follows actual thrust, independent of speed or stored energy
  ---
  duration_ms: 0.091792
  type: 'test'
  ...
# Subtest: paused state is silent and movement layers remain bounded at exceptional speeds
ok 4 - paused state is silent and movement layers remain bounded at exceptional speeds
  ---
  duration_ms: 0.7695
  type: 'test'
  ...
# Subtest: landing responds to incoming normal velocity and ignores tangential travel
ok 5 - landing responds to incoming normal velocity and ignores tangential travel
  ---
  duration_ms: 0.17775
  type: 'test'
  ...
# (node:61750) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: level launcher solutions match the closed form
ok 6 - level launcher solutions match the closed form
  ---
  duration_ms: 1.58875
  type: 'test'
  ...
# Subtest: beyond nominal range is out_of_range
ok 7 - beyond nominal range is out_of_range
  ---
  duration_ms: 0.856666
  type: 'test'
  ...
# Subtest: inherited velocity is honoured
ok 8 - inherited velocity is honoured
  ---
  duration_ms: 0.650208
  type: 'test'
  ...
# Subtest: same target gives unarmed low and clear high
ok 9 - same target gives unarmed low and clear high
  ---
  duration_ms: 43.030542
  type: 'test'
  ...
# Subtest: mortar arming boundary
ok 10 - mortar arming boundary
  ---
  duration_ms: 16.327542
  type: 'test'
  ...
# Subtest: wall gives blocked
ok 11 - wall gives blocked
  ---
  duration_ms: 19.313208
  type: 'test'
  ...
# Subtest: low ceiling blocks the high arc
ok 12 - low ceiling blocks the high arc
  ---
  duration_ms: 2.064208
  type: 'test'
  ...
# Subtest: target above and below
ok 13 - target above and below
  ---
  duration_ms: 0.194334
  type: 'test'
  ...
# Subtest: solver is deterministic
ok 14 - solver is deterministic
  ---
  duration_ms: 21.512167
  type: 'test'
  ...
# Subtest: second muzzle pass still reaches a flat target
ok 15 - second muzzle pass still reaches a flat target
  ---
  duration_ms: 10.108917
  type: 'test'
  ...
# Subtest: path trace matches the live shell first contact
ok 16 - path trace matches the live shell first contact
  ---
  duration_ms: 2.483583
  type: 'test'
  ...
# Subtest: muzzle offset matches the core eye offset
ok 17 - muzzle offset matches the core eye offset
  ---
  duration_ms: 0.054708
  type: 'test'
  ...
# Subtest: primary target prefers the smaller aim angle and the lower id
ok 18 - primary target prefers the smaller aim angle and the lower id
  ---
  duration_ms: 0.129375
  type: 'test'
  ...
# Subtest: helper recomputes every 12 ticks and at once when the target changes
ok 19 - helper recomputes every 12 ticks and at once when the target changes
  ---
  duration_ms: 39.646375
  type: 'test'
  ...
# Subtest: helper matches live launch
ok 20 - helper matches live launch
  ---
  duration_ms: 22.352208
  type: 'test'
  ...
# Subtest: helper arming state matches live shell
ok 21 - helper arming state matches live shell
  ---
  duration_ms: 16.347625
  type: 'test'
  ...
# Subtest: helper reads speed, gravity, inheritance, muzzle and arming from the live config
ok 22 - helper reads speed, gravity, inheritance, muzzle and arming from the live config
  ---
  duration_ms: 17.392292
  type: 'test'
  ...
# (node:61751) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: disc jump spends one disc and health and leaves the ground without jump or jet
ok 23 - disc jump spends one disc and health and leaves the ground without jump or jet
  ---
  duration_ms: 24.966042
  type: 'test'
  ...
# Subtest: closer exposed blast deals strictly more damage and impulse than a farther one
ok 24 - closer exposed blast deals strictly more damage and impulse than a farther one
  ---
  duration_ms: 1.020542
  type: 'test'
  ...
# Subtest: medium and heavy blast impulse is the light impulse divided by suit mass
ok 25 - medium and heavy blast impulse is the light impulse divided by suit mass
  ---
  duration_ms: 0.68325
  type: 'test'
  ...
# Subtest: blast launch survives ski-off walking and landing still stops
ok 26 - blast launch survives ski-off walking and landing still stops
  ---
  duration_ms: 0.41175
  type: 'test'
  ...
# Subtest: terrain between a blast and the player blocks damage and impulse
ok 27 - terrain between a blast and the player blocks damage and impulse
  ---
  duration_ms: 0.407417
  type: 'test'
  ...
# Subtest: one explosion applies one damage event per target
ok 28 - one explosion applies one damage event per target
  ---
  duration_ms: 1.203958
  type: 'test'
  ...
# Subtest: disc speed, inheritance, expiry, cooldown and empty ammo follow the launcher
ok 29 - disc speed, inheritance, expiry, cooldown and empty ammo follow the launcher
  ---
  duration_ms: 18.640875
  type: 'test'
  ...
# Subtest: a disc cannot pass through terrain or a practice target between ticks
ok 30 - a disc cannot pass through terrain or a practice target between ticks
  ---
  duration_ms: 0.559042
  type: 'test'
  ...
# Subtest: default jet drain, recharge and trajectory match the normalised energy pool
ok 31 - default jet drain, recharge and trajectory match the normalised energy pool
  ---
  duration_ms: 2.848
  type: 'test'
  ...
# Subtest: medkit heals once, stops on damage, and does not overheal
ok 32 - medkit heals once, stops on damage, and does not overheal
  ---
  duration_ms: 2.639708
  type: 'test'
  ...
# Subtest: a lethal self-blast fails the attempt once and reset clears combat state
ok 33 - a lethal self-blast fails the attempt once and reset clears combat state
  ---
  duration_ms: 0.557958
  type: 'test'
  ...
# Subtest: render cadence does not change the combat simulation
ok 34 - render cadence does not change the combat simulation
  ---
  duration_ms: 18.166416
  type: 'test'
  ...
# (node:61752) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: exercise remains ready on the home pad and starts on departure
ok 35 - exercise remains ready on the home pad and starts on departure
  ---
  duration_ms: 1.004959
  type: 'test'
  ...
# Subtest: passing high above the enemy or home standard does not collect or capture
ok 36 - passing high above the enemy or home standard does not collect or capture
  ---
  duration_ms: 0.178834
  type: 'test'
  ...
# Subtest: swept proximity collects the enemy standard even with endpoints outside its radius
ok 37 - swept proximity collects the enemy standard even with endpoints outside its radius
  ---
  duration_ms: 0.080292
  type: 'test'
  ...
# Subtest: swept return captures once and freezes the completion timer
ok 38 - swept return captures once and freezes the completion timer
  ---
  duration_ms: 0.086083
  type: 'test'
  ...
# Subtest: reset clears a completed attempt, projectiles, hits, and target cooldowns
ok 39 - reset clears a completed attempt, projectiles, hits, and target cooldowns
  ---
  duration_ms: 0.802625
  type: 'test'
  ...
# Subtest: a fired projectile hits a visible nearby target and starts its respawn timer
ok 40 - a fired projectile hits a visible nearby target and starts its respawn timer
  ---
  duration_ms: 21.557167
  type: 'test'
  ...
# Subtest: projectiles expire after their maximum lifetime
ok 41 - projectiles expire after their maximum lifetime
  ---
  duration_ms: 0.730083
  type: 'test'
  ...
# (node:61753) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: loadout capacities: each suit accepts exactly 3/5/4 held items and rejects one more
ok 42 - loadout capacities: each suit accepts exactly 3/5/4 held items and rejects one more
  ---
  duration_ms: 0.469583
  type: 'test'
  ...
# Subtest: loadout legality: mortar, shield, duplicates and the default presets
ok 43 - loadout legality: mortar, shield, duplicates and the default presets
  ---
  duration_ms: 1.015541
  type: 'test'
  ...
# Subtest: ammo pools exist only for equipped items and match suit capacities
ok 44 - ammo pools exist only for equipped items and match suit capacities
  ---
  duration_ms: 0.884375
  type: 'test'
  ...
# (node:61754) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: mesh triangles and collision samples agree at barycentric interior points
ok 45 - mesh triangles and collision samples agree at barycentric interior points
  ---
  duration_ms: 13.73125
  type: 'test'
  ...
# Subtest: flat skiing creates no motion without input and dissipates existing motion slowly
ok 46 - flat skiing creates no motion without input and dissipates existing motion slowly
  ---
  duration_ms: 1.612625
  type: 'test'
  ...
# Subtest: downhill skiing accelerates with jets off, without a ski-button boost
ok 47 - downhill skiing accelerates with jets off, without a ski-button boost
  ---
  duration_ms: 0.906958
  type: 'test'
  ...
# Subtest: releasing ski while grounded stops high-speed travel immediately without input
ok 48 - releasing ski while grounded stops high-speed travel immediately without input
  ---
  duration_ms: 1.976583
  type: 'test'
  ...
# Subtest: grounded ski-to-walk obeys a new direction and suit speed without residual lateral drift
ok 49 - grounded ski-to-walk obeys a new direction and suit speed without residual lateral drift
  ---
  duration_ms: 0.363708
  type: 'test'
  ...
# Subtest: grounded walking preserves analog magnitude and has no diagonal speed bonus
ok 50 - grounded walking preserves analog magnitude and has no diagonal speed bonus
  ---
  duration_ms: 0.226792
  type: 'test'
  ...
# Subtest: releasing ski holds the boots still on an inclined surface
ok 51 - releasing ski holds the boots still on an inclined surface
  ---
  duration_ms: 2.664333
  type: 'test'
  ...
# Subtest: high-speed landing applies walking control on the contact substep
ok 52 - high-speed landing applies walking control on the contact substep
  ---
  duration_ms: 0.180708
  type: 'test'
  ...
# Subtest: releasing ski in flight preserves momentum until genuine ground contact
ok 53 - releasing ski in flight preserves momentum until genuine ground contact
  ---
  duration_ms: 0.468292
  type: 'test'
  ...
# Subtest: walking can jump with ski released and keeps its takeoff momentum
ok 54 - walking can jump with ski released and keeps its takeoff momentum
  ---
  duration_ms: 0.2785
  type: 'test'
  ...
# Subtest: all armour presets can lift off and exhibit distinct lateral thrust
ok 55 - all armour presets can lift off and exhibit distinct lateral thrust
  ---
  duration_ms: 0.722041
  type: 'test'
  ...
# Subtest: empty held jets stay empty; releasing allows bounded recharge
ok 56 - empty held jets stay empty; releasing allows bounded recharge
  ---
  duration_ms: 2.213667
  type: 'test'
  ...
# Subtest: jump separates from ground and is not snapped down during ascent
ok 57 - jump separates from ground and is not snapped down during ascent
  ---
  duration_ms: 0.089292
  type: 'test'
  ...
# Subtest: airborne momentum persists, and axes have correct camera yaw and no diagonal bonus
ok 58 - airborne momentum persists, and axes have correct camera yaw and no diagonal bonus
  ---
  duration_ms: 0.642875
  type: 'test'
  ...
# Subtest: render cadence does not alter a fixed-step simulation
ok 59 - render cadence does not alter a fixed-step simulation
  ---
  duration_ms: 1.682542
  type: 'test'
  ...
# Subtest: high-speed and varied-input trajectories stay finite and above terrain
ok 60 - high-speed and varied-input trajectories stay finite and above terrain
  ---
  duration_ms: 3.911875
  type: 'test'
  ...
# Subtest: blast-free movement is numerically identical to the pre-combat controller
ok 61 - blast-free movement is numerically identical to the pre-combat controller
  ---
  duration_ms: 16.62875
  type: 'test'
  ...
# Subtest: invalid state recovers to a safe spawn without throwing
ok 62 - invalid state recovers to a safe spawn without throwing
  ---
  duration_ms: 0.218416
  type: 'test'
  ...
# (node:61755) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: slot selection: keys 1-5 select filled slots and never change suit, position, HP, energy or ammo
ok 63 - slot selection: keys 1-5 select filled slots and never change suit, position, HP, energy or ammo
  ---
  duration_ms: 1.87875
  type: 'test'
  ...
# Subtest: switching cannot bypass cadence: cooldown and shot index persist across holster
ok 64 - switching cannot bypass cadence: cooldown and shot index persist across holster
  ---
  duration_ms: 33.066708
  type: 'test'
  ...
# Subtest: chaingun spin-up: no round before 0.30 s and then one round every 12 ticks
ok 65 - chaingun spin-up: no round before 0.30 s and then one round every 12 ticks
  ---
  duration_ms: 2.2575
  type: 'test'
  ...
# Subtest: chaingun spread determinism: indices 0..31 match the section 6 formula and repeat every 16
ok 66 - chaingun spread determinism: indices 0..31 match the section 6 formula and repeat every 16
  ---
  duration_ms: 1.196
  type: 'test'
  ...
# Subtest: chaingun no tunnelling: a 425 m/s round cannot pass through a target or terrain
ok 67 - chaingun no tunnelling: a 425 m/s round cannot pass through a target or terrain
  ---
  duration_ms: 0.588042
  type: 'test'
  ...
# Subtest: chaingun inheritance: round velocity is aim direction times 425 plus shooter velocity
ok 68 - chaingun inheritance: round velocity is aim direction times 425 plus shooter velocity
  ---
  duration_ms: 0.182792
  type: 'test'
  ...
# Subtest: grenade pre-arm bounce uses the section 6 velocity and deals no damage
ok 69 - grenade pre-arm bounce uses the section 6 velocity and deals no damage
  ---
  duration_ms: 0.599667
  type: 'test'
  ...
# Subtest: grenade post-arm detonation: the first collision at or after 1.0 s detonates once
ok 70 - grenade post-arm detonation: the first collision at or after 1.0 s detonates once
  ---
  duration_ms: 0.371667
  type: 'test'
  ...
# Subtest: mortar timing and size: arms at 2.0 s with a 20 m 160 HP blast
ok 71 - mortar timing and size: arms at 2.0 s with a 20 m 160 HP blast
  ---
  duration_ms: 5.176583
  type: 'test'
  ...
# Subtest: resting arm: a shell at rest detonates on the tick its arming time arrives
ok 72 - resting arm: a shell at rest detonates on the tick its arming time arrives
  ---
  duration_ms: 0.35
  type: 'test'
  ...
# Subtest: lifetime detonation: an airborne shell detonates once at 10 s
ok 73 - lifetime detonation: an airborne shell detonates once at 10 s
  ---
  duration_ms: 0.267458
  type: 'test'
  ...
# Subtest: grenade jump and mortar jump: self-blast damage and impulse follow suit mass
ok 74 - grenade jump and mortar jump: self-blast damage and impulse follow suit mass
  ---
  duration_ms: 0.543042
  type: 'test'
  ...
# Subtest: owner grace: a young shell misses its owner but its blast still hurts
ok 75 - owner grace: a young shell misses its owner but its blast still hurts
  ---
  duration_ms: 0.980083
  type: 'test'
  ...
# Subtest: nominal range: 45-degree grenade and mortar land within 2% of the flat-ground figures
ok 76 - nominal range: 45-degree grenade and mortar land within 2% of the flat-ground figures
  ---
  duration_ms: 32.210667
  type: 'test'
  ...
# Subtest: shield diversion: hostile damage spends energy first and overflow reaches HP
ok 77 - shield diversion: hostile damage spends energy first and overflow reaches HP
  ---
  duration_ms: 0.186167
  type: 'test'
  ...
# Subtest: shield upkeep contention: shield and jets share one pool and do not oscillate at empty
ok 78 - shield upkeep contention: shield and jets share one pool and do not oscillate at empty
  ---
  duration_ms: 1.882625
  type: 'test'
  ...
# Subtest: shield self-blast bypass and lockout: own blast ignores shield and depletion locks reactivation
ok 79 - shield self-blast bypass and lockout: own blast ignores shield and depletion locks reactivation
  ---
  duration_ms: 0.662958
  type: 'test'
  ...
# Subtest: shield legality: a light suit cannot toggle the shield
ok 80 - shield legality: a light suit cannot toggle the shield
  ---
  duration_ms: 0.090916
  type: 'test'
  ...
# Subtest: repair and medical fire is rejected as not implemented and spends nothing
ok 81 - repair and medical fire is rejected as not implemented and spends nothing
  ---
  duration_ms: 0.52625
  type: 'test'
  ...
# Subtest: render cadence: 30/60/144 Hz with all four weapons and shield match
ok 82 - render cadence: 30/60/144 Hz with all four weapons and shield match
  ---
  duration_ms: 26.014
  type: 'test'
  ...
1..82
# tests 82
# suites 0
# pass 82
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 291.046667
```

## Deviations and skipped rules

No mandated test was skipped or failed.

`public/stations.js` does not exist. Increment 5 does not call it. No station rule was skipped.

Not built, because this increment's allowlist and the task both leave them to other increments:

- Laser finder ray, energy drain, designation registry, and cue cooldown (increment 4). `targeting.js` has no finder state.
- `getTeamTargetPoints` (increment 3). The helper takes points as arguments.
- HUD markers, the guaranteed-hit icon (there is none), and drawing `Target lost` (increment 7). The strings are exported as data.
- Game-tick wiring in `game.js` / `main.js`. `stepHelper` is pure and nothing in the running game calls it yet.

Deviations from a literal reading of section 2.9:

1. **Walls and roofs are boxes on the pure tracer only.** Live solids in `sweepProjectile` are infinite horizontal floors hit from above, so a 6 m wall and an overhead roof cannot block `flyExplosive`. `traceProjectilePath` sweeps axis-aligned `world.boxes` in addition to terrain and those floors. The live bounce loop was not changed. Floor contact positions still match the live shell (see the extra test). The box test expands the box by the sphere radius (exact for face hits; corners are slightly early). `world.boxes` stays as it is. It must be replaced by the shared collision module when one is merged.
2. **The tracer stops at first contact.** It does not bounce or detonate. Section 2.9 asks for that stop. It is not a second copy of `flyExplosive`'s post-hit bounce loop. A later edit to the bounce loop will not move this tracer; the agreement test locks the first floor contact only.
3. **Fixture ranges the plan left unnamed.** The 6 m wall is on a 40 m level launcher shot, centred at 20 m. At 100 m the low arc crests near 9.5 m and would clear a 6 m wall. The roof test is the 20 m launcher shot, with the roof bottom 8 m above the muzzle, and the low arc stays `unarmed`. The inherited-velocity case uses `M = (0,0,0)`, `T = (70, 6, −12)`, `s = 55`, and `w = (5, 0, −3)`. Above and below uses launcher speed 55, `M = (0,0,0)`, 60 m horizontal, heights ±15 m. The flat floor is `y = 4000` so the valley terrain is not the landing surface. The shell centre starts one radius above that floor, so a level solution meets the plane at the target.
4. **`range` is one number.** It is `|T − M|` for the muzzle the caller passed, or for the muzzle of the current eye aim before the per-solution second pass. Low and high are then traced from their own refined muzzles, which can differ by centimetres.
5. **`contactTick` is `computedTick + stepIndex`.** `stepIndex` is the 0-based `1/120` s step that contains the contact. A live `projectile_bounced` event can carry a game tick one higher, because the game clock advances before the projectile step. The contact position matches; the tick index is the step offset.
6. **Signed zero in yaw.** Yaw is `atan2(−u.x, −u.z || 0)`. Coercing an exact zero avoids `±π` on engines where `atan2(±1, −0)` is `±π`. On Node 22.22.2, `atan2(−1, −0)` is already `−π/2`, so the closed-form +X shot is unchanged. The round-trip through `aimFromAngles` is asserted.
7. **Moving actors.** A point with `moving: true` or `kind: 'actor'` still receives the four states. The result sets `predicted: false`. The plan gives no separate sentence to replace those states. There is no guaranteed-hit icon in this increment.
8. **Roots between 0 and `1/120` s are not bracketed.** The plan samples `j = 1 … 120·L` and only brackets sign changes between those samples. None of the mandated times fall in that first interval.

## Open questions

- Increment 7 draws one range. Should that number stay on the current muzzle, or should each of low and high carry `|T − refined muzzle|`?
- A moving actor is marked `predicted: false` and still has `clear` / `blocked` / `unarmed`. Should the HUD hide those states until increment 7 writes the "not predicted" line?
- Increment 4 will add finder code to this same `public/targeting.js`. The solver exports are stable names: `solveBallistic`, `evaluateBallistics`, `muzzleFromAim`, `selectPrimaryTarget`, `createHelperState`, `stepHelper`, `traceProjectilePath`.
