"""The street in front of the home of "How data travels", and what lies under it.

Road, pavements, lane, small park, street furniture; the block of ground that opens, with the
ducts, chambers and pipes in it; the trench that shows the ducts on their way to the
exchange; and the fibre cables outside the flat. Positions: src/lib/travel/layout/street.json
and cables.json. Proportions and sources: research/architectural-references/modelling-street.md.

Run after build_city.py:  .venv/bin/python scripts/assets/build_street.py
"""

import pathlib
import random
import sys

import bpy
import numpy as np
import shapely
import shapely.affinity

sys.path.insert(0, str(pathlib.Path(__file__).parent))
import build_city as c  # noqa: E402
import forge as f  # noqa: E402
import travel as t  # noqa: E402

Kit = c.Kit
S = t.layout["street"]
BOX = shapely.box
KERB = S["kerb"]  # height of the pavements above the road; plots and pavements are y = 0
ROAD = -KERB
(PZ0, PZ1), (CZ0, CZ1), (FZ0, FZ1) = (S["road"][k] for k in ("pavement", "carriageway", "farPavement"))
(OX0, OX1), (OZ0, OZ1), DEPTH = S["opening"]["x"], S["opening"]["z"], S["opening"]["depth"]
(TX0, TX1), (TZ0, TZ1), TRENCH = S["trench"]["x"], S["trench"]["z"], S["trench"]["depth"]
NEAR = BOX(*c.STREET[0])
WEST = BOX(*c.STREET[1])
OPENING = BOX(OX0, OZ0, OX1, OZ1)
SLOT = BOX(TX0, TZ0, TX1, TZ1)
CROSSING = S["crossing"]["x"]
CENTRE = (CZ0 + CZ1) / 2
GUTTER = 0.28


def flats(region, least=1e-4):
    return [g for g in getattr(region, "geoms", [region]) if g.geom_type == "Polygon" and g.area > least]


def spread(region, step):
    """Points on a grid inside a region, for shade that needs corners to live on."""
    x0, z0, x1, z1 = region.bounds
    xs, zs = np.arange(x0 + step / 2, x1, step), np.arange(z0 + step / 2, z1, step)
    return [(x, z) for x in xs for z in zs]


# ── Plan ───────────────────────────────────────────────────────────────────────
class Plan:
    """Everything that is flat, as regions of x and z."""

    def __init__(self, city):
        self.r = random.Random(8)
        self.solid = shapely.unary_union([p for p in c.footprints(city) if p.distance(NEAR) < 6]).buffer(0.2, join_style="mitre").buffer(-0.2, join_style="mitre")
        shapely.prepare(self.solid)
        both = NEAR.union(WEST)
        near = lambda v: PZ0 if abs(v - PZ0) < 0.4 else FZ1 if abs(v - FZ1) < 0.4 else v  # noqa: E731
        lanes = [(q[0], near(q[1]), q[2], near(q[3]), q[4]) for q in city.roads if q[4] in ("lane", "alley")]
        ways = shapely.unary_union([BOX(*q[:4]) for q in lanes])
        self.lanes = ways.intersection(NEAR)
        self.verge = ways.difference(ways.buffer(-0.35, join_style="mitre"))
        self.mouths = []
        for u0, v0, u1, v1, kind in lanes:
            if kind != "lane" or u1 - u0 > v1 - v0:
                continue
            if abs(v1 - PZ0) < 0.01:
                self.mouths.append(BOX(u0, PZ0, u1, PZ1))
            elif abs(v0 - FZ1) < 0.01:
                self.mouths.append(BOX(u0, FZ0, u1, FZ1))
        self.mouths.append(BOX(10.6, PZ0, 15.6, PZ1))
        mouths = shapely.unary_union(self.mouths)
        x0, x1 = WEST.bounds[0], NEAR.bounds[2]

        def pavement(lo, hi, edge):
            # Corners towards the lanes are rounded, the side of the plots stays straight.
            back = BOX(x0 - 9, lo - (9 if edge > 0 else 0), x1 + 9, hi + (0 if edge > 0 else 9))
            wide = shapely.unary_union([BOX(m.bounds[0], m.bounds[1] - 20, m.bounds[2], m.bounds[3] + 20) for m in self.mouths if m.intersects(back)])
            p = back.difference(wide)
            return p.buffer(-1.4, 6).buffer(1.4, 6).intersection(BOX(x0, lo, x1, hi))

        self.north, self.south = pavement(PZ0, PZ1, 1), pavement(FZ0, FZ1, -1)
        self.pave = self.north.union(self.south)
        self.ramps = shapely.unary_union([BOX(x0, PZ0, x1, PZ1), BOX(x0, FZ0, x1, FZ1)]).difference(self.pave).buffer(0)
        self.road = BOX(x0, CZ0, x1, CZ1)
        self.park = BOX(S["park"]["x"][0], S["park"]["z"][0], S["park"]["x"][1], S["park"]["z"][1])
        self.blocks = NEAR.difference(shapely.unary_union([self.lanes, self.park, BOX(x0, PZ0, x1, FZ1)])).buffer(-0.02).buffer(0.02, join_style="mitre")
        self.both = both
        self.mark()
        self.green()
        del mouths

    @staticmethod
    def height(z):
        """Lanes lie level with the plots and slope down to the road across the pavement."""
        s = np.clip(np.where(z < CENTRE, (z - PZ0) / (PZ1 - PZ0), (FZ1 - z) / (FZ1 - FZ0)), 0, 1)
        return float(ROAD * s)

    def tone(self, q, base=1.0):
        """Shade that walls and crowns of trees lay on the ground."""
        p = shapely.points(q)
        v = 0.6 + 0.4 * np.clip(shapely.distance(self.solid, p) / c.REACH, 0, 1)
        for x, z, r in self.crowns:
            d = np.hypot(q[:, 0] - x, q[:, 1] - z) / r
            v = np.minimum(v, 0.76 + 0.24 * np.clip(d - 0.15, 0, 1))
        return v * base

    # Markings follow the Taiwanese rules: widths and spacings in modelling-street.md.
    def mark(self):
        white, yellow, red = [], [], []
        x0, x1 = self.road.bounds[0], self.road.bounds[2]
        a, b = CROSSING
        opens = [m.bounds for m in self.mouths]
        near = [(m[0], m[2]) for m in opens if m[1] < CENTRE]
        far = [(m[0], m[2]) for m in opens if m[1] > CENTRE]

        def without(line, gaps, grow):
            for p, q in gaps:
                line = line.difference(BOX(p - grow, -99, q + grow, 99))
            # Nobody paints a piece of a few metres between two gaps.
            return shapely.unary_union([g for g in flats(line) if g.bounds[2] - g.bounds[0] > 7])

        # Two yellow lines in the middle, open in front of lanes and at the crossing.
        for z in (CENTRE - 0.15, CENTRE + 0.05):
            yellow.append(without(BOX(x0, z, x1, z + 0.1), [*near, (a - 3, b + 3)], 1.0))
        white.append(without(BOX(x0, CZ0 + 1.0, x1, CZ0 + 1.15), [*near, (a - 3, b + 3)], 1.2))
        # Crossing: stripes of 0.4 m, stop lines, and the boxes where scooters wait.
        z = CZ0 + 0.55
        while z + 0.4 < CZ1 - 0.4:
            white.append(BOX(a, z, b, z + 0.4))
            z += 1.0
        for s, z0, z1 in ((1, CZ0 + 1.25, CENTRE - 0.25), (-1, CENTRE + 0.25, CZ1 - 2.2)):
            e = b + 2.5 if s > 0 else a - 2.5
            white.append(BOX(min(e, e + s * 0.4), z0, max(e, e + s * 0.4), z1))
            g = e + s * 4.6
            white.append(BOX(min(g, g + s * 0.2), z0, max(g, g + s * 0.2), z1))
            for w in (z0, z1 - 0.1):
                white.append(BOX(min(e, g), w, max(e, g), w + 0.1))
            # An arrow straight ahead.
            m, p = (z0 + z1) / 2, e + s * 12
            white.append(shapely.Polygon([(p, m - 0.08), (p, m + 0.08), (p - s * 2.6, m + 0.08), (p - s * 2.6, m + 0.32), (p - s * 4.2, m), (p - s * 2.6, m - 0.32), (p - s * 2.6, m - 0.08)]).buffer(0))
        # Bays for parking on the side of the park.
        z0, z1 = CZ1 - 2.1, CZ1 - 0.1
        for start, n in ((-21.0, 4), (14.0, 5)):
            frame = BOX(start, z0, start + n * 5.5, z1)
            white.append(frame.difference(shapely.unary_union([BOX(start + i * 5.5 + 0.1, z0 + 0.1, start + (i + 1) * 5.5 - 0.0, z1) for i in range(n)])))
        # Bays for scooters on the side of the houses.
        p = S["scooters"]
        z0, z1 = CZ0 + GUTTER + 0.05, CZ0 + GUTTER + 2.1
        frame = BOX(p["x"][0], z0, p["x"][1], z1)
        n = round((p["x"][1] - p["x"][0]) / 1.0)
        white.append(frame.difference(shapely.unary_union([BOX(p["x"][0] + i + 0.05, z0, p["x"][0] + i + 1, z1 - 0.05) for i in range(n)])))
        # No stopping near the corners (red), no parking elsewhere (yellow).
        line = BOX(x0, CZ0 + 0.3, x1, CZ0 + 0.4)
        line = without(line, [*near, (a, b), tuple(p["x"])], 0.4)
        short = shapely.unary_union([BOX(q0 - 12, 0, q1 + 12, 9) for q0, q1 in [*near, (a, b)]]).buffer(4, join_style="mitre").buffer(-4, join_style="mitre")
        red.append(line.intersection(short))
        yellow.append(line.difference(short))
        line = without(BOX(x0, CZ1 - 0.4, x1, CZ1 - 0.3), [*far, (a, b), (-21, 1), (14, 41.5)], 0.4)
        short = shapely.unary_union([BOX(q0 - 8, 9, q1 + 8, 19) for q0, q1 in [*far, (a, b)]])
        red.append(line.intersection(short))
        yellow.append(line.difference(short))
        self.white, self.yellow, self.red = (shapely.unary_union(q).intersection(self.road) for q in (white, yellow, red))
        # Lanes: a crossing in the line of the pavement and lines along the sides. No stop line: there are no signals.
        lane = []
        m = next(q for q in opens if abs(q[0] - S["lane"]["carriageway"][0]) < 0.1)
        x = m[0] + 0.5
        while x + 0.4 < m[2] - 0.3:
            lane.append(BOX(x, PZ0 + 0.3, x + 0.4, PZ1 - 0.35))
            x += 1.0
        for x in (m[0] + 0.45, m[2] - 0.55):
            lane.append(BOX(x, NEAR.bounds[1], x + 0.1, PZ0 - 1.6))
        self.lane_white = shapely.unary_union(lane)
        # Where the road was opened for pipes and closed again.
        z = S["ducts"]["z"]
        self.patches = [
            (BOX(x0, z - 0.6, x1, z + 0.6), 0.93), (BOX(-27.2, CZ0 + GUTTER, -26.0, 11.0), 0.95), (BOX(19.5, 5.6, 25.8, 7.5), 0.92),
            (BOX(-58, 8.4, -49.5, 10.4), 0.95), (BOX(33.0, 8.3, 34.4, CZ1 - GUTTER), 0.94), (BOX(-118, 8.6, -104, 10.2), 0.94), (BOX(-150, CZ0 + GUTTER, -148.6, 12), 0.94),
            *((BOX(x - 0.75, z - 0.75, x + 0.75, z + 0.75), 0.9) for x, _, z, _ in S["places"]["cover"][1:]),
        ]

    def green(self):
        """Paths and lawns of the park, and where its trees stand."""
        x0, z0, x1, z1 = self.park.bounds
        curve = lambda pts, w: c.f.smooth(pts, 4, False).buffer(w / 2, 8, cap_style="flat")  # noqa: E731
        self.square = shapely.Point(9, 35.5).buffer(6.2, 16)
        ways = [
            curve([(-32, z0 - 0.5), (-31, 22), (-22, 31), (-8, 34.5), (4, 35.5), (9, 35.5)], 2.4),
            curve([(9, 35.5), (20, 36), (31, 31), (35, 22), (36, z0 - 0.5)], 2.4),
            curve([(9, 35.5), (3, 43), (-6, 48), (-14, z1 + 0.5)], 2.0),
            curve([(-62.5, 41), (-48, 40), (-36, 34), (-26, 28.5)], 2.0),
            BOX(x0, z0, x1, z0 + 0.01),
        ]
        self.paths = shapely.unary_union([self.square, *ways[:-1]]).intersection(self.park)
        self.beds = self.park.difference(self.paths.buffer(0.1))
        r = random.Random(31)
        # No tree stands between the camera in the south-east and the house or the opening.
        self.trees = []
        for x, z, kind, size in S["park"]["trees"]:
            self.trees.append((kind, x, z, size))
        for x, z, kind, size in S["road"]["trees"]:
            self.trees.append((kind, x, z, size))
        self.crowns = [(x, z, (3.1 if kind == "tree-a" else 2.2) * size) for kind, x, z, size in self.trees]
        self.turns = [r.randrange(360) for _ in self.trees]
        pits = [BOX(x - 0.75, z - 0.5, x + 0.75, z + 0.5) for x, z, *_ in S["road"]["trees"]]
        self.pits = shapely.unary_union(pits)

    def ring(self, region, step=None):
        """Corners for the shade on a region: near walls and under trees."""
        out = []
        for x, z, r in self.crowns:
            if region.distance(shapely.Point(x, z)) < r:
                out.append((x, z))
                out += [(x + r * k * np.cos(a), z + r * k * np.sin(a)) for k, m in ((0.55, 6), (1.12, 8)) for a in np.arange(m) * 2 * np.pi / m]
        return out + (spread(region, step) if step else [])


# ── Surface ────────────────────────────────────────────────────────────────────
def road_top(k, p, area, level):
    """Asphalt with its markings, cut out of each other, so that nothing lies double."""
    road = p.road.intersection(area)
    if road.is_empty:
        return
    gutter = BOX(-999, CZ0, 999, CZ0 + GUTTER).union(BOX(-999, CZ1 - GUTTER, 999, CZ1)).intersection(road)
    paint = []
    for region, finish in ((p.white, "marking"), (p.yellow, "marking-yellow"), (p.red, "marking-red")):
        q = region.intersection(road)
        if level < 2 or finish != "marking-red":
            k.sheet(q, ROAD, finish)
            paint.append(q)
    rest = road.difference(shapely.unary_union(paint))
    if level == 0:
        side = gutter.difference(shapely.unary_union(paint))
        rest = rest.difference(gutter)
        x0, _, x1, _ = road.bounds
        r = random.Random(3)
        # Covers of the drain along the kerb, and a grating every eight metres.
        for z0, z1 in ((CZ0, CZ0 + GUTTER), (CZ1 - GUTTER, CZ1)):
            x = np.floor(x0)
            while x < x1:
                q = BOX(x + 0.012, z0 + 0.004, x + 0.988, z1 - 0.004).intersection(side)
                if int(x) % 8 == 3:
                    k.sheet(q, ROAD - 0.02, "black")
                    for i in range(12):
                        bar = BOX(x + 0.04 + i * 0.08, z0 + 0.01, x + 0.07 + i * 0.08, z1 - 0.01).intersection(area)
                        k.sheet(bar, ROAD, "galvanised", 0.8)
                else:
                    k.sheet(q, ROAD, "concrete", r.uniform(0.88, 0.98))
                x += 1
        k.sheet(side.envelope if side.geom_type == "Polygon" else gutter, ROAD - 0.022, "concrete-dark", 0.7)
    elif level == 1:
        k.sheet(gutter.difference(shapely.unary_union(paint)), ROAD, "concrete", 0.92)
        rest = rest.difference(gutter)
    for patch, tone in p.patches if level < 2 else ():
        q = patch.intersection(rest)
        k.sheet(q, ROAD, "asphalt", tone)
        rest = rest.difference(patch)
    k.sheet(rest, ROAD, "asphalt")


def pavers(k, region, tone, size=0.6, r=None):
    """Slabs with open joints above a darker bed."""
    r = r or random.Random(5)
    x0, z0, x1, z1 = region.bounds
    k.sheet(region, -0.014, "concrete-dark", lambda q: tone(q) * 0.85)
    rows = max(1, round((z1 - z0) / size))
    d = (z1 - z0) / rows
    shapely.prepare(region)
    for j in range(rows):
        x = np.floor(x0 / size) * size - (size / 2 if j % 2 else 0)
        while x < x1:
            q = BOX(x + 0.008, z0 + j * d + 0.008, x + size - 0.008, z0 + (j + 1) * d - 0.008)
            if region.intersects(q):
                v = r.choice((0.94, 0.97, 1.0, 1.0, 1.03))
                if not region.contains(q):
                    q = q.intersection(region)
                for g in flats(q) if q.area > 0.002 else ():
                    if len(g.exterior.coords) == 5:
                        e = np.asarray(shapely.box(*g.bounds).exterior.coords)[:4] if g.equals(g.envelope) else np.asarray(g.exterior.coords)[:4]
                        e = e if c.shapely.LinearRing(e).is_ccw else e[::-1]
                        e = e[::-1]
                        k.face([(a, 0.0, b) for a, b in e], "paving", tone(e) * v)
                    else:
                        k.sheet(g, 0.0, "paving", lambda w, v=v: tone(w) * v)
            x += size


def pavement_top(k, p, area, level):
    """Pavements with kerb stones; the lanes that cross them slope down to the road."""
    road = p.road.union(p.ramps)
    for side in (p.north, p.south):
        region = side.intersection(area)
        if region.is_empty:
            continue
        stone = region.intersection(road.buffer(0.15, 4))
        rest = region.difference(stone).difference(p.pits)
        for g in flats(rest):
            if level == 0 and not g.intersects(WEST.buffer(-0.1)):
                pavers(k, g, p.tone)
            else:
                k.sheet(g, 0.0, "paving", p.tone if level < 2 else 0.97, p.ring(g, 6.0) if level == 0 else p.ring(g) if level == 1 else ())
        k.sheet(stone.difference(p.pits), 0.0, "kerb", 1.02)
        # The side of the kerb, down to the road or to the ramp beside it.
        for g in flats(region):
            e = np.asarray(g.exterior.coords)
            e = e if not g.exterior.is_ccw else e[::-1]
            for a, b in zip(e, e[1:]):
                m = shapely.Point((a + b) / 2)
                if road.distance(m) < 0.01 and area.buffer(-0.01).contains(m):
                    h = [p.height(q[1]) for q in (a, b)] if p.ramps.distance(m) < 0.01 else [ROAD, ROAD]
                    k.face([(b[0], h[1], b[1]), (a[0], h[0], a[1]), (a[0], 0, a[1]), (b[0], 0, b[1])], "kerb", 0.82)
        if level < 2:
            for g in flats(p.pits.intersection(region)):
                x0, z0, x1, z1 = g.bounds
                k.sheet(g.buffer(-0.08, join_style="mitre"), -0.05, "soil", 0.7)
                k.sheet(g.difference(g.buffer(-0.08, join_style="mitre")), 0.0, "concrete", 0.95)
    ramps = p.ramps.intersection(area)
    lift = lambda a, b: (a, p.height(b), b)  # noqa: E731
    k.sheet(ramps.difference(p.lane_white), 0, "asphalt", 0.96, lift=lift)
    if level < 2:
        k.sheet(p.lane_white.intersection(ramps), 0, "marking", lift=lift)


def lawn(q):
    """Grass is never of one colour: soft patches of a few metres."""
    x, z = q[:, 0], q[:, 1]
    return 1 + 0.035 * np.sin(0.31 * x + 0.17 * z) + 0.03 * np.sin(0.13 * x - 0.43 * z + 1.3) + 0.025 * np.sin(0.57 * x + 0.49 * z + 4)


def ground(p, level):
    """What stays closed around the opening."""
    k = Kit()
    area = NEAR.difference(OPENING).difference(SLOT)
    road_top(k, p, area, level)
    pavement_top(k, p, area, level)
    lanes = p.lanes.intersection(area)
    if level < 2:
        k.sheet(p.lane_white.intersection(lanes), 0.0, "marking")
        side = p.verge.intersection(lanes).difference(BOX(-200, PZ0 - 0.6, 200, FZ1 + 0.6))
        k.sheet(side, 0.0, "concrete", lambda q: p.tone(q, 0.9))
        lanes = lanes.difference(side)
        lanes = lanes.difference(p.lane_white)
    k.sheet(lanes, 0.0, "asphalt", lambda q: p.tone(q, 0.97))
    shown = [g for g in flats(p.solid)]
    c.yards(k, p.blocks, shown, rough=0.2 if level == 0 else 0.6)
    # The park: lawns a little above the paths.
    if level < 2:
        k.sheet(p.paths.difference(p.square), 0.0, "paving", p.tone, p.ring(p.paths))
        k.sheet(p.square.buffer(-0.5), 0.0, "paving", lambda q: p.tone(q, 0.95))
        k.sheet(p.square.difference(p.square.buffer(-0.5)), 0.0, "kerb")
        k.sheet(p.park.difference(p.paths).difference(p.beds), 0.03, "kerb", 0.96)
        k.sheet(p.beds, 0.03, "leaf", lambda q: p.tone(q, 1.0) * lawn(q), p.ring(p.beds, 8.0 if level else 4.0))
        k.skirt(p.park.difference(p.paths), 0, 0.03, "kerb", 0.85)
    else:
        k.sheet(p.paths.simplify(0.2), 0.0, "paving")
        k.sheet(p.park.difference(p.paths.simplify(0.2)), 0.0, "leaf", 0.95)
    return k


def west(p, level):
    """The road on its way to the exchange: kerbs and lines, no more."""
    k = Kit()
    area = WEST.difference(SLOT)
    for part in (lambda: road_top(k, p, area, max(1, level)), lambda: pavement_top(k, p, area, max(1, level))):
        part()
    return k


# ── Things on the street ───────────────────────────────────────────────────────
def cover(k, x, z, y=ROAD, r=0.35, detail=True, finish="grey", tone=0.62):
    """A round cover of cast iron in its frame, a little above the road around it."""
    profile = [(r + 0.09, y), (r + 0.075, y + 0.01), (r + 0.012, y + 0.01), (r + 0.01, y + 0.001), (r, y + 0.001), (r - 0.004, y + 0.01), (r * 0.9, y + 0.01), (r * 0.88, y + 0.004), (0, y + 0.004)]
    k.turned(profile, ["concrete-dark", finish, finish, "black", finish, finish, finish, finish], 24 if detail else 12, (x, 0, z), tone=tone)
    if not detail:
        return
    # A raised pattern that gives wheels a hold, with the hole for the key in the middle.
    s = r * 0.17
    for i in range(-4, 5):
        for j in range(-4, 5):
            u, v = i * s * 1.12, j * s * 1.12
            if np.hypot(abs(u) + s * 0.4, abs(v) + s * 0.4) > r * 0.86 or (i == 0 and j == 0):
                continue
            a, b = (s * 0.42, s * 0.16) if (i + j) % 2 else (s * 0.16, s * 0.42)
            k.box(x + u - a, x + u + a, y + 0.004, y + 0.011, z + v - b, z + v + b, finish, "dlrb", tone * 1.2)


def lamp(k, level):
    """A street light of six metres: a tapered pole, a bent arm, a flat head. The arm looks north."""
    n = 10 if level == 0 else 5
    if level == 0:
        k.box(-0.2, 0.2, 0, 0.03, -0.2, 0.2, "galvanised")
        for sx in (-0.14, 0.14):
            for sz in (-0.14, 0.14):
                k.turned([(0.02, 0.03), (0.02, 0.07), (0, 0.07)], "steel", 6, (sx, 0, sz))
        k.box(-0.05, 0.05, 0.6, 0.95, 0.085, 0.098, "grey", "b")
    k.turned([(0.1, 0.02), (0.1, 1.1), (0.085, 1.16), (0.055, 5.0)], "grey", n, crease=60)
    arm = c.t.rounded([(0, 4.9, 0), (0, 5.7, -0.05), (0, 5.92, -1.0), (0, 5.97, -1.6)], 0.7, 4 if level == 0 else 2)
    k.tube(arm, 0.045, "grey", 8 if level == 0 else 4, False)
    k.box(-0.14, 0.14, 5.92, 6.0, -2.2, -1.45, "grey", "")
    if level == 0:
        k.flat(-0.1, 0.1, 5.93, 5.98, -1.445, "graphite")
        k.face([(-0.11, 5.915, -2.15), (0.11, 5.915, -2.15), (0.11, 5.915, -1.65), (-0.11, 5.915, -1.65)], "white")


def bench(k, level):
    """A park bench with slats of wood on frames of steel, 1.6 m long."""
    if level:
        k.box(-0.8, 0.8, 0.38, 0.45, -0.22, 0.22, "oak-dark")
        k.box(-0.8, 0.8, 0.5, 0.82, -0.3, -0.25, "oak-dark")
        return
    for x in (-0.62, 0.62):
        k.box(x - 0.025, x + 0.025, 0, 0.4, 0.14, 0.2, "graphite", "dt")
        k.box(x - 0.025, x + 0.025, 0, 0.4, -0.22, -0.16, "graphite", "dt")
        k.box(x - 0.025, x + 0.025, 0.37, 0.41, -0.22, 0.2, "graphite", "t")
        k.face([(x + 0.025, 0.4, -0.16), (x + 0.025, 0.4, -0.22), (x + 0.025, 0.84, -0.33), (x + 0.025, 0.84, -0.28)], "graphite")
        k.face([(x - 0.025, 0.4, -0.22), (x - 0.025, 0.4, -0.16), (x - 0.025, 0.84, -0.28), (x - 0.025, 0.84, -0.33)], "graphite")
    for i in range(4):
        z = -0.2 + i * 0.115
        k.box(-0.8, 0.8, 0.41, 0.445, z, z + 0.095, "oak-dark", "", 0.94 + 0.03 * (i % 3))
    for i in range(3):
        y, z = 0.53 + i * 0.11, -0.225 - i * 0.028
        k.box(-0.8, 0.8, y, y + 0.09, z - 0.015, z + 0.015, "oak-dark", "", 0.94 + 0.03 * (i % 2))


def loft(k, rings, finish, tone=1.0, ends=True):
    """A smooth body through closed rings with the same number of points."""
    r = [np.asarray(q, float) for q in rings]
    n = len(r[0])
    normals = []
    for i, q in enumerate(r):
        along = r[min(i + 1, len(r) - 1)] - r[max(i - 1, 0)]
        around = np.roll(q, -1, 0) - np.roll(q, 1, 0)
        m = np.cross(around, along)
        m /= np.linalg.norm(m, axis=1)[:, None] + 1e-9
        out = q - q.mean(0)
        m[np.einsum("ij,ij->i", m, out) < 0] *= -1
        normals.append(m)
    for i in range(len(r) - 1):
        for j in range(n):
            a = (j + 1) % n
            pts, nn = [r[i][j], r[i][a], r[i + 1][a], r[i + 1][j]], [normals[i][j], normals[i][a], normals[i + 1][a], normals[i + 1][j]]
            if np.cross(pts[1] - pts[0], pts[2] - pts[0]) @ (nn[0] + nn[2]) < 0:
                pts, nn = pts[::-1], nn[::-1]
            k.face(pts, finish, tone, nn)
    if ends:
        for q, o in ((r[0], r[1]), (r[-1], r[-2])):
            m = np.cross(q[1] - q[0], q[2] - q[0])
            k.face(q if m @ (q.mean(0) - o.mean(0)) > 0 else q[::-1], finish, tone)


def oval(z, y, w, h, n=10, power=2.6, lean=0.0):
    """A rounded cross-section at a place along the scooter."""
    a = (np.arange(n) + 0.5) * 2 * np.pi / n
    cx = np.sign(np.cos(a)) * np.abs(np.cos(a)) ** (2 / power) * w
    cy = np.sign(np.sin(a)) * np.abs(np.sin(a)) ** (2 / power) * h
    return [(x, y + v, z + lean * v) for x, v in zip(cx, cy)]


def pots(k, level):
    """Plants in pots along a wall; the wall stands to the north."""
    r = random.Random(77)
    for i, (x, size, high) in enumerate(((-0.62, 0.17, 0.3), (-0.2, 0.13, 0.22), (0.14, 0.15, 0.26), (0.58, 0.2, 0.24))):
        z = 0.2 + 0.03 * (i % 2)
        k.turned([(size * 0.72, 0), (size, high), (size * 0.9, high), (size * 0.88, high - 0.03), (0, high - 0.03)] if not level else [(size * 0.72, 0), (size, high), (0, high)], ["tile-clay"] * 3 + ["soil"] if not level else ["tile-clay", "soil"], 12 if not level else 5, (x, 0, z), crease=40)
        c.leaves(k, r, (x, high + size * 1.3, z), (size * 0.9, size * 1.3, size * 0.9), 26 if not level else 5, 0.16 if not level else 0.3)


def scooter(k, level):
    """A parked 125 cm³ scooter, 1.85 m long, its front to the south, leaning on nothing."""
    body, dark = "grey", "graphite"
    n = 14 if level == 0 else 7
    for z in (0.62, -0.62):
        if level == 0:
            k.turned([(0.0, -0.035), (0.13, -0.035), (0.15, -0.045), (0.2, -0.052), (0.232, -0.03), (0.232, 0.03), (0.2, 0.052), (0.15, 0.045), (0.13, 0.035), (0.0, 0.035)], ["steel", "steel", "black", "black", "black", "black", "black", "steel", "steel"], n, (0, 0.235, z), "x", crease=50)
        else:
            k.turned([(0.0, -0.05), (0.23, -0.05), (0.23, 0.05), (0.0, 0.05)], "black", n, (0, 0.235, z), "x")
    m = 10 if level == 0 else 6
    # Tail and engine cover, seat, floor, leg shield, fender, head.
    loft(k, [oval(-0.92, 0.72, 0.05, 0.05, m), oval(-0.8, 0.69, 0.11, 0.09, m), oval(-0.55, 0.63, 0.16, 0.14, m), oval(-0.25, 0.56, 0.17, 0.19, m), oval(-0.08, 0.5, 0.16, 0.2, m), oval(-0.02, 0.46, 0.14, 0.17, m)], body)
    loft(k, [oval(-0.86, 0.81, 0.09, 0.03, m), oval(-0.7, 0.82, 0.13, 0.045, m), oval(-0.45, 0.8, 0.14, 0.05, m), oval(-0.2, 0.77, 0.14, 0.045, m), oval(0.02, 0.75, 0.1, 0.04, m)], dark)
    k.box(-0.16, 0.16, 0.28, 0.36, -0.12, 0.36, dark)
    shield = [(0.3, 0.3, 0.15, 0.035), (0.4, 0.42, 0.18, 0.04), (0.44, 0.6, 0.19, 0.045), (0.42, 0.8, 0.16, 0.05), (0.38, 0.95, 0.1, 0.05)]
    rings = []
    for z, y, w, d in shield:
        a = (np.arange(m) + 0.5) * 2 * np.pi / m
        rings.append([(w * np.sign(np.cos(q)) * abs(np.cos(q)) ** 0.7, y, z + d * np.sin(q) - 0.18 * (w * np.cos(q)) ** 2 / w) for q in a])
    loft(k, rings, body)
    loft(k, [oval(0.86, 0.36, 0.03, 0.02, m), oval(0.78, 0.46, 0.065, 0.03, m), oval(0.62, 0.5, 0.075, 0.04, m), oval(0.48, 0.46, 0.06, 0.05, m)], body)
    loft(k, [oval(0.3, 0.99, 0.09, 0.05, m), oval(0.4, 1.0, 0.13, 0.07, m), oval(0.48, 0.98, 0.1, 0.06, m)], body)
    k.box(-0.14, 0.14, 0.3, 0.44, -0.62, -0.3, dark, "d") if level == 0 else None
    if level:
        return
    k.tube([(-0.33, 1.02, 0.2), (-0.12, 1.02, 0.33), (0.12, 1.02, 0.33), (0.33, 1.02, 0.2)], 0.016, dark, 6)
    for s in (-1, 1):
        k.tube([(s * 0.21, 1.03, 0.28), (s * 0.27, 1.2, 0.3)], 0.006, dark, 4, False)
        loft(k, [[(s * 0.28 + 0.055 * np.cos(a), 1.22 + 0.036 * np.sin(a), 0.29 + d) for a in np.arange(8) * np.pi / 4] for d in (0, 0.02)], dark)
        k.tube([(s * 0.06, 0.24, 0.62), (s * 0.06, 0.6, 0.5)], 0.018, "steel", 6, False)
    k.tube([(0.14, 0.3, -0.25), (0.17, 0.28, -0.45), (0.17, 0.36, -0.86)], 0.042, "steel", 8)
    k.box(-0.05, 0.05, 0.93, 1.0, 0.478, 0.495, "white", "b")
    k.box(-0.07, 0.07, 0.64, 0.7, -0.945, -0.9, "marking-red", "f")
    k.box(-0.08, 0.08, 0.42, 0.54, -0.93, -0.92, "white", "f")
    k.tube([(0.06, 0.28, -0.1), (0.1, 0.02, -0.16)], 0.011, dark, 5)


def shrubs(k, level):
    """Low planting in the park, never higher than a knee, so that the view stays open."""
    r = random.Random(23)
    for x, z, a, b, turn in S["park"]["shrubs"]:
        g = shapely.affinity.rotate(shapely.affinity.scale(shapely.Point(0, 0).buffer(1, 5 if level == 0 else 3), a, b), -turn, origin=(0, 0))
        g = shapely.affinity.translate(g, x, z)
        k.skirt(g, 0.03, 0.3, "leaf-dark", 0.78)
        k.sheet(g, 0.3, "leaf-dark", 0.92)
        for _ in range(int(a * b * (9 if level == 0 else 3.5 if level == 1 else 0))):
            q, d = r.uniform(0, 2 * np.pi), np.sqrt(r.random()) * 0.97
            at = shapely.affinity.rotate(shapely.Point(a * d * np.cos(q), b * d * np.sin(q)), -turn, origin=(0, 0))
            p, out = np.array([x + at.x, 0.34 - 0.1 * d, z + at.y]), (at.x / a * 0.6, 1, at.y / b * 0.6)
            c.tuft(k, r, p, out, 0.2 if level == 0 else 0.5, tone=0.96)


def hedge(k, r, x0, x1, z, fine):
    """A clipped hedge: an uneven body with rounded edges, and small tufts close to its surface."""
    half, high = 0.32, 0.62
    # Half of its cross-section from the ground to the middle of the top, with the normals.
    side = [((half, 0.02), (1, 0.1)), ((half * 1.04, high * 0.5), (1, 0.15)), ((half * 0.94, high * 0.88), (0.75, 0.65)), ((half * 0.6, high), (0.2, 1))]
    ring = side + [((-a, y), (-n, m)) for (a, y), (n, m) in side[::-1]]
    steps = max(2, round((x1 - x0) / (0.34 if fine else 1.6)))
    bump = 0.028 if fine else 0.015
    rows = []
    for i in range(steps + 1):
        x = x0 + (x1 - x0) * i / steps
        rows.append([(np.array([x, y, z + a]) + np.array([0, *(r.uniform(-bump, bump) for _ in "yz")]), np.array([0, m, n]), r.uniform(0.78, 1.04) * (0.72 + 0.28 * y / high)) for (a, y), (n, m) in ring])
    for p, q in zip(rows, rows[1:]):
        for i in range(len(ring) - 1):
            four = [p[i], q[i], q[i + 1], p[i + 1]]
            k.face([e[0] for e in four], "leaf-dark", [e[2] for e in four], [e[1] for e in four])
    for row, way in ((rows[0], -1), (rows[-1], 1)):
        k.face([e[0] for e in (row if way > 0 else row[::-1])], "leaf-dark", 0.84, [(way, 0.9, 0)] * len(row))
    for _ in range(int((x1 - x0) * 16) if fine else 0):
        i = r.randrange(len(ring) - 1)
        ((a, y), (n, m)), ((b, w), (o, h)) = ring[i], ring[i + 1]
        s = r.random()
        p = np.array([r.uniform(x0 + 0.05, x1 - 0.05), y + (w - y) * s, z + a + (b - a) * s])
        c.tuft(k, r, p, (0, m + (h - m) * s, n + (o - n) * s), 0.07, ("leaf-dark",), 0.8 + 0.26 * p[1] / high, 0.3)


def furniture(p, level):
    """What stands once: transformer, bollards, signs, signal of the crossing, covers."""
    k = Kit()
    fine = level == 0
    # Transformer of the power company on its plinth, louvres in the doors.
    x, z = S["transformer"]
    with k.at((x, 0, z)):
        k.box(-0.82, 0.82, 0, 0.12, -0.52, 0.52, "concrete")
        k.box(-0.71, 0.71, 0.12, 1.31, -0.41, 0.41, "leaf-dark", "d", 1.04)
        k.box(-0.75, 0.75, 1.31, 1.37, -0.45, 0.45, "leaf-dark", "d", 1.1)
        if fine:
            for s in (-0.355, 0.355):
                k.flat(s - 0.32, s + 0.32, 0.2, 1.25, 0.416, "leaf-dark", 0.9)
                for i in range(7):
                    k.flat(s - 0.22, s + 0.22, 0.32 + i * 0.07, 0.345 + i * 0.07, 0.422, "graphite")
                k.box(s + 0.24, s + 0.28, 0.75, 0.9, 0.416, 0.44, "steel", "b")
    # Bollards that keep scooters off the corners.
    for x, z in S["bollards"]:
        k.turned([(0.06, 0), (0.06, 0.78), (0.045, 0.83), (0, 0.84)] if fine else [(0.06, 0), (0.06, 0.84), (0, 0.84)], "steel" if fine else "grey", 10 if fine else 5, (x, 0, z))
        if fine:
            k.turned([(0.062, 0.6), (0.062, 0.68)], "marking", 10, (x, 0, z))
    # Posts with round and triangular signs; their faces stay blank.
    for x, z, shape in S["signs"]:
        with k.at((x, 0, z), 90):
            k.turned([(0.038, 0), (0.038, 2.75), (0, 2.75)], "grey", 8 if fine else 4)
            if shape == "disc":
                k.turned([(0, 0), (0.3, 0), (0.3, 0.02), (0.25, 0.021), (0, 0.021)], ["grey", "grey", "marking-red", "white"], 20 if fine else 8, (0, 2.42, 0.04), "z")
            else:
                for r_, d, finish in ((0.42, 0.04, "marking-red"), (0.3, 0.046, "white")):
                    k.face([(-r_ * 0.866, 2.24, d), (r_ * 0.866, 2.24, d), (0, 2.24 + r_ * 1.5, d)], finish)
    # Signals for the crossing on both sides, dark.
    a, b = CROSSING
    for x, z, turn in ((a - 0.7, PZ1 - 0.5, 0), (b + 0.7, FZ0 + 0.5, 180)):
        with k.at((x, 0, z), turn):
            k.turned([(0.11, 0), (0.11, 0.3), (0.07, 0.34), (0.06, 5.6), (0, 5.62)], "grey", 10 if fine else 5)
            k.tube([(0, 5.4, 0), (0, 5.6, 1.2), (0, 5.65, 3.4)], 0.045, "grey", 8 if fine else 4)
            for zz, y0 in ((3.0, 5.2), (0.0, 4.1)):
                for s in (1, -1):
                    with k.at((0, y0, zz), 90 * s):
                        k.box(-0.6, 0.6, 0, 0.36, 0.06, 0.28, "graphite", "b")
                        if fine:
                            for i in (-0.4, 0.0, 0.4):
                                k.turned([(0.14, 0), (0.14, 0.12)], "graphite", 10, (i, 0.18, 0.28), "z")
                                k.turned([(0.12, 0.0), (0, 0.0)], "grey", 10, (i, 0.18, 0.285), "z", 0.6)
            k.box(-0.16, 0.16, 2.2, 2.75, 0.08, 0.26, "graphite", "b")
    # A hydrant, and covers of other networks in the road.
    x, z = S["hydrant"]
    k.turned([(0.12, 0), (0.12, 0.04), (0.085, 0.06), (0.085, 0.5), (0.11, 0.52), (0.11, 0.56), (0.08, 0.62), (0.03, 0.68), (0, 0.69)] if fine else [(0.1, 0), (0.09, 0.69), (0, 0.69)], "marking-red", 12 if fine else 5, (x, 0, z))
    if fine:
        for s in (-1, 1):
            k.turned([(0.045, 0), (0.045, 0.13), (0.055, 0.13), (0.055, 0.17), (0, 0.17)], "marking-red", 10, (x, 0.4, z), "z" if s > 0 else "x")
    if level < 2:
        for x, z in S["hatches"]:
            k.box(x - 0.5, x + 0.5, 0.0, 0.008, z - 0.35, z + 0.35, "concrete-dark", "d")
            k.box(x - 0.46, x - 0.005, 0.0, 0.013, z - 0.31, z + 0.31, "galvanised", "d", 0.85)
            k.box(x + 0.005, x + 0.46, 0.0, 0.013, z - 0.31, z + 0.31, "galvanised", "d", 0.85)
    # Frame and lid of the handhole, in two halves with a tread that gives hold.
    x0, x1, z0, z1 = HX - HW / 2, HX + HW / 2, HZ - HD / 2, HZ + HD / 2
    k.box(x0 - 0.08, x1 + 0.08, -0.08, -0.03, z0 - 0.08, z1 + 0.08, "galvanised", "", 0.8)
    for p, q in ((x0 - 0.04, HX - 0.004), (HX + 0.004, x1 + 0.04)):
        k.box(p, q, -0.03, 0.004, z0 - 0.04, z1 + 0.04, "grey", "d", 0.66)
        for i in range(7) if fine else ():
            for j in range(7):
                u, v = p + 0.06 + i * (q - p - 0.12) / 6, z0 + 0.02 + j * (HD - 0.04) / 6
                du, dv = (0.026, 0.008) if (i + j) % 2 else (0.008, 0.026)
                k.box(u - du, u + du, 0.004, 0.009, v - dv, v + dv, "grey", "dlrb", 0.8)
    shrubs(k, level)
    # Hedges along the street.
    r = random.Random(17)
    for x0, x1, z in S["park"]["hedges"]:
        if level == 2:
            k.box(x0, x1, 0, 0.62, z - 0.32, z + 0.32, "leaf-dark", "d", 0.85)
        else:
            hedge(k, r, x0, x1, z, fine)
    return k


# ── Under the street ───────────────────────────────────────────────────────────
D = S["ducts"]
OUT, PITCH = D["outer"] / 2, D["pitch"]
COLUMNS = [D["z"] + (i - (D["columns"] - 1) / 2) * PITCH for i in range(D["columns"])]
ROWS = [D["top"] - OUT - i * PITCH for i in range(D["rows"])]
LIVE = (COLUMNS[-1], ROWS[0])  # the duct with the cable: the upper one nearest to the visitor
CH = S["chamber"]
CX, _, CZ = CH["at"]
CW, CH_, CD = CH["inner"]
CY1 = CH["roof"]  # underside of the roof of the chamber
CY0 = CY1 - CH_
CUT = CH["section"]  # the chamber is shown cut along this z
WALL = 0.15
HH = S["handhole"]
HX, _, HZ = HH["at"]
HW, HH_, HD = HH["inner"]


def opened(k, points, r, finish, sides=12, inside=0.8, free=(8, 4), tone=1.0):
    """A duct with a window along its upper side: both skins and the edges of the cut."""
    p = np.asarray(points, float)
    d = np.gradient(p, axis=0) if len(p) > 2 else np.tile(p[1] - p[0], (2, 1))
    d /= np.linalg.norm(d, axis=1)[:, None]
    ang = np.arange(sides + 1) * 2 * np.pi / sides
    rings = []
    for q in d:
        n = np.cross(q, c.UP)
        n /= np.linalg.norm(n)
        rings.append(np.cos(ang)[:, None] * n + np.sin(ang)[:, None] * np.cross(q, n))
    shut = [i for i in range(sides) if (i - free[0]) % sides >= free[1]]
    s = r * inside
    edges = ((free[0], False), ((free[0] + free[1]) % sides, True))
    for j in range(len(p) - 1):
        a, b, m, o = p[j], p[j + 1], rings[j], rings[j + 1]
        for i in shut:
            k.face([a + m[i] * r, a + m[i + 1] * r, b + o[i + 1] * r, b + o[i] * r], finish, tone, [m[i], m[i + 1], o[i + 1], o[i]])
            k.face([a + m[i + 1] * s, a + m[i] * s, b + o[i] * s, b + o[i + 1] * s], finish, tone * 0.82, [-m[i + 1], -m[i], -o[i], -o[i + 1]])
        for i, flip in edges:
            q = [a + m[i] * r, b + o[i] * r, b + o[i] * s, a + m[i] * s]
            k.face(q if flip else q[::-1], "section")
    for e, m, first in ((p[0], rings[0], True), (p[-1], rings[-1], False)):
        for i in shut:
            q = [e + m[i] * s, e + m[i] * r, e + m[i + 1] * r, e + m[i + 1] * s]
            k.face(q if first else q[::-1], "section")


def part(points, a, b):
    """The piece of a line between two distances along it."""
    p = np.asarray(points, float)
    at = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
    point = lambda q: np.array([np.interp(q, at, p[:, i]) for i in range(3)])  # noqa: E731
    return [point(a), *(p[i] for i in range(len(p)) if a + 0.02 < at[i] < b - 0.02), point(b)]


def long(points):
    return float(np.linalg.norm(np.diff(np.asarray(points, float), axis=0), axis=1).sum())


def live_duct(k, points, r, finish, step=1.3, solid=0.34, sides=12, free=(8, 4)):
    """The duct that carries the cable: windows between its spacers."""
    total = long(points)
    n = max(1, round(total / step))
    for i in range(n):
        s0, s1 = total * i / n, total * (i + 1) / n
        k.tube(part(points, s0, s0 + solid / 2), r, finish, sides, i == 0)
        opened(k, part(points, s0 + solid / 2, s1 - solid / 2), r, finish, sides, free=free)
        k.tube(part(points, s1 - solid / 2, s1), r, finish, sides, i == n - 1)


def bank(k, x0, x1, level, step=1.3, live=True, spacers=True):
    """Two rows of three ducts in combs that keep them apart."""
    sides = (12, 6, 4)[level]
    for z in COLUMNS:
        for y in ROWS:
            if live and (z, y) == LIVE and level == 0:
                live_duct(k, [(x0, y, z), (x1, y, z)], OUT, "duct", step)
            else:
                k.tube([(x0, y, z), (x1, y, z)], OUT, "duct", sides, False, 0.95 if (z, y) != LIVE else 1.0)
    if not spacers:
        return
    n = max(1, round((x1 - x0) / step))
    z0, z1, y0, y1 = COLUMNS[0] - 0.075, COLUMNS[-1] + 0.075, ROWS[-1] - 0.075, ROWS[0] + 0.02
    for i in range(n + 1):
        x = x0 + (x1 - x0) * i / n
        x = min(max(x, x0 + 0.06), x1 - 0.06)
        k.box(x - 0.018, x + 0.018, y0, y1, z0, z1, "graphite", "d" if level < 2 else "db", 1.0)
        if level == 0:
            # The comb reaches up between the ducts of the upper row.
            for z in (COLUMNS[0] - 0.075, (COLUMNS[0] + COLUMNS[1]) / 2 - 0.012, (COLUMNS[1] + COLUMNS[2]) / 2 - 0.012, COLUMNS[2] + 0.051):
                k.box(x - 0.018, x + 0.018, y1, ROWS[0] + OUT + 0.02, z, z + 0.024, "graphite")


def plate(k, region, at, finish, facing, tone=1.0, extra=()):
    """A region of an upright plane. `facing` east or west: region in (z, y); south or north: (x, y)."""
    if facing in "ew":
        k.sheet(region, 0, finish, tone, extra, facing == "w", lambda a, b: (at, b, a))
    else:
        k.sheet(region, 0, finish, tone, extra, facing == "s", lambda a, b: (a, b, at))


def stones(region, count, seed, low=-9.0):
    """Uneven stones in a section through soil."""
    r = random.Random(seed)
    x0, y0, x1, y1 = region.bounds
    out = []
    for _ in range(count):
        x, y, s = r.uniform(x0, x1), r.uniform(max(y0, low), y1), r.uniform(0.02, 0.07)
        n = r.randrange(5, 8)
        g = shapely.Polygon([(x + s * r.uniform(0.7, 1.2) * np.cos(a), y + 0.7 * s * r.uniform(0.7, 1.1) * np.sin(a)) for a in np.arange(n) * 2 * np.pi / n]).buffer(0)
        if region.contains(g) and all(g.distance(q) > 0.03 for q in out):
            out.append(g)
    return out


def layers_road(a, b):
    """Layers under a road between two places across the cut: (region, finish, tone) from the top."""
    return [
        (BOX(a, ROAD - 0.1, b, ROAD), "asphalt", 0.62), (BOX(a, ROAD - 0.2, b, ROAD - 0.1), "asphalt", 0.82),
        (BOX(a, ROAD - 0.5, b, ROAD - 0.2), "gravel", 1.0), (BOX(a, -1.75, b, ROAD - 0.5), "soil", 1.0), (BOX(a, -9, b, -1.75), "soil-deep", 1.0),
    ]


def layers_pavement(a, b):
    return [
        (BOX(a, -0.06, b, 0), "paving", 0.8), (BOX(a, -0.1, b, -0.06), "gravel", 1.06), (BOX(a, -0.2, b, -0.1), "concrete", 0.95),
        (BOX(a, -0.35, b, -0.2), "gravel", 0.95), (BOX(a, -1.75, b, -0.35), "soil", 1.0), (BOX(a, -9, b, -1.75), "soil-deep", 1.0),
    ]


# The side ditch under the kerb, 0.40 x 0.62 m inside: from, to, bottom; walls, cover.
DRAIN = (CZ0 - 0.28, CZ0 + 0.28, ROAD - 0.84)
DRAIN_WALL, DRAIN_LID = 0.08, 0.12
SERVICES = S["services"]


def pit(level):
    """The clean section: four walls with their layers, and the floor."""
    k = Kit()
    low = -DEPTH
    fine = level == 0
    grid = lambda g, s: spread(g, s) if fine else ()  # noqa: E731
    k.sheet(OPENING, low, "soil-deep", 0.96, grid(OPENING, 0.9))
    zs = BOX(OZ0, low, OZ1, 1)
    # Walls across the street. The one in the west is the drawing that the visitor reads.
    for x, facing in ((OX0, "e"), (OX1, "w")):
        z0, z1, bottom = DRAIN
        items = []
        drain = BOX(z0, bottom, z1, ROAD)
        empty = BOX(z0 + DRAIN_WALL, bottom + 0.1, z1 - DRAIN_WALL, ROAD - DRAIN_LID)
        items += [(empty, "black", 1.6), (drain, "concrete", 1.02), (BOX(CZ0 - 0.15, -0.35, CZ0, 0), "kerb", 1.04)]
        # Trenches that were filled again: lean concrete, with sand around the ducts.
        z = D["z"]
        bed = BOX(z - 0.34, ROWS[-1] - 0.16, z + 0.34, ROWS[0] + 0.2)
        tape = BOX(z - 0.15, ROWS[0] + 0.42, z + 0.15, ROWS[0] + 0.435)
        items += [(tape, "marking-yellow", 1.0), (bed, "gravel", 1.1), (BOX(z - 0.42, ROWS[-1] - 0.16, z + 0.42, ROAD - 0.2), "concrete", 0.9)]
        for key in ("power", "water"):
            q = SERVICES[key]
            r = 0.3 if key == "water" else 0.27
            items += [(BOX(q["z"] - r, q["y"] - 0.2, q["z"] + r, q["y"] + 0.22), "gravel", 1.04)]
        q = SERVICES["sewer"]
        items += [(BOX(q["z"] - 0.4, q["y"] - 0.28, q["z"] + 0.4, q["y"] + 0.3), "gravel", 1.0)]
        items += layers_pavement(OZ0, CZ0) + layers_road(CZ0, OZ1)
        used = shapely.Polygon()
        for region, finish, tone in items:
            g = region.intersection(zs).difference(used)
            used = used.union(region)
            if finish in ("soil", "soil-deep") and fine and facing == "e":
                rocks = shapely.unary_union(stones(g, 70, 5 + len(finish)))
                for s in flats(rocks):
                    plate(k, s, x, "concrete-dark" if s.area > 0.004 else "gravel", facing, 0.9)
                g = g.difference(rocks)
            plate(k, g, x, finish, facing, tone, grid(g, 0.7) if finish[0] == "s" and facing == "e" else ())
    xs = BOX(OX0, low, OX1, 1)
    for z, facing, items in ((OZ0, "s", layers_pavement(OX0, OX1)), (OZ1, "n", layers_road(OX0, OX1))):
        for region, finish, tone in items:
            g = region.intersection(xs)
            if finish in ("soil", "soil-deep") and fine and facing == "s":
                rocks = shapely.unary_union(stones(g, 130, 9 + len(finish)))
                for s in flats(rocks):
                    plate(k, s, z, "concrete-dark" if s.area > 0.004 else "gravel", facing, 0.9)
                g = g.difference(rocks)
            plate(k, g, z, finish, facing, tone, grid(g, 0.8) if finish[0] == "s" and facing == "s" else ())
    return k


def services(level):
    """Water, power and sewer: there, at their depth, and quiet."""
    k = Kit()
    n = (14, 7, 5)[level]
    q = SERVICES["power"]
    for dz in (-0.16, 0, 0.16):
        k.tube([(OX0, q["y"], q["z"] + dz), (OX1, q["y"], q["z"] + dz)], q["diameter"] / 2, "duct-grey", n, False, 0.92)
        for x in (-8.2, -2.4, 3.4) if level == 0 else ():
            k.turned([(0.062, -0.07), (0.072, -0.05), (0.072, 0.05), (0.062, 0.07)], "duct-grey", n, (x + dz, q["y"], q["z"] + dz), "x", 0.86)
    for x in (-9.2, -5.4, -1.6, 2.2, 4.6) if level < 2 else ():
        k.box(x - 0.03, x + 0.03, q["y"] - 0.1, q["y"] + 0.09, q["z"] - 0.26, q["z"] + 0.26, "concrete-dark", "d")
    k.tube(t.rounded([(3.9, q["y"], q["z"]), (3.9, q["y"] + 0.02, q["z"] - 0.3), (3.9, -0.95, 1.6), (3.9, -0.9, OZ0)], 0.3, 4 if level == 0 else 1), q["diameter"] / 2, "duct-grey", n, True, 0.92)
    q = SERVICES["water"]
    y, z, r = q["y"], q["z"], q["diameter"] / 2
    k.tube([(OX0, y, z), (OX1, y, z)], r, "concrete-dark", n, False, 1.04)
    for x in (-9.6, -3.6, 2.4) if level < 2 else ():
        k.turned([(r, -0.12), (r + 0.035, -0.1), (r + 0.035, 0.02), (r + 0.012, 0.05), (r, 0.16)], "concrete-dark", n, (x, y, z), "x", 0.94)
    if level == 0:
        # A valve with its spindle up to a small cover, and the pipe to the house.
        x = 0.9
        k.turned([(r + 0.06, -0.16), (r + 0.06, -0.13), (r, -0.13)], "concrete-dark", n, (x, y, z), "x")
        k.turned([(r, 0.13), (r + 0.06, 0.13), (r + 0.06, 0.16)], "concrete-dark", n, (x, y, z), "x")
        k.box(x - 0.09, x + 0.09, y - r - 0.02, y + r + 0.12, z - r - 0.03, z + r + 0.03, "concrete-dark")
        k.turned([(0.02, y + r + 0.1), (0.02, ROAD - 0.12)], "steel", 8, (x, 0, z))
        k.turned([(0.09, ROAD - 0.35), (0.09, ROAD), (0.075, ROAD), (0.075, ROAD - 0.01), (0, ROAD - 0.01)], ["duct-grey", "graphite", "black", "graphite"], 12, (x, 0, z))
    k.tube(t.rounded([(2.0, y + r, z), (2.0, y + r + 0.08, z), (2.0, y + r + 0.08, 3.1), (2.0, -1.3, 2.5), (2.0, -0.7, 1.2), (2.0, -0.7, OZ0)], 0.2, 4 if level == 0 else 1), 0.025, "stainless", 8 if level == 0 else 4)
    q = SERVICES["sewer"]
    y, z, r = q["y"], q["z"], q["diameter"] / 2
    k.tube([(OX0, y, z), (OX1, y, z)], r, "tile-clay", n, False, 0.86)
    for x in (-7.9, -3.9, 0.1, 4.1) if level < 2 else ():
        k.turned([(r, -0.14), (r + 0.03, -0.12), (r + 0.03, 0.04), (r, 0.07)], "tile-clay", n, (x, y, z), "x", 0.8)
    k.tube(t.rounded([(-7.6, y + 0.12, z), (-7.6, y + 0.5, z - 0.55), (-7.6, y + 0.95, OZ0)], 0.2, 4 if level == 0 else 1), 0.065, "tile-clay", n, True, 0.86)
    return k


def closure(k, x, y, z, long=0.56, r=0.085, level=0):
    """A splice closure: a ribbed shell with a clamp in the middle and cable glands at its ends."""
    n = 16 if level == 0 else 8
    h = long / 2
    if level:
        k.turned([(0, -h), (r, -h), (r, h), (0, h)], "graphite", n, (x, y, z), "x")
        return
    profile = [(0.0, -h), (0.03, -h), (0.034, -h + 0.05), (0.06, -h + 0.055), (r * 0.92, -h + 0.09)]
    for i in range(6):
        a = -h + 0.11 + i * (long - 0.22) / 6
        w = (long - 0.22) / 6
        profile += [(r * 0.92, a), (r, a + 0.01), (r, a + w * 0.55), (r * 0.92, a + w * 0.65)]
    profile += [(r * 0.92, h - 0.09), (0.06, h - 0.055), (0.034, h - 0.05), (0.03, h), (0.0, h)]
    k.turned(profile, "graphite", n, (x, y, z), "x", crease=24)
    k.box(x - h + 0.1, x + h - 0.1, y - 0.012, y + 0.012, z - r - 0.02, z + r + 0.02, "graphite", "", 1.15)
    for i in range(4):
        a = x - h + 0.14 + i * (long - 0.28) / 3
        for s in (-1, 1):
            k.box(a - 0.02, a + 0.02, y - 0.026, y + 0.026, z + s * (r + 0.02) - 0.016, z + s * (r + 0.02) + 0.016, "steel", "")


def chamber(level):
    """The telecommunications chamber, cut along its length, with everything that hangs in it."""
    k = Kit()
    fine = level == 0
    x0, x1, z0, z1 = CX - CW / 2, CX + CW / 2, CZ - CD / 2, CUT
    a, b, back = x0 - WALL, x1 + WALL, z0 - WALL
    roof, bottom = CY1 + 0.2, CY0 - 0.15
    grid = lambda g, s=0.42: spread(g, s) if fine else ()  # noqa: E731
    hole = shapely.Point(CH["cover"]["x"], CH["cover"]["z"]).buffer(CH["cover"]["diameter"] / 2, 6 if fine else 2)
    # Outside: roof, two ends, the long back.
    k.sheet(BOX(a, back, b, z1).difference(hole), roof, "concrete", 1.0, grid(BOX(a, back, b, z1), 0.5))
    for x, facing in ((a, "w"), (b, "e")):
        plate(k, BOX(back, bottom, z1, roof), x, "concrete", facing)
    plate(k, BOX(a, bottom, b, roof), back, "concrete", "n")
    # Inside.
    inside = BOX(x0, CY0, x1, CY1)
    plate(k, inside, z0, "concrete", "s", 1.02, grid(inside))
    for x, facing in ((x0, "e"), (x1, "w")):
        g = BOX(z0, CY0, z1, CY1)
        plate(k, g, x, "concrete", facing, 1.02, grid(g))
    sump = BOX(CX - 0.2, z0 + 0.2, CX + 0.1, z0 + 0.5)
    g = BOX(x0, z0, x1, z1).difference(sump)
    k.sheet(g, CY0, "concrete", 0.95, grid(g))
    k.sheet(sump, CY0 - 0.1, "black", 1.2)
    k.skirt(sump, CY0 - 0.1, CY0, "concrete", 0.7, False)
    k.sheet(BOX(x0, z0, x1, z1).difference(hole), CY1, "concrete", 0.8, (), True)
    k.skirt(hole, CY1, roof, "concrete", 0.8, False)
    # The cut faces, dark as in a drawing.
    plate(k, BOX(a, bottom, b, roof).difference(inside), z1, "section", "s")
    k.box(a - 0.12, b + 0.12, -DEPTH, bottom, back - 0.12, z1, "gravel", "d")
    # Neck of rings, frame and cover at the level of the road.
    r, (x, z) = CH["cover"]["diameter"] / 2, (CH["cover"]["x"], CH["cover"]["z"])
    n = 28 if fine else 12
    k.turned([(r + 0.1, roof), (r + 0.1, ROAD - 0.1), (r + 0.06, ROAD - 0.1), (r + 0.06, ROAD - 0.004)], ["concrete", "concrete", "graphite"], n, (x, 0, z))
    k.turned([(r, ROAD - 0.06), (r, roof)], "concrete", n, (x, 0, z), "y", 0.8)
    if level == 2:
        closure(k, *CH["closure"], level=2)
        return k
    # Ladder: steps of steel in the back wall, below the opening.
    for i in range(6):
        y = CY0 + 0.3 + i * 0.28
        k.tube([(x - 0.16, y, z0), (x - 0.16, y, z0 + 0.13), (x + 0.16, y, z0 + 0.13), (x + 0.16, y, z0)] if fine else [(x - 0.16, y, z0 + 0.1), (x + 0.16, y, z0 + 0.1)], 0.011, "galvanised", 6 if fine else 4, False)
    # Brackets with arms, and the closure on them.
    cx, cy, cz = CH["closure"]
    for rail in (cx - 0.2, cx + 0.2, x1 - 0.25):
        k.box(rail - 0.022, rail + 0.022, CY0 + 0.45, CY1 - 0.25, z0, z0 + 0.03, "galvanised", "db")
        for y in (cy - 0.1, cy - 0.45):
            k.box(rail - 0.016, rail + 0.016, y - 0.028, y, z0 + 0.03, z0 + 0.4, "galvanised", "b")
            if fine:
                k.face([(rail + 0.016, y - 0.028, z0 + 0.03), (rail + 0.016, y - 0.12, z0 + 0.03), (rail + 0.016, y - 0.028, z0 + 0.22)], "galvanised", 0.9)
                k.face([(rail - 0.016, y - 0.12, z0 + 0.03), (rail - 0.016, y - 0.028, z0 + 0.03), (rail - 0.016, y - 0.028, z0 + 0.22)], "galvanised", 0.9)
    closure(k, cx, cy, cz, level=level)
    # Mouths of the ducts in both ends; empty ones are plugged.
    for zz in COLUMNS:
        for y in ROWS:
            for x, s in ((x0, 1), (x1, -1)):
                if fine:
                    k.turned([(OUT * 0.8, 0.0), (OUT * 0.86, 0.02 * s), (OUT * 1.3, 0.035 * s), (OUT * 1.38, 0.0)], "duct", 12, (x, y, zz), "x")
                live = (zz, y) == LIVE and s > 0
                if not live:
                    k.turned([(OUT * 0.95, 0.012 * s), (0, 0.012 * s)], "graphite", 12 if fine else 6, (x, y, zz), "x", 1.2)
    # Mouths of the branch to the house.
    for i in range(3) if fine else ():
        q = branch(i)[-1]
        k.turned([(BRANCH * 0.8, 0.0), (BRANCH * 1.3, -0.02), (BRANCH * 1.45, 0.0)], "duct", 12, (x1, q[1], q[2]), "x")
        if i:
            k.turned([(BRANCH * 0.95, -0.01), (0, -0.01)], "graphite", 12, (x1, q[1], q[2]), "x", 1.2)
    # A second, older cable that passes through, with a loop of slack.
    if fine:
        loop = [(x1, ROWS[1], COLUMNS[0]), (x1 - 0.14, ROWS[1], COLUMNS[0]), (x1 - 0.45, cy - 0.4, z0 + 0.34)]
        loop += [(cx + 0.05 + 0.28 * np.cos(q), cy - 0.36 + 0.2 * np.sin(q), z0 + 0.12 + 0.012 * q) for q in np.linspace(0.6, 4 * np.pi + 2.4, 40)]
        loop += [(x0 + 0.25, cy - 0.38, z0 + 0.3), (x0 + 0.12, ROWS[1] - 0.02, COLUMNS[0]), (x0, ROWS[1], COLUMNS[0])]
        k.tube(t.rounded(loop, 0.08, 4), 0.011, "cable-grey", 7, False, 0.8)
    return k


BRANCH = S["branch"]["diameter"] / 2


def beside(points, right, up=0.0):
    """The same line, moved sideways in the plan and up."""
    p = np.asarray(points, float)
    d = np.gradient(p, axis=0)
    n = np.cross(d, c.UP)
    n /= np.linalg.norm(n, axis=1)[:, None]
    return p + n * right + np.array([0, up, 0])


def within_x(points, x0, x1):
    """The piece of a line between two places on the x axis."""
    p = np.asarray(points, float)
    at = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
    fine = np.linspace(0, at[-1], 4000)
    x = np.interp(fine, at, p[:, 0])
    inside = fine[(x >= min(x0, x1)) & (x <= max(x0, x1))]
    return part(p, inside[0], inside[-1])


def branch(i):
    """Centre line of duct i from the handhole to the chamber; the cable lies in the first."""
    e = t.layout["cables"]["fiber-entry"]
    line = within_x(t.rounded(e["points"], e["bend"]), HX - HW / 2, CX + CW / 2)
    return beside(line, -S["branch"]["pitch"] * i)


def lateral(level):
    """From the chamber to the handhole in the pavement, and from there into the house."""
    k = Kit()
    fine = level == 0
    thin = lambda q: [*q[:-1][:: 2 if fine else 4], q[-1]]  # noqa: E731
    for i in range(S["branch"]["ducts"]):
        line = branch(i)
        if i == 0 and fine:
            live_duct(k, thin(line), BRANCH, "duct", 1.2, 0.3, 10, (6, 4))
        else:
            k.tube(thin(line), BRANCH, "duct", 8 if fine else 5, False, 1.0 if i == 0 else 0.95)
    if level < 2:
        a, p = branch(0), S["branch"]["pitch"]
        total = long(a)
        for j in range(5):
            m, o = part(a, total * (0.08 + 0.2 * j), total * (0.08 + 0.2 * j) + 0.05)[:2]
            d = (o - m) / np.linalg.norm(o - m)
            side = np.cross(d, c.UP)
            side /= np.linalg.norm(side)
            up = np.cross(side, d)
            q = [m + side * u + up * v for u, v in ((p / 2 + 0.005, -0.045), (p / 2 + 0.005, 0.028), (-2.5 * p - 0.005, 0.028), (-2.5 * p - 0.005, -0.045))]
            for w0, w1 in zip(q, q[1:] + q[:1]):
                k.face([w0 - d * 0.012, w0 + d * 0.012, w1 + d * 0.012, w1 - d * 0.012], "graphite")
            k.face([w + d * 0.012 for w in q], "graphite")
            k.face([w - d * 0.012 for w in q][::-1], "graphite")
    # Handhole: a box of concrete, its near side taken away. Ducts enter through its short walls.
    w, (x0, x1, z0, z1) = 0.1, (HX - HW / 2, HX + HW / 2, HZ - HD / 2, HZ + HD / 2)
    top, low, cut = -0.08, -0.08 - HH_, z1 - 0.12
    grid = lambda g, s=0.25: spread(g, s) if fine else ()  # noqa: E731
    for x, facing in ((x0 - w, "w"), (x1 + w, "e")):
        plate(k, BOX(z0 - w, low - w, cut, top), x, "concrete", facing)
    plate(k, BOX(x0 - w, low - w, x1 + w, top), z0 - w, "concrete", "n")
    for x, facing in ((x0, "e"), (x1, "w")):
        g = BOX(z0, low, cut, top)
        plate(k, g, x, "concrete", facing, 1.0, grid(g))
    g = BOX(x0, low, x1, top)
    plate(k, g, z0, "concrete", "s", 1.0, grid(g))
    drain = BOX(HX - 0.12, z0 + 0.14, HX + 0.12, z0 + 0.38)
    k.sheet(BOX(x0, z0, x1, cut).difference(drain), low, "concrete", 0.95)
    k.sheet(drain, low - 0.02, "gravel", 0.9)
    k.sheet(BOX(x0 - w, z0 - w, x0, cut).union(BOX(x1, z0 - w, x1 + w, cut)).union(BOX(x0, z0 - w, x1, z0)), top, "concrete")
    plate(k, BOX(x0 - w, low - w, x1 + w, top).difference(BOX(x0, low, x1, top)), cut, "section", "s")
    k.box(x0 - w - 0.08, x1 + w + 0.08, low - w - 0.1, low - w, z0 - w - 0.08, cut, "gravel", "d")
    # Four ducts into the house; the cable lies in one of them.
    y, r, pitch = S["entry"]["y"], S["entry"]["diameter"] / 2, S["entry"]["pitch"]
    q = t.layout["cables"]["fiber-riser"]
    line = [m for m in t.rounded(q["points"], q["bend"]) if m[2] > OZ0]
    line = within_x([np.array([S["entry"]["x"], y, OZ0]), *line], S["entry"]["x"], x1)
    for i, (u, v) in enumerate(((0, 0), (1, 0), (0, -1), (1, -1))):
        m = beside(line, -pitch * u, pitch * v)
        if i == 0 and fine:
            live_duct(k, thin(m), r, "duct", 1.0, 0.2, 10, (6, 4))
        else:
            k.tube(thin(m), r, "duct", 8 if fine else 5, False, 0.96)
        if fine:
            k.turned([(r * 0.8, 0), (r * 1.4, -0.02), (r * 1.45, 0)], "duct", 10, (x1, m[-1][1], m[-1][2]), "x")
            if i:
                k.turned([(r * 0.95, -0.008), (0, -0.008)], "graphite", 10, (x1, m[-1][1], m[-1][2]), "x", 1.2)
    if not fine:
        return k
    for i in range(S["branch"]["ducts"]):
        q = branch(i)[0]
        k.turned([(BRANCH * 0.8, 0), (BRANCH * 1.3, 0.02), (BRANCH * 1.45, 0)], "duct", 12, (x0, q[1], q[2]), "x")
        if i:
            k.turned([(BRANCH * 0.95, 0.008), (0, 0.008)], "graphite", 12, (x0, q[1], q[2]), "x", 1.2)
    # Spare cable for the next splice, tied up at the back wall.
    ring = [(HX + 0.1 + 0.22 * np.cos(a), -0.78 + 0.22 * np.sin(a), z0 + 0.045 + 0.004 * a) for a in np.linspace(0, 6 * np.pi, 49)]
    k.tube(ring, 0.006, "cable-black", 6, True, 1.2)
    for dx in (-0.22, 0.22):
        k.box(HX + 0.1 + dx - 0.015, HX + 0.1 + dx + 0.015, -0.8, -0.77, z0, z0 + 0.14, "galvanised", "b")
    return k


# ── Cuts ───────────────────────────────────────────────────────────────────────
def slab(k, region, top, bottom, side, tone=1.0, under="section"):
    """Sides and underside of a layer; its top is drawn apart."""
    k.skirt(region, bottom, top, side, tone)
    k.sheet(region, bottom, under, 0.9, (), True)


def cut_surface(p, level):
    """What people walk and drive on, as one plate: paving, kerb, asphalt, lines."""
    k = Kit()
    road_top(k, p, OPENING.difference(CHAMBER_LID), level)
    pavement_top(k, p, OPENING.difference(HAND_LID), level)
    walk, road = BOX(OX0, OZ0, OX1, CZ0 - 0.15), BOX(OX0, CZ0, OX1, OZ1)
    slab(k, walk.difference(HAND_LID), 0, -0.1, "paving", 0.8)
    for x, facing in ((OX0, "w"), (OX1, "e")):
        plate(k, BOX(CZ0 - 0.15, ROAD, CZ0, 0), x, "kerb", facing, 0.95)
    plate(k, BOX(OX0, ROAD, OX1, -0.1), CZ0 - 0.15, "kerb", "n", 0.95)
    k.sheet(BOX(OX0, CZ0 - 0.15, OX1, CZ0), ROAD, "section", 0.9, (), True)
    slab(k, road.difference(CHAMBER_LID), ROAD, ROAD - 0.2, "asphalt", 0.75)
    return k


def cut_base(p, level):
    """The bound and unbound layers below, with the drain beside the kerb."""
    k = Kit()
    z0, z1, low = DRAIN
    walk, road = BOX(OX0, OZ0, OX1, z0), BOX(OX0, z1, OX1, OZ1)
    for region, top, layers in (
        (walk.difference(HAND_LID), -0.1, ((-0.2, "concrete", 0.95), (-0.35, "gravel", 0.95))), (road.difference(CHAMBER_LID), ROAD - 0.2, ((ROAD - 0.5, "gravel", 1.0),)),
    ):
        k.sheet(region, top, layers[0][1], 1.0)
        for bottom, finish, tone in layers:
            k.skirt(region, bottom, top, finish, tone)
            top = bottom
        k.sheet(region, top, "gravel", 0.8, (), True)
    # The drain: a channel of concrete, open at the cut ends.
    channel = BOX(z0, low, z1, ROAD - 0.02).difference(BOX(z0 + DRAIN_WALL, low + 0.1, z1 - DRAIN_WALL, 1))
    for x, facing in ((OX0, "w"), (OX1, "e")):
        plate(k, channel, x, "section", facing)
    for z, facing in ((z0, "n"), (z1, "s"), (z1 - DRAIN_WALL, "n"), (z0 + DRAIN_WALL, "s")):
        plate(k, BOX(OX0, low if facing == ("n" if z == z0 else "s") else low + 0.1, OX1, ROAD - 0.02), z, "concrete", facing, 0.95)
    k.sheet(BOX(OX0, z0 + DRAIN_WALL, OX1, z1 - DRAIN_WALL), low + 0.1, "concrete", 0.8)
    for a, b in ((z0, z0 + DRAIN_WALL), (z1 - DRAIN_WALL, z1)):
        k.sheet(BOX(OX0, a, OX1, b), ROAD - 0.02, "concrete")
    k.sheet(BOX(OX0, z0, OX1, z1), low, "section", 0.9, (), True)
    return k


def cut_soil(p, level):
    """The ground itself, in two bands of soil."""
    k = Kit()
    walk, road = BOX(OX0, OZ0, OX1, CZ0), BOX(OX0, CZ0, OX1, OZ1)
    k.sheet(walk, -0.35, "soil", 1.04)
    k.sheet(road, ROAD - 0.5, "soil", 1.04)
    k.face([(OX0, ROAD - 0.5, CZ0), (OX1, ROAD - 0.5, CZ0), (OX1, -0.35, CZ0), (OX0, -0.35, CZ0)], "soil", 0.94)
    for region, top in ((walk, -0.35), (road, ROAD - 0.5)):
        for a, b, finish in ((-1.75, top, "soil"), (-DEPTH, -1.75, "soil-deep")):
            side = Kit()
            side.skirt(region, a, b, finish)
            for i in range(len(side.v)):
                # No faces between the two halves.
                if not np.allclose(side.v[i][:, 2], CZ0):
                    k.face(side.v[i], finish)
    k.sheet(OPENING, -DEPTH, "soil-deep", 0.9, (), True)
    return k


# ── Towards the exchange ───────────────────────────────────────────────────────
PIECES = S["trench"]["pieces"]


def cut_west(p, i):
    """One length of the strip of road above the ducts."""
    x0, x1 = TX1 + (TX0 - TX1) * (i + 1) / PIECES, TX1 + (TX0 - TX1) * i / PIECES
    k = Kit()
    region = BOX(x0, TZ0, x1, TZ1)
    road_top(k, p, region, 1)
    slab(k, region, ROAD, ROAD - 0.35, "asphalt", 0.8, "gravel")
    return k


def ducts_west(level):
    """The ducts on their way, in a trench with clean sides, and two more chambers."""
    k = Kit()
    low = -TRENCH
    region = BOX(TX0, TZ0, TX1, TZ1)
    xs = [(x, z) for x in np.arange(TX0, TX1, 12) for z in (TZ0 + 0.9, TZ1 - 0.9)] if level == 0 else ()
    k.sheet(region, low, "soil-deep", 0.9, xs)
    for z, facing in ((TZ0, "s"), (TZ1, "n")):
        for a, b, finish, tone in ((ROAD - 0.2, ROAD, "asphalt", 0.72), (ROAD - 0.5, ROAD - 0.2, "gravel", 1.0), (low, ROAD - 0.5, "soil", 0.95)):
            plate(k, BOX(TX0, a, TX1, b), z, finish, facing, tone)
    for x, facing in ((TX0, "e"), (TX1, "w")):
        for a, b, finish, tone in ((ROAD - 0.2, ROAD, "asphalt", 0.72), (ROAD - 0.5, ROAD - 0.2, "gravel", 1.0), (low, ROAD - 0.5, "soil", 0.95)):
            plate(k, BOX(TZ0, a, TZ1, b), x, finish, facing, tone)
    spots = [TX1, *S["trench"]["chambers"], TX0]
    for b, a in zip(spots, spots[1:]):
        bank(k, a + (1.2 if a != TX0 else 0), b - (1.2 if b != TX1 else 0), max(1, level), 4.0, False, level < 2)
    for x in S["trench"]["chambers"]:
        k.box(x - 1.2, x + 1.2, low, CY1 + 0.2, CZ - CD / 2 - WALL, CZ + CD / 2 + WALL, "concrete")
        k.turned([(0.45, CY1 + 0.2), (0.45, ROAD - 0.36)], "concrete", 16 if level == 0 else 8, (x, 0, CZ))
    return k


CHAMBER_LID = shapely.Point(CH["cover"]["x"], CH["cover"]["z"]).buffer(CH["cover"]["diameter"] / 2 + 0.1, 8)
HAND_LID = BOX(HX - HW / 2 - 0.1, HZ - HD / 2 - 0.1, HX + HW / 2 + 0.1, HZ + HD / 2 + 0.1)


def cables():
    """The fibre outside the flat, on exactly the lines that the signal follows."""
    out = {}
    for key, finish in (("fiber-riser", "cable-black"), ("fiber-entry", "cable-black"), ("fiber-main", "cable-black")):
        q = t.layout["cables"][key]
        pts = t.rounded(q["points"], q["bend"])
        r = q["diameter"] / 2
        if key != "fiber-main":
            out[key] = Kit()
            out[key].tube([*pts[:-1][::2], pts[-1]], r, finish, 8)
            continue
        # The long straight piece is a mesh of its own, so that its thin section stays exact.
        i = next(j for j in range(len(pts) - 1) if pts[j][0] - pts[j + 1][0] > 100)
        turn = np.array([OX0, *pts[i][1:]])
        out[key], out[key + "-west"], out[key + "-end"] = Kit(), Kit(), Kit()
        out[key].tube([*pts[:i][::2], pts[i], turn], r, finish, 8, False)
        out[key + "-west"].tube([turn, pts[i + 1]], r, finish, 8, False)
        out[key + "-end"].tube(pts[i + 1 :], r, finish, 8)
    return out


def squeezed(kit, name, colours, by=40.0):
    """A very long part, stored shorter than it is: coordinates across it keep their precision."""
    for i, v in enumerate(kit.v):
        kit.v[i] = v * [1 / by, 1, 1]
    ob = kit.mesh(name, colours)
    ob.scale.x = by
    return ob


def build():
    city = c.City().draw()
    f.reset()
    p = Plan(city)
    colours = t.palette(
        "street", "asphalt", "marking", "marking-yellow", "marking-red", "paving", "kerb", "concrete", "concrete-dark", "section", "gravel", "soil", "soil-deep",
        "leaf", "leaf-dark", "grey", "graphite", "black", "steel", "galvanised", "stainless", "duct", "duct-grey", "cable-black", "cable-grey", "tile-clay", "oak-dark", "white",
    )
    flat, baked, kits, cuts = [], [], [], []

    def add(name, kit, group, squeeze=False):
        ob = squeezed(kit, name, colours) if squeeze else kit.mesh(name, colours)
        group.append(ob)
        return ob

    for level, end in enumerate(("", "-mid", "-low")):
        add("street" + end, ground(p, level), flat)
        add("furniture" + end, furniture(p, level), baked)
        if level == 2:
            break
        add("in-pit" + end, pit(level), baked)
        add("in-services" + end, services(level), baked)
        add("in-chamber" + end, chamber(level), baked)
        add("in-entry" + end, lateral(level), baked)
        k = Kit()
        wall = WALL + CW / 2
        bank(k, OX0, CX - wall, level)
        bank(k, CX + wall, OX1, level, live=False)
        add("in-ducts" + end, k, baked)
    for level, end in ((1, ""), (2, "-low")):
        add("street-west" + end, west(p, level), flat)
    add("in-ducts-west", ducts_west(0), baked, True)
    for i in range(PIECES):
        add(f"cut-west-{i + 1}", cut_west(p, i), flat)
    for level, end in ((0, ""), (1, "-low")):
        add("cut-surface" + end, cut_surface(p, level), flat)
        add("cut-base" + end, cut_base(p, level), flat)
        add("cut-soil" + end, cut_soil(p, level), flat)
    for name, k in cables().items():
        add(name, k, flat, name.endswith("-west"))
    for name, make in (("lamp", lamp), ("bench", bench), ("scooter", scooter), ("pots", pots), ("cover", lambda k, level: cover(k, 0, 0, 0, CH["cover"]["diameter"] / 2, level == 0))):
        for level, end in ((0, ""), (1, "-low")):
            k = Kit()
            make(k, level)
            add(name + end, k, kits)
    every = flat + baked + kits
    # Shade: what stands once is baked in its place, level by level; kits on a floor of their own.
    for ob in every:
        ob.hide_render = True
    stage = [ob for ob in flat if ob.name in ("street", "street-west")]
    for end in ("", "-mid", "-low"):
        group = [ob for ob in baked if ob.name.endswith(("-mid", "-low")) is bool(end) and ob.name.endswith(end)]
        for ob in group + stage:
            ob.hide_render = False
        # An open pit is lit from above: the surface around it stays, what is lifted is gone.
        t.shade(group, 1.3, 0.8, 96)
        for ob in group + stage:
            ob.hide_render = True
    bpy.ops.mesh.primitive_plane_add(size=300, location=(0, -900, -0.001))
    plane = bpy.context.object
    for i, ob in enumerate(kits):
        ob.hide_render = False
        ob.location = (i * 12 - 30, -900, 0)
    t.shade(kits, 0.9, 0.7, 96)
    bpy.data.objects.remove(plane)
    for ob in kits:
        ob.location = (0, 0, 0)
    for ob in flat:
        layer = ob.data.color_attributes.new("shade", "BYTE_COLOR", "CORNER")
        layer.data.foreach_set("color", [1.0] * 4 * len(layer.data))
        ob.data.color_attributes.active_color = layer
    c.settle(flat, 32, small=0)
    far = [ob for ob in baked if ob.name == "in-ducts-west"]
    c.settle([ob for ob in baked if ob not in far], 32, small=0.02)
    c.settle(far, 32, 0.6, 0.02)  # a narrow trench seen from afar stays legible
    c.settle(kits, 20, small=0.02)
    for ob in every:
        ob.hide_render = False
    n = {ob.name: sum(len(q.vertices) - 2 for q in ob.data.polygons) for ob in every}
    for name, v in n.items():
        print(f":: {name:18} {v}")
    return every


if __name__ == "__main__":
    t.export("street", build())
