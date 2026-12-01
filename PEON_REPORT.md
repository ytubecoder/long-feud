# PEON_REPORT — UI-3 input ownership, menus, preferences and help

Branch `peon/lf-ui3`. UI-0, UI-1 and UI-2 were already merged. This change is UI-3 only. UI-4 and UI-5 were not started.

## What changed and why

`public/ui/controller.js` is the input-mode state machine. Shipped modes are gameplay, menu, dead and error. Editor, chat, quick-command, scoreboard, spectator and connection-blocked are named contracts. `request()` refuses them, so no dead control exists. Scoreboard is the only non-exclusive contract. A change into an exclusive mode returns `stopLoops: 1` and asks the caller to clear held input and release pointer lock. The mode is stored before that effect is returned.

`public/ui/preferences.js` stores version 1 under `long-feud-preferences-v1`. Missing storage, a throwing store, malformed JSON and any version other than 1 return defaults and do not throw. A current record clamps out-of-range fields. `reset()` writes the defaults. Preferences do not import the simulation.

`public/input.js` uses that controller. Exclusive transitions clear movement, fire, jet and pending jump/medkit edges, then release pointer lock. Held keys stay suppressed until keyup, and key repeat does not mint a new edge. The pointer id that went down outside gameplay is consumed if it later hits the canvas. Focus on an input, select, textarea, button, contenteditable, textbox, combobox or listbox ignores gameplay shortcuts, including inactive R, and does not call `preventDefault`. Ctrl, Meta and Alt are left to the browser. Lost pointer capture clears mouse and touch holds and does not toggle the menu. Blur and a hidden page open the menu once. Pointer-lock denial stays in gameplay. Existing touch buttons and the joystick pointer-cancel path still release.

`public/audio.js` adds `stopLoops()`. It stops movement loops and marks audio inactive. It does not stop one-shot voices. `pause()` still silences every voice.

`public/main.js` wires the controller, the binding-map hints, preferences and the settings panel. Menu open is `enterMenu` (one loop-stop, then the pause screen). The result screen is `enterDead` and does not rewrite the briefing title. WebGL context loss is `enterError` once. The capture one-shot can finish because that transition does not call `pause()`.

`public/ui/hud.js` shrinks the layout rectangles when scale, text size or the safe inset is not the default. The default call returns the same object and the same pixels as before. `render` publishes the tuned resource width, equipment width and slot size.

`public/index.html` adds the Settings button in the header and a settings dialog as a sibling of `#menu`. `public/styles.css` styles that dialog from `--hud-dialog-backing` (0.90) and `--hud-dialog-scrim` (0.12).

## Files

| File | Why |
| --- | --- |
| `public/ui/controller.js` | New mode machine and binding-map help text |
| `public/ui/preferences.js` | New versioned preferences |
| `public/input.js` | Mode ownership, focus, consumed click, touch cancel |
| `public/main.js` | Pause/result/error split, settings, hints, frame scales |
| `public/audio.js` | `stopLoops()` beside the existing `pause()` |
| `public/ui/hud.js` | Shrink-only layout tune and published widths |
| `public/index.html` | Settings entry and dialog, outside `#menu` |
| `public/styles.css` | Badge variable plus appended settings rules |
| `tests/ui-input.test.mjs` | Mandated input checks |
| `tests/ui-preferences.test.mjs` | Mandated preference checks |
| `tests/ui-hud.test.mjs` | Layout extremes at the clamped scale and text limits |
| `docs/hud-ui/IMPLEMENTATION_NOTES.md` | What shipped, UI-4 hooks, browser gaps |
| `docs/HANDOFF.md` | Module rows and the UI-3 limitation |
| `PEON_REPORT.md` | This report |

`public/ui/state.js` was not changed. No gameplay module was changed. No new dependency, sound or networked asset.

## Mandated tests

| Requirement | Test name | File |
| --- | --- | --- |
| Menu while moving, firing and jetting, then an empty sample until fresh input | opening the menu while moving, firing and jetting yields an empty gameplay sample after close until fresh input arrives | `tests/ui-input.test.mjs` |
| Held keys and key repeat do not re-trigger edges | held keys and key-repeat events do not re-trigger edges | `tests/ui-input.test.mjs` |
| Lost pointer capture: no stuck fire/jet, no second menu | lost pointer capture leaves no stuck input and no double-toggled menu | `tests/ui-input.test.mjs` |
| Window blur: no stuck input, no second menu | window blur leaves no stuck input and no double-toggled menu | `tests/ui-input.test.mjs` |
| Pointer-lock denial: no stuck input, no menu | pointer-lock denial leaves no stuck input and no double-toggled menu | `tests/ui-input.test.mjs` |
| Closing click does not fire | the closing click does not fire the weapon | `tests/ui-input.test.mjs` |
| R in a focused editable field does not restart | R while a focused editable element owns input does not restart | `tests/ui-input.test.mjs` |
| Space on a focused button does not jump | Space on a focused button does not jump | `tests/ui-input.test.mjs` |
| Each exclusive transition requests one loop stop | each exclusive transition requests audio loop stop exactly once | `tests/ui-input.test.mjs` |
| Storage failures and bad records fall back and do not throw | missing storage, storage that throws, malformed JSON, an outdated version and out-of-range values fall back safely and never throw | `tests/ui-preferences.test.mjs` |
| Reset restores defaults | reset restores defaults | `tests/ui-preferences.test.mjs` |
| Opacity 0–60, badge +10 capped at 80, high contrast 95 then restore | opacity is bounded 0–60, badge derivation is value plus 10 capped at 80, high contrast forces 95 and switching it off restores the saved value | `tests/ui-preferences.test.mjs` |
| Preference edits do not change a stepped simulation | changing any preference does not alter gameplay state | `tests/ui-preferences.test.mjs` |
| Binding map drives the help string | binding map drives the help text | `tests/ui-input.test.mjs` |
| Scale and text extremes do not intersect | HUD scale and text size extremes do not intersect at the mandated viewports | `tests/ui-hud.test.mjs` |

Two extra input tests cover the same rules: `mode is committed before pointer lock is released`, and `touch pointer cancel releases the joystick and does not toggle the menu`. The exclusive-transition test also refuses `chat` and `scoreboard`.

## Menu markup and CSS

`#menu` is byte-for-byte the same as `HEAD`. No menu copy, class or rule was edited.

Header addition, outside `#menu`: `#open-settings` after `#pause-button`.

New sibling before `#failure`: `#hud-settings` / `#hud-settings-panel`.

Existing CSS rule changed, one:

`.hud-badge-backing` now reads `--hud-badge-backing`, with the previous `min(.8, calc(var(--hud-backing-applied) + .1))` formula as the fallback. The fallback has spaces that the old declaration did not. When the variable is unset, the formula is the same.

Appended rules, new selectors only:

- `body.playing #open-settings` and `body.result-open #open-settings` are `display: none`, so the header shows Settings on the briefing and Menu during play.
- `body.hud-palette-night` sets `--hud-backing-ink`.
- `body.hud-reduced-motion #hit-flash` and `body.hud-reduced-flash #hit-flash`.
- `#crosshair.reticle-dot` and `#crosshair.reticle-chevron`. The default cross rules are unchanged.
- `#hud-settings`, `#hud-settings-panel` and their labels, inputs and buttons.

No `backdrop-filter`. No `#notice`. `#menu` is set `inert` in script while the dialog is open. That is not a markup or CSS edit.

On boot, script replaces the children of `#desktop-hint` and `#control-grid` from the binding map. The HTML source of those nodes is unchanged and remains the no-JS fallback. The map labels are `WASD` and `1–5`. The fallback grid still says `W A S D` and `1 2 3 4 5` until script runs.

## Ranges

HUD scale 0.94–1.00, default 1. Text size 0.85–1.00, default 1. Safe-area inset 0–12 px, default 0. Opacity 0–60%, default 18%. Badge peak is that percent plus 10, capped at 80 (default 28). High contrast forces 95 and keeps the saved slider.

The maximums are 1 because the mandated viewports already touch: growing a box intersects the crosshair, the wordmark or the joystick. Shrink-only increases the gap. The new layout test checks desktop 1280×720, 1920×1080, 1024×768, 667×375 and 390×780, and touch 390×780, 844×390, 932×430, 667×375 and 568×320, at both ends of scale, text and inset. The medium slot row still fits the equipment width.

## Deviations and ambiguities

- The HUD spec treats 200% text as a validation target. This task also says the already-verified rectangles must not intersect, including at the scale and text extremes, and to clamp the ranges so they hold. The clamp wins. 200% text is not offered.
- Safe inset is an extra crop inside the existing 24 px margin (`--hud-safe` becomes 36 px at the maximum). It is not a new full safe-area model, and it does not move the wordmark, Menu button, crosshair, joystick or touch buttons.
- `stopLoops()` does not cut one-shots. Opening the menu used to call `sound.pause()`, which did. Hide and `pagehide` still call `pause()`. A hidden page can therefore silence voices in addition to the one controller request.
- The settings list has no binding editor, no ski toggle, and no effects, objective, voice or music slider. Those buses do not exist. A control for them would be dead.
- High contrast is a palette value (`high`), not a second checkbox. Night only changes `--hud-backing-ink`.
- Several HUD labels keep the UI-1 pixel sizes so the locked stylesheet needles stay intact. Scale and text size change the rectangle model, `--hud-scale`, `--hud-text`, `--hud-slot-size` and the widths `render` publishes. They do not rewrite every hardcoded `font-size`.
- Desktop resource `bottom` still uses `--hud-safe`, so a non-zero inset moves that edge in CSS. The rectangle model crops boxes that cross the new margin instead of re-running placement. Identity (inset 0, scale 1, text 1) is unchanged.
- The closing click is defined as the pointer id that went down while the mode was not gameplay. A Start-button click's `pointerup` happens before the `click` event, and that click is not on the canvas, so the next canvas shot still fires.
- WebGL context loss is covered by `enterError` in the loop-stop test. `main.js` itself is not imported by the node tests.

## Left undone

Not verified in a browser. Playwright did not connect. No local browser window was opened. Keyboard-only settings, focus return, real pointer-lock denial, device touch, painted contrast, reticles and audible loop silence are unobserved.

`npm run export -- public/standalone.html` failed because `esbuild` is not installed. `public/standalone.html` was not regenerated and was not hand-edited.

## Verification

`npm test` exit 0. 160 tests, 160 passed, 0 failed. The previous 143 assertions were not edited. The run below is the command output.

```

> long-feud-movement-demo@0.1.0 test
> node --test tests/*.test.mjs

(node:25626) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
TAP version 13
# (node:25628) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: ski sound requires ground contact and held ski; wind remains audible in flight
ok 1 - ski sound requires ground contact and held ski; wind remains audible in flight
  ---
  duration_ms: 0.3955
  type: 'test'
  ...
# Subtest: ground contact mix follows tangent speed, while vertical falling contributes to wind
ok 2 - ground contact mix follows tangent speed, while vertical falling contributes to wind
  ---
  duration_ms: 0.103916
  type: 'test'
  ...
# Subtest: jet audio follows actual thrust, independent of speed or stored energy
ok 3 - jet audio follows actual thrust, independent of speed or stored energy
  ---
  duration_ms: 0.053542
  type: 'test'
  ...
# Subtest: paused state is silent and movement layers remain bounded at exceptional speeds
ok 4 - paused state is silent and movement layers remain bounded at exceptional speeds
  ---
  duration_ms: 0.373834
  type: 'test'
  ...
# Subtest: landing responds to incoming normal velocity and ignores tangential travel
ok 5 - landing responds to incoming normal velocity and ignores tangential travel
  ---
  duration_ms: 0.166583
  type: 'test'
  ...
# Subtest: an objective cue is claimed once and muted playback shows no cue
ok 6 - an objective cue is claimed once and muted playback shows no cue
  ---
  duration_ms: 0.669292
  type: 'test'
  ...
# (node:25629) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: bay solid blocks walking: every suit stops at the side wall and never ends inside it
ok 7 - bay solid blocks walking: every suit stops at the side wall and never ends inside it
  ---
  duration_ms: 13.0325
  type: 'test'
  ...
# Subtest: bay roof supports a player: landing rests at roof height and walking off falls
ok 8 - bay roof supports a player: landing rests at roof height and walking off falls
  ---
  duration_ms: 2.521375
  type: 'test'
  ...
# Subtest: capsules fit the service volume at every corner and the centre of both bays
ok 9 - capsules fit the service volume at every corner and the centre of both bays
  ---
  duration_ms: 0.213208
  type: 'test'
  ...
# Subtest: through lane clear: no solid intersects abs(z) <= 10 within 60 m of either base
ok 10 - through lane clear: no solid intersects abs(z) <= 10 within 60 m of either base
  ---
  duration_ms: 0.103416
  type: 'test'
  ...
# Subtest: projectile vs solid: disc, chaingun, grenade and mortar stop at a bay wall with no 425 m/s tunnel
ok 11 - projectile vs solid: disc, chaingun, grenade and mortar stop at a bay wall with no 425 m/s tunnel
  ---
  duration_ms: 27.933334
  type: 'test'
  ...
# Subtest: wall blocks blast: a bay wall stops damage and impulse that the same offset deals in the open
ok 12 - wall blocks blast: a bay wall stops damage and impulse that the same offset deals in the open
  ---
  duration_ms: 2.601
  type: 'test'
  ...
# (node:25630) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: disc jump spends one disc and health and leaves the ground without jump or jet
ok 13 - disc jump spends one disc and health and leaves the ground without jump or jet
  ---
  duration_ms: 35.071875
  type: 'test'
  ...
# Subtest: closer exposed blast deals strictly more damage and impulse than a farther one
ok 14 - closer exposed blast deals strictly more damage and impulse than a farther one
  ---
  duration_ms: 2.595958
  type: 'test'
  ...
# Subtest: medium and heavy blast impulse is the light impulse divided by suit mass
ok 15 - medium and heavy blast impulse is the light impulse divided by suit mass
  ---
  duration_ms: 1.504833
  type: 'test'
  ...
# Subtest: blast launch survives ski-off walking and landing still stops
ok 16 - blast launch survives ski-off walking and landing still stops
  ---
  duration_ms: 0.606125
  type: 'test'
  ...
# Subtest: terrain between a blast and the player blocks damage and impulse
ok 17 - terrain between a blast and the player blocks damage and impulse
  ---
  duration_ms: 0.952375
  type: 'test'
  ...
# Subtest: one explosion applies one damage event per target
ok 18 - one explosion applies one damage event per target
  ---
  duration_ms: 2.414292
  type: 'test'
  ...
# Subtest: disc speed, inheritance, expiry, cooldown and empty ammo follow the launcher
ok 19 - disc speed, inheritance, expiry, cooldown and empty ammo follow the launcher
  ---
  duration_ms: 37.446083
  type: 'test'
  ...
# Subtest: a disc cannot pass through terrain or a practice target between ticks
ok 20 - a disc cannot pass through terrain or a practice target between ticks
  ---
  duration_ms: 1.623458
  type: 'test'
  ...
# Subtest: default jet drain, recharge and trajectory match the normalised energy pool
ok 21 - default jet drain, recharge and trajectory match the normalised energy pool
  ---
  duration_ms: 30.367875
  type: 'test'
  ...
# Subtest: medkit heals once, stops on damage, and does not overheal
ok 22 - medkit heals once, stops on damage, and does not overheal
  ---
  duration_ms: 24.674917
  type: 'test'
  ...
# Subtest: a lethal self-blast fails the attempt once and reset clears combat state
ok 23 - a lethal self-blast fails the attempt once and reset clears combat state
  ---
  duration_ms: 13.403834
  type: 'test'
  ...
# Subtest: render cadence does not change the combat simulation
ok 24 - render cadence does not change the combat simulation
  ---
  duration_ms: 28.910541
  type: 'test'
  ...
# (node:25631) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: exercise remains ready on the home pad and starts on departure
ok 25 - exercise remains ready on the home pad and starts on departure
  ---
  duration_ms: 1.262958
  type: 'test'
  ...
# Subtest: passing high above the enemy or home standard does not collect or capture
ok 26 - passing high above the enemy or home standard does not collect or capture
  ---
  duration_ms: 0.153334
  type: 'test'
  ...
# Subtest: swept proximity collects the enemy standard even with endpoints outside its radius
ok 27 - swept proximity collects the enemy standard even with endpoints outside its radius
  ---
  duration_ms: 0.140458
  type: 'test'
  ...
# Subtest: swept return captures once and freezes the completion timer
ok 28 - swept return captures once and freezes the completion timer
  ---
  duration_ms: 0.13575
  type: 'test'
  ...
# Subtest: reset clears a completed attempt, projectiles, hits, and target cooldowns
ok 29 - reset clears a completed attempt, projectiles, hits, and target cooldowns
  ---
  duration_ms: 0.445083
  type: 'test'
  ...
# Subtest: a fired projectile hits a visible nearby target and starts its respawn timer
ok 30 - a fired projectile hits a visible nearby target and starts its respawn timer
  ---
  duration_ms: 44.050959
  type: 'test'
  ...
# Subtest: projectiles expire after their maximum lifetime
ok 31 - projectiles expire after their maximum lifetime
  ---
  duration_ms: 20.542375
  type: 'test'
  ...
# (node:25634) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: loadout capacities: each suit accepts exactly 3/5/4 held items and rejects one more
ok 32 - loadout capacities: each suit accepts exactly 3/5/4 held items and rejects one more
  ---
  duration_ms: 0.893042
  type: 'test'
  ...
# Subtest: loadout legality: mortar, shield, duplicates and the default presets
ok 33 - loadout legality: mortar, shield, duplicates and the default presets
  ---
  duration_ms: 1.136083
  type: 'test'
  ...
# Subtest: ammo pools exist only for equipped items and match suit capacities
ok 34 - ammo pools exist only for equipped items and match suit capacities
  ---
  duration_ms: 0.410458
  type: 'test'
  ...
# (node:25635) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: mesh triangles and collision samples agree at barycentric interior points
ok 35 - mesh triangles and collision samples agree at barycentric interior points
  ---
  duration_ms: 31.026917
  type: 'test'
  ...
# Subtest: flat skiing creates no motion without input and dissipates existing motion slowly
ok 36 - flat skiing creates no motion without input and dissipates existing motion slowly
  ---
  duration_ms: 4.08475
  type: 'test'
  ...
# Subtest: downhill skiing accelerates with jets off, without a ski-button boost
ok 37 - downhill skiing accelerates with jets off, without a ski-button boost
  ---
  duration_ms: 4.322542
  type: 'test'
  ...
# Subtest: releasing ski while grounded stops high-speed travel immediately without input
ok 38 - releasing ski while grounded stops high-speed travel immediately without input
  ---
  duration_ms: 3.416167
  type: 'test'
  ...
# Subtest: grounded ski-to-walk obeys a new direction and suit speed without residual lateral drift
ok 39 - grounded ski-to-walk obeys a new direction and suit speed without residual lateral drift
  ---
  duration_ms: 0.1935
  type: 'test'
  ...
# Subtest: grounded walking preserves analog magnitude and has no diagonal speed bonus
ok 40 - grounded walking preserves analog magnitude and has no diagonal speed bonus
  ---
  duration_ms: 0.179833
  type: 'test'
  ...
# Subtest: releasing ski holds the boots still on an inclined surface
ok 41 - releasing ski holds the boots still on an inclined surface
  ---
  duration_ms: 18.555458
  type: 'test'
  ...
# Subtest: high-speed landing applies walking control on the contact substep
ok 42 - high-speed landing applies walking control on the contact substep
  ---
  duration_ms: 0.504584
  type: 'test'
  ...
# Subtest: releasing ski in flight preserves momentum until genuine ground contact
ok 43 - releasing ski in flight preserves momentum until genuine ground contact
  ---
  duration_ms: 0.562416
  type: 'test'
  ...
# Subtest: walking can jump with ski released and keeps its takeoff momentum
ok 44 - walking can jump with ski released and keeps its takeoff momentum
  ---
  duration_ms: 0.298875
  type: 'test'
  ...
# Subtest: all armour presets can lift off and exhibit distinct lateral thrust
ok 45 - all armour presets can lift off and exhibit distinct lateral thrust
  ---
  duration_ms: 2.085
  type: 'test'
  ...
# Subtest: empty held jets stay empty; releasing allows bounded recharge
ok 46 - empty held jets stay empty; releasing allows bounded recharge
  ---
  duration_ms: 5.856375
  type: 'test'
  ...
# Subtest: jump separates from ground and is not snapped down during ascent
ok 47 - jump separates from ground and is not snapped down during ascent
  ---
  duration_ms: 0.109917
  type: 'test'
  ...
# Subtest: airborne momentum persists, and axes have correct camera yaw and no diagonal bonus
ok 48 - airborne momentum persists, and axes have correct camera yaw and no diagonal bonus
  ---
  duration_ms: 3.357458
  type: 'test'
  ...
# Subtest: render cadence does not alter a fixed-step simulation
ok 49 - render cadence does not alter a fixed-step simulation
  ---
  duration_ms: 3.757708
  type: 'test'
  ...
# Subtest: high-speed and varied-input trajectories stay finite and above terrain
ok 50 - high-speed and varied-input trajectories stay finite and above terrain
  ---
  duration_ms: 17.016625
  type: 'test'
  ...
# Subtest: blast-free movement is numerically identical to the pre-combat controller
ok 51 - blast-free movement is numerically identical to the pre-combat controller
  ---
  duration_ms: 48.747
  type: 'test'
  ...
# Subtest: invalid state recovers to a safe spawn without throwing
ok 52 - invalid state recovers to a safe spawn without throwing
  ---
  duration_ms: 0.358125
  type: 'test'
  ...
# (node:25636) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: terminal LOS: inside the service volume with a clear view is eligible; a solid between eye and terminal face denies with the LOS reason
ok 53 - terminal LOS: inside the service volume with a clear view is eligible; a solid between eye and terminal face denies with the LOS reason
  ---
  duration_ms: 5.941291
  type: 'test'
  ...
# Subtest: denial reasons: overflight, over speed limit, enemy-owned, within 3 s of damage, and busy each deny with their own reason code and grant nothing
ok 54 - denial reasons: overflight, over speed limit, enemy-owned, within 3 s of damage, and busy each deny with their own reason code and grant nothing
  ---
  duration_ms: 16.748916
  type: 'test'
  ...
# Subtest: HP service rate: 20/30/40 HP/s by suit over 1 s, never above max, nothing granted on entry or exit ticks beyond the rate
ok 55 - HP service rate: 20/30/40 HP/s by suit over 1 s, never above max, nothing granted on entry or exit ticks beyond the rate
  ---
  duration_ms: 18.888458
  type: 'test'
  ...
# Subtest: ammo and medkit service: pools refill to capacity at the specified rate and stop; a used medkit is restored after 1 s of service
ok 56 - ammo and medkit service: pools refill to capacity at the specified rate and stop; a used medkit is restored after 1 s of service
  ---
  duration_ms: 7.568458
  type: 'test'
  ...
# Subtest: refit commit timing: commits on exactly the 42nd consecutive valid tick at 30/60/144 Hz stepping; a render frame with zero ticks neither loses nor duplicates the request
ok 57 - refit commit timing: commits on exactly the 42nd consecutive valid tick at 30/60/144 Hz stepping; a render frame with zero ticks neither loses nor duplicates the request
  ---
  duration_ms: 2.234042
  type: 'test'
  ...
# Subtest: refit cancellation: damage, death, leaving the volume, or station destruction on the completion tick leaves suit, slots, ammo, HP and energy untouched
ok 58 - refit cancellation: damage, death, leaving the volume, or station destruction on the completion tick leaves suit, slots, ammo, HP and energy untouched
  ---
  duration_ms: 4.422792
  type: 'test'
  ...
# Subtest: refit preserves the run: position, velocity, carried flag, elapsed time and score are identical before and after a successful mid-run refit; capture still happens exactly once afterwards
ok 59 - refit preserves the run: position, velocity, carried flag, elapsed time and score are identical before and after a successful mid-run refit; capture still happens exactly once afterwards
  ---
  duration_ms: 1.256
  type: 'test'
  ...
# Subtest: refit creates nothing: repeated refits, re-applying the equipped preset, and swapping to and from a preset never increase HP, energy, ammunition or medkits and never clear a weapon cooldown
ok 60 - refit creates nothing: repeated refits, re-applying the equipped preset, and swapping to and from a preset never increase HP, energy, ammunition or medkits and never clear a weapon cooldown
  ---
  duration_ms: 4.508791
  type: 'test'
  ...
# Subtest: refit rejection: an illegal preset and an obstructed new capsule both reject and preserve all live equipment
ok 61 - refit rejection: an illegal preset and an obstructed new capsule both reject and preserve all live equipment
  ---
  duration_ms: 2.822208
  type: 'test'
  ...
# Subtest: absolute HP on refit: a medium at 78 HP refitting to heavy has 78 HP of 200; a heavy at 180 refitting to light has 100
ok 62 - absolute HP on refit: a medium at 78 HP refitting to heavy has 78 HP of 200; a heavy at 180 refitting to light has 100
  ---
  duration_ms: 2.676541
  type: 'test'
  ...
# Subtest: automatic mode: off by default; when on, one attempt per visit, waits for validity, uses the same validation
ok 63 - automatic mode: off by default; when on, one attempt per visit, waits for validity, uses the same validation
  ---
  duration_ms: 11.82025
  type: 'test'
  ...
# Subtest: station destruction and wreck: hostile damage to 0 emits exactly one destruction event; the wreck stays solid and gives no service
ok 64 - station destruction and wreck: hostile damage to 0 emits exactly one destruction event; the wreck stays solid and gives no service
  ---
  duration_ms: 0.504625
  type: 'test'
  ...
# Subtest: repair and hysteresis: repairing a wreck to 150 HP re-enables it; damage to 149 keeps it functional; repair never exceeds 600
ok 65 - repair and hysteresis: repairing a wreck to 150 HP re-enables it; damage to 149 keeps it functional; repair never exceeds 600
  ---
  duration_ms: 0.12325
  type: 'test'
  ...
# Subtest: same-tick claim: two actors entering on the same tick yield one deterministic claimant and one busy; cancelling releases the claim
ok 66 - same-tick claim: two actors entering on the same tick yield one deterministic claimant and one busy; cancelling releases the claim
  ---
  duration_ms: 0.211042
  type: 'test'
  ...
# Subtest: repair drill: starts medium beside a disabled station, records no flag time, and completes when the station is re-enabled
ok 67 - repair drill: starts medium beside a disabled station, records no flag time, and completes when the station is re-enabled
  ---
  duration_ms: 49.50175
  type: 'test'
  ...
# Subtest: spawn start: initial home-bay preparation keeps phase 'ready'; leaving the staging union starts the clock exactly once
ok 68 - spawn start: initial home-bay preparation keeps phase 'ready'; leaving the staging union starts the clock exactly once
  ---
  duration_ms: 5.239667
  type: 'test'
  ...
# Subtest: render cadence: 30/60/144 Hz with a scripted visit, refit, repair and service gives identical results
ok 69 - render cadence: 30/60/144 Hz with a scripted visit, refit, repair and service gives identical results
  ---
  duration_ms: 11.487375
  type: 'test'
  ...
# (node:25637) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: repair tool rules: energy is spent only on a damaged friendly structure in range with LOS
ok 70 - repair tool rules: energy is spent only on a damaged friendly structure in range with LOS
  ---
  duration_ms: 6.358084
  type: 'test'
  ...
# Subtest: medical tool rules: a second friendly actor is healed, never self, a wall, a corpse, or past maximum
ok 71 - medical tool rules: a second friendly actor is healed, never self, a wall, a corpse, or past maximum
  ---
  duration_ms: 2.840167
  type: 'test'
  ...
# (node:25638) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: event ids are stable, unique and assigned once
ok 72 - event ids are stable, unique and assigned once
  ---
  duration_ms: 16.540916
  type: 'test'
  ...
# Subtest: two same-type events in one tick get distinct ids
ok 73 - two same-type events in one tick get distinct ids
  ---
  duration_ms: 0.300584
  type: 'test'
  ...
# Subtest: ingesting the same batch twice yields no second cue
ok 74 - ingesting the same batch twice yields no second cue
  ---
  duration_ms: 0.404208
  type: 'test'
  ...
# Subtest: multiple ticks in one frame are consumed in order
ok 75 - multiple ticks in one frame are consumed in order
  ---
  duration_ms: 15.381084
  type: 'test'
  ...
# Subtest: a render frame with zero ticks mints no events
ok 76 - a render frame with zero ticks mints no events
  ---
  duration_ms: 0.630458
  type: 'test'
  ...
# Subtest: restart with reused tick numbers does not collide or resurrect events
ok 77 - restart with reused tick numbers does not collide or resurrect events
  ---
  duration_ms: 0.272875
  type: 'test'
  ...
# Subtest: target destruction is emitted once for the real transition
ok 78 - target destruction is emitted once for the real transition
  ---
  duration_ms: 61.505542
  type: 'test'
  ...
# Subtest: the event queue keeps only the newest events up to its bound
ok 79 - the event queue keeps only the newest events up to its bound
  ---
  duration_ms: 5.269875
  type: 'test'
  ...
# Subtest: queue overflow keeps the newest cue in each channel bound
ok 80 - queue overflow keeps the newest cue in each channel bound
  ---
  duration_ms: 0.44225
  type: 'test'
  ...
# Subtest: a duplicate id produces one message and one objective cue
ok 81 - a duplicate id produces one message and one objective cue
  ---
  duration_ms: 0.363125
  type: 'test'
  ...
# Subtest: two distinct destructions both appear on the local-result channel
ok 82 - two distinct destructions both appear on the local-result channel
  ---
  duration_ms: 0.12625
  type: 'test'
  ...
# Subtest: completion drops a same-frame pickup message and its cue
ok 83 - completion drops a same-frame pickup message and its cue
  ---
  duration_ms: 0.611625
  type: 'test'
  ...
# Subtest: a pickup that already played is cleared by completion and is not played again
ok 84 - a pickup that already played is cleared by completion and is not played again
  ---
  duration_ms: 0.395125
  type: 'test'
  ...
# Subtest: pause freezes lifetimes and resume expires on the remaining time
ok 85 - pause freezes lifetimes and resume expires on the remaining time
  ---
  duration_ms: 0.245708
  type: 'test'
  ...
# Subtest: oscillating around a threshold emits one HP and one energy transition
ok 86 - oscillating around a threshold emits one HP and one energy transition
  ---
  duration_ms: 0.426292
  type: 'test'
  ...
# Subtest: held empty fire refuses once on the edge and then only at the rate limit
ok 87 - held empty fire refuses once on the edge and then only at the rate limit
  ---
  duration_ms: 5.133
  type: 'test'
  ...
# Subtest: self damage and practice destruction use different channels
ok 88 - self damage and practice destruction use different channels
  ---
  duration_ms: 2.837625
  type: 'test'
  ...
# Subtest: firing, damage and death end medkit progress without refunding or claiming 35 HP
ok 89 - firing, damage and death end medkit progress without refunding or claiming 35 HP
  ---
  duration_ms: 6.629875
  type: 'test'
  ...
# Subtest: restart clears every queue and no old message reappears
ok 90 - restart clears every queue and no old message reappears
  ---
  duration_ms: 0.092625
  type: 'test'
  ...
# Subtest: muted audio still shows every visible message
ok 91 - muted audio still shows every visible message
  ---
  duration_ms: 0.077916
  type: 'test'
  ...
# Subtest: station events and weapon cooldown stay unpresented
ok 92 - station events and weapon cooldown stay unpresented
  ---
  duration_ms: 0.068958
  type: 'test'
  ...
# Subtest: a non-simulation notice is cleared with the session
ok 93 - a non-simulation notice is cleared with the session
  ---
  duration_ms: 0.078375
  type: 'test'
  ...
# (node:25645) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: a second render of an unchanged view performs zero writes
ok 94 - a second render of an unchanged view performs zero writes
  ---
  duration_ms: 6.378042
  type: 'test'
  ...
# Subtest: the exercise result builds one restart control
ok 95 - the exercise result builds one restart control
  ---
  duration_ms: 0.283292
  type: 'test'
  ...
# Subtest: marker label stays off the resource group at 1280x720
ok 96 - marker label stays off the resource group at 1280x720
  ---
  duration_ms: 0.164084
  type: 'test'
  ...
# Subtest: hud groups stay apart and clear of the crosshair
ok 97 - hud groups stay apart and clear of the crosshair
  ---
  duration_ms: 0.357042
  type: 'test'
  ...
# Subtest: five occupied slots use a one-row medical abbreviation
ok 98 - five occupied slots use a one-row medical abbreviation
  ---
  duration_ms: 0.488958
  type: 'test'
  ...
# Subtest: a result hides movement and readiness and keeps critical health
ok 99 - a result hides movement and readiness and keeps critical health
  ---
  duration_ms: 0.673292
  type: 'test'
  ...
# Subtest: layout metrics stay on the same numbers as styles.css
ok 100 - layout metrics stay on the same numbers as styles.css
  ---
  duration_ms: 0.379875
  type: 'test'
  ...
# Subtest: touch landscapes and the narrow desktop hint stay apart
ok 101 - touch landscapes and the narrow desktop hint stay apart
  ---
  duration_ms: 194.648333
  type: 'test'
  ...
# Subtest: medium slot labels fit their container at every tested viewport
ok 102 - medium slot labels fit their container at every tested viewport
  ---
  duration_ms: 27.13425
  type: 'test'
  ...
# Subtest: touch landscape keeps HUD groups out of the aiming band
ok 103 - touch landscape keeps HUD groups out of the aiming band
  ---
  duration_ms: 6.626833
  type: 'test'
  ...
# Subtest: accepted round-1 desktop and portrait rectangles stay put
ok 104 - accepted round-1 desktop and portrait rectangles stay put
  ---
  duration_ms: 0.154541
  type: 'test'
  ...
# Subtest: notification channels at full line count miss the instruments and the crosshair
ok 105 - notification channels at full line count miss the instruments and the crosshair
  ---
  duration_ms: 1.849791
  type: 'test'
  ...
# Subtest: the HUD draws objective, local-result and refusal lines from the frame
ok 106 - the HUD draws objective, local-result and refusal lines from the frame
  ---
  duration_ms: 0.789708
  type: 'test'
  ...
# Subtest: run clock does not overlap key hints at 390px desktop width
ok 107 - run clock does not overlap key hints at 390px desktop width
  ---
  duration_ms: 0.068791
  type: 'test'
  ...
# Subtest: HUD scale and text size extremes do not intersect at the mandated viewports
ok 108 - HUD scale and text size extremes do not intersect at the mandated viewports
  ---
  duration_ms: 8.907334
  type: 'test'
  ...
# (node:25646) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: opening the menu while moving, firing and jetting yields an empty gameplay sample after close until fresh input arrives
ok 109 - opening the menu while moving, firing and jetting yields an empty gameplay sample after close until fresh input arrives
  ---
  duration_ms: 1.213
  type: 'test'
  ...
# Subtest: held keys and key-repeat events do not re-trigger edges
ok 110 - held keys and key-repeat events do not re-trigger edges
  ---
  duration_ms: 0.325083
  type: 'test'
  ...
# Subtest: lost pointer capture leaves no stuck input and no double-toggled menu
ok 111 - lost pointer capture leaves no stuck input and no double-toggled menu
  ---
  duration_ms: 0.147334
  type: 'test'
  ...
# Subtest: window blur leaves no stuck input and no double-toggled menu
ok 112 - window blur leaves no stuck input and no double-toggled menu
  ---
  duration_ms: 0.122041
  type: 'test'
  ...
# Subtest: pointer-lock denial leaves no stuck input and no double-toggled menu
ok 113 - pointer-lock denial leaves no stuck input and no double-toggled menu
  ---
  duration_ms: 0.451084
  type: 'test'
  ...
# Subtest: the closing click does not fire the weapon
ok 114 - the closing click does not fire the weapon
  ---
  duration_ms: 0.160375
  type: 'test'
  ...
# Subtest: R while a focused editable element owns input does not restart
ok 115 - R while a focused editable element owns input does not restart
  ---
  duration_ms: 0.100125
  type: 'test'
  ...
# Subtest: Space on a focused button does not jump
ok 116 - Space on a focused button does not jump
  ---
  duration_ms: 0.073709
  type: 'test'
  ...
# Subtest: each exclusive transition requests audio loop stop exactly once
ok 117 - each exclusive transition requests audio loop stop exactly once
  ---
  duration_ms: 1.31775
  type: 'test'
  ...
# Subtest: mode is committed before pointer lock is released
ok 118 - mode is committed before pointer lock is released
  ---
  duration_ms: 0.69925
  type: 'test'
  ...
# Subtest: touch pointer cancel releases the joystick and does not toggle the menu
ok 119 - touch pointer cancel releases the joystick and does not toggle the menu
  ---
  duration_ms: 0.455
  type: 'test'
  ...
# Subtest: binding map drives the help text
ok 120 - binding map drives the help text
  ---
  duration_ms: 0.334292
  type: 'test'
  ...
# (node:25650) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: missing storage, storage that throws, malformed JSON, an outdated version and out-of-range values fall back safely and never throw
ok 121 - missing storage, storage that throws, malformed JSON, an outdated version and out-of-range values fall back safely and never throw
  ---
  duration_ms: 0.977875
  type: 'test'
  ...
# Subtest: reset restores defaults
ok 122 - reset restores defaults
  ---
  duration_ms: 0.189083
  type: 'test'
  ...
# Subtest: opacity is bounded 0–60, badge derivation is value plus 10 capped at 80, high contrast forces 95 and switching it off restores the saved value
ok 123 - opacity is bounded 0–60, badge derivation is value plus 10 capped at 80, high contrast forces 95 and switching it off restores the saved value
  ---
  duration_ms: 0.254791
  type: 'test'
  ...
# Subtest: changing any preference does not alter gameplay state
ok 124 - changing any preference does not alter gameplay state
  ---
  duration_ms: 3.871042
  type: 'test'
  ...
# (node:25654) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: adapter and event ingestion do not mutate a real run
ok 125 - adapter and event ingestion do not mutate a real run
  ---
  duration_ms: 43.590875
  type: 'test'
  ...
# Subtest: depart, pickup and complete set objective and carrier state
ok 126 - depart, pickup and complete set objective and carrier state
  ---
  duration_ms: 0.36875
  type: 'test'
  ...
# Subtest: lethal failure clears carrier and instruction immediately
ok 127 - lethal failure clears carrier and instruction immediately
  ---
  duration_ms: 1.130292
  type: 'test'
  ...
# Subtest: fractional positive hp is not dead or zero
ok 128 - fractional positive hp is not dead or zero
  ---
  duration_ms: 0.155375
  type: 'test'
  ...
# Subtest: unknown values stay unknown
ok 129 - unknown values stay unknown
  ---
  duration_ms: 0.163458
  type: 'test'
  ...
# Subtest: equipment view matches each default loadout
ok 130 - equipment view matches each default loadout
  ---
  duration_ms: 0.301125
  type: 'test'
  ...
# Subtest: repair and medical report selection, energy funding and rejection
ok 131 - repair and medical report selection, energy funding and rejection
  ---
  duration_ms: 0.981542
  type: 'test'
  ...
# Subtest: held jet at empty energy does not report thrust
ok 132 - held jet at empty energy does not report thrust
  ---
  duration_ms: 0.193625
  type: 'test'
  ...
# Subtest: online, roster, chat and station presentation stay disabled
ok 133 - online, roster, chat and station presentation stay disabled
  ---
  duration_ms: 1.003958
  type: 'test'
  ...
# Subtest: carrying snapshot without a pickup event still points home
ok 134 - carrying snapshot without a pickup event still points home
  ---
  duration_ms: 2.126833
  type: 'test'
  ...
# Subtest: completion and failure remove the carrier instruction and freeze the final time
ok 135 - completion and failure remove the carrier instruction and freeze the final time
  ---
  duration_ms: 0.850209
  type: 'test'
  ...
# Subtest: lethal self-blast on the capture tick displays failure
ok 136 - lethal self-blast on the capture tick displays failure
  ---
  duration_ms: 0.495917
  type: 'test'
  ...
# Subtest: zero ammo, zero energy and fractional hp stay distinct
ok 137 - zero ammo, zero energy and fractional hp stay distinct
  ---
  duration_ms: 0.797167
  type: 'test'
  ...
# Subtest: repeated views do not alter run time, flags, position or inventory
ok 138 - repeated views do not alter run time, flags, position or inventory
  ---
  duration_ms: 0.164292
  type: 'test'
  ...
# Subtest: result view carries the elapsed time and one restart action
ok 139 - result view carries the elapsed time and one restart action
  ---
  duration_ms: 0.644125
  type: 'test'
  ...
# Subtest: repair tool displays energy and the real rejection
ok 140 - repair tool displays energy and the real rejection
  ---
  duration_ms: 0.4325
  type: 'test'
  ...
# (node:25655) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: slot selection: keys 1-5 select filled slots and never change suit, position, HP, energy or ammo
ok 141 - slot selection: keys 1-5 select filled slots and never change suit, position, HP, energy or ammo
  ---
  duration_ms: 2.832959
  type: 'test'
  ...
# Subtest: switching cannot bypass cadence: cooldown and shot index persist across holster
ok 142 - switching cannot bypass cadence: cooldown and shot index persist across holster
  ---
  duration_ms: 55.268417
  type: 'test'
  ...
# Subtest: chaingun spin-up: no round before 0.30 s and then one round every 12 ticks
ok 143 - chaingun spin-up: no round before 0.30 s and then one round every 12 ticks
  ---
  duration_ms: 3.848709
  type: 'test'
  ...
# Subtest: chaingun spread determinism: indices 0..31 match the section 6 formula and repeat every 16
ok 144 - chaingun spread determinism: indices 0..31 match the section 6 formula and repeat every 16
  ---
  duration_ms: 0.792833
  type: 'test'
  ...
# Subtest: chaingun no tunnelling: a 425 m/s round cannot pass through a target or terrain
ok 145 - chaingun no tunnelling: a 425 m/s round cannot pass through a target or terrain
  ---
  duration_ms: 0.840709
  type: 'test'
  ...
# Subtest: chaingun inheritance: round velocity is aim direction times 425 plus shooter velocity
ok 146 - chaingun inheritance: round velocity is aim direction times 425 plus shooter velocity
  ---
  duration_ms: 0.208291
  type: 'test'
  ...
# Subtest: grenade pre-arm bounce uses the section 6 velocity and deals no damage
ok 147 - grenade pre-arm bounce uses the section 6 velocity and deals no damage
  ---
  duration_ms: 0.430291
  type: 'test'
  ...
# Subtest: grenade post-arm detonation: the first collision at or after 1.0 s detonates once
ok 148 - grenade post-arm detonation: the first collision at or after 1.0 s detonates once
  ---
  duration_ms: 0.364458
  type: 'test'
  ...
# Subtest: mortar timing and size: arms at 2.0 s with a 20 m 160 HP blast
ok 149 - mortar timing and size: arms at 2.0 s with a 20 m 160 HP blast
  ---
  duration_ms: 5.383125
  type: 'test'
  ...
# Subtest: resting arm: a shell at rest detonates on the tick its arming time arrives
ok 150 - resting arm: a shell at rest detonates on the tick its arming time arrives
  ---
  duration_ms: 0.462375
  type: 'test'
  ...
# Subtest: lifetime detonation: an airborne shell detonates once at 10 s
ok 151 - lifetime detonation: an airborne shell detonates once at 10 s
  ---
  duration_ms: 0.197666
  type: 'test'
  ...
# Subtest: grenade jump and mortar jump: self-blast damage and impulse follow suit mass
ok 152 - grenade jump and mortar jump: self-blast damage and impulse follow suit mass
  ---
  duration_ms: 0.727333
  type: 'test'
  ...
# Subtest: owner grace: a young shell misses its owner but its blast still hurts
ok 153 - owner grace: a young shell misses its owner but its blast still hurts
  ---
  duration_ms: 0.516583
  type: 'test'
  ...
# Subtest: nominal range: 45-degree grenade and mortar land within 2% of the flat-ground figures
ok 154 - nominal range: 45-degree grenade and mortar land within 2% of the flat-ground figures
  ---
  duration_ms: 32.68675
  type: 'test'
  ...
# Subtest: shield diversion: hostile damage spends energy first and overflow reaches HP
ok 155 - shield diversion: hostile damage spends energy first and overflow reaches HP
  ---
  duration_ms: 0.229667
  type: 'test'
  ...
# Subtest: shield upkeep contention: shield and jets share one pool and do not oscillate at empty
ok 156 - shield upkeep contention: shield and jets share one pool and do not oscillate at empty
  ---
  duration_ms: 3.00525
  type: 'test'
  ...
# Subtest: shield self-blast bypass and lockout: own blast ignores shield and depletion locks reactivation
ok 157 - shield self-blast bypass and lockout: own blast ignores shield and depletion locks reactivation
  ---
  duration_ms: 0.997292
  type: 'test'
  ...
# Subtest: shield legality: a light suit cannot toggle the shield
ok 158 - shield legality: a light suit cannot toggle the shield
  ---
  duration_ms: 0.097833
  type: 'test'
  ...
# Subtest: repair and medical fire with no target spends nothing
ok 159 - repair and medical fire with no target spends nothing
  ---
  duration_ms: 0.611167
  type: 'test'
  ...
# Subtest: render cadence: 30/60/144 Hz with all four weapons and shield match
ok 160 - render cadence: 30/60/144 Hz with all four weapons and shield match
  ---
  duration_ms: 25.86975
  type: 'test'
  ...
1..160
# tests 160
# suites 0
# pass 160
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 401.98125
```

## Commit

`git commit` did not run. `git add` failed before anything was staged:

```
fatal: Unable to create '/Users/llm/projects/longfeud/.git/worktrees/longfeud-lf-ui3/index.lock': Operation not permitted
```

The sandbox cannot create the lock in the main repository's worktree metadata, which sits outside this worktree. No commit was created. The changes and this report are plain files. No alternate `.git`, remote or push was used.

`npm run export -- public/standalone.html` exit 1. Output:

```
> long-feud-movement-demo@0.1.0 export
> node tools/export-standalone.mjs public/standalone.html

node:internal/modules/package_json_reader:314
  throw new ERR_MODULE_NOT_FOUND(packageName, fileURLToPath(base), null);
        ^

Error [ERR_MODULE_NOT_FOUND]: Cannot find package 'esbuild' imported from /Users/llm/.peon/worktrees/longfeud-lf-ui3/tools/export-standalone.mjs
[90m    at Object.getPackageJSONURL (node:internal/modules/package_json_reader:314:9)[39m
[90m    at packageResolve (node:internal/modules/esm/resolve:768:81)[39m
[90m    at moduleResolve (node:internal/modules/esm/resolve:855:18)[39m
[90m    at defaultResolve (node:internal/modules/esm/resolve:985:11)[39m
[90m    at #cachedDefaultResolve (node:internal/modules/esm/loader:731:20)[39m
[90m    at ModuleLoader.resolve (node:internal/modules/esm/loader:708:38)[39m
[90m    at ModuleLoader.getModuleJobForImport (node:internal/modules/esm/loader:310:38)[39m
[90m    at ModuleJob._link (node:internal/modules/esm/module_job:182:49)[39m {
  code: [32m'ERR_MODULE_NOT_FOUND'[39m
}

Node.js v22.22.2
```
