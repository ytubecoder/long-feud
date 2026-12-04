# Relay Valley — stations and saved loadouts

> **Placement note.** [LEVEL_WORLD_SPEC.md](LEVEL_WORLD_SPEC.md) replaces the open-fronted service bay and its fixed coordinates with named station anchors inside each base building's hall. Service rules in this document are unchanged; the placement text is for this document's owner to revise.

**Status:** Implementation contract, 1 December 2026. These systems are specified for the next gameplay milestone; the current prototype does not implement them. This document fixes the first version's rules. Numerical values are Long Feud tuning decisions, not original Tribes measurements or playtest results.

The player changes equipment at a friendly service station. Three locally saved presets make that visit quick: choose a preset beforehand, walk into the bay, and press **T** once (owner decision, 4 December 2026: F throws mines, so refit moved to T). A 0.35-second service applies the complete preset. An optional automatic mode performs the same transaction on arrival. Ordinary ammunition and health recovery happen over time while the player remains eligible for service.

Read with [WEAPONS_AND_COMBAT_SPEC.md](WEAPONS_AND_COMBAT_SPEC.md), which owns weapon damage, ammunition capacities, player health, packs and repair/medical tools; [RELAY_VALLEY_READABILITY_SPEC.md](RELAY_VALLEY_READABILITY_SPEC.md), which owns placement, environment art and collision; and [TRIBES_REFERENCE_RESEARCH.md](TRIBES_REFERENCE_RESEARCH.md), which records historical evidence. This specification owns station access, service rates, equipment transactions and saved-preset behavior. Its controls supersede the prototype's instant suit-switch/reset behavior once this milestone is implemented.

The expanded [original map-equipment reference](map-items/README.md) documents fixed/remote stations, generators, solar panels, condition states, sensors, turrets and deployment for later milestones. Its historical constants and proposed extensions do not replace this version's rules. In particular, the [station reference](map-items/stations.md) records meaningful differences between two preserved T1 script snapshots; those copies should not be treated as one interchangeable executable ruleset.

## 1. Historical basis and deliberate simplification

The original manual describes entering a station by walking into it, team restrictions, repairable base equipment, and five saved favorites purchased at an inventory station. Inventory inspection is possible elsewhere. See printed pages 50 and 58 in the [manual transcription](https://manualmachine.com/gamespc/tribes/1118780-user-manual/) and the [Stations](https://library.theexiled.pwnageservers.com/upload/Tribes/Lore/TribesManual.pdf#page=26) and [Inventory View](https://library.theexiled.pwnageservers.com/upload/Tribes/Lore/TribesManual.pdf#page=30) PDF spreads.

Patched T1 must be distinguished from its launch manual. The preserved [v1.2 changelog](https://tribesarchive.org/t1/patches/1-2/) documents favorite-buy shortcuts, service timers, repair-kit/grenade resupply and healing at ammo stations. [Writer's contemporary script descriptions](https://library.theexiled.pwnageservers.com/file.php?id=450) document advance selection in `fast_faves.cs`; this does not establish that stock T1 automatically bought a preset whenever a player entered. Long Feud's automatic option is an explicit convenience choice.

The inspectable code below is a community mirror of T1 source at commit `1105fd0890c19c13f816b91e51b9cf0658ffc63c`, not a verified byte-for-byte retail extraction:

| Source | Relevant implementation evidence |
|---|---|
| [station.cs](https://github.com/AltimorTASDK/TribesRebirth/blob/1105fd0890c19c13f816b91e51b9cf0658ffc63c/program/exe/base/scripts/station.cs) — `Station::onCollision`, `InventoryStation::onResupply`, `setupShoppingList` | Local access checks, optional inventory-screen suppression, full-station armour availability and a more restricted remote inventory. |
| [item.cs](https://github.com/AltimorTASDK/TribesRebirth/blob/1105fd0890c19c13f816b91e51b9cf0658ffc63c/program/exe/base/scripts/item.cs) — `remoteBuyFavorites`, `buyItem` | Server-side validation and rate limiting; favorites sell and buy sequentially and can partially fail. Long Feud instead validates and commits the whole preset together. |
| [game.cs](https://github.com/AltimorTASDK/TribesRebirth/blob/1105fd0890c19c13f816b91e51b9cf0658ffc63c/program/exe/base/scripts/game.cs), lines 17–29 and 61–62 | This snapshot defaults full-team energy to infinite but gives deployable stations finite reserves. Do not describe every T1 server as using finite team currency. |
| [staticBase.cpp](https://github.com/AltimorTASDK/TribesRebirth/blob/1105fd0890c19c13f816b91e51b9cf0658ffc63c/program/code/staticBase.cpp), state changes at 228–289; `item.cs` deployment creation at 1412/1499 | Persistent base objects can recover from destruction; deployed stations created with deletion enabled disappear after destruction. Long Feud v1 implements persistent base stations only. |

**First-version scope:** one full station per base; fixed team ownership; destructible, repairable equipment; unlimited logical supplies dispensed at bounded rates. There are no generators, power dependencies, purchase prices, team currency, stock deliveries, capture switches or deployable stations. Future power or logistics require an explicit new specification rather than dormant conditions that unexpectedly block this version.

## 2. Equipment and saved presets

Jets are intrinsic to every suit. Every loadout has one equipment-pack slot in addition to its held-item slots. An Energy Pack is the default; Medium and Heavy may substitute a Shield Pack. Repair and Medical are held tools, not equipment packs. One Medkit is a consumable outside held-item slots.

| Preset | Armour / held-slot capacity | Default ordered held items | Default pack |
|---|---|---|---|
| Light | Light / **3** | `disc`, `chaingun`, `grenade` | `energy` |
| Medium | Medium / **5** | `disc`, `chaingun`, `grenade`, `repair`, `medical` | `energy` |
| Heavy | Heavy / **4** | `disc`, `grenade`, `mortar`, `repair` | `energy` |

All five items other than `mortar` are universal; mortar requires Heavy. A preset may leave slots empty. Reject duplicate items, unknown identifiers, items exceeding capacity, a Light Shield Pack, or a non-Heavy mortar. Item order determines the slot keys. Do not silently remove illegal items and apply a different preset.

Provide three editable named preset records, initially as above. Each stores `{id, name, armourId, items, packId, revision}`. Keep the selected record distinct from the equipped state. Selecting or editing a preset anywhere only queues the next refit or spawn; it grants no equipment, health, ammunition or energy. The one exception is spawn preparation (§8). The selected preset is also the next-spawn default. Editing a record currently equipped does not retroactively modify that equipment.

Save presets, selected ID and the automatic-mode preference under versioned local key `longFeud.loadouts.v1`. Validate loaded data against the current equipment catalogue, use the corresponding default for each invalid record, bound names to 32 characters, and report a recovery once. Storage denial or malformed JSON must fall back to memory and leave the game playable. Save no live health, ammunition, cooldown, carried-flag or station state in this preference record.

### Controls and menu behavior

| Input | Implemented-milestone behavior |
|---|---|
| `1`–`5` | Select the corresponding equipped held-item slot; an empty slot leaves the current item selected. Never change armour or reset the run. |
| `T` | One new press starts a refit at a valid station. Holding or keyboard repeat does not create further requests. |
| `I` or Loadouts in the menu | Open the accessible preset editor; selecting a preset queues it. |
| Right mouse / `E` | Existing jets, unchanged. |
| `R` / Restart | Explicitly restart the solo exercise and spawn with the selected preset. |
| Escape / Menu | Existing pause and input-release behavior. |

The solo preset editor pauses simulation. Do not pause a future multiplayer world when one player opens it; that later mode needs its own presentation integration. Entry into a station never forces the editor to open or releases pointer lock. The HUD distinguishes `Equipped: Light` from `Next: Medium`; the bay prompt says `F — Refit: Medium`.

## 3. World placement and art contract

Use [plate 08 — The Last Climb](../public/art/images/08-the-last-climb-v1.png) as the service-bay reference: pale ceramic outer structure, graphite service recess, restrained warm working light, flush ground joints and a clear level apron. This is a usable piece of outpost infrastructure, not an image pasted over the terminal. The painting supplies material and composition; the following measured blockout and shared collision define actual space.

For each existing base `b` (`HOME` at x = −340, z = 0; `ENEMY` at x = 340, z = 0):

| Element | World placement |
|---|---|
| Bay assembly | Center x = `b.x`, z = −18; footprint x = `b.x ± 6`, z = −22…−14; overall height 5.8 m above its support surface. |
| Terminal interaction face | `(b.x, heightAt(b.x, -14) + 1.2, -14)`, facing +Z toward the open apron. |
| Service volume, player feet | x = `b.x ± 2`, z = −13…−11; feet within 0.3 m of the actual supporting ground surface. |
| Walking approach | z = −11…−5; flush decals may mark it. |
| Main through/capture lane | `abs(z) ≤ 10` remains free of solid station structures. |

Anchor fixtures to `heightAt` during blockout and preserve an accessible, continuous ground transition. The service volume plus a **4 m** terminal line-of-sight limit is authoritative; a 3 m radial limit would cut off corners of the marked rectangle. Cast from the player's eye to the interaction face, ignoring the terminal's own endpoint collider and the player. Terrain and other solid objects obstruct it. Looking directly at the terminal is unnecessary once within the bay.

The service rectangle starts 1 m in front of the terminal face so the Heavy capsule does not intersect its body. All three armour collision capsules must fit at every service position. Recessed walls, equipment, canopy and reachable roof require matching static collision and walkable-support handling before activation. A heightfield alone cannot provide an overhang. Use the map specification's RV-04 collision work; do not enable an apparently solid shelter with no collisions. The wreck keeps the same blocking envelope and never adds loose debris to the ski lane.

Use the same geometry and rules for both teams, with cyan/amber identification plus text and a distinct team mark. Keep the standard visible from the approach. Station service grants no capture or flag-return privilege; objective volumes remain separate.

## 4. Station condition and repair

| Constant or rule | First-version value |
|---|---|
| Maximum station health | **600 HP** |
| Damage while operational | Functional at any HP above 0; visible damaged treatment below 600. |
| At 0 HP | Latch `operational = false`; stop all service and retain a repairable wreck. |
| Repair rate | **20 HP/s** at full tool output, from a valid friendly Repair Tool beam. |
| Reactivation threshold | **150 HP** after being disabled; 7.5 seconds of accumulated full-rate beam work from 0; actual elapsed time includes required recharge. |
| Repair from 0 to full | 30 seconds of full-rate repair work; tool energy/recharge can increase elapsed time. |
| Ownership | Fixed home team for the lifetime of this exercise. |

Reactivation is hysteretic: after reaching 150 HP, subsequent damage below 150 does not disable the station until it reaches 0 again. The disable latch prevents a 1 HP repair from instantly restoring service. Damage and repair clamp health to 0…600. Destroy/re-enable events fire once per transition.

Repair is a combat-tool action, governed by the combat specification: friendly structures only, 5 m line of sight, tool energy consumption, no simultaneous firing or second tool. A contested or ruined station can still be repaired. It does not need to be operational to accept repairs. Repair restores station HP, not the user's health or equipment. At 0.15 energy/s, a full battery funds 6.667 seconds of full output (133.333 HP), so one repairer must release and recharge before reaching the 150 HP threshold. Display `Energy empty — release tool to recharge`; do not grant an uncharged final tick or silently lower the threshold. Friendly weapon damage and friendly blast impulse are zero under the default combat rules; hostile weapon damage can destroy the station.

Medium and Heavy default spawn loadouts contain Repair, so a team can restore its disabled station without first obtaining a repair tool from that same station. In the solo exercise, a Light player can select Medium and explicitly Restart; that creates a new attempt. It never repairs the old attempt silently.

Provide a clearly labelled **Repair drill** option in the solo menu so repair is demonstrable without adding enemies or enabling friendly damage. Starting it creates a separate fresh practice session with the default Medium equipment, full HP/energy, and the home station at 0 HP with its disabled latch set; the enemy station stays intact. It abandons any active time-trial attempt without recording a result, disables flag timing/scoring for this drill, and displays `Repair drill — restore the home station`. Use the real repair, energy and station code. Completion occurs once the station reaches 150 HP and operates; the player may continue repairing or test refit/resupply. R restarts the drill; **Return to flag exercise** starts a new normal attempt. This is an explicit practice mode, not a hidden button that heals, damages or resets equipment during a scored run.

## 5. Eligibility, service and interruption

A player qualifies only while alive, on the station's team, inside the service volume, supported by the ground, moving at **2 m/s or less**, and with terminal line of sight. Skiing, jetting, firing, using a tool, activating a pack or an active Medkit treatment prevents service. Movement and aim remain under player control; the station does not immobilize, turn or teleport anyone.

Require **3 seconds since the player's last positive hostile/self incoming damage before Shield absorption**, including a self-inflicted disc jump. A fully absorbed hostile hit still restarts this delay; an ignored friendly hit does not. This makes a station a place to recover after movement damage while preventing simultaneous healing through an active hit. Block service while a living hostile player is within **12 m** of the terminal and has unobstructed line of sight from their eye to its face. The enemy need not be looking at it. Targets, projectiles and dead players do not count as hostile occupants. The current solo practice mode has no hostile players, so that check is false there.

Stations are never invulnerability zones. Incoming damage is resolved before service or refit commit on the same tick. A damage event, death, loss of ownership/access, disabled station, obstruction, excessive speed or prohibited equipment action cancels the pending refit and stops resupply immediately. The requested fire/tool/jet action then proceeds under normal combat/movement rules; do not eat the action merely to keep the player in service. Repairing the station itself remains allowed under the tool rules.

### Automatic replenishment

After **0.35 seconds continuously eligible**, ordinary service begins without a T press. There is no initial grant on overlap with the volume.

| Resource | Service behavior |
|---|---|
| Player HP | Restore **20% of the equipped armour's maximum HP per second**: Light 20, Medium 30, Heavy 40 HP/s. Clamp to maximum. |
| Finite ammunition | Each equipped ammunition pool gains one full capacity per second. Accumulate fractional rounds internally and award whole rounds; never exceed current capacity. An empty equipped pool takes 1 second of supplying to fill. |
| Repair/Medical energy | No special refill; these tools use the same energy rules as combat. |
| Intrinsic jet/pack energy | Normal recharge only. No instant refill or extra recharge from the station. |
| Medkit | Restore one missing kit after 1 second of continuous supplying; maximum one held, never automatically activate it. |

Supply timers stop on interruption; partial-round and Medkit progress are discarded on release. Awarded ammunition and health remain. Re-entering pays the 0.35-second eligibility delay again; crossing the boundary never produces an immediate refill. Damage before the final eligibility tick cancels that tick's supply. A newly acquired item starts receiving ammunition only after the equipment commit, not before.

A station serves **one player at a time**. The first eligible claimant owns its service slot; equal-tick ties resolve by stable player ID. Other players see `Station in use` and receive nothing. There is no hidden queue, collision lock or teleport. A waiting eligible player may claim the released slot next tick and starts a fresh delay. Release the claim on any disqualifying condition, pause, death or departure. Service remains occupied while its player qualifies, including when fully supplied; the player must leave to make space.

## 6. Refit transaction and automatic mode

**Manual:** a new T press claims an available station and snapshots the selected preset revision. After 0.35 seconds of uninterrupted eligibility, validate again and commit atomically. Eligibility/service time already accumulated may support supply, but every refit has its own complete 0.35-second preparation. The player can leave to cancel. No hold is required. If already equipped exactly as requested, report `Already equipped — Supplying` and make no equipment mutation or cooldown reset.

**Automatic:** an explicit saved toggle, initially **off**, requests that same transaction once on each qualified visit. It uses identical validation, timing and feedback. It is not a different path that bypasses cooldown or legality. If the current equipment already equals the preset, perform resupply only. Changing the selection while inside the bay does not automatically swap it again; F can request the new choice.

A visit begins when the player enters the service volume. Re-arm automatic refit only after leaving a rectangle expanded by 1 m on each horizontal edge for at least 0.5 seconds, or after a genuine spawn. Range jitter, pause/resume, damage and a failed request do not re-arm it. When blocked on entry, the first valid eligibility window may request the automatic transaction; once a request starts or fails validation, it consumes that visit's automatic attempt. Show `F to retry` after a cancellation. An additional **Resupply only** preference suppresses automatic refits without suppressing supplies.

Enforce a **1-second per-player cooldown after each successful refit**, shared across stations and preserved through preset edits. Rate-limit denial notices to one per second. The request ID and completed-result cache make duplicate submissions idempotent.

### Validation and mutation boundaries

Validate the player, station claim, current access, selected preset revision, equipment catalogue, capacity, pack restrictions and new collision capsule at the current feet position. A changed preset cancels its pending request; do not silently apply either the old or new version. Unknown/illegal equipment rejects the entire loadout with the specific failing item highlighted. No v1 resource-cost validation exists because v1 has no purchase economy.

At commit, replace armour, ordered held items and pack together. Preserve these invariants:

| State | Contract |
|---|---|
| Position, orientation, velocity | Preserve exactly. Apply new handling/eye height after commit; reject if its collider cannot fit. Never call `createPlayer`, recovery or reset as part of refit. |
| HP | `min(oldHP, newMaxHP)`; equipment replacement itself adds no health. Timed station healing is a separate operation. |
| Energy | Preserve normalized `E` in 0…1, the combat specification's shared jet/pack/tool resource. Pack switching cannot recharge energy or clear an energy lockout. Convert the prototype's 0…100 values at the integration boundary; do not maintain two energy bars or states. |
| Ammunition | Preserve and clamp compatible held-item pools to the new capacity. An item not previously held starts empty; discard ammunition for removed items. No preset stores ammunition counts. |
| Cooldowns and ongoing effects | Preserve per-player/per-item shot, Medkit and pack lockout clocks through unequip/re-equip. A refit never restarts a heal, clears shield recovery or grants an extra shot. |
| Selected held item | Preserve its ID if still equipped; otherwise choose the first occupied slot. Empty loadouts have no selected item. |
| Flag, objective state, elapsed time, score | Preserve. A carrier may refit and heal at a friendly station; service itself never drops, returns, captures or duplicates a standard. |
| World state | Preserve station damage, targets, projectiles and all other players. |

When the pack ID changes, stop the old pack's active effect; a newly equipped Shield starts off. Keeping the same pack preserves its activation state and lockouts. Never save an active Shield state inside a preset. Resolve a valid refit before that tick's ordinary supply calculation, so new capacities and armour maximum HP determine subsequent timed supply; preparation time itself does not count as supplying.

If validation fails, mutate none of the equipment transaction's fields. Ordinary service that occurred before cancellation remains legitimate; do not roll back a prior healing tick or call it a partial equipment purchase. Capture processing remains the normal independent alive-player objective operation. The service bay is outside the flag capture volume.

## 7. Feedback, input ownership and accessibility

Display one clear reason in priority order: `Station destroyed — Repair required`, `Enemy station`, `Station contested`, `Station in use`, `Move into service bay`, `Terminal blocked`, `Slow down`, `Stop equipment use`, `Recovering from damage`, `Refit cooling down`, or the illegal preset item. Display `Repairing: 96 / 150 to restore service` for a disabled station and ordinary HP once operational. A short progress indicator distinguishes `Refitting`, `Supplying` and `Ready`.

Pair visible text with a restrained completion/denial cue; never rely on sound or cyan/amber color alone. Use plate 08's working lights to identify the terminal, a broken state for the wreck and a brief repair response. Avoid full-screen flashes, camera shake, forced view changes or opaque menus during the quick service. New station sounds require additions to [AUDIO_SPEC.md](AUDIO_SPEC.md); do not claim that the existing movement/audio baseline already contains them.

Provide a keyboard-operable native preset editor, visible focus, labels for every slot and pack, explanatory disabled options and a touch **Refit** button equivalent to T. T is rebindable with the other controls when binding support is introduced; show the actual binding in prompts. Do not require a timed repeated press, precise camera aim or an audible signal to succeed.

UI owns its pointer and keyboard events. Opening/closing a menu consumes the initiating input and cancels pending refits. Clear held fire, jets, ski and interaction on blur, visibility change, pointer cancellation and pointer-lock loss. After closing, require fresh input edges: the closing click must not shoot, engage jets or commit a refit. Pause freezes simulation clocks and cancels the claim; it does not grant a completed service on resume.

## 8. Spawn, death and migration from the prototype

The first spawn and explicit Restart apply the validated selected preset with full permitted spawn health, ammunition, energy and one Medkit. This is a spawn operation, separately identified in the event stream. Default to Light when no valid preference exists. If the current selection is invalid, reject the edit beforehand or use its stored valid default at spawn with a visible notice.

Initial equipment preparation must not accidentally start the solo clock. While `phase === 'ready'`, define the home staging area as the existing 12 m home sphere **union** the ground-level service/approach corridor: x = `HOME.x ± 2`, z = −13…−5, feet within 0.3 m of the support surface. Start `outbound` only upon leaving that union. Once outbound or carrying, station use never pauses, rewinds or resets elapsed time. This is a narrowly scoped adjustment to the ready-state departure test; enemy pickup and home capture volumes stay unchanged.

**Spawn preparation (owner decision, 4 December 2026).** Armour and loadout are chosen in the game, at spawn. Spawn preparation is open while an exercise attempt has `phase === 'ready'`, its player is alive and the player is inside the staging union above (`inSpawnPreparation`); the repair drill never opens it. While it is open, closing the loadout editor or pressing a menu `[data-suit]` button applies the selected preset at once as a spawn operation (`prepareSpawn`, which calls `applyPreset(..., 'spawn')`): full spawn health, ammunition, energy, one Medkit and full hand pools (grenades, mines and beacons for the new suit and pack), feet position and orientation kept, velocity zeroed, and the event `spawn_prepared` published. An unchanged preset grants nothing; an obstructed capsule keeps the live kit and shows `Armour does not fit`. The phase stays `ready` and the clock does not start. Spawn preparation closes on the same tick test that starts `outbound`, so there is no gap between the two rules. Afterwards edits are pending intent again. While it is open the HUD shows `Press <loadout key> to change armour and loadout before you leave the pad` (touch: pause and open Loadout; the hint shows no station meters and no Refit button), and the editor says its changes equip on close.

In the solo time trial, death fails the attempt and requires an explicit Restart. Restart clears carried-standard state, timer, score, projectiles and station damage as a new exercise. It cannot complete the old attempt. Outside spawn preparation, merely editing or selecting a preset never spawns, heals or restarts. A later team-match respawn will preserve damaged stations and match objectives; that is not implemented by reusing the current whole-exercise reset.

Migrate the existing `onSuit -> reset(suit)` input callback and `[data-suit]` buttons to queued preset editing. `Digit1`–`Digit5` must exclusively select held slots. Keep the explicit R/menu restart path separate, and update controls, briefing, HUD, README, demo specification and handoff together when runtime work ships. The old audio instruction that treats every suit switch as a global sound reset also needs replacement: a successful station refit emits its own event and does not erase unrelated world sounds.

Use pure simulation modules, for example `public/loadouts.js` and `public/stations.js`; neither imports Three.js, DOM or storage. `main.js` adapts presentation and preferences. Proposed interfaces are `validateLoadout`, `queueLoadout`, `getStationEligibility`, `requestRefit`, `stepStations`, `applyStationDamage` and `applyStationRepair`. All service, cooldown and damage timers advance at the existing fixed 1/120-second tick. Process incoming damage/death before station grants and commits. Publish bounded events for presentation rather than letting visual overlap award equipment.

Store a station's team, HP, operational latch, revision and current claimant; store a pending refit snapshot and request ID with the player. Increment revision on eligibility-affecting station changes and revalidate before commit. The current local simulation is authoritative; later networking must place the same checks on the server. A client preset is intent, not a permission to grant inventory.

## 9. Implementation sequence and acceptance

| Work | Owner files / dependency | Required evidence |
|---|---|---|
| Equipment catalogue, health and tools | Combat specification and its modules | All legal L3/M5/H4 combinations and default presets validate. |
| Pure station/service state | `stations.js`, `loadouts.js`; combat event hooks | Deterministic tests for transactions, timings, damage/repair and contention. |
| Bay blockout and collision | Map RV-04; shared collider data and world art | All armour capsules enter and exit; terminal LOS and service rectangle match visible markings. |
| Input, editor, persistence and HUD | `input.js`, `main.js`, HTML/CSS | Keyboard/touch flow, storage failure and no click-through verified in a browser. |
| Integration and documentation | Current game/tests; README/demo/handoff/audio | Existing movement/capture tests pass; an honest runtime verification record distinguishes code checks from playtests. |

Required checks:

1. Defaults have exactly 3/5/4 held items; all universal items work in allowed slots, mortar is Heavy-only, and every suit retains intrinsic jets with either legal pack.
2. Number keys never change armour or reset anything. Outside spawn preparation, editing/selection changes only pending intent. Restart alone starts a new attempt. During spawn preparation a changed selection applies spawn grants at once and the phase stays ready; leaving the staging union closes spawn preparation and starts the clock once.
3. T commits at 0.35 seconds of valid preparation at 30/60/144 Hz presentation; a render frame with no simulation tick does not lose or duplicate the request.
4. Boundary overflight, high speed, blocked LOS, enemy ownership, 3-second damage recovery and nearby visible enemies all deny service. Each denial has correct text.
5. Damage, death, departure, menu opening or station destruction on the completion tick cancels the refit before any transaction mutation or service grant.
6. A rejected preset and an obstructed new capsule preserve all live equipment. Successful refits preserve feet position, velocity, flags, elapsed time and score.
7. Repeated refit requests, editing the equipped preset, pack toggling and unequip/re-equip cannot create HP, energy, ammunition, Medkits or cleared weapon cooldowns.
8. HP service delivers 20/30/40 HP/s, ammunition respects each pool's capacity, Medkit restock needs 1 second, and neither entering nor leaving grants a bonus. Pauses advance none of these clocks.
9. Automatic mode is off by default, consumes one attempt per visit, waits for valid access, respects Resupply only and uses the manual validation path.
10. The Repair drill starts a separate Medium practice session with a disabled friendly station, never records a flag time, and allows the full repair/recharge/reactivation loop. Station HP reaches 0 through hostile-damage simulation tests, emits one destruction event and remains a solid repairable wreck. Repair restores operation at 150 HP; later damage to 149 stays functional until 0. Repair cannot exceed 600.
11. Two same-tick entrants produce one deterministic claimant and one busy response. A cancellation releases the claim; no two transactions commit against a single occupied bay.
12. The player can disc-jump, survive, reach the station, wait through recovery and heal through visible timed service. Death cannot be reversed by arriving or editing a preset.
13. Complete a flag-return route with a mid-run refit; the standard remains carried, the timer continues, and capture occurs once through the existing objective rules.
14. Inspect both bases, the clear through-lane, service approach, damaged/ruined visuals, accessible controls and menu input isolation. Record actual browser/device limitations; passing source tests does not establish visual quality or multiplayer readiness.
