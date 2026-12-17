#!/usr/bin/env python3
"""Where the requests of the step `both` begin, and the city each one runs to.

    .venv/bin/python -I scripts/part-07/place_requests.py            write the places (half a minute)
    .venv/bin/python -I scripts/part-07/place_requests.py --check    compare only; fails if they are old

Reads   static/data/space/people.bin     one point for every million people (build_people.py)
        data/raw/cache/                  land of Natural Earth, as build_people.py reads it
        src/lib/data/network.json        the cities in which networks meet
Writes  src/lib/data/requests.json       read by `requests` in src/lib/space/link-views.ts

The picture shows 1,000 requests. Five come from satellites and stand in link-views.ts. The other 995 are
placed here. Nobody measured where requests begin, so the places are invented, by this rule:

1. A request begins where people are online: at a point of people.bin that the camera sees well.
2. It runs along a great circle to the nearest city that it reaches with at most 150 km over water, or to
   another such city at most 1.4 times as far. No way is longer than 3,500 km. So no request crosses a sea
   on a line where no cable is drawn.
3. Points without such a way are left out. Most of them lie on islands.
4. Of the others, 995 are taken evenly in the order of the file, where neighbours stand together.

So the number of requests that a city gets follows from this rule. It says nothing about its traffic.

The land is that of build_people.py and not that of scripts/data/land.py: all points stand on it, and it
is in the public domain. The same input gives the same file, bit for bit.
"""
import argparse
import hashlib
import json
import random
import struct
import sys
from collections import Counter
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts/data"))

from build_people import EARTH_KM, Land, unit  # noqa: E402

PEOPLE = ROOT / "static/data/space/people.bin"
NETWORK = ROOT / "src/lib/data/network.json"
OUT = ROOT / "src/lib/data/requests.json"

# With the five from satellites a thousand.
COUNT = 995
# The middle of the picture: `CROWD` in link-views.ts, latitude and longitude.
CENTRE = (24, 108)
# Degrees from there. The camera sees 78 or more, but the last of them are too narrow to tell places apart.
SEEN = 61
HORIZON = 78
# Straits and bays, such as those of Malacca (about 40 km) and Taiwan (130 km), but no sea.
WATER_KM = 150
# In the middle of Asia the nearest city is up to 3,500 km away. Who has farther than that lives behind a sea:
# the nearest city that Karachi reaches without crossing one is Istanbul, 3,900 km away, and for Dalian Moscow.
LONGEST_KM = 3500
# Without a choice every city would have a sharp border around it, as if somebody had drawn one.
FARTHER = 1.4
# A way is looked at in steps of this length: less than three cells of the land.
STEP_KM = 5
# Only chooses between cities that are about as far. The number is the day on which the rule was made.
SEED = 20261217


def online(data: bytes) -> tuple[np.ndarray, np.ndarray]:
    """Latitude and longitude of the points whose people are online. The format: src/lib/space/people.ts."""
    if data[:4] != b"HWCP":
        raise SystemExit(f"{PEOPLE} is not a file of people")
    (length,) = struct.unpack_from("<I", data, 4)
    header = json.loads(data[8 : 8 + length])
    planes = np.frombuffer(data, np.uint8, offset=8 + length).reshape(5, header["count"]).astype(int)
    is_online = planes[4] & 1 == 0
    if is_online.sum() != header["online"]:
        raise SystemExit(f"{PEOPLE} has another number of people online than it says")
    lon = (planes[0] * 256 + planes[1]) / 65536 * 360 - 180
    lat = (planes[2] * 256 + planes[3]) / 65536 * 180 - 90
    return lat[is_online], lon[is_online]


def water(start: np.ndarray, end: np.ndarray, km: float, land: Land) -> float:
    """Kilometres over water on the great circle between two places that are `km` apart."""
    steps = max(1, int(np.ceil(km / STEP_KM)))
    share = (np.arange(steps) + 0.5)[:, None] / steps
    angle = km / EARTH_KM
    x, y, z = (np.sin((1 - share) * angle) * start + np.sin(share * angle) * end).T
    on_land = land.at(np.degrees(np.arctan2(y, x)), np.degrees(np.arctan2(z, np.hypot(x, y))))
    return float((~on_land).mean()) * km


def ways(start: np.ndarray, cities: np.ndarray, land: Land) -> list[tuple[int, float]]:
    """The cities that a request may run to, the nearest first, and how many kilometres away they are."""
    away = np.arccos(np.clip(cities @ start, -1, 1)) * EARTH_KM
    found = []
    for i in np.argsort(away, kind="stable").tolist():
        km = float(away[i])
        if km > min(LONGEST_KM, FARTHER * found[0][1] if found else LONGEST_KM):
            break
        if water(start, cities[i], km, land) <= WATER_KM:
            found.append((i, km))
    return found


def places() -> tuple[dict, list[dict]]:
    """The file, and all points in view with the cities that each one may run to."""
    data = PEOPLE.read_bytes()
    hubs = json.loads(NETWORK.read_text(encoding="utf-8"))["hubs"]
    cities = [h["city"] for h in hubs]
    to = unit([h["lon"] for h in hubs], [h["lat"] for h in hubs])
    centre = unit(CENTRE[1], CENTRE[0])
    to_centre = np.degrees(np.arccos(np.clip(to @ centre, -1, 1)))

    land = Land()
    points = []
    for lat, lon in zip(*online(data), strict=True):
        start = unit(lon, lat)
        if start @ centre <= np.cos(np.radians(SEEN)):
            continue
        points.append({"lat": lat, "lon": lon, "ways": [(cities[i], km) for i, km in ways(start, to, land)]})

    rng = random.Random(SEED)
    kept = [p for p in points if p["ways"]]
    chosen = [kept[int((i + 0.5) * len(kept) / COUNT)] for i in range(COUNT)]
    for p in chosen:
        # random() gives the same numbers in every version of Python; choice() does not promise it.
        p["city"], p["km"] = p["ways"][int(rng.random() * len(p["ways"]))]
    used = sorted({p["city"] for p in chosen})
    hidden = [c for c in used if to_centre[cities.index(c)] > HORIZON]
    if hidden:
        raise SystemExit(f"The camera does not see {', '.join(hidden)}")
    file = {
        "people": hashlib.sha256(data).hexdigest(),
        "inView": len(points),
        "leftOut": len(points) - len(kept),
        "cities": used,
        "places": [[round(p["lat"] * 100), round(p["lon"] * 100), used.index(p["city"])] for p in chosen],
    }
    return file, points


def text_of(file: dict) -> str:
    """One line for every place, so that a change can be read."""
    head = json.dumps({k: v for k, v in file.items() if k != "places"}, indent="\t", ensure_ascii=False)
    rows = ",\n".join(f"\t\t{json.dumps(row)}" for row in file["places"])
    return f'{head[:-2]},\n\t"places": [\n{rows}\n\t]\n}}\n'


def report(file: dict, points: list[dict]) -> None:
    chosen = [p for p in points if "city" in p]
    km = sorted(p["km"] for p in chosen)
    lost = Counter((round(p["lat"] / 5) * 5, round(p["lon"] / 5) * 5) for p in points if not p["ways"])
    print(f"{file['inView']} points in view, {file['leftOut']} left out ({file['leftOut'] / file['inView']:.1%}), {len(chosen)} taken")
    print(f"Ways: {km[len(km) // 2]:,.0f} km in the middle, {km[-1]:,.0f} km the longest")
    print("Requests:", ", ".join(f"{c} {n}" for c, n in Counter(p["city"] for p in chosen).most_common()))
    print("Left out, around:", ", ".join(f"{abs(a)}{'NS'[a < 0]} {o}E {n}" for (a, o), n in lost.most_common(10)))


def main() -> None:
    parser = argparse.ArgumentParser(description="Where the requests of the step `both` begin.")
    parser.add_argument("--check", action="store_true", help="only compare with the file")
    check = parser.parse_args().check
    file, points = places()
    report(file, points)
    if not check:
        OUT.write_text(text_of(file), encoding="utf-8")
        print(f"Written: {OUT.relative_to(ROOT)}")
    elif not OUT.exists() or OUT.read_text(encoding="utf-8") != text_of(file):
        raise SystemExit(f"{OUT.relative_to(ROOT)} is old. Run this program without --check")
    else:
        print(f"{OUT.relative_to(ROOT)} is up to date")


if __name__ == "__main__":
    main()
