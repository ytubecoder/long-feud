# Current HUD and GUI audit

**Audited 1 December 2026 against [3727faff](https://github.com/ytubecoder/long-feud/tree/3727faff3b4244391dbc18b6a57266683cd60e45).** This is a source inspection, not a claim that the proposed interface has been played or that later commits have been inspected. Read the live implementation before dispatching work: another coding agent may have advanced it.

The current game is a **solo movement, disc-jump and flag-return exercise**. Milestones A/B have introduced health, real disc damage/impulse, disc ammunition, a personal Medkit, practice-target health and failed attempts. Earlier research briefs describing the pre-combat demo are historical snapshots; they do not describe this baseline.

## What is already on screen

| Surface | Actual baseline behavior | Consequence for the next UI |
|---|---|---|
| Top bar | Project name, movement-prototype label and Menu/Esc button | Reduce branding during play; identify the actual mode |
| Objective | Recover/return/complete instruction and horizontal distance | Keep durable objective state; explicitly identify a carried flag |
| World marker | One projected HOME/STANDARD label, clamped to screen edges | Preserve edge guidance; future visibility must come from authorized objective data |
| Aim feedback | Static crosshair and brief hit X | Distinguish accepted damage from firing, blocked damage and confirmed destruction |
| Notice | One overwritten text node, 3.2-second default, polite live region | Split objective alerts, local results, refusals and social communication |
| Movement | Speed in km/h; JETS ACTIVE / AIRBORNE / SKIING / ON FOOT | Keep the number but improve motion cues in terrain/audio; HUD alone cannot establish slope |
| Survival | HP value/max and separate HP/energy bars | Retain both. Relabel JET ENERGY to ENERGY when tools/packs consume the same pool |
| Equipment | DISC count, MEDKIT count/healing progress, suit and Energy-pack text | Expand to actual held slots and independent consumables when implemented |
| Run data | Count-up run time and Targets destroyed | Never relabel these as round time or player kills |
| Help/input | Desktop key hints and touch joystick/ski/jet/fire/Medkit controls | Generate hints from active bindings; keep touch actions reachable |
| Menu | Start/resume/restart, three suit choices, sound/volume, instructions, art/lore links | Separate pause/settings from queued equipment editing as stations arrive |
| Failure | WebGL failure/context-loss message with navigation | Retain accessible recovery and navigation |

Evidence: pinned [index.html](https://github.com/ytubecoder/long-feud/blob/3727faff3b4244391dbc18b6a57266683cd60e45/public/index.html), [styles.css](https://github.com/ytubecoder/long-feud/blob/3727faff3b4244391dbc18b6a57266683cd60e45/public/styles.css), [main.js](https://github.com/ytubecoder/long-feud/blob/3727faff3b4244391dbc18b6a57266683cd60e45/public/main.js), [input.js](https://github.com/ytubecoder/long-feud/blob/3727faff3b4244391dbc18b6a57266683cd60e45/public/input.js).

## State and events available now

The renderer can read player HP/max HP, energy as a fraction, velocity, grounded/alive state, suit, disc ammunition, Medkit count/channel, and the solo phase/elapsed time/target-destruction count. All three suit maxima exist: 100/150/200. The initial inventory has 15 discs and one Medkit; the Medkit restores up to 35 HP over two seconds and can be interrupted. This is not an implementation of the entire configured arsenal.

The solo state machine is ready → outbound → carrying → complete, with failed on death. Its timer counts up after leaving staging, pauses with the simulation and freezes on completion/failure. The renderer handles pickup/complete notices and practice-target hit feedback. A single player death fails the attempt; a restart is explicit.

The baseline clears input on pause/focus loss. Keys 1/2/3 still reset into a suit. The approved station contract will remove that behavior and assign 1–5 to occupied held-item slots. Preserve that dependency: a presentation-only patch must not secretly implement class switching through a new menu.

Evidence: pinned [game.js](https://github.com/ytubecoder/long-feud/blob/3727faff3b4244391dbc18b6a57266683cd60e45/public/game.js), [combat.js](https://github.com/ytubecoder/long-feud/blob/3727faff3b4244391dbc18b6a57266683cd60e45/public/combat.js), [weapons.js](https://github.com/ytubecoder/long-feud/blob/3727faff3b4244391dbc18b6a57266683cd60e45/public/weapons.js), [resources.js](https://github.com/ytubecoder/long-feud/blob/3727faff3b4244391dbc18b6a57266683cd60e45/public/resources.js), and [station contract](../STATIONS_AND_LOADOUTS_SPEC.md).

## Missing systems must remain visibly absent

There is no implemented multiplayer round, player-kill credit, team roster, chat transport, voice service, respawn queue, spectator service, inventory station, Shield pack, other firing weapon, command map, sensor network or controllable vehicle at the audited commit. Configuration entries and documentation are not evidence that these systems operate.

The HUD recommendation therefore has two layers:

1. **Build against current state:** health/energy/speed/disc/Medkit, durable objective status, distinct event messages, honest completion/failure panels, settings and input ownership.
2. **Feature-gated adapters:** equipped/queued loadouts and stations; later weapons/consumables/packs; finally authoritative match scores, dual flags, player kills, team chat, scoreboard and observation.

## Problems the recommendation addresses

- A pickup notice expires even though carrying remains important. The current return instruction helps, but an explicit durable carrier badge removes ambiguity.
- One notice slot allows unrelated messages to replace one another. Different consequences need separate priorities and lifetimes.
- Small bars, labels spread across corners, and a large speed numeral create avoidable eye travel. Resources should form one consistent group, with speed secondary to survival and aim.
- Persistent desktop controls occupy terrain. Show concise onboarding hints, then move the full bindings into Help; retain discoverable Menu access.
- Practice-target destruction and eventual player kills need distinct event types, text and scoreboard meanings.
- The menu currently combines class resets and pause. Station refits require a clear Equipped / Next distinction and no instant in-field suit change.
- Text entry does not exist yet. Adding chat requires ownership of input, pointer-lock handling and clearing held actions; simply appending an input box is insufficient.

No implementation, physics tuning, gameplay balance or map geometry is changed by this audit.
