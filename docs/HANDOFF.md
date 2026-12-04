# Developer handoff

## First assignment

Implement [NEXT_BUILD.md](NEXT_BUILD.md). It links the map transformation, stations/loadouts, weapons/combat and the source-backed Tribes research. These briefs are concrete implementation assignments; they are not claims that the next systems are already playable.

This package implements direct grounded walking, the original eleven-cue audio baseline and its audition page, and adds three Relay Valley paintings to the eight-image fieldbook. The solo exercise now includes milestones A and B, loadouts, the chaingun, grenade launcher, heavy mortar and Shield pack, and the simulation half of milestone C: bay solids, station HP, timed service, the refit transaction, repair and medical tools, and a repair-drill mode. A grounded explosive shot into nearby terrain spends ammunition and health and throws the shooter outward. Keys 1 to 5 select the equipped held item and do not change suit. Menu suit buttons call `queueMenuSuit` and set the next preset only. Enter the valley calls `restartExercise`, which applies that preset as spawn grants. During a repair drill, Restart and R call `startRepairDrill` instead. Return to flag exercise calls `restartExercise` with the selected preset. F requests a refit and I opens the loadout editor. The station prompt is on. Bay art is not implemented. UI-5 presents the repair drill. UI-6 presents the occupied slots, item readiness, the medkit count and the one pack. The first-map environment transformation is not implemented. UI-7 was not started.

For visual work, read [ART_DIRECTION.md](ART_DIRECTION.md), [ART_CATALOG.md](ART_CATALOG.md), [ART_PIPELINE.md](ART_PIPELINE.md) and [RELAY_VALLEY_READABILITY_SPEC.md](RELAY_VALLEY_READABILITY_SPEC.md). The level brief includes measured relief, material scales, lighting comparisons, required outpost/service kit, exact bay coordinates, collision and the relay skyline. It must produce a transformed playable environment, not only a revised menu.

The current build remains solo. Suit choice changes HP, capsule size, blast mass, jet handling, slot count and the equipped ammo pools. Disc, chaingun, grenade and mortar fire. Repair restores a friendly station and medical heals another living friendly actor; neither is bound to a new key. The live sampler raises one refit edge for F and for a completed touch Refit press. Practice targets are 100 HP spheres and do not fight back. Number keys select weapon slots. The battlefield plan's roles remain flexible play styles, not extra classes. Station service was checked with `npm test`, not in a browser.

## HUD and GUI handoff

The [HUD/UI recommendation](HUD_AND_UI_SPEC.md) is supported by [Tribes 1, Vengeance, Rivals and Midair research](hud-ui/README.md), a pinned current-code audit, an event catalog and an interactive documentation preview. Dispatch [UI-0–UI-3, then UI-10](plans/PLAN_HUD_AND_UI.md) for the current solo game; later interfaces are gated on actual stations, arsenal or online services. No runtime HUD changes are included in that research package.

UI-0 adds `public/ui/state.js` and `public/ui/events.js`. They adapt the live exercise and accepted events and do not draw. Repair and Medical report selection, energy funding and the last rejection reason. Station facts are copied read-only and station presentation is off. UI-1 adds `public/ui/hud.js` and replaces the live exercise markup. `main.js` renders that view each frame. The result screen is one Restart control. UI-2 removes `#notice` and routes objective, local-result and refusal rows from the event log. Pickup and capture audio play once from `sound.present`. Station presentation stays off. Names, DOM ids and the not-checked-in-a-browser list are in [IMPLEMENTATION_NOTES.md](hud-ui/IMPLEMENTATION_NOTES.md). UI-2 was not opened in a browser. The standalone page was not regenerated: `esbuild` is not installed in this worktree.

UI-3 adds `public/ui/controller.js` and `public/ui/preferences.js`. Gameplay, menu, dead and result, and the WebGL error own input. Later modes are named and refused. Exclusive transitions clear held movement, fire and jet and request one movement-loop stop. Settings is a dialog reached from the header, with HUD scale 94–100%, text size 85–100%, safe inset 0–12 px, palette, reticle, reduced motion and flash, the existing master volume, and HUD background opacity 0–60% (default 18%). High contrast forces 95% backing and restores the saved slider. UI-3 was not opened in a browser. `esbuild` is still absent, so `public/standalone.html` was not regenerated.

UI-4 adds `public/presets.js` and `public/ui/loadouts.js`. Saved presets use `longFeud.loadouts.v1`. The station prompt and the loadout editor are built. `CAPABILITIES.stations` and `CAPABILITIES.loadoutEditor` are on. The editor is a shipped exclusive mode. It pauses the solo simulation without opening the briefing. A foreman browser review of the first build found seven presentation defects. This revision fixes those defects and was not opened in a browser here. `npm test` passed here: 192 tests, 0 failures. `esbuild` is not installed in this worktree (`import('esbuild')` throws `ERR_MODULE_NOT_FOUND`), so `public/standalone.html` was not regenerated and was not hand-edited. UI-5 presents the repair drill on that HUD. The station line prints whole hit points, with a shorter `online 150` reading on a narrow viewport. The pause menu says Resume drill and Restart drill during a drill, and Return restores Restart exercise. This worktree's `npm test` is 217 tests, 0 failures, `duration_ms` 773.831708. A second layout revision stacks the equipment header and the slots as two flow rows, and stacks suit, speed, HP, energy and the pack sentence as resource rows, each with line-height 1.2. Group height is that row sum. A compact header drops the item name before the row wraps onto the slots. UI-6 presents the occupied slots, readiness, the medkit count and the one pack on that HUD. `public/stations.js`, `public/combat.js`, `public/weapons.js`, `public/loadouts.js`, `public/physics.js` and `public/game.js` were not modified. `esbuild` is still absent, so `public/standalone.html` was not regenerated for UI-5 or UI-6 and was not hand-edited. UI-7 was not started.

## Publication and identity

The package was published from commit [`8d5fafe`](https://github.com/ytubecoder/long-feud/commit/8d5fafe8a5cf60891981c91e37256be3a580cc0d) using authenticated Git. It preserves the remote's existing history and deployment-document corrections. Both author and committer use the separate automation identity. See [deployment evidence](DEPLOYMENT.md) for the successful workflow and hosted checks.

Use **Long Feud Agent <long-feud-agent@users.noreply.github.com>** for both author and committer. Inspect both fields before pushing each commit. Do not rewrite existing history. The available GitHub commit connector cannot set author/committer, so use an authenticated Git transport that preserves the chosen identity. After publication, inspect the workflow for that SHA and verify the hosted art/audio routes before reporting deployment success.

## Module boundaries

| Module | Responsibility |
|---|---|
| `public/terrain.js` | Heightfield, exact triangle sampling, normals, mesh data and outpost coordinates |
| `public/physics.js` | Pure player state, walking, jumping, skiing, jet integration, contact and recovery |
| `public/weapons.js` | Versioned suit, weapon, ammo, shield and medkit config, including the chaingun spread |
| `public/loadouts.js` | Preset validation, equipped slots, ammunition pools and slot selection. Unchanged by UI-4 |
| `public/presets.js` | Saved preset book for `longFeud.loadouts.v1`. Storage is injected. No DOM and no live resources |
| `public/resources.js` | Normalised energy ledger shared by jets, shield upkeep and support tools. No DOM |
| `public/world-layout.js` | Shared bay boxes, service rectangle, terminal face and visit margin for both bases. No renderer |
| `public/collision.js` | AABB capsule resolution, swept projectile hits and segment line-of-sight over those boxes |
| `public/stations.js` | Station HP, eligibility, timed supply, refit transaction, pause, spawn grants and the repair drill |
| `public/combat.js` | Disc, chaingun, grenade and mortar flight, swept collision, one-evaluation blasts, shield absorption, medkit, repair and medical tools, and death |
| `public/input.js` | Keyboard, pointer lock, drag fallback, touch controls and input edges. Mode changes go through `public/ui/controller.js`. T, I and the touch Refit button feed the station sample (F is the mine key) |
| `public/game.js` | Run state, `stepSimulation` tick order, swept flag proximity, staging union and attempt reset |
| `public/main.js` | Renderer, camera, interpolation, projectile meshes, untextured bay boxes and visual events. Each completed tick is ingested by the presentation log, then `public/ui/hud.js` draws the view. Settings, the binding-map hints, the preset book, the loadout editor and the repair-drill menu are wired here. R restarts the drill while `game.mode` is `repair-drill` |
| `public/ui/state.js` | Pure snapshot-to-view-model adapter. No DOM and no gameplay writes. Station rows stay read-only. Station presentation and the loadout editor are enabled. A repair drill replaces the flag objective with the drill label, the live station numbers and one recharge line. A finished flag attempt carries the elapsed clock string and one restart action |
| `public/ui/events.js` | Pure accepted-event translation, stable ids, bounded queues, pause clock and channel lifetimes. No DOM. `repair_drill_complete` is one local result, `Home station online` |
| `public/ui/loadouts.js` | Station-prompt and loadout-editor view models. No DOM. Prompt text comes from `getStationEligibility` and `player.denial` |
| `public/ui/hud.js` | Live exercise HUD, the repair-drill station bar, the station prompt, the loadout editor and the three notification channels. Cached DOM writes. No gameplay writes. Optional scale, text size and safe inset shrink the layout rectangles. The drill layout runs after that tune |
| `public/ui/controller.js` | Input-mode state machine and the binding map used by the hint and the control grid. The editor is shipped. Other later modes are refused |
| `public/ui/preferences.js` | Versioned display and master-volume preferences. Storage failures return defaults. No gameplay writes |
| `public/world-art.js` | Presentation-only palette, sky/lighting, distant industrial scenery and procedural launcher; no simulation or collision authority |
| `public/index.html`, `public/styles.css` | Game briefing, controls, the `#hud` mount, the settings dialog and accessible links to the wider site. The old objective, telemetry and run-stat blocks are gone. UI-4 changes two menu sentences, adds the Loadout button and a hidden touch Refit button, and adds F and I to the no-JS hint and control grid. UI-5 adds `#open-repair-drill` (`Repair drill`) and hidden `#return-exercise` (`Return to flag exercise`) after Loadout. Other `#menu` markup, classes and copy are unchanged |
| `public/lore/index.html`, `public/art/index.html` | Illustrated setting and visual references, usable independently of WebGL |
| `public/art/manifest.json` | Versioned concept-image paths, dimensions, sizes and checksums |
| `public/audio.js` | Gesture-unlocked playback, motion-driven loops, event cues, bounded voices and lifecycle cleanup. `stopLoops()` stops movement loops only; `pause()` still silences every voice |
| `public/audio/v1/`, `public/audio/index.html` | Eleven original WAV assets, manifest and independent audition page |
| `tools/generate-audio.py` | Reproducible original synthesis and signal checks; no runtime dependency |
| `tools/analyze-relay-valley.mjs`, `tools/render-terrain-review.py` | Source-derived terrain/replay measurements and review figure |

Use metres, seconds and Y-up. Player position is the feet. Eye height is added only for presentation. Yaw 0 looks along -Z, and yaw -PI/2 looks along +X. Both movement and aim use that convention.

Physics uses 1/120-second ticks with distance subdivisions for fast ground contact. Rendering interpolates positions; it does not control acceleration. Terrain rendering and collision share the same 4 m grid and triangle split over a 1,024 m square. The outposts are at x=-340 and +340, z=0.

## Current tuning values

| Suit | Walk speed | Upward jet acceleration | Lateral jet acceleration | Pool drain / Energy-pack recharge | HP | Blast mass |
|---|---:|---:|---:|---:|---:|---:|
| Light | 11 m/s | 33 m/s² | 14 m/s² | 0.22 / 0.21 per second | 100 | 1.00 |
| Medium | 9 m/s | 30 m/s² | 11 m/s² | 0.25 / 0.20 per second | 150 | 1.35 |
| Heavy | 7 m/s | 27 m/s² | 8 m/s² | 0.29 / 0.19 per second | 200 | 1.80 |

Energy is one fraction in [0, 1]. The HUD shows `100 * energy`. A full light pool still falls by 22 displayed points per second and recovers 21 while the Energy pack is equipped, the jets are released, the shield is off and the tick absorbed no shield damage. Shield upkeep is 0.06 per second on that same pool. There is no second battery and no shield-HP bar. Intrinsic recharge, used while the Shield pack is equipped and off, is the Energy-pack rate divided by 1.5. Ammunition weapons spend no energy. Gravity is 20 m/s² for every suit and for grenades and mortars. Jump impulses are 8.5 / 7.8 / 7 m/s. A 220 m/s emergency numerical bound is outside the intended route-speed target. These are project tuning choices, not original Tribes measurements.

Grounded ski-off movement sets ground-tangent velocity directly from normalised WASD at the selected suit's walking speed. No input stops ground drift, including on a slope. The same rule applies immediately on ski-off landing. Airborne release preserves momentum; outward jump/jet launches must not be overwritten.

Skiing reduces traction. Gravity accelerates descent; directional input provides a bounded foot push below walking speed, while the ski button alone adds no propulsion. Jets add acceleration without replacing velocity. Energy recharges only while the jet input is released, the shield is off, and no funded repair or medical demand is outstanding, including when energy is empty. A held beam on a still-valid target blocks that recharge. A beam whose target died or was invalid is refunded and does not block it.

Outposts use open pads and holographic markers. These markers are deliberately non-solid. Each base also has a service bay of static boxes from `world-layout.js`: footprint x = base.x ± 6, z = -22…-14, 5.8 m tall, open toward +Z. The lane abs(z) ≤ 10 within 60 m of either base has no solids. Distant mountains and the new industrial skyline are scenery outside the playable square. Visual revisions must preserve this distinction; do not move a skyline support into a route without adding and validating collision.

The disc launches at 65 m/s along the aim, accelerates at 5 m/s² up to 80 m/s, and adds half the shooter's velocity frozen at the shot. The interval is 1.25 s. Every suit carries 15 discs. The collision sphere is 0.12 m. Owner grace is 0.25 s and excludes only the shooter's capsule, not self-blast damage. Lifetime is 6.5 s; expiry and world exit remove the disc with no blast. A hit evaluates one radial blast: 75 HP and 16 m/s at zero light-suit surface distance, zero at and beyond 7.5 m, with impulse divided by blast mass. Terrain between the origin and a target blocks damage and impulse. Practice targets have 100 HP and respawn after 2.2 s. One destruction increments the "Targets destroyed" count.

The chaingun waits 0.30 s, then fires every 0.10 s. Rounds travel at 425 m/s with the full shooter velocity and a repeating 16-sample 1° spread, and they deal 10 HP on impact. Grenades and mortars use gravity 20. A grenade arms at 1.0 s (90 HP, 15 m, 22 m/s) and a mortar at 2.0 s (160 HP, 20 m, 32 m/s). Both bounce before arming, detonate on the first later collision, and detonate at 10 s if still airborne. Self-blasts ignore the shield. Default light ammo is 100 bullets and 10 grenades. Default heavy ammo is 15 grenades and 8 mortars, with no chaingun. Changing held items takes 0.25 s and does not reset the holstered cooldown or the chaingun shot index.

## Invariants worth protecting

- A new jump edge survives render frames with zero simulation ticks and is consumed once on the next tick.
- Ski-held ground contact preserves useful tangential momentum. Ski-off contact enters direct walking/stopping. Outward launches transition airborne before walking can overwrite velocity.
- The same terrain triangles are used for the visible mesh and contact.
- Pausing clears held input and stops the run clock. Resuming resets the frame timestamp.
- Flag pickup and capture check vertical proximity and swept motion.
- Physics recovery starts a fresh attempt before objective processing; it cannot teleport a carried flag home for a capture.
- Reset clears input, velocity, energy, HP, disc ammo, the medkit channel, score, flag state, projectiles and transient effects. Death fails the attempt once, stops the clock and cannot capture on the same tick.
- A blast that drives the ground-normal speed above 0.02 m/s detaches a grounded ski-off player before walking assigns velocity. Ski-off landing still stops or directs on the contact substep.

## Verification already performed

**90 checks pass** with `npm test` (`node --test tests/*.test.mjs`): the previous 65, plus 6 bay-collision, 17 station/service/refit and 2 support-tool tests. The previous combat, loadout, weapon and movement coverage is unchanged. One weapon test was retitled: a repair or medical shot with no target now rejects as `no_target` and still spends nothing. The blast-free movement golden was not edited and passed. New checks cover bay walls and roofs, capsule fit, the open centre lane, projectile and blast occlusion, terminal line of sight, denial reasons, HP/ammo/medkit rates, the 42-tick refit, cancellation, preservation, rejection, absolute HP, automatic mode, wreck hysteresis, same-tick claims, the repair drill, staging departure and a 30/60/144 Hz visit.

**UI-4 check.** `npm test` in this worktree passed 192 tests and 0 failures. A foreman browser review of the first build found seven presentation defects, and this revision fixes them. This revision was not opened in a browser here. Headless Chrome cannot start in this sandbox. `import('esbuild')` throws `ERR_MODULE_NOT_FOUND`. `npm run export` was not run for UI-4.

The station-simulation increment was not opened in a browser. No WebGL view of the bay boxes, pointer lock, or repair-drill screen was observed. The boxes are drawn from the same layout as collision, but that draw was not watched. That increment ran `npm run export -- public/standalone.html` and it failed with `ERR_MODULE_NOT_FOUND` (`Cannot find package 'esbuild'`). `public/standalone.html` was not regenerated and was not hand-edited. The earlier browser notes below predate HP, the disc, these weapons and the station simulation, and were not repeated.

The audio generator reproduced all eleven WAV hashes. Signal checks cover 48 kHz mono PCM16, no clipping, negligible DC, one-shot endpoints and loop wraps; see [AUDIO_QA.json](AUDIO_QA.json). Independent runtime review checked asynchronous pause/load behavior, event discard while paused, mute cleanup and enabling sound without menu autoplay. All eleven WAVs embedded in the standalone match their source bytes, with no relative WAV dependencies.

A Chrome preview loaded and decoded all eleven buffers through the actual audio controller after a gesture. A development-only harness exercised grounded/airborne sound targets, fire/pickup/capture events, pause and mute. At 30 m/s the ski target was present when grounded, zero in the air and the wind remained present; paused movement targets were zero. Native media controls on the audition page played ski and wind loops with no media error, stopped the previous sample when switching and reported stopped playback on request. These observations do not establish subjective listening quality.

Browser checks confirmed all eight paintings at their expected 1,672 × 941 dimensions, new gallery anchors and the Relay Valley reference captions. The updated desktop briefing layout was inspected in a staging-only page with the game script omitted. Earlier art-integration checks also covered site navigation, the battlefield role selector, the native suit disclosure and 390-pixel-wide layouts. Those earlier narrow-layout checks predate the added sound controls; repeat responsive checks on the full new interface during the next device pass.

The preview environment's graphics driver reports `GL_VENDOR = Disabled` and `GL_RENDERER = Disabled`. Its explicit WebGL fallback was verified in the preceding integration. **The new 3D appearance, pointer-lock play, touch controls, performance and movement feel have not received a real-device playtest.** Headphone/speaker review, prolonged loop listening and the complete in-game mix are also outstanding. Development-only preview/harness files are not included in the repository.

The [terrain review](maps/terrain-review.json) is generated from the actual heightfield and controller. The reference light-suit run reaches about 134.6 km/h without jets and the first bowl falls about 38.5 m from the clearing. This establishes existing physical relief/speed, not perceptual success. The map spec's identical-trajectory comparisons and player trials remain required.

## First playtest checklist

1. Start, look around, walk, jump and pause/resume without stuck input.
2. Build speed down a slope, preserve a useful line over a crest, then release ski to walk or stop; repeat a release while airborne to verify momentum remains.
3. Complete the outbound and return routes in each suit without terrain snagging or sinking.
4. Observe energy depletion, recharge after release and takeoff for all suits. Confirm the health and energy bars are separate.
5. Fire the disc while moving. Confirm the visible disc follows the shot, a practice target loses health once, and a shot into the ground near your feet spends health and throws you outward without jump or jet. Select the chaingun, grenade and, on heavy, the mortar. Confirm slot keys do not restart the suit.
6. Use H once while injured and not firing. Confirm it does not overheal. Die to a blast, confirm the attempt fails once, then restart onto the home pad with full health, energy, the default loadout and one medkit. On medium or heavy, toggle the shield with Q and confirm the energy bar is the only shield gauge.
7. Capture once, verify the frozen time and cleanly restart. A death in the same tick as a return must not complete the exercise.
8. Check objective readability against the new sky, mineral ground and occupation lights. Inspect HUD/briefing layout on the intended desktop resolution; assess touch separately. The medkit, weapon-cycle and shield touch buttons are present and unverified.
9. Record browser/device, symptoms and changed tuning values rather than claiming broad performance from one machine.
10. Inspect the skyline from each base, each main travel route and the reachable map edges, including jet flight. Confirm every apparently solid reachable surface agrees with collision and every objective remains identifiable.
11. Check the briefing's site links, concept-art labels, sound controls and WebGL fallback. Verify the standalone export separately after installing esbuild and regenerating it. This branch ran `npm run export -- public/standalone.html` and it failed because `esbuild` is not installed. The committed standalone file was not regenerated. Bay boxes and station colours are in the renderer and were not observed.
12. Listen to contact, wind and actual jets independently and in combination; verify mute/pause/reset, launcher, impact, target and flag cues. Record both headphone and modest-speaker results.

A read-only browser console helper, `longFeudDiagnostics()`, returns the objective phase, position, velocity, energy, HP, disc ammo, the full ammo pools, selected item, slots, shield flag, pack, medkit count, alive flag, suit, hits, elapsed time, mode, `drillComplete`, input mode, each station's HP, operational latch and claimant, renderer counters, audio loading/enabled/volume status and the display preferences.
