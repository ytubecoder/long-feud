# HUD and GUI: Long Feud recommendation

**Recommended direction, 1 December 2026. Research and design specification; not implemented by this change.**

**Transparency revision, 2 December 2026:** the live HUD uses crisp floating instruments and light local backing instead of nearly opaque enclosing cards. The [reference comparison and revised surface treatment](hud-ui/TRANSPARENCY_REVIEW.md) records the evidence and initial tuning.

Build a restrained field interface: **objective and match state at the top, survival and equipment at the bottom, a clear view of the next slope, and distinct channels for consequential events.** A player should be able to answer “What am I carrying?”, “Can I survive or jet?”, “What will fire?”, and “What must happen next?” without opening a menu.

Research, dated source evidence and confidence limits are in [the HUD archive](hud-ui/README.md). See the [current-code audit](hud-ui/CURRENT_UI_AUDIT.md), [cross-game comparison](hud-ui/COMPARISON.md), [message catalog](hud-ui/EVENT_CATALOG.md), [interactive review](hud-ui/mockup.html), and [coding-agent plan](plans/PLAN_HUD_AND_UI.md).

## 1. Scope, authority and decisions

This document owns presentation, information priority, input ownership and UI acceptance. [Weapons/combat](WEAPONS_AND_COMBAT_SPEC.md) owns resources, damage and equipment; [stations/loadouts](STATIONS_AND_LOADOUTS_SPEC.md) owns refits; [NEXT_BUILD](NEXT_BUILD.md) owns A–F; the later [build plans](plans/README.md) own additional systems. Their rules take precedence over illustrative UI values. Re-read actual code before implementation: the audit is pinned to 3727faff.

**Baseline update checked at `eb058a4`, 2 December 2026:** the merged solo game now has equipped loadouts, held-item selection, chaingun, grenade launcher, Heavy mortar and Shield behavior alongside disc/Medkit. Preserve and present these actual capabilities in the first UI pass. Repair/Medical items can be selected, but their use and station/refit services remain unimplemented; show their actual unsupported state. The older audit remains historical evidence, not an instruction to remove newer gameplay.

### Decisions ready to build

- Persistent local flag-carrier status, separate from the pickup announcement.
- Separate HP and shared energy; pack state explains energy use and never invents a second Shield battery.
- The selected held item gets the largest equipment treatment. Held slots and consumables remain separate.
- Local confirmed kills, global combat feed, objective alerts, refusals and chat have different destinations.
- Equipped and queued loadouts are different states. During an ongoing attempt, only a valid physical station transaction changes equipped class/items; initial spawn, spawn preparation on the home pad before the clock starts (owner decision, 4 December 2026; see the station contract §8) and explicit restart use their separately authorized preset application path.
- The solo exercise gets its own run clock, target count and result panel. Multiplayer UI appears only when its underlying service exists.
- Fixed useful regions, readable defaults and a few layout/scale controls first. A freely draggable HUD editor is deferred.
- No mandatory minimap in the first implementation. Objective bearings and terrain remain primary. A tactical map is a later sensor/command integration, with visibility filtering.

These decisions do not approve pending weapon, pack, map or audio-policy questions in the existing plans. The historical games are references; their slot counts, death rules, factions and visual assets do not replace Long Feud contracts.

## 2. Why this direction

The original [Tribes](hud-ui/research/tribes-1.md) separates world play, resource information and command/inventory views. [Vengeance](hud-ui/research/tribes-vengeance.md) provides useful examples of more contextual equipment/status feedback, but its campaign and multiplayer must be distinguished. [Rivals](hud-ui/research/tribes-3-rivals.md) makes kills and flag possession overt, with dated examples of persistent carrier reminders. [Midair](hud-ui/research/midair.md) contributes readable objective/respawn/loadout information; later Midair 2 customization is separately identified in that dossier.

**Our design judgment:** retain the functional separation and explicit objectives, then reduce duplication. A flag pickup needs an announcement and a durable status, not several competing center-screen banners. A fast movement game benefits from a quiet aiming region and consistent peripheral groups. Numbers supplement terrain, sound and motion; a larger speedometer cannot fix unreadable gradients.

## 3. Complete surface inventory and feature gates

| Area | Required surfaces | Gate |
|---|---|---|
| Live movement | Reticle, speed, ski/air/jet state, objective bearing/distance | Current exercise |
| Survival | HP/max, energy, damage direction, healing status, low-resource state | Current exercise; damage bearing only from actual event data |
| Equipment | Selected item, ammunition/resource, readiness; Medkit count/channel | Current equipped arsenal and Medkit; unsupported tool use is labelled honestly |
| Pack and utility | One pack, active/passive/depleted state; hand grenade, mine, beacon counts | Current Energy/Shield; independent throwables wait for their own implementation |
| Objectives | Durable carrier state, objective instruction, capture/return/drop announcements | Current pickup/capture; dual flags and returns require CTF rules |
| Combat | Hit confirmation, target destruction, local kill/assist/death, bounded killfeed | Practice now; player attribution requires authoritative combat |
| Social | Chat channels/history/input, quick-command menu, voice activity/mute indicators | Actual networking/communication service |
| Match | Team scores, round clock, score limit, overtime, warmup/countdown, end result | Actual match controller and declared rules |
| Player/session | Start, pause, help, settings, result/failure, connection/reconnect, team choice | Current local surfaces; online items gated |
| Loadout/services | Preset editor, Equipped/Next, station prompt/progress/refusal, repair/power condition | Stations; later power/services only when registered |
| Repair drill | Restore-home-station objective, reactivation completion, drill restart and return to flag exercise | Station milestone; no flag timer/score |
| World information | Friend labels, authorized enemy/flag markers, contextual structure HP, deploy validity | Relevant actor, sensor and deployment systems |
| Overlays | Scoreboard, tactical map, death/respawn, spectator controls, vehicle/command HUD | Each supporting system; do not ship decorative inactive controls |
| Navigation | Exercise/map selection, art/lore links, WebGL/audio failure recovery | Current supported destinations; unbuilt-map policy remains an owner decision |

No shop, battle pass, unlock currencies or progression panel is required. No simulated chat, opponent names or made-up score appears in the shipped solo exercise. The design preview explicitly labels its future-match examples as fixtures.

## 4. Default desktop composition

At 1920×1080, inset essential UI from a configurable safe area (default 24 CSS px) and constrain the core layout to a centered 1560 CSS px maximum width. On a wide monitor, the extra sides show terrain rather than pulling critical information to the outer edges. This maximum is a starting layout choice; validate at the user's ultrawide size as well as 16:9.

| Region | Contents and priority |
|---|---|
| Top center | Multiplayer: Home / Enemy score, server round clock and both flag states. Solo: FIELD EXERCISE and clearly labelled RUN TIME |
| Directly below | One durable personal-objective line: YOU HAVE THE ENEMY FLAG / return instruction, or concise current objective |
| Top left | Small mode/map identity; transient objective history where room permits |
| Upper right | Four-row combat feed; Menu access clear of notifications |
| Left above vitals | Recent team/social messages; expands upward when text entry opens |
| Lower left | HP and ENERGY together; smaller suit/pack state; speed and motion mode adjacent |
| Lower right | Selected item/name/resource/readiness; occupied slot strip; separately labelled utilities |
| Lower center | Contextual service/interaction prompt, appearing only when relevant |
| Center | Reticle, short hit confirmation and bounded damage direction. A brief local result may sit below the aim point |

Keep roughly the central 50% of width and the middle 45% of height free of persistent panels. This is a composition target, not an opaque mask. A target label can be near its actor, and a temporary result can appear below aim. Do not surround the reticle with permanent speed tapes, animated dials or duplicated health meters by default.

### Visual language

Use the game's graphite, ceramic/off-white, cyan and amber vocabulary from [art direction](ART_DIRECTION.md). Text and rules should feel like practical visor instrumentation: plain sans serif, tabular numerals, short labels, shallow surfaces, restrained emphasis. The site/menu may retain the established editorial title treatment; live HUD labels should not use decorative type.

Home/friendly uses cyan plus HOME/ALLY text and a stable shape; enemy/objective uses amber plus ENEMY text and a different shape. Red is reserved for damage/critical failure, never the only indication of hostility. Palette presets must remap the same semantic roles throughout HUD, markers and menus. A selected slot uses a light 12% tint plus an explicit underline; its READY/COOLDOWN label and foreground remain crisp.

### Transparency and local contrast

The resting HUD should read as instruments over the world. Remove the near-opaque rectangular cards around resource/equipment groups, match context, routine messages and passive chat. Keep text, icons, meter fills and selection indicators at their normal foreground opacity. Give glyphs a restrained dark outline/shadow and use a shallow local gradient only where needed; its footprint should follow the information, with transparent edges that keep terrain visible.

The following are **initial Long Feud tuning choices**, not measured opacity values from another game. Percentages describe each background layer's opacity: an isolated 18% peak leaves 82% of the scene visible through that darkest part, then fades to no backing at the edge. Nested fills compose; their combined opacity can differ from either individual layer.

| Surface | Default background treatment |
|---|---|
| Live resources, equipment, score/time, routine feed and passive chat | Local feathered backing, peak 18%, fading to 0%; no enclosing solid card |
| Small objective/carrier badge, world-marker label and personal result | Local backing at 28%; retain the same clear foreground |
| Active chat-entry area | 60%; only the editable/local message region becomes stronger |
| Station interaction prompt | 50%; compact and contextual |
| Open scoreboard | 65% local panel; no full-screen dimming scrim |
| Open menu, editor or result dialog | 90% local surface, with at most 12% outside scrim |
| Selected held-item slot | 12% light tint plus a distinct underline; no opaque tile |

Expose **HUD background opacity** from 0–60%, default 18%, for live backing only. Small objective/marker/personal-result backing follows this value plus 10 percentage points, with an 80% defensive cap; the current slider produces 10–70%. Active chat, station, scoreboard and dialog surfaces use independent settings/defaults rather than inheriting the live slider. High-contrast mode overrides local backing to 95% while retaining the saved live-slider value, which returns when the mode is disabled. The selected-slot tint and underline remain separate state cues.

Change the background layer, not CSS opacity on a parent that also contains text, icons or bars. Do not add backdrop blur or a global combat tint. Transparency must not weaken the reticle, fade an important count or erase an active-state underline. Avoid a permanent large vignette that hides slopes, decorative scan lines, glowing outlines on every element, persistent speed streaks and large branding in the play area. Optional motion cues keep their independent intensity settings.

The chosen percentages remain provisional until checked against real bright, dark and visually busy moving scenes. If a label fails, improve its local outline/backing or the relevant contrast preset; a static painting cannot certify readability.

## 5. Resources, weapons, tools and consumables

### Survival and movement

- Show **HP current / maximum** and a clear fill; maxima are 100/150/200 under the current suit contract. Changes to balance flow from game data.
- Show **ENERGY percentage** from the one normalized energy pool, clamped for display. Do not round a positive fractional HP to “dead”; show 1 for a living player below 1 HP, or use a consistent fractional display.
- Low HP uses both a stable CRITICAL label and a changed bar treatment. Recommended initial threshold: ≤25% of maximum. Low energy uses LOW ENERGY at ≤15%; thresholds are UI tuning, not new gameplay rules.
- Show healing as MEDKIT HEALING plus channel progress; interruption becomes a short reason, then returns to displaying the authoritative carried count. The kit is consumed on activation and is not refunded on interruption. Do not display a heal amount the simulation has not delivered.
- Pack text reads ENERGY · PASSIVE, SHIELD · ACTIVE, SHIELD · OFF, or the implemented depletion/refusal state. Shield diversion is confirmed by damage events and the shared ENERGY meter. Q cannot activate a passive Energy pack.
- Speed is total velocity magnitude in km/h, matching the current game. Optional advanced settings may expose horizontal speed separately, clearly labelled; do not silently change the quantity.
- Motion labels may combine AIRBORNE + JETS or SKIING + JETS. Derive JETS from actual funded thrust (the combat contract's player.jetting), not merely a held input and remaining energy. Ski is an input/ground-contact condition, not a synonym for high speed. Display a toggle's latched state if toggle skiing is implemented.
- Optional speed FOV/particles/landing shake must preserve aim and offer off/reduced settings. Map-scale geology, surface flow and wind/ski sound remain the principal speed and gradient work in the map/audio contracts.

### Held item strip

Respect Light 3 / Medium 5 / Heavy 4 occupied slots. Slots show binding, recognizable silhouette or abbreviation, selected state and empty resource state. The selected item additionally shows its full name, available resource and readiness. Show only equipped items; the editor lists legal choices.

Use item registry names: Disc launcher, Chaingun, Grenade launcher, Repair tool, Medical tool, Mortar, and later registered additions. Heavy-only or class-incompatible items can be explained in the editor; they must not become selectable in the live strip.

Distinguish ammunition inventory from a magazine. The current disc has ammunition and a firing interval, **no magazine reload**. Display DISC 12 and a brief readiness sweep; do not invent “12/30”, a reload key or an arbitrary reload animation. A future weapon with an actual magazine may show magazine/reserve, explicitly labelled in Help.

Energy tools display ENERGY and their valid/invalid target state instead of fake ammunition. A medical tool aimed without a living eligible teammate must explain why it is inactive; repair and medical healing remain distinct. Show charge/fuse/heat/lock/overheat only if the corresponding simulation provides it. A laser-finder solution or trajectory helper must use the actual registered ballistic solver, not a decorative “perfect aim” indicator.

When the later drain lance is implemented, its practice targets need a visible energy gauge sourced from their actual energy state, as Arsenal increment 4 requires. Keep that target meter distinct from the player's ENERGY gauge.

### Independent utilities

Medkit, hand grenade, mine and beacon occupy a separate strip with their own bindings and counts. As built (4 December 2026) the strip reads `G Grenade 5 · F Mine 3 · B Beacon 3`, with the labels taken from the binding map, and sits right-aligned on the top edge of the equipment block. The first-person launcher is held inboard of the readiness panel so the two never overlap, and it is not drawn on portrait screens, where the lower half is HUD. They do not consume or pretend to be held-item slots. Use **G Hand grenade** versus **3 Grenade launcher** to avoid the same “grenade” label for different actions. G/M/B are the later plan's grenade/mine/beacon bindings; H is the current Medkit. Hidden unimplemented utilities do not leave empty permanent squares.

Utility count zero remains visible if that utility belongs to the equipped loadout, with EMPTY and a brief refusal on attempted use. A held deployment pack uses the single pack slot, with preview validity and the precise placement refusal. Do not introduce an extra “utility pack” capacity.

## 6. Objectives and match time

### Local exercise

Display FIELD EXERCISE · RUN TIME 00:42.7, with TARGETS DESTROYED as optional secondary data. Ready means “Leave the home pad to start”. Pickup changes the durable badge to **YOU HAVE THE ENEMY FLAG** and points HOME. Completion presents **FLAG SECURED · RUN COMPLETE**, final elapsed time and explicit Restart / Review controls. Failure presents **SUIT LOST · ATTEMPT FAILED**, cause when known, elapsed time and Restart.

The local timer pauses when local simulation pauses. Menus must not accidentally restart, invalidate or complete an attempt. A station refit preserves elapsed time and flag state as its contract requires.

### Station Repair drill

When the station milestone exists, include its separate Repair drill entry. It starts Medium beside the disabled friendly station and displays **RESTORE THE HOME STATION** with actual repair/reactivation progress. Reaching operational reactivation completes the drill. Do not display a flag-run score or timer. R restarts the drill; **Return to flag exercise** starts a fresh ordinary attempt, exactly as the station contract specifies.

### Future multiplayer CTF

Always show both flag states: HOME, CARRIED, DROPPED, or UNKNOWN if state is not available. Local carrier state comes from the current authoritative snapshot, so missing a pickup event cannot leave the HUD wrong. Name a carrier only when allowed by match rules. State and world position have separate disclosure rules.

Keep YOU HAVE THE ENEMY FLAG until the server says it was captured, dropped, returned or removed by a mode transition. A generic announcement cannot replace it. If a configured rule requires the home flag to be home, show **RETURN OUR FLAG TO CAPTURE** while blocked; do not impose that rule on the current solo exercise through UI.

Show the configured round countdown, score target and phase. Derive the display from synchronized server time, clamp at zero, and let the match controller declare overtime or the final result. Do not count down an invented local duration or infer victory when the clock reaches zero. During a reconnect, mark data STALE / RECONNECTING instead of displaying a plausible moving score.

Use a restrained one-minute warning once if the mode config requests it, and a final five-second countdown only for an actual scheduled phase transition. The event ID and phase epoch prevent repeated sounds on snapshot updates. A solo run never inherits a multiplayer countdown.

### World markers

Use label, shape and distance for the active goal; edge-clamp one meaningful directional marker. Distance convention is explicit: the current exercise uses horizontal meters, so label/help and future adapters must agree. Optional travel ETA is deferred.

Enemy labels require actual visibility or authorized sensor disclosure. A HUD cannot reveal an occluded enemy because its entity exists on the client. Off-screen enemy carriers must not receive exact pursuit arrows unless the game rules authorize their position. Known flag stands can remain marked. Suppress markers behind dialogs and at completion when no objective remains.

## 7. Events: results, damage, objectives and chat

The [event catalog](hud-ui/EVENT_CATALOG.md) defines copy, destinations, durations and suppression. These are Long Feud defaults, not copied timings.

| Channel | Display budget | Purpose |
|---|---|---|
| Durable status | One personal objective plus resource/flag state | Current truth; never timed away |
| Critical objective alert | One active alert, bounded queue | Pickup, capture, our flag taken/returned, match phase |
| Local combat result | Two short rows below aim | Confirmed local player kill/assist or practice-target destruction |
| Combat feed | Four rows, newest last | Relevant authorized kills/deaths; no VGS/chat mixing |
| Interaction/refusal | One contextual line | Refit reason, empty ammo, invalid target/deployment |
| Chat/quick commands | Three recent lines collapsed; expanded history on input | Social communication and intentional tactical calls |

**You killed {name}** is emitted only after authoritative attribution of a player death to the local player. Practice targets say **Target destroyed**; self-kills say **Self-inflicted blast** in the death panel; environmental deaths name the cause if known. Do not award a kill on a hit, local prediction or a target merely leaving view. Assists require an actual attribution policy and event.

Show a short hit confirmation for accepted damage. Shield absorption and HP damage can have distinct shapes/sounds when confirmed. Use a subtle directional wedge for a damaging attack with a known permitted bearing; terrain/self damage must not invent an attacker direction. A kill is not indicated solely by color. Floating damage numbers are optional and off by default to preserve the terrain view.

Audio follows the same deduplicated accepted event. Critical objective cues have priority over overlapping routine sounds. Captions remain available when muted. The requested future laser-finder music cue is documented in the targeting plan; this HUD adds only a visible cue/mute control and does not ship a recording or resolve the existing owner decision.

### Third-person view (owner request, 4 December 2026)

V switches between first and third person, as Tribes 1 did with its view toggle (Tribes used R, which is Restart here). Third person places the camera 4.0 m behind the eye along the view direction at the same pitch, slides it in and out at 15 m/s, and pulls it in at once to 0.2 m short of the first terrain or solid hit on the eye-to-camera ray (`public/third-person.js`). The eye stays on the camera's centre ray, so the crosshair still marks the aim, and firing is unchanged. A primitive suit figure (`public/suit-figure.js`), scaled per armour, replaces the first-person launcher whenever the boom is longer than 0.6 m; it shows the held item, jet glow and a ski crouch. There is no zoom. The failed-attempt camera is the same in both views. The choice is saved as `cameraView` in the display preferences.

## 8. Inventory station and loadout GUI

I or the menu opens the preset editor. Show **EQUIPPED** and **NEXT AT STATION** separately, including suit, capacity, ordered items, pack and consumables supported by the registry. Selecting a preset only queues it. A prominent “Queued for next station” confirmation replaces misleading “Equipped” feedback. During spawn preparation the column reads SPAWN LOADOUT and the editor states that closing it equips the loadout now.

The editor shows legal capacities, incompatibility reasons and a concise role description. Save named presets, reorder occupied slots, restore a canonical default and validate on save and application. If a catalog version removes an item, identify the invalid entry and require a valid replacement; do not silently grant another weapon or reset the player's run.

At a usable bay show **T — Refit: Medium / Support** (owner decision, 4 December 2026: F throws mines, so refit moved to T) and a 0.35-second progress indicator while the accepted transaction runs. Show equipped/queued suit nearby and station health/condition when relevant. Timed repair, healing and ammunition service are distinct from class-refit progress. Optional Auto refit remains off initially.

Use the station contract's exact refusal precedence and semantics: destroyed/repair required, wrong ownership, contested, occupied, outside bay, blocked terminal, moving too fast, active equipment, recent damage, cooldown, invalid preset. Display one actionable reason; deeper details may be available in the editor/help. A destroyed station's repair threshold display is not its total HP or a fake “respawn timer”.

Opening the editor pauses solo simulation; a future multiplayer editor does not pause the server. Entering a bay never forces a menu or pointer unlock. A completed refit announces the actual committed equipment once. Preserve absolute HP clamped to the new maximum, min(oldHP, newMaxHP), and preserve the normalized energy fraction; do not preserve HP percentage or grant an instant refill. Flag, velocity, clock and the remaining resource transitions follow the station contract exactly.

## 9. Chat, quick commands, scoreboard and death

### Communication

Proposed defaults: **Enter opens team chat; Shift+Enter opens all chat** when supported. A visible channel selector and labels accompany input; Enter sends, Escape cancels. In a mode without teams, Enter opens the available channel. V opens a keyboard-accessible quick-command menu only after that service exists. Keep platform/browser shortcuts intact and make bindings remappable.

Do not broadcast unsent drafts when focus changes. Closing chat clears held movement/fire/jet actions; gameplay resumes only on fresh input. Do not interpret letters, number keys, wheel input or Enter within text fields as equipment or combat commands. Escape closes the foremost UI first, then opens pause only on a later press.

Show channel, speaker and message; tactical quick calls have text equivalents. Provide per-player mute and channel visibility. Voice indicators appear only with an actual voice service, not a fake microphone control. Server-side length/rate limits and allowed channels are communication-system work; the client also bounds retained messages and renders names/text as text, never HTML.

Suggested presentation limits: 160 characters per chat message, 100 retained messages per session, three visible recent lines for eight seconds; these are configurable UI defaults and must agree with the server's accepted limits. A muted message never generates a toast or sound. Critical game objectives remain visible independently of chat filters.

### Scoreboard

Tab holds the scoreboard; offer toggle mode. Preserve pointer-lock/input semantics and do not fire on dismissal. In solo, show **Run summary** with actual time, targets and suit; do not synthesize a roster.

In multiplayer group by team; show name, role/suit, objective captures/returns, kills, deaths, assists and ping only when those fields are supplied. A score column needs a documented scoring rule. Null data displays an em dash, not zero. Local-player and carrier markers include labels/shapes. Expanded rows support mute; team totals must not be sums of incompatible metrics.

### Death, respawn and observation

Solo death explicitly fails the attempt and offers Restart. Multiplayer death shows cause and permitted attacker identity, actual respawn availability, selected next preset and team status. Do not invent a timer or allow UI changes to bypass the spawn service. Closing a panel does not respawn.

Spectators see OBSERVING {name}, observed subject resources clearly distinguished from their own, and the allowed camera mode. Match/team visibility restrictions apply. Do not add a live killer tracking line or unrestricted free camera through this UI plan.

## 10. Menus, settings and input ownership

Entry: supported mode/map, current suit/preset and concise controls; Start only after required resources are ready. The station-gated Repair drill has its own entry and Return to flag exercise action. Show errors with retry or navigation. Keep Art, Lore and Battlefield links reachable without WebGL. In pause, show Resume, Loadout (when supported), Settings, Controls and explicit Restart. Solo pause states “Exercise paused”; an online menu states “Match continues”.

Settings groups: input/bindings; HUD scale/text size/safe area and background opacity; team palette and contrast; reticle; motion/flash intensity; audio master/effects/objective/voice/music when implemented; captions/chat. Keep the 0–60% live-background slider separate from foreground visibility and from active chat/station/scoreboard/dialog surfaces. High-contrast mode temporarily applies 95% local backing without overwriting the stored slider value. Persist validated preferences with a version and Reset defaults. Unknown/stale settings should fall back safely. Do not make a volume control change an unrelated channel.

The UI owns one top-level input mode: gameplay, menu, editor, chat, quick-command menu, scoreboard, dead, spectator or connection-blocked. Resolve transitions in one controller. On an exclusive overlay, clear held controls and pending edges, stop tool/jet loops and release pointer lock where needed. Returning requires the expected gesture; the click that closes a dialog must not fire, use a Medkit or begin a refit.

Held scoreboard may leave movement available by explicit policy, but text/mouse interaction with its roster becomes exclusive. Focus loss follows solo pause semantics; network play stops local input and shows the menu without stopping the match. Do not use gameplay hotkeys on focused inputs, buttons, selects or editable elements.

## 11. Accessibility and responsive behavior

Use a readable sans-serif and tune actual glyph size, not only CSS size. Microsoft's XAG 101 recommends at least 18-pixel rendered text height for PC at 1080p and text scaling up to 200%; use that as the default validation target for essential HUD text. At smaller viewports, reflow or hide optional detail instead of uniformly shrinking all labels. [XAG 101](https://learn.microsoft.com/en-us/xbox/accessibility/xbox-accessibility-guidelines/101)

Target at least 4.5:1 for ordinary important text/visual elements, 3:1 for large elements, and a 7:1 high-contrast presentation; evaluate the worst terrain beneath translucent text. These are selected XAG 102 design targets, not a claim of certified compliance. [XAG 102](https://learn.microsoft.com/en-us/xbox/accessibility/xbox-accessibility-guidelines/102)

Announce consequential status changes without moving focus. Do not stream speed, HP ticks or countdown frames into a live region; coalesce damage/heal changes and allow notification narration to be muted separately. Chat history uses an appropriate log and respects the user's announcement setting. [W3C status messages](https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html)

Additional requirements:

- Color always has text/shape reinforcement. Reticle color and outline are adjustable against bright and dark terrain.
- Reduced-motion preference disables decorative transitions/shake; provide independent controls for damage flashes, FOV motion and speed particles. No critical instruction relies on animation or sound alone.
- Menus have semantic controls, visible focus and logical navigation. Return focus to the invoking control. The browser game is not claimed fully nonvisual-playable merely because its menus are labelled.
- Test 1280×720, 1920×1080, 3440×1440 and a 1024×768 window, plus 200% text. Collapse secondary feed rows and item abbreviations before covering aim or cutting off essential values.
- Touch uses current movement/action affordances, with non-overlapping effective targets of at least 44 CSS px. Move resource panels above thumb zones; utility and menu controls require reachable taps. Portrait may use a labelled compact exercise layout rather than pretending the desktop match HUD fits.
- The review mockup can stack its panels at narrow widths to remain inspectable. That documentation layout is not approval of a production portrait multiplayer control scheme.

## 12. Data and implementation contract

Create a renderer-independent presentation adapter and small DOM view modules, not a second gameplay simulation. Proposed names are interfaces to reconcile with the implementation, not declarations that these files already exist.

The view model contains:

- Session/mode/phase and capability flags.
- Local player HP/max, energy, suit, velocity/movement, pack state and recovery channel.
- Equipped ordered items and resources; queued preset separately.
- Objective state, authorized marker data, solo elapsed or authoritative round clock metadata.
- Station interaction state and exact refusal/progress data when registered.
- Authorized roster/combat/social events and connection state when services exist.

Persistent HUD reads snapshots. Notifications consume accepted events carrying a unique event ID, session/round epoch, explicit sequence, simulation/server time, type, subject/object, attribution and safe display payload. Snapshots provide their last-applied sequence for reconciliation. Current solo events can be adapted using a session counter plus monotonically increasing sequence; do not deduplicate all events by type or render frame.

State updates are deterministic. HP/resources display promptly; stable text changes only when its displayed value changes. Do not rebuild every slot or chat node every render frame. Animation uses render time and never mutates simulation. Timer sources, pause policies, queue bounds and reset behavior are specified in the event catalog.

Reconnect reconstructs persistent state from a fresh snapshot and avoids replaying a backlog of old announcer sounds. Reset/mode change clears queues, IDs, focus, markers and stale actor references. The UI must tolerate missing names, zero ammunition, fractional HP, unknown maxima, delayed data and out-of-order events without showing fabricated certainty.

Names are plain text, length-bounded and bidirectional-text isolated; retain a stable entity ID for attribution. Do not let markup or control characters alter HUD layout or impersonate system notices. Localization uses message keys and arguments, not concatenated HTML or fixed English-width boxes.

## 13. Acceptance and delivery

The first UI increment must work with the merged solo game, including its actual equipped arsenal, pack and Medkit data. Later states stay behind real capabilities. Use the [implementation plan](plans/PLAN_HUD_AND_UI.md) to dispatch work; it has independent gates for remaining station/arsenal work and multiplayer.

Required review scenarios include ordinary skiing, low HP/energy, disc jump plus interrupted heal, pickup/capture, death on the capture tick, empty ammo, queued versus equipped loadout, every station refusal, chat while movement/fire were held, duplicate/reordered kill events, reconnect, muted audio and long localized names.

Inspect real browser captures on bright slopes, dark interiors and visually busy moving scenes at the specified sizes; a painted background mockup cannot prove in-game readability. Review default 18%, minimum/maximum live backing and the 95% high-contrast override; confirm the saved value returns after the override is disabled. Verify full foreground opacity, no blur, clear meter fills, visible selected-slot underlines and no full-screen scrim behind the scoreboard. Measure overlap and contrast at 200% text. Confirm no runtime/gameplay dependency changed just to satisfy a UI fixture.

Keep source modules, tests and generated standalone export coherent when implementation begins. This documentation change contains **research, an illustrative interactive mockup and a build plan only**. The mockup's future-match names, scores, counts and clock are fixtures, not a running multiplayer game.
