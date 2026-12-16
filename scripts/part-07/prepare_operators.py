#!/usr/bin/env python3
"""Checks the records of the satellite networks and writes what the site needs from them.

    python3 scripts/part-07/prepare_operators.py            check and write
    python3 scripts/part-07/prepare_operators.py --check    check only; also fails if the output is old

Reads   data/raw/space/operators.json      one record per network
        data/sources/*.json                every source id must exist there, ours only once
        data/raw/space/catalog/            the copy of CelesTrak, to count again what the site draws
        data/processed/space/classes.json.xz   which satellite belongs to which network
Writes  data/processed/space/operators.json

The checks: each value has a source, a date and a kind of statement; an unknown value says why; the
counts of one author get smaller from launched to on station; nothing planned stands among the counts;
the number of objects on screen and each sentence for the picture follow from the copy of the catalogue.

Only the standard library.
"""
import csv
import json
import lzma
import math
import re
import statistics
import sys
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / "data/raw/space/operators.json"
OUT = ROOT / "data/processed/space/operators.json"
CATALOG = ROOT / "data/raw/space/catalog"

KINDS = {
    "observed", "published hardware specification", "claim of an operator", "derived by us",
    "physical calculation", "teaching model", "illustrative route",
    "regulatory document", "report by others",
}
STATES = {"now", "authorized", "filed", "planned", "unknown"}
COUNTS = ["launched", "inOrbit", "working", "onStation", "onScreen", "operatorSays", "inCommercialService"]
NOT_ON_SCREEN = re.compile(r"\blive\b|real.?time|coverage|best|fastest|leading", re.I)

GM = 398600.4418  # km3/s2
EQUATOR = 6378.137  # km

errors = []


def need(ok, text):
    if not ok:
        errors.append(text)


# ── The copy of the catalogue ────────────────────────────────────────────────

# Which satellite belongs to which network is decided once, in classify_satellites.py (agent A).
CLASSES = json.loads(lzma.open(ROOT / "data/processed/space/classes.json.xz").read())
with lzma.open(CATALOG / "celestrak-active.csv.xz", "rt", newline="") as f:
    ACTIVE = {int(r["NORAD_CAT_ID"]): r for r in csv.DictReader(f)}


def members(group):
    """The elements of the satellites of one network: its key there, all or only some of them by name."""
    return [
        ACTIVE[i]
        for i, name, network in zip(CLASSES["id"], CLASSES["name"], CLASSES["network"])
        if group.get("network", network) == network and name in group.get("names", [name])
    ]


def height(r):
    """Mean height over the equator, km, from the mean motion."""
    n = float(r["MEAN_MOTION"]) * 2 * math.pi / 86400
    return (GM / n / n) ** (1 / 3) - EQUATOR


def tilt(r):
    return float(r["INCLINATION"])


def planes(rows, gap=4.0):
    """Groups satellites whose orbits cross the equator northwards at nearly the same angle."""
    rows = sorted(rows, key=lambda r: float(r["RA_OF_ASC_NODE"]))
    groups = [[rows[0]]]
    for r in rows[1:]:
        near = float(r["RA_OF_ASC_NODE"]) - float(groups[-1][-1]["RA_OF_ASC_NODE"]) <= gap
        groups[-1].append(r) if near else groups.append([r])
    first, last = float(rows[0]["RA_OF_ASC_NODE"]), float(rows[-1]["RA_OF_ASC_NODE"])
    if len(groups) > 1 and first + 360 - last <= gap:
        groups[0] = groups.pop() + groups[0]
    return groups


# ── Each sentence for the picture, tested against the copy ───────────────────


def starlink_share(rows):
    share = len(rows) / len(ACTIVE)
    need(0.64 < share < 0.69, f"starlink: share is {share:.3f}, not about two thirds")
    near = sum(460 <= height(r) < 486 for r in rows)
    return {"shareOfActive": round(share, 4), "between460And486Km": near}


def oneweb_planes(rows):
    groups = [g for g in planes([r for r in rows if height(r) > 1150]) if len(g) > 5]
    heights = sorted(round(statistics.median(height(r) for r in g), 1) for g in groups)
    steps = [b - a for a, b in zip(heights, heights[1:])]
    need(len(groups) == 12, f"oneweb: {len(groups)} planes, not 12")
    need(steps and min(steps) > 3 and max(steps) < 5, f"oneweb: steps between the planes {steps}")
    need(all(tilt(r) > 85 for r in rows), "oneweb: an orbit that does not cross near the poles")
    return {"planes": len(groups), "planeHeightsKm": heights}


def leo_inclination(rows):
    need(all(51.5 < tilt(r) < 52.5 for r in rows), "amazon-leo: an orbit that is not near 52 degrees")
    return {"tiltDegrees": round(statistics.median(map(tilt, rows)), 2),
            "at620To640Km": sum(620 <= height(r) < 640 for r in rows)}


def qianfan_inclination(rows):
    need(all(88 < tilt(r) < 90.5 for r in rows), "qianfan: an orbit that is not near 89 degrees")
    return {"tiltDegrees": round(statistics.median(map(tilt, rows)), 2),
            "at1050To1090Km": sum(1050 <= height(r) < 1090 for r in rows)}


def guowang_tilts(rows):
    low = sum(49 < tilt(r) < 51 for r in rows)
    high = sum(86 < tilt(r) < 87.5 for r in rows)
    need(low + high == len(rows) and low > high > 0, f"guowang: {low} near 50 and {high} near 86.5 of {len(rows)}")
    return {"near50Degrees": low, "near86Degrees": high}


def o3b_ring(rows):
    ring = [r for r in rows if 8000 < height(r) < 8130]
    need(len(ring) >= 30 and all(tilt(r) < 0.2 for r in ring), "ses-meo: no ring above the equator")
    return {"inTheRing": len(ring), "stillRising": len(rows) - len(ring), "heightKm": round(statistics.median(map(height, ring)))}


def above_one_point(rows):
    need(all(abs(height(r) - 35786) < 15 and tilt(r) < 0.2 for r in rows), "a satellite that is not geostationary")
    return {"heightKm": 35786}


CHECKS = {
    "starlinkShare": starlink_share, "onewebPlanes": oneweb_planes, "leoInclination": leo_inclination,
    "qianfanInclination": qianfan_inclination, "guowangTilts": guowang_tilts, "o3bRing": o3b_ring,
    "viasatGeo": above_one_point, "hughesGeo": above_one_point,
}


# ── The records ──────────────────────────────────────────────────────────────


def known_sources():
    ids, where = {}, {}
    for path in sorted((ROOT / "data/sources").glob("*.json")):
        data = json.loads(path.read_text())
        for record in data if isinstance(data, list) else []:
            if isinstance(record, dict) and "id" in record:
                need("space-operators.json" not in (path.name, where.get(record["id"])) or record["id"] not in ids,
                     f"source {record['id']} is in {where.get(record['id'])} and in {path.name}")
                where[record["id"]] = path.name
                ids[record["id"]] = record
    return ids


def check_values(node, where, sources, used):
    if isinstance(node, list):
        for i, item in enumerate(node):
            check_values(item, f"{where}[{i}]", sources, used)
        return
    if not isinstance(node, dict):
        return
    if "value" in node:
        need(node.get("state") in STATES, f"{where}: state {node.get('state')!r}")
        if node["value"] is None:
            need(node.get("note"), f"{where}: unknown without a reason")
        else:
            need(node.get("kind") in KINDS, f"{where}: kind {node.get('kind')!r}")
            need(node.get("source") in sources, f"{where}: source {node.get('source')!r} is not in data/sources")
            day = str(node.get("date") or "")
            need(re.fullmatch(r"\d{4}(-\d\d(-\d\d)?)?", day) and day <= date.today().isoformat(), f"{where}: date {day!r}")
            used.add(node.get("source"))
        # Other records named in a note must exist too.
        for word in re.findall(r"\b[a-z0-9]+(?:-[a-z0-9]+){2,}\b", node.get("note") or ""):
            if re.search(r"[a-z]", word):
                need(word in sources, f"{where}: the note names {word!r}, which is not in data/sources")
                used.add(word)
    for key, item in node.items():
        if isinstance(item, (dict, list)):
            check_values(item, f"{where}.{key}", sources, used)


def check_counts(n):
    c = n["counts"]
    need(list(c) == COUNTS, f"{n['id']}: counts are {list(c)}")
    for key in COUNTS:
        need(c[key].get("state") in ("now", "unknown"), f"{n['id']}.{key}: a count that is not of today")
    chain = [c[k] for k in COUNTS[:4]]
    if n["role"] == "main":
        need(len({x["source"] for x in chain}) == 1 and len({x["date"] for x in chain}) == 1,
             f"{n['id']}: launched to on station must come from one source and one day")
        numbers = [x["value"] for x in chain]
        need(numbers == sorted(numbers, reverse=True), f"{n['id']}: {numbers} does not get smaller")
        shells = sum(s.get("onStation", 0) for s in n["shells"])
        need(shells <= c["onStation"]["value"], f"{n['id']}: {shells} in the shells, {c['onStation']['value']} on station")
    for group in ("planned", "authorization"):
        need(all(x["state"] not in ("now", "unknown") for x in n[group]), f"{n['id']}.{group}: state")


def main():
    raw = json.loads(RAW.read_text())
    sources = known_sources()
    used = set()
    result = []
    need(len({n["id"] for n in raw["networks"]}) == len(raw["networks"]), "an id appears twice")
    for n in raw["networks"]:
        check_values(n, n["id"], sources, used)
        check_counts(n)
        rows = members(n["group"])
        need(len(rows) == n["counts"]["onScreen"]["value"],
             f"{n['id']}: {len(rows)} objects in the catalogue, {n['counts']['onScreen']['value']} in the record")
        text = n["sentence"]["text"]
        need(len(text) <= 100 and not NOT_ON_SCREEN.search(text), f"{n['id']}: sentence {text!r}")
        facts = CHECKS[n["sentence"]["check"]](rows)
        result.append({
            "id": n["id"], "name": n["name"], "formerNames": n["formerNames"], "operator": n["operator"],
            "role": n["role"],
            "counts": {k: None if x["value"] is None else {f: x[f] for f in ("value", "kind", "source", "date")}
                       for k, x in n["counts"].items()},
            "planned": [{f: x[f] for f in ("value", "unit", "state", "note", "source", "date") if f in x} for x in n["planned"]],
            "shells": [{f: x[f] for f in ("value", "unit", "onStation", "source", "date")} for x in n["shells"]],
            "service": {"summary": n["service"]["summary"], "forWhom": n["service"]["forWhom"],
                        "source": n["service"]["source"], "date": n["service"]["date"]},
            "opticalLinks": {f: n["opticalLinks"][f] for f in ("inOrbit", "inUse", "note")},
            "taiwan": {f: n["taiwan"][f] for f in ("summary", "source", "date")},
            "sentence": {"text": text, "kind": n["sentence"]["kind"]},
            "derived": facts,
        })
    own = json.loads((ROOT / "data/sources/space-operators.json").read_text())
    for record in own:
        for key in ("id", "title", "publisher", "url", "retrieved", "locator", "license", "verifiedBy"):
            need(record.get(key), f"source {record.get('id')}: no {key}")
    if errors:
        sys.exit("\n".join(errors))
    unused = [r["id"] for r in own if r["id"] not in used]
    text = json.dumps({"title": raw["title"], "retrieved": raw["retrieved"], "networks": result}, ensure_ascii=False, indent="\t") + "\n"
    if "--check" in sys.argv:
        if not OUT.exists() or OUT.read_text() != text:
            sys.exit(f"{OUT.relative_to(ROOT)} is old: run this script without --check")
    else:
        OUT.parent.mkdir(parents=True, exist_ok=True)
        OUT.write_text(text)
    for n in result:
        print(n["id"], {k: x and x["value"] for k, x in n["counts"].items()}, n["derived"])
    print(f"{len(result)} networks, {len(used)} sources named. Only in the report, not in a record: {', '.join(unused) or 'none'}")


main()
