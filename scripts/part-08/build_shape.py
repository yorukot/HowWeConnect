"""Files of Part 08, Scene 04, "The shape of the Internet": the AS graph for the browser and its numbers.

Run from the repository root, after prepare_as_topology.py and layout_as_topology.py:

    .venv/bin/python -I scripts/part-08/build_shape.py

Reads .work/part-08/topology/processed/ (nodes with organisations, every link) and
.work/part-08/topology/layout/layout.npz (positions, reveal order, tiers), and the counts in
data/processed/part-08/topology/. Writes:

- static/data/divide/topology/as-open.bin, as-nodes.bin, as-links.bin, as-names.bin: what the scene and
  the explorer draw and inspect (format below);
- src/lib/data/divide-shape.json: every number that the text states, each with its sources, the networks
  that are named, the paths that are shown, and the sizes of the files.

What is shipped, and what is not (CAIDA's agreement grants use for publications, not redistribution of
the dataset; research/part-08/verification.md, area E):

- Links: only those that a picture draws. Tier 0 (each AS's link to its provider with the largest cone),
  tier 1 (the other provider-customer links), and of the peer links seen in BGP paths only those between
  two networks with at least `PEER_CONE` networks in their customer cones, which is what high quality
  draws, plus AS15169's own links and the links of the paths the scene shows. No peer link that is known
  only from exchange looking glasses. The type of a link is shipped only as far as the explorer shows it:
  which end is the inferred provider of a provider-customer link.
- Names: AS names only. No organisation names, because registry records also name private persons; a
  short list of companies that the scene names is checked by hand and written to the JSON.
- Counts per AS (links of each inferred type, customer cone) as CAIDA's data give them: the explorer
  shows them beside the links it can list.

Container, as Part 07's catalogue (src/lib/space/catalog.ts): "HWAS", the length of the JSON header (32
bits, low byte first), the header, the columns. A column of numbers holds whole numbers of 1 to 4 bytes,
the highest byte of all rows first; value = offset + scale × number. Rows are in reveal order: row 0 is
AS15169, then its 318 neighbours by customer cone, then breadth-first (layout_as_topology.reveal_order).

Equal input gives equal bytes; the script reads its files back and compares them with the input.
"""

from __future__ import annotations

import csv
import gzip
import json
import math
from collections import Counter
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
WORK = ROOT / ".work" / "part-08" / "topology"
PROCESSED = ROOT / "data" / "processed" / "part-08" / "topology"
STATIC = ROOT / "static" / "data" / "divide" / "topology"
SITE_JSON = ROOT / "src" / "lib" / "data" / "divide-shape.json"
SOURCES = ROOT / "data" / "sources" / "part08-topology.json"

GOOGLE = 15169
# Google names these eight networks itself (its PeeringDB organisation) [peeringdb-net-433]. Only they are
# marked as Google's: the organisation names that contain "Google" also cover Google Fiber and AS151231.
GOOGLE_OWN = (15169, 19527, 36040, 43515, 16550, 139070, 139190, 396982)
# Peer links seen in BGP paths that high quality draws: both networks have at least this many networks
# in their customer cones (themselves included).
PEER_CONE = 10
# Shown through an observed path: Google, a neighbour, the network. Recognisable networks that are not
# direct neighbours of AS15169 in this data (research/part-08/google-network.md).
PATHS = {13335: "cloudflare", 16509: "amazon", 8075: "microsoft", 32934: "meta"}
# Networks that the scene names, with the id of their name in the text. Organisation names are given
# only for these, as CAIDA's organisation file has them; each was looked at: all are companies.
NAMED = {
    15169: "google",
    3356: "lumen",
    3257: "gtt",
    1299: "arelion",
    6453: "tata",
    2914: "ntt",
    6939: "hurricane",
    6762: "sparkle",
    3491: "pccw",
    37468: "angola",
    37100: "seacom",
    13335: "cloudflare",
    16509: "amazon",
    8075: "microsoft",
    32934: "meta",
}
# As CAIDA's agreement asks: "The CAIDA UCSD [Dataset Name] - [dates used], https://catalog.caida.org/dataset/[dataset-URL]".
CITATIONS = (
    "The CAIDA UCSD AS Relationships Dataset - 2026-12-01, https://catalog.caida.org/dataset/as_relationships_serial_2",
    "The CAIDA UCSD AS Relationships Dataset (customer cones, serial-1) - 2026-12-01, "
    "https://catalog.caida.org/dataset/as_relationships_serial_1",
    "The CAIDA UCSD AS Organizations Dataset - 2026-12-01, https://catalog.caida.org/dataset/as_organizations",
)
CITATION = "; ".join(CITATIONS)
REVEAL = (1, 10, 50, 318)


class Pack:
    """Writes the container (see the docstring)."""

    def __init__(self, header: dict):
        self.header = header | {"columns": {}}
        self.body = bytearray()

    def numbers(self, name, values, size, scale=1, offset=0, missing=None):
        values = np.asarray(values, float)
        ints = np.rint((values - offset) / scale)
        if missing is not None:
            ints = np.where(np.isnan(values), missing, ints)
        ints = ints.astype(np.int64)
        if len(ints) and (ints.min() < 0 or ints.max() >= 1 << (8 * size)):
            raise SystemExit(f"{name} does not fit into {size} bytes: {ints.min()} to {ints.max()}")
        column = {"at": len(self.body), "bytes": size, "scale": scale, "offset": offset}
        if missing is not None:
            column["missing"] = missing
        self.header["columns"][name] = column
        for k in range(size):
            self.body += ((ints >> (8 * (size - 1 - k))) & 255).astype(np.uint8).tobytes()

    def texts(self, name, values):
        data = "\n".join(v.replace("\n", " ") for v in values).encode()
        self.header["columns"][name] = {"at": len(self.body), "length": len(data)}
        self.body += data

    def write(self, path: Path) -> dict:
        head = json.dumps(self.header, ensure_ascii=False, separators=(",", ":")).encode()
        data = b"HWAS" + len(head).to_bytes(4, "little") + head + bytes(self.body)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)
        return {"bytes": len(data), "gzip": len(gzip.compress(data, compresslevel=9, mtime=0))}


def read_pack(path: Path):
    """The reader, as the browser has it (src/lib/divide/topology.ts)."""
    data = path.read_bytes()
    assert data[:4] == b"HWAS"
    size = int.from_bytes(data[4:8], "little")
    header = json.loads(data[8 : 8 + size])
    body = data[8 + size :]

    def numbers(name, count):
        c = header["columns"][name]
        out = np.zeros(count, np.int64)
        for k in range(c["bytes"]):
            out = out * 256 + np.frombuffer(body, np.uint8, count, c["at"] + k * count)
        value = c["offset"] + c["scale"] * out.astype(float)
        if "missing" in c:
            value[out == c["missing"]] = np.nan
        return value

    def texts(name):
        c = header["columns"][name]
        return body[c["at"] : c["at"] + c["length"]].decode().split("\n")

    return header, numbers, texts


# ── Input ────────────────────────────────────────────────────────────────────


def load():
    layout = np.load(WORK / "layout" / "layout.npz")
    asn = layout["asn"].astype(np.int64)
    with gzip.open(WORK / "processed" / "nodes.csv.gz", "rt", encoding="utf-8", newline="") as f:
        rows = list(csv.DictReader(f))
    assert [int(r["asn"]) for r in rows] == asn.tolist(), "layout.npz and nodes.csv.gz differ"
    index = {a: i for i, a in enumerate(asn.tolist())}
    nodes = {
        "asn": asn,
        "rows": rows,
        "position": layout["position"].astype(np.float64),
        "rank": layout["rank"].astype(np.int64),
        "cone": np.array([int(r["cone"] or 1) for r in rows], np.int64),
        "providers": np.array([int(r["providers"]) for r in rows], np.int64),
        "customers": np.array([int(r["customers"]) for r in rows], np.int64),
        "peers": np.array([int(r["peers"]) for r in rows], np.int64),
        "lg": np.array([int(r["peers_mlp_only"]) for r in rows], np.int64),
        "hops": np.array([int(r["hops_from_as15169"]) for r in rows], np.int64),
        "lat": np.array([float(r["anchor_lat"]) if r["anchor_lat"] else np.nan for r in rows]),
        "lon": np.array([float(r["anchor_lon"]) if r["anchor_lon"] else np.nan for r in rows]),
        "country": [r["country"] for r in rows],
    }
    a, b, p2c, lg = [], [], [], []
    with gzip.open(WORK / "processed" / "edges.csv.gz", "rt", encoding="utf-8", newline="") as f:
        for r in csv.DictReader(f):
            a.append(index[int(r["as_a"])])
            b.append(index[int(r["as_b"])])
            p2c.append(r["relationship"] == "p2c")
            lg.append(r["inferred_from"] == "mlp")
    edges = {"a": np.array(a), "b": np.array(b), "p2c": np.array(p2c), "lg": np.array(lg),
             "tier": layout["tier"].astype(np.int64)}
    assert len(edges["tier"]) == len(edges["a"])
    return nodes, edges, index


# ── What is shipped ──────────────────────────────────────────────────────────


def shipped(nodes, edges, index):
    """The links that a picture draws, each in the tier it is drawn with."""
    a, b, tier = edges["a"], edges["b"], edges["tier"]
    cone = nodes["cone"]
    google = index[GOOGLE]
    keep = tier <= 1
    core_peers = (tier == 2) & (cone[a] >= PEER_CONE) & (cone[b] >= PEER_CONE)
    keep |= core_peers
    own = ((a == google) | (b == google)) & ~edges["lg"]
    keep |= own
    on_path = np.zeros(len(a), bool)
    paths = {}
    for target in PATHS:
        via = example_via(nodes, edges, index, target)
        paths[target] = via
        for x, y in ((google, index[via]), (index[via], index[target])):
            m = ((a == x) & (b == y)) | ((a == y) & (b == x))
            assert m.sum() == 1, (x, y)
            on_path |= m
    keep |= on_path
    assert not (keep & edges["lg"]).any(), "a looking-glass-only link would be shipped"
    return keep, core_peers, own, on_path, paths


def example_via(nodes, edges, index, target):
    """The neighbour of AS15169 through which the scene shows a path: the largest cone, as in google.json."""
    a, b = edges["a"], edges["b"]
    t, g = index[target], index[GOOGLE]
    first = set(np.r_[b[a == g], a[b == g]].tolist())
    via = [int(x) for x in np.r_[b[a == t], a[b == t]].tolist() if int(x) in first]
    assert via, target
    via.sort(key=lambda i: (-nodes["cone"][i], nodes["asn"][i]))
    return int(nodes["asn"][via[0]])


def link_table(nodes, edges, keep):
    """Shipped links, each once from the earlier (lo) to the later revealed AS (hi), by tier, then hi, then lo.
    kind: 0 peers, 1 lo is the inferred provider of hi, 2 lo is the inferred customer of hi."""
    rank = nodes["rank"]
    a, b = edges["a"][keep], edges["b"][keep]
    ra, rb = rank[a], rank[b]
    lo, hi = np.minimum(ra, rb), np.maximum(ra, rb)
    kind = np.where(edges["p2c"][keep], np.where(ra < rb, 1, 2), 0)
    tier = np.minimum(edges["tier"][keep], 2)
    order = np.lexsort((lo, hi, tier))
    return lo[order], hi[order], kind[order], tier[order]


# ── Files ────────────────────────────────────────────────────────────────────


def write_files(nodes, edges, keep, paths):
    n = len(nodes["asn"])
    order = np.argsort(nodes["rank"])  # file row k holds AS order[k]
    rows = [nodes["rows"][i] for i in order]
    countries = sorted({r["country"] for r in rows})
    cindex = {c: k for k, c in enumerate(countries)}
    p = nodes["position"]
    lim = float(np.abs(p).max()) * 1.0001
    own = set(GOOGLE_OWN)
    flags = np.array([1 if int(r["asn"]) in own else 0 for r in rows], np.int64)
    lo, hi, kind, tier = link_table(nodes, edges, keep)
    tiers = {str(k): int((tier == k).sum()) for k in range(3)}
    base = {
        "snapshot": "2026-12-01",
        "citation": CITATION,
        "count": n,
        "note": "Rows in reveal order: row 0 is AS15169, then its neighbours by customer cone, then breadth-first.",
    }
    STATIC.mkdir(parents=True, exist_ok=True)
    sizes = {}

    def place(pack, sel):
        for axis, name in enumerate("xyz"):
            pack.numbers(name, p[sel, axis], 2, scale=2 * lim / 65535, offset=-lim)
        pack.numbers("lat", nodes["lat"][sel], 2, scale=180 / 65534, offset=-90, missing=65535)
        pack.numbers("lon", nodes["lon"][sel], 2, scale=360 / 65534, offset=-180, missing=65535)

    # 1. Nodes: enough to draw them and to say what CAIDA counts for each.
    pack = Pack(base | {"file": "nodes", "countries": countries,
                        "flags": {"1": "one of the eight networks that Google names itself (PeeringDB)"},
                        "counts": "providers, customers, peers: links of each inferred type in CAIDA's data, "
                                  "peers including those seen only at exchange route servers (lg)"})
    pack.numbers("asn", nodes["asn"][order], 3)
    place(pack, order)
    pack.numbers("hops", nodes["hops"][order], 1)
    pack.numbers("cone", nodes["cone"][order], 3)
    for name in ("providers", "customers", "peers", "lg"):
        pack.numbers(name, nodes[name][order], 2)
    pack.numbers("country", [cindex[r["country"]] for r in rows], 1)
    pack.numbers("flags", flags, 1)
    sizes["as-nodes.bin"] = pack.write(STATIC / "as-nodes.bin")

    # 2. Links: for each tier, per row the number of links whose later AS it is, then the earlier AS of
    # each as a step back from it; the kind only where there is one to tell.
    pack = Pack(base | {"file": "links", "links": int(len(lo)), "tiers": tiers,
                        "rule": f"tier 0: each AS's link to its provider with the largest cone; tier 1: the other "
                                f"provider-customer links; tier 2: peer links seen in BGP paths between two ASes "
                                f"whose customer cones hold at least {PEER_CONE} ASes each, AS15169's own links and "
                                f"the links of the paths shown. Not CAIDA's whole list.",
                        "kind": "1: the earlier AS is the inferred provider of the later; 2: its inferred customer"})
    for k in range(3):
        m = tier == k
        pack.numbers(f"count{k}", np.bincount(hi[m], minlength=n), 2)
        pack.numbers(f"back{k}", hi[m] - lo[m], 3)
        if k < 2:
            pack.numbers(f"kind{k}", kind[m], 1)
    sizes["as-links.bin"] = pack.write(STATIC / "as-links.bin")

    # 3. AS names, for search and selection only. No organisations.
    pack = Pack(base | {"file": "names"})
    pack.texts("name", [r["as_name"] for r in rows])
    sizes["as-names.bin"] = pack.write(STATIC / "as-names.bin")

    # 4. The opening: AS15169, its neighbours and the shipped links among them, with AS names.
    k = int((nodes["hops"] <= 1).sum())
    sel = order[:k]
    inside = hi < k
    pack = Pack(base | {"file": "open", "count": k, "links": int(inside.sum()), "countries": countries})
    pack.numbers("asn", nodes["asn"][sel], 3)
    place(pack, sel)
    pack.numbers("cone", nodes["cone"][sel], 3)
    pack.numbers("country", [cindex[nodes["country"][i]] for i in sel], 1)
    pack.numbers("flags", flags[:k], 1)
    pack.numbers("from", lo[inside], 2)
    pack.numbers("to", hi[inside], 2)
    pack.numbers("tier", tier[inside], 1)
    pack.numbers("kind", kind[inside], 1)
    pack.texts("name", [nodes["rows"][i]["as_name"] for i in sel])
    sizes["as-open.bin"] = pack.write(STATIC / "as-open.bin")
    return sizes, (lo, hi, kind, tier), order, lim


def verify(nodes, edges, keep, table, order):
    """Reads the files back and compares them with the input."""
    n = len(order)
    lo0, hi0, kind0, tier0 = table
    header, numbers, _ = read_pack(STATIC / "as-nodes.bin")
    assert (numbers("asn", n).astype(np.int64) == nodes["asn"][order]).all()
    for axis, name in enumerate("xyz"):
        assert np.abs(numbers(name, n) - nodes["position"][order, axis]).max() <= header["columns"][name]["scale"]
    assert np.array_equal(np.isnan(numbers("lat", n)), np.isnan(nodes["lat"][order]))
    header, numbers, _ = read_pack(STATIC / "as-links.bin")
    lo, hi, kind, tier = [], [], [], []
    for k in range(3):
        m = header["tiers"][str(k)]
        counts = numbers(f"count{k}", n).astype(np.int64)
        h = np.repeat(np.arange(n), counts)
        lo.append(h - numbers(f"back{k}", m).astype(np.int64))
        hi.append(h)
        kind.append(numbers(f"kind{k}", m).astype(np.int64) if k < 2 else np.zeros(m, np.int64))
        tier.append(np.full(m, k))
    for got, want in zip((lo, hi, kind, tier), table):
        assert np.array_equal(np.concatenate(got), want)
    _, _, texts = read_pack(STATIC / "as-names.bin")
    assert texts("name") == [nodes["rows"][i]["as_name"] for i in order]
    # Nothing in the files that CAIDA's agreement does not let us pass on beyond the pictures.
    assert keep.sum() == len(lo0) and not (keep & edges["lg"]).any()
    for name in ("as-open.bin", "as-nodes.bin", "as-links.bin", "as-names.bin"):
        assert b"org_name" not in (STATIC / name).read_bytes()


# ── Numbers for the text ─────────────────────────────────────────────────────


def figures(nodes, edges, index, keep, core_peers, own, on_path, paths, sizes, order, lim):
    summary = json.loads((PROCESSED / "summary.json").read_text())
    google = json.loads((PROCESSED / "google.json").read_text())
    routeviews = json.loads((PROCESSED / "routeviews-check.json").read_text())
    known = {r["id"] for r in json.loads(SOURCES.read_text())}
    rel, ppdc, org = "caida-as-rel2-20261201", "caida-ppdc-20261201", "caida-as2org-20261201"
    rings, layout = "calc-as15169-rings", "calc-as-topology-layout"
    rib = "routeviews-rib-route-views2-20261201"
    by = summary["links_by_type_and_inference"]
    hops = {int(k): v for k, v in summary["hops_from_as15169"].items()}
    n = summary["ases"]
    g = index[GOOGLE]
    a, b = edges["a"], edges["b"]
    google_links = np.flatnonzero((a == g) | (b == g))
    other = np.where(a[google_links] == g, b[google_links], a[google_links])
    peer_countries = {nodes["country"][i] for i in other[~edges["p2c"][google_links]]}
    rows = nodes["rows"]
    with_customers = int((nodes["customers"] > 0).sum())
    within_two = hops[0] + hops[1] + hops[2]
    named_google = google["organisations_named_google"]
    countries = Counter(c for c in nodes["country"] if c)
    radius = np.linalg.norm(nodes["position"], axis=1)

    def fig(value, *sources, unit="count"):
        for s in sources:
            assert s in known or s == "natural-earth-countries", s
        return {"value": value, "unit": unit, "sources": list(sources)}

    out = {
        # CAIDA's graph of December 2026
        "networks": fig(n, rel),
        "links": fig(summary["links"], rel),
        "linksCustomer": fig(by["p2c bgp"] + by["p2c bgp,mlp"], rel),
        "linksPeer": fig(by["p2p bgp"] + by["p2p bgp,mlp"], rel),
        "linksExchange": fig(by["p2p mlp"], rel),
        "collectors": fig(len(summary["bgp_collectors"]), rel),
        "collectorsRouteviews": fig(sum(c.startswith("routeviews/") for c in summary["bgp_collectors"]), rel),
        "collectorsRis": fig(sum(c.startswith("ripe/") for c in summary["bgp_collectors"]), rel),
        "days": fig(len(summary["bgp_days"]), rel),
        "lookingGlasses": fig(summary["looking_glasses_for_multilateral_peering"], rel),
        "exchangesRemoved": fig(len(summary["ixp_ases_removed_by_caida"]), rel),
        "clique": fig(len(summary["input_clique"]), rel),
        "withCustomers": fig(with_customers, rel),
        "leaves": fig(summary["ases_with_degree_1"], rel),
        "largestCone": fig(int(nodes["cone"].max()), ppdc),
        "mostLinks": fig(summary["max_degree"]["degree"], rel),
        "hostsgLinks": fig(int(nodes["providers"][index[24482]] + nodes["customers"][index[24482]] + nodes["peers"][index[24482]]), rel),
        "hostsgPeers": fig(int(nodes["peers"][index[24482]]), rel),
        "hostsgCone": fig(int(nodes["cone"][index[24482]]), ppdc),
        # AS15169
        "googleLinks": fig(int(len(google_links)), rel),
        "googlePeers": fig(google["neighbour_counts"]["peer"], rel),
        "googleCustomers": fig(google["neighbour_counts"]["customer"], rel),
        "googleOwnCustomers": fig(sum(1 for r in google["neighbours"] if r["relationship_of_neighbour"] == "customer" and r["asn"] in {x["asn"] for x in named_google}), rel, org),
        "googleProviders": fig(google["neighbour_counts"]["provider"], rel),
        "googleCone": fig(google["as15169"]["cone"], ppdc),
        "googlePeerCountries": fig(len(peer_countries), rel, org),
        "googleOwn": fig(len(GOOGLE_OWN), "peeringdb-net-433"),
        "googleNamedAsns": fig(len(named_google), org),
        "googleNamedOrgs": fig(len({r["org_id"] for r in named_google}), org),
        "googleNamedInGraph": fig(sum(1 for r in named_google if r["in_graph"]), org, rel),
        "googleFacilities": fig(100, "google-peering-infrastructure"),
        # Rings from AS15169
        "ring1": fig(hops[1], rings),
        "ring2": fig(hops[2], rings),
        "ring3": fig(hops[3], rings),
        "ringFar": fig(sum(v for k, v in hops.items() if k >= 4), rings),
        "farthest": fig(max(hops), rings),
        "withinTwo": fig(within_two, rings),
        "withinTwoShare": fig(round(within_two / n, 4), rings, unit="share"),
        # One RouteViews file
        "routeviewsNetworks": fig(routeviews["ases"], rib),
        "routeviewsLinks": fig(routeviews["links"], rib),
        "routeviewsShare": fig(routeviews["caida_bgp_links_seen_here"], rib, unit="share"),
        "routeviewsGoogle": fig(routeviews["as15169_neighbours_here"], rib),
        # Anchors and layout
        "noAnchor": fig(summary["ases_without_anchor"], org, "natural-earth-countries"),
        "noOrganisation": fig(summary["ases_without_organisation_record"], org),
        "anchorCountries": fig(summary["countries_with_anchor"], org, "natural-earth-countries"),
        "usNetworks": fig(countries["US"], org),
        "core": fig(n - summary["ases_with_degree_1"], layout),
        "layoutSteps": fig(300, layout),
        "pivots": fig(48, layout),
        # Networks nearer to the middle of the layout than AS15169: it lies in the dense core, among many.
        "closerThanGoogle": fig(int((radius < radius[g]).sum()), layout),
        # What is shipped and drawn
        "drawnTier0": fig(int((keep & (edges["tier"] == 0)).sum()), rel, layout),
        "drawnTier1": fig(int((keep & (edges["tier"] == 1)).sum()), rel, layout),
        "drawnTier2": fig(int((keep & (edges["tier"] >= 2)).sum()), rel, layout),
        "drawnPeerCone": fig(PEER_CONE, layout),
        "drawnLinks": fig(int(keep.sum()), rel, layout),
        # Networks none of whose links is drawn: peer links only, between small networks or at exchanges.
        "drawnNone": fig(int((np.bincount(a[keep], minlength=n) + np.bincount(b[keep], minlength=n) == 0).sum()), rel, layout),
    }
    assert out["googleLinks"]["value"] == 318 and out["googleProviders"]["value"] == 7

    rank = nodes["rank"]

    def where(asn):
        i = index[asn]
        lat, lon = nodes["lat"][i], nodes["lon"][i]
        return {"asn": asn, "row": int(rank[i]), "hops": int(nodes["hops"][i]),
                "lat": None if math.isnan(lat) else round(float(lat), 3),
                "lon": None if math.isnan(lon) else round(float(lon), 3),
                "layout": [round(float(v), 5) for v in nodes["position"][i]]}

    with gzip.open(WORK / "processed" / "nodes.csv.gz", "rt", encoding="utf-8", newline="") as f:
        organisation = {int(r["asn"]): r["org_name"] for r in csv.DictReader(f) if int(r["asn"]) in NAMED}
    named = [{"id": label, **where(asn), "organisation": organisation[asn]} for asn, label in NAMED.items()]
    shown_paths = [{"id": PATHS[t], "asns": [GOOGLE, via, t], "rows": [int(rank[index[x]]) for x in (GOOGLE, via, t)],
                    "twoLinkPaths": next(r["two_hop_paths"] for r in google["recognisable_networks"] if r["asn"] == t)}
                   for t, via in paths.items()]
    for path in shown_paths:
        assert path["rows"][1] <= hops[1] and path["rows"][2] > hops[1]
    return {
        "snapshot": "2026-12-01",
        "citation": CITATION,
        "citations": list(CITATIONS),
        "sources": {"relationships": rel, "cones": ppdc, "organisations": org, "rings": rings, "layout": layout,
                    "routeviews": rib},
        "figures": out,
        "reveal": list(REVEAL),
        "rings": [hops[k] for k in sorted(hops)],
        "googleOwn": list(GOOGLE_OWN),
        "named": named,
        "paths": shown_paths,
        "layout": {"limit": round(lim, 6), "note": "positions in the files are in layout units, from -limit to limit",
                   "hull": hull(nodes["position"]),
                   "hullNote": "the outermost networks in 256 directions, in layout units: a camera that holds these holds all"},
        "files": {name: sizes[name] for name in ("as-open.bin", "as-nodes.bin", "as-links.bin", "as-names.bin")},
    }


def hull(position, count=256):
    """The network farthest out in each of `count` directions spread evenly over the sphere, once each.

    A camera fits the whole graph by fitting these few, so the browser need not look at all of them."""
    k = np.arange(count) + 0.5
    polar = np.arccos(1 - 2 * k / count)
    turn = np.pi * (1 + 5 ** 0.5) * k
    directions = np.stack([np.cos(turn) * np.sin(polar), np.sin(turn) * np.sin(polar), np.cos(polar)], axis=1)
    rows = sorted(set(int(i) for i in np.argmax(position @ directions.T, axis=0)))
    return [[round(float(v), 4) for v in position[i]] for i in rows]


def main():
    nodes, edges, index = load()
    keep, core_peers, own, on_path, paths = shipped(nodes, edges, index)
    sizes, table, order, lim = write_files(nodes, edges, keep, paths)
    verify(nodes, edges, keep, table, order)
    data = figures(nodes, edges, index, keep, core_peers, own, on_path, paths, sizes, order, lim)
    SITE_JSON.write_text(json.dumps(data, indent="\t", ensure_ascii=False) + "\n", encoding="utf-8")
    total = sum(v["gzip"] for v in sizes.values())
    for name, v in sizes.items():
        print(f"{name:14} {v['bytes']:>10,} bytes {v['gzip']:>10,} gzip")
    print(f"{'total':14} {sum(v['bytes'] for v in sizes.values()):>10,} bytes {total:>10,} gzip")
    print("links shipped:", int(keep.sum()), "of", len(keep), {k: data["figures"][f"drawnTier{k}"]["value"] for k in range(3)})
    print("paths:", [p["asns"] for p in data["paths"]])
    print(f"wrote {SITE_JSON.relative_to(ROOT)} and {STATIC.relative_to(ROOT)}/; files read back equal the input")


if __name__ == "__main__":
    main()
