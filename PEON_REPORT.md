# PEON_REPORT — UI-4 station and queued-loadout interface

Branch `peon/lf-ui4`. Milestone C interface increment UI-4, plus the two C-owned prerequisites it gates on: saved presets, and migration away from in-place suit resets. UI-5 and UI-6 were not started.

`npm test` was run after the code and test edits. A second full run, pasted below, followed the interface-review fixes. This worktree was not opened in a browser. Playwright did not connect. No local browser window was opened.

## Git

`git commit` was not completed. The sandbox refused the index lock:

```
fatal: Unable to create '/Users/llm/projects/longfeud/.git/worktrees/longfeud-lf-ui4/index.lock': Operation not permitted
```

The command was `git add` of the explicit paths below, then `git commit` as `Long Feud Agent <long-feud-agent@users.noreply.github.com>`. Nothing was pushed. No new `.git` directory, remote, or second commit attempt was made. The changes and this report are plain files in the worktree. The foreman commits.

## What changed, and why

Saved presets and the station prompt were missing, and the menu still restarted the run when a suit was chosen. The simulation for stations and loadouts was already merged. This increment presents that simulation and stores the next preset.

| File | Why |
| --- | --- |
| `public/presets.js` | New pure preset book. Key `longFeud.loadouts.v1`, version field, injected storage, one recovery notice. |
| `public/ui/loadouts.js` | New prompt and editor view models. No DOM. Text comes from `getStationEligibility` and `player.denial`. |
| `public/ui/hud.js` | Paints the station prompt and the loadout editor. Places the prompt so it misses the existing HUD rectangles. |
| `public/ui/controller.js` | Ships the `editor` mode. Adds F and I to the binding map, the desktop hint and the control grid. |
| `public/ui/state.js` | Turns `CAPABILITIES.stations` and `CAPABILITIES.loadoutEditor` on. |
| `public/input.js` | `sample()` sends `refitPressed`, `autoRefit`, `presetId` and the full `pendingPreset`. F, I and touch Refit raise one edge. |
| `public/main.js` | Boots the preset book. Suit buttons queue the next preset. Enter, Restart and R call `restartExercise`. Opens and closes the editor. |
| `public/index.html` | Menu sentences, Loadout button, hidden touch Refit button, and the no-JS F/I fallbacks. Listed below. |
| `public/styles.css` | Appended station-prompt and editor rules. 50% station backing, 90% dialog, 12% scrim, no backdrop blur. Line 1 was not rewritten. |
| `tests/presets.test.mjs` | New preset storage tests. |
| `tests/ui-stations.test.mjs` | New station-interface tests on the real simulation and real station fixtures. |
| `tests/ui-hud.test.mjs` | Two new layout tests. No existing assertion was rewritten. |
| `tests/ui-state.test.mjs` | Capability assertions updated because station presentation is now on. Listed below. |
| `README.md` | Controls table gains F and I. The old "no preset editor" sentence is replaced. |
| `docs/HANDOFF.md` | Current behaviour, module rows, and the UI-4 verification note. |
| `docs/hud-ui/IMPLEMENTATION_NOTES.md` | UI-4 section: built versus verified. Browser was not run. |

`public/stations.js` and `public/loadouts.js` were not modified. No export was added to either module. `public/game.js` is outside the allowlist and was not modified. `public/standalone.html` was not hand-edited.

## Menu changes

Other `#menu` markup, classes and styling were left as they were.

1. `#suit-note` now reads: "Choosing a suit sets the next preset. It does not start a fresh exercise. A fresh start or Restart applies that preset."
2. In `.prototype-note`, the sentence "Choosing a suit in this menu starts a fresh exercise on that suit's default loadout." was replaced with: "Choosing a suit in this menu sets the next preset and does not start a fresh exercise. A fresh start or Restart applies that preset." The rest of that paragraph is unchanged.
3. `<button id="open-loadout" class="quiet-button" type="button">Loadout</button>` was added after `#restart-button`. It uses the existing `quiet-button` class.
4. `<button id="touch-refit" type="button" hidden>Refit</button>` was added inside `.touch-actions` after the six existing buttons. Those six buttons and `#touch-instructions` are unchanged. CSS positions `#touch-refit` absolutely so it does not join the six-button row. `touchButtonCount` stays 6.
5. The static `#desktop-hint` gained `<kbd>F</kbd> Refit` and `<kbd>I</kbd> Loadout` before R. `main.js` overwrites this node from the binding map on boot.
6. The static `#control-grid` gained "F Refit at a friendly station" and "I Open the loadout editor" before R. `main.js` overwrites this node on boot.

## Existing assertions edited

No older assertion about suit reset was present. The capability flag had to be turned on, which made four `tests/ui-state.test.mjs` assertions false. Those were updated:

- Test renamed from `online, roster, chat and station presentation stay disabled` to `online, roster and chat stay disabled while station presentation is on`.
- `listed.stations`: false to true.
- `view.capabilities.stations`: false to true.
- `view.stations.presented`: false to true.
- `view.loadout.editor`: false to true.

`tests/ui-hud.test.mjs` gained an `editorLayout` import and two new tests. No existing assertion in that file was rewritten.

## Simulation exports added

None. `public/stations.js` and `public/loadouts.js` are unchanged. `WAIT_TICKS` stays private. The view reads tick 42 from `player.refit.ticks` and, on the commit tick, from the `refit_committed` event, because `finishRefit` clears `player.refit` in the same step.

## Mandated tests

| Requirement | Test name |
| --- | --- |
| Preset round trip | `presets round-trip through versioned storage` |
| Version field, live resources omitted | `the stored record carries the version field and omits live resources` |
| Malformed JSON, one notice | `malformed JSON recovers to defaults with exactly one notice` |
| Outdated version, one notice | `an outdated version recovers to defaults with exactly one notice` |
| Illegal preset, one notice | `an illegal preset recovers that record with exactly one notice` |
| Throwing storage, one notice | `throwing storage recovers with exactly one notice and stays usable` |
| Missing storage does not throw | `missing storage is silent and does not throw` |
| Delete floor and reset | `delete cannot go below the minimum and reset restores defaults` |
| Illegal edit is not saved | `an illegal edit is rejected and does not replace the saved preset` |
| Select or edit NEXT leaves the live kit | `selecting or editing NEXT leaves the live kit, resources, position, clock and phase` |
| Editing the equipped preset leaves the live kit | `editing the currently equipped preset does not change the live kit` |
| F commits on tick 42 and the view shows progress then the kit | `F at an eligible station commits on tick 42 and the view shows refit progress then the kit` |
| Second F is one transaction and one result line | `F pressed twice yields one transaction and one result line` |
| Already equipped still receives supply | `an already equipped preset shows the supply line and still receives supply` |
| Pause, departure, damage and death cancel once | `pause, departure, damage and death on the commit tick cancel once and keep the kit` |
| Light 50 to Heavy 50/200, Heavy 120 to Light 100/100 | `Light at 50 HP refits to Heavy at 50 / 200 and Heavy at 120 refits to Light at 100 / 100` |
| Energy 0.35 stays 0.35 on the commit tick | `energy 0.35 stays 0.35 on the commit tick` |
| New mortar pool is empty | `a newly acquired mortar pool shows its real empty count` |
| Each real refusal is one sentence, precedence holds | `each real refusal is one sentence and the higher-precedence reason wins` |
| Automatic refit off by default, one transaction per visit | `automatic refit is off by default and one visit starts one transaction` |
| Menu suit choice does not reset; Restart applies spawn grants | `a menu suit choice does not reset the run and Restart applies it as spawn grants` |
| Preset change during a refit | `changing the preset during a refit cancels with preset changed and keeps the kit` |
| Illegal editor edit names the validator reason | `an illegal editor edit is not saved and names the validator reason` |
| F and I ignored outside gameplay ownership | `F and I are ignored while the menu, editor or an editable element owns input` |
| Editor clears held input; closing click does not fire | `the editor mode clears held inputs on open and the closing click does not fire` |
| Touch Refit cancel versus a completed press | `a cancelled touch refit does not request a refit and a completed press does` |
| Prompt misses HUD and crosshair at the mandated viewports and extremes | `station prompt and its meters miss the HUD and the crosshair` |
| Editor scroll and 44 px targets at 390×780 and 568×320 | `loadout editor controls stay at least 44px and scroll instead of clipping` |

## Refusal sentences

Display order follows spec section 7, then simulation reasons that section does not name. The view does not re-rank. It shows the reason `getStationEligibility` returns, or `player.denial` when eligibility is ok. `busy` is assigned by `stepStations`, not by `getStationEligibility`.

| Precedence | Reason code | Sentence |
| ---: | --- | --- |
| 1 | `destroyed` | Station destroyed — Repair required |
| 2 | `dead` | Suit lost |
| 3 | `enemy_station` | Enemy station |
| 4 | `contested` | Station contested |
| 5 | `busy` | Station in use |
| 6 | `outside` | Move into service bay |
| 7 | `overflight` | Land in the service bay |
| 8 | `los` | Terminal blocked |
| 9 | `speed` | Slow down |
| 10 | `activity` | Stop equipment use |
| 11 | `damage_recovery` | Recovering from damage |
| 12 | `refit_cooldown` | Refit cooling down |
| 13 | `illegal_preset` | `<validator reason>: <validator text>`, for example `mortar_requires_heavy: Mortar requires Heavy.` |
| 14 | `paused` | Exercise paused |
| 15 | `preset_changed` | Preset changed |
| 16 | `obstructed` | Armour does not fit |

Eligible, different kit: `F — Refit: <suit> / <preset name>`. Already equipped: `Already equipped — Supplying`. Commit, once: `Committed: <suit> · <item names>`.

Pairs the refusal test creates, and the sentence that wins: destroyed over an enemy team at a destroyed station; contested over speed; speed over damage recovery; overflight over speed. Busy is not returned when the player is ineligible, so damage and busy do not both apply.

The refusal fixture does not create `refit_cooldown`, a live `illegal_preset` denial, or `obstructed`. `paused`, `dead` and `preset_changed` are covered by the cancel and preset-change tests. The illegal-edit test covers the validator sentence in the editor, not as a station denial.

## Deviations and ambiguities

- Spec section 7 has no overflight sentence. The simulation returns `overflight` between `outside` and `los`. The prompt uses "Land in the service bay" so it stays distinct from "Move into service bay".
- `dead`, `paused`, `preset_changed` and `obstructed` are cancel or denial codes with no spec prompt sentence. Each has one line, listed above.
- The HUD spec says "I or the menu opens the preset editor." I is ignored while the menu owns input, because the mandated test requires that. Gameplay I and the menu Loadout button open the editor.
- Backspace does not close the editor. Escape does, including when a control is focused, via the panel keydown listener. The Back button closes it.
- `sample()` sends the full saved preset. Sending only `presetId` would rebuild the suit default and drop a custom edit. The same record every tick is idempotent.
- `queuePreset` does not emit `refit_cancelled`. It clears `actor.refit` and sets denial `preset_changed`. The next `stepStations` clears that denial when the player is still eligible. The "Preset changed" line is read after `queuePreset` and before the next step. The kit stays unchanged after the step. `queuePreset` was not changed.
- Empty slot holes collapse after a successful save. Validation stores a filled ordered list. The re-render shows that saved list. An illegal draft is kept and is not saved.
- Supply starts when `serviceTicks` is greater than 42. One supply tick adds `maxHp * 0.2` to the accumulator, and one HP needs an accumulator of at least 120. The already-equipped test steps 50 ticks so a medium suit at 100 HP rises above 100.
- A refit starts a newly acquired ammo pool at 0. `restartExercise` uses spawn grants and fills pools. Heavy mortar capacity is 8, so a Restart onto Heavy shows mortar 8 and disc 15. The empty mortar assertion is the refit test, not the Restart test.
- Energy recharge runs on every living, unpaused tick after `stepStations`. The energy test sets 0.35 immediately before the commit step and uses `dt` of `1e-18`, so `rate * dt` stays below the float64 unit in the last place of 0.35. The preceding 41 steps use the normal fixed step.
- Light at 50 HP refits to Heavy on the first press with no extra standing ticks, so supply has not started. HP stays 50 and the new maximum is 200. Heavy at 120 refits to Light and clamps to 100 / 100.
- The station prompt is shown in the visit margin. Outside the service rectangle the simulation returns `outside`, so the line is "Move into service bay". An enemy volume shows "Enemy station".
- `station_denied` is not copied into the refusal notification channel. `tests/ui-events.test.mjs` expects those events to stay on `other`, and that file is outside the allowlist.
- Entering a bay does not open the editor. `opensEditor` is always false.
- The editor opened from play pauses stations and keeps `body.playing`, so the briefing stays hidden. Opened from the menu, closing returns to the menu. Opened from the dead mode, closing returns to dead.
- Automatic refit is off by default. The checkbox writes the book only. The UI does not set `player.autoArmed`.
- `hintContentWidth` is 910 so the longer hint still fits the locked row counts. Locked CSS metric strings were not changed.
- `DEMO_SPEC.md` is outside the allowlist and was not updated.
- The plan's browser gate was not run. This session cannot claim a painted page.

## Left undone

- UI-5 repair-drill presentation. `startRepairDrill` exists and is not wired to a menu or a HUD control.
- UI-6.
- A browser pass of the prompt, the editor, focus return, touch Refit and the painted HUD.
- `public/standalone.html`. `node_modules/esbuild` is absent. `import('esbuild')` throws `ERR_MODULE_NOT_FOUND`. `npm run export` was not run. The file was not hand-edited. `npm install` was not run.

## Open questions

- Whether "Land in the service bay" is the sentence the design pass wants for `overflight`.
- Whether I should also open the editor from the menu. This build keeps I gameplay-only and uses the Loadout button, so the mandated ignore sentence stays true.
- The refusal fixture does not manufacture `refit_cooldown`, live `illegal_preset`, or `obstructed`. The sentences exist. A later pass can add those fixtures if a stable setup is wanted.

## Interface review fixes

A read-only pass of the uncommitted UI found a focus leak and meters that did not publish a value. The fixes, still uncommitted:

- The editor focuses the first control. Tab wraps when focus is outside the control list. Opening sets `inert` on `#menu`, `#hud`, `#touch-controls`, `#topbar`, `#world` and `#game`. Closing clears `inert` before focus returns.
- Suit, pack and slot errors set `aria-invalid` and `aria-describedby`. The reason sits beside the control, outside the label.
- `#hud-station-line` is `aria-live="polite"`. The three meters set `aria-valuenow` and `aria-valuemax` on the same pattern as health and energy.
- Loadout inputs and selects inherit the 16 px root size and use the existing focus ring. The panel uses `overscroll-behavior: contain`.
- `#loadout-delete` uses a distinct fill so Delete is not the same control as Create. There is still no undo. The spec lists Delete as a direct action, so no confirmation dialog was added.
- `role="list"` was removed from the preset row because the children are buttons, not list items.

## How verified

Command: `npm test` (`node --test tests/*.test.mjs`), run again after the fixes above.

Result: 188 tests, 0 failures, 0 skipped. That is the previous 160 plus 9 preset tests, 17 station-interface tests and 2 layout tests.

esbuild check, run in this worktree:

```
ESBUILD_DIR=no
ESBUILD_IMPORT=ERR_MODULE_NOT_FOUND Cannot find package 'esbuild' imported from /Users/llm/.peon/worktrees/longfeud-lf-ui4/[eval1]
```

## npm test output

The following block is the terminal output of the `npm test` run after the interface-review fixes.

```
> long-feud-movement-demo@0.1.0 test
> node --test tests/*.test.mjs

(node:47806) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
TAP version 13
# (node:47807) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: ski sound requires ground contact and held ski; wind remains audible in flight
ok 1 - ski sound requires ground contact and held ski; wind remains audible in flight
  ---
  duration_ms: 0.461208
  type: 'test'
  ...
# Subtest: ground contact mix follows tangent speed, while vertical falling contributes to wind
ok 2 - ground contact mix follows tangent speed, while vertical falling contributes to wind
  ---
  duration_ms: 0.116
  type: 'test'
  ...
# Subtest: jet audio follows actual thrust, independent of speed or stored energy
ok 3 - jet audio follows actual thrust, independent of speed or stored energy
  ---
  duration_ms: 0.058667
  type: 'test'
  ...
# Subtest: paused state is silent and movement layers remain bounded at exceptional speeds
ok 4 - paused state is silent and movement layers remain bounded at exceptional speeds
  ---
  duration_ms: 0.351292
  type: 'test'
  ...
# Subtest: landing responds to incoming normal velocity and ignores tangential travel
ok 5 - landing responds to incoming normal velocity and ignores tangential travel
  ---
  duration_ms: 0.16925
  type: 'test'
  ...
# Subtest: an objective cue is claimed once and muted playback shows no cue
ok 6 - an objective cue is claimed once and muted playback shows no cue
  ---
  duration_ms: 0.673125
  type: 'test'
  ...
# (node:47808) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: bay solid blocks walking: every suit stops at the side wall and never ends inside it
ok 7 - bay solid blocks walking: every suit stops at the side wall and never ends inside it
  ---
  duration_ms: 12.972125
  type: 'test'
  ...
# Subtest: bay roof supports a player: landing rests at roof height and walking off falls
ok 8 - bay roof supports a player: landing rests at roof height and walking off falls
  ---
  duration_ms: 1.671375
  type: 'test'
  ...
# Subtest: capsules fit the service volume at every corner and the centre of both bays
ok 9 - capsules fit the service volume at every corner and the centre of both bays
  ---
  duration_ms: 0.209459
  type: 'test'
  ...
# Subtest: through lane clear: no solid intersects abs(z) <= 10 within 60 m of either base
ok 10 - through lane clear: no solid intersects abs(z) <= 10 within 60 m of either base
  ---
  duration_ms: 0.10725
  type: 'test'
  ...
# Subtest: projectile vs solid: disc, chaingun, grenade and mortar stop at a bay wall with no 425 m/s tunnel
ok 11 - projectile vs solid: disc, chaingun, grenade and mortar stop at a bay wall with no 425 m/s tunnel
  ---
  duration_ms: 30.910459
  type: 'test'
  ...
# Subtest: wall blocks blast: a bay wall stops damage and impulse that the same offset deals in the open
ok 12 - wall blocks blast: a bay wall stops damage and impulse that the same offset deals in the open
  ---
  duration_ms: 2.906209
  type: 'test'
  ...
# (node:47809) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: disc jump spends one disc and health and leaves the ground without jump or jet
ok 13 - disc jump spends one disc and health and leaves the ground without jump or jet
  ---
  duration_ms: 41.009333
  type: 'test'
  ...
# Subtest: closer exposed blast deals strictly more damage and impulse than a farther one
ok 14 - closer exposed blast deals strictly more damage and impulse than a farther one
  ---
  duration_ms: 2.010333
  type: 'test'
  ...
# Subtest: medium and heavy blast impulse is the light impulse divided by suit mass
ok 15 - medium and heavy blast impulse is the light impulse divided by suit mass
  ---
  duration_ms: 1.05225
  type: 'test'
  ...
# Subtest: blast launch survives ski-off walking and landing still stops
ok 16 - blast launch survives ski-off walking and landing still stops
  ---
  duration_ms: 0.319791
  type: 'test'
  ...
# Subtest: terrain between a blast and the player blocks damage and impulse
ok 17 - terrain between a blast and the player blocks damage and impulse
  ---
  duration_ms: 0.506584
  type: 'test'
  ...
# Subtest: one explosion applies one damage event per target
ok 18 - one explosion applies one damage event per target
  ---
  duration_ms: 3.176791
  type: 'test'
  ...
# Subtest: disc speed, inheritance, expiry, cooldown and empty ammo follow the launcher
ok 19 - disc speed, inheritance, expiry, cooldown and empty ammo follow the launcher
  ---
  duration_ms: 43.161958
  type: 'test'
  ...
# Subtest: a disc cannot pass through terrain or a practice target between ticks
ok 20 - a disc cannot pass through terrain or a practice target between ticks
  ---
  duration_ms: 0.909083
  type: 'test'
  ...
# Subtest: default jet drain, recharge and trajectory match the normalised energy pool
ok 21 - default jet drain, recharge and trajectory match the normalised energy pool
  ---
  duration_ms: 10.786292
  type: 'test'
  ...
# Subtest: medkit heals once, stops on damage, and does not overheal
ok 22 - medkit heals once, stops on damage, and does not overheal
  ---
  duration_ms: 7.751834
  type: 'test'
  ...
# Subtest: a lethal self-blast fails the attempt once and reset clears combat state
ok 23 - a lethal self-blast fails the attempt once and reset clears combat state
  ---
  duration_ms: 1.494208
  type: 'test'
  ...
# Subtest: render cadence does not change the combat simulation
ok 24 - render cadence does not change the combat simulation
  ---
  duration_ms: 32.1075
  type: 'test'
  ...
# (node:47810) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: exercise remains ready on the home pad and starts on departure
ok 25 - exercise remains ready on the home pad and starts on departure
  ---
  duration_ms: 2.788667
  type: 'test'
  ...
# Subtest: passing high above the enemy or home standard does not collect or capture
ok 26 - passing high above the enemy or home standard does not collect or capture
  ---
  duration_ms: 0.206959
  type: 'test'
  ...
# Subtest: swept proximity collects the enemy standard even with endpoints outside its radius
ok 27 - swept proximity collects the enemy standard even with endpoints outside its radius
  ---
  duration_ms: 0.159875
  type: 'test'
  ...
# Subtest: swept return captures once and freezes the completion timer
ok 28 - swept return captures once and freezes the completion timer
  ---
  duration_ms: 0.144458
  type: 'test'
  ...
# Subtest: reset clears a completed attempt, projectiles, hits, and target cooldowns
ok 29 - reset clears a completed attempt, projectiles, hits, and target cooldowns
  ---
  duration_ms: 0.480125
  type: 'test'
  ...
# Subtest: a fired projectile hits a visible nearby target and starts its respawn timer
ok 30 - a fired projectile hits a visible nearby target and starts its respawn timer
  ---
  duration_ms: 35.076458
  type: 'test'
  ...
# Subtest: projectiles expire after their maximum lifetime
ok 31 - projectiles expire after their maximum lifetime
  ---
  duration_ms: 1.337666
  type: 'test'
  ...
# (node:47811) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: loadout capacities: each suit accepts exactly 3/5/4 held items and rejects one more
ok 32 - loadout capacities: each suit accepts exactly 3/5/4 held items and rejects one more
  ---
  duration_ms: 0.461875
  type: 'test'
  ...
# Subtest: loadout legality: mortar, shield, duplicates and the default presets
ok 33 - loadout legality: mortar, shield, duplicates and the default presets
  ---
  duration_ms: 0.720375
  type: 'test'
  ...
# Subtest: ammo pools exist only for equipped items and match suit capacities
ok 34 - ammo pools exist only for equipped items and match suit capacities
  ---
  duration_ms: 0.415083
  type: 'test'
  ...
# (node:47812) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: mesh triangles and collision samples agree at barycentric interior points
ok 35 - mesh triangles and collision samples agree at barycentric interior points
  ---
  duration_ms: 17.977792
  type: 'test'
  ...
# Subtest: flat skiing creates no motion without input and dissipates existing motion slowly
ok 36 - flat skiing creates no motion without input and dissipates existing motion slowly
  ---
  duration_ms: 4.439416
  type: 'test'
  ...
# Subtest: downhill skiing accelerates with jets off, without a ski-button boost
ok 37 - downhill skiing accelerates with jets off, without a ski-button boost
  ---
  duration_ms: 3.192834
  type: 'test'
  ...
# Subtest: releasing ski while grounded stops high-speed travel immediately without input
ok 38 - releasing ski while grounded stops high-speed travel immediately without input
  ---
  duration_ms: 3.578125
  type: 'test'
  ...
# Subtest: grounded ski-to-walk obeys a new direction and suit speed without residual lateral drift
ok 39 - grounded ski-to-walk obeys a new direction and suit speed without residual lateral drift
  ---
  duration_ms: 0.42725
  type: 'test'
  ...
# Subtest: grounded walking preserves analog magnitude and has no diagonal speed bonus
ok 40 - grounded walking preserves analog magnitude and has no diagonal speed bonus
  ---
  duration_ms: 0.428542
  type: 'test'
  ...
# Subtest: releasing ski holds the boots still on an inclined surface
ok 41 - releasing ski holds the boots still on an inclined surface
  ---
  duration_ms: 5.242083
  type: 'test'
  ...
# Subtest: high-speed landing applies walking control on the contact substep
ok 42 - high-speed landing applies walking control on the contact substep
  ---
  duration_ms: 0.738292
  type: 'test'
  ...
# Subtest: releasing ski in flight preserves momentum until genuine ground contact
ok 43 - releasing ski in flight preserves momentum until genuine ground contact
  ---
  duration_ms: 1.473458
  type: 'test'
  ...
# Subtest: walking can jump with ski released and keeps its takeoff momentum
ok 44 - walking can jump with ski released and keeps its takeoff momentum
  ---
  duration_ms: 0.648416
  type: 'test'
  ...
# Subtest: all armour presets can lift off and exhibit distinct lateral thrust
ok 45 - all armour presets can lift off and exhibit distinct lateral thrust
  ---
  duration_ms: 1.782917
  type: 'test'
  ...
# Subtest: empty held jets stay empty; releasing allows bounded recharge
ok 46 - empty held jets stay empty; releasing allows bounded recharge
  ---
  duration_ms: 6.148709
  type: 'test'
  ...
# Subtest: jump separates from ground and is not snapped down during ascent
ok 47 - jump separates from ground and is not snapped down during ascent
  ---
  duration_ms: 0.190666
  type: 'test'
  ...
# Subtest: airborne momentum persists, and axes have correct camera yaw and no diagonal bonus
ok 48 - airborne momentum persists, and axes have correct camera yaw and no diagonal bonus
  ---
  duration_ms: 0.493958
  type: 'test'
  ...
# Subtest: render cadence does not alter a fixed-step simulation
ok 49 - render cadence does not alter a fixed-step simulation
  ---
  duration_ms: 2.391
  type: 'test'
  ...
# Subtest: high-speed and varied-input trajectories stay finite and above terrain
ok 50 - high-speed and varied-input trajectories stay finite and above terrain
  ---
  duration_ms: 6.657708
  type: 'test'
  ...
# Subtest: blast-free movement is numerically identical to the pre-combat controller
ok 51 - blast-free movement is numerically identical to the pre-combat controller
  ---
  duration_ms: 49.793792
  type: 'test'
  ...
# Subtest: invalid state recovers to a safe spawn without throwing
ok 52 - invalid state recovers to a safe spawn without throwing
  ---
  duration_ms: 0.217375
  type: 'test'
  ...
# (node:47813) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: presets round-trip through versioned storage
ok 53 - presets round-trip through versioned storage
  ---
  duration_ms: 2.514709
  type: 'test'
  ...
# Subtest: the stored record carries the version field and omits live resources
ok 54 - the stored record carries the version field and omits live resources
  ---
  duration_ms: 0.548083
  type: 'test'
  ...
# Subtest: malformed JSON recovers to defaults with exactly one notice
ok 55 - malformed JSON recovers to defaults with exactly one notice
  ---
  duration_ms: 0.203
  type: 'test'
  ...
# Subtest: an outdated version recovers to defaults with exactly one notice
ok 56 - an outdated version recovers to defaults with exactly one notice
  ---
  duration_ms: 0.166167
  type: 'test'
  ...
# Subtest: an illegal preset recovers that record with exactly one notice
ok 57 - an illegal preset recovers that record with exactly one notice
  ---
  duration_ms: 0.372125
  type: 'test'
  ...
# Subtest: throwing storage recovers with exactly one notice and stays usable
ok 58 - throwing storage recovers with exactly one notice and stays usable
  ---
  duration_ms: 0.259542
  type: 'test'
  ...
# Subtest: missing storage is silent and does not throw
ok 59 - missing storage is silent and does not throw
  ---
  duration_ms: 0.294709
  type: 'test'
  ...
# Subtest: delete cannot go below the minimum and reset restores defaults
ok 60 - delete cannot go below the minimum and reset restores defaults
  ---
  duration_ms: 0.388084
  type: 'test'
  ...
# Subtest: an illegal edit is rejected and does not replace the saved preset
ok 61 - an illegal edit is rejected and does not replace the saved preset
  ---
  duration_ms: 1.525875
  type: 'test'
  ...
# (node:47814) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: terminal LOS: inside the service volume with a clear view is eligible; a solid between eye and terminal face denies with the LOS reason
ok 62 - terminal LOS: inside the service volume with a clear view is eligible; a solid between eye and terminal face denies with the LOS reason
  ---
  duration_ms: 4.642541
  type: 'test'
  ...
# Subtest: denial reasons: overflight, over speed limit, enemy-owned, within 3 s of damage, and busy each deny with their own reason code and grant nothing
ok 63 - denial reasons: overflight, over speed limit, enemy-owned, within 3 s of damage, and busy each deny with their own reason code and grant nothing
  ---
  duration_ms: 18.543875
  type: 'test'
  ...
# Subtest: HP service rate: 20/30/40 HP/s by suit over 1 s, never above max, nothing granted on entry or exit ticks beyond the rate
ok 64 - HP service rate: 20/30/40 HP/s by suit over 1 s, never above max, nothing granted on entry or exit ticks beyond the rate
  ---
  duration_ms: 19.882958
  type: 'test'
  ...
# Subtest: ammo and medkit service: pools refill to capacity at the specified rate and stop; a used medkit is restored after 1 s of service
ok 65 - ammo and medkit service: pools refill to capacity at the specified rate and stop; a used medkit is restored after 1 s of service
  ---
  duration_ms: 6.008416
  type: 'test'
  ...
# Subtest: refit commit timing: commits on exactly the 42nd consecutive valid tick at 30/60/144 Hz stepping; a render frame with zero ticks neither loses nor duplicates the request
ok 66 - refit commit timing: commits on exactly the 42nd consecutive valid tick at 30/60/144 Hz stepping; a render frame with zero ticks neither loses nor duplicates the request
  ---
  duration_ms: 3.34475
  type: 'test'
  ...
# Subtest: refit cancellation: damage, death, leaving the volume, or station destruction on the completion tick leaves suit, slots, ammo, HP and energy untouched
ok 67 - refit cancellation: damage, death, leaving the volume, or station destruction on the completion tick leaves suit, slots, ammo, HP and energy untouched
  ---
  duration_ms: 3.567333
  type: 'test'
  ...
# Subtest: refit preserves the run: position, velocity, carried flag, elapsed time and score are identical before and after a successful mid-run refit; capture still happens exactly once afterwards
ok 68 - refit preserves the run: position, velocity, carried flag, elapsed time and score are identical before and after a successful mid-run refit; capture still happens exactly once afterwards
  ---
  duration_ms: 1.445416
  type: 'test'
  ...
# Subtest: refit creates nothing: repeated refits, re-applying the equipped preset, and swapping to and from a preset never increase HP, energy, ammunition or medkits and never clear a weapon cooldown
ok 69 - refit creates nothing: repeated refits, re-applying the equipped preset, and swapping to and from a preset never increase HP, energy, ammunition or medkits and never clear a weapon cooldown
  ---
  duration_ms: 3.727416
  type: 'test'
  ...
# Subtest: refit rejection: an illegal preset and an obstructed new capsule both reject and preserve all live equipment
ok 70 - refit rejection: an illegal preset and an obstructed new capsule both reject and preserve all live equipment
  ---
  duration_ms: 1.729542
  type: 'test'
  ...
# Subtest: absolute HP on refit: a medium at 78 HP refitting to heavy has 78 HP of 200; a heavy at 180 refitting to light has 100
ok 71 - absolute HP on refit: a medium at 78 HP refitting to heavy has 78 HP of 200; a heavy at 180 refitting to light has 100
  ---
  duration_ms: 2.823666
  type: 'test'
  ...
# Subtest: automatic mode: off by default; when on, one attempt per visit, waits for validity, uses the same validation
ok 72 - automatic mode: off by default; when on, one attempt per visit, waits for validity, uses the same validation
  ---
  duration_ms: 9.979875
  type: 'test'
  ...
# Subtest: station destruction and wreck: hostile damage to 0 emits exactly one destruction event; the wreck stays solid and gives no service
ok 73 - station destruction and wreck: hostile damage to 0 emits exactly one destruction event; the wreck stays solid and gives no service
  ---
  duration_ms: 1.660375
  type: 'test'
  ...
# Subtest: repair and hysteresis: repairing a wreck to 150 HP re-enables it; damage to 149 keeps it functional; repair never exceeds 600
ok 74 - repair and hysteresis: repairing a wreck to 150 HP re-enables it; damage to 149 keeps it functional; repair never exceeds 600
  ---
  duration_ms: 0.1565
  type: 'test'
  ...
# Subtest: same-tick claim: two actors entering on the same tick yield one deterministic claimant and one busy; cancelling releases the claim
ok 75 - same-tick claim: two actors entering on the same tick yield one deterministic claimant and one busy; cancelling releases the claim
  ---
  duration_ms: 0.220083
  type: 'test'
  ...
# Subtest: repair drill: starts medium beside a disabled station, records no flag time, and completes when the station is re-enabled
ok 76 - repair drill: starts medium beside a disabled station, records no flag time, and completes when the station is re-enabled
  ---
  duration_ms: 21.026375
  type: 'test'
  ...
# Subtest: spawn start: initial home-bay preparation keeps phase 'ready'; leaving the staging union starts the clock exactly once
ok 77 - spawn start: initial home-bay preparation keeps phase 'ready'; leaving the staging union starts the clock exactly once
  ---
  duration_ms: 1.0125
  type: 'test'
  ...
# Subtest: render cadence: 30/60/144 Hz with a scripted visit, refit, repair and service gives identical results
ok 78 - render cadence: 30/60/144 Hz with a scripted visit, refit, repair and service gives identical results
  ---
  duration_ms: 6.90875
  type: 'test'
  ...
# (node:47815) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: repair tool rules: energy is spent only on a damaged friendly structure in range with LOS
ok 79 - repair tool rules: energy is spent only on a damaged friendly structure in range with LOS
  ---
  duration_ms: 4.700792
  type: 'test'
  ...
# Subtest: medical tool rules: a second friendly actor is healed, never self, a wall, a corpse, or past maximum
ok 80 - medical tool rules: a second friendly actor is healed, never self, a wall, a corpse, or past maximum
  ---
  duration_ms: 2.402
  type: 'test'
  ...
# (node:47816) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: event ids are stable, unique and assigned once
ok 81 - event ids are stable, unique and assigned once
  ---
  duration_ms: 23.586291
  type: 'test'
  ...
# Subtest: two same-type events in one tick get distinct ids
ok 82 - two same-type events in one tick get distinct ids
  ---
  duration_ms: 0.661083
  type: 'test'
  ...
# Subtest: ingesting the same batch twice yields no second cue
ok 83 - ingesting the same batch twice yields no second cue
  ---
  duration_ms: 0.834375
  type: 'test'
  ...
# Subtest: multiple ticks in one frame are consumed in order
ok 84 - multiple ticks in one frame are consumed in order
  ---
  duration_ms: 0.722333
  type: 'test'
  ...
# Subtest: a render frame with zero ticks mints no events
ok 85 - a render frame with zero ticks mints no events
  ---
  duration_ms: 0.982125
  type: 'test'
  ...
# Subtest: restart with reused tick numbers does not collide or resurrect events
ok 86 - restart with reused tick numbers does not collide or resurrect events
  ---
  duration_ms: 0.568708
  type: 'test'
  ...
# Subtest: target destruction is emitted once for the real transition
ok 87 - target destruction is emitted once for the real transition
  ---
  duration_ms: 72.890417
  type: 'test'
  ...
# Subtest: the event queue keeps only the newest events up to its bound
ok 88 - the event queue keeps only the newest events up to its bound
  ---
  duration_ms: 3.31075
  type: 'test'
  ...
# Subtest: queue overflow keeps the newest cue in each channel bound
ok 89 - queue overflow keeps the newest cue in each channel bound
  ---
  duration_ms: 0.465833
  type: 'test'
  ...
# Subtest: a duplicate id produces one message and one objective cue
ok 90 - a duplicate id produces one message and one objective cue
  ---
  duration_ms: 0.367417
  type: 'test'
  ...
# Subtest: two distinct destructions both appear on the local-result channel
ok 91 - two distinct destructions both appear on the local-result channel
  ---
  duration_ms: 0.132625
  type: 'test'
  ...
# Subtest: completion drops a same-frame pickup message and its cue
ok 92 - completion drops a same-frame pickup message and its cue
  ---
  duration_ms: 0.204125
  type: 'test'
  ...
# Subtest: a pickup that already played is cleared by completion and is not played again
ok 93 - a pickup that already played is cleared by completion and is not played again
  ---
  duration_ms: 0.132125
  type: 'test'
  ...
# Subtest: pause freezes lifetimes and resume expires on the remaining time
ok 94 - pause freezes lifetimes and resume expires on the remaining time
  ---
  duration_ms: 0.093667
  type: 'test'
  ...
# Subtest: oscillating around a threshold emits one HP and one energy transition
ok 95 - oscillating around a threshold emits one HP and one energy transition
  ---
  duration_ms: 0.46425
  type: 'test'
  ...
# Subtest: held empty fire refuses once on the edge and then only at the rate limit
ok 96 - held empty fire refuses once on the edge and then only at the rate limit
  ---
  duration_ms: 5.868583
  type: 'test'
  ...
# Subtest: self damage and practice destruction use different channels
ok 97 - self damage and practice destruction use different channels
  ---
  duration_ms: 2.170792
  type: 'test'
  ...
# Subtest: firing, damage and death end medkit progress without refunding or claiming 35 HP
ok 98 - firing, damage and death end medkit progress without refunding or claiming 35 HP
  ---
  duration_ms: 6.211084
  type: 'test'
  ...
# Subtest: restart clears every queue and no old message reappears
ok 99 - restart clears every queue and no old message reappears
  ---
  duration_ms: 0.089791
  type: 'test'
  ...
# Subtest: muted audio still shows every visible message
ok 100 - muted audio still shows every visible message
  ---
  duration_ms: 0.119667
  type: 'test'
  ...
# Subtest: station events and weapon cooldown stay unpresented
ok 101 - station events and weapon cooldown stay unpresented
  ---
  duration_ms: 0.068583
  type: 'test'
  ...
# Subtest: a non-simulation notice is cleared with the session
ok 102 - a non-simulation notice is cleared with the session
  ---
  duration_ms: 0.080833
  type: 'test'
  ...
# (node:47817) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: a second render of an unchanged view performs zero writes
ok 103 - a second render of an unchanged view performs zero writes
  ---
  duration_ms: 26.312875
  type: 'test'
  ...
# Subtest: the exercise result builds one restart control
ok 104 - the exercise result builds one restart control
  ---
  duration_ms: 6.919083
  type: 'test'
  ...
# Subtest: marker label stays off the resource group at 1280x720
ok 105 - marker label stays off the resource group at 1280x720
  ---
  duration_ms: 0.251916
  type: 'test'
  ...
# Subtest: hud groups stay apart and clear of the crosshair
ok 106 - hud groups stay apart and clear of the crosshair
  ---
  duration_ms: 28.123333
  type: 'test'
  ...
# Subtest: five occupied slots use a one-row medical abbreviation
ok 107 - five occupied slots use a one-row medical abbreviation
  ---
  duration_ms: 1.600667
  type: 'test'
  ...
# Subtest: a result hides movement and readiness and keeps critical health
ok 108 - a result hides movement and readiness and keeps critical health
  ---
  duration_ms: 5.66525
  type: 'test'
  ...
# Subtest: layout metrics stay on the same numbers as styles.css
ok 109 - layout metrics stay on the same numbers as styles.css
  ---
  duration_ms: 1.133875
  type: 'test'
  ...
# Subtest: touch landscapes and the narrow desktop hint stay apart
ok 110 - touch landscapes and the narrow desktop hint stay apart
  ---
  duration_ms: 358.687875
  type: 'test'
  ...
# Subtest: medium slot labels fit their container at every tested viewport
ok 111 - medium slot labels fit their container at every tested viewport
  ---
  duration_ms: 78.883958
  type: 'test'
  ...
# Subtest: touch landscape keeps HUD groups out of the aiming band
ok 112 - touch landscape keeps HUD groups out of the aiming band
  ---
  duration_ms: 21.17625
  type: 'test'
  ...
# Subtest: accepted round-1 desktop and portrait rectangles stay put
ok 113 - accepted round-1 desktop and portrait rectangles stay put
  ---
  duration_ms: 2.30175
  type: 'test'
  ...
# Subtest: notification channels at full line count miss the instruments and the crosshair
ok 114 - notification channels at full line count miss the instruments and the crosshair
  ---
  duration_ms: 9.182292
  type: 'test'
  ...
# Subtest: the HUD draws objective, local-result and refusal lines from the frame
ok 115 - the HUD draws objective, local-result and refusal lines from the frame
  ---
  duration_ms: 0.82275
  type: 'test'
  ...
# Subtest: run clock does not overlap key hints at 390px desktop width
ok 116 - run clock does not overlap key hints at 390px desktop width
  ---
  duration_ms: 0.611333
  type: 'test'
  ...
# Subtest: HUD scale and text size extremes do not intersect at the mandated viewports
ok 117 - HUD scale and text size extremes do not intersect at the mandated viewports
  ---
  duration_ms: 39.078167
  type: 'test'
  ...
# Subtest: station prompt and its meters miss the HUD and the crosshair
ok 118 - station prompt and its meters miss the HUD and the crosshair
  ---
  duration_ms: 34.648958
  type: 'test'
  ...
# Subtest: loadout editor controls stay at least 44px and scroll instead of clipping
ok 119 - loadout editor controls stay at least 44px and scroll instead of clipping
  ---
  duration_ms: 0.149959
  type: 'test'
  ...
# (node:47818) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: opening the menu while moving, firing and jetting yields an empty gameplay sample after close until fresh input arrives
ok 120 - opening the menu while moving, firing and jetting yields an empty gameplay sample after close until fresh input arrives
  ---
  duration_ms: 2.611916
  type: 'test'
  ...
# Subtest: held keys and key-repeat events do not re-trigger edges
ok 121 - held keys and key-repeat events do not re-trigger edges
  ---
  duration_ms: 0.744292
  type: 'test'
  ...
# Subtest: lost pointer capture leaves no stuck input and no double-toggled menu
ok 122 - lost pointer capture leaves no stuck input and no double-toggled menu
  ---
  duration_ms: 0.35025
  type: 'test'
  ...
# Subtest: window blur leaves no stuck input and no double-toggled menu
ok 123 - window blur leaves no stuck input and no double-toggled menu
  ---
  duration_ms: 0.280375
  type: 'test'
  ...
# Subtest: pointer-lock denial leaves no stuck input and no double-toggled menu
ok 124 - pointer-lock denial leaves no stuck input and no double-toggled menu
  ---
  duration_ms: 0.902875
  type: 'test'
  ...
# Subtest: the closing click does not fire the weapon
ok 125 - the closing click does not fire the weapon
  ---
  duration_ms: 0.391958
  type: 'test'
  ...
# Subtest: R while a focused editable element owns input does not restart
ok 126 - R while a focused editable element owns input does not restart
  ---
  duration_ms: 0.234709
  type: 'test'
  ...
# Subtest: Space on a focused button does not jump
ok 127 - Space on a focused button does not jump
  ---
  duration_ms: 1.050792
  type: 'test'
  ...
# Subtest: each exclusive transition requests audio loop stop exactly once
ok 128 - each exclusive transition requests audio loop stop exactly once
  ---
  duration_ms: 0.43425
  type: 'test'
  ...
# Subtest: mode is committed before pointer lock is released
ok 129 - mode is committed before pointer lock is released
  ---
  duration_ms: 0.311792
  type: 'test'
  ...
# Subtest: touch pointer cancel releases the joystick and does not toggle the menu
ok 130 - touch pointer cancel releases the joystick and does not toggle the menu
  ---
  duration_ms: 0.219042
  type: 'test'
  ...
# Subtest: binding map drives the help text
ok 131 - binding map drives the help text
  ---
  duration_ms: 0.176709
  type: 'test'
  ...
# (node:47819) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: missing storage, storage that throws, malformed JSON, an outdated version and out-of-range values fall back safely and never throw
ok 132 - missing storage, storage that throws, malformed JSON, an outdated version and out-of-range values fall back safely and never throw
  ---
  duration_ms: 1.932667
  type: 'test'
  ...
# Subtest: reset restores defaults
ok 133 - reset restores defaults
  ---
  duration_ms: 0.659709
  type: 'test'
  ...
# Subtest: opacity is bounded 0–60, badge derivation is value plus 10 capped at 80, high contrast forces 95 and switching it off restores the saved value
ok 134 - opacity is bounded 0–60, badge derivation is value plus 10 capped at 80, high contrast forces 95 and switching it off restores the saved value
  ---
  duration_ms: 0.582125
  type: 'test'
  ...
# Subtest: changing any preference does not alter gameplay state
ok 135 - changing any preference does not alter gameplay state
  ---
  duration_ms: 7.676542
  type: 'test'
  ...
# (node:47820) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: adapter and event ingestion do not mutate a real run
ok 136 - adapter and event ingestion do not mutate a real run
  ---
  duration_ms: 28.121541
  type: 'test'
  ...
# Subtest: depart, pickup and complete set objective and carrier state
ok 137 - depart, pickup and complete set objective and carrier state
  ---
  duration_ms: 0.367209
  type: 'test'
  ...
# Subtest: lethal failure clears carrier and instruction immediately
ok 138 - lethal failure clears carrier and instruction immediately
  ---
  duration_ms: 1.119792
  type: 'test'
  ...
# Subtest: fractional positive hp is not dead or zero
ok 139 - fractional positive hp is not dead or zero
  ---
  duration_ms: 0.148667
  type: 'test'
  ...
# Subtest: unknown values stay unknown
ok 140 - unknown values stay unknown
  ---
  duration_ms: 0.163083
  type: 'test'
  ...
# Subtest: equipment view matches each default loadout
ok 141 - equipment view matches each default loadout
  ---
  duration_ms: 0.291958
  type: 'test'
  ...
# Subtest: repair and medical report selection, energy funding and rejection
ok 142 - repair and medical report selection, energy funding and rejection
  ---
  duration_ms: 0.958375
  type: 'test'
  ...
# Subtest: held jet at empty energy does not report thrust
ok 143 - held jet at empty energy does not report thrust
  ---
  duration_ms: 0.185917
  type: 'test'
  ...
# Subtest: online, roster and chat stay disabled while station presentation is on
ok 144 - online, roster and chat stay disabled while station presentation is on
  ---
  duration_ms: 0.248541
  type: 'test'
  ...
# Subtest: carrying snapshot without a pickup event still points home
ok 145 - carrying snapshot without a pickup event still points home
  ---
  duration_ms: 1.814708
  type: 'test'
  ...
# Subtest: completion and failure remove the carrier instruction and freeze the final time
ok 146 - completion and failure remove the carrier instruction and freeze the final time
  ---
  duration_ms: 0.83525
  type: 'test'
  ...
# Subtest: lethal self-blast on the capture tick displays failure
ok 147 - lethal self-blast on the capture tick displays failure
  ---
  duration_ms: 0.54475
  type: 'test'
  ...
# Subtest: zero ammo, zero energy and fractional hp stay distinct
ok 148 - zero ammo, zero energy and fractional hp stay distinct
  ---
  duration_ms: 0.917084
  type: 'test'
  ...
# Subtest: repeated views do not alter run time, flags, position or inventory
ok 149 - repeated views do not alter run time, flags, position or inventory
  ---
  duration_ms: 0.154125
  type: 'test'
  ...
# Subtest: result view carries the elapsed time and one restart action
ok 150 - result view carries the elapsed time and one restart action
  ---
  duration_ms: 0.627875
  type: 'test'
  ...
# Subtest: repair tool displays energy and the real rejection
ok 151 - repair tool displays energy and the real rejection
  ---
  duration_ms: 0.277333
  type: 'test'
  ...
# (node:47821) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: selecting or editing NEXT leaves the live kit, resources, position, clock and phase
ok 152 - selecting or editing NEXT leaves the live kit, resources, position, clock and phase
  ---
  duration_ms: 3.528167
  type: 'test'
  ...
# Subtest: editing the currently equipped preset does not change the live kit
ok 153 - editing the currently equipped preset does not change the live kit
  ---
  duration_ms: 0.552
  type: 'test'
  ...
# Subtest: F at an eligible station commits on tick 42 and the view shows refit progress then the kit
ok 154 - F at an eligible station commits on tick 42 and the view shows refit progress then the kit
  ---
  duration_ms: 6.03475
  type: 'test'
  ...
# Subtest: F pressed twice yields one transaction and one result line
ok 155 - F pressed twice yields one transaction and one result line
  ---
  duration_ms: 1.026625
  type: 'test'
  ...
# Subtest: an already equipped preset shows the supply line and still receives supply
ok 156 - an already equipped preset shows the supply line and still receives supply
  ---
  duration_ms: 1.381458
  type: 'test'
  ...
# Subtest: pause, departure, damage and death on the commit tick cancel once and keep the kit
ok 157 - pause, departure, damage and death on the commit tick cancel once and keep the kit
  ---
  duration_ms: 4.218709
  type: 'test'
  ...
# Subtest: Light at 50 HP refits to Heavy at 50 / 200 and Heavy at 120 refits to Light at 100 / 100
ok 158 - Light at 50 HP refits to Heavy at 50 / 200 and Heavy at 120 refits to Light at 100 / 100
  ---
  duration_ms: 2.811375
  type: 'test'
  ...
# Subtest: energy 0.35 stays 0.35 on the commit tick
ok 159 - energy 0.35 stays 0.35 on the commit tick
  ---
  duration_ms: 0.630458
  type: 'test'
  ...
# Subtest: a newly acquired mortar pool shows its real empty count
ok 160 - a newly acquired mortar pool shows its real empty count
  ---
  duration_ms: 0.6615
  type: 'test'
  ...
# Subtest: each real refusal is one sentence and the higher-precedence reason wins
ok 161 - each real refusal is one sentence and the higher-precedence reason wins
  ---
  duration_ms: 5.4525
  type: 'test'
  ...
# Subtest: automatic refit is off by default and one visit starts one transaction
ok 162 - automatic refit is off by default and one visit starts one transaction
  ---
  duration_ms: 1.167958
  type: 'test'
  ...
# Subtest: a menu suit choice does not reset the run and Restart applies it as spawn grants
ok 163 - a menu suit choice does not reset the run and Restart applies it as spawn grants
  ---
  duration_ms: 0.445958
  type: 'test'
  ...
# Subtest: changing the preset during a refit cancels with preset changed and keeps the kit
ok 164 - changing the preset during a refit cancels with preset changed and keeps the kit
  ---
  duration_ms: 0.1285
  type: 'test'
  ...
# Subtest: an illegal editor edit is not saved and names the validator reason
ok 165 - an illegal editor edit is not saved and names the validator reason
  ---
  duration_ms: 0.31875
  type: 'test'
  ...
# Subtest: F and I are ignored while the menu, editor or an editable element owns input
ok 166 - F and I are ignored while the menu, editor or an editable element owns input
  ---
  duration_ms: 0.731542
  type: 'test'
  ...
# Subtest: the editor mode clears held inputs on open and the closing click does not fire
ok 167 - the editor mode clears held inputs on open and the closing click does not fire
  ---
  duration_ms: 0.176375
  type: 'test'
  ...
# Subtest: a cancelled touch refit does not request a refit and a completed press does
ok 168 - a cancelled touch refit does not request a refit and a completed press does
  ---
  duration_ms: 0.196625
  type: 'test'
  ...
# (node:47822) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: slot selection: keys 1-5 select filled slots and never change suit, position, HP, energy or ammo
ok 169 - slot selection: keys 1-5 select filled slots and never change suit, position, HP, energy or ammo
  ---
  duration_ms: 4.285709
  type: 'test'
  ...
# Subtest: switching cannot bypass cadence: cooldown and shot index persist across holster
ok 170 - switching cannot bypass cadence: cooldown and shot index persist across holster
  ---
  duration_ms: 32.885958
  type: 'test'
  ...
# Subtest: chaingun spin-up: no round before 0.30 s and then one round every 12 ticks
ok 171 - chaingun spin-up: no round before 0.30 s and then one round every 12 ticks
  ---
  duration_ms: 2.340458
  type: 'test'
  ...
# Subtest: chaingun spread determinism: indices 0..31 match the section 6 formula and repeat every 16
ok 172 - chaingun spread determinism: indices 0..31 match the section 6 formula and repeat every 16
  ---
  duration_ms: 0.889709
  type: 'test'
  ...
# Subtest: chaingun no tunnelling: a 425 m/s round cannot pass through a target or terrain
ok 173 - chaingun no tunnelling: a 425 m/s round cannot pass through a target or terrain
  ---
  duration_ms: 0.574375
  type: 'test'
  ...
# Subtest: chaingun inheritance: round velocity is aim direction times 425 plus shooter velocity
ok 174 - chaingun inheritance: round velocity is aim direction times 425 plus shooter velocity
  ---
  duration_ms: 0.279541
  type: 'test'
  ...
# Subtest: grenade pre-arm bounce uses the section 6 velocity and deals no damage
ok 175 - grenade pre-arm bounce uses the section 6 velocity and deals no damage
  ---
  duration_ms: 0.411
  type: 'test'
  ...
# Subtest: grenade post-arm detonation: the first collision at or after 1.0 s detonates once
ok 176 - grenade post-arm detonation: the first collision at or after 1.0 s detonates once
  ---
  duration_ms: 0.3375
  type: 'test'
  ...
# Subtest: mortar timing and size: arms at 2.0 s with a 20 m 160 HP blast
ok 177 - mortar timing and size: arms at 2.0 s with a 20 m 160 HP blast
  ---
  duration_ms: 5.414875
  type: 'test'
  ...
# Subtest: resting arm: a shell at rest detonates on the tick its arming time arrives
ok 178 - resting arm: a shell at rest detonates on the tick its arming time arrives
  ---
  duration_ms: 0.517334
  type: 'test'
  ...
# Subtest: lifetime detonation: an airborne shell detonates once at 10 s
ok 179 - lifetime detonation: an airborne shell detonates once at 10 s
  ---
  duration_ms: 0.204125
  type: 'test'
  ...
# Subtest: grenade jump and mortar jump: self-blast damage and impulse follow suit mass
ok 180 - grenade jump and mortar jump: self-blast damage and impulse follow suit mass
  ---
  duration_ms: 0.565791
  type: 'test'
  ...
# Subtest: owner grace: a young shell misses its owner but its blast still hurts
ok 181 - owner grace: a young shell misses its owner but its blast still hurts
  ---
  duration_ms: 0.461458
  type: 'test'
  ...
# Subtest: nominal range: 45-degree grenade and mortar land within 2% of the flat-ground figures
ok 182 - nominal range: 45-degree grenade and mortar land within 2% of the flat-ground figures
  ---
  duration_ms: 23.577
  type: 'test'
  ...
# Subtest: shield diversion: hostile damage spends energy first and overflow reaches HP
ok 183 - shield diversion: hostile damage spends energy first and overflow reaches HP
  ---
  duration_ms: 0.19
  type: 'test'
  ...
# Subtest: shield upkeep contention: shield and jets share one pool and do not oscillate at empty
ok 184 - shield upkeep contention: shield and jets share one pool and do not oscillate at empty
  ---
  duration_ms: 3.036166
  type: 'test'
  ...
# Subtest: shield self-blast bypass and lockout: own blast ignores shield and depletion locks reactivation
ok 185 - shield self-blast bypass and lockout: own blast ignores shield and depletion locks reactivation
  ---
  duration_ms: 0.936792
  type: 'test'
  ...
# Subtest: shield legality: a light suit cannot toggle the shield
ok 186 - shield legality: a light suit cannot toggle the shield
  ---
  duration_ms: 0.09225
  type: 'test'
  ...
# Subtest: repair and medical fire with no target spends nothing
ok 187 - repair and medical fire with no target spends nothing
  ---
  duration_ms: 0.781791
  type: 'test'
  ...
# Subtest: render cadence: 30/60/144 Hz with all four weapons and shield match
ok 188 - render cadence: 30/60/144 Hz with all four weapons and shield match
  ---
  duration_ms: 22.3585
  type: 'test'
  ...
1..188
# tests 188
# suites 0
# pass 188
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 756.529333
```
