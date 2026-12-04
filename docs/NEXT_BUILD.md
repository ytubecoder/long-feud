# Next build: Relay Valley, equipment and explosive movement

**Assignment ready for a coding agent — 1 December 2026.** Implement the specifications below against the existing solo browser game. The new artwork, sound baseline and walking correction are included in this handoff; the map transformation, stations and combat systems are specified for the next build.

## Start here

> **Map change pending.** [LEVEL_WORLD_SPEC.md](LEVEL_WORLD_SPEC.md) (branch `level-look`, awaiting approval) enlarges Relay Valley to a 4,096 m terrain with bases at x = ±900, replaces the open service bay with enterable base buildings, and removes the whole-map triangle list from `terrain.js`. Do not hard-code the current x = ±340 positions or bay coordinates in new work.

| Contract | Scope and authority |
|---|---|
| [RELAY_VALLEY_READABILITY_SPEC.md](RELAY_VALLEY_READABILITY_SPEC.md) | Transform the first map toward plates 01 and 06–08: mineral ground, readable slopes, outposts/service bays and relay skyline; owns initial world placement and art gates |
| [STATIONS_AND_LOADOUTS_SPEC.md](STATIONS_AND_LOADOUTS_SPEC.md) | Replace anywhere class switching with saved presets and physical, damageable/repairable refit stations; owns service rules and atomic loadout changes |
| [WEAPONS_AND_COMBAT_SPEC.md](WEAPONS_AND_COMBAT_SPEC.md) | HP, weapons, tools, one equipment pack, Medkit, shared energy, deterministic blast movement and death; owns numeric combat defaults |
| [TRIBES_REFERENCE_RESEARCH.md](TRIBES_REFERENCE_RESEARCH.md) | Primary-source evidence, historical version differences and the boundary between original T1 behavior and Long Feud choices |
| [AUDIO_SPEC.md](AUDIO_SPEC.md) | Implemented eleven-cue baseline, future weapon/station cues and remaining listening checks |
| [HUD_AND_UI_SPEC.md](HUD_AND_UI_SPEC.md) | Presentation, persistent status, event channels, menus and feature gates; does not change gameplay ownership |
| [HANDOFF.md](HANDOFF.md) | Current source boundaries, verified behavior and device limitations |

Read `AGENTS.md` before editing. These contracts supersede the original demo brief wherever it permits instant class changes, omits HP or makes blast impulse optional. Preserve other fixed-step, input, terrain and objective invariants.

## Additional research for later work

The new [map inspiration archive](inspiration-maps/README.md) documents **Broadside, Snowblind, Stonehenge, Dangerous Crossing and Raindance**, with pinned mission data, measured placement diagrams, gameplay analysis and future reconstruction briefs. The user has explicitly deferred building these maps.

Historical values and later map proposals in this archive do not override the current contracts or automatically become milestones A–F below.

[Map items and base systems](map-items/README.md) extends the evidence for inventory/class-change stations, generators, solar panels, defenses, deployables and their damage, repair and interaction models. This is preparation for later equipment milestones; the current station build still uses its explicit simpler rules.

[Weapons and equipment](weapons/README.md) covers the full original arsenal and support items, including hand grenades, mines, beacons and targeting lasers, and audits what the current game/specs already contain. It also records the user's requested Haddaway cue for a future laser finder. Historical values and later expansion proposals do not override this build's chosen slot counts, packs, HP, weapon set or milestones A–F.

## HUD and GUI track

The [four-game interface research](hud-ui/README.md), [HUD/UI contract](HUD_AND_UI_SPEC.md) and [implementation plan](plans/PLAN_HUD_AND_UI.md) are ready for a coding agent. UI-0–UI-3 can start against the current A/B exercise; station, Repair drill, arsenal and later multiplayer views follow real feature dependencies. This parallel presentation track does not change A–F gameplay scope. Coordinate edits to shared input, HUD and audio modules. The mockup is a design review, not an implemented match.

## Required player experience

The player should see the next descent and rise, feel the ground passing beneath them and recognise the outposts as places with a function. Skiing keeps momentum. Releasing ski on the ground gives immediate directional walking or an immediate stop; releasing it in the air leaves momentum intact.

The disc launcher must enable **disc jumps**. Shooting the ground near the player applies a predictable outward impulse and self-damage. A closer blast generally gives more boost and costs more HP. Grenades and heavy mortars use the same explicit blast contract. The player can recover using a Medkit, a teammate's medical tool or a friendly station. Do not implement a free cosmetic boost, a random force or an impulse erased by the walking controller.

Equipment is a physical loadout. Light has **3** held-item slots, Medium **5**, Heavy **4**. The five universal items are disc launcher, chaingun, grenade launcher, repair tool and medical tool. Heavy also has access to mortar. A tool takes one held-item slot. Each suit has intrinsic jets and **one** equipment-pack slot; Medium and Heavy can choose a Shield Pack instead of an Energy Pack. One Medkit is a separate consumable. Initial visible HP is **100 / 150 / 200**, subject to subsequent measured balancing.

The player selects a saved preset in advance and visits a friendly working station to apply it. **T once starts a 0.35-second refit** (F until 4 December 2026); optional automatic refit provides the scripting-style convenience without a mandatory menu. Keys **1–5 select equipped items**, never change armour in the field. Refit preserves the run, flag, position and resources except for explicitly timed service. Destroyed base stations remain repairable. No generator network or team currency is required in this first version.

## Delivery order

| Milestone | Deliverable | Gate before proceeding |
|---|---|---|
| A. Baseline and shared state | Reproducible route/view captures; validated combat/loadout data; one shared energy ledger | Existing checks pass; current versus proposed state is documented |
| B. Disc jumping and HP | HP bar, real disc flight/collision, radial damage, deterministic impulse, self-damage, Medkit and death/reset behavior | A repeatable disc jump demonstrates health-for-distance trade; wall cover and grounded launch tests pass |
| C. Equipment and stations | Slot validation, saved presets, both stations, repair, timed resupply and transactional refit | Anywhere suit reset removed; invalid/interrupted refits are no-ops; flag/time invariants pass |
| D. Full weapon/support set | Chaingun, bouncing grenade, heavy mortar, repair/medical tools and Shield Pack | Arming differs from fuse; correct compatibility, energy contention, blast jumps and feedback |
| E. Environment transformation | Material/light pass, colliding outpost/service kit, remote relay and geology | All three new art references represented in gameplay; open routes, collision and readability gates pass |
| F. Integrated release | Audio event wiring/variants, updated instructions, regenerated standalone and review evidence | Full acceptance run, no stale controls, original assets and verified deployment |

Surface material and lighting work can run alongside B–D using an unchanged trajectory baseline. The map's shared bay transforms must be agreed before C. The service structure's rendering, player collision, projectile collision and LOS must agree before it is presented as usable. No milestone requires networking or AI opponents; the medical tool can be verified using simulation fixtures and a clearly labelled practice target if necessary.

## Definition of done

- Real WebGL 2 captures show the new terrain and outposts from both travel directions and player height. Source measurements alone do not prove visual quality.
- A light disc jump, grenade jump and heavy mortar jump are repeatable; HP falls, impulse has the expected direction, cover blocks it, and recovery works.
- Walking remains direct while ski/air movement keeps momentum. A blast launch transitions out of grounded walking before its velocity can be replaced.
- A station can be damaged, disabled, repaired and used again. A separate labelled Repair drill makes friendly-station repair testable in the solo game without fake opponents or altering a scored run. Refit or preset editing cannot duplicate ammunition, heal instantly, replenish energy, reset the timer or move a carried flag.
- HP and suit energy are separate labelled bars. Shield status uses the existing energy resource, with clear depletion feedback.
- All three class capacities are exactly 3/5/4; heavy-only mortar and medium/heavy-only shield are enforced by simulation validation, not just the menu.
- Accepted shots and state changes produce bounded audio/visual events. Pause, mute, reset and focus loss clean up both input and sound.
- Tests target trajectories, damage/resource arithmetic, state transitions and collision failures. Avoid tests that merely repeat constants without exercising behavior.
- Every generated/runtime asset has a local source, manifest entry where applicable and provenance. The standalone export includes its dependencies and WAV assets.
- Report measured results and remaining device/listening limitations. Do not describe the solo exercise as multiplayer CTF.

## Commit and publication identity

The user forbids commits made with their email address. Both author and committer must be **Long Feud Agent <long-feud-agent@users.noreply.github.com>**. Set both explicitly and inspect the completed commit before pushing. Use an authenticated Git transport capable of pushing that exact commit. Do not fall back to a connector that silently chooses the user's identity. Preserve the current remote history; this task does not authorise another history rewrite.
