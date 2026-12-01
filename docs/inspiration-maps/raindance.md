# Raindance — original Tribes inspiration dossier

**Status:** research and future reconstruction brief; no level implementation is requested by this document. Research snapshot: 2026-12-01.

**Design value:** exposed flag towers beside compact service bunkers, separated by rolling terrain and a deep central crossing. The bridge makes the middle memorable, while jets and slopes permit other approaches. Flag defense, service denial, and control of the crossing are related but spatially distinct jobs.

## 1. Identity and evidence quality

| Field | Baseline used here |
| --- | --- |
| Game and mode | **Starsiege: Tribes / Tribes 1**, two-team base CTF |
| Primary artifact | `Raindance.MIS` and `raindance.dsc` in The Exiled's original-named archive, file **2018** [R1] |
| Archive classification | Serverside maps / Tribes 1.8 / Capture the Flag; archive upload dated 2009, not a claimed creation date |
| Archive SHA-256 | `9cfe9527fb3f0c06c7122dd8bc0076ecbd473c631a7ec4b616c3f8be51edaae1` |
| Archive contents | `Raindance.MIS`, `raindance.dsc`, `Raindance.ted`, `Raindance.vol` |
| Source data and drawing | [Extracted measurements](data/raindance.json), [coordinate layout](assets/raindance-layout.svg) |

The mission provides high-confidence object placements, types, team associations, and environment settings. Original-game screenshots corroborate the external base arrangement and bridge. A developer interview independently describes the original service bunker. The archive has not been proven byte-identical to a retail-disc mission; interior clearances and complete ski routes are not reconstructed merely by reading object origins.

Keep this baseline separate from **Raindance LT**, Tribes 2 remakes, and **Tribes: Ascend**. In particular, Ascend's class terminology and its described basement/floating-platform generator arrangement are not evidence for the T1 floor plan. The original mission does contain shape names with `floatingpad` in them; a name alone does not establish an Ascend-style room layout. [R1] [R6]

## 2. Verified layout

### A cluster at each end, not one all-purpose fortress

The main axis runs largely along source **Y**, with Team 0 at lower Y and Team 1 at higher Y. Each team has a separate `BETower2` flag tower and an `esmall2` service building. The flags sit approximately **40–42 source units horizontally from their inventory stations**. Both teams also have a vehicle station and a vehicle pad in the surrounding cluster, supported by additional shapes. [R1]

The flag is therefore an external objective distinct from the service room. The archive screenshot and original-game view show a tall, narrow flag structure next to a broad, low bunker with sloping outer walls and a large opening. The vehicle structure occupies another nearby position; it is not the flag's pedestal. [R2] [R3]

The service cluster contains one inventory station, one ammo station, one command station, one main generator, and a repair-pack pickup per side. Their Z coordinates differ significantly. For example, Team 0 has the inventory at Z=18, generator origin at Z=13.75, command station at Z≈28, and repair pickup at Z≈8.34. These are model anchors, not measured floor elevations. They rule out treating all objects as a single flat outdoor terminal row, but do not establish the exact stairs or room boundaries. [R1]

In a 2001 interview, original Tribes interior artist Tom Van Velkinburgh described redesigning the Raindance base for a proposed sequel to make occupation by attackers harder. He contrasted that redesign with the original's single-room bunker. This supports a concentrated, vulnerable service space; it does not imply a completely flat interior or establish a particular entrance count. [R4]

Two `ForceField` static-shape records also appear in the original mission, one per team. Their collision, visual behavior, and connection to power need in-engine verification. Do not silently replace them with a remembered later game's doorway system. [R1]

### The middle and its defenses

The mission explicitly groups an `expbridge` shape under `Bridge & Miscellany`. Its origin is near the map's middle, between two objects named `Bridge Plasma Turret`, one belonging to each team. There are also detached observation/support shapes and seven placed rock interiors outside the main base clusters. [R1]

An original-game screenshot from below the bridge shows a tall open truss crossing a steep dry gulch, with playable ground underneath and rising banks. Bell's contemporary overview confirms the central bridge-and-gulch arrangement and the separation between exposed flag towers and nearby service bases. [R3] [R5]

Each team has **three fixed turrets** in this archive: a base plasma turret, a bridge plasma turret, and a rocket turret. Each also has a base pulse sensor. These are distributed assets, not six guns piled onto two flag stands. The higher-Y team's rocket turret, for example, is around Y=494 while its flag is around Y=641; the opposite rocket turret is around Y=131 while its flag is around Y=22. [R1]

The archive's description identifies rain and midday. The environment uses lush-world resources, and the screenshots show grass, exposed soil, low hills, and a gray-green sky. The description contains conflicting planet labels: a metadata field names Tombaugh V while the briefing names Tawa Mangahela. This dossier does not resolve that lore discrepancy by guessing. [R1] [R2] [R3]

## 3. Measured reference

Coordinates use the mission's **X/Y horizontal plane and Z vertical axis**. Values are source units, not an asserted meter conversion. Flags use `originalPosition`; structure coordinates are asset origins, not extents or deck surfaces. [R1]

| Anchor | Team 0: lower-Y side | Team 1: higher-Y side |
| --- | --- | --- |
| Flag home XYZ | `(-221.812, 21.7952, 38.7079)` | `(-379.16, 640.783, 52.8115)` |
| Service-building origin XYZ | `(-256, 24, 19)` | `(-344, 611.397, 26.4375)` |
| Inventory XYZ | `(-248.3, -7.70615, 18)` | `(-337.481, 643.145, 25.4375)` |
| Main-generator XYZ | `(-256.231, -7.94454, 13.75)` | `(-344.145, 643.875, 21.1022)` |
| Bridge-plasma-turret XYZ | `(-258.322, 190.093, 55.5015)` | `(-317.667, 385.235, 52.9242)` |
| Vehicle-pad XYZ | `(-289.067, 29.9708, 22.5064)` | `(-285.722, 618.696, 35.1526)` |
| Flag → inventory, horizontal | `39.65` | `41.75` |

| Map measurement | Value and meaning |
| --- | --- |
| Horizontal flag separation | **638.67**; straight-line plan distance, not skiing distance |
| Flag elevation difference | Team 1 is **14.1036** higher |
| Bridge origin XYZ | `(-291.563, 296.679, 41)` |
| Bridge Z rotation | `-0.279231` radians in the source; exact rendered orientation depends on the source convention |
| Mission-area fields | `x=-700`, `y=-100`, `w=850`, `h=900` |
| Terrain object transform | Position `(-3072, -3072, 0)`, rotation `(0, 0, 0)` |
| Visibility settings | `visibleDistance=450`, `hazeDistance=200` |
| Authored score limit | `8` captures |

The mission rectangle does not measure the full terrain resource or certify a hard gameplay boundary. Likewise, the bridge's origin Z is not its deck height. The JSON is the appropriate reference for all individual objects; this table selects anchors useful for planning.

![Raindance mission-object layout; consult the accompanying data for provenance and coordinate conventions.](assets/raindance-layout.svg)

## 4. Gameplay analysis — interpretation

### What the bridge does

The bridge supplies a recognizable crossing and an elevated surface through a terrain depression. It should not be interpreted as the only legal connection between the two sides: a game with jets and skiing permits movement through and around the terrain beneath it. Holding the bridge can shape exposure and access without turning the map into a corridor shooter.

The useful route families are a bridge/deck crossing, a lower gulch crossing, and lateral approaches over the surrounding hills. These are analytical categories, not a claim to have measured canonical competition routes. A lower crossing spends altitude and may require energy to regain the opposite bank. A higher crossing exposes a player but can preserve a cleaner trajectory. A flank may take longer yet approach the external flag at a favorable angle. Terrain profiles and actual movement tests must determine which options work in Long Feud.

### Why the base is more than the flag

The roughly 40-unit separation between flag and inventory creates two attack tasks. A fast carrier can interact with the flag without occupying the service room; a heavy attacker can disrupt equipment while another player prepares a grab. Defenders must decide whether to remain near the objective or protect the resources that allow the team to recover.

The developer's redesign comment makes base occupation a documented weakness worth studying. A contemporary player's account also describes a heavy entering a Raindance base, using mortars, and reinforcing the position with a deployed inventory. Treat that as evidence of an available tactic, not a measured win rate or proof that every match used it. [R4] [R7]

For a future adaptation, retain a service room that can be contested, but test how defenders regain it. If explosive damage, respawn timing, and station placement let one attacker suppress every recovery attempt indefinitely, the copied layout has not automatically produced good play in the new ruleset. A second recovery route, protected spawn approach, or another resupply option may be appropriate. Any such change should be documented as an adaptation.

### Distributed assets and readable speed

Bridge guns, base guns, and rocket turrets imply different priorities. Removing a bridge turret can improve a crossing without opening the flag directly; destroying home equipment affects a different area. Reserve these relationships in the graybox even if Long Feud introduces functional defenses in stages.

The original visual references give useful terrain cues: grass and bare soil break up the hills, the bridge fixes a scale reference, and large isolated structures provide parallax. Long Feud should strengthen those cues at high speed. A continuous featureless slope, even in the correct general location, loses the sense of descent, crest, and acceleration that makes the layout interesting.

## 5. Future Long Feud reconstruction brief — proposed

### Spatial scaffold

Start with the shared reconstruction guide's **uniform scale of 1** in a source-unit graybox, recentered and rotated into Long Feud's axes. Preserve vertical relationships while establishing that baseline. A later **proposed 640 m horizontal flag separation** is a new tuning parameter, not a historical unit conversion; its uniform scale would be `640 / 638.67385`. Adjust vertical scale independently only as a recorded later adaptation supported by skiing and jet-energy tests.

Preserve these relationships before fine detail:

1. Two exposed flag structures, each separated from its service bunker by approximately **40 m in the proposed graybox**.
2. One compact service space per team, with spatially distinct inventory, ammunition, power, and repair positions. Implement only the services supported by the eventual game rules.
3. A central terrain depression crossed by one elevated bridge, with traversable terrain below and viable lateral approaches.
4. Separate positions for base defense, crossing defense, and longer-range defense.
5. A nearby vehicle area on each side, reserved as a recognizable site even if vehicles are deferred.

Use the original placements to set relative priorities, not to infer unknown mesh dimensions. As provisional construction parameters, test a **12–16 m usable bridge deck** and **15–25 m clearance over the lowest central route**. These are Long Feud hypotheses. The final span must follow the reconstructed banks, and the underside must remain collision-safe for an airborne player. Set flag-platform clearance from the actual player capsule and the fastest intended pickup trajectory.

### Terrain, buildings, and art

Author terrain profiles first: launch slope from each home region, descent into the middle, opposite-bank climb, and at least one broad flank. Avoid adding bumps simply to imitate a noisy heightmap. Each convex crest should have a readable landing beyond it, or an intentional reason to slow down. Keep the bridge silhouette visible as a navigational anchor from useful approaches without covering the whole map in guidance rails.

Restyle the bridge and bases as Long Feud infrastructure: graphite load-bearing frames, pale ceramic shells, sparse cyan/amber ownership marks, and violet mineral terrain with exposed bands describing slope. Rain can become thin wind-driven precipitation or mineral mist, provided it does not hide the immediate gradient. The art should follow [ART_DIRECTION.md](../ART_DIRECTION.md) and the [readability specification](../RELAY_VALLEY_READABILITY_SPEC.md), while the building shapes preserve the separation of flag, service, and vehicle sites.

Reserve sound contrast for navigation: open wind in the gulch, a short bridge resonance on contact, a quieter bunker interior, and unambiguous flag and station cues. These proposals belong under the existing [audio specification](../AUDIO_SPEC.md); this dossier adds no sound assets.

### Acceptance criteria for a later build

- A player can identify the enemy flag, service bunker, and bridge as different destinations from a moving approach.
- Both sides have a practical route above or across the depression and another through or around it. Record time, energy spent, and exposure for each.
- A flag pickup can lead into an understandable escape slope; a missed pickup has a recoverable landing rather than hidden geometry.
- Explosive boosts and knockback produce consistent outcomes on deck, banks, and flag platforms. The collision mesh must agree with the visible mesh.
- Destroying or occupying a service area creates pressure, while defenders retain a tested recovery sequence.
- Compare Team 0 and Team 1 traversal costs explicitly. The source positions and elevations are not a perfect mirror.

## 6. Remaining survey and capture checklist

Before aiming for a faithful reconstruction, measure the bridge's actual deck width, end positions, underside clearance, rail collision, and bank contact. Capture a profile underneath it and along both flanks. An object origin cannot answer these questions.

Walk each service bunker and record exterior openings, internal ramps, generator and repair access, spawn approaches, and the two `ForceField` objects' behavior. Confirm the flag tower's pickup surface, accessible gaps, and support shape interaction. The same asset family can be placed or embedded differently on the two sides.

Finally, record representative routes with light, medium, and heavy equipment: normal crossing, low-energy return, high-speed flag approach, mortar-pressure position, and explosive-assisted exit. Record route coordinates and timing along with the footage. Verify mission differences against a known original installation before calling the result an exact recreation. The evidence here supports a concrete topology-led graybox now; exact historic ski lines require that additional survey.

## 7. Source ledger

| ID | Source and pin | What it supports / limitation |
| --- | --- | --- |
| R1 | [The Exiled: Raindance, file 2018](https://library.theexiled.pwnageservers.com/file.php?id=2018), [ZIP](https://library.theexiled.pwnageservers.com/download.php?id=2018); SHA-256 above | Primary mission and description data: placements, named groups, assets, environment, and score limit. Not a proven retail-disc hash. |
| R2 | [Archive screenshot](https://library.theexiled.pwnageservers.com/upload/Tribes/Maps/server/1.8/CaptureTheFlag/raindance.jpg) | Exterior cluster and terrain character. Linked only; no screenshot copied into the repo. |
| R3 | Androidarts, [original-game screenshot account](https://www.androidarts.com/starsiege/TribesInstall.htm); named views [Raindance.png](https://www.androidarts.com/starsiege/Raindance.png), [Raindance2.png](https://www.androidarts.com/starsiege/Raindance2.png) | Direct visual evidence for bunker exterior and under-bridge terrain. Other unlabeled screenshots on that page are not assumed to be Raindance. |
| R4 | Bytor, [interview with Tom Van Velkinburgh and Craig Maitlen](https://tribaloutpost.com/dynamix/interview), September 2001; question about T1 remake maps | Primary developer recollection of the original bunker and proposed `SlamDance` redesign. The unbuilt redesign is excluded from geometry. |
| R5 | Joe Grant Bell, *Starsiege: Tribes — Prima's Official Strategy Guide* (1999), printed pp. 141–142, [preserved guide](https://oldgamesdownload.com/manual/starsiege-tribes-windows-strategy-guide-english/) | Brief contemporary corroboration of overall layout; no pages or extended prose reproduced. |
| R6 | [Tribes: Ascend / Raindance](https://wiki.theexiled.pwnageservers.com/index.php?title=Tribes%3A_Ascend%2FRaindance) | Version-disambiguation source only; excluded from T1 geometry. |
| R7 | [Ars OpenForum, “Bwahaha! Tribes is way fun!”](https://arstechnica.com/civis/threads/bwahaha-tribes-is-way-fun.1066477/), June 2000 discussion | Firsthand period account of heavy base occupation and reinforcement, not a controlled balance study. |

[R1]: https://library.theexiled.pwnageservers.com/file.php?id=2018
[R2]: https://library.theexiled.pwnageservers.com/upload/Tribes/Maps/server/1.8/CaptureTheFlag/raindance.jpg
[R3]: https://www.androidarts.com/starsiege/TribesInstall.htm
[R4]: https://tribaloutpost.com/dynamix/interview
[R5]: https://oldgamesdownload.com/manual/starsiege-tribes-windows-strategy-guide-english/
[R6]: https://wiki.theexiled.pwnageservers.com/index.php?title=Tribes%3A_Ascend%2FRaindance
[R7]: https://arstechnica.com/civis/threads/bwahaha-tribes-is-way-fun.1066477/
