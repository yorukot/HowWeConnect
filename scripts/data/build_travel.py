"""Builds the numbers that "How data travels" prints, from the published records, exactly.

Most of this part is a place that does not exist. Its numbers are of two kinds: those that
somebody published, which name their record and their source, and those that follow from our
own layout, which name the file and are marked as decisions. A number that needs both is a
calculation. `digits` says how many decimals are printed; -3 means rounded to thousands.
Reads data/raw/connectivity, data/raw/network-hubs.json and src/lib/travel/layout, and writes
src/lib/data/travel.json. No network access. Run it again after a change of the layout.
Run:  python3 scripts/data/build_travel.py
"""

import json
import math
import pathlib
import re
from fractions import Fraction as F

from build_facts import MEASUREMENTS, dec

ROOT = pathlib.Path(__file__).resolve().parents[2]
RAW = ROOT / "data/raw/connectivity"
LAYOUT = ROOT / "src/lib/travel/layout"
KINDS = ("measured", "estimate", "published", "calculation", "decision")
DECIDED = "2026-12-16"
MILLION = 10**6


def load():
    records = {}
    for path in sorted(RAW.glob("*.json")):
        for r in json.loads(path.read_text()).get("facts", []):
            assert r["id"] not in records, f"duplicate record {r['id']}"
            records[r["id"]] = r
    return records


RECORDS = load()
layout = {name: json.loads((LAYOUT / f"{name}.json").read_text()) for name in ("cables", "cell", "home")}
hubs = {h["city"]: (h["lat"], h["lon"]) for h in json.loads((ROOT / "data/raw/network-hubs.json").read_text())}


def value(record):
    """The published number, without words such as "up to"."""
    return F(re.fullmatch(r"(?:up to |about |around |more than )?([\d.]+)", str(RECORDS[record]["value"]))[1])


def number(x):
    x = F(x)
    return int(x) if x.denominator == 1 else float(dec(x))


def date(records):
    """When the number was true, for the oldest of the records it comes from."""
    return RECORDS[records[0]]["period"]


# ── Lengths in the neighbourhood ─────────────────────────────────────────────


def rounded(points, bend, corner=8):
    """The same curve as `rounded` in src/lib/travel/path.ts."""
    out = [points[0]]
    for a, b, c in zip(points, points[1:], points[2:]):
        start, end = ([q + (p - q) * min(0.5, bend / math.dist(o, b)) for p, q in zip(o, b)] for o in (a, c))
        for k in range(corner + 1):
            t = k / corner
            out.append([s * (1 - t) ** 2 + q * 2 * t * (1 - t) + e * t * t for s, q, e in zip(start, b, end)])
    return out + [points[-1]]


def length(*cables):
    """Metres along cables of layout/cables.json, as they are drawn."""
    lines = [rounded(layout["cables"][c]["points"], layout["cables"][c]["bend"]) for c in cables]
    return sum(math.dist(p, q) for line in lines for p, q in zip(line, line[1:]))


def across(a, b, radius):
    """Great-circle distance between two cities on a sphere, in the unit of the radius."""
    (p, l), (q, m) = ([math.radians(v) for v in hubs[city]] for city in (a, b))
    h = math.sin((q - p) / 2) ** 2 + math.cos(p) * math.cos(q) * math.sin((m - l) / 2) ** 2
    return 2 * float(radius) * math.asin(math.sqrt(h))


# ── Figures ──────────────────────────────────────────────────────────────────


def figure(x, unit, digits, kind, *records, scale=1, files=(), sources=(), when=None):
    """`files` are the layout files that a number depends on."""
    assert kind in KINDS
    assert bool(records or sources) or kind == "decision"
    return {
        "value": number(x) if isinstance(x, (int, F)) else round(x, 9),
        "unit": unit,
        "digits": digits,
        "scale": scale,
        "kind": kind,
        "date": when or (DECIDED if kind == "decision" else date(records)),
        "sources": sorted({RECORDS[r]["source"] for r in records} | set(sources)),
        "records": list(records),
        "layout": sorted(files),
    }


def as_printed(record, unit, digits, kind="measured", **more):
    return figure(value(record), unit, digits, kind, record, **more)


def share(part, whole, digits):
    """A percentage, with the two counts that it was made from."""
    v = figure(value(part) * 100 / value(whole), "percent", digits, "calculation", part, whole)
    return {**v, "part": number(value(part)), "whole": number(value(whole))}


WAY = ("ethernet", "patch", "fiber-flat", "fiber-riser", "fiber-entry", "fiber-main", "fiber-exchange")


def figures():
    home, cell = layout["home"], layout["cell"]
    way = length(*WAY)
    radius, _, earth, _ = MEASUREMENTS["earth.radius"]
    return {
        # Fixed lines in Taiwan.
        "lines": as_printed("fixed-total", "count", 2, scale=MILLION),
        "lines-fttx": share("fixed-fttx", "fixed-total", 1),
        "lines-cable": share("fixed-cable", "fixed-total", 1),
        "lines-adsl": share("fixed-adsl", "fixed-total", 1),
        "split": as_printed("gpon-split", "count", 0, "published"),
        # Mobile networks.
        "licences-5g": as_printed("tw-licences-5g", "count", -3),
        "licences-4g": as_printed("tw-licences-4g", "count", -3),
        "backhaul-radio-here": as_printed("backhaul-nea-2025", "percent", 0, "estimate"),
        "site-spacing": as_printed("isd-dense-urban", "meter", 0, "published"),
        # Networks of the world.
        "networks": as_printed("as-visible-ipv4", "count", -3),
        "network-holders": as_printed("as-holders", "count", -3),
        "networks-at-the-end": share("as-edge-only", "as-visible-ipv4", 0),
        "carriers": as_printed("isp-carriers-2021", "count", 0, "published"),
        "exchange-points": as_printed("ixp-pch", "count", -2),
        "exchange-records": as_printed("ixp-peeringdb", "count", -2),
        # The neighbourhood, which is ours.
        "home-storeys": figure(home["building"]["storeys"], "count", 0, "decision", files=["home"]),
        "home-height": figure(float(home["building"]["roof"]), "meter", 0, "decision", files=["home"]),
        "ethernet-length": figure(length("ethernet"), "meter", 0, "decision", files=["cables"]),
        "ethernet-width": figure(layout["cables"]["ethernet"]["diameter"] * 1000, "millimeter", 0, "decision", files=["cables"]),
        "street-length": figure(length("fiber-main"), "meter", 0, "decision", files=["cables"]),
        "antenna-height": figure(float(cell["antenna"][1]), "meter", 0, "decision", files=["cell"]),
        "antenna-distance": figure(math.dist(home["devices"]["phone"]["at"], cell["antenna"]), "meter", 0, "decision", files=["cell", "home"]),
        "way": figure(way, "meter", 0, "decision", files=["cables"]),
        # Millionths of a second, for light in empty space.
        "light-speed": as_printed("light-speed", "meter-per-second", 0, "published"),
        "way-time": figure(way * MILLION / float(value("light-speed")), "microsecond", 1, "calculation", "light-speed", files=["cables"]),
        "pacific": figure(
            across("Taipei", "Los Angeles", F(radius) / 1000), "kilometer", -2, "calculation",
            sources=["wikidata-place-coordinates", earth], when=DECIDED,
        ),
    }


def main():
    travel = {"figures": figures()}
    out = ROOT / "src/lib/data/travel.json"
    out.write_text(json.dumps(travel, indent="\t", ensure_ascii=False) + "\n")
    for key, v in travel["figures"].items():
        origin = ", ".join(v["records"]) or ", ".join(f"layout/{f}.json" for f in v["layout"]) or ", ".join(v["sources"])
        print(f"{key:22} {v['value']:>18} {v['unit']:12} {v['kind']:12} {origin}")


if __name__ == "__main__":
    main()
