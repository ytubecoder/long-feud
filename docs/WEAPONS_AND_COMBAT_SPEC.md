# Weapons, equipment and explosive movement

Status: coding-agent specification, 1 December 2026. **This document specifies future work; it does not claim that weapons, health, packs, support tools or stations are implemented.** Numerical balance values below are initial Long Feud choices unless explicitly labelled historical.

Read this with [Stations and loadouts](STATIONS_AND_LOADOUTS_SPEC.md), [Tribes reference research](TRIBES_REFERENCE_RESEARCH.md), the [complete original arsenal/equipment research](weapons/README.md), [Demo specification](DEMO_SPEC.md), [Developer handoff](HANDOFF.md), and [Audio specification](AUDIO_SPEC.md). This document owns the first combat milestone, equipment resources and explosive movement. The station document owns station geometry, access, refitting and service. Where the original movement-demo brief describes a single placeholder projectile, optional self-damage, 0–100 internal energy, or number keys changing armor, this subsequent specification replaces those rules when this milestone is implemented. The separately labelled [future expansion](weapons/long-feud-expansion.md) adds researched options after this milestone; it does not silently enlarge the current required item list.

## 1. Goal and present implementation

**Disc jumping is a required movement mechanic.** Firing a disc into nearby ground must produce a visible explosion that damages the shooter and adds a predictable outward velocity impulse. A player can trade health for height or distance, retain the resulting momentum while airborne or skiing, and restore health through a medkit, a friendly medical tool or a station. Grenade and mortar jumps follow the same physical contract, with different trajectories, arming delays and blast strengths.

The current `public/game.js` fires a generic projectile at 125 m/s plus the player's full velocity, with a 0.24 s cooldown and 6 s lifetime. It checks practice-target/terrain hits but has no player HP, radial damage or blast impulse. Its visible launcher and impact flash do not make it a functioning disc launcher. That explains why shooting the ground currently cannot launch the player. The current renderer also depicts the projectile as a small polyhedron, not a spinning disc.

The implementation remains a **solo movement and flag-return exercise**. Add useful local combat practice and self-propulsion without pretending that bots, teammates, matchmaking or networked CTF already exist. Pure simulated actors may exercise team/tool rules in tests. The station spec also defines a separate, clearly labelled Repair drill: it starts Medium beside a disabled friendly station and does not record a flag-run score. Actual multiplayer is a subsequent integration with an authoritative server.

## 2. Armor, equipment and fixed user decisions

Intrinsic jump jets belong to every suit. They do not occupy an equipment slot or require a pack. Preserve existing walking, skiing, jumping, thrust, gravity and terrain-contact behavior, apart from the explicit shared-energy integration and blast-contact exception below.

| Suit ID | Maximum HP | Held-item slots | Blast mass factor | Capsule radius / total height | Eye height |
|---|---:|---:|---:|---:|---:|
| `light` | 100 | 3 | 1.00 | 0.35 / 1.80 m | 1.70 m |
| `medium` | 150 | 5 | 1.35 | 0.38 / 2.00 m | 1.85 m |
| `heavy` | 200 | 4 | 1.80 | 0.42 / 2.20 m | 2.05 m |

The slot capacities **3 / 5 / 4 are an intentional Long Feud rule**. Blast mass factors are dimensionless tuning values, not real-world kilograms and not a multiplier on walking or jet acceleration. More armor increases HP; initially there are no hidden armor-specific damage resistances, headshot multipliers or random critical hits.

The upright damage capsule is anchored at `player.position`, which remains the feet. Its axis runs from `feet + (0,radius,0)` to `feet + (0,height-radius,0)`. Use the capsule for weapon intersection and blast distance; introducing it must not silently replace the existing terrain movement controller. All three capsules must fit the station service bay and every reachable solid clearance.

| Item ID | Display name | Legal suits | Slot cost | Resource |
|---|---|---|---:|---|
| `disc` | Disc launcher | All | 1 | Disc ammunition |
| `chaingun` | Chaingun | All | 1 | Bullet ammunition |
| `grenade` | Grenade launcher | All | 1 | Grenade ammunition |
| `repair` | Repair tool | All | 1 | Shared suit energy |
| `medical` | Medical tool | All | 1 | Shared suit energy |
| `mortar` | Mortar | Heavy only | 1 | Mortar ammunition |

The five universal items are **choices available to light**, not five items carried by a light suit simultaneously. Tools consume ordinary held-item slots. There is no additional repair pack requirement or second resource cost for equipping a repair tool.

Each suit also carries exactly one pack and at most one medkit outside held-item slots:

- `energy`: legal on all suits; passive recharge benefit; default pack.
- `shield`: legal on medium/heavy; manually toggled protection that consumes the same energy as jets and tools.
- `medkit`: one consumable personal heal; no additional medical-tool self-use binding.

Canonical default presets, in selection-slot order:

| Suit | Slot 1 | Slot 2 | Slot 3 | Slot 4 | Slot 5 | Pack | Medkits |
|---|---|---|---|---|---|---|---:|
| Light | Disc | Chaingun | Grenade | — | — | Energy | 1 |
| Medium | Disc | Chaingun | Grenade | Repair | Medical | Energy | 1 |
| Heavy | Disc | Grenade | Mortar | Repair | — | Energy | 1 |

Heavy therefore spawns with a way to restore a disabled station; medium supplies both repair and medical support. A disabled station cannot be relied upon to issue the repair tool needed to restore itself. Validate preset legality at application time, reject duplicates, and never silently equip a mortar on another suit.

## 3. Controls and selection

| Input | Required action |
|---|---|
| W A S D / mouse | Existing movement and look/aim |
| Space, new press | Existing grounded jump edge |
| Space, held | Existing skiing |
| Right mouse, held, or E | Existing jets; E remains the fallback when pointer capture is unavailable |
| Left mouse, held | Fire selected weapon at its allowed cadence, or operate selected tool |
| 1–5 | Select that occupied held-item slot; never change suit or reset |
| Mouse wheel | Cycle occupied slots, wrapping once per wheel step |
| Q, new press | Toggle Shield pack; Energy pack is passive and has no active Q action |
| H, new press | Use the carried medkit |
| T, new press | Begin the station's 0.35 s refit transaction when its requirements are met |
| I / Loadouts in menu | Open the preset editor and queue a choice; the solo editor pauses simulation |
| R | Restart the solo exercise; this is not a reload key |
| Escape / Menu | Existing pause and mouse release |

Shift has no new binding. G has no binding in this milestone: a thrown hand grenade is a separate feature and is not required by the grenade launcher. Update desktop help, menu copy and touch affordances together when implementing these changes. Touch needs visible slot selection, Pack, Medkit and station interaction controls; do not claim touch parity without checking them.

Suit and preset controls in the menu **queue the next loadout**. Apply it only through a valid refit or an explicit fresh spawn/restart. Queueing must not heal, change equipment, teleport, clear a weapon cooldown or restart a clock.

Changing held items starts a 0.25 s equip delay. Stop a sustained tool immediately when switching. Weapon cooldowns remain attached to their item identities while holstered, and refitting cannot reset them. A refit that changes the selected item applies the same 0.25 s equip delay after commit; the effective ready time is the maximum of all applicable locks. There are no magazines or manual reloads initially: a shot consumes one unit from its equipped ammunition pool. Selecting an empty slot does nothing.

All action edges survive render frames with zero simulation ticks and are consumed once. Key repeat cannot retrigger medkits, refits, pack toggles or jumps. Clear held inputs and pending action edges on pause, blur, pointer cancellation, death and restart.

## 4. Health, tools, medkits and station interaction

Store HP as a finite number in `[0,maxHP]`; round only displayed values. Damage applies to health unless a Shield diverts it. At zero HP the actor dies once. Healing cannot resurrect an actor and cannot exceed maximum HP. There is no passive health regeneration. This milestone adds weapon damage; it does not introduce fall damage or damage from ordinary terrain contact, which would be a separate movement-balance change.

Default team rules: hostile weapon damage and impulse are enabled; friendly weapon damage **and friendly blast impulse are both zero**; self-blast damage and impulse are enabled. Resolve self before the friendly-team check, or the shooter would accidentally become immune. These rules also protect friendly stations from weapon damage. Neutral practice targets are damageable and are not friendly healing targets.

### Powered support tools

| Tool | Valid target | Range | Maximum output | Energy cost at full output |
|---|---|---:|---:|---:|
| Repair | Friendly structure, including a disabled station's persistent wreck | 5 m | 20 HP/s | 0.15/s |
| Medical | Living, damaged friendly player other than the user | 5 m | 15 HP/s | 0.15/s |

Range is the distance from the authoritative tool muzzle to the first valid intersection with the target's collider, not camera-to-model-center distance. Require an unobstructed aim ray that excludes the user's own capsule; the first other solid surface blocks acquisition. No healing through walls, terrain or another target; a dead player is never a valid target. A beam is presentation of an authoritative target lock, not an area aura.

Consume energy only for actual restoration. A nearly full target that needs a fraction of a tick's output costs that same fraction of the normal energy demand. No target, wrong team, full health, death, lost LOS or released trigger means no output and no energy cost. Clamp to the remaining HP deficit. If energy is insufficient, scale restoration by the paid fraction; never grant a free final healing tick.

There is no self-heal with the medical tool and no player healing with the repair tool. No-target medical use must say why it is inactive. In the current solo exercise there is no live teammate to heal; keep that limitation honest while testing the rule with pure actor fixtures.

### Personal medkit

H starts **35 HP over 2.0 s** (17.5 HP/s) if the player is alive, injured, carries a kit, is not already using one, and is not firing or operating a tool. Consume the kit on valid activation. The kit costs no energy and may continue during movement, skiing or jetting.

Any hostile or self damage event with positive raw damage cancels the remaining heal **before that tick's healing**, including a hostile hit absorbed by Shield. Firing, operating a tool, death or restart also cancels it. An active kit prevents station service/refit until it ends; an invalid F request does not consume or cancel it. A canceled kit is not refunded. Reaching full HP finishes early without a refund. Invalid use at full HP, while dead, while already active, during a firing/tool action, or with no kit consumes nothing. Pressing H is an explicit choice; never auto-use the kit after a disc jump.

### Station contract shared with the station specification

Stations have 600 HP. A damaged station stays functional until zero. Its disabled wreck persists, is repairable with the repair tool, and re-enables at 150 HP. Repairing from 0 to the re-enable threshold needs 7.5 s of accumulated full-rate beam output. At 0.15 energy/s a full battery supplies only 6.667 s / 133.333 HP, so actual single-player elapsed time includes at least one recharge interval. Show `Energy empty — release tool to recharge`; held useful tool demand at zero prevents recharge, just as held empty jets do. There is no generator dependency or purchase currency in this milestone.

A station starts supplying after its 0.35 s continuous-eligibility delay. Active supply heals 20% of the user's maximum HP per second: light 20, medium 30, heavy 40 HP/s. Each equipped finite-ammo pool fills from empty over 1.0 s of continuous supplying; one medkit restocks after 1.0 s of supplying, capped at one. Normal suit-energy recharge continues under its usual conditions; service never instantly fills energy. Refit clamps HP to `min(oldHP,newMaxHP)` and preserves the current energy fraction. Changing to a heavier suit does not grant free health.

Station service requires the marked service-feet volume, grounded approach at no more than 2 m/s, terminal LOS within 4 m, no visible hostile within 12 m, and at least 3 s since a hostile/self damage event before Shield absorption. It ceases before a firing, jet, ski, tool, pack-activation or medkit action is processed; an active medkit also blocks service. Refit preserves the run, carried flag, position, velocity, weapon cooldowns and shield lockouts. Keeping the same pack preserves its state; changing packs stops the old effect and a newly equipped Shield starts off. Exact station coordinates and transaction rules are owned by [Stations and loadouts](STATIONS_AND_LOADOUTS_SPEC.md).

## 5. One shared energy pool

### Normalize once and preserve current default traversal

Current `physics.js` uses energy 0–100. This milestone changes the **single canonical internal pool to `energy ∈ [0,1]`**. Divide all existing drain/recharge constants by 100 at the integration boundary, update tests and HUD consistently, and remove the old independent recharge path. Do not retain a 0–100 physics battery alongside a second combat or shield battery.

The Energy pack's passive recharge multiplier is 1.5. Define intrinsic recharge as the current rate divided by 1.5, so the default Energy-equipped suit has exactly the current traversal recharge:

| Suit | Jet drain / s | Intrinsic recharge / s | Energy-pack recharge / s | Shield equipped, off / s |
|---|---:|---:|---:|---:|
| Light | 0.22 | 0.21 / 1.5 = 0.14 | 0.21 | 0.14 |
| Medium | 0.25 | 0.20 / 1.5 | 0.20 | 0.20 / 1.5 |
| Heavy | 0.29 | 0.19 / 1.5 | 0.19 | 0.19 / 1.5 |

Derive the fractional constants instead of rounding them in code. Preserve current jet accelerations light/medium/heavy of 33/30/27 m/s² upward and 14/11/8 m/s² sideways, gravity 20 m/s², jump impulses 8.5/7.8/7 m/s, and existing walking/ski tuning. Pack mass does not change these values. Display energy as `100 * energy` percent.

Disc, chaingun, grenade and mortar shots cost **zero energy**. Ammunition limits firing. A player at zero energy can still shoot and disc-jump.

### Continuous demand and partial supply

One pure resource allocator accounts for jet demand, actual useful tool work and active Shield upkeep. During a tick, compute each requested energy amount. If their sum exceeds available energy, apply one common paid fraction `available / requested` to continuous consumers: thrust, tool output and funded Shield upkeep. Debit the sum once. Do not drain jets in `physics.js` and then drain them again in combat.

Keep the existing empty-jet behavior: holding jets at zero prevents passive recharge and gives no thrust. Recharge occurs only if jets are released, no valid energy-consuming tool work is being requested, Shield is off, and the tick contains no Shield absorption. Merely firing an ammunition weapon does not suppress recharge. Invalid/full-health tool targets do not block recharge. Shield at empty switches off rather than chattering on and off.

### Shield pack

Shield is legal only on medium/heavy. Q toggles it; activation needs at least 0.05 energy and no active lockout. Upkeep is 0.06 energy/s. There is no recharge while it is active.

An active, funded Shield diverts **100% of incoming hostile damage until energy runs out**. Each absorbed HP costs 0.01 energy. For an incoming raw damage amount `D`, absorb `A = min(D, energy / 0.01)`, debit `0.01 * A`, and apply `D - A` to HP. A full battery can therefore absorb at most 100 HP before upkeep and other consumers. Process simultaneous hits in stable event order. Any depletion automatically switches Shield off and starts a 1.0 s reactivation lockout. Manual deactivation also starts that lockout; refit cannot remove it. Do not automatically reactivate when energy returns.

Shield does not reduce blast impulse. **Self-blast bypasses Shield entirely**: apply full self-damage and impulse, preserving the deliberate health cost of disc/grenade/mortar jumps. This is an explicit Long Feud balance choice, not a claim of original T1 behavior. Friendly hits produce neither damage nor Shield cost under the default team rules.

There is no separate shield-HP bar. The HUD shows pack identity and active/off/depleted/locked state next to the one energy gauge. The Energy pack is passive; Q on it produces no resource change.

## 6. Initial weapon configuration

All values in this section are initial project tuning. Keep them in one versioned configuration object with units; do not scatter magic numbers across input, renderer and physics. Every interval below is an exact multiple of the 1/120 s simulation tick.

### Cadence, resources and collision

| Property | Disc | Chaingun | Grenade | Mortar |
|---|---:|---:|---:|---:|
| Shot interval | 1.25 s | 0.10 s | 1.00 s | 2.50 s |
| Spin-up | None | 0.30 s | None | None |
| Launch speed | 65 m/s | 425 m/s | 55 m/s | 74 m/s |
| Shooter velocity inheritance | 0.50 | 1.00 | 0.50 | 0.50 |
| Gravity | 0 | 0 | 20 m/s² | 20 m/s² |
| Projectile collision sphere radius | 0.12 m | 0.015 m | 0.12 m | 0.20 m |
| Owner collision grace | 0.25 s | Ignore owner for lifetime | 0.25 s | 0.25 s |
| Arming delay | Immediate | Not applicable | 1.00 s | 2.00 s |
| Maximum lifetime | 6.50 s | 1.50 s | 10.00 s | 10.00 s |
| Expiry action | Remove; no blast | Remove | Detonate | Detonate |
| Ammunition per shot | 1 | 1 | 1 | 1 |
| Energy per shot | 0 | 0 | 0 | 0 |

Disc axial speed accelerates by 5 m/s² until 80 m/s. Define its world velocity as `aimAtShot * min(65 + 5 * age, 80) + 0.5 * shooterVelocityAtShot`; the inherited component does not keep tracking the shooter. Use exact integration across the cap when needed. A disc is a visible spinning flat projectile with a readable trail; its displayed travel and impact must follow this simulation, not a separate decorative trajectory.

Chaingun firing begins after 0.30 s of uninterrupted trigger hold. Releasing the trigger, switching, pausing or refitting ends the spin-up state; its ordinary shot cooldown still persists. Render spin-down may be cosmetic and cannot fire extra rounds. All other weapons repeat at their listed interval while held; the first ready shot is immediate.

| Ammunition capacity | Light | Medium | Heavy |
|---|---:|---:|---:|
| Disc | 15 | 15 | 15 |
| Bullet | 100 | 150 | 200 |
| Grenade | 10 | 10 | 15 |
| Mortar | Illegal | Illegal | 8 |

No ammunition exists for an unequipped item. Station service restores equipped pools; refit inventory transfer details follow the station specification. There is no ammunition purchase currency or backpack multiplier in this milestone.

### Damage and impulse

| Weapon | Maximum damage | Blast radius | Maximum light-suit velocity impulse | Direct-hit treatment |
|---|---:|---:|---:|---|
| Disc | 75 HP | 7.5 m | 16 m/s | One explosion |
| Chaingun | 10 HP | None | 0 | One impact damage event |
| Grenade | 90 HP | 15 m | 22 m/s | One explosion when armed |
| Mortar | 160 HP | 20 m | 32 m/s | One explosion when armed |

For explosives, both damage and impulse fall off with distance and cover. Divide velocity impulse by the suit's blast mass factor. There is no bonus direct-hit damage stacked on the explosion and no critical-hit chance. The shooter's own blast uses the same damage and impulse values.

### Grenade and mortar timing

Use **arming followed by impact detonation**, not an automatic 1 s or 2 s airborne fuse. Before arming, collisions bounce with no impact damage. At or after the arming instant, a collision detonates. A shell resting in contact when it arms detonates at that instant. Maximum lifetime is a separate 10 s safety detonation, including in midair. Do not reset the arming clock on each bounce.

For incoming relative velocity `v`, surface normal `n`, and `vn = dot(v,n) < 0`, bounce using retained tangent plus reflected normal: `vAfter = tangentRetention * (v - vn*n) - restitution * vn*n`. Add a moving collider's velocity back after computing relative velocity. Grenade restitution is 0.45 with tangent retention 0.85; mortar restitution is 0.10 with tangent retention 0.75. These are project bounce rules, not a copy of the historical engine's material multiplication. Static terrain and solids initially share these values; no secret random material bounce.

When post-collision relative speed is below 0.5 m/s on a static supporting surface with `dot(normal,worldUp) >= 0.7`, mark resting contact and continue the arming timer. Do not let tiny numerical bounces postpone detonation. A shell does not attach to a moving character. No arbitrary bounce-count fuse. Limit collision iterations per tick for stability, carrying unresolved time/contact into the next tick rather than tunneling or creating another explosion.

At gravity 20 m/s², stationary 45-degree shots on level terrain have nominal unobstructed ranges of `55²/20 = 151.25 m` and `74²/20 = 273.8 m`. These are useful test expectations, not hard range caps; slopes, elevation and inherited shooter velocity change them.

### Predictable chaingun spread

Chaingun rounds are moving projectiles, not hitscan. Use a 1-degree half-angle cone and a fixed repeating 16-sample spread pattern. For sample index `i = shotIndex mod 16`, set radius `sqrt((i+0.5)/16) * tan(1 degree)` and angle `i * 2.399963229728653` radians in an orthonormal basis around the authoritative aim, then normalize the resulting direction. This is a specified deterministic pattern, with no runtime RNG or random damage. Retain the item shot index across holstering and refit; reset on a fresh exercise. Display the true cone in the reticle. Do not add extra hidden spread while skiing or jetting.

## 7. Projectile collision and repeatable blast jumps

### Launch and flight

At fire time, use the authoritative player pose, aim and velocity, never the rendered/interpolated camera or weapon mesh. Initial muzzle position is eye position plus 0.45 m forward, 0.16 m camera-right, and 0.15 m world-down. Sweep from eye to the proposed muzzle against solids; an obstruction must produce the corresponding blocked shot/impact at the near face rather than allowing a projectile to appear on the far side. Owner grace excludes the shooter's capsule from projectile collision only; it never excludes self-blast damage.

Advance at fixed 120 Hz. Use swept sphere against terrain triangles/static solids and relative swept sphere against player capsules. Use actual time of impact and a stable tie-break by projectile and collider IDs. The same geometry used by reachable solid scenery/stations must participate in collision and blast LOS. Decorative holograms remain non-solid.

Bound active projectiles to 128 globally and 32 per actor. A rejected shot consumes neither ammo nor cooldown and emits an explicit rejection reason. Coalesce unchanged rejection feedback to at most twice per second while the trigger remains held; no 120 Hz empty-ammo sound or notice loop. Never silently delete an older damaging projectile to make room. World-bound exit removes a projectile without a blast; the maximum lifetimes above remain separate. Explosions do not trigger other projectiles in this initial milestone.

### One explosion, one evaluation per target

For each detonation, assign one unique explosion ID. Compute the following once per eligible live actor/structure:

1. Let `p` be the explosion origin, shifted 0.02 m out of the struck surface to prevent false self-occlusion. For a timeout without a surface, use the projectile position.
2. For a capsule, find closest point `q` on its axis and set surface distance `d = max(0, length(p-q) - radius)`. Structures use shortest distance to their solid collision volume. Broad-phase selection must include the collider's extent, not just its center.
3. Let `f = clamp(1 - d/blastRadius, 0, 1)`. A target at or beyond the radius receives zero.
4. Cast LOS to fixed lower/torso/upper capsule-axis samples at 25%, 50% and 75% of the axis length. Coverage `C` is the visible fraction: 0, 1/3, 2/3 or 1. Ignore the evaluated target and the exploded projectile in these rays; terrain and solid world geometry block them. Structures use three points on the vertical centerline of their damage-volume bounding box at 25%, 50% and 75% of its height. No randomized sample points.
5. Raw damage is `maxDamage * f * C`. Apply team/self policy, then Shield absorption for hostile damage, then HP. Self multiplier is 1.0 and bypasses Shield.
6. Impulse direction is from `p` to the capsule center. Normalize it and add `maxImpulse * f * C / blastMass` m/s to current velocity. If the vector is degenerate, use the impact surface normal; without one, use world up. Structures do not move.
7. Record raw damage, absorbed damage, HP damage and the velocity impulse in the authoritative result. Rendering and audio receive that result rather than calculating a second hit.

Directly hitting a character creates the same explosion. Do not apply a second direct-damage event or evaluate the same actor again for overlapping hurt volumes. Shield can protect health from an enemy blast but does not cancel its physical push. Friendly blast push remains disabled by the initial team policy.

### Health-for-distance contract

For a fully exposed light suit, a disc explosion at zero capsule-surface distance costs 75 HP and adds 16 m/s in the outward direction; at 3.75 m it costs 37.5 HP and adds 8 m/s. Those examples are raw results before any unrelated velocity or subsequent gravity. Full-health light survives one maximum disc self-blast with 25 HP. Heavy survives a maximum mortar self-blast with 40 HP and receives `32/1.8 ≈ 17.78 m/s` of impulse. A previously injured player can die from either action.

These examples define a repeatable trade; they do not promise a fixed travel distance on arbitrary hills. Launch position, surface angle, inherited velocity, jet use, cover, and later contact all matter. In a flat test fixture, identical initial state and input must produce the same HP loss, impulse and landing position. No “disc jump bonus,” random blast force, camera-driven boost or compulsory jet-energy charge is added.

### Preserve the new walking rule

Grounded ski-off walking deliberately assigns requested walking velocity or zero. It must not erase an explosion that actually lifts the player. Apply blast impulses to authoritative velocity, and when their resulting outward ground-normal component exceeds the existing separation threshold, detach ground contact and preserve that velocity into the next movement step. The current controller's contact test uses a 0.02 m/s normal threshold; retain a consistent separation rule rather than a renderer-side airborne flag.

In air, releasing ski preserves the blast's momentum. Landing with ski held retains useful momentum. Landing with ski off resumes directed walking or stops on the contact substep. A lateral shove that never separates grounded boots may be arrested by walking traction; do not reintroduce ordinary walking coast to solve explosive takeoff. No forced camera tilt, shake or speed-dependent FOV is required to make the launch occur.

## 8. Tick order, death and the solo exercise

Use simulation ticks and stable IDs for all timers and events. A recommended deterministic order is:

1. Validate state; snapshot poses; consume action edges and legal selection/pack/kit/refit requests. Stop station service before processing a conflicting action.
2. Determine continuous energy demand and allocate it once. Prepare valid firing events, debit ammo, and spawn from the tick's authoritative start pose.
3. Advance players and projectiles for 1/120 s, sweeping projectile contacts against the players' start/end motion. Resolve contacts in time-of-impact order, then stable IDs for ties. Sample blast distances/LOS at that impact time.
4. Apply damage and explosion impulses in that order. Impulses become part of the actor's end-of-tick velocity and must survive the next movement tick. At most one tick of this integration latency is acceptable; it must be independent of render cadence. Process death before healing or objective transitions.
5. Apply eligible funded tool healing, uninterrupted medkit healing and station service. If a target died or its medkit was interrupted earlier in the tick, no healing revives or refunds it. Recompute resource charging for work invalidated by death/contact so no energy is spent on restoration that did not happen.
6. Apply permitted passive recharge, objective transitions and elapsed time; emit immutable events. Clear the tick event buffer only after consumers have received it.

Continuous Shield upkeep is paid before damage events; the remaining shared energy funds absorption. If the pool is exhausted by continuous consumers, Shield cannot absorb a free final hit. When a target becomes dead during a contact sequence, skip later damage to that dead actor and keep projectile collision/lifetime resolution deterministic. Do not base cooldowns, damage or arming on `requestAnimationFrame` delta or audio playback.

The local objective states become `ready -> outbound -> carrying -> complete`, with `failed` reachable on death. Death stops the clock, cancels tools/kit/Shield, clears held input, removes any carried standard back to its initial state, and opens a clear failure/restart screen. A dead player cannot capture in the same tick. No automatic teleport may count as a return. A completed or failed flag run freezes combat and objective simulation until Restart; no lingering projectile can change the recorded outcome.

R or the restart button creates a fresh solo attempt at HOME using the queued legal spawn preset: full HP, energy 1, full equipped ammo, one medkit, inactive Shield, cleared cooldowns/shot indices, zero velocity, no carried flag, reset stations/targets/projectiles, cleared transient events/effects, and cleared input. Menu selection alone does none of this. Invalid-state recovery marks the old attempt invalid and starts a fresh exercise rather than recording success. Keep a visible recovery notice.

The home staging area includes its station service/approach space before the first departure; walking to that station for the initial refit must not accidentally start the timer merely because the existing 12 m departure circle is crossed. Once a run has begun, refitting or healing does not reset or suspend its timer. Implement this staging-area agreement with the station document while preserving swept, vertically bounded pickup/capture checks.

The Repair drill follows the station specification's distinct initialization and restart rules; the fresh normal-exercise reset above does not accidentally restore its station before practice begins.

Use explicitly labelled 100 HP practice targets, with one destruction counted per target and the existing 2.2 s target respawn. Rename the count “Targets destroyed.” They do not fire back or stand in for a multiplayer opponent. Do not add a match respawn system or fabricated live teammates to satisfy this solo milestone.

## 9. HUD, presentation and audio

Keep the scene readable. Add compact HP/maxHP, selected item/ammo, occupied numbered slots, pack state and medkit count/progress to the existing objective and energy HUD. Show partial Shield absorption through energy loss and a brief shield hit cue; do not add a second health reservoir. A disabled/recharging/invalid tool reason should be visible without opening a console. Update selected-item and slot labels accessibly; color alone cannot distinguish depleted ammo, active Shield or a medkit interruption.

Disc, chaingun, grenade and mortar need distinct projectile shape, trail, impact and blast scale. Grenade/mortar arming should have a readable visual change. Show the chaingun's actual spread cone. An optional training view can display trajectory, arming point, blast boundary, HP spent and velocity gained; it must use the same simulation functions, not a separately tuned preview. Do not obscure navigation with permanent debug rings or make physics depend on such presentation.

Proposed authoritative events: `weapon_fired`, `shot_rejected`, `projectile_bounced`, `projectile_armed`, `projectile_expired`, `projectile_detonated`, `damage_applied`, `impulse_applied`, `tool_started`, `tool_stopped`, `healing_applied`, `medkit_started`, `medkit_interrupted`, `shield_toggled`, `shield_absorbed`, `shield_depleted`, `player_died`. Payloads include session/tick, stable actor/projectile/explosion IDs, item ID, position, and relevant amounts/reasons. Coalesce sustained-tool presentation; a 120 Hz heal event must not start 120 audio voices per second.

Retain the current `depart`, `pickup` and `complete` objective cues. During migration, adapt existing `fire`, `hit` and `impact` consumers once; do not emit duplicate sounds through old and new paths. The committed first audio pack provides generic projectile/movement/objective coverage. Weapon-specific disc/chain/grenade/mortar shots, ricochets, arming, repair, medical, Shield and medkit sounds are future assets; do not claim they already exist. Silence and discard old-session sound/effect events on reset, death, pause and tab hiding as appropriate. Actual `jetting` continues to indicate funded thrust, not merely the held key.

The later laser finder has a user-requested **Haddaway — “What Is Love”** cue, specified in [Throwables and targeting, section 5](weapons/throwables-and-targeting.md#5-requested-long-feud-laser-finder-music-cue). It uses `laser_finder_started`, a local-only presentation event, a 15 s cooldown, at most a three-second supplied excerpt, and complete master/music/cue mute and lifecycle controls. This is a Long Feud request, not a claim about original T1 audio. No song asset or laser finder is implemented by this specification update.

## 10. Implementation boundary and migration plan

Keep all simulation plain-data and renderer independent. Suggested modules are responsibilities, not a requirement to over-fragment the code:

| Module | Responsibility |
|---|---|
| `weapons.js` | Versioned item configuration, legal equipment, cadence, deterministic spread and launch data |
| `combat.js` | Projectile stepping/CCD, blast evaluation, HP/death, team rules, support tools and events |
| `resources.js` | The single normalized energy allocator, packs and partial supply |
| `loadouts.js` | Valid presets, slot selection and queued versus equipped state |
| `stations.js` | Station damage, disabled/re-enable state, refit/service transaction; follow its separate spec |
| Existing `physics.js` | Player movement and contact, using funded jet demand and external impulses without owning a second recharge loop |
| Existing `game.js` | Solo attempt state, objective timing, practice targets and orchestration |
| Existing input/presentation/audio modules | Intent sampling and projection of authoritative state/events |

Use a single actor health/resource state shared by these modules. Track at minimum HP/maxHP, energy, equipped slot IDs, per-item ammo/ready tick/shot index, pack/state/lockout, medkit count/progress, last damage tick, team ID and alive state. State snapshots must remain serializable. Snapshot/render interpolation never decides a hit or modifies HP.

Recommended increments:

1. Add HP and **disc blast/self-damage/impulse first**, plus the minimum death/reset and HP HUD needed to test a real disc jump. Preserve the existing movement and flag-route checks.
2. Normalize shared energy atomically and add slot/loadout/pack/medkit state. Keep default Energy-pack traversal numerically equivalent to today's physics.
3. Add chaingun, grenade and heavy mortar with swept collision, distinct timings and predictable spread/bounces. Exercise all explosive-jump fixtures.
4. Add support tools and the station service/refit integration. Test disabled-station recovery and interrupted healing; keep the singleplayer limitation visible.
5. Integrate original visual/audio assets and verify real browser input, rendering and movement feel. Regenerate the standalone export after actual runtime edits and update the public control guide and developer handoff.

Later multiplayer must run these same pure rules on an authoritative server. Clients send input/fire/tool intent, never trusted hit claims, HP changes or blast impulses. Client projectile prediction may reconcile by shot ID, with server reconciliation for health, ammo, energy and movement. This architecture prepares that work; it does not implement or prove networking now.

## 11. Required tests and acceptance

Write meaningful behavior tests for the implementation, not tests that merely repeat configuration literals. The document itself introduces no runtime test changes.

| Area | Required evidence |
|---|---|
| Disc jump | A grounded light at zero energy shoots nearby terrain, spends one disc and HP, gains outward velocity and leaves contact without a jump or jet input. Repeat from identical state: equal damage, impulse and landing position. |
| Three explosive families | Disc impact, grenade pre-arm bounce/post-arm detonation, mortar longer delay/larger blast; all use the same self-damage/impulse contract. Heavy survives the specified maximum mortar self-blast only when its remaining HP permits it. |
| Health-distance trade | Closer fully exposed blasts produce the specified greater damage and impulse; partial cover and radius boundary behave consistently. Medkit, ally tool and station restore HP through their distinct rules. |
| Walking transition | A blast that lifts grounded ski-off boots survives the velocity-assignment branch. Airborne ski release retains velocity; ski-held landing carries it; ski-off landing stops/directs immediately. |
| CCD and flight | Fast bullet/disc cannot tunnel through a capsule, narrow reachable solid or terrain. Moving-shooter inheritance and moving-target relative sweep agree with expected trajectories. |
| Arming/bounce/lifetime | Exact-boundary impacts, resting arming, several bounces, lifetime detonation, world exit and owner grace each produce one correct event; grace never grants self-blast immunity. |
| Blast correctness | Wall blocks damage and impulse, direct hit is not double-counted, friendly damage/push are zero, self is not treated as friendly immunity, no chain detonation or random force. |
| Spread and cadence | Same shot indices yield the same cone samples. Holstering/refit cannot bypass fire interval or reset spread; empty/capped shots cannot consume ammo or generate damage. |
| Energy | Default Energy-equipped jet trajectories/drain/recharge match the current implementation after unit conversion. No negative or duplicate spending; partial supply scales output; held empty jets do not recharge-thrust oscillate. |
| Shield | Full incoming hostile damage is diverted until remaining energy is insufficient; overflow reaches HP. Upkeep competes with jets/tools; self-blast bypasses, friendly hits cost nothing, no second HP reservoir, no reactivation while locked. |
| Healing | No energy spent on invalid/full-health target, no overheal, no self medical beam, no repair of players, no heal-through-wall or resurrection. Damage interrupts kit before healing; kit is consumed once and not refunded. |
| Slots and station | L3/M5/H4, universal choices, heavy-only mortar, one pack/kit; rejected presets are explicit. Disabled station cannot refit; repair to 150 HP re-enables; refit preserves resources/locks/flag/run except explicit capacity clamping. |
| Death/objectives | Lethal self-blast fails the attempt once, cannot complete a same-tick capture, and R resets all transient combat/objective/world state. Initial home-station use does not start the run. |
| Cadence/pause | Equivalent inputs at 30/60/144 Hz rendering produce equal simulation results. Blur/pause/resume cannot repeat action edges, spend resources or continue a delayed old-session sound. |

For the visual playtest, record device/browser, suit/loadout, aim/launch location, HP before/after, energy before/after, velocity change and landing point. Demonstrate disc, grenade and mortar launches with the speed indicator hidden as well as visible. Verify real projectile/terrain contact and HUD changes, not just a camera recoil animation. Verify control changes in the help screen and keyboard/touch behavior separately. Passing pure tests does not establish feel, visual quality or multiplayer readiness.

## 12. Historical reference and deliberate differences

The manual and archived scripts below establish reference behavior; Long Feud's table above is the implementation contract. Do not import original game assets, names of fictional manufacturers, scripts or engine code as project content.

| Topic | Archived original T1 evidence | Long Feud decision |
|---|---|---|
| Disc | `DiscShell`: 65 m/s, acceleration 5 m/s², terminal 80 m/s, radius 7.5 m, inherited velocity 0.5 | Retain recognizable visible disc flight; use explicit 75 HP / 16 m/s blast seeds and mandatory self-jumping |
| Chaingun | `ChaingunBullet`: 425 m/s, inherited velocity 1, randomized `aimDeflection`; moving bullet implementation | Finite-speed bullets with a documented deterministic cone pattern |
| Grenade / mortar | Same grenade class; `liveTime` 1/2 s arms; bounce before armed collision; radius 15/20 m; nominal range 150/275 m | Same arming/impact distinction; explicit new bounce, damage, lifetime and impulse tuning |
| Support | Repair gun restores armor and assets; repair kit/patch are separate items | Separate structure-only Repair and ally-only Medical held items, plus one personal medkit |
| Armor | Slots 3/4/5, maximum damage thresholds 0.66/1/1.32 and damage-type multipliers | User's 3/5/4; visible HP 100/150/200; no hidden resistance table |
| Blast | Server explosion evaluates distance/coverage and passes outward impulse to player damage handling; self is not immune | Capsule surface distance, fixed LOS sampling, explicit self-health cost and grounded-walking launch exception |

Primary artifact references, preserved by archive maintainers:

- [Original Starsiege: Tribes manual, printed 42–43 / PDF 22](https://www.the-flet.com/dynamix/t1/TribesManual.pdf#page=22): disc, chaingun, grenade launcher and heavy-only mortar. [Printed 38–39 / PDF 20](https://www.the-flet.com/dynamix/t1/TribesManual.pdf#page=20) documents low/high ballistic aiming indicators; [printed 44–45 / PDF 23](https://www.the-flet.com/dynamix/t1/TribesManual.pdf#page=23) covers the energy-powered repair pack. The manual is a primary artifact hosted by a mirror.
- [`baseProjData.cs`, immutable base archive commit 2dbdc23d286cf240e34cca76b6002d85498c375c](https://github.com/kingtomato/tribes.base/blob/2dbdc23d286cf240e34cca76b6002d85498c375c/scripts.vol/baseProjData.cs): `DiscShell`, `ChaingunBullet`, `GrenadeShell`, `MortarShell`, `RepairBolt::onAcquire`.
- [`item.cs`, same base commit](https://github.com/kingtomato/tribes.base/blob/2dbdc23d286cf240e34cca76b6002d85498c375c/scripts.vol/item.cs): weapon images, ammunition and sustained repair-gun energy use. [`ArmorData.cs`](https://github.com/kingtomato/tribes.base/blob/2dbdc23d286cf240e34cca76b6002d85498c375c/scripts.vol/ArmorData.cs) provides compatibility, slots and durability; [`player.cs`](https://github.com/kingtomato/tribes.base/blob/2dbdc23d286cf240e34cca76b6002d85498c375c/scripts.vol/player.cs), `Player::onDamage`, applies impulse and handles self/team damage.
- [`projGrenade.cpp`, immutable engine archive commit 1105fd0890c19c13f816b91e51b9cf0658ffc63c](https://github.com/AltimorTASDK/TribesRebirth/blob/1105fd0890c19c13f816b91e51b9cf0658ffc63c/program/code/projGrenade.cpp): `onAdd`, `serverProcess`, `processSurface`; distinguishes arming, bounce, contact detonation and lifetime. `projSpecialTime` is not an explosion fuse.
- [`projectile.cpp`](https://github.com/AltimorTASDK/TribesRebirth/blob/1105fd0890c19c13f816b91e51b9cf0658ffc63c/program/code/projectile.cpp) and [`projBullet.cpp`](https://github.com/AltimorTASDK/TribesRebirth/blob/1105fd0890c19c13f816b91e51b9cf0658ffc63c/program/code/projBullet.cpp), same engine commit: inherited velocity, original randomized angular deflection and finite-speed bullet stepping.
- [`explosion.cpp`](https://github.com/AltimorTASDK/TribesRebirth/blob/1105fd0890c19c13f816b91e51b9cf0658ffc63c/program/code/explosion.cpp), `Explosion::applyRadiusDamage`, and [`shapebase.cpp`](https://github.com/AltimorTASDK/TribesRebirth/blob/1105fd0890c19c13f816b91e51b9cf0658ffc63c/program/code/shapebase.cpp), `ShapeBase::coverage`, same engine commit: distance falloff, shared damage/impulse coverage and center LOS. The historical distance rule uses an adjusted bounding box; this spec deliberately uses a capsule rule.
- [`FearDynamicDataPlugin.cpp`](https://github.com/AltimorTASDK/TribesRebirth/blob/1105fd0890c19c13f816b91e51b9cf0658ffc63c/program/code/FearDynamicDataPlugin.cpp), `setDataTypeGrenadeDist`, same engine commit: `maxLevelFlightDist` becomes muzzle speed via `sqrt(range*20)`.

These repositories preserve primary implementation material but are community archives, not an official maintained developer specification. Exact equivalence to every retail T1 patch has not been established. The original manual's repair-range description and the archived repair-bolt range differ; Long Feud explicitly chooses 5 m. Nothing here establishes T2, Ascend or mod behavior. See the separate research ledger for fuller provenance and uncertainty.

## 13. Expanded research and later implementation boundary

The [weapons research directory](weapons/README.md) now covers all eight ordinary base weapons: disc, chaingun, grenade launcher, mortar, plasma, blaster, laser rifle, and ELF. It also covers repair, personal kits/patches, hand grenades, mines, beacons, the targeting laser/rangefinder, and all twelve backpack types. [Selected original constants](weapons/original-t1-values.json) include source pins and raw-file hashes. They are research data, not values to import over this document's Long Feud configuration.

Findings that matter to later implementation:

| Finding | Implementation consequence |
| --- | --- |
| A hand grenade is a separately carried timed object; the inspected callback schedules two seconds from creation. Launcher `liveTime` instead arms a ballistic projectile. | Keep separate item IDs, ammunition pools, trigger/fuse states, and HUD counts. Do not turn every grenade into the launcher's impact-after-arming behavior. |
| The targeting laser is a nondamaging tool feeding a shared target-point system; the original HUD obtains low/high weapon aiming solutions and target distance. | A laser finder, a beacon, and a damaging laser rifle require distinct state and presentation. Designation does not imply homing, automatic fire, or an unobstructed shot. |
| Original laser-rifle use requires light armor and Energy Pack; E's partial-energy damage path is quadratic. | Compatibility and charge scaling must be intentional. The later Long Feud proposal chooses a simpler linear charge rule and retains the source restrictions as an explicit role choice. |
| ELF applies HP damage and energy drain through separate paths. | Friendly-damage filtering must also protect friendly energy. Shared-energy depletion should affect jets/Shield through their existing state rules. |
| Source mine activation polls for rest; received damage can detonate it. | A future mine requires deployment, settling, trigger, damage, owner/cap, and once-only detonation rules. It is not merely a stationary grenade mesh. |
| Historical impulse is applied before friendly HP scaling and Shield; repair acquisition has no explicit friendly-only check in the inspected paths. | Preserve this milestone's explicit zero friendly push and friendly-only tools. Those are chosen rules, not automatically inherited historical behavior. |

The cited traces and limitations are in [Original arsenal](weapons/original-arsenal.md), [Throwables and targeting](weapons/throwables-and-targeting.md), and [Packs and recovery](weapons/packs-and-recovery.md). None changes light3/medium5/heavy4, heavy-only mortar, one pack, the separate medical tool, the HP/energy contract, or station-based class changes.

Hand grenades and mines follow the Tribes 1 values (owner decision, 4 December 2026: emulate Tribes 1); the list is at the top of [PLAN_THROWABLES_AND_TARGETING.md](plans/PLAN_THROWABLES_AND_TARGETING.md) §1. The [future expansion brief](weapons/long-feud-expansion.md) provides proposed numbers and acceptance criteria for blaster/plasma/rifle/ELF, hand grenades, mines, beacons, and the laser finder. G/M/B remained unassigned in this first milestone; the shipped keys are G (hand grenade), F (mine, moved from M on 4 December 2026) and B (beacon), with refit on T. Its proposed mine-chain behavior is a later scoped exception to this milestone's no-projectile-chain rule, introduced only when mines are implemented. Later options must appear in the preset editor only with their implementation; research coverage alone must not advertise a working game feature.
