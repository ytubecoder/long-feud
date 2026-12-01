# Weapons and equipment research

Research snapshot: **2026-12-01**. This directory covers the original **Starsiege: Tribes / Tribes 1** arsenal, carried equipment, and the interactions that matter to Long Feud. It adds research and future specifications, not runtime features.

## Reading order

| Document | Purpose |
| --- | --- |
| [Original arsenal](original-arsenal.md) | All eight ordinary T1 weapons, projectile behavior, energy costs, armor restrictions, and damage/impulse interpretation |
| [Throwables and targeting](throwables-and-targeting.md) | Hand grenades versus launcher grenades, mines, beacons, laser designation, ballistic assistance, and the requested laser-finder music cue |
| [Packs and recovery](packs-and-recovery.md) | The single backpack slot, twelve pack types, repair gun/kit/patch distinctions, and resource interactions |
| [Future Long Feud expansion](long-feud-expansion.md) | Concrete proposed behavior for the researched items beyond the existing first combat milestone |
| [Original source values](original-t1-values.json) | Selected factual constants with immutable source pins; **not a runtime balance configuration** |

The authoritative first implementation contract remains [WEAPONS_AND_COMBAT_SPEC.md](../WEAPONS_AND_COMBAT_SPEC.md). It deliberately uses light/medium/heavy **3/5/4 held slots**, HP **100/150/200**, heavy-only mortar, one pack, separate repair/medical tools, predictable blast movement, and a simplified station system. The original source's different values must not overwrite those decisions. [Stations and loadouts](../STATIONS_AND_LOADOUTS_SPEC.md) owns refitting; [map-items research](../map-items/README.md) owns fixed/deployed infrastructure.

## What exists in the game

Inspection of the current repository finds one generic finite-speed projectile in [public/game.js](../../public/game.js): 125 m/s plus full shooter velocity, 0.24 s firing cooldown, six-second lifetime, practice-target and terrain impacts. There is no actor HP, radial damage, ammo inventory, explosive impulse, laser targeter, grenade/mine deployment, or pack/kit state there. The existing model and sound therefore do not establish a functioning original-style disc weapon.

[public/physics.js](../../public/physics.js) already implements directed grounded walking when ski is released and momentum-preserving skiing/air movement. Combat must preserve that change while allowing an explosion to detach grounded contact. [public/input.js](../../public/input.js) still binds number keys to suit changes; the station/combat specs replace that behavior when implemented. The current [HUD](../../public/index.html) shows jet energy but lacks the specified HP and equipment displays. This audit describes source inspected on the research date, not every later branch.

## Evidence rules

**B — preserved base scripts:** `kingtomato/tribes.base`, commit `2dbdc23d286cf240e34cca76b6002d85498c375c`, directory `scripts.vol/`. This is community-preserved first-game implementation material, not a hash-verified retail installation.

**E — preserved engine snapshot:** `AltimorTASDK/TribesRebirth`, commit `1105fd0890c19c13f816b91e51b9cf0658ffc63c`, `program/code/` and `program/exe/base/scripts/`. Its provenance includes the repository's “Aim lag edition” description and version `1.3.12`; use it to explain inspected behavior without claiming every original release behaved identically. Full provenance and manual discrepancies are in [TRIBES_REFERENCE_RESEARCH.md](../TRIBES_REFERENCE_RESEARCH.md).

Each page distinguishes **source fields**, **derived behavior**, and **Long Feud proposals**. Internal damage units are not displayed HP. A property named `liveTime` has different meanings for different projectile classes. A nominal trajectory solution is not proof that a wall does not block the arc. Sources named `Tool` and `Weapon` can share a mounted slot while counting differently toward inventory capacity.

No original game code, models, textures, sound samples, or commercial music are included in this research directory. The JSON contains selected measurements and source references. Original implementation artifacts were inspected outside the repository.

## Principal source files

| Source | Stable link and symbols |
| --- | --- |
| Weapon/equipment definitions | [B `item.cs`](https://github.com/kingtomato/tribes.base/blob/2dbdc23d286cf240e34cca76b6002d85498c375c/scripts.vol/item.cs): item/image definitions, `checkResources`, `remoteThrowItem`, pack callbacks |
| Projectile constants | [B `baseProjData.cs`](https://github.com/kingtomato/tribes.base/blob/2dbdc23d286cf240e34cca76b6002d85498c375c/scripts.vol/baseProjData.cs) |
| Armor compatibility and capacity | [B `ArmorData.cs`](https://github.com/kingtomato/tribes.base/blob/2dbdc23d286cf240e34cca76b6002d85498c375c/scripts.vol/ArmorData.cs) |
| Damage pipeline | [B `player.cs`](https://github.com/kingtomato/tribes.base/blob/2dbdc23d286cf240e34cca76b6002d85498c375c/scripts.vol/player.cs), `Player::onDamage`; [E `explosion.cpp`](https://github.com/AltimorTASDK/TribesRebirth/blob/1105fd0890c19c13f816b91e51b9cf0658ffc63c/program/code/explosion.cpp), `Explosion::applyRadiusDamage` |
| Resource/fire state machine | [E `playerInventory.cpp`](https://github.com/AltimorTASDK/TribesRebirth/blob/1105fd0890c19c13f816b91e51b9cf0658ffc63c/program/code/playerInventory.cpp), `setImageState`, `updateImageState`, `fireImageProjectile` |
| Throwable and target definitions | [B `Mine.cs`](https://github.com/kingtomato/tribes.base/blob/2dbdc23d286cf240e34cca76b6002d85498c375c/scripts.vol/Mine.cs), [B `beacon.cs`](https://github.com/kingtomato/tribes.base/blob/2dbdc23d286cf240e34cca76b6002d85498c375c/scripts.vol/beacon.cs) |

The source links are immutable commit references. Function names and data-block names provide navigation even when a host changes its line numbering.
