# PEON_REPORT

## What changed

Player notices now come from `public/ui/reasons.js`. Every rejection and notice reason code emitted in `public/combat.js`, `throwables.js`, `targeting.js`, `packs.js`, `pickups.js`, `stations.js`, `loadouts.js`, and `game.js` has a sentence-case message. An unknown code is split on underscores and colons and capitalised. A code that starts with `unavailable_pack:` reads as "<Pack name> is not available". An empty id reads as "That pack is not available".

`equipmentNoticeText` uses that message and keeps the existing "Item: phrase." line. Pressing M inside the throw lock now shows "Mine: not ready yet." `shotRefusalText` supplies the shot notice. `cooldown` and `equipping` return an empty string, so a held trigger still does not toast on every frame. Combat keeps its rejection interval. A development-loadout notice is rewritten only when the raw code, including a colon code, is still inside the sentence.

The speed readout at rest on the east slope of the home pad now says ON FOOT. `motionLabel` in `public/ui/state.js` is the same predicate the HUD already used, and `main.js` calls it. The grounded flag is set at the end of `integrate` when speed is at or below the separation limit (0.02 m/s) and the feet are still inside the contact band. Position and velocity are unchanged. `public/collision.js` is unchanged. `public/standalone.html` was regenerated with `npm run export -- public/standalone.html`.

## Why

Raw codes were reaching the notice line. The old equipment map covered eight phrases and printed every other `reason` as stored, so the lock notice was "Mine: not_ready."

The airborne readout was the grounded flag. After a 9 s walk east from the home spawn and 1 s with the stick released, the feet sit on the terrain skin and the velocity is zero. The end-of-step snap requires `p.y <= heightAt + SKIN` (0.035 m). This stop leaves the feet 3.09e-7 m above that floor, so the snap does not run, and the line above the snap had already set `grounded` to false. At the start of the same step the contact band still treats the boots as supported (`p.y - heightAt <= SKIN + 0.025` and separation at or below 0.02 m/s). Walking cancels slope gravity and zeroes the velocity, so the body never falls that fraction. `supportUnder` is null here: this is the heightfield blend east of the apron, not a solid deck. The HUD printed the flag, which produced "0 KM/H · AIRBORNE".

The rest gate uses the separation-speed limit so a moving miss keeps the recorded jump timing. The blast-free golden trajectories still match to 1e-9. No gameplay number was changed.

## Finding 2 evidence

Same path as `tests/grounded-at-rest.test.mjs`: `createPlayer('light')` at the home spawn, `stepSimulation`, yaw `HOME_FACING`, forward held for `Math.round(9 / FIXED_DT)` ticks, then released for `Math.round(1 / FIXED_DT)` ticks. Fire, ski, jet, and jump are off.

```
{
  "spawn": {
    "x": -929.7,
    "y": 55.035,
    "z": 0,
    "grounded": true
  },
  "apronEdge": -881,
  "afterWalk": {
    "x": -830.7160413472216,
    "y": 54.37681964801001,
    "z": 0.000022255634714077208,
    "grounded": false,
    "speed": 10.999999999999998
  },
  "rest": {
    "x": -830.7160413472216,
    "y": 54.37681964801001,
    "z": 0.000022255634714077208,
    "heightAt": 54.34181933845325,
    "aboveHeight": 0.035000309556764364,
    "aboveSkin": 3.0955676436073e-7,
    "support": null,
    "grounded": true,
    "velocity": {
      "x": -1.734723475976807e-18,
      "y": 0,
      "z": -2.710505431213761e-20
    },
    "speedKmh": 6.245766796645804e-18,
    "label": "ON FOOT"
  }
}
```

After the walk the boots are still at full walk speed, so the rest gate does not mark them grounded. After the stop the position is the same, the gap above the skin is 3.09e-7 m, support is null, speed is 0 km/h, `grounded` is true, and the HUD label is ON FOOT.

## Code-to-message table

`reasonText` returns these sentences with no trailing period. Shot notices add the period. Equipment notices lowercase the first letter after the item name. `cooldown` and `equipping` are mapped and are silent on the shot notice.

| Code | Message |
| --- | --- |
| `absent` | No development loadout |
| `active` | Already in use |
| `activity` | Finish the current action |
| `already_equipped` | Already equipped |
| `ammo` | No ammunition |
| `blocked` | Blocked |
| `bounds` | Left the field |
| `busy` | Station is busy |
| `busy_throwing` | Finish the throw first |
| `cap` | Too many shots in the air |
| `cleared` | Throw cleared |
| `contact` | Hit something |
| `contested` | Station is contested |
| `cooldown` | Cooling down |
| `crowded` | Too crowded |
| `damage` | Interrupted by damage |
| `damage_recovery` | Still recovering from damage |
| `dead` | Suit is down |
| `death` | Suit is down |
| `depleted` | Depleted |
| `deployed` | Deployed |
| `destroyed` | Station is destroyed |
| `duplicate` | Duplicate item |
| `empty` | None left |
| `empty_slot` | That slot is empty |
| `enemy_station` | That station is hostile |
| `energy` | Not enough energy |
| `equipping` | Still equipping |
| `fire` | Interrupted by fire |
| `firing` | Not while firing |
| `frozen` | Exercise is frozen |
| `full` | Already full |
| `illegal_item` | That item is not allowed |
| `illegal_pack` | That pack is not allowed |
| `illegal_pack:none` | A pack is required |
| `illegal_preset` | That loadout is not allowed |
| `illegal_slot` | That slot is not available |
| `insufficient_energy` | Not enough suit energy |
| `invalid` | That choice is not allowed |
| `item_requires_energy_pack` | That item needs an energy pack |
| `item_requires_light` | That item needs the light suit |
| `lifetime` | Expired |
| `los` | No line of sight to the terminal |
| `lost_target` | Target lost |
| `manual` | Switched |
| `medkit_limit` | Illegal medkit count |
| `mortar_requires_heavy` | The mortar needs the heavy suit |
| `no_ammo` | No ammunition |
| `no_surface` | No surface in reach for a beacon |
| `no_target` | No target in sight |
| `none_carried` | None carried |
| `not_implemented` | That tool is not available yet |
| `not_ready` | Not ready yet |
| `obstructed` | The bay is blocked |
| `out_of_range` | Out of range |
| `outside` | Too far from the station |
| `over_capacity` | Too many items for this suit |
| `overflight` | Too high above the bay |
| `owner_cap` | You are carrying the limit |
| `pack_required` | That weapon needs its pack |
| `passive` | That pack has no switch |
| `passive_pack` | That pack has no switch |
| `pause` | Paused |
| `paused` | Station is paused |
| `preset_changed` | Loadout changed |
| `projectile_cap` | Too many shots in the air |
| `refit` | Interrupted by a refit |
| `refit_cooldown` | Refit is cooling down |
| `release` | Released |
| `released` | Released |
| `reset` | Stopped |
| `self` | Cannot target yourself |
| `shield_energy` | Not enough suit energy |
| `shield_illegal` | Shield needs a medium or heavy suit |
| `shield_lockout` | Shield is locked |
| `shield_requires_medium_or_heavy` | Shield needs a medium or heavy suit |
| `speed` | Moving too fast |
| `switch` | Switched away |
| `switched` | Switched away |
| `target_dead` | Target is down |
| `too_steep` | Surface too steep |
| `unavailable` | Not available |
| `unavailable_pack:<id>` | <Pack name> is not available |
| `unknown_item` | Unknown item |
| `unknown_pack` | Unknown pack |
| `unknown_suit` | Unknown suit |
| `unsettled` | Mine did not settle |
| `veil_energy` | Not enough suit energy |
| `veil_lockout` | Veil is locked |
| `world_cap` | The field is full |
| `world_exit` | Left the field |
| `wrong_target` | Not a valid target |
| `<unknown code>` | Words from the code, sentence case |

`unavailable_pack:sentry` is "Sentry is not available". `unavailable_pack:` is "That pack is not available". `totally_unknown_reason` is "Totally unknown reason". `zz_unknown:tail_code` is "Zz unknown tail code".

## How verified

`npm ci` (esbuild was not installed):

```
(node:25286) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)

added 2 packages, and audited 3 packages in 517ms

found 0 vulnerabilities
```

`npm run export -- public/standalone.html`:

```
> long-feud-movement-demo@0.1.0 export
> node tools/export-standalone.mjs public/standalone.html

/Users/llm/.peon/worktrees/longfeud-integration-lf-polish/public/standalone.html
```

The bundle contains "Not ready yet", "Not enough suit energy", "No surface in reach for a beacon", "That pack is not available", and "ON FOOT".

`npm test`:

```

> long-feud-movement-demo@0.1.0 test
> node --test tests/*.test.mjs

(node:26041) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
TAP version 13
# (node:26042) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: blaster shot debits 0.08 energy and spawns one bolt
ok 1 - blaster shot debits 0.08 energy and spawns one bolt
  ---
  duration_ms: 4.779167
  type: 'test'
  ...
# Subtest: blaster refuses below 0.08 without debit
ok 2 - blaster refuses below 0.08 without debit
  ---
  duration_ms: 54.608041
  type: 'test'
  ...
# Subtest: blaster at exactly 0.08 fires and leaves zero
ok 3 - blaster at exactly 0.08 fires and leaves zero
  ---
  duration_ms: 2.50725
  type: 'test'
  ...
# Subtest: held blaster repeats every 36 ticks
ok 4 - held blaster repeats every 36 ticks
  ---
  duration_ms: 35.446584
  type: 'test'
  ...
# Subtest: blaster hit deals 20 HP to a hostile and 0 to a friendly
ok 5 - blaster hit deals 20 HP to a hostile and 0 to a friendly
  ---
  duration_ms: 1.883084
  type: 'test'
  ...
# Subtest: blaster inherits half the shooter velocity
ok 6 - blaster inherits half the shooter velocity
  ---
  duration_ms: 0.261791
  type: 'test'
  ...
# Subtest: blaster bolt cannot tunnel through a 0.2 m wall at 200 m/s
ok 7 - blaster bolt cannot tunnel through a 0.2 m wall at 200 m/s
  ---
  duration_ms: 0.337792
  type: 'test'
  ...
# Subtest: blaster bolt expires after 240 ticks without damage
ok 8 - blaster bolt expires after 240 ticks without damage
  ---
  duration_ms: 33.420792
  type: 'test'
  ...
# Subtest: atomic shot is paid before jets
ok 9 - atomic shot is paid before jets
  ---
  duration_ms: 1.136375
  type: 'test'
  ...
# Subtest: blaster firing does not block recharge
ok 10 - blaster firing does not block recharge
  ---
  duration_ms: 5.901875
  type: 'test'
  ...
# (node:26044) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: lance on hostile for 1 s deals 8 HP and removes 0.40 energy
ok 11 - lance on hostile for 1 s deals 8 HP and removes 0.40 energy
  ---
  duration_ms: 83.984083
  type: 'test'
  ...
# Subtest: lance does nothing to a friendly
ok 12 - lance does nothing to a friendly
  ---
  duration_ms: 16.244708
  type: 'test'
  ...
# Subtest: lance with no target costs nothing and does not block recharge
ok 13 - lance with no target costs nothing and does not block recharge
  ---
  duration_ms: 18.115958
  type: 'test'
  ...
# Subtest: lance needs 0.03 to start
ok 14 - lance needs 0.03 to start
  ---
  duration_ms: 0.397917
  type: 'test'
  ...
# Subtest: starved lance blocks recharge and deals nothing
ok 15 - starved lance blocks recharge and deals nothing
  ---
  duration_ms: 20.50525
  type: 'test'
  ...
# Subtest: partial funding scales both effects
ok 16 - partial funding scales both effects
  ---
  duration_ms: 0.528125
  type: 'test'
  ...
# Subtest: lance stops beyond 35 m and behind cover
ok 17 - lance stops beyond 35 m and behind cover
  ---
  duration_ms: 17.713916
  type: 'test'
  ...
# Subtest: shield absorbs lance damage then disruption takes the rest
ok 18 - shield absorbs lance damage then disruption takes the rest
  ---
  duration_ms: 1.281083
  type: 'test'
  ...
# Subtest: lance cancels the target's medkit
ok 19 - lance cancels the target's medkit
  ---
  duration_ms: 0.732041
  type: 'test'
  ...
# Subtest: lance is firing for medkit and station rules
ok 20 - lance is firing for medkit and station rules
  ---
  duration_ms: 1.383292
  type: 'test'
  ...
# Subtest: switching item stops the beam with reason switched
ok 21 - switching item stops the beam with reason switched
  ---
  duration_ms: 0.868583
  type: 'test'
  ...
# Subtest: target death stops with target_dead and later same-tick lance energy is refunded
ok 22 - target death stops with target_dead and later same-tick lance energy is refunded
  ---
  duration_ms: 12.824208
  type: 'test'
  ...
# Subtest: fresh attempt resets drainBeam to idle
ok 23 - fresh attempt resets drainBeam to idle
  ---
  duration_ms: 0.5
  type: 'test'
  ...
# Subtest: practice target takes lance HP and no energy disruption
ok 24 - practice target takes lance HP and no energy disruption
  ---
  duration_ms: 0.314083
  type: 'test'
  ...
# (node:26045) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: plasma spawns full 30/40/50 per suit
ok 25 - plasma spawns full 30/40/50 per suit
  ---
  duration_ms: 1.78425
  type: 'test'
  ...
# Subtest: plasma shot spends one round and no energy
ok 26 - plasma shot spends one round and no energy
  ---
  duration_ms: 3.939959
  type: 'test'
  ...
# Subtest: empty plasma rejects with no_ammo and spawns nothing
ok 27 - empty plasma rejects with no_ammo and spawns nothing
  ---
  duration_ms: 0.366666
  type: 'test'
  ...
# Subtest: plasma direct hit deals 55 to a hostile, no velocity change
ok 28 - plasma direct hit deals 55 to a hostile, no velocity change
  ---
  duration_ms: 15.646917
  type: 'test'
  ...
# Subtest: plasma falloff at 2 m deals 27.5
ok 29 - plasma falloff at 2 m deals 27.5
  ---
  duration_ms: 4.587
  type: 'test'
  ...
# Subtest: plasma blast behind a wall deals 0
ok 30 - plasma blast behind a wall deals 0
  ---
  duration_ms: 4.102542
  type: 'test'
  ...
# Subtest: plasma at the shooter's feet costs HP but adds no impulse
ok 31 - plasma at the shooter's feet costs HP but adds no impulse
  ---
  duration_ms: 3.403
  type: 'test'
  ...
# Subtest: plasma bolt expires after 360 ticks with no blast
ok 32 - plasma bolt expires after 360 ticks with no blast
  ---
  duration_ms: 72.291458
  type: 'test'
  ...
# Subtest: plasma interval is 72 ticks
ok 33 - plasma interval is 72 ticks
  ---
  duration_ms: 41.070792
  type: 'test'
  ...
# Subtest: station refills empty plasma in 1 s of supply
ok 34 - station refills empty plasma in 1 s of supply
  ---
  duration_ms: 17.507125
  type: 'test'
  ...
# Subtest: refit adding plasma starts empty
ok 35 - refit adding plasma starts empty
  ---
  duration_ms: 6.518792
  type: 'test'
  ...
# Subtest: plasma cap rejects without spending
ok 36 - plasma cap rejects without spending
  ---
  duration_ms: 0.212042
  type: 'test'
  ...
# Subtest: plasma friendly block deals 0 and the blast still reaches the shooter
ok 37 - plasma friendly block deals 0 and the blast still reaches the shooter
  ---
  duration_ms: 1.786959
  type: 'test'
  ...
# Subtest: plasma muzzle obstruction detonates at the near face
ok 38 - plasma muzzle obstruction detonates at the near face
  ---
  duration_ms: 0.284334
  type: 'test'
  ...
# Subtest: plasma inherits 0.3 of shooter velocity
ok 39 - plasma inherits 0.3 of shooter velocity
  ---
  duration_ms: 0.153292
  type: 'test'
  ...
# Subtest: plasma and disc blasts each damage a hostile actor exactly once
ok 40 - plasma and disc blasts each damage a hostile actor exactly once
  ---
  duration_ms: 2.866292
  type: 'test'
  ...
# (node:26046) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: rifle legal only on light with energy pack
ok 41 - rifle legal only on light with energy pack
  ---
  duration_ms: 0.951459
  type: 'test'
  ...
# Subtest: rifle full charge spends 0.60 and deals 75
ok 42 - rifle full charge spends 0.60 and deals 75
  ---
  duration_ms: 7.715208
  type: 'test'
  ...
# Subtest: rifle partial charge is linear
ok 43 - rifle partial charge is linear
  ---
  duration_ms: 4.525125
  type: 'test'
  ...
# Subtest: rifle refuses below 0.20
ok 44 - rifle refuses below 0.20
  ---
  duration_ms: 0.604625
  type: 'test'
  ...
# Subtest: rifle stops at the first solid
ok 45 - rifle stops at the first solid
  ---
  duration_ms: 3.570125
  type: 'test'
  ...
# Subtest: rifle range is 500 m
ok 46 - rifle range is 500 m
  ---
  duration_ms: 4.183
  type: 'test'
  ...
# Subtest: rifle is semi-automatic
ok 47 - rifle is semi-automatic
  ---
  duration_ms: 27.988333
  type: 'test'
  ...
# Subtest: rifle press inside the interval does nothing and is not queued
ok 48 - rifle press inside the interval does nothing and is not queued
  ---
  duration_ms: 9.818625
  type: 'test'
  ...
# Subtest: friendly blocks rifle and takes 0
ok 49 - friendly blocks rifle and takes 0
  ---
  duration_ms: 4.54775
  type: 'test'
  ...
# Subtest: shield absorbs rifle damage
ok 50 - shield absorbs rifle damage
  ---
  duration_ms: 3.165083
  type: 'test'
  ...
# Subtest: firePressed survives a zero-tick frame and is consumed once
ok 51 - firePressed survives a zero-tick frame and is consumed once
  ---
  duration_ms: 0.282041
  type: 'test'
  ...
# (node:26047) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: ski sound requires ground contact and held ski; wind remains audible in flight
ok 52 - ski sound requires ground contact and held ski; wind remains audible in flight
  ---
  duration_ms: 0.427625
  type: 'test'
  ...
# Subtest: ground contact mix follows tangent speed, while vertical falling contributes to wind
ok 53 - ground contact mix follows tangent speed, while vertical falling contributes to wind
  ---
  duration_ms: 0.069125
  type: 'test'
  ...
# Subtest: jet audio follows actual thrust, independent of speed or stored energy
ok 54 - jet audio follows actual thrust, independent of speed or stored energy
  ---
  duration_ms: 0.090708
  type: 'test'
  ...
# Subtest: paused state is silent and movement layers remain bounded at exceptional speeds
ok 55 - paused state is silent and movement layers remain bounded at exceptional speeds
  ---
  duration_ms: 1.537875
  type: 'test'
  ...
# Subtest: landing responds to incoming normal velocity and ignores tangential travel
ok 56 - landing responds to incoming normal velocity and ignores tangential travel
  ---
  duration_ms: 0.218417
  type: 'test'
  ...
# backdrop-stats {"triangles":42640,"drawCalls":5,"budget":60000,"skyTriangles":2208,"ridgeTriangles":38320,"shellTriangles":1804,"structureTriangles":128,"lightTriangles":180,"quietWorksTriangles":2064,"minorWorksTriangles":48,"seamVertices":1056,"seamGapMetres":0,"nearJoinDegrees":1.3333726843647355,"perimeterClearanceMetres":0,"worksClearanceMetres":338,"sunDirection":{"x":-0.764655042137058,"y":0.5000000275529867,"z":-0.4065742724046698},"quietBounds":{"minX":2416,"maxX":2860,"minY":134.0601291304121,"maxY":861.9532470703125,"minZ":-750,"maxZ":778},"minorBounds":{"minX":-2648,"maxX":-2386,"minY":142.77085230324533,"maxY":344.7708435058594,"minZ":-420,"maxZ":-60}}
# (node:26048) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: backdrop recipe builds the same geometry twice and stays in budget
ok 57 - backdrop recipe builds the same geometry twice and stays in budget
  ---
  duration_ms: 97.099083
  type: 'test'
  ...
# Subtest: ridge, shell, structure and lights stay outside the terrain square
ok 58 - ridge, shell, structure and lights stay outside the terrain square
  ---
  duration_ms: 14.98375
  type: 'test'
  ...
# Subtest: the near ridge sits on the terrain perimeter with a flat join
ok 59 - the near ridge sits on the terrain perimeter with a flat join
  ---
  duration_ms: 16.475292
  type: 'test'
  ...
# Subtest: the east slope faces the valley and solid parts keep outward normals
ok 60 - the east slope faces the valley and solid parts keep outward normals
  ---
  duration_ms: 11.36225
  type: 'test'
  ...
# Subtest: from the valley the far crest clears the middle crest, which clears the near crest
ok 61 - from the valley the far crest clears the middle crest, which clears the near crest
  ---
  duration_ms: 25.047375
  type: 'test'
  ...
# Subtest: the sky shader follows the recipe and does not use scene fog
ok 62 - the sky shader follows the recipe and does not use scene fog
  ---
  duration_ms: 24.726333
  type: 'test'
  ...
# Subtest: world art keeps the lights and fog and no longer builds the placeholder ridge
ok 63 - world art keeps the lights and fog and no longer builds the placeholder ridge
  ---
  duration_ms: 9.60675
  type: 'test'
  ...
# (node:26049) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: level launcher solutions match the closed form
ok 64 - level launcher solutions match the closed form
  ---
  duration_ms: 0.858458
  type: 'test'
  ...
# Subtest: beyond nominal range is out_of_range
ok 65 - beyond nominal range is out_of_range
  ---
  duration_ms: 1.755042
  type: 'test'
  ...
# Subtest: inherited velocity is honoured
ok 66 - inherited velocity is honoured
  ---
  duration_ms: 0.585541
  type: 'test'
  ...
# Subtest: same target gives unarmed low and clear high
ok 67 - same target gives unarmed low and clear high
  ---
  duration_ms: 91.548125
  type: 'test'
  ...
# Subtest: mortar arming boundary
ok 68 - mortar arming boundary
  ---
  duration_ms: 76.424792
  type: 'test'
  ...
# Subtest: wall gives blocked
ok 69 - wall gives blocked
  ---
  duration_ms: 27.936958
  type: 'test'
  ...
# Subtest: low ceiling blocks the high arc
ok 70 - low ceiling blocks the high arc
  ---
  duration_ms: 5.142292
  type: 'test'
  ...
# Subtest: target above and below
ok 71 - target above and below
  ---
  duration_ms: 0.3545
  type: 'test'
  ...
# Subtest: solver is deterministic
ok 72 - solver is deterministic
  ---
  duration_ms: 59.316167
  type: 'test'
  ...
# Subtest: second muzzle pass still reaches a flat target
ok 73 - second muzzle pass still reaches a flat target
  ---
  duration_ms: 18.980667
  type: 'test'
  ...
# Subtest: path trace matches the live shell first contact
ok 74 - path trace matches the live shell first contact
  ---
  duration_ms: 12.643417
  type: 'test'
  ...
# Subtest: muzzle offset matches the core eye offset
ok 75 - muzzle offset matches the core eye offset
  ---
  duration_ms: 0.064208
  type: 'test'
  ...
# Subtest: primary target prefers the smaller aim angle and the lower id
ok 76 - primary target prefers the smaller aim angle and the lower id
  ---
  duration_ms: 0.102667
  type: 'test'
  ...
# Subtest: helper recomputes every 12 ticks and at once when the target changes
ok 77 - helper recomputes every 12 ticks and at once when the target changes
  ---
  duration_ms: 86.192209
  type: 'test'
  ...
# Subtest: helper matches live launch
ok 78 - helper matches live launch
  ---
  duration_ms: 62.595
  type: 'test'
  ...
# Subtest: helper arming state matches live shell
ok 79 - helper arming state matches live shell
  ---
  duration_ms: 67.988875
  type: 'test'
  ...
# Subtest: helper reads speed, gravity, inheritance, muzzle and arming from the live config
ok 80 - helper reads speed, gravity, inheritance, muzzle and arming from the live config
  ---
  duration_ms: 48.447958
  type: 'test'
  ...
# (node:26050) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: beacon places on flat ground within 3 m
ok 81 - beacon places on flat ground within 3 m
  ---
  duration_ms: 4.037167
  type: 'test'
  ...
# Subtest: invalid placement consumes nothing
ok 82 - invalid placement consumes nothing
  ---
  duration_ms: 2.031125
  type: 'test'
  ...
# Subtest: owner cap of three deployed
ok 83 - owner cap of three deployed
  ---
  duration_ms: 1.6285
  type: 'test'
  ...
# Subtest: F prefers the station inside the service volume
ok 84 - F prefers the station inside the service volume
  ---
  duration_ms: 1.715083
  type: 'test'
  ...
# Subtest: F removes an aimed own beacon outside stations
ok 85 - F removes an aimed own beacon outside stations
  ---
  duration_ms: 0.803208
  type: 'test'
  ...
# Subtest: beacon expires at 120 s
ok 86 - beacon expires at 120 s
  ---
  duration_ms: 120.155875
  type: 'test'
  ...
# Subtest: hostile blast destroys beacon; friendly does nothing
ok 87 - hostile blast destroys beacon; friendly does nothing
  ---
  duration_ms: 18.900416
  type: 'test'
  ...
# Subtest: refit does not duplicate deployed beacons
ok 88 - refit does not duplicate deployed beacons
  ---
  duration_ms: 0.7275
  type: 'test'
  ...
# (node:26051) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: level presentation holds the honeycomb sizes and leaves the countdown rules alone
ok 89 - level presentation holds the honeycomb sizes and leaves the countdown rules alone
  ---
  duration_ms: 0.4655
  type: 'test'
  ...
# Subtest: pointy-top cells are about 6 m across and only a thin band sits on the outline
ok 90 - pointy-top cells are about 6 m across and only a thin band sits on the outline
  ---
  duration_ms: 9.59325
  type: 'test'
  ...
# Subtest: the grid is gone past 150 m, bright ahead of the player, and dissolved at the top
ok 91 - the grid is gone past 150 m, bright ahead of the player, and dissolved at the top
  ---
  duration_ms: 0.277583
  type: 'test'
  ...
# Subtest: the strip lies in the boundary plane, follows the foot, and stays local
ok 92 - the strip lies in the boundary plane, follows the foot, and stays local
  ---
  duration_ms: 2.371208
  type: 'test'
  ...
# Subtest: the foot uses the valley heightfield and the mesh is one non-solid draw
ok 93 - the foot uses the valley heightfield and the mesh is one non-solid draw
  ---
  duration_ms: 2.626875
  type: 'test'
  ...
# (node:26052) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: countdown starts when the player is outside the mission area, including high above it
ok 94 - countdown starts when the player is outside the mission area, including high above it
  ---
  duration_ms: 22.243708
  type: 'test'
  ...
# Subtest: countdown stops on re-entry, refills at one second per second, and resumes from the partial value
ok 95 - countdown stops on re-entry, refills at one second per second, and resumes from the partial value
  ---
  duration_ms: 27.016333
  type: 'test'
  ...
# Subtest: at zero the attempt is failed, the player stays put, and it waits for restart
ok 96 - at zero the attempt is failed, the player stays put, and it waits for restart
  ---
  duration_ms: 0.991666
  type: 'test'
  ...
# Subtest: a carrier leaving the mission area loses the flag at once and the phase returns to outbound
ok 97 - a carrier leaving the mission area loses the flag at once and the phase returns to outbound
  ---
  duration_ms: 0.227041
  type: 'test'
  ...
# Subtest: entering the last 20 m of terrain fails the attempt immediately
ok 98 - entering the last 20 m of terrain fails the attempt immediately
  ---
  duration_ms: 0.184208
  type: 'test'
  ...
# Subtest: a completed run stays complete outside the mission area and the player is not moved
ok 99 - a completed run stays complete outside the mission area and the player is not moved
  ---
  duration_ms: 0.080875
  type: 'test'
  ...
# building-view {"pieces":59,"drawCalls":6,"triangles":1054}
# (node:26055) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: step height is the stage value
ok 100 - step height is the stage value
  ---
  duration_ms: 0.453458
  type: 'test'
  ...
# Subtest: a suit stands on a box top
ok 101 - a suit stands on a box top
  ---
  duration_ms: 1.515625
  type: 'test'
  ...
# Subtest: wall slide keeps tangential speed within 2%
ok 102 - wall slide keeps tangential speed within 2%
  ---
  duration_ms: 0.90775
  type: 'test'
  ...
# Subtest: a ceiling stops upward motion and clamps vy <= 0
ok 103 - a ceiling stops upward motion and clamps vy <= 0
  ---
  duration_ms: 0.496167
  type: 'test'
  ...
# Subtest: a 0.45 m step is climbed and a 0.5 m step is not
ok 104 - a 0.45 m step is climbed and a 0.5 m step is not
  ---
  duration_ms: 2.932042
  type: 'test'
  ...
# Subtest: no suit tunnels a 0.8 m wall at guard speed
ok 105 - no suit tunnels a 0.8 m wall at guard speed
  ---
  duration_ms: 3.1845
  type: 'test'
  ...
# Subtest: a 12 degree ramp matches a 12 degree terrain run within 2% after 3 s
ok 106 - a 12 degree ramp matches a 12 degree terrain run within 2% after 3 s
  ---
  duration_ms: 5.496917
  type: 'test'
  ...
# Subtest: a ramp is walkable: boots gain height up the slope
ok 107 - a ramp is walkable: boots gain height up the slope
  ---
  duration_ms: 1.995
  type: 'test'
  ...
# Subtest: every doorway and corridor admits all three suits
ok 108 - every doorway and corridor admits all three suits
  ---
  duration_ms: 7.894625
  type: 'test'
  ...
# Subtest: createPlayer at HOME and ENEMY stands inside the spawn room, facing the door
ok 109 - createPlayer at HOME and ENEMY stands inside the spawn room, facing the door
  ---
  duration_ms: 0.710583
  type: 'test'
  ...
# Subtest: no base piece is within 12 m of its flag, and the lane stays open except the waystation
ok 110 - no base piece is within 12 m of its flag, and the lane stays open except the waystation
  ---
  duration_ms: 7.305417
  type: 'test'
  ...
# Subtest: every home piece has an enemy twin within 0.01 m and 1e-6 rad
ok 111 - every home piece has an enemy twin within 0.01 m and 1e-6 rad
  ---
  duration_ms: 0.281542
  type: 'test'
  ...
# Subtest: no terrain rises through a floor
ok 112 - no terrain rises through a floor
  ---
  duration_ms: 0.366
  type: 'test'
  ...
# Subtest: a hall wall blocks a disc and the doorway does not
ok 113 - a hall wall blocks a disc and the doorway does not
  ---
  duration_ms: 8.296458
  type: 'test'
  ...
# Subtest: a light suit jets from the apron onto the roof, and the parapet stops a walk
ok 114 - a light suit jets from the apron onto the roof, and the parapet stops a walk
  ---
  duration_ms: 18.118292
  type: 'test'
  ...
# Subtest: all three suits ski the waystation at 30 m/s without dropping more than 5%
ok 115 - all three suits ski the waystation at 30 m/s without dropping more than 5%
  ---
  duration_ms: 11.753334
  type: 'test'
  ...
# Subtest: building view draws the collision pieces in a handful of calls
ok 116 - building view draws the collision pieces in a handful of calls
  ---
  duration_ms: 3.332042
  type: 'test'
  ...
# Subtest: forward from spawn reaches the flag stand
ok 117 - forward from spawn reaches the flag stand
  ---
  duration_ms: 6.796792
  type: 'test'
  ...
# Subtest: a straight walk out the open route is unchanged when the level solids are removed
ok 118 - a straight walk out the open route is unchanged when the level solids are removed
  ---
  duration_ms: 6.407291
  type: 'test'
  ...
# Subtest: the base is one connected building behind the flag
ok 119 - the base is one connected building behind the flag
  ---
  duration_ms: 0.723917
  type: 'test'
  ...
# (node:26056) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: bay solid blocks walking: every suit stops at the side wall and never ends inside it
ok 120 - bay solid blocks walking: every suit stops at the side wall and never ends inside it
  ---
  duration_ms: 49.848667
  type: 'test'
  ...
# Subtest: bay roof supports a player: landing rests at roof height and walking off falls
ok 121 - bay roof supports a player: landing rests at roof height and walking off falls
  ---
  duration_ms: 17.69475
  type: 'test'
  ...
# Subtest: capsules fit the service volume at every corner and the centre of both bays
ok 122 - capsules fit the service volume at every corner and the centre of both bays
  ---
  duration_ms: 0.219292
  type: 'test'
  ...
# Subtest: through lane clear: no solid intersects abs(z) <= 10 between the flags
ok 123 - through lane clear: no solid intersects abs(z) <= 10 between the flags
  ---
  duration_ms: 0.064375
  type: 'test'
  ...
# Subtest: projectile vs solid: disc, chaingun, grenade and mortar stop at a bay wall with no 425 m/s tunnel
ok 124 - projectile vs solid: disc, chaingun, grenade and mortar stop at a bay wall with no 425 m/s tunnel
  ---
  duration_ms: 11.005875
  type: 'test'
  ...
# Subtest: wall blocks blast: a bay wall stops damage and impulse that the same offset deals in the open
ok 125 - wall blocks blast: a bay wall stops damage and impulse that the same offset deals in the open
  ---
  duration_ms: 1.854042
  type: 'test'
  ...
# (node:26057) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: disc jump spends one disc and health and leaves the ground without jump or jet
ok 126 - disc jump spends one disc and health and leaves the ground without jump or jet
  ---
  duration_ms: 36.755417
  type: 'test'
  ...
# Subtest: closer exposed blast deals strictly more damage and impulse than a farther one
ok 127 - closer exposed blast deals strictly more damage and impulse than a farther one
  ---
  duration_ms: 3.361166
  type: 'test'
  ...
# Subtest: medium and heavy blast impulse is the light impulse divided by suit mass
ok 128 - medium and heavy blast impulse is the light impulse divided by suit mass
  ---
  duration_ms: 1.134958
  type: 'test'
  ...
# Subtest: blast launch survives ski-off walking and landing still stops
ok 129 - blast launch survives ski-off walking and landing still stops
  ---
  duration_ms: 0.761709
  type: 'test'
  ...
# Subtest: terrain between a blast and the player blocks damage and impulse
ok 130 - terrain between a blast and the player blocks damage and impulse
  ---
  duration_ms: 1.103292
  type: 'test'
  ...
# Subtest: one explosion applies one damage event per target
ok 131 - one explosion applies one damage event per target
  ---
  duration_ms: 4.079459
  type: 'test'
  ...
# Subtest: disc speed, inheritance, expiry, cooldown and empty ammo follow the launcher
ok 132 - disc speed, inheritance, expiry, cooldown and empty ammo follow the launcher
  ---
  duration_ms: 55.636
  type: 'test'
  ...
# Subtest: a disc cannot pass through terrain or a practice target between ticks
ok 133 - a disc cannot pass through terrain or a practice target between ticks
  ---
  duration_ms: 0.470042
  type: 'test'
  ...
# Subtest: default jet drain, recharge and trajectory match the normalised energy pool
ok 134 - default jet drain, recharge and trajectory match the normalised energy pool
  ---
  duration_ms: 48.76575
  type: 'test'
  ...
# Subtest: medkit heals once, stops on damage, and does not overheal
ok 135 - medkit heals once, stops on damage, and does not overheal
  ---
  duration_ms: 32.8425
  type: 'test'
  ...
# Subtest: a lethal self-blast fails the attempt once and reset clears combat state
ok 136 - a lethal self-blast fails the attempt once and reset clears combat state
  ---
  duration_ms: 1.037875
  type: 'test'
  ...
# Subtest: render cadence does not change the combat simulation
ok 137 - render cadence does not change the combat simulation
  ---
  duration_ms: 40.515458
  type: 'test'
  ...
# (node:26058) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: development loadout URL: absent, valid, invalid, capacity, pack
ok 138 - development loadout URL: absent, valid, invalid, capacity, pack
  ---
  duration_ms: 1.168458
  type: 'test'
  ...
# Subtest: draw list snaps every equipment body to the simulated position
ok 139 - draw list snaps every equipment body to the simulated position
  ---
  duration_ms: 1.368834
  type: 'test'
  ...
# Subtest: pooled slots are reused and a reset draws nothing until the next map
ok 140 - pooled slots are reused and a reset draws nothing until the next map
  ---
  duration_ms: 0.209625
  type: 'test'
  ...
# Subtest: gear readout covers counts, starved lance, finder, veil and the helper
ok 141 - gear readout covers counts, starved lance, finder, veil and the helper
  ---
  duration_ms: 0.473417
  type: 'test'
  ...
# (node:26059) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: disc on own mine gives two accounted blasts
ok 142 - disc on own mine gives two accounted blasts
  ---
  duration_ms: 10.928542
  type: 'test'
  ...
# Subtest: a mine detonates once under simultaneous blasts
ok 143 - a mine detonates once under simultaneous blasts
  ---
  duration_ms: 1.595542
  type: 'test'
  ...
# Subtest: mine blast alone does not chain an intact mine
ok 144 - mine blast alone does not chain an intact mine
  ---
  duration_ms: 1.559833
  type: 'test'
  ...
# Subtest: cover blocks mine damage
ok 145 - cover blocks mine damage
  ---
  duration_ms: 5.400375
  type: 'test'
  ...
# Subtest: friendly policy holds through chains
ok 146 - friendly policy holds through chains
  ---
  duration_ms: 4.316292
  type: 'test'
  ...
# Subtest: queue bound carries over in order
ok 147 - queue bound carries over in order
  ---
  duration_ms: 31.470542
  type: 'test'
  ...
# Subtest: light mine self-blast at zero distance is lethal
ok 148 - light mine self-blast at zero distance is lethal
  ---
  duration_ms: 0.934292
  type: 'test'
  ...
# Subtest: one explosion evaluates each actor once
ok 149 - one explosion evaluates each actor once
  ---
  duration_ms: 0.970208
  type: 'test'
  ...
# (node:26060) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: finder costs one held slot and is universal
ok 150 - finder costs one held slot and is universal
  ---
  duration_ms: 0.858667
  type: 'test'
  ...
# Subtest: start needs 0.05 energy
ok 151 - start needs 0.05 energy
  ---
  duration_ms: 4.786875
  type: 'test'
  ...
# Subtest: drain is 0.15 per second and blocks recharge
ok 152 - drain is 0.15 per second and blocks recharge
  ---
  duration_ms: 30.017167
  type: 'test'
  ...
# Subtest: energy exhaustion stops and needs release
ok 153 - energy exhaustion stops and needs release
  ---
  duration_ms: 1.437709
  type: 'test'
  ...
# Subtest: designation tracks first hit and clears on miss
ok 154 - designation tracks first hit and clears on miss
  ---
  duration_ms: 1.241
  type: 'test'
  ...
# Subtest: designation never passes through a wall
ok 155 - designation never passes through a wall
  ---
  duration_ms: 20.310375
  type: 'test'
  ...
# Subtest: cue event respects 15 s cooldown
ok 156 - cue event respects 15 s cooldown
  ---
  duration_ms: 131.649708
  type: 'test'
  ...
# Subtest: switch, refit and hold do not reset the cue cooldown
ok 157 - switch, refit and hold do not reset the cue cooldown
  ---
  duration_ms: 127.245041
  type: 'test'
  ...
# Subtest: stop reasons
ok 158 - stop reasons
  ---
  duration_ms: 3.671459
  type: 'test'
  ...
# Subtest: finder designation feeds the helper
ok 159 - finder designation feeds the helper
  ---
  duration_ms: 6.157875
  type: 'test'
  ...
# (node:26061) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: exercise remains ready inside the home start region and starts on departure
ok 160 - exercise remains ready inside the home start region and starts on departure
  ---
  duration_ms: 5.245042
  type: 'test'
  ...
# Subtest: passing high above the enemy or home standard does not collect or capture
ok 161 - passing high above the enemy or home standard does not collect or capture
  ---
  duration_ms: 1.357042
  type: 'test'
  ...
# Subtest: swept proximity collects the enemy standard even with endpoints outside its radius
ok 162 - swept proximity collects the enemy standard even with endpoints outside its radius
  ---
  duration_ms: 0.2515
  type: 'test'
  ...
# Subtest: swept return captures once and freezes the completion timer
ok 163 - swept return captures once and freezes the completion timer
  ---
  duration_ms: 0.221042
  type: 'test'
  ...
# Subtest: reset clears a completed attempt, projectiles, hits, and target cooldowns
ok 164 - reset clears a completed attempt, projectiles, hits, and target cooldowns
  ---
  duration_ms: 0.508625
  type: 'test'
  ...
# Subtest: a fired projectile hits a visible nearby target and starts its respawn timer
ok 165 - a fired projectile hits a visible nearby target and starts its respawn timer
  ---
  duration_ms: 10.98325
  type: 'test'
  ...
# Subtest: flag stands are at x = ±900, distinct from the spawn pads, and a carry to the home stand completes the run
ok 166 - flag stands are at x = ±900, distinct from the spawn pads, and a carry to the home stand completes the run
  ---
  duration_ms: 0.279667
  type: 'test'
  ...
# Subtest: projectiles expire after their maximum lifetime
ok 167 - projectiles expire after their maximum lifetime
  ---
  duration_ms: 0.259125
  type: 'test'
  ...
# (node:26065) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: grain generator is deterministic and tiles, including across zero
ok 168 - grain generator is deterministic and tiles, including across zero
  ---
  duration_ms: 232.361417
  type: 'test'
  ...
# Subtest: checked-in grain matches the generator, the png and the recorded hash
ok 169 - checked-in grain matches the generator, the png and the recorded hash
  ---
  duration_ms: 105.341417
  type: 'test'
  ...
# Subtest: grain has crust contrast and shallow normals, not cliffs
ok 170 - grain has crust contrast and shallow normals, not cliffs
  ---
  duration_ms: 103.241292
  type: 'test'
  ...
# Subtest: level presentation has a complete finite ground, sun, fill and linear haze
ok 171 - level presentation has a complete finite ground, sun, fill and linear haze
  ---
  duration_ms: 0.449833
  type: 'test'
  ...
# Subtest: sun position is 30 degrees up at azimuth 208, and the ground is not the fog colour
ok 172 - sun position is 30 degrees up at azimuth 208, and the ground is not the fog colour
  ---
  duration_ms: 0.114208
  type: 'test'
  ...
# Subtest: haze is clear through 600 m, light at the far base, and thick farther out
ok 173 - haze is clear through 600 m, light at the far base, and thick farther out
  ---
  duration_ms: 0.062334
  type: 'test'
  ...
# Subtest: ground material uploads every look parameter and does not scroll the grain
ok 174 - ground material uploads every look parameter and does not scroll the grain
  ---
  duration_ms: 2.180375
  type: 'test'
  ...
# Subtest: an upward normal maps grain +Z to world +Z
ok 175 - an upward normal maps grain +Z to world +Z
  ---
  duration_ms: 0.065417
  type: 'test'
  ...
# Subtest: terrain chunks share the ground material and carry no vertex colour
ok 176 - terrain chunks share the ground material and carry no vertex colour
  ---
  duration_ms: 39.420292
  type: 'test'
  ...
# Subtest: scene haze is linear fog taken from the level
ok 177 - scene haze is linear fog taken from the level
  ---
  duration_ms: 54.022209
  type: 'test'
  ...
# (node:26100) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: walking east off the home pad and stopping reads as on foot
ok 178 - walking east off the home pad and stopping reads as on foot
  ---
  duration_ms: 71.420375
  type: 'test'
  ...
# (node:26101) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: charge strength maps 0 to 120 ticks onto 0.3 to 1.0
ok 179 - charge strength maps 0 to 120 ticks onto 0.3 to 1.0
  ---
  duration_ms: 54.017541
  type: 'test'
  ...
# Subtest: fuse starts on release not on press
ok 180 - fuse starts on release not on press
  ---
  duration_ms: 92.078542
  type: 'test'
  ...
# Subtest: moving thrower inherits full velocity
ok 181 - moving thrower inherits full velocity
  ---
  duration_ms: 0.471083
  type: 'test'
  ...
# Subtest: cancel on input clear throws nothing
ok 182 - cancel on input clear throws nothing
  ---
  duration_ms: 0.251709
  type: 'test'
  ...
# Subtest: throw lock blocks a second throw for 60 ticks
ok 183 - throw lock blocks a second throw for 60 ticks
  ---
  duration_ms: 4.904416
  type: 'test'
  ...
# Subtest: impact does not detonate before fuse
ok 184 - impact does not detonate before fuse
  ---
  duration_ms: 12.8325
  type: 'test'
  ...
# Subtest: light grenade jump costs 75 HP and launches
ok 185 - light grenade jump costs 75 HP and launches
  ---
  duration_ms: 90.012542
  type: 'test'
  ...
# Subtest: blocked origin rejects without consuming
ok 186 - blocked origin rejects without consuming
  ---
  duration_ms: 0.212458
  type: 'test'
  ...
# Subtest: owner cap of five live grenades
ok 187 - owner cap of five live grenades
  ---
  duration_ms: 1.262541
  type: 'test'
  ...
# Subtest: hand grenade bounces off a station wall and does not blast through it
ok 188 - hand grenade bounces off a station wall and does not blast through it
  ---
  duration_ms: 32.817125
  type: 'test'
  ...
# (node:26102) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: throwables config holds every section 2.1 value
ok 189 - throwables config holds every section 2.1 value
  ---
  duration_ms: 1.356292
  type: 'test'
  ...
# Subtest: spawn grants full hand pools per suit
ok 190 - spawn grants full hand pools per suit
  ---
  duration_ms: 1.921375
  type: 'test'
  ...
# Subtest: refit clamps hand pools and grants nothing
ok 191 - refit clamps hand pools and grants nothing
  ---
  duration_ms: 0.351959
  type: 'test'
  ...
# Subtest: restart clears throwable state
ok 192 - restart clears throwable state
  ---
  duration_ms: 0.358208
  type: 'test'
  ...
# Subtest: createPlayer gains full hand pools on the first combat tick and a spent pool stays spent
ok 193 - createPlayer gains full hand pools on the first combat tick and a spent pool stays spent
  ---
  duration_ms: 10.964541
  type: 'test'
  ...
# Subtest: station supply refills an empty pool in one second
ok 194 - station supply refills an empty pool in one second
  ---
  duration_ms: 25.378958
  type: 'test'
  ...
# Subtest: interrupted supply discards fractional progress
ok 195 - interrupted supply discards fractional progress
  ---
  duration_ms: 15.097458
  type: 'test'
  ...
# Subtest: refit clamps hand pools through the station transaction
ok 196 - refit clamps hand pools through the station transaction
  ---
  duration_ms: 12.373208
  type: 'test'
  ...
# (node:26103) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: loadout capacities: each suit accepts exactly 3/5/4 held items and rejects one more
ok 197 - loadout capacities: each suit accepts exactly 3/5/4 held items and rejects one more
  ---
  duration_ms: 0.509209
  type: 'test'
  ...
# Subtest: loadout legality: mortar, shield, duplicates and the default presets
ok 198 - loadout legality: mortar, shield, duplicates and the default presets
  ---
  duration_ms: 0.17625
  type: 'test'
  ...
# Subtest: ammo pools exist only for equipped items and match suit capacities
ok 199 - ammo pools exist only for equipped items and match suit capacities
  ---
  duration_ms: 0.400417
  type: 'test'
  ...
# (node:26104) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: mine arms only after 120 continuous resting ticks
ok 200 - mine arms only after 120 continuous resting ticks
  ---
  duration_ms: 5.193
  type: 'test'
  ...
# Subtest: a bump resets settling
ok 201 - a bump resets settling
  ---
  duration_ms: 22.629833
  type: 'test'
  ...
# Subtest: unsettled mine fizzles at 10 s without blast
ok 202 - unsettled mine fizzles at 10 s without blast
  ---
  duration_ms: 90.951542
  type: 'test'
  ...
# Subtest: crowded mine fizzles
ok 203 - crowded mine fizzles
  ---
  duration_ms: 0.292125
  type: 'test'
  ...
# Subtest: hostile within 2.5 m triggers; owner and friend do not
ok 204 - hostile within 2.5 m triggers; owner and friend do not
  ---
  duration_ms: 6.422834
  type: 'test'
  ...
# Subtest: trigger needs line of sight
ok 205 - trigger needs line of sight
  ---
  duration_ms: 1.591125
  type: 'test'
  ...
# Subtest: fast hostile cannot skip the trigger
ok 206 - fast hostile cannot skip the trigger
  ---
  duration_ms: 0.553708
  type: 'test'
  ...
# Subtest: invalid toss consumes nothing
ok 207 - invalid toss consumes nothing
  ---
  duration_ms: 0.433
  type: 'test'
  ...
# Subtest: same-team non-owner cannot damage a teammate mine
ok 208 - same-team non-owner cannot damage a teammate mine
  ---
  duration_ms: 5.495875
  type: 'test'
  ...
# (node:26105) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: packs: catalogue lists eleven packs and excludes repair
ok 209 - packs: catalogue lists eleven packs and excludes repair
  ---
  duration_ms: 0.810125
  type: 'test'
  ...
# Subtest: packs: legal packs per suit with empty registry
ok 210 - packs: legal packs per suit with empty registry
  ---
  duration_ms: 0.192416
  type: 'test'
  ...
# Subtest: packs: energy pack recharge equals current traversal
ok 211 - packs: energy pack recharge equals current traversal
  ---
  duration_ms: 27.476
  type: 'test'
  ...
# Subtest: packs: shield behaviour unchanged after move
ok 212 - packs: shield behaviour unchanged after move
  ---
  duration_ms: 0.282416
  type: 'test'
  ...
# Subtest: packs: Q on energy pack is a no-op
ok 213 - packs: Q on energy pack is a no-op
  ---
  duration_ms: 0.120916
  type: 'test'
  ...
# Subtest: packs: pack change keeps lockout
ok 214 - packs: pack change keeps lockout
  ---
  duration_ms: 0.076333
  type: 'test'
  ...
# Subtest: packs: unavailable pack rejected by validateLoadout
ok 215 - packs: unavailable pack rejected by validateLoadout
  ---
  duration_ms: 0.138542
  type: 'test'
  ...
# Subtest: packs: none is illegal in presets
ok 216 - packs: none is illegal in presets
  ---
  duration_ms: 0.046292
  type: 'test'
  ...
# Subtest: veil: hidden until sensors exist
ok 217 - veil: hidden until sensors exist
  ---
  duration_ms: 0.275209
  type: 'test'
  ...
# Subtest: veil: heavy cannot equip
ok 218 - veil: heavy cannot equip
  ---
  duration_ms: 0.292792
  type: 'test'
  ...
# Subtest: veil: activation needs energy
ok 219 - veil: activation needs energy
  ---
  duration_ms: 0.154916
  type: 'test'
  ...
# Subtest: veil: idle net recharge
ok 220 - veil: idle net recharge
  ---
  duration_ms: 12.889583
  type: 'test'
  ...
# Subtest: veil: shares the ledger with jets
ok 221 - veil: shares the ledger with jets
  ---
  duration_ms: 16.22075
  type: 'test'
  ...
# Subtest: veil: no reactivation while locked
ok 222 - veil: no reactivation while locked
  ---
  duration_ms: 10.991375
  type: 'test'
  ...
# Subtest: veil: field membership
ok 223 - veil: field membership
  ---
  duration_ms: 0.188167
  type: 'test'
  ...
# Subtest: veil: field absent on depletion tick
ok 224 - veil: field absent on depletion tick
  ---
  duration_ms: 4.61275
  type: 'test'
  ...
# Subtest: veil: refit and death
ok 225 - veil: refit and death
  ---
  duration_ms: 0.443417
  type: 'test'
  ...
# Subtest: ammo pack: extended capacities
ok 226 - ammo pack: extended capacities
  ---
  duration_ms: 0.057458
  type: 'test'
  ...
# Subtest: ammo pack: slower recharge
ok 227 - ammo pack: slower recharge
  ---
  duration_ms: 6.897084
  type: 'test'
  ...
# Subtest: ammo pack: refit off clamps
ok 228 - ammo pack: refit off clamps
  ---
  duration_ms: 11.644166
  type: 'test'
  ...
# Subtest: ammo pack: refit on does not grant rounds
ok 229 - ammo pack: refit on does not grant rounds
  ---
  duration_ms: 5.835667
  type: 'test'
  ...
# Subtest: ammo pack: station fills extended pool in one second
ok 230 - ammo pack: station fills extended pool in one second
  ---
  duration_ms: 20.086583
  type: 'test'
  ...
# Subtest: ammo pack: spawn grants extended capacity
ok 231 - ammo pack: spawn grants extended capacity
  ---
  duration_ms: 0.216584
  type: 'test'
  ...
# Subtest: ammo pack: medkit cap unchanged
ok 232 - ammo pack: medkit cap unchanged
  ---
  duration_ms: 38.207792
  type: 'test'
  ...
# Subtest: ammo pack: Q does nothing
ok 233 - ammo pack: Q does nothing
  ---
  duration_ms: 0.129833
  type: 'test'
  ...
# Subtest: deploy: row appears only after registration
ok 234 - deploy: row appears only after registration
  ---
  duration_ms: 0.184625
  type: 'test'
  ...
# Subtest: deploy: validate failure consumes nothing
ok 235 - deploy: validate failure consumes nothing
  ---
  duration_ms: 0.39075
  type: 'test'
  ...
# Subtest: deploy: commit failure consumes nothing
ok 236 - deploy: commit failure consumes nothing
  ---
  duration_ms: 0.265
  type: 'test'
  ...
# Subtest: deploy: success consumes the pack
ok 237 - deploy: success consumes the pack
  ---
  duration_ms: 0.271792
  type: 'test'
  ...
# Subtest: deploy: request carries authoritative pose
ok 238 - deploy: request carries authoritative pose
  ---
  duration_ms: 0.395792
  type: 'test'
  ...
# Subtest: deploy: dead or frozen actor cannot deploy
ok 239 - deploy: dead or frozen actor cannot deploy
  ---
  duration_ms: 0.179625
  type: 'test'
  ...
# Subtest: deploy: recharge after deploy is intrinsic
ok 240 - deploy: recharge after deploy is intrinsic
  ---
  duration_ms: 8.134875
  type: 'test'
  ...
# Subtest: deploy: station restock after two seconds
ok 241 - deploy: station restock after two seconds
  ---
  duration_ms: 43.951875
  type: 'test'
  ...
# Subtest: deploy: pause freezes restock progress
ok 242 - deploy: pause freezes restock progress
  ---
  duration_ms: 20.20775
  type: 'test'
  ...
# Subtest: deploy: refit replaces none
ok 243 - deploy: refit replaces none
  ---
  duration_ms: 2.910125
  type: 'test'
  ...
# Subtest: deploy: rejection notices coalesce
ok 244 - deploy: rejection notices coalesce
  ---
  duration_ms: 0.262709
  type: 'test'
  ...
# (node:26106) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: cell-range triangles and collision samples agree at barycentric interior points
ok 245 - cell-range triangles and collision samples agree at barycentric interior points
  ---
  duration_ms: 0.762333
  type: 'test'
  ...
# Subtest: flat skiing creates no motion without input and dissipates existing motion slowly
ok 246 - flat skiing creates no motion without input and dissipates existing motion slowly
  ---
  duration_ms: 82.267792
  type: 'test'
  ...
# Subtest: downhill skiing accelerates with jets off, without a ski-button boost
ok 247 - downhill skiing accelerates with jets off, without a ski-button boost
  ---
  duration_ms: 11.694708
  type: 'test'
  ...
# Subtest: releasing ski while grounded stops high-speed travel immediately without input
ok 248 - releasing ski while grounded stops high-speed travel immediately without input
  ---
  duration_ms: 17.145083
  type: 'test'
  ...
# Subtest: grounded ski-to-walk obeys a new direction and suit speed without residual lateral drift
ok 249 - grounded ski-to-walk obeys a new direction and suit speed without residual lateral drift
  ---
  duration_ms: 0.901084
  type: 'test'
  ...
# Subtest: grounded walking preserves analog magnitude and has no diagonal speed bonus
ok 250 - grounded walking preserves analog magnitude and has no diagonal speed bonus
  ---
  duration_ms: 0.34025
  type: 'test'
  ...
# Subtest: releasing ski holds the boots still on an inclined surface
ok 251 - releasing ski holds the boots still on an inclined surface
  ---
  duration_ms: 13.798917
  type: 'test'
  ...
# Subtest: high-speed landing applies walking control on the contact substep
ok 252 - high-speed landing applies walking control on the contact substep
  ---
  duration_ms: 1.217125
  type: 'test'
  ...
# Subtest: releasing ski in flight preserves momentum until genuine ground contact
ok 253 - releasing ski in flight preserves momentum until genuine ground contact
  ---
  duration_ms: 3.553667
  type: 'test'
  ...
# Subtest: walking can jump with ski released and keeps its takeoff momentum
ok 254 - walking can jump with ski released and keeps its takeoff momentum
  ---
  duration_ms: 0.935208
  type: 'test'
  ...
# Subtest: all armour presets can lift off and exhibit distinct lateral thrust
ok 255 - all armour presets can lift off and exhibit distinct lateral thrust
  ---
  duration_ms: 12.393083
  type: 'test'
  ...
# Subtest: empty held jets stay empty; releasing allows bounded recharge
ok 256 - empty held jets stay empty; releasing allows bounded recharge
  ---
  duration_ms: 32.078291
  type: 'test'
  ...
# Subtest: jump separates from ground and is not snapped down during ascent
ok 257 - jump separates from ground and is not snapped down during ascent
  ---
  duration_ms: 1.715583
  type: 'test'
  ...
# Subtest: airborne momentum persists, and axes have correct camera yaw and no diagonal bonus
ok 258 - airborne momentum persists, and axes have correct camera yaw and no diagonal bonus
  ---
  duration_ms: 4.199083
  type: 'test'
  ...
# Subtest: render cadence does not alter a fixed-step simulation
ok 259 - render cadence does not alter a fixed-step simulation
  ---
  duration_ms: 32.865333
  type: 'test'
  ...
# Subtest: high-speed and varied-input trajectories stay finite and above terrain
ok 260 - high-speed and varied-input trajectories stay finite and above terrain
  ---
  duration_ms: 45.315917
  type: 'test'
  ...
# Subtest: blast-free movement is numerically identical to the pre-combat controller
ok 261 - blast-free movement is numerically identical to the pre-combat controller
  ---
  duration_ms: 293.725208
  type: 'test'
  ...
# Subtest: invalid state recovers to a safe spawn without throwing
ok 262 - invalid state recovers to a safe spawn without throwing
  ---
  duration_ms: 0.127333
  type: 'test'
  ...
# (node:26107) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: pickups: patch heals 25 over one second
ok 263 - pickups: patch heals 25 over one second
  ---
  duration_ms: 38.682292
  type: 'test'
  ...
# Subtest: pickups: full health does not collect
ok 264 - pickups: full health does not collect
  ---
  duration_ms: 1.087458
  type: 'test'
  ...
# Subtest: pickups: damage cancels patch heal
ok 265 - pickups: damage cancels patch heal
  ---
  duration_ms: 28.113
  type: 'test'
  ...
# Subtest: pickups: patch and medkit stack but never overheal
ok 266 - pickups: patch and medkit stack but never overheal
  ---
  duration_ms: 4.039333
  type: 'test'
  ...
# Subtest: pickups: crate grants half capacity
ok 267 - pickups: crate grants half capacity
  ---
  duration_ms: 0.809959
  type: 'test'
  ...
# Subtest: pickups: crate ignored when full
ok 268 - pickups: crate ignored when full
  ---
  duration_ms: 0.414833
  type: 'test'
  ...
# Subtest: pickups: respawn timing
ok 269 - pickups: respawn timing
  ---
  duration_ms: 145.542125
  type: 'test'
  ...
# Subtest: pickups: swept contact
ok 270 - pickups: swept contact
  ---
  duration_ms: 1.104792
  type: 'test'
  ...
# Subtest: pickups: restart resets
ok 271 - pickups: restart resets
  ---
  duration_ms: 0.757834
  type: 'test'
  ...
# Subtest: pickups: layout clear of solids and staging
ok 272 - pickups: layout clear of solids and staging
  ---
  duration_ms: 0.890833
  type: 'test'
  ...
# (node:26108) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: terminal LOS: inside the service volume with a clear view is eligible; a solid between eye and terminal face denies with the LOS reason
ok 273 - terminal LOS: inside the service volume with a clear view is eligible; a solid between eye and terminal face denies with the LOS reason
  ---
  duration_ms: 5.067833
  type: 'test'
  ...
# Subtest: denial reasons: overflight, over speed limit, enemy-owned, within 3 s of damage, and busy each deny with their own reason code and grant nothing
ok 274 - denial reasons: overflight, over speed limit, enemy-owned, within 3 s of damage, and busy each deny with their own reason code and grant nothing
  ---
  duration_ms: 48.904708
  type: 'test'
  ...
# Subtest: HP service rate: 20/30/40 HP/s by suit over 1 s, never above max, nothing granted on entry or exit ticks beyond the rate
ok 275 - HP service rate: 20/30/40 HP/s by suit over 1 s, never above max, nothing granted on entry or exit ticks beyond the rate
  ---
  duration_ms: 72.443291
  type: 'test'
  ...
# Subtest: ammo and medkit service: pools refill to capacity at the specified rate and stop; a used medkit is restored after 1 s of service
ok 276 - ammo and medkit service: pools refill to capacity at the specified rate and stop; a used medkit is restored after 1 s of service
  ---
  duration_ms: 19.604291
  type: 'test'
  ...
# Subtest: refit commit timing: commits on exactly the 42nd consecutive valid tick at 30/60/144 Hz stepping; a render frame with zero ticks neither loses nor duplicates the request
ok 277 - refit commit timing: commits on exactly the 42nd consecutive valid tick at 30/60/144 Hz stepping; a render frame with zero ticks neither loses nor duplicates the request
  ---
  duration_ms: 5.503666
  type: 'test'
  ...
# Subtest: refit cancellation: damage, death, leaving the volume, or station destruction on the completion tick leaves suit, slots, ammo, HP and energy untouched
ok 278 - refit cancellation: damage, death, leaving the volume, or station destruction on the completion tick leaves suit, slots, ammo, HP and energy untouched
  ---
  duration_ms: 8.429166
  type: 'test'
  ...
# Subtest: refit preserves the run: position, velocity, carried flag, elapsed time and score are identical before and after a successful mid-run refit; capture still happens exactly once afterwards
ok 279 - refit preserves the run: position, velocity, carried flag, elapsed time and score are identical before and after a successful mid-run refit; capture still happens exactly once afterwards
  ---
  duration_ms: 1.960041
  type: 'test'
  ...
# Subtest: refit creates nothing: repeated refits, re-applying the equipped preset, and swapping to and from a preset never increase HP, energy, ammunition or medkits and never clear a weapon cooldown
ok 280 - refit creates nothing: repeated refits, re-applying the equipped preset, and swapping to and from a preset never increase HP, energy, ammunition or medkits and never clear a weapon cooldown
  ---
  duration_ms: 11.622333
  type: 'test'
  ...
# Subtest: refit rejection: an illegal preset and an obstructed new capsule both reject and preserve all live equipment
ok 281 - refit rejection: an illegal preset and an obstructed new capsule both reject and preserve all live equipment
  ---
  duration_ms: 3.862208
  type: 'test'
  ...
# Subtest: absolute HP on refit: a medium at 78 HP refitting to heavy has 78 HP of 200; a heavy at 180 refitting to light has 100
ok 282 - absolute HP on refit: a medium at 78 HP refitting to heavy has 78 HP of 200; a heavy at 180 refitting to light has 100
  ---
  duration_ms: 4.913917
  type: 'test'
  ...
# Subtest: automatic mode: off by default; when on, one attempt per visit, waits for validity, uses the same validation
ok 283 - automatic mode: off by default; when on, one attempt per visit, waits for validity, uses the same validation
  ---
  duration_ms: 28.829875
  type: 'test'
  ...
# Subtest: station destruction and wreck: hostile damage to 0 emits exactly one destruction event; the wreck stays solid and gives no service
ok 284 - station destruction and wreck: hostile damage to 0 emits exactly one destruction event; the wreck stays solid and gives no service
  ---
  duration_ms: 2.141166
  type: 'test'
  ...
# Subtest: repair and hysteresis: repairing a wreck to 150 HP re-enables it; damage to 149 keeps it functional; repair never exceeds 600
ok 285 - repair and hysteresis: repairing a wreck to 150 HP re-enables it; damage to 149 keeps it functional; repair never exceeds 600
  ---
  duration_ms: 0.136208
  type: 'test'
  ...
# Subtest: same-tick claim: two actors entering on the same tick yield one deterministic claimant and one busy; cancelling releases the claim
ok 286 - same-tick claim: two actors entering on the same tick yield one deterministic claimant and one busy; cancelling releases the claim
  ---
  duration_ms: 0.520916
  type: 'test'
  ...
# Subtest: repair drill: starts medium beside a disabled station, records no flag time, and completes when the station is re-enabled
ok 287 - repair drill: starts medium beside a disabled station, records no flag time, and completes when the station is re-enabled
  ---
  duration_ms: 41.849875
  type: 'test'
  ...
# Subtest: spawn start: initial home-bay preparation keeps phase 'ready'; leaving the staging union starts the clock exactly once
ok 288 - spawn start: initial home-bay preparation keeps phase 'ready'; leaving the staging union starts the clock exactly once
  ---
  duration_ms: 1.290584
  type: 'test'
  ...
# Subtest: render cadence: 30/60/144 Hz with a scripted visit, refit, repair and service gives identical results
ok 289 - render cadence: 30/60/144 Hz with a scripted visit, refit, repair and service gives identical results
  ---
  duration_ms: 16.022625
  type: 'test'
  ...
# (node:26109) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: full-map sampling stays finite at the corners, the centre and both flags
ok 290 - full-map sampling stays finite at the corners, the centre and both flags
  ---
  duration_ms: 0.96425
  type: 'test'
  ...
# Subtest: heightAt is unchanged by a half-turn about the map centre
ok 291 - heightAt is unchanged by a half-turn about the map centre
  ---
  duration_ms: 0.924333
  type: 'test'
  ...
# Subtest: each apron is level across its radius
ok 292 - each apron is level across its radius
  ---
  duration_ms: 2.587416
  type: 'test'
  ...
# Subtest: cell-range triangles use a-c-b / b-c-d and lie on the stored height plane
ok 293 - cell-range triangles use a-c-b / b-c-d and lie on the stored height plane
  ---
  duration_ms: 1.126125
  type: 'test'
  ...
# Subtest: full-detail chunks are the collision triangles, and the view stays inside budget
ok 294 - full-detail chunks are the collision triangles, and the view stays inside budget
  ---
  duration_ms: 88.06325
  type: 'test'
  ...
# Subtest: a coarser chunk shares the finer neighbour edge, including the midpoint
ok 295 - a coarser chunk shares the finer neighbour edge, including the midpoint
  ---
  duration_ms: 0.286542
  type: 'test'
  ...
# (node:26111) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: repair tool rules: energy is spent only on a damaged friendly structure in range with LOS
ok 296 - repair tool rules: energy is spent only on a damaged friendly structure in range with LOS
  ---
  duration_ms: 10.894542
  type: 'test'
  ...
# Subtest: medical tool rules: a second friendly actor is healed, never self, a wall, a corpse, or past maximum
ok 297 - medical tool rules: a second friendly actor is healed, never self, a wall, a corpse, or past maximum
  ---
  duration_ms: 2.489958
  type: 'test'
  ...
# (node:26112) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: event ids are stable, unique and assigned once
ok 298 - event ids are stable, unique and assigned once
  ---
  duration_ms: 11.405042
  type: 'test'
  ...
# Subtest: two same-type events in one tick get distinct ids
ok 299 - two same-type events in one tick get distinct ids
  ---
  duration_ms: 0.418333
  type: 'test'
  ...
# Subtest: ingesting the same batch twice yields no second cue
ok 300 - ingesting the same batch twice yields no second cue
  ---
  duration_ms: 0.526041
  type: 'test'
  ...
# Subtest: multiple ticks in one frame are consumed in order
ok 301 - multiple ticks in one frame are consumed in order
  ---
  duration_ms: 0.817042
  type: 'test'
  ...
# Subtest: a render frame with zero ticks mints no events
ok 302 - a render frame with zero ticks mints no events
  ---
  duration_ms: 1.030916
  type: 'test'
  ...
# Subtest: restart with reused tick numbers does not collide or resurrect events
ok 303 - restart with reused tick numbers does not collide or resurrect events
  ---
  duration_ms: 1.321125
  type: 'test'
  ...
# Subtest: target destruction is emitted once for the real transition
ok 304 - target destruction is emitted once for the real transition
  ---
  duration_ms: 24.691666
  type: 'test'
  ...
# Subtest: the event queue keeps only the newest events up to its bound
ok 305 - the event queue keeps only the newest events up to its bound
  ---
  duration_ms: 7.252
  type: 'test'
  ...
# (node:26113) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: every scanned rejection code has a plain-English message
ok 306 - every scanned rejection code has a plain-English message
  ---
  duration_ms: 2.764542
  type: 'test'
  ...
# Subtest: unknown codes become words and known notices stay player copy
ok 307 - unknown codes become words and known notices stay player copy
  ---
  duration_ms: 0.154833
  type: 'test'
  ...
# (node:26114) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: adapter and event ingestion do not mutate a real run
ok 308 - adapter and event ingestion do not mutate a real run
  ---
  duration_ms: 27.369625
  type: 'test'
  ...
# Subtest: depart, pickup and complete set objective and carrier state
ok 309 - depart, pickup and complete set objective and carrier state
  ---
  duration_ms: 0.765916
  type: 'test'
  ...
# Subtest: lethal failure clears carrier and instruction immediately
ok 310 - lethal failure clears carrier and instruction immediately
  ---
  duration_ms: 0.881083
  type: 'test'
  ...
# Subtest: fractional positive hp is not dead or zero
ok 311 - fractional positive hp is not dead or zero
  ---
  duration_ms: 0.154125
  type: 'test'
  ...
# Subtest: unknown values stay unknown
ok 312 - unknown values stay unknown
  ---
  duration_ms: 0.157417
  type: 'test'
  ...
# Subtest: equipment view matches each default loadout
ok 313 - equipment view matches each default loadout
  ---
  duration_ms: 0.383833
  type: 'test'
  ...
# Subtest: repair and medical report selection, energy funding and rejection
ok 314 - repair and medical report selection, energy funding and rejection
  ---
  duration_ms: 1.693166
  type: 'test'
  ...
# Subtest: held jet at empty energy does not report thrust
ok 315 - held jet at empty energy does not report thrust
  ---
  duration_ms: 0.45875
  type: 'test'
  ...
# Subtest: online, roster, chat and station presentation stay disabled
ok 316 - online, roster, chat and station presentation stay disabled
  ---
  duration_ms: 0.273917
  type: 'test'
  ...
# (node:26115) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: slot selection: keys 1-5 select filled slots and never change suit, position, HP, energy or ammo
ok 317 - slot selection: keys 1-5 select filled slots and never change suit, position, HP, energy or ammo
  ---
  duration_ms: 5.0535
  type: 'test'
  ...
# Subtest: switching cannot bypass cadence: cooldown and shot index persist across holster
ok 318 - switching cannot bypass cadence: cooldown and shot index persist across holster
  ---
  duration_ms: 25.44375
  type: 'test'
  ...
# Subtest: chaingun spin-up: no round before 0.30 s and then one round every 12 ticks
ok 319 - chaingun spin-up: no round before 0.30 s and then one round every 12 ticks
  ---
  duration_ms: 4.849375
  type: 'test'
  ...
# Subtest: chaingun spread determinism: indices 0..31 match the section 6 formula and repeat every 16
ok 320 - chaingun spread determinism: indices 0..31 match the section 6 formula and repeat every 16
  ---
  duration_ms: 0.677708
  type: 'test'
  ...
# Subtest: chaingun no tunnelling: a 425 m/s round cannot pass through a target or terrain
ok 321 - chaingun no tunnelling: a 425 m/s round cannot pass through a target or terrain
  ---
  duration_ms: 0.6945
  type: 'test'
  ...
# Subtest: chaingun inheritance: round velocity is aim direction times 425 plus shooter velocity
ok 322 - chaingun inheritance: round velocity is aim direction times 425 plus shooter velocity
  ---
  duration_ms: 0.237667
  type: 'test'
  ...
# Subtest: grenade pre-arm bounce uses the section 6 velocity and deals no damage
ok 323 - grenade pre-arm bounce uses the section 6 velocity and deals no damage
  ---
  duration_ms: 0.441708
  type: 'test'
  ...
# Subtest: grenade post-arm detonation: the first collision at or after 1.0 s detonates once
ok 324 - grenade post-arm detonation: the first collision at or after 1.0 s detonates once
  ---
  duration_ms: 0.545958
  type: 'test'
  ...
# Subtest: mortar timing and size: arms at 2.0 s with a 20 m 160 HP blast
ok 325 - mortar timing and size: arms at 2.0 s with a 20 m 160 HP blast
  ---
  duration_ms: 5.011042
  type: 'test'
  ...
# Subtest: resting arm: a shell at rest detonates on the tick its arming time arrives
ok 326 - resting arm: a shell at rest detonates on the tick its arming time arrives
  ---
  duration_ms: 0.48475
  type: 'test'
  ...
# Subtest: lifetime detonation: an airborne shell detonates once at 10 s
ok 327 - lifetime detonation: an airborne shell detonates once at 10 s
  ---
  duration_ms: 0.213125
  type: 'test'
  ...
# Subtest: grenade jump and mortar jump: self-blast damage and impulse follow suit mass
ok 328 - grenade jump and mortar jump: self-blast damage and impulse follow suit mass
  ---
  duration_ms: 0.775292
  type: 'test'
  ...
# Subtest: owner grace: a young shell misses its owner but its blast still hurts
ok 329 - owner grace: a young shell misses its owner but its blast still hurts
  ---
  duration_ms: 0.640125
  type: 'test'
  ...
# Subtest: nominal range: 45-degree grenade and mortar land within 2% of the flat-ground figures
ok 330 - nominal range: 45-degree grenade and mortar land within 2% of the flat-ground figures
  ---
  duration_ms: 43.308292
  type: 'test'
  ...
# Subtest: shield diversion: hostile damage spends energy first and overflow reaches HP
ok 331 - shield diversion: hostile damage spends energy first and overflow reaches HP
  ---
  duration_ms: 0.237167
  type: 'test'
  ...
# Subtest: shield upkeep contention: shield and jets share one pool and do not oscillate at empty
ok 332 - shield upkeep contention: shield and jets share one pool and do not oscillate at empty
  ---
  duration_ms: 13.305333
  type: 'test'
  ...
# Subtest: shield self-blast bypass and lockout: own blast ignores shield and depletion locks reactivation
ok 333 - shield self-blast bypass and lockout: own blast ignores shield and depletion locks reactivation
  ---
  duration_ms: 4.612625
  type: 'test'
  ...
# Subtest: shield legality: a light suit cannot toggle the shield
ok 334 - shield legality: a light suit cannot toggle the shield
  ---
  duration_ms: 0.207208
  type: 'test'
  ...
# Subtest: repair and medical fire with no target spends nothing
ok 335 - repair and medical fire with no target spends nothing
  ---
  duration_ms: 1.4415
  type: 'test'
  ...
# Subtest: render cadence: 30/60/144 Hz with all four weapons and shield match
ok 336 - render cadence: 30/60/144 Hz with all four weapons and shield match
  ---
  duration_ms: 41.1835
  type: 'test'
  ...
1..336
# tests 336
# suites 0
# pass 336
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 2468.232292
EXIT:0
```

336 tests passed (the previous 333 plus the reason scan, the notice copy checks, and the rest-on-the-slope check). Exit code 0. The golden test "blast-free movement is numerically identical to the pre-combat controller" passed unmodified.

## Open questions

While the player is still walking on that slope the end-of-tick flag can stay false, because speed is the full walk speed and the rest gate does not run. The reported readout was 0 km/h. Marking every in-band step grounded would let the missed `walkJump` presses in the golden trajectories fire. Those recordings were left as they are.

Shot refusals other than cooldown and equipping now toast once per coalesced rejection. Previously only `not_implemented` produced a shot notice.

## Commit

The sandbox blocked `git add` and `git commit`. Nothing was staged or committed. The changes and this report are plain files in the worktree. No workaround was used.

```
fatal: Unable to create '/Users/llm/projects/longfeud/.git/worktrees/longfeud-integration-lf-polish/index.lock': Operation not permitted
fatal: Unable to create '/Users/llm/projects/longfeud/.git/worktrees/longfeud-integration-lf-polish/index.lock': Operation not permitted
COMMIT_EXIT:128
```

`git status --short` after that attempt:

```
 M public/equipment-view.js
 M public/main.js
 M public/physics.js
 M public/standalone.html
 M public/ui/state.js
?? PEON_REPORT.md
?? public/ui/reasons.js
?? tests/grounded-at-rest.test.mjs
?? tests/ui-reasons.test.mjs
```
