"""Computes every published number from sourced measurements, exactly.

Inputs are decimal strings tied to a source record in data/sources. All arithmetic uses
integers or fractions; results that must be shown as integers are stored as strings.
Writes data/processed/facts.json (archive) and src/lib/data/facts.json, sources.json (site).
Run:  python3 scripts/data/build_facts.py
"""

import json
import pathlib
from fractions import Fraction as F

ROOT = pathlib.Path(__file__).resolve().parents[2]
SOURCES = ROOT / "data/sources"
SECTIONS = ["internet-traffic", "storage-devices", "physical-comparisons", "astronomy", "geographic-data", "traffic-mix", "traffic-method", "application-ownership", "machines-connected", "machines-bots", "connectivity-home", "connectivity-networks", "connectivity-cellular", "connectivity-architecture", "connectivity-panel", "ocean-pacific-light", "ocean-cable", "ocean-statistics", "ocean-records", "ocean-panel", "remote-aircraft", "remote-satellites", "remote-places", "remote-shapes"]
# Our own choices and calculations are no sources for a visitor.
OWN = ("modelling-decision", "own-calculation", "own-calculation-places", "project-cables", "photo-measurements")

# id: (value, unit, source id, note)
MEASUREMENTS = {
    "traffic.fixed": ("7.5", "ZB/year", "itu-ff2026-pdf", "Fixed broadband Internet traffic, 2026 estimate"),
    "traffic.mobile": ("1.7", "ZB/year", "itu-ff2026-pdf", "Mobile broadband Internet traffic, 2026 estimate"),
    "hdd.height": ("0.01999", "m", "seagate-barracuda-datasheet-ds2131-2", "Data sheet maximum"),
    "hdd.width": ("0.1016", "m", "seagate-barracuda-datasheet-ds2131-2", ""),
    "hdd.depth": ("0.14699", "m", "seagate-barracuda-datasheet-ds2131-2", ""),
    "hdd.capacity": ("1000000000000", "B", "seagate-barracuda-manual-100804187-rev-h", "1 TB is one trillion bytes"),
    "usb.length": ("0.0673", "m", "kingston-dtx-datasheet", "Cap and loop included"),
    "usb.width": ("0.02104", "m", "kingston-dtx-datasheet", ""),
    "usb.thickness": ("0.01014", "m", "kingston-dtx-datasheet", ""),
    "usb.capacity": ("128000000000", "B", "kingston-flash-memory-guide", "1 GB is one billion bytes"),
    "person.height": ("1.75", "m", "cdc-nchs-body-measurements", "Mean height of adult men in the United States"),
    "building.height": ("20", "m", "nsw-apartment-design-guide-part-4", "3.7 m + 5 × 3.1 m storeys + 0.8 m parapet"),
    "taipei101.height": ("508", "m", "cvu-taipei-101", "Architectural height"),
    "airliner.altitude": ("11000", "m", "nasa-descent-fuel-cruise-altitude", "Representative; about flight level 360"),
    "airliner.length": ("37.57", "m", "airbus-a320neo", "A320neo"),
    "iss.altitude": ("400000", "m", "nasa-iss-facts-and-figures", "Representative; the orbit varies"),
    "space.altitude": ("2000000", "m", "esa-types-of-orbits", "Conventional upper limit of low Earth orbit"),
    "earth.radius": ("6371000", "m", "nssdca-earth-fact-sheet", "Volumetric mean radius"),
    "moon.radius": ("1737400", "m", "nssdca-moon-fact-sheet", "Volumetric mean radius"),
    "moon.distance": ("384400000", "m", "nasa-space-place-moon-distance", "Mean, centre to centre"),
    "orbit.starlink": ("550000", "m", "space-com-starlink-lowering", "Altitude before the 2026 lowering"),
    "orbit.oneweb": ("1200000", "m", "newspaceeconomy-constellations-2026", ""),
    "orbit.o3b": ("8000000", "m", "ses-o3b-mpower-factsheet", ""),
    "orbit.geo": ("35786000", "m", "esa-types-of-orbits", ""),
}
YEAR, SECONDS = 2026, 365 * 86400
ZB = 10**21


def ceil(x):
    return -((-x.numerator) // x.denominator)


def dec(x):
    """Exact decimal when finite, otherwise rounded to 12 significant digits."""
    x = F(x)
    d = x.denominator
    while d % 2 == 0:
        d //= 2
    while d % 5 == 0:
        d //= 5
    if d == 1:
        scale = 0
        while (x * 10**scale).denominator != 1:
            scale += 1
        digits = str(int(x * 10**scale)).rjust(scale + 1, "0")
        return digits if not scale else f"{digits[:-scale]}.{digits[-scale:]}"
    return f"{float(x):.12g}"


def compute():
    m = {k: F(v[0]) for k, v in MEASUREMENTS.items()}
    annual = (m["traffic.fixed"] + m["traffic.mobile"]) * ZB
    hdd_one, usb_one = F(ZB) / m["hdd.capacity"], F(ZB) / m["usb.capacity"]
    derived = {
        "traffic.zettabytes": annual / ZB,
        "traffic.bytes": annual,
        "traffic.gigabytes": annual / 10**9,
        "traffic.secondsInYear": F(SECONDS),
        "traffic.bytesPerSecond": annual / SECONDS,
        "traffic.terabytesPerSecond": annual / SECONDS / 10**12,
        "traffic.gigabytesPerSecond": annual / SECONDS / 10**9,
        "hdd.count": hdd_one,
        "hdd.stack": hdd_one * m["hdd.height"],
        "hdd.stackEarthDiameters": hdd_one * m["hdd.height"] / (2 * m["earth.radius"]),
        "hdd.countYear": annual / m["hdd.capacity"],
        "hdd.stackYear": annual / m["hdd.capacity"] * m["hdd.height"],
        "usb.count": usb_one,
        "usb.chain": usb_one * m["usb.length"],
        "usb.chainMoon": usb_one * m["usb.length"] / m["moon.distance"],
        "usb.countYear": annual / m["usb.capacity"],
        "usb.chainYear": annual / m["usb.capacity"] * m["usb.length"],
        "usb.chainYearMoon": annual / m["usb.capacity"] * m["usb.length"] / m["moon.distance"],
        "moon.surfaceDistance": m["moon.distance"] - m["earth.radius"] - m["moon.radius"],
    }
    milestones = []
    for key, height in (
        ("one", m["hdd.height"]),
        ("person", 100 * m["hdd.height"]),
        ("building", 1000 * m["hdd.height"]),
        ("taipei101", m["taipei101.height"]),
        ("airliner", m["airliner.altitude"]),
        ("iss", m["iss.altitude"]),
        ("orbit", m["space.altitude"]),
        ("earth", derived["hdd.stack"]),
    ):
        count = ceil(height / m["hdd.height"])
        milestones.append({"id": key, "drives": count, "height": dec(count * m["hdd.height"])})
    for key in ("hdd.count", "usb.count", "hdd.countYear", "usb.countYear", "traffic.bytes"):
        assert derived[key].denominator == 1, key
    return derived, milestones


def bibliographic(record):
    """What the site shows of a source. The archive writes "undated" or a remark where no date is printed."""
    short = {k: record[k] for k in ("title", "publisher", "url", "published", "retrieved")}
    dated = str(short["published"] or "")[:4].isdigit()
    return short if dated else {**short, "published": None}


def main():
    records = {}
    for section in SECTIONS:
        for s in json.loads((SOURCES / f"{section}.json").read_text()):
            if s["id"] in OWN:
                continue
            if s["id"] in records:  # two parts of the tour may use one page; the first record counts
                assert s["url"] == records[s["id"]]["url"], f"two sources with the name {s['id']}"
                continue
            records[s["id"]] = {**s, "section": section}
    for key, (_, _, source, _) in MEASUREMENTS.items():
        assert source in records, f"{key}: unknown source {source}"
    derived, milestones = compute()
    facts = {
        "year": YEAR,
        "updated": "2026-12-16",
        "measurements": {k: {"value": float(v), "unit": u, "source": s} for k, (v, u, s, _) in MEASUREMENTS.items()},
        "derived": {k: dec(v) for k, v in derived.items()},
        "milestones": milestones,
    }
    archive = {**facts, "measurements": {k: {"value": v, "unit": u, "source": s, "note": n} for k, (v, u, s, n) in MEASUREMENTS.items()}}
    out = ROOT / "data/processed/facts.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(archive, indent=2, ensure_ascii=False) + "\n")
    site = ROOT / "src/lib/data"
    site.mkdir(parents=True, exist_ok=True)
    (site / "facts.json").write_text(json.dumps(facts, indent="\t", ensure_ascii=False) + "\n")

    manifest = {
        "generated": "2026-12-16",
        "sources": [{"id": i, "section": r["section"], "title": r["title"], "publisher": r["publisher"], "url": r["url"], "published": r["published"], "retrieved": r["retrieved"], "license": r["license"], "redistributable": r["redistributable"], "verifiedBy": r["verifiedBy"]} for i, r in records.items()],
        "usedBy": {k: v[2] for k, v in MEASUREMENTS.items()},
    }
    (SOURCES / "manifest.json").write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n")
    # The site only needs what it cites: a short bibliographic record per source.
    cited = json.loads((ROOT / "scripts/data/cited.json").read_text())
    missing = [c for c in cited if c not in records] + [s for _, _, s, _ in MEASUREMENTS.values() if s not in cited]
    assert not missing, f"citation list out of step: {missing}"
    (site / "sources.json").write_text(json.dumps({i: bibliographic(records[i]) for i in cited}, indent="\t", ensure_ascii=False) + "\n")
    for k, v in facts["derived"].items():
        print(f"{k:28} {v}")
    for row in milestones:
        print(f"{row['id']:12} {row['drives']:>13,} drives  {float(row['height']):>14,.2f} m")


if __name__ == "__main__":
    main()
