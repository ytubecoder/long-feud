#!/usr/bin/env python3
"""Generate the Long Feud equipment-v1 sound pack.

Original mathematical synthesis only. Same method as tools/generate-audio.py:
NumPy, named PCG64 streams, periodic FFT noise, oscillators and envelopes.
No samples, no network, no commercial audio.

The licensed finder song is not generated. That slot stays empty.

Run from the repository root:

    python3 tools/generate-equipment-audio.py

Independent reproduction, without overwriting the pack:

    python3 tools/generate-equipment-audio.py --output-dir /tmp/long-feud-equipment-audio-check

Requires Python 3.10+ and NumPy. This pack was first generated with NumPy 2.4.6.
"""

from __future__ import annotations

import argparse
import hashlib
import importlib.util
import json
import sys
import wave
from pathlib import Path

try:
    import numpy as np
except ModuleNotFoundError:
    sys.stderr.write(
        "NumPy is required to generate equipment cues. "
        "Install NumPy for this Python, then re-run "
        "python3 tools/generate-equipment-audio.py\n"
    )
    raise SystemExit(1)

ROOT = Path(__file__).resolve().parents[1]
BASE_PATH = Path(__file__).with_name("generate-audio.py")
SPEC = importlib.util.spec_from_file_location("longfeud_generate_audio", BASE_PATH)
if SPEC is None or SPEC.loader is None:
    sys.stderr.write(f"Cannot load {BASE_PATH}\n")
    raise SystemExit(1)
base = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(base)

SAMPLE_RATE = base.SAMPLE_RATE
TAU = base.TAU
PACK_SEED = 20261202
# Active and starved drain-lance playback share drain-loop.wav.
# The runtime changes gain and playback rate; it does not use a second file.


def db(value: float) -> float:
    return base.db(value)


def rng_for(name: str):
    salt = int.from_bytes(hashlib.sha256(name.encode()).digest()[:8], "little")
    return np.random.Generator(np.random.PCG64(PACK_SEED ^ salt))


def timebase(seconds: float):
    return base.timebase(seconds)


def noise(n: int, rng, low=80.0, high=5000.0, slope=0.0):
    return base.noise(n, rng, low, high, slope)


def envelope(t, attack=0.003, decay=0.15):
    return base.envelope(t, attack, decay)


def tone(t, hz, harmonics=(1.0, 0.16, 0.04), phase=0.0):
    return base.tone(t, hz, harmonics, phase)


def finish(signal, peak_db=-7.0, loop=False):
    return base.finish(signal, peak_db, loop)


def chirp(t, f0, f1):
    dur = float(t[-1]) if len(t) else 1.0
    dur = dur if dur > 0 else 1.0
    phase = TAU * (f0 * t + (f1 - f0) * t * t / (2.0 * dur))
    return np.sin(phase)


def gated(t, onset, signal):
    return (t >= onset).astype(np.float64) * signal


def blaster_shot(rng):
    t = timebase(0.16)
    zap = chirp(t, 2400.0, 980.0) * envelope(t, 0.001, 0.045)
    spark = 0.35 * chirp(t, 4100.0, 1600.0) * envelope(t, 0.0006, 0.018)
    click = 0.22 * noise(len(t), rng, 1800, 7000) * envelope(t, 0.0005, 0.012)
    return finish(0.7 * zap + spark + click, -8.0)


def blaster_impact(rng):
    t = timebase(0.22)
    tick = 0.55 * noise(len(t), rng, 900, 6800) * envelope(t, 0.0006, 0.016)
    ring = 0.42 * tone(t, 1480.0, (1.0, 0.22, 0.06)) * envelope(t, 0.001, 0.04)
    body = 0.18 * tone(t, 310.0, (1.0, 0.15)) * envelope(t, 0.001, 0.05)
    return finish(tick + ring + body, -10.0)


def plasma_shot(rng):
    t = timebase(0.32)
    whoomp = tone(t, 78.0, (1.0, 0.45, 0.12)) * envelope(t, 0.008, 0.09)
    air = 0.4 * noise(len(t), rng, 90, 900, -0.35) * envelope(t, 0.01, 0.11)
    lip = 0.08 * noise(len(t), rng, 400, 1800) * envelope(t, 0.002, 0.03)
    return finish(0.75 * whoomp + air + lip, -8.0)


def plasma_blast(rng):
    t = timebase(0.46)
    pop = tone(t, 96.0, (1.0, 0.4, 0.18)) * envelope(t, 0.002, 0.07)
    wet = 0.55 * noise(len(t), rng, 180, 2200, -0.15) * envelope(t, 0.001, 0.08)
    bubble = 0.22 * tone(t, 240.0, (1.0, 0.3)) * envelope(t, 0.004, 0.12)
    return finish(pop + wet + bubble, -7.0)


def rifle_shot(rng):
    t = timebase(0.36)
    crack = chirp(t, 1400.0, 3200.0) * envelope(t, 0.0007, 0.028)
    tail = 0.28 * chirp(t, 2800.0, 4200.0) * envelope(t, 0.012, 0.09)
    grit = 0.18 * noise(len(t), rng, 2000, 8000) * envelope(t, 0.0005, 0.02)
    return finish(0.85 * crack + tail + grit, -8.0)


def drain_start(rng):
    t = timebase(0.16)
    buzz = tone(t, 110.0, (1.0, 0.5, 0.22, 0.08)) * envelope(t, 0.006, 0.07)
    edge = 0.2 * noise(len(t), rng, 200, 1800) * envelope(t, 0.002, 0.03)
    return finish(buzz + edge, -11.0)


def drain_loop(rng):
    t = timebase(2.0)
    # 110 Hz and the modulation rates are integer cycles of the 2-second buffer.
    buzz = tone(t, 110.0, (1.0, 0.48, 0.2, 0.08))
    grit = noise(len(t), rng, 160, 2200, -0.22)
    mod = 0.88 + 0.07 * np.sin(TAU * 3.0 * t) + 0.03 * np.sin(TAU * 7.0 * t + 0.4)
    return finish((0.64 * buzz + 0.36 * grit) * mod, -12.0, loop=True)


def drain_stop(rng):
    t = timebase(0.18)
    buzz = tone(t, 110.0, (1.0, 0.4, 0.12)) * envelope(t, 0.001, 0.05)
    air = 0.25 * noise(len(t), rng, 180, 1600, -0.2) * envelope(t, 0.002, 0.045)
    return finish(buzz + air, -13.0)


def laser_finder_sting(rng):
    """Original placeholder. Not an imitation of any commercial recording."""
    t = timebase(0.60)
    signal = np.zeros(len(t))
    for onset, f0, f1 in ((0.0, 520.0, 880.0), (0.16, 740.0, 1320.0)):
        u = np.maximum(0.0, t - onset)
        signal += gated(t, onset, chirp(u, f0, f1) * envelope(u, 0.004, 0.11))
    tail = noise(len(t), rng, 900, 4200, -0.2) * envelope(
        np.maximum(0.0, t - 0.22), 0.01, 0.12
    )
    signal += gated(t, 0.22, 0.22 * tail)
    return finish(signal, -12.0)


def grenade_throw(rng):
    t = timebase(0.25)
    swish = noise(len(t), rng, 500, 5000, 0.15) * envelope(t, 0.008, 0.06)
    cloth = 0.35 * noise(len(t), rng, 200, 1200) * envelope(t, 0.004, 0.05)
    return finish(swish + cloth, -10.0)


def grenade_bounce(rng):
    t = timebase(0.12)
    tick = noise(len(t), rng, 700, 5600) * envelope(t, 0.0005, 0.012)
    ceramic = 0.25 * tone(t, 980.0, (1.0, 0.2)) * envelope(t, 0.001, 0.02)
    return finish(tick + ceramic, -11.0)


def grenade_blast(rng):
    t = timebase(0.50)
    body = tone(t, 68.0, (1.0, 0.35, 0.12)) * envelope(t, 0.002, 0.09)
    crack = 0.45 * noise(len(t), rng, 250, 3800) * envelope(t, 0.001, 0.06)
    mid = 0.2 * tone(t, 180.0, (1.0, 0.2)) * envelope(t, 0.003, 0.1)
    return finish(body + crack + mid, -7.0)


def mine_toss(rng):
    t = timebase(0.28)
    heft = tone(t, 140.0, (1.0, 0.25)) * envelope(t, 0.004, 0.05)
    air = 0.7 * noise(len(t), rng, 180, 2400, -0.1) * envelope(t, 0.006, 0.07)
    return finish(heft + air, -9.0)


def mine_armed(rng):
    t = timebase(0.20)
    signal = np.zeros(len(t))
    for onset in (0.0, 0.09):
        u = np.maximum(0.0, t - onset)
        click = tone(u, 190.0, (1.0, 0.15)) * envelope(u, 0.001, 0.02)
        signal += gated(t, onset, click)
    return finish(signal, -14.0)


def mine_blast(rng):
    t = timebase(0.58)
    body = tone(t, 48.0, (1.0, 0.4, 0.16)) * envelope(t, 0.003, 0.12)
    dirt = 0.5 * noise(len(t), rng, 80, 1600, -0.25) * envelope(t, 0.002, 0.1)
    slap = 0.16 * noise(len(t), rng, 400, 3000) * envelope(t, 0.001, 0.03)
    return finish(body + dirt + slap, -6.5)


def beacon_place(rng):
    t = timebase(0.30)
    latch = noise(len(t), rng, 600, 4000) * envelope(t, 0.001, 0.018)
    u = np.maximum(0.0, t - 0.04)
    rise = gated(t, 0.04, tone(u, 660.0, (1.0, 0.08)) * envelope(u, 0.006, 0.1))
    return finish(0.35 * latch + 0.8 * rise, -12.0)


def beacon_remove(rng):
    t = timebase(0.24)
    latch = noise(len(t), rng, 500, 3600) * envelope(t, 0.001, 0.016)
    fall = chirp(t, 880.0, 420.0) * envelope(t, 0.004, 0.08)
    return finish(0.3 * latch + 0.75 * fall, -12.0)


def pickup_patch(rng):
    t = timebase(0.42)
    signal = np.zeros(len(t))
    for onset, hz in ((0.0, 523.25), (0.12, 784.0)):
        u = np.maximum(0.0, t - onset)
        signal += gated(t, onset, tone(u, hz, (1.0, 0.06)) * envelope(u, 0.006, 0.12))
    return finish(signal, -11.0)


def pickup_crate(rng):
    t = timebase(0.38)
    lid = noise(len(t), rng, 200, 1800) * envelope(t, 0.001, 0.03)
    u = np.maximum(0.0, t - 0.06)
    confirm = gated(t, 0.06, tone(u, 392.0, (1.0, 0.12)) * envelope(u, 0.005, 0.12))
    return finish(0.45 * lid + confirm, -11.0)


def veil_on(rng):
    t = timebase(0.28)
    bed = noise(len(t), rng, 300, 1800, -0.3) * envelope(t, 0.01, 0.1)
    u = np.maximum(0.0, t - 0.02)
    rise = gated(t, 0.02, tone(u, 494.0, (1.0, 0.05)) * envelope(u, 0.008, 0.11))
    return finish(0.25 * bed + rise, -12.0)


def veil_off(rng):
    t = timebase(0.24)
    fall = chirp(t, 494.0, 247.0) * envelope(t, 0.004, 0.09)
    air = 0.2 * noise(len(t), rng, 250, 1400) * envelope(t, 0.004, 0.06)
    return finish(fall + air, -12.0)


def veil_depleted(rng):
    t = timebase(0.36)
    signal = np.zeros(len(t))
    for onset, hz in ((0.0, 311.0), (0.12, 233.0)):
        u = np.maximum(0.0, t - onset)
        signal += gated(t, onset, tone(u, hz, (1.0, 0.08)) * envelope(u, 0.003, 0.07))
    return finish(signal, -11.0)


SYNTHS = {
    "blaster-shot": blaster_shot,
    "blaster-impact": blaster_impact,
    "plasma-shot": plasma_shot,
    "plasma-blast": plasma_blast,
    "rifle-shot": rifle_shot,
    "drain-start": drain_start,
    "drain-loop": drain_loop,
    "drain-stop": drain_stop,
    "laser-finder-sting": laser_finder_sting,
    "grenade-throw": grenade_throw,
    "grenade-bounce": grenade_bounce,
    "grenade-blast": grenade_blast,
    "mine-toss": mine_toss,
    "mine-armed": mine_armed,
    "mine-blast": mine_blast,
    "beacon-place": beacon_place,
    "beacon-remove": beacon_remove,
    "pickup-patch": pickup_patch,
    "pickup-crate": pickup_crate,
    "veil-on": veil_on,
    "veil-off": veil_off,
    "veil-depleted": veil_depleted,
}

# id, loop, description, suggested max gain, bus
ASSETS = [
    (
        "blaster-shot",
        False,
        "Short bright energy zap for an accepted blaster shot.",
        0.55,
        "weapons",
    ),
    (
        "blaster-impact",
        False,
        "Bright mineral tick when a blaster bolt strikes.",
        0.40,
        "weapons",
    ),
    (
        "plasma-shot",
        False,
        "Soft low whoomp for an accepted plasma shot.",
        0.58,
        "weapons",
    ),
    (
        "plasma-blast",
        False,
        "Wet compact pop when a plasma bolt detonates.",
        0.62,
        "weapons",
    ),
    (
        "rifle-shot",
        False,
        "Sharp rising crack and thin tail for an accepted laser-rifle shot.",
        0.60,
        "weapons",
    ),
    (
        "drain-start",
        False,
        "Buzz onset when the drain lance locks a target.",
        0.42,
        "weapons",
    ),
    (
        "drain-loop",
        True,
        "Sustained drain-lance buzz. Active and starved playback share this file; starved uses a lower gain and playback rate.",
        0.34,
        "weapons",
    ),
    (
        "drain-stop",
        False,
        "Short buzz release when the drain lance unlocks during play.",
        0.32,
        "weapons",
    ),
    (
        "laser-finder-sting",
        False,
        "Original two-step rising chirp with a short filtered-noise tail. Placeholder while the licensed finder song slot is empty. Not a commercial recording.",
        0.25,
        "music",
    ),
    (
        "grenade-throw",
        False,
        "Short cloth-and-air swish for a thrown hand grenade.",
        0.45,
        "weapons",
    ),
    (
        "grenade-bounce",
        False,
        "Small hard tick for a hand-grenade or mine bounce on mineral.",
        0.35,
        "weapons",
    ),
    ("grenade-blast", False, "Mid-weight hand-grenade detonation.", 0.66, "weapons"),
    ("mine-toss", False, "Heavier short toss for a proximity mine.", 0.48, "weapons"),
    ("mine-armed", False, "Two quiet low clicks when a mine arms.", 0.30, "weapons"),
    ("mine-blast", False, "Low heavy proximity-mine detonation.", 0.70, "weapons"),
    (
        "beacon-place",
        False,
        "Soft latch and rising tone when a marker beacon is placed.",
        0.40,
        "objectives",
    ),
    (
        "beacon-remove",
        False,
        "Falling tone and unlatch when a marker beacon is removed.",
        0.36,
        "objectives",
    ),
    (
        "pickup-patch",
        False,
        "Quiet two-note confirmation when a med patch is collected.",
        0.50,
        "objectives",
    ),
    (
        "pickup-crate",
        False,
        "Lid and low confirmation when a supply crate is collected.",
        0.48,
        "objectives",
    ),
    (
        "veil-on",
        False,
        "Soft rising field when the Veil pack turns on.",
        0.42,
        "objectives",
    ),
    (
        "veil-off",
        False,
        "Falling field when the Veil pack turns off.",
        0.38,
        "objectives",
    ),
    (
        "veil-depleted",
        False,
        "Two dry descending pulses when the Veil pack starves.",
        0.44,
        "objectives",
    ),
]


def synth(name: str):
    if name not in SYNTHS:
        raise ValueError(f"Unknown equipment sound: {name}")
    return SYNTHS[name](rng_for(name))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--output-dir",
        type=Path,
        default=ROOT / "public/audio/equipment-v1",
    )
    args = parser.parse_args()
    args.output_dir.mkdir(parents=True, exist_ok=True)
    manifest = {
        "schema_version": 1,
        "name": "The Long Feud — equipment sound pack",
        "version": 1,
        "created": "2026-12-02",
        "status": "Synthesised equipment cues; objective signal checks run by the generator; subjective listening and in-game mix review still required.",
        "provenance": "Original mathematical synthesis in tools/generate-equipment-audio.py, using the oscillators, envelopes and periodic FFT noise from tools/generate-audio.py. No downloaded, recorded or third-party audio samples. The licensed laser-finder song is not in this pack.",
        "empty_slots": [
            {
                "id": "laser-finder-haddaway-cue",
                "track": 'Haddaway — "What Is Love"',
                "status": "missing",
                "licence": None,
                "reason": "No licensed master or composition clearance is in the repository. laser-finder-sting.wav is the original placeholder.",
            }
        ],
        "shared_parameters": {
            "drain-loop": {
                "active": {"playback_rate": 1.0, "suggested_gain": 0.34},
                "starved": {"playback_rate": 0.78, "suggested_gain": 0.18},
                "note": "One cue. The runtime selects the parameter from drain-lance state. Pause, mute, reset and tab hide stop the loop with no stop flourish.",
            }
        },
        "reused_existing_cues": [
            {
                "event": "pack_deployed",
                "cue": "flag-pickup",
                "pack": "audio/v1",
                "reason": "Existing confirmation cue. No new asset.",
            },
            {
                "event": "pack_deploy_rejected",
                "cue": "impact",
                "pack": "audio/v1",
                "reason": "Existing short world cue at low gain. No new asset.",
            },
        ],
        "generator": {
            "path": "tools/generate-equipment-audio.py",
            "method": "tools/generate-audio.py",
            "seed": PACK_SEED,
            "numpy_version": np.__version__,
            "command": "python3 tools/generate-equipment-audio.py",
            "check_command": "python3 tools/generate-equipment-audio.py --output-dir /tmp/long-feud-equipment-audio-check",
        },
        "format": {
            "container": "WAV",
            "encoding": "PCM signed 16-bit little-endian",
            "sample_rate": SAMPLE_RATE,
            "channels": 1,
        },
        "assets": [],
    }
    for name, loop, description, gain, bus in ASSETS:
        pcm = synth(name)
        out = args.output_dir / f"{name}.wav"
        with wave.open(str(out), "wb") as wav:
            wav.setnchannels(1)
            wav.setsampwidth(2)
            wav.setframerate(SAMPLE_RATE)
            wav.writeframes(pcm.tobytes())
        samples = pcm.astype(np.float64) / 32768.0
        rms = float(np.sqrt(np.mean(samples * samples)))
        peak = float(np.max(np.abs(samples)))
        dc = float(np.mean(samples))
        assert np.all(np.isfinite(samples)) and len(samples) > 0
        assert np.max(np.abs(pcm.astype(np.int32))) < 32767, name
        assert abs(dc) < 1e-4, (name, dc)
        record = {
            "id": name,
            "file": f"audio/equipment-v1/{name}.wav",
            "description": description,
            "sample_rate": SAMPLE_RATE,
            "channels": 1,
            "frames": len(pcm),
            "duration_seconds": round(len(pcm) / SAMPLE_RATE, 6),
            "bytes": out.stat().st_size,
            "sha256": hashlib.sha256(out.read_bytes()).hexdigest(),
            "sample_peak_dbfs": round(db(peak), 3),
            "rms_dbfs": round(db(rms), 3),
            "dc_offset": round(dc, 10),
            "loop": loop,
            "suggested_bus": bus,
            "suggested_max_gain": gain,
        }
        if loop:
            seam = abs(float(samples[0] - samples[-1]))
            steps = np.abs(np.diff(samples))
            record.update(
                {
                    "loop_start_sample": 0,
                    "loop_end_sample_exclusive": len(pcm),
                    "seam_step_linear": round(seam, 10),
                    "seam_exact_zero": seam == 0.0,
                    "seam_step_dbfs": round(db(seam), 3) if seam > 0 else None,
                    "seam_step_vs_adjacent_step_rms_db": round(
                        db(seam / max(float(np.sqrt(np.mean(steps * steps))), 1e-12)), 3
                    )
                    if seam > 0
                    else None,
                    "loop_method": "Periodic FFT noise and integer-period tones; circularly rotated to a quiet low-slope boundary; no silent seam fade.",
                }
            )
            assert seam < 0.002, (name, seam)
        else:
            assert pcm[0] == 0 and pcm[-1] == 0, name
        manifest["assets"].append(record)
    path = args.output_dir / "manifest.json"
    path.write_text(
        json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8"
    )
    print(
        json.dumps(
            {
                "output": str(args.output_dir),
                "asset_count": len(manifest["assets"]),
                "wav_bytes": sum(asset["bytes"] for asset in manifest["assets"]),
                "duration_seconds": round(
                    sum(asset["duration_seconds"] for asset in manifest["assets"]), 3
                ),
                "numpy": np.__version__,
                "checks": "format, finite signal, sample headroom, DC, one-shot endpoints and loop boundary checks passed",
            },
            indent=2,
        )
    )


if __name__ == "__main__":
    main()
