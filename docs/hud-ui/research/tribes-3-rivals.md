# Tribes 3: Rivals — HUD and interface reference

**Research date:** 1 December 2026. **Purpose:** historical interface evidence and design input for Long Feud; no gameplay implementation is specified by this research alone.

## Scope and evidence limits

The developer's Steam gallery contains several visibly different **v0.1.x playtest builds**, even though it remains on the store page. The official skiing clip also shows a v0.1.10.0 footer. Treat these as dated visual references, not a screenshot specification for the latest installed client. Official patch notes provide a separate chronology through the June 2024 Moonrise update. No installed Rivals client was tested. [S, V, G0–G8, P0, P2–P11]

**High confidence** below means directly visible in an identified primary image/video or explicitly documented in dated developer notes. **Partial** means the element is established but its complete interaction is not. **Unverified** means this evidence set cannot establish it; that does not establish absence. Exact numerical balance, default bindings and available loadouts changed during development.

The official store republishes community-captured gameplay with credit. Its images are first-hand visual evidence selected by the developer, but individual player settings may differ. Research media was inspected outside the repository; this document links it instead of copying commercial game assets. [S]

## On-screen inventory

| Element | Confirmed historical presentation | Evidence / confidence |
|---|---|---|
| Health | Bottom left: current/maximum HP, segmented horizontal bar, player name and class-style icon. Different captures show different maximum HP. | G0, G2, G4; high |
| Temporary shielding | A January playtest update added temporary shields to the health bar. Their exact segmentation and active/inactive transitions were not visually captured here. | P4; high existence, partial rendering |
| Energy | Bottom center: a segmented bar, lightning symbol and numerical value. Depleted energy becomes warm colored in inspected frames. | G3, G4, G8; high |
| Ski state | Explicit engaged/disengaged text beneath energy. The tutorial demonstrates the label changing during a downhill run; a later playtest setting can hide it. | V at 00:00 and 00:05; P4; high |
| Speed | Matching numerical readouts on both sides, sometimes accompanied by tall curved scales. These are speed instruments, not slope or gradient instruments. | V at 00:05; G6, G8; high |
| Speed sensation | Developer notes introduced speed-sensitive FOV, surface camera motion and camera particles; the first two were adjustable. | P3; high documented behavior |
| Weapon selection | Lower-right vertical silhouettes, ammunition and binding prompts; selected weapon is brighter. Several captures include a separately bound repair tool beneath ordinary weapons. | G0, G2, G6; high |
| Ammunition | Some weapons show a single ammunition number; others a magazine/reserve pair. Some weapon models also display a count. Do not infer one universal ammo model from these frames. | G5, G6; high |
| Reload | A near-center reload key prompt is visible in the store combat clip after firing. | C2 at 00:06; high |
| Grenades | Bottom-center grenade tile with symbol, remaining count and key prompt, adjacent to the pack tile. | V; G0, G7; high |
| Ability / pack | Adjacent tile shows an ability symbol or a numerical cooldown. Active, blocked and unavailable states require additional captures to describe precisely. | G0, G1, G4, G7; high for tile/cooldown, partial transitions |
| Crosshair | Weapon-dependent shapes: an open bracket form, compact dot and a ladder-like launcher reticle appear in different captures. | G0, G4, G8; high |
| Hit feedback | Floating damage values and a red X around the aiming point appear in a kill capture. Directional-looking red screen feedback also appears, but one still cannot establish its bearing calculation. | G3, G4, G5; high visible effects, partial semantics |
| Damage / low health | Strong red screen-edge tint is visible with low HP. A still cannot establish whether it persists, fades after a hit, or combines both conditions. | G0, G2; high appearance, partial trigger |
| Status effects | January notes add energy-drain and ability-lockout feedback. April notes announce a chaff effect that suppresses HUD elements; the exact affected elements and recovery presentation were not captured. | P2, P8; high documented/announced feature, partial rendering |
| Personal elimination | A lower-center confirmation names the defeated player. A separate ordinal kill banner and accolade emblem can also appear higher on screen. | G3; C2 at 00:06; high |
| Kill feed | Top right: colored player names separated by weapon/event icons. A January update added direct-hit kill feedback; later notes fix incorrect weapon icons. | G3; P2, P8; high |
| Match score / time | Top-center team score treatment with a central clock. Some older captures emphasize segmented score bars; newer gallery frames also show explicit score numbers. | G0, G2, G8; high |
| Standoff | A separate labeled timer/bar appears under the score area when both flags are carried. It is not the round timer. | G1, G2, G8; high visible state; full rule set out of scope |
| Network diagnostics | Optional-looking small ping/loss/FPS text appears at the upper left in some captures. This proves display availability, not its default setting or configuration menu. | G1, G6, G8; partial |

### Flags: transient events and durable state

Rivals supplies several layers of flag information. These layers are useful design references, but their duplication should be evaluated separately from their usefulness.

| Situation | Observed or documented UI | Evidence / confidence |
|---|---|---|
| Flag at base / taken / dropped | Score-area flag icon/state changes; dropped and taken labels are visible in the gallery. | G0, G1, G7; high |
| Identified carrier | Some builds show carrier names under the score. Friendly carrier has an escort marker; enemy carrier has an attack instruction, name and health display. | G2, G4; P5; high |
| Local player picks up enemy flag | A large upper banner explicitly announces possession, accompanied by a smaller lower reminder. The montage is too short to measure the reminder's full lifetime. | C1 at 00:07; high visible state, partial lifetime |
| Pickup / drop event | Named pickup and drop events share the upper-right feed with combat events. | G0, G7; high |
| Dropped friendly flag | A world-space return marker gives direction and distance. | G0, G5; high |
| Enemy flag / carrier approach | World markers distinguish the enemy objective and its carrier. Distances are rendered beneath relevant markers. | G6, G7; high |
| Flag return | An upper banner announces the friendly flag's return in the combat clip; January notes also mention return events in the feed. | C2 at 00:00–00:03; P2; high |
| Capture completed | The score and flag mechanics are established, but this sample does not clearly capture the complete scoring notification sequence. Do not invent an exact banner, sound or duration. | Unverified sequence |
| Capture blocked because home flag is away | Both-flags-away presentation is visible. Exact stand-contact rejection wording and timing are not established. | G2; partial |
| Off-screen objective | Release notes add screen-edge clamping for flag icons, enabled by default in that release. | P6; high |

The word **KILL** over an enemy carrier is an action instruction in G1/G2, not proof that the player just killed someone. Personal kill confirmation is a different element in G3. This distinction matters when deriving an event model from screenshots.

### Team awareness and map information

The upper-left minimap shows team-colored symbols and a local-player direction marker. World-space teammate/enemy markers use colored shapes; some nearby players also have names and health bars. A damaged-radar example explicitly labels its map as offline. These captures establish the displays, not universal visibility through terrain or the exact detection rules. [G0, G2, G4, G6]

Release notes address minimap player markers, carrier markers after respawn, team coloring and boundary clamping. Later notes correct clamped-arrow orientation. Those are useful edge cases: a marker can be present yet still mislead through wrong ownership, stale position or wrong off-screen bearing. [P6, P8]

The researched material does **not** establish a full-screen tactical-map interface, map zoom controls, map filters or a commander view. A compact minimap should not be treated as evidence for any of those features.

## Communication and supporting screens

| Interface | Confirmed historical behavior | What remains unverified |
|---|---|---|
| VGS / quick commands | VGS text appears in the upper-right event stream. February notes document a radial menu, a legacy menu, then rebindable legacy keys. March notes add VGS message suppression and correct muted-player leakage. [G8, P7, P9] | Complete command tree, per-command cooldowns and flood-control policy. |
| Voice | March notes add team voice activity above the health area and distinguish idle/transmitting speaker states. First-run voice/language/region choices are documented. [P7] | Full mixer, party/team switching layout and exact first-run defaults in a current client. |
| Typed chat | The evidence proves a text event/communication stream, but the observed VGS messages do not prove the typed-chat editor. | Entry keys, team/all channels, persistence, history, text limits and focus rules. |
| Scoreboard | Historical notes establish score ordering, personal-row highlight, current perk, flag holder/returns and disconnected-player indicator. [P0, P2, P5, P6, P7] | Complete final column set, current shortcut, navigation and mouse capture. |
| Class / loadout selector | The in-match selector gains team class counts; release loadout names include class and perk. The official guide describes class-dependent customization. [P6, P7, H] | Complete current selector layout, preset slots, confirmation/cancel flow and application timing. |
| Inventory station | December notes put stations in spawn rooms and say they refresh health/energy/ammunition and apply loadouts. A class-change binding and recall refresh are also documented. [P0] | Current station panel, range, interaction duration, damage/power model and later lifecycle. Do not import Tribes 1 station rules by analogy. |
| Death / respawn | January notes refer to respawn UI displaying the pending armor class and fix that display. [P4] | Killer card, damage breakdown, exact countdown, death camera and current respawn-selection flow. |
| Spectator | No spectator screen was captured or explicitly documented in the inspected primary material. | Camera controls, observed-player vitals, target cycling, free camera and replay features. |
| End of match | Release notes identify separate summary and scoreboard tabs; April notes include an end-of-match accolade and reward presentation. [P6, P8] | Full result composition, voting/rematch flow and final statistical hierarchy. |
| Lobby / matchmaking | Early notes introduce a social tab; March notes mention a game-mode card with party-size information. April notes add a new-item indicator on the customization tab. [P0, P7, P8] | Complete current main-menu navigation and queue-state overlays. |
| Pause / settings | Dated notes and guide establish settings for motion, reticle, language, audio and binding behavior. [P3, P4, P8, P9, H] | Complete pause layout, whether any single-player mode pauses simulation, HUD profile import/export. |

### Customization and accessibility: confirmed versus assumed

- The official guide explicitly offers reticle-color changes and volume adjustment. This is evidence for those controls, not a claim of a complete color-vision accessibility system. [H]
- Historical notes document hiding the ski-state label, hiding crosshairs, a separate environmental-audio volume control, language selection, and VGS suppression/rebinding. [P4, P7, P8, P9]
- Motion comfort has a concrete precedent: speed FOV and surface camera motion are adjustable; June notes reduce weapon flinch/camera shake. [P3, P10]
- Screenshot proportions inspected here are 16:9; no ultrawide client was tested. General HUD anchor and resolution bugs in patch history do not prove robust ultrawide support. Font scale, safe-area sliders, independent HUD scaling, color presets, subtitle coverage and screen-reader support remain unverified. [P8, P11]

## Lessons for Long Feud — recommendations, not Rivals facts

### Keep local survival and movement readable together

Rivals gives HP, energy and weapons stable screen regions. Long Feud should retain those stable anchors while bringing HP and energy close enough to compare without a large gaze shift. Explosive jumping makes the relationship consequential: the player must judge both launch energy and the health price. Use distinct symbols and labels, not color alone. Current/max values also explain class changes better than a visually full but unlabeled bar.

Ski engagement deserves an unambiguous indicator, particularly because Long Feud deliberately changes grounded control when skiing is released. That indicator should report actual state; pressing the key while airborne is not necessarily the same as ground contact. The exact state model belongs in the central specification.

### Let the landscape communicate speed

Duplicated speed numbers and large side scales do not solve an unreadable downhill gradient. Treat speed digits as supplementary information. Terrain edges, shadows, surface detail and nearby scale references must carry the primary motion signal. Offer restrained FOV, particles and wind as independent adjustable effects; avoid requiring blur or camera shake to feel fast. Rivals' configurable motion effects are a useful precedent, not a mandate to reproduce its presentation.

### Separate durable objective state from event celebrations

A player carrying the flag needs a persistent reminder and a clear destination. A short pickup banner can introduce that state, but repeated banners must not hide the next landing surface. Display both teams' flag state beside score/time; expose home/away/dropped/carrier as explicit states. Include a specific capture-blocked explanation in Long Feud even though its exact Rivals counterpart was not established here.

Rivals combines kills, flag changes and VGS in a single feed. For Long Feud, give objectives their own priority channel and keep chat below combat priority. Aggregate repetitive combat text, replace stale objective notifications with newer state, and never let a kill streak delay a flag-return message.

### Explain equipment and base-service failures

A map labeled offline is more useful than a silently empty map. The same principle applies to unpowered stations, empty ammunition, a disabled shield or an unavailable pack: distinguish cause from effect. Show a reason near the relevant control, with one restrained alert when the state changes. Do not assume that a cosmetic gray icon teaches the rule.

Station-based loadout application should preserve the user's prepared choice and show when it becomes active. Team class counts are useful context, but should not force a player through a multi-step menu on every visit. Exact application rules should follow Long Feud's station specification.

### Make optional feedback optional

Floating damage, a hit X, kill confirmation, ordinal kill banner and medal can all appear around one combat event. Preserve decisive confirmation while limiting simultaneous animation near the reticle. Reserve the central view for aim and terrain; offer independent controls for damage numbers, medals, motion effects and ambient audio. Keep HP, energy and flag state available regardless of decorative feedback settings.

## Source ledger and inspected locations

All links were accessed on **1 December 2026**. Gallery numbers below use the developer store's zero-based image order. Footer versions are transcribed where legible, not inferred from the page's access date. Patch summaries above are limited to relevant interface facts; they are not a reproduction of the notes.

### Primary visual evidence

| ID | Source and inspected location | Provenance / date limit |
|---|---|---|
| S | [Official Steam store](https://store.steampowered.com/app/2687970/TRIBES_3_Rivals/) | Prophecy Games store; credits gameplay contributors. The page's current availability does not date individual media. |
| H | [Official How to Play](https://www.tribes3rivals.com/how-to-play), class/loadout, accessibility and VGS sections | Undated early-access-facing FAQ; some content can lag patches. |
| V | [Official skiing clip](https://cdn.prod.website-files.com/63ffa34766d4bb6cb38fb37e/65d900a43ac4775854bbfd47_HowToSki-transcode.mp4), 00:00 and 00:05 of 7.77 s | Embedded on H; visible v0.1.10.0 footer; 1280×720. |
| G0 | [Gallery 0](https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/2687970/ss_176d95990e0294929439c3c883f87e8229c9115b.1920x1080.jpg): full frame, especially HP, return marker and feed | Visible v0.1.9.2 footer. |
| G1 | [Gallery 1](https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/2687970/ss_7fbda6f4338e1527066b71b358e36a3aa069ab11.1920x1080.jpg): score/standoff area and enemy carrier | Visible v0.1.4.1 footer. |
| G2 | [Gallery 2](https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/2687970/ss_f7e88442f18ef588ee55a5a3779edb31df74a197.1920x1080.jpg): carrier, team nameplates, weapon list | Visible v0.1.10.0 footer. |
| G3 | [Gallery 3](https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/2687970/ss_5d48c67e4f78e429b7603b93a2d6192a63e62e43.1920x1080.jpg): hit/kill feedback and depleted energy | Exact build unreadable; historical promotional capture. |
| G4 | [Gallery 4](https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/2687970/ss_e7b7091d57d83006987eb9c0e53aa49dc7339051.1920x1080.jpg): radar-offline, escort, directional-looking red effect | Visible v0.1.9.2 footer. |
| G5 | [Gallery 5](https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/2687970/ss_de6967a473d8704ab164acbbefd1652419569457.1920x1080.jpg): damage value, return marker and launcher HUD | Visible v0.1.3.1 footer. |
| G6 | [Gallery 6](https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/2687970/ss_6f2e2460ebdbdecdde540f68c535a237d1508ad9.1920x1080.jpg): ammo formats, objective distances and speed | Exact build not established. |
| G7 | [Gallery 7](https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/2687970/ss_17b8058f71bd94ad4096edbed14da272fafc90e8.1920x1080.jpg): dropped flag and pack/grenade tiles | Exact build not established. |
| G8 | [Gallery 8](https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/2687970/ss_268c1ef7777887d3dee58f792ae2a5a7c0cf12d7.1920x1080.jpg): VGS feed, score and energy | Visible v0.1.9.3 footer. |
| C1 | [Store flag montage](https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/2687970/extras/cf2bc98f0dd16015131754ec18f4272c.mp4), 00:00, 00:03, 00:05, 00:07, 00:09 | Ten-second edited montage; store metadata names original `colonelblair-all-flags-capping.gif`. At 00:07 both possession displays are readable. Not suitable for measuring notification lifetimes. |
| C2 | [Store combat clip](https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/2687970/extras/ad57c45575ac14eb04dc128d13dd4312.mp4), 00:00–00:06 | 6.98-second clip; return banner at 00:00–00:03, damage at 00:04–00:05, reload and personal kill at 00:06. Exact build not established. |

### Primary developer text

The dated Steam posts were also retrieved through the [official Steam News API for app 2687970](https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid=2687970&count=100&maxlength=0&feeds=steam_community_announcements). This is a reproducible fallback if a historical announcement redirect fails. The API supplies publisher-feed title, date, content and post identifier.

| ID | Dated developer source | Inspected section / relevance |
|---|---|---|
| P0 | [Playtest #2](https://store.steampowered.com/news/externalpost/steam_community_announcements/5395938616796187042), 7 December 2023 (some feeds display 8 December) | Gameplay / General / Maps: stations, class binding, social tab, scoreboard flag roles. |
| P2 | [1/4 playtest notes](https://store.steampowered.com/news/externalpost/steam_community_announcements/5410576585182678222), 5 January 2024 publication | Perks, General, Fixes: perk display, direct hits, flag-return feed, ability feedback. |
| P3 | [1/11 playtest notes](https://store.steampowered.com/news/externalpost/steam_community_announcements/6300039510121811353), 12 January 2024 publication | Gameplay / Movement: configurable speed FOV, surface motion, speed particles. |
| P4 | [1/25 playtest notes](https://store.steampowered.com/news/externalpost/steam_community_announcements/5519792046249983316), 26 January 2024 publication | General / Fixes: shields in HP bar, radar feedback, hide ski label, pending armor. |
| P5 | [2/1 playtest notes](https://store.steampowered.com/news/externalpost/steam_community_announcements/5582843074942565553), 2 February 2024 publication | General: score ordering and carrier names on score bar. |
| P6 | [Early Access Release notes](https://steamcommunity.com/gid/103582791474292204/announcements/detail/4141694364931801072), 12 March 2024 | Loadouts / General / Fixes: class-perk names, flag clamping, minimap fixes, end-match tabs. |
| P7 | [QOL/DLC notes](https://steamcommunity.com/gid/103582791474292204/announcements/detail/4134940230102686850), 21 March 2024 | General / Fixes: voice/VGS, team class counts, disconnected status, prompts and feed icons. |
| P8 | [Plasma Gun/Honorball update notes](https://steamcommunity.com/gid/103582791474292204/announcements/detail/4204747292683009043), 3 April 2024 | Published as upcoming notes: HUD-disrupting chaff, crosshair toggle, environmental volume, customization badge, end-match and prompt fixes. These establish announced changes, not a direct client test. |
| P9 | [2/8 demo notes](https://store.steampowered.com/news/externalpost/steam_community_announcements/5589599109266684890), 8 February 2024; [2/29 playtest notes](https://store.steampowered.com/news/externalpost/steam_community_announcements/5688680204371698803), 29 February 2024 | Language/interface setting, radial/legacy VGS and subsequent legacy defaults/rebinding. |
| P10 | [Moonrise notes](https://steamcommunity.com/gid/103582791474292204/announcements/detail/7075798737620650541), 17 June 2024 | Weapon flinch and camera-shake reduction; settings and HUD-disruption fixes. |
| P11 | [12/14 playtest notes](https://store.steampowered.com/news/externalpost/steam_community_announcements/5409450219974556204), 15 December 2023 publication | General / Fixes: party voice, scoreboard reporting, HUD anchoring. |

## Targeted gaps for a later client capture pass

1. Record one uninterrupted flag cycle: pickup, drop, return, capture, attempted blocked capture, death carrying a flag and respawn. Capture both first-person carrier and teammate views.
2. Record station approach, menu opening, preset change, pending armor, exit/cancel, recall and actual application. Compare healthy and damaged base services only if the client supports them.
3. Record scoreboard, death screen, spectator modes, match results, typed team/all chat and VGS with custom keybindings.
4. Inspect settings at 1280×720, 1920×1080 and ultrawide: safe areas, independent scale, text size, contrast, motion options and overlap under simultaneous combat/objective messages.

These gaps do not block Long Feud's recommendation: its desired states can be specified directly. They do block claims that an unobserved Rivals flow has been faithfully reproduced.
