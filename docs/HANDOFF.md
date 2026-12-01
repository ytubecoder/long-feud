# Developer handoff

## First assignment

Run the hosted demo (or serve `public/` locally), verify the rendered terrain and controls on a real WebGL 2 device, and tune movement before expanding scope. Read the [demo specification](DEMO_SPEC.md) for acceptance criteria and the [roadmap](ROADMAP.md) for later work.

The current build is solo. Suit choice changes handling; it does not yet implement health, ammunition capacity or equipment balance. Targets do not fight back. The three team roles in the battlefield concept are flexible play styles, not additional armour classes.

## Module boundaries

| Module | Responsibility |
|---|---|
| `public/terrain.js` | Heightfield, exact triangle sampling, normals, mesh data and outpost coordinates |
| `public/physics.js` | Pure player state, walking, jumping, skiing, jet energy, contact and recovery |
| `public/input.js` | Keyboard, pointer lock, drag fallback, touch controls and input edges |
| `public/game.js` | Run state, swept flag proximity, projectiles, targets and elapsed simulation time |
| `public/main.js` | Renderer, camera, interpolation, objects, HUD and visual events |

Use metres, seconds and Y-up. Player position is the feet. Eye height is added only for presentation. Yaw 0 looks along -Z, and yaw -PI/2 looks along +X. Both movement and aim use that convention.

Physics uses 1/120-second ticks with distance subdivisions for fast ground contact. Rendering interpolates positions; it does not control acceleration. Terrain rendering and collision share the same 4 m grid and triangle split over a 1,024 m square. The outposts are at x=-340 and +340, z=0.

## Current tuning values

| Suit | Walk speed | Upward jet acceleration | Lateral jet acceleration | Energy drain / recharge |
|---|---:|---:|---:|---:|
| Light | 11 m/s | 33 m/s² | 14 m/s² | 22 / 21 per second |
| Medium | 9 m/s | 30 m/s² | 11 m/s² | 25 / 20 per second |
| Heavy | 7 m/s | 27 m/s² | 8 m/s² | 29 / 19 per second |

Gravity is 20 m/s² for every suit. A 220 m/s emergency numerical bound is outside the intended route-speed target. These are project tuning choices, not original Tribes measurements.

Skiing reduces traction. Gravity accelerates descent; directional input provides a bounded foot push below walking speed, while the ski button alone adds no propulsion. Jets add acceleration without replacing velocity. Energy recharges only while the jet input is released, including when energy is empty.

Outposts use open pads and holographic markers. These markers are deliberately non-solid. There are no building interiors or solid prop volumes in travel paths. The distant mountain skyline is scenery outside the playable square.

Projectile launch velocity is 125 m/s along aim plus the player's full current velocity. Shots have a 0.24-second cooldown, six-second lifetime and active-count bound. Swept intersections produce hits; decorative projectiles are not paired with an invisible click ray. Target respawn takes 2.2 seconds.

## Invariants worth protecting

- A new jump edge survives render frames with zero simulation ticks and is consumed once on the next tick.
- Ground contact removes inward motion without erasing all tangential momentum.
- The same terrain triangles are used for the visible mesh and contact.
- Pausing clears held input and stops the run clock. Resuming resets the frame timestamp.
- Flag pickup and capture check vertical proximity and swept motion.
- Physics recovery starts a fresh attempt before objective processing; it cannot teleport a carried flag home for a capture.
- Reset clears input, velocity, energy state, score, flag state, projectiles and transient effects.

## Verification already performed

All 18 numerical tests passed after the `public/` migration. They cover shared terrain samples, dissipative flat skiing, downhill acceleration, braking, takeoff for every suit, jet drain/recharge, jumping, air momentum, camera axes, diagonal input, render-cadence invariance, fast contact, invalid-state recovery, objective transitions, high-overflight rejection, swept pickup/return, frozen completion time, reset, projectile hit and expiry.

Independent review additionally exercised long coasting trajectories, target respawn and the recovery-reset integration. The optional single-file export was parsed successfully and checked for embedded runtime/style resources and its dependency licence.

The preview environment's graphics driver reported `GL_VENDOR = Disabled` and `GL_RENDERER = Disabled`. Its explicit WebGL-unavailable message was verified. **3D appearance, pointer-lock gameplay, touch controls, frame rate and movement feel have not received a real-device playtest.**

## First playtest checklist

1. Start, look around, walk, jump and pause/resume without stuck input.
2. Build speed down a slope, preserve a useful line over a crest, then brake deliberately.
3. Complete the outbound and return routes in each suit without terrain snagging or sinking.
4. Observe energy depletion, recharge after release and takeoff for all suits.
5. Fire while moving and confirm visible target impacts.
6. Capture once, verify the frozen time and cleanly restart.
7. Check objective readability and HUD layout on the intended desktop resolution; assess touch separately.
8. Record browser/device, symptoms and changed tuning values rather than claiming broad performance from one machine.

A read-only browser console helper, `longFeudDiagnostics()`, returns the objective phase, position, velocity, energy, suit, hits, elapsed time and renderer counters.
