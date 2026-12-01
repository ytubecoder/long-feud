# Game vision and roadmap

## Larger game proposal

The Long Feud is a team FPS about fast traversal, coordinated raids and capturing an enemy command standard. Its proposed first complete mode is two-team CTF, initially targeting 8 versus 8, on large outdoor terrain with three armour weights, jets, projectile weapons and equipment bases.

The universe can feel large through competing faction briefings, inherited claims and short campaign histories. A simulated galaxy, persistent economy or progression grind is not required for this experience.

The [original setting proposal](SETTING.md) is the source for the factions and fiction. The [battlefield schematic](../public/battlefield/index.html) shows a possible team layout with runner, assault and support activity. Those are flexible roles, not locked character classes. Generator attacks and forward resupply belong to later gameplay.

## Milestones

| Stage | Deliverable | Evidence needed to advance |
|---|---|---|
| 1. Movement playground | Current solo valley, three suits, jets/skiing, targets and standard return | Numerical tests plus a real-device traversal and visual playtest |
| 2. Movement refinement | Tuned routes, readable terrain, controlled contact/air movement and suit differences | Repeatable enjoyable runs; no recurring snagging, unexplained speed changes or input failures |
| 3. Two-client network trial | Authoritative server, client input stream, prediction/reconciliation and remote interpolation | Two players can traverse and interact under representative latency without pervasive correction or divergent state |
| 4. Small CTF match | Teams, spawns, opposing flag carriers, death/respawn and match scoring | A full match completes and resets, with coherent server authority and readable objectives |
| 5. Armour and combat | Deliberate weapon, health, equipment and movement trade-offs for all suits | Playtest evidence that different jobs matter without eliminating movement freedom |
| 6. Base warfare | Generators, repair, resupply and limited deployables | Base attacks create useful tactical choices without shutting players out of the match |
| 7. Match scale and world | Work toward 8v8, map variety, faction presentation and concise lore | Measured networking/rendering performance and sustained team playtests |

Vehicles, complex AI, persistent territorial war, accounts and progression remain optional subsequent projects. Introduce them only when the core match gives them a clear purpose.

## First network design constraints

Preserve the pure simulation boundary. The server owns player/objective/combat truth; clients send inputs and render predicted motion. Reconciliation must replay recent inputs against authoritative corrections. Remote entities need interpolation, while projectile collision and flag rules must remain server-controlled.

Do not assume a numerical match between two local simulations makes a production network game straightforward. Latency, packet loss, differing tick budgets, bandwidth, reconciliation error and abuse resistance need their own measured prototype.

A historical primary reference is Frohnmayer and Gift, [The TRIBES Engine Networking Model](https://www.gamedevs.org/uploads/tribes-networking-model.pdf). Use it as design background, not a requirement to reproduce its implementation unchanged.
