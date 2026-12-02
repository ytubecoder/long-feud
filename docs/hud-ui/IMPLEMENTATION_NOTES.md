# HUD UI implementation notes

UI-0 is the adapter and the event log. UI-1 is the live exercise HUD in `public/ui/hud.js`. `public/base/seams.js` is not in this tree. `public/hud-format.js` is not in this tree.

The plan text still says Repair and Medical are unsupported and that stations are not simulated. This checkout is later than that sentence. Repair and Medical pay energy and reject with real reasons (`no_target`, `wrong_target`, `full`, `blocked`, `self`, `dead`, `equipping`). Stations, refit and `game.mode === 'repair-drill'` exist in `public/stations.js`. UI-0 reports the tools from those fields. Station rows are copied as read-only facts. Station presentation stays off. No station UI was built.

## Modules

| Path | Role |
|---|---|
| `public/ui/state.js` | Pure snapshot and view-model. No DOM. No Three.js. Does not import `game.js`. |
| `public/ui/events.js` | Pure accepted-event translation. No DOM. No Three.js. No simulation imports. |
| `public/main.js` | Ingests each completed tick and builds the view after the catch-up loop. `hud()` is unchanged and still paints the DOM. |

`state.js` reads `terrain.js` (`HOME`, `ENEMY`), `weapons.js` (`SUITS`, `WEAPONS`, `MEDKIT`), `loadouts.js` (`PACKS`) and `resources.js` (`energyPercent`). `formatRunClock` duplicates `game.formatTime` (`MM:SS.t`) so the adapter does not import the simulation. Invalid or negative times stay `null`.

## Names UI-1 should call

From `public/ui/state.js`:

- `CAPABILITIES`
- `capabilityFlags(catalog)`
- `buildSnapshot(game, player, input)`
- `adaptSnapshot(snapshot)`
- `adaptState(game, player, input)`
- `formatRunClock(seconds)`

From `public/ui/events.js`:

- `EVENT_QUEUE_BOUND` (64)
- `EVENT_ID_MEMORY` (2048)
- `CHANNEL_BOUNDS`
- `createEventLog()`
- `startSession(log, sessionId)`
- `currentSession(log)`
- `eventWatermark(log)`
- `beginFrame(log)`
- `ingestTick(log, packet)`
- `ingestSimulationTick(log, game, player)`
- `endFrame(log)`
- `eventQueue(log)`
- `eventChannels(log)`
- `eventLogSize(log)`

`adaptState` is the live view. `eventQueue` and `eventChannels` are the retained cues. `currentSession` is the presentation session. It is not reset when `game.tick` restarts. `endFrame` returns the cues accepted in that render frame, or `[]` when the frame ingested no tick. `main.js` currently discards that return value. The queues still keep the cues.

## What main.js does each frame

1. `beginFrame(presentationLog)` at the start of `frame`.
2. After the existing `events()` call, and before the next tick replaces `game.events`: `ingestSimulationTick(presentationLog, game, player)`.
3. After the catch-up loop, on both the playing and inactive paths: `endFrame`, then `presentationView = adaptState(game, player, input.state)`.
4. `reset()` calls `startSession(presentationLog)` after it rebuilds the player and game.
5. `window.longFeudDiagnostics` adds `presentation: presentationView`.

`events()` still owns audio and the existing notice. The new layer does not call `audio.js`. A numerical recovery `reset()` happens before ingestion of that tick, so the broken tick is not translated. A lethal failure is ingested before `failAttempt()`.

## Capabilities

`capabilityFlags` ignores its argument. A `WEAPONS` row, or any catalogue list, cannot turn a flag on.

| Flag | UI-0 |
|---|---|
| exercise, health, energy, arsenal, pack, shield, medkit | on |
| repair, medical | on, because the tools execute, not because the catalogue lists them |
| online, roster, chat, stations, match, voice | off |
| handGrenade, mine, beacon, damageBearing, loadoutEditor | off |

`view.stations.presented` is that `stations` flag, so it is `false`. `view.stations.facts` is a copy of `{ id, teamId, hp, maxHp, operational, claimantId }`. `view.stations.drillComplete` reads `game.drillComplete`. `view.loadout.queued` copies `player.pendingPreset`. `view.loadout.editor` is false. `view.online`, `view.roster` and `view.chat` stay disabled.

Repair-drill mode (`mode !== 'exercise'`) suppresses the flag instruction, marker and run clock. UI-5 draws the drill label, objective and station bar on the existing HUD groups. See the UI-5 section.

## View fields

`buildSnapshot` copies scalars and slim events. It does not alias the live player, the live event objects, or the station objects. Mutating the snapshot or the view does not write the simulation.

Health (`view.health`): `hp`, `maxHp`, `displayHp` are the finite values or `null`. `dead` is false whenever `hp > 0`, including `0 < hp < 1`. A positive fraction below 1 is shown with `String(hp)`, so the label is never `"0"` or `"0 / max"`. Unknown `hp`, `maxHp`, `alive` or `energy` stay `null`, not `0` and not the suit maximum. `critical` is true only when both HP values are known and `hp / maxHp <= 0.25`.

Energy (`view.energy`): fraction clamped to `[0, 1]`, `percent` from `energyPercent`, `low` when the known fraction is `<= 0.15`. `NaN` is unknown.

Movement (`view.movement`): `jetting` and `thrust` are `player.jetting` only. A held jet key is `jetInput` and is not thrust. `ski`, `grounded` and `airborne` stay separate. `speedKmh` is horizontal-and-vertical speed times 3.6 when velocity is known, otherwise `null`.

Equipment (`view.equipment.slots`): occupied slots only, in slot order. Slot number is the 1-based index in `player.slots`. Empty placeholders are omitted. `selected` is the occupied slot whose id is `player.selected`.

Ammunition items: `resource.kind === 'ammo'`, `resource.id` is the weapon's `resource` key, `resource.count` is `player.ammo[id]`. `ready` is true only when cooldown, equip delay and count are known, cooldown and equip delay are `<= 0`, and count is `> 0`.

Repair and Medical (`kind === 'tool'`): `resource.kind === 'energy'`, `count` is `null`, `funding` is `'energy'`, `supported` is true. `energyFunded` is true when current `player.energy > 0`. `paidThisTick` is true when `toolPlan.weaponId` is this item and `toolPaid > 0`. `target` is `'valid'` when that plan exists, `'invalid'` when the selected tool has a rejection, otherwise `null`. `rejectionReason` uses `game.toolReject` first, then this tick's `shot_rejected` for that item, then `lastRejectReason` only when it is a known tool reason and the item is selected. A tool is `ready` only when the target is valid and energy is funded. It is `false` when the target is invalid. It is not ready merely because `WEAPONS` has a row.

Pack: `id`, `name` from `PACKS`, `passive` when the pack is `energy`, `active` when the pack is `shield` and `player.shieldActive`. Shield: `equipped`, `active`, `lockout` (`player.shieldLockout`), `depleted`.

Medkit: `count` is the finite `player.medkits` or `null`. `healing` follows `player.medkit`. `delivered` and `elapsed` come from that channel. `duration` and `amount` are `MEDKIT` only while the channel is active. The count is not refunded here. Delivered healing is whatever the simulation stored, not a hardcoded 35.

Objective is snapshot-derived. Clearing `game.events` does not clear a carrier.

| Phase | Key | Text | Carrier | Marker |
|---|---|---|---|---|
| ready | `exercise.ready` | Leave the home pad to start | false | enemy |
| outbound | `exercise.outbound` | Recover the enemy standard | false | enemy |
| carrying | `flag.local_carrier` | YOU HAVE THE ENEMY FLAG · Return home | true | home |
| complete | `exercise.complete` | FLAG SECURED · RUN COMPLETE | false | none |
| failed, or `alive === false` | result `exercise.failed` | SUIT LOST · ATTEMPT FAILED | false | none |

Complete also sets `result` with the same title and the frozen `elapsed`. Failure clears `instruction` and `instructionKey` and puts the title on `result`. `result.cause` is `player_died.cause` when that event is still on the tick, otherwise `null`. `clock` matches `formatRunClock(elapsed)`.

`exercise.outbound` is the durable line. It is the sentence the current HUD already shows. It is not the catalog announcement. The depart cue uses catalog key `exercise.depart` ("Run started") and does not replace the durable line.

`view.session` is simulation metadata: `tick`, `simTime`, `mode`, `phase`, `paused`. Presentation session identity lives on the event log.

## Events

Cue shape: `{ id, sessionId, sequence, tick, simTime, simType, type, channel, subjectId, objectId, payload }`.

Id format: `${sessionId}:${tick}:${index}`. Assigned once in the log. Never written onto the simulation event. Two events of the same sim type in one tick get indexes `0` and `1`. Synthesized cues use the next indexes.

Duplicate delivery is the whole committed tick: key `${sessionId}:${tick}`. A second `ingestTick` of that key returns `[]` and does not emit again. That also drops the frozen follow-up that clears `game.events` without incrementing `tick`. A second, different batch at the same tick without a new session would also be dropped. The simulation does not do that.

`startSession` clears the queue, seen ids, target lives, medkit tracking, watermark and the open frame's accepted cues. It does not clear `frameOpen`. Reused tick numbers in the new session do not collide with or restore the old cues.

`beginFrame` then `endFrame` with no `ingestTick` returns `[]` and does not grow the queue, even if `game.events` still holds the previous tick.

Translation (sim type stays on `simType`):

| Sim type | Presentation `type` | Channel |
|---|---|---|
| `depart` | `exercise.depart` | objective |
| `pickup` | `flag.local_pickup` | objective |
| `complete` | `exercise.complete` | objective |
| `player_died` | `exercise.failed` | objective |
| `damage_applied` self or `kind === 'player'` | `damage.self` | other |
| other `damage_applied` | `hit.hp` | localResult |
| `shield_absorbed` | `hit.shield` | localResult |
| `shot_rejected` reason `ammo` | `ammo.empty` | refusal |
| `shot_rejected` reason `cooldown` | `weapon.cooldown` | refusal |
| `shot_rejected` tool reason | `tool.invalid` | refusal |
| other `shot_rejected` | `shot.rejected` | refusal |
| `medkit_rejected` reason `empty` | `medkit.empty` | refusal |
| other `medkit_rejected` | `medkit.rejected` | refusal |
| `medkit_started` | `medkit.begin` | recovery |
| `medkit_interrupted` | `medkit.interrupted` | recovery |
| `healing_applied` | `healing.applied` | recovery |
| `shield_depleted` | `shield.depleted` | refusal |
| `shield_toggled` | `shield.toggled` | other |
| `selection_rejected` | `selection.rejected` | refusal |
| anything else | the sim type | other |

`damage_applied` has no killed flag. Target destruction is synthesized. Compare target HP across ingested ticks. One positive-HP to dead transition per life emits `target.destroyed` (`simType` `target_destroyed`, channel `localResult`, payload `{ targetId, life, hits }`). The respawn timer does not emit again. A new life starts when HP returns, with no cue. The first sight of an already-dead target is not a transition. Targets are sorted on a copy by id. `game.hits` is not incremented here.

Medkit completion is synthesized as `medkit.complete` only when an active channel disappears without `medkit_interrupted`, `player_died` or `spawn`. `payload.delivered` is the stored channel total plus this tick's `healing_applied` amounts whose `source` is `medkit`. It is not forced to 35.

Bounds, newest retained:

| Store | Bound | Source |
|---|---|---|
| Recent ids | 2048 | Event catalog |
| History queue | 64 | UI-0 choice. The catalog's 64 is the reorder buffer, not a history length. |
| objective | 4 | One visible plus three waiting |
| localResult | 2 | Spec local-result rows |
| refusal | 4 | UI-0 choice. The spec shows one contextual line. |
| recovery | 4 | UI-0 choice. The catalog has no separate recovery budget. |
| other | 8 | UI-0 choice, so internal events still receive ids |

The 64-envelope / 250 ms reorder buffer is not implemented. Solo ticks arrive in order. A later transport (UI-8) owns that buffer. `eventWatermark` stores the last accepted sequence. Lower sequences are not yet rejected, because nothing delivers them out of order.

## Not in UI-0

UI-1, below, adds the HUD. These limits still apply to the adapter:

- UI-0 did not draw. It did not change opacity or marker placement.
- No station, roster, chat, online, voice or loadout-editor UI.
- No gameplay edits under `public/` except `main.js` orchestration.
- `public/standalone.html` was not regenerated. `esbuild` is not installed. Do not hand-edit that file.

## UI-1 live exercise HUD

`public/ui/hud.js` owns the live HUD DOM. `createHud(document, { onRestart })` builds it once inside `#hud`. `render(view, frame)` reads a UI-0 view and writes text, hidden, class, style and ARIA only when the displayed value changes. It does not import the simulation and it does not write gameplay. `projectHud`, `layoutBands`, `placeMarker` and `changedHudFields` are pure and have no DOM.

`main.js` dropped the old `hud()` writer. Each frame calls `hudView.render(presentationView, { markerScreen, exclusive, viewport, coarse })`. `projectMarker` in `main.js` still projects the flag through the camera. A point behind the camera is pinned to the side (`x` 48 or width−48, `y` 45% of the height) instead of fading the marker. `placeMarker` then moves that point so the label box misses the resource group, the equipment group, the clock, the objective, the key-hint band, the wordmark and the Menu button. The menu and a result hide the marker (`exclusive`).

The suit-lost and completion screens are `#hud-result`, not a relabelled menu. On the completion frame `sound.update()` runs while input is still active, then `openResult` pauses input, removes `playing`, adds `body.result-open`, and hides `#restart-button`. Later frames while `result-open` skip `sound.update()`, because that call silences every voice once input is inactive. Failure still calls `sound.reset()` before the result opens. `body.result-open #menu` is `display: none`, so that screen has one control, `#hud-restart`. Its label comes from `result.actions` (`Restart`). R while inactive still calls `reset()`, and then `restoreBriefing()` when a result is open. Suit buttons still call `reset(suit)`. The note under the suit picker says choosing a suit starts a fresh exercise. While a result is open the HUD hides speed, the KM/H unit, the motion line and readiness. HP, the critical flag and the frozen clock stay.

### View-model fields UI-1 added

`objective.result` still has `key`, `title`, `elapsed` and `cause`. It now also has `time` (`formatRunClock(elapsed)`, the same string as `objective.clock`) and `actions: [{ id: 'restart', label: 'Restart' }]`. Failure still leaves `cause` as the simulation word (`blast`). The HUD maps `blast` to "Self-inflicted blast". Completion keeps `cause` null. Carrier state still comes from `phase === 'carrying'` on the snapshot, not from a pickup cue.

### DOM ids and classes UI-2 and UI-3 hook

Live groups: `#hud`, `#hud-clock`, `#hud-mode`, `#hud-run-time`, `#hud-hits`, `#hud-objective`, `#hud-carrier`, `#hud-instruction`, `#hud-resources`, `#hud-suit`, `#hud-speed`, `#hud-motion`, `#hud-hp-value`, `#hud-hp-track`, `#hud-hp-fill`, `#hud-critical`, `#hud-energy-value`, `#hud-energy-track`, `#hud-energy-fill`, `#hud-low-energy`, `#hud-pack`, `#hud-equipment`, `#hud-selected-name`, `#hud-readiness`, `#hud-resource-value`, `#hud-resource-kind`, `#hud-slots`, `#hud-medkit`, `#hud-marker`, `#hud-marker-text`, `#hud-result`, `#hud-result-title`, `#hud-result-time`, `#hud-result-cause`, `#hud-restart`. There is no `#hud-identity`. The top bar wordmark already carries the name.

Classes: `.hud-group`, `.hud-backing`, `.hud-badge-backing`, `.hud-foreground`, `.hud-marker-shape`, `.hud-marker-label`, `.hud-slot`, `.hud-slot-backing`, `.hud-slot-foreground`, `.hud-slot-underline`, `.is-selected`, `.is-empty`, `.is-home`, `.is-enemy`, `.is-critical`, `.is-low`. Body classes: `hud-stacked` (both groups on the bottom, equipment above the resource group), `hud-stack-slim` (stacked equipment keeps the medkit count on the first row, as `MED 1`), `hud-tight` (resource keeps HP and energy only), `hud-hint-off` (key hint hidden), `hud-corner` (touch landscape: resources under the wordmark, equipment under the Menu button, both above the aiming band), `hud-clock-short` (corner clock keeps the run time only), `hud-corner-split` (landscape slots sit on their own row under the selected name), `hud-title-compact` (hides the wordmark subtitle while playing or on a result), `hud-contrast` (not applied by UI-1), `result-open`.

`#notice` is removed. UI-2, below, draws the three channels inside `#hud`. `layoutBands` still returns `notice`, the old clearance rectangle, so `placeMarker` and the short-viewport tests keep a real obstacle. `render` still sets `--hud-notice-top` from that rectangle. The channel boxes use their own inline geometry. `#restart-button` remains the pause-menu control. There is no station node and no backing slider.

### CSS variables UI-3 can drive

On `:root`: `--hud-backing` (0.18), `--hud-backing-applied`, `--hud-contrast-backing` (0.95), `--hud-select-tint` (0.12), `--hud-backing-ink` (`8 18 27`), `--hud-safe`, `--hud-core-max`, `--hud-resource-width`, `--hud-equipment-width`, `--hud-compact-resource` (88), `--hud-compact-equipment` (56), `--hud-stack-gap`, `--hud-bottom-reserve`, `--hud-clock-top`, `--hud-clock-width`, `--hud-objective-top`, `--hud-objective-width`, `--hud-notice-top`. Corner placement also sets `--hud-corner-resource-top`, `--hud-corner-resource-left`, `--hud-corner-resource-width`, `--hud-corner-equipment-top`, `--hud-corner-equipment-left`, `--hud-corner-equipment-width`, `--hud-corner-equipment-height`, `--hud-corner-objective-left` and `--hud-slot-size`. While `hud-corner` is on, `render` also writes inline `top`, `left`, `width` and `height` on the two groups and inline `top`, `left`, `width` and `transform: none` on the objective, and clears those inline styles when the class is off. Independent and unused by UI-1: `--hud-chat-backing` (0.60), `--hud-station-backing` (0.50), `--hud-scoreboard-backing` (0.65), `--hud-dialog-backing` (0.90), `--hud-dialog-scrim` (0.12).

The feather is a radial gradient on `.hud-backing`. Its peak is `--hud-backing-applied` and it fades to transparent. `.hud-badge-backing` uses `min(0.8, backing + 0.10)`, so the default peak is 0.28. Foreground text is full strength on `.hud-foreground`. No parent opacity, no `backdrop-filter`, no full-screen scrim. The selected slot is a 12% tint on `.hud-slot-backing` plus a full-strength underline. Empty ammo is the suffix " 0", not a faded slot. `body.hud-contrast` points `--hud-backing-applied` at 0.95. UI-1 does not add that class and does not build the slider. `render` sets the live variables above from `layoutBands` when the value changes. Wide viewports keep a 40px reserve floor. A coarse pointer reserves 176px when that still clears the crosshair. Otherwise the reserve is the wrapped hint height plus an 8px gap, or 0 when the hint is hidden.

### Layout numbers

`HUD_METRICS` matches those variables. The test `layout metrics stay on the same numbers as styles.css` reads `public/styles.css` and fails if the root font size, the HUD widths, the 40px and 176px reserves, the joystick rem offsets, the touch-button min sizes, the hint line-height, the corner custom properties, the `body:not(.hud-corner)` scope on the 667px rule, or the landscape line-heights drift from `HUD_METRICS`. Those landscape line-height strings stay in the file so the needle test still matches. The placed group height is no longer that stack. Later rules under `#hud-resources` and `#hud-equipment` use `line-height: 1.2`, and `layoutBands` sizes each group from its rows. See the UI-6 section. `layoutBands` multiplies the rem values by the 16px root. The safe-area inset in that model is 0. `styles.css` still adds `env(safe-area-inset-bottom)` on the controls. A CSS edit that changes one of the locked strings fails the test until `HUD_METRICS` uses the same number.

Side by side only when the viewport is at least 668px wide (`safe * 2 + 304 + 300 + 16`). Narrower viewports stack both groups on the bottom. The CSS media query stacks at `max-width: 667px`, and `body.hud-stacked` repeats it. Equipment is two flow rows: the header (name, count or ENERGY, readiness, medkit) and the slots. `hud-stack-slim` shortens the medkit to `MED 1` on that header. The stacked resource border box is still `height: var(--hud-compact-resource)`. `render` writes that variable from the row sum, so the border box matches the rows and does not grow into the equipment group. `hud-tight` also hides the suit and speed row so HP and energy remain. The key hint uses `line-height: 28px`. Its `kbd` chips use `line-height: 1` and no vertical padding, so a wrapped row stays 28px. `rows = ceil(750 / available width)`. At 390px that is 3 rows. `--hud-bottom-reserve` is that height plus 8px, and at least 40px wider than 800px. At 667×375 the hint is hidden: two rows plus both groups cannot sit under the 96×96 crosshair box. While playing or on the result screen, viewports at or under 800px hide the wordmark subtitle. The clock stays on the top safe line when it clears the wordmark and the Menu button, narrowing if needed, and otherwise moves below the top bar. The medical slot reads MED. The slot row is `flex-wrap: nowrap`, with the number above the label and the selected underline kept. The marker label box is 168px wide in both the metric and `#hud-marker`, with `overflow: hidden`.

A coarse pointer keeps the desktop hint hidden. Touch controls come from the stylesheet and from `touchControlRects`: the joystick is 112×112 at `left: 1.5rem` and `bottom: 1.1rem`; each of the six buttons is at least 60×55 (52 wide at or under 440px), or wider when the label ink needs it, gap `0.55rem`, `right: 1rem`, `bottom: 1.4rem`. The painted row no longer uses `max-width: calc(100vw - 9.5rem)`. While playing, `#touch-controls` is `position: absolute; inset: 0; overflow: hidden`, and each button is `position: absolute`. The layout model still budgets a row as the viewport width minus 9.5rem and returns one rectangle per button. The 176px reserve is used only when the bottom groups still clear the crosshair, the top bar and those controls. Phone portrait 390×780 still uses it. A shorter coarse portrait that cannot, including 360×640, reserves only the real control height plus 8px. Desktop layouts and phone portrait are unchanged.

Touch landscape (`pointer: coarse` and width greater than height), from 568×320 through 932×430, anchors the resource block to the top left and the equipment block to the top right. Both end at or above 35% of the height. The band from 35% to 65% contains no HUD group. The crosshair, the marker and the transient notice may sit there. The short clock and the instruction stay top-centre between the blocks. The instruction width is the free gap, at least 120px, with `max-width: 100%` inside that box, and it wraps to two 16px lines (line-height 20px, foreground clipped at 40px). The resource top stays 56px. 844×390 and 932×430 use the corner stack (suit, HP, energy, pack) at height 78, with equipment 4px under the Menu button (y 69) at height 30.8. At 568×320 and at 667×375 touch the full stack would enter the aiming band, so the suit row is hidden and the resource is 47.2px at y 56. Equipment at 568 is 47.2px (two slot lines) at y 64.2. Equipment at 667×375 touch is 30.8px at y 64.2. A centred 120px instruction plus 8px gaps is what fixes the 568 widths. 180px and 200px would shove the instruction off centre or drop the gap.

The five medium labels are DISC, CHAIN, G.L., REPAIR, MED. Row width is characters times the measured semibold advance, plus 4px between cells. The advances are the measured ink of those 22 characters divided by 22: 9.53 at 16px, 7.38 at 12px, 6.27 at 10px. Landscape cells are `min-width: max-content` and `flex: 0 0 auto`, so a cell cannot shrink into its neighbour. The used slot size is 16px on desktop side-by-side and 12px otherwise. 568×320 keeps 12px inside the 192px block. The 10px advance stays in the ink table for an 11px key. Desktop side-by-side still uses the 16px row inside the 300px block. Stacked portrait still uses the 12px row in the leftover column (name cap 5.5rem, a short count, two 8px gaps). Those desktop and portrait slot rules were not restyled.

`main.js` passes `matchMedia('(pointer: coarse)').matches` into the HUD on each frame. `public/input.js` still samples that query once at `createInput` and still owns pointer lock. The HUD no longer follows the stale snapshot. The audio lines above `openResult` were not moved.

### Why round 2 said 568×320 was clear

Chrome painted overlaps. The model scored a different rectangle, and it scored the wrong question.

- Clearance was only against a 96×96 crosshair box. Side columns at crosshair height missed that box and still sat in the aiming band. At 844×390 the model itself placed resources at x 32, y 153, 304×88, level with the crosshair. The test accepted it.
- Slot cells used `min-width: 0` and `flex: 1 1 0`. The group rectangle could fit while the glyphs overflowed and overprinted. The stacked one-line grid also gave the selected name 5.5rem and the slots `minmax(0, 1fr)`. That is the crushed row the review saw ("Disc lau…", the medkit line still up, the slot names gone). The model never measured label ink.
- At 568×320 the model left-aligned the objective. A 369px instruction reached the side blocks. The review wants that line centred.
- The model height was the border box. The CSS line stack was taller, and `overflow: visible` keeps `getBoundingClientRect` on the border box, so the test still passed.
- `input.coarse` was sampled once. The stylesheet query is live. A device-mode change after load showed the joystick while the HUD still placed the desktop stack.
- The round-2 568 model rectangle was x 24, y 89, 204×60. That border box misses the joystick (y about 190) on paper. The rectangle cited from Chrome (x 32–336, y 160–245) is the 844×390 corner block, not that 568 model. The `max-width: 667px` rule also set both groups to the full core width. It loses to `body.hud-corner` on specificity, but only when that class and the variables are present. Round 3 scopes the rule to `body:not(.hud-corner)` and pins the group geometry inline while `hud-corner` is set, so the painted border box is the model rectangle.

### Not verified in a browser

Neither UI-1 round 3 nor UI-2 was opened in a browser here. Playwright did not connect. The checks are `npm test` rectangle math and event-log assertions. These are still unobserved on a painted page:

- The top-anchored blocks, the 12px slot row, and the centred instruction at 568×320, including the new `max-width: calc((100vw - 184px) / 2)` cap.
- Feather strength, the 28% channel badges, the 12% selected tint, the underline, and text over the valley.
- That `#hud-restart` is the only visible Restart control on the suit-lost screen.
- Touch controls, pointer lock, the suit picker, the sound toggle, and `window.longFeudDiagnostics`.
- `projectMarker` through the Three.js camera. Only the obstacle step was tested.
- A running audio context. Objective cues are claimed in pure tests. Firing, impact and movement loops were not played back here.
- The WebGL scene, the crosshair, the channel notes, and the 120 ms hit flash.
- Pickup while a target result and a refusal are visible, muted audio in the page, pause with a visible note, and rapid restart.
- `public/standalone.html`. `esbuild` is not installed (`node_modules/esbuild` is absent). The file was not regenerated and was not hand-edited.

## UI-2 notification channels

`public/ui/events.js` keeps the UI-0 history queues and adds a presentation clock. `advancePresentation(log, dt, { paused, invalidate })` moves that clock only while the solo simulation is running. A paused call freezes every lifetime. The first running call after a pause drops rows `invalidate` rejects and does not replay objective audio. `main.js` advances the clock by consumed simulation steps (`steps * FIXED_DT`) and, on resume, drops a pickup that is no longer carried, a critical-health line once HP is above 30%, and a low-energy line once energy is above 20%.

`visibleNotifications(log)` returns the newest unexpired rows: one objective, two local results, one refusal, one recovery. History bounds are unchanged (objective 4, local result 2, refusal 4, recovery 4, other 8). `startSession` clears the live rows, the clock, the hit flash, threshold arming and the pickup-suppression flag.

Shown copy, with lifetime: Run started (2 s), You have the enemy flag (3 s), Target destroyed (2.5 s), Critical health (2 s), Low energy (2 s), `{item}: out of ammunition` (2 s), No Medkit remaining (2 s), tool and pack refusal sentences (2 s), Shield absorbed (120 ms), Shield off: energy depleted (2.5 s), Healing interrupted: `{reason}` (2 s), Healing complete: `{delivered} HP` (2 s). The delivered number is truncated to a tenth and is not rounded up to 35. `weapon.cooldown`, `healing.applied`, `medkit.begin`, `exercise.complete`, `exercise.failed` and channel `other` are not toasts. UI-6 shows `hit.shield` for 120 ms, and only when the simulation emits `shield_absorbed`. Complete and failed stay on `#hud-result`. A pickup row and its frame cue are removed when completion or failure is accepted, including in the same frame.

Critical HP cues arm at ≤25% and re-arm only above 30%. Low energy cues arm at ≤15% and re-arm only above 20%. The stable CRITICAL and LOW ENERGY labels in `state.js` are unchanged. `hit.hp` sets a 120 ms `hit` flag. `#hit-flash` reads that flag. There is no damage-direction wedge. Self damage stays on channel `other`.

Station events (`station_denied`, `repair_drill_started`, `station_destroyed`, and the other station types) stay on channel `other` and are not shown. `view.stations.presented` is still false.

`presentNotice` carries two lines that are not simulation events: the pointer-lock sentence on the refusal channel, and "Position recovered. A fresh exercise is ready." on the objective channel. Both last 2.5 s.

### DOM ids UI-3 will hook

`#hud-objective-note`, `#hud-objective-note-text`, `#hud-local-results`, `#hud-local-result-0`, `#hud-local-result-1`, `#hud-refusal`, `#hud-refusal-text`, `#hud-recovery`. Each note is `role="status"` and `aria-live="polite"`. The backing child uses `.hud-badge-backing` (28% peak). Recovery text shares the refusal box, so it is not a fourth obstacle. `#hit-flash` remains the accepted-hit mark. There is no `#notice`.

`frame.notifications` is the object `render` reads. Empty channels stay `hidden`. Inline `left`, `top`, `width` and `height` come from `objectiveNote`, `localResults` and `refusal` on `layoutBands`. Those boxes are 32 px tall (two 14 px lines). The stack is 136 px wide. The row is 112 + 4 + 120 + 4 + 136. The placer keeps them off the wordmark, Menu button, clock, objective, resources, equipment, joystick, action buttons, desktop hint and the 96×96 crosshair at the mandated viewports, including touch 568×320. In touch landscape a note may enter the 35–65% band only while it sits entirely above the crosshair.

### 568×320 width cap

The layout model already returns 192 px resource and equipment blocks at 568×320 touch. If the corner width variable is missing, the base 304 px width paints instead and the equipment block runs off the right edge. `styles.css` now caps both blocks, for `pointer: coarse` and `max-width: 666px`, at `calc((100vw - 184px) / 2)` with `overflow: hidden`. 667 px is outside that query, so the 241 px model width is not capped. The corner objective width is set from `--hud-objective-width` in the same query.

### Audio owner

`sound.event` still plays launcher fire and impact, including practice `damage_applied`. It no longer plays pickup or capture. `sound.present(cues)` is the only objective-cue owner. `objectiveCueAsset` maps `flag.local_pickup` to `flag-pickup` and `exercise.complete` to `flag-capture`. `claimObjectiveCue` plays each event id once. Muted or not-ready audio returns no cue. There is no new asset for critical health, low energy, refusals or the hit flash. `sound.reset` clears the claimed ids.

## UI-3 input ownership, preferences and help

`public/ui/controller.js` owns the mode. Shipped modes are `gameplay`, `menu`, `dead` and `error`. `LATER_MODES` names editor, chat, quick-command, scoreboard, spectator and connection-blocked. `request()` refuses those names, leaves the mode unchanged and returns `stopLoops: 0`. Scoreboard is the only later contract that is not exclusive. No control is bound to an unshipped mode.

`createInput` applies the effect after `request()` has already stored the mode. It then clears held movement, fire, jet and the pending jump and medkit edges, releases pointer lock, and calls `onStopLoops` once when `stopLoops` is 1. `onPause` runs only for `menu`. A second request for the same mode does nothing. Pointer-lock loss opens the menu only while the mode is still `gameplay`, so the unlock caused by opening the menu does not open it again. Lost pointer capture clears mouse and touch holds and does not change mode. Pointer-lock denial stays in `gameplay`, clears those holds and shows the existing drag-fallback sentence. Blur and a hidden page open the menu once from `gameplay`.

Gameplay keys do nothing while the focused element is an `input`, `select`, `textarea`, `button`, contenteditable, or a `textbox`, `combobox` or `listbox`. That includes R while the exercise is inactive. Ctrl, Meta and Alt are not prevented. The pointer id that went down outside gameplay is consumed if that same id then hits the canvas, so the closing press does not fire. A later press does.

`sound.stopLoops()` stops movement loops and marks audio inactive. It does not stop one-shot voices, so the capture cue started on the completion frame can finish. `sound.pause()` is unchanged and still silences every voice. The page still calls `pause()` on `visibilitychange` and `pagehide`. Opening the menu no longer calls `pause()`.

Help text is `desktopHintText` and `controlGridText`. `main.js` fills `#desktop-hint` and `#control-grid` from `createBindingMap()` on boot. The static markup is the no-JS fallback. There is no rebind control.

### Preferences

`public/ui/preferences.js` stores `long-feud-preferences-v1` at version 1. Missing storage, a store that throws, malformed JSON and a version other than 1 return defaults and do not throw. A version-1 record clamps fields and drops unknown keys. `reset()` writes the defaults.

Allowed ranges, clamped so the HUD rectangles still miss each other:

| Field | Min | Max | Default |
| --- | ---: | ---: | ---: |
| HUD scale | 0.94 | 1 | 1 |
| Text size | 0.85 | 1 | 1 |
| Safe-area inset | 0 px | 12 px | 0 |
| HUD background opacity | 0% | 60% | 18% |
| Volume | 0 | 1 | 0.6 |

Scale and text only shrink. At 667×375 and 568×320 several HUD boxes already touch. A scale or text size above 1 would intersect them. The safe inset is extra pixels inside the existing 24 px margin. `layoutBands` returns the same object when scale, text and inset are the defaults. Otherwise it shrinks the clock, objective, resources, equipment, hint and the three notes about their centres, then crops anything that crosses `24 + inset`. Wordmark, Menu, crosshair, joystick and the touch buttons are not scaled. The slot row still fits the equipment width at those limits.

`--hud-backing` stays the saved slider. Badges use `--hud-badge-backing`, which is the saved value plus 0.10, capped at 0.80. Palette `high` adds `body.hud-contrast`, forces the live backing and the badge variable to 0.95, and does not overwrite the saved slider. Turning it off restores that saved value. `--hud-dialog-backing` (0.90), `--hud-dialog-scrim` (0.12), `--hud-chat-backing`, `--hud-station-backing` and `--hud-scoreboard-backing` are not written by the slider. Foreground opacity is not set.

Audio volume and mute are the existing master only. Preferences apply onto `sound` only when a stored preferences record existed, so an older `long-feud-audio-v1` volume is not replaced by the preference default on first run. The menu sound controls and the settings controls call the same `setEnabled` / `setVolume`. There is no effects, objective, voice or music bus, and no ski toggle.

### DOM and exports UI-4 can hook

Controller: `createController`, `request`, `mode`, `exclusive`, `SHIPPED_MODES`, `LATER_MODES`, `createBindingMap`, `desktopHintText`, `controlGridText`, `renderDesktopHint`, `renderControlGrid`, `focusOwnsGameplay`, `browserShortcut`.

Input: `start`, `pause`, `enterMenu`, `enterDead`, `enterError`, `clear`, `sample`, `bindings`, `controller`. `enterDead` does not rewrite the briefing title. WebGL context loss calls `enterError` once.

Preferences: `createPreferences` (`get`, `set`, `reset`, `backing`, `variables`, `source`), `loadPreferences`, `savePreferences`, `applyPreferences`, `sanitizePreferences`, `cssVariables`, `liveBacking`, `badgePercent`, `badgeOpacity`, `defaultPreferences`, `PREFERENCE_VERSION`, `PREFERENCE_KEY`, `PREFERENCE_RANGES`.

Elements: `#open-settings`, `#hud-settings`, `#hud-settings-panel`, `#hud-settings-title`, `#hud-scale`, `#hud-text`, `#hud-safe`, `#hud-opacity`, `#hud-palette`, `#hud-reticle`, `#hud-reduced-motion`, `#hud-reduced-flash`, `#settings-sound-toggle`, `#settings-volume`, `#settings-back`, `#settings-reset`. The panel is a sibling of `#menu`, not inside it. While it is open, `#menu` is `inert`. Escape closes the panel and returns focus to `#open-settings`. Settings stays in menu mode.

CSS variables written on the root: `--hud-backing`, `--hud-badge-backing`, `--hud-scale`, `--hud-text`, `--hud-safe-extra`. An inset above 0 also sets inline `--hud-safe` to `24 + inset` px. Inset 0 removes that inline property so the stylesheet's `24px` remains. `render` publishes the tuned `--hud-resource-width`, `--hud-equipment-width`, `--hud-slot-size` and the existing placement variables. Body classes: `hud-contrast`, `hud-palette-night`, `hud-reduced-motion`, `hud-reduced-flash`, `hud-scaled`. Reticle classes on `#crosshair`: `reticle-cross`, `reticle-dot`, `reticle-chevron`.

`longFeudDiagnostics()` adds `inputMode` and `preferences`.

### Not verified in a browser

UI-3 was not opened in a browser. Playwright did not connect, and no local browser window was opened. `npm test` is the check (160 passing, the previous 143 plus the new input, preference and layout tests). These are still unobserved on a painted page:

- Keyboard-only start, pause, settings, back and restart, and focus return to `#open-settings`.
- The settings panel, its 90% surface, the 12% scrim, and the absence of a backdrop blur.
- Pointer-lock denial and the drag fallback in a real browser.
- Touch hold, release and cancel on a device.
- Whether a movement loop is actually silent after a menu, result or error transition. The test counts `onStopLoops`. It does not play audio.
- Reticle glyphs, the night ink, reduced flash, and high-contrast paint.
- HUD scale, text size and safe inset as painted pixels. The rectangle test uses `layoutBands`, not a screenshot.
- `public/standalone.html`. `esbuild` is not installed (`node_modules/esbuild` is absent, and `import('esbuild')` throws `ERR_MODULE_NOT_FOUND`). The file was not regenerated and was not hand-edited.

## UI-4 station prompt, saved presets and the loadout editor

Built. A foreman browser review of the first build found seven presentation defects. This revision fixes those defects. Headless Chrome cannot start in this sandbox (`bootstrap_check_in` permission denied), so this revision was not opened in a browser here. `npm test` passed in this worktree: 192 tests, 0 failures (the previous 188 plus the review-layout test, the pressed-preset test, the offer-line test and the refit-result lifetime test). `node_modules/esbuild` is absent. `import('esbuild')` throws `ERR_MODULE_NOT_FOUND`. `npm run export` was not run. `public/standalone.html` was not regenerated and was not hand-edited. UI-5 and UI-6 were not started in the UI-4 pass. `public/stations.js` and `public/loadouts.js` were not modified. No export was added to either module.

### Saved presets

`public/presets.js` is pure. It has no DOM. `createPresetBook(storage)` keeps the preset list, the selected id and the automatic-refit preference under `longFeud.loadouts.v1` at version 1. Every load goes through `validateLoadout`. Malformed JSON, a version other than 1, an illegal preset and a store that throws each recover to a usable book and emit exactly one `presets.recovered` notice. Missing storage stays in memory, emits no notice and does not throw. The stored record is `version`, `selectedId`, `autoRefit` and presets of `id`, `name`, `armourId`, `items`, `packId`, `revision`. HP, energy, ammo, cooldown, the carried flag and station state are not written. Delete refuses to go below three presets. `edit` validates before save and does not call `normalisePreset`, so an illegal combination is not replaced. `reset` restores the three suit defaults, selects `light` and sets automatic refit off.

### Station prompt

`stationPrompt` in `public/ui/loadouts.js` is the view. `public/ui/hud.js` paints it. The group is `#hud-station` inside `#hud`, with `#hud-station-line` and three meters: `#hud-supply-meter`, `#hud-refit-meter`, `#hud-repair-meter`. The group contains no buttons. It uses `--hud-station-backing` (0.50). High contrast sets that token to 0.95. The backing rule is `#hud-station .hud-backing`, so it does not follow the live HUD slider. There is no power-grid sentence.

The one line comes from `getStationEligibility` and, when that report is ok, from `player.denial`. When the preset name equals the suit name the offer is `F — Refit: Heavy`. When the names differ it is `F — Refit: Raid (Heavy)`. Already equipped: `Already equipped — Supplying`. A committed refit shows `Committed: <suit> · <item names>` on the station line for that tick, and `refit_committed` also posts one `Refit complete` line on `#hud-local-results` for 2.5 seconds. A cancel shows the refusal sentence on the station line for that tick, and `refit_cancelled` posts one `Refit cancelled: <sentence>` local-result line for 2.5 seconds. `station_denied` stays unpresented. Supply, refit preparation and station repair are separate meters. Refit preparation is 42 ticks. `WAIT_TICKS` is not exported. On the commit tick `player.refit` is already null, so tick 42 is taken from the `refit_committed` event. A disabled station shows `Repairing: <hp> / 150 to restore service` using `STATION_REENABLE_HP`. An operational station shows `Station <hp> / <maxHp>` using `STATION_MAX_HP`.

### Loadout editor

`#hud-loadout` and `#hud-loadout-panel` are appended to `document.body`, not inside `#hud`, so the HUD still has one button (`#hud-restart`). The dialog uses `--hud-dialog-backing` (0.90) and `--hud-dialog-scrim` (0.12). There is no backdrop blur and no parent opacity on the text. z-index is 7. Columns are EQUIPPED (live kit, read-only) and NEXT AT STATION. Controls cover suit, each held slot including an empty choice, pack, the preset list, create, duplicate, rename, delete, reset and the Automatic refit checkbox. The checkbox is off by default. The view writes only the book. It does not set `player.autoArmed`. An illegal edit stays on the draft, shows `<reason>: <validator text>` beside the control and is not saved. Focus is trapped in the panel. Opening the editor focuses the first control and sets `inert` on the menu, the HUD, the touch controls, the top bar and the canvas. Closing clears that `inert` before focus returns. Escape closes the editor even when a control is focused. Back is the Back button. Backspace is left for the name field. An illegal field is `aria-invalid` and points at its reason. The station line is a polite live region. The three meters publish `aria-valuenow`.

`editor` is in `SHIPPED_MODES`. Opening it from play calls `pauseStations` and keeps `body.playing`, so the briefing stays hidden. Opening it from the menu returns to the menu. Entering a bay does not open it. `stationPrompt().opensEditor` is always false.

### Input

`sample()` sends `refitPressed`, `autoRefit`, `presetId` and the full `pendingPreset` from `options.loadoutSource`. Preset id alone would rebuild the suit default and drop a saved edit. F sets one refit edge in gameplay. Repeat does not set another. I opens the editor only in gameplay. I does nothing while the menu, the editor or an editable element owns input. The menu Loadout button (`#open-loadout`) opens the same editor. `#touch-refit` is hidden until a station prompt is active. `placeRefit` gives it a 60×44 box, then 44×44, clear of the six touch buttons and the HUD groups. A cancelled pointer does not raise the edge.

Menu suit buttons call `queueMenuSuit` only. Enter the valley calls `restartExercise` with the selected preset when it starts a fresh attempt. UI-5 branches Restart and R while `game.mode` is `repair-drill`: those calls run `startRepairDrill` instead. Return to flag exercise calls `restartExercise(player, game, book.selected())`. `restart` does not replace the player object.

### Layout

`layoutBands` places the station prompt so it misses the existing HUD rectangles, the touch controls and the crosshair box. A labelled prompt is 220×72 or larger and shows the short names Supply, Refit and Repair. When that box does not fit, the prompt is one line plus three thin unlabeled bars, at least 200px wide. On a short coarse landscape the prompt shares the strip under the aiming band with the three notes, and the notes narrow so the prompt can keep that width. The three meters are stamped from the tuned station rectangle. They may sit inside that rectangle. They do not overlap each other or the line. The identity tune at 1280×720 places the resource group at `720 - safe - bottomReserve - flow.resourceH` (y 508 at the current row stack). `touchControlRects` returns the joystick, the actions box and the six button rectangles. `placeNoticeRect` keeps an 8px lead under the groups. On a short touch landscape, when that lead would leave less than one 50px marker stack above the station strip, the lead shrinks so the notice bottom plus 50px meets the strip. `placeMarker` then flushes under the notice, so the world marker still misses the notice at 568×320. The pressed preset button reads `<name> selected` and has a 2px ink border. The editor checkbox has a 2px ink border. `editorLayout` models a scrollable dialog whose controls are at least 44 px at 390×780 and 568×320. `hintContentWidth` is 910 so the longer F/I hint still fits its row count.

### Edited assertions

`tests/ui-state.test.mjs` renamed `online, roster, chat and station presentation stay disabled` to `online, roster and chat stay disabled while station presentation is on`. Four values flipped from false to true: `listed.stations`, `view.capabilities.stations`, `view.stations.presented`, `view.loadout.editor`. No older suit-reset assertion was present to edit. No assertion in `tests/ui-hud.test.mjs` was rewritten. The two layout tests there are new.

### Not verified in a browser

These were not watched on a painted page:

- The 50% station backing, the 90% editor surface and the 12% scrim.
- Focus trap, focus return and Escape while a select or the name field is focused.
- Touch Refit show, press and cancel on a device.
- Whether the prompt collides with painted HUD pixels rather than the layout rectangles.
- Keyboard-only travel into a bay, the 42-tick refit and the committed equipment row.
- `public/standalone.html`, because `esbuild` is absent.

## UI-5 repair drill presentation

Built. The simulation is unchanged. `public/stations.js`, `public/combat.js` and `public/game.js` were not modified. No second repair simulation was added. UI-6 was not part of this pass. This pass was not opened in a browser. `node_modules/esbuild` is absent. `import('esbuild')` throws `ERR_MODULE_NOT_FOUND`. `npm run export` was not run. `public/standalone.html` was not regenerated and was not hand-edited.

### Menu

`#open-repair-drill` is the quiet button `Repair drill`, placed immediately after `#open-loadout`. `#return-exercise` is the quiet button `Return to flag exercise`. It is hidden in the HTML. It is shown only while the briefing is open, the result is not open, and `game.mode === 'repair-drill'`. Every other `#menu` element, class and sentence is unchanged, including the control-grid sentence `<kbd>R</kbd> Restart the exercise`. The two new buttons have their own rule, `#open-repair-drill,#return-exercise{min-width:44px;min-height:44px}`. `.quiet-button` is unchanged.

`beginDrill` closes settings, clears the result, calls `startRepairDrill`, then `clearRunPresentation` (`input.clear()`, projectile and effect cleanup, `startSession`). It faces yaw 0 and pitch 0, resumes stations, and enters play the way Start does. Suit buttons stay on `book.selected()`, not on the Medium kit the drill spawns. `returnToExercise` calls `restartExercise(player, game, book.selected())`, uses the same presentation clear, faces the exercise yaw, and stays on the briefing. `restart` uses `startRepairDrill` only while the mode is already `repair-drill`. A death in the drill calls `input.pause()` and does not open the flag result.

### View

`adaptState` is still pure. In `repair-drill` the kicker is `REPAIR DRILL`. The objective is `RESTORE HOME STATION`, then `STATION ONLINE · CONTINUE TO FULL REPAIR OR RESTART` once `drillComplete` or `station.operational` is true, then `STATION FULLY REPAIRED` when `hp >= maxHp`. Clock, elapsed, hits, marker and result are null. `stations.drill` copies the live home station every frame. The painted reading is whole hit points: floor, except a full station prints `maxHp`, and a station that is not operational never prints the online threshold before the latch is true. The full reading is `Station <shown> / <maxHp> · Online at 150`. A narrow viewport uses the compact reading `<shown> / <maxHp> · online 150`. `hp` on the view stays the raw station value. Operational is the station latch. It is not inferred from HP. `equipment.rechargeText` is `Release to recharge` only while the repair tool is selected, fire is held, energy is empty or the tool refused for energy, and the refusal is not an aim refusal. Off target still uses `No target`. The string is one view field. The HUD paints it in the readiness slot and does not also toast it. On a stacked row it shares the header and stays clear of the slot row. On the corner the header and the slots are two flow rows. At 568×320 the equipment box is sized for `EQUIPPING`, so `Release to recharge` can need a second header line. That limit is in the UI-6 section.

`repair_drill_complete` is the only new presented event. It becomes one `drill.online` local result, `Home station online`, for 2.5 seconds. `repair_drill_started`, `station_repaired` and `station_enabled` stay unpresented. The drill does not write a flag time or a stored result.

`layoutBands` gains a drill station only when `options.drill === true`, and only after the identity tune. A tall clock splits into a 20px mode line and the station bar and leaves the objective where the exercise put it. Touch landscape packs the mode line, the wrapped objective and the station reading into the gutter between the resource group and the equipment group. The packer uses the same word widths as the test and keeps the full objective sentences. It uses the compact station reading only when the full line does not fit. The equipment box is the same rectangle in exercise and in the drill. Its height is the flow row sum. The default call places the resource group from that sum: `layoutBands({width:1280,height:720}).resource.y` is `720 - 24 - bottomReserve - resource.height` (508 at the current stack). The new station, its line, its bar and its threshold tick miss the other HUD groups, the slot-label row, the real touch-control rectangles and the 35–65% aiming band at 1280×720, 1920×1080, 667×375, 390×780, 844×390, 932×430 and 568×320. The objective already overlapped the notice before this pass. The drill does not add that pair.

`longFeudDiagnostics()` adds `drillComplete`. It already returned `mode` and each station's `hp` and `operational`.

While the pause menu is open in a drill, `main.js` sets the start button to `Resume drill` and the restart button to `Restart drill`. Return to the flag exercise, and the briefing restore, set the restart button back to `Restart exercise` and the start button back to `Enter the valley`. The HTML defaults are unchanged.

### Verified

`npm test` (`node --test tests/*.test.mjs`) passed in this worktree: 205 tests, 0 failures, `duration_ms` 580.864. The tail is in `PEON_REPORT.md`. The previous 194 tests were not edited. `tests/ui-repair-drill.test.mjs` now has 11 tests. One assertion in that file was edited: the held-repair step no longer expects `Station ${String(station.hp)}`. It expects the floored whole-number reading. The file steps `stepSimulation` and `startRepairDrill`. It does not mock stations or combat. It checks the live HP, a fractional HP reading, the one recharge line, the one online notification, hysteresis after reactivation, the full-station reading, the absence of a flag result, drill restart, return onto the selected NEXT preset, the UI-4 refit commit, and the seven drill layouts including objective and station ink.

### Not verified in a browser

A headless Chrome launch in this sandbox died before the debugging port opened (`bootstrap_check_in` permission denied). The painted clip was not remeasured here. The layout test measures the same strings the HUD paints.

These were not watched on a painted page:

- The drill button, the return button, and whether the CSS 44px minimum is the painted size.
- Pointer aim, the recharge line, and the station bar during a real repair.
- The pause menu showing Return to flag exercise only during the drill.
- `public/standalone.html`, because `esbuild` is absent.

## UI-6 core arsenal, tools and the single pack

Built. The simulation is unchanged. `public/combat.js`, `public/weapons.js`, `public/loadouts.js`, `public/physics.js`, `public/game.js` and `public/stations.js` were not modified. No simulation number or rule was changed. UI-7 was not started. This pass was not opened in a browser. `node_modules/esbuild` is absent. `import('esbuild')` throws `ERR_MODULE_NOT_FOUND`. `npm run export` was not run. `public/standalone.html` was not regenerated and was not hand-edited. `#menu` markup was not edited. README controls text was not edited: keys 1–5 already select the held slot and do nothing on an empty slot, and Q already toggles the shield only on medium or heavy.

### Already correct before this pass

The equipment view already listed occupied `player.slots` in order, numbered by key (`index + 1`), and followed `player.selected`. Empty placeholders were omitted. Names, kind and ammo id came from `WEAPONS`. Tools already reported `resource.kind === 'energy'` and a null count, and the HUD already printed `ENERGY` rather than a number. Ammo weapons already printed the live pool. The medkit was already its own readout. The energy pack already read `ENERGY · PASSIVE`. The shield pack already read `SHIELD · OFF`, `SHIELD · ACTIVE`, `SHIELD · LOCKED` and `SHIELD · DEPLETED` from the sim flags, on the one energy bar. Lockout is checked before depleted, so an energy-empty shield reads `SHIELD · LOCKED`. Tool sentences already matched the sim reasons one to one. An illegal editor draft already showed the validator reason. `selectSlot` already ignored an empty or missing number key. A self-blast already skipped `divertShield`. Q on a light suit or an energy pack already refused without toggling. The group rectangles at the seven viewports were already clear of each other, and touch-landscape equipment was already clear of the 35–65% band.

### What this pass adds

Readiness is `EQUIPPING` while `equipDelay > 0` or the tool reason is `equipping`, then the tool sentence, then `NO ENERGY` when an energy tool is unfunded and the aim was not rejected, then `READY` for a funded tool. Ammo weapons read `NO AMMO` at a zero pool, including during refire, then `COOLDOWN` while `cooldown > 0`, then `READY`. There is no magazine reload, so there is no `RELOADING` label. `EMPTY` is no longer painted. A held repair beam on a valid target with an empty pool still paints `Release to recharge`. That sentence is the UI-5 drill line. `NO ENERGY` is what a medical beam paints on a wounded ally when the pool is empty. An aim rejection still wins over `NO ENERGY`.

`hit.shield` is now a 120 ms local-result toast, `Shield absorbed`, and only when the sim emits `shield_absorbed`. A self-blast does not emit that event, so the HUD shows no shield-absorb feedback. A hostile hit that the shield absorbs can leave HP unchanged while energy drops, and the toast matches that tick.

Editor `items` and `packs` are the held ids and pack ids `validateLoadout` accepts for the suit on screen. Mortar and Shield legality stay in the validator. The current illegal draft stays in the slot values and still shows the validator reason.

A second browser review rejected the locked rectangles. The equipment group is now a column of two flow rows. Row A is the item name, the count or `ENERGY`, the readiness, and the medkit at the row end. Row B is the slots. The resource group is suit and speed, then HP, then ENERGY, then the pack sentence, each its own row. Tracks stay between HP and energy where the mode shows them. Line-height is 1.2 times the font. The row gap is 2px. No text row under `#hud-equipment` or `#hud-resources` is `position: absolute`, and none uses a negative margin. The group height is the sum of those rows. `render` writes `--hud-compact-resource` and the corner height from that sum.

On a compact viewport the header drops the item name when the full header would wrap. The selected slot already names the item. Desktop side-by-side keeps the name and wraps inside 300px. The name is kept at 390×780 and at 667×375 desktop. It is dropped at 844×390, 932×430, 568×320 and 667×375 touch. Nothing in the resource group or the equipment header is under 11px. The name and the count are at least 12px. Desktop name and count stay 18px and desktop readiness stays 14px. A slot key keeps 4px before its label on a shared line. The empty-slot ` 0` suffix is gone. The pack sentence stays under the energy row, including at 568×320, where `SHIELD · DEPLETED` fits the 192px block. Corner drill stations stay 6px from the energy percent.

Measured boxes at scale 1: desktop side-by-side resource 148 and equipment 66.4, so 1280×720 resource y is 508 and equipment y is 589.6, and 1920×1080 resource y is 868. Stacked portrait 390×780 is resource 105.2 at y 474.8 and equipment 30.8 at y 440. Stacked 667×375 desktop is tight, resource 61.6 at y 289.4 and equipment 30.8 at y 254.6. Touch landscape resource y stays 56. 844×390 and 932×430 equipment y stays 69, height 30.8, resource height 78. 568×320 equipment y is 64.2 and both groups are 47.2 tall. Touch landscape groups stay out of the 35–65% aiming band. Desktop and portrait clearance uses the 96×96 crosshair, not that band.

`placeChannelNotes` reserves the landscape gutter between the two groups down to the aiming band, so a shorter equipment group does not let channel notes steal the drill clock column. `placeNoticeRect` shrinks its 8px lead on a short landscape when the leftover room above the station strip is under one 50px marker stack. That is what keeps the 568×320 marker off the notice. Both changes sit outside the two groups and exist so the existing marker and drill tests still pass.

The equipment box is sized for `EQUIPPING` and `MED 100%`, not for the long tool sentences. At 568×320, `Cannot target yourself` and `Release to recharge` need a second header line plus two slot lines, and that stack would enter the aiming band. Normal flow pushes the slots down rather than painting them on the header. The corner height does not grow for those two sentences.

`paintedTextLines` returns one rectangle per painted line. The layout tests reject a pair that intersects, at seven viewports, three suits, both packs, exercise and drill. A second test derives each group height from `font × 1.2` plus the 2px gaps and rejects a vertical overlap inside a group and an intersection between groups. A CSS scan of `public/styles.css` fails if a rule under `#hud-equipment` or `#hud-resources` sets `position: absolute` on a text row, a negative margin, or a line-height below 1.2. The slot underline stays absolute. Its selector token is `hud-slot-underline`, which the scan does not treat as a text row. The older `body.hud-drill.hud-corner .hud-slots{height:25px}` string remains so the drill regex still matches. A later `#hud-equipment .hud-slots{position:static;height:auto}` wins the cascade.

`SHIELD · ACTIVE` stays the on/diverting label. The task's word "ON" is this string. `SHIELD · LOCKED` is the exhaustion lockout. `SHIELD · DEPLETED` is lockout 0 with `shieldDepleted`.

### Verified

`npm test` (`node --test tests/*.test.mjs`) passed in this worktree after the second layout revision: 217 tests, 0 failures, `duration_ms` 773.831708. The tail is in `PEON_REPORT.md`. The first UI-6 pass edited one assertion in `tests/ui-state.test.mjs`: zero disc ammo now expects `NO AMMO` instead of `EMPTY`. `tests/ui-equipment.test.mjs` has 12 tests. It steps `stepSimulation` and reads `WEAPONS`, `validateLoadout` and `layoutBands`. It does not mock combat, weapons or loadouts. The second browser review rejected the locked rectangles. That review and the assertion edits are recorded in `PEON_REPORT.md`.

### Not verified in a browser

This pass was not opened in a browser. Headless Chrome in this sandbox previously died before the debugging port opened (`bootstrap_check_in` permission denied). The layout test measures ink against the same strings the HUD paints. These were not watched on a painted page:

- The unclipped name, readiness and pack sentences at the seven viewports.
- The 120 ms shield toast against a real hostile hit, and the absence of that toast on a self-blast.
- `public/standalone.html`, because `esbuild` is absent.

## UI-10 release readability, accessibility and generated export

Polish only. No new runtime feature. `public/combat.js`, `public/weapons.js`, `public/loadouts.js`, `public/physics.js`, `public/game.js`, `public/stations.js`, `public/collision.js` and `public/world-layout.js` were not edited. Death rules were not retuned. `#menu` markup was not edited. `public/standalone.html` was not hand-edited and was not regenerated. `node_modules/esbuild` is absent, so `npm run export` was not run. This pass was not opened in a browser.

### Fixed

1. Failed view. A point-blank disc leaves the shared cyan wireframe from `impact()` in the scene. Age only advances while `renderObjects` receives a non-zero `dt`, and failure freezes input, so the mesh stays. The camera can sit inside that mesh or inside the front-sided terrain, which paints the flat sky colour. `failAttempt` and `openResult` now call `retireEffects()`, which removes and disposes every effect mesh. Each live tick stores the eye (`feet + armour eyeHeight`) before the step. On a failed or dead frame the camera uses `failedViewEye`: the last eye, with `y` at least `heightAt + 0.5`. Pitch and yaw stay as they were.

2. HP and ENERGY tracks. Touch landscape and tight stacked layouts had hidden the bars. Corner and stacked tracks are now `display:block; height:3px; margin:0`, including tight. Desktop side-by-side stays 8px. Corner meters are 12px, and the tight corner pack line is 11px, so two 3px tracks still leave `resource.y === 56` on 844×390, 932×430 and 568×320. Scale-1 boxes: desktop resource 148 and equipment 66.4 are unchanged. Portrait 390×780 resource is 107.2 at y 472.8. Touch landscape resource height is 78.4 at y 56. 568×320 resource height is 56 at y 56. 667×375 desktop tight resource is 71.6 at y 279.4.

3. Equipment header. The DOM order was already name, count, kind, readiness, medkit. Corner flex `order` painted readiness first and `margin-left: auto` on the medkit pushed the count after it, so touch landscape read `READY Disc launcher … MED 1 15`. A later rule sets order name 1, count and kind 2, readiness 3, medkit 4 with `margin-left: auto`. The name may still drop when the viewport is short. The count stays with the name and the readiness. The medkit stays last.

4. HUD scale and text size. Stored ranges are scale 0.94–1.5 and text 0.85–2. The sliders go to 150 and 200. The stored preference keeps the request. `layoutBands` clamps only the excess above 1, and only after the groups have been moved. A factor above 1 scales each tuned box from the screen edge nearest its centre (left, right, top or bottom; the centre when the box sits in the middle band). The clock stays above the instruction. A readout that still meets that column slides to the side of the column when that side fits, and stacks with the next readout. `settleAnchored` then pushes any remaining overlap toward the outer box's own edge, inside the safe margin. The factor drops only when a group still cannot fit. The settings readout uses `formatScaleLabel`, written from the frame only when the sentence changes. The slider handler does not replace that sentence with the bare percent. Measured clear layouts: 3440×1440 at 150% is effective scale 1.5 with text 1; 3440×1440 at 150% and text 200% is 1.5 and 2; 1920×1080 at 150% is 1.5; 2560×1440 at 150% is 1.5. A 390×780 phone at 150% and text 200% stays clamped (effective 1 and 1). Paint applies `transform: scale` on the resource group, the equipment group, the objective and the clock. Hint, notice, station and the channel notes move with the model. Their glyphs are not transform-scaled.

The station sentence `Station destroyed — Repair required` is not ellipsised. The strip widens up to the Refit cell when that width holds the sentence on one line. Otherwise the line wraps, at most two lines, and a compact strip uses a 12px line height so both lines stay inside the box. Channel notes use the same wrap and do not use an ellipsis. Meter labels under the sentence still ellipsis.

5. Dialogs over the menu. `#hud-settings-panel` and `#hud-loadout-panel` paint `background: rgb(var(--hud-backing-ink))`, which wins over the 90% surface. `body.dialog-over-menu` sets `#menu { visibility: hidden }` while either dialog is open, and `syncMenuVeil` removes that class on close before focus returns to `#open-settings`. Opening Settings also sets `#menu` and `#topbar` inert. Closing clears both before that focus return. `#hud-settings` stays inside `#game`, so the dialog is not covered by the loadout chrome inert list. The opaque surface is used over live gameplay as well: on a phone the panel can cover HUD text. The menu card is already `display: none` during play.

6. Favicon. `public/index.html` has an inline `data:image/svg+xml` icon link: a cyan chevron and an amber triangle on `#101820`. There is no `favicon.ico` request. `tools/export-standalone.mjs` copies `index.html` and does not strip `rel="icon"`. The standalone page was not regenerated.

7. Full repair with an empty pool. `composeFieldCopy` runs in `projectHud` only. When the selected tool's rejection is `full`, readiness is `Already full`, the station line `Stop equipment use` is blank, and low-energy notes, the LOW ENERGY flag and `Release to recharge` are dropped. `Stop equipment use` remains when a usable tool is starved (`energyFunded === false` and no rejection) and when the player is skiing with energy left. At most one low-energy line remains. `stationPrompt` and `stations.js` are unchanged, so the stations test still sees the activity sentence on the prompt itself.

8. Touch Refit. The button is a row above the touch actions, right edge aligned with Medkit, gap equal to the touch button gap. On 568×320 the station strip stops 4px before that cell so both fit. It stays hidden when the pointer is fine or no station prompt is offered (`writeHidden(refitButton, !projected.coarse || projected.stationHidden)`).

9. Layout viewports. `tests/ui-equipment.test.mjs` and `tests/ui-repair-drill.test.mjs` now include 3440×1440 and 1024×768, for exercise and drill, three suits, and both packs.

10. High contrast. No code change. `HIGH_CONTRAST_BACKING` is 0.95. `liveBacking` forces live and badge backing to 0.95 while the palette is `high` and does not write that over the saved slider. Leaving high contrast restores the saved opacity. `applyPreferences` toggles `hud-contrast`. The existing test `opacity is bounded 0–60, badge derivation is value plus 10 capped at 80, high contrast forces 95 and switching it off restores the saved value` covers this.

### Verified by test

`npm test` (`node --test tests/*.test.mjs`) passed: 220 tests, 0 failures, `duration_ms` 1692.354625. The tail is in `PEON_REPORT.md`. One existing assertion pair changed, because the stored maxima moved: `tests/ui-hud.test.mjs` now expects `PREFERENCE_RANGES.hudScale.max === 1.5` and `textScale.max === 2` (they were 1 and 1). No other existing assertion was edited. The revision did not edit an existing assertion. New coverage is `UI-10 bars, header order, scale clamp, refit, death view, dialogs and icon`, `large screens reach the requested HUD scale when the groups fit`, and `station strip fits the destroyed sentence at the touch viewports`.

### Not verified

- Not opened in a browser. The failed world, the wireframe removal, painted bars, header order, the scale label, dialog opacity, and Refit placement were not watched on a painted page.
- Not tried on a real phone or a real 3440×1440 display.
- Contrast of the 95% high-contrast backing and the opaque dialogs was not checked against bright slopes, dark outposts or busy scenes.
- `npm run export` was not run. `node_modules/esbuild` is absent. `public/standalone.html` does not yet contain the icon link.
- Hint, notice, station and channel-note glyphs do not get the grow transform. Only the four painted groups do.
- Touch-landscape notice may still meet the crosshair box. That toast is allowed in the aiming band, and a full-width notice cannot clear the crosshair and the instruments together on 844×390, 932×430 or 568×320. The Refit button does not intersect that box.
