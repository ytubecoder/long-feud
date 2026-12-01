#!/usr/bin/env python3
"""Render factual object-origin diagrams from the committed research JSON.

Requires matplotlib. These are coordinate plots, not inferred floor plans or
terrain reconstructions. No original game imagery is included.
"""
import argparse
import json
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.lines import Line2D
from matplotlib.patches import Rectangle

ROOT = Path(__file__).resolve().parents[1]
COLORS = {"team0": "#007f9d", "team1": "#ba6d00", None: "#67717d"}
MARKERS = {"structure_origin": "s", "station": "o", "power": "P",
           "turret": "^", "sensor": "D", "pickup": "v", "spawn": "."}
LABELS = {"structure_origin": "Structure origin", "station": "Station / pad",
          "power": "Power source", "turret": "Turret", "sensor": "Sensor",
          "pickup": "Pickup", "spawn": "Spawn marker"}
ZOOMS = {"broadside": 95, "dangerous-crossing": 115, "snowblind": 70,
         "raindance": 125, "stonehenge": 95}
NOTES = {
    "broadside": "Suspended fortresses; stacked services and exterior approach pads.",
    "dangerous-crossing": "Bridge pieces form two runs; bases have separate rear service bunkers.",
    "snowblind": "Two offset forward towers; a deeply buried power object is not a playable room.",
    "raindance": "Separate flag towers, service bunkers, vehicle facilities and a central bridge.",
    "stonehenge": "Separate flag towers and service bases surround a monumental central structure.",
}


def point(record):
    return record.get("home_position", record["position"])


def plot_objects(ax, data, small=False):
    for category, marker in MARKERS.items():
        for team, color in COLORS.items():
            records = [r for r in data["objects"] if r["category"] == category and r["team_group"] == team]
            # The global Snowblind power object is 1,000 units underground;
            # showing it as an accessible surface building would be misleading.
            records = [r for r in records if not (r["category"] == "power" and r["position"][2] < -900)]
            if not records:
                continue
            ax.scatter([point(r)[0] for r in records], [point(r)[1] for r in records],
                       marker=marker, s=14 if category == "spawn" else (54 if small else 40),
                       color=color, alpha=0.45 if category == "spawn" else 0.85,
                       facecolors="none" if category == "structure_origin" else color,
                       linewidths=1.3 if category == "structure_origin" else 0.5, zorder=3)
    flags = data["derived"]["home_flags"]
    ax.plot([f["position"][0] for f in flags], [f["position"][1] for f in flags],
            color="#929ba3", linestyle=(0, (3, 4)), linewidth=1.1, zorder=1)
    for flag in flags:
        x, y, z = flag["position"]
        ax.scatter(x, y, marker="*", s=200 if small else 185,
                   color=COLORS[flag["team"]], edgecolors="white", linewidths=0.7, zorder=5)
        ax.annotate(f"{flag['team']} flag\nZ {z:.2f}", (x, y),
                    xytext=(10, 12), textcoords="offset points", fontsize=9,
                    color=COLORS[flag["team"]], weight="bold", zorder=6,
                    bbox=dict(boxstyle="round,pad=0.25", facecolor="white", edgecolor="none", alpha=0.9))
    ax.set_aspect("equal", adjustable="box")
    ax.grid(alpha=0.2, linewidth=0.7)
    ax.tick_params(labelsize=8)
    ax.set_xlabel("Source X", fontsize=9)
    ax.set_ylabel("Source Y", fontsize=9)
    for spine in ax.spines.values():
        spine.set_color("#c8cdd2")
    ax.set_axisbelow(True)


def landmark(ax, data, asset_prefix, label, offset=(10, 10), team=None):
    candidates = [r for r in data["objects"] if r.get("asset_file", "").lower().startswith(asset_prefix.lower())]
    if team is not None:
        candidates = [r for r in candidates if r["team_group"] == team]
    if not candidates:
        return
    x, y, _ = candidates[0]["position"]
    ax.annotate(label, (x, y), xytext=offset, textcoords="offset points", fontsize=8,
                arrowprops=dict(arrowstyle="-", color="#8c96a0", linewidth=0.7),
                bbox=dict(boxstyle="round,pad=0.25", facecolor="white", edgecolor="none", alpha=0.9))


def render(path, output, preview):
    data = json.loads(path.read_text())
    slug = data["slug"]
    fig = plt.figure(figsize=(14, 9), facecolor="white")
    grid = fig.add_gridspec(2, 2, width_ratios=[1.5, 1], left=0.075, right=0.96,
                           bottom=0.22, top=0.84, wspace=0.20, hspace=0.40)
    overview = fig.add_subplot(grid[:, 0])
    rect = data["environment"]["mission_rectangle"]
    plot_objects(overview, data)
    overview.add_patch(Rectangle((rect["x"], rect["y"]), rect["w"], rect["h"],
                                fill=False, edgecolor="#9ca6af", linestyle="--", linewidth=1.1))
    pad = max(rect["w"], rect["h"]) * 0.035
    overview.set_xlim(rect["x"] - pad, rect["x"] + rect["w"] + pad)
    overview.set_ylim(rect["y"] - pad, rect["y"] + rect["h"] + pad)
    overview.set_title("Mission rectangle and placed-object origins", fontsize=11, pad=12)
    if slug == "snowblind":
        landmark(overview, data, "betower2", "team0 forward tower", (-65, 25), "team0")
        landmark(overview, data, "betower2", "team1 forward tower", (20, -30), "team1")
    elif slug == "stonehenge":
        landmark(overview, data, "tank18", "Central monument origin", (-115, 35))
    elif slug == "raindance":
        landmark(overview, data, "expbridge", "Central bridge origin", (22, 14))
    elif slug == "dangerous-crossing":
        landmark(overview, data, "flatbrdg1024.1", "Bridge run 1", (-90, 10))
        landmark(overview, data, "flatbrdg1024.4", "Bridge run 2", (30, -8))
    for index, flag in enumerate(data["derived"]["home_flags"]):
        ax = fig.add_subplot(grid[index, 1])
        plot_objects(ax, data, small=True)
        x, y, _ = flag["position"]
        radius = ZOOMS[slug]
        ax.set_xlim(x-radius, x+radius)
        ax.set_ylim(y-radius, y+radius)
        ax.set_title(f"{flag['team']} flag / base vicinity", fontsize=11, pad=10)
    fig.text(0.075, 0.955, f"{data['title']}  /  layout reference", fontsize=23, weight="bold", color="#172b3b")
    fig.text(0.075, 0.915, NOTES[slug], fontsize=11, color="#445867")
    distance = data["derived"]["flag_xy_separation"]
    delta = data["derived"]["flag_z_delta_team1_minus_team0"]
    fig.text(0.075, 0.88, f"Home flags: {distance:.3f} horizontal units apart  |  team1 − team0 height: {delta:+.3f}  |  native T1 units", fontsize=10)
    handles = [Line2D([], [], color="#536779", marker=marker, linestyle="none",
                      markersize=6, markerfacecolor="none" if category == "structure_origin" else "#536779",
                      label=LABELS[category]) for category, marker in MARKERS.items()]
    handles.append(Line2D([], [], color="#536779", marker="*", linestyle="none", markersize=10, label="Home flag"))
    fig.legend(handles=handles, loc="lower center", bbox_to_anchor=(0.5, 0.102), ncol=4, frameon=False, fontsize=9)
    fig.text(0.075, 0.078, "Cyan = team0 group  ·  Amber = team1 group  ·  Gray = outside team groups. Source axes do not establish compass north.", fontsize=8.5)
    fig.text(0.075, 0.055, "Symbols mark object origins, not footprints. Dotted flag baseline is a measurement, not a playable route. No terrain contours are inferred.", fontsize=8.5)
    fig.text(0.075, 0.032, f"Pinned archive: sources.json  ·  Coordinates and source lines: data/{slug}.json  ·  Layout analysis: {slug}.md", fontsize=8.5, color="#536779")
    output.mkdir(parents=True, exist_ok=True)
    svg_path = output / f"{slug}-layout.svg"
    fig.savefig(svg_path, metadata={"Date": None, "Creator": "Long Feud research tooling"})
    # Matplotlib emits trailing spaces in multi-line SVG path attributes.
    # Newlines still separate tokens; trim only line endings for clean diffs.
    svg_path.write_text("\n".join(line.rstrip() for line in svg_path.read_text().splitlines()) + "\n")
    if preview:
        preview.mkdir(parents=True, exist_ok=True)
        fig.savefig(preview / f"{slug}-layout.png", dpi=140)
    plt.close(fig)
    print(f"Rendered {slug}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data", type=Path, default=ROOT / "data")
    parser.add_argument("--output", type=Path, default=ROOT / "assets")
    parser.add_argument("--preview-dir", type=Path)
    args = parser.parse_args()
    plt.rcParams.update({"font.family": "DejaVu Sans", "svg.fonttype": "none", "svg.hashsalt": "long-feud-map-research-v1"})
    for path in sorted(args.data.glob("*.json")):
        render(path, args.output, args.preview_dir)


if __name__ == "__main__":
    main()
