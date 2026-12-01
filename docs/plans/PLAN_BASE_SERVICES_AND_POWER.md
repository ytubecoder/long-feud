# Plan: base services, power, condition and ownership

**Status:** build-ready implementation plan, 1 December 2026. Not yet implemented. Every number here is a Long Feud starting value. Original T1 values in [map-items/](../map-items/README.md) are reference only. **Scale note:** the source counts *accumulated damage* upward from 0; Long Feud counts *remaining HP* downward from `maxHP`. Every threshold below is a remaining-HP value.

This plan extends [STATIONS_AND_LOADOUTS_SPEC.md](../STATIONS_AND_LOADOUTS_SPEC.md) (owner of refit, supply, eligibility, Repair drill) and [WEAPONS_AND_COMBAT_SPEC.md](../WEAPONS_AND_COMBAT_SPEC.md) (owner of damage, Repair tool, team rules, tick order). It never contradicts them. Where a rule is not restated here, the contract text wins. Sibling plans: [PLAN_PACKS_AND_RECOVERY.md](PLAN_PACKS_AND_RECOVERY.md) (carried deployer packs) and `PLAN_SENSORS_TURRETS_DEPLOYABLES.md` (turrets, sensors, cameras, their control).

## 1. Scope, non-goals and dependencies

### Scope

- A base is a set of **separate services**. Each piece of equipment has its own condition, power, ownership, reserve and occupancy. These five fields never merge.
- Equipment types: Refit Station (existing, extended), Service Post (ammo/heal only), Field Refit Station and Supply Cache (deployed, finite reserve), Command Station (authorisation side), Vehicle Terminal and Vehicle Pad (infrastructure only), Generator, Solar Array, Field Generator, Claim Pylon.
- Power domains with explicit source and consumer IDs, redundancy, deterministic loss and restoration.
- One condition state machine with per-type policies, repair through the existing Repair tool, persistent wrecks versus deleted deployables.
- Team, neutral and capturable installations; revalidation on ownership change.
- A map placement schema that map plans reference by stable ID; a single prioritised refusal-reason table.
- Three labelled solo drills: **Power drill**, **Outpost drill**, **Field supply drill**.

### Non-goals

- Vehicles themselves (types, driving, caps). This plan stops at a provider interface (§9).
- Turret and sensor behaviour, targeting, device selection UI, equipment wards. The sensors/turrets plan owns them (§8).
- Carried deployer packs and the Q deploy flow (packs plan owns them; this plan implements the `field_refit` and `supply_cache` deployers).
- Networking, AI, bots, team currency, purchase prices, secondary explosions from wrecks, day/night solar output.
- Any change to Relay Valley's normal flag exercise. It stays `powerModel:'legacy'` (§11).

### Dependencies on NEXT_BUILD milestones (all must be merged before increment B1)

| Milestone | Deliverable this plan relies on |
|---|---|
| A | Normalised `energy ∈ [0,1]` and the single allocator (Repair tool funding) |
| B | Structure damage path: one evaluation per explosion with collider-surface distance and 3-sample LOS; `lastDamageTick`; death; restart reset |
| C | `stations.js` (`getStationEligibility`, `requestRefit`, `stepStations`, `applyStationDamage`, `applyStationRepair`), claim/revision model, refusal text list, 0.35 s refit, supply loop, Repair drill session pattern |
| D | Repair tool: friendly structure target, 5 m LOS, 20 HP/s, 0.15 energy/s, pays only for HP actually restored |
| E | Shared static collision module (boxes; player, projectile, blast LOS) and the RV-04 bay transforms |
| F | Audio event bridge, standalone export, help/briefing copy pattern |

If a milestone shipped different function or file names, increment B1 records the real names in `public/base/seams.js`. No other increment guesses names.

## 2. Equipment catalogue and renames

| Type ID | Display name | Family | Power | Lifecycle | Source role (renamed) |
|---|---|---|---|---|---|
| `refit_station` | Refit Station | service | consumer* | fixed | Inventory station (already renamed by contract) |
| `service_post` | Service Post | service | consumer | fixed | Ammo station → **Service Post** (it also heals) |
| `field_refit` | Field Refit Station | service | none | deployed | Deployable inventory station → **Field Refit Station** (pack name from packs plan) |
| `supply_cache` | Supply Cache | service | none | deployed | Deployable ammo station → **Supply Cache** (pack name from packs plan) |
| `command_station` | Command Station | command | consumer | fixed | Command station (generic, kept; matches sensors plan) |
| `vehicle_terminal` | Vehicle Terminal | vehicle | consumer | fixed | Vehicle station → Vehicle Terminal (generic) |
| `vehicle_pad` | Vehicle Pad | vehicle | consumer | fixed | Vehicle pad (generic, kept) |
| `generator` | Generator | power_source | source | fixed | Generator (generic, kept) |
| `solar_array` | Solar Array | power_source | source | fixed | Solar panel → **Solar Array** |
| `field_generator` | Field Generator | power_source | source | fixed | Portable generator → **Field Generator** (map-placed, not a pack) |
| `claim_pylon` | Claim Pylon | objective | none | fixed | Tower switch → **Claim Pylon** |

\* Only in `powerModel:'domains'` layouts. Other renames: team/remote purchasing energy → **supply reserve** (unit `su`); command tag → **command authority**; delete-on-destroy → `lifecycle:'deployed'`; disabled/destroyed damage ratios → `disableAtHP` / `wreckAtHP` / `restoreAtHP`; powered equipment shields → not adopted for any type in this plan (the turret plan may add its own "ward").

### 2.1 Condition policies

| Policy ID | Used by | `maxHP` | `wreckAtHP` W | `disableAtHP` D | `restoreAtHP` R | On wreck |
|---|---|---:|---:|---:|---:|---|
| `v1_station` | Refit Station in legacy layouts | 600 | 0 | 0 | 150 | persistent wreck |
| `fixed_service` | Refit Station (domains), Service Post, Command Station, Vehicle Terminal, Vehicle Pad | 600 | 60 | 180 | 270 | snap HP to 0, persistent wreck |
| `generator` | Generator | 1000 | 100 | 350 | 500 | snap to 0, persistent wreck |
| `solar_array` | Solar Array | 500 | 50 | 175 | 250 | snap to 0, persistent wreck |
| `field_generator` | Field Generator | 450 | 45 | 150 | 225 | snap to 0, persistent wreck |
| `deployed_service` | Field Refit Station, Supply Cache | 200 | 0 | 0 | — | removed same tick |
| `indestructible` | Claim Pylon | — | — | — | — | ignores all damage and repair |

Full-rate repair time (20 HP/s, excluding recharge): `fixed_service` disabled 180→270 = 4.5 s, wreck 0→270 = 13.5 s; `generator` 350→500 = 7.5 s, 0→500 = 25 s; `solar_array` 175→250 = 3.75 s, 0→250 = 12.5 s; `field_generator` 150→225 = 3.75 s, 0→225 = 11.25 s. Damage to disable from full: station 420 HP (≈6 discs or 3 mortars), generator 650 HP (≈9 discs or 5 mortars).

### 2.2 Condition state machine

States: `operational`, `disabled`, `destroyed`, `removed`. Evaluate after **each** damage or repair application, in event order. A single application produces at most one transition event, from the state before it to the state after it.

| From | Condition after the application | To | Side effect |
|---|---|---|---|
| operational | `hp ≤ W` | destroyed (fixed) / removed (deployed) | fixed: `hp := 0`; deployed: purge (§2.3) |
| operational | `W < hp ≤ D` | disabled | — |
| disabled | `hp ≤ W` | destroyed / removed | as above |
| disabled | `hp ≥ R` | operational | — |
| destroyed | `hp ≥ R` | operational | — |
| any other | — | unchanged | — |

Rules:
- Hysteresis: an operational item stays operational until `hp ≤ D`. A disabled or destroyed item stays down until `hp ≥ R`. For `v1_station` (W = D = 0) this reproduces the contract exactly: functional above 0, wreck at 0, restore at 150, later damage to 149 stays functional.
- HP clamps to `[0, maxHP]`. Damage to a destroyed item does nothing and emits nothing.
- Repair is accepted in `operational`, `disabled` and `destroyed`. It is refused in `removed` and at `hp = maxHP`. Repair never requires power.
- Becoming operational does not restore power, reserve or ownership. Losing condition does not change power state of the domain unless the item is a source.
- Every transition increments the item's `revision` (the contract's revalidation counter).
- `removed` is terminal. Its ID is never reused within the session.
- **Externally registered structures** (`registerStructure`, §8) get a per-structure policy: `persistent` → W = D = 0, R = `reenableHp`, persistent wreck; `deployed` → W = D = 0, no repair once `destroyed`, and the structure stays `destroyed` (still solid, not repairable) until its owner calls `unregisterStructure`, which performs the §2.3 purge. This serves the sensors plan's 0.5 s removal delay; this plan's own deployed services use the same-tick removal above.

### 2.3 Deployed removal (exactly once)

When a deployed item reaches `removed`, in the same tick and in this order: release its service claim and cancel any pending refit (`service_cancelled`, reason `removed`); unregister its collider from the collision module; drop it from damage, repair and LOS target lists; emit `structure_condition_changed {to:'removed'}` then `structure_removed {id, type, team, ownerPlayerId, reason:'destroyed'}` exactly once. The packs plan's count bookkeeping listens to `structure_removed` only. A repair beam locked on it stops with no output and no energy cost on that tick.

## 3. Power

### 3.1 Domains

A domain lists explicit `sources` and `consumers` by equipment ID. There is no radius, nearest-source search or group inheritance.

| Rule | Value |
|---|---|
| Live source | A source whose condition is `operational`. Ownership does not matter. |
| Redundancy | A domain has power while **at least one** source is live. All sources contribute equally; there is no capacity, load or partial output. |
| Loss | When live sources reach 0, the domain goes `dark` on the same tick. |
| Restoration | When a dark domain regains ≥1 live source it enters `starting`, then `live` after **1.0 s (120 ticks)**. If live sources drop to 0 while starting, it returns to `dark` and the timer is discarded. |
| Session start | A domain with ≥1 live source at creation starts `live` with no delay. |
| Consumer powered | `true` only while its domain is `live`. |
| Membership | A consumer belongs to exactly one domain. A source may feed several domains. All members of a domain share one installation, or are all outside installations. |
| Determinism | Domains evaluate in layout order; no randomness. |

Solar Array and Field Generator have identical power rules to Generator; they differ only in HP, size and silhouette.

### 3.2 Effects of losing power

| Consumer | While its domain is not `live` | On restoration |
|---|---|---|
| Refit Station / Service Post | Refuse new service (`unpowered` / `powering_up`). Same tick: cancel pending refit, stop supply, discard partial progress, release claim. | Normal eligibility; the player pays the 0.35 s delay again. No bonus grant. |
| Command Station | Refuse new links. Same tick: end every session (`command_link_ended`, reason `unpowered`), then `releaseAllForStation`. | Player must link again. |
| Vehicle Terminal | Refuse orders. | Orders accepted. |
| Vehicle Pad | Orders that target it are refused (`pad_unpowered`). Existing vehicles are untouched. | Orders accepted. |
| Turrets/sensors (sibling) | Receive `powered:false` through `isPowered(id)`; behaviour is theirs. | Theirs. |
| Field Refit Station, Supply Cache, Claim Pylon, sources | Not consumers; unaffected. | — |

Power loss never changes HP, condition, ownership or reserves.

## 4. Ownership

| Concept | Rule |
|---|---|
| Teams | `'home'`, `'enemy'`, `'neutral'`. `seams.js` maps them to combat's team IDs. |
| Installation | Ownership group: `{id, team, capturable, pylonId}`. Fixed equipment takes its team from its installation; it has no team field of its own. |
| Neutral equipment | Serves nobody (`unclaimed`). Any team's weapons damage it. Any team's Repair tool repairs it (this plan's one extension to "friendly structures only"). |
| Deployed equipment | Never in an installation. Team = deployer's team, fixed for its lifetime. |
| Claim Pylon volume | Vertical cylinder, radius 1.5 m, feet from 0.3 m below to 2.5 m above the pylon base. Solid post 0.6 × 3.0 × 0.6 m at the centre. |
| Claim | A living player whose team differs from the installation team stays in the volume for **2.0 s (240 ticks)** continuously, at any speed. Leaving resets progress to 0. |
| Contest | Progress pauses (does not reset) while a living player of any other team is also in the volume. Two teams claiming: neither progresses. |
| Lockout | After a transfer, the pylon accepts no claim for **5.0 s (600 ticks)**. |
| Pylon condition | Indestructible, not a power consumer, works with every other device destroyed. Not capturable → the pylon refuses with `not_capturable` text `Installation cannot be claimed`. |

**Revalidation on transfer (same tick, tick step 5b):** set the installation team; for each member, increment `revision`, cancel pending refits and release service claims (`service_cancelled`, reason `ownership_changed`), end command sessions (`ownership_changed`) and call `releaseAllForStation`; set the team of every registered structure with this `installationId`; pads only refuse future orders. Condition, HP, power wiring and reserves are preserved. Emit `installation_owner_changed {installationId, from, to, byPlayerId}`. A source changing team does not change which domain it feeds.

## 5. Services and reserves

### 5.1 Service profiles (extend the contract's single profile)

| Profile | Used by | Refit | Armour change | HP rate | Ammo | Medkit | Deployer-pack restock | Reserve |
|---|---|---|---|---|---|---|---|---|
| `refit_full` | Refit Station | yes | yes | 20 % max/s | 1 capacity/s | 1 per 1.0 s | yes (packs plan rule) | unlimited |
| `supply_only` | Service Post | no | no | 20 % max/s | 1 capacity/s | 1 per 1.0 s | yes | unlimited |
| `field_refit` | Field Refit Station | yes | **no** | 10 % max/s | 1 capacity/s | 1 per 1.0 s | **no** | 300 su |
| `field_supply` | Supply Cache | no | no | 10 % max/s | 1 capacity/s | 1 per 1.0 s | **no** | 400 su |

All profiles keep the contract's eligibility: alive, team, inside volume, grounded within 0.3 m, ≤ 2 m/s, terminal LOS, 3 s since damage, no visible hostile within 12 m, one claimant, 0.35 s delay, 1 s refit cooldown shared across every refit-capable station. F at a `supply_only`/`field_supply` item shows `Resupply only — no refit here` and starts nothing. A Field Refit Station refit whose preset changes armour is rejected whole with `armour_change_unavailable`. Its catalogue also rejects any pack with `kind:'deploy'` (`illegal_item`).

### 5.2 Reserve costs (`su`, deducted at grant time)

| Grant | Cost |
|---|---|
| HP restored | 0.5 su per HP |
| Ammunition | 10 su per full pool capacity, prorated per whole round awarded |
| Medkit restocked | 10 su |
| Field refit commit | 20 su per held item not previously held + 30 su if the pack changes |

Rules: continuous grants (HP, rounds) take the affordable fraction on the depleting tick, then the reserve is exactly 0. A refit is atomic: if the reserve is below its full cost, reject with `insufficient_reserve` (`Needs 50 su — 30 left`) and mutate nothing. At 0 the item is **depleted**: it refuses `depleted`, stays standing, keeps its HP and can still be damaged or repaired. Repair never refills a reserve. Nothing refills a reserve in this plan. Emit `reserve_changed` at most once per 0.25 s per item and `reserve_depleted` once.

### 5.3 Deploying Field Refit Stations and Supply Caches

This plan registers deployers `field_refit` and `supply_cache` with the packs plan (`registerDeployer`). `validate` checks, in order, returning the first failing reason:

| Check | Value | Reason text |
|---|---|---|
| Placement point | Aim ray from eye hits terrain or a static solid within **3.0 m** | `Too far — aim at the ground` |
| Surface | `normal · up ≥ 0.80` (≈ 36.9°) | `Surface too steep` |
| Clearance | Item collider box at the hit point overlaps no player capsule, solid, other equipment or service volume | `No room here` |
| No-deploy zones | Collider does not intersect any box from `listNoDeployZones` (lane, apron, bays, service volumes, command stations) | `Keep the lane and bays clear` |
| Spacing | No other deployed service item of any team within **10 m** | `Too close to another station` |
| Team cap | ≤ **3** `field_refit` and ≤ **4** `supply_cache` alive per team | `Team limit reached` |
| Owner cap | ≤ **1** of each kind alive per player | `You already have one deployed` |

`commit` creates the item with ID `dep-<team>-<seq>` (seq per session, from 1), yaw facing away from the deployer's aim (front toward the player), full HP, full reserve, operational at once (no startup delay). Item stays when the owner dies; restart clears it with no `structure_removed` event (the packs plan resets its counts on restart).

## 6. Refusal reasons (one table, one priority)

Show the **first** failing reason. Codes 1–8 come from this plan's gate; 9–18 keep the contract's order and text. Rate-limit `service_refused` to one per second per player per reason.

| # | Code | Text | Applies to |
|---:|---|---|---|
| 1 | `destroyed` | `<Label> destroyed — Repair required` (v1: `Station destroyed — Repair required`) | all |
| 2 | `disabled` | `<Label> disabled — Repair to <R> HP` | all |
| 3 | `wrong_team` | `Enemy <label>` (v1: `Enemy station`) | all |
| 4 | `unclaimed` | `Unclaimed — hold the Claim Pylon` | installation members |
| 5 | `unpowered` | `No power — <domain label> offline` | consumers |
| 6 | `powering_up` | `Power restoring…` | consumers |
| 7 | `depleted` | `<Label> depleted` | deployed services |
| 8 | `pad_*` | `Pad unpowered` / `Pad disabled` / `Pad obstructed` / `Pad busy` | vehicle orders |
| 9–18 | contract codes | `Station contested`, `Station in use` (= **occupied**), `Move into service bay`, `Terminal blocked` (= **obstructed**), `Slow down`, `Stop equipment use`, `Recovering from damage`, `Refit cooling down`, illegal item | all services |
| 19 | `armour_change_unavailable` | `Field Refit cannot change armour` | field refit |
| 20 | `insufficient_reserve` | `Needs <n> su — <m> left` | field refit |
| 21 | `no_vehicle_catalog` | `No vehicles available in this build` | vehicle terminal |
| 22 | `carrying_flag` | `Cannot command while carrying the standard` | command station |

Separately from the refusal, the HUD line for the equipment in front of the player always shows condition, HP and power, for example `Service Post · Disabled 140/600 · Power: Outpost grid 1/2 sources`. Text accompanies every lamp colour.

## 7. Map placement schema

Pure JS modules under `public/base/layouts/`, each exporting one frozen object. Units: metres, radians, seconds. Yaw follows HANDOFF: yaw 0 faces −Z; forward `f = (−sin yaw, 0, −cos yaw)`; right `r = (cos yaw, 0, −sin yaw)`. Local boxes use x = right, y = up, z = forward.

```
EquipmentLayout = {
  schema: 'longfeud.equipment.v1', mapId: string, label: string,
  powerModel: 'legacy' | 'domains',
  installations: [{ id, label, team: 'home'|'enemy'|'neutral', capturable: boolean, pylonId: string|null }],
  equipment: [Placement], domains: [PowerDomain],
  deployed: [{ placement: Placement, team, ownerPlayerId: string, reserve: number }],   // drills only
  keepClear: [{ id, min:{x,y,z}, max:{x,y,z} }]                                       // world AABBs
}
Placement = {
  id: string /^[a-z0-9-]{3,40}$/, type: TypeId, installationId: string|null, label: string (≤ 32 chars),
  transform: { x, z, yaw, anchor: 'terrain'|'absolute', y?: number, yOffset: number },  // terrain: y = heightAt(x,z)+yOffset
  collider: 'type-default' | { halfExtents:{x,y,z}, offset:{x,y,z} },
  conditionPolicy: 'type-default' | PolicyId,
  service: null | { profileId, volume: 'type-default' | { halfWidth, front0, front1 }, losLimit: number, padId?: string },
  initial: { hp?: number, condition?: 'operational'|'disabled'|'destroyed' },
  provenance: null | { sourceMap: string, sourceVersion: string, sourceGroup?: string }
}
PowerDomain = { id, label, sources: [equipmentId], consumers: [equipmentId] }
```

Type defaults (service volume is a box: `|right| ≤ halfWidth`, `front0 ≤ forward ≤ front1` from the origin, feet within 0.3 m of support):

| Type | Collider half extents (x, y, z), centre y | Service volume (halfWidth, front0–front1) | LOS limit |
|---|---|---|---:|
| `refit_station` | RV-04 bay kit (unchanged) | contract rectangle (unchanged) | 4.0 m |
| `service_post` | 1.2, 1.3, 0.6; 1.3 | 1.5, 1.6–3.6 | 3.5 m |
| `field_refit`, `supply_cache` | 0.6, 0.8, 0.6; 0.8 | 1.0, 1.4–2.8 | 3.0 m |
| `command_station`, `vehicle_terminal` | 0.8, 0.7, 0.6; 0.7 | 1.0, 1.4–2.8 | 3.0 m |
| `vehicle_pad` | emitter post 0.3, 0.6, 0.3 at local (3.6, 0.6, −3.6); pad zone non-solid | clearance box 4.0, 3.0, 4.0 centred 3.0 m above pad origin | — |
| `generator` | 2.0, 1.75, 1.5; 1.75 | — | — |
| `solar_array` | 2.5, 1.1, 1.0; 1.1 | — | — |
| `field_generator` | 1.0, 0.9, 0.8; 0.9 | — | — |
| `claim_pylon` | 0.3, 1.5, 0.3; 1.5 | claim cylinder (§4) | — |

Terrain-anchored colliders extend 0.5 m below `y` so slopes leave no gap. Runtime state is separate from layout data and serialisable:

```
EquipmentState = { id, type, installationId|null, team, hp, condition, revision, claimantId|null,
                   reserve|null, powered, ownerPlayerId|null, createdTick }
DomainState    = { id, state: 'dark'|'starting'|'live', liveSources, startingSinceTick|null }
InstallationState = { id, team, lockUntilTick, claim: { playerId|null, team|null, ticks } }
```

**Validator** (`validateLayout(layout) → {ok, errors:[{code, id}]}`), every error code tested: `duplicate_id`, `unknown_type`, `unknown_installation`, `unknown_policy`, `source_not_source`, `consumer_not_consumer`, `consumer_in_two_domains`, `consumer_unwired` (domains mode: every consumer type must be in a domain), `legacy_has_domains`, `legacy_type_not_allowed` (legacy allows only `refit_station` with `v1_station`), `domain_crosses_installation`, `pylon_mismatch`, `service_volume_overlap`, `keep_clear_intrusion`, `pad_missing` (terminal `padId` unknown or not a pad), `deployed_missing_owner`, `initial_hp_out_of_range`.

## 8. Interfaces for sibling plans

**Base registry API (this plan provides; pure, in `public/base/registry.js`):**

| Function | Contract |
|---|---|
| `registerStructure(world, {id, kind, team, maxHp, policy:'persistent'|'deployed', reenableHp, colliderIds, powerConsumer, powerDomainId?, installationId?})` | Sensors plan §8.1 item 1. Adds a structure with the §2.2 external policy. A consumer with `powerDomainId` joins that domain's consumers; a consumer without one is unpowered in a `domains` world and powered in a `legacy` world. With `installationId` it follows that installation's team. Duplicate ID throws. |
| `unregisterStructure(world, id)` | Performs the §2.3 purge and emits `structure_removed` once; second call is a no-op. |
| `getCondition(world, id)` / `getHp(world, id)` | `'operational'|'disabled'|'destroyed'` (or `'removed'`) / current HP. |
| `isPowered(world, id)` | `true` for non-consumers; domain `live` for consumers; `true` for everything in a `legacy` world. |
| `setAbsorbHook(world, id, fn)` | Sensors plan §8.1 item 5. `fn(raw, weaponId, tick) → absorbed`, called after team policy, before HP. Service and power types have no hook. |
| `applyEquipmentDamage(world, id, raw, {sourceTeam, weaponId, tick, explosionId})` | Returns HP applied. Friendly → 0. Neutral target → any team. |
| `applyEquipmentRepair(world, id, hp, {repairerTeam, tick})` | Returns HP applied (the tool pays only for this). |
| `getCommandSession(world, actorId)` | Sensors plan §8.1 item 6: `{sessionId, stationId, team, valid} | null`; `valid` only while `linked` (§9.1). |
| `listNoDeployZones(world)` | Sensors plan §8.1 item 7: layout `keepClear` boxes plus, for every service and command item, the AABB of its collider ∪ service volume grown 1 m horizontally. This plan's own deployers use it too. |
| Events | `structure_condition_changed {id, from, to}`, `structure_removed`, `power_domain_changed`, `installation_owner_changed` |

**Sensors/turrets plan provides** (its §8.1 "provided back"): `listControllables(world, team)`, `takeControl(world, sessionId, deviceId, tick)`, `releaseControl(world, deviceId, reason, tick)`, `releaseAllForStation(world, stationId, tick)`. It hands the two this plan uses to the base world once at world creation with `registerCommandHandlers(world, {listControllables, releaseAllForStation})`; until then both default to no-ops (empty list). This plan calls only `releaseAllForStation`, in the tick a session ends, for every §9.1 reason; it calls `listControllables` only to show the device count in the HUD. Device selection, manual aim/fire and input routing to devices are theirs. Fixed turrets on ownership change: this plan revalidates their structures' team through `installationId`; targeting resets are theirs.

**Packs plan implements** nothing new for base services: it already calls `deployer.validate`/`commit` (§5.3), listens for `structure_removed` to decrement counts, and applies its deployer-restock rule only when the serving station's profile has `restocksDeployers:true`.

## 9. Command Station and vehicle infrastructure

### 9.1 Command Station (authorisation only)

| Rule | Value |
|---|---|
| Link request | New F press inside the station's volume with the full contract eligibility plus `powered`, `operational`, friendly team, not carrying the standard. |
| Link time | 0.35 s (42 ticks) of continued eligibility, then `linked`; `getCommandSession` returns a new `sessionId` (`cmd-<seq>`). |
| While linked | Body stays in place; this plan zeroes its movement, jet and ski input; gravity and damage still apply. Fire/aim routing to a device is the sensors plan's. |
| Capacity | One operator per Command Station; one session per player; ties by stable player ID. |
| Exit while controlling | F is consumed by the sensors plan to release the device first; the next F press ends the session. |
| Session ends (reason) | F with no device controlled (`released`), positive hostile/self damage to the operator (`damaged`), death (`died`), station leaves `operational` (`station_down`), domain not live (`unpowered`), ownership change (`ownership_changed`), pause or menu (`paused`), restart (`session_reset`). Same tick: `valid:false`, then `releaseAllForStation`. |
| No sensors plan | Link works; HUD shows `Command link — no controllable devices in this build`. |

Events: `command_link_started {stationId, playerId}`, `command_link_ended {stationId, playerId, reason}`.

### 9.2 Vehicle Terminal and Pad

`requestVehicle(world, terminalId, playerId, vehicleTypeId, tick)` on F at the terminal. Checks in order: terminal gate (§6 rows 1–6 and contract eligibility); linked pad (`service.padId`) `operational` else `pad_disabled`; pad powered else `pad_unpowered`; pad not busy else `pad_busy`; pad clearance box contains no living player capsule, equipment collider or registered vehicle, else `pad_obstructed`; a provider is registered, else `no_vehicle_catalog`; `provider.canCreate(...)` returns null. On success the pad is busy for **3.0 s (360 ticks)** and `provider.create(world, padId, transform, team, playerId, tick)` runs. Nothing is ever moved or killed to clear a pad. Events: `vehicle_order_accepted`, `vehicle_order_refused {reason}`. Vehicle caps, types and spawning belong to a future vehicle plan.

## 10. Tick order (inserted into combat spec §8)

| Step | Additions, in order |
|---|---|
| 1 | Consume F edges: refit request (contract), command link/unlink, vehicle request. Q deploy edges run here via the packs plan. |
| 4 | After each damage application to equipment: absorb hook, HP, condition transition (§2.2), deployed removal purge (§2.3). At the end of step 4: power recompute (same rules as 5c) so the sensors plan's step 4b sees this tick's power. |
| 5a | Repair tool output → `applyEquipmentRepair` → condition transition. |
| 5b | Claim Pylon progress, transfers, ownership revalidation (§4). |
| 5c | Power recompute: live sources, domain states, `powered` flags, revision bumps (§3). |
| 5d | Revalidate service claims, pending refits, command links, pad busy timers against condition/power/ownership/reserve; cancel with reasons. |
| 5e | Contract station service and refit commits (now with gates and reserve debits); command link progress; vehicle orders. |
| 6 | Emit events; coalesce progress events (pylon, repair, reserve) to one per 0.25 s per item. |

All timers count ticks at 1/120 s. Pause freezes every timer and ends links and claims.

## 11. Migration

- A layout with `powerModel:'legacy'` (Relay Valley's normal exercise and the contract Repair drill) creates a base world with no layout-owned stepping: no power, no gates, no events for the two v1 stations, which run through milestone C's code exactly as today. Structures added with `registerStructure` still get condition handling, and `isPowered` returns `true` for everything. B1 records C's station IDs as `LEGACY_STATION_IDS` in `seams.js`; map plans reference those.
- In a `domains` layout, the registry owns refit-station HP and condition (policy `fixed_service`). Each tick before step 5e it mirrors `station.hp` and `station.operational = (condition === 'operational')` into C's record, marked `managedBy:'registry'`, and C's own damage/repair functions are not called for that station.
- `stations.js` gains three optional parameters with legacy defaults: `profileId` (default `refit_full`), a `gate(stationId, playerId) → code|null`, and a `ledger.debit(stationId, kind, amount) → paidFraction` (default pays 1). With none supplied, every existing C test passes unchanged.

## 12. Tribes feel vs Long Feud tweak

| Source feel | Long Feud tweak |
|---|---|
| Base is a set of separate attackable services | Same; five independent fields per item |
| Generators group-power a base through mission folders | Explicit domain lists of source and consumer IDs; no hierarchy |
| Several generators make a base resilient | Any one live source powers the whole domain; no load model |
| Power returns the instant a generator is repaired | 1.0 s restoring delay with a visible `Power restoring…` state |
| Disabled at half damage, destroyed at three-quarters damage, damage snaps to full | Remaining-HP thresholds per type (stations 180/60, generators 350/100); wreck snaps HP to 0; restore at 45–50 % |
| Permanent wrecks repairable; deployed stations vanish | Same; deployed removal is same-tick and exactly once |
| Repair beam works on anything | Friendly or neutral structures only |
| Remote stations ignore the generator | Same; they spend a visible finite reserve instead |
| Remote stock is a hidden purchasing account | Visible `su` reserve, prorated costs, explicit `depleted` text |
| Remote inventory cannot change armour | Same, with an explicit refusal |
| Ammo station refills and (patched) heals | Service Post: same rates as the Refit Station, no refit |
| Neutral stations serve anyone | Neutral installations serve nobody until claimed |
| Touching the switch transfers the tower instantly | 2.0 s uninterrupted hold, contest pause, 5 s lockout |
| Command station tags you to drive turrets | Command session with explicit end reasons; damage breaks the session |
| Turrets/sensors get power-granted shields | Not used on base services; ward hook left to turret plan |
| Vehicle station buys onto a separate pad; blocked pads refuse | Same; never moves or kills to clear the pad |
| Generator wrecks explode | No secondary blasts |
| Solar panel has no daylight model | Same; Solar Array is a lighter, more exposed source |

## 13. Solo drills (labelled practice sessions, never scored)

All three follow the contract Repair drill pattern: separate fresh session, flag timing and scoring disabled, R restarts the drill, **Return to flag exercise** starts a new normal attempt. Home base `b.x = −340`. All items yaw 0 (face −Z toward the lane) unless stated.

| Drill | Spawn | Layout file | Contents and start state | Completion text |
|---|---|---|---|---|
| Power drill | Medium | `power-drill.js` | Home installation (home, not capturable): `home-refit` and (from B4) Service Post `home-post` at (−328, 22) are consumers in domain `home-grid`, fed by `home-gen` at (−352, 24), **disabled at 300 HP**. Enemy mirror (`enemy-refit`, `enemy-gen` at (+352, 24)), live. | `Power restored — Refit Station live` when `home-grid` becomes live |
| Outpost drill | Heavy | `outpost-drill.js` | Home installation with only `home-refit` and `home-gen`, live (no `home-post`). Neutral capturable installation `outpost-n`: `outpost-pylon` (−340, 34); `outpost-gen` (−358, 30); `outpost-solar` (−322, 30); `outpost-post` Service Post (−340, 22); `outpost-command` (−350, 22); `outpost-vterm` (−330, 22) with `padId:'outpost-pad'`; `outpost-pad` (−312, 18). Domain `outpost-grid`: sources gen + solar; consumers post, command, vterm, pad. All operational. | `Outpost claimed and powered` when owner is home and `outpost-grid` is live |
| Field supply drill | Medium | `field-drill.js` | Home grid live. Deployed friendly Supply Cache `drill-cache` at (−362, −16), yaw π, reserve **60 su**. Deployed enemy Field Refit Station `drill-hostile-refit` at (−318, −16), yaw π. | `Cache depleted and hostile station removed` |

Every drill layout declares two `keepClear` boxes: the through lane `x −400…−280, y −50…200, z −10…10`, and the home apron `x −359…−321, y −50…200, z −19…19`. The validator exempts `refit_station` (the RV-04 bay is already authorised). Every other collider must miss both boxes; service volumes may overlap them. The Outpost drill is built up across increments: B5 adds pylon, generator, solar array and Service Post; B7 adds the Command Station; B8 adds terminal and pad, each also added to `outpost-grid` consumers. Validator must pass for every layout after every increment.

## 14. Delivery increments

Each increment is one coding-agent dispatch. Verify for all: `npm test`, zero failures, every pre-existing test still passing unmodified. Never touch in any increment: `public/terrain.js`, `public/physics.js` movement constants, `public/audio/` (except B9), `public/art/`, `tools/` (except B9), sibling-plan modules (`public/packs.js`, turret/sensor modules), every `docs/` file other than those named in B9, `public/standalone.html` (except B9). Never use `Math.random` or wall-clock time in simulation.

### B1 — Seams, catalogue, condition and power core (pure, ≈650 lines)

**Goal:** the smallest slice: one generator powering a set of consumers, in pure fixtures.
**Allowlist:** `public/base/seams.js`, `public/base/types.js`, `public/base/condition.js`, `public/base/power.js`, `tests/base-core.test.mjs`.
**Content:** `seams.js` re-exports the A–F functions named in §1 under those names and exports `SEAM_PATHS` (real module paths, including the collision module) and `LEGACY_STATION_IDS`. `types.js` holds §2 tables as frozen data. `condition.js`: `createCondition(policyId, initial)`, `applyDamage`, `applyRepair` returning `{applied, from, to}`. `power.js`: `createPowerState(domains, isSourceLive)`, `stepPower(state, isSourceLive, tick) → events`, `isDomainLive`.
**Tests:**
- `base seams: every named seam is a function` — each export in `seams.js` has `typeof === 'function'`; `LEGACY_STATION_IDS.length === 2`.
- `condition: v1 policy matches station contract` — 600 → damage 599 stays operational; damage to 0 → destroyed, one transition; repair 149 → destroyed; repair 1 more → operational at 150; damage 1 → operational at 149; repair 1000 → hp 600.
- `condition: fixed_service band and hysteresis` — damage 420 → disabled at 180; repair to 269 → disabled; 270 → operational; damage to 200 → still operational.
- `condition: wreck snaps to zero with one event` — hp 200, damage 150 → hp 0, one `{from:'operational', to:'destroyed'}`; further damage applies 0 and emits nothing.
- `condition: deployed policy removes and refuses repair` — 200 HP, damage 200 → `removed`; `applyRepair` returns `applied:0`.
- `condition: indestructible ignores damage and repair` — both return `applied:0`.
- `power: one generator powers its consumers` — start live; wreck generator → domain `dark` same tick; repair to 500 → `starting`; still not live after 119 ticks; live at tick 120.
- `power: redundant sources` — two sources; wreck one → live; wreck both → dark same tick; one event per state change.
- `power: starting aborts on loss` — repair source, wreck it at tick 60 of starting, repair again → needs a fresh 120 ticks.
- `power: condition and power stay separate` — destroyed consumer in live domain reports powered; operational consumer in dark domain reports unpowered.
- `power: deterministic` — two identical runs produce deep-equal event arrays.
**Done when:** tests pass; no file outside the allowlist changed; modules import no DOM/Three.js.

### B2 — Layout schema, validator and registry (pure, ≈700 lines)

**Goal:** load a layout into a world; damage/repair equipment; legacy layouts add no power or gates.
**Allowlist:** `public/base/layout.js`, `public/base/registry.js`, `public/base/layouts/*.js`, `tests/base-layout.test.mjs`, `tests/base-registry.test.mjs`.
**Content:** §7 schema and validator; `relay-valley-legacy.js`, `power-drill.js`; registry functions from §8 except control/vehicle/deploy; `stepBase(world, {tick, actors})` performs steps 5c–5d; `drainBaseEvents(world)`.
**Tests:**
- `layout: every validator code fires` — one minimal broken fixture per §7 code returns exactly that code.
- `layout: shipped layouts validate` — every file in `public/base/layouts/` returns `ok:true`.
- `registry: legacy world adds nothing to v1 stations` — legacy layout: `stepBase` 1,000 ticks emits no events; `isPowered` true for both stations; a `registerStructure` persistent fixture still goes `destroyed` at 0 and `operational` at its `reenableHp`.
- `registry: friendly damage is zero, hostile applies` — home generator: damage from `home` returns 0; from `enemy` returns the amount.
- `registry: neutral takes damage and repair from any team`.
- `registry: repair pays only for HP applied` — generator at 990: repair 20 returns 10.
- `registry: power drill starts unpowered` — `home-refit` unpowered; repair `home-gen` to 500 then 120 ticks → powered; `power_domain_changed` events `dark→starting→live` in order.
- `registry: revision bumps on condition and power change`.
**Done when:** as B1.

### B3 — Station gate, combat hooks and Power drill (first browser demo, ≈750 lines)

**Goal:** the Power drill is playable: the Refit Station refuses `No power — Home grid offline`, the player repairs the generator, power restores after 1 s, refit works.
**Allowlist:** `public/base/registry.js`, `public/base/service-gate.js`, `public/stations.js` (optional `profileId`/`gate`/`ledger` parameters, `managedBy` mirror only), `public/combat.js` (structure target list and repair target hook only), `public/game.js` (drill session option, base world creation, tick-step calls), `public/base-art.js` (new; generator blockout, status lamp), `public/main.js`, `public/index.html`, `public/styles.css`, the collision module path in `SEAM_PATHS.collision` (registration calls only), `tests/base-gate.test.mjs`.
**Tests:**
- `gate: legacy stations unchanged` — run C's full station scenario list with the legacy layout: final station and player state deep-equal to a run without the base world.
- `gate: unpowered refusal precedes contract reasons` — player in bay, too fast and domain dark → reason `unpowered`.
- `gate: power loss cancels pending refit before commit` — refit at tick 41 of 42; source destroyed on tick 42 → no equipment mutation, `service_cancelled {reason:'unpowered'}`.
- `gate: restoration grants nothing extra` — after power returns, HP gain over the first 42 ticks is 0; supply starts at tick 43.
- `gate: blast damage reaches generator collider` — mortar at 3 m from enemy generator applies the combat falloff value (computed with the same function) to its HP.
- `gate: repair tool restores generator through registry` — Medium beam 120 ticks on a disabled generator raises HP by 20 and debits 0.15 energy.
- `drill: power drill never records a time` — completing the drill leaves the flag phase unscored and emits no `complete`.
**Done when:** tests pass; browser check: drill menu entry, HUD condition/power line, lamp text visible, generator solid to player and projectiles.

### B4 — Service Post and service profiles (≈500 lines)

**Goal:** a powered Service Post heals and resupplies without refit.
**Allowlist:** `public/base/types.js`, `public/base/service-gate.js`, `public/stations.js` (profile table lookup only), `public/base/layouts/power-drill.js`, `public/base-art.js`, `public/main.js`, `tests/base-service.test.mjs`.
**Tests:**
- `service post: heals and fills like a refit station` — Medium at 30 HP: +30 HP per 120 supplying ticks; empty disc pool full after 120 ticks.
- `service post: F starts no refit` — F returns `resupply_only`; equipped state deep-equal before/after.
- `service post: starts no refit cooldown` — after a 5 s visit the player's refit cooldown is still 0.
- `service post: disabled band refuses with repair target` — at 150 HP reason `disabled`, text contains `270`.
- `service post: one claimant` — two actors same tick: lower stable ID served, other `occupied`.
- `service post: unpowered with its grid` — power drill start: `home-post` refuses `unpowered`.
**Done when:** as B3 browser check, at `home-post` in the Power drill.

### B5 — Installations, Claim Pylon and Outpost drill (≈700 lines)

**Goal:** neutral → home capture with revalidation; redundancy is visible in the browser.
**Allowlist:** `public/base/ownership.js`, `public/base/registry.js`, `public/base/service-gate.js`, `public/base/layouts/outpost-drill.js`, `public/base-art.js` (pylon, solar array, field generator blockouts), `public/game.js`, `public/main.js`, `tests/base-ownership.test.mjs`.
**Tests:**
- `pylon: claim needs 240 continuous ticks` — 239 ticks then leave → no transfer, progress 0; 240 ticks → one `installation_owner_changed`.
- `pylon: contest pauses progress` — 100 ticks, hostile enters for 50, leaves → transfer at tick 290.
- `pylon: lockout 600 ticks` — second claim starting at once cannot complete before tick 600 after transfer.
- `pylon: transfer touches only its installation` — home installation state deep-equal before/after.
- `pylon: transfer revalidates users` — actor mid-refit at outpost post → `service_cancelled {reason:'ownership_changed'}`, no mutation.
- `pylon: transfer keeps hp, power and wiring`.
- `neutral: serves nobody` — reason `unclaimed` for home and enemy actors.
- `drill: outpost redundancy` — wreck solar: post powered; wreck generator: post `unpowered`; repair solar to 250 + 120 ticks: powered.
- `power: field generator is a full source` — fixture domain fed only by a `field_generator`: live; wreck at ≤ 45 HP → dark; repair to 225 + 120 ticks → live. (Its blockout ships in `base-art.js` for map plans; no drill places one.)
**Done when:** as B3 browser check, plus pylon progress ring with numeric percentage.

### B6 — Field Refit Station, Supply Cache, reserves and deployers (≈750 lines)

**Goal:** finite field services with visible depletion and exactly-once removal.
**Allowlist:** `public/base/reserve.js`, `public/base/deploy.js`, `public/base/registry.js`, `public/base/service-gate.js`, `public/stations.js` (ledger debit call sites only), `public/base/layouts/field-drill.js`, `public/base-art.js`, `public/game.js`, `public/main.js`, collision module (unregister call only), `tests/base-field.test.mjs`.
**Tests:**
- `reserve: heal costs 0.5 su per HP` — cache at 400, heal 100 HP → 350.
- `reserve: partial final grant then depleted` — reserve 5, heal demand 20 HP → 10 HP applied, reserve 0, one `reserve_depleted`, next tick `depleted`.
- `reserve: field refit is atomic` — reserve 30, refit needing 50 → `insufficient_reserve`, equipment and reserve unchanged.
- `field refit: armour change refused` — Light at field refit with Medium preset → `armour_change_unavailable`.
- `field refit: rejects deployer packs` — preset with pack `supply_cache` → `illegal_item`.
- `field refit: does not restock deployers` — profile `restocksDeployers === false`.
- `deploy: each validate reason` — one fixture per §5.3 row returns that reason and consumes nothing.
- `deploy: removal exactly once` — 200 damage from three simultaneous blasts → one `structure_removed`; collider no longer blocks a test ray; claimant released.
- `deploy: ids never reused` — remove `dep-home-1`, deploy again → `dep-home-2`.
**Done when:** as B3; Field supply drill completes in the browser.

### B7 — Command Station authority (≈450 lines)

**Allowlist:** `public/base/command.js`, `public/base/registry.js`, `public/base/layouts/outpost-drill.js`, `public/base-art.js`, `public/game.js`, `public/input.js` (route body input while linked), `public/main.js`, `tests/base-command.test.mjs`.
**Tests:**
- `command: link after 42 ticks` — `getCommandSession` is null at tick 41 and `valid:true` at 42.
- `command: each end reason` — one fixture per §9.1 reason: `getCommandSession(...).valid === false` that tick and `null` the next; a stub `releaseAllForStation` is called exactly once with that station ID.
- `command: one operator per station` — second actor refused `occupied`.
- `command: carrier refused` — `carrying_flag`.
- `command: body input ignored while linked` — 120 ticks of W input: feet position unchanged.
- `command: works without the sensors plan` — no `registerCommandHandlers` call: link succeeds, HUD state reports 0 devices, session end throws nothing.
**Done when:** as B3; in the Outpost drill after the claim, link, unlink with F, and a disc self-hit ending the session are shown. Power-loss and ownership-change ends are fixture-only (the solo player cannot damage friendly equipment).

### B8 — Vehicle Terminal and Pad infrastructure (≈400 lines)

**Allowlist:** `public/base/vehicle.js`, `public/base/registry.js`, `public/base/layouts/outpost-drill.js`, `public/base-art.js`, `public/main.js`, `tests/base-vehicle.test.mjs`.
**Tests:**
- `vehicle: refusal order` — fixtures for disabled pad, unpowered pad, busy, obstructed (actor capsule on pad) and no vehicle provider each return their own code.
- `vehicle: obstruction never moves anything` — actor positions deep-equal before/after refused order.
- `vehicle: busy 360 ticks` — stub provider: second order refused `pad_busy` until tick 360.
**Done when:** as B3; standing on the pad shows `Pad obstructed`, stepping off shows `No vehicles available in this build`.

### B9 — Release integration (≈350 lines plus generated files)

**Goal:** documentation, audio, standalone and acceptance evidence.
**Allowlist:** `public/audio.js`, `public/audio/v1/*`, `tools/generate-audio.py`, `public/index.html`, `public/main.js`, `public/standalone.html` (regenerated), `README.md`, `docs/HANDOFF.md`, `docs/AUDIO_SPEC.md`, `docs/STATIONS_AND_LOADOUTS_SPEC.md` (one cross-reference line to this plan), `tests/audio.test.mjs`.
**Content:** four new original generated cues `power_down`, `power_up`, `pylon_claimed`, `reserve_depleted`, wired to §8/§9 events with per-item coalescing; drill descriptions in help; HANDOFF verification record.
**Tests:** `audio: base cues coalesce` — 120 `reserve_changed` events in one second start at most 4 voices; existing audio tests pass.
**Done when:** `npm run export -- public/standalone.html` regenerated; §15 checks recorded with browser/device.

## 15. Player-facing acceptance checks (browser playtest)

1. Normal flag exercise: both Refit Stations behave exactly as before; no power text appears anywhere.
2. Power drill: at the home Refit Station read `No power — Home grid offline`. Repair the generator; see `Repairing 300/500`, then `Power restoring…` for about one second, then refit with F.
3. Power drill: while refitting, nothing else changes when power returns; no free heal on restoration.
4. Outpost drill: Service Post shows `Unclaimed — hold the Claim Pylon`. Shoot the Solar Array to a wreck; the post's lamp and HUD still read `1/2 sources`.
5. Outpost drill: wreck the Generator too; HUD reads `Outpost grid offline` immediately.
6. Outpost drill: stand 2 s on the pylon; progress shows; leaving early resets it. After the claim the home base status is unchanged.
7. Outpost drill: repair the Solar Array to 250; after the restoring second the post heals and resupplies; F says `Resupply only — no refit here`.
8. Outpost drill: link at the Command Station; F unlinks; shooting yourself with a disc ends the link with a visible reason.
9. Outpost drill: stand on the pad and order at the terminal → `Pad obstructed`; step off → `No vehicles available in this build`.
10. Field supply drill: disc-jump to lose HP, heal at the Supply Cache, watch the reserve fall to `Supply Cache depleted`.
11. Field supply drill: destroy the enemy Field Refit Station; it disappears once, leaves no solid, and the Repair tool finds no target there.
12. Every refusal is readable as text without colour; R restarts each drill; no drill ever records a flag time.

## 16. Open product questions

| # | Question | Recommendation |
|---|---|---|
| 1 | Should a player be able to carry and deploy a Field Generator? | **No** for now; keep it map-placed so power stays a base objective. |
| 2 | Should depleted Supply Caches/Field Refit Stations be refillable (for example by standing at a Service Post)? | **No**; deploying a new one is the cost. Revisit after team play exists. |
| 3 | When should Relay Valley's normal exercise opt into power domains? | Only when a team mode exists; drills prove the systems until then. |
| 4 | Art cost: procedural blockout primitives now, or commissioned painted kits for seven new equipment silhouettes? | Blockout primitives now with readable lamps and labels; one art pass later per the ART_PIPELINE. |
| 5 | Four new generated sound cues (power down/up, pylon claimed, reserve depleted)? | **Yes**, generated with the existing deterministic tool; no licensed audio. |
| 6 | Team currency or purchase prices for fixed stations? | **No**; fixed stations stay unlimited; finite supply exists only in deployed reserves. |
