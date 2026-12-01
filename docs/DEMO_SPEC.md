# The Long Feud — Three.js movement demo

Status: implemented prototype contract, revision 4 (walking, audio and next-build handoff) — 1 December 2026.

**Next-build precedence:** [NEXT_BUILD.md](NEXT_BUILD.md) is the current coding-agent assignment. The station/loadout and weapon/combat specifications linked there supersede the prototype's anywhere suit switching and placeholder projectile rules. They add HP, equipment and explosive jumps; those systems are specified, not implemented by this revision. The map transformation is likewise specified separately. This document records the current playable baseline and its continuing movement invariants.

## Coding-agent assignment

Build a playable, desktop-first browser prototype inspired by Starsiege: Tribes 1. The first milestone is a solo movement and flag-return playground. The player must be able to ski across rolling terrain, use rechargeable jump jets, switch between three armour weights, shoot visible projectiles at targets, collect the enemy standard and return it home. Deliver working code, a short README, meaningful simulation checks, and an honest list of limitations.

Use original names, geometry, symbols and sounds. The Long Feud is a provisional setting about spacefaring military tribes and inherited obligations. This demo takes place at Relay Valley, between two remote outposts. The fiction should support the scene with a short briefing; gameplay remains the priority.

## 1. Why Three.js

Three.js is appropriate for a small browser demonstration of terrain, first-person movement and projectile combat. It supplies rendering, scene organisation and 3D math. We implement simulation, collision, input and objectives separately. The official documentation expressly distinguishes Three.js from a complete game engine.

Use pinned Three.js 0.187.0, vendored locally with its MIT licence. For this first build, use readable ES modules and JSDoc, served as static files. A later coding agent can migrate the modules to TypeScript/Vite without changing the simulation interface. Do not add a framework or build pipeline solely for HUD elements.

This is an approximation of Tribes-inspired momentum movement, not a verified recreation of the original engine. Original T1 skiing involved jump/contact dynamics; simply lowering friction is not historically identical. The prototype deliberately uses a tunable contact/sliding model to evaluate the core experience quickly.

## 2. Scope

### Required in the first demo

- One three-dimensional outdoor map with continuous rolling slopes, two recognisable outposts and distant scenery.
- First-person camera, mouse look, desktop keyboard controls, a clear start/pause screen and working resume.
- Walking, jumping, momentum-preserving skiing, directional jump jets and rechargeable energy.
- Light, medium and heavy suit presets with observable handling differences.
- One visible explosive projectile weapon and stationary or predictable moving practice targets.
- One solo flag-return exercise: touch the enemy standard, carry it home, show time and success, then restart cleanly.
- Speed, jet energy, suit, objective and a small orientation aid; crosshair and weapon feedback.
- Reset-to-start, sensible world bounds and recovery from invalid simulation state.
- Clear mobile behaviour: either usable touch controls or an explicit desktop requirement, with a view of the scene. Mobile parity is optional.
- Local execution instructions and an implementation handoff document.

### Subsequent milestones

Networked play, opponents with AI, base power and repairs, deployables, multiple weapons, vehicles, account progression and persistent warfare follow after movement validation. The earlier 8-versus-8 CTF concept remains a larger game target; this demo does not claim to implement it.

## 3. Experience and visual direction

Open directly into a full-screen game view with a compact briefing overlay. Follow the [art direction](ART_DIRECTION.md) and [asset workflow](ART_PIPELINE.md): warm peach or amber atmospheric light, cool lavender mineral slopes, pale ceramic industrial forms, restrained occupation lights and a sparse, functioning frontier. Preserve contrasting cyan/amber objective cues. Keep the terrain readable at speed. Simple original geometry is sufficient, but the world should feel deliberately composed rather than a random noise field.

Start near a crest at the home outpost with the far beacon visible. An obvious downhill path should invite the player to hold ski, gain speed, jet over a rise and reach the opposite side. Include a broad alternative route around a central ridge. Large distant works establish orientation and industrial capacity; keep solid skyline forms beyond the playable area. Preserve open travel surfaces at the outposts. Any later structure brought into reach needs matching collision.

The opening briefing should explain the immediate loop in one sentence: "Cross Relay Valley, recover the enemy standard, and bring it home." Provide the controls beside the Start button. Clearly label the experience as a solo movement prototype. Use the local Relay Valley concept painting in the briefing, identified as concept art, and provide routes to the illustrated lore, art fieldbook and battlefield schematic. Those pages remain usable without WebGL. Hide the briefing artwork during active play so the actual 3D scene stays unobstructed.

Use original procedural geometry and the committed concept images under `public/art/images/`; the original eleven-cue Web Audio baseline is now integrated. All assets and dependencies needed to play must be served with the project, so a failed CDN does not produce a blank screen. The paintings guide the scene's colours, forms and materials. Detailed suit models, vehicles, cavern interiors and massed armies remain subsequent asset work, not features implied by the illustrations.

## 4. Controls

| Input | Action |
| --- | --- |
| Mouse | Look/aim, pitch clamped, no camera roll |
| W A S D | Forward/back/strafe relative to camera yaw |
| Space, held | Ski; a new press while grounded also gives a small jump impulse |
| Right mouse, held; E as alternate | Jump jets |
| Left mouse | Fire |
| 1 / 2 / 3 | Current prototype: switch suit and reset; remove this behavior when implementing station refits |
| R | Reset player and exercise |
| Escape | Release pointer lock and pause |

Pointer lock must begin only from a user gesture. If the browser denies it, show a clear message and permit a drag-to-look fallback where practical. Clear held input on blur, pointer cancellation, pause and visibility changes. Disable browser context menus only on the game surface. Do not leave movement or jets stuck on after the user releases focus.

## 5. Simulation architecture

Use metres, seconds and Y-up throughout. Keep simulation independent of Three.js and the DOM. Use a fixed 1/120-second simulation step and interpolate presentation between previous/current positions. Clamp one animation-frame contribution to 0.1 seconds and bound catch-up work; discard accumulated time while paused. A higher rendering refresh rate must not change acceleration or energy consumption.

Suggested modules:

```text
public/
  index.html
  styles.css
  main.js          # renderer, camera, frame accumulator, presentation
  world-art.js     # palette, sky/lighting, distant industrial scenery and launcher
  audio.js         # gesture-unlocked audio, event cues and motion-driven loops
  audio/           # original WAV assets, manifest and audition page
  input.js         # keyboard, pointer lock / touch and pause
  physics.js       # pure player state and fixed-step controller
  terrain.js       # mesh data, ground sampling, map coordinates
  game.js          # targets, projectiles and objective state
  art/             # concept fieldbook, versioned images and asset manifest
  lore/            # illustrated public setting guide
  vendor/         # pinned Three.js and licence
docs/DEMO_SPEC.md
README.md
tests/physics.test.mjs
package.json
```

Equivalent clean module boundaries are acceptable. Avoid a single opaque script containing rendering, physics and UI. A pure simulation boundary is preparation for later server-side use, not a guarantee that multiplayer will be trivial.

### Interface shared between implementation agents

`terrain.js` exports `WORLD_SIZE`, `HOME`, `ENEMY`, `heightAt(x,z)`, `normalAt(x,z)`, and `getTerrainMeshData()` returning `{positions, normals, indices}` typed arrays. HOME and ENEMY are plain `{x,z}` points. Defaults: a 1,024 m square, home near x=-340 and enemy near x=340, both z=0. Flat outpost clearings must blend smoothly into surrounding slopes.

`physics.js` exports `ARMOURS`, `FIXED_DT`, `createPlayer(armourId='light', spawn=HOME)`, and `stepPlayer(state,input,dt=FIXED_DT)`. State uses plain `{position:{x,y,z}, velocity:{x,y,z}, energy, grounded, armourId}` and optional diagnostics. Position is the player's feet. `stepPlayer` updates that state and returns it. Input uses `{forward, right, yaw, ski, jet, jumpPressed}`; axes range -1..1. Yaw 0 looks toward negative Z; yaw -PI/2 looks toward positive X, matching a Three.js camera. The renderer adds eye height.

Armour keys are `light`, `medium`, `heavy`. Export a readable name and eye height with each preset. Other fields are implementation choices recorded in the README.

## 6. Terrain and collision

Render and collide against the same terrain data. Use a heightfield grid around 4 m spacing and a consistent diagonal split; ground sampling and surface normals should use the corresponding triangle. A smooth mathematical approximation is acceptable only when the visible/contact discrepancy is small and verified.

Sweep or conservatively subdivide player motion at high speed. A player must not pass through a hill because the endpoint lies beyond it. Bound movement substeps by travelled distance as well as time. Remove inward normal velocity on contact. Ski-held landings preserve useful tangential movement. Ski-off landings enter authoritative walking on the same contact substep: held movement sets the requested tangent velocity; no movement input stops it. Preserve outward jumps, jets and future blast launches by transitioning to airborne state before the walking assignment.

The first collision world may be a heightfield with simple solid barriers/boxes. Keep decorations off the ski routes. If an outpost contains visibly solid obstacles in the player's path, implement appropriate collision or alter the geometry to make its path open. Use broad pads rather than stairs; avoid movement snagging on tiny terrain seams.

Keep the player within the playable bounds. A reset must restore a valid spawn, zero velocity, full energy, no carried flag, cleared transient projectiles and no stuck inputs.

## 7. Movement rules

### Walking and jumping

Grounded movement with ski released follows direct directional intent. Project camera-yaw-relative WASD onto the ground tangent, normalise diagonal input, and set velocity to the suit's walking speed (11/9/7 m/s). No movement input stops grounded drift immediately, including on slopes. Turning or reversing grounded walking is immediate; residual ski momentum is intentionally removed when boots engage. Apply the same rule on the contact substep when landing without ski.

Airborne movement continues to preserve momentum. Releasing ski in flight is not an air brake. A jump is an edge-triggered impulse when grounded, not an impulse applied every render frame; outward jump/jet motion must survive contact handling.

Retain a new jump press across a rendering frame that executes no simulation ticks. Consume it exactly once on the next simulation tick; subsequent catch-up ticks must not repeat it.

### Skiing

Holding ski reduces ground traction sharply. Gravity's component along the surface accelerates downhill movement. Preserve momentum across smooth contacts; launch into the air naturally over convex crests. Uphill travel consumes kinetic energy. Releasing ski while grounded enters direct walking/stopping; releasing it in the air leaves momentum intact.

Do not add a magical acceleration boost merely because ski is held. With jets off, flat-ground skiing should maintain or slowly lose existing speed; from rest it should not accelerate indefinitely. Terrain, input, jets and collisions account for changes in motion.

Skiing or airborne high-speed travel cannot reverse instantly by pressing the opposite key. Camera aim and travel direction are independent. The player should be able to look/shoot sideways while continuing along the prior trajectory.

### Jets and energy

Jets add acceleration; never directly replace velocity. Provide strong upward thrust and a limited directional component. Keep direction changes controlled and readable. Energy drains per second while jetting, recharges while released, and clamps to 0..100. At zero energy, thrust stops without erasing momentum. Heavy suits should remain capable of leaving level ground under full jets.

Recharge depends on the jet input being released, including at zero energy. Merely exhausting the battery must not begin automatic recharge/thrust oscillation while the button stays held.

### Armour presets

These values are tuning seeds, not original Tribes measurements. Suggested walk speeds: light 11 m/s, medium 9 m/s, heavy 7 m/s. Use gravity near 20 m/s², jump vertical impulse around 7–9 m/s, and full-jet upward acceleration greater than gravity for every suit. Scale lateral acceleration and jet endurance by suit; light changes direction most readily, heavy least readily. Keep the same gravitational acceleration for every suit. All suits can accumulate substantial downhill speed.

Use no ordinary low top-speed clamp. A generous emergency numerical cap is acceptable only as a clearly documented stability guard outside expected play. Tune the valley and jets for controllable route speeds rather than chasing an arbitrary speed record.

## 8. Projectile and objective rules

Show the projectile travelling through the world. Use a swept segment against targets/terrain between updates to avoid missing an object passed at speed. Give it a finite lifetime, cooldown and maximum active count. Define velocity inheritance explicitly: initial projectile velocity is aim direction times muzzle speed plus the shooter's current velocity. The current implementation supplies impact feedback only, without radial damage or impulse. This is a placeholder projectile, not a completed disc weapon. The next-build combat spec replaces these flight rules and requires disc, grenade and mortar jumps with self-damage, predictable impulse and an HP bar. Do not treat the old optional-impulse scope as permission to omit that requirement.

Provide a few plainly visible practice targets with a hit counter and reset/respawn. Hits should come from actual projectile intersection, not a click ray while a decorative projectile flies elsewhere.

The solo exercise state machine is `ready -> outbound -> carrying -> complete`. Begin timing once the player leaves the home area. Collect the enemy standard at a sensible touch radius; switch the objective marker to home. Return to the home capture radius to finish, freeze the run time, and report success. Re-entering home must not add repeated captures. Reset creates a fresh attempt. Use swept proximity checks for fast crossings where necessary. The flag must be visually absent from its stand while carried.

Pickup and capture volumes include vertical proximity; passing far above the flag does not count. Advance the run timer using simulation time so pausing or switching tabs never penalises a run.

## 9. HUD and accessibility

Show speed with units, jet energy, suit, objective distance, elapsed time, and target hits. A restrained compass or minimap may aid orientation. Keep the actual play area dominant; no surrounding marketing dashboard. Use clear focus styles and labelled native menu controls. Body/control text should generally be 16 px or larger; supporting HUD labels 14 px where practical.

Avoid automatic camera shake and forced FOV changes. Expose sensitivity if useful. Pause cleanly on tab change. Offer a meaningful WebGL-unavailable message instead of a blank canvas, with usable links to the lore and art pages. No account, analytics or persistence is required; a local personal best is optional.

## 10. Acceptance checks

1. A new user can start, move, look, ski, jet and pause/resume from the visible instructions.
2. A descending slope increases speed with jets off; flat skiing does not invent energy; grounded ski release immediately obeys walking input or stops, while airborne release preserves momentum.
3. An airborne player retains horizontal velocity without input and cannot reverse instantly.
4. Jet energy drains/recharges at the same rate under 30, 60 and 144 Hz rendering; it never becomes negative or exceeds maximum.
5. Every suit can take off; differences in acceleration and handling are apparent.
6. Fast downhill and hill-crossing motion does not tunnel through terrain or create NaNs.
7. Rendered terrain and the player's contact height agree closely along representative routes.
8. A visible projectile actually strikes a target and expires; cooldown and active-count limits work.
9. The full flag-return loop completes once, reports a time, and resets cleanly.
10. Pointer-lock exit, browser blur, suit changes and reset clear all held inputs.
11. The page starts without failed module loads or uncaught errors; WebGL failure is explained.
12. Report what was tested automatically, what was inspected in a browser, and what still requires human feel testing. Do not label the demo as multiplayer or original-physics accurate.

Target 60 fps on a recent desktop at a moderate resolution. This is a goal to measure, not an unverified claim. Cap device pixel ratio (about 1.5–2), reuse geometry/materials, and keep particles, targets and projectiles bounded. Performance is secondary to stable movement but should be monitored early.

## 11. Next build after this demo

First complete the bounded local map, station/loadout and combat work in [NEXT_BUILD.md](NEXT_BUILD.md), including health-cost disc jumps. Then introduce two clients and an authoritative server using the same fixed-step simulation inputs. Add client prediction, reconciliation and remote interpolation; test real latency before expanding player count. Then add actual opposing flag carriers, armour/combat balance, base generators and support play. Do not treat the solo flag exercise as completed multiplayer CTF.

## Sources and design provenance

- Three.js official game guide: https://threejs.org/manual/pages/game.html — rendering library versus game systems.
- Three.js official installation: https://threejs.org/manual/pages/installation.html — module setup and pinned dependencies.
- Three.js first-person controls: https://threejs.org/docs/pages/PointerLockControls.html
- Three.js WebGL renderer: https://threejs.org/docs/pages/WebGLRenderer.html
- Original Tribes official lore archive: https://web.archive.org/web/20000815065509/http://www.tribesplayers.com/tribesplayers/universe.html
- Original developers' skiing account: https://www.reddit.com/r/Tribes/comments/1b9bek7/tribes_from_the_beginning_ask_us_anything/
- Community T1 physics reconstruction, useful but not an official engine specification: https://floodyberry.wordpress.com/2008/02/20/tribes-1-physics-part-one-overview/
- Frohnmayer and Gift, The TRIBES Engine Networking Model: https://www.gamedevs.org/uploads/tribes-networking-model.pdf

All map dimensions, controls, tuning values, implementation choices, milestone boundaries and original setting text in this brief are proposals for this project.
