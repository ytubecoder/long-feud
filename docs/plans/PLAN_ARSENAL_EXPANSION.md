# Plan: arsenal expansion — blaster, plasma gun, laser rifle, drain lance

Status: build-ready implementation plan, 1 December 2026. It turns the held-weapon part of [the expansion brief](../weapons/long-feud-expansion.md) into fixed decisions and dispatchable increments. It extends [WEAPONS_AND_COMBAT_SPEC.md](../WEAPONS_AND_COMBAT_SPEC.md) (the "core spec") and must not contradict it. Throwables, mines, beacons, the laser finder and new packs are other plans.

Every number here is a **Long Feud starting value**. Original T1 values in [original-t1-values.json](../weapons/original-t1-values.json) are reference only. Where a value equals the source value, the table says "same as source, chosen deliberately".

## 1. Scope, non-goals and dependencies

**In scope:** four new held items (`blaster`, `plasma`, `laserRifle`, `drainLance`), their config, legality, firing, projectile/ray/beam behaviour, damage, energy and ammo rules, station resupply of plasma ammo, HUD, preset-editor options, visuals, audio cues, help text and tests.

**Non-goals:** new packs (Ammo pack etc.), hand grenades, mines, beacons, laser finder, headshots, armour damage resistances, aim assist or cone acquisition, changes to default presets, changes to the six first-milestone items, networking, AI opponents, ammo purchase currency.

**Renames.** Only the source "ELF gun" is a Tribes-specific name. It becomes the **Drain lance** (`drainLance`); role kept: short-range beam that damages lightly and strips the target's suit energy. "Blaster", "plasma gun" and "laser rifle" are generic genre terms and keep their names.

**Depends on (must be merged and green first):**

| Milestone | Deliverable this plan uses |
|---|---|
| A | Versioned combat config object; single normalised energy ledger `energy ∈ [0,1]`; the resource allocator in `resources.js` |
| B | Actor HP/death, projectile spawn from authoritative pose, muzzle-obstruction sweep, swept sphere vs terrain/solids/capsules, the one-explosion radial-damage function with falloff, LOS coverage and self/friendly policy, event buffer, fresh-attempt reset |
| C | `loadouts.js` validation with per-item rejection reasons, slots and selection, equip delay, presets in `longFeud.loadouts.v1`, preset editor, station ammo service and refit |
| D | Chaingun non-explosive impact damage path, Shield absorption, repair/medical tools (first-hit aim ray, continuous allocator demand, "held empty tool blocks recharge", tool stop on switch/pause/death), medkit/station interruption by firing |
| F | Increment 6 only: per-event audio routing for weapon events, weapon audio pack directory and manifest, standalone export of new WAVs |

Milestone E (environment) is not required. If E has landed, rays and projectiles collide with its solids automatically because they use the shared collision query; no extra work.

**Existing-function rule for the coding agent.** Where this plan says "the D aim ray", "the B blast function", "the B projectile stepper", "the allocator" or "the D tool-stop function", use the existing function that has that responsibility. Do not write a second version. If it is not exported, export it unchanged.

## 2. Fixed design decisions

### 2.1 Catalogue and compatibility

| Item ID | Display name | Legal suits | Pack requirement | Slot cost | Resource | Fire mode |
|---|---|---|---|---:|---|---|
| `blaster` | Blaster | light, medium, heavy | none | 1 | Suit energy per shot | Automatic while held |
| `plasma` | Plasma gun | light, medium, heavy | none | 1 | Plasma ammo | Automatic while held |
| `laserRifle` | Laser rifle | light only | `energy` pack equipped | 1 | Suit energy per shot (variable) | Semi-automatic: one shot per new press |
| `drainLance` | Drain lance | light, medium, heavy | none | 1 | Continuous suit energy | Sustained beam while held |

- Slot capacities stay light 3 / medium 5 / heavy 4. Default presets do not change.
- `loadouts.js` validation adds two rejection reasons: `item_requires_light` (laser rifle on medium/heavy) and `item_requires_energy_pack` (laser rifle with any pack other than `energy`). The pack rule is written as `requiresPack: 'energy'` so packs added by other plans are rejected without further edits.
- Plasma ammo capacity: light **30** / medium **40** / heavy **50** (same as source, chosen deliberately). Blaster, laser rifle and drain lance have no ammo pool.
- Each catalogue entry gets `released: boolean`. The preset editor lists only `released: true` items. Increments 1–4 add entries with `released: false`; increment 5 sets all four to `true`. Validation accepts unreleased items so tests can build presets in code.
- Bump the combat config version constant by 1 in increment 1.

### 2.2 Projectile weapons

All intervals are whole ticks at 120 Hz. Velocity at spawn is `aim * launchSpeed + inheritance * shooterVelocityAtShot`; the inherited part does not track the shooter afterwards.

| Property | Blaster | Plasma gun |
|---|---:|---:|
| Shot interval | 0.30 s = 36 ticks (same as source fire time, deliberate) | 0.60 s = 72 ticks |
| Launch speed | 200 m/s (same as source, deliberate) | 55 m/s (same as source, deliberate) |
| Shooter velocity inheritance | 0.5 (same as source, deliberate) | 0.3 (same as source, deliberate) |
| Gravity | 0 | 0 |
| Collision sphere radius | 0.03 m | 0.12 m |
| Owner collision grace | Ignore owner for whole lifetime | 0.25 s = 30 ticks |
| Arming | Not applicable | Immediate |
| Lifetime | 2.0 s = 240 ticks (same as source total, deliberate) | 3.0 s = 360 ticks (same as source total, deliberate) |
| Expiry action | Remove, no damage, `projectile_expired` | Remove, no blast, `projectile_expired` |
| Hit treatment | One impact damage event of **20 HP** to the first struck damageable collider | One explosion via the B blast function |
| Blast radius | None | **4 m** (same as source, deliberate) |
| Maximum damage | 20 HP flat (no range falloff) | **55 HP** at surface distance 0 |
| Maximum impulse | 0 | **0** (no `impulse_applied` event) |
| Energy per shot | **0.08** | 0 |
| Minimum energy to fire | 0.08 (full cost; no partial shot) | 0 |
| Ammo per shot | 0 | 1 |

- Blaster on terrain or a solid: `projectile_impact` with `damage: 0`, then remove.
- Plasma self-damage: the shooter takes `55 * f * C` like any blast (self multiplier 1.0, bypasses Shield) and receives no impulse. Point-blank plasma hurts without boosting. This is intended.
- Plasma uses core falloff `f = clamp(1 - d/4, 0, 1)` and the core three-sample coverage `C`.
- Both projectiles count toward the 128-global / 32-per-actor caps. A capped shot is rejected with reason `projectile_cap`, spends nothing and keeps the ready tick.
- Muzzle obstruction follows the core rule: a blocked blaster shot emits `projectile_impact` at the near face; a blocked plasma shot detonates at the near face.
- Friendly capsules block both projectiles. Friendly damage is zero; the plasma blast still damages the shooter if in radius.

### 2.3 Laser rifle (ray)

| Property | Value |
|---|---|
| Minimum energy to fire | **0.20** (`energy >= 0.20 - 1e-9`) |
| Energy spent | `e = min(energy, 0.60)` |
| Damage | `rawDamage = 75 * e / 0.60` (linear; 0.20 → 25 HP, 0.40 → 50 HP, ≥ 0.60 → 75 HP) |
| Shot interval | 1.0 s = 120 ticks |
| Trigger | New press only (`firePressed`); holding does not repeat |
| Ray origin and direction | Authoritative eye position, authoritative aim, at tick start |
| Range | 500 m; first hit of terrain, static solid, structure, practice target or living actor capsule (shooter excluded) |
| Impulse | 0 |
| Head or location multiplier | None |
| Visible beam | 0.25 s, presentation only; damage is applied on the firing tick |

- A miss still spends `e` and starts the interval. A shot is a shot.
- Friendly actor or friendly structure: the ray stops there and deals 0.
- Hostile Shield absorbs rifle damage by the core rule (0.01 energy per HP).
- Practice targets and hostile structures take the damage.
- If the actor somehow holds a rifle without an `energy` pack, reject with `pack_required` (defensive; validation should prevent it).

### 2.4 Drain lance (beam)

| Property | Value |
|---|---|
| Range | **35 m**, eye to first intersection on the target capsule |
| Acquisition | The D aim ray from the eye each tick; first hit must be a living hostile actor or a practice target. No cone, no stickiness |
| Start condition | Trigger held, valid target, `energy >= 0.03 - 1e-9` (0.03 matches the source minimum 3/100, chosen deliberately) |
| Shooter demand | **0.12 energy/s** → `0.001` per tick, a continuous allocator consumer in category `weaponBeam` |
| Paid fraction | `p` from the allocator (shared common fraction with jets, tools and Shield upkeep) |
| HP damage per tick | `rawDamage = (8 / 120) * p` → 8 HP/s at full funding |
| Target energy disruption per tick | `disrupt = (0.40 / 120) * p` → 0.40 energy/s at full funding |
| Impulse | 0 |

Rules:

1. Apply HP damage first through the normal hostile path (Shield absorbs it at 0.01 energy/HP). Then set `target.energy = max(0, target.energy - disrupt)`. Record the amount actually removed. Energy is destroyed, not transferred to the shooter.
2. If disruption or absorption leaves an active Shield at 0 energy, the existing depletion rule applies: Shield off and the 1.0 s lockout.
3. Friendly actor, friendly or hostile structure, terrain or nothing in range: no lock, no demand, no cost, no effect, recharge not blocked.
4. Practice targets: HP damage only (they get energy only if open question 3 is accepted; then disruption applies too).
5. Beam states: `idle`, `active` (`p > 0`), `starved` (lock held but `p = 0`). Starved keeps requesting demand, so it blocks recharge exactly like held empty jets and tools. HUD shows `Energy empty — release to recharge`. The 0.03 minimum applies only to the `idle → active` transition.
6. A valid lock (active or starved) blocks recharge for that tick. It counts as "firing" for medkit cancellation and station-service interruption.
7. Lance damage is positive hostile damage: it cancels the target's medkit and restarts the target's 3 s station-recovery delay.
8. Stop the beam (`beam_stopped`) on: trigger release `released`, item switch `switched`, target lost or blocked `lost_target`, range exceeded `out_of_range`, target death `target_dead`, shooter death `death`, pause `pause`, fresh attempt `reset`. Re-acquisition while still held is allowed on the next tick; it emits a new `beam_started` and needs 0.03 again.
9. Pause and death call the D tool-stop function, extended to stop the beam.

### 2.5 Shared firing rules (all four)

- Equip delay 0.25 s = 30 ticks applies; effective ready tick = max(item ready tick, equip ready tick).
- Item ready ticks persist through holstering and refit; a fresh attempt clears them.
- Atomic energy shots (blaster, laser rifle) **do not** block passive recharge. Only held jets, useful tool work, an active Shield, Shield absorption and a held drain-lance lock block it.
- Rejections use `shot_rejected` with reasons `insufficient_energy`, `no_ammo`, `projectile_cap`, `pack_required`. They coalesce to at most twice per second while the trigger stays held (core rule). Cooldown and equip-delay waits are silent, not rejections.
- Selecting an item never fires. Pause, blur and menu close clear `fire` and `firePressed`.
- Dead actors cannot fire, hold a beam or be locked.

### 2.6 State fields

| Owner | Field | Type / meaning |
|---|---|---|
| Actor item record (existing per-item map) | `readyTick` | Existing; used by all four |
| Actor item record, `plasma` | `ammo` | Integer, existing per-item pool shape |
| Actor | `drainBeam` | `{ state: 'idle'|'active'|'starved', targetId: string|null, startedTick: number }`; initial `{state:'idle', targetId:null, startedTick:-1}` |
| Actor | `lastDisruptedTick` | Number, initial `-1`; tick of the last disruption received; HUD uses it |
| Projectile record | `itemId` | `'blaster'` or `'plasma'`, in the existing projectile shape |
| Sim input | `firePressed` | Boolean edge, set on a new left-mouse / touch-fire press, consumed once on the next tick, cleared on pause/blur/pointer cancel |

All fields are plain serialisable data. Reset sets them to their initial values.

### 2.7 Tick-order placement

Extends core spec section 8.

| Core step | New work, in this order |
|---|---|
| 1 | Consume `firePressed`. Stop beams for switched, dead or paused actors. |
| 2a (new, before allocation) | Atomic energy shots in stable actor-ID order: check minimum against start-of-tick energy, debit blaster 0.08 or rifle `e`. Cast rifle rays against the start-of-tick snapshot and queue the hit. Spawn blaster/plasma projectiles and debit plasma ammo. |
| 2b | Acquire drain-lance locks from the start-of-tick snapshot. Add `weaponBeam` demand. Run the single allocator once; read each beam's `p`. |
| 3 | Advance projectiles (B stepper). |
| 4 | Apply ray and beam effects first, at time-of-impact 0: rifle hits, then lance ticks, ordered by shooter ID. Then projectile contacts by time of impact (core rule). If a target died earlier in step 4, skip later effects on it. Refund that tick's paid lance energy to the shooter. Rifle energy is not refunded. |
| 5 | Unchanged (healing, medkit, station). |
| 6 | Recharge skipped for actors with a held lance lock. Emit events. |

Reason for 2a before 2b: a deliberate shot is checked against the energy the player sees, and jets take the remainder. Firing a rifle while jetting can therefore leave the jets unfunded for that tick. This is the intended light-sniper tradeoff.

### 2.8 Events

| Event | When | Payload (plus core session/tick/IDs) |
|---|---|---|
| `weapon_fired` | Accepted blaster, plasma or rifle shot | `itemId`, `shooterId`, `projectileId|null`, `energySpent`, `ammoLeft|null` |
| `shot_rejected` | Rejected shot (coalesced) | `itemId`, `reason` |
| `projectile_impact` | Blaster hits anything | `projectileId`, `position`, `hitKind`, `hitId|null`, `damage` |
| `projectile_detonated` | Plasma explodes | Core payload, `itemId: 'plasma'` |
| `projectile_expired` | Lifetime ends | Core payload |
| `ray_fired` | Rifle shot | `origin`, `end`, `hitKind` (`actor|structure|target|terrain|solid|none`), `hitId|null`, `energySpent`, `rawDamage` |
| `beam_started` / `beam_stopped` | Lance state edges | `shooterId`, `targetId`, `reason` (stop only) |
| `energy_disrupted` | Each funded lance tick | `targetId`, `shooterId`, `amount` (actually removed) |
| `damage_applied` | Existing core event | Adds `itemId` |

If milestone D already emits a named non-explosive impact event for chaingun bullets, reuse that name and payload for the blaster instead of `projectile_impact`, and note the mapping in the increment report. Lance events are emitted per tick in the simulation. Presentation and audio coalesce them: one loop per beam, never one voice per tick.

## 3. Tribes feel vs Long Feud tweak

| Item | Role kept | What we changed and why |
|---|---|---|
| Blaster | Ammo-free energy sidearm; fast small bolt; competes with jets | Cost 0.08/shot (brief proposed 0.06). At 0.06, sustained fire (0.20/s) nearly matched light Energy-pack recharge (0.21/s) and cost nothing real. Flat 20 HP; the source's late-flight damage fade is dropped for readability |
| Plasma gun | Slow bolt, small splash, close-range area pressure, finite ammo | No hidden armour multipliers (source scaled medium/heavy down); HP pools carry that role. Zero impulse kept on purpose: not a jump weapon. Self-damage with no push |
| Laser rifle | Light-only, Energy-pack-only precision ray that spends flight energy | Linear charge instead of the source's quadratic. No headshot bonus. 75 HP cap, so a full light cannot be one-shot. Semi-automatic, so a held trigger cannot empty a sniper's flight energy by accident. 500 m range |
| Drain lance | Short beam that lightly damages and strips enemy energy, threatening jets and Shield | Renamed from "ELF". Direct ray only, no cone auto-acquire. Friendly energy is explicitly protected. Costs energy only while locked on a valid target, matching Long Feud tools. 35 m range |

## 4. Delivery increments

Every increment: verify with `npm test` (all tests pass, including every pre-existing test). Do not edit `public/physics.js` movement, `public/terrain.js`, `public/standalone.html` (except increment 6), docs (except increment 6), or any existing test. One exception: an existing assertion that enumerates the complete item catalogue may be extended with the new IDs. Report it if you do this. Test helpers: reuse the actor/world fixtures used by the milestone B–D combat tests. A flat-terrain fixture plus a wall solid is enough for every test below.

### Increment 1 — Blaster and atomic energy shots

**Goal:** blaster fires, flies, hits and spends energy through a new atomic-debit path, placed before the allocator.

**Allowlist:** `public/weapons.js`, `public/combat.js`, `public/resources.js`, `public/loadouts.js`, `public/game.js` (orchestration lines only), `tests/arsenal-blaster.test.mjs`, existing combat test fixture files (add helpers only).

**Tests (`tests/arsenal-blaster.test.mjs`):**
- `blaster shot debits 0.08 energy and spawns one bolt`: energy 1.0 → 0.92 after the firing tick (excluding that tick's recharge, which the test computes from the allocator rule), one projectile with `itemId 'blaster'`, one `weapon_fired`.
- `blaster refuses below 0.08 without debit`: energy 0.0799 → no projectile, energy unchanged except recharge, `shot_rejected` reason `insufficient_energy`; holding for 120 ticks yields ≤ 2 rejection events.
- `blaster at exactly 0.08 fires and leaves zero`: energy ends at 0 (± 1e-9) before recharge; never negative.
- `held blaster repeats every 36 ticks`: 1.0 s of held fire from full energy produces exactly 4 shots (ticks 0, 36, 72, 108).
- `blaster hit deals 20 HP to a hostile and 0 to a friendly`: hostile light 100 → 80; friendly HP unchanged; both bolts removed.
- `blaster inherits half the shooter velocity`: a shooter moving at +10 m/s x firing along -z: bolt velocity = (5, 0, -200).
- `blaster bolt cannot tunnel through a 0.2 m wall at 200 m/s`: impact event on the wall's near face, target behind it untouched.
- `blaster bolt expires after 240 ticks without damage`: `projectile_expired` on tick 240, no `damage_applied`.
- `atomic shot is paid before jets`: light at energy 0.08 holding jets and fire: shot fires; that tick's funded jet thrust is 0.
- `blaster firing does not block recharge`: energy after 36 idle-trigger ticks equals energy after 36 blaster-held ticks plus exactly one 0.08 debit.

**Done:** all tests pass; `blaster` has `released: false`.

### Increment 2 — Plasma gun

**Goal:** plasma ammo pool, slow bolt, 4 m no-impulse blast, station resupply.

**Allowlist:** `public/weapons.js`, `public/combat.js`, `public/loadouts.js`, `public/stations.js` (only if its ammo pool list is not data-driven; add `plasma`), `public/game.js` (orchestration only), `tests/arsenal-plasma.test.mjs`.

**Tests:**
- `plasma spawns full 30/40/50 per suit`: a fresh attempt with plasma in each suit's preset has those counts.
- `plasma shot spends one round and no energy`: ammo -1, energy unchanged apart from recharge.
- `empty plasma rejects with no_ammo and spawns nothing`.
- `plasma direct hit deals 55 to a hostile, no velocity change`: hostile HP -55; hostile velocity identical to an unhit control actor after the same tick.
- `plasma falloff at 2 m deals 27.5`: blast 2 m from a fully exposed capsule surface.
- `plasma blast behind a wall deals 0`.
- `plasma at the shooter's feet costs HP but adds no impulse`: self HP 100 → 45 at distance 0; velocity unchanged; Shield (medium, active) not debited.
- `plasma bolt expires after 360 ticks with no blast`.
- `plasma interval is 72 ticks`: holding fire for 144 ticks produces exactly 2 shots, at ticks 0 and 72.
- `station refills empty plasma in 1 s of supply`: medium empty → 40 after 120 supplying ticks; never above 40.
- `refit adding plasma starts empty`: per stations spec.

**Done:** all tests pass; `released: false`.

### Increment 3 — Laser rifle and the fire-press edge

**Goal:** legality, semi-automatic ray, linear charge.

**Allowlist:** `public/weapons.js`, `public/combat.js`, `public/resources.js`, `public/loadouts.js`, `public/input.js` (add `firePressed` edge only, same pattern as `jumpPending`), `public/game.js` (orchestration), `tests/arsenal-rifle.test.mjs`.

**Tests:**
- `rifle legal only on light with energy pack`: light+energy valid; medium → `item_requires_light`; heavy → same; light with any other pack ID → `item_requires_energy_pack`; the whole preset is rejected and the live loadout is unchanged.
- `rifle full charge spends 0.60 and deals 75`: energy 1.0 → 0.40; hostile HP -75.
- `rifle partial charge is linear`: energy 0.45 → spends 0.45, deals 56.25; energy ends 0.
- `rifle refuses below 0.20`: energy 0.1999 → `shot_rejected insufficient_energy`, no debit, no `ray_fired`.
- `rifle stops at the first solid`: target behind a wall → `hitKind 'solid'`, target HP unchanged, energy still spent.
- `rifle range is 500 m`: target at 499 m hit; at 501 m `hitKind 'none'`, and the miss still spends energy.
- `rifle is semi-automatic`: trigger held 300 ticks from full energy → exactly 1 shot; release and press again after 120 ticks → second shot.
- `rifle press inside the interval does nothing and is not queued`: press at tick 60 after a shot at tick 0 → no shot at tick 120 without a new press.
- `friendly blocks rifle and takes 0`.
- `shield absorbs rifle damage`: hostile medium with active Shield and energy 1.0 → HP unchanged, energy -0.75.
- `firePressed survives a zero-tick frame and is consumed once` (pure input-edge test if `input.js` exposes a testable edge helper; otherwise assert via the game step with two ticks, one shot).

**Done:** all tests pass; `released: false`.

### Increment 4 — Drain lance

**Goal:** continuous beam with allocator funding, damage, disruption and state edges.

**Allowlist:** `public/weapons.js`, `public/combat.js`, `public/resources.js`, `public/loadouts.js`, `public/game.js` (orchestration and practice-target energy if open question 3 is accepted), `tests/arsenal-drain.test.mjs`.

**Tests:**
- `lance on hostile for 1 s deals 8 HP and removes 0.40 energy`: 120 ticks at 20 m. The hostile starts at energy 0.5 and is idle. An identical undrained control actor gives its normal recharge `r`. Expected: hostile HP -8 (± 1e-6), hostile energy `0.5 - 0.40 + r` (± 1e-6), shooter energy -0.12 (lock blocks the shooter's recharge).
- `lance does nothing to a friendly`: friendly HP and energy unchanged; shooter energy unchanged; shooter recharge continues.
- `lance with no target costs nothing and does not block recharge`.
- `lance needs 0.03 to start`: energy 0.0299 → no `beam_started`; 0.03 → starts.
- `starved lance blocks recharge and deals nothing`: shooter at 0 holding a lock for 120 ticks → energy stays 0, target unchanged, state `starved`; release → recharge resumes next tick.
- `partial funding scales both effects`: shooter jets plus lance with energy for half the combined demand → target HP and energy losses are half of the fully funded values.
- `lance stops beyond 35 m and behind cover`: target moves from 34.9 to 35.1 m → `beam_stopped out_of_range`; wall inserted → `lost_target`.
- `shield absorbs lance damage then disruption takes the rest`: hostile with Shield active at energy 0.02 → absorption debits first, disruption takes the remainder to 0, Shield turns off with lockout, one `shield_depleted`.
- `lance cancels the target's medkit`: target medkit active → `medkit_interrupted` on the first lance tick, no heal that tick.
- `lance is firing for medkit and station rules`: shooter cannot start a medkit while locked; station service stops.
- `switching item stops the beam with reason switched`; `target death stops with target_dead and later same-tick lance energy is refunded`.
- `fresh attempt resets drainBeam to idle`.

**Done:** all tests pass; `released: false`.

### Increment 5 — HUD, preset editor, visuals, help text

**Goal:** the four items are visible and usable in the browser.

**Allowlist:** `public/main.js`, `public/world-art.js`, `public/index.html`, `public/styles.css`, `public/input.js` (touch only if a fire-press edge is missing on touch), `public/weapons.js` (set `released: true`; add pure helpers `describeItemStatus` and `editorItemOptions`), `public/game.js` (practice-target energy if accepted), `tests/arsenal-hud.test.mjs`.

**Decisions:**
- Selected-item readout: Blaster `BLASTER · 8%/shot · N shots` where `N = floor(energy/0.08)`; Plasma `PLASMA · ammo/capacity`; Laser rifle `LASER RIFLE · 56 HP` (current preview `round(75*min(E,0.6)/0.6)`) or `LASER RIFLE · needs 20%`; Drain lance `DRAIN LANCE · No target | Draining | Energy empty — release to recharge`.
- When the rifle is selected, the energy bar shows tick marks at 20% and 60%. When the blaster is selected, it shows a mark at 8%.
- Victim warning: `ENERGY DRAINED` text next to the energy gauge while `tick - lastDisruptedTick <= 12`. Use text plus colour, never colour alone.
- Visuals: blaster is a short bright streak; plasma is a slow, larger glowing orb with a soft 4 m flash; rifle is a thin straight beam for 0.25 s from the visual muzzle to `ray_fired.end`; lance is a jittering arc from the visual muzzle to the target while `active`, and a dim flicker while `starved`. Use no cyan or amber, which are reserved for objectives and teams. All visuals come from events and state, never from separate hit logic.
- Preset editor: list released items per slot. On medium/heavy, show the rifle disabled with `Light suit only`. On light with a non-energy pack, show it disabled with `Needs Energy pack`. Do not silently drop an item when the pack changes; show the conflict and block saving the preset.
- Help/menu control grid and the touch hint mention "LMB: fire / hold for beam; rifle fires once per click".

**Tests (`tests/arsenal-hud.test.mjs`, pure helpers only):**
- `describeItemStatus rifle preview is linear and gated`: energy 0.45 → `previewDamage` 56.25, `ready true`; energy 0.1 → `reason 'insufficient_energy'`.
- `describeItemStatus blaster shot count`: energy 0.33 → 4 shots.
- `describeItemStatus lance starved`: state `starved` → `reason 'energy_empty'`.
- `editorItemOptions marks rifle per suit and pack`: medium → rifle `disabled`, reason `item_requires_light`; light+energy → enabled; unreleased items absent.

**Done:** tests pass. A browser check following section 5 (checks 1–7) is recorded in the report with browser and device. The dev server is bound to `0.0.0.0` and the URL is relayed as text; no browser window is auto-opened.

### Increment 6 — Audio cues, export, documentation (after milestone F)

**Goal:** original synthesized cues wired to the new events; standalone export; docs updated.

**Allowlist:** `tools/generate-audio.py`, the weapon audio pack directory and manifest created by milestone F (add new files only, never modify existing WAVs), `public/audio.js`, `public/standalone.html` (regenerated via `npm run export -- public/standalone.html`), `README.md` controls section, `docs/HANDOFF.md`, `docs/AUDIO_SPEC.md` (append a cue table row set), `docs/WEAPONS_AND_COMBAT_SPEC.md` section 13 (one link line to this plan), `tests/audio.test.mjs` (add tests only).

**Cues** (mono 48 kHz PCM16, deterministic generator, no samples): `blaster-fire` (short bright zap), `plasma-fire` (soft low whoomp), `plasma-burst` (wet compact pop), `rifle-fire` (sharp rising crack plus a thin tail), `drain-loop` (buzzing loop, seamless wrap), `drain-start`, `energy-drained-warning` (local two-pulse alert).

| Event | Rule |
|---|---|
| `weapon_fired` blaster/plasma/rifle | One voice per accepted shot; the blaster shares the launcher voice budget (max 3 overlapping) |
| `projectile_detonated` plasma | One positional burst |
| `projectile_impact` blaster | Reuse the existing `impact` cue at gain 0.3 |
| `beam_started` / `beam_stopped` | Start/stop one `drain-loop` per shooter; `drain-start` on start; fade 80 ms on stop; pause/mute/reset/tab-hide stop it with no flourish |
| `energy_disrupted` (local player is target) | `energy-drained-warning` on the first event after 1.0 s without one; never retriggered per tick |
| `shot_rejected insufficient_energy` | Existing quiet denial if F defines one, otherwise none |

**Tests:** `drain loop follows beam edges, not per-tick events` (feed 120 `energy_disrupted` + one start/stop to the pure audio routing → exactly one loop start and one stop); `drained warning retrigger guard` (two onsets 0.5 s apart → one cue; 1.5 s apart → two); generator signal checks for the seven new files pass (no clipping, zero endpoints, loop wrap step below the existing threshold).

**Done:** `npm test` passes; `python3 tools/generate-audio.py --output-dir <scratch>` reproduces the committed hashes; the standalone embeds the new WAVs byte-for-byte; audio acceptance check 8 is recorded.

## 5. Player-facing acceptance checks (browser playtest)

Preparation: open the preset editor (I) and build a light preset `Blaster, Laser rifle, Drain lance` + Energy pack, and a medium preset `Plasma gun, Disc, Chaingun, Repair, Medical` + Shield. Refit at the home station.

1. **Blaster drain:** select Blaster and hold LMB at a practice target. Done: bolts appear at a steady cadence, the target loses HP in 20-point steps, and the energy bar falls. Below 8%, firing stops and a denial text shows. Release: energy recharges.
2. **Blaster vs jets:** at about 30% energy, hold jets and fire together. Done: the jets cut out sooner than with jets alone.
3. **Plasma:** fire at a target 30 m away. Done: a visibly slow orb, a small flash, and target damage. Fire at the ground under your own feet. Done: HP drops, and the speed readout does not jump (no boost).
4. **Rifle:** at full energy, click once on a distant target. Done: a thin beam flashes, the target loses 75 HP, and energy drops to about 40%. Hold the button. Done: no second shot. At 10% energy, click. Done: `needs 20%` text, nothing fires.
5. **Rifle legality:** in the editor, try a medium preset with the Laser rifle. Done: the rifle is disabled with `Light suit only`, and the preset cannot be saved with it.
6. **Drain lance:** hold the lance on a practice target within 35 m. Done: a beam arc, the target loses about 8 HP per second, and your energy falls slowly. Back off past 35 m. Done: the beam disappears at once. Hold it at zero energy. Done: `Energy empty — release to recharge`, and no recharge until release.
7. **Switching and pause:** while beaming, press 1 to switch. Done: the beam stops at once. Beam again and press Esc. Done: the beam and its sound stop, and resuming does not restart them without a new hold.
8. **Audio (increment 6):** each weapon has a distinct fire sound. The lance hum starts and stops with the beam. Ten seconds of blaster fire does not clip or stack.
9. **Station:** empty the plasma ammo, then stand in the bay. Done: it refills to capacity in about 1 s after the 0.35 s delay.

Record browser, device, suit, energy before/after and HP before/after for checks 1, 3, 4 and 6.

## 6. Open product questions

1. **Should any default preset include a new weapon?** Recommended: **no**. Keep the core spec's defaults. The new items are opt-in through the preset editor.
2. **Is "Drain lance" the right name for the ELF role?** Recommended: **yes**. It is plain, says what the weapon does, and carries no source name. Alternatives: "Sapper beam", "Static lance".
3. **Should practice targets get a suit-energy gauge so the lance's energy drain can be seen in solo play?** Recommended: **yes**. Targets get energy 1.0 that recharges at 0.20/s and shows as a small ring. It costs about 60 lines in increments 4–5. Without it, solo players can test the lance's HP damage, but disruption is proven only by tests. If declined, drop the practice-target energy items from increments 4 and 5; no other change.
