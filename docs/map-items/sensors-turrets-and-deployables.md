# Sensors, turrets, cameras and deployable equipment

**Reference for original T1 base systems.** Constants belong to the pinned source snapshots in [sources.md](sources.md); Long Feud has not implemented this network. Distances below are source world units, damage is internal damage capacity, and energy is the device's local energy resource.

## 1. Detection, firing and control are different layers

The sensor network decides whether a target is visible to a team. A turret then applies its targeting rules, firing range, orientation limits, terrain/interior visibility and energy requirements. A human operator follows another control path. A circle around a turret is consequently not a complete model of where it can shoot. [E-sensor](sources.md#e-sensor), [E-turret](sources.md#e-turret)

E's ordinary sensor test requires activation, a target within the data-block range, and sufficient target speed if a Doppler threshold is configured. If `castLOS` is true it tests visibility against terrain, interiors, static objects, vehicles and movable objects. The speed comparison uses the magnitude of the target's velocity; it is not a radial approach-speed measurement despite the Doppler name. [E-sensor, `Sensor::detectItem`, `checkLOS`](sources.md#e-sensor)

## 2. Sensor catalog

| Device | Range | Speed threshold | LOS | Suppressible / ping behavior | `maxDamage` |
|---|---:|---:|---|---|---:|
| Large pulse sensor | 400 | 0 | Yes | Suppressible; normal ping. | 1.5 |
| Medium pulse sensor | 250 | 0 | Yes | Suppressible; normal ping. | 1.0 |
| Remote pulse sensor | 200 | 0 | Yes | Suppressible; normal ping. | 1.0 |
| Remote motion sensor | 50 | 1 | No | Explicitly not suppressible; no ping. | 0.4 |
| Remote sensor jammer | 80 | 0 | Yes | Suppression source, not a normal enemy detector. | 0.5 |
| Camera | 50 | 0 | Yes | Explicitly not suppressible; no ping; directional. | 0.25 |

Source: [B-sensor](sources.md#b-sensor), [B-turret](sources.md#b-turret); omitted/default sensor flags are resolved from [E-sensor](sources.md#e-sensor). A zero speed threshold means stationary objects are not excluded by this check. “No ping” is a separate flag from “does not detect”: a motion sensor can reveal an enemy without behaving like a pulse sensor's ping notification.

All three remote sensor data blocks specify disabled/destroyed ratios **0.8 / 1.0**. Other equipment often inherits different defaults; see [power-and-repair.md](power-and-repair.md). Deployed sensor activation uses its deployment callback rather than requiring the fixed base's generator on entry.

### Suppression is conditional, not invisibility

The sensor manager first determines whether a target is inside a suppression field, then stops using suppressible sensors for that target. Unsuppressible sensors remain eligible. After the sensor pass, player detection can also reveal the target to a team. The inspected suppression-list pass has no team filter on which field surrounds an object, so do not assume that a deployed jammer only hides friendly units. [E-sensor, `SensorManager::testObject`](sources.md#e-sensor)

The wearable jammer contributes a 20-unit suppression field while active in B. That is a different object and resource cost from the 80-unit deployed jammer. Its pack rules should be considered alongside [the existing equipment research](../TRIBES_REFERENCE_RESEARCH.md). Neither should be implemented as disabling every enemy turret regardless of external detection. [B-item, `SensorJammerPackImage::*`](sources.md#b-item)

## 3. Fixed and remote turrets

| Turret | Sensor range / separate gun range | `maxDamage` | Energy maximum | Reload field | Projectile / special role |
|---|---|---:|---:|---:|---|
| Plasma | 100 / default | 1.0 | 200 | 0.8 s | `FusionBolt`. |
| ELF | 40 / default | 1.0 | 150 | 0.3 s | Sustained `turretCharge`; additional sustained-fire fields apply. |
| Rocket | 150 / 300 | 0.75 | 100 | Not explicitly set in data block | `TurretMissile`; heat verification. |
| Mortar | 0 / default | 1.0 | 45 | 2.0 s | `MortarTurretShell`; ordinary automatic target selection has no positive range. |
| Indoor | 25 / default | 2.5 | 60 | 0.4 s | `MiniFusionBolt`; speed threshold 2; unsuppressible, no ping. |
| Remote | 30 / default | 0.65 | 60 | 0.4 s | `MiniFusionBolt`; separate deployment and local recharge. |

Source: [B-turret](sources.md#b-turret). Reload fields alone do not establish effective fire cadence: charge, animation, aiming, extension and sustained-fire paths also matter. The commented-out rocket `reloadDelay = 3.5` is not an active constant and is deliberately not reported as its rate.

The ELF data specifies a 750 ms firing interval and energy-rate field 30. Its beam data specifies 0.06 damage and 60 target-energy drain per second. Those fields describe different parts of the sustained weapon; they must be traced together before predicting exact uptime. [B-turret](sources.md#b-turret), [B-repair, `turretCharge`, `Lightning::damageTarget`](sources.md#b-repair)

### Native targeting implications

E's `chooseTarget` selects only eligible player targets through the inspected ordinary path. Eligibility includes an opposing team, alive state, team visibility, range and suitable orientation/LOS. A primary target can receive priority. If `gunRange` is absent, the sensor range is used. This explains why the rocket's 150-unit detection and 300-unit gun values are different capabilities: external team detection can matter beyond its own sensor. [E-turret](sources.md#e-turret)

The mortar turret's zero sensor range gives ordinary automatic selection no positive target range in that path. This supports treating it as manually aimed artillery in this reference. It does not prove every custom mission or modified server restricts it to that behavior.

The rocket script checks a heat factor of at least 0.5, but the B/E verifier signatures differ and E's native caller matches only the E one-argument form. Reproduce a coherent version before asserting exact rocket acquisition behavior. “It fires at anything inside 300” is not supported. [B-turret](sources.md#b-turret), [E-turret](sources.md#e-turret)

## 4. Cameras and manual operation

Camera is a turret-derived observation object with no projectile defined. Its `FOV = 0.707` is tested against a forward-vector dot product. This implies an approximately 45-degree half-angle, about a 90-degree full cone, as a geometric derivation; it is not an angular value of 0.707 degrees. [B-turret](sources.md#b-turret), [E-turret, `Turret::detectItem`](sources.md#e-turret)

The player control path requires matching team, no current operator and enabled condition. Fixed turrets require power and command-station access. Cameras may be controlled without a command station; remote turrets bypass fixed power but still require command access in the inspected script. Ownership change, power loss and condition changes have operator-release handlers. [E-turret](sources.md#e-turret)

For a later game, show the operator's status and where their body remains. A camera that simply reveals an area, a remotely driven view and an automatically firing turret are distinct player interactions even when they share a base class in the original code.

## 5. Deployment rules and field limits

Deployment consumes the corresponding carried pack only after successful placement. The item becomes a team-owned world object and is added to mission cleanup. The original single backpack slot means transporting it competes with energy, shield or repair packs until placement; heavier armor does not create a second pack slot. Armor eligibility is catalog-driven. [B-item](sources.md#b-item); [existing capacity research](../TRIBES_REFERENCE_RESEARCH.md#2-armor-hand-slots-and-the-backpack-slot)

In B, light, medium and heavy can carry camera, motion-sensor, pulse-sensor and deployed-jammer packs. Remote inventory, remote ammo and remote-turret packs are restricted to medium and heavy. This explains an important support role for larger armor independently of its weapon selection. [B-armor](sources.md#b-armor)

| Team-wide deployed item cap | Count |
|---|---:|
| Remote inventory station | 5 |
| Remote ammo station | 7 |
| Remote turret | 10 |
| Camera | 15 |
| Remote pulse sensor | 15 |
| Motion sensor | 15 |
| Remote sensor jammer | 8 |
| Target beacon | 40 |
| Mine | 35 |

Source: [B-item, `$TeamItemMax`](sources.md#b-item). These are default team caps, not carried counts or guarantees that every class may purchase every pack. This table records world-count limits only; detailed mine, beacon and target-laser behavior belongs in the separate weapon reference.

Station, pulse-sensor, jammer and turret placement requires a 3-unit LOS hit on terrain or an interior, a sufficiently upward-facing surface (`normal · up > 0.7`), and clearance. The slope criterion corresponds to under approximately 45.6 degrees from horizontal, calculated from `acos(0.7)`; the original error text calls this “flat” but the mathematical threshold is broader. Clearance uses a query with `1,1,1,1` arguments and tests players, items and static objects. Do not infer a final device footprint from those numbers. [B-item, deployment functions and `checkDeployArea`](sources.md#b-item)

Motion sensors and cameras have a different orientation path: upward, downward or wall-normal alignment is chosen from the hit normal. Do not globally impose the turret's upward-surface restriction on cameras. Their own LOS and clearance checks still apply. [B-item, `MotionSensorPack::deployShape`, `CameraPack::deployShape`](sources.md#b-item)

Remote turrets also enforce local density. The script counts existing remote turrets in query boxes with configured dimensions **50,50,25**, allowing at most two total in that neighborhood, and requires none in a smaller **10,10,10** query. These are box-based limits, not literal spherical 50-unit and 10-unit radii. Confirm the native box-extent convention before rebuilding the placement preview. [B-game](sources.md#b-game), [B-item, `TurretPack::deployShape`](sources.md#b-item)

Deployable turrets recharge at 5 local energy units per second and start without the fixed turret's power-granted shield. Destroyed deployables decrement team counts and, when created with deletion enabled, disappear. Count decrement, removal and replacement need an exactly-once lifecycle; a later importer must not decrement every time it replays a saved damaged state. [B-turret](sources.md#b-turret), [E-static](sources.md#e-static)

## 6. Future Long Feud choices and verification

A small initial defense system should expose a clear chain: sensor detects, turret can aim, shot is unobstructed, local energy can fund the shot. Display separate feedback for unpowered, damaged, depleted and suppressed states. Start with one pulse sensor and one fixed turret before introducing motion sensing, jamming, cameras and remote control. This is a proposal for a later milestone, not a modification of the present station scope.

Before faithful reproduction, record original-client tests for stationary/slow/fast targets, walls, suppression fields with both teams, detection beyond a turret's own range, rocket heat thresholds, manual-control interruption and a crowded deployment area. Recover each turret's model limits and firing-origin offsets; range circles alone cannot establish usable coverage. Decide separately whether Long Feud benefits from the original friendly-fire exceptions and ephemeral deployable wrecks.
