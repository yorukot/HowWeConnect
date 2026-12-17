"""The research station on the ice of "Beyond the reach of cables": invented, representative.

Sizes: data/raw/remote/antarctica.json (`model`). Method, references and what is simplified:
research/part-06/modelling-ice.md. Coordinates in this file are those of the layout: x east,
y up, z south, metres, origin on the snow at the middle of the line of modules.

Run:  .work/with-blender.sh .venv/bin/python scripts/assets/build_ice.py && node scripts/assets/optimize.mjs ice
      .venv/bin/python scripts/assets/build_ice.py --layout    writes only src/lib/remote/layout/ice.json
"""

import json
import pathlib
import re
import sys

import numpy as np

sys.path.insert(0, str(pathlib.Path(__file__).parent))
ROOT = pathlib.Path(__file__).resolve().parents[2]
LAYOUT = ROOT / "src/lib/remote/layout/ice.json"

# ── Plan of the station ────────────────────────────────────────────────────────
SUN = {"azimuth": 33.0, "elevation": 17.4}
PITCH = 24.0  # from module to module along the line, north to south
LONG, WIDE = 20.0, 10.0
FLOOR, ROOF, ROOF_MIDDLE = 4.0, 8.5, 12.0
MODULES = [-48.0, -24.0, 0.0, 24.0, 48.0]
LEG = (3.7, 6.6)  # distance from the middle of the module, across and along
LINKS = [-36.0, -12.0, 12.0, 36.0]
TOWER = (18.0, -92.0)
PLATFORM = 3.0
DOME_FOOT = 3.15
AXES = 5.45  # height of the crossing of the two axes of the dish
DISH_VERTEX, DISH_FOCUS = 0.25, 0.9
FLAT = [(-2.3, 9.75, -54.0), (-2.3, 9.75, -51.6)]
MAST = (46.0, -26.0)
ROOM = (2.2, 5.5, -46.0)
DEVICE = (-3.1, 8.95, 2.4)
TRESTLES = 8


def sun_vector():
    a, e = np.radians(SUN["azimuth"]), np.radians(SUN["elevation"])
    return np.array([np.sin(a) * np.cos(e), np.sin(e), -np.cos(a) * np.cos(e)])


def cable_course():
    """From the foot of the dish tower over the trestles to the underside of the first module."""
    a, b = np.array([TOWER[0] - 1.9, TOWER[1] + 1.4]), np.array([3.0, -56.2])
    share = (np.arange(TRESTLES) + 0.5) / TRESTLES
    return a, b, a + (b - a) * share[:, None]


def flags():
    """Bamboo poles: the way to the dish every 5 m, the route to the south-east every 40 m."""
    rng = np.random.default_rng(7)
    out = []
    for s in np.arange(0, 1.001, 1 / 7):
        x, z = 1.4 + (TOWER[0] - 4.2 - 1.4) * s, -64.5 + (TOWER[1] + 1.0 + 64.5) * s
        out.append((x - 2.6, z, 0))
    far = np.array([[58.0 + 36 * k, 60.0 + 17.0 * k + 0.45 * k * k] for k in range(22)])
    out += [(x, z, 0) for x, z in far]
    return [(x + rng.normal(0, 0.12), z + rng.normal(0, 0.12), rng.uniform(-9, 9)) for x, z, _ in out]


def r(v, n=3):
    return (np.round(np.asarray(v, float), n) + 0.0).tolist()


_snow = None


def on_snow(x, z, sink=0.0):
    """A point on the ground, with the curve of the Earth."""
    global _snow
    _snow = _snow or Snow()
    return x, float(_snow.up(np.array([x]), np.array([z]))[0]) - (x * x + z * z) / (2 * EARTH) + sink, z


_layout = None


def layout():
    global _layout
    _layout = _layout or make_layout()
    return _layout


def make_layout():
    a, b, trestles = cable_course()
    turn = float(np.degrees(np.arctan2(-(b - a)[1], (b - a)[0])))
    sun = sun_vector()
    x, z = TOWER
    north = MODULES[0]
    data = {
        "about": "Research station on a snow plain, invented and representative. Written by scripts/assets/build_ice.py --layout; do not edit by hand. Sizes: data/raw/remote/antarctica.json.",
        "file": "static/assets/models/ice-1k.glb",
        "position": {"lat": -77.6, "lon": -155.0, "up": 270.0},
        "frame": {
            "axes": "x east, y up, z south, metres, real size",
            "origin": "on the undisturbed snow at the middle of the line of modules",
            "turn": "Degrees about y as in Matrix4.makeRotationY.",
            "curve": "`snow-plain`, `snow-far` and `peaks` contain the curve of the Earth: at distance d they lie d² / 12,742,000 lower.",
        },
        "sun": {
            "azimuth": SUN["azimuth"],
            "elevation": SUN["elevation"],
            "toward": r(sun, 4),
            "rule": "Fixed. The snow near the station has the shadows of this sun in its picture, see `snow`.",
        },
        "light": {
            "sun": [2.2, 2.0, 1.72],
            "sky": [0.27, 0.345, 0.45],
            "ground": [0.6, 0.62, 0.65],
            "rule": "Linear, for a camera without further exposure and the neutral tone mapping. sun: DirectionalLight of colour sun × π. sky and ground: radiance of the upper and the lower half of an environment map, or colours × π of a HemisphereLight. Flat snow then has about 0.69 and shade on it half of that in blue-grey. The light from below belongs to it: snow lights the undersides.",
        },
        "wind": {"from": "east", "toward": [-1, 0, 0], "rule": "Drifting snow, if any, moves along `toward`, close to the ground."},
        "buildings": {
            "line": "five modules from north to south, across the wind",
            "modules": [{"z": m, "storeys": 2 if m == 0 else 1, "roof": ROOF_MIDDLE if m == 0 else ROOF, "colour": "muted red" if m == 0 else "light grey"} for m in MODULES],
            "size": [WIDE, LONG],
            "floor": FLOOR,
            "links": LINKS,
            "box": [[-WIDE / 2, 0, MODULES[0] - LONG / 2], [WIDE / 2, ROOF_MIDDLE, MODULES[-1] + LONG / 2]],
        },
        "parts": {
            "rule": "A name in `places` is modelled once and drawn at each place [x, y, z, turn]. A name in `pivots` is modelled around its pivot. Everything else stays where it was modelled. All have -mid and -low.",
            "pivots": {
                "dome": {"at": [x, DOME_FOOT, z], "lift": [0, 1, 0], "distance": 7.0, "rule": "comes off upwards"},
                "dish-azimuth": {"at": [x, DOME_FOOT, z], "axis": [0, 1, 0], "rule": "fork; turns about y. At rest it faces +x (east)."},
                "dish-elevation": {
                    "at": [0, AXES - DOME_FOOT, 0],
                    "in": "dish-azimuth",
                    "axis": [0, 0, 1],
                    "range": [-5, 95],
                    "rule": "reflector, feed and counterweight; turns about z. 0 looks to the horizon, positive looks up.",
                },
            },
            "pointing": "For a target at azimuth A and elevation E (degrees): dish-azimuth.rotation.y = 90 − A, dish-elevation.rotation.z = E. The same rule as for the ground station in space.json.",
        },
        "antennas": {
            "dish": {
                "axes": [x, AXES, z],
                "diameter": 2.4,
                "vertexLocal": [DISH_VERTEX, 0, 0],
                "focusLocal": [DISH_VERTEX + DISH_FOCUS, 0, 0],
                "dome": {"foot": [x, DOME_FOOT, z], "height": 4.31, "diameter": 3.91},
                "tower": {"at": [x, 0, z], "platform": PLATFORM},
                "rule": "The signal leaves from `axes` + 1.2 m along the direction of the dish. `…Local` is in the axes of dish-elevation.",
            },
            "flat": {
                "at": r(FLAT[0]),
                "second": r(FLAT[1]),
                "size": [0.609, 0.396, 0.04],
                "normal": [0.0, 1.0, 0.0],
                "rule": "Middle of the upper face. On a frame on the roof of the northern module; looks straight up, the beam is steered without movement.",
            },
            "which": "The dish can follow a satellite or look at a fixed one, which here would stand at most 3.7° high in the north. The flat terminal serves low satellites in orbits that pass near the poles.",
        },
        "cable": {
            "bend": 0.35,
            "diameter": 0.028,
            "rule": "Lines of points as in the layouts of src/lib/travel, corners rounded by `bend`. Outside, a cable is modelled along `dishToRoom` and `flatToRoom`. Inside the buildings nothing is modelled: there the line is only a course.",
            "dishToRoom": [],
            "flatToRoom": [],
            "roomToDevice": [],
        },
        "room": {"at": r(ROOM), "rule": "network equipment in the northern module; not modelled"},
        "device": {"at": r(DEVICE), "rule": "behind the large window in the upper storey of the middle module, west side; not modelled"},
        "snow": {
            "near": {"part": "snow-near", "x": [-80.0, 48.0], "z": [-128.0, 128.0]},
            "plain": {"part": "snow-plain", "reach": 620.0, "rule": "from the border of snow-near to this distance from it"},
            "far": {"part": "snow-far", "reach": 9000.0, "rule": "from there on; behind it lies the endless plain of the engine"},
            "light": "All `snow-` materials: diffuse only, no reflections, no shadows of anything that stands still. Colour = picture × (sun on level ground × fine + sky from above). `fine` is between 0 and 2. For `snow-near` it is (n · sun) / max(N · sun, 0.12) with n from the normal map and N of the surface, because the picture already holds the slope of the surface, the sunlight and all shadows; usual lighting darkens each drift twice. For `snow-plain` and `snow-far` it is (n · sun) / (up · sun). With one rule for all three their borders cannot be seen. Without `fine` the snow looks blurred from closer than 40 m.",
        },
        "horizon": {"part": "peaks", "azimuth": 180, "distance": 44000, "elevation": 0.2, "rule": "dark specks on the horizon in the south and nowhere else"},
        "camera": {
            "lowest": [
                {"within": 130, "y": 1.8, "rule": "from the middle of the line"},
                {"within": 600, "y": 2.5},
                {"within": 9000, "y": 25},
            ],
            "rule": "Lowest height above y = 0 by distance from the origin. West of the line (x from −65 to −5) drifts reach 1.5 m: stay above 3 m there.",
            "views": [
                {"name": "plain", "target": [0, 0, 0], "direction": [-0.55, 0.62, 0.56], "distance": 3000},
                {"name": "emptiness", "target": [0, 14, 0], "direction": [-0.7, 0.17, -0.69], "distance": 330},
                {"name": "station", "target": [3, 5, -60], "direction": [-0.72, 0.2, -0.66], "distance": 74},
                {"name": "dish", "target": [x, 4.6, z], "direction": [-0.72, 0.12, -0.68], "distance": 11},
                {"name": "flat", "target": r(FLAT[0]), "direction": [-0.6, 0.35, -0.72], "distance": 4},
            ],
        },
        "places": {
            "module": [[0, 0, m, 0 if i in (0, 3) else 180] for i, m in enumerate(MODULES) if m != 0],
            "leg": [[sx * LEG[0], 0, m + sz * LEG[1], 0 if sx > 0 else 180] for m in MODULES for sx in (1, -1) for sz in (1, -1)],
            "link": [[0, 0, m, 0] for m in LINKS],
            "flat-terminal": [[*r(p), 0] for p in FLAT],
            "trestle": [[*r(on_snow(px, pz)), round(turn, 2)] for px, pz in trestles],
            "stairs-end": [[0, 0, MODULES[0] - LONG / 2, 0], [0, 0, MODULES[-1] + LONG / 2, 180]],
            **{name: [[*r(on_snow(px, pz)), t] for px, pz, t in places] for name, places in YARD.items()},
            **{name: [[*r(on_snow(px, pz, -0.03)), t]] for name, (px, pz, t) in PEOPLE.items()},
            "flag": [[*r(on_snow(px, pz), 2), round(t, 1)] for px, pz, t in flags()],
        },
    }
    data["cable"]["dishToRoom"] = [
        r(p)
        for p in [
            (x, AXES, z),
            (x, DOME_FOOT, z),
            (x, PLATFORM - 0.25, z),
            (x - 1.45, PLATFORM - 0.25, z + 1.45),
            (x - 1.45, 1.15, z + 1.45),
            (a[0], 1.15, a[1]),
            *[(px, on_snow(px, pz)[1] + 1.2, pz) for px, pz in trestles],
            (b[0], 1.15, b[1]),
            (b[0], FLOOR + 0.1, b[1]),
            (b[0], 4.9, b[1]),
            (ROOM[0], 4.9, ROOM[2]),
            ROOM,
        ]
    ]
    data["cable"]["flatToRoom"] = [
        r(p) for p in [FLAT[0], (FLAT[0][0], ROOF + 0.12, FLAT[0][2]), (-0.6, ROOF + 0.12, FLAT[0][2]), (-0.6, ROOF + 0.12, ROOM[2]), (-0.6, 8.0, ROOM[2]), (ROOM[0], 8.0, ROOM[2]), ROOM]
    ]
    data["cable"]["roomToDevice"] = [
        r(p) for p in [ROOM, (ROOM[0], 7.1, ROOM[2]), (0.9, 7.1, ROOM[2]), (0.9, 7.1, 1.0), (0.9, 8.25, 1.0), (DEVICE[0], 8.25, 1.0), (DEVICE[0], 8.25, DEVICE[2]), DEVICE]
    ]
    return data


def write_layout():
    """Tabs, and short lists on one line, as the other layouts."""
    text = json.dumps(layout(), indent="\t", ensure_ascii=False)
    text = re.sub(r"\[\s*([^\[\]{}]*?)\s*\]", lambda m: "[" + re.sub(r"\s*\n\s*", " ", m.group(1)) + "]", text)
    text = re.sub(r"\[\n\t+(\[[^\[\]]*\])\n\t+\]", r"[\1]", text)
    LAYOUT.write_text(text + "\n")
    print(f"{LAYOUT.relative_to(ROOT)}: {len(text) / 1024:.1f} kB")


# ── Snow: heights ──────────────────────────────────────────────────────────────
# Near the station the ground is a raster, rows from west to east (x), columns from north to
# south (z), because the picture of it is wider than high.
NEAR_X, NEAR_Z = (-80.0, 48.0), (-128.0, 128.0)
PX = 0.125
ROWS, COLS = round((NEAR_X[1] - NEAR_X[0]) / PX), round((NEAR_Z[1] - NEAR_Z[0]) / PX)
GX = NEAR_X[0] + (np.arange(ROWS) + 0.5) * PX
GZ = NEAR_Z[0] + (np.arange(COLS) + 0.5) * PX
EARTH = 6_371_000.0

# Things that stand on the snow and catch it: middle, half size along x and z, height, name.
YARD = {
    "sledge-tank": [(13.0, 92.0, 3.0), (14.5, 101.0, -4.0)],
    "sledge-container": [(-9.0, 90.0, 2.0), (-8.0, 98.5, -3.0)],
    "sledge-drums": [(-7.0, 108.0, 5.0)],
    "vehicle": [(24.0, 17.0, 152.0)],
    "hut": [(34.0, -58.0, 0.0)],
}
SIZES = {"sledge-tank": (3.6, 1.3, 2.9), "sledge-container": (3.6, 1.35, 3.3), "sledge-drums": (2.2, 1.1, 1.6), "vehicle": (2.9, 1.5, 2.7), "hut": (3.1, 1.4, 0.6)}


def smooth(t):
    t = np.clip(t, 0, 1)
    return t * t * (3 - 2 * t)


def noise(shape, scale, seed, wrap=False):
    """Smooth noise of mean 0 and spread 1; `scale` is the size of the features in cells, per axis."""
    from scipy.ndimage import gaussian_filter

    n = np.random.default_rng(seed).standard_normal(shape).astype(np.float32)
    n = gaussian_filter(n, scale, mode="wrap" if wrap else "nearest")
    return (n - n.mean()) / n.std()


class Waves:
    """Long waves of the plain, the same function near and far: metres, gentle slopes."""

    CELL, SIDE = 40.0, 512

    def __init__(self):
        big = noise((self.SIDE, self.SIDE), (30, 22), 3) * 2.6
        small = noise((self.SIDE, self.SIDE), (4.2, 2.6), 4) * 0.34
        self.field = big + small
        self.zero = None
        self.zero = float(self(np.zeros(1), np.zeros(1))[0])

    def __call__(self, x, z):
        from scipy.ndimage import map_coordinates

        at = [np.asarray(v, float) / self.CELL + self.SIDE / 2 for v in (x, z)]
        up = map_coordinates(self.field, at, order=3, mode="nearest")
        if self.zero is None:
            return up
        d = np.hypot(np.maximum(np.abs(np.asarray(x, float)) - 45, 0), np.maximum(np.abs(np.asarray(z, float)) - 115, 0))
        return (up - self.zero) * smooth(d / 420)


def tail(x, z, half_x, half_z, high, longer=9.0):
    """Snow around a thing on the ground in a wind from the east: scoop in front and at the sides, two
    horns, and a tail behind that sinks slowly. Coordinates relative to the thing."""
    down = -x - half_x  # metres behind it
    side = np.abs(z)
    edge = half_z * (1 + 0.16 * np.clip(down, 0, None) / (high + 1))
    fade = smooth(1 - down / (longer * high))
    crest = np.exp(-((side / (edge * 0.85)) ** 2.6)) * smooth((down + 0.25) / (0.55 * high + 0.3))
    body = 0.3 * high * crest * fade**1.5 * (down > -0.3)
    horn = np.exp(-(((side - edge * 1.12) / (0.34 * half_z + 0.22)) ** 2)) * smooth((down + 2 * half_x) / (2 * half_x)) * smooth(1 - down / (4.5 * high))
    ring = np.hypot(np.maximum(np.abs(x) - half_x, 0) / 1.0, np.maximum(side - half_z, 0))
    scoop = np.exp(-((ring - 0.28) / (0.32 * high**0.6)) ** 2) * smooth((x + half_x * 1.4) / (half_x * 0.9))
    lip = np.exp(-((ring - 1.25 * high**0.5) / (0.45 * high**0.5)) ** 2) * smooth((x + half_x) / half_x)
    return body + 0.1 * high * horn - 0.13 * high * scoop + 0.05 * high * lip


def sastrugi(shape, px, long, wide, high, seed, share=0.3, wrap=True, density=0.0):
    """Ridges that the wind leaves: blocks of hard snow with a broken front towards the wind, and behind
    each a smooth tail that sinks and spreads. Wind along −x, from the last row to the first.

    long, wide  size of the blocks in metres; the tails are three to six times as long
    high        metres
    share       how much of the ground carries blocks; `density` (an array) adds to it
    """
    from scipy.ndimage import gaussian_filter, gaussian_filter1d, map_coordinates

    rows, cols = shape
    mode = "wrap" if wrap else "nearest"
    n = noise(shape, (long / px / 2.2, wide / px / 2), seed, wrap) + 0.5 * noise(shape, (long / px / 5, wide / px / 4), seed + 1, wrap)
    n = n / n.std() + density
    level = np.quantile(n, 1 - share)
    up = smooth((n - level) / 0.85)  # flat on top, steep at the edge
    up *= np.clip(0.62 + 0.3 * noise(shape, (long / px * 1.2, wide / px * 1.5), seed + 2, wrap), 0.08, 1.25)
    sink = px / (long * np.clip(3.6 + 1.5 * noise(shape, (long / px * 2, wide / px * 2), seed + 3, wrap), 1.4, 7))
    out = up.copy()
    run = np.zeros(cols, np.float32)
    # Spread of a tail: it becomes smoother across with every row.
    soft = max(0.5, 0.5 * wide / px * np.sqrt(2 * px / (long * 4)))
    for _ in range(2 if wrap else 1):
        for r in range(rows - 1, -1, -1):
            run = np.maximum(up[r], gaussian_filter1d(run, soft, mode=mode) * (1 - 0.5 * sink[r]) - 0.5 * sink[r] * np.sqrt(np.maximum(run, 0)))
            out[r] = np.maximum(out[r], run)
    # The wind is never quite steady: the ridges meander a little.
    r, c = np.meshgrid(np.arange(rows), np.arange(cols), indexing="ij")
    shift = noise(shape, (long / px * 5, wide / px * 6), seed + 4, wrap) * wide / px * 0.5
    out = map_coordinates(out, [r, c + shift], order=1, mode="grid-wrap" if wrap else "nearest")
    return gaussian_filter(out, (0.5, 0.5), mode=mode).astype(np.float32) * high


def curve_through(line):
    """The points joined by a smooth line, as a vehicle or a person would go."""
    import shapely
    from scipy.interpolate import CubicSpline

    p = np.asarray(line, float)
    run = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1) ** 0.5)])
    return shapely.LineString(CubicSpline(run, p)(np.linspace(0, run[-1], 400)))


def ruts(x, z, line, depth=0.07, gauge=1.0, width=0.46):
    """Two pressed lanes of a tracked vehicle along a line of points; also how much the snow is pressed."""
    import shapely
    from scipy.spatial import cKDTree

    s = curve_through(line)
    pts = shapely.get_coordinates(s.interpolate(np.arange(0, s.length, 0.2)))
    d, i = cKDTree(pts).query(np.column_stack([x.ravel(), z.ravel()]), distance_upper_bound=3.2)
    d = np.where(np.isfinite(d), d, 9.0).reshape(x.shape)
    i = np.minimum(i, len(pts) - 1).reshape(x.shape)
    lane = np.exp(-((np.abs(d - gauge) / width) ** 6))
    bars = 0.5 + 0.5 * np.cos(2 * np.pi * i * 0.2 / 0.5)
    rim = np.exp(-(((np.abs(d - gauge) - width * 1.35) / 0.2) ** 2))
    wear = 0.75 + 0.25 * np.sin(i * 0.2 / 5.3) * np.sin(i * 0.2 / 2.1 + 1)
    return (-depth * lane * (0.8 + 0.2 * bars) + 0.32 * depth * rim) * wear, lane * wear, bars


# The vehicle came along the route from the south-east, passed the sledges and stopped at the stairs.
ROUTES = [
    [(22.6, 14.6), (28.0, 27.0), (37.0, 42.0), (49.0, 52.5), (58.0, 58.0)],
    [(30.0, 31.0), (27.0, 52.0), (26.0, 74.0), (21.0, 92.0), (22.0, 108.0), (33.0, 112.0), (48.0, 104.0)],
    [(26.0, 22.0), (27.5, 2.0), (27.0, -24.0), (25.0, -50.0), (25.5, -76.0), (30.0, -92.0), (36.0, -84.0), (33.0, -66.0), (27.0, -44.0)],
]
PATHS = [
    [(1.15, -65.6), (0.4, -70.0), (3.4, -78.0), (9.2, -86.0), (13.8, -90.4), (15.2, -91.0)],
    [(5.9, 7.6), (9.0, 11.0), (15.0, 14.0), (21.0, 16.5)],
    [(-1.1, 65.4), (-3.0, 74.0), (-3.5, 84.0)],
]
FAR_ROUTE = [(58.0, 58.0), (95.0, 76.0), (150.0, 103.0), (240.0, 158.0), (380.0, 252.0), (560.0, 350.0), (820.0, 520.0), (1180.0, 700.0), (1700.0, 1040.0), (2500.0, 1500.0), (3600.0, 2080.0), (5200.0, 2950.0)]


class Snow:
    """Everything about the ground: `up(x, z)` is the surface that the mesh has."""

    def __init__(self):
        from scipy.ndimage import gaussian_filter

        self.waves = Waves()
        x, z = np.meshgrid(GX, GZ, indexing="ij")
        x, z = x.astype(np.float32), z.astype(np.float32)
        self.x, self.z = x, z
        shape = x.shape
        h = self.waves(x, z).astype(np.float32)
        edge = np.minimum.reduce([x - NEAR_X[0], NEAR_X[1] - x, z - NEAR_Z[0], NEAR_Z[1] - z])
        self.inner = smooth(edge / 22)  # 0 at the border, where the plain begins
        h += noise(shape, (90, 34), 11) * 0.07 * self.inner
        along = smooth((62 - np.abs(z)) / 9)  # within the length of the line
        # The wind is pressed together below the modules and keeps the snow away there.
        wobble = noise(shape, (60, 22), 12)
        h -= (0.2 + 0.03 * wobble) * smooth((x + 10.5) / 5) * smooth((9 - x) / 4) * along
        # Where it spreads again behind the line, it lets the snow fall: a low bank, highest behind the middle.
        lee = -x - 8.5 + 2.2 * noise(shape, (400, 40), 13)
        strong = 0.72 + 0.28 * np.exp(-((z / 13) ** 2)) + 0.12 * noise(shape, (500, 26), 14)
        for m in LINKS:
            strong -= 0.2 * np.exp(-(((z - m) / 3.2) ** 2))  # between two modules the wind is stronger
        bank = smooth(lee / 13) * np.clip(1 - (lee - 13) / 43, 0, 1) ** 1.35
        h += 1.28 * bank * strong * smooth((66 - np.abs(z + 1.5 * wobble)) / 13)
        # A low crest along the windward side, where the air slows down before the line.
        h += 0.22 * np.exp(-(((x - 15.5) / 4.5) ** 2)) * along
        for m in MODULES:
            for sx in (1, -1):
                for sz in (1, -1):
                    cx, cz = sx * LEG[0], m + sz * LEG[1]
                    near = (np.abs(x - cx) < 9) & (np.abs(z - cz) < 6)
                    h[near] += 0.8 * tail(x[near] - cx, z[near] - cz, 0.6, 3.0, 0.55, 8)
        # Snow has settled along the skis and covers their ends.
        for m in MODULES:
            for sx in (1, -1):
                for sz in (1, -1):
                    d = np.hypot((x - sx * LEG[0] + 0.25) / 1.15, (z - m - sz * LEG[1]) / 3.5)
                    cover = smooth((1.25 - d) / 0.5) * smooth((d - 0.3) / 0.5)
                    h += (-0.04 + 0.035 * wobble - h) * cover * 0.85
        for name, places in YARD.items():
            a, b, up = SIZES[name]
            for cx, cz, turn in places:
                t = abs(np.cos(np.radians(turn)))
                hx, hz = a * t + b * (1 - t), b * t + a * (1 - t)
                near = (x < cx + 9) & (x > cx - 44) & (np.abs(z - cz) < 12)
                h[near] += tail(x[near] - cx, z[near] - cz, hx, hz, up * 0.62, 9.5) * self.inner[near]
        tx, tz = TOWER
        for sx in (-1, 1):
            for sz in (-1, 1):
                near = (np.abs(x - tx) < 12) & (np.abs(z - tz) < 6)
                h[near] += tail(x[near] - tx - sx * 1.5, z[near] - tz - sz * 1.5, 0.32, 0.32, 0.8, 8)
        near = (x < tx + 5) & (x > tx - 32) & (np.abs(z - tz) < 8)
        h[near] += 0.8 * tail(x[near] - tx, z[near] - tz, 1.4, 1.7, 0.85, 14) * (np.hypot(x[near] - tx, z[near] - tz) > 0)
        a, b, trestles = cable_course()
        for cx, cz in [*trestles, *[(q[0], q[1]) for q in flags() if abs(q[0]) < 46 and abs(q[1]) < 126]]:
            near = (x < cx + 1.5) & (x > cx - 5) & (np.abs(z - cz) < 1.6)
            h[near] += tail(x[near] - cx, z[near] - cz, 0.12, 0.14, 0.42, 9)
        self.pressed = np.zeros(shape, np.float32)
        for line in ROUTES:
            d, lane, _ = ruts(x, z, line)
            h += d * self.inner
            self.pressed = np.maximum(self.pressed, lane * self.inner)
        self.steps = np.zeros(shape, np.float32)
        rng = np.random.default_rng(5)
        for line in PATHS:
            s = curve_through(line)
            for q in np.arange(0.2, s.length, 0.36):
                p, t = s.interpolate(q), s.interpolate(min(q + 0.3, s.length))
                dx, dz = t.x - p.x, t.y - p.y
                n = np.hypot(dx, dz) or 1
                for _ in range(3):
                    off = rng.normal(0, 0.42)
                    cx, cz = p.x - dz / n * off + rng.normal(0, 0.1), p.y + dx / n * off + rng.normal(0, 0.1)
                    r0, c0 = int((cx - NEAR_X[0]) / PX), int((cz - NEAR_Z[0]) / PX)
                    if 3 < r0 < ROWS - 4 and 3 < c0 < COLS - 4:
                        self.steps[r0 - 1 : r0 + 2, c0 - 1 : c0 + 2] = np.maximum(self.steps[r0 - 1 : r0 + 2, c0 - 1 : c0 + 2], rng.uniform(0.5, 1))
        self.steps = gaussian_filter(self.steps, 0.8)
        h -= 0.05 * gaussian_filter(self.steps, 3)
        self.height = h
        self.smooth = gaussian_filter(h, 2.0)

    def up(self, x, z):
        """Height of the surface anywhere, without the curve of the Earth."""
        from scipy.ndimage import map_coordinates

        x, z = np.broadcast_arrays(np.asarray(x, float), np.asarray(z, float))
        inside = (x > NEAR_X[0]) & (x < NEAR_X[1]) & (z > NEAR_Z[0]) & (z < NEAR_Z[1])
        out = self.waves(x, z)
        at = [(x - NEAR_X[0]) / PX - 0.5, (z - NEAR_Z[0]) / PX - 0.5]
        return np.where(inside, map_coordinates(self.smooth, at, order=1, mode="nearest"), out)


# ── Snow: relief that is only in the pictures ──────────────────────────────────
TILE = 16.0  # side of the square with the finest relief, metres
WIDE_TILE = 256.0  # side of the square of the plain
SUNLIGHT = np.array([1.0, 0.9, 0.765])  # on flat snow with the sun this low, and the light of the sky
SKYLIGHT = np.array([0.46, 0.62, 0.84])
ROUGH = 0.78  # of snow on average
SNOW = 0.88  # reflectance that flat, sunlit snow has in the picture
KNEE = 0.86  # from here on slopes towards the sun come ever closer to 1 without reaching it


def sunlit(h, px, wrap=True, reach=9.0, gain=1.0):
    """How much sun a relief receives compared with flat ground: slope towards the sun and cast shadows."""
    from scipy.ndimage import map_coordinates

    sun = sun_vector()
    tan = sun[1] / np.hypot(sun[0], sun[2])
    dx, dz = sun[0] / np.hypot(sun[0], sun[2]), sun[2] / np.hypot(sun[0], sun[2])
    mode = "wrap" if wrap else "nearest"
    if wrap:
        gr = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / (2 * px)
        gc = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / (2 * px)
    else:
        gr, gc = np.gradient(h, px)
    gr, gc = gr * gain, gc * gain
    size = np.sqrt(1 + gr**2 + gc**2)
    light = np.clip((sun[1] - gr * sun[0] - gc * sun[2]) / size, 0, None) / sun[1]
    r, c = np.meshgrid(np.arange(h.shape[0]), np.arange(h.shape[1]), indexing="ij")
    highest = np.full(h.shape, -1e3, np.float32)
    s = 1.0
    while s * px < reach:
        there = map_coordinates(h, [r + dx * s, c + dz * s], order=1, mode="grid-wrap" if wrap else mode)
        highest = np.maximum(highest, (there - h) * gain / (s * px) - 0.015 / (s * px))
        s = s * 1.18 + 0.4
    shadow = 1 - smooth((highest - tan + 0.035) / 0.07)
    return light * shadow


def openness(h, px, sizes=(0.2, 0.6, 1.8), gain=1.5, wrap=True):
    from scipy.ndimage import gaussian_filter

    out = np.ones_like(h)
    for s in sizes:
        low = gaussian_filter(h, s / px, mode="wrap" if wrap else "nearest") - h
        out -= np.clip(low / s * gain, -0.12, 0.45) * 0.55
    return np.clip(out, 0.4, 1.12)


def snow_colour(sun, sky, albedo=1.0):
    """Reflectance whose product with the light of the viewer is what the eye would see: 1 on flat, lit snow."""
    share = (sun[..., None] * SUNLIGHT + sky[..., None] * SKYLIGHT) / (SUNLIGHT + SKYLIGHT)
    out = SNOW * share * np.asarray(albedo)[..., None]
    return np.where(out > KNEE, 1 - (1 - KNEE) * np.exp(-(out - KNEE) / (1 - KNEE)), out)


def to_srgb(c):
    c = np.clip(c, 0, 1)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055)


def to_linear(c):
    c = np.asarray(c, float)
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def eight(a):
    return np.uint8(np.clip(np.round(a * 255), 0, 255))


def fine_tile(size=1024):
    """The square that repeats: small sastrugi, ripples and grain, in metres."""
    from scipy.ndimage import gaussian_filter

    px = TILE / size
    shape = (size, size)
    patches = smooth(0.5 + 0.45 * noise(shape, (60, 44), 21, True))
    first = sastrugi(shape, px, 0.66, 0.44, 0.046, 100, 0.14, density=0.4 * (patches - 0.5))
    second = sastrugi(shape, px, 0.24, 0.17, 0.016, 110, 0.2, density=0.4 * (patches - 0.5))
    third = noise(shape, (4.2, 2.6), 24, True) * 0.0011 + noise(shape, (12, 8), 27, True) * 0.0028
    grain = noise(shape, (0.8, 0.8), 26, True) * 0.00032
    h = first + second + third + grain
    # Nothing in it may be wider than two metres, or its repetition shows from far above.
    h -= gaussian_filter(h, 1.0 / px, mode="wrap")
    return h, patches, px


def normals_of(h, px, gain=1.0):
    """Tangent-space normals: image right is +z (south), image down is +x (east)."""
    gr = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / (2 * px) * gain
    gc = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / (2 * px) * gain
    n = np.dstack([-gc, gr, np.ones_like(h)])
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    return np.uint8(np.round(n * 127.5 + 127.5))


def wide_tile(size=1024):
    """The plain: middle sastrugi in fields, with their light and shadow. Repeats every 256 m."""
    from scipy.ndimage import gaussian_filter

    px = WIDE_TILE / size
    shape = (size, size)
    fields = smooth(0.5 + 0.5 * noise(shape, (26, 17), 31, True))
    h = sastrugi(shape, px, 3.6, 2.2, 0.24, 130, 0.14, density=1.5 * (fields - 0.5))
    h += sastrugi(shape, px, 1.7, 1.1, 0.085, 140, 0.18, density=1.2 * (fields - 0.5))
    h += noise(shape, (14, 8), 33, True) * 0.02
    h -= gaussian_filter(h, 9 / px, mode="wrap")
    tone = 1 + 0.01 * noise(shape, (20, 11), 34, True)
    return h, fields, tone, px


# ── Finishes: one atlas for everything that was built ──────────────────────────
ATLAS = 1024
# Rows and columns in pixels from the upper left: (row, column, height, width).
CELLS = {
    "wall": (0, 0, 384, 1024),
    "roof": (384, 0, 256, 512),
    "corrugated": (384, 512, 256, 256),
    "grating": (384, 768, 128, 256),
    "louvre": (512, 768, 128, 128),
    "tread": (512, 896, 128, 128),
    "shell": (640, 0, 192, 384),
    "door": (640, 384, 192, 96),
    "spangle": (640, 480, 128, 128),
    "cloth": (640, 608, 128, 128),
    "wood": (640, 736, 128, 128),
    "frost": (640, 864, 128, 128),
}
PLAIN = {  # roughness, metalness
    "satin": (0.42, 0.0),
    "matte": (0.75, 0.0),
    "rubber": (0.92, 0.0),
    "steel": (0.36, 0.55),
    "zinc": (0.55, 0.3),
    "glass": (0.07, 0.0),
    "white": (0.5, 0.0),
}
WALL_BANDS = (0.0, 1.97, 4.47, 5.6)  # developed height of the section: splay, wall, upper slope
# Paint as sRGB. Blue is missing on purpose: it belongs to the signal.
PAINT = {
    "grey": (184, 188, 188),
    "grey-low": (134, 140, 143),
    "membrane": (206, 211, 214),
    "concrete": (170, 173, 172),
    "red": (130, 66, 58),
    "red-low": (96, 53, 49),
    "trim": (122, 127, 129),
    "dark": (58, 62, 65),
    "graphite": (106, 112, 116),
    "zinc": (180, 185, 187),
    "steel": (198, 201, 203),
    "glass": (48, 55, 61),
    "lit": (96, 82, 62),
    "white": (212, 214, 212),
    "dish": (196, 200, 201),
    "seam": (150, 155, 157),
    "shell": (211, 214, 215),
    "snow": (233, 236, 239),
    "black": (33, 35, 37),
    "rubber": (40, 41, 42),
    "cable": (46, 48, 50),
    "ochre": (186, 140, 66),
    "orange": (184, 96, 48),
    "tank": (176, 178, 172),
    "oxide": (132, 66, 52),
    "wood": (176, 148, 110),
    "bamboo": (186, 164, 112),
    "flag": (166, 52, 44),
    "parka": (170, 58, 42),
    "parka-dark": (52, 56, 62),
    "trousers": (46, 48, 52),
    "fur": (128, 106, 84),
    "skin": (190, 150, 128),
    "mitten": (70, 62, 52),
    "lamp": (236, 226, 200),
}


def atlas():
    """Colour (near white, the paint multiplies it), normals, roughness with metalness."""
    from scipy.ndimage import gaussian_filter

    base = np.ones((ATLAS, ATLAS, 3), np.float32)
    high = np.zeros((ATLAS, ATLAS), np.float32)  # slopes are taken per cell
    slope = np.zeros((ATLAS, ATLAS, 2), np.float32)
    rough = np.full((ATLAS, ATLAS), 0.5, np.float32)
    metal = np.zeros((ATLAS, ATLAS), np.float32)

    def cell(name, width, height):
        r, c, h, w = CELLS[name]
        u = (np.arange(w) + 0.5) / w * width
        v = height - (np.arange(h) + 0.5) / h * height
        uu, vv = np.meshgrid(u, v)
        return np.s_[r : r + h, c : c + w], uu, vv, width / w, height / h

    def put(at, h, du, dv, b, ro, me=0.0):
        gu = np.gradient(h, axis=1) / du
        gv = -np.gradient(h, axis=0) / dv
        slope[at] = np.dstack([gu, gv])
        base[at] = b if np.ndim(b) == 3 else np.repeat(np.asarray(b)[..., None], 3, 2)
        rough[at], metal[at] = ro, me

    rng = np.random.default_rng(6)
    # Insulated panels, 2.5 m long, with a seam, fasteners, weather and frost.
    at, u, v, du, dv = cell("wall", LONG, WALL_BANDS[-1])
    h = np.zeros_like(u)
    b = np.ones_like(u)
    across = np.abs((u + 1.25) % 2.5 - 1.25)
    for d, wide, deep, dark in ((across, 0.022, 0.006, 0.45), (np.abs(v - WALL_BANDS[1]), 0.02, 0.004, 0.35), (np.abs(v - WALL_BANDS[2]), 0.02, 0.004, 0.35), (np.abs(v - 3.72), 0.011, 0.002, 0.16)):
        g = np.exp(-((d / wide) ** 2))
        h -= deep * g
        b *= 1 - dark * g
    bolts = np.exp(-(((across - 0.09) / 0.016) ** 2)) * np.exp(-(((v % 0.42 - 0.21) / 0.016) ** 2))
    h += 0.003 * bolts
    b *= 1 - 0.14 * bolts
    panel = (u // 2.5).astype(int) + 8 * np.digitize(v, WALL_BANDS[1:3])
    b *= 1 + rng.normal(0, 0.016, 32)[panel]
    h += 0.0016 * noise(u.shape, (30, 30), 61)
    streak = np.clip(noise(u.shape, (46, 1.6), 62), 0, 3) * 0.02 * np.clip(1.1 - v / 5, 0, 1)
    b *= 1 - streak
    dust = np.clip(noise(u.shape, (5, 14), 63) * 0.5 + 1.3 - np.minimum(v, np.abs(v - WALL_BANDS[2])) * 2.6, 0, 1) * 0.35
    rgb = b[..., None] * (1 - dust[..., None]) + dust[..., None] * np.array([1.05, 1.07, 1.09])
    put(at, h, du, dv, rgb, np.clip(0.42 + 0.05 * noise(u.shape, (20, 30), 64) + 0.35 * dust, 0.25, 0.95))
    # Roof membrane with seams; the wind leaves snow along them and in the lee.
    at, u, v, du, dv = cell("roof", 10.0, 5.0)
    seam = np.exp(-(((u % 1.25 - 0.625) / 0.02) ** 2)) + np.exp(-(((v % 2.5 - 1.25) / 0.02) ** 2))
    lie = 0.4 * noise(u.shape, (46, 15), 65) + 0.3 * noise(u.shape, (20, 4.5), 77) + 0.2 * noise(u.shape, (8, 2), 78)
    drift = smooth((0.22 + lie + 0.35 * np.clip(seam, 0, 1)) / 0.9)
    worn = 0.9 + 0.02 * noise(u.shape, (9, 30), 79) - 0.16 * np.clip(seam, 0, 1)
    rgb = worn[..., None] * (1 - 0.85 * drift[..., None]) + 0.85 * drift[..., None] * np.array([1.22, 1.24, 1.25])
    put(at, 0.004 * seam + 0.006 * gaussian_filter(drift, 5), du, dv, rgb, 0.86 + 0.1 * drift)
    # Steel wall of a container.
    at, u, v, du, dv = cell("corrugated", 2.4, 2.4)
    p = np.abs((u / 0.3) % 1 - 0.5) * 2
    h = 0.034 * smooth((p - 0.28) / 0.44)
    rust = np.clip(noise(u.shape, (9, 5), 66) - 1.5, 0, 1) * 0.5
    rgb = (0.86 + 0.14 * smooth((p - 0.28) / 0.44))[..., None] * (1 - rust[..., None] * np.array([0.35, 0.6, 0.75]))
    put(at, h, du, dv, rgb, 0.55 + 0.2 * rust)
    # Bar grating: light bars over dark gaps.
    at, u, v, du, dv = cell("grating", 1.0, 0.5)
    bar = np.maximum(np.exp(-(((u % 0.04 - 0.02) / 0.0065) ** 4)), 0.8 * np.exp(-(((v % 0.1 - 0.05) / 0.006) ** 4)))
    put(at, np.zeros_like(u), du, dv, 0.5 + 0.5 * bar, 0.6, 0.2 * bar)
    at, u, v, du, dv = cell("louvre", 0.8, 0.8)
    p = (v / 0.1) % 1
    put(at, 0.0 * u, du, dv, 0.2 + 0.8 * smooth((p - 0.15) / 0.6), 0.5)
    slope[at][..., 1] = 0.7 * (p > 0.2)
    at, u, v, du, dv = cell("tread", 0.6, 0.6)
    p = np.abs((v / 0.15) % 1 - 0.5) * 2
    h = 0.03 * smooth((p - 0.45) / 0.25)
    put(at, h, du, dv, 0.65 + 0.5 * smooth((p - 0.45) / 0.25), 0.85)
    # Shell of the dome: eight gores and an equator.
    at, u, v, du, dv = cell("shell", 1.0, 1.0)
    gore = np.abs(u * 8 % 1 - 0.5) * 2
    line = np.exp(-(((1 - gore) / 0.03) ** 2)) + np.exp(-(((v - 0.5) / 0.005) ** 2))
    rib = np.exp(-(((1 - gore) / 0.07) ** 2)) + np.exp(-(((v - 0.5) / 0.012) ** 2))
    rgb = 1 - 0.13 * np.clip(line, 0, 1) + 0.008 * noise(u.shape, (20, 20), 67)
    put(at, 0.004 * np.clip(rib, 0, 1) - 0.006 * np.clip(line, 0, 1), 12.3 / 384, 5.4 / 192, rgb, 0.46)
    at, u, v, du, dv = cell("door", 1.0, 2.1)
    rim = np.minimum(np.minimum(u, 1.0 - u), np.minimum(v, 2.1 - v))
    g = np.exp(-(((rim - 0.1) / 0.014) ** 2))
    put(at, -0.004 * g, du, dv, 1 - 0.35 * g, 0.45)
    at, u, v, du, dv = cell("spangle", 0.6, 0.6)
    put(at, 0.0 * u, du, dv, 0.94 + 0.05 * noise(u.shape, (7, 7), 68) + 0.02 * noise(u.shape, (1.5, 1.5), 69), np.clip(0.5 + 0.08 * noise(u.shape, (5, 5), 70), 0.3, 0.8), 0.7)
    at, u, v, du, dv = cell("cloth", 0.5, 0.5)
    put(at, 0.004 * noise(u.shape, (9, 4), 71), du, dv, 1 + 0.03 * noise(u.shape, (10, 6), 72), 0.9)
    at, u, v, du, dv = cell("wood", 0.5, 0.5)
    put(at, 0.0004 * noise(u.shape, (1.2, 14), 73), du, dv, 0.95 + 0.06 * noise(u.shape, (1.4, 18), 74), 0.8)
    at, u, v, du, dv = cell("frost", 1.0, 1.0)
    put(at, 0.0012 * noise(u.shape, (5, 5), 75), du, dv, 1 + 0.01 * noise(u.shape, (6, 6), 76), 0.95)
    for k, (ro, me) in enumerate(PLAIN.values()):
        at = np.s_[896:1024, k * 128 : k * 128 + 128]
        rough[at], metal[at] = ro, me
    n = np.dstack([-slope[..., 0], -slope[..., 1], np.ones((ATLAS, ATLAS))])
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    orm = np.dstack([np.ones_like(rough), rough, metal])
    return eight(np.clip(base * 0.8, 0, 1) ** (1 / 2.2)), np.uint8(np.round(n * 127.5 + 127.5)), eight(orm)


TINT = 0.8  # what one is in the picture of the atlas; the paint makes up for it


def spot(finish):
    """The place of a plain finish in the atlas."""
    k = list(PLAIN).index(finish)
    return np.array([(k * 128 + 64) / ATLAS, (896 + 64) / ATLAS])


def region(name, u, v):
    """Shares u, v (0 to 1, v upwards) of a cell as coordinates of the atlas, half a pixel inside."""
    r, c, h, w = CELLS[name]
    u = c + 0.5 + np.clip(u, 0, 1) * (w - 1)
    v = r + 0.5 + (1 - np.clip(v, 0, 1)) * (h - 1)
    return np.stack(np.broadcast_arrays(u / ATLAS, v / ATLAS), -1)


# ── Mesh kit ───────────────────────────────────────────────────────────────────
def unit(v):
    v = np.asarray(v, float)
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)


class Shape:
    """Triangles with normal, place in the atlas and paint per vertex, in the axes of the layout."""

    def __init__(self, name=""):
        self.name = name
        self.parts = []
        self.count = 0

    @property
    def triangles(self):
        return sum(len(p[4]) for p in self.parts)

    def add(self, v, n, uv, paint, faces):
        v = np.asarray(v, float).reshape(-1, 3)
        n = np.asarray(n, float)
        n = unit(np.broadcast_to(n.reshape(-1, 3) if n.ndim > 2 else n, v.shape))
        uv = np.broadcast_to(np.asarray(uv, float), (len(v), 2))
        colour = PAINT[paint] if isinstance(paint, str) else paint
        if isinstance(paint, str):
            colour = to_linear(np.array(colour) / 255)
        colour = np.broadcast_to(np.asarray(colour, float), (len(v), 3))
        faces = np.asarray(faces, int).reshape(-1, 3)
        a, b, c = (v[faces[:, k]] for k in range(3))
        cross = np.cross(b - a, c - a)
        keep = np.linalg.norm(cross, axis=1) > 1e-9
        faces, cross = faces[keep], cross[keep]
        wrong = np.einsum("ij,ij->i", cross, n[faces].sum(1)) < 0
        faces = faces.copy()
        faces[wrong] = faces[wrong][:, ::-1]
        self.parts.append((v, n, uv, colour, faces + self.count))
        self.count += len(v)
        return self

    def take(self, other, at=(0, 0, 0), turn=0.0, matrix=None):
        """Another shape, turned about y by degrees and moved."""
        t = np.radians(turn)
        m = np.array([[np.cos(t), 0, np.sin(t)], [0, 1, 0], [-np.sin(t), 0, np.cos(t)]]) if matrix is None else np.asarray(matrix, float)
        for v, n, uv, colour, faces in other.parts:
            self.parts.append((v @ m.T + np.asarray(at, float), n @ m.T, uv, colour, faces + self.count))
        self.count += other.count
        return self

    def arrays(self):
        return [np.concatenate([p[k] for p in self.parts]) for k in range(5)]

    # Plain solids -------------------------------------------------------------
    def patch(self, corners, paint, finish="matte", cuts=(1, 1), cell=None, normal=None):
        """A flat or slightly bent four-cornered patch a, b, c, d (around), cut into cells."""
        a, b, c, d = (np.asarray(q, float) for q in corners)
        i, j = np.meshgrid(np.linspace(0, 1, cuts[0] + 1), np.linspace(0, 1, cuts[1] + 1), indexing="ij")
        s, t = i[..., None], j[..., None]
        v = (a * (1 - s) + b * s) * (1 - t) + (d * (1 - s) + c * s) * t
        n = np.cross(b - a, d - a) if normal is None else normal
        uv = spot(finish) if cell is None else region(cell[0], cell[1] + (cell[2] - cell[1]) * i, cell[3] + (cell[4] - cell[3]) * j).reshape(-1, 2)
        return self.add(v, n, uv, paint, grid(cuts[0] + 1, cuts[1] + 1))

    def box(self, centre, size, paint, finish="matte", edge=0.0, frame=None, cell=None, skip=()):
        """A box; `edge` rounds its edges with one slope. `frame` has the axes of the box as rows."""
        c, h = np.asarray(centre, float), np.asarray(size, float) / 2
        m = np.eye(3) if frame is None else np.asarray(frame, float)
        e = min(edge, h.min() * 0.8)
        v, n, uv, faces, index = [], [], [], [], {}
        for axis in range(3):
            o1, o2 = (axis + 1) % 3, (axis + 2) % 3
            for sign in (-1, 1):
                for s1, s2 in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                    p = np.zeros(3)
                    p[axis], p[o1], p[o2] = sign * h[axis], s1 * (h[o1] - e), s2 * (h[o2] - e)
                    index[axis, sign, s1, s2] = len(v)
                    v.append(p)
                    n.append(sign * np.eye(3)[axis])
                    if cell is None:
                        uv.append(spot(finish))
                    else:  # upright faces get the picture, upwards along y
                        along, up = (s1, s2) if o2 == 1 else (s2, s1)
                        uv.append(region(cell, (along + 1) / 2, (up + 1) / 2))
                if (axis, sign) not in skip:
                    k = [index[axis, sign, *q] for q in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
                    faces += [(k[0], k[1], k[2]), (k[0], k[2], k[3])]
        if e > 0:
            for axis in range(3):  # edges along each axis
                o1, o2 = (axis + 1) % 3, (axis + 2) % 3
                for s1 in (-1, 1):
                    for s2 in (-1, 1):
                        q = [index[o1, s1, s2, t] for t in (-1, 1)]  # face o1: next axis is o2, then axis
                        w = [index[o2, s2, t, s1] for t in (-1, 1)]  # face o2: next axis is axis, then o1
                        faces += [(q[0], q[1], w[1]), (q[0], w[1], w[0])]
            for s0 in (-1, 1):
                for s1 in (-1, 1):
                    for s2 in (-1, 1):
                        faces.append((index[0, s0, s1, s2], index[1, s1, s2, s0], index[2, s2, s0, s1]))
        return self.add(np.array(v) @ m + c, np.array(n) @ m, np.array(uv), paint, faces)

    def walls(self, centre, size, paint, finish="satin", cuts=4):
        """The four sides of a box, cut across, for boxes whose edges are covered by other things."""
        c, h = np.asarray(centre, float), np.asarray(size, float) / 2
        for x, z in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            out, along = np.array([x, 0, z]), np.array([-z, 0, x])
            foot = c + out * h - [0, h[1], 0]
            a, b, up = foot - along * h, foot + along * h, np.array([0, 2 * h[1], 0])
            self.patch([a, b, b + up, a + up], paint, finish, (1, cuts), normal=out)
        return self

    def beam(self, a, b, wide, high, paint, finish="zinc", edge=0.0, up=(0, 1, 0), cell=None):
        a, b = np.asarray(a, float), np.asarray(b, float)
        x = unit(b - a)
        z = np.cross(x, up)
        z = unit(z if np.linalg.norm(z) > 1e-6 else np.cross(x, (1, 0, 0)))
        return self.box((a + b) / 2, (np.linalg.norm(b - a), high, wide), paint, finish, edge, np.array([x, np.cross(z, x), z]), cell)

    def tube(self, points, radius, paint, finish="zinc", sides=8, caps=True, closed=False):
        p = np.asarray(points, float)
        d = np.gradient(p, axis=0)
        if closed:
            d = np.roll(p, -1, 0) - np.roll(p, 1, 0)
        d = unit(d)
        ref = np.array([0, 1.0, 0]) if abs(d[0][1]) < 0.9 else np.array([1.0, 0, 0])
        n = unit(np.cross(d[0], ref))
        radius = np.broadcast_to(np.asarray(radius, float), (len(p),))
        v, nn = [], []
        turn = 2 * np.pi * np.arange(sides) / sides
        for i in range(len(p)):
            n = unit(n - d[i] * np.dot(n, d[i]))
            b = np.cross(d[i], n)
            # At a bend the section is wider, so that the tube keeps its thickness.
            out = np.cos(turn)[:, None] * n + np.sin(turn)[:, None] * b
            v.append(p[i] + radius[i] * out)
            nn.append(out)
        rows = len(p)
        f = grid(rows + (1 if closed else 0), sides, True) % (rows * sides)
        self.add(np.concatenate(v), np.concatenate(nn), spot(finish), paint, f)
        if caps and not closed:
            for k, sign in ((0, -1), (rows - 1, 1)):
                self.add(v[k], sign * d[k], spot(finish), paint, [(0, i, i + 1) for i in range(1, sides - 1)])
        return self

    def lathe(self, profile, centre, paint, finish="zinc", sides=24, axis=(0, 1, 0), sharp=38, cell=None, arc=None, inside=False):
        """Turns (radius, height) pairs about an axis; corners sharper than `sharp` degrees stay sharp."""
        pr = np.asarray(profile, float)
        seg = unit(np.diff(pr, axis=0))
        nor = np.column_stack([seg[:, 1], -seg[:, 0]]) * (-1 if inside else 1)
        rows = []  # (radius, height, normal r, normal h)
        strips = []
        for k in range(len(seg)):
            n0 = nor[k] if k == 0 or seg[k] @ seg[k - 1] < np.cos(np.radians(sharp)) else unit(nor[k] + nor[k - 1])
            n1 = nor[k] if k == len(seg) - 1 or seg[k] @ seg[k + 1] < np.cos(np.radians(sharp)) else unit(nor[k] + nor[k + 1])
            strips.append(len(rows))
            rows += [(*pr[k], *n0), (*pr[k + 1], *n1)]
        rows = np.array(rows)
        y = unit(axis)
        x = unit(np.cross(y, (0, 0, 1)) if abs(y[2]) < 0.9 else np.cross(y, (1, 0, 0)))
        z = np.cross(x, y)
        whole = arc is None
        turn = np.linspace(0, 2 * np.pi if whole else arc, sides + 1)
        ring = np.cos(turn)[:, None] * x + np.sin(turn)[:, None] * z
        v = np.asarray(centre, float) + rows[:, 0, None, None] * ring + rows[:, 1, None, None] * y
        n = rows[:, 2, None, None] * ring + rows[:, 3, None, None] * y
        if cell is None:
            uv = spot(finish)
        else:
            high = (rows[:, 1] - pr[:, 1].min()) / np.ptp(pr[:, 1])
            uv = region(cell, *np.broadcast_arrays(turn / (2 * np.pi), high[:, None])).reshape(-1, 2)
        faces = np.concatenate([grid(2, sides + 1) + k * (sides + 1) for k in strips])
        return self.add(v, n, uv, paint, faces)

    def fan(self, ring, normal, paint, finish="matte", cell=None):
        """A flat convex polygon."""
        ring = np.asarray(ring, float)
        return self.add(ring, normal, spot(finish) if cell is None else cell, paint, [(0, i, i + 1) for i in range(1, len(ring) - 1)])

    def prism(self, outline, axis, a, b, paint, finish="matte"):
        """A convex outline in the two other axes (in the order x, y, z without `axis`), pulled from a to b."""
        o = np.asarray(outline, float)
        rest = [k for k in range(3) if k != axis]

        def at(level):
            v = np.zeros((len(o), 3))
            v[:, rest], v[:, axis] = o, level
            return v

        one = np.eye(3)[axis]
        for level, sign in ((a, -1), (b, 1)):
            self.fan(at(level), sign * one, paint, finish)
        middle = o.mean(0)
        for p, q in zip(range(len(o)), [*range(1, len(o)), 0]):
            e = o[q] - o[p]
            n2 = np.array([e[1], -e[0]])
            n2 = n2 if n2 @ (o[p] - middle) > 0 else -n2
            n = np.zeros(3)
            n[rest] = n2
            va, vb = at(a), at(b)
            self.patch([va[p], va[q], vb[q], vb[p]], paint, finish, normal=n)
        return self

    def rail(self, line, paint="zinc", high=1.1, post=1.5, r=0.021, bars=(0.55,), sides=6, kick=False):
        """Railing along a line on the floor: posts, hand rail, middle bars."""
        line = np.asarray(line, float)
        up = np.array([0, 1.0, 0])
        for a, b in zip(line, line[1:]):
            n = max(1, round(np.linalg.norm(b - a) / post))
            for k in range(n + 1):
                p = a + (b - a) * k / n
                self.tube([p, p + up * high], r, paint, "zinc", sides, caps=False)
            near = unit(b - a) * 0.18  # points away from the posts, where the light is not hidden
            for level in (high, *bars):
                self.tube([p + up * level for p in ((a, a + near, b - near, b) if sides > 3 else (a, b))], r if level == high else r * 0.8, paint, "zinc", sides, caps=level == high)
            if kick:
                self.beam(a + up * 0.06, b + up * 0.06, 0.012, 0.11, paint)
        return self


def grid(rows, cols, wrap=False):
    i, j = np.meshgrid(np.arange(rows - 1), np.arange(cols if wrap else cols - 1), indexing="ij")
    a, b = i * cols + j, i * cols + (j + 1) % cols
    c, d = b + cols, a + cols
    return np.concatenate([np.stack([a, b, c], -1).reshape(-1, 3), np.stack([a, c, d], -1).reshape(-1, 3)])


def rounded_rect(half_w, half_h, r, steps=3):
    """Outline around the origin, counter-clockwise; without steps its four corners."""
    if not steps:
        return np.array([(half_w, half_h), (-half_w, half_h), (-half_w, -half_h), (half_w, -half_h)], float)
    out = []
    for cx, cy, start in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
        for k in range(steps + 1):
            t = np.radians(start + 90 * k / steps)
            out.append((cx * (half_w - r) + r * np.cos(t), cy * (half_h - r) + r * np.sin(t)))
    return np.array(out)


# ── The station ────────────────────────────────────────────────────────────────
def window(s, y, z, side, half=(0.45, 0.45), lod=0, at_x=WIDE / 2, frame="trim", glass="glass", r=0.14):
    """A window in a wall that faces ±x: frame, reveal, triple pane set back."""
    out = np.array([side, 0, 0])
    if lod == 2:
        s.patch([(side * (at_x + 0.02), y + a * half[1], z + b * half[0]) for a, b in ((-1, -1), (-1, 1), (1, 1), (1, -1))], glass, "glass", normal=out)
        return
    steps = 3 if lod == 0 else 0
    inner = rounded_rect(half[0], half[1], r, steps) if steps else rounded_rect(half[0], half[1], 1e-3, 0)
    outer = rounded_rect(half[0] + 0.085, half[1] + 0.085, r + 0.07, steps) if steps else rounded_rect(half[0] + 0.085, half[1] + 0.085, 1e-3, 0)
    k = len(inner)

    def ring(o, x):
        return np.column_stack([np.full(k, side * x), y + o[:, 1], z + o[:, 0]])

    proud = at_x + 0.04
    front = np.concatenate([ring(inner, proud), ring(outer, proud)])
    s.add(front, out, spot("satin"), frame, grid(2, k, True))
    away = np.column_stack([np.zeros(k), unit(outer)[:, 1], unit(outer)[:, 0]])
    s.add(np.concatenate([ring(outer, proud), ring(outer, at_x - 0.02)]), np.concatenate([away, away]), spot("satin"), frame, grid(2, k, True))
    s.add(np.concatenate([ring(inner, proud), ring(inner, at_x - 0.12)]), np.concatenate([-away, -away]), spot("satin"), "dark", grid(2, k, True))
    s.fan(ring(inner, at_x - 0.1), out, glass, "glass")


def body(s, floor, roof, paint, low, windows, lod, storeys=1):
    """Hull of a module: a section with sloping edges, pulled along z, with ends that taper."""
    w = WIDE / 2
    knee, shoulder = floor + 1.2, roof - 0.8
    section = [(3.4, floor, 0.0), (w, knee, WALL_BANDS[1]), (w, shoulder, WALL_BANDS[2]), (4.2, roof, WALL_BANDS[3])]
    end, inset = LONG / 2, 9.35
    step = (1.24, 2.5, 20)[lod]

    def wall_uv(z, v):
        return region("wall", (np.asarray(z) + LONG / 2) / LONG, np.asarray(v) / WALL_BANDS[-1])

    for side in (-1, 1):
        for k, colour in ((0, low), (2, paint)):
            (x0, y0, v0), (x1, y1, v1) = section[k], section[k + 1]
            cuts = np.linspace(-inset, inset, max(2, round(2 * inset / step) + 1))
            t = np.linspace(0, 1, 3 if lod == 0 else 2)
            zz, tt = np.meshgrid(cuts, t, indexing="ij")
            v = np.stack([side * (x0 + (x1 - x0) * tt), y0 + (y1 - y0) * tt, zz], -1).reshape(-1, 3)
            s.add(v, (side * (y1 - y0), -(x1 - x0), 0), wall_uv(zz, v0 + (v1 - v0) * tt).reshape(-1, 2), colour, grid(len(cuts), len(t)))
        # The upright wall with its holes.
        holes = [(z - hz, z + hz, y - hy, y + hy) for sd, z, y, hz, hy, *_ in windows if sd == side] if lod < 2 else []
        zs = sorted({-inset, inset, *np.linspace(-inset, inset, max(2, round(2 * inset / step) + 1)), *[q for h in holes for q in h[:2]]})
        zs = [z for i, z in enumerate(zs) if i == 0 or z - zs[i - 1] > 1e-6]
        bands = np.linspace(knee, shoulder, storeys + 1)
        ys = sorted({*bands, *[q for h in holes for q in h[2:]]})
        for z0, z1 in zip(zs, zs[1:]):
            for y0, y1 in zip(ys, ys[1:]):
                if any(h[0] - 1e-6 < (z0 + z1) / 2 < h[1] + 1e-6 and h[2] - 1e-6 < (y0 + y1) / 2 < h[3] + 1e-6 for h in holes):
                    continue
                b = min(storeys - 1, int(np.searchsorted(bands, (y0 + y1) / 2) - 1))
                share = [(q - bands[b]) / (bands[b + 1] - bands[b]) for q in (y0, y1)]
                v0, v1 = (WALL_BANDS[1] + (WALL_BANDS[2] - WALL_BANDS[1]) * q for q in share)
                s.add([(side * w, y0, z0), (side * w, y0, z1), (side * w, y1, z1), (side * w, y1, z0)], (side, 0, 0), wall_uv([z0, z1, z1, z0], [v0, v0, v1, v1]), paint, [(0, 1, 2), (0, 2, 3)])
    for sd, z, y, hz, hy, *more in windows:
        window(s, y, z, sd, (hz, hy), lod, w, *(more or ()))
    # Roof and underside.
    n = (8, 4, 1)[lod]
    for k in range(2):
        z0, z1 = -inset + inset * k, inset * k
        s.patch([(-4.2, roof, z0), (-4.2, roof, z1), (4.2, roof, z1), (4.2, roof, z0)], "membrane" if paint == "grey" else "grey", cuts=(n, (4, 2, 1)[lod]), cell=("roof", 0, 1, 0, 1), normal=(0, 1, 0))
    s.patch([(-3.4, floor, -inset), (-3.4, floor, inset), (3.4, floor, inset), (3.4, floor, -inset)], low, "matte", (2 * n, (3, 1, 1)[lod]), normal=(0, -1, 0))
    loop = [(x, y) for x, y, _ in section] + [(-x, y) for x, y, _ in section[::-1]]
    small = [(x * 0.925, floor + 0.3 + (y - floor) * (1 - 0.55 / (roof - floor))) for x, y in loop]
    for sign in (-1, 1):
        for (a, b), (c, d) in zip(zip(loop, [*loop[1:], loop[0]]), zip(small, [*small[1:], small[0]])):
            s.patch([(*a, sign * inset), (*b, sign * inset), (*d, sign * end), (*c, sign * end)], low if a[1] + b[1] < 2 * knee + 0.1 else paint, "satin", normal=np.cross(np.subtract((*b, 0), (*a, 0)), np.subtract((*c, sign * end), (*a, sign * inset))) * (1 if np.dot(np.cross(np.subtract((*b, 0), (*a, 0)), np.subtract((*c, sign * end), (*a, sign * inset))), (a[0] + b[0], a[1] + b[1] - floor - roof, 0)) > 0 else -1))
        pts = np.array([(*q, sign * end) for q in small])
        middle = np.array([[0, (floor + roof) / 2, sign * end]])
        both = np.concatenate([middle, pts, middle + (pts - middle) * [0.8, 0.8, 1]])
        level = np.interp(both[:, 1], [floor, knee, shoulder, roof], [0, WALL_BANDS[1], WALL_BANDS[2], WALL_BANDS[3]])
        s.add(both, (0, 0, sign), wall_uv(both[:, 0], level), paint, [t for i in range(8) for t in ((0, i + 9, (i + 1) % 8 + 9), (i + 1, (i + 1) % 8 + 1, (i + 1) % 8 + 9), (i + 1, (i + 1) % 8 + 9, i + 9))])
    # Cover strips over the main joints give the hull its ribs.
    if lod < 2:
        wide, proud = 0.11, 0.035
        line = [np.array(q) for q in loop]
        for z in np.arange(-7.5, 7.6, 2.5 if lod == 0 else 5.0):
            for a, b in zip(line, line[1:]):
                t = unit(b - a)
                nn = np.array([t[1], -t[0]])
                nn = nn if nn @ ((a + b) / 2 - [0, (floor + roof) / 2]) > 0 else -nn
                a2, b2 = a + nn * proud - t * 0.01, b + nn * proud + t * 0.01
                s.patch([(*a2, z - wide / 2), (*b2, z - wide / 2), (*b2, z + wide / 2), (*a2, z + wide / 2)], "trim" if paint == "grey" else "red-low", "satin", normal=(*nn, 0))
                if lod == 0:
                    for q in (-1, 1):
                        s.patch([(*a, z + q * wide / 2), (*b, z + q * wide / 2), (*b2, z + q * wide / 2), (*a2, z + q * wide / 2)], "trim" if paint == "grey" else "red-low", "satin", normal=(0, 0, q))


def chassis(s, floor, lod):
    for x in (-3.0, 3.0):
        s.box((x, floor - 0.22, 0), (0.28, 0.44, 19.2), "graphite", "matte", 0.015 if lod == 0 else 0)
        if lod == 0:
            s.box((x, floor - 0.43, 0), (0.42, 0.035, 19.2), "graphite", "matte")
    if lod == 2:
        return
    for z in np.linspace(-8.8, 8.8, 7 if lod == 0 else 4):
        s.box((0, floor - 0.17, z), (5.8, 0.3, 0.2), "graphite", "matte")
    for x, r_, c in ((-1.3, 0.11, "zinc"), (-0.95, 0.07, "zinc"), (1.5, 0.16, "white")):
        s.tube([(x, floor - 0.46, -9.9), (x, floor - 0.46, 9.9)], r_, c, "zinc" if c == "zinc" else "satin", (8, 5)[lod])
    s.box((0.5, floor - 0.42, 0), (0.5, 0.06, 19.8), "zinc", "zinc")


def module(lod):
    """A module with one storey, the same four times; turned round it looks different."""
    s = Shape("module")
    y = 6.5
    windows = [(1, z, y, 0.45, 0.45) for z in (-8.1, -5.6, -3.1, 4.4, 6.9)] + [(-1, z, y, 0.45, 0.45) for z in (-6.9, -1.9, 0.6, 3.1)]
    body(s, FLOOR, ROOF, "grey", "grey-low", windows, lod)
    chassis(s, FLOOR, lod)
    w = WIDE / 2
    if lod < 2:
        # Air: intake box on the windward side, outlet grille, junction box, conduit, lamps, a hatch.
        s.box((w + 0.16, 6.75, 0.65), (0.36, 1.1, 1.5), "trim", "satin", 0.03, cell="louvre")
        s.patch([(-w - 0.015, 6.3, -4.95), (-w - 0.015, 6.3, -3.95), (-w - 0.015, 7.1, -3.95), (-w - 0.015, 7.1, -4.95)], "trim", cell=("louvre", 0, 1, 0, 1), normal=(-1, 0, 0))
        s.box((-w - 0.09, 6.35, 5.6), (0.2, 0.8, 0.6), "trim", "satin", 0.02)
        s.box((-w - 0.03, 6.42, 8.0), (0.08, 1.9, 0.95), "grey", "satin", 0.02, cell="door")
        s.box((-w - 0.09, 6.4, 7.66), (0.05, 0.22, 0.05), "dark", "satin")
    if lod == 0:
        s.tube([(-w - 0.05, 6.75, 5.6), (-w - 0.05, 7.6, 5.6), (-4.3, 8.5, 5.6)], 0.03, "zinc", "zinc", 6)
        s.tube([(-w - 0.05, 5.95, 5.6), (-w - 0.05, 5.2, 5.6), (-3.5, 4.02, 5.6)], 0.03, "zinc", "zinc", 6)
        for sd, z in ((1, 8.6), (-1, -8.6), (1, 2.6)):
            s.box((sd * (w + 0.09), 7.45, z), (0.18, 0.12, 0.26), "dark", "satin", 0.015)
            s.box((sd * (w + 0.11), 7.38, z), (0.13, 0.02, 0.2), "lamp", "white")
        for z in (-8.95, 8.95):  # gutters of the taper: lifting eyes
            for sd in (-1, 1):
                s.box((sd * 4.0, 8.56, z), (0.12, 0.16, 0.3), "graphite", "matte", 0.015)
    return s


LARGE = (2.9, 1.05)


def module_middle(lod):
    """Two storeys, muted red; the common room with the large window is upstairs on the lee side."""
    s = Shape("module-middle")
    w = WIDE / 2
    windows = [(1, z, 6.5, 0.45, 0.45) for z in (-7.9, -5.4, 4.4, 6.9)] + [(1, z, 9.9, 0.45, 0.45) for z in (-6.9, -4.4, -1.9, 1.9, 4.4, 6.9)]
    windows += [(-1, z, 6.5, 0.45, 0.45) for z in (-6.9, -4.4, 0.6, 5.6)] + [(-1, z, 9.9, 0.45, 0.45) for z in (-6.9, -4.4)]
    windows += [(-1, 2.5, 9.75, *LARGE, "trim", "glass", 0.3)]
    body(s, FLOOR, ROOF_MIDDLE, "red", "red-low", windows, lod, 2)
    chassis(s, FLOOR, lod)
    if lod < 2:
        for z in np.linspace(2.5 - LARGE[0], 2.5 + LARGE[0], 5)[1:-1]:
            s.box((-w - 0.0, 9.75, z), (0.12, 2 * LARGE[1], 0.09), "dark", "satin")
        s.box((-w + 0.02, 9.2, 2.5), (0.07, 0.06, 2 * LARGE[0]), "dark", "satin")
        s.box((w + 0.16, 10.1, 8.0), (0.36, 1.1, 1.2), "trim", "satin", 0.03, cell="louvre")
        s.box((-w - 0.09, 6.35, -1.9), (0.2, 0.9, 0.7), "trim", "satin", 0.02)
        # A belt between the storeys.
        for sd in (-1, 1):
            s.box((sd * (w + 0.015), 8.2, 0), (0.07, 0.14, 18.7), "red-low", "satin")
    if lod == 0:
        for sd, z, y in ((1, -8.6, 7.6), (-1, 8.6, 7.6), (1, 1.6, 7.45)):
            s.box((sd * (w + 0.09), y, z), (0.18, 0.12, 0.26), "dark", "satin", 0.015)
            s.box((sd * (w + 0.11), y - 0.07, z), (0.13, 0.02, 0.2), "lamp", "white")
    return s


def snow_on(s, at, half, high, seed, lod=0, sink=0.004, power=2.4):
    """Snow that lies on a thing: a low mound with an irregular outline. Sizes in metres."""
    n, rows = (18, (0.0, 0.45, 0.8, 1.0)) if lod == 0 else (12, (0.0, 0.6, 0.92, 1.0)) if sink > 0.01 else (9, (0.0, 1.0))
    rng = np.random.default_rng(seed)
    t = 2 * np.pi * np.arange(n) / n
    out = 1 + 0.14 * np.sin(2 * t + rng.uniform(0, 6)) + 0.1 * np.sin(3 * t + rng.uniform(0, 6)) + 0.07 * rng.uniform(-1, 1, n)
    corner = 1 / np.maximum(np.abs(np.cos(t)), np.abs(np.sin(t))) ** 0.55  # fills a rectangle better than an oval
    v, nn = [], []
    for k, r_ in enumerate(rows[1:]):
        q = r_ * out * corner * 0.86
        y = high * (1 - r_**power) * (1 + 0.25 * rng.uniform(-1, 1, n)) - sink * (r_ == 1)
        v.append(np.column_stack([q * np.cos(t) * half[0], y, q * np.sin(t) * half[1]]))
        lean = power / 1.2 * high * r_ ** (power - 1)
        nn.append(np.column_stack([np.cos(t) * lean / half[0], np.ones(n), np.sin(t) * lean / half[1]]))
    v, nn = np.concatenate([[[0, high, 0]], *v]), np.concatenate([[[0, 1, 0]], *nn])
    f_ = [(0, 1 + k, 1 + (k + 1) % n) for k in range(n)]
    for a in range(len(rows) - 2):
        for k in range(n):
            p, q = 1 + a * n + k, 1 + a * n + (k + 1) % n
            f_ += [(p, q, q + n), (p, q + n, p + n)]
    uv = region("frost", np.clip(0.5 + v[:, 0] / half[0] / 2.6, 0, 1), np.clip(0.5 + v[:, 2] / half[1] / 2.6, 0, 1)).reshape(-1, 2)
    s.add(v + np.asarray(at, float), nn, uv, "snow", f_)


def drift_on(s, at, long, wide, high, seed, lod=0, under="membrane", fine=True):
    """Snow that the wind left behind a thing on a roof: steep in the east, a thin tail to the west."""
    n, rows = (9, (0.0, 0.55, 1.0)) if lod else (22, (0.0, 0.3, 0.6, 0.84, 1.0)) if fine else (16, (0.0, 0.36, 0.72, 1.0))
    rng = np.random.default_rng(seed)
    t = 2 * np.pi * np.arange(n) / n
    c, q = np.cos(t), np.sin(t)
    out = 1 + sum(h * np.sin(k * t + rng.uniform(0, 6)) for k, h in ((2, 0.09), (3, 0.08), (5, 0.06)))
    reach = np.where(c > 0, 0.2 * long * c, long * c) * out
    side = wide * np.sign(q) * np.abs(q) ** 0.7 * out * np.where(c < 0, 1 + 0.35 * c, 1)
    v = [np.array([[0, high, 0]])]
    for r_ in rows[1:]:
        fall = np.where(c > 0, 1 - r_**2, (1 - r_) ** 1.7 * (1 + 1.1 * r_))
        v.append(np.column_stack([reach * r_, high * fall * (1 + 0.05 * np.sin(2 * t + 5 * r_ + seed)) + (0.002 if r_ == 1 else 0), side * r_]))
    v = np.concatenate(v)
    f_ = [(0, 1 + k, 1 + (k + 1) % n) for k in range(n)]
    for a in range(len(rows) - 2):
        for k in range(n):
            p, w = 1 + a * n + k, 1 + a * n + (k + 1) % n
            f_ += [(p, w, w + n), (p, w + n, p + n)]
    f_ = np.array(f_)
    cross = np.cross(v[f_[:, 1]] - v[f_[:, 0]], v[f_[:, 2]] - v[f_[:, 0]])
    cross *= np.where(cross[:, 1] < 0, -1, 1)[:, None]
    nn = np.zeros_like(v)
    for k in range(3):
        np.add.at(nn, f_[:, k], cross)
    nn = unit(nn)
    nn[-n:] = unit(nn[-n:] + [0, 3, 0])
    snow, below = (to_linear(np.array(PAINT[k]) / 255) for k in ("snow", under))
    share = np.ones(len(v))
    share[-n:] = 0.45  # the edge is thin, so the roof shows through
    colour = snow * share[:, None] + below * (1 - share[:, None])
    uv = region("frost", np.clip(0.5 + v[:, 0] / long / 2.6, 0, 1), np.clip(0.5 + v[:, 2] / wide / 2.6, 0, 1)).reshape(-1, 2)
    s.add(v + np.asarray(at, float), nn, uv, colour, f_)


def rounded(points, bend, n=5):
    """Corners as parabolas, as `rounded` in src/lib/travel/path.ts does it: the signal runs in the cable."""
    p = np.asarray(points, float)
    out = [p[0]]
    for a, b, c in zip(p, p[1:], p[2:]):
        la, lc = np.linalg.norm(a - b), np.linalg.norm(c - b)
        u, w = b + (a - b) * min(bend, la / 2) / la, b + (c - b) * min(bend, lc / 2) / lc
        for k in range(n + 1):
            t = k / n
            out.append(u * (1 - t) ** 2 + 2 * b * t * (1 - t) + w * t**2)
    return np.array([*out, p[-1]])


def leg(lod):
    """One hydraulic leg on its ski. Origin below the leg on the snow; the station lies towards −x."""
    s = Shape("leg")
    sides = (20, 10, 6)[lod]
    s.lathe([(0.25, 1.62), (0.25, 4.5)], (0, 0, 0), "graphite", "satin", sides)
    s.lathe([(0.165, 0.3), (0.165, 1.7)], (0, 0, 0), "steel", "steel", sides)
    if lod < 2:
        for y, h, r_ in ((1.6, 0.14, 0.33), (3.5, 0.12, 0.34)):
            s.lathe([(0.2, y - h / 2), (r_ - 0.02, y - h / 2), (r_, y - h / 2 + 0.02), (r_, y + h / 2 - 0.02), (r_ - 0.02, y + h / 2), (0.2, y + h / 2)], (0, 0, 0), "graphite", "satin", sides)
        # Bracket to the chassis, knee braces along the line, foot with its joint.
        s.box((-0.42, 3.76, 0), (0.75, 0.42, 0.7), "graphite", "matte", 0.02)
        for q in (-1, 1):
            s.tube([(0, 2.5, q * 0.2), (-0.55, 3.72, q * 1.75)], 0.06, "graphite", "matte", (10, 6)[lod])
        s.lathe([(0.0, 0.46), (0.2, 0.44), (0.27, 0.34), (0.3, 0.2), (0.42, 0.14), (0.42, 0.06)], (0, 0, 0), "graphite", "satin", sides)
        s.box((0, 0.1, 0), (0.62, 0.08, 1.5), "graphite", "matte", 0.02)
    if lod == 0:
        for k in range(8):
            t = 2 * np.pi * k / 8
            s.lathe([(0.0, 1.715), (0.026, 1.71), (0.026, 1.66)], (0.285 * np.cos(t), 0, 0.285 * np.sin(t)), "zinc", "zinc", 6)
        for q in (-0.06, 0.06):  # hydraulic lines
            s.tube([(-0.27, 1.78, q), (-0.33, 1.9, q), (-0.31, 2.6, q), (-0.31, 3.5, q), (-0.6, 3.95, q)], 0.016, "cable", "rubber", 6)
        s.box((-0.31, 2.4, 0), (0.1, 0.34, 0.26), "trim", "satin", 0.015)
        for q in (-0.55, 0.55):
            s.tube([(0, 0.36, q * 0.35), (0, 0.15, q)], 0.035, "graphite", "matte", 6)
    # The ski: flat steel box with ends that turn up.
    half, wide, thick = 3.0, 0.6, 0.35
    steps = np.array([-1, -0.9, -0.78, 0.78, 0.9, 1.0]) if lod < 2 else np.array([-1, -0.8, 0.8, 1.0])
    rise = 0.32 * np.clip((np.abs(steps) - 0.76) / 0.24, 0, 1) ** 1.6
    low, top = -0.36 + rise, -0.36 + np.maximum(thick - 0.5 * rise, 0.07) + rise * 0.35
    for a in range(len(steps) - 1):
        z0, z1 = steps[a] * half, steps[a + 1] * half
        s.patch([(-wide, top[a], z0), (wide, top[a], z0), (wide, top[a + 1], z1), (-wide, top[a + 1], z1)], "snow" if lod == 2 and 0 < a < len(steps) - 2 else "graphite", "matte", (1, 4 if lod == 0 and a == len(steps) // 2 - 1 else 1), normal=(0, 1, 0))
        for q in (-1, 1):
            s.patch([(q * wide, low[a], z0), (q * wide, low[a + 1], z1), (q * wide, top[a + 1], z1), (q * wide, top[a], z0)], "graphite", "matte", normal=(q, 0, 0))
    for a, q in ((0, -1), (-1, 1)):
        s.patch([(-wide, low[a], q * half), (wide, low[a], q * half), (wide, top[a], q * half), (-wide, top[a], q * half)], "graphite", "matte", normal=(0, 0, q))
    if lod == 0:
        for q in (-0.5, 0.5):
            s.box((q, 0.03, 0), (0.06, 0.1, 4.4), "graphite", "matte")
        for z in (-2.15, 2.15):
            s.box((0, 0.03, z), (1.06, 0.1, 0.06), "graphite", "matte")
    if lod < 2:
        snow_on(s, (0.03, 0.0, -1.5), (1.02, 1.62), 0.15, 3, lod, 0.12, 5)
        snow_on(s, (-0.03, 0.0, 1.55), (1.0, 1.6), 0.15, 4, lod, 0.12, 5)
    return s


def link(lod):
    """Closed passage between two modules: insulated bellows between two frames."""
    s = Shape("link")
    y, hw, hh = 6.05, 1.25, 1.45
    if lod == 2:
        s.box((0, y, 0), (2 * hw, 2 * hh, 4.0), "trim", "matte")
        return s
    outline = rounded_rect(hw, hh, 0.22, 2 if lod == 0 else 0)
    k = len(outline)
    folds = 11 if lod == 0 else 5
    zs = np.linspace(-1.8, 1.8, 2 * folds + 1)
    rings, normals = [], []
    for i, z in enumerate(zs):
        inward = 0.07 if i % 2 else 0.0
        away = unit(outline / [hw, hh] * np.abs(outline / [hw, hh]) ** 3)
        rings.append(np.column_stack([outline - away * inward, np.full(k, z)]) + [0, y, 0])
        normals.append(np.column_stack([away, np.zeros(k)]))
    v, n = np.concatenate(rings), np.concatenate(normals)
    f = grid(len(zs), k, True)
    # Folds need hard edges to read as folds: every strip gets its own direction.
    for i in range(len(zs) - 1):
        part = f[(f.min(1) >= i * k) & (f.max(1) < (i + 2) * k)]
        tilt = np.array([0, 0, -0.45 if i % 2 == 0 else 0.45])
        s.add(v[i * k : (i + 2) * k], n[i * k : (i + 2) * k] + tilt, spot("rubber"), "trim", part - i * k)
    for q in (-1, 1):
        for a, b, c, d in ((hw + 0.14, 0.28, 0, hh + 0.02), (hw + 0.14, 0.28, 0, -hh - 0.02)):
            s.box((0, y + d, q * 1.93), (2 * a, b, 0.26), "graphite", "satin", 0.02)
        for x in (-1, 1):
            s.box((x * (hw + 0.02), y, q * 1.93), (0.28, 2 * hh, 0.26), "graphite", "satin", 0.02)
    for x in (-0.9, 0.9):
        s.box((x, 4.42, 0), (0.16, 0.24, 4.6), "graphite", "matte")
    if lod == 0:
        s.tube([(1.5, 4.5, -2.2), (1.5, 4.38, 0), (1.5, 4.5, 2.2)], 0.05, "cable", "rubber", 8)
        s.tube([(1.62, 4.56, -2.2), (1.62, 4.46, 0), (1.62, 4.56, 2.2)], 0.03, "cable", "rubber", 6)
        s.tube([(-1.5, 4.5, -2.2), (-1.5, 4.5, 2.2)], 0.11, "zinc", "zinc", 10)
    return s


def flight(s, top, foot, wide, across, lod):
    """A straight flight of stairs from its upper edge to its lower one, with stringers and railings."""
    top, foot, across = np.asarray(top, float), np.asarray(foot, float), np.asarray(across, float)
    n = max(3, round((top[1] - foot[1]) / 0.2))
    way = (foot - top) * [1, 0, 1]
    ahead = unit(way)
    frame = np.array([ahead, (0, 1, 0), np.cross(ahead, (0, 1, 0))])
    if lod < 2:
        for k in range(1, n):
            p = top + (foot - top) * k / n
            s.box(p, (0.27, 0.035, wide), "zinc", "zinc", frame=frame, cell="grating" if lod == 0 else None)
    else:
        s.patch([top - across * wide / 2, top + across * wide / 2, foot + across * wide / 2, foot - across * wide / 2], "steel", "matte", normal=(0, 1, 0))
    for q in (-1, 1):
        side = across * q * wide / 2
        s.beam(top + side - [0, 0.05, 0], foot + side - [0, 0.05, 0], 0.05, 0.24, "zinc", "zinc")
        up = np.array([0, 1.0, 0])
        a, b = top + side, foot + side
        posts = (5, 3, 2)[lod]
        for k in range(posts):
            p = a + (b - a) * (0.02 + 0.96 * k / (posts - 1))
            s.tube([p, p + up * 1.05], 0.021, "zinc", "zinc", (6, 4, 3)[lod], caps=False)
        for level in (1.05, 0.55)[: 2 if lod < 2 else 1]:
            s.tube([a + up * level, b + up * level], 0.021, "zinc", "zinc", (6, 4, 3)[lod])


def door(s, at, out, lod, paint="graphite"):
    """A door with its frame and a round light; `at` is the middle of its foot on the wall."""
    at, out = np.asarray(at, float), np.asarray(out, float)
    side = np.cross((0, 1, 0), out)
    frame = np.array([side, (0, 1, 0), out])
    s.box(at + [0, 1.06, 0] + out * 0.02, (1.26, 2.3, 0.14), "trim", "satin", 0.02, frame)
    s.box(at + [0, 1.04, 0] + out * 0.07, (1.0, 2.1, 0.1), paint, "satin", 0.015, frame, "door")
    if lod < 2:
        s.lathe([(0.0, 0.0), (0.17, 0.0), (0.17, 0.02), (0.2, 0.02), (0.21, -0.02)], at + [0, 1.55, 0] + out * 0.125, "glass", "glass", (18, 8)[lod], axis=out)
        s.box(at + [0, 1.02, 0] + side * 0.36 + out * 0.16, (0.05, 0.24, 0.05), "steel", "steel", 0.01, frame)
        s.box(at + [0, 2.42, 0] + out * 0.4, (1.7, 0.06, 0.95), "trim", "satin", 0.015, frame)
        snow_on(s, at + [0, 2.43, 0] + out * 0.4, (0.78, 0.4) if abs(out[2]) > 0.5 else (0.4, 0.78), 0.07, 5, lod)
        s.box(at + [0, 2.3, 0] + out * 0.12, (0.3, 0.1, 0.16), "lamp", "white", 0.01, frame)


def stairs_end(lod):
    """Door, landing and stairs at an end of the line. Origin below the end wall; outwards is −z."""
    s = Shape("stairs-end")
    out = np.array([0, 0, -1.0])
    sill, deep = 4.62, 1.7
    door(s, (0, sill, 0), out, lod, "red")
    x0, x1 = -1.1, 1.5
    s.box(((x0 + x1) / 2, sill - 0.06, -deep / 2 - 0.05), (x1 - x0, 0.05, deep), "zinc", "zinc", cell="grating" if lod < 2 else None)
    if lod < 2:
        s.patch([(x0, sill - 0.034, -0.05), (x1, sill - 0.034, -0.05), (x1, sill - 0.034, -deep - 0.05), (x0, sill - 0.034, -deep - 0.05)], "zinc", cell=("grating", 0, 1, 0, 1), cuts=(2, 1), normal=(0, 1, 0))
    for x in (x0 + 0.1, x1 - 0.1):
        s.beam((x, sill - 0.17, 0), (x, sill - 0.17, -deep), 0.09, 0.16, "zinc", "zinc")
        if lod < 2:
            s.beam((x, sill - 0.2, -deep + 0.1), (x, 3.95, 0.5), 0.07, 0.07, "zinc", "zinc")
    s.box(((x0 + x1) / 2, sill - 0.13, -deep), (x1 - x0, 0.16, 0.06), "zinc", "zinc")
    flight(s, (0.95, sill - 0.04, -deep - 0.05), (0.95, 0.02, -7.45), 1.1, (1, 0, 0), lod)
    s.box((0.95, 0.02, -7.7), (1.4, 0.08, 0.7), "zinc", "zinc", cell="grating" if lod == 0 else None)
    if lod < 2:
        bars = (0.55,) if lod == 0 else ()
        s.rail([(x0, sill - 0.04, -0.1), (x0, sill - 0.04, -deep), (0.4, sill - 0.04, -deep)], post=1.2, bars=bars, sides=(6, 4)[lod], kick=lod == 0)
        s.rail([(x1, sill - 0.04, -0.1), (x1, sill - 0.04, -deep)], post=1.2, bars=bars, sides=(6, 4)[lod], kick=lod == 0)
    return s


def stairs_middle(lod):
    """Main entrance at the windward side of the middle module; the flight runs south along the wall."""
    s = Shape("stairs-middle")
    w = WIDE / 2
    sill = 5.28
    door(s, (w, sill, 0), (1, 0, 0), lod, "graphite")
    z0, z1, deep = -1.3, 1.3, 1.75
    s.box((w + deep / 2, sill - 0.06, 0), (deep, 0.05, z1 - z0), "zinc", "zinc", cell="grating" if lod < 2 else None)
    if lod < 2:
        s.patch([(w, sill - 0.034, z0), (w + deep, sill - 0.034, z0), (w + deep, sill - 0.034, z1), (w, sill - 0.034, z1)], "zinc", cell=("grating", 0, 1, 0, 1), cuts=(1, 2), normal=(0, 1, 0))
    for z in (z0 + 0.1, z1 - 0.1):
        s.beam((w - 0.2, sill - 0.17, z), (w + deep, sill - 0.17, z), 0.09, 0.16, "zinc", "zinc")
        s.beam((w + deep - 0.08, sill - 0.2, z), (w + deep - 0.08, -0.4, z), 0.1, 0.1, "zinc", "zinc")
        if lod < 2:
            s.beam((w + deep - 0.1, 2.2, z), (w - 1.5, 3.8, z), 0.06, 0.06, "zinc", "zinc")
    flight(s, (w + 1.1, sill - 0.04, z1), (w + 1.1, 0.0, 7.6), 1.15, (1, 0, 0), lod)
    s.box((w + 1.1, 0.02, 7.85), (1.45, 0.08, 0.7), "zinc", "zinc", cell="grating" if lod == 0 else None)
    if lod < 2:
        bars = (0.55,) if lod == 0 else ()
        s.rail([(w + 0.1, sill - 0.04, z0), (w + deep, sill - 0.04, z0), (w + deep, sill - 0.04, z1)], post=1.3, bars=bars, sides=(6, 4)[lod], kick=lod == 0)
    return s


def unit_box(s, at, size, lod, paint="grey"):
    """An air handling unit on the roof: housing on two runners, louvres, lid with snow."""
    at, size = np.asarray(at, float), np.asarray(size, float)
    s.box(at + [0, 0.16 + size[1] / 2, 0], size, paint, "satin", 0.03 if lod == 0 else 0)
    if lod < 2:
        for q in (-1, 1):
            s.box(at + [0, 0.08, q * size[2] * 0.36], (size[0] * 1.06, 0.16, 0.1), "graphite", "matte")
            x = q * (size[0] / 2 + 0.006)
            y0, y1, z = 0.16 + size[1] * 0.22, 0.16 + size[1] * 0.82, size[2] * 0.36
            s.patch([at + [x, y0, -z], at + [x, y0, z], at + [x, y1, z], at + [x, y1, -z]], "trim", cell=("louvre", 0, 1, 0, 1), normal=(q, 0, 0))
        snow_on(s, at + [-0.04, 0.16 + size[1], 0], (size[0] * 0.44, size[2] * 0.45), 0.08, int(size[2] * 10), lod)


def stack(s, at, high, r_, lod):
    """An exhaust pipe with a collar and a rain cap."""
    sides = (16, 8, 5)[lod]
    s.lathe([(r_ * 1.9, 0.0), (r_ * 1.6, 0.16), (r_ * 1.05, 0.2), (r_, high), (r_ * 0.8, high)], at, "steel", "steel", sides)
    if lod < 2:
        s.lathe([(r_ * 1.7, high + 0.17), (r_ * 1.7, high + 0.19), (0.0, high + 0.36)], at, "steel", "steel", sides)
        for k in range(3):
            t = 2.1 * k
            p = np.asarray(at) + [r_ * np.cos(t), 0, r_ * np.sin(t)]
            s.tube([p + [0, high - 0.06, 0], p + [0, high + 0.2, 0]], 0.012, "steel", "steel", 4, caps=False)


def whip(s, at, high, lod, r_=0.018):
    at = np.asarray(at, float)
    s.lathe([(0.07, 0), (0.07, 0.04), (0.035, 0.06), (0.035, 0.3), (r_, 0.34)], at, "zinc", "zinc", (8, 5, 3)[lod])
    s.tube([at + [0, 0.3, 0], at + [0, high, 0]], [r_, r_ * 0.4], "white", "satin", (6, 4, 3)[lod])


def ladder(s, foot, top, out, lod, cage=False):
    foot, top, out = (np.asarray(q, float) for q in (foot, top, out))
    side = unit(np.cross(top - foot, out)) * 0.22
    for q in (-1, 1):
        s.tube([foot + q * side, top + q * side], 0.02, "zinc", "zinc", (6, 4, 3)[lod])
    if lod < 2:
        n = round(np.linalg.norm(top - foot) / (0.3 if lod == 0 else 0.6))
        for k in range(1, n):
            p = foot + (top - foot) * k / n
            s.tube([p - side, p + side], 0.012, "zinc", "zinc", 4, caps=False)


def roof_north(s, lod):
    """Roof of the northern module, seen from 2 to 6 m: flat terminals on their frame, cable tray, walkway."""
    full = lod == 0
    a, y = MODULES[0], ROOF
    bars = (0.55,) if full else ()
    sides = (6, 4, 3)[lod]
    # Walkway along the middle.
    s.patch([(-0.35, y + 0.09, a - 8.6), (0.45, y + 0.09, a - 8.6), (0.45, y + 0.09, a + 4.0), (-0.35, y + 0.09, a + 4.0)], "zinc", cell=("grating", 0, 1, 0, 1), cuts=(1, 8 if full else 1), normal=(0, 1, 0))
    if lod < 2:
        for x in (-0.35, 0.45):
            s.box((x, y + 0.065, a - 2.3), (0.04, 0.07, 12.6), "zinc", "zinc")
        for k in range(9 if full else 0):
            s.box((0.05, y + 0.015, a - 8.4 + 1.5 * k), (0.95, 0.03, 0.12), "rubber", "rubber")
        s.rail([(0.45, y + 0.09, a - 8.6), (-0.35, y + 0.09, a - 8.6), (-0.35, y + 0.09, a - 7.6)], bars=bars, sides=sides)
        s.rail([(0.45, y + 0.09, a - 8.6), (0.45, y + 0.09, a + 4.0)], post=2.1, bars=bars, sides=sides)
    # Frame of the two flat terminals: a beam on two trestles, which stand loose on slabs.
    z0, z1 = FLAT[0][2], FLAT[1][2]
    x, high = FLAT[0][0], FLAT[0][1] - 0.04
    beam, middle = high - 0.15, (z0 + z1) / 2
    for z, inwards in ((z0 - 0.45, 1), (z1 + 0.45, -1)):
        for q in (-1, 1):
            s.tube([(x + q * 0.4, y + 0.1, z), (x + q * 0.14, beam, z)], 0.026, "zinc", "zinc", (10, 5, 3)[lod])
            if lod < 2:
                s.box((x + q * 0.4, y + 0.052, z), (0.4, 0.065, 0.4), "concrete", "matte", 0.008 if full else 0)
            if full:
                s.box((x + q * 0.4, y + 0.01, z), (0.46, 0.02, 0.46), "rubber", "rubber")
                s.box((x + q * 0.4, y + 0.092, z), (0.17, 0.014, 0.17), "zinc", "zinc", 0.003)
                for m in (-0.055, 0.055):
                    s.lathe([(0.011, 0.0), (0.011, 0.012), (0.0, 0.014)], (x + q * 0.4 + q * 0.055, y + 0.099, z + m), "steel", "steel", 6)
        if lod < 2:
            s.beam((x - 0.29, y + 0.46, z), (x + 0.29, y + 0.46, z), 0.012, 0.045, "zinc")
            s.beam((x, y + 0.46, z), (x, beam - 0.03, z + inwards * 0.62), 0.03, 0.03, "zinc")
        if full:
            s.box((x, beam - 0.047, z), (0.34, 0.014, 0.12), "zinc", "zinc", 0.003)
    s.beam((x, beam, z0 - 0.75), (x, beam, z1 + 0.75), 0.08, 0.08, "zinc", "zinc", 0.008 if full else 0)
    if full:
        for z in (z0 - 0.75, z1 + 0.75):
            s.box((x, beam, z + (0.012 if z > middle else -0.012)), (0.078, 0.078, 0.024), "dark", "satin", 0.004)
    # Box of the power supply under the beam.
    if lod < 2:
        s.box((x, beam - 0.21, middle), (0.16, 0.3, 0.44), "white", "satin", 0.012 if full else 0)
    if full:
        s.box((x - 0.083, beam - 0.21, middle), (0.012, 0.262, 0.402), "white", "satin", 0.005)
        s.box((x - 0.094, beam - 0.21, middle + 0.165), (0.014, 0.07, 0.018), "dark", "satin", 0.003)
        for q in (-0.08, 0.08):
            s.tube([(x - 0.088, beam - 0.21 + q - 0.02, middle - 0.205), (x - 0.088, beam - 0.21 + q + 0.02, middle - 0.205)], 0.008, "steel", "steel", 6)
        for q in (-0.14, 0.14):
            s.box((x, beam - 0.02, middle + q), (0.1, 0.1, 0.035), "zinc", "zinc", 0.003)
        for q in (-0.13, -0.045, 0.045, 0.13):
            s.lathe([(0.0, 0.034), (0.013, 0.034), (0.017, 0.022), (0.017, 0.0)][::-1], (x, beam - 0.36, middle + q), "dark", "satin", 8, axis=(0, -1, 0))
        # Leads from the terminals along the beam into the box.
        for z, q in ((z0, 1), (z1, -1)):
            edge = middle - q * 0.22
            s.tube(rounded([(x - 0.052, beam + 0.01, z), (x - 0.052, beam + 0.01, edge - q * 0.1), (x - 0.052, beam - 0.12, edge - q * 0.1), (x - 0.052, beam - 0.12, edge + q * 0.01)], 0.05, 4), 0.008, "cable", "rubber", 6)
            for k in (0.12, 0.45, 0.75):
                s.box((x - 0.046, beam + 0.01, z + q * k), (0.03, 0.03, 0.016), "zinc", "zinc")
    # The cable to the network: down a pipe, then in a tray to the hood over the hole in the roof.
    level, turn, hood = y + 0.12, -0.6, ROOM[2]
    course = rounded([(x, beam - 0.04, z0), (x, level, z0), (turn, level, z0), (turn, level, hood), (turn, y, hood)], 0.35, (8, 3, 1)[lod])
    s.tube(course, 0.015, "cable", "rubber", (8, 4, 3)[lod])
    if lod < 2:
        s.tube([(x, beam - 0.03, z0), (x, level + 0.4, z0)], 0.025, "zinc", "zinc", (10, 5)[lod])
        wide, foot = 0.11, level - 0.015
        rails = [((x + 0.33, z0 - wide), (turn + wide, z0 - wide)), ((turn + wide, z0 - wide), (turn + wide, hood - 0.28)), ((x + 0.33, z0 + wide), (turn - 0.33, z0 + wide)), ((turn - 0.33, z0 + wide), (turn - wide, z0 + 0.33)), ((turn - wide, z0 + 0.33), (turn - wide, hood - 0.28))]
        for (xa, za), (xb, zb) in rails:
            s.beam((xa, foot, za), (xb, foot, zb), 0.012, 0.07, "zinc")
        for k in np.arange(x + 0.42, turn - 0.2, 0.24) if full else ():
            s.box((k, foot - 0.011, z0), (0.028, 0.016, 2 * wide), "zinc", "zinc")
        for k in np.arange(z0 + 0.1, hood - 0.3, 0.24) if full else ():
            s.box((turn, foot - 0.011, k), (2 * wide, 0.016, 0.028), "zinc", "zinc")
        for k in (x + 0.5, turn - 0.5):
            s.box((k, y + 0.035, z0), (0.1, 0.07, 0.36), "rubber", "rubber")
        for k in np.linspace(z0 + 0.5, hood - 0.55, 6):
            s.box((turn, y + 0.035, k), (0.36, 0.07, 0.1), "rubber", "rubber")
        # Hood: a curb on the roof, a cover that slopes to the west.
        s.box((turn, y + 0.012, hood + 0.02), (0.72, 0.024, 0.8), "zinc", "zinc")
        s.walls((turn, y + 0.2, hood + 0.025), (0.4, 0.34, 0.55), "white", cuts=4 if full else 1)
        for q in (-0.25, 0.3):  # gables
            s.add([(turn - 0.2, y + 0.37, hood + q), (turn + 0.2, y + 0.37, hood + q), (turn + 0.2, y + 0.46, hood + q)], (0, 0, np.sign(q)), spot("satin"), "white", [(0, 1, 2)])
        s.patch([(turn + 0.2, y + 0.37, hood - 0.25), (turn + 0.2, y + 0.37, hood + 0.3), (turn + 0.2, y + 0.46, hood + 0.3), (turn + 0.2, y + 0.46, hood - 0.25)], "white", "satin", normal=(1, 0, 0))
        s.beam((turn - 0.24, y + 0.365, hood + 0.025), (turn + 0.24, y + 0.485, hood + 0.025), 0.64, 0.018, "white", "satin", 0.005 if full else 0)
    if full:
        s.lathe([(0.034, 0.0), (0.034, 0.02), (0.024, 0.034), (0.018, 0.05)], (turn, level, hood - 0.25), "dark", "satin", 10, axis=(0, 0, -1))
        s.lathe([(0.024, 0.0), (0.024, 0.02), (0.012, 0.04)], (turn - 0.07, level - 0.01, hood - 0.25), "dark", "satin", 8, axis=(0, 0, -1))
        # Power for the box, over the roof and into the same tray.
        p = middle + 0.13
        s.tube(rounded([(x, beam - 0.38, p), (x + 0.02, y + 0.014, p), (turn - 0.32, y + 0.014, p - 0.12), (turn - 0.2, level + 0.06, p - 0.12), (turn - 0.07, level - 0.012, p + 0.05), (turn - 0.07, level - 0.012, hood - 0.26)], 0.13, 4), 0.011, "cable", "rubber", 6)
        for k, m in ((x + 0.35, 0.03), (x + 0.95, 0.08)):
            s.box((k, y + 0.016, p - m), (0.05, 0.034, 0.12), "rubber", "rubber", 0.006)
        # Edges of the roof, and a line to hook on to.
        for q in (-1, 1):
            s.box((q * 4.16, y + 0.03, a), (0.07, 0.06, 18.7), "trim", "satin")
            posts = np.arange(a - 8.1, a + 8.2, 3.24)
            for z in posts:
                s.lathe([(0.085, 0.0), (0.085, 0.012), (0.022, 0.016), (0.017, 0.4)], (q * 3.72, y, z), "zinc", "zinc", 7)
                s.lathe([(0.018, -0.018), (0.028, -0.008), (0.028, 0.012), (0.0, 0.02)], (q * 3.72, y + 0.41, z), "steel", "steel", 7)
            line = [(q * 3.72, y + 0.41 - 0.05 * (k % 4 in (1, 3)) - 0.07 * (k % 4 == 2), posts[0] + (posts[-1] - posts[0]) * k / 20) for k in range(21)]
            s.tube(line, 0.006, "steel", "steel", 4)
    # Hatch, vents, air handling unit, whip.
    if lod < 2:
        hatch = np.array([2.3, y, a - 3.0])
        s.walls(hatch + [0, 0.15, 0], (1.05, 0.3, 1.05), "white", cuts=4 if full else 1)
        s.box(hatch + [0, 0.335, 0], (1.16, 0.09, 1.16), "grey", "satin", 0.02 if full else 0)
        if full:
            s.box(hatch + [0, 0.012, 0], (1.3, 0.024, 1.3), "zinc", "zinc")
            s.tube(rounded([hatch + [-0.6, 0.31, -0.14], hatch + [-0.68, 0.31, -0.14], hatch + [-0.68, 0.31, 0.14], hatch + [-0.6, 0.31, 0.14]], 0.04, 3), 0.012, "steel", "steel", 6)
            for q in (-0.35, 0.35):
                s.box(hatch + [0.585, 0.3, q], (0.03, 0.1, 0.12), "steel", "steel")
            snow_on(s, hatch + [0.05, 0.38, 0], (0.5, 0.5), 0.05, 31, lod)
        for q, (px, pz, r_) in enumerate(((1.5, a + 0.2, 0.17), (2.7, a + 1.6, 0.17), (1.3, a - 7.4, 0.13))):
            s.lathe([(r_ * 1.7, 0.0), (r_ * 1.5, 0.05), (r_, 0.09), (r_, 0.42)], (px, y, pz), "zinc", "zinc", (16, 8)[lod])
            s.lathe([(r_ * 1.2, 0.36), (r_ * 1.75, 0.38), (r_ * 1.7, 0.45), (r_ * 0.9, 0.53), (0.0, 0.56)], (px, y, pz), "white", "satin", (16, 8)[lod])
    unit_box(s, (2.6, y, a + 5.5), (1.8, 1.0, 2.4), lod)
    whip(s, (3.6, y, a - 7.8), 2.6, lod)
    if full:
        s.box((3.6, y + 0.01, a - 7.8), (0.3, 0.02, 0.3), "zinc", "zinc")
        s.lathe([(0.0, 0.0), (0.06, 0.0), (0.075, 0.12), (0.075, 0.15), (0.0, 0.15)], (0.39, y + 1.06, a - 2.3), "dark", "satin", 12, axis=unit((-0.8, -0.6, 0)))
    if lod < 2:
        for px, pz, long, wide, deep, seed in ((1.75, a - 3.0, 1.1, 0.75, 0.15, 3), (1.6, a + 5.5, 2.0, 1.25, 0.2, 4), (1.35, a + 0.2, 0.75, 0.22, 0.07, 5), (-3.1, z0 - 0.42, 0.95, 0.27, 0.07, 6), (-3.12, z1 + 0.48, 0.9, 0.27, 0.07, 7), (1.15, a - 7.4, 0.6, 0.18, 0.06, 8), (-0.85, hood + 0.05, 1.5, 0.42, 0.15, 9), (-0.62, a - 8.3, 1.2, 0.34, 0.06, 10), (-1.1, a + 6.6, 2.2, 0.9, 0.08, 11), (3.5, a - 5.6, 1.3, 0.5, 0.06, 12)):
            drift_on(s, (px, y, pz), long, 1.15 * wide, 0.62 * deep, seed, lod)


def roof_gear(lod):
    """What stands on the five roofs, different on each. One part, because it never moves."""
    s = Shape("roof-gear")
    a, b, c, d, e = MODULES
    y, top = ROOF, ROOF_MIDDLE
    bars = (0.55,) if lod == 0 else ()
    sides = (6, 4, 3)[lod]
    roof_north(s, lod)
    # Second: power; two exhausts, large unit, tank vent.
    unit_box(s, (1.2, y, b + 3.8), (2.6, 1.35, 4.2), lod)
    for x in (-2.6, -1.6):
        stack(s, (x, y, b - 5.2), 2.1, 0.14, lod)
    stack(s, (2.6, y, b - 4.0), 0.9, 0.24, lod)
    if lod < 2:
        s.box((-2.1, y + 0.5, b - 4.2), (2.0, 1.0, 1.0), "trim", "satin", 0.03, cell="louvre")
    # Middle: railing around the roof, hatch, light mast, whips.
    s.rail([(-3.9, top, -8.9), (3.9, top, -8.9), (3.9, top, 8.9), (-3.9, top, 8.9), (-3.9, top, -8.9)], post=(1.8, 3.9, 9)[lod], bars=bars, sides=sides)
    s.box((-1.5, top + 0.35, -4.5), (1.3, 0.7, 1.3), "grey", "satin", 0.04)
    s.lathe([(0.0, 0.66), (0.42, 0.6), (0.8, 0.4), (1.0, 0.12), (1.0, 0.0)], (1.2, top, 4.6), "white", "satin", (20, 10, 6)[lod])
    s.tube([(2.9, top, -7.6), (2.9, top + 5.6, -7.6)], [0.07, 0.05], "zinc", "zinc", (8, 5, 3)[lod])
    s.tube([(2.9, top + 4.6, -8.5), (2.9, top + 4.6, -6.7)], 0.025, "zinc", "zinc", sides)
    for q in (-8.5, -6.7):
        whip(s, (2.9, top + 4.6, q), 2.1, lod)
    if lod < 2:
        s.lathe([(0.0, 0.22), (0.09, 0.18), (0.12, 0.08), (0.12, 0.0)], (2.9, top + 5.6, -7.6), "white", "satin", 10)
        s.box((2.75, top + 3.6, -7.6), (0.3, 0.24, 0.34), "dark", "satin", 0.02)
        ladder(s, (-5.12, 4.2, -8.75), (-5.12, top + 0.4, -8.75), (1, 0, 0), lod)
        for yy in (6.5, 8.6, 10.8):
            for q in (-0.22, 0.22):
                s.tube([(-5.12, yy, -8.75 + q), (-4.9, yy, -8.75 + q)], 0.015, "zinc", "zinc", 4)
    unit_box(s, (1.6, top, -1.2), (1.6, 0.8, 1.8), lod)
    # Fourth: laboratory; instruments on a deck with railing.
    s.box((0.3, y + 0.3, d + 4.6), (5.0, 0.08, 5.0), "zinc", "zinc", cell=None)
    if lod < 2:
        s.patch([(-2.2, y + 0.345, d + 2.1), (2.8, y + 0.345, d + 2.1), (2.8, y + 0.345, d + 7.1), (-2.2, y + 0.345, d + 7.1)], "zinc", cell=("grating", 0, 1, 0, 1), cuts=(4, 4), normal=(0, 1, 0))
        for x in (-2.0, 0.3, 2.6):
            for q in (2.3, 6.9):
                s.box((x, y + 0.14, d + q), (0.1, 0.28, 0.1), "zinc", "zinc")
        s.rail([(-2.2, y + 0.34, d + 2.1), (2.8, y + 0.34, d + 2.1), (2.8, y + 0.34, d + 7.1), (-2.2, y + 0.34, d + 7.1), (-2.2, y + 0.34, d + 2.1)], post=1.7, bars=bars, sides=sides)
        s.lathe([(0.1, 0.0), (0.1, 0.9), (0.22, 0.95), (0.22, 1.5), (0.17, 1.6), (0.0, 1.64)], (2.2, y + 0.34, d + 2.7), "white", "satin", (14, 8)[lod])
        s.lathe([(0.04, 0.0), (0.04, 1.1), (0.16, 1.12), (0.16, 1.2), (0.0, 1.32)], (-1.4, y + 0.34, d + 2.8), "white", "satin", (12, 8)[lod])
        s.tube([(1.2, y + 0.3, d + 6.6), (1.2, y + 3.1, d + 6.6), (1.2, y + 3.3, d + 6.4), (1.2, y + 3.3, d + 6.1)], 0.05, "steel", "steel", (8, 5)[lod])
    unit_box(s, (-0.6, y, d - 5.0), (2.2, 1.0, 2.6), lod)
    # South: living quarters; two small units, vents.
    unit_box(s, (1.8, y, e - 4.6), (1.8, 1.0, 2.4), lod)
    unit_box(s, (-2.0, y, e + 2.6), (1.6, 0.8, 1.6), lod)
    for z in (-1.6, 1.2, 6.4):
        stack(s, (2.9, y, e + z), 0.5, 0.11, lod)
    whip(s, (-3.6, y, e + 8.0), 3.2, lod)
    if lod < 2:
        # Snow in the lee of what stands there.
        rng = np.random.default_rng(8)
        for m, x, z, wide in ((b, 0.0, 3.8, 1.9), (b, -3.0, -4.2, 0.6), (b, 2.3, -4.0, 0.35), (0, 0.9, -1.2, 0.9), (0, -2.1, -4.5, 0.6), (0, 0.3, 4.6, 0.7), (d, -2.2, 4.6, 1.8), (d, -1.6, -5.0, 1.2), (e, 1.0, -4.6, 1.1), (e, -2.7, 2.6, 0.7), (e, 2.75, 1.2, 0.2), (e, 2.75, 6.4, 0.2)):
            drift_on(s, (x, top if m == 0 else y, m + z), min(1.5 * wide + 0.5, x + 4.0), wide, 0.04 + 0.05 * wide, int(rng.integers(1000)), lod, "grey" if m == 0 else "membrane", False)
    return s


# ── The antennas ───────────────────────────────────────────────────────────────
DOME_R = 3.91 / 2
DOME_MIDDLE = 4.31 - DOME_R


def dish_tower(lod):
    """Steel stand of the domed antenna with platform, ladder, cabinet and the foot of the dome."""
    s = Shape("dish-tower")
    x, z = TOWER
    p, half = PLATFORM, 2.35
    sides = (8, 5, 3)[lod]
    foot = 1.75
    corners = [(i, j) for i in (-1, 1) for j in (-1, 1)]
    for i, j in corners:
        s.beam((x + i * foot, -0.35, z + j * foot), (x + i * 1.45, p - 0.2, z + j * 1.45), 0.16, 0.16, "zinc", "zinc", 0.012 if lod == 0 else 0)
        if lod < 2:
            s.box((x + i * foot, 0.03, z + j * foot), (0.6, 0.06, 0.6), "zinc", "zinc")
    for (a, b) in ((0, 1), (1, 3), (3, 2), (2, 0)):
        (i, j), (k, m) = corners[a], corners[b]
        lo = lambda q: 1.45 + (foot - 1.45) * (p - 0.2 - q) / (p + 0.15)  # noqa: E731
        s.tube([(x + i * lo(0.35), 0.35, z + j * lo(0.35)), (x + k * lo(2.6), 2.6, z + m * lo(2.6))], 0.035, "zinc", "zinc", sides)
        s.tube([(x + k * lo(0.35), 0.35, z + m * lo(0.35)), (x + i * lo(2.6), 2.6, z + j * lo(2.6))], 0.035, "zinc", "zinc", sides)
    for q in (-1.45, 0, 1.45):
        s.box((x + q, p - 0.16, z), (0.12, 0.22, 2 * half), "zinc", "zinc")
    for q in (-half, half):
        s.box((x, p - 0.13, z + q), (2 * half, 0.2, 0.08), "zinc", "zinc")
        s.box((x + q, p - 0.13, z), (0.08, 0.2, 2 * half), "zinc", "zinc")
    s.box((x, p - 0.03, z), (2 * half, 0.045, 2 * half), "zinc", "zinc")
    if lod < 2:
        s.patch([(x - half, p - 0.005, z - half), (x + half, p - 0.005, z - half), (x + half, p - 0.005, z + half), (x - half, p - 0.005, z + half)], "zinc", cell=("grating", 0, 1, 0, 1), cuts=(6, 6), normal=(0, 1, 0))
        bars = (0.55,) if lod == 0 else ()
        g = 0.55  # gap for the ladder
        s.rail([(x - g - 0.6, p, z + half), (x - half, p, z + half), (x - half, p, z - half), (x + half, p, z - half), (x + half, p, z + half), (x - g + 0.5, p, z + half)], post=1.2, bars=bars, sides=(6, 4)[lod], kick=lod == 0)
        ladder(s, (x - g - 0.05, -0.2, z + half + 0.12), (x - g - 0.05, p + 1.1, z + half + 0.12), (0, 0, 1), lod)
        s.box((x + 1.1, p - 0.75, z - 0.5), (0.5, 0.9, 1.1), "grey", "satin", 0.03)
        s.box((x + 1.36, p - 0.75, z - 0.5), (0.03, 0.8, 0.95), "trim", "satin", 0.01, cell="louvre")
        # Tray for the cables under the platform, down one leg.
        s.box((x - 0.72, p - 0.3, z + 0.72), (0.2, 0.05, 2.1), "zinc", "zinc", frame=np.array([unit((1, 0, 1)), (0, 1, 0), unit((-1, 0, 1))]))
    # Foot of the dome: flange with bolts, floor.
    base = p + 0.0
    s.lathe([(0.0, 0.15), (1.5, 0.15), (1.62, 0.15), (1.62, 0.11), (1.5, 0.11), (1.46, 0.0)], (x, base, z), "shell", "white", (40, 16, 8)[lod])
    if lod == 0:
        for k in range(24):
            t = 2 * np.pi * k / 24
            s.lathe([(0.0, 0.19), (0.022, 0.185), (0.022, 0.15)], (x + 1.575 * np.cos(t), base, z + 1.575 * np.sin(t)), "steel", "steel", 6)
    return s


def dome(lod):
    """The white cover. Origin in the middle of its foot; it comes off upwards."""
    s = Shape("dome")
    n = (17, 9, 7)[lod]
    t = np.linspace(np.radians(-39), np.pi / 2, n)
    outside = [(1.62, 0.0), (1.62, 0.05), (1.53, 0.07), *[(DOME_R * np.cos(q), DOME_MIDDLE + DOME_R * np.sin(q)) for q in t]]
    outside[-1] = (0.0, 4.31)
    s.lathe(outside, (0, 0, 0), "shell", "white", (64, 28, 16)[lod], sharp=(30, 30, 60)[lod], cell="shell")
    if lod < 2:
        inner = DOME_R - 0.03
        inside = [(1.5, 0.0), *[(inner * np.cos(q), DOME_MIDDLE + inner * np.sin(q)) for q in t]]
        inside[-1] = (0.0, 4.28)
        s.lathe(inside, (0, 0, 0), "shell", "white", (40, 20)[lod], sharp=30, inside=True)
        s.lathe([(1.5, 0.0), (1.62, 0.0)], (0, 0, 0), "shell", "white", (40, 20)[lod], inside=True)
        s.lathe([(0.1, 0.0), (0.1, 0.05), (0.0, 0.07)], (0, 4.31, 0), "trim", "satin", 10)
    return s


def dish_azimuth(lod):
    """Pedestal bearing and fork. Origin in the middle of the foot of the dome; at rest the dish looks to +x."""
    s = Shape("dish-azimuth")
    h = AXES - DOME_FOOT
    sides = (32, 14, 7)[lod]
    s.lathe([(0.52, 0.0), (0.52, 0.1), (0.44, 0.13), (0.3, 0.16), (0.3, 0.62), (0.42, 0.66), (0.46, 0.7), (0.46, 0.86), (0.4, 0.9), (0.0, 0.9)], (0, 0, 0), "trim", "satin", sides)
    s.box((-0.12, 0.98, 0), (0.62, 0.16, 1.24), "white", "satin", 0.025 if lod == 0 else 0)
    for q in (-1, 1):
        z = q * 0.56
        s.prism([(-0.4, 1.02), (0.16, 1.02), (0.13, h + 0.1), (0.05, h + 0.19), (-0.08, h + 0.19), (-0.15, h + 0.1)], 2, z - 0.05, z + 0.05, "white", "satin")
        if lod < 2:
            s.lathe([(0.0, 0.1), (0.1, 0.1), (0.13, 0.07), (0.13, 0.0)], (0, h, z + q * 0.05), "steel", "steel", (18, 10)[lod], axis=(0, 0, q))
    if lod < 2:
        s.box((-0.36, 1.3, 0.0), (0.2, 0.5, 0.9), "trim", "satin", 0.02)
        s.lathe([(0.0, 0.3), (0.085, 0.3), (0.085, 0.0)], (-0.1, 1.06, 0.28), "dark", "satin", (14, 8)[lod])  # drive
        s.box((-0.42, 1.62, 0.2), (0.22, 0.12, 0.3), "graphite", "satin", 0.015)
    if lod == 0:
        for k in range(12):
            t = 2 * np.pi * k / 12
            s.lathe([(0.0, 0.135), (0.02, 0.13), (0.02, 0.1)], (0.485 * np.cos(t), 0, 0.485 * np.sin(t)), "steel", "steel", 6)
        s.tube([(-0.2, 0.1, 0.32), (-0.35, 0.5, 0.4), (-0.4, 1.0, 0.36), (-0.36, 1.5, 0.48), (-0.12, h - 0.15, 0.46)], 0.017, "cable", "rubber", 8)
        s.tube([(-0.2, 0.1, 0.28), (-0.38, 0.5, 0.34), (-0.44, 1.0, 0.3), (-0.4, 1.5, 0.45), (-0.16, h - 0.15, 0.44)], 0.012, "cable", "rubber", 6)
    return s


def dish_elevation(lod):
    """Reflector, hub, feed, electronics and counterweight, around the axis of elevation; looks to +x."""
    s = Shape("dish-elevation")
    x0, f_, r_ = DISH_VERTEX, DISH_FOCUS, 1.2
    sides = (72, 28, 14)[lod]
    n = (12, 6, 3)[lod]
    rr = np.linspace(0.07, r_, n)
    front = [(q, x0 + q * q / (4 * f_)) for q in rr]
    back = [(q, x0 + q * q / (4 * f_) - 0.022) for q in rr]
    s.lathe(front, (0, 0, 0), "dish", "satin", sides, axis=(1, 0, 0), sharp=60, inside=True)
    if lod == 0:  # joints of the twelve panels
        for k in range(12):
            t = 2 * np.pi * k / 12
            d, side = np.array([0, np.cos(t), np.sin(t)]), np.array([0, -np.sin(t), np.cos(t)]) * 0.0035
            q = np.linspace(0.13, r_ - 0.01, 8)
            for a, b in zip(q, q[1:]):
                pa, pb = (d * v + [x0 + v * v / (4 * f_) + 0.004, 0, 0] for v in (a, b))
                s.patch([pa - side, pb - side, pb + side, pa + side], "seam", "satin", normal=(1, 0, 0))
    s.lathe([*back, (r_ + 0.012, front[-1][1] - 0.03), (r_ + 0.018, front[-1][1] - 0.01), (r_ + 0.012, front[-1][1] + 0.004), (r_, front[-1][1])], (0, 0, 0), "white", "satin", sides, axis=(1, 0, 0), sharp=60)
    # Hub, ribs on the back, stub axles.
    s.lathe([(0.0, -0.16), (0.34, -0.16), (0.36, -0.14), (0.36, x0 + 0.01), (0.07, x0 + 0.0)], (0, 0, 0), "trim", "satin", (28, 14, 7)[lod], axis=(1, 0, 0))
    s.tube([(0, 0, -0.52), (0, 0, 0.52)], 0.07, "steel", "steel", (14, 8, 5)[lod])
    if lod < 2:
        for k in range(8):
            t = 2 * np.pi * (k + 0.5) / 8
            d = np.array([0, np.cos(t), np.sin(t)])
            q = [0.34, 0.62, 0.9, 1.12]
            edge = np.array([1.0, 0, 0])
            side = np.cross(edge, d) * 0.012
            for a, b in zip(q, q[1:]):
                xa, xb = (x0 + v * v / (4 * f_) - 0.02 for v in (a, b))
                da, db = (0.12 * (1.2 - v) / 0.86 + 0.015 for v in (a, b))
                for w in (-1, 1):
                    s.patch([d * a + edge * xa + w * side, d * b + edge * xb + w * side, d * b + edge * (xb - db) + w * side, d * a + edge * (xa - da) + w * side], "trim", "satin", normal=w * side)
                s.patch([d * a + edge * (xa - da) - side, d * b + edge * (xb - db) - side, d * b + edge * (xb - db) + side, d * a + edge * (xa - da) + side], "trim", "satin", normal=-edge)
        # Arms to the counterweight, electronics.
        for q in (-1, 1):
            s.beam((-0.1, 0, q * 0.3), (-0.66, 0, q * 0.3), 0.06, 0.14, "trim", "satin")
        s.box((-0.7, 0, 0), (0.14, 0.34, 0.74), "graphite", "satin", 0.02)
        s.box((-0.34, 0.02, 0.0), (0.34, 0.3, 0.4), "white", "satin", 0.02)
        s.box((-0.34, 0.19, 0.0), (0.3, 0.05, 0.36), "graphite", "matte", 0.0, cell="louvre")
    # Feed horn and the small mirror on its struts.
    tip = x0 + 0.8
    s.lathe([(0.07, x0), (0.07, x0 + 0.22), (0.045, x0 + 0.26), (0.045, x0 + 0.3), (0.1, x0 + 0.44), (0.085, x0 + 0.44), (0.03, x0 + 0.34)], (0, 0, 0), "steel", "steel", (20, 10, 5)[lod], axis=(1, 0, 0))
    s.lathe([(0.0, tip - 0.035), (0.07, tip - 0.02), (0.145, tip + 0.02), (0.15, tip + 0.035), (0.0, tip + 0.06)], (0, 0, 0), "white", "satin", (24, 12, 6)[lod], axis=(1, 0, 0))
    if lod < 2:
        for k in range(4):
            t = np.pi / 2 * k + np.pi / 4
            d = np.array([0, np.cos(t), np.sin(t)])
            s.tube([d * 0.86 + [x0 + 0.86**2 / (4 * f_), 0, 0], d * 0.13 + [tip + 0.03, 0, 0]], 0.013, "trim", "satin", (6, 4)[lod])
    return s


def flat_terminal(lod):
    """Flat antenna for low satellites. Origin in the middle of its upper face, which looks up."""
    s = Shape("flat-terminal")
    a, b, thick = 0.609 / 2, 0.396 / 2, 0.04
    o = rounded_rect(a, b, 0.03, 4 if lod == 0 else (1 if lod == 1 else 0))
    k = len(o)

    def ring(inset, y):
        q = o * [(a - inset) / a, (b - inset) / b]
        return np.column_stack([q[:, 0], np.full(k, y), -q[:, 1]])

    away = unit(np.column_stack([o[:, 0] / a * 1.0, np.zeros(k), -o[:, 1] / b])) if lod else unit(np.column_stack([np.sign(o[:, 0]) * np.abs(o[:, 0] / a) ** 6, np.zeros(k), -np.sign(o[:, 1]) * np.abs(o[:, 1] / b) ** 6]))
    up = np.array([0, 1.0, 0])
    s.add(np.concatenate([ring(0.004, 0.0)]), up, spot("white"), "white", [(0, i, i + 1) for i in range(1, k - 1)])
    rows = [(0.004, 0.0, up), (0.0, -0.004, away), (0.0, -thick + 0.012, away), (0.012, -thick, -up)]
    v = np.concatenate([ring(i, y) for i, y, _ in rows])
    n = np.concatenate([np.broadcast_to(q, (k, 3)) for *_, q in rows])
    s.add(v, n, spot("white"), "white", grid(4, k, True))
    s.add(ring(0.012, -thick), -up, spot("satin"), "trim", [(0, i, i + 1) for i in range(1, k - 1)])
    if lod < 2:
        s.box((0, -thick - 0.012, 0), (0.3, 0.026, 0.2), "trim", "satin", 0.004)
        for q in np.linspace(-0.12, 0.12, 7 if lod == 0 else 3):
            s.box((q, -thick - 0.03, 0), (0.006, 0.02, 0.18), "trim", "satin")
        if lod == 0:  # joint between cover and tray
            turn = np.vstack([ring(-0.0006, -0.0125), ring(-0.0006, -0.0165)])
            s.add(turn, np.vstack([away, away]), spot("satin"), "trim", grid(2, k, True))
        for q in (-0.2, 0.2):
            s.box((0, -thick - 0.03, q * 0.7), (0.36, 0.03, 0.035), "zinc", "zinc", 0.004)
            s.lathe([(0.0, 0.012), (0.011, 0.012), (0.011, 0.0)], (0.16, -thick - 0.06, q * 0.7), "steel", "steel", 6, axis=(0, -1, 0))
    s.tube([(0, -thick - 0.02, 0), (0, -0.2, 0)], 0.024, "zinc", "zinc", (12, 6, 4)[lod])
    if lod == 0:
        s.box((0, -0.143, 0), (0.15, 0.014, 0.15), "zinc", "zinc", 0.003)
        s.lathe([(0.034, 0.0), (0.034, 0.03), (0.0, 0.03)], (0, -0.137, 0), "zinc", "zinc", 12)
        for q in (-0.055, 0.055):
            for m in (-0.055, 0.055):
                s.lathe([(0.009, 0.0), (0.009, 0.009), (0.0, 0.011)], (q, -0.136, m), "steel", "steel", 6)
        s.box((-0.17, -thick - 0.016, 0.05), (0.05, 0.024, 0.03), "dark", "satin", 0.004)
        s.tube(rounded([(-0.19, -thick - 0.016, 0.05), (-0.25, -thick - 0.02, 0.045), (-0.235, -0.15, 0.02), (-0.12, -0.2, 0.0), (-0.052, -0.18, 0.0)], 0.05, 3), 0.008, "cable", "rubber", 8)
        s.box((-0.05, -0.18, 0.0), (0.03, 0.034, 0.05), "dark", "satin", 0.004)
    return s


def trestle(lod):
    """A support of the cable: two pairs of timber legs with a board between them. The line runs along x."""
    s = Shape("trestle")
    for q in (-1, 1):
        s.beam((q * 0.02, 1.2, q * 0.1), (q * 0.05, -0.35, q * 0.42), 0.07, 0.045, "wood", "matte", up=(1, 0, 0), cell="wood" if lod < 2 else None)
    if lod < 2:
        s.beam((0, 0.5, -0.36), (0, 0.5, 0.36), 0.03, 0.1, "wood", "matte", cell="wood")
        s.beam((0, 1.1, -0.2), (0, 1.1, 0.2), 0.05, 0.07, "wood", "matte", cell="wood")
        s.box((0, 1.17, 0), (0.1, 0.05, 0.12), "zinc", "zinc", 0.008)
    return s


def flag(lod):
    """Bamboo pole with a plain piece of cloth; the wind comes from +x."""
    s = Shape("flag")
    s.tube([(0, -0.4, 0), (0.012, 0.9, 0.006), (0.004, 2.0, 0.012)], [0.014, 0.012, 0.007], "bamboo", "matte", (6, 4, 3)[lod])
    n = (7, 4, 2)[lod]
    u, v = np.meshgrid(np.linspace(0, 1, n), np.linspace(0, 1, (3, 2, 2)[lod]), indexing="ij")
    p = np.stack([-0.42 * u * (1 - 0.06 * u), 1.96 - 0.28 * v - 0.07 * u * u - 0.03 * u * v, 0.012 + 0.035 * u * np.sin(6.5 * u + 0.8 * v)], -1)
    du, dv = np.gradient(p, axis=0), np.gradient(p, axis=1)
    nn = unit(np.cross(du, dv))
    for side in (1, -1):
        s.add((p + side * nn * 0.001).reshape(-1, 3), (side * nn).reshape(-1, 3), region("cloth", u, v).reshape(-1, 2), "flag", grid(*u.shape))
    return s


def antenna_cable(points, lod, name="antenna-cable"):
    """The cable between the dish and the station, hanging a little from support to support."""
    s = Shape(name)
    p = np.asarray(points, float)
    out = [p[0]]
    for a, b in zip(p, p[1:]):
        long = np.linalg.norm((b - a)[[0, 2]])
        n = max(1, round(long / (0.8, 2.4, 6)[lod])) if abs(a[1] - b[1]) < 1.0 and long > 2 else 1
        for k in range(1, n + 1):
            t = k / n
            out.append(a + (b - a) * t - np.array([0, 0.012 * long * 4 * t * (1 - t) * (long > 3), 0]))
    s.tube(out, 0.022, "cable", "rubber", (8, 5, 3)[lod])
    if lod == 0:
        s.tube(np.array(out) + [0.03, -0.034, 0.03], 0.014, "cable", "rubber", 6)
    return s


def instrument_mast(lod):
    """Weather mast of 10 m on the windward side, guyed, with booms at three heights."""
    s = Shape("mast")
    x, z = MAST
    sides = (6, 4, 3)[lod]
    r_ = 0.16
    legs = [np.array([x + r_ * np.cos(t), 0, z + r_ * np.sin(t)]) for t in np.radians([90, 210, 330])]
    up = np.array([0, 1.0, 0])
    for p in legs:
        s.tube([p - up * 0.4, p + up * 10], 0.02, "zinc", "zinc", sides)
    if lod < 2:
        n = 24 if lod == 0 else 8
        for k in range(n):
            for a, b in ((0, 1), (1, 2), (2, 0)):
                if k % 2:
                    a, b = b, a
                s.tube([legs[a] + up * 10 * k / n, legs[b] + up * 10 * (k + 1) / n], 0.008, "zinc", "zinc", 3, caps=False)
    for t in np.radians([30, 150, 270]):
        d = np.array([np.cos(t), 0, np.sin(t)])
        for level, far in ((5.0, 4.2), (9.4, 6.2)):
            s.tube([np.array([x, level, z]) + d * r_, np.array([x, -0.1, z]) + d * far], 0.006 if lod == 0 else 0.009, "steel", "steel", 3, caps=False)
    for level in (2.2, 5.6, 9.9):
        s.tube([(x, level, z - 1.3), (x, level, z + 1.3)], 0.018, "zinc", "zinc", sides)
        if lod == 2:
            continue
        # Cups on one side, a shield for the thermometer on the other.
        c = np.array([x, level + 0.22, z - 1.28])
        s.tube([c - up * 0.22, c], 0.012, "dark", "satin", 5)
        for k in range(3):
            t = 2.1 * k + level
            d = np.array([np.cos(t), 0, np.sin(t)])
            s.tube([c, c + d * 0.13], 0.005, "dark", "satin", 3)
            s.lathe([(0.0, -0.035), (0.028, -0.02), (0.035, 0.0)], c + d * 0.15, "dark", "satin", (8, 5)[lod], axis=np.cross(d, up))
        for k in range(5 if lod == 0 else 2):
            s.lathe([(0.0, 0.0), (0.075, -0.012), (0.06, 0.004)], (x, level - 0.06 - 0.035 * k * (1 if lod == 0 else 2), z + 1.2), "white", "white", (12, 6)[lod])
    if lod < 2:
        s.tube([(x, 9.9, z), (x, 10.6, z)], 0.012, "zinc", "zinc", 5)
        s.box((x - 0.18, 10.6, z), (0.5, 0.02, 0.02), "dark", "satin")
        s.box((x - 0.36, 10.6, z), (0.16, 0.16, 0.008), "dark", "satin")
        s.box((x, 1.25, z + 0.3), (0.5, 0.6, 0.26), "white", "satin", 0.02)
        m = np.array([(1, 0, 0), (0, np.cos(0.9), np.sin(0.9)), (0, -np.sin(0.9), np.cos(0.9))])
        s.box((x, 2.0, z - 0.42), (0.95, 0.03, 0.62), "glass", "glass", 0, m)
        s.box((x, 1.985, z - 0.4), (0.99, 0.03, 0.66), "zinc", "zinc", 0, m)
    return s


def wire_antenna(lod):
    """Two thin poles with a wire between them, for short wave."""
    s = Shape("wire-antenna")
    a, b = np.array([40.0, 0, 66.0]), np.array([43.0, 0, 112.0])
    for p in (a, b):
        s.tube([p - [0, 0.4, 0], p + [0, 10, 0]], [0.06, 0.035], "zinc", "zinc", (8, 5, 3)[lod])
        for t in np.radians([60, 180, 300]):
            s.tube([p + [0, 7.4, 0], p + [4 * np.cos(t), -0.1, 4 * np.sin(t)]], 0.007, "steel", "steel", 3, caps=False)
    n = (14, 8, 4)[lod]
    t = np.linspace(0, 1, n + 1)[:, None]
    wire = a + (b - a) * t + [0, 9.9, 0] - np.array([0, 1, 0]) * 4 * 1.3 * t * (1 - t)
    s.tube(wire, 0.008, "cable", "rubber", 3, caps=False)
    m = wire[len(wire) // 2]
    s.tube([m, m * [1, 0, 1] + [-1.5, 0.2, 0]], 0.007, "cable", "rubber", 3, caps=False)
    if lod < 2:
        s.lathe([(0.0, 0.06), (0.05, 0.05), (0.05, -0.1)], m, "white", "white", 8)
    return s


# ── Things on the snow ─────────────────────────────────────────────────────────
def container(s, at, lod, paint, size=(6.058, 2.591, 2.438), doors=True):
    """A steel box of 20 feet, long along x; `at` is the middle of its underside."""
    at, (a, h, b) = np.asarray(at, float), size
    m = at + [0, h / 2, 0]
    for q in (-1, 1):
        s.patch([m + [-a / 2 + 0.1, -h / 2 + 0.14, q * (b / 2 - 0.02)], m + [a / 2 - 0.1, -h / 2 + 0.14, q * (b / 2 - 0.02)], m + [a / 2 - 0.1, h / 2 - 0.1, q * (b / 2 - 0.02)], m + [-a / 2 + 0.1, h / 2 - 0.1, q * (b / 2 - 0.02)]], paint, cell=("corrugated", 0, 1, 0, 1), cuts=((4, 2, 1)[lod], 1), normal=(0, 0, q))
        s.patch([m + [q * (a / 2 - 0.02), -h / 2 + 0.14, -b / 2 + 0.1], m + [q * (a / 2 - 0.02), -h / 2 + 0.14, b / 2 - 0.1], m + [q * (a / 2 - 0.02), h / 2 - 0.1, b / 2 - 0.1], m + [q * (a / 2 - 0.02), h / 2 - 0.1, -b / 2 + 0.1]], paint, cell=("corrugated", 0, 0.5, 0, 1), normal=(q, 0, 0))
    s.patch([m + [-a / 2, h / 2 - 0.02, -b / 2], m + [a / 2, h / 2 - 0.02, -b / 2], m + [a / 2, h / 2 - 0.02, b / 2], m + [-a / 2, h / 2 - 0.02, b / 2]], paint, "matte", cuts=((4, 2, 1)[lod], 1), normal=(0, 1, 0))
    if lod == 2:
        return
    e = 0.012 if lod == 0 else 0
    for i in (-1, 1):
        for j in (-1, 1):
            s.box(m + [i * (a / 2 - 0.06), 0, j * (b / 2 - 0.06)], (0.12, h, 0.12), paint, "satin", e)
            s.box(m + [0, i * (h / 2 - 0.06), j * (b / 2 - 0.05)], (a - 0.2, 0.12, 0.1), paint, "satin", e)
            s.box(m + [j * (a / 2 - 0.05), i * (h / 2 - 0.06), 0], (0.1, 0.12, b - 0.2), paint, "satin", e)
            for k in (-1, 1):
                s.box(m + [i * (a / 2 - 0.08), k * (h / 2 - 0.05), j * (b / 2 - 0.08)], (0.178, 0.118, 0.162), paint, "satin", e)
    if doors and lod == 0:
        for j in (-0.78, -0.32, 0.32, 0.78):
            s.tube([m + [a / 2 + 0.03, -h / 2 + 0.12, j], m + [a / 2 + 0.03, h / 2 - 0.12, j]], 0.018, "zinc", "zinc", 6)
            s.box(m + [a / 2 + 0.05, -0.1, j + 0.1], (0.03, 0.04, 0.26), "zinc", "zinc")
        s.box(m + [a / 2 + 0.0, 0, 0], (0.04, h - 0.3, 0.02), "dark", "matte")


def runners(s, half, wide, deck, lod):
    """Frame of a sledge along x: two skis that turn up in front (+x), stands, deck beams, drawbar."""
    steps = [-1, -0.94, 0.8, 0.9, 1.0] if lod < 2 else [-1, 0.82, 1.0]
    for q in (-1, 1):
        z = q * wide
        ys = [0.02 + 0.42 * max(0, (t - 0.78) / 0.22) ** 1.7 + 0.1 * (t < -0.97) for t in steps]
        for (t0, y0), (t1, y1) in zip(zip(steps, ys), zip(steps[1:], ys[1:])):
            for low, sign in ((0, 1), (-0.07, -1)):
                s.patch([(t0 * half, y0 + low, z - 0.2), (t1 * half, y1 + low, z - 0.2), (t1 * half, y1 + low, z + 0.2), (t0 * half, y0 + low, z + 0.2)], "graphite", "matte", normal=(-(y1 - y0), t1 * half - t0 * half, 0) if sign > 0 else ((y1 - y0), -(t1 - t0) * half, 0))
            for e in (-1, 1):
                s.patch([(t0 * half, y0 - 0.07, z + e * 0.2), (t1 * half, y1 - 0.07, z + e * 0.2), (t1 * half, y1, z + e * 0.2), (t0 * half, y0, z + e * 0.2)], "graphite", "matte", normal=(0, 0, e))
        for x in np.linspace(-0.72, 0.66, (4, 3, 2)[lod]) * half:
            s.box((x, deck / 2, z), (0.14, deck, 0.1), "oxide", "matte")
        s.box((0, deck - 0.08, z), (2 * half * 0.9, 0.16, 0.12), "oxide", "matte")
    if lod < 2:
        for x in np.linspace(-0.85, 0.85, 5 if lod == 0 else 3) * half:
            s.box((x, deck - 0.08, 0), (0.12, 0.14, 2 * wide), "oxide", "matte")
        for q in (-1, 1):
            s.beam((half * 0.82, 0.34, q * wide), (half + 1.5, 0.16, 0), 0.07, 0.07, "oxide", "matte")
        s.lathe([(0.05, -0.02), (0.11, -0.02), (0.11, 0.02), (0.05, 0.02)], (half + 1.56, 0.16, 0), "graphite", "matte", (12, 6)[lod])


def sledge_tank(lod):
    """Fuel sledge: a lying tank on runners. Along x, front towards the wind."""
    s = Shape("sledge-tank")
    runners(s, 3.3, 0.95, 0.72, lod)
    sides = (36, 16, 10)[lod]
    r_, half, y = 0.95, 2.75, 1.78
    profile = [(0.0, -half - 0.3), (0.42, -half - 0.26), (0.75, -half - 0.16), (0.9, -half - 0.05), (r_, -half + 0.1), (r_, half - 0.1), (0.9, half + 0.05), (0.75, half + 0.16), (0.42, half + 0.26), (0.0, half + 0.3)]
    s.lathe(profile if lod < 2 else [profile[0], profile[2], profile[4], profile[5], profile[7], profile[9]], (0, y, 0), "tank", "satin", sides, axis=(1, 0, 0))
    for x in (-1.9, 0, 1.9)[:: 1 if lod < 2 else 2]:
        s.box((x, 0.92, 0), (0.16, 0.42, 1.5), "oxide", "matte")
        if lod < 2:
            s.lathe([(r_ + 0.012, x - 0.045), (r_ + 0.012, x + 0.045)], (0, y, 0), "trim", "satin", sides, axis=(1, 0, 0))
    if lod < 2:
        s.lathe([(0.3, 0.0), (0.3, 0.16), (0.36, 0.17), (0.36, 0.21), (0.0, 0.24)], (0.5, y + r_ - 0.05, 0), "trim", "satin", (18, 10)[lod])
        s.box((-0.8, y + r_ + 0.03, 0), (1.5, 0.04, 0.4), "zinc", "zinc", cell="grating")
        s.lathe([(0.05, 0), (0.05, 0.3), (0.09, 0.32), (0.0, 0.36)], (-1.9, y + r_ - 0.02, 0), "zinc", "zinc", 8)
        ladder(s, (1.2, 0.6, r_ + 0.08), (1.2, y + r_ * 0.9, r_ * 0.52 + 0.1), (0, 0, 1), lod)
        s.box((-half - 0.1, 0.98, 0.62), (0.5, 0.42, 0.42), "graphite", "satin", 0.02)
        s.tube([(-half - 0.25, 1.2, 0.2), (-half - 0.35, 0.9, 0.0), (-half - 0.3, 0.75, -0.4)], 0.035, "cable", "rubber", (8, 5)[lod])
    return s


def sledge_container(lod):
    s = Shape("sledge-container")
    runners(s, 3.35, 1.0, 0.66, lod)
    container(s, (0, 0.66, 0), lod, "orange")
    if lod == 0:
        snow_on(s, (-0.5, 0.66 + 2.59, 0.25), (2.1, 0.75), 0.07, 9)
        snow_on(s, (2.2, 0.66 + 2.59, -0.5), (0.6, 0.4), 0.05, 12)
    return s


def sledge_drums(lod):
    """Drums of 200 litres and boxes under straps."""
    s = Shape("sledge-drums")
    runners(s, 2.2, 0.75, 0.42, lod)
    s.box((0, 0.44, 0), (4.1, 0.06, 1.9), "wood", "matte", cell="wood" if lod < 2 else None)
    sides = (18, 9, 6)[lod]
    k = 0
    for x in (-1.65, -1.02, -0.39):
        for z in (-0.6, 0.02, 0.64):
            k += 1
            colour = ("oxide", "tank", "oxide", "ochre", "oxide")[k % 5]
            p = [(0.0, 0.865), (0.265, 0.865), (0.285, 0.885), (0.292, 0.87), (0.286, 0.84), (0.286, 0.6), (0.297, 0.585), (0.286, 0.57), (0.286, 0.3), (0.297, 0.285), (0.286, 0.27), (0.286, 0.0)]
            s.lathe(p if lod == 0 else [(0.0, 0.88), (0.288, 0.88), (0.288, 0.0)], (x, 0.47, z), colour, "satin", sides)
    for x, z, w, h in ((0.62, -0.42, 0.9, 0.8), (0.62, 0.5, 0.9, 0.6), (1.5, 0.05, 0.7, 0.95)):
        s.box((x, 0.47 + h / 2, z), (0.82, h, w), "wood", "matte", 0.01 if lod == 0 else 0, cell="wood" if lod < 2 else None)
        if lod == 0:
            for q in (-0.25, 0.25):
                s.box((x + q, 0.47 + h / 2, z), (0.05, h + 0.012, w + 0.012), "dark", "matte")
    return s


def hut(lod):
    """A small laboratory away from the station: an insulated box on four legs with a platform."""
    s = Shape("hut")
    y = 1.9
    container(s, (0, y, 0), lod, "grey", doors=False)
    for i in (-1, 1):
        for j in (-1, 1):
            s.beam((i * 2.6, -0.4, j * 1.15), (i * 2.6, y, j * 1.15), 0.16, 0.16, "graphite", "matte")
    for j in (-1, 1):
        s.box((0, y - 0.1, j * 1.15), (6.1, 0.2, 0.12), "graphite", "matte")
    if lod < 2:
        s.tube([(-2.6, 0.2, 1.15), (2.6, y - 0.25, 1.15)], 0.02, "zinc", "zinc", (6, 4)[lod])
        s.tube([(2.6, 0.2, 1.15), (-2.6, y - 0.25, 1.15)], 0.02, "zinc", "zinc", (6, 4)[lod])
        s.box((-3.75, y + 0.0, 0), (1.5, 0.05, 2.4), "zinc", "zinc", cell="grating")
        door(s, (-3.02, y + 0.06, 0.3), (-1, 0, 0), lod, "red")
        s.rail([(-3.1, y, -1.2), (-4.5, y, -1.2), (-4.5, y, 0.1)], bars=(0.55,) if lod == 0 else (), sides=(6, 4)[lod])
        s.rail([(-3.1, y, 1.2), (-4.5, y, 1.2)], bars=(0.55,) if lod == 0 else (), sides=(6, 4)[lod])
        flight(s, (-4.5, y, 0.65), (-6.7, 0.0, 0.65), 0.9, (0, 0, 1), lod)
        s.rail([(-2.9, y + 2.6, -1.1), (2.9, y + 2.6, -1.1), (2.9, y + 2.6, 1.1), (-2.9, y + 2.6, 1.1)], post=1.9, high=0.9, bars=(0.45,) if lod == 0 else (), sides=(6, 4)[lod])
        s.lathe([(0.11, 0.0), (0.11, 1.2), (0.2, 1.25), (0.2, 1.5), (0.0, 1.62)], (1.9, y + 2.59, 0.4), "white", "satin", (14, 8)[lod])
        s.tube([(-1.0, y + 2.59, -0.5), (-1.0, y + 4.6, -0.5)], 0.03, "zinc", "zinc", (6, 4)[lod])
    for x in (-1.2, 1.3):
        s.box((x, y + 1.5, 1.22), (0.95, 0.62, 0.05), "trim", "satin", 0.015 if lod == 0 else 0)
        s.box((x, y + 1.5, 1.235), (0.8, 0.48, 0.04), "glass", "glass")
    return s


def vehicle(lod):
    """A tracked carrier: cab in front, flat bed, plough. Front towards +x; origin on the snow below its middle."""
    s = Shape("vehicle")
    e = 0.03 if lod == 0 else 0
    half, gauge, wide = 2.15, 1.0, 0.78
    # Tracks: a belt around the wheels, its outer side with cross bars.
    shape = [(-half + 0.1, 0.05), (half - 0.75, 0.05), (half - 0.2, 0.22), (half, 0.52), (half - 0.12, 0.76), (half - 0.45, 0.88), (-half + 0.35, 0.88), (-half + 0.02, 0.74), (-half - 0.1, 0.45), (-half - 0.04, 0.2)]
    o = np.array(shape)
    if lod == 0:
        o = np.asarray(__import__("travel").rounded([(*q, 0) for q in [*shape, shape[0]]], 0.2, 2))[:-1, :2]
    k = len(o)
    middle = np.array([0, 0.47])
    nxt, prv = np.roll(o, -1, 0), np.roll(o, 1, 0)
    n2 = unit(np.column_stack([(nxt - prv)[:, 1], -(nxt - prv)[:, 0]]))
    n2[np.einsum("ij,ij->i", n2, o - middle) < 0] *= -1
    run = np.concatenate([[0], np.cumsum(np.linalg.norm(nxt - o, axis=1))])
    for q in (-1, 1):
        z0, z1 = q * gauge - wide / 2, q * gauge + wide / 2
        for i in range(k):
            j = (i + 1) % k
            v = [(*o[i], z0), (*o[j], z0), (*o[j], z1), (*o[i], z1)]
            s.add(v, [(*n2[i], 0), (*n2[j], 0), (*n2[j], 0), (*n2[i], 0)], spot("rubber"), "rubber", [(0, 1, 2), (0, 2, 3)])
            inner = [(*(middle + (p - middle) * [0.965, 0.86]), z) for p in (o[i], o[j]) for z in (z0, z1)]
            s.add(inner, [(*-n2[i], 0)] * 2 + [(*-n2[j], 0)] * 2, spot("rubber"), "rubber", [(0, 1, 3), (0, 3, 2)])
            for z, w in ((z0, -1), (z1, 1)):
                a, b = (middle + (p - middle) * [0.965, 0.86] for p in (o[i], o[j]))
                s.add([(*o[i], z), (*o[j], z), (*b, z), (*a, z)], (0, 0, w), spot("rubber"), "rubber", [(0, 1, 2), (0, 2, 3)])
        if lod < 2:
            pitch = 0.16 if lod == 0 else 0.4
            for d in np.arange(0, run[-1], pitch):
                i = min(np.searchsorted(run, d, "right") - 1, k - 1)
                t = (d - run[i]) / max(run[i + 1] - run[i], 1e-6)
                p = o[i] + (o[(i + 1) % k] - o[i]) * t
                nn = unit(n2[i] * (1 - t) + n2[(i + 1) % k] * t)
                tt = np.array([nn[1], -nn[0]])
                s.box((*(p + nn * 0.02), q * gauge), (0.035, 0.05, wide + 0.02), "zinc" if lod == 0 else "graphite", "zinc", frame=np.array([(*tt, 0), (*nn, 0), np.cross((*tt, 0), (*nn, 0))]))
        wheel = (22, 10, 7)[lod]
        for x, r_ in ((-1.35, 0.32), (-0.62, 0.32), (0.11, 0.32), (0.84, 0.32), (half - 0.36, 0.27), (-half + 0.28, 0.27)):
            y = 0.06 + r_ if abs(x) < 1.4 else 0.55
            s.lathe([(0.0, 0.31), (0.08, 0.31), (0.1, 0.25), (r_ * 0.72, 0.22), (r_ * 0.78, 0.3), (r_, 0.31), (r_, -0.31)], (x, y, q * gauge), "ochre" if r_ < 0.3 else "graphite", "satin", wheel, axis=(0, 0, q))
    # Body: chassis, cab with sloping glass, bed with stakes.
    s.box((-0.1, 0.78, 0), (4.1, 0.42, 1.16), "graphite", "matte", e)
    s.box((-0.1, 1.02, 0), (4.15, 0.08, 2.75), "ochre", "satin", e)
    cab = [(0.28, 1.06), (2.02, 1.06), (2.1, 1.5), (1.62, 2.52), (0.42, 2.56), (0.28, 2.4)]
    s.prism(cab, 2, -1.0, 1.0, "ochre", "satin")
    s.prism([(0.2, 2.53), (1.72, 2.5), (1.6, 2.64), (0.34, 2.66)], 2, -1.04, 1.04, "white", "satin")
    slope = unit(np.array([1.62 - 2.1, 2.52 - 1.5]))
    off = np.array([slope[1], -slope[0]]) * 0.012
    a, b = np.array([2.1, 1.5]) + slope * 0.06 + off, np.array([2.1, 1.5]) + slope * 1.04 + off
    s.patch([(*a, -0.9), (*a, 0.9), (*b, 0.84), (*b, -0.84)], "glass", "glass", normal=(*off, 0))
    for q in (-1, 1):
        s.add([(0.52, 1.58, q * 1.012), (1.34, 1.58, q * 1.012), (1.92, 1.62, q * 1.012), (1.56, 2.4, q * 1.012), (1.3, 2.42, q * 1.012), (0.52, 2.42, q * 1.012)], (0, 0, q), spot("glass"), "glass", [(0, 1, 4), (0, 4, 5), (1, 2, 3), (1, 3, 4)])
        if lod < 2:
            s.box((1.31, 1.95, q * 1.012), (0.06, 1.0, 0.03), "ochre", "satin")
            s.box((0.62, 1.4, q * 1.02), (0.16, 0.035, 0.04), "dark", "satin")
            s.tube([(1.9, 1.6, q * 1.0), (2.05, 1.75, q * 1.2), (2.05, 2.0, q * 1.24)], 0.014, "dark", "satin", (6, 4)[lod])
            s.box((2.05, 2.02, q * 1.26), (0.06, 0.32, 0.18), "dark", "satin", 0.012)
            s.box((2.06, 1.28, q * 0.72), (0.1, 0.16, 0.26), "lamp", "white", 0.02)
            s.box((1.5, 2.72, q * 0.7), (0.12, 0.13, 0.2), "dark", "satin", 0.015)
            s.box((1.565, 2.72, q * 0.7), (0.01, 0.1, 0.16), "lamp", "white")
    s.patch([(0.27, 1.6, -0.7), (0.27, 1.6, 0.7), (0.27, 2.35, 0.7), (0.27, 2.35, -0.7)], "glass", "glass", normal=(-1, 0, 0))
    if lod < 2:
        s.lathe([(0.06, 0.0), (0.07, 0.02), (0.07, 0.12), (0.0, 0.16)], (0.9, 2.66, 0), "orange", "satin", 10)
        for q in (-1, 1):
            s.box((-1.0, 1.24, q * 1.34), (2.3, 0.36, 0.05), "ochre", "satin", 0.008)
        s.box((-2.14, 1.24, 0), (0.05, 0.36, 2.7), "ochre", "satin", 0.008)
        s.box((-0.55, 1.36, 0.45), (0.9, 0.55, 0.8), "dark", "satin", 0.03)
        s.box((-1.5, 1.3, -0.4), (0.8, 0.45, 1.2), "wood", "matte", 0.01, cell="wood")
        s.tube([(0.14, 1.06, -0.86), (0.14, 2.75, -0.86), (0.04, 2.86, -0.86)], 0.05, "steel", "steel", (10, 6)[lod])
        # Plough on its arms.
        for q in (-0.55, 0.55):
            s.beam((1.9, 0.7, q), (2.75, 0.45, q), 0.09, 0.12, "graphite", "matte")
    curve = [(2.78, 0.1), (2.72, 0.32), (2.72, 0.6), (2.8, 0.86)] if lod < 2 else [(2.76, 0.1), (2.76, 0.86)]
    for (x0, y0), (x1, y1) in zip(curve, curve[1:]):
        nn = np.array([y1 - y0, -(x1 - x0), 0])
        s.patch([(x0, y0, -1.5), (x0, y0, 1.5), (x1, y1, 1.5), (x1, y1, -1.5)], "ochre", "satin", normal=nn)
        s.patch([(x0 - 0.05, y0, -1.5), (x0 - 0.05, y0, 1.5), (x1 - 0.05, y1, 1.5), (x1 - 0.05, y1, -1.5)], "graphite", "matte", normal=-nn)
    return s


# ── People ─────────────────────────────────────────────────────────────────────
PEOPLE = {
    # name: place, turn (degrees about y; at 0 the figure looks to +x)
    "person-a": (12.4, -89.2, 152.0),
    "person-b": (19.6, 21.4, 38.0),
    "person-c": (18.2, 19.9, -18.0),
}


def person(pose, lod):
    """An adult in polar clothes: parka with hood, bib trousers, mittens, boots. Distance fields, one per
    garment, meshed and reduced. Looks to +x. Pose: how far the legs stride, how the arms hang."""
    from skimage.measure import marching_cubes

    step = 0.014
    axes = [np.arange(-0.5, 0.5, step), np.arange(-0.04, 1.95, step), np.arange(-0.5, 0.5, step)]
    P = np.stack(np.meshgrid(*axes, indexing="ij"), -1)

    def cone(a, b, ra, rb, squash=(1, 1, 1)):
        a, b, q = np.array(a, float), np.array(b, float), np.array(squash, float)
        ab, pa = (b - a) / q, (P - a) / q
        t = np.clip((pa @ ab) / (ab @ ab), 0, 1)
        return (np.linalg.norm(pa - t[..., None] * ab, axis=-1) - (ra + (rb - ra) * t)) * q.min()

    def ball(c, r_):
        r_ = np.array(r_, float)
        return (np.linalg.norm((P - np.array(c, float)) / r_, axis=-1) - 1) * r_.min()

    def blend(ds, k):
        out = ds[0]
        for d in ds[1:]:
            t = np.clip(0.5 + 0.5 * (d - out) / k, 0, 1)
            out = d * (1 - t) + out * t - k * t * (1 - t)
        return out

    stride, arms, lean = pose
    legs, boots = [], []
    for q in (-1, 1):
        ahead = q * stride
        hip = (0, 0.93, q * 0.1)
        ankle = np.array([ahead * 0.5, 0.13 + 0.05 * max(0, -ahead * 2), q * 0.115])
        knee = np.array([ahead * 0.27 + 0.035 + 0.06 * abs(stride), 0.52, q * 0.112])
        legs += [cone(hip, knee, 0.112, 0.088), cone(knee, ankle + [0, 0.08, 0], 0.088, 0.083)]
        tip = -0.35 * max(0, -ahead * 2)
        boots.append(blend([cone(ankle + [-0.03, -0.065, 0], ankle + [0.15, -0.075 + tip * 0.2, 0.012 * q], 0.062, 0.054), cone(ankle + [0, 0.0, 0], ankle + [0, 0.15, 0], 0.074, 0.083)], 0.03))
    boots = np.minimum(*boots)
    legs = blend([*legs, ball((0, 0.95, 0), (0.15, 0.14, 0.185))], 0.05)
    chest = np.array([lean, 1.36, 0])
    coat = blend([cone((0, 0.84, 0), (lean * 0.4, 1.08, 0), 0.205, 0.19, (0.8, 1, 1.0)), cone((lean * 0.4, 1.08, 0), chest, 0.19, 0.185, (0.82, 1, 1.0)), cone(chest + [0, 0.07, -0.13], chest + [0, 0.07, 0.13], 0.1, 0.1)], 0.06)
    coat = np.maximum(coat, 0.80 - P[..., 1])
    sleeves, hands = [], []
    for q, (forward, bend) in zip((-1, 1), arms):
        shoulder = chest + [0, 0.055, q * 0.205]
        a, b = np.radians(forward), np.radians(forward + bend)
        elbow = shoulder + np.array([np.sin(a) * 0.29, -np.cos(a) * 0.29, q * 0.06])
        wrist = elbow + np.array([np.sin(b) * 0.25, -np.cos(b) * 0.25, -q * 0.015])
        sleeves.append(blend([cone(shoulder, elbow, 0.088, 0.072), cone(elbow, wrist, 0.072, 0.06)], 0.03))
        far = wrist + (wrist - elbow) / 0.25 * 0.09
        hands.append(blend([cone(wrist, far, 0.052, 0.047, (1, 1, 1)), cone(wrist + [0.02, 0, 0], wrist + (far - wrist) * 0.6 + [0.05, 0, 0], 0.026, 0.02)], 0.02))
    coat = blend([coat, *sleeves], 0.035)
    folds = 0.0026 * np.sin(P[..., 1] * 52 + 3.0 * np.sin(P[..., 0] * 9 + P[..., 2] * 7)) * np.sin(P[..., 2] * 21 + 1.7)
    coat = coat + folds
    head = np.array([lean + 0.02, 1.665, 0])
    hood = blend([ball(head + [-0.02, 0.0, 0], (0.135, 0.148, 0.135)), cone(head + [-0.03, -0.16, 0], head + [-0.03, -0.04, 0], 0.125, 0.12)], 0.05)
    opening = ball(head + [0.12, -0.012, 0], (0.1, 0.1, 0.092))
    coat = blend([coat, np.maximum(hood, -opening)], 0.02)
    ring = np.linalg.norm(np.stack([(P[..., 1] - head[1] + 0.012) / 1.08, P[..., 2] - head[2]], -1), axis=-1) - 0.098
    fur = np.sqrt(ring**2 + (P[..., 0] - head[0] - 0.08) ** 2) - 0.02 + 0.004 * np.sin(P[..., 1] * 260) * np.sin(P[..., 2] * 240)
    face = ball(head + [0.022, -0.012, 0], (0.088, 0.105, 0.083))
    goggles = np.maximum(ball(head + [0.034, 0.016, 0], (0.088, 0.052, 0.087)), 0.045 - (P[..., 0] - head[0]))
    mask = np.maximum(ball(head + [0.028, -0.055, 0], (0.092, 0.075, 0.084)), P[..., 1] - head[1] + 0.025)
    layers = {
        "parka": coat,
        "trousers": np.where(P[..., 1] > 0.82, np.maximum(legs, coat + 0.012), legs),
        "black": np.minimum(goggles, boots),
        "parka-dark": mask,
        "mitten": np.minimum(*hands),
        "fur": fur,
        "skin": face,
    }
    total = (4200, 1500, 420)[lod]
    weight = {"parka": 1.0, "trousers": 0.75, "black": 1.1, "parka-dark": 1.3, "mitten": 1.2, "fur": 1.6, "skin": 1.0}
    found = {}
    from scipy.ndimage import map_coordinates

    for key, d in layers.items():
        v, t, _, _ = marching_cubes(d, 0.0, spacing=(step,) * 3)
        others = [o for k, o in layers.items() if k != key]
        inside = np.min([map_coordinates(o, (v / step).T, order=1, mode="nearest") for o in others], axis=0)
        t = t[(inside[t] > -0.012).any(1)]
        used, t = np.unique(t, return_inverse=True)
        t = t.reshape(-1, 3)
        v = v[used] + [a[0] for a in axes]
        a, b, c = (v[t[:, k]] for k in range(3))
        found[key] = (v, t, np.linalg.norm(np.cross(b - a, c - a), axis=1).sum() / 2 * weight[key])
    whole = sum(q[2] for q in found.values())
    s = Shape("person")
    s.fields = {k: (v, t, total * q / whole) for k, (v, t, q) in found.items()}
    return s


POSES = {
    "person-a": (0.42, ((-24, 18), (26, 30)), 0.035),
    "person-b": (0.06, ((14, 66), (6, 14)), 0.0),
    "person-c": (-0.08, ((4, 12), (-4, 16)), 0.0),
}


# ── Parts ──────────────────────────────────────────────────────────────────────
TURNED = {  # where a part with a pivot stands while light and shade are worked out
    "dome": (TOWER[0], DOME_FOOT, TOWER[1], 0.0),
    "dish-azimuth": (TOWER[0], DOME_FOOT, TOWER[1], 90.0),
    "dish-elevation": (TOWER[0], AXES, TOWER[1], 90.0),
}


def parts():
    """Name → function of the level that returns a Shape."""
    cables = layout()["cable"]
    ground = cables["dishToRoom"][3:]
    stop = next(i for i, p in enumerate(ground) if abs(p[0] - ROOM[0]) < 1e-6)
    return {
        "module": module,
        "module-middle": module_middle,
        "leg": leg,
        "link": link,
        "stairs-end": stairs_end,
        "stairs-middle": stairs_middle,
        "roof-gear": roof_gear,
        "dish-tower": dish_tower,
        "dome": dome,
        "dish-azimuth": dish_azimuth,
        "dish-elevation": dish_elevation,
        "flat-terminal": flat_terminal,
        "antenna-cable": lambda lod: antenna_cable(ground[: stop - 1], lod),
        "trestle": trestle,
        "flag": flag,
        "mast": instrument_mast,
        "wire-antenna": wire_antenna,
        "sledge-tank": sledge_tank,
        "sledge-container": sledge_container,
        "sledge-drums": sledge_drums,
        "hut": hut,
        "vehicle": vehicle,
    }


def places_of(name):
    """All places of a part as (x, y, z, turn); one at the origin if it stays where it was modelled."""
    if name in TURNED:
        return [TURNED[name]]
    return [tuple(p) for p in layout()["places"].get(name, [(0, 0, 0, 0)])]


# ── From here on with Blender ──────────────────────────────────────────────────
def to_blender(v):
    v = np.asarray(v, float)
    return np.stack([v[..., 0], -v[..., 2], v[..., 1]], -1)


def stand(ob, place):
    from mathutils import Matrix

    x, y, z, turn = place
    ob.matrix_world = Matrix.Translation((x, -z, y)) @ Matrix.Rotation(np.radians(turn), 4, "Z")


def mesh_of(name, shape, material):
    import bpy

    v, n, uv, colour, faces = shape.arrays()
    me = bpy.data.meshes.new(name)
    me.from_pydata(to_blender(v).tolist(), [], faces.tolist())
    layer = me.uv_layers.new(name="UVMap")
    loops = np.empty(len(me.loops), int)
    me.loops.foreach_get("vertex_index", loops)
    layer.data.foreach_set("uv", (np.array([0, 1]) + uv * [1, -1])[loops].ravel())
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    me.normals_split_custom_set_from_vertices(to_blender(n).tolist())
    paint = me.color_attributes.new("paint", "FLOAT_COLOR", "POINT")
    paint.data.foreach_set("color", np.column_stack([colour / TINT, np.ones(len(colour))]).ravel())
    me.color_attributes.active_color = paint
    me.materials.append(material)
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def person_mesh(name, lod, material):
    """The figures come as dense surfaces; Blender thins them out."""
    import bpy
    import forge as f

    shape = person(POSES[name], lod)
    out = Shape(name)
    for paint, (v, t, count) in shape.fields.items():
        ob = f.mesh_object("garment", v, t, None)
        for kind, values in (("SMOOTH", {"factor": 0.5, "iterations": 3}), ("DECIMATE", {"ratio": min(1, max(count, 24) / len(t))})):
            mod = ob.modifiers.new(kind, kind)
            for k, w in values.items():
                setattr(mod, k, w)
        f.apply_modifiers(ob)
        me = ob.data
        me.calc_loop_triangles()
        co = np.array([q.co[:] for q in me.vertices])
        no = np.array([q.normal[:] for q in me.vertices])
        tri = np.array([q.vertices[:] for q in me.loop_triangles])
        flat = out.count
        out.add(co, no, region("cloth", (co[:, 2] * 2.0) % 1, (co[:, 1] * 2.0) % 1) if paint in ("parka", "trousers") else spot("glass" if paint == "black" and False else "matte"), paint, tri)
        assert flat + len(co) == out.count
        bpy.data.objects.remove(ob)
    # What touches the ground is at height zero.
    low = min(p[0][:, 1].min() for p in out.parts)
    out.parts = [(v - [0, low, 0], *rest) for v, *rest in out.parts]
    ob = mesh_of(name if not lod else f"{name}-{('', 'mid', 'low')[lod]}", out, material)
    return ob


def shade(obs, distance=2.6, strength=0.7, samples=64):
    """Light that things take from each other, multiplied into the paint. Places must be set."""
    import bpy

    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = samples
    scene.render.threads_mode, scene.render.threads = "FIXED", 8
    world = scene.world or bpy.data.worlds.new("world")
    scene.world = world
    world.light_settings.distance = distance
    scene.render.bake.target = "VERTEX_COLORS"
    for ob in obs:
        me = ob.data
        hidden = ob.hide_render
        ob.hide_render = False
        for o in scene.objects:
            o.select_set(o == ob)
        bpy.context.view_layer.objects.active = ob
        layer = me.color_attributes.new("shade", "FLOAT_COLOR", "CORNER")
        me.color_attributes.active_color = layer
        bpy.ops.object.bake(type="AO")
        c = np.empty(len(layer.data) * 4, np.float32)
        layer.data.foreach_get("color", c)
        loops = np.empty(len(me.loops), int)
        me.loops.foreach_get("vertex_index", loops)
        total, count = np.zeros(len(me.vertices)), np.zeros(len(me.vertices))
        np.add.at(total, loops, c.reshape(-1, 4)[:, 0])
        np.add.at(count, loops, 1)
        ao = np.clip(total / np.maximum(count, 1), 0, 1)
        # The same place in the same direction gets the same light.
        co, no = (np.empty(len(me.vertices) * 3, np.float32) for _ in range(2))
        me.vertices.foreach_get("co", co)
        me.vertices.foreach_get("normal", no)
        key = np.round(np.column_stack([co.reshape(-1, 3) * 400, no.reshape(-1, 3) * 8])).astype(int)
        _, same = np.unique(key, axis=0, return_inverse=True)
        same = same.ravel()
        ao = (np.bincount(same, ao) / np.bincount(same))[same]
        # Corners that are buried in another body are dark, but their faces reach into the open.
        edges = np.empty(len(me.edges) * 2, int)
        me.edges.foreach_get("vertices", edges)
        a, b = same[np.concatenate([edges.reshape(-1, 2), edges.reshape(-1, 2)[:, ::-1]])].T
        each = np.bincount(same, ao) / np.bincount(same)
        for _ in range(14):
            hidden_ = each < 0.32
            fine_ = ~hidden_[b]
            weight = np.bincount(a[fine_], minlength=len(each))
            mean = np.bincount(a[fine_], each[b[fine_]], minlength=len(each)) / np.maximum(weight, 1)
            each = np.where(hidden_ & (weight > 0) & (mean > 0.46), mean, each)
        ao = each[same]
        # The flat roofs have so few corners that a thing on one of them would darken two metres around it.
        uv = np.zeros((len(me.vertices), 2))
        flat_uv = np.empty(len(me.loops) * 2, np.float32)
        me.uv_layers[0].data.foreach_get("uv", flat_uv)
        uv[loops] = flat_uv.reshape(-1, 2)
        r, c, h, w = (q / ATLAS for q in CELLS["roof"])
        roof = (uv[:, 0] > c) & (uv[:, 0] < c + w) & (1 - uv[:, 1] > r) & (1 - uv[:, 1] < r + h)
        ao = np.where(roof, np.maximum(ao, 0.9), ao)
        light = 1 - strength * (1 - ao)
        paint = me.color_attributes["paint"]
        p = np.empty(len(paint.data) * 4, np.float32)
        paint.data.foreach_get("color", p)
        p = p.reshape(-1, 4)
        p[:, :3] *= light[:, None]
        paint.data.foreach_set("color", p.ravel())
        me.color_attributes.remove(me.color_attributes["shade"])
        me.color_attributes.active_color = me.color_attributes["paint"]
        me.color_attributes.render_color_index = 0
        ob.hide_render = hidden


def picture(name, array):
    import forge as f

    return f.image(f"ice-{name}", array)


def far_material(name, base, rough):
    """Only a colour: from this far, small relief would be nothing but a pattern."""
    import forge as f

    return f.material(name, rough=rough, base=base)


def surface_material(name, base, normal, orm, repeat=None, strength=1.0):
    """Principled material; `repeat` lays the relief and the roughness many times over the surface."""
    import bpy

    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nodes, links = m.node_tree.nodes, m.node_tree.links
    bsdf = next(n for n in nodes if n.type == "BSDF_PRINCIPLED")
    where = None
    if repeat:
        uv = nodes.new("ShaderNodeUVMap")
        uv.uv_map = "UVMap"
        where = nodes.new("ShaderNodeMapping")
        where.inputs["Scale"].default_value = (*repeat, 1)
        links.new(uv.outputs["UV"], where.inputs["Vector"])

    def texture(img, data):
        node = nodes.new("ShaderNodeTexImage")
        node.image = img
        if data:
            img.colorspace_settings.name = "Non-Color"
            if where:
                links.new(where.outputs["Vector"], node.inputs["Vector"])
        return node

    links.new(texture(base, False).outputs["Color"], bsdf.inputs["Base Color"])
    split = nodes.new("ShaderNodeSeparateColor")
    links.new(texture(orm, True).outputs["Color"], split.inputs["Color"])
    links.new(split.outputs["Green"], bsdf.inputs["Roughness"])
    links.new(split.outputs["Blue"], bsdf.inputs["Metallic"])
    nm = nodes.new("ShaderNodeNormalMap")
    nm.inputs["Strength"].default_value = strength
    links.new(texture(normal, True).outputs["Color"], nm.inputs["Color"])
    links.new(nm.outputs["Normal"], bsdf.inputs["Normal"])
    return m


# ── Meshes of the ground ───────────────────────────────────────────────────────
def near_mesh(name, snow, count, step=0.5):
    """The ground around the station: a regular net, thinned out where it is even."""
    import bpy
    import forge as f

    x = np.linspace(*NEAR_X, round((NEAR_X[1] - NEAR_X[0]) / step) + 1)
    z = np.linspace(*NEAR_Z, round((NEAR_Z[1] - NEAR_Z[0]) / step) + 1)
    xx, zz = np.meshgrid(x, z, indexing="ij")
    y = snow.up(xx, zz)
    v = np.stack([xx, y, zz], -1).reshape(-1, 3)
    ob = f.mesh_object(name, to_blender(v), grid(len(x), len(z))[:, ::-1], None)
    mod = ob.modifiers.new("thin", "DECIMATE")
    mod.ratio = count / (2 * (len(x) - 1) * (len(z) - 1))
    f.apply_modifiers(ob)
    me = ob.data
    co = np.empty(len(me.vertices) * 3, np.float32)
    me.vertices.foreach_get("co", co)
    co = co.reshape(-1, 3)
    me.calc_loop_triangles()
    tri = np.array([t.vertices[:] for t in me.loop_triangles])
    bpy.data.objects.remove(ob)
    v = np.column_stack([co[:, 0], co[:, 2], -co[:, 1]])
    e = 0.25
    sx = (snow.up(v[:, 0] + e, v[:, 2]) - snow.up(v[:, 0] - e, v[:, 2])) / (2 * e)
    sz = (snow.up(v[:, 0], v[:, 2] + e) - snow.up(v[:, 0], v[:, 2] - e)) / (2 * e)
    uv = np.column_stack([(v[:, 2] - NEAR_Z[0]) / (NEAR_Z[1] - NEAR_Z[0]), (v[:, 0] - NEAR_X[0]) / (NEAR_X[1] - NEAR_X[0])])
    s = Shape(name)
    s.add(v, np.column_stack([-sx, np.ones(len(v)), -sz]), np.clip(uv, 0, 1), (1.0, 1.0, 1.0), tri)
    return s


_tone = None


def plain_tone(x, z):
    """Broad streaks and patches along the wind, a few per cent of light; nothing at the station."""
    global _tone
    from scipy.ndimage import map_coordinates

    if _tone is None:
        _tone = noise((512, 512), (16, 6), 41) * 0.5 + noise((512, 512), (5, 2.2), 42) * 0.35 + noise((512, 512), (1.8, 0.9), 43) * 0.3
    t = map_coordinates(_tone, [np.asarray(x) / 40 + 256, np.asarray(z) / 40 + 256], order=1, mode="nearest")
    out = np.maximum(np.maximum(np.abs(np.asarray(x) + 16) - 64, 0), np.maximum(np.abs(np.asarray(z)) - 128, 0))
    return t * smooth(out / 160)


PLAIN_REACH = 620.0  # metres from the border of `snow-near` at which `snow-far` begins


def far_mesh(snow, lod):
    """The plain to 9 km, in rings that grow; the route of the vehicles is cut into it.

    Two parts, because places are stored with 14 bits over the size of a part: 8 cm near, 1 m far.
    """
    import shapely
    from mathutils import Vector
    from mathutils.geometry import delaunay_2d_cdt

    grow = (1.0, 1.7, 3.0)[lod]
    middle = ((NEAR_X[0] + NEAR_X[1]) / 2, 0.0)
    box = shapely.box(NEAR_X[0], NEAR_Z[0], NEAR_X[1], NEAR_Z[1])
    points, edges = [], []
    inner = box.buffer(-2.5, join_style="mitre")
    rings = [(inner, 8.0 * grow), (box, 8.0 * grow)]
    d, step = 0.0, 9.0
    while d < 9000:
        d = min(d + step * 0.87 * grow, 9000)
        rings.append((box.buffer(d, quad_segs=24), step * grow))
        step = 9.0 + d * 0.095
    # The border between the two parts is the same in every version, because the engine mixes versions.
    border = box.buffer(PLAIN_REACH, quad_segs=24).exterior
    border = np.array([border.interpolate(k / 96, normalized=True).coords[0] for k in range(96)])
    points += [tuple(p) for p in border]
    edges += [(k, (k + 1) % 96) for k in range(96)]
    fence = shapely.Polygon(border)
    rng = np.random.default_rng(17)
    for i, (ring, step) in enumerate(rings):
        line = ring.exterior
        if abs(line.distance(shapely.Point(border[0]))) < 0.3 * step:
            continue
        n = max(12, round(line.length / step))
        p = np.array([line.interpolate((k + (i % 2) / 2) / n, normalized=True).coords[0] for k in range(n)])
        if 1 < i < len(rings) - 1:
            p += rng.uniform(-0.18, 0.18, p.shape) * step
        points += [tuple(q) for q in p]
    line = np.array(FAR_ROUTE)
    from scipy.interpolate import CubicSpline

    run = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))])
    curve = CubicSpline(run, line)
    at = [0.0]
    while at[-1] < run[-1]:
        at.append(at[-1] + (7 + at[-1] * 0.035) * grow)
    at = np.array(at[:-1])
    c, t = curve(at), unit(curve(at, 1))
    side = np.column_stack([-t[:, 1], t[:, 0]])
    lanes = []
    if lod < 2:
        for shift in (0.0, 5.5):  # two journeys, not quite the same way
            wander = shift + 2.2 * np.sin(at / 160 + shift)
            half = 1.5 + at * 0.0006
            lanes.append((c + side * (wander - half)[:, None], c + side * (wander + half)[:, None]))
    outside = lambda p: not box.contains(shapely.Point(p))  # noqa: E731
    strips = []
    for a, b in lanes:
        keep = np.array([outside(p) and outside(q) for p, q in zip(a, b)])
        a, b = a[keep], b[keep]
        strips.append(shapely.Polygon(np.concatenate([a, b[::-1]])))
        for row in (a, b):
            first = len(points)
            points += [tuple(p) for p in row]
            edges += [(first + k, first + k + 1) for k in range(len(row) - 1)]
    co, _, faces, *_ = delaunay_2d_cdt([Vector(p) for p in points], edges, [], 0, 1e-3)
    p = np.array([q[:] for q in co])
    tri = np.array([q[:] for q in faces if len(q) == 3])
    centre = p[tri].mean(1)
    keep = ~shapely.contains_xy(inner, centre[:, 0], centre[:, 1])
    tri, centre = tri[keep], centre[keep]
    on = np.zeros(len(tri), bool)
    for strip in strips:
        on |= shapely.contains_xy(strip.buffer(0.01), centre[:, 0], centre[:, 1])
    distant = ~shapely.contains_xy(fence, centre[:, 0], centre[:, 1])
    out = Shape(), Shape()

    def lay(s, q, worn, faces, down=0.0):
        x, z = q[:, 0], q[:, 1]
        y = snow.waves(x, z) - (x**2 + z**2) / (2 * EARTH)
        y = y - 0.16 * shapely.contains_xy(box.buffer(-0.5), x, z)
        # The rim dives below the endless plain of the engine.
        y = y - 7 * smooth((np.hypot(x, z) - 7900) / 1100)
        y = y - down
        e = 6.0
        sx = (snow.waves(x + e, z) - snow.waves(x - e, z)) / (2 * e) - x / EARTH
        sz = (snow.waves(x, z + e) - snow.waves(x, z - e)) / (2 * e) - z / EARTH
        tone = plain_tone(x, z)
        # Towards the rim it becomes the even snow of the engine's endless plain.
        calm = smooth((np.hypot(x, z) - 800) / 4200)
        tone = tone * (1 - calm)
        shade_ = (0.93 + 0.07 * calm)[:, None] * (1 + 0.042 * tone)[:, None] * (1 + np.array([0.008, 0, -0.01]) * tone[:, None])
        if worn:
            shade_ = shade_ * np.array([0.78, 0.815, 0.86])
        # The picture is stretched a little here and there, so that its repetition does not show.
        away = smooth(np.maximum(np.maximum(np.abs(x + 16) - 64, 0), np.maximum(np.abs(z) - 128, 0)) / 300)
        bend = away * 0.16
        u = z / WIDE_TILE + bend * np.sin(x / 210 + 1) * 1.0 + bend * np.sin(z / 330)
        v = x / WIDE_TILE + bend * np.sin(z / 190 + 2) + bend * np.sin(x / 290)
        s.add(np.column_stack([x, y, z]), np.column_stack([-sx, np.ones(len(x)), -sz]), np.column_stack([u, v]), np.clip(shade_, 0, 1), faces)

    for s, chosen, worn in ((out[k], (distant == bool(k)) & (on == worn), worn) for k in range(2) for worn in (False, True)):
        if not chosen.any():
            continue
        used, t2 = np.unique(tri[chosen], return_inverse=True)
        lay(s, p[used], worn, t2.reshape(-1, 3))
    # Places of the far part are rounded to 1 m. A hem on both sides closes the gaps of the border.
    for s, side in zip(out, (-1, 1)):
        hem = np.concatenate([border, border - side * 1.6 * unit(border - np.array(middle))])
        k, m = np.arange(96), (np.arange(96) + 1) % 96
        lay(s, hem, False, np.concatenate([np.column_stack([k, m, m + 96]), np.column_stack([k, m + 96, k + 96])]), np.repeat([0.0, 2.6], 96))
    return out


def peaks(lod):
    """Granite tops 44 km to the south that stand a little out of the snow, with the curve of the Earth."""
    s = Shape("peaks")
    rng = np.random.default_rng(29)
    for angle, width, high in ((-4.6, 900, 62), (-3.2, 1500, 118), (-1.9, 700, 70), (0.4, 1900, 140), (1.6, 800, 84), (3.9, 1200, 96), (6.2, 600, 46)):
        far = 44000 + rng.uniform(-2500, 2500)
        t = np.radians(angle)
        x, z = far * np.sin(t), far * np.cos(t)
        drop = far**2 / (2 * EARTH)
        n = (13, 8, 5)[lod]
        u = np.linspace(-1, 1, n)
        ridge = high * (1 - np.abs(u) ** 1.5) * (1 + 0.35 * rng.uniform(-1, 1, n)) * (np.abs(u) < 1)
        foot = -drop - 40
        rows = []
        for depth, share in ((-420, 0.0), (-160, 0.62), (0, 1.0), (260, 0.4), (480, 0.0)):
            rows.append(np.column_stack([x + u * width + rng.uniform(-40, 40, n), np.where(share > 0, -drop + ridge * share * (1 + 0.2 * rng.uniform(-1, 1, n)) - 6, foot), np.full(n, z + depth)]))
        v = np.concatenate(rows)
        f_ = grid(5, n)
        a, b, c = (v[f_[:, k]] for k in range(3))
        nn = np.cross(b - a, c - a)
        nn[nn[:, 1] < 0] *= -1
        # Faces keep their own direction: rock has edges.
        w = np.stack([a, b, c], 1).reshape(-1, 3)
        steep = unit(nn)[:, 1]
        rock = to_linear(np.array([92, 92, 97]) / 255)
        ice = to_linear(np.array([206, 212, 220]) / 255)
        col = rock + (ice - rock) * smooth((steep - 0.93) / 0.05)[:, None]
        s.add(w, np.repeat(nn, 3, 0), spot("matte"), np.repeat(col, 3, 0), np.arange(len(w)).reshape(-1, 3))
    return s


# ── Light on the snow ──────────────────────────────────────────────────────────
def light_on_ground(receiver):
    """Sun and sky that reach the ground between the things on it, seen straight from above."""
    import bpy

    scene = bpy.context.scene
    m = bpy.data.materials.new("receiver")
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out, diff = nt.nodes.new("ShaderNodeOutputMaterial"), nt.nodes.new("ShaderNodeBsdfDiffuse")
    up = nt.nodes.new("ShaderNodeCombineXYZ")
    up.inputs["Z"].default_value = 1.0
    diff.inputs["Color"].default_value = (1, 1, 1, 1)
    nt.links.new(up.outputs["Vector"], diff.inputs["Normal"])
    nt.links.new(diff.outputs["BSDF"], out.inputs["Surface"])
    old = receiver.data.materials[0]
    receiver.data.materials[0] = m
    seen = []
    for o in scene.objects:
        if o != receiver and o.type == "MESH" and not o.hide_render:
            seen.append(o)
            o.visible_camera = False
            o.visible_diffuse = True
    cam = bpy.data.objects.new("plan", bpy.data.cameras.new("plan"))
    scene.collection.objects.link(cam)
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = NEAR_Z[1] - NEAR_Z[0]
    cam.data.clip_end = 500
    from mathutils import Matrix

    # Right is south, up is east.
    cam.matrix_world = Matrix(((0, 1, 0, sum(NEAR_X) / 2), (-1, 0, 0, 0), (0, 0, 1, 200), (0, 0, 0, 1)))
    scene.camera = cam
    sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
    scene.collection.objects.link(sun)
    from mathutils import Vector

    sun.rotation_euler = Vector(to_blender(sun_vector())).to_track_quat("Z", "Y").to_euler()
    sun.data.angle = np.radians(0.75)
    world = scene.world or bpy.data.worlds.new("world")
    scene.world = world
    world.use_nodes = True
    sky = world.node_tree.nodes["Background"]
    scene.render.engine = "CYCLES"
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 3
    scene.render.threads_mode, scene.render.threads = "FIXED", 10
    scene.render.image_settings.file_format = "OPEN_EXR"
    scene.render.image_settings.color_depth = "32"
    scene.view_settings.view_transform = "Standard"
    result = []
    for kind, width, samples in (("sun", COLS, 48), ("sky", COLS // 2, 96)):
        scene.render.resolution_x, scene.render.resolution_y = width, width * ROWS // COLS
        scene.render.resolution_percentage = 100
        scene.cycles.samples = samples
        sun.data.energy = np.pi / sun_vector()[1] if kind == "sun" else 0.0
        sky.inputs[0].default_value = (1, 1, 1, 1)
        sky.inputs[1].default_value = 0.0 if kind == "sun" else 1.0
        path = str(ROOT / f".work/part-06/ice/light-{kind}.exr")
        scene.render.filepath = path
        bpy.ops.render.render(write_still=True)
        img = bpy.data.images.load(path, check_existing=False)
        a = np.empty(img.size[0] * img.size[1] * 4, np.float32)
        img.pixels.foreach_get(a)
        a = a.reshape(img.size[1], img.size[0], 4)[..., 0]
        if a.shape != (ROWS, COLS):
            from scipy.ndimage import zoom

            a = zoom(a, (ROWS / a.shape[0], COLS / a.shape[1]), order=1)
        result.append(np.clip(a, 0, 1.2))
        bpy.data.images.remove(img)
    receiver.data.materials[0] = old
    for o in seen:
        o.visible_camera = True
    for o in (cam, sun):
        bpy.data.objects.remove(o)
    return result


def near_picture(snow, sun, sky, fine, wide):
    """The ground around the station from above: relief, shadows, tracks."""
    from scipy.ndimage import gaussian_filter, map_coordinates, zoom

    shape = (ROWS, COLS)
    wh, _, wtone, wpx = wide
    k = WIDE_TILE / PX
    # The plain at the same place: image rows follow x, columns z, both counted from the origin.
    r, c = np.meshgrid((GX / WIDE_TILE) % 1 * wh.shape[0] - 0.5, (GZ / WIDE_TILE) % 1 * wh.shape[1] - 0.5, indexing="ij")
    plain = map_coordinates(wh, [r, c], order=1, mode="grid-wrap")
    tone = map_coordinates(wtone, [r, c], order=1, mode="grid-wrap")
    calm = np.clip(1.15 * smooth((snow.x + 11) / 5) * smooth((10.5 - snow.x) / 5) * smooth((63 - np.abs(snow.z)) / 8), 0, 1)
    lee = smooth((-snow.x - 9) / 8) * smooth((snow.x + 62) / 22) * smooth((64 - np.abs(snow.z)) / 9)
    much = 0.55 * noise(shape, (46, 40), 51) - 1.5 * calm - 0.7 * lee
    own = sastrugi(shape, PX, 3.2, 1.9, 0.24, 160, 0.15, False, much) + sastrugi(shape, PX, 1.3, 0.85, 0.085, 170, 0.19, False, 0.8 * much)
    own = own * (1 - 0.75 * calm) * (1 - 0.45 * lee)
    own += noise(shape, (24, 14), 52) * 0.018
    inner = smooth(snow.inner * 1.6)
    relief = own * inner + plain * (1 - inner)
    relief = relief * (1 - 0.85 * np.clip(snow.pressed * 1.2, 0, 1)) - 0.035 * snow.steps
    bars = np.zeros(shape, np.float32)
    for line in ROUTES:
        _, lane, b = ruts(snow.x, snow.z, line)
        bars = np.maximum(bars, lane * b)
    relief += 0.02 * bars
    n = round(TILE / PX)
    small = zoom(fine[0], n / fine[0].shape[0], order=1)
    small = np.tile(small, (ROWS // n + 1, COLS // n + 1))[:ROWS, :COLS]
    total = snow.height + relief + 0.6 * small
    direct = sunlit(total, PX, False, 14.0) * sun
    open_ = openness(total, PX, (0.35, 1.2, 3.5), 1.1, False) * (0.42 + 0.58 * np.clip(sky, 0, 1.05))
    albedo = tone * inner + tone * (1 - inner)
    albedo = albedo * (1 - 0.05 * np.clip(snow.pressed, 0, 1)) * (1 - 0.05 * np.clip(snow.steps * 1.5, 0, 1))
    del k, r, c
    colour = snow_colour(direct, open_, albedo)
    # Light that the sunlit snow sends into the shade, warm and weak.
    bounce = gaussian_filter(direct, 18) * np.clip(1 - direct, 0, 1)
    colour += SNOW * 0.035 * bounce[..., None] * np.array([1.0, 0.95, 0.86])
    return eight(to_srgb(colour))


def wide_picture(wide):
    h, _, tone, px = wide
    light = sunlit(h, px, True, 8)
    return eight(to_srgb(snow_colour(light, openness(h, px, (0.6, 1.8)), tone)))


def rough_picture(patches, size=512):
    """Roughness of snow: matte, with glazed patches and fine grains that mirror the sun."""
    from scipy.ndimage import zoom

    p = zoom(patches, size / patches.shape[0], order=1)
    ro = ROUGH + 0.05 * (p - p.mean()) + 0.03 * noise((size, size), (2, 2), 81, True)
    grains = np.random.default_rng(82).uniform(0, 1, (size, size))
    ro = np.where(grains > 0.985, ro - 0.28 * (grains - 0.985) / 0.015, ro)
    ro = np.clip(ro, 0.3, 1)
    return eight(np.dstack([np.ones_like(ro), ro, np.zeros_like(ro)]))


NEAR_TRIANGLES = (91_000, 30_000, 9_000)


def main():
    import bpy
    import forge as f
    import travel as t

    f.reset()
    snow = Snow()
    write_layout()
    fine, wide = fine_tile(), wide_tile()
    base, normal, orm = atlas()
    built = surface_material("station", picture("station", base), picture("station-normal", normal), picture("station-orm", orm))
    grain, rough = picture("snow-normal", normals_of(fine[0], fine[2])), picture("snow-orm", rough_picture(fine[1]))
    blank = picture("snow-near-blank", np.full((8, 16, 3), 220, np.uint8))
    near = surface_material("snow-near", blank, grain, rough, ((NEAR_Z[1] - NEAR_Z[0]) / TILE, (NEAR_X[1] - NEAR_X[0]) / TILE))
    endless = picture("snow-far", wide_picture(wide))
    far = surface_material("snow-plain", endless, grain, rough, (WIDE_TILE / TILE,) * 2), far_material("snow-far", endless, ROUGH)

    ends = ("", "-mid", "-low")
    levels = {}
    for name, make in parts().items():
        levels[name] = [mesh_of(name + ends[k], make(k), built) for k in range(3)]
    for name in POSES:
        levels[name] = [person_mesh(name, k, built) for k in range(3)]
    levels["peaks"] = [mesh_of("peaks" + ends[k], peaks(k), built) for k in range(3)]
    ground = [mesh_of("snow-near" + ends[k], near_mesh("snow-near" + ends[k], snow, NEAR_TRIANGLES[k], (0.5, 0.5, 1.0)[k]), near) for k in range(3)]
    plain = [mesh_of(n + ends[k], s, m) for k in range(3) for n, s, m in zip(("snow-plain", "snow-far"), far_mesh(snow, k), far)]

    # Everything stands at its first place, with copies at the others, while the light is worked out.
    copies = []
    for name, obs in levels.items():
        where = places_of(name)
        for ob in obs:
            stand(ob, where[0])
        for q in where[1:]:
            copy = bpy.data.objects.new(name + "-copy", obs[0].data)
            bpy.context.scene.collection.objects.link(copy)
            stand(copy, q)
            copies.append(copy)
        for ob in obs[1:]:
            ob.hide_render = True
    for ob in [*ground[1:], *plain, *levels["peaks"]]:
        ob.hide_render = True
    bpy.context.view_layer.update()
    sun, sky = light_on_ground(ground[0])
    img = picture("snow-near", near_picture(snow, sun, sky, fine, wide))
    for node in near.node_tree.nodes:
        if node.type == "TEX_IMAGE" and node.image == blank:
            node.image = img
    for name, obs in levels.items():
        if name == "peaks":
            continue
        # What the dome covers is looked at when the dome is off.
        levels["dome"][0].hide_render = name.startswith("dish")
        shade(obs[:1])
        obs[0].hide_render = True
        shade(obs[1:], samples=32)
        obs[0].hide_render = False
        levels["dome"][0].hide_render = False
    for ob in copies:
        bpy.data.objects.remove(ob)
    everything = [ob for obs in levels.values() for ob in obs] + ground + plain
    from mathutils import Matrix

    for ob in everything:
        ob.matrix_world = Matrix.Identity(4)
        ob.hide_render = False
        ob.data.color_attributes.active_color = ob.data.color_attributes["paint"]
    bpy.context.view_layer.update()
    for ob in ground:
        ob.data.color_attributes.remove(ob.data.color_attributes["paint"])
    t.export("ice", everything)
    total = {k: sum(len(obs[k].data.polygons) * len(places_of(name)) for name, obs in levels.items()) + len(ground[k].data.polygons) + sum(len(ob.data.polygons) for ob in plain[2 * k : 2 * k + 2]) for k in range(3)}
    print("in the picture at once:", total)


if __name__ == "__main__":
    if "--layout" in sys.argv:
        write_layout()
    else:
        main()
