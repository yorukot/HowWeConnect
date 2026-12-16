"""Checks cable records for shape and for landing points that are not on a coast.

Distances are to the Natural Earth 1:10m coastline, which leaves out some small islands, so
a point far from land may still be right; it then needs an explanation in the record's note.
Run:  .venv/bin/python scripts/data/check_landings.py data/raw/cables/*.json
"""

import json
import pathlib
import sys

import numpy as np

ROOT = pathlib.Path(__file__).resolve().parents[2]
LIMIT_KM = 3.0
KINDS = {"operator", "regulator", "encyclopedia", "press", "map"}


def unit(lat, lon):
    lat, lon = np.radians(lat), np.radians(lon)
    return np.stack([np.cos(lat) * np.cos(lon), np.cos(lat) * np.sin(lon), np.sin(lat)], -1)


def coast():
    """Points every kilometre or so along all coastlines, as unit vectors."""
    out = []
    for name in ("ne_10m_land", "ne_10m_minor_islands"):
        for f in json.loads((ROOT / f"data/raw/cache/{name}.geojson").read_text())["features"]:
            g = f["geometry"]
            for poly in [g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"]:
                for ring in poly:
                    p = np.array(ring, float)[:, :2]
                    # The map's own edges at ±180° are not coast.
                    edge = (np.abs(p[:-1, 0]) > 179.99) & (np.abs(p[1:, 0]) > 179.99)
                    d = np.linalg.norm(np.diff(p, axis=0) * [1, 1], axis=1) * 111
                    for i in np.flatnonzero(~edge):
                        n = max(1, int(d[i]))
                        t = np.arange(n)[:, None] / n
                        out.append(p[i] * (1 - t) + p[i + 1] * t)
    p = np.concatenate(out)
    return unit(p[:, 1], p[:, 0])


def check(path, tree):
    problems, rows = [], json.loads(pathlib.Path(path).read_text())
    names = {}
    far = 0
    for r in rows:
        who = r.get("name", "?")
        for key in ("name", "status", "readyForService", "sourceUrl", "sourceKind", "landings", "confidence"):
            if not r.get(key):
                problems.append(f"{who}: no {key}")
        if r.get("sourceKind") not in KINDS:
            problems.append(f"{who}: sourceKind {r.get('sourceKind')}")
        for n in [who, *r.get("aliases", [])]:
            if n.lower() in names and names[n.lower()] != who:
                problems.append(f"{who}: also listed as {names[n.lower()]}")
            names[n.lower()] = who
        count = len(r.get("landings", []))
        used = set(r.get("trunk", []))
        pairs = [*zip(r.get("trunk", []), r.get("trunk", [])[1:]), *map(tuple, r.get("links", []))]
        for a, b in r.get("links", []):
            used |= {a, b}
        for b in r.get("branches", []):
            used.add(b["landing"])
            if tuple(b["between"]) not in pairs and tuple(b["between"][::-1]) not in pairs:
                problems.append(f"{who}: branch to {b['landing']} leaves from {b['between']}, which are not joined")
        if any(i >= count or i < 0 for i in used):
            problems.append(f"{who}: an index beyond its {count} landings")
        if used != set(range(count)):
            problems.append(f"{who}: landings not connected: {sorted(set(range(count)) - used)}")
        for p in r.get("landings", []):
            if not p.get("coordinateSource"):
                problems.append(f"{who}: {p.get('place')} has no coordinateSource")
            if "," not in p.get("place", ""):
                problems.append(f"{who}: {p.get('place')} has no country")
            chord, _ = tree.query(unit(p["lat"], p["lon"]))
            km = 6371 * 2 * np.arcsin(chord / 2)
            if km > LIMIT_KM:
                far += 1
                explained = " (has a note)" if r.get("note") else ""
                problems.append(f"{who}: {p['place']} is {km:.1f} km from the nearest coast{explained}")
    points = sum(len(r.get("landings", [])) for r in rows)
    print(f"{path}: {len(rows)} cables, {points} landings, {far} away from the coast")
    return problems


def main():
    from scipy.spatial import cKDTree

    tree = cKDTree(coast())
    problems = [p for path in sys.argv[1:] for p in check(path, tree)]
    print(*problems, sep="\n")
    sys.exit(bool(problems))


if __name__ == "__main__":
    main()
