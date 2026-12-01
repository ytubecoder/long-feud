# Broadside — suspended fortresses and vertical assault

**Research dossier, 1 December 2026. Future map inspiration; no map implementation is authorised by this document.**

Broadside contributes a distinct pattern to Long Feud: two inhabited fortresses suspended close enough to pressure one another, with the flag contest continuing through several levels inside each structure. Its defining feature is the transition between exposed flight and confined vertical combat. Preserve that relationship when adapting its appearance or proportions.

## Identity, version and confidence

| Field | Finding |
|---|---|
| Reference game | Original **Starsiege: Tribes**, two-team base Capture the Flag |
| Mission | `Broadside`, archived as `Broadside.MIS` |
| Historical setting | Deus Sanguinius; clear; midday; briefing specifies five captures [B1] |
| Primary geometry evidence | Object placements and asset references in the archived mission; see [extracted data](data/broadside.json) and [placement diagram](assets/broadside-layout.svg) |
| Archive provenance | The Exiled library entry 2094, labelled “Tribes 1.8 / Capture The Flag”; updated 23 May 2009. This is an archive category, **not proof of an untouched retail revision** [B1] |
| Specific warning | This mission contains the customised marker labels “The Exiled base” and “The Bannished base”. Its geometry is useful evidence for this archived version; its bytes are not certified retail originals |
| Confidence | High for recorded coordinates/counts; high for the two-fortress identity; incomplete for terrain cross-sections, collision dimensions, interior connections and exact patch ancestry |

The 1.2 patch notes, dated 5 February 1999, record moving Broadside respawns away from the flag and lower entrance and adding exterior/hillside positions. Spawn layout therefore depends on version; keep that distinction when comparing old recordings. [B3]

## Verified spatial structure

### Exterior and terrain

The mission references two main interiors, `acommand.0.dis` and `acommand.1.dis`, plus two separate floating pads for each side. The archive screenshot shows large, angular suspended structures above steep green-and-brown terrain. A broad balcony projects from the nearer hull; an opening sits high on its sloped upper section. A roof sensor and equipment are visible against a pale sky. The image establishes these visible forms, not a complete floor plan or terrain survey. [B1] [B2]

The flag locations are approximately **270.297 native horizontal units apart**. The bases have different yaw and elevation values, so the supplied mission should not be described as an exact mirrored layout. Between the lowest floating-pad origins and the upper pads is about 20 vertical units on each side. Their origins sit substantially below the flag origins. These are staged approach objects, rather than a continuous bridge. [B1]

The 1999 guide independently identifies lower and rooftop entrances and describes the floating platforms as a heavy-armour approach. That corroborates multiple approach heights, without supplying entrance dimensions. [B4]

### Interior and flag placement

The flag is associated with a cargo-shaped interior (`BEScargo2.0.dis` or `DSScargo2.0.dis`) inside the main base assembly. Its origin lies above the lowest station origins and below upper stations and rooftop equipment. **Do not move the flag onto the roof or an open field when adapting this pattern.** The mission also declares two moving lifts per base, using `elevator8x4` and `elevator6x5` datablocks and movement paths. [B1]

Equipment positions identify a genuinely stacked interior. Each side has inventory stations at four different heights and ammunition stations at three heights. Two generator objects share an upper interior height; a solar panel and mortar turret are higher again. These coordinates establish vertical distribution, but do not establish that every station height corresponds to a separate full floor. Slopes, partial landings and object-origin offsets still require the original interior mesh or an in-game walkthrough. [B1]

### Measured reference table

Coordinates below retain the mission's **X/Y horizontal plane and Z vertical axis**, in native source units. Flag home coordinates use `originalPosition`; the slightly different saved `position` values remain in the companion data. Structure positions are **asset origins**, not their centres, floor levels or bounding boxes. [B1]

| Feature | Team 0 | Team 1 |
|---|---|---|
| Flag home `(X, Y, Z)` | `(-196.751, -212.394, 196.129)` | `(-466.907, -221.125, 189.194)` |
| Main interior origin | `(-182.177, -208.289, 180.895)` | `(-479.876, -215.625, 174.000)` |
| Main interior rotation Z, recorded value | `2.04193` | `-2.04178` |
| Lower floating-pad origin | `(-236.802, -162.154, 130.072)` | `(-398.528, -184.288, 125.429)` |
| Upper floating-pad origin | `(-233.629, -181.161, 149.875)` | `(-420.000, -180.810, 145.000)` |
| Inventory-station origin heights | `180.894, 189.895, 204.394, 218.141` | `174.000, 183.000, 197.417, 211.250` |
| Generator origin heights, two objects | `213.564, 213.564` | `206.750, 206.750` |
| Solar-panel / mortar-turret origin height | `224.896 / 224.896` | `218.000 / 218.000` |
| Pulse-sensor origin height | `229.168` | `222.274` |
| Plasma-turret origin | `(-232.125, -204.481, 185.208)` | `(-429.672, -211.764, 178.000)` |
| Spawn markers | `16 start + 16 Random` | `16 start + 17 Random` |

Derived from the flag-home coordinates: horizontal distance **270.297**, spatial distance **270.386**, Team 1 minus Team 0 elevation **−6.935**. The mission's environment settings are `visibleDistance = 600` and `hazeDistance = 400`. Its `MissionCenterPos` fields are `x=-827, y=-717, w=1000, h=1000`; these are recorded mission-region parameters, not a measured terrain boundary. The terrain object itself begins at `(-3072, -3072, 0)`. [B1]

| Installed element | Count per side | Reconstruction significance |
|---|---:|---|
| Main fortress / floating pads | 1 / 2 | Large interior destination with intermediate exterior landings |
| Inventory / ammunition / command stations | 4 / 3 / 1 | Services distributed vertically |
| Generators / solar panel | 2 / 1 | Multiple infrastructure targets |
| Indoor / plasma / mortar turrets | 1 / 1 / 1 | Distinct interior, balcony and high-level threats |
| Pulse sensor | 1 | High silhouette and exposed infrastructure |
| Repair-pack pickups | 2 | Local repair access |
| Moving lifts | 2 | Explicit vertical traversal machinery |
| Vehicle stations | 0 identified | No vehicle-service object in this archived mission |

Counts describe authored objects. They do not by themselves establish power wiring, line of sight, turret coverage, usable floor area or what a particular server mod enabled. [B1]

## Route topology

![Broadside mission object placement](assets/broadside-layout.svg)

The placement diagram is a survey of point origins. The following graph is a **conceptual route-family diagram**, combining the documented approach levels with an interior destination. It deliberately leaves internal door, stair and lift connections unresolved.

```mermaid
flowchart TD
    G["Terrain and rally hills"] --> P["Two staged floating pads"]
    P --> L["Lower approach"]
    G --> A["Airborne approach"]
    A --> R["Roof approaches"]
    L --> I["Stacked fortress interior"]
    R --> I
    I --> F["Internal flag"]
    F --> I
    I --> E["Exterior escape"]
    E --> G
    E --> A
```

For a later capture session, distinguish at least four route families: terrain-to-lower-entry, terrain/pads-to-upper-entry, base-to-base aerial transfer, and flag-to-exterior escape. Record both directions and both sides; neither equal flag spacing nor similar assets proves equal journey difficulty.

## Gameplay analysis — interpretation

**The attack has two resource budgets.** An attacker first spends energy and exposure time reaching a useful entrance, then needs health, ammunition and movement options inside. The data's stacked service locations make “reached the fortress” an intermediate event. A Long Feud adaptation should preserve a meaningful interior path between arrival and flag contact, while keeping its exits learnable.

**Vertical height changes the value of an explosive impulse.** A blast can remove an attacker from a landing or launch a carrier toward a lower escape. That is a particularly strong fit for Long Feud's specified disc, grenade and mortar jumps. The consequence must come from consistent collision and blast simulation; a visual platform without matching collision would destroy this relationship. This is a proposed application of the existing combat contract, not a claim that the original map required a particular jump technique.

**Visible infrastructure creates a second front.** Rooftop sensor, solar-panel and mortar positions sit above the interior services. That separation lets an exterior fight coexist with the flag fight. Removing all upper equipment would turn the roof into an empty shortcut; filling every exposed surface with cover would erase the original sense of confronting a nearby fortress. The useful design question is whether pressure on the outside creates a temporary entry opportunity.

**Respawn placement can outweigh architectural balance.** The historical spawn revision is evidence that defender return paths mattered. In a future multiplayer version, measure time from each valid spawn to the flag, each doorway and exterior interception positions. Respawning directly in a carrier's exit path can make an apparently multi-route base function like a closed trap.

**Skiing belongs to the approach and recovery terrain.** The floating structures are not substitutes for a valley. Terrain still provides launch heights, rally positions and recovery after a fall, but the central identity is a vertical base assault. Treat this as a later complement to Relay Valley's terrain-readability work.

## Future Long Feud reconstruction brief

This section is **proposed design**, not an original-game measurement. It does not supersede [NEXT_BUILD.md](../NEXT_BUILD.md), the [station/loadout contract](../STATIONS_AND_LOADOUTS_SPEC.md), or the [weapon/combat contract](../WEAPONS_AND_COMBAT_SPEC.md).

### First blockout

1. Import the measured anchor skeleton into an editor-only reference layer. Initially try **one native horizontal unit per Long Feud world metre**; this is a proposed scale convention. Centre the flag pair and rotate their connecting axis to the desired level axis. Convert native Z into the engine's vertical coordinate explicitly. Preserve source coordinates separately.
2. Start with a **270.3 m flag separation** and approximately **6.9 m relative elevation difference** under that convention. Keep the two pad heights and the station/flag/roof ordering. Tune scale only after measuring travel with Long Feud's actual suit and energy values.
3. Use an original fortress mesh. For an initial disposable blockout, try a roughly **60 × 60 m main body with 45 m of vertical structure**, exterior balconies extending beyond it, and **12 × 12 m landing pads**. These are provisional working sizes; replace them when collision extents are surveyed. The recorded plasma-turret positions must remain on supported geometry.
4. Provide a lower entry, upper access, an internal flag chamber and a legible connection between them. Begin with passages at least **6 m wide and 5 m clear high**, subject to player-capsule and camera checks. These are proposed accessibility values, not claimed Tribes doorway dimensions. Preserve both lift locations as design requirements; decide functional lifts versus a documented simplification only during implementation planning.
5. Reserve the original equipment locations. Implement services under Long Feud's timed station rules. Generators, sensors and autonomous turrets remain future systems until separately scoped; recording their historic locations does not authorise adding their simulation now.

### Art and readability

Keep the recognisable silhouette hierarchy: broad suspended body, projecting landing, smaller upper structure, roof equipment and detached lower pads. Use Long Feud materials and cyan/amber objective cues. Give each vertical destination a readable light or material transition. Across the gap, doorway openings should remain distinguishable from dark decorative recesses.

The under-base terrain needs directional texture and visible ridges so a falling or accelerating player can judge height and speed. Keep contrast on actual landing edges. Clouds, atmospheric depth and distant terrain can supply scale, while close platform boundaries remain clear. Copy neither the original texture files nor faction insignia.

### Future acceptance captures

For each suit, capture approach, flag touch and escape from both bases. Demonstrate one recoverable failed landing, one reliable low-energy return route and predictable blast displacement at a pad edge. Compare pure movement times before combat is enabled. Then assess spawn-to-interception times and whether a single defender can cover every usable entrance without repositioning. Record a result rather than assuming a preferred outcome.

## Missing measurements and capture checklist

- **Interior meshes:** recover or inspect `acommand.*.dis`, cargo platforms and floating-pad meshes. Measure floors, ramps, doorway openings, balconies, collision extents and actual lift endpoints.
- **Terrain:** extract height data with a documented scale and orientation; sample cross-sections from each rally hill through both pad sets. Object origins cannot reveal clearance above the ground.
- **Walkthrough:** capture every entrance from outside and inside, then a continuous path from each entrance to the flag and back. Annotate any locked or team-dependent mechanism actually encountered.
- **Version check:** compare this file with a known installation/patch and identify whether the customised labels are the only edits. Preserve this dossier's hash as the exact source used meanwhile.
- **Runtime behaviour:** verify spawn selection, service dependencies, lift timing and any mission-area penalty in the original executable. These are not fully resolved by placement data.

## Source ledger

| ID | Source and scope |
|---|---|
| B1 | [The Exiled: Broadside archive entry](https://library.theexiled.pwnageservers.com/file.php?id=2094), [mission package](https://library.theexiled.pwnageservers.com/download.php?id=2094). Briefing and downloaded `Broadside.MIS` provide the numeric/object evidence. Archived named mission; not certified pristine retail. |
| B2 | [Archive screenshot](https://library.theexiled.pwnageservers.com/upload/Tribes/Maps/server/1.8/CaptureTheFlag/broadside.jpg). Viewed for visible exterior form only; no inferred dimensions. Linked, not copied into the repository. |
| B3 | [Tribes 1.2 changelog, 5 February 1999](https://tribesarchive.org/t1/patches/1-2/), “Modified Missions”. Historical spawn-layout change; contemporary notes preserved by a modern archive. |
| B4 | [Joe Grant Bell, *Tribes: Prima's Official Strategy Guide* (1999)](https://oldgamesdownload.com/manual/starsiege-tribes-windows-strategy-guide-english/), printed pp. 130–131. Limited corroboration of entry heights and platform approach; not used as a dimensional survey. |

**Source pin:** `Broadside.MIS`, 45,494 bytes; SHA-256 `438e73851083ea40ad1a0881c34dee13ab96362f41daada83573c59432614a8d`. Download examined 1 December 2026. Original game binaries, textures and interior meshes are not included here. The companion JSON and diagram contain extracted factual placement data and original documentation.

[B1]: https://library.theexiled.pwnageservers.com/file.php?id=2094
[B2]: https://library.theexiled.pwnageservers.com/upload/Tribes/Maps/server/1.8/CaptureTheFlag/broadside.jpg
[B3]: https://tribesarchive.org/t1/patches/1-2/
[B4]: https://oldgamesdownload.com/manual/starsiege-tribes-windows-strategy-guide-english/
