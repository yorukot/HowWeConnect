#!/usr/bin/env python3
"""How often the world's submarine cables would go round the Earth, and how much of them we draw.

Standard library only. It reads data/raw/ocean/statistics.json and does not import any code of the
site, because it is used to check that code. Run:

    python3 scripts/part-05/loops.py                     table for people, and a check of the stored numbers
                                                         (exit code 1 on a difference)
    python3 scripts/part-05/loops.py --write             stores the calculated numbers in statistics.json
    python3 scripts/part-05/loops.py --cables PATH       the drawn collection to measure: a cables.json as
                                                         scripts/data/build_cables.py writes it
                                                         (default: src/lib/data/cables.json)

A published length is 'at least', 'about' or 'exact'. A lower bound stays a lower bound: from "more than
1.5 million km" follows "more than 37 trips". It never follows that the number is 37.43.
"""

import argparse
import datetime
import json
import math
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parents[2]
DATA = ROOT / "data/raw/ocean/statistics.json"
A_KM = 6378.137  # equatorial radius of WGS 84, a defining constant of the ellipsoid
EQUATOR_KM = 2 * math.pi * A_KM  # the equator of the ellipsoid is a circle


def loops(km, bound):
    """Trips round the equator: whole ones, and the rest as a share of a trip and in km."""
    if not km > 0 or bound not in ("at least", "about", "exact"):
        raise ValueError((km, bound))
    trips = km / EQUATOR_KM
    whole = math.floor(trips)
    say = {
        # True for every length above the bound, as whole <= trips.
        "at least": f"more than {whole} times",
        "about": f"about {round(trips)} times",
        "exact": f"{trips:.2f} times",
    }[bound]
    return {"km": km, "bound": bound, "trips": round(trips, 4), "wholeTrips": whole,
            "restShare": round(trips - whole, 4), "restKm": round(km - whole * EQUATOR_KM), "say": say}


def calculated(facts):
    value = {f["id"]: f["value"] for f in facts}
    # Worst case: none of the systems that were only manufactured in 2026 is in service yet.
    rest = value["stf-length-operating"] - value["stf-manufactured-2026-length"]
    return {
        "equatorKm": round(EQUATOR_KM, 4),
        "formula": "2 * pi * 6378.137 km; trips = length / equator",
        "recommended": loops(value["tg-length-in-service"], "at least"),
        "crossCheck": {
            "subtelForum": loops(value["stf-length-operating"], "about"),
            "subtelForumWithout2026": {**loops(rest, "about"),
                                       "systems": value["stf-systems-operating"] - value["stf-manufactured-2026"]},
            "icpc2026": loops(value["icpc-2026-length"], "about"),
        },
        "systemsTeleGeography": value["tg-systems-in-service"] + value["tg-systems-planned"],
    }


def coverage(path, facts):
    """Our own lines beside the published totals. Reads the collection, changes nothing."""
    cables = json.loads(path.read_text())
    for c in cables:
        c.setdefault("lengthKm", c.get("km"))  # name of the field before 2026-12-16, 23:00
    if other := {c.get("status", "in service") for c in cables} - {"in service"}:
        raise SystemExit(f"{path}: cables that are not in service must not be compared: {other}")
    value = {f["id"]: f["value"] for f in facts}
    drawn = sum(c["drawnKm"] for c in cables)
    both = [c for c in cables if c["lengthKm"] and c["drawnKm"]]
    published = sum(c["lengthKm"] for c in both)
    return {
        "file": str(path.relative_to(ROOT)),
        "written": datetime.datetime.fromtimestamp(path.stat().st_mtime).astimezone().isoformat(timespec="minutes"),
        "cables": len(cables),
        "drawnKm": drawn,
        "drawnTrips": round(drawn / EQUATOR_KM, 1),
        "withPublishedLength": len(both),
        "publishedKmOfThese": round(published),
        "drawnKmOfThese": sum(c["drawnKm"] for c in both),
        "drawnToPublished": round(sum(c["drawnKm"] for c in both) / published, 3) if both else None,
        # Published length where there is one, our line elsewhere: closer to the real length of these cables.
        "publishedOrDrawnKm": round(sum(c["lengthKm"] or c["drawnKm"] for c in cables)),
        "shareOfSubtelForumKm": round(drawn / value["stf-length-operating"], 3),
        "shareOfTeleGeographyKmAtMost": round(drawn / value["tg-length-in-service"], 3),
    }


def test():
    assert abs(EQUATOR_KM - 40_075.0167) < 1e-4
    r = loops(1_500_000, "at least")
    assert r["wholeTrips"] == 37 and abs(r["wholeTrips"] * EQUATOR_KM + r["restKm"] - 1_500_000) < 1
    # "More than 37" must hold for every length above the bound.
    assert all(km / EQUATOR_KM > 37 for km in (1_500_000, 1_500_001, 1_800_000))
    assert loops(EQUATOR_KM, "exact")["wholeTrips"] == 1


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--write", action="store_true")
    p.add_argument("--cables", type=pathlib.Path, default=ROOT / "src/lib/data/cables.json")
    a = p.parse_args()
    test()
    data = json.loads(DATA.read_text())
    new = calculated(data["facts"])
    share = coverage(a.cables.resolve(), data["facts"])

    print(f"Equator: {EQUATOR_KM:,.3f} km")
    for name, r in {"recommended": new["recommended"], **new["crossCheck"]}.items():
        print(f"  {name:24} {r['bound']:8} {r['km']:>9,} km  {r['trips']:7.3f} trips = {r['wholeTrips']} and {r['restKm']:,} km: {r['say']}")
    print(f"Drawn by us: {json.dumps(share, indent=1)}")

    if a.write:
        data["calculated"], data["coverage"] = new, share
        DATA.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n")
        print(f"written: {DATA.relative_to(ROOT)}")
    elif data.get("calculated") != new:
        print("The stored numbers differ from the calculation. Run with --write.", file=sys.stderr)
        return 1
    elif (old := data["coverage"])["cables"] != share["cables"] or old["drawnKm"] != share["drawnKm"]:
        print(f"Note: the stored comparison describes {old['cables']} cables in {old['file']}; the collection has changed.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
