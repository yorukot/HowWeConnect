"""Finds where the trunk of a branched cable runs.

Sources name the landings of a cable such as WACS, but not where each spur leaves the trunk. A
trunk drawn straight from end to end would then need spurs of thousands of kilometres. Cables
are laid to save length, so the trunk is led past a landing, offshore, whenever that makes
trunk and spurs together shorter. The result is a calculation, like the routes themselves.

The distances are measured on a web of points across the sea, about 23 km apart and closer
near coasts and in straits, whose links do not cross land.
"""

import math

import numpy as np
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import dijkstra
from scipy.spatial import cKDTree

R_KM = 6371.0
POINTS = 1_000_000
# How far off the coast the trunk passes a landing, and the shortest spur worth a change.
OFFSHORE_KM, WORTH_KM = 70, 120
# The trunk grows to at most this many times the shortest way by sea.
DETOUR = 1.5
WEB = {}


def sphere(n):
    """Evenly spread points."""
    i = np.arange(n) + 0.5
    z, t = 1 - 2 * i / n, math.pi * (1 + 5**0.5) * i
    r = np.sqrt(1 - z * z)
    return np.stack([r * np.cos(t), r * np.sin(t), z], 1).astype(np.float32)


def weave(sample, unit, latlon, coastal):
    """`sample` gives the share of water at a latitude and longitude, `coastal` extra points."""
    p = sphere(POINTS)
    lat, lon = latlon(p)
    p = np.concatenate([p[sample(lat, lon) > 0.9], unit(*coastal).astype(np.float32)])
    far, near = cKDTree(p).query(p, k=11, workers=4)
    a = np.repeat(np.arange(len(p), dtype=np.int32), 10)
    b = near[:, 1:].ravel().astype(np.int32)
    d = far[:, 1:].ravel()
    wet = np.ones(len(a), bool)
    for t in np.linspace(0, 1, 9)[1:-1]:
        lat, lon = latlon(p[a] * (1 - t) + p[b] * t)
        wet &= sample(lat, lon) > 0.4
    a, b, d = a[wet], b[wet], d[wet]
    WEB["points"] = p
    WEB["tree"] = cKDTree(p)
    WEB["graph"] = csr_matrix((d.astype(np.float32) * R_KM, (a, b)), shape=(len(p), len(p)))


def from_point(node, limit=np.inf):
    d, before = dijkstra(WEB["graph"], directed=False, indices=node, return_predecessors=True, limit=limit)
    return d.astype(np.float32), before.astype(np.int32)


def walk(before, node):
    out = [node]
    while before[out[-1]] >= 0:
        out.append(before[out[-1]])
    return out


def lead(job):
    """
    Job: the two ends of the trunk and its branch landings, as unit vectors. Returns the points
    at sea the trunk passes, in order, as [vector, branch number].
    """
    start, end, *spurs = (np.array(p) for p in job)
    ends = WEB["tree"].query([start, end, *spurs])[1].tolist()
    reach = {n: from_point(n) for n in set(ends)}
    if not np.isfinite(reach[ends[0]][0][ends[1]]):
        return []
    stops = [(ends[0], None), (ends[1], None)]
    legs = [walk(reach[ends[0]][1], ends[1])]
    open_ = {i: n for i, n in enumerate(ends[2:]) if np.isfinite(reach[ends[0]][0][n])}
    length = lambda path, d: float(d[path[0]] + d[path[-1]])

    def spur(i, paths):
        line = np.concatenate([np.array(q) for q in paths])
        d = reach[open_[i]][0][line]
        k = int(np.argmin(d))
        return float(d[k]), int(line[k])

    direct = float(reach[ends[0]][0][ends[1]])
    trunk = [direct]
    while True:
        now = {i: spur(i, legs) for i in open_}
        best = None
        for i in sorted(now, key=lambda i: -now[i][0])[:6]:
            far, foot = now[i]
            if far < WORTH_KM:
                continue
            # The trunk passes some way off the coast, on the side the spur comes from.
            d, before = reach[open_[i]]
            way = walk(before, foot)[::-1]
            stop = next((n for n in way if d[n] >= min(OFFSHORE_KM, far / 3)), way[-1])
            if stop not in reach:
                reach[stop] = from_point(stop)
            d = reach[stop][0]
            added, at = min((float(d[a[0]] + d[b[0]]) - trunk[k], k) for k, (a, b) in enumerate(zip(stops, stops[1:])))
            if sum(trunk) + added > DETOUR * direct:
                continue
            # Other spurs get shorter as well; the length of all of them decides.
            a, b = stops[at][0], stops[at + 1][0]
            paths = [*legs[:at], walk(reach[stop][1], a), walk(reach[stop][1], b)[::-1], *legs[at + 1 :]]
            gain = sum(v[0] for v in now.values()) - sum(spur(j, paths)[0] for j in now) - added
            if best is None or gain > best[0]:
                best = (gain, i, stop, at, paths, float(d[a]), float(d[b]))
        if best is None or best[0] < 40:
            break
        _, i, stop, at, paths, da, db = best
        stops.insert(at + 1, (stop, i))
        trunk[at : at + 1] = [da, db]
        legs = paths
        if len(stops) > 40:
            break
    return [[WEB["points"][n].astype(float).tolist(), i] for n, i in stops[1:-1]]


def foot(job):
    """The point of a line that is nearest to a landing by sea. Job: landing, points of the line."""
    landing, line = np.array(job[0]), np.array(job[1])
    nodes = WEB["tree"].query(line)[1]
    straight = np.linalg.norm(line - landing, axis=1)
    d, _ = from_point(int(WEB["tree"].query(landing)[1]), limit=float(max(400, 2.5 * straight.min() * R_KM)))
    d = d[nodes]
    return int(np.argmin(d)) if np.isfinite(d).any() else int(np.argmin(straight))
