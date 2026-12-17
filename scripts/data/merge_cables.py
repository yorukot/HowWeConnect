"""Brings the regional cable records together: one record per cable, one point per landing place.

The same cable in two files becomes one record that has the landings of both and the better
evidence for each. Landings of the same place coincide afterwards. Whatever these rules cannot
decide is written down, with the reason, in data/raw/cables/merge.json.

Reads   data/raw/cables/<region>.json, merge.json
Writes  data/processed/cables-merged.json (the records), cable-merge.json (what was decided)
Run:    .venv/bin/python scripts/data/merge_cables.py, or as the first step of build_cables.py
"""

import json
import math
import re
import unicodedata

import numpy as np

from check_landings import ROOT, coast, unit

RAW = ROOT / "data/raw/cables"
OUT = ROOT / "data/processed"
REGIONS = (
    "americas",
    "europe",
    "europe-east",
    "africa-atlantic",
    "africa-south-asia",
    "east-asia-pacific",
    "indonesia-philippines",
    "gaps",
    "charted",
)
# Two records of one cable may place the same landing this far apart.
SAME_LANDING_KM = 12
# Points of one place are joined: surveyed ones only when they are next to each other, points
# that merely stand for a town from farther away.
SAME_BEACH_KM, SAME_TOWN_KM, SAME_SPOT_KM = 1.0, 10.0, 0.25
IDS = RAW / "ids.json"
PRECISION = {"station": 0, "beach": 1, "town": 2}
CONFIDENCE = {"high": 0, "medium": 1, "low": 2}
KIND = {"operator": 0, "regulator": 0, "press": 1, "encyclopedia": 2, "map": 3}

GENERIC = {"cable", "cables", "system", "submarine", "subsea", "undersea", "fibre", "fiber", "optic", "telecom", "the", "network"}


LETTERS = str.maketrans({"ø": "o", "Ø": "O", "ı": "i", "æ": "ae", "Æ": "Ae", "œ": "oe", "ł": "l", "Ł": "L", "đ": "d", "Đ": "D", "ð": "d", "þ": "th", "Þ": "Th", "ß": "ss"})


def slug(name):
    """Letters and digits without case and accents, everything else as a hyphen."""
    s = unicodedata.normalize("NFKD", name.translate(LETTERS))
    s = "".join(c for c in s if not unicodedata.combining(c)).lower()
    return re.sub(r"[^a-z0-9]+", "-", re.sub(r"['’ʻ]", "", s)).strip("-")


def words(name):
    """A name reduced to what identifies it: also without generic words such as "cable"."""
    return " ".join(w for w in slug(name).split("-") if w not in GENERIC)


def names(r):
    """Everything a cable is called. A name of digits or two letters identifies nothing."""
    bare = re.sub(r"\(.*?\)", "", r["name"])
    out = {words(n) for n in (r["name"], bare, *re.findall(r"\((.*?)\)", r["name"]), *bare.split(" / "), *r.get("aliases", []))}
    return {n for n in out if len(n) > 2 and re.search("[a-z]", n)}


def km(p, q):
    a, b = math.radians(p["lat"]), math.radians(q["lat"])
    h = math.sin((b - a) / 2) ** 2 + math.cos(a) * math.cos(b) * math.sin(math.radians(q["lon"] - p["lon"]) / 2) ** 2
    return 2 * 6371 * math.asin(min(1, math.sqrt(h)))


def evidence(r):
    """Sorts the better documented record first."""
    return (CONFIDENCE[r["confidence"]], KIND.get(r["sourceKind"], 3), r["readyForService"] == "unknown", -len(r["landings"]))


def year(r):
    return str(r["readyForService"])[:4]


# ── The same cable ───────────────────────────────────────────────────────────


def within(a, b):
    """Whether every landing of `a` is also one of `b`."""
    return all(min(km(p, q) for q in b["landings"]) < SAME_LANDING_KM for p in a["landings"])


def groups(records, table, report):
    """Indices of the records that describe one cable."""
    by_name = {}
    for i, r in enumerate(records):
        by_name.setdefault(r["name"], []).append(i)
    parent = list(range(len(records)))

    def root(i):
        while parent[i] != i:
            i = parent[i]
        return i

    def listed(kind, a, b):
        return any({a["name"], b["name"]} <= set(e["names"]) for e in table.get(kind, []))

    known = [names(r) for r in records]
    for i, a in enumerate(records):
        for j in range(i + 1, len(records)):
            b = records[j]
            if listed("different", a, b):
                continue
            by_hand = listed("same", a, b)
            shared = known[i] & known[j]
            if not (by_hand or shared or a["region"] != b["region"]):
                continue
            together = any(km(p, q) < SAME_LANDING_KM for p in a["landings"] for q in b["landings"])
            pair = [f"{r['name']} ({r['region']})" for r in (a, b)]
            # One author who uses a name twice means two cables.
            if by_hand or (shared and together and a["region"] != b["region"]):
                parent[root(j)] = root(i)
                report["merged"].append({"records": pair, "because": "merge.json" if by_hand else f"both called {min(shared)}, and a landing in common"})
            elif shared:
                report["sameNameElsewhere"].append({"records": pair, "name": min(shared)})
            elif len(a["landings"]) == len(b["landings"]) and within(a, b) and within(b, a):
                report["sameLandings"].append({"records": pair})
    for e in table.get("same", []):
        for n in e["names"]:
            if n not in by_name:
                report["unused"].append(f"same: {n}")
    out = {}
    for i in range(len(records)):
        out.setdefault(root(i), []).append(i)
    return out.values()


def union(records, report):
    """One record with all landings. The best documented one leads; the others add to it."""
    records = sorted(records, key=evidence)
    first = records[0]
    r = {**first, "landings": [dict(p) for p in first["landings"]], "trunk": list(first.get("trunk", [])),
         "links": [list(p) for p in first.get("links", [])], "branches": [dict(b) for b in first.get("branches", [])]}
    r["aliases"] = list(first.get("aliases", []))
    r["regions"] = [first["region"]]
    for other in records[1:]:
        r["regions"].append(other["region"])
        r["aliases"] += [a for a in (other["name"], *other.get("aliases", [])) if a not in r["aliases"] and a != r["name"]]
        r.setdefault("otherSources", []).append(other["sourceUrl"])
        if r["readyForService"] == "unknown" or (year(r) == year(other) and len(str(other["readyForService"])) > len(str(r["readyForService"]))):
            r["readyForService"] = other["readyForService"]
        elif other["readyForService"] != "unknown" and year(r) != year(other):
            report["yearsDiffer"].append({"cable": r["name"], "kept": r["readyForService"], "other": other["readyForService"]})
        r["lengthKm"] = r.get("lengthKm") or other.get("lengthKm")
        place, added = {}, []
        for i, p in enumerate(other["landings"]):
            near = [(km(p, q), j) for j, q in enumerate(r["landings"]) if j not in place.values()]
            d, j = min(near, default=(math.inf, -1))
            if d < SAME_LANDING_KM:
                q = r["landings"][j]
                if PRECISION.get(p["precision"], 2) < PRECISION.get(q["precision"], 2):
                    r["landings"][j] = {**p, "place": q["place"]}
                place[i] = j
            else:
                r["landings"].append(dict(p))
                place[i] = len(r["landings"]) - 1
                added.append(i)
        pairs = {frozenset(p) for p in [*zip(r["trunk"], r["trunk"][1:]), *map(tuple, r["links"])]}
        theirs = [*zip(other.get("trunk", []), other.get("trunk", [])[1:]), *map(tuple, other.get("links", []))]
        for a, b in theirs:
            if (a in added or b in added) and frozenset((place[a], place[b])) not in pairs:
                r["links"].append([place[a], place[b]])
        for b in other.get("branches", []):
            if b["landing"] not in added:
                continue
            ends = [place[k] for k in b["between"]]
            if frozenset(ends) in pairs:
                r["branches"].append({"landing": place[b["landing"]], "between": ends})
            else:
                p = r["landings"][place[b["landing"]]]
                r["links"].append([min(ends, key=lambda k: km(p, r["landings"][k])), place[b["landing"]]])
        if added:
            report["landingsAdded"].append({"cable": r["name"], "from": other["region"], "places": [other["landings"][i]["place"] for i in added]})
    return r


# ── The same place ───────────────────────────────────────────────────────────


def place_key(place):
    """Town and country: "Tuas (station), Singapore" and "Tuas, Singapore" are one place."""
    parts = re.sub(r"\(.*?\)", "", place).split(",")
    return words(parts[0]), words(parts[-1])


def join_places(records, table, report):
    """Moves landings of one place to one point: the best located, then the most used one."""
    from scipy.spatial import cKDTree

    spots, users = {}, {}
    for n, r in enumerate(records):
        for p in r["landings"]:
            key = (round(p["lat"], 5), round(p["lon"], 5), place_key(p["place"]))
            spots.setdefault(key, []).append(p)
            users.setdefault(key, set()).add(n)
    chord, _ = cKDTree(coast()).query(np.array([unit(lat, lon) for lat, lon, _ in spots]))
    shore = dict(zip(spots, 6371 * 2 * np.arcsin(np.clip(chord / 2, 0, 1))))

    def rank(key):
        best = min(PRECISION.get(p["precision"], 2) for p in spots[key])
        return (best, shore[key] > 1.5, -len(spots[key]), shore[key])

    apart = [set(e["places"]) for e in table.get("apart", [])]
    together = [set(e["places"]) for e in table.get("samePoint", [])]
    chosen = []
    preferred = {e["use"] for e in table.get("samePoint", []) if "use" in e}
    for key in sorted(spots, key=lambda k: (not preferred & {p["place"] for p in spots[k]}, *rank(k), k)):
        here = {"lat": key[0], "lon": key[1]}
        town = rank(key)[0] == PRECISION["town"]
        mine = {p["place"] for p in spots[key]}
        target = None
        for other in chosen:
            d = km(here, {"lat": other[0], "lon": other[1]})
            theirs = {p["place"] for p in spots[other]}
            # Two landings of one cable are two places, however close they are.
            if d > 60 or any(mine & s and theirs & s for s in apart) or (d > 0.05 and users[key] & users[other]):
                continue
            joined = any(mine & s and theirs & s for s in together)
            limit = SAME_SPOT_KM if key[2] != other[2] else SAME_TOWN_KM if town else SAME_BEACH_KM
            if (joined or d <= limit) and (target is None or d < target[0]):
                target = (d, other)
        if target is None:
            chosen.append(key)
            continue
        d, other = target
        users[other] |= users[key]
        model = min(spots[other], key=lambda p: PRECISION.get(p["precision"], 2))
        if d > 0.5:
            report["pointsJoined"].append({"place": spots[key][0]["place"], "from": [key[0], key[1]], "to": [other[0], other[1]], "km": round(d, 1),
                                           "cables": len(spots[key])})
        # Its own precision stays: where another cable lands is known, but not that this one does too.
        for p in spots[key]:
            p.update(lat=model["lat"], lon=model["lon"], coordinateSource=model["coordinateSource"])


def tidy(r):
    """After places were joined a cable may reach the same point twice; it keeps one landing there."""
    first, index = {}, []
    for i, p in enumerate(r["landings"]):
        index.append(first.setdefault((p["lat"], p["lon"]), i))
    kept = sorted(set(index))
    new = {old: n for n, old in enumerate(kept)}
    at = [new[index[i]] for i in range(len(index))]
    r["landings"] = [r["landings"][i] for i in kept]
    trunk = [at[i] for i in r.get("trunk", [])]
    r["trunk"] = [k for i, k in enumerate(trunk) if i == 0 or trunk[i - 1] != k]
    pairs, links = {frozenset(p) for p in zip(r["trunk"], r["trunk"][1:])}, []
    for a, b in ((at[a], at[b]) for a, b in r.get("links", [])):
        if a != b:
            links.append([a, b])
            pairs.add(frozenset((a, b)))
    r["links"] = links
    branches = []
    for b in r.get("branches", []):
        landing, between = at[b["landing"]], [at[k] for k in b["between"]]
        if landing in between:
            continue
        if frozenset(between) in pairs:
            branches.append({**b, "landing": landing, "between": between})
        else:
            r["links"].append([between[0], landing])
    r["branches"] = branches
    if len(r["trunk"]) == 1:
        r["trunk"] = []
    return r


# ── All of it ────────────────────────────────────────────────────────────────


def without(r, place):
    """Takes a branch landing out of a record. Landings on the trunk or a link are not touched."""
    at = next((i for i, p in enumerate(r["landings"]) if p["place"] == place), None)
    held = {*r.get("trunk", []), *(i for l in r.get("links", []) for i in l), *(i for b in r.get("branches", []) for i in b["between"])}
    if at is None or at in held:
        return False
    move = lambda i: i - (i > at)
    r["landings"] = [p for i, p in enumerate(r["landings"]) if i != at]
    r["trunk"] = [move(i) for i in r.get("trunk", [])]
    r["links"] = [[move(i) for i in l] for l in r.get("links", [])]
    r["branches"] = [{"landing": move(b["landing"]), "between": [move(i) for i in b["between"]]} for b in r.get("branches", []) if b["landing"] != at]
    return True


def correct(records, table, report):
    """Reviewed corrections to single records, which belong to the authors of the regional files."""
    out = []
    dropped = {e["name"]: e for e in table.get("drop", [])}
    used = set()
    for r in records:
        if r["name"] in dropped:
            used.add(r["name"])
            report["dropped"].append({"cable": r["name"], "region": r["region"], "why": dropped[r["name"]]["why"]})
            continue
        for e in table.get("correct", []):
            if e["name"] != r["name"] or e.get("region", r["region"]) != r["region"]:
                continue
            used.add(e["name"])
            for key, value in e.get("set", {}).items():
                r[key] = value
            for place, change in e.get("landings", {}).items():
                hits = [p for p in r["landings"] if p["place"] == place]
                if not hits:
                    report["unused"].append(f"correct: {r['name']} has no {place}")
                for p in hits:
                    p.update(change)
            for key in ("sections", "notDrawn"):
                if key in e:
                    r[key] = e[key]
            for place in e.get("remove", []):
                if not without(r, place):
                    report["unused"].append(f"correct: {r['name']} has no {place}, or it ends there")
            for new in e.get("add", []):
                if any(p["place"] == new["place"] for p in r["landings"]):
                    report["unused"].append(f"correct: {r['name']} has {new['place']} by now")
                    continue
                at = {p["place"]: i for i, p in enumerate(r["landings"])}
                r["landings"].append({k: v for k, v in new.items() if k != "between"})
                r.setdefault("branches", []).append({"landing": len(r["landings"]) - 1, "between": [at[x] for x in new["between"]]})
            report["corrected"].append({"cable": r["name"], "region": r["region"], "why": e["why"]})
        out.append(r)
    for e in [*table.get("drop", []), *table.get("correct", [])]:
        if e["name"] not in used:
            report["unused"].append(f"drop or correct: {e['name']}")
    return out


def merged(regions=REGIONS):
    """All cables, in no particular order, and a report of what was decided."""
    path = RAW / "merge.json"
    table = json.loads(path.read_text()) if path.exists() else {}
    report = {k: [] for k in ("missingFiles", "records", "dropped", "corrected", "merged", "landingsAdded", "yearsDiffer", "pointsJoined",
                              "sameNameElsewhere", "sameLandings", "notInService", "gone", "unused")}
    records = []
    for region in regions:
        file = RAW / f"{region}.json"
        if not file.exists():
            report["missingFiles"].append(file.name)
            continue
        found = json.loads(file.read_text())
        report["records"].append({"region": region, "cables": len(found), "landings": sum(len(r["landings"]) for r in found)})
        for r in found:
            # A section of another cable that is not in service has a record of its own.
            if r["status"] != "in service" and not r.get("partOf"):
                report["notInService"].append({"cable": r["name"], "region": region, "status": r["status"]})
                continue
            for p in r["landings"]:
                town, comma, country = p["place"].rpartition(", ")
                p["place"] = town + comma + table.get("countries", {}).get(country, country)
            records.append({**r, "region": region, "readyForService": str(r["readyForService"])})
    records = correct(records, table, report)
    cables = [union([records[i] for i in g], report) for g in groups(records, table, report)]
    join_places(cables, table, report)
    # A cable keeps the id it was given first; ids.json holds them, in the order of the data.
    given = {}
    for e in json.loads(IDS.read_text()) if IDS.exists() else []:
        given.setdefault((e["name"], e["region"]), []).append(e["id"])
    ids = {}
    taken = {i for same in given.values() for i in same}
    for r in cables:
        tidy(r)
        r.pop("region", None)
        kept = next((given[k] for n in (r["name"], *r["aliases"]) for g in r["regions"] if given.get(k := (n, g))), None)
        if kept:
            r["id"] = kept.pop(0)
            continue
        bare = slug(re.sub(r"\(.*?\)", "", r["name"])) or slug(r["name"])
        ids.setdefault(bare, []).append(r)
    report["gone"] = [i for same in given.values() for i in same]
    for bare, same in sorted(ids.items()):
        for r in sorted(same, key=lambda r: (r["name"], r["landings"][0]["place"], r["landings"][-1]["place"])):
            base = bare if len(same) == 1 else slug(r["name"])
            n = 1
            while (r_id := base if n == 1 else f"{base}-{n}") in taken:
                n += 1
            r["id"] = r_id
            taken.add(r_id)
    OUT.mkdir(exist_ok=True)
    (OUT / "cables-merged.json").write_text(json.dumps(cables, ensure_ascii=False, indent=1) + "\n")
    (OUT / "cable-merge.json").write_text(json.dumps(report, ensure_ascii=False, indent=1) + "\n")
    points = {(p["lat"], p["lon"]) for r in cables for p in r["landings"]}
    print(f"{len(cables)} cables from {len(records)} records, {len(points)} landing points"
          + (f"; no {', '.join(report['missingFiles'])} yet" if report["missingFiles"] else ""))
    for key in ("sameLandings", "gone", "unused"):
        for e in report[key]:
            print(f"  to review, {key}: {e if isinstance(e, str) else ' = '.join(e['records'])}")
    return cables


if __name__ == "__main__":
    merged()
