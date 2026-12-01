# PEON_REPORT — loadouts, remaining first-set weapons, Shield pack

Branch `peon/lf-weapons-loadouts`. Increments 2 and 3 of `docs/WEAPONS_AND_COMBAT_SPEC.md` section 10, plus the Shield pack from section 5, on top of the merged disc and health milestones. Numbers come from that spec. Stations, refit, the preset editor, repair and medical use, and map art were not built.

## What changed

- `public/loadouts.js` (new). Suit slot counts, the six held-item ids, pack legality, medkit limit, the three default presets, validation reasons, and ammo pools that exist only for equipped items.
- `public/weapons.js`. Chaingun, grenade and mortar numbers, the 16-sample spread, shield upkeep constants, and repair/medical entries marked as tools. Disc numbers are unchanged.
- `public/combat.js`. Slot selection, holster timing, chaingun spin-up and swept rounds, grenade and mortar flight (bounce, arming, rest, lifetime), blasts through the existing radial function, and shield toggle, diversion, upkeep and lockout. Disc flight stays on its own branch.
- `public/resources.js`. One continuous allocator. Jets, shield upkeep and later tool work share it. No second energy path and no shield hit-point bar.
- `public/physics.js`. A new player starts from that suit's default loadout and carries shield and spin state. Blast-free movement still uses the same controller.
- `public/game.js`. Combat clocks run before movement. Recharge waits until jets are released, the shield is off, and that tick absorbed nothing.
- `public/input.js`. Keys 1–5 select slots. Q toggles the shield. The wheel and the touch Next button cycle the held item. The touch Shield button toggles the pack. Number keys no longer restart the suit.
- `public/index.html`, `public/main.js`, `public/styles.css`. Slot strip, selected item, per-item ammo, shield text on the existing energy bar, chaingun spread cone, and grenade and mortar shells drawn at their simulated positions. Help text matches the new keys. Existing audio cues only. The touch Shield button sets `aria-pressed` from the live shield flag, the same way Ski does.
- `tests/loadouts.test.mjs`, `tests/weapons.test.mjs` (new). The mandated cases.
- `docs/HANDOFF.md`, `README.md`. What this branch implements, the 65-check run, and the failed standalone export.

## Why

The disc milestone left one weapon, number keys that changed suit, and no pack. This increment makes the three canonical presets real, lets keys 1–5 select what is equipped, and adds the other three weapons plus the Shield pack on the same tick and the same energy pool.

## Mandated tests

| Requirement | Test name |
|---|---|
| Capacities 3/5/4 and one more rejected | `loadout capacities: each suit accepts exactly 3/5/4 held items and rejects one more` |
| Mortar, shield, duplicates, default presets | `loadout legality: mortar, shield, duplicates and the default presets` |
| Ammo pools only for equipped items | `ammo pools exist only for equipped items and match suit capacities` |
| Keys 1–5 select filled slots and do not change suit or resources | `slot selection: keys 1-5 select filled slots and never change suit, position, HP, energy or ammo` |
| Switching cannot beat the shot interval | `switching cannot bypass cadence: cooldown and shot index persist across holster` |
| Chaingun spin-up and 12-tick interval | `chaingun spin-up: no round before 0.30 s and then one round every 12 ticks` |
| Spread indices 0..31 and the 16-sample repeat | `chaingun spread determinism: indices 0..31 match the section 6 formula and repeat every 16` |
| No tunnelling, 10 HP once | `chaingun no tunnelling: a 425 m/s round cannot pass through a target or terrain` |
| Inheritance | `chaingun inheritance: round velocity is aim direction times 425 plus shooter velocity` |
| Pre-arm bounce, no damage | `grenade pre-arm bounce uses the section 6 velocity and deals no damage` |
| First collision at or after 1.0 s detonates once | `grenade post-arm detonation: the first collision at or after 1.0 s detonates once` |
| Mortar arms at 2.0 s, radius 20 m, 160 HP | `mortar timing and size: arms at 2.0 s with a 20 m 160 HP blast` |
| Resting shell detonates on the arming tick | `resting arm: a shell at rest detonates on the tick its arming time arrives` |
| Airborne lifetime detonation at 10 s | `lifetime detonation: an airborne shell detonates once at 10 s` |
| Grenade jump and mortar jump, both heavy cases | `grenade jump and mortar jump: self-blast damage and impulse follow suit mass` |
| Owner grace without blast immunity | `owner grace: a young shell misses its owner but its blast still hurts` |
| Nominal range within 2% | `nominal range: 45-degree grenade and mortar land within 2% of the flat-ground figures` |
| Shield diversion arithmetic | `shield diversion: hostile damage spends energy first and overflow reaches HP` |
| One pool, no negative energy, no empty oscillation | `shield upkeep contention: shield and jets share one pool and do not oscillate at empty` |
| Self-blast bypass and lockout | `shield self-blast bypass and lockout: own blast ignores shield and depletion locks reactivation` |
| Light suit cannot toggle the shield | `shield legality: a light suit cannot toggle the shield` |
| 30/60/144 Hz with all four weapons and the shield | `render cadence: 30/60/144 Hz with all four weapons and shield match` |

An extra test, not in the mandate list, covers the out-of-scope tool use: `repair and medical fire is rejected as not implemented and spends nothing`.

## Existing tests edited

None. `tests/physics.test.mjs`, `tests/combat.test.mjs`, `tests/game.test.mjs` and `tests/audio.test.mjs` are unchanged. The blast-free movement golden was not edited. `git diff --stat` on those four files was empty before this report.

The new weapon tests compare a few point-blank hit points with a tolerance of `1e-9`. The existing blast product printed `89.99999999999986` and `40.000000000000114` where the spec arithmetic is 90 and 40. The blast function was left as it was.

## How it was verified

`node --check` on `public/loadouts.js`, `public/weapons.js`, `public/combat.js`, `public/resources.js`, `public/game.js`, `public/physics.js`, `public/input.js`, `public/main.js`, `tests/loadouts.test.mjs` and `tests/weapons.test.mjs` printed `SYNTAX_OK`.

`npm test` (65 pass, 0 fail):

```
> long-feud-movement-demo@0.1.0 test
> node --test tests/*.test.mjs

(node:31005) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
TAP version 13
# (node:31007) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: ski sound requires ground contact and held ski; wind remains audible in flight
ok 1 - ski sound requires ground contact and held ski; wind remains audible in flight
  ---
  duration_ms: 0.427209
  type: 'test'
  ...
# Subtest: ground contact mix follows tangent speed, while vertical falling contributes to wind
ok 2 - ground contact mix follows tangent speed, while vertical falling contributes to wind
  ---
  duration_ms: 0.06775
  type: 'test'
  ...
# Subtest: jet audio follows actual thrust, independent of speed or stored energy
ok 3 - jet audio follows actual thrust, independent of speed or stored energy
  ---
  duration_ms: 0.090459
  type: 'test'
  ...
# Subtest: paused state is silent and movement layers remain bounded at exceptional speeds
ok 4 - paused state is silent and movement layers remain bounded at exceptional speeds
  ---
  duration_ms: 0.655583
  type: 'test'
  ...
# Subtest: landing responds to incoming normal velocity and ignores tangential travel
ok 5 - landing responds to incoming normal velocity and ignores tangential travel
  ---
  duration_ms: 0.186416
  type: 'test'
  ...
# (node:31008) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: disc jump spends one disc and health and leaves the ground without jump or jet
ok 6 - disc jump spends one disc and health and leaves the ground without jump or jet
  ---
  duration_ms: 21.572583
  type: 'test'
  ...
# Subtest: closer exposed blast deals strictly more damage and impulse than a farther one
ok 7 - closer exposed blast deals strictly more damage and impulse than a farther one
  ---
  duration_ms: 1.194167
  type: 'test'
  ...
# Subtest: medium and heavy blast impulse is the light impulse divided by suit mass
ok 8 - medium and heavy blast impulse is the light impulse divided by suit mass
  ---
  duration_ms: 0.702042
  type: 'test'
  ...
# Subtest: blast launch survives ski-off walking and landing still stops
ok 9 - blast launch survives ski-off walking and landing still stops
  ---
  duration_ms: 0.251375
  type: 'test'
  ...
# Subtest: terrain between a blast and the player blocks damage and impulse
ok 10 - terrain between a blast and the player blocks damage and impulse
  ---
  duration_ms: 0.264708
  type: 'test'
  ...
# Subtest: one explosion applies one damage event per target
ok 11 - one explosion applies one damage event per target
  ---
  duration_ms: 1.352083
  type: 'test'
  ...
# Subtest: disc speed, inheritance, expiry, cooldown and empty ammo follow the launcher
ok 12 - disc speed, inheritance, expiry, cooldown and empty ammo follow the launcher
  ---
  duration_ms: 18.839583
  type: 'test'
  ...
# Subtest: a disc cannot pass through terrain or a practice target between ticks
ok 13 - a disc cannot pass through terrain or a practice target between ticks
  ---
  duration_ms: 0.381167
  type: 'test'
  ...
# Subtest: default jet drain, recharge and trajectory match the normalised energy pool
ok 14 - default jet drain, recharge and trajectory match the normalised energy pool
  ---
  duration_ms: 2.616375
  type: 'test'
  ...
# Subtest: medkit heals once, stops on damage, and does not overheal
ok 15 - medkit heals once, stops on damage, and does not overheal
  ---
  duration_ms: 2.108166
  type: 'test'
  ...
# Subtest: a lethal self-blast fails the attempt once and reset clears combat state
ok 16 - a lethal self-blast fails the attempt once and reset clears combat state
  ---
  duration_ms: 0.38225
  type: 'test'
  ...
# Subtest: render cadence does not change the combat simulation
ok 17 - render cadence does not change the combat simulation
  ---
  duration_ms: 19.589292
  type: 'test'
  ...
# (node:31009) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: exercise remains ready on the home pad and starts on departure
ok 18 - exercise remains ready on the home pad and starts on departure
  ---
  duration_ms: 1.188167
  type: 'test'
  ...
# Subtest: passing high above the enemy or home standard does not collect or capture
ok 19 - passing high above the enemy or home standard does not collect or capture
  ---
  duration_ms: 0.204375
  type: 'test'
  ...
# Subtest: swept proximity collects the enemy standard even with endpoints outside its radius
ok 20 - swept proximity collects the enemy standard even with endpoints outside its radius
  ---
  duration_ms: 0.089042
  type: 'test'
  ...
# Subtest: swept return captures once and freezes the completion timer
ok 21 - swept return captures once and freezes the completion timer
  ---
  duration_ms: 0.097583
  type: 'test'
  ...
# Subtest: reset clears a completed attempt, projectiles, hits, and target cooldowns
ok 22 - reset clears a completed attempt, projectiles, hits, and target cooldowns
  ---
  duration_ms: 0.436334
  type: 'test'
  ...
# Subtest: a fired projectile hits a visible nearby target and starts its respawn timer
ok 23 - a fired projectile hits a visible nearby target and starts its respawn timer
  ---
  duration_ms: 17.566667
  type: 'test'
  ...
# Subtest: projectiles expire after their maximum lifetime
ok 24 - projectiles expire after their maximum lifetime
  ---
  duration_ms: 0.304541
  type: 'test'
  ...
# (node:31010) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: loadout capacities: each suit accepts exactly 3/5/4 held items and rejects one more
ok 25 - loadout capacities: each suit accepts exactly 3/5/4 held items and rejects one more
  ---
  duration_ms: 0.448666
  type: 'test'
  ...
# Subtest: loadout legality: mortar, shield, duplicates and the default presets
ok 26 - loadout legality: mortar, shield, duplicates and the default presets
  ---
  duration_ms: 0.590209
  type: 'test'
  ...
# Subtest: ammo pools exist only for equipped items and match suit capacities
ok 27 - ammo pools exist only for equipped items and match suit capacities
  ---
  duration_ms: 0.435167
  type: 'test'
  ...
# (node:31011) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: mesh triangles and collision samples agree at barycentric interior points
ok 28 - mesh triangles and collision samples agree at barycentric interior points
  ---
  duration_ms: 10.985333
  type: 'test'
  ...
# Subtest: flat skiing creates no motion without input and dissipates existing motion slowly
ok 29 - flat skiing creates no motion without input and dissipates existing motion slowly
  ---
  duration_ms: 1.786542
  type: 'test'
  ...
# Subtest: downhill skiing accelerates with jets off, without a ski-button boost
ok 30 - downhill skiing accelerates with jets off, without a ski-button boost
  ---
  duration_ms: 0.84725
  type: 'test'
  ...
# Subtest: releasing ski while grounded stops high-speed travel immediately without input
ok 31 - releasing ski while grounded stops high-speed travel immediately without input
  ---
  duration_ms: 1.069125
  type: 'test'
  ...
# Subtest: grounded ski-to-walk obeys a new direction and suit speed without residual lateral drift
ok 32 - grounded ski-to-walk obeys a new direction and suit speed without residual lateral drift
  ---
  duration_ms: 0.152084
  type: 'test'
  ...
# Subtest: grounded walking preserves analog magnitude and has no diagonal speed bonus
ok 33 - grounded walking preserves analog magnitude and has no diagonal speed bonus
  ---
  duration_ms: 0.130042
  type: 'test'
  ...
# Subtest: releasing ski holds the boots still on an inclined surface
ok 34 - releasing ski holds the boots still on an inclined surface
  ---
  duration_ms: 2.803584
  type: 'test'
  ...
# Subtest: high-speed landing applies walking control on the contact substep
ok 35 - high-speed landing applies walking control on the contact substep
  ---
  duration_ms: 0.321791
  type: 'test'
  ...
# Subtest: releasing ski in flight preserves momentum until genuine ground contact
ok 36 - releasing ski in flight preserves momentum until genuine ground contact
  ---
  duration_ms: 0.974583
  type: 'test'
  ...
# Subtest: walking can jump with ski released and keeps its takeoff momentum
ok 37 - walking can jump with ski released and keeps its takeoff momentum
  ---
  duration_ms: 0.634209
  type: 'test'
  ...
# Subtest: all armour presets can lift off and exhibit distinct lateral thrust
ok 38 - all armour presets can lift off and exhibit distinct lateral thrust
  ---
  duration_ms: 1.188208
  type: 'test'
  ...
# Subtest: empty held jets stay empty; releasing allows bounded recharge
ok 39 - empty held jets stay empty; releasing allows bounded recharge
  ---
  duration_ms: 2.909791
  type: 'test'
  ...
# Subtest: jump separates from ground and is not snapped down during ascent
ok 40 - jump separates from ground and is not snapped down during ascent
  ---
  duration_ms: 0.094542
  type: 'test'
  ...
# Subtest: airborne momentum persists, and axes have correct camera yaw and no diagonal bonus
ok 41 - airborne momentum persists, and axes have correct camera yaw and no diagonal bonus
  ---
  duration_ms: 0.213375
  type: 'test'
  ...
# Subtest: render cadence does not alter a fixed-step simulation
ok 42 - render cadence does not alter a fixed-step simulation
  ---
  duration_ms: 1.312209
  type: 'test'
  ...
# Subtest: high-speed and varied-input trajectories stay finite and above terrain
ok 43 - high-speed and varied-input trajectories stay finite and above terrain
  ---
  duration_ms: 3.445042
  type: 'test'
  ...
# Subtest: blast-free movement is numerically identical to the pre-combat controller
ok 44 - blast-free movement is numerically identical to the pre-combat controller
  ---
  duration_ms: 16.376084
  type: 'test'
  ...
# Subtest: invalid state recovers to a safe spawn without throwing
ok 45 - invalid state recovers to a safe spawn without throwing
  ---
  duration_ms: 0.260875
  type: 'test'
  ...
# (node:31012) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: slot selection: keys 1-5 select filled slots and never change suit, position, HP, energy or ammo
ok 46 - slot selection: keys 1-5 select filled slots and never change suit, position, HP, energy or ammo
  ---
  duration_ms: 1.869459
  type: 'test'
  ...
# Subtest: switching cannot bypass cadence: cooldown and shot index persist across holster
ok 47 - switching cannot bypass cadence: cooldown and shot index persist across holster
  ---
  duration_ms: 28.419209
  type: 'test'
  ...
# Subtest: chaingun spin-up: no round before 0.30 s and then one round every 12 ticks
ok 48 - chaingun spin-up: no round before 0.30 s and then one round every 12 ticks
  ---
  duration_ms: 1.9825
  type: 'test'
  ...
# Subtest: chaingun spread determinism: indices 0..31 match the section 6 formula and repeat every 16
ok 49 - chaingun spread determinism: indices 0..31 match the section 6 formula and repeat every 16
  ---
  duration_ms: 0.666292
  type: 'test'
  ...
# Subtest: chaingun no tunnelling: a 425 m/s round cannot pass through a target or terrain
ok 50 - chaingun no tunnelling: a 425 m/s round cannot pass through a target or terrain
  ---
  duration_ms: 0.495667
  type: 'test'
  ...
# Subtest: chaingun inheritance: round velocity is aim direction times 425 plus shooter velocity
ok 51 - chaingun inheritance: round velocity is aim direction times 425 plus shooter velocity
  ---
  duration_ms: 0.165917
  type: 'test'
  ...
# Subtest: grenade pre-arm bounce uses the section 6 velocity and deals no damage
ok 52 - grenade pre-arm bounce uses the section 6 velocity and deals no damage
  ---
  duration_ms: 0.51
  type: 'test'
  ...
# Subtest: grenade post-arm detonation: the first collision at or after 1.0 s detonates once
ok 53 - grenade post-arm detonation: the first collision at or after 1.0 s detonates once
  ---
  duration_ms: 0.307791
  type: 'test'
  ...
# Subtest: mortar timing and size: arms at 2.0 s with a 20 m 160 HP blast
ok 54 - mortar timing and size: arms at 2.0 s with a 20 m 160 HP blast
  ---
  duration_ms: 5.085708
  type: 'test'
  ...
# Subtest: resting arm: a shell at rest detonates on the tick its arming time arrives
ok 55 - resting arm: a shell at rest detonates on the tick its arming time arrives
  ---
  duration_ms: 0.311
  type: 'test'
  ...
# Subtest: lifetime detonation: an airborne shell detonates once at 10 s
ok 56 - lifetime detonation: an airborne shell detonates once at 10 s
  ---
  duration_ms: 0.258834
  type: 'test'
  ...
# Subtest: grenade jump and mortar jump: self-blast damage and impulse follow suit mass
ok 57 - grenade jump and mortar jump: self-blast damage and impulse follow suit mass
  ---
  duration_ms: 0.501875
  type: 'test'
  ...
# Subtest: owner grace: a young shell misses its owner but its blast still hurts
ok 58 - owner grace: a young shell misses its owner but its blast still hurts
  ---
  duration_ms: 0.529209
  type: 'test'
  ...
# Subtest: nominal range: 45-degree grenade and mortar land within 2% of the flat-ground figures
ok 59 - nominal range: 45-degree grenade and mortar land within 2% of the flat-ground figures
  ---
  duration_ms: 25.313333
  type: 'test'
  ...
# Subtest: shield diversion: hostile damage spends energy first and overflow reaches HP
ok 60 - shield diversion: hostile damage spends energy first and overflow reaches HP
  ---
  duration_ms: 0.152667
  type: 'test'
  ...
# Subtest: shield upkeep contention: shield and jets share one pool and do not oscillate at empty
ok 61 - shield upkeep contention: shield and jets share one pool and do not oscillate at empty
  ---
  duration_ms: 1.82975
  type: 'test'
  ...
# Subtest: shield self-blast bypass and lockout: own blast ignores shield and depletion locks reactivation
ok 62 - shield self-blast bypass and lockout: own blast ignores shield and depletion locks reactivation
  ---
  duration_ms: 0.666583
  type: 'test'
  ...
# Subtest: shield legality: a light suit cannot toggle the shield
ok 63 - shield legality: a light suit cannot toggle the shield
  ---
  duration_ms: 0.089833
  type: 'test'
  ...
# Subtest: repair and medical fire is rejected as not implemented and spends nothing
ok 64 - repair and medical fire is rejected as not implemented and spends nothing
  ---
  duration_ms: 0.244167
  type: 'test'
  ...
# Subtest: render cadence: 30/60/144 Hz with all four weapons and shield match
ok 65 - render cadence: 30/60/144 Hz with all four weapons and shield match
  ---
  duration_ms: 20.773542
  type: 'test'
  ...
1..65
# tests 65
# suites 0
# pass 65
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 159.831666
```

`npm run export -- public/standalone.html` (exit 1). `esbuild` is not installed. `public/standalone.html` was not edited.

```
> long-feud-movement-demo@0.1.0 export
> node tools/export-standalone.mjs public/standalone.html

node:internal/modules/package_json_reader:314
  throw new ERR_MODULE_NOT_FOUND(packageName, fileURLToPath(base), null);
        ^

Error [ERR_MODULE_NOT_FOUND]: Cannot find package 'esbuild' imported from /Users/llm/.peon/worktrees/longfeud-lf-weapons-loadouts/tools/export-standalone.mjs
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

This branch was not opened in a browser. HUD layout, projectile meshes, the spread reticle, pointer lock and the touch buttons were not observed.

## Deviations and ambiguities

- Shot events keep the type `fire`. Section 9 lists a proposed `weapon_fired` and also says to adapt the existing `fire` consumer once and not to emit both. `public/audio.js` plays the launcher cue for either name. Emitting only `fire` avoids a second cue and keeps the disc tests.
- Empty and illegal slots emit `selection_rejected`. That name is not in the proposed event list. `shot_rejected` stays for fire and shield attempts. Selection rejections are not coalesced on the 0.5 s rejection interval.
- A light suit that presses Q emits `shot_rejected` with reason `shield_illegal`. An energy pack emits `shot_rejected` with reason `passive_pack`.
- A live grenade cannot detonate inside the 0.25 s owner grace, because it arms at 1.0 s. The grace-plus-blast case calls the exported `detonateShell`. The collision skip itself is a young shell flown through the owner.
- Chaingun inheritance uses the spread direction times 425 m/s plus the full shooter velocity. That direction is the round's aim. The raw camera aim is the cone axis.
- The spread basis is `right = normalize(aim × world up)`, with `aim × world X` when the aim is parallel to up, then `up = normalize(right × aim)`. The spec gives the sample formula and asks for an orthonormal basis. It does not name the parallel-aim fallback.
- Nominal range replaces the valley with a horizontal plane and lofts the shooter. The heightfield is not flat, and its relief tops out well short of the mortar range. The muzzle is offset from the feet, so the landing is not the pure `v²/g` figure. Both landings stayed inside 2%.
- Over-capacity is reported before duplicate or item legality when a loadout would fail both.
- Repair and medical sit in `WEAPONS` as tools so they can be selected. Using one rejects with `not_implemented` and spends nothing.
- The mouse wheel cycles occupied slots. Section 3 includes the wheel. Touch uses `#touch-cycle` and `#touch-shield`. F and I are not bound. Refit and the preset editor are out of scope. There is no `localStorage` preset store. Menu suit buttons still restart onto that suit's default preset.
- Drawn grenade and mortar shells are spheres of radius 0.18 m and 0.34 m so they read on screen. Collision uses the spec radii 0.12 m and 0.20 m. The chaingun round is a 0.06 m sphere. The spread cone assumes the existing 80° vertical camera field (`tan(1°) / tan(40°)`).
- Shield lockout decrements at the start of the tick, before the toggle. A 1.0 s lockout therefore ends on the 120th later tick. Holding Q after a successful activation toggles the shield off again.
- `game.cooldown` stays mirrored to the selected item so the disc still fires at loop indices 0 and 150. Holstered cooldowns decrement on their own clocks. Disc projectiles still have no stored velocity field.
- Explosions do not scan other projectiles. There is no chain detonation.
- Shield state is text beside the one energy bar.

## Left undone

Stations, refit, the preset editor, repair and medical use, station resupply, map and outpost geometry, and new audio assets. `public/standalone.html` is the previous export. A real WebGL playtest of the HUD, meshes, reticle and touch controls has not been done.

## Open questions

None that block this increment. A later pass can rename `fire` to `weapon_fired` in one place if the audio consumer moves with it, and can decide whether the drawn shell radii should match the collision radii.

## Git

`git add` and `git commit` failed. The sandbox could not create the worktree index lock. Nothing was committed, and this was not worked around. The branch is still `peon/lf-weapons-loadouts` at `a3b6e3b56aded63278d7805b4bc2aa7a0f0865a9`. The changes and this report are plain files in the worktree.

```
fatal: Unable to create '/Users/llm/projects/longfeud/.git/worktrees/longfeud-lf-weapons-loadouts/index.lock': Operation not permitted
fatal: Unable to create '/Users/llm/projects/longfeud/.git/worktrees/longfeud-lf-weapons-loadouts/index.lock': Operation not permitted
COMMIT_EXIT:128
 M README.md
 M docs/HANDOFF.md
 M public/combat.js
 M public/game.js
 M public/index.html
 M public/input.js
 M public/main.js
 M public/physics.js
 M public/resources.js
 M public/styles.css
 M public/weapons.js
?? PEON_REPORT.md
?? public/loadouts.js
?? tests/loadouts.test.mjs
?? tests/weapons.test.mjs
```
