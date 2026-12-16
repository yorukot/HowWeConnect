"""The sea floor along the generalized course of the Pacific Light Cable Network.

Takes the course from src/lib/data/network.json (the trunk between Toucheng and California), reads the
depth along it from a model of the sea floor and stores it against distance. The course is generalized
and the model is a model, so this is the sea floor below a drawn line, not a survey of the cable.
From the beach to 60 km beyond the deep place the model is GEBCO_2026 (15 arc-seconds); from there to
California it is ETOPO 2022 (60 arc-seconds), which is fine enough for a line averaged over 5 km.

Distances are counted in kilometers along the course from the waterline off Toucheng; `shoreKm` is
where that waterline lies on the stored course, which begins on land. Great circles join the stored
points on a sphere, as in the drawing, so the line crosses the date line without any special case:
points are handled as directions, and longitudes are only used to find cells, modulo 360°.

Writes  src/lib/data/ocean-profile.json        depth against distance, features, deep place
        data/processed/ocean/profile.json      named features on the way, and how the two models differ
Run:    .venv/bin/python -I scripts/data/build_ocean_profile.py
"""

import hashlib
import json
import pathlib
import sys

import numpy as np

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import bathymetry  # noqa: E402

ROOT = HERE.parents[1]
CABLE = "pacific-light-cable-network"
R_KM = json.loads((ROOT / "src/lib/data/facts.json").read_text())["measurements"]["earth.radius"]["value"] / 1000
TOUCHENG = (24.86, 121.83)
CALIFORNIA = (33.93, -118.42)
STEP = 0.25  # km between samples; the cells of the grid are about 0.4 km wide
# The profile is stored as a line through few points. The grid is averaged over some km first, and the
# line may lie beside the average by some meters and a share of the depth. Fine on the way down.
FINE = {"km": 1.0, "meters": 1.5, "share": 0.005}
COARSE = {"km": 5.0, "meters": 50.0, "share": 0.0}
# The deep place: km along the course on which a flat stretch is looked for.
FLAT_KM = 20
SEARCH = (4000, 5500)

# The fine model is read as far as this from the start of the course.
NEAR_KM = 1500
# Forms on the way, by the stretch of the course in which they lie. Names after the GEBCO Gazetteer of Undersea
# Feature Names, other names in use in brackets.
FEATURES = (
    ("Okinawa Trough", 30, 700, "deepest", "back-arc basin behind the Ryukyu Arc"),
    ("Rise over the Ryukyu Arc (Nansei-Shoto Ridge)", 700, 960, "shallowest", "between Amami and the Tokara Islands"),
    ("Foot of the Kyushu-Palau Ridge", 1255, 1320, "deepest", "where the course passes between the northern end of the Nansei-Shoto (Ryukyu) Trench and the western end of the Nankai Trough; no deep trench at this place"),
    ("Izu Arc", 1900, 2100, "shallowest", "among the Izu Islands"),
    ("Japan Trench, southern end", 2230, 2420, "deepest", "deepest part of the course"),
    ("Emperor Seamount Chain, beside Suiko Guyot", 4780, 5000, "shallowest", "a cable would go round it; the course is generalized"),
    ("Emperor Trough", 5120, 5260, "deepest", ""),
    ("Mendocino Fracture Zone", 9440, 9580, "shallowest", ""),
    ("Rise beside the northern Channel Islands of California", 10700, 10960, "shallowest", "the floor falls again behind it, before the coast"),
)


def unit(lat, lon):
    lat, lon = np.radians(lat), np.radians(lon)
    return np.stack([np.cos(lat) * np.cos(lon), np.cos(lat) * np.sin(lon), np.sin(lat)], -1)


def latlon(p):
    return np.degrees(np.arcsin(p[..., 2])), np.degrees(np.arctan2(p[..., 1], p[..., 0]))


def trunk():
    """The leg that runs from Toucheng to California, in this direction, as stored."""
    cable = next(c for c in json.loads((ROOT / "src/lib/data/network.json").read_text())["cables"] if c["id"].startswith(CABLE))
    legs = [np.cumsum(np.reshape(leg, (-1, 2)), 0) / 1000 for leg in cable["legs"]]
    west, east = unit(*TOUCHENG), unit(*CALIFORNIA)
    for leg in legs:
        for way in (leg, leg[::-1]):
            a, b = unit(*way[0]), unit(*way[-1])
            if a @ west > np.cos(0.01) and b @ east > np.cos(0.02):
                return cable, way
    raise SystemExit("no single line of the cable joins Toucheng and California")


def along(points):
    """Samples every STEP km on great circles between the points: distance, latitude, longitude."""
    u = unit(points[:, 0], points[:, 1])
    turn = np.arccos(np.clip(np.sum(u[:-1] * u[1:], 1), -1, 1))
    ends = np.r_[0, np.cumsum(turn)]
    s = np.linspace(0, ends[-1], int(ends[-1] * R_KM / STEP) + 1)
    i = np.clip(np.searchsorted(ends, s, "right") - 1, 0, len(turn) - 1)
    w, t = turn[i], s - ends[i]
    p = (np.sin(w - t)[:, None] * u[i] + np.sin(t)[:, None] * u[i + 1]) / np.sin(w)[:, None]
    return s * R_KM, *latlon(p)


def averaged(values, km):
    n = max(1, int(round(km / STEP)) | 1)
    return np.convolve(np.pad(values, n // 2, mode="edge"), np.ones(n) / n, "valid")


def thin(x, y, rule, also=()):
    """Indices of points whose connecting line stays close enough to y (Douglas-Peucker)."""
    slack = rule["meters"] + rule["share"] * np.abs(y)
    ends = sorted({0, len(x) - 1, *also})
    keep, stack = set(ends), list(zip(ends, ends[1:]))
    while stack:
        a, b = stack.pop()
        if b - a < 2:
            continue
        off = np.abs(y[a : b + 1] - np.interp(x[a : b + 1], [x[a], x[b]], [y[a], y[b]])) / slack[a : b + 1]
        k = a + int(off.argmax())
        if off.max() > 1:
            keep.add(k)
            stack += [(a, k), (k, b)]
    return np.array(sorted(keep))


def deep_place(km, depth, measured):
    """The middle of the flattest stretch of the first plain that is deep enough."""
    n = int(FLAT_KM / STEP)
    best = None
    start = int(np.argmax(depth > SEARCH[0]))
    for i in range(start, len(depth) - n):
        part = depth[i : i + n]
        if part.min() < SEARCH[0] or part.max() > SEARCH[1] or measured[i : i + n].mean() < 0.95:
            continue
        spread = part.max() - part.min()
        if best is None or spread < best[0]:
            best = (spread, i + n // 2)
    return best


def main():
    cable, points = trunk()
    s, lat, lon = along(points)
    height = bathymetry.sample_etopo(lat, lon)
    near = s < NEAR_KM
    coarse = height[near].copy()
    height[near] = bathymetry.sample(lat[near], lon[near])
    tid = bathymetry.sample(lat[near], lon[near], "tid")
    shore = int(np.argmax(height < 0))
    # A course that begins on the beach may start in a cell that is already below the water.
    s0 = float(np.interp(0, [-height[shore - 1], -height[shore]], [s[shore - 1], s[shore]])) if shore else 0.0
    km, depth = s - s0, -height
    direct = np.isin(tid, bathymetry.MEASURED)
    spread, deep = deep_place(km[near], depth[near], direct)

    fine = averaged(depth, FINE["km"])
    beach = km < 4  # at the shore the land would be averaged into the water
    fine[beach] = depth[beach]
    rough = averaged(depth, COARSE["km"])
    split = int(np.argmax(km > km[deep] + 60))
    assert near[split + 10], "the fine model has to reach beyond the deep place"
    first = thin(km[:split], fine[:split], FINE, (shore, deep))
    rest = split + thin(km[split:], rough[split:], COARSE)
    at, values = np.r_[km[first], km[rest]], np.r_[fine[first], rough[rest]]
    # The waterline itself is a point of the line.
    apart = np.abs(at) > STEP
    i = int(np.sum(at[apart] < 0))
    at, values = np.insert(at[apart], i, 0), np.insert(values[apart], i, 0)

    q = np.round(at * 10).astype(int)
    d = np.round(values).astype(int)
    out = {
        "cable": cable["id"],
        "course": hashlib.sha1(np.round(points * 1000).astype(int).tobytes()).hexdigest()[:10],
        "grid": {"GEBCO_2026": [0, round(float(km[split]))], "ETOPO 2022": [round(float(km[split])), round(float(km[-1]))]},
        "shoreKm": round(s0, 2),
        "lengthKm": round(float(km[-1]), 1),
        "deep": {"km": round(float(at[np.abs(at - km[deep]).argmin()]), 1), "lat": round(float(lat[deep]), 2), "lon": round(float(lon[deep]), 2)},
        "steps": np.stack([np.diff(q, prepend=0), np.diff(d, prepend=0)], 1).ravel().tolist(),
    }
    path = ROOT / "src/lib/data/ocean-profile.json"
    path.write_text(json.dumps(out, separators=(",", ":")) + "\n")

    def stretch(name, a, b, kind, note=""):
        part = (km >= a) & (km <= b)
        k = np.flatnonzero(part)[int(depth[part].argmax() if kind == "deepest" else depth[part].argmin())]
        return {"name": name, "km": round(float(km[k]), 1), "lat": round(float(lat[k]), 2), "lon": round(float(lon[k]), 2), kind: round(float(depth[k])), "note": note}

    off = (-coarse - depth[near])[km[near] > 60]
    detail = {
        "what": "Sea floor below the generalized course of the Pacific Light Cable Network. Kilometers from the waterline, depths in meters.",
        "features": [stretch(*f) for f in FEATURES],
        "deepPlace": {"km": round(float(km[deep]), 1), "lat": round(float(lat[deep]), 3), "lon": round(float(lon[deep]), 3), "depth": round(float(depth[deep])),
                      "range": [round(float(depth[deep - 40 : deep + 41].min())), round(float(depth[deep - 40 : deep + 41].max()))], "rangeOver": f"{FLAT_KM} km"},
        "directlyMeasured": {"toDeepPlace": round(float(direct[shore:deep].mean()), 2), "first60Km": round(float(direct[shore : shore + 240].mean()), 2),
                             "from1000KmToDeepPlace": round(float(direct[(km[near] > 1000) & (km[near] <= km[deep])].mean()), 2)},
        "etopoAgainstGebco": {"from": 60, "to": round(float(km[near][-1])), "meanDifference": round(float(off.mean()), 1),
                              "medianAbsolute": round(float(np.median(np.abs(off))), 1), "share95": round(float(np.percentile(np.abs(off), 95)), 1)},
        "storedLineAgainstModel": {"medianAbsolute": round(float(np.median(np.abs(np.interp(km, at, values) - depth)[shore:split])), 1),
                                   "beyond": round(float(np.median(np.abs(np.interp(km, at, values) - depth)[split:])), 1)},
    }
    place = ROOT / "data/processed/ocean/profile.json"
    place.parent.mkdir(parents=True, exist_ok=True)
    place.write_text(json.dumps(detail, indent="\t", ensure_ascii=False) + "\n")
    print(f"{len(q)} points, {path.stat().st_size} bytes; length {km[-1]:.0f} km, shore at {s0:.2f} km")
    print(json.dumps({k: v for k, v in detail.items() if k != "what"}, indent=1, ensure_ascii=False))


if __name__ == "__main__":
    main()
