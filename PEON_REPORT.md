# PEON_REPORT — UI-10 revision

Branch `peon/lf-ui10`. This revision fixes the two review defects only. No simulation files were edited (`combat.js`, `weapons.js`, `loadouts.js`, `physics.js`, `game.js`, `stations.js`, `collision.js`, `world-layout.js`). No existing assertion was edited. Not pushed. Branch was not switched.

Round 1 is already on this branch as `8b19d74` (`foreman adopt: commit grok peon work`). The dirty files below are the revision on top of that commit.

## Commit

`git add` did not run. Creating the worktree index lock failed:

```
fatal: Unable to create '/Users/llm/projects/longfeud/.git/worktrees/longfeud-lf-ui10/index.lock': Operation not permitted
```

The revision and this report are plain files in the worktree. The commit was not retried. No new `.git` directory, no remote, and no push. The foreman needs to commit.

Dirty paths:

- `docs/hud-ui/IMPLEMENTATION_NOTES.md`
- `public/styles.css`
- `public/ui/hud.js`
- `tests/ui-hud.test.mjs`
- `PEON_REPORT.md`

## What changed, and why

1. HUD scale. A factor above 1 scales each tuned box from the screen edge nearest its centre. The clock stays above the instruction. A readout that still meets that column slides to the side of the column when the side fits. `settleAnchored` pushes any overlap that remains toward the outer box, inside the safe margin. The factor drops only when a group still cannot fit. A 390×780 phone stays clamped.

2. Station sentence. `Station destroyed — Repair required` is not ellipsised. The strip widens up to the Refit cell when that width holds the sentence on one line. Otherwise the line wraps to at most two lines. A compact wrapped strip uses a 12px line height so both lines stay in the box. Channel notes wrap and do not use an ellipsis. Meter labels under the sentence still ellipsis.

## Existing assertions edited

None in this revision.

## How it was verified

`npm test` from this worktree (`node --test tests/*.test.mjs`). 220 tests, 0 failures. The two new tests are `large screens reach the requested HUD scale when the groups fit` (ok 136) and `station strip fits the destroyed sentence at the touch viewports` (ok 137).

Scale probe, same process, before the suite:

```
3440x1440 hud 1.5 text 1 inset 0 coarse false => eff 1.500 / 1.000 hits CLEAR
3440x1440 hud 1.5 text 2 inset 0 coarse false => eff 1.500 / 2.000 hits CLEAR
1920x1080 hud 1.5 text 1 inset 0 coarse false => eff 1.500 / 1.000 hits CLEAR
2560x1440 hud 1.5 text 1 inset 0 coarse false => eff 1.500 / 1.000 hits CLEAR
390x780 hud 1 text 2 inset 0 coarse true => eff 1.000 / 1.000 hits CLEAR
390x780 hud 1.5 text 2 inset 0 coarse true => eff 1.000 / 1.000 hits CLEAR
```

Station sentence at scale 1, coarse pointer:

```
568x320 lines 2 [Station destroyed — Repair | required] ink 191.9, 59.0 line 192x24
844x390 lines 1 [Station destroyed — Repair required] ink 258.3 line 312x14
932x430 lines 2 [Station destroyed — Repair | required] ink 191.9, 59.0 line 212x28
390x780 lines 1 [Station destroyed — Repair required] ink 258.3 line 272x14
```

`npm test` tail:

```
# Subtest: render cadence: 30/60/144 Hz with all four weapons and shield match
ok 220 - render cadence: 30/60/144 Hz with all four weapons and shield match
  ---
  duration_ms: 42.155
  type: 'test'
  ...
1..220
# tests 220
# suites 0
# pass 220
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 1692.354625
```

## Open questions

- Not opened in a browser. The scale and the wrapped station sentence were not watched on a painted page.
- Not tried on a real phone or a real 3440×1440 panel.
- Hint, notice, station and channel-note glyphs do not get the grow transform. Only the four painted groups do.
- Touch-landscape notice may still meet the crosshair box. That was left as it was.
