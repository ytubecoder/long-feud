# PEON_REPORT — P4 deployer carrier and hand-off (simulation)

Branch `peon/lf-packs-p4`. Simulation only. No deployed objects are built.

## What changed

A worn deployer stays a pack id until Q is accepted. `registerDeployer(registry, deployKind, deployer)` stores the sibling's object on `registry.deployers`. Until that call, the row stays unavailable and validation still rejects it. Light never gains `field_refit`, `supply_cache`, or `sentry`. The other four deployers are legal on every suit once registered.

Q at tick step 1 hands the deployer the start-of-tick pose:

`{ tick, actorId, team, suitId, packId, eye, aimDir, feet, velocity, grounded, carryingFlag }`

Vectors on the request are copies. `validate`'s transform is passed to `commit` unchanged.

1. Dead (`alive === false` or numeric `hp <= 0`), phase `complete` or `failed`, a pack that is not a deployer, or no registered `validate` function: `{accepted:false, reason:'Cannot deploy now'}`, no deployer call, no event, coalesce clock unchanged.
2. `validate` failure: nothing consumed, `commit` not called, nothing cancelled, `pack_deploy_rejected` subject to coalescing.
3. `commit` failure, or `commit` not a function: same as step 2. A missing reason becomes `Cannot deploy now`.
4. Success: `pack = createPackState('none')` with `consumedId` set to the worn id (lockout is not copied). Event `pack_deployed`. Every occupied held slot, plus the selected item if it was missing from the slots, gets `itemState[id].readyTick = max(existing || 0, tick + 30)`. `pendingRefit` and `stationService` are cleared only when that property already exists. `actor.refit` and `world.refit` are set to null. Medkit is left running. Empty energy does not block the deploy.

Rejection notices share `actor.deployRejectNoticeTick`. A later notice is dropped while `tick - last < 60`. The press still returns `{accepted:false}`.

Station supply restores `consumedId` after 240 supplying ticks. The existing 42-tick service wait is not part of those 240. The first increment is the first `grantSupply` tick. Tick 239 of supply still wears `none`. Tick 240 wears the consumed id, clears `consumedId`, and emits one `pack_restocked`. Interruption resets the counter the same way medkit supply resets. A refit off an object pack uses `onPackChanged`, so `none` is replaced by the preset pack and lockout is kept. Spawn still assigns a string pack, so `consumedId` does not survive restart.

`createGame` now owns `packRegistry`. `resetGame` keeps that same object, so a registration survives a restart and an empty registry still deep-equals a fresh game.

## Why

Section 3.5 and increment P4 require the carried side and the registry hand-off only. Sibling plans own the placed object. The fake deployer in `tests/fixtures/fake-deployer.mjs` records `validate` and `commit` so the tests can prove the pack is consumed only after both succeed.

`stepSimulation` and `stepGame` snapshot feet, eye and aim before `beginCombatTick`, because that tick moves the player and fires weapons. The snapshot is deleted at the end of the tick.

A deployer id is still a string until the deploy succeeds. `tryShield` used to treat every non-shield string as a passive pack and never call `requestPackUse`. Deployer strings now fall through. The 0.25 s ready tick is checked next to the existing cooldown checks so the same tick cannot also fire.

## Files

- `public/packs.js` — `registerDeployer`, deploy flow, pose snapshot, restock step, events.
- `public/game.js` — registry on the game, pose around the combat tick.
- `public/stations.js` — restock on supply, pause keeps the counter, refit and restart pass the registry.
- `public/loadouts.js` — object pack id for same-equipment, refit through `onPackChanged`, registry argument.
- `public/combat.js` — deployer strings reach `requestPackUse`; ready tick blocks fire and tools.
- `tests/fixtures/fake-deployer.mjs` — test-only recorder.
- `tests/packs.test.mjs` — the nine mandated tests plus two extras.

No edits to `throwables.js`, `targeting.js`, `physics.js`, `terrain.js`, `collision.js`, HUD, docs, or `standalone.html`. No existing catalogue assertion was extended.

## Mandated tests

| Test | Result |
|---|---|
| `deploy: row appears only after registration` | pass |
| `deploy: validate failure consumes nothing` | pass |
| `deploy: commit failure consumes nothing` | pass |
| `deploy: success consumes the pack` | pass |
| `deploy: request carries authoritative pose` | pass |
| `deploy: dead or frozen actor cannot deploy` | pass |
| `deploy: recharge after deploy is intrinsic` | pass |
| `deploy: station restock after two seconds` | pass |
| `deploy: rejection notices coalesce` | pass |

Extra tests, not in the plan list: `deploy: pause freezes restock progress` (pass), `deploy: refit replaces none` (pass).

The one skipped test is the pre-existing `F prefers the station inside the service volume` in `tests/beacons.test.mjs`. It was not changed. Starting count on this base was 260 pass + 1 skipped. This run is 271 pass + 1 skipped (11 new tests) and 0 fail.

## Deviations

- HUD and the preset editor were skipped, as this dispatch required. `public/main.js`, `public/index.html`, and `public/styles.css` are untouched. After a successful deploy, `player.pack` is an object. The HUD still assumes a string (`public/ui/state.js`, `public/main.js`).
- The plan allowlist names those HUD files and does not name `public/game.js`. This dispatch allows `game.js` for orchestration and forbids the HUD files. The registry and the start-of-tick pose live there because pack use runs inside `beginCombatTick`, before movement.
- `combat.js` does more than the ready-tick lock. A string deployer has to fall through `tryShield`, or Q is reported as `passive_pack` and the deployer is never called.
- The ready tick is written on every occupied held slot. It is enforced in `tryFire`, `tryBlaster`, `tryPlasma`, `tryRifle`, `prepareBeam`, and `planTool`. `dispatchFinder` and the throwable `throwReadyTick` are not gated. `targeting.js` and `throwables.js` were left to the other agent.
- Station eligibility still treats `shieldPressed` as activity. A rejected Q inside the bay can still drop the service claim and cancel `actor.refit` through `stations.js`. The pack module does not cancel a refit on rejection. `getStationEligibility` and the F hook were not changed.
- Pause freezes `packRestockTicks` via `packRestockHeld`. Pause still clears `serviceStationId`, so resume repeats the existing 42-tick wait before supply ticks continue. The counter is kept across that wait. It is cleared on the first resumed supply tick, or immediately if the actor is outside every service volume. Medkit progress is still wiped by pause.
- Restock copies `lockoutUntilTick` from the `none` record onto the restored pack, matching `onPackChanged`. Deploy success does not copy the worn pack's lockout. The plan does not mention lockout on this path.
- Events also carry `tick`, matching the other simulation events. The plan's named fields are present: rejected `{packId, reason}`, deployed `{packId, deployKind, objectId, position}`, restocked `{packId}`.
- `pack_deployed.position` is `transform.position` when x, y and z are finite, otherwise the transform itself when those are finite, otherwise the request feet. The plan does not say which of those to read.
- Success sets `actor.refit` and `world.refit` to null and does not call `cancelRefit`, so the pack path emits no `refit_cancelled` event.
- The coalesce gap is `tick - last < 60`, which is two notices per second (ticks 0 and 60). The mandated 10 presses inside 0.5 s emit one notice. A press on tick 60 emits the next one. The prose "at most 2 notices per second" and the test "exactly 1 within 0.5 s (60 ticks)" agree at that boundary.

## Open questions

- The HUD has no `none` / rejection / "Q to deploy" state. That is P4's presentation half, left for a later dispatch.
- A rejected deploy pressed inside a bay still cancels station work, because Q is still "activity" for eligibility. The pack rules say a rejection cancels nothing. Those two readings disagree for a player standing in the bay.
- Finder and hand-throwable use are not covered by the 0.25 s lock.
- Sibling plans need to call `registerDeployer(game.packRegistry, deployKind, deployer)`. Nothing in this increment creates an object.

## Commit

The sandbox blocked the commit. Nothing was staged and HEAD is still `99bf05a`. The changes and this report are plain files in the worktree. No second commit was attempted, and no new git directory, remote, or push was used.

```
fatal: Unable to create '/Users/llm/projects/longfeud/.git/worktrees/longfeud-equipment-lf-packs-p4/index.lock': Operation not permitted
```

Identity that was set on the blocked command: author and committer `Long Feud Agent <long-feud-agent@users.noreply.github.com>`.

## Verification

Command: `npm test` (`node --test tests/*.test.mjs`). Exit code 0.

```
> long-feud-movement-demo@0.1.0 test
> node --test tests/*.test.mjs

(node:61478) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
TAP version 13
# (node:61479) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: blaster shot debits 0.08 energy and spawns one bolt
ok 1 - blaster shot debits 0.08 energy and spawns one bolt
  ---
  duration_ms: 63.823292
  type: 'test'
  ...
# Subtest: blaster refuses below 0.08 without debit
ok 2 - blaster refuses below 0.08 without debit
  ---
  duration_ms: 50.786375
  type: 'test'
  ...
# Subtest: blaster at exactly 0.08 fires and leaves zero
ok 3 - blaster at exactly 0.08 fires and leaves zero
  ---
  duration_ms: 0.342542
  type: 'test'
  ...
# Subtest: held blaster repeats every 36 ticks
ok 4 - held blaster repeats every 36 ticks
  ---
  duration_ms: 21.088917
  type: 'test'
  ...
# Subtest: blaster hit deals 20 HP to a hostile and 0 to a friendly
ok 5 - blaster hit deals 20 HP to a hostile and 0 to a friendly
  ---
  duration_ms: 2.767958
  type: 'test'
  ...
# Subtest: blaster inherits half the shooter velocity
ok 6 - blaster inherits half the shooter velocity
  ---
  duration_ms: 0.548709
  type: 'test'
  ...
# Subtest: blaster bolt cannot tunnel through a 0.2 m wall at 200 m/s
ok 7 - blaster bolt cannot tunnel through a 0.2 m wall at 200 m/s
  ---
  duration_ms: 0.695917
  type: 'test'
  ...
# Subtest: blaster bolt expires after 240 ticks without damage
ok 8 - blaster bolt expires after 240 ticks without damage
  ---
  duration_ms: 23.204625
  type: 'test'
  ...
# Subtest: atomic shot is paid before jets
ok 9 - atomic shot is paid before jets
  ---
  duration_ms: 0.717042
  type: 'test'
  ...
# Subtest: blaster firing does not block recharge
ok 10 - blaster firing does not block recharge
  ---
  duration_ms: 3.607334
  type: 'test'
  ...
# (node:61480) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: lance on hostile for 1 s deals 8 HP and removes 0.40 energy
ok 11 - lance on hostile for 1 s deals 8 HP and removes 0.40 energy
  ---
  duration_ms: 65.544458
  type: 'test'
  ...
# Subtest: lance does nothing to a friendly
ok 12 - lance does nothing to a friendly
  ---
  duration_ms: 6.770292
  type: 'test'
  ...
# Subtest: lance with no target costs nothing and does not block recharge
ok 13 - lance with no target costs nothing and does not block recharge
  ---
  duration_ms: 6.679917
  type: 'test'
  ...
# Subtest: lance needs 0.03 to start
ok 14 - lance needs 0.03 to start
  ---
  duration_ms: 0.405416
  type: 'test'
  ...
# Subtest: starved lance blocks recharge and deals nothing
ok 15 - starved lance blocks recharge and deals nothing
  ---
  duration_ms: 16.0695
  type: 'test'
  ...
# Subtest: partial funding scales both effects
ok 16 - partial funding scales both effects
  ---
  duration_ms: 1.047583
  type: 'test'
  ...
# Subtest: lance stops beyond 35 m and behind cover
ok 17 - lance stops beyond 35 m and behind cover
  ---
  duration_ms: 14.570667
  type: 'test'
  ...
# Subtest: shield absorbs lance damage then disruption takes the rest
ok 18 - shield absorbs lance damage then disruption takes the rest
  ---
  duration_ms: 1.493333
  type: 'test'
  ...
# Subtest: lance cancels the target's medkit
ok 19 - lance cancels the target's medkit
  ---
  duration_ms: 0.881209
  type: 'test'
  ...
# Subtest: lance is firing for medkit and station rules
ok 20 - lance is firing for medkit and station rules
  ---
  duration_ms: 1.19325
  type: 'test'
  ...
# Subtest: switching item stops the beam with reason switched
ok 21 - switching item stops the beam with reason switched
  ---
  duration_ms: 0.803583
  type: 'test'
  ...
# Subtest: target death stops with target_dead and later same-tick lance energy is refunded
ok 22 - target death stops with target_dead and later same-tick lance energy is refunded
  ---
  duration_ms: 29.355875
  type: 'test'
  ...
# Subtest: fresh attempt resets drainBeam to idle
ok 23 - fresh attempt resets drainBeam to idle
  ---
  duration_ms: 1.25875
  type: 'test'
  ...
# Subtest: practice target takes lance HP and no energy disruption
ok 24 - practice target takes lance HP and no energy disruption
  ---
  duration_ms: 0.7515
  type: 'test'
  ...
# (node:61481) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: plasma spawns full 30/40/50 per suit
ok 25 - plasma spawns full 30/40/50 per suit
  ---
  duration_ms: 1.625958
  type: 'test'
  ...
# Subtest: plasma shot spends one round and no energy
ok 26 - plasma shot spends one round and no energy
  ---
  duration_ms: 17.275417
  type: 'test'
  ...
# Subtest: empty plasma rejects with no_ammo and spawns nothing
ok 27 - empty plasma rejects with no_ammo and spawns nothing
  ---
  duration_ms: 0.343958
  type: 'test'
  ...
# Subtest: plasma direct hit deals 55 to a hostile, no velocity change
ok 28 - plasma direct hit deals 55 to a hostile, no velocity change
  ---
  duration_ms: 8.662833
  type: 'test'
  ...
# Subtest: plasma falloff at 2 m deals 27.5
ok 29 - plasma falloff at 2 m deals 27.5
  ---
  duration_ms: 1.691625
  type: 'test'
  ...
# Subtest: plasma blast behind a wall deals 0
ok 30 - plasma blast behind a wall deals 0
  ---
  duration_ms: 2.791958
  type: 'test'
  ...
# Subtest: plasma at the shooter's feet costs HP but adds no impulse
ok 31 - plasma at the shooter's feet costs HP but adds no impulse
  ---
  duration_ms: 1.396083
  type: 'test'
  ...
# Subtest: plasma bolt expires after 360 ticks with no blast
ok 32 - plasma bolt expires after 360 ticks with no blast
  ---
  duration_ms: 41.581625
  type: 'test'
  ...
# Subtest: plasma interval is 72 ticks
ok 33 - plasma interval is 72 ticks
  ---
  duration_ms: 17.149792
  type: 'test'
  ...
# Subtest: station refills empty plasma in 1 s of supply
ok 34 - station refills empty plasma in 1 s of supply
  ---
  duration_ms: 10.280791
  type: 'test'
  ...
# Subtest: refit adding plasma starts empty
ok 35 - refit adding plasma starts empty
  ---
  duration_ms: 1.608291
  type: 'test'
  ...
# Subtest: plasma cap rejects without spending
ok 36 - plasma cap rejects without spending
  ---
  duration_ms: 0.204625
  type: 'test'
  ...
# Subtest: plasma friendly block deals 0 and the blast still reaches the shooter
ok 37 - plasma friendly block deals 0 and the blast still reaches the shooter
  ---
  duration_ms: 0.527667
  type: 'test'
  ...
# Subtest: plasma muzzle obstruction detonates at the near face
ok 38 - plasma muzzle obstruction detonates at the near face
  ---
  duration_ms: 0.210625
  type: 'test'
  ...
# Subtest: plasma inherits 0.3 of shooter velocity
ok 39 - plasma inherits 0.3 of shooter velocity
  ---
  duration_ms: 0.127625
  type: 'test'
  ...
# Subtest: plasma and disc blasts each damage a hostile actor exactly once
ok 40 - plasma and disc blasts each damage a hostile actor exactly once
  ---
  duration_ms: 1.814333
  type: 'test'
  ...
# (node:61482) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: rifle legal only on light with energy pack
ok 41 - rifle legal only on light with energy pack
  ---
  duration_ms: 0.928417
  type: 'test'
  ...
# Subtest: rifle full charge spends 0.60 and deals 75
ok 42 - rifle full charge spends 0.60 and deals 75
  ---
  duration_ms: 25.786875
  type: 'test'
  ...
# Subtest: rifle partial charge is linear
ok 43 - rifle partial charge is linear
  ---
  duration_ms: 6.32325
  type: 'test'
  ...
# Subtest: rifle refuses below 0.20
ok 44 - rifle refuses below 0.20
  ---
  duration_ms: 0.566667
  type: 'test'
  ...
# Subtest: rifle stops at the first solid
ok 45 - rifle stops at the first solid
  ---
  duration_ms: 5.489209
  type: 'test'
  ...
# Subtest: rifle range is 500 m
ok 46 - rifle range is 500 m
  ---
  duration_ms: 9.2815
  type: 'test'
  ...
# Subtest: rifle is semi-automatic
ok 47 - rifle is semi-automatic
  ---
  duration_ms: 53.208833
  type: 'test'
  ...
# Subtest: rifle press inside the interval does nothing and is not queued
ok 48 - rifle press inside the interval does nothing and is not queued
  ---
  duration_ms: 10.649583
  type: 'test'
  ...
# Subtest: friendly blocks rifle and takes 0
ok 49 - friendly blocks rifle and takes 0
  ---
  duration_ms: 3.366666
  type: 'test'
  ...
# Subtest: shield absorbs rifle damage
ok 50 - shield absorbs rifle damage
  ---
  duration_ms: 2.795583
  type: 'test'
  ...
# Subtest: firePressed survives a zero-tick frame and is consumed once
ok 51 - firePressed survives a zero-tick frame and is consumed once
  ---
  duration_ms: 0.25375
  type: 'test'
  ...
# (node:61483) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: ski sound requires ground contact and held ski; wind remains audible in flight
ok 52 - ski sound requires ground contact and held ski; wind remains audible in flight
  ---
  duration_ms: 0.43025
  type: 'test'
  ...
# Subtest: ground contact mix follows tangent speed, while vertical falling contributes to wind
ok 53 - ground contact mix follows tangent speed, while vertical falling contributes to wind
  ---
  duration_ms: 0.067583
  type: 'test'
  ...
# Subtest: jet audio follows actual thrust, independent of speed or stored energy
ok 54 - jet audio follows actual thrust, independent of speed or stored energy
  ---
  duration_ms: 0.090416
  type: 'test'
  ...
# Subtest: paused state is silent and movement layers remain bounded at exceptional speeds
ok 55 - paused state is silent and movement layers remain bounded at exceptional speeds
  ---
  duration_ms: 0.659625
  type: 'test'
  ...
# Subtest: landing responds to incoming normal velocity and ignores tangential travel
ok 56 - landing responds to incoming normal velocity and ignores tangential travel
  ---
  duration_ms: 0.187833
  type: 'test'
  ...
# (node:61484) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: level launcher solutions match the closed form
ok 57 - level launcher solutions match the closed form
  ---
  duration_ms: 1.973875
  type: 'test'
  ...
# Subtest: beyond nominal range is out_of_range
ok 58 - beyond nominal range is out_of_range
  ---
  duration_ms: 0.382625
  type: 'test'
  ...
# Subtest: inherited velocity is honoured
ok 59 - inherited velocity is honoured
  ---
  duration_ms: 0.700917
  type: 'test'
  ...
# Subtest: same target gives unarmed low and clear high
ok 60 - same target gives unarmed low and clear high
  ---
  duration_ms: 66.704417
  type: 'test'
  ...
# Subtest: mortar arming boundary
ok 61 - mortar arming boundary
  ---
  duration_ms: 37.76725
  type: 'test'
  ...
# Subtest: wall gives blocked
ok 62 - wall gives blocked
  ---
  duration_ms: 42.314333
  type: 'test'
  ...
# Subtest: low ceiling blocks the high arc
ok 63 - low ceiling blocks the high arc
  ---
  duration_ms: 2.724417
  type: 'test'
  ...
# Subtest: target above and below
ok 64 - target above and below
  ---
  duration_ms: 0.249667
  type: 'test'
  ...
# Subtest: solver is deterministic
ok 65 - solver is deterministic
  ---
  duration_ms: 60.156834
  type: 'test'
  ...
# Subtest: second muzzle pass still reaches a flat target
ok 66 - second muzzle pass still reaches a flat target
  ---
  duration_ms: 86.008083
  type: 'test'
  ...
# Subtest: path trace matches the live shell first contact
ok 67 - path trace matches the live shell first contact
  ---
  duration_ms: 46.845417
  type: 'test'
  ...
# Subtest: muzzle offset matches the core eye offset
ok 68 - muzzle offset matches the core eye offset
  ---
  duration_ms: 0.069375
  type: 'test'
  ...
# Subtest: primary target prefers the smaller aim angle and the lower id
ok 69 - primary target prefers the smaller aim angle and the lower id
  ---
  duration_ms: 0.109042
  type: 'test'
  ...
# Subtest: helper recomputes every 12 ticks and at once when the target changes
ok 70 - helper recomputes every 12 ticks and at once when the target changes
  ---
  duration_ms: 120.361125
  type: 'test'
  ...
# Subtest: helper matches live launch
ok 71 - helper matches live launch
  ---
  duration_ms: 49.321375
  type: 'test'
  ...
# Subtest: helper arming state matches live shell
ok 72 - helper arming state matches live shell
  ---
  duration_ms: 27.544292
  type: 'test'
  ...
# Subtest: helper reads speed, gravity, inheritance, muzzle and arming from the live config
ok 73 - helper reads speed, gravity, inheritance, muzzle and arming from the live config
  ---
  duration_ms: 21.682958
  type: 'test'
  ...
# (node:61485) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: beacon places on flat ground within 3 m
ok 74 - beacon places on flat ground within 3 m
  ---
  duration_ms: 20.101208
  type: 'test'
  ...
# Subtest: invalid placement consumes nothing
ok 75 - invalid placement consumes nothing
  ---
  duration_ms: 2.875708
  type: 'test'
  ...
# Subtest: owner cap of three deployed
ok 76 - owner cap of three deployed
  ---
  duration_ms: 1.281167
  type: 'test'
  ...
# Subtest: F prefers the station inside the service volume
ok 77 - F prefers the station inside the service volume # SKIP
  ---
  duration_ms: 0.0415
  type: 'test'
  ...
# Subtest: F removes an aimed own beacon outside stations
ok 78 - F removes an aimed own beacon outside stations
  ---
  duration_ms: 1.362709
  type: 'test'
  ...
# Subtest: beacon expires at 120 s
ok 79 - beacon expires at 120 s
  ---
  duration_ms: 97.489
  type: 'test'
  ...
# Subtest: hostile blast destroys beacon; friendly does nothing
ok 80 - hostile blast destroys beacon; friendly does nothing
  ---
  duration_ms: 30.553541
  type: 'test'
  ...
# Subtest: refit does not duplicate deployed beacons
ok 81 - refit does not duplicate deployed beacons
  ---
  duration_ms: 1.909875
  type: 'test'
  ...
# (node:61486) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: bay solid blocks walking: every suit stops at the side wall and never ends inside it
ok 82 - bay solid blocks walking: every suit stops at the side wall and never ends inside it
  ---
  duration_ms: 13.411917
  type: 'test'
  ...
# Subtest: bay roof supports a player: landing rests at roof height and walking off falls
ok 83 - bay roof supports a player: landing rests at roof height and walking off falls
  ---
  duration_ms: 2.141125
  type: 'test'
  ...
# Subtest: capsules fit the service volume at every corner and the centre of both bays
ok 84 - capsules fit the service volume at every corner and the centre of both bays
  ---
  duration_ms: 0.419334
  type: 'test'
  ...
# Subtest: through lane clear: no solid intersects abs(z) <= 10 within 60 m of either base
ok 85 - through lane clear: no solid intersects abs(z) <= 10 within 60 m of either base
  ---
  duration_ms: 0.207416
  type: 'test'
  ...
# Subtest: projectile vs solid: disc, chaingun, grenade and mortar stop at a bay wall with no 425 m/s tunnel
ok 86 - projectile vs solid: disc, chaingun, grenade and mortar stop at a bay wall with no 425 m/s tunnel
  ---
  duration_ms: 32.158875
  type: 'test'
  ...
# Subtest: wall blocks blast: a bay wall stops damage and impulse that the same offset deals in the open
ok 87 - wall blocks blast: a bay wall stops damage and impulse that the same offset deals in the open
  ---
  duration_ms: 11.9545
  type: 'test'
  ...
# (node:61487) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: disc jump spends one disc and health and leaves the ground without jump or jet
ok 88 - disc jump spends one disc and health and leaves the ground without jump or jet
  ---
  duration_ms: 39.137583
  type: 'test'
  ...
# Subtest: closer exposed blast deals strictly more damage and impulse than a farther one
ok 89 - closer exposed blast deals strictly more damage and impulse than a farther one
  ---
  duration_ms: 2.327709
  type: 'test'
  ...
# Subtest: medium and heavy blast impulse is the light impulse divided by suit mass
ok 90 - medium and heavy blast impulse is the light impulse divided by suit mass
  ---
  duration_ms: 1.533292
  type: 'test'
  ...
# Subtest: blast launch survives ski-off walking and landing still stops
ok 91 - blast launch survives ski-off walking and landing still stops
  ---
  duration_ms: 1.164583
  type: 'test'
  ...
# Subtest: terrain between a blast and the player blocks damage and impulse
ok 92 - terrain between a blast and the player blocks damage and impulse
  ---
  duration_ms: 0.390375
  type: 'test'
  ...
# Subtest: one explosion applies one damage event per target
ok 93 - one explosion applies one damage event per target
  ---
  duration_ms: 2.472833
  type: 'test'
  ...
# Subtest: disc speed, inheritance, expiry, cooldown and empty ammo follow the launcher
ok 94 - disc speed, inheritance, expiry, cooldown and empty ammo follow the launcher
  ---
  duration_ms: 46.280584
  type: 'test'
  ...
# Subtest: a disc cannot pass through terrain or a practice target between ticks
ok 95 - a disc cannot pass through terrain or a practice target between ticks
  ---
  duration_ms: 1.19975
  type: 'test'
  ...
# Subtest: default jet drain, recharge and trajectory match the normalised energy pool
ok 96 - default jet drain, recharge and trajectory match the normalised energy pool
  ---
  duration_ms: 7.695834
  type: 'test'
  ...
# Subtest: medkit heals once, stops on damage, and does not overheal
ok 97 - medkit heals once, stops on damage, and does not overheal
  ---
  duration_ms: 8.828166
  type: 'test'
  ...
# Subtest: a lethal self-blast fails the attempt once and reset clears combat state
ok 98 - a lethal self-blast fails the attempt once and reset clears combat state
  ---
  duration_ms: 1.234708
  type: 'test'
  ...
# Subtest: render cadence does not change the combat simulation
ok 99 - render cadence does not change the combat simulation
  ---
  duration_ms: 25.004959
  type: 'test'
  ...
# (node:61488) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: disc on own mine gives two accounted blasts
ok 100 - disc on own mine gives two accounted blasts
  ---
  duration_ms: 43.317334
  type: 'test'
  ...
# Subtest: a mine detonates once under simultaneous blasts
ok 101 - a mine detonates once under simultaneous blasts
  ---
  duration_ms: 2.385292
  type: 'test'
  ...
# Subtest: mine blast alone does not chain an intact mine
ok 102 - mine blast alone does not chain an intact mine
  ---
  duration_ms: 3.074625
  type: 'test'
  ...
# Subtest: cover blocks mine damage
ok 103 - cover blocks mine damage
  ---
  duration_ms: 12.678042
  type: 'test'
  ...
# Subtest: friendly policy holds through chains
ok 104 - friendly policy holds through chains
  ---
  duration_ms: 7.47375
  type: 'test'
  ...
# Subtest: queue bound carries over in order
ok 105 - queue bound carries over in order
  ---
  duration_ms: 19.105916
  type: 'test'
  ...
# Subtest: light mine self-blast at zero distance is lethal
ok 106 - light mine self-blast at zero distance is lethal
  ---
  duration_ms: 2.197333
  type: 'test'
  ...
# Subtest: one explosion evaluates each actor once
ok 107 - one explosion evaluates each actor once
  ---
  duration_ms: 0.674375
  type: 'test'
  ...
# (node:61489) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: finder costs one held slot and is universal
ok 108 - finder costs one held slot and is universal
  ---
  duration_ms: 0.878584
  type: 'test'
  ...
# Subtest: start needs 0.05 energy
ok 109 - start needs 0.05 energy
  ---
  duration_ms: 22.123
  type: 'test'
  ...
# Subtest: drain is 0.15 per second and blocks recharge
ok 110 - drain is 0.15 per second and blocks recharge
  ---
  duration_ms: 22.740708
  type: 'test'
  ...
# Subtest: energy exhaustion stops and needs release
ok 111 - energy exhaustion stops and needs release
  ---
  duration_ms: 0.532958
  type: 'test'
  ...
# Subtest: designation tracks first hit and clears on miss
ok 112 - designation tracks first hit and clears on miss
  ---
  duration_ms: 1.690958
  type: 'test'
  ...
# Subtest: designation never passes through a wall
ok 113 - designation never passes through a wall
  ---
  duration_ms: 12.02425
  type: 'test'
  ...
# Subtest: cue event respects 15 s cooldown
ok 114 - cue event respects 15 s cooldown
  ---
  duration_ms: 72.247875
  type: 'test'
  ...
# Subtest: switch, refit and hold do not reset the cue cooldown
ok 115 - switch, refit and hold do not reset the cue cooldown
  ---
  duration_ms: 97.80125
  type: 'test'
  ...
# Subtest: stop reasons
ok 116 - stop reasons
  ---
  duration_ms: 25.645333
  type: 'test'
  ...
# Subtest: finder designation feeds the helper
ok 117 - finder designation feeds the helper
  ---
  duration_ms: 23.916875
  type: 'test'
  ...
# (node:61490) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: exercise remains ready on the home pad and starts on departure
ok 118 - exercise remains ready on the home pad and starts on departure
  ---
  duration_ms: 2.576917
  type: 'test'
  ...
# Subtest: passing high above the enemy or home standard does not collect or capture
ok 119 - passing high above the enemy or home standard does not collect or capture
  ---
  duration_ms: 0.254584
  type: 'test'
  ...
# Subtest: swept proximity collects the enemy standard even with endpoints outside its radius
ok 120 - swept proximity collects the enemy standard even with endpoints outside its radius
  ---
  duration_ms: 0.224042
  type: 'test'
  ...
# Subtest: swept return captures once and freezes the completion timer
ok 121 - swept return captures once and freezes the completion timer
  ---
  duration_ms: 0.27025
  type: 'test'
  ...
# Subtest: reset clears a completed attempt, projectiles, hits, and target cooldowns
ok 122 - reset clears a completed attempt, projectiles, hits, and target cooldowns
  ---
  duration_ms: 0.45575
  type: 'test'
  ...
# Subtest: a fired projectile hits a visible nearby target and starts its respawn timer
ok 123 - a fired projectile hits a visible nearby target and starts its respawn timer
  ---
  duration_ms: 36.613791
  type: 'test'
  ...
# Subtest: projectiles expire after their maximum lifetime
ok 124 - projectiles expire after their maximum lifetime
  ---
  duration_ms: 0.858083
  type: 'test'
  ...
# (node:61491) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: charge strength maps 0 to 120 ticks onto 0.3 to 1.0
ok 125 - charge strength maps 0 to 120 ticks onto 0.3 to 1.0
  ---
  duration_ms: 32.211042
  type: 'test'
  ...
# Subtest: fuse starts on release not on press
ok 126 - fuse starts on release not on press
  ---
  duration_ms: 100.028542
  type: 'test'
  ...
# Subtest: moving thrower inherits full velocity
ok 127 - moving thrower inherits full velocity
  ---
  duration_ms: 1.003417
  type: 'test'
  ...
# Subtest: cancel on input clear throws nothing
ok 128 - cancel on input clear throws nothing
  ---
  duration_ms: 0.68875
  type: 'test'
  ...
# Subtest: throw lock blocks a second throw for 60 ticks
ok 129 - throw lock blocks a second throw for 60 ticks
  ---
  duration_ms: 5.925334
  type: 'test'
  ...
# Subtest: impact does not detonate before fuse
ok 130 - impact does not detonate before fuse
  ---
  duration_ms: 10.725666
  type: 'test'
  ...
# Subtest: light grenade jump costs 75 HP and launches
ok 131 - light grenade jump costs 75 HP and launches
  ---
  duration_ms: 79.421791
  type: 'test'
  ...
# Subtest: blocked origin rejects without consuming
ok 132 - blocked origin rejects without consuming
  ---
  duration_ms: 0.543542
  type: 'test'
  ...
# Subtest: owner cap of five live grenades
ok 133 - owner cap of five live grenades
  ---
  duration_ms: 4.70475
  type: 'test'
  ...
# (node:61492) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: throwables config holds every section 2.1 value
ok 134 - throwables config holds every section 2.1 value
  ---
  duration_ms: 0.656834
  type: 'test'
  ...
# Subtest: spawn grants full hand pools per suit
ok 135 - spawn grants full hand pools per suit
  ---
  duration_ms: 0.815917
  type: 'test'
  ...
# Subtest: refit clamps hand pools and grants nothing
ok 136 - refit clamps hand pools and grants nothing
  ---
  duration_ms: 0.162958
  type: 'test'
  ...
# Subtest: restart clears throwable state
ok 137 - restart clears throwable state
  ---
  duration_ms: 0.217083
  type: 'test'
  ...
# Subtest: createPlayer gains full hand pools on the first combat tick and a spent pool stays spent
ok 138 - createPlayer gains full hand pools on the first combat tick and a spent pool stays spent
  ---
  duration_ms: 6.225917
  type: 'test'
  ...
# Subtest: station supply refills an empty pool in one second
ok 139 - station supply refills an empty pool in one second
  ---
  duration_ms: 11.862
  type: 'test'
  ...
# Subtest: interrupted supply discards fractional progress
ok 140 - interrupted supply discards fractional progress
  ---
  duration_ms: 5.631541
  type: 'test'
  ...
# Subtest: refit clamps hand pools through the station transaction
ok 141 - refit clamps hand pools through the station transaction
  ---
  duration_ms: 4.973292
  type: 'test'
  ...
# (node:61493) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: loadout capacities: each suit accepts exactly 3/5/4 held items and rejects one more
ok 142 - loadout capacities: each suit accepts exactly 3/5/4 held items and rejects one more
  ---
  duration_ms: 1.088875
  type: 'test'
  ...
# Subtest: loadout legality: mortar, shield, duplicates and the default presets
ok 143 - loadout legality: mortar, shield, duplicates and the default presets
  ---
  duration_ms: 0.396292
  type: 'test'
  ...
# Subtest: ammo pools exist only for equipped items and match suit capacities
ok 144 - ammo pools exist only for equipped items and match suit capacities
  ---
  duration_ms: 0.856875
  type: 'test'
  ...
# (node:61494) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: mine arms only after 120 continuous resting ticks
ok 145 - mine arms only after 120 continuous resting ticks
  ---
  duration_ms: 6.722458
  type: 'test'
  ...
# Subtest: a bump resets settling
ok 146 - a bump resets settling
  ---
  duration_ms: 33.56325
  type: 'test'
  ...
# Subtest: unsettled mine fizzles at 10 s without blast
ok 147 - unsettled mine fizzles at 10 s without blast
  ---
  duration_ms: 203.474417
  type: 'test'
  ...
# Subtest: crowded mine fizzles
ok 148 - crowded mine fizzles
  ---
  duration_ms: 0.245042
  type: 'test'
  ...
# Subtest: hostile within 2.5 m triggers; owner and friend do not
ok 149 - hostile within 2.5 m triggers; owner and friend do not
  ---
  duration_ms: 6.156375
  type: 'test'
  ...
# Subtest: trigger needs line of sight
ok 150 - trigger needs line of sight
  ---
  duration_ms: 1.021958
  type: 'test'
  ...
# Subtest: fast hostile cannot skip the trigger
ok 151 - fast hostile cannot skip the trigger
  ---
  duration_ms: 1.984834
  type: 'test'
  ...
# Subtest: invalid toss consumes nothing
ok 152 - invalid toss consumes nothing
  ---
  duration_ms: 0.412
  type: 'test'
  ...
# (node:61495) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: packs: catalogue lists eleven packs and excludes repair
ok 153 - packs: catalogue lists eleven packs and excludes repair
  ---
  duration_ms: 0.787917
  type: 'test'
  ...
# Subtest: packs: legal packs per suit with empty registry
ok 154 - packs: legal packs per suit with empty registry
  ---
  duration_ms: 0.196875
  type: 'test'
  ...
# Subtest: packs: energy pack recharge equals current traversal
ok 155 - packs: energy pack recharge equals current traversal
  ---
  duration_ms: 7.698708
  type: 'test'
  ...
# Subtest: packs: shield behaviour unchanged after move
ok 156 - packs: shield behaviour unchanged after move
  ---
  duration_ms: 0.250791
  type: 'test'
  ...
# Subtest: packs: Q on energy pack is a no-op
ok 157 - packs: Q on energy pack is a no-op
  ---
  duration_ms: 0.124042
  type: 'test'
  ...
# Subtest: packs: pack change keeps lockout
ok 158 - packs: pack change keeps lockout
  ---
  duration_ms: 0.079584
  type: 'test'
  ...
# Subtest: packs: unavailable pack rejected by validateLoadout
ok 159 - packs: unavailable pack rejected by validateLoadout
  ---
  duration_ms: 0.147583
  type: 'test'
  ...
# Subtest: packs: none is illegal in presets
ok 160 - packs: none is illegal in presets
  ---
  duration_ms: 0.049
  type: 'test'
  ...
# Subtest: veil: hidden until sensors exist
ok 161 - veil: hidden until sensors exist
  ---
  duration_ms: 0.269292
  type: 'test'
  ...
# Subtest: veil: heavy cannot equip
ok 162 - veil: heavy cannot equip
  ---
  duration_ms: 0.330667
  type: 'test'
  ...
# Subtest: veil: activation needs energy
ok 163 - veil: activation needs energy
  ---
  duration_ms: 0.156917
  type: 'test'
  ...
# Subtest: veil: idle net recharge
ok 164 - veil: idle net recharge
  ---
  duration_ms: 3.963458
  type: 'test'
  ...
# Subtest: veil: shares the ledger with jets
ok 165 - veil: shares the ledger with jets
  ---
  duration_ms: 4.278542
  type: 'test'
  ...
# Subtest: veil: no reactivation while locked
ok 166 - veil: no reactivation while locked
  ---
  duration_ms: 3.825292
  type: 'test'
  ...
# Subtest: veil: field membership
ok 167 - veil: field membership
  ---
  duration_ms: 0.173458
  type: 'test'
  ...
# Subtest: veil: field absent on depletion tick
ok 168 - veil: field absent on depletion tick
  ---
  duration_ms: 1.93525
  type: 'test'
  ...
# Subtest: veil: refit and death
ok 169 - veil: refit and death
  ---
  duration_ms: 0.447416
  type: 'test'
  ...
# Subtest: ammo pack: extended capacities
ok 170 - ammo pack: extended capacities
  ---
  duration_ms: 0.056709
  type: 'test'
  ...
# Subtest: ammo pack: slower recharge
ok 171 - ammo pack: slower recharge
  ---
  duration_ms: 5.972708
  type: 'test'
  ...
# Subtest: ammo pack: refit off clamps
ok 172 - ammo pack: refit off clamps
  ---
  duration_ms: 4.46875
  type: 'test'
  ...
# Subtest: ammo pack: refit on does not grant rounds
ok 173 - ammo pack: refit on does not grant rounds
  ---
  duration_ms: 2.512625
  type: 'test'
  ...
# Subtest: ammo pack: station fills extended pool in one second
ok 174 - ammo pack: station fills extended pool in one second
  ---
  duration_ms: 12.184833
  type: 'test'
  ...
# Subtest: ammo pack: spawn grants extended capacity
ok 175 - ammo pack: spawn grants extended capacity
  ---
  duration_ms: 0.361
  type: 'test'
  ...
# Subtest: ammo pack: medkit cap unchanged
ok 176 - ammo pack: medkit cap unchanged
  ---
  duration_ms: 15.733459
  type: 'test'
  ...
# Subtest: ammo pack: Q does nothing
ok 177 - ammo pack: Q does nothing
  ---
  duration_ms: 0.072375
  type: 'test'
  ...
# Subtest: deploy: row appears only after registration
ok 178 - deploy: row appears only after registration
  ---
  duration_ms: 0.093208
  type: 'test'
  ...
# Subtest: deploy: validate failure consumes nothing
ok 179 - deploy: validate failure consumes nothing
  ---
  duration_ms: 0.203292
  type: 'test'
  ...
# Subtest: deploy: commit failure consumes nothing
ok 180 - deploy: commit failure consumes nothing
  ---
  duration_ms: 0.084291
  type: 'test'
  ...
# Subtest: deploy: success consumes the pack
ok 181 - deploy: success consumes the pack
  ---
  duration_ms: 0.133334
  type: 'test'
  ...
# Subtest: deploy: request carries authoritative pose
ok 182 - deploy: request carries authoritative pose
  ---
  duration_ms: 0.299334
  type: 'test'
  ...
# Subtest: deploy: dead or frozen actor cannot deploy
ok 183 - deploy: dead or frozen actor cannot deploy
  ---
  duration_ms: 0.181333
  type: 'test'
  ...
# Subtest: deploy: recharge after deploy is intrinsic
ok 184 - deploy: recharge after deploy is intrinsic
  ---
  duration_ms: 2.344875
  type: 'test'
  ...
# Subtest: deploy: station restock after two seconds
ok 185 - deploy: station restock after two seconds
  ---
  duration_ms: 15.912792
  type: 'test'
  ...
# Subtest: deploy: pause freezes restock progress
ok 186 - deploy: pause freezes restock progress
  ---
  duration_ms: 8.310958
  type: 'test'
  ...
# Subtest: deploy: refit replaces none
ok 187 - deploy: refit replaces none
  ---
  duration_ms: 3.883709
  type: 'test'
  ...
# Subtest: deploy: rejection notices coalesce
ok 188 - deploy: rejection notices coalesce
  ---
  duration_ms: 0.270125
  type: 'test'
  ...
# (node:61496) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: mesh triangles and collision samples agree at barycentric interior points
ok 189 - mesh triangles and collision samples agree at barycentric interior points
  ---
  duration_ms: 17.9335
  type: 'test'
  ...
# Subtest: flat skiing creates no motion without input and dissipates existing motion slowly
ok 190 - flat skiing creates no motion without input and dissipates existing motion slowly
  ---
  duration_ms: 5.460666
  type: 'test'
  ...
# Subtest: downhill skiing accelerates with jets off, without a ski-button boost
ok 191 - downhill skiing accelerates with jets off, without a ski-button boost
  ---
  duration_ms: 2.738541
  type: 'test'
  ...
# Subtest: releasing ski while grounded stops high-speed travel immediately without input
ok 192 - releasing ski while grounded stops high-speed travel immediately without input
  ---
  duration_ms: 4.360542
  type: 'test'
  ...
# Subtest: grounded ski-to-walk obeys a new direction and suit speed without residual lateral drift
ok 193 - grounded ski-to-walk obeys a new direction and suit speed without residual lateral drift
  ---
  duration_ms: 0.239042
  type: 'test'
  ...
# Subtest: grounded walking preserves analog magnitude and has no diagonal speed bonus
ok 194 - grounded walking preserves analog magnitude and has no diagonal speed bonus
  ---
  duration_ms: 0.150125
  type: 'test'
  ...
# Subtest: releasing ski holds the boots still on an inclined surface
ok 195 - releasing ski holds the boots still on an inclined surface
  ---
  duration_ms: 3.598667
  type: 'test'
  ...
# Subtest: high-speed landing applies walking control on the contact substep
ok 196 - high-speed landing applies walking control on the contact substep
  ---
  duration_ms: 0.317958
  type: 'test'
  ...
# Subtest: releasing ski in flight preserves momentum until genuine ground contact
ok 197 - releasing ski in flight preserves momentum until genuine ground contact
  ---
  duration_ms: 0.69225
  type: 'test'
  ...
# Subtest: walking can jump with ski released and keeps its takeoff momentum
ok 198 - walking can jump with ski released and keeps its takeoff momentum
  ---
  duration_ms: 0.288625
  type: 'test'
  ...
# Subtest: all armour presets can lift off and exhibit distinct lateral thrust
ok 199 - all armour presets can lift off and exhibit distinct lateral thrust
  ---
  duration_ms: 5.185625
  type: 'test'
  ...
# Subtest: empty held jets stay empty; releasing allows bounded recharge
ok 200 - empty held jets stay empty; releasing allows bounded recharge
  ---
  duration_ms: 6.782791
  type: 'test'
  ...
# Subtest: jump separates from ground and is not snapped down during ascent
ok 201 - jump separates from ground and is not snapped down during ascent
  ---
  duration_ms: 0.105042
  type: 'test'
  ...
# Subtest: airborne momentum persists, and axes have correct camera yaw and no diagonal bonus
ok 202 - airborne momentum persists, and axes have correct camera yaw and no diagonal bonus
  ---
  duration_ms: 3.640833
  type: 'test'
  ...
# Subtest: render cadence does not alter a fixed-step simulation
ok 203 - render cadence does not alter a fixed-step simulation
  ---
  duration_ms: 4.230625
  type: 'test'
  ...
# Subtest: high-speed and varied-input trajectories stay finite and above terrain
ok 204 - high-speed and varied-input trajectories stay finite and above terrain
  ---
  duration_ms: 8.799417
  type: 'test'
  ...
# Subtest: blast-free movement is numerically identical to the pre-combat controller
ok 205 - blast-free movement is numerically identical to the pre-combat controller
  ---
  duration_ms: 50.90625
  type: 'test'
  ...
# Subtest: invalid state recovers to a safe spawn without throwing
ok 206 - invalid state recovers to a safe spawn without throwing
  ---
  duration_ms: 0.296334
  type: 'test'
  ...
# (node:61497) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: pickups: patch heals 25 over one second
ok 207 - pickups: patch heals 25 over one second
  ---
  duration_ms: 65.170083
  type: 'test'
  ...
# Subtest: pickups: full health does not collect
ok 208 - pickups: full health does not collect
  ---
  duration_ms: 0.306875
  type: 'test'
  ...
# Subtest: pickups: damage cancels patch heal
ok 209 - pickups: damage cancels patch heal
  ---
  duration_ms: 10.722417
  type: 'test'
  ...
# Subtest: pickups: patch and medkit stack but never overheal
ok 210 - pickups: patch and medkit stack but never overheal
  ---
  duration_ms: 2.052667
  type: 'test'
  ...
# Subtest: pickups: crate grants half capacity
ok 211 - pickups: crate grants half capacity
  ---
  duration_ms: 0.365666
  type: 'test'
  ...
# Subtest: pickups: crate ignored when full
ok 212 - pickups: crate ignored when full
  ---
  duration_ms: 0.118166
  type: 'test'
  ...
# Subtest: pickups: respawn timing
ok 213 - pickups: respawn timing
  ---
  duration_ms: 55.613
  type: 'test'
  ...
# Subtest: pickups: swept contact
ok 214 - pickups: swept contact
  ---
  duration_ms: 0.551041
  type: 'test'
  ...
# Subtest: pickups: restart resets
ok 215 - pickups: restart resets
  ---
  duration_ms: 0.361125
  type: 'test'
  ...
# Subtest: pickups: layout clear of solids and staging
ok 216 - pickups: layout clear of solids and staging
  ---
  duration_ms: 1.620042
  type: 'test'
  ...
# (node:61498) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: terminal LOS: inside the service volume with a clear view is eligible; a solid between eye and terminal face denies with the LOS reason
ok 217 - terminal LOS: inside the service volume with a clear view is eligible; a solid between eye and terminal face denies with the LOS reason
  ---
  duration_ms: 3.777667
  type: 'test'
  ...
# Subtest: denial reasons: overflight, over speed limit, enemy-owned, within 3 s of damage, and busy each deny with their own reason code and grant nothing
ok 218 - denial reasons: overflight, over speed limit, enemy-owned, within 3 s of damage, and busy each deny with their own reason code and grant nothing
  ---
  duration_ms: 57.101625
  type: 'test'
  ...
# Subtest: HP service rate: 20/30/40 HP/s by suit over 1 s, never above max, nothing granted on entry or exit ticks beyond the rate
ok 219 - HP service rate: 20/30/40 HP/s by suit over 1 s, never above max, nothing granted on entry or exit ticks beyond the rate
  ---
  duration_ms: 44.672292
  type: 'test'
  ...
# Subtest: ammo and medkit service: pools refill to capacity at the specified rate and stop; a used medkit is restored after 1 s of service
ok 220 - ammo and medkit service: pools refill to capacity at the specified rate and stop; a used medkit is restored after 1 s of service
  ---
  duration_ms: 23.951417
  type: 'test'
  ...
# Subtest: refit commit timing: commits on exactly the 42nd consecutive valid tick at 30/60/144 Hz stepping; a render frame with zero ticks neither loses nor duplicates the request
ok 221 - refit commit timing: commits on exactly the 42nd consecutive valid tick at 30/60/144 Hz stepping; a render frame with zero ticks neither loses nor duplicates the request
  ---
  duration_ms: 7.404458
  type: 'test'
  ...
# Subtest: refit cancellation: damage, death, leaving the volume, or station destruction on the completion tick leaves suit, slots, ammo, HP and energy untouched
ok 222 - refit cancellation: damage, death, leaving the volume, or station destruction on the completion tick leaves suit, slots, ammo, HP and energy untouched
  ---
  duration_ms: 4.686292
  type: 'test'
  ...
# Subtest: refit preserves the run: position, velocity, carried flag, elapsed time and score are identical before and after a successful mid-run refit; capture still happens exactly once afterwards
ok 223 - refit preserves the run: position, velocity, carried flag, elapsed time and score are identical before and after a successful mid-run refit; capture still happens exactly once afterwards
  ---
  duration_ms: 0.879208
  type: 'test'
  ...
# Subtest: refit creates nothing: repeated refits, re-applying the equipped preset, and swapping to and from a preset never increase HP, energy, ammunition or medkits and never clear a weapon cooldown
ok 224 - refit creates nothing: repeated refits, re-applying the equipped preset, and swapping to and from a preset never increase HP, energy, ammunition or medkits and never clear a weapon cooldown
  ---
  duration_ms: 8.752875
  type: 'test'
  ...
# Subtest: refit rejection: an illegal preset and an obstructed new capsule both reject and preserve all live equipment
ok 225 - refit rejection: an illegal preset and an obstructed new capsule both reject and preserve all live equipment
  ---
  duration_ms: 3.091458
  type: 'test'
  ...
# Subtest: absolute HP on refit: a medium at 78 HP refitting to heavy has 78 HP of 200; a heavy at 180 refitting to light has 100
ok 226 - absolute HP on refit: a medium at 78 HP refitting to heavy has 78 HP of 200; a heavy at 180 refitting to light has 100
  ---
  duration_ms: 1.457208
  type: 'test'
  ...
# Subtest: automatic mode: off by default; when on, one attempt per visit, waits for validity, uses the same validation
ok 227 - automatic mode: off by default; when on, one attempt per visit, waits for validity, uses the same validation
  ---
  duration_ms: 11.302667
  type: 'test'
  ...
# Subtest: station destruction and wreck: hostile damage to 0 emits exactly one destruction event; the wreck stays solid and gives no service
ok 228 - station destruction and wreck: hostile damage to 0 emits exactly one destruction event; the wreck stays solid and gives no service
  ---
  duration_ms: 1.016208
  type: 'test'
  ...
# Subtest: repair and hysteresis: repairing a wreck to 150 HP re-enables it; damage to 149 keeps it functional; repair never exceeds 600
ok 229 - repair and hysteresis: repairing a wreck to 150 HP re-enables it; damage to 149 keeps it functional; repair never exceeds 600
  ---
  duration_ms: 0.126542
  type: 'test'
  ...
# Subtest: same-tick claim: two actors entering on the same tick yield one deterministic claimant and one busy; cancelling releases the claim
ok 230 - same-tick claim: two actors entering on the same tick yield one deterministic claimant and one busy; cancelling releases the claim
  ---
  duration_ms: 0.277917
  type: 'test'
  ...
# Subtest: repair drill: starts medium beside a disabled station, records no flag time, and completes when the station is re-enabled
ok 231 - repair drill: starts medium beside a disabled station, records no flag time, and completes when the station is re-enabled
  ---
  duration_ms: 33.882208
  type: 'test'
  ...
# Subtest: spawn start: initial home-bay preparation keeps phase 'ready'; leaving the staging union starts the clock exactly once
ok 232 - spawn start: initial home-bay preparation keeps phase 'ready'; leaving the staging union starts the clock exactly once
  ---
  duration_ms: 1.348833
  type: 'test'
  ...
# Subtest: render cadence: 30/60/144 Hz with a scripted visit, refit, repair and service gives identical results
ok 233 - render cadence: 30/60/144 Hz with a scripted visit, refit, repair and service gives identical results
  ---
  duration_ms: 12.411084
  type: 'test'
  ...
# (node:61499) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: repair tool rules: energy is spent only on a damaged friendly structure in range with LOS
ok 234 - repair tool rules: energy is spent only on a damaged friendly structure in range with LOS
  ---
  duration_ms: 12.304667
  type: 'test'
  ...
# Subtest: medical tool rules: a second friendly actor is healed, never self, a wall, a corpse, or past maximum
ok 235 - medical tool rules: a second friendly actor is healed, never self, a wall, a corpse, or past maximum
  ---
  duration_ms: 2.068792
  type: 'test'
  ...
# (node:61500) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: event ids are stable, unique and assigned once
ok 236 - event ids are stable, unique and assigned once
  ---
  duration_ms: 10.524584
  type: 'test'
  ...
# Subtest: two same-type events in one tick get distinct ids
ok 237 - two same-type events in one tick get distinct ids
  ---
  duration_ms: 0.358666
  type: 'test'
  ...
# Subtest: ingesting the same batch twice yields no second cue
ok 238 - ingesting the same batch twice yields no second cue
  ---
  duration_ms: 0.512375
  type: 'test'
  ...
# Subtest: multiple ticks in one frame are consumed in order
ok 239 - multiple ticks in one frame are consumed in order
  ---
  duration_ms: 0.52175
  type: 'test'
  ...
# Subtest: a render frame with zero ticks mints no events
ok 240 - a render frame with zero ticks mints no events
  ---
  duration_ms: 0.824167
  type: 'test'
  ...
# Subtest: restart with reused tick numbers does not collide or resurrect events
ok 241 - restart with reused tick numbers does not collide or resurrect events
  ---
  duration_ms: 0.339
  type: 'test'
  ...
# Subtest: target destruction is emitted once for the real transition
ok 242 - target destruction is emitted once for the real transition
  ---
  duration_ms: 30.115791
  type: 'test'
  ...
# Subtest: the event queue keeps only the newest events up to its bound
ok 243 - the event queue keeps only the newest events up to its bound
  ---
  duration_ms: 6.552875
  type: 'test'
  ...
# (node:61501) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: adapter and event ingestion do not mutate a real run
ok 244 - adapter and event ingestion do not mutate a real run
  ---
  duration_ms: 45.169792
  type: 'test'
  ...
# Subtest: depart, pickup and complete set objective and carrier state
ok 245 - depart, pickup and complete set objective and carrier state
  ---
  duration_ms: 0.86075
  type: 'test'
  ...
# Subtest: lethal failure clears carrier and instruction immediately
ok 246 - lethal failure clears carrier and instruction immediately
  ---
  duration_ms: 1.59125
  type: 'test'
  ...
# Subtest: fractional positive hp is not dead or zero
ok 247 - fractional positive hp is not dead or zero
  ---
  duration_ms: 0.194042
  type: 'test'
  ...
# Subtest: unknown values stay unknown
ok 248 - unknown values stay unknown
  ---
  duration_ms: 0.162167
  type: 'test'
  ...
# Subtest: equipment view matches each default loadout
ok 249 - equipment view matches each default loadout
  ---
  duration_ms: 0.299583
  type: 'test'
  ...
# Subtest: repair and medical report selection, energy funding and rejection
ok 250 - repair and medical report selection, energy funding and rejection
  ---
  duration_ms: 1.193167
  type: 'test'
  ...
# Subtest: held jet at empty energy does not report thrust
ok 251 - held jet at empty energy does not report thrust
  ---
  duration_ms: 0.249167
  type: 'test'
  ...
# Subtest: online, roster, chat and station presentation stay disabled
ok 252 - online, roster, chat and station presentation stay disabled
  ---
  duration_ms: 0.266625
  type: 'test'
  ...
# (node:61502) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: slot selection: keys 1-5 select filled slots and never change suit, position, HP, energy or ammo
ok 253 - slot selection: keys 1-5 select filled slots and never change suit, position, HP, energy or ammo
  ---
  duration_ms: 4.458083
  type: 'test'
  ...
# Subtest: switching cannot bypass cadence: cooldown and shot index persist across holster
ok 254 - switching cannot bypass cadence: cooldown and shot index persist across holster
  ---
  duration_ms: 38.363458
  type: 'test'
  ...
# Subtest: chaingun spin-up: no round before 0.30 s and then one round every 12 ticks
ok 255 - chaingun spin-up: no round before 0.30 s and then one round every 12 ticks
  ---
  duration_ms: 3.216458
  type: 'test'
  ...
# Subtest: chaingun spread determinism: indices 0..31 match the section 6 formula and repeat every 16
ok 256 - chaingun spread determinism: indices 0..31 match the section 6 formula and repeat every 16
  ---
  duration_ms: 0.702708
  type: 'test'
  ...
# Subtest: chaingun no tunnelling: a 425 m/s round cannot pass through a target or terrain
ok 257 - chaingun no tunnelling: a 425 m/s round cannot pass through a target or terrain
  ---
  duration_ms: 0.70425
  type: 'test'
  ...
# Subtest: chaingun inheritance: round velocity is aim direction times 425 plus shooter velocity
ok 258 - chaingun inheritance: round velocity is aim direction times 425 plus shooter velocity
  ---
  duration_ms: 0.216209
  type: 'test'
  ...
# Subtest: grenade pre-arm bounce uses the section 6 velocity and deals no damage
ok 259 - grenade pre-arm bounce uses the section 6 velocity and deals no damage
  ---
  duration_ms: 0.441583
  type: 'test'
  ...
# Subtest: grenade post-arm detonation: the first collision at or after 1.0 s detonates once
ok 260 - grenade post-arm detonation: the first collision at or after 1.0 s detonates once
  ---
  duration_ms: 0.568667
  type: 'test'
  ...
# Subtest: mortar timing and size: arms at 2.0 s with a 20 m 160 HP blast
ok 261 - mortar timing and size: arms at 2.0 s with a 20 m 160 HP blast
  ---
  duration_ms: 5.658625
  type: 'test'
  ...
# Subtest: resting arm: a shell at rest detonates on the tick its arming time arrives
ok 262 - resting arm: a shell at rest detonates on the tick its arming time arrives
  ---
  duration_ms: 0.560125
  type: 'test'
  ...
# Subtest: lifetime detonation: an airborne shell detonates once at 10 s
ok 263 - lifetime detonation: an airborne shell detonates once at 10 s
  ---
  duration_ms: 0.232375
  type: 'test'
  ...
# Subtest: grenade jump and mortar jump: self-blast damage and impulse follow suit mass
ok 264 - grenade jump and mortar jump: self-blast damage and impulse follow suit mass
  ---
  duration_ms: 0.762667
  type: 'test'
  ...
# Subtest: owner grace: a young shell misses its owner but its blast still hurts
ok 265 - owner grace: a young shell misses its owner but its blast still hurts
  ---
  duration_ms: 0.535208
  type: 'test'
  ...
# Subtest: nominal range: 45-degree grenade and mortar land within 2% of the flat-ground figures
ok 266 - nominal range: 45-degree grenade and mortar land within 2% of the flat-ground figures
  ---
  duration_ms: 33.013208
  type: 'test'
  ...
# Subtest: shield diversion: hostile damage spends energy first and overflow reaches HP
ok 267 - shield diversion: hostile damage spends energy first and overflow reaches HP
  ---
  duration_ms: 0.28
  type: 'test'
  ...
# Subtest: shield upkeep contention: shield and jets share one pool and do not oscillate at empty
ok 268 - shield upkeep contention: shield and jets share one pool and do not oscillate at empty
  ---
  duration_ms: 6.282125
  type: 'test'
  ...
# Subtest: shield self-blast bypass and lockout: own blast ignores shield and depletion locks reactivation
ok 269 - shield self-blast bypass and lockout: own blast ignores shield and depletion locks reactivation
  ---
  duration_ms: 2.386042
  type: 'test'
  ...
# Subtest: shield legality: a light suit cannot toggle the shield
ok 270 - shield legality: a light suit cannot toggle the shield
  ---
  duration_ms: 0.294792
  type: 'test'
  ...
# Subtest: repair and medical fire with no target spends nothing
ok 271 - repair and medical fire with no target spends nothing
  ---
  duration_ms: 1.084584
  type: 'test'
  ...
# Subtest: render cadence: 30/60/144 Hz with all four weapons and shield match
ok 272 - render cadence: 30/60/144 Hz with all four weapons and shield match
  ---
  duration_ms: 28.76275
  type: 'test'
  ...
1..272
# tests 272
# suites 0
# pass 271
# fail 0
# cancelled 0
# skipped 1
# todo 0
# duration_ms 732.201625
```
