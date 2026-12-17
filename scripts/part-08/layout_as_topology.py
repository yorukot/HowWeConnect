"""Deterministic 3D layout of the AS graph of Part 08, Scene 04, and a prototype of its binary files.

Run after prepare_as_topology.py, from the repository root:

    .venv/bin/python -I scripts/part-08/layout_as_topology.py

Reads .work/part-08/topology/processed/nodes.csv.gz and edges.csv.gz (both written by
prepare_as_topology.py). Writes .work/part-08/topology/layout/ (positions, order, previews) and
.work/part-08/topology/bin/ (a first prototype of browser files, with every link and organisation name;
not shipped). Nothing here goes to static/: scripts/part-08/build_shape.py makes the shipped files from
layout.npz.

Method (details and reasons in research/part-08/as-topology.md):

1. Leaves (ASes with exactly one link) are set aside; the other ASes form the core graph.
2. Start: pivot MDS (Brandes and Pich 2006) on hop distances from 48 pivots chosen by max-min.
3. Refinement: 300 steps of a LinLog-style force model (Noack 2007): each link pulls with constant
   force, repulsion falls off as 1/distance and is computed on a grid with fast Fourier transforms
   (particle-mesh, as in N-body codes), a weak pull to the centre. The scale is reset each step.
4. Leaves are placed in a small ball around their only neighbour.
5. Display choice: each distance from the centre is replaced by its square root (order of distances
   and every direction kept), which opens up the dense core and pulls far outliers in.
6. One rotation (no other change) turns the layout to face the geographic anchors as well as
   possible, so the change from globe to graph moves the points as little as possible.

No random numbers are used; equal input gives equal output.
"""

from __future__ import annotations

import argparse
import csv
import gzip
import io
import json
import math
import resource
import time
from pathlib import Path

import numpy as np
import scipy.sparse as sp
from scipy.sparse.csgraph import shortest_path

ROOT = Path(__file__).resolve().parents[2]
NODES = ROOT / ".work" / "part-08" / "topology" / "processed" / "nodes.csv.gz"
EDGES = ROOT / ".work" / "part-08" / "topology" / "processed" / "edges.csv.gz"
WORK = ROOT / ".work" / "part-08" / "topology"
LAYOUT = WORK / "layout"
BIN = WORK / "bin"
GOOGLE = 15169

PIVOTS = 48
STEPS = 300
GRID = 64  # cells per axis of the repulsion grid (the FFT uses twice that, padded)
MLP_WEIGHT = 0.5  # links known only from route-server looking glasses pull half as hard
PUSH = 0.15  # mean push as a share of the mean pull
CENTRE = 0.02  # pull to the centre as a share of the mean pull, per unit of distance
RADIAL_POWER = 0.5  # display: distance from the centre is shown as its square root
LEAF = 0.006  # ball radius per cube root of the number of leaves, in units of the core's RMS radius


# ── Input ────────────────────────────────────────────────────────────────────


def load():
    with gzip.open(NODES, "rt", encoding="utf-8", newline="") as f:
        rows = list(csv.DictReader(f))
    asn = np.array([int(r["asn"]) for r in rows], np.int64)
    index = {a: i for i, a in enumerate(asn.tolist())}
    nodes = {
        "asn": asn,
        "rows": rows,
        "cone": np.array([int(r["cone"] or 1) for r in rows], np.int64),
        "degree": np.array([int(r["degree"]) for r in rows], np.int64),
        "providers": np.array([int(r["providers"]) for r in rows], np.int64),
        "customers": np.array([int(r["customers"]) for r in rows], np.int64),
        "peers": np.array([int(r["peers"]) for r in rows], np.int64),
        "hops": np.array([int(r["hops_from_as15169"]) for r in rows], np.int64),
        "lat": np.array([float(r["anchor_lat"]) if r["anchor_lat"] else np.nan for r in rows]),
        "lon": np.array([float(r["anchor_lon"]) if r["anchor_lon"] else np.nan for r in rows]),
    }
    a, b, rel, mlp_only = [], [], [], []
    with gzip.open(EDGES, "rt", encoding="utf-8", newline="") as f:
        for r in csv.DictReader(f):
            a.append(index[int(r["as_a"])])
            b.append(index[int(r["as_b"])])
            rel.append(1 if r["relationship"] == "p2c" else 0)
            mlp_only.append(r["inferred_from"] == "mlp")
    edges = {"a": np.array(a, np.int64), "b": np.array(b, np.int64), "p2c": np.array(rel, bool),
             "mlp_only": np.array(mlp_only, bool)}
    return nodes, edges


# ── Layout ───────────────────────────────────────────────────────────────────


def pivot_mds(graph: sp.csr_matrix, first: int, k: int) -> np.ndarray:
    """Pivot MDS: hop distances from k pivots chosen by max-min, double centring, three components."""
    n = graph.shape[0]
    pivots = [first]
    rows = [shortest_path(graph, directed=False, unweighted=True, indices=first)]
    nearest = rows[0].copy()
    for _ in range(k - 1):
        far = np.where(np.isfinite(nearest), nearest, -1)
        nxt = int(np.argmax(far))  # first index of the largest distance: deterministic
        pivots.append(nxt)
        row = shortest_path(graph, directed=False, unweighted=True, indices=nxt)
        rows.append(row)
        nearest = np.minimum(nearest, row)
    d = np.array(rows).T  # n × k
    d[~np.isfinite(d)] = d[np.isfinite(d)].max() + 1
    d2 = d**2
    c = -0.5 * (d2 - d2.mean(axis=0, keepdims=True) - d2.mean(axis=1, keepdims=True) + d2.mean())
    u, s, _ = np.linalg.svd(c, full_matrices=False)
    x = u[:, :3] * s[:3]
    # fix the sign of each axis: the largest absolute coordinate is positive
    for j in range(3):
        if x[np.argmax(np.abs(x[:, j])), j] < 0:
            x[:, j] = -x[:, j]
    return x / np.sqrt((x**2).sum(1).mean())


class Repulsion:
    """Particle-mesh repulsion: cloud-in-cell deposit on a GRID³ lattice, convolution with the field of
    a softened point charge by FFT on a padded (2·GRID)³ lattice, trilinear read-back. With power 1 the
    push falls off as 1/distance, as in Noack's LinLog energy model."""

    def __init__(self, grid: int, soft: float = 1.0, power: float = 1.0):
        self.g = grid
        m = 2 * grid
        r = np.fft.fftfreq(m) * m  # signed cell offsets 0, 1, ..., -1
        dx, dy, dz = np.meshgrid(r, r, r, indexing="ij")
        q = (dx**2 + dy**2 + dz**2 + soft**2) ** -power
        self.kernels = [np.fft.rfftn(d * q) for d in (dx, dy, dz)]

    def __call__(self, p: np.ndarray, weight: np.ndarray) -> np.ndarray:
        g = self.g
        m = 2 * g
        lo = p.min(0)
        span = (p.max(0) - lo).max() * 1.0001 + 1e-9
        cell = span / (g - 1)
        u = (p - lo) / cell
        i0 = np.clip(np.floor(u).astype(np.int64), 0, g - 2)
        f = u - i0
        flat = np.zeros(m**3)
        corners = []
        for cx in (0, 1):
            wx = f[:, 0] if cx else 1 - f[:, 0]
            for cy in (0, 1):
                wy = f[:, 1] if cy else 1 - f[:, 1]
                for cz in (0, 1):
                    wz = f[:, 2] if cz else 1 - f[:, 2]
                    idx = ((i0[:, 0] + cx) * m + (i0[:, 1] + cy)) * m + (i0[:, 2] + cz)
                    w = wx * wy * wz
                    corners.append((idx, w))
                    flat += np.bincount(idx, weights=w * weight, minlength=flat.size)
        spectrum = np.fft.rfftn(flat.reshape(m, m, m))
        out = np.zeros_like(p)
        for axis, kernel in enumerate(self.kernels):
            field = np.fft.irfftn(spectrum * kernel, s=(m, m, m)).reshape(-1)
            for idx, w in corners:
                out[:, axis] += field[idx] * w
        return out


def layout_core(graph: sp.csr_matrix, start: np.ndarray, steps: int, log) -> np.ndarray:
    """LinLog-style refinement: every link pulls with a constant force (summed, divided by the square
    root of the AS's link weight), the grid push falls off as 1/distance, a weak pull to the centre keeps
    loose parts near. Push and centre pull are set relative to the mean pull, so no tuning of absolute
    units is needed; the scale is reset to RMS radius 1 after each step."""
    n = graph.shape[0]
    graph = graph.tocsr()
    graph.sort_indices()
    deg = np.asarray(graph.sum(1)).ravel()
    root = np.sqrt(deg)
    row = np.repeat(np.arange(n), np.diff(graph.indptr))
    col, w = graph.indices, graph.data
    rep = Repulsion(GRID, power=1.0)
    ones = np.ones(n)
    p = start.copy()
    for step in range(steps):
        t = step / max(steps - 1, 1)
        d = p[col] - p[row]
        length = np.sqrt((d**2).sum(1)) + 1e-4
        unit = sp.csr_matrix((w / length, col, graph.indptr), shape=graph.shape)
        attract = (unit @ p - np.asarray(unit.sum(1)) * p) / root[:, None]
        push = rep(p, ones)
        a = np.sqrt((attract**2).sum(1).mean())
        b = np.sqrt((push**2).sum(1).mean())
        move = attract + push * (PUSH * a / max(b, 1e-12)) - CENTRE * a * p
        p = p + (0.5 - 0.45 * t) * move * (0.05 / max(a, 1e-12))
        p -= p.mean(0)
        p /= np.sqrt((p**2).sum(1).mean())
        if step % 50 == 0 or step == steps - 1:
            log(f"  step {step}: mean pull {a:.4f}")
    return p


def place_leaves(p: np.ndarray, leaves: np.ndarray, parent: np.ndarray, asn: np.ndarray, unit: float) -> None:
    """Each leaf in a small ball around its only neighbour (Vogel spiral directions, cube-root radii,
    so the ball is evenly filled), ordered by ASN. Ball radius grows with the cube root of the count."""
    golden = math.pi * (3 - math.sqrt(5))
    order = np.lexsort((asn[leaves], parent))
    leaves, parent = leaves[order], parent[order]
    starts = np.r_[0, np.flatnonzero(np.diff(parent)) + 1]
    counts = np.diff(np.r_[starts, len(parent)])
    rank = np.arange(len(parent)) - np.repeat(starts, counts)
    total = np.repeat(counts, counts)
    s = (rank + 0.5) / total
    z = 1 - 2 * s
    ring = np.sqrt(np.maximum(1 - z**2, 0))
    phi = rank * golden
    direction = np.c_[ring * np.cos(phi), ring * np.sin(phi), z]
    radius = unit * np.cbrt(total) * np.cbrt((rank + 0.5) / total)
    p[leaves] = p[parent] + direction * radius[:, None]


def compress_radius(p: np.ndarray, centre: np.ndarray, power: float = RADIAL_POWER) -> np.ndarray:
    """Display choice: distance from the centre r -> r**power (power < 1). It keeps every direction and
    the order of distances, opens up the dense core of transit networks and pulls far outliers in."""
    d = p - centre
    r = np.linalg.norm(d, axis=1)
    out = d * (np.maximum(r, 1e-12) ** (power - 1))[:, None]
    return out / np.percentile(np.linalg.norm(out, axis=1), 99)


def geo_vectors(lat: np.ndarray, lon: np.ndarray) -> np.ndarray:
    la, lo = np.radians(lat), np.radians(lon)
    return np.c_[np.cos(la) * np.cos(lo), np.sin(la), -np.cos(la) * np.sin(lo)]


def face_geography(p: np.ndarray, lat: np.ndarray, lon: np.ndarray) -> np.ndarray:
    """Kabsch: the proper rotation R that best maps the layout onto the anchors' directions."""
    ok = np.isfinite(lat)
    x = p[ok] / np.maximum(np.linalg.norm(p[ok], axis=1, keepdims=True), 1e-9)
    y = geo_vectors(lat[ok], lon[ok])
    h = x.T @ y
    u, _, vt = np.linalg.svd(h)
    dmat = np.eye(3)
    dmat[2, 2] = np.sign(np.linalg.det(vt.T @ u.T))
    r = vt.T @ dmat @ u.T
    return p @ r.T


# ── Orders ───────────────────────────────────────────────────────────────────


def reveal_order(n: int, a: np.ndarray, b: np.ndarray, hops: np.ndarray, cone: np.ndarray, asn: np.ndarray, start: int):
    """Breadth-first from AS15169. Ring 1 by customer cone (largest first). Each later ring by the
    earliest revealed neighbour in the ring before, then cone, then ASN."""
    rank = np.full(n, -1, np.int64)
    rank[start] = 0
    ring1 = np.flatnonzero(hops == 1)
    ring1 = ring1[np.lexsort((asn[ring1], -cone[ring1]))]
    rank[ring1] = np.arange(1, len(ring1) + 1)
    nxt = len(ring1) + 1
    for h in range(2, hops.max() + 1):
        members = np.flatnonzero(hops == h)
        # earliest revealed neighbour in ring h-1
        best = np.full(n, np.iinfo(np.int64).max)
        for x, y in ((a, b), (b, a)):
            m = (hops[x] == h) & (hops[y] == h - 1)
            np.minimum.at(best, x[m], rank[y[m]])
        members = members[np.lexsort((asn[members], -cone[members], best[members]))]
        rank[members] = np.arange(nxt, nxt + len(members))
        nxt += len(members)
    assert (rank >= 0).all() and len(np.unique(rank)) == n
    return rank


def edge_tiers(nodes, edges):
    """0: each AS's link to its provider with the largest cone (a tree of the hierarchy);
    1: other provider-customer links; 2: peer links seen in BGP; 3: peer links only from looking glasses."""
    a, b, p2c, mlp = edges["a"], edges["b"], edges["p2c"], edges["mlp_only"]
    cone, asn = nodes["cone"], nodes["asn"]
    tier = np.where(p2c, 1, np.where(mlp, 3, 2)).astype(np.int8)
    idx = np.flatnonzero(p2c)
    # for each customer b, the provider a with the largest cone (ties: smaller ASN)
    order = idx[np.lexsort((asn[a[idx]], -cone[a[idx]], b[idx]))]
    first = np.r_[True, b[order][1:] != b[order][:-1]]
    tier[order[first]] = 0
    return tier


def country_spread(p: np.ndarray, nodes) -> dict:
    """RMS distance of a country's ASes from their own mean, divided by the RMS distance of all ASes from
    the overall mean. 1: spread like the whole graph; small: grouped. The layout never saw countries."""
    whole = np.sqrt(((p - p.mean(0)) ** 2).sum(1).mean())
    country = np.array([r["country"] for r in nodes["rows"]])
    codes, counts = np.unique(country[country != ""], return_counts=True)
    out = {}
    for code in codes[np.argsort(-counts)][:12]:
        q = p[country == code]
        out[str(code)] = round(float(np.sqrt(((q - q.mean(0)) ** 2).sum(1).mean()) / whole), 3)
    return out


# ── Previews ─────────────────────────────────────────────────────────────────


PALETTE = {"US": (1, .35, .3), "BR": (.3, 1, .4), "RU": (.4, .6, 1), "ID": (1, .9, .3), "IN": (1, .55, .1),
           "DE": (.3, 1, 1), "GB": (1, .6, .8), "PL": (.9, .4, 1)}


def preview(p: np.ndarray, colour: np.ndarray, path: Path, size: int = 900) -> None:
    """Two orthographic views (x-y, x-z), additive points; only to check the layout by eye."""
    from PIL import Image

    img = np.zeros((size, 2 * size, 3))
    lim = np.percentile(np.linalg.norm(p, axis=1), 99.5) * 1.05
    for k, (i, j) in enumerate(((0, 1), (0, 2))):
        u = ((p[:, i] / lim + 1) / 2 * (size - 1)).astype(int)
        v = ((1 - (p[:, j] / lim + 1) / 2) * (size - 1)).astype(int)
        ok = (u >= 0) & (u < size) & (v >= 0) & (v < size)
        np.add.at(img, (v[ok], u[ok] + k * size), colour[ok])
    img = 1 - np.exp(-img * 2.5)
    Image.fromarray((img * 255).astype(np.uint8)).save(path)


# ── Binary files (prototype) ─────────────────────────────────────────────────


class Pack:
    """As Part 07's catalogue (scripts/part-07/prepare_orbits.py): magic, length of the header (32 bits,
    low byte first), header (JSON), columns. A column of numbers holds whole numbers of 1 to 4 bytes,
    the highest byte of all rows first; value = offset + scale × number. Byte planes compress better."""

    def __init__(self, magic: bytes, header: dict):
        self.magic = magic
        self.header = header | {"columns": {}}
        self.body = bytearray()

    def numbers(self, name, values, size, scale=1, offset=0, missing=None):
        values = np.asarray(values, float)
        ints = np.rint((values - offset) / scale)
        if missing is not None:
            ints = np.where(np.isnan(values), missing, ints)
        ints = ints.astype(np.int64)
        if ints.min() < 0 or ints.max() >= 1 << (8 * size):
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
        data = self.magic + len(head).to_bytes(4, "little") + head + bytes(self.body)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)
        packed = gzip.compress(data, compresslevel=9, mtime=0)
        (path.parent / (path.name + ".gz")).write_bytes(packed)
        return {"bytes": len(data), "gzip": len(packed)}


CITATION = ("The CAIDA UCSD AS Relationships Dataset, 2026-12-01 (serial-2); The CAIDA UCSD AS Organizations "
            "Dataset, 2026-12-01; https://catalog.caida.org/dataset/as_relationships_serial_2")


def link_table(nodes, edges, rank, tier):
    """Each link once, from the earlier revealed AS (row) to the later one (target).
    code: bits 0-1 type seen from the row AS (0 peer, 1 row is provider, 2 row is customer),
    bit 2 only from looking glasses, bits 3-4 tier."""
    ra, rb = rank[edges["a"]], rank[edges["b"]]
    lo, hi = np.minimum(ra, rb), np.maximum(ra, rb)
    kind = np.where(edges["p2c"], np.where(ra < rb, 1, 2), 0)
    code = kind | (edges["mlp_only"].astype(np.int64) << 2) | (tier.astype(np.int64) << 3)
    order = np.lexsort((hi, lo))
    return lo[order], hi[order], code[order]


def varint(values: np.ndarray) -> bytes:
    out = bytearray()
    for v in values.tolist():
        while v >= 128:
            out.append((v & 127) | 128)
            v >>= 7
        out.append(v)
    return bytes(out)


def write_all(nodes, edges, p, rank, tier, log):
    n = len(rank)
    order = np.argsort(rank)  # file row k holds AS order[k]
    rows = [nodes["rows"][i] for i in order]
    countries = sorted({r["country"] for r in rows})
    cindex = {c: k for k, c in enumerate(countries)}
    lim = float(np.abs(p).max()) * 1.0001
    google_orgs = {r["org_id"] for r in nodes["rows"] if r["org_id"] and "google" in r["org_name"].lower()}
    flags = np.array([(1 if r["org_id"] in google_orgs else 0) for r in rows], np.int64)
    sizes = {}
    lo, hi, code = link_table(nodes, edges, rank, tier)
    tiers = {str(k): int((tier == k).sum()) for k in range(4)}
    base = {"snapshot": "2026-12-01", "citation": CITATION, "count": n,
            "note": "Rows in reveal order: row 0 is AS15169, then its neighbours, then breadth-first."}

    # 1. Nodes: everything needed to draw and to inspect, without names
    pack = Pack(b"HWAS", base | {"file": "nodes", "countries": countries,
                                  "flags": {"1": "organisation name contains Google"}})
    pack.numbers("asn", nodes["asn"][order], 3)
    for axis, name in enumerate("xyz"):
        pack.numbers(name, p[order, axis], 2, scale=2 * lim / 65535, offset=-lim)
    pack.numbers("lat", nodes["lat"][order], 2, scale=180 / 65534, offset=-90, missing=65535)
    pack.numbers("lon", nodes["lon"][order], 2, scale=360 / 65534, offset=-180, missing=65535)
    pack.numbers("hops", nodes["hops"][order], 1)
    pack.numbers("cone", nodes["cone"][order], 3)
    pack.numbers("providers", nodes["providers"][order], 2)
    pack.numbers("customers", nodes["customers"][order], 2)
    pack.numbers("peers", nodes["peers"][order], 2)
    pack.numbers("country", [cindex[r["country"]] for r in rows], 1)
    pack.numbers("flags", flags, 1)
    sizes["as-nodes.bin"] = pack.write(BIN / "as-nodes.bin")

    # 2. Links: CSR in reveal order, targets as differences inside each row
    counts = np.bincount(lo, minlength=n)
    first = np.r_[True, lo[1:] != lo[:-1]]
    delta = np.where(first, hi - lo, np.r_[0, np.diff(hi)])
    pack = Pack(b"HWAS", base | {"file": "links", "links": int(len(lo)), "tiers": tiers,
                                  "code": "bits 0-1: 0 peer, 1 row AS is provider, 2 row AS is customer; bit 2: only from route-server looking glasses; bits 3-4: tier (0 tree to largest provider, 1 other provider links, 2 peers seen in BGP, 3 peers only from looking glasses)",
                                  "target": "first target of a row = row + delta, then previous target + delta"})
    pack.numbers("count", counts, 2)
    pack.numbers("delta", delta, 3)
    pack.numbers("code", code, 1)
    sizes["as-links.bin"] = pack.write(BIN / "as-links.bin")
    # alternatives, only measured
    alt = {}
    for label, blob in (("delta as LEB128 varint", varint(delta)), ("target as 3 byte planes", b"".join(((hi >> s) & 255).astype(np.uint8).tobytes() for s in (16, 8, 0))),
                        ("pairs as Uint32 little endian", np.c_[lo, hi].astype("<u4").tobytes())):
        alt[label] = {"bytes": len(blob), "gzip": len(gzip.compress(blob, 9, mtime=0))}
    sizes["link encodings (targets only)"] = alt

    # 3. Names, loaded when the visitor searches or selects
    org_ids = sorted({r["org_id"] for r in rows if r["org_id"]})
    oindex = {o: k + 1 for k, o in enumerate(org_ids)}  # 0: no organisation
    org_name = {r["org_id"]: r["org_name"] for r in rows}
    pack = Pack(b"HWAS", base | {"file": "names", "organisations": len(org_ids) + 1})
    pack.texts("as_name", [r["as_name"] for r in rows])
    pack.numbers("org", [oindex.get(r["org_id"], 0) for r in rows], 3)
    pack.texts("org_name", [""] + [org_name[o] for o in org_ids])
    sizes["as-names.bin"] = pack.write(BIN / "as-names.bin")

    # 4. Opening: AS15169 and its neighbours, with names and the links among them
    k = int((nodes["hops"] <= 1).sum())
    sel = order[:k]
    inside = hi < k
    pack = Pack(b"HWAS", base | {"file": "open", "count": k, "links": int(inside.sum()), "countries": countries})
    pack.numbers("asn", nodes["asn"][sel], 3)
    for axis, name in enumerate("xyz"):
        pack.numbers(name, p[sel, axis], 2, scale=2 * lim / 65535, offset=-lim)
    pack.numbers("lat", nodes["lat"][sel], 2, scale=180 / 65534, offset=-90, missing=65535)
    pack.numbers("lon", nodes["lon"][sel], 2, scale=360 / 65534, offset=-180, missing=65535)
    pack.numbers("cone", nodes["cone"][sel], 3)
    pack.numbers("country", [cindex[nodes["rows"][i]["country"]] for i in sel], 1)
    pack.numbers("from", lo[inside], 2)
    pack.numbers("to", hi[inside], 2)
    pack.numbers("code", code[inside], 1)
    pack.texts("as_name", [nodes["rows"][i]["as_name"] for i in sel])
    pack.texts("org_name", [nodes["rows"][i]["org_name"] for i in sel])
    sizes["as-open.bin"] = pack.write(BIN / "as-open.bin")

    total = sum(v["gzip"] for key, v in sizes.items() if key.endswith(".bin"))
    sizes["total gzip"] = total
    (BIN / "sizes.json").write_text(json.dumps(sizes, indent=1) + "\n")
    log("binary files: " + json.dumps(sizes))


def read_pack(path: Path):
    """Reader of the container, as the browser would do it (see src/lib/space/catalog.ts)."""
    data = path.read_bytes()
    size = int.from_bytes(data[4:8], "little")
    header = json.loads(data[8:8 + size])
    body = data[8 + size:]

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
        return body[c["at"]:c["at"] + c["length"]].decode().split("\n")

    return header, numbers, texts


def verify(nodes, edges, p, rank, tier, log):
    """Read the files back and compare with the inputs: same ASes, positions within one step of the
    quantisation, the same set of links with the same codes."""
    n = len(rank)
    order = np.argsort(rank)
    header, numbers, texts = read_pack(BIN / "as-nodes.bin")
    assert (numbers("asn", n).astype(np.int64) == nodes["asn"][order]).all()
    for axis, name in enumerate("xyz"):
        step = header["columns"][name]["scale"]
        assert np.abs(numbers(name, n) - p[order, axis]).max() <= step
    lat = numbers("lat", n)
    assert np.array_equal(np.isnan(lat), np.isnan(nodes["lat"][order]))
    header, numbers, _ = read_pack(BIN / "as-links.bin")
    m = header["links"]
    counts = numbers("count", n).astype(np.int64)
    delta = numbers("delta", m).astype(np.int64)
    code = numbers("code", m).astype(np.int64)
    row = np.repeat(np.arange(n), counts)
    first = np.r_[0, np.cumsum(counts)[:-1]]
    csum = np.cumsum(delta)
    target = row + csum - np.repeat(np.r_[0, csum][first], counts)  # differences summed inside each row
    lo, hi, code0 = link_table(nodes, edges, rank, tier)
    assert np.array_equal(row, lo) and np.array_equal(target, hi) and np.array_equal(code, code0)
    header, numbers, texts = read_pack(BIN / "as-names.bin")
    names = texts("as_name")
    assert len(names) == n and names[0] == nodes["rows"][order[0]]["as_name"]
    log("verify: files read back equal the inputs")


# ── Main ─────────────────────────────────────────────────────────────────────


def main():
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--steps", type=int, default=STEPS)
    parser.add_argument("--no-write", action="store_true", help="only the layout and previews")
    args = parser.parse_args()
    t0 = time.time()

    def log(msg):
        print(f"[{time.time() - t0:7.1f}s] {msg}", flush=True)

    nodes, edges = load()
    n = len(nodes["asn"])
    a, b = edges["a"], edges["b"]
    log(f"read {n} ASes and {len(a)} links")
    w = np.where(edges["mlp_only"], MLP_WEIGHT, 1.0)
    full = sp.coo_matrix((np.r_[w, w], (np.r_[a, b], np.r_[b, a])), shape=(n, n)).tocsr()
    degree = np.diff(full.indptr)
    leaves = np.flatnonzero(degree == 1)
    core = np.flatnonzero(degree > 1)
    pos_in_core = np.full(n, -1)
    pos_in_core[core] = np.arange(len(core))
    graph = full[core][:, core].tocsr()
    log(f"core graph: {len(core)} ASes, {graph.nnz // 2} links; {len(leaves)} leaves")

    start_node = int(pos_in_core[int(np.argmax(degree))])
    x0 = pivot_mds(graph, start_node, PIVOTS)
    log("pivot MDS done")
    pc = layout_core(graph, x0, args.steps, log)
    log("core layout done")

    p = np.zeros((n, 3))
    p[core] = pc
    parent = full[leaves].indices  # one neighbour each
    place_leaves(p, leaves, parent, nodes["asn"], LEAF)
    p = compress_radius(p, np.median(p[core], axis=0))
    p = face_geography(p, nodes["lat"], nodes["lon"])
    log("leaves placed and layout turned to face the anchors")

    LAYOUT.mkdir(parents=True, exist_ok=True)
    country = [r["country"] for r in nodes["rows"]]
    preview(p, np.array([PALETTE.get(c, (.55, .55, .6)) for c in country]) * 0.3, LAYOUT / "preview-countries.png")
    ring_colour = np.array([(1, 1, 1), (1, .8, .2), (1, .3, .3), (.3, .6, 1), (.4, 1, .5), (.8, .4, 1), (.8, .4, 1), (.8, .4, 1)])
    preview(p, ring_colour[nodes["hops"]] * 0.3, LAYOUT / "preview-hops.png")
    start = int(np.flatnonzero(nodes["asn"] == GOOGLE)[0])
    rank = reveal_order(n, a, b, nodes["hops"], nodes["cone"], nodes["asn"], start)
    tier = edge_tiers(nodes, edges)
    np.savez_compressed(LAYOUT / "layout.npz", asn=nodes["asn"], position=p.astype(np.float32), rank=rank, tier=tier)
    radius = np.linalg.norm(p, axis=1)
    stats = {
        "seconds": round(time.time() - t0, 1),
        "core": int(len(core)),
        "leaves": int(len(leaves)),
        "tiers": {str(k): int((tier == k).sum()) for k in range(4)},
        "radius_by_cone": {
            label: round(float(np.median(radius[m])), 3)
            for label, m in (("cone 1", nodes["cone"] == 1), ("cone 2-9", (nodes["cone"] > 1) & (nodes["cone"] < 10)),
                             ("cone 10-999", (nodes["cone"] >= 10) & (nodes["cone"] < 1000)), ("cone ≥1000", nodes["cone"] >= 1000))
        },
        "google_radius": round(float(radius[start]), 3),
        "country_spread": country_spread(p, nodes),
        "peak_memory_mb": round(resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1024),
    }
    (LAYOUT / "stats.json").write_text(json.dumps(stats, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    log(json.dumps(stats, ensure_ascii=False))
    if not args.no_write:
        write_all(nodes, edges, p, rank, tier, log)
        verify(nodes, edges, p, rank, tier, log)
    log("done")


if __name__ == "__main__":
    main()
