# Review evidence and limitations

**1 December 2026.** This record distinguishes evidence for the research, checks of the design artifacts and work that still requires the implemented game.

## Research review

Three parallel research tasks examined Tribes 1/Vengeance, Rivals and Midair. Their dossiers record actual manual-page/image/video inspection, pinned code paths, primary-source URLs and known gaps. The [comparison](COMPARISON.md) preserves edition distinctions, especially original Midair versus Community Edition/Midair 2 and campaign versus multiplayer Vengeance.

An independent read-through of the Tribes 1 and Rivals dossiers checked source IDs, local references and version boundaries. A sample of pinned code, official guide and release-note links returned substantive content. This is a bounded source audit, not a claim that every historical client behavior was exercised.

## Contract review

The recommendation and event catalog were reviewed against the current A/B code, station/combat contracts and the later plans. Corrections incorporated into the final design include:

- An interrupted Medkit remains consumed.
- Refit preserves absolute HP clamped to the new maximum, separately from normalized energy.
- Spawn/restart preset application is distinct from station refit during an ongoing attempt.
- The Repair drill has a separate objective/result/restart flow and no flag-run timer.
- The later drain-lance practice target needs its own actual energy gauge.
- JETS reflects funded thrust rather than merely held input.
- Practice-target destruction is adapted once per target life; the display reads game.hits rather than incrementing from a toast.
- Outgoing hit confirmation excludes self damage and unrelated players' attacks.
- Medkit disappearance alone does not establish successful healing completion.
- An already-equipped station request reports supplying without inventing a refit or cooldown reset.
- Event IDs, ordering, age limits and reconnect watermark have explicit, bounded semantics.

## Design preview

[mockup.fragment.html](mockup.fragment.html) is the editable source. [build_review.py](build_review.py) produces the local [mockup.html](mockup.html). It has nine scenario choices, a local chat example, a contrast-backplate toggle and a station-refit example that retains 78 HP and 64% energy while increasing maximum HP to 150.

All names, scores, consumable counts and match clocks are **illustrative fixtures**, not capacities or defaults to copy into gameplay. Notification states remain visible so their positions can be inspected; their production lifetimes are defined separately. The background is original project concept plate 07, not a capture of the implemented level. The preview reflows into stacked information at narrow widths; that is a documentation layout, not a tested portrait multiplayer scheme.

Static checks cover HTML structure and referenced controls, JavaScript syntax, generated-preview consistency, local links and whitespace. No public runtime or simulation file is changed.

### Browser limitation

The executor has Playwright but no working Chrome/Chromium executable. The installed Chromium command points to a missing binary; the official Playwright browser download was rejected by the network with HTTP 403. The available cloud browser could not connect to the isolated local preview server. Therefore **no browser-rendered screenshot, interaction pass or responsive-layout pass is claimed for this preview**.

The included HTML remains available for local review and the in-conversation preview. Code inspection is not a substitute for visual inspection. In particular, essential rendered glyph size, contrast against changing terrain, overlap at 200% text, ultrawide anchors, touch reach and focus/pointer-lock behavior remain implementation/review gates.

## Required implementation evidence

The [UI plan](../plans/PLAN_HUD_AND_UI.md) requires real WebGL 2 captures of the finished interface on bright slopes and dark interiors, meaningful state/input tests, and an updated standalone export. Exercise the combined cases in [EVENT_CATALOG](EVENT_CATALOG.md), not just isolated widgets. Do not mark the UI or accessibility work complete because the documentation mockup opens.
