# PEON_REPORT — equipment audio

Branch: `peon/lf-eqaudio`. No push.

## Commit

`git add` failed before a commit was created. A second attempt after the generator ruff fixes failed the same way. The sandbox returned:

```
fatal: Unable to create '/Users/llm/projects/longfeud/.git/worktrees/longfeud-integration-lf-eqaudio/index.lock': Operation not permitted
```

Nothing was committed. No new `.git` directory, remote, or push was attempted. The changes and this report are plain files in the worktree.

`ruff check tools/generate-equipment-audio.py` then passed: unused `math` removed, imports ordered, redundant `int()` casts removed, and the file mode set to 755 so the existing shebang is executable. Those edits do not change the synthesis.

## What changed

Original synthesised cues for the integrated equipment now live in a new pack, `public/audio/equipment-v1/` (22 mono 48 kHz PCM16 WAVs plus `manifest.json`). The existing `public/audio/v1/` WAVs were not regenerated or edited. `tools/generate-audio.py` was not edited. `tools/generate-equipment-audio.py` imports that generator's oscillators, envelopes and periodic FFT noise. Seed `20261202`. The committed bytes were produced with NumPy 2.4.6.

`public/audio.js` routes the simulation events already pushed on `game.events` to those cues. `public/main.js` was not changed: it already hands every event to `sound.event`, and the page-hide handler already calls `sound.pause()`.

`tools/export-standalone.mjs` now embeds both `./audio/v1/` and `./audio/equipment-v1/` WAV string literals. `public/standalone.html` was regenerated. `public/audio/index.html` lists the new cues for audition. `docs/AUDIO_SPEC.md` and `docs/AUDIO_QA.json` record the pack, the empty licensed-song slot, and the listening work still outstanding. `tests/equipment-audio.test.mjs` covers routing, rate limits, mute/pause/reset, hashes and generator determinism.

## Why

The integrated build already simulates the blaster, plasma cannon, laser rifle, drain lance, laser finder, hand grenade, mine, beacon, med patch, supply crate, Veil and pack deploy. Those events had no equipment cues. Playback stays presentation-only: a missing file warns and leaves the simulation running.

The licensed finder song slot `laser-finder-haddaway-cue` has `path: null`, `licence: null` and `status: 'missing'`. `laser_finder_started` plays the original placeholder `laser-finder-sting` (0.60 s, peak −12 dBFS, music gain 0.25, hard cap 3 s) while that slot is empty. No commercial audio was downloaded or imitated.

Pack deploy and pack reject reuse existing v1 cues (`flag-pickup` at gain 0.40, `impact` at gain 0.22). Active and starved drain share `drain-loop.wav`. Active playback is rate 1.00 and gain 0.34. Starved playback is rate 0.78 and gain 0.18, read from `player.drainBeam.state` only while a loop that `beam_started` already started is still playing.

## Cue list

| id | duration_seconds | bytes | sha256 |
|---|---:|---:|---|
| blaster-shot | 0.16 | 15404 | 9666c139996cf04236a47f54cb26e0273461cf3fa2f76deb9bb2ca4880727a9c |
| blaster-impact | 0.22 | 21164 | d33407dcb2bb96614664e1eb182908351126a3c9f2b46dae5016feda2eb3e4d5 |
| plasma-shot | 0.32 | 30764 | 1bfd47b3b26aca18d19a5be4ed381cbb8177da36869b32aea2d76aba13ffe8fa |
| plasma-blast | 0.46 | 44204 | da09242724086deb8668e2c36540404e6faf084f1eea1b344a287a45514ddfb7 |
| rifle-shot | 0.36 | 34604 | f6b7798b6d3c159dadc2fa7bdb1354f60786754d72581680402798bf5e237a3c |
| drain-start | 0.16 | 15404 | ed139ec9eb7df3ef4b74fe2d78174d92f7fdf5199821557b98b1580754ad5050 |
| drain-loop | 2 | 192044 | f80aea3a9d4367c0a943929a674d6c8e9548334a1d06e0fa01294a1e005879a6 |
| drain-stop | 0.18 | 17324 | d2b2d29d637661abcbbaf3304f460008c82226a69ac1d9e56d15a1a9add9b131 |
| laser-finder-sting | 0.6 | 57644 | 285adb9bbb7f60034c6cacd0bc91ad0d1a73d524b9d6de2026a1b0d197c88d29 |
| grenade-throw | 0.25 | 24044 | 17d5f07196b6816d8e1be108cb66813002d59a0cbe802c226ad538185086c4bd |
| grenade-bounce | 0.12 | 11564 | 83e3b9460c22a06cb3424b1639c7c22535ced8034f1d6e7c006a02a59fbd9521 |
| grenade-blast | 0.5 | 48044 | 0860cf04a34828b2ba509c3c2e6345089baa314bcea0c8dca5f0fee88645bacb |
| mine-toss | 0.28 | 26924 | e77f4c4706cc83946b4f16329ed2ee697e5a644c32eb882ed84c1ac5a5d74481 |
| mine-armed | 0.2 | 19244 | ed04b8e29d635dd1f0e7e77e324f7edf5340a58c4480ecfaa80a4b2284cabcc8 |
| mine-blast | 0.58 | 55724 | 986fee47b59199d0261f158faeeede134ea44ba425818ae10a236518d57afe9e |
| beacon-place | 0.3 | 28844 | afeb443f8632be3ce4db7c3924f245c1f6d16af5f56fa1cf5e2caf81268f3e35 |
| beacon-remove | 0.24 | 23084 | 37c443ed6de9e2ef8fa1b8a91834aab30ef3f53a8114e8cab7050a04915f1cad |
| pickup-patch | 0.42 | 40364 | 1bb85ded4b33fa9504f73ad1da245e4fe79d1ddc53de661b63f6e1b84bcb2d3e |
| pickup-crate | 0.38 | 36524 | ba47196c643163f4337d6d24f689ea4500b4018fae98c91abbadca7b9ad244d5 |
| veil-on | 0.28 | 26924 | 859675930ee6b777a8a37495cfa21cb6e90ed1c58fee9f649f5a70743dde8248 |
| veil-off | 0.24 | 23084 | 8962dd8c0c4fe7fa6436fba5f639504e3613f8988bc5b471c5033ac9e8940a9d |
| veil-depleted | 0.36 | 34604 | 5633f3c396f488d91836d136be64679c7995425c4921f1a287b1c36c038e1980 |

Pack totals: 22 files, 827,528 bytes, 8.61 seconds. `drain-loop` seam step is 3.05176e-05 linear, −90.309 dBFS. It is not an exact-zero wrap.

## Regeneration command

From the repository root, with NumPy importable on `python3`:

```sh
python3 tools/generate-equipment-audio.py
```

Compare a copy without overwriting the pack:

```sh
python3 tools/generate-equipment-audio.py --output-dir /tmp/long-feud-equipment-audio-check
```

This machine's `python3` is Homebrew 3.15 and has no NumPy. The command that produced and rechecked the committed bytes was:

```sh
PYTHONPATH="/Users/llm/.cache/uv/archive-v0/fu_V-mrThQ3tdPj_s-3BO/lib/python3.11/site-packages" python3.11 tools/generate-equipment-audio.py
```

The same `PYTHONPATH` and `python3.11` with `--output-dir /tmp/long-feud-equipment-audio-check` reproduced every SHA-256. The v1 manifest records NumPy 2.3.5. These equipment bytes are deterministic for NumPy 2.4.6.

## How verified

- Generator signal checks passed (finite samples, headroom, DC, one-shot endpoints, loop seam under 0.002).
- A second generation into `/tmp/long-feud-equipment-audio-check` matched the pack byte for byte (`mismatches none`). `git diff --quiet -- public/audio/v1` stayed clean (`v1 unchanged yes`).
- `npm test` with that `PYTHONPATH`: 345 tests, 345 pass, 0 fail. The previous baseline was 333. The new file adds the equipment cases. The determinism test regenerated the cues (duration_ms 282.56125) and did not take the "NumPy is not importable" fallback.
- `npm run export -- public/standalone.html` wrote `public/standalone.html`. A following check found 33 `data:audio/wav;base64` tokens, 33 unique hashes, 33 WAV files, no missing file, no extra hash, no leftover `./audio/v1/` or `./audio/equipment-v1/` path, and no external `.wav` attribute. HTML size 10,074,274 bytes.
- No browser was opened. The in-game mix was not played.

## Listening checks a human must still do

Subjective listening has not been done. `docs/AUDIO_QA.json` records `subjective_listening` as not performed and `browser_mix_playtest` as false.

On headphones and on speakers, confirm:

- Blaster, plasma, rifle, grenade and mine cues stay distinct while ski and jet layers are playing.
- Ten seconds of blaster fire does not pile up (launcher reports and blaster shots share a cap of three overlapping voices; world impacts, blasts and bounces share a cap of six).
- The lance hum starts on `beam_started`, drops in pitch and level when the beam is starved, and stops cleanly on `beam_stopped`. Pause, mute, reset and tab hide stop the loop with no stop flourish, and a late `beam_stopped` does not play `drain-stop` after that silence.
- The finder sting plays once for the local player, stays silent for 15 seconds, respects mute, lasts at most 3 seconds, and is the original chirp. The licensed song is absent.
- Veil on, off and depleted are distinct. Beacon place and remove are distinct. Med patch and supply crate are distinct.
- Pack deploy sounds like the existing flag pickup. Pack reject sounds like the existing short impact.

## Open questions

- `finderCue` defaults on and is stored in the existing `long-feud-audio-v1` settings key via `setFinderCue`. `index.html` was not an allowed file, so there is no menu control for that preference yet.
- `mine_armed` events in the simulation carry no `ownerId`. The cue plays unless `local === false` or an `ownerId` is present and is not the local actor.
- `energy_disrupted` fires on funded lance ticks and is intentionally silent. `ray_fired`, `mine_triggered` and `laser_finder_activated` also map to no extra cue, so the rifle shot, the mine blast and the finder sting are not doubled.
- A remote beam is silent when `shooterId` or `actorId` is not the local actor (`player` by default). A `beam_started` that omits both ids is treated as local.
- Browser mix, headphone balance and speaker balance are still open. This task forbade a browser.

## Verification command output

### `npm run export -- public/standalone.html`

```
> long-feud-movement-demo@0.1.0 export
> node tools/export-standalone.mjs public/standalone.html

/Users/llm/.peon/worktrees/longfeud-integration-lf-eqaudio/public/standalone.html
```

Exit code 0.

### Regenerated copy and hash comparison

Command:

```
PYTHONPATH="/Users/llm/.cache/uv/archive-v0/fu_V-mrThQ3tdPj_s-3BO/lib/python3.11/site-packages" python3.11 tools/generate-equipment-audio.py --output-dir /tmp/long-feud-equipment-audio-check
```

```
{
  "output": "/tmp/long-feud-equipment-audio-check",
  "asset_count": 22,
  "wav_bytes": 827528,
  "duration_seconds": 8.61,
  "numpy": "2.4.6",
  "checks": "format, finite signal, sample headroom, DC, one-shot endpoints and loop boundary checks passed"
}
mismatches none
v1 unchanged yes
```

Exit code 0. `drain-loop` in that manifest: `seam_step_linear` 3.05176e-05, `seam_step_dbfs` -90.309, `seam_exact_zero` false.

### Standalone embed check

```
{
  "embed_tokens": 33,
  "unique_embed_hashes": 33,
  "wav_files": 33,
  "missing": [],
  "extra_hash_count": 0,
  "leftover_relative_wav_paths": [],
  "external_wav_attrs": [],
  "html_bytes": 10074274
}
```

Exit code 0.

### `PYTHONPATH=... npm test`

The full TAP follows. Exit code 0. Summary at the end: tests 345, pass 345, fail 0, duration_ms 2442.886875.

```
> long-feud-movement-demo@0.1.0 test
> node --test tests/*.test.mjs

(node:29191) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
TAP version 13
# (node:29192) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: blaster shot debits 0.08 energy and spawns one bolt
ok 1 - blaster shot debits 0.08 energy and spawns one bolt
  ---
  duration_ms: 4.860625
  type: 'test'
  ...
# Subtest: blaster refuses below 0.08 without debit
ok 2 - blaster refuses below 0.08 without debit
  ---
  duration_ms: 53.853667
  type: 'test'
  ...
# Subtest: blaster at exactly 0.08 fires and leaves zero
ok 3 - blaster at exactly 0.08 fires and leaves zero
  ---
  duration_ms: 1.123083
  type: 'test'
  ...
# Subtest: held blaster repeats every 36 ticks
ok 4 - held blaster repeats every 36 ticks
  ---
  duration_ms: 26.330666
  type: 'test'
  ...
# Subtest: blaster hit deals 20 HP to a hostile and 0 to a friendly
ok 5 - blaster hit deals 20 HP to a hostile and 0 to a friendly
  ---
  duration_ms: 2.211167
  type: 'test'
  ...
# Subtest: blaster inherits half the shooter velocity
ok 6 - blaster inherits half the shooter velocity
  ---
  duration_ms: 0.263083
  type: 'test'
  ...
# Subtest: blaster bolt cannot tunnel through a 0.2 m wall at 200 m/s
ok 7 - blaster bolt cannot tunnel through a 0.2 m wall at 200 m/s
  ---
  duration_ms: 0.351792
  type: 'test'
  ...
# Subtest: blaster bolt expires after 240 ticks without damage
ok 8 - blaster bolt expires after 240 ticks without damage
  ---
  duration_ms: 31.312084
  type: 'test'
  ...
# Subtest: atomic shot is paid before jets
ok 9 - atomic shot is paid before jets
  ---
  duration_ms: 0.919625
  type: 'test'
  ...
# Subtest: blaster firing does not block recharge
ok 10 - blaster firing does not block recharge
  ---
  duration_ms: 6.037292
  type: 'test'
  ...
# (node:29193) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: lance on hostile for 1 s deals 8 HP and removes 0.40 energy
ok 11 - lance on hostile for 1 s deals 8 HP and removes 0.40 energy
  ---
  duration_ms: 82.085167
  type: 'test'
  ...
# Subtest: lance does nothing to a friendly
ok 12 - lance does nothing to a friendly
  ---
  duration_ms: 12.171042
  type: 'test'
  ...
# Subtest: lance with no target costs nothing and does not block recharge
ok 13 - lance with no target costs nothing and does not block recharge
  ---
  duration_ms: 15.6195
  type: 'test'
  ...
# Subtest: lance needs 0.03 to start
ok 14 - lance needs 0.03 to start
  ---
  duration_ms: 0.42
  type: 'test'
  ...
# Subtest: starved lance blocks recharge and deals nothing
ok 15 - starved lance blocks recharge and deals nothing
  ---
  duration_ms: 26.602333
  type: 'test'
  ...
# Subtest: partial funding scales both effects
ok 16 - partial funding scales both effects
  ---
  duration_ms: 2.467792
  type: 'test'
  ...
# Subtest: lance stops beyond 35 m and behind cover
ok 17 - lance stops beyond 35 m and behind cover
  ---
  duration_ms: 26.989541
  type: 'test'
  ...
# Subtest: shield absorbs lance damage then disruption takes the rest
ok 18 - shield absorbs lance damage then disruption takes the rest
  ---
  duration_ms: 2.231125
  type: 'test'
  ...
# Subtest: lance cancels the target's medkit
ok 19 - lance cancels the target's medkit
  ---
  duration_ms: 0.832
  type: 'test'
  ...
# Subtest: lance is firing for medkit and station rules
ok 20 - lance is firing for medkit and station rules
  ---
  duration_ms: 1.182333
  type: 'test'
  ...
# Subtest: switching item stops the beam with reason switched
ok 21 - switching item stops the beam with reason switched
  ---
  duration_ms: 0.75325
  type: 'test'
  ...
# Subtest: target death stops with target_dead and later same-tick lance energy is refunded
ok 22 - target death stops with target_dead and later same-tick lance energy is refunded
  ---
  duration_ms: 10.086083
  type: 'test'
  ...
# Subtest: fresh attempt resets drainBeam to idle
ok 23 - fresh attempt resets drainBeam to idle
  ---
  duration_ms: 2.338208
  type: 'test'
  ...
# Subtest: practice target takes lance HP and no energy disruption
ok 24 - practice target takes lance HP and no energy disruption
  ---
  duration_ms: 0.675
  type: 'test'
  ...
# (node:29195) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: plasma spawns full 30/40/50 per suit
ok 25 - plasma spawns full 30/40/50 per suit
  ---
  duration_ms: 1.660208
  type: 'test'
  ...
# Subtest: plasma shot spends one round and no energy
ok 26 - plasma shot spends one round and no energy
  ---
  duration_ms: 3.708667
  type: 'test'
  ...
# Subtest: empty plasma rejects with no_ammo and spawns nothing
ok 27 - empty plasma rejects with no_ammo and spawns nothing
  ---
  duration_ms: 0.342416
  type: 'test'
  ...
# Subtest: plasma direct hit deals 55 to a hostile, no velocity change
ok 28 - plasma direct hit deals 55 to a hostile, no velocity change
  ---
  duration_ms: 14.0475
  type: 'test'
  ...
# Subtest: plasma falloff at 2 m deals 27.5
ok 29 - plasma falloff at 2 m deals 27.5
  ---
  duration_ms: 4.284792
  type: 'test'
  ...
# Subtest: plasma blast behind a wall deals 0
ok 30 - plasma blast behind a wall deals 0
  ---
  duration_ms: 4.074792
  type: 'test'
  ...
# Subtest: plasma at the shooter's feet costs HP but adds no impulse
ok 31 - plasma at the shooter's feet costs HP but adds no impulse
  ---
  duration_ms: 1.151875
  type: 'test'
  ...
# Subtest: plasma bolt expires after 360 ticks with no blast
ok 32 - plasma bolt expires after 360 ticks with no blast
  ---
  duration_ms: 61.578708
  type: 'test'
  ...
# Subtest: plasma interval is 72 ticks
ok 33 - plasma interval is 72 ticks
  ---
  duration_ms: 16.824209
  type: 'test'
  ...
# Subtest: station refills empty plasma in 1 s of supply
ok 34 - station refills empty plasma in 1 s of supply
  ---
  duration_ms: 25.410667
  type: 'test'
  ...
# Subtest: refit adding plasma starts empty
ok 35 - refit adding plasma starts empty
  ---
  duration_ms: 4.642666
  type: 'test'
  ...
# Subtest: plasma cap rejects without spending
ok 36 - plasma cap rejects without spending
  ---
  duration_ms: 0.474458
  type: 'test'
  ...
# Subtest: plasma friendly block deals 0 and the blast still reaches the shooter
ok 37 - plasma friendly block deals 0 and the blast still reaches the shooter
  ---
  duration_ms: 1.795167
  type: 'test'
  ...
# Subtest: plasma muzzle obstruction detonates at the near face
ok 38 - plasma muzzle obstruction detonates at the near face
  ---
  duration_ms: 0.558459
  type: 'test'
  ...
# Subtest: plasma inherits 0.3 of shooter velocity
ok 39 - plasma inherits 0.3 of shooter velocity
  ---
  duration_ms: 0.333166
  type: 'test'
  ...
# Subtest: plasma and disc blasts each damage a hostile actor exactly once
ok 40 - plasma and disc blasts each damage a hostile actor exactly once
  ---
  duration_ms: 3.452375
  type: 'test'
  ...
# (node:29196) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: rifle legal only on light with energy pack
ok 41 - rifle legal only on light with energy pack
  ---
  duration_ms: 0.9695
  type: 'test'
  ...
# Subtest: rifle full charge spends 0.60 and deals 75
ok 42 - rifle full charge spends 0.60 and deals 75
  ---
  duration_ms: 8.768292
  type: 'test'
  ...
# Subtest: rifle partial charge is linear
ok 43 - rifle partial charge is linear
  ---
  duration_ms: 7.387291
  type: 'test'
  ...
# Subtest: rifle refuses below 0.20
ok 44 - rifle refuses below 0.20
  ---
  duration_ms: 0.61175
  type: 'test'
  ...
# Subtest: rifle stops at the first solid
ok 45 - rifle stops at the first solid
  ---
  duration_ms: 4.586416
  type: 'test'
  ...
# Subtest: rifle range is 500 m
ok 46 - rifle range is 500 m
  ---
  duration_ms: 5.223667
  type: 'test'
  ...
# Subtest: rifle is semi-automatic
ok 47 - rifle is semi-automatic
  ---
  duration_ms: 27.06675
  type: 'test'
  ...
# Subtest: rifle press inside the interval does nothing and is not queued
ok 48 - rifle press inside the interval does nothing and is not queued
  ---
  duration_ms: 12.329417
  type: 'test'
  ...
# Subtest: friendly blocks rifle and takes 0
ok 49 - friendly blocks rifle and takes 0
  ---
  duration_ms: 2.601542
  type: 'test'
  ...
# Subtest: shield absorbs rifle damage
ok 50 - shield absorbs rifle damage
  ---
  duration_ms: 1.988083
  type: 'test'
  ...
# Subtest: firePressed survives a zero-tick frame and is consumed once
ok 51 - firePressed survives a zero-tick frame and is consumed once
  ---
  duration_ms: 0.240583
  type: 'test'
  ...
# (node:29197) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: ski sound requires ground contact and held ski; wind remains audible in flight
ok 52 - ski sound requires ground contact and held ski; wind remains audible in flight
  ---
  duration_ms: 0.550167
  type: 'test'
  ...
# Subtest: ground contact mix follows tangent speed, while vertical falling contributes to wind
ok 53 - ground contact mix follows tangent speed, while vertical falling contributes to wind
  ---
  duration_ms: 1.834541
  type: 'test'
  ...
# Subtest: jet audio follows actual thrust, independent of speed or stored energy
ok 54 - jet audio follows actual thrust, independent of speed or stored energy
  ---
  duration_ms: 0.141542
  type: 'test'
  ...
# Subtest: paused state is silent and movement layers remain bounded at exceptional speeds
ok 55 - paused state is silent and movement layers remain bounded at exceptional speeds
  ---
  duration_ms: 0.13125
  type: 'test'
  ...
# Subtest: landing responds to incoming normal velocity and ignores tangential travel
ok 56 - landing responds to incoming normal velocity and ignores tangential travel
  ---
  duration_ms: 0.081625
  type: 'test'
  ...
# backdrop-stats {"triangles":42640,"drawCalls":5,"budget":60000,"skyTriangles":2208,"ridgeTriangles":38320,"shellTriangles":1804,"structureTriangles":128,"lightTriangles":180,"quietWorksTriangles":2064,"minorWorksTriangles":48,"seamVertices":1056,"seamGapMetres":0,"nearJoinDegrees":1.3333726843647355,"perimeterClearanceMetres":0,"worksClearanceMetres":338,"sunDirection":{"x":-0.764655042137058,"y":0.5000000275529867,"z":-0.4065742724046698},"quietBounds":{"minX":2416,"maxX":2860,"minY":134.0601291304121,"maxY":861.9532470703125,"minZ":-750,"maxZ":778},"minorBounds":{"minX":-2648,"maxX":-2386,"minY":142.77085230324533,"maxY":344.7708435058594,"minZ":-420,"maxZ":-60}}
# (node:29198) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: backdrop recipe builds the same geometry twice and stays in budget
ok 57 - backdrop recipe builds the same geometry twice and stays in budget
  ---
  duration_ms: 81.877125
  type: 'test'
  ...
# Subtest: ridge, shell, structure and lights stay outside the terrain square
ok 58 - ridge, shell, structure and lights stay outside the terrain square
  ---
  duration_ms: 29.195167
  type: 'test'
  ...
# Subtest: the near ridge sits on the terrain perimeter with a flat join
ok 59 - the near ridge sits on the terrain perimeter with a flat join
  ---
  duration_ms: 18.522916
  type: 'test'
  ...
# Subtest: the east slope faces the valley and solid parts keep outward normals
ok 60 - the east slope faces the valley and solid parts keep outward normals
  ---
  duration_ms: 12.814708
  type: 'test'
  ...
# Subtest: from the valley the far crest clears the middle crest, which clears the near crest
ok 61 - from the valley the far crest clears the middle crest, which clears the near crest
  ---
  duration_ms: 36.76775
  type: 'test'
  ...
# Subtest: the sky shader follows the recipe and does not use scene fog
ok 62 - the sky shader follows the recipe and does not use scene fog
  ---
  duration_ms: 33.9835
  type: 'test'
  ...
# Subtest: world art keeps the lights and fog and no longer builds the placeholder ridge
ok 63 - world art keeps the lights and fog and no longer builds the placeholder ridge
  ---
  duration_ms: 22.338791
  type: 'test'
  ...
# (node:29199) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: level launcher solutions match the closed form
ok 64 - level launcher solutions match the closed form
  ---
  duration_ms: 1.735542
  type: 'test'
  ...
# Subtest: beyond nominal range is out_of_range
ok 65 - beyond nominal range is out_of_range
  ---
  duration_ms: 2.690791
  type: 'test'
  ...
# Subtest: inherited velocity is honoured
ok 66 - inherited velocity is honoured
  ---
  duration_ms: 0.628333
  type: 'test'
  ...
# Subtest: same target gives unarmed low and clear high
ok 67 - same target gives unarmed low and clear high
  ---
  duration_ms: 63.305916
  type: 'test'
  ...
# Subtest: mortar arming boundary
ok 68 - mortar arming boundary
  ---
  duration_ms: 49.809916
  type: 'test'
  ...
# Subtest: wall gives blocked
ok 69 - wall gives blocked
  ---
  duration_ms: 24.156917
  type: 'test'
  ...
# Subtest: low ceiling blocks the high arc
ok 70 - low ceiling blocks the high arc
  ---
  duration_ms: 2.931875
  type: 'test'
  ...
# Subtest: target above and below
ok 71 - target above and below
  ---
  duration_ms: 0.34075
  type: 'test'
  ...
# Subtest: solver is deterministic
ok 72 - solver is deterministic
  ---
  duration_ms: 50.152875
  type: 'test'
  ...
# Subtest: second muzzle pass still reaches a flat target
ok 73 - second muzzle pass still reaches a flat target
  ---
  duration_ms: 23.035375
  type: 'test'
  ...
# Subtest: path trace matches the live shell first contact
ok 74 - path trace matches the live shell first contact
  ---
  duration_ms: 11.00925
  type: 'test'
  ...
# Subtest: muzzle offset matches the core eye offset
ok 75 - muzzle offset matches the core eye offset
  ---
  duration_ms: 0.072958
  type: 'test'
  ...
# Subtest: primary target prefers the smaller aim angle and the lower id
ok 76 - primary target prefers the smaller aim angle and the lower id
  ---
  duration_ms: 0.109542
  type: 'test'
  ...
# Subtest: helper recomputes every 12 ticks and at once when the target changes
ok 77 - helper recomputes every 12 ticks and at once when the target changes
  ---
  duration_ms: 72.800042
  type: 'test'
  ...
# Subtest: helper matches live launch
ok 78 - helper matches live launch
  ---
  duration_ms: 44.144083
  type: 'test'
  ...
# Subtest: helper arming state matches live shell
ok 79 - helper arming state matches live shell
  ---
  duration_ms: 55.321375
  type: 'test'
  ...
# Subtest: helper reads speed, gravity, inheritance, muzzle and arming from the live config
ok 80 - helper reads speed, gravity, inheritance, muzzle and arming from the live config
  ---
  duration_ms: 66.525
  type: 'test'
  ...
# (node:29200) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: beacon places on flat ground within 3 m
ok 81 - beacon places on flat ground within 3 m
  ---
  duration_ms: 8.301458
  type: 'test'
  ...
# Subtest: invalid placement consumes nothing
ok 82 - invalid placement consumes nothing
  ---
  duration_ms: 4.134833
  type: 'test'
  ...
# Subtest: owner cap of three deployed
ok 83 - owner cap of three deployed
  ---
  duration_ms: 3.867833
  type: 'test'
  ...
# Subtest: F prefers the station inside the service volume
ok 84 - F prefers the station inside the service volume
  ---
  duration_ms: 1.675667
  type: 'test'
  ...
# Subtest: F removes an aimed own beacon outside stations
ok 85 - F removes an aimed own beacon outside stations
  ---
  duration_ms: 0.593833
  type: 'test'
  ...
# Subtest: beacon expires at 120 s
ok 86 - beacon expires at 120 s
  ---
  duration_ms: 115.245541
  type: 'test'
  ...
# Subtest: hostile blast destroys beacon; friendly does nothing
ok 87 - hostile blast destroys beacon; friendly does nothing
  ---
  duration_ms: 11.204
  type: 'test'
  ...
# Subtest: refit does not duplicate deployed beacons
ok 88 - refit does not duplicate deployed beacons
  ---
  duration_ms: 3.827083
  type: 'test'
  ...
# (node:29201) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: level presentation holds the honeycomb sizes and leaves the countdown rules alone
ok 89 - level presentation holds the honeycomb sizes and leaves the countdown rules alone
  ---
  duration_ms: 0.474
  type: 'test'
  ...
# Subtest: pointy-top cells are about 6 m across and only a thin band sits on the outline
ok 90 - pointy-top cells are about 6 m across and only a thin band sits on the outline
  ---
  duration_ms: 9.635875
  type: 'test'
  ...
# Subtest: the grid is gone past 150 m, bright ahead of the player, and dissolved at the top
ok 91 - the grid is gone past 150 m, bright ahead of the player, and dissolved at the top
  ---
  duration_ms: 0.155417
  type: 'test'
  ...
# Subtest: the strip lies in the boundary plane, follows the foot, and stays local
ok 92 - the strip lies in the boundary plane, follows the foot, and stays local
  ---
  duration_ms: 1.1935
  type: 'test'
  ...
# Subtest: the foot uses the valley heightfield and the mesh is one non-solid draw
ok 93 - the foot uses the valley heightfield and the mesh is one non-solid draw
  ---
  duration_ms: 2.072708
  type: 'test'
  ...
# (node:29202) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: countdown starts when the player is outside the mission area, including high above it
ok 94 - countdown starts when the player is outside the mission area, including high above it
  ---
  duration_ms: 16.191083
  type: 'test'
  ...
# Subtest: countdown stops on re-entry, refills at one second per second, and resumes from the partial value
ok 95 - countdown stops on re-entry, refills at one second per second, and resumes from the partial value
  ---
  duration_ms: 26.439625
  type: 'test'
  ...
# Subtest: at zero the attempt is failed, the player stays put, and it waits for restart
ok 96 - at zero the attempt is failed, the player stays put, and it waits for restart
  ---
  duration_ms: 0.783042
  type: 'test'
  ...
# Subtest: a carrier leaving the mission area loses the flag at once and the phase returns to outbound
ok 97 - a carrier leaving the mission area loses the flag at once and the phase returns to outbound
  ---
  duration_ms: 0.813459
  type: 'test'
  ...
# Subtest: entering the last 20 m of terrain fails the attempt immediately
ok 98 - entering the last 20 m of terrain fails the attempt immediately
  ---
  duration_ms: 0.256834
  type: 'test'
  ...
# Subtest: a completed run stays complete outside the mission area and the player is not moved
ok 99 - a completed run stays complete outside the mission area and the player is not moved
  ---
  duration_ms: 0.093791
  type: 'test'
  ...
# building-view {"pieces":59,"drawCalls":6,"triangles":1054}
# (node:29205) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: step height is the stage value
ok 100 - step height is the stage value
  ---
  duration_ms: 2.295
  type: 'test'
  ...
# Subtest: a suit stands on a box top
ok 101 - a suit stands on a box top
  ---
  duration_ms: 2.79475
  type: 'test'
  ...
# Subtest: wall slide keeps tangential speed within 2%
ok 102 - wall slide keeps tangential speed within 2%
  ---
  duration_ms: 0.94075
  type: 'test'
  ...
# Subtest: a ceiling stops upward motion and clamps vy <= 0
ok 103 - a ceiling stops upward motion and clamps vy <= 0
  ---
  duration_ms: 0.892625
  type: 'test'
  ...
# Subtest: a 0.45 m step is climbed and a 0.5 m step is not
ok 104 - a 0.45 m step is climbed and a 0.5 m step is not
  ---
  duration_ms: 1.078083
  type: 'test'
  ...
# Subtest: no suit tunnels a 0.8 m wall at guard speed
ok 105 - no suit tunnels a 0.8 m wall at guard speed
  ---
  duration_ms: 8.486875
  type: 'test'
  ...
# Subtest: a 12 degree ramp matches a 12 degree terrain run within 2% after 3 s
ok 106 - a 12 degree ramp matches a 12 degree terrain run within 2% after 3 s
  ---
  duration_ms: 9.996333
  type: 'test'
  ...
# Subtest: a ramp is walkable: boots gain height up the slope
ok 107 - a ramp is walkable: boots gain height up the slope
  ---
  duration_ms: 3.0665
  type: 'test'
  ...
# Subtest: every doorway and corridor admits all three suits
ok 108 - every doorway and corridor admits all three suits
  ---
  duration_ms: 4.244916
  type: 'test'
  ...
# Subtest: createPlayer at HOME and ENEMY stands inside the spawn room, facing the door
ok 109 - createPlayer at HOME and ENEMY stands inside the spawn room, facing the door
  ---
  duration_ms: 0.713584
  type: 'test'
  ...
# Subtest: no base piece is within 12 m of its flag, and the lane stays open except the waystation
ok 110 - no base piece is within 12 m of its flag, and the lane stays open except the waystation
  ---
  duration_ms: 6.788583
  type: 'test'
  ...
# Subtest: every home piece has an enemy twin within 0.01 m and 1e-6 rad
ok 111 - every home piece has an enemy twin within 0.01 m and 1e-6 rad
  ---
  duration_ms: 0.53325
  type: 'test'
  ...
# Subtest: no terrain rises through a floor
ok 112 - no terrain rises through a floor
  ---
  duration_ms: 0.360459
  type: 'test'
  ...
# Subtest: a hall wall blocks a disc and the doorway does not
ok 113 - a hall wall blocks a disc and the doorway does not
  ---
  duration_ms: 7.037125
  type: 'test'
  ...
# Subtest: a light suit jets from the apron onto the roof, and the parapet stops a walk
ok 114 - a light suit jets from the apron onto the roof, and the parapet stops a walk
  ---
  duration_ms: 11.61925
  type: 'test'
  ...
# Subtest: all three suits ski the waystation at 30 m/s without dropping more than 5%
ok 115 - all three suits ski the waystation at 30 m/s without dropping more than 5%
  ---
  duration_ms: 8.538625
  type: 'test'
  ...
# Subtest: building view draws the collision pieces in a handful of calls
ok 116 - building view draws the collision pieces in a handful of calls
  ---
  duration_ms: 6.754666
  type: 'test'
  ...
# Subtest: forward from spawn reaches the flag stand
ok 117 - forward from spawn reaches the flag stand
  ---
  duration_ms: 6.846666
  type: 'test'
  ...
# Subtest: a straight walk out the open route is unchanged when the level solids are removed
ok 118 - a straight walk out the open route is unchanged when the level solids are removed
  ---
  duration_ms: 7.268417
  type: 'test'
  ...
# Subtest: the base is one connected building behind the flag
ok 119 - the base is one connected building behind the flag
  ---
  duration_ms: 0.976417
  type: 'test'
  ...
# (node:29206) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: bay solid blocks walking: every suit stops at the side wall and never ends inside it
ok 120 - bay solid blocks walking: every suit stops at the side wall and never ends inside it
  ---
  duration_ms: 51.632625
  type: 'test'
  ...
# Subtest: bay roof supports a player: landing rests at roof height and walking off falls
ok 121 - bay roof supports a player: landing rests at roof height and walking off falls
  ---
  duration_ms: 18.349458
  type: 'test'
  ...
# Subtest: capsules fit the service volume at every corner and the centre of both bays
ok 122 - capsules fit the service volume at every corner and the centre of both bays
  ---
  duration_ms: 0.612
  type: 'test'
  ...
# Subtest: through lane clear: no solid intersects abs(z) <= 10 between the flags
ok 123 - through lane clear: no solid intersects abs(z) <= 10 between the flags
  ---
  duration_ms: 0.473708
  type: 'test'
  ...
# Subtest: projectile vs solid: disc, chaingun, grenade and mortar stop at a bay wall with no 425 m/s tunnel
ok 124 - projectile vs solid: disc, chaingun, grenade and mortar stop at a bay wall with no 425 m/s tunnel
  ---
  duration_ms: 18.280958
  type: 'test'
  ...
# Subtest: wall blocks blast: a bay wall stops damage and impulse that the same offset deals in the open
ok 125 - wall blocks blast: a bay wall stops damage and impulse that the same offset deals in the open
  ---
  duration_ms: 3.132375
  type: 'test'
  ...
# (node:29207) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: disc jump spends one disc and health and leaves the ground without jump or jet
ok 126 - disc jump spends one disc and health and leaves the ground without jump or jet
  ---
  duration_ms: 38.19525
  type: 'test'
  ...
# Subtest: closer exposed blast deals strictly more damage and impulse than a farther one
ok 127 - closer exposed blast deals strictly more damage and impulse than a farther one
  ---
  duration_ms: 3.043333
  type: 'test'
  ...
# Subtest: medium and heavy blast impulse is the light impulse divided by suit mass
ok 128 - medium and heavy blast impulse is the light impulse divided by suit mass
  ---
  duration_ms: 1.37275
  type: 'test'
  ...
# Subtest: blast launch survives ski-off walking and landing still stops
ok 129 - blast launch survives ski-off walking and landing still stops
  ---
  duration_ms: 0.40275
  type: 'test'
  ...
# Subtest: terrain between a blast and the player blocks damage and impulse
ok 130 - terrain between a blast and the player blocks damage and impulse
  ---
  duration_ms: 0.8055
  type: 'test'
  ...
# Subtest: one explosion applies one damage event per target
ok 131 - one explosion applies one damage event per target
  ---
  duration_ms: 3.048458
  type: 'test'
  ...
# Subtest: disc speed, inheritance, expiry, cooldown and empty ammo follow the launcher
ok 132 - disc speed, inheritance, expiry, cooldown and empty ammo follow the launcher
  ---
  duration_ms: 67.345833
  type: 'test'
  ...
# Subtest: a disc cannot pass through terrain or a practice target between ticks
ok 133 - a disc cannot pass through terrain or a practice target between ticks
  ---
  duration_ms: 0.924666
  type: 'test'
  ...
# Subtest: default jet drain, recharge and trajectory match the normalised energy pool
ok 134 - default jet drain, recharge and trajectory match the normalised energy pool
  ---
  duration_ms: 46.364042
  type: 'test'
  ...
# Subtest: medkit heals once, stops on damage, and does not overheal
ok 135 - medkit heals once, stops on damage, and does not overheal
  ---
  duration_ms: 40.287417
  type: 'test'
  ...
# Subtest: a lethal self-blast fails the attempt once and reset clears combat state
ok 136 - a lethal self-blast fails the attempt once and reset clears combat state
  ---
  duration_ms: 0.601666
  type: 'test'
  ...
# Subtest: render cadence does not change the combat simulation
ok 137 - render cadence does not change the combat simulation
  ---
  duration_ms: 50.03375
  type: 'test'
  ...
# Long Feud: some audio could not load; gameplay continues silently for those cues.
# (node:29208) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: equipment events map to cues that exist in a manifest and on disk
ok 138 - equipment events map to cues that exist in a manifest and on disk
  ---
  duration_ms: 5.315833
  type: 'test'
  ...
# Subtest: the licensed finder song slot is empty
ok 139 - the licensed finder song slot is empty
  ---
  duration_ms: 2.496
  type: 'test'
  ...
# Subtest: blaster, plasma and rifle shots keep their rate limits
ok 140 - blaster, plasma and rifle shots keep their rate limits
  ---
  duration_ms: 0.394583
  type: 'test'
  ...
# Subtest: finder sting cooldown is 15 seconds and is local only
ok 141 - finder sting cooldown is 15 seconds and is local only
  ---
  duration_ms: 0.312
  type: 'test'
  ...
# Subtest: drain audio follows beam edges, and veil or deploy edges do not repeat
ok 142 - drain audio follows beam edges, and veil or deploy edges do not repeat
  ---
  duration_ms: 0.79775
  type: 'test'
  ...
# Subtest: mute, pause and reset on the gate block new cues without replaying them
ok 143 - mute, pause and reset on the gate block new cues without replaying them
  ---
  duration_ms: 0.150375
  type: 'test'
  ...
# Subtest: committed equipment and v1 wav hashes match their manifests
ok 144 - committed equipment and v1 wav hashes match their manifests
  ---
  duration_ms: 3.208417
  type: 'test'
  ...
# Subtest: equipment generator output is deterministic when NumPy is available
ok 145 - equipment generator output is deterministic when NumPy is available
  ---
  duration_ms: 282.56125
  type: 'test'
  ...
# Subtest: playback stays inside voice budgets and caps the finder sting at 3 seconds
ok 146 - playback stays inside voice budgets and caps the finder sting at 3 seconds
  ---
  duration_ms: 2.278416
  type: 'test'
  ...
# Subtest: pause, mute and reset silence every voice and do not replay missed cues
ok 147 - pause, mute and reset silence every voice and do not replay missed cues
  ---
  duration_ms: 1.828
  type: 'test'
  ...
# Subtest: a missing equipment file does not throw and does not block other cues
ok 148 - a missing equipment file does not throw and does not block other cues
  ---
  duration_ms: 1.283625
  type: 'test'
  ...
# Subtest: the drain loop retunes starved playback on the shared cue and stops on release
ok 149 - the drain loop retunes starved playback on the shared cue and stops on release
  ---
  duration_ms: 0.661084
  type: 'test'
  ...
# (node:29209) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: development loadout URL: absent, valid, invalid, capacity, pack
ok 150 - development loadout URL: absent, valid, invalid, capacity, pack
  ---
  duration_ms: 1.762208
  type: 'test'
  ...
# Subtest: draw list snaps every equipment body to the simulated position
ok 151 - draw list snaps every equipment body to the simulated position
  ---
  duration_ms: 1.415833
  type: 'test'
  ...
# Subtest: pooled slots are reused and a reset draws nothing until the next map
ok 152 - pooled slots are reused and a reset draws nothing until the next map
  ---
  duration_ms: 0.21875
  type: 'test'
  ...
# Subtest: gear readout covers counts, starved lance, finder, veil and the helper
ok 153 - gear readout covers counts, starved lance, finder, veil and the helper
  ---
  duration_ms: 0.485625
  type: 'test'
  ...
# (node:29210) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: disc on own mine gives two accounted blasts
ok 154 - disc on own mine gives two accounted blasts
  ---
  duration_ms: 8.316583
  type: 'test'
  ...
# Subtest: a mine detonates once under simultaneous blasts
ok 155 - a mine detonates once under simultaneous blasts
  ---
  duration_ms: 2.003834
  type: 'test'
  ...
# Subtest: mine blast alone does not chain an intact mine
ok 156 - mine blast alone does not chain an intact mine
  ---
  duration_ms: 2.896625
  type: 'test'
  ...
# Subtest: cover blocks mine damage
ok 157 - cover blocks mine damage
  ---
  duration_ms: 5.404083
  type: 'test'
  ...
# Subtest: friendly policy holds through chains
ok 158 - friendly policy holds through chains
  ---
  duration_ms: 5.812416
  type: 'test'
  ...
# Subtest: queue bound carries over in order
ok 159 - queue bound carries over in order
  ---
  duration_ms: 30.951125
  type: 'test'
  ...
# Subtest: light mine self-blast at zero distance is lethal
ok 160 - light mine self-blast at zero distance is lethal
  ---
  duration_ms: 1.554208
  type: 'test'
  ...
# Subtest: one explosion evaluates each actor once
ok 161 - one explosion evaluates each actor once
  ---
  duration_ms: 1.05225
  type: 'test'
  ...
# (node:29211) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: finder costs one held slot and is universal
ok 162 - finder costs one held slot and is universal
  ---
  duration_ms: 1.897833
  type: 'test'
  ...
# Subtest: start needs 0.05 energy
ok 163 - start needs 0.05 energy
  ---
  duration_ms: 5.676875
  type: 'test'
  ...
# Subtest: drain is 0.15 per second and blocks recharge
ok 164 - drain is 0.15 per second and blocks recharge
  ---
  duration_ms: 38.587208
  type: 'test'
  ...
# Subtest: energy exhaustion stops and needs release
ok 165 - energy exhaustion stops and needs release
  ---
  duration_ms: 1.435875
  type: 'test'
  ...
# Subtest: designation tracks first hit and clears on miss
ok 166 - designation tracks first hit and clears on miss
  ---
  duration_ms: 1.2695
  type: 'test'
  ...
# Subtest: designation never passes through a wall
ok 167 - designation never passes through a wall
  ---
  duration_ms: 19.692291
  type: 'test'
  ...
# Subtest: cue event respects 15 s cooldown
ok 168 - cue event respects 15 s cooldown
  ---
  duration_ms: 120.710458
  type: 'test'
  ...
# Subtest: switch, refit and hold do not reset the cue cooldown
ok 169 - switch, refit and hold do not reset the cue cooldown
  ---
  duration_ms: 156.287708
  type: 'test'
  ...
# Subtest: stop reasons
ok 170 - stop reasons
  ---
  duration_ms: 8.017
  type: 'test'
  ...
# Subtest: finder designation feeds the helper
ok 171 - finder designation feeds the helper
  ---
  duration_ms: 9.342333
  type: 'test'
  ...
# (node:29212) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: exercise remains ready inside the home start region and starts on departure
ok 172 - exercise remains ready inside the home start region and starts on departure
  ---
  duration_ms: 6.143
  type: 'test'
  ...
# Subtest: passing high above the enemy or home standard does not collect or capture
ok 173 - passing high above the enemy or home standard does not collect or capture
  ---
  duration_ms: 0.359917
  type: 'test'
  ...
# Subtest: swept proximity collects the enemy standard even with endpoints outside its radius
ok 174 - swept proximity collects the enemy standard even with endpoints outside its radius
  ---
  duration_ms: 0.251458
  type: 'test'
  ...
# Subtest: swept return captures once and freezes the completion timer
ok 175 - swept return captures once and freezes the completion timer
  ---
  duration_ms: 0.225166
  type: 'test'
  ...
# Subtest: reset clears a completed attempt, projectiles, hits, and target cooldowns
ok 176 - reset clears a completed attempt, projectiles, hits, and target cooldowns
  ---
  duration_ms: 0.504125
  type: 'test'
  ...
# Subtest: a fired projectile hits a visible nearby target and starts its respawn timer
ok 177 - a fired projectile hits a visible nearby target and starts its respawn timer
  ---
  duration_ms: 19.361833
  type: 'test'
  ...
# Subtest: flag stands are at x = ±900, distinct from the spawn pads, and a carry to the home stand completes the run
ok 178 - flag stands are at x = ±900, distinct from the spawn pads, and a carry to the home stand completes the run
  ---
  duration_ms: 0.615083
  type: 'test'
  ...
# Subtest: projectiles expire after their maximum lifetime
ok 179 - projectiles expire after their maximum lifetime
  ---
  duration_ms: 1.211167
  type: 'test'
  ...
# (node:29259) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: grain generator is deterministic and tiles, including across zero
ok 180 - grain generator is deterministic and tiles, including across zero
  ---
  duration_ms: 209.701708
  type: 'test'
  ...
# Subtest: checked-in grain matches the generator, the png and the recorded hash
ok 181 - checked-in grain matches the generator, the png and the recorded hash
  ---
  duration_ms: 153.384083
  type: 'test'
  ...
# Subtest: grain has crust contrast and shallow normals, not cliffs
ok 182 - grain has crust contrast and shallow normals, not cliffs
  ---
  duration_ms: 140.619667
  type: 'test'
  ...
# Subtest: level presentation has a complete finite ground, sun, fill and linear haze
ok 183 - level presentation has a complete finite ground, sun, fill and linear haze
  ---
  duration_ms: 0.434667
  type: 'test'
  ...
# Subtest: sun position is 30 degrees up at azimuth 208, and the ground is not the fog colour
ok 184 - sun position is 30 degrees up at azimuth 208, and the ground is not the fog colour
  ---
  duration_ms: 0.124833
  type: 'test'
  ...
# Subtest: haze is clear through 600 m, light at the far base, and thick farther out
ok 185 - haze is clear through 600 m, light at the far base, and thick farther out
  ---
  duration_ms: 0.062708
  type: 'test'
  ...
# Subtest: ground material uploads every look parameter and does not scroll the grain
ok 186 - ground material uploads every look parameter and does not scroll the grain
  ---
  duration_ms: 2.165209
  type: 'test'
  ...
# Subtest: an upward normal maps grain +Z to world +Z
ok 187 - an upward normal maps grain +Z to world +Z
  ---
  duration_ms: 0.060667
  type: 'test'
  ...
# Subtest: terrain chunks share the ground material and carry no vertex colour
ok 188 - terrain chunks share the ground material and carry no vertex colour
  ---
  duration_ms: 35.387292
  type: 'test'
  ...
# Subtest: scene haze is linear fog taken from the level
ok 189 - scene haze is linear fog taken from the level
  ---
  duration_ms: 37.224666
  type: 'test'
  ...
# (node:29260) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: charge strength maps 0 to 120 ticks onto 0.3 to 1.0
ok 190 - charge strength maps 0 to 120 ticks onto 0.3 to 1.0
  ---
  duration_ms: 47.311959
  type: 'test'
  ...
# Subtest: fuse starts on release not on press
ok 191 - fuse starts on release not on press
  ---
  duration_ms: 82.207042
  type: 'test'
  ...
# Subtest: moving thrower inherits full velocity
ok 192 - moving thrower inherits full velocity
  ---
  duration_ms: 0.468792
  type: 'test'
  ...
# Subtest: cancel on input clear throws nothing
ok 193 - cancel on input clear throws nothing
  ---
  duration_ms: 0.282792
  type: 'test'
  ...
# Subtest: throw lock blocks a second throw for 60 ticks
ok 194 - throw lock blocks a second throw for 60 ticks
  ---
  duration_ms: 5.392583
  type: 'test'
  ...
# Subtest: impact does not detonate before fuse
ok 195 - impact does not detonate before fuse
  ---
  duration_ms: 19.09625
  type: 'test'
  ...
# Subtest: light grenade jump costs 75 HP and launches
ok 196 - light grenade jump costs 75 HP and launches
  ---
  duration_ms: 81.058833
  type: 'test'
  ...
# Subtest: blocked origin rejects without consuming
ok 197 - blocked origin rejects without consuming
  ---
  duration_ms: 0.220334
  type: 'test'
  ...
# Subtest: owner cap of five live grenades
ok 198 - owner cap of five live grenades
  ---
  duration_ms: 1.178083
  type: 'test'
  ...
# Subtest: hand grenade bounces off a station wall and does not blast through it
ok 199 - hand grenade bounces off a station wall and does not blast through it
  ---
  duration_ms: 39.3185
  type: 'test'
  ...
# (node:29264) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: throwables config holds every section 2.1 value
ok 200 - throwables config holds every section 2.1 value
  ---
  duration_ms: 1.362042
  type: 'test'
  ...
# Subtest: spawn grants full hand pools per suit
ok 201 - spawn grants full hand pools per suit
  ---
  duration_ms: 1.829167
  type: 'test'
  ...
# Subtest: refit clamps hand pools and grants nothing
ok 202 - refit clamps hand pools and grants nothing
  ---
  duration_ms: 0.333959
  type: 'test'
  ...
# Subtest: restart clears throwable state
ok 203 - restart clears throwable state
  ---
  duration_ms: 0.341042
  type: 'test'
  ...
# Subtest: createPlayer gains full hand pools on the first combat tick and a spent pool stays spent
ok 204 - createPlayer gains full hand pools on the first combat tick and a spent pool stays spent
  ---
  duration_ms: 12.962166
  type: 'test'
  ...
# Subtest: station supply refills an empty pool in one second
ok 205 - station supply refills an empty pool in one second
  ---
  duration_ms: 27.957334
  type: 'test'
  ...
# Subtest: interrupted supply discards fractional progress
ok 206 - interrupted supply discards fractional progress
  ---
  duration_ms: 14.496958
  type: 'test'
  ...
# Subtest: refit clamps hand pools through the station transaction
ok 207 - refit clamps hand pools through the station transaction
  ---
  duration_ms: 10.418958
  type: 'test'
  ...
# (node:29269) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: loadout capacities: each suit accepts exactly 3/5/4 held items and rejects one more
ok 208 - loadout capacities: each suit accepts exactly 3/5/4 held items and rejects one more
  ---
  duration_ms: 0.526708
  type: 'test'
  ...
# Subtest: loadout legality: mortar, shield, duplicates and the default presets
ok 209 - loadout legality: mortar, shield, duplicates and the default presets
  ---
  duration_ms: 0.171584
  type: 'test'
  ...
# Subtest: ammo pools exist only for equipped items and match suit capacities
ok 210 - ammo pools exist only for equipped items and match suit capacities
  ---
  duration_ms: 0.406792
  type: 'test'
  ...
# (node:29270) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: mine arms only after 120 continuous resting ticks
ok 211 - mine arms only after 120 continuous resting ticks
  ---
  duration_ms: 5.242916
  type: 'test'
  ...
# Subtest: a bump resets settling
ok 212 - a bump resets settling
  ---
  duration_ms: 15.37725
  type: 'test'
  ...
# Subtest: unsettled mine fizzles at 10 s without blast
ok 213 - unsettled mine fizzles at 10 s without blast
  ---
  duration_ms: 128.481375
  type: 'test'
  ...
# Subtest: crowded mine fizzles
ok 214 - crowded mine fizzles
  ---
  duration_ms: 0.520125
  type: 'test'
  ...
# Subtest: hostile within 2.5 m triggers; owner and friend do not
ok 215 - hostile within 2.5 m triggers; owner and friend do not
  ---
  duration_ms: 10.539416
  type: 'test'
  ...
# Subtest: trigger needs line of sight
ok 216 - trigger needs line of sight
  ---
  duration_ms: 2.300292
  type: 'test'
  ...
# Subtest: fast hostile cannot skip the trigger
ok 217 - fast hostile cannot skip the trigger
  ---
  duration_ms: 1.307208
  type: 'test'
  ...
# Subtest: invalid toss consumes nothing
ok 218 - invalid toss consumes nothing
  ---
  duration_ms: 0.887333
  type: 'test'
  ...
# Subtest: same-team non-owner cannot damage a teammate mine
ok 219 - same-team non-owner cannot damage a teammate mine
  ---
  duration_ms: 1.915917
  type: 'test'
  ...
# (node:29274) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: packs: catalogue lists eleven packs and excludes repair
ok 220 - packs: catalogue lists eleven packs and excludes repair
  ---
  duration_ms: 1.874709
  type: 'test'
  ...
# Subtest: packs: legal packs per suit with empty registry
ok 221 - packs: legal packs per suit with empty registry
  ---
  duration_ms: 0.374291
  type: 'test'
  ...
# Subtest: packs: energy pack recharge equals current traversal
ok 222 - packs: energy pack recharge equals current traversal
  ---
  duration_ms: 24.095084
  type: 'test'
  ...
# Subtest: packs: shield behaviour unchanged after move
ok 223 - packs: shield behaviour unchanged after move
  ---
  duration_ms: 0.524042
  type: 'test'
  ...
# Subtest: packs: Q on energy pack is a no-op
ok 224 - packs: Q on energy pack is a no-op
  ---
  duration_ms: 0.231959
  type: 'test'
  ...
# Subtest: packs: pack change keeps lockout
ok 225 - packs: pack change keeps lockout
  ---
  duration_ms: 0.134792
  type: 'test'
  ...
# Subtest: packs: unavailable pack rejected by validateLoadout
ok 226 - packs: unavailable pack rejected by validateLoadout
  ---
  duration_ms: 0.177041
  type: 'test'
  ...
# Subtest: packs: none is illegal in presets
ok 227 - packs: none is illegal in presets
  ---
  duration_ms: 0.056792
  type: 'test'
  ...
# Subtest: veil: hidden until sensors exist
ok 228 - veil: hidden until sensors exist
  ---
  duration_ms: 0.297791
  type: 'test'
  ...
# Subtest: veil: heavy cannot equip
ok 229 - veil: heavy cannot equip
  ---
  duration_ms: 0.303167
  type: 'test'
  ...
# Subtest: veil: activation needs energy
ok 230 - veil: activation needs energy
  ---
  duration_ms: 0.1855
  type: 'test'
  ...
# Subtest: veil: idle net recharge
ok 231 - veil: idle net recharge
  ---
  duration_ms: 4.9565
  type: 'test'
  ...
# Subtest: veil: shares the ledger with jets
ok 232 - veil: shares the ledger with jets
  ---
  duration_ms: 14.4605
  type: 'test'
  ...
# Subtest: veil: no reactivation while locked
ok 233 - veil: no reactivation while locked
  ---
  duration_ms: 17.132458
  type: 'test'
  ...
# Subtest: veil: field membership
ok 234 - veil: field membership
  ---
  duration_ms: 0.267042
  type: 'test'
  ...
# Subtest: veil: field absent on depletion tick
ok 235 - veil: field absent on depletion tick
  ---
  duration_ms: 4.935042
  type: 'test'
  ...
# Subtest: veil: refit and death
ok 236 - veil: refit and death
  ---
  duration_ms: 0.495
  type: 'test'
  ...
# Subtest: ammo pack: extended capacities
ok 237 - ammo pack: extended capacities
  ---
  duration_ms: 0.061292
  type: 'test'
  ...
# Subtest: ammo pack: slower recharge
ok 238 - ammo pack: slower recharge
  ---
  duration_ms: 10.870458
  type: 'test'
  ...
# Subtest: ammo pack: refit off clamps
ok 239 - ammo pack: refit off clamps
  ---
  duration_ms: 10.360375
  type: 'test'
  ...
# Subtest: ammo pack: refit on does not grant rounds
ok 240 - ammo pack: refit on does not grant rounds
  ---
  duration_ms: 8.933917
  type: 'test'
  ...
# Subtest: ammo pack: station fills extended pool in one second
ok 241 - ammo pack: station fills extended pool in one second
  ---
  duration_ms: 32.181291
  type: 'test'
  ...
# Subtest: ammo pack: spawn grants extended capacity
ok 242 - ammo pack: spawn grants extended capacity
  ---
  duration_ms: 0.762916
  type: 'test'
  ...
# Subtest: ammo pack: medkit cap unchanged
ok 243 - ammo pack: medkit cap unchanged
  ---
  duration_ms: 43.514125
  type: 'test'
  ...
# Subtest: ammo pack: Q does nothing
ok 244 - ammo pack: Q does nothing
  ---
  duration_ms: 0.162416
  type: 'test'
  ...
# Subtest: deploy: row appears only after registration
ok 245 - deploy: row appears only after registration
  ---
  duration_ms: 0.19525
  type: 'test'
  ...
# Subtest: deploy: validate failure consumes nothing
ok 246 - deploy: validate failure consumes nothing
  ---
  duration_ms: 0.403584
  type: 'test'
  ...
# Subtest: deploy: commit failure consumes nothing
ok 247 - deploy: commit failure consumes nothing
  ---
  duration_ms: 0.192917
  type: 'test'
  ...
# Subtest: deploy: success consumes the pack
ok 248 - deploy: success consumes the pack
  ---
  duration_ms: 0.277834
  type: 'test'
  ...
# Subtest: deploy: request carries authoritative pose
ok 249 - deploy: request carries authoritative pose
  ---
  duration_ms: 0.753292
  type: 'test'
  ...
# Subtest: deploy: dead or frozen actor cannot deploy
ok 250 - deploy: dead or frozen actor cannot deploy
  ---
  duration_ms: 0.394291
  type: 'test'
  ...
# Subtest: deploy: recharge after deploy is intrinsic
ok 251 - deploy: recharge after deploy is intrinsic
  ---
  duration_ms: 10.219166
  type: 'test'
  ...
# Subtest: deploy: station restock after two seconds
ok 252 - deploy: station restock after two seconds
  ---
  duration_ms: 55.43875
  type: 'test'
  ...
# Subtest: deploy: pause freezes restock progress
ok 253 - deploy: pause freezes restock progress
  ---
  duration_ms: 24.164833
  type: 'test'
  ...
# Subtest: deploy: refit replaces none
ok 254 - deploy: refit replaces none
  ---
  duration_ms: 3.674042
  type: 'test'
  ...
# Subtest: deploy: rejection notices coalesce
ok 255 - deploy: rejection notices coalesce
  ---
  duration_ms: 0.509542
  type: 'test'
  ...
# (node:29275) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: cell-range triangles and collision samples agree at barycentric interior points
ok 256 - cell-range triangles and collision samples agree at barycentric interior points
  ---
  duration_ms: 1.540417
  type: 'test'
  ...
# Subtest: flat skiing creates no motion without input and dissipates existing motion slowly
ok 257 - flat skiing creates no motion without input and dissipates existing motion slowly
  ---
  duration_ms: 39.412042
  type: 'test'
  ...
# Subtest: downhill skiing accelerates with jets off, without a ski-button boost
ok 258 - downhill skiing accelerates with jets off, without a ski-button boost
  ---
  duration_ms: 10.863416
  type: 'test'
  ...
# Subtest: releasing ski while grounded stops high-speed travel immediately without input
ok 259 - releasing ski while grounded stops high-speed travel immediately without input
  ---
  duration_ms: 16.78975
  type: 'test'
  ...
# Subtest: grounded ski-to-walk obeys a new direction and suit speed without residual lateral drift
ok 260 - grounded ski-to-walk obeys a new direction and suit speed without residual lateral drift
  ---
  duration_ms: 1.834208
  type: 'test'
  ...
# Subtest: grounded walking preserves analog magnitude and has no diagonal speed bonus
ok 261 - grounded walking preserves analog magnitude and has no diagonal speed bonus
  ---
  duration_ms: 0.46225
  type: 'test'
  ...
# Subtest: releasing ski holds the boots still on an inclined surface
ok 262 - releasing ski holds the boots still on an inclined surface
  ---
  duration_ms: 12.483542
  type: 'test'
  ...
# Subtest: high-speed landing applies walking control on the contact substep
ok 263 - high-speed landing applies walking control on the contact substep
  ---
  duration_ms: 1.054084
  type: 'test'
  ...
# Subtest: releasing ski in flight preserves momentum until genuine ground contact
ok 264 - releasing ski in flight preserves momentum until genuine ground contact
  ---
  duration_ms: 7.345958
  type: 'test'
  ...
# Subtest: walking can jump with ski released and keeps its takeoff momentum
ok 265 - walking can jump with ski released and keeps its takeoff momentum
  ---
  duration_ms: 0.851125
  type: 'test'
  ...
# Subtest: all armour presets can lift off and exhibit distinct lateral thrust
ok 266 - all armour presets can lift off and exhibit distinct lateral thrust
  ---
  duration_ms: 16.664792
  type: 'test'
  ...
# Subtest: empty held jets stay empty; releasing allows bounded recharge
ok 267 - empty held jets stay empty; releasing allows bounded recharge
  ---
  duration_ms: 44.627959
  type: 'test'
  ...
# Subtest: jump separates from ground and is not snapped down during ascent
ok 268 - jump separates from ground and is not snapped down during ascent
  ---
  duration_ms: 0.743709
  type: 'test'
  ...
# Subtest: airborne momentum persists, and axes have correct camera yaw and no diagonal bonus
ok 269 - airborne momentum persists, and axes have correct camera yaw and no diagonal bonus
  ---
  duration_ms: 3.4725
  type: 'test'
  ...
# Subtest: render cadence does not alter a fixed-step simulation
ok 270 - render cadence does not alter a fixed-step simulation
  ---
  duration_ms: 28.664959
  type: 'test'
  ...
# Subtest: high-speed and varied-input trajectories stay finite and above terrain
ok 271 - high-speed and varied-input trajectories stay finite and above terrain
  ---
  duration_ms: 44.633666
  type: 'test'
  ...
# Subtest: blast-free movement is numerically identical to the pre-combat controller
ok 272 - blast-free movement is numerically identical to the pre-combat controller
  ---
  duration_ms: 276.078083
  type: 'test'
  ...
# Subtest: invalid state recovers to a safe spawn without throwing
ok 273 - invalid state recovers to a safe spawn without throwing
  ---
  duration_ms: 0.126958
  type: 'test'
  ...
# (node:29276) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: pickups: patch heals 25 over one second
ok 274 - pickups: patch heals 25 over one second
  ---
  duration_ms: 100.254208
  type: 'test'
  ...
# Subtest: pickups: full health does not collect
ok 275 - pickups: full health does not collect
  ---
  duration_ms: 0.726208
  type: 'test'
  ...
# Subtest: pickups: damage cancels patch heal
ok 276 - pickups: damage cancels patch heal
  ---
  duration_ms: 21.635459
  type: 'test'
  ...
# Subtest: pickups: patch and medkit stack but never overheal
ok 277 - pickups: patch and medkit stack but never overheal
  ---
  duration_ms: 3.994375
  type: 'test'
  ...
# Subtest: pickups: crate grants half capacity
ok 278 - pickups: crate grants half capacity
  ---
  duration_ms: 0.842542
  type: 'test'
  ...
# Subtest: pickups: crate ignored when full
ok 279 - pickups: crate ignored when full
  ---
  duration_ms: 0.315416
  type: 'test'
  ...
# Subtest: pickups: respawn timing
ok 280 - pickups: respawn timing
  ---
  duration_ms: 117.880416
  type: 'test'
  ...
# Subtest: pickups: swept contact
ok 281 - pickups: swept contact
  ---
  duration_ms: 0.570916
  type: 'test'
  ...
# Subtest: pickups: restart resets
ok 282 - pickups: restart resets
  ---
  duration_ms: 0.365917
  type: 'test'
  ...
# Subtest: pickups: layout clear of solids and staging
ok 283 - pickups: layout clear of solids and staging
  ---
  duration_ms: 0.518792
  type: 'test'
  ...
# (node:29278) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: terminal LOS: inside the service volume with a clear view is eligible; a solid between eye and terminal face denies with the LOS reason
ok 284 - terminal LOS: inside the service volume with a clear view is eligible; a solid between eye and terminal face denies with the LOS reason
  ---
  duration_ms: 26.024875
  type: 'test'
  ...
# Subtest: denial reasons: overflight, over speed limit, enemy-owned, within 3 s of damage, and busy each deny with their own reason code and grant nothing
ok 285 - denial reasons: overflight, over speed limit, enemy-owned, within 3 s of damage, and busy each deny with their own reason code and grant nothing
  ---
  duration_ms: 54.092833
  type: 'test'
  ...
# Subtest: HP service rate: 20/30/40 HP/s by suit over 1 s, never above max, nothing granted on entry or exit ticks beyond the rate
ok 286 - HP service rate: 20/30/40 HP/s by suit over 1 s, never above max, nothing granted on entry or exit ticks beyond the rate
  ---
  duration_ms: 54.162209
  type: 'test'
  ...
# Subtest: ammo and medkit service: pools refill to capacity at the specified rate and stop; a used medkit is restored after 1 s of service
ok 287 - ammo and medkit service: pools refill to capacity at the specified rate and stop; a used medkit is restored after 1 s of service
  ---
  duration_ms: 24.670584
  type: 'test'
  ...
# Subtest: refit commit timing: commits on exactly the 42nd consecutive valid tick at 30/60/144 Hz stepping; a render frame with zero ticks neither loses nor duplicates the request
ok 288 - refit commit timing: commits on exactly the 42nd consecutive valid tick at 30/60/144 Hz stepping; a render frame with zero ticks neither loses nor duplicates the request
  ---
  duration_ms: 9.878375
  type: 'test'
  ...
# Subtest: refit cancellation: damage, death, leaving the volume, or station destruction on the completion tick leaves suit, slots, ammo, HP and energy untouched
ok 289 - refit cancellation: damage, death, leaving the volume, or station destruction on the completion tick leaves suit, slots, ammo, HP and energy untouched
  ---
  duration_ms: 14.303084
  type: 'test'
  ...
# Subtest: refit preserves the run: position, velocity, carried flag, elapsed time and score are identical before and after a successful mid-run refit; capture still happens exactly once afterwards
ok 290 - refit preserves the run: position, velocity, carried flag, elapsed time and score are identical before and after a successful mid-run refit; capture still happens exactly once afterwards
  ---
  duration_ms: 3.306459
  type: 'test'
  ...
# Subtest: refit creates nothing: repeated refits, re-applying the equipped preset, and swapping to and from a preset never increase HP, energy, ammunition or medkits and never clear a weapon cooldown
ok 291 - refit creates nothing: repeated refits, re-applying the equipped preset, and swapping to and from a preset never increase HP, energy, ammunition or medkits and never clear a weapon cooldown
  ---
  duration_ms: 15.578
  type: 'test'
  ...
# Subtest: refit rejection: an illegal preset and an obstructed new capsule both reject and preserve all live equipment
ok 292 - refit rejection: an illegal preset and an obstructed new capsule both reject and preserve all live equipment
  ---
  duration_ms: 8.426792
  type: 'test'
  ...
# Subtest: absolute HP on refit: a medium at 78 HP refitting to heavy has 78 HP of 200; a heavy at 180 refitting to light has 100
ok 293 - absolute HP on refit: a medium at 78 HP refitting to heavy has 78 HP of 200; a heavy at 180 refitting to light has 100
  ---
  duration_ms: 3.201958
  type: 'test'
  ...
# Subtest: automatic mode: off by default; when on, one attempt per visit, waits for validity, uses the same validation
ok 294 - automatic mode: off by default; when on, one attempt per visit, waits for validity, uses the same validation
  ---
  duration_ms: 25.830209
  type: 'test'
  ...
# Subtest: station destruction and wreck: hostile damage to 0 emits exactly one destruction event; the wreck stays solid and gives no service
ok 295 - station destruction and wreck: hostile damage to 0 emits exactly one destruction event; the wreck stays solid and gives no service
  ---
  duration_ms: 2.675917
  type: 'test'
  ...
# Subtest: repair and hysteresis: repairing a wreck to 150 HP re-enables it; damage to 149 keeps it functional; repair never exceeds 600
ok 296 - repair and hysteresis: repairing a wreck to 150 HP re-enables it; damage to 149 keeps it functional; repair never exceeds 600
  ---
  duration_ms: 0.17975
  type: 'test'
  ...
# Subtest: same-tick claim: two actors entering on the same tick yield one deterministic claimant and one busy; cancelling releases the claim
ok 297 - same-tick claim: two actors entering on the same tick yield one deterministic claimant and one busy; cancelling releases the claim
  ---
  duration_ms: 0.385042
  type: 'test'
  ...
# Subtest: repair drill: starts medium beside a disabled station, records no flag time, and completes when the station is re-enabled
ok 298 - repair drill: starts medium beside a disabled station, records no flag time, and completes when the station is re-enabled
  ---
  duration_ms: 49.599334
  type: 'test'
  ...
# Subtest: spawn start: initial home-bay preparation keeps phase 'ready'; leaving the staging union starts the clock exactly once
ok 299 - spawn start: initial home-bay preparation keeps phase 'ready'; leaving the staging union starts the clock exactly once
  ---
  duration_ms: 1.281917
  type: 'test'
  ...
# Subtest: render cadence: 30/60/144 Hz with a scripted visit, refit, repair and service gives identical results
ok 300 - render cadence: 30/60/144 Hz with a scripted visit, refit, repair and service gives identical results
  ---
  duration_ms: 21.866833
  type: 'test'
  ...
# (node:29294) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: full-map sampling stays finite at the corners, the centre and both flags
ok 301 - full-map sampling stays finite at the corners, the centre and both flags
  ---
  duration_ms: 0.972292
  type: 'test'
  ...
# Subtest: heightAt is unchanged by a half-turn about the map centre
ok 302 - heightAt is unchanged by a half-turn about the map centre
  ---
  duration_ms: 0.771709
  type: 'test'
  ...
# Subtest: each apron is level across its radius
ok 303 - each apron is level across its radius
  ---
  duration_ms: 2.807625
  type: 'test'
  ...
# Subtest: cell-range triangles use a-c-b / b-c-d and lie on the stored height plane
ok 304 - cell-range triangles use a-c-b / b-c-d and lie on the stored height plane
  ---
  duration_ms: 0.639834
  type: 'test'
  ...
# Subtest: full-detail chunks are the collision triangles, and the view stays inside budget
ok 305 - full-detail chunks are the collision triangles, and the view stays inside budget
  ---
  duration_ms: 100.12125
  type: 'test'
  ...
# Subtest: a coarser chunk shares the finer neighbour edge, including the midpoint
ok 306 - a coarser chunk shares the finer neighbour edge, including the midpoint
  ---
  duration_ms: 0.297459
  type: 'test'
  ...
# (node:29295) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: repair tool rules: energy is spent only on a damaged friendly structure in range with LOS
ok 307 - repair tool rules: energy is spent only on a damaged friendly structure in range with LOS
  ---
  duration_ms: 6.884166
  type: 'test'
  ...
# Subtest: medical tool rules: a second friendly actor is healed, never self, a wall, a corpse, or past maximum
ok 308 - medical tool rules: a second friendly actor is healed, never self, a wall, a corpse, or past maximum
  ---
  duration_ms: 2.122417
  type: 'test'
  ...
# (node:29324) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: event ids are stable, unique and assigned once
ok 309 - event ids are stable, unique and assigned once
  ---
  duration_ms: 10.152375
  type: 'test'
  ...
# Subtest: two same-type events in one tick get distinct ids
ok 310 - two same-type events in one tick get distinct ids
  ---
  duration_ms: 0.416917
  type: 'test'
  ...
# Subtest: ingesting the same batch twice yields no second cue
ok 311 - ingesting the same batch twice yields no second cue
  ---
  duration_ms: 0.546167
  type: 'test'
  ...
# Subtest: multiple ticks in one frame are consumed in order
ok 312 - multiple ticks in one frame are consumed in order
  ---
  duration_ms: 0.692417
  type: 'test'
  ...
# Subtest: a render frame with zero ticks mints no events
ok 313 - a render frame with zero ticks mints no events
  ---
  duration_ms: 0.944875
  type: 'test'
  ...
# Subtest: restart with reused tick numbers does not collide or resurrect events
ok 314 - restart with reused tick numbers does not collide or resurrect events
  ---
  duration_ms: 0.710708
  type: 'test'
  ...
# Subtest: target destruction is emitted once for the real transition
ok 315 - target destruction is emitted once for the real transition
  ---
  duration_ms: 15.368875
  type: 'test'
  ...
# Subtest: the event queue keeps only the newest events up to its bound
ok 316 - the event queue keeps only the newest events up to its bound
  ---
  duration_ms: 4.542292
  type: 'test'
  ...
# (node:29325) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: adapter and event ingestion do not mutate a real run
ok 317 - adapter and event ingestion do not mutate a real run
  ---
  duration_ms: 25.938333
  type: 'test'
  ...
# Subtest: depart, pickup and complete set objective and carrier state
ok 318 - depart, pickup and complete set objective and carrier state
  ---
  duration_ms: 0.795417
  type: 'test'
  ...
# Subtest: lethal failure clears carrier and instruction immediately
ok 319 - lethal failure clears carrier and instruction immediately
  ---
  duration_ms: 0.854625
  type: 'test'
  ...
# Subtest: fractional positive hp is not dead or zero
ok 320 - fractional positive hp is not dead or zero
  ---
  duration_ms: 0.153875
  type: 'test'
  ...
# Subtest: unknown values stay unknown
ok 321 - unknown values stay unknown
  ---
  duration_ms: 0.175084
  type: 'test'
  ...
# Subtest: equipment view matches each default loadout
ok 322 - equipment view matches each default loadout
  ---
  duration_ms: 0.377667
  type: 'test'
  ...
# Subtest: repair and medical report selection, energy funding and rejection
ok 323 - repair and medical report selection, energy funding and rejection
  ---
  duration_ms: 1.910583
  type: 'test'
  ...
# Subtest: held jet at empty energy does not report thrust
ok 324 - held jet at empty energy does not report thrust
  ---
  duration_ms: 0.478209
  type: 'test'
  ...
# Subtest: online, roster, chat and station presentation stay disabled
ok 325 - online, roster, chat and station presentation stay disabled
  ---
  duration_ms: 0.2805
  type: 'test'
  ...
# (node:29326) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
# (Use `node --trace-warnings ...` to show where the warning was created)
# Subtest: slot selection: keys 1-5 select filled slots and never change suit, position, HP, energy or ammo
ok 326 - slot selection: keys 1-5 select filled slots and never change suit, position, HP, energy or ammo
  ---
  duration_ms: 5.329
  type: 'test'
  ...
# Subtest: switching cannot bypass cadence: cooldown and shot index persist across holster
ok 327 - switching cannot bypass cadence: cooldown and shot index persist across holster
  ---
  duration_ms: 26.285125
  type: 'test'
  ...
# Subtest: chaingun spin-up: no round before 0.30 s and then one round every 12 ticks
ok 328 - chaingun spin-up: no round before 0.30 s and then one round every 12 ticks
  ---
  duration_ms: 5.072
  type: 'test'
  ...
# Subtest: chaingun spread determinism: indices 0..31 match the section 6 formula and repeat every 16
ok 329 - chaingun spread determinism: indices 0..31 match the section 6 formula and repeat every 16
  ---
  duration_ms: 0.630291
  type: 'test'
  ...
# Subtest: chaingun no tunnelling: a 425 m/s round cannot pass through a target or terrain
ok 330 - chaingun no tunnelling: a 425 m/s round cannot pass through a target or terrain
  ---
  duration_ms: 0.807959
  type: 'test'
  ...
# Subtest: chaingun inheritance: round velocity is aim direction times 425 plus shooter velocity
ok 331 - chaingun inheritance: round velocity is aim direction times 425 plus shooter velocity
  ---
  duration_ms: 0.236667
  type: 'test'
  ...
# Subtest: grenade pre-arm bounce uses the section 6 velocity and deals no damage
ok 332 - grenade pre-arm bounce uses the section 6 velocity and deals no damage
  ---
  duration_ms: 0.444083
  type: 'test'
  ...
# Subtest: grenade post-arm detonation: the first collision at or after 1.0 s detonates once
ok 333 - grenade post-arm detonation: the first collision at or after 1.0 s detonates once
  ---
  duration_ms: 0.560458
  type: 'test'
  ...
# Subtest: mortar timing and size: arms at 2.0 s with a 20 m 160 HP blast
ok 334 - mortar timing and size: arms at 2.0 s with a 20 m 160 HP blast
  ---
  duration_ms: 5.362292
  type: 'test'
  ...
# Subtest: resting arm: a shell at rest detonates on the tick its arming time arrives
ok 335 - resting arm: a shell at rest detonates on the tick its arming time arrives
  ---
  duration_ms: 0.562417
  type: 'test'
  ...
# Subtest: lifetime detonation: an airborne shell detonates once at 10 s
ok 336 - lifetime detonation: an airborne shell detonates once at 10 s
  ---
  duration_ms: 0.224875
  type: 'test'
  ...
# Subtest: grenade jump and mortar jump: self-blast damage and impulse follow suit mass
ok 337 - grenade jump and mortar jump: self-blast damage and impulse follow suit mass
  ---
  duration_ms: 0.808625
  type: 'test'
  ...
# Subtest: owner grace: a young shell misses its owner but its blast still hurts
ok 338 - owner grace: a young shell misses its owner but its blast still hurts
  ---
  duration_ms: 0.60575
  type: 'test'
  ...
# Subtest: nominal range: 45-degree grenade and mortar land within 2% of the flat-ground figures
ok 339 - nominal range: 45-degree grenade and mortar land within 2% of the flat-ground figures
  ---
  duration_ms: 47.973791
  type: 'test'
  ...
# Subtest: shield diversion: hostile damage spends energy first and overflow reaches HP
ok 340 - shield diversion: hostile damage spends energy first and overflow reaches HP
  ---
  duration_ms: 0.249
  type: 'test'
  ...
# Subtest: shield upkeep contention: shield and jets share one pool and do not oscillate at empty
ok 341 - shield upkeep contention: shield and jets share one pool and do not oscillate at empty
  ---
  duration_ms: 13.090541
  type: 'test'
  ...
# Subtest: shield self-blast bypass and lockout: own blast ignores shield and depletion locks reactivation
ok 342 - shield self-blast bypass and lockout: own blast ignores shield and depletion locks reactivation
  ---
  duration_ms: 4.775542
  type: 'test'
  ...
# Subtest: shield legality: a light suit cannot toggle the shield
ok 343 - shield legality: a light suit cannot toggle the shield
  ---
  duration_ms: 0.205834
  type: 'test'
  ...
# Subtest: repair and medical fire with no target spends nothing
ok 344 - repair and medical fire with no target spends nothing
  ---
  duration_ms: 1.384875
  type: 'test'
  ...
# Subtest: render cadence: 30/60/144 Hz with all four weapons and shield match
ok 345 - render cadence: 30/60/144 Hz with all four weapons and shield match
  ---
  duration_ms: 45.178417
  type: 'test'
  ...
1..345
# tests 345
# suites 0
# pass 345
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 2442.886875

```
