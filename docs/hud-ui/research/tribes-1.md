# Starsiege: Tribes — HUD and supporting interface reference

Research date: 2026-12-01. Purpose: evidence for a future Long Feud interface, not a request to reproduce the original graphics or every original control.

## Evidence boundary

This dossier distinguishes the **1998 owner’s manual**, a **pinned preserved engine implementation**, and **preserved base-game scripts**. The engine tree is a later community source preservation/fix project; it is not a verified dump of every retail release. Its exact inspected revision is `AltimorTASDK/TribesRebirth@1105fd0890c19c13f816b91e51b9cf0658ffc63c` (source E in [the existing research ledger](../../TRIBES_REFERENCE_RESEARCH.md)). Base item definitions use `kingtomato/tribes.base@2dbdc23d286cf240e34cca76b6002d85498c375c` (source B). “Confirmed” below means confirmed in the named evidence, not identical across all servers, mods, or editions.

The original manual is hosted by an archive, but its content is a primary artifact. Modern HUD packs, enlarged speedometers, rearranged meters, and server modifications must not be described as the original default interface merely because they appear in a current Tribes video.

## Visual inspection: what the original layout actually shows

The annotated screenshot on printed pp.38–39 places armor and energy at the upper left, weapons/packs down the left edge, messages high across the middle, and timer, sensor indicator, and compass at the upper right. A centered crosshair leaves most terrain visible. Target markers sit in the world. The diagram describes armor changing from green to red below one-quarter remaining, and distinguishes system, team, and global chat by color. The command waypoint includes distance. [T1-M]

Inspection record: the complete two-page spread was rendered from PDF page 20 at **1800 × 700 pixels** and visually inspected. The game image embedded in that spread is much smaller than the page; it supports the broad positions above, not pixel-perfect dimensions, font reconstruction, or a claim about modern widescreen behavior. No screenshot is copied into this repository.

## In-match inventory

| Element | Confirmed behavior and evidence | Qualification / implication |
|---|---|---|
| Armor / health | `HealthHud` draws remaining damage capacity as a bar, including separate low-resolution assets. [T1-H] | This is the player's survivability display; do not infer an additional independent armor resource. |
| Jet / suit energy | A distinct `JetPackHud` bar reads player-controller energy. [T1-E] | Separate health and energy remain useful for judging explosive jumps. |
| Speed | No speed component appears among the ten configurable HUD entries inspected. [T1-C] | **Not established as a stock default numeric speedometer.** This limited finding does not prove no script or alternate client could supply one. Long Feud should keep its own useful speed information. |
| Equipped weapons and ammunition | The weapon bar only includes carried items marked with both a HUD icon and `showWeaponBar`. Mounted/active equipment can be highlighted; weapons show ammunition or an infinity glyph for an ammo-less image. [T1-W] | This is an equipment strip, not proof of modern fixed numbered slots or a magazine/reload model. |
| Hand grenades, mines, beacons, repair kit | The inspected base definitions place these among miscellaneous inventory; they do not opt into the stock weapon-bar icon mechanism. Inventory rows expose item counts. [T1-BI, T1-I] | Do not promise separate always-visible stock counters. A new compact consumable strip would deliberately improve Long Feud's visibility. Grenade-launcher ammunition is a different resource from hand grenades. |
| Pack | Base packs opt into the weapon bar; several use active highlighting. Repair/shield/energy and deployable packs are distinct item definitions. [T1-BI, T1-W] | Reuse the distinction between **equipped** and **active**, but follow Long Feud's own pack/energy rules. |
| Reticle and zoom | Native crosshair rendering handles normal/zoom presentation and a sniper-crosshair preference. [T1-X] | No universal modern hit-confirmation marker was verified in the inspected path. Do not substitute reticle animation for a server-confirmed hit. |
| Target identity / condition | The crosshair code acquires a suitable target and can draw its name and damage bar. Sensor status gates this path. [T1-X] | This is conditional information, not an unrestricted wall-visible enemy health label. |
| Sensor status | A dedicated sensor HUD uses different suppressed/pinged visual states. [T1-S] | A sensor warning is different from network ping and different from a minimap. |
| World markers and indirect-fire guidance | Crosshair code separately renders targets; the manual's marked-target example describes guidance for grenade/mortar trajectories. [T1-X, T1-M] | Useful precedent for an explicit designation mechanic, not permission to reveal every enemy through terrain. |
| Compass / waypoint | A separate compass HUD renders orientation and current command waypoint information. [T1-P] | Keep route guidance readable without filling the center with persistent labels. |
| Match timer | Clock HUD formats the controller clock as hours/minutes/seconds/tenths. [T1-T] | Time representation is confirmed; do not copy the subsecond precision merely for nostalgia. |
| Team scores / personal scores | `ScoreListCtrl` receives server-authored headings/rows and sorts players and teams by score; row expansion supports names, teams, ping, and packet loss. [T1-Q] | The original annotated play HUD does not establish an always-visible modern two-team score strip. Exact columns can vary with mission rules. |
| General messages | Chat display handles system, game, team-chat, chat, and command message classes, with history and different window sizes. [T1-CHAT] | A single area carries several kinds of traffic. Long Feud should prevent chat volume from hiding objective state. |
| Quick communication | A chat-menu component renders hierarchical selectable command entries; command messages include acknowledged/unacknowledged display states. [T1-CHAT, T1-VOICE] | Evidence is for canned/command communication, not proof of built-in contemporary microphone voice chat. |
| Network condition | The scoreboard exposes network measurements. The manual also documents a connection-status warning. [T1-Q, T1-M] | Keep connection loss distinct from combat damage and sensor detection. |
| Damage direction / hit feedback | Health depletion is confirmed; the crosshair path inspected does not establish a modern four-direction damage compass or floating damage numbers. [T1-H, T1-X] | **Unknown here**, rather than a claim of total absence from all engine rendering. |

## Event messages: deaths and the capture-the-flag loop

The strongest implementation evidence is server-side event code, not a promotional screenshot. Preserve the distinction between an event that happened and a state that is still true.

| Event / state | What the inspected source does | Design lesson |
|---|---|---|
| Kill / death / suicide / team kill | `Client::onKilled` broadcasts an obituary selected by damage type, with special suicide and team-kill paths, and updates scoring. Death-message masking is supported. [T1-G] | A shared kill feed and a personal confirmation are separate requirements. A dedicated “You killed …” center toast is **not verified** by this source. |
| Enemy flag pickup | Broadcasts the pickup to others, sends a personal pickup message to the carrier, sends team-specific status text, mounts the flag, and issues a delivery waypoint. [T1-F] | Personal confirmation plus an actionable destination is stronger than an announcement alone. |
| Carrying the flag | The objective text names the carrier and distinguishes friendly/enemy possession. The carrier's command directs return to the relevant stand/base. [T1-F] | A persistent modern “YOU HAVE THE ENEMY FLAG” badge is a recommendation for Long Feud, not a verified original HUD panel. |
| Flag dropped / returned | Flag state and objective strings distinguish field drops and home state; return paths send personal/team/global messages and a sound cue. [T1-F] | Represent dropped position and return state independently of the transient toast. |
| Capture | Capture code sends carrier and team messages, restores flag state, clears the delivery command, and updates team score. [T1-F] | Update all related HUD surfaces from one authoritative event/state transition. |
| Capture blocked | In the inspected team-flag path a capture checks the home flag state. [T1-F] | A modern explanation such as “Return your flag to capture” should be explicit; the code alone does not establish that exact original message. |
| Start / waiting / end | Game script distinguishes pregame, countdown, active match, and observer conditions; score rendering has victory/objective modes. [T1-G, T1-Q] | Match phase deserves an explicit UI model, rather than a timer that silently changes meaning. |

The above summarizes behavior, not a requirement to reuse original obituary prose, voice lines, or sounds.

## Supporting GUI inventory

| Surface | Verified functionality | What remains unverified / adaptation |
|---|---|---|
| Command map / PDA | Native commander supports selectable players/equipment, zoom, waypoints, command handling, and optional sensor-range visualization. [T1-CMD] | A strategic interaction surface, not just a small radar. Exact default hotkeys are not implementation requirements. |
| Objectives | Objective strings describe ownership, carrier, dropped flags, and final results; server updates drive the objective view. [T1-F, T1-Q] | Give players an on-demand detailed explanation, while keeping essential flag state visible during movement. |
| Inventory | Carried item rows include counts; available items have buy actions; favorite selections are saved and can be purchased as a set. [T1-I] | “Buy” is the historical UI vocabulary. Long Feud's existing specification controls its resupply terminology and costs. |
| Station interaction | Collision/activation checks station availability and power; disabled/destroyed/power-loss paths terminate station use. Unpowered access has a denial message. [T1-ST] | Show the reason for denial and prevent the interface implying an unavailable action succeeded. |
| Favorite loadouts | The inventory control reads/writes favorite item preferences and invokes the favorites-purchase operation. [T1-I] | Stock favorites are verified. Auto-loadout scripts should be treated as a separate convenience layer, not confused with the original menu itself. |
| Team selection / observer | Game script includes picking-team, pregame, observer-fly, and observer-orbit states. Client commands include team selection. [T1-G, T1-CL] | Carry a clearly labeled team/spectator state into the modern flow. |
| Death / respawn | Death locks the player GUI back to play mode; spawn paths and optional automatic respawn are explicit. [T1-G] | No cinematic killcam or exact death overlay layout is established by this evidence. |
| Communication moderation | Client script exposes mute/unmute requests. [T1-CL] | Verify actual permissions and UI in a running build before copying its control scheme. |
| Server browser | Native list implementation supports favorites, latency, player-count/mission sorting and password status. [T1-SRV] | Historical browsing is confirmed; current availability of old master-server infrastructure is outside this dossier. |
| Options / controls | Options script handles display mode/resolution/gamma and mouse sensitivity/inversion. [T1-OPT] | No modern color-vision palette, subtitle configuration, UI scale slider, or reduced-motion preset was verified. These are new Long Feud requirements, not retro authenticity claims. |
| HUD customization | Configurable HUD list includes clock, compass, weapon, crosshair/sniper preference, health, jetpack, chat, sensor, and logo. [T1-C] | Customization is part of the native design, but it does not make every later mod layout “stock.” |
| Pause / escape | Supporting menus exist; no evidence here establishes that a multiplayer escape menu pauses simulation. | Long Feud should explicitly keep network play live and label the state. |

## What Long Feud should take from this

These are design judgments, not historical claims:

1. **Preserve the field of movement.** Put equipment, communication, and match context at the edges. Terrain reading and target tracking need uninterrupted space near the center.
2. **Make health and energy separate at a glance.** Explosive jumps exchange survivability for momentum. The player must see the cost while deciding whether to jet, ski, shield, or heal.
3. **Improve consumable visibility deliberately.** A player should not need an inventory screen to learn whether a grenade, mine, beacon, or medkit is available. Keep their counts compact and separate from selected-weapon ammo.
4. **Turn flag messages into a state model.** Keep pickup/capture/return announcements, add persistent team flag states and a carrier instruction, and dismiss stale instructions immediately when possession changes.
5. **Retain loadout speed.** Saved favorites, a visible pending choice, and a short station interaction fit the user's intended fast resupply flow. The detailed inventory editor belongs outside the movement loop.
6. **Treat tactical information as earned information.** Friendly identifiers, detected enemies, designated targets, and objective positions need separate visibility rules. An interface should not accidentally become an omniscient sensor.
7. **Use symbols and words alongside color.** The old red/green conventions convey little to some players and are fragile against grass, snow, effects, and damage tint. State names, icon shapes, contrast backplates, scale, and remapping should carry meaning too.
8. **Keep configuration bounded.** Offer sensible scale, opacity, reticle, communication, and motion options before a free-form editor. Essential flag and life-state information must remain recoverable after customization.

## Primary-source ledger and reproduction notes

All URLs were inspected or downloaded on 2026-12-01. Code links pin the exact tree above. Function/class names identify the evidence to inspect; line numbers may differ in mirrors. The manual discussion is intentionally brief; functional detail comes from separately identified implementation artifacts. Neither retail assets nor source files are vendored with this dossier.

| ID | Primary artifact and exact inspected scope | Confidence / provenance |
|---|---|---|
| T1-M | [Dynamix/Sierra owner’s manual, pp.38–40 and HUD warning discussion](https://library.theexiled.pwnageservers.com/upload/Tribes/Lore/TribesManual.pdf); visual inspection PDF page 20 / printed38–39 | Original manual, archive host. Download 15,163,303 bytes; SHA-256 `6062b84030587dee447ec2b6c44964fcb46e74c1b851795f2a1d5d88dec7bdd4`. |
| T1-H | [HealthHud.cpp](https://github.com/AltimorTASDK/TribesRebirth/blob/1105fd0890c19c13f816b91e51b9cf0658ffc63c/program/code/HealthHud.cpp), `onRender` | Native remaining-health rendering. |
| T1-E | [FearGuiJetHud.cpp](https://github.com/AltimorTASDK/TribesRebirth/blob/1105fd0890c19c13f816b91e51b9cf0658ffc63c/program/code/FearGuiJetHud.cpp), `onRender` | Native energy rendering. |
| T1-W | [CurWeapHud.cpp](https://github.com/AltimorTASDK/TribesRebirth/blob/1105fd0890c19c13f816b91e51b9cf0658ffc63c/program/code/CurWeapHud.cpp), item filtering and ammo/icon drawing | Native equipment display. |
| T1-BI | [Base item.cs](https://github.com/kingtomato/tribes.base/blob/2dbdc23d286cf240e34cca76b6002d85498c375c/scripts.vol/item.cs), pack and miscellaneous `ItemData` blocks | Preserved base definitions; distinct source B. |
| T1-X | [fearGuiCrosshair.cpp](https://github.com/AltimorTASDK/TribesRebirth/blob/1105fd0890c19c13f816b91e51b9cf0658ffc63c/program/code/fearGuiCrosshair.cpp), `onRender`, `AcquireClosestTarget`, `renderTargets` | Native targeting; absence claims deliberately limited. |
| T1-S | [FearHudRadarPing.cpp](https://github.com/AltimorTASDK/TribesRebirth/blob/1105fd0890c19c13f816b91e51b9cf0658ffc63c/program/code/FearHudRadarPing.cpp) | Sensor indicator, despite “RadarPing” filename. |
| T1-P | [compasshud.cpp](https://github.com/AltimorTASDK/TribesRebirth/blob/1105fd0890c19c13f816b91e51b9cf0658ffc63c/program/code/compasshud.cpp) | Compass/waypoint presentation. |
| T1-T | [clockhud.cpp](https://github.com/AltimorTASDK/TribesRebirth/blob/1105fd0890c19c13f816b91e51b9cf0658ffc63c/program/code/clockhud.cpp), clock string formatting | Display, not all match-clock rules. |
| T1-Q | [FearGuiScoreList.cpp](https://github.com/AltimorTASDK/TribesRebirth/blob/1105fd0890c19c13f816b91e51b9cf0658ffc63c/program/code/FearGuiScoreList.cpp), sorting and row expansion | Server-driven scoreboard. |
| T1-CHAT | [FearGuiChatDisplay.cpp](https://github.com/AltimorTASDK/TribesRebirth/blob/1105fd0890c19c13f816b91e51b9cf0658ffc63c/program/code/FearGuiChatDisplay.cpp), message types/history/command acknowledgement | Native shared message area. |
| T1-VOICE | [FearGuiChatMenu.cpp](https://github.com/AltimorTASDK/TribesRebirth/blob/1105fd0890c19c13f816b91e51b9cf0658ffc63c/program/code/FearGuiChatMenu.cpp) | Hierarchical quick-message menu. |
| T1-G | [game.cs](https://github.com/AltimorTASDK/TribesRebirth/blob/1105fd0890c19c13f816b91e51b9cf0658ffc63c/program/exe/base/scripts/game.cs), `Client::onKilled`, spawn/observer/countdown paths | Pinned server behavior, not a visual screenshot. |
| T1-F | [objectives.cs](https://github.com/AltimorTASDK/TribesRebirth/blob/1105fd0890c19c13f816b91e51b9cf0658ffc63c/program/exe/base/scripts/objectives.cs), `Flag::getObjectiveString`, collision/return/waypoint functions | Flag state and messaging; roughly200 words of derived behavioral summary in event rows. |
| T1-I | [FearHudInvList.cpp](https://github.com/AltimorTASDK/TribesRebirth/blob/1105fd0890c19c13f816b91e51b9cf0658ffc63c/program/code/FearHudInvList.cpp), inventory count/favorites/buy controls | Inventory functionality; layout not reconstructed. |
| T1-ST | [station.cs](https://github.com/AltimorTASDK/TribesRebirth/blob/1105fd0890c19c13f816b91e51b9cf0658ffc63c/program/exe/base/scripts/station.cs), availability and interaction callbacks | Power/damage denial and GUI exit. |
| T1-CMD | [FearGuiTSCommander.cpp](https://github.com/AltimorTASDK/TribesRebirth/blob/1105fd0890c19c13f816b91e51b9cf0658ffc63c/program/code/FearGuiTSCommander.cpp), selection, zoom, command, sensor-range rendering | Strategic-map implementation. |
| T1-CL | [client.cs](https://github.com/AltimorTASDK/TribesRebirth/blob/1105fd0890c19c13f816b91e51b9cf0658ffc63c/program/exe/base/scripts/client.cs), team and mute commands | Client request API, not all moderation policy. |
| T1-C | [FearGuiHudList.cpp](https://github.com/AltimorTASDK/TribesRebirth/blob/1105fd0890c19c13f816b91e51b9cf0658ffc63c/program/code/FearGuiHudList.cpp), ten HUD entries and toggle handlers | Configurable component inventory. |
| T1-SRV | [fearGuiServerList.cpp](https://github.com/AltimorTASDK/TribesRebirth/blob/1105fd0890c19c13f816b91e51b9cf0658ffc63c/program/code/fearGuiServerList.cpp), favorite/ping/player/mission comparators | Historical browser capabilities. |
| T1-OPT | [Options.cs](https://github.com/AltimorTASDK/TribesRebirth/blob/1105fd0890c19c13f816b91e51b9cf0658ffc63c/program/exe/base/scripts/Options.cs), video and movement controls | Specific settings confirmed; modern accessibility features unverified. |

### Remaining checks before anyone calls a reproduction “stock accurate”

Run a known retail/base installation to confirm exact font/positions at several resolutions, input defaults, the appearance and duration of message classes, and behavior with objective/score views open. Capture separate evidence for damage tint, death presentation, and non-player control modes. This research is sufficient to make a new interface recommendation; it does not pretend that code inspection substitutes for every runtime observation.
