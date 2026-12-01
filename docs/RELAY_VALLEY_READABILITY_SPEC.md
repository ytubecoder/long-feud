# Relay Valley: first-map transformation and movement readability

**Status:** Implementation specification, 1 December 2026. The visual changes below remain proposed. The accompanying paintings establish visual targets; source analysis establishes the existing terrain. Neither is a completed visual playtest.

> **Partly superseded.** [LEVEL_WORLD_SPEC.md](LEVEL_WORLD_SPEC.md) replaces this document's frozen map size (§1, RV-06), outpost kit and service-bay coordinates (§7.1, RV-04), remote relay bounds (§7.3) and cost envelope (§9). The surface-scale reasoning, camera rules and perception trials here remain in force.

## 1. Outcome and scope

Make the first map communicate **where the ground falls, where it rises, how close the player is to it, and how quickly it is passing**. A player should read those qualities while looking toward the next crest or objective, without repeatedly consulting the numeric speed indicator.

Retain the [art direction](ART_DIRECTION.md): violet mineral ground, warm peach/lilac atmosphere, pale ceramic infrastructure, graphite service areas and a sparse functioning frontier. Preserve open skiing routes and monumental distant works. Add useful local scale and surface information within that composition.

This is the implementation brief for transforming the current **Cross Relay Valley** exercise toward plates 01 and 06–08. “Cross Relay Valley” is the briefing's instruction; the map and asset collection are named **Relay Valley**. The three new paintings belong to this map, not a separate level.

The delivered level must include mineral surface detail, directional landform lighting, finished open outposts, a recognisable service bay at each outpost, and a coherent remote relay skyline. A texture-only change is an intermediate milestone. Start with the current heightfield, movement constants, capture rules and flag positions as the comparison baseline; structural dressing follows with collision. Route reshaping is a separate decision requiring evidence. Grounded walking and the 11-cue audio baseline are separate workstreams: see [movement rules](DEMO_SPEC.md#7-movement-rules) and [AUDIO_SPEC.md](AUDIO_SPEC.md). Audio implementation and verification status are recorded there; sound must not conceal an unreadable ground surface.

## 2. What the current map actually contains

The following measurements come from [terrain.js](../public/terrain.js), [main.js](../public/main.js), [world-art.js](../public/world-art.js) and the reproducible [terrain review](maps/terrain-review.json). Run `node tools/analyze-relay-valley.mjs` after changing terrain or the sampled movement rules.

![Measured Relay Valley relief, slopes and centreline profile.](maps/relay-valley-relief.png)

| Finding | Consequence for this pass |
|---|---|
| 1,024 m square heightfield; 4 m grid; outposts at x = −340/+340, z = 0, on 55 m clearings | The map already has a substantial traversal and an explicit shared visual/contact surface. |
| Along z = 0, x = −175 is about 16.500 m high; the central crest is about 59.501 m | The first departure drops roughly 38.5 m, then encounters a substantial climb. Flat-looking presentation does not establish flat geometry. |
| Local facet grade is about 31.569° at x = −300 and 14.496° at x = −240 | These are steepest local grades. The eastward travel grades there are approximately −31.529° and −13.862°, respectively. Do not confuse a surface's steepest direction with a particular route's gradient. |
| A 12-second, 120 Hz reference run reaches about 134.555 km/h in light armour | Input is W + ski, yaw −π/2, jets off, with one initial jump. Medium/heavy peaks are about 133.352/132.354 km/h. There is already substantial physical speed to present; this is one scripted run, not a complete movement evaluation. |
| Ground colour varies over approximately 45/52 m wavelengths, with no texture or normal-map detail | Broad changes supply little close ground motion. Near and middle surface scales are missing. |
| Translucent 1.5 m route projections occur about every 31 m; solid scenery is outside the playable area | Existing markers help direction but provide limited continuous local scale. The distant relay cannot carry all speed feedback. |
| Camera uses 80° vertical FOV; suit eye heights are 1.7/1.85/2.05 m | At 16:9 this is about 112.3° horizontally; at 3440×1440 it is about 127°. Record aspect and suit when comparing impressions. |
| Hemisphere intensity 1.7; directional intensity 2.25 at (−650, 650, 360); no shadows | Evaluate light direction and fill together. Intensity values are renderer settings, not measured physical key-to-fill ratios. |

## 3. Use three paintings for three distances

| Reference | Extract for the runtime | Do not infer from the image |
|---|---|---|
| [06 — Reading the Valley](../public/art/images/06-reading-the-valley-v1.png) | Lit ridge shoulders, cooler basins, readable crests, material continuity and the remote relay as orientation | Exact elevations, map boundaries or a replacement heightfield |
| [07 — Reading the Descent](../public/art/images/07-reading-the-descent-v1.png) | Player-height ground detail, depth through overlapping slopes, and a clear next rise | A speed measurement, camera calibration or a requirement for blur |
| [08 — The Last Climb](../public/art/images/08-the-last-climb-v1.png) | Human-scale service details, a legible transition onto the outpost, and ceramic/graphite materials | Approval for raised pads, walls or service bays without a collision/blockout decision |

Keep the measured relief plot beside these references during implementation. A painting can suggest a more dramatic grade or an expanded outpost. Match its material and composition lessons to the actual map first. Follow [ART_PIPELINE.md](ART_PIPELINE.md) for asset provenance and collision responsibilities.

### 3.1 The translation from painting to playable level

| Current presentation | Required transformed presentation | Gameplay purpose |
|---|---|---|
| Broad vertex-colour ground | Violet mineral crust with restrained pale inclusions, darker seams and geological bands at three scales | Nearby optical flow and ground-distance information |
| Similar illumination across much of the terrain | Warm lit shoulders, cooler readable troughs, coherent diagonal light | Distinguish descent, basin and next rise |
| A circular marker and translucent standard | Segmented ceramic apron, graphite service recess, labelled standard and distinct approach | Make the objective feel like an inhabited installation at human scale |
| No local service structure | One open-front maintenance/refit bay north of each apron | Give the station system a visible location and deliberate detour |
| Generic cone mountains and repeated primitives | Layered mineral ridgelines and a small family of engineered relay forms | Establish the paintings' monumental landscape without cluttering travel |
| Uniform first-person launcher shell | Existing ceramic/graphite material vocabulary aligned with the new ground and light | Maintain continuity between the player equipment and environment |

The paintings are composition references, not textures to project over the terrain. Do not use an AI painting as the ground's colour map: its perspective, shadows, baked buildings and scale would conflict with the moving camera. Make dedicated tileable material assets or deterministic procedural fields, record their provenance, and evaluate them under runtime lighting.

## 4. Establish repeatable views and runs first

Save QA poses at home departure, the x ≈ −300 slope, the x ≈ −175 trough, the central crest, one flank route and the enemy approach. Store position, yaw, pitch, suit, FOV, viewport, source commit and lighting parameters. Include reciprocal views because a slope readable in one direction may be ambiguous in the other.

Capture the existing 12-second reference run and a deliberate flank traversal. Reuse the same simulation trajectory when comparing presentation variants; do not compare two loosely similar manual attempts. A development-only replay may consume recorded authoritative poses without feeding anything back into physics. Keep those controls out of the normal player interface.

For each baseline, retain a screenshot, short motion capture, renderer counters and frame-time summary. Record device, browser, resolution and pixel ratio. Use a normal WebGL 2 device. Source audits and a WebGL-unavailable screen cannot complete this gate.

## 5. Surface: give motion something to move across

Create a presentation-only terrain material module, for example `public/terrain-art.js`, used by `main.js`. Keep `terrain.js` free of textures, camera logic and DOM dependencies. Reuse its existing positions and normals.

| Scale | Initial treatment | Implementation constraint |
|---|---|---|
| Fine: 0.2–2 m | Low-contrast mineral crust, scuffs, small pale inclusions and restrained roughness variation | World-anchored texture/detail normal; no displaced rocks or implied ankle-high obstacles |
| Medium: 5–25 m | Irregular deposits, broad erosion streaks and occasional darker exposed mineral patches | Break repetition without arranging every patch into the direction of travel |
| Broad landforms | Existing slope/height colour, supplemented by coherent geological regions | Keep shoulders, troughs and objective approaches distinguishable without a diagnostic colour scale |

Express texture scale in metres, initially sampling world X/Z. Preserve fixed placement as the player moves and on reset. Do not scroll material coordinates with speed. If later cliff dressing needs a different projection, handle it locally rather than stretching the entire surface treatment.

Use mipmaps and distance-dependent detail strength. Inspect oblique views for aliasing; add bounded anisotropic filtering when supported and measured. Fine detail should soften before it becomes sparkle or moiré. Keep enough middle-scale variation visible after the fine layer fades. Normal detail changes shading only and must remain too shallow to suggest collision geometry absent from the heightfield.

Test the first material variant with lighting and FOV unchanged. A second variant can change one scale or its contrast. Avoid simultaneously adding many texture families, decals and colour corrections: the comparison must reveal which treatment helped.

## 6. Lighting: expose the landform

After the surface comparison, test sun elevations around **25°, 32° and 40°** with a diagonal direction across the main valley. These are hypotheses, not approved constants. Lower elevations may reveal shoulders but can also obscure objectives or overstate shallow terrain. Check both travel directions and flank routes.

Compare current fill with modest reductions while holding exposure and tone mapping fixed. Record the directional/hemisphere settings and inspect lit and shaded ground in the resulting image. A numerical light-intensity ratio is not a reliable substitute for that measurement. Seek a readable difference between slope faces while preserving detail in shadow.

The first experiment can remain unshadowed. Add bounded outpost/contact shadows only when they answer a demonstrated depth problem; measure their cost separately. Avoid a huge shadow map covering distant infrastructure. Preserve the cyan home and amber enemy cues against both ground and sky, using labels and shape as additional identification.

## 7. Local infrastructure and the novice route

Use sparse flush features first: maintenance seams, inlaid access plates, drainage traces and worn service markings near clearings. Give repeated elements a consistent human scale. Cluster them around a believable function; let open mineral ground remain open.

Replace or supplement route projections only after observing where new players lose the line. A first route should read as **departure shoulder → broad descent → basin → next crest → objective approach**. Highlight that sequence through geology and practical infrastructure. Preserve route choice around the central ridge. Do not turn the valley into parallel lane rails, a continuous illuminated ribbon or an obstacle slalom.

Raised pads, solid barriers, service shelters and bay entrances suggested by plate 08 need a blockout with dimensions and matching collision before detailed art. The current heightfield represents one ground height at each X/Z position; it cannot alone supply stacked floors or traversable enclosed rooms. The service-bay blockout below is required in this transformation; arbitrary extra rooms are outside this pass.

Only consider reshaping the departure or flank route if material and lighting tests still leave a concrete traversal problem. Change one bounded region, regenerate the relief analysis, rerun the established trajectories and verify visible/contact agreement. Artistic changes must not silently alter skiing performance.

### 7.1 Outpost kit and station placement

Both outposts use the same dimensions and collision kit. Cyan/amber affiliation changes markings, not platform height, service reach or route obstruction. Coordinates below use world metres, with +Y up. Let `b.x` be −340 at home and +340 at enemy; both flags remain at `z = 0`.

| Element | Initial blockout contract | Material and function |
|---|---|---|
| Capture apron | Existing 19 m radius; preserve the current capture centre and radius. Conform surface panels to the shared ground, with only a small rendering offset. | Pale ceramic sectors, 2–4 m panel modules, narrow graphite joins; a level reference against the surrounding slopes |
| Through route | Keep `abs(z) <= 10` free of new solid props within 60 m of either base centre. Keep additional routes around the apron open. | The flag remains a high-speed objective; the bay is an optional stop |
| Service assembly | World X `b.x ± 6`, Z −22 to −14; 12 m wide × 8 m deep, maximum height 5.8 m above local ground. Open front faces +Z. | Ceramic canopy and two outer piers, graphite terminal recess, restrained warm work light |
| Terminal face | `(b.x, heightAt(b.x, -14) + 1.2, -14)`, facing +Z. Main visible/damageable body approximately 1.4 m wide × 0.8 m deep × 2.4 m high, behind the face. | Distinct full-height equipment silhouette; service/condition indicator remains readable without colour alone |
| Service area | Player feet X `b.x ± 2`, Z −13 to −11, within 0.3 m of the local ground; station spec also enforces proximity, speed and LOS. | Flush service markings; no physical clamp or automatic camera turn |
| Approach | Open path from Z −5 toward the service area; mark it on the apron without placing a barrier across the through route. | Two short inlaid service strips and a station symbol; no giant floating instruction panel |
| Human-scale detail | 2.2 m service-door outline on the back panel, 0.25–0.4 m panel joins, a few recessed vents and handles. | Supplies scale without adding idle crowds, furniture or loose collision debris |

Sample `heightAt` at each support rather than assuming every corner lies exactly at 55 m. Small foundation skirts may meet the ground; do not introduce invisible levelling volumes. The bay's centre is inside the existing clearing, but its outer samples still need checking against the triangulated blend. If a flat service floor is necessary, make the smallest explicit shared-heightfield adjustment, regenerate the relief record and record the movement change.

The service rectangle begins 1 m in front of the terminal face, leaving clearance for the Heavy capsule at every marked position. The canopy, terminal and piers are solid. Supply capsule collision against their actual blockout and swept projectile/LOS collision, using the same dimensions. The canopy roof is jet-reachable and therefore must support standing/landing, or its geometry must be redesigned so it cannot be reached. A non-colliding opaque roof is not acceptable. Keep at least 3.5 m vertical and 4 m horizontal clearance through the usable service opening for every suit.

Use one authored station ID and transform per base for rendering, interaction, damage, repair and audio positioning. [STATIONS_AND_LOADOUTS_SPEC.md](STATIONS_AND_LOADOUTS_SPEC.md) owns functionality. Until that system lands, identify the bay as a planned service location in development status; do not show an active refit prompt for a decorative prop. Damage affects the terminal and its indicators; the structural canopy remains static, so destruction does not create a new physics obstacle or remove cover mid-tick.

### 7.2 Terrain regions and scale cues

The first route retains the current broad sequence. The region extents below seed material masks, not new hard boundaries or physics zones:

- **Departure shoulders:** approximately X −320 to −260 and the reciprocal enemy approach. Use pale exposed crests and shallow downhill erosion streaks. Keep the crest edge legible against the next slope; no continuous painted racing line.
- **Lower bowls:** around X −230 to −120 and the corresponding east bowl. Cooler, darker mineral deposits and medium-scale irregular patches provide distance references. Detail contrast stays lower than flags and the aiming reticle.
- **Central rise:** approximately `abs(x) < 100`, strongest near the existing centre ridge. Use broad bands wrapping the actual surface, with a lit shoulder and visible overlap into the farther valley. Preserve flank choice around Z ±100–200.
- **Outpost approaches:** a gradual transition from natural crust into worn ceramic maintenance panels near the 19 m apron. Change roughness and joints, not friction, unless a later gameplay spec explicitly adds surface types.
- **Boundary and exterior:** join the existing heightfield skirt into layered distant ground, with hazier and less saturated ridges behind it. Detail fades by distance; remote peaks should not look like reachable jumps.

Start with no new solid rocks inside the main open routes. Place any later isolated rock outside tested ski lines and give it collision and projectile cover. Markings and shallow seams should remain flush. Geological patterns belong to the world: they must not slide under the camera, align themselves to player velocity, or suggest a false slope direction.

### 7.3 Remote relay and skyline

Develop the existing east-side `Quiet Works` relay into a single recognisable installation. Preserve its long occupied gallery and tapered supports from plate 01; use plates 06–08 for a restrained curved transfer span and taller background supports. One dominant span, two primary support groups and small secondary service volumes should read before surface detail.

Retain the current remote anchor around X = 850. Keep every solid-looking remote component's world bounding box entirely beyond X = 650, at least 138 m outside the playable boundary. If the assembly is rotated, calculate the transformed bounds rather than checking its origin. A possible initial arched-span envelope is 700–1,000 m along Z, 180–300 m above its foundation and under 120 m deep along X; these are blockout ranges, not metric claims extracted from the paintings. Resolve its silhouette from all six QA poses before detailing it.

Replace the repeated cone silhouette with a few irregular ridge groups outside the playable area. Reuse low-detail geometry and vary large massing, rather than adding hundreds of tiny props. Keep warm occupation light sparse and narrow; bright cyan and amber remain objective colours. Distant relay windows need no dynamic lights, interiors, collision or animated population in this pass.

### 7.4 Asset work order and integration boundaries

| Deliverable | Suggested owner | Completion evidence |
|---|---|---|
| Two terrain texture pages or equivalent procedural material | `public/terrain-art.js`, `public/art/materials/relay-valley/` | Metre-based scales, mip/filter settings, seam and oblique-view checks, provenance record |
| Outpost and bay kit | `public/outpost-art.js` plus one shared layout definition | Both base transforms, dimensions, collision overlay, service approach and roof-landing demonstration |
| Static world collision | Pure collision module used by physics, projectiles and interaction | Same boxes/convex shapes used by visible blockout; no thin-wall tunnelling; support normals and LOS agree |
| Remote relay and ridge kit | `public/world-art.js` | World-bounds check and player-height silhouettes from both bases, basin and ridge |
| Material/lighting preset | Named export in presentation modules | Recorded palette/light values and reciprocal views, with no changes to the trajectory baseline |
| Integration record | This spec, art manifest/catalogue and handoff | Before/after captures, measured cost and explicit remaining issues |

Prefer procedural blockout geometry with shared materials for this milestone. A glTF import pipeline is optional only if it demonstrably simplifies a resolved asset; it is not a prerequisite. Concept PNGs remain in the fieldbook and briefing references. Runtime material assets have their own manifest entries with purpose, scale and source; do not relabel a painting as a ready-made texture.

## 8. Camera, walking and audio boundaries

Keep the initial camera stable: no compulsory head bob, shake, roll, automatic downhill pitch or speed-based FOV expansion. Those effects could confound the ground comparison and interfere with aiming. Any later optional effect needs its own comparison and an off setting.

Expose FOV clearly if a setting is added: label **vertical degrees** and show the derived horizontal angle for the current aspect ratio. Keep 80° vertical as the baseline. Test a narrower setting as a separate experiment, particularly at ultrawide aspect; do not claim one FOV is universally correct. Never change FOV during an A/B surface comparison.

Preserve the separate walking correction: grounded non-ski movement follows direct WASD intent, while skiing retains its momentum behaviour. Releasing input while airborne must not acquire an artificial air brake. Presentation must use actual grounded/ski/jet state; do not suggest continuing boot sliding after a grounded walking stop.

Run the visual trials muted, then repeat with the audio baseline in [AUDIO_SPEC.md](AUDIO_SPEC.md). Jet, contact and movement sounds can reinforce state, but they are not evidence that terrain grade is readable. Record audio settings so a louder pass is not mistaken for a successful visual change.

## 9. Proposed cost envelope

Use these as initial implementation caps, then revise with evidence:

- Keep the existing terrain geometry and one terrain draw call. Start with at most two 1,024² RGBA texture pages; uncompressed allocation including full mip chains is approximately 10.7 MiB combined. Record actual formats and resident estimates, not just download bytes.
- Allow at most eight additional draw calls and 10,000 decorative triangles for the initial local-detail experiment. Prefer shared materials, instancing and material-integrated markings. These are proposal budgets, not present measured costs.
- For the complete transformed scene, start with an incremental cap of 24 draw calls and 50,000 triangles over the measured baseline, including both outposts and the revised remote works. Reuse the same kit/materials across both bases. Keep opaque structures opaque; avoid layered full-screen transparency and many individual lights. These replace the smaller experiment cap only at the full-scene gate.
- The remote relay should use a simplified silhouette beyond roughly 1,000 m camera distance; omit small joints beyond 150 m and service handles beyond 40 m. Use stable transitions or hysteresis, and inspect visible popping. These are initial LOD distances, not an excuse to remove the objective silhouette.
- Record draw calls, triangles, texture count, median and 95th-percentile frame time over the same 60-second route after warm-up. Compare at 1920×1080 and, where available, 3440×1440 on the same device and pixel ratio.
- Investigate a repeatable frame-time regression above 10% against that device's baseline before accepting the pass. The existing 60 fps aim remains a target; do not report it achieved without measurement.

## 10. Delivery tasks and gates

| Task | Owner files | Dependency | Evidence to deliver |
|---|---|---|---|
| RV-01 Baseline views and replay | Development QA tools; measured map records | Current source pinned | Reproducible poses/runs, actual device record and baseline captures |
| RV-02 Surface layers | `terrain-art.js`, `main.js`, local texture assets | RV-01 | Same-trajectory A/B capture; texture scale/aliasing and cost results |
| RV-03 Slope lighting | `world-art.js` | RV-02 comparison selected | Paired directions, objective visibility and recorded light settings |
| RV-04 Outpost/service blockout and collision | Shared world layout, collision module, `outpost-art.js`, physics/projectile adapters | RV-01 geometry baseline; station/combat contracts | Both bays at specified transforms, through lane clear, capsule/roof/LOS/projectile checks |
| RV-05 Environment transformation | Outpost/material modules, `world-art.js`, local material assets | RV-02/03/04 | Finished ceramic/service kit, layered geology and revised relay skyline; all three new references visibly represented |
| RV-06 Conditional route reshaping | `terrain.js` only in bounded regions | Demonstrated unresolved traversal/readability issue | Updated relief, contact checks and traversal comparison; omitted if presentation resolves the issue |
| RV-07 Integration | Exporter/output, handoff and asset records | Accepted RV-05 candidate and any RV-06 change | `npm test`, regenerated standalone, asset/link checks and honest device/playtest record |

RV-04 and RV-05 are required parts of the level upgrade. RV-06 is conditional: do not reshape the route merely because a painting has a different ramp. Update the acceptance record at each gate, and mark blocked device checks as outstanding. Stations and combat can be built in parallel against the shared layout, but release their interactions only when the visible structure and collision agree.

## 11. Acceptance protocol

Hide **only the numeric speed display** during perception trials. Retain normal objectives, energy, crosshair and control feedback. Use at least five fresh players for an initial directional decision; this is a practical development sample, not statistical proof.

1. **Grade:** From paired saved views and short approach clips, ask whether the immediate route rises, falls or levels out, then ask where the next crest lies. Use recorded terrain samples as ground truth. Proposed first gate: at least four of five players classify at least four of five tested locations correctly.
2. **Motion:** Compare equal-velocity, identical-trajectory old/new presentation first. Verify telemetry is identical and ask about ground proximity, slope confidence and motion clarity. Separately present randomized slower/faster clips on the same route and FOV; ask which is faster without demanding a km/h estimate. Record the result rather than equating stronger motion sensation with better steering.
3. **Traversal:** Let novices attempt departure, a flank route and standard approach. Note overshooting, missed crests, unintended route bias and objective loss. Improvement in one still image does not pass a failed moving approach.
4. **Visual stability:** Check slow walking, fast skiing and jet flight for near-texture shimmer, repeated patterns, popping, floating decals and misleading apparent obstacles. Inspect both travel directions and all suit eye heights.
5. **Integrity:** Objectives remain identifiable; reachable solid appearance agrees with collision; physics/contact tests pass; pure presentation variants leave recorded trajectories unchanged. Verify pause/resume, grounded walking stops and airborne momentum after integration.
6. **Transformation:** Pair gameplay views with plates 06, 07 and 08. The delivered scene must show the new mineral ground at player height, readable consecutive landforms, the finished outpost/service kit and the coherent relay skyline. A new menu background alone does not satisfy this requirement.
7. **Combat movement:** Once [WEAPONS_AND_COMBAT_SPEC.md](WEAPONS_AND_COMBAT_SPEC.md) lands, demonstrate a disc jump off the apron and terrain, a grenade jump, and a heavy mortar jump near the bay. The blast must not pass through the bay wall or become trapped beneath a decorative floor. A player can recover at the friendly station afterward, while the ski route remains open.

Store the captures, parameters, observations and unresolved issues with the implementation review. Approval requires observed results, not merely completion of the task table.

## 12. Research basis and limits

[Kountouriotis et al. (2016)](https://doi.org/10.1098/rsos.160096), *The need for speed: global optic flow speed influences steering*, manipulated ground flow during virtual steering and found that average flow speed affected steering bias. [Giguere et al. (2024)](https://doi.org/10.1038/s41598-024-78645-3), *Optic flow density modulates corner-cutting in a virtual steering task for younger and older adults*, found that proximal flow conditions changed corner-cutting in their task.

**Project inference:** World-anchored ground detail is a plausible way to strengthen motion information, but more detail does not automatically improve control. These studies do not establish a texture density, camera setting or ideal slope for this game. The controlled comparisons above must determine whether a treatment improves Relay Valley's readability without introducing steering bias or visual discomfort.
