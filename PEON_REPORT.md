# PEON_REPORT — UI-5 Repair drill presentation

Branch `peon/lf-ui5`. UI-6 was not started. No push.

## Commit

`git commit` did not run. The sandbox refused the index lock:

```
fatal: Unable to create '/Users/llm/projects/longfeud/.git/worktrees/longfeud-lf-ui5/index.lock': Operation not permitted
```

The changes and this report are plain files in the worktree. No new `.git` directory, no remote and no push was attempted.

## What changed

The repair drill now has a menu entry and a HUD. The simulation is the existing one. `public/stations.js`, `public/combat.js` and `public/game.js` were not modified. No second repair loop was added, and no repair rate, threshold or station HP constant was changed.

- `public/index.html`: two buttons after Loadout. Nothing else in `#menu` was edited.
- `public/styles.css`: a 44px minimum only on those two buttons, plus the drill station bar and the recharge line. The station line uses `font-variant-numeric: tabular-nums`, the same treatment as the other changing HUD values. `.quiet-button` is unchanged.
- `public/main.js`: Repair drill calls `startRepairDrill`, clears the presentation and held input, faces the station, and enters play. While `game.mode` is `repair-drill`, Restart and R call `startRepairDrill` again. Return to flag exercise calls `restartExercise(player, game, book.selected())` and stays on the briefing. A death in the drill pauses to that menu and does not open the flag result. `longFeudDiagnostics()` adds `drillComplete`.
- `public/ui/state.js`: drill kicker, objective, live station numbers and the one `Release to recharge` field.
- `public/ui/events.js`: `repair_drill_complete` becomes one local result, `Home station online`, for 2.5 seconds.
- `public/ui/hud.js`: paints that view. `layoutBands` adds the station bar only when `options.drill === true`, after the identity tune. The default 1280×720 layout is unchanged (`resource.y === 408`).
- `tests/ui-repair-drill.test.mjs`: ten tests on `stepSimulation` / `startRepairDrill`. Stations and combat are not mocked.
- `docs/hud-ui/IMPLEMENTATION_NOTES.md`, `docs/HANDOFF.md`, `README.md`: UI-5 built versus what was verified. The in-menu control grid still says `R Restart the exercise`, because that copy was left untouched.

Suit buttons stay on the selected NEXT preset. The drill itself still spawns Medium. Return uses the book selection, not the Medium preset `startRepairDrill` writes onto the player.

## Menu markup

Inserted immediately after the existing Loadout button. The Loadout line was already there.

```html
      <button id="open-loadout" class="quiet-button" type="button">Loadout</button>
      <button id="open-repair-drill" class="quiet-button" type="button">Repair drill</button>
      <button id="return-exercise" class="quiet-button" type="button" hidden>Return to flag exercise</button>
```

`#return-exercise` stays hidden until the briefing is open and `game.mode === 'repair-drill'`.

## Existing assertions edited

None. The previous tests were not modified.

## Why

UI-5 is presentation only. Flag exercise copy, the run clock, the target count, the flag marker and the flag result stay off during the drill. Station HP, the online latch and the recharge line are read from the live station and the live player each frame. One `repair_drill_complete` event produces one notification. Further repair does not produce another, and a flag time is never stored.

## How it was verified

No browser window was opened. `public/standalone.html` was not regenerated and was not hand-edited.

`node_modules/esbuild` is absent. `import('esbuild')` fails:

```
esbuild-absent
ERR_MODULE_NOT_FOUND
```

`node --check` on `public/main.js`, `public/ui/state.js`, `public/ui/events.js`, `public/ui/hud.js` and `tests/ui-repair-drill.test.mjs` printed `syntax-ok`.

`npm test` is `node --test tests/*.test.mjs`. Tail of the run after the station line gained `tabular-nums`:

```
# Subtest: shield legality: a light suit cannot toggle the shield
ok 202 - shield legality: a light suit cannot toggle the shield
  ---
  duration_ms: 0.137709
  type: 'test'
  ...
# Subtest: repair and medical fire with no target spends nothing
ok 203 - repair and medical fire with no target spends nothing
  ---
  duration_ms: 0.589125
  type: 'test'
  ...
# Subtest: render cadence: 30/60/144 Hz with all four weapons and shield match
ok 204 - render cadence: 30/60/144 Hz with all four weapons and shield match
  ---
  duration_ms: 35.761667
  type: 'test'
  ...
1..204
# tests 204
# suites 0
# pass 204
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 597.729584
```

That is 194 existing tests plus the 10 new drill tests. The new file steps the real sim until the home station is online and until it is full, checks the view HP against `station.hp`, counts one `Release to recharge` line, counts one `Home station online` local result, damages the live station below 150 HP and checks the operational latch, restarts the drill, returns onto the selected Heavy preset, commits a refit on the 42-tick path, and checks the drill rectangles at all seven viewports against the other HUD groups, `touchControlRects`, and the 35–65% aiming band.

The objective rectangle already overlapped the notice before this pass. The drill station, its line, its bar and its tick do not. The mode line and the objective stay out of the aiming band. Clock and objective do not gain a new overlap.

Held fire at empty energy can still add a few floating-point ulps of station HP. The test allows less than 0.0001 HP of that dust and requires the settled HP to survive release.

`createInput` was not booted. The clear of held input is the `input.clear()` call inside `clearRunPresentation`, which drill entry, drill restart and return all use. The tests lock that call from `public/main.js` source.

## Open questions

- UI-6 was not started.
- Painted size of the two menu buttons was not measured. The stylesheet sets `min-width` and `min-height` to 44px on those two ids only.
- The briefing control grid still says `R Restart the exercise`. README and the pause path describe the drill branch. The in-menu sentence was left as required.
- A death inside the drill is wired to pause onto the briefing. That path was not driven through a document.
