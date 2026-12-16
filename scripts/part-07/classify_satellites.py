"""Gives every active satellite its purposes, its broadband network, its operator and its launch, and counts them.

Input, from fetch_catalog.py:  data/raw/space/catalog/*.xz, and .work/part-07/a/raw/ for the files that may not be
                               kept in the repository (SATCAT, groups)
Output:                        data/processed/space/classes.json.xz  one column per property, one row per satellite
                               data/processed/space/counts.json      populations, purposes, networks, cross-checks

Population: every object in CelesTrak's list of active satellites, which holds those for which public
orbital elements exist. Purposes: the category that GCAT (J. McDowell) gives to the payload. Networks:
the program in GCAT and the name in CelesTrak must agree; where CelesTrak has a group for the network,
the group is compared as well. What a catalogue does not say stays null.

Run:  python3 -I scripts/part-07/classify_satellites.py
"""

import collections
import csv
import hashlib
import io
import json
import lzma
import math
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parents[2]
RAW = ROOT / "data/raw/space/catalog"
WORK = ROOT / ".work/part-07/a/raw"
OUT = ROOT / "data/processed/space"

# GCAT category -> purpose. A payload may have two, so purposes overlap; the first is its main one.
# Broadband is no category of GCAT: it is the part of communications that belongs to NETWORKS.
PURPOSE = {
    "NAV": "navigation",
    "MET": "weather",
    "MET-RO": "weather",
    "IMG": "observation",
    "IMG-R": "observation",
    "EOSCI": "observation",
    "AST": "science",
    "SCI": "science",
    "GEOD": "science",
    "BIO": "science",
    "MGRAV": "science",
    "PLAN": "science",
    "COM": "communications",
}
PURPOSES = ["navigation", "weather", "observation", "science", "communications", "broadband"]

# Geostationary satellites built for Internet access: a selection, by catalogue number, of those that
# the sources named in data/sources/space-catalog.json describe so. Not complete.
GEO_BROADBAND = {
    37258: "KA-SAT",
    37843: "VIASAT-1",
    38551: "ECHOSTAR 17",
    39476: "INMARSAT 5-F1",
    40384: "INMARSAT 5-F2",
    40882: "INMARSAT 5-F3",
    42698: "INMARSAT 5-F4",
    40940: "SKY MUSTER 1",
    41794: "SKY MUSTER 2",
    42740: "VIASAT-2",
    45027: "EUTELSAT KONNECT",
    53765: "EUTELSAT KONNECT VHTS",
    56370: "VIASAT-3 F1",
    66454: "VIASAT-3 F2",
    68893: "VIASAT-3 F3",
}

# id, names in CelesTrak, program in GCAT, group in CelesTrak
NETWORKS = [
    ("starlink", r"STARLINK-\d+( \[DTC\])?", r"Starlink .*", None),
    ("oneweb", r"ONEWEB-\d+", r"OneWeb", "oneweb"),
    ("leo", r"KUIPER-[\w-]+", r"Kuiper", "kuiper"),
    ("qianfan", r"QIANFAN[- ].*", r"Qianfan", "qianfan"),
    ("guowang", r"(HULIANWANG DIGUI|GUOWANG)[- ].*", r"HWD", "hulianwang"),
    ("o3b", r"O3B (FM\d+|PFM|MPOWER F\d+)", r"O3b", None),
    ("rassvet", r"RASSVET-3 \d+", r"Rassvet", None),
    ("geo", None, None, None),
]

RE = 6378.137
MU = 398600.4418


def read(name):
    packed = RAW / f"{name}.xz"
    if packed.exists():
        return lzma.decompress(packed.read_bytes()).decode("utf-8")
    manifest = json.loads((RAW / "manifest.json").read_text())
    entry = next((m for m in manifest.values() if m["file"] == name), None)
    body = next(WORK.glob(f"*/{name}"), None)
    if body is None or hashlib.sha256(body.read_bytes()).hexdigest() != entry["sha256"]:
        raise SystemExit(f"{name} of this snapshot is not here: run fetch_catalog.py --refresh for a new one")
    return body.read_text("utf-8")


def celestrak(name):
    rows = list(csv.DictReader(io.StringIO(read(f"celestrak-{name}.csv"))))
    out = {int(r["NORAD_CAT_ID"]): r for r in rows}
    if len(out) != len(rows):
        raise SystemExit(f"{name}: a catalogue number appears twice")
    return out


def gcat(name):
    lines = read(f"gcat-{name}.tsv").split("\n")
    head = lines[0].lstrip("#").split("\t")
    return [dict(zip(head, (x.strip() for x in line.split("\t")))) for line in lines[1:] if line and line[0] != "#"]


def by_number(rows):
    """Objects of GCAT under their number in the US catalogue. GCAT writes it as S00005."""
    return {int(r["JCAT"][1:]): r for r in rows if r["JCAT"][0] == "S"}


def given(value):
    """None for the signs with which GCAT says that it does not know."""
    return None if value in ("", "-", "?", "*") else value


def categories(payload):
    if payload is None or given(payload["Category"]) is None:
        return None
    return [c.strip("?*") for c in payload["Category"].split("/")]


def altitude(motion):
    """Mean height in km above the equator, from turns per day."""
    n = motion * 2 * math.pi / 86400
    return (MU / n**2) ** (1 / 3) - RE


def quantile(values, q):
    s = sorted(values)
    return s[min(len(s) - 1, int(q * len(s)))]


def main():
    active = celestrak("active")
    satcat = celestrak("satcat")
    payloads = by_number(gcat("payloads")) | by_number(gcat("payloads-100k"))
    current = by_number(gcat("current"))
    operating = gcat("active")
    orgs = {r["Code"]: r for r in gcat("orgs")}
    groups = {g: set(celestrak(f"group-{g}")) for g in ("gnss", "weather", "resource", "science", "oneweb", "kuiper", "qianfan", "hulianwang")}

    unknown = sorted(set(active) - set(satcat))
    if unknown:
        raise SystemExit(f"active but not in SATCAT: {unknown}")

    # Networks: name and program must say the same.
    network = {}
    checks = {}
    for key, name, program, group in NETWORKS:
        if key == "geo":
            for number, start in GEO_BROADBAND.items():
                if not active[number]["OBJECT_NAME"].replace("EUTELSAT KA-SAT", "KA-SAT").startswith(start):
                    raise SystemExit(f"{number} is {active[number]['OBJECT_NAME']}, expected {start}")
                network[number] = key
            continue
        named = {i for i, r in active.items() if re.fullmatch(name, r["OBJECT_NAME"])}
        programmed = {i for i in active if i in payloads and re.fullmatch(program, payloads[i]["Program"])}
        grouped = groups[group] if group else None
        # An object without a name carries its designator instead. That contradicts nothing: GCAT decides.
        nameless = {i for i in programmed if active[i]["OBJECT_NAME"] == active[i]["OBJECT_ID"]}
        members = (named | nameless) & programmed
        checks[key] = {
            "name": len(named),
            "program": len(programmed),
            "group": len(grouped) if group else None,
            "nameless": len(nameless),
            "members": len(members),
            "onlyName": sorted(named - programmed),
            "onlyProgram": sorted(programmed - members),
            "groupDiffers": sorted(grouped ^ members) if group else [],
        }
        for i in members:
            network[i] = key

    columns = collections.defaultdict(list)
    for i, r in active.items():
        s = satcat[i]
        payload = payloads.get(i)
        cats = categories(payload)
        purposes = list(dict.fromkeys(PURPOSE[c] for c in cats or [] if c in PURPOSE))
        main_purpose = PURPOSE.get(cats[0], "other") if cats else None
        if i in network:
            purposes.append("broadband")
            main_purpose = "broadband"
        owner = given(current[i]["Owner"].split("/")[0]) if i in current else None
        org = orgs.get(owner)
        columns["id"].append(i)
        columns["name"].append(r["OBJECT_NAME"])
        columns["designator"].append(r["OBJECT_ID"])
        columns["launch"].append(s["LAUNCH_DATE"] or None)
        columns["network"].append(network.get(i))
        columns["purposes"].append(purposes)
        columns["main"].append(main_purpose)
        columns["category"].append(given(payload["Category"]) if payload else None)
        columns["owner"].append((given(org["EName"]) or given(org["ShortEName"]) or given(org["Name"])) if org else None)
        columns["state"].append(given(current[i]["State"]) if i in current else None)

    # ── Counts ──
    n = len(active)
    star = checks["starlink"]["members"]
    on_orbit = [r for r in satcat.values() if not r["DECAY_DATE"] and r["ORBIT_CENTER"] in ("EA",) or r["ORBIT_TYPE"] == "DOC" and not r["DECAY_DATE"]]
    starlink_on_orbit = sum(r["OBJECT_NAME"].startswith("STARLINK-") for r in on_orbit)
    working = [r for r in satcat.values() if not r["DECAY_DATE"] and r["OPS_STATUS_CODE"] in ("+", "P", "B", "S", "X")]
    full = sum(r["OPS_STATUS_CODE"] == "+" for r in working if int(r["NORAD_CAT_ID"]) in active)
    star_full = sum(satcat[i]["OPS_STATUS_CODE"] == "+" for i, k in network.items() if k == "starlink")
    star_gcat = sum(r["Name"].startswith("Starlink") for r in operating)
    gcat_numbers = set(by_number(operating))
    low = [i for i, r in active.items() if altitude(float(r["MEAN_MOTION"])) < 2000]
    star_low = sum(network.get(i) == "starlink" for i in low)

    def share(part, whole, what, source):
        return {"population": what, "source": source, "starlink": part, "all": whole, "share": round(part / whole, 4)}

    manifest = json.loads((RAW / "manifest.json").read_text())
    counts = {
        "retrieved": manifest["active"]["retrieved"],
        "satcatUpdated": manifest["satcat"]["lastModified"],
        "gcatUpdated": manifest["gcat-active"]["lastModified"],
        "active": n,
        "activeByObjectType": collections.Counter(satcat[i]["OBJECT_TYPE"] for i in active),
        "activeByStatus": collections.Counter(satcat[i]["OPS_STATUS_CODE"] for i in active),
        "sharedElements": n - len({(r["EPOCH"], r["MEAN_MOTION"], r["MEAN_ANOMALY"]) for r in active.values()}),
        "onOrbit": collections.Counter(r["OBJECT_TYPE"] for r in on_orbit),
        "activeWithoutElements": len(working) - n,
        "activeWithoutElementsByReason": collections.Counter(
            r["DATA_STATUS_CODE"] or ("not around the Earth" if r["ORBIT_CENTER"] != "EA" else "other")
            for r in working
            if int(r["NORAD_CAT_ID"]) not in active
        ),
        "main": collections.Counter(m or "unknown" for m in columns["main"]),
        "any": collections.Counter(p for ps in columns["purposes"] for p in ps),
        "severalPurposes": sum(len([p for p in ps if p != "broadband"]) > 1 for ps in columns["purposes"]),
        "shares": [
            share(star, n, "active satellites with public elements", "CelesTrak GP, active"),
            share(star_full, full, "the same, only status + (operational)", "CelesTrak SATCAT"),
            share(star, len(working), "active satellites, also those without public elements and beyond the Earth", "CelesTrak SATCAT"),
            share(star_gcat, len(operating), "operating payloads, secret and distant ones included", "GCAT active"),
            share(star_low, len(low), "active satellites lower than 2,000 km", "CelesTrak GP, active"),
            share(starlink_on_orbit, sum(r["OBJECT_TYPE"] == "PAY" for r in on_orbit), "payloads around the Earth, working or not", "CelesTrak SATCAT"),
            share(starlink_on_orbit, len(on_orbit), "all catalogued objects around the Earth, with rocket stages and debris", "CelesTrak SATCAT"),
        ],
        "secondSource": {
            "gcatActive": len(operating),
            "inBoth": len(gcat_numbers & set(active)),
            "onlyCelestrak": len(set(active) - gcat_numbers),
            "onlyGcat": len(operating) - len(gcat_numbers & set(active)),
        },
        "groups": {
            g: {"size": len(ids), "categories": collections.Counter((payloads[i]["Category"] if i in payloads else "unknown") for i in ids)}
            for g, ids in groups.items()
            if g in ("gnss", "weather", "resource", "science")
        },
        "networks": {},
    }
    for key in dict.fromkeys(network.values()):
        ids = [i for i, k in network.items() if k == key]
        heights = [altitude(float(active[i]["MEAN_MOTION"])) for i in ids]
        tilts = collections.Counter(round(float(active[i]["INCLINATION"])) for i in ids)
        counts["networks"][key] = {
            "count": len(ids),
            "altitudeKm": {"p05": round(quantile(heights, 0.05)), "median": round(quantile(heights, 0.5)), "p95": round(quantile(heights, 0.95))},
            "inclinations": {str(k): v for k, v in tilts.most_common(6)},
            "membership": checks.get(key),
        }

    OUT.mkdir(parents=True, exist_ok=True)
    text = json.dumps(columns, ensure_ascii=False, separators=(",", ":"))
    (OUT / "classes.json.xz").write_bytes(lzma.compress(text.encode(), preset=9))
    (OUT / "counts.json").write_text(json.dumps(counts, ensure_ascii=False, indent="\t") + "\n")
    print(f"{n} active satellites, retrieved {counts['retrieved']}")
    print("main purpose", dict(counts["main"]), "\nany purpose", dict(counts["any"]))
    for s in counts["shares"]:
        print(f"  Starlink {s['starlink']:>6} of {s['all']:>6} = {s['share']:.1%}  {s['population']} ({s['source']})")
    for key, c in counts["networks"].items():
        print(f"  {key:9} {c['count']:>6}  {c['altitudeKm']}  {c['membership']}")


if __name__ == "__main__":
    main()
