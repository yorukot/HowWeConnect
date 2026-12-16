#!/usr/bin/env python3
"""Independent check of orbits, coverage and propagation for Part 06.

Standard library only. It does not import or read any code of the site, because it is used to check
that code. Run:

    python3 scripts/part-06/check_propagation.py            table for people
    python3 scripts/part-06/check_propagation.py --json     the same numbers for machines
    python3 scripts/part-06/check_propagation.py --check data/raw/remote/latency.json
                                                            compares the stored numbers (exit code 1 on a difference)
    python3 scripts/part-06/check_propagation.py --route 38 -148 10.668  0 -150 35786  39 -119 0
                                                            any user, satellite and ground station
                                                            (degrees north, degrees east, km), sphere and ellipsoid

Two models of the Earth are calculated side by side: the WGS 84 ellipsoid (reference) and a sphere of
6371.0088 km (what a globe in a browser uses). Their difference is the error of the sphere.
Every delay here is propagation in a vacuum: distance divided by the speed of light, nothing else.
"""

import json
import math
import sys

C = 299_792.458  # km/s, exact by definition of the metre (BIPM)
GM = 398_600.4418  # km^3/s^2, WGS 84
SIDEREAL_DAY = 86_164.0905  # s
OMEGA = 2 * math.pi / SIDEREAL_DAY  # rad/s, rotation of the Earth
A, F = 6378.137, 1 / 298.257223563  # km, WGS 84 ellipsoid
R = 6371.0088  # km, mean radius of the sphere
E2 = F * (2 - F)
N_AIR = 1 + 315e-6  # refractive index at sea level, world average, ITU-R P.453 (N0 = 315)

# Positions. Degrees north, degrees east, kilometres above sea level.
# From .work/part-06/ARCHITECTURE.md; the two ground stations are invented points, not real sites.
PLACES = {
    "first-aircraft": (38.0, -148.0, 10.668),
    "geostationary-satellite": (0.0, -150.0, 35_786.0),
    "geostationary-ground-station": (39.0, -119.0, 1.2),
    "second-aircraft": (38.0, -135.5, 10.668),
    "low-satellite": (39.0, -127.3, 550.0),
    "low-ground-station": (39.0, -119.0, 1.2),
}
ROUTES = {
    "geostationary": ("first-aircraft", "geostationary-satellite", "geostationary-ground-station"),
    "low": ("second-aircraft", "low-satellite", "low-ground-station"),
}


def ellipsoid(lat, lon, h):
    """Earth-centred position (km) and unit vector straight up, on WGS 84."""
    p, l = math.radians(lat), math.radians(lon)
    up = (math.cos(p) * math.cos(l), math.cos(p) * math.sin(l), math.sin(p))
    n = A / math.sqrt(1 - E2 * math.sin(p) ** 2)
    return ((n + h) * up[0], (n + h) * up[1], (n * (1 - E2) + h) * up[2]), up


def sphere(lat, lon, h):
    p, l = math.radians(lat), math.radians(lon)
    up = (math.cos(p) * math.cos(l), math.cos(p) * math.sin(l), math.sin(p))
    return tuple((R + h) * x for x in up), up


def look(observer, target, model):
    """Slant distance (km), elevation and azimuth (degrees, from north through east)."""
    (o, up), (t, _) = model(*observer), model(*target)
    d = [b - a for a, b in zip(o, t)]
    s = math.sqrt(sum(x * x for x in d))
    e = math.degrees(math.asin(max(-1, min(1, sum(x * y for x, y in zip(d, up)) / s))))
    p, l = math.radians(observer[0]), math.radians(observer[1])
    east = (-math.sin(l), math.cos(l), 0)
    north = (-math.sin(p) * math.cos(l), -math.sin(p) * math.sin(l), math.cos(p))
    az = math.degrees(math.atan2(sum(x * y for x, y in zip(d, east)), sum(x * y for x, y in zip(d, north))))
    return s, e, az % 360


def ground(a, b):
    """Great circle on the sphere (km)."""
    (u, _), (v, _) = sphere(a[0], a[1], 0), sphere(b[0], b[1], 0)
    c = sum(x * y for x, y in zip(u, v)) / R**2
    return R * math.acos(max(-1, min(1, c)))


def orbit(h, inclination=None):
    """Circular orbit, height above the equatorial radius."""
    a = A + h
    t = 2 * math.pi * math.sqrt(a**3 / GM)
    return {"radiusKm": a, "periodMin": t / 60, "speedKmS": 2 * math.pi * a / t}


def half_angle(h, elevation, earth=R):
    """Angle at the centre of the Earth from the point below the satellite to the edge of its view."""
    e = math.radians(elevation)
    return math.acos(earth * math.cos(e) / (earth + h)) - e


def footprint(h, elevation):
    g = half_angle(h, elevation)
    slant = (R + h) * math.sin(g) / math.cos(math.radians(elevation))
    # Longest pass, straight overhead. Earth's rotation is left out, then added for a 53 degree orbit
    # at its crossing of the equator (the relative motion is slowest there for a prograde orbit).
    rate = 2 * math.pi / (orbit(h)["periodMin"] * 60)
    inc = math.radians(53)
    relative = math.hypot(rate * math.sin(inc), rate * math.cos(inc) - OMEGA)
    return {
        "elevationDeg": elevation,
        "radiusKm": R * g,
        "diameterKm": 2 * R * g,
        "areaMillionKm2": 2 * math.pi * R**2 * (1 - math.cos(g)) / 1e6,
        "slantKm": slant,
        "passMin": 2 * g / rate / 60,
        "passRotatingMin": 2 * g / relative / 60,
    }


def route(name, model, height=None):
    user, sat, station = (PLACES[k] for k in ROUTES[name])
    if height:
        sat = (sat[0], sat[1], height)
    return connection(user, sat, station, model)


def connection(user, sat, station, model):
    up, e1, a1 = look(user, sat, model)
    down, e2, a2 = look(station, sat, model)
    one = (up + down) / C * 1000
    return {
        "userSlantKm": up,
        "stationSlantKm": down,
        "userElevationDeg": e1,
        "userAzimuthDeg": a1,
        "stationElevationDeg": e2,
        "stationAzimuthDeg": a2,
        "userLegMs": up / C * 1000,
        "stationLegMs": down / C * 1000,
        "oneWayMs": one,
        "thereAndBackMs": 2 * one,
        "pathThereAndBackKm": 2 * (up + down),
        "groundDistanceKm": ground(user, station),
    }


def geostationary():
    a = (GM * (SIDEREAL_DAY / (2 * math.pi)) ** 2) ** (1 / 3)
    return {"radiusKm": a, "altitudeKm": a - A, "speedKmS": 2 * math.pi * a / SIDEREAL_DAY}


def geo_latitude(elevation):
    """Highest geocentric latitude, on the satellite's own meridian, at which it stands that high."""
    return math.degrees(half_angle(geostationary()["altitudeKm"], elevation, A))


def results():
    g = {m: {n: route(n, f) for n in ROUTES} for m, f in (("ellipsoid", ellipsoid), ("sphere", sphere))}
    w = g["ellipsoid"]
    return {
        "constants": {"speedOfLightKmS": C, "speedInAirKmS": C / N_AIR, "refractiveIndexAir": N_AIR},
        "positions": {k: list(v) for k, v in PLACES.items()},
        "geostationaryOrbit": geostationary(),
        "geostationaryLatitudeLimitDeg": {str(e): geo_latitude(e) for e in (0, 5, 10, 20)},
        "lowOrbit": {str(h): orbit(h) for h in (480, 550, 630, 780, 1200)},
        "footprint550": [footprint(550, e) for e in (10, 25, 40)],
        "footprint480": [footprint(480, e) for e in (10, 25, 40)],
        # Longest distance over ground between two stations that see the same satellite, at that elevation.
        "reachOfOneSatellite550Km": {str(e): 2 * footprint(550, e)["radiusKm"] for e in (10, 25, 40)},
        "geostationaryView": {
            str(e): {
                "radiusKm": R * half_angle(35_786, e),
                "shareOfEarth": (1 - math.cos(half_angle(35_786, e))) / 2,
            }
            for e in (0, 10)
        },
        "latitudeReach53Deg": {str(e): 53 + math.degrees(half_angle(550, e)) for e in (5, 10, 25, 40)},
        "straightUp": {
            str(h): {"legMs": h / C * 1000, "fourLegsMs": 4 * h / C * 1000} for h in (480, 550, 1200, 35_786)
        },
        "routes": g,
        "lowRouteAt480Km": route("low", ellipsoid, 480),
        "comparison": {
            "ratio": w["geostationary"]["thereAndBackMs"] / w["low"]["thereAndBackMs"],
            "differenceMs": w["geostationary"]["thereAndBackMs"] - w["low"]["thereAndBackMs"],
            "ratioStraightUp": 35_786 / 550,
            "firstAircraftToStationKm": ground(PLACES["first-aircraft"], PLACES["low-ground-station"]),
        },
        "fibre": {
            "indexAssumed": 1.468,
            "msPer1000Km": 1000 / (C / 1.468) * 1000,
        },
    }


def selftest():
    """Values that can be checked with a pocket calculator or in the literature."""
    g = geostationary()
    assert abs(g["altitudeKm"] - 35_786) < 0.1 and abs(g["radiusKm"] - 42_164.2) < 0.1
    assert abs(4 * 35_786 / C * 1000 - 477.48) < 0.01
    assert abs(4 * 550 / C * 1000 - 7.338) < 0.001
    assert abs(footprint(550, 25)["radiusKm"] - 940) < 3  # G. Huston, APNIC, 2024: 940 km
    assert abs(geo_latitude(0) - 81.3) < 0.1
    # A point below the satellite sees it straight above at the distance of its height.
    for model in (ellipsoid, sphere):
        s, e, _ = look((0, -150, 0), (0, -150, 35_786), model)
        assert abs(s - 35_786) < 1e-6 and abs(e - 90) < 1e-5
    # Published look angles: T. Soler and D. W. Eisemann, Journal of Surveying Engineering, 1994, table for
    # the satellite's own meridian. Ellipsoid, orbit radius 42,200 km as in that paper, two decimals.
    for lat, published in ((45, 38.2164), (60, 21.9811), (75, 6.3989), (80, 1.3467)):
        assert abs(look((lat, 0, 0), (0, 0, 42_200 - A), ellipsoid)[1] - published) < 0.01
    # The slant distance to the edge of a footprint agrees with the one between two positions.
    f = footprint(550, 25)
    s, e, _ = look((math.degrees(f["radiusKm"] / R), 10, 0), (0, 10, 550), sphere)
    assert abs(s - f["slantKm"]) < 1e-6 and abs(e - 25) < 1e-6


def rounded(x):
    if isinstance(x, dict):
        return {k: rounded(v) for k, v in x.items()}
    if isinstance(x, list):
        return [rounded(v) for v in x]
    return round(x, 4) if isinstance(x, float) else x


def compare(stored, fresh, path=""):
    bad = []
    if isinstance(fresh, dict):
        for k, v in fresh.items():
            bad += compare(stored[k], v, f"{path}/{k}") if k in stored else [f"{path}/{k} is missing"]
    elif isinstance(fresh, list):
        for i, v in enumerate(fresh):
            bad += compare(stored[i], v, f"{path}/{i}")
    elif abs(stored - fresh) > 1e-3:
        bad.append(f"{path}: stored {stored}, calculated {fresh}")
    return bad


def main():
    selftest()
    if "--route" in sys.argv:
        v = [float(x) for x in sys.argv[sys.argv.index("--route") + 1 :][:9]]
        for name, model in (("sphere", sphere), ("ellipsoid", ellipsoid)):
            print(name, json.dumps(rounded(connection(v[0:3], v[3:6], v[6:9], model)), indent=2))
        return 0
    r = rounded(results())
    if "--json" in sys.argv:
        print(json.dumps(r, indent=2))
        return 0
    if "--check" in sys.argv:
        with open(sys.argv[sys.argv.index("--check") + 1], encoding="utf-8") as f:
            bad = compare(json.load(f)["calculation"], r)
        print("\n".join(bad) if bad else "stored numbers agree with this script")
        return 1 if bad else 0
    o, g = r["lowOrbit"]["550"], r["geostationaryOrbit"]
    print(f"geostationary: {g['altitudeKm']} km above the equator, radius {g['radiusKm']} km, {g['speedKmS']} km/s")
    print(f"550 km: once around in {o['periodMin']} min, {o['speedKmS']} km/s")
    for f in r["footprint550"]:
        print(
            f"  seen above {f['elevationDeg']:>2} deg: radius {f['radiusKm']:7.1f} km, {f['areaMillionKm2']:.2f} million km2,"
            f" farthest slant {f['slantKm']:.0f} km, at most {f['passMin']:.1f} to {f['passRotatingMin']:.1f} min"
        )
    print("geostationary satellites stop at latitude:", r["geostationaryLatitudeLimitDeg"])
    print("a 53 degree orbit at 550 km serves up to latitude:", r["latitudeReach53Deg"])
    for model, routes in r["routes"].items():
        for name, x in routes.items():
            print(f"{model:9} {name}:")
            print(
                f"    aircraft {x['userSlantKm']:.1f} km at {x['userElevationDeg']:.1f} deg, azimuth {x['userAzimuthDeg']:.1f};"
                f" station {x['stationSlantKm']:.1f} km at {x['stationElevationDeg']:.1f} deg, azimuth {x['stationAzimuthDeg']:.1f}"
            )
            print(
                f"    legs {x['userLegMs']:.2f} + {x['stationLegMs']:.2f} = one way {x['oneWayMs']:.2f} ms,"
                f" there and back {x['thereAndBackMs']:.2f} ms over {x['pathThereAndBackKm']:.0f} km;"
                f" aircraft to station over ground {x['groundDistanceKm']:.0f} km"
            )
    print("comparison:", r["comparison"])
    print("straight up:", r["straightUp"])
    print("the low route with the satellite at 480 km:", r["lowRouteAt480Km"])
    print("view of a geostationary satellite:", r["geostationaryView"])
    return 0


if __name__ == "__main__":
    sys.exit(main())
