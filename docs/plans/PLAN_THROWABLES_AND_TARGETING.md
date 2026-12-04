# Plan: hand grenades, mines, beacons and the laser finder

**Status:** build-ready implementation plan, 1 December 2026. Nothing here is implemented. This plan extends [WEAPONS_AND_COMBAT_SPEC.md](../WEAPONS_AND_COMBAT_SPEC.md) and [STATIONS_AND_LOADOUTS_SPEC.md](../STATIONS_AND_LOADOUTS_SPEC.md). It does not contradict them. Where the core spec says "no chain detonation", this plan adds one narrowly scoped exception for mines (section 2.6). The owner approved the direction in [long-feud-expansion.md](../weapons/long-feud-expansion.md) section 3–4; this plan resolves every value that document left as "proposed".

Every number below is a Long Feud starting value. Original T1 values in [original-t1-values.json](../weapons/original-t1-values.json) are reference only. Where a value equals the source, the table says **"= T1, deliberate"**.

> **Owner decision, 4 December 2026: emulate Tribes 1.** The hand grenade and mine now use the Tribes 1 values (base scripts `Mine.cs`, `item.cs`, `ArmorData.cs`; engine `explosion.cpp`; 150 HP per Tribes damage unit; metres and seconds 1:1; impulse on the disc convention, 16 m/s for kickback 150). Where a number in this document differs, the code (`THROWABLES` version `lf-throwables-2` in `public/weapons.js`) and the list below win:
>
> - Carried counts: grenades **5 / 6 / 8**, mines **3 / 3 / 3** (light / medium / heavy); Ammo Pack **+10 grenades, +5 mines**.
> - Throw (grenade and mine): hold up to 1 s, strength 0.3 + 0.7·t; direction is the view pitch lofted upward by **0.5·cos(pitch)** rad (replaces `aim + 0.25 × worldUp`); plus the thrower's full velocity. Shared 0.5 s throw cooldown.
> - Hand grenade: 9–30 m/s; fuse 2.0 s from release, not cookable; never detonates on contact; restitution 0.15, tangent retention **0.4** (high friction); **75 HP**, 10 m, linear falloff with cover; impulse **16 × 100/150 ≈ 10.7 m/s** (was 18).
> - Mine: on **F**, the same hold-to-charge throw at **4.5–15 m/s** (15 × strength; was a fixed 12 m/s toss on M); arms 1 s after it comes to rest; **no lifetime** (the 10 s unsettled fizzle is gone); trigger radius 2.5 m on **any player, the owner and friendlies included** (no team check, as in Tribes 1); an armed mine within **1 m of another mine** sets both off (replaces the quiet crowding fizzle); **100 HP**, 10 m, impulse **16 m/s** (was 110 HP / 24 m/s); **any explosion that reaches it** detonates it, and **25 HP** of direct hits from anyone does too (was durability 30, ×0.25 from mines, no friendly damage). A fourth live mine removes the owner's oldest quietly (was refused). Mines are **not** restocked by proximity supply; a station refit (changed or unchanged) and spawn fill them.

## 1. Scope, non-goals and dependencies

### In scope

- **Hand grenade:** carried pool, G hold-to-charge throw, 2 s fuse from release, bounce, blast, grenade jumping.
- **Proximity mine:** carried pool, M toss, settle, arm, hostile proximity trigger, durability, owner and world caps, and the scoped explosion-chain exception.
- **Marker beacon:** carried pool, B placement, durability, expiry, F removal with station priority, team target point.
- **Laser finder:** one held slot, non-damaging designation, range readout, energy use, low/high ballistic solutions for grenade launcher and mortar, solo training with a beacon.
- Station refill, HUD counts, world markers, world caps and cleanup, audio events, the `laser_finder_started` cue slot with an original placeholder sting, and tests.

### Non-goals

- No Ammo Pack, deployable pack items, sensors, turrets, or any change to the 3/5/4 held slots, HP 100/150/200, the one pack, or the default presets.
- No networking, bots or fabricated teammates. Team rules are exercised with pure actor fixtures in tests.
- No homing, auto-aim, camera rotation or automatic firing from any designation.
- No cooking of hand grenades. No beacon sensor or radar role.
- **No song file.** See section 2.9.

### Renames (original names; role preserved)

| Source item (reference only) | Long Feud name | Item / pool ID | Note |
|---|---|---|---|
| `TargetingLaser` ("Targeting Laser") | **Laser finder** | `finder` | Owner's existing term. Held tool, not the damaging rifle. |
| `AntipersonelMine` | **Proximity mine** | `mine` | Generic role name. |
| `Handgrenade` | **Hand grenade** | `handGrenade` | Generic term, kept. Distinct from launcher `grenade`. |
| `DefaultBeacon` / `Beacon` | **Marker beacon** | `beacon` | Generic role name. |

No source sound (`tgt_laser.wav`), script, model or data block is used.

### Dependencies on NEXT_BUILD milestones

| Milestone | Hard / soft | What this plan uses |
|---|---|---|
| A | Hard | One normalised energy ledger `energy ∈ [0,1]`; versioned item configuration in `weapons.js`; a game tick counter (`game.tick`, integer). |
| B | Hard | Actor HP/maxHP/team/alive state; capsule geometry; blast evaluation (falloff, 3-sample cover, mass factor, self/friendly policy, Shield bypass for self); impulse detaches grounded contact; death and restart reset. |
| C | Hard | `loadouts.js` catalogue and validation; `stations.js` eligibility, F refit priority, timed supply loop with fractional accumulators; preset editor. |
| D | Hard | Grenade launcher and mortar projectiles: swept sphere against terrain and static solids, capsule sweep, core bounce formula, resting-contact rule, arming, owner grace; continuous-tool pattern through the allocator (repair/medical); `shot_rejected` coalescing. |
| E | Soft | Static solids (outposts, bays) join placement, finder rays, bounce and blast LOS automatically through the shared collision query. |
| F | Soft, ordering only | Audio event routing and standalone export. Schedule increment 8 after F lands so two agents never edit `audio.js` / `main.js` together. |

**Precondition rule for every increment:** before editing, the agent confirms that each named dependency symbol exists (grep the module). If one is missing, the agent stops and reports `blocked: missing <symbol>` instead of inventing it.

## 2. Design decisions

All timers are integer simulation ticks at 1/120 s. No `Math.random`, no render-delta timing. Seconds below convert exactly: `ticks = round(seconds × 120)`.

### 2.1 Configuration (add to `weapons.js` as `THROWABLES` and `FINDER`, version `lf-throwables-1`)

**Carried pools** (not held slots; every suit always carries them; no preset choice):

| Pool | Light | Medium | Heavy | T1 reference (5/6/8, 3/3/3, 3/3/3) |
|---|---:|---:|---:|---|
| `handGrenade` | 5 | 6 | 8 | = T1 (owner decision, 4 December 2026; was 3/4/5) |
| `mine` | 3 | 3 | 3 | = T1 (owner decision, 4 December 2026; was 2/2/3) |
| `beacon` | 3 | 3 | 3 | = T1, deliberate |

**Hand grenade:**

| Field | Value | Unit | Note |
|---|---:|---|---|
| Charge ticks to full | 120 | ticks (1.0 s) | = T1, deliberate |
| Strength range | 0.3 – 1.0 | multiplier | = T1, deliberate |
| Max launch component | 30 | m/s | |
| Shooter velocity inheritance | 1.0 | fraction | = T1 (full), deliberate |
| Loft | 0.5 × cos(pitch) | rad added to view pitch | = T1 (owner decision, 4 December 2026; was 0.25 × world up) |
| Gravity | 20 | m/s² | Core value |
| Collision sphere radius | 0.12 | m | |
| Restitution / tangent retention | 0.15 / 0.4 | — | Core bounce formula; high friction as T1 (was 0.75) |
| Owner collision grace | 30 | ticks (0.25 s) | Collision only, never blast immunity |
| Fuse from release | 240 | ticks (2.0 s) | = T1, deliberate |
| Max damage / radius / light impulse | 75 / 10 / 10.7 | HP / m / m/s | = T1 (owner decision, 4 December 2026; impulse was 18) |
| Damageable | No | | Never detonated by other blasts |
| Live per owner / world | 5 / 32 | count | |

**Proximity mine:**

| Field | Value | Unit | Note |
|---|---:|---|---|
| Launch component | 15 × strength (4.5–15) | m/s | Same charge as the grenade, = T1 (owner decision, 4 December 2026; was a fixed 12) |
| Inheritance / loft / gravity | 1.0 / 0.5 × cos(pitch) / 20 | — / rad / m/s² | |
| Collision sphere radius | 0.15 | m | |
| Restitution / tangent retention | 0.10 / 0.60 | — | |
| Owner collision grace | 30 | ticks | |
| Rest speed threshold | 0.5 | m/s | Core resting rule |
| Support normal | `dot(n, up) ≥ 0.7` | — | Core resting rule |
| Settle to arm | 120 | continuous resting ticks (1.0 s) | |
| Unarmed timeout | none | | No lifetime, = T1 (owner decision, 4 December 2026; was 10 s) |
| Mine touch radius | 1.0 | m | An armed mine this near another mine sets both off, = T1 (was a quiet fizzle) |
| Trigger radius | 2.5 | m, mine centre to any capsule surface | = T1; owner and friendlies trigger it too (owner decision, 4 December 2026) |
| Durability | 25 | HP of direct hits; any reaching explosion detonates | = T1 (was 30) |
| Mine-on-mine damage factor | none | | Any reaching explosion detonates a mine (owner decision, 4 December 2026) |
| Max damage / radius / light impulse | 100 / 10 / 16 | HP / m / m/s | = T1 (owner decision, 4 December 2026; was 110 / 10 / 24) |
| Live per owner / world | 3 / 24 | count | |

**Marker beacon:**

| Field | Value | Unit | Note |
|---|---:|---|---|
| Placement ray length | 3.0 | m from eye | = T1, deliberate |
| Valid surface | `dot(n, up) ≥ 0.5` | — | Terrain or static solid |
| Clearance | 1.0 m from any beacon or mine; 0.3 m from any capsule surface | m | |
| Target point | `position + 0.30 × n` | m | |
| Durability | 10 | HP | |
| Expiry | 14400 | ticks (120 s) | |
| Removal reach | 3.0 | m, aimed, clear LOS | |
| Deployed per owner / world | 3 / 24 | count | |

**Shared:**

| Field | Value | Note |
|---|---:|---|
| Throw lock (grenade and mine share it) | 60 ticks (0.5 s) | = T1, deliberate |
| Rejection notice coalescing | ≤ 2 per second per reason | Matches core `shot_rejected` rule |
| Explosions resolved per tick | ≤ 128; the rest carry to the next tick in order | |

**Laser finder (`finder`, held tool, 1 slot, all suits):**

| Field | Value | Note |
|---|---:|---|
| Minimum energy to start | 0.05 | = T1's 5/100, deliberate |
| Gross demand while active | 0.15 energy/s | Through the allocator |
| Ray length | 1000 m | |
| Cue cooldown | 1800 ticks (15 s) | Owner request |
| Helper recompute interval | 12 ticks (10 Hz) | Presentation only |
| Helper target-point search | 1000 m, all team points | |

### 2.2 State fields

Actor (serialisable, plain data; added to the actor record created by B/C):

```text
hand:            { handGrenade:int, mine:int, beacon:int }
handSupply:      { handGrenade:number, mine:number, beacon:number }   // station fractional accumulators
throwReadyTick:  int        // shared grenade/mine lock
throwCharge:     null | { startTick:int }
throwLatch:      bool       // true from charge start until G is released
finder:          { active:bool, startTick:int|null, needsRelease:bool,
                   point:{x,y,z}|null, normal:{x,y,z}|null, hitKind:'terrain'|'solid'|'actor'|null, range:number|null }
finderCueReadyTick: int
rejectNoticeTick: { [reason:string]: int }
```

Game world:

```text
throwables: [{ id, kind:'handGrenade'|'mine', ownerId, teamId, position, velocity, spawnTick,
               fuseTick (grenade only), state:'flight'|'resting'|'thrown'|'settling'|'armed',
               settleTicks, hp (mine: 30), destroyed:false, supportNormal|null,
               graceUntilTick, lastBounceTick }]
beacons:    [{ id, ownerId, teamId, position, normal, hp:10, placedTick, expireTick, destroyed:false }]
```

All IDs come from the existing `game.nextId` so projectiles, throwables, beacons and explosions share one ordered ID space. **Owner counts are always derived by scanning `throwables` and `beacons` by `ownerId`.** There is no separate counter that a refit could desynchronise.

### 2.3 Controls

| Input | Action |
|---|---|
| G, held | Charge a hand grenade. Release throws it. |
| M, new press | Toss one mine. |
| B, new press | Place one beacon. |
| F, new press | Station refit **first**. Otherwise remove an aimed own beacon. |
| Left mouse with finder selected | Operate the finder while held. |
| Touch | New `Grenade` (hold), `Mine`, `Beacon` buttons. The existing touch Refit button follows the same F priority. |

G, M and B have no existing binding. The core spec states that G/M/B stay unassigned in its first milestone, so this plan claims them. Add `KeyG`, `KeyM`, `KeyB` to the `preventDefault` list while active. Key repeat never creates M/B edges.

Input sample fields: `grenadeHeld` (bool), `grenadePressed` (edge), `grenadeReleased` (edge), `minePressed` (edge), `beaconPressed` (edge). `clear()` sets `grenadeHeld=false` and drops all pending edges. A key-up that arrives after `clear()` produces no release edge.

### 2.4 Hand grenade rules

1. **Charge start.** The charge starts on the first tick where `(grenadePressed || grenadeHeld) && !throwLatch && tick ≥ throwReadyTick && hand.handGrenade > 0 && alive && game not frozen`. Set `throwCharge.startTick = tick` and `throwLatch = true`. With an empty pool, a press emits `throw_rejected {item:'handGrenade', reason:'none_carried'}` and starts nothing. Holding G through the lock starts the charge when the lock ends.
2. **Release.** On a `grenadeReleased` edge while charging, compute `k = min(tick − startTick, 120)` and `s = 0.3 + 0.7 × k / 120`. A press and release in one sample gives `k = 0`, `s = 0.3`.
3. **Cancel.** If charging and `grenadeHeld` is false with no release edge (pause, blur, pointer loss, `clear()`), cancel. Nothing is thrown or consumed. Death, restart and game freeze also cancel. Emit `hand_grenade_charge_canceled {reason}`. Clear `throwLatch` whenever G is not held.
4. **Launch.** `aim = (−sin yaw·cos pitch, sin pitch, −cos yaw·cos pitch)` from the authoritative tick-start pose. `u = normalize(aim + 0.25 × (0,1,0))`; it is never degenerate because `|aim| = 1 > 0.25`. Origin `O = eye + 0.45·aim − 0.16·cameraRight − 0.15·worldUp` (the left-hand mirror of the core muzzle). Velocity `= 30·s·u + 1.0·playerVelocity`.
5. **Obstructed origin.** Sweep a 0.12 m sphere from eye to `O`. On a hit at distance `h`: if `h ≥ 0.13` m, spawn at `eye + (h − 0.13)·dir(eye→O)` with the same velocity. Otherwise reject with `reason:'blocked'` and consume nothing.
6. **Caps.** If the owner has 5 live grenades or the world has 32, reject with `owner_cap` / `world_cap`. Consume nothing.
7. **Commit.** Debit one grenade, set `throwReadyTick = tick + 60`, set `fuseTick = tick + 240`, emit `hand_grenade_thrown {id, strength, position, velocity}`. An accepted throw is a firing action. It cancels an active medkit and stops station service or a pending refit (core and station rules).
8. **Flight.** Use D's swept-sphere step with gravity 20, the core bounce formula `vAfter = 0.75·(v − vn·n) − 0.15·vn·n` (relative to a moving capsule), and the core resting rule. It collides with terrain, static solids and capsules (owner skipped until `graceUntilTick`). It ignores mines, beacons and projectiles. Impact never detonates it.
9. **Detonation.** At the end of the tick where `tick == fuseTick`, the grenade enqueues one explosion at its position (offset 0.02 m along `supportNormal` when resting). It then is removed. Leaving world bounds removes it with no blast and emits `throwable_removed {reason:'world_exit'}`.

**Grenade-jump contract (test fixture).** A full-HP Light stands still on flat ground. It throws at strength 0.3 straight down (`pitch = −1.45`). The grenade comes to rest inside the capsule radius. At the fuse tick the Light takes exactly 75 HP (HP 25) and gains ≥ 15 m/s upward. It leaves ground contact with no jump or jet input. A Heavy takes 75 HP and gains `18/1.8 = 10` m/s.

### 2.5 Proximity mine rules

1. **Toss.** On `minePressed`: reject while a grenade is charging (`busy_throwing`), while locked (`not_ready`), with an empty pool, while dead, or at the owner cap (3 live mines) or world cap (24). Rejection consumes nothing. Owner cap never replaces an older mine.
2. **Origin.** Same origin formula as the grenade, with a 0.15 m sweep. **Any** obstruction between eye and origin rejects with `blocked`. Mines are stricter than grenades because a mine pinned inside geometry is unreadable.
3. **Launch.** Velocity `= 12·u + 1.0·playerVelocity`. Debit one mine, set `throwReadyTick = tick + 60`, state `thrown`. Emit `mine_thrown`. It is a firing action, as for grenades.
4. **Settle.** Each tick after the physics step, a resting mine (core resting rule against a **static** surface) increments `settleTicks` and is in state `settling`. Any non-resting tick sets `settleTicks = 0` and state `thrown`. While resting, velocity is zero and position is pinned. When `settleTicks` reaches 120, run the crowding check. If any other live mine is within 1.0 m, the newer mine fizzles: it is removed with no blast, emits `mine_fizzled {reason:'crowded'}`, and gives no refund. Otherwise state becomes `armed` (one-way) and emits `mine_armed`.
5. **Timeout.** A mine not armed by `spawnTick + 1200` fizzles (`reason:'unsettled'`). World exit fizzles (`reason:'world_exit'`).
6. **Physical presence.** Mines are non-solid to player movement. In flight they bounce off capsules like grenades. Once resting they never move again, and blasts do not push them.
7. **Trigger.** After all movement in the tick, for each armed, not-destroyed mine in ID order, test every alive actor whose team differs from the mine's `teamId`. The test is capsule surface distance `max(0, |c − q| − r) ≤ 2.5`, where `c` is the mine centre and `q` the closest capsule-axis point. A single LOS ray from `c + 0.05·supportNormal` to `q` must also be clear of terrain and static solids. A pass sets `destroyed = true`, emits `mine_triggered {mineId, actorId}`, and enqueues its explosion. The owner and friendly actors never trigger. Practice targets never trigger. No swept test is needed: maximum player displacement per tick is `220/120 = 1.83 m`, less than the 5 m trigger diameter.
8. **Damage.** A mine is damageable in every state. See 2.6 for blast damage. Chaingun bullets hit its 0.15 m sphere for their impact damage. Discs and armed launcher/mortar shells detonate on contact with it. Unarmed shells, hand grenades and other mines pass through it. Team policy: owner damage applies, same-team non-owner damage is zero, hostile damage applies. At `hp ≤ 0` with `destroyed == false`, set `destroyed = true` and enqueue its explosion once.
9. **Owner death.** Mines persist with their recorded `ownerId`/`teamId`. In the solo exercise, death freezes the simulation and Restart clears every mine.

### 2.6 Explosion queue and the scoped chain exception

The core rule "explosions do not trigger other projectiles" stays for every projectile and hand grenade. **The only exception:** blast damage can destroy a mine, and a destroyed mine adds one explosion. This replaces the core single-pass blast application in tick step 4 with a FIFO queue:

1. **Primary list.** Collect, in this order, then sort by `(timeOfImpact, sourceId)`:
   - projectile detonations from D (their own TOI);
   - hand-grenade fuse expiries (TOI = 1.0, end of tick);
   - mine proximity triggers (TOI = 1.0);
   - mines already destroyed by bullet hits this tick (TOI of the hit).
2. **Explosion record.** Each entry is `{id, sourceId, sourceKind, ownerId, teamId, origin, normal, maxDamage, radius, maxImpulse, causeExplosionId|null}`. Each gets a new ID from `game.nextId` when it is enqueued.
3. **Resolve.** Pop the head. Evaluate actors with the unchanged core blast rules (once per actor, skip dead actors, self before friendly, Shield, impulse). Then evaluate every not-destroyed mine and beacon as a **point target**:
   - `d = max(0, |origin − c| − r)` (mine `r = 0.15`, beacon `r = 0.12`, beacon `c = position + 0.25·n`);
   - `f = clamp(1 − d/radius, 0, 1)`;
   - `C = 1` if a ray from origin to `c` is clear of terrain and static solids, else 0;
   - damage `= maxDamage × f × C × (sourceKind == 'mine' && target is a mine ? 0.25 : 1)`, then team policy.
4. **Chain.** A mine reaching `hp ≤ 0` sets `destroyed = true` and is appended to the queue tail with `causeExplosionId`. A mine can be enqueued only once because of the flag. A beacon reaching `hp ≤ 0` is removed with `beacon_destroyed` and no explosion.
5. **Bound.** Stop after 128 resolutions. Leftover entries carry to the head of next tick's queue in the same order.
6. **No hidden bonus.** Each explosion produces its own `damage_applied` / `impulse_applied` events. A disc plus own-mine combo gives two separately accounted blasts and no combination multiplier.

Consequence of the 0.25 factor: a mine blast at `d = 0` deals 27.5 to another full mine (30 HP). One mine cannot detonate an intact neighbour alone, but a damaged neighbour chains. This keeps three-mine clusters from wiping out by accident.

### 2.7 Marker beacon rules

1. **Place.** On `beaconPressed`, cast a ray from eye along aim for 3.0 m against terrain and static solids. Reject reasons, checked in this order: `dead`, `none_carried`, `no_surface`, `too_steep` (`dot(n,up) < 0.5`), `crowded`, `owner_cap`, `world_cap`. A rejection consumes nothing. On success, position `= hit + 0.02·n`, debit one beacon, `expireTick = tick + 14400`, emit `beacon_placed`. Placement is not a firing action. It does not cancel a medkit or service.
2. **F priority.** On an F edge, call C's station path first. If the actor's feet are inside **any** friendly station service volume, F belongs to the station, even when the station then denies with a reason such as `Slow down`. Only otherwise, find the nearest own beacon whose target point is within 3.0 m of the eye, with a clear LOS ray, and within 10° of aim. Remove it, give no refund, emit `beacon_removed`. If neither applies, F does nothing silently. The HUD shows `F — Remove beacon` only when removal is the action F would take.
3. **Life.** A beacon is removed at `expireTick` (`beacon_expired`). Damage: hostile and owner damage apply; same-team non-owner damage is zero. Chaingun bullets hit a 0.12 m sphere at `c`. Discs and armed shells detonate on contact. Beacons never move and are non-solid to players.
4. **Target point.** Each live beacon publishes `{id, kind:'beacon', ownerId, teamId, point: position + 0.30·n}`. It is not a sensor and reveals nothing.

### 2.8 Laser finder rules

1. **Catalogue.** Add `finder` to the loadout catalogue as a universal held item, slot cost 1, resource "shared suit energy". The preset editor shows it only from increment 7 on. Default presets do not change.
2. **Start.** It starts when `finder` is selected and ready (core 0.25 s equip delay respected), fire is held, the actor is alive, `needsRelease == false`, and `energy ≥ 0.05` at action-edge time. If energy is below 0.05, emit `laser_finder_rejected {reason:'energy'}` (coalesced) and stay inactive. Emit `laser_finder_activated {actorId}` on every accepted start. If also `tick ≥ finderCueReadyTick`, emit `laser_finder_started {actorId, local:true}` and set `finderCueReadyTick = tick + 1800`.
3. **Demand.** While active, request `0.15 × dt` from the allocator as a continuous consumer. It blocks passive recharge whether or not the ray hits, because the tool is working. If the paid fraction is above 0, the finder stays active this tick. If the paid fraction is below 1, stop at the end of the tick with reason `energy` and set `needsRelease = true`. Releasing fire clears `needsRelease`. Energy never goes below zero and no free tick is granted.
4. **Ray.** At the end of tick step 3 (after movement), cast from the core muzzle along aim for 1000 m against terrain, static solids and other actors' capsules. Self, mines, beacons and projectiles are ignored. A hit sets `point = hit + 0.05·n`, `hitKind` and `range = |hit − muzzle|`. A miss sets `point = null` and `range = null`, but the finder stays active and paid. A point on an actor is recomputed every tick, so it never follows a target through a wall.
5. **Stop.** Release, switching item, death, restart and game freeze stop it immediately. Each stop clears `point` and emits `laser_finder_stopped {reason}` with reason `release`, `switch`, `energy`, `death` or `reset`. Pause clears held input, so the next tick stops with `release`. One designation exists per actor. It is published as `{id: actorId, kind:'finder', ownerId, teamId, point}` while `point` is set.
6. **Interactions.** An active finder counts as tool use. It blocks station service and cancels a medkit, per the core tool rule. Grenade, mine and beacon actions remain allowed while it is active.
7. **Cue cooldown persistence.** `finderCueReadyTick` survives switching, holstering, refit and reacquiring a target. Only Restart (a fresh exercise) resets it to 0.

### 2.9 Ballistic helper (pure, presentation-only, `targeting.js`)

**When.** The local actor's selected item is `grenade` (launcher) or `mortar` and the game is active. The helper never changes simulation state.

**Primary target.** Among the team's target points (beacons and finder designations) within 1000 m of the eye, choose the one with the smallest angle between aim and `T − eye`. Break ties by stable ID. Show markers and distance for all points; solve only for the primary.

**Solver.** Inputs: muzzle `M`, target `T`, launch speed `s` (55 launcher, 74 mortar), inherited velocity `w = 0.5 × shooterVelocity`, gravity vector `G = (0, −20, 0)`, lifetime `L` (10 s). Flight satisfies `M + (s·u + w)·t + ½·G·t² = T`. Let `R(t) = T − M − w·t − ½·G·t²`. A solution needs `|R(t)| = s·t`:

```text
f(t) = |R(t)|² − s²·t²
Sample t_j = j/120 for j = 1 … 120·L. A sign change of f between samples brackets a root.
Bisect each bracket 48 times (or until width < 1e-7 s).
low  = smallest root t1;  high = largest root t2 (t2 = t1 if only one root).
u_i  = R(t_i) / (s·t_i);  pitch_i = asin(u_i.y);  yaw_i = atan2(−u_i.x, −u_i.z)
```

The muzzle depends on aim. So repeat the solve twice: compute `u`, recompute `M` from that yaw/pitch with the core muzzle offset, then solve again. A tangent double root inside one sample step can be missed at extreme range. The result is then `out_of_range`, and that is accepted.

**Verification against the real simulation.** For each solution, run D's projectile stepper on a copy. It starts at `M` with velocity `s·u + w`, uses the static world only (terrain and solids, no actors or mines), and stops at first contact or lifetime. Tolerance `tol = max(1.0 m, 0.01 × |T − M|)`.

| State | Condition | HUD text |
|---|---|---|
| `out_of_range` | No root in (0, L], or no contact before lifetime | `Out of range` |
| `blocked` | First contact is farther than `tol` from `T` | `Blocked` |
| `unarmed` | Contact within `tol`, contact age < arming time (1.0 s launcher, 2.0 s mortar) | `Unarmed — will bounce` |
| `clear` | Contact within `tol`, contact age ≥ arming time | `Clear` |

Result per solution: `{state, t, yaw, pitch, direction, contactPoint, contactTick}`, plus `range = |T − M|` and `computedTick`. Recompute every 12 ticks, and at once when the primary target or held item changes. The HUD shows `Target lost` when the primary point disappears. It never shows a guaranteed-hit icon, and it labels moving actors as not predicted.

### 2.10 Laser-finder music cue and the empty asset slot

The owner asked for a short excerpt of Haddaway, "What Is Love", as the finder start cue ([throwables-and-targeting.md §5](../weapons/throwables-and-targeting.md), [AUDIO_SPEC.md](../AUDIO_SPEC.md)). **The clip is not in the repository.** The site is public (GitHub Pages), so shipping a commercial recording needs a licence for both the master recording and the composition. **The slot stays empty until the owner supplies a cleared asset and its licence reference.** No agent downloads, records, imitates or substitutes the song.

| Rule | Implementation |
|---|---|
| Event | `laser_finder_started` from 2.8, sim-time cooldown 1800 ticks, local actor only |
| Slot | `MUSIC_SLOTS['laser-finder-haddaway-cue'] = { path: null, track: 'Haddaway — "What Is Love"', licence: null, trimStart: null, trimEnd: null, maxSeconds: 3, gain: 0.25, status: 'missing' }` in `audio.js` |
| Default fallback | Original placeholder sting `laser-finder-sting` (0.6 s, see 2.11), played on the same event, toggle, bus and cooldown while the slot is empty |
| Playback | One shot, no loop, at most 3 s: `start(0, trimStart, min(3, trimEnd − trimStart))` |
| Stop | `laser_finder_stopped` fades the cue over 100 ms (`setTargetAtTime` τ = 0.033 s, stop at +0.12 s). The cooldown still applies. Pause, death, restart, teardown, mute and tab hide stop it at once. |
| Gain chain | cue 0.25 × `music` bus (new, default 0.8, user slider) × master |
| Toggle | New `finderCue` preference, default on, stored with the existing audio settings key |
| Failure | Not decoded, blocked or muted at event time: play nothing and queue nothing. A later unlock never replays it. |
| Guard | If `path` is ever non-null, `licence` must be a non-empty string and the file must exist. A test enforces this. |
| Accessibility | Finder state, range and validity stay visual. Muting hides no gameplay information. |

### 2.11 Audio events and new original cues

New original cues are synthesized by a new deterministic generator `tools/generate-throwables-audio.py` (same method as `tools/generate-audio.py`: NumPy, named PCG64 streams, no network). Output goes to a separate pack `public/audio/throwables-v1/` with its own manifest. Mono, 48 kHz, PCM16. The existing v1 pack and generator are not edited.

| Cue file | Length | Brief | Event | Bus / gain |
|---|---:|---|---|---|
| `hand-throw.wav` | 0.25 s | Short cloth-and-air swish | `hand_grenade_thrown`, `mine_thrown` | weapons 0.45 |
| `light-bounce.wav` | 0.12 s | Small hard tick on mineral | `throwable_bounced` | weapons 0.35 × speed ramp |
| `mine-armed.wav` | 0.20 s | Two quiet low clicks | `mine_armed`, owner only | weapons 0.30 |
| `beacon-place.wav` | 0.30 s | Soft latch plus rising tone | `beacon_placed`, `beacon_removed` | objectives 0.40 |
| `finder-on.wav` | 0.12 s | Dry relay click | `laser_finder_activated` | weapons 0.35 |
| `finder-off.wav` | 0.10 s | Lower relay click | `laser_finder_stopped` | weapons 0.30 |
| `laser-finder-sting.wav` | 0.60 s | Original two-step rising synth chirp with short filtered noise tail, peak −12 dBFS | `laser_finder_started` when the slot is empty | music 0.25 |

Detonations reuse D/F's grenade blast cue for `handGrenade` and the mortar blast cue for `mine`. If those cues do not exist, they reuse `impact`. `throwable_bounced` is emitted only when the impact speed is ≥ 2 m/s, at most once per 12 ticks per object. Rejections reuse the core rejection cue path.

**Event list** (payloads include `tick`, stable IDs and `position` where relevant): `hand_grenade_charge_started`, `hand_grenade_charge_canceled`, `hand_grenade_thrown`, `throwable_bounced`, `throwable_detonated {kind, explosionId, causeExplosionId}`, `throwable_removed`, `mine_thrown`, `mine_armed`, `mine_fizzled`, `mine_triggered`, `beacon_placed`, `beacon_removed`, `beacon_destroyed`, `beacon_expired`, `throw_rejected`, `placement_rejected`, `laser_finder_activated`, `laser_finder_started`, `laser_finder_stopped`, `laser_finder_rejected`. Core `damage_applied` and `impulse_applied` carry the explosion IDs.

### 2.12 Tick-order placement (extends core section 8)

| Core step | Additions |
|---|---|
| 1. Edges | G charge start/release/cancel; M request; B placement (resolved now; instant); F station-first then beacon removal; finder start/stop/switch. |
| 2. Allocate and spawn | Finder demand joins the allocator. Accepted grenades and mines spawn from the tick-start pose and debit pools, alongside weapon spawns. |
| 3. Advance | Players; projectiles; throwables (same sweep pass, TOI order); mine settle/arm/fizzle; beacon expiry; grenade fuse expiries collected; mine proximity triggers; finder rays. |
| 4. Damage | Explosion queue (2.6), then deaths. |
| 5. Healing / service | Hand-pool station supply runs with ammo supply. |
| 6. Recharge / events | Unchanged; finder demand already blocks recharge. |

### 2.13 Station refill, spawn, refit and reset

- **Spawn/Restart:** pools full for the suit; `throwables`, `beacons`, designations, charge, latch, throw lock, `finderCueReadyTick` and reject timers cleared.
- **Station supply:** each hand pool gains one full capacity per second of active supply, using C's fractional-accumulator rule. Whole units only, never above capacity. Accumulators are discarded on interruption. Deployed mines and beacons never count against the carried pool, so supply cannot refill them.
- **Refit:** hand pools are clamped to the new suit's capacity and nothing is granted. Live throwables and beacons are untouched and keep counting toward owner caps. Throw lock and cue cooldown are preserved. An active charge is impossible at commit because the throw would have stopped service; if one exists, cancel it.
- **Death:** charge canceled and finder stopped; world objects persist until Restart (solo) or a later match rule.
- **Game frozen** (complete or failed): no throwable, mine or beacon logic runs.

### 2.14 HUD and world presentation

- **Pool row** beside HP/energy: `GREN 3 · MINE 2 · BCN 3` with text, not colour alone. A pool at 0 shows `0` and a struck icon.
- **Charge meter** under the reticle while charging, from 30% to 100%. **Throw-lock pip** while locked.
- **Mines:** owner sees an amber pulsing ring while `thrown`/`settling` and a solid ring with text `ARMED` once armed.
- **Beacons:** diamond marker with `BCN 212 m` for team beacons, and an expiry bar in the last 20 s.
- **Finder:** reticle readout `RANGE 312 m`, `NO RETURN`, or `Energy empty — release`. A visible thin beam from muzzle to point.
- **Helper:** two screen markers `LOW` and `HIGH` at the solution aim directions, each with its state text from 2.9, plus range.
- **Notices:** rejection reasons in plain words, for example `No beacons left`, `Too steep for a beacon`, `Mine limit: 3 deployed`. Coalesced to at most 2 per second.

## 3. Tribes feel versus Long Feud tweak

**Hand grenade**

| Tribes feel kept | Long Feud tweak |
|---|---|
| Separate thrown pool, outside weapon slots | Pools 3/4/5 instead of 5/6/8 |
| Hold to throw harder (0.3–1.0 over 1 s); fuse starts on release, no cooking | Explicit 30 m/s cap and an analytic launch formula instead of a mass division |
| Bounces, then bursts on a 2 s timer; grenade jumping | Self blast 75 HP / 18 m/s, a defined health-for-height trade |
| Short throw lock | Lock shared with mines so alternating keys cannot bypass it |

**Proximity mine**

| Tribes feel kept | Long Feud tweak |
|---|---|
| Tossed, must come to rest before it is live | Continuous 1 s settle instead of a 3 s poll; visible settling/armed state |
| 2.5 m trigger, big 10 m blast | Hostile-only trigger with LOS; owner and friends never trigger it |
| Shootable; blasts can set it off | Explicit FIFO queue, once-only flag, 0.25 mine-on-mine factor, no combo multiplier |
| Crowded mines fail | Newer mine fizzles quietly instead of exploding |
| Large team cap | 3 per owner, 24 world, no oldest-replacement |

**Marker beacon**

| Tribes feel kept | Long Feud tweak |
|---|---|
| Placed within 3 m, team target point, 3 carried | 120 s expiry, 10 HP, 3 deployed per owner |
| Feeds the aiming helper | Removable with F when no station interaction applies; no refund |
| No sensor role | Same; explicitly non-revealing |

**Laser finder**

| Tribes feel kept | Long Feud tweak |
|---|---|
| Non-damaging, energy-powered designation tool | Costs one held slot (Long Feud rule) |
| Low/high ballistic markers and a range readout | Solutions include inherited velocity and are checked against the real projectile stepper, with four honest states |
| Beam shows where the team should shoot | Designation dies instantly on release, switch, energy loss or death |
| — | Owner-requested start cue slot with an original placeholder sting; the song is not shipped |

## 4. Delivery increments

Each increment is one dispatch. The verify command is always `npm test`, and all pre-existing tests must still pass. **Never touch in any increment:** `public/physics.js` movement integration, `public/terrain.js`, `public/audio/v1/**`, `tools/generate-audio.py`, `docs/**` (except where listed), other files under `docs/plans/`, git history. Generate `public/standalone.html` only in increment 8.

### Increment 1: Configuration, carried pools, station refill

- **Goal:** `THROWABLES`/`FINDER` config objects; actor pool and state fields (2.2); spawn, restart, refit and station-supply rules (2.13). No throwing yet.
- **Allowlist:** `public/weapons.js`, `public/loadouts.js`, `public/stations.js`, the actor-creation module from B (`public/combat.js` or `public/game.js`), `tests/hand-pools.test.mjs`.
- **Tests:**
  - `spawn grants full hand pools per suit`: Light/Medium/Heavy spawn with grenade, mine, beacon pools 3/2/3, 4/2/3, 5/3/3.
  - `station supply refills an empty pool in one second`: after 0.35 s eligibility plus 120 ticks of supply, an emptied grenade pool equals capacity; after 60 ticks it is half (whole units, floor).
  - `interrupted supply discards fractional progress`: after 59 supply ticks, interruption, then re-entry, the pool has gained exactly the whole units awarded before interruption.
  - `refit clamps hand pools and grants nothing`: Heavy with 5 grenades refits to Light, giving 3. Light with 1 refits to Heavy, which still has 1.
  - `restart clears throwable state`: Restart after setting `throwReadyTick`, `finderCueReadyTick` and a fake beacon/throwable gives 0, 0 and empty lists.
- **Done:** tests pass; no runtime throwing; config holds every value in 2.1 with units in comments.

### Increment 2: Hand grenade simulation and G input

- **Goal:** rules 2.4 end to end in simulation, G input edges, blast through B's evaluator (single pass; no queue yet).
- **Allowlist:** `public/throwables.js` (new), `public/game.js` (tick wiring), `public/input.js` (G only), `public/combat.js` (call site only), `tests/hand-grenade.test.mjs`, `tests/fixtures/**`.
- **Tests:**
  - `charge strength maps 0 to 120 ticks onto 0.3 to 1.0`: releases after 0, 60, 120 and 200 ticks give launch components 9, 19.5, 30, 30 m/s (±1e-9) for a stationary thrower.
  - `fuse starts on release not on press`: grenades held 60 and 120 ticks each detonate exactly 240 ticks after their release tick.
  - `moving thrower inherits full velocity`: thrower velocity (10,0,0) adds exactly (10,0,0) to the spawn velocity.
  - `cancel on input clear throws nothing`: charge, then a sample with `grenadeHeld=false` and no release edge; pool unchanged, no throwable, `hand_grenade_charge_canceled` emitted once.
  - `throw lock blocks a second throw for 60 ticks`: a second press at +30 ticks does not charge; holding G starts a charge at +60.
  - `impact does not detonate before fuse`: a grenade thrown into a wall bounces with speed reduced by the formula and detonates only at the fuse tick.
  - `light grenade jump costs 75 HP and launches`: fixture from 2.4 gives HP 25, Δv_y ≥ 15 m/s, grounded false after the tick; an identical rerun gives identical HP and landing position.
  - `blocked origin rejects without consuming`: thrower face-to-wall at 0.05 m gives `throw_rejected reason:'blocked'` and the pool unchanged.
  - `owner cap of five live grenades`: a sixth live grenade request is rejected (fixture sets lock to 0 between throws).
- **Done:** tests pass; G works in browser without HUD (diagnostics only).

### Increment 3: Marker beacons and F priority

- **Goal:** rules 2.7; target-point registry `getTeamTargetPoints(game, teamId)`; beacon damage as point target inside the existing single-pass blast (no chain).
- **Allowlist:** `public/throwables.js`, `public/stations.js` (F dispatch hook only), `public/game.js`, `public/input.js` (B only), `public/combat.js` (point-target damage hook), `tests/beacons.test.mjs`.
- **Tests:**
  - `beacon places on flat ground within 3 m`: aim at ground 2.5 m away → one beacon, pool −1, target point 0.30 m above the surface.
  - `invalid placement consumes nothing`: sky aim, 3.5 m surface, a 70° slope and a spot 0.8 m from an existing beacon each give the correct reason with the pool unchanged.
  - `owner cap of three deployed`: a fourth placement is rejected with `owner_cap` even after station refill.
  - `F prefers the station inside the service volume`: with the actor in the bay and aiming at an own beacon at 2 m, F starts a refit and the beacon remains.
  - `F removes an aimed own beacon outside stations`: the beacon is removed, no refund, `beacon_removed` emitted.
  - `beacon expires at 120 s`: present at tick 14399 after placement, gone at 14400 with `beacon_expired`.
  - `hostile blast destroys beacon; friendly does nothing`: a hostile disc at 1 m destroys it; a same-team non-owner disc leaves hp 10.
  - `refit does not duplicate deployed beacons`: 3 deployed + refit + full refill → 3 carried, 3 deployed, and a placement is rejected.
- **Done:** tests pass.

### Increment 4: Laser finder simulation

- **Goal:** rules 2.8; allocator integration; ray; designation registry; cue cooldown in simulation.
- **Allowlist:** `public/targeting.js` (new; finder part), `public/loadouts.js` (catalogue entry, editor-hidden flag), `public/resources.js` (consumer registration only), `public/game.js`, `public/combat.js` (tool dispatch), `tests/finder.test.mjs`.
- **Tests:**
  - `finder costs one held slot and is universal`: a Light preset `[disc, chaingun, finder]` validates; adding a 4th item is rejected.
  - `start needs 0.05 energy`: at 0.049 → `laser_finder_rejected`; at 0.05 → active.
  - `drain is 0.15 per second and blocks recharge`: 120 active ticks at energy 1.0 give 0.85 (±1e-9), with no recharge added.
  - `energy exhaustion stops and needs release`: active at 0.001 → stops with `energy` in that tick; energy ≥ 0; held fire does not restart; release then press restarts once energy ≥ 0.05.
  - `designation tracks first hit and clears on miss`: ground at 300 m → range 300 ± 0.5; sky → point null while active.
  - `designation never passes through a wall`: an actor behind a solid gives `hitKind 'solid'`, not `'actor'`.
  - `cue event respects 15 s cooldown`: start at t=0 emits both events; stop and start at 600 ticks emits only `laser_finder_activated`; start at 1800 emits both.
  - `switch, refit and hold do not reset the cue cooldown`: switch away and back, refit, hold 3000 ticks → `finderCueReadyTick` unchanged by all of them.
  - `stop reasons`: release, switch, death and reset each emit one `laser_finder_stopped` with the matching reason and clear the point.
- **Done:** tests pass; finder still hidden in the preset editor.

### Increment 5: Ballistic solver and helper states

- **Goal:** pure solver and verifier from 2.9 in `targeting.js`; no HUD.
- **Allowlist:** `public/targeting.js`, `public/combat.js` (export a side-effect-free projectile path stepper only, if D lacks one), `tests/ballistics.test.mjs`, `tests/fixtures/**`.
- **Tests:**
  - `level launcher solutions match the closed form`: the solver alone with `M=(0,0,0)`, `T=(100,0,0)` horizontal, `w=0`, `s=55` gives pitch 20.69° and 69.31° (±0.05°).
  - `beyond nominal range is out_of_range`: T at 160 m level for the launcher gives both `out_of_range`.
  - `inherited velocity is honoured`: `w=(5,0,−3)`; each analytic trajectory `M+(s·u+w)t+½Gt²` lands within 1e-4 m of T.
  - `same target gives unarmed low and clear high`: launcher at 20 m on a flat fixture → low `unarmed` (t≈0.364 s), high `clear` (t≈5.49 s).
  - `mortar arming boundary`: mortar at 60 m → low `unarmed` (t≈0.82 s < 2.0), high `clear`.
  - `wall gives blocked`: a 6 m wall at mid-range on the low arc → low `blocked`, high `clear`.
  - `low ceiling blocks the high arc`: a solid roof 8 m above the launcher → high `blocked`.
  - `target above and below`: targets 15 m up and 15 m down at 60 m both produce two solutions whose analytic landing errors are < 1e-4 m.
  - `solver is deterministic`: two calls with identical input return deep-equal results.
- **Done:** tests pass; no runtime visuals.

### Increment 6: Proximity mines and the explosion queue

- **Goal:** rules 2.5 and 2.6; replace single-pass blast application with the queue; M input.
- **Allowlist:** `public/throwables.js`, `public/combat.js` (queue), `public/game.js`, `public/input.js` (M only), `tests/mines.test.mjs`, `tests/explosion-queue.test.mjs`.
- **Tests:**
  - `mine arms only after 120 continuous resting ticks`: armed at rest tick 120, not 119.
  - `a bump resets settling`: an impulse at rest tick 100 resets `settleTicks` to 0, and arming happens 120 resting ticks later.
  - `unsettled mine fizzles at 10 s without blast`: a mine on a 60° slope fixture fizzles at tick 1200 with no damage events.
  - `crowded mine fizzles`: a second mine settling 0.8 m from an armed mine fizzles with `crowded`; the first stays armed.
  - `hostile within 2.5 m triggers; owner and friend do not`: hostile capsule surface at 2.4 m triggers once; at 2.6 m it does not; owner and same-team actors at 0 m do not.
  - `trigger needs line of sight`: a hostile at 2.0 m behind a solid does not trigger.
  - `fast hostile cannot skip the trigger`: a hostile passing at 200 m/s, 1 m above the mine, triggers.
  - `invalid toss consumes nothing`: blocked origin, owner cap (3 live), lock and empty pool each leave the pool unchanged.
  - `disc on own mine gives two accounted blasts`: Light at 3 m, disc at the mine → two explosion IDs, the second with `causeExplosionId` = the first; HP loss equals the sum of the two individual evaluations; no extra multiplier.
  - `a mine detonates once under simultaneous blasts`: two discs hitting near one mine in the same tick → exactly one mine explosion.
  - `mine blast alone does not chain an intact mine`: two armed mines 0.5 m apart, one shot → the second keeps hp `30 − 110 × (1 − 0.35/10) × 0.25 = 3.4625` (±1e-9) and does not explode; if pre-damaged to 20 hp it chains.
  - `cover blocks mine damage`: a wall between disc blast and mine → mine hp unchanged.
  - `friendly policy holds through chains`: an enemy-owned mine chained by own-team discs damages a friendly-of-shooter actor as hostile-owned; a friendly-owned chain never damages or pushes same-team non-owners.
  - `queue bound carries over in order`: 130 queued explosions → 128 resolved this tick, 2 at the next tick's head in ID order.
  - `light mine self-blast at zero distance is lethal`: 110 HP > 100 HP → `player_died` once, failed state.
- **Done:** tests pass; existing core "no chain" tests still pass for every non-mine case.

### Increment 7: HUD, world markers, helper display, touch and preset editor

- **Goal:** section 2.14; helper markers from increment 5; finder beam; mine and beacon markers; touch buttons; finder visible in the preset editor; help text for G/M/B/F.
- **Allowlist:** `public/main.js`, `public/index.html`, `public/styles.css`, `public/input.js` (touch buttons only), `public/hud-format.js` (new pure formatting helpers), `tests/throwables-hud.test.mjs`.
- **Tests (pure formatting/selection; no DOM):**
  - `pool row text`: `{3,2,3}` gives `GREN 3 · MINE 2 · BCN 3`; a 0 pool has the struck marker flag set.
  - `helper state labels`: each of the four states maps to the exact HUD text in 2.9.
  - `primary target is smallest aim angle`: three points give the expected ID; a tie resolves by lower ID.
  - `F prompt reflects priority`: inside the bay gives the station prompt; outside, aiming at an own beacon gives `F — Remove beacon`; otherwise no prompt.
- **Done:** tests pass; agent reports a browser check (headless) of the HUD row, charge meter and helper markers with a placed beacon. Touch parity is not claimed.

### Increment 8: Audio cues, music bus, cue slot, docs and export

- **Goal:** section 2.10 and 2.11; new generator and pack; `audio.js` routing; music bus, slider and `finderCue` toggle; empty slot plus placeholder sting; update README controls, HANDOFF, AUDIO_SPEC (implemented-cue table) and regenerate the standalone export.
- **Allowlist:** `tools/generate-throwables-audio.py` (new), `public/audio/throwables-v1/**` (new), `public/audio.js`, `public/main.js` (event hand-off and menu controls only), `public/index.html`, `public/styles.css`, `public/standalone.html` (generated), `README.md`, `docs/HANDOFF.md`, `docs/AUDIO_SPEC.md`, `tests/throwables-audio.test.mjs`.
- **Tests:**
  - `cue slot is empty and unlicensed by default`: `path === null`, `status === 'missing'`, and no file under `public/` matches `/haddaway|what-is-love/i`.
  - `licence guard`: a slot fixture with a non-null path and empty licence makes `validateMusicSlot` throw; with a licence string and an existing file it passes.
  - `cue decision with empty slot plays the placeholder`: `finderCueDecision` returns `laser-finder-sting` with gain 0.25 when enabled.
  - `cue decision respects mute and toggle`: master off, or `finderCue` off, returns null; the finder simulation events are unchanged.
  - `supplied slot is capped at 3 s`: a slot fixture with trim 10–20 s gives a duration of 3.
  - `remote actor events never play the cue`: `local:false` or another actorId returns null.
  - `generator is deterministic`: two generator runs into temp dirs produce identical SHA-256 for all seven WAVs (skipped with a printed reason if NumPy is absent).
  - `standalone embeds the new pack`: every `throwables-v1` WAV appears as a byte-identical data URI.
- **Done:** tests pass; the agent reports which cues were heard in a browser session and which were not.

## 5. Human browser playtest (after increment 8)

1. Spawn Light. The HUD shows `GREN 3 · MINE 2 · BCN 3`. Hold G for about 1 s, release, and watch the grenade bounce and burst 2 s after release.
2. Tap G at your feet while standing. HP drops to about 25 and you launch upward. Repeat at a station and confirm the pool refills in about 1 s.
3. Hold G, press Escape mid-charge, resume. No grenade is thrown and the count is unchanged.
4. Toss a mine onto flat ground. The ring pulses, then shows `ARMED` after about 1 s. Toss two more, then a fourth: see `Mine limit: 3 deployed`.
5. Stand about 3 m from your armed mine and disc it. Two blasts, two HP drops, a bigger launch. Confirm you did not trigger it by walking over it.
6. Place a beacon at your feet, walk about 100 m away, and select the grenade launcher. `LOW` and `HIGH` markers appear with state text and range. Aim at `LOW` and fire; the shell lands near the beacon.
7. Stand next to a wall between you and the beacon. `LOW` reads `Blocked`.
8. Walk into your station bay while aiming at a beacon and press F. A refit starts and the beacon stays. Outside the bay, F removes it.
9. Equip the finder through a preset and refit. Hold fire at the ground: the beam and `RANGE … m` appear, and energy drains while jets stay off. Hold until empty: it stops and needs a fresh press.
10. With sound on, start the finder: the placeholder sting plays once. Start again within 15 s: only the click plays. Turn the "Laser finder cue" toggle off: no sting. Pause during the sting: it stops at once.
11. Restart (R). Every mine, beacon and grenade is gone and pools are full.

Record browser, device and any limitation. The mine proximity trigger cannot be playtested solo (no hostiles); it is covered by tests only.

## 6. Open product questions

| # | Question | Recommended answer |
|---|---|---|
| 1 | Do you want to pursue a licence for the "What Is Love" excerpt (master plus composition, for a public website), or ship only the original placeholder sting? | Ship the placeholder. Keep the named slot empty. Revisit only if you obtain a written licence; then supply the clip, trim points and licence reference. |
| 2 | Should the placeholder sting play by default while the song slot is empty? | Yes, on by default, with the dedicated toggle in the sound menu. |
| 3 | Mine proximity triggers need a hostile, so they cannot be shown in solo play. Add a labelled "Mine drill" with a moving practice sled in a later plan? | Not now. Cover it with tests; decide when multiplayer or AI planning starts. |
| 4 | Point-blank own mine (110 HP) kills a full-health Light. Keep mines lethal at contact? | Yes. Mines are area denial; mine jumping works from about 3 m, where a Light pays about 77 HP. |
| 5 | Should every suit always carry hand grenades, mines and beacons, with no preset option to leave them out? | Yes. They cost no slot, and leaving them out would add editor complexity for no gain. |
