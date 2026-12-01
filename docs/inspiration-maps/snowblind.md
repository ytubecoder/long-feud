# Snowblind / Snow-Blind — original Tribes inspiration dossier

**Status:** research and future reconstruction brief; no level implementation is requested by this document. Research snapshot: 2026-12-01.

**Design value:** a compact objective building at each end of a steep, visibility-limited landscape, with two offset forward supply towers. The interesting problem is maintaining movement and orientation while deciding whether to attack the flag, interrupt local resupply, or use a forward station. Preserve those spatial decisions when adapting the map to Long Feud.

## 1. Identity and evidence quality

| Field | Baseline used here |
| --- | --- |
| Game and mode | **Starsiege: Tribes / Tribes 1**, two-team base CTF |
| Names | Archive and mission: `Snowblind`; contemporary guide: `Snow-Blind` |
| Primary artifact | `Snowblind.mis` and `Snowblind.dsc` in the original-named archive, The Exiled file **1902** [S1] |
| Archive classification | Serverside maps / Tribes 1.8 / Capture the Flag; archive upload dated 2009, not a claimed map creation date |
| Archive SHA-256 | `8b730f3b3d478e4c977d4f2d5c7732f2cb2c25342193d6290a38f2619cb6a818` |
| Archive contents | `Snowblind.mis`, `Snowblind.dsc`, `Snowblind.ted`, `Snowblind.vol` |
| Source data and drawing | [Extracted measurements](data/snowblind.json), [coordinate layout](assets/snowblind-layout.svg) |

The mission text gives strong evidence for object identity, ownership groups, positions, station properties, and authored visibility settings. The archive screenshot supplies a direct visual reference for the terrain and a tower. The period guide independently identifies the major building arrangement. This is an **archived original-style T1 baseline**, not a verified byte-for-byte retail-disc release. Interior mesh dimensions and complete historical movement routes remain less certain than object placement.

Exclude `Snowblind2`, LT configurations, and Tribes 2 remakes when resolving disagreements. Nefilim's **Classic Snowblind** is explicitly a T2 adaptation whose author did not promise an exact duplicate or preservation of T1 ski routes. Its geometry and balance adjustments are not measurements of this map. [S4]

## 2. Verified layout

### Four important sites, with unequal elevations

The flags lie mainly along the source **X axis**, with Team 0 at lower X and Team 1 at higher X. Each flag belongs to a `tank2` main building. Each team also has a separate `BETower2` forward tower with an additional cargo-shaped upper component. Both towers sit between the flags in X, but on opposite sides in Y. This produces an offset four-site arrangement rather than two bases connected by a single central outpost. The two tower origins differ by approximately **55.91 source units vertically**. [S1]

The main buildings use the same `tank2` asset family, at different rotations and elevations. Two inventory stations lie below each flag; a command station lies at approximately flag height. The station-to-flag Z differences are about **21 source units**, which is an object-anchor measurement, not a measured floor-to-ceiling clearance. Each base has two indoor turrets. [S1]

Bell's 1999 guide identifies two-level flag bases, with inventory below and flag above, plus fixed-owner forward supply towers. It also describes steep terrain and vulnerability to explosive fire. [S3]

Each forward tower has **two inventory stations and two indoor turrets**. A further plasma turret, named `Tower Plasma Turret`, is placed away from the tower's inventory cluster. Do not automatically draw that turret on the tower roof: the coordinates locate it tens of source units away in plan. Tower inventories are authored with `destroyable = False`; base inventories are marked `True`. These serialized values are verified, but their runtime enforcement has not been established. Test them in the original mission before describing the towers as invulnerable. [S1]

There are four repair-pack pickups, one beside each of the four service clusters. They are separate mission items; their placement does not imply that repairing or healing is automatic at every station. The mission contains no vehicle-station, vehicle-pad, or pulse-sensor objects. It has one global generator at **(0, 0, -1000)**, far below the occupied map. That is not evidence of a hidden, player-accessible generator room. The script-level power behavior should be checked before reproducing it, but a conventional attackable home generator would be a Long Feud design addition. [S1]

### Terrain and visibility

The mission description specifies Ymir, fog, midday, and rocky terrain. The archive image shows a tall, narrow tower planted into a sharp snowy ridge, a compact enclosed upper cabin, incised slopes, and heavily obscured distant ground. Broad pale surfaces make the dark structure a strong navigation landmark. The screenshot establishes a local terrain character, not a survey of every hill. [S1] [S2]

Authored terrain visibility is **285 source units**, with a **150-unit haze-distance setting**. These are rendering properties, not collision bounds or a guarantee about every object visible in every client configuration. Relative to the approximately 628-unit flag spacing, they indicate that distant terrain was intentionally much less legible than nearby terrain. Exact ridge lines and line-of-sight occlusion require the terrain extraction and an in-engine walkthrough. [S1]

## 3. Measured reference

Coordinates below use the mission's **X/Y horizontal plane and Z vertical axis**. Units are the stored source units. No unverified conversion to meters is implied. Flag coordinates use `originalPosition`, avoiding tiny saved-state offsets in `position`. Interior coordinates are asset origins, not building edges or ground-contact heights. [S1]

| Anchor | Team 0: lower-X side | Team 1: higher-X side |
| --- | --- | --- |
| Flag home XYZ | `(-470.525, 15.1571, 121.06)` | `(150.086, 113.691, 130.926)` |
| Main-building origin XYZ | `(-463.753, 10.741, 81.0413)` | `(145.925, 118.699, 90.9048)` |
| Forward-tower origin XYZ | `(-237.129, 181.696, 94.3078)` | `(-172.989, -62.4683, 150.22)` |
| Base-inventory Z values | `100.031`, `100.031` | `109.892`, `109.932` |
| Tower-inventory Z values | `117.281`, `117.274` | `173.319`, `173.336` |
| Own flag → own tower, horizontal | `286.72` | `367.98` |

| Map measurement | Value and meaning |
| --- | --- |
| Horizontal flag separation | **628.38**; straight-line plan distance, not route length |
| Flag elevation difference | Team 1 is **9.866** higher |
| Horizontal tower separation | **252.45** between tower asset origins |
| Mission-area fields | `x=-650`, `y=-450`, `w=950`, `h=950` |
| Terrain object transform | Position `(-3072, -3072, 0)`, rotation `(0, 0, 0)` |
| Visibility settings | `visibleDistance=285`, `hazeDistance=150` |
| Authored score limit | `8` captures |

The mission-area rectangle is distinct from the underlying terrain extent and any server boundary behavior. Do not use `950 × 950` as a measured total landscape size or infer invisible walls from these fields.

![Snowblind mission-object layout; consult the accompanying data for provenance and coordinate conventions.](assets/snowblind-layout.svg)

The plot records placements. It does not certify passable ski paths, doorway widths, terrain occlusion, or a complete interior floor plan.

## 4. Gameplay analysis — interpretation

### Movement and route choices

The four-site arrangement gives movement a purpose beyond reaching the opposite flag. A player can stop at a forward supply point, pass through the central terrain without stopping, or travel farther around a flank. Because the towers differ substantially in height and distance from their own flags, an apparently balanced plan drawing can conceal different energy costs. A future reconstruction should preserve the offset topology while deliberately measuring whether the height difference creates an enjoyable asymmetry.

These are **route families to evaluate**, not named historical competition routes:

| Candidate route | Spatial purpose | Likely cost to test |
| --- | --- | --- |
| Direct central traversal | Short plan-distance attack between flag regions | Crest visibility, abrupt climbs, less reserve energy near the flag |
| Own-tower detour | Resupply and relaunch partway through the landscape | Additional travel and exposure at a fixed service point |
| Wide contour approach | Reach a flag from a less expected angle | Longer distance; potentially better descent alignment |
| High approach into flag level | Arrive above the base without fighting through its service area | Jet reserve, visible airtime, and a controlled exit after pickup |

The main-building vertical split makes entry and exit quality more important than raw straight-line speed. Reaching the flag with an exhausted jetpack can leave the carrier unable to clear a lip or recover from a defensive explosive hit. A good fast approach should have an equally intelligible exit slope; a good cautious approach should not depend on invisible collision or discovering an undocumented opening.

### Offense, defense, and recovery

A flag defender, a lower-service defender, and a forward-tower player watch different spaces. This encourages coverage and handoffs. It also limits how much defense can be inferred from the number of turrets: positions, ceiling mounts, approach angles, and terrain occlusion determine their usefulness.

The different authored inventory settings suggest an intended distinction in supply resilience, although the runtime effect remains unverified. Independently of that uncertainty, separated service sites offer alternative recovery positions. For Long Feud, the useful lesson is that **destroying home services need not remove every recovery option**. Treat that as a design principle to evaluate, rather than importing a serialized flag as a proven invulnerability rule.

Fog can conceal approach choices but can also hide gradients. Long Feud's current readability objective therefore changes the presentation task: the landscape should communicate the next landing, climb, and crest even when the far side disappears into atmosphere. Silhouettes, slope-oriented material bands, near-ground contrast, and predictable landmark spacing can retain the limited long-range view without flattening the immediate route.

## 5. Future Long Feud reconstruction brief — proposed

### Preserve the spatial identity

Build two compact vertical flag buildings and two offset forward service towers before adding incidental structures. Retain the separation between upper objective space and lower service space. Keep the towers visibly different in elevation, then test that asymmetry instead of silently mirror-copying one side. Use the measured placements as a reference scaffold, not as permission to import original meshes or textures.

Start with the shared reconstruction guide's **uniform scale of 1** in a source-unit graybox, recentered and rotated onto Long Feud's axes. Preserve all three axes at that scale while establishing a baseline. A later **proposed 630 m horizontal flag separation** is a tuning target, not a historical unit conversion; it would use `630 / 628.38439` as the scale. Apply that scale uniformly first. A different vertical scale is a deliberate later adaptation requiring recorded movement trials, because it changes slopes and the relationship between flag and tower elevations.

Proposed measurable objectives:

- Provide at least **three viable approach families** to each flag: central, wider contour, and elevated. They may share terrain, but should differ in exposure or energy use.
- Reserve an unobstructed approach and escape volume at flag level. Set its dimensions from player bounds and observed pickup speed, not the tower's decorative silhouette.
- Give each home service area two station positions as spatial reference. The eventual loadout system can decide whether both are functional terminals or one terminal plus a repair position.
- Preserve a forward recovery role for both towers. Any change to ownership, destructibility, or resupply rules must be recorded as an adaptation.
- Measure travel time, minimum jet energy, maximum slope, and worst landing impact in both directions. Do not declare the map balanced from equal distances alone.

### Art and sound direction

Translate the cold landscape into Long Feud's mineral setting: pale frost over violet rock, dark slope breaks, ceramic tower shells, graphite recesses, and restrained cyan/amber ownership markings. Keep large forms readable against a warm, pale sky. Frost and exposed rock should describe grade changes; uniformly white ground would recreate the user's difficulty judging slope and speed. Apply the existing [art direction](../ART_DIRECTION.md) and [terrain-readability specification](../RELAY_VALLEY_READABILITY_SPEC.md).

Use localized wind at exposed ridges, a quieter service-room interior, and short recognizable station/flag cues. These are atmosphere and orientation proposals, subordinate to the existing [audio specification](../AUDIO_SPEC.md). No new sounds or map artwork are supplied by this research dossier.

## 6. Measurements still needed before construction

The following are specific capture tasks, not reasons to postpone a rough topology test:

1. Walk both `tank2` interiors in the original version: record every ground opening, upper opening, connecting ramp or shaft, flag clearance, and camera-height view. Measure collision surfaces separately from decorative surfaces.
2. Inspect both tower assemblies. Confirm how the cargo component, entry, station platform, and terrain connect, and how much of each tower is embedded in ground.
3. Confirm the global generator's power semantics and damage behavior of the four tower stations authored with `destroyable = False` in base CTF. Determine whether that field controls runtime damage or editor behavior in the relevant build.
4. Trace central and lateral terrain profiles between the four sites. Save samples or curves with coordinates, not only videos.
5. Record representative light, medium, and heavy traversals in both directions, including a failed low-energy climb, an explosive boost, and a flag exit.
6. Compare the archived mission against a known original installation before describing it as an exact historical recreation. The early demo index provides a later observation route, but its listings alone establish no dimensions. [S5]

## 7. Source ledger

| ID | Source and pin | What it supports / limitation |
| --- | --- | --- |
| S1 | [The Exiled: Snowblind, file 1902](https://library.theexiled.pwnageservers.com/file.php?id=1902), [ZIP](https://library.theexiled.pwnageservers.com/download.php?id=1902); SHA-256 above | Primary mission and description data. All measured placements, object counts, names, property values, environment fields, and score limit. Archive classification is not retail-binary verification. |
| S2 | [Archive screenshot](https://library.theexiled.pwnageservers.com/upload/Tribes/Maps/server/1.8/CaptureTheFlag/snowblind.jpg) | Direct visual observation of one tower and surrounding terrain; not a complete plan or interior survey. Linked only. |
| S3 | Joe Grant Bell, *Starsiege: Tribes — Prima's Official Strategy Guide* (1999), printed pp. 144–145, [preserved guide](https://oldgamesdownload.com/manual/starsiege-tribes-windows-strategy-guide-english/) | Brief contemporary corroboration. No guide pages or extended prose reproduced. |
| S4 | Nefilim, [Classic Snowblind for Tribes 2](https://tribaloutpost.com/maps/classic-snowblind), uploaded 2001-11-20 | Author's version warning; excluded as evidence for original geometry. |
| S5 | [TribesArchive: T1 Snowblind](https://tribesarchive.org/t1/maps/snowblind/) | Historical replay discovery, including a 1998-12-13 entry. Demos were not replayed for this dossier. |

[S1]: https://library.theexiled.pwnageservers.com/file.php?id=1902
[S2]: https://library.theexiled.pwnageservers.com/upload/Tribes/Maps/server/1.8/CaptureTheFlag/snowblind.jpg
[S3]: https://oldgamesdownload.com/manual/starsiege-tribes-windows-strategy-guide-english/
[S4]: https://tribaloutpost.com/maps/classic-snowblind
[S5]: https://tribesarchive.org/t1/maps/snowblind/
