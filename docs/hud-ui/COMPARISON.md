# Cross-game HUD comparison and Long Feud decisions

**Research synthesis: 1 December 2026.** This comparison supports [HUD_AND_UI_SPEC](../HUD_AND_UI_SPEC.md); it does not change gameplay rules or implementation scope. The recommendation is **objectives above, survival/equipment below, and a clear view of the next slope**.

## How to read the evidence

Source IDs in each cell resolve through these dossiers and their primary-source ledgers: [Tribes 1](research/tribes-1.md#primary-source-ledger-and-reproduction-notes), [Vengeance](research/tribes-vengeance.md#source-ledger), [Rivals](research/tribes-3-rivals.md#source-ledger-and-inspected-locations), and [Midair](research/midair.md#7-source-register). “Unverified” means this evidence did not establish the behavior, not that the game lacks it.

| Reference | Edition / observation boundary |
|---|---|
| Tribes 1 | Original manual plus pinned preserved engine/base scripts. Modern custom HUDs are not stock evidence; exact retail parity is unverified. |
| Vengeance | 2004 manual plus pinned preserved UnrealScript. Campaign and multiplayer differ. A declared component is not proof it appears in the default HUD. |
| Rivals | Official gallery/footage includes different v0.1.x playtests; developer notes cover dated changes through June 2024. These do not establish the current installed layout. |
| Original Midair | Inspected player captures uploaded 2018–2019; most executable versions/settings unknown. A tutorial or death screenshot proves that state only. |
| MA:CE / Midair 2 | Separate successor evidence, labelled below. May 2025 developer screenshots predate the November 2026 menu revision. |

## Comparative matrix

The final column records **Long Feud's chosen pattern**, not another historical claim. Implement each surface only when its underlying feature exists.

| Decision area | Tribes 1 | Vengeance | Rivals | Original Midair | Long Feud choice and reason |
|---|---|---|---|---|---|
| **Health / energy** | Distinct bars. T1-H, T1-E. | Distinct resources; healing-in-progress treatment. TV-HP, TV-EN. | HP and energy occupy different bottom regions. G0, G4. | Resource pair lower-left. S5. | Group labelled HP/max and ENERGY lower-left. Compare survival and propulsion quickly; indicate medkit progress without crediting undelivered healing. |
| **Movement / speed** | Default numeric speedometer unverified. T1-C. | Default numeric speedometer unverified. TV-CORE, TV-CHAR. | Speed instruments, ski label; adjustable motion effects. V, P3, P4. | Small speed readout; unit unverified. S5. | One supplementary speed value and actual movement state. Terrain shading, near-ground detail and sound must communicate gradient and motion. |
| **Weapons / ammo** | Item-filtered equipment strip with ammo. T1-W. | Selected weapon, ammo and refire feedback. TV-W. | Several ammo formats; reload prompt observed. G5, G6, C2. | Numbered weapon rows and paired values. S4. | Emphasize selected item; retain occupied slots. Follow actual weapon resources: the current disc has ammo/readiness, no invented magazine or reload. |
| **Utilities / pack** | Miscellaneous consumables do not opt into weapon bar. T1-BI. | Grenade count; ready/active/recharging pack. TV-GREN, TV-PACK. | Separate grenade and ability tiles. G0, G7. | Separate throwable; pack labels, transitions unverified. S4. | Separate utilities from held slots; retain EMPTY for equipped zero-count utilities. Show one pack's real state and shared-energy use, without adding a shield battery. |
| **Hits / damage / kills** | Shared obituaries; dedicated personal toast unverified. T1-G. | Separate hit feedback, directional damage, death entries and personal messages. TV-RET, TV-DMG, TV-DEATH, TV-STAT. | Personal kill confirmation plus feed and other effects. G3, C2. | Killfeed and personal contribution feedback. S2, S3. | Separate accepted hit, local result, global feed and damage bearing. Practice targets say “Target destroyed”; a player kill needs authoritative attribution. |
| **Flag information** | Event messages, delivery waypoint, objective ownership text. T1-F. | Carryable icon and capture-blocked explanation. TV-CARRYHUD, TV-CAPMSG. | Score-area state, carrier markers, possession banners. G0–G2, C1. | Carrier/home/drop-return information. S3, S4. | Persistent local carrier instruction plus both flag states when CTF exists. Short announcements introduce transitions; they never replace durable state. |
| **Score / time** | Clock plus server-driven score view. T1-T, T1-Q. | Team score header/countdown; separate personal points. TV-SHELL, TV-CLOCK, TV-POINTS. | Top-center score/clock; separate standoff timer. G1, G8. | Compact top-center score/clock. S2, S3. | Top-center match context. Solo uses labelled RUN TIME; future multiplayer uses authoritative phase/time/score. No invented standoff, overtime or scoring system. |
| **Chat / quick commands** | Shared message area and command menu. T1-CHAT, T1-VOICE. | Team/all entry and hierarchical quick chat. TV-CHAT, TV-QUICK. | VGS variants and voice activity documented; typed editor unverified. P7, P9. | Chat and quick-command output observed; microphone UI unverified. S3, S4. | Keep chat/quick commands separate from combat/objective priority. Show actual channel/bindings and explicit focus; gate voice indicators on real transmission data. |
| **Loadout / station** | Favorites and station availability handling. T1-I, T1-ST. | Detailed editor plus quick saved-loadout menu. TV-INV, TV-LOAD. | Station refills/applies loadout documented; full flow unverified. P0. | Station reminder; complete editor transition unverified. S1, S5. | Distinguish EQUIPPED from NEXT AT STATION. During an ongoing attempt, only the station transaction applies a class/refit; display progress and one actionable refusal. |
| **Tactical information** | Compass, sensor state and command map. T1-P, T1-S, T1-CMD. | Radar, world markers, command/objective view. TV-RAD, TV-MAP. | Minimap/offline state and clamped objectives. G4, P6. | World markers verified; original minimap unverified. S2–S5. | No mandatory first-pass minimap. Use objective bearing/distance; later map and enemy markers require authorized sensor/visibility data. |
| **Death / roster / menus** | Spawn/observer states and score lists. T1-G, T1-Q. | Distinct respawn/spectator and SP/MP escape flows. TV-RESPAWN, TV-SPEC, TV-ESCSP, TV-ESCMP. | Pending armor/end-match tabs documented; spectator flow unverified. P4, P6. | Respawn choice and results/roster observed. S2, S3. | Explicit failure, death, respawn, observer and result states. Solo pauses; online menus identify continued play. Never import another game's spawn/class rules. |
| **Customization / accessibility** | Native HUD toggles; modern accessibility coverage unverified. T1-C. | Remapping/team-marker color option; broad coverage unverified. TV-OPTIONS. | Motion, reticle, audio and VGS settings documented. H, P3, P7–P10. | Complete original settings inventory unverified. S14. | Ship a readable default, scale/text/safe-area, semantic color/shape, captions and motion controls. Defer unrestricted HUD dragging; preserve recoverable essential information. |

## Successor Midair evidence: useful, but separately attributed

Midair 2 adds another perspective: May 2024 notes document minimap controls and optional central resource arcs; July 2024 introduces HUD moving/resizing. October 2025 strengthens consistent local-team placement. August 2026 fixes stale replay/spectator information, while November 2026 revises menus and HUD preview again. These are successor changes, not original Midair features. [Midair dossier: S6, S7, S9, S11, S15](research/midair.md#5-midair-2-documented-later-evolution)

Our response is selective: keep team meaning consistent, validate observed-player ownership, provide safe settings reset, and test stale data.

## Why this combination fits Long Feud

**Keep decisions near their evidence.** Health, energy, equipment and recovery tell the player whether another disc jump, shot, jet burst or heal is possible. Their values come from gameplay; visual references never set class capacities or balance.

**Make persistent truth survive lost events.** A pickup banner can vanish; carrying a flag cannot become invisible with it. Snapshot-driven possession, equipped items and match state remain separate from short-lived event queues. This also avoids replaying stale celebration after reconnecting.

**Build the current exercise honestly.** Existing HP, disc ammunition, medkit, targets, flag and run clock support the first increment. Roster, chat, kills, dual-flag logic and match countdown wait for their services. The review mockup's future-match fixtures are not current game capabilities.

**Validate combinations, not isolated widgets.** Review low resources while skiing, healing interrupted by damage, flag pickup during combat feedback, empty ammunition, queued versus applied refits, typing after held fire, and readable overlays against bright terrain. [Specification and acceptance](../HUD_AND_UI_SPEC.md#13-acceptance-and-delivery) and [event catalog](EVENT_CATALOG.md) own the exact priorities, budgets and copy.

## Methodological limit

No historical client was installed for this research. Original manuals, primary captures, dated developer statements and inspected code provide complementary evidence, not equal proof of runtime behavior. Still images cannot establish duration, input focus or every transition; source inspection cannot certify stock visuals. The dossiers preserve those gaps. Long Feud's chosen usability patterns are design judgments to validate in its own running game.
