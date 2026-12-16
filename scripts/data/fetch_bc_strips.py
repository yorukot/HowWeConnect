"""Courses of submarine cables in British Columbia, from the strips of seabed that the province granted for them.

A strip is a polygon a few metres wide that may branch. Its edge leads from one tip to the next along the cable,
so the edge, cut at the tips, gives a line from each landing to its neighbours.

Source: Crown tenures (TA_CROWN_TENURES_SVW), purpose TELECOMMUNICATION LINE, Province of British Columbia,
Open Government Licence - British Columbia. Downloaded once to data/raw/cache/bc-tenures.json.
Writes: data/raw/cables/routes-bc.geojson, read by build_cables.py
Run:    .venv/bin/python scripts/data/fetch_bc_strips.py
"""

import json
import pathlib
import urllib.parse
import urllib.request

import numpy as np

ROOT = pathlib.Path(__file__).resolve().parents[2]
CACHE = ROOT / "data/raw/cache/bc-tenures.json"
OUT = ROOT / "data/raw/cables/routes-bc.geojson"
URL = "https://openmaps.gov.bc.ca/geo/pub/WHSE_TANTALIS.TA_CROWN_TENURES_SVW/ows?" + urllib.parse.urlencode({
    "service": "WFS", "version": "2.0.0", "request": "GetFeature", "typeNames": "WHSE_TANTALIS.TA_CROWN_TENURES_SVW",
    "outputFormat": "application/json", "srsName": "EPSG:4326", "CQL_FILTER": "TENURE_SUBPURPOSE='TELECOMMUNICATION LINE'"})
# File numbers of the grants whose strips end at the landings of a recorded cable. The province names the place, not the cable.
CABLES = {
    "Connected Coast": "1415155 1415173 1415206 1415207 1415208 1415209 1415525 6409262 6409265 6409267".split(),
    "KetchCan1": ["6409101"],
    "AmeriCan-1": ["1408873"],
    "Topaz": ["1415098"],
}


def edges(ring):
    """The edge of a strip, cut at its tips, as lines of longitude and latitude."""
    scale = np.array([111.2 * np.cos(np.radians(ring[:, 1].mean())), 111.2])
    xy = (ring - ring[0]) * scale
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(xy, axis=0).T))]
    total = s[-1]
    if total < 1:
        return []
    at = lambda t: np.stack([np.interp(t % total, s, xy[:, k]) for k in (0, 1)], -1)
    n = int(min(total / 0.004, 600_000))
    t = np.linspace(0, total, n, endpoint=False)
    # At a tip the edge comes back beside itself, whatever the width of the strip.
    reach = [x for x in (0.015, 0.03, 0.06, 0.12, 0.25) if x < total / 4]
    gap = np.max([np.hypot(*(at(t + x) - at(t - x)).T) for x in reach], axis=0)
    free, tips, apart = np.ones(n, bool), [], int(0.3 / (total / n))
    for i in np.argsort(gap):
        if gap[i] > 0.05:
            break
        if free[i]:
            tips.append(t[i])
            free[np.arange(i - apart, i + apart + 1) % n] = False
    tips.sort()
    lines = []
    for a, b in zip(tips, [*tips[1:], tips[0] + total] if tips else []):
        if b - a > 1:
            inner = np.r_[s[:-1], s[:-1] + total]
            lines.append(at(np.r_[a, inner[(inner > a) & (inner < b)], b]))
    return [thin(line, 0.01) / scale + ring[0] for line in lines]


def thin(p, tolerance):
    """Douglas-Peucker, in kilometres."""
    keep, stack = np.zeros(len(p), bool), [(0, len(p) - 1)]
    keep[[0, -1]] = True
    while stack:
        a, b = stack.pop()
        if b - a < 2:
            continue
        d, q = p[b] - p[a], p[a + 1 : b] - p[a]
        size = np.hypot(*d)
        far = np.abs(q[:, 0] * d[1] - q[:, 1] * d[0]) / size if size > 1e-9 else np.hypot(*q.T)
        i = int(far.argmax())
        if far[i] > tolerance:
            keep[a + 1 + i] = True
            stack += [(a, a + 1 + i), (a + 1 + i, b)]
    return p[keep]


def main():
    if not CACHE.exists():
        CACHE.parent.mkdir(parents=True, exist_ok=True)
        request = urllib.request.Request(URL, headers={"User-Agent": "submarine-cable-research/1.0"})
        CACHE.write_bytes(urllib.request.urlopen(request, timeout=300).read())
    features = []
    tenures = json.loads(CACHE.read_text())["features"]
    for name, files in CABLES.items():
        seen, km = set(), 0.0
        for f in tenures:
            p, g = f["properties"], f["geometry"]
            if p["CROWN_LANDS_FILE"] not in files or p["TENURE_STAGE"] != "TENURE" or not g:
                continue
            for polygon in [g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"]:
                ring = np.array(polygon[0])[:, :2]
                if ring.tobytes() in seen:
                    continue
                seen.add(ring.tobytes())
                for line in edges(ring):
                    features.append({"type": "Feature", "properties": {"name": name, "source": "bc-tenures", "file": p["CROWN_LANDS_FILE"]},
                                     "geometry": {"type": "LineString", "coordinates": line.round(5).tolist()}})
                    km += np.hypot(*(np.diff(line, axis=0) * [111.2 * np.cos(np.radians(line[:, 1].mean())), 111.2]).T).sum()
        print(f"{name}: {len(seen)} strips, {km:,.0f} km of edge")
    head = {"type": "FeatureCollection", "license": "Open Government Licence - British Columbia",
            "attribution": "Contains information licensed under the Open Government Licence - British Columbia."}
    OUT.write_text(json.dumps({**head, "features": features}, separators=(",", ":")) + "\n")
    print(f"{OUT.relative_to(ROOT)}: {len(features)} lines, {OUT.stat().st_size / 1024:.0f} kB")


if __name__ == "__main__":
    main()
