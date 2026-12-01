#!/usr/bin/env python3
"""Render sampled game terrain. Optional dependency: numpy + matplotlib."""

import json
from pathlib import Path

import matplotlib
import numpy as np

matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.colors import LinearSegmentedColormap

root = Path(__file__).resolve().parents[1]
data = json.loads((root / "docs/maps/terrain-review.json").read_text())
x, z, h = np.array(data["xs"]), np.array(data["zs"]), np.array(data["heights"])
home = data["homeFlag"]
enemy = data["enemyFlag"]
cmap = LinearSegmentedColormap.from_list(
    "mineral", ["#363d57", "#71657e", "#a48f9b", "#d8c4b5"]
)
plt.rcParams.update(
    {
        "font.family": "DejaVu Sans",
        "font.size": 11,
        "axes.labelcolor": "#303546",
        "text.color": "#303546",
        "xtick.color": "#4b5062",
        "ytick.color": "#4b5062",
    }
)
fig = plt.figure(figsize=(14, 10), facecolor="#f7f7f5", layout="constrained")
grid = fig.add_gridspec(2, 2, height_ratios=[1.6, 1], width_ratios=[1.35, 1])
ax = fig.add_subplot(grid[0, 0])
im = ax.pcolormesh(x, z, h, cmap=cmap, shading="auto", rasterized=True)
lo, hi = float(np.min(h)), float(np.max(h))
levels = np.arange(np.floor(lo / 20) * 20, hi + 20, 20)
contours = ax.contour(
    x, z, h, levels=levels, colors="#ebe3df", alpha=0.42, linewidths=0.7
)
ax.clabel(contours, inline=True, fontsize=8, fmt="%d m")
ref = data.get("referenceRun", {})
samples = ref.get("samples") or []
if samples:
    ax.plot(
        [s["x"] for s in samples],
        [s["z"] for s in samples],
        color="#f8f4e8",
        lw=1.6,
        label="Reference flank",
    )
ax.scatter(
    [home["x"], enemy["x"]],
    [home["z"], enemy["z"]],
    s=70,
    marker="o",
    c=["#8be8df", "#ffc16e"],
    edgecolors="#253447",
    linewidths=1.2,
    zorder=6,
)
half = data["worldSize"] / 2
mission = 1536
ax.plot(
    [-mission, mission, mission, -mission, -mission],
    [-mission, -mission, mission, mission, -mission],
    color="#d7e7c8",
    lw=1,
    ls="--",
)
ax.set_aspect("equal")
ax.set(
    xlabel="X position (m)",
    ylabel="Z position (m)",
    xlim=(-half, half),
    ylim=(-half, half),
)
ax.set_title(
    "Relay Valley: bowls, a saddle, and the north flank",
    loc="left",
    pad=14,
    fontsize=14,
)
bar = fig.colorbar(im, ax=ax, shrink=0.85, pad=0.025)
bar.set_label("Height (m)")

by_name = {view["name"]: view for view in data["views"]}
notes = fig.add_subplot(grid[0, 1])
notes.axis("off")
elapsed = ref.get("elapsedSeconds")
target = ref.get("targetSeconds", [60, 90])
notes.text(0, 1, "The valley sets the pace.", fontsize=18, weight="bold", va="top")
notes.text(
    0,
    0.86,
    "\n".join(
        [
            f"{by_name['Home flag']['height']:.0f} m home pad",
            f"{by_name['West bowl']['height']:.0f} m west bowl",
            f"{by_name['Saddle']['height']:.0f} m saddle",
            f"{by_name['Ridge crest']['height']:.0f} m ridge crest",
            f"{by_name['North flank']['height']:.0f} m north flank",
        ]
    ),
    fontsize=18,
    linespacing=1.55,
    va="top",
)
notes.text(
    0,
    0.42,
    "\n".join(
        [
            f"Reference flank: {elapsed:.1f} s.",
            f"Target {target[0]:.0f}–{target[1]:.0f} s, flag to flag {abs(enemy['x'] - home['x']):.0f} m.",
            "Light suit, ski held, short jet burns.",
            "The clock starts on leaving the home pad.",
            "",
            "Contour lines are analysis marks only.",
            "The dashed square is the mission boundary.",
        ]
    ),
    fontsize=12,
    linespacing=1.5,
    va="top",
)
notes.text(
    0,
    0.04,
    "Source: heightAt(), sampled at the spacing in the JSON.",
    fontsize=10,
    color="#626778",
    va="top",
)

profile = fig.add_subplot(grid[1, 0])
px = np.array([p["x"] for p in data["profile"]])
py = np.array([p["height"] for p in data["profile"]])
profile.fill_between(px, py, 0, color="#e7e0e5")
profile.plot(px, py, lw=2.2, color="#75617b")
profile.axvline(home["x"], color="#8be8df", lw=1)
profile.axvline(enemy["x"], color="#ffc16e", lw=1)
profile.set(
    xlim=(-half, half),
    ylim=(0, max(20, float(py.max()) * 1.15)),
    xlabel="X position along Z = 0 (m)",
    ylabel="Height (m)",
)
profile.set_title("Centre profile", loc="left", fontsize=13, pad=12)
profile.grid(axis="y", alpha=0.16)

speed = fig.add_subplot(grid[1, 1])
for suit, color in zip(data["run"]["results"], ["#2b7984", "#977251", "#766c9e"]):
    speed.plot(
        [s["seconds"] for s in suit["samples"]],
        [s["speedKmh"] for s in suit["samples"]],
        label=suit["suit"].capitalize(),
        color=color,
        lw=2,
    )
speed.set(
    xlabel="Time (s)",
    ylabel="Speed (km/h)",
    xlim=(1, data["run"]["duration"]),
    ylim=(0, 160),
)
speed.set_title(
    "Jets-off straight descent from the home spawn", loc="left", fontsize=13, pad=12
)
speed.grid(alpha=0.16)
speed.legend(frameon=False, loc="lower right")
fig.suptitle(
    "RELAY VALLEY / GRADE AND SPEED REVIEW",
    x=0.035,
    ha="left",
    fontsize=20,
    weight="bold",
)
target_path = root / "docs/maps/relay-valley-relief.png"
fig.savefig(target_path, dpi=140, facecolor=fig.get_facecolor())
print(target_path)
