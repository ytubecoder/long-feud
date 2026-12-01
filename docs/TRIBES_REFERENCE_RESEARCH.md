# Starsiege: Tribes reference research

Research date: **2026-12-01**. Scope: the original 1998 game, subsequent first-game patch notes, preserved first-game base scripts and the engine behavior needed to interpret those scripts.

This is an evidence ledger for Long Feud's equipment, weapons, recovery and station design. It records what a source establishes, where sources disagree, and which decisions belong to Long Feud. It does not claim that these systems are implemented in the current movement demo. The implementation contracts belong in [WEAPONS_AND_COMBAT_SPEC.md](WEAPONS_AND_COMBAT_SPEC.md) and [STATIONS_AND_LOADOUTS_SPEC.md](STATIONS_AND_LOADOUTS_SPEC.md). Earlier official-site and lore research remains in [ORIGINAL_TRIBES_RESEARCH.md](ORIGINAL_TRIBES_RESEARCH.md).

**Map research:** [map inspiration dossiers](inspiration-maps/README.md) preserve five map layouts, measured placements and future reconstruction briefs. They retain source-version caveats and do not expand the current implementation assignment.

**Base-equipment research:** [map items](map-items/README.md) traces full and remote stations, power grouping, generators/solar panels, sensors/turrets, deployment, condition states and repair. It records meaningful differences between the B/E snapshots below rather than treating them as one interchangeable executable.

**Full arsenal and support-item research:** [weapons](weapons/README.md) extends coverage to all eight ordinary weapons, thrown grenades, mines, beacons, laser designation/ballistic assistance, twelve packs and recovery items. Its source-value data is historical reference, and its expansion brief explicitly preserves the existing Long Feud combat contract.

## 1. Source provenance and confidence

| Source | What was inspected | What it can establish | Limit |
|---|---|---|---|
| **M — original manual** | The 1998 Sierra manual, read through mirrored transcriptions and indexed PDF pages. [Manual transcription][manual]; [PDF mirror][manual-pdf]. | Published original instructions, interface descriptions and the printed armor table. | The hosts are later mirrors. A manual is not proof of every behavior in subsequent patches. The PDF has two printed pages per scan; pointers below use printed page numbers. |
| **P — first-game v1.2 notes** | [Version 1.2 changelog][patch12], dated 1999-02-05 by the archive. | Documented additions and balance changes after the manual, including favorite hotkeys and station resupply changes. | A later mirror of release notes, not a retrieved signed patch or a verification of its binary contents. |
| **B — preserved base scripts** | `kingtomato/tribes.base`, pinned to commit `2dbdc23d286cf240e34cca76b6002d85498c375c`. The scripts were added in commit `1dfce19ed37a9cfb305d17685f9541c94a16f4d9` on 2022-02-07. | Exact constants, inventory limits and script functions in the preserved `scripts.vol/` directory. | A community preservation repository described as the base mod. It was not compared with a hash-verified retail installation. Do not label every value as proven for every release. |
| **E — preserved engine and scripts** | `AltimorTASDK/TribesRebirth`, pinned to commit `1105fd0890c19c13f816b91e51b9cf0658ffc63c`. Scripts are in `program/exe/base/scripts/`; engine code is in `program/code/`. | Native behavior behind script fields and calls: grenade arming, blast application, repair reserves and sustained energy use. | The repository describes itself as “Aim lag edition”; its version source reports `1.3.12`. It is a later source snapshot, not an independently verified unmodified retail executable. |
| **W — contemporary convenience-script description** | Lorne “Writer” Laliberte's script descriptions, preserved on a [repository page][writer]. The list dates `fast_faves.cs` 7.6 to 2001-01-02. | The author advertised selecting equipment in advance to speed station purchases. | The executable package and exact `fast_faves.cs` event handler were not inspected. The archive's upload/update date is not the script's publication date. |

The armor capacities, pack restrictions, shield calculation and repair calls were compared across B and E. Their agreement improves confidence in those preserved rules. It does not establish a chain of custody back to a particular retail installation. No mechanics from later games or unrelated gameplay modifications are used as evidence here.

### Evidence labels

- **Documented:** stated in M or P, with its date and page/section retained.
- **Verified in source:** visible in the pinned B/E implementation. This describes that source, not an untested claim about all historical servers.
- **Derived:** follows from named code paths and constants; assumptions are stated.
- **Unverified:** plausible recollection or incomplete trace, kept out of the factual baseline.
- **Long Feud decision:** an explicit project choice or proposed tuning value. Historical similarity does not make it a recovered rule.

## 2. Armor, hand slots and the backpack slot

### Confident historical findings

The manual places jets in every armor and connects them to the suit's rechargeable energy cell (p36). It describes an Energy Pack as improving recharge (p44). Its armor meter reaching zero kills the player; energy has its own meter (p38). [M][manual]

The preserved inventory code is explicit: **one backpack per armor**. `buyItem` replaces the mounted backpack, and `Item::giveItem` accepts a backpack only when that mount is empty. `$BackpackSlot = 1` is separate from `$WeaponSlot = 0`. Neither heavier armor nor a different backpack adds a second backpack mount. [B: `item.cs`, `buyItem`, `Item::giveItem`, slot constants][b-item]

Consequently, equipping a Shield Pack replaces an Energy Pack or another utility backpack. It does not remove armor jets. A shield can reduce the energy available for flight because they share a resource. This distinction is supported by both the armor definitions and the pack implementation. [B: `ArmorData.cs`, `PlayerData larmor/marmor/harmor`][b-armor]; [B: `item.cs`, `EnergyPackImage`, `ShieldPackImage`][b-item]

### Preserved base values

| Field | Light | Medium | Heavy | Source pointer |
|---|---:|---:|---:|---|
| Weapon capacity | 3 | 4 | 5 | `$MaxWeapons[larmor/marmor/harmor]` |
| Maximum damage capacity | 0.66 | 1.00 | 1.32 | `maxDamage` in each `PlayerData` |
| Maximum suit energy | 60 | 80 | 110 | `maxEnergy` in each `PlayerData` |
| Energy Pack allowed | Yes | Yes | Yes | `$ItemMax[armor, EnergyPack] = 1` |
| Shield Pack allowed | Yes | Yes | Yes | `$ItemMax[armor, ShieldPack] = 1` |
| Repair Pack allowed | Yes | Yes | Yes | `$ItemMax[armor, RepairPack] = 1` |
| Repair Kit carried | 1 | 1 | 1 | `$ItemMax[armor, RepairKit] = 1` |

All entries above are verified in [B: `ArmorData.cs`][b-armor], with matching values in [E: `ArmorData.cs`][e-armor]. Female light and medium entries have the same listed capacities in these copies.

The damage numbers are internal units. They are not evidence that the historical HUD displayed 66, 100 and 132 HP. Armor-specific `$DamageScale` tables also change damage received, so raw capacity ratios alone do not describe survival against every weapon. [B: `ArmorData.cs`, `$DamageScale`][b-armor]

### Manual discrepancy: heavy weapon capacity

The printed armor table on p41 says **3 / 4 / 4**, whereas the inspected base scripts say **3 / 4 / 5**. Retain both observations. This research does not identify the exact release or correction responsible for the difference. [M, p41][manual]; [B: `$MaxWeapons`][b-armor]

Long Feud's **3 / 5 / 4** capacity is intentional. Medium becomes the most flexible equipment carrier; heavy's advantage comes from durability and heavy weapons. Do not “correct” the user's capacity choice to match either historical table.

## 3. Energy Pack and Shield Pack

| Behavior | Verified implementation | Source |
|---|---|---|
| Baseline recharge | `Player::onAdd` sets recharge to 8. | [B: `player.cs`][b-player] |
| Energy Pack effect | Always triggered when mounted; its sustained image uses `maxEnergy = -3`, adding 3 energy per second. | [B: `item.cs`, `EnergyPackImage`, `EnergyPack::onMount`][b-item]; [E: `Player::updateImageState`][e-inventory] |
| Shield upkeep | Sustained image with `minEnergy = 4`, `maxEnergy = 9`; activation sets `shieldStrength = 0.012`. | [B: `item.cs`, `ShieldPackImage`, activation/deactivation callbacks][b-item] |
| Absorption | Available absorption is energy times shield strength. A sufficiently small hit spends energy and clears its damage value; a larger hit empties energy and leaves a remainder. | [B: `player.cs`, `Player::onDamage`][b-player] |
| Damage-type differences | Shrapnel and mortar multiply shield strength by 0.75. The shield branch excludes damage type `-1`. | [B: `player.cs`, `Player::onDamage`][b-player] |
| Overflow | Remaining damage proceeds through armor damage scaling and the normal health/death path. | [B: `player.cs`, `Player::onDamage`][b-player] |

The engine's ordinary recharge continues while an active sustained item spends energy. `ShapeBase::updateEnergy` adds recharge; `Player::updateImageState` subtracts the image's per-second cost. Therefore, **approximately 1 energy per second net loss** for an idle active shield is a derivation from 8 recharge and 9 upkeep in this source. Hits and jets add their own consumption; the minimum-energy threshold and tick ordering matter near empty. [E: `ShapeBase::updateEnergy`][e-shapebase]; [E: `Player::updateImageState`][e-inventory]; [E: `Player::updateMove`][e-player-update]

P records that the Energy Pack became always on rather than toggleable in v1.2. This is another reason to attach a date/source to a remembered mechanic. [P, Server Balance Changes][patch12]

**Do not infer a separate shield-health pool.** This implementation trades shared suit energy for absorbed damage. Likewise, disabling recharge while shielding would be a Long Feud rule, not a description of this inspected code. The game's design can choose that clearer resource rule without claiming exact replication.

## 4. Repair Pack, Repair Gun, Repair Kit and Repair Patch

The manual describes a Repair Pack that supplies a Repair Gun (p45), and a separately carried Repair Kit, limited to one and activated with H (p47). The gun repairs players and equipment; absent a nearby target it repairs its user. [M][manual]

| Item or behavior | Verified source finding | Exact pointer |
|---|---|---|
| Repair Pack equips its gun | Using an already mounted pack mounts `RepairGun` in the weapon slot. Unmounting/dropping the pack clears that gun. | [B: `item.cs`, `RepairPack::onUse`, `RepairPack::onUnmount`, `RepairPack::onDrop`][b-item] |
| Repair Gun consumes energy | Sustained image; `minEnergy = 3`, `maxEnergy = 10` per second gross. | [B: `item.cs`, `RepairGunImage`][b-item] |
| Another target | `RepairBolt::onAcquire` adds a repair rate of 0.1 to the target's automatic-repair rate. | [B: `baseProjData.cs`, `RepairBolt::onAcquire`][b-projectiles] |
| Self repair | The self-target branch adds a rate of 0.05. | [B: `baseProjData.cs`, `RepairBolt::onAcquire`][b-projectiles] |
| Release/completion | Release subtracts the contribution; completion stops the trigger. | [B: `baseProjData.cs`, `RepairBolt::onRelease`, `RepairBolt::checkDone`][b-projectiles] |
| Repair Kit | Consumes one item and calls `GameBase::repairDamage(player, 0.2)`. | [B: `item.cs`, `RepairKit::onUse`][b-item] |
| Repair Patch | A damaged player's collision with the pickup calls `repairDamage(player, 0.125)` and respawns the item. A separate inventory-use callback calls 0.1; these paths should not be conflated. | [B: `item.cs`, `RepairPatch::onCollision`, `RepairPatch::onUse`][b-item] |

### A repair call is not necessarily instantaneous healing

In the inspected engine, `ShapeBase::repairDamage` adds to `repairReserve`. `ShapeBase::updateDamage` pays that reserve into damage reduction at the data block's `repairRate`. The default is 0.1 per second; the inspected armor definitions and `PlayerData` constructor do not override it. Thus a full 0.2 kit takes nominally **about two seconds**, unless missing damage is smaller. It is unsafe to describe this kit as an instantaneous HP jump by reading the script method name alone. [E: `ShapeBaseData` constructor, `ShapeBase::repairDamage`, `ShapeBase::updateDamage`][e-shapebase]; [E: `PlayerData` constructor][e-player]; [B: armor definitions][b-armor]

This is a derivation from a preserved engine snapshot. It has not been timed against a hash-verified retail executable. The distinction between gradual reserve payout and immediate healing is established in the inspected implementation; exact behavior of every historical build is not.

### Range discrepancy and the custom medical tool

The manual describes a 3 m repair range; the preserved `RepairBolt` has `boltLength = 5.0`. Record this discrepancy instead of silently choosing one as universally original. [M, p45][manual]; [B: `RepairEffectData RepairBolt`][b-projectiles]

The inspected base item list does not define a separate medical gun: the repair system serves armor and equipment. Long Feud deliberately separates a **medical tool for living players** from a **repair tool for machinery and structures**. Both are available to light armor and consume a hand slot under the project design. Requiring a historical Repair Pack in addition would introduce an extra equipment cost; it should not appear accidentally while implementing the custom tool system.

## 5. Native favorites and convenience scripts

### What is confidently established

The manual documents five saved favorite sets, selection followed by Buy Favorites at a station, and inventory viewing away from a station (p58). [M][manual]

P adds favorite-buy shortcut keys in its Client Changes. It also records station timers, automatic kit/grenade replenishment and ammo-station healing in Server Balance Changes. These later additions must not be presented as if they were all established by the launch manual. [P][patch12]

In preserved server code, `remoteBuyFavorites` accepts a sequence of desired items, rate-limits calls to approximately half-second intervals, and sells/rebuys sequentially. Purchases can fail partway because of capacity, compatibility, availability or resource checks. This is evidence of a server-validated batch purchase, not an atomic all-or-nothing loadout transaction. [E: `item.cs`, `remoteBuyFavorites`, `buyItem`, `checkResources`][e-item]

`InventoryStation::onResupply` can suppress opening the inventory screen using `client.noEnterInventory`; this is independent of proving that a selected favorite automatically purchases itself on entry. A hidden GUI and an automatic purchase trigger are different mechanisms. [E: `station.cs`, `InventoryStation::onResupply`][e-stations]

### What the convenience-script record does and does not prove

W lists `fast_faves.cs` version 7.6, dated 2001-01-02, as speeding purchases through advance selection. The same author list contains separate automation scripts for repair kits and weapon handling. This supports the existence of client convenience layers around the native inventory system. [W][writer]

**Unverified:** the exact handler that caused `fast_faves.cs` to purchase, its station-entry detection method, and which configuration the user remembers. The description alone does not prove default native auto-buy, or that every client performed a refit merely by entering a station. Do not claim that the source file was inspected.

For Long Feud, an optional automatic application of the selected preset at a valid station is a **new convenience feature**. It must use the same eligibility, validation and refit completion path as an explicit request. Its trigger and preference behavior belong in [STATIONS_AND_LOADOUTS_SPEC.md](STATIONS_AND_LOADOUTS_SPEC.md), not in an unsupported historical assertion.

## 6. Stations: access, supplies, damage and remote equipment

The launch manual describes team-keyed stations activated by walking into them, inventory refitting, ammo resupply and repairable station equipment (p50). [M][manual]

The implementation gives a more precise account of the preserved rules:

| Concern | Verified source finding | Pointer |
|---|---|---|
| Fixed-station activation | Collision requires a player, compatible team or neutral station, enabled damage state and power. | [E: `station.cs`, `Station::onCollision`][e-stations] |
| Actual service target | A short 1.5 m line-of-sight query identifies the player served; general proximity alone is not the entire rule. | [E: `station.cs`, `Station::getTarget`][e-stations] |
| Remote activation | Deployable stations check compatible team and enabled state without the fixed station's generator-power test. | [E: `station.cs`, `DeployableStation::onCollision`][e-stations] |
| Armor changes | Full inventory shopping includes armor; the remote inventory list does not. | [E: `station.cs`, `setupShoppingList`, `$RemoteInvList`][e-stations] |
| Remote stock | The remote item list is restricted and omits inventory/ammo station packs. | [E: `station.cs`, `$RemoteInvList`][e-stations] |
| Automatic service | Resupply covers healing patches, grenades, a Repair Kit and ammunition for carried weapons. The repeated service path has an approximately 11 s cutoff. | [E: `station.cs`, `Station::itemsToResupply`, `resupply`, `InventoryStation::onResupply`][e-stations] |
| Resource accounts | Team purchasing energy and remote station energy are bookkeeping resources separate from a player's suit energy. | [E: `item.cs`, `teamEnergyBuySell`, `checkResources`][e-item] |
| Default account settings | This snapshot sets default team energy to `Infinite`; remote ammo/inventory start at 2500/3000. Existence of a purchasing system does not prove every session had a finite team budget. | [E: `game.cs`, `$DefaultTeamEnergy`, `$RemoteAmmoEnergy`, `$RemoteInvEnergy`][e-game] |
| Armor swap | `armorChange` performs a local position adjustment after changing armor, not a new-player spawn. | [E: `item.cs`, `buyItem`, `armorChange`][e-item] |
| Ownership change | Capture-and-hold tower logic can transfer ownership of a group containing equipment. This is not evidence that any enemy station is freely usable. | [E: `objectives.cs`, `TowerSwitch::onCollision`][e-objectives] |

### “Destroyed” does not mean the same lifecycle for every station

Permanent station damage and deployable deletion need separate treatment. The preserved pack code creates remote stations with the delete-on-destroy flag; the native `StaticBase` state-change path schedules their deletion. Thus, “all destroyed stations remain as indefinitely repairable wrecks” is not supported. Permanent base equipment can remain present for restoration; deployed equipment can disappear. [E: `item.cs`, deployable inventory/ammo station creation][e-item]; [E: `staticBase.cpp`, constructor and damage-state handling][e-static]

Likewise, three concepts should stay separate: suit energy, team purchasing energy and generator power. One is not evidence for the behavior of another. Long Feud v1 uses fixed base service stations without an economy or generator dependency; that is a scoped project choice, not a complete reproduction of this historical system.

**Unverified:** exact health, velocity, flag and recovery-reserve preservation through every historical armor-change path. The trace establishes a local refit, but these state invariants were not exhaustively followed or tested. Specify them directly for Long Feud rather than inheriting assumptions.

## 7. Weapons: projectile data, arming and blast behavior

### Preserved first-game projectile baseline

| Projectile | Fields in the preserved base data | Interpretation and limit |
|---|---|---|
| `ChaingunBullet` | `muzzleVelocity = 425`, `inheritedVelocityScale = 1.0`, finite `totalTime`, nonzero `aimDeflection` | A fast finite projectile, not automatically a hitscan ray. Original aim deflection uses randomness in the engine. |
| `DiscShell` | Muzzle 65; acceleration 5; terminal velocity 80; damage 0.5; blast radius 7.5; kickback strength 150; inheritance 0.5 | These are raw base data, not Long Feud HP or direct velocity-change values. |
| `GrenadeShell` | Damage 0.4; radius 15; kickback 150; elasticity 0.45; `liveTime = 1`; `totalTime = 30`; inheritance 0.5; owner grace 250 ms | `liveTime` sets an arming delay in the grenade implementation. It is not a one-second airborne fuse. |
| `MortarShell` | Damage 1.0; radius 20; kickback 250; elasticity 0.1; `liveTime = 2`; `totalTime = 30`; inheritance 0.5; owner grace 250 ms | Uses the same grenade-class arming/contact logic with different data. It is not a two-second airborne fuse. |

Source: [B: `baseProjData.cs`, named data blocks][b-projectiles]. Native projectile behavior: [E: `projectile.cpp`][e-projectile], [E: `projBullet.cpp`][e-bullet], [E: `projGrenade.cpp`][e-grenade], [E: `projRocketDumb.cpp`][e-rocket]. Weapon firing intervals and ammunition consumption belong to their image definitions in [B: `item.cs`][b-item]; a projectile table alone is not a complete weapon specification.

`maxLevelFlightDist` is 150 for the grenade and 275 for the mortar. It is a distance-setting convenience field, not a muzzle speed in metres per second. `setDataTypeGrenadeDist` converts it to speed using the square root of distance times the default terrain gravity. A port must inspect that setter before copying the numeric values into a velocity field. [B: `GrenadeShell`, `MortarShell`][b-projectiles]; [E: `FearDynamicDataPlugin.cpp`, `setDataTypeGrenadeDist`][e-data]

### Arming is distinct from a fuse

`Grenade::onAdd` sets `m_primerTime` using the data block's `liveTime`. `Grenade::serverProcess` primes the explosion after that time. Earlier contacts bounce; a contact after priming destroys/detonates the projectile. The separate total-time guard bounds its lifetime. `projSpecialTime` is used for simulation/trail intervals, not as an explosion fuse. [E: `projGrenade.cpp`, `Grenade::onAdd`, `Grenade::serverProcess`, client/trail updates][e-grenade]

This distinction changes gameplay. A shot still flying when it becomes armed continues until a later collision or lifetime termination. A design that explodes it at exactly the arming timestamp in free flight would be a different weapon. Owner grace, arming, contact response and maximum lifetime must remain separate fields in a new implementation.

### Velocity inheritance and predictable blast

`Projectile::onAdd` builds velocity from the projectile's forward muzzle velocity plus shooter velocity multiplied by `inheritedVelocityScale`. It then applies any configured aim deflection. That is evidence for a weapon-specific inheritance factor; it is not evidence that every original projectile inherits all player velocity. [E: `projectile.cpp`, initialization and `deflectProjectile`][e-projectile]

The inspected explosion path calculates an outward vector from the explosion to the target box center. It adjusts distance using the target's smallest bounding-box dimension, clamps the near distance, rejects targets at or beyond the radius, and uses `(radius - distance) / radius` as the falloff factor. It scales both damage and outward impulse by target coverage. [E: `explosion.cpp`, `Explosion::applyRadiusDamage`][e-explosion]

`ShapeBase::coverage` uses a line-of-sight test to the box center in this snapshot; it is not a modern multi-sample partial-cover model. `Player::onDamage` applies the impulse before processing shield/health damage. The radius-damage path has no unconditional shooter exemption, so self blast is not automatically free. [E: `shapebase.cpp`, `ShapeBase::coverage`][e-shapebase]; [B: `player.cs`, `Player::onDamage`][b-player]

The repeatable relationship between explosion position, distance, cover and impulse is a useful Long Feud reference. It does **not** justify describing all original weapon fire as deterministic: the original deflection path explicitly draws random values. Long Feud's repeatability, spread model, self-damage and collision details are specified separately in [WEAPONS_AND_COMBAT_SPEC.md](WEAPONS_AND_COMBAT_SPEC.md).

## 8. Long Feud decisions, separate from recovered facts

These entries record the current project direction, not historical claims and not completed implementation:

| Decision | Long Feud direction | Historical relationship |
|---|---|---|
| Equipment capacity | **Light 3 / Medium 5 / Heavy 4** hand slots. | Intentionally different from both the printed manual and preserved base script table. |
| Player HP | **100 / 150 / 200** for light/medium/heavy. | Project starting values; do not relabel the original internal damage units as these numbers. |
| Flight | Intrinsic jets for all armor classes. | Consistent with the core historical equipment distinction. |
| Utility backpack | One backpack slot on every armor class. | Consistent with the preserved single-pack rule. |
| Shield eligibility | Medium and heavy only. Active shield diverts damage to shared suit energy, with excess reaching HP. | Eligibility is custom; the shared-resource tradeoff has a historical basis. |
| Repair tool | Repairs machinery and structures; available to light and heavier armor; costs one hand slot. | Custom split of historical repair functionality. Do not silently add a mandatory Repair Pack cost. |
| Medical tool | Heals living players; available to light and heavier armor; costs one hand slot. | A separate tool is a project addition. |
| Medpack | A consumable carried outside hand/backpack capacity. | Related to the historical carried kit, but its amount, timing and replenishment follow the new combat spec. |
| HUD | Separate HP and suit-energy bars placed beside one another; shield state tied visibly to energy. | A readable presentation choice using separate resources. |
| Initial stations | Fixed base stations; no currency/economy or generator dependency in v1. | Scope reduction, not a claim about the full original base game. |
| Presets | Saved selections plus an optional automatic preset application at a valid station. | Native favorites are documented; the automatic trigger is a Long Feud convenience choice. |
| Refit semantics | Validate the entire selected loadout and apply through a defined station transaction. | A deliberate contract; the inspected historical favorite purchase loop could partially succeed. |
| Combat feel | Predictable blast and explicit projectile inheritance, arming and impact rules. | Inspired by source behavior; exact numerical replication has not been claimed. |

The current authoritative tuning and interaction details belong in the combat and station specifications linked above. Station durability, healing/refill rates, interaction duration and controls are not duplicated here, so a research note cannot silently become a competing implementation contract.

## 9. Outstanding verification and wording safeguards

| Open issue | Evidence still needed | Safe wording now |
|---|---|---|
| Exact retail revision represented by preserved files | Hash comparison with an identified installation/patch and its extracted data | “The inspected preserved base scripts specify…” |
| Heavy manual 4 versus script 5 | A dated correction, patch note or verified release comparison | Report the discrepancy; keep Long Feud's explicit 3/5/4 choice. |
| Repair range 3 m versus data block 5 m | A verified release comparison and native range behavior in that release | Cite each source separately; choose Long Feud's range explicitly. |
| Precise historical kit timing | A verified executable and timed experiment, or stronger source-build provenance | “The inspected engine pays repair reserves gradually; these constants imply about two seconds.” |
| Remembered automatic favorite purchase | The actual convenience-script source and the user's configuration | “Advance selection was advertised; the exact station-entry trigger was not verified.” |
| Historical refit state preservation | Complete source trace and/or controlled tests covering health, motion, flag and recovery reserves | “The script changes armor locally; preservation of every state field was not established.” |
| Exact original blast equivalence | Reproduction of geometry, coverage, damage type, impulse integration and tick behavior | “The source establishes distance/cover-dependent damage and outward impulse.” |

Do not turn the raw `repairDamage` call into an instantaneous-heal claim. Do not turn grenade `liveTime` into an airborne fuse. Do not treat a menu-suppression flag as proof of automatic buying. Do not describe an Energy Pack as the armor's only jet propulsion. These are the distinctions most likely to alter an otherwise plausible implementation.

## Source links

The code links below are pinned to commits so later repository edits cannot silently change this ledger. Function and data-block names are the primary pointers; line numbers can differ between the two preserved copies.

### Published instructions and convenience-script description

- [M: 1998 manual transcription][manual] — printed pp36, 38, 41, 44–45, 47, 50 and 58.
- [M: original manual PDF mirror][manual-pdf] — scan 19 covers printed pp36–37; scan 21 covers pp40–41; scan 23 covers pp44–45; scan 24 covers pp46–47; scan 26 covers pp50–51; scan 30 covers pp58–59.
- [P: v1.2 release notes, archive date 1999-02-05][patch12] — Client Changes and Server Balance Changes.
- [W: Writer's script descriptions][writer] — `fast_faves.cs` 7.6, 2001-01-02; package description preserved separately from the unavailable source trace.

### Preserved base scripts B

- [Armor and inventory capacities][b-armor].
- [Item, weapon-image, pack and consumable handlers][b-item].
- [Player recharge, shields and damage][b-player].
- [Projectile and repair-effect data][b-projectiles].

### Preserved engine and supplementary scripts E

- [Armor data][e-armor], [item and favorite handling][e-item], [station handling][e-stations], [game defaults][e-game], [objective ownership][e-objectives].
- [ShapeBase energy, damage, coverage and repair reserves][e-shapebase], [player data constructor][e-player], [player fixed updates][e-player-update], [sustained item consumption][e-inventory], [static equipment destruction][e-static].
- [Projectile initialization and deflection][e-projectile], [bullet movement][e-bullet], [grenade arming and collision][e-grenade], [disc/rocket movement][e-rocket], [blast damage and impulse][e-explosion], [range-field conversion][e-data].

[manual]: https://manualmachine.com/gamespc/tribes/1118780-user-manual/
[manual-pdf]: https://library.theexiled.pwnageservers.com/upload/Tribes/Lore/TribesManual.pdf
[patch12]: https://tribesarchive.org/t1/patches/1-2/
[writer]: https://library.theexiled.pwnageservers.com/file.php?id=450
[b-armor]: https://github.com/kingtomato/tribes.base/blob/2dbdc23d286cf240e34cca76b6002d85498c375c/scripts.vol/ArmorData.cs
[b-item]: https://github.com/kingtomato/tribes.base/blob/2dbdc23d286cf240e34cca76b6002d85498c375c/scripts.vol/item.cs
[b-player]: https://github.com/kingtomato/tribes.base/blob/2dbdc23d286cf240e34cca76b6002d85498c375c/scripts.vol/player.cs
[b-projectiles]: https://github.com/kingtomato/tribes.base/blob/2dbdc23d286cf240e34cca76b6002d85498c375c/scripts.vol/baseProjData.cs
[e-armor]: https://github.com/AltimorTASDK/TribesRebirth/blob/1105fd0890c19c13f816b91e51b9cf0658ffc63c/program/exe/base/scripts/ArmorData.cs
[e-item]: https://github.com/AltimorTASDK/TribesRebirth/blob/1105fd0890c19c13f816b91e51b9cf0658ffc63c/program/exe/base/scripts/item.cs
[e-stations]: https://github.com/AltimorTASDK/TribesRebirth/blob/1105fd0890c19c13f816b91e51b9cf0658ffc63c/program/exe/base/scripts/station.cs
[e-game]: https://github.com/AltimorTASDK/TribesRebirth/blob/1105fd0890c19c13f816b91e51b9cf0658ffc63c/program/exe/base/scripts/game.cs
[e-objectives]: https://github.com/AltimorTASDK/TribesRebirth/blob/1105fd0890c19c13f816b91e51b9cf0658ffc63c/program/exe/base/scripts/objectives.cs
[e-shapebase]: https://github.com/AltimorTASDK/TribesRebirth/blob/1105fd0890c19c13f816b91e51b9cf0658ffc63c/program/code/shapebase.cpp
[e-player]: https://github.com/AltimorTASDK/TribesRebirth/blob/1105fd0890c19c13f816b91e51b9cf0658ffc63c/program/code/player.cpp
[e-player-update]: https://github.com/AltimorTASDK/TribesRebirth/blob/1105fd0890c19c13f816b91e51b9cf0658ffc63c/program/code/playerUpdate.cpp
[e-inventory]: https://github.com/AltimorTASDK/TribesRebirth/blob/1105fd0890c19c13f816b91e51b9cf0658ffc63c/program/code/playerInventory.cpp
[e-static]: https://github.com/AltimorTASDK/TribesRebirth/blob/1105fd0890c19c13f816b91e51b9cf0658ffc63c/program/code/staticBase.cpp
[e-projectile]: https://github.com/AltimorTASDK/TribesRebirth/blob/1105fd0890c19c13f816b91e51b9cf0658ffc63c/program/code/projectile.cpp
[e-bullet]: https://github.com/AltimorTASDK/TribesRebirth/blob/1105fd0890c19c13f816b91e51b9cf0658ffc63c/program/code/projBullet.cpp
[e-grenade]: https://github.com/AltimorTASDK/TribesRebirth/blob/1105fd0890c19c13f816b91e51b9cf0658ffc63c/program/code/projGrenade.cpp
[e-rocket]: https://github.com/AltimorTASDK/TribesRebirth/blob/1105fd0890c19c13f816b91e51b9cf0658ffc63c/program/code/projRocketDumb.cpp
[e-explosion]: https://github.com/AltimorTASDK/TribesRebirth/blob/1105fd0890c19c13f816b91e51b9cf0658ffc63c/program/code/explosion.cpp
[e-data]: https://github.com/AltimorTASDK/TribesRebirth/blob/1105fd0890c19c13f816b91e51b9cf0658ffc63c/program/code/FearDynamicDataPlugin.cpp
