#!/usr/bin/env python3
"""Generate the Long Feud v1 sound pack from original mathematical synthesis.

Requires Python 3.10+ and NumPy. No samples, network access or audio service.
Run from the repository root: python3 tools/generate-audio.py
Use --output-dir to generate an independent comparison copy.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import math
from pathlib import Path
import wave

import numpy as np

SAMPLE_RATE = 48_000
PACK_SEED = 20261201
TAU = 2.0 * math.pi


def db(value: float) -> float:
    return float(20.0 * np.log10(max(abs(value), 1e-12)))


def rng_for(name: str):
    salt = int.from_bytes(hashlib.sha256(name.encode()).digest()[:8], "little")
    return np.random.Generator(np.random.PCG64(PACK_SEED ^ salt))


def timebase(seconds: float):
    return np.arange(round(seconds * SAMPLE_RATE), dtype=np.float64) / SAMPLE_RATE


def noise(n: int, rng, low=80.0, high=5000.0, slope=0.0):
    """Periodic, smoothly band-limited noise; final buffer repeats naturally."""
    frequencies = np.fft.rfftfreq(n, 1.0 / SAMPLE_RATE)
    spectrum = np.fft.rfft(rng.standard_normal(n))
    f = np.maximum(frequencies, 1.0)
    highpass = 1.0 / np.sqrt(1.0 + (low / f) ** 8)
    lowpass = 1.0 / np.sqrt(1.0 + (f / high) ** 10)
    shape = highpass * lowpass * (f / 400.0) ** slope
    shape[0] = 0.0
    shape[-1] = 0.0
    signal = np.fft.irfft(spectrum * shape, n=n)
    return signal / max(np.sqrt(np.mean(signal * signal)), 1e-12)


def envelope(t, attack=0.003, decay=0.15):
    return (1.0 - np.exp(-t / attack)) * np.exp(-t / decay)


def tone(t, hz, harmonics=(1.0, 0.16, 0.04), phase=0.0):
    return sum(a * np.sin(TAU * hz * (i + 1) * t + phase)
               for i, a in enumerate(harmonics))


def terminal_fades(signal, attack=0.002, release=0.035):
    signal = signal.copy()
    a, r = round(attack * SAMPLE_RATE), round(release * SAMPLE_RATE)
    signal[:a] *= np.sin(np.linspace(0, math.pi / 2, a)) ** 2
    signal[-r:] *= np.cos(np.linspace(0, math.pi / 2, r)) ** 2
    signal[0] = signal[-1] = 0.0
    return signal


def finish(signal, peak_db=-7.0, loop=False):
    signal = np.asarray(signal, dtype=np.float64)
    signal -= np.mean(signal)
    if loop:
        # Choose a quiet point in the periodic waveform for the wrap. This is a
        # circular rotation, never a fade-to-silence that would pulse every lap.
        prev = np.roll(signal, 1)
        d = signal - prev
        next_d = np.roll(signal, -1) - signal
        cost = 0.22 * np.abs(signal) + 3.0 * np.abs(d) + np.abs(next_d - d)
        at = int(np.argmin(cost))
        signal = np.roll(signal, -at)
    else:
        signal = terminal_fades(signal)
        # Remove residual DC with an envelope that leaves the endpoints at zero.
        window = np.sin(np.linspace(0, math.pi, len(signal))) ** 2
        signal -= window * (np.sum(signal) / np.sum(window))
        signal[0] = signal[-1] = 0.0
    signal *= (10.0 ** (peak_db / 20.0)) / max(np.max(np.abs(signal)), 1e-12)
    return np.rint(signal * 32767.0).astype("<i2")


def synth(name):
    rng = rng_for(name)
    if name == "launcher-fire":
        t = timebase(0.48)
        # Mechanical report and short pressure impulse, without a laser sweep.
        thump = (0.80 * tone(t, 87, (1.0, 0.21))
                 + 0.38 * tone(t, 137, (1.0,))) * envelope(t, 0.0015, 0.055)
        crack = 0.45 * noise(len(t), rng, 1100, 6200) * envelope(t, 0.0008, 0.015)
        shell = (0.15 * tone(t, 720, (1.0,)) + 0.08 * tone(t, 1430, (1.0,))) * envelope(t, 0.001, 0.027)
        pressure = 0.15 * noise(len(t), rng, 140, 1600, -0.25) * envelope(t, 0.008, 0.11)
        return finish(thump + crack + shell + pressure, -6.0)
    if name == "impact":
        t = timebase(0.37)
        body = (0.42 * tone(t, 119, (1.0, 0.12)) + 0.20 * tone(t, 203, (1.0,))) * envelope(t, 0.001, 0.052)
        dust = 0.45 * noise(len(t), rng, 280, 4600, -0.1) * envelope(t, 0.001, 0.045)
        fragments = 0.06 * tone(t, 1120, (1.0,)) * envelope(t, 0.002, 0.095)
        return finish(body + dust + fragments, -9.0)
    if name == "target-hit":
        t = timebase(0.28)
        contact = 0.28 * noise(len(t), rng, 700, 5200) * envelope(t, 0.001, 0.022)
        confirm = (0.22 * tone(t, 1046.5, (1.0, 0.08)) + 0.15 * tone(t, 1568.0, (1.0,))) * envelope(t, 0.002, 0.064)
        return finish(contact + confirm, -10.0)
    if name == "ski-loop":
        t = timebase(3.0)
        texture = noise(len(t), rng, 450, 4700, -0.12)
        grain = noise(len(t), rng, 1150, 6500, -0.05)
        mod = (0.80 + 0.10 * np.sin(TAU * 2 / 3 * t + 0.5)
               + 0.05 * np.sin(TAU * 13 / 3 * t)
               + 0.035 * np.sin(TAU * 31 / 3 * t + 2.0))
        # Rounded peaks avoid needle-like grit and tiring high-frequency ticks.
        signal = 0.8 * np.tanh(texture * 0.75) * mod + 0.08 * grain
        return finish(signal, -11.0, loop=True)
    if name == "wind-loop":
        t = timebase(4.0)
        broad = noise(len(t), rng, 65, 2400, -0.28)
        air = noise(len(t), rng, 500, 3600, -0.25)
        gust = 0.84 + 0.10 * np.sin(TAU * t / 4 + 1.0) + 0.04 * np.sin(TAU * 3 * t / 4)
        return finish((0.86 * broad + 0.14 * air) * gust, -11.0, loop=True)
    if name == "jet-start":
        t = timebase(0.30)
        pressure = 0.55 * noise(len(t), rng, 100, 2400, -0.18) * envelope(t, 0.012, 0.085)
        ignition = 0.14 * noise(len(t), rng, 800, 4300) * envelope(t, 0.0015, 0.025)
        core = 0.24 * tone(t, 185, (1.0, 0.20, 0.05)) * envelope(t, 0.013, 0.07)
        return finish(pressure + ignition + core, -10.0)
    if name == "jet-loop":
        t = timebase(2.5)
        # 184.8 and 369.6 Hz are exact bins in a 2.5-second periodic buffer.
        core = 0.13 * tone(t, 184.8, (1.0, 0.18, 0.05))
        low = noise(len(t), rng, 70, 850, -0.12)
        high = noise(len(t), rng, 800, 3400, -0.16)
        mod = 0.89 + 0.055 * np.sin(TAU * 3 / 2.5 * t) + 0.025 * np.sin(TAU * 31 / 2.5 * t)
        return finish((0.68 * low + 0.21 * high + core) * mod, -10.0, loop=True)
    if name == "jet-stop":
        t = timebase(0.36)
        purge = 0.55 * noise(len(t), rng, 320, 2500, -0.2) * envelope(t, 0.003, 0.064)
        core = 0.10 * tone(t, 184.8, (1.0, 0.12)) * envelope(t, 0.002, 0.045)
        return finish(purge + core, -13.0)
    if name in ("flag-pickup", "flag-capture"):
        capture = name == "flag-capture"
        t = timebase(1.36 if capture else 0.76)
        notes = [(0.0, 523.25), (0.16, 659.25), (0.32, 783.99)] if capture else [(0.0, 659.25), (0.16, 987.77)]
        signal = np.zeros(len(t))
        for onset, hz in notes:
            u = np.maximum(0, t - onset)
            gate = (t >= onset).astype(float)
            signal += gate * tone(u, hz, (1.0, 0.10, 0.025)) * envelope(u, 0.004, 0.20 if capture else 0.12)
        if capture:
            u = np.maximum(0, t - 0.34)
            signal += (t >= 0.34) * 0.27 * tone(u, 261.625, (1.0, 0.06)) * envelope(u, 0.025, 0.32)
        return finish(signal, -10.0 if capture else -11.0)
    if name == "landing":
        t = timebase(0.32)
        body = 0.50 * tone(t, 74, (1.0, 0.16)) * envelope(t, 0.0015, 0.055)
        sole = 0.34 * noise(len(t), rng, 200, 2600, -0.2) * envelope(t, 0.001, 0.047)
        armour = 0.05 * tone(t, 580, (1.0,)) * envelope(t, 0.003, 0.052)
        return finish(body + sole + armour, -10.0)
    raise ValueError(f"Unknown sound: {name}")


ASSETS = [
    ("launcher-fire", False, "Short projectile-launcher report: low impulse, pressure release and ceramic mechanism.", 0.70, "weapons"),
    ("impact", False, "Compact mineral/ground projectile impact; positional world sound.", 0.45, "weapons"),
    ("target-hit", False, "Crisp confirmed-target contact; distinct from a ground impact.", 0.55, "weapons"),
    ("ski-loop", True, "Dry continuous boot contact on hard mineral ground.", 0.42, "movement"),
    ("wind-loop", True, "Broad, soft relative-air movement; no constant weather bed.", 0.38, "movement"),
    ("jet-start", False, "Brief pressurised ignition, following actual thrust onset.", 0.48, "movement"),
    ("jet-loop", True, "Sustained compact thrust core with restrained exhaust air.", 0.52, "movement"),
    ("jet-stop", False, "Short valve/pressure release after actual thrust stops.", 0.38, "movement"),
    ("flag-pickup", False, "Two rising, short suit-interface tones: standard recovered.", 0.65, "objectives"),
    ("flag-capture", False, "Three-note resolved signal with a low foundation: return complete.", 0.70, "objectives"),
    ("landing", False, "Damped boot/armour contact for a meaningful touchdown.", 0.42, "movement"),
]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output-dir", type=Path, default=Path(__file__).resolve().parents[1] / "public/audio/v1")
    args = parser.parse_args()
    args.output_dir.mkdir(parents=True, exist_ok=True)
    manifest = {
        "schema_version": 1,
        "name": "The Long Feud — original prototype sound pack",
        "version": 1,
        "created": "2026-12-01",
        "status": "Synthesised prototype assets; objective signal checks complete; subjective listening and in-game mix review required.",
        "provenance": "Original mathematical synthesis in tools/generate-audio.py. No downloaded or third-party audio samples.",
        "generator": {"path": "tools/generate-audio.py", "seed": PACK_SEED, "numpy_version": np.__version__},
        "format": {"container": "WAV", "encoding": "PCM signed 16-bit little-endian", "sample_rate": SAMPLE_RATE, "channels": 1},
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
        x = pcm.astype(np.float64) / 32768.0
        rms = float(np.sqrt(np.mean(x * x)))
        peak = float(np.max(np.abs(x)))
        dc = float(np.mean(x))
        assert np.all(np.isfinite(x)) and len(x) > 0
        assert np.max(np.abs(pcm.astype(np.int32))) < 32767, name
        assert abs(dc) < 1e-5, (name, dc)
        record = {
            "id": name, "file": f"audio/v1/{name}.wav", "description": description,
            "sample_rate": SAMPLE_RATE, "channels": 1, "frames": len(pcm),
            "duration_seconds": round(len(pcm) / SAMPLE_RATE, 6),
            "bytes": out.stat().st_size,
            "sha256": hashlib.sha256(out.read_bytes()).hexdigest(),
            "sample_peak_dbfs": round(db(peak), 3), "rms_dbfs": round(db(rms), 3),
            "dc_offset": round(dc, 10), "loop": loop,
            "suggested_bus": bus, "suggested_max_gain": gain,
        }
        if loop:
            seam = abs(float(x[0] - x[-1]))
            steps = np.abs(np.diff(x))
            record.update({
                "loop_start_sample": 0, "loop_end_sample_exclusive": len(pcm),
                "seam_step_linear": round(seam, 10),
                "seam_exact_zero": seam == 0.0,
                "seam_step_dbfs": round(db(seam), 3) if seam > 0 else None,
                "seam_step_vs_adjacent_step_rms_db": round(db(seam / max(float(np.sqrt(np.mean(steps * steps))), 1e-12)), 3) if seam > 0 else None,
                "loop_method": "Periodic FFT noise and integer-period modulation; circularly rotated to a quiet low-slope boundary; no silent seam fade.",
            })
            assert seam < 0.002, (name, seam)
        else:
            assert pcm[0] == 0 and pcm[-1] == 0, name
        manifest["assets"].append(record)
    path = args.output_dir / "manifest.json"
    path.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(json.dumps({"output": str(args.output_dir), "asset_count": len(manifest["assets"]),
                      "wav_bytes": sum(a["bytes"] for a in manifest["assets"]),
                      "duration_seconds": sum(a["duration_seconds"] for a in manifest["assets"]),
                      "checks": "format, finite signal, sample headroom, DC, one-shot endpoints and loop boundary checks passed"}, indent=2))


if __name__ == "__main__":
    main()
