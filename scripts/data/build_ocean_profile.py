"""The sea floor along the computed course of the Pacific Light Cable Network.

Takes the course from src/lib/data/network.json (the trunk between Toucheng and California), reads the
depth along it from a model of the sea floor and stores it against distance. The course is computed
and the model is a model, so this is the sea floor below a drawn line, not a survey of the cable.
From the beach to 60 km beyond the deep place the model is GEBCO_2026 (15 arc-seconds); from there to
California it is ETOPO 2022 (60 arc-seconds), which is fine enough for a line averaged over 5 km.

Distances are counted in kilometers along the course from the waterline off Toucheng; `shoreKm` is
where that waterline lies on the stored course, which begins on the beach. Great circles join the stored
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
# The deep place is the middle of the first wide plain beyond the Nansei-Shoto (Ryukyu) Trench: the floor stays
# within PLAIN_METERS over at least PLAIN_KM, and nearly all of it is measured.
TRENCH = 6000
PLAIN_KM = 40
PLAIN_METERS = 250
SEARCH = (4000, 6000)
AROUND_KM = 20  # the floor this far around the place is described in the report

# The fine model is read as far as this from the start of the course.
NEAR_KM = 1500
# Forms on the way, by the stretch of the course in which they lie. Names after the GEBCO Gazetteer of Undersea
# Feature Names, other names in use in brackets.
FEATURES = (
    ("Okinawa Trough", 30, 400, "deepest", "back-arc basin behind the Nansei-Shoto Ridge"),
    ("Nansei-Shoto Ridge (Ryukyu Arc)", 400, 560, "shallowest", "between Miyako and Okinawa"),
    ("Nansei-Shoto Trench (Ryukyu Trench)", 700, 860, "deepest", ""),
    ("Daito Ridge", 870, 960, "shallowest", "its western end"),
    ("Kita-Daito Basin", 1060, 1180, "deepest", "the plain of the deep place"),
    ("Kyushu-Palau Ridge", 1340, 1380, "shallowest", "at the Saikaido Seamount Chain"),
    ("Shikoku Basin", 1440, 1520, "deepest", "its western edge"),
    ("Horeki Seamount, between the Shikoku Basin and the Izu-Ogasawara Trench", 1850, 1920, "shallowest", ""),
    ("Izu-Ogasawara Trench", 2100, 2300, "deepest", "deepest part of the course"),
    ("Shatsky Rise, northern end", 4350, 4450, "shallowest", ""),
    ("Emperor Seamount Chain", 4900, 5000, "shallowest", "a cable would go round it; the course is computed"),
    ("Emperor Trough", 5340, 5395, "deepest", ""),
    ("Chinook Trough", 6250, 6350, "deepest", ""),
    ("Mendocino Escarpment", 9030, 9100, "shallowest", ""),
    ("Rise beside the northern Channel Islands of California", 10850, 11005, "shallowest", "the floor falls again behind it, before the coast"),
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
    """The first wide plain beyond the trench, as indices of its ends."""
    n = int(PLAIN_KM / STEP)
    for a in range(int(np.argmax(depth > TRENCH)), len(depth) - n):
        b = a + n
        low, high = depth[a:b].min(), depth[a:b].max()
        if low < SEARCH[0] or high > SEARCH[1] or high - low > PLAIN_METERS or measured[a:b].mean() < 0.95:
            continue
        while b < len(depth) and max(high, depth[b]) - min(low, depth[b]) <= PLAIN_METERS:
            low, high, b = min(low, depth[b]), max(high, depth[b]), b + 1
        return a, b - 1
    raise SystemExit("no wide plain beyond the trench")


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
    plain = deep_place(km[near], depth[near], direct)
    deep = sum(plain) // 2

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
    half = int(AROUND_KM / STEP / 2)
    around = slice(deep - half, deep + half + 1)
    detail = {
        "what": "Sea floor below the computed course of the Pacific Light Cable Network. Kilometers from the waterline, depths in meters.",
        "features": [stretch(*f) for f in FEATURES],
        "deepPlace": {"km": round(float(km[deep]), 1), "lat": round(float(lat[deep]), 3), "lon": round(float(lon[deep]), 3), "depth": round(float(depth[deep])),
                      "range": [round(float(depth[around].min())), round(float(depth[around].max()))], "rangeOver": f"{AROUND_KM} km",
                      "plain": {"km": [round(float(km[i]), 1) for i in plain], "depth": [round(float(f(depth[plain[0] : plain[1] + 1]))) for f in (np.min, np.max)],
                                "directlyMeasured": round(float(direct[plain[0] : plain[1] + 1].mean()), 2)}},
        "directlyMeasured": {"toDeepPlace": round(float(direct[shore:deep].mean()), 2), "first60Km": round(float(direct[shore : shore + 240].mean()), 2),
                             "from700KmToDeepPlace": round(float(direct[(km[near] > 700) & (km[near] <= km[deep])].mean()), 2)},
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
