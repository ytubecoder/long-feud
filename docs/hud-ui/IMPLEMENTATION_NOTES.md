# HUD UI implementation notes

UI-0 only. Recorded before UI-1. No DOM module exists yet. `public/base/seams.js` is not in this tree. `public/hud-format.js` is not in this tree.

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

Repair-drill mode (`mode !== 'exercise'`) suppresses the flag instruction, marker and run clock. It does not draw a drill HUD.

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

## Not in this increment

- No `public/ui/hud.js`, no layout, no DOM writes, no opacity or marker changes.
- No station, roster, chat, online, voice or loadout-editor UI.
- No gameplay edits under `public/` except `main.js` orchestration.
- `public/standalone.html` was not regenerated. `esbuild` is not installed. Do not hand-edit that file.
