# PEON REPORT — P5 Med Patch and Supply Crate (simulation)

Branch: `peon/lf-packs-p5`. Simulation only. No push.

## Commit

Not committed. `git add` / `git commit` failed before writing a commit. The sandbox returned:

```
fatal: Unable to create '/Users/llm/projects/longfeud/.git/worktrees/longfeud-equipment-lf-packs-p5/index.lock': Operation not permitted
```

No `index.lock` was left behind. The worktree is still on `peon/lf-packs-p5` with unstaged edits and untracked files: `public/pickups.js`, `public/combat.js`, `public/game.js`, `tests/pickups.test.mjs`, `PEON_REPORT.md`. Nothing was pushed. The foreman can commit these paths.

## What changed

- `public/pickups.js` (new). Pure module. Exports `PICKUP_TYPES`, `DEFAULT_PICKUP_LAYOUT`, `createPickups`, `stepPickups`, `resetPickups`.
- `public/combat.js`. Patch heal runs in tick step 5 after the medkit. Positive hostile or self damage, and death, clear `player.patchHeal` before that tick's healing and emit `patch_heal_interrupted`. Firing does not clear it.
- `public/game.js`. `createGame` / `resetGame` build the pickup list. `stepGame` and `stepSimulation` call `stepPickups` after recharge and objectives, using this tick's start feet and the end-of-tick feet.
- `tests/pickups.test.mjs` (new). The ten mandated tests, plus assertions for same-tick id order, a frozen run, and firing.

Relay Valley positions live only in `DEFAULT_PICKUP_LAYOUT`. They are built once from the plan formula (`d = sign(-b.x)`, med patch at `z = +16`, supply crate at `z = -16`, `y = heightAt + 0.6`). `game.js` does not contain those coordinates.

| id | x | y | z |
|---|---:|---:|---:|
| home-med-patch | -314 | 54.950996017456056 | 16 |
| home-supply-crate | -314 | 55.00171051025391 | -16 |
| enemy-med-patch | 314 | 54.8664852142334 | 16 |
| enemy-supply-crate | 314 | 55.08621940612793 | -16 |

No point was moved along z. Milestone E has no outpost solid colliders in this tree.

## Why

Increment P5 adds two respawning field pickups. A Med Patch starts a separate heal channel of 25 HP over 1.0 s (25 HP/s). A Supply Crate adds `floor(0.5 * ammoCapacity)` to each equipped finite weapon pool, clamped to capacity. It does not change HP, energy, medkits, or the pack. Contact is the swept capsule-centre segment within 1.6 m. Same-tick ties go to the lower actor id. A patch collected this tick starts healing on the next tick. Respawn is 2400 ticks (patch) and 3600 ticks (crate) after the collection tick. Completed and failed runs do not advance pickups. Restart (`clearAttempt` / `resetGame`) makes every pickup available and drops patch heal because the fresh player has no `patchHeal` field.

## How it was verified

`npm test` — 97 tests, 97 pass, 0 fail. Output is pasted below, unmodified.

### Mandated tests

| Test | Result |
|---|---|
| pickups: patch heals 25 over one second | pass |
| pickups: full health does not collect | pass |
| pickups: damage cancels patch heal | pass |
| pickups: patch and medkit stack but never overheal | pass |
| pickups: crate grants half capacity | pass |
| pickups: crate ignored when full | pass |
| pickups: respawn timing | pass |
| pickups: swept contact | pass |
| pickups: restart resets | pass |
| pickups: layout clear of solids and staging | pass |

Extra assertions inside those tests, also passing: firing does not cancel a patch; with the ammo pack, disc 3/25 becomes 15, bullets 100 become 200, grenades 10 become 15; lower actor id wins one shared patch; a `complete` run does not respawn a due pickup.

Not run: browser, markers, audio, HUD. This increment is simulation only.

## Skipped rules and presentation

`public/stations.js` does not exist. These rules were not wired to a station:

- Repair-drill start resets pickups. There is no repair-drill entry point. Restart through `clearAttempt` / `resetGame` does reset them.
- "A patch heal does not block station service." Nothing sets a service block from `patchHeal`. There is no service loop to refuse or allow.
- Tick step 5 station supply, including deployer restock. No `stepStations` call was added.
- No mandated test was skipped. None of the ten requires `stations.js`. The layout test uses the station-spec bay footprint (`b.x ± 6`, `z` −22…−14) and service/approach corridor (`b.x ± 2`, `z` −13…−5) as geometry, plus an empty `game.solids` list.

Presentation left for a later increment, per the task (not edited): `public/world-art.js`, `public/main.js`. No neutral markers, labels, or respawn countdown. P5's "markers render" done-when is unmet on purpose.

Also not edited: `public/physics.js`, `public/terrain.js`, `public/index.html`, `public/styles.css`, `public/standalone.html`, docs, audio, existing tests.

## Deviations

- Event name and pickup kind both want the field `type`. Every existing event uses `type` as the event name (`pickup_collected`, `pickup_respawned`, `patch_heal_interrupted`). The pickup kind is `pickupType` (`med_patch` or `supply_crate`). `patch_heal_interrupted` also carries `tick`, matching other events. Payload fields from the plan are present: `pickupId`, `actorId`, `amounts`, `remaining`.
- Respawn check: collected on simulation tick T, still unavailable on T+1 through T+2399 (2399 ticks), available on tick T+2400, one `pickup_respawned`. That is 2400 ticks after the collection tick, which is the plan's "2400 ticks after collection". The respawn is applied after collection, so a player still standing on it does not take it on the respawn tick.
- `stepPickups` runs after the existing objective update, not between recharge and objectives. Recharge is unchanged. A run that becomes `complete` or `failed` on this tick does not collect. Leaving the 12 m home sphere still starts the clock on the existing rule, before collection.
- Equipped finite pools are held-weapon resources passed through `ammoCapacity`. Hand grenade, mine, and beacon counts are not those pools, and a crate does not change them.
- With an ammo pack, the written grant also fills the other light pools: bullets 100/200 become 200, grenades 10/15 become 15. The mandated "bullets 100/100 unchanged" case is the energy pack, where bullet capacity is 100. Both are asserted.
- Contact uses the capsule centre (feet plus half `capsuleHeight`), not the feet point. A grounded pass whose capsule centre is 1.5 m from the pickup collects. At 1.7 m it does not. The feet point would sit about 0.57 m below the pickup and would miss a 1.5 m horizontal pass.
- Milestone E solids are absent, so the layout was not slid along z. The layout test treats "not inside any solid collider" as the documented bay boxes plus `game.solids`, which is empty.
- Patch damage in the cancel test is a self disc. That hit is about 75 HP, so the fixture sets HP to 95 first so the suit survives. The interrupt still happens before that tick's patch heal, and later ticks do not heal.

## Open questions

- Should a future station treat `patchHeal` as invisible to the service block, which is how it behaves now, or does station code need an explicit allow?
- When repair drill exists, its start must call `resetPickups` and clear `patchHeal`. `resetGame` already resets the pickup list.
- P6 / presentation still needs the non-solid white/graphite markers, cross and crate shapes, in-range labels, and the dimmed respawn countdown. Do not tint them cyan or amber.

## Verification output

```
> long-feud-movement-demo@0.1.0 test
> node --test tests/*.test.mjs

(node:90680) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
TAP version 13
# (node:90681) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: ski sound requires ground contact and held ski; wind remains audible in flight
ok 1 - ski sound requires ground contact and held ski; wind remains audible in flight
  ---
  duration_ms: 0.546667
  type: 'test'
  ...
# Subtest: ground contact mix follows tangent speed, while vertical falling contributes to wind
ok 2 - ground contact mix follows tangent speed, while vertical falling contributes to wind
  ---
  duration_ms: 0.172834
  type: 'test'
  ...
# Subtest: jet audio follows actual thrust, independent of speed or stored energy
ok 3 - jet audio follows actual thrust, independent of speed or stored energy
  ---
  duration_ms: 0.202417
  type: 'test'
  ...
# Subtest: paused state is silent and movement layers remain bounded at exceptional speeds
ok 4 - paused state is silent and movement layers remain bounded at exceptional speeds
  ---
  duration_ms: 1.792459
  type: 'test'
  ...
# Subtest: landing responds to incoming normal velocity and ignores tangential travel
ok 5 - landing responds to incoming normal velocity and ignores tangential travel
  ---
  duration_ms: 0.213083
  type: 'test'
  ...
# (node:90682) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: disc jump spends one disc and health and leaves the ground without jump or jet
ok 6 - disc jump spends one disc and health and leaves the ground without jump or jet
  ---
  duration_ms: 31.174833
  type: 'test'
  ...
# Subtest: closer exposed blast deals strictly more damage and impulse than a farther one
ok 7 - closer exposed blast deals strictly more damage and impulse than a farther one
  ---
  duration_ms: 0.964917
  type: 'test'
  ...
# Subtest: medium and heavy blast impulse is the light impulse divided by suit mass
ok 8 - medium and heavy blast impulse is the light impulse divided by suit mass
  ---
  duration_ms: 1.425875
  type: 'test'
  ...
# Subtest: blast launch survives ski-off walking and landing still stops
ok 9 - blast launch survives ski-off walking and landing still stops
  ---
  duration_ms: 0.240458
  type: 'test'
  ...
# Subtest: terrain between a blast and the player blocks damage and impulse
ok 10 - terrain between a blast and the player blocks damage and impulse
  ---
  duration_ms: 0.525958
  type: 'test'
  ...
# Subtest: one explosion applies one damage event per target
ok 11 - one explosion applies one damage event per target
  ---
  duration_ms: 1.5045
  type: 'test'
  ...
# Subtest: disc speed, inheritance, expiry, cooldown and empty ammo follow the launcher
ok 12 - disc speed, inheritance, expiry, cooldown and empty ammo follow the launcher
  ---
  duration_ms: 28.486583
  type: 'test'
  ...
# Subtest: a disc cannot pass through terrain or a practice target between ticks
ok 13 - a disc cannot pass through terrain or a practice target between ticks
  ---
  duration_ms: 0.900917
  type: 'test'
  ...
# Subtest: default jet drain, recharge and trajectory match the normalised energy pool
ok 14 - default jet drain, recharge and trajectory match the normalised energy pool
  ---
  duration_ms: 7.292833
  type: 'test'
  ...
# Subtest: medkit heals once, stops on damage, and does not overheal
ok 15 - medkit heals once, stops on damage, and does not overheal
  ---
  duration_ms: 4.767125
  type: 'test'
  ...
# Subtest: a lethal self-blast fails the attempt once and reset clears combat state
ok 16 - a lethal self-blast fails the attempt once and reset clears combat state
  ---
  duration_ms: 0.425709
  type: 'test'
  ...
# Subtest: render cadence does not change the combat simulation
ok 17 - render cadence does not change the combat simulation
  ---
  duration_ms: 25.017334
  type: 'test'
  ...
# (node:90683) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: exercise remains ready on the home pad and starts on departure
ok 18 - exercise remains ready on the home pad and starts on departure
  ---
  duration_ms: 1.247541
  type: 'test'
  ...
# Subtest: passing high above the enemy or home standard does not collect or capture
ok 19 - passing high above the enemy or home standard does not collect or capture
  ---
  duration_ms: 0.220417
  type: 'test'
  ...
# Subtest: swept proximity collects the enemy standard even with endpoints outside its radius
ok 20 - swept proximity collects the enemy standard even with endpoints outside its radius
  ---
  duration_ms: 0.109959
  type: 'test'
  ...
# Subtest: swept return captures once and freezes the completion timer
ok 21 - swept return captures once and freezes the completion timer
  ---
  duration_ms: 0.136125
  type: 'test'
  ...
# Subtest: reset clears a completed attempt, projectiles, hits, and target cooldowns
ok 22 - reset clears a completed attempt, projectiles, hits, and target cooldowns
  ---
  duration_ms: 0.393375
  type: 'test'
  ...
# Subtest: a fired projectile hits a visible nearby target and starts its respawn timer
ok 23 - a fired projectile hits a visible nearby target and starts its respawn timer
  ---
  duration_ms: 22.857375
  type: 'test'
  ...
# Subtest: projectiles expire after their maximum lifetime
ok 24 - projectiles expire after their maximum lifetime
  ---
  duration_ms: 0.886
  type: 'test'
  ...
# (node:90684) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: charge strength maps 0 to 120 ticks onto 0.3 to 1.0
ok 25 - charge strength maps 0 to 120 ticks onto 0.3 to 1.0
  ---
  duration_ms: 25.4095
  type: 'test'
  ...
# Subtest: fuse starts on release not on press
ok 26 - fuse starts on release not on press
  ---
  duration_ms: 39.307708
  type: 'test'
  ...
# Subtest: moving thrower inherits full velocity
ok 27 - moving thrower inherits full velocity
  ---
  duration_ms: 0.359792
  type: 'test'
  ...
# Subtest: cancel on input clear throws nothing
ok 28 - cancel on input clear throws nothing
  ---
  duration_ms: 0.180625
  type: 'test'
  ...
# Subtest: throw lock blocks a second throw for 60 ticks
ok 29 - throw lock blocks a second throw for 60 ticks
  ---
  duration_ms: 1.68825
  type: 'test'
  ...
# Subtest: impact does not detonate before fuse
ok 30 - impact does not detonate before fuse
  ---
  duration_ms: 11.265708
  type: 'test'
  ...
# Subtest: light grenade jump costs 75 HP and launches
ok 31 - light grenade jump costs 75 HP and launches
  ---
  duration_ms: 21.987125
  type: 'test'
  ...
# Subtest: blocked origin rejects without consuming
ok 32 - blocked origin rejects without consuming
  ---
  duration_ms: 0.423125
  type: 'test'
  ...
# Subtest: owner cap of five live grenades
ok 33 - owner cap of five live grenades
  ---
  duration_ms: 1.403083
  type: 'test'
  ...
# (node:90685) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: throwables config holds every section 2.1 value
ok 34 - throwables config holds every section 2.1 value
  ---
  duration_ms: 1.079
  type: 'test'
  ...
# Subtest: spawn grants full hand pools per suit
ok 35 - spawn grants full hand pools per suit
  ---
  duration_ms: 0.577541
  type: 'test'
  ...
# Subtest: refit clamps hand pools and grants nothing
ok 36 - refit clamps hand pools and grants nothing
  ---
  duration_ms: 0.153625
  type: 'test'
  ...
# Subtest: restart clears throwable state
ok 37 - restart clears throwable state
  ---
  duration_ms: 0.132541
  type: 'test'
  ...
# Subtest: createPlayer gains full hand pools on the first combat tick and a spent pool stays spent
ok 38 - createPlayer gains full hand pools on the first combat tick and a spent pool stays spent
  ---
  duration_ms: 1.895167
  type: 'test'
  ...
# (node:90686) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: loadout capacities: each suit accepts exactly 3/5/4 held items and rejects one more
ok 39 - loadout capacities: each suit accepts exactly 3/5/4 held items and rejects one more
  ---
  duration_ms: 0.484541
  type: 'test'
  ...
# Subtest: loadout legality: mortar, shield, duplicates and the default presets
ok 40 - loadout legality: mortar, shield, duplicates and the default presets
  ---
  duration_ms: 0.198708
  type: 'test'
  ...
# Subtest: ammo pools exist only for equipped items and match suit capacities
ok 41 - ammo pools exist only for equipped items and match suit capacities
  ---
  duration_ms: 0.377792
  type: 'test'
  ...
# (node:90687) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: packs: catalogue lists eleven packs and excludes repair
ok 42 - packs: catalogue lists eleven packs and excludes repair
  ---
  duration_ms: 0.726625
  type: 'test'
  ...
# Subtest: packs: legal packs per suit with empty registry
ok 43 - packs: legal packs per suit with empty registry
  ---
  duration_ms: 0.147458
  type: 'test'
  ...
# Subtest: packs: energy pack recharge equals current traversal
ok 44 - packs: energy pack recharge equals current traversal
  ---
  duration_ms: 2.917584
  type: 'test'
  ...
# Subtest: packs: shield behaviour unchanged after move
ok 45 - packs: shield behaviour unchanged after move
  ---
  duration_ms: 0.223125
  type: 'test'
  ...
# Subtest: packs: Q on energy pack is a no-op
ok 46 - packs: Q on energy pack is a no-op
  ---
  duration_ms: 0.107041
  type: 'test'
  ...
# Subtest: packs: pack change keeps lockout
ok 47 - packs: pack change keeps lockout
  ---
  duration_ms: 0.069625
  type: 'test'
  ...
# Subtest: packs: unavailable pack rejected by validateLoadout
ok 48 - packs: unavailable pack rejected by validateLoadout
  ---
  duration_ms: 0.129833
  type: 'test'
  ...
# Subtest: packs: none is illegal in presets
ok 49 - packs: none is illegal in presets
  ---
  duration_ms: 0.041792
  type: 'test'
  ...
# (node:90688) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: mesh triangles and collision samples agree at barycentric interior points
ok 50 - mesh triangles and collision samples agree at barycentric interior points
  ---
  duration_ms: 18.445541
  type: 'test'
  ...
# Subtest: flat skiing creates no motion without input and dissipates existing motion slowly
ok 51 - flat skiing creates no motion without input and dissipates existing motion slowly
  ---
  duration_ms: 3.603625
  type: 'test'
  ...
# Subtest: downhill skiing accelerates with jets off, without a ski-button boost
ok 52 - downhill skiing accelerates with jets off, without a ski-button boost
  ---
  duration_ms: 1.847459
  type: 'test'
  ...
# Subtest: releasing ski while grounded stops high-speed travel immediately without input
ok 53 - releasing ski while grounded stops high-speed travel immediately without input
  ---
  duration_ms: 2.117416
  type: 'test'
  ...
# Subtest: grounded ski-to-walk obeys a new direction and suit speed without residual lateral drift
ok 54 - grounded ski-to-walk obeys a new direction and suit speed without residual lateral drift
  ---
  duration_ms: 0.434417
  type: 'test'
  ...
# Subtest: grounded walking preserves analog magnitude and has no diagonal speed bonus
ok 55 - grounded walking preserves analog magnitude and has no diagonal speed bonus
  ---
  duration_ms: 0.34575
  type: 'test'
  ...
# Subtest: releasing ski holds the boots still on an inclined surface
ok 56 - releasing ski holds the boots still on an inclined surface
  ---
  duration_ms: 2.970084
  type: 'test'
  ...
# Subtest: high-speed landing applies walking control on the contact substep
ok 57 - high-speed landing applies walking control on the contact substep
  ---
  duration_ms: 0.277
  type: 'test'
  ...
# Subtest: releasing ski in flight preserves momentum until genuine ground contact
ok 58 - releasing ski in flight preserves momentum until genuine ground contact
  ---
  duration_ms: 0.545833
  type: 'test'
  ...
# Subtest: walking can jump with ski released and keeps its takeoff momentum
ok 59 - walking can jump with ski released and keeps its takeoff momentum
  ---
  duration_ms: 0.302625
  type: 'test'
  ...
# Subtest: all armour presets can lift off and exhibit distinct lateral thrust
ok 60 - all armour presets can lift off and exhibit distinct lateral thrust
  ---
  duration_ms: 0.663791
  type: 'test'
  ...
# Subtest: empty held jets stay empty; releasing allows bounded recharge
ok 61 - empty held jets stay empty; releasing allows bounded recharge
  ---
  duration_ms: 2.970625
  type: 'test'
  ...
# Subtest: jump separates from ground and is not snapped down during ascent
ok 62 - jump separates from ground and is not snapped down during ascent
  ---
  duration_ms: 0.194334
  type: 'test'
  ...
# Subtest: airborne momentum persists, and axes have correct camera yaw and no diagonal bonus
ok 63 - airborne momentum persists, and axes have correct camera yaw and no diagonal bonus
  ---
  duration_ms: 0.798875
  type: 'test'
  ...
# Subtest: render cadence does not alter a fixed-step simulation
ok 64 - render cadence does not alter a fixed-step simulation
  ---
  duration_ms: 2.740083
  type: 'test'
  ...
# Subtest: high-speed and varied-input trajectories stay finite and above terrain
ok 65 - high-speed and varied-input trajectories stay finite and above terrain
  ---
  duration_ms: 5.6015
  type: 'test'
  ...
# Subtest: blast-free movement is numerically identical to the pre-combat controller
ok 66 - blast-free movement is numerically identical to the pre-combat controller
  ---
  duration_ms: 27.351125
  type: 'test'
  ...
# Subtest: invalid state recovers to a safe spawn without throwing
ok 67 - invalid state recovers to a safe spawn without throwing
  ---
  duration_ms: 0.104292
  type: 'test'
  ...
# (node:90689) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: pickups: patch heals 25 over one second
ok 68 - pickups: patch heals 25 over one second
  ---
  duration_ms: 22.007208
  type: 'test'
  ...
# Subtest: pickups: full health does not collect
ok 69 - pickups: full health does not collect
  ---
  duration_ms: 0.189292
  type: 'test'
  ...
# Subtest: pickups: damage cancels patch heal
ok 70 - pickups: damage cancels patch heal
  ---
  duration_ms: 12.414
  type: 'test'
  ...
# Subtest: pickups: patch and medkit stack but never overheal
ok 71 - pickups: patch and medkit stack but never overheal
  ---
  duration_ms: 1.385959
  type: 'test'
  ...
# Subtest: pickups: crate grants half capacity
ok 72 - pickups: crate grants half capacity
  ---
  duration_ms: 0.562458
  type: 'test'
  ...
# Subtest: pickups: crate ignored when full
ok 73 - pickups: crate ignored when full
  ---
  duration_ms: 0.210666
  type: 'test'
  ...
# Subtest: pickups: respawn timing
ok 74 - pickups: respawn timing
  ---
  duration_ms: 16.554292
  type: 'test'
  ...
# Subtest: pickups: swept contact
ok 75 - pickups: swept contact
  ---
  duration_ms: 0.449
  type: 'test'
  ...
# Subtest: pickups: restart resets
ok 76 - pickups: restart resets
  ---
  duration_ms: 0.337625
  type: 'test'
  ...
# Subtest: pickups: layout clear of solids and staging
ok 77 - pickups: layout clear of solids and staging
  ---
  duration_ms: 0.341375
  type: 'test'
  ...
# (node:90690) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: slot selection: keys 1-5 select filled slots and never change suit, position, HP, energy or ammo
ok 78 - slot selection: keys 1-5 select filled slots and never change suit, position, HP, energy or ammo
  ---
  duration_ms: 2.347791
  type: 'test'
  ...
# Subtest: switching cannot bypass cadence: cooldown and shot index persist across holster
ok 79 - switching cannot bypass cadence: cooldown and shot index persist across holster
  ---
  duration_ms: 34.760375
  type: 'test'
  ...
# Subtest: chaingun spin-up: no round before 0.30 s and then one round every 12 ticks
ok 80 - chaingun spin-up: no round before 0.30 s and then one round every 12 ticks
  ---
  duration_ms: 4.007417
  type: 'test'
  ...
# Subtest: chaingun spread determinism: indices 0..31 match the section 6 formula and repeat every 16
ok 81 - chaingun spread determinism: indices 0..31 match the section 6 formula and repeat every 16
  ---
  duration_ms: 2.095958
  type: 'test'
  ...
# Subtest: chaingun no tunnelling: a 425 m/s round cannot pass through a target or terrain
ok 82 - chaingun no tunnelling: a 425 m/s round cannot pass through a target or terrain
  ---
  duration_ms: 1.356459
  type: 'test'
  ...
# Subtest: chaingun inheritance: round velocity is aim direction times 425 plus shooter velocity
ok 83 - chaingun inheritance: round velocity is aim direction times 425 plus shooter velocity
  ---
  duration_ms: 0.475667
  type: 'test'
  ...
# Subtest: grenade pre-arm bounce uses the section 6 velocity and deals no damage
ok 84 - grenade pre-arm bounce uses the section 6 velocity and deals no damage
  ---
  duration_ms: 0.901042
  type: 'test'
  ...
# Subtest: grenade post-arm detonation: the first collision at or after 1.0 s detonates once
ok 85 - grenade post-arm detonation: the first collision at or after 1.0 s detonates once
  ---
  duration_ms: 0.756084
  type: 'test'
  ...
# Subtest: mortar timing and size: arms at 2.0 s with a 20 m 160 HP blast
ok 86 - mortar timing and size: arms at 2.0 s with a 20 m 160 HP blast
  ---
  duration_ms: 6.625417
  type: 'test'
  ...
# Subtest: resting arm: a shell at rest detonates on the tick its arming time arrives
ok 87 - resting arm: a shell at rest detonates on the tick its arming time arrives
  ---
  duration_ms: 0.424083
  type: 'test'
  ...
# Subtest: lifetime detonation: an airborne shell detonates once at 10 s
ok 88 - lifetime detonation: an airborne shell detonates once at 10 s
  ---
  duration_ms: 0.302292
  type: 'test'
  ...
# Subtest: grenade jump and mortar jump: self-blast damage and impulse follow suit mass
ok 89 - grenade jump and mortar jump: self-blast damage and impulse follow suit mass
  ---
  duration_ms: 0.96675
  type: 'test'
  ...
# Subtest: owner grace: a young shell misses its owner but its blast still hurts
ok 90 - owner grace: a young shell misses its owner but its blast still hurts
  ---
  duration_ms: 0.702333
  type: 'test'
  ...
# Subtest: nominal range: 45-degree grenade and mortar land within 2% of the flat-ground figures
ok 91 - nominal range: 45-degree grenade and mortar land within 2% of the flat-ground figures
  ---
  duration_ms: 25.670791
  type: 'test'
  ...
# Subtest: shield diversion: hostile damage spends energy first and overflow reaches HP
ok 92 - shield diversion: hostile damage spends energy first and overflow reaches HP
  ---
  duration_ms: 0.257708
  type: 'test'
  ...
# Subtest: shield upkeep contention: shield and jets share one pool and do not oscillate at empty
ok 93 - shield upkeep contention: shield and jets share one pool and do not oscillate at empty
  ---
  duration_ms: 3.093
  type: 'test'
  ...
# Subtest: shield self-blast bypass and lockout: own blast ignores shield and depletion locks reactivation
ok 94 - shield self-blast bypass and lockout: own blast ignores shield and depletion locks reactivation
  ---
  duration_ms: 1.479875
  type: 'test'
  ...
# Subtest: shield legality: a light suit cannot toggle the shield
ok 95 - shield legality: a light suit cannot toggle the shield
  ---
  duration_ms: 0.135125
  type: 'test'
  ...
# Subtest: repair and medical fire is rejected as not implemented and spends nothing
ok 96 - repair and medical fire is rejected as not implemented and spends nothing
  ---
  duration_ms: 0.351709
  type: 'test'
  ...
# Subtest: render cadence: 30/60/144 Hz with all four weapons and shield match
ok 97 - render cadence: 30/60/144 Hz with all four weapons and shield match
  ---
  duration_ms: 19.908041
  type: 'test'
  ...
1..97
# tests 97
# suites 0
# pass 97
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 243.998708
```
