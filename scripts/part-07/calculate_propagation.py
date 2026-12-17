#!/usr/bin/env python3
"""Light through a cable under the Pacific against light from satellite to satellite, calculated again.

    python3 scripts/part-07/calculate_propagation.py            compare with the stored results
    python3 scripts/part-07/calculate_propagation.py --write    store them
    python3 scripts/part-07/calculate_propagation.py --more     also a whole day, the sphere against the
                                                                ellipsoid, and 72 phasings (minutes)

Reads the facts in data/raw/space/propagation.json and fills `results` there. src/lib/space/route.ts and
race.ts work the same things out in the browser; tests/unit/space-race.test.ts compares them with the
results stored here. The two share no code: this one uses axes that keep still (z to the north pole),
angles along the orbit and geographic positions; the other one unit vectors in the axes of the engine.

Only the standard library. Nothing here is measured and no route is an observed one.
"""
import heapq
import json
import math
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
FILE = ROOT / "data/raw/space/propagation.json"
record = json.loads(FILE.read_text())
FACT = {f["id"]: f["value"] for f in record["facts"]}
NETWORK = json.loads((ROOT / "src/lib/data/network.json").read_text())
CITY = {h["city"]: (h["lat"], h["lon"]) for h in NETWORK["hubs"]}

C = FACT["speed-of-light"]  # m/s
GLASS = C / FACT["group-index"]
RADIUS = 6_371_000.0  # the sphere of the engine
GM = 3.986004418e14
SPIN = 7.2921159e-5  # rad/s against the stars


# ── The Earth ────────────────────────────────────────────────────────────────


def ground(a, b, radius=RADIUS):
    """Metres along the surface of a sphere (haversine)."""
    (la, lo), (lb, mo) = [(math.radians(x), math.radians(y)) for x, y in (a, b)]
    h = math.sin((lb - la) / 2) ** 2 + math.cos(la) * math.cos(lb) * math.sin((mo - lo) / 2) ** 2
    return 2 * radius * math.asin(math.sqrt(h))


def geodesic(p, q, a=6_378_137.0, f=1 / 298.257223563):
    """Metres along the surface of WGS 84 (Vincenty, inverse)."""
    b = a * (1 - f)
    u1, u2 = (math.atan((1 - f) * math.tan(math.radians(x[0]))) for x in (p, q))
    l = lam = math.radians(q[1] - p[1])
    for _ in range(200):
        s = math.hypot(math.cos(u2) * math.sin(lam), math.cos(u1) * math.sin(u2) - math.sin(u1) * math.cos(u2) * math.cos(lam))
        c = math.sin(u1) * math.sin(u2) + math.cos(u1) * math.cos(u2) * math.cos(lam)
        sigma = math.atan2(s, c)
        sa = math.cos(u1) * math.cos(u2) * math.sin(lam) / s
        c2 = 1 - sa * sa
        cm = c - 2 * math.sin(u1) * math.sin(u2) / c2
        k = f / 16 * c2 * (4 + f * (4 - 3 * c2))
        new = l + (1 - k) * f * sa * (sigma + k * s * (cm + k * c * (2 * cm * cm - 1)))
        if abs(new - lam) < 1e-13:
            break
        lam = new
    uu = c2 * (a * a - b * b) / (b * b)
    big = 1 + uu / 16384 * (4096 + uu * (-768 + uu * (320 - 175 * uu)))
    small = uu / 1024 * (256 + uu * (-128 + uu * (74 - 47 * uu)))
    d = small * s * (cm + small / 4 * (c * (2 * cm * cm - 1) - small / 6 * cm * (4 * s * s - 3) * (4 * cm * cm - 3)))
    return b * big * (sigma - d)


def sphere_point(place, radius=RADIUS):
    la, lo = map(math.radians, place)
    return (radius * math.cos(la) * math.cos(lo), radius * math.cos(la) * math.sin(lo), radius * math.sin(la))


def ellipsoid_point(place, a=6_378_137.0, f=1 / 298.257223563):
    la, lo = map(math.radians, place)
    e = f * (2 - f)
    n = a / math.sqrt(1 - e * math.sin(la) ** 2)
    return (n * math.cos(la) * math.cos(lo), n * math.cos(la) * math.sin(lo), n * (1 - e) * math.sin(la))


def planned(distance):
    """Length of the route after ITU-T G.826 for an air route distance, in metres."""
    if distance < 1e6:
        return FACT["routing-factor-short"] * distance
    return 1.5e6 if distance < 1.2e6 else FACT["routing-factor-long"] * distance


# ── The satellites ───────────────────────────────────────────────────────────


class Shell:
    """Circular orbits in Walker's pattern. Satellite (p, k) has index p · per_plane + k, k counting forwards."""

    def __init__(self, altitude, inclination, planes, per_plane, step, radius=RADIUS, node=0.0, phase=0.0):
        self.r = radius + altitude
        self.planes, self.per_plane = planes, per_plane
        self.rate = math.sqrt(GM / self.r**3)
        self.tilt = math.radians(inclination)
        self.state = [
            (
                math.radians(node + 360 * p / planes),
                math.radians(phase + 360 * k / per_plane + 360 * step * p / (planes * per_plane)),
            )
            for p in range(planes)
            for k in range(per_plane)
        ]
        # A satellite in the next plane stands at about the same angle along its orbit `shift` places on.
        ahead = (360 * step / (planes * per_plane) + 180) % 360 - 180
        shift = -round(ahead * per_plane / 360)
        # Once around, the phases have added up to `step` whole places.
        self.links = [[] for _ in self.state]
        for p in range(planes):
            for k in range(per_plane):
                q, j = (p + 1, k + shift) if p + 1 < planes else (0, k + shift + step)
                for other in (p * per_plane + (k + 1) % per_plane, q * per_plane + j % per_plane):
                    self.links[p * per_plane + k].append(other)
                    self.links[other].append(p * per_plane + k)

    @property
    def period(self):
        return 2 * math.pi / self.rate

    def positions(self, t):
        ci, si = math.cos(self.tilt), math.sin(self.tilt)
        out = []
        for node, phase in self.state:
            u, w = phase + self.rate * t, node - SPIN * t
            cu, su, cw, sw = math.cos(u), math.sin(u), math.cos(w), math.sin(w)
            out.append((self.r * (cu * cw - su * ci * sw), self.r * (cu * sw + su * ci * cw), self.r * su * si))
        return out


class HypatiaShell(Shell):
    """The same shell as the simulator Hypatia sets it up: every second plane half a place ahead,
    links between satellites of equal number, the radius and the mean motion of its file."""

    def __init__(self):
        super().__init__(550_000, 53, 72, 22, 0, radius=6_378_135.0)
        self.rate = 15.19 * 2 * math.pi / 86_400
        sidereal = math.radians(99.96779)  # Greenwich at the epoch of its orbits, 2000-01-01 00:00 UTC
        self.state = [(n - sidereal, u + (i // 22 % 2) * math.pi / 22) for i, (n, u) in enumerate(self.state)]


def segment_clears(p, q, low):
    """Whether the straight line between two points keeps a distance `low` from the middle of the Earth."""
    d = [b - a for a, b in zip(p, q)]
    square = sum(x * x for x in d)
    k = min(1.0, max(0.0, -sum(a * x for a, x in zip(p, d)) / square))
    return sum((a + k * x) ** 2 for a, x in zip(p, d)) >= low * low


def route(shell, t, a, b, elevation=None, clear=None, radius=RADIUS):
    """Shortest way from point a over the satellites to point b: metres and indices, or None."""
    elevation = FACT["lowest-elevation"] if elevation is None else elevation
    clear = FACT["clearance"] * 1000 if clear is None else clear
    sat = shell.positions(t)
    least = math.sin(math.radians(elevation))

    def seen(g):
        size = math.sqrt(sum(x * x for x in g))
        out = {}
        for i, s in enumerate(sat):
            far = math.dist(s, g)
            if far < 4e6 and sum((x - y) * y for x, y in zip(s, g)) >= least * far * size:
                out[i] = far
        return out

    up, down = seen(a), seen(b)
    best, end = math.inf, None
    far, via, queue = dict(up), {}, [(d, i) for i, d in up.items()]
    heapq.heapify(queue)
    done = set()
    while queue:
        d, i = heapq.heappop(queue)
        if i in done:
            continue
        if d >= best:
            break
        done.add(i)
        if i in down and d + down[i] < best:
            best, end = d + down[i], i
        for j in shell.links[i]:
            if j in done:
                continue
            n = d + math.dist(sat[i], sat[j])
            if n < far.get(j, math.inf) and segment_clears(sat[i], sat[j], radius + clear):
                far[j], via[j] = n, i
                heapq.heappush(queue, (n, j))
    if end is None:
        return None
    way = [end]
    while way[-1] in via:
        way.append(via[way[-1]])
    return best, way[::-1]


def spread(shell, a, b, duration, step, **limits):
    """Delays in ms at moments `step` seconds apart: least, middle, greatest, and the share with a route."""
    looks = int(duration / step)
    found = [(r[0], k * step, len(r[1])) for k in range(looks) if (r := route(shell, k * step, a, b, **limits))]
    if not found:
        return None
    found.sort()
    middle = found[(len(found) - 1) // 2]
    ms = lambda metres: metres / C * 1e3
    return {
        "leastMs": round(ms(found[0][0]), 4),
        "medianMs": round(ms(middle[0]), 4),
        "mostMs": round(ms(found[-1][0]), 4),
        "leastKm": round(found[0][0] / 1e3, 1),
        "medianKm": round(middle[0] / 1e3, 1),
        "mostKm": round(found[-1][0] / 1e3, 1),
        "satellites": [min(f[2] for f in found), max(f[2] for f in found)],
        "reach": round(len(found) / looks, 4),
        "typical": middle[1],
    }


def break_even(altitude, detour=1.0):
    """Metres over the ground at which one satellite exactly half way is as quick as fiber (secant on the angle)."""
    r = RADIUS + altitude
    def gain(d):
        half = d / 2 / RADIUS
        slant = math.hypot(r * math.sin(half), r * math.cos(half) - RADIUS)
        return FACT["group-index"] * detour * d - 2 * slant
    a, b = 1e5, 9e6
    while b - a > 1e-3:
        m = (a + b) / 2
        a, b = (m, b) if gain(m) < 0 else (a, m)
    return b


def licensed(altitude=None):
    return Shell(
        1000 * FACT["shell-altitude"] if altitude is None else altitude,
        FACT["shell-inclination"],
        FACT["shell-planes"],
        FACT["shell-per-plane"],
        FACT["shell-step"],
    )


# ── Results ──────────────────────────────────────────────────────────────────


def cable():
    """The way through glass, with the sea at its least, as the example of Part 05, and at its most."""
    toucheng, segundo = FACT["toucheng"], FACT["el-segundo"]
    land = [planned(ground(CITY["Taipei"], toucheng)), planned(ground(segundo, CITY["Los Angeles"]))]
    least = round(geodesic(FACT["toucheng"], FACT["el-segundo-shore"]) / 1e3)
    out = {"landKm": [round(x / 1e3, 3) for x in land]}
    for name, sea in (("least", least), ("example", FACT["sea-example"]), ("most", FACT["trunk"] + FACT["branch"])):
        km = sea + sum(land) / 1e3
        out[name] = {"seaKm": sea, "km": round(km, 3), "ms": round(km * 1e3 / GLASS * 1e3, 4)}
    return out


def results():
    tpe, lax = sphere_point(CITY["Taipei"]), sphere_point(CITY["Los Angeles"])
    shell = licensed()
    main = spread(shell, tpe, lax, shell.period, 20)
    glass = cable()
    sample = route(shell, main["typical"], tpe, lax)
    line = ground(CITY["Taipei"], CITY["Los Angeles"])
    out = {
        "speedInGlassKmS": round(GLASS / 1e3, 3),
        "greatCircleKm": round(line / 1e3, 3),
        "greatCircleInGlassMs": round(line / GLASS * 1e3, 4),
        "cable": glass,
        "space": {**main, "periodS": round(shell.period, 3), "stepS": 20},
        "typicalMoment": {
            "t": main["typical"],
            "km": round(sample[0] / 1e3, 3),
            "ms": round(sample[0] / C * 1e3, 4),
            "satellites": len(sample[1]),
            "differenceMs": round(glass["example"]["ms"] - sample[0] / C * 1e3, 4),
            "sparePerSatelliteMs": round((glass["example"]["ms"] - sample[0] / C * 1e3) / len(sample[1]), 4),
        },
        "altitudes": {
            str(h): spread(s := licensed(h * 1e3), tpe, lax, s.period, 20) for h in (340, 480, 600, 800, 1000, 1200)
        },
        # The constellation that explains coverage in this part (src/lib/space/constellation.ts).
        "teaching": None,
        "breakEvenKm": {
            f"{h}": [round(break_even(h * 1e3, f) / 1e3, 1) for f in (1, FACT["routing-factor-short"])]
            for h in (340, 480, 550, 1150)
        },
        "pairs": {},
    }
    for a, b in (("London", "Paris"), ("Taipei", "Tokyo"), ("Taipei", "Singapore"), ("London", "New York"), ("Taipei", "Reykjavík")):
        d = ground(CITY[a], CITY[b])
        out["pairs"][f"{a} - {b}"] = {
            "greatCircleKm": round(d / 1e3, 3),
            "shortestFiberMs": round(d / GLASS * 1e3, 4),
            "plannedFiberMs": round(planned(d) / GLASS * 1e3, 4),
            "space": spread(shell, sphere_point(CITY[a]), sphere_point(CITY[b]), shell.period, 30),
        }
    out["teaching"] = teaching(tpe, lax)
    out["hypatia"] = hypatia()
    return out


def teaching(a, b):
    """22 planes of 28 at 480 km, step -1, the first satellite above 28.6° N, 77.2° E at time 0 on its way north."""
    tilt = math.radians(53)
    along = math.asin(math.sin(math.radians(28.6)) / math.sin(tilt))
    east = math.atan2(math.cos(tilt) * math.sin(along), math.cos(along))
    s = Shell(480_000, 53, 22, 28, -1, node=77.2 - math.degrees(east), phase=math.degrees(along))
    return spread(s, a, b, s.period, 20)


def hypatia():
    """Paris to Luanda there and back in the first 200 s, as on the page of the simulator: 85 to 117 ms."""
    shell, r = HypatiaShell(), 6_378_135.0
    # Its ground stations reach 1,089.7 km: the length that belongs to a cone of 940.7 km on the ground.
    reach = math.hypot(940_700, 550_000)
    low = math.degrees(math.asin((shell.r**2 - r * r - reach**2) / (2 * r * reach)))
    ends = [sphere_point(p, r) for p in ((48.8566, 2.3522), (-8.8383, 13.2344))]
    rtt = [2e3 * route(shell, t, *ends, elevation=low, clear=80_000, radius=r)[0] / C for t in range(0, 200, 2)]
    return {"leastMs": round(min(rtt), 1), "mostMs": round(max(rtt), 1), "published": [FACT["hypatia-rtt-least"], FACT["hypatia-rtt-most"]]}


def more():
    tpe, lax = CITY["Taipei"], CITY["Los Angeles"]
    shell = licensed()
    print("a whole day, every 2 minutes:", spread(shell, sphere_point(tpe), sphere_point(lax), 86_400, 120))
    flat = Shell(550_000, 53, 72, 22, 65, radius=6_378_137.0)
    print("places on WGS 84, orbits above its equator:", spread(flat, ellipsoid_point(tpe), ellipsoid_point(lax), flat.period, 60))
    for e in (10, 40):
        print(f"lowest elevation {e}°:", spread(shell, sphere_point(tpe), sphere_point(lax), shell.period, 60, elevation=e))
    # FCC DA 26-36 (2026) allows up to 56 planes of up to 120 satellites at 480 km. An upper limit, no plan.
    for f in (1, 23):
        full = Shell(480_000, 53, 56, 120, f)
        print(f"56 planes of 120 at 480 km, step {f}:", spread(full, sphere_point(tpe), sphere_point(lax), full.period, 300))
    every = [spread(Shell(550_000, 53, 72, 22, f), sphere_point(tpe), sphere_point(lax), shell.period, 240) for f in range(72)]
    print("all 72 phasings: medians", min(s["medianMs"] for s in every), "to", max(s["medianMs"] for s in every),
          "- least", min(s["leastMs"] for s in every), "- most", max(s["mostMs"] for s in every),
          "- share of moments with a route, at least", min(s["reach"] for s in every))
    print("taipei - los angeles on WGS 84:", round(geodesic(tpe, lax) / 1e3, 1), "km")


def differences(a, b, at=""):
    if isinstance(a, dict) and isinstance(b, dict):
        return [d for k in a.keys() | b.keys() for d in differences(a.get(k), b.get(k), f"{at}/{k}")]
    if isinstance(a, list) and isinstance(b, list) and len(a) == len(b):
        return [d for i, (x, y) in enumerate(zip(a, b)) for d in differences(x, y, f"{at}/{i}")]
    if all(isinstance(x, (int, float)) for x in (a, b)):
        return [] if abs(a - b) <= 1e-6 + 1e-7 * abs(b) else [f"{at}: {a}, stored {b}"]
    return [] if a == b else [f"{at}: {a}, stored {b}"]


if __name__ == "__main__":
    found = json.loads(json.dumps(results()))
    if "--write" in sys.argv:
        record["results"] = found
        FILE.write_text(json.dumps(record, ensure_ascii=False, indent=2) + "\n")
        print(json.dumps(found, ensure_ascii=False, indent=2))
    else:
        wrong = differences(found, record.get("results"))
        print("\n".join(wrong) or "all results are as stored")
        if wrong:
            sys.exit(1)
    if "--more" in sys.argv:
        more()
