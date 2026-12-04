# Future Long Feud arsenal expansion

**Proposed later implementation brief, not current runtime behavior and not a replacement for the first combat milestone.** Complete the existing [combat/station contract](../WEAPONS_AND_COMBAT_SPEC.md) first. The original evidence supporting these roles is in [the arsenal](original-arsenal.md), [throwables and targeting](throwables-and-targeting.md), and [packs and recovery](packs-and-recovery.md). Numerical values on this page are new starting values to test.

## 1. Preserve the core rules

Light carries **3**, medium **5**, heavy **4** held items. One pack, intrinsic jets, existing HP progression, predictable walking/skiing behavior, and heavy-only mortar remain fixed. Adding options does not increase capacity or change the default presets automatically. New held weapons and the laser finder each cost one held slot; hand grenades, mines, beacons, and the existing one medkit are separate finite carried pools.

All actions use the same authoritative actor state, fixed simulation ticks, collision world, resource allocator, and damage/team policy as the main spec. Finite-ammo weapons spend no suit energy; energy weapons and sustained tools compete with jets and Shield. Friendly HP damage and impulse remain zero, and friendly energy disruption must also be explicitly zero.

## 2. Additional held items

| Proposed item | Compatibility | Initial behavior and resources | Why it adds a distinct choice |
| --- | --- | --- | --- |
| Blaster | All | 20 HP impact; 200 m/s; 0.5 shooter inheritance; 0.30 s interval; 0.06 energy/shot; 2 s lifetime; no blast impulse | Ammunition-independent fallback competing with jet energy |
| Plasma | All | 55 HP maximum radial damage; 4 m radius; 55 m/s; 0.3 inheritance; 0.60 s interval; 3 s lifetime; **zero impulse**; ammo 30/40/50 | Slow close-range area pressure without adding another jump weapon |
| Laser Rifle | Light + Energy Pack | Up to 75 HP at 0.60 energy spent; minimum 0.20 energy to fire; 1 s interval; first solid hit within 500 m; no impulse or head multiplier | Mobile precision role with an immediate flight-energy cost |
| ELF | All | 35 m clear-LOS ray; 8 HP/s plus 0.40 target energy/s; shooter gross demand 0.12 energy/s | Suppresses enemy mobility and shielding |
| Laser Finder | All, one held slot | Nondamaging continuous designation; 1000 m first-hit ray; 0.05 minimum energy; 0.15 energy/s gross | Team coordination, distance reading, and ballistic assistance |

These parameters deliberately differ from original values. Blaster requires the full **0.06 energy** before firing and never produces a partial shot. For the proposed rifle, spend `e=min(energy,0.60)` and deal `75×e/0.60` before Shield, a **linear** partial-charge rule. Do not accidentally import E's quadratic formula. Atomic shots require their minimum before any debit; no free shot from an empty pool. Blaster/plasma use collision radii **0.03/0.12 m**, no gravity, and the core swept-collision/muzzle-obstruction rules. Plasma explodes once on impact; either projectile expires without damage at its lifetime. All ready/equip locks persist through holstering and refitting.

For ELF, resolve ordinary damage/Shield absorption, then apply the funded energy-disruption amount to the remaining target energy. This is disruption, not energy transferred to the attacker. Scale both effects by the continuous allocator's paid fraction, stop at lost LOS/range or death, and skip both effects on friendlies. Use a direct ray initially; any later cone assistance needs a separate visible and tested rule. Disruption to zero disables funded jets/Shield through their existing rules, without directly inventing a downward impulse.

## 3. Throwables and mines

> **Owner decision, 4 December 2026: emulate Tribes 1.** The hand grenade and mine now use the Tribes 1 values (base scripts `Mine.cs`, `item.cs`, `ArmorData.cs`; engine `explosion.cpp`; 150 HP per Tribes damage unit; metres and seconds 1:1; impulse on the disc convention, 16 m/s for kickback 150). Where a number in this document differs, the code (`THROWABLES` version `lf-throwables-2` in `public/weapons.js`) and the list below win:
>
> - Carried counts: grenades **5 / 6 / 8**, mines **3 / 3 / 3** (light / medium / heavy); Ammo Pack **+10 grenades, +5 mines**.
> - Throw (grenade and mine): hold up to 1 s, strength 0.3 + 0.7·t; direction is the view pitch lofted upward by **0.5·cos(pitch)** rad (replaces `aim + 0.25 × worldUp`); plus the thrower's full velocity. Shared 0.5 s throw cooldown.
> - Hand grenade: 9–30 m/s; fuse 2.0 s from release, not cookable; never detonates on contact; restitution 0.15, tangent retention **0.4** (high friction); **75 HP**, 10 m, linear falloff with cover; impulse **16 × 100/150 ≈ 10.7 m/s** (was 18).
> - Mine: on **F**, the same hold-to-charge throw at **4.5–15 m/s** (15 × strength; was a fixed 12 m/s toss on M); arms 1 s after it comes to rest; **no lifetime** (the 10 s unsettled fizzle is gone); trigger radius 2.5 m on **any player, the owner and friendlies included** (no team check, as in Tribes 1); an armed mine within **1 m of another mine** sets both off (replaces the quiet crowding fizzle); **100 HP**, 10 m, impulse **16 m/s** (was 110 HP / 24 m/s); **any explosion that reaches it** detonates it, and **25 HP** of direct hits from anyone does too (was durability 30, ×0.25 from mines, no friendly damage). A fourth live mine removes the owner's oldest quietly (was refused). Mines are **not** restocked by proximity supply; a station refit (changed or unchanged) and spawn fill them.

### Hand grenade

Proposed carried capacities: **3 / 4 / 5**. G press begins throw-strength charging; release throws, with a 0.3–1.0 multiplier reached over one second. Use **30 m/s maximum launch component**, full shooter-velocity inheritance, gravity 20 m/s², restitution 0.15, tangent retention 0.75, and a **two-second fuse beginning on release**. Use the core grenade bounce formula and a 0.12 m swept sphere, with launch direction `normalize(aim + 0.25 × worldUp)`. There is no cooking while held. Do not consume a grenade until a legal throw is created; pause/blur cancels the pending charge without throwing.

Proposed explosion: **75 HP**, **10 m radius**, **18 m/s maximum light-suit impulse**, using the core falloff/cover/mass rules. Impact does not prematurely detonate it; it bounces until fuse expiration. It is not damageable in this first throwable implementation. Owner collision grace may prevent immediate physical interception for 0.25 s but never grants immunity to its eventual blast. Hand-grenade jumping therefore trades a predictable fuse and landing position for health and momentum.

### Mine

Proposed carried capacities: **2 / 2 / 3**, with at most **three live mines per owner**. M on a new press tosses one only when its spawn clearance and ownership cap pass; an invalid request consumes nothing. Use a **12 m/s** launch component along `normalize(aim + 0.25 × worldUp)`, full shooter-velocity inheritance, gravity 20 m/s², and a 0.15 m swept sphere. Apply the core bounce formula with restitution **0.10** and tangent retention **0.60**. Mine and grenade share a **0.5 s throw lock** to prevent alternating keys bypassing cadence. A mine must remain below 0.5 m/s on a supporting surface with `dot(normal,worldUp) >= 0.7` for **one continuous second** before proximity arming. Bumps reset that settling timer; a visible state indicator distinguishes settling and armed.

Proposed trigger: hostile player capsule within **2.5 m**, unobstructed from the mine, while armed. Friendly players and the owner do not trigger proximity; this is a deliberate simplification of the historical callback. Proposed mine durability **30 HP**, explosion **110 HP**, radius **10 m**, maximum light impulse **24 m/s**. Damage can destroy a settling or armed mine and produces one explosion. The owner can shoot their own mine; ordinary friendly players cannot damage a teammate's mine under the default policy. All blast effects on actors still use ordinary self/friendly/hostile rules.

Allowing a disc explosion to detonate a mine is a **later exception** to the core milestone's no-chain rule, introduced only with mines. Use a queued explosion-resolution pass, stable IDs, and a once-only destroyed flag. One mine can enter the queue once even when hit by multiple explosions in a tick. Apply cover and radial falloff to mine damage. A mine/disc combination produces two individually accounted damage/impulse events; do not add a hidden combination multiplier. Limit world object counts and clear owned transient objects on solo restart.

## 4. Beacons and laser-finder coordination

Proposed beacon capacity **three carried and three deployed per owner**. B places one on a valid terrain/building surface within 3 m after clearance checks. A failed placement or reached cap consumes nothing. Initial durability **10 HP** and expiry **120 s** keep the later prototype bounded. Beacons belong to their owner/team and supply one stable target point. Aimed F within 3 m and with clear removal LOS removes the owner's beacon without a refund, **only when no valid station refit interaction is available**; station refit takes priority and retains its existing eligibility rules. Show an explicit removal prompt. Hostiles can destroy beacons; other friendly fire is ignored. They are not sensors and do not reveal enemies.

The laser finder supplies a moving team target point while its held fire input is funded. Aim at the first authoritative world hit. Release, switch, death, range loss, or missing hit removes its designation immediately; do not leave a falsely current marker. Marked points do not follow an enemy through a wall. Initially allow one current laser point per designating actor, with stable owner IDs and explicit target validity.

For the shooter holding a grenade launcher or mortar, derive low/high aiming solutions from the actual weapon speed, gravity, and current muzzle state. Preview the same inherited velocity used by the projectile. Check the candidate arc against actual collision and arming; distinguish **out of range**, **blocked**, **unarmed first contact**, and **clear armed impact**. A beacon's static location does not guarantee a stationary target. Show range and stale/invalid state, not a guaranteed-hit icon. The finder never rotates the camera, steers a projectile, or fires another weapon automatically.

In solo training, allow a placed beacon to feed the same helper so the mechanic is testable without fabricated teammates. A laser designation can disappear when the player switches to a weapon; a persistent self-training target requires a beacon, not an undocumented permanent paint effect. Networked team replication is separate future work.

The requested Haddaway cue follows the exact [laser-finder music contract](throwables-and-targeting.md#5-requested-long-feud-laser-finder-music-cue): `laser_finder_started`, local-only, 15 s cooldown, up to 3 s supplied excerpt, complete mute/lifecycle controls. The music asset remains unsupplied.

## 5. Loadouts, UI, and delivery increments

The additional items appear in the station preset editor only when their implementation increment is complete. Queueing a new choice must not heal, replenish, change class, or reset a cooldown. Legal ammo pools refill through the existing station transaction. Hand pools need explicit refill rates/caps and their own HUD counts; they must not be mistaken for launcher ammunition or held slots. A future refit cannot duplicate deployed mines/beacons by forgetting their owner count.

Proposed order: blaster/plasma; hand grenade; rifle/ELF; beacon/laser finder; mines and their explicit chain exception. This separates ordinary projectile/resource additions from persistent world objects and team designation. The order is an implementation convenience; no runtime feature is delivered by these research documents.

Required acceptance evidence for the later work:

- Blaster/laser spending cannot create energy below zero, and energy-starved shots fail cleanly. Plasma causes damage without an unconfigured jump impulse.
- Rifle partial damage follows the chosen linear rule; it cannot fire through the first solid hit. ELF preserves friendly energy and scales with funded operation.
- Holding a grenade does not shorten its post-release fuse. Charge cancellation, moving throws, bounce surfaces, and self-jumps are deterministic.
- Mines arm only after the settling interval, reject invalid deployment without spending, maintain owner counts, and detonate exactly once under simultaneous/chained damage.
- Own-mine/disc boosts account for both blasts and health costs while honoring cover; unrelated friendly actors receive no HP loss or impulse.
- Beacon and laser markers disappear on invalidation. Low/high solutions handle vertical targets, unreachable ranges, walls, low ceilings, moving shooters, and pre-arm contacts.
- Muted, missing, or blocked music never delays designation, leaks stale playback, or suppresses essential non-musical cues.
- Number keys still select held slots and never change armor; light3/medium5/heavy4, one pack, one medkit, and station-only refitting remain intact.
