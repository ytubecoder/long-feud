# PEON_REPORT — UI-4 station and queued-loadout interface

Branch `peon/lf-ui4`. Milestone C interface increment UI-4, plus the two C-owned prerequisites it gates on: saved presets, and migration away from in-place suit resets. UI-5 and UI-6 were not started.

Round 2 (the seven presentation defects) is `197efbc`. This revision fixes the two regressions that review found after that commit, at touch 390×780, before any station is near, on all three suits.

`npm test` after this revision: 194 tests, 0 failures, 0 skipped, `duration_ms` 558.482583. Headless Chrome cannot start in this sandbox, so this revision was not remeasured in a browser. The layout test below is what catches the 1px intersection.

## Revision — stacked gap and medkit count

A. `#hud-equipment` bottom was 488 and `#hud-resources` top was 487. The stack formula places equipment with `--hud-compact-resource` (88) plus a 4px gap. The painted resource box was 93px: the suit row is a baseline flex line of a 28px speed, an 18px suit and a 14px unit, and that strut is 33px rather than 28. 88 + 4 − 93 = −1. The model still used 88, so `rectsOverlap` on the model rectangles stayed false.

The suit row is now `align-items: center` and `height: 28px`. Meter rows are `height: 20px`. `body.hud-stacked #hud-resources` is `height: var(--hud-compact-resource)`, so the border box cannot grow past the formula. The model rectangles are unchanged: touch 390×780 resource y 492 height 88, equipment y 448 height 40. The painted gap is the 4px stack gap, which is at least 2. Desktop 1280×720 resource y stays 408.

The test `stacked equipment and resources keep at least 2px, and a 1px intersection fails` builds the reviewed pair (equipment bottom 488, resource top 487) and requires `separatedBy(..., 2)` to be false for that 1px intersection and for a 0px touch. It then paints the stacked border boxes from the stylesheet at touch 390×780 and 360×640 and at desktop 390×780, 390×720 and 667×375.

B. `body.hud-stack-slim`, `body.hud-tight` and `body.hud-corner` set `.hud-medkit` to `display: none`. Touch 390×780 is slim, so `MEDKIT 1` was written and then hidden. Slim, tight and corner now keep the count on the first equipment row as `MED 1` (healing uses `MED 40%` / `MED HEAL`, empty uses `MED 0`). Side-by-side and the full stacked line still read `MEDKIT 1`. No stylesheet rule sets `.hud-medkit` to `display: none`. The chip is reserved in the stacked slot budget (`medkitChip` 60, name cap shrinks so the 12px labels still fit). Corner slots stay on their own row.

The test `the medkit count is visible at every verified viewport` renders a count of 1 at desktop 1280×720, 1920×1080, 1024×768, 667×375, 390×780 and 390×720, and at touch 844×390, 932×430, 667×375, 568×320, 390×780 and 360×640.

Station prompt and Refit rectangles were not moved. Touch 390×780 station 35,602.8 320×36, Refit 87,404 60×44. Touch 844×390 station 414,276.6 320×36, Refit 218,338 60×44. Touch 932×430 station 224,338 280×84, Refit 164,378 60×44. Touch 568×320 station 280,208 280×32, Refit 176,164 60×44. These match the positions accepted after round 2.

`public/stations.js`, `public/loadouts.js`, `public/game.js`, `tests/ui-events.test.mjs` and `public/standalone.html` were not edited.

### npm test tail

```
ok 192 - shield legality: a light suit cannot toggle the shield
ok 193 - repair and medical fire with no target spends nothing
ok 194 - render cadence: 30/60/144 Hz with all four weapons and shield match
1..194
# tests 194
# suites 0
# pass 194
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 558.482583
```

## Git

`git add` of the explicit paths was refused. No commit was made:

```
fatal: Unable to create '/Users/llm/projects/longfeud/.git/worktrees/longfeud-lf-ui4/index.lock': Operation not permitted
```

Nothing was pushed. The branch was not switched. No second attempt was made, and no new `.git` directory or remote was created. The revision and this report are plain files in the worktree. The foreman commits.

## Round 2 — what changed

1. Touch Refit overlap and the 16px page overflow. `#touch-refit` was `position: absolute; right: 1rem` inside `.touch-actions`, which is also `right: 1rem`, so on a wrapped portrait row it sat on Fire and Next at [298, 627, 60, 44]. `placeRefit` now parks a 60×44 box, then 44×44, clear of the six real button rectangles and the HUD groups. At 390×780, 844×390, 932×430 and 568×320 the model keeps that box off every touch control and HUD group. The minimum is 44×44. The painted rule `max-width: calc(100vw - 9.5rem)` is gone. While playing, `#touch-controls` is `position: absolute; inset: 0; overflow: hidden`, and each button is `position: absolute` at the model rectangle. `#hud`, `#game` and `#topbar` use `overflow: hidden`, and the wordmark can shrink (`min-width: 0`). The measured overflow was `scrollWidth` 406 on a 390px viewport, which is 16px, the same 1rem as the old `right: 1rem` inset. A right-anchored shrink-to-fit row whose max-width is `calc(100vw - 9.5rem)` does not by itself pass the layout viewport when `100vw` equals that viewport, and the HUD backing on the stacked groups ends near 398px rather than 406. The measured Refit box ended at x=358, so Refit was not the wide element. The `100vw` touch cap and the nested `right: 1rem` on Refit are removed, and the touch layer, HUD, game and top bar contain their descendants so they cannot grow `document.scrollWidth`. This was not remeasured in a browser.

2. Station prompt too narrow, labels overprinting. The old fallback was 140×72 at 390×780 and 64×72 at 568×320, so "Supplying" and "Ready" occupied the same pixels and the short landscape wrapped one word per line. `placeStation` now tries labelled boxes from 280×84 down to 220×72, with the short names Supply, Refit and Repair (ink minimums 44, 36 and 44). When those do not fit, the prompt is one nowrap line plus three 4px unlabeled bars, and the box is at least 200px wide. Long meter text goes to `aria-valuetext`, not the label. On a short coarse landscape the only free strip under the aiming band is shared with the three notes: the notes narrow and the prompt stays at least 200px. At 568×320 the prompt is 280×32. Meter labels are hidden in that compact form, so no prompt text sits on other prompt text. The prompt still misses the other HUD groups, the touch controls and the central aiming band.

3. Layout tests that passed while the browser failed. `touchControlRects` now returns the joystick, the actions box and six button rectangles (Ski, Jets, Fire, Next, Shield, Medkit), with width `max(floor, ceil(label.length * 8 + 16))`. The station search no longer returns a box narrower than its content. The new test `touch Refit and the station prompt keep a readable box at the reviewed viewports` covers touch 390×780, 844×390, 932×430 and 568×320, and desktop 1280×720, 1920×1080 and 667×375. It checks station width, compact versus labelled meter text, and Refit clearance. Shield and Medkit are 64px rather than the old uniform 60px, so the actions box at 568×320 moved from x=148 width 404 to x=140 width 412. That did not move the notice. The notice stayed at y=117.2. The new station occupies the strip the marker used to escape into, so `placeMarker` kept a box that overlapped the notice and the two landscape tests failed. `placeMarker` now tries a flush gap under the notice and steps clear of Refit, the notes and the buttons. Those existing tests pass again. Their assertions were not weakened.

4. Selected preset. `paintEditor` sets the pressed preset's text to `<name> selected`. The others keep the name. CSS adds `border: 2px solid var(--hud-ink)` on `#hud-loadout .loadout-presets button[aria-pressed=true]`. The selected state is the border plus the word "selected", not a colour change alone. Test: `the pressed preset reads selected and is not colour alone`.

5. Repeated suit name. `refitOffer` returns `F — Refit: Heavy` when the preset name equals the suit name, and `F — Refit: Raid (Heavy)` when they differ. The live prompt already reads `book.selected()`, so a renamed preset shows the new name. `queuePreset` ignores a name-only change, so the test goes through the preset book. Test: `the refit offer names the suit once when the preset uses that name`.

6. Refit result line. `refit_committed` is presented as `refit.complete` on the local-result channel with the text `Refit complete`. `refit_cancelled` is presented as `refit.cancelled` with `Refit cancelled: <sentence>`. Both live 2.5 seconds, so the line is still shown at 2.0 seconds and is gone at 2.5. `station_denied`, `repair_drill_started` and `station_destroyed` stay on the other channel. Test: `refit complete and refit cancelled each stay on the local-result line for two seconds`.

7. Editor checkbox. `#hud-loadout input[type=checkbox]` is `appearance: none`, 44×44, with `border: 2px solid var(--hud-ink)` and a transparent background. The checked state draws a ✓ in the same ink. The empty box is no longer a blank dark square.

Other `#menu` markup was not edited. `public/stations.js`, `public/loadouts.js`, `public/game.js`, `tests/ui-events.test.mjs` and `public/standalone.html` were not edited.

## Git

The first UI-4 commit was blocked by the sandbox (`index.lock`: Operation not permitted). The foreman later committed that build as `2d89dca`. This revision's `git add` of the explicit paths was refused the same way, and no commit was made:

```
fatal: Unable to create '/Users/llm/projects/longfeud/.git/worktrees/longfeud-lf-ui4/index.lock': Operation not permitted
```

Nothing was pushed. The branch was not switched. No second attempt was made, and no new `.git` directory or remote was created. The revision and this report are plain files in the worktree. The foreman commits.

## Earlier UI-4 report

The sections below are the original UI-4 report. The test count and the "not opened in a browser" sentences there describe the first build, before this revision.

## Git (first attempt)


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

Command: `npm test` (`node --test tests/*.test.mjs`), run after this revision.

Result: 192 tests, 0 failures, 0 skipped, `duration_ms` 501.159584. That is the previous 188 plus four tests: the reviewed viewports, the pressed preset, the offer line, and the refit-result lifetime.

Headless Chrome was tried once for this revision and did not start:

```
sandbox_extension_issue_file_to_process failed for /Applications/Google Chrome.app: 1 (Operation not permitted)
bootstrap_check_in org.chromium.crashpad.child_port_handshake: Permission denied (1100)
FATAL: base/apple/mach_port_rendezvous_mac.cc: Check failed: kr == KERN_SUCCESS. bootstrap_check_in com.google.Chrome.MachPortRendezvousServer: Permission denied (1100)
```

No local browser window was opened. Playwright did not connect. The layout claims above are from `layoutBands` and `npm test`, not from a painted page.

esbuild check from the first build, still true in this worktree:

```
ESBUILD_DIR=no
ESBUILD_IMPORT=ERR_MODULE_NOT_FOUND Cannot find package 'esbuild' imported from /Users/llm/.peon/worktrees/longfeud-lf-ui4/[eval1]
```

## npm test tail

Command: `npm test`. The suite prints TAP for all 192 tests. The tail is:

```
# Subtest: render cadence: 30/60/144 Hz with all four weapons and shield match
ok 192 - render cadence: 30/60/144 Hz with all four weapons and shield match
  ---
  duration_ms: 23.919708
  type: 'test'
  ...
1..192
# tests 192
# suites 0
# pass 192
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 501.159584
```
