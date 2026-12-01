# HUD and GUI implementation plan

**Ready for staged coding-agent dispatch — 1 December 2026.** This plan implements [HUD_AND_UI_SPEC.md](../HUD_AND_UI_SPEC.md) and its [event catalog](../hud-ui/EVENT_CATALOG.md). It contains no runtime implementation.

**Presentation revision — 2 December 2026:** follow the [transparency review](../hud-ui/TRANSPARENCY_REVIEW.md) and revised HUD specification §4. Live instruments use crisp foregrounds over light feathered backing; opened surfaces have separate opacity defaults.

## 1. Authority, start point and release boundary

**Start now with the merged solo game.** The first UI release needs health, shared energy, the actual equipped arsenal and pack, Medkit treatment, targets and the existing flag exercise. It does **not** wait for milestone F, the six expansion plans or multiplayer.

[The current audit](../hud-ui/CURRENT_UI_AUDIT.md) inspected gameplay revision `3727faff3b4244391dbc18b6a57266683cd60e45`. Re-read merged code before every dispatch; documentation commits and another coding agent may have advanced the checkout. The baseline already has HP and real explosive damage. Do not reimplement those systems.

**Baseline update checked at `eb058a4`, 2 December 2026:** `public/loadouts.js` now owns equipped slots/validation, the input and HUD expose 1–5 selection and cycling, and chaingun, grenade launcher, Heavy mortar and Shield behavior have merged. Preserve these in UI-0/UI-1; completed UI-6 capabilities no longer wait for the remaining D work. Repair/Medical items are selectable but their use is unsupported. Stations, refit, preset editing and their service/drill UI remain gated. The seam table below records the older audit; reconcile these subsequent additions during UI-0.

Authority remains:

- [NEXT_BUILD.md](../NEXT_BUILD.md) and its combat, station and environment contracts own A–F, numbers, eligibility, equipment, movement and objective rules.
- [The six existing plans](README.md) retain their dependencies, owner decisions, simulation work and acceptance gates. This plan adds a presentation workstream; it does not move their start points or approve their pending decisions.
- The HUD specification owns layout, labels, information priority, accessibility and input ownership. The event catalog owns presentation timing and scheduling.
- Actual simulation/service state supplies truth. The HUD never grants health/ammo, applies a class, predicts a kill, invents a team score or implements a second eligibility check.

The documentation [mockup](../hud-ui/mockup.html) is review material. Its future-match names, clocks and scores must not become defaults in `public/`.

## 2. Dispatch order and dependencies

| Increment | Deliverable | Required capability / dependency |
| --- | --- | --- |
| UI-0 | Reconciled integration map and pure presentation adapter | Merged A/B; can start immediately |
| UI-1 | Live exercise HUD, objective state and honest result panels | UI-0 |
| UI-2 | Separate event channels, accepted feedback and cue scheduling | UI-0, UI-1 |
| UI-3 | Input ownership, menus, settings and accessible controls | UI-1, UI-2 |
| UI-4 | Equipped/queued editor and real station service feedback | UI-3 plus merged milestone C station/loadout interfaces |
| UI-5 | Repair drill entry, progress and service recovery | UI-4 plus the real drill mode, Repair tool, energy and station-repair behavior |
| UI-6 | Full A–F weapon/tool/pack presentation | UI-3 plus merged D behavior; station editor portions also require UI-4 |
| UI-7 | One expansion-plan presentation integration per dispatch | Relevant sibling increment and registered capabilities; not all six plans |
| UI-8 | Real match, roster, death/respawn and observation surfaces | Actual authoritative online/match services; UI-0–UI-3 |
| UI-9 | Real chat, quick commands and voice controls | Actual communication/moderation services; UI-3 and supplied team/session identity |
| UI-10 | Responsive, accessibility, export and release evidence | Run for the current release after UI-3, then repeat only affected checks for later groups |

**First releasable checkpoint: UI-0 → UI-1 → UI-2 → UI-3 → UI-10.** Ship it without waiting for UI-4–UI-9. Stations, weapons and online services can arrive in different orders; enable their adapters separately. UI-8 does not require a voice service, and UI-9 does not authorize building networking.

Only one agent edits `main.js`, `input.js`, `index.html`, `styles.css` or the shared audio bridge at a time. Pure presentation tests can proceed alongside gameplay work against an agreed snapshot/event interface. Reconcile that interface again before merging.

## 3. Integration map: existing code and proposed modules

### Confirmed baseline seams

| Existing owner | Actual seam at the audited revision | Integration constraint |
| --- | --- | --- |
| `public/main.js` | `hud()`, `events()`, `frame()`, `pause()`, `failAttempt()`, `reset()` | Extract presentation responsibilities without changing fixed-step order or objective processing. Consume each completed tick's events before another tick replaces the array. |
| `public/game.js` | `createGame`, `resetGame`, `stepSimulation`, `formatTime`; `phase`, `elapsed`, `hits`, `tick`, `simTime`, `cooldown`, `events`, `targets` | `hits` means practice targets destroyed. The phase is ready/outbound/carrying/complete/failed, not a multiplayer round. |
| `public/physics.js` | `createPlayer`; `hp`, `maxHp`, `energy`, `alive`, `grounded`, `jetting`, `velocity`, `armourId`, `selected`, `pack`, `ammo`, `medkits`, `medkit` | Read state; do not change movement or resource arithmetic. Energy is already normalized to 0…1. |
| `public/combat.js` | `fire`, `impact`, `damage_applied`, `player_died`, `shot_rejected`, `medkit_started`, `medkit_interrupted`, `medkit_rejected`, `healing_applied` events | Names differ from presentation keys. Map them once; do not rename simulation events just to match copy. |
| `public/input.js` | `createInput`; `state`, `sample`, `start`, `pause`, `clear`, `setOrientation` | Owns browser/pointer/touch input. Clear held actions and pending edges together; keep immutable samples for simulation. |
| `public/audio.js` | Existing event/update/pause/reset bridge | A raw accepted event must not produce a second cue through the new notification layer. Keep movement loops and notification cues distinct. |
| `public/weapons.js`, `public/resources.js` | Configuration, `MEDKIT`, suit/weapon definitions, `energyPercent` | Configuration rows for future weapons are not evidence that those weapons can fire. Capability gates require executable support. |
| `tools/export-standalone.mjs` | Bundles `public/main.js`, embeds root stylesheet/assets/audio | New imported JS modules bundle automatically. New asset mechanisms require an explicit exporter check; never hand-edit the generated HTML. |

The current `damage_applied` event does not itself declare a practice-target kill, and there is no explicit `medkit_completed` event. Use accepted damage plus the target's actual alive-to-destroyed transition, or the matching treatment's observed completion criteria. A vanished target or treatment alone is insufficient: reset, death and interruption have different meanings. If information is genuinely missing, omit the unsupported flourish and record the owning-system requirement.

### Proposed presentation-only modules

These names are **proposals**, not files present at the audited revision. Before UI-0, record the actual mapping in `docs/hud-ui/IMPLEMENTATION_NOTES.md`. Reuse an equivalent merged module instead of creating a duplicate. Read `public/base/seams.js` if a later Base B1 implementation has created it.

| Proposed path | Responsibility |
| --- | --- |
| `public/ui/state.js` | Pure snapshot-to-view-model adapter, capabilities and display-safe values |
| `public/ui/events.js` | Pure accepted-event translation, IDs, bounded queues, clocks and invalidation |
| `public/ui/hud.js` | Cached DOM references and changed-value updates; no gameplay writes |
| `public/ui/controller.js` | Input-mode transitions and action ownership |
| `public/ui/preferences.js` | Versioned, validated display/input preferences; no live game state |
| `public/ui/loadouts.js` | Editor and service/drill views using existing station/loadout operations |
| `public/ui/match.js`, `public/ui/chat.js` | Later capability-gated match and communication views |

The throwables plan already proposes `public/hud-format.js`; reuse its helpers if merged. The arsenal plan proposes `describeItemStatus` and `editorItemOptions`; consume those rather than recomputing readiness/legality. A dispatch may substitute reconciled filenames, but must list them explicitly before editing. A missing gameplay operation is a dependency to resolve in its owning increment, not permission to implement it in a UI file.

### Shared allowlist and restrictions

Every increment below has a narrow allowlist. Add only these common delivery paths when relevant: generated `public/standalone.html`; factual implementation/verification notes in `docs/hud-ui/IMPLEMENTATION_NOTES.md`; the controls/known-limitations section of `docs/HANDOFF.md`; original Long Feud browser evidence under `docs/hud-ui/validation/<checkpoint>/`.

No increment changes terrain, physics, damage, resource allocation, blast impulse, class capacities, station rules, map geometry, historical research, the six sibling plans or third-party assets. Runtime rule modules are read-only unless the owning plan separately dispatches a required interface change. No new artwork/audio generation is included. Preserve existing tests; add transition tests rather than weakening gameplay assertions to fit the HUD.

## 4. Invariants every implementation must preserve

- A Medkit is consumed when treatment begins. Interruption does **not** refund it; an initial refused use does not consume it. Display actual delivered healing and actual remaining count.
- Refit HP is `min(oldHP, newMaxHP)`, **not preserved HP percentage**. Normalized energy is preserved. Only separately timed service grants healing/ammunition/Medkits under the station contract.
- A preset edit changes intent, never equipped items or a scored attempt. Full spawn resources belong to an explicit fresh spawn/restart.
- Persistent carrier status reads the snapshot and survives expired messages. Death/failure or possession loss removes stale instructions immediately.
- Current disc ammunition is an inventory count with a firing interval, not a magazine/reload system. Practice targets are not named player kills.
- The current run clock is a count-up simulation clock. Paused solo simulation and notification lifetimes freeze; future online match/notification clocks continue under menus.
- `player.jetting` indicates actual thrust; ski input and grounded/airborne state remain distinguishable. A held jet key at empty energy must not claim thrust is occurring.
- All new input routes preserve one-shot edges, no accidental action on dismissal, touch cancellation and focus-loss cleanup.

## 5. Implementation increments

### UI-0 — Adapt actual state and accepted events

**Goal:** a small renderer-independent boundary that can be tested before replacing the DOM.

**Allowlist:** `public/ui/state.js`, `public/ui/events.js` (new or reconciled equivalents), `public/main.js` (ingestion/orchestration only), `tests/ui-state.test.mjs`, `tests/ui-events.test.mjs`, `tests/fixtures/ui-fixtures.mjs` (new, test-only).

Build a snapshot from actual player/game data and explicit capabilities. Enable exercise, HP, energy, the merged equipped arsenal, actual pack/Shield state and Medkit. Preserve selection of equipped Repair/Medical items while reporting their unsupported use; do not fabricate readiness or target feedback. Keep online, roster, chat, stations and remaining unimplemented equipment disabled. Preserve unknown values as unknown rather than inventing zeros/maxima. Include session identity independent of the resettable simulation tick.

Assign current solo event IDs once at ingestion, for example session plus committed tick plus event index, then retain those IDs. Multiple ticks in a render frame must all be consumed; render frames with no tick must not mint new events. Ingesting a batch twice must not create a second cue. Separate view state, event history and render-time animation state.

**Meaningful checks:** run real A/B fixtures through depart/pickup/complete and lethal failure; compare gameplay state with and without adaptation; verify no mutation. Exercise two same-type events in one tick, multiple ticks per frame, repeated delivery, zero-tick rendering and restart with reused tick numbers. Verify target destruction is emitted once for a real transition, not every frame while its respawn timer is active. Verify fractional positive HP never displays as dead.

**Done:** the adapter works without DOM/Three.js and all pre-existing tests pass. No new capability is inferred from a catalog row.

### UI-1 — Replace the live exercise layout

**Goal:** build the current-mode composition: grouped HP/energy/movement, selected item/readiness, equipped slots/pack, independent Medkit, durable flag instruction, run clock and honest results.

**Allowlist:** `public/ui/hud.js` (new), `public/ui/state.js`, `public/main.js` (HUD/result/marker presentation), `public/index.html`, `public/styles.css`, `tests/ui-state.test.mjs`.

Use data from UI-0; cache DOM nodes and update text only when displayed values change. Keep the objective marker's current horizontal-distance convention. Hide markers when blocked by an exclusive menu or when the attempt is complete/failed. Show a persistent carrier chip while carrying; do not depend on pickup history. Build explicit complete and failed result views with actual elapsed time and Restart.

Build the live composition without near-opaque enclosing resource/equipment cards. Use full-strength text, icons and meter fills above local feathered backing with an initial 18% peak fading to 0%; small objective/marker/personal-result backing starts at 28%. Selected slots use a 12% light tint plus an underline. Use separate layers for backing and foreground; no parent opacity, backdrop blur or global combat scrim. Active chat, station, scoreboard and dialog treatments follow the specification's independent defaults.

Expose actual equipped slots and supported resources from the merged build. Do not add unequipped placeholder items, fake pack choices or empty multiplayer score panels. Until station refit exists, retained suit-selection behavior must be described as starting a fresh exercise; do not relabel the existing reset as a queued station transaction. Station migration remains milestone C's work.

**Meaningful checks:** carrying snapshot without a pickup event still points home; completion/failure removes the carrier instruction and freezes the actual final time. A lethal self-blast on capture contact displays failure, never success. Zero ammo, zero energy and positive sub-1 HP remain distinct. Switching views must not alter run time, flags, position or inventory.

**Browser gate:** ordinary skiing and disc jump on bright, dark and visually busy terrain; low resources; pickup and return; complete/failed views. Confirm the world remains visible between and through the local instrument backings without losing essential text or meter contrast. No permanent panel covers the next landing slope or aim point. Record the real browser/viewport, not just the documentation mockup.

### UI-2 — Route notifications and accepted feedback

**Goal:** replace the single overwritten notice with the event catalog's independent channels.

**Allowlist:** `public/ui/events.js`, `public/ui/hud.js`, `public/main.js` (event bridge), `public/audio.js` (existing-cue routing only), `public/index.html`, `public/styles.css`, `tests/ui-events.test.mjs`, `tests/audio.test.mjs` (add relevant cases only).

Implement bounded objective, local-result and refusal channels now. Keep future combat-feed/chat channels dormant. Use one event-to-cue owner; retain accepted firing/impact and movement-loop behavior without replaying objective audio twice. Refusal messages follow accepted action edges/rate limiting, not continuous polling. Add critical/low resource hysteresis and restrained accepted-hit feedback; no invented damage bearing.

Use the catalog's solo pause clock policy. Clear all transient IDs, queues and stale subjects on a new attempt. Superseded pickup announcements must not play after completion. Medkit interruption ends the progress display but leaves the consumed count unchanged; early completion at full HP must not imply all 35 HP were delivered.

**Meaningful checks:** queue overflow; duplicate IDs; two distinct same-type events; pickup superseded by completion; pause/resume expiry; threshold oscillation; empty ammo held fire; damage versus practice destruction; healing interrupted by firing/damage/death. Assert display state and cue count, not just string snapshots.

**Browser gate:** pickup while a target result and refusal are active; muted audio; pause with a visible notification; rapid restart. Carrier truth must remain legible through all four.

### UI-3 — Input ownership, menus, preferences and help

**Goal:** one coherent local input controller and accessible menus, ready for later editor/chat modes.

**Allowlist:** `public/ui/controller.js`, `public/ui/preferences.js` (new), `public/ui/hud.js`, `public/ui/state.js`, `public/input.js`, `public/main.js`, `public/index.html`, `public/styles.css`, `public/audio.js` (pause/preferences bridge only), `tests/ui-input.test.mjs`, `tests/ui-preferences.test.mjs` (new).

Implement current gameplay/menu/dead/error modes. Define later mode contracts without shipping nonfunctional controls. Clear held movement/fire/jet and pending jump/Medkit edges on exclusive transitions. Set the mode before releasing pointer lock so its change callback cannot reopen or double-toggle a menu. Resume through the expected user gesture; the closing click must be consumed.

Ignore gameplay shortcuts when an input, select, button or editable element owns focus; this includes the current inactive-state R handler. Keep browser/system shortcuts intact. Help and prompts read the active binding map. Support existing touch controls and their pointer-cancel paths. Add scale/text/safe-area, contrast/palette, reticle, reduced-motion/flash and available audio settings with validated persistence and reset. Add a live HUD background-opacity slider from 0–60%, default 18%; small badges derive the value plus 10 percentage points, capped at 80%. Keep active chat, station, scoreboard and dialog opacity independent. High contrast overrides local backing to 95% and restores the stored slider value when disabled. Do not show nonexistent audio buses or implement toggle skiing as an incidental layout change.

**Meaningful checks:** open menu while moving/firing/jetting, then close and verify an empty gameplay sample until fresh input; held keys, repeat events, lost pointer capture, blur, WebGL failure and pointer-lock denial. R typed into a future editable field cannot restart; Space on a focused button cannot jump. Test missing/denied storage, malformed/outdated preference records and safe reset without altering gameplay. Check invalid opacity values are bounded, changing backing leaves foreground unchanged, modal values stay independent, and high-contrast on/off restores the prior saved live value.

**Browser gate:** keyboard-only start/pause/settings/back/restart, visible focus and focus return; pointer-lock fallback; touch hold/release/cancel; no audio loop survives an exclusive transition. Run UI-10 for the first release.

### UI-4 — Station and queued-loadout interface

**Gate:** actual C loadout validator, saved-preset operations, station eligibility/refit/service state and removal of anywhere class resets are merged. A documentation-only proposed `stations.js` is insufficient.

**Allowlist:** `public/ui/loadouts.js` (new), `public/ui/state.js`, `public/ui/events.js`, `public/ui/controller.js`, `public/ui/hud.js`, `public/main.js`, `public/input.js` (I/F and menu/touch integration only), `public/index.html`, `public/styles.css`, `tests/ui-stations.test.mjs` (new).

Show EQUIPPED and NEXT AT STATION separately; call the owning preset validator and request API. Validate interactive edits before save. For malformed persisted presets, use the station contract's recovery/default policy with one notice; do not save live resources in preferences. Show class capacities and specific incompatibilities, including optional empty slots, without silently replacing illegal items.

Present the actual 0.35-second refit, timed supply, occupied state, repair threshold and exact refusal precedence. Show one actionable reason. Automatic refit stays off by default and uses the same existing transaction; the UI does not re-arm it. Entering a bay never opens the editor automatically. Supply, refit and repair progress are distinct.

**Meaningful checks using real station fixtures:** queue without equip; edit equipped preset without changing live kit; revision change during refit; duplicate request/result; already-equipped supply; pause/departure/damage/death on the commit tick. Verify Light 50 HP → Heavy remains 50 HP; Heavy 120 HP → Light becomes 100 HP; energy 0.35 remains 0.35 before separate service ticks. Verify the displayed state mirrors actual committed resources, including empty newly acquired ammo. Exercise every refusal through real eligibility conditions, not a hardcoded list-to-text test.

**Browser gate:** keyboard/touch editor, invalid item explanation, canceled and successful refit, disabled station and supply progress; flag and clock remain correct. No power-grid message exists in the first station version.

### UI-5 — Repair drill presentation

**Gate:** the separate Repair drill and real repair/energy/station behavior exist under C/D ownership. Do not create a second repair simulation in a HUD dispatch.

**Allowlist:** `public/ui/loadouts.js`, `public/ui/state.js`, `public/ui/events.js`, `public/ui/controller.js`, `public/main.js` (existing mode launch/reset commands), `public/index.html`, `public/styles.css`, `tests/ui-repair-drill.test.mjs` (new).

Expose a clearly labelled drill entry that ends the current attempt and starts its separate Medium practice session. Show REPAIR DRILL · RESTORE HOME STATION, actual station HP versus reactivation threshold, tool/energy state and completion. No flag-run timer/result is recorded. R restarts the drill; Return to flag exercise starts a fresh normal attempt using the owning mode controller.

**Meaningful checks:** mode transitions clear old carrier/results/cues; drill never adds a flag time; zero-energy beam displays release-to-recharge; partial work survives recharge; one reactivation notification at the real threshold; subsequent damage below that threshold does not falsely disable an already operational station. Resupply/refit after reactivation uses the same UI-4 path.

**Browser gate:** repair from 0 through one required energy-release/recharge cycle to operation; continue to full repair; restart; return to flag exercise. Show the real station and service state rather than a scripted progress animation.

### UI-6 — Core arsenal, tools and the single pack

**Gate:** D implements the relevant items, selection, readiness, shared-energy consumers and Shield. Enable each completed capability independently; use UI-4 when exposing editor options.

**Allowlist:** `public/ui/state.js`, `public/ui/hud.js`, `public/ui/loadouts.js`, `public/ui/events.js`, `public/main.js`, `public/input.js` (existing selection/pack actions and touch only), `public/index.html`, `public/styles.css`, `tests/ui-equipment.test.mjs` (new).

Render the actual ordered occupied held slots and separate Medkit/pack. Preserve the merged 1–5 slot-selection behavior; empty/incompatible slots do not fire or switch class. Use registry names and owning readiness helpers; do not infer ammo semantics from a weapon icon. Once their use is implemented, Repair/Medical show ENERGY and actual target validity. Shield reads the single shared pool, activation and lockout; Energy remains passive. Mortar/Shield legality stays in the validator.

**Meaningful checks:** selection retained or changed according to a real refit; removed slots disappear; zero ammo versus cooldown versus energy starvation; self-blast bypasses Shield without a fake absorption tick; confirmed Shield diversion can leave HP unchanged while energy decreases. Medkit counts remain independent of tools. An invalid Medical target cannot imply healing occurred.

**Browser gate:** each supported held item, all suit capacities, Heavy mortar, Medium/Heavy Shield, empty resources and rapid selection. If medical teammates are absent, use the owning plan's explicitly labelled practice fixture and report the limitation. Do not fabricate a multiplayer teammate.

### UI-7 — Integrate later equipment, base and sensor presentation

**Goal:** repeat this increment for one merged sibling feature group, avoiding a second HUD implementation.

**Allowlist:** relevant `public/ui/` modules created above, `public/main.js`, `public/index.html`, `public/styles.css`, `public/input.js` (already-supported action/touch presentation only), existing pure `public/hud-format.js` if merged, one `tests/ui-<feature>-integration.test.mjs`. Simulation registries/helpers are consumed read-only.

| Owning plan's presentation stage | Reconciliation required |
| --- | --- |
| Arsenal increment 5; audio/export 6 | Use `describeItemStatus`/`editorItemOptions` and real release flags. Rifle thresholds, drain state and target energy come from that implementation. |
| Throwables 7; audio/export 8 | Reuse `hud-format.js`; separate G hand grenade from held grenade launcher; counts/charge/finder solutions from registered systems. F prompt must match the actual station-before-beacon action priority. |
| Packs P2–P6 | Show passive/active/depleted/consumed/restock states from packs; deploy options stay hidden without registered deployers. |
| Base B9 and earlier service-facing increments | Reflect actual condition, ownership, claim and power domains. Do not retrofit a power requirement onto first-version stations without the owning change. |
| Sensors SD6–SD7 | Show authorized detections, deployment validity and command sessions; no omniscient map. A tactical/vehicle view needs its actual service, not just an entity registry. |
| Map presentation stages | Read current mode/map identity and registered destinations; do not approve the existing unbuilt-map/side-selection owner decisions through UI. |

These sibling increments already allow presentation edits. The dispatch owner must reconcile their exact file lists with the extracted UI modules before editing; do not silently broaden a sibling allowlist or rewrite its contract. Serialize shared audio/input/DOM work.

**Meaningful checks:** capability absent/present/revoked; unavailable catalog row remains hidden; no duplicated hint or cue from old and new bridges; actual action wins when prompts compete; mode/session reset removes stale service/target state. Validate newly needed utility counts at narrow widths and high text scale. Repeat only the UI-10 checks affected by the feature.

### UI-8 — Future authoritative match and observation UI

**Gate:** a real match controller, transport/snapshots, authorized team/actor data, clock synchronization and player-death attribution exist. Respawn, spectator and tactical surfaces each need their own additional service. Their absence does not block the other supported match surfaces.

**Allowlist:** `public/ui/match.js` (new), `public/ui/state.js`, `public/ui/events.js`, `public/ui/controller.js`, `public/ui/hud.js`, `public/main.js` (existing service subscription only), `public/index.html`, `public/styles.css`, `tests/ui-match.test.mjs` (new).

Replace the solo strip only in a real match. Render both flag states, phase/round clock, score limit, actual outcome and authorized roster columns. Add personal kills/assists and the bounded feed from attributed events. Null metrics show unavailable, not zero. Use observed-player identity explicitly in spectator views. Network menus keep the match live; reconnect marks stale data and reconciles a current snapshot.

**Meaningful checks:** duplicate/reordered death events; missed pickup repaired by snapshot; stale pickup after capture; blocked-capture rule enabled/disabled; phase at zero without invented victory; round restart; reconnect while carrying; roster joins/leaves and missing metrics; spectator team/subject switch. If respawn exists, closing its panel cannot spawn or reset the world.

**Browser gate:** two actual clients or the owning service's approved integration environment. Fixture-only screenshots may validate layout but must not be reported as working multiplayer.

### UI-9 — Future communication controls

**Gate:** real channel delivery, moderation/mute semantics and service state exist. Text, quick commands and voice are separate capabilities; do not hold a text-chat release for unavailable voice.

**Allowlist:** `public/ui/chat.js` (new), `public/ui/controller.js`, `public/ui/events.js`, `public/ui/state.js`, `public/main.js` (existing communication subscription/commands), `public/input.js` (context-aware bindings), `public/index.html`, `public/styles.css`, `tests/ui-chat.test.mjs` (new).

Implement visible TEAM/ALL/SYSTEM channels, bounded history, draft cancellation and actual send results. Quick commands use the real command registry. Voice shows receiving/microphone/transmitting states distinctly; a microphone icon cannot stand in for receive mute. User names/messages are bounded plain text with bidirectional isolation; use stable entity IDs for attribution. Muting a participant must not hide authoritative objective events involving them.

**Meaningful checks:** open chat while skiing/firing/jetting; no keys leak into gameplay and no action resumes on close; Enter sends only in the intended context; Escape cancels without sending; connection loss preserves or clears draft by stated policy without transmission; muted content creates no sound/narration; duplicate messages; long names/control characters/HTML-looking input; history bounds.

**Browser gate:** real channel delivery between clients, keyboard focus and channel switching, muted sender, score panel coexistence. For voice, verify actual receive/transmit indicators and device failure; do not claim microphone testing from static fixtures.

### UI-10 — Release readability, accessibility and generated export

**Run this at each release checkpoint; it is not a wait for every future capability.**

**Allowlist:** already-created presentation modules; `public/input.js` for demonstrated input faults; `public/index.html`, `public/styles.css`, `public/main.js` presentation wiring; `public/standalone.html` by generation; `tools/export-standalone.mjs` only for a demonstrated new local-asset integration need; `README.md` controls; shared evidence paths above. No new runtime feature enters during polish.

Check real gameplay at 1280×720, 1920×1080, 3440×1440 and 1024×768; test 200% text, safe-area extremes and long labels. Essential resources/objective state must remain visible; optional feed detail collapses before aim or primary controls are covered. Validate the HUD specification's text-height and contrast targets against bright slopes, dark outposts and visually busy moving scenes. Compare the default 18% feathered live backing, 0%/60% slider endpoints and 95% high-contrast override; confirm crisp unchanged foreground, visible selected-slot underlines, no blur, and restored saved opacity after leaving high contrast. Check scoreboard visibility through its local 65% panel with no outside scrim, separately from a menu/dialog's 90% surface and 12% outside scrim. Treat percentages as provisional tuning until this pass, not as evidence of readability. Do not claim compliance from CSS values alone.

Exercise reduced motion, restrained flashes, muted sound, status narration, keyboard focus and touch targets of at least 44 CSS px. Announcements report consequential changes, not every speed/HP tick. Preserve non-WebGL navigation and clear recovery errors. Test actual touch hardware where available; label emulation and listening/device limitations explicitly.

**Commands and evidence:** run `npm test`; run `npm run export -- public/standalone.html`; inspect modular and standalone builds through the same start/pause/pickup/failure/restart flow. Verify assets resolve, console is clean, there are no duplicate listeners/cues and no live UI fixtures leak into production. The export remains generated and belongs in the same shipped change as runtime UI edits.

Record the runtime commit, capabilities tested, browser/device, viewports, transition results, screenshots and remaining gaps in the implementation notes. Compare representative gameplay state/trajectory checks before and after the UI work; do not retune physics to make a screenshot easier to stage.

## 6. Definition of done and handoff to the next agent

A checkpoint is complete when its actual capabilities work, all existing and new relevant transition tests pass, input and audio ownership remain coherent, real browser evidence meets the applicable readability gates, and the generated export matches the source modules. Unimplemented future systems stay visibly absent.

The handoff names the exact adapter/module/event mappings now merged, the completed increments, and the next satisfied capability gate. It distinguishes visual evidence from simulation tests and real device tests from emulation. It must not report the static research mockup as the upgraded game or a planned integration as completed.

Follow the repository's existing commit/authorship and publication instructions. This plan adds no new approval step, history rewrite or requirement to wait for the rest of the six-plan program.
