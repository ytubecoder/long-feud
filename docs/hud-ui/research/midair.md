# Midair: HUD and interface research

**Research date:** 2026-12-01. **Purpose:** a sourced reference for Long Feud's HUD recommendation, not a request to implement Midair's rules or copy its assets.

## 1. Edition boundary and evidence standard

The requested reference is **Midair (Archetype Studios, released 2018)**. Its Steam page now says development and multiplayer service have ended. It describes configurable armor, weapons and packs, energy shared by jets and energy weapons, and base infrastructure. Those are original-game facts, not proof of a particular HUD layout. [S1]

**Midair: Community Edition (MA:CE)** and **Midair 2 (Vector Z)** are a separate development lineage; the July 2023 patch explicitly finalizes the CE-to-Midair-2 rename. [S16] This dossier labels their later changes individually. In particular, center health/energy arcs and the minimap are documented as **May 2024 Midair 2 additions**; they must not be attributed to the 2018 release. [S6] The November 2026 patch substantially changed menus again, so the developer's May 2025 screenshots are dated illustrations rather than a claim about today's default interface. [S8, S11]

Evidence labels used below:

- **Observed:** pixels inspected in an authentic game capture. This establishes the captured state, not every default, option or transition.
- **Documented:** stated in a developer announcement or official store description; not independently exercised in a running client.
- **Unverified:** the examined material does not establish the behavior. This does not mean the feature is absent.
- **Recommendation:** this document's design judgment for Long Feud.

No game was installed or played during this research. Original captures are player-authored primary visual records on Steam; later screenshots are developer-published. Raw images and downloaded source text were kept outside the repository. No commercial game artwork is redistributed here.

## 2. Visual inspection ledger

All entries below were actually downloaded and visually inspected on 2026-12-01. These are static captures, so video timestamps are not applicable. Capture IDs and dimensions allow a reviewer to locate the same evidence. Steam upload dates are not assertions about exact executable versions.

| ID | Edition, date and context | Inspected resolution | Reliable observations | Limits |
| --- | --- | --- | --- | --- |
| O1 | Original Midair; 2018-06-17 Steam upload; death/respawn view in a CTF match. [S2] | 2560 × 1440 | Flag/carrier strip, carrier-death announcement, killfeed, assist/contribution feedback, chat, vote panel and respawn choices. | Exact build and player HUD configuration unknown. A death view cannot establish the normal alive layout. |
| O2 | Original; 2018-06-15 upload; end-of-match scoreboard, LCTF-Kryosis. [S3] | 1920 × 1080 | Team tables, match statistics, XP progress, map/mode votes, persistent chat and resources behind overlays. | End-screen state, not an unobstructed combat view. |
| O3 | Original; 2019-01-29 upload, “NUGG CITY”; third-person gameplay. [S4] | 1920 × 1080 | Bottom-left resources, right-side weapon slots/ammo, throwable key/count, pack-related labels, dropped-flag timers. | Post-launch original game, not launch-day proof; no build stamp. |
| O4 | Original; 2019-02-23 upload; first-person movement tutorial. [S5] | 1600 × 900 | HP/energy, crosshair, bottom-center speed, weapon/ammo, inventory-station reminder and tutorial text. | Tutorial state with one weapon; not the complete combat inventory. |
| O5 | Original; 2018-05-07 upload; rewards menu, visible build **1.0.0.9000**. [S14] | 1920 × 1080 | Top-level navigation, reward preview, player XP strip and chat. | Cosmetic menu only. |
| M1 | Midair 2; developer update 2025-05-31; offline CTF-DeltaOfTheDammed with scoreboard open. [S8, image “HUD – Your team is always left”] | 1600 × 873 | Relative-team strip, scoreboard, minimap and resource layout. | Development build; scoreboard obscures combat view. |
| M2 | Same update; Gameplay settings image. [S8] | 1600 × 896 | Crosshair, IFF-color, damage-number, radial-resource and minimap controls. | Visible settings only; behavior not tested. |
| M3 | Same update; Loadouts image. [S8] | 1600 × 897 | Five named-preset tabs, three weapon slots, separate throwable, weapon information and cosmetic selections. | Later menus changed; no station interaction shown. |

The original Steam marketing stills were also checked: they show environments/action without the HUD and were **not** used to infer interface features. [S1]

## 3. Original Midair: what the player sees

### 3.1 Combat and equipment inventory

| Element | Original-game evidence | Confidence and implication |
| --- | --- | --- |
| Health | Numeric value, medical-cross symbol and horizontal fill at lower left. O4 shows 200. [S5] | Observed; explicit value plus shape is stronger than color alone. This is a capture value, not a proposed Long Feud health budget. |
| Energy | Separate lower-left number, lightning icon and blue horizontal bar; O4 shows 150. [S5] | Observed; keeps propulsion distinct from health. |
| Speed | Small numeric readout at bottom center; O4 shows 126 without a visible unit label. [S5] | Observed; exact unit and filtering unverified. A number alone does not explain slope or momentum. |
| Crosshair | Thin central cross reticle in O4. [S5] | Observed; other shapes, hit-state animation and customization remain unverified for original Midair. |
| Held weapons | O3 displays three numbered rows with weapon silhouettes and paired ammo values; the selected row has a contrasting fill. [S4] | Observed configuration, not a universal three-slot class limit. |
| Ammunition | Weapon rows show values such as 50/250, 1/23 and 3/18. [S4] | Observed; exact reserve/magazine semantics and reload animation were not exercised. |
| Throwable | O3 shows a separate icon, **F** prompt and count of five, away from the weapon rows. [S4] | Observed. The visual establishes a separate consumable control; the exact item identity is not established by this image alone. |
| Pack/ability | O3 shows “Kinetic,” “Energy Regen” and “Ground Regen” beside the loadout. [S4] | Observed labels. Activation, cooldown, charge and passive/active meanings are unverified. |
| Mines, beacons, medkits | No complete original HUD state for these was inspected. | Unverified; do not fabricate original icons, counters or key assignments. |
| Damage taken / hits | A damaged health state is visible in O2; no clean damage-direction or hit-confirmation sequence was inspected. [S3] | Exact incoming-damage indicator, hit sound and damage-number design remain unverified. |
| Kills / assists | Upper-right named killfeed with weapon symbols; separate personal assist/contribution feedback. [S2, S3] | Observed separation between global history and local credit. Exact personal “you killed X” wording is unverified. |
| Death / spawn | O1 names a selected Sniper preset, gives a respawn delay and offers an emergency spawn without that loadout. [S2] | Observed. This historical flow is **not** Long Feud's requested station-only class-change rule. |

### 3.2 Objective, team and communication inventory

| Element | Original-game evidence | Confidence and implication |
| --- | --- | --- |
| Team scores / clock | Compact top-center pair of team scores around a match clock. [S2, S3] | Observed; does not consume the ground/route view. |
| Flag status | Carrier names, dropped-flag return timers and an at-base label are visible. [S3, S4] | Observed, persistent state survives independently of transient announcements. |
| Flag events | O1 contains an upper-center carrier-death announcement. [S2] | Observed. Exact pickup, capture, manual-return and blocked-capture messages were not captured. |
| Local flag possession | Quick-command text includes a player claiming possession. [S2] | This is **not** evidence for an automatic, persistent local “you have the enemy flag” indicator. That specific behavior is unverified. |
| Player / objective markers | Names/chevrons and world flag symbols are visible; O1 also shows small player bars and a cross at a fallen player. [S2–S4] | Observed; detection range, occlusion and off-screen policy unverified. |
| Radar / map | Original game describes sensors, but the inspected original frames do not show a tactical minimap. [S1–S5] | Do not infer that sensors equal a visible radar panel, or that no original map option existed. |
| Text chat | Lower-left panel combines player chat, server events and rendered quick commands. [S3] | Observed; captured key hints differ between players/screens. Do not prescribe them as global defaults. |
| Quick commands | VGS-style tokens and phrases for flag actions are visible in chat. [S3, S4] | Text output observed. Full command tree, audio and input sequence were not independently inspected. |
| Voice chat | No original microphone/transmission UI verified. | Distinguish spoken voice packs from live voice chat. |
| Scoreboard | O2 shows two team tables with player counts, score/ping, self highlight, and personal combat/objective statistics. [S3] | Observed; its score emphasis is broader than kills alone. |
| Results / voting | O2 includes XP progress and next-map/mode voting over the scene. [S3] | Observed. Voting, results and chat can coexist, creating a useful overlap stress case. |

### 3.3 Supporting GUI

O4 has a side-panel movement lesson and an inventory-station reminder. [S5] Keeping these outside the center helps preserve the route view. The original store confirms armor/weapon/pack customization, but no original station editor or selection-commit transition was inspected. Consequently, the precise menu layout, validation errors, save timing and station eligibility feedback are unknown. [S1]

O5 verifies top-level Play, Profile, Customize, Loot and Store navigation, with a settings icon and a reward preview. [S14] Original pause behavior, full settings inventory, remapping, HUD scaling, color-vision options and safe-area support are unverified. The dossier does not extrapolate later Midair 2 features back into these gaps.

## 4. Community Edition: a small, explicitly dated bridge

Two developer posts from the MA:CE period establish useful interaction details. The January 2022 update says choosing spectate or change-team closes the Escape menu, and describes end-match messaging and added damage-percentage statistics. The February 2022 update distinguishes separate Jump, Jet, Jump/Jet and Skate bindings and changes flag-capture audio. These are documented behaviors, not a visually reconstructed CE HUD. [S12, S13]

They support two design questions for Long Feud: does a completed menu action return control predictably, and does every binding shown in help reflect the actual input action? They do not establish original Midair's defaults or Long Feud's movement rules.

## 5. Midair 2: documented later evolution

| Date / source | Documented change or inspected state | Design value, without transferring its game rules |
| --- | --- | --- |
| July 2023, version 1.9.1.14989. [S16] | CE renamed to Midair 2; clearer Escape-menu actions, join prompt and results scaling fixes. Replay timeline remains when HUD is hidden. All packs except Energy temporarily removed. | Preserve edition-specific capabilities; the successor cannot stand in for the original pack/loadout system. |
| May 2024, version 1.10.16802. [S6] | Minimap includes players, detected enemies and objectives. Rotation, visibility, compass and zoom controls; separately bound expanded map. Independent central health/energy arcs. Spectator list and beacon count added. | Information visibility has a detection rule; center resources and map controls are optional. A marker should not reveal an enemy merely because a widget can draw it. |
| July 2024. [S7] | In-game HUD mover supports moving/resizing/removing widgets; dynamic crosshair customization. Loadouts persist. Flag grab speed moves from chat into the flag-taken event; dropped flag trails persist and a glow improves detection. | Put contextual facts beside their event. Improve the flag in the world as well as on the HUD. |
| May 2025 development screenshots. [S8] | See M1–M3. Loadout editor separates weapon slots, throwable and appearance; weapon description and characteristics are visible. | Explain kit choices before combat. An editor is not proof that a selection has already equipped the player. |
| October 2025 release to Playtest. [S9] | Team strip and scoreboard consistently place the local team left, with explicit local/enemy labels, capture-progress bars and revised flag/carrier indicators. IFF colors extend to map structures/effects. Reload becomes a time-based bar; additional speedometer options; motion blur defaults off. | Team identity should remain consistent across scene, scoreboard and events; reload feedback should represent readiness rather than decoration. |
| February 2026. [S10] | Resource arc numbers round to integers; objective instructions appear during map loading; HUD initialization, chat styling, loadout preview and match-history fixes. | Loading can teach the objective. Fresh installs and settings migrations are HUD states requiring validation. |
| August 2026. [S15] | New CTF results include per-round and weapon statistics plus next-map vote. Replay fixes address stale flag markers, followed-player team colors and ammo after seeking. Voice activity should mean transmission. | Replays/spectators need the same trustworthy state model as live play; an activity light must indicate what it claims. |
| November 2026, published 2026-11-30 UTC. [S11] | Menus/loadout layout rebuilt; HUD editor gains live preview. Chat layering/size, crosshair preview, final-score/countdown and speaking-indicator fixes. Nonfunctional ability triangle hidden. Voice receive is off for new players. | Remove meaningless indicators; distinguish voice reception from microphone mute. Latest menu appearance differs from the 2025 illustrations. |

### What remains unverified in the successor

No observed gameplay sequence establishes exact Midair 2 personal kill wording, damage-direction shape, all flag transitions or a blocked-capture message. M2 visibly exposes a damage-number toggle but does not establish its in-combat presentation. [S8]

November notes acknowledge that in-match controller prompts still use Xbox defaults and that Game Tips cannot be moved by the HUD editor; its controller prompt is also incomplete. Those limitations prevent treating “controller support” as proof that every HUD/help path is finished. [S11] No broad accessibility certification is claimed here.

The newer sources do not prove that the original armor/station/vehicle ecosystem survives unchanged; the July 2023 temporary pack restriction is explicit evidence against assuming simple continuity. [S16] Long Feud's heavier armor, station service, extra weapons, packs, medkits, mines and beacons need their own explicit UI contracts.

## 6. Strengths, failure modes and transferable lessons

This section is **analysis and recommendation**, not a claim about a measured usability study.

### Strengths worth retaining

**Separate persistent state from events.** A clock, score and flag status remain useful after the pickup announcement has vanished. Long Feud should give both flags a persistent state, plus a persistent local-carrier chip that says what the player must do next. Kill confirmations, match history and team communication should have different locations and priorities.

**Use more than a colored bar.** Resource icons, labels/numbers and fill levels can reinforce each other. Keep health and jet energy distinct; a shield should be identified explicitly rather than silently taking over the health or jet gauge. Weapon identity, ammunition and reload readiness answer separate questions and should remain separately legible.

**Let world presentation carry movement information.** A numeric speed display is useful for route practice but does not supply the horizon, terrain shading, near-ground detail, sound or parallax needed to feel speed. UI work must preserve the lower-center route and landing view and complement the Cross Relay Valley terrain/art upgrade.

**Make objective contribution visible.** Captures, returns and support can appear in results and concise personal feedback without turning the live HUD into a permanent statistics table. A carrier kill can be acknowledged distinctly from an ordinary kill, with restrained frequency and wording.

### Failure modes to avoid

**Information can exist but still be hard to read.** Transparent text over varied terrain, far-corner resources and simultaneous voting/chat/results are evident layout stress cases. Long Feud needs controlled backplates/text contrast, readable minimum size and predictable overlay stacking. This is a visual assessment, not a claim that every Midair player experienced a problem.

**Customization does not excuse an unclear default.** Ship one readable arrangement first. Offer scale, opacity, crosshair and a small number of layout choices before an unrestricted editor. Reset should restore a visible, useful layout; imported or old settings must not place essential widgets off-screen.

**The most damaging errors are semantic.** A correct-looking score that lags a capture, ammo from the wrong replay moment, friend colors from the wrong spectator team or an inactive ability indicator can mislead action. Treat these as state/ownership failures, not cosmetic polish. Historical successor fixes are useful regression scenarios, not evidence those bugs remain today. [S11, S15]

### Concrete Long Feud handoff

1. **Equipped versus queued:** show the kit in hand in the combat HUD; show a separately named saved/queued station preset. Applying it needs a visible success result or a specific unavailable/damaged/unpowered/invalid-loadout reason. Changing a selection alone must not imply a class change.
2. **Objective state:** specify both flags' home/carried/dropped/returning states, the local-carrier condition and the reason a capture cannot complete. Own-team labels and icons must agree across HUD, scene markers, scoreboard and messages.
3. **Event channels:** use one personal-confirmation area, one global killfeed, one objective-alert area and one chat/quick-command panel. Define priority, maximum rows, lifetime and duplicate suppression; never rely on chat alone to explain flag possession.
4. **Movement and combat:** keep health, energy, held weapon/ammo and separately bound consumables legible during a fast route. Make detailed speed optional, preserve terrain visibility and avoid a camera effect that hides slope information.
5. **Input and modes:** show actual bindings; distinguish gameplay, typing, station/menu, dead and spectator control states. Finishing an action must release or retain input focus intentionally.
6. **Acceptance scenes:** validate alive-to-dead-to-respawn; capture during a scoreboard transition; chat while Escape is open; a damaged station with a queued heavy preset; an empty consumable slot; small viewport/large text; spectator team switch; and replay seek if replays are ever implemented.

## 7. Source register

All sources accessed 2026-12-01. URLs identify the specific primary artifact wherever possible. Steam announcement dates can differ by one calendar day between local rendering and UTC publication; date distinctions above use the official Steam news API timestamps where necessary.

- **S1 — Original official store:** [Midair, app 439370](https://store.steampowered.com/app/439370/Midair/). Release, original product scope and current retirement notice. Marketing screenshots are not HUD evidence.
- **S2 — Original primary capture O1:** [Steam screenshot 1415029758](https://steamcommunity.com/sharedfiles/filedetails/?id=1415029758), uploaded 2018-06-17; [full image](https://images.steamusercontent.com/ugc/930438652703034025/DA18E7BF4532C257403E1E42CEB40060B3200DC3/).
- **S3 — Original primary capture O2:** [Steam screenshot 1413074788](https://steamcommunity.com/sharedfiles/filedetails/?id=1413074788), uploaded 2018-06-15; [full image](https://images.steamusercontent.com/ugc/918053547145739126/F17D12D3281ECFADBC0F54129138674C2AC05D03/).
- **S4 — Original primary capture O3:** [Steam screenshot 1639401057](https://steamcommunity.com/sharedfiles/filedetails/?id=1639401057), uploaded 2019-01-29; [full image](https://images.steamusercontent.com/ugc/951851239534140090/0E6E5EB8DB4E5E356D51565CA8FC4B86BE9F8E37/).
- **S5 — Original primary capture O4:** [Steam screenshot 1664145278](https://steamcommunity.com/sharedfiles/filedetails/?id=1664145278), uploaded 2019-02-23; [full image](https://images.steamusercontent.com/ugc/961986516652431363/4E3FF50570816459FCE075542C537908DB961BD9/).
- **S6 — Midair 2 official patch:** [Minimap and More! Update, version 1.10.16802](https://steamcommunity.com/games/1469060/announcements/detail/4175477072241793963), 2024-05-09 announcement / 2024-05-10 UTC publication.
- **S7 — Midair 2 official patch:** [Ground Control, Custom Lobbies, HUD and More!](https://steamcommunity.com/games/1469060/announcements/detail/4228398800914653770), 2024-07-01.
- **S8 — Midair 2 developer post and original screenshots:** [Development Update](https://www.patreon.com/Midair2/posts/midair-2-update-130320064), 2025-05-31. Images headed Settings, Loadouts and HUD – Your team is always left were inspected, not inferred from captions alone.
- **S9 — Midair 2 official patch:** [Playtest Major Patch – October 2025](https://steamcommunity.com/games/1469060/announcements/detail/499462068471073661), 2025-10-25.
- **S10 — Midair 2 official patch:** [Playtest Patch – February 2026](https://steamcommunity.com/games/1469060/announcements/detail/542255780765631156), 2026-02-07 announcement / 2026-02-08 UTC publication.
- **S11 — Midair 2 official patch:** [November 2026](https://steamcommunity.com/games/1231210/announcements/detail/690901203842762560), published 2026-11-30 UTC; also available in the [official news archive](https://steamcommunity.com/app/1231210/allnews/). Newest patch checked for this research; documented changes were not independently play-tested.
- **S12 — Community Edition official patch:** [1.9.1.12956](https://steamcommunity.com/games/1231210/announcements/detail/4512045769228023876), published 2022-01-31 UTC. The Steam app's present name is Midair 2; the historical edition must be retained when citing this post.
- **S13 — Community Edition official patch:** [1.9.1.12997](https://steamcommunity.com/games/1231210/announcements/detail/6046648624008853063), 2022-02-13 UTC.
- **S14 — Original primary capture O5:** [Steam screenshot 1380632603](https://steamcommunity.com/sharedfiles/filedetails/?id=1380632603), uploaded 2018-05-07; [full image](https://images.steamusercontent.com/ugc/931560693910933637/E2579DC1317CF4A31C98090B35798E4EEB660D52/).
- **S15 — Midair 2 official patch:** [August 2026](https://steamcommunity.com/games/1231210/announcements/detail/668374324099417689), published 2026-08-25 UTC.

- **S16 — Midair 2 rename/update:** [Patch Notes – 1.9.1.14989](https://steamcommunity.com/games/1231210/announcements/detail/3641773965999839589), 2023-07-23. Explicit CE-to-Midair-2 rename, UI/replay changes and temporary Energy-only pack restriction.

**Retrieval note:** some Steam screenshot/announcement pages did not render in the research search parser. Their public HTML, images and official [Steam news API](https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid=1469060&count=100&maxlength=0) were retrieved directly to inspect the content and resolve announcement permalinks. This was public-source research, not use of a signed-in Steam account.
