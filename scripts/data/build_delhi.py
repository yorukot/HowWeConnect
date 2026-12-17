"""The built-up land around Delhi as cells, and where the users of our example stand on it.

Reads   cities500.zip of GeoNames, outside of the repository: the settlements of the world
Writes  src/lib/space/layout/delhi.json      the cells and the marks, read by src/lib/space/delhi.ts
        data/processed/space/delhi.json      numbers and checks

A settlement covers as much land as its people need at the density of `build_people.py`: the cells
nearest to its point that are still free, the larger settlement first. So the size of a town is
calculated and its outline is not known. The marks are invented, on built-up land, densest in the middle.
The same input gives the same files. Method and limits: research/part-07/satellite-coverage.md.
Run:    .venv/bin/python -I scripts/data/build_delhi.py cities500.zip [--out DIRECTORY]
"""

import argparse
import hashlib
import importlib.util
import json
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
_spec = importlib.util.spec_from_file_location("build_people", Path(__file__).with_name("build_people.py"))
people = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(people)

# `PLACE` of src/lib/space/constellation.ts: the middle of the cells.
PLACE = {"lat": 28.6, "lon": 77.2}
# Cells of so many km, so many to every side.
CELL, HALF = 2.5, 80
# Marks: how many, how their number falls with the distance in km, the farthest, and how far they stand apart.
MARKS, SIGMA, MOST, APART = 300, 48.0, 112.0, 5.0
SEED = 2026


def offsets(towns: list[dict]) -> np.ndarray:
    """Kilometres to the east and north of the place, on the plane that touches the Earth there."""
    lat, lon = np.radians([[t["lat"] for t in towns], [t["lon"] for t in towns]])
    lat0, lon0 = np.radians([PLACE["lat"], PLACE["lon"]])
    east = np.cos(lat) * np.sin(lon - lon0)
    north = np.cos(lat0) * np.sin(lat) - np.sin(lat0) * np.cos(lat) * np.cos(lon - lon0)
    return np.stack([east, north], -1) * people.EARTH_KM


def built(towns: list[dict], at: np.ndarray) -> np.ndarray:
    """How much of every cell is built up, 0 to 1. Rows from north to south, columns from west to east."""
    side = (np.arange(2 * HALF) - HALF + 0.5) * CELL
    x, y = np.meshgrid(side, -side)
    free = np.ones_like(x)
    for town, (east, north) in zip(towns, at, strict=True):
        area = town["people"] / people.DENSITY / CELL**2
        far = np.hypot(x - east, y - north)
        # A large city next to the edge does not spill into the part that is shown.
        near = np.argsort(far, axis=None)[: int(np.ceil(area)) * 6 + 40]
        for cell in near:
            if area <= 0 or far.flat[cell] > 4 * people.radius(town["people"]) + 2 * CELL:
                break
            taken = min(area, free.flat[cell])
            free.flat[cell] -= taken
            area -= taken
    return 1 - free


def marks(share: np.ndarray) -> np.ndarray:
    """Users: the first one at the place, the others on built-up land, never closer than a gap that shrinks."""
    rng = np.random.default_rng(SEED)
    side = (np.arange(2 * HALF) - HALF + 0.5) * CELL
    x, y = np.meshgrid(side, -side)
    far = np.hypot(x, y)
    chance = np.where(far < MOST - CELL, share * np.exp(-((far / SIGMA) ** 2) / 2), 0).ravel()
    chance /= chance.sum()
    out, gap = [np.zeros(2)], APART * 1.6
    while len(out) < MARKS:
        cell = rng.choice(len(chance), p=chance)
        at = np.array([x.flat[cell], y.flat[cell]]) + (rng.random(2) - 0.5) * CELL
        if min(np.hypot(*(at - other)) for other in out) < gap:
            gap = max(APART * 0.55, gap * 0.9995)
            continue
        out.append(at)
    return np.round(out, 1)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("settlements", type=Path, help="cities500.zip of GeoNames")
    parser.add_argument("--out", type=Path, default=None, help="write both files here, for tests")
    args = parser.parse_args()

    listed = people.settlements(args.settlements)
    cities = people.joined([dict(s) for s in listed])
    at = offsets(cities)
    # Those just outside count too: their land may reach in.
    near = np.abs(at).max(-1) < HALF * CELL + 20
    near &= np.array([abs(c["lat"] - PLACE["lat"]) < 5 and abs(c["lon"] - PLACE["lon"]) < 5 for c in cities])
    towns = [c for c, n in zip(cities, near, strict=True) if n]
    share = built(towns, at[near])
    # Ninths, so that one digit says it; a small town is still one.
    level = np.where(share > 0.01, np.maximum(1, np.round(share * 9)), 0).astype(int)
    users = marks(level / 9)

    layout = {
        "comment": "Made by scripts/data/build_delhi.py from GeoNames, cities500.zip, CC BY 4.0. Do not edit.",
        "cellKm": CELL,
        "rows": ["".join("." if v == 0 else str(v) for v in row) for row in level],
        # Kilometres to the east and north.
        "users": [f"{a:g} {b:g}" for a, b in users + 0.0],
    }
    inside = np.hypot(*at[near].T) < 100
    report = {
        "source": "geonames-cities500",
        "input": {"file": args.settlements.name, "sha256": hashlib.sha256(args.settlements.read_bytes()).hexdigest()},
        "place": PLACE,
        "cellKm": CELL,
        "peoplePerSquareKm": people.DENSITY,
        "settlements": len(towns),
        "settlementsWithin100Km": int(inside.sum()),
        "peopleWithin100Km": int(sum(t["people"] for t, i in zip(towns, inside, strict=True) if i)),
        "largest": {"geonamesId": max(towns, key=lambda t: t["people"])["id"], "people": max(t["people"] for t in towns)},
        "cells": int((level > 0).sum()),
        "builtUpSquareKm": round(float(share.sum() * CELL**2)),
        "users": len(users),
    }
    to = {
        (args.out or ROOT / "src/lib/space/layout") / "delhi.json": json.dumps(layout, indent="\t"),
        (args.out or ROOT / "data/processed/space") / ("delhi-numbers.json" if args.out else "delhi.json"): json.dumps(report, indent="\t"),
    }
    for path, text in to.items():
        path.write_text(text + "\n", encoding="utf-8")
        print(path, len(text))
    print(json.dumps(report))


if __name__ == "__main__":
    main()
