#!/usr/bin/env python3
"""Extract selected layout facts from archived T1 instant-export missions.

This reads text; it never executes mission scripts. Original game files stay
outside the repository. See ../RECONSTRUCTION_GUIDE.md for scope and units.
"""
import argparse
from collections import Counter
import hashlib
import json
import math
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
HEADER = re.compile(r'^instant\s+(\w+)(?:\s+"([^"]*)")?\s*([\{;])$')
PROPERTY = re.compile(r'^(\w+(?:\[\d+\])?)\s*=\s*"(.*)"\s*;$')
KEEP = (
    "destroyable", "deleteondestroy", "powercount", "team", "count",
    "target", "time", "speed", "delay", "boundingbox", "issphere",
    "collision", "iscontainer", "pathid", "pathposition", "datablock",
)


def sha256(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def number(value):
    try:
        result = float(value)
    except (TypeError, ValueError):
        return value
    if not math.isfinite(result):
        return value
    return int(result) if result.is_integer() else result


def vector(value, length=3):
    values = [float(part) for part in value.split()]
    if len(values) != length or not all(map(math.isfinite, values)):
        raise ValueError(f"Invalid {length}-vector: {value}")
    return values


def parse(path):
    nodes, stack = [], []
    for line_number, raw in enumerate(path.read_text(encoding="latin-1").splitlines(), 1):
        line = raw.strip()
        if not line or line.startswith("//"):
            continue
        header = HEADER.match(line)
        if header:
            cls, name, terminator = header.groups()
            name = name or ""
            node = {"class": cls, "name": name, "line": line_number,
                    "path": [p["name"] for p in stack] + [name], "properties": {}}
            node["team"] = next((p["name"].lower() for p in reversed(stack)
                                 if p["class"] == "TeamGroup"), None)
            nodes.append(node)
            if terminator == "{":
                stack.append(node)
        elif line == "};":
            if not stack:
                raise ValueError(f"Unexpected close at {path.name}:{line_number}")
            stack.pop()
        elif stack:
            match = PROPERTY.match(line)
            if not match:
                raise ValueError(f"Unsupported mission syntax at {path.name}:{line_number}")
            key, value = match.groups()
            stack[-1]["properties"][key.lower()] = value
        elif not (line.startswith("$") or line.startswith("exec(")):
            raise ValueError(f"Unexpected top-level text at {path.name}:{line_number}")
    if stack:
        raise ValueError(f"Unclosed groups in {path.name}")
    return nodes


def category(node):
    cls, props = node["class"], node["properties"]
    db = props.get("datablock", "").lower()
    if db == "flag":
        return "flag"
    if db == "droppointmarker":
        return "observer" if any("observer" in p.lower() for p in node["path"]) else "spawn"
    if db == "pathmarker":
        return "path_marker"
    if db == "mapmarker":
        return "map_marker"
    if cls == "InteriorShape":
        return "structure_origin"
    if cls == "Turret":
        return "turret"
    if cls == "Sensor":
        return "sensor"
    if cls == "Moveable":
        return "moving_object"
    if cls == "Trigger":
        return "trigger"
    if "generator" in db or "solarpanel" in db:
        return "power"
    if "station" in db or "vehiclepad" in db:
        return "station"
    if cls == "Item":
        return "pickup"
    if cls == "StaticShape":
        return "static_object"
    return "other"


def extract(entry, source_root):
    source_dir = source_root / entry["slug"]
    files = {p.name.lower(): p for p in source_dir.iterdir() if p.is_file()}
    source = files[entry["mission_file"].lower()]
    if sha256(source) != entry["mission_sha256"]:
        raise ValueError(f"Mission hash differs from pinned source: {entry['slug']}")
    nodes = parse(source)
    environment, objects = {}, []
    for node in nodes:
        props = node["properties"]
        if node["class"] == "MissionCenterPos":
            environment["mission_rectangle"] = {k: number(props[k]) for k in ("x", "y", "w", "h")}
        elif node["class"] == "SimTerrain":
            environment["terrain"] = {
                "origin": vector(props["position"]),
                "visible_distance": number(props["visibledistance"]),
                "haze_distance": number(props["hazedistance"]),
                "gravity_vector": vector(props["contgravity"]),
                "drag": number(props["contdrag"]),
                "source_line": node["line"],
            }
        elif node["class"] == "Snowfall":
            environment.setdefault("weather", []).append({
                "rain": props.get("rain"), "intensity": number(props.get("intensity")),
                "wind": vector(props["wind"]), "source_line": node["line"],
            })
        if "position" not in props or node["class"] == "SimTerrain":
            continue
        record = {
            "id": f"line-{node['line']}", "source_line": node["line"],
            "class": node["class"], "name": node["name"],
            "group_path": node["path"], "team_group": node["team"],
            "category": category(node), "position": vector(props["position"]),
        }
        if "rotation" in props:
            record["rotation_source_euler"] = vector(props["rotation"])
        if "datablock" in props:
            record["data_block"] = props["datablock"]
        if "filename" in props:
            record["asset_file"] = props["filename"]
        selected = {key: number(props[key]) for key in KEEP if key in props and key != "datablock"}
        if selected:
            record["source_properties"] = selected
        if record["category"] == "flag":
            record["home_position"] = vector(props.get("originalposition", props["position"]))
            record["home_position_basis"] = "originalPosition" if "originalposition" in props else "position"
            record["serialized_match_state_ignored"] = sorted(k for k in props if k in
                ("athome", "carrier", "caps", "trainingobjectivecomplete", "isobjective"))
        if record["category"] in ("spawn", "observer"):
            record["spawn_group"] = node["path"][-2]
        objects.append(record)
    text = source.read_text(encoding="latin-1")
    capture = re.search(r'\$teamScoreLimit\s*=\s*(\d+)\s*;', text, re.I)
    if capture:
        environment["source_capture_limit"] = int(capture.group(1))
    flags = sorted((r for r in objects if r["category"] == "flag"), key=lambda r: r["team_group"])
    if len(flags) != 2 or [f["team_group"] for f in flags] != ["team0", "team1"]:
        raise ValueError(f"Expected one canonical home flag per team in {source.name}")
    a, b = [r["home_position"] for r in flags]
    delta = [b[i] - a[i] for i in range(3)]
    derived = {
        "home_flags": [{"team": f["team_group"], "position": f["home_position"],
                        "source_line": f["source_line"]} for f in flags],
        "flag_xy_separation": math.hypot(*delta[:2]),
        "flag_3d_separation": math.sqrt(sum(d*d for d in delta)),
        "flag_z_delta_team1_minus_team0": delta[2],
        "object_counts_by_category": dict(sorted(Counter(r["category"] for r in objects).items())),
        "team_equipment_counts": {},
        "spawn_counts_by_group": {},
    }
    for team in ("team0", "team1", None):
        name = team or "outside_team_group"
        derived["team_equipment_counts"][name] = dict(sorted(Counter(
            r.get("data_block", r["class"]) for r in objects
            if r["team_group"] == team and r["category"] in
            ("station", "power", "turret", "sensor", "pickup")
        ).items()))
        derived["spawn_counts_by_group"][name] = dict(sorted(Counter(
            r["spawn_group"] for r in objects
            if r["team_group"] == team and r["category"] in ("spawn", "observer")
        ).items()))
    return {
        "schema_version": 1, "slug": entry["slug"], "title": entry["title"],
        "source": {k: entry[k] for k in ("landing_url", "download_url", "archive_sha256",
                    "mission_file", "mission_sha256", "variant_caveat")},
        "coordinate_contract": {
            "units": "native T1 world units; conversion to Long Feud not calibrated",
            "axes": "X/Y horizontal, Z up; source compass north not established",
            "structures": "asset origins only; no footprint, doorway, collision or terrain inferred",
            "flag_positions": "home_position is authoritative for layout; position is saved snapshot",
            "rotations": "raw source Euler values; use a verified source rotation convention before import",
            "ownership": "team_group is case-normalized hierarchy, not a simulated ownership or power graph",
        },
        "environment": environment, "derived": derived, "objects": objects,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source_root", type=Path,
                        help="External folder containing one extracted archive subfolder per map slug")
    parser.add_argument("--output", type=Path, default=ROOT / "data")
    args = parser.parse_args()
    manifest = json.loads((ROOT / "sources.json").read_text())
    args.output.mkdir(parents=True, exist_ok=True)
    for entry in manifest["maps"]:
        data = extract(entry, args.source_root)
        output = args.output / f"{entry['slug']}.json"
        output.write_text(json.dumps(data, indent=2, ensure_ascii=False, allow_nan=False) + "\n")
        print(f"{entry['slug']}: {len(data['objects'])} spatial records; flag XY {data['derived']['flag_xy_separation']:.3f}")


if __name__ == "__main__":
    main()
