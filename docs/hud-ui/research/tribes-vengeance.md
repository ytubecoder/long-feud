# Tribes: Vengeance — HUD and supporting interface reference

Research date: 2026-12-01. Scope: the original game’s HUD and GUI as documented by its owner’s manual and preserved implementation, with campaign and multiplayer separated. This is inspiration for Long Feud, not a reproduction specification.

## Evidence and version boundary

The primary visual artifact is the **Irrational Games / Vivendi Universal Games owner’s manual (2004)**. The archive upload date is not the game's publication date. Its annotated screenshot and numbered definitions are treated as one source.

Functional detail is checked against `jkelin/TribesRevengeance-Source@8e13d7aceedd0b41fa4ec249fd7a87f0ff0e03a8`, a preserved UnrealScript source tree (repository commit dated 2019-01-26). Only the named `TribesGUI` and `Gameplay` paths below are used; the repository also contains community modifications. A source class proves the inspected behavior or capability, not that every class was instantiated in every shipping HUD. Exact retail-patch parity is unverified.

A current screenshot may use a community HUD, widescreen fix, or modification. Do not attribute a mod's speed display, moved equipment, enlarged radar, or special flag flash to the original stock layout without checking its provenance.

## Authentic visual inspection

Printed p.13's annotated image shows health/energy at the upper left, a message region high in the center, radar at the upper right, weapons along the lower left, and other equipment toward the lower right. The manual distinguishes the multiplayer kill box and score/time information from campaign dialogue, even though the diagram appears under its single-player chapter. It identifies a pack charge display, grenade count, and weapon shortcuts/ammo. [TV-M]

The two-page spread, PDF page 7 / printed pp.12–13, was rendered at **1800 × 1327 pixels** and visually inspected. Its embedded game image is small and grayscale. It supports broad placement and visible groups, not exact colors, pixel sizes, readability at speed, or widescreen positioning. The source remains external; no manual imagery is checked into this repository.

## Complete in-match inventory

**Status:** “confirmed” refers to the specific evidence cited. “Unverified” means no reliable conclusion was reached; it does not assert the feature never existed.

| Element | Mode / status | Verified behavior | Long Feud implication |
|---|---|---|---|
| Health | Shared character HUD; confirmed | `HUDHealthBar` shows current/max health, a low-health state, and pending/ongoing healing via separate materials. [TV-HP] | Display incoming medkit healing without pretending it is already restored HP. |
| Energy | Shared; confirmed | `HUDEnergyBar` reads energy/max energy and can visualize an energy-weapon depletion portion. Visibility is driven by character state. [TV-EN] | Keep current energy distinct from health; do not invent a second shield resource unless gameplay defines it. |
| Speed / skiing state | Stock numeric display unverified | The inspected default character/in-game constructors do not add a speedometer or ski-state widget. [TV-CORE, TV-CHAR] | Later community speed displays do not establish stock behavior. Long Feud can retain its own speed and movement-state support. |
| Weapon slots | Character HUD; confirmed | Default character script constructs three weapon icons plus a fallback weapon, with distinct deployable and carryable icons. [TV-CHAR] | Do not import the three-slot limit: Long Feud's light/medium/heavy capacities follow its own specification. |
| Selected weapon / ammo / recovery | Shared; confirmed | Weapon icons display hotkey, ammunition or infinite-ammo text, selected state, readiness/refire progress, and disabled presentation. [TV-W] | Selection, ammunition, and readiness answer different questions; a useful compact weapon card shows all three. |
| Hand grenades | Shared where available; confirmed | Icon shows hotkey, count, and refire progress. It hides when no grenade type or no ammunition remains. [TV-GREN] | A dim visible zero is clearer for Long Feud than making the control disappear. |
| Throw strength | Shared capability; confirmed | A throw meter becomes visible for positive throw force and reads force/max force. [TV-THROW] | Use only if Long Feud actually implements charge/throw strength. |
| Pack | Shared; confirmed | Equipped pack icon reads its hotkey and progress, and distinguishes ready, active, and recharging states. [TV-PACK] | Copy state clarity, not Vengeance's recharge mechanics if Long Feud uses shared suit energy. |
| Medkit / healing item counter | Class exists; default inclusion unverified | `HUDHealthKitIcon` sets quantity/hotkey labels but defaults quantity drawing off. The inspected default character constructor declares a health-kit field without constructing that icon. [TV-KIT, TV-CHAR] | Class existence alone is not proof of a stock on-screen counter. Long Feud should explicitly show its implemented medkit. |
| Mines / beacons | Separate stock counters unverified | No separate mine/beacon component is added by the inspected default character constructor. [TV-CHAR] | Long Feud's T1-inspired items need their own definitions and counters; avoid assuming identical Vengeance inventory. |
| Reticle and hit confirmation | Shared; confirmed | Weapon-specific reticle assets, spread behavior, zoom support, and a brief hit-feedback path driven by `bHitObject` are present. [TV-RET] | A hit confirmation is not a kill. Confirm which gameplay event sets it before claiming an enemy elimination. |
| Damage direction | Shared; confirmed | Four fading edge materials map front/rear/left/right damage. [TV-DMG] | Local directional feedback helps players respond without looking away from movement; allow reduced flash. |
| Target information | Shared; confirmed | Target label, numerical health, health bar, functional threshold, and optional shield bar use target data. Team alignment affects presentation. [TV-TARGET] | Useful for repairable base equipment as well as players. Do not reveal target data that gameplay has not authorized. |
| Interaction / deployment | Shared; confirmed capability | In-game construction includes usable-object marker, deployable reticle, prompt label, and ordinary weapon reticle. [TV-CORE] | Resolve prompt priority so a station instruction or placement error cannot be mistaken for weapon feedback. |
| Radar / compass | Shared HUD capability; confirmed | Radar follows character location/rotation/zoom, renders allies/enemies/objectives, and applies noise when the sensor grid is not functional. [TV-RAD] | Explain infrastructure failure visibly. Native marker filtering is not fully reconstructed here; this is not proof of omniscient enemy positions. |
| World markers | Shared capability; confirmed | A marker-display component is constructed separately from radar and target information. [TV-CORE, TV-MARK] | Objective navigation, target identity, and radar blips should not be conflated. |
| New/changed objective cue | Shared capability; confirmed | Objective notification displays the mapped command-map key and pulses while objective data requests attention. [TV-OBJ] | Make the next action discoverable, while retaining a non-pulsing accessibility option. |
| Team score header | MP; confirmed | Shared HUD script builds team labels/scores and a countdown. It can show score versus a mode limit and skips team-score updates outside a multiplayer mode. [TV-SHELL] | Always distinguish team objective score from personal points. |
| Round timer | MP; confirmed | `HUDCountDown` renders minutes:seconds from countdown data, with transition flashing and visibility only for positive time. [TV-CLOCK] | Long Feud should handle zero, overtime, waiting, and practice count-up explicitly instead of copying this visibility rule. |
| Kill feed | MP; confirmed | `MPDeathMessages` supplies killer and victim text plus a damage-type icon, with suicide/environment branches; an event-message window is separate from chat. [TV-DEATH, TV-SHELL] | Keep attribution in a feed, but reserve stronger feedback for the local player's event. |
| Personal event / score feedback | MP; confirmed | Personal stat messages insert a target name when supplied, append offense/defense/style points, and distinguish positive/high-priority events from penalties. [TV-STAT] | Useful model for personal confirmation. Exact retail kill-toast wording and duration were not visually verified. |
| Personal score categories | MP; confirmed | An Offense/Defense/Style group is hidden outside multiplayer. [TV-POINTS] | Do not add three permanent score categories unless Long Feud's scoring rules make them useful. |
| Chat | MP; confirmed | Input identifies all/team channel, consumes typing input, supports history, Enter/send, and Escape/cancel behavior. [TV-CHAT] | Chat focus must prevent weapon/ability actions, and its destination should be explicit. |
| Quick chat / voice commands | MP interface; confirmed | Hierarchical keyboard-driven quick-chat menus are separate from text entry. [TV-QUICK] | This confirms canned communication. Live microphone chat capability is not established by the inspected evidence. |
| Campaign dialogue | SP; confirmed | The manual assigns dialogue to the message region; the in-game constructor includes a talking-head component. [TV-M, TV-CORE] | Campaign presentation should not be copied into competitive event traffic by default. |
| Network warning | MP; confirmed implementation | Default in-game script shows a connection icon when its ping field reaches the implemented threshold. [TV-CORE] | A network warning is separate from damage and sensor-grid status. The numeric threshold is not a Long Feud recommendation. |

## Flags and other carryables: event versus persistent state

The source separates **possession**, **world state**, **announcements**, and **capture validation**.

| Situation | Evidence | Confidence / boundary |
|---|---|---|
| Carrying an objective | `HUDCarryableIcon` is visible when carryable class and positive count exist, and displays the icon, quantity, and action key. [TV-CARRYHUD] | Confirmed persistent local possession indicator. It is a generic carryable component, not proof of an always-visible two-flag state panel. |
| Pickup / drop / return | Carryable state code distinguishes home, held, and dropped states; transitions broadcast localized messages/effects. [TV-CARRY] | Confirmed event/state paths; final localized flag-specific text depends on the actual class/assets. |
| Capture | Capture-point code checks carrier/team eligibility, emits capture messaging, updates score, and invokes capture behavior. [TV-CAP] | Confirmed rules and event path, not a fully reconstructed retail screen. |
| Home flag absent | Capture-point code sends a specific local denial when the home requirement fails; its message class contains a plain explanation. [TV-CAP, TV-CAPMSG] | Strong precedent for “return your flag to capture” guidance. |
| Objective announcements | Separate announcer, event, personal-message, and chat windows exist. [TV-SHELL, TV-CORE] | Channels are distinct. Exact priority, audio mix, and on-screen duration need runtime observation before copying. |
| Personal “you have the enemy flag” text | Possession icon and announcements are verified; this exact persistent sentence and placement are not. | Long Feud should specify its own unmistakable carrier badge and destination instruction. |

No commercial voice clips, music, textures, or messages are imported by this dossier.

## Supporting screens and life-cycle UI

| Surface / state | Mode | Confirmed behavior and source | Design consequence |
|---|---|---|---|
| Detailed player scoreboard | MP | Players panel separates two teams and spectators; rows include status/death icon, name, score, and ping, sorted by score. [TV-PLAYERS] | Use a readable, on-demand table; do not pack the entire roster into the movement HUD. |
| Team / spectator / player actions | MP | Players panel offers team changes, spectating, mute and vote-kick controls, with additional administrator actions. [TV-PLAYERS] | Team state and moderation belong in a controlled screen; server permission must govern any privileged action. |
| Waiting / ready / countdown | MP | Dedicated HUD scripts distinguish waiting for players, tournament conditions, readiness, and round-start countdown. [TV-PHASE] | Do not let the same naked timer stand for every phase. |
| Death / respawn | MP | Respawn script supports countdown, map/spawn selection, numeric shortcuts, instant-respawn branch, and explanations for mode-specific respawn limits or missing resources. [TV-RESPAWN] | These are conditional branches, not a claim that ordinary CTF universally uses a fuel economy. Show why respawn is unavailable. |
| Spectator HUD | MP | It distinguishes free spectating from watching a named player; health/energy visibility follows that distinction and a prompt explains player cycling. [TV-SPEC] | Never display the observer's own old HP as if it belongs to the watched player. |
| Command map / objectives | Both, with mode content | Command HUD builds map, level information, primary/secondary objective lists, and a restrained message area. [TV-MAP] | Good place for detailed objectives and facility state without permanent clutter. |
| Inventory / class / pack / weapons | Station and editor contexts | Inventory selection menu exposes armor, pack, weapon slots, current loadout, saved slots, reset and apply/exit controls; it also supports editing outside a station. [TV-INV] | Separate editing a preset from equipping it. Long Feud must keep class changes tied to its station rules. |
| Quick saved loadout selection | Character HUD | Default character script constructs a loadout menu; activation refreshes loadout names/availability and cancellation follows the character's selection state. [TV-CHAR, TV-LOAD] | Fast selection can coexist with a detailed editor; make the pending choice visible. |
| Player profile | MP front end | Profile panel opens the loadout editor and exposes identity/voice selections. [TV-PROFILE] | Historical online-account services should not be copied as prerequisites. |
| Escape menu | MP | Resume, disconnect, options and quit, plus player/stat/help/admin tabs. No pause operation is shown in this menu implementation. [TV-ESCMP] | Opening a network menu should not imply a frozen match. |
| Pause / saves / restart | SP | Campaign escape menu explicitly pauses/unpauses and provides save, load, restart, return, and exit paths with availability checks. [TV-ESCSP] | This is a campaign distinction, not the multiplayer model. |
| Match / round summaries | MP | Separate game-summary and round-summary classes exist and build end-state presentation. [TV-END] | Plan end-of-round results as a state, not a lingering combat toast. Exact retail arrangement is unverified. |
| Server browser | MP front end | Game-guide panel supplies server joining, refresh, favorites, filters, buddy lookup, password handling, and latency sorting. [TV-SERVER] | Historical browser behavior is confirmed; operation of the original external services today is outside scope. |
| Settings / accessibility | Shared front end | Controls include rebinding, mouse sensitivity/inversion, and a team-marker-color option; video code includes resolution and graphics controls. [TV-OPTIONS] | A team-color preference is not a full color-vision accessibility system. Modern UI scale, captions, contrast, reduced motion, and consistent symbolic coding need explicit design. |

## Recommended lessons for Long Feud

These are original design judgments informed by the evidence above:

1. **Separate feedback by purpose.** The reticle says a shot connected; a personal notice says what the player achieved; the feed attributes kills; the objective badge says what remains true. These should not compete for the same text slot.
2. **Preserve information while state changes.** Show zero grenades, the active weapon, the equipped pack, and whether healing is still applying. Removing an icon at zero forces the player to remember whether it is empty, unbound, or absent.
3. **Explain blocked actions locally.** Capturing while the home flag is absent, using an unpowered station, selecting an incompatible preset, and respawning before eligible all need concise reasons. A colored icon alone is insufficient.
4. **Treat life-cycle screens as first-class states.** Waiting, alive, dead, selecting spawn, spectator, round result, and disconnected each need a clear principal action and correct data ownership.
5. **Use the richer equipment vocabulary selectively.** A Vengeance-style readiness fill is useful; copying its three weapons, separate pack cooldown, or three personal-score categories would conflict with Long Feud's intended rules unless deliberately changed.
6. **Keep fast presets and detailed editing connected.** The player should be able to prepare a loadout, choose it quickly, and receive a clear applied/denied result at an eligible station without clicking through every item on each visit.
7. **Retain peripheral clarity and reduce attention traps.** Four-edge damage feedback, small objective cues, and clear team attribution help. Persistent blinking, animated menu delay, transparent tiny type, and mandatory red/green distinctions should be revisited for high-speed terrain play.
8. **Make modes explicit.** A solo practice run can count up and report attempts; a competitive round has authoritative score/time and opponents. A practice-target hit must not be labelled a player kill.

## Source ledger

All artifacts below were inspected/downloaded on 2026-12-01. Code links pin the revision above. The ledger groups related files for readability; claims are attributed to the specifically named implementation, not to uninspected mod folders. Manual-derived discussion is kept brief. Raw code/PDF downloads remain outside the repository.

| ID | Primary artifact / inspected scope | Evidence boundary |
|---|---|---|
| TV-M | [Original owner’s manual](https://library.theexiled.pwnageservers.com/upload/TV/TribesVengeanceManual.pdf), printed pp.13–14; PDF page 7 visually inspected | Original 2004 artifact, archive mirror. 527,064 bytes; SHA-256 `42c15975407a9f88a5ae07854a42eb87f93d4aaed7a52e6d69ba31a4e53aac4a`. |
| TV-HP | [HUDHealthBar.uc](https://github.com/jkelin/TribesRevengeance-Source/blob/8e13d7aceedd0b41fa4ec249fd7a87f0ff0e03a8/TribesGUI/Classes/HUD/HUDHealthBar.uc) | Current/max health; healing overlay; low-health presentation. |
| TV-EN | [HUDEnergyBar.uc](https://github.com/jkelin/TribesRevengeance-Source/blob/8e13d7aceedd0b41fa4ec249fd7a87f0ff0e03a8/TribesGUI/Classes/HUD/HUDEnergyBar.uc) | Energy visibility/value and depletion rendering. |
| TV-CORE | [TribesIngameHUDScript.uc](https://github.com/jkelin/TribesRevengeance-Source/blob/8e13d7aceedd0b41fa4ec249fd7a87f0ff0e03a8/TribesGUI/Classes/HUD/Default/TribesIngameHUDScript.uc) | Default in-game component construction and prompt/network updates. |
| TV-CHAR | [TribesCharacterHUDScript.uc](https://github.com/jkelin/TribesRevengeance-Source/blob/8e13d7aceedd0b41fa4ec249fd7a87f0ff0e03a8/TribesGUI/Classes/HUD/Default/TribesCharacterHUDScript.uc) | Three weapon slots, fallback, carryable/deployable, pack/grenades, loadout menu; unused health-kit declaration. |
| TV-W | [HUDWeaponIcon.uc](https://github.com/jkelin/TribesRevengeance-Source/blob/8e13d7aceedd0b41fa4ec249fd7a87f0ff0e03a8/TribesGUI/Classes/HUD/HUDWeaponIcon.uc) | Ammo/hotkey/selected/refire/disabled presentation. |
| TV-GREN | [HUDGrenadesIcon.uc](https://github.com/jkelin/TribesRevengeance-Source/blob/8e13d7aceedd0b41fa4ec249fd7a87f0ff0e03a8/TribesGUI/Classes/HUD/HUDGrenadesIcon.uc) | Count, hotkey, refire, visibility at zero. |
| TV-THROW | [HUDThrowMeter.uc](https://github.com/jkelin/TribesRevengeance-Source/blob/8e13d7aceedd0b41fa4ec249fd7a87f0ff0e03a8/TribesGUI/Classes/HUD/HUDThrowMeter.uc) | Throw-force meter. |
| TV-PACK | [HUDPackIcon.uc](https://github.com/jkelin/TribesRevengeance-Source/blob/8e13d7aceedd0b41fa4ec249fd7a87f0ff0e03a8/TribesGUI/Classes/HUD/HUDPackIcon.uc) | Ready, active, recharging state rendering. |
| TV-KIT | [HUDHealthKitIcon.uc](https://github.com/jkelin/TribesRevengeance-Source/blob/8e13d7aceedd0b41fa4ec249fd7a87f0ff0e03a8/TribesGUI/Classes/HUD/HUDHealthKitIcon.uc) | Available class; not proof of default instantiation. |
| TV-RET | [HUDWeaponReticule.uc](https://github.com/jkelin/TribesRevengeance-Source/blob/8e13d7aceedd0b41fa4ec249fd7a87f0ff0e03a8/TribesGUI/Classes/HUD/HUDWeaponReticule.uc) | Weapon/zoom/spread and hit-feedback rendering. |
| TV-DMG | [HUDDamageIndicator.uc](https://github.com/jkelin/TribesRevengeance-Source/blob/8e13d7aceedd0b41fa4ec249fd7a87f0ff0e03a8/TribesGUI/Classes/HUD/HUDDamageIndicator.uc) | Four directional damage/fade paths. |
| TV-TARGET | [HUDTargetInfo.uc](https://github.com/jkelin/TribesRevengeance-Source/blob/8e13d7aceedd0b41fa4ec249fd7a87f0ff0e03a8/TribesGUI/Classes/HUD/HUDTargetInfo.uc) | Target label/health/shield/functional threshold. |
| TV-RAD | [HUDRadar.uc](https://github.com/jkelin/TribesRevengeance-Source/blob/8e13d7aceedd0b41fa4ec249fd7a87f0ff0e03a8/TribesGUI/Classes/HUD/HUDRadar.uc), [HUDRadarBase.uc](https://github.com/jkelin/TribesRevengeance-Source/blob/8e13d7aceedd0b41fa4ec249fd7a87f0ff0e03a8/TribesGUI/Classes/HUD/HUDRadarBase.uc) | Radar transform/grid failure; native marker filters not fully reconstructed. |
| TV-MARK | [HUDMarkerDisplay.uc](https://github.com/jkelin/TribesRevengeance-Source/blob/8e13d7aceedd0b41fa4ec249fd7a87f0ff0e03a8/TribesGUI/Classes/HUD/HUDMarkerDisplay.uc) | World-marker layer; some behavior is native. |
| TV-OBJ | [HUDObjectiveNotification.uc](https://github.com/jkelin/TribesRevengeance-Source/blob/8e13d7aceedd0b41fa4ec249fd7a87f0ff0e03a8/TribesGUI/Classes/HUD/HUDObjectiveNotification.uc) | Map key and objective attention cue. |
| TV-SHELL | [TribesHUDScript.uc](https://github.com/jkelin/TribesRevengeance-Source/blob/8e13d7aceedd0b41fa4ec249fd7a87f0ff0e03a8/TribesGUI/Classes/HUD/TribesHUDScript.uc) | Distinct communication/event/announcement windows and team score header. |
| TV-CLOCK | [HUDCountDown.uc](https://github.com/jkelin/TribesRevengeance-Source/blob/8e13d7aceedd0b41fa4ec249fd7a87f0ff0e03a8/TribesGUI/Classes/HUD/HUDCountDown.uc) | Clock formatting/visibility. |
| TV-DEATH | [MPDeathMessages.uc](https://github.com/jkelin/TribesRevengeance-Source/blob/8e13d7aceedd0b41fa4ec249fd7a87f0ff0e03a8/Gameplay/Classes/LocalMessage/MPDeathMessages.uc) | Killer/victim/damage-type entry and suicide paths. |
| TV-STAT | [MPPersonalStatMessage.uc](https://github.com/jkelin/TribesRevengeance-Source/blob/8e13d7aceedd0b41fa4ec249fd7a87f0ff0e03a8/Gameplay/Classes/LocalMessage/MPPersonalStatMessage.uc) | Personal event text and point categories; illustrative comments are not used as runtime proof. |
| TV-POINTS | [HUDPersonalScores.uc](https://github.com/jkelin/TribesRevengeance-Source/blob/8e13d7aceedd0b41fa4ec249fd7a87f0ff0e03a8/TribesGUI/Classes/HUD/HUDPersonalScores.uc) | Multiplayer personal score categories. |
| TV-CHAT | [HUDChatEntry.uc](https://github.com/jkelin/TribesRevengeance-Source/blob/8e13d7aceedd0b41fa4ec249fd7a87f0ff0e03a8/TribesGUI/Classes/HUD/HUDChatEntry.uc) | All/team typing and input lifecycle. |
| TV-QUICK | [HUDQuickChatMenu.uc](https://github.com/jkelin/TribesRevengeance-Source/blob/8e13d7aceedd0b41fa4ec249fd7a87f0ff0e03a8/TribesGUI/Classes/HUD/HUDQuickChatMenu.uc) | Hierarchical quick-message menu. |
| TV-CARRYHUD | [HUDCarryableIcon.uc](https://github.com/jkelin/TribesRevengeance-Source/blob/8e13d7aceedd0b41fa4ec249fd7a87f0ff0e03a8/TribesGUI/Classes/HUD/HUDCarryableIcon.uc) | Possession icon/count/action key. |
| TV-CARRY | [MPCarryable.uc](https://github.com/jkelin/TribesRevengeance-Source/blob/8e13d7aceedd0b41fa4ec249fd7a87f0ff0e03a8/Gameplay/Classes/MPActor/MPCarryable.uc), [MPCarryableMessages.uc](https://github.com/jkelin/TribesRevengeance-Source/blob/8e13d7aceedd0b41fa4ec249fd7a87f0ff0e03a8/Gameplay/Classes/LocalMessage/MPCarryableMessages.uc) | Home/held/dropped transitions, message/effect calls. |
| TV-CAP | [MPCapturePoint.uc](https://github.com/jkelin/TribesRevengeance-Source/blob/8e13d7aceedd0b41fa4ec249fd7a87f0ff0e03a8/Gameplay/Classes/MPActor/MPCapturePoint.uc) | Capture validation/scoring and denial dispatch. |
| TV-CAPMSG | [MPCapturePointMessages.uc](https://github.com/jkelin/TribesRevengeance-Source/blob/8e13d7aceedd0b41fa4ec249fd7a87f0ff0e03a8/Gameplay/Classes/LocalMessage/MPCapturePointMessages.uc) | Capture announcement and home-flag denial text. |
| TV-PLAYERS | [TribesMPPlayersPanel.uc](https://github.com/jkelin/TribesRevengeance-Source/blob/8e13d7aceedd0b41fa4ec249fd7a87f0ff0e03a8/TribesGUI/Classes/TribesMPPlayersPanel.uc) | Roster columns, teams/spectators, mute/team/voting actions. |
| TV-PHASE | [TribesAwaitGameStartHUDScript.uc](https://github.com/jkelin/TribesRevengeance-Source/blob/8e13d7aceedd0b41fa4ec249fd7a87f0ff0e03a8/TribesGUI/Classes/HUD/Default/TribesAwaitGameStartHUDScript.uc), [TribesCountdownHUDScript.uc](https://github.com/jkelin/TribesRevengeance-Source/blob/8e13d7aceedd0b41fa4ec249fd7a87f0ff0e03a8/TribesGUI/Classes/HUD/Default/TribesCountdownHUDScript.uc) | Waiting/tournament/ready/countdown prompts. |
| TV-RESPAWN | [TribesRespawnHUDScript.uc](https://github.com/jkelin/TribesRevengeance-Source/blob/8e13d7aceedd0b41fa4ec249fd7a87f0ff0e03a8/TribesGUI/Classes/HUD/Default/TribesRespawnHUDScript.uc) | Spawn-map selection, countdown, mode-dependent constraints. |
| TV-SPEC | [TribesSpectatorHUDScript.uc](https://github.com/jkelin/TribesRevengeance-Source/blob/8e13d7aceedd0b41fa4ec249fd7a87f0ff0e03a8/TribesGUI/Classes/HUD/Default/TribesSpectatorHUDScript.uc) | Named-player/free-spectator distinction. |
| TV-MAP | [TribesCommandHUDScript.uc](https://github.com/jkelin/TribesRevengeance-Source/blob/8e13d7aceedd0b41fa4ec249fd7a87f0ff0e03a8/TribesGUI/Classes/HUD/Default/TribesCommandHUDScript.uc) | Map and primary/secondary objective layout construction. |
| TV-INV | [TribesInventorySelectionMenu.uc](https://github.com/jkelin/TribesRevengeance-Source/blob/8e13d7aceedd0b41fa4ec249fd7a87f0ff0e03a8/TribesGUI/Classes/TribesInventorySelectionMenu.uc) | Station/editor context, equipment controls, saved loadouts, apply/reset. |
| TV-LOAD | [HUDLoadoutMenu.uc](https://github.com/jkelin/TribesRevengeance-Source/blob/8e13d7aceedd0b41fa4ec249fd7a87f0ff0e03a8/TribesGUI/Classes/HUD/HUDLoadoutMenu.uc) | Quick saved-loadout interaction. |
| TV-PROFILE | [TribesMPProfilePanel.uc](https://github.com/jkelin/TribesRevengeance-Source/blob/8e13d7aceedd0b41fa4ec249fd7a87f0ff0e03a8/TribesGUI/Classes/TribesMPProfilePanel.uc) | Profile and loadout-editing entry point. |
| TV-ESCMP | [TribesMPEscapeMenu.uc](https://github.com/jkelin/TribesRevengeance-Source/blob/8e13d7aceedd0b41fa4ec249fd7a87f0ff0e03a8/TribesGUI/Classes/TribesMPEscapeMenu.uc) | Multiplayer escape and panel navigation. |
| TV-ESCSP | [TribesSPEscapeMenu.uc](https://github.com/jkelin/TribesRevengeance-Source/blob/8e13d7aceedd0b41fa4ec249fd7a87f0ff0e03a8/TribesGUI/Classes/TribesSPEscapeMenu.uc) | Actual campaign pause/unpause, save/load/restart checks. |
| TV-END | [TribesMPGameSummaryMenu.uc](https://github.com/jkelin/TribesRevengeance-Source/blob/8e13d7aceedd0b41fa4ec249fd7a87f0ff0e03a8/TribesGUI/Classes/TribesMPGameSummaryMenu.uc), [TribesMPRoundSummaryMenu.uc](https://github.com/jkelin/TribesRevengeance-Source/blob/8e13d7aceedd0b41fa4ec249fd7a87f0ff0e03a8/TribesGUI/Classes/TribesMPRoundSummaryMenu.uc) | Distinct game/round results. |
| TV-SERVER | [TribesMPGameGuidePanel.uc](https://github.com/jkelin/TribesRevengeance-Source/blob/8e13d7aceedd0b41fa4ec249fd7a87f0ff0e03a8/TribesGUI/Classes/TribesMPGameGuidePanel.uc) | Server listing/join/filter/favorite/password controls. |
| TV-OPTIONS | [TribesOptionsControlsPanel.uc](https://github.com/jkelin/TribesRevengeance-Source/blob/8e13d7aceedd0b41fa4ec249fd7a87f0ff0e03a8/TribesGUI/Classes/TribesOptionsControlsPanel.uc), [TribesOptionsVideoPanel.uc](https://github.com/jkelin/TribesRevengeance-Source/blob/8e13d7aceedd0b41fa4ec249fd7a87f0ff0e03a8/TribesGUI/Classes/TribesOptionsVideoPanel.uc) | Input remapping, team-marker color preference, graphics/resolution. |

### Remaining uncertainty

A clean retail runtime capture is still needed for exact notice duration and priority, audio/visual pairing, stock HUD colors, native sensor visibility/occlusion, vehicle/turret presentation, and behavior at modern aspect ratios. This dossier does not certify a contemporary community client as an unmodified 2004 build. The evidence is sufficient to recommend the information architecture and component states for a new game without claiming a pixel-perfect historical reconstruction.
