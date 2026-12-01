# Plan: packs beyond Energy/Shield, and personal recovery

**Status:** build-ready implementation plan, 1 December 2026. Not yet implemented. Every number here is a Long Feud starting value, not an original Tribes measurement. Original values in [packs-and-recovery.md](../weapons/packs-and-recovery.md) and [original-t1-values.json](../weapons/original-t1-values.json) are reference only.

This plan extends [WEAPONS_AND_COMBAT_SPEC.md](../WEAPONS_AND_COMBAT_SPEC.md) (owner of packs, energy, HP, medkit) and [STATIONS_AND_LOADOUTS_SPEC.md](../STATIONS_AND_LOADOUTS_SPEC.md) (owner of refit and station supply). It never contradicts them. Where this plan says "unchanged", the contract text wins.

## 1. Scope, non-goals and dependencies

### Scope

- A data-driven pack catalogue and one pack state machine that covers every pack kind: passive, toggled, deployer.
- Full behaviour for the non-deploying packs: Energy (unchanged), Shield (unchanged), **Ammo Pack** (new), **Veil Pack** (new worn sensor jammer).
- The carried side of six deployer packs and the hand-off interface their owning plans implement.
- Recovery: the contract medkit (unchanged), plus two respawning field pickups: **Med Patch** and **Supply Crate**.

### Non-goals

- Deployed object behaviour (placement surfaces, caps, HP, power, detection, firing). Owned by `PLAN_BASE_SERVICES_AND_POWER.md` (field station, supply cache) and `PLAN_SENSORS_TURRETS_DEPLOYABLES.md` (sentry, camera, pulse, motion, jammer mast). Sensor detection itself, including how a sensor consumes suppression, is also theirs.
- Dropping, throwing or picking up packs; ammo dropped on death; un-deploying an object back into a pack.
- Laser-rifle Energy Pack requirement (arsenal plan owns it; §3.1 gives it a query to call).
- Multiplayer replication, AI, purchase currency.
- Any change to slot counts 3/5/4, HP 100/150/200, one pack, one medkit, station-only refit, jet constants.

### Dependencies on NEXT_BUILD milestones

| Milestone | Deliverable this plan relies on |
|---|---|
| A | Normalised `energy ∈ [0,1]`, one resource allocator with a common paid fraction, recharge gate |
| B | HP, damage events with raw/absorbed/HP amounts, `lastDamageTick`, death once, restart reset, medkit state and H edge |
| C | `loadouts.js` `validateLoadout`, preset records with `packId`, refit commit, station supply loop, preset editor, restart spawn |
| D | All four ammo pools and capacities, Shield pack with Q toggle, lockout, events, pack HUD widget |
| E | Final solid colliders around both outposts (needed only by increment P5 pickup placement checks) |
| F | Audio event bridge and standalone export pattern (needed only by increment P6) |

P1–P4 start after D. P5 starts after D and E. P6 starts after F. Sibling plans do not block any increment: deployer and Veil rows stay hidden until the sibling registers support (§3.4, §3.5).

## 2. Decision table: the twelve source packs

| # | Source pack | Outcome | Long Feud ID / display name | Legal suits | Reason |
|---|---|---|---|---|---|
| 1 | Energy Pack | Keep as role, unchanged | `energy` / Energy Pack | All | Already in contract; default pack |
| 2 | Shield Pack | Keep as role, unchanged | `shield` / Shield Pack | Medium, Heavy | Already in contract (light excluded by owner rule) |
| 3 | Repair Pack | **Exclude** | — | — | Contract makes Repair and Medical held tools; a pack would add a second cost for the same role |
| 4 | Ammo Pack | Keep as role, simplified | `ammo` / Ammo Pack | All | Clear trade: endurance versus recharge. No drop/transfer quirks |
| 5 | Sensor Jammer Pack (worn) | Keep as role, **renamed** | `veil` / Veil Pack | Light, Medium | Infiltration role; renamed so it is not confused with the deployed jammer |
| 6 | Deployable Inventory Pack | Keep as role, **renamed**, carrier only | `field_refit` / Field Refit Pack | Medium, Heavy | Forward refit; object owned by base-services plan |
| 7 | Deployable Ammo Pack | Keep as role, **renamed**, carrier only | `supply_cache` / Supply Cache Pack | Medium, Heavy | Forward ammo point; object owned by base-services plan |
| 8 | Turret Pack | Keep as role, **renamed**, carrier only | `sentry` / Sentry Pack | Medium, Heavy | Object owned by sensors/turrets plan |
| 9 | Camera Pack | Keep as role, carrier only | `camera` / Camera Pack | All | Generic name; object owned by sensors plan |
| 10 | Pulse Sensor Pack | Keep as role, carrier only | `pulse_sensor` / Pulse Sensor Pack | All | Generic name; object owned by sensors plan |
| 11 | Motion Sensor Pack | Keep as role, carrier only | `motion_sensor` / Motion Sensor Pack | All | Generic name; object owned by sensors plan |
| 12 | Deployable Sensor Jammer Pack | Keep as role, **renamed**, carrier only | `jammer_mast` / Jammer Mast Pack | All | Distinct from worn Veil; object owned by sensors plan |

No merges among deployers: each produces a different counterplay object. If a sibling plan drops or merges a deployed kind, remove or alias the matching row in `PACKS`; nothing else in this plan changes.

Recovery item decisions:

| Source item | Outcome | Long Feud ID / name |
|---|---|---|
| Repair Kit (carried, one) | Already replaced by contract medkit | `medkit` / Medkit (unchanged) |
| Repair Patch (world pickup) | Keep as role, **renamed**, healing only | `med_patch` / Med Patch |
| Ammo boxes / dropped ammo | Keep as role as a fixed respawning pickup; no death drops | `supply_crate` / Supply Crate |

Renames recorded: Sensor Jammer Pack → Veil Pack; Deployable Inventory Pack → Field Refit Pack; Deployable Ammo Pack → Supply Cache Pack; Turret Pack → Sentry Pack; Deployable Sensor Jammer Pack → Jammer Mast Pack; Repair Patch → Med Patch; Repair Kit → Medkit (contract). "Repair" is reserved for structures in Long Feud, so no player-healing item uses it.

## 3. Pack specifications

### 3.0 Shared catalogue and state

New pure module `public/packs.js` (no DOM, no Three.js). It owns the catalogue and pack state. Milestone D's Shield logic moves behind it without behaviour change.

```
PACKS[id] = { id, displayName, legalSuits:[...], kind:'passive'|'toggle'|'deploy',
              rechargeMultiplier, upkeepPerSecond, minActivateEnergy,
              lockoutSeconds, ammoBonus:{}, deployKind, requires:null|'sensors' }
actor.pack = { id, active:false, lockoutUntilTick:0, consumedId:null }
```

`id` may be `'none'` only in live state after a deploy (§3.5). A preset's `packId` must be a real, available pack; `'none'` in a preset is rejected.

| Exported function | Contract |
|---|---|
| `createPackRegistry()` | Returns `{deployers:{}, sensorsAvailable:false}`; stored on the world/game object, never module-global |
| `isPackAvailable(id, registry)` | `false` for unknown IDs, for `requires:'sensors'` while `!registry.sensorsAvailable`, and for deploy kinds with no registered deployer |
| `legalPacksFor(suitId, registry)` | Available packs whose `legalSuits` include the suit, in catalogue order |
| `createPackState(id)` | Fresh record: inactive, no lockout, `consumedId:null` |
| `packRechargeMultiplier(actor)` | 1.5 for `energy`, 1.0 for every other ID including `none` |
| `packUpkeepRequest(actor, dt)` | `upkeepPerSecond * dt` if active, else 0 |
| `settlePackFunding(actor, paidFraction, tick)` | Called once after allocation; switches a toggle pack off on shortfall (§3.2, §3.4) |
| `packBlocksRecharge(actor)` | `true` only for active Shield (contract rule) |
| `requestPackUse(world, actor, tick)` | Handles the Q edge for every kind; returns `{accepted, reason, events}` |
| `onPackChanged(actor, newId, tick)` | Refit hook: different ID stops the old effect and creates fresh state but **copies `lockoutUntilTick`**; same ID returns unchanged |
| `ammoCapacity(itemId, suitId, packId)` | Base capacity from D plus `PACKS[packId].ammoBonus[itemId] ?? 0` |

`validateLoadout` (from C) calls `isPackAvailable` and `legalSuits`. A stored preset whose pack is unavailable is invalid and falls back to its default under the existing storage-recovery rule.

**Use-pack input.** Q, new press, is the single pack input for every kind (contract binding, extended). Key repeat never retriggers. Touch uses the existing Pack button. Only an **accepted** pack action counts as a "pack-activation action" that cancels station service or a pending refit. A rejected or passive Q cancels nothing.

**Energy ledger.** Per tick, requests are jets `drain*dt`, useful tool work, Shield upkeep `0.06*dt`, Veil upkeep `0.08*dt`. With available energy `E` and total request `R`, paid fraction `p = min(1, E/R)` (1 when `R = 0`). Debit `p*R` once. Recharge after allocation is `intrinsic * packRechargeMultiplier(actor) * dt`, where `intrinsic = currentRate / 1.5` (light 0.14, medium 0.20/1.5, heavy 0.19/1.5 per s). Recharge gate is the contract gate plus nothing new: Veil does not block recharge.

**Lockouts** are stored in ticks: 1.0 s = 120 ticks. They survive refit and pack change, and they freeze during pause. Restart clears them.

### 3.1 Energy Pack — `energy` (unchanged)

All suits. Passive. Recharge multiplier 1.5. Q produces no event and no resource change; HUD shows `Energy Pack — passive`. Default pack for all three presets. Export `packGrantsEnergyBoost(actor)` (`true` only for `energy`) so a later laser-rifle rule can query it.

### 3.2 Shield Pack — `shield` (unchanged)

Medium/Heavy. Behaviour exactly as contract §5: activation needs `E ≥ 0.05` and no lockout, upkeep 0.06/s, blocks recharge, absorbs hostile damage at 0.01 energy per HP, self-blast bypasses, depletion or manual off gives 120-tick lockout. P1 moves it into `packs.js`; its D tests must still pass unmodified.

### 3.3 Ammo Pack — `ammo`

Role: carry more rounds; pay with slower energy recovery. All suits. Passive; Q does nothing.

| Pool | Bonus capacity | Light | Medium | Heavy |
|---|---:|---:|---:|---:|
| Disc | +10 | 25 | 25 | 25 |
| Bullet | +100 | 200 | 250 | 300 |
| Grenade (launcher) | +5 | 15 | 15 | 20 |
| Mortar | +4 | illegal | illegal | 12 |
| Later pools (plasma, hand grenade, mine, beacon) | +20 / +2 / +1 / +1 | applied only once that pool exists | | |

- Recharge multiplier 1.0, so a light suit recharges at 0.14/s instead of 0.21/s. No Shield.
- Medkit cap stays 1. Energy is unaffected otherwise.
- **Refit onto `ammo`:** pools keep their counts; the larger capacity is filled only by station supply or a Supply Crate.
- **Refit off `ammo`:** each pool clamps to `ammoCapacity` without the bonus; excess is discarded (contract clamping rule).
- **Station supply:** "one full capacity per second" uses the extended capacity, so an empty pool still fills in 1.0 s.
- **Death/restart:** spawn grants full extended capacity when the selected preset carries `ammo`.
- **Pause:** no effect. **Empty energy:** no effect.
- HUD: `Ammo Pack — passive`; ammo readouts show `count / extendedCapacity`.
- Events: none of its own; refit and supply events already carry counts.

### 3.4 Veil Pack — `veil`

Role: a worn suppression field that hides the wearer and nearby teammates from **suppressible** enemy sensors. Light and Medium only. Toggle on Q. `requires:'sensors'`: hidden from the preset editor and rejected by validation until the sensors plan sets `registry.sensorsAvailable = true`.

| Value | Long Feud start |
|---|---:|
| Activation minimum energy | 0.05 |
| Upkeep | 0.08 energy/s (continuous consumer) |
| Blocks recharge | No |
| Field radius | 18 m sphere |
| Field centre | Wearer capsule centre: `feet + (0, height/2, 0)` |
| Manual-off or depletion lockout | 1.0 s (120 ticks) |

Net idle energy while active: light `0.14 − 0.08 = +0.06/s`, medium `0.1333 − 0.08 = +0.0533/s`. Jetting while active spends `drain + 0.08` per second with no recharge.

State machine: `off → active` on accepted Q (alive, energy ≥ 0.05, `tick ≥ lockoutUntilTick`). `active → off` on Q (lockout 120 ticks, `veil_toggled {on:false, reason:'manual'}`). `active → off` in `settlePackFunding` when this tick's `p < 1` (the partial payment is still debited; lockout 120 ticks; `veil_depleted`). No automatic reactivation.

Effect: the field exists for a tick only if the Veil is still active after `settlePackFunding`. A friendly-team actor (wearer included) whose capsule centre is within 18 m of an active field centre is **veiled from every hostile team**. Enemy actors inside the field are not veiled. Unsuppressible sensors, direct player sight, and turret own-sight are unaffected; the sensors plan owns those paths.

Hand-off to the sensors plan:

- `listVeilFields(world)` → `[{sourceId, ownerId, team, center:{x,y,z}, radius}]`, stable order by `ownerId`.
- `isActorVeiledFrom(world, actor, observerTeam)` → boolean; `false` when `observerTeam === actor.team`.
- The sensors plan calls these only for sensors it marks suppressible, and merges them with its own Jammer Mast fields.

Edge cases: refit to another pack stops the field that tick; refit keeping `veil` preserves active state and lockout. Death: off, no event spam beyond `veil_toggled {reason:'death'}`. Restart: off, lockout cleared. Pause: frozen. Veil does not interact with weapons, tools, medkit or jets except through the shared ledger. HUD: `Veil — On / Off / Depleted / Locked 0.6 s`, plus a faint 18 m ring visible to its own team only (presentation).

### 3.5 Deployer packs (carried side only)

Rows 6–12 in §2 share this behaviour. Each row has `kind:'deploy'`, `rechargeMultiplier:1.0`, no upkeep, and a `deployKind` equal to its pack ID.

**What the carrier gives up:** the Energy Pack's 1.5× recharge and the Shield. No speed, jet or HP penalty (contract: pack mass changes nothing).

**Availability:** a deployer row is available only after its owning plan calls `registerDeployer(registry, deployKind, deployer)`. Until then the editor hides it and validation rejects it.

**Deployer interface (implemented by the sibling plans):**

```
deployer.validate(world, request) -> { ok:true, transform } | { ok:false, reason }
deployer.commit(world, request, transform) -> { ok:true, objectId } | { ok:false, reason }
request = { tick, actorId, team, suitId, packId, eye:{x,y,z}, aimDir:{x,y,z},
            feet:{x,y,z}, velocity:{x,y,z}, grounded, carryingFlag }
```

Both functions are pure over `world` except `commit`, which creates the object. Reach, surface, clearance, team caps, density and power rules all live in the sibling's `validate`. `reason` is a short player-facing string (for example `Surface too steep`, `Team limit reached`).

**Deploy flow on an accepted Q edge (tick step 1, start-of-tick pose):**

1. Reject without calling the deployer if dead, if the objective phase is `complete`/`failed`, or if `pack.id` is not a deployer. Reason `Cannot deploy now`.
2. Call `validate`. On failure: return `{accepted:false, reason}`; emit `pack_deploy_rejected {packId, reason}` subject to the coalescing rule below; consume nothing; cancel nothing.
3. Call `commit`. On failure: same as step 2.
4. On success: set `pack = createPackState('none')` with `consumedId = packId`; emit `pack_deployed {packId, deployKind, objectId, position}`; set every held item's ready tick to `max(existing, tick + 30)` (0.25 s); cancel station service and any pending refit.

Rejections coalesce to at most 2 notices per second while Q is pressed repeatedly. A medkit in progress continues.

**Restocking a consumed deployer.** While `pack.id === 'none'` and `consumedId` is set, ordinary friendly station supply restores `consumedId` after **2.0 s** (240 ticks) of continuous supplying. Progress resets on interruption, like medkit restock. Emit `pack_restocked {packId}`. A refit to any preset also replaces `none` (the preset's pack differs from `none`). Recommendation to the base-services plan: a deployed Field Refit station does not restock deployer packs, so deployers cannot chain-deploy.

**Edge cases:** death leaves deployed objects to their owning plan; restart spawns the preset pack fresh with `consumedId:null`. Pause freezes restock progress. Empty energy does not block deploying. HUD: `Sentry Pack — Q to deploy`, last rejection reason for 2 s, then `No pack — restock at a station` after deploy.

## 4. Recovery items

### 4.1 Medkit (unchanged contract)

H, new press: 35 HP over 2.0 s, one carried, consumed on activation, cancelled by positive hostile/self damage before that tick's healing, by firing, tool use, death or restart; no refund; blocks station service while active; restocked by 1.0 s of station supply. This plan adds only: Ammo Pack does not raise the cap; Supply Crates do not restock it; a Med Patch heal may run at the same time.

### 4.2 Med Patch — `med_patch` (world pickup)

| Value | Long Feud start |
|---|---:|
| Heal | 25 HP over 1.0 s (25 HP/s) |
| Collect condition | Alive, `HP < maxHP`, no patch heal already running |
| Contact | Swept capsule-centre segment within 1.6 m of pickup centre |
| Pickup centre | Ground height + 0.6 m |
| Respawn | 20 s (2400 ticks) after collection |
| Energy cost | None |

The heal is a separate `actor.patchHeal = {remaining, rate}` channel, paid in tick step 5 after the medkit. Total healing per tick clamps to the HP deficit; reaching full HP ends both channels with no refund. **Any positive hostile/self damage cancels the remaining patch heal before that tick's healing** (same rule as medkit and station: damage stops timed healing). Firing and tool use do not cancel it. It does not block station service. Death and restart clear it.

### 4.3 Supply Crate — `supply_crate` (world pickup)

| Value | Long Feud start |
|---|---:|
| Grant | `floor(0.5 * ammoCapacity)` to each equipped finite pool, clamped to capacity |
| Collect condition | Alive and at least one equipped finite pool below capacity |
| Contact / centre | Same as Med Patch |
| Respawn | 30 s (3600 ticks) |
| Does not restore | HP, energy, medkit, packs |

### 4.4 Pickup placement and lifecycle

`public/pickups.js` (pure) exports `PICKUP_TYPES`, `DEFAULT_PICKUP_LAYOUT`, `createPickups(layout)`, `stepPickups(world, actors, previousFeet, tick)`, `resetPickups(world)`. Contact reuses `pointSegmentDistanceSquared` from `game.js`. Same-tick contention resolves by stable actor ID.

Default layout, for each base `b` with `d = sign(−b.x)` (toward map centre): Med Patch at `(b.x + 26d, heightAt + 0.6, +16)`; Supply Crate at `(b.x + 26d, heightAt + 0.6, −16)`. Four pickups total. They are non-solid, outside the 12 m staging sphere and outside the station footprint and service corridor. Collecting one in `ready` phase means the player has left staging, so the clock starts by the existing rule. If milestone E puts a solid there, move the point along ±z by at most 6 m and record the change in the increment report.

Restart and Repair-drill start reset all pickups to available. Completed/failed runs freeze pickups. Events: `pickup_collected {pickupId, type, actorId, amounts}`, `pickup_respawned {pickupId}`, `patch_heal_interrupted {actorId, remaining}`.

Presentation: neutral white/graphite markers (never cyan/amber team colours), a cross plate for Med Patch and a crate for Supply Crate, with a text label in range. Show a dimmed outline plus countdown while respawning.

### 4.5 Tick placement

Step 1: Q edge (Veil toggle, deploy), H edge. Step 2: allocation including Veil upkeep, then `settlePackFunding`. Step 4: damage cancels medkit and patch heal. Step 5: medkit heal, patch heal, station supply (including deployer restock). Step 6: recharge with `packRechargeMultiplier`, then `stepPickups` (collection uses the end-of-tick feet and this tick's previous feet; a patch collected this tick starts healing next tick).

## 5. Tribes feel versus Long Feud tweaks

| Topic | Tribes feel we keep | Long Feud tweak |
|---|---|---|
| One backpack | One pack slot competes between energy, defence, logistics and deployables | Same; repair moved to held tools, so the slot never carries a repair gun |
| Energy Pack | Default mobility pack; everything else costs recharge | Exact 1.5× multiplier; other packs recharge at intrinsic rate |
| Ammo Pack | Longer fights without returning to base | Fixed named bonuses; no drop/transfer behaviour; no medkit bonus |
| Worn jammer | Costs energy while on; hides from some sensors only | Renamed Veil; Light/Medium only; hides wearer's team only (original had no team filter); does not block recharge |
| Deployers | Pack consumed on placement; larger armour carries base-building kit | Same suit split; consumed pack restocks after 2 s station supply; no un-deploy |
| Deploy input | Use-pack key places the object | Q for every pack kind; instant on press, validated, 0.25 s weapon lock |
| Repair Kit | One carried, gradual heal | Medkit 35 HP / 2 s with damage interruption (contract) |
| Repair Patch | Touch a pickup to heal a little | Med Patch 25 HP / 1 s; same damage-interrupt rule as every timed heal |
| Ammo pickups | Field ammo keeps you out longer | Fixed respawning Supply Crate; no death drops in solo |

## 6. Delivery increments

Each increment is one coding-agent dispatch. Verify command for all: `npm test` (must pass with zero failures, including every pre-existing test). Never touch: `public/terrain.js`, jet/walk/ski constants in `public/physics.js`, `public/audio/`, `public/art/`, `tools/`, sibling-plan modules (sensors, turrets, base services, power), `docs/` other than files named, `public/standalone.html` (P6 only).

### P1 — Pack registry and state machine (≈400 lines)

**Goal:** move Energy and Shield behind `public/packs.js` with no behaviour change; add catalogue rows for all eleven Long Feud packs, with Ammo/Veil/deployers unavailable.
**Allowlist:** `public/packs.js` (new), `public/resources.js`, `public/loadouts.js`, `public/combat.js` (pack call sites only), `tests/packs.test.mjs` (new).
**Tests:**
- `packs: catalogue lists eleven packs and excludes repair` — `Object.keys(PACKS)` equals the eleven IDs in §2 order; `PACKS.repair` is undefined.
- `packs: legal packs per suit with empty registry` — light → `['energy']`; medium/heavy → `['energy','shield']`.
- `packs: energy pack recharge equals current traversal` — light idle 120 ticks from E=0.5 gains 0.21 ± 1e-9.
- `packs: shield behaviour unchanged after move` — all milestone D shield tests pass unmodified (asserted by their presence in the run).
- `packs: Q on energy pack is a no-op` — `requestPackUse` returns `accepted:false`, no events, energy unchanged, pending refit still pending.
- `packs: pack change keeps lockout` — shield locked until tick T, `onPackChanged` to `energy` then back: `lockoutUntilTick === T`, `active === false`.
- `packs: unavailable pack rejected by validateLoadout` — medium preset with `packId:'sentry'` and empty registry is rejected with that pack named.
- `packs: none is illegal in presets` — `packId:'none'` rejected.
**Done when:** tests pass, behaviour of default presets is byte-identical in existing trajectory tests, no UI change.

### P2 — Ammo Pack (≈350 lines)

**Goal:** enable `ammo` for all suits: capacity bonus, intrinsic recharge, refit clamping, station supply, spawn grant, editor and HUD.
**Allowlist:** `public/packs.js`, `public/weapons.js`, `public/loadouts.js`, `public/stations.js`, `public/main.js`, `public/index.html`, `public/styles.css`, `tests/packs.test.mjs`.
**Tests:**
- `ammo pack: extended capacities` — `ammoCapacity` returns 25/200/15 (light disc/bullet/grenade) and heavy mortar 12.
- `ammo pack: slower recharge` — light with `ammo`, idle 120 ticks from E=0.5 → 0.64 ± 1e-9.
- `ammo pack: refit off clamps` — heavy with 300 bullets refits to `energy`: bullets 200; no other pool changes.
- `ammo pack: refit on does not grant rounds` — light with 15 discs refits to `ammo`: discs stay 15.
- `ammo pack: station fills extended pool in one second` — empty disc pool with `ammo` reaches 25 after exactly 120 supplying ticks, not before tick 120.
- `ammo pack: spawn grants extended capacity` — restart with an `ammo` preset gives disc 25.
- `ammo pack: medkit cap unchanged` — station supply never gives a second medkit.
**Done when:** tests pass; editor lists Ammo Pack for all suits; HUD shows `count / capacity`.

### P3 — Veil Pack (≈450 lines)

**Goal:** implement Veil with allocator upkeep, depletion, lockout, field queries, and the `sensorsAvailable` gate.
**Allowlist:** `public/packs.js`, `public/resources.js`, `public/combat.js` (death/restart hooks), `public/main.js`, `public/index.html`, `public/styles.css`, `tests/packs.test.mjs`.
**Tests (registry with `sensorsAvailable:true` unless stated):**
- `veil: hidden until sensors exist` — empty registry: `legalPacksFor('light')` excludes `veil`; validation rejects it.
- `veil: heavy cannot equip` — heavy preset with `veil` rejected.
- `veil: activation needs energy` — E=0.04: Q rejected, state off; E=0.05: accepted.
- `veil: idle net recharge` — light active, idle 120 ticks from E=0.5 → 0.56 ± 1e-9.
- `veil: shares the ledger with jets` — light, jets held, veil on, from E=0.2: no recharge; veil switches off on the first tick with `p < 1`; `veil_depleted` once; lockout 120 ticks; energy never negative.
- `veil: no reactivation while locked` — Q during lockout rejected; Q at lockout end accepted.
- `veil: field membership` — friendly actor 17.9 m from wearer centre is veiled from the enemy team; at 18.1 m not veiled; an enemy actor at 5 m is not veiled; `isActorVeiledFrom(..., ownTeam)` is false.
- `veil: field absent on depletion tick` — `listVeilFields` is empty on the tick the veil depletes.
- `veil: refit and death` — refit to `energy` stops the field that tick; refit keeping `veil` preserves active state; death sets off; restart clears lockout.
**Done when:** tests pass; HUD shows the four Veil states with text, not colour alone.

### P4 — Deployer carrier and hand-off (≈500 lines)

**Goal:** `registerDeployer`, deploy flow, `none` state, station restock, events, HUD. No deployed objects are built here.
**Allowlist:** `public/packs.js`, `public/stations.js`, `public/loadouts.js`, `public/combat.js` (ready-tick lock), `public/main.js`, `public/index.html`, `public/styles.css`, `tests/packs.test.mjs`, `tests/fixtures/fake-deployer.mjs` (new, test-only).
**Tests (fake deployer records calls):**
- `deploy: row appears only after registration` — `legalPacksFor('medium')` gains `sentry` after `registerDeployer(...,'sentry',fake)`; light never gains it.
- `deploy: validate failure consumes nothing` — fake `validate` returns `{ok:false, reason:'Surface too steep'}`: pack still `sentry`, `commit` never called, one `pack_deploy_rejected` with that reason, pending refit still pending.
- `deploy: commit failure consumes nothing` — same assertions when `commit` fails.
- `deploy: success consumes the pack` — pack id `none`, `consumedId === 'sentry'`, one `pack_deployed` with the fake `objectId`, selected weapon ready tick ≥ tick + 30, pending refit cancelled.
- `deploy: request carries authoritative pose` — fake receives start-of-tick `eye`, `aimDir`, `feet`, `team`, `suitId`.
- `deploy: dead or frozen actor cannot deploy` — no deployer call.
- `deploy: recharge after deploy is intrinsic` — `packRechargeMultiplier` is 1.0 for `none`.
- `deploy: station restock after two seconds` — 239 supplying ticks: still `none`; tick 240: `sentry`, one `pack_restocked`; interruption at tick 200 resets progress.
- `deploy: rejection notices coalesce` — 10 rejected Q edges within 0.5 s (60 ticks) return 10 `{accepted:false}` results but emit exactly 1 `pack_deploy_rejected` event.
**Done when:** tests pass; HUD shows deploy prompt, last reason, and `No pack` state; no sibling module is created or edited.

### P5 — Med Patch and Supply Crate (≈450 lines)

**Goal:** pure pickup module, patch heal channel, crate grant, respawn, reset, presentation.
**Allowlist:** `public/pickups.js` (new), `public/combat.js` (patch heal channel and damage cancel), `public/game.js` (call `stepPickups`, reset), `public/main.js`, `public/world-art.js` (non-solid markers only), `tests/pickups.test.mjs` (new).
**Tests:**
- `pickups: patch heals 25 over one second` — light at 50 HP collects: HP 75 ± 1e-9 after 120 ticks, not before tick 120.
- `pickups: full health does not collect` — pickup stays available, no event.
- `pickups: damage cancels patch heal` — self damage at tick 60: no further patch healing, one `patch_heal_interrupted`.
- `pickups: patch and medkit stack but never overheal` — at maxHP−10 with both running, HP ends exactly at maxHP.
- `pickups: crate grants half capacity` — light disc 3/15 → 10; bullets 100/100 unchanged; with `ammo` pack disc 3/25 → 15.
- `pickups: crate ignored when full` — no collection, no respawn timer.
- `pickups: respawn timing` — patch unavailable for 2399 ticks, available at tick 2400, one `pickup_respawned`.
- `pickups: swept contact` — a 60 m/s skier passing within 1.5 m between ticks collects; passing at 1.7 m does not.
- `pickups: restart resets` — collected pickups are available after restart; patch heal cleared.
- `pickups: layout clear of solids and staging` — every default point is outside the 12 m home sphere, outside station footprints/corridors, not inside any solid collider, and within 0.3 m of `heightAt + 0.6`.
**Done when:** tests pass; markers render non-solid with labels and countdown.

### P6 — Presentation, controls and docs (≈300 lines)

**Goal:** finish player-facing integration after milestone F.
**Allowlist:** `public/main.js`, `public/input.js` (touch Pack label only), `public/audio.js` (map new events to existing generic cues; no new assets), `public/index.html`, `public/styles.css`, `public/standalone.html` (regenerate via `npm run export -- public/standalone.html`), `README.md`, `docs/HANDOFF.md`, `docs/AUDIO_SPEC.md` (list the new events as future cues), `docs/WEAPONS_AND_COMBAT_SPEC.md` (one pointer row in §13 to this plan).
**Tests:** `pack events are coalesced for audio` — 120 ticks of active Veil produce zero repeating audio events; one deploy produces one cue request. All prior tests pass.
**Done when:** help text documents Q for every pack kind and the two pickups; standalone regenerated; handoff lists what was verified in a browser and what was not.

## 7. Player-facing acceptance checks (browser playtest)

Run at the deployed or local URL with a real pointer-locked browser. Record browser, suit, preset and observed numbers.

1. Open Loadouts. Light lists Energy and Ammo only. Medium lists Energy, Shield, Ammo. Veil and deployers are absent until their owning features ship.
2. Queue Light with Ammo Pack, refit at home. Disc reads `15 / 25`. Stay in the bay 1 s. Disc reads `25 / 25`.
3. With Ammo Pack, jet to empty. Time the recharge to full. It takes about 7 s, against about 4.8 s with Energy Pack.
4. Press Q with Energy or Ammo Pack. Nothing happens and no notice spams.
5. Disc-jump to about 50 HP. Ski over a Med Patch. HP rises 25 over one second. The marker shows a countdown.
6. Collect a Med Patch, then disc-jump within one second. Healing stops at once.
7. Empty some discs. Touch a Supply Crate. Discs rise by half capacity. At full ammo, the crate stays put.
8. Restart. All pickups are back; pack and ammo match the preset.
9. When sensors ship: equip Veil on Light, toggle Q, read `On`. Jet to empty. Veil reads `Depleted`, then `Locked`, then `Off`.
10. When a deployer ships: carry it, aim at an illegal spot, press Q. The reason shows and the pack stays. Deploy legally. HUD reads `No pack`. Stand in the bay 2 s. The pack returns.

## 8. Open product questions for the owner

| Question | Recommendation |
|---|---|
| Should Veil be Light/Medium only, or open to Heavy as in the original? | Light/Medium only. Heavy is the shielded anchor; stealth belongs to runners. |
| Should the solo flag exercise include field pickups (four total), which make routes slightly more forgiving? | Yes. They reward route knowledge, the core Tribes skill, and cost nothing to tune later. |
| Should station supply restock a deployed pack automatically (2 s), or only on F refit? | Automatic 2 s restock. It keeps base-building quick without a menu visit. |
| Should Ammo Pack also carry a second medkit? | No. One medkit stays a fixed rule players can learn. |
| Should packs or ammo drop on death for teammates to collect in later multiplayer? | Defer to the multiplayer plan; solo has no one to collect them. |
