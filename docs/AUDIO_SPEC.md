# Relay Valley — sound and movement feedback

**Version:** 1 · **Date:** 1 December 2026. Original synthesized prototype assets accompany this specification. All mix values below are starting values for listening and gameplay review.

## Purpose

The player should hear the difference between standing still, sliding over mineral ground, flying through the air and applying thrust. A faster descent should become perceptibly faster with the speed display hidden. Weapon and objective sounds should remain identifiable above those continuous layers.

The sound language follows the [art direction](ART_DIRECTION.md): manufactured ceramic/composite equipment, compact pressure systems, restrained interfaces and quiet open terrain. The launcher uses a short mechanical report with a pressure impulse. The environment has dry ground contact and broad moving air. The pack contains no voice, music, sampled weapon recordings or third-party sound effects.

## Included assets

All files are local, mono, 48 kHz, signed 16-bit PCM WAV. `public/audio/v1/manifest.json` records exact frames, duration, size, SHA-256, sample peak, RMS, DC offset, loop bounds and suggested source gains. The total WAV size is **1,318,564 bytes**; total source duration is **13.73 seconds**. Mono is intentional: the runtime can position world effects without embedding a fixed stereo perspective.

| File under `public/audio/v1/` | Length | Use | Source peak | Maximum source gain* |
|---|---:|---|---:|---:|
| `launcher-fire.wav` | 0.48 s | Projectile launch; mechanical snap and compact low impulse | −6 dBFS | 0.70 |
| `impact.wav` | 0.37 s | Projectile strikes mineral ground | −9 dBFS | 0.45 |
| `target-hit.wav` | 0.28 s | Confirmed practice-target hit | −10 dBFS | 0.55 |
| `ski-loop.wav` | 3.00 s | Dry mineral contact, continuously looped while skiing | −11 dBFS | 0.42 |
| `wind-loop.wav` | 4.00 s | Relative-air movement, continuously looped | −11 dBFS | 0.38 |
| `jet-start.wav` | 0.30 s | Actual thrust begins | −10 dBFS | 0.48 |
| `jet-loop.wav` | 2.50 s | Sustained thrust | −10 dBFS | 0.52 |
| `jet-stop.wav` | 0.36 s | Thrust ends; brief pressure release | −13 dBFS | 0.38 |
| `flag-pickup.wav` | 0.76 s | Two-note rising confirmation: standard recovered | −11 dBFS | 0.65 |
| `flag-capture.wav` | 1.36 s | Three-note resolved confirmation: standard returned | −10 dBFS | 0.70 |
| `landing.wav` | 0.32 s | Meaningful ground contact after flight | −10 dBFS | 0.42 |

*Source gain is multiplied by its bus and the master gain; these numbers are not target loudness measurements. The assets are not loudness-normalized music. Start quietly and tune the complete mix on headphones and speakers.

Listen to individual files at [`public/audio/index.html`](../public/audio/index.html). The audition page does not depend on WebGL and starts playback only after a user action. It plays one sample at a time and labels the looping files. It is a sample audition, not the final gameplay mix.

## Sound follows the simulation

Read authoritative player state and events; never infer sound from the speedometer text, camera bob, render interpolation or held keys alone. Keep the simulation modules independent of Web Audio.

The current [game module](../public/game.js) emits `fire`, `impact`, `hit`, `pickup` and `complete`. The [player simulation](../public/physics.js) provides velocity in metres per second, `grounded`, `jetting`, energy and suit ID. In [main.js](../public/main.js), consume each event immediately after its `stepGame` tick, alongside the existing visual-event handling. Several simulation ticks may run within one rendered frame: each tick's events must be consumed once, and the same event list must not be replayed from a second render loop.

| Simulation event or transition | Sound rule |
|---|---|
| `fire` | One launcher report per accepted shot. Respect the existing 0.24 s weapon cooldown; do not add another cadence rule in audio. |
| `impact` | One positional ground impact at `event.position`; attenuate with distance. |
| `hit` | One confirmed-hit cue. Avoid layering the generic impact automatically at the same location unless the combined mix is deliberately designed. |
| `pickup` | Play the pickup cue once when outbound changes to carrying. |
| `complete` | Play capture once and let its tail finish while the completion screen remains active. Do not replay every frame in the complete phase. |
| Actual `jetting` false → true | Start transient and bring up the thrust loop. A held empty jet input stays silent. |
| Actual `jetting` true → false | Fade the loop and play the short stop transient during active gameplay. Pause, reset, mute and tab hiding silence directly without a stop flourish. |
| Airborne → grounded | Optional landing at sufficient incoming normal speed, with a short cooldown; suppress ordinary triangle-contact jitter. |

### Skiing contact

Let `n` be the current normalized contact normal from `normalAt(x, z)`, and `v` the simulation velocity. Compute the tangential speed:

```text
vTangent = v - n * dot(v, n)
skiSpeed = length(vTangent)
```

The loop is audible only when gameplay is active, the player is grounded, ski input is active, and tangential speed is above the low-speed threshold. It fades promptly on lift-off. It must be silent while standing with Space held, and while flying over the terrain. Sloped movement uses tangential speed rather than horizontal speed so an uphill or downhill contact is measured along the surface.

Proposed mapping: `u = smoothstep(3, 45, skiSpeed)`; source gain `0.42 * u`; playback rate `0.90 + 0.35 * u`. Gain provides the main speed change. The restrained pitch range avoids turning slow scraping into an unrelated high whine. Do not generate traction or extra friction from the sound system.

### Wind and airspeed

The present world has no simulated weather velocity. Use total velocity magnitude, `length(v)`, as **relative airspeed under a still-air assumption**. Total speed includes vertical launch and falling; horizontal speed alone would incorrectly silence a fast vertical move. If weather is introduced later, use `length(v - windVelocity)`.

Proposed mapping: `u = smoothstep(5, 55, airSpeed)`; source gain `0.38 * u`; playback rate `0.90 + 0.25 * u`. Continue in flight. This is a motion layer, so it is silent at rest; a future environmental wind bed would need its own much quieter asset and controls. Do not use camera-turn rate to create wind. Keep the wind below the contact layer when grounded so players can distinguish moving over ground from moving through air.

### Jets and landing

The thrust loop follows `player.jetting`, not the `jet` key. Use a stable source gain around 0.52 and playback rate 1.0. Crossing zero energy stops the thrust layer even while the button remains held. Keep at least 80 ms between edge transients so extremely short state reversals do not repeatedly fire them; the continuous layer still follows actual thrust state. Optional future suit variation can remain within 0.98–1.02, with larger pitch changes reserved for a deliberately redesigned propulsion family.

Landing strength uses the incoming normal component: `max(0, -dot(vBeforeTick, nAfterContact))`, observed only when airborne changes to grounded. The initial implementation stores velocity before the fixed simulation tick and projects it onto the newly contacted surface normal. This is a bounded pre-tick approximation (one nominal 1/120 s step), not a measurement of the precise collision impulse inside an integration substep. It is preferable to post-collision velocity, which has already lost its inward component, or world vertical speed, which misses a mostly horizontal collision with a rising slope. Use `smoothstep(3, 14, incomingNormalSpeed) * 0.42` with a 0.18 s retrigger guard. Suppress landing on reset, spawn and tiny contact fluctuations. This changes sound observation, not physical response or damage rules.

## Mix and browser lifecycle

Use separate **movement**, **weapons** and **objectives** buses feeding a master gain. Initial bus gains: movement 0.65, weapons 0.80, objectives 0.85; master 0.60. These are proposed mix settings, not measured guarantees against every possible overlap. Keep a bounded number of sources and retain headroom. A compressor can provide extra protection, but it is not a substitute for sensible gains and voice limits.

Start with one persistent buffer source per loop, up to three overlapping launcher reports, up to six impact/hit voices, one objective cue, and bounded jet/landing transients. Stop and disconnect completed nodes. Allocate a new `AudioBufferSourceNode` for every one-shot playback while reusing the decoded buffer; stopped source nodes cannot be started again. See [MDN's buffer-source lifecycle reference](https://developer.mozilla.org/en-US/docs/Web/API/AudioBufferSourceNode).

Objective cues have priority. Optionally duck the movement bus by 3 dB during a pickup/capture cue, then recover gently. Preserve the existing visual notification; audio must not become the only way to know that a flag was picked up or captured. Support a visible mute control and master volume, with a keyboard-accessible menu control. Remember volume preferences only if browser storage is available; a storage error must not break the game.

Create or resume the audio context inside the user's **Enter / Resume** or **Sound on** gesture. Load/decode the local WAVs asynchronously and let movement continue if sound is unavailable. Handle a rejected resume or decode promise without an unhandled exception; retain a truthful sound state. No menu autoplay. See [MDN's resume reference](https://developer.mozilla.org/en-US/docs/Web/API/AudioContext/resume).

Smooth continuous gains and playback rates to prevent clicks. The proposed gain transition is roughly 80–120 ms to 95% of the target, with a faster contact release of about 50 ms. With `setTargetAtTime`, use a time constant of about one third of the desired 95% duration; its time constant is not the complete fade duration. Use an explicit zero and source stop/disconnect after the fade when fully stopping. See [MDN's smoothing reference](https://developer.mozilla.org/en-US/docs/Web/API/AudioParam/setTargetAtTime).

| Situation | Required behavior |
|---|---|
| Pause / Escape / menu | Fade and stop active world sounds; discard queued events. No drone behind the menu. |
| Reset or suit switch | Stop all previous voices and reset sound-transition history; do not play false landing/jet-stop/pickup cues. |
| Tab hidden / page loses gameplay focus | Stop loops and transient queues; suspend if appropriate. Returning to the tab does not resume gameplay sound without the normal resume action. |
| Mute | Silence and clean up sources; unmuting does not replay missed events. |
| Buffers finish loading after pause/reset | Generation/session guard prevents delayed playback of obsolete sounds. |
| Context becomes unavailable | Keep the game usable and present a truthful muted/unavailable state. |
| Game completion | Play capture once; normal movement audio can continue only if the player is still actively moving. Pausing silences it. |

World impacts may use a positional panner with metre-based distances and a limited maximum range; tune rolloff in the actual valley. Weapon reports, objective cues and the local suit layers are player-relative. Avoid automatically adding Doppler or long reverberation to every sound: the current map is an open exterior, and the pack provides dry sounds.

## Files, export and reproduction

Keep runtime audio under `public/audio/v1/`, production notes in `docs/`, and the source generator in `tools/`. Add revised sounds in a new versioned pack or new explicit versioned filenames. Retain the earlier references so comparisons remain possible.

Run:

```sh
python3 tools/generate-audio.py
```

The generator uses Python and NumPy, deterministic named PCG64 streams, periodic FFT noise, oscillators and envelopes. It makes no network calls and does not require an audio API key. The manifest records the NumPy version used. For a reproduction check without overwriting the pack:

```sh
python3 tools/generate-audio.py --output-dir /tmp/long-feud-audio-check
```

Compare the resulting WAV hashes with the committed manifest. Runtime browsers do not need Python or NumPy. Native WAV avoids a codec-delay dependency in these short prototype loops. The generated loops use complete-buffer loop bounds; their integer-period noise/modulation is circularly rotated to a quiet boundary rather than faded to silence on every cycle.

The baseline audio is connected to the game. After runtime changes, regenerate `public/standalone.html`. The standalone export must embed the required WAV bytes or provide a declared equivalent; it must not silently depend on `audio/v1/` files missing from a single-file download. Hosted pages should use relative URLs beneath the `/long-feud/` project prefix.

## Acceptance and verification

Objective generation checks passed for all eleven WAVs: exact sample rate/channel/bit depth and lengths, no clipped sample, negligible DC, zero-valued one-shot endpoints and low loop-boundary steps. Measured loop boundary steps are about **−66.2 dBFS** for skiing, **−84.3 dBFS** for jets, and identical first/last PCM samples for wind. Their worst wrap step is below ordinary neighboring sample differences. These checks constrain signal defects; they do not certify subjective quality, speaker translation or a finished mix.

The same generator was run into an independent output directory and produced matching WAV hashes. Verify the runtime separately:

1. Fresh load is silent. Enter/Resume unlocks sound; mute and volume are keyboard accessible.
2. With the speed display hidden, compare the same route at slow and fast speed. Ground contact and air movement remain distinguishable.
3. Holding ski at rest is silent. Lift-off removes scrape promptly; the wind continues. Turning the camera while stationary produces no wind.
4. Actual jet thrust starts and stops cleanly. Empty held jets are silent. Quick repeated taps do not stack unbounded loops or transients.
5. One accepted shot produces one report. Ground impacts and confirmed hits are distinguishable. Repeated firing does not clip the complete mix.
6. Pickup and capture each sound once. The two signals remain distinct without reading the banner.
7. Pause, reset, suit changes, mute and tab hiding stop previous sound state. Late loads never resurrect stale events.
8. Leave each movement loop running long enough to judge repetition and the wrap on headphones. Review the whole mix on modest speakers as well.
9. Verify hosted relative paths and the regenerated standalone export. Record browser/device, playback verification and any remaining listening limitation.

**Verification on 1 December 2026:** the Chrome preview loaded and decoded all eleven buffers through the actual game audio controller after a user gesture. A development harness verified grounded/airborne targets, zero movement gains on pause and the muted state. The audition page played the ski and wind loops (`readyState = 4`, no media error), paused the previous sample on selection and stopped playback on request. All eleven standalone WAV data URIs match their source files byte for byte.

**Remaining limitation:** these observations establish browser loading/playback state, not subjective listening quality or the full 3D gameplay mix. Headphone/speaker review, long-loop listening and real-device in-game balance remain outstanding. See [AUDIO_QA.json](AUDIO_QA.json).

## Equipment pack (2 December 2026)

New cues live in `public/audio/equipment-v1/` with their own manifest. The v1 WAVs are unchanged. Synthesis uses the same oscillators, envelopes and periodic FFT noise as `tools/generate-audio.py`, through `tools/generate-equipment-audio.py` (seed `20261202`, NumPy 2.4.6 for the committed bytes). No samples and no commercial audio.

Regenerate the pack from the repository root:

```sh
python3 tools/generate-equipment-audio.py
```

Compare a copy without overwriting the pack:

```sh
python3 tools/generate-equipment-audio.py --output-dir /tmp/long-feud-equipment-audio-check
```

Total equipment WAV size is **827,528 bytes**. Total source duration is **8.61 seconds**. Mono, 48 kHz, signed 16-bit PCM. Objective generator checks passed (no clipped sample, negligible DC, zero one-shot endpoints, drain-loop wrap step about **−90.3 dBFS**). Subjective listening has not been done.

| File under `public/audio/equipment-v1/` | Length | Event | Bus / source gain |
|---|---:|---|---|
| `blaster-shot.wav` | 0.16 s | `weapon_fired` `blaster` | weapons 0.55, at most one new voice per 0.20 s |
| `blaster-impact.wav` | 0.22 s | `impact` or practice `damage_applied` with `itemId: blaster` | weapons 0.40, positional |
| `plasma-shot.wav` | 0.32 s | `weapon_fired` `plasma` | weapons 0.58, 0.40 s gate |
| `plasma-blast.wav` | 0.46 s | `projectile_detonated` `plasma` | weapons 0.62, positional. The paired `impact` is not also played |
| `rifle-shot.wav` | 0.36 s | `weapon_fired` `laserRifle` | weapons 0.60, 0.40 s gate. `ray_fired` does not add a second voice |
| `drain-start.wav` | 0.16 s | `beam_started` for the local shooter | weapons 0.42 |
| `drain-loop.wav` | 2.00 s | one loop per local beam | weapons. Active: rate 1.00, gain 0.34. Starved: rate 0.78, gain 0.18. Same file |
| `drain-stop.wav` | 0.18 s | `beam_stopped` only while that loop is still playing | weapons 0.32, 80 ms fade of the loop. Pause, mute, reset and tab hide stop it with no flourish |
| `laser-finder-sting.wav` | 0.60 s | `laser_finder_started`, local actor only, while the licensed slot is empty | music 0.25. Cap 3 s. Simulation cooldown 1800 ticks, also enforced in the audio gate. `laser_finder_stopped` fades it in about 100 ms |
| `grenade-throw.wav` | 0.25 s | `hand_grenade_thrown` | weapons 0.45, 0.40 s gate |
| `grenade-bounce.wav` | 0.12 s | `throwable_bounced` for a grenade or a mine, speed at least 2 m/s | weapons up to 0.35, positional, 0.08 s per object |
| `grenade-blast.wav` | 0.50 s | `throwable_detonated` `handGrenade` | weapons 0.66, positional, once per explosion |
| `mine-toss.wav` | 0.28 s | `mine_thrown` | weapons 0.48, 0.40 s gate |
| `mine-armed.wav` | 0.20 s | `mine_armed` for the local owner | weapons 0.30, positional, once per mine |
| `mine-blast.wav` | 0.58 s | `throwable_detonated` `mine` | weapons 0.70, positional. `mine_triggered` does not add a second blast |
| `beacon-place.wav` | 0.30 s | `beacon_placed` | objectives 0.40, positional |
| `beacon-remove.wav` | 0.24 s | `beacon_removed` | objectives 0.36, positional |
| `pickup-patch.wav` | 0.42 s | `pickup_collected` `med_patch` | objectives 0.50, once per pickup |
| `pickup-crate.wav` | 0.38 s | `pickup_collected` `supply_crate` | objectives 0.48, once per pickup |
| `veil-on.wav` | 0.28 s | `veil_toggled` `{on:true}` | objectives 0.42. A repeated on-state does not stack |
| `veil-off.wav` | 0.24 s | `veil_toggled` `{on:false}` | objectives 0.38 |
| `veil-depleted.wav` | 0.36 s | `veil_depleted` | objectives 0.44 |

`energy_disrupted` is emitted every funded lance tick and plays nothing. Disc, chaingun, grenade-launcher and mortar shots still use `launcher-fire`. Launcher reports and blaster shots share a cap of three overlapping voices. World impacts, blasts and bounces share a cap of six. A missing file logs a warning and leaves gameplay running.

These events reuse v1 cues. They do not add files:

| Event | Cue | Gain |
|---|---|---:|
| `pack_deployed` | `flag-pickup` | 0.40, once per deployed object |
| `pack_deploy_rejected` | `impact` | 0.22, 0.25 s gate |

The music bus gain starts at 0.80. `finderCue` defaults on and is stored with the existing audio settings key. There is no separate menu control for it yet. Master mute, pause, reset and tab hide (`sound.pause()` from the page visibility handler) silence the sting and every other voice, and they do not replay the dropped event.

A human still needs to listen on headphones and on speakers before treating the mix as final. Check that the blaster, plasma, rifle, grenade and mine cues stay distinct while skiing and jetting; that ten seconds of blaster fire does not pile up; that the lance hum starts, dulls when starved, and stops cleanly; that the finder sting plays once, stays silent for 15 seconds, and is not the licensed song; and that Veil, beacon, patch and crate cues are identifiable without reading the notice text.


## Next combat and station cues

The current launcher cue is a prototype report. It does not establish that distinct weapons already exist. Add the following original variants as the systems in [WEAPONS_AND_COMBAT_SPEC.md](WEAPONS_AND_COMBAT_SPEC.md) and [STATIONS_AND_LOADOUTS_SPEC.md](STATIONS_AND_LOADOUTS_SPEC.md) are implemented:

| System | Cue brief | Runtime rule |
|---|---|---|
| Disc | Short mechanical launch, restrained travelling edge tone, compact blast | One launch and one detonation per authoritative shot; no repeated proximity trigger |
| Chaingun | Brief spin-up/down and a dry rapid report | Gate firing to actual accepted bullets; voice budget must remain bounded at ten shots/second |
| Grenade | Hollow launch, light pre-arm impacts and mid-weight detonation | Bounce sound uses actual collision speed with debounce; arming is distinct from detonation |
| Mortar | Low launch impulse, sparse flight presence and larger blast | Longer cooldown and arming delay remain audible without an overpowering continuous whistle |
| Repair / medical | Different quiet beam textures and completion ticks | Loop only during useful paid work; stop on release, loss of target, energy depletion or pause |
| Shield | Activation/deactivation, brief hit absorption and depleted cue | Sound follows shield state and actual absorption; never implies a second battery |
| Station | Service start, restrained resupply pulse, refit complete, denied, offline and repaired | One event per state/transaction; no repeating prompt alarm while standing nearby |
| Health / Medkit | Short damage cue, kit activation and recovery end | Health updates remain visible; sound does not substitute for HP feedback |

Keep objectives intelligible over combat. Separate local confirmation sounds from world-positioned weapon/structure sounds when spatial audio is introduced. Measure attenuation and simultaneous voice limits on the same route; avoid copying third-party game samples. Version each new asset, record its generation/source and maintain the standalone embedding check.

## Requested laser-finder music cue

For the later laser-finder feature, the user requested **Haddaway — “What Is Love,” identified by “baby dont hurt me.”** The full [laser-finder cue contract](weapons/throwables-and-targeting.md#5-requested-long-feud-laser-finder-music-cue) owns this behavior. It is a Long Feud request, separate from the eleven original baseline assets and from claims about original Tribes audio.

Consume `laser_finder_started` once on successful local inactive-to-active use. Play the supplied excerpt locally, for at most three seconds, with a 15-second simulation-time retrigger cooldown. Continuous hold, target reacquisition, equipment selection and station refitting must not restart it. It respects master mute/volume, the music gain and a dedicated cue toggle. Release fades the remaining excerpt; pause, death, reset and tab hiding stop it. Missing or blocked audio never delays targeting or queues a later surprise playback.

The referenced music file has **not been supplied or added to the repository**. The asset slot is `laser-finder-haddaway-cue` in `MUSIC_SLOTS` (`public/audio.js`): `path` is null, `licence` is null, and `status` is `missing`. Record the supplied clip's source, trim points, duration and loudness when a cleared file is added. Until then, `laser_finder_started` plays the original placeholder `laser-finder-sting` (0.60 s, peak −12 dBFS, music bus gain 0.25, hard cap 3 s). The finder and its visual targeting feedback work while that slot is empty. No agent may download, record or imitate the commercial track.
