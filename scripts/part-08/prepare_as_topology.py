"""Build the AS-level graph of Part 08, Scene 04, from public CAIDA files.

Run from the repository root:

    .venv/bin/python -I scripts/part-08/prepare_as_topology.py            # fetch (cached) and build
    .venv/bin/python -I scripts/part-08/prepare_as_topology.py --offline  # only use the cache

Inputs (each cached in its own folder under .work/part-08/topology/download/):

- CAIDA AS Relationships, serial-2, monthly file: inferred provider-to-customer and peer links.
- CAIDA AS Relationships, serial-1, provider-peer observed customer cones (ppdc-ases) of the same month.
- CAIDA AS Organizations (as2org), the same month: AS name, organisation, country of the organisation.
- Natural Earth 1:10m admin 0 countries (public domain), for one representative point per country.
  The copy that Part 07 fetched is reused if it is there.

Outputs (data/processed/part-08/topology/):

- nodes.csv.gz: one row per AS in the graph, without organisations (AS name, country, counts, anchor).
- google.json: the ASes of Google's organisation, AS15169's neighbours by type, named examples.
  Organisation names only for the companies of `RECOGNISABLE` and those named "Google" (checked by
  hand); registry records also name private persons, and those stay out.
- summary.json: counts, snapshot dates, sources, BFS rings from AS15169.

and, kept out of the repository because they are plain copies of CAIDA's link list and of its
AS-to-organisation mapping (see research/part-08/as-topology.md, licence):

- .work/part-08/topology/processed/edges.csv.gz: one row per link, relationship type, inference.
- .work/part-08/topology/processed/nodes.csv.gz: as above, with organisation id and name.

Optional cross-check (--routeviews): one RouteViews RIB snapshot (CC BY 4.0) is read with a minimal
MRT parser and its AS adjacencies are compared with CAIDA's links. Result:
data/processed/part-08/topology/routeviews-check.json. The 77 MB dump is deleted afterwards unless
--keep is given.

Nothing is probed. Only files are downloaded, each once.
"""

from __future__ import annotations

import argparse
import bz2
import csv
import gzip
import hashlib
import io
import json
import math
import sys
import time
from collections import Counter, defaultdict, deque
from pathlib import Path

import numpy as np
import requests

ROOT = Path(__file__).resolve().parents[2]
WORK = ROOT / ".work" / "part-08" / "topology"
DOWNLOAD = WORK / "download"
OUT = ROOT / "data" / "processed" / "part-08" / "topology"
WORK_OUT = WORK / "processed"
USER_AGENT = "internet-research/1.0"

SNAPSHOT = "20261201"  # latest monthly CAIDA release on 2026-12-17
CAIDA = "https://publicdata.caida.org/datasets"
FILES = {
    "caida-as-rel2": f"{CAIDA}/as-relationships/serial-2/{SNAPSHOT}.as-rel2.txt.bz2",
    "caida-as-rel2-md5": f"{CAIDA}/as-relationships/serial-2/md5.md5",
    "caida-ppdc": f"{CAIDA}/as-relationships/serial-1/{SNAPSHOT}.ppdc-ases.txt.bz2",
    "caida-serial1-md5": f"{CAIDA}/as-relationships/serial-1/md5.md5",
    "caida-as2org": f"{CAIDA}/as-organizations/{SNAPSHOT}.as-org2info.jsonl.gz",
}
NATURAL_EARTH = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_admin_0_countries.geojson"
NATURAL_EARTH_PART07 = ROOT / ".work" / "part-07" / "people" / "borders" / "ne_10m_admin_0_countries.geojson"

GOOGLE = 15169
ROUTEVIEWS_RIB = "https://archive.routeviews.org/route-views2/bgpdata/2026.12/RIBS/rib.20261201.0000.bz2"

# Networks whose names a visitor may know. Only used to pick labels; an AS gets a label only if the
# data puts it where the label is shown (for example among AS15169's neighbours).
RECOGNISABLE = {
    13335: "Cloudflare",
    16509: "Amazon",
    14618: "Amazon",
    8075: "Microsoft",
    32934: "Meta",
    2906: "Netflix",
    20940: "Akamai",
    16625: "Akamai",
    54113: "Fastly",
    714: "Apple",
    6185: "Apple",
    13414: "X (Twitter)",
    3356: "Lumen",
    1299: "Arelion",
    174: "Cogent",
    2914: "NTT",
    6939: "Hurricane Electric",
    3257: "GTT",
    6762: "Telecom Italia Sparkle",
    6453: "Tata Communications",
    7018: "AT&T",
    701: "Verizon",
    3320: "Deutsche Telekom",
    5511: "Orange",
    12956: "Telefonica",
    4637: "Telstra",
    4134: "China Telecom",
    4837: "China Unicom",
    9808: "China Mobile",
    3462: "Chunghwa Telecom (HiNet)",
    2516: "KDDI",
    4766: "Korea Telecom",
    9498: "Bharti Airtel",
    55836: "Reliance Jio",
    7922: "Comcast",
    20115: "Charter",
    6830: "Liberty Global",
    1221: "Telstra",
    8220: "Colt",
    9002: "RETN",
    37100: "SEACOM",
    36994: "Vodacom",
    16637: "MTN",
    28573: "Claro Brasil",
    8151: "Telmex (Uninet)",
}


# ── Fetching ─────────────────────────────────────────────────────────────────


def fetch(key: str, url: str, offline: bool) -> Path:
    """Download url once into its own folder; later runs use the copy."""
    folder = DOWNLOAD / key
    path = folder / url.rsplit("/", 1)[1]
    if path.exists() and path.stat().st_size > 0:
        return path
    if offline:
        raise SystemExit(f"missing {path}; run without --offline")
    folder.mkdir(parents=True, exist_ok=True)
    print(f"fetch {url}", file=sys.stderr)
    with requests.get(url, headers={"User-Agent": USER_AGENT}, timeout=120, stream=True) as response:
        if response.status_code != 200:
            raise SystemExit(f"{url}: HTTP {response.status_code}; stop, do not retry")
        partial = path.with_suffix(path.suffix + ".part")
        with partial.open("wb") as out:
            for chunk in response.iter_content(1 << 20):
                out.write(chunk)
        partial.rename(path)
    (folder / "retrieved.txt").write_text(f"{url}\n{time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())}\n")
    time.sleep(1)
    return path


def check_md5(path: Path, md5_file: Path) -> str:
    digest = hashlib.md5(path.read_bytes()).hexdigest()
    listed = {}
    for line in md5_file.read_text().splitlines():
        parts = line.split()
        if len(parts) == 2:
            listed[parts[1].lstrip("*")] = parts[0]
        elif line.startswith("MD5 (") and " = " in line:  # BSD style
            name = line[5:line.index(")")]
            listed[name] = line.rsplit(" = ", 1)[1].strip()
    expected = listed.get(path.name)
    if expected is None:
        return f"{digest} (not listed)"
    if expected != digest:
        raise SystemExit(f"{path.name}: md5 {digest} does not match {expected}")
    return f"{digest} (matches md5.md5)"


# ── Reading ──────────────────────────────────────────────────────────────────


def read_relationships(path: Path):
    """serial-2 lines: provider|customer|-1|source or peer|peer|0|source. Comments start with #."""
    edges = []
    header = []
    with bz2.open(path, "rt", encoding="utf-8", errors="replace") as lines:
        for line in lines:
            if line.startswith("#"):
                header.append(line.rstrip("\n"))
                continue
            parts = line.rstrip("\n").split("|")
            a, b, rel = int(parts[0]), int(parts[1]), int(parts[2])
            source = parts[3] if len(parts) > 3 else ""
            edges.append((a, b, rel, source))
    return edges, header


def read_cones(path: Path) -> dict[int, int]:
    """ppdc-ases lines: '<cone-as> <customer-1> ... <customer-N>'. The size counts distinct ASes on the
    line, the AS itself included (as AS Rank does)."""
    cones = {}
    with bz2.open(path, "rt", encoding="utf-8", errors="replace") as lines:
        for line in lines:
            if line.startswith("#") or not line.strip():
                continue
            parts = line.split()
            asn = int(parts[0])
            cones[asn] = len(set(parts))
    return cones


def read_as2org(path: Path):
    """jsonl of AS records (type ASN) and organisation records (type Organization)."""
    ases, orgs = {}, {}
    with gzip.open(path, "rt", encoding="utf-8", errors="replace") as lines:
        for line in lines:
            line = line.strip()
            if not line or line.startswith("#"):
                continue
            record = json.loads(line)
            kind = record.get("type", "")
            if kind.lower() == "asn":
                ases[int(record["asn"])] = record
            elif kind.lower() in ("organization", "organisation"):
                orgs[record["organizationId"]] = record
    return ases, orgs


def read_country_points(offline: bool) -> dict[str, dict]:
    """One representative point per ISO 3166-1 alpha-2 code: Natural Earth's label point (LABEL_X,
    LABEL_Y), which lies inside the main part of the country. Where several shapes share a code (for
    example France and Clipperton Island) the one with the largest population estimate wins."""
    path = NATURAL_EARTH_PART07 if NATURAL_EARTH_PART07.exists() else fetch("natural-earth", NATURAL_EARTH, offline)
    data = json.loads(path.read_text(encoding="utf-8"))
    best: dict[str, dict] = {}
    for feature in data["features"]:
        q = feature["properties"]
        code = q.get("ISO_A2_EH") or q.get("ISO_A2")
        if not code or code == "-99":
            continue
        pop = q.get("POP_EST") or 0
        if code not in best or pop > best[code]["pop"]:
            best[code] = {"lat": float(q["LABEL_Y"]), "lon": float(q["LABEL_X"]), "name": q.get("NAME_EN") or q["ADMIN"], "pop": pop}
    return best


# ── Building ─────────────────────────────────────────────────────────────────


def gzip_text(path: Path):
    """A text stream into a gzip file without a time stamp, so that equal input gives equal bytes."""
    return io.TextIOWrapper(gzip.GzipFile(path, mode="wb", mtime=0, compresslevel=9), encoding="utf-8", newline="")


REL_NAMES = {-1: "p2c", 0: "p2p"}


def build(offline: bool):
    paths = {key: fetch(key, url, offline) for key, url in FILES.items()}
    checks = {
        "caida-as-rel2": check_md5(paths["caida-as-rel2"], paths["caida-as-rel2-md5"]),
        "caida-ppdc": check_md5(paths["caida-ppdc"], paths["caida-serial1-md5"]),
    }
    edges, header = read_relationships(paths["caida-as-rel2"])
    cones = read_cones(paths["caida-ppdc"])
    as_records, org_records = read_as2org(paths["caida-as2org"])
    countries = read_country_points(offline)

    collectors = sorted({tuple(h.split("|")[3:5]) for h in header if h.startswith("# source:topology|BGP")})
    bgp_days = sorted({h.split("|")[2] for h in header if h.startswith("# source:topology|BGP")})
    looking_glasses = sum(1 for h in header if h.startswith("# source:topology|looking-glass"))
    clique = next((h.split(":", 1)[1].split() for h in header if h.startswith("# input clique")), [])
    ixp_ases = next((h.split(":", 1)[1].split() for h in header if h.startswith("# IXP ASes")), [])

    # Node table
    asns = sorted({a for e in edges for a in e[:2]})
    index = {a: i for i, a in enumerate(asns)}
    n = len(asns)
    providers = np.zeros(n, np.int32)
    customers = np.zeros(n, np.int32)
    peers = np.zeros(n, np.int32)
    peers_mlp_only = np.zeros(n, np.int32)
    adjacency: list[list[int]] = [[] for _ in range(n)]
    for a, b, rel, source in edges:
        i, j = index[a], index[b]
        adjacency[i].append(j)
        adjacency[j].append(i)
        if rel == -1:
            customers[i] += 1
            providers[j] += 1
        else:
            peers[i] += 1
            peers[j] += 1
            if source == "mlp":
                peers_mlp_only[i] += 1
                peers_mlp_only[j] += 1
    degree = providers + customers + peers

    # Hops from AS15169 over all links (breadth-first search)
    hops = np.full(n, -1, np.int32)
    start = index[GOOGLE]
    hops[start] = 0
    queue = deque([start])
    while queue:
        i = queue.popleft()
        for j in adjacency[i]:
            if hops[j] < 0:
                hops[j] = hops[i] + 1
                queue.append(j)

    def org_of(asn):
        record = as_records.get(asn)
        if not record:
            return None, None
        return record.get("organizationId"), org_records.get(record.get("organizationId"), {})

    # Geographic anchors: a disc around the country's label point whose area grows with the number of
    # ASes registered there; the AS with the largest customer cone sits in the middle. Illustrative only.
    by_country: dict[str, list[int]] = defaultdict(list)
    country_of = [""] * n
    for i, asn in enumerate(asns):
        _, org = org_of(asn)
        code = (org or {}).get("country") or ""
        country_of[i] = code
        if code in countries:
            by_country[code].append(i)
    anchor = np.full((n, 2), np.nan)
    golden = math.pi * (3 - math.sqrt(5))
    SPACING_DEG = 0.035  # one AS per (0.035 degree)^2 near the equator; a display choice
    for code, members in by_country.items():
        members.sort(key=lambda i: (-cones.get(asns[i], 1), asns[i]))
        lat0, lon0 = countries[code]["lat"], countries[code]["lon"]
        coslat = max(math.cos(math.radians(lat0)), 0.2)
        for k, i in enumerate(members):
            r = SPACING_DEG * math.sqrt(k)
            t = k * golden
            anchor[i] = (lat0 + r * math.sin(t), lon0 + r * math.cos(t) / coslat)

    OUT.mkdir(parents=True, exist_ok=True)
    google_org = as_records[GOOGLE]["organizationId"]
    WORK_OUT.mkdir(parents=True, exist_ok=True)
    # The full table, with organisations, stays in .work; the repository gets it without them.
    for path, with_org in ((WORK_OUT / "nodes.csv.gz", True), (OUT / "nodes.csv.gz", False)):
        with gzip_text(path) as f:
            w = csv.writer(f)
            w.writerow(["asn", "as_name", *(["org_id", "org_name"] if with_org else []), "country", "registry",
                        "degree", "providers", "customers", "peers", "peers_mlp_only", "cone", "hops_from_as15169",
                        "anchor_lat", "anchor_lon", "anchor"])
            for i, asn in enumerate(asns):
                org_id, org = org_of(asn)
                record = as_records.get(asn, {})
                lat, lon = anchor[i]
                w.writerow([asn, record.get("name", ""), *([org_id or "", (org or {}).get("name", "")] if with_org else []),
                            country_of[i], record.get("source", ""), int(degree[i]), int(providers[i]),
                            int(customers[i]), int(peers[i]), int(peers_mlp_only[i]), cones.get(asn, ""), int(hops[i]),
                            "" if math.isnan(lat) else f"{lat:.3f}", "" if math.isnan(lon) else f"{lon:.3f}",
                            "country-label-point-disc" if not math.isnan(lat) else "none"])
    with gzip_text(WORK_OUT / "edges.csv.gz") as f:
        w = csv.writer(f)
        w.writerow(["as_a", "as_b", "relationship", "inferred_from"])
        for a, b, rel, source in edges:
            w.writerow([a, b, REL_NAMES[rel], source])

    # ── Google ──
    def describe(asn):
        org_id, org = org_of(asn)
        row = {"asn": asn, "as_name": as_records.get(asn, {}).get("name"), "country": (org or {}).get("country")}
        # Organisation names only of companies checked by hand: some registry records name a private person.
        name = (org or {}).get("name") or ""
        if asn in RECOGNISABLE or "google" in name.lower():
            row |= {"org_id": org_id, "org_name": name}
        return row

    neighbours = []
    for a, b, rel, source in edges:
        if GOOGLE not in (a, b):
            continue
        other = b if a == GOOGLE else a
        if rel == 0:
            kind = "peer"
        else:
            kind = "customer" if a == GOOGLE else "provider"
        neighbours.append(describe(other) | {"relationship_of_neighbour": kind, "inferred_from": source,
                                             "cone": cones.get(other), "degree": int(degree[index[other]])})
    neighbours.sort(key=lambda r: (-(r["cone"] or 0), r["asn"]))
    google_orgs = sorted({r["organizationId"] for r in as_records.values()
                          if "google" in (org_records.get(r["organizationId"], {}).get("name") or "").lower()})
    org_ases = []
    for org_id in google_orgs:
        for asn, record in sorted(as_records.items()):
            if record["organizationId"] == org_id:
                row = describe(asn) | {"in_graph": asn in index}
                if asn in index:
                    row |= {"degree": int(degree[index[asn]]), "cone": cones.get(asn),
                            "hops_from_as15169": int(hops[index[asn]])}
                org_ases.append(row)
    neighbour_set = {r["asn"] for r in neighbours}
    recognisable = []
    for asn, label in RECOGNISABLE.items():
        if asn not in index:
            continue
        row = {"label": label, "asn": asn, "as_name": as_records.get(asn, {}).get("name"),
               "hops_from_as15169": int(hops[index[asn]])}
        if asn in neighbour_set:
            row["relationship_of_neighbour"] = next(r["relationship_of_neighbour"] for r in neighbours if r["asn"] == asn)
        elif hops[index[asn]] == 2:
            via = [asns[j] for j in adjacency[index[asn]] if asns[j] in neighbour_set]
            via.sort(key=lambda v: (-cones.get(v, 1), v))
            row["two_hop_paths"] = len(via)
            row["example_path"] = [GOOGLE, via[0], asn]
            row["example_via_name"] = as_records.get(via[0], {}).get("name")
        recognisable.append(row)
    counts = Counter(r["relationship_of_neighbour"] for r in neighbours)
    google = {
        "snapshot": SNAPSHOT,
        "as15169": describe(GOOGLE) | {"degree": int(degree[start]), "cone": cones.get(GOOGLE),
                                       "providers": int(providers[start]), "customers": int(customers[start]),
                                       "peers": int(peers[start]), "peers_mlp_only": int(peers_mlp_only[start])},
        "neighbour_counts": dict(counts),
        "neighbours": neighbours,
        "organisations_named_google": org_ases,
        "recognisable_networks": recognisable,
    }
    (OUT / "google.json").write_text(json.dumps(google, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")

    rels = Counter((REL_NAMES[e[2]], e[3]) for e in edges)
    rings = Counter(int(h) for h in hops)
    summary = {
        "snapshot": SNAPSHOT,
        "files": {key: {"url": FILES[key], "md5": checks.get(key, "")} for key in FILES},
        "bgp_collectors": [f"{a}/{b}" for a, b in collectors],
        "bgp_days": bgp_days,
        "looking_glasses_for_multilateral_peering": looking_glasses,
        "input_clique": clique,
        "ixp_ases_removed_by_caida": ixp_ases,
        "ases": n,
        "links": len(edges),
        "links_by_type_and_inference": {f"{k[0]} {k[1]}": v for k, v in sorted(rels.items())},
        "ases_without_organisation_record": int(sum(1 for a in asns if a not in as_records)),
        "ases_without_cone": int(sum(1 for a in asns if a not in cones)),
        "ases_without_anchor": int(np.isnan(anchor[:, 0]).sum()),
        "ases_with_customers": int((customers > 0).sum()),
        "ases_with_cone_1": int(sum(1 for a in asns if cones.get(a) == 1)),
        "ases_with_degree_1": int((degree == 1).sum()),
        "countries_with_anchor": len(by_country),
        "hops_from_as15169": {str(k): v for k, v in sorted(rings.items())},
        "max_degree": {"asn": asns[int(degree.argmax())], "degree": int(degree.max())},
    }
    (OUT / "summary.json").write_text(json.dumps(summary, indent=1) + "\n", encoding="utf-8")
    print(json.dumps({k: v for k, v in summary.items() if k not in ("bgp_collectors", "files")}, indent=1))


# ── RouteViews cross-check ───────────────────────────────────────────────────


def public_asn(a: int) -> bool:
    """Leave out AS_TRANS, documentation, private and reserved numbers (RFC 6996, 7300, 5398)."""
    return 0 < a < 64496 and a != 23456 or 131072 <= a < 4200000000


def routeviews_adjacency(path: Path):
    """Read a TABLE_DUMP_V2 RIB (RFC 6396): every pair of different neighbouring ASes in an AS_SEQUENCE
    of an AS_PATH. AS_SET segments break the chain. Each distinct AS_PATH is read once."""
    import struct

    links = set()
    peers = []
    seen_paths = set()
    entries = prefixes = 0
    with bz2.open(path, "rb") as f:
        while True:
            head = f.read(12)
            if len(head) < 12:
                break
            _, mtype, subtype, length = struct.unpack(">IHHI", head)
            body = f.read(length)
            if mtype != 13:
                continue
            if subtype == 1:  # PEER_INDEX_TABLE
                view_len = struct.unpack_from(">H", body, 4)[0]
                at = 6 + view_len
                count = struct.unpack_from(">H", body, at)[0]
                at += 2
                for _ in range(count):
                    ptype = body[at]
                    at += 1 + 4 + (16 if ptype & 1 else 4)
                    asn = struct.unpack_from(">I" if ptype & 2 else ">H", body, at)[0]
                    at += 4 if ptype & 2 else 2
                    peers.append(asn)
                continue
            if subtype not in (2, 4):  # IPv4 and IPv6 unicast, no ADD-PATH
                continue
            prefixes += 1
            plen = body[4]
            at = 5 + (plen + 7) // 8
            count = struct.unpack_from(">H", body, at)[0]
            at += 2
            for _ in range(count):
                attr_len = struct.unpack_from(">H", body, at + 6)[0]
                at += 8
                end = at + attr_len
                entries += 1
                a = at
                while a < end:
                    flags, code = body[a], body[a + 1]
                    if flags & 0x10:
                        alen = struct.unpack_from(">H", body, a + 2)[0]
                        a += 4
                    else:
                        alen = body[a + 2]
                        a += 3
                    if code == 2:
                        raw = body[a:a + alen]
                        if raw not in seen_paths:
                            seen_paths.add(raw)
                            s = 0
                            while s < len(raw):
                                stype, slen = raw[s], raw[s + 1]
                                asns = struct.unpack_from(f">{slen}I", raw, s + 2)
                                s += 2 + 4 * slen
                                if stype != 2:  # AS_SET and confederation segments: no links
                                    continue
                                prev = None
                                for x in asns:
                                    if not public_asn(x):
                                        prev = None
                                        continue
                                    if prev is not None and x != prev:
                                        links.add((prev, x) if prev < x else (x, prev))
                                    prev = x
                        break
                    a += alen
                at = end
    return links, peers, {"prefixes": prefixes, "rib_entries": entries, "distinct_as_paths": len(seen_paths)}


def routeviews_check(offline: bool, keep: bool):
    path = fetch("routeviews-rib", ROUTEVIEWS_RIB, offline)
    t0 = time.time()
    rv, peers, counts = routeviews_adjacency(path)
    edges, _ = read_relationships(DOWNLOAD / "caida-as-rel2" / FILES["caida-as-rel2"].rsplit("/", 1)[1])
    caida = {}
    for a, b, rel, source in edges:
        caida[(a, b) if a < b else (b, a)] = (rel, source)
    caida_bgp = {k for k, v in caida.items() if "bgp" in v[1]}
    both = rv & set(caida)
    g_rv = sorted(b if a == GOOGLE else a for a, b in rv if GOOGLE in (a, b))
    g_caida = sorted(b if a == GOOGLE else a for a, b in caida if GOOGLE in (a, b))
    result = {
        "file": ROUTEVIEWS_RIB,
        "licence": "CC BY 4.0, RouteViews, DOI 10.7264/1y7v-2d90",
        "collector_peers": len(peers),
        "collector_peer_ases": len(set(peers)),
        **counts,
        "links": len(rv),
        "ases": len({x for pair in rv for x in pair}),
        "links_also_in_caida": len(both),
        "caida_bgp_links_seen_here": round(len(rv & caida_bgp) / len(caida_bgp), 4),
        "links_not_in_caida": len(rv - set(caida)),
        "as15169_neighbours_here": len(g_rv),
        "as15169_neighbours_caida": len(g_caida),
        "as15169_neighbours_both": len(set(g_rv) & set(g_caida)),
        "as15169_neighbours_only_here": [a for a in g_rv if a not in set(g_caida)],
        "seconds": round(time.time() - t0, 1),
    }
    (OUT / "routeviews-check.json").write_text(json.dumps(result, indent=1) + "\n", encoding="utf-8")
    print(json.dumps(result, indent=1))
    if not keep:
        path.unlink()
        print(f"deleted {path}")


def main():
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--offline", action="store_true", help="use only cached downloads")
    parser.add_argument("--routeviews", action="store_true", help="also run the RouteViews cross-check")
    parser.add_argument("--keep", action="store_true", help="keep the RouteViews dump after the check")
    args = parser.parse_args()
    build(args.offline)
    if args.routeviews:
        routeviews_check(args.offline, args.keep)


if __name__ == "__main__":
    main()
