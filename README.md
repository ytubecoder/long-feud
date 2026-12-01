# The Long Feud — Relay Valley

An original browser FPS prototype inspired by the outdoor scale, jump jets and momentum movement of **Starsiege: Tribes (1998)**. The setting concerns spacefaring military communities bound by inherited promises, debts and feuds.

[![Relay Valley concept: broad violet slopes beneath an immense pale industrial installation.](public/art/images/01-relay-valley-v1.png)](docs/ART_CATALOG.md)

*Relay Valley concept study. The game translates its palette and industrial forms into procedural geometry; this painting is not a gameplay screenshot.*

## Play in your browser

**Play the demo:** <https://ytubecoder.github.io/long-feud/>

**Battlefield concept:** <https://ytubecoder.github.io/long-feud/battlefield/>

**Concept art fieldbook:** <https://ytubecoder.github.io/long-feud/art/>

**Illustrated lore guide:** <https://ytubecoder.github.io/long-feud/lore/>

The site is live on GitHub Pages. The [art-integration deployment](https://github.com/ytubecoder/long-feud/actions/runs/46629926590) passed both test and deploy jobs on 1 December 2026. The hosted lore guide and all five gallery images were checked in the browser; the game entry point also loads its WebGL fallback when graphics acceleration is unavailable. See [deployment status and verification limits](docs/DEPLOYMENT.md).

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

## Art in the game and site

The start/pause briefing uses the Relay Valley painting and includes a collapsible study of the three suit weights. The game, illustrated lore guide, art fieldbook and battlefield schematic link to each other. The WebGL-unavailable screen also provides access to those pages.

The live scene takes its mineral terrain colours, warm atmosphere, pale industrial materials and distant relay architecture from the concept set. Monumental scenery remains outside the playable square; the shared terrain and open objective approaches retain the original movement surface. The first-person launcher uses the same ceramic/composite visual language. The artwork's troops, interiors, transports and full armour models remain concept references for later asset work.

Read the [asset production process](docs/ART_PIPELINE.md) before extending the presentation. It maps each plate to an implementation task and defines the scale, traversal, collision, readability and performance checks needed before an asset enters the game.

## Read the project

| Document | Contents |
|---|---|
| [Original setting](docs/SETTING.md) | Opening lore, four proposed factions, inherited obligations and the wider game premise |
| [Art direction](docs/ART_DIRECTION.md) | Monumental engineering, skiable landscapes, contemporary equipment and household armies |
| [Asset production process](docs/ART_PIPELINE.md) | Reference-to-asset workflow, current integration, model briefs and acceptance checks |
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
  world-art.js          Palette, lighting, distant infrastructure and first-person launcher
  input.js              Desktop/touch controls and pause handling
  physics.js            Pure player simulation and suit presets
  terrain.js            Shared mesh/contact terrain
  game.js               Objectives, projectiles and target rules
  styles.css            Game UI
  vendor/               Pinned Three.js modules and MIT licence
  battlefield/          Interactive future-battlefield schematic
  art/                  Concept art fieldbook and five full-resolution paintings
  lore/                 Illustrated public setting guide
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

That export embeds the game, styles, Three.js and the briefing/suit artwork in one file. Links to separate site pages are omitted from this optional export. The editable modules in `public/` remain the canonical implementation. Regenerate the export whenever the game changes so it stays in sync.

## Validation status

All **18 automated checks** passed again after the art integration: 11 movement/terrain checks and seven objective/projectile checks. Geometry checks confirmed that all 35 solid scenery groups stay outside the playable square. The movement, terrain, input and objective modules are unchanged by this art pass.

Browser checks covered the linked lore, gallery and battlefield pages, the battlefield role selector, and the WebGL fallback under the `/long-feud/` project prefix. The illustrated briefing and suit disclosure were checked separately with the game script omitted from the layout preview. Desktop and 390-pixel-wide layouts were checked; the fallback's lore link also worked in a 390-by-360 viewport. The regenerated standalone export embeds both artwork files and has no separate site-page dependencies.

The available preview browser reported a disabled graphics driver. Its WebGL-unavailable message was verified, but the 3D rendering, mouse-capture gameplay, touch behaviour, frame rate and movement feel still require a real-device playtest. Passing numerical tests does not establish visual quality, original-physics accuracy or multiplayer readiness.

The next milestone is to playtest the hosted valley and tune routes, thrust, ground contact and suit handling. Then test two networked clients with an authoritative server before expanding toward 8-versus-8 CTF.
