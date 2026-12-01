# Hand grenades, mines, beacons, and laser designation

These are original T1 research findings unless a section explicitly says **Long Feud**. Source pins and confidence rules are in the [directory index](README.md). Ordinary weapon values are in [the arsenal](original-arsenal.md); proposed later implementation values are in [the expansion brief](long-feud-expansion.md).

## 1. Three different explosive objects

| Object | Source implementation | Detonation contract | Raw explosion fields |
| --- | --- | --- | --- |
| Launcher grenade | `GrenadeShell`, projectile class `Grenade` | Arms after 1 s; armed contact or total-lifetime expiration detonates | Damage **0.4**, radius **15**, kickback **150** |
| Hand grenade | `Handgrenade`, instantiated as class `Mine` | `onAdd` schedules detonation **2 s after creation** | Damage **0.5**, radius **10**, kickback **100** |
| Antipersonnel mine | `AntipersonelMine`, class `Mine` | Becomes active after an at-rest check; active player collision or sufficient received damage detonates | Damage **0.65**, radius **10**, kickback **150** |

The launcher and thrown grenade have separate inventory pools: `GrenadeAmmo` versus `Grenade`. A player can carry hand grenades without carrying the launcher. Hand grenades and mines have `HandAmmo` classification, outside the ordinary weapon-capacity check. Light/medium/heavy capacities are **5/6/8 hand grenades**, **3/3/3 mines**, and **3/3/3 beacons** before any Ammo Pack bonus. [B `item.cs`][item]; [B `Mine.cs`][mine]; [B `ArmorData.cs`][armor]

### Throwing is not cooking

B's client records how long the throw control is held, up to one second of charge. On release, the server clamps the transmitted strength and maps it into a **0.3–1.0 multiplier**. Hand grenade creation occurs then. Its two-second timer starts on object creation; holding the control before release is therefore a throw-strength input in this path, not a running grenade fuse. [B `client.cs`, `throwStart`, `throwRelease`][client]; [B `item.cs`, `remoteThrowItem`, `Grenade::onUse`][item]

Hand grenades pass `9 × strength` to `GameBase::throw`; mines pass `15 × strength`. These arguments are not directly launch speeds. E's `Item::throwObject` divides that value by item mass and adds the thrower's full velocity. With authored hand-grenade mass **0.3**, the resulting throw component is **9–30 source units/s**, plus inherited player velocity. E's player throw direction also adds an upward pitch bias; it is not identical to the straight gun aim vector. [E `item.cpp`, `throwObject`][item-engine]; [E `player.cpp`, `getThrowVector`][player-engine]

Both throws share `%player.throwTime`, set to **0.5 s** after a successful use. B also prevents the remote-throw path while serving at a station and for `$WaitThrowTime=2` seconds after station use. That is a preserved source rule, not an existing Long Feud restriction. Input repeat, direct item-use calls, and server variants require care when describing an exact historical control experience. [B `item.cs`][item]; [B `game.cs`][game]

## 2. Mine lifecycle and clearing

`AntipersonelMine::deployCheck` activates a mine if it is at rest; otherwise it schedules another check **three seconds later**. This is a polling interval, not a universal three-second fuse or an exact three-second delay from landing. Activation also checks for another mine in a small local query; a crowded placement can immediately destroy the new mine. [B `Mine.cs`][mine]

The authored trigger radius is **2.5**. The active collision callback includes players and has no friend-or-foe test. The nominal `maxDamage` is **0.5**, but its custom damage callback accumulates damage and detonates when the accumulated value exceeds `maxDamage / 1.5`, approximately **0.3333**. Incoming mine-type damage is multiplied by **0.25** before that check. Consequently, “mines have 0.5 HP” is an incomplete description, and “mines can never chain” is unsupported. [B `Mine.cs`, `onCollision`, `onDamage`][mine]

E's native mine class applies radius damage when the damage state becomes destroyed and deletes the object afterward. This links clearing a mine to its explosion rather than silently removing it. A disc or another explosive can potentially trigger a mine through the damage path, adding another blast; the exact result depends on distance, cover, and event ordering. A faithful mine/disc interaction needs explicit simulation tests, not simply a visual explosion on each model. [E `Mine.cpp`, `onDamageStateChange`][mine-engine]; [E `explosion.cpp`][explosion]

The source declares a team mine cap of **35**, but a declared cap and the exact enforcement path are different facts. Carry limit, deployment count, replacement behavior, ownership after a throw, and cap enforcement should all be tested before claiming retail-exact rules. Long Feud should choose explicit owner/team policies instead of inheriting a surprising friendly-trigger behavior accidentally.

## 3. Beacons are persistent designation points

A beacon is placed rather than thrown. `Beacon::deployShape` uses a **3-unit LOS placement query**, permits terrain or interior surfaces, orients the beacon to the surface, checks local clearance, and enforces a declared team cap of **40**. It consumes the carried item only after successful deployment. It is assigned the deploying player's team. [B `item.cs`, `Beacon::deployShape`][item]

The resulting `DefaultBeacon` has `maxDamage=0.1`. `Beacon::onEnabled` enables its target flag; disabling or destroying it clears that target flag, and destruction updates the team count. This is a persistent team target point, not evidence of a damage bonus, homing behavior, radar coverage, or a teleport destination. [B `beacon.cs`][beacon]

## 4. Targeting Laser / rangefinder and ballistic assistance

### The original tool

`TargetingLaser` is a sustained, nondamaging `Tool`; `targetLaser.damageConversion=0`. The image has `minEnergy=5`, gross `maxEnergy=15` per second, and a one-second reload field. It shares mounted slot 0 with weapons, but its `Tool` class does not count as an ordinary weapon in the source purchase check. This differs from Long Feud's chosen rule that held tools consume held-item capacity. [B `item.cs`][item]; [B `baseProjData.cs`][proj]

E traces the beam from the current tool transform to the first hit, up to **4000 source units**. It updates the endpoint as aim changes and exposes that endpoint plus the shooter's team through `getTarget`. An aim ray that hits nothing does not provide a valid target. This is separate from the damaging Laser Rifle, whose ray is capped by terrain visibility in the inspected snapshot. [E `projTargetLaser.cpp`, `updateImageTransform`, `getTarget`][target-engine]; [E `projLaser.cpp`][laser-engine]

### What the observer sees

The crosshair code iterates the targetable set, accepts targets matching the observer's team, and asks the **currently held weapon's projectile data** for aiming vectors. It can draw two solutions and displays muzzle-to-target distance in meters. The grenade/mortar data class computes the two ballistic directions and marks an out-of-range solution accordingly. Beacons and painted laser endpoints therefore feed a shared aiming-assistance mechanism. [E `fearGuiCrosshair.cpp`, targeting section][crosshair]; [E `projGrenade.cpp`, `getTargetVector`][grenade-engine]

This is **aiming assistance, not automatic steering**. The shell still follows its ordinary ballistic path. The inspected trajectory solver uses positions, gravity, and projectile speed; it does not prove compensation for shooter velocity, moving targets, intervening terrain, or an early collision. A marker can provide a nominal angle while an actual shot hits a roof. Long Feud should make that limitation visible and derive any preview from its own simulation.

## 5. Requested Long Feud laser-finder music cue

**User-requested feature:** using the laser finder should play the supplied cue associated with **Haddaway — “What Is Love”**, identified by the user's hook **“baby dont hurt me.”** The artist/title are corroborated by [BMG's track reference][track]. This is a Long Feud feature request; historical T1 provenance has not been established. The inspected original sound binding is `SoundFireTargetingLaser` → `tgt_laser.wav`, using a nearby looping 3D profile. No inference about that file's actual audio content is made without listening to it. [B `nsound.cs`][sound]

The music asset is **not supplied** by this research. Record an asset slot such as `laser-finder-haddaway-cue` with track reference, approved source/usage information when supplied, trim points, duration, and loudness. Do not download a song, include extra lyrics, or substitute an invented recording as though it were Haddaway.

| Concern | Required later implementation behavior |
| --- | --- |
| Trigger | Emit `laser_finder_started` once when a valid local player's finder changes from inactive to funded active use. Selecting the tool alone, failed activation, and empty energy do not trigger it. A sky aim may still activate the tool, even though it supplies no target point. |
| Repeat control | Per-local-player **15 s simulation-time cooldown** from the accepted start; one cue per activation. Holding the trigger, switching equipment, refitting, or repeatedly reacquiring a target must not restart the cue or reset its cooldown. |
| Scope | **Local presentation only**. No broadcast song, world sound radius, damage, buff, target advantage, or replication of music playback. Multiplayer would replicate designation state independently. |
| Duration | Play a supplied excerpt once, up to **3 s**. No automatic loop. Stopping designation fades any remaining excerpt over approximately **100 ms**; the cooldown still applies. |
| Volume/mute | Respect master Sound off and master volume, a music/easter-egg gain, and a dedicated laser-finder-cue toggle. Start with enabled preference when an asset exists and a conservative gain, provisionally **0.25** before master/music gain. Normal objective warnings remain audible. |
| Lifecycle | Pause, death, restart, scene teardown, and tab hiding stop the voice and discard pending events. The gameplay action never waits for decoding or audio permission. Autoplay/decode failure stays silent; never replay a stale cue after later unlock. |
| Accessibility | Range, target validity, and active-state feedback remain visual. Muting this cue cannot hide required gameplay information. |
| Asset absence | Finder functionality and the ordinary non-musical activation feedback still work. The asset slot remains explicitly missing; do not mark the requested song cue complete. |

This cue is intentionally separate from a continuous equipment hum. In the later implementation, test start/stop, prolonged hold, rapid taps, weapon switch, station refit, pause/resume, and missing/blocked audio with the same event IDs used by the combat audio system.

## 6. Remaining historical verification

Source reading has not replayed retail mine arming, timed the full weapon state machine, measured client/server target-marker latency, or established every server's friendly-fire settings. Capture those behaviors before claiming a faithful historical mode. The files do establish separate throwable inventory, the hand grenade's creation-time timer, the mine's rest check, beacon target registration, and the laser-to-ballistic-marker relationship.

[item]: https://github.com/kingtomato/tribes.base/blob/2dbdc23d286cf240e34cca76b6002d85498c375c/scripts.vol/item.cs
[mine]: https://github.com/kingtomato/tribes.base/blob/2dbdc23d286cf240e34cca76b6002d85498c375c/scripts.vol/Mine.cs
[armor]: https://github.com/kingtomato/tribes.base/blob/2dbdc23d286cf240e34cca76b6002d85498c375c/scripts.vol/ArmorData.cs
[client]: https://github.com/kingtomato/tribes.base/blob/2dbdc23d286cf240e34cca76b6002d85498c375c/scripts.vol/client.cs
[game]: https://github.com/kingtomato/tribes.base/blob/2dbdc23d286cf240e34cca76b6002d85498c375c/scripts.vol/game.cs
[beacon]: https://github.com/kingtomato/tribes.base/blob/2dbdc23d286cf240e34cca76b6002d85498c375c/scripts.vol/beacon.cs
[proj]: https://github.com/kingtomato/tribes.base/blob/2dbdc23d286cf240e34cca76b6002d85498c375c/scripts.vol/baseProjData.cs
[sound]: https://github.com/kingtomato/tribes.base/blob/2dbdc23d286cf240e34cca76b6002d85498c375c/scripts.vol/nsound.cs
[item-engine]: https://github.com/AltimorTASDK/TribesRebirth/blob/1105fd0890c19c13f816b91e51b9cf0658ffc63c/program/code/item.cpp
[player-engine]: https://github.com/AltimorTASDK/TribesRebirth/blob/1105fd0890c19c13f816b91e51b9cf0658ffc63c/program/code/player.cpp
[mine-engine]: https://github.com/AltimorTASDK/TribesRebirth/blob/1105fd0890c19c13f816b91e51b9cf0658ffc63c/program/code/Mine.cpp
[explosion]: https://github.com/AltimorTASDK/TribesRebirth/blob/1105fd0890c19c13f816b91e51b9cf0658ffc63c/program/code/explosion.cpp
[target-engine]: https://github.com/AltimorTASDK/TribesRebirth/blob/1105fd0890c19c13f816b91e51b9cf0658ffc63c/program/code/projTargetLaser.cpp
[laser-engine]: https://github.com/AltimorTASDK/TribesRebirth/blob/1105fd0890c19c13f816b91e51b9cf0658ffc63c/program/code/projLaser.cpp
[crosshair]: https://github.com/AltimorTASDK/TribesRebirth/blob/1105fd0890c19c13f816b91e51b9cf0658ffc63c/program/code/fearGuiCrosshair.cpp
[grenade-engine]: https://github.com/AltimorTASDK/TribesRebirth/blob/1105fd0890c19c13f816b91e51b9cf0658ffc63c/program/code/projGrenade.cpp
[track]: https://www.bmg.com/news/haddaways-smash-hit-what-is-love-joins-spotifys-billions-club
