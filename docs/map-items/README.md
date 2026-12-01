# Original Tribes map equipment — research reference

**Research date: 1 December 2026. Scope: Starsiege: Tribes / Tribes 1 base equipment. This is reference material for future work, not a runtime implementation or an expansion of the current milestone.**

The important relationship is that a base is a collection of separate services. An inventory station changes equipment; an ammo station sustains an existing loadout; a generator enables a particular group of devices; sensors supply information; turrets act on it. Damaging one device and cutting its power are different ways to deny a service. The original implementation also distinguishes permanent equipment that can be restored from deployed equipment that can disappear after destruction. [B-station, B-static, E-power, E-static](sources.md)

## Reading order

| Document | What a future implementer can recover |
|---|---|
| [Stations and class changes](stations.md) | Full and remote inventory, ammo, command and vehicle stations; favorites; service interruption; source-version differences. |
| [Power, damage and repair](power-and-repair.md) | Generator grouping, solar panels, damage thresholds, persistent wrecks, repair beams, shields and team interactions. |
| [Sensors, turrets and deployables](sensors-turrets-and-deployables.md) | Detection ranges and rules, fixed/remote defenses, cameras, deployment constraints and count limits. |
| [Pinned sources and confidence](sources.md) | Exact repositories, commits, files, symbols, comparison results and unresolved provenance. |
| [Map inspiration dossiers](../inspiration-maps/README.md) | Which equipment actually appears in the five researched missions, and where it is placed. |
| [Existing equipment and combat research](../TRIBES_REFERENCE_RESEARCH.md) | Player-held weapons, packs, repair items and the distinction between recovered rules and Long Feud decisions. |
| [Full weapons and support-item reference](../weapons/README.md) | Original arsenal, mines, grenades, beacons, laser designation, packs, recovery and a later expansion brief. |

For Long Feud's next build, [STATIONS_AND_LOADOUTS_SPEC.md](../STATIONS_AND_LOADOUTS_SPEC.md) remains authoritative. It deliberately chooses fixed friendly stations, saved presets, repairable wrecks, unlimited logical supplies and no generator dependency. [WEAPONS_AND_COMBAT_SPEC.md](../WEAPONS_AND_COMBAT_SPEC.md) owns the project's health, packs, Repair/Medical tools and damage. Nothing here silently changes those contracts.

## Evidence and version boundary

The baseline is the preserved first-game script collection **B**, pinned to `kingtomato/tribes.base` commit `2dbdc23d286cf240e34cca76b6002d85498c375c`. Native behavior is interpreted through **E**, `AltimorTASDK/TribesRebirth` commit `1105fd0890c19c13f816b91e51b9cf0658ffc63c`. E is a later source snapshot whose version file reports 1.3.12; its repository describes an aim-lag modification. Neither mirror has been authenticated against a hash-identified retail installation. Agreement is useful evidence, not proof of one universally original ruleset. [Source ledger](sources.md)

Statements are marked by context as **source facts**, **derived interpretations**, **verification gaps**, or **proposals for Long Feud**. The raw constants below use original internal damage, energy and world-distance units. They are not Long Feud HP, metres or tuning values without an explicit conversion. In particular, `maxDamage = 1` does not establish a 100-HP historical HUD.

Do not import Tribes 2's deployable inventory, repair-gun, vehicle-pad or power rules merely because the object names resemble T1. Community Base+, LT and other modifications also need their own version label.

## Equipment families

| Family | Original function | Relationship worth preserving later |
|---|---|---|
| Full inventory station | Refit armor and carried equipment; replenish an equipped player. | Changing class requires a place and an exposed visit. |
| Ammo station | Replenish existing ammunition and recovery items; patched scripts also heal. | A smaller sustain point can support a route without granting class changes. |
| Remote inventory/ammo | Player-deployed field service with restricted capability and separate reserve accounting. | Logistics can move forward, but deployment and replacement have costs. |
| Generator / solar panel / portable generator | Enable equipment according to mission grouping. | Attacking a power source can affect several services at once. |
| Fixed turret | Automated or remotely operated defense, with a local energy/shield model. | Position, detection, cover and power all matter. |
| Pulse / motion sensor | Reveal enemies through different range, movement and visibility rules. | Information equipment affects which approaches are safe. |
| Jammer / camera | Suppression of some detection, or a directional observation/control point. | Jamming is not universal invisibility; complementary sensors remain useful. |
| Command station | Authorize control of friendly turrets. | The operator's body remains at a base facility while control changes. |
| Vehicle station and pad | Purchase interface plus a separate, clear creation area. | The terminal alone is insufficient infrastructure. |
| Doors, lifts, control switches | Movement or objective logic tied to named scripts and groups. | Preserve their exact interaction; an arbitrary decoration is not an active service. |

Source facts for these rows are developed and cited in the focused dossiers.

## Proposed data model for a later equipment milestone

This is a **design proposal**, not recovered T1 source or an instruction to enable these systems now. It makes later map recreation reviewable without coupling every device to one base-health variable.

| Record | Minimum fields |
|---|---|
| Equipment placement | Stable ID; source map/version; equipment type; team; transform; collision; map label. |
| Condition policy | Maximum HP; operational/disabled/destruction thresholds; repair policy; persistent or deleted wreck; object-level exceptions. |
| Power domain | Domain ID; explicit source IDs; explicit consumer IDs; rule for redundant sources; independent domain ownership where needed. |
| Service | Offered equipment catalog; armor-change capability; supply account; claimant; interruption and release rules. |
| Defense | Detection method; detection range; firing range; LOS masks; shield and energy policy; manual-control permissions. |
| Deployment | Carried item cost; valid surfaces; clearance shape; team count; local density limit; startup and removal rules. |

Keep condition, power, ownership, resources and occupation as separate fields. A healthy station with no power differs from a wreck. A powered enemy station differs from an eligible friendly one. A depleted remote station differs from either. The player should receive the reason that actually blocks service.

The reference map data should retain original object groups and authored flags alongside normalized transforms. The engine's power relationships depend on those groups. A flat list of coordinates loses useful behavior even when every object appears in the right place. [E-power](sources.md#e-power)

## Acceptance scenarios for that future milestone

These are specification checks for a future implementation, not tests claimed to have run against the current game.

1. **Local refit:** select a heavier preset away from a station; equipment changes only after valid service. Carrying a flag, current health and velocity follow the explicit Long Feud transaction rules.
2. **Service denial:** independently test wrong team, disabled equipment, lost power, depleted supplies, an occupied bay and obstructed access. Each produces the correct reason and grants nothing.
3. **Redundant power:** disable one of two sources in the same domain; consumers remain powered. Disable the final source; consumers stop. Repair a source; eligible consumers resume without being healed.
4. **Independent damage:** repair a station while its domain has no power. It becomes structurally usable but still reports power loss. Restore power without repairing a wreck; the wreck remains unusable.
5. **Persistent and deployed lifecycles:** restore a permanent wreck; destroy a deployed item and release its count exactly once. A disappearing item must not leave a stale repair target or service claimant.
6. **Information counterplay:** a jammed runner escapes a suppressible pulse sensor but can still be revealed by a qualifying motion/camera/player detection path. A turret additionally respects firing range, line of sight and its own energy.
7. **Vehicle infrastructure:** a working terminal cannot create a vehicle on an unpowered, disabled, occupied or obstructed pad. No player is telefragged to make room.
8. **Team transitions:** a capture switch transfers only the intended group. Existing operators and station users are revalidated immediately; source restoration does not change ownership.
9. **No accidental scope expansion:** current Relay Valley stations continue to operate without generators, currency or remote deployables until an approved follow-on contract introduces them.

## Decisions still required before implementation

Choose whether the future game needs redundant power, neutral/capturable installations, remote service reserves, player-operated turrets, or sensor suppression at all. Then define each addition's user feedback, team policy and recovery path. Exact T1 damage thresholds and field-deployment limits are a reference option; adopting them should be explicit. The most useful first addition would be a small power domain with one generator and clear consumers, because its failure and recovery can be demonstrated without requiring the entire original command network.
