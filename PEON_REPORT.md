# PEON_REPORT — UI-10 release readability

Branch `peon/lf-ui10`. Polish only. No simulation files were edited (`combat.js`, `weapons.js`, `loadouts.js`, `physics.js`, `game.js`, `stations.js`, `collision.js`, `world-layout.js`). `#menu` markup was not edited. `public/standalone.html` was not hand-edited. Not pushed.

## Commit

`git add` and `git commit` did not run. Creating the worktree index lock failed:

```
fatal: Unable to create '/Users/llm/projects/longfeud/.git/worktrees/longfeud-lf-ui10/index.lock': Operation not permitted
```

The changes and this report are plain files in the worktree. No new `.git` directory, no remote, and no push. The foreman needs to commit.

## What changed, and why

1. Failed result. The cyan wireframe is the shared blast mesh from `impact()`. Its age does not advance once failure freezes `dt`, and a disc at the feet can contain the camera. Inside that mesh, or inside the front-sided terrain, the view is the flat sky colour. `retireEffects()` now drops every effect mesh from `failAttempt` and `openResult`. The camera uses the last alive eye, clamped to `heightAt + 0.5` by `failedViewEye`. Pitch and yaw are unchanged. Death rules are unchanged.

2. HP and ENERGY bars. Touch landscape and tight stacks had `display:none` on the tracks, so only the numbers remained. Corner and stacked tracks are 3px, `display:block`, including tight. Desktop side-by-side stays 8px. Corner meters are 12px and the tight corner pack line is 11px so the groups still sit at `resource.y === 56`.

3. Equipment header. The DOM order was already name, count, kind, readiness, medkit. Corner flex `order` painted readiness first and pushed the count past the medkit (`READY Disc launcher … MED 1 15`). A later rule sets order name, count, readiness, medkit. The medkit keeps `margin-left: auto`. The name may still drop when the row is short.

4. Scale and text. Stored HUD scale is 94–150% and stored text size is 85–200%. Sliders match. The stored value stays the request. `layoutBands` clamps only the part above 100%. Grown boxes scale about their centres, then `separateGrown` pushes a flush stack apart inside the viewport, and the largest clear factor is what the HUD uses. The settings line is `150% (limited to 118% on this screen)` at 3440×1440 and at 1920×1080. At 390×780, text 200% is `200% (limited to 106% on this screen)`. The frame writes that sentence through `writeText`, so an unchanged sentence does not replace the text node. `syncSettingsForm` sets the slider values and does not overwrite the sentence with the bare percent. Paint `transform: scale` covers resources, equipment, objective and clock. Hint, notice, station and channel notes follow the model boxes. Their glyphs are not transform-scaled.

5. Dialogs over the menu. Settings and the loadout editor paint an opaque `rgb(var(--hud-backing-ink))` surface, which wins over the 90% token. While either dialog is open, `body.dialog-over-menu` sets `#menu { visibility: hidden }`. Opening Settings sets `#menu` and `#topbar` inert. Close clears both, then removes the veil class, then returns focus to `#open-settings`. `#hud-settings` stays inside `#game`, so it is not put on the loadout chrome inert list. The opaque surface is also used over live gameplay, because a phone panel can cover HUD text. The menu card is already hidden during play.

6. Favicon. `public/index.html` links an inline SVG data URI (cyan chevron, amber triangle, `#101820`). No `favicon.ico` request. The exporter reads `index.html` and does not strip `rel="icon"`. The standalone file was not regenerated: `node_modules/esbuild` is absent.

7. Full repair, energy near zero. `composeFieldCopy` in the HUD, not in `stations.js`. A selected tool whose rejection is `full` shows only `Already full`. `Stop equipment use`, low-energy notes, the LOW ENERGY flag and `Release to recharge` are dropped. `Stop equipment use` remains when a usable tool is actually starved, and when skiing with energy left. At most one low-energy line. The stations test still reads the activity sentence from `stationPrompt`.

8. Touch Refit. It sits in a row above the touch actions, right edge on Medkit, gap equal to the touch button gap. On 568×320 the station strip stops 4px before that cell. It stays hidden when there is no station prompt, and on a fine pointer.

9. `tests/ui-equipment.test.mjs` and `tests/ui-repair-drill.test.mjs` include 3440×1440 and 1024×768. The loops already cover exercise and drill, three suits, and both packs.

10. High contrast. No code change. `liveBacking` sets live and badge backing to 0.95 while the palette is `high`, and does not overwrite the saved slider. Leaving high contrast restores the saved opacity and removes `hud-contrast`. Confirmed by the existing preferences test named `opacity is bounded 0–60, badge derivation is value plus 10 capped at 80, high contrast forces 95 and switching it off restores the saved value`.

## Existing assertions edited

`tests/ui-hud.test.mjs` only:

- `PREFERENCE_RANGES.hudScale.max` expected `1`, now `1.5`
- `PREFERENCE_RANGES.textScale.max` expected `1`, now `2`

Those two were false once the stored ranges moved. No other existing assertion was edited.

## How it was verified

`npm test` from this worktree, re-run after the readout and Settings-inert edits. 218 tests, 0 failures. Scale probe (not part of `npm test`, from the earlier run):

```
3440x1440 hud 150% (limited to 118% on this screen) 1.182 text 100% 1
1920x1080 hud 150% (limited to 118% on this screen) 1.182 text 100% 1
390x780 hud 100% 1 text 200% (limited to 106% on this screen) 1.058
```

`npm test` tail:

```
# Subtest: render cadence: 30/60/144 Hz with all four weapons and shield match
ok 218 - render cadence: 30/60/144 Hz with all four weapons and shield match
  ---
  duration_ms: 34.716167
  type: 'test'
  ...
1..218
# tests 218
# suites 0
# pass 218
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 951.702292
```

## Open questions

- Not opened in a browser. The failed world, wireframe removal, bars, header order, scale label, dialog opacity and Refit were not watched on a painted page.
- Not tried on a real phone or a real 3440×1440 panel.
- High-contrast 95% backing and the opaque dialogs were not checked against bright slopes, dark outposts or busy scenes.
- `npm run export` was not run. `public/standalone.html` does not yet contain the icon.
- Hint, notice, station and channel-note glyphs do not receive the grow transform.
- The touch-landscape notice may still meet the crosshair box. It is allowed in the aiming band. The Refit button does not intersect that box.
