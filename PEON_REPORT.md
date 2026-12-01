# PEON_REPORT

Branch `peon/lf-arsenal-134`. Increments 1, 3 and 4 of `docs/plans/PLAN_ARSENAL_EXPANSION.md` (blaster, laser rifle, drain lance). Increment 2 (plasma gun behaviour), increment 5 (HUD) and increment 6 (audio, docs) were not done.

## What changed

- `public/weapons.js`: `COMBAT_CONFIG_VERSION` is 2. Catalogue rows for `blaster`, `plasma`, `laserRifle` and `drainLance`, all `released: false`. Plasma ammo capacity is light 30 / medium 40 / heavy 50. Plasma `kind` is `unimplemented` and it does not fire. The original six weapons stay `released: true` through the catalogue helper. Default presets are unchanged.
- `public/combat.js`: blaster bolts use the existing bullet stepper and sweep. The laser rifle uses the existing aim ray. The drain lance uses the existing continuous allocator (`weaponBeam`) and the extended tool-stop (`stopSustained`). New state: `drainBeam`, `lastDisruptedTick`, `lanceLockTick`, `firing`. A held lance lock is `countsAsFiring` so a later station module can read it.
- `public/resources.js`: `takeContinuous` accepts `weaponBeam`. A zero or omitted beam leaves the old jet, tool and shield fractions.
- `public/loadouts.js`: `item_requires_light` and `item_requires_energy_pack` are checked before the older suit and pack errors. `equipLoadout` refuses a bad preset without mutating the live loadout.
- `public/input.js`: `firePressed` is a one-shot edge (`armEdge` / `consumeEdge`), same latch idea as jump. A zero-tick frame does not consume it.
- `public/game.js`: orchestration only. A fresh attempt resets lance state. Recharge is skipped while a lance lock is active, starved, or released on that same tick.
- Tests: `tests/arsenal-blaster.test.mjs`, `tests/arsenal-rifle.test.mjs`, `tests/arsenal-drain.test.mjs`, helper `tests/fixtures/arsenal.mjs`.

No edits to `public/physics.js`, `public/terrain.js`, `public/main.js`, `public/standalone.html`, `docs/`, or any pre-existing test. No existing assertion enumerated the whole item catalogue, so none was extended.

## Why

The plan is the source for the numbers. The blaster is an atomic 0.08 energy bolt (36-tick interval, 200 m/s, inheritance 0.5, 20 HP, no impulse) debited before jets. The laser rifle is light-plus-energy-pack only, semi-automatic, and spends `min(energy, 0.60)` once energy is at least 0.20, dealing `75 * e / 0.60` along a 500 m ray. The drain lance is a 35 m beam that asks the allocator for 0.12 energy/s and, at funding fraction `p`, deals `(8/120)*p` HP and removes `(0.40/120)*p` enemy energy. Open question 3 was not accepted: practice targets take lance HP only.

## How verified

`npm test` (`node --test tests/*.test.mjs`) — 100 tests, 100 pass, 0 fail. That is the 65 pre-existing tests, unmodified, plus 10 blaster, 11 rifle and 14 drain tests. No browser and no network.

```text

> long-feud-movement-demo@0.1.0 test
> node --test tests/*.test.mjs

(node:78749) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
TAP version 13
# (node:78750) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: blaster shot debits 0.08 energy and spawns one bolt
ok 1 - blaster shot debits 0.08 energy and spawns one bolt
  ---
  duration_ms: 21.027958
  type: 'test'
  ...
# Subtest: blaster refuses below 0.08 without debit
ok 2 - blaster refuses below 0.08 without debit
  ---
  duration_ms: 30.196209
  type: 'test'
  ...
# Subtest: blaster at exactly 0.08 fires and leaves zero
ok 3 - blaster at exactly 0.08 fires and leaves zero
  ---
  duration_ms: 0.703625
  type: 'test'
  ...
# Subtest: held blaster repeats every 36 ticks
ok 4 - held blaster repeats every 36 ticks
  ---
  duration_ms: 19.576584
  type: 'test'
  ...
# Subtest: blaster hit deals 20 HP to a hostile and 0 to a friendly
ok 5 - blaster hit deals 20 HP to a hostile and 0 to a friendly
  ---
  duration_ms: 0.789166
  type: 'test'
  ...
# Subtest: blaster inherits half the shooter velocity
ok 6 - blaster inherits half the shooter velocity
  ---
  duration_ms: 0.177666
  type: 'test'
  ...
# Subtest: blaster bolt cannot tunnel through a 0.2 m wall at 200 m/s
ok 7 - blaster bolt cannot tunnel through a 0.2 m wall at 200 m/s
  ---
  duration_ms: 0.3535
  type: 'test'
  ...
# Subtest: blaster bolt expires after 240 ticks without damage
ok 8 - blaster bolt expires after 240 ticks without damage
  ---
  duration_ms: 12.49325
  type: 'test'
  ...
# Subtest: atomic shot is paid before jets
ok 9 - atomic shot is paid before jets
  ---
  duration_ms: 0.470791
  type: 'test'
  ...
# Subtest: blaster firing does not block recharge
ok 10 - blaster firing does not block recharge
  ---
  duration_ms: 2.295458
  type: 'test'
  ...
# (node:78751) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: lance on hostile for 1 s deals 8 HP and removes 0.40 energy
ok 11 - lance on hostile for 1 s deals 8 HP and removes 0.40 energy
  ---
  duration_ms: 57.587125
  type: 'test'
  ...
# Subtest: lance does nothing to a friendly
ok 12 - lance does nothing to a friendly
  ---
  duration_ms: 9.519375
  type: 'test'
  ...
# Subtest: lance with no target costs nothing and does not block recharge
ok 13 - lance with no target costs nothing and does not block recharge
  ---
  duration_ms: 5.636458
  type: 'test'
  ...
# Subtest: lance needs 0.03 to start
ok 14 - lance needs 0.03 to start
  ---
  duration_ms: 1.578875
  type: 'test'
  ...
# Subtest: starved lance blocks recharge and deals nothing
ok 15 - starved lance blocks recharge and deals nothing
  ---
  duration_ms: 11.07525
  type: 'test'
  ...
# Subtest: partial funding scales both effects
ok 16 - partial funding scales both effects
  ---
  duration_ms: 0.456875
  type: 'test'
  ...
# Subtest: lance stops beyond 35 m and behind cover
ok 17 - lance stops beyond 35 m and behind cover
  ---
  duration_ms: 10.259291
  type: 'test'
  ...
# Subtest: shield absorbs lance damage then disruption takes the rest
ok 18 - shield absorbs lance damage then disruption takes the rest
  ---
  duration_ms: 1.123375
  type: 'test'
  ...
# Subtest: lance cancels the target's medkit
ok 19 - lance cancels the target's medkit
  ---
  duration_ms: 0.354625
  type: 'test'
  ...
# Subtest: lance is firing for medkit and station rules
ok 20 - lance is firing for medkit and station rules
  ---
  duration_ms: 0.403875
  type: 'test'
  ...
# Subtest: switching item stops the beam with reason switched
ok 21 - switching item stops the beam with reason switched
  ---
  duration_ms: 0.293041
  type: 'test'
  ...
# Subtest: target death stops with target_dead and later same-tick lance energy is refunded
ok 22 - target death stops with target_dead and later same-tick lance energy is refunded
  ---
  duration_ms: 4.798958
  type: 'test'
  ...
# Subtest: fresh attempt resets drainBeam to idle
ok 23 - fresh attempt resets drainBeam to idle
  ---
  duration_ms: 0.372833
  type: 'test'
  ...
# Subtest: practice target takes lance HP and no energy disruption
ok 24 - practice target takes lance HP and no energy disruption
  ---
  duration_ms: 0.258333
  type: 'test'
  ...
# (node:78752) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: rifle legal only on light with energy pack
ok 25 - rifle legal only on light with energy pack
  ---
  duration_ms: 1.797666
  type: 'test'
  ...
# Subtest: rifle full charge spends 0.60 and deals 75
ok 26 - rifle full charge spends 0.60 and deals 75
  ---
  duration_ms: 29.3045
  type: 'test'
  ...
# Subtest: rifle partial charge is linear
ok 27 - rifle partial charge is linear
  ---
  duration_ms: 10.372875
  type: 'test'
  ...
# Subtest: rifle refuses below 0.20
ok 28 - rifle refuses below 0.20
  ---
  duration_ms: 0.49475
  type: 'test'
  ...
# Subtest: rifle stops at the first solid
ok 29 - rifle stops at the first solid
  ---
  duration_ms: 8.469833
  type: 'test'
  ...
# Subtest: rifle range is 500 m
ok 30 - rifle range is 500 m
  ---
  duration_ms: 14.210375
  type: 'test'
  ...
# Subtest: rifle is semi-automatic
ok 31 - rifle is semi-automatic
  ---
  duration_ms: 9.208625
  type: 'test'
  ...
# Subtest: rifle press inside the interval does nothing and is not queued
ok 32 - rifle press inside the interval does nothing and is not queued
  ---
  duration_ms: 3.022584
  type: 'test'
  ...
# Subtest: friendly blocks rifle and takes 0
ok 33 - friendly blocks rifle and takes 0
  ---
  duration_ms: 2.332292
  type: 'test'
  ...
# Subtest: shield absorbs rifle damage
ok 34 - shield absorbs rifle damage
  ---
  duration_ms: 2.177875
  type: 'test'
  ...
# Subtest: firePressed survives a zero-tick frame and is consumed once
ok 35 - firePressed survives a zero-tick frame and is consumed once
  ---
  duration_ms: 0.120209
  type: 'test'
  ...
# (node:78753) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: ski sound requires ground contact and held ski; wind remains audible in flight
ok 36 - ski sound requires ground contact and held ski; wind remains audible in flight
  ---
  duration_ms: 0.942792
  type: 'test'
  ...
# Subtest: ground contact mix follows tangent speed, while vertical falling contributes to wind
ok 37 - ground contact mix follows tangent speed, while vertical falling contributes to wind
  ---
  duration_ms: 0.092042
  type: 'test'
  ...
# Subtest: jet audio follows actual thrust, independent of speed or stored energy
ok 38 - jet audio follows actual thrust, independent of speed or stored energy
  ---
  duration_ms: 0.09675
  type: 'test'
  ...
# Subtest: paused state is silent and movement layers remain bounded at exceptional speeds
ok 39 - paused state is silent and movement layers remain bounded at exceptional speeds
  ---
  duration_ms: 1.415625
  type: 'test'
  ...
# Subtest: landing responds to incoming normal velocity and ignores tangential travel
ok 40 - landing responds to incoming normal velocity and ignores tangential travel
  ---
  duration_ms: 0.108625
  type: 'test'
  ...
# (node:78754) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: disc jump spends one disc and health and leaves the ground without jump or jet
ok 41 - disc jump spends one disc and health and leaves the ground without jump or jet
  ---
  duration_ms: 29.545833
  type: 'test'
  ...
# Subtest: closer exposed blast deals strictly more damage and impulse than a farther one
ok 42 - closer exposed blast deals strictly more damage and impulse than a farther one
  ---
  duration_ms: 2.317042
  type: 'test'
  ...
# Subtest: medium and heavy blast impulse is the light impulse divided by suit mass
ok 43 - medium and heavy blast impulse is the light impulse divided by suit mass
  ---
  duration_ms: 0.875583
  type: 'test'
  ...
# Subtest: blast launch survives ski-off walking and landing still stops
ok 44 - blast launch survives ski-off walking and landing still stops
  ---
  duration_ms: 1.29075
  type: 'test'
  ...
# Subtest: terrain between a blast and the player blocks damage and impulse
ok 45 - terrain between a blast and the player blocks damage and impulse
  ---
  duration_ms: 0.703541
  type: 'test'
  ...
# Subtest: one explosion applies one damage event per target
ok 46 - one explosion applies one damage event per target
  ---
  duration_ms: 2.400875
  type: 'test'
  ...
# Subtest: disc speed, inheritance, expiry, cooldown and empty ammo follow the launcher
ok 47 - disc speed, inheritance, expiry, cooldown and empty ammo follow the launcher
  ---
  duration_ms: 47.494166
  type: 'test'
  ...
# Subtest: a disc cannot pass through terrain or a practice target between ticks
ok 48 - a disc cannot pass through terrain or a practice target between ticks
  ---
  duration_ms: 0.414334
  type: 'test'
  ...
# Subtest: default jet drain, recharge and trajectory match the normalised energy pool
ok 49 - default jet drain, recharge and trajectory match the normalised energy pool
  ---
  duration_ms: 5.677458
  type: 'test'
  ...
# Subtest: medkit heals once, stops on damage, and does not overheal
ok 50 - medkit heals once, stops on damage, and does not overheal
  ---
  duration_ms: 8.391709
  type: 'test'
  ...
# Subtest: a lethal self-blast fails the attempt once and reset clears combat state
ok 51 - a lethal self-blast fails the attempt once and reset clears combat state
  ---
  duration_ms: 1.26425
  type: 'test'
  ...
# Subtest: render cadence does not change the combat simulation
ok 52 - render cadence does not change the combat simulation
  ---
  duration_ms: 26.768708
  type: 'test'
  ...
# (node:78755) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: exercise remains ready on the home pad and starts on departure
ok 53 - exercise remains ready on the home pad and starts on departure
  ---
  duration_ms: 1.628292
  type: 'test'
  ...
# Subtest: passing high above the enemy or home standard does not collect or capture
ok 54 - passing high above the enemy or home standard does not collect or capture
  ---
  duration_ms: 0.376667
  type: 'test'
  ...
# Subtest: swept proximity collects the enemy standard even with endpoints outside its radius
ok 55 - swept proximity collects the enemy standard even with endpoints outside its radius
  ---
  duration_ms: 0.711625
  type: 'test'
  ...
# Subtest: swept return captures once and freezes the completion timer
ok 56 - swept return captures once and freezes the completion timer
  ---
  duration_ms: 0.323083
  type: 'test'
  ...
# Subtest: reset clears a completed attempt, projectiles, hits, and target cooldowns
ok 57 - reset clears a completed attempt, projectiles, hits, and target cooldowns
  ---
  duration_ms: 0.798333
  type: 'test'
  ...
# Subtest: a fired projectile hits a visible nearby target and starts its respawn timer
ok 58 - a fired projectile hits a visible nearby target and starts its respawn timer
  ---
  duration_ms: 31.579792
  type: 'test'
  ...
# Subtest: projectiles expire after their maximum lifetime
ok 59 - projectiles expire after their maximum lifetime
  ---
  duration_ms: 0.701875
  type: 'test'
  ...
# (node:78756) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: loadout capacities: each suit accepts exactly 3/5/4 held items and rejects one more
ok 60 - loadout capacities: each suit accepts exactly 3/5/4 held items and rejects one more
  ---
  duration_ms: 0.583084
  type: 'test'
  ...
# Subtest: loadout legality: mortar, shield, duplicates and the default presets
ok 61 - loadout legality: mortar, shield, duplicates and the default presets
  ---
  duration_ms: 0.229708
  type: 'test'
  ...
# Subtest: ammo pools exist only for equipped items and match suit capacities
ok 62 - ammo pools exist only for equipped items and match suit capacities
  ---
  duration_ms: 0.392625
  type: 'test'
  ...
# (node:78757) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: mesh triangles and collision samples agree at barycentric interior points
ok 63 - mesh triangles and collision samples agree at barycentric interior points
  ---
  duration_ms: 16.9635
  type: 'test'
  ...
# Subtest: flat skiing creates no motion without input and dissipates existing motion slowly
ok 64 - flat skiing creates no motion without input and dissipates existing motion slowly
  ---
  duration_ms: 1.874917
  type: 'test'
  ...
# Subtest: downhill skiing accelerates with jets off, without a ski-button boost
ok 65 - downhill skiing accelerates with jets off, without a ski-button boost
  ---
  duration_ms: 1.606291
  type: 'test'
  ...
# Subtest: releasing ski while grounded stops high-speed travel immediately without input
ok 66 - releasing ski while grounded stops high-speed travel immediately without input
  ---
  duration_ms: 2.607458
  type: 'test'
  ...
# Subtest: grounded ski-to-walk obeys a new direction and suit speed without residual lateral drift
ok 67 - grounded ski-to-walk obeys a new direction and suit speed without residual lateral drift
  ---
  duration_ms: 0.348333
  type: 'test'
  ...
# Subtest: grounded walking preserves analog magnitude and has no diagonal speed bonus
ok 68 - grounded walking preserves analog magnitude and has no diagonal speed bonus
  ---
  duration_ms: 0.266292
  type: 'test'
  ...
# Subtest: releasing ski holds the boots still on an inclined surface
ok 69 - releasing ski holds the boots still on an inclined surface
  ---
  duration_ms: 3.572709
  type: 'test'
  ...
# Subtest: high-speed landing applies walking control on the contact substep
ok 70 - high-speed landing applies walking control on the contact substep
  ---
  duration_ms: 0.150959
  type: 'test'
  ...
# Subtest: releasing ski in flight preserves momentum until genuine ground contact
ok 71 - releasing ski in flight preserves momentum until genuine ground contact
  ---
  duration_ms: 1.813333
  type: 'test'
  ...
# Subtest: walking can jump with ski released and keeps its takeoff momentum
ok 72 - walking can jump with ski released and keeps its takeoff momentum
  ---
  duration_ms: 0.303167
  type: 'test'
  ...
# Subtest: all armour presets can lift off and exhibit distinct lateral thrust
ok 73 - all armour presets can lift off and exhibit distinct lateral thrust
  ---
  duration_ms: 0.468333
  type: 'test'
  ...
# Subtest: empty held jets stay empty; releasing allows bounded recharge
ok 74 - empty held jets stay empty; releasing allows bounded recharge
  ---
  duration_ms: 6.264333
  type: 'test'
  ...
# Subtest: jump separates from ground and is not snapped down during ascent
ok 75 - jump separates from ground and is not snapped down during ascent
  ---
  duration_ms: 0.14
  type: 'test'
  ...
# Subtest: airborne momentum persists, and axes have correct camera yaw and no diagonal bonus
ok 76 - airborne momentum persists, and axes have correct camera yaw and no diagonal bonus
  ---
  duration_ms: 0.267334
  type: 'test'
  ...
# Subtest: render cadence does not alter a fixed-step simulation
ok 77 - render cadence does not alter a fixed-step simulation
  ---
  duration_ms: 3.2
  type: 'test'
  ...
# Subtest: high-speed and varied-input trajectories stay finite and above terrain
ok 78 - high-speed and varied-input trajectories stay finite and above terrain
  ---
  duration_ms: 10.099
  type: 'test'
  ...
# Subtest: blast-free movement is numerically identical to the pre-combat controller
ok 79 - blast-free movement is numerically identical to the pre-combat controller
  ---
  duration_ms: 32.177583
  type: 'test'
  ...
# Subtest: invalid state recovers to a safe spawn without throwing
ok 80 - invalid state recovers to a safe spawn without throwing
  ---
  duration_ms: 0.428625
  type: 'test'
  ...
# (node:78758) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: slot selection: keys 1-5 select filled slots and never change suit, position, HP, energy or ammo
ok 81 - slot selection: keys 1-5 select filled slots and never change suit, position, HP, energy or ammo
  ---
  duration_ms: 2.313708
  type: 'test'
  ...
# Subtest: switching cannot bypass cadence: cooldown and shot index persist across holster
ok 82 - switching cannot bypass cadence: cooldown and shot index persist across holster
  ---
  duration_ms: 66.4075
  type: 'test'
  ...
# Subtest: chaingun spin-up: no round before 0.30 s and then one round every 12 ticks
ok 83 - chaingun spin-up: no round before 0.30 s and then one round every 12 ticks
  ---
  duration_ms: 2.566875
  type: 'test'
  ...
# Subtest: chaingun spread determinism: indices 0..31 match the section 6 formula and repeat every 16
ok 84 - chaingun spread determinism: indices 0..31 match the section 6 formula and repeat every 16
  ---
  duration_ms: 0.902125
  type: 'test'
  ...
# Subtest: chaingun no tunnelling: a 425 m/s round cannot pass through a target or terrain
ok 85 - chaingun no tunnelling: a 425 m/s round cannot pass through a target or terrain
  ---
  duration_ms: 0.644042
  type: 'test'
  ...
# Subtest: chaingun inheritance: round velocity is aim direction times 425 plus shooter velocity
ok 86 - chaingun inheritance: round velocity is aim direction times 425 plus shooter velocity
  ---
  duration_ms: 0.203958
  type: 'test'
  ...
# Subtest: grenade pre-arm bounce uses the section 6 velocity and deals no damage
ok 87 - grenade pre-arm bounce uses the section 6 velocity and deals no damage
  ---
  duration_ms: 0.472875
  type: 'test'
  ...
# Subtest: grenade post-arm detonation: the first collision at or after 1.0 s detonates once
ok 88 - grenade post-arm detonation: the first collision at or after 1.0 s detonates once
  ---
  duration_ms: 0.331333
  type: 'test'
  ...
# Subtest: mortar timing and size: arms at 2.0 s with a 20 m 160 HP blast
ok 89 - mortar timing and size: arms at 2.0 s with a 20 m 160 HP blast
  ---
  duration_ms: 7.777916
  type: 'test'
  ...
# Subtest: resting arm: a shell at rest detonates on the tick its arming time arrives
ok 90 - resting arm: a shell at rest detonates on the tick its arming time arrives
  ---
  duration_ms: 0.390375
  type: 'test'
  ...
# Subtest: lifetime detonation: an airborne shell detonates once at 10 s
ok 91 - lifetime detonation: an airborne shell detonates once at 10 s
  ---
  duration_ms: 0.2905
  type: 'test'
  ...
# Subtest: grenade jump and mortar jump: self-blast damage and impulse follow suit mass
ok 92 - grenade jump and mortar jump: self-blast damage and impulse follow suit mass
  ---
  duration_ms: 1.115916
  type: 'test'
  ...
# Subtest: owner grace: a young shell misses its owner but its blast still hurts
ok 93 - owner grace: a young shell misses its owner but its blast still hurts
  ---
  duration_ms: 0.474917
  type: 'test'
  ...
# Subtest: nominal range: 45-degree grenade and mortar land within 2% of the flat-ground figures
ok 94 - nominal range: 45-degree grenade and mortar land within 2% of the flat-ground figures
  ---
  duration_ms: 38.757959
  type: 'test'
  ...
# Subtest: shield diversion: hostile damage spends energy first and overflow reaches HP
ok 95 - shield diversion: hostile damage spends energy first and overflow reaches HP
  ---
  duration_ms: 0.237417
  type: 'test'
  ...
# Subtest: shield upkeep contention: shield and jets share one pool and do not oscillate at empty
ok 96 - shield upkeep contention: shield and jets share one pool and do not oscillate at empty
  ---
  duration_ms: 2.150917
  type: 'test'
  ...
# Subtest: shield self-blast bypass and lockout: own blast ignores shield and depletion locks reactivation
ok 97 - shield self-blast bypass and lockout: own blast ignores shield and depletion locks reactivation
  ---
  duration_ms: 1.038834
  type: 'test'
  ...
# Subtest: shield legality: a light suit cannot toggle the shield
ok 98 - shield legality: a light suit cannot toggle the shield
  ---
  duration_ms: 0.130625
  type: 'test'
  ...
# Subtest: repair and medical fire is rejected as not implemented and spends nothing
ok 99 - repair and medical fire is rejected as not implemented and spends nothing
  ---
  duration_ms: 0.316333
  type: 'test'
  ...
# Subtest: render cadence: 30/60/144 Hz with all four weapons and shield match
ok 100 - render cadence: 30/60/144 Hz with all four weapons and shield match
  ---
  duration_ms: 23.732875
  type: 'test'
  ...
1..100
# tests 100
# suites 0
# pass 100
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 246.114125

```

## Mandated tests

All of these passed in the `npm test` run above.

Blaster (`tests/arsenal-blaster.test.mjs`):

- pass — blaster shot debits 0.08 energy and spawns one bolt
- pass — blaster refuses below 0.08 without debit
- pass — blaster at exactly 0.08 fires and leaves zero
- pass — held blaster repeats every 36 ticks
- pass — blaster hit deals 20 HP to a hostile and 0 to a friendly
- pass — blaster inherits half the shooter velocity
- pass — blaster bolt cannot tunnel through a 0.2 m wall at 200 m/s
- pass — blaster bolt expires after 240 ticks without damage
- pass — atomic shot is paid before jets
- pass — blaster firing does not block recharge

Laser rifle (`tests/arsenal-rifle.test.mjs`):

- pass — rifle legal only on light with energy pack
- pass — rifle full charge spends 0.60 and deals 75
- pass — rifle partial charge is linear
- pass — rifle refuses below 0.20
- pass — rifle stops at the first solid
- pass — rifle range is 500 m
- pass — rifle is semi-automatic
- pass — rifle press inside the interval does nothing and is not queued
- pass — friendly blocks rifle and takes 0
- pass — shield absorbs rifle damage
- pass — firePressed survives a zero-tick frame and is consumed once

Drain lance (`tests/arsenal-drain.test.mjs`):

- pass — lance on hostile for 1 s deals 8 HP and removes 0.40 energy
- pass — lance does nothing to a friendly
- pass — lance with no target costs nothing and does not block recharge
- pass — lance needs 0.03 to start
- pass — starved lance blocks recharge and deals nothing
- pass — partial funding scales both effects
- pass — lance stops beyond 35 m and behind cover
- pass — shield absorbs lance damage then disruption takes the rest
- pass — lance cancels the target's medkit
- pass — lance is firing for medkit and station rules
- pass — switching item stops the beam with reason switched
- pass — target death stops with target_dead and later same-tick lance energy is refunded
- pass — fresh attempt resets drainBeam to idle

Extra test, not in the plan's list, also passed: `practice target takes lance HP and no energy disruption`. It locks the declined open question 3.

## Deviations from the plan

- Blaster world and friendly hits emit the existing chaingun event `impact` (with `damage: 0` on a non-hurt). Hostile hits emit `damage_applied`. The plan's `projectile_impact` name was not added. Milestone D already uses `impact`.
- "Energy ends at 0" and "1.0 → 0.40" are pre-recharge. Those assertions use `stepGame`, which does not recharge. `stepSimulation` recharges afterwards unless jets, shield absorption, or a lance lock block it.
- The blaster recharge-equality test starts both runs at energy 0.5. Starting at 1.0 hides the 0.08 debit against the cap.
- A held lance blocks recharge on the release tick as well. `lanceLockTick` is set to the current tick, then the beam stops. The next idle tick recharges. The starved test asserts energy stays 0 on the release tick and gains one light Energy-pack tick (`0.21/120`) on the following tick.
- "Target unchanged" while starved means no lance HP loss and no `energy_disrupted`. The target's own recharge still runs and is compared with an undrained control.
- Friendly "energy unchanged" is literal on a `stepGame` tick (no debit, no recharge in that API). A separate 30-tick `stepSimulation` shows the shooter's energy matches an idle twin, so recharge continued, and the friendly's energy matches an off-aim twin.
- Partial funding acquires the lock on a full tick first, then sets the shooter to half of one tick of jet demand plus lance demand. Half of that demand is about 0.00142, below the 0.03 start gate. The plan applies 0.03 only to `idle → active`.
- The same-tick refund uses two extra lancers, ids `a` and `b`, teams `home`, victim team `enemy`, victim HP 0.01. `a` pays `0.12/120` and kills. `b` is refunded to 0.5. The primary is not a lancer, and the run does not fail.
- Plasma is a catalogue row only.
- `public/stations.js` does not exist. The station half of "lance is firing for medkit and station rules" is the exported `countsAsFiring` flag and `actor.firing`. The test checks that a locked shooter cannot start a medkit (`medkit_rejected`, reason `firing`) and that `countsAsFiring` stays true while the lock is held. It does not step a station service.

## Tests that could not be written

- Station service stops while the lance is locked. There is no `public/stations.js`, so there is no service tick to interrupt. The firing flag above is what that module should read.
- Increment 2 plasma tests were skipped on purpose, including station resupply.

## Open questions

- Open question 3 (practice targets get an energy gauge) stays declined. Practice targets take HP only. No `energy_disrupted` and no energy field.
- One commit per increment was not possible. The increment-1 commit never landed, and increments 3 and 4 then edited the same files. This tree is one unsplit working copy. Do not rewrite history to fake the split.
- Git commit from this sandbox is recorded in the next section. Nothing was pushed. The branch was not switched.

## Git

Commit identity requested: author and committer `Long Feud Agent <long-feud-agent@users.noreply.github.com>` via `GIT_AUTHOR_NAME`, `GIT_AUTHOR_EMAIL`, `GIT_COMMITTER_NAME` and `GIT_COMMITTER_EMAIL`.

One `git add` of the changed paths, then `git commit`, was attempted. The sandbox blocked the worktree index lock. The git directory is `/Users/llm/projects/longfeud/.git/worktrees/longfeud-equipment-lf-arsenal-134`, outside this worktree. No second git directory, no remote, and no push. The foreman needs to commit. After the failure, `git status --short` still showed every change unstaged and the new files untracked. Nothing was committed.

```text
fatal: Unable to create '/Users/llm/projects/longfeud/.git/worktrees/longfeud-equipment-lf-arsenal-134/index.lock': Operation not permitted
```

