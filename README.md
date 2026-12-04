# The Long Feud — Relay Valley

An original browser FPS prototype inspired by the outdoor scale, jump jets and momentum movement of **Starsiege: Tribes (1998)**. The setting concerns spacefaring military communities bound by inherited promises, debts and feuds.

[![Relay Valley concept: broad violet slopes beneath an immense pale industrial installation.](public/art/images/01-relay-valley-v1.png)](docs/ART_CATALOG.md)

*Relay Valley concept study. The game translates its palette and industrial forms into procedural geometry; this painting is not a gameplay screenshot.*

## Play in your browser

**Play the demo:** <https://ytubecoder.github.io/long-feud/>

**Battlefield concept:** <https://ytubecoder.github.io/long-feud/battlefield/>

**Concept art fieldbook:** <https://ytubecoder.github.io/long-feud/art/>

**Illustrated lore guide:** <https://ytubecoder.github.io/long-feud/lore/>

**Sound audition page:** <https://ytubecoder.github.io/long-feud/audio/>

The site is live on GitHub Pages. The [Relay Valley art/audio deployment](https://github.com/ytubecoder/long-feud/actions/runs/46653725935) passed both test and deploy jobs on 1 December 2026 for commit [`8d5fafe`](https://github.com/ytubecoder/long-feud/commit/8d5fafe8a5cf60891981c91e37256be3a580cc0d). All eight gallery images loaded in the hosted browser, including the three new Relay Valley paintings; the sound audition page played and stopped the skiing loop without a media error. See [deployment status and verification limits](docs/DEPLOYMENT.md).

The repository's **`public/` directory is the complete public site**. GitHub Pages publishes its contents at the site root; `/public` does not appear in the browser URL. The workflow uploads only that directory. Design documents, tests and developer tools stay outside the published site.

## Current demo

Cross a 1,024 m valley, recover the amber enemy standard and return it to the cyan home outpost. Ski the slopes, pulse rechargeable jets, pick a suit from the menu, and shoot practice targets. The outposts are about 680 m apart.

**Next coding-agent assignment:** [docs/NEXT_BUILD.md](docs/NEXT_BUILD.md). The solo exercise now has HP, one normalised energy pool, the personal medkit, death and restart, loadout slots, the disc, chaingun, grenade launcher, heavy mortar, the Shield pack, and the simulation for service bays, station repair, timed resupply and refit. The preset editor, F/I keys, HUD prompts and bay art are still specified work. Suit choice is the menu buttons. Those buttons still restart onto that suit's default loadout. The queued-preset spawn path exists in the simulation and is not connected to the menu.

**Future-map research:** [five Tribes 1 map dossiers](docs/inspiration-maps/README.md) include measured coordinates, diagrams and future reconstruction briefs for Broadside, Snowblind, Stonehenge, Dangerous Crossing and Raindance. This material prepares later work; it does not add those maps to the current demo.

The [map-items reference](docs/map-items/README.md) documents stations, class changes, generators, solar panels, defenses, deployables and their damage, power and repair interactions. It supplies the historical equipment behavior needed to interpret those map placements.

The [weapons and equipment reference](docs/weapons/README.md) covers the complete original arsenal, throwable grenades, mines, beacons, targeting lasers, packs and recovery. It audits existing runtime/spec coverage and defines a later expansion brief, including the requested laser-finder Haddaway cue.

**HUD and GUI recommendation:** [four-game research archive](docs/hud-ui/README.md), [complete UI specification](docs/HUD_AND_UI_SPEC.md) and [coding-agent plan](docs/plans/PLAN_HUD_AND_UI.md). Covers persistent flag status, kills/damage, resources, equipment, chat, clocks, scoreboards, stations and supporting menus, with a nine-state interactive design review. This is checked-in design work, not a runtime HUD replacement.

This is a **solo movement and flag-return exercise**. Multiplayer CTF, enemy combatants, base power, deployables and vehicles are later milestones. Station repair, medical aid and timed resupply run in the simulation. Skiing is a tunable approximation; original Tribes engine fidelity has not been established.

| Input | Action |
|---|---|
| W A S D | Move relative to camera yaw; with ski released and grounded, direction takes effect immediately |
| Mouse | Look and aim |
| Space | Jump on a new press; hold to ski |
| Right mouse button or E | Hold for jets |
| Left mouse button | Fire the selected weapon. A repair beam restores a damaged friendly station. A medical beam heals another living friendly player and never yourself |
| 1 / 2 / 3 / 4 / 5 | Select that held-item slot. Empty slots do nothing. These keys do not change suit |
| Mouse wheel | Cycle occupied weapon slots |
| Q | Toggle the Shield pack on medium or heavy. The Energy pack has no active use |
| H | Use the personal medkit |
| G | Hold to charge, release to throw a hand grenade |
| F | Hold to charge, release to throw a mine |
| B | Place a beacon |
| T | Request a refit at a friendly station, or remove an aimed own beacon elsewhere. Ignored while the menu, the loadout editor, or a text control owns input |
| I | Open the loadout editor during play. Ignored while the menu, the editor, or a text control owns input. The menu Loadout button opens the same editor |
| V | Switch between first-person and third-person view. Third person puts the camera 4 m behind you on your view line (as in Tribes 1); it slides in against walls and ground. Shots still leave from your eye. The choice is saved with the display settings |
| R | Restart the run. During a repair drill, R restarts that drill |
| Escape or Menu | Pause and release the mouse. Escape also closes the loadout editor |

Click **Enter the valley** to begin. The browser needs WebGL 2. If mouse capture is unavailable, drag the scene to look and use E for jets. Touch controls are included, but desktop is the primary tuning target.

Grounded ski release removes residual sliding: movement follows WASD at the selected suit's walking speed, or stops with no input. Airborne release retains momentum. A disc, grenade or mortar blast that lifts a grounded skier detaches them before walking overwrites the launch. The chaingun spins up for 0.30 s, then fires a swept 425 m/s round. Grenades arm at 1 s and mortars at 2 s; both can bounce before that and detonate on the later impact. The Shield pack, on medium and heavy only, spends the same energy pool as the jets. The audio layer separates ski contact, wind and jet thrust; firing, impact, target hits, landing, pickup and capture reuse the existing cues. No new weapon audio was added. Sound starts from a player gesture and offers mute/volume controls. Health and jet energy are separate labelled bars. The HUD shows the selected item, its ammunition, the occupied slots and the shield state on that one energy gauge. One medkit heals 35 HP over 2 seconds and stops if you take damage, fire, or die. Touch controls can cycle the held item and toggle the shield. Repair restores friendly station health at 20 HP/s and medical heals another living friendly actor at 15 HP/s. Both spend the shared energy pool only while the beam is valid. T requests a station refit and I opens the loadout editor. The station prompt shows one eligibility or refusal line, plus supply, refit and station-repair progress. Choosing a suit in the menu sets the next preset and does not restart the run. Enter the valley applies the selected preset as the spawn loadout when it starts a fresh attempt. During a repair drill, Restart and R call `startRepairDrill` instead. The pause menu then offers Return to flag exercise, which starts a fresh attempt with the selected preset. Spawn preparation: until you leave the home pad and the clock starts, closing the editor or choosing a suit equips the selected preset at once as a fresh spawn loadout, hand items included, and the HUD shows the loadout-key prompt. During a run the only equipment change is a station refit. Repair drill, on the briefing next to Loadout, ends the current attempt and starts the drill: the HUD reads REPAIR DRILL, the home station begins disabled, and the run clock stays hidden. The drill does not record a flag time.

A foreman browser review of the station prompt found seven presentation defects. This revision fixes those defects. It was checked with `npm test` (192 tests, 0 failures) and the layout model. This revision was not opened in a browser here. Projectile meshes, the spread reticle, pointer lock and the untextured bay boxes were not observed. The boxes are in the renderer and use the same blockout as collision. Their colour follows station health. That colour was not watched.

Touch the standard near ground level: high overflight does not collect it. The clock starts when you leave home, excludes pauses and freezes on capture. The battlefield concept page is an interactive planning schematic for future team play; generators and support roles shown there are not implemented in the solo demo.

## Art in the game and site

The start/pause briefing uses the Relay Valley painting and includes a collapsible study of the three suit weights. The game, illustrated lore guide, art fieldbook and battlefield schematic link to each other. The WebGL-unavailable screen also provides access to those pages.

The live scene takes its mineral terrain colours, warm atmosphere, pale industrial materials and distant relay architecture from the concept set. Monumental scenery remains outside the playable square; the shared terrain and open objective approaches retain the original movement surface. The first-person launcher uses the same ceramic/composite visual language. The artwork's troops, interiors, transports and full armour models remain concept references for later asset work.

Read the [asset production process](docs/ART_PIPELINE.md) before extending the presentation. It maps each plate to an implementation task and defines the scale, traversal, collision, readability and performance checks needed before an asset enters the game.

The fieldbook now contains eight paintings. The three new Relay Valley studies—**Reading the Valley**, **Reading the Descent** and **The Last Climb**—are committed reference assets for the first-map upgrade. [The transformation spec](docs/RELAY_VALLEY_READABILITY_SPEC.md) maps them to terrain materials, slope lighting, an outpost/service kit, collision and a revised relay skyline. The runtime terrain transformation itself is not yet implemented.

## Read the project

| Document | Contents |
|---|---|
| [Next build assignment](docs/NEXT_BUILD.md) | Start here: implementation order, scope, acceptance and document authority |
| [Map transformation](docs/RELAY_VALLEY_READABILITY_SPEC.md) | Measured terrain, art translation, exact service-bay placement and readability checks |
| [Stations and loadouts](docs/STATIONS_AND_LOADOUTS_SPEC.md) | Saved presets, fast refit, timed resupply, damage/repair and atomic changes |
| [Weapons and combat](docs/WEAPONS_AND_COMBAT_SPEC.md) | HP, 3/5/4 slots, weapons/tools, one pack, Medkit and deterministic explosive jumps |
| [Tribes equipment research](docs/TRIBES_REFERENCE_RESEARCH.md) | Original manual and pinned code evidence, release differences and custom choices |
| [Map inspiration archive](docs/inspiration-maps/README.md) | Five original-game map dossiers, measured layouts, coordinate data, provenance and future reconstruction instructions |
| [Map items and base systems](docs/map-items/README.md) | Stations, generators, solar panels, defenses, deployables, power and damage/repair interactions |
| [Weapons and equipment reference](docs/weapons/README.md) | Full historical arsenal, hand grenades, mines, beacons, targeting tools, packs and implementation-gap audit |
| [HUD / GUI research and recommendation](docs/hud-ui/README.md) | Four reference games, current-code audit, comparison, interface contract, message catalog and design preview |
| [HUD / GUI implementation plan](docs/plans/PLAN_HUD_AND_UI.md) | Feature-gated dispatches beginning with the current solo exercise |
| [Sound specification](docs/AUDIO_SPEC.md) | Eleven original assets, runtime mapping, generation, QA and future cues |
| [Original setting](docs/SETTING.md) | Opening lore, four proposed factions, inherited obligations and the wider game premise |
| [Art direction](docs/ART_DIRECTION.md) | Monumental engineering, skiable landscapes, contemporary equipment and household armies |
| [Asset production process](docs/ART_PIPELINE.md) | Reference-to-asset workflow, current integration, model briefs and acceptance checks |
| [Concept art catalogue](docs/ART_CATALOG.md) | Eight original concept paintings, full-size images, review notes and generation prompts |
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
  weapons.js            Versioned suit, weapon, ammo and medkit config
  resources.js          Normalised energy ledger
  combat.js             Disc flight, blasts, medkit and death
  terrain.js            Shared mesh/contact terrain
  game.js               Tick order, objectives, projectiles and target rules
  styles.css            Game UI
  vendor/               Pinned Three.js modules and MIT licence
  battlefield/          Interactive future-battlefield schematic
  art/                  Concept art fieldbook and eight full-resolution paintings
  audio.js              Web Audio controller and pure motion-to-sound mapping
  audio/                Eleven original WAVs, manifest and audition page
  lore/                 Illustrated public setting guide
  standalone.html       Optional self-contained export of the demo
  .nojekyll             Static publishing marker
docs/                   Lore, research, specification and development notes
tests/                  Pure simulation and objective checks
tools/                  Standalone export, deterministic audio generation and terrain review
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

That export embeds the game, styles, Three.js, the briefing/suit artwork and all eleven WAV sounds in one file. Links to separate site pages are omitted from this optional export. The editable modules in `public/` remain the canonical implementation. Regenerate the export whenever the game changes so it stays in sync.

## Development loadout

New weapons stay unreleased, and this build has no preset editor. A development override equips them for the spawn and for restart only. It does not change the default presets. Without the parameter, the override is off and the menu shows no notice.

Add this query to the page URL:

```
?slots=blaster,plasma,drainLance&pack=ammo
```

`slots` is a comma-separated list of held item ids. `pack` is a pack id. Omit `slots` to keep that suit's default items. Omit `pack` to wear the Energy pack. The page checks the pair with `validateLoadout` for the suit you pick. An invalid value shows `Development loadout ignored …` and the suit starts on its default preset. A valid value shows `Development loadout: …` on the menu. Changing suit checks the same URL again.

The development check allows the Veil pack. Sensors are on for that check, and deployer packs stay unavailable. The laser rifle still needs the light suit and an Energy pack. G holds and releases a hand grenade. F holds and releases a mine. B places a beacon. T removes an aimed beacon, unless a station claims that key. Grenades and mines follow Tribes 1 (owner decision, 4 December 2026): a hold of up to one second throws harder, the throw lofts above the view and carries your velocity, a grenade bounces and bursts 2 s after release, and a mine arms a second after it stops, then goes off for anyone within 2.5 m, you included. Any blast that reaches a mine sets it off, so a disc shot into your own mine gives a combined blast. Station supply refills grenades but not mines; a refit or a fresh spawn restocks mines. Q toggles Shield or Veil. The left mouse button fires, including the finder, the rifle, and the lance.

## Validation status

Automated checks live in `npm test`. The walking cases cover immediate direction changes, idle slope stopping, ski-off contact/landing and preservation of airborne momentum. Combat checks cover the disc jump, blast falloff, suit mass, cover, one damage event per explosion, flight and cooldown, the medkit, death and reset, and equal results at three render rates. Loadout and weapon checks cover slot legality, chaingun spin, spread and swept hits, grenade and mortar arming, bounces, self-blasts, shield energy and the same render-cadence comparison. The exact pass count is the latest `npm test` run recorded in the branch handoff. Terrain review scripts reproduce the measured relief and reference runs.

`public/standalone.html` on this branch is older than the combat runtime. Regenerating it needs `esbuild`, which was not installed here. Do not treat that file as the current demo.

Earlier browser verification under the `/long-feud/` prefix confirmed all eight full-size gallery images at 1,672 × 941. The actual audio controller loaded all eleven buffers after a gesture; its separate QA harness exercised movement states, events, pause and mute. Native audition controls played the ski and wind loops, paused the previous sample on selection and stopped on request. The briefing layout was checked separately with the game script omitted; it has no horizontal overflow at the reviewed desktop size. Those checks predate HP, the medkit and the disc. This branch did not repeat them.

The standalone file committed before this branch contains two artwork images and eleven WAV data URIs. Those WAVs match their source files byte for byte and have no remaining external WAV paths. Original sound generation also reproduces all asset hashes. It does not contain the new combat modules.

The preview browser's graphics driver is disabled. **3D appearance, pointer-lock gameplay, the new HUD, the disc mesh, touch behavior, frame rate and movement feel still require a real WebGL 2 device.** Browser playback state and numerical signal checks do not replace a subjective headphone/speaker listening pass. See [the detailed handoff](docs/HANDOFF.md) and [audio QA](docs/AUDIO_QA.json).

The next work is stations, refit, the preset editor, repair and medical tool use, and the map transformation in [NEXT_BUILD.md](docs/NEXT_BUILD.md). Automated commits must use the separate identity recorded in `AGENTS.md`, never the user's email.
