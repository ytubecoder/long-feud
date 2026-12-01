# Project guidance

Read `README.md`, `docs/DEMO_SPEC.md` and `docs/HANDOFF.md` before changing the game. Read `docs/SETTING.md` before introducing lore. The setting is provisional original fiction; historical Tribes material belongs in `docs/ORIGINAL_TRIBES_RESEARCH.md`.

For visual, asset or presentation changes, read `docs/ART_DIRECTION.md` and `docs/ART_PIPELINE.md`, then the relevant plate in `docs/ART_CATALOG.md`. Treat the paintings as composition and material references; they do not establish measured geometry, new gameplay or final faction insignia.

- `public/` is the complete public website. Keep all player-facing files there, using relative URLs. Keep design notes, tests, credentials and backend-only material outside it.
- Edit the modules in `public/`; `public/standalone.html` is a generated convenience export. Regenerate it after runtime changes with `npm run export -- public/standalone.html`.
- Keep `physics.js`, `terrain.js` and `game.js` independent of the renderer/DOM. Preserve fixed simulation ticks, shared terrain triangles, momentum and jump-edge semantics.
- Keep visual dressing separate from simulation. Preserve readable ski routes and cyan/amber objective cues. Solid scenery must be unreachable outside the playable area or have matching collision; decorative lights may be explicitly non-solid.
- Reuse versioned local art assets. Record new concept images in `public/art/manifest.json` and their prompts/provenance in `docs/`; update the gallery and consuming pages together. Keep accessible site navigation available when WebGL is unavailable.
- Read the scope before expanding it. Multiplayer, AI, base systems and exact Tribes physics are subsequent work, not existing features.
- Use `npm test` for simulation changes. For rendering or control changes, inspect the browser and report exactly what was verified and any environment limitation.
- The GitHub Pages workflow deploys only `public/` from `main` after tests pass. Preserve repository visibility and any existing protection rules.
