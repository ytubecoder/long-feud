# Dangerous Crossing — exposed crossing, deep terrain and compact bases

**Research dossier, 1 December 2026. Future map inspiration; no map implementation is authorised by this document.**

Dangerous Crossing places compact bases across a major terrain cut, with an obvious bridge route and broader movement choices around it. Preserve the relationship between bridge, slopes, base elevations and rear services.

## Identity, version and confidence

| Field | Finding |
|---|---|
| Reference game | Original **Starsiege: Tribes**, two-team base Capture the Flag |
| Mission | `DangerousCrossing`; often abbreviated DX in later community material |
| Historical setting | Tombaugh V; hazy; midday; briefing specifies five captures [D1] |
| Primary geometry evidence | Archived `DangerousCrossing.mis`; see [extracted data](data/dangerous-crossing.json) and [placement diagram](assets/dangerous-crossing-layout.svg) |
| Archive provenance | The Exiled entry 2054, labelled “Tribes 1.8 / Capture The Flag”, updated 23 May 2009. The archive label does not establish a precise retail patch or file lineage [D1] |
| Confidence | High for recorded placements, bridge-piece count and equipment counts; high for chasm/bridge identity; incomplete for terrain depths, interior topology, bridge collision dimensions and pristine-retail equivalence |

This dossier excludes geometry taken from LT variants, DX2, Tribes 2 conversions or Tribes: Ascend remakes. A recording or screenshot must be identified before it can resolve a missing measurement.

The 1.2 patch notes, dated 5 February 1999, record changes to building team assignment and sensor positions, plus a larger mission area behind the bases. Rear space and sensor coverage therefore require a version-specific reference. [D3]

## Verified layout and terrain

### Overall composition

The briefing identifies a chasm and bridge between the bases. The archive image shows steep green-and-brown slopes, a narrow elevated bridge and a compact tower on a hazy ridge. It does not show the complete chasm, entrances or bridge network. [D1] [D2]

The mission has one `tank17` main interior and one separate `bunker4` interior for each team. The flags sit **386.962 native horizontal units apart**. Each support bunker lies beyond its main base when viewed along the axis connecting the flags, placing a service destination in the rear approach area. The outdoor inventory-station origins are approximately **85.752** and **90.978** horizontal units from their respective flags. [D1]

The 1999 guide corroborates the separated bases and additional outdoor inventory stations, and identifies exposure as a drawback of bridge travel. [D4]

### Bridge assembly

The `.mis` contains **ten bridge interiors**: six `flatbrdg1024` middle pieces and four `flatbrdgcap` end pieces. Their placements form **two straight runs**, each with three middle pieces and two caps. The runs change heading by approximately **8.025 degrees** in plan and have slightly different origin heights. [D1]

Within each run, the two endcap origins are about 128 units apart. The nearest endcap origins between runs are **36.272 units apart**. These are distances between asset origins. They are **not** measurements of unsupported span, bridge-surface length or a hole in the bridge. Whether the intermediate connection is terrain, overlapping mesh or another walkable surface must be resolved from terrain/interior inspection. Do not turn the briefing's singular “bridge” into an invented single straight slab. [D1]

### Main bases and services

Each base has a flag, a nearby inventory station and an ammunition station at essentially the same Z level. The main inventory station is approximately **6.628** horizontal units from Team 0's flag and **7.233** from Team 1's. Two portable-generator objects sit roughly ten vertical units below those flag origins. Two indoor turrets lie above and to opposite sides of each flag cluster. A plasma turret and a pulse sensor occupy higher positions. This establishes a vertically arranged base assembly; it does not establish exact wall locations or a count of doorways. [D1]

Each side also owns a second pulse sensor well away from the main building. Team 0's is at `(164.233, 160.564, 130.750)` and Team 1's at `(-13.2489, -240.445, 157.855)`. Do not place both sensors on each tower when reconstructing the authored equipment pattern. [D1]

## Measured reference tables

Native **X/Y are horizontal and Z is vertical**. Keep these values unchanged in the source record. Flag-home measurements use `originalPosition`; saved `position` values differ slightly and are retained separately in the data file. Interior placements are object origins, not footprint centres or floor elevations. [D1]

| Feature | Team 0 | Team 1 |
|---|---|---|
| Flag home `(X, Y, Z)` | `(368.800, 87.6561, 119.259)` | `(146.209, -228.876, 124.051)` |
| Main interior origin | `(368.375, 87.2773, 97.4855)` | `(145.815, -229.125, 102.272)` |
| Main interior asset | `tank17.0.dis` | `tank17.1.dis` |
| Main interior rotation Z, recorded value | `-2.07982` | `-2.17983` |
| Support-bunker origin | `(404.183, 163.544, 139.580)` | `(176.152, -316.641, 133.125)` |
| Support-bunker asset | `bunker4.1.dis` | `bunker4.0.dis` |
| Rear inventory-station origin | `(405.695, 165.065, 140.580)` | `(176.383, -314.704, 134.125)` |
| Main inventory-station origin | `(371.900, 93.5141, 119.222)` | `(150.436, -223.007, 124.022)` |
| Two portable-generator origin heights | `109.221, 109.221` | `114.021, 114.021` |
| Plasma-turret origin height | `137.472` | `142.272` |
| Main-base pulse-sensor origin height | `151.472` | `156.272` |
| Spawn markers | `16 Start + 10 Random` | `16 Start + 8 Random` |

Derived flag-home measurements: horizontal separation **386.962**, spatial separation **386.991**, Team 1 minus Team 0 elevation **+4.792**. The mission has `visibleDistance = 300`, `hazeDistance = 150`, and `MissionCenterPos` fields `x=-100, y=-425, w=600, h=700`. Those are recorded environment/mission parameters, not a measurement of the full terrain extent. Terrain origin is `(-3072, -3072, 0)`. [D1]

| Bridge run, ordered from Team 1 toward Team 0 | First endcap origin | Last endcap origin | Middle pieces | Origin-to-origin length |
|---|---|---|---:|---:|
| Run nearer Team 1 | `(171.875, -204.709, 98.3813)` | `(230.969, -91.1882, 98.3813)` | 3 | `127.981` horizontal units |
| Run nearer Team 0 | `(251.697, -61.4222, 98.9632)` | `(326.069, 42.7503, 98.9632)` | 3 | `127.997` horizontal units |

| Installed element | Count per side | Notes |
|---|---:|---|
| Main building / separate service bunker | 1 / 1 | Two distinct destinations |
| Flag / flag stand | 1 / 1 | Flag and stand are separate objects |
| Inventory / ammunition stations | 2 / 1 | One inventory station at the flag cluster, one at the rear bunker |
| Portable generators | 2 | `PortGenerator`, not the larger `Generator` datablock |
| Indoor / plasma turrets | 2 / 1 | Interior pair and higher exterior weapon |
| Medium pulse sensors | 2 | Main-base and remote positions |
| Repair-pack pickups | 1 | Explicit mission item |
| Command / vehicle stations | 0 / 0 identified | No matching station objects in this mission |

Power relationships, sensor line of sight and turret firing arcs still require scripts and collision geometry. [D1]

## Route structure to preserve

![Dangerous Crossing mission object placement](assets/dangerous-crossing-layout.svg)

The diagram establishes object anchors. The following graph expresses **route families to investigate and prototype**; exact rim and low-terrain trajectories still require capture.

```mermaid
flowchart TD
    S["Own rear service area"] --> H["Own base and departure ridge"]
    H --> B["Exposed bridge route"]
    H --> R["Rim approach to investigate"]
    H --> V["Low terrain and airborne recovery"]
    B --> E["Enemy base approach"]
    R --> E
    V --> E
    E --> F["Flag and nearby services"]
    F --> E
    E --> Q["Return route selection"]
    Q --> H
```

The key unresolved section is vertical: departure slope → crossing altitude → recovery slope → flag approach. A plan view alone can make the map look like a bridge corridor while missing most of its movement choices.

## Gameplay analysis — interpretation

**The bridge makes the decision visible.** A direct, narrow elevated route gives a new player an immediately understandable connection between bases. The surrounding terrain can then reward route knowledge. The useful tension is between a stable crossing surface and exposed travel, compared with a more demanding flight or terrain line. For a future adaptation, neither route should become mandatory merely because the alternatives were left unfinished.

**The height profile is the map's movement budget.** A downhill departure converts elevation into approach speed; the opposite slope then demands sufficient speed or jet energy. A missed recovery creates a different situation from missing a flat-field turn. The mission file gives bridge and flag origins, but not the terrain minimum or climb gradients, so no historic crossing time or required energy is asserted here.

**Rear services alter the starting position of an attack.** A resupply visit can take a player well behind and above the flag cluster rather than trapping every loadout change at the objective. That geometry offers room to prepare a run. The two sides' rear-station height differences are not identical; a faithful coordinate import therefore still needs directional movement tests.

**The final approach matters.** The clustered flag and services suggest a compact destination. Measure its doorways before deciding whether a carrier can preserve speed through entry and exit; tower height alone cannot answer that question.

**Haze affects planning distance.** The archived visible-distance value, 300, is shorter than the approximately 387-unit horizontal flag separation. This is an environment-setting comparison, not a guarantee about every visible pixel or the original renderer's exact culling behaviour. An adaptation should retain depth and partial concealment while showing the next landing and the terrain slope early enough to act. Copying a fog value without checking a modern renderer could obscure the route completely.

**Explosives make edges consequential.** In Long Feud, disc, grenade and mortar impulses can become launch assists, recovery tools or ways to displace a defender from a narrow surface. Design those outcomes against the shared blast contract. Bridge width and edge geometry must be measured and deliberately chosen; incidental collision seams must never substitute for difficulty.

## Future Long Feud reconstruction brief

The following values are **proposed blockout choices**, not recovered original dimensions. Existing [station/loadout rules](../STATIONS_AND_LOADOUTS_SPEC.md) and [combat rules](../WEAPONS_AND_COMBAT_SPEC.md) remain authoritative. This map is outside the currently assigned [Relay Valley build](../NEXT_BUILD.md).

1. **Import a reference skeleton.** Start with one native horizontal unit per Long Feud metre as an explicit trial scale. Centre the flag pair; map native Z to the engine's vertical axis. Preserve the **387 m approximate flag separation**, **4.8 m relative flag elevation**, the bridge bends and the two rear service destinations before tuning.
2. **Resolve the terrain before sculpting a replacement.** Obtain a heightmap and at least three crossing profiles: bridge axis, a plausible left approach and a plausible right approach. If this cannot be obtained, label the result an original map inspired by DX and record the chosen depths and slopes. Never invent a numeric “original chasm depth”.
3. **Block the bridge as two runs.** Follow the measured origins and test an initial **8 m clear travel width** with a flat collision surface. Width is provisional. Use minimal edge lips in the first movement test so railings do not accidentally remove blast displacement or obstruct jet exits. Survey the central connection before finalising its geometry.
4. **Block the base by function and height.** As a disposable starting volume, use an approximately **32 × 32 m tower footprint and 54 m height**. Place flag/services about **22 m above the main interior origin**, portable-generator placeholders about **10 m below the flag**, and roof equipment at the recorded relative heights. These volume dimensions are design guesses to be replaced by mesh measurements. Begin with **6 m wide, 5 m high openings**, then test the capsule and camera.
5. **Keep both service destinations.** Place one working station near the flag and one at the rear bunker under Long Feud's saved-preset/timed-service rules. Do not make either station a required menu interruption during a crossing. Preserve historic sensor, generator and turret positions in planning data without silently expanding the current solo game's system scope.
6. **Measure both directions.** For Light, Medium and Heavy, capture bridge travel, a terrain crossing, a failed crossing and recovery. Record flag-to-flag time, minimum altitude, energy remaining at entry and usable landing width. Tune a route only after its failure mode is understood.

### Visual translation

Use Long Feud architecture and materials: a clear bridge silhouette, compact objective buildings and rear service bunkers. Contour-following rock bands, directional ground detail and lit ridge breaks should reveal slopes and acceleration without requiring the speed display. Preserve cyan/amber objective identification.

Keep approaches open and solid-looking objects collidable. Decorative cables must not become invisible movement barriers. Atmosphere should separate foreground, crossing and far ridge while preserving near-ground contrast. Reference the archived terrain and haze without importing its textures or sky image.

## Missing measurements and capture checklist

- **Terrain depth and orientation:** decode the original terrain, verify scale and origin, then record minimum crossing heights and ridgeline profiles. A conversion heightmap must be checked for rotation, wrapping and rescaling.
- **Bridge mesh geometry:** measure deck width, cap extents, collision seams and the connection between the two runs. Do not interpret filenames such as `flatbrdg1024` as a reliable world-space length.
- **Base interior:** inspect `tank17.*.dis` and `bunker4.*.dis`; capture entrances, flag sightlines, vertical connectors, service-facing direction and generator access.
- **Playable rear area:** inspect mission-boundary behaviour behind both service bunkers; the historical patch explicitly changed rear space.
- **Authentic routes:** record original base-game first-person crossings with starting armour/pack and direction identified. Match recordings to a mission revision before treating them as timing evidence.
- **Balance:** compare side-specific station approach, flag entry and respawn interception times. Similar object counts do not establish equivalent routes.

## Source ledger

| ID | Source and scope |
|---|---|
| D1 | [The Exiled: DangerousCrossing archive entry](https://library.theexiled.pwnageservers.com/file.php?id=2054), [mission package](https://library.theexiled.pwnageservers.com/download.php?id=2054). Briefing and downloaded `DangerousCrossing.mis` provide primary object/coordinate evidence for this archived version. |
| D2 | [Archive screenshot](https://library.theexiled.pwnageservers.com/upload/Tribes/Maps/server/1.8/CaptureTheFlag/dangerouscrossing.jpg). Viewed for bridge, ridge/base silhouette and atmosphere; not used as a dimensional survey. Linked rather than copied. |
| D3 | [Tribes 1.2 changelog, 5 February 1999](https://tribesarchive.org/t1/patches/1-2/), “Modified Missions”. Contemporary notes preserved by a modern archive; identifies team-group, sensor and mission-area revisions. |
| D4 | [Joe Grant Bell, *Tribes: Prima's Official Strategy Guide* (1999)](https://oldgamesdownload.com/manual/starsiege-tribes-windows-strategy-guide-english/), printed pp. 132–133. Limited corroboration of the two bases, outdoor service and bridge exposure. |

**Source pin:** `DangerousCrossing.mis`, 24,245 bytes; SHA-256 `f280583c80b487f7a70ec550be584bd58c1a829d6d4a41adde7318bd6ce33c40`. Download examined 1 December 2026. Original game binaries, terrain packages, textures and interior meshes are not included here. The companion data and diagram preserve factual placements and original analysis.

[D1]: https://library.theexiled.pwnageservers.com/file.php?id=2054
[D2]: https://library.theexiled.pwnageservers.com/upload/Tribes/Maps/server/1.8/CaptureTheFlag/dangerouscrossing.jpg
[D3]: https://tribesarchive.org/t1/patches/1-2/
[D4]: https://oldgamesdownload.com/manual/starsiege-tribes-windows-strategy-guide-english/
