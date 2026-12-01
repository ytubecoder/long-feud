# Original T1 arsenal: measured behavior and design implications

Use the [source provenance](README.md#evidence-rules) and [machine-readable values](original-t1-values.json) with this page. **B** means the pinned base scripts; **E** means the pinned engine snapshot. All numbers below are historical source values or explicitly identified derivations, not Long Feud tuning.

## 1. Inventory and compatibility

The eight ordinary weapons in the inspected base inventory are **Blaster, Chaingun, Disc Launcher, Plasma Gun, Grenade Launcher, Mortar, Laser Rifle, and ELF Gun**. Repair Gun is supplied through the Repair Pack. Targeting Laser is a separate `Tool` classification. In B, ordinary weapons count against armor's 3/4/5 capacities; `Tool` does not pass that weapon-count check. Both nevertheless mount in slot 0, so designation replaces the currently held gun while active. [B `item.cs`, `checkResources`, `Tool::onUse`][item]

| Item | Light | Medium | Heavy | Historical ammunition/capacity without Ammo Pack |
| --- | --- | --- | --- | --- |
| Blaster | Yes | Yes | Yes | Suit energy |
| Chaingun | Yes | Yes | Yes | Bullet: **100 / 150 / 200** |
| Disc Launcher | Yes | Yes | Yes | Disc: **15 / 15 / 15** |
| Plasma Gun | Yes | Yes | Yes | Plasma: **30 / 40 / 50** |
| Grenade Launcher | Yes | Yes | Yes | Launcher grenade: **10 / 10 / 15** |
| Mortar | No | No | Yes | **10** on heavy |
| Laser Rifle | Yes | No | No | Suit energy; mounted Energy Pack required |
| ELF Gun (`EnergyRifle`) | Yes | Yes | Yes | Suit energy |
| Targeting Laser | Yes | Yes | Yes | Suit energy; no ordinary weapon-capacity cost |

Compatibility and ammo capacities come from [B `ArmorData.cs`][armor]. The source declares nonzero mortar-ammo capacities for lighter armor but disallows the mortar itself; an ammunition-table entry is not permission to equip that weapon. `LaserRifle::onUse` checks the Energy Pack, and dropping that pack unmounts an equipped rifle. [B `item.cs`][item]

## 2. Projectile and beam baseline

Damage is in **internal damage units**. Light/medium/heavy damage capacities are 0.66/1.00/1.32, with additional damage-type multipliers. `kickBackStrength` is an input to a force/impulse path, not a direct number of m/s. Source distances and speeds belong to the original simulation; Long Feud's explicit SI-unit configuration is separate. [B `ArmorData.cs`][armor]; [E explosion pipeline][explosion]

| Weapon | Motion and life | Raw damage / area / impulse field |
| --- | --- | --- |
| Blaster | Finite bolt: speed **200**, inheritance **0.5**, full-strength `liveTime` **1.125 s**, total **2 s** | **0.125** impact; no authored blast impulse |
| Chaingun | Finite bullet: **425**, inheritance **1.0**, total **1.5 s**, angular deflection **0.005** | **0.11** impact; no authored blast impulse |
| Disc | Straight rocket class: muzzle **65**, acceleration **5**, terminal **80**, inheritance **0.5**, total **6.5 s** | **0.5**, radius **7.5**, kickback **150** |
| Plasma | Finite bolt: **55**, inheritance **0.3**, total **3 s**, `liveTime` **2 s** | **0.45**, radius **4**; no nonzero kickback field authored |
| Grenade Launcher | Ballistic, elasticity **0.45**, inheritance **0.5**, arming **1 s**, total **30 s** | **0.4**, radius **15**, kickback **150** |
| Mortar | Ballistic, elasticity **0.1**, inheritance **0.5**, arming **2 s**, total **30 s** | **1.0**, radius **20**, kickback **250** |
| Laser Rifle | Immediate damage ray; visible beam **0.5 s** | Energy-derived damage, conversion **0.007**; no impulse |
| ELF | Sustained effect; nominal reach **40**, cone field **35°** | **0.06 damage/s** plus **60 target energy/s** drained |

Source: [B `baseProjData.cs`][proj]. The grenade/mortar `maxLevelFlightDist` values **150 / 275** become muzzle speeds through `sqrt(range × 20)` in E's data parser: approximately **54.77 / 74.16**. They are level-ground ideal ballistic distances under the assumed gravity, not guaranteed range over arbitrary elevation, with inherited motion, or through obstacles. [E `FearDynamicDataPlugin.cpp`, `setDataTypeGrenadeDist`][data]

### Image timing is a state machine

| Weapon | `fireTime` | `reloadTime` | Other authored timing/resource fields |
| --- | ---: | ---: | --- |
| Blaster | 0.3 | 0 | Minimum energy **5**, shot requests up to **6** |
| Chaingun | 0.2 | 0 | Spin-up **0.5**, spin-down **3** |
| Plasma | 0.5 | 0.1 | One plasma round per shot |
| Grenade Launcher | 0.5 | 0.5 | One launcher round per shot |
| Mortar | 2.0 | 0.5 | One mortar round per shot |
| Disc | 1.25 | 0.25 | Special disc state, spin-up **0.25** |
| Laser Rifle | 0.5 | 0.1 | Minimum energy **10**, shot requests up to **60** |
| ELF | Sustained | 0.2 | Minimum energy **3**, gross use **11/s** |

Source: [B `item.cs`, weapon image blocks][item]. These are **fields, not interchangeable fire intervals**. E moves ordinary weapons through fire and reload states, discs through an additional spin-up state, and the chaingun through spinning states. State-transition/tick timing must be checked before asserting measured cadence. In E, energy availability uses a strict `energy > minEnergy` comparison. [E `playerInventory.cpp`][inventory]

## 3. Individual roles and important interactions

**Disc Launcher.** A visible projectile and substantial area impulse make both aerial direct hits and ground splash relevant. The shooter is not exempt from the explosion enumeration. Radius damage evaluates distance and cover, then passes momentum into `Player::onDamage`. The original has no special “disc jump” button in this path: a nearby explosion provides the movement. The full health/height trade follows damage scaling, distance, cover, and actor mass; a kickback field of 150 is not a 150 m/s launch. [E `explosion.cpp`][explosion]; [B `player.cs`][player]

**Chaingun.** This is a moving bullet with full shooter-velocity inheritance and random angular spread in the inspected engine, not a zero-time hitscan ray. Leading an airborne opponent and sustaining the gun's spin are meaningful. Long Feud deliberately chooses deterministic spread; that is a reproducibility decision, not a recovered original rule. [B projectile data][proj]; [E `projectile.cpp`, `deflectProjectile`][projectile]; [E `projBullet.cpp`][bullet]

**Plasma Gun.** Its much slower bolt and small blast distinguish it from both bullets and the wider disc explosion. The source's armor multipliers reduce plasma damage to **0.6× on medium and 0.4× on heavy**, versus 1× on light. Do not compare raw 0.45 plasma damage directly with 0.5 disc damage and infer equivalent effectiveness. Plasma's missing kickback field resolves to the projectile default of zero in E; area damage alone does not make every weapon a jump weapon. [B armor data][armor]; [B projectile data][proj]; [E projectile constructor][projectile]

**Grenade Launcher and Mortar.** Their `liveTime` is an arming threshold. They bounce before armed contact; an armed contact detonates, and maximum lifetime is an independent termination path. `projSpecialTime` controls trail-puff timing, not an explosion delay. The mortar has a longer arming interval, stronger explosion, larger radius, less bounce, and a heavy-armor restriction. A shell still airborne at the arming threshold does not simply burst at that moment. [E `projGrenade.cpp`, `onAdd`, `serverProcess`, `processSurface`][grenade]

**Blaster.** Energy ammunition makes it a fallback when carried rounds run out, at the cost of competing with movement energy. In E, its direct-hit damage fades between its `liveTime` and `totalTime`. The default projectile `setEnergy` ignores the paid-energy argument, so the laser's partial-charge formula must not be generalized to the blaster. [E `projBullet.cpp`, `applyBaseDamage`][bullet]; [E `projectile.cpp`, `setEnergy`][projectile]

**Laser Rifle.** E consumes `P = min(availableEnergy, 60)` and passes both P and `P/60` to the laser when below full charge. The resulting raw damage is **`0.007 × P² / 60`** for P≤60: 30 energy yields 0.105, 60 yields 0.42. This is a derived property of the inspected snapshot, not a claim about every retail patch. The damage ray stops at the first obstruction and is capped by terrain `visibleDistance`, at most 4000; the beam's visible lifetime does not delay the hit. B adds a 30% laser head-hit bonus, with additional quadrant conditions on heavy, before armor damage scaling. [E `playerInventory.cpp`, `fireImageProjectile`][inventory]; [E `projLaser.cpp`, `setEnergy`, `onAdd`][laser]; [B `Player::onDamage`][player]

**ELF Gun.** The script applies modest HP damage and independently subtracts target energy. It therefore threatens jets, shields, and energy weapons, not merely the target's HP. E attempts direct line acquisition, then a cone acquisition with obstruction checks. The source code is more specific than “automatic aim,” and should not be copied as an undocumented aim-assist rule. The damage callback has no explicit team test around the energy subtraction; team damage policy alone is insufficient evidence that friendly energy is protected. [B `Lightning::damageTarget`][proj]; [E `projLightning.cpp`, `determineTarget`, `serverProcess`][lightning]

## 4. Damage and movement must remain separate

E's radius pipeline calculates a distance/coverage scale for both damage and outward momentum. Its adjusted bounding-box distance differs from Long Feud's proposed capsule-surface distance. B applies player impulse **before** its friendly-damage multiplier and shield/armor processing. Consequently, setting team HP damage to zero does not by itself prove zero friendly push in that implementation. [E explosion][explosion]; [B player damage][player]

Original shielding also does not remove the applied impulse. The inspected shield branch includes self-blast except excluded damage types; Long Feud intentionally makes self-blast bypass Shield to preserve a health cost. These are examples where reproducing the visual weapon while silently changing a resource rule changes movement strategy.

Long Feud keeps explicit HP damage, blast velocity change, mass factor, cover, owner grace, friendly policy, and shield policy as separate configuration/logic concerns. The current [combat specification](../WEAPONS_AND_COMBAT_SPEC.md) is the implementation authority: do not replace its capsule contract, 3/5/4 slots, projectile tuning, or walking-contact exception with the archive's fields.

[item]: https://github.com/kingtomato/tribes.base/blob/2dbdc23d286cf240e34cca76b6002d85498c375c/scripts.vol/item.cs
[armor]: https://github.com/kingtomato/tribes.base/blob/2dbdc23d286cf240e34cca76b6002d85498c375c/scripts.vol/ArmorData.cs
[proj]: https://github.com/kingtomato/tribes.base/blob/2dbdc23d286cf240e34cca76b6002d85498c375c/scripts.vol/baseProjData.cs
[player]: https://github.com/kingtomato/tribes.base/blob/2dbdc23d286cf240e34cca76b6002d85498c375c/scripts.vol/player.cs
[explosion]: https://github.com/AltimorTASDK/TribesRebirth/blob/1105fd0890c19c13f816b91e51b9cf0658ffc63c/program/code/explosion.cpp
[inventory]: https://github.com/AltimorTASDK/TribesRebirth/blob/1105fd0890c19c13f816b91e51b9cf0658ffc63c/program/code/playerInventory.cpp
[data]: https://github.com/AltimorTASDK/TribesRebirth/blob/1105fd0890c19c13f816b91e51b9cf0658ffc63c/program/code/FearDynamicDataPlugin.cpp
[projectile]: https://github.com/AltimorTASDK/TribesRebirth/blob/1105fd0890c19c13f816b91e51b9cf0658ffc63c/program/code/projectile.cpp
[bullet]: https://github.com/AltimorTASDK/TribesRebirth/blob/1105fd0890c19c13f816b91e51b9cf0658ffc63c/program/code/projBullet.cpp
[grenade]: https://github.com/AltimorTASDK/TribesRebirth/blob/1105fd0890c19c13f816b91e51b9cf0658ffc63c/program/code/projGrenade.cpp
[laser]: https://github.com/AltimorTASDK/TribesRebirth/blob/1105fd0890c19c13f816b91e51b9cf0658ffc63c/program/code/projLaser.cpp
[lightning]: https://github.com/AltimorTASDK/TribesRebirth/blob/1105fd0890c19c13f816b91e51b9cf0658ffc63c/program/code/projLightning.cpp
