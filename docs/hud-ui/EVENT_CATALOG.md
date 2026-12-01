# HUD events, copy and lifetime contract

**Long Feud recommendation, 1 December 2026.** These are proposed presentation defaults, not historical Tribes strings or implemented networking messages. Gameplay rules remain in [the combat](../WEAPONS_AND_COMBAT_SPEC.md), [station](../STATIONS_AND_LOADOUTS_SPEC.md) and later system contracts. Read with [HUD specification](../HUD_AND_UI_SPEC.md).

## State is not a toast

Health, energy, current item, ammunition, pack state, equipped/queued preset, both flags and local possession are derived from the latest valid snapshot. They never depend on a notification arriving or remaining visible. A pickup notification can expire; **YOU HAVE THE ENEMY FLAG cannot expire while the player still carries it**.

Current solo adapters consume the existing depart, pickup, complete, damage_applied and player_died events where present, plus snapshot phase/resource changes. Names below are presentation keys to map to those events; they do not mandate renaming simulation events or introducing a network service in a HUD patch.

The current damage event has no killed/hpAfter field and there is no target_destroyed event. Compare authoritative target snapshots at each simulation tick, identify one positive-HP → dead transition per target life, and assign a new life generation on respawn/reset. Read the displayed destruction total from game.hits; notification delivery never increments it. This adapter must run per tick, not only after an arbitrary batch of render-frame ticks.

The current Medkit emits medkit_started and medkit_interrupted, but no completion event. Track the active channel through simulation ticks; synthesize completion only for successful termination after its delivered-healing/duration/full-health condition, excluding an interruption event, death or session reset in that tick. A null channel alone is insufficient evidence.

### Channel budgets and scheduling

| Channel | Initial limits | Scheduling |
|---|---|---|
| Personal objective/status | One primary line; optional one-line reason | Snapshot-derived; replace immediately on truth change |
| Objective announcement | One visible; at most three waiting | Critical first; discard superseded state events; do not play an old pickup after its capture |
| Local result | Two visible rows | Newest at bottom; discard oldest when full; never obscure reticle |
| Combat feed | Four visible; 50 retained entries | Six seconds visible per row, optional history in scoreboard; filter irrelevant hidden actors |
| Interaction | One line plus accepted progress | Valid context wins; a refusal lasts two seconds or until context changes |
| Chat | Three collapsed lines; 100 retained | Eight seconds collapsed visibility; input expands history; mute/filter before sound/announcement |

Notification clock: use a monotonic presentation clock. It freezes with a paused **solo** simulation; it continues in a live **online** session even while menus are open. Do not queue every message hidden behind a menu for later playback. World state remains snapshot-driven. On resume, discard messages whose predicates are no longer true; on a new session/round epoch, clear previous transient state.

Priority order: connection/life-state blocker → current objective/capture condition → accepted local combat result → interaction/refusal → routine feed/chat. A higher priority does not erase a durable state or edit chat history. Busy frames can omit low-priority animations/sounds; they cannot omit current HP, ammo or flag state.

## Objective and phase copy

| Key / trigger | Visible text or template | Destination / duration | Preconditions and invalidation |
|---|---|---|---|
| exercise.ready | Leave the home pad to start | Objective; persistent | Solo ready only |
| exercise.depart | Run started | Objective announcement; 2 s | One accepted depart; run clock starts in game state |
| flag.local_pickup | You have the enemy flag | Objective announcement; 3 s | Authoritative local pickup; also update durable carrier state |
| flag.local_carrier | YOU HAVE THE ENEMY FLAG · Return home | Persistent personal objective | Until no longer local carrier; never overwritten by chat/kill |
| flag.capture_blocked | Return our flag to capture | Reason under carrier state | Only if actual mode rules report that blocker |
| flag.ally_pickup | {ally} has the enemy flag | Objective announcement; 3 s | Ally name authorized; otherwise Your team has the enemy flag |
| flag.own_taken | Our flag has been taken | Objective announcement; 4 s | Accepted state change; current top flag state remains visible |
| flag.own_dropped | Our flag is dropped | Objective announcement; 3 s | Authorized drop; only show location/distance if disclosed |
| flag.own_returned | Our flag returned | Objective announcement; 3 s | Accepted return; cancels old taken/dropped instructions |
| flag.local_dropped | Flag dropped | Objective announcement; 2.5 s | Remove durable carrier badge immediately, including on death |
| flag.team_capture | Your team captured the flag | Objective announcement; 4 s | Server updates score; no client-side score increment |
| flag.enemy_capture | Enemy captured the flag | Objective announcement; 4 s | Same authoritative requirement |
| exercise.complete | FLAG SECURED · RUN COMPLETE | Result overlay; persistent | Solo complete snapshot, final actual run time |
| match.warmup | WARMUP | Phase strip; persistent | Match controller phase |
| match.start_countdown | Round begins in {seconds} | Phase strip | Server scheduled transition, no invented countdown |
| match.one_minute | One minute remaining | Objective announcement; 3 s | Optional mode cue once per round epoch |
| match.overtime | OVERTIME · {ruleSummary} | Phase strip; persistent | Explicit server phase/rule, never inferred from 00:00 |
| match.finished | VICTORY / DEFEAT / DRAW | Match result panel | Actual local-team outcome; spectators see winning team |

Use “flag” in functional HUD copy even when lore describes a standard. In the field exercise, HOME/ENEMY labels are paired with the familiar cyan/amber cues. Localization can change word order without changing semantics.

## Combat, healing and equipment copy

| Key / accepted condition | Text / feedback | Duration / constraint |
|---|---|---|
| hit.hp | Brief hit tick; optional confirmed damage number | 120 ms; local outgoing damage against an eligible non-self target only; aggregate rapid hits within 100 ms |
| hit.shield | Distinct absorption tick if damage was diverted | 120 ms; local outgoing damage against an eligible non-self target only; no fake second shield resource |
| target.destroyed | Target destroyed | Local result, 2.5 s; one per target-life transition; displayed count reads game.hits |
| player.kill.local | You killed {victim} | Local result, 3 s; only attributed player death |
| player.assist.local | Assist: {victim} | Local result, 2.5 s; only actual assist event |
| player.kill.feed | {killer} · {weapon} · {victim} | Feed, 6 s; weapon name/icon from registry; special self/world forms |
| player.death.self | Self-inflicted blast | Death cause; no “You killed yourself” achievement/kill credit |
| player.death.enemy | Eliminated by {attacker} · {weapon} | Death panel, only disclosed attribution |
| player.death.world | {knownCause} / Suit lost | Death panel; safe fallback if cause unknown |
| exercise.failed | SUIT LOST · ATTEMPT FAILED | Persistent solo result; Restart is explicit |
| hp.critical.enter | Critical health | Stable CRITICAL by HP; one short cue on threshold crossing |
| energy.low.enter | Low energy | Stable text by ENERGY; one short cue on threshold crossing |
| medkit.begin | MEDKIT HEALING | Recovery line + actual channel progress |
| medkit.complete | Healing complete | Recovery line, 2 s; never claim full HP unless true |
| medkit.interrupted | Healing interrupted: {reason} | Recovery line, 2 s; show only actual known reason |
| medkit.empty | No Medkit remaining | Refusal, 2 s; held H does not spam |
| ammo.empty | {item}: out of ammunition | Refusal, 2 s; empty count remains visible |
| weapon.cooldown | COOLDOWN | Readiness state; avoid a toast for normal cadence |
| tool.invalid | {reason} | Context line while use attempted; no repeated sound every tick |
| shield.active | SHIELD · ACTIVE | Persistent pack state; Q label follows current binding |
| shield.off | SHIELD · OFF | Persistent pack state |
| shield.depleted | Shield off: energy depleted | Refusal/pack state, 2.5 s; reflect accepted deactivation |
| deploy.invalid | Cannot deploy: {reason} | Context line while preview/use active; only actual validator reason |

Initial threshold hysteresis: enter critical HP at ≤25%, re-arm the announcement above 30%; low energy at ≤15%, re-arm above 20%. These affect cues only, not simulation. Narration does not announce every bar tick. Full-health refusal, dead-player refusal and depleted utility responses reuse the owning system's reason enums.

A feed name is not the truth source. Keep stable entity identifiers internally; use a bounded plain-text label, bidirectional isolation and “Unknown player” when identity is genuinely unavailable. Do not substitute a guessed attacker from the last visible enemy.

Incoming HP damage and the local Shield absorbing an attack use their own resource/direction feedback, not an outgoing hit marker. The baseline's practice-target damage is local outgoing damage; its self-blast damage is not. Future adapters require explicit source attribution and team eligibility.

## Stations and presets

| State | Copy / display |
|---|---|
| Equipped Light, Medium queued | EQUIPPED: LIGHT · NEXT: MEDIUM / {presetName} |
| Preset saved/queued | Queued for next station |
| Eligible and idle | F — Refit: {suit} / {presetName} |
| Accepted transaction | Refitting… with actual 0.35-second transaction progress |
| Completed | Refit complete: {actualSuit} / {actualPreset} |
| Requested equipment already matches | Already equipped — Supplying; no equipment-mutation event or refit-cooldown reset |
| Invalid/interrupted | Owning station reason; equipped state remains unchanged |
| Damaged station | {currentHP} / {maxHP}; repair status if appropriate |
| Disabled but being repaired | Repairing: {HP} / {reactivationHP} to restore service |
| Healing/ammo service | Resupplying with actual deltas/progress; no fake instant refill |

Reuse exact [station refusal ordering and text](../STATIONS_AND_LOADOUTS_SPEC.md). A power failure is a later base-service state and must not appear in the first station version merely because historical Tribes had generators.

## Communication, connection and system states

Text chat prefixes TEAM / ALL / SYSTEM visibly. Quick commands use a speaker plus concise tactical phrase and optionally an authorized objective marker. No channel uses color alone. Muting a player suppresses their chat/voice cues without suppressing authoritative game objective events involving that player.

Connection states: CONNECTING, RECONNECTING — MATCH DATA STALE, and DISCONNECTED with the actual retry/leave options. Latency and packet loss are independent diagnostics, not an invented generalized “bad connection” number. Optional FPS is local and never presented as ping.

Audio failure: “Sound unavailable — gameplay continues” only if gameplay can actually continue. WebGL/context-loss failure blocks play and provides Retry/Reload plus accessible site navigation. Persisted-setting errors fall back to defaults and offer a short nonblocking explanation.

## Delivery semantics and acceptance fixtures

Each notification envelope has session ID, round epoch if applicable, event ID, an explicit monotonic sequence within the session/epoch, type, timestamp, authorized actor/target IDs and typed payload. Every snapshot carries the last applied sequence. The local adapter generates a session sequence and preserves within-tick event order. On reconnect, request a current snapshot and set the presentation watermark to its applied sequence; do not replay the entire prior round.

Initial bounds: retain up to 2,048 recent event IDs and a processed-sequence watermark per session/epoch; discard duplicate IDs and sequences at or below the watermark. If a future transport delivers out of order, hold at most 64 envelopes for at most 250 ms, then process available entries in sequence and advance the watermark. Any subsequently arriving lower sequence is discarded rather than retroactively played. This is a UI reorder buffer, not a network-reliability protocol.

For an eligible new sequence, an event timestamp more than two seconds old suppresses its animation/sound; an authorized event up to 30 seconds old may still enter history once. Older timestamps are ignored by presentation. These age rules do not revive discarded lower sequences. Snapshots reconcile durable state immediately, so an old pickup never revives a carrier badge. Clear buffers on new session/epoch; request a fresh snapshot on a detected sequence gap/reconnect, without attempting to repair gameplay through notification delivery.

| Fixture | Required result |
|---|---|
| Pickup → kill → two chat messages | Carrier badge persists; local kill appears below aim; chat stays in its own region |
| Pickup → drop → capture arrives in a burst | Final state wins immediately; superseded pickup toast/cue is discarded |
| Same kill event received twice | One local result, one feed entry, one sound; no extra credit |
| Practice target destroyed | Target destroyed; no fabricated player name or player-kill statistic |
| Self-blast kills player on capture-contact tick | Failed attempt; no capture announcement/result; current simulation precedence preserved |
| Snapshot says carrying after missed pickup | Badge and HOME marker correct; no need to replay a pickup sound |
| Shield absorbs hit with HP unchanged | Confirm diversion when supplied; energy falls; no false HP loss |
| Medkit interrupted by firing after consuming sole kit | Progress ends, count stays 0, one interruption notice and no Healing complete |
| Low energy oscillates around threshold | Stable label, hysteresis prevents sound/narration spam |
| F held through repeated invalid station ticks | One refusal per action/cooldown, no repeating transaction or sound |
| Chat opened while skiing/firing | Text receives keys; held gameplay actions cleared; no fire on close |
| Tab roster with very long names | Names wrap/truncate with accessible full value; numeric columns remain aligned |
| New round / restart | Previous feed, result, banner and actor references cleared |
| Reconnect while carrying | Reconcile current possession and team state; old clocks/events do not continue plausibly |
| Muted sound / reduced motion | Same essential information; no objective depends on cue or animation |

These fixtures are acceptance scenarios, not a request to write tests that only repeat strings. Automated checks should exercise state transitions, deduplication, input isolation and ordering; actual legibility requires browser review.
