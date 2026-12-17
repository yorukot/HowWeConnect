"""Scene 05 of Part 08, "4,294,967,296": the files that the page draws and the numbers it says.

Reads   data/processed/part-08/addresses/  ipv4-summary.json, ipv4-slash8.json, ipv4-countries.csv,
                                           ipv4-holders.json, ipv4-grid16.json, ipv6-scale.json,
                                           ipv6-delegated.json, ipv6-adoption.csv, ipv6-adoption-history.json
        data/sources/part08-addresses.json (every source id used below must be on record)
        .work/part-08/addresses/processed/ipv4-ranges.csv  (the merged table of prepare_ipv4.py; NOT shipped)
        .work/part-08/addresses/download/arin-extended/delegated-arin-extended-latest  (holder records of
                                           Amazon and the US Department of Defense, by their opaque-id)
Writes  static/data/divide/addresses/ipv4-map.bin   one cell per /16, gzip of the format below
        static/data/divide/atlas/ipv6.json          the IPv6 capable share per economy, for the atlas
        src/lib/data/divide-addresses.json          every number the scene says, each with its source ids

Nothing row-level leaves this script. The RIPE NCC allows its data only unmodified, so the page gets sums:
per /16 cell (65,536 of them), per category, per registry, per country, and the blocks of the holders that
were checked one by one (Apple's 17.0.0.0/8). A cell is 1/65,536 of the map; inside a cell the page only
knows how many addresses of a kind there are, not where they lie.

File "HWA4": the 4 bytes, uint32 little-endian length of the header, the header (JSON, padded with spaces to
4 bytes), then the planes that the header lists, each with one value for every /16 in address order (cell i
holds the addresses i * 65,536 to i * 65,536 + 65,535). A plane "u8" has one byte per cell, "u32" four
(little-endian). The whole is compressed with gzip (level 9, no time stamp), so the same input gives the
same bytes.

Run:   .venv/bin/python -I scripts/part-08/build_addresses.py
No network access.
"""

import csv
import gzip
import io
import ipaddress
import json
import math
import struct
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "data/processed/part-08/addresses"
SOURCES = ROOT / "data/sources/part08-addresses.json"
RANGES = ROOT / ".work/part-08/addresses/processed/ipv4-ranges.csv"
ARIN = ROOT / ".work/part-08/addresses/download/arin-extended/delegated-arin-extended-latest"
STATIC = ROOT / "static/data/divide/addresses"
ATLAS = ROOT / "static/data/divide/atlas"
SITE = ROOT / "src/lib/data/divide-addresses.json"

CELLS = 65536
TOTAL = 2**32
RIRS = ["arin", "ripencc", "apnic", "lacnic", "afrinic"]
RIR_NAMES = {"ARIN": "arin", "RIPE NCC": "ripencc", "APNIC": "apnic", "LACNIC": "lacnic", "AFRINIC": "afrinic"}
# The four economies whose registrations together the scene sets beside Apple's one block.
FOUR = ["PK", "NG", "BD", "ET"]

# Where each number comes from (ids of data/sources/part08-addresses.json).
RIR_FILES = [f"{r}-delegated-extended-2026-12-16" for r in RIRS]
PARTITION = "hwc-ipv4-partition-2026-12-16"
S = {
    "iana": "iana-ipv4-address-space",
    "special": "iana-ipv4-special-registry",
    "partition": PARTITION,
    "rdap": "rir-rdap-2026-12-17",
    "transfers": "rir-transfer-logs-2026-12-17",
    "ipv6": "hwc-ipv6-scale",
    "ipv6Space": "iana-ipv6-address-space",
    "apnic": "apnic-labs-ipv6-2026-11-15",
    "apnicLater": "apnic-labs-ipv6-2026-12-15",
    "method": "apnic-ipv6-method-2025",
    "series": "apnic-labs-ipv6-series",
    "population": "un-wpp-2024-countries",
    "huston": "huston-ip-addresses-2025",
}


# The milestones of running out, each as its organisation announced it (SPEC 12.6): the value of the source
# record whose quantity begins so.
EXHAUSTION = [
    ("iana", "iana", "nro-2011-ipv4-free-pool-depleted", "IANA free pool depleted"),
    ("apnic", "apnic", "apnic-2011-final-8", "APNIC reaches its final /8"),
    ("ripencc-last", "ripencc", "ripencc-2012-last-8", "RIPE NCC starts allocating"),
    ("lacnic-last", "lacnic", "lacnic-2014-last-10", "LACNIC reaches its last /10"),
    ("arin", "arin", "arin-2015-free-pool-zero", "ARIN issues the final"),
    ("afrinic-1", "afrinic", "afrinic-ipv4-exhaustion-page", "Exhaustion phase 1"),
    ("ripencc-out", "ripencc", "ripencc-2019-run-out", "RIPE NCC makes its final"),
    ("afrinic-2", "afrinic", "afrinic-ipv4-exhaustion-page", "Exhaustion phase 2"),
    ("lacnic-out", "lacnic", "lacnic-2020-last-block", "Last available block"),
]
RECORDS = {r["id"]: r for r in json.loads(SOURCES.read_text(encoding="utf-8"))}


def dated(sid, starts):
    (found,) = [x for x in RECORDS[sid]["values"] if x["quantity"].startswith(starts)]
    assert found["unit"] == "date", (sid, starts)
    return found["value"]


def load(name):
    return json.loads((DATA / name).read_text(encoding="utf-8"))


def rows(path):
    with open(path, newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f))


def ip(text):
    return int(ipaddress.IPv4Address(text))


def cells_of(start, size):
    """(cell, addresses in it) for every /16 that the range touches."""
    end = start + size
    first, last = start >> 16, (end - 1) >> 16
    for cell in range(first, last + 1):
        lo, hi = max(start, cell << 16), min(end, (cell + 1) << 16)
        yield cell, hi - lo


def d2xy(side, d):
    x = y = 0
    s = 1
    t = d
    while s < side:
        rx = 1 & (t >> 1)
        ry = 1 & (t ^ rx)
        if ry == 0:
            if rx == 1:
                x, y = s - 1 - x, s - 1 - y
            x, y = y, x
        x += s * rx
        y += s * ry
        t >>= 2
        s <<= 1
    return x, y


def share8(counts):
    """A share of a cell in 1/255; anything above nothing is at least 1, so that it stays visible."""
    q = np.ceil(counts.astype(np.float64) * 255 / CELLS).astype(np.int64)
    return np.clip(q, 0, 255).astype(np.uint8)


def main():
    records = RECORDS
    for sid in [*RIR_FILES, *S.values()]:
        if sid != S["population"]:
            assert sid in records, f"source {sid} is not on record"

    summary = load("ipv4-summary.json")
    slash8 = load("ipv4-slash8.json")["slash8"]
    holders = load("ipv4-holders.json")
    grid = load("ipv4-grid16.json")
    countries = {r["country"]: r for r in rows(DATA / "ipv4-countries.csv")}
    categories = list(summary["categories"])
    groups = {c: v["group"] for c, v in summary["categories"].items()}
    country_codes = [""] + sorted(c for c in countries)
    assert len(country_codes) <= 256

    # ---- every range of the merged table into its /16 cells --------------------------------------------
    cat = np.zeros((CELLS, len(categories)), np.int64)
    rir = np.zeros((CELLS, len(RIRS)), np.int64)
    cty = np.zeros((CELLS, len(country_codes)), np.int64)
    registered = np.zeros(CELLS, np.int64)
    free = np.zeros(CELLS, np.int64)
    marks = {code: np.zeros(CELLS, np.int64) for code in ["VN", "US", "GB", *FOUR]}
    position = 0
    with open(RANGES, newline="", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            start, size = int(row["start"]), int(row["size"])
            assert start == position, "the table must cover every address once, in order"
            position += size
            c = categories.index(row["category"])
            r = RIRS.index(row["registry"]) if row["registry"] in RIRS else -1
            is_registered = row["category"] == "registered"
            k = country_codes.index(row["country"]) if is_registered and row["country"] else 0
            for cell, n in cells_of(start, size):
                cat[cell, c] += n
                if r >= 0:
                    rir[cell, r] += n
                if is_registered:
                    registered[cell] += n
                    cty[cell, k] += n
                    if row["country"] in marks:
                        marks[row["country"]][cell] += n
                if row["category"] == "rir-available":
                    free[cell] += n
    assert position == TOTAL
    assert cat.sum() == TOTAL and (cat.sum(axis=1) == CELLS).all()
    for i, name in enumerate(categories):
        assert cat[:, i].sum() == summary["categories"][name]["addresses"], name
    assert registered.sum() == summary["registered"]
    for code, plane in marks.items():
        assert plane.sum() == int(countries[code]["registered"]), code
    assert free.sum() == summary["categories"]["rir-available"]["addresses"]

    # The main category of a cell is the one with most addresses; on a tie the first in the list.
    main_cat = cat.argmax(axis=1).astype(np.uint8)
    # Cross-check with the grid of the research, which chose the same way.
    theirs = [grid["dictionaries"]["category"][i] for i in grid["category"]]
    differ = sum(1 for i in range(CELLS) if categories[main_cat[i]] != theirs[i])
    assert differ < 64, f"{differ} cells differ from ipv4-grid16.json"
    main_rir = np.where(rir.sum(axis=1) > 0, rir.argmax(axis=1) + 1, 0).astype(np.uint8)
    main_cty = np.where(registered > 0, cty.argmax(axis=1), 0).astype(np.uint8)

    # ---- holder records of Amazon and the DoD (ARIN), by opaque-id -------------------------------------------
    organisations = {o["organisation"]: o for o in holders["organisations"]}
    wanted = {}
    for name, key in [("Amazon", "amazon"), ("US Department of Defense", "dod")]:
        for h in organisations[name]["holderRecords"]:
            assert h["registry"] == "arin"
            wanted[h["opaqueId"]] = key
    held = {"amazon": np.zeros(CELLS, np.int64), "dod": np.zeros(CELLS, np.int64)}
    for line in ARIN.read_text(encoding="utf-8").splitlines():
        p = line.split("|")
        if len(p) < 8 or p[2] != "ipv4" or p[6] not in ("allocated", "assigned"):
            continue
        key = wanted.get(p[7])
        if key:
            for cell, n in cells_of(ip(p[3]), int(p[4])):
                held[key][cell] += n
    assert held["amazon"].sum() == organisations["Amazon"]["registered"]
    assert held["dod"].sum() == organisations["US Department of Defense"]["registered"]
    # Both lie wholly within registered space.
    assert (held["amazon"] + held["dod"] <= registered).all()


    # Where the name of a set stands: the /8 that holds most of it (for registries, of what they registered).
    def densest(plane):
        return int(np.asarray(plane, np.int64).reshape(256, 256).sum(axis=1).argmax())

    reg_by_rir = {r: np.where(main_rir == i + 1, registered, 0) for i, r in enumerate(RIRS)}
    anchors = {
        **{r: densest(reg_by_rir[r]) for r in RIRS},
        "us": densest(marks["US"]),
        "vn": densest(marks["VN"]),
        "four": densest(sum(marks[c] for c in FOUR)),
        "gb": densest(marks["GB"]),
        "amazon": densest(held["amazon"]),
        "dod": densest(held["dod"]),
        "free": densest(free),
    }
    # The name of the Department of Defense stands on one of its whole blocks /8, the one farthest from the
    # place of the name of the United States, so that both names find room on a phone.
    dod8 = np.asarray(held["dod"], np.int64).reshape(256, 256).sum(axis=1)
    us_at = d2xy(16, anchors["us"])
    anchors["dod"] = max((n for n in range(256) if dod8[n] == 2**24),
                         key=lambda n: (sum((a - b) ** 2 for a, b in zip(d2xy(16, n), us_at)), -n))

    # ---- the /8 table of IANA, for the history (dates of IANA, not of the RIR records) ----------------------
    kinds = []
    for r in slash8:
        if r["status"] == "RESERVED":
            kind = "reserved"
        elif r["status"] == "LEGACY":
            kind = "legacy"
        else:
            kind = RIR_NAMES[r["designation"]]
        year, month = (int(x) for x in r["date"].split("-"))
        kinds.append({"n": r["slash8"], "date": r["date"], "kind": kind, "month": (year - 1980) * 12 + month - 1})
    assert [k["n"] for k in kinds] == list(range(256))
    given = [k for k in kinds if k["kind"] != "reserved"]
    # A registry is named on the /8 that it holds most of among those that IANA gave to it, so that the name
    # fits both the history and the picture of today.
    for r in RIRS:
        per8 = np.asarray(reg_by_rir[r], np.int64).reshape(256, 256).sum(axis=1)
        own = np.array([k["kind"] == r for k in kinds])
        anchors[r] = int(np.where(own, per8, -1).argmax())
        assert kinds[anchors[r]]["kind"] == r and per8[anchors[r]] > 0, r

    # ---- the file of the map ---------------------------------------------------------------------------
    planes = [
        ("category", "u8", main_cat, "index into categories: the category with most addresses in the cell"),
        ("registry", "u8", main_rir, "0 none, else 1 + index into registries: the registry of most addresses"),
        ("country", "u8", main_cty, "index into countries ('' none): country of registration of most registered addresses"),
        ("registered", "u32", registered, "registered addresses in the cell, exact"),
        ("free", "u8", share8(free), "share of the cell still free at an RIR, in 1/255 (rounded up)"),
        ("vn", "u8", share8(marks["VN"]), "share registered to Viet Nam, 1/255 rounded up"),
        ("four", "u8", share8(sum(marks[c] for c in FOUR)), "share registered to Pakistan, Nigeria, Bangladesh, Ethiopia"),
        ("us", "u8", share8(marks["US"]), "share registered to the United States"),
        ("gb", "u8", share8(marks["GB"]), "share registered to the United Kingdom"),
        ("amazon", "u8", share8(held["amazon"]), "share in Amazon's two ARIN holder records"),
        ("dod", "u8", share8(held["dod"]), "share in the ARIN holder record of the US Department of Defense"),
    ]
    header = {
        "format": "HWA4",
        "cells": CELLS,
        "date": "2026-12-16",
        "categories": categories,
        "groups": [groups[c] for c in categories],
        "registries": RIRS,
        "countries": country_codes,
        "planes": [{"id": i, "type": t, "meaning": m} for i, t, _, m in planes],
        "slash8": {
            "kind": [k["kind"] for k in kinds],
            "month": [k["month"] for k in kinds],
            "monthZero": "1980-01",
        },
        "sums": {
            "categories": {c: int(cat[:, i].sum()) for i, c in enumerate(categories)},
            "registered": int(registered.sum()),
        },
        "sources": [S["iana"], S["special"], *RIR_FILES, PARTITION, S["rdap"]],
    }
    text = json.dumps(header, separators=(",", ":"), ensure_ascii=False).encode()
    text += b" " * (-len(text) % 4)
    body = io.BytesIO()
    body.write(b"HWA4")
    body.write(struct.pack("<I", len(text)))
    body.write(text)
    for _, kind, values, _ in planes:
        body.write(values.astype("<u4" if kind == "u32" else np.uint8).tobytes())
    raw = body.getvalue()
    STATIC.mkdir(parents=True, exist_ok=True)
    packed = io.BytesIO()
    with gzip.GzipFile(fileobj=packed, mode="wb", compresslevel=9, mtime=0, filename="") as g:
        g.write(raw)
    (STATIC / "ipv4-map.bin").write_bytes(packed.getvalue())

    # ---- IPv6 adoption for the atlas ----------------------------------------------------------------------
    history = load("ipv6-adoption-history.json")
    economies = rows(DATA / "ipv6-adoption.csv")
    window = history["worldTableValue"]["period"]
    for e in economies:
        assert e["period_start"] == window["start"] and e["period_end"] == window["end"], e["cc"]
    low = sorted(e["cc"] for e in economies if e["low_sample"] == "1")
    assert len(low) == 18, low
    russia = next(e for e in economies if e["cc"] == "RU")
    uncertain = {*low, "RU"}
    # The atlas of Part 08 colours regions by their key in regions.json (ISO 3166-1 alpha-3, or Natural
    # Earth's own code); APNIC names economies by alpha-2. Every region is listed: one with no value of
    # APNIC has no data, one of the 18 with too few samples, and Russia, has "few".
    regions = json.loads((ATLAS / "regions.json").read_text(encoding="utf-8"))["regions"]
    by3 = {e["iso3"]: e for e in economies}
    by2 = {e["cc"]: e for e in economies}
    values, states, matched = {}, {}, set()
    for region in regions:
        e = by3.get(region["key"]) or (by2.get(region["iso2"]) if region["iso2"] else None)
        if e is None or e["ipv6_capable_pct"] == "":
            values[region["key"]], states[region["key"]] = None, "none"
            continue
        matched.add(e["cc"])
        values[region["key"]] = float(e["ipv6_capable_pct"])
        states[region["key"]] = "few" if e["cc"] in uncertain else "measured"
    unplaced = sorted(e["cc"] for e in economies if e["cc"] not in matched)
    print("economies of APNIC without a region in the atlas:", len(unplaced), " ".join(unplaced))
    assert "TWN" in values and states["RUS"] == "few"
    layer = {
        "id": "ipv6",
        "license": "(C) APNIC Pty/Ltd, re-use with attribution permitted",
        "licenseUrl": "https://data1.labs.apnic.net/ipv6-data-format.html",
        "attribution": "(C) APNIC Pty/Ltd",
        "derivedFrom": [S["apnic"], S["method"], "natural-earth-admin0-50m"],
        "period": f'{window["start"]}/{window["end"]}',
        "periodDates": [window["start"], window["end"]],
        "statistic": "ipv6-capable-share-of-tested-users",
        "unit": "percent",
        "scale": {
            "kind": "linear",
            "stops": [10, 25, 40, 55, 70],
            "colours": {
                "paper": ["#d3dcf5", "#a9bbef", "#7e98e9", "#5176e6", "#2454e6", "#1b318f"],
                "night": ["#2a3566", "#3b4f9c", "#5170d0", "#7a95f4", "#a9bcff", "#dbe3ff"],
            },
            "more": "darker-on-paper",
        },
        "legend": {"title": "atlas.ipv6.title", "unit": "atlas.ipv6.unit", "few": "atlas.ipv6.few", "none": "atlas.none", "note": "atlas.ipv6.note"},
        "minimumTests": 10000,
        "world": history["worldTableValue"]["capable"],
        "values": values,
        "states": states,
    }
    ATLAS.mkdir(parents=True, exist_ok=True)
    (ATLAS / "ipv6.json").write_text(json.dumps(layer, separators=(",", ":"), ensure_ascii=False) + "\n", encoding="utf-8")

    # ---- the numbers of the scene ------------------------------------------------------------------------
    def v(value, *sources, **more):
        return {"value": value, "sources": list(sources), **more}

    def country(code):
        r = countries[code]
        out = {
            "registered": int(r["registered"]),
            "rank": int(r["rank"]),
            "sources": [*RIR_FILES, PARTITION],
        }
        if r["population_2026"]:
            out["population"] = int(r["population_2026"])
            out["sources"].append(S["population"])
        return out

    cats = summary["categories"]
    # Apple's holder record: 17.0.0.0/8 and three /24s, all four records checked in RDAP, all agreeing.
    (apple_holder,) = [h for h in holders["holders"] if h.get("holderName") == "Apple Inc."]
    assert apple_holder["samplesAgree"] and apple_holder["records"] == len(apple_holder["samples"]) == 4
    apple_total = apple_holder["registered"]
    legacy17 = next(x for x in holders["legacySlash8"] if x["prefix"] == "17.0.0.0/8")
    assert legacy17["largestHolders"][0]["opaqueId"] == apple_holder["opaqueId"]
    assert int(cat[17 * 256 : 18 * 256, categories.index("registered")].sum()) == 2**24
    vn = country("VN")
    four = [country(c) for c in FOUR]
    four_registered = sum(c["registered"] for c in four)
    four_people = sum(c["population"] for c in four)
    gb = country("GB")
    amazon = organisations["Amazon"]
    dod = organisations["US Department of Defense"]
    us = country("US")
    ranks = sorted((int(r["registered"]) for r in countries.values()), reverse=True)

    scale = load("ipv6-scale.json")
    prefixes = {p["prefix"]: p for p in scale["prefixes"]}
    delegated = load("ipv6-delegated.json")
    for name, value in [("ipv6Total", 2**128), ("ipv6OverIpv4", 2**96), ("slash64Addresses", 2**64)]:
        assert int(scale["facts"][name]) == value, name

    by = {e["cc"]: e for e in economies}
    examples = ["FR", "IN", "DE", "US", "JP", "TW", "BR", "GB", "CN", "KR", "ID", "NG", "ZA", "ET"]

    site = {
        "checked": "2026-12-17",
        "registriesDate": "2026-12-16",
        "total": v(TOTAL, PARTITION),
        "bits": v(32, S["iana"]),
        "slash8": v(2**24, S["iana"]),
        "cell": v(2**16, PARTITION),
        "order": 16,
        "notPublic": v(summary["notForPublicUnicast"], S["special"], S["iana"]),
        "registered": v(summary["registered"], *RIR_FILES, PARTITION),
        "free": v(cats["rir-available"]["addresses"], *RIR_FILES, PARTITION),
        "categories": {c: v(cats[c]["addresses"], S["special"], S["iana"], PARTITION, group=cats[c]["group"]) for c in categories},
        "groups": {g: v(x["addresses"], S["special"], S["iana"], PARTITION) for g, x in summary["groups"].items()},
        "private": {
            "prefixes": ["10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16"],
            "home": "192.168.0.0/16",
            "shared": "100.64.0.0/10",
            "sources": [S["special"]],
        },
        "registries": {
            r: v(summary["registeredByRegistry"][r], f"{r}-delegated-extended-2026-12-16",
                 available=summary["registryStatus"][r].get("available", 0),
                 reserved=summary["registryStatus"][r].get("reserved", 0))
            for r in RIRS
        },
        "history": {
            "given": len(given),
            "legacy": sum(1 for k in kinds if k["kind"] == "legacy"),
            "toRegistries": {r: sum(1 for k in kinds if k["kind"] == r) for r in RIRS},
            "reserved": sum(1 for k in kinds if k["kind"] == "reserved"),
            "months": sorted(k["month"] for k in given),
            "monthZero": "1980-01",
            "first": min(k["date"] for k in given),
            "last": max(k["date"] for k in given),
            "sources": [S["iana"]],
        },
        "countries": {c: country(c) for c in ["US", "CN", "JP", "GB", "DE", "KR", "IN", "TW", "VN", *FOUR]},
        "countriesWithRegistered": summary["countriesWithRegistered"],
        "anchors": anchors,
        "lastSlash8": {RIR_NAMES[r["designation"]]: r["slash8"] for r in slash8 if r["status"] == "ALLOCATED" and r["date"] == "2011-02"},
        "perPersonWorld": v(round(summary["registeredPerPersonWorld"], 4), *RIR_FILES, S["population"]),
        "usShare": v(round(us["registered"] / summary["registered"], 6), *RIR_FILES, PARTITION),
        "apple": {
            "registered": apple_total,
            "block": "17.0.0.0/8",
            "blockStart": ip("17.0.0.0"),
            "blockSize": 2**24,
            "holder": legacy17["largestHolders"][0]["rdap"]["registrant"]["name"],
            "sources": [S["rdap"], "arin-delegated-extended-2026-12-16", S["iana"]],
        },
        "vietnam": {
            **vn,
            "margin": round((apple_total - vn["registered"]) / vn["registered"], 4),
        },
        "four": {
            "codes": FOUR,
            "registered": four_registered,
            "population": four_people,
            "sources": sorted({s for c in four for s in c["sources"]}),
        },
        "holdersChecked": len(holders["holders"]),
        "amazon": {
            "registered": amazon["registered"],
            "atLeast": True,
            "records": len(amazon["holderRecords"]),
            "countriesWithMore": amazon["countriesWithMoreOrEqual"],
            "sources": [S["rdap"], "arin-delegated-extended-2026-12-16"],
        },
        "dod": {
            "registered": dod["registered"],
            "wholeSlash8": int((np.asarray(held["dod"]).reshape(256, 256).sum(axis=1) == 2**24).sum()),
            "checkedRecords": dod["checkedRecords"],
            "countriesWithMore": dod["countriesWithMoreOrEqual"],
            "sources": [S["rdap"], "arin-delegated-extended-2026-12-16"],
        },
        "uk": gb,
        "us": us,
        "afrinic": v(summary["registeredByRegistry"]["afrinic"], "afrinic-delegated-extended-2026-12-16"),
        "exhaustion": [
            {"id": key, "date": dated(sid, starts), "registry": registry, "sources": [sid]}
            for key, registry, sid, starts in EXHAUSTION
        ],
        "ipv6": {
            "bits": 128,
            "total": scale["facts"]["ipv6Total"],
            "ipv4Spaces": scale["facts"]["ipv6OverIpv4"],
            "slash64": prefixes["/64"]["addresses"],
            "slash64Spaces": prefixes["/64"]["ipv4Spaces"],
            "slash96": prefixes["/96"]["addresses"],
            "steps": [
                {"prefix": p, "addresses": prefixes[p]["addresses"], "ipv4Spaces": prefixes[p]["ipv4Spaces"]}
                for p in ["/96", "/88", "/80", "/64", "/48", "/32", "/0"]
            ],
            "globalUnicast": "2000::/3",
            "registeredShare": delegated["registeredWorldShareOfAllIpv6"],
            "sources": [S["ipv6"], S["ipv6Space"], *RIR_FILES],
        },
        "adoption": {
            "world": history["worldTableValue"]["capable"],
            "worldLater": history["worldTableValueLater"]["capable"],
            "period": window,
            "economies": len(economies),
            "lowSample": len(low),
            "russiaSamples": int(russia["samples"]),
            "examples": {c: float(by[c]["ipv6_capable_pct"]) for c in examples},
            "attribution": "(C) APNIC Pty/Ltd",
            "sources": [S["apnic"], S["method"]],
        },
    }
    # Checks of the comparisons that the scene makes.
    assert site["apple"]["registered"] == 16777984
    assert apple_total > vn["registered"] and site["vietnam"]["margin"] < 0.02
    assert apple_total > four_registered
    assert amazon["registered"] > gb["registered"]
    assert sum(1 for x in ranks if x > dod["registered"]) == 2
    assert sum(1 for x in ranks if x > amazon["registered"]) == 3
    assert sum(site["categories"][c]["value"] for c in categories) == TOTAL
    for entry in site["exhaustion"]:
        for sid in entry["sources"]:
            assert sid in records, sid
    SITE.write_text(json.dumps(site, indent="\t", ensure_ascii=False) + "\n", encoding="utf-8")

    sizes = {
        p.relative_to(ROOT).as_posix(): p.stat().st_size
        for p in [STATIC / "ipv4-map.bin", ATLAS / "ipv6.json", SITE]
    }
    print(json.dumps({"raw": len(raw), "files": sizes, "differentMainCategory": differ}, indent=1))


if __name__ == "__main__":
    main()
