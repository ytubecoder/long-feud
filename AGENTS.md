# Project guidance

Read `README.md`, `docs/DEMO_SPEC.md` and `docs/HANDOFF.md` before changing the game. Read `docs/SETTING.md` before introducing lore. The setting is provisional original fiction; historical Tribes material belongs in `docs/ORIGINAL_TRIBES_RESEARCH.md`, `docs/TRIBES_REFERENCE_RESEARCH.md` and the topic archives `docs/inspiration-maps/`, `docs/map-items/`, `docs/weapons/` and `docs/hud-ui/`. The five inspiration maps and expanded equipment reference are research for later work, not automatic additions to the current build scope. Preserve source provenance and the distinction between historical facts and Long Feud choices.

For the next gameplay/level build, read `docs/NEXT_BUILD.md` and its linked map, station/loadout and weapon/combat specifications. They supersede the prototype's anywhere class-switch and optional-explosion rules. These are implementation assignments, not claims that the systems already exist.

For HUD, GUI, menus or notification work, read `docs/HUD_AND_UI_SPEC.md`, `docs/hud-ui/CURRENT_UI_AUDIT.md` and `docs/plans/PLAN_HUD_AND_UI.md`. The audit is a pinned snapshot; inspect the merged runtime. The design preview is documentation, and multiplayer/chat/scoreboard surfaces require real supporting systems. Preserve equipped versus queued loadouts, absolute HP on refit, consumed Medkits and solo versus match-clock semantics.

For visual, asset or presentation changes, read `docs/ART_DIRECTION.md` and `docs/ART_PIPELINE.md`, then the relevant plate in `docs/ART_CATALOG.md`. Treat the paintings as composition and material references; they do not establish measured geometry, new gameplay or final faction insignia.

- `public/` is the complete public website. Keep all player-facing files there, using relative URLs. Keep design notes, tests, credentials and backend-only material outside it.
- Edit the modules in `public/`; `public/standalone.html` is a generated convenience export. Regenerate it after runtime changes with `npm run export -- public/standalone.html`.
- Keep `physics.js`, `terrain.js` and `game.js` independent of the renderer/DOM. Preserve fixed simulation ticks, shared terrain triangles within the near full-detail ring, ski/air momentum and jump-edge semantics. Coarser terrain beyond that ring is drawing only. Grounded ski-off movement follows directional input immediately; do not reintroduce walking coast. Explosive launches must detach into the airborne path before walking can overwrite their impulse.
- Keep visual dressing separate from simulation. Preserve readable ski routes and cyan/amber objective cues. Solid scenery must be unreachable outside the playable area or have matching collision; decorative lights may be explicitly non-solid.
- Reuse versioned local art assets. Record new concept images in `public/art/manifest.json` and their prompts/provenance in `docs/`; update the gallery and consuming pages together. Keep accessible site navigation available when WebGL is unavailable.
- Original sounds live in `public/audio/v1/` with a manifest and deterministic generator. Keep event/loop audio separate from simulation, unlock playback from a gesture, and regenerate embedded WAVs in the standalone export.
- Read the scope before expanding it. Multiplayer, AI, base systems and exact Tribes physics are subsequent work, not existing features.
- Use `npm test` for simulation changes. For rendering or control changes, inspect the browser and report exactly what was verified and any environment limitation.
- The GitHub Pages workflow deploys only `public/` from `main` after tests pass. Preserve repository visibility and any existing protection rules.

## Commit identity

The user explicitly forbids automated commits using their email address. Use `Long Feud Agent <long-feud-agent@users.noreply.github.com>` for both author and committer. Set the identity explicitly for each commit and inspect both fields before pushing. Do not use a connector commit operation that cannot set both fields, and do not rewrite existing history without a separate request. Authentication may use an authorised repository connection, but it must not determine commit authorship.
