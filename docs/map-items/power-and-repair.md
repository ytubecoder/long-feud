# Power, damage, destruction and repair

**Historical reference, with an explicit Long Feud boundary.** Sources are pinned in [sources.md](sources.md). Original internal damage is accumulated damage, whereas Long Feud's specification uses remaining HP. Translating the names without translating the direction of the scale would invert the rules.

## 1. Power is a relationship between mission groups

In E, `GameBase::updatePowerCount` searches the object's group and ancestor groups for active generators. `generatePower` propagates a source's contribution through its own group and descendants. Consumers track a count of contributing sources. This is a hierarchical mission relationship, not a distance radius, a nearest-generator selection or a physical cable simulation. [E-power](sources.md#e-power)

This yields three useful consequences:

- A source in an ancestor group can affect several nested installations, even if it is distant or hidden.
- Multiple sources in the same relevant hierarchy provide redundancy. Removing one contribution does not imply that the consumer's total power count becomes zero.
- Two neighboring pieces of equipment can belong to different power arrangements. Flattening the mission hierarchy loses that distinction.

These are deductions from the source propagation, not proof that every original mission uses a complex network. Inspect the actual `.mis` grouping for each map. Team membership and power grouping are also separate concepts; changing an object's team is not the same operation as rewiring it.

```mermaid
flowchart TD
  G1["Generator A"] --> P["Group power count"]
  G2["Solar source B"] --> P
  P --> S["Station power gate"]
  P --> T["Turret power and recharge"]
  P --> R["Sensor activation"]
  D["Independent equipment damage"] --> S
  D --> T
  D --> R
```

The diagram explains a possible redundant domain; it is not the equipment arrangement of every researched map.

## 2. Generators and solar panels

| Data block | Shape identifier | Raw `maxDamage` | Behavior in inspected scripts |
|---|---|---:|---|
| `Generator` | `generator` | 2.0 | Generator callbacks. |
| `SolarPanel` | `solar_med` | 1.0 | Same generator class and callbacks. |
| `PortGenerator` | `generator_p` | 1.6 | Same generator class and callbacks. |

On activation, the generator contributes power; on disable/deactivate it withdraws that contribution. Destruction also invokes the disabled path and a damage explosion. Repairing back to enabled activates it again. The inspected solar definition has no daylight, weather, angle-of-sun or variable-production calculation. A solar panel's name and appearance are not evidence of a day/night production simulation. [B-static, `Generator::*`, named data blocks](sources.md#b-static)

`PortGenerator` is a map-equipment data block. Its name does not establish that ordinary base loadouts contain a portable-generator backpack; the inspected full inventory and deployable pack catalog do not list one. Mods may add that ability. [B-static](sources.md#b-static), [B-station](sources.md#b-station), [B-item](sources.md#b-item)

## 3. Condition state machine

Let `D` be accumulated damage, `M` the object's `maxDamage`, `a` its disabled ratio and `b` its destroyed ratio. E's `StaticBase` defaults are **a = 0.5**, **b = 0.75**. [E-static](sources.md#e-static)

| Condition | Source test | Consequence |
|---|---|---|
| Enabled | `D < a × M` | Structurally enabled; function can still require power, ownership, resources or activation. |
| Disabled | `a × M ≤ D < b × M` | Deactivates and stops normal use. |
| Destroyed | `D ≥ b × M` | On entering this state, damage is set to `M`; destruction callback runs. |

“Destroyed at 75%” refers to **damage accumulated**, not 75% remaining health. The state change to full damage is consequential: a shot crossing the destruction threshold creates more repair work than stopping just short of it. Repairs then reduce damage through the same boundaries; the object stays destroyed until below `b × M`, remains disabled until below `a × M`, and becomes enabled only below that threshold. [E-static, `updateState`, `setState`](sources.md#e-static)

The three deployed sensor definitions explicitly override the ratios to **0.8 / 1.0**. Do not apply those ratios to every deployable: the remote station and turret definitions do not make that same override. [B-sensor](sources.md#b-sensor), [B-station](sources.md#b-station), [B-turret](sources.md#b-turret)

Examples derived from the default E thresholds and matching data blocks:

| Equipment | Disable at raw damage | Enter destruction at | Damage after destruction transition |
|---|---:|---:|---:|
| Generator, `M=2` | 1.0 | 1.5 | 2.0 |
| Fixed station, `M=1` | 0.5 | 0.75 | 1.0 |
| Remote inventory, `M=0.25` | 0.125 | 0.1875 | 0.25 |
| Motion sensor, `M=0.4`, explicit 0.8/1.0 | 0.32 | 0.4 | 0.4 |

These are source-derived examples, not measured kill counts. Shields, damage types, team scaling and object-specific behavior must be applied before predicting weapon shots required.

## 4. A wreck can persist or disappear

`StaticBase` defaults `deleteOnDestroy` to false. A permanent object can therefore remain and return through the repair states. The deployable-creation calls pass a true deletion flag; E schedules deletion **0.5 seconds** after destruction for those objects. A remote item should not be assumed to remain as an indefinitely repairable wreck. [E-static](sources.md#e-static), [B-item, deployment constructors](sources.md#b-item)

Keep `deleteOnDestroy` distinct from authored `destroyable`. The latter is serialized as an object field and exposed in the editor as an indestructible setting, but the inspected damage-dispatch snippets do not fully establish its enforcement in every source path. Preserve it as mission metadata and verify behavior in an identified executable. An object named “station” is insufficient evidence that it must always be attackable. [E-shape](sources.md#e-shape)

Destruction callbacks can cause nearby damage rather than merely change a mesh. `calcRadiusDamage` derives blast radius, damage and force from object size and clamps each to specified bounds; generators, stations, sensors and turrets call it with different limits. A later simplification can omit secondary blasts, but that is a deliberate behavior change. [B-static](sources.md#b-static), [B-station](sources.md#b-station), [B-sensor](sources.md#b-sensor), [B-turret](sources.md#b-turret)

## 5. Repair, including who can be repaired

The original Repair Pack supplies a Repair Gun, while Repair Kit and Repair Patch are distinct recovery items. Long Feud's separate hand-held Repair and Medical tools are a custom split. See [the existing reference research](../TRIBES_REFERENCE_RESEARCH.md#4-repair-pack-repair-gun-repair-kit-and-repair-patch) and [the combat contract](../WEAPONS_AND_COMBAT_SPEC.md).

In the pinned repair path, the beam checks an eye line of sight with `boltLength = 5`. Terrain/interior geometry blocks the query but is not itself a repair target. A different ShapeBase target can receive an added automatic-repair rate of **0.1**; self repair adds **0.05**. Release subtracts that contribution. Multiple beams can contribute to the same accumulated rate. Repair does not require the target to be powered. [B-repair](sources.md#b-repair), [E-repair](sources.md#e-repair)

Neither the inspected native acquisition path nor `RepairBolt::onAcquire` checks that the target shares the repairer's team. **Friendly-only repair is therefore a Long Feud rule, not an established restriction of this original source path.** When the initial acquisition chooses self repair, that activation remains in self mode; changing away from an already acquired external target releases the trigger. This is more specific than an unrestricted beam that automatically snaps among every nearby ally. [E-repair](sources.md#e-repair)

Do not convert rate constants into exact wall-clock restoration claims without testing the original update loop. E's static update invokes damage processing with 0.03, while the automatic-repair branch contains a fixed 0.032 multiplier; energy availability and release behavior add further conditions. The code establishes accumulated repair and state recovery, but nominal script rates alone are not a timed executable experiment. [E-static](sources.md#e-static), [E-shape](sources.md#e-shape)

## 6. Powered equipment shields

Fixed sensors and most fixed turrets set shield strength to **0.03** and energy recharge to **10** while powered; their disabled/unpowered paths remove shield strength and recharge. The rocket turret's power callback uses recharge **14**. The remote turret explicitly initializes shield strength to zero and recharges at **5** independently of fixed power. [B-sensor](sources.md#b-sensor), [B-turret](sources.md#b-turret)

The structural shield routine treats available absorption as energy multiplied by strength. Damage beyond available absorption reaches the structure after emptying that energy. The strength is modified by damage type: shrapnel ×0.5, mortar ×0.25, blaster ×2.0. Thus, “mortar ignores all turret shields” is not the formula in these inspected scripts. The lower mortar absorption factor makes it effective, but sufficient stored energy can still absorb damage. [B-static, `StaticShape::shieldDamage`](sources.md#b-static)

A power attack can therefore remove both function and defensive regeneration without directly damaging every consumer. Restoring power does not erase structural damage, and repair does not restore the team's purchasing account. Preserve those distinctions in any later design.

## 7. Teams and ownership

The preserved default team damage scale is zero. Fixed generator/station damage uses that configurable scale, and outside tournament mode its friendly-damage path caps accumulated damage just short of the disabled threshold. Turrets and sensors use their own team-scaling handlers; deployed turrets, cameras and deployed sensors are specifically exempted from the fixed-equipment scaling branch. A blanket “all friendly equipment is immune” rule would not describe those scripts. [B-game](sources.md#b-game), [B-static](sources.md#b-static), [B-sensor](sources.md#b-sensor), [B-turret](sources.md#b-turret)

Capture-and-hold `TowerSwitch::onCollision` accepts a living player, transfers its containing group recursively to the new team, and updates relevant spawn/objective bookkeeping. This is a mission-mode mechanism, not general permission to use enemy inventory stations. Turret ownership changes also eject an operator who no longer matches. [B-objectives](sources.md#b-objectives), [B-turret](sources.md#b-turret)

## 8. Other powered map items and Long Feud choices

The original lift callback sends an unpowered elevator to waypoint zero. The door callback responds to power loss by starting its open behavior. Neither should be summarized as “all moving equipment freezes when power fails.” `PoweredElectricalBeam` changes visibility on power events; various antennas, displays, crates and flag-stand shapes have their own static data and may be scenery or objective supports rather than functioning sensors/stations. Verify the actual class and callbacks. [B-moveable](sources.md#b-moveable), [B-static](sources.md#b-static)

Long Feud v1 intentionally uses a simpler station lifecycle: 600 HP, operation above zero until destroyed, a repairable persistent wreck, and reactivation at 150 HP after destruction. It has no power domain or purchasing economy. Those numbers and the hysteresis rule remain in the [station contract](../STATIONS_AND_LOADOUTS_SPEC.md); importing T1's 50%/75% damage thresholds would conflict with it.

For a later power milestone, propose explicit domains with redundant sources, separate condition/power feedback, immediate service interruption on the final source's failure, and deterministic restoration. First demonstrate repair without power, power without repair, and redundant-source failure. Add solar visual variants only after deciding whether they have identical rules or a new production mechanic.
