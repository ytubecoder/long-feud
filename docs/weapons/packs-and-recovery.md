# Packs, repair, and personal recovery

Historical source findings are separated from Long Feud decisions throughout this page. The [directory index](README.md) defines the B/E source pins. Fixed assets created by deployment packs are covered in [map-items](../map-items/README.md).

## 1. One backpack, intrinsic jets

The preserved inventory has a single `$BackpackSlot=1`. Buying or mounting a different backpack replaces the old one. Weapons/tools use mounted slot 0; the carried flag uses another slot. Heavier armor does not acquire a second backpack mount. Armor definitions contain their own jet/energy properties, so replacing an Energy Pack with a Shield Pack does not remove the suit's jets. [B `item.cs`, slots, `buyItem`, `Item::giveItem`][item]; [B `ArmorData.cs`][armor]

Long Feud retains one pack and intrinsic jets. Its first milestone provides only **Energy** and **Shield**, with Shield restricted to medium/heavy. Original base permits Shield on light as well; that historical rule must not undo the user's simpler class distinction.

## 2. Complete pack inventory

| Pack | Original allowed armor | Established role | Long Feud status |
| --- | --- | --- | --- |
| Energy Pack | All | Passive extra recharge; required for Laser Rifle use | First combat milestone |
| Shield Pack | All | Active energy-funded damage absorption | First milestone, medium/heavy only |
| Repair Pack | All | Supplies/mounts Repair Gun | Replaced by separate held Repair/Medical tools |
| Ammo Pack | All | Raises declared ammo/item capacity; carries excess rounds when dropped | Research/reference; not first milestone |
| Sensor Jammer Pack | All | Active sensor-suppression contribution | Later sensor gameplay |
| Deployable Inventory Pack | Medium/heavy | Deploys restricted remote inventory station | Later infrastructure |
| Deployable Ammo Pack | Medium/heavy | Deploys remote ammo station | Later infrastructure |
| Turret Pack | Medium/heavy | Deploys a remote turret | Later infrastructure |
| Camera Pack | All | Deploys remote camera | Later infrastructure |
| Pulse Sensor Pack | All | Deploys pulse sensor | Later sensor gameplay |
| Motion Sensor Pack | All | Deploys motion sensor | Later sensor gameplay |
| Deployable Sensor Jammer Pack | All | Deploys a stationary jammer | Later sensor gameplay |

These are the twelve backpack item types present in [B `item.cs`][item], with restrictions from [B `ArmorData.cs`][armor]. Carried **Sensor Jammer Pack** and **Deployable Sensor Jammer Pack** are separate items. The inspected base inventory does not establish an optical cloak pack, a second heavy backpack, or an additional jetpack slot.

Deployment uses a placement/action path and creates a persistent world object while consuming the pack. Those objects have their own ownership, power, damage, cap, and deletion rules; the carried pack's identity is not a sufficient specification for the deployed object. See [sensors, turrets, and deployables](../map-items/sensors-turrets-and-deployables.md).

## 3. Energy and Shield: gross cost versus net drain

| Original source field | Value | Meaning |
| --- | ---: | --- |
| Default player recharge | **8/s** | `Player::onAdd` recharge setting |
| Energy Pack sustained image | `maxEnergy=-3` | Adds **3/s** while mounted and triggered |
| Shield minimum / gross upkeep | **4 / 9 per second** | Source image activation threshold / resource spending |
| Shield strength | **0.012** | Raw damage absorbable per unit energy |
| Shrapnel/mortar shield adjustment | **0.75× strength** | These damage types consume energy less efficiently |
| Carried jammer upkeep | **10/s** | Gross sustained use |
| Carried jammer suppression contribution | **+20** | Added on activation, removed on deactivation |

Sources: [B `item.cs`, pack images/callbacks][item]; [B `player.cs`, `onAdd`, `onDamage`][player]. E's ordinary recharge and sustained-image spending are separate processes. An otherwise idle active Shield therefore has approximately **1 energy/s net drain** in that snapshot, derived from 8 recharge minus 9 upkeep; jets and incoming hits add costs. Energy Pack's contribution raises an otherwise idle player's recharge to approximately 11/s. These are source-specific derivations, not Long Feud's recharge contract. [E `shapebase.cpp`, `updateEnergy`][shape]; [E `playerInventory.cpp`, `updateImageState`][inventory]

Shield reduces damage through the shared suit energy pool, with overflow continuing into armor damage scaling. It does not create an independent health reservoir. The player damage callback applies impulse before shield absorption, so shielding does not remove blast movement. Long Feud preserves separate damage and impulse but deliberately disables recharge while Shield is active and makes self-blast bypass Shield. [B `player.cs`][player]; [Long Feud combat contract](../WEAPONS_AND_COMBAT_SPEC.md#5-one-shared-energy-pool)

Sensor suppression is not evidence of visual invisibility or universal immunity to every detector. Sensor types and suppression handling must be traced separately; [the map-items research](../map-items/sensors-turrets-and-deployables.md) documents those distinctions.

## 4. Ammo Pack: declaration versus transfer behavior

The B source declares these **additive capacities** when an Ammo Pack is mounted:

| Item pool | Additional capacity |
| --- | ---: |
| Bullets | 150 |
| Plasma | 30 |
| Discs | 15 |
| Launcher grenades | 15 |
| Mortar rounds | 10 |
| Mines | 5 |
| Hand grenades | 10 |
| Beacons | 10 |

`checkResources` consults `$AmmoPackMax` for the extra allowance. The dropping code attempts to move excess above the armor's normal capacity into the dropped pack, and pickup attempts to return that stored ammunition. This is more than a passive “double everything” multiplier. [B `item.cs`, `$AmmoPackMax`, `checkResources`, `AmmoPack::onDrop`, `checkPacksAmmo`][item]

**Unresolved implementation quirk:** the source lists eight `$AmmoPackItems`, while several transfer/fill loops iterate only seven entries. The numeric branch mapping for mines and mortar also does not align cleanly with the declared list. Thus the table establishes allowances, not proof that all eight pools transfer correctly through every drop/fill operation. Preserve that uncertainty instead of copying questionable index arithmetic into Long Feud. A later Ammo Pack should use named pools, explicit transfer rules, and capacity-clamping tests.

## 5. Repair Pack, gun, kit, and patch are different

| Original item | Verified function | Important limit |
| --- | --- | --- |
| Repair Pack | Mounting/using supplies `RepairGun`; dropping or replacing the pack removes its gun | Occupies the one backpack slot |
| Repair Gun | Gross **10 energy/s**, minimum **3**, authored bolt length **5** | Repairs both armor and assets in inspected scripts |
| Repair other target | Adds **0.1 raw damage units/s** to target repair rate | Requires acquisition and sustained connection |
| Self repair | Adds **0.05/s** | Separate acquisition branch |
| Repair Kit | Carries **one**; consumes item and adds **0.2** repair reserve | Does not prove an instantaneous 20-HP heal |
| Repair Patch | Damaged-player collision adds **0.125** repair reserve; inventory-use callback adds **0.1** | Different code paths; not the same item as the carried kit |

Sources: [B `item.cs`, repair callbacks][item]; [B `baseProjData.cs`, `RepairBolt::onAcquire`, `onRelease`, `checkDone`][proj]; [B armor capacities][armor].

E's repair effect seeks a ShapeBase target through a short LOS query and does not apply a team filter. The script acquisition callback likewise has no friendly-only check. If no other target is acquired at the start, it can enter self-repair mode for that activation; retargeting releases the effect. Long Feud's friendly-only structure repair and ally-only medical beam are explicit new policies, not recovered restrictions. [E `projRepair.cpp`, `RepairEffect::determineTarget`][repair]; [B `RepairBolt::onAcquire` and release callbacks][proj]

`ShapeBase::repairDamage` adds to a reserve, which `updateDamage` pays out at the shape's repair rate. With the inspected default **0.1/s**, a full 0.2 kit is nominally about **two seconds** of repair, subject to missing damage and state. The archived engine does not establish Long Feud's chosen interruption rule, fixed 35-HP amount, or separate medical tool. [E `shapebase.cpp`, constructor, `repairDamage`, `updateDamage`][shape]

The previous research ledger records the manual's three-meter repair range versus the source's five-unit bolt length. This page does not resolve that version discrepancy by inventing a patch date. [TRIBES_REFERENCE_RESEARCH.md](../TRIBES_REFERENCE_RESEARCH.md#4-repair-pack-repair-gun-repair-kit-and-repair-patch)

## 6. Long Feud contract to preserve

Keep the existing milestone's medical and repair tools in ordinary held slots, with no additional Repair Pack requirement. Keep H as the explicit personal-medkit action, one shared energy gauge, and HP as a separate bar. Do not give the player automatic self-healing merely because the historical repair gun could self-target. The current design's self-recovery routes are the medkit and a station.

If later packs are added, each must replace the single current pack, preserve validated loadout legality, and state what happens to active effects, over-cap ammunition, deployed objects, cooldowns, and energy on removal. Default presets should stay understandable. Pack research is not authorization to make the first station milestone depend on a complete sensor/economy/deployment system.

[item]: https://github.com/kingtomato/tribes.base/blob/2dbdc23d286cf240e34cca76b6002d85498c375c/scripts.vol/item.cs
[armor]: https://github.com/kingtomato/tribes.base/blob/2dbdc23d286cf240e34cca76b6002d85498c375c/scripts.vol/ArmorData.cs
[player]: https://github.com/kingtomato/tribes.base/blob/2dbdc23d286cf240e34cca76b6002d85498c375c/scripts.vol/player.cs
[proj]: https://github.com/kingtomato/tribes.base/blob/2dbdc23d286cf240e34cca76b6002d85498c375c/scripts.vol/baseProjData.cs
[shape]: https://github.com/AltimorTASDK/TribesRebirth/blob/1105fd0890c19c13f816b91e51b9cf0658ffc63c/program/code/shapebase.cpp
[inventory]: https://github.com/AltimorTASDK/TribesRebirth/blob/1105fd0890c19c13f816b91e51b9cf0658ffc63c/program/code/playerInventory.cpp
[repair]: https://github.com/AltimorTASDK/TribesRebirth/blob/1105fd0890c19c13f816b91e51b9cf0658ffc63c/program/code/projRepair.cpp
