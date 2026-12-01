# Map-equipment source ledger

**Inspected 1 December 2026.** These are primary implementation artifacts preserved by community repositories. They establish the contents of the pinned snapshots, not an authenticated retail release. Downloads used for analysis remain outside the repository; original code, models, sounds and game archives are not vendored here.

## Provenance

| Label | Pin | Limit |
|---|---|---|
| **B** — preserved base scripts | [`kingtomato/tribes.base`, `2dbdc23d286cf240e34cca76b6002d85498c375c`](https://github.com/kingtomato/tribes.base/tree/2dbdc23d286cf240e34cca76b6002d85498c375c/scripts.vol) | Community preservation of `scripts.vol`; exact original release and chain of custody remain unverified. |
| **E** — engine and bundled scripts | [`AltimorTASDK/TribesRebirth`, `1105fd0890c19c13f816b91e51b9cf0658ffc63c`](https://github.com/AltimorTASDK/TribesRebirth/tree/1105fd0890c19c13f816b91e51b9cf0658ffc63c) | Later source snapshot, version 1.3.12 / aim-lag edition. It must not be assumed binary-equivalent to the original executable. |
| **P** — contemporary change record | [Preserved v1.2 notes, 5 February 1999](https://tribesarchive.org/t1/patches/1-2/) | Describes changes to favorites and station service; not a retrieved, hash-verified patch. The existing [reference ledger](../TRIBES_REFERENCE_RESEARCH.md) records this history. |

No additional material from the Prima strategy guide was used for this equipment research.

## B-station

[`station.cs`](https://github.com/kingtomato/tribes.base/blob/2dbdc23d286cf240e34cca76b6002d85498c375c/scripts.vol/station.cs): `Station::onCollision`, `getTarget`, `weaponCheck`, `itemsToResupply`; full/remote station data; `setupShoppingList`; `InventoryStation::onResupply`; `VehicleStation::checkBuying`; `CommandStation::onResupply`.

SHA-256 `d0db13f72346fc5fd69fdc26f17895d9ebadaae977d076073fb02c99a4b95554`.

## E-station

[`station.cs`](https://github.com/AltimorTASDK/TribesRebirth/blob/1105fd0890c19c13f816b91e51b9cf0658ffc63c/program/exe/base/scripts/station.cs): comparison copy. It lacks several B occupancy, busy-state, weapon-unmount and remote-ammo binding changes. Do not claim both files implement identical service behavior.

## B-item

[`item.cs`](https://github.com/kingtomato/tribes.base/blob/2dbdc23d286cf240e34cca76b6002d85498c375c/scripts.vol/item.cs): `$TeamItemMax`; `isPlayerBusy`; `remoteBuyFavorites`; `buyItem`; `checkResources`; `teamEnergyBuySell`; deployable item data and placement functions; `checkDeployArea`.

SHA-256 `c6d022caf50c0412324e2c31250a42d09fde3924aac5d5e8c7054f5bc48180b9`.

## B-armor

[`ArmorData.cs`](https://github.com/kingtomato/tribes.base/blob/2dbdc23d286cf240e34cca76b6002d85498c375c/scripts.vol/ArmorData.cs): `$ItemMax` and `$MaxWeapons` for armor-specific item eligibility and carrying capacity. Camera/sensor packs are available across the listed armor classes; remote-station and turret packs require medium or heavy.

## B-static

[`staticshape.cs`](https://github.com/kingtomato/tribes.base/blob/2dbdc23d286cf240e34cca76b6002d85498c375c/scripts.vol/staticshape.cs): generator callbacks and data; `StaticShape::onDamage`, `shieldDamage`, `calcRadiusDamage`; flag stands and decorative/static shapes. The downloaded B and E copies are byte-identical: SHA-256 `2ce0120f9790f4cbb7e77079064a1d968c775ba9faae348d8fcdf05deb87c568`.

## B-sensor

[`sensor.cs`](https://github.com/kingtomato/tribes.base/blob/2dbdc23d286cf240e34cca76b6002d85498c375c/scripts.vol/sensor.cs): pulse, motion and suppression data; sensor power/damage/deployment callbacks. B adds shape/material validation fields to E's deployable definitions; the reported gameplay constants agree.

## B-turret

[`turret.cs`](https://github.com/kingtomato/tribes.base/blob/2dbdc23d286cf240e34cca76b6002d85498c375c/scripts.vol/turret.cs): fixed turret/camera/deployable constants, shield/recharge, power and operator callbacks. B's `RocketTurret::verifyTarget(%this,%target)` differs from E's one-argument script. E's inspected native caller supplies one argument; do not combine those pieces and claim a tested rocket targeting implementation.

## B-game

[`game.cs`](https://github.com/kingtomato/tribes.base/blob/2dbdc23d286cf240e34cca76b6002d85498c375c/scripts.vol/game.cs): default team purchasing energy, remote reserves, turret-density boxes and B's `$WaitThrowTime = 2` seconds. [`serverDefaults.cs`](https://github.com/kingtomato/tribes.base/blob/2dbdc23d286cf240e34cca76b6002d85498c375c/scripts.vol/serverDefaults.cs): `$Server::TeamDamageScale = 0` default; server settings can override it.

## B-objectives

[`objectives.cs`](https://github.com/kingtomato/tribes.base/blob/2dbdc23d286cf240e34cca76b6002d85498c375c/scripts.vol/objectives.cs): `TowerSwitch::onCollision`, recursive group team transfer and spawn/objective bookkeeping. This is mode-specific ownership logic.

## B-moveable

[`moveable.cs`](https://github.com/kingtomato/tribes.base/blob/2dbdc23d286cf240e34cca76b6002d85498c375c/scripts.vol/moveable.cs): `Elevator::onPower`, `Door::onPower`, path and trigger behavior. B and E are byte-identical: SHA-256 `c23d081a6cd1eb6085118667189ce73ccf3d9225aae0c7e169ddab40f35a7311`.

## B-repair

[`baseProjData.cs`](https://github.com/kingtomato/tribes.base/blob/2dbdc23d286cf240e34cca76b6002d85498c375c/scripts.vol/baseProjData.cs): `RepairBolt` and acquire/release/check callbacks; `turretCharge` and `Lightning::damageTarget`. Player-held pack and consumable distinctions are developed in [the existing reference ledger](../TRIBES_REFERENCE_RESEARCH.md) and [the combat contract](../WEAPONS_AND_COMBAT_SPEC.md).

## E-power

[`gamebase.cpp`](https://github.com/AltimorTASDK/TribesRebirth/blob/1105fd0890c19c13f816b91e51b9cf0658ffc63c/program/code/gamebase.cpp): `updatePowerCount`, `updatePowerClients`, `generatePower`. Establishes ancestor-group lookup, recursive propagation and generator-count behavior.

## E-static

[`staticBase.cpp`](https://github.com/AltimorTASDK/TribesRebirth/blob/1105fd0890c19c13f816b91e51b9cf0658ffc63c/program/code/staticBase.cpp): default damage thresholds, `updateState`, `setState`, deletion delay, damage-state callbacks and power dispatch.

## E-shape

[`shapebase.cpp`](https://github.com/AltimorTASDK/TribesRebirth/blob/1105fd0890c19c13f816b91e51b9cf0658ffc63c/program/code/shapebase.cpp): energy recharge, repair reserves, automatic repair, `destroyable` persistence and damage dispatch. The inspected file does not by itself establish enforcement of every authored `destroyable` flag.

## E-sensor

[`sensor.cpp`](https://github.com/AltimorTASDK/TribesRebirth/blob/1105fd0890c19c13f816b91e51b9cf0658ffc63c/program/code/sensor.cpp): sensor defaults and `detectItem` distance/movement/LOS tests. [`sensorManager.cpp`](https://github.com/AltimorTASDK/TribesRebirth/blob/1105fd0890c19c13f816b91e51b9cf0658ffc63c/program/code/sensorManager.cpp): suppression, team visibility and player detection fallback.

## E-turret

[`turret.cpp`](https://github.com/AltimorTASDK/TribesRebirth/blob/1105fd0890c19c13f816b91e51b9cf0658ffc63c/program/code/turret.cpp): `isTargetable`, `chooseTarget`, `detectItem`, manual/automatic firing and camera field of view. [`player.cs`](https://github.com/AltimorTASDK/TribesRebirth/blob/1105fd0890c19c13f816b91e51b9cf0658ffc63c/program/exe/base/scripts/player.cs): `Client::takeControl`, `checkControlUnmount`.

## E-repair

[`projRepair.cpp`](https://github.com/AltimorTASDK/TribesRebirth/blob/1105fd0890c19c13f816b91e51b9cf0658ffc63c/program/code/projRepair.cpp): `RepairEffect::determineTarget`, target retention/release and self-target fallback. Neither this acquisition path nor B's inspected repair callback contains a team restriction.

## Confidence gaps to carry forward

An identified retail executable and extracted scripts are still needed to settle exact version provenance, remote-ammo reserve behavior, the rocket verifier calling convention, authored invulnerability flags, repair timing under the original tick loop, and uncommon ownership/control races. The dossiers preserve those gaps rather than use community summaries to fill them with an apparently precise but mixed ruleset.
