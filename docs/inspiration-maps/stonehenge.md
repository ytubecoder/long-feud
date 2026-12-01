# Stonehenge — separated flag towers around a central monument

**Research reference, 1 December 2026. No map implementation is commissioned by this document.**

Stonehenge is useful for studying a compact battlefield where the flag, resupply position and forward defensive emplacement are separate places. A large central structure interrupts the direct relationship between the bases. The future Long Feud version should preserve that spatial problem before adding decorative complexity.

## 1. Identity, provenance and confidence

The target is **Starsiege: Tribes / Tribes 1, base Capture the Flag, Stonehenge**. The measured reference is the original-named package in The Exiled's server-side “Tribes 1.8 / Capture The Flag” archive: `Stonehenge.mis`, `.dsc`, `.ted` and `.vol`. The catalogue category is provenance, not proof of an untouched retail-release build. The package is an archived snapshot; its mission data specifies **eight captures**. Do not silently replace it with a later remake or assume that every server used that score limit. [S1]

The description identifies Septa Scarabae IV, midday, fog and rain. The mission instantiates rain, a gray sky and a lush-world palette. Its fixed assets and coordinates are directly inspectable; internal door dimensions and terrain samples require further decoding or an original-client inspection. [S1]

The period guide corroborates detached flag towers, nearby opposing compounds, and a large central structure that conceals approaches. [S3] This is the only guide-derived layout summary in this dossier; the numerical analysis below comes from the mission package.

**Exclude from this baseline:** `StonehengeLT`, `StonehengePUB`, `Stonehenge_2 0 0 5`, `Stonehenge_The_Awakening`, Tribes 2 conversions and Tribes: Ascend's Stonehenge. The Ascend reference explicitly describes a remake and has its own classes, equipment and base arrangement. It is not evidence for the original mission's station count or geometry. [S4]

## 2. Layout measurements

See [the extracted mission data](data/stonehenge.json) and [the measured placement diagram](assets/stonehenge-layout.svg). The diagram plots object anchors, not recovered building footprints or walkable routes.

All coordinates in this section use **original T1 `(x, y, z)`**, with `z` vertical. Distances are in original mission units. Flags use their canonical `originalPosition` home coordinates; other anchors use stored positions. A uniform unit conversion belongs in the eventual importer; do not interchange T1 `y` with Long Feud's vertical axis.

| Quantity | Measured reference | Interpretation limit |
|---|---:|---|
| Mission rectangle fields | `x=75, y=125, w=600, h=600` | Rectangle metadata; not the complete terrain resource extent |
| Flag separation, horizontal | **447.145** | Straight-line anchor distance, not skiing route length |
| Flag separation, 3D | **447.464** | Includes vertical difference |
| Team 1 flag above Team 0 flag | **16.907** | The two ends are not elevation mirrors |
| Flag to mean inventory-station position, Team 0 / 1 | **37.152 / 37.706** horizontally | Quantifies the separation of flag and service tasks |
| Inventory pair spacing, Team 0 / 1 | **17.162 / 16.576** | Station-anchor distance; not a room width |
| Haze start / visible distance | `150 / 290` | Original presentation settings; not a recommended competitive visibility limit |
| Gravity vector | `(0, 0, -20)` | Original mission field, not a new Long Feud physics requirement |

### Critical anchors

| Element | Team 0: Blood Eagle | Team 1: Diamond Sword |
|---|---|---|
| Flag | `(209.128, 267.857, 124.969)` | `(551.625, 555.319, 141.876)` |
| Flag-tower interior origin | `(208.803, 267.305, 100.945)` | `(552.583, 556.706, 117.837)` |
| Service-base interior origin | `(238.185, 293.888, 91.0549)` | `(530.125, 519.966, 105.918)` |
| Generator | `(222.757, 293.844, 125.044)` | `(545.796, 523.332, 139.916)` |
| Inventory station 1 | `(236.011, 278.383, 125.044)` | `(518.694, 523.252, 139.916)` |
| Inventory station 2 | `(249.414, 289.102, 125.044)` | `(529.647, 535.694, 139.916)` |
| Plasma turret | `(360.344, 294.054, 121.751)` | `(492.750, 408.723, 118.266)` |
| Indoor turret | `(208.284, 267.254, 134.970)` | `(551.654, 555.342, 151.848)` |
| ELF turret | `(237.945, 293.707, 131.853)` | `(530.383, 518.764, 146.650)` |
| Medium pulse sensor | `(219.964, 269.935, 140.942)` | `(551.265, 545.017, 157.839)` |

An interior's origin is a placement transform, **not its ground contact, roof height, center or bounding box**. For example, each flag is approximately 24 units above its associated flag-tower origin. That does not establish a 24-unit climb from adjacent terrain. [S1; calculated]

## 3. What is physically arranged where

Each end contains two distinct interior assets: a `tank14` instance at the flag and a `tank3` instance at the service equipment. The inventory pair and generator lie together at one elevation, while the flag occupies a separate nearby tower. The service group sits toward the center relative to its flag. The two ends use corresponding asset families, but their transforms and supporting terrain are not exact mirrors. [S1]

There are **two generators, four inventory stations, two plasma turrets, two indoor turrets, two ELF turrets and two medium pulse sensors** in the mission. No vehicle station or separate ammo-station instance appears in the inspected mission. Both teams therefore have the same fixed-equipment inventory in this snapshot, despite differences in placement. These counts do not include player-deployed equipment. [S1]

The indoor-turret anchors are almost vertically above their respective flags, roughly ten units higher. Both are rotated to mount downward. The pulse sensors are higher again and displaced to the side. This provides a strong reconstruction clue: reserve a covered or overhead mounting relationship at each flag tower rather than interpreting the flag as an isolated, uncovered pad. Exact ceilings, openings and collision require the original interior resource. [S1; geometric interpretation]

The ELF turrets are close to the service-base anchors and above the inventory level. The plasma turrets are farther into the field. Two independent `tank7` interiors are positioned near those forward turrets; their mesh bounds still need decoding before declaring their precise platform footprints. [S1]

The central `tank18.0.dis` instance is placed at `(363.407, 426.645, 96.0303)`, yaw `0.819994` radians. The archived screenshot shows a very large lintel-and-upright structure over rounded green/brown terrain, with substantial open space beneath and around it. The same image establishes strong gray atmospheric occlusion and a visibly elevated viewing position; it does not yield reliable dimensions. [S1, S2]

Two neutral repair-pack items sit at `(393.282, 457.714, 160.995)` and `(332.866, 393.194, 161.580)`. Their elevated placement near the central structure suggests an additional reason to occupy its upper area, but the exact supporting surfaces and access paths must be verified. Do not turn that inference into an invented staircase. [S1]

### A useful asymmetry to retain

Take the flag midpoint as origin, the Team 0-to-Team 1 direction as the longitudinal axis, and the perpendicular `(-uy, ux)` as the positive lateral axis. The two plasma-turret anchors fall at approximately `(-90.905, -77.148)` and `(84.232, -74.438)` in that horizontal frame. Both are on the **same lateral side of the flag line**. The central monument's anchor lies near `(-3.318, +22.443)`. [S1; calculated]

Consequently, an automatic “copy one half, rotate it 180 degrees” reconstruction would alter the original arrangement. These anchor positions suggest different pressures on the two side approaches. Actual firing coverage still depends on terrain, turret orientation limits and solid geometry; an anchor plot alone cannot establish line of sight.

## 4. Route topology to preserve

The following is an **analytical route model**, not a claim that the game names or constrains these routes. The playable surface is continuous. Separate flag and service tasks, two side approaches and a high approach are the relationships to investigate.

```mermaid
flowchart TD
  F0["Team 0 flag tower"] --- S0["Team 0 service base"]
  F1["Team 1 flag tower"] --- S1["Team 1 service base"]
  S0 --- C["Central ground and monument"]
  C --- S1
  F0 --- L["Monument-side flank"]
  L --- F1
  F0 --- R["Forward-turret-side flank"]
  R --- F1
  C --- H["Upper monument approach"]
  H --- F0
  H --- F1
```

**Ground approaches:** inspect how surrounding slopes feed a low pass beneath or beside the central monument, then rise toward the separate flag platform. Record continuous contact paths and where a runner must spend jet energy. Do not replace the rolling terrain with a flat courtyard simply because the site is compact.

**Side approaches:** measure both sides independently. One side contains both forward plasma positions in the normalized frame; the other is nearer the monument anchor. Their useful differences may involve cover, preparation distance, exposure and return options rather than equal route lengths.

**High approaches:** the upper structure and elevated pickups invite a height-for-time trade. Test whether reaching that height produces useful exits onto either tower, whether defenders can intercept from the service structure, and whether a missed grab has a survivable recovery line. These are future measurements, not verified cap routes.

**Local circulation:** a defender leaving the flag to refit must cross approximately 37 horizontal units between objective and service anchors. The route must be physically modeled, including doorway access and the return climb. This separation is more important to the map's role than copying a specific wall texture.

## 5. Gameplay analysis

The compact objective spacing limits the time available to react after an attacker becomes visible. The original `290` visibility setting is shorter than the `447` flag separation, while the central structure and landforms can also interrupt sightlines. That combination makes early information valuable. It does not prove that the flags are mutually invisible in every camera position; the original renderer and occlusion must be checked.

A flag defender, a service-base defender and a forward-field defender are guarding different spaces. Preserving that distribution allows attackers to create a diversion at resupply while another player threatens the flag. Merging the room and objective into one bunker would remove much of that decision.

The elevated flag and overhead turret relationship reward accurate approach height and trajectory. A player who reaches the compound at high speed may still miss the pickup plane or be forced into a correction. The Long Feud adaptation should allow a readable, learnable pass rather than introducing arbitrary speed clamps or magnetic flag capture.

The two ends' unequal heights also affect return energy, recovery and mortar sightlines. Preserve the source asymmetry in the first comparison build. If playtests later justify balancing changes, record the change explicitly instead of calling the altered result an exact recreation.

## 6. Future Long Feud construction brief

Use a separate future map package. This dossier is a research input; it does not supersede the active Relay Valley assignment or authorize building a second level now.

1. **Import anchors before architecture.** Begin at source scale with the 600-by-600 mission rectangle and 447.145-unit horizontal flag spacing. Apply the shared T1-to-Long-Feud axis conversion consistently to terrain, interior transforms and gameplay objects. Preserve the 16.907-unit flag-height difference.
2. **Recover or approximate terrain with provenance.** Prefer decoded original height samples. If unavailable at implementation time, use an explicitly proposed heightfield matching the measured anchors and captured ridge/saddle profiles; label it a topology study, not the original heightmap. Record deviations before tuning skiing.
3. **Build three structural families.** Each side needs a separate flag tower and service building; the center needs a large open monument with meaningful occlusion. Retain the separate forward-turret support positions. Reachable tops and all major uprights need consistent player, projectile and blast collision.
4. **Model service circulation.** Preserve separate flag and refit spaces. For the simplified station system, one functional terminal per side may replace the original pair initially; keep enough room to add the second later. That is a Long Feud simplification, not the original equipment count.
5. **Treat power and defenses as dependencies.** Generator networks and automated turrets are outside the current simplified station scope. Record their sockets and intended coverage in the future blockout. Do not claim the original defense balance has been recreated while those mechanics are absent. The original central RepairPack pickups also require an explicit adaptation to Long Feud's tool/Medkit rules.
6. **Adapt the atmosphere for readability.** Use the project's mineral and monumental visual language. Rain and gray haze may carry the reference's mood, but test visibility before inheriting the original fog distances. The silhouette of a player, flag and next landing surface must remain legible.
7. **Run asymmetric route tests.** Measure both directions, each class and the same starting energy. Record time to first grab, usable exit speed, peak height, failed-grab recovery, defender refit-and-return time, and self-damage cost for explosive approaches. Preserve direct walking and ski/air momentum contracts.

## 7. Remaining measurements before a faithful build

| Missing evidence | Required capture or extraction |
|---|---|
| Exact terrain shape | Decode the `.ted` height grid, its spacing and height transform; sample both flag approaches and both flanks |
| Flag tower openings | Original-client views from each approach plus interior collision/mesh inspection; measure opening width, platform depth, overhead clearance and climb height above nearby ground |
| Service rooms | Confirm entrances, ramps/shafts, floor connections and station-facing directions from `tank3` geometry |
| Central monument bounds | Extract `tank18` bounds and solid surfaces; identify where each repair-pack anchor is supported |
| Forward emplacements | Match `tank7` geometry with the plasma anchors, then measure firing arcs and terrain occlusion |
| Spawn behavior | Separate start and random drop groups; inspect both teams' spawn visibility to flags and travel distance to service |
| Original-client rendering | Confirm fog, rain, shadows and visible-distance behavior in an identified T1 build |

The serialized Team 1 flag contains `atHome=false` despite its stored position matching `originalPosition`. Treat this as saved runtime state, not a design instruction to begin with a missing flag. Initialize a clean CTF state in any future import. [S1]

## Sources

- **[S1] Archived original-named mission package.** [Catalogue entry](https://library.theexiled.pwnageservers.com/file.php?id=1914); [canonical ZIP](https://library.theexiled.pwnageservers.com/upload/Tribes/Maps/server/1.8/CaptureTheFlag/Stonehenge.zip). Retrieved 1 December 2026. ZIP: 197,073 bytes, SHA-256 `7c7251486c27f64a612dcef1d65b0efb9b6c0194dcdcf085044b03651cae83cb`. `Stonehenge.mis`: 21,771 bytes, SHA-256 `0fa08daf290b1bf6a0cfb1b17d0cd2994f4491155ba02160fd0f35ad39c15479`. Source for positions, object types, configuration and calculated distances. Retail-release byte identity has not been established.
- **[S2] Archive screenshot.** [Stonehenge image](https://library.theexiled.pwnageservers.com/upload/Tribes/Maps/server/1.8/CaptureTheFlag/stonehenge.jpg), 640 × 480. Retrieved and visually inspected 1 December 2026. Source for the monument/terrain silhouette and fog appearance only. No metric dimensions inferred from this perspective image; original image is not copied into this repository.
- **[S3] Prima's Official Strategy Guide, 1999, printed page 145, Stonehenge.** [Preserved guide](https://oldgamesdownload.com/manual/starsiege-tribes-windows-strategy-guide-english/). Period corroboration of the broad spatial arrangement. The inventory and numeric tables above come from S1, not from a remake description.
- **[S4] Tribes: Ascend/Stonehenge.** [Explicit remake description](https://wiki.theexiled.pwnageservers.com/index.php?title=Tribes%3A_Ascend%2FStonehenge). Used only to identify and exclude later-version details.
- **[S5] Original v1.2 patch notes, preserved.** [5 February 1999 changelog](https://tribesarchive.org/t1/patches/1-2/). Its listed mission changes do not specifically name Stonehenge; this is not proof that the map never changed in another patch.
