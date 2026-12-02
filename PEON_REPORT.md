# PEON_REPORT — UI-6 core arsenal, tools and the single pack

Branch `peon/lf-ui6`. UI-7 was not started. Simulation modules were not edited.

## Audit: already correct

The HUD already did these things before this pass. They were left in place.

- Occupied slots only, in `player.slots` order, numbered by key (`index + 1`). Empty placeholders are omitted. `selected` follows `player.selected`.
- Item name, kind and ammo resource come from `WEAPONS[id]`, not from the icon or a parse of the id. Tools already have `resource.kind === 'energy'`, a null count, and the HUD prints `ENERGY`. Ammo weapons print the live pool count.
- The medkit is its own readout (`#hud-medkit`), not a held slot and not the medical tool.
- The energy pack reads `ENERGY · PASSIVE`. The shield pack reads the sim flags on the one energy bar: `SHIELD · OFF`, `SHIELD · ACTIVE` while diverting, `SHIELD · LOCKED` when `shieldLockout > 0`, then `SHIELD · DEPLETED`. Energy exhaustion sets both lockout and depleted, so the label is `SHIELD · LOCKED`.
- Tool sentences already match the sim reasons one to one: No target, Wrong target, Blocked, Already full, Cannot target yourself, Target is down. The drill still uses `No target` and `Release to recharge`.
- An illegal editor draft already shows the validator reason. `selectSlot` already ignores a number key for an empty or missing slot.
- A self-blast already skips `divertShield`, so the sim emits no `shield_absorbed`. Q on a light suit (`shield_illegal`) or an energy pack (`passive_pack`) already refuses and does not toggle.
- Group rectangles at 1280×720, 1920×1080, 667×375, 390×780, 844×390, 932×430 and 568×320 already miss each other. Touch-landscape equipment already misses the 35–65% aiming band. Those rectangles were not moved.

## What changed

- Readiness labels from the real clocks and the registry: `EQUIPPING` (equip delay, before `NO AMMO`), tool sentence, `NO ENERGY` only when an energy tool is unfunded and the aim was not rejected, `READY`, then for ammo weapons `NO AMMO` (wins over refire), `COOLDOWN`, `READY`. `EMPTY` and `NOT READY` are gone. `describeItem` now carries `equipDelay` for the selected item.
- A held repair beam on a valid target with an empty pool still paints `Release to recharge`. That is the UI-5 drill line. `NO ENERGY` is the medical beam on a wounded ally at zero energy. An aim rejection still wins over `NO ENERGY`.
- `hit.shield` is a 120 ms toast, `Shield absorbed`, only when the sim emits `shield_absorbed`. A self-blast produces none. A hostile absorb can leave HP unchanged while energy drops, and the HUD shows that one toast.
- The loadout editor's slot and pack lists are the ids `validateLoadout` accepts for the suit on screen. Mortar and Shield legality stay in the validator. An illegal draft still shows the validator reason.
- Labels are not ellipsised inside the existing boxes. Stacked rows put the key beside the name. The corner header is two 10px lines above the locked 25px slot strip, in exercise and in the drill. The empty-slot ` 0` suffix was removed so an empty ammo cell does not widen the row. The pack sentence is painted where `SHIELD · DEPLETED` fits and is hidden, not clipped, at 568×320. Corner drill stations are inset 6px from the energy percent.

## Decisions recorded here

- The on/diverting pack string stays `SHIELD · ACTIVE`. The task's word "ON" is that string. Spec and the event catalog already lock `SHIELD · ACTIVE`. `SHIELD · LOCKED` is the exhaustion lockout. `SHIELD · DEPLETED` is lockout 0 with `shieldDepleted`.
- `COOLDOWN` is the refire label. There is no magazine and no `RELOADING` state.
- Desktop and portrait equipment stay on the locked rectangles. They may intersect the mathematical 35–65% band. The new test checks the 96×96 crosshair there, and the 35–65% band only on touch landscape, plus the real touch-control rectangles.
- At 568×320 the full pack sentence is hidden. The 192px tight resource row cannot hold `ENERGY`, `100%` and `SHIELD · DEPLETED` and still leave 6px before the station line.

## Assertions edited

One existing assertion changed, because `EMPTY` is no longer the zero-ammo label:

- `tests/ui-state.test.mjs`: `assert.equal(ammoShown.readiness, 'EMPTY')` is now `assert.equal(ammoShown.readiness, 'NO AMMO')`.

No other existing assertion was edited. The suite went from 205 tests to 214. The nine new tests are in `tests/ui-equipment.test.mjs`.

## Files

Edited: `public/ui/state.js`, `public/ui/hud.js`, `public/ui/events.js`, `public/ui/loadouts.js`, `public/styles.css`, `tests/ui-state.test.mjs`, `docs/hud-ui/IMPLEMENTATION_NOTES.md`, `docs/HANDOFF.md`.

Added: `tests/ui-equipment.test.mjs`, `PEON_REPORT.md`.

Not edited: `public/combat.js`, `public/weapons.js`, `public/loadouts.js`, `public/physics.js`, `public/game.js`, `public/stations.js`, `public/main.js`, `public/input.js`, `public/index.html`, `public/standalone.html`, `#menu`, `README.md`.

## How verified

`npm test` (`node --test tests/*.test.mjs`) in this worktree. Not opened in a browser. `esbuild` is absent, so `public/standalone.html` was not regenerated and was not hand-edited.

The nine new tests, from that run:

```
# Subtest: slots follow the occupied loadout, the registry name and a real refit
ok 81 - slots follow the occupied loadout, the registry name and a real refit
  ---
  duration_ms: 11.842458
  type: 'test'
  ...
# Subtest: a number key for an empty or missing slot does not change the selection
ok 82 - a number key for an empty or missing slot does not change the selection
  ---
  duration_ms: 5.996917
  type: 'test'
  ...
# Subtest: zero ammo, refire, equip delay and energy starvation use different labels
ok 83 - zero ammo, refire, equip delay and energy starvation use different labels
  ---
  duration_ms: 26.894666
  type: 'test'
  ...
# Subtest: repair and medical show ENERGY and one label per reject reason
ok 84 - repair and medical show ENERGY and one label per reject reason
  ---
  duration_ms: 20.2785
  type: 'test'
  ...
# Subtest: a medkit changes the medkit count and hp only
ok 85 - a medkit changes the medkit count and hp only
  ---
  duration_ms: 0.691
  type: 'test'
  ...
# Subtest: shield reads OFF, ACTIVE and the real lockout, and only non-self hits show absorb
ok 86 - shield reads OFF, ACTIVE and the real lockout, and only non-self hits show absorb
  ---
  duration_ms: 31.666291
  type: 'test'
  ...
# Subtest: Q on a suit or pack without a shield leaves the pack state
ok 87 - Q on a suit or pack without a shield leaves the pack state
  ---
  duration_ms: 0.52825
  type: 'test'
  ...
# Subtest: editor pack and slot options are the ones the validator accepts
ok 88 - editor pack and slot options are the ones the validator accepts
  ---
  duration_ms: 0.605875
  type: 'test'
  ...
# Subtest: equipment labels clear the other groups at every mandated viewport
ok 89 - equipment labels clear the other groups at every mandated viewport
  ---
  duration_ms: 39.551291
  type: 'test'
  ...
```

Full `npm test` tail:

```
> long-feud-movement-demo@0.1.0 test
> node --test tests/*.test.mjs

# Subtest: render cadence: 30/60/144 Hz with all four weapons and shield match
ok 214 - render cadence: 30/60/144 Hz with all four weapons and shield match
  ---
  duration_ms: 29.949375
  type: 'test'
  ...
1..214
# tests 214
# suites 0
# pass 214
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 599.649291
```

## Open questions

None that block this pass. The painted page was not watched. UI-7 was not started.

## Commit

Not committed. `git add` failed before `git commit` ran:

```
fatal: Unable to create '/Users/llm/projects/longfeud/.git/worktrees/longfeud-lf-ui6/index.lock': Operation not permitted
```

The sandbox blocked the index lock. Nothing is staged. The changes and this report are plain files in the worktree. No new `.git` directory, no remote and no push was attempted.
