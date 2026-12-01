# Stations, refitting and field resupply

**Historical reference.** All constants below describe the pinned sources in the [ledger](sources.md), unless explicitly labeled as a Long Feud decision. Current implementation authority remains [STATIONS_AND_LOADOUTS_SPEC.md](../STATIONS_AND_LOADOUTS_SPEC.md).

## 1. Stations are separate capabilities

| Device | Equipment access | Service / dependency | Raw `maxDamage` |
|---|---|---|---:|
| `InventoryStation` | Full inventory list plus armor items, subject to per-station `dontSell` restrictions. | Fixed-station power and team checks; repeated replenishment. | 1.0 |
| `AmmoStation` | No armor or weapon shopping interface. | Replenishes the carried loadout; fixed-station checks. | 1.0 |
| `DeployableInvStation` | Remote inventory list: weapons, ammunition and supported packs; no armor or further inventory/ammo station packs. | Team and enabled-state checks; local reserve. | 0.25 |
| `DeployableAmmoStation` | Field replenishment, not class changes. | Team and enabled-state checks; reserve behavior is version-sensitive below. | 0.25 |
| `CommandStation` | Grants command access. | Enables controlled use of friendly turrets, not loadout changes. | 1.0 |
| `VehicleStation` | Scout, light APC and heavy APC purchase items. | Requires a separate usable vehicle pad. | 1.0 |
| `VehiclePad` | No walking-up shopping interface of its own. | Creation location, clearance, power and condition are checked separately. | 1.0 |

Source: named data blocks and shopping lists in [B-station](sources.md#b-station). The remote list includes the mortar item, but armor compatibility still applies; a light player does not gain heavy-weapon eligibility by visiting a remote station. These are damage capacities, not displayed HP. The [damage dossier](power-and-repair.md) explains the lower disabling/destruction thresholds.

## 2. Original access and service sequence

The B fixed-station collision path requires an available station target, a player who is not firing/reloading, a matching team or neutral station, enabled condition and generator power. It then activates the station. A separate `Station::getTarget` query looks 1.5 world units from the station in its prescribed direction and accepts a non-AI player. The interaction is therefore directional, model/placement-dependent contact service; a generic radius around the object's origin is not equivalent. [B-station, `Station::onCollision`, `getTarget`; B-item, `isPlayerBusy`](sources.md)

Activation animation completion begins the service loop. Inventory service associates the player and station, constructs the allowed shopping list, and normally opens inventory UI. `client.noEnterInventory` can suppress that screen. B also remembers the entrant and temporarily unmounts the held weapon, restoring it when service ends; ammunition service follows a corresponding release path. These safeguards are absent from the E station copy. Avoid presenting either snapshot's details as universal across all patches. [B-station](sources.md#b-station), [E-station](sources.md#e-station)

Remote-station collision uses compatible-team and enabled-state checks without the fixed station's generator requirement. Deployment starts after a scheduled one-second delay and an animation; that is not proof of an exactly one-second total ready time. The station's own service implementation still needs its target and deployed state. [B-station, `DeployableStation::*`, remote `onAdd`/`onActivate`](sources.md#b-station)

Power loss, disability, destruction or leaving the target relationship interrupts access. The client shopping state, station reference and controlled object need release. There is no evidence here for Long Feud's three-second damage exclusion, enemy-proximity contest rule, 0.35-second atomic refit or 2 m/s service limit; those are deliberate project rules.

## 3. Armor changes and favorites

Full stations expose armor items; remote inventory stations do not. Purchases remain subject to allowed-item lists, armor capacities, weapon count, pack slot, team limits and the relevant resource account. In the inspected scripts, changing armor is a local refit through `buyItem`/`armorChange`, not permission to select another class anywhere in the world. [B-item](sources.md#b-item), [B-station](sources.md#b-station)

Favorites are a server-checked batch of requests. `remoteBuyFavorites` rate-limits requests to roughly half-second intervals, sells eligible existing items, then purchases the submitted list sequentially. Some requests may fail after others have succeeded. A favorite is therefore not an all-or-nothing transaction in this implementation. The launch/manual and v1.2 history, plus contemporary advance-selection scripts, are already recorded in [TRIBES_REFERENCE_RESEARCH.md](../TRIBES_REFERENCE_RESEARCH.md#5-native-favorites-and-convenience-scripts).

A suppressed inventory screen does not by itself prove automatic favorite buying. Long Feud intentionally provides saved presets, explicit F refitting and optional automatic application through one validated transaction. Preserve that convenience without importing the historical possibility of a partially purchased preset.

## 4. What replenishment actually does

The service loop calls `Station::itemsToResupply`, then repeats at 0.5-second scheduled intervals while replenishment remains useful. It stops repeated supply after the elapsed-entry check exceeds 11 seconds. Calls occur around animation and scheduler boundaries, so these values do not establish an exact player-visible session duration. [B-station, `AmmoStation::onResupply`, `resupply`](sources.md#b-station)

| Each replenishment pass attempts | Quantity | Conditions |
|---|---:|---|
| Repair reserve | 0.06 internal damage units | Player is damaged and resource checks allow it. |
| Hand grenades | 2 | Limited by armor/item capacity. |
| Repair Kit | 1 | Limited to permitted carried count. |
| Chaingun ammunition | 20 | Corresponding weapon is carried. |
| Plasma ammunition | 5 | Corresponding weapon is carried. |
| Grenade-launcher ammunition | 2 | Corresponding weapon is carried. |
| Disc ammunition | 2 | Corresponding weapon is carried. |
| Mortar ammunition | 2 | Corresponding weapon is carried. |

Source: [B-station, `Station::itemsToResupply`, `AmmoStation::resupply`](sources.md#b-station). The helper can handle other items, but this particular automatic list does not include mines or beacons. Do not confuse a helper's possible arguments with the items actually requested by the loop.

The 0.06 healing operation adds repair reserve through `repairDamage`; the engine pays that reserve down over time. It is not an immediate 6-HP grant. The default reserve payout is 0.1 internal damage units per second in E, and automatic repair is another path. Consequently, multiplying 0.06 by two calls per second does not alone establish actual healing throughput. [E-shape](sources.md#e-shape)

B additionally records a two-second grenade/mine throw delay around station use through `$WaitThrowTime` and player timestamps. This is a snapshot-specific anti-abuse rule; do not insert it into Long Feud without a separate decision. [B-game](sources.md#b-game), [B-item](sources.md#b-item)

## 5. Supply energy is not generator power

The scripts maintain a team purchasing account and local remote-station accounts. Purchases debit the appropriate account; eligible sales credit it. Neither is the player's rechargeable jet/weapon battery. Generator power is a separate group-availability relationship, described in [power-and-repair.md](power-and-repair.md). [B-item, `teamEnergyBuySell`, `checkResources`](sources.md#b-item)

| Preserved setting | Value | Interpretation |
|---|---:|---|
| Default team purchasing energy | `Infinite` | The economic machinery exists even when its default account is unlimited. |
| Remote inventory starting reserve | 3000 | Local purchasing units, not suit energy or generator output. |
| Remote ammo starting reserve | 2500 | Assigned in both mirrors; actual debit path differs. |

Source: [B-game](sources.md#b-game). In B, `DeployableAmmoStation::onActivate` explicitly binds `player.Station` to the remote ammo station. Resource checks and debits can then select its local reserve. E assigns a reserve to the object but lacks that binding in the corresponding path. Its presence as a constant alone does not establish depletion behavior. A future historical reproduction must choose and test a specific script/executable combination; this research does not resolve the popular recollection of unlimited remote ammo by silently merging variants. [B-station](sources.md#b-station), [E-station](sources.md#e-station)

An exhausted station is not necessarily structurally disabled, and repair is not a demonstrated way of replenishing its purchasing reserve. Model those states independently.

## 6. Command and vehicle stations

Command service sets a player's `CommandTag`. `Client::takeControl` checks team, current operator, enabled condition and power for fixed devices. Cameras are exempt from needing command-station access; cameras and remote turrets are exempt from fixed-generator power checks. Remote turrets still require command access in this source. Leaving service or losing authorization returns control through the release paths. [B-station](sources.md#b-station), [E-turret](sources.md#e-turret)

Vehicle service finds a `VehiclePad` in the terminal's group. The purchasing path requires the pad to be powered and enabled, and checks a box using the arguments `6, 5, 14, 1` for vehicles, players and items. These are collision-query arguments; do not relabel them as a proven 6-by-5-by-14 building footprint without tracing the query's extent convention. A controlled vehicle blocks replacement; an eligible unattended vehicle can be replaced through fade and purchase bookkeeping. New and replacement creation paths use different busy/fade timing, approximately three and five seconds respectively. [B-station, `VehicleStation::onBuyingVechicle`, `checkBuying`](sources.md#b-station)

The default team vehicle caps are three scouts, two light APCs and one heavy APC. Those are item limits, not a guarantee that every mission offers all three vehicles. Map-specific `dontSell` and missing pads can restrict availability. [B-item](sources.md#b-item), [B-station](sources.md#b-station)

## 7. What to carry into Long Feud

The existing specification already captures the useful class-change pattern: choose in advance, reach friendly infrastructure, apply a clear preset quickly, and recover through equipment that can be attacked and repaired. Its fixed, persistent stations deliberately omit historical purchasing accounts, remote stations, command mode and generators.

If field logistics is added later, define a remote station as a separate capability: no armor changes, an explicit allowed catalog, an explicit reserve policy and a clear replacement/destruction lifecycle. Decide whether its depletion should be numeric or whether a simpler use-count/cooldown model serves the game. Do not expose a hidden account that appears unlimited until a battle unexpectedly empties it.

Before a faithful station recreation, capture an original-client visit to every station type, time animation and replenishment, test competing users, and verify release on power loss, death and ownership change. Exact preservation of player health, flag, velocity and repair reserve across original armor swaps remains unproven; Long Feud's transaction contract must own those guarantees.
