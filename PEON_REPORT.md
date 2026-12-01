# Peon report: milestones A and B

Branch `peon/lf-disc-hp`. Milestones A and B of `docs/NEXT_BUILD.md` are implemented. Milestones C–F were not started. No browser or WebGL run was made. `public/standalone.html` was not edited.

## Files changed and why

- `public/weapons.js` — versioned config for the three suits, the disc, and data-only chaingun, grenade and mortar numbers. Ammo capacities, medkit, muzzle, projectile caps and the 0.02 m/s separation threshold live here.
- `public/resources.js` — one normalised energy ledger in `[0, 1]`. Jets are the only continuous consumer in this milestone.
- `public/combat.js` — disc flight, swept collision, one blast evaluation per target, medkit channel, death.
- `public/physics.js` — energy is a fraction. An unmanaged step drains and recharges inside each contact substep, matching the pre-combat controller. A blast that leaves the ground sets `blastDetached`; only that pending landing may snap a ski-off body onto the skin.
- `public/game.js` — `stepSimulation` is the tick. `stepGame` still serves objective tests that place the segment themselves. `clearAttempt` restores one fresh attempt on the same player object.
- `public/audio.js` — existing cues only. `fire` plays launcher-fire. A practice `damage_applied` with HP loss plays target-hit. `impact` plays impact. Player damage does not also play target-hit.
- `public/input.js` — H and the touch medkit button arm one medkit edge. R restarts when input is inactive, so the death screen can restart. Keys 1, 2 and 3 still switch suit.
- `public/main.js` — the frame calls only `stepSimulation`. HUD reads HP, energy, disc ammo and medkit progress. The disc is a flat cylinder whose position is the simulated position.
- `public/index.html`, `public/styles.css` — separate labelled health and energy bars, disc and medkit rows, pack label, control copy.
- `tests/combat.test.mjs` — the twelve mandated behaviour tests.
- `tests/physics.test.mjs`, `tests/game.test.mjs` — energy expectations follow the 0–1 pool. The old one-shot hit pre-damages a 100 HP target because one disc is 75 HP. The expiry fixture uses age 6.499 s so a 6.5 s lifetime removes it.
- `docs/HANDOFF.md`, `README.md` — what is implemented, what `npm test` showed, and what was not observed.

## Mandated tests

| Requirement | Test name |
|---|---|
| Disc jump | disc jump spends one disc and health and leaves the ground without jump or jet |
| Health for distance | closer exposed blast deals strictly more damage and impulse than a farther one |
| Suit mass | medium and heavy blast impulse is the light impulse divided by suit mass |
| Walking transition | blast launch survives ski-off walking and landing still stops |
| Cover | terrain between a blast and the player blocks damage and impulse |
| Single evaluation | one explosion applies one damage event per target |
| Disc flight | disc speed, inheritance, expiry, cooldown and empty ammo follow the launcher |
| No tunnelling | a disc cannot pass through terrain or a practice target between ticks |
| Energy equivalence | default jet drain, recharge and trajectory match the normalised energy pool |
| Medkit | medkit heals once, stops on damage, and does not overheal |
| Death | a lethal self-blast fails the attempt once and reset clears combat state |
| Render cadence | render cadence does not change the combat simulation |

## `npm test` output

```
> long-feud-movement-demo@0.1.0 test
> node --test tests/*.test.mjs

(node:23840) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
TAP version 13
# (node:23841) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: ski sound requires ground contact and held ski; wind remains audible in flight
ok 1 - ski sound requires ground contact and held ski; wind remains audible in flight
  ---
  duration_ms: 0.438125
  type: 'test'
  ...
# Subtest: ground contact mix follows tangent speed, while vertical falling contributes to wind
ok 2 - ground contact mix follows tangent speed, while vertical falling contributes to wind
  ---
  duration_ms: 0.064959
  type: 'test'
  ...
# Subtest: jet audio follows actual thrust, independent of speed or stored energy
ok 3 - jet audio follows actual thrust, independent of speed or stored energy
  ---
  duration_ms: 0.088292
  type: 'test'
  ...
# Subtest: paused state is silent and movement layers remain bounded at exceptional speeds
ok 4 - paused state is silent and movement layers remain bounded at exceptional speeds
  ---
  duration_ms: 0.582041
  type: 'test'
  ...
# Subtest: landing responds to incoming normal velocity and ignores tangential travel
ok 5 - landing responds to incoming normal velocity and ignores tangential travel
  ---
  duration_ms: 0.068875
  type: 'test'
  ...
# (node:23842) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: disc jump spends one disc and health and leaves the ground without jump or jet
ok 6 - disc jump spends one disc and health and leaves the ground without jump or jet
  ---
  duration_ms: 18.519125
  type: 'test'
  ...
# Subtest: closer exposed blast deals strictly more damage and impulse than a farther one
ok 7 - closer exposed blast deals strictly more damage and impulse than a farther one
  ---
  duration_ms: 0.896541
  type: 'test'
  ...
# Subtest: medium and heavy blast impulse is the light impulse divided by suit mass
ok 8 - medium and heavy blast impulse is the light impulse divided by suit mass
  ---
  duration_ms: 0.7495
  type: 'test'
  ...
# Subtest: blast launch survives ski-off walking and landing still stops
ok 9 - blast launch survives ski-off walking and landing still stops
  ---
  duration_ms: 0.405542
  type: 'test'
  ...
# Subtest: terrain between a blast and the player blocks damage and impulse
ok 10 - terrain between a blast and the player blocks damage and impulse
  ---
  duration_ms: 0.262292
  type: 'test'
  ...
# Subtest: one explosion applies one damage event per target
ok 11 - one explosion applies one damage event per target
  ---
  duration_ms: 1.2405
  type: 'test'
  ...
# Subtest: disc speed, inheritance, expiry, cooldown and empty ammo follow the launcher
ok 12 - disc speed, inheritance, expiry, cooldown and empty ammo follow the launcher
  ---
  duration_ms: 13.181708
  type: 'test'
  ...
# Subtest: a disc cannot pass through terrain or a practice target between ticks
ok 13 - a disc cannot pass through terrain or a practice target between ticks
  ---
  duration_ms: 0.337208
  type: 'test'
  ...
# Subtest: default jet drain, recharge and trajectory match the normalised energy pool
ok 14 - default jet drain, recharge and trajectory match the normalised energy pool
  ---
  duration_ms: 2.33175
  type: 'test'
  ...
# Subtest: medkit heals once, stops on damage, and does not overheal
ok 15 - medkit heals once, stops on damage, and does not overheal
  ---
  duration_ms: 1.620917
  type: 'test'
  ...
# Subtest: a lethal self-blast fails the attempt once and reset clears combat state
ok 16 - a lethal self-blast fails the attempt once and reset clears combat state
  ---
  duration_ms: 0.339875
  type: 'test'
  ...
# Subtest: render cadence does not change the combat simulation
ok 17 - render cadence does not change the combat simulation
  ---
  duration_ms: 12.103833
  type: 'test'
  ...
# (node:23843) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: exercise remains ready on the home pad and starts on departure
ok 18 - exercise remains ready on the home pad and starts on departure
  ---
  duration_ms: 0.751375
  type: 'test'
  ...
# Subtest: passing high above the enemy or home standard does not collect or capture
ok 19 - passing high above the enemy or home standard does not collect or capture
  ---
  duration_ms: 0.131459
  type: 'test'
  ...
# Subtest: swept proximity collects the enemy standard even with endpoints outside its radius
ok 20 - swept proximity collects the enemy standard even with endpoints outside its radius
  ---
  duration_ms: 0.123917
  type: 'test'
  ...
# Subtest: swept return captures once and freezes the completion timer
ok 21 - swept return captures once and freezes the completion timer
  ---
  duration_ms: 0.105542
  type: 'test'
  ...
# Subtest: reset clears a completed attempt, projectiles, hits, and target cooldowns
ok 22 - reset clears a completed attempt, projectiles, hits, and target cooldowns
  ---
  duration_ms: 0.377166
  type: 'test'
  ...
# Subtest: a fired projectile hits a visible nearby target and starts its respawn timer
ok 23 - a fired projectile hits a visible nearby target and starts its respawn timer
  ---
  duration_ms: 15.709875
  type: 'test'
  ...
# Subtest: projectiles expire after their maximum lifetime
ok 24 - projectiles expire after their maximum lifetime
  ---
  duration_ms: 0.302709
  type: 'test'
  ...
# (node:23844) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: mesh triangles and collision samples agree at barycentric interior points
ok 25 - mesh triangles and collision samples agree at barycentric interior points
  ---
  duration_ms: 9.940209
  type: 'test'
  ...
# Subtest: flat skiing creates no motion without input and dissipates existing motion slowly
ok 26 - flat skiing creates no motion without input and dissipates existing motion slowly
  ---
  duration_ms: 1.528625
  type: 'test'
  ...
# Subtest: downhill skiing accelerates with jets off, without a ski-button boost
ok 27 - downhill skiing accelerates with jets off, without a ski-button boost
  ---
  duration_ms: 0.937875
  type: 'test'
  ...
# Subtest: releasing ski while grounded stops high-speed travel immediately without input
ok 28 - releasing ski while grounded stops high-speed travel immediately without input
  ---
  duration_ms: 0.914584
  type: 'test'
  ...
# Subtest: grounded ski-to-walk obeys a new direction and suit speed without residual lateral drift
ok 29 - grounded ski-to-walk obeys a new direction and suit speed without residual lateral drift
  ---
  duration_ms: 0.130791
  type: 'test'
  ...
# Subtest: grounded walking preserves analog magnitude and has no diagonal speed bonus
ok 30 - grounded walking preserves analog magnitude and has no diagonal speed bonus
  ---
  duration_ms: 0.235292
  type: 'test'
  ...
# Subtest: releasing ski holds the boots still on an inclined surface
ok 31 - releasing ski holds the boots still on an inclined surface
  ---
  duration_ms: 1.371708
  type: 'test'
  ...
# Subtest: high-speed landing applies walking control on the contact substep
ok 32 - high-speed landing applies walking control on the contact substep
  ---
  duration_ms: 0.113792
  type: 'test'
  ...
# Subtest: releasing ski in flight preserves momentum until genuine ground contact
ok 33 - releasing ski in flight preserves momentum until genuine ground contact
  ---
  duration_ms: 0.477917
  type: 'test'
  ...
# Subtest: walking can jump with ski released and keeps its takeoff momentum
ok 34 - walking can jump with ski released and keeps its takeoff momentum
  ---
  duration_ms: 0.271083
  type: 'test'
  ...
# Subtest: all armour presets can lift off and exhibit distinct lateral thrust
ok 35 - all armour presets can lift off and exhibit distinct lateral thrust
  ---
  duration_ms: 0.595459
  type: 'test'
  ...
# Subtest: empty held jets stay empty; releasing allows bounded recharge
ok 36 - empty held jets stay empty; releasing allows bounded recharge
  ---
  duration_ms: 1.988709
  type: 'test'
  ...
# Subtest: jump separates from ground and is not snapped down during ascent
ok 37 - jump separates from ground and is not snapped down during ascent
  ---
  duration_ms: 0.06025
  type: 'test'
  ...
# Subtest: airborne momentum persists, and axes have correct camera yaw and no diagonal bonus
ok 38 - airborne momentum persists, and axes have correct camera yaw and no diagonal bonus
  ---
  duration_ms: 0.380875
  type: 'test'
  ...
# Subtest: render cadence does not alter a fixed-step simulation
ok 39 - render cadence does not alter a fixed-step simulation
  ---
  duration_ms: 1.84625
  type: 'test'
  ...
# Subtest: high-speed and varied-input trajectories stay finite and above terrain
ok 40 - high-speed and varied-input trajectories stay finite and above terrain
  ---
  duration_ms: 3.465708
  type: 'test'
  ...
# Subtest: invalid state recovers to a safe spawn without throwing
ok 41 - invalid state recovers to a safe spawn without throwing
  ---
  duration_ms: 0.086041
  type: 'test'
  ...
1..41
# tests 41
# suites 0
# pass 41
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 106.831209
```

The `NO_COLOR` / `FORCE_COLOR` lines are a Node environment warning. The suite exit code was 0. Count is 41: the previous 29 plus the 12 combat tests.

## Export output

`esbuild` is not installed. The command was not followed by `npm install`. `public/standalone.html` was left as it was.

```
> long-feud-movement-demo@0.1.0 export
> node tools/export-standalone.mjs public/standalone.html

node:internal/modules/package_json_reader:314
  throw new ERR_MODULE_NOT_FOUND(packageName, fileURLToPath(base), null);
        ^

Error [ERR_MODULE_NOT_FOUND]: Cannot find package 'esbuild' imported from /Users/llm/.peon/worktrees/longfeud-lf-disc-hp/tools/export-standalone.mjs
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

## Deviations and ambiguities

- Physics checks that pinned energy at 100 now pin it at 1. Drain and recharge field names stay per-second fractions, so `energy - recharge` still matches a one-second light recharge of 0.21. Jet trajectories were checked with ski released. Ski-on lateral speed is the ski push, not the jet side acceleration.
- Unmanaged `stepPlayer` drains and recharges inside each substep, and the jetting flag is taken from energy before that substep's debit. `stepSimulation` still pays the shared pool once per combat tick and passes the fraction in. Those two paths match while the pool lasts; they can differ on a multi-substep tick that crosses empty.
- A ski-off snap onto the skin runs only while `blastDetached` is set. A blast sets that flag when the outward ground speed exceeds `0.02` m/s. Genuine floor contact clears it. Ordinary walking, jumps and crests do not set it. A jet tick that adds less than `0.02` m/s of separation can still be caught by walking. Full jets add `33/120` m/s and are not caught.
- The player capsule sweep is a relative sweep of the disc against the translating capsule, so the hit time is the shared impact time used for the blast. Sampling three frozen poses reported an overlap at projectile time 0 and then measured the blast at the start of a 20 m capture segment, which let a lethal disc miss and the flag complete.
- A sphere that already overlaps a capsule segment returns hit time 0. Cylinder roots can fall outside `[0, 1]` when the whole step stays inside the body.
- Cooldown residuals below `1e-9` snap to 0. `150 * (1/120)` does not cancel `1.25` exactly, so the 150th later tick would otherwise still be on cooldown.
- Cover uses the home pad as the slab. The heightfield has no ridge inside 7.5 m that hides a standing capsule. An origin under the pad deals nothing. The same horizontal offset above the pad deals damage.
- Suit-mass and full-exposure checks place each blast on that suit's own capsule. Radii differ, so one shared world coordinate is not equal exposure.
- Practice targets stay spheres of radius 3.7 m and 100 HP. Blast distance is to the sphere surface. Line of sight uses three vertical samples. A direct hit is the same explosion, not a second damage event. The old hit check sets the target to 70 HP first, because 75 HP does not destroy a fresh target.
- Aimless legacy projectiles get an aim from their velocity and zero inherited shooter velocity.
- A blocked muzzle still spends the disc and the cooldown and explodes at the near face. A rejected shot (cooldown, empty, or cap) spends neither.
- Friendly actors take zero damage and zero impulse. Self is decided before the team check. No live friendly exists. A later explosion in the same tick does not damage or shove an actor who is already dead. The killing blast still applies its impulse.
- Death calls `sound.reset()` in the same frame as the killing impact, so that cue is silenced immediately. The spec asks for silence on death.
- `healing_applied` is not voiced. A 120 Hz heal must not start a voice. No new audio files were added.
- The event type remains `fire`, not a second `weapon_fired`, so the launcher cue plays once.
- `stepGame` does not move the player or recharge. `main.js` calls `stepSimulation` only. Objective tests still call `stepGame`.
- Number keys, the suit buttons, shield, tools, stations, slots 4–5, grenade, mortar and chaingun behaviour are unchanged or absent. Their config is present so the numbers are not invented later in scattered code.
- The disc mesh spins about its axis for presentation. The simulated position is the mesh position. This was not seen in a browser.

## Commit

`git add` and `git commit` both failed before any commit was created:

```
fatal: Unable to create '/Users/llm/projects/longfeud/.git/worktrees/longfeud-lf-disc-hp/index.lock': Operation not permitted
```

HEAD is still `8d5fafe` (`Add Relay Valley art and audio, direct walking, and next-build specs`). No new `.git` directory, remote, or push was attempted. The simulation, tests, HUD, handoff, README and this report are plain files in the worktree for the foreman to commit.

## Interface review fixes

After the test run, a read-only interface pass found three problems in the new HUD. They are fixed in the working tree and do not change the simulation, so the pasted `npm test` output still describes the suite:

- Narrow screens stack the vitals under the speed readout so a 210 px block does not clip at 320 px.
- The touch medkit button wraps beside the move pad instead of covering it.
- The suit study no longer says suit choice only changes movement.
- The disc spin stops when `prefers-reduced-motion: reduce` is set. The disc still follows the simulated position.

No rendered check was made.

## Left undone

- No browser, pointer lock, HUD layout, disc mesh or WebGL check.
- Standalone export, because `esbuild` is absent. The file was not hand-edited.
- Milestones C–F: stations and refit, chaingun behaviour, grenade, mortar, support tools, shield pack, environment transformation.
- Slot switching, Q shield and F refit are not wired. Keys 1, 2 and 3 still switch suit and restart.

## Poke 1

The contact-band snap was grounding ordinary ski-off walking and jumps. It now runs only while `blastDetached` is set. A blast sets that flag when outward ground speed exceeds 0.02 m/s, and floor contact clears it. A disc jump still lands on the skin: feet at y 55.035, which is the floor, velocity 0, and the flag cleared.

Unmanaged `stepPlayer` again drains and recharges inside each substep. The jetting flag is read from energy before that substep's debit, so the tick that empties the pool stops thrusting on the following substep. `stepSimulation` still pays the pool once per combat tick.

New test: `blast-free movement is numerically identical to the pre-combat controller` in `tests/physics.test.mjs`. The twelve golden `[x, y, z, energy]` values are embedded from the pre-change controller. `npm test` is 42 passing checks.

```
> long-feud-movement-demo@0.1.0 test
> node --test tests/*.test.mjs

(node:47020) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
TAP version 13
# (node:47035) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: ski sound requires ground contact and held ski; wind remains audible in flight
ok 1 - ski sound requires ground contact and held ski; wind remains audible in flight
  ---
  duration_ms: 0.41325
  type: 'test'
  ...
# Subtest: ground contact mix follows tangent speed, while vertical falling contributes to wind
ok 2 - ground contact mix follows tangent speed, while vertical falling contributes to wind
  ---
  duration_ms: 0.065042
  type: 'test'
  ...
# Subtest: jet audio follows actual thrust, independent of speed or stored energy
ok 3 - jet audio follows actual thrust, independent of speed or stored energy
  ---
  duration_ms: 0.086708
  type: 'test'
  ...
# Subtest: paused state is silent and movement layers remain bounded at exceptional speeds
ok 4 - paused state is silent and movement layers remain bounded at exceptional speeds
  ---
  duration_ms: 0.550792
  type: 'test'
  ...
# Subtest: landing responds to incoming normal velocity and ignores tangential travel
ok 5 - landing responds to incoming normal velocity and ignores tangential travel
  ---
  duration_ms: 0.092583
  type: 'test'
  ...
# (node:47036) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: disc jump spends one disc and health and leaves the ground without jump or jet
ok 6 - disc jump spends one disc and health and leaves the ground without jump or jet
  ---
  duration_ms: 21.863958
  type: 'test'
  ...
# Subtest: closer exposed blast deals strictly more damage and impulse than a farther one
ok 7 - closer exposed blast deals strictly more damage and impulse than a farther one
  ---
  duration_ms: 1.984333
  type: 'test'
  ...
# Subtest: medium and heavy blast impulse is the light impulse divided by suit mass
ok 8 - medium and heavy blast impulse is the light impulse divided by suit mass
  ---
  duration_ms: 1.459417
  type: 'test'
  ...
# Subtest: blast launch survives ski-off walking and landing still stops
ok 9 - blast launch survives ski-off walking and landing still stops
  ---
  duration_ms: 0.277583
  type: 'test'
  ...
# Subtest: terrain between a blast and the player blocks damage and impulse
ok 10 - terrain between a blast and the player blocks damage and impulse
  ---
  duration_ms: 0.6085
  type: 'test'
  ...
# Subtest: one explosion applies one damage event per target
ok 11 - one explosion applies one damage event per target
  ---
  duration_ms: 1.014375
  type: 'test'
  ...
# Subtest: disc speed, inheritance, expiry, cooldown and empty ammo follow the launcher
ok 12 - disc speed, inheritance, expiry, cooldown and empty ammo follow the launcher
  ---
  duration_ms: 21.054625
  type: 'test'
  ...
# Subtest: a disc cannot pass through terrain or a practice target between ticks
ok 13 - a disc cannot pass through terrain or a practice target between ticks
  ---
  duration_ms: 0.484166
  type: 'test'
  ...
# Subtest: default jet drain, recharge and trajectory match the normalised energy pool
ok 14 - default jet drain, recharge and trajectory match the normalised energy pool
  ---
  duration_ms: 2.455375
  type: 'test'
  ...
# Subtest: medkit heals once, stops on damage, and does not overheal
ok 15 - medkit heals once, stops on damage, and does not overheal
  ---
  duration_ms: 2.773667
  type: 'test'
  ...
# Subtest: a lethal self-blast fails the attempt once and reset clears combat state
ok 16 - a lethal self-blast fails the attempt once and reset clears combat state
  ---
  duration_ms: 0.769041
  type: 'test'
  ...
# Subtest: render cadence does not change the combat simulation
ok 17 - render cadence does not change the combat simulation
  ---
  duration_ms: 19.1865
  type: 'test'
  ...
# (node:47037) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: exercise remains ready on the home pad and starts on departure
ok 18 - exercise remains ready on the home pad and starts on departure
  ---
  duration_ms: 0.767166
  type: 'test'
  ...
# Subtest: passing high above the enemy or home standard does not collect or capture
ok 19 - passing high above the enemy or home standard does not collect or capture
  ---
  duration_ms: 0.131084
  type: 'test'
  ...
# Subtest: swept proximity collects the enemy standard even with endpoints outside its radius
ok 20 - swept proximity collects the enemy standard even with endpoints outside its radius
  ---
  duration_ms: 0.127584
  type: 'test'
  ...
# Subtest: swept return captures once and freezes the completion timer
ok 21 - swept return captures once and freezes the completion timer
  ---
  duration_ms: 0.112292
  type: 'test'
  ...
# Subtest: reset clears a completed attempt, projectiles, hits, and target cooldowns
ok 22 - reset clears a completed attempt, projectiles, hits, and target cooldowns
  ---
  duration_ms: 0.382083
  type: 'test'
  ...
# Subtest: a fired projectile hits a visible nearby target and starts its respawn timer
ok 23 - a fired projectile hits a visible nearby target and starts its respawn timer
  ---
  duration_ms: 18.573584
  type: 'test'
  ...
# Subtest: projectiles expire after their maximum lifetime
ok 24 - projectiles expire after their maximum lifetime
  ---
  duration_ms: 0.323167
  type: 'test'
  ...
# (node:47038) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: mesh triangles and collision samples agree at barycentric interior points
ok 25 - mesh triangles and collision samples agree at barycentric interior points
  ---
  duration_ms: 10.286166
  type: 'test'
  ...
# Subtest: flat skiing creates no motion without input and dissipates existing motion slowly
ok 26 - flat skiing creates no motion without input and dissipates existing motion slowly
  ---
  duration_ms: 2.724125
  type: 'test'
  ...
# Subtest: downhill skiing accelerates with jets off, without a ski-button boost
ok 27 - downhill skiing accelerates with jets off, without a ski-button boost
  ---
  duration_ms: 1.488583
  type: 'test'
  ...
# Subtest: releasing ski while grounded stops high-speed travel immediately without input
ok 28 - releasing ski while grounded stops high-speed travel immediately without input
  ---
  duration_ms: 1.56575
  type: 'test'
  ...
# Subtest: grounded ski-to-walk obeys a new direction and suit speed without residual lateral drift
ok 29 - grounded ski-to-walk obeys a new direction and suit speed without residual lateral drift
  ---
  duration_ms: 0.244
  type: 'test'
  ...
# Subtest: grounded walking preserves analog magnitude and has no diagonal speed bonus
ok 30 - grounded walking preserves analog magnitude and has no diagonal speed bonus
  ---
  duration_ms: 0.299667
  type: 'test'
  ...
# Subtest: releasing ski holds the boots still on an inclined surface
ok 31 - releasing ski holds the boots still on an inclined surface
  ---
  duration_ms: 3.251917
  type: 'test'
  ...
# Subtest: high-speed landing applies walking control on the contact substep
ok 32 - high-speed landing applies walking control on the contact substep
  ---
  duration_ms: 0.258
  type: 'test'
  ...
# Subtest: releasing ski in flight preserves momentum until genuine ground contact
ok 33 - releasing ski in flight preserves momentum until genuine ground contact
  ---
  duration_ms: 0.505541
  type: 'test'
  ...
# Subtest: walking can jump with ski released and keeps its takeoff momentum
ok 34 - walking can jump with ski released and keeps its takeoff momentum
  ---
  duration_ms: 0.289167
  type: 'test'
  ...
# Subtest: all armour presets can lift off and exhibit distinct lateral thrust
ok 35 - all armour presets can lift off and exhibit distinct lateral thrust
  ---
  duration_ms: 0.426042
  type: 'test'
  ...
# Subtest: empty held jets stay empty; releasing allows bounded recharge
ok 36 - empty held jets stay empty; releasing allows bounded recharge
  ---
  duration_ms: 2.726167
  type: 'test'
  ...
# Subtest: jump separates from ground and is not snapped down during ascent
ok 37 - jump separates from ground and is not snapped down during ascent
  ---
  duration_ms: 0.236291
  type: 'test'
  ...
# Subtest: airborne momentum persists, and axes have correct camera yaw and no diagonal bonus
ok 38 - airborne momentum persists, and axes have correct camera yaw and no diagonal bonus
  ---
  duration_ms: 0.585625
  type: 'test'
  ...
# Subtest: render cadence does not alter a fixed-step simulation
ok 39 - render cadence does not alter a fixed-step simulation
  ---
  duration_ms: 2.478417
  type: 'test'
  ...
# Subtest: high-speed and varied-input trajectories stay finite and above terrain
ok 40 - high-speed and varied-input trajectories stay finite and above terrain
  ---
  duration_ms: 5.735167
  type: 'test'
  ...
# Subtest: blast-free movement is numerically identical to the pre-combat controller
ok 41 - blast-free movement is numerically identical to the pre-combat controller
  ---
  duration_ms: 19.073792
  type: 'test'
  ...
# Subtest: invalid state recovers to a safe spawn without throwing
ok 42 - invalid state recovers to a safe spawn without throwing
  ---
  duration_ms: 0.194
  type: 'test'
  ...
1..42
# tests 42
# suites 0
# pass 42
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 133.901167
```

`git add` and `git commit` failed again before any commit was created:

```
fatal: Unable to create '/Users/llm/projects/longfeud/.git/worktrees/longfeud-lf-disc-hp/index.lock': Operation not permitted
```

HEAD is still `4ce3384`. The physics, combat, test and report edits are uncommitted files in the worktree. No push and no new Git directory.
