# Build plans

Six gameplay/level implementation plans that turn the research in `docs/weapons/`, `docs/map-items/` and `docs/inspiration-maps/` into buildable work. Each plan is split into increments sized for one coding-agent dispatch, with a file allowlist, mandated tests and a definition of done.

A separate [HUD and GUI presentation plan](PLAN_HUD_AND_UI.md) starts against the current A/B exercise and integrates later systems only as their interfaces exist. It includes the [four-game research and review](../hud-ui/README.md) and does not add multiplayer to the current scope.

**Direction.** Long Feud should feel like Starsiege: Tribes 1 without copying it. The plans keep roles and tradeoffs and choose their own names, numbers and layouts. No original-game assets, code or map layouts are used. Tribes-specific names are replaced (see each plan's rename table).

**Authority.** `docs/NEXT_BUILD.md` and its three specs remain the contract for milestones A–F. The six gameplay/level plans retain their existing milestone dependencies and never override them. The HUD/UI track may start at current A/B and follows its own per-feature gates.

**Live state.** This file does not record progress. Run these instead:

```sh
git log --oneline -- public/ tests/     # what has been built
ls public/*.js public/**/*.js            # which modules exist
npm test                                 # current check count
```

## Plans

| Plan | Covers | Increments | Starts after |
|---|---|---|---|
| [HUD and GUI](PLAN_HUD_AND_UI.md) | Current exercise presentation, event/input architecture, then gated stations, arsenal and match/social UI | 11 (UI-0–UI-10, with recurring release gate) | Current A/B; later increments require their actual services |
| [Arsenal expansion](PLAN_ARSENAL_EXPANSION.md) | Blaster, plasma gun, laser rifle, drain lance | 6 | Milestone D |
| [Throwables and targeting](PLAN_THROWABLES_AND_TARGETING.md) | Hand grenade, proximity mine, marker beacon, laser finder, low/high aiming helper | 8 | Milestone D |
| [Packs and recovery](PLAN_PACKS_AND_RECOVERY.md) | Ammo, Veil and seven deploy packs; Med Patch and Supply Crate pickups | 6 (P1–P6) | Milestone D |
| [Base services and power](PLAN_BASE_SERVICES_AND_POWER.md) | Power domains, condition states, Service Post, Claim Pylon, field stations, Command Station, vehicle terminal and pad | 9 (B1–B9) | Milestone F |
| [Sensors, turrets and deployables](PLAN_SENSORS_TURRETS_DEPLOYABLES.md) | Detection, jamming, four turret types, deployment rules, command control, drills | 7 (SD1–SD7) | Milestone F and B1–B3 |
| [Map set](PLAN_MAP_SET.md) | Map format and loader, solid collision, validator, five original maps | 15 (MS-0–MS-14) | Milestone F |

## Build order

The order below belongs to the six gameplay/level plans. The HUD/UI track can run alongside it, with one owner for shared presentation files; use its own dispatch order and recurring release gate.

Dispatch one increment at a time per shared file set. Increments in different rows of the same step touch different modules and can run in parallel.

| Step | Increments | Why here |
|---|---|---|
| 0 | `NEXT_BUILD.md` milestones A–F | Everything below depends on them |
| 1 | Arsenal 1–4 · Packs P1–P2 | Pure simulation additions on the finished weapon and energy code |
| 2 | Throwables 1–6 · Packs P3 | Explosion queue and world objects; Veil needs nothing else |
| 3 | Map MS-0–MS-6 | Golden baseline, map format, solid collision, validator. Later maps and all placed equipment need this |
| 4 | Base B1–B5 · Packs P4–P5 | Power, registry, ownership; the deploy hand-off and pickups |
| 5 | Sensors SD1–SD5 · Base B6–B8 | Devices consume power and condition; field stations and command sessions |
| 6 | Map MS-7–MS-10 | Terrain recipe v2 and maps 1–2. Stop here for a playtest |
| 7 | Map MS-11–MS-14 | Maps 3–5, which need power and interiors |
| 8 | Arsenal 5–6 · Throwables 7–8 · Packs P6 · Base B9 · Sensors SD6–SD7 | Browser presentation, audio and docs. Batch these so only one agent edits the audio pack and HUD at a time |

## Cross-plan notes

Check these before dispatching the increment named.

| Increment | Note |
|---|---|
| Base B1 | Writes the real A–F function and file names to `public/base/seams.js`. Every later plan reads names from there or from the merged code; fill the sensors plan's section 8.3 name table from it before SD1. |
| Sensors SD5 | The base plan expects the sensors side to call `registerCommandHandlers` once at world creation. The sensors plan does not name that call; add it to the SD5 brief. |
| Sensors SD3 | Deployed devices stay `destroyed` until the sensors side calls `unregisterStructure`; `structure_removed` then fires exactly once and the packs plan's counts rely on it. |
| Packs P4 | Deploy packs stay hidden in the preset editor until a deployer registers for that kind. If a sibling plan drops or renames a deployed object, change the matching row in `PACKS`. |
| Map MS-3 | Extends the collision module that milestone E creates. Existing bay collision tests must pass unmodified. |
| Map MS-11 onward | Turrets and sensors on maps 3–5 are inert, labelled sockets until a defended mode is approved. |
| Arsenal 4 | The drain lance needs a visible energy gauge on practice targets to be demonstrable solo. |
| Throwables 8 | The laser-finder song slot stays empty. The site is public, so a commercial recording needs a licence for the recording and the composition. An original placeholder sting ships instead. |

## Decisions for the owner

Product, scope and cost choices raised by the plans, with each plan's recommendation. Everything else was decided in the plans.

| # | Question | Recommendation |
|---|---|---|
| 1 | License the requested song excerpt for the laser finder, or ship the original placeholder sting? | Placeholder, on by default with a toggle |
| 2 | Add hostile defences to the scored flag run ("Defended run")? | Not yet. Ship the drills first, then make it opt-in |
| 3 | Build all five maps before a playtest? | Stop after map 2 and playtest |
| 4 | Accept the working names (Drain lance, Veil Pack, Service Post, Claim Pylon, the five map names) as provisional? | Yes |
| 5 | Show unbuilt maps greyed out in the menu, and offer the Amber start side? | Yes to both |
| 6 | Put the four field pickups (Med Patch, Supply Crate) in the solo flag run? | Yes |
| 7 | Include new weapons in any default preset? | No. Opt-in through the preset editor |
| 8 | Should every suit always carry hand grenades, mines and beacons? | Yes |
| 9 | Keep mines lethal at contact for a full-health Light? | Yes |
| 10 | Veil Pack on Light and Medium only? | Yes |
| 11 | Carryable Field Generator, refillable field stations, team currency? | No to all three |
| 12 | Blockout shapes for new equipment now, commissioned art later? | Yes |
| 13 | Budget for new generated sound cues (about fifteen across the plans)? | Yes |
| 14 | Drain turret, drop-on-death, per-map best times? | Defer all three |
