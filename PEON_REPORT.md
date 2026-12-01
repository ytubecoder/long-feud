# PEON_REPORT

Branch `peon/lf-eqview`. No push. No simulation numbers were changed.

## What changed

The new equipment is drawn and can be worn in the browser. `public/equipment-view.js` maps simulation state and the event buffer to a draw list, then paints that list with pooled instances. `main.js` creates the view once, updates it each frame, and resets it on restart. A development URL override equips unreleased items for spawn and restart only.

Drawn, snapped to the latest simulated position (same rule as the existing projectile meshes; the camera still blends, the bodies do not):

- Blaster bolts, with a short tail back along velocity.
- Plasma bolts.
- Laser rifle beam for 0.25 s, from the event origin to the event end.
- Drain lance beam, copper and jittering while active, dim and nearly straight while starved. No beam without a hit point.
- Laser finder beam and a ceramic designation diamond, only while a point exists.
- Hand grenades in flight. Colour moves from ceramic toward copper as the fuse runs out.
- Mines: small while thrown, pulsing copper while settling, larger and darker while armed.
- Marker beacons, lifted by `THROWABLES.beacon.targetLift` (0.3 m).
- Med Patch and Supply Crate pickups. Non-solid. Sage and smaller for the patch, ceramic and larger for the crate. Dimmer and smaller while respawning.
- Veil field: a faint horizontal torus of radius 18 around an active Veil on this team. The solo player is drawn from the player argument, because `listVeilFields` does not see `game.player`.
- Explosion flashes for plasma detonations and for hand-grenade and mine detonations. Disc, grenade-launcher, and mortar impacts stay on the old team-coloured flash.

Colours stay in the blockout set (warm white, soft violet, ceramic, copper, sage). None of the new item colours are the home cyan `0x80e8e6`, the enemy amber `0xffbc72`, or the occupation tone `0xd7a16b`.

Controls wired into the input object the simulation already reads:

- G hold and release was already sampled (hand grenade).
- M and B were already sampled (mine, beacon).
- LMB still fires, including finder, rifle, and lance.
- Q still raises `shieldPressed`. Veil uses that same press once the pack is a Veil state object.
- F now raises `refitPressed`. `game.js` derives beacon removal from that press. A station still claims F first. `beaconRemovePressed` stays false in the sampler.

HUD, additive only:

- `GREN n · MINE n · BCN n`, with a count of 0 struck through.
- Plasma ammo stays on the existing ammo readout.
- A status line for the selected new item. A starved lance says `Energy empty — release to recharge`.
- Ballistic helper text and two DOM aim marks (low and high) when a grenade launcher or mortar is selected and the helper phase is ready or lost. The display reads `game.helper`. It does not solve the trajectory again.
- Finder label overrides the weapon name to `Laser finder` and the ammo cell to `—`.
- Ammo pack and Veil override the pack and shield lines. Energy and Shield text are left to the existing HUD.

Development loadout: `parseDevLoadout` in `public/loadouts.js` reads `?slots=` and `?pack=`, checks them with `validateLoadout`, and does not edit `DEFAULT_PRESETS`. Absent parameters leave the default preset and show no notice. An invalid value shows `Development loadout ignored …` and falls back. A valid value is the spawn and restart preset, and the menu shows `Development loadout: …`. The notice hides once the body has the playing class. README has one new section.

`window.longFeudDiagnostics().equipment` spreads the view diagnostics (`counts`, `pool`, `drawCalls`, `clipped`) plus `devLoadout`.

## Why

The arsenal, throwables, targeting, pickups, and packs simulations were already merged and tested. Nothing in the view drew those objects, and a released preset cannot contain the new weapons. This change is presentation and a labelled development equip path.

## Decisions

- One drawing module. The pure mapper (`mapEquipmentDrawList`) takes no Three.js import, so the node tests stay off WebGL. `createEquipmentView(scene, THREE)` receives Three from `main.js`.
- Bodies snap to the simulated position. A blaster tail is a streak along velocity, not a frame-to-frame lerp. A fast bolt can lead the blended camera by up to one tick.
- Draw batches are one `LineSegments` plus one `InstancedMesh` per shape. An empty batch sets `visible` false and `count` 0. The helper marks are DOM, so they add no draw call.
- F was added even though the task named M and B. Those two keys were already sampled, and beacon removal cannot be requested without `refitPressed`. F outside a station still arms a refit. `stations.js` cancels that refit on the same tick with reason `outside`. That is existing simulation behaviour. No new touch buttons.
- Veil needs a pack state object and a registry whose sensors are available. `applyPreset` writes a string pack id. The spawn hook replaces a string `veil` with `createPackState('veil')` and, only while that pack is equipped, sets `game.packRegistry` after `resetGame`. Energy, ammo, and shield stay strings, because the rifle checks `player.pack !== 'energy'`. `keepVeilWritable` runs before each simulation step so a station refit that writes the string `veil` back becomes a state object again. `DEV_LOADOUT_REGISTRY` turns sensors on and leaves deployers empty, so `pack=veil` can pass `validateLoadout` and `pack=sentry` still fails.
- `grantSpawnHand` runs on every browser spawn, including boot, after the development preset and after the Veil conversion. Ammo-pack hand bonuses apply.
- A valid development preset is also stored as `pendingPreset`, so a station refit reapplies it. An invalid URL leaves the default pending preset.
- Blaster and plasma bodies are skipped in the old projectile drawer, and their impacts skip the old team-coloured flash. The new flashes come only from `projectile_detonated` for plasma and `throwable_detonated` for a hand grenade or a mine.
- Status strings live in `public/ui/state.js`. `weapons.js` was not edited. `CAPABILITIES` flags were not flipped.
- Rifle and blaster energy tick marks, and the victim line `ENERGY DRAINED`, were left out. They are not in the additive HUD list for this task.
- The key legend spans in `#desktop-hint` and `#control-grid` sit outside the single comment-delimited HUD block. Those are the legends a player reads. The gear readout, the charge line, the helper marks, and the development notice are inside `<!-- equipment-view: start -->` … `<!-- equipment-view: end -->`. The notice is outside `#menu` because `display:none` on the menu would hide it. CSS for the new nodes is one appended block in `styles.css`.
- `stepHelper` reports phase `lost` whenever a grenade launcher or mortar is selected and there is no designation and no beacon, including when there never was a target. The HUD then says `Target lost` and draws no marks. The simulation was not changed.
- The README "Validation status" paragraph still says `standalone.html` is older than the combat runtime and that esbuild was not installed. This task allowed one README section, so that paragraph was left as it stood. The export below replaces that file. Treat the Validation status sentences about the standalone file as stale.

## Draw-call estimate

`estimateEquipmentDrawCalls` counts batches that contain at least one item. The test locks two results: pickups alone are 1 draw call, and a list that holds every new object type is at most 20.

Batches created once: `lines`, `orbs`, `grenades`, `mines`, `diamonds`, `pickups`, `flashes`, `veil`. That is 8 WebGL objects. At rest the default layout is four pickups and nothing else, so one batch is live. A busy frame turns on at most those 8. Hidden batches are `visible: false` with `count` 0. The helper is DOM.

Added at rest: 1. Added while busy: at most 8. Both sit under the budget of 20 added draw calls.

The whole-scene budget of 150 was not measured. There is no WebGL in this task. Source inspection shows the scene already builds separate meshes for 34 peaks, 20 route markers, relay piers, tanks and pipes, two outposts, targets, terrain, and the launcher. Those were not merged. A reviewer should read `window.longFeudDiagnostics().renderer.calls` on a real device. `equipment.drawCalls` should be 1 before anything is fired.

## Files touched outside equipment-view.js

`git diff --numstat` for tracked files, plus `wc -l` for the new test file. `public/equipment-view.js` is 897 lines and is the new module, so it is not in this table.

| File | Lines |
| --- | --- |
| README.md | +14 / −0 |
| public/index.html | +15 / −2 |
| public/input.js | +6 / −5 |
| public/loadouts.js | +103 / −0 (appended helper only) |
| public/main.js | +51 / −6 (create, update, reset, spawn hook) |
| public/standalone.html | +232 / −204 (generated; not hand-edited) |
| public/styles.css | +15 / −0 |
| public/ui/state.js | +167 / −3 |
| tests/equipment-view.test.mjs | 442 lines, new |

No file under `tests/fixtures/` was added. The tests build their fixtures inline. `public/combat.js`, `throwables.js`, `targeting.js`, `pickups.js`, `packs.js`, `stations.js`, `physics.js`, `terrain.js`, and `weapons.js` were not edited.

## How verified

Node tests only. No browser was opened. `npm test` was run in this worktree after the source and the tests were in place. Exit code 0.

Command:

```
npm test
```

Actual output:

```
> long-feud-movement-demo@0.1.0 test
> node --test tests/*.test.mjs

(node:2839) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
TAP version 13
# (node:2840) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: blaster shot debits 0.08 energy and spawns one bolt
ok 1 - blaster shot debits 0.08 energy and spawns one bolt
  ---
  duration_ms: 26.671708
  type: 'test'
  ...
# Subtest: blaster refuses below 0.08 without debit
ok 2 - blaster refuses below 0.08 without debit
  ---
  duration_ms: 43.452042
  type: 'test'
  ...
# Subtest: blaster at exactly 0.08 fires and leaves zero
ok 3 - blaster at exactly 0.08 fires and leaves zero
  ---
  duration_ms: 0.315583
  type: 'test'
  ...
# Subtest: held blaster repeats every 36 ticks
ok 4 - held blaster repeats every 36 ticks
  ---
  duration_ms: 30.461834
  type: 'test'
  ...
# Subtest: blaster hit deals 20 HP to a hostile and 0 to a friendly
ok 5 - blaster hit deals 20 HP to a hostile and 0 to a friendly
  ---
  duration_ms: 1.951459
  type: 'test'
  ...
# Subtest: blaster inherits half the shooter velocity
ok 6 - blaster inherits half the shooter velocity
  ---
  duration_ms: 1.156792
  type: 'test'
  ...
# Subtest: blaster bolt cannot tunnel through a 0.2 m wall at 200 m/s
ok 7 - blaster bolt cannot tunnel through a 0.2 m wall at 200 m/s
  ---
  duration_ms: 0.374417
  type: 'test'
  ...
# Subtest: blaster bolt expires after 240 ticks without damage
ok 8 - blaster bolt expires after 240 ticks without damage
  ---
  duration_ms: 32.307792
  type: 'test'
  ...
# Subtest: atomic shot is paid before jets
ok 9 - atomic shot is paid before jets
  ---
  duration_ms: 2.41325
  type: 'test'
  ...
# Subtest: blaster firing does not block recharge
ok 10 - blaster firing does not block recharge
  ---
  duration_ms: 11.198917
  type: 'test'
  ...
# (node:2841) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: lance on hostile for 1 s deals 8 HP and removes 0.40 energy
ok 11 - lance on hostile for 1 s deals 8 HP and removes 0.40 energy
  ---
  duration_ms: 88.955583
  type: 'test'
  ...
# Subtest: lance does nothing to a friendly
ok 12 - lance does nothing to a friendly
  ---
  duration_ms: 7.747792
  type: 'test'
  ...
# Subtest: lance with no target costs nothing and does not block recharge
ok 13 - lance with no target costs nothing and does not block recharge
  ---
  duration_ms: 8.558458
  type: 'test'
  ...
# Subtest: lance needs 0.03 to start
ok 14 - lance needs 0.03 to start
  ---
  duration_ms: 1.962666
  type: 'test'
  ...
# Subtest: starved lance blocks recharge and deals nothing
ok 15 - starved lance blocks recharge and deals nothing
  ---
  duration_ms: 19.677584
  type: 'test'
  ...
# Subtest: partial funding scales both effects
ok 16 - partial funding scales both effects
  ---
  duration_ms: 1.985084
  type: 'test'
  ...
# Subtest: lance stops beyond 35 m and behind cover
ok 17 - lance stops beyond 35 m and behind cover
  ---
  duration_ms: 11.734792
  type: 'test'
  ...
# Subtest: shield absorbs lance damage then disruption takes the rest
ok 18 - shield absorbs lance damage then disruption takes the rest
  ---
  duration_ms: 0.597417
  type: 'test'
  ...
# Subtest: lance cancels the target's medkit
ok 19 - lance cancels the target's medkit
  ---
  duration_ms: 0.33275
  type: 'test'
  ...
# Subtest: lance is firing for medkit and station rules
ok 20 - lance is firing for medkit and station rules
  ---
  duration_ms: 0.481667
  type: 'test'
  ...
# Subtest: switching item stops the beam with reason switched
ok 21 - switching item stops the beam with reason switched
  ---
  duration_ms: 0.317458
  type: 'test'
  ...
# Subtest: target death stops with target_dead and later same-tick lance energy is refunded
ok 22 - target death stops with target_dead and later same-tick lance energy is refunded
  ---
  duration_ms: 4.988583
  type: 'test'
  ...
# Subtest: fresh attempt resets drainBeam to idle
ok 23 - fresh attempt resets drainBeam to idle
  ---
  duration_ms: 0.395875
  type: 'test'
  ...
# Subtest: practice target takes lance HP and no energy disruption
ok 24 - practice target takes lance HP and no energy disruption
  ---
  duration_ms: 0.224167
  type: 'test'
  ...
# (node:2842) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: plasma spawns full 30/40/50 per suit
ok 25 - plasma spawns full 30/40/50 per suit
  ---
  duration_ms: 1.588584
  type: 'test'
  ...
# Subtest: plasma shot spends one round and no energy
ok 26 - plasma shot spends one round and no energy
  ---
  duration_ms: 30.5575
  type: 'test'
  ...
# Subtest: empty plasma rejects with no_ammo and spawns nothing
ok 27 - empty plasma rejects with no_ammo and spawns nothing
  ---
  duration_ms: 0.830625
  type: 'test'
  ...
# Subtest: plasma direct hit deals 55 to a hostile, no velocity change
ok 28 - plasma direct hit deals 55 to a hostile, no velocity change
  ---
  duration_ms: 15.161125
  type: 'test'
  ...
# Subtest: plasma falloff at 2 m deals 27.5
ok 29 - plasma falloff at 2 m deals 27.5
  ---
  duration_ms: 3.071709
  type: 'test'
  ...
# Subtest: plasma blast behind a wall deals 0
ok 30 - plasma blast behind a wall deals 0
  ---
  duration_ms: 1.19075
  type: 'test'
  ...
# Subtest: plasma at the shooter's feet costs HP but adds no impulse
ok 31 - plasma at the shooter's feet costs HP but adds no impulse
  ---
  duration_ms: 2.289167
  type: 'test'
  ...
# Subtest: plasma bolt expires after 360 ticks with no blast
ok 32 - plasma bolt expires after 360 ticks with no blast
  ---
  duration_ms: 70.221417
  type: 'test'
  ...
# Subtest: plasma interval is 72 ticks
ok 33 - plasma interval is 72 ticks
  ---
  duration_ms: 23.862333
  type: 'test'
  ...
# Subtest: station refills empty plasma in 1 s of supply
ok 34 - station refills empty plasma in 1 s of supply
  ---
  duration_ms: 13.932583
  type: 'test'
  ...
# Subtest: refit adding plasma starts empty
ok 35 - refit adding plasma starts empty
  ---
  duration_ms: 2.76925
  type: 'test'
  ...
# Subtest: plasma cap rejects without spending
ok 36 - plasma cap rejects without spending
  ---
  duration_ms: 0.462791
  type: 'test'
  ...
# Subtest: plasma friendly block deals 0 and the blast still reaches the shooter
ok 37 - plasma friendly block deals 0 and the blast still reaches the shooter
  ---
  duration_ms: 1.594167
  type: 'test'
  ...
# Subtest: plasma muzzle obstruction detonates at the near face
ok 38 - plasma muzzle obstruction detonates at the near face
  ---
  duration_ms: 0.56975
  type: 'test'
  ...
# Subtest: plasma inherits 0.3 of shooter velocity
ok 39 - plasma inherits 0.3 of shooter velocity
  ---
  duration_ms: 0.377292
  type: 'test'
  ...
# Subtest: plasma and disc blasts each damage a hostile actor exactly once
ok 40 - plasma and disc blasts each damage a hostile actor exactly once
  ---
  duration_ms: 4.450334
  type: 'test'
  ...
# (node:2843) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: rifle legal only on light with energy pack
ok 41 - rifle legal only on light with energy pack
  ---
  duration_ms: 0.950708
  type: 'test'
  ...
# Subtest: rifle full charge spends 0.60 and deals 75
ok 42 - rifle full charge spends 0.60 and deals 75
  ---
  duration_ms: 46.23075
  type: 'test'
  ...
# Subtest: rifle partial charge is linear
ok 43 - rifle partial charge is linear
  ---
  duration_ms: 4.473166
  type: 'test'
  ...
# Subtest: rifle refuses below 0.20
ok 44 - rifle refuses below 0.20
  ---
  duration_ms: 0.566125
  type: 'test'
  ...
# Subtest: rifle stops at the first solid
ok 45 - rifle stops at the first solid
  ---
  duration_ms: 5.148166
  type: 'test'
  ...
# Subtest: rifle range is 500 m
ok 46 - rifle range is 500 m
  ---
  duration_ms: 8.446875
  type: 'test'
  ...
# Subtest: rifle is semi-automatic
ok 47 - rifle is semi-automatic
  ---
  duration_ms: 21.49925
  type: 'test'
  ...
# Subtest: rifle press inside the interval does nothing and is not queued
ok 48 - rifle press inside the interval does nothing and is not queued
  ---
  duration_ms: 6.900458
  type: 'test'
  ...
# Subtest: friendly blocks rifle and takes 0
ok 49 - friendly blocks rifle and takes 0
  ---
  duration_ms: 1.621875
  type: 'test'
  ...
# Subtest: shield absorbs rifle damage
ok 50 - shield absorbs rifle damage
  ---
  duration_ms: 2.735125
  type: 'test'
  ...
# Subtest: firePressed survives a zero-tick frame and is consumed once
ok 51 - firePressed survives a zero-tick frame and is consumed once
  ---
  duration_ms: 0.240875
  type: 'test'
  ...
# (node:2844) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: ski sound requires ground contact and held ski; wind remains audible in flight
ok 52 - ski sound requires ground contact and held ski; wind remains audible in flight
  ---
  duration_ms: 0.416125
  type: 'test'
  ...
# Subtest: ground contact mix follows tangent speed, while vertical falling contributes to wind
ok 53 - ground contact mix follows tangent speed, while vertical falling contributes to wind
  ---
  duration_ms: 0.064541
  type: 'test'
  ...
# Subtest: jet audio follows actual thrust, independent of speed or stored energy
ok 54 - jet audio follows actual thrust, independent of speed or stored energy
  ---
  duration_ms: 0.087125
  type: 'test'
  ...
# Subtest: paused state is silent and movement layers remain bounded at exceptional speeds
ok 55 - paused state is silent and movement layers remain bounded at exceptional speeds
  ---
  duration_ms: 0.589541
  type: 'test'
  ...
# Subtest: landing responds to incoming normal velocity and ignores tangential travel
ok 56 - landing responds to incoming normal velocity and ignores tangential travel
  ---
  duration_ms: 0.199667
  type: 'test'
  ...
# (node:2845) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: level launcher solutions match the closed form
ok 57 - level launcher solutions match the closed form
  ---
  duration_ms: 0.890583
  type: 'test'
  ...
# Subtest: beyond nominal range is out_of_range
ok 58 - beyond nominal range is out_of_range
  ---
  duration_ms: 1.4205
  type: 'test'
  ...
# Subtest: inherited velocity is honoured
ok 59 - inherited velocity is honoured
  ---
  duration_ms: 0.669375
  type: 'test'
  ...
# Subtest: same target gives unarmed low and clear high
ok 60 - same target gives unarmed low and clear high
  ---
  duration_ms: 123.476584
  type: 'test'
  ...
# Subtest: mortar arming boundary
ok 61 - mortar arming boundary
  ---
  duration_ms: 46.776583
  type: 'test'
  ...
# Subtest: wall gives blocked
ok 62 - wall gives blocked
  ---
  duration_ms: 29.889
  type: 'test'
  ...
# Subtest: low ceiling blocks the high arc
ok 63 - low ceiling blocks the high arc
  ---
  duration_ms: 6.315458
  type: 'test'
  ...
# Subtest: target above and below
ok 64 - target above and below
  ---
  duration_ms: 0.179
  type: 'test'
  ...
# Subtest: solver is deterministic
ok 65 - solver is deterministic
  ---
  duration_ms: 53.605667
  type: 'test'
  ...
# Subtest: second muzzle pass still reaches a flat target
ok 66 - second muzzle pass still reaches a flat target
  ---
  duration_ms: 40.212708
  type: 'test'
  ...
# Subtest: path trace matches the live shell first contact
ok 67 - path trace matches the live shell first contact
  ---
  duration_ms: 72.069584
  type: 'test'
  ...
# Subtest: muzzle offset matches the core eye offset
ok 68 - muzzle offset matches the core eye offset
  ---
  duration_ms: 3.703917
  type: 'test'
  ...
# Subtest: primary target prefers the smaller aim angle and the lower id
ok 69 - primary target prefers the smaller aim angle and the lower id
  ---
  duration_ms: 0.131959
  type: 'test'
  ...
# Subtest: helper recomputes every 12 ticks and at once when the target changes
ok 70 - helper recomputes every 12 ticks and at once when the target changes
  ---
  duration_ms: 131.451042
  type: 'test'
  ...
# Subtest: helper matches live launch
ok 71 - helper matches live launch
  ---
  duration_ms: 54.840375
  type: 'test'
  ...
# Subtest: helper arming state matches live shell
ok 72 - helper arming state matches live shell
  ---
  duration_ms: 25.343166
  type: 'test'
  ...
# Subtest: helper reads speed, gravity, inheritance, muzzle and arming from the live config
ok 73 - helper reads speed, gravity, inheritance, muzzle and arming from the live config
  ---
  duration_ms: 26.917375
  type: 'test'
  ...
# (node:2846) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: beacon places on flat ground within 3 m
ok 74 - beacon places on flat ground within 3 m
  ---
  duration_ms: 25.702
  type: 'test'
  ...
# Subtest: invalid placement consumes nothing
ok 75 - invalid placement consumes nothing
  ---
  duration_ms: 2.048667
  type: 'test'
  ...
# Subtest: owner cap of three deployed
ok 76 - owner cap of three deployed
  ---
  duration_ms: 2.408583
  type: 'test'
  ...
# Subtest: F prefers the station inside the service volume
ok 77 - F prefers the station inside the service volume
  ---
  duration_ms: 1.099125
  type: 'test'
  ...
# Subtest: F removes an aimed own beacon outside stations
ok 78 - F removes an aimed own beacon outside stations
  ---
  duration_ms: 2.305625
  type: 'test'
  ...
# Subtest: beacon expires at 120 s
ok 79 - beacon expires at 120 s
  ---
  duration_ms: 127.442375
  type: 'test'
  ...
# Subtest: hostile blast destroys beacon; friendly does nothing
ok 80 - hostile blast destroys beacon; friendly does nothing
  ---
  duration_ms: 7.090916
  type: 'test'
  ...
# Subtest: refit does not duplicate deployed beacons
ok 81 - refit does not duplicate deployed beacons
  ---
  duration_ms: 1.537542
  type: 'test'
  ...
# (node:2847) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: bay solid blocks walking: every suit stops at the side wall and never ends inside it
ok 82 - bay solid blocks walking: every suit stops at the side wall and never ends inside it
  ---
  duration_ms: 16.813792
  type: 'test'
  ...
# Subtest: bay roof supports a player: landing rests at roof height and walking off falls
ok 83 - bay roof supports a player: landing rests at roof height and walking off falls
  ---
  duration_ms: 3.206375
  type: 'test'
  ...
# Subtest: capsules fit the service volume at every corner and the centre of both bays
ok 84 - capsules fit the service volume at every corner and the centre of both bays
  ---
  duration_ms: 0.206083
  type: 'test'
  ...
# Subtest: through lane clear: no solid intersects abs(z) <= 10 within 60 m of either base
ok 85 - through lane clear: no solid intersects abs(z) <= 10 within 60 m of either base
  ---
  duration_ms: 0.107417
  type: 'test'
  ...
# Subtest: projectile vs solid: disc, chaingun, grenade and mortar stop at a bay wall with no 425 m/s tunnel
ok 86 - projectile vs solid: disc, chaingun, grenade and mortar stop at a bay wall with no 425 m/s tunnel
  ---
  duration_ms: 41.092625
  type: 'test'
  ...
# Subtest: wall blocks blast: a bay wall stops damage and impulse that the same offset deals in the open
ok 87 - wall blocks blast: a bay wall stops damage and impulse that the same offset deals in the open
  ---
  duration_ms: 4.92725
  type: 'test'
  ...
# (node:2848) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: disc jump spends one disc and health and leaves the ground without jump or jet
ok 88 - disc jump spends one disc and health and leaves the ground without jump or jet
  ---
  duration_ms: 44.266834
  type: 'test'
  ...
# Subtest: closer exposed blast deals strictly more damage and impulse than a farther one
ok 89 - closer exposed blast deals strictly more damage and impulse than a farther one
  ---
  duration_ms: 3.801791
  type: 'test'
  ...
# Subtest: medium and heavy blast impulse is the light impulse divided by suit mass
ok 90 - medium and heavy blast impulse is the light impulse divided by suit mass
  ---
  duration_ms: 2.148542
  type: 'test'
  ...
# Subtest: blast launch survives ski-off walking and landing still stops
ok 91 - blast launch survives ski-off walking and landing still stops
  ---
  duration_ms: 0.693209
  type: 'test'
  ...
# Subtest: terrain between a blast and the player blocks damage and impulse
ok 92 - terrain between a blast and the player blocks damage and impulse
  ---
  duration_ms: 1.330833
  type: 'test'
  ...
# Subtest: one explosion applies one damage event per target
ok 93 - one explosion applies one damage event per target
  ---
  duration_ms: 2.268875
  type: 'test'
  ...
# Subtest: disc speed, inheritance, expiry, cooldown and empty ammo follow the launcher
ok 94 - disc speed, inheritance, expiry, cooldown and empty ammo follow the launcher
  ---
  duration_ms: 84.861083
  type: 'test'
  ...
# Subtest: a disc cannot pass through terrain or a practice target between ticks
ok 95 - a disc cannot pass through terrain or a practice target between ticks
  ---
  duration_ms: 1.851625
  type: 'test'
  ...
# Subtest: default jet drain, recharge and trajectory match the normalised energy pool
ok 96 - default jet drain, recharge and trajectory match the normalised energy pool
  ---
  duration_ms: 12.778458
  type: 'test'
  ...
# Subtest: medkit heals once, stops on damage, and does not overheal
ok 97 - medkit heals once, stops on damage, and does not overheal
  ---
  duration_ms: 11.7365
  type: 'test'
  ...
# Subtest: a lethal self-blast fails the attempt once and reset clears combat state
ok 98 - a lethal self-blast fails the attempt once and reset clears combat state
  ---
  duration_ms: 1.130208
  type: 'test'
  ...
# Subtest: render cadence does not change the combat simulation
ok 99 - render cadence does not change the combat simulation
  ---
  duration_ms: 89.0285
  type: 'test'
  ...
# (node:2852) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: development loadout URL: absent, valid, invalid, capacity, pack
ok 100 - development loadout URL: absent, valid, invalid, capacity, pack
  ---
  duration_ms: 1.15
  type: 'test'
  ...
# Subtest: draw list snaps every equipment body to the simulated position
ok 101 - draw list snaps every equipment body to the simulated position
  ---
  duration_ms: 1.358042
  type: 'test'
  ...
# Subtest: pooled slots are reused and a reset draws nothing until the next map
ok 102 - pooled slots are reused and a reset draws nothing until the next map
  ---
  duration_ms: 1.991209
  type: 'test'
  ...
# Subtest: gear readout covers counts, starved lance, finder, veil and the helper
ok 103 - gear readout covers counts, starved lance, finder, veil and the helper
  ---
  duration_ms: 0.767125
  type: 'test'
  ...
# (node:2865) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: disc on own mine gives two accounted blasts
ok 104 - disc on own mine gives two accounted blasts
  ---
  duration_ms: 23.055166
  type: 'test'
  ...
# Subtest: a mine detonates once under simultaneous blasts
ok 105 - a mine detonates once under simultaneous blasts
  ---
  duration_ms: 1.400916
  type: 'test'
  ...
# Subtest: mine blast alone does not chain an intact mine
ok 106 - mine blast alone does not chain an intact mine
  ---
  duration_ms: 2.073917
  type: 'test'
  ...
# Subtest: cover blocks mine damage
ok 107 - cover blocks mine damage
  ---
  duration_ms: 6.095
  type: 'test'
  ...
# Subtest: friendly policy holds through chains
ok 108 - friendly policy holds through chains
  ---
  duration_ms: 3.409334
  type: 'test'
  ...
# Subtest: queue bound carries over in order
ok 109 - queue bound carries over in order
  ---
  duration_ms: 19.741791
  type: 'test'
  ...
# Subtest: light mine self-blast at zero distance is lethal
ok 110 - light mine self-blast at zero distance is lethal
  ---
  duration_ms: 0.761833
  type: 'test'
  ...
# Subtest: one explosion evaluates each actor once
ok 111 - one explosion evaluates each actor once
  ---
  duration_ms: 0.831834
  type: 'test'
  ...
# (node:2866) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: finder costs one held slot and is universal
ok 112 - finder costs one held slot and is universal
  ---
  duration_ms: 0.837958
  type: 'test'
  ...
# Subtest: start needs 0.05 energy
ok 113 - start needs 0.05 energy
  ---
  duration_ms: 36.752625
  type: 'test'
  ...
# Subtest: drain is 0.15 per second and blocks recharge
ok 114 - drain is 0.15 per second and blocks recharge
  ---
  duration_ms: 31.502833
  type: 'test'
  ...
# Subtest: energy exhaustion stops and needs release
ok 115 - energy exhaustion stops and needs release
  ---
  duration_ms: 0.47225
  type: 'test'
  ...
# Subtest: designation tracks first hit and clears on miss
ok 116 - designation tracks first hit and clears on miss
  ---
  duration_ms: 4.821584
  type: 'test'
  ...
# Subtest: designation never passes through a wall
ok 117 - designation never passes through a wall
  ---
  duration_ms: 29.638792
  type: 'test'
  ...
# Subtest: cue event respects 15 s cooldown
ok 118 - cue event respects 15 s cooldown
  ---
  duration_ms: 64.487041
  type: 'test'
  ...
# Subtest: switch, refit and hold do not reset the cue cooldown
ok 119 - switch, refit and hold do not reset the cue cooldown
  ---
  duration_ms: 132.953417
  type: 'test'
  ...
# Subtest: stop reasons
ok 120 - stop reasons
  ---
  duration_ms: 10.378375
  type: 'test'
  ...
# Subtest: finder designation feeds the helper
ok 121 - finder designation feeds the helper
  ---
  duration_ms: 24.376084
  type: 'test'
  ...
# (node:2867) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: exercise remains ready on the home pad and starts on departure
ok 122 - exercise remains ready on the home pad and starts on departure
  ---
  duration_ms: 4.46125
  type: 'test'
  ...
# Subtest: passing high above the enemy or home standard does not collect or capture
ok 123 - passing high above the enemy or home standard does not collect or capture
  ---
  duration_ms: 0.3045
  type: 'test'
  ...
# Subtest: swept proximity collects the enemy standard even with endpoints outside its radius
ok 124 - swept proximity collects the enemy standard even with endpoints outside its radius
  ---
  duration_ms: 0.200041
  type: 'test'
  ...
# Subtest: swept return captures once and freezes the completion timer
ok 125 - swept return captures once and freezes the completion timer
  ---
  duration_ms: 0.271083
  type: 'test'
  ...
# Subtest: reset clears a completed attempt, projectiles, hits, and target cooldowns
ok 126 - reset clears a completed attempt, projectiles, hits, and target cooldowns
  ---
  duration_ms: 0.466542
  type: 'test'
  ...
# Subtest: a fired projectile hits a visible nearby target and starts its respawn timer
ok 127 - a fired projectile hits a visible nearby target and starts its respawn timer
  ---
  duration_ms: 34.443084
  type: 'test'
  ...
# Subtest: projectiles expire after their maximum lifetime
ok 128 - projectiles expire after their maximum lifetime
  ---
  duration_ms: 0.457417
  type: 'test'
  ...
# (node:2868) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: charge strength maps 0 to 120 ticks onto 0.3 to 1.0
ok 129 - charge strength maps 0 to 120 ticks onto 0.3 to 1.0
  ---
  duration_ms: 38.092584
  type: 'test'
  ...
# Subtest: fuse starts on release not on press
ok 130 - fuse starts on release not on press
  ---
  duration_ms: 166.340583
  type: 'test'
  ...
# Subtest: moving thrower inherits full velocity
ok 131 - moving thrower inherits full velocity
  ---
  duration_ms: 0.849042
  type: 'test'
  ...
# Subtest: cancel on input clear throws nothing
ok 132 - cancel on input clear throws nothing
  ---
  duration_ms: 0.476458
  type: 'test'
  ...
# Subtest: throw lock blocks a second throw for 60 ticks
ok 133 - throw lock blocks a second throw for 60 ticks
  ---
  duration_ms: 4.709625
  type: 'test'
  ...
# Subtest: impact does not detonate before fuse
ok 134 - impact does not detonate before fuse
  ---
  duration_ms: 15.1405
  type: 'test'
  ...
# Subtest: light grenade jump costs 75 HP and launches
ok 135 - light grenade jump costs 75 HP and launches
  ---
  duration_ms: 43.842291
  type: 'test'
  ...
# Subtest: blocked origin rejects without consuming
ok 136 - blocked origin rejects without consuming
  ---
  duration_ms: 0.409666
  type: 'test'
  ...
# Subtest: owner cap of five live grenades
ok 137 - owner cap of five live grenades
  ---
  duration_ms: 2.035208
  type: 'test'
  ...
# Subtest: hand grenade bounces off a station wall and does not blast through it
ok 138 - hand grenade bounces off a station wall and does not blast through it
  ---
  duration_ms: 12.860084
  type: 'test'
  ...
# (node:2869) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: throwables config holds every section 2.1 value
ok 139 - throwables config holds every section 2.1 value
  ---
  duration_ms: 0.686541
  type: 'test'
  ...
# Subtest: spawn grants full hand pools per suit
ok 140 - spawn grants full hand pools per suit
  ---
  duration_ms: 0.831708
  type: 'test'
  ...
# Subtest: refit clamps hand pools and grants nothing
ok 141 - refit clamps hand pools and grants nothing
  ---
  duration_ms: 0.16875
  type: 'test'
  ...
# Subtest: restart clears throwable state
ok 142 - restart clears throwable state
  ---
  duration_ms: 0.214917
  type: 'test'
  ...
# Subtest: createPlayer gains full hand pools on the first combat tick and a spent pool stays spent
ok 143 - createPlayer gains full hand pools on the first combat tick and a spent pool stays spent
  ---
  duration_ms: 4.467458
  type: 'test'
  ...
# Subtest: station supply refills an empty pool in one second
ok 144 - station supply refills an empty pool in one second
  ---
  duration_ms: 10.058208
  type: 'test'
  ...
# Subtest: interrupted supply discards fractional progress
ok 145 - interrupted supply discards fractional progress
  ---
  duration_ms: 36.74575
  type: 'test'
  ...
# Subtest: refit clamps hand pools through the station transaction
ok 146 - refit clamps hand pools through the station transaction
  ---
  duration_ms: 4.479458
  type: 'test'
  ...
# (node:2870) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: loadout capacities: each suit accepts exactly 3/5/4 held items and rejects one more
ok 147 - loadout capacities: each suit accepts exactly 3/5/4 held items and rejects one more
  ---
  duration_ms: 0.530625
  type: 'test'
  ...
# Subtest: loadout legality: mortar, shield, duplicates and the default presets
ok 148 - loadout legality: mortar, shield, duplicates and the default presets
  ---
  duration_ms: 0.174667
  type: 'test'
  ...
# Subtest: ammo pools exist only for equipped items and match suit capacities
ok 149 - ammo pools exist only for equipped items and match suit capacities
  ---
  duration_ms: 0.415542
  type: 'test'
  ...
# (node:2871) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: mine arms only after 120 continuous resting ticks
ok 150 - mine arms only after 120 continuous resting ticks
  ---
  duration_ms: 9.206583
  type: 'test'
  ...
# Subtest: a bump resets settling
ok 151 - a bump resets settling
  ---
  duration_ms: 41.075375
  type: 'test'
  ...
# Subtest: unsettled mine fizzles at 10 s without blast
ok 152 - unsettled mine fizzles at 10 s without blast
  ---
  duration_ms: 156.111166
  type: 'test'
  ...
# Subtest: crowded mine fizzles
ok 153 - crowded mine fizzles
  ---
  duration_ms: 0.509916
  type: 'test'
  ...
# Subtest: hostile within 2.5 m triggers; owner and friend do not
ok 154 - hostile within 2.5 m triggers; owner and friend do not
  ---
  duration_ms: 35.779
  type: 'test'
  ...
# Subtest: trigger needs line of sight
ok 155 - trigger needs line of sight
  ---
  duration_ms: 11.091125
  type: 'test'
  ...
# Subtest: fast hostile cannot skip the trigger
ok 156 - fast hostile cannot skip the trigger
  ---
  duration_ms: 0.49175
  type: 'test'
  ...
# Subtest: invalid toss consumes nothing
ok 157 - invalid toss consumes nothing
  ---
  duration_ms: 0.619125
  type: 'test'
  ...
# Subtest: same-team non-owner cannot damage a teammate mine
ok 158 - same-team non-owner cannot damage a teammate mine
  ---
  duration_ms: 0.702417
  type: 'test'
  ...
# (node:2872) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: packs: catalogue lists eleven packs and excludes repair
ok 159 - packs: catalogue lists eleven packs and excludes repair
  ---
  duration_ms: 0.750416
  type: 'test'
  ...
# Subtest: packs: legal packs per suit with empty registry
ok 160 - packs: legal packs per suit with empty registry
  ---
  duration_ms: 0.197208
  type: 'test'
  ...
# Subtest: packs: energy pack recharge equals current traversal
ok 161 - packs: energy pack recharge equals current traversal
  ---
  duration_ms: 7.382916
  type: 'test'
  ...
# Subtest: packs: shield behaviour unchanged after move
ok 162 - packs: shield behaviour unchanged after move
  ---
  duration_ms: 0.272916
  type: 'test'
  ...
# Subtest: packs: Q on energy pack is a no-op
ok 163 - packs: Q on energy pack is a no-op
  ---
  duration_ms: 0.103792
  type: 'test'
  ...
# Subtest: packs: pack change keeps lockout
ok 164 - packs: pack change keeps lockout
  ---
  duration_ms: 0.067834
  type: 'test'
  ...
# Subtest: packs: unavailable pack rejected by validateLoadout
ok 165 - packs: unavailable pack rejected by validateLoadout
  ---
  duration_ms: 0.1345
  type: 'test'
  ...
# Subtest: packs: none is illegal in presets
ok 166 - packs: none is illegal in presets
  ---
  duration_ms: 0.0445
  type: 'test'
  ...
# Subtest: veil: hidden until sensors exist
ok 167 - veil: hidden until sensors exist
  ---
  duration_ms: 0.262834
  type: 'test'
  ...
# Subtest: veil: heavy cannot equip
ok 168 - veil: heavy cannot equip
  ---
  duration_ms: 0.293167
  type: 'test'
  ...
# Subtest: veil: activation needs energy
ok 169 - veil: activation needs energy
  ---
  duration_ms: 0.147167
  type: 'test'
  ...
# Subtest: veil: idle net recharge
ok 170 - veil: idle net recharge
  ---
  duration_ms: 6.544541
  type: 'test'
  ...
# Subtest: veil: shares the ledger with jets
ok 171 - veil: shares the ledger with jets
  ---
  duration_ms: 3.34025
  type: 'test'
  ...
# Subtest: veil: no reactivation while locked
ok 172 - veil: no reactivation while locked
  ---
  duration_ms: 2.88425
  type: 'test'
  ...
# Subtest: veil: field membership
ok 173 - veil: field membership
  ---
  duration_ms: 0.174625
  type: 'test'
  ...
# Subtest: veil: field absent on depletion tick
ok 174 - veil: field absent on depletion tick
  ---
  duration_ms: 1.698417
  type: 'test'
  ...
# Subtest: veil: refit and death
ok 175 - veil: refit and death
  ---
  duration_ms: 0.49725
  type: 'test'
  ...
# Subtest: ammo pack: extended capacities
ok 176 - ammo pack: extended capacities
  ---
  duration_ms: 0.057083
  type: 'test'
  ...
# Subtest: ammo pack: slower recharge
ok 177 - ammo pack: slower recharge
  ---
  duration_ms: 5.874041
  type: 'test'
  ...
# Subtest: ammo pack: refit off clamps
ok 178 - ammo pack: refit off clamps
  ---
  duration_ms: 4.152
  type: 'test'
  ...
# Subtest: ammo pack: refit on does not grant rounds
ok 179 - ammo pack: refit on does not grant rounds
  ---
  duration_ms: 2.640041
  type: 'test'
  ...
# Subtest: ammo pack: station fills extended pool in one second
ok 180 - ammo pack: station fills extended pool in one second
  ---
  duration_ms: 8.495292
  type: 'test'
  ...
# Subtest: ammo pack: spawn grants extended capacity
ok 181 - ammo pack: spawn grants extended capacity
  ---
  duration_ms: 0.182375
  type: 'test'
  ...
# Subtest: ammo pack: medkit cap unchanged
ok 182 - ammo pack: medkit cap unchanged
  ---
  duration_ms: 11.464792
  type: 'test'
  ...
# Subtest: ammo pack: Q does nothing
ok 183 - ammo pack: Q does nothing
  ---
  duration_ms: 0.069792
  type: 'test'
  ...
# (node:2873) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: mesh triangles and collision samples agree at barycentric interior points
ok 184 - mesh triangles and collision samples agree at barycentric interior points
  ---
  duration_ms: 20.847459
  type: 'test'
  ...
# Subtest: flat skiing creates no motion without input and dissipates existing motion slowly
ok 185 - flat skiing creates no motion without input and dissipates existing motion slowly
  ---
  duration_ms: 4.205125
  type: 'test'
  ...
# Subtest: downhill skiing accelerates with jets off, without a ski-button boost
ok 186 - downhill skiing accelerates with jets off, without a ski-button boost
  ---
  duration_ms: 3.129125
  type: 'test'
  ...
# Subtest: releasing ski while grounded stops high-speed travel immediately without input
ok 187 - releasing ski while grounded stops high-speed travel immediately without input
  ---
  duration_ms: 2.249042
  type: 'test'
  ...
# Subtest: grounded ski-to-walk obeys a new direction and suit speed without residual lateral drift
ok 188 - grounded ski-to-walk obeys a new direction and suit speed without residual lateral drift
  ---
  duration_ms: 0.255584
  type: 'test'
  ...
# Subtest: grounded walking preserves analog magnitude and has no diagonal speed bonus
ok 189 - grounded walking preserves analog magnitude and has no diagonal speed bonus
  ---
  duration_ms: 0.153541
  type: 'test'
  ...
# Subtest: releasing ski holds the boots still on an inclined surface
ok 190 - releasing ski holds the boots still on an inclined surface
  ---
  duration_ms: 5.290917
  type: 'test'
  ...
# Subtest: high-speed landing applies walking control on the contact substep
ok 191 - high-speed landing applies walking control on the contact substep
  ---
  duration_ms: 0.174083
  type: 'test'
  ...
# Subtest: releasing ski in flight preserves momentum until genuine ground contact
ok 192 - releasing ski in flight preserves momentum until genuine ground contact
  ---
  duration_ms: 0.591625
  type: 'test'
  ...
# Subtest: walking can jump with ski released and keeps its takeoff momentum
ok 193 - walking can jump with ski released and keeps its takeoff momentum
  ---
  duration_ms: 0.3015
  type: 'test'
  ...
# Subtest: all armour presets can lift off and exhibit distinct lateral thrust
ok 194 - all armour presets can lift off and exhibit distinct lateral thrust
  ---
  duration_ms: 0.888042
  type: 'test'
  ...
# Subtest: empty held jets stay empty; releasing allows bounded recharge
ok 195 - empty held jets stay empty; releasing allows bounded recharge
  ---
  duration_ms: 7.565084
  type: 'test'
  ...
# Subtest: jump separates from ground and is not snapped down during ascent
ok 196 - jump separates from ground and is not snapped down during ascent
  ---
  duration_ms: 0.09575
  type: 'test'
  ...
# Subtest: airborne momentum persists, and axes have correct camera yaw and no diagonal bonus
ok 197 - airborne momentum persists, and axes have correct camera yaw and no diagonal bonus
  ---
  duration_ms: 0.214625
  type: 'test'
  ...
# Subtest: render cadence does not alter a fixed-step simulation
ok 198 - render cadence does not alter a fixed-step simulation
  ---
  duration_ms: 3.027083
  type: 'test'
  ...
# Subtest: high-speed and varied-input trajectories stay finite and above terrain
ok 199 - high-speed and varied-input trajectories stay finite and above terrain
  ---
  duration_ms: 11.228541
  type: 'test'
  ...
# Subtest: blast-free movement is numerically identical to the pre-combat controller
ok 200 - blast-free movement is numerically identical to the pre-combat controller
  ---
  duration_ms: 67.037667
  type: 'test'
  ...
# Subtest: invalid state recovers to a safe spawn without throwing
ok 201 - invalid state recovers to a safe spawn without throwing
  ---
  duration_ms: 0.159958
  type: 'test'
  ...
# (node:2874) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: pickups: patch heals 25 over one second
ok 202 - pickups: patch heals 25 over one second
  ---
  duration_ms: 34.31225
  type: 'test'
  ...
# Subtest: pickups: full health does not collect
ok 203 - pickups: full health does not collect
  ---
  duration_ms: 0.283917
  type: 'test'
  ...
# Subtest: pickups: damage cancels patch heal
ok 204 - pickups: damage cancels patch heal
  ---
  duration_ms: 9.694334
  type: 'test'
  ...
# Subtest: pickups: patch and medkit stack but never overheal
ok 205 - pickups: patch and medkit stack but never overheal
  ---
  duration_ms: 1.840958
  type: 'test'
  ...
# Subtest: pickups: crate grants half capacity
ok 206 - pickups: crate grants half capacity
  ---
  duration_ms: 0.328833
  type: 'test'
  ...
# Subtest: pickups: crate ignored when full
ok 207 - pickups: crate ignored when full
  ---
  duration_ms: 0.105125
  type: 'test'
  ...
# Subtest: pickups: respawn timing
ok 208 - pickups: respawn timing
  ---
  duration_ms: 42.623958
  type: 'test'
  ...
# Subtest: pickups: swept contact
ok 209 - pickups: swept contact
  ---
  duration_ms: 1.240208
  type: 'test'
  ...
# Subtest: pickups: restart resets
ok 210 - pickups: restart resets
  ---
  duration_ms: 0.74275
  type: 'test'
  ...
# Subtest: pickups: layout clear of solids and staging
ok 211 - pickups: layout clear of solids and staging
  ---
  duration_ms: 0.907625
  type: 'test'
  ...
# (node:2875) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: terminal LOS: inside the service volume with a clear view is eligible; a solid between eye and terminal face denies with the LOS reason
ok 212 - terminal LOS: inside the service volume with a clear view is eligible; a solid between eye and terminal face denies with the LOS reason
  ---
  duration_ms: 3.699917
  type: 'test'
  ...
# Subtest: denial reasons: overflight, over speed limit, enemy-owned, within 3 s of damage, and busy each deny with their own reason code and grant nothing
ok 213 - denial reasons: overflight, over speed limit, enemy-owned, within 3 s of damage, and busy each deny with their own reason code and grant nothing
  ---
  duration_ms: 22.192209
  type: 'test'
  ...
# Subtest: HP service rate: 20/30/40 HP/s by suit over 1 s, never above max, nothing granted on entry or exit ticks beyond the rate
ok 214 - HP service rate: 20/30/40 HP/s by suit over 1 s, never above max, nothing granted on entry or exit ticks beyond the rate
  ---
  duration_ms: 32.447208
  type: 'test'
  ...
# Subtest: ammo and medkit service: pools refill to capacity at the specified rate and stop; a used medkit is restored after 1 s of service
ok 215 - ammo and medkit service: pools refill to capacity at the specified rate and stop; a used medkit is restored after 1 s of service
  ---
  duration_ms: 18.818291
  type: 'test'
  ...
# Subtest: refit commit timing: commits on exactly the 42nd consecutive valid tick at 30/60/144 Hz stepping; a render frame with zero ticks neither loses nor duplicates the request
ok 216 - refit commit timing: commits on exactly the 42nd consecutive valid tick at 30/60/144 Hz stepping; a render frame with zero ticks neither loses nor duplicates the request
  ---
  duration_ms: 6.857666
  type: 'test'
  ...
# Subtest: refit cancellation: damage, death, leaving the volume, or station destruction on the completion tick leaves suit, slots, ammo, HP and energy untouched
ok 217 - refit cancellation: damage, death, leaving the volume, or station destruction on the completion tick leaves suit, slots, ammo, HP and energy untouched
  ---
  duration_ms: 16.998209
  type: 'test'
  ...
# Subtest: refit preserves the run: position, velocity, carried flag, elapsed time and score are identical before and after a successful mid-run refit; capture still happens exactly once afterwards
ok 218 - refit preserves the run: position, velocity, carried flag, elapsed time and score are identical before and after a successful mid-run refit; capture still happens exactly once afterwards
  ---
  duration_ms: 3.082625
  type: 'test'
  ...
# Subtest: refit creates nothing: repeated refits, re-applying the equipped preset, and swapping to and from a preset never increase HP, energy, ammunition or medkits and never clear a weapon cooldown
ok 219 - refit creates nothing: repeated refits, re-applying the equipped preset, and swapping to and from a preset never increase HP, energy, ammunition or medkits and never clear a weapon cooldown
  ---
  duration_ms: 14.181458
  type: 'test'
  ...
# Subtest: refit rejection: an illegal preset and an obstructed new capsule both reject and preserve all live equipment
ok 220 - refit rejection: an illegal preset and an obstructed new capsule both reject and preserve all live equipment
  ---
  duration_ms: 1.723292
  type: 'test'
  ...
# Subtest: absolute HP on refit: a medium at 78 HP refitting to heavy has 78 HP of 200; a heavy at 180 refitting to light has 100
ok 221 - absolute HP on refit: a medium at 78 HP refitting to heavy has 78 HP of 200; a heavy at 180 refitting to light has 100
  ---
  duration_ms: 11.252334
  type: 'test'
  ...
# Subtest: automatic mode: off by default; when on, one attempt per visit, waits for validity, uses the same validation
ok 222 - automatic mode: off by default; when on, one attempt per visit, waits for validity, uses the same validation
  ---
  duration_ms: 15.979083
  type: 'test'
  ...
# Subtest: station destruction and wreck: hostile damage to 0 emits exactly one destruction event; the wreck stays solid and gives no service
ok 223 - station destruction and wreck: hostile damage to 0 emits exactly one destruction event; the wreck stays solid and gives no service
  ---
  duration_ms: 2.301791
  type: 'test'
  ...
# Subtest: repair and hysteresis: repairing a wreck to 150 HP re-enables it; damage to 149 keeps it functional; repair never exceeds 600
ok 224 - repair and hysteresis: repairing a wreck to 150 HP re-enables it; damage to 149 keeps it functional; repair never exceeds 600
  ---
  duration_ms: 0.911667
  type: 'test'
  ...
# Subtest: same-tick claim: two actors entering on the same tick yield one deterministic claimant and one busy; cancelling releases the claim
ok 225 - same-tick claim: two actors entering on the same tick yield one deterministic claimant and one busy; cancelling releases the claim
  ---
  duration_ms: 0.649542
  type: 'test'
  ...
# Subtest: repair drill: starts medium beside a disabled station, records no flag time, and completes when the station is re-enabled
ok 226 - repair drill: starts medium beside a disabled station, records no flag time, and completes when the station is re-enabled
  ---
  duration_ms: 23.885209
  type: 'test'
  ...
# Subtest: spawn start: initial home-bay preparation keeps phase 'ready'; leaving the staging union starts the clock exactly once
ok 227 - spawn start: initial home-bay preparation keeps phase 'ready'; leaving the staging union starts the clock exactly once
  ---
  duration_ms: 2.070792
  type: 'test'
  ...
# Subtest: render cadence: 30/60/144 Hz with a scripted visit, refit, repair and service gives identical results
ok 228 - render cadence: 30/60/144 Hz with a scripted visit, refit, repair and service gives identical results
  ---
  duration_ms: 13.574958
  type: 'test'
  ...
# (node:2884) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: repair tool rules: energy is spent only on a damaged friendly structure in range with LOS
ok 229 - repair tool rules: energy is spent only on a damaged friendly structure in range with LOS
  ---
  duration_ms: 5.149333
  type: 'test'
  ...
# Subtest: medical tool rules: a second friendly actor is healed, never self, a wall, a corpse, or past maximum
ok 230 - medical tool rules: a second friendly actor is healed, never self, a wall, a corpse, or past maximum
  ---
  duration_ms: 2.335542
  type: 'test'
  ...
# (node:2899) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: event ids are stable, unique and assigned once
ok 231 - event ids are stable, unique and assigned once
  ---
  duration_ms: 22.198167
  type: 'test'
  ...
# Subtest: two same-type events in one tick get distinct ids
ok 232 - two same-type events in one tick get distinct ids
  ---
  duration_ms: 0.367125
  type: 'test'
  ...
# Subtest: ingesting the same batch twice yields no second cue
ok 233 - ingesting the same batch twice yields no second cue
  ---
  duration_ms: 0.488375
  type: 'test'
  ...
# Subtest: multiple ticks in one frame are consumed in order
ok 234 - multiple ticks in one frame are consumed in order
  ---
  duration_ms: 0.521458
  type: 'test'
  ...
# Subtest: a render frame with zero ticks mints no events
ok 235 - a render frame with zero ticks mints no events
  ---
  duration_ms: 0.825667
  type: 'test'
  ...
# Subtest: restart with reused tick numbers does not collide or resurrect events
ok 236 - restart with reused tick numbers does not collide or resurrect events
  ---
  duration_ms: 0.35275
  type: 'test'
  ...
# Subtest: target destruction is emitted once for the real transition
ok 237 - target destruction is emitted once for the real transition
  ---
  duration_ms: 46.701125
  type: 'test'
  ...
# Subtest: the event queue keeps only the newest events up to its bound
ok 238 - the event queue keeps only the newest events up to its bound
  ---
  duration_ms: 4.167583
  type: 'test'
  ...
# (node:2900) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: adapter and event ingestion do not mutate a real run
ok 239 - adapter and event ingestion do not mutate a real run
  ---
  duration_ms: 75.665625
  type: 'test'
  ...
# Subtest: depart, pickup and complete set objective and carrier state
ok 240 - depart, pickup and complete set objective and carrier state
  ---
  duration_ms: 0.708417
  type: 'test'
  ...
# Subtest: lethal failure clears carrier and instruction immediately
ok 241 - lethal failure clears carrier and instruction immediately
  ---
  duration_ms: 1.983084
  type: 'test'
  ...
# Subtest: fractional positive hp is not dead or zero
ok 242 - fractional positive hp is not dead or zero
  ---
  duration_ms: 0.42575
  type: 'test'
  ...
# Subtest: unknown values stay unknown
ok 243 - unknown values stay unknown
  ---
  duration_ms: 0.443917
  type: 'test'
  ...
# Subtest: equipment view matches each default loadout
ok 244 - equipment view matches each default loadout
  ---
  duration_ms: 0.770875
  type: 'test'
  ...
# Subtest: repair and medical report selection, energy funding and rejection
ok 245 - repair and medical report selection, energy funding and rejection
  ---
  duration_ms: 1.312375
  type: 'test'
  ...
# Subtest: held jet at empty energy does not report thrust
ok 246 - held jet at empty energy does not report thrust
  ---
  duration_ms: 0.263875
  type: 'test'
  ...
# Subtest: online, roster, chat and station presentation stay disabled
ok 247 - online, roster, chat and station presentation stay disabled
  ---
  duration_ms: 0.268542
  type: 'test'
  ...
# (node:2901) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: slot selection: keys 1-5 select filled slots and never change suit, position, HP, energy or ammo
ok 248 - slot selection: keys 1-5 select filled slots and never change suit, position, HP, energy or ammo
  ---
  duration_ms: 4.277917
  type: 'test'
  ...
# Subtest: switching cannot bypass cadence: cooldown and shot index persist across holster
ok 249 - switching cannot bypass cadence: cooldown and shot index persist across holster
  ---
  duration_ms: 28.405458
  type: 'test'
  ...
# Subtest: chaingun spin-up: no round before 0.30 s and then one round every 12 ticks
ok 250 - chaingun spin-up: no round before 0.30 s and then one round every 12 ticks
  ---
  duration_ms: 3.544916
  type: 'test'
  ...
# Subtest: chaingun spread determinism: indices 0..31 match the section 6 formula and repeat every 16
ok 251 - chaingun spread determinism: indices 0..31 match the section 6 formula and repeat every 16
  ---
  duration_ms: 0.691542
  type: 'test'
  ...
# Subtest: chaingun no tunnelling: a 425 m/s round cannot pass through a target or terrain
ok 252 - chaingun no tunnelling: a 425 m/s round cannot pass through a target or terrain
  ---
  duration_ms: 0.681666
  type: 'test'
  ...
# Subtest: chaingun inheritance: round velocity is aim direction times 425 plus shooter velocity
ok 253 - chaingun inheritance: round velocity is aim direction times 425 plus shooter velocity
  ---
  duration_ms: 0.224959
  type: 'test'
  ...
# Subtest: grenade pre-arm bounce uses the section 6 velocity and deals no damage
ok 254 - grenade pre-arm bounce uses the section 6 velocity and deals no damage
  ---
  duration_ms: 0.579375
  type: 'test'
  ...
# Subtest: grenade post-arm detonation: the first collision at or after 1.0 s detonates once
ok 255 - grenade post-arm detonation: the first collision at or after 1.0 s detonates once
  ---
  duration_ms: 0.558625
  type: 'test'
  ...
# Subtest: mortar timing and size: arms at 2.0 s with a 20 m 160 HP blast
ok 256 - mortar timing and size: arms at 2.0 s with a 20 m 160 HP blast
  ---
  duration_ms: 5.36775
  type: 'test'
  ...
# Subtest: resting arm: a shell at rest detonates on the tick its arming time arrives
ok 257 - resting arm: a shell at rest detonates on the tick its arming time arrives
  ---
  duration_ms: 0.547209
  type: 'test'
  ...
# Subtest: lifetime detonation: an airborne shell detonates once at 10 s
ok 258 - lifetime detonation: an airborne shell detonates once at 10 s
  ---
  duration_ms: 0.232458
  type: 'test'
  ...
# Subtest: grenade jump and mortar jump: self-blast damage and impulse follow suit mass
ok 259 - grenade jump and mortar jump: self-blast damage and impulse follow suit mass
  ---
  duration_ms: 0.841
  type: 'test'
  ...
# Subtest: owner grace: a young shell misses its owner but its blast still hurts
ok 260 - owner grace: a young shell misses its owner but its blast still hurts
  ---
  duration_ms: 0.842834
  type: 'test'
  ...
# Subtest: nominal range: 45-degree grenade and mortar land within 2% of the flat-ground figures
ok 261 - nominal range: 45-degree grenade and mortar land within 2% of the flat-ground figures
  ---
  duration_ms: 33.342708
  type: 'test'
  ...
# Subtest: shield diversion: hostile damage spends energy first and overflow reaches HP
ok 262 - shield diversion: hostile damage spends energy first and overflow reaches HP
  ---
  duration_ms: 0.252875
  type: 'test'
  ...
# Subtest: shield upkeep contention: shield and jets share one pool and do not oscillate at empty
ok 263 - shield upkeep contention: shield and jets share one pool and do not oscillate at empty
  ---
  duration_ms: 6.108875
  type: 'test'
  ...
# Subtest: shield self-blast bypass and lockout: own blast ignores shield and depletion locks reactivation
ok 264 - shield self-blast bypass and lockout: own blast ignores shield and depletion locks reactivation
  ---
  duration_ms: 2.56775
  type: 'test'
  ...
# Subtest: shield legality: a light suit cannot toggle the shield
ok 265 - shield legality: a light suit cannot toggle the shield
  ---
  duration_ms: 0.18575
  type: 'test'
  ...
# Subtest: repair and medical fire with no target spends nothing
ok 266 - repair and medical fire with no target spends nothing
  ---
  duration_ms: 1.03275
  type: 'test'
  ...
# Subtest: render cadence: 30/60/144 Hz with all four weapons and shield match
ok 267 - render cadence: 30/60/144 Hz with all four weapons and shield match
  ---
  duration_ms: 32.767166
  type: 'test'
  ...
1..267
# tests 267
# suites 0
# pass 267
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 797.668834

```

`npm ci` was required because `node_modules/.bin/esbuild` was missing. Then the export was regenerated. Exit code 0. Command sequence and actual output:

```
npm ci
npm run export -- public/standalone.html
```

```
(node:96456) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)

added 2 packages, and audited 3 packages in 378ms

found 0 vulnerabilities

> long-feud-movement-demo@0.1.0 export
> node tools/export-standalone.mjs public/standalone.html

/Users/llm/.peon/worktrees/longfeud-equipment-lf-eqview/public/standalone.html

```

A later string count on the generated `public/standalone.html` (not a paraphrase of the build) found the gear markup, the equipment CSS, `Energy empty`, `packRegistry`, `itemId!=="plasma"`, and `devLoadout` inside the bundle. esbuild minifies the function names, so a search for the source identifiers does not hit.

`node_modules` from `npm ci` is gitignored. `package-lock.json` was not modified.

## By-eye checklist

A reviewer on a WebGL 2 machine should load the page and check:

- Bolts sit on the same path as discs. A blaster or plasma bolt may lead the blended camera by up to one tick. Compare them with a disc.
- The rifle beam lasts about a quarter of a second and starts at the eye, not at the feet.
- The lance jitters and stays copper while it is draining. It goes dim grey when starved, and it disappears when there is no hit.
- The finder beam and the ceramic diamond appear only when a point exists. A miss shows `FINDER · NO RETURN`.
- A hand grenade darkens toward copper as the fuse runs out.
- A mine changes from small (thrown) to pulsing copper (settling) to larger and darker (armed).
- A beacon diamond is ceramic, not amber, and sits 0.3 m off the surface.
- Pickups are non-solid. The med patch is sage and smaller than the crate. Both are dim and small while respawning.
- The Veil cue is a faint horizontal torus of radius 18 around the player, and only while Veil is active.
- Flashes: small for plasma, large for a hand grenade or a mine. Disc, launcher, and mortar impacts stay the existing team-coloured wireframe.
- No cyan and no amber on the new gear.
- The menu notice appears only when the URL has `slots` or `pack`. It hides after Enter the valley. An invalid query shows the ignored notice and starts on the default preset. No query shows no notice.
- `GREN`, `MINE`, and `BCN` strike through at 0. Plasma ammo uses the existing ammo readout. A starved lance says exactly `Energy empty — release to recharge`.
- With a grenade launcher or mortar selected and a designation or beacon, two DOM marks show low and high, with range and one of Clear, Out of range, Blocked, or Unarmed — will bounce. With no target the line says `Target lost` and the marks are absent. That last case includes a weapon that never had a target. See open questions.
- G holds and releases a hand grenade. M places a mine. B places a beacon. Q toggles Shield, or Veil when the development pack is veil. LMB fires.
- F inside a friendly bay is a station. F outside removes an aimed beacon and also briefly arms a refit that the simulation cancels.
- Touch controls gained no Grenade, Mine, or Beacon button.
- Before anything is fired, `window.longFeudDiagnostics().equipment.drawCalls` is 1 and `equipment.counts.pickup` is 4. After a reset, the next frame shows the pickups again and nothing else from the previous life.

## Open questions

- The scene-wide draw budget of 150 is probably already missed by the existing world art. Measuring `renderer.calls` and instancing the peaks and route markers belongs to the world-art owner, not this view.
- The helper says `Target lost` when a grenade launcher or mortar is selected and nothing is designated, even if no target was ever locked. Changing that means changing `stepHelper`, which this task forbids.
- F outside a station cancels a same-tick refit with reason `outside`. That is current `stations.js` behaviour. If the cancelled refit should not be requested at all, the input split belongs to a simulation change.
- README "Validation status" still says the standalone file is stale and that esbuild was not installed. One README section was the limit. The export in this change updates the file.
- Touch has no grenade, mine, or beacon buttons. The plans' on-screen legend update was done for the keyboard hints only.
- Rifle and blaster energy tick marks, and a victim `ENERGY DRAINED` line, were omitted on purpose. They were not in the additive HUD list.

## Commit

The commit was not created. `git add` could not write the worktree index lock. HEAD is still `074a3a1 Merge peon/lf-solidfix: throwables and targeting use the shared box solids` on `peon/lf-eqview`. Nothing was staged. No new `.git` directory, no remote, and no push were attempted.

Command:

```
git add -- README.md public/index.html public/input.js public/loadouts.js public/main.js public/standalone.html public/styles.css public/ui/state.js public/equipment-view.js tests/equipment-view.test.mjs PEON_REPORT.md
```

The identity environment was set for the commit that never ran: author and committer `Long Feud Agent <long-feud-agent@users.noreply.github.com>`.

Actual output:

```
fatal: Unable to create '/Users/llm/projects/longfeud/.git/worktrees/longfeud-equipment-lf-eqview/index.lock': Operation not permitted
```

Exit code 128. The changes and this report are plain files in the worktree. The foreman can commit them.
