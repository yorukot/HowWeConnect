"""Turns the cable records into the lines the globe draws.

Where an openly licensed chart gives the real route, that is used. Everywhere else the sea
route is computed: the cheapest path through water between the two landings, which prefers
deep water and never crosses land. Computed routes are approximate and marked as such.

Reads   data/raw/cables/<region>.json and merge.json (through merge_cables.py), routes.geojson,
        route-names.json
Writes  src/lib/data/network.json (lines), src/lib/data/cables.json (details, loaded on demand),
        src/lib/data/cable-facts.json (totals for the texts)
        data/processed/cable-report.json (what could not be done, for review), unmatched-routes.json
Run:    .venv/bin/python scripts/data/build_cables.py
Trial:  … build_cables.py --regions europe gaps --out .work/cables/trial

Routes are kept in data/raw/cache/cable-routes.json, so that only new or changed ones are
calculated again.
"""

import argparse
import gzip
import hashlib
import inspect
import json
import math
import pathlib
import re
import sys
from concurrent.futures import ProcessPoolExecutor

import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt, label, map_coordinates
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import dijkstra
from scipy.spatial import cKDTree
from skimage.graph import MCP_Geometric

import land
import places
import trunks
from merge_cables import IDS, RAW, REGIONS, merged, names, words, slug

ROOT = land.ROOT
CACHE = ROOT / "data/raw/cache/cable-routes.json"
R_KM = 6371.0
STRIPS = "bc-tenures"  # its lines are strips of seabed, see fetch_bc_strips.py
SHORT_KM = 30  # below this length a cable is stored to the metre
WORKERS = 12  # about 1.5 GB for the maps together, and up to 400 MB each
W, H = 21600, 10800  # one arc-minute, as ETOPO
# With cells up to this size a plan uses the coastline itself.
FINE_KM = 2.2

# ── Geometry on the sphere ───────────────────────────────────────────────────


def unit(lat, lon):
    lat, lon = np.radians(lat), np.radians(lon)
    return np.stack([np.cos(lat) * np.cos(lon), np.cos(lat) * np.sin(lon), np.sin(lat)], -1)


def latlon(p):
    p = np.asarray(p)
    return np.degrees(np.arcsin(np.clip(p[..., 2] / np.linalg.norm(p, axis=-1), -1, 1))), np.degrees(np.arctan2(p[..., 1], p[..., 0]))


def angle(a, b):
    return 2 * np.arcsin(np.clip(np.linalg.norm(np.asarray(a) - np.asarray(b), axis=-1) / 2, 0, 1))


def length_km(points):
    return float(np.sum(angle(points[:-1], points[1:])) * R_KM)


def arc(a, b, step_km):
    """Points along the great circle from a to b, both included."""
    w = float(angle(a, b))
    n = max(1, math.ceil(w * R_KM / step_km))
    if w < 1e-9:
        return np.array([a, b])
    t = np.linspace(0, 1, n + 1)[:, None]
    return (np.sin((1 - t) * w) * a + np.sin(t * w) * b) / math.sin(w)


# ── The sea ──────────────────────────────────────────────────────────────────

SEA = {}
WATER, DEPTH = 0, 1
# Water on the map that is too shallow for a cable ship, as latitudes and longitudes.
CLOSED = {"Adam's Bridge": [(9.37, 78.85), (9.29, 79.05), (9.28, 79.20), (9.15, 79.45), (9.10, 79.72), (9.0, 79.9), (8.87, 80.1)]}
# Narrow straits with strong currents or a nature reserve. Cables that have no business there
# go around them if the way is at most this many kilometres longer.
AVOIDED = {
    "Messina": (250, [(38.25, 15.5), (38.26, 15.85)]),
    "Bonifacio": (250, [(41.45, 9.2), (41.2, 9.25)]),
}


def beside(line, lat, lon):
    """Kilometres from points to a line on the map; exact enough for a short one."""
    out = np.full(np.shape(lat), np.inf, np.float32)
    k = math.cos(math.radians(line[0][0]))
    for (a, b), (c, d) in zip(line, line[1:]):
        x, y, u, v = (lon - b) * k, lat - a, (d - b) * k, c - a
        t = np.clip((x * u + y * v) / (u * u + v * v), 0, 1)
        out = np.minimum(out, np.hypot(x - t * u, y - t * v) * 111.2)
    return out


def load_sea():
    """Share of water and depth on the one-minute grid, plus coarser versions of both."""
    cache = ROOT / "data/raw/cache/sea-1min.npz"
    if cache.exists():
        z = np.load(cache)
        water, depth = z["water"], z["depth"]
    else:
        fine = np.concatenate([land.mask((-180, n - 22.5, 180, n), W * 2, H * 2 // 8) for n in np.arange(90, -90, -22.5)])
        water = np.uint8(255 - fine.reshape(H, 2, W, 2).mean((1, 3)) * 255)
        Image.MAX_IMAGE_PIXELS = None
        h = np.asarray(Image.open(ROOT / "data/raw/cache/etopo2022_60s_surface.tif"), np.float32)
        depth = np.uint16(np.clip(-h, 0, 11000))
        np.savez_compressed(cache, water=water, depth=depth)
    # The finest level stays in whole numbers, 255 for open water, because it fills 700 MB as it is.
    levels = [(water, depth)]
    for _ in range(4):
        w, d = levels[-1]
        h2, w2 = w.shape[0] // 2 * 2, w.shape[1] // 2 * 2
        shape = (h2 // 2, 2, w2 // 2, 2)
        levels.append(tuple(x[:h2, :w2].reshape(shape).mean((1, 3), dtype=np.float32) for x in (w, d)))
    for line in CLOSED.values():
        for n, (w, _) in enumerate(levels):
            k = 60 / 2**n
            (a, b), (c, d) = np.min(line, 0) - 0.5, np.max(line, 0) + 0.5
            i, j = np.mgrid[int((90 - c) * k) : int((90 - a) * k), int((b + 180) * k) : int((d + 180) * k)]
            i, j = i.ravel(), j.ravel()
            near = beside(line, 90 - (i + 0.5) / k, (j + 0.5) / k - 180) < max(3, 111 / k)
            w[i[near], j[near]] = 0
    SEA["levels"] = levels


def sample(layer, lat, lon, level):
    """Depth in metres, or the share of water from 0 to 1."""
    k = 2**level
    y = (90 - lat) * 60 / k - 0.5
    x = (lon + 180) * 60 / k - 0.5
    return map_coordinates(SEA["levels"][level][layer], [y, x], order=1, mode="grid-wrap", output=np.float32) / (1 if layer else 255)


class Water:
    """
    The share of water along one route. Where the route was planned closely it comes from the
    coastline itself, drawn at the scale of the plan, so that narrow inlets are open and small
    islands are not overlooked. Elsewhere it comes from the one-minute grid.
    """

    def __init__(self):
        self.patches = []

    def draw(self, lat, lon, cell_km):
        mid = math.degrees(math.atan2(np.sin(np.radians(lon)).mean(), np.cos(np.radians(lon)).mean()))
        off = (lon - mid + 180) % 360 - 180
        pad = 3 * cell_km / 111
        box = (mid + float(off.min()) - 3 * pad, float(lat.min()) - pad, mid + float(off.max()) + 3 * pad, float(lat.max()) + pad)
        k = math.cos(math.radians((box[1] + box[3]) / 2))
        w = int(np.clip((box[2] - box[0]) * 111.2 * k / cell_km, 8, 3000))
        h = int(np.clip((box[3] - box[1]) * 111.2 / cell_km, 8, 3000))
        dry = land.mask(box, w * 2, h * 2).reshape(h, 2, w, 2).mean((1, 3), dtype=np.float32)
        patch = (box, cell_km, 1 - dry)
        self.patches.append(patch)
        return patch

    @staticmethod
    def read(patch, lat, lon):
        (west, south, east, north), _, wet = patch
        h, w = wet.shape
        x = ((lon - (west + east) / 2 + 180) % 360 - 180 + (east - west) / 2) / (east - west) * w - 0.5
        y = (north - lat) / (north - south) * h - 0.5
        inside = (x > -0.5) & (x < w - 0.5) & (y > -0.5) & (y < h - 0.5)
        x, y = (np.clip(v[inside], 0, n - 1) for v, n in ((x, w), (y, h)))
        return inside, map_coordinates(wet, [y, x], order=1, output=np.float32)

    def share(self, points):
        lat, lon = latlon(points)
        out, open_ = np.empty(lat.shape, np.float32), np.ones(lat.shape, bool)
        # The closest drawing of a place decides.
        for patch in sorted(self.patches, key=lambda q: q[1]):
            at = np.flatnonzero(open_)
            if not len(at):
                return out
            inside, wet = self.read(patch, lat[at], lon[at])
            out[at[inside]] = wet
            open_[at[inside]] = False
        out[open_] = sample(WATER, lat[open_], lon[open_], 0)
        return out


def noise(seed, lat, lon):
    """Smooth variation, different for each cable, so that neighbours do not lie on one line."""
    rng = np.random.default_rng(seed)
    p = unit(lat, lon)
    out = np.zeros(lat.shape)
    for f in (9, 17, 31):
        for _ in range(3):
            v = rng.normal(size=3)
            out += np.sin(f * (p @ (v / np.linalg.norm(v))) + rng.uniform(0, 6.3)) / 3
    return out / 1.7


# ── Cheapest path ────────────────────────────────────────────────────────────


def plan(a, b, seed, cell_km, margin, guides, sea, limit_km):
    """
    Cheapest path from a to b on a grid laid along their great circle. The grid is an oblique
    Mercator projection, which keeps angles, so a cell's cost only needs its local scale.
    Both ends may be up to `limit_km` from the sea that joins them.
    """
    w = float(angle(a, b))
    ex = a / np.linalg.norm(a)
    ez = np.cross(a, b)
    ez = ez / np.linalg.norm(ez) if np.linalg.norm(ez) > 1e-9 else np.array([0, 0, 1.0])
    ey = np.cross(ez, ex)
    cell = cell_km / R_KM
    reach = max(margin, 12 * cell)
    u = np.arange(-reach, w + reach, cell)
    span = min(max(margin, 12 * cell), math.radians(74))
    v_max = math.asinh(math.tan(span))
    v = np.arange(-v_max, v_max + cell, cell)
    U, V = np.meshgrid(u, v)
    lat_ = np.arctan(np.sinh(V))
    c = np.cos(lat_)
    P = (c * np.cos(U))[..., None] * ex + (c * np.sin(U))[..., None] * ey + np.sin(lat_)[..., None] * ez
    lat, lon = latlon(P)
    level = int(np.clip(round(math.log2(max(cell_km / 1.85, 1))), 0, 4))
    close = cell_km <= FINE_KM
    if close:
        inside, found = Water.read(sea.draw(lat, lon, cell_km), lat, lon)
        wet = np.zeros(lat.shape, np.float32)
        wet[inside] = found
    else:
        wet = sample(WATER, lat, lon, level)
    for line in CLOSED.values():
        wet[beside(line, lat, lon) < 3 + cell_km] = 0
    deep = sample(DEPTH, lat, lon, level)
    cost = 1 + 1.1 * np.exp(-deep / 120) + 0.35 * np.exp(-deep / 1200)
    cost *= 1 + 5 * np.clip(1 - wet, 0, 1) ** 2
    cost *= np.exp(0.16 * noise(seed, lat, lon))
    # Keep a little way off the coast where there is room.
    shut = wet < (0.5 if close else 0.45 if level == 0 else 0.22)
    cost += 1.6 * np.exp(-distance_transform_edt(~shut) * cell_km / 14)
    if len(guides):
        # A published chart beats any calculation: its line is cheap, even through narrow places.
        x, y, z = guides @ ex, guides @ ey, guides @ ez
        gi = np.round((np.arcsinh(z / np.hypot(x, y)) - v[0]) / cell).astype(int)
        gj = np.round((np.arctan2(y, x) - u[0]) / cell).astype(int)
        inside = (gi >= 0) & (gi < len(v)) & (gj >= 0) & (gj < len(u))
        if inside.any():
            far = np.ones(shut.shape, bool)
            far[gi[inside], gj[inside]] = False
            shut &= far
            cost *= 1 - 0.9 * np.exp(-((distance_transform_edt(far) * cell_km / (cell_km + 1.5)) ** 2))
    for extra, line in AVOIDED.values():
        half = max(2, 0.8 * cell_km)
        cost += extra / (2 * half) * (beside(line, lat, lon) < half)
    cost = np.where(shut, -1, cost * c)

    def index(p):
        x, y, z = p @ ex, p @ ey, p @ ez
        i = round((math.asinh(z / math.hypot(x, y)) - v[0]) / cell)
        j = round((math.atan2(y, x) - u[0]) / cell)
        return min(max(i, 0), cost.shape[0] - 1), min(max(j, 0), cost.shape[1] - 1)

    # A harbour may be shut off from the sea at this resolution, and a town lies behind its
    # shore, so both ends are moved to the nearest water that belongs to one connected sea.
    seas, _ = label(cost > 0, structure=np.ones((3, 3)))
    r = int(limit_km / cell_km) + 2

    def around(p):
        i, j = index(p)
        i0, j0 = max(i - r, 0), max(j - r, 0)
        return i - i0, j - j0, i0, j0, seas[i0 : i + r + 1, j0 : j + r + 1]

    near = [around(p) for p in (a, b)]
    shared = set(np.unique(near[0][4])) & set(np.unique(near[1][4])) - {0}
    if not shared:
        return None
    sizes = np.bincount(seas.ravel())
    best = max(shared, key=lambda k: sizes[k])

    def nearest(i, j, i0, j0, patch):
        ys, xs = np.nonzero(patch == best)
        k = int(np.argmin((ys - i) ** 2 + (xs - j) ** 2))
        return int(ys[k] + i0), int(xs[k] + j0)

    s, e = nearest(*near[0]), nearest(*near[1])
    mcp = MCP_Geometric(cost, fully_connected=True)
    total, _ = mcp.find_costs([s], [e])
    if not np.isfinite(total[e]):
        return None
    path = np.array(mcp.traceback(e))
    return P[path[:, 0], path[:, 1]], wet[path[:, 0], path[:, 1]], deep[path[:, 0], path[:, 1]]


def open_water(line, sea, ends=(False, False)):
    """Whether a densely sampled line stays at sea; the last 4 km before a landing may not."""
    wet = sea.share(line) > 0.55
    run = along(line)
    if ends[0]:
        wet |= run < 4
    if ends[1]:
        wet |= run > run[-1] - 4
    return bool(wet.all())


def along(points):
    """Kilometres from the start to each point."""
    return np.concatenate([[0], np.cumsum(angle(points[:-1], points[1:]) * R_KM)])


def densify(points, step_km):
    return np.concatenate([arc(x, y, step_km)[:-1] for x, y in zip(points[:-1], points[1:])] + [points[-1:]])


def straighten(points, tolerance, sea):
    """Pulls the staircase of grid steps tight without letting the line touch land."""
    out, i, last = [points[0]], 0, len(points) - 1
    while i < last:
        j = last
        while j > i + 1:
            n = np.cross(points[i], points[j])
            n = n / max(np.linalg.norm(n), 1e-12)
            if np.max(np.abs(points[i : j + 1] @ n)) * R_KM < tolerance and open_water(
                arc(points[i], points[j], 0.7), sea, (i == 0, j == last)
            ):
                break
            j = i + max(1, (j - i) * 4 // 5)
        out.append(points[j])
        i = j
    return np.array(out)


def relax(points, d, sea):
    """Lets a route of `d` km settle into gentle curves; a point that would run aground stays put."""
    p = densify(points, float(np.clip(d / 400, 0.1, 8)))
    if len(p) < 4:
        return p
    for _ in range(140):
        q = p.copy()
        q[1:-1] = (p[:-2] + p[2:]) / 4 + p[1:-1] / 2
        q /= np.linalg.norm(q, axis=1, keepdims=True)
        t = np.array([0, 0.25, 0.5, 0.75])[:, None, None]
        wet = sea.share((q[:-1] * (1 - t) + q[1:] * t).reshape(-1, 3)).reshape(4, -1).min(0)
        wet = np.minimum(np.append(wet, 1), np.insert(wet, 0, 1))
        p = np.where((wet > 0.6)[:, None], q, p)
    return p


def aground(points, sea):
    """
    Kilometres of a line that run over land, and how far its ends lie behind the shore. Landings
    are towns and stations, so the last stretch on land belongs to the cable.
    """
    line = densify(points, 0.4)
    dry, run = sea.share(line) < 0.3, along(line)
    wet = np.flatnonzero(~dry)
    if not len(wet):
        return 0.0, float(run[-1])
    i, j = wet[0], wet[-1]
    steps = np.diff(run)[i:j]
    return float(steps[dry[i + 1 : j + 1]].sum()), float(max(run[i], run[-1] - run[j]))


def thin(points, d, sea):
    """Leaves out what nobody can see: up to a kilometre at sea, less where the coast is near."""
    run = along(points)
    near = min(60, run[-1] / 2)
    i, j = int(np.searchsorted(run, near)), int(np.searchsorted(run, run[-1] - near))
    fine, coarse = float(np.clip(d / 500, 0.05, 0.25)), float(np.clip(d / 300, 0.05, 1.0))
    parts = [(points[: i + 1], fine), (points[i : j + 1], coarse), (points[j:], fine)] if i < j else [(points, fine)]
    out = [points[:1]]
    for part, km in parts:
        if len(part) < 2:
            continue
        before = aground(part, sea)[0]
        for limit in (km, km / 3, km / 10):
            kept = simplify(part, limit)
            if aground(kept, sea)[0] <= before + 0.3:
                break
        out.append(kept[1:])
    return np.concatenate(out)


def simplify(points, km):
    """Douglas–Peucker on the sphere."""
    keep = np.zeros(len(points), bool)
    keep[[0, -1]] = True
    stack = [(0, len(points) - 1)]
    while stack:
        i, j = stack.pop()
        if j <= i + 1:
            continue
        n = np.cross(points[i], points[j])
        m = np.linalg.norm(n)
        seg = points[i + 1 : j]
        d = np.abs(seg @ (n / m)) if m > 1e-9 else angle(seg, points[i])
        k = int(np.argmax(d))
        if d[k] * R_KM > km:
            keep[i + 1 + k] = True
            stack += [(i, i + 1 + k), (i + 1 + k, j)]
    return points[keep]


def snap(points, guides, sea):
    """
    Puts the stretches of a route that run beside a charted line exactly onto it. Returns the
    points and, for each, the number of the charted line it lies on, or −1.
    """
    p = densify(points, 1.0)
    away, at = zip(*(cKDTree(g).query(p) for g in guides))
    away, at = np.array(away) * R_KM, np.array(at)
    # A line is joined within 5 km and only left beyond 10, so that the route does not waver.
    on, current = np.full(len(p), -1), -1
    for i in range(len(p)):
        if current < 0 or away[current, i] > 10:
            current = int(np.argmin(away[:, i]))
            if away[current, i] > 5:
                current = -1
        on[i] = current

    def runs():
        edges = [0, *(np.flatnonzero(np.diff(on)) + 1), len(on)]
        return [(a, b - 1) for a, b in zip(edges, edges[1:])]

    # A short stretch beside a line is chance, and a short gap in it is not a detour.
    for a, b in runs():
        if on[a] < 0 and 0 < a and b < len(p) - 1 and on[a - 1] == on[b + 1] and b - a < 40:
            on[a : b + 1] = on[a - 1]
    parts = []
    for a, b in runs():
        k, part = on[a], None
        if k >= 0 and b - a >= 8:
            s, e = at[k, a], at[k, b]
            part = guides[k][s : e + 1] if e >= s else guides[k][e : s + 1][::-1]
            if len(part) < 5 or not 0.6 < length_km(part) / length_km(p[a : b + 1]) < 1.7:
                part = None
        if part is None:
            k, part = -1, p[a : b + 1]
        if parts and parts[-1][0] == k == -1:
            parts[-1] = (-1, np.concatenate([parts[-1][1], part]))
        else:
            parts.append((k, part))
    # Where the route changes over, it does so at a slant and not in a step.
    for n in range(len(parts) - 1):
        (k, a), (m, b) = parts[n], parts[n + 1]
        for cut in (15, 8, 4):
            x, y = min(cut, len(a) - 2), min(cut, len(b) - 2)
            if x > 0 and y > 0 and open_water(arc(a[-1 - x], b[y], 0.5), sea):
                parts[n], parts[n + 1] = (k, a[: len(a) - x]), (m, b[y:])
                break
    q = np.concatenate([points[:1], *(part for _, part in parts), points[-1:]])
    real = np.concatenate([[-1], *(np.full(len(part), k) for k, part in parts), [-1]])
    keep = np.concatenate([[True], angle(q[:-1], q[1:]) * R_KM > 0.05])
    return q[keep], real[keep]


def route(job):
    """
    Course between two points. A job is start, end, seed, and the charted lines of the cable as
    [source, points]. `charted` gives the share of the course that lies on lines of each source,
    `land` the kilometres over land, and `inland` how far an end lies behind the shore.
    """
    a, b, seed, charts = np.array(job[0]), np.array(job[1]), *job[2:]
    guides = [np.array(g) for _, g in charts]
    d = float(angle(a, b)) * R_KM
    sea = Water()
    points = course(a, b, d, seed, np.concatenate(guides) if guides else (), sea)
    if points is None:
        return dict(points=[a.tolist(), b.tolist()], ok=False, charted={}, land=0, inland=0)
    charted = {}
    if guides:
        points, on = snap(points, guides, sea)
        steps = angle(points[:-1], points[1:])
        for k in set(on.tolist()) - {-1}:
            source = charts[k][0]
            share = float(np.sum(steps * ((on[1:] == k) & (on[:-1] == k))) / max(np.sum(steps), 1e-12))
            charted[source] = round(charted.get(source, 0) + share, 4)
    points = thin(points, d, sea)
    over, inland = aground(points, sea)
    return dict(points=np.round(points, 7).tolist(), ok=True, charted=charted, land=round(over, 1), inland=round(inland, 1))


def search(a, b, d, seed, cell, guides, sea):
    """Widens the grid, and then how far an end may be from the sea, until there is a way."""
    for limit, margins in ((6, (0.22, 0.6, 1.25)), (20, (0.6, 1.6, 3.0)), (60, (1.0, 3.0))):
        for margin in margins:
            # A wide grid with small cells would be needlessly large.
            coarser = max(cell, d * (1 + 2 * margin) / 2500)
            found = plan(a, b, seed, coarser, max(d * margin, 55 * margin, 3 * limit) / R_KM, guides, sea, limit)
            # A path that hugs the edge of its grid may be shorter outside it.
            if found is not None and (margin >= 1.25 or length_km(found[0]) < max(d, 10) * (1 + margin * 1.6)):
                return found
    return None


def approach(points, a, seed, guides, sea):
    """Plans the way from a landing to open water once more, with the coast in detail."""
    run = along(points)
    for reach in (45, 90):
        far = np.flatnonzero((run > reach) & (sea.share(points) > 0.99))
        if not len(far) or run[-1] - run[far[0]] < reach:
            break
        i = far[0]
        for limit in (3, 10, 60):
            margin = max(25, 1.5 * limit if limit < 60 else 60)
            found = plan(a, points[i], seed, 0.3, margin / R_KM, guides, sea, limit)
            if found is not None and length_km(found[0]) < 3 * reach + 2 * limit:
                return np.concatenate([found[0], points[i + 1 :]])
    return points


def course(a, b, d, seed, guides, sea):
    """Sea route between two points, coarse first and then refined piece by piece."""
    if d < 1.2:
        return np.array([a, b])
    cell = float(np.clip(d / 420, 0.12, 16))
    found = search(a, b, d, seed, cell, guides, sea)
    if found is None:
        return None
    points, wet, deep = found
    if cell > FINE_KM:
        # Choose stations in open water some hundred kilometres apart and route between them again.
        run = along(points)
        stations, last = [points[0]], 0.0
        for i in range(1, len(points) - 1):
            if run[i] - last > 260 and wet[i] > 0.995 and deep[i] > 60 and run[-1] - run[i] > 120:
                stations.append(points[i])
                last = run[i]
        stations.append(points[-1])
        pieces = []
        for p, q in zip(stations[:-1], stations[1:]):
            dd = float(angle(p, q)) * R_KM
            for size, limit in ((max(0.45 * dd, 60), 20), (max(1.2 * dd, 200), 60)):
                fine = plan(p, q, seed, float(np.clip(dd / 260, 1.0, 2.0)), size / R_KM, guides, sea, limit)
                if fine is not None:
                    break
            else:
                return None
            pieces.append(fine[0])
        points = np.concatenate(pieces)
    if d > 130:
        points = approach(points, a, seed, guides, sea)
        points = approach(points[::-1], b, seed, guides, sea)[::-1]
    points = np.vstack([a, points, b])
    points = points[np.concatenate([[True], angle(points[:-1], points[1:]) > 1e-9])]
    points = straighten(points, float(np.clip(d / 90, 0.3, 22)), sea)
    gentle = relax(points, d, sea)
    return gentle if aground(gentle, sea)[0] < aground(points, sea)[0] + 0.5 else densify(points, max(0.5, d / 400))


# ── Assembly ─────────────────────────────────────────────────────────────────


def seed_of(name):
    return int(hashlib.sha256(name.encode()).hexdigest()[:8], 16)


def encode(points, landings=(), per=1000):
    """Parts of a degree, each point relative to the one before. Lines that end at one landing get the same end there."""
    lat, lon = latlon(np.asarray(points))
    lat, lon = np.round(lat * per).astype(int), np.round(lon * per).astype(int)
    for p in landings:
        y, x = round(p["lat"] * per), round(p["lon"] * per)
        for i in (0, -1):
            if abs(lat[i] - y) <= 1 and abs(lon[i] - x) <= 1:
                lat[i], lon[i] = y, x
    flat, py, px = [], 0, 0
    for y, x in zip(lat, lon):
        flat += [int(y - py), int(x - px)]
        py, px = y, x
    return flat


def version(*parts):
    """Changes when the code does, so that old results are not used again."""
    return hashlib.sha256("".join(map(inspect.getsource, parts)).encode()).hexdigest()


def weave():
    """The web of sea points for trunks.py, with one more in every wet corner of the coast."""
    if not SEA:
        load_sea()
    fine, coarse = SEA["levels"][0][WATER], SEA["levels"][2][WATER]
    y, x = np.nonzero((coarse > 50) & (coarse < 250))
    cells = np.stack([fine[y * 4 + i, x * 4 + j] for i in range(4) for j in range(4)])
    k = cells.argmax(0)
    good = cells.max(0) > 180
    y, x = (y * 4 + k // 4)[good], (x * 4 + k % 4)[good]
    trunks.weave(lambda lat, lon: sample(WATER, lat, lon, 0), unit, latlon, (90 - (y + 0.5) / 60, (x + 0.5) / 60 - 180))


class Results:
    """Answers of earlier runs and the workers that find the missing ones."""

    def __init__(self):
        self.known = json.loads(CACHE.read_text()) if CACHE.exists() else {}
        self.used = set()

    def of(self, what, function, jobs, code, prepare, far):
        """Results of all jobs in order. `far` sorts the long ones first; `prepare` loads what workers share."""
        keys = [hashlib.sha256((code + json.dumps(job)).encode()).hexdigest()[:24] for job in jobs]
        todo = sorted((i for i, k in enumerate(keys) if k not in self.known), key=lambda i: -far(jobs[i]))
        print(f"{what}: {len(jobs)}, of which {len(todo)} are new", flush=True)
        if todo:
            prepare()
            with ProcessPoolExecutor(WORKERS) as workers:
                for n, (i, r) in enumerate(zip(todo, workers.map(function, [jobs[i] for i in todo], chunksize=1))):
                    self.known[keys[i]] = r
                    if n % 100 == 99:
                        print(f"  {n + 1}", flush=True)
            self.save(self.known)
        self.used.update(keys)
        return [self.known[k] for k in keys]

    @staticmethod
    def save(known):
        CACHE.write_text(json.dumps(known, separators=(",", ":")))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--regions", nargs="*", default=REGIONS, help="only these files")
    parser.add_argument("--out", type=pathlib.Path, default=None, help="write everything here instead")
    args = parser.parse_args()
    cables = merged(args.regions)
    charted = charts(cables)
    results = Results()
    for c in cables:
        c["at"] = [unit(p["lat"], p["lon"]).round(8).tolist() for p in c["landings"]]
        c["pairs"] = [*zip(c["trunk"], c["trunk"][1:]), *map(tuple, c["links"])]
        c["spurs"] = {}
        for b in c["branches"]:
            pair = tuple(b["between"])
            n = next(i for i, p in enumerate(c["pairs"]) if p in (pair, pair[::-1]))
            c["spurs"].setdefault(n, []).append(b["landing"])

    def maps():
        if not SEA:
            # Loaded before the workers start, which then share them.
            load_sea()
        land.rings()

    # First where the trunks with branches run, then every section, then the spurs.
    jobs, where = [], []
    for c in cables:
        for n, spurs in c["spurs"].items():
            jobs.append([c["at"][k] for k in (*c["pairs"][n], *spurs)])
            where.append((c, n, spurs))
    stops = {}
    planning = str([CLOSED, trunks.POINTS, trunks.OFFSHORE_KM, trunks.WORTH_KM, trunks.DETOUR])
    code = planning + version(trunks.sphere, trunks.weave, trunks.from_point, trunks.walk, trunks.lead, weave)
    for (c, n, spurs), found in zip(where, results.of("trunks with branches", trunks.lead, jobs, code, weave, len)):
        stops[c["id"], n] = [(p, spurs[i]) for p, i in found]
        # A source may say where a branch begins, see `at` in merge.json.
        said = [(unit(*b["at"]).tolist(), b["landing"]) for b in c["branches"] if "at" in b and b["landing"] in spurs]
        if said:
            stops[c["id"], n] = sorted(said, key=lambda e: angle(np.array(c["at"][c["pairs"][n][0]]), np.array(e[0])))
    jobs, where = [], []
    routing = str([CLOSED, AVOIDED]) + version(sample, beside, Water, noise, plan, along, densify, open_water, straighten, relax, aground, thin,
                                               simplify, snap, route, search, approach, course)
    far = lambda job: angle(np.array(job[0]), np.array(job[1]))
    for c in cables:
        for n, (i, j) in enumerate(c["pairs"]):
            points = [c["at"][i], *(p for p, _ in stops.get((c["id"], n), [])), c["at"][j]]
            for a, b in zip(points, points[1:]):
                jobs.append((np.round(a, 8).tolist(), np.round(b, 8).tolist(), seed_of(c["id"]), guides_of(charted.get(c["id"], []), a, b)))
                where.append((c, n))
        c["lines"] = {n: [] for n in range(len(c["pairs"]))}
    for (c, n), r in zip(where, results.of("sections", route, jobs, routing, maps, far)):
        c["lines"][n].append(r)
    for c in cables:
        c["lines"] = {n: join(parts) for n, parts in c["lines"].items()}
    jobs, where = [], []
    for c in cables:
        for n, spurs in c["spurs"].items():
            passed = {k: p for p, k in stops.get((c["id"], n), [])}
            line = densify(np.array(c["lines"][n]["points"]), 10)
            for k in spurs:
                if k in passed:
                    # The trunk was led past this landing.
                    near = line[int(np.argmin(angle(line, np.array(passed[k]))))]
                    jobs.append((c["at"][k], near.round(7).tolist()))
                else:
                    jobs.append((c["at"][k], line.round(7).tolist()))
                where.append((c, n, k))
    ask = [i for i, job in enumerate(jobs) if not isinstance(job[1][0], float)]
    code = planning + version(trunks.sphere, trunks.weave, trunks.from_point, trunks.foot, weave)
    for i, at in zip(ask, results.of("ends of spurs", trunks.foot, [jobs[i] for i in ask], code, weave, lambda job: 0)):
        jobs[i] = (jobs[i][0], jobs[i][1][at])
    jobs = [(start, end, seed_of(c["id"] + "b"), guides_of(charted.get(c["id"], []), start, end)) for (c, *_), (end, start) in zip(where, jobs)]
    for (c, n, k), r in zip(where, results.of("spurs", route, jobs, routing, maps, far)):
        # A spur leaves the trunk or link number n for landing k.
        c.setdefault("leaves", {})[len(c["lines"])] = (n, k)
        c["lines"][len(c["lines"])] = r
    if not args.out:
        results.save({k: v for k, v in results.known.items() if k in results.used})
    write(in_service(cables), args.out)


def join(parts):
    """Sections of one trunk as a single line."""
    if len(parts) == 1:
        return parts[0]
    lengths = [length_km(np.array(r["points"])) for r in parts]
    charted = {}
    for r, km in zip(parts, lengths):
        for source, share in r["charted"].items():
            charted[source] = charted.get(source, 0) + share * km / sum(lengths)
    points = [p for i, r in enumerate(parts) for p in r["points"][i > 0 :]]
    return dict(points=points, ok=all(r["ok"] for r in parts), charted=charted,
                land=sum(r["land"] for r in parts), inland=max(parts[0]["inland"], parts[-1]["inland"]))


def charts(cables):
    """
    Published routes of each cable, as dense lines with their source. Names are matched exactly
    or by hand in route-names.json, which also says which lines are no cable of their own.
    """
    by_hand = json.loads((RAW / "route-names.json").read_text())
    ids = {c["id"] for c in cables}
    known = {}
    for c in cables:
        for name in names(c):
            known.setdefault(name, []).append(c["id"])
    out, missed, unnamed = {}, {}, {}
    for f in (f for file in ("routes.geojson", "routes-bc.geojson") for f in json.loads((RAW / file).read_text())["features"]):
        name, source = f["properties"].get("name") or "", f["properties"]["source"]
        g = f["geometry"]
        parts = []
        for line in [g["coordinates"]] if g["type"] == "LineString" else g["coordinates"]:
            xy = np.array(line, float)
            p = unit(xy[:, 1], xy[:, 0])
            p = p[np.concatenate([[True], angle(p[:-1], p[1:]) * R_KM > 0.01])]
            if len(p) > 1:
                parts.append(p)
        total = sum(map(length_km, parts))
        if not name:
            unnamed[source] = unnamed.get(source, 0) + total
            continue
        owners = [i for i in by_hand["names"].get(name, known.get(words(name), [])) if i in ids]
        if not owners:
            if name not in by_hand["leftOut"]:
                e = missed.setdefault(name, {"km": 0, "lines": 0, "sources": []})
                e["km"], e["lines"] = round(e["km"] + total), e["lines"] + 1
                e["sources"] = sorted({*e["sources"], source})
            continue
        for p in parts:
            if length_km(p) < 1:
                continue
            dense = np.concatenate([arc(x, y, 1.0)[:-1] for x, y in zip(p[:-1], p[1:])] + [p[-1:]])
            for i in owners:
                out.setdefault(i, []).append([source, dense.round(7).tolist()])
    (ROOT / "data/processed/unmatched-routes.json").write_text(json.dumps(
        {"named": missed, "unnamedKm": {k: round(v) for k, v in unnamed.items()}}, ensure_ascii=False, indent=1, sort_keys=True) + "\n")
    print(f"{len(missed)} names on the charts belong to no cable")
    return out


def along_strips(lines, a, b):
    """
    The part of a net of strips of seabed that leads from one point to another, as charted lines. The edge of a
    strip is stored from tip to tip, so many lines lie beside each other and only one of them is the way.
    """
    points = np.concatenate([p for _, p in lines])
    line = np.repeat(np.arange(len(lines)), [len(p) for _, p in lines])
    n = len(points)
    same = line[1:] == line[:-1]
    i = np.flatnonzero(same)
    rows, cols, cost = [i], [i + 1], [angle(points[i], points[i + 1]) * R_KM]
    # Off the strips every kilometre counts for eight, so that the way stays on them.
    near = cKDTree(points).query_pairs(3 / R_KM, output_type="ndarray")
    near = near[line[near[:, 0]] != line[near[:, 1]]]
    rows, cols, cost = rows + [near[:, 0]], cols + [near[:, 1]], cost + [0.05 + 8 * R_KM * angle(points[near[:, 0]], points[near[:, 1]])]
    tips = np.flatnonzero(np.r_[True, ~same] | np.r_[~same, True])
    beyond = False
    for k, p in ((n, a), (n + 1, b)):
        away = R_KM * angle(points, np.array(p))
        if away.min() > 100:
            # A cable to the other side of an ocean leaves the strips where they end.
            beyond = True
            rows, cols, cost = rows + [np.full(len(tips), k)], cols + [tips], cost + [away[tips]]
        else:
            rows, cols, cost = rows + [np.full(n, k)], cols + [np.arange(n)], cost + [0.05 + 8 * away]
    if not beyond:
        rows, cols, cost = [*rows, [n]], [*cols, [n + 1]], [*cost, [8 * R_KM * float(angle(np.array(a), np.array(b)))]]
    web = csr_matrix((np.concatenate(cost), (np.concatenate(rows), np.concatenate(cols))), shape=(n + 2, n + 2))
    before = dijkstra(web, directed=False, indices=n, return_predecessors=True)[1]
    way = []
    k = before[n + 1]
    while k != n:
        way.append(k)
        k = before[k]
    way = way[::-1]
    cuts = [0, *(m + 1 for m in range(len(way) - 1) if abs(way[m] - way[m + 1]) != 1 or line[way[m]] != line[way[m + 1]]), len(way)]
    pieces = [points[way[x:y]] for x, y in zip(cuts, cuts[1:]) if y > x]
    # Pieces that nearly touch are one line.
    joined = []
    for piece in pieces:
        if joined and angle(joined[-1][-1], piece[0]) * R_KM < 0.5:
            joined[-1] = np.concatenate([joined[-1], piece])
        else:
            joined.append(piece)
    return [[STRIPS, p.round(7).tolist()] for p in joined if len(p) > 2]


def guides_of(lines, a, b):
    """The charted lines for one section of a cable."""
    strips = [(s, np.array(p)) for s, p in lines if s == STRIPS]
    return [e for e in lines if e[0] != STRIPS] + (along_strips(strips, a, b) if strips else [])


def tell(regions, facts):
    """Writes the numbers into the table of the research notes."""
    path = ROOT / "research/cables/README.md"
    rows = [(k, r["cables"], r["landings"], r["landingsExact"], r["km"], r["charted"]) for k, r in sorted(regions.items())]
    rows.append(("**together**", facts["cables"], facts["landings"], facts["landingsExact"], facts["km"], facts["charted"]))
    table = ["| File | Cables | Landing points | of these exact | Drawn length | Charted |", "| --- | ---: | ---: | ---: | ---: | ---: |"]
    table += [f"| {k} | {n:,} | {l:,} | {x:,} | {km:,} km | {share:.1%} |" for k, n, l, x, km, share in rows]
    table += ["", "Landing points that cables of several files share are counted once in the last line.",
              f"For {facts['yearUnknown']} cables no source gives the year in which service began."]
    start, end = "<!-- counts:start -->", "<!-- counts:end -->"
    before, rest = path.read_text().split(start)
    path.write_text(before + start + "\n" + "\n".join(table) + "\n" + end + rest.split(end)[1])


def from_end_to_end(c):
    """
    The numbers of the landings as one meets them along the cable: from an end of the trunk to the other,
    and each branch where it leaves. Wherever the cable parts, the shorter way comes first.
    """
    course = lambda n: np.array(c["lines"][n]["points"])
    spurs, ways = {}, {}
    for m, (n, k) in c.get("leaves", {}).items():
        spurs.setdefault(n, []).append((k, course(m)))
    for n, (i, j) in enumerate(c["pairs"]):
        line = densify(course(n), 10)
        along = np.concatenate([[0], np.cumsum(angle(line[:-1], line[1:]))])
        far = float(along[-1])
        passed = sorted((float(along[np.argmin(angle(line, r[0]))]), k, length_km(r) / R_KM) for k, r in spurs.get(n, []))
        ways.setdefault(i, []).append((j, far, passed))
        ways.setdefault(j, []).append((i, far, [(far - at, k, spur) for at, k, spur in reversed(passed)]))
    seen, out = set(), []

    def walk(at, into):
        """Goes on from a landing that is already in the list. Returns how long the cable is from there."""
        ahead = []
        for to, far, passed in ways.get(at, []):
            new = [p for p in passed if p[1] not in seen]
            if to in seen and not new:
                continue
            seen.update(k for _, k, _ in new)
            branch = []
            if to not in seen:
                seen.add(to)
                branch.append(to)
                far += walk(to, branch)
            # A spur that is longer than the rest of the cable comes after it.
            before = [k for where, k, spur in new if spur <= far - where]
            ahead.append((far, [*before, *branch, *(k for _, k, _ in new if k not in before)]))
        for _, branch in sorted(ahead):
            into.extend(branch)
        return sum(far for far, _ in ahead)

    # A cable that is interrupted by land goes on at the end nearest to where it stopped.
    at = np.array([unit(p["lat"], p["lon"]) for p in c["landings"]])
    while len(out) < len(at):
        left = [k for k in range(len(at)) if k not in seen]
        ends = [k for k in left if len(ways.get(k, [])) == 1] or [k for k in left if k in ways] or left
        start = min(ends, key=lambda k: angle(at[out[-1]], at[k])) if out else ends[0]
        seen.add(start)
        out.append(start)
        walk(start, out)
    return out


def in_service(cables):
    """
    The cables without the lines that carry nothing yet. A section that is not in service has a record of its
    own with `partOf`, or it is the spur to a landing with the state "planned". The details list such sections
    with their course, but the globe does not draw them with the others.
    """
    for c in cables:
        for rank, k in enumerate(from_end_to_end(c)):
            c["landings"][k]["rank"] = rank
    whole = {c["name"]: c for c in cables if not c.get("partOf")}
    for c in whole.values():
        legs = [k for k in sorted(c["lines"]) if k not in c.get("leaves", {}) or c["landings"][c["leaves"][k][1]].get("state") != "planned"]
        c["sections"] = [{**{k: e[k] for k in ("id", "name", "status")}, "legs": [n for n, k in enumerate(k for k in legs if c["lines"][k]["ok"]) if pair_of(c, k) in wanted(c, e)]}
                         for e in c.get("sections", [])]
        for k in sorted(set(c["lines"]) - set(legs)):
            p = c["landings"][c["leaves"][k][1]]
            c["sections"].append(waiting(slug(p["place"].split(", ")[0]), p["place"], "planned", [c["lines"].pop(k)], [p]))
        c["landings"] = [p for p in c["landings"] if p.get("state") != "planned"]
    for c in cables:
        if c.get("partOf"):
            whole[c["partOf"]]["sections"].append(waiting(c["section"], c["name"], c["status"], list(c["lines"].values()), c["landings"]))
    return list(whole.values())


def pair_of(c, k):
    """The two landings of the trunk section or link that line k is, or that it leaves."""
    return frozenset(c["pairs"][c["leaves"][k][0] if k in c.get("leaves", {}) else k])


def wanted(c, section):
    number = {p["place"]: i for i, p in enumerate(c["landings"])}
    return {frozenset(number[place] for place in pair) for pair in section["between"]}


def waiting(id_, name, status, lines, landings):
    return {"id": id_, "name": name, "status": status, "legs": [], "lines": lines,
            "landings": [{**p, "state": p.get("state", "landed")} for p in landings]}


def shared(cables):
    """The lines that follow OpenStreetMap, as they are drawn, and the landing points that come from it."""
    features = []
    feature = lambda kind, at, **about: features.append({"type": "Feature", "properties": about, "geometry": {"type": kind, "coordinates": at}})
    seen = set()
    for c in cables:
        for r in c["lines"].values():
            if "osm" in r["charted"]:
                lat, lon = latlon(np.array(r["points"]))
                lon = np.degrees(np.unwrap(np.radians(lon)))
                feature("LineString", [[round(float(x), 3), round(float(y), 3)] for x, y in zip(lon, lat)],
                        cable=c["name"], osmShare=round(r["charted"]["osm"], 2))
        for p in c["landings"]:
            if "openstreetmap.org" in p["coordinateSource"] and (p["lat"], p["lon"]) not in seen:
                seen.add((p["lat"], p["lon"]))
                feature("Point", [p["lon"], p["lat"]], place=p["place"], source=p["coordinateSource"])
    return {
        "type": "FeatureCollection",
        "license": "Open Database License (ODbL) 1.0, https://opendatacommons.org/licenses/odbl/1-0/",
        "attribution": "© OpenStreetMap contributors, https://www.openstreetmap.org/copyright",
        "description": "Submarine cables and landing points taken from OpenStreetMap and changed: joined, simplified, and "
                       "completed by a computed course where the map has none (osmShare is the part of a line that follows the map).",
        "features": features,
    }


def write(cables, out_dir):
    data_dir = out_dir or ROOT / "src/lib/data"
    report_dir = out_dir or ROOT / "data/processed"
    for d in (data_dir, report_dir):
        d.mkdir(parents=True, exist_ok=True)
    total = lambda c: sum(length_km(np.array(r["points"])) for r in c["lines"].values())
    # The order stays as it was; new cables follow, the longest first.
    known = json.loads(IDS.read_text()) if IDS.exists() else []
    rank = {e["id"]: n for n, e in enumerate(known)}
    cables.sort(key=lambda c: (rank.get(c["id"], len(rank)), -total(c), c["id"]))
    if not out_dir:
        now = {c["id"]: {"id": c["id"], "name": c["name"], "region": c["regions"][0]} for c in cables}
        rows = [now.pop(e["id"], e) for e in known] + [now[c["id"]] for c in cables if c["id"] in now]
        IDS.write_text("[\n" + ",\n".join("\t" + json.dumps(e, ensure_ascii=False) for e in rows) + "\n]\n")
    short_names = {c["id"]: re.sub(r"\s*\(.*?\)", "", c["name"]).strip() for c in cables}
    for c in cables:
        if list(short_names.values()).count(short_names[c["id"]]) > 1:
            short_names[c["id"]] = c["name"]
    told = lambda p: [p["place"], round(p["lat"], 4), round(p["lon"], 4), p.get("precision", "town")]
    lines, details, report = [], [], []
    by_source, drawn_km = {}, 0.0
    for c in cables:
        parts = [c["lines"][k] for k in sorted(c["lines"])]
        own = 0.0
        later = [r for e in c["sections"] for r in e.get("lines", [])]
        for r in parts + later:
            p = np.array(r["points"])
            km, dry = length_km(p), r["land"]
            direct = float(angle(p[0], p[-1])) * R_KM
            for source, share in r["charted"].items() if r not in later else ():
                by_source[source] = by_source.get(source, 0) + km * share
                own += km * share
            problem = ("no sea route found" if not r["ok"] else f"{dry:.0f} km over land" if dry > 1.5
                       else f"an end {r['inland']:.0f} km behind the shore" if r["inland"] > 5
                       else f"{km / direct:.1f} times the direct distance" if km > 60 and km > 2.2 * direct else None)
            if problem:
                a, b = latlon(p[[0, -1]])
                report.append({"cable": c["id"], "problem": problem, "km": round(km), "from": [round(float(a[0]), 3), round(float(b[0]), 3)],
                               "to": [round(float(a[1]), 3), round(float(b[1]), 3)]})
        km = total(c)
        drawn_km += km
        since = None if c["readyForService"] == "unknown" else c["readyForService"][:7]
        if c.get("lengthKm") and c["lengthKm"] > 100 and not 0.6 < km / c["lengthKm"] < 1.5:
            report.append({"cable": c["id"], "problem": f"drawn {km:.0f} km, published {c['lengthKm']} km"})
        short = short_names[c["id"]]
        # Thousandths of a degree are about 100 m: too coarse for a cable across a bay.
        per = 1000 if km > SHORT_KM else 100_000
        lines.append({"id": c["id"], "name": short, "year": int(since[:4]) if since else None, **({"per": per} if per != 1000 else {}),
                      "legs": [encode(r["points"], c["landings"], per) for r in parts if r["ok"]]})
        # The last legs are spurs: they begin at another leg, at sea.
        if spurs := sum(c["lines"][k]["ok"] for k in c["lines"] if k >= len(c["pairs"])):
            lines[-1]["spurs"] = spurs
        apart = [p for e in c["sections"] for p in e.get("landings", [])]
        own_land, territories = places.countries(c["landings"] + [p for p in apart if p["state"] == "landed"])
        planned = sorted(set(sum(places.countries([p for p in apart if p["state"] == "planned"]), [])) - {*own_land, *territories})
        details.append({
            "name": c["name"], "aliases": c["aliases"], "status": c["status"], "since": since,
            # As published, or null, and as measured along the drawn line: two numbers that are never mixed.
            "lengthKm": c.get("lengthKm"), "drawnKm": round(km) if km > 10 else round(km, 1),
            "region": places.region(c["landings"]), "countries": own_land, "territories": territories,
            "charted": round(own / km, 2) if km else 0,
            "landings": [told(p) for p in sorted(c["landings"], key=lambda p: p["rank"])],
            "source": c["sourceUrl"], "kind": c["sourceKind"], "confidence": c["confidence"],
            **{k: c[k] for k in ("joins", "until", "projectLengthKm") if k in c},
            **({"countriesPlanned": planned} if planned else {}),
            **({"sections": [{**e, **({"lines": [encode(r["points"], e["landings"]) for r in e["lines"]],
                                       "landings": [[*told(p), p["state"]] for p in sorted(e["landings"], key=lambda p: p["rank"])]} if "lines" in e else {})}
                             for e in c["sections"]]} if c["sections"] else {}),
        })
    hubs = [{"city": h["city"], "lat": round(h["lat"], 3), "lon": round(h["lon"], 3)} for h in json.loads((ROOT / "data/raw/network-hubs.json").read_text())]
    points = {}
    for c in cables:
        for p in c["landings"]:
            exact = p["precision"] != "town"
            points[(p["lat"], p["lon"])] = points.get((p["lat"], p["lon"])) or exact
    facts = {
        "cables": len(cables),
        "landings": len(points),
        "landingsExact": sum(points.values()),
        "yearUnknown": sum(c["readyForService"] == "unknown" for c in cables),
        # Systems and parts that are left out because a question about them is open.
        "open": len(json.loads((RAW / "unconfirmed.json").read_text())),
        "km": round(drawn_km),
        "chartedKm": {k: round(v) for k, v in sorted(by_source.items(), key=lambda e: -e[1])},
        "charted": round(sum(by_source.values()) / drawn_km, 3),
    }
    for name, data in (("network", {"cables": lines, "hubs": hubs}), ("cables", details), ("cable-facts", facts)):
        out = data_dir / f"{name}.json"
        out.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n")
        print(f"{out.name}: {out.stat().st_size / 1024:.0f} kB, compressed {len(gzip.compress(out.read_bytes())) / 1024:.0f} kB")
    # What was taken from OpenStreetMap stays under its licence, which asks for the changed data too.
    out = (out_dir or ROOT / "static/assets/cables") / "openstreetmap.geojson"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(shared(cables), ensure_ascii=False, separators=(",", ":")) + "\n")
    regions = {}
    for c in cables:
        r = regions.setdefault(c["regions"][0], {"cables": 0, "landings": set(), "exact": 0, "km": 0.0, "charted": 0.0})
        new = {(p["lat"], p["lon"], p["precision"] != "town") for p in c["landings"]}
        r["cables"], r["landings"] = r["cables"] + 1, r["landings"] | new
        for part in c["lines"].values():
            km = length_km(np.array(part["points"]))
            r["km"], r["charted"] = r["km"] + km, r["charted"] + km * sum(part["charted"].values())
    regions = {k: {"cables": r["cables"], "landings": len(r["landings"]), "landingsExact": sum(x[2] for x in r["landings"]),
                   "km": round(r["km"]), "charted": round(r["charted"] / r["km"], 3)} for k, r in regions.items()}
    (report_dir / "cable-regions.json").write_text(json.dumps(regions, indent=1) + "\n")
    if not out_dir:
        tell(regions, facts)
    for k, r in regions.items():
        print(f"  {k}: {r['cables']} cables, {r['landings']} landing points ({r['landingsExact']} exact), {r['km']:,} km, {r['charted']:.1%} charted")
    (report_dir / "cable-report.json").write_text(json.dumps(report, ensure_ascii=False, indent=1) + "\n")
    vertices = sum(len(l) // 2 for c in lines for l in c["legs"])
    print(f"{len(lines)} cables, {facts['landings']} landing points, {facts['km']:,} km, {facts['charted']:.1%} charted, "
          f"{vertices} vertices, {len(report)} things to look at")


if __name__ == "__main__":
    sys.exit(main())
