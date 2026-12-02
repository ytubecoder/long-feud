# PEON_REPORT — UI-5 presentation revision

Branch `peon/lf-ui5`. UI-6 was not started. No push.

## Commit

`git commit` did not run. The sandbox refused the index lock:

```
fatal: Unable to create '/Users/llm/projects/longfeud/.git/worktrees/longfeud-lf-ui5/index.lock': Operation not permitted
```

`git add` of the eight paths failed on that lock, so nothing was staged. No retry, no new `.git`, no remote and no push. The revision and this report are plain files on `peon/lf-ui5`, on top of `e55de3a`.

## Items

1. Station line. `stations.drill.text` prints whole hit points. The value is `Math.floor(hp)`. A full station prints `maxHp`. A station that is not operational never prints 150 before the latch is true: a floor at or above 150 is shown as 149. The raw `hp` on the view is unchanged. A narrow viewport paints `compactText`, for example `0 / 600 · online 150`. The new test holds a real repair until `hp` is fractional, and checks a 150.9 offline snapshot plus a full station.
2. Visibility. Touch landscape no longer crushes the objective into a 20px ellipsised strip. The mode line, the wrapped objective and the station reading pack into the gutter between the resource group and the equipment group, and stop at the aim band or the first note in that column. 568×320 uses a 12px objective (three lines) and the compact 12px station line. 844×390 uses a 16px objective and the compact 14px line. 932×430 fits the full 14px line and an 18px objective. 390×780, 667×375, 1280×720 and 1920×1080 keep the full reading. Corner slot labels are pinned to the bottom 25px of the equipment box, the same strip the exercise uses. `Release to recharge` sits on the name line, not on those labels. The drill objective and the station line no longer use `text-overflow: ellipsis`.
3. The layout test calls `drillWrappedLines` and `drillStationInk`. It requires every objective sentence and the station reading to fit the boxes the layout chose, and it requires `labelRow` and `equipment.height` to match the exercise layout at the same viewport. The old 120×20 and 156×20 corner objectives fail that check.
4. Pause labels come from `syncPauseLabels` in `public/main.js`. A drill pause sets `Resume drill` and `Restart drill`. `returnToExercise` and `restoreBriefing` set the restart button back to `Restart exercise`. The HTML was not changed.

## Existing assertions edited

`tests/ui-repair-drill.test.mjs`, held-repair step: the station line no longer has to equal `Station ${String(station.hp)} / ${String(station.maxHp)} · Online at ${STATION_REENABLE_HP}`. It has to equal the floored reading, and the string has no decimal point. `view.stations.drill.hp` is still `station.hp`. No other test file was edited.

## How it was verified

`node --check` on `public/main.js`, `public/ui/state.js` and `public/ui/hud.js` passed before the suite. `npm test` is `node --test tests/*.test.mjs`. Tail:

```
# Subtest: shield legality: a light suit cannot toggle the shield
ok 203 - shield legality: a light suit cannot toggle the shield
  ---
  duration_ms: 0.122958
  type: 'test'
  ...
# Subtest: repair and medical fire with no target spends nothing
ok 204 - repair and medical fire with no target spends nothing
  ---
  duration_ms: 0.677917
  type: 'test'
  ...
# Subtest: render cadence: 30/60/144 Hz with all four weapons and shield match
ok 205 - render cadence: 30/60/144 Hz with all four weapons and shield match
  ---
  duration_ms: 34.206334
  type: 'test'
  ...
1..205
# tests 205
# suites 0
# pass 205
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 580.864
```

That is the previous 204 plus the fractional-hp test. The drill file is 11 tests. Headless Chrome was started to measure the painted strings. It exited before the debugging port opened:

```
FATAL:base/apple/mach_port_rendezvous_mac.cc:159] Check failed: kr == KERN_SUCCESS. bootstrap_check_in com.google.Chrome.MachPortRendezvousServer.16635: Permission denied (1100)
```

No painted-page measurement from this revision. The layout model is what the test enforces. `esbuild` was not run. `public/standalone.html` was not edited. UI-6 was not started.
