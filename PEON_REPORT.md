# PEON_REPORT: collision consolidation

Branch `peon/lf-solidfix`. No new gameplay. `public/collision.js` is now the box-solid source for hand grenades, mines, beacons, the ballistic helper, the laser finder and the aim ray.

Git commits did not land. Both attempts failed before creating a commit:

```
fatal: Unable to create '/Users/llm/projects/longfeud/.git/worktrees/longfeud-equipment-lf-solidfix/index.lock': Operation not permitted
```

The sandbox refused the worktree index lock. No new `.git` directory, remote or push was attempted. The diff below is unstaged in this worktree, plus this report. Author and committer for the foreman commit: `Long Feud Agent <long-feud-agent@users.noreply.github.com>`.

## What changed

Throwables (`public/throwables.js`) sweep `game.solids` through `sweepProjectile`. That query already covers terrain, axis-aligned boxes and horizontal `{id, y}` floors. Hand grenades, mines and beacons bounce off, rest on and are blocked by those boxes the same way they treat terrain. Beacon placement rays use the same sweep. `sweepSpherePlane` and both infinite-plane loops are gone.

Mine trigger line of sight, blast coverage of mines and beacons, and beacon-removal line of sight go through `segmentHitsStaticWorld` in `public/combat.js`. That function keeps the floor and terrain probe and then calls `segmentBlockedBySolids`. The infinite-plane sign test is gone.

The ballistic helper (`traceProjectilePath`) and the laser finder ray (`public/targeting.js`) sweep `world.solids` / `game.solids`. `sweepSphereBox`, `rayBox`, `rayPlane` and the `game.boxes` loops are gone. `presentHelper` passes `game.solids`. A damageable box still comes back from the sweep as kind `station`; the finder reports that hit as `hitKind` `solid`, matching a pier.

`public/combat.js` no longer has its own `sweepSphereAabb`. `sweepProjectile` imports the one in `public/collision.js`. `castAimRay` maps kind `station` to `hitKind` `solid`, so the laser rifle and the drain lance stop on a terminal the same way they stop on a pier. `firstRayHit` and disc damage to a terminal still see kind `station`.

F priority (`public/stations.js`, `public/game.js`): `stationClaimsUse` is true when the actor's feet are inside any same-team station service rectangle, including a station that will deny the press. `stepGame` and `stepSimulation` pass that decision only into `beginCombatTick`. Inside the volume, `beaconRemovePressed` is forced false. Outside it, a `refitPressed` edge also sets `beaconRemovePressed`. `noteRefitPress` still receives the original input, so the station can start the refit. No key binding and no prompt. `public/input.js` is unchanged.

`public/standalone.html` was regenerated with `npm run export -- public/standalone.html` after `npm ci` (esbuild was not installed). The bundle is minified, so the new function names do not appear as text. The file diff is the regenerated bundle.

Files not edited, on purpose: `weapons.js`, `loadouts.js`, `packs.js`, `physics.js`, `terrain.js`, `main.js`, `index.html`, HUD and audio. `stations.js` gained only `stationClaimsUse`. `collision.js` needed no new query.

## Stand-ins removed

- Infinite plane solids `{normal, distance}` in grenade flight, mine origin checks, beacon placement, mine and beacon line of sight, and the finder ray.
- `game.boxes` / `world.boxes` as a second wall list for the finder and the helper.
- `combat.js` `sweepSphereBox`.
- `combat.js` private `sweepSphereAabb` (the `collision.js` export is the one call site now).

Horizontal floors `{id, y}` stay. `sweepHorizontalPlane` is the existing floor query, and the live projectile tests depend on it.

## Tests ported or added

Assertions that already existed were left as they were.

- `tests/fixtures/hand-grenade.mjs` `faceWall`: thick axis-aligned box. The near face is `gap` metres along the aim. Callers still aim along +X. Bounce and `blocked` assertions are unchanged.
- `tests/mines.test.mjs` trigger cover: the plane at x = 1 is a box from x = 0.8 to 1.2. The wall still hides the hostile, and clearing `solids` still triggers.
- `tests/mines.test.mjs` unsettled fizzle: a 60° face is not an axis-aligned box, so the fixture cannot keep that slope. The mine starts at y = 8000 with `solids = []` and never meets a walkable support. The assertions are the same: no damage, detonation or fizzle for 1199 ticks, then one `mine_fizzled` with reason `unsettled` at tick 1200, and no blast. This is open air, so the resting rule is unmet because there is no support, which is the written 10 s timeout.
- `tests/beacons.test.mjs` far wall: near face at x = 3.5, beyond the 3 m ray. Still `no_surface`.
- `tests/beacons.test.mjs` steep face: a 70° slope is not an axis-aligned box. A vertical face at x = 1 has `normal.y` 0, which is below the 0.5 support dot. Still `too_steep`.
- `tests/explosion-queue.test.mjs` cover: box from x = 1.5 to 2.5, behind the practice target at x = 0. The disc still damages the target. The mine at x = 4 stays at 30 HP and does not detonate.
- `tests/fixtures/ballistics.mjs`: the wall and the roof are pushed onto `world.solids`. `wall gives blocked` and `low ceiling blocks the high arc` were not edited and pass. `tests/ballistics.test.mjs` helper-matches-live tests were not edited and pass. `previewLow` still passes `boxes: []`; the helper ignores that field.
- `tests/finder.test.mjs`: the wall is pushed onto `game.solids`. Still `hitKind` `solid` and range under 8 m when blocked, and `actor` when the lane is open.
- `tests/beacons.test.mjs` `F prefers the station inside the service volume`: un-skipped. The light player stands at the home service centre. An own beacon sits 2 m toward +Z at eye height. One `stepSimulation` with `refitPressed` starts the refit (`started`, `ticks >= 1`). The beacon remains and the hand pool is unchanged.
- `tests/mines.test.mjs` `same-team non-owner cannot damage a teammate mine`: a chaingun round from x = -2. A hostile mine goes from 30 HP to 20 and the round is consumed. An ally mine (`teamId` `home`, `ownerId` `ally`) stays at 30 HP and the round is consumed. `pointPolicy` already zeroes that damage.
- `tests/hand-grenade.test.mjs` `hand grenade bounces off a station wall and does not blast through it`: real `home-pier-west`. The grenade bounces with `normal.x < 0` and its centre stays on the near side of the pier. A hostile actor on the far side, inside the 10 m blast, stays at 100 HP.

## Left

- Floor solids `{id, y}` remain, as above.
- `previewLow` in `tests/ballistics.test.mjs` still carries an unused `boxes: []`. The live query does not read it. The test was left unmodified because it is one of the helper-matches-live cases.
- A 60° or 70° surface cannot be built from the box solids this task allows. The two fixtures above record that limit.
- F is wired at the simulation input object. `sample()` in `public/input.js` still sets `refitPressed` and `beaconRemovePressed` to false. There is no KeyF binding and no prompt.
- Five separate commits were not created, because `git commit` cannot take the index lock in this sandbox.

## How it was verified

`npm ci` then the export, then the full suite. Exit code 0. 236 pass, 0 fail, 0 skipped. The baseline was 233 pass and 1 skipped; the skipped F test is active and two tests were added.

### `npm ci` and `npm run export -- public/standalone.html`

```
(node:37360) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)

added 2 packages, and audited 3 packages in 526ms

found 0 vulnerabilities

> long-feud-movement-demo@0.1.0 export
> node tools/export-standalone.mjs public/standalone.html

/Users/llm/.peon/worktrees/longfeud-equipment-lf-solidfix/public/standalone.html
```

### `npm test`

```

> long-feud-movement-demo@0.1.0 test
> node --test tests/*.test.mjs

(node:37613) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
TAP version 13
# (node:37614) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: blaster shot debits 0.08 energy and spawns one bolt
ok 1 - blaster shot debits 0.08 energy and spawns one bolt
  ---
  duration_ms: 28.410208
  type: 'test'
  ...
# Subtest: blaster refuses below 0.08 without debit
ok 2 - blaster refuses below 0.08 without debit
  ---
  duration_ms: 35.203791
  type: 'test'
  ...
# Subtest: blaster at exactly 0.08 fires and leaves zero
ok 3 - blaster at exactly 0.08 fires and leaves zero
  ---
  duration_ms: 0.353916
  type: 'test'
  ...
# Subtest: held blaster repeats every 36 ticks
ok 4 - held blaster repeats every 36 ticks
  ---
  duration_ms: 25.212583
  type: 'test'
  ...
# Subtest: blaster hit deals 20 HP to a hostile and 0 to a friendly
ok 5 - blaster hit deals 20 HP to a hostile and 0 to a friendly
  ---
  duration_ms: 2.377834
  type: 'test'
  ...
# Subtest: blaster inherits half the shooter velocity
ok 6 - blaster inherits half the shooter velocity
  ---
  duration_ms: 0.251459
  type: 'test'
  ...
# Subtest: blaster bolt cannot tunnel through a 0.2 m wall at 200 m/s
ok 7 - blaster bolt cannot tunnel through a 0.2 m wall at 200 m/s
  ---
  duration_ms: 0.310833
  type: 'test'
  ...
# Subtest: blaster bolt expires after 240 ticks without damage
ok 8 - blaster bolt expires after 240 ticks without damage
  ---
  duration_ms: 18.777625
  type: 'test'
  ...
# Subtest: atomic shot is paid before jets
ok 9 - atomic shot is paid before jets
  ---
  duration_ms: 0.819584
  type: 'test'
  ...
# Subtest: blaster firing does not block recharge
ok 10 - blaster firing does not block recharge
  ---
  duration_ms: 3.840291
  type: 'test'
  ...
# (node:37615) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: lance on hostile for 1 s deals 8 HP and removes 0.40 energy
ok 11 - lance on hostile for 1 s deals 8 HP and removes 0.40 energy
  ---
  duration_ms: 73.980917
  type: 'test'
  ...
# Subtest: lance does nothing to a friendly
ok 12 - lance does nothing to a friendly
  ---
  duration_ms: 7.238625
  type: 'test'
  ...
# Subtest: lance with no target costs nothing and does not block recharge
ok 13 - lance with no target costs nothing and does not block recharge
  ---
  duration_ms: 4.779583
  type: 'test'
  ...
# Subtest: lance needs 0.03 to start
ok 14 - lance needs 0.03 to start
  ---
  duration_ms: 0.425208
  type: 'test'
  ...
# Subtest: starved lance blocks recharge and deals nothing
ok 15 - starved lance blocks recharge and deals nothing
  ---
  duration_ms: 22.376625
  type: 'test'
  ...
# Subtest: partial funding scales both effects
ok 16 - partial funding scales both effects
  ---
  duration_ms: 1.286542
  type: 'test'
  ...
# Subtest: lance stops beyond 35 m and behind cover
ok 17 - lance stops beyond 35 m and behind cover
  ---
  duration_ms: 8.479
  type: 'test'
  ...
# Subtest: shield absorbs lance damage then disruption takes the rest
ok 18 - shield absorbs lance damage then disruption takes the rest
  ---
  duration_ms: 1.643708
  type: 'test'
  ...
# Subtest: lance cancels the target's medkit
ok 19 - lance cancels the target's medkit
  ---
  duration_ms: 0.818541
  type: 'test'
  ...
# Subtest: lance is firing for medkit and station rules
ok 20 - lance is firing for medkit and station rules
  ---
  duration_ms: 1.202917
  type: 'test'
  ...
# Subtest: switching item stops the beam with reason switched
ok 21 - switching item stops the beam with reason switched
  ---
  duration_ms: 0.758167
  type: 'test'
  ...
# Subtest: target death stops with target_dead and later same-tick lance energy is refunded
ok 22 - target death stops with target_dead and later same-tick lance energy is refunded
  ---
  duration_ms: 6.0015
  type: 'test'
  ...
# Subtest: fresh attempt resets drainBeam to idle
ok 23 - fresh attempt resets drainBeam to idle
  ---
  duration_ms: 0.439542
  type: 'test'
  ...
# Subtest: practice target takes lance HP and no energy disruption
ok 24 - practice target takes lance HP and no energy disruption
  ---
  duration_ms: 0.259375
  type: 'test'
  ...
# (node:37616) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: rifle legal only on light with energy pack
ok 25 - rifle legal only on light with energy pack
  ---
  duration_ms: 0.89425
  type: 'test'
  ...
# Subtest: rifle full charge spends 0.60 and deals 75
ok 26 - rifle full charge spends 0.60 and deals 75
  ---
  duration_ms: 31.551583
  type: 'test'
  ...
# Subtest: rifle partial charge is linear
ok 27 - rifle partial charge is linear
  ---
  duration_ms: 5.242083
  type: 'test'
  ...
# Subtest: rifle refuses below 0.20
ok 28 - rifle refuses below 0.20
  ---
  duration_ms: 0.32675
  type: 'test'
  ...
# Subtest: rifle stops at the first solid
ok 29 - rifle stops at the first solid
  ---
  duration_ms: 4.029625
  type: 'test'
  ...
# Subtest: rifle range is 500 m
ok 30 - rifle range is 500 m
  ---
  duration_ms: 7.280416
  type: 'test'
  ...
# Subtest: rifle is semi-automatic
ok 31 - rifle is semi-automatic
  ---
  duration_ms: 18.744667
  type: 'test'
  ...
# Subtest: rifle press inside the interval does nothing and is not queued
ok 32 - rifle press inside the interval does nothing and is not queued
  ---
  duration_ms: 4.3245
  type: 'test'
  ...
# Subtest: friendly blocks rifle and takes 0
ok 33 - friendly blocks rifle and takes 0
  ---
  duration_ms: 3.617667
  type: 'test'
  ...
# Subtest: shield absorbs rifle damage
ok 34 - shield absorbs rifle damage
  ---
  duration_ms: 4.685792
  type: 'test'
  ...
# Subtest: firePressed survives a zero-tick frame and is consumed once
ok 35 - firePressed survives a zero-tick frame and is consumed once
  ---
  duration_ms: 0.272333
  type: 'test'
  ...
# (node:37617) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: ski sound requires ground contact and held ski; wind remains audible in flight
ok 36 - ski sound requires ground contact and held ski; wind remains audible in flight
  ---
  duration_ms: 0.4355
  type: 'test'
  ...
# Subtest: ground contact mix follows tangent speed, while vertical falling contributes to wind
ok 37 - ground contact mix follows tangent speed, while vertical falling contributes to wind
  ---
  duration_ms: 0.070458
  type: 'test'
  ...
# Subtest: jet audio follows actual thrust, independent of speed or stored energy
ok 38 - jet audio follows actual thrust, independent of speed or stored energy
  ---
  duration_ms: 0.089917
  type: 'test'
  ...
# Subtest: paused state is silent and movement layers remain bounded at exceptional speeds
ok 39 - paused state is silent and movement layers remain bounded at exceptional speeds
  ---
  duration_ms: 0.547333
  type: 'test'
  ...
# Subtest: landing responds to incoming normal velocity and ignores tangential travel
ok 40 - landing responds to incoming normal velocity and ignores tangential travel
  ---
  duration_ms: 0.070083
  type: 'test'
  ...
# (node:37618) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: level launcher solutions match the closed form
ok 41 - level launcher solutions match the closed form
  ---
  duration_ms: 0.809291
  type: 'test'
  ...
# Subtest: beyond nominal range is out_of_range
ok 42 - beyond nominal range is out_of_range
  ---
  duration_ms: 0.9555
  type: 'test'
  ...
# Subtest: inherited velocity is honoured
ok 43 - inherited velocity is honoured
  ---
  duration_ms: 0.599167
  type: 'test'
  ...
# Subtest: same target gives unarmed low and clear high
ok 44 - same target gives unarmed low and clear high
  ---
  duration_ms: 81.055792
  type: 'test'
  ...
# Subtest: mortar arming boundary
ok 45 - mortar arming boundary
  ---
  duration_ms: 26.027459
  type: 'test'
  ...
# Subtest: wall gives blocked
ok 46 - wall gives blocked
  ---
  duration_ms: 21.409084
  type: 'test'
  ...
# Subtest: low ceiling blocks the high arc
ok 47 - low ceiling blocks the high arc
  ---
  duration_ms: 1.35575
  type: 'test'
  ...
# Subtest: target above and below
ok 48 - target above and below
  ---
  duration_ms: 0.165334
  type: 'test'
  ...
# Subtest: solver is deterministic
ok 49 - solver is deterministic
  ---
  duration_ms: 74.312125
  type: 'test'
  ...
# Subtest: second muzzle pass still reaches a flat target
ok 50 - second muzzle pass still reaches a flat target
  ---
  duration_ms: 54.481292
  type: 'test'
  ...
# Subtest: path trace matches the live shell first contact
ok 51 - path trace matches the live shell first contact
  ---
  duration_ms: 14.810292
  type: 'test'
  ...
# Subtest: muzzle offset matches the core eye offset
ok 52 - muzzle offset matches the core eye offset
  ---
  duration_ms: 0.140083
  type: 'test'
  ...
# Subtest: primary target prefers the smaller aim angle and the lower id
ok 53 - primary target prefers the smaller aim angle and the lower id
  ---
  duration_ms: 0.208917
  type: 'test'
  ...
# Subtest: helper recomputes every 12 ticks and at once when the target changes
ok 54 - helper recomputes every 12 ticks and at once when the target changes
  ---
  duration_ms: 99.593542
  type: 'test'
  ...
# Subtest: helper matches live launch
ok 55 - helper matches live launch
  ---
  duration_ms: 114.836959
  type: 'test'
  ...
# Subtest: helper arming state matches live shell
ok 56 - helper arming state matches live shell
  ---
  duration_ms: 28.233167
  type: 'test'
  ...
# Subtest: helper reads speed, gravity, inheritance, muzzle and arming from the live config
ok 57 - helper reads speed, gravity, inheritance, muzzle and arming from the live config
  ---
  duration_ms: 27.186209
  type: 'test'
  ...
# (node:37619) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: beacon places on flat ground within 3 m
ok 58 - beacon places on flat ground within 3 m
  ---
  duration_ms: 20.635084
  type: 'test'
  ...
# Subtest: invalid placement consumes nothing
ok 59 - invalid placement consumes nothing
  ---
  duration_ms: 1.197166
  type: 'test'
  ...
# Subtest: owner cap of three deployed
ok 60 - owner cap of three deployed
  ---
  duration_ms: 2.993791
  type: 'test'
  ...
# Subtest: F prefers the station inside the service volume
ok 61 - F prefers the station inside the service volume
  ---
  duration_ms: 2.226083
  type: 'test'
  ...
# Subtest: F removes an aimed own beacon outside stations
ok 62 - F removes an aimed own beacon outside stations
  ---
  duration_ms: 2.513667
  type: 'test'
  ...
# Subtest: beacon expires at 120 s
ok 63 - beacon expires at 120 s
  ---
  duration_ms: 92.308708
  type: 'test'
  ...
# Subtest: hostile blast destroys beacon; friendly does nothing
ok 64 - hostile blast destroys beacon; friendly does nothing
  ---
  duration_ms: 6.857583
  type: 'test'
  ...
# Subtest: refit does not duplicate deployed beacons
ok 65 - refit does not duplicate deployed beacons
  ---
  duration_ms: 1.685667
  type: 'test'
  ...
# (node:37620) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: bay solid blocks walking: every suit stops at the side wall and never ends inside it
ok 66 - bay solid blocks walking: every suit stops at the side wall and never ends inside it
  ---
  duration_ms: 13.952125
  type: 'test'
  ...
# Subtest: bay roof supports a player: landing rests at roof height and walking off falls
ok 67 - bay roof supports a player: landing rests at roof height and walking off falls
  ---
  duration_ms: 3.338791
  type: 'test'
  ...
# Subtest: capsules fit the service volume at every corner and the centre of both bays
ok 68 - capsules fit the service volume at every corner and the centre of both bays
  ---
  duration_ms: 0.452625
  type: 'test'
  ...
# Subtest: through lane clear: no solid intersects abs(z) <= 10 within 60 m of either base
ok 69 - through lane clear: no solid intersects abs(z) <= 10 within 60 m of either base
  ---
  duration_ms: 0.261375
  type: 'test'
  ...
# Subtest: projectile vs solid: disc, chaingun, grenade and mortar stop at a bay wall with no 425 m/s tunnel
ok 70 - projectile vs solid: disc, chaingun, grenade and mortar stop at a bay wall with no 425 m/s tunnel
  ---
  duration_ms: 38.185
  type: 'test'
  ...
# Subtest: wall blocks blast: a bay wall stops damage and impulse that the same offset deals in the open
ok 71 - wall blocks blast: a bay wall stops damage and impulse that the same offset deals in the open
  ---
  duration_ms: 1.485916
  type: 'test'
  ...
# (node:37621) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: disc jump spends one disc and health and leaves the ground without jump or jet
ok 72 - disc jump spends one disc and health and leaves the ground without jump or jet
  ---
  duration_ms: 96.437667
  type: 'test'
  ...
# Subtest: closer exposed blast deals strictly more damage and impulse than a farther one
ok 73 - closer exposed blast deals strictly more damage and impulse than a farther one
  ---
  duration_ms: 2.401375
  type: 'test'
  ...
# Subtest: medium and heavy blast impulse is the light impulse divided by suit mass
ok 74 - medium and heavy blast impulse is the light impulse divided by suit mass
  ---
  duration_ms: 7.906042
  type: 'test'
  ...
# Subtest: blast launch survives ski-off walking and landing still stops
ok 75 - blast launch survives ski-off walking and landing still stops
  ---
  duration_ms: 0.398458
  type: 'test'
  ...
# Subtest: terrain between a blast and the player blocks damage and impulse
ok 76 - terrain between a blast and the player blocks damage and impulse
  ---
  duration_ms: 0.381458
  type: 'test'
  ...
# Subtest: one explosion applies one damage event per target
ok 77 - one explosion applies one damage event per target
  ---
  duration_ms: 3.792792
  type: 'test'
  ...
# Subtest: disc speed, inheritance, expiry, cooldown and empty ammo follow the launcher
ok 78 - disc speed, inheritance, expiry, cooldown and empty ammo follow the launcher
  ---
  duration_ms: 57.833542
  type: 'test'
  ...
# Subtest: a disc cannot pass through terrain or a practice target between ticks
ok 79 - a disc cannot pass through terrain or a practice target between ticks
  ---
  duration_ms: 0.491625
  type: 'test'
  ...
# Subtest: default jet drain, recharge and trajectory match the normalised energy pool
ok 80 - default jet drain, recharge and trajectory match the normalised energy pool
  ---
  duration_ms: 11.561375
  type: 'test'
  ...
# Subtest: medkit heals once, stops on damage, and does not overheal
ok 81 - medkit heals once, stops on damage, and does not overheal
  ---
  duration_ms: 17.04625
  type: 'test'
  ...
# Subtest: a lethal self-blast fails the attempt once and reset clears combat state
ok 82 - a lethal self-blast fails the attempt once and reset clears combat state
  ---
  duration_ms: 0.646042
  type: 'test'
  ...
# Subtest: render cadence does not change the combat simulation
ok 83 - render cadence does not change the combat simulation
  ---
  duration_ms: 49.43325
  type: 'test'
  ...
# (node:37622) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: disc on own mine gives two accounted blasts
ok 84 - disc on own mine gives two accounted blasts
  ---
  duration_ms: 29.216834
  type: 'test'
  ...
# Subtest: a mine detonates once under simultaneous blasts
ok 85 - a mine detonates once under simultaneous blasts
  ---
  duration_ms: 4.098042
  type: 'test'
  ...
# Subtest: mine blast alone does not chain an intact mine
ok 86 - mine blast alone does not chain an intact mine
  ---
  duration_ms: 2.59275
  type: 'test'
  ...
# Subtest: cover blocks mine damage
ok 87 - cover blocks mine damage
  ---
  duration_ms: 6.609459
  type: 'test'
  ...
# Subtest: friendly policy holds through chains
ok 88 - friendly policy holds through chains
  ---
  duration_ms: 5.847125
  type: 'test'
  ...
# Subtest: queue bound carries over in order
ok 89 - queue bound carries over in order
  ---
  duration_ms: 26.337959
  type: 'test'
  ...
# Subtest: light mine self-blast at zero distance is lethal
ok 90 - light mine self-blast at zero distance is lethal
  ---
  duration_ms: 0.374625
  type: 'test'
  ...
# Subtest: one explosion evaluates each actor once
ok 91 - one explosion evaluates each actor once
  ---
  duration_ms: 0.330416
  type: 'test'
  ...
# (node:37623) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: finder costs one held slot and is universal
ok 92 - finder costs one held slot and is universal
  ---
  duration_ms: 1.961959
  type: 'test'
  ...
# Subtest: start needs 0.05 energy
ok 93 - start needs 0.05 energy
  ---
  duration_ms: 45.700292
  type: 'test'
  ...
# Subtest: drain is 0.15 per second and blocks recharge
ok 94 - drain is 0.15 per second and blocks recharge
  ---
  duration_ms: 20.03775
  type: 'test'
  ...
# Subtest: energy exhaustion stops and needs release
ok 95 - energy exhaustion stops and needs release
  ---
  duration_ms: 0.430875
  type: 'test'
  ...
# Subtest: designation tracks first hit and clears on miss
ok 96 - designation tracks first hit and clears on miss
  ---
  duration_ms: 1.672
  type: 'test'
  ...
# Subtest: designation never passes through a wall
ok 97 - designation never passes through a wall
  ---
  duration_ms: 12.819125
  type: 'test'
  ...
# Subtest: cue event respects 15 s cooldown
ok 98 - cue event respects 15 s cooldown
  ---
  duration_ms: 46.494959
  type: 'test'
  ...
# Subtest: switch, refit and hold do not reset the cue cooldown
ok 99 - switch, refit and hold do not reset the cue cooldown
  ---
  duration_ms: 110.871541
  type: 'test'
  ...
# Subtest: stop reasons
ok 100 - stop reasons
  ---
  duration_ms: 12.985834
  type: 'test'
  ...
# Subtest: finder designation feeds the helper
ok 101 - finder designation feeds the helper
  ---
  duration_ms: 45.594042
  type: 'test'
  ...
# (node:37624) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: exercise remains ready on the home pad and starts on departure
ok 102 - exercise remains ready on the home pad and starts on departure
  ---
  duration_ms: 2.45225
  type: 'test'
  ...
# Subtest: passing high above the enemy or home standard does not collect or capture
ok 103 - passing high above the enemy or home standard does not collect or capture
  ---
  duration_ms: 0.775667
  type: 'test'
  ...
# Subtest: swept proximity collects the enemy standard even with endpoints outside its radius
ok 104 - swept proximity collects the enemy standard even with endpoints outside its radius
  ---
  duration_ms: 0.615792
  type: 'test'
  ...
# Subtest: swept return captures once and freezes the completion timer
ok 105 - swept return captures once and freezes the completion timer
  ---
  duration_ms: 0.301291
  type: 'test'
  ...
# Subtest: reset clears a completed attempt, projectiles, hits, and target cooldowns
ok 106 - reset clears a completed attempt, projectiles, hits, and target cooldowns
  ---
  duration_ms: 0.517375
  type: 'test'
  ...
# Subtest: a fired projectile hits a visible nearby target and starts its respawn timer
ok 107 - a fired projectile hits a visible nearby target and starts its respawn timer
  ---
  duration_ms: 24.63125
  type: 'test'
  ...
# Subtest: projectiles expire after their maximum lifetime
ok 108 - projectiles expire after their maximum lifetime
  ---
  duration_ms: 0.653625
  type: 'test'
  ...
# (node:37625) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: charge strength maps 0 to 120 ticks onto 0.3 to 1.0
ok 109 - charge strength maps 0 to 120 ticks onto 0.3 to 1.0
  ---
  duration_ms: 66.473166
  type: 'test'
  ...
# Subtest: fuse starts on release not on press
ok 110 - fuse starts on release not on press
  ---
  duration_ms: 112.970667
  type: 'test'
  ...
# Subtest: moving thrower inherits full velocity
ok 111 - moving thrower inherits full velocity
  ---
  duration_ms: 0.917917
  type: 'test'
  ...
# Subtest: cancel on input clear throws nothing
ok 112 - cancel on input clear throws nothing
  ---
  duration_ms: 0.491375
  type: 'test'
  ...
# Subtest: throw lock blocks a second throw for 60 ticks
ok 113 - throw lock blocks a second throw for 60 ticks
  ---
  duration_ms: 9.902041
  type: 'test'
  ...
# Subtest: impact does not detonate before fuse
ok 114 - impact does not detonate before fuse
  ---
  duration_ms: 13.349292
  type: 'test'
  ...
# Subtest: light grenade jump costs 75 HP and launches
ok 115 - light grenade jump costs 75 HP and launches
  ---
  duration_ms: 68.747167
  type: 'test'
  ...
# Subtest: blocked origin rejects without consuming
ok 116 - blocked origin rejects without consuming
  ---
  duration_ms: 0.220875
  type: 'test'
  ...
# Subtest: owner cap of five live grenades
ok 117 - owner cap of five live grenades
  ---
  duration_ms: 2.303625
  type: 'test'
  ...
# Subtest: hand grenade bounces off a station wall and does not blast through it
ok 118 - hand grenade bounces off a station wall and does not blast through it
  ---
  duration_ms: 11.506417
  type: 'test'
  ...
# (node:37626) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: throwables config holds every section 2.1 value
ok 119 - throwables config holds every section 2.1 value
  ---
  duration_ms: 0.612709
  type: 'test'
  ...
# Subtest: spawn grants full hand pools per suit
ok 120 - spawn grants full hand pools per suit
  ---
  duration_ms: 0.747084
  type: 'test'
  ...
# Subtest: refit clamps hand pools and grants nothing
ok 121 - refit clamps hand pools and grants nothing
  ---
  duration_ms: 0.174084
  type: 'test'
  ...
# Subtest: restart clears throwable state
ok 122 - restart clears throwable state
  ---
  duration_ms: 0.173041
  type: 'test'
  ...
# Subtest: createPlayer gains full hand pools on the first combat tick and a spent pool stays spent
ok 123 - createPlayer gains full hand pools on the first combat tick and a spent pool stays spent
  ---
  duration_ms: 4.434167
  type: 'test'
  ...
# (node:37627) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: loadout capacities: each suit accepts exactly 3/5/4 held items and rejects one more
ok 124 - loadout capacities: each suit accepts exactly 3/5/4 held items and rejects one more
  ---
  duration_ms: 0.507084
  type: 'test'
  ...
# Subtest: loadout legality: mortar, shield, duplicates and the default presets
ok 125 - loadout legality: mortar, shield, duplicates and the default presets
  ---
  duration_ms: 0.167791
  type: 'test'
  ...
# Subtest: ammo pools exist only for equipped items and match suit capacities
ok 126 - ammo pools exist only for equipped items and match suit capacities
  ---
  duration_ms: 0.360458
  type: 'test'
  ...
# (node:37628) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: mine arms only after 120 continuous resting ticks
ok 127 - mine arms only after 120 continuous resting ticks
  ---
  duration_ms: 11.97225
  type: 'test'
  ...
# Subtest: a bump resets settling
ok 128 - a bump resets settling
  ---
  duration_ms: 37.812583
  type: 'test'
  ...
# Subtest: unsettled mine fizzles at 10 s without blast
ok 129 - unsettled mine fizzles at 10 s without blast
  ---
  duration_ms: 126.251083
  type: 'test'
  ...
# Subtest: crowded mine fizzles
ok 130 - crowded mine fizzles
  ---
  duration_ms: 2.503875
  type: 'test'
  ...
# Subtest: hostile within 2.5 m triggers; owner and friend do not
ok 131 - hostile within 2.5 m triggers; owner and friend do not
  ---
  duration_ms: 21.373417
  type: 'test'
  ...
# Subtest: trigger needs line of sight
ok 132 - trigger needs line of sight
  ---
  duration_ms: 4.389583
  type: 'test'
  ...
# Subtest: fast hostile cannot skip the trigger
ok 133 - fast hostile cannot skip the trigger
  ---
  duration_ms: 2.107333
  type: 'test'
  ...
# Subtest: invalid toss consumes nothing
ok 134 - invalid toss consumes nothing
  ---
  duration_ms: 1.480458
  type: 'test'
  ...
# Subtest: same-team non-owner cannot damage a teammate mine
ok 135 - same-team non-owner cannot damage a teammate mine
  ---
  duration_ms: 1.476875
  type: 'test'
  ...
# (node:37629) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: packs: catalogue lists eleven packs and excludes repair
ok 136 - packs: catalogue lists eleven packs and excludes repair
  ---
  duration_ms: 1.538042
  type: 'test'
  ...
# Subtest: packs: legal packs per suit with empty registry
ok 137 - packs: legal packs per suit with empty registry
  ---
  duration_ms: 0.441125
  type: 'test'
  ...
# Subtest: packs: energy pack recharge equals current traversal
ok 138 - packs: energy pack recharge equals current traversal
  ---
  duration_ms: 21.17625
  type: 'test'
  ...
# Subtest: packs: shield behaviour unchanged after move
ok 139 - packs: shield behaviour unchanged after move
  ---
  duration_ms: 0.643083
  type: 'test'
  ...
# Subtest: packs: Q on energy pack is a no-op
ok 140 - packs: Q on energy pack is a no-op
  ---
  duration_ms: 0.288125
  type: 'test'
  ...
# Subtest: packs: pack change keeps lockout
ok 141 - packs: pack change keeps lockout
  ---
  duration_ms: 0.17225
  type: 'test'
  ...
# Subtest: packs: unavailable pack rejected by validateLoadout
ok 142 - packs: unavailable pack rejected by validateLoadout
  ---
  duration_ms: 0.525417
  type: 'test'
  ...
# Subtest: packs: none is illegal in presets
ok 143 - packs: none is illegal in presets
  ---
  duration_ms: 0.07875
  type: 'test'
  ...
# Subtest: veil: hidden until sensors exist
ok 144 - veil: hidden until sensors exist
  ---
  duration_ms: 0.399584
  type: 'test'
  ...
# Subtest: veil: heavy cannot equip
ok 145 - veil: heavy cannot equip
  ---
  duration_ms: 0.341958
  type: 'test'
  ...
# Subtest: veil: activation needs energy
ok 146 - veil: activation needs energy
  ---
  duration_ms: 0.40575
  type: 'test'
  ...
# Subtest: veil: idle net recharge
ok 147 - veil: idle net recharge
  ---
  duration_ms: 4.122
  type: 'test'
  ...
# Subtest: veil: shares the ledger with jets
ok 148 - veil: shares the ledger with jets
  ---
  duration_ms: 5.631708
  type: 'test'
  ...
# Subtest: veil: no reactivation while locked
ok 149 - veil: no reactivation while locked
  ---
  duration_ms: 5.766625
  type: 'test'
  ...
# Subtest: veil: field membership
ok 150 - veil: field membership
  ---
  duration_ms: 0.328708
  type: 'test'
  ...
# Subtest: veil: field absent on depletion tick
ok 151 - veil: field absent on depletion tick
  ---
  duration_ms: 5.941333
  type: 'test'
  ...
# Subtest: veil: refit and death
ok 152 - veil: refit and death
  ---
  duration_ms: 0.972708
  type: 'test'
  ...
# (node:37630) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: mesh triangles and collision samples agree at barycentric interior points
ok 153 - mesh triangles and collision samples agree at barycentric interior points
  ---
  duration_ms: 14.787958
  type: 'test'
  ...
# Subtest: flat skiing creates no motion without input and dissipates existing motion slowly
ok 154 - flat skiing creates no motion without input and dissipates existing motion slowly
  ---
  duration_ms: 6.449125
  type: 'test'
  ...
# Subtest: downhill skiing accelerates with jets off, without a ski-button boost
ok 155 - downhill skiing accelerates with jets off, without a ski-button boost
  ---
  duration_ms: 3.575625
  type: 'test'
  ...
# Subtest: releasing ski while grounded stops high-speed travel immediately without input
ok 156 - releasing ski while grounded stops high-speed travel immediately without input
  ---
  duration_ms: 2.126875
  type: 'test'
  ...
# Subtest: grounded ski-to-walk obeys a new direction and suit speed without residual lateral drift
ok 157 - grounded ski-to-walk obeys a new direction and suit speed without residual lateral drift
  ---
  duration_ms: 0.566584
  type: 'test'
  ...
# Subtest: grounded walking preserves analog magnitude and has no diagonal speed bonus
ok 158 - grounded walking preserves analog magnitude and has no diagonal speed bonus
  ---
  duration_ms: 0.403291
  type: 'test'
  ...
# Subtest: releasing ski holds the boots still on an inclined surface
ok 159 - releasing ski holds the boots still on an inclined surface
  ---
  duration_ms: 4.671209
  type: 'test'
  ...
# Subtest: high-speed landing applies walking control on the contact substep
ok 160 - high-speed landing applies walking control on the contact substep
  ---
  duration_ms: 0.159458
  type: 'test'
  ...
# Subtest: releasing ski in flight preserves momentum until genuine ground contact
ok 161 - releasing ski in flight preserves momentum until genuine ground contact
  ---
  duration_ms: 2.006292
  type: 'test'
  ...
# Subtest: walking can jump with ski released and keeps its takeoff momentum
ok 162 - walking can jump with ski released and keeps its takeoff momentum
  ---
  duration_ms: 0.655
  type: 'test'
  ...
# Subtest: all armour presets can lift off and exhibit distinct lateral thrust
ok 163 - all armour presets can lift off and exhibit distinct lateral thrust
  ---
  duration_ms: 1.738917
  type: 'test'
  ...
# Subtest: empty held jets stay empty; releasing allows bounded recharge
ok 164 - empty held jets stay empty; releasing allows bounded recharge
  ---
  duration_ms: 5.935125
  type: 'test'
  ...
# Subtest: jump separates from ground and is not snapped down during ascent
ok 165 - jump separates from ground and is not snapped down during ascent
  ---
  duration_ms: 0.1865
  type: 'test'
  ...
# Subtest: airborne momentum persists, and axes have correct camera yaw and no diagonal bonus
ok 166 - airborne momentum persists, and axes have correct camera yaw and no diagonal bonus
  ---
  duration_ms: 0.498042
  type: 'test'
  ...
# Subtest: render cadence does not alter a fixed-step simulation
ok 167 - render cadence does not alter a fixed-step simulation
  ---
  duration_ms: 2.115209
  type: 'test'
  ...
# Subtest: high-speed and varied-input trajectories stay finite and above terrain
ok 168 - high-speed and varied-input trajectories stay finite and above terrain
  ---
  duration_ms: 4.900375
  type: 'test'
  ...
# Subtest: blast-free movement is numerically identical to the pre-combat controller
ok 169 - blast-free movement is numerically identical to the pre-combat controller
  ---
  duration_ms: 43.011625
  type: 'test'
  ...
# Subtest: invalid state recovers to a safe spawn without throwing
ok 170 - invalid state recovers to a safe spawn without throwing
  ---
  duration_ms: 0.130709
  type: 'test'
  ...
# (node:37631) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: pickups: patch heals 25 over one second
ok 171 - pickups: patch heals 25 over one second
  ---
  duration_ms: 30.994542
  type: 'test'
  ...
# Subtest: pickups: full health does not collect
ok 172 - pickups: full health does not collect
  ---
  duration_ms: 0.383792
  type: 'test'
  ...
# Subtest: pickups: damage cancels patch heal
ok 173 - pickups: damage cancels patch heal
  ---
  duration_ms: 15.652625
  type: 'test'
  ...
# Subtest: pickups: patch and medkit stack but never overheal
ok 174 - pickups: patch and medkit stack but never overheal
  ---
  duration_ms: 2.947125
  type: 'test'
  ...
# Subtest: pickups: crate grants half capacity
ok 175 - pickups: crate grants half capacity
  ---
  duration_ms: 0.795959
  type: 'test'
  ...
# Subtest: pickups: crate ignored when full
ok 176 - pickups: crate ignored when full
  ---
  duration_ms: 0.374292
  type: 'test'
  ...
# Subtest: pickups: respawn timing
ok 177 - pickups: respawn timing
  ---
  duration_ms: 93.317625
  type: 'test'
  ...
# Subtest: pickups: swept contact
ok 178 - pickups: swept contact
  ---
  duration_ms: 0.521417
  type: 'test'
  ...
# Subtest: pickups: restart resets
ok 179 - pickups: restart resets
  ---
  duration_ms: 0.424958
  type: 'test'
  ...
# Subtest: pickups: layout clear of solids and staging
ok 180 - pickups: layout clear of solids and staging
  ---
  duration_ms: 0.929459
  type: 'test'
  ...
# (node:37632) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: terminal LOS: inside the service volume with a clear view is eligible; a solid between eye and terminal face denies with the LOS reason
ok 181 - terminal LOS: inside the service volume with a clear view is eligible; a solid between eye and terminal face denies with the LOS reason
  ---
  duration_ms: 7.363708
  type: 'test'
  ...
# Subtest: denial reasons: overflight, over speed limit, enemy-owned, within 3 s of damage, and busy each deny with their own reason code and grant nothing
ok 182 - denial reasons: overflight, over speed limit, enemy-owned, within 3 s of damage, and busy each deny with their own reason code and grant nothing
  ---
  duration_ms: 41.564834
  type: 'test'
  ...
# Subtest: HP service rate: 20/30/40 HP/s by suit over 1 s, never above max, nothing granted on entry or exit ticks beyond the rate
ok 183 - HP service rate: 20/30/40 HP/s by suit over 1 s, never above max, nothing granted on entry or exit ticks beyond the rate
  ---
  duration_ms: 54.094042
  type: 'test'
  ...
# Subtest: ammo and medkit service: pools refill to capacity at the specified rate and stop; a used medkit is restored after 1 s of service
ok 184 - ammo and medkit service: pools refill to capacity at the specified rate and stop; a used medkit is restored after 1 s of service
  ---
  duration_ms: 12.215083
  type: 'test'
  ...
# Subtest: refit commit timing: commits on exactly the 42nd consecutive valid tick at 30/60/144 Hz stepping; a render frame with zero ticks neither loses nor duplicates the request
ok 185 - refit commit timing: commits on exactly the 42nd consecutive valid tick at 30/60/144 Hz stepping; a render frame with zero ticks neither loses nor duplicates the request
  ---
  duration_ms: 8.993333
  type: 'test'
  ...
# Subtest: refit cancellation: damage, death, leaving the volume, or station destruction on the completion tick leaves suit, slots, ammo, HP and energy untouched
ok 186 - refit cancellation: damage, death, leaving the volume, or station destruction on the completion tick leaves suit, slots, ammo, HP and energy untouched
  ---
  duration_ms: 8.457167
  type: 'test'
  ...
# Subtest: refit preserves the run: position, velocity, carried flag, elapsed time and score are identical before and after a successful mid-run refit; capture still happens exactly once afterwards
ok 187 - refit preserves the run: position, velocity, carried flag, elapsed time and score are identical before and after a successful mid-run refit; capture still happens exactly once afterwards
  ---
  duration_ms: 3.822042
  type: 'test'
  ...
# Subtest: refit creates nothing: repeated refits, re-applying the equipped preset, and swapping to and from a preset never increase HP, energy, ammunition or medkits and never clear a weapon cooldown
ok 188 - refit creates nothing: repeated refits, re-applying the equipped preset, and swapping to and from a preset never increase HP, energy, ammunition or medkits and never clear a weapon cooldown
  ---
  duration_ms: 11.580917
  type: 'test'
  ...
# Subtest: refit rejection: an illegal preset and an obstructed new capsule both reject and preserve all live equipment
ok 189 - refit rejection: an illegal preset and an obstructed new capsule both reject and preserve all live equipment
  ---
  duration_ms: 3.874166
  type: 'test'
  ...
# Subtest: absolute HP on refit: a medium at 78 HP refitting to heavy has 78 HP of 200; a heavy at 180 refitting to light has 100
ok 190 - absolute HP on refit: a medium at 78 HP refitting to heavy has 78 HP of 200; a heavy at 180 refitting to light has 100
  ---
  duration_ms: 3.762416
  type: 'test'
  ...
# Subtest: automatic mode: off by default; when on, one attempt per visit, waits for validity, uses the same validation
ok 191 - automatic mode: off by default; when on, one attempt per visit, waits for validity, uses the same validation
  ---
  duration_ms: 22.487834
  type: 'test'
  ...
# Subtest: station destruction and wreck: hostile damage to 0 emits exactly one destruction event; the wreck stays solid and gives no service
ok 192 - station destruction and wreck: hostile damage to 0 emits exactly one destruction event; the wreck stays solid and gives no service
  ---
  duration_ms: 2.432333
  type: 'test'
  ...
# Subtest: repair and hysteresis: repairing a wreck to 150 HP re-enables it; damage to 149 keeps it functional; repair never exceeds 600
ok 193 - repair and hysteresis: repairing a wreck to 150 HP re-enables it; damage to 149 keeps it functional; repair never exceeds 600
  ---
  duration_ms: 0.329125
  type: 'test'
  ...
# Subtest: same-tick claim: two actors entering on the same tick yield one deterministic claimant and one busy; cancelling releases the claim
ok 194 - same-tick claim: two actors entering on the same tick yield one deterministic claimant and one busy; cancelling releases the claim
  ---
  duration_ms: 0.7185
  type: 'test'
  ...
# Subtest: repair drill: starts medium beside a disabled station, records no flag time, and completes when the station is re-enabled
ok 195 - repair drill: starts medium beside a disabled station, records no flag time, and completes when the station is re-enabled
  ---
  duration_ms: 33.483125
  type: 'test'
  ...
# Subtest: spawn start: initial home-bay preparation keeps phase 'ready'; leaving the staging union starts the clock exactly once
ok 196 - spawn start: initial home-bay preparation keeps phase 'ready'; leaving the staging union starts the clock exactly once
  ---
  duration_ms: 0.686541
  type: 'test'
  ...
# Subtest: render cadence: 30/60/144 Hz with a scripted visit, refit, repair and service gives identical results
ok 197 - render cadence: 30/60/144 Hz with a scripted visit, refit, repair and service gives identical results
  ---
  duration_ms: 11.192125
  type: 'test'
  ...
# (node:37633) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: repair tool rules: energy is spent only on a damaged friendly structure in range with LOS
ok 198 - repair tool rules: energy is spent only on a damaged friendly structure in range with LOS
  ---
  duration_ms: 5.402542
  type: 'test'
  ...
# Subtest: medical tool rules: a second friendly actor is healed, never self, a wall, a corpse, or past maximum
ok 199 - medical tool rules: a second friendly actor is healed, never self, a wall, a corpse, or past maximum
  ---
  duration_ms: 4.203292
  type: 'test'
  ...
# (node:37634) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: event ids are stable, unique and assigned once
ok 200 - event ids are stable, unique and assigned once
  ---
  duration_ms: 17.0325
  type: 'test'
  ...
# Subtest: two same-type events in one tick get distinct ids
ok 201 - two same-type events in one tick get distinct ids
  ---
  duration_ms: 0.709167
  type: 'test'
  ...
# Subtest: ingesting the same batch twice yields no second cue
ok 202 - ingesting the same batch twice yields no second cue
  ---
  duration_ms: 1.054375
  type: 'test'
  ...
# Subtest: multiple ticks in one frame are consumed in order
ok 203 - multiple ticks in one frame are consumed in order
  ---
  duration_ms: 1.074833
  type: 'test'
  ...
# Subtest: a render frame with zero ticks mints no events
ok 204 - a render frame with zero ticks mints no events
  ---
  duration_ms: 1.707917
  type: 'test'
  ...
# Subtest: restart with reused tick numbers does not collide or resurrect events
ok 205 - restart with reused tick numbers does not collide or resurrect events
  ---
  duration_ms: 0.764833
  type: 'test'
  ...
# Subtest: target destruction is emitted once for the real transition
ok 206 - target destruction is emitted once for the real transition
  ---
  duration_ms: 38.012292
  type: 'test'
  ...
# Subtest: the event queue keeps only the newest events up to its bound
ok 207 - the event queue keeps only the newest events up to its bound
  ---
  duration_ms: 6.089958
  type: 'test'
  ...
# (node:37635) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: adapter and event ingestion do not mutate a real run
ok 208 - adapter and event ingestion do not mutate a real run
  ---
  duration_ms: 52.137459
  type: 'test'
  ...
# Subtest: depart, pickup and complete set objective and carrier state
ok 209 - depart, pickup and complete set objective and carrier state
  ---
  duration_ms: 1.002209
  type: 'test'
  ...
# Subtest: lethal failure clears carrier and instruction immediately
ok 210 - lethal failure clears carrier and instruction immediately
  ---
  duration_ms: 2.080958
  type: 'test'
  ...
# Subtest: fractional positive hp is not dead or zero
ok 211 - fractional positive hp is not dead or zero
  ---
  duration_ms: 0.160417
  type: 'test'
  ...
# Subtest: unknown values stay unknown
ok 212 - unknown values stay unknown
  ---
  duration_ms: 0.158958
  type: 'test'
  ...
# Subtest: equipment view matches each default loadout
ok 213 - equipment view matches each default loadout
  ---
  duration_ms: 0.320875
  type: 'test'
  ...
# Subtest: repair and medical report selection, energy funding and rejection
ok 214 - repair and medical report selection, energy funding and rejection
  ---
  duration_ms: 1.181167
  type: 'test'
  ...
# Subtest: held jet at empty energy does not report thrust
ok 215 - held jet at empty energy does not report thrust
  ---
  duration_ms: 0.25175
  type: 'test'
  ...
# Subtest: online, roster, chat and station presentation stay disabled
ok 216 - online, roster, chat and station presentation stay disabled
  ---
  duration_ms: 0.248791
  type: 'test'
  ...
# (node:37636) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: slot selection: keys 1-5 select filled slots and never change suit, position, HP, energy or ammo
ok 217 - slot selection: keys 1-5 select filled slots and never change suit, position, HP, energy or ammo
  ---
  duration_ms: 8.888334
  type: 'test'
  ...
# Subtest: switching cannot bypass cadence: cooldown and shot index persist across holster
ok 218 - switching cannot bypass cadence: cooldown and shot index persist across holster
  ---
  duration_ms: 34.332333
  type: 'test'
  ...
# Subtest: chaingun spin-up: no round before 0.30 s and then one round every 12 ticks
ok 219 - chaingun spin-up: no round before 0.30 s and then one round every 12 ticks
  ---
  duration_ms: 3.382708
  type: 'test'
  ...
# Subtest: chaingun spread determinism: indices 0..31 match the section 6 formula and repeat every 16
ok 220 - chaingun spread determinism: indices 0..31 match the section 6 formula and repeat every 16
  ---
  duration_ms: 0.688458
  type: 'test'
  ...
# Subtest: chaingun no tunnelling: a 425 m/s round cannot pass through a target or terrain
ok 221 - chaingun no tunnelling: a 425 m/s round cannot pass through a target or terrain
  ---
  duration_ms: 0.682792
  type: 'test'
  ...
# Subtest: chaingun inheritance: round velocity is aim direction times 425 plus shooter velocity
ok 222 - chaingun inheritance: round velocity is aim direction times 425 plus shooter velocity
  ---
  duration_ms: 0.334625
  type: 'test'
  ...
# Subtest: grenade pre-arm bounce uses the section 6 velocity and deals no damage
ok 223 - grenade pre-arm bounce uses the section 6 velocity and deals no damage
  ---
  duration_ms: 0.5025
  type: 'test'
  ...
# Subtest: grenade post-arm detonation: the first collision at or after 1.0 s detonates once
ok 224 - grenade post-arm detonation: the first collision at or after 1.0 s detonates once
  ---
  duration_ms: 0.57625
  type: 'test'
  ...
# Subtest: mortar timing and size: arms at 2.0 s with a 20 m 160 HP blast
ok 225 - mortar timing and size: arms at 2.0 s with a 20 m 160 HP blast
  ---
  duration_ms: 5.472375
  type: 'test'
  ...
# Subtest: resting arm: a shell at rest detonates on the tick its arming time arrives
ok 226 - resting arm: a shell at rest detonates on the tick its arming time arrives
  ---
  duration_ms: 0.565834
  type: 'test'
  ...
# Subtest: lifetime detonation: an airborne shell detonates once at 10 s
ok 227 - lifetime detonation: an airborne shell detonates once at 10 s
  ---
  duration_ms: 0.231667
  type: 'test'
  ...
# Subtest: grenade jump and mortar jump: self-blast damage and impulse follow suit mass
ok 228 - grenade jump and mortar jump: self-blast damage and impulse follow suit mass
  ---
  duration_ms: 0.648875
  type: 'test'
  ...
# Subtest: owner grace: a young shell misses its owner but its blast still hurts
ok 229 - owner grace: a young shell misses its owner but its blast still hurts
  ---
  duration_ms: 0.524625
  type: 'test'
  ...
# Subtest: nominal range: 45-degree grenade and mortar land within 2% of the flat-ground figures
ok 230 - nominal range: 45-degree grenade and mortar land within 2% of the flat-ground figures
  ---
  duration_ms: 34.550916
  type: 'test'
  ...
# Subtest: shield diversion: hostile damage spends energy first and overflow reaches HP
ok 231 - shield diversion: hostile damage spends energy first and overflow reaches HP
  ---
  duration_ms: 0.2665
  type: 'test'
  ...
# Subtest: shield upkeep contention: shield and jets share one pool and do not oscillate at empty
ok 232 - shield upkeep contention: shield and jets share one pool and do not oscillate at empty
  ---
  duration_ms: 6.258333
  type: 'test'
  ...
# Subtest: shield self-blast bypass and lockout: own blast ignores shield and depletion locks reactivation
ok 233 - shield self-blast bypass and lockout: own blast ignores shield and depletion locks reactivation
  ---
  duration_ms: 2.493167
  type: 'test'
  ...
# Subtest: shield legality: a light suit cannot toggle the shield
ok 234 - shield legality: a light suit cannot toggle the shield
  ---
  duration_ms: 0.160333
  type: 'test'
  ...
# Subtest: repair and medical fire with no target spends nothing
ok 235 - repair and medical fire with no target spends nothing
  ---
  duration_ms: 1.046083
  type: 'test'
  ...
# Subtest: render cadence: 30/60/144 Hz with all four weapons and shield match
ok 236 - render cadence: 30/60/144 Hz with all four weapons and shield match
  ---
  duration_ms: 33.53775
  type: 'test'
  ...
1..236
# tests 236
# suites 0
# pass 236
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 692.142375

```
