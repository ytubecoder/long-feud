# Plan: sensors, turrets and deployables

Status: build-ready implementation plan, 1 December 2026. It turns the defence and information half of [map-items](../map-items/README.md) into fixed Long Feud decisions and dispatchable increments. It extends [WEAPONS_AND_COMBAT_SPEC.md](../WEAPONS_AND_COMBAT_SPEC.md) (the "combat spec") and [STATIONS_AND_LOADOUTS_SPEC.md](../STATIONS_AND_LOADOUTS_SPEC.md) and must not contradict them.

Every number here is a **Long Feud starting value**. Original T1 values in [sensors-turrets-and-deployables.md](../map-items/sensors-turrets-and-deployables.md) are reference only. Time is given in seconds and in simulation ticks (1 tick = 1/120 s). Distances are metres.

## 1. Scope, non-goals, dependencies

**In scope:** pulse sensors, motion sensors, cameras, jamming (worn Veil consumed, Jammer Mast owned here), per-team contact tracks and their HUD, four turret types (three fixed, one deployable), deterministic automatic targeting, turret local energy and structural shield, manual control of turrets and cameras through a command station, the deployment system (validate, commit, caps, density, startup, dismantle, destruction, reset), scripted practice drones, five solo drills, presentation and tests.

**Non-goals:** enemy AI players, bots that move by decision rather than a fixed script, networking or replication, enemy base defences in the scored flag exercise (see open question 1), a drain (energy-stripping) turret (open question 2), indoor turrets (Relay Valley has no interiors), vehicles, team purchasing currency, capture switches, ownership transfer, deployable refunds, new audio assets (open question 4). The command station object, its access rules, power domains and the condition state machine belong to `PLAN_BASE_SERVICES_AND_POWER.md`. The carried packs, the Q input and pack consumption belong to `PLAN_PACKS_AND_RECOVERY.md`.

**Solo reality.** The game stays solo. Hostile turrets in drills fire real projectiles at the player through the combat rules. Practice drones walk fixed scripted paths and never shoot. Nothing here is described as multiplayer, AI or CTF.

**Depends on (merged and green first):**

| Source | Deliverable this plan uses | Needed by |
|---|---|---|
| NEXT_BUILD A | Combat config object in `weapons.js`; energy ledger `[0,1]`; allocator in `resources.js` | SD2 |
| NEXT_BUILD B | Actor HP/death; projectile spawn; owner grace; swept sphere vs terrain/solids/capsules; one-explosion radial damage with falloff and 3-sample LOS coverage; self/friendly policy; event buffer; fresh-attempt reset; projectile caps 128 global / 32 per owner | SD1–SD4 |
| NEXT_BUILD C | Stations, refit, `F` interaction priority, `loadouts.js` | SD3, SD5 |
| NEXT_BUILD D | Shield absorption ordering; structure damage path ("structures use shortest distance to their solid collision volume") | SD2 |
| NEXT_BUILD E | Shared solid-collider registry used by movement, projectiles and LOS, plus one LOS query `los(from, to, excludeIds)` | SD1, SD3 |
| NEXT_BUILD F | Integrated release, event-to-audio routing, standalone export | SD6, SD7 |
| Base services (capabilities, not increment numbers) | **BS-cond**: structure registry + condition machine; **BS-power**: `isPowered`; **BS-cmd**: command station sessions. Interfaces in §8.1 | BS-cond, BS-power: SD1+. BS-cmd: SD5 |
| Packs plan P3, P4 | Veil field queries; `registerDeployer` and the Q deploy flow. Interfaces in §8.2 | SD1 (Veil, optional fixture), SD3 (registration) |

If milestone E has not added a runtime add/remove for solids, SD3 adds exactly two exported functions (`addSolid`, `removeSolid`) to the module that owns the registry and nothing else in that module.

**Existing-function rule for the coding agent.** Where this plan says "the B projectile spawn", "the B blast function", "the E LOS query", "the BS condition machine" or similar, call the existing function with that responsibility. Do not write a second version. If it is not exported, export it unchanged. **Before SD1 is dispatched**, the foreman fills the "actual name" column of §8.3 from the merged code; the coding agent uses those names.

## 2. Renames

| Source term | Long Feud name | ID | Why |
|---|---|---|---|
| Plasma turret | Bolt turret | `bolt_turret` | Role name, not the source projectile name |
| Rocket turret | Seeker turret | `seeker_turret` | Role kept (long-range, heat-gated); new name |
| Mortar turret | Mortar emplacement | `mortar_emplacement` | Generic; marks it as crewed, not automatic |
| Remote turret / Turret Pack | Sentry | `sentry` | Matches packs plan `Sentry Pack` |
| Remote sensor jammer | Jammer Mast | `jammer_mast` | Matches packs plan `Jammer Mast Pack` |
| Sensor jammer pack (worn) | Veil | `veil` | Owned and renamed by packs plan |
| Large / medium pulse sensor | Base pulse sensor | `base_pulse_sensor` | One fixed size, not two |
| Remote pulse sensor | Pulse sensor (deployed) | `pulse_sensor` | Generic |
| Motion sensor, camera, command station | Unchanged | `motion_sensor`, `camera`, `base_camera` | Generic terms |
| ELF turret, indoor turret | Not built | — | See non-goals |

Weapon config IDs added by this plan (camelCase, like the arsenal plan): `boltRound`, `seekerMissile`, `sentryRound`, `emplacementShell`. All carry `turretOnly: true` and never appear in the preset editor.

## 3. Information model

### 3.1 Detector catalogue

"Origin" is the point rays start from: anchor + mount normal × head height.

| Kind | Fixed / deployed | Method | Range | LOS | Min target speed | Cone (full) | Suppressible | Pings target | Scan every | Power |
|---|---|---|---:|---|---:|---|---|---|---:|---|
| `base_pulse_sensor` | Fixed | Pulse | 220 m | Yes | 0 | 360° | Yes | Yes | 30 ticks (0.25 s) | Required |
| `pulse_sensor` | Deployed | Pulse | 110 m | Yes | 0 | 360° | Yes | Yes | 30 ticks | None |
| `motion_sensor` | Deployed | Motion | 40 m | **No** | 1.5 m/s | 360° | No | No | 12 ticks (0.1 s) | None |
| `base_camera` | Fixed | Camera | 80 m | Yes | 0 | 90° | No | No | 12 ticks | Required |
| `camera` | Deployed | Camera | 60 m | Yes | 0 | 90° | No | No | 12 ticks | None |
| Turret own sight | Each turret | Sight | Per §4.1 | Yes | 0 | 360° | No | No | 12 ticks | As turret |
| Actor sight | Every living actor | Sight | 60 m | Yes | 0 | 100° around view direction | No | No | 12 ticks | — |

Head heights: base pulse 6.0 m, deployed pulse 1.2 m, motion 0.3 m, base camera 3.0 m, camera 0.25 m. A detector scans on tick `t` when `(t + device.seq) % scanTicks === 0`, where `seq` is the device's integer sequence number.

### 3.2 Detection algorithm (one scan)

For detector `D` of team `T` that is **active** (§5.3: condition operational, powered if required, startup complete), for each actor `A` in ascending actor ID:

1. Skip unless `A.alive` and `A.team !== T` (practice targets are not actors and are never tracked).
2. Let `s50`, `s75` be points on `A`'s capsule axis at 50% and 75% of axis length (combat spec §7 samples).
3. Range: `|s50 − origin| ≤ range`. Boundary is inclusive.
4. Cone (cameras, actor sight): `dot(forward, normalize(s50 − origin)) ≥ cos(halfAngle)`. Camera half-angle 45° (`cos = 0.70710678`); actor sight 50°.
5. Speed: `|A.velocity| ≥ minSpeed`. Boundary inclusive.
6. Suppression: if `D` is suppressible and `A` is veiled from `T` (§3.4), skip.
7. LOS (if required): E LOS query from origin to `s50`, then to `s75`, excluding `D`'s own collider and `A`. Clear if either ray is clear.
8. Record: `track = tracks[T][A.id]` (create if absent). Set `lastTick = t`, `lastPosition = copy(A feet)`, `sources[D.id] = t`, `lastMethod = D.method`. If `D` pings, set `lastPingTick = t`.

After all scans of the tick: delete each track with `t − lastTick > 90` (0.75 s hold) and emit `sensor_contact_lost {team, targetId}`. A newly created track emits `sensor_contact_acquired {team, targetId, sourceId, method}`.

**Ping.** When a pinging detector records an actor whose track had no `lastPingTick` within the last 90 ticks, emit `player_pinged {targetId, team, sourceId}`. Coalesce to one per target per 120 ticks. Motion sensors, cameras and sight never ping: the target is not told.

**Team visibility.** A team "sees" an actor while that team holds a live track on it. Turrets of team `T` may engage only actors in `tracks[T]` (§4.2).

### 3.3 What the player sees

| Element | Rule |
|---|---|
| Contact marker | One per live `tracks[playerTeam]` entry. Drawn at `lastPosition + 2.2 m` up, not the live position. Text `CONTACT · P|M|C|S · 84 m` (method letter: Pulse, Motion, Camera, Sight). Amber diamond. If `t − lastTick > 30`, hollow at 60% opacity. Max 8, nearest first, ties by actor ID. Off-screen clamps like the objective marker |
| `DETECTED` banner | Shown 1.5 s after each `player_pinged` on the local player, then a small `TRACKED · PULSE` badge while any hostile track on the player has `lastPingTick` within 90 ticks |
| `VEILED` badge | While the local player is veiled from at least one hostile team: `VEILED · hidden from pulse` |
| Device card | When the aim ray hits any device within 60 m: `Bolt turret · HOSTILE · 320 / 400 HP · Shield 64% · Engaging`. States per §4.4 and §5.3 |
| Hostile tracks of the player | Never shown in the flag exercise. In drills only, a labelled `Drill view` draws a thin line from each hostile detector currently holding the player |

Text and shape always accompany colour.

### 3.4 Jamming

| Field | Owner | Radius | Centre | Team rule | Cost |
|---|---|---:|---|---|---|
| Veil (worn) | Packs plan | 18 m | Wearer capsule centre | Hides own-team actors only | 0.08 energy/s (packs plan) |
| Jammer Mast (deployed) | This plan | 40 m | Mast anchor + 1.0 m | Hides own-team actors only | None |

`isVeiledFrom(world, actor, observerTeam)` returns `false` when `observerTeam === actor.team`. Otherwise it returns `true` if packs-plan `isActorVeiledFrom(...)` is true, or any **active** same-team Jammer Mast has `|capsuleCentre − mastCentre| ≤ 40`. Compute veil state once per tick in phase T-C before scans; emit `veil_state_changed {actorId, veiled}` on change.

Jamming **does**: stop suppressible detectors (pulse sensors only) from creating or refreshing tracks. Existing tracks then age out after 90 ticks. **It does not**: hide anyone from motion sensors, cameras, turret own sight or actor sight; hide devices; break a Seeker missile (guidance uses heat, §4.3); hide enemy actors standing inside your field; affect projectiles, damage or the objective.

## 4. Turrets

### 4.1 Catalogue

| Field | Bolt turret | Seeker turret | Mortar emplacement | Sentry (deployed) |
|---|---|---|---|---|
| Role | General anti-personnel base defence | Long-range punishment of jetting | Crewed artillery, manual only | Forward choke-point denial |
| Automatic | Yes | Yes, hot targets only | **No** | Yes |
| Own sight range | 50 m | 80 m | 0 | 30 m |
| Fire range (muzzle to `s50`) | 90 m | 180 m | Ballistic, manual | 40 m |
| Muzzle height above anchor | 2.4 m | 3.0 m | 2.0 m | 1.1 m |
| Pitch limits (world) | −35° … +70° | −20° … +80° | +10° … +80° | −45° … +60° |
| Turn rate (yaw and pitch, each) | 120°/s | 60°/s | 45°/s | 180°/s |
| Aim tolerance to fire | 2.0° | 4.0° | — | 3.0° |
| Acquisition delay | 30 ticks (0.25 s) | 60 ticks (0.5 s) | — | 18 ticks (0.15 s) |
| Loss delay | 30 ticks | 30 ticks | — | 24 ticks (0.2 s) |
| Weapon config | `boltRound` | `seekerMissile` | `emplacementShell` | `sentryRound` |
| Fire interval | 90 ticks (0.75 s) | 300 ticks (2.5 s) | 360 ticks (3.0 s) | 60 ticks (0.5 s) |
| Local energy max / shot cost | 120 / 12 | 100 / 35 | 120 / 30 | 60 / 6 |
| Recharge | 10/s while active | 8/s while active | 10/s while active | 5/s while active |
| Structural shield | Yes | Yes | Yes | **No** |
| Max HP | 400 | 350 | 500 | 150 |
| Power | Required | Required | Required | None |
| Collider | Cylinder r 1.4, h 2.8 | Cylinder r 1.5, h 3.4 | Cylinder r 1.8, h 2.4 | Cylinder r 0.9, h 1.6 |

Local energy is a device number in `[0, max]`, unrelated to suit energy. A Bolt turret fires 10 shots from full, then about one shot per 1.2 s: sustained fire drains its shield.

### 4.2 Weapon configs (added to `weapons.js`, fired through the B projectile spawn)

| Field | `boltRound` | `seekerMissile` | `sentryRound` | `emplacementShell` |
|---|---:|---:|---:|---:|
| Launch speed | 90 m/s | 70 m/s | 80 m/s | 80 m/s |
| Gravity | 0 | 0 | 0 | 20 m/s² |
| Collision sphere radius | 0.10 m | 0.15 m | 0.06 m | 0.20 m |
| Owner grace | 0.25 s | 0.25 s | 0.25 s | 0.25 s |
| Arming | Immediate | Immediate | Immediate | 2.00 s, mortar bounce rules |
| Lifetime / expiry | 1.50 s / remove | 3.00 s / remove | 0.75 s / remove | 10.00 s / detonate |
| Max damage | 32 HP | 55 HP | 14 HP | 160 HP |
| Blast radius | 3.0 m | 6.0 m | 1.5 m | 20 m |
| Max light-suit impulse | 4 m/s | 14 m/s | 0 | 32 m/s |
| Inherited velocity | 0 | 0 | 0 | 0 |
| Guidance | None | 50°/s toward target while hot | None | None |

All damage uses the combat spec's one-explosion evaluation, team policy, Shield and HP. Turret projectiles carry `ownerId = device.id`, `ownerKind = 'structure'`, `ownerTeam = device.team`. A structure owner is never "self": its own blast on itself is friendly and deals 0. Turret projectiles count against the 128 global cap and a per-device cap of 8. A spawn rejected by a cap costs no energy and no cooldown, as for players.

**Seeker guidance** (SD2 adds this hook to the B projectile stepper, before the sweep): if the projectile has `guidance.targetId` and that actor is alive and hot, rotate velocity toward `s50 − position` by at most `50° × dt`, keeping speed. Otherwise fly straight. Guidance never re-targets.

**Hot.** An actor is hot while `tick − lastFundedJetTick ≤ 60` (0.5 s), where `lastFundedJetTick` is the last tick with funded jet thrust `> 0`. SD2 adds `lastFundedJetTick` to actor state, written by the allocator result. Drones carry a scripted `hot` flag.

### 4.3 Automatic targeting (phase T-C, devices in ascending `seq`)

**Eligibility** of actor `A` for turret `U` of team `T` at tick `t`:

1. `A.alive`, `A.team !== T`;
2. `A` is in `tracks[T]` (the turret's own sight feeds `tracks[T]` like any detector);
3. `|s50 − muzzle| ≤ fireRange`;
4. pitch of `s50 − muzzle` inside the pitch limits;
5. LOS from muzzle to `s50` or `s75` clear (excluding `U` and `A`);
6. Seeker only: `A` is hot.

**State machine** (`turret.state`):

| From | Condition (checked in this order) | To | Event |
|---|---|---|---|
| any | not active (§5.3) | `offline` (reason `destroyed`, `disabled`, `unpowered`, `starting`) | `turret_state_changed` |
| `offline` | active again | `idle`; target cleared, `nextFireTick` kept | `turret_state_changed` |
| any active | operator present | `manual` | `turret_state_changed` |
| `manual` | operator released | `idle` | `turret_state_changed` |
| `idle` | not automatic (emplacement) | stay `idle` | — |
| `idle` | scan due and ≥ 1 eligible actor | `acquiring`; `targetId` = min by (`|s50 − muzzle|²`, actor ID); `readyTick = t + acquireTicks` | `turret_target_acquired` |
| `acquiring` | `t ≥ readyTick` and target eligible | `engaging` | — |
| `acquiring` / `engaging` | target ineligible for `loseTicks` consecutive ticks | `idle`; target cleared | `turret_target_lost` |

A current target stays chosen while eligible; a closer actor does not steal it (stickiness). While the target is ineligible but within the loss delay, the turret holds fire and keeps aiming at `lastPosition`.

**Slew.** Desired direction is muzzle to a lead point. For non-guided rounds: `lead = s50 + v·τ`, `τ = |lead − muzzle| / speed`, two iterations starting from `τ = |s50 − muzzle| / speed`. Seeker uses no lead. Move yaw (shortest wrap) and pitch toward desired, each by at most `turnRate × dt`, then clamp pitch.

**Fire decision.** In `engaging`, with target eligible this tick, angle between barrel and desired ≤ tolerance, `t + 1 ≥ nextFireTick` and `energy ≥ shotCost`: write `pendingFire = {tick: t + 1, yaw, pitch, targetId}`. If only energy is short, set `depleted = true` (HUD `Depleted`).

**Fire execution** (phase T-B of the next tick, after player firing, devices in ascending `seq`): if the device is still active and not manual, call the B spawn with the config, muzzle position and barrel direction. On accept: `energy −= shotCost`, `nextFireTick = tick + interval`, set Seeker `guidance.targetId`. On reject: nothing debited. Clear `pendingFire` either way.

### 4.4 Structural shield and energy

Active fixed turrets and the active `base_pulse_sensor` (energy max 60, recharge 10/s) have a shield. Base-services calls this plan's absorb hook (§8.1 item 5) for each hostile damage event, after team policy and before HP:

`absorbed = min(raw × ratio(weaponId), energy)`; `energy −= absorbed`; HP takes `raw − absorbed`.

| Weapon | Ratio |
|---|---:|
| `chaingun` | 0.75 |
| `mortar`, `emplacementShell` | 0.25 |
| Every other weapon | 0.50 |

Inactive devices (offline for any reason) absorb nothing and do not recharge. Sentries, deployed sensors, cameras and the Jammer Mast have no shield. Recharge runs in T-C: `energy = min(max, energy + rate × dt)`, every active tick.

## 5. Devices, condition and power

### 5.1 Device record (plain data in `world.defence`)

```
device = { id:'dv:<seq>', seq, kind, team, ownerId|null, origin:'fixed'|'deployed',
  anchor:{x,y,z}, normal:{x,y,z}, mount:'upright'|'wall'|'ceiling', facingYaw,
  createdTick, startupUntilTick, released:false, removeAtTick:null,
  energy, yaw, pitch, state, offlineReason|null, targetId|null, readyTick,
  lostTicks, nextFireTick, pendingFire|null, depleted:false, operatorId|null }
world.defence = { devices:[...sorted by seq], nextSeq, tracks:{[team]:{[actorId]:track}},
  veiled:{[actorId]:bool}, counts:{team:{[team]:{[kind]:n}}, owner:{[actorId]:{[kind]:n}}},
  pingCoalesce:{[actorId]:tick} }
track = { targetId, firstTick, lastTick, lastPosition, lastMethod, lastPingTick|null, sources:{[deviceId]:tick} }
```

Every collection iterates in ascending `seq` or actor ID. No `Math.random`, no wall-clock time. State must survive `JSON.parse(JSON.stringify(...))` unchanged.

### 5.2 HP and condition (consumed from BS-cond)

| Kind | Max HP | BS policy | Re-enable HP (persistent only) |
|---|---:|---|---:|
| Bolt / Seeker / Emplacement | 400 / 350 / 500 | `persistent` | 25% of max |
| `base_pulse_sensor` / `base_camera` | 300 / 150 | `persistent` | 25% of max |
| `sentry` | 150 | `deployed` | — |
| `pulse_sensor` / `motion_sensor` / `camera` / `jammer_mast` | 80 / 50 / 40 / 60 | `deployed` | — |

This plan registers each device with BS-cond and reads its condition; it does not store HP or implement thresholds. Requested `deployed` policy: no disabled band, destroyed at 0 HP, removed 60 ticks (0.5 s) after destruction. Repair uses the existing Repair tool path on any friendly device that is not removed.

### 5.3 Active

`active(device, t) = condition === 'operational' && (device needs power ? isPowered(id) : true) && t ≥ startupUntilTick`. Only active devices scan, recharge, absorb, target, fire, or count as a Jammer Mast field.

## 6. Deployment

### 6.1 Kinds, caps, timing

| Kind | Mount allowed | Clearance shape | Startup | Team cap | Owner cap | Density rule (same team, horizontal anchor distance) |
|---|---|---|---:|---:|---:|---|
| `sentry` | Upright | Cylinder r 0.9, h 1.6 | 360 ticks (3.0 s) | 6 | 2 | ≤ 1 other sentry within 40 m; none within 8 m |
| `pulse_sensor` | Upright | Cylinder r 0.5, h 1.4 | 240 ticks (2.0 s) | 6 | 2 | No other `pulse_sensor` within 6 m |
| `jammer_mast` | Upright | Cylinder r 0.6, h 1.2 | 240 ticks (2.0 s) | 4 | 1 | No other `jammer_mast` within 30 m |
| `motion_sensor` | Upright, wall, ceiling | Sphere r 0.35, centre 0.3 m along normal | 120 ticks (1.0 s) | 8 | 3 | No other `motion_sensor` within 6 m |
| `camera` | Upright, wall, ceiling | Sphere r 0.30, centre 0.25 m along normal | 120 ticks (1.0 s) | 8 | 3 | No other `camera` within 6 m |

Mount from hit normal `n`: upright if `n.y ≥ 0.75` (slope ≤ 41.4°); ceiling if `n.y ≤ −0.75`; otherwise wall. Facing yaw: wall mounts face along `n` projected to horizontal; upright and ceiling mounts take the deployer's view yaw. Pitch of a camera's forward axis is 0 for upright/ceiling and the wall normal's pitch for walls. The collider equals the clearance shape.

### 6.2 `validate(world, request)` checks, in this order (first failure wins)

| # | Check | Reason string |
|---|---|---|
| 1 | Kind registered by this plan | `Cannot deploy that here` |
| 2 | Ray from `eye` along `aimDir`, length 4.0 m, hits terrain or a solid with `deploySurface !== false` before anything else. An actor capsule hit first fails | `No surface in reach` |
| 3 | Mount allowed for kind | `Surface too steep` |
| 4 | Upright cylinders on terrain: `heightAt` at 8 rim points (every 45°, radius r) within ±0.35 m of anchor height | `Ground too uneven` |
| 5 | Anchor outside every no-deploy zone: 12 m horizontal from either flag position; BS `listNoDeployZones()` boxes | `Too close to an objective or station` |
| 6 | Clearance shape intersects no solid (terrain excluded for the support face), no device collider, and no living actor capsule inflated by 0.1 m (deployer included) | `Blocked — clear the space` |
| 7 | Density rule | `Too close to another <display name>` |
| 8 | Team cap | `Team limit reached` |
| 9 | Owner cap | `Your limit reached` |

`validate` is pure: identical input gives identical output and nothing in `world` changes. It returns `{ok:true, transform:{anchor, normal, mount, facingYaw}}`. `previewDeploy` is the same function, exported under that name for presentation. Speed, grounding and flag carrying do not restrict deployment.

### 6.3 `commit(world, request, transform)`

Re-run `validate`; on failure return it unchanged (covers two same-tick deployers; actor-ID order decides who wins because packs step 1 runs in actor order). Otherwise: assign `seq`, register with BS-cond (`deployed` policy, no power domain), add the collider with `addSolid`, increment team and owner counts, set `startupUntilTick = tick + startup`, `energy = max`, `state = 'offline'` with reason `starting`, emit `deployable_placed {deviceId, kind, team, ownerId, anchor}`. Return `{ok:true, objectId}`. When startup ends emit `deployable_online {deviceId}` once.

### 6.4 Leaving the world — one release function

`releaseDeployable(world, deviceId, reason, tick)` with reason `destroyed`, `dismantled` or `reset`:

1. If `released` is true, return without effect.
2. Set `released = true`; decrement team and owner counts once; clear any operator (§7) and any track `sources` entry for this device; clear `pendingFire`.
3. `dismantled`/`reset`: remove collider and BS registration now, drop the record, emit `deployable_removed {deviceId, reason}`.
4. `destroyed`: emit `deployable_destroyed {deviceId}`; set `removeAtTick = tick + 60`. At that tick remove collider, registration and record and emit `deployable_removed {deviceId, reason:'destroyed'}`. The wreck is inactive and not repairable meanwhile.

Triggers: BS `structure_condition_changed` to `destroyed` → `destroyed`. **Dismantle**: owner's new F press, ray from eye ≤ 4.0 m whose first hit is that owner's own device, only when no station refit interaction is available (station refit keeps priority) → `dismantled`, no refund. Teammates cannot dismantle. Fresh attempt or drill restart → `reset` for every deployed device, in `seq` order.

**Owner death** leaves devices in place, still active and still charged to the owner's counts. **Refit** does not touch deployed devices. Friendly fire on devices is 0 under the combat team policy; the owner removes their own devices with dismantle.

### 6.5 Registration with the packs plan

At world creation, call `registerDeployer(registry, kind, {validate, commit})` for the five kinds and set `registry.sensorsAvailable = true` (enables Veil). Pack→kind mapping and suit legality stay in the packs plan.

## 7. Manual control

**Session.** A player in a valid BS-cmd command session may control one friendly controllable device: any fixed turret, `sentry`, `base_camera` or `camera`. The station UI lists `listControllables(world, team)`: active devices of that team in `seq` order with kind, label, state, HP and operator.

| Rule | Value |
|---|---|
| Take control | `takeControl(world, sessionId, deviceId, tick)`: device friendly, active, `operatorId === null`. Same-tick ties: lowest actor ID wins; the other gets `Device in use` |
| Manual aim | View yaw/pitch requests a desired direction; the device slews at **2× its automatic turn rate**, pitch-clamped. Cameras: yaw within ±60° of `facingYaw`, pitch −45°…+45° |
| Manual fire | Left mouse held; same config, interval, energy, caps and phase T-B execution as automatic fire. Cameras do not fire |
| Emplacement aim aid | Ballistic arc preview from the combat trajectory function with `emplacementShell`; range text |
| Cycle device | `Tab` next, `Shift+Tab` previous, in `seq` order, skipping unavailable devices |
| Exit | `F` new press or pause |
| Body | Stays at the station; movement input ignored; gravity and damage still apply |
| Automatic targeting | Suspended while manual; `idle` with no target on release |
| Detection while manual | The device keeps detecting as normal; camera forward follows the operator's view |

**Release** (one function, emits `control_ended {deviceId, actorId, reason}` once): `operator_exit`, `operator_died`, `operator_damaged` (any positive raw hostile or self damage before Shield, Long Feud tweak), `session_invalid` (BS-cmd says the session ended), `device_offline`, `device_removed`, `reset`. Check order each T-A: session validity, operator alive, operator damaged last tick, device active.

## 8. Interfaces

### 8.1 Needed from `PLAN_BASE_SERVICES_AND_POWER.md`

1. `registerStructure(world, {id, kind, team, maxHp, policy:'persistent'|'deployed', reenableHp, colliderIds, powerConsumer:boolean})` and `unregisterStructure(world, id)`.
2. `getCondition(world, id)` → `'operational'|'disabled'|'destroyed'`, plus `getHp(world, id)`.
3. `isPowered(world, id)` → boolean, for registered power consumers.
4. Event `structure_condition_changed {id, from, to}`, emitted in tick step 4, before phase T-C.
5. A per-structure pre-HP absorb hook: `setAbsorbHook(world, id, fn)`, where `fn(rawDamage, weaponId, tick) → absorbed`, called after team policy and before HP.
6. Command sessions: `getCommandSession(world, actorId)` → `{sessionId, stationId, team, valid}|null`. Ends when the player leaves, dies, takes damage, or the station is not operational or not powered.
7. `listNoDeployZones(world)` → axis-aligned boxes covering station bays, approaches and command stations.
8. The `deployed` policy described in §5.2.

**Provided back:** device records as power consumers; `listControllables`, `takeControl`, `releaseControl(world, deviceId, reason, tick)`; `releaseAllForStation(world, stationId, tick)`.

### 8.2 Needed from `PLAN_PACKS_AND_RECOVERY.md` (as published in its §3.4–3.5)

`listVeilFields(world)`, `isActorVeiledFrom(world, actor, observerTeam)`, `registerDeployer(registry, kind, deployer)`, `registry.sensorsAvailable`, and the request shape `{tick, actorId, team, suitId, packId, eye, aimDir, feet, velocity, grounded, carryingFlag}`.

**Provided back:** `deployer.validate` and `deployer.commit` for `sentry`, `pulse_sensor`, `motion_sensor`, `camera`, `jammer_mast`, with the reason strings of §6.2.

### 8.3 Name reconciliation (foreman fills before SD1)

| Plan term | Expected responsibility | Actual name (fill in) |
|---|---|---|
| B projectile spawn | Spawn from pose with config, owner, caps, events | |
| B projectile stepper | Per-tick sweep; SD2 adds guidance hook | |
| B blast function / structure path | One-explosion evaluation incl. structures | |
| E LOS query | Ray vs terrain + solids with exclusions | |
| E solid registry | Shared colliders; `addSolid`/`removeSolid` | |
| Allocator result | Funded jet amount per actor per tick | |
| BS-cond / BS-power / BS-cmd | §8.1 items 1–8 | |

### 8.4 Tick placement (combat spec §8 numbering)

| Phase | Where | Work |
|---|---|---|
| T-A | End of step 1 | Control release checks, `takeControl`, manual aim input, dismantle F edge. Packs plan's Q deploy calls `validate`/`commit` here; new devices exist for this tick's collision |
| T-B | Step 2, after player firing | Execute `pendingFire` (auto and manual) through the B spawn |
| — | Steps 3–4 | Combat resolves projectiles; BS applies damage, absorb hook, condition changes |
| T-C | New step 4b, after BS condition/power update, before step 5 | Process `destroyed` transitions and due removals; startup completion; recharge; veil state; detector scans; track ageing; turret state machine, slew and fire decision; drone path advance happens in step 3 with other actors |
| — | Step 6 | Events emitted with the tick's buffer |

A turret destroyed in step 4 of tick `t` never fires in tick `t + 1`.

### 8.5 Events

`sensor_contact_acquired`, `sensor_contact_lost`, `player_pinged`, `veil_state_changed`, `turret_state_changed {deviceId, from, to, reason}`, `turret_target_acquired`, `turret_target_lost`, `deployable_placed`, `deployable_online`, `deployable_destroyed`, `deployable_removed`, `control_started {deviceId, actorId}`, `control_ended`. Turret shots emit the combat spec's `weapon_fired` with `ownerKind:'structure'`; there is no separate turret-fire event. Payloads include `tick` and stable IDs.

## 9. Practice drones and drills

**Drone** (`drill_drone` actor, team `enemy`): 100 HP, capsule r 0.40 / h 1.80, not a player, never fires. It follows a looping list of `{to:{x,z}, speed, dwellTicks, hot, veiled}` segments on the terrain surface (`y = heightAt`). Position and velocity come from the script, not from physics. It takes damage through the normal actor path. On death it respawns at segment 0 after 264 ticks (2.2 s). Script flags: `hot` sets it hot for the Seeker; `veiled` makes `isVeiledFrom` true for it (stands in for a Veil wearer).

**Drills** are separate practice sessions, like the Repair drill: they abandon an active flag attempt, never record a time, and `R` restarts the same drill. Each lives in an area of its own; coordinates below are starting values. If a fixed device fails `validate`'s surface rules (checks 2–4 with a vertical ray), move it +4 m in x until it passes; SD4 records the final coordinates in its test.

| Drill | Setup | Player learns | Done when |
|---|---|---|---|
| D1 Turret range | Player Medium at (−300, 70). Hostile Bolt at (−262, 128), hostile Seeker at (−214, 150), hostile base pulse sensor at (−240, 166), all powered. A 6 × 3 × 1 m cover wall solid at (−282, 100) | Cover breaks LOS; Seeker only fires while you jet; shield absorbs less from mortar; destroying the sensor shrinks Seeker reach to its 80 m own sight | Both turrets destroyed. Message `Turret range cleared` |
| D2 Sensor watch | Home team base pulse sensor at (−320, 120); deployed home motion sensor (−290, 150) and camera (−300, 135) facing +z. One drone loop: open ground, behind a ridge, a 4 s dwell, a `veiled` segment | Pulse vs motion vs camera vs sight; markers lag; dwell beats motion; veil beats pulse only | Drone observed through each method letter at least once (HUD checklist) |
| D3 Evasion | Player Light with Veil (or without, if packs P3 is absent). Hostile base pulse sensor (−250, 150), hostile motion sensor (−230, 160), hostile Sentry (−220, 175). Goal beacon at (−200, 190) | Move with Veil on, stop near the motion sensor, keep outside 30 m sentry sight | Reach the goal; HUD shows `Detected for 4.2 s` total |
| D4 Command post | Home command station (BS), home Bolt, Emplacement and base camera. Three drones approach on staggered loops | Take control, cycle devices, fire the emplacement with the arc aid, release rules | 5 drone kills from manual fire |
| D5 Field kit | Player Medium with a Sentry Pack; drones from D2's loop | Placement preview, rejection reasons, startup, dismantle, caps | One sentry online and one drone kill by it |

D3 without packs P3 and D5 without packs P4 show `Requires the Veil/Sentry pack build` and are disabled in the menu. The scored flag exercise contains no defence devices.

## 10. Tribes feel vs Long Feud tweak

| Topic | Tribes feel kept | Long Feud tweak |
|---|---|---|
| Layers | Sensors detect, turrets act, power and damage gate both | Same, with one explicit `active()` rule and a reason for each offline state |
| Pulse sensors | Long range, LOS, announces itself | The tracked player sees `DETECTED`; markers show last-known position, not live |
| Motion sensors | Short, sees through walls, catches movement | 1.5 m/s threshold; silent; standing still beats it |
| Jamming | Hides from some sensors only | Team-filtered (source had no team filter); pulse only; turret own sight sees through it |
| Cameras | Directional watch post | 90° cone also detects; viewed and turned only via command station |
| Turret mix | Plasma, rocket, mortar, remote | Bolt, Seeker, Emplacement, Sentry; ELF and indoor not built |
| Rocket heat | Punishes heat | Seeker fires at and steers onto jetting targets only; stop jetting to make it fly straight |
| Turret beyond own sensor | Team sensors extend reach | Same: fire range exceeds own sight; killing the base sensor shrinks turret reach |
| Mortar vs base | Mortar is the base-buster | Shield absorbs only 25% of mortar damage vs 50% default |
| Remote turret density | Box limits | Circles: ≤ 2 sentries per 40 m, none within 8 m |
| Team caps | 10–15 per type | Smaller team caps plus per-owner caps |
| Destroyed deployables | Vanish | Vanish after 0.5 s; count released exactly once |
| Friendly fire on deployables | Mixed exceptions | Always 0; owner dismantles instead |
| Turret control | Operator can be killed while controlling | Any damage to the body ejects the operator |
| Targeting | Engine heuristics, randomized spread elsewhere | Nearest then lowest ID, sticky target, fixed lead, no randomness |

## 11. Delivery increments

Each increment is one coding-agent dispatch. Verify command for all: `npm test` (zero failures, every pre-existing test included). Tests build worlds from fixtures with fake LOS, condition and power functions where noted. Never touch in any increment: `public/terrain.js`, movement constants in `public/physics.js`, `public/audio/`, `public/art/`, `tools/`, sibling-plan modules except the exact functions named, `docs/` except files named.

### SD1 — Detection core (≈550 lines)

**Goal:** device registry, detectors, tracks, pings, jamming. No turrets, no world integration.
**Allowlist:** `public/defence-config.js` (new: every table value in §3–§6 with units), `public/sensors.js` (new), `tests/sensors.test.mjs` (new), `tests/fixtures/defence-world.mjs` (new).
**Tests:**
- `pulse detects stationary hostile at 220 m with clear LOS` — one `sensor_contact_acquired`, track `lastMethod === 'pulse'`.
- `pulse range boundary` — 220.00 m detected; 220.01 m not.
- `blocked LOS stops pulse but not motion` — fake LOS returns blocked: pulse no track; moving actor at 30 m tracked by motion.
- `motion speed threshold` — 1.49 m/s not tracked; 1.50 m/s tracked.
- `camera cone` — 44.9° off axis tracked; 45.1° not.
- `veil and mast hide own team from pulse only` — veiled actor: pulse no track; motion and camera still track; `player_pinged` not emitted.
- `enemy mast does not hide the other team` — actor of team A inside team B's mast is tracked by team B's pulse.
- `track holds 90 ticks then one lost event` — last detection tick 100: track at tick 190; gone at 191 with exactly one `sensor_contact_lost`.
- `ping once per rising edge` — continuous pulse detection for 600 ticks emits 1 `player_pinged`; motion-only detection emits 0.
- `inactive detectors see nothing` — disabled, unpowered, and starting detectors produce no tracks.
- `scan schedule` — detector `seq` 7, pulse: scans exactly on ticks where `(t + 7) % 30 === 0`.
- `friendly actors never tracked`.
- `replay determinism` — same fixture run twice: `deepStrictEqual` on tracks and event lists.
**Done when:** tests pass; no file outside the allowlist changed; `sensors.js` imports no DOM or Three.js.

### SD2 — Turrets (≈750 lines)

**Goal:** turret state machine, slew, fire through combat, configs, guidance, hot state, shield hook, recharge.
**Allowlist:** `public/turrets.js` (new), `public/defence-config.js`, `public/weapons.js` (add four turret-only configs), `public/combat.js` (owner kind `structure`, per-device cap 8, guidance hook only), `public/resources.js` (write `lastFundedJetTick` only), `tests/turrets.test.mjs` (new), `tests/fixtures/defence-world.mjs`.
**Tests:**
- `nearest eligible target, ties by actor ID` — two hostiles at equal distance: lower ID chosen.
- `sticky target` — a closer hostile appears: target unchanged while the first stays eligible.
- `no fire before acquisition` — Bolt first `weapon_fired` tick ≥ acquire tick + 30 and ≥ aligned tick.
- `slew rate` — 90° yaw error closes in exactly 90 ticks at 120°/s; no fire while error > 2°.
- `team track extends reach` — hostile at 85 m, outside 50 m own sight: fired on only when a team pulse sensor tracks it; at 91 m never.
- `loss delay` — LOS blocked: target kept 29 ticks, `turret_target_lost` on tick 30.
- `shots use combat rules` — a `boltRound` hit on a hostile light at blast distance 0 removes 32 HP; on a friendly removes 0; impulse divided by blast mass.
- `energy budget` — from 120 energy Bolt fires 10 shots, then the next shot waits until energy ≥ 12; a cap-rejected spawn costs no energy and no interval.
- `seeker needs heat` — cold target never fired on; hot target fired on; missile turns ≤ 50°/s while hot and flies straight once cold.
- `offline stops everything` — unpowered Bolt: no scan, recharge, absorb or fire; returns to `idle` when power returns.
- `shield ratios` — 100 raw disc damage: 50 absorbed; mortar: 25 absorbed; energy 10 caps absorption at 10; sentry absorbs 0.
- `emplacement never auto-fires` — 1200 ticks with a tracked hostile in view: zero shots.
- `destroyed in step 4 does not fire next tick`.
- `replay determinism` — projectiles and events equal across two runs.
**Done when:** tests pass; existing combat tests unchanged and green; no damage is applied outside the combat evaluation.

### SD3 — Deployment system (≈600 lines)

**Goal:** `validate`/`previewDeploy`/`commit`, caps, density, startup, `releaseDeployable`, dismantle, reset, packs registration.
**Allowlist:** `public/deployables.js` (new), `public/defence-config.js`, `public/sensors.js` and `public/turrets.js` (call sites only), the E registry module (`addSolid`/`removeSolid` only, if missing), `tests/deployables.test.mjs` (new), `tests/fixtures/defence-world.mjs`.
**Tests:**
- One test per §6.2 reason — each fixture fails with exactly that reason string and leaves `world` deep-equal to before.
- `reason priority` — fixture failing both clearance and team cap returns `Blocked — clear the space`.
- `slope boundary` — `n.y = 0.75` accepted upright; `0.7499` rejected for sentry, accepted as wall mount for camera.
- `density` — third sentry within 40 m rejected; second within 8 m rejected; second at 8.01 m accepted.
- `commit re-validates` — two same-tick commits for the last team slot: first succeeds, second returns `Team limit reached`.
- `startup` — sentry inactive for 359 ticks after commit, active at 360, one `deployable_online`.
- `count released exactly once` — destroy, then dismantle, then reset the same device: counts drop by 1 total, one `deployable_removed`.
- `destroyed removal timing` — record and collider exist 59 ticks after destruction, gone at 60.
- `dismantle rules` — owner within 4 m succeeds; teammate fails; owner with a station refit available triggers the refit instead.
- `owner death keeps devices` — device stays active, owner count unchanged.
- `reset clears all` — after reset: no deployed devices, all counts 0, no tracks with deployed sources.
- `registration` — `registry.sensorsAvailable === true`; all five kinds registered.
**Done when:** tests pass; validate is provably pure (deep-equal check in each rejection test).

### SD4 — Tick integration, drones, drill simulation (≈650 lines)

**Goal:** wire phases T-A/T-B/T-C into the game step; drone actor; drill sessions D1–D3 and D5 as data plus start/restart; fixed device placement.
**Allowlist:** `public/game.js` (orchestration), `public/drills.js` (new), `public/defence-config.js`, `tests/drills.test.mjs` (new), `tests/game.test.mjs` (add cases only).
**Tests:**
- `flag exercise has no defence devices` — fresh normal attempt: `world.defence.devices.length === 0`.
- `drill placements valid` — every D1–D5 fixed device passes surface checks; final coordinates match a recorded table.
- `drone path determinism` — two runs, 2400 ticks: identical positions each tick; dwell gives speed 0.
- `turret range kills through combat` — stationary exposed light in D1 at 60 m from the Bolt: HP falls only in 32-HP blast steps through `damage_applied` events and reaches 0 on the 4th hit.
- `cover protects` — player behind the D1 wall: zero Bolt shots after the loss delay.
- `drills never record a time` — finishing D1 leaves the best-time record unchanged.
- `restart resets defence` — tracks, counts, energies, turret states and drones return to initial state; deployables removed with reason `reset`.
- `tick order` — a turret's `pendingFire` from tick t spawns in tick t+1 step 2; existing movement and capture tests still pass.
**Done when:** tests pass; flag-exercise behaviour is unchanged.

### SD5 — Command control (≈450 lines)

**Goal:** §7 sessions, manual aim/fire, cameras, release, drill D4.
**Allowlist:** `public/turret-control.js` (new), `public/turrets.js`, `public/drills.js`, `public/game.js` (orchestration), `public/input.js` (Tab/Shift+Tab edges and control-mode routing only), `tests/turret-control.test.mjs` (new).
**Tests:**
- `requires a valid session` — no session: `takeControl` fails, device stays automatic.
- `one operator` — second actor gets `Device in use`; same-tick tie goes to lower actor ID.
- One test per release reason — each emits one `control_ended` with that reason and returns the device to `idle`.
- `manual fire obeys cadence and energy` — held fire for 360 ticks on a Bolt with 120 energy: shots at 90-tick spacing, energy debited 12 each.
- `manual slew is 2x` — Bolt closes 90° in 45 ticks.
- `emplacement manual fire` — spawns `emplacementShell`; arc preview endpoint equals the simulated impact point in a flat fixture within 0.01 m.
- `camera control` — yaw clamped to ±60°; camera detection follows the operator's view.
- `body ignores movement input while controlling`.
**Done when:** tests pass; leaving control by F never also triggers a refit on the same edge.

### SD6 — Presentation: meshes, HUD, preview (≈700 lines)

**Goal:** device meshes (procedural, matching `world-art.js` vocabulary, team colour plus mark), offline/wreck looks, contact markers, banners, device card, placement ghost, `Drill view`.
**Allowlist:** `public/defence-art.js` (new), `public/defence-hud.js` (new, pure helpers), `public/main.js`, `public/index.html`, `public/styles.css`, `tests/defence-hud.test.mjs` (new).
**Tests:**
- `marker selection` — 10 tracks: 8 nearest returned, ties by actor ID; text contains method letter and rounded metres.
- `stale marker` — `t − lastTick = 31` marks hollow.
- `banner timing` — `DETECTED` visible 180 ticks after a ping, then `TRACKED · PULSE` while the ping is within 90 ticks.
- `preview mirrors validate` — preview result equals `validate` for 20 fixture requests.
**Done when:** tests pass; browser check (desktop, real WebGL): D1–D3 render, markers track, ghost turns red with reason text; report what was and was not verified.

### SD7 — Drill menu, operator view, docs, export (≈450 lines)

**Goal:** solo menu entries for D1–D5 with disabled states and reasons; operator camera from the device muzzle with an `OPERATING · Bolt turret · F to exit` frame and body-status inset; help text; README, HANDOFF and DEMO_SPEC control updates; standalone export.
**Allowlist:** `public/main.js`, `public/index.html`, `public/styles.css`, `public/input.js` (menu wiring), `README.md`, `docs/HANDOFF.md`, `docs/DEMO_SPEC.md`, `public/standalone.html` (regenerated only via `npm run export -- public/standalone.html`).
**Tests:** `drill menu availability` — D3/D5 disabled with the stated reason when the packs features are absent; all prior tests pass.
**Done when:** browser playtest §12 items 1–10 recorded with browser/device; standalone regenerated; handoff lists verified and unverified items.

## 12. Player-facing acceptance (human browser playtest)

1. Start D1. The Bolt turret turns toward you and fires after a short pause. HP drops in visible steps.
2. Step behind the cover wall. Firing stops within about half a second.
3. Jet in the open at 120 m. The Seeker fires. Stop jetting. The missile flies straight and misses.
4. Destroy the base pulse sensor. Jet at 120 m from the Seeker. It does not fire. Jet inside 80 m. It fires.
5. Mortar the Bolt. Its card shows the shield falling slowly and HP falling fast compared with disc hits.
6. Start D2. Markers show `P`, `M`, `C` and `S` at different times. A marker stays behind when the drone stops. The `M` marker fades during the dwell.
7. During the veiled segment, the `P` source stops; `M` and `C` still mark the drone.
8. Start D3 with Veil. `VEILED` shows. `DETECTED` does not appear near the pulse sensor. Walking past the motion sensor marks you in `Drill view` with no warning to you.
9. Start D4. Take control of the Bolt at the command station. Aim, fire, Tab to the emplacement, use the arc, press F to exit. Get hit while operating: control ends.
10. Start D5. Aim at a steep slope: red ghost and `Surface too steep`. Deploy a sentry. It reads `Starting 3.0 s`, then engages a drone. Deploy a second one within 8 m: rejected. Dismantle the first with F.
11. Run a normal flag exercise. No turrets, sensors or markers appear.

## 13. Open product questions

| Question | Recommendation |
|---|---|
| 1. Should the scored flag exercise get a "Defended run" variant with hostile turrets and sensors at the enemy outpost? | Not yet. Ship drills first, playtest, then add an opt-in variant with its own leaderboard so current times stay comparable. |
| 2. Build a drain (energy-stripping) turret? | Defer until the arsenal plan's Drain lance ships and is playtested; then reuse its beam rules for a short-range base turret. |
| 3. Should dismantling a deployable refund the pack? | No. The packs plan already restocks deployers after 2 s at a station, so a refund adds little and invites exploits. |
| 4. Budget for new sounds (ping, turret fire, deploy, control)? | Yes, a small follow-up: four synthesized original cues through the existing generator, after SD7. Until then turret shots reuse the generic fire cue and pings are visual only. |
| 5. Commission device models now or use procedural placeholders? | Procedural placeholders in the world-art style now; a modelling pass after the Defended-run decision, when final placements are known. |
