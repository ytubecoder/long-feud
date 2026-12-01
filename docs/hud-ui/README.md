# HUD and GUI research archive

**Completed research and recommended design, 1 December 2026.** This package examines all major on-screen and supporting interface elements in Tribes 1, Tribes: Vengeance, Tribes 3: Rivals and Midair, then defines an original Long Feud interface for a coding agent to build.

**Updated 2 December 2026:** [the transparency review](TRANSPARENCY_REVIEW.md) replaces nearly opaque live-HUD cards with crisp floating instruments and light local backing. It records the reference evidence, adjustable background-opacity treatment and separate opened-menu defaults.

## Start here

1. [Recommendation and complete UI contract](../HUD_AND_UI_SPEC.md) — default layout, resources/equipment, persistent flag state, messages, menus, accessibility, data boundaries and acceptance.
2. [Coding-agent implementation plan](../plans/PLAN_HUD_AND_UI.md) — start with the current solo exercise, then integrate actual stations/arsenal and separately gated multiplayer services.
3. [Cross-game comparison](COMPARISON.md) — what each reference contributes, what remains uncertain, and why each Long Feud decision was selected.
4. [Current UI audit](CURRENT_UI_AUDIT.md) — pinned to 3727faff; HP, disc jumping/ammunition and Medkit already exist. The current run clock is not a match clock.
5. [Event/copy catalog](EVENT_CATALOG.md) — exact recommended strings, priorities, lifetimes, deduplication, snapshot/event boundaries and regression scenarios.
6. [Interactive design review](mockup.html) — nine illustrative states over the existing Relay Valley concept plate. Open from a local checkout; this is documentation, not the shipped game.
7. [Transparency review](TRANSPARENCY_REVIEW.md) — original/modern reference comparison, background-versus-foreground separation and revised surface-opacity choices.

## Historical dossiers

| Game | Evidence and boundaries |
|---|---|
| [Starsiege: Tribes](research/tribes-1.md) | Original manual diagram, pinned native HUD/GUI implementation and base scripts; separates stock evidence from modern custom HUDs |
| [Tribes: Vengeance](research/tribes-vengeance.md) | Original manual and pinned UnrealScript; separates campaign, multiplayer and declared-but-unused components |
| [Tribes 3: Rivals](research/tribes-3-rivals.md) | Inspected official gallery/video frames and dated developer updates; identifies differing pre-release build footers |
| [Midair](research/midair.md) | Original 2018–2019 primary captures plus separately labelled Community Edition/Midair 2 evolution |

Each dossier inventories health/energy, weapons/ammunition/consumables/packs, aim and damage, kills/deaths, flag states and announcements, chat/quick communication, score/time, markers/tactical information, loadouts/stations, respawn/spectator, results and settings. Unverified details are explicitly marked. Primary-source ledgers record URLs, versions, capture dates/pages/frames and inspection limits.

No historical game client was installed or played. No original-game screenshot, music, texture, font or source code is vendored here. Primary media remains linked; preserved community source trees are evidence with stated version limits, not certified retail dumps.

## Recommendation at a glance

- Keep the terrain and aim region clear.
- Keep live HUD foreground crisp over shallow, feathered backing; adjust background opacity independently from text/icons and opened menus.
- Put match context above and survival/equipment below.
- Keep **YOU HAVE THE ENEMY FLAG** visible for the entire possession.
- Separate local results, objective alerts, combat feed and chat.
- Distinguish HP from shared energy, selected items from independent utilities, and equipped loadouts from queued station presets.
- Provide readable defaults, adjustable scale/contrast/motion and reliable focus handling.
- Gate each surface on real game state. The solo exercise never invents opponents, chat or a match countdown.

These are design choices. They do not copy another game's slot limits, balance, scoring rules, station lifecycle or respawn system. Long Feud's existing 3/5/4 slots, one pack, intrinsic jets, absolute-HP refits, consumed Medkits and explosive movement remain authoritative.

## Review the proposed appearance

The interactive review includes **solo skiing, flag carrying, a kill with low health, blocked capture, station refit, Repair drill, chat, scoreboard and solo death**. Station refit demonstrates 78/100 HP becoming 78/150 HP while energy stays 64%; it does not implement a real station. Messages and clocks are frozen illustrative snapshots; actual lifetimes come from the event catalog.

The backdrop is the project's existing original [Reading the Descent plate](../../public/art/images/07-reading-the-descent-v1.png), catalogued in [ART_CATALOG](../ART_CATALOG.md). A painted backdrop cannot establish actual in-game contrast or movement feel.

The revised live backing starts at an 18% opacity peak and fades to transparent edges. The 0–60% background slider changes that layer only; high contrast temporarily uses 95% local backing and preserves the saved value. Active chat, stations, scoreboard and menus have separate treatments. These are Long Feud starting values, not measured settings from the reference games.

Editable source: [mockup.fragment.html](mockup.fragment.html). Generated local preview: [mockup.html](mockup.html). Rebuild with:

```sh
python3 docs/hud-ui/build_review.py
python3 -m http.server 8080 --bind 127.0.0.1
```

Then open `http://127.0.0.1:8080/docs/hud-ui/mockup.html`. The preview uses local files and makes no API requests. Its chat input appends text only inside the preview. It sends no messages.

See [review evidence and limitations](REVIEW_NOTES.md) for the checks actually performed. Production acceptance still requires real WebGL 2 captures, moving gameplay, input/focus review and the device/size checks in the implementation plan.

## Coding-agent dispatch

Start with **UI-0 → UI-1 → UI-2 → UI-3 → UI-10** in the [plan](../plans/PLAN_HUD_AND_UI.md). This provides a useful current-game checkpoint without waiting for multiplayer. Coordinate shared HUD/input/audio files with gameplay agents; later feature adapters must use their actual interfaces and keep unsupported controls hidden.

This change is research, specification and a documentation preview. It does not replace the current runtime HUD.
