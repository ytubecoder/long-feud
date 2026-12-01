# Tribes 1 map inspiration archive

**Research reference — 1 December 2026.** These dossiers document Broadside, Snowblind, Stonehenge, Dangerous Crossing and Raindance as references for future Long Feud maps. They do not add maps to the game or expand the current [Relay Valley build assignment](../NEXT_BUILD.md).

The archive combines measured mission placements, historical visual references, gameplay analysis and a proposed reconstruction brief for each map. The numeric data comes from pinned, original-named **Starsiege: Tribes 1 base CTF archive packages**. These are not Tribes 2 or Tribes: Ascend layouts. Their exact retail patch lineage is not authenticated: Broadside contains custom map labels, and some files retain saved match state. The dossiers identify these limits rather than treating an archive filename as proof of an untouched retail release. See [sources.json](sources.json).

## Start with a map

| Map | Layout pattern worth studying | Horizontal home-flag separation | Mission rectangle, width × height | Reference |
|---|---|---:|---:|---|
| Broadside | Two suspended fortresses; layered interiors, exposed approaches and lifts make vertical access central | 270.297 | 1,000 × 1,000 | [Dossier](broadside.md) · [Measured plan](assets/broadside-layout.svg) · [Data](data/broadside.json) |
| Snowblind | Widely separated snowy bases with offset forward towers, sharply changing relief and restricted visibility | 628.384 | 950 × 950 | [Dossier](snowblind.md) · [Measured plan](assets/snowblind-layout.svg) · [Data](data/snowblind.json) |
| Stonehenge | Flag towers and service bases separated around a large central monument; several competing defensive anchors | 447.145 | 600 × 600 | [Dossier](stonehenge.md) · [Measured plan](assets/stonehenge-layout.svg) · [Data](data/stonehenge.json) |
| Dangerous Crossing | Tower bases and rear service bunkers linked by a prominent bridge corridor with two differently aligned runs | 386.962 | 600 × 700 | [Dossier](dangerous-crossing.md) · [Measured plan](assets/dangerous-crossing-layout.svg) · [Data](data/dangerous-crossing.json) |
| Raindance | Separate outdoor flag towers, service bunkers and vehicle facilities in a broad landscape with a central bridge | 638.674 | 850 × 900 | [Dossier](raindance.md) · [Measured plan](assets/raindance-layout.svg) · [Data](data/raindance.json) |

All numbers in this table are **native source world units**, not a calibrated Long Feud metre scale. Flag distances use the serialized `originalPosition` home anchors, not the slightly displaced saved flag positions. Distances are straight-line XY measurements, not route lengths. The mission rectangle is an authored mission-area rectangle; runtime boundary enforcement remains unverified. It is not the full repeating terrain extent. Exact measurements and derivations are in the linked JSON files.

## What each dossier contains

Each map has a provenance statement, an evidence ledger, terrain and base analysis, measured flag and service anchors, equipment and spawn counts, a route topology, and an explicitly labelled future Long Feud adaptation. The final capture checklist identifies what a future builder still needs to measure: terrain slopes, interior apertures, actual collision surfaces, useful approach trajectories and route timing.

The shared data preserves **562 spatial records** across the five packages: structure origins, flag homes, station and power placements, turrets, sensors, pickups, player/observer spawn markers, and Broadside lift paths/triggers. Source line numbers and exact file hashes make the records auditable. It also preserves source visibility, gravity, weather where present, mission rectangles and capture limits. These source values describe the archived maps; they do not replace Long Feud's gameplay constants. [Data schema and reproduction instructions](RECONSTRUCTION_GUIDE.md).

### How to read the diagrams

The overview shows the mission rectangle and placed-object origins. The two detail panels enlarge each flag's base vicinity. Cyan and amber represent the source `team0` and `team1` groups; gray means the object lies outside those groups. These colors are an explanatory convention, not a claim about original faction colors or final Long Feud factions.

The plots intentionally show points, not invented building outlines. A model origin does not reveal the size of its footprint, floor elevation, doorway, collision hull or supporting terrain. The dotted line between flags is a distance reference, not an asserted ski route. Source Y points upward on the page; compass north has not been established. The diagrams omit Snowblind's deeply buried power object from the apparent surface layout, while keeping its position in the data.

![Dangerous Crossing: source-coordinate object origins, mission rectangle and two base detail panels.](assets/dangerous-crossing-layout.svg)

## Design lessons to carry into Long Feud

These are interpretations of the documented layouts, intended to guide a later design pass.

| Pattern | Why it changes play | Possible future use |
|---|---|---|
| Broadside's vertical service layout | Entering, resupplying and reaching the flag become different movement problems even across a short horizontal separation | Develop a compact fortress map once interior collision and vertical traversal work reliably |
| Snowblind's forward support towers | Midfield support creates reasons to leave a flag defense and can shape staging routes | Add a support position that changes repair/refit access without placing another flag there |
| Stonehenge's separate service and flag structures | A defender cannot assume that protecting one structure protects every team function | Test how a flag stand, repair location and resupply base interact as separate destinations |
| Dangerous Crossing's bridge corridor | A visible crossing provides orientation and a direct route, while approach and escape choices remain terrain-dependent | Use a strong linear landmark to make speed, height and exposure legible |
| Raindance's spread of exterior functions | Flag approach, vehicle access, observation and refit can happen in different nearby spaces | Build an outdoor base cluster where support activity remains readable from ski routes |

Preserve the relationships that create decisions before imitating surface detail. An attractive tower with an arbitrary height, an oversized bunker doorway or a smooth substitute valley can change the approach timing enough to create a different map. A first future blockout should therefore preserve measured anchors and explicit route hypotheses, then record how Long Feud's own movement changes the result. The [reconstruction guide](RECONSTRUCTION_GUIDE.md) defines that process.

## Relationship to the other research and specifications

- [Map items](../map-items/README.md) explains stations, power sources, defenses, repair and damage interactions. It supplies the equipment semantics that a mission placement alone cannot establish.
- [Weapons and equipment research](../weapons/README.md) explains the historical tools that affect routes, base pressure and area denial.
- [Stations and loadouts](../STATIONS_AND_LOADOUTS_SPEC.md) and [weapons and combat](../WEAPONS_AND_COMBAT_SPEC.md) remain the implementation contracts for the current build. Historical numbers or layouts in this folder do not silently override those chosen rules.
- [Tribes reference research](../TRIBES_REFERENCE_RESEARCH.md) covers the earlier station, loadout and movement research. [Original Tribes research](../ORIGINAL_TRIBES_RESEARCH.md) provides broader historical context.

## Source and reproduction policy

The [source ledger](sources.json) records archive URLs, archive/file SHA-256 fingerprints, screenshot reference URLs and version caveats. Original `.mis`, `.ted`, `.vol`, `.dsc`, game textures and archive screenshots remain external research inputs. This folder contains original analysis and diagrams plus selected factual measurements; it does not vendor the original game assets.

Historical maps changed between releases. For example, the preserved [version 1.2 patch notes](https://tribesarchive.org/t1/patches/1-2/) record Broadside spawn changes and changes to Dangerous Crossing's boundary and objects. The numeric records here are therefore tied to their exact archived inputs, not an unspecified universal version of each map.

To reproduce the measurements, obtain the five archives from the ledger, extract each into an external folder named for its map slug, and run the included text-only extractor. Rebuild the diagrams from the committed JSON with the separate renderer. Full commands and acceptance checks are in [RECONSTRUCTION_GUIDE.md](RECONSTRUCTION_GUIDE.md).
