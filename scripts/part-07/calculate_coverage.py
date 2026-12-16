"""Orbits, coverage and capacity of Part 07, worked out a second time.

Nothing is read from the code of the site: the formulas are written again, in other axes (z to the
north pole) and mostly by other methods. The results go to data/raw/space/mechanics.json, and
tests/unit/space-mechanics.test.ts compares the library in src/lib/space with that file.

Whether a belt of the Earth is closed at every moment is not looked up on a grid, where a small gap
can be missed. The belt and the time are divided into pieces until each piece lies as a whole within
the area of one satellite, or a place and a moment without a satellite are found.

Run:    .venv/bin/python scripts/part-07/calculate_coverage.py          writes the file (minutes)
        .venv/bin/python scripts/part-07/calculate_coverage.py --check  works it out again and compares
No network access.
"""

import argparse
import json
import math
import pathlib
from multiprocessing import Pool

import numpy as np

ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = ROOT / "data/raw/space/mechanics.json"

GM = 398_600.4418  # km³/s², WGS 84
SPIN = 7.2921159e-5  # rad/s against the stars
R = 6371.0  # km, mean radius, the sphere that the site draws
EQUATOR = 6378.137  # km, WGS 84

ALTITUDE, INCLINATION, LIMIT = 480.0, 53.0, 25.0
PLANES, PER_PLANE, STEP = 22, 28, -1
BELT = 58.0
DELHI = (28.6, 77.2)
POLAR = {"altitude": 490.0, "inclination": 87.9, "planes": 9, "perPlane": 28, "step": 4.5, "spread": 194.4}


def footprint(altitude, limit):
    """Degrees at the middle of the Earth, by the sine rule in the triangle middle, place, satellite."""
    nadir = math.degrees(math.asin(R * math.cos(math.radians(limit)) / (R + altitude)))
    return 90 - limit - nadir


def period(radius):
    return 2 * math.pi * math.sqrt(radius**3 / GM)


def directions(inclination, node, u):
    """Unit vectors by three turns: along the orbit, around the node, around the pole. Degrees."""
    i, o, u = np.radians(inclination), np.radians(node), np.radians(u)
    x, y, z = np.cos(u), np.sin(u) * np.cos(i), np.sin(u) * np.sin(i)
    return np.stack([x * np.cos(o) - y * np.sin(o), x * np.sin(o) + y * np.cos(o), z + 0 * o], -1)


def pattern(planes, per_plane, step, spread=360.0):
    """Nodes and phases of all satellites in degrees; the second of a plane is behind the first."""
    p, k = np.meshgrid(np.arange(planes), np.arange(per_plane), indexing="ij")
    return (p * spread / planes).ravel(), (360 * step * p / (planes * per_plane) - 360 * k / per_plane).ravel()


def look_for_gap(planes, per_plane, step, reach, belt, inclination=INCLINATION, spread=360.0, most=20_000_000):
    """A latitude, longitude and phase (degrees) without a satellite within `reach`, or None.

    One slot of phase is all time, because after it each satellite is where the next one was. All
    longitudes are looked at; no other symmetry is used.
    """
    node, base = pattern(planes, per_plane, step, spread)
    south, north = belt
    rows, columns, moments = math.ceil((north - south) / 2), 180, math.ceil(360 / per_plane)
    a, b, m = (north - south) / rows / 2, 180 / columns, 360 / per_plane / moments / 2
    lat = south + a * (2 * np.arange(rows) + 1)
    lon = b * (2 * np.arange(columns) + 1)
    time = m * (2 * np.arange(moments) + 1)
    level = {t: np.stack(np.meshgrid(lat, lon, indexing="ij"), -1).reshape(-1, 2) for t in time}
    looked = 0
    while level:
        further = {}
        for t, pieces in level.items():
            looked += len(pieces)
            if looked > most:
                raise RuntimeError("too close to call")
            s = directions(inclination, node, base + t)
            for part in np.array_split(pieces, len(pieces) // 20_000 + 1):
                y, x = np.radians(part).T
                d = np.stack([np.cos(y) * np.cos(x), np.cos(y) * np.sin(x), np.sin(y)], -1) @ s.T
                away = np.degrees(np.arccos(np.clip(d.max(1), -1, 1)))
                worst = int(away.argmax())
                if away[worst] > reach:
                    return [*part[worst].tolist(), float(t)]
                flat = np.cos(np.radians(np.maximum(0, np.abs(part[:, 0]) - a)))
                open_ = part[away + 1.001 * np.hypot(a, b * flat) + m > reach]
                if len(open_):
                    quarters = np.array([[p, q] for p in (-a / 2, a / 2) for q in (-b / 2, b / 2)])
                    children = (open_[:, None] + quarters).reshape(-1, 2)
                    for t2 in (t - m / 2, t + m / 2):
                        further.setdefault(t2, []).append(children)
        level = {t: np.concatenate(c) for t, c in further.items()}
        a, b, m = a / 2, b / 2, m / 2
    return None


def nearest_approach(planes, per_plane, step, inclination=INCLINATION, altitude=ALTITUDE, spread=360.0):
    """Kilometres between the two satellites that come closest; the angle swings twice per orbit."""
    node, base = pattern(planes, per_plane, step, spread)
    best = -1.0
    s = [directions(inclination, node, base + q) for q in (0, 45, 90)]
    d = [x @ x.T for x in s]
    middle = (d[0] + d[2]) / 2
    top = middle + np.hypot((d[0] - d[2]) / 2, d[1] - middle)
    np.fill_diagonal(top, -1)
    best = top.max()
    return 2 * (R + altitude) * math.sin(math.acos(min(1.0, best)) / 2)


def even_points(n):
    """Points spread evenly over the sphere along a spiral (Fibonacci)."""
    k = np.arange(n) + 0.5
    z = 1 - 2 * k / n
    turn = math.pi * (1 + math.sqrt(5)) * k
    flat = np.sqrt(1 - z * z)
    return np.stack([flat * np.cos(turn), flat * np.sin(turn), z], -1)


def shares(satellites, reach, points, moments=24):
    """Shares of the sphere and of the belt with a satellite in view, and of the belt with two: means over an orbit."""
    node, base = satellites
    belt = np.abs(points[:, 2]) <= math.sin(math.radians(BELT))
    sums = np.zeros(3)
    for k in range(moments):
        s = directions(INCLINATION, node, base + 360 * k / moments).astype(np.float32)
        count = np.zeros(len(points), np.int32)
        for part in np.array_split(s, len(s) // 64 + 1):
            count += (points @ part.T >= math.cos(math.radians(reach))).sum(1)
        sums += (count >= 1).mean(), (count[belt] >= 1).mean(), (count[belt] >= 2).mean()
    return sums / moments


def teaching():
    """Nodes and phases of the first group and of the second one, with the first satellite over Delhi."""
    lat, lon = DELHI
    u = math.degrees(math.asin(math.sin(math.radians(lat)) / math.sin(math.radians(INCLINATION))))
    east = directions(INCLINATION, 0.0, u)
    node0 = lon - math.degrees(math.atan2(east[1], east[0]))
    node, base = pattern(PLANES, PER_PLANE, STEP)
    first = (node + node0, base + u)
    return first, (first[0] + 180 / PLANES, first[1] - 0.307)


def seen_from_delhi(satellites, t):
    """Elevations in degrees at some moments: rows are moments, columns satellites."""
    node, base = satellites
    rate = 360 / period(R + ALTITUDE)
    lat, lon = map(math.radians, DELHI)
    out = []
    for moment in np.atleast_1d(t):
        turned = lon + SPIN * moment
        up = np.array([math.cos(lat) * math.cos(turned), math.cos(lat) * math.sin(turned), math.sin(lat)])
        angle = np.arccos(np.clip(directions(INCLINATION, node, base + rate * moment) @ up, -1, 1))
        # Law of cosines for the distance, law of sines for the elevation.
        r = R + ALTITUDE
        away = np.sqrt(R * R + r * r - 2 * R * r * np.cos(angle))
        out.append(np.degrees(np.arcsin((r * np.cos(angle) - R) / away)))
    return np.array(out)


def job_gap(task):
    return task, look_for_gap(*task[:3], footprint(ALTITUDE, LIMIT), (-BELT, BELT))


def calculate(workers):
    reach = footprint(ALTITUDE, LIMIT)
    out = {
        "about": "Results of scripts/part-07/calculate_coverage.py. Physical calculations and a teaching model; "
        "nothing here is a measurement or describes a network.",
        "constants": {"gm_km3_s2": GM, "spin_rad_s": SPIN, "mean_radius_km": R, "equatorial_radius_km": EQUATOR},
    }

    geo = (GM / SPIN**2) ** (1 / 3)
    radii = {
        "station": 6795.2,
        "starlink": 6843.6,
        "oneweb": 7575.9,
        "gps": 26560.4,
        "geostationary": geo,
        "model": R + ALTITUDE,
    }
    out["orbits"] = {
        name: {
            "radius_km": round(r, 1),
            "above_mean_sphere_km": round(r - R, 1),
            "above_equator_km": round(r - EQUATOR, 1),
            "period_min": round(period(r) / 60, 2),
            "speed_km_s": round(2 * math.pi * r / period(r), 3),
        }
        for name, r in radii.items()
    }
    out["footprints"] = [
        {
            "altitude_km": h,
            "limit_deg": e,
            "angle_deg": round(footprint(h, e), 3),
            "radius_km": round(math.radians(footprint(h, e)) * R, 1),
            "share_of_earth_percent": round(50 * (1 - math.cos(math.radians(footprint(h, e)))), 3),
        }
        for h, e in ((480, 25), (480, 0), (480, 10), (480, 40), (550, 25), (1200, 25), (20_200, 25), (35_786, 0), (35_786, 10))
    ]

    strip = lambda n: (
        math.degrees(math.acos(min(1, math.cos(math.radians(reach)) / math.cos(math.pi / n)))) if 180 / n < reach else 0
    )
    out["strip"] = [{"per_plane": n, "half_width_deg": round(strip(n), 3)} for n in range(23, 33)]
    assert next(n for n in range(3, 99) if strip(n) >= reach / 2) == PER_PLANE

    tasks = [(p, PER_PLANE, f) for p in range(1, PLANES + 1) for f in range(p)]
    with Pool(workers) as pool:
        found = dict(pool.imap_unordered(job_gap, tasks))
    closed = [{"planes": p, "step": f} for (p, _, f), gap in found.items() if gap is None]
    assert min(c["planes"] for c in closed) == PLANES
    for c in closed:
        c["nearest_approach_km"] = round(nearest_approach(c["planes"], PER_PLANE, c["step"]), 1)
    out["belt"] = {
        "degrees": BELT,
        "per_plane": PER_PLANE,
        "closed": sorted(closed, key=lambda c: c["step"]),
        "gaps_with_21_planes": [
            {"step": f, "lat": gap[0], "lon": gap[1], "phase": gap[2]}
            for (p, _, f), gap in sorted(found.items())
            if p == PLANES - 1
        ],
    }
    edge = look_for_gap(PLANES, PER_PLANE, STEP, reach, (BELT, 59.0))
    beyond = look_for_gap(PLANES, PER_PLANE, STEP, reach, (59.0, 60.0))
    out["belt"]["closed_to_59"], out["belt"]["closed_to_60"] = edge is None, beyond is None
    # How much smaller the areas could be before the first gap opens.
    low, high = reach - 1, reach
    while high - low > 0.005:
        middle = (low + high) / 2
        if look_for_gap(PLANES, PER_PLANE, STEP, middle, (-BELT, BELT)) is None:
            high = middle
        else:
            low = middle
    out["belt"]["to_spare_deg"] = round(reach - high, 2)

    polar_reach = footprint(POLAR["altitude"], LIMIT)
    shape = (POLAR["planes"], POLAR["perPlane"], POLAR["step"])
    more = {"inclination": POLAR["inclination"], "spread": POLAR["spread"]}
    out["polar"] = {
        **POLAR,
        "satellites": shape[0] * shape[1],
        "closed_north_of_57_5": look_for_gap(*shape, polar_reach, (57.5, 90), **more) is None,
        "closed_south_of_57_5": look_for_gap(*shape, polar_reach, (-90, -57.5), **more) is None,
        "nearest_approach_km": round(nearest_approach(*shape, altitude=POLAR["altitude"], **more), 1),
    }

    first, second = teaching()
    both = tuple(np.concatenate(x) for x in zip(first, second))
    points = even_points(60_000).astype(np.float32)
    stages = []
    for name, satellites, count in (
        ("one", first, 1),
        ("plane", first, 28),
        ("seven", first, 196),
        ("band", first, 616),
        ("double", both, 1232),
    ):
        some = tuple(x[:count] for x in satellites)
        globe, belt, two = (round(float(x), 4) for x in shares(some, reach, points))
        stages.append({"id": name, "count": count, "globe": globe, "belt": belt, "belt_two": two})
    out["stages"] = stages

    # What Delhi sees. One second apart near time 0, half a minute apart over ten days.
    t = np.arange(-3000, 3001)
    plane = seen_from_delhi(tuple(x[:28] for x in first), t)
    served = plane.max(1) >= LIMIT
    start = t[np.flatnonzero(~served & (t < 0)).max() + 1]
    end = t[np.flatnonzero(~served & (t > 0)).min() - 1]
    one = t[(plane[:, 0] >= LIMIT)]
    best = np.where(served, plane.argmax(1), -1)
    changes = [int(t[i]) for i in np.flatnonzero(np.diff(best)) + 1 if start < t[i] < end]
    day = np.arange(0, 10 * 86_164, 30)
    high = seen_from_delhi(both, day) >= LIMIT
    out["delhi"] = {
        "first_satellite_s": [int(one[0]), int(one[-1])],
        "plane_without_gap_s": [int(start), int(end)],
        "plane_handovers_s": changes,
        "share_of_time": {str(n): round(float(high[:, :n].any(1).mean()), 4) for n in (1, 28, 196, 616)},
        "in_view": {
            str(n): {"least": int(c.min()), "most": int(c.max()), "mean": round(float(c.mean()), 2)}
            for n, c in ((616, high[:, :616].sum(1)), (1232, high.sum(1)))
        },
    }

    one_satellite, places = 6000, 8
    out["capacity"] = [
        {"satellites": n, "mbit_s": round(one_satellite * sum((1 - 1 / places) ** k for k in range(n)), 1)}
        for n in range(0, 13)
    ]
    return out


def differences(a, b, path=""):
    if isinstance(a, dict) and isinstance(b, dict):
        return [d for k in sorted({*a, *b}) for d in differences(a.get(k), b.get(k), f"{path}/{k}")]
    if isinstance(a, list) and isinstance(b, list) and len(a) == len(b):
        return [d for i, (x, y) in enumerate(zip(a, b)) for d in differences(x, y, f"{path}/{i}")]
    if isinstance(a, float) or isinstance(b, float):
        same = a is not None and b is not None and math.isclose(a, b, rel_tol=1e-6, abs_tol=1e-6)
    else:
        same = a == b
    return [] if same else [f"{path}: {a} is now {b}"]


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--check", action="store_true", help="compare with the file instead of writing it")
    parser.add_argument("--workers", type=int, default=4)
    args = parser.parse_args()
    result = json.loads(json.dumps(calculate(args.workers)))
    if args.check:
        kept = json.loads(OUT.read_text())
        changed = [d for k in result for d in differences(kept.get(k), result[k], k)]
        print("\n".join(changed) or "all results are the same")
        raise SystemExit(bool(changed))
    OUT.parent.mkdir(parents=True, exist_ok=True)
    before = json.loads(OUT.read_text()) if OUT.exists() else {}
    OUT.write_text(json.dumps({**before, **result}, indent="\t", ensure_ascii=False) + "\n")
    print(f"wrote {OUT.relative_to(ROOT)}")
