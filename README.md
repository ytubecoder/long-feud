# The Long Feud — Relay Valley

An original browser FPS prototype inspired by the outdoor scale, jump jets and momentum movement of **Starsiege: Tribes (1998)**. The setting concerns spacefaring military communities bound by inherited promises, debts and feuds.

## Play in your browser

**Site target:** <https://ytubecoder.github.io/long-feud/>

**Battlefield concept:** <https://ytubecoder.github.io/long-feud/battlefield/>

**Concept art fieldbook:** <https://ytubecoder.github.io/long-feud/art/>

These addresses are the intended GitHub Pages routes. The site becomes live after Pages is enabled and the **Test and deploy public site** workflow completes successfully. See [deployment instructions and status](docs/DEPLOYMENT.md).

The repository's **`public/` directory is the complete public site**. GitHub Pages publishes its contents at the site root; `/public` does not appear in the browser URL. The workflow uploads only that directory. Design documents, tests and developer tools stay outside the published site.

## Current demo

Cross a 1,024 m valley, recover the amber enemy standard and return it to the cyan home outpost. Ski the slopes, pulse rechargeable jets, switch between three suit weights, and shoot practice targets. The outposts are about 680 m apart.

This is a **solo movement and flag-return exercise**. Multiplayer CTF, enemy combatants, base power, repairs, deployables and vehicles are later milestones. Skiing is a tunable approximation; original Tribes engine fidelity has not been established.

| Input | Action |
|---|---|
| W A S D | Move relative to camera yaw |
| Mouse | Look and aim |
| Space | Jump on a new press; hold to ski |
| Right mouse button or E | Hold for jets |
| Left mouse button | Fire a projectile |
| 1 / 2 / 3 | Light / medium / heavy suit; restart the exercise |
| R | Restart the run |
| Escape or Menu | Pause and release the mouse |

Click **Enter the valley** to begin. The browser needs WebGL 2. If mouse capture is unavailable, drag the scene to look and use E for jets. Touch controls are included, but desktop is the primary tuning target.

Touch the standard near ground level: high overflight does not collect it. The clock starts when you leave home, excludes pauses and freezes on capture. The battlefield concept page is an interactive planning schematic for future team play; generators and support roles shown there are not implemented in the solo demo.

## Read the project

| Document | Contents |
|---|---|
| [Original setting](docs/SETTING.md) | Opening lore, four proposed factions, inherited obligations and the wider game premise |
| [Art direction](docs/ART_DIRECTION.md) | Monumental engineering, skiable landscapes, contemporary equipment and household armies |
| [Concept art catalogue](docs/ART_CATALOG.md) | Five original concept paintings, full-size images, review notes and generation prompts |
| [Original Tribes research](docs/ORIGINAL_TRIBES_RESEARCH.md) | Recovered official website, archive links, historical context and uncertainty |
| [Demo specification](docs/DEMO_SPEC.md) | Complete implementation brief, simulation rules and acceptance criteria |
| [Game vision and roadmap](docs/ROADMAP.md) | Progression from movement demo to networked CTF and base warfare |
| [Developer handoff](docs/HANDOFF.md) | Module boundaries, tuning values, test coverage and outstanding playtest work |
| [Deployment](docs/DEPLOYMENT.md) | Public paths, Pages workflow and setup/recovery instructions |
| [Third-party notices](THIRD_PARTY_NOTICES.md) | Vendored dependencies and licence locations |

The setting is proposed original fiction, not recovered Tribes canon. Historical research and new project fiction are kept in separate documents.

## Repository layout

```text
public/                 Browser-ready site; this is what gets deployed
  index.html            Playable demo entry point
  main.js               Three.js presentation and fixed-step game loop
  input.js              Desktop/touch controls and pause handling
  physics.js            Pure player simulation and suit presets
  terrain.js            Shared mesh/contact terrain
  game.js               Objectives, projectiles and target rules
  styles.css            Game UI
  vendor/               Pinned Three.js modules and MIT licence
  battlefield/          Interactive future-battlefield schematic
  art/                  Concept art fieldbook and five full-resolution paintings
  standalone.html       Optional self-contained export of the demo
  .nojekyll             Static publishing marker
docs/                   Lore, research, specification and development notes
tests/                  Pure simulation and objective checks
tools/                  Optional standalone-export helper
.github/workflows/      Tests and deployment of public/ only
```

## Development

Normal play needs no build step and no third-party runtime requests. All browser dependencies are committed locally.

For local development, from the repository directory:

```sh
python3 -m http.server 8080 --directory public
```

Then visit `http://localhost:8080`. This is an optional development workflow; players can use the hosted site. Directly opening `public/index.html` through a `file:` URL is not supported because it uses ES modules.

Run the checks with Node 22 or newer:

```sh
npm test
```

No package installation is needed for those checks. To regenerate the optional standalone export after changing the source:

```sh
npm ci
npm run export -- public/standalone.html
```

That export embeds the game, styles and Three.js in one file. The editable modules in `public/` remain the canonical implementation. Regenerate the export whenever the game changes so it stays in sync.

## Validation status

All **18 automated checks** passed at the initial repository import: 11 movement/terrain checks and seven objective/projectile checks. The project also received an independent simulation and integration review. A recovery-teleport issue that could complete a carried-flag run was found and fixed.

The available preview browser reported a disabled graphics driver. Its WebGL-unavailable message was verified, but the 3D rendering, mouse-capture gameplay, touch behaviour, frame rate and movement feel still require a real-device playtest. Passing numerical tests does not establish visual quality, original-physics accuracy or multiplayer readiness.

The next milestone is to playtest the hosted valley and tune routes, thrust, ground contact and suit handling. Then test two networked clients with an authoritative server before expanding toward 8-versus-8 CTF.
