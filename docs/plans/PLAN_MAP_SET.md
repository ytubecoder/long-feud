# Plan: map format, validation toolchain and five original maps

**Status:** implementation plan, 1 December 2026. Executed increment by increment by an external coding agent and reviewed black-box (tests and scope). Every number below is a decision. Where a later playtest changes one, record the change in the map's report, not by silently editing this plan.

**Direction.** Long Feud should feel like Starsiege: Tribes 1 in spirit: open terrain, momentum, bases that are bundles of separate jobs. This plan takes the *layout patterns* from the five dossiers in `docs/inspiration-maps/` and builds five **original** Long Feud maps from them. No map below reuses an inspiration map's name, coordinate data, object layout or terrain. Only the dossier-quoted scale ratios are used (§3). A reader should recognise the idea, not the map.

## 1. Scope, non-goals, dependencies

### Scope

1. A data-driven map definition format, a loader that activates one map per page load, Relay Valley migrated into it with bit-identical terrain and trajectories, map selection and start-side choice in the menu.
2. A minimum static solid-geometry collision system (boxes, sloped slabs, wedges) shared by movement, projectiles, blast LOS and rendering. Interiors are built from it; lifts are not.
3. A pure-JS validation toolchain: static checks, simulated reference runs per suit along authored routes, and a per-map report.
4. Five original maps to blockout level, each with its own fiction, terrain recipe, coordinates, routes, presentation preset and acceptance checklist.

### Non-goals

- Importing anything from `docs/inspiration-maps/data/*.json`, original meshes, textures or heightmaps. No coordinate in this plan derives from those files.
- Lifts or any moving collider. Every vertical connection is a ramp, a jet well or open air (decision in §6).
- Heightfield files (`kind: 'grid'`), a map editor, procedural random terrain, terrain surface types or friction zones.
- Networking, AI, bots, team modes, scoring changes, per-map leaderboards, vehicles.
- Final art. Maps ship as procedural blockouts in the ART_DIRECTION vocabulary. Detailed art follows ART_PIPELINE later.
- Live turrets or sensors in the scored solo exercise. The sensors plan keeps the scored exercise free of defence devices. Maps declare defences as data; solo builds render them as inert, solid, labelled sockets.

### Dependencies

| Needed | From | Used by |
|---|---|---|
| Milestones A–F merged (Relay Valley released: HP, blasts, refit stations, RV-04 bay kit and static box collision, standalone export) | `docs/NEXT_BUILD.md` | All increments. MS-0 captures the golden baseline after F. |
| Capsule sizes Light 0.35/1.80, Medium 0.38/2.00, Heavy 0.42/2.20 m (radius/height) | `WEAPONS_AND_COMBAT_SPEC.md` §2 | Collision, clearances, spawn checks |
| Equipment placement schema `longfeud.equipment.v1`, team labels `home`/`enemy`/`neutral`, yaw convention, `validateLayout`, `LEGACY_STATION_IDS`, `SEAM_PATHS.collision` | `PLAN_BASE_SERVICES_AND_POWER.md` §7, B1–B2 | MS-4 onward (equipment data). MS-11 onward (domains) |
| Generator, Service Post, power domains (`powerModel:'domains'`) | Base-services B1–B4 | Maps 3, 4, 5 |
| Fixed defence kinds `bolt_turret`, `seeker_turret`, `base_pulse_sensor`, and their fixed-device creation | `PLAN_SENSORS_TURRETS_DEPLOYABLES.md` §2, SD2, SD4 | Maps 3–5 declare them. Live only in a future Defended run or team mode |

Ordering with sibling plans: dispatch MS-0 to MS-8 (Map 1 shipped) before base-services B1. Dispatch MS-9 and MS-10 at any time after MS-8. MS-11 waits for B4. MS-12 to MS-14 follow MS-11. Increments that edit the same files never run in parallel with a sibling increment.

## 2. Conventions

- Metres, seconds, radians, Y up. Player position is the feet. Fixed 120 Hz ticks.
- **Yaw** follows HANDOFF and the base-services plan: yaw 0 faces −Z; forward `f = (−sin yaw, 0, −cos yaw)`; right `r = (cos yaw, 0, −sin yaw)`. Local boxes use x = right, y = up, z = forward. To face world direction `(dx, dz)`: `yaw = atan2(−dx, −dz)`. Face +X: −π/2. Face +Z: π. Face −Z: 0. Face −X: π/2.
- **Teams in data:** `home` is the cyan side, `enemy` the amber side. By convention `home` sits at −X.
- **Start side:** the player may start on either side. `activateMap(def, {startSide:'enemy'})` relabels every team field (home↔enemy) at activation. The player's side is therefore always `home` and always cyan at runtime. Station, combat and objective code needs no change.
- **Flag point:** flag home `(x, z)` plus `y = support(x, z) + 2`, where support is the highest standable surface at that column (terrain or solid top). Pickup and capture keep the existing swept 9 m test.
- **Twins:** a map with `symmetry:'point'` uses `(x, z) → (−x, −z)`, yaw `+π`. `'mirrorX'` uses `(x, z) → (−x, z)`, yaw `→ −yaw`. Map files list the home half and call `twinAll(list, symmetry)` from `public/maps/authoring.js`.

## 3. What the patterns teach (ratios, not layouts)

Values in native source units are copied from the dossier text and used only as ratios.

| Pattern (source dossier) | Flag separation ÷ mission width | Flag → service distance ÷ separation | Visible distance ÷ separation | Decision it creates |
|---|---:|---:|---:|---|
| Vertical service stack in a compact fortress (Broadside) | 270 ÷ 1000 = 0.27 | Services stacked; vertical span ≈ 37 units ≈ 0.14; roof equipment ≈ 0.16 | 600 ÷ 270 = 2.2 | Arrival is an intermediate event; entry, service and flag are separate movement problems |
| Forward support in a wide, low-visibility map (Snowblind) | 628 ÷ 950 = 0.66 | Own flag → own forward tower 0.46 and 0.59; forward towers on opposite flanks | 285 ÷ 628 = 0.45 | Stop forward, pass through, or flank; orientation under limited sight |
| Flag and service apart around a central landmark (Stonehenge) | 447 ÷ 600 = 0.75 | ≈ 37 ÷ 447 = 0.083, service toward centre | 290 ÷ 447 = 0.65 | Defending one structure does not defend every function; the landmark hides approaches |
| Linear crossing landmark (Dangerous Crossing) | 387 ÷ 650 ≈ 0.60 | Main service ≈ 7 ÷ 387 = 0.02; rear service ≈ 88 ÷ 387 = 0.23, behind the base | 300 ÷ 387 = 0.78 | Visible direct route versus harder terrain lines; rear refit changes where an attack starts |
| Outdoor cluster of separate functions (Raindance) | 639 ÷ 875 = 0.73 | ≈ 41 ÷ 639 = 0.064 | 450 ÷ 639 = 0.70 | Flag, service and support activity happen in different nearby spaces |
| Relay Valley (current Long Feud) | 680 ÷ 1014 = 0.67 | Terminal 14 ÷ 680 = 0.02 | ≈ 3,950 ÷ 680 = 5.8 | Baseline |

Rules carried into every map: flag separation 0.30–0.75 of playable width; at least three useful routes per direction that differ in exposure or energy, not only length; a fast approach has an equally readable exit; objective beams stay visible through any fog (§4.7); a solid-looking reachable thing always collides.

## 4. Map definition format

### 4.1 Files

| Path | Content |
|---|---|
| `public/maps/<id>.js` | One map. Default export `defineMap({...})`: deep-frozen plain data. May import `public/maps/authoring.js` helpers; may not import renderer, DOM or simulation modules. |
| `public/maps/index.js` | Registry: `MAPS` (ordered array; `relay-valley` first), `getMap(id)`. |
| `public/maps/format.js` | `defineMap`, field constants, shape checks that throw `Error('map <id>: <field path>: <reason>')`. |
| `public/maps/authoring.js` | `twinAll`, `twin`, `routeReverse`. Pure. |
| `public/maps/systems.js` | `IMPLEMENTED`: frozen `Set` of capability strings. Each increment adds the strings it delivers. |
| `public/maps/prefabs.js` | `expandPrefab(instance, ctx) → {solids, placements, clearances, decor}`. |
| `public/terrain-gen.js` | `buildHeightfield(world, terrain) → Float32Array` (pure). |
| `public/base/layouts/<id>.js` | The map's equipment layout in the base-services schema `longfeud.equipment.v1` (`mapId` = map `id`). |

### 4.2 Top-level fields

| Field | Type and rule |
|---|---|
| `formatVersion` | `1` |
| `id` | `/^[a-z0-9-]{3,32}$/`, unique; used in the URL |
| `name` | ≤ 32 characters |
| `fiction` | ≤ 600 characters; shown in the briefing |
| `objectiveLine` | ≤ 80 characters, for example `Recover the amber standard` |
| `status` | `'playable'` (passed human playtest), `'blockout'` (selectable, labelled Blockout), `'hidden'` (tests only) |
| `symmetry` | `'none'`, `'mirrorX'` or `'point'`; the validator checks it |
| `requires` | Sorted array of capability strings. Must equal the derived set (§7, V02). |
| `world` | `{size, gridSpacing: 4, playableHalfExtent}`. `size` is a multiple of 128 in 768–1536. `playableHalfExtent = size/2 − 5`. |
| `terrain` | Recipe, §4.3 |
| `flags` | `{home:{x,z}, enemy:{x,z}}` |
| `spawns` | `{home:[Spawn], enemy:[Spawn]}`; `Spawn = {id, x, z, yaw, level?}`; ≥ 4 per team; `spawns.home[0]` is the solo start and equals the flag home `(x, z)` |
| `equipmentLayout` | ID of a file in `public/base/layouts/` |
| `structures` | `[{id, prefab, team?, x, z, yaw, params?}]`, expanded by `expandPrefab` |
| `solids` | Raw primitives, §4.4 |
| `clearances` | `[{id, kind:'door'|'corridor'|'well'|'underpass', center:{x,y,z}, size:{w,h,d}, yaw}]` (world box) |
| `defences` | `[{id, kind, team, x, z, yaw, anchor, yOffset, y?, powerDomain}]`. Inert in solo (§1). |
| `practiceTargets` | `[{x, z, y?}]`, 3–8 entries; `y` absent means `heightAt + 5` |
| `routeMarkers` | `[{x, z, team}]` non-solid cues (Relay Valley only today) |
| `routes` | §4.6 |
| `qaPoses` | ≥ 6 `{id, x, z, y?, yaw, pitch, suit}`; reciprocal pairs included |
| `presentation` | `{preset, overrides?}`, §4.7 |
| `scenery` | Presentation-only items outside the playable square, §4.8 |

### 4.3 Terrain recipe

`terrain = {base, features:[...], pads:[...], clearings:[...]}`. Evaluation at each grid vertex `(x, z)`: `y = base`; then for each feature in order `y = y + value(feature)` (modifiers replace `y` instead); then each pad, then each clearing, in order. The order and expressions below are normative; they reproduce Relay Valley's floating-point arithmetic exactly. `g(v, r) = exp(−v²/r²)`; `smoothstep` as in today's `terrain.js`.

| Type | Fields | Value | Version |
|---|---|---|---|
| `gaussian` | `amplitude, x, z, rx, rz` (`rz: null` = 1D in x; `rx: null` = 1D in z) | `amplitude * g(px − x, rx) * g(pz − z, rz)`; a null axis contributes the factor `1` without evaluation | v1 |
| `group` | `scale, terms:[feature]` | `scale * (t1 + t2 + …)` summed left to right | v1 |
| `wave` | `amplitude, xf, zf`; each factor `{fn:'sin'|'cos'|'one', period, offset=0, bias=0, gain=1, power=1}` | `amplitude * F(px, xf) * F(pz, zf)`, `F = bias + gain * fn((c + offset)/period) ** power` | v1 |
| `band` | `amplitude, axis:'absX'|'absZ'|'maxAbs', from, to` | `amplitude * smoothstep(from, to, axisValue)` | v1 |
| `ring` | `amplitude, x, z, radius, width` | `amplitude * g(dist − radius, width)` | v2 |
| `ridge` | `amplitude, from:{x,z}, to:{x,z}, width` | `amplitude * g(distToSegment, width)` | v2 |
| `channel` | `depth, points:[{x,z,width}], floorFraction` | `−depth * (1 − smoothstep(f·w/2, w/2, d))`; `d` = distance to the polyline, `w` interpolated along the nearest segment, `f = floorFraction` | v2 |
| `terrace` (modifier) | `step, riser, offset, region:{kind:'circle', x, z, inner, outer} or {kind:'rect', x, z, w, d, blend}` | `q = (y−offset)/step`; `yq = offset + step*(floor(q) + smoothstep(1−riser, 1, q−floor(q)))`; `y = y + (yq − y)*mask` | v2 |
| pad | `{x, z, w, d, yaw, height, blend}` | `m = 1 − smoothstep(0, blend, rectOutsideDistance)`; `y = y*(1−m) + height*m` | v2 |
| clearing | `{x, z, height, inner, outer}` | `b = 1 − smoothstep(inner, outer, dist)`; `y = y*(1−b) + height*b` | v1 |

Relay Valley in this form (normative; MS-1 writes exactly this):

```js
terrain: { base: 14, features: [
  { type:'group', scale:39, terms:[{type:'gaussian', amplitude:1, x:-360, z:0, rx:105, rz:null},
                                   {type:'gaussian', amplitude:1, x:360,  z:0, rx:105, rz:null}] },
  { type:'gaussian', amplitude:44, x:0, z:0, rx:100, rz:102 },
  { type:'group', scale:1, terms:[
    {type:'wave', amplitude:8, xf:{fn:'sin', period:80, offset:80}, zf:{fn:'sin', period:94}},
    {type:'wave', amplitude:5, xf:{fn:'cos', period:48}, zf:{fn:'sin', period:110, bias:0.3, gain:0.7, power:2}}] },
  { type:'band', amplitude:29, axis:'absZ', from:230, to:490 },
  { type:'band', amplitude:37, axis:'maxAbs', from:430, to:512 } ],
  pads: [], clearings: [ {x:-340, z:0, height:55, inner:24, outer:62}, {x:340, z:0, height:55, inner:24, outer:62} ] }
```

Implementation notes that keep arithmetic identical: `px − x` with `x = −360` must be computed as `px − (−360)`, which equals `px + 360` exactly; a 1D gaussian must not multiply by an evaluated `exp(−0)` of an infinite radius; `group` must start from its first term, not from `0`.

### 4.4 Solid primitives

All solids are convex, static and yaw-only. Height references: a number is absolute; `{terrain: o}` is `heightAt(x, z) + o` at the given point; `{terrainMin: o}` is the minimum terrain height over the footprint on a 1 m grid, plus `o`.

| Kind | Fields | Shape |
|---|---|---|
| `box` | `id, x, z, yaw, bottom, size:{w,h,d}, role, material` | Footprint `w` (local x) × `d` (local z); spans `bottom … bottom + h` |
| `slab` | `id, from:{x,z,y}, to:{x,z,y}, width, thickness, role, material` | Top surface is the straight line from `from` to `to` (centre line), constant `width`; bottom parallel, `thickness` below |
| `wedge` | `id, from, to, width, role, material` | Same top as `slab`; bottom flat at `{terrainMin: −0.5}` over its footprint |

`role` ∈ `structure, wall, floor, roof, deck, ramp, span, pier, lintel, cover, mast, parapet`. `material` ∈ `ceramic, graphite, mineral, interior` (presentation only). Limits: every dimension ≥ 0.8 m (slab `thickness` ≥ 0.8); footprint ≤ 200 m per side; ramp or span grade ≤ 35°; ≤ 400 solids per map after prefab expansion.

### 4.5 Prefabs

Expansion is deterministic. Child IDs are `<instanceId>-<part>`. Local coordinates use the §2 frame with the origin on the support surface at the instance `(x, z)`. Prefabs emit solids, clearances and decor only. Equipment always lives in the map's layout file; `localToWorld(instance, {x,y,z})` from `authoring.js` converts a prefab-local slot into a layout transform.

| Prefab | Params (defaults) | Emits |
|---|---|---|
| `relay_mast` | `height 30` | Box 2.4 × height × 2.4, role `mast`, bottom `{terrainMin: −0.5}` |
| `flag_deck` | `deckHeight 10, size 14, ramp:'rear'` | Deck box `size × 1 × size`, top at support + `deckHeight`; four pylons 1.4 × (deckHeight − 1) × 1.4 at local (±5, ±5); one wedge ramp 4 m wide from local `(0, −size/2 − 34)` on terrain to the deck's rear edge at deck top (rear = local −z) |
| `canopy_deck` | `deckHeight 8, size 12, canopyGap 11` | `flag_deck` parts (ramp length 28) plus canopy box 14 × 0.8 × 14 with bottom at deck top + `canopyGap`, on two columns 1 × canopyGap × 1 at local (±5.5, −5.5) |
| `bunker` | `w 18, d 14, h 6, frontDoor:{w:6,h:4.2}, rearDoor:{w:4.5,h:3.8}` | Four walls 1.2 thick, height `h`, with the two door openings centred on local +z and −z faces; roof box, top at `h`, 1.0 thick. Clearances for both doors. No placements (layouts place equipment). |
| `launch_rail` | `length 28, width 6, rise 6.5` | One wedge from local `(0, 0)` to local `(0, length)` rising `rise`; role `ramp` |
| `gallery_block` | none (fixed) | 36 solids, clearances and slots in §9.5 |

**Bay kit.** An outdoor service bay is not a prefab: it is a `refit_station` placement with the type-default collider, which is the RV-04 bay kit. Its transform is the bay-assembly centre on the ground; yaw faces the open front. Relay Valley: `(±340, −18)`, yaw π.

Interior equipment in buildings uses the base-services placement with an explicit collider: `refit_station` gets `collider:{halfExtents:{x:0.7,y:1.2,z:0.4}, offset:{x:0,y:1.2,z:−0.4}}` and `service.volume:{halfWidth:2, front0:1, front1:3}`, origin at the terminal face on the floor.

### 4.6 Routes

`Route = {id, team, name, skill, waypoints:[{x, z, y?, r=12, jet='auto'|'hold'|'off', ski=true, stop=false}], budgetSeconds:{light, medium, heavy}}`. An outbound route starts at `spawns[team][0]` and ends on the opposing flag point. Each team has exactly three outbound routes. Return runs are generated by `routeReverse(route)`: they start at the opposing flag point at rest, carrying the flag, and end on the own flag point. `stop:true` makes the autopilot stand still for 1.0 s inside the waypoint (a service visit). Budgets are design limits for the crude autopilot, not target times for players.

### 4.7 Presentation presets

Presets live in `public/presentation-presets.js` (renderer side). `world-art.js` reads the active preset instead of constants. Visibility below means the distance at which fog leaves 2 % contrast: `1.978 / density`.

| Preset | Fog | Visibility | Sun position (intensity) | Hemisphere sky/ground (intensity) | Terrain palette low / high / rock |
|---|---|---:|---|---|---|
| `relay-dusk` | exp2 0.0005, `#d8b49d` | 3,956 m | (−650, 650, 360) (2.25) | `#eadbda` / `#5f536c` (1.7) | Current `WORLD_ART` values |
| `brine-inversion` | height fog: clear 0.0006 above y 40, dense 0.0085 below y 18, `#cdbdb9` | 3,297 m / 233 m | (−760, 420, 480) (2.1) | `#e6dde0` / `#5c566b` (1.5) | `#7b7488` / `#c2b6bb` / `#655f75` |
| `landing-overcast` | exp2 0.0026, `#b9b0b4` | 761 m | (−300, 700, −500) (1.6) | `#e0dade` / `#5a5466` (2.0) | `#736c80` / `#a99ca6` / `#5f5c70` |
| `weir-noon` | exp2 0.0042, `#cfc0b2` | 471 m | (−400, 900, 300) (2.4) | `#efe2da` / `#62586e` (1.6) | `#7d7186` / `#b8a6ae` / `#6a6478` |
| `gorge-haze` | exp2 0.0034, `#d3b7a2`, plus height layer dense 0.006 below y 4, fading by y 24 | 582 m (floor 330 m) | (−650, 520, 360) (2.25) | `#eadbda` / `#5f536c` (1.6) | Current `WORLD_ART` values |
| `cut-shadow` | exp2 0.0015, `#c9b3a8` | 1,319 m | (500, 380, −640) (2.0) | `#e3dce0` / `#58536a` (1.9) | `#726b80` / `#ada0a9` / `#5c5a6e`; material `interior` adds warm emissive strips |

Height fog is a pure function `heightFogFactor(dist, camY, fragY, p) = 1 − exp(−(dist · density(mid))²)`, `mid = (camY + fragY)/2`, `density(y) = clear + (dense − clear)·(1 − smoothstep(bottom, top, y))`, injected into standard materials with `onBeforeCompile`. **Objective flag, beam, crown, standard and HUD marker materials set `fog:false`.**

### 4.8 Scenery

`scenery` items are `{kind, x, z, yaw, scale}` with `kind` ∈ `quietWorks` (today's relay), `mountainRing` (today's cones), `massing` (`boxes:[{x,y,z,w,h,d}]` local). Every scenery bounding box lies ≥ 120 m outside the playable square. Scenery never collides.

### 4.9 Loader and runtime

| Module | Change |
|---|---|
| `public/terrain.js` | Keeps `heightAt`, `normalAt`, `getTerrainMeshData`. Adds `activateMap(def, {startSide='home'})`. `WORLD_SIZE`, `GRID_SPACING`, `HOME`, `ENEMY` become `export let` live bindings updated by activation. Imports `relay-valley` and activates it at module load, so every existing import keeps working. Exposes `activeMap()`, `playableLimit()`, `flagPoint(team)`, `startSpawn()`. |
| `public/physics.js` | Uses `playableLimit()` per call instead of the load-time `LIMIT`. `createPlayer` default spawn = `startSpawn()`. `recover` uses the same. Ground queries go through the collision module once MS-3 lands. |
| `public/game.js` | Targets from `activeMap().practiceTargets`; `flagPosition` uses `flagPoint`; projectile bound uses `WORLD_SIZE * 0.75`. |
| `public/main.js` | Builds terrain, solids, decor, scenery, markers and preset from the active map; shows `name`, `fiction`, `objectiveLine`. |

Activation is a page-load operation. Changing map or start side writes the URL (`?map=<id>&side=home|enemy`) and reloads the page. This avoids rebuilding a live scene. `longFeudDiagnostics()` adds `map` and `side`.

### 4.10 Map selection UI

The briefing menu gets a **Map** list and a **Start side** toggle (`Cyan side` / `Amber side`). Each entry shows name, status (`Blockout` badge) and one fiction line. A map whose `requires` is not a subset of `IMPLEMENTED` is listed disabled with `Needs: <capability list in words>`. Choice resolution, in `public/map-choice.js`: URL parameter, then `localStorage['longfeud.map']`, then `relay-valley`. Unknown or unavailable IDs fall back to `relay-valley` and show a notice `Map "<id>" is not available — loaded Relay Valley`. Storage failure is silent. The list works by keyboard and touch; the WebGL-unavailable fallback still shows the briefing.

## 5. Invariants every map satisfies

1. Terrain render mesh and terrain contact use the same triangles (the existing barycentric test, run per map).
2. Every solid's render triangles lie on that solid's collision faces. Render geometry is generated only from `solids` by `public/solid-geometry.js`; there is no other path to a solid-looking mesh inside the playable square.
3. Non-solid presentation (beams, markers, holograms, service markings) is transparent or flush (≤ 0.1 m proud) and listed in `decor` or built by objective code.
4. Spawns are safe (V09). Flags are clear and their pickup sphere contains no other standable surface in line of sight (V08).
5. Both directions are playable: three outbound routes per team complete for all three suits within budget, and their reverses complete.
6. All three suit capsules fit every declared clearance; doors ≥ 4.0 m wide × 3.5 m high, wells ≥ 5 × 5 m in plan, underpasses ≥ 3.5 m high.
7. No pinch gaps: under any elevated solid bottom, the gap to the surface below is ≤ 0.3 m or ≥ 2.6 m.
8. A map with no solids produces bit-identical physics to the terrain-only controller.
9. Determinism: no `Math.random`, no wall-clock time in map, collision or validation code.

## 6. Solid geometry collision

### 6.1 Capability needed per map

| Map | Solids | Elevated decks / undersides | Rooms with ceilings | Flag on a solid | Vertical connection |
|---|---|---|---|---|---|
| Relay Valley | RV-04 bay kit (boxes) | Bay roof | No | No | Jets onto roof |
| 1. The Settling Fields | Bay kits, masts (boxes) | No | No | No | Terrain |
| 2. Tender's Landing | Boxes, wedges | Flag deck on pylons | Bunker | Yes | Ramp, jets |
| 3. Dry Weir | Boxes, wedges | Canopy deck, lintels | Bunker | Yes | Ramp, jets |
| 4. Catenary Gorge | Boxes, slabs, wedges | Sagging bridge deck over a gorge | Bunker | No | Terrain, jets |
| 5. The Gallery Cut | 72 boxes, wedges | Floors with holes, balcony | Four-level block | Inside a room (LOS rule) | Ramps, jet well |

**Decision: no lifts.** Every suit can climb a 25 m jet well from rest with energy left (net upward acceleration is 13/10/7 m/s² for Light/Medium/Heavy; Heavy reaches 41 m on a full charge). A moving platform adds a moving support frame, ordering problems with blasts and future network reconciliation, for no route the jets cannot already serve. Jet wells keep vertical travel a skill.

### 6.2 Collision contract (`SEAM_PATHS.collision`; created by milestone E, extended by MS-3)

| Query | Behaviour |
|---|---|
| Broad phase | Uniform 32 m grid over the world; each solid registered in every cell its footprint AABB touches |
| `supportAt(x, z, feetY)` | Highest of terrain and every solid top whose footprint contains the point `(x, z)` and whose top ≤ `feetY + 0.45` (step-up). Returns `{height, normal}`. With zero solids it returns `heightAt`/`normalAt` unchanged. |
| Walls | Vertical cylinder of the suit's radius and height. If it overlaps a footprint and the vertical range `[feet + 0.45, feet + height]` overlaps the solid's range at the closest point, push out horizontally along the shortest separation and remove the inward velocity component. Tangential velocity is kept. |
| Ceilings | If the cylinder's centre is inside a footprint, feet are below the solid bottom and the head is above it: set feet to `bottom − height`, clamp `vy ≤ 0`. |
| Tunnelling | Physics substeps already limit travel to 0.65 m. With radius ≥ 0.35 and thickness ≥ 0.8, overlap is always detected. |
| Order inside `integrate` | Support replaces `heightAt`/`normalAt` at both contact points; wall and ceiling resolution runs after position integration and before the floor clamp. Skiing, walking and blast launch rules are unchanged. |
| `raycast(a, b, radius=0)` | Earliest hit `{t, point, normal, solidId}` against terrain and solids. Solids are clipped as six planes (inflated by `radius` for swept spheres). Used by projectiles, blast LOS, station LOS, flag LOS and the validator. |

## 7. Validation toolchain

Pure Node modules under `tools/maps/`, imported by tests:

- `validate.mjs`: `validateMap(def) → {errors:[{code, id, detail}], warnings, facts}`.
- `autopilot.mjs`: `runRoute(def, route, suit, {reverse}) → {completed, reason, seconds, peakKmh, energyAtGoal, minEnergy, wallContacts, samples}`.
- `report.mjs`: CLI `node tools/maps/report.mjs <id>|--all` writes `docs/maps/<id>/report.json`, prints a table, exits 1 on any error. `package.json` gets `"maps:report": "node tools/maps/report.mjs --all"`.

### 7.1 Static checks

| Code | Check |
|---|---|
| V01 | Shape, unique IDs, every reference resolves (layout, prefab, solid, placement, domain, route) |
| V02 | Declared `requires` equals derived set: `terrain.v1`/`terrain.v2` by feature types; `solids` if any solid; `prefab.<name>` per prefab; `equipment.<type>` per layout type; `power.domains` if `powerModel:'domains'`; `fog.height` if the preset uses it; `flag.solidSupport` if a flag stands on a solid; `defences.inert` if `defences` is non-empty |
| V03 | Flags, spawns, placements, clearances, waypoints and solids lie inside `playableHalfExtent − 10` |
| V04 | Terrain heights finite and within −200…600; report max and 95th-percentile steepest slope |
| V05 | Terrain mesh/contact agreement at 1 in 997 triangles (barycentric, 1e-8) |
| V06 | Solid render vertices lie on a collision face within 1e-6 and inside its bounds |
| V07 | Symmetry: heights equal within 1e-6 on an 8 m grid under the twin map; flags, spawns, solids, placements and routes have twins within 0.01 m and 1e-6 rad |
| V08 | One flag per team; separation 250–900 m and 0.30–0.75 of playable width; no solid within 1.5 m of the flag point; every standable surface point within 9 m of the flag point is the flag's own support or has no clear line to the flag point |
| V09 | Spawns: support within 0.05 m; Heavy cylinder overlaps no solid; slope ≤ 25°; no ceiling within 3.5 m; ≥ 40 m from the enemy flag; same-team spawns ≥ 5 m apart; 2 s idle moves < 0.05 m; 1 s Heavy walk in each of four directions moves ≥ 4 m |
| V10 | Clearances: no solid intersects; minimum sizes per §5 item 6 |
| V11 | Every ramp and span has ≥ 3.5 m headroom at 5 points along its centre line |
| V12 | Solid limits from §4.4 |
| V13 | Ground-anchored `structure`/`wall`/`mast`/`pier` bottoms are at or below terrain over the whole footprint (1 m grid, 0.05 m tolerance) |
| V14 | No pinch gaps (§5 item 7), 1 m grid under every solid with an elevated bottom |
| V15 | Scenery ≥ 120 m outside the playable square |
| V16 | Three outbound routes per team; waypoints not inside solids; budgets present |
| V17 | Equipment layout passes base-services `validateLayout` (when B2 exists) and every service volume passes the contract's capsule and terminal-LOS rules |
| V18 | Practice targets inside bounds; their 3.7 m spheres intersect no solid or terrain |
| V19 | From `spawns[team][0]` eye height, a ray to the top of the opposing beam (flag point + 95 m) is clear |
| V20 | ≥ 6 QA poses including at least two reciprocal pairs |

### 7.2 Reference runs (autopilot)

Reuses the `tools/analyze-relay-valley.mjs` approach: real `createPlayer`/`stepPlayer`/`stepGame` at `FIXED_DT`, scripted inputs, no physics changes.

| Rule | Value |
|---|---|
| Steering | `yaw = atan2(−dx, −dz)` toward the next waypoint; `forward 1`, `right 0`; `ski` from the waypoint; one jump edge on tick 0 |
| Jet `auto` | Jet while energy > 15 and (waypoint `y` above feet by > 1 m, or support within `8 … 8 + speed` m ahead rises above feet + 1.5 m, or grounded below 6 m/s facing an uphill grade > 10°). Stop below 5; resume above 25. |
| Jet `hold` / `off` | Always (while energy > 0) / never |
| Reached | Horizontal distance < `r`, and `|dy| < 10` when `y` is given. The final waypoint is reached by the game's own pickup/capture event. |
| Failure | `timeout` at 1.5 × budget; `stuck` when horizontal progress < 2 m over 4 s; `invalid` on physics recovery |
| Output | Seconds, peak km/h, energy at goal, minimum energy, wall-contact ticks, one sample per second |

### 7.3 Report facts

Per map: size, playable width, flag separation (horizontal and 3D), separation ÷ width, flag elevation difference, flag → each own service placement (horizontal, vertical), spawn → flag and → nearest refit, forward-service distance ÷ separation, every route × suit × direction result, home-versus-enemy time difference per route pair, and V-check results.

## 8. Relay Valley migration

`public/maps/relay-valley.js`: id `relay-valley`, name `Relay Valley`, symmetry `none` (its rollers term is not mirror-symmetric), world 1024 / 507, the §4.3 recipe, flags (−340, 0) and (340, 0), presentation `relay-dusk`, scenery `quietWorks` at x 850 and `mountainRing`, the five current practice targets, the 20 current route markers generated by the same formula as `main.js`, `equipmentLayout:'relay-valley-legacy'` (base-services B2 file; if B2 has not landed, MS-4 creates it in the same schema with the two `LEGACY_STATION_IDS`).

| Spawns (home; enemy mirrored in x, yaw +π) | (−340, 0) yaw −π/2 · (−358, 10) · (−358, −6) · (−322, 12) |
|---|---|

| Route (home outbound) | Waypoints | Skill | Budget L/M/H (s) |
|---|---|---|---|
| Centre line | (−175, 0) → (0, 0) → (175, 0) → flag | Carrying speed over the central crest | 40 / 50 / 65 |
| North flank | (−220, 130) → (0, 180) → (220, 130) → flag | Contour line, lower peak energy use | 55 / 65 / 85 |
| South flank | (−220, −130) → (0, −180) → (220, −130) → flag | Same on the other side; bay-side approach | 55 / 65 / 85 |

QA poses: the six from RELAY_VALLEY_READABILITY_SPEC §4 with reciprocal yaw.

## 9. The five maps

Order is dependency order. Each map's coordinates are listed for the `home` half; `twinAll` creates the other half per `symmetry`.

### 9.1 Map 1 — The Settling Fields (`settling-fields`)

**Fiction.** Two Vey Concord houses share brine terraces under a ninety-year contract that each says the other broke. Brine from the deep wells settles across stepped pans; in the cold the pans breathe a mineral mist that pools in every hollow. Only the tally ridges, where weighing huts record each house's yield, stand in clear air. Whoever holds a tally hut sees the whole field and keeps the numbers.

| Pattern borrowed | What Long Feud changed |
|---|---|
| Wide map, compact bases at the ends, two forward support points on opposite flanks (Snowblind) | Forward points are open service bays on ridge clearings, not towers; both sides identical by point symmetry |
| Low visibility that hides distant ground | **Twist: inversion fog.** Visibility depends on altitude: 233 m in the basins, 3,300 m on ridges and bases. Height is information. |
| Forward tower ≈ 0.46–0.59 of separation from its flag | Forward bay 0.50 of separation from its flag; forward bays 0.45 of separation apart |
| Steep, sharply changing relief | Engineered terraces: flat shelves and short risers that give launch lips and readable steps through the fog |

**Size.** World 1280; playable half 635. Flags (−390, 0) and (390, 0): separation 780 m = 0.61 of width. Symmetry `point`.

**Terrain recipe (home half; twins by `twinAll`).** Base 26. `gaussian` 44 at (−420, 0), rx 190, rz 300 · `gaussian` −22 at (0, 0), rx 230, rz 190 (self-twin, listed once) · `ridge` 64 from (−230, −175) to (110, −175), width 55 · `wave` 4, `cos(x/70)·cos(z/88)` (self-twin) · `terrace` step 7, riser 0.3, offset 0, region circle at (−390, 0) inner 220 outer 280 · `band` 48 `maxAbs` 520 → 640 (self-twin). Clearings: (−390, 0) height 74, 24/64; (−40, −170) height 88, 18/44.

**Acceptance bands (tuning knobs: amplitudes ±25 %, terrace riser 0.2–0.4).** Basin floor at (0, 0): 4–16 m. Forward clearing exactly 88 m. Along z = 0 between x −330 and −120: ≥ 3 risers with grade 8–35° and shelves < 6°. Steepest slope on route R1's polyline ≤ 38°.

| Placement (home) | Position | Yaw | Notes |
|---|---|---:|---|
| `sf-home-bay` (`refit_station`, bay kit; layout) | (−390, −18) | π | RV-identical relation to its flag |
| `sf-home-forward-bay` (`refit_station`, bay kit; layout) | (−40, −170) | π | 389 m from own flag; open front toward the centre line |
| `sf-home-mast` (`relay_mast`, height 30) | (−54, −172) | 0 | Top ≈ 118 m, above the fog: the landmark |

Equipment layout `settling-fields`: `powerModel:'legacy'`, four `refit_station` placements. Spawns home: (−390, 0) yaw −π/2, (−405, 12), (−405, −6), (−372, 12). Targets: (−260, 30), (−140, −60), (0, 20), (150, 60), (280, −30). Scenery: `quietWorks` restyled as evaporation towers at (0, −900); `mountainRing`. Preset `brine-inversion`.

| Route (home outbound) | Waypoints | Skill rewarded | Budget L/M/H |
|---|---|---|---|
| R1 Basin line | (−250, 10) → (−120, 0) → (0, 0) → (150, 0) → (300, 0) → flag | Trusting terrace rhythm through fog; speed retention | 45 / 55 / 70 |
| R2 Tally ridge | (−260, −90) → (−40, −158, stop) → (120, −175) → (280, −90) → flag | Energy to reach high ground; using the forward bay; reading the field from above | 60 / 75 / 95 |
| R3 North contour | (−280, 160) → (−60, 300) → (120, 280) → (300, 130) → flag | Long contour skiing past the enemy forward bay, low exposure | 60 / 75 / 95 |

**Systems needed:** A–F, MS-1 to MS-7. `requires: ['equipment.refit_station','fog.height','prefab.relay_mast','solids','terrain.v2']`.

**Solo value:** route choice by altitude and the forward refit. **Multiplayer value:** holding a tally ridge gives sight over the fogged basin.

### 9.2 Map 2 — Tender's Landing (`tenders-landing`)

**Fiction.** A graded landing ground where convoy tenders set down once a season. The Lantern Covenant marshals its evacuees on the west terrace; a Cairn house claims the east terrace by the wrecks its grandparents salvaged there. Each terrace keeps a standard mast, a service bunker and a cargo launch rail that throws freight sledges down to the pan. The convoy arrives in nineteen days, and whoever holds the terraces decides who boards.

| Pattern borrowed | What Long Feud changed |
|---|---|
| Exposed flag structure beside a low service building, ≈ 0.064 of separation apart (Raindance) | Flag deck 10 m up on pylons; bunker 43 m away = 0.056 of separation |
| A third nearby function (vehicle site) in the cluster | **Twist: the third function is a launch rail.** It throws your own attackers toward the enemy, and it also throws an enemy carrier escaping your base. Defenders must decide whether to guard it. |
| Central bridge over a gulch | No bridge. The centre is a shallow landing pan crossed by three long skid-scar channels that keep speed. |
| Rain and grey-green palette | Overcast slate light over violet mineral ground |

**Size.** World 1152; playable half 571. Flags (−380, −30) and (380, 30): separation 762 m = 0.67 of width. Symmetry `point`.

**Terrain recipe.** Base 8. `gaussian` 36 at (−400, −20), rx 160, rz 240 · `gaussian` −14 at (0, 0), rx 280, rz 340 (self) · `channel` depth 3.5, floorFraction 0.5, points (−300, −140, w 18) → (0, −110, w 22) → (300, −80, w 18) · `channel` depth 2.5, floorFraction 0.5, (−240, −10, w 16) → (240, 10, w 16) (self) · `wave` 3, `cos(x/64)·cos(z/80)` (self) · `band` 42 `maxAbs` 470 → 576 (self). Pad (−345, −55) 26 × 22, yaw 0, height 46, blend 14. Clearing (−380, −30) height 46, 30/70.

**Acceptance bands (knobs: amplitudes ±25 %).** Pan centre 0–8 m. Each skid channel's floor 2–4 m below its banks along its whole length. Launch rail end ≥ 6 m above the terrain directly below it; rail grade 8–18°.

| Structure (home) | Prefab / kind | Position | Yaw | Notes |
|---|---|---|---:|---|
| `tl-home-deck` | `flag_deck` (deckHeight 10, size 14, ramp rear) | (−380, −30) | −π/2 | Flag point 12 m above the clearing; ramp rises toward +X from x −421 |
| `tl-home-bunker` | `bunker` (w 18, d 14, h 6) | (−345, −55) | 2.191 | Front door faces the deck |
| `tl-home-rail` | `launch_rail` (28, 6, 6.5) | from (−318, 25) toward +X | −π/2 | On the terrace lip above the pan |

Equipment layout `tenders-landing`, legacy: `tl-home-refit` interior `refit_station` at bunker local (0, 0, −4.8), facing local +z (the front door). Spawns home: (−380, −30) on the deck, yaw −π/2; (−352, −30); (−330, −70); (−360, −85). Targets: (−250, −120), (−120, 60), (0, 0), (130, −110), (270, 90). Scenery: `massing` parked convoy tender (boxes 160 × 40 × 60 total) at (0, 760). Preset `landing-overcast`.

| Route | Waypoints | Skill rewarded | Budget L/M/H |
|---|---|---|---|
| R1 Rail launch | (−322, 25) → (−285, 25, jet off) → (0, 40) → (300, 30) → flag | Launch timing and in-air jet use | 40 / 50 / 65 |
| R2 South skid scar | (−300, −140) → (0, −110) → (300, −80) → (330, −20) → flag | Holding a line in a channel at speed | 45 / 55 / 70 |
| R3 Deck dive | (−250, −20, y 90, hold) → (200, 60, y 90) → (380, 30, y 56) → flag | Altitude-for-speed trade; hitting a raised pickup from above | 50 / 60 / 80 |

**Systems needed:** Map 1's set plus MS-9 (flag on solid support, flag LOS, `flag_deck`, `bunker`, `launch_rail`). No power.

**Solo value:** raised pickup and the rail line. **Multiplayer value:** the rail serves both teams; flag and bunker need separate defenders.

### 9.3 Map 3 — Dry Weir (`dry-weir`)

**Fiction.** The Cairn Houses drained this reservoir to recover the settlement under it. Its round overflow weir still stands in the empty bed, notched by four spillways, and both households bury their dead along its crest. Assembly arbiters ruled that no standard may share a roof with weapons, so each side keeps its standard on a canopied platform within sight of its graves and its workshop apart.

| Pattern borrowed | What Long Feud changed |
|---|---|
| Flag structure and service building separate, service toward the centre, ≈ 0.083 of separation (Stonehenge) | Same ratio (0.083), with an in-fiction reason |
| Large central landmark that blocks sight between bases | **Twist: the landmark is terrain you ski through.** A ring weir with four notches: enter a notch, carve the inner bowl wall to change direction at speed, leave by another notch. |
| Elevated pickups on the monument; forward defences both on one side of the flag line | Lintels over the two north notches are reachable overlooks; inert defence sockets both on the south side (mirror symmetry keeps this one-sided) |
| Covered flag position | Canopy 11 m above the deck: open on four sides, and too high to grab from |

**Size.** World 768; playable half 379. Flags (−280, 0) and (280, 0): separation 560 m = 0.74 of width. Symmetry `mirrorX`.

**Terrain recipe.** Base 30. `gaussian` 18 at (−290, 0), rx 90, rz 140 · `ring` 36 at (0, 0), radius 85, width 16 (self) · `gaussian` −30 at (0, 0), rx 55, rz 55 (self) · four `channel` notches, depth 30, floorFraction 0.5, width 26, along the diagonals from radius 60 to radius 110: (−42, −42) → (−78, −78) and (−42, 42) → (−78, 78) (mirror twins give the east pair) · `wave` 3, `cos(x/50)·cos(z/60)` (self) · `band` 40 `maxAbs` 300 → 384 (self). Clearing (−280, 0) height 46, 20/50. Pad (−238, 20) 30 × 24, yaw 0, height 44, blend 10.

**Acceptance bands (knobs: ring amplitude 30–42, notch depth 24–34).** Ring crest between notches 60–72 m. Bowl floor at (0, 0) ≤ 12 m. Notch floors 30–42 m. Ground at radius 130: 28–40 m. Inner bowl wall grade 15–35° on the carve line.

| Structure (home) | Kind | Position | Yaw | Notes |
|---|---|---|---:|---|
| `dw-home-canopy` | `canopy_deck` (8, 12, 11) | (−280, 0) | −π/2 | Flag point 10 m above ground; canopy roof 9.8 m above the flag point |
| `dw-home-works` | `bunker` (w 22, d 16, h 6) | (−238, 20) | 1.126 | 46.5 m from the flag; front faces the canopy |
| `dw-nw-lintel` | box 34 × 3 × 6 | over the NW notch at radius 85, bottom = notch floor + 16 | −π/4 | On two piers 4 × 16 × 6 at the notch shoulders; east twin `dw-ne-lintel` yaw π/4 |
| `dw-home-mount-pad` | box 8 × 1.5 × 8, `{terrainMin: −0.5}` | (−95, −120) | 0 | Carries the inert `bolt_turret` socket |

Equipment layout `dry-weir`, `powerModel:'domains'`: `dw-home-gen` (`generator`) at works local (6, 0, −4); `dw-home-refit` (interior `refit_station`) at local (−4, 0, −6.0) facing local +z; `dw-home-post` (`service_post`) at local (6, 0, 4) facing local −z; domain `dw-home-grid` sources `[dw-home-gen]`, consumers `[dw-home-refit, dw-home-post]`. Defences: `dw-home-bolt` `bolt_turret` on the mount pad, domain `dw-home-grid`. Spawns home: (−280, 0) on the deck; (−262, 22); (−250, −20); (−300, 30). Targets: (−150, 60), (−60, −60, y 40), (0, 0), (60, 60, y 40), (150, −60). Scenery: `massing` dam wall 900 × 80 × 30 at (0, 640). Preset `weir-noon`.

| Route | Waypoints | Skill rewarded | Budget L/M/H |
|---|---|---|---|
| R1 Bowl carve | (−78, −78) → (−30, −10) → (60, 60) → (78, 78) → (200, 40) → flag | Carving the bowl wall to turn without losing speed | 35 / 45 / 60 |
| R2 South flank | (−180, −140) → (0, −190) → (180, −140) → flag | Using terrain cover past the defence sockets | 40 / 50 / 65 |
| R3 Crest and lintels | (−85, 0, hold) → (−60, 60, y lintel top) → (0, 85) → (60, 60, y lintel top) → (200, 30) → flag | Landing on narrow high ground; height for time | 45 / 55 / 75 |

**Systems needed:** Map 2's set plus base-services B1–B4 (`power.domains`, `equipment.generator`, `equipment.service_post`), `prefab.canopy_deck`, `defences.inert`, `terrain.v2` ring.

**Solo value:** the bowl as a speed tool; separate refit trip. **Multiplayer value:** generator raid versus flag raid; sockets go live in a Defended run.

### 9.4 Map 4 — Catenary Gorge (`catenary-gorge`)

**Fiction.** A slurry aqueduct crosses this gorge on one span hung from a single central pier: the Sere Assembly voted to build it and the Vey Concord paid for it. Neither will let the other re-tension the cables, so the deck sags a little lower every year. Each bank keeps its standard in sight of the span and its workshop on the bluff behind.

| Pattern borrowed | What Long Feud changed |
|---|---|
| Compact bases across a deep cut with an obvious bridge (Dangerous Crossing) | Bridge is one straight span on a central pier, no bend |
| Flat elevated crossing, exposed | **Twist: the deck sags 19 m.** Ski down into the middle and carry the speed up the far side. The bridge is a speed line, not a level walkway. No railings, so blasts can push a runner off. |
| Main service at the flag (≈ 0.02) plus rear service ≈ 0.23 behind the base | Bay 14 m from the flag (0.023); rear bunker 133 m behind on a 26 m higher bluff (0.22): refit there and start the attack with a descent |
| Haze shorter than the separation (0.78) | Haze 582 m (0.97 of separation) plus a denser mist layer in the gorge floor |

**Size.** World 1024; playable half 507. Flags (−300, 0) and (300, 0): separation 600 m = 0.59 of width. Symmetry `point`.

**Terrain recipe.** Base 60. `gaussian` 24 at (−330, 0), rx 200, rz 380 · `channel` depth 66, floorFraction 0.4, points (0, −520, w 170) → (−6, −180, w 100) → (0, 0, w 140) → (6, 180, w 100) → (0, 520, w 170) (self) · `gaussian` 26 at (−425, 45), rx 70, rz 70 · `wave` 4, `cos(x/60)·cos(z/75)` (self) · `band` 36 `maxAbs` 420 → 512 (self). Clearings: (−300, 0) height 74, 22/56; (−425, 45) height 100, 16/40. Pad (−78, 0) 14 × 16, yaw 0, height 66, blend 10.

**Acceptance bands (knobs: channel depth 60–72, widths ±10 %).** Gorge floor at (0, ±150): −6 to +6 m. Lip at (±70, 0): 62–68 m. Gorge width at z ±180 between 60 m contour points: 90–110 m.

| Solid (home half) | Kind | Geometry |
|---|---|---|
| `cg-span-outer-home` | slab, width 10, thickness 1.2 | from (−72, 0, y 66) to (−36, 0, y 54): 18.4° |
| `cg-span-inner-home` | slab, width 10, thickness 1.2 | from (−36, 0, y 54) to (−3, 0, y 47): 12.0° |
| `cg-pier` | box 6 (x) × 10 (z), bottom `{terrainMin: −0.5}`, top 47 (self) | Flat 6 m low point of the deck |
| `cg-abutment-home` | wedge, width 10 | from (−72, 0, y 64.8) to (−60, 0, y 60.8): fills the space under the span start so V14 passes |

| Structure (home) | Kind | Position | Yaw |
|---|---|---|---:|
| `cg-home-bay-refit` | `refit_station`, bay kit (layout) | (−300, −18) | π |
| `cg-home-rear` | `bunker` (w 16, d 12, h 6) | (−425, 45) | −π/2 |

Equipment layout `catenary-gorge`, domains: `cg-home-gen` (`generator`) beside the rear bunker at (−440, 62); domain `cg-home-grid` consumers `[cg-home-bay-refit, cg-home-rear-refit]`; `cg-home-rear-refit` is an interior `refit_station` at rear-bunker local (0, 0, −4.0) facing local +z. Defences: `bolt_turret` at (−84, −12), `base_pulse_sensor` at (−440, 30), domain `cg-home-grid`. Spawns home: (−300, 0) yaw −π/2; (−318, 12); (−282, 14); (−415, 30). Targets: (−150, 40), (0, 0, y 52), (−200, −150), (150, −40), (200, 150). Scenery: `massing` aqueduct continuation (piers and trough) from x −640 to −900 and twin. Preset `gorge-haze`.

| Route | Waypoints | Skill rewarded | Budget L/M/H |
|---|---|---|---|
| R1 Sag line | (−150, 0) → (−72, 0, y 66) → (0, 0, y 47) → (72, 0, y 66) → flag | Carrying speed through the sag on a 10 m deck | 35 / 45 / 60 |
| R2 Gorge floor | (−120, −150) → (−20, −150) → (20, −150) → (120, −150, auto) → flag | Energy budget for the climb out | 50 / 65 / 90 |
| R3 Bluff and hop | (−425, 45, stop) → (−200, 160) → (−55, 180, y 70, hold) → (55, 180) → (200, 120) → flag | Rear refit, then judging a 100 m jet hop | 60 / 75 / 100 |

**Systems needed:** Map 3's set; slabs already exist from MS-3. Height-fog layer reused.

**Solo value:** the sag line versus the floor climb. **Multiplayer value:** knocking runners off an exposed deck; rear refit changes attack start points.

### 9.5 Map 5 — The Gallery Cut (`gallery-cut`)

**Fiction.** An abandoned quarry trench where two Cairn households reoccupied the stacked gallery blocks the miners left at either end. Each household keeps its standard in the lowest gallery, where the miners kept the payroll, with workshops and power above it. The benches the miners cut into the trench walls are the only way around.

| Pattern borrowed | What Long Feud changed |
|---|---|
| Two compact fortresses close together, services at several heights, roof equipment, several entrances (Broadside) | Separation 292 m = 0.33 of width |
| Flag mid-stack, reached through upper or lower entrances; lifts | **Twist: inverted stack.** The flag is on the lowest level, opening straight onto the trench floor. Services, power and defences are above it. Attackers choose a fast ground entry under the whole enemy facade, or the roof and a jet well down. No lifts. |
| Floating pads as staged approaches | Terrain benches (terraces) on the trench walls are the staged landings |
| Bases suspended over terrain | Blocks stand free in the trench ends with a 23 m rear alley |

**Size.** World 896; playable half 443. Flags (−146, 0) and (146, 0): separation 292 m. Symmetry `point`.

**Terrain recipe.** Base 92. `channel` depth 72, floorFraction 0.35, points (−150, 0, w 260) → (150, 0, w 260) (self) — floor 20 m, rounded end walls · `terrace` step 18, riser 0.5, offset 20, region rect (0, 0) w 600 d 300 blend 12 (self) · `gaussian` −22 at (−300, 220), r 90 and at (−300, −220), r 90 (twins give the east pair) · `wave` 3, `cos(x/55)·cos(z/70)` (self) · `band` 36 `maxAbs` 350 → 448 (self). Pad (−152, 0) 48 × 44, yaw 0, height 20, blend 8.

**Acceptance bands (knob: riser 0.4–0.6).** Floor 20 ± 1 m within |z| ≤ 40. Shelves at 38, 56 and 74 m (± 1.5 m), each ≥ 8 m wide, on both trench walls. Rear alley ≥ 20 m between block back wall and the start of the end wall.

**`gallery_block` (local frame, origin on the pad, front = local +z).** Footprint 36 (x) × 40 (z). Levels: L0 = pad (y 0), L1 floor top 8.0, L2 floor top 16.0, roof top 24.8. Walls 1.2 thick, 0 → 24.8 high.

| Part | Solids (local; boxes unless stated) |
|---|---|
| Front wall z 19.4…20.6 | x −18…−4 full height; x 4…18 full height; x −4…4 y 5.5…16; x −4…4 y 20…24.8. Openings: L0 door 8 × 5.5, L2 door 8 × 4 |
| Back wall z −20.6…−19.4 | x −18…−2.5 full; x 2.5…18 full; x −2.5…2.5 y 4.2…24.8. Opening: L0 rear door 5 × 4.2 |
| Right wall x 17.4…18.6 | z −20…4 full; z 10…20 full; z 4…10 y 0…8; z 4…10 y 12.5…24.8. Opening: L1 balcony door 6 × 4.5 |
| Left wall x −18.6…−17.4 | Full |
| L1 floor (y 7.2…8.0) | Interior x −17.4…17.4, z −19.4…19.4 minus jet well (x −3…3, z −13…−7) and ramp A opening (x 12…16, z −18…2): 7 boxes |
| L2 floor (y 15.2…16.0) | Same rectangle minus jet well and ramp B opening (x −16…−12, z −18…2): 7 boxes |
| Roof (y 24.0…24.8) | Same rectangle minus jet well: 4 boxes. Parapets 1.0 high on back, left and right wall tops |
| Ramp A (wedge) | Centre x 14, width 4, from (z 2, y 0) to (z −18, y 8): 21.8° |
| Ramp B (wedge, bottom on L1) | Centre x −14, width 4, from (z −18, y 8) to (z 2, y 16) |
| Balcony | x 18.6…26.6, z 3…11, y 7.2…8.0 |

Clearances: both L0 doors, L1 balcony door, L2 front door, jet well column (x −3…3, z −13…−7, y 0…25.8). Slots: flag (0, 0, 6); interior `refit_station` L1 at (8, 8, −18.4); `service_post` L2 at (−8, 16, −18.6); `generator` L2 at (10, 16, −17); `bolt_turret` roof at (−10, 24.8, −14); `base_pulse_sensor` roof at (12, 24.8, −15). Spawns: L0 (0, 0, 6) (solo start, the flag), L0 (−10, 0, 10), L1 (−6, 8, 10), L2 (8, 16, 8), roof (8, 24.8, 8).

Placement: `gc-home-block` at (−152, 0), yaw −π/2 (front faces +X; local +x is world +Z). World flag (−146, 0); front face x −132; back face x −172; jet well centre (−162, 0). Equipment layout `gallery-cut`, domains: `gc-home-grid` sources `[gc-home-gen]`, consumers `[gc-home-refit, gc-home-post]`; defences on the same domain. Targets: (−90, 0), (0, 0, y 30), (0, −88, y 61), (90, 0), (0, 88, y 61). Scenery: `massing` mining gantries at (±720, 0). Preset `cut-shadow`.

| Route | Waypoints | Skill rewarded | Budget L/M/H |
|---|---|---|---|
| R1 Floor rush | (−128, 0) → (0, 0) → (128, 0) → flag | Entering an 8 m door at speed, fast in and fast out | 25 / 30 / 40 |
| R2 Bench line | (−180, 0) → (−185, −40, y 38) → (−150, −85, y 56) → (0, −88, y 56) → (120, −85, y 56) → (152, 0, y 44.8) → (162, 0, y 22, jet off) → flag | Vertical navigation; controlled jet-well descent | 55 / 70 / 90 |
| R3 Plateau loop | (−162, 0, y 46, hold) → (−200, 120, y 92) → (−300, 220) → (0, 250, y 92) → (260, 100) → (145, −22, y 28) → (162, 0, y 22, jet off) → flag | Long loop for a flank; balcony entry | 70 / 85 / 110 |

**Systems needed:** Map 4's set plus MS-13 (`prefab.gallery_block`, interior checks).

**Solo value:** interior navigation and the inverted escape. **Multiplayer value:** defenders spread over four levels; roof and generator pressure creates entry windows.

## 10. Delivery increments

Every increment: one coding-agent dispatch; verify with `npm test` (zero failures; every pre-existing test passes unmodified unless the increment says otherwise). Never touch, in any increment: `docs/inspiration-maps/**`, `public/art/**`, `public/audio/**`, `ARMOURS` values and movement constants in `public/physics.js`, sibling plan modules other than those named, any `docs/plans/*` file. Never use `Math.random` or wall-clock time in simulation, map or tool code. Regenerate `public/standalone.html` with `npm run export -- public/standalone.html` in every increment that changes `public/` runtime files.

| ID | Increment | Size | Depends on |
|---|---|---:|---|
| MS-0 | Relay Valley golden baseline | ≈ 150 | F |
| MS-1 | Map format, terrain recipe v1, activation, Relay Valley migration | ≈ 650 | MS-0 |
| MS-2 | Presentation presets, map selection UI, start side | ≈ 500 | MS-1 |
| MS-3 | Solid collision core in movement | ≈ 650 | MS-1 |
| MS-4 | Solid render geometry, projectiles/LOS, prefabs v1, bay migration | ≈ 600 | MS-3 |
| MS-5 | Static validator and report | ≈ 650 | MS-4 |
| MS-6 | Autopilot reference runs, Relay Valley routes | ≈ 450 | MS-5 |
| MS-7 | Terrain recipe v2 and height fog | ≈ 450 | MS-2, MS-6 |
| MS-8 | Map 1 The Settling Fields blockout | ≈ 400 | MS-7 |
| MS-9 | Solids v2: flag on solids, flag LOS, deck/bunker/rail prefabs | ≈ 500 | MS-8 |
| MS-10 | Map 2 Tender's Landing blockout | ≈ 450 | MS-9 |
| MS-11 | Map 3 Dry Weir blockout, inert defence sockets | ≈ 600 | MS-10, base-services B4 |
| MS-12 | Map 4 Catenary Gorge blockout | ≈ 500 | MS-11 |
| MS-13 | `gallery_block` prefab and interior checks | ≈ 550 | MS-12 |
| MS-14 | Map 5 The Gallery Cut blockout | ≈ 500 | MS-13 |

### MS-0 — Relay Valley golden baseline

**Goal:** freeze today's exact terrain and trajectories before any code changes. **Allowlist:** `tools/maps/capture-golden.mjs`, `tests/fixtures/relay-valley-golden.json`, `tests/relay-valley-golden.test.mjs`. Run the tool against unmodified code; commit the fixture in this increment only.

**Tests:**
- `golden: heightfield bytes` — SHA-256 of `getTerrainMeshData()` positions, normals and indices buffers equals the fixture.
- `golden: sampled heights and normals` — `heightAt`/`normalAt` at a 9 × 9 grid over ±500 m plus the seven review views are strictly equal to the fixture.
- `golden: reference runs` — run A (W + ski, yaw −π/2, one jump, 12 s) and run B (yaw `−π/2 + 0.6 sin(t)`, jet 1 s on / 1 s off, ski toggled every 3 s, jumps at 0 s and 6 s, 12 s) for each suit: position, velocity, energy and grounded every 60 ticks strictly equal.
- `golden: objective facts` — `HOME`, `ENEMY`, both `flagPosition` results, the five target positions, and the x reached after 20 s running into the +X boundary (507) strictly equal.

**Done when:** tests pass; the diff contains only the three new files.

### MS-1 — Map format, recipe v1, activation, Relay Valley migration

**Goal:** Relay Valley is defined by data; nothing measurable changes. **Allowlist:** `public/maps/format.js`, `public/maps/authoring.js`, `public/maps/index.js`, `public/maps/systems.js`, `public/maps/relay-valley.js`, `public/terrain-gen.js`, `public/terrain.js`, `public/physics.js` (bounds and default spawn only), `public/game.js` (targets, flags, bound only), `tests/map-format.test.mjs`, `tests/fixtures/maps/*.js`, `public/standalone.html`.

**Tests:**
- `golden: *` (MS-0) pass with `tests/fixtures/relay-valley-golden.json` byte-unchanged.
- `recipe: each v1 feature matches its formula` — single-feature recipes for `gaussian` (2D and 1D), `group`, `wave`, `band`, and a clearing equal a hand-written formula at 5 points within 1e-12.
- `format: defineMap rejects malformed maps` — missing `id`, size 1000, two home flags, unknown feature type, spawn list of 3: each throws and the message contains the field path.
- `activation: a fixture map replaces terrain, bounds and flags` — 256 m fixture (base 5, one gaussian): `heightAt(0,0)` equals the formula; `createPlayer` clamps to 123; `HOME` equals its home flag. Re-activating `relay-valley` restores the golden sample heights exactly.
- `activation: enemy start side relabels teams` — Relay Valley with `startSide:'enemy'`: `HOME` = (340, 0), `ENEMY` = (−340, 0), `createPlayer` starts at (340, 0).
- `registry: relay-valley first, ids unique`.

**Done when:** all 29+ existing tests and the new ones pass; `node tools/analyze-relay-valley.mjs` writes a `docs/maps/terrain-review.json` identical to the committed file (do not commit a change). **Do not touch:** `main.js`, `world-art.js`, stations, combat.

### MS-2 — Presentation presets, map selection UI, start side

**Goal:** the player picks a map and side in the menu; Relay Valley looks exactly as before. **Allowlist:** `public/presentation-presets.js`, `public/map-choice.js`, `public/world-art.js`, `public/main.js`, `public/index.html`, `public/styles.css`, `public/maps/relay-valley.js` (presentation and scenery fields), `tests/map-choice.test.mjs`, `public/standalone.html`.

**Tests:**
- `choice: URL beats storage beats default`.
- `choice: unknown or unavailable map falls back with a reason` — returns `{id:'relay-valley', notice}`; a fixture map requiring `'not-built'` is unavailable.
- `presets: relay-dusk equals the previous constants` — fog density 0.0005 and colour, hemisphere colours and 1.7, sun position (−650, 650, 360) and 2.25, palette fields equal the old `WORLD_ART`.
- `presets: every registered map names an existing preset`.

**Manual check (report it):** menu lists Relay Valley; switching side to Amber reloads with the player at x +340 under cyan markings; WebGL-off fallback still shows the briefing. **Done when:** tests pass and the manual check is recorded with browser and device.

### MS-3 — Solid collision core in movement

**Goal:** players stand on, slide along and are stopped by boxes, slabs and wedges. **Allowlist:** the module at `SEAM_PATHS.collision` (or E's collision module), `public/physics.js` (support/wall/ceiling calls only), `public/maps/format.js` (solid schema), `public/terrain.js` (register active solids), `tests/solids.test.mjs`, `tests/fixtures/maps/solids-*.js`, `public/standalone.html`.

**Tests:**
- `solids: land and stand on a box` — drop from 10 m onto an 8 × 1 × 8 box: after 2 s feet are within 1e-6 of top + skin, `grounded` true.
- `solids: slab skiing matches terrain of equal grade` — speed after 3 s on a 12° slab within 2 % of a fixture heightfield plane at 12°.
- `solids: no tunnelling at 120 m/s` — a 1.0 m wall stops the player for all suits; inward velocity ≤ 0 afterwards.
- `solids: wall slide keeps tangential speed` — 45° skiing impact keeps ≥ 95 % of the tangential component.
- `solids: ceiling stops a jet climb` — head never exceeds a slab bottom 4 m up; `vy ≤ 0` on contact.
- `solids: step-up 0.4 m passes, 0.6 m blocks`.
- `solids: doorway fits every suit` — a 4.0 × 3.5 m opening passes all suits; a 0.8 m gap blocks Heavy.
- `solids: yawed footprint` — a box at yaw π/6 collides on its rotated faces, not its axis-aligned bounds.
- `solids: walking stays direct on a deck` — ski-off on a box stops within one tick with no drift.
- `solids: blast launch leaves a deck` — milestone B impulse on a grounded player standing on a box makes it airborne before walking runs.
- `golden: *` pass (Relay Valley with no registered solids is bit-identical).

**Done when:** tests pass; existing RV-04 bay collision tests pass unmodified. **Do not touch:** rendering, game rules.

### MS-4 — Solid rendering, projectiles/LOS, prefabs v1, bay migration

**Goal:** solids render from the same data; projectiles and LOS hit them; Relay Valley's bays come from map data. **Allowlist:** `public/solid-geometry.js`, `public/maps/prefabs.js` (`relay_mast`), `public/maps/relay-valley.js`, `public/base/layouts/relay-valley-legacy.js` (create only if absent), the collision module (`raycast`), `public/game.js`, `public/main.js`, RV-04's outpost art module (take the bay transform as a parameter), milestone C's station module (instantiate from the active layout instead of two hard-coded stations), `tests/solids-render.test.mjs`, `tests/prefabs.test.mjs`, `public/standalone.html`.

**Tests:**
- `render: solid triangles lie on collision faces` — for box, slab and wedge fixtures every vertex is within 1e-6 of a face plane and inside its bounds; 12 triangles per solid.
- `projectiles: stop at a solid face` — a shot at a wall produces an `impact` within 0.2 m of the near face and nothing beyond.
- `los: blocked by a solid` — `raycast` through a box returns a hit with that solid's ID.
- `layout: bay kit matches the station contract` — RV home bay: canopy footprint x −346…−334, z −22…−14, height 5.8; terminal face z −14 facing +Z; service volume x −342…−338, z −13…−11.
- `stations: relay valley stations come from its layout` — two `refit_station` placements; IDs equal `LEGACY_STATION_IDS`; transforms equal the previous hard-coded values.
- Milestone C's station tests and `golden: *` pass unchanged.

**Done when:** tests pass; a browser check shows both bays unchanged in look, collision and refit.

### MS-5 — Static validator and report

**Goal:** `validateMap` and `npm run maps:report`. **Allowlist:** `tools/maps/validate.mjs`, `tools/maps/report.mjs`, `tests/map-validation.test.mjs`, `tests/fixtures/maps/bad-*.js`, `docs/maps/relay-valley/report.json`, `package.json` (script only).

**Tests:** one per code V01–V20 (V07 for both `mirrorX` and `point`): `validate: V<nn> <name>` — a minimal broken fixture returns exactly that code and no other error. Plus `validate: relay-valley passes every static check` and `validate: requires derivation` (adding a solid to a fixture adds `solids`; removing a declared string raises V02).

**Done when:** tests pass; `npm run maps:report` exits 0 and writes Relay Valley's report with separation 680 and ratio 0.671.

### MS-6 — Autopilot reference runs

**Goal:** routes are measured per suit and direction. **Allowlist:** `tools/maps/autopilot.mjs`, `tools/maps/report.mjs`, `public/maps/relay-valley.js` (routes, QA poses), `tests/map-routes.test.mjs`, `docs/maps/relay-valley/report.json`.

**Tests:**
- `autopilot: deterministic` — two runs of one route give deep-equal results.
- `autopilot: relay valley routes complete` — 3 routes × 2 teams × 3 suits, outbound and reverse, each `completed` within budget.
- `autopilot: reports stuck` — a waypoint behind a closed box fixture gives `{completed:false, reason:'stuck'}`.
- `autopilot: jet policy` — on a fixture with a 20 m wall-free rise, `auto` jets and `off` fails with `stuck`.

**Done when:** tests pass; the report lists all 36 Relay Valley runs. If a route misses its budget, report the measured value and stop; do not change physics or terrain.

### MS-7 — Terrain recipe v2 and height fog

**Allowlist:** `public/terrain-gen.js`, `public/maps/format.js`, `public/maps/systems.js`, `public/presentation-presets.js`, `public/world-art.js`, `tests/terrain-recipe-v2.test.mjs`, `public/standalone.html`.

**Tests:**
- `recipe v2: ring, ridge, channel, pad formulas` — each equals its formula at 5 points within 1e-12.
- `recipe v2: terrace makes flat shelves` — fixture slope: shelf centres < 2°, riser mid-points > 10°.
- `recipe v2: channel floor` — floor height = surroundings − depth within 0.01 inside `floorFraction`.
- `recipe v2: pads are level` — every vertex fully inside a pad equals its height exactly.
- `authoring: twins are symmetric` — a point-twinned fixture satisfies `h(x,z) = h(−x,−z)` within 1e-9; mirror likewise.
- `fog: heightFogFactor` — 0 at distance 0; increases with distance and with lower mid height; equals exp2 behaviour when dense = clear.
- `golden: *` pass.

**Done when:** tests pass; `IMPLEMENTED` gains `terrain.v2` and `fog.height`.

### MS-8 to MS-14 — map blockouts and the systems they need

| ID | Allowlist | Mandated tests (each asserts) |
|---|---|---|
| MS-8 Map 1 | `public/maps/settling-fields.js`, `public/maps/index.js`, `public/base/layouts/settling-fields.js`, `public/presentation-presets.js` (`brine-inversion`), `public/world-art.js` (scenery kind only), `tests/map-settling-fields.test.mjs`, `docs/maps/settling-fields/report.json`, `public/standalone.html` | `settling-fields: static checks` (zero errors); `settling-fields: acceptance bands` (every §9.1 band); `settling-fields: forward bay at half separation` (389 ± 1 m; ratio 0.49–0.51); `settling-fields: routes both directions` (18 outbound and 18 reverse runs complete in budget); `settling-fields: fog ceiling` (forward clearing and mast top above 40 m, basin floor below 18 m) |
| MS-9 Solids v2 | `public/maps/prefabs.js` (`flag_deck`, `canopy_deck`, `bunker`, `launch_rail`), `public/game.js` (flag point from support; pickup and capture also require a clear `raycast` from feet + 1 m to the flag point), `public/terrain.js` (`flagPoint`), `public/maps/systems.js`, `tools/maps/validate.mjs` (V08 LOS clause), `tests/solids-v2.test.mjs`, `public/standalone.html` | `flag: point on a deck` (y = deck top + 2); `flag: no pickup from under a 10 m deck` (feet path under the deck never picks up); `flag: no pickup through a floor` (player on a floor 8 m above the flag point does not pick up); `flag: relay valley unchanged` (`golden: *` and existing pickup tests pass); `prefab: bunker doors fit all suits` (V10 passes, a capsule walks through both doors); `prefab: flag_deck ramp reaches the deck` (autopilot climbs it on foot with jets off) |
| MS-10 Map 2 | `public/maps/tenders-landing.js`, `public/maps/index.js`, `public/base/layouts/tenders-landing.js`, `public/presentation-presets.js` (`landing-overcast`), `tests/map-tenders-landing.test.mjs`, `docs/maps/tenders-landing/report.json`, `public/standalone.html` | `tenders-landing: static checks`; `tenders-landing: acceptance bands`; `tenders-landing: bunker 43 m from flag` (42–44 m; ratio 0.055–0.058); `tenders-landing: rail throws both teams` (a Light run up each rail leaves the end with vy > 0 and lands ≥ 60 m beyond it); `tenders-landing: routes both directions` |
| MS-11 Map 3 | `public/maps/dry-weir.js`, `public/maps/index.js`, `public/base/layouts/dry-weir.js`, `public/presentation-presets.js` (`weir-noon`), `public/main.js` and `public/solid-geometry.js` (inert defence socket mesh and solid: cylinder r 1.4 h 2.8 as an 8-sided prism, label "Defence socket — inactive"), `public/maps/systems.js` (`defences.inert`), `tests/map-dry-weir.test.mjs`, `docs/maps/dry-weir/report.json`, `public/standalone.html` | `dry-weir: static checks` (including base-services `validateLayout` ok); `dry-weir: acceptance bands`; `dry-weir: service 0.083 of separation` (46.5 ± 1 m); `dry-weir: canopy roof cannot pick up` (V08 passes; a scripted stand on the roof never picks up); `dry-weir: bowl carve keeps speed` (Light R1 exits the far notch at ≥ 80 % of its entry speed); `dry-weir: generator loss stops refit` (wreck `dw-home-gen` → refit refuses `unpowered`); `dry-weir: routes both directions` |
| MS-12 Map 4 | `public/maps/catenary-gorge.js`, `public/maps/index.js`, `public/base/layouts/catenary-gorge.js`, `public/presentation-presets.js` (`gorge-haze`), `tests/map-catenary-gorge.test.mjs`, `docs/maps/catenary-gorge/report.json`, `public/standalone.html` | `catenary-gorge: static checks` (V14 passes at both abutments and the pier); `catenary-gorge: acceptance bands`; `catenary-gorge: sag carries speed` (Light R1 reaches the far lip without jets from a 20 m/s entry); `catenary-gorge: rear service ratio` (133 ± 2 m; 0.21–0.23); `catenary-gorge: deck blast push-off` (a milestone B disc blast 2 m beside a Light player at the deck edge moves it off the deck); `catenary-gorge: routes both directions` |
| MS-13 Gallery prefab | `public/maps/prefabs.js` (`gallery_block`), `tools/maps/validate.mjs` (V11 for interior ramps, well clearance), `public/maps/systems.js`, `tests/gallery-block.test.mjs`, `tests/fixtures/maps/gallery-*.js` | `gallery: 36 solids and exact openings` (part list and bounds equal §9.5); `gallery: every suit climbs both ramps` (autopilot, jets off); `gallery: every suit climbs the jet well from rest` (L0 to roof, `hold`); `gallery: well descent lands on L0` (feet support = pad after a drop from the roof); `gallery: services fit` (V17 for refit and post slots); `gallery: no pickup from L1` |
| MS-14 Map 5 | `public/maps/gallery-cut.js`, `public/maps/index.js`, `public/base/layouts/gallery-cut.js`, `public/presentation-presets.js` (`cut-shadow`, `interior` material), `tests/map-gallery-cut.test.mjs`, `docs/maps/gallery-cut/report.json`, `public/standalone.html` | `gallery-cut: static checks`; `gallery-cut: acceptance bands` (floor, three shelves, rear alley); `gallery-cut: spawns on every level safe` (V09 for all five slots per team); `gallery-cut: separation 292 m`; `gallery-cut: routes both directions` |

**Definition of done for every map increment (MS-8, MS-10, MS-11, MS-12, MS-14):** map `status:'blockout'`; listed in the menu; `npm run maps:report` exits 0; tuning knobs used are recorded in the report's `tuning` field with old and new values; the human browser checks in §11 for that map are run and recorded with browser, device and any failure. If an acceptance band or budget cannot be met within the listed knobs, stop and report the measurements. Do not change physics, other maps or the knob ranges. A map moves to `status:'playable'` only by a separate owner-approved one-line change after the §11 checks pass.

## 11. Player-facing acceptance checks (human browser playtest)

Common to every map: run from both start sides in all three suits; hide only the speed number for the grade questions (RELAY_VALLEY_READABILITY_SPEC §11 items 1, 3, 4 and 5); verify the flag beam stays visible in all fog; capture once from each side; confirm every solid-looking reachable object stops you and every marker you can pass through looks like light, not matter; record browser, device and frame-time median.

| Map | Specific checks |
|---|---|
| The Settling Fields | In the basin you cannot see the far shelf, yet the next riser reads before you reach it. Climbing to the forward bay lifts you out of the mist and shows both bases. Refit at the forward bay mid-run without the timer or flag changing. The terrace lips launch you predictably. |
| Tender's Landing | Pick up the flag from the air over the deck. Fail to pick it up while skiing under the deck. Use the enemy rail to escape with the flag. Enter and leave the bunker through both doors in Heavy. Ride a skid scar end to end without drifting out. |
| Dry Weir | Enter a notch, carve the bowl, leave by the opposite notch keeping most speed. Stand on a lintel and on the canopy roof; neither picks up the flag. Wreck your own generator in the drill state and see the refit refuse with the power reason. Defence sockets are solid and labelled inactive. |
| Catenary Gorge | Ski the deck down and up without jets in Light. Fall off the deck and recover via the gorge floor climb. Disc-jump off the deck edge. Refit at the rear bunker, then use the bluff descent for speed. The gorge floor mist hides the floor but not the far lip. |
| The Gallery Cut | Grab the enemy flag through the front door and leave the same way. Reach the enemy flag from the roof by the jet well. Climb both ramps on foot in Heavy. Exit through the rear door into the alley. The flag cannot be picked up from the floor above it. |

## 12. Open product questions

| # | Question | Recommendation |
|---|---|---|
| 1 | Show maps the build cannot run yet (greyed with "Needs: power systems"), or hide them? | Show them greyed. It explains what is coming and costs nothing. |
| 2 | Offer the Amber start side in the public menu, or keep it a developer option? | Public. It is the only solo way to play both directions of an asymmetric map. |
| 3 | Accept 233 m basin visibility on The Settling Fields, far below Relay Valley's? | Yes, for this one map. Flag beams ignore fog, and the ridges stay clear. Revisit after the first five-player readability trial. |
| 4 | Defence sockets on Maps 3–5 are inert in the solo exercise. Build the sensors plan's "Defended run" for these maps? | Not in this plan. Decide after the sensors plan's own Defended-run question is answered. |
| 5 | Build all five maps before a playtest gate, or stop after Map 2? | Stop after Map 2 (MS-10) for a five-player playtest of Maps 1–2, then continue. The format and toolchain are proven by then, and the later maps cost the most. |
| 6 | Are the working names and faction pairings acceptable? | Yes, as provisional names, like the rest of SETTING.md. Final names come with the faction art pass. |
| 7 | Per-map best times stored locally? | Defer. It is a separate feature; the solo timer already works per run. |
