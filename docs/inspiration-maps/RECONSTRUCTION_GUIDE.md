# Using the map archive for a future build

**Status: research and preparation.** No map loader, playable recreation, runtime terrain or gameplay change is included in this archive. Read the individual [map dossiers](README.md) before treating any proposed dimensions or routes as a source fact.

## Evidence levels

| Label | Meaning | Appropriate use |
|---|---|---|
| Measured source fact | A value read from the pinned mission export or calculated from its coordinates | Flag and object anchors, hierarchy, mission bounds, counts, source environment settings |
| Corroborated description | A visible feature in an identified historical image, original developer testimony or a cited period description | Overall form, visible surface character, qualitative base access and landmark identity |
| Interpretation | A gameplay consequence inferred from layout and known mechanics | Likely exposure, support value, tactical tradeoffs and route hypotheses |
| Proposed adaptation | A deliberately new Long Feud design choice | New proportions, material treatment, route tuning and simplified equipment |
| Unresolved | Data not established by the inspected sources | Exact terrain slopes, doorway sizes, collision meshes, source-runtime behavior or route timing |

The source mission exports place assets; they do not contain the geometry of every referenced `.dis` interior. Their terrain files are compressed binary resources. This research records terrain character and useful anchors, but has not decoded and calibrated those heightfields or measured original collision geometry. The diagrams must not be used as contour maps or floor plans.

## Data schema

Each `data/<map>.json` has the following sections:

| Field | Contents and limits |
|---|---|
| `source` | Exact mission/archive hash, retrieval URL and variant caveat |
| `coordinate_contract` | Source axes, units, flag-home rule and interpretation limits |
| `environment.mission_rectangle` | Source `x`, `y`, `w`, `h`; minimum corner plus extents |
| `environment.terrain` | Terrain object origin, visible/haze distances, gravity vector and drag; these are source values, not a new Long Feud tuning file |
| `environment.weather` | Rain, wind and intensity when authored; absence is not a full weather-engine audit |
| `environment.source_capture_limit` | The mission's score-limit assignment, retained for historical reference |
| `derived` | Home flags, Euclidean separation, signed height difference and count summaries |
| `objects` | Selected spatial facts for every object with a position, excluding the terrain object which is stored above |

Each object has a `source_line`, stable `line-<number>` identifier, class, source name, full group path, case-normalized team group, category and XYZ position. Asset names, raw rotation values, data-block identifiers and selected authored properties are included where present. Repeated object names are common; use the line identifier and hierarchy instead of treating the name as unique. Original property values such as `destroyable` and `powerCount` are authored metadata, not a proof that an inspected script/engine version enforces a particular runtime behavior.

The extractor preserves raw source Euler values without assuming an import order. Structure positions are asset origins. Pickups, turrets and services have their own placement origins. No fixed offset between an asset origin and its usable floor or collision surface is assumed.

For flags, `home_position` comes from `originalPosition`; `position` retains the saved snapshot location. Historical flags sometimes have a small saved offset or state such as `atHome=false`. Do not import a saved carrier, damaged state, capture counter or training completion as the initial state of a fresh match. `serialized_match_state_ignored` identifies several ignored flag-state fields; it is not a complete serialization of every discarded property.

The `team_group` value records hierarchy only. It does not build the original engine's power network or infer team ownership for neutral-group objects. In particular, physically neighboring equipment is not necessarily connected to the same power group. Refer to [the equipment reference](../TRIBES_REFERENCE_RESEARCH.md) before assigning behavior.

## Coordinates and scale

The archived missions use **X/Y horizontally and Z vertically**. Source positive Y is plotted upward, with no claim that it is compass north. Keep native units until a later movement calibration establishes a deliberate scale.

A suitable proposed basis conversion to the game's Y-up coordinate system is:

```text
x_LF = scale * (x_T1 - origin_x)
y_LF = scale * (z_T1 - origin_z)
z_LF = scale * -(y_T1 - origin_y)
```

This is a handedness-preserving basis change, followed by translation and uniform scale. It is a proposed conversion, not an implemented importer. Choose and record an origin, normally the midpoint between home flags. Apply the same transform to flags, geometry, pickups, terrain, spawns and collision. Transform complete orientation bases; do not merely swap Euler components. First verify the source Euler convention against an asymmetric visible structure.

Start a research blockout at `scale = 1` to retain proportions, then measure travel in Long Feud before deciding whether to change scale. A terrain scale factor alone does not reproduce original skiing, air control, jump jets, weapon impulse or fog. Original visibility settings should be retained as reference values, then independently assessed against Long Feud's readability requirements.

If an adaptation later changes horizontal and vertical scale independently, record it as a deliberate design deviation after this uniform baseline. Nonuniform scaling changes slopes, launch angles and travel costs; it is not a neutral coordinate conversion.

## Future reconstruction sequence

1. **Choose the intended variant.** Record whether the target is the exact pinned archive, another verified historical release, or an original adaptation. For another release, obtain and fingerprint its files before changing measured anchors.
2. **Capture terrain and interior geometry.** Inspect a working original client or a verified decoder/import pipeline. Capture a top-down plan, terrain profiles along at least three proposed routes, flag-floor heights, entrance apertures, roof access, collision boundaries and service activation positions. Use each dossier's specific checklist.
3. **Create a neutral blockout.** Place both flags, major structure origins and route-defining landmarks. Establish traversable surfaces from captured geometry. Use simple original meshes and explicit collision; leave visual polish until the movement routes work.
4. **Validate the coordinate conversion.** Check a non-symmetric landmark, source rotations and vertical placements. A wrong axis sign can produce a plausible-looking mirrored map while moving support structures to the wrong side of the run.
5. **Measure route behavior.** For each class, record outbound time, flag approach speed/height, energy at pickup, return route, recovery after a missed landing and exposure near services. Test both directions; source asymmetry must not be erased by assumption.
6. **Add equipment semantics deliberately.** Select stations, power, defenses and repair rules from the approved Long Feud contracts. An archived equipment count does not automatically authorize importing every historical system into the first playable version.
7. **Apply Long Feud art and readability.** Use the established material palette, outpost forms and objective colors while preserving ski routes, useful sightlines and colliding geometry. Fog, lighting and surface scale must help the player perceive gradient and speed.
8. **Keep a measured change log.** Record every deliberate deviation: geometry, flag/service offset, visibility, equipment count and route timing. Update the map's adaptation section so the next agent can tell which differences are intentional.

## Reproduce the committed measurements

Use Python 3.10 or newer. Download the five archives linked in [sources.json](sources.json), verify their SHA-256 fingerprints and extract them outside the repository:

```text
/path/to/research-inputs/
  broadside/            Broadside.MIS and companion archive files
  dangerous-crossing/   DangerousCrossing.mis and companions
  snowblind/            Snowblind.mis and companions
  stonehenge/           Stonehenge.mis and companions
  raindance/            Raindance.MIS and companions
```

From the repository root:

```sh
python3 docs/inspiration-maps/tools/extract-missions.py /path/to/research-inputs
python3 docs/inspiration-maps/tools/render-layouts.py
```

The extractor uses only Python's standard library, reads mission text without executing scripts, rejects unknown syntax and refuses a mission whose hash does not match the ledger. The diagram renderer additionally requires Matplotlib. Use an existing research environment with Matplotlib installed; no game dependency is added. Optional `--output` arguments allow comparison in a scratch folder, and `render-layouts.py --preview-dir /path/to/previews` writes PNGs for visual inspection without adding them to the repository.

Expected extraction totals are Broadside **172**, Dangerous Crossing **98**, Snowblind **89**, Raindance **118** and Stonehenge **85** spatial records. Check that every map has exactly one home flag for each team, that the recorded flag separation matches its dossier, and that source equipment/spawn counts match the listed hierarchy. Preserve observer markers separately from player spawn groups. Broadside's four lift paths and their triggers remain in the JSON even though the 2D diagrams do not show their vertical motion.

## Acceptance before a future map is called playable

- Terrain and structure collision agree with rendered surfaces; flag and service access are possible at player scale.
- Three useful approach/return routes are measured where the map supports them. A bridge or flag-to-flag line is not assumed to be the only route.
- Both directions and all intended classes are checked. Asymmetric source placements remain deliberate and documented.
- Flag capture, station occupancy, resupply interruption, destruction, repair and power outages follow the selected contracts.
- Spawns have room to move and do not place players inside structures, below terrain or directly in unavoidable blast traps.
- Explosive jumps preserve predictable impulse and cost health; the map's playable boundaries and ceilings tolerate the intended trajectories.
- Final screenshots, route measurements and remaining uncertainties accompany the implementation. No original art asset or exact source-game runtime fidelity is implied by an inspired reconstruction.
